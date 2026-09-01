import { NextResponse } from "next/server";
import { requirePermission } from "@/lib/api-auth";
import { toErrorResponse } from "@/lib/api-error";
import { listVehicles } from "@/server/services/vehicleService";

export async function GET() {
  try {
    await requirePermission("vehicle.view");
    const data = await listVehicles();
    return NextResponse.json({ data });
  } catch (err) {
    return toErrorResponse(err);
  }
}
