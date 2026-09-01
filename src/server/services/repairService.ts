import { prisma } from "@/lib/prisma";
import { nextRepairNumber } from "@/server/services/numberGenerator";
import { recordAudit } from "@/server/services/auditService";
import { emitEvent } from "@/server/notifications/notificationService";
import { createRepairLinkedDowntime, closeRepairLinkedDowntime } from "@/server/services/downtimeService";
import { ApiError } from "@/lib/api-error";
import type { AttachmentType, Prisma, RepairPriority, RepairStatus } from "@prisma/client";

/**
 * Repair state machine (spec 5.2):
 *   REPORTED -> ASSIGNED -> INSPECTION -> WAITING_APPROVAL -> REPAIRING -> TESTING -> COMPLETED
 *                                   \-> WAITING_PARTS / WAITING_VENDOR / ON_HOLD ->/
 *   COMPLETED -> REOPENED
 *   any active state -> CANCELLED
 */
export const REPAIR_TRANSITIONS: Record<RepairStatus, RepairStatus[]> = {
  REPORTED: ["ASSIGNED", "CANCELLED"],
  ASSIGNED: ["INSPECTION", "WAITING_PARTS", "WAITING_VENDOR", "ON_HOLD", "CANCELLED"],
  INSPECTION: ["WAITING_APPROVAL", "REPAIRING", "WAITING_PARTS", "WAITING_VENDOR", "ON_HOLD", "CANCELLED"],
  WAITING_APPROVAL: ["REPAIRING", "ON_HOLD", "CANCELLED"],
  WAITING_PARTS: ["REPAIRING", "INSPECTION", "ON_HOLD", "CANCELLED"],
  WAITING_VENDOR: ["REPAIRING", "INSPECTION", "ON_HOLD", "CANCELLED"],
  ON_HOLD: ["REPAIRING", "INSPECTION", "ASSIGNED", "WAITING_PARTS", "WAITING_VENDOR", "CANCELLED"],
  REPAIRING: ["TESTING", "WAITING_PARTS", "WAITING_VENDOR", "ON_HOLD", "CANCELLED"],
  TESTING: ["COMPLETED", "REPAIRING", "CANCELLED"],
  COMPLETED: ["REOPENED"],
  REOPENED: ["ASSIGNED", "INSPECTION", "REPAIRING", "CANCELLED"],
  CANCELLED: [],
};

const ACTIVE_STATUSES: RepairStatus[] = Object.keys(REPAIR_TRANSITIONS).filter(
  (s) => s !== "COMPLETED" && s !== "CANCELLED",
) as RepairStatus[];

export interface CreateRepairInput {
  assetId: string;
  problemTitle: string;
  problemDescription?: string;
  priority?: RepairPriority;
  severity?: string;
}

export async function createRepair(input: CreateRepairInput, actorUserId: string) {
  const asset = await prisma.asset.findUnique({ where: { id: input.assetId } });
  if (!asset) throw ApiError.badRequest("Unknown asset");

  const repairNumber = await nextRepairNumber();

  const repair = await prisma.$transaction(async (tx) => {
    const created = await tx.repairJob.create({
      data: {
        repairNumber,
        assetId: input.assetId,
        reportedById: actorUserId,
        problemTitle: input.problemTitle,
        problemDescription: input.problemDescription,
        priority: input.priority ?? "MEDIUM",
        severity: input.severity,
        repairStatus: "REPORTED",
      },
    });
    await tx.repairHistory.create({
      data: { repairId: created.id, newStatus: "REPORTED", userId: actorUserId, comment: "Repair reported" },
    });
    await tx.asset.update({ where: { id: input.assetId }, data: { assetStatus: "UNDER_REPAIR", operationalStatus: "FAULT" } });
    return created;
  });

  await createRepairLinkedDowntime({ assetId: input.assetId, repairId: repair.id, startTime: repair.reportedAt });

  await recordAudit({ entityType: "RepairJob", entityId: repair.id, action: "CREATE", userId: actorUserId, newValue: repair as unknown as Prisma.InputJsonValue });

  await emitEvent({
    eventType: repair.priority === "CRITICAL" ? "REPAIR_CRITICAL" : "REPAIR_REPORTED",
    assetId: input.assetId,
    repairId: repair.id,
    priority: repair.priority,
    title: `New repair: ${asset.assetCode} - ${asset.assetName}`,
    body: `${input.problemTitle} (Priority: ${repair.priority}, Ticket: ${repairNumber})`,
  });

  return repair;
}

export async function getRepairOr404(repairId: string) {
  const repair = await prisma.repairJob.findUnique({
    where: { id: repairId },
    include: {
      asset: { include: { category: true } },
      reportedBy: { select: { id: true, name: true } },
      assignedTo: { select: { id: true, name: true } },
      history: { orderBy: { createdAt: "asc" }, include: { user: { select: { id: true, name: true } } } },
      attachments: { include: { file: true }, orderBy: { createdAt: "asc" } },
      parts: { include: { part: true } },
      vendor: true,
    },
  });
  if (!repair) throw ApiError.notFound("Repair job not found");
  return repair;
}

