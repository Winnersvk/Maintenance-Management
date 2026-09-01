import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requirePermission } from "@/lib/api-auth";
import { toErrorResponse } from "@/lib/api-error";
import { assignRepair } from "@/server/services/repairService";

const bodySchema = z.object({
  assignedToId: z.string().uuid().optional(),
  assignedTeam: z.string().optional(),
});

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const session = await requirePermission("repair.assign");
    const { id } = await params;
    const input = bodySchema.parse(await req.json());
    const repair = await assignRepair(id, input, session.sub);
    return NextResponse.json({ data: repair });
  } catch (err) {
    return toErrorResponse(err);
  }
}
