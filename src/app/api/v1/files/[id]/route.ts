import { NextRequest, NextResponse } from "next/server";
import { requireSession } from "@/lib/api-auth";
import { toErrorResponse, ApiError } from "@/lib/api-error";
import { prisma } from "@/lib/prisma";
import { storageAdapter } from "@/server/storage/fileStorage";

/** Any authenticated user may fetch a stored file by id -- files are internal evidence, not public. */
export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    await requireSession();
    const { id } = await params;

    const file = await prisma.fileAsset.findUnique({ where: { id } });
    if (!file) throw ApiError.notFound("File not found");

    const buffer = await storageAdapter.read(file.storagePath);
    return new NextResponse(new Uint8Array(buffer), {
      headers: {
        "Content-Type": file.mimeType,
        "Content-Disposition": `inline; filename="${encodeURIComponent(file.filename)}"`,
        "Cache-Control": "private, max-age=86400",
      },
    });
  } catch (err) {
    return toErrorResponse(err);
  }
}
