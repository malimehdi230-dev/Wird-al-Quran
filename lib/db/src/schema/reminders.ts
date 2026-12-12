import { boolean, date, pgTable, text, timestamp } from "drizzle-orm/pg-core";

export const dailyRemindersTable = pgTable("daily_reminders", {
  deviceHash: text("device_hash").primaryKey(),
  endpoint: text("endpoint").notNull().unique(),
  pushKey: text("push_key").notNull(),
  pushAuth: text("push_auth").notNull(),
  timezone: text("timezone").notNull(),
  completedOn: date("completed_on"),
  paused: boolean("paused").default(false).notNull(),
  lastSentOn: date("last_sent_on"),
  claimedUntil: timestamp("claimed_until", { withTimezone: true }),
});
