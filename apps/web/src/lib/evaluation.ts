import "server-only";
import { and, db, eq, inArray, schema } from "@pride/db";
import { APPRAISALS, canAppraise, evaluationSummary, FOLLOW_UP_STATUS, followUpError, planPeriodLabel, projectSheetSchema, projectSheetTotals, type Appraisal, type FollowUpStatus } from "@pride/shared";
import { plansOf } from "./action-plan";
import type { Viewer } from "./session";

export class FollowUpError extends Error {}

type V = NonNullable<Viewer> & { member: NonNullable<NonNullable<Viewer>["member"]> };

export const STATUS_TONE: Record<FollowUpStatus, "gray" | "yellow" | "green" | "red" | "dark"> = { A_VENIR: "gray", EN_COURS: "yellow", REALISEE: "green", REPORTEE: "dark", ANNULEE: "red" };
export const APPRAISAL_TONE: Record<Appraisal, "green" | "yellow" | "red"> = { ATTEINT: "green", PARTIEL: "yellow", NON_ATTEINT: "red" };

/** Prévu par la fiche de projet (s'il y en a une) : bénéficiaires et dépenses du devis. */
function planned(sheet: { content: unknown } | null) {
  const parsed = sheet ? projectSheetSchema.safeParse(sheet.content) : null;
  if (!parsed?.success) return { beneficiaries: null, devis: null };
  return { beneficiaries: parsed.data.beneficiaries, devis: projectSheetTotals(parsed.data.budget).depenses || null };
}

/** Dépenses imputées à des activités : payées (réalisé) et en cours (engagé). Les pièces rejetées ne comptent pas. */
async function spending(activityIds: string[]) {
  if (!activityIds.length) return new Map<string, { paid: number; committed: number }>();
  const rows = await db.query.expenses.findMany({ where: and(inArray(schema.expenses.activityId, activityIds), inArray(schema.expenses.status, ["A_SIGNER", "A_VISER", "A_PAYER", "PAYEE"])) });
  const out = new Map<string, { paid: number; committed: number }>();
  for (const e of rows) {
    const x = out.get(e.activityId!) ?? { paid: 0, committed: 0 };
    if (e.status === "PAYEE") x.paid += e.amount;
    else x.committed += e.amount;
    out.set(e.activityId!, x);
  }
  return out;
}

/** Tableau de suivi d'une année : chaque activité du plan adopté avec son suivi, le prévu (fiche) et le réalisé (dépenses), puis le bilan. */
export async function evaluationBoard(year: number) {
  const { adopted } = await plansOf(year);
  if (!adopted) return { plan: null, rows: [], summary: evaluationSummary([]), money: { devis: 0, paid: 0, committed: 0 } };
  const ids = adopted.activities.map((a) => a.id);
  const [followUps, sheets, leads, money] = await Promise.all([
    ids.length ? db.query.activityFollowUps.findMany({ where: inArray(schema.activityFollowUps.activityId, ids) }) : [],
    ids.length ? db.query.projectSheets.findMany({ where: inArray(schema.projectSheets.activityId, ids) }) : [],
    ids.length ? db.query.missions.findMany({ where: and(inArray(schema.missions.activityId, ids), eq(schema.missions.role, "RESPONSABLE")), with: { member: true } }) : [],
    spending(ids),
  ]);
  const rows = adopted.activities.map((a) => {
    const followUp = followUps.find((f) => f.activityId === a.id) ?? null;
    const sheet = sheets.find((s) => s.activityId === a.id) ?? null;
    return {
      activity: a,
      objective: adopted.objectives.find((o) => o.id === a.objectiveId)!,
      followUp,
      sheetStatus: sheet?.status ?? null,
      planned: planned(sheet),
      spent: money.get(a.id) ?? { paid: 0, committed: 0 },
      responsable: leads.find((m) => m.activityId === a.id)?.member ?? null,
    };
  });
  const summary = evaluationSummary(rows.map((r) => ({ status: r.followUp?.status ?? null, progress: r.followUp?.progress ?? null, appraisal: r.followUp?.appraisal ?? null })));
  const total = (f: (r: (typeof rows)[number]) => number) => rows.reduce((s, r) => s + f(r), 0);
  return { plan: adopted, rows, summary, money: { devis: total((r) => r.planned.devis ?? 0), paid: total((r) => r.spent.paid), committed: total((r) => r.spent.committed) } };
}

