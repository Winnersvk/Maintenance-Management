import { prisma } from "@/lib/prisma";
import { recordAudit } from "@/server/services/auditService";
import { ApiError } from "@/lib/api-error";
import type { DowntimeType, Prisma } from "@prisma/client";

/** duration_minutes is always derived, never trusted from input (spec 8.1). */
export function computeDurationMinutes(start: Date, end: Date | null): number | null {
  if (!end) return null;
  return Math.max(0, Math.round((end.getTime() - start.getTime()) / 60000));
}

export interface CreateManualDowntimeInput {
  assetId: string;
  downtimeType: DowntimeType;
  startTime: string;
  endTime?: string;
  reason?: string;
  notes?: string;
}

export async function createManualDowntime(input: CreateManualDowntimeInput, actorUserId: string) {
  const start = new Date(input.startTime);
  const end = input.endTime ? new Date(input.endTime) : null;

  const record = await prisma.downtimeRecord.create({
    data: {
      assetId: input.assetId,
      downtimeType: input.downtimeType,
      startTime: start,
      endTime: end,
      durationMinutes: computeDurationMinutes(start, end),
      source: "MANUAL",
      reason: input.reason,
      notes: input.notes,
    },
  });

  await recordAudit({ entityType: "DowntimeRecord", entityId: record.id, action: "CREATE", userId: actorUserId, newValue: record as unknown as Prisma.InputJsonValue });
  return record;
}

/** Creates the downtime record automatically linked to a new repair job (source = REPAIR). */
export async function createRepairLinkedDowntime(params: {
  assetId: string;
  repairId: string;
  startTime: Date;
  downtimeType?: DowntimeType;
}) {
  return prisma.downtimeRecord.create({
    data: {
      assetId: params.assetId,
      repairId: params.repairId,
      downtimeType: params.downtimeType ?? "BREAKDOWN",
      startTime: params.startTime,
      source: "REPAIR",
    },
  });
}

export async function closeRepairLinkedDowntime(repairId: string, endTime: Date) {
  const open = await prisma.downtimeRecord.findFirst({
    where: { repairId, endTime: null },
    orderBy: { startTime: "desc" },
  });
  if (!open) return null;
  return prisma.downtimeRecord.update({
    where: { id: open.id },
    data: { endTime, durationMinutes: computeDurationMinutes(open.startTime, endTime) },
  });
}

export async function closeManualDowntime(id: string, endTime: string, actorUserId: string) {
  const existing = await prisma.downtimeRecord.findUnique({ where: { id } });
  if (!existing) throw ApiError.notFound("Downtime record not found");
  const end = new Date(endTime);

  const updated = await prisma.downtimeRecord.update({
    where: { id },
    data: { endTime: end, durationMinutes: computeDurationMinutes(existing.startTime, end) },
  });

  await recordAudit({ entityType: "DowntimeRecord", entityId: id, action: "UPDATE", userId: actorUserId, oldValue: existing as unknown as Prisma.InputJsonValue, newValue: updated as unknown as Prisma.InputJsonValue });
  return updated;
}

/** current_downtime = now - start_time while the record is still open (spec 8.1). */
export function withCurrentDuration<T extends { startTime: Date; endTime: Date | null; durationMinutes: number | null }>(record: T) {
  return {
    ...record,
    currentDurationMinutes: record.endTime ? record.durationMinutes : computeDurationMinutes(record.startTime, new Date()),
  };
}

export async function listDowntimeForAsset(assetId: string) {
  const records = await prisma.downtimeRecord.findMany({ where: { assetId }, orderBy: { startTime: "desc" } });
  return records.map(withCurrentDuration);
}

export async function listOpenDowntime() {
  const records = await prisma.downtimeRecord.findMany({
    where: { endTime: null },
    include: { asset: { select: { assetCode: true, assetName: true } } },
    orderBy: { startTime: "asc" },
  });
  return records.map(withCurrentDuration);
}
