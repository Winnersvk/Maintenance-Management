import { NextRequest, NextResponse } from "next/server";
import { requireSession } from "@/lib/api-auth";
import { toErrorResponse, parsePagination, paginatedResponse } from "@/lib/api-error";
import { prisma } from "@/lib/prisma";

export async function GET(req: NextRequest) {
  try {
    const session = await requireSession();
    const { searchParams } = new URL(req.url);
    const { page, pageSize } = parsePagination(searchParams);
    const unreadOnly = searchParams.get("unreadOnly") === "true";

    const where = { recipientUserId: session.sub, ...(unreadOnly ? { readAt: null } : {}) };
    const [data, total] = await Promise.all([
      prisma.notification.findMany({
        where,
        orderBy: { createdAt: "desc" },
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
      prisma.notification.count({ where }),
    ]);

    return NextResponse.json(paginatedResponse(data, total, page, pageSize));
  } catch (err) {
    return toErrorResponse(err);
  }
}
