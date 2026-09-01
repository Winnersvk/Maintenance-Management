import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requirePermission } from "@/lib/api-auth";
import { toErrorResponse } from "@/lib/api-error";
import { prisma } from "@/lib/prisma";

const createSchema = z.object({
  supplierCode: z.string().min(1),
  supplierName: z.string().min(1),
  contactPerson: z.string().optional(),
  phone: z.string().optional(),
  email: z.string().email().optional(),
  serviceCategory: z.string().optional(),
});

export async function GET() {
  try {
    await requirePermission("parts.view");
    const data = await prisma.supplier.findMany({ orderBy: { supplierName: "asc" } });
    return NextResponse.json({ data });
  } catch (err) {
    return toErrorResponse(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    await requirePermission("parts.manage");
    const input = createSchema.parse(await req.json());
    const data = await prisma.supplier.create({ data: input });
    return NextResponse.json({ data }, { status: 201 });
  } catch (err) {
    return toErrorResponse(err);
  }
}
