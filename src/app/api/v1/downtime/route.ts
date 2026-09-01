import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requirePermission } from "@/lib/api-auth";
import { toErrorResponse } from "@/lib/api-error";
import { createManualDowntime, listOpenDowntime } from "@/server/services/downtimeService";

const createSchema = z.object({
  assetId: z.string().uuid(),
  downtimeType: z.enum(["BREAKDOWN", "MAINTENANCE", "SETUP", "MATERIAL", "OPERATOR", "QUALITY", "POWER", "NETWORK", "OTHER"]),
  startTime: z.string(),
  endTime: z.string().optional(),
  reason: z.string().optional(),
  notes: z.string().optional(),
});

export async function GET() {
  try {
    await requirePermission("downtime.view");
    const data = await listOpenDowntime();
    return NextResponse.json({ data });
  } catch (err) {
    return toErrorResponse(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await requirePermission("downtime.manage");
    const input = createSchema.parse(await req.json());
    const record = await createManualDowntime(input, session.sub);
    return NextResponse.json({ data: record }, { status: 201 });
  } catch (err) {
    return toErrorResponse(err);
  }
}
