import { describe, it, expect } from "vitest";
import { computeDurationMinutes } from "@/server/services/downtimeService";

describe("computeDurationMinutes (spec 8.1: duration_minutes is always derived)", () => {
  it("returns null while the downtime record is still open", () => {
    expect(computeDurationMinutes(new Date("2026-01-01T00:00:00Z"), null)).toBeNull();
  });

  it("computes whole minutes between start and end", () => {
    const start = new Date("2026-01-01T00:00:00Z");
    const end = new Date("2026-01-01T02:35:00Z");
    expect(computeDurationMinutes(start, end)).toBe(155);
  });

  it("never returns a negative duration even if end precedes start", () => {
    const start = new Date("2026-01-01T02:00:00Z");
    const end = new Date("2026-01-01T01:00:00Z");
    expect(computeDurationMinutes(start, end)).toBe(0);
  });

  it("rounds partial minutes", () => {
    const start = new Date("2026-01-01T00:00:00.000Z");
    const end = new Date("2026-01-01T00:00:45.000Z");
    expect(computeDurationMinutes(start, end)).toBe(1);
  });
});
