import type { ProjectSheet } from "./schemas";
import { type Appraisal, type FollowUpStatus, MONTH_NAMES, BUDGET_CATEGORIES, type BudgetCategory, AIDE_SOLIDARITE, AG_CATEGORIES_VOTANTES, AG_DELAI_CONVOCATION_JOURS, PART_SECTION, TARIFS, type Majorite, type SolidariteConcerne, type MemberCategory } from "./constants";

/** Format « 10 000 Ar ». */
export function formatAriary(amount: number): string {
  const s = Math.round(amount).toString().replace(/\B(?=(\d{3})+(?!\d))/g, " ");
  return `${s} Ar`;
}

/** Période de cotisation au format « 2026-10 ». */
export function periodOf(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
}

/** Liste des périodes mensuelles de `from` à `to` inclus. */
export function periodsBetween(from: Date, to: Date): string[] {
  const out: string[] = [];
  const d = new Date(from.getFullYear(), from.getMonth(), 1);
  const end = new Date(to.getFullYear(), to.getMonth(), 1);
  while (d <= end) {
    out.push(periodOf(d));
    d.setMonth(d.getMonth() + 1);
  }
  return out;
}

const MOIS = MONTH_NAMES;

/** « 2026-10 » → « octobre 2026 ». */
export function periodLabel(period: string): string {
  const [y, m] = period.split("-");
  return `${MOIS[Number(m) - 1]} ${y}`;
}

export function monthlyFee(category: MemberCategory): number {
  return TARIFS[category].cotisationMensuelle;
}

export function entryFee(category: MemberCategory): number {
  return TARIFS[category].droitEntree;
}

/** Âge en années révolues. */
export function ageOn(birthDate: Date, on: Date = new Date()): number {
  let age = on.getFullYear() - birthDate.getFullYear();
  const m = on.getMonth() - birthDate.getMonth();
  if (m < 0 || (m === 0 && on.getDate() < birthDate.getDate())) age--;
  return age;
}

export function isMinor(birthDate: Date, on: Date = new Date()): boolean {
  return ageOn(birthDate, on) < 18;
}

/**
 * Agrément d'un nouveau membre (règlement intérieur, art. 1) :
 * majorité des membres du conseil d'administration présents.
 */
export function agrementAdopted(pour: number, presents: number): boolean {
  if (presents <= 0 || pour > presents) return false;
  return pour > presents / 2;
}

/** Exclusion (règlement intérieur, art. 2) : deux tiers des membres du CA présents. */
export function exclusionAdopted(pour: number, presents: number): boolean {
  if (presents <= 0 || pour > presents) return false;
  return pour * 3 >= presents * 2;
}

/** Quorum de l'AG (statuts, art. 18) : majorité absolue des membres ayant droit de vote. */
export function quorumAG(votants: number): number {
  return Math.floor(votants / 2) + 1;
}

/** Droit de vote à l'AG : membre actif (statut), de catégorie votante, majeur. */
export function canVoteAtAG(m: { status: string; category: MemberCategory; birthDate: Date | string | null }, on: Date = new Date()): boolean {
  if (m.status !== "ACTIF" || !AG_CATEGORIES_VOTANTES.includes(m.category)) return false;
  return !m.birthDate || !isMinor(new Date(m.birthDate), on);
}

/** L'AG peut délibérer : quorum atteint sur première convocation ; sans quorum sur deuxième convocation. */
export function agCanDeliberate(presentVoters: number, eligibleVoters: number, convocationNumber: number): boolean {
  return convocationNumber >= 2 || presentVoters >= quorumAG(eligibleVoters);
}

/** Jours pleins entre l'envoi de la convocation et la réunion ; « late » si moins que le délai des statuts. */
export function convocationDelay(sentAt: Date, meetingAt: Date): { days: number; late: boolean } {
  const day = (d: Date) => Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate());
  const days = Math.floor((day(meetingAt) - day(sentAt)) / 86_400_000);
  return { days, late: days < AG_DELAI_CONVOCATION_JOURS };
}

export type VoteResult = { pour: number; contre: number; abstention: number };

/** Le décompte est cohérent : nombres entiers positifs, pas plus de bulletins que de votants présents. */
export function voteValid(v: VoteResult, votants: number): boolean {
  const all = [v.pour, v.contre, v.abstention, votants];
  return all.every((n) => Number.isInteger(n) && n >= 0) && votants > 0 && v.pour + v.contre + v.abstention <= votants;
}

