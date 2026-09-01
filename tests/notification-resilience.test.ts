import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("@/lib/prisma", () => ({
  prisma: {
    integrationEvent: { create: vi.fn().mockRejectedValue(new Error("db is down")) },
    user: { findMany: vi.fn().mockResolvedValue([]) },
    notification: { create: vi.fn(), findFirst: vi.fn() },
    notificationLog: { create: vi.fn(), findMany: vi.fn().mockResolvedValue([]) },
    asset: { findUnique: vi.fn() },
    lineGroup: { findFirst: vi.fn() },
    notificationRule: { findFirst: vi.fn() },
  },
}));

import { emitEvent } from "@/server/notifications/notificationService";
import { prisma } from "@/lib/prisma";

describe("Notification engine resilience (spec 11.6 / 20: LINE/DB failures must not fail the caller)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("swallows a database failure instead of throwing back to the caller", async () => {
    await expect(
      emitEvent({ eventType: "REPAIR_REPORTED", assetId: "asset-1", repairId: "repair-1", title: "t", body: "b" }),
    ).resolves.toBeUndefined();

    expect(prisma.integrationEvent.create).toHaveBeenCalled();
  });
});
