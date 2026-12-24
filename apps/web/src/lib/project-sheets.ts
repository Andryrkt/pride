import "server-only";
import { and, db, eq, gte, inArray, isNull, lte, or, schema } from "@pride/db";
import { BUREAU_ROLES, projectSheetMissing, projectSheetSchema, projectSheetTotals, type ProjectSheet } from "@pride/shared";
import { plansOf } from "./action-plan";
import { budgetFollowUp } from "./budget";
import { env } from "./env";
import { sendMail } from "./mail";
import type { Viewer } from "./session";

export class SheetError extends Error {}

type V = NonNullable<Viewer> & { member: NonNullable<NonNullable<Viewer>["member"]> };

export const SHEET_STATUS = {
  BROUILLON: ["En préparation", "yellow"],
  SOUMISE: ["Soumise au bureau", "dark"],
  VALIDEE: ["Validée", "green"],
  A_REVOIR: ["À revoir", "red"],
} as const;

export const emptySheet = (expectedResult: string | null): ProjectSheet => projectSheetSchema.parse({ steps: [], budget: [], indicators: expectedResult ?? "" });

/** Contenu enregistré, relu avec le schéma (une fiche ancienne garde ses valeurs, les rubriques nouvelles prennent leur défaut). */
const contentOf = (raw: unknown, expectedResult: string | null) => {
  const parsed = projectSheetSchema.safeParse(raw);
  return parsed.success ? parsed.data : emptySheet(expectedResult);
};

async function load(activityId: string) {
  const activity = await db.query.actionPlanActivities.findFirst({
    where: eq(schema.actionPlanActivities.id, activityId),
    with: { plan: true, commission: true, objective: true, sheet: true, missions: { with: { member: true } } },
  });
  if (!activity) throw new SheetError("Activité introuvable.");
  return activity;
}

/** L'activité, sa fiche et ce que le visiteur peut en faire. */
export async function sheetAccess(v: V, activityId: string) {
  const activity = await load(activityId);
  const mine = activity.missions.find((m) => m.memberId === v.member.id);
  const responsable = activity.missions.find((m) => m.role === "RESPONSABLE") ?? null;
  const status = activity.sheet?.status ?? null;
  const editable = activity.plan.status === "ADOPTE" && (status === null || status === "BROUILLON" || status === "A_REVOIR");
  const isResponsable = mine?.role === "RESPONSABLE";
  return {
    activity,
    sheet: activity.sheet ? { ...activity.sheet, content: contentOf(activity.sheet.content, activity.expectedResult) } : null,
    responsable,
    canView: v.isDirigeant || !!mine || (!!activity.commissionId && v.commissionIds.includes(activity.commissionId)),
    canEdit: editable && (!!mine || v.isBureau),
    canSubmit: editable && !!activity.sheet && (isResponsable || v.isBureau),
    // Le bureau valide, mais pas la fiche dont on est soi-même responsable.
    canDecide: status === "SOUMISE" && v.isBureau && responsable?.memberId !== v.member.id,
    canReopen: status === "VALIDEE" && activity.plan.status === "ADOPTE" && (isResponsable || v.isBureau),
  };
}

async function guard(v: V, activityId: string, can: (a: Awaited<ReturnType<typeof sheetAccess>>) => boolean, message: string) {
  const a = await sheetAccess(v, activityId);
  if (!can(a)) throw new SheetError(message);
  return a;
}

export async function saveSheet(v: V, activityId: string, content: ProjectSheet) {
  const a = await guard(v, activityId, (x) => x.canEdit, "Vous ne pouvez pas modifier cette fiche (soumise, validée, ou réservée au responsable de l'activité et au bureau).");
  const [row] = await db
    .insert(schema.projectSheets)
    .values({ activityId, content, updatedBy: v.member.id })
    .onConflictDoUpdate({ target: schema.projectSheets.activityId, set: { content, updatedBy: v.member.id, updatedAt: new Date() } })
    .returning();
  return { sheet: row!, activity: a.activity };
}

/** E-mails des membres du bureau exécutif en fonction. */
async function bureauEmails() {
  const today = new Date();
  const mandates = await db.query.mandates.findMany({
    where: and(inArray(schema.mandates.role, BUREAU_ROLES), lte(schema.mandates.startsAt, today), or(isNull(schema.mandates.endsAt), gte(schema.mandates.endsAt, today))),
    with: { member: true },
  });
  return [...new Set(mandates.map((m) => m.member.email).filter((e): e is string => !!e))];
}

const mail = (to: string[], subject: string, lines: string[]) => {
  if (!to.length) return;
  sendMail({ to: to.join(", "), subject, text: [...lines, "", "PRIDe"].join("\n") }).catch((e) => console.error("E-mail de fiche de projet non envoyé :", subject, e));
};

