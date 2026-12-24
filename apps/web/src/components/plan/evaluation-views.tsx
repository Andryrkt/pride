import Link from "next/link";
import { APPRAISALS, FOLLOW_UP_STATUS, formatAriary, planPeriodLabel, type Appraisal } from "@pride/shared";
import { appraiseAction } from "@/app/membre/suivi/actions";
import { PageTitle } from "@/components/site/app-shell";
import { ActionForm } from "@/components/ui/action-form";
import { Badge, Card } from "@/components/ui/card";
import { Textarea } from "@/components/ui/field";
import { SubmitButton } from "@/components/ui/submit-button";
import { APPRAISAL_TONE, STATUS_TONE, type evaluationBoard, type followUpAccess } from "@/lib/evaluation";
import { formatDate, formatDateTime } from "@/lib/utils";
import { FollowUpForm } from "./follow-up-form";

type Board = Awaited<ReturnType<typeof evaluationBoard>>;
type Access = Awaited<ReturnType<typeof followUpAccess>>;
const pct = (x: number | null) => (x === null ? "—" : `${Math.round(x * 100)} %`);

function Tile({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <Card className="flex flex-col gap-1">
      <span className="text-sm font-semibold text-muted">{label}</span>
      <span className="font-display text-3xl font-extrabold">{value}</span>
      {sub && <span className="text-sm text-muted">{sub}</span>}
    </Card>
  );
}

/** Chiffres clés du bilan ; `money` seulement pour les dirigeants. */
export function SummaryTiles({ summary, money }: { summary: Board["summary"]; money?: Board["money"] }) {
  const s = summary;
  return (
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      <Tile label="Taux de réalisation" value={pct(s.realisationRate)} sub={`${s.byStatus.REALISEE} activité(s) réalisée(s) sur ${s.total - s.byStatus.ANNULEE} prévue(s)`} />
      <Tile label="Avancement moyen" value={s.averageProgress === null ? "—" : `${s.averageProgress} %`} sub={`${s.byStatus.EN_COURS} en cours · ${s.byStatus.A_VENIR} à venir · ${s.byStatus.REPORTEE} reportée(s) · ${s.byStatus.ANNULEE} annulée(s)`} />
      <Tile label="Objectifs atteints" value={String(s.byAppraisal.ATTEINT)} sub={`${s.byAppraisal.PARTIEL} en partie · ${s.byAppraisal.NON_ATTEINT} non atteint(s), selon le bureau`} />
      {money && <Tile label="Dépensé pour les activités" value={formatAriary(money.paid)} sub={`${money.committed ? `${formatAriary(money.committed)} engagés · ` : ""}devis des fiches : ${formatAriary(money.devis)}`} />}
    </div>
  );
}

const Progress = ({ value }: { value: number }) => (
  <span className="mt-1 block h-2 w-28 overflow-hidden rounded-full bg-[#e3e8e4]" role="img" aria-label={`Avancement ${value} %`}>
    <span className="block h-full rounded-full bg-brand-600" style={{ width: `${value}%` }} />
  </span>
);

