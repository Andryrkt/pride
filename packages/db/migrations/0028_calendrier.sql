-- Calendrier général annuel : rendez-vous saisis par le bureau (réunions, échéances, fêtes), visibles des membres ou des dirigeants seuls.
CREATE TYPE "public"."calendar_visibility" AS ENUM('MEMBRES', 'DIRIGEANTS');--> statement-breakpoint
CREATE TABLE "calendar_entries" (
	"id" text PRIMARY KEY DEFAULT gen_random_uuid()::text NOT NULL,
	"kind" text NOT NULL,
	"title" text NOT NULL,
	"day" date NOT NULL,
	"end_day" date,
	"location" text,
	"details" text,
	"visibility" "calendar_visibility" DEFAULT 'MEMBRES' NOT NULL,
	"created_by" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX "calendar_entries_day_idx" ON "calendar_entries" USING btree ("day");