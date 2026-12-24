import { asc, db, schema } from "@pride/db";
import { PageTitle } from "@/components/site/app-shell";
import { YearTabs } from "@/components/finances/budget-views";
import { DraftEditor, PlanSummary, PlanView } from "@/components/plan/plan-views";
import { ActionForm } from "@/components/ui/action-form";
import { Badge, Card } from "@/components/ui/card";
import { Input } from "@/components/ui/field";
import { SubmitButton } from "@/components/ui/submit-button";
import { plansOf } from "@/lib/action-plan";
import { canAdoptPlan, canPreparePlan, requireDirigeant } from "@/lib/session";
import { formatDate } from "@/lib/utils";
import { adoptPlanAction, createPlanAction } from "./actions";

const STATUS = { BROUILLON: ["Brouillon", "yellow"], ADOPTE: ["En vigueur", "green"], REMPLACE: ["Remplacé", "gray"] } as const;

/** Plan d'action annuel : objectifs et activités, préparé par le bureau exécutif, adopté par le CA. */
export default async function PlanActionPage({ searchParams }: { searchParams: Promise<{ annee?: string; ok?: string }> }) {
  const v = await requireDirigeant();
  const sp = await searchParams;
  const year = Number(sp.annee) || new Date().getFullYear();
  const [{ adopted, draft, history }, commissions] = await Promise.all([plansOf(year), db.query.commissions.findMany({ orderBy: asc(schema.commissions.name) })]);
  const prepare = canPreparePlan(v);

  return (
    <>
      <PageTitle title="Plan d'action annuel" sub="Les objectifs de l'année et les activités qui les servent, classées par grande catégorie. Préparé par le bureau exécutif, adopté par le conseil d'administration, puis visible de tous les membres." />
      {sp.ok && <p role="status" className="rounded-xl bg-brand-50 px-4 py-3 font-semibold text-brand-800">{sp.ok}</p>}
      <YearTabs base="/dirigeants/plan-action" year={year} />

      <section className="flex flex-col gap-3">
        <h2 className="text-2xl font-bold">Plan {year} en vigueur</h2>
        {adopted ? (
          <>
            <p className="text-muted">Version {adopted.version}{adopted.version > 1 ? " (révisée)" : ""}, adoptée par le CA le {formatDate(adopted.adoptedOn)}.</p>
            <PlanSummary plan={adopted} />
            <PlanView plan={adopted} />
          </>
        ) : (
          <p className="text-muted">Aucun plan d'action adopté pour {year}.</p>
        )}
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="text-2xl font-bold">{draft ? `Brouillon : ${draft.version > 1 ? `plan révisé (version ${draft.version})` : "plan initial"}` : "Préparation"}</h2>
        {!draft && prepare && (
          <ActionForm action={createPlanAction.bind(null, year)} className="flex flex-col gap-1 self-start">
            <SubmitButton>{adopted ? `Préparer un plan révisé ${year}` : `Préparer le plan d'action ${year}`}</SubmitButton>
          </ActionForm>
        )}
        {!draft && !prepare && <p className="text-muted">Aucun brouillon en préparation. Le bureau exécutif ouvre la préparation.</p>}
        {draft && (
          <>
            <PlanSummary plan={draft} />
            <DraftEditor draft={draft} commissions={commissions} canEdit={prepare} />
            {canAdoptPlan(v) && (
              <Card>
                <h3 className="mb-1 text-xl font-bold">Adoption par le conseil d'administration</h3>
                <p className="mb-3 text-sm text-muted">Une fois adopté, le plan est verrouillé{adopted ? ` et remplace la version ${adopted.version}` : ""}, et les membres le voient dans leur espace. Chaque objectif doit avoir au moins une activité.</p>
                <ActionForm action={adoptPlanAction.bind(null, draft.id)} className="flex flex-wrap items-end gap-3">
                  <Input label="Date de la réunion du CA" name="meetingDate" type="date" required defaultValue={new Date().toISOString().slice(0, 10)} />
                  <SubmitButton>Adopter le plan d'action</SubmitButton>
                </ActionForm>
              </Card>
            )}
          </>
        )}
      </section>

      {history.length > 0 && (
        <Card className="flex flex-col gap-2">
          <h2 className="text-xl font-bold">Versions {year}</h2>
          <ul className="divide-y divide-line">
            {history.map((p) => (
              <li key={p.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                <span>Version {p.version}{p.version > 1 ? " (révisée)" : ""} · {p.objectives.length} objectif(s), {p.activities.length} activité(s){p.adoptedOn ? ` · adoptée le ${formatDate(p.adoptedOn)}` : ""}</span>
                <Badge tone={STATUS[p.status][1]}>{STATUS[p.status][0]}</Badge>
              </li>
            ))}
          </ul>
        </Card>
      )}
    </>
  );
}
