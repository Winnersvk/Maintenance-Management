import Link from "next/link";
import { requirePageSession } from "@/lib/require-page-session";
import { listVehicles, getVehicleDashboard } from "@/server/services/vehicleService";
import { Card, Badge } from "@/components/ui";

export default async function VehiclesPage() {
  await requirePageSession();
  const [vehicles, dashboard] = await Promise.all([listVehicles(), getVehicleDashboard()]);

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold text-slate-900">Vehicles</h1>

      <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
        <Card title="Expired"><p className="text-2xl font-semibold text-red-600">{dashboard.expired.length}</p></Card>
        <Card title="This Month"><p className="text-2xl font-semibold text-amber-600">{dashboard.thisMonth.length}</p></Card>
        <Card title="Next 30 Days"><p className="text-2xl font-semibold text-slate-700">{dashboard.next30Days.length}</p></Card>
        <Card title="Upcoming"><p className="text-2xl font-semibold text-slate-700">{dashboard.upcoming.length}</p></Card>
      </div>

      {(dashboard.expired.length > 0 || dashboard.thisMonth.length > 0) && (
        <Card title="Renewals Needing Attention">
          <ul className="divide-y divide-slate-100 text-sm">
            {[...dashboard.expired, ...dashboard.thisMonth].map((doc) => (
              <li key={doc.id} className="flex items-center justify-between py-2">
                <div>
                  <Link href={`/vehicles/${doc.asset.id}`} className="font-medium text-slate-900 underline">
                    {doc.asset.assetCode}
                  </Link>
                  <span className="ml-2 text-slate-500">{doc.documentType.replace(/_/g, " ")}</span>
                </div>
                <span className="text-xs text-slate-500">Expires {new Date(doc.expiryDate).toLocaleDateString()}</span>
              </li>
            ))}
          </ul>
        </Card>
      )}

      <Card title="Vehicle List">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-slate-200 text-left text-xs uppercase tracking-wide text-slate-500">
              <th className="py-2 pr-3">Code</th>
              <th className="py-2 pr-3">Name</th>
              <th className="py-2 pr-3">Plate</th>
              <th className="py-2 pr-3">Mileage</th>
              <th className="py-2 pr-3">Driver</th>
              <th className="py-2 pr-3">Status</th>
            </tr>
          </thead>
          <tbody>
            {vehicles.map((v) => (
              <tr key={v.id} className="border-b border-slate-100 hover:bg-slate-50">
                <td className="py-2 pr-3">
                  <Link href={`/vehicles/${v.id}`} className="font-medium text-slate-900 underline">{v.assetCode}</Link>
                </td>
                <td className="py-2 pr-3">{v.assetName}</td>
                <td className="py-2 pr-3">{v.vehicleDetail?.licensePlate ?? "-"}</td>
                <td className="py-2 pr-3">{v.vehicleDetail?.currentMileage?.toLocaleString() ?? "-"} km</td>
                <td className="py-2 pr-3">{v.vehicleDetail?.assignedDriver?.name ?? "-"}</td>
                <td className="py-2 pr-3"><Badge value={v.assetStatus} /></td>
              </tr>
            ))}
            {vehicles.length === 0 && <tr><td colSpan={6} className="py-6 text-center text-slate-400">No vehicles registered.</td></tr>}
          </tbody>
        </table>
      </Card>
    </div>
  );
}
