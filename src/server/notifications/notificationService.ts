import { prisma } from "@/lib/prisma";
import type { NotificationEventType, RepairPriority } from "@prisma/client";
import type { RoleCode } from "@/lib/permissions";
import { getLineAdapter } from "@/server/notifications/lineAdapter";

/**
 * Central Notification Engine (spec section 11). Business modules never call
 * LINE directly -- they call emitEvent() with a domain event, and this
 * engine decides who gets notified, on which channel, and when. It must
 * never let a delivery failure fail the caller's transaction (spec 11.6,
 * 14.2, 20 "Resilience"): every public function here swallows its own
 * errors after logging them.
 */

// Spec 5.2: notifying LINE on every status change would create spam --
// only these events go out over LINE by default. Everything else is
// in-app only. A NotificationRule row can still disable a given event.
const DEFAULT_LINE_EVENTS = new Set<NotificationEventType>([
  "REPAIR_REPORTED",
  "REPAIR_CRITICAL",
  "REPAIR_WAITING_PARTS",
  "REPAIR_COMPLETED",
  "VEHICLE_INSURANCE_EXPIRING",
  "VEHICLE_TAX_EXPIRING",
  "VEHICLE_COMPULSORY_INSURANCE_EXPIRING",
]);

// Which roles see which event type in their in-app notification feed.
const IN_APP_RECIPIENT_ROLES: Record<NotificationEventType, RoleCode[]> = {
  REPAIR_REPORTED: ["MAINTENANCE_MANAGER", "TECHNICIAN"],
  REPAIR_ASSIGNED: ["TECHNICIAN"],
  REPAIR_CRITICAL: ["MAINTENANCE_MANAGER", "MANAGEMENT", "TECHNICIAN"],
  REPAIR_WAITING_PARTS: ["MAINTENANCE_MANAGER"],
  REPAIR_COMPLETED: ["MAINTENANCE_MANAGER", "PRODUCTION"],
  PM_DUE: ["MAINTENANCE_MANAGER", "TECHNICIAN"],
  PM_OVERDUE: ["MAINTENANCE_MANAGER", "MANAGEMENT"],
  PM_COMPLETED: ["MAINTENANCE_MANAGER"],
  VEHICLE_INSURANCE_EXPIRING: ["VEHICLE_ADMIN"],
  VEHICLE_TAX_EXPIRING: ["VEHICLE_ADMIN"],
  VEHICLE_COMPULSORY_INSURANCE_EXPIRING: ["VEHICLE_ADMIN"],
  WARRANTY_EXPIRING: ["MAINTENANCE_MANAGER"],
  PART_LOW_STOCK: ["MAINTENANCE_MANAGER"],
};

export interface EmitEventParams {
  eventType: NotificationEventType;
  assetId?: string | null;
  repairId?: string | null;
  title: string;
  body: string;
  priority?: RepairPriority | null;
  imageUrls?: string[];
  /**
   * Override for what the notification is "about" when it isn't the asset
   * or repair itself (e.g. a maintenance plan, vehicle document, or part).
   * Used as the dedup key by reminderScanService. Defaults to repairId,
   * then assetId.
   */
  relatedEntity?: { type: string; id: string };
}

function resolveRelatedEntity(params: EmitEventParams): { type: string | null; id: string | null } {
  if (params.relatedEntity) return { type: params.relatedEntity.type, id: params.relatedEntity.id };
  if (params.repairId) return { type: "RepairJob", id: params.repairId };
  if (params.assetId) return { type: "Asset", id: params.assetId };
  return { type: null, id: null };
}

export async function emitEvent(params: EmitEventParams): Promise<void> {
  try {
    await logIntegrationEvent(params);
    await createInAppNotifications(params);
    await maybeQueueLineNotification(params);
  } catch (err) {
    // Never propagate -- a notification failure must not fail the caller's
    // repair/PM/downtime transaction (spec 11.6 "Reliability Rule").
    console.error("notificationService.emitEvent failed (swallowed):", err);
  }
}

async function logIntegrationEvent(params: EmitEventParams) {
  await prisma.integrationEvent.create({
    data: {
      eventType: params.eventType,
      payload: { assetId: params.assetId ?? null, repairId: params.repairId ?? null, title: params.title },
    },
  });
}

