import { NextResponse } from "next/server";
import { requirePermission } from "@/lib/api-auth";
import { toErrorResponse } from "@/lib/api-error";
import { getUpcomingPM } from "@/server/services/maintenanceService";

export async function GET() {
  try {
    await requirePermission("maintenance.view");
    const data = await getUpcomingPM();
    return NextResponse.json({ data });
  } catch (err) {
    return toErrorResponse(err);
  }
}