/** Adoption d'une résolution selon la majorité choisie (les majorités absolue et des 2/3 se calculent sur les votants présents). */
export function resolutionAdopted(majorite: Majorite, v: VoteResult, votants: number): boolean {
  if (!voteValid(v, votants)) return false;
  if (majorite === "SIMPLE") return v.pour > v.contre;
  if (majorite === "ABSOLUE") return v.pour > votants / 2;
  return v.pour * 3 >= votants * 2;
}

/** Répartition des cotisations d'une section régionale (règlement intérieur, art. 8 bis). */
export function sectionSplit(total: number): { section: number; association: number } {
  const section = Math.round(total * PART_SECTION);
  return { section, association: total - section };
}

/** Fin d'un mandat qui commence le `start` et dure `years` ans (CA : 5 ans ; bureau, commissions, sections : 1 an). */
export function mandateEnd(start: Date, years: number): Date {
  return new Date(Date.UTC(start.getUTCFullYear() + years, start.getUTCMonth(), start.getUTCDate()));
}

/** Un mandat est en cours le jour `on` s'il a commencé et que sa date de fin (incluse) n'est pas passée. */
export function mandateActive(m: { startsAt: Date | string; endsAt: Date | string | null }, on: Date = new Date()): boolean {
  const day = on.toISOString().slice(0, 10);
  const start = new Date(m.startsAt).toISOString().slice(0, 10);
  const end = m.endsAt ? new Date(m.endsAt).toISOString().slice(0, 10) : null;
  return start <= day && (end === null || end >= day);
}

/** Montant de l'aide de solidarité : 50 000 Ar pour le membre, 25 000 Ar pour sa famille proche. */
export function solidarityAmount(concerne: SolidariteConcerne): number {
  return concerne === "MEMBRE" ? AIDE_SOLIDARITE.membre : AIDE_SOLIDARITE.famille;
}

/** Numéro malgache sous une forme unique : « +261 34 12 345 67 » → « 0341234567 ». */
export function normalizePhone(phone: string): string {
  return phone.replace(/\s/g, "").replace(/^\+261/, "0");
}

/** Référence de transaction sous une forme unique, pour repérer un doublon : « ab 12-c » → « AB12-C ». */
export function normalizeReference(reference: string): string {
  return reference.replace(/\s/g, "").toUpperCase();
}

/** Jour en cours à Madagascar (« 2026-11-03 »), quel que soit le fuseau du serveur. */
export function localDay(now: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Indian/Antananarivo" }).format(now);
}

