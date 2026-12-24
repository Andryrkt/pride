import { localDay } from "@pride/shared";
import { PageTitle } from "@/components/site/app-shell";
import { YearTabs } from "@/components/finances/budget-views";
import { MonthList, PlanGrid } from "@/components/plan/calendar-views";
import { calendarOf } from "@/lib/calendar";
import { requireMember } from "@/lib/session";

/** Calendrier général annuel (membres) : plan adopté, AG convoquées, événements, formations, rendez-vous ouverts aux membres. */
export default async function MemberCalendarPage({ searchParams }: { searchParams: Promise<{ annee?: string }> }) {
  await requireMember();
  const year = Number((await searchParams).annee) || new Date().getFullYear();
  const { items, plan } = await calendarOf(year, { leader: false });
  const today = localDay();
  return (
    <>
      <PageTitle title="Calendrier" sub="L'année de PRIDe : les activités du plan d'action, les assemblées générales, les événements, les formations et les autres rendez-vous." />
      <YearTabs base="/membre/calendrier" year={year} />
      {plan && (
        <section className="flex flex-col gap-3">
          <h2 className="text-2xl font-bold">Activités du plan d'action {year}</h2>
          <PlanGrid plan={plan} year={year} today={today} />
        </section>
      )}
      <section className="flex flex-col gap-3">
        <h2 className="text-2xl font-bold">Mois par mois</h2>
        <MonthList items={items} plan={plan} year={year} today={today} canRemove={false} />
      </section>
    </>
  );
}
