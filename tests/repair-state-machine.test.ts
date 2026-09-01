import { describe, it, expect } from "vitest";
import { REPAIR_TRANSITIONS } from "@/server/services/repairService";

describe("Repair state machine (spec 5.2)", () => {
  it("allows the golden path: REPORTED -> ASSIGNED -> INSPECTION -> REPAIRING -> TESTING -> COMPLETED", () => {
    expect(REPAIR_TRANSITIONS.REPORTED).toContain("ASSIGNED");
    expect(REPAIR_TRANSITIONS.ASSIGNED).toContain("INSPECTION");
    expect(REPAIR_TRANSITIONS.INSPECTION).toContain("REPAIRING");
    expect(REPAIR_TRANSITIONS.REPAIRING).toContain("TESTING");
    expect(REPAIR_TRANSITIONS.TESTING).toContain("COMPLETED");
  });

  it("allows CANCELLED from every active state but not from a terminal state", () => {
    const terminal = ["COMPLETED", "CANCELLED"] as const;
    for (const [status, nextStates] of Object.entries(REPAIR_TRANSITIONS)) {
      if (terminal.includes(status as (typeof terminal)[number])) continue;
      expect(nextStates, `${status} should allow CANCELLED`).toContain("CANCELLED");
    }
    expect(REPAIR_TRANSITIONS.CANCELLED).toEqual([]);
  });

  it("only allows COMPLETED to move to REOPENED", () => {
    expect(REPAIR_TRANSITIONS.COMPLETED).toEqual(["REOPENED"]);
  });

  it("routes WAITING_PARTS / WAITING_VENDOR / ON_HOLD back into the main flow (spec's branch/merge)", () => {
    expect(REPAIR_TRANSITIONS.WAITING_PARTS).toContain("REPAIRING");
    expect(REPAIR_TRANSITIONS.WAITING_VENDOR).toContain("REPAIRING");
    expect(REPAIR_TRANSITIONS.ON_HOLD).toContain("REPAIRING");
  });

  it("rejects skipping straight from REPORTED to COMPLETED", () => {
    expect(REPAIR_TRANSITIONS.REPORTED).not.toContain("COMPLETED");
  });
});
