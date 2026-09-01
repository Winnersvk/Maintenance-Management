import { describe, it, expect } from "vitest";
import { computeNextDue } from "@/server/services/maintenanceService";
import type { MaintenancePlan } from "@prisma/client";

function fakePlan(overrides: Partial<MaintenancePlan>): MaintenancePlan {
  return {
    id: "plan-1",
    name: "Test Plan",
    assetId: "asset-1",
    templateId: null,
    triggerType: "CALENDAR_INTERVAL",
    intervalValue: null,
    intervalUnit: null,
    lastCompletedAt: null,
    nextDueAt: null,
    lastMeterValue: null,
    nextMeterValue: null,
    assignedTeam: null,
    assignedUserId: null,
    checklistRequired: true,
    approvalRequired: false,
    active: true,
    reminderDaysBefore: [7, 3, 1],
    createdAt: new Date(),
    updatedAt: new Date(),
    ...overrides,
  } as MaintenancePlan;
}

describe("computeNextDue (spec 7: Preventive Maintenance trigger types)", () => {
  it("advances a CALENDAR_INTERVAL plan by N days off the completion date", () => {
    const plan = fakePlan({ triggerType: "CALENDAR_INTERVAL", intervalValue: 7 as never, intervalUnit: "DAY" });
    const completedAt = new Date("2026-01-01T00:00:00.000Z");

    const { nextDueAt } = computeNextDue(plan, completedAt);

    expect(nextDueAt?.toISOString()).toBe("2026-01-08T00:00:00.000Z");
  });

  it("advances a CALENDAR_INTERVAL plan by N months", () => {
    const plan = fakePlan({ triggerType: "CALENDAR_INTERVAL", intervalValue: 3 as never, intervalUnit: "MONTH" });
    const completedAt = new Date("2026-01-15T00:00:00.000Z");

    const { nextDueAt } = computeNextDue(plan, completedAt);

    expect(nextDueAt?.toISOString()).toBe("2026-04-15T00:00:00.000Z");
  });

  it("does not re-arm a one-off DATE plan (admin must set a fresh date)", () => {
    const plan = fakePlan({ triggerType: "DATE", nextDueAt: new Date("2026-01-01T00:00:00.000Z") });

    const { nextDueAt } = computeNextDue(plan, new Date("2026-01-01T00:00:00.000Z"));

    expect(nextDueAt).toBeNull();
  });

  it("advances a MILEAGE plan by the interval off the reading at completion", () => {
    const plan = fakePlan({ triggerType: "MILEAGE", intervalValue: 10000 as never, lastMeterValue: 40000 as never });

    const { nextMeterValue } = computeNextDue(plan, new Date(), 42000);

    expect(nextMeterValue).toBe(52000);
  });

  it("falls back to the plan's last meter value when no reading is supplied at completion", () => {
    const plan = fakePlan({ triggerType: "OPERATING_HOURS", intervalValue: 500 as never, lastMeterValue: 1000 as never });

    const { nextMeterValue } = computeNextDue(plan, new Date());

    expect(nextMeterValue).toBe(1500);
  });
});
