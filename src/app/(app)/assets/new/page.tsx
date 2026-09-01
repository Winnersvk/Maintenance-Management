import { requirePageSession } from "@/lib/require-page-session";
import { prisma } from "@/lib/prisma";
import { AssetForm } from "@/components/AssetForm";
import { redirect } from "next/navigation";

export default async function NewAssetPage() {
  const session = await requirePageSession();
  if (!session.permissions.includes("asset.create")) redirect("/assets");

  const [categories, locations, departments] = await Promise.all([
    prisma.assetCategory.findMany({ orderBy: { name: "asc" } }),
    prisma.location.findMany({ orderBy: { name: "asc" } }),
    prisma.department.findMany({ orderBy: { name: "asc" } }),
  ]);

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold text-slate-900">New Asset</h1>
      <AssetForm categories={categories} locations={locations} departments={departments} />
    </div>
  );
}