export async function submitSheet(v: V, activityId: string) {
  const a = await guard(v, activityId, (x) => x.canSubmit, "Seul le responsable de l'activité (ou le bureau) soumet la fiche, une fois enregistrée.");
  const missing = projectSheetMissing(a.sheet!.content);
  if (missing.length) throw new SheetError(`Fiche incomplète : ${missing.join(", ")}.`);
  await db.update(schema.projectSheets).set({ status: "SOUMISE", submittedBy: v.member.id, submittedAt: new Date(), decisionNote: null }).where(eq(schema.projectSheets.activityId, activityId));
  mail(await bureauEmails(), `PRIDe : fiche de projet à valider, ${a.activity.title}`, [
    `La fiche de projet de l'activité « ${a.activity.title} » (plan d'action ${a.activity.plan.year}) est soumise au bureau exécutif par ${v.member.firstNames} ${v.member.lastName}.`,
    "",
    `La lire et la valider : ${env.appUrl}/dirigeants/fiches/${activityId}`,
  ]);
  return a;
}

export async function decideSheet(v: V, activityId: string, decision: "VALIDEE" | "A_REVOIR", note: string) {
  const a = await guard(v, activityId, (x) => x.canDecide, "La validation revient au bureau exécutif, pour une fiche soumise dont vous n'êtes pas le responsable.");
  if (decision === "A_REVOIR" && !note) throw new SheetError("Expliquez ce qu'il faut revoir.");
  await db.update(schema.projectSheets).set({ status: decision, decidedBy: v.member.id, decidedAt: new Date(), decisionNote: note || null }).where(eq(schema.projectSheets.activityId, activityId));
  const to = [a.responsable?.member.email, ...a.activity.missions.filter((m) => m.memberId === a.sheet!.submittedBy).map((m) => m.member.email)].filter((e): e is string => !!e);
  mail([...new Set(to)], `PRIDe : fiche de projet ${decision === "VALIDEE" ? "validée" : "à revoir"}, ${a.activity.title}`, [
    decision === "VALIDEE" ? `Le bureau exécutif a validé la fiche de projet de l'activité « ${a.activity.title} ». Vous pouvez lancer l'activité.` : `Le bureau exécutif demande de revoir la fiche de projet de l'activité « ${a.activity.title} ».`,
    ...(note ? ["", `Commentaire : ${note}`] : []),
    "",
    `La fiche : ${env.appUrl}/membre/fiches/${activityId}`,
  ]);
  return a;
}

/** Une fiche validée repasse en préparation pour être modifiée ; elle devra être validée de nouveau. */
export async function reopenSheet(v: V, activityId: string) {
  const a = await guard(v, activityId, (x) => x.canReopen, "Seul le responsable de l'activité ou le bureau rouvre une fiche validée.");
  await db.update(schema.projectSheets).set({ status: "BROUILLON" }).where(eq(schema.projectSheets.activityId, activityId));
  return a;
}

/** Activités du plan adopté d'une année avec l'état de leur fiche et leur responsable. */
export async function sheetsOverview(year: number) {
  const { adopted } = await plansOf(year);
  if (!adopted) return { plan: null, rows: [] };
  const ids = adopted.activities.map((a) => a.id);
  const [sheets, missions] = ids.length
    ? await Promise.all([
        db.query.projectSheets.findMany({ where: inArray(schema.projectSheets.activityId, ids) }),
        db.query.missions.findMany({ where: and(inArray(schema.missions.activityId, ids), eq(schema.missions.role, "RESPONSABLE")), with: { member: true } }),
      ])
    : [[], []];
  return {
    plan: adopted,
    rows: adopted.activities.map((a) => ({ activity: a, sheet: sheets.find((s) => s.activityId === a.id) ?? null, responsable: missions.find((m) => m.activityId === a.id)?.member ?? null })),
  };
}

/** Activités du plan en vigueur où le membre a une mission (responsable ou appui), ou de la commission qu'il dirige. */
export async function mySheets(v: V) {
  const missions = await db.query.missions.findMany({ where: eq(schema.missions.memberId, v.member.id), with: { activity: { with: { plan: true, sheet: true, commission: true } } } });
  const fromMissions = missions.filter((m) => m.activity?.plan.status === "ADOPTE").map((m) => ({ activity: m.activity!, role: m.role as "RESPONSABLE" | "APPUI" | "COMMISSION" }));
  const led = v.commissionIds.length
    ? await db.query.actionPlanActivities.findMany({ where: inArray(schema.actionPlanActivities.commissionId, v.commissionIds), with: { plan: true, sheet: true, commission: true } })
    : [];
  const seen = new Set(fromMissions.map((m) => m.activity.id));
  const fromCommission = led.filter((a) => a.plan.status === "ADOPTE" && !seen.has(a.id)).map((a) => ({ activity: a, role: "COMMISSION" as const }));
  return [...fromMissions, ...fromCommission].sort((a, b) => b.activity.plan.year - a.activity.plan.year || (a.activity.startMonth ?? 13) - (b.activity.startMonth ?? 13));
}

/** Budget adopté de la commission (ou général) pour comparer avec le devis : dépenses prévues et reste. */
export async function commissionBudget(year: number, commissionId: string | null) {
  const { adopted, lines } = await budgetFollowUp(year);
  if (!adopted) return null;
  const mine = lines.filter((l) => l.direction === "DEPENSE" && l.commissionId === commissionId);
  return { prevu: mine.reduce((s, l) => s + l.prevu, 0), reste: mine.reduce((s, l) => s + l.reste, 0) };
}

export { projectSheetTotals };
