import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requirePermission } from "@/lib/api-auth";
import { toErrorResponse } from "@/lib/api-error";
import { changeStatus } from "@/server/services/repairService";
import type { PermissionCode } from "@/lib/permissions";

const bodySchema = z.object({
  status: z.enum([
    "REPORTED",
    "ASSIGNED",
    "INSPECTION",
    "WAITING_APPROVAL",
    "WAITING_PARTS",
    "WAITING_VENDOR",
    "ON_HOLD",
    "REPAIRING",
    "TESTING",
    "COMPLETED",
    "REOPENED",
    "CANCELLED",
  ]),
  comment: z.string().optional(),
});

function permissionForStatus(status: string): PermissionCode {
  if (status === "COMPLETED") return "repair.complete";
  if (status === "CANCELLED") return "repair.cancel";
  return "repair.update";
}

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const input = bodySchema.parse(await req.json());
    const session = await requirePermission(permissionForStatus(input.status));
    const repair = await changeStatus(id, input.status, session.sub, input.comment);
    return NextResponse.json({ data: repair });
  } catch (err) {
    return toErrorResponse(err);
  }
}
