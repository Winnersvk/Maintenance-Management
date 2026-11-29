import { NextRequest, NextResponse } from "next/server";
import { ApiError, toErrorResponse } from "@/lib/api-error";
import { requireWinflowKey, TOOL_CATEGORY_CODE } from "@/lib/integration-auth";
import { prisma } from "@/lib/prisma";
import { getAssetCostSummary } from "@/server/services/assetService";

/** WinFlow → one tool: purchase info, lifetime cost and the full repair history. */
export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    requireWinflowKey(req);
    const { id } = await params;
    const a = await prisma.asset.findFirst({
      where: { OR: [{ id }, { assetCode: id }], category: { code: TOOL_CATEGORY_CODE } },
      include: {
        supplier: { select: { supplierName: true } },
        location: { select: { name: true } },
        repairJobs: {
          orderBy: { reportedAt: "desc" },
          take: 50,
          select: {
            id: true,
            repairNumber: true,
            repairStatus: true,
            priority: true,
            problemTitle: true,
            problemDescription: true,
            rootCause: true,
            solution: true,
            reportedAt: true,
            completedAt: true,
            totalCost: true,
            externalSource: true,
            reportedBy: { select: { name: true } },
            assignedTo: { select: { name: true } },
            vendor: { select: { supplierName: true } },
          },
        },
      },
    });
    if (!a) throw ApiError.notFound("Tool not found");
    const cost = await getAssetCostSummary(a.id);
    return NextResponse.json({
      data: {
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
        notes: a.notes,
        cost,
        repairs: a.repairJobs.map((r) => ({
          id: r.id,
          repairNumber: r.repairNumber,
          status: r.repairStatus,
          priority: r.priority,
          problemTitle: r.problemTitle,
          problemDescription: r.problemDescription,
          rootCause: r.rootCause,
          solution: r.solution,
          reportedAt: r.reportedAt,
          completedAt: r.completedAt,
          totalCost: Number(r.totalCost),
          fromWinflow: r.externalSource === "winflow",
          reportedBy: r.reportedBy?.name ?? null,
          assignedTo: r.assignedTo?.name ?? null,
          vendor: r.vendor?.supplierName ?? null,
        })),
      },
    });
  } catch (err) {
    return toErrorResponse(err);
  }
}
