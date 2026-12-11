import {
  pgTable,
  serial,
  text,
  integer,
  boolean,
  timestamp,
} from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const squadsTable = pgTable("squads", {
  id: serial("id").primaryKey(),
  code: text("code").notNull().unique(),
  name: text("name").notNull(),
  streakDays: integer("streak_days").notNull().default(1),
  completedRukus: integer("completed_rukus").notNull().default(0),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export const squadMembersTable = pgTable("squad_members", {
  id: serial("id").primaryKey(),
  squadId: integer("squad_id")
    .notNull()
    .references(() => squadsTable.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  initials: text("initials").notNull(),
  status: text("status").notNull().default("pending"),
  coveredBy: text("covered_by"),
  completedTodayAt: text("completed_today_at"),
  rukusReadToday: integer("rukus_read_today").notNull().default(0),
  isHost: boolean("is_host").notNull().default(false),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export const insertSquadSchema = createInsertSchema(squadsTable).omit({
  id: true,
  createdAt: true,
});
export const insertSquadMemberSchema = createInsertSchema(
  squadMembersTable,
).omit({
  id: true,
  createdAt: true,
});

export type SquadRow = typeof squadsTable.$inferSelect;
export type SquadMemberRow = typeof squadMembersTable.$inferSelect;
export type InsertSquad = z.infer<typeof insertSquadSchema>;
export type InsertSquadMember = z.infer<typeof insertSquadMemberSchema>;
