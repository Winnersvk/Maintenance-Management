import { requirePageSession } from "@/lib/require-page-session";
import { getRepairOr404 } from "@/server/services/repairService";
import { prisma } from "@/lib/prisma";
import { RepairWorkspace } from "@/components/RepairWorkspace";

export default async function RepairDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const session = await requirePageSession();
  const { id } = await params;
  const repair = await getRepairOr404(id);

  const [technicians, parts] = await Promise.all([
    prisma.user.findMany({
      where: { active: true, userRoles: { some: { role: { code: { in: ["TECHNICIAN", "MAINTENANCE_MANAGER"] } } } } },
      select: { id: true, name: true },
      orderBy: { name: "asc" },
    }),
    prisma.part.findMany({ orderBy: { partName: "asc" } }),
  ]);

  return (
    <RepairWorkspace
      repair={JSON.parse(JSON.stringify(repair))}
      technicians={technicians}
      parts={JSON.parse(JSON.stringify(parts))}
      permissions={session.permissions}
    />
  );
}
