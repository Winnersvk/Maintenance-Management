import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requirePermission } from "@/lib/api-auth";
import { toErrorResponse } from "@/lib/api-error";
import { createMaintenancePlan, listMaintenancePlans } from "@/server/services/maintenanceService";

const createSchema = z.object({
  name: z.string().min(1),
  assetId: z.string().uuid(),
  templateId: z.string().uuid().optional(),
  triggerType: z.enum(["DATE", "CALENDAR_INTERVAL", "MILEAGE", "OPERATING_HOURS", "USAGE_COUNTER", "MACHINE_CYCLE"]),
  intervalValue: z.number().positive().optional(),
  intervalUnit: z.string().optional(),
  nextDueAt: z.string().optional(),
  nextMeterValue: z.number().optional(),
  assignedTeam: z.string().optional(),
  assignedUserId: z.string().uuid().optional(),
  checklistRequired: z.boolean().optional(),
  approvalRequired: z.boolean().optional(),
  reminderDaysBefore: z.array(z.number().int()).optional(),
});

export async function GET(req: NextRequest) {
  try {
    await requirePermission("maintenance.view");
    const { searchParams } = new URL(req.url);
    const data = await listMaintenancePlans(searchParams.get("assetId") ?? undefined);
    return NextResponse.json({ data });
  } catch (err) {
    return toErrorResponse(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await requirePermission("maintenance.create");
    const input = createSchema.parse(await req.json());
    const plan = await createMaintenancePlan(input, session.sub);
    return NextResponse.json({ data: plan }, { status: 201 });
  } catch (err) {
    return toErrorResponse(err);
  }
}
