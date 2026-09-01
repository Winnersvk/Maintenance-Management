import { NextRequest, NextResponse } from "next/server";
import { requirePermission } from "@/lib/api-auth";
import { toErrorResponse } from "@/lib/api-error";
import { listDowntimeForAsset } from "@/server/services/downtimeService";

export async function GET(_req: NextRequest, { params }: { params: Promise<{ assetId: string }> }) {
  try {
    await requirePermission("downtime.view");
    const { assetId } = await params;
    const data = await listDowntimeForAsset(assetId);
    return NextResponse.json({ data });
  } catch (err) {
    return toErrorResponse(err);
  }
}
