import Link from "next/link";
import { PLAN_CATEGORIES, planPeriodLabel, ROLE_LABELS, type MandateRole, type PlanCategory } from "@pride/shared";
import { addFreeMissionAction, assignActivityAction, removeMissionAction } from "@/app/dirigeants/organigramme/actions";
import { ActionForm } from "@/components/ui/action-form";
import { Badge, Card } from "@/components/ui/card";
import { Input, RequiredLegend, Select, Textarea } from "@/components/ui/field";
import { SubmitButton } from "@/components/ui/submit-button";
import type { missionsOf, myMissions, orgChart } from "@/lib/missions";
import { DUTIES } from "@/lib/todos";
import { formatDate } from "@/lib/utils";

type Org = Awaited<ReturnType<typeof orgChart>>;
type Board = Awaited<ReturnType<typeof missionsOf>>;
type Person = { id: string; lastName: string; firstNames: string };

const name = (m: Person) => `${m.firstNames} ${m.lastName}`;
const BUREAU = "Bureau exécutif";

function Level({ title, sub, children, dark }: { title: string; sub: string; children?: React.ReactNode; dark?: boolean }) {
  return (
    <Card className={`flex flex-col gap-2 ${dark ? "border-brand-800 bg-brand-800 text-white" : ""}`}>
      <h3 className="text-lg font-bold">{title}</h3>
      <p className={`text-sm ${dark ? "text-white/80" : "text-muted"}`}>{sub}</p>
      {children}
    </Card>
  );
}

const Arrow = () => <div aria-hidden className="mx-auto h-6 w-0.5 bg-line" />;

function Roster({ mandates }: { mandates: Org["ca"] }) {
  const roles = [...new Set(mandates.map((m) => m.role as MandateRole))];
  return (
    <>
      <ul className="flex flex-col gap-1">
        {mandates.map((m) => <li key={m.id}><span className="font-semibold">{name(m.member)}</span> · <span className="text-muted">{ROLE_LABELS[m.role as MandateRole]}</span></li>)}
        {mandates.length === 0 && <li className="text-muted">Aucun mandat en cours.</li>}
      </ul>
      {roles.some((r) => DUTIES[r]) && (
        <details className="text-sm">
          <summary className="cursor-pointer font-semibold text-brand-700">Attributions</summary>
          <ul className="mt-2 flex flex-col gap-2">
            {roles.filter((r) => DUTIES[r]).map((r) => (
              <li key={r}><span className="font-semibold">{ROLE_LABELS[r]}</span> ({DUTIES[r]!.ref}) : {DUTIES[r]!.duties.join(" ; ")}.</li>
            ))}
          </ul>
        </details>
      )}
    </>
  );
}

/** Organigramme : AG, CA, bureau exécutif, puis les commissions (responsable, équipe, activités du plan). */
export function OrgChart({ org, year }: { org: Org; year: number }) {
  const vacant = !org.bureau.some((m) => m.role === "TRESORIER");
  return (
    <div className="flex flex-col">
      <Level dark title="Assemblée générale" sub="Organe suprême : tous les membres actifs. Elle élit le conseil d'administration, adopte les rapports et les grandes orientations." />
      <Arrow />
      <Level title="Conseil d'administration" sub="Élu pour 5 ans. Il définit la stratégie, adopte le budget et le plan d'action, agrée les membres et vise les dépenses.">
        <Roster mandates={org.ca} />
      </Level>
      <Arrow />
      <Level title={BUREAU} sub={`Désigné pour 1 an. Il dirige l'activité courante, prépare le plan d'action et coordonne les commissions${org.plan ? ` ; il porte ${org.bureauActivities} activité(s) du plan ${year}` : ""}.`}>
        <Roster mandates={org.bureau} />
        {vacant && <p className="text-sm text-flame-800">Poste de Trésorier vacant : le Coordonnateur le remplace temporairement.</p>}
      </Level>
      <Arrow />
      <section aria-labelledby="org-commissions" className="flex flex-col gap-3">
        <h3 id="org-commissions" className="text-center text-lg font-bold">Commissions de travail</h3>
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {org.commissions.map((c) => (
            <Card key={c.id} className="flex flex-col gap-2">
              <h4 className="font-bold">Commission {c.name}</h4>
              <p className="text-sm text-muted">{c.description}</p>
              <p className="text-sm"><span className="font-semibold">Responsable :</span> {c.responsable ? name(c.responsable) : <span className="text-flame-800">à désigner</span>}</p>
              <p className="text-sm"><span className="font-semibold">Équipe ({c.team.length}) :</span> {c.team.length ? c.team.map(name).join(", ") : "aucun membre"}</p>
              {org.plan && <p className="text-sm text-muted">{c.activities} activité(s) du plan {year}</p>}
            </Card>
          ))}
        </div>
      </section>
    </div>
  );
}

