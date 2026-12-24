import "server-only";
import { and, asc, count, db, desc, eq, schema, sql } from "@pride/db";
import { PLAN_CATEGORIES, planPeriodError } from "@pride/shared";

export class PlanError extends Error {}

/** Plans d'une année : celui en vigueur (dernier adopté), le brouillon éventuel et l'historique des versions. */
export async function plansOf(year: number) {
  const all = await db.query.actionPlans.findMany({
    where: eq(schema.actionPlans.year, year),
    orderBy: desc(schema.actionPlans.version),
    with: {
      objectives: { orderBy: asc(schema.actionPlanObjectives.createdAt) },
      activities: { with: { commission: true }, orderBy: [asc(schema.actionPlanActivities.startMonth), asc(schema.actionPlanActivities.createdAt)] },
    },
  });
  return { adopted: all.find((p) => p.status === "ADOPTE"), draft: all.find((p) => p.status === "BROUILLON"), history: all };
}

export type Plan = NonNullable<Awaited<ReturnType<typeof plansOf>>["adopted"]>;

/** Nouveau brouillon ; s'il existe déjà un plan adopté, c'est un plan révisé qui en reprend les objectifs et les activités. */
export async function createPlan(year: number, actorId: string) {
  const { adopted, draft, history } = await plansOf(year);
  if (draft) throw new PlanError("Un brouillon est déjà en préparation pour cette année.");
  return db.transaction(async (tx) => {
    const [plan] = await tx.insert(schema.actionPlans).values({ year, version: (history[0]?.version ?? 0) + 1, createdBy: actorId }).onConflictDoNothing().returning();
    if (!plan) throw new PlanError("Un brouillon vient d'être créé par quelqu'un d'autre : rechargez la page.");
    for (const o of adopted?.objectives ?? []) {
      const [copy] = await tx.insert(schema.actionPlanObjectives).values({ planId: plan.id, title: o.title, description: o.description, createdBy: actorId }).returning();
      const activities = adopted!.activities.filter((a) => a.objectiveId === o.id);
      if (activities.length) {
        await tx.insert(schema.actionPlanActivities).values(
          activities.map((a) => ({ planId: plan.id, objectiveId: copy!.id, category: a.category, title: a.title, description: a.description, commissionId: a.commissionId, startMonth: a.startMonth, endMonth: a.endMonth, expectedResult: a.expectedResult, copiedFromId: a.id, createdBy: actorId })),
        );
      }
    }
    return plan;
  });
}

async function draftOf(planId: string) {
  const plan = await db.query.actionPlans.findFirst({ where: eq(schema.actionPlans.id, planId) });
  if (plan?.status !== "BROUILLON") throw new PlanError("Ce plan est adopté : il ne se modifie plus. Préparez un plan révisé.");
  return plan;
}

export type ObjectiveInput = { title: string; description: string };

/** Ajoute un objectif (sans `objectiveId`) ou modifie celui indiqué. */
export async function saveObjective(planId: string, objectiveId: string | null, o: ObjectiveInput, actorId: string) {
  if (!o.title) throw new PlanError("L'intitulé de l'objectif est obligatoire.");
  await draftOf(planId);
  const values = { title: o.title, description: o.description || null };
  if (objectiveId) {
    const [row] = await db.update(schema.actionPlanObjectives).set(values).where(and(eq(schema.actionPlanObjectives.id, objectiveId), eq(schema.actionPlanObjectives.planId, planId))).returning();
    if (!row) throw new PlanError("Objectif introuvable.");
    return row;
  }
  const [row] = await db.insert(schema.actionPlanObjectives).values({ planId, ...values, createdBy: actorId }).returning();
  return row!;
}

/** Un objectif qui porte encore des activités ne se retire pas : on retire ou on déplace d'abord ses activités. */
export async function removeObjective(objectiveId: string) {
  const o = await db.query.actionPlanObjectives.findFirst({ where: eq(schema.actionPlanObjectives.id, objectiveId) });
  if (!o) throw new PlanError("Objectif introuvable.");
  await draftOf(o.planId);
  const [{ n }] = await db.select({ n: count() }).from(schema.actionPlanActivities).where(eq(schema.actionPlanActivities.objectiveId, objectiveId));
  if (n) throw new PlanError("Cet objectif a encore des activités : retirez-les ou rattachez-les à un autre objectif d'abord.");
  await db.delete(schema.actionPlanObjectives).where(eq(schema.actionPlanObjectives.id, objectiveId));
  return o;
}