export function addDays(day: string, n: number): string {
  const d = new Date(`${day}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

/** Lundi de la semaine du jour donné. */
export function weekStart(day: string): string {
  return addDays(day, -((new Date(`${day}T00:00:00Z`).getUTCDay() + 6) % 7));
}

/** Jours d'affilée d'une habitude. Tant que la journée n'est pas finie, ne pas avoir encore coché ne casse pas la série. */
export function habitStreak(days: string[], today: string): number {
  const done = new Set(days);
  let d = done.has(today) ? today : addDays(today, -1);
  let n = 0;
  while (done.has(d)) {
    n++;
    d = addDays(d, -1);
  }
  return n;
}

/** Numéro de membre « PRIDE2026100001 » : année, mois d'entrée, puis rang d'arrivée dans le mois (le compteur repart chaque mois). */
export function memberNumber(date: Date, seq: number): string {
  return `PRIDE${memberCounterPeriod(date)}${String(seq).padStart(4, "0")}`;
}

/** Période du compteur des numéros de membre : « 202610 ». */
export const memberCounterPeriod = (date: Date) => `${date.getFullYear()}${String(date.getMonth() + 1).padStart(2, "0")}`;

export type AssistantIntent = "COTISATION" | "FORMATION" | "SOLIDARITE" | "AG" | "CARTE" | "RESPONSABLE" | "MERCI" | "INCONNU";

/** Assistant de la messagerie : sujet d'une question, par mots-clés (sans accents ni majuscules). */
export function assistantIntent(question: string): AssistantIntent {
  const s = question.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
  if (/responsable|humain|personne|bureau|tresor|secr|coordon|parler/.test(s)) return "RESPONSABLE";
  if (/cotis|payer|paie|recu|mvola|orange|airtel|retard/.test(s)) return "COTISATION";
  if (/format|atelier|cours|apprendre/.test(s)) return "FORMATION";
  if (/solidar|naissance|mariage|deces|malad|hospital|aide/.test(s)) return "SOLIDARITE";
  if (/\bag\b|assemblee|vote|quorum|convocation/.test(s)) return "AG";
  if (/carte|adherent|numero/.test(s)) return "CARTE";
  if (/merci/.test(s)) return "MERCI";
  return "INCONNU";
}

/**
 * Identifiant d'une vidéo YouTube à partir du lien collé (watch?v=, youtu.be/, shorts/, embed/), ou null.
 * Les vidéos ne sont pas hébergées par l'association : on ne garde que des liens YouTube.
 */
export function youtubeId(url: string): string | null {
  let u: URL;
  try {
    u = new URL(url.trim());
  } catch {
    return null;
  }
  if (u.protocol !== "https:" && u.protocol !== "http:") return null;
  const host = u.hostname.replace(/^(www\.|m\.)/, "");
  let id: string | null = null;
  if (host === "youtu.be") id = u.pathname.slice(1).split("/")[0] ?? null;
  else if (host === "youtube.com" || host === "youtube-nocookie.com") {
    id = u.pathname === "/watch" ? u.searchParams.get("v") : (u.pathname.match(/^\/(?:shorts|embed|live)\/([^/]+)/)?.[1] ?? null);
  }
  return id && /^[\w-]{11}$/.test(id) ? id : null;
}

/**
 * Bilan d'un mois de « Mon budget » : revenus, dépenses, reste (ce qui est épargné), dépenses par catégorie
 * (de la plus grosse à la plus petite, avec leur part), et l'objectif d'épargne du mois s'il y en a un.
 */
export function budgetSummary(entries: { category: string; amount: number }[], goal: number | null) {
  let income = 0;
  let expenses = 0;
  const byCat = new Map<string, number>();
  for (const e of entries) {
    const kind = BUDGET_CATEGORIES[e.category as BudgetCategory]?.kind;
    if (kind === "REVENU") income += e.amount;
    else if (kind === "DEPENSE") {
      expenses += e.amount;
      byCat.set(e.category, (byCat.get(e.category) ?? 0) + e.amount);
    }
  }
  const balance = income - expenses;
  const byCategory = [...byCat].map(([category, amount]) => ({ category, amount, share: amount / expenses })).sort((a, b) => b.amount - a.amount);
  const goalProgress = goal && goal > 0 ? Math.max(0, Math.min(1, balance / goal)) : null;
  return { income, expenses, balance, byCategory, goal: goal && goal > 0 ? goal : null, goalProgress, goalReached: goalProgress === null ? null : balance >= goal! };
}

/** Mois voisin d'un mois « AAAA-MM » (`delta` = -1 pour le précédent, +1 pour le suivant). */
export function shiftMonth(month: string, delta: number): string {
  const [y, m] = month.split("-").map(Number);
  const d = new Date(Date.UTC(y!, m! - 1 + delta, 1));
  return d.toISOString().slice(0, 7);
}

/**
 * Période d'une activité du plan d'action (mois de 1 à 12, dans l'année du plan).
 * Renvoie un message d'erreur, ou null si la période est valable. Les deux mois vides = période à préciser.
 */
export function planPeriodError(start: number | null, end: number | null): string | null {
  const ok = (m: number | null) => m === null || (Number.isInteger(m) && m >= 1 && m <= 12);
  if (!ok(start) || !ok(end)) return "Mois inconnu.";
  if (start === null && end !== null) return "Indiquez aussi le mois de début.";
  if (start !== null && end !== null && end < start) return "Le mois de fin est avant le mois de début.";
  return null;
}

/** « mars », « mars à juin », « à préciser » ; un mois de fin vide = le seul mois de début. */
export function planPeriodLabel(start: number | null, end: number | null): string {
  if (start === null) return "à préciser";
  if (end === null || end === start) return MOIS[start - 1]!;
  return `${MOIS[start - 1]} à ${MOIS[end - 1]}`;
}

/** Mois (1 à 12) couverts par une activité du plan ; vide si la période est à préciser. */
export function planMonths(start: number | null, end: number | null): number[] {
  if (start === null) return [];
  const last = end ?? start;
  return Array.from({ length: Math.max(last - start + 1, 1) }, (_, i) => start + i);
}

/**
 * Rendez-vous du calendrier : jours au format « 2026-03-14 ». Renvoie un message d'erreur, ou null.
 * Le premier jour doit tomber dans l'année du calendrier ; un rendez-vous sur plusieurs jours dure au plus 31 jours.
 */
export function calendarEntryError(day: string, endDay: string | null, year: number): string | null {
  const iso = /^\d{4}-\d{2}-\d{2}$/;
  if (!iso.test(day) || Number.isNaN(Date.parse(day))) return "Indiquez la date.";
  if (Number(day.slice(0, 4)) !== year) return `La date doit tomber en ${year}.`;
  if (endDay === null) return null;
  if (!iso.test(endDay) || Number.isNaN(Date.parse(endDay))) return "Date de fin inconnue.";
  if (endDay < day) return "La date de fin est avant la date de début.";
  if ((Date.parse(endDay) - Date.parse(day)) / 86_400_000 > 31) return "Un rendez-vous dure au plus 31 jours.";
  return null;
}

/** Période facultative d'une mission (jours « 2026-03-14 ») : la fin ne précède pas le début. Message d'erreur ou null. */
export function missionPeriodError(startsOn: string | null, endsOn: string | null): string | null {
  const iso = /^\d{4}-\d{2}-\d{2}$/;
  if ((startsOn && !iso.test(startsOn)) || (endsOn && !iso.test(endsOn))) return "Date inconnue.";
  if (startsOn && endsOn && endsOn < startsOn) return "La date de fin est avant la date de début.";
  return null;
}

/** Ce qui manque à une fiche de projet pour être soumise au bureau (libellés des rubriques), vide si elle est complète. */
export function projectSheetMissing(s: ProjectSheet): string[] {
  const missing: string[] = [];
  if (!s.context) missing.push("Contexte et justification");
  if (!s.objectives) missing.push("Objectifs");
  if (!s.audience) missing.push("Public visé");
  if (!s.startsOn) missing.push("Date de début");
  if (!s.steps.length) missing.push("Déroulement (au moins une étape)");
  if (!s.indicators) missing.push("Résultats attendus et indicateurs");
  return missing;
}

/** Totaux du devis d'une fiche de projet (ariary, arrondis ligne par ligne). */
export function projectSheetTotals(budget: ProjectSheet["budget"]) {
  const total = (d: "DEPENSE" | "RECETTE") => budget.filter((l) => l.direction === d).reduce((sum, l) => sum + Math.round(l.quantity * l.unitPrice), 0);
  const depenses = total("DEPENSE");
  const recettes = total("RECETTE");
  return { depenses, recettes, solde: recettes - depenses };
}

/**
 * Suivi d'une activité : cohérence de l'état, de l'avancement (0 à 100) et de la date de réalisation.
 * Une activité réalisée a une date et un avancement de 100 % ; une activité à venir n'a ni date ni avancement.
 */
export function followUpError(f: { status: FollowUpStatus; progress: number; doneOn: string | null; participants: number | null }): string | null {
  if (!Number.isInteger(f.progress) || f.progress < 0 || f.progress > 100) return "L'avancement va de 0 à 100 %.";
  if (f.participants !== null && (!Number.isInteger(f.participants) || f.participants < 0)) return "Le nombre de participants est un nombre entier.";
  if (f.doneOn !== null && !/^\d{4}-\d{2}-\d{2}$/.test(f.doneOn)) return "Date de réalisation inconnue.";
  if (f.status === "REALISEE" && !f.doneOn) return "Indiquez la date de réalisation.";
  if (f.status === "REALISEE" && f.progress !== 100) return "Une activité réalisée est avancée à 100 %.";
  if (f.status !== "REALISEE" && f.doneOn) return "La date de réalisation ne se donne que pour une activité réalisée.";
  return null;
}

/** L'appréciation du bureau ne se donne qu'une fois l'activité terminée (réalisée ou annulée). */
export const canAppraise = (status: FollowUpStatus) => status === "REALISEE" || status === "ANNULEE";

/**
 * Bilan d'un plan : activités par état, taux de réalisation (réalisées sur prévues, sans les annulées),
 * avancement moyen et appréciations. Une activité sans suivi compte « à venir », à 0 %.
 */
export function evaluationSummary(rows: { status: FollowUpStatus | null; progress: number | null; appraisal: Appraisal | null }[]) {
  const byStatus = { A_VENIR: 0, EN_COURS: 0, REALISEE: 0, REPORTEE: 0, ANNULEE: 0 } as Record<FollowUpStatus, number>;
  const byAppraisal = { ATTEINT: 0, PARTIEL: 0, NON_ATTEINT: 0 } as Record<Appraisal, number>;
  for (const r of rows) {
    byStatus[r.status ?? "A_VENIR"]++;
    if (r.appraisal) byAppraisal[r.appraisal]++;
  }
  const counted = rows.filter((r) => r.status !== "ANNULEE");
  const planned = counted.length;
  return {
    total: rows.length,
    byStatus,
    byAppraisal,
    /** Part des activités réalisées parmi celles qui restent prévues (0 à 1), null sans activité. */
    realisationRate: planned ? byStatus.REALISEE / planned : null,
    averageProgress: planned ? Math.round(counted.reduce((s, r) => s + (r.progress ?? 0), 0) / planned) : null,
  };
}
