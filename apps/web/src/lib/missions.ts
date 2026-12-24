import "server-only";
import { and, asc, db, eq, inArray, schema } from "@pride/db";
import { mandateActive, missionPeriodError, planPeriodLabel } from "@pride/shared";
import { plansOf } from "./action-plan";
import { listCommissions } from "./commissions";
import { env } from "./env";
import { sendMail } from "./mail";

export class MissionError extends Error {}

/** Qui attribue : le bureau exécutif (tout), ou un responsable de commission (les commissions dont il a la charge). */
export type Assigner = { memberId: string; isBureau: boolean; commissionIds: string[] };

const fullName = (m: { lastName: string; firstNames: string }) => `${m.firstNames} ${m.lastName}`;

/**
 * Membres à qui l'on peut confier une mission : membres actifs (pas la fiche technique) ;
 * pour un responsable de commission, son équipe et lui-même.
 */
export async function assignableMembers(by: Assigner, commissionId: string | null) {
  const actifs = await db.query.members.findMany({
    where: and(eq(schema.members.status, "ACTIF"), eq(schema.members.technical, false)),
    orderBy: [asc(schema.members.lastName), asc(schema.members.firstNames)],
  });
  if (by.isBureau) return actifs;
  if (!commissionId || !by.commissionIds.includes(commissionId)) return [];
  const team = new Set((await db.query.commissionMemberships.findMany({ where: eq(schema.commissionMemberships.commissionId, commissionId) })).map((m) => m.memberId));
  team.add(by.memberId);
  return actifs.filter((m) => team.has(m.id));
}

async function checkAssignee(by: Assigner, commissionId: string | null, memberId: string) {
  if (!by.isBureau && !(commissionId && by.commissionIds.includes(commissionId))) throw new MissionError(commissionId ? "Vous n'êtes pas responsable de cette commission." : "Les missions du bureau exécutif sont attribuées par le bureau.");
  const allowed = await assignableMembers(by, commissionId);
  const member = allowed.find((m) => m.id === memberId);
  if (!member) throw new MissionError(by.isBureau ? "Choisissez un membre actif." : "Choisissez un membre de l'équipe de la commission.");
  return member;
}

/** Prévient le membre par e-mail (un échec n'annule pas l'attribution). */
function notify(member: { email: string | null; firstNames: string }, what: string, details: string[]) {
  if (!member.email) return;
  const text = [`Bonjour ${member.firstNames},`, "", what, "", ...details.filter(Boolean), "", `Vos missions : ${env.appUrl}/membre/organisation`, "", "PRIDe"].join("\n");
  sendMail({ to: member.email, subject: "PRIDe : une mission vous est confiée", text }).catch((e) => console.error("E-mail de mission non envoyé :", e));
}

/** Activités du plan adopté d'une année, avec leurs missions ; puis les missions libres de l'année. */
export async function missionsOf(year: number) {
  const { adopted } = await plansOf(year);
  const activityIds = adopted?.activities.map((a) => a.id) ?? [];
  const [onActivities, free] = await Promise.all([
    activityIds.length ? db.query.missions.findMany({ where: inArray(schema.missions.activityId, activityIds), with: { member: true }, orderBy: asc(schema.missions.createdAt) }) : [],
    db.query.missions.findMany({ where: and(eq(schema.missions.year, year), eq(schema.missions.role, "RESPONSABLE")), with: { member: true, commission: true }, orderBy: [asc(schema.missions.startsOn), asc(schema.missions.createdAt)] }),
  ]);
  const activities = (adopted?.activities ?? []).map((a) => {
    const ms = onActivities.filter((m) => m.activityId === a.id);
    return { ...a, responsable: ms.find((m) => m.role === "RESPONSABLE") ?? null, appui: ms.filter((m) => m.role === "APPUI") };
  });
  return { plan: adopted, activities, free: free.filter((m) => !m.activityId) };
}

