import { NextResponse } from "next/server";
import { requirePermission } from "@/lib/api-auth";
import { toErrorResponse } from "@/lib/api-error";
import { getVehicleDashboard } from "@/server/services/vehicleService";

export async function GET() {
  try {
    await requirePermission("dashboard.vehicle");
    const data = await getVehicleDashboard();
    return NextResponse.json({ data });
  } catch (err) {
    return toErrorResponse(err);
  }
}
