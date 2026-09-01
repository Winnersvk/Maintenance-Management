import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requirePermission } from "@/lib/api-auth";
import { toErrorResponse, parsePagination, paginatedResponse } from "@/lib/api-error";
import { createAsset, listAssetsForUser } from "@/server/services/assetService";

const createSchema = z.object({
  assetName: z.string().min(1),
  categoryId: z.string().uuid(),
  brand: z.string().optional(),
  model: z.string().optional(),
  serialNumber: z.string().optional(),
  purchaseDate: z.string().optional(),
  purchasePrice: z.number().optional(),
  supplierId: z.string().uuid().optional(),
  warrantyExpiry: z.string().optional(),
  locationId: z.string().uuid().optional(),
  departmentId: z.string().uuid().optional(),
  responsibleUserId: z.string().uuid().optional(),
  criticality: z.enum(["LOW", "MEDIUM", "HIGH", "CRITICAL"]).optional(),
  notes: z.string().optional(),
});

export async function GET(req: NextRequest) {
  try {
    const session = await requirePermission("asset.view");
    const { searchParams } = new URL(req.url);
    const { page, pageSize } = parsePagination(searchParams);

    const { data, total } = await listAssetsForUser(
      session.sub,
      {
        categoryId: searchParams.get("categoryId") ?? undefined,
        assetStatus: (searchParams.get("assetStatus") as never) ?? undefined,
        operationalStatus: (searchParams.get("operationalStatus") as never) ?? undefined,
        search: searchParams.get("search") ?? undefined,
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
    const session = await requirePermission("asset.create");
    const input = createSchema.parse(await req.json());
    const asset = await createAsset(input, session.sub);
    return NextResponse.json({ data: asset }, { status: 201 });
  } catch (err) {
    return toErrorResponse(err);
  }
}
