import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requirePermission } from "@/lib/api-auth";
import { toErrorResponse } from "@/lib/api-error";
import { closeManualDowntime } from "@/server/services/downtimeService";

const bodySchema = z.object({ endTime: z.string() });

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const session = await requirePermission("downtime.manage");
    const { id } = await params;
    const input = bodySchema.parse(await req.json());
    const record = await closeManualDowntime(id, input.endTime, session.sub);
    return NextResponse.json({ data: record });
  } catch (err) {
    return toErrorResponse(err);
  }
}
