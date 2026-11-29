import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { ApiError, toErrorResponse } from "@/lib/api-error";
import { requireWinflowKey, TOOL_CATEGORY_CODE, winflowServiceUserId } from "@/lib/integration-auth";
import { prisma } from "@/lib/prisma";
import { createRepair } from "@/server/services/repairService";

const Body = z.object({
  problemTitle: z.string().trim().min(1).max(200),
  problemDescription: z.string().trim().max(4000).optional(),
  priority: z.enum(["LOW", "MEDIUM", "HIGH", "CRITICAL"]).optional(),
  /** WinFlow requisition-line id — the same return never opens two tickets */
  externalId: z.string().trim().min(1).max(100),
});

/**
 * WinFlow → a borrowed tool came back damaged/lost: open a repair ticket here.
 * Idempotent on externalId. The asset becomes UNDER_REPAIR, which WinFlow picks up on its next sync.
 */
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    requireWinflowKey(req);
    const { id } = await params;
    const body = Body.parse(await req.json());
    const asset = await prisma.asset.findFirst({
      where: { OR: [{ id }, { assetCode: id }], category: { code: TOOL_CATEGORY_CODE } },
      select: { id: true },
    });
    if (!asset) throw ApiError.notFound("Tool not found");

    const existing = await prisma.repairJob.findFirst({
      where: { externalSource: "winflow", externalId: body.externalId },
      select: { id: true, repairNumber: true },
    });
    if (existing) return NextResponse.json({ data: { ...existing, duplicate: true } });

    const actor = await winflowServiceUserId();
    const repair = await createRepair(
      {
        assetId: asset.id,
        problemTitle: body.problemTitle,
        problemDescription: body.problemDescription,
        priority: body.priority ?? "MEDIUM",
      },
      actor,
    );
    await prisma.repairJob.update({
      where: { id: repair.id },
      data: { externalSource: "winflow", externalId: body.externalId },
    });
    return NextResponse.json({ data: { id: repair.id, repairNumber: repair.repairNumber, duplicate: false } }, { status: 201 });
  } catch (err) {
    return toErrorResponse(err);
  }
}
