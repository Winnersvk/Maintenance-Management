import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requirePermission } from "@/lib/api-auth";
import { toErrorResponse } from "@/lib/api-error";
import { prisma } from "@/lib/prisma";

const createSchema = z.object({
  code: z.string().min(1),
  name: z.string().min(1),
  prefix: z.string().min(1),
  completionEvidenceRequired: z.boolean().optional(),
  requiredCompletionFields: z.array(z.string()).optional(),
});

export async function GET() {
  try {
    await requirePermission("asset.view");
    const categories = await prisma.assetCategory.findMany({ orderBy: { name: "asc" } });
    return NextResponse.json({ data: categories });
  } catch (err) {
    return toErrorResponse(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    await requirePermission("settings.manage");
    const input = createSchema.parse(await req.json());
    const category = await prisma.assetCategory.create({ data: input });
    return NextResponse.json({ data: category }, { status: 201 });
  } catch (err) {
    return toErrorResponse(err);
  }
}
