import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requirePermission } from "@/lib/api-auth";
import { toErrorResponse } from "@/lib/api-error";
import { prisma } from "@/lib/prisma";

const createSchema = z.object({
  partCode: z.string().min(1),
  partName: z.string().min(1),
  brand: z.string().optional(),
  model: z.string().optional(),
  unit: z.string().optional(),
  unitCost: z.number().min(0).optional(),
  currentStock: z.number().min(0).optional(),
  minimumStock: z.number().min(0).optional(),
  location: z.string().optional(),
});

export async function GET() {
  try {
    await requirePermission("parts.view");
    const data = await prisma.part.findMany({ orderBy: { partName: "asc" } });
    return NextResponse.json({ data });
  } catch (err) {
    return toErrorResponse(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    await requirePermission("parts.manage");
    const input = createSchema.parse(await req.json());
    const data = await prisma.part.create({ data: input });
    return NextResponse.json({ data }, { status: 201 });
  } catch (err) {
    return toErrorResponse(err);
  }
}