/** L'activité, son suivi et ce que le visiteur peut en faire. */
export async function followUpAccess(v: V, activityId: string) {
  const activity = await db.query.actionPlanActivities.findFirst({
    where: eq(schema.actionPlanActivities.id, activityId),
    with: { plan: true, commission: true, objective: true, followUp: true, sheet: true, missions: { with: { member: true } } },
  });
  if (!activity) throw new FollowUpError("Activité introuvable.");
  const mine = activity.missions.find((m) => m.memberId === v.member.id);
  const responsable = activity.missions.find((m) => m.role === "RESPONSABLE") ?? null;
  const live = activity.plan.status === "ADOPTE";
  const status = activity.followUp?.status ?? "A_VENIR";
  return {
    activity,
    followUp: activity.followUp,
    responsable,
    planned: planned(activity.sheet),
    spent: (await spending([activity.id])).get(activity.id) ?? { paid: 0, committed: 0 },
    canView: v.isDirigeant || !!mine || (!!activity.commissionId && v.commissionIds.includes(activity.commissionId)),
    canEdit: live && (!!mine || v.isBureau),
    // Le bureau apprécie une activité terminée, sauf celle dont il est lui-même responsable.
    canAppraise: live && v.isBureau && canAppraise(status) && responsable?.memberId !== v.member.id,
  };
}

export type FollowUpInput = { status: FollowUpStatus; progress: number; doneOn: string | null; participants: number | null; results: string; difficulties: string; lessons: string };

export async function saveFollowUp(v: V, activityId: string, f: FollowUpInput) {
  const a = await followUpAccess(v, activityId);
  if (!a.canEdit) throw new FollowUpError("Le suivi d'une activité est tenu par son responsable, les membres en appui et le bureau exécutif.");
  if (!(f.status in FOLLOW_UP_STATUS)) throw new FollowUpError("État inconnu.");
  const progress = f.status === "REALISEE" ? 100 : f.status === "A_VENIR" ? 0 : f.progress;
  const error = followUpError({ ...f, progress });
  if (error) throw new FollowUpError(error);
  // Une activité qui n'est plus terminée perd l'appréciation du bureau.
  const keepAppraisal = canAppraise(f.status);
  const values = { status: f.status, progress, doneOn: f.doneOn, participants: f.participants, results: f.results || null, difficulties: f.difficulties || null, lessons: f.lessons || null, updatedBy: v.member.id, updatedAt: new Date(), ...(keepAppraisal ? {} : { appraisal: null, appraisalNote: null, appraisedBy: null, appraisedAt: null }) };
  const [row] = await db.insert(schema.activityFollowUps).values({ activityId, ...values }).onConflictDoUpdate({ target: schema.activityFollowUps.activityId, set: values }).returning();
  return { row: row!, clearedAppraisal: !keepAppraisal && !!a.followUp?.appraisal };
}

export async function appraiseActivity(v: V, activityId: string, appraisal: Appraisal, note: string) {
  const a = await followUpAccess(v, activityId);
  if (!a.canAppraise) throw new FollowUpError("L'appréciation revient au bureau exécutif, une fois l'activité réalisée ou annulée, et pas pour une activité dont on est responsable.");
  if (!(appraisal in APPRAISALS)) throw new FollowUpError("Appréciation inconnue.");
  if (appraisal !== "ATTEINT" && !note) throw new FollowUpError("Expliquez en quelques mots pourquoi l'objectif n'est pas atteint entièrement.");
  const [row] = await db.update(schema.activityFollowUps).set({ appraisal, appraisalNote: note || null, appraisedBy: v.member.id, appraisedAt: new Date() }).where(eq(schema.activityFollowUps.activityId, activityId)).returning();
  return row!;
}

/** Tableau de suivi en CSV (séparateur « ; », BOM pour Excel), pour le rapport d'activité de l'AG. */
export async function evaluationCsv(year: number) {
  const { plan, rows, summary } = await evaluationBoard(year);
  const cell = (v: string | number | null) => `"${String(v ?? "").replaceAll('"', '""')}"`;
  const out = [
    [`Suivi et évaluation du plan d'action ${year}${plan ? ` · version ${plan.version}` : " · aucun plan adopté"}${summary.realisationRate !== null ? ` · taux de réalisation ${Math.round(summary.realisationRate * 100)} %` : ""}`].map(cell).join(";"),
    ["Objectif", "Activité", "Porté par", "Responsable", "Période prévue", "État", "Avancement (%)", "Réalisée le", "Bénéficiaires prévus", "Participants", "Devis (Ar)", "Dépensé (Ar)", "Engagé (Ar)", "Résultat attendu", "Résultats obtenus", "Appréciation", "Commentaire du bureau"].map(cell).join(";"),
  ];
  for (const r of rows) {
    const f = r.followUp;
    out.push([
      r.objective.title, r.activity.title, r.activity.commission ? `Commission ${r.activity.commission.name}` : "Bureau exécutif", r.responsable ? `${r.responsable.firstNames} ${r.responsable.lastName}` : "",
      planPeriodLabel(r.activity.startMonth, r.activity.endMonth), FOLLOW_UP_STATUS[f?.status ?? "A_VENIR"], f?.progress ?? 0, f?.doneOn ?? "", r.planned.beneficiaries, f?.participants ?? null,
      r.planned.devis, r.spent.paid, r.spent.committed, r.activity.expectedResult ?? "", f?.results ?? "", f?.appraisal ? APPRAISALS[f.appraisal] : "", f?.appraisalNote ?? "",
    ].map(cell).join(";"));
  }
  return "\uFEFF" + out.join("\r\n");
}
