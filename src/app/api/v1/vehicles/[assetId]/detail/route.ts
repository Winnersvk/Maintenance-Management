import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requirePermission } from "@/lib/api-auth";
import { toErrorResponse } from "@/lib/api-error";
import { upsertVehicleDetail } from "@/server/services/vehicleService";

const bodySchema = z.object({
  licensePlate: z.string().optional(),
  province: z.string().optional(),
  vehicleYear: z.number().int().optional(),
  vin: z.string().optional(),
  engineNumber: z.string().optional(),
  fuelType: z.string().optional(),
  currentMileage: z.number().min(0).optional(),
  assignedDriverId: z.string().uuid().optional(),
});

export async function PUT(req: NextRequest, { params }: { params: Promise<{ assetId: string }> }) {
  try {
    const session = await requirePermission("vehicle.manage");
    const { assetId } = await params;
    const input = bodySchema.parse(await req.json());
    const detail = await upsertVehicleDetail(assetId, input, session.sub);
    return NextResponse.json({ data: detail });
  } catch (err) {
    return toErrorResponse(err);
  }
}
