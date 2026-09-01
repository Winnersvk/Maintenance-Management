import { NextResponse } from "next/server";
import { requireAnyPermission } from "@/lib/api-auth";
import { toErrorResponse } from "@/lib/api-error";
import { getManagementDashboard } from "@/server/services/dashboardService";

// Shared by Management, Maintenance Manager, and Vehicle Admin -- each role
// sees the same aggregate payload and the frontend renders only the
// widgets its role cares about (spec 12.3 Role-Based Dashboard).
export async function GET() {
  try {
    await requireAnyPermission(["dashboard.management", "dashboard.maintenance", "dashboard.vehicle"]);
    const data = await getManagementDashboard();
    return NextResponse.json({ data });
  } catch (err) {
    return toErrorResponse(err);
  }
}
