import { prisma } from "@/lib/prisma";
import { emitEvent } from "@/server/notifications/notificationService";
import { differenceInCalendarDays, startOfDay } from "date-fns";
import type { NotificationEventType } from "@prisma/client";

/**
 * Periodic scan for date-driven reminders: PM due/overdue (spec 7.3, 7.4)
 * and vehicle document renewals (spec 9.2). Runs on an hourly tick from
 * instrumentation.ts; each check is deduped against notifications already
 * sent "today" so re-running the scan is safe (idempotent).
 */

async function alreadyNotifiedToday(eventType: NotificationEventType, relatedEntityId: string): Promise<boolean> {
  const since = startOfDay(new Date());
  const existing = await prisma.notification.findFirst({
    where: { eventType, relatedEntityId, createdAt: { gte: since } },
    select: { id: true },
  });
  return !!existing;
}

async function scanMaintenancePlans() {
  const plans = await prisma.maintenancePlan.findMany({
    where: { active: true, nextDueAt: { not: null } },
    include: { asset: { select: { id: true, assetName: true, assetCode: true } } },
  });

  const today = startOfDay(new Date());

  for (const plan of plans) {
    if (!plan.nextDueAt) continue;
    const dueDate = startOfDay(plan.nextDueAt);
    const daysUntilDue = differenceInCalendarDays(dueDate, today);
    const relatedEntity = { type: "MaintenancePlan", id: plan.id };

    if (daysUntilDue < 0) {
      if (await alreadyNotifiedToday("PM_OVERDUE", plan.id)) continue;
      await emitEvent({
        eventType: "PM_OVERDUE",
        assetId: plan.asset.id,
        relatedEntity,
        title: `PM overdue: ${plan.asset.assetCode}`,
        body: `${plan.name} for ${plan.asset.assetName} is overdue (was due ${dueDate.toDateString()}).`,
      });
      continue;
    }

    if (plan.reminderDaysBefore.includes(daysUntilDue) || daysUntilDue === 0) {
      if (await alreadyNotifiedToday("PM_DUE", plan.id)) continue;
      await emitEvent({
        eventType: "PM_DUE",
        assetId: plan.asset.id,
        relatedEntity,
        title: `PM due soon: ${plan.asset.assetCode}`,
        body: `${plan.name} for ${plan.asset.assetName} is due ${daysUntilDue === 0 ? "today" : `in ${daysUntilDue} day(s)`}.`,
      });
    }
  }
}

async function scanVehicleDocuments() {
  const documents = await prisma.vehicleDocument.findMany({
    include: { asset: { select: { id: true, assetName: true, assetCode: true } } },
  });

  const today = startOfDay(new Date());
  const eventTypeByDocType: Partial<Record<string, NotificationEventType>> = {
    INSURANCE: "VEHICLE_INSURANCE_EXPIRING",
    COMPULSORY_INSURANCE: "VEHICLE_COMPULSORY_INSURANCE_EXPIRING",
    VEHICLE_TAX: "VEHICLE_TAX_EXPIRING",
  };

  for (const doc of documents) {
    const eventType = eventTypeByDocType[doc.documentType];
    if (!eventType) continue; // REGISTRATION/INSPECTION/OTHER have no dedicated event in V1

    const daysUntilExpiry = differenceInCalendarDays(startOfDay(doc.expiryDate), today);
    if (!doc.reminderDays.includes(daysUntilExpiry)) continue;
    if (await alreadyNotifiedToday(eventType, doc.id)) continue;

    await emitEvent({
      eventType,
      assetId: doc.asset.id,
      relatedEntity: { type: "VehicleDocument", id: doc.id },
      title: `${doc.documentType.replace(/_/g, " ")} expiring: ${doc.asset.assetCode}`,
      body: `${doc.asset.assetName} - expires in ${daysUntilExpiry} day(s) (${doc.expiryDate.toDateString()}).`,
    });
  }
}

async function scanWarranty() {
  const assets = await prisma.asset.findMany({
    where: { warrantyExpiry: { not: null }, archivedAt: null },
    select: { id: true, assetCode: true, assetName: true, warrantyExpiry: true },
  });
  const today = startOfDay(new Date());

  for (const asset of assets) {
    if (!asset.warrantyExpiry) continue;
    const daysUntilExpiry = differenceInCalendarDays(startOfDay(asset.warrantyExpiry), today);
    if (![30, 7].includes(daysUntilExpiry)) continue;
    if (await alreadyNotifiedToday("WARRANTY_EXPIRING", asset.id)) continue;

    await emitEvent({
      eventType: "WARRANTY_EXPIRING",
      assetId: asset.id,
      title: `Warranty expiring: ${asset.assetCode}`,
      body: `${asset.assetName} warranty expires in ${daysUntilExpiry} day(s).`,
    });
  }
}

async function scanLowStockParts() {
  const lowStockParts = await prisma.$queryRaw<{ id: string; part_code: string; part_name: string; current_stock: string; minimum_stock: string }[]>`
    SELECT id, part_code, part_name, current_stock, minimum_stock
    FROM parts
    WHERE current_stock <= minimum_stock
  `;

  for (const part of lowStockParts) {
    if (await alreadyNotifiedToday("PART_LOW_STOCK", part.id)) continue;
    await emitEvent({
      eventType: "PART_LOW_STOCK",
      relatedEntity: { type: "Part", id: part.id },
      title: `Low stock: ${part.part_name}`,
      body: `${part.part_name} (${part.part_code}) stock is ${part.current_stock} (minimum ${part.minimum_stock}).`,
    });
  }
}

export async function scanDueReminders(): Promise<void> {
  await scanMaintenancePlans();
  await scanVehicleDocuments();
  await scanWarranty();
  await scanLowStockParts();
}
