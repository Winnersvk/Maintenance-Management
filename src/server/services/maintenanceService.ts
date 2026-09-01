import { prisma } from "@/lib/prisma";
import { recordAudit } from "@/server/services/auditService";
import { emitEvent } from "@/server/notifications/notificationService";
import { ApiError } from "@/lib/api-error";
import { addDays, addMonths, addWeeks, addYears } from "date-fns";
import type { ChecklistResult, MaintenancePlan, MaintenanceRecordStatus, PMTriggerType, Prisma } from "@prisma/client";

export interface CreatePlanInput {
  name: string;
  assetId: string;
  templateId?: string;
  triggerType: PMTriggerType;
  intervalValue?: number;
  intervalUnit?: string; // DAY | WEEK | MONTH | YEAR | KM | HOUR | COUNT
  nextDueAt?: string;
  nextMeterValue?: number;
  assignedTeam?: string;
  assignedUserId?: string;
  checklistRequired?: boolean;
  approvalRequired?: boolean;
  reminderDaysBefore?: number[];
}

export async function createMaintenancePlan(input: CreatePlanInput, actorUserId: string) {
  const asset = await prisma.asset.findUnique({ where: { id: input.assetId } });
  if (!asset) throw ApiError.badRequest("Unknown asset");

  const plan = await prisma.maintenancePlan.create({
    data: {
      name: input.name,
      assetId: input.assetId,
      templateId: input.templateId,
      triggerType: input.triggerType,
      intervalValue: input.intervalValue,
      intervalUnit: input.intervalUnit,
      nextDueAt: input.nextDueAt ? new Date(input.nextDueAt) : undefined,
      nextMeterValue: input.nextMeterValue,
      assignedTeam: input.assignedTeam,
      assignedUserId: input.assignedUserId,
      checklistRequired: input.checklistRequired ?? true,
      approvalRequired: input.approvalRequired ?? false,
      reminderDaysBefore: input.reminderDaysBefore ?? [7, 3, 1],
    },
  });

  await recordAudit({ entityType: "MaintenancePlan", entityId: plan.id, action: "CREATE", userId: actorUserId, newValue: plan as unknown as Prisma.InputJsonValue });
  return plan;
}

export async function getMaintenancePlanOr404(planId: string) {
  const plan = await prisma.maintenancePlan.findUnique({
    where: { id: planId },
    include: {
      asset: { select: { assetCode: true, assetName: true } },
      records: { orderBy: { performedAt: "desc" }, take: 10, include: { performedBy: { select: { name: true } }, items: true } },
    },
  });
  if (!plan) throw ApiError.notFound("Maintenance plan not found");
  return plan;
}

export async function listMaintenancePlans(assetId?: string) {
  return prisma.maintenancePlan.findMany({
    where: { assetId, active: true },
    include: { asset: { select: { assetCode: true, assetName: true } } },
    orderBy: { nextDueAt: "asc" },
  });
}

/** Date-based intervals compound off the completion date; meter-based intervals compound off the reading (spec 7). */
export function computeNextDue(plan: MaintenancePlan, completedAt: Date, meterValueAtCompletion?: number) {
  const nextDueAt: Date | null = (() => {
    if (plan.triggerType === "DATE") return null; // one-off; admin sets a fresh date to re-arm it
    if (plan.triggerType !== "CALENDAR_INTERVAL" || !plan.intervalValue) return plan.nextDueAt;
    const n = Number(plan.intervalValue);
    switch (plan.intervalUnit) {
      case "DAY":
        return addDays(completedAt, n);
      case "WEEK":
        return addWeeks(completedAt, n);
      case "MONTH":
        return addMonths(completedAt, n);
      case "YEAR":
        return addYears(completedAt, n);
      default:
        return addDays(completedAt, n);
    }
  })();

  const nextMeterValue =
    ["MILEAGE", "OPERATING_HOURS", "USAGE_COUNTER"].includes(plan.triggerType) && plan.intervalValue
      ? (meterValueAtCompletion ?? Number(plan.lastMeterValue ?? 0)) + Number(plan.intervalValue)
      : plan.nextMeterValue;

  return { nextDueAt, nextMeterValue };
}

export interface CompletePMInput {
  checklist: { itemName: string; result: ChecklistResult; note?: string; photoFileId?: string }[];
  status?: MaintenanceRecordStatus;
  meterValueAtCompletion?: number;
  notes?: string;
  parts?: { partId: string; quantity: number }[];
}

