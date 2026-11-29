import { NextRequest, NextResponse } from "next/server";
import { toErrorResponse } from "@/lib/api-error";
import { requireWinflowKey, TOOL_CATEGORY_CODE } from "@/lib/integration-auth";
import { prisma } from "@/lib/prisma";

const CLOSED_REPAIR = ["COMPLETED", "CANCELLED"] as const;

/**
 * WinFlow → list every asset in the "เครื่องมือช่าง" (TOL) category with its usable status.
 * WinFlow keeps borrow/return; this system stays the source of truth for purchase, repair and retirement.
 */
export async function GET(req: NextRequest) {
  try {
    requireWinflowKey(req);
    const assets = await prisma.asset.findMany({
      where: { category: { code: TOOL_CATEGORY_CODE } },
      orderBy: { assetCode: "asc" },
      include: {
        supplier: { select: { supplierName: true } },
        location: { select: { name: true } },
        repairJobs: {
          where: { repairStatus: { notIn: [...CLOSED_REPAIR] } },
          orderBy: { reportedAt: "desc" },
          take: 1,
          select: { id: true, repairNumber: true, repairStatus: true, problemTitle: true, reportedAt: true },
        },
        _count: { select: { repairJobs: true } },
      },
    });
    const data = assets.map((a) => ({
      id: a.id,
      assetCode: a.assetCode,
      assetName: a.assetName,
      brand: a.brand,
      model: a.model,
      serialNumber: a.serialNumber,
      purchaseDate: a.purchaseDate,
      purchasePrice: a.purchasePrice === null ? null : Number(a.purchasePrice),
      supplier: a.supplier?.supplierName ?? null,
      warrantyExpiry: a.warrantyExpiry,
      location: a.location?.name ?? null,
      assetStatus: a.assetStatus,
      operationalStatus: a.operationalStatus,
      archived: a.archivedAt !== null,
      openRepair: a.repairJobs[0] ?? null,
      repairCount: a._count.repairJobs,
      notes: a.notes,
      updatedAt: a.updatedAt,
    }));
    return NextResponse.json({ data });
  } catch (err) {
    return toErrorResponse(err);
  }
}
