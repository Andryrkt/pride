import Link from "next/link";
import { localDay } from "@pride/shared";
import { PageTitle } from "@/components/site/app-shell";
import { YearTabs } from "@/components/finances/budget-views";
import { EntryForm, MonthList, PlanGrid } from "@/components/plan/calendar-views";
import { calendarOf } from "@/lib/calendar";
import { canManageCalendar, requireDirigeant } from "@/lib/session";
import { formatDate } from "@/lib/utils";

/** Calendrier général annuel (dirigeants) : plan d'action adopté ou brouillon, rendez-vous datés, rendez-vous internes. */
export default async function LeaderCalendarPage({ searchParams }: { searchParams: Promise<{ annee?: string; plan?: string }> }) {
  const v = await requireDirigeant();
  const sp = await searchParams;
  const year = Number(sp.annee) || new Date().getFullYear();
  const { items, plan, showDraft, hasDraft } = await calendarOf(year, { leader: true, draft: sp.plan === "brouillon" });
  const today = localDay();
  const tab = (draft: boolean) => `inline-flex min-h-10 items-center rounded-full px-4 text-sm font-semibold ring-[1.5px] ring-inset ${draft === showDraft ? "bg-brand-600 text-white ring-brand-600" : "bg-white ring-[#c3ccc5]"}`;

  return (
    <>
      <PageTitle title="Calendrier général" sub="Les activités du plan d'action réparties sur l'année, avec les AG, les événements, les formations et les rendez-vous du bureau." />
      <YearTabs base="/dirigeants/calendrier" year={year} />

      <section className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-2xl font-bold">Activités du plan d'action {year}</h2>
          {hasDraft && (
            <nav aria-label="Version du plan" className="flex flex-wrap gap-2">
              <Link href={`/dirigeants/calendrier?annee=${year}`} aria-current={!showDraft ? "page" : undefined} className={tab(false)}>Plan adopté</Link>
              <Link href={`/dirigeants/calendrier?annee=${year}&plan=brouillon`} aria-current={showDraft ? "page" : undefined} className={tab(true)}>Brouillon en préparation</Link>
            </nav>
          )}
        </div>
        {plan ? (
          <>
            <p className="text-muted">
              {showDraft ? `Brouillon (version ${plan.version}), pas encore adopté : les membres ne le voient pas.` : `Plan adopté par le CA le ${formatDate(plan.adoptedOn)} (version ${plan.version}).`}{" "}
              <Link href={`/dirigeants/plan-action?annee=${year}`} className="font-semibold text-brand-700 hover:underline">Ouvrir le plan d'action</Link>
            </p>
            <PlanGrid plan={plan} year={year} today={today} />
          </>
        ) : (
          <p className="text-muted">Aucun plan d'action adopté pour {year}. <Link href={`/dirigeants/plan-action?annee=${year}`} className="font-semibold text-brand-700 hover:underline">Ouvrir le plan d'action</Link></p>
        )}
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="text-2xl font-bold">Mois par mois</h2>
        <MonthList items={items} plan={plan} year={year} today={today} canRemove={canManageCalendar(v)} />
      </section>

      {canManageCalendar(v) && <EntryForm year={year} />}
    </>
  );
}
