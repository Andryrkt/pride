-- Organigramme et responsabilités : missions confiées aux membres (activité du plan ou mission libre), copie d'activité suivie par le plan révisé.
CREATE TYPE "public"."mission_role" AS ENUM('RESPONSABLE', 'APPUI');--> statement-breakpoint
CREATE TABLE "missions" (
	"id" text PRIMARY KEY DEFAULT gen_random_uuid()::text NOT NULL,
	"year" integer NOT NULL,
	"member_id" text NOT NULL,
	"role" "mission_role" DEFAULT 'RESPONSABLE' NOT NULL,
	"activity_id" text,
	"title" text,
	"description" text,
	"commission_id" text,
	"starts_on" date,
	"ends_on" date,
	"created_by" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "missions_activity_or_title" CHECK (activity_id is not null or title is not null)
);
--> statement-breakpoint
ALTER TABLE "action_plan_activities" ADD COLUMN "copied_from_id" text;--> statement-breakpoint
ALTER TABLE "missions" ADD CONSTRAINT "missions_member_id_members_id_fk" FOREIGN KEY ("member_id") REFERENCES "public"."members"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "missions" ADD CONSTRAINT "missions_activity_id_action_plan_activities_id_fk" FOREIGN KEY ("activity_id") REFERENCES "public"."action_plan_activities"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "missions" ADD CONSTRAINT "missions_commission_id_commissions_id_fk" FOREIGN KEY ("commission_id") REFERENCES "public"."commissions"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "missions_member_idx" ON "missions" USING btree ("member_id");--> statement-breakpoint
CREATE INDEX "missions_year_idx" ON "missions" USING btree ("year");--> statement-breakpoint
CREATE UNIQUE INDEX "missions_activity_member_uq" ON "missions" USING btree ("activity_id","member_id") WHERE activity_id is not null;--> statement-breakpoint
CREATE UNIQUE INDEX "missions_activity_responsable_uq" ON "missions" USING btree ("activity_id") WHERE activity_id is not null and role = 'RESPONSABLE';