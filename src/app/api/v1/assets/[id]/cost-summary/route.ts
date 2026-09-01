import { NextRequest, NextResponse } from "next/server";
import { requirePermission } from "@/lib/api-auth";
import { toErrorResponse } from "@/lib/api-error";
import { getAssetCostSummary } from "@/server/services/assetService";

export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    await requirePermission("cost.view");
    const { id } = await params;
    const summary = await getAssetCostSummary(id);
    return NextResponse.json({ data: summary });
  } catch (err) {
    return toErrorResponse(err);
  }
}
