import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requirePermission } from "@/lib/api-auth";
import { toErrorResponse } from "@/lib/api-error";
import { completeMaintenance } from "@/server/services/maintenanceService";

const bodySchema = z.object({
  checklist: z.array(
    z.object({
      itemName: z.string().min(1),
      result: z.enum(["PASS", "FAIL", "NA"]),
      note: z.string().optional(),
      photoFileId: z.string().uuid().optional(),
    }),
  ),
  status: z.enum(["PASS", "FAIL", "PARTIAL"]).optional(),
  meterValueAtCompletion: z.number().optional(),
  notes: z.string().optional(),
  parts: z.array(z.object({ partId: z.string().uuid(), quantity: z.number().positive() })).optional(),
});

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const session = await requirePermission("maintenance.perform");
    const { id } = await params;
    const input = bodySchema.parse(await req.json());
    const record = await completeMaintenance(id, input, session.sub);
    return NextResponse.json({ data: record }, { status: 201 });
  } catch (err) {
    return toErrorResponse(err);
  }
}
