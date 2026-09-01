import Link from "next/link";
import { requirePageSession } from "@/lib/require-page-session";
import { getUpcomingPM, listMaintenancePlans } from "@/server/services/maintenanceService";
import { Badge, Card } from "@/components/ui";

const BUCKET_LABEL: Record<string, string> = {
  OVERDUE: "Overdue",
  DUE_TODAY: "Due Today",
  NEXT_7_DAYS: "Next 7 Days",
  NEXT_30_DAYS: "Next 30 Days",
};

export default async function MaintenancePage() {
  const session = await requirePageSession();
  const [upcoming, plans] = await Promise.all([getUpcomingPM(), listMaintenancePlans()]);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold text-slate-900">Preventive Maintenance</h1>
        {session.permissions.includes("maintenance.create") && (
          <Link href="/maintenance/plans/new" className="rounded-md bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-700">
            + New Plan
          </Link>
        )}
      </div>

      <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
        {(["OVERDUE", "DUE_TODAY", "NEXT_7_DAYS", "NEXT_30_DAYS"] as const).map((bucket) => (
          <Card key={bucket} title={BUCKET_LABEL[bucket]}>
            <p className="text-2xl font-semibold text-slate-900">{upcoming.filter((u) => u.bucket === bucket).length}</p>
          </Card>
        ))}
      </div>

      <Card title="Upcoming & Overdue">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-slate-200 text-left text-xs uppercase tracking-wide text-slate-500">
              <th className="py-2 pr-3">Plan</th>
              <th className="py-2 pr-3">Asset</th>
              <th className="py-2 pr-3">Trigger</th>
              <th className="py-2 pr-3">Status</th>
              <th className="py-2 pr-3">Due</th>
            </tr>
          </thead>
          <tbody>
            {upcoming.map((u) => (
              <tr key={u.plan.id} className="border-b border-slate-100 hover:bg-slate-50">
                <td className="py-2 pr-3">
                  <Link href={`/maintenance/plans/${u.plan.id}`} className="font-medium text-slate-900 underline">
                    {u.plan.name}
                  </Link>
                </td>
                <td className="py-2 pr-3">{u.plan.asset.assetCode}</td>
                <td className="py-2 pr-3">{u.plan.triggerType}</td>
                <td className="py-2 pr-3">
                  <Badge value={u.bucket === "OVERDUE" ? "CRITICAL" : u.bucket === "DUE_TODAY" ? "HIGH" : "MEDIUM"} />
                  <span className="ml-1 text-xs text-slate-500">{BUCKET_LABEL[u.bucket]}</span>
                </td>
                <td className="py-2 pr-3 text-xs text-slate-500">
                  {u.daysUntilDue != null ? `${u.daysUntilDue} day(s)` : u.meterRemaining != null ? `${u.meterRemaining} remaining` : "-"}
                </td>
              </tr>
            ))}
            {upcoming.length === 0 && <tr><td colSpan={5} className="py-6 text-center text-slate-400">Nothing due soon.</td></tr>}
          </tbody>
        </table>
      </Card>

      <Card title="All Active Plans">
        <ul className="divide-y divide-slate-100 text-sm">
          {plans.map((p) => (
            <li key={p.id} className="flex items-center justify-between py-2">
              <Link href={`/maintenance/plans/${p.id}`} className="font-medium text-slate-900 underline">
                {p.name}
              </Link>
              <span className="text-slate-500">{p.asset.assetCode}</span>
            </li>
          ))}
          {plans.length === 0 && <li className="py-4 text-slate-400">No maintenance plans yet.</li>}
        </ul>
      </Card>
    </div>
  );
}
