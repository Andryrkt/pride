"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { adoptPlan, createPlan, PlanError, removeActivity, removeObjective, saveActivity, saveObjective } from "@/lib/action-plan";
import { audit, canAdoptPlan, canPreparePlan, requireMember } from "@/lib/session";
import type { FormState } from "@/lib/utils";

const PAGE = "/dirigeants/plan-action";

async function run(job: () => Promise<string>): Promise<FormState> {
  let message: string;
  try {
    message = await job();
  } catch (e) {
    if (e instanceof PlanError) return { ok: false, message: e.message };
    throw e;
  }
  revalidatePath(PAGE);
  revalidatePath("/membre/plan-action");
  return { ok: true, message };
}

async function preparer() {
  const v = await requireMember();
  if (!canPreparePlan(v)) throw new PlanError("Le plan d'action est préparé par le bureau exécutif (Coordonnateur, Secrétaire générale, Trésorier).");
  return v;
}

const text = (f: FormData, name: string, max: number) => String(f.get(name) ?? "").trim().slice(0, max);
const month = (f: FormData, name: string) => {
  const v = String(f.get(name) ?? "");
  return v ? Number(v) : null;
};

export async function createPlanAction(year: number): Promise<FormState> {
  const r = await run(async () => {
    const v = await preparer();
    const p = await createPlan(year, v.member.id);
    await audit(v.member.id, "plan.brouillon", p.id, { year, version: p.version });
    return p.version > 1 ? `Plan d'action ${year} révisé (version ${p.version}) en préparation : il reprend les objectifs et les activités du plan adopté.` : `Plan d'action ${year} en préparation.`;
  });
  if (!r.ok) return r;
  redirect(`${PAGE}?annee=${year}&ok=${encodeURIComponent(r.message!)}`);
}

export async function saveObjectiveAction(planId: string, objectiveId: string | null, _p: FormState, f: FormData): Promise<FormState> {
  return run(async () => {
    const v = await preparer();
    const o = await saveObjective(planId, objectiveId, { title: text(f, "title", 200), description: text(f, "description", 2000) }, v.member.id);
    await audit(v.member.id, objectiveId ? "plan.objectif_modifie" : "plan.objectif", o.id, { planId, title: o.title });
    return objectiveId ? "Objectif modifié." : "Objectif ajouté.";
  });
}

export async function removeObjectiveAction(objectiveId: string): Promise<FormState> {
  return run(async () => {
    const v = await preparer();
    const o = await removeObjective(objectiveId);
    await audit(v.member.id, "plan.objectif_retire", objectiveId, { planId: o.planId, title: o.title });
    return "Objectif retiré.";
  });
}

export async function saveActivityAction(planId: string, activityId: string | null, _p: FormState, f: FormData): Promise<FormState> {
  return run(async () => {
    const v = await preparer();
    const a = await saveActivity(
      planId,
      activityId,
      {
        objectiveId: text(f, "objectiveId", 100),
        category: text(f, "category", 50),
        title: text(f, "title", 200),
        description: text(f, "description", 2000),
        commissionId: text(f, "commissionId", 100) || null,
        startMonth: month(f, "startMonth"),
        endMonth: month(f, "endMonth"),
        expectedResult: text(f, "expectedResult", 500),
      },
      v.member.id,
    );
    await audit(v.member.id, activityId ? "plan.activite_modifiee" : "plan.activite", a.id, { planId, title: a.title, category: a.category, commissionId: a.commissionId });
    return activityId ? "Activité modifiée." : "Activité ajoutée.";
  });
}

export async function removeActivityAction(activityId: string): Promise<FormState> {
  return run(async () => {
    const v = await preparer();
    const a = await removeActivity(activityId);
    await audit(v.member.id, "plan.activite_retiree", activityId, { planId: a.planId, title: a.title });
    return "Activité retirée.";
  });
}

export async function adoptPlanAction(planId: string, _p: FormState, f: FormData): Promise<FormState> {
  const date = new Date(String(f.get("meetingDate") ?? ""));
  if (Number.isNaN(date.getTime())) return { ok: false, message: "Indiquez la date de la réunion du CA." };
  let year = 0;
  const r = await run(async () => {
    const v = await requireMember();
    if (!canAdoptPlan(v)) throw new PlanError("L'adoption du plan d'action revient au conseil d'administration.");
    const p = await adoptPlan(planId, date, v.member.id);
    year = p.year;
    await audit(v.member.id, "plan.adopte", p.id, { year: p.year, version: p.version, meetingDate: date });
    return `Plan d'action ${p.year} (version ${p.version}) adopté : il est maintenant verrouillé et visible des membres.`;
  });
  if (!r.ok) return r;
  redirect(`${PAGE}?annee=${year}&ok=${encodeURIComponent(r.message!)}`);
}
