import { prisma } from "@/lib/prisma";

/** Atomic per-key counter backed by a single upsert statement (safe under concurrency). */
async function nextSequenceValue(key: string): Promise<number> {
  const rows = await prisma.$queryRaw<{ last_value: number }[]>`
    INSERT INTO number_sequences (key, last_value) VALUES (${key}, 1)
    ON CONFLICT (key) DO UPDATE SET last_value = number_sequences.last_value + 1
    RETURNING last_value;
  `;
  return rows[0].last_value;
}

/** e.g. PRN-001, MAC-014 (spec 4.1) */
export async function nextAssetCode(categoryPrefix: string): Promise<string> {
  const value = await nextSequenceValue(`asset:${categoryPrefix}`);
  return `${categoryPrefix}-${String(value).padStart(3, "0")}`;
}

/** e.g. REP-2026-000001 (spec 5.1) */
export async function nextRepairNumber(date = new Date()): Promise<string> {
  const year = date.getFullYear();
  const value = await nextSequenceValue(`repair:${year}`);
  return `REP-${year}-${String(value).padStart(6, "0")}`;
}
