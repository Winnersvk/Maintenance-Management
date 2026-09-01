import { prisma } from "@/lib/prisma";
import { getUpcomingPM } from "@/server/services/maintenanceService";
import { getVehicleDashboard } from "@/server/services/vehicleService";
import { startOfDay, startOfMonth } from "date-fns";

/** Section 12.1 Management Dashboard widgets. */
export async function getManagementDashboard() {
  const [assetStatusCounts, operationalStatusCounts, repairCounts, upcomingPM, vehicleDashboard, downtimeToday, downtimeMonth, topDowntimeAssets, monthlyCost, topCostAssets] =
    await Promise.all([
      prisma.asset.groupBy({ by: ["assetStatus"], _count: true, where: { archivedAt: null } }),
      prisma.asset.groupBy({ by: ["operationalStatus"], _count: true, where: { archivedAt: null } }),
      prisma.repairJob.groupBy({ by: ["repairStatus"], _count: true }),
      getUpcomingPM(),
      getVehicleDashboard(),
      prisma.downtimeRecord.aggregate({
        where: { startTime: { gte: startOfDay(new Date()) } },
        _sum: { durationMinutes: true },
        _count: true,
      }),
      prisma.downtimeRecord.aggregate({
        where: { startTime: { gte: startOfMonth(new Date()) } },
        _sum: { durationMinutes: true },
        _count: true,
      }),
      prisma.downtimeRecord.groupBy({
        by: ["assetId"],
        where: { startTime: { gte: startOfMonth(new Date()) }, durationMinutes: { not: null } },
        _sum: { durationMinutes: true },
        orderBy: { _sum: { durationMinutes: "desc" } },
        take: 5,
      }),
      prisma.repairJob.aggregate({
        where: { reportedAt: { gte: startOfMonth(new Date()) } },
        _sum: { totalCost: true },
      }),
      prisma.repairJob.groupBy({
        by: ["assetId"],
        where: { reportedAt: { gte: startOfMonth(new Date()) } },
        _sum: { totalCost: true },
        orderBy: { _sum: { totalCost: "desc" } },
        take: 5,
      }),
    ]);

  const assetIds = Array.from(new Set([...topDowntimeAssets.map((r) => r.assetId), ...topCostAssets.map((r) => r.assetId)]));
  const assets = await prisma.asset.findMany({ where: { id: { in: assetIds } }, select: { id: true, assetCode: true, assetName: true } });
  const assetById = new Map(assets.map((a) => [a.id, a]));

  return {
    assetStatus: assetStatusCounts.map((r) => ({ status: r.assetStatus, count: r._count })),
    operationalStatus: operationalStatusCounts.map((r) => ({ status: r.operationalStatus, count: r._count })),
    repairAlerts: repairCounts.map((r) => ({ status: r.repairStatus, count: r._count })),
    upcomingPM: {
      overdue: upcomingPM.filter((p) => p.bucket === "OVERDUE").length,
      dueToday: upcomingPM.filter((p) => p.bucket === "DUE_TODAY").length,
      next7Days: upcomingPM.filter((p) => p.bucket === "NEXT_7_DAYS").length,
      next30Days: upcomingPM.filter((p) => p.bucket === "NEXT_30_DAYS").length,
      items: upcomingPM,
    },
    vehicleAlerts: {
      expired: vehicleDashboard.expired.length,
      thisMonth: vehicleDashboard.thisMonth.length,
      next30Days: vehicleDashboard.next30Days.length,
    },
    downtime: {
      todayMinutes: downtimeToday._sum.durationMinutes ?? 0,
      todayCount: downtimeToday._count,
      monthMinutes: downtimeMonth._sum.durationMinutes ?? 0,
      monthCount: downtimeMonth._count,
      topAssets: topDowntimeAssets.map((r) => ({
        asset: assetById.get(r.assetId),
        minutes: r._sum.durationMinutes ?? 0,
      })),
    },
    cost: {
      monthlyTotal: Number(monthlyCost._sum.totalCost ?? 0),
      topAssets: topCostAssets.map((r) => ({
        asset: assetById.get(r.assetId),
        cost: Number(r._sum.totalCost ?? 0),
      })),
    },
  };
}
