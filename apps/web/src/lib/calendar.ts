import "server-only";
import { and, asc, db, eq, gte, inArray, lt, schema } from "@pride/db";
import { CALENDAR_KINDS, calendarEntryError, localDay, type CalendarKind } from "@pride/shared";
import { plansOf } from "./action-plan";
import { KIND_LABELS } from "./assemblies";

export class CalendarError extends Error {}

/** Un rendez-vous daté du calendrier, d'où qu'il vienne. `day` au format « 2026-03-14 », au fuseau de Madagascar. */
export type CalendarItem = {
  key: string;
  day: string;
  endDay: string | null;
  source: "AG" | "EVENEMENT" | "FORMATION" | "RENDEZ_VOUS";
  label: string;
  title: string;
  location: string | null;
  href: string | null;
  internal: boolean;
  /** Rendez-vous saisi dans le calendrier (il peut être retiré). */
  entryId: string | null;
  details: string | null;
};

/**
 * Calendrier d'une année : les activités du plan (adopté, ou brouillon pour les dirigeants qui le demandent)
 * et les rendez-vous datés : AG, événements et formations publiés, rendez-vous saisis par le bureau.
 * Les membres ne voient ni les AG en préparation ni les rendez-vous internes.
 */
export async function calendarOf(year: number, { leader, draft = false }: { leader: boolean; draft?: boolean }) {
  // Marge d'un jour de chaque côté : le jour exact est recalculé au fuseau de Madagascar.
  const from = new Date(Date.UTC(year - 1, 11, 31));
  const to = new Date(Date.UTC(year + 1, 0, 2));
  const inYear = (day: string) => day.startsWith(`${year}-`);
  const [plans, posts, assemblies, entries] = await Promise.all([
    plansOf(year),
    db.query.posts.findMany({ where: and(inArray(schema.posts.type, ["EVENEMENT", "FORMATION"]), gte(schema.posts.eventAt, from), lt(schema.posts.eventAt, to)) }),
    db.query.assemblies.findMany({
      where: and(gte(schema.assemblies.scheduledAt, from), lt(schema.assemblies.scheduledAt, to), leader ? undefined : inArray(schema.assemblies.status, ["CONVOQUEE", "EN_SEANCE", "CLOTUREE", "CARENCE"])),
    }),
    db.query.calendarEntries.findMany({
      where: and(gte(schema.calendarEntries.day, `${year}-01-01`), lt(schema.calendarEntries.day, `${year + 1}-01-01`), leader ? undefined : eq(schema.calendarEntries.visibility, "MEMBRES")),
      orderBy: asc(schema.calendarEntries.day),
    }),
  ]);

  const items: CalendarItem[] = [
    ...assemblies.map((a) => ({
      key: `ag-${a.id}`, day: localDay(a.scheduledAt), endDay: null, source: "AG" as const, label: KIND_LABELS[a.kind], title: a.title, location: a.location,
      href: leader ? `/dirigeants/ag/${a.id}` : `/membre/ag/${a.id}`, internal: a.status === "PREPARATION", entryId: null, details: null,
    })),
    ...posts.map((p) => ({
      key: `post-${p.id}`, day: localDay(p.eventAt!), endDay: null, source: p.type as "EVENEMENT" | "FORMATION", label: p.type === "FORMATION" ? "Formation" : "Événement", title: p.title, location: p.location,
      href: p.type === "FORMATION" ? "/membre/formations" : p.visibility === "PUBLIC" ? `/actualites/${p.slug}` : "/membre/actualites", internal: false, entryId: null, details: null,
    })),
    ...entries.map((e) => ({
      key: `rdv-${e.id}`, day: e.day, endDay: e.endDay, source: "RENDEZ_VOUS" as const, label: CALENDAR_KINDS[e.kind as CalendarKind] ?? e.kind, title: e.title, location: e.location,
      href: null, internal: e.visibility === "DIRIGEANTS", entryId: e.id, details: e.details,
    })),
  ]
    .filter((i) => inYear(i.day))
    .sort((a, b) => a.day.localeCompare(b.day) || a.title.localeCompare(b.title));

  const showDraft = leader && draft && !!plans.draft;
  const plan = showDraft ? plans.draft : plans.adopted;
  return { items, plan, showDraft, hasDraft: leader && !!plans.draft };
}

export type CalendarEntryInput = { kind: string; title: string; day: string; endDay: string | null; location: string; details: string; visibility: "MEMBRES" | "DIRIGEANTS" };

export async function addCalendarEntry(year: number, e: CalendarEntryInput, actorId: string) {
  if (!e.title) throw new CalendarError("L'intitulé est obligatoire.");
  if (!(e.kind in CALENDAR_KINDS)) throw new CalendarError("Type de rendez-vous inconnu.");
  if (e.visibility !== "MEMBRES" && e.visibility !== "DIRIGEANTS") throw new CalendarError("Visibilité inconnue.");
  const error = calendarEntryError(e.day, e.endDay && e.endDay !== e.day ? e.endDay : null, year);
  if (error) throw new CalendarError(error);
  const [row] = await db
    .insert(schema.calendarEntries)
    .values({ ...e, endDay: e.endDay && e.endDay !== e.day ? e.endDay : null, location: e.location || null, details: e.details || null, createdBy: actorId })
    .returning();
  return row!;
}

/** Un rendez-vous saisi se retire librement (ce n'est pas un document officiel) ; le retrait est tracé. */
export async function removeCalendarEntry(id: string) {
  const [row] = await db.delete(schema.calendarEntries).where(eq(schema.calendarEntries.id, id)).returning();
  if (!row) throw new CalendarError("Rendez-vous introuvable.");
  return row;
}