export interface ListRepairsFilter {
  assetId?: string;
  repairStatus?: RepairStatus;
  priority?: RepairPriority;
  assignedToId?: string;
}

export async function listRepairs(filter: ListRepairsFilter, page: number, pageSize: number) {
  const where: Prisma.RepairJobWhereInput = {
    assetId: filter.assetId,
    repairStatus: filter.repairStatus,
    priority: filter.priority,
    assignedToId: filter.assignedToId,
  };
  const [data, total] = await Promise.all([
    prisma.repairJob.findMany({
      where,
      include: { asset: { select: { assetCode: true, assetName: true, categoryId: true } }, assignedTo: { select: { name: true } } },
      orderBy: { reportedAt: "desc" },
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
    prisma.repairJob.count({ where }),
  ]);
  return { data, total };
}

export interface AssignRepairInput {
  assignedToId?: string;
  assignedTeam?: string;
}

export async function assignRepair(repairId: string, input: AssignRepairInput, actorUserId: string) {
  const repair = await getRepairOr404(repairId);

  // Reassigning an already-assigned job just updates who owns it; only a
  // fresh REPORTED job needs the REPORTED -> ASSIGNED state transition.
  if (repair.repairStatus === "REPORTED") {
    await changeStatus(repairId, "ASSIGNED", actorUserId, "Assigned");
  }

  const updated = await prisma.repairJob.update({
    where: { id: repairId },
    data: { assignedToId: input.assignedToId, assignedTeam: input.assignedTeam },
  });

  await recordAudit({
    entityType: "RepairJob",
    entityId: repairId,
    action: "ASSIGN",
    userId: actorUserId,
    oldValue: { assignedToId: repair.assignedToId, assignedTeam: repair.assignedTeam },
    newValue: { assignedToId: input.assignedToId, assignedTeam: input.assignedTeam },
  });

  await emitEvent({
    eventType: "REPAIR_ASSIGNED",
    assetId: repair.assetId,
    repairId,
    title: `Repair assigned: ${repair.repairNumber}`,
    body: `${repair.problemTitle} has been assigned${input.assignedTeam ? ` to ${input.assignedTeam}` : ""}.`,
  });

  return updated;
}

export interface UpdateRepairTechnicalInput {
  diagnosis?: string;
  rootCause?: string;
  solution?: string;
  completionNote?: string;
  laborCost?: number;
  partsCost?: number;
  vendorCost?: number;
  otherCost?: number;
  vendorId?: string;
}

export async function updateRepairTechnical(repairId: string, input: UpdateRepairTechnicalInput, actorUserId: string) {
  const existing = await getRepairOr404(repairId);

  const laborCost = input.laborCost ?? Number(existing.laborCost);
  const partsCost = input.partsCost ?? Number(existing.partsCost);
  const vendorCost = input.vendorCost ?? Number(existing.vendorCost);
  const otherCost = input.otherCost ?? Number(existing.otherCost);

  const updated = await prisma.repairJob.update({
    where: { id: repairId },
    data: {
      diagnosis: input.diagnosis,
      rootCause: input.rootCause,
      solution: input.solution,
      completionNote: input.completionNote,
      vendorId: input.vendorId,
      laborCost,
      partsCost,
      vendorCost,
      otherCost,
      totalCost: laborCost + partsCost + vendorCost + otherCost,
    },
  });

  await recordAudit({
    entityType: "RepairJob",
    entityId: repairId,
    action: "UPDATE",
    userId: actorUserId,
    oldValue: existing as unknown as Prisma.InputJsonValue,
    newValue: updated as unknown as Prisma.InputJsonValue,
  });

  return updated;
}

async function assertCompletionEvidenceSatisfied(repairId: string) {
  const repair = await prisma.repairJob.findUnique({
    where: { id: repairId },
    include: { asset: { include: { category: true } }, attachments: true, parts: true },
  });
  if (!repair) throw ApiError.notFound("Repair job not found");

  const category = repair.asset.category;
  if (!category.completionEvidenceRequired) return;

  const hasCompletionPhoto = repair.attachments.some((a) => a.attachmentType === "COMPLETION" || a.attachmentType === "TEST_RESULT");
  if (!hasCompletionPhoto) {
    throw ApiError.badRequest(
      `${category.name} requires at least one COMPLETION or TEST_RESULT photo before a repair can be completed`,
    );
  }

  const missing: string[] = [];
  for (const field of category.requiredCompletionFields) {
    if (field === "root_cause" && !repair.rootCause) missing.push("root_cause");
    if (field === "solution" && !repair.solution) missing.push("solution");
    if (field === "test_result" && !repair.attachments.some((a) => a.attachmentType === "TEST_RESULT")) missing.push("test_result");
    if (field === "parts_used" && repair.parts.length === 0) missing.push("parts_used");
  }
  if (missing.length > 0) {
    throw ApiError.badRequest(`Missing required completion fields: ${missing.join(", ")}`, { missing });
  }
}

export async function changeStatus(
  repairId: string,
  newStatus: RepairStatus,
  actorUserId: string,
  comment?: string,
) {
  const repair = await prisma.repairJob.findUnique({ where: { id: repairId } });
  if (!repair) throw ApiError.notFound("Repair job not found");

  const allowed = REPAIR_TRANSITIONS[repair.repairStatus];
  if (!allowed.includes(newStatus)) {
    throw ApiError.conflict(`Cannot move repair from ${repair.repairStatus} to ${newStatus}`);
  }

  if (newStatus === "COMPLETED") {
    await assertCompletionEvidenceSatisfied(repairId);
  }

  const now = new Date();
  const data: Prisma.RepairJobUpdateInput = { repairStatus: newStatus };
  if (newStatus === "REPAIRING" && !repair.startedAt) data.startedAt = now;
  if (newStatus === "COMPLETED") {
    const downtimeStart = repair.downtimeStart ?? repair.reportedAt;
    data.completedAt = now;
    data.downtimeEnd = now;
    data.downtimeStart = downtimeStart;
    data.downtimeMinutes = Math.max(0, Math.round((now.getTime() - downtimeStart.getTime()) / 60000));
  }
  if (newStatus === "REOPENED") {
    data.completedAt = null;
  }

  const updated = await prisma.$transaction(async (tx) => {
    const result = await tx.repairJob.update({ where: { id: repairId }, data });
    await tx.repairHistory.create({
      data: { repairId, oldStatus: repair.repairStatus, newStatus, userId: actorUserId, comment },
    });

    if (newStatus === "COMPLETED" || newStatus === "CANCELLED") {
      const stillBroken = await tx.repairJob.count({
        where: { assetId: repair.assetId, repairStatus: { in: ACTIVE_STATUSES }, id: { not: repairId } },
      });
      if (stillBroken === 0) {
        await tx.asset.update({ where: { id: repair.assetId }, data: { assetStatus: "ACTIVE", operationalStatus: "RUNNING" } });
      }
    } else if (ACTIVE_STATUSES.includes(newStatus)) {
      await tx.asset.update({ where: { id: repair.assetId }, data: { assetStatus: "UNDER_REPAIR", operationalStatus: "FAULT" } });
    }

    return result;
  });

  if (newStatus === "COMPLETED") {
    await closeRepairLinkedDowntime(repairId, now);
  }

  await recordAudit({ entityType: "RepairJob", entityId: repairId, action: "STATUS_CHANGE", userId: actorUserId, oldValue: { status: repair.repairStatus }, newValue: { status: newStatus, comment } });

  if (newStatus === "WAITING_PARTS") {
    await emitEvent({ eventType: "REPAIR_WAITING_PARTS", assetId: repair.assetId, repairId, title: `Repair waiting for parts: ${repair.repairNumber}`, body: comment ?? repair.problemTitle });
  }
  if (newStatus === "COMPLETED") {
    await emitEvent({
      eventType: "REPAIR_COMPLETED",
      assetId: repair.assetId,
      repairId,
      title: `Repair completed: ${repair.repairNumber}`,
      body: `${repair.solution ?? repair.problemTitle}. Downtime: ${updated.downtimeMinutes ?? 0} min.`,
    });
  }

  return updated;
}

export async function addRepairAttachment(
  repairId: string,
  attachmentType: AttachmentType,
  fileId: string,
  actorUserId: string,
) {
  await getRepairOr404(repairId);
  const attachment = await prisma.repairAttachment.create({
    data: { repairId, attachmentType, fileId, uploadedById: actorUserId },
  });
  await recordAudit({ entityType: "RepairAttachment", entityId: attachment.id, action: "CREATE", userId: actorUserId, newValue: attachment as unknown as Prisma.InputJsonValue });
  return attachment;
}

export async function addRepairPart(
  repairId: string,
  input: { partId: string; quantity: number },
  actorUserId: string,
) {
  const part = await prisma.part.findUnique({ where: { id: input.partId } });
  if (!part) throw ApiError.badRequest("Unknown part");

  const totalCost = Number(part.unitCost) * input.quantity;

  const [repairPart] = await prisma.$transaction([
    prisma.repairPart.create({
      data: { repairId, partId: input.partId, quantity: input.quantity, unitCost: part.unitCost, totalCost },
    }),
    prisma.part.update({ where: { id: input.partId }, data: { currentStock: { decrement: input.quantity } } }),
  ]);

  const repair = await prisma.repairJob.findUniqueOrThrow({ where: { id: repairId } });
  await updateRepairTechnical(repairId, { partsCost: Number(repair.partsCost) + totalCost }, actorUserId);

  return repairPart;
}
