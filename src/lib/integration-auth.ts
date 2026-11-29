import { createHash, timingSafeEqual } from "node:crypto";
import type { NextRequest } from "next/server";
import { ApiError } from "@/lib/api-error";
import { prisma } from "@/lib/prisma";

/**
 * System-to-system auth for WinFlow (winflow.winnersign.com).
 * WinFlow's backend sends `x-api-key: <WINFLOW_API_KEY>`; nothing else in this app accepts the key.
 * No key configured → every integration call is refused.
 */
export function requireWinflowKey(req: NextRequest): void {
  const expected = process.env.WINFLOW_API_KEY;
  if (!expected || expected.length < 24) throw ApiError.forbidden("WinFlow integration is not configured");
  const got = req.headers.get("x-api-key") ?? "";
  const a = createHash("sha256").update(got).digest();
  const b = createHash("sha256").update(expected).digest();
  if (!got || !timingSafeEqual(a, b)) throw ApiError.unauthorized("Invalid integration key");
}

const SERVICE_EMAIL = "winflow@integration.local";

/**
 * The user that repair tickets opened from WinFlow are recorded under.
 * Inactive and with an unusable password hash, so it can never sign in.
 */
export async function winflowServiceUserId(): Promise<string> {
  const u = await prisma.user.upsert({
    where: { email: SERVICE_EMAIL },
    update: {},
    create: { email: SERVICE_EMAIL, name: "WinFlow (ระบบเชื่อมต่อ)", passwordHash: "!disabled", active: false },
  });
  return u.id;
}

export const TOOL_CATEGORY_CODE = "TOL";
