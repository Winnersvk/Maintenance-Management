import { requirePageSession } from "@/lib/require-page-session";
import { prisma } from "@/lib/prisma";
import { Card } from "@/components/ui";
import { NotificationList } from "@/components/NotificationList";

export default async function NotificationsPage() {
  const session = await requirePageSession();
  const notifications = await prisma.notification.findMany({
    where: { recipientUserId: session.sub },
    orderBy: { createdAt: "desc" },
    take: 50,
  });

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold text-slate-900">Notifications</h1>
      <Card>
        <NotificationList initial={JSON.parse(JSON.stringify(notifications))} />
      </Card>
    </div>
  );
}
