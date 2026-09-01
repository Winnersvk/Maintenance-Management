import { requirePageSession } from "@/lib/require-page-session";
import { getManagementDashboard } from "@/server/services/dashboardService";
import { Card, StatTile, Badge } from "@/components/ui";
import Link from "next/link";

export default async function DashboardPage() {
  const session = await requirePageSession();
  const canSeeManagement = session.permissions.includes("dashboard.management") || session.permissions.includes("dashboard.maintenance") || session.permissions.includes("dashboard.vehicle");

  if (!canSeeManagement) {
    return (
      <div>
        <h1 className="text-2xl font-semibold text-slate-900">Dashboard</h1>
        <p className="mt-2 text-sm text-slate-500">
          Use the navigation on the left to report a repair, view assets, or check your PM tasks.
        </p>
      </div>
    );
  }

  const data = await getManagementDashboard();
  const showManagement = session.permissions.includes("dashboard.management");
  const showMaintenance = showManagement || session.permissions.includes("dashboard.maintenance");
  const showVehicle = showManagement || session.permissions.includes("dashboard.vehicle");

  const repairOpen = data.repairAlerts.filter((r) => !["COMPLETED", "CANCELLED"].includes(r.status)).reduce((s, r) => s + r.count, 0);
  const repairWaitingParts = data.repairAlerts.find((r) => r.status === "WAITING_PARTS")?.count ?? 0;
  const repairCompletedToday = data.repairAlerts.find((r) => r.status === "COMPLETED")?.count ?? 0;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-slate-900">Dashboard</h1>
        <p className="text-sm text-slate-500">Role-based overview of asset health, repairs, PM, and cost.</p>
      </div>

      <Card title="Requires Attention">
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          <StatTile label="Overdue PM" value={data.upcomingPM.overdue} tone={data.upcomingPM.overdue > 0 ? "danger" : "default"} />
          <StatTile label="Open Repairs" value={repairOpen} />
          <StatTile label="Waiting Parts" value={repairWaitingParts} tone={repairWaitingParts > 0 ? "warning" : "default"} />
          <StatTile label="Vehicle Docs Expired" value={data.vehicleAlerts.expired} tone={data.vehicleAlerts.expired > 0 ? "danger" : "default"} />
        </div>
      </Card>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card title="Asset Status">
          <ul className="space-y-2">
            {data.assetStatus.map((s) => (
              <li key={s.status} className="flex items-center justify-between text-sm">
                <Badge value={s.status} />
                <span className="font-medium text-slate-700">{s.count}</span>
              </li>
            ))}
          </ul>
        </Card>

        {showMaintenance && (
          <Card title="Repair Alerts">
            <ul className="space-y-2">
              {data.repairAlerts.map((s) => (
                <li key={s.status} className="flex items-center justify-between text-sm">
                  <Badge value={s.status} />
                  <span className="font-medium text-slate-700">{s.count}</span>
                </li>
              ))}
              <li className="flex items-center justify-between border-t border-slate-100 pt-2 text-sm text-slate-500">
                <span>Completed today</span>
                <span>{repairCompletedToday}</span>
              </li>
            </ul>
          </Card>
        )}

        {showMaintenance && (
          <Card title="Upcoming PM">
            <div className="grid grid-cols-4 gap-2 text-center">
              <div>
                <p className="text-lg font-semibold text-red-600">{data.upcomingPM.overdue}</p>
                <p className="text-xs text-slate-500">Overdue</p>
              </div>
              <div>
                <p className="text-lg font-semibold text-amber-600">{data.upcomingPM.dueToday}</p>
                <p className="text-xs text-slate-500">Due Today</p>
              </div>
              <div>
                <p className="text-lg font-semibold text-slate-700">{data.upcomingPM.next7Days}</p>
                <p className="text-xs text-slate-500">Next 7 Days</p>
              </div>
              <div>
                <p className="text-lg font-semibold text-slate-700">{data.upcomingPM.next30Days}</p>
                <p className="text-xs text-slate-500">Next 30 Days</p>
              </div>
            </div>
            <Link href="/maintenance" className="mt-4 inline-block text-xs font-medium text-slate-700 underline">
              View PM schedule
            </Link>
          </Card>
        )}

        {showVehicle && (
          <Card title="Vehicle Alerts">
            <div className="grid grid-cols-3 gap-2 text-center">
              <div>
                <p className="text-lg font-semibold text-red-600">{data.vehicleAlerts.expired}</p>
                <p className="text-xs text-slate-500">Expired</p>
              </div>
              <div>
                <p className="text-lg font-semibold text-amber-600">{data.vehicleAlerts.thisMonth}</p>
                <p className="text-xs text-slate-500">This Month</p>
              </div>
              <div>
                <p className="text-lg font-semibold text-slate-700">{data.vehicleAlerts.next30Days}</p>
                <p className="text-xs text-slate-500">Next 30 Days</p>
              </div>
            </div>
            <Link href="/vehicles" className="mt-4 inline-block text-xs font-medium text-slate-700 underline">
              View vehicle documents
            </Link>
          </Card>
        )}

        {showMaintenance && (
          <Card title="Downtime">
            <div className="grid grid-cols-2 gap-2 text-center">
              <div>
                <p className="text-lg font-semibold text-slate-700">{data.downtime.todayMinutes} min</p>
                <p className="text-xs text-slate-500">Today ({data.downtime.todayCount} events)</p>
              </div>
              <div>
                <p className="text-lg font-semibold text-slate-700">{data.downtime.monthMinutes} min</p>
                <p className="text-xs text-slate-500">This Month ({data.downtime.monthCount} events)</p>
              </div>
            </div>
            {data.downtime.topAssets.length > 0 && (
              <div className="mt-3 border-t border-slate-100 pt-2">
                <p className="mb-1 text-xs font-medium text-slate-500">Top downtime assets this month</p>
                <ul className="space-y-1 text-sm">
                  {data.downtime.topAssets.map((t) => (
                    <li key={t.asset?.id} className="flex justify-between">
                      <span>{t.asset?.assetCode} - {t.asset?.assetName}</span>
                      <span className="font-medium">{t.minutes} min</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </Card>
        )}

        {showManagement && (
          <Card title="Cost">
            <p className="text-2xl font-semibold text-slate-900">${data.cost.monthlyTotal.toFixed(2)}</p>
            <p className="text-xs text-slate-500">Repair cost this month</p>
            {data.cost.topAssets.length > 0 && (
              <div className="mt-3 border-t border-slate-100 pt-2">
                <p className="mb-1 text-xs font-medium text-slate-500">Top cost assets</p>
                <ul className="space-y-1 text-sm">
                  {data.cost.topAssets.map((t) => (
                    <li key={t.asset?.id} className="flex justify-between">
                      <span>{t.asset?.assetCode} - {t.asset?.assetName}</span>
                      <span className="font-medium">${t.cost.toFixed(2)}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </Card>
        )}
      </div>
    </div>
  );
}
