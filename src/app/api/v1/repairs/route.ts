import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requirePermission } from "@/lib/api-auth";
import { toErrorResponse, parsePagination, paginatedResponse } from "@/lib/api-error";
import { createRepair, listRepairs } from "@/server/services/repairService";

const createSchema = z.object({
  assetId: z.string().uuid(),
  problemTitle: z.string().min(1),
  problemDescription: z.string().optional(),
  priority: z.enum(["LOW", "MEDIUM", "HIGH", "CRITICAL"]).optional(),
  severity: z.string().optional(),
});

export async function GET(req: NextRequest) {
  try {
    await requirePermission("repair.view");
    const { searchParams } = new URL(req.url);
    const { page, pageSize } = parsePagination(searchParams);

    const { data, total } = await listRepairs(
      {
        assetId: searchParams.get("assetId") ?? undefined,
        repairStatus: (searchParams.get("repairStatus") as never) ?? undefined,
        priority: (searchParams.get("priority") as never) ?? undefined,
        assignedToId: searchParams.get("assignedToId") ?? undefined,
      },
      page,
      pageSize,
    );

    return NextResponse.json(paginatedResponse(data, total, page, pageSize));
  } catch (err) {
    return toErrorResponse(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await requirePermission("repair.create");
    const input = createSchema.parse(await req.json());
    const repair = await createRepair(input, session.sub);
    return NextResponse.json({ data: repair }, { status: 201 });
  } catch (err) {
    return toErrorResponse(err);
  }
}
