import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requirePermission } from "@/lib/api-auth";
import { toErrorResponse } from "@/lib/api-error";
import { recordMeterReading } from "@/server/services/maintenanceService";

const bodySchema = z.object({
  assetId: z.string().uuid(),
  meterType: z.enum(["MILEAGE", "OPERATING_HOURS", "USAGE_COUNTER"]),
  value: z.number().min(0),
  notes: z.string().optional(),
});

export async function POST(req: NextRequest) {
  try {
    const session = await requirePermission("maintenance.perform");
    const input = bodySchema.parse(await req.json());
    const reading = await recordMeterReading(input.assetId, input, session.sub);
    return NextResponse.json({ data: reading }, { status: 201 });
  } catch (err) {
    return toErrorResponse(err);
  }
}