const memberOptions = (members: Person[]) => members.map((m) => <option key={m.id} value={m.id}>{m.lastName} {m.firstNames}</option>);

function RemoveButton({ id, who }: { id: string; who: string }) {
  return (
    <ActionForm action={removeMissionAction.bind(null, id)} className="inline-flex flex-col gap-1">
      <SubmitButton size="sm" variant="ghost" aria-label={`Retirer la mission de ${who}`}>Retirer</SubmitButton>
    </ActionForm>
  );
}

/**
 * Missions d'une année : responsable et appuis de chaque activité du plan adopté, puis missions hors plan.
 * `canAssign` dit, commission par commission, si le visiteur attribue ; `assignable` donne les membres proposés.
 */
export function MissionsBoard({ board, year, canAssign, assignable, commissions }: {
  board: Board;
  year: number;
  canAssign: (commissionId: string | null) => boolean;
  assignable: (commissionId: string | null) => Person[];
  commissions: { id: string; name: string }[];
}) {
  const freeOptions = [{ id: "", name: BUREAU }, ...commissions.map((c) => ({ id: c.id, name: `Commission ${c.name}` }))].filter((c) => canAssign(c.id || null));
  const freeMembers = [...new Map(freeOptions.flatMap((c) => assignable(c.id || null)).map((m) => [m.id, m])).values()].sort((a, b) => a.lastName.localeCompare(b.lastName, "fr"));
  return (
    <div className="flex flex-col gap-4">
      <h3 className="text-xl font-bold">Activités du plan d'action {year}</h3>
      {!board.plan && <p className="text-muted">Aucun plan d'action adopté pour {year} : les missions sur les activités se confient une fois le plan adopté par le CA.</p>}
      {board.plan && board.activities.length === 0 && <p className="text-muted">Aucune activité à afficher.</p>}
      {board.activities.map((a) => {
        const edit = canAssign(a.commissionId);
        const members = edit ? assignable(a.commissionId) : [];
        return (
          <Card key={a.id} className="flex flex-col gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <h4 className="font-bold">{a.title}</h4>
              <Badge tone="gray">{PLAN_CATEGORIES[a.category as PlanCategory] ?? a.category}</Badge>
            </div>
            <p className="text-sm text-muted">Porté par : {a.commission ? `Commission ${a.commission.name}` : BUREAU} · Période : {planPeriodLabel(a.startMonth, a.endMonth)}{a.expectedResult ? ` · Résultat attendu : ${a.expectedResult}` : ""}</p>
            <div className="flex flex-wrap items-center gap-2 text-[15px]">
              <span className="font-semibold">Responsable :</span>
              {a.responsable ? <><span>{name(a.responsable.member)}</span>{edit && <RemoveButton id={a.responsable.id} who={name(a.responsable.member)} />}</> : <span className="font-semibold text-flame-800">à désigner</span>}
            </div>
            <div className="flex flex-wrap items-center gap-2 text-[15px]">
              <span className="font-semibold">En appui :</span>
              {a.appui.length === 0 && <span className="text-muted">personne</span>}
              {a.appui.map((m) => <span key={m.id} className="inline-flex items-center gap-1">{name(m.member)}{edit && <RemoveButton id={m.id} who={name(m.member)} />}</span>)}
            </div>
            {edit && members.length > 0 && (
              <ActionForm action={assignActivityAction.bind(null, a.id)} className="flex flex-wrap items-end gap-3">
                <Select label="Membre" name="memberId" id={`m-${a.id}`} required defaultValue="" className="min-w-60">
                  <option value="">Choisissez…</option>
                  {memberOptions(members)}
                </Select>
                <Select label="Rôle" name="role" id={`r-${a.id}`} defaultValue={a.responsable ? "APPUI" : "RESPONSABLE"}>
                  <option value="RESPONSABLE">Responsable</option>
                  <option value="APPUI">En appui</option>
                </Select>
                <SubmitButton size="sm">Attribuer</SubmitButton>
              </ActionForm>
            )}
            {edit && members.length === 0 && <p className="text-sm text-muted">Aucun membre dans l'équipe de la commission : ajoutez d'abord des membres à l'équipe.</p>}
          </Card>
        );
      })}

      <h3 className="mt-2 text-xl font-bold">Missions hors plan {year}</h3>
      {board.free.length === 0 && <p className="text-muted">Aucune mission hors plan.</p>}
      {board.free.length > 0 && (
        <Card className="p-0">
          <ul className="divide-y divide-line">
            {board.free.map((m) => (
              <li key={m.id} className="flex flex-wrap items-start justify-between gap-2 px-5 py-3">
                <div>
                  <p className="font-semibold">{m.title}</p>
                  <p className="text-sm text-muted">{name(m.member)} · {m.commission ? `Commission ${m.commission.name}` : BUREAU}{m.startsOn || m.endsOn ? ` · du ${m.startsOn ? formatDate(m.startsOn) : "…"} au ${m.endsOn ? formatDate(m.endsOn) : "…"}` : ""}</p>
                  {m.description && <p className="text-sm whitespace-pre-line">{m.description}</p>}
                </div>
                {canAssign(m.commissionId) && <RemoveButton id={m.id} who={name(m.member)} />}
              </li>
            ))}
          </ul>
        </Card>
      )}
      {freeOptions.length > 0 && freeMembers.length > 0 && (
        <Card>
          <h3 className="mb-1 text-lg font-bold">Confier une mission hors plan</h3>
          <p className="mb-3 text-sm text-muted">Une tâche suivie dans la durée qui n'est pas une activité du plan : animer la page Facebook, tenir l'inventaire du matériel…</p>
          <ActionForm action={addFreeMissionAction.bind(null, year)}>
            <RequiredLegend />
            <div className="grid gap-3 sm:grid-cols-2">
              <Input label="Intitulé de la mission" name="title" id="free-title" required maxLength={200} className="sm:col-span-2" />
              <Select label="Membre" name="memberId" id="free-member" required defaultValue="">
                <option value="">Choisissez…</option>
                {memberOptions(freeMembers)}
              </Select>
              <Select label="Rattachée à" name="commissionId" id="free-commission" defaultValue={freeOptions[0]!.id}>
                {freeOptions.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </Select>
              <Input label="Du (facultatif)" name="startsOn" id="free-start" type="date" min={`${year}-01-01`} max={`${year}-12-31`} />
              <Input label="Au (facultatif)" name="endsOn" id="free-end" type="date" min={`${year}-01-01`} />
              <Textarea label="Description" name="description" id="free-description" maxLength={1000} className="sm:col-span-2 [&_textarea]:min-h-20" />
            </div>
            <SubmitButton className="self-start">Confier la mission</SubmitButton>
          </ActionForm>
        </Card>
      )}
    </div>
  );
}

/** « Mes missions » : ce qui est confié au membre connecté. */
export function MyMissions({ missions }: { missions: Awaited<ReturnType<typeof myMissions>> }) {
  if (!missions.length) return <p className="text-muted">Aucune mission ne vous est confiée pour le moment. Pour participer, rejoignez une commission (« Compétences et commissions »).</p>;
  return (
    <Card className="p-0">
      <ul className="divide-y divide-line">
        {[...missions].reverse().map((m) => (
          <li key={m.id} className="flex flex-col gap-0.5 px-5 py-3">
            <span className="flex flex-wrap items-center gap-2">
              <span className="font-semibold">{m.activity ? m.activity.title : m.title}</span>
              <Badge tone={m.role === "RESPONSABLE" ? "green" : "gray"}>{m.role === "RESPONSABLE" ? "Responsable" : "En appui"}</Badge>
              {m.activity && m.activity.plan.status === "REMPLACE" && <Badge tone="yellow">N'est plus dans le plan en vigueur</Badge>}
            </span>
            <span className="text-sm text-muted">
              {m.activity
                ? `Plan d'action ${m.activity.plan.year} · ${m.activity.commission ? `Commission ${m.activity.commission.name}` : BUREAU} · ${planPeriodLabel(m.activity.startMonth, m.activity.endMonth)}`
                : `Mission ${m.year} · ${m.commission ? `Commission ${m.commission.name}` : BUREAU}${m.startsOn || m.endsOn ? ` · du ${m.startsOn ? formatDate(m.startsOn) : "…"} au ${m.endsOn ? formatDate(m.endsOn) : "…"}` : ""}`}
            </span>
            {(m.activity?.expectedResult || m.description) && <span className="text-sm">{m.activity?.expectedResult ? `Résultat attendu : ${m.activity.expectedResult}` : m.description}</span>}
            {m.activity && m.activity.plan.status === "ADOPTE" && <Link href={`/membre/fiches/${m.activity.id}`} className="self-start text-sm font-semibold text-brand-700 hover:underline">Fiche de projet</Link>}
          </li>
        ))}
      </ul>
    </Card>
  );
}
