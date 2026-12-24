import { MONTH_NAMES, PLAN_CATEGORIES, planPeriodLabel, type PlanCategory } from "@pride/shared";
import { removeActivityAction, removeObjectiveAction, saveActivityAction, saveObjectiveAction } from "@/app/dirigeants/plan-action/actions";
import { ActionForm } from "@/components/ui/action-form";
import { Badge, Card } from "@/components/ui/card";
import { Input, RequiredLegend, Select, Textarea } from "@/components/ui/field";
import { SubmitButton } from "@/components/ui/submit-button";
import type { Plan } from "@/lib/action-plan";

type Activity = Plan["activities"][number];
type Objective = Plan["objectives"][number];
type Commission = { id: string; name: string };

const categoryLabel = (c: string) => PLAN_CATEGORIES[c as PlanCategory] ?? c;
const BUREAU = "Bureau exécutif";

/** Nombre d'activités par grande catégorie : la répartition du plan d'un coup d'œil. */
export function PlanSummary({ plan }: { plan: Pick<Plan, "objectives" | "activities"> }) {
  const counts = (Object.keys(PLAN_CATEGORIES) as PlanCategory[]).map((c) => [c, plan.activities.filter((a) => a.category === c).length] as const).filter(([, n]) => n > 0);
  return (
    <p className="text-muted">
      {plan.objectives.length} objectif(s), {plan.activities.length} activité(s)
      {counts.length > 0 && <> : {counts.map(([c, n]) => `${PLAN_CATEGORIES[c]} (${n})`).join(", ")}.</>}
    </p>
  );
}

function ActivityDetails({ a }: { a: Activity }) {
  return (
    <>
      <div className="flex flex-wrap items-center gap-2">
        <span className="font-semibold">{a.title}</span>
        <Badge tone="gray">{categoryLabel(a.category)}</Badge>
      </div>
      <p className="text-sm text-muted">
        Porté par : {a.commission ? `Commission ${a.commission.name}` : BUREAU} · Période : {planPeriodLabel(a.startMonth, a.endMonth)}
      </p>
      {a.description && <p className="mt-1 text-[14.5px] whitespace-pre-line">{a.description}</p>}
      {a.expectedResult && <p className="mt-1 text-[14.5px]"><span className="font-semibold">Résultat attendu :</span> {a.expectedResult}</p>}
    </>
  );
}

/** Le plan, objectif par objectif, avec ses activités (lecture seule). */
export function PlanView({ plan }: { plan: Pick<Plan, "objectives" | "activities"> }) {
  return (
    <div className="flex flex-col gap-4">
      {plan.objectives.map((o, i) => (
        <Card key={o.id} className="flex flex-col gap-3">
          <div>
            <h3 className="text-xl font-bold">Objectif {i + 1} : {o.title}</h3>
            {o.description && <p className="mt-1 whitespace-pre-line text-muted">{o.description}</p>}
          </div>
          <ul className="divide-y divide-line">
            {plan.activities.filter((a) => a.objectiveId === o.id).map((a) => (
              <li key={a.id} className="py-3"><ActivityDetails a={a} /></li>
            ))}
          </ul>
        </Card>
      ))}
    </div>
  );
}

function ObjectiveFields({ o, idp }: { o?: Objective; idp: string }) {
  return (
    <>
      <Input label="Intitulé de l'objectif" name="title" id={`${idp}-title`} required maxLength={200} defaultValue={o?.title} placeholder="Ex. : Renforcer les compétences des membres" />
      <Textarea label="Description" name="description" id={`${idp}-description`} maxLength={2000} defaultValue={o?.description ?? ""} className="[&_textarea]:min-h-20" />
    </>
  );
}

function ActivityFields({ a, idp, objectives, commissions, objectiveId }: { a?: Activity; idp: string; objectives: Objective[]; commissions: Commission[]; objectiveId?: string }) {
  return (
    <>
      <div className="grid gap-3 sm:grid-cols-2">
        <Input label="Intitulé de l'activité" name="title" id={`${idp}-title`} required maxLength={200} defaultValue={a?.title} placeholder="Ex. : Ateliers d'informatique" className="sm:col-span-2" />
        <Select label="Objectif" name="objectiveId" id={`${idp}-objective`} required defaultValue={a?.objectiveId ?? objectiveId ?? ""}>
          {!objectiveId && !a && <option value="">Choisissez…</option>}
          {objectives.map((o, i) => <option key={o.id} value={o.id}>Objectif {i + 1} : {o.title}</option>)}
        </Select>
        <Select label="Catégorie" name="category" id={`${idp}-category`} required defaultValue={a?.category ?? ""}>
          {!a && <option value="">Choisissez…</option>}
          {(Object.keys(PLAN_CATEGORIES) as PlanCategory[]).map((c) => <option key={c} value={c}>{PLAN_CATEGORIES[c]}</option>)}
        </Select>
        <Select label="Porté par" name="commissionId" id={`${idp}-commission`} defaultValue={a?.commissionId ?? ""}>
          <option value="">{BUREAU}</option>
          {commissions.map((c) => <option key={c.id} value={c.id}>Commission {c.name}</option>)}
        </Select>
        <div className="grid grid-cols-2 gap-3">
          <Select label="De (mois)" name="startMonth" id={`${idp}-start`} defaultValue={a?.startMonth ?? ""}>
            <option value="">À préciser</option>
            {MONTH_NAMES.map((m, i) => <option key={m} value={i + 1}>{m}</option>)}
          </Select>
          <Select label="À (mois)" name="endMonth" id={`${idp}-end`} defaultValue={a?.endMonth ?? ""}>
            <option value="">Même mois</option>
            {MONTH_NAMES.map((m, i) => <option key={m} value={i + 1}>{m}</option>)}
          </Select>
        </div>
        <Input label="Résultat attendu" name="expectedResult" id={`${idp}-result`} maxLength={500} defaultValue={a?.expectedResult ?? ""} placeholder="Ex. : 4 ateliers, 80 participants" className="sm:col-span-2" />
        <Textarea label="Description" name="description" id={`${idp}-description`} maxLength={2000} defaultValue={a?.description ?? ""} className="sm:col-span-2 [&_textarea]:min-h-20" />
      </div>
    </>
  );
}

