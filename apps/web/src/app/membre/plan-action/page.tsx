import { PageTitle } from "@/components/site/app-shell";
import { YearTabs } from "@/components/finances/budget-views";
import { PlanSummary, PlanView } from "@/components/plan/plan-views";
import { plansOf } from "@/lib/action-plan";
import { requireMember } from "@/lib/session";
import { formatDate } from "@/lib/utils";

/** Plan d'action adopté par le CA, consultable par tous les membres (le brouillon reste entre dirigeants). */
export default async function MemberPlanPage({ searchParams }: { searchParams: Promise<{ annee?: string }> }) {
  await requireMember();
  const year = Number((await searchParams).annee) || new Date().getFullYear();
  const { adopted } = await plansOf(year);
  return (
    <>
      <PageTitle title="Plan d'action" sub="Les objectifs de PRIDe pour l'année et les activités prévues, adoptés par le conseil d'administration." />
      <YearTabs base="/membre/plan-action" year={year} />
      {adopted ? (
        <>
          <p className="text-muted">Plan {year}, version {adopted.version}, adopté par le CA le {formatDate(adopted.adoptedOn)}. Pour participer à une activité, contactez la commission qui la porte (« Compétences et commissions »).</p>
          <PlanSummary plan={adopted} />
          <PlanView plan={adopted} />
        </>
      ) : (
        <p className="text-muted">Aucun plan d'action adopté pour {year}.</p>
      )}
    </>
  );
}
