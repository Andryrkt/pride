-- Plan d'action annuel : versions (brouillon, adopté par le CA, remplacé par un plan révisé), objectifs et activités (catégorie, commission, période, résultat attendu).
CREATE TYPE "public"."action_plan_status" AS ENUM('BROUILLON', 'ADOPTE', 'REMPLACE');--> statement-breakpoint
CREATE TABLE "action_plan_activities" (
	"id" text PRIMARY KEY DEFAULT gen_random_uuid()::text NOT NULL,
	"plan_id" text NOT NULL,
	"objective_id" text NOT NULL,
	"category" text NOT NULL,
	"title" text NOT NULL,
	"description" text,
	"commission_id" text,
	"start_month" integer,
	"end_month" integer,
	"expected_result" text,
	"created_by" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "action_plan_objectives" (
	"id" text PRIMARY KEY DEFAULT gen_random_uuid()::text NOT NULL,
	"plan_id" text NOT NULL,
	"title" text NOT NULL,
	"description" text,
	"created_by" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "action_plans" (
	"id" text PRIMARY KEY DEFAULT gen_random_uuid()::text NOT NULL,
	"year" integer NOT NULL,
	"version" integer NOT NULL,
	"status" "action_plan_status" DEFAULT 'BROUILLON' NOT NULL,
	"adopted_on" date,
	"adopted_by" text,
	"created_by" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "action_plan_activities" ADD CONSTRAINT "action_plan_activities_plan_id_action_plans_id_fk" FOREIGN KEY ("plan_id") REFERENCES "public"."action_plans"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "action_plan_activities" ADD CONSTRAINT "action_plan_activities_objective_id_action_plan_objectives_id_fk" FOREIGN KEY ("objective_id") REFERENCES "public"."action_plan_objectives"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "action_plan_activities" ADD CONSTRAINT "action_plan_activities_commission_id_commissions_id_fk" FOREIGN KEY ("commission_id") REFERENCES "public"."commissions"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "action_plan_objectives" ADD CONSTRAINT "action_plan_objectives_plan_id_action_plans_id_fk" FOREIGN KEY ("plan_id") REFERENCES "public"."action_plans"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "action_plan_activities_plan_idx" ON "action_plan_activities" USING btree ("plan_id");--> statement-breakpoint
CREATE INDEX "action_plan_objectives_plan_idx" ON "action_plan_objectives" USING btree ("plan_id");--> statement-breakpoint
CREATE UNIQUE INDEX "action_plans_year_version_uq" ON "action_plans" USING btree ("year","version");--> statement-breakpoint
CREATE UNIQUE INDEX "action_plans_draft_uq" ON "action_plans" USING btree ("year") WHERE status = 'BROUILLON';