export type ActivityInput = {
  objectiveId: string;
  category: string;
  title: string;
  description: string;
  commissionId: string | null;
  startMonth: number | null;
  endMonth: number | null;
  expectedResult: string;
};

/** Ajoute une activité (sans `activityId`) ou modifie celle indiquée. */
export async function saveActivity(planId: string, activityId: string | null, a: ActivityInput, actorId: string) {
  if (!a.title) throw new PlanError("L'intitulé de l'activité est obligatoire.");
  if (!(a.category in PLAN_CATEGORIES)) throw new PlanError("Catégorie inconnue.");
  const periodError = planPeriodError(a.startMonth, a.endMonth);
  if (periodError) throw new PlanError(periodError);
  await draftOf(planId);
  const objective = await db.query.actionPlanObjectives.findFirst({ where: and(eq(schema.actionPlanObjectives.id, a.objectiveId), eq(schema.actionPlanObjectives.planId, planId)) });
  if (!objective) throw new PlanError("Choisissez un objectif de ce plan.");
  if (a.commissionId && !(await db.query.commissions.findFirst({ where: eq(schema.commissions.id, a.commissionId) }))) throw new PlanError("Commission inconnue.");
  const values = { ...a, description: a.description || null, expectedResult: a.expectedResult || null };
  if (activityId) {
    const [row] = await db.update(schema.actionPlanActivities).set(values).where(and(eq(schema.actionPlanActivities.id, activityId), eq(schema.actionPlanActivities.planId, planId))).returning();
    if (!row) throw new PlanError("Activité introuvable.");
    return row;
  }
  const [row] = await db.insert(schema.actionPlanActivities).values({ planId, ...values, createdBy: actorId }).returning();
  return row!;
}

export async function removeActivity(activityId: string) {
  const a = await db.query.actionPlanActivities.findFirst({ where: eq(schema.actionPlanActivities.id, activityId) });
  if (!a) throw new PlanError("Activité introuvable.");
  await draftOf(a.planId);
  await db.delete(schema.actionPlanActivities).where(eq(schema.actionPlanActivities.id, activityId));
  return a;
}

/** Adoption par le CA : le brouillon devient le plan en vigueur, l'ancien est « remplacé ». Chaque objectif doit avoir au moins une activité. */
export async function adoptPlan(planId: string, meetingDate: Date, actorId: string) {
  if (meetingDate > new Date()) throw new PlanError("La date de la réunion du CA ne peut pas être dans le futur.");
  const plan = await db.query.actionPlans.findFirst({ where: eq(schema.actionPlans.id, planId), with: { objectives: true, activities: true } });
  if (plan?.status !== "BROUILLON") throw new PlanError("Ce plan n'est pas un brouillon.");
  if (!plan.objectives.length) throw new PlanError("Le plan n'a aucun objectif.");
  const empty = plan.objectives.filter((o) => !plan.activities.some((a) => a.objectiveId === o.id));
  if (empty.length) throw new PlanError(`Objectif sans activité : ${empty.map((o) => `« ${o.title} »`).join(", ")}. Ajoutez une activité ou retirez l'objectif.`);
  return db.transaction(async (tx) => {
    await tx.update(schema.actionPlans).set({ status: "REMPLACE" }).where(and(eq(schema.actionPlans.year, plan.year), eq(schema.actionPlans.status, "ADOPTE")));
    const [row] = await tx
      .update(schema.actionPlans)
      .set({ status: "ADOPTE", adoptedOn: meetingDate, adoptedBy: actorId })
      .where(and(eq(schema.actionPlans.id, planId), eq(schema.actionPlans.status, "BROUILLON")))
      .returning();
    if (!row) throw new PlanError("Ce plan vient d'être adopté par quelqu'un d'autre.");
    // Plan révisé : missions, fiche de projet, suivi et dépenses des activités reprises passent sur leur copie ; celles d'une activité retirée restent sur l'ancienne version.
    await tx.execute(sql`update missions m set activity_id = a.id from action_plan_activities a where a.plan_id = ${planId} and a.copied_from_id = m.activity_id`);
    await tx.execute(sql`update project_sheets f set activity_id = a.id from action_plan_activities a where a.plan_id = ${planId} and a.copied_from_id = f.activity_id`);
    await tx.execute(sql`update activity_follow_ups f set activity_id = a.id from action_plan_activities a where a.plan_id = ${planId} and a.copied_from_id = f.activity_id`);
    await tx.execute(sql`update expenses e set activity_id = a.id from action_plan_activities a where a.plan_id = ${planId} and a.copied_from_id = e.activity_id`);
    return row;
  });
}
