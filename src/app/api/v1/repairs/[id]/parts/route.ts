import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requirePermission } from "@/lib/api-auth";
import { toErrorResponse } from "@/lib/api-error";
import { addRepairPart } from "@/server/services/repairService";

const bodySchema = z.object({
  partId: z.string().uuid(),
  quantity: z.number().positive(),
});

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const session = await requirePermission("repair.update");
    const { id } = await params;
    const input = bodySchema.parse(await req.json());
    const repairPart = await addRepairPart(id, input, session.sub);
    return NextResponse.json({ data: repairPart }, { status: 201 });
  } catch (err) {
    return toErrorResponse(err);
  }
}