async function createInAppNotifications(params: EmitEventParams) {
  const roles = IN_APP_RECIPIENT_ROLES[params.eventType] ?? [];
  if (roles.length === 0) return;

  const users = await prisma.user.findMany({
    where: { active: true, userRoles: { some: { role: { code: { in: roles } } } } },
    select: { id: true },
  });

  const related = resolveRelatedEntity(params);

  for (const user of users) {
    const notification = await prisma.notification.create({
      data: {
        eventType: params.eventType,
        title: params.title,
        body: params.body,
        recipientUserId: user.id,
        channel: "IN_APP",
        relatedEntityType: related.type,
        relatedEntityId: related.id,
      },
    });
    await prisma.notificationLog.create({
      data: {
        notificationId: notification.id,
        channel: "IN_APP",
        status: "SENT",
        sentAt: new Date(),
      },
    });
  }
}

async function ruleAllowsLine(params: EmitEventParams, categoryId: string | null): Promise<boolean> {
  const rule = await prisma.notificationRule.findFirst({
    where: {
      eventType: params.eventType,
      channel: "LINE",
      OR: [{ assetCategoryId: categoryId }, { assetCategoryId: null }],
    },
    orderBy: { assetCategoryId: "desc" }, // category-specific rule wins over the wildcard
  });
  if (rule) return rule.enabled;
  return DEFAULT_LINE_EVENTS.has(params.eventType);
}

async function maybeQueueLineNotification(params: EmitEventParams) {
  let categoryId: string | null = null;
  if (params.assetId) {
    const asset = await prisma.asset.findUnique({ where: { id: params.assetId }, select: { categoryId: true } });
    categoryId = asset?.categoryId ?? null;
  }

  if (!(await ruleAllowsLine(params, categoryId))) return;
  if (!categoryId) return;

  const group = await prisma.lineGroup.findFirst({ where: { categoryId } });
  if (!group) return; // no LINE group routed for this category yet

  const notification = await prisma.notification.create({
    data: {
      eventType: params.eventType,
      title: params.title,
      body: params.body,
      channel: "LINE",
      relatedEntityType: params.repairId ? "RepairJob" : "Asset",
      relatedEntityId: params.repairId ?? params.assetId ?? null,
    },
  });
  await prisma.notificationLog.create({
    data: { notificationId: notification.id, channel: "LINE", status: "PENDING" },
  });
}

const MAX_LINE_ATTEMPTS = 5;

/** Background worker tick: attempts delivery for queued LINE notifications. Safe to call repeatedly/concurrently. */
export async function deliverPendingLineNotifications(): Promise<{ attempted: number; sent: number; failed: number }> {
  const pending = await prisma.notificationLog.findMany({
    where: { channel: "LINE", status: "PENDING", attemptCount: { lt: MAX_LINE_ATTEMPTS } },
    include: { notification: true },
    orderBy: { createdAt: "asc" },
    take: 20,
  });

  const adapter = getLineAdapter();
  let sent = 0;
  let failed = 0;

  for (const log of pending) {
    const asset = log.notification.relatedEntityType === "Asset"
      ? await prisma.asset.findUnique({ where: { id: log.notification.relatedEntityId ?? "" }, select: { categoryId: true } })
      : log.notification.relatedEntityType === "RepairJob"
        ? await prisma.repairJob.findUnique({ where: { id: log.notification.relatedEntityId ?? "" }, select: { asset: { select: { categoryId: true } } } }).then((r) => r?.asset)
        : null;

    const group = asset?.categoryId ? await prisma.lineGroup.findFirst({ where: { categoryId: asset.categoryId } }) : null;

    try {
      if (!group) throw new Error("No LINE group routed for this asset category");
      await adapter.sendToGroup(group.lineGroupId, { text: `${log.notification.title}\n${log.notification.body}` });
      await prisma.notificationLog.update({
        where: { id: log.id },
        data: { status: "SENT", sentAt: new Date(), attemptCount: { increment: 1 } },
      });
      sent += 1;
    } catch (err) {
      const attemptCount = log.attemptCount + 1;
      await prisma.notificationLog.update({
        where: { id: log.id },
        data: {
          attemptCount,
          lastError: err instanceof Error ? err.message : String(err),
          status: attemptCount >= MAX_LINE_ATTEMPTS ? "FAILED" : "PENDING",
        },
      });
      failed += 1;
    }
  }

  return { attempted: pending.length, sent, failed };
}