/** Tableau de suivi, objectif par objectif. */
export function EvaluationTable({ board, linkBase }: { board: Board; linkBase: string }) {
  const objectives = board.plan?.objectives ?? [];
  return (
    <Card className="overflow-x-auto p-0">
      <table className="w-full min-w-250 text-left text-[14px]">
        <thead className="bg-paper text-xs tracking-wider text-muted uppercase">
          <tr><th className="px-4 py-3">Activité</th><th>Responsable</th><th>État</th><th>Prévu / réalisé</th><th className="text-right">Participants</th><th className="text-right">Dépensé / devis</th><th className="px-4">Appréciation</th></tr>
        </thead>
        {objectives.map((o, i) => {
          const rows = board.rows.filter((r) => r.activity.objectiveId === o.id);
          if (!rows.length) return null;
          return (
            <tbody key={o.id}>
              <tr className="border-t border-line bg-paper/60">
                <th colSpan={7} className="px-4 py-2 text-left">
                  <span className="font-bold">Objectif {i + 1} : {o.title}</span>
                  {/* Description de l'objectif : son but et ses cibles chiffrées (ex. plan COSP : « Cibles indicatives 2027 : … »). */}
                  {o.description && <span className="mt-0.5 block text-[13px] font-normal whitespace-pre-line text-muted">{o.description}</span>}
                </th>
              </tr>
              {rows.map(({ activity: a, followUp: f, planned, spent, responsable }) => {
                const status = f?.status ?? "A_VENIR";
                return (
                  <tr key={a.id} className="border-t border-line align-top">
                    <td className="px-4 py-3"><Link href={`${linkBase}/${a.id}`} className="font-semibold text-brand-700 hover:underline">{a.title}</Link><br /><span className="text-[13px] text-muted">{a.commission ? `Commission ${a.commission.name}` : "Bureau exécutif"}</span></td>
                    <td className="py-3">{responsable ? `${responsable.firstNames} ${responsable.lastName}` : <span className="text-flame-800">à désigner</span>}</td>
                    <td className="py-3"><Badge tone={STATUS_TONE[status]}>{FOLLOW_UP_STATUS[status]}</Badge><Progress value={f?.progress ?? 0} /></td>
                    <td className="py-3">{planPeriodLabel(a.startMonth, a.endMonth)}<br /><span className="text-[13px] text-muted">{f?.doneOn ? `réalisée le ${formatDate(f.doneOn)}` : "—"}</span></td>
                    <td className="py-3 text-right">{f?.participants ?? "—"}{planned.beneficiaries !== null ? ` / ${planned.beneficiaries}` : ""}</td>
                    <td className="py-3 text-right whitespace-nowrap">{formatAriary(spent.paid)}{planned.devis !== null ? <><br /><span className="text-[13px] text-muted">devis {formatAriary(planned.devis)}</span></> : null}{spent.committed ? <><br /><span className="text-[13px] text-muted">+ {formatAriary(spent.committed)} engagés</span></> : null}</td>
                    <td className="px-4 py-3">{f?.appraisal ? <Badge tone={APPRAISAL_TONE[f.appraisal]}>{APPRAISALS[f.appraisal]}</Badge> : <span className="text-muted">—</span>}</td>
                  </tr>
                );
              })}
            </tbody>
          );
        })}
      </table>
    </Card>
  );
}

/** Page du suivi d'une activité : prévu et réalisé, formulaire (responsable, appuis, bureau), appréciation du bureau. */
export function FollowUpPage({ a, back, sheetHref }: { a: Access; back: { href: string; label: string }; sheetHref: string }) {
  const { activity, followUp: f, responsable, planned, spent } = a;
  const status = f?.status ?? "A_VENIR";
  return (
    <>
      <PageTitle title={`Suivi : ${activity.title}`} sub={`Plan d'action ${activity.plan.year} · objectif « ${activity.objective.title} » · ${activity.commission ? `Commission ${activity.commission.name}` : "Bureau exécutif"} · responsable : ${responsable ? `${responsable.member.firstNames} ${responsable.member.lastName}` : "à désigner"}`}>
        <span className="flex flex-wrap gap-2">
          <Link href={back.href} className="inline-flex min-h-10 items-center rounded-full px-4 text-sm font-semibold ring-[1.5px] ring-[#c3ccc5] ring-inset">{back.label}</Link>
          <Link href={sheetHref} className="inline-flex min-h-10 items-center rounded-full px-4 text-sm font-semibold ring-[1.5px] ring-[#c3ccc5] ring-inset">Fiche de projet</Link>
        </span>
      </PageTitle>
      <div className="grid gap-4 md:grid-cols-2">
        <Card className="flex flex-col gap-1">
          <h2 className="text-lg font-bold">Prévu</h2>
          <p><span className="font-semibold">Période :</span> {planPeriodLabel(activity.startMonth, activity.endMonth)}</p>
          <p><span className="font-semibold">Résultat attendu :</span> {activity.expectedResult || "non précisé"}</p>
          {activity.objective.description && <p className="text-sm whitespace-pre-line text-muted"><span className="font-semibold">Objectif « {activity.objective.title} » :</span> {activity.objective.description}</p>}
          <p><span className="font-semibold">Bénéficiaires :</span> {planned.beneficiaries ?? "non précisé (fiche de projet)"}</p>
          <p><span className="font-semibold">Devis :</span> {planned.devis !== null ? formatAriary(planned.devis) : "pas de devis (fiche de projet)"}</p>
        </Card>
        <Card className="flex flex-col gap-1">
          <h2 className="text-lg font-bold">Réalisé</h2>
          <p className="flex flex-wrap items-center gap-2"><Badge tone={STATUS_TONE[status]}>{FOLLOW_UP_STATUS[status]}</Badge> <span>{f?.progress ?? 0} %</span>{f?.doneOn && <span className="text-muted">· le {formatDate(f.doneOn)}</span>}</p>
          <p><span className="font-semibold">Participants :</span> {f?.participants ?? "—"}</p>
          <p><span className="font-semibold">Dépensé :</span> {formatAriary(spent.paid)}{spent.committed ? ` (+ ${formatAriary(spent.committed)} engagés)` : ""} <span className="text-sm text-muted">· pièces de dépense rattachées à l'activité</span></p>
          {f && <p className="text-sm text-muted">Mis à jour le {formatDateTime(f.updatedAt)}</p>}
          {f?.appraisal && <p className="mt-1 flex flex-wrap items-center gap-2"><Badge tone={APPRAISAL_TONE[f.appraisal]}>{APPRAISALS[f.appraisal]}</Badge>{f.appraisalNote && <span className="text-sm">{f.appraisalNote}</span>}</p>}
        </Card>
      </div>
      {a.canEdit ? (
        <FollowUpForm activityId={activity.id} initial={{ status, progress: f?.progress ?? 0, doneOn: f?.doneOn ?? "", participants: f?.participants?.toString() ?? "", results: f?.results ?? "", difficulties: f?.difficulties ?? "", lessons: f?.lessons ?? "" }} />
      ) : (
        <Card className="flex flex-col gap-3">
          {([["Résultats obtenus", f?.results], ["Difficultés rencontrées", f?.difficulties], ["Leçons et recommandations", f?.lessons]] as const).map(([t, v]) => (
            <section key={t}><h2 className="text-lg font-bold">{t}</h2><p className={v ? "whitespace-pre-line" : "text-muted"}>{v || "Non renseigné."}</p></section>
          ))}
        </Card>
      )}
      {a.canAppraise && (
        <Card>
          <h2 className="mb-1 text-xl font-bold">Appréciation du bureau exécutif</h2>
          <p className="mb-3 text-sm text-muted">L'objectif de l'activité est-il atteint ? Le commentaire est obligatoire s'il ne l'est pas entièrement.</p>
          <ActionForm action={appraiseAction.bind(null, activity.id)}>
            <Textarea label="Commentaire" name="note" maxLength={1000} defaultValue={f?.appraisalNote ?? ""} className="[&_textarea]:min-h-20" />
            <span className="flex flex-wrap gap-3">
              {(Object.keys(APPRAISALS) as Appraisal[]).map((k) => <SubmitButton key={k} name="appraisal" value={k} variant={k === "ATTEINT" ? "primary" : "outline"}>{APPRAISALS[k]}</SubmitButton>)}
            </span>
          </ActionForm>
        </Card>
      )}
    </>
  );
}

