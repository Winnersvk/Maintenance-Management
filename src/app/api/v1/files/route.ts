import { NextRequest, NextResponse } from "next/server";
import { requireSession } from "@/lib/api-auth";
import { toErrorResponse, ApiError } from "@/lib/api-error";
import { storeUploadedFile } from "@/server/storage/fileStorage";

/** Generic upload used by vehicle documents and PM checklist photos (repair evidence uses /repairs/[id]/attachments instead, which also links the AttachmentType). */
export async function POST(req: NextRequest) {
  try {
    const session = await requireSession();
    const form = await req.formData();
    const file = form.get("file");
    if (!(file instanceof File)) throw ApiError.badRequest("Missing file");

    const stored = await storeUploadedFile(file, session.sub);
    return NextResponse.json({ data: stored }, { status: 201 });
  } catch (err) {
    return toErrorResponse(err);
  }
}
