import { prisma } from "@/lib/prisma";
import type { Prisma } from "@prisma/client";

/**
 * Scope-Based Access Control (Master Spec section 3): permissions decide
 * "what a user can do", user_asset_scopes decides "which assets they can
 * see". A user with no scope rows is treated as unrestricted for V1 -- scope
 * rows are an explicit narrowing (e.g. a DRIVER limited to ASSET scopes for
 * the vehicles they drive, or a PRODUCTION user limited to one DEPARTMENT).
 */
export async function buildAssetScopeFilter(userId: string): Promise<Prisma.AssetWhereInput> {
  const scopes = await prisma.userAssetScope.findMany({ where: { userId } });
  if (scopes.length === 0) return {};
  if (scopes.some((s) => s.scopeType === "ALL")) return {};

  const categoryIds = scopes.filter((s) => s.scopeType === "CATEGORY" && s.scopeValue).map((s) => s.scopeValue!);
  const departmentIds = scopes.filter((s) => s.scopeType === "DEPARTMENT" && s.scopeValue).map((s) => s.scopeValue!);
  const locationIds = scopes.filter((s) => s.scopeType === "LOCATION" && s.scopeValue).map((s) => s.scopeValue!);
  const assetIds = scopes.filter((s) => s.scopeType === "ASSET" && s.scopeValue).map((s) => s.scopeValue!);

  const or: Prisma.AssetWhereInput[] = [];
  if (categoryIds.length) or.push({ categoryId: { in: categoryIds } });
  if (departmentIds.length) or.push({ departmentId: { in: departmentIds } });
  if (locationIds.length) or.push({ locationId: { in: locationIds } });
  if (assetIds.length) or.push({ id: { in: assetIds } });

  // Scope rows exist but none resolved to a usable filter -- deny all rather
  // than silently falling back to unrestricted access.
  if (or.length === 0) return { id: "__none__" };

  return { OR: or };
}

export async function assertAssetInScope(userId: string, assetId: string): Promise<boolean> {
  const filter = await buildAssetScopeFilter(userId);
  const found = await prisma.asset.findFirst({ where: { id: assetId, ...filter }, select: { id: true } });
  return !!found;
}
