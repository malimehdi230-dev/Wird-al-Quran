import { createHash, timingSafeEqual } from "node:crypto";
import { Router, type IRouter } from "express";
import { eq, sql } from "drizzle-orm";
import { dailyRemindersTable, db } from "@workspace/db";
import {
  reminderKeys,
  reminderUtcHour,
  sendDailyReminders,
  validPushEndpoint,
} from "../lib/daily-reminders";
import { createIpRateLimiter } from "../middlewares/security";

const router: IRouter = Router();
const digest = (value: string) => createHash("sha256").update(value).digest();
const record = (value: unknown): Record<string, unknown> =>
  value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};

function reminderDevice(input: unknown): string | null {
  return typeof input === "string" && /^[a-f0-9]{64}$/.test(input)
    ? digest(input).toString("hex")
    : null;
}

function readProgress(body: Record<string, unknown>) {
  const { timezone, completedOn, paused } = body;
  if (
    typeof timezone !== "string" ||
    !/^[A-Za-z0-9_+\-/]{1,64}$/.test(timezone) ||
    typeof paused !== "boolean" ||
    (completedOn !== null &&
      (typeof completedOn !== "string" ||
        !/^\d{4}-\d{2}-\d{2}$/.test(completedOn)))
  )
    return null;
  try {
    if (
      completedOn &&
      new Date(`${completedOn}T00:00:00Z`).toISOString().slice(0, 10) !==
        completedOn
    )
      return null;
    return {
      timezone: new Intl.DateTimeFormat("en", {
        timeZone: timezone,
      }).resolvedOptions().timeZone,
      completedOn,
      paused,
    };
  } catch {
    return null;
  }
}

router.use(
  "/reminders",
  createIpRateLimiter({ windowMs: 60_000, maxRequests: 30, methods: ["POST"] }),
);

router.get("/reminders/config", (_req, res) => {
  res.setHeader("Cache-Control", "no-store");
  const keys = reminderKeys();
  res.json({ publicKey: keys?.publicKey ?? null, utcHour: reminderUtcHour });
});

router.post("/reminders/enable", async (req, res) => {
  const body = record(req.body);
  const deviceHash = reminderDevice(body.deviceKey);
  const progress = readProgress(body);
  const subscription = record(body.subscription);
  const keys = record(subscription.keys);
  const endpoint =
    typeof subscription.endpoint === "string"
      ? validPushEndpoint(subscription.endpoint)
      : null;
  const { p256dh, auth } = keys;
  if (
    !deviceHash ||
    !progress ||
    !endpoint ||
    typeof p256dh !== "string" ||
    !/^[A-Za-z0-9_-]{87}$/.test(p256dh) ||
    Buffer.from(p256dh, "base64url")[0] !== 4 ||
    typeof auth !== "string" ||
    !/^[A-Za-z0-9_-]{22}$/.test(auth)
  ) {
    res
      .status(400)
      .json({
        error: "The browser did not provide a supported reminder subscription.",
      });
    return;
  }
  if (!reminderKeys()) {
    res
      .status(503)
      .json({ error: "Daily reminders are currently unavailable." });
    return;
  }
  const update = { ...progress, endpoint, pushKey: p256dh, pushAuth: auth };
  try {
    await db
      .insert(dailyRemindersTable)
      .values({ deviceHash, ...update })
      .onConflictDoUpdate({
        target: dailyRemindersTable.deviceHash,
        set: {
          ...update,
          completedOn: sql`greatest(${dailyRemindersTable.completedOn}, ${progress.completedOn}::date)`,
        },
      });
    res.json({ enabled: true });
  } catch {
    req.log?.warn("Could not save a daily reminder subscription");
    res
      .status(503)
      .json({
        error: "The reminder could not be saved. Try again in a moment.",
      });
  }
});

router.post("/reminders/state", async (req, res) => {
  const body = record(req.body);
  const deviceHash = reminderDevice(body.deviceKey);
  const progress = readProgress(body);
  if (!deviceHash || !progress) {
    res.status(400).json({ error: "Invalid reminder settings." });
    return;
  }
  try {
    const updated = await db
      .update(dailyRemindersTable)
      .set({
        ...progress,
        completedOn: sql`greatest(${dailyRemindersTable.completedOn}, ${progress.completedOn}::date)`,
      })
      .where(eq(dailyRemindersTable.deviceHash, deviceHash))
      .returning({ deviceHash: dailyRemindersTable.deviceHash });
    res.json({ enabled: updated.length > 0 });
  } catch {
    res.status(503).json({ error: "Reminder settings could not sync." });
  }
});

router.post("/reminders/disable", async (req, res) => {
  const deviceHash = reminderDevice(record(req.body).deviceKey);
  if (!deviceHash) {
    res.status(400).json({ error: "Invalid reminder device." });
    return;
  }
  try {
    await db
      .delete(dailyRemindersTable)
      .where(eq(dailyRemindersTable.deviceHash, deviceHash));
    res.json({ enabled: false });
  } catch {
    res
      .status(503)
      .json({
        error: "The server could not turn off this reminder. Please try again.",
      });
  }
});

router.get("/cron/daily-reminders", async (req, res) => {
  res.setHeader("Cache-Control", "no-store");
  const secret = process.env.CRON_SECRET;
  const auth = req.get("authorization");
  if (
    !secret ||
    !auth ||
    !timingSafeEqual(digest(auth), digest(`Bearer ${secret}`))
  ) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }
  const keys = reminderKeys();
  if (!keys) {
    res
      .status(503)
      .json({ error: "Daily reminders are currently unavailable." });
    return;
  }
  try {
    const delivered = await sendDailyReminders(keys);
    req.log?.info(delivered, "Daily Wird reminder job");
    res.json(delivered);
  } catch {
    req.log?.error("Daily Wird reminder job failed");
    res.status(503).json({ error: "Daily reminders could not run." });
  }
});

export default router;
