import { requirePageSession } from "@/lib/require-page-session";
import { listAssetsForUser } from "@/server/services/assetService";
import { QuickRepairForm } from "@/components/QuickRepairForm";
import { redirect } from "next/navigation";

export default async function NewRepairPage({ searchParams }: { searchParams: Promise<{ assetId?: string }> }) {
  const session = await requirePageSession();
  if (!session.permissions.includes("repair.create")) redirect("/repairs");

  const sp = await searchParams;
  const { data: assets } = await listAssetsForUser(session.sub, {}, 1, 200);

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold text-slate-900">Report a Problem</h1>
      <QuickRepairForm
        assets={assets.map((a) => ({ id: a.id, assetCode: a.assetCode, assetName: a.assetName }))}
        initialAssetId={sp.assetId}
      />
    </div>
  );
}
