-- Fiches de projet : préparation d'une activité du plan par son responsable (contenu JSON), soumission et validation par le bureau.
CREATE TYPE "public"."project_sheet_status" AS ENUM('BROUILLON', 'SOUMISE', 'VALIDEE', 'A_REVOIR');--> statement-breakpoint
CREATE TABLE "project_sheets" (
	"id" text PRIMARY KEY DEFAULT gen_random_uuid()::text NOT NULL,
	"activity_id" text NOT NULL,
	"status" "project_sheet_status" DEFAULT 'BROUILLON' NOT NULL,
	"content" jsonb NOT NULL,
	"updated_by" text NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"submitted_by" text,
	"submitted_at" timestamp with time zone,
	"decided_by" text,
	"decided_at" timestamp with time zone,
	"decision_note" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "project_sheets_activity_id_unique" UNIQUE("activity_id")
);
--> statement-breakpoint
ALTER TABLE "project_sheets" ADD CONSTRAINT "project_sheets_activity_id_action_plan_activities_id_fk" FOREIGN KEY ("activity_id") REFERENCES "public"."action_plan_activities"("id") ON DELETE no action ON UPDATE no action;