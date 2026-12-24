import Link from "next/link";
import { CALENDAR_KINDS, MONTH_NAMES, PLAN_CATEGORIES, planMonths, planPeriodLabel, type CalendarKind, type PlanCategory } from "@pride/shared";
import { addCalendarEntryAction, removeCalendarEntryAction } from "@/app/dirigeants/calendrier/actions";
import { ActionForm } from "@/components/ui/action-form";
import { Badge, Card } from "@/components/ui/card";
import { Input, RequiredLegend, Select, Textarea } from "@/components/ui/field";
import { SubmitButton } from "@/components/ui/submit-button";
import type { Plan } from "@/lib/action-plan";
import type { CalendarItem } from "@/lib/calendar";

const SHORT = ["janv.", "févr.", "mars", "avr.", "mai", "juin", "juil.", "août", "sept.", "oct.", "nov.", "déc."];
const TONE = { AG: "dark", EVENEMENT: "green", FORMATION: "green", RENDEZ_VOUS: "yellow" } as const;
const dayFmt = new Intl.DateTimeFormat("fr-FR", { weekday: "short", day: "numeric", month: "long", timeZone: "UTC" });
const dayLabel = (d: string) => dayFmt.format(new Date(`${d}T00:00:00Z`));

/** Mois en cours (1 à 12) si l'année affichée est l'année en cours, au fuseau de Madagascar. */
const currentMonth = (year: number, today: string) => (today.startsWith(`${year}-`) ? Number(today.slice(5, 7)) : null);

/** Grille annuelle : une ligne par activité du plan, regroupées par catégorie, une colonne par mois. */
export function PlanGrid({ plan, year, today }: { plan: Pick<Plan, "activities">; year: number; today: string }) {
  const now = currentMonth(year, today);
  const dated = plan.activities.filter((a) => a.startMonth !== null);
  const undated = plan.activities.filter((a) => a.startMonth === null);
  const categories = (Object.keys(PLAN_CATEGORIES) as PlanCategory[]).filter((c) => dated.some((a) => a.category === c));
  const others = dated.filter((a) => !(a.category in PLAN_CATEGORIES));
  const groups = [...categories.map((c) => [PLAN_CATEGORIES[c], dated.filter((a) => a.category === c)] as const), ...(others.length ? [["Autres", others] as const] : [])];
  return (
    <>
      <Card className="overflow-x-auto p-0">
        <table className="w-full min-w-225 table-fixed border-collapse text-left text-[14px]">
          <caption className="sr-only">Activités du plan d'action {year}, mois par mois</caption>
          <thead className="bg-paper text-xs tracking-wider text-muted uppercase">
            <tr>
              <th scope="col" className="w-72 px-4 py-3">Activité</th>
              {SHORT.map((m, i) => <th key={m} scope="col" className={`py-3 text-center ${now === i + 1 ? "text-brand-800" : ""}`}>{m}</th>)}
            </tr>
          </thead>
          {groups.length === 0 && <tbody><tr><td colSpan={13} className="px-4 py-6 text-muted">Aucune activité datée.</td></tr></tbody>}
          {groups.map(([label, rows]) => (
            <tbody key={label}>
              <tr className="border-t border-line bg-paper/60"><th colSpan={13} scope="colgroup" className="px-4 py-2 font-bold">{label}</th></tr>
              {rows.map((a) => {
                const months = planMonths(a.startMonth, a.endMonth);
                return (
                  <tr key={a.id} className="border-t border-line">
                    <th scope="row" className="px-4 py-2 font-normal">
                      <span className="font-semibold">{a.title}</span>
                      <br /><span className="text-[13px] text-muted">{a.commission ? `Commission ${a.commission.name}` : "Bureau exécutif"} · {planPeriodLabel(a.startMonth, a.endMonth)}</span>
                    </th>
                    {MONTH_NAMES.map((m, i) => (
                      <td key={m} className={`px-0.5 py-2 ${now === i + 1 ? "bg-brand-50/60" : ""}`}>
                        {months.includes(i + 1) && <span className="block h-4 rounded bg-brand-600" title={`${a.title} : ${m}`} />}
                      </td>
                    ))}
                  </tr>
                );
              })}
            </tbody>
          ))}
        </table>
      </Card>
      {undated.length > 0 && (
        <p className="text-sm text-muted">Période à préciser : {undated.map((a) => a.title).join(", ")}.</p>
      )}
    </>
  );
}

