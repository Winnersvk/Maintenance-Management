import { NextRequest, NextResponse } from "next/server";
import { requirePermission } from "@/lib/api-auth";
import { toErrorResponse, parsePagination, paginatedResponse } from "@/lib/api-error";
import { prisma } from "@/lib/prisma";

/** Read-only view of the integration event log (spec 13.2 / 15) -- the foundation WinFlow/Machine Gateway will consume in later phases. */
export async function GET(req: NextRequest) {
  try {
    await requirePermission("settings.manage");
    const { searchParams } = new URL(req.url);
    const { page, pageSize } = parsePagination(searchParams);

    const [data, total] = await Promise.all([
      prisma.integrationEvent.findMany({ orderBy: { createdAt: "desc" }, skip: (page - 1) * pageSize, take: pageSize }),
      prisma.integrationEvent.count(),
    ]);

    return NextResponse.json(paginatedResponse(data, total, page, pageSize));
  } catch (err) {
    return toErrorResponse(err);
  }
}