/** Responsable ou appui d'une activité du plan adopté. Un nouveau responsable remplace le précédent. */
export async function assignActivity(activityId: string, memberId: string, role: "RESPONSABLE" | "APPUI", by: Assigner) {
  const activity = await db.query.actionPlanActivities.findFirst({ where: eq(schema.actionPlanActivities.id, activityId), with: { plan: true } });
  if (!activity) throw new MissionError("Activité introuvable.");
  if (activity.plan.status !== "ADOPTE") throw new MissionError("Les missions se confient sur le plan d'action en vigueur (adopté par le CA).");
  const member = await checkAssignee(by, activity.commissionId, memberId);
  const existing = await db.query.missions.findMany({ where: eq(schema.missions.activityId, activityId) });
  const current = existing.find((m) => m.memberId === memberId);
  if (current?.role === role) throw new MissionError(`${fullName(member)} est déjà ${role === "RESPONSABLE" ? "responsable" : "en appui"} de cette activité.`);
  const row = await db.transaction(async (tx) => {
    if (current) await tx.delete(schema.missions).where(eq(schema.missions.id, current.id));
    const previous = role === "RESPONSABLE" ? existing.find((m) => m.role === "RESPONSABLE" && m.memberId !== memberId) : undefined;
    if (previous) await tx.delete(schema.missions).where(eq(schema.missions.id, previous.id));
    const [m] = await tx.insert(schema.missions).values({ year: activity.plan.year, memberId, role, activityId, createdBy: by.memberId }).returning();
    return { mission: m!, replaced: previous?.memberId ?? null };
  });
  notify(member, `Vous êtes ${role === "RESPONSABLE" ? "responsable" : "en appui"} de l'activité « ${activity.title} » du plan d'action ${activity.plan.year}.`, [
    `Période : ${planPeriodLabel(activity.startMonth, activity.endMonth)}`,
    activity.expectedResult ? `Résultat attendu : ${activity.expectedResult}` : "",
  ]);
  return { ...row, member };
}

export type FreeMissionInput = { memberId: string; title: string; description: string; commissionId: string | null; startsOn: string | null; endsOn: string | null };

/** Mission libre, hors plan d'action (ex. « Animer la page Facebook »). */
export async function addFreeMission(year: number, f: FreeMissionInput, by: Assigner) {
  if (!f.title) throw new MissionError("L'intitulé de la mission est obligatoire.");
  const periodError = missionPeriodError(f.startsOn, f.endsOn);
  if (periodError) throw new MissionError(periodError);
  const member = await checkAssignee(by, f.commissionId, f.memberId);
  const [row] = await db.insert(schema.missions).values({ year, role: "RESPONSABLE", ...f, description: f.description || null, createdBy: by.memberId }).returning();
  notify(member, `La mission « ${f.title} » vous est confiée.`, [f.description, f.startsOn || f.endsOn ? `Période : ${f.startsOn ?? "…"} → ${f.endsOn ?? "…"}` : ""]);
  return { mission: row!, member };
}

/** Retire une mission (le membre n'en a plus la charge) ; même règle que l'attribution. */
export async function removeMission(id: string, by: Assigner) {
  const m = await db.query.missions.findFirst({ where: eq(schema.missions.id, id), with: { activity: true } });
  if (!m) throw new MissionError("Mission introuvable.");
  const commissionId = m.activity ? m.activity.commissionId : m.commissionId;
  if (!by.isBureau && !(commissionId && by.commissionIds.includes(commissionId))) throw new MissionError("Vous ne pouvez pas retirer cette mission.");
  await db.delete(schema.missions).where(eq(schema.missions.id, id));
  return m;
}

/** Missions d'un membre, les plus récentes d'abord, avec l'activité et son plan. */
export async function myMissions(memberId: string) {
  return db.query.missions.findMany({
    where: eq(schema.missions.memberId, memberId),
    with: { commission: true, activity: { with: { plan: true, commission: true } } },
    orderBy: [asc(schema.missions.year), asc(schema.missions.createdAt)],
  });
}

/** Organigramme : CA et bureau en fonction, puis chaque commission avec son responsable, son équipe et ses activités du plan. */
export async function orgChart(year: number) {
  const [mandates, commissions, { adopted }] = await Promise.all([
    db.query.mandates.findMany({ where: inArray(schema.mandates.role, ["PRESIDENT", "VICE_PRESIDENT", "CONSEILLER", "COORDONNATEUR", "SECRETAIRE_GENERALE", "TRESORIER"]), with: { member: true }, orderBy: asc(schema.mandates.startsAt) }),
    listCommissions(),
    plansOf(year),
  ]);
  const active = mandates.filter((m) => mandateActive(m));
  return {
    ca: active.filter((m) => ["PRESIDENT", "VICE_PRESIDENT", "CONSEILLER"].includes(m.role)),
    bureau: active.filter((m) => ["COORDONNATEUR", "SECRETAIRE_GENERALE", "TRESORIER"].includes(m.role)),
    commissions: commissions.map((c) => ({
      id: c.id, slug: c.slug, name: c.name, description: c.description, responsable: c.responsable?.member ?? null,
      team: c.memberships.map((m) => m.member).filter((m) => m.status === "ACTIF").sort((a, b) => a.lastName.localeCompare(b.lastName, "fr")),
      activities: (adopted?.activities ?? []).filter((a) => a.commissionId === c.id).length,
    })),
    bureauActivities: (adopted?.activities ?? []).filter((a) => !a.commissionId).length,
    plan: adopted,
  };
}