/** Mois par mois : les rendez-vous datés et les activités du plan en cours ce mois-là. */
export function MonthList({ items, plan, year, today, canRemove }: { items: CalendarItem[]; plan: Pick<Plan, "activities"> | undefined; year: number; today: string; canRemove: boolean }) {
  const now = currentMonth(year, today);
  return (
    <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
      {MONTH_NAMES.map((m, i) => {
        const month = i + 1;
        const dated = items.filter((it) => Number(it.day.slice(5, 7)) === month);
        const running = (plan?.activities ?? []).filter((a) => planMonths(a.startMonth, a.endMonth).includes(month));
        return (
          <Card key={m} id={`mois-${month}`} className={`flex flex-col gap-2 ${now === month ? "ring-2 ring-brand-600" : ""}`}>
            <h3 className="text-lg font-bold capitalize">{m} {year}{now === month && <span className="ml-2 text-sm font-semibold text-brand-700 normal-case">(ce mois-ci)</span>}</h3>
            {dated.length === 0 && running.length === 0 && <p className="text-sm text-muted">Rien de prévu.</p>}
            {dated.length > 0 && (
              <ul className="flex flex-col gap-2">
                {dated.map((it) => (
                  <li key={it.key} className="flex flex-col gap-0.5">
                    <span className="text-sm font-semibold">{dayLabel(it.day)}{it.endDay ? ` au ${dayLabel(it.endDay)}` : ""}</span>
                    <span>
                      {it.href ? <Link href={it.href} className="font-semibold text-brand-700 hover:underline">{it.title}</Link> : <span className="font-semibold">{it.title}</span>}
                      {it.location && <span className="text-muted"> · {it.location}</span>}
                    </span>
                    <span className="flex flex-wrap items-center gap-1.5">
                      <Badge tone={TONE[it.source]}>{it.label}</Badge>
                      {it.internal && <Badge tone="gray">Dirigeants seulement</Badge>}
                    </span>
                    {it.details && <span className="text-sm whitespace-pre-line text-muted">{it.details}</span>}
                    {canRemove && it.entryId && (
                      <ActionForm action={removeCalendarEntryAction.bind(null, it.entryId)} className="flex flex-col items-start gap-1">
                        <SubmitButton size="sm" variant="ghost" aria-label={`Retirer « ${it.title} »`}>Retirer</SubmitButton>
                      </ActionForm>
                    )}
                  </li>
                ))}
              </ul>
            )}
            {running.length > 0 && (
              <p className="border-t border-line pt-2 text-sm"><span className="font-semibold">Activités du plan :</span> {running.map((a) => a.title).join(", ")}</p>
            )}
          </Card>
        );
      })}
    </div>
  );
}

/** Ajout d'un rendez-vous par le bureau exécutif. */
export function EntryForm({ year }: { year: number }) {
  return (
    <Card>
      <h2 className="mb-1 text-xl font-bold">Ajouter un rendez-vous</h2>
      <p className="mb-3 text-sm text-muted">Réunions, échéances, fêtes… Les AG, les événements et les formations publiés apparaissent déjà tout seuls.</p>
      <ActionForm action={addCalendarEntryAction.bind(null, year)}>
        <RequiredLegend />
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Input label="Intitulé" name="title" required maxLength={200} placeholder="Ex. : Réunion du CA, adoption du budget" className="sm:col-span-2" />
          <Select label="Type" name="kind" required defaultValue="">
            <option value="">Choisissez…</option>
            {(Object.keys(CALENDAR_KINDS) as CalendarKind[]).map((k) => <option key={k} value={k}>{CALENDAR_KINDS[k]}</option>)}
          </Select>
          <Select label="Visible par" name="visibility" defaultValue="MEMBRES">
            <option value="MEMBRES">Tous les membres</option>
            <option value="DIRIGEANTS">Dirigeants seulement</option>
          </Select>
          <Input label="Date" name="day" type="date" required min={`${year}-01-01`} max={`${year}-12-31`} />
          <Input label="Jusqu'au (facultatif)" name="endDay" type="date" min={`${year}-01-01`} hint="Pour un rendez-vous sur plusieurs jours." />
          <Input label="Lieu" name="location" maxLength={200} className="sm:col-span-2" />
          <Textarea label="Précisions" name="details" maxLength={1000} className="sm:col-span-2 lg:col-span-4 [&_textarea]:min-h-20" />
        </div>
        <SubmitButton className="self-start">Ajouter au calendrier</SubmitButton>
      </ActionForm>
    </Card>
  );
}
