import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requirePermission } from "@/lib/api-auth";
import { toErrorResponse } from "@/lib/api-error";
import { getRepairOr404, updateRepairTechnical } from "@/server/services/repairService";

const updateSchema = z.object({
  diagnosis: z.string().optional(),
  rootCause: z.string().optional(),
  solution: z.string().optional(),
  completionNote: z.string().optional(),
  laborCost: z.number().min(0).optional(),
  vendorCost: z.number().min(0).optional(),
  otherCost: z.number().min(0).optional(),
  vendorId: z.string().uuid().optional(),
});

export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    await requirePermission("repair.view");
    const { id } = await params;
    const repair = await getRepairOr404(id);
    return NextResponse.json({ data: repair });
  } catch (err) {
    return toErrorResponse(err);
  }
}

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const session = await requirePermission("repair.update");
    const { id } = await params;
    const input = updateSchema.parse(await req.json());
    const repair = await updateRepairTechnical(id, input, session.sub);
    return NextResponse.json({ data: repair });
  } catch (err) {
    return toErrorResponse(err);
  }
}
