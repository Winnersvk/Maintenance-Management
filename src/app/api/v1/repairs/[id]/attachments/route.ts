import { NextRequest, NextResponse } from "next/server";
import { requirePermission } from "@/lib/api-auth";
import { toErrorResponse, ApiError } from "@/lib/api-error";
import { addRepairAttachment } from "@/server/services/repairService";
import { storeUploadedFile } from "@/server/storage/fileStorage";

const VALID_TYPES = new Set([
  "PROBLEM",
  "INSPECTION",
  "DAMAGED_PART",
  "REPAIR_PROCESS",
  "REPLACED_PART",
  "TEST_RESULT",
  "COMPLETION",
  "OTHER",
]);

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const session = await requirePermission("repair.update");
    const { id } = await params;

    const form = await req.formData();
    const file = form.get("file");
    const attachmentType = form.get("attachmentType");

    if (!(file instanceof File)) throw ApiError.badRequest("Missing file");
    if (typeof attachmentType !== "string" || !VALID_TYPES.has(attachmentType)) {
      throw ApiError.badRequest("Missing or invalid attachmentType");
    }

    const stored = await storeUploadedFile(file, session.sub);
    const attachment = await addRepairAttachment(id, attachmentType as never, stored.id, session.sub);

    return NextResponse.json({ data: attachment }, { status: 201 });
  } catch (err) {
    return toErrorResponse(err);
  }
}
