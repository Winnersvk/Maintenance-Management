import { requirePageSession } from "@/lib/require-page-session";
import { prisma } from "@/lib/prisma";
import { getUpcomingPM } from "@/server/services/maintenanceService";
import { Card, Badge } from "@/components/ui";
import { redirect } from "next/navigation";

export default async function ReportsPage() {
  const session = await requirePageSession();
  if (!session.permissions.includes("cost.view")) redirect("/dashboard");

  const [repairByStatus, topCostAssets, technicianWorkload, upcomingPM] = await Promise.all([
    prisma.repairJob.groupBy({ by: ["repairStatus"], _count: true }),
    prisma.repairJob.groupBy({ by: ["assetId"], _sum: { totalCost: true }, orderBy: { _sum: { totalCost: "desc" } }, take: 10 }),
    prisma.repairJob.groupBy({
      by: ["assignedToId"],
      where: { repairStatus: { notIn: ["COMPLETED", "CANCELLED"] }, assignedToId: { not: null } },
      _count: true,
    }),
    getUpcomingPM(),
  ]);

  const assetIds = topCostAssets.map((r) => r.assetId);
  const assets = await prisma.asset.findMany({ where: { id: { in: assetIds } }, select: { id: true, assetCode: true, assetName: true } });
  const assetById = new Map(assets.map((a) => [a.id, a]));

  const technicianIds = technicianWorkload.map((r) => r.assignedToId!).filter(Boolean);
  const technicians = await prisma.user.findMany({ where: { id: { in: technicianIds } }, select: { id: true, name: true } });
  const technicianById = new Map(technicians.map((t) => [t.id, t]));

  const overdue = upcomingPM.filter((p) => p.bucket === "OVERDUE").length;
  const completedThisMonth = await prisma.maintenanceRecord.count({
    where: { performedAt: { gte: new Date(new Date().getFullYear(), new Date().getMonth(), 1) } },
  });

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold text-slate-900">Reports</h1>

      <Card title="Repair Summary">
        <ul className="space-y-2 text-sm">
          {repairByStatus.map((r) => (
            <li key={r.repairStatus} className="flex justify-between">
              <Badge value={r.repairStatus} />
              <span className="font-medium">{r._count}</span>
            </li>
          ))}
        </ul>
      </Card>

      <Card title="Top Cost Assets">
        <ul className="space-y-2 text-sm">
          {topCostAssets.map((r) => (
            <li key={r.assetId} className="flex justify-between">
              <span>{assetById.get(r.assetId)?.assetCode} - {assetById.get(r.assetId)?.assetName}</span>
              <span className="font-medium">${Number(r._sum.totalCost ?? 0).toFixed(2)}</span>
            </li>
          ))}
          {topCostAssets.length === 0 && <li className="text-slate-400">No repair costs recorded yet.</li>}
        </ul>
      </Card>

      <Card title="Technician Workload (open repairs)">
        <ul className="space-y-2 text-sm">
          {technicianWorkload.map((r) => (
            <li key={r.assignedToId} className="flex justify-between">
              <span>{technicianById.get(r.assignedToId!)?.name ?? "Unknown"}</span>
              <span className="font-medium">{r._count}</span>
            </li>
          ))}
          {technicianWorkload.length === 0 && <li className="text-slate-400">No open assignments.</li>}
        </ul>
      </Card>

      <Card title="PM Compliance">
        <div className="grid grid-cols-2 gap-4 text-center">
          <div>
            <p className="text-2xl font-semibold text-red-600">{overdue}</p>
            <p className="text-xs text-slate-500">Overdue plans</p>
          </div>
          <div>
            <p className="text-2xl font-semibold text-emerald-600">{completedThisMonth}</p>
            <p className="text-xs text-slate-500">Completed this month</p>
          </div>
        </div>
      </Card>
    </div>
  );
}
