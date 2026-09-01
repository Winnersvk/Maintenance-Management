import { requirePageSession } from "@/lib/require-page-session";
import { listOpenDowntime } from "@/server/services/downtimeService";
import { listAssetsForUser } from "@/server/services/assetService";
import { Card, Badge } from "@/components/ui";
import { ManualDowntimeForm } from "@/components/ManualDowntimeForm";
import { CloseDowntimeButton } from "@/components/CloseDowntimeButton";

export default async function DowntimePage() {
  const session = await requirePageSession();
  const [open, assetsResult] = await Promise.all([
    listOpenDowntime(),
    listAssetsForUser(session.sub, {}, 1, 200),
  ]);

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold text-slate-900">Downtime</h1>

      {session.permissions.includes("downtime.manage") && (
        <Card title="Log Manual Downtime">
          <ManualDowntimeForm assets={assetsResult.data.map((a) => ({ id: a.id, assetCode: a.assetCode, assetName: a.assetName }))} />
        </Card>
      )}

      <Card title="Currently Down">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-slate-200 text-left text-xs uppercase tracking-wide text-slate-500">
              <th className="py-2 pr-3">Asset</th>
              <th className="py-2 pr-3">Type</th>
              <th className="py-2 pr-3">Source</th>
              <th className="py-2 pr-3">Started</th>
              <th className="py-2 pr-3">Current Duration</th>
              <th className="py-2 pr-3" />
            </tr>
          </thead>
          <tbody>
            {open.map((d) => (
              <tr key={d.id} className="border-b border-slate-100">
                <td className="py-2 pr-3">{d.asset.assetCode} - {d.asset.assetName}</td>
                <td className="py-2 pr-3"><Badge value={d.downtimeType} /></td>
                <td className="py-2 pr-3">{d.source}</td>
                <td className="py-2 pr-3">{new Date(d.startTime).toLocaleString()}</td>
                <td className="py-2 pr-3">{d.currentDurationMinutes} min</td>
                <td className="py-2 pr-3">
                  {d.source === "MANUAL" && session.permissions.includes("downtime.manage") && <CloseDowntimeButton id={d.id} />}
                </td>
              </tr>
            ))}
            {open.length === 0 && <tr><td colSpan={6} className="py-6 text-center text-slate-400">No assets currently down.</td></tr>}
          </tbody>
        </table>
      </Card>
    </div>
  );
}
