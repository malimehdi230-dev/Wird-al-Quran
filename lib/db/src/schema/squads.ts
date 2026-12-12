import {
  pgTable,
  primaryKey,
  index,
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
  goalMode: text("goal_mode").$type<"legacy" | "khatam" | "shared">().notNull().default("legacy"),
  goalUnit: text("goal_unit").$type<"ruku" | "page" | "para" | "surah" | "ayah">().notNull().default("ruku"),
  goalTarget: integer("goal_target").notNull().default(2),
  lastCompletedDay: text("last_completed_day"),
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
  checkInDay: text("check_in_day"),
  unitsReadToday: integer("units_read_today").notNull().default(0),
  readerKeyHash: text("reader_key_hash"),
  departure: text("departure").$type<"left" | "removed">(),
  isHost: boolean("is_host").notNull().default(false),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
}, (table) => [index("squad_members_squad_idx").on(table.squadId)]);

export const circlePortionsTable = pgTable("circle_portions", {
  squadId: integer("squad_id").notNull().references(() => squadsTable.id, { onDelete: "cascade" }),
  juzNumber: integer("juz_number").notNull(),
  memberId: integer("member_id").notNull().references(() => squadMembersTable.id, { onDelete: "cascade" }),
  completedById: integer("completed_by_id").references(() => squadMembersTable.id, { onDelete: "set null" }),
  versesRead: integer("verses_read").notNull().default(0),
  verseCount: integer("verse_count"),
}, (table) => [primaryKey({ columns: [table.squadId, table.juzNumber] })]);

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
