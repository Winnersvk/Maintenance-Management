import Link from "next/link";
import { requirePageSession } from "@/lib/require-page-session";
import { listAssetsForUser } from "@/server/services/assetService";
import { Badge, Card } from "@/components/ui";

export default async function AssetsPage({
  searchParams,
}: {
  searchParams: Promise<{ search?: string; categoryId?: string }>;
}) {
  const session = await requirePageSession();
  const sp = await searchParams;
  const { data: assets, total } = await listAssetsForUser(
    session.sub,
    { search: sp.search, categoryId: sp.categoryId },
    1,
    100,
  );

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900">Assets</h1>
          <p className="text-sm text-slate-500">{total} registered assets</p>
        </div>
        {session.permissions.includes("asset.create") && (
          <Link href="/assets/new" className="rounded-md bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-700">
            + New Asset
          </Link>
        )}
      </div>

      <Card>
        <form className="mb-4 flex gap-2" action="/assets">
          <input
            type="text"
            name="search"
            defaultValue={sp.search}
            placeholder="Search by name, code, or serial number"
            className="flex-1 rounded-md border border-slate-300 px-3 py-2 text-sm"
          />
          <button type="submit" className="rounded-md border border-slate-300 px-4 py-2 text-sm font-medium hover:bg-slate-50">
            Search
          </button>
        </form>

        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-left text-xs uppercase tracking-wide text-slate-500">
                <th className="py-2 pr-3">Code</th>
                <th className="py-2 pr-3">Name</th>
                <th className="py-2 pr-3">Category</th>
                <th className="py-2 pr-3">Location</th>
                <th className="py-2 pr-3">Status</th>
                <th className="py-2 pr-3">Operational</th>
              </tr>
            </thead>
            <tbody>
              {assets.map((asset) => (
                <tr key={asset.id} className="border-b border-slate-100 hover:bg-slate-50">
                  <td className="py-2 pr-3">
                    <Link href={`/assets/${asset.assetCode}`} className="font-medium text-slate-900 underline">
                      {asset.assetCode}
                    </Link>
                  </td>
                  <td className="py-2 pr-3">{asset.assetName}</td>
                  <td className="py-2 pr-3">{asset.category.name}</td>
                  <td className="py-2 pr-3">{asset.location?.name ?? "-"}</td>
                  <td className="py-2 pr-3"><Badge value={asset.assetStatus} /></td>
                  <td className="py-2 pr-3"><Badge value={asset.operationalStatus} /></td>
                </tr>
              ))}
              {assets.length === 0 && (
                <tr>
                  <td colSpan={6} className="py-6 text-center text-slate-400">
                    No assets found.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
