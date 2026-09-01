import Link from "next/link";
import { requirePageSession } from "@/lib/require-page-session";
import { getAssetByCodeOr404, getAssetCostSummary } from "@/server/services/assetService";
import { listMaintenancePlans } from "@/server/services/maintenanceService";
import { listDowntimeForAsset } from "@/server/services/downtimeService";
import { prisma } from "@/lib/prisma";
import { Badge, Card, StatTile } from "@/components/ui";

export default async function AssetDetailPage({ params }: { params: Promise<{ assetCode: string }> }) {
  const session = await requirePageSession();
  const { assetCode } = await params;
  const asset = await getAssetByCodeOr404(decodeURIComponent(assetCode));

  const [repairs, plans, downtime, cost] = await Promise.all([
    prisma.repairJob.findMany({ where: { assetId: asset.id }, orderBy: { reportedAt: "desc" }, take: 20 }),
    listMaintenancePlans(asset.id),
    listDowntimeForAsset(asset.id),
    session.permissions.includes("cost.view") ? getAssetCostSummary(asset.id) : null,
  ]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900">
            {asset.assetCode} - {asset.assetName}
          </h1>
          <div className="mt-2 flex gap-2">
            <Badge value={asset.assetStatus} />
            <Badge value={asset.operationalStatus} />
            <Badge value={asset.criticality} />
          </div>
        </div>
        {session.permissions.includes("repair.create") && (
          <Link
            href={`/repairs/new?assetId=${asset.id}`}
            className="rounded-md bg-red-600 px-4 py-2 text-sm font-medium text-white hover:bg-red-500"
          >
            Report a Problem
          </Link>
        )}
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <Card title="Asset Info" className="lg:col-span-2">
          <dl className="grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
            <dt className="text-slate-500">Category</dt>
            <dd>{asset.category.name}</dd>
            <dt className="text-slate-500">Brand / Model</dt>
            <dd>{[asset.brand, asset.model].filter(Boolean).join(" / ") || "-"}</dd>
            <dt className="text-slate-500">Serial Number</dt>
            <dd>{asset.serialNumber ?? "-"}</dd>
            <dt className="text-slate-500">Location</dt>
            <dd>{asset.location?.name ?? "-"}</dd>
            <dt className="text-slate-500">Department</dt>
            <dd>{asset.department?.name ?? "-"}</dd>
            <dt className="text-slate-500">Responsible</dt>
            <dd>{asset.responsibleUser?.name ?? "-"}</dd>
            <dt className="text-slate-500">Warranty Expiry</dt>
            <dd>{asset.warrantyExpiry ? new Date(asset.warrantyExpiry).toLocaleDateString() : "-"}</dd>
          </dl>
          {asset.vehicleDetail && (
            <div className="mt-4 border-t border-slate-100 pt-4">
              <p className="mb-2 text-sm font-semibold text-slate-700">Vehicle Details</p>
              <dl className="grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
                <dt className="text-slate-500">License Plate</dt>
                <dd>{asset.vehicleDetail.licensePlate ?? "-"}</dd>
                <dt className="text-slate-500">Current Mileage</dt>
                <dd>{asset.vehicleDetail.currentMileage.toLocaleString()} km</dd>
              </dl>
              <Link href={`/vehicles/${asset.id}`} className="mt-2 inline-block text-xs font-medium text-slate-700 underline">
                Manage vehicle documents
              </Link>
            </div>
          )}
        </Card>

        <Card title="QR Code">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={`/api/v1/assets/${asset.id}/qr`} alt={`QR code for ${asset.assetCode}`} className="mx-auto h-40 w-40" />
          <p className="mt-2 text-center text-xs text-slate-500">Scan to open this asset page</p>
        </Card>

        {cost && (
          <>
            <StatTile label="Purchase Cost" value={`$${cost.purchaseCost.toFixed(2)}`} />
            <StatTile label="Repair Cost" value={`$${cost.repairCost.toFixed(2)}`} />
            <StatTile label="Lifetime Cost" value={`$${cost.lifetimeCost.toFixed(2)}`} />
          </>
        )}
      </div>

      <Card title="Repair History">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-slate-200 text-left text-xs uppercase tracking-wide text-slate-500">
              <th className="py-2 pr-3">Ticket</th>
              <th className="py-2 pr-3">Problem</th>
              <th className="py-2 pr-3">Priority</th>
              <th className="py-2 pr-3">Status</th>
              <th className="py-2 pr-3">Reported</th>
            </tr>
          </thead>
          <tbody>
            {repairs.map((r) => (
              <tr key={r.id} className="border-b border-slate-100 hover:bg-slate-50">
                <td className="py-2 pr-3">
                  <Link href={`/repairs/${r.id}`} className="font-medium text-slate-900 underline">
                    {r.repairNumber}
                  </Link>
                </td>
                <td className="py-2 pr-3">{r.problemTitle}</td>
                <td className="py-2 pr-3"><Badge value={r.priority} /></td>
                <td className="py-2 pr-3"><Badge value={r.repairStatus} /></td>
                <td className="py-2 pr-3">{new Date(r.reportedAt).toLocaleString()}</td>
              </tr>
            ))}
            {repairs.length === 0 && (
              <tr><td colSpan={5} className="py-6 text-center text-slate-400">No repair jobs yet.</td></tr>
            )}
          </tbody>
        </table>
      </Card>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card title="Maintenance Plans">
          <ul className="space-y-2 text-sm">
            {plans.map((p) => (
              <li key={p.id} className="flex items-center justify-between border-b border-slate-100 pb-2">
                <div>
                  <p className="font-medium text-slate-800">{p.name}</p>
                  <p className="text-xs text-slate-500">{p.triggerType}</p>
                </div>
                <div className="text-right text-xs text-slate-500">
                  {p.nextDueAt ? `Due ${new Date(p.nextDueAt).toLocaleDateString()}` : p.nextMeterValue ? `At ${p.nextMeterValue}` : "-"}
                </div>
              </li>
            ))}
            {plans.length === 0 && <li className="text-slate-400">No maintenance plans.</li>}
          </ul>
          {session.permissions.includes("maintenance.create") && (
            <Link href={`/maintenance/plans/new?assetId=${asset.id}`} className="mt-3 inline-block text-xs font-medium text-slate-700 underline">
              + Add maintenance plan
            </Link>
          )}
        </Card>

        <Card title="Downtime History">
          <ul className="space-y-2 text-sm">
            {downtime.slice(0, 10).map((d) => (
              <li key={d.id} className="flex items-center justify-between border-b border-slate-100 pb-2">
                <div>
                  <Badge value={d.downtimeType} />
                  <span className="ml-2 text-xs text-slate-500">{d.source}</span>
                </div>
                <div className="text-right text-xs text-slate-500">
                  {d.currentDurationMinutes != null ? `${d.currentDurationMinutes} min` : "ongoing"}
                </div>
              </li>
            ))}
            {downtime.length === 0 && <li className="text-slate-400">No downtime recorded.</li>}
          </ul>
        </Card>
      </div>
    </div>
  );
}
