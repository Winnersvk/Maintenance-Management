import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requirePermission } from "@/lib/api-auth";
import { toErrorResponse } from "@/lib/api-error";
import { createVehicleDocument, listVehicleDocuments } from "@/server/services/vehicleService";

const createSchema = z.object({
  documentType: z.enum(["INSURANCE", "COMPULSORY_INSURANCE", "VEHICLE_TAX", "REGISTRATION", "INSPECTION", "OTHER"]),
  documentNumber: z.string().optional(),
  issueDate: z.string().optional(),
  expiryDate: z.string(),
  reminderDays: z.array(z.number().int()).optional(),
  fileId: z.string().uuid().optional(),
  notes: z.string().optional(),
});

export async function GET(_req: NextRequest, { params }: { params: Promise<{ assetId: string }> }) {
  try {
    await requirePermission("vehicle.view");
    const { assetId } = await params;
    const data = await listVehicleDocuments(assetId);
    return NextResponse.json({ data });
  } catch (err) {
    return toErrorResponse(err);
  }
}

export async function POST(req: NextRequest, { params }: { params: Promise<{ assetId: string }> }) {
  try {
    const session = await requirePermission("vehicle.manage");
    const { assetId } = await params;
    const input = createSchema.parse(await req.json());
    const doc = await createVehicleDocument(assetId, input, session.sub);
    return NextResponse.json({ data: doc }, { status: 201 });
  } catch (err) {
    return toErrorResponse(err);
  }
}
