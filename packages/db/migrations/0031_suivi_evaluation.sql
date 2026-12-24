-- Suivi et évaluation : suivi de chaque activité du plan (état, avancement, résultats, appréciation du bureau) et activité facultative sur la pièce de dépense.
CREATE TYPE "public"."appraisal" AS ENUM('ATTEINT', 'PARTIEL', 'NON_ATTEINT');--> statement-breakpoint
CREATE TYPE "public"."follow_up_status" AS ENUM('A_VENIR', 'EN_COURS', 'REALISEE', 'REPORTEE', 'ANNULEE');--> statement-breakpoint
CREATE TABLE "activity_follow_ups" (
	"id" text PRIMARY KEY DEFAULT gen_random_uuid()::text NOT NULL,
	"activity_id" text NOT NULL,
	"status" "follow_up_status" DEFAULT 'A_VENIR' NOT NULL,
	"progress" integer DEFAULT 0 NOT NULL,
	"done_on" date,
	"participants" integer,
	"results" text,
	"difficulties" text,
	"lessons" text,
	"updated_by" text NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"appraisal" "appraisal",
	"appraisal_note" text,
	"appraised_by" text,
	"appraised_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "activity_follow_ups_activity_id_unique" UNIQUE("activity_id")
);
--> statement-breakpoint
ALTER TABLE "expenses" ADD COLUMN "activity_id" text;--> statement-breakpoint
ALTER TABLE "activity_follow_ups" ADD CONSTRAINT "activity_follow_ups_activity_id_action_plan_activities_id_fk" FOREIGN KEY ("activity_id") REFERENCES "public"."action_plan_activities"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "expenses" ADD CONSTRAINT "expenses_activity_id_action_plan_activities_id_fk" FOREIGN KEY ("activity_id") REFERENCES "public"."action_plan_activities"("id") ON DELETE no action ON UPDATE no action;