/** Bilan pour les membres : chiffres clés et activités réalisées avec leurs résultats. */
export function MemberBilan({ board }: { board: Board }) {
  const done = board.rows.filter((r) => r.followUp?.status === "REALISEE");
  return (
    <>
      <SummaryTiles summary={board.summary} />
      <section className="flex flex-col gap-3">
        <h2 className="text-2xl font-bold">Activités réalisées ({done.length})</h2>
        {done.length === 0 && <p className="text-muted">Aucune activité réalisée pour le moment.</p>}
        {done.map(({ activity: a, followUp: f }) => (
          <Card key={a.id} className="flex flex-col gap-1">
            <div className="flex flex-wrap items-center gap-2"><h3 className="font-bold">{a.title}</h3>{f!.appraisal && <Badge tone={APPRAISAL_TONE[f!.appraisal]}>{APPRAISALS[f!.appraisal]}</Badge>}</div>
            <p className="text-sm text-muted">{a.commission ? `Commission ${a.commission.name}` : "Bureau exécutif"} · réalisée le {formatDate(f!.doneOn)}{f!.participants !== null ? ` · ${f!.participants} participant(s)` : ""}</p>
            {f!.results && <p className="whitespace-pre-line">{f!.results}</p>}
          </Card>
        ))}
      </section>
      {board.rows.some((r) => r.followUp?.status !== "REALISEE") && (
        <section className="flex flex-col gap-2">
          <h2 className="text-2xl font-bold">Les autres activités</h2>
          <Card className="p-0">
            <ul className="divide-y divide-line">
              {board.rows.filter((r) => r.followUp?.status !== "REALISEE").map(({ activity: a, followUp: f }) => (
                <li key={a.id} className="flex flex-wrap items-center justify-between gap-2 px-5 py-3">
                  <span><span className="font-semibold">{a.title}</span> <span className="text-sm text-muted">· {planPeriodLabel(a.startMonth, a.endMonth)}</span></span>
                  <Badge tone={STATUS_TONE[f?.status ?? "A_VENIR"]}>{FOLLOW_UP_STATUS[f?.status ?? "A_VENIR"]}{f && f.status === "EN_COURS" ? ` · ${f.progress} %` : ""}</Badge>
                </li>
              ))}
            </ul>
          </Card>
        </section>
      )}
    </>
  );
}
