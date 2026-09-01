import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requirePermission } from "@/lib/api-auth";
import { toErrorResponse } from "@/lib/api-error";
import { archiveAsset, getAssetOr404, updateAsset } from "@/server/services/assetService";

const updateSchema = z.object({
  assetName: z.string().min(1).optional(),
  brand: z.string().optional(),
  model: z.string().optional(),
  serialNumber: z.string().optional(),
  purchaseDate: z.string().optional(),
  purchasePrice: z.number().optional(),
  supplierId: z.string().uuid().optional(),
  warrantyExpiry: z.string().optional(),
  locationId: z.string().uuid().optional(),
  departmentId: z.string().uuid().optional(),
  responsibleUserId: z.string().uuid().optional(),
  criticality: z.enum(["LOW", "MEDIUM", "HIGH", "CRITICAL"]).optional(),
  notes: z.string().optional(),
  assetStatus: z.enum(["ACTIVE", "UNDER_REPAIR", "DECOMMISSIONED"]).optional(),
  operationalStatus: z.enum(["RUNNING", "IDLE", "FAULT", "OFFLINE"]).optional(),
});

export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    await requirePermission("asset.view");
    const { id } = await params;
    const asset = await getAssetOr404(id);
    return NextResponse.json({ data: asset });
  } catch (err) {
    return toErrorResponse(err);
  }
}

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const session = await requirePermission("asset.edit");
    const { id } = await params;
    const input = updateSchema.parse(await req.json());
    const asset = await updateAsset(id, input, session.sub);
    return NextResponse.json({ data: asset });
  } catch (err) {
    return toErrorResponse(err);
  }
}

export async function DELETE(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const session = await requirePermission("asset.archive");
    const { id } = await params;
    const asset = await archiveAsset(id, session.sub);
    return NextResponse.json({ data: asset });
  } catch (err) {
    return toErrorResponse(err);
  }
}
