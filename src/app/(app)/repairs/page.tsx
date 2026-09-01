import Link from "next/link";
import { requirePageSession } from "@/lib/require-page-session";
import { listRepairs } from "@/server/services/repairService";
import { Badge, Card } from "@/components/ui";

export default async function RepairsPage({
  searchParams,
}: {
  searchParams: Promise<{ repairStatus?: string; priority?: string }>;
}) {
  await requirePageSession();
  const sp = await searchParams;
  const { data: repairs, total } = await listRepairs(
    { repairStatus: sp.repairStatus as never, priority: sp.priority as never },
    1,
    100,
  );

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900">Repair Jobs</h1>
          <p className="text-sm text-slate-500">{total} repair tickets</p>
        </div>
        <Link href="/repairs/new" className="rounded-md bg-red-600 px-4 py-2 text-sm font-medium text-white hover:bg-red-500">
          + Report a Problem
        </Link>
      </div>

      <Card>
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-slate-200 text-left text-xs uppercase tracking-wide text-slate-500">
              <th className="py-2 pr-3">Ticket</th>
              <th className="py-2 pr-3">Asset</th>
              <th className="py-2 pr-3">Problem</th>
              <th className="py-2 pr-3">Priority</th>
              <th className="py-2 pr-3">Status</th>
              <th className="py-2 pr-3">Assigned</th>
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
                <td className="py-2 pr-3">{r.asset.assetCode}</td>
                <td className="py-2 pr-3">{r.problemTitle}</td>
                <td className="py-2 pr-3"><Badge value={r.priority} /></td>
                <td className="py-2 pr-3"><Badge value={r.repairStatus} /></td>
                <td className="py-2 pr-3">{r.assignedTo?.name ?? "-"}</td>
                <td className="py-2 pr-3">{new Date(r.reportedAt).toLocaleString()}</td>
              </tr>
            ))}
            {repairs.length === 0 && (
              <tr><td colSpan={7} className="py-6 text-center text-slate-400">No repair jobs found.</td></tr>
            )}
          </tbody>
        </table>
      </Card>
    </div>
  );
}
