import { prisma } from "@/lib/prisma";
import { recordAudit } from "@/server/services/auditService";
import { ApiError } from "@/lib/api-error";
import { differenceInCalendarDays, startOfDay, endOfMonth } from "date-fns";
import type { Prisma, VehicleDocumentType } from "@prisma/client";

export interface UpsertVehicleDetailInput {
  licensePlate?: string;
  province?: string;
  vehicleYear?: number;
  vin?: string;
  engineNumber?: string;
  fuelType?: string;
  currentMileage?: number;
  assignedDriverId?: string;
}

export async function upsertVehicleDetail(assetId: string, input: UpsertVehicleDetailInput, actorUserId: string) {
  const asset = await prisma.asset.findUnique({ where: { id: assetId } });
  if (!asset) throw ApiError.notFound("Asset not found");

  const detail = await prisma.vehicleDetail.upsert({
    where: { assetId },
    create: { assetId, ...input },
    update: input,
  });

  await recordAudit({ entityType: "VehicleDetail", entityId: detail.id, action: "UPDATE", userId: actorUserId, newValue: detail as unknown as Prisma.InputJsonValue });
  return detail;
}

export interface CreateVehicleDocumentInput {
  documentType: VehicleDocumentType;
  documentNumber?: string;
  issueDate?: string;
  expiryDate: string;
  reminderDays?: number[];
  fileId?: string;
  notes?: string;
}

export async function createVehicleDocument(assetId: string, input: CreateVehicleDocumentInput, actorUserId: string) {
  const doc = await prisma.vehicleDocument.create({
    data: {
      assetId,
      documentType: input.documentType,
      documentNumber: input.documentNumber,
      issueDate: input.issueDate ? new Date(input.issueDate) : undefined,
      expiryDate: new Date(input.expiryDate),
      reminderDays: input.reminderDays ?? [60, 30, 14, 7, 1],
      fileId: input.fileId,
      notes: input.notes,
    },
  });
  await recordAudit({ entityType: "VehicleDocument", entityId: doc.id, action: "CREATE", userId: actorUserId, newValue: doc as unknown as Prisma.InputJsonValue });
  return doc;
}

export async function listVehicles() {
  return prisma.asset.findMany({
    where: { vehicleDetail: { isNot: null }, archivedAt: null },
    include: { vehicleDetail: { include: { assignedDriver: { select: { id: true, name: true } } } }, category: true },
    orderBy: { assetCode: "asc" },
  });
}

export async function listVehicleDocuments(assetId: string) {
  return prisma.vehicleDocument.findMany({ where: { assetId }, orderBy: { expiryDate: "asc" } });
}

export interface VehicleDashboardGroups {
  expired: (Prisma.VehicleDocumentGetPayload<{ include: { asset: true } }>)[];
  thisMonth: (Prisma.VehicleDocumentGetPayload<{ include: { asset: true } }>)[];
  next30Days: (Prisma.VehicleDocumentGetPayload<{ include: { asset: true } }>)[];
  upcoming: (Prisma.VehicleDocumentGetPayload<{ include: { asset: true } }>)[];
}

/** Spec 9.3: This Month / Next 30 Days / Expired / Upcoming, broken down by document type. */
export async function getVehicleDashboard(): Promise<VehicleDashboardGroups> {
  const documents = await prisma.vehicleDocument.findMany({
    include: { asset: true },
    orderBy: { expiryDate: "asc" },
  });

  const today = startOfDay(new Date());
  const monthEnd = endOfMonth(today);

  const groups: VehicleDashboardGroups = { expired: [], thisMonth: [], next30Days: [], upcoming: [] };

  for (const doc of documents) {
    const expiry = startOfDay(doc.expiryDate);
    const daysUntil = differenceInCalendarDays(expiry, today);

    if (daysUntil < 0) groups.expired.push(doc);
    else if (expiry <= monthEnd) groups.thisMonth.push(doc);
    else if (daysUntil <= 30) groups.next30Days.push(doc);
    else groups.upcoming.push(doc);
  }

  return groups;
}
