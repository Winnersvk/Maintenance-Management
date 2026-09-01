/**
 * Background worker bootstrap (spec 14.2 / 19 rule 18: "Notification and
 * Integration ต้องใช้ Async Job/Queue"). Runs once when the Next.js server
 * process starts. For V1 this polls the notification_logs / integration
 * queue tables in-process; swap this for a real worker (BullMQ + Redis,
 * per Appendix B) without touching any domain service, since they only
 * depend on the queue tables, not on how they get drained.
 */
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  if (process.env.DISABLE_BACKGROUND_WORKER === "true") return;
  // On Vercel (serverless) a function only stays alive for the duration of
  // one invocation, so a persistent setInterval never gets to fire -- the
  // Vercel Cron Job hitting /api/v1/internal/cron (see vercel.json) is the
  // worker there instead.
  if (process.env.VERCEL) return;

  const { deliverPendingLineNotifications } = await import("@/server/notifications/notificationService");
  const { scanDueReminders } = await import("@/server/services/reminderScanService");

  const POLL_INTERVAL_MS = 15_000;
  const REMINDER_SCAN_INTERVAL_MS = 60 * 60 * 1000; // hourly is enough for day-granularity reminders

  setInterval(() => {
    deliverPendingLineNotifications().catch((err) => {
      console.error("Background worker: LINE delivery tick failed:", err);
    });
  }, POLL_INTERVAL_MS);

  setInterval(() => {
    scanDueReminders().catch((err) => {
      console.error("Background worker: reminder scan tick failed:", err);
    });
  }, REMINDER_SCAN_INTERVAL_MS);
}
