import { index, integer, pgTable, text, timestamp } from "drizzle-orm/pg-core";

export const companionRateLimitsTable = pgTable(
  "companion_rate_limits",
  {
    bucket: text("bucket").primaryKey(),
    requests: integer("requests").notNull(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  },
  (table) => [index("companion_rate_limits_expiry_idx").on(table.expiresAt)],
);
