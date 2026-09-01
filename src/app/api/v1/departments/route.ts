import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requirePermission } from "@/lib/api-auth";
import { toErrorResponse } from "@/lib/api-error";
import { prisma } from "@/lib/prisma";

export async function GET() {
  try {
    await requirePermission("asset.view");
    const data = await prisma.department.findMany({ orderBy: { name: "asc" } });
    return NextResponse.json({ data });
  } catch (err) {
    return toErrorResponse(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    await requirePermission("settings.manage");
    const input = z.object({ name: z.string().min(1) }).parse(await req.json());
    const data = await prisma.department.create({ data: input });
    return NextResponse.json({ data }, { status: 201 });
  } catch (err) {
    return toErrorResponse(err);
  }
}