export async function completeMaintenance(planId: string, input: CompletePMInput, actorUserId: string) {
  const plan = await prisma.maintenancePlan.findUnique({ where: { id: planId }, include: { asset: true } });
  if (!plan) throw ApiError.notFound("Maintenance plan not found");

  if (plan.checklistRequired && input.checklist.length === 0) {
    throw ApiError.badRequest("This plan requires a completed checklist");
  }

  const now = new Date();
  const { nextDueAt, nextMeterValue } = computeNextDue(plan, now, input.meterValueAtCompletion);

  const record = await prisma.$transaction(async (tx) => {
    const created = await tx.maintenanceRecord.create({
      data: {
        planId,
        assetId: plan.assetId,
        performedById: actorUserId,
        performedAt: now,
        status: input.status ?? "PASS",
        meterValueAtCompletion: input.meterValueAtCompletion,
        notes: input.notes,
        items: {
          create: input.checklist.map((item) => ({
            itemName: item.itemName,
            result: item.result,
            note: item.note,
            photoFileId: item.photoFileId,
          })),
        },
      },
    });

    for (const part of input.parts ?? []) {
      const partRecord = await tx.part.findUniqueOrThrow({ where: { id: part.partId } });
      await tx.maintenancePart.create({
        data: {
          recordId: created.id,
          partId: part.partId,
          quantity: part.quantity,
          unitCost: partRecord.unitCost,
          totalCost: Number(partRecord.unitCost) * part.quantity,
        },
      });
      await tx.part.update({ where: { id: part.partId }, data: { currentStock: { decrement: part.quantity } } });
    }

    await tx.maintenancePlan.update({
      where: { id: planId },
      data: {
        lastCompletedAt: now,
        nextDueAt,
        lastMeterValue: input.meterValueAtCompletion ?? plan.lastMeterValue,
        nextMeterValue,
        active: plan.triggerType === "DATE" ? false : plan.active,
      },
    });

    return created;
  });

  await recordAudit({ entityType: "MaintenanceRecord", entityId: record.id, action: "COMPLETE", userId: actorUserId, newValue: record as unknown as Prisma.InputJsonValue });

  await emitEvent({
    eventType: "PM_COMPLETED",
    assetId: plan.assetId,
    title: `PM completed: ${plan.asset.assetCode}`,
    body: `${plan.name} completed for ${plan.asset.assetName}.`,
  });

  return record;
}

export async function recordMeterReading(
  assetId: string,
  input: { meterType: "MILEAGE" | "OPERATING_HOURS" | "USAGE_COUNTER"; value: number; notes?: string },
  actorUserId: string,
) {
  const reading = await prisma.meterReading.create({
    data: { assetId, meterType: input.meterType, value: input.value, recordedBy: actorUserId, notes: input.notes },
  });

  if (input.meterType === "MILEAGE") {
    await prisma.vehicleDetail.updateMany({ where: { assetId }, data: { currentMileage: Math.trunc(input.value) } });
  }

  return reading;
}

export interface PMDashboardBucket {
  plan: MaintenancePlan & { asset: { assetCode: string; assetName: string } };
  bucket: "OVERDUE" | "DUE_TODAY" | "NEXT_7_DAYS" | "NEXT_30_DAYS";
  daysUntilDue?: number;
  meterRemaining?: number;
}

/** Powers the Upcoming PM dashboard (spec 7.4): Overdue / Due Today / Next 7 Days / Next 30 Days. */
export async function getUpcomingPM(): Promise<PMDashboardBucket[]> {
  const plans = await prisma.maintenancePlan.findMany({
    where: { active: true },
    include: { asset: { select: { assetCode: true, assetName: true } } },
  });

  const today = new Date();
  const startOfToday = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  const results: PMDashboardBucket[] = [];

  for (const plan of plans) {
    if (plan.nextDueAt) {
      const dueDay = new Date(plan.nextDueAt.getFullYear(), plan.nextDueAt.getMonth(), plan.nextDueAt.getDate());
      const daysUntilDue = Math.round((dueDay.getTime() - startOfToday.getTime()) / 86_400_000);
      let bucket: PMDashboardBucket["bucket"] | null = null;
      if (daysUntilDue < 0) bucket = "OVERDUE";
      else if (daysUntilDue === 0) bucket = "DUE_TODAY";
      else if (daysUntilDue <= 7) bucket = "NEXT_7_DAYS";
      else if (daysUntilDue <= 30) bucket = "NEXT_30_DAYS";
      if (bucket) results.push({ plan, bucket, daysUntilDue });
      continue;
    }

    if (plan.nextMeterValue && plan.intervalValue) {
      const remaining = Number(plan.nextMeterValue) - Number(plan.lastMeterValue ?? 0);
      const interval = Number(plan.intervalValue);
      let bucket: PMDashboardBucket["bucket"] | null = null;
      if (remaining <= 0) bucket = "OVERDUE";
      else if (remaining <= interval * 0.05) bucket = "DUE_TODAY";
      else if (remaining <= interval * 0.15) bucket = "NEXT_7_DAYS";
      else if (remaining <= interval * 0.3) bucket = "NEXT_30_DAYS";
      if (bucket) results.push({ plan, bucket, meterRemaining: remaining });
    }
  }

  return results;
}