const EditToggle = ({ label, children }: { label: string; children: React.ReactNode }) => (
  <details className="group">
    <summary className="cursor-pointer text-sm font-semibold text-brand-700 hover:underline">{label}</summary>
    <div className="mt-3 rounded-xl bg-paper p-4">{children}</div>
  </details>
);

/** Brouillon : objectifs et activités, avec ajout, modification et retrait si le visiteur prépare le plan. */
export function DraftEditor({ draft, commissions, canEdit }: { draft: Plan; commissions: Commission[]; canEdit: boolean }) {
  if (!canEdit) return draft.objectives.length ? <PlanView plan={draft} /> : <p className="text-muted">Le brouillon n'a encore aucun objectif.</p>;
  return (
    <div className="flex flex-col gap-4">
      {draft.objectives.length === 0 && <p className="text-muted">Commencez par les objectifs de l'année, puis ajoutez les activités de chaque objectif.</p>}
      {draft.objectives.map((o, i) => {
        const activities = draft.activities.filter((a) => a.objectiveId === o.id);
        return (
          <Card key={o.id} className="flex flex-col gap-3">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <h3 className="text-xl font-bold">Objectif {i + 1} : {o.title}</h3>
                {o.description && <p className="mt-1 whitespace-pre-line text-muted">{o.description}</p>}
              </div>
              {activities.length === 0 && (
                <ActionForm action={removeObjectiveAction.bind(null, o.id)} className="flex flex-col items-end gap-1">
                  <SubmitButton size="sm" variant="ghost">Retirer l'objectif</SubmitButton>
                </ActionForm>
              )}
            </div>
            <EditToggle label="Modifier l'objectif">
              <ActionForm action={saveObjectiveAction.bind(null, draft.id, o.id)}>
                <ObjectiveFields o={o} idp={`obj-${o.id}`} />
                <SubmitButton size="sm" className="self-start">Enregistrer l'objectif</SubmitButton>
              </ActionForm>
            </EditToggle>
            {activities.length === 0 && <p className="text-sm text-flame-800">Aucune activité : le plan ne peut pas être adopté avec un objectif vide.</p>}
            <ul className="divide-y divide-line">
              {activities.map((a) => (
                <li key={a.id} className="flex flex-col gap-2 py-3">
                  <ActivityDetails a={a} />
                  <div className="flex flex-wrap items-start gap-4">
                    <EditToggle label="Modifier">
                      <ActionForm action={saveActivityAction.bind(null, draft.id, a.id)}>
                        <ActivityFields a={a} idp={`act-${a.id}`} objectives={draft.objectives} commissions={commissions} />
                        <SubmitButton size="sm" className="self-start">Enregistrer l'activité</SubmitButton>
                      </ActionForm>
                    </EditToggle>
                    <ActionForm action={removeActivityAction.bind(null, a.id)} className="flex flex-col gap-1">
                      <SubmitButton size="sm" variant="ghost">Retirer</SubmitButton>
                    </ActionForm>
                  </div>
                </li>
              ))}
            </ul>
          </Card>
        );
      })}

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <h3 className="mb-1 text-xl font-bold">Ajouter un objectif</h3>
          <p className="mb-3 text-sm text-muted">Ce que l'association veut atteindre cette année.</p>
          <ActionForm action={saveObjectiveAction.bind(null, draft.id, null)}>
            <RequiredLegend />
            <ObjectiveFields idp="new-objective" />
            <SubmitButton className="self-start">Ajouter l'objectif</SubmitButton>
          </ActionForm>
        </Card>
        {draft.objectives.length > 0 && (
          <Card>
            <h3 className="mb-1 text-xl font-bold">Ajouter une activité</h3>
            <p className="mb-3 text-sm text-muted">Une action concrète au service d'un objectif. La période sert ensuite au calendrier annuel.</p>
            <ActionForm action={saveActivityAction.bind(null, draft.id, null)}>
              <RequiredLegend />
              <ActivityFields idp="new-activity" objectives={draft.objectives} commissions={commissions} />
              <SubmitButton className="self-start">Ajouter l'activité</SubmitButton>
            </ActionForm>
          </Card>
        )}
      </div>
    </div>
  );
}
