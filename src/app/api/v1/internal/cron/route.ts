import { NextRequest, NextResponse } from "next/server";
import { deliverPendingLineNotifications } from "@/server/notifications/notificationService";
import { scanDueReminders } from "@/server/services/reminderScanService";

/**
 * Serverless replacement for the in-process background worker
 * (instrumentation.ts) used on a traditional server deployment. On Vercel,
 * a Cron Job (see vercel.json) hits this endpoint on a schedule instead of
 * relying on a long-running setInterval, which serverless functions can't
 * sustain between invocations.
 *
 * Vercel automatically sends `Authorization: Bearer $CRON_SECRET` on
 * requests it triggers when CRON_SECRET is set as an env var -- this
 * guards the endpoint from being hit by anyone else.
 */
export async function GET(req: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (secret) {
    const auth = req.headers.get("authorization");
    if (auth !== `Bearer ${secret}`) {
      return NextResponse.json({ error: { code: "UNAUTHORIZED", message: "Invalid cron secret" } }, { status: 401 });
    }
  }

  const [lineResult] = await Promise.all([deliverPendingLineNotifications(), scanDueReminders()]);

  return NextResponse.json({ data: { lineDelivery: lineResult } });
}
