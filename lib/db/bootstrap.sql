-- Generated from lib/db/src/schema for a fresh PostgreSQL database.
BEGIN;
CREATE TABLE "circle_portions" (
	"squad_id" integer NOT NULL,
	"juz_number" integer NOT NULL,
	"member_id" integer NOT NULL,
	"completed_by_id" integer,
	"verses_read" integer DEFAULT 0 NOT NULL,
	"verse_count" integer,
	CONSTRAINT "circle_portions_squad_id_juz_number_pk" PRIMARY KEY("squad_id","juz_number")
);

CREATE TABLE "squad_members" (
	"id" serial PRIMARY KEY NOT NULL,
	"squad_id" integer NOT NULL,
	"name" text NOT NULL,
	"initials" text NOT NULL,
	"status" text DEFAULT 'pending' NOT NULL,
	"covered_by" text,
	"completed_today_at" text,
	"rukus_read_today" integer DEFAULT 0 NOT NULL,
	"check_in_day" text,
	"units_read_today" integer DEFAULT 0 NOT NULL,
	"reader_key_hash" text,
	"departure" text,
	"is_host" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE "squads" (
	"id" serial PRIMARY KEY NOT NULL,
	"code" text NOT NULL,
	"name" text NOT NULL,
	"streak_days" integer DEFAULT 1 NOT NULL,
	"completed_rukus" integer DEFAULT 0 NOT NULL,
	"goal_mode" text DEFAULT 'legacy' NOT NULL,
	"goal_unit" text DEFAULT 'ruku' NOT NULL,
	"goal_target" integer DEFAULT 2 NOT NULL,
	"last_completed_day" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "squads_code_unique" UNIQUE("code")
);

ALTER TABLE "circle_portions" ADD CONSTRAINT "circle_portions_squad_id_squads_id_fk" FOREIGN KEY ("squad_id") REFERENCES "public"."squads"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "circle_portions" ADD CONSTRAINT "circle_portions_member_id_squad_members_id_fk" FOREIGN KEY ("member_id") REFERENCES "public"."squad_members"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "circle_portions" ADD CONSTRAINT "circle_portions_completed_by_id_squad_members_id_fk" FOREIGN KEY ("completed_by_id") REFERENCES "public"."squad_members"("id") ON DELETE set null ON UPDATE no action;
ALTER TABLE "squad_members" ADD CONSTRAINT "squad_members_squad_id_squads_id_fk" FOREIGN KEY ("squad_id") REFERENCES "public"."squads"("id") ON DELETE cascade ON UPDATE no action;
CREATE INDEX "squad_members_squad_idx" ON "squad_members" USING btree ("squad_id");
CREATE TABLE "companion_rate_limits" (
	"bucket" text PRIMARY KEY NOT NULL,
	"requests" integer NOT NULL,
	"expires_at" timestamp with time zone NOT NULL
);
CREATE INDEX "companion_rate_limits_expiry_idx" ON "companion_rate_limits" ("expires_at");
CREATE TABLE "daily_reminders" (
  "device_hash" text PRIMARY KEY,
  "endpoint" text NOT NULL UNIQUE,
  "push_key" text NOT NULL,
  "push_auth" text NOT NULL,
  "timezone" text NOT NULL,
  "completed_on" date,
  "paused" boolean NOT NULL DEFAULT false,
  "last_sent_on" date,
  "claimed_until" timestamp with time zone
);
COMMIT;
