import { prisma } from "@/lib/prisma";
import { nextAssetCode } from "@/server/services/numberGenerator";
import { recordAudit } from "@/server/services/auditService";
import { buildAssetScopeFilter } from "@/server/services/assetScope";
import { ApiError } from "@/lib/api-error";
import type { Prisma, AssetStatus, OperationalStatus, Criticality } from "@prisma/client";

export interface CreateAssetInput {
  assetName: string;
  categoryId: string;
  brand?: string;
  model?: string;
  serialNumber?: string;
  purchaseDate?: string;
  purchasePrice?: number;
  supplierId?: string;
  warrantyExpiry?: string;
  locationId?: string;
  departmentId?: string;
  responsibleUserId?: string;
  criticality?: Criticality;
  notes?: string;
}

function assetPublicUrl(assetCode: string): string {
  const base = process.env.APP_URL ?? "http://localhost:3000";
  return `${base}/assets/${assetCode}`;
}

export async function createAsset(input: CreateAssetInput, actorUserId: string) {
  const category = await prisma.assetCategory.findUnique({ where: { id: input.categoryId } });
  if (!category) throw ApiError.badRequest("Unknown asset category");

  const assetCode = await nextAssetCode(category.prefix);

  const asset = await prisma.asset.create({
    data: {
      assetCode,
      assetName: input.assetName,
      categoryId: input.categoryId,
      brand: input.brand,
      model: input.model,
      serialNumber: input.serialNumber,
      purchaseDate: input.purchaseDate ? new Date(input.purchaseDate) : undefined,
      purchasePrice: input.purchasePrice,
      supplierId: input.supplierId,
      warrantyExpiry: input.warrantyExpiry ? new Date(input.warrantyExpiry) : undefined,
      locationId: input.locationId,
      departmentId: input.departmentId,
      responsibleUserId: input.responsibleUserId,
      criticality: input.criticality,
      notes: input.notes,
      qrCode: assetPublicUrl(assetCode),
      createdBy: actorUserId,
      updatedBy: actorUserId,
    },
  });

  await recordAudit({ entityType: "Asset", entityId: asset.id, action: "CREATE", userId: actorUserId, newValue: asset as unknown as Prisma.InputJsonValue });
  return asset;
}

export interface ListAssetsFilter {
  categoryId?: string;
  assetStatus?: AssetStatus;
  operationalStatus?: OperationalStatus;
  search?: string;
}

export async function listAssetsForUser(
  userId: string,
  filter: ListAssetsFilter,
  page: number,
  pageSize: number,
) {
  const scopeFilter = await buildAssetScopeFilter(userId);
  const where: Prisma.AssetWhereInput = {
    ...scopeFilter,
    archivedAt: null,
    categoryId: filter.categoryId,
    assetStatus: filter.assetStatus,
    operationalStatus: filter.operationalStatus,
    ...(filter.search
      ? {
          OR: [
            { assetName: { contains: filter.search, mode: "insensitive" } },
            { assetCode: { contains: filter.search, mode: "insensitive" } },
            { serialNumber: { contains: filter.search, mode: "insensitive" } },
          ],
        }
      : {}),
  };

  const [data, total] = await Promise.all([
    prisma.asset.findMany({
      where,
      include: { category: true, location: true, department: true },
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
    prisma.asset.count({ where }),
  ]);

  return { data, total };
}

const ASSET_DETAIL_INCLUDE = {
  category: true,
  location: true,
  department: true,
  supplier: true,
  responsibleUser: { select: { id: true, name: true, email: true } },
  vehicleDetail: true,
} as const;

export async function getAssetByCodeOr404(assetCode: string) {
  const asset = await prisma.asset.findUnique({ where: { assetCode }, include: ASSET_DETAIL_INCLUDE });
  if (!asset) throw ApiError.notFound("Asset not found");
  return asset;
}

export async function getAssetOr404(assetId: string) {
  const asset = await prisma.asset.findUnique({
    where: { id: assetId },
    include: ASSET_DETAIL_INCLUDE,
  });
  if (!asset) throw ApiError.notFound("Asset not found");
  return asset;
}

export interface UpdateAssetInput extends Partial<CreateAssetInput> {
  assetStatus?: AssetStatus;
  operationalStatus?: OperationalStatus;
}

export async function updateAsset(assetId: string, input: UpdateAssetInput, actorUserId: string) {
  const existing = await getAssetOr404(assetId);

  const asset = await prisma.asset.update({
    where: { id: assetId },
    data: {
      assetName: input.assetName,
      brand: input.brand,
      model: input.model,
      serialNumber: input.serialNumber,
      purchaseDate: input.purchaseDate ? new Date(input.purchaseDate) : undefined,
      purchasePrice: input.purchasePrice,
      supplierId: input.supplierId,
      warrantyExpiry: input.warrantyExpiry ? new Date(input.warrantyExpiry) : undefined,
      locationId: input.locationId,
      departmentId: input.departmentId,
      responsibleUserId: input.responsibleUserId,
      criticality: input.criticality,
      notes: input.notes,
      assetStatus: input.assetStatus,
      operationalStatus: input.operationalStatus,
      updatedBy: actorUserId,
    },
  });

  await recordAudit({
    entityType: "Asset",
    entityId: asset.id,
    action: "UPDATE",
    userId: actorUserId,
    oldValue: existing as unknown as Prisma.InputJsonValue,
    newValue: asset as unknown as Prisma.InputJsonValue,
  });

  return asset;
}

export async function archiveAsset(assetId: string, actorUserId: string) {
  const existing = await getAssetOr404(assetId);
  const asset = await prisma.asset.update({
    where: { id: assetId },
    data: { archivedAt: new Date(), assetStatus: "DECOMMISSIONED", updatedBy: actorUserId },
  });
  await recordAudit({
    entityType: "Asset",
    entityId: asset.id,
    action: "DELETE",
    userId: actorUserId,
    oldValue: existing as unknown as Prisma.InputJsonValue,
  });
  return asset;
}

/** Lifetime cost roll-up for Asset Detail (spec 10: Purchase/Repair/Maintenance/Parts/Lifetime Cost). */
export async function getAssetCostSummary(assetId: string) {
  const [repairAgg, maintenancePartsAgg, asset] = await Promise.all([
    prisma.repairJob.aggregate({
      where: { assetId },
      _sum: { laborCost: true, partsCost: true, vendorCost: true, otherCost: true, totalCost: true },
    }),
    prisma.maintenancePart.aggregate({
      where: { record: { assetId } },
      _sum: { totalCost: true },
    }),
    prisma.asset.findUnique({ where: { id: assetId }, select: { purchasePrice: true } }),
  ]);

  const purchaseCost = Number(asset?.purchasePrice ?? 0);
  const repairCost = Number(repairAgg._sum.totalCost ?? 0);
  const maintenanceCost = Number(maintenancePartsAgg._sum.totalCost ?? 0);

  return {
    purchaseCost,
    repairCost,
    maintenanceCost,
    lifetimeCost: purchaseCost + repairCost + maintenanceCost,
  };
}
