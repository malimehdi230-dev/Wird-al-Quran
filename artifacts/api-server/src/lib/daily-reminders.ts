import { pool } from "@workspace/db";
import webPush from "web-push";

export const reminderUtcHour = 14;

export function reminderKeys() {
  const publicKey = process.env.REMINDER_VAPID_PUBLIC_KEY?.trim();
  const privateKey = process.env.REMINDER_VAPID_PRIVATE_KEY?.trim();
  const subject =
    process.env.REMINDER_VAPID_SUBJECT?.trim() ||
    "https://wird-al-quran.vercel.app/";
  return publicKey && privateKey ? { subject, publicKey, privateKey } : null;
}

export function validPushEndpoint(value: string): string | null {
  if (value.length > 2048) return null;
  try {
    const url = new URL(value);
    if (
      url.protocol !== "https:" ||
      url.port ||
      url.username ||
      url.password ||
      url.hash ||
      url.pathname === "/"
    )
      return null;
    const host = url.hostname;
    return host === "fcm.googleapis.com" ||
      host === "android.googleapis.com" ||
      host.endsWith(".push.services.mozilla.com") ||
      host.endsWith(".push.apple.com") ||
      host.endsWith(".notify.windows.com")
      ? url.href
      : null;
  } catch {
    return null;
  }
}

interface Delivery {
  device_hash: string;
  endpoint: string;
  push_key: string;
  push_auth: string;
}

export async function sendDailyReminders(
  vapidDetails: NonNullable<ReturnType<typeof reminderKeys>>,
) {
  const day = new Date().toISOString().slice(0, 10);
  const deadline = Date.now() + 45_000;
  const totals = { sent: 0, expired: 0, deferred: 0, budgetReached: false };

  // A short lease keeps concurrent invocations from paying for the same delivery.
  do {
    const { rows } = await pool.query<Delivery>(
      `WITH due AS (
         SELECT device_hash
         FROM daily_reminders
         WHERE NOT paused
           AND completed_on IS DISTINCT FROM (now() AT TIME ZONE timezone)::date
           AND last_sent_on IS DISTINCT FROM $1::date
           AND (claimed_until IS NULL OR claimed_until <= now())
         ORDER BY device_hash
         LIMIT 24
         FOR UPDATE SKIP LOCKED
       )
       UPDATE daily_reminders AS reminder
       SET claimed_until = now() + interval '5 minutes'
       FROM due
       WHERE reminder.device_hash = due.device_hash
       RETURNING reminder.device_hash, reminder.endpoint, reminder.push_key, reminder.push_auth`,
      [day],
    );
    if (!rows.length) return totals;

    const outcomes = await Promise.all(
      rows.map(async (delivery) => {
        const endpoint = validPushEndpoint(delivery.endpoint);
        if (!endpoint) return { delivery, result: "expired" } as const;
        try {
          await webPush.sendNotification(
            {
              endpoint,
              keys: { p256dh: delivery.push_key, auth: delivery.push_auth },
            },
            "daily-wird",
            { vapidDetails, TTL: 3600, timeout: 5_000, topic: "daily-wird" },
          );
          return { delivery, result: "sent" } as const;
        } catch (error) {
          const status =
            error instanceof webPush.WebPushError ? error.statusCode : 0;
          return {
            delivery,
            result: status === 404 || status === 410 ? "expired" : "deferred",
          } as const;
        }
      }),
    );

    for (const result of ["sent", "expired", "deferred"] as const) {
      totals[result] += outcomes.filter(
        (outcome) => outcome.result === result,
      ).length;
    }
    const completed = outcomes.filter(({ result }) => result !== "deferred");
    if (completed.length) {
      const body = JSON.stringify(
        completed.map(({ delivery, result }) => ({
          device_hash: delivery.device_hash,
          endpoint: delivery.endpoint,
          result,
        })),
      );
      await pool.query(
        `WITH finished AS (
           SELECT * FROM jsonb_to_recordset($1::jsonb) AS row(device_hash text, endpoint text, result text)
         ), removed AS (
           DELETE FROM daily_reminders AS reminder USING finished
           WHERE reminder.device_hash = finished.device_hash AND reminder.endpoint = finished.endpoint
             AND finished.result = 'expired'
         )
         UPDATE daily_reminders AS reminder SET last_sent_on = $2::date, claimed_until = NULL
         FROM finished WHERE reminder.device_hash = finished.device_hash AND reminder.endpoint = finished.endpoint
           AND finished.result = 'sent'`,
        [body, day],
      );
    }
  } while (Date.now() < deadline);

  totals.budgetReached = true;
  return totals;
}
