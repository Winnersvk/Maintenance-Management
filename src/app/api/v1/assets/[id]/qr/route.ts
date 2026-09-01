import { NextRequest, NextResponse } from "next/server";
import QRCode from "qrcode";
import { requirePermission } from "@/lib/api-auth";
import { toErrorResponse } from "@/lib/api-error";
import { getAssetOr404 } from "@/server/services/assetService";

/** Renders the asset's QR code as a PNG on the fly (spec 4.1/4.3) rather than storing a binary image. */
export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    await requirePermission("asset.view");
    const { id } = await params;
    const asset = await getAssetOr404(id);
    const buffer = await QRCode.toBuffer(asset.qrCode ?? `${process.env.APP_URL ?? "http://localhost:3000"}/assets/${asset.assetCode}`, {
      width: 320,
      margin: 2,
    });
    return new NextResponse(new Uint8Array(buffer), {
      headers: { "Content-Type": "image/png", "Cache-Control": "public, max-age=3600" },
    });
  } catch (err) {
    return toErrorResponse(err);
  }
}
