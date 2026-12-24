import Link from "next/link";
import { formatAriary, planPeriodLabel, projectSheetMissing, projectSheetTotals, type ProjectSheet } from "@pride/shared";
import { decideSheetAction, reopenSheetAction, submitSheetAction } from "@/app/membre/fiches/actions";
import { PrintButton } from "@/components/ag/print-button";
import { PageTitle } from "@/components/site/app-shell";
import { ActionForm } from "@/components/ui/action-form";
import { Badge, Card } from "@/components/ui/card";
import { Textarea } from "@/components/ui/field";
import { SubmitButton } from "@/components/ui/submit-button";
import { commissionBudget, SHEET_STATUS, sheetAccess } from "@/lib/project-sheets";
import { formatDate, formatDateTime } from "@/lib/utils";
import { SheetForm } from "./sheet-form";

type Access = Awaited<ReturnType<typeof sheetAccess>>;
const name = (m: { firstNames: string; lastName: string }) => `${m.firstNames} ${m.lastName}`;

function Block({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="flex flex-col gap-1 break-inside-avoid">
      <h2 className="text-lg font-bold">{title}</h2>
      {children}
    </section>
  );
}
const Para = ({ value }: { value: string }) => (value ? <p className="whitespace-pre-line">{value}</p> : <p className="text-muted">Non renseigné.</p>);

/** La fiche en lecture (aussi pour l'impression). */
export function SheetView({ s }: { s: ProjectSheet }) {
  const totals = projectSheetTotals(s.budget);
  return (
    <Card className="flex flex-col gap-5 print:border-0 print:p-0">
      <Block title="1. Contexte et justification"><Para value={s.context} /></Block>
      <Block title="Objectifs"><Para value={s.objectives} /></Block>
      <Block title="2. Public, lieu et dates">
        <p><span className="font-semibold">Public visé :</span> {s.audience || "non renseigné"}{s.beneficiaries !== null ? ` · ${s.beneficiaries} bénéficiaire(s) attendu(s)` : ""}</p>
        <p><span className="font-semibold">Lieu :</span> {s.location || "non renseigné"}</p>
        <p><span className="font-semibold">Dates :</span> {s.startsOn ? formatDate(s.startsOn) : "à préciser"}{s.endsOn ? ` au ${formatDate(s.endsOn)}` : ""}</p>
      </Block>
      <Block title="3. Déroulement">
        {s.steps.length ? (
          <table className="w-full text-left text-[14.5px]">
            <thead className="text-xs tracking-wider text-muted uppercase"><tr><th className="py-1 pr-3">Quand</th><th className="pr-3">Quoi</th><th>Qui</th></tr></thead>
            <tbody>{s.steps.map((st, i) => <tr key={i} className="border-t border-line align-top"><td className="py-1.5 pr-3 whitespace-nowrap">{st.when}</td><td className="pr-3">{st.what}</td><td>{st.who || "—"}</td></tr>)}</tbody>
          </table>
        ) : <p className="text-muted">Aucune étape.</p>}
      </Block>
      <Block title="4. Moyens">
        <p><span className="font-semibold">Humains :</span> {s.humanResources || "non renseigné"}</p>
        <p><span className="font-semibold">Matériels :</span> {s.materials || "non renseigné"}</p>
        <p><span className="font-semibold">Partenaires :</span> {s.partners || "aucun"}</p>
      </Block>
      <Block title="5. Devis (indicatif)">
        {s.budget.length ? (
          <table className="w-full text-left text-[14.5px]">
            <thead className="text-xs tracking-wider text-muted uppercase"><tr><th className="py-1 pr-3">Sens</th><th className="pr-3">Libellé</th><th className="pr-3 text-right">Quantité</th><th className="pr-3 text-right">Prix unitaire</th><th className="text-right">Total</th></tr></thead>
            <tbody>
              {s.budget.map((l, i) => (
                <tr key={i} className="border-t border-line">
                  <td className="py-1.5 pr-3">{l.direction === "DEPENSE" ? "Dépense" : "Recette"}</td><td className="pr-3">{l.label}</td>
                  <td className="pr-3 text-right">{String(l.quantity).replace(".", ",")}</td><td className="pr-3 text-right whitespace-nowrap">{formatAriary(l.unitPrice)}</td>
                  <td className="text-right whitespace-nowrap">{formatAriary(Math.round(l.quantity * l.unitPrice))}</td>
                </tr>
              ))}
            </tbody>
            <tfoot className="border-t-2 border-line font-bold"><tr><td colSpan={5} className="py-2">Dépenses : {formatAriary(totals.depenses)} · recettes : {formatAriary(totals.recettes)} · solde : {formatAriary(totals.solde)}</td></tr></tfoot>
          </table>
        ) : <p className="text-muted">Aucune ligne.</p>}
      </Block>
      <Block title="6. Résultats attendus et indicateurs"><Para value={s.indicators} /></Block>
      <Block title="Risques et solutions"><Para value={s.risks} /></Block>
    </Card>
  );
}

/** Page d'une fiche : en-tête de l'activité, état, comparaison avec le budget, formulaire ou lecture, soumission, décision du bureau. */
export async function SheetPage({ a, back, content }: { a: Access; back: { href: string; label: string }; content: ProjectSheet }) {
  const { activity, sheet, responsable } = a;
  const status = sheet?.status ?? null;
  const budget = await commissionBudget(activity.plan.year, activity.commissionId);
  const totals = projectSheetTotals(content.budget);
  const missing = projectSheetMissing(content);
  return (
    <>
      <PageTitle title={`Fiche de projet : ${activity.title}`} sub={`Plan d'action ${activity.plan.year} · objectif « ${activity.objective.title} » · ${activity.commission ? `Commission ${activity.commission.name}` : "Bureau exécutif"} · ${planPeriodLabel(activity.startMonth, activity.endMonth)}`}>
        <span className="flex flex-wrap gap-2 print:hidden">
          <Link href={back.href} className="inline-flex min-h-10 items-center rounded-full px-4 text-sm font-semibold ring-[1.5px] ring-[#c3ccc5] ring-inset">{back.label}</Link>
          {activity.plan.status === "ADOPTE" && <Link href={`${back.href.startsWith("/dirigeants") ? "/dirigeants" : "/membre"}/suivi/${activity.id}`} className="inline-flex min-h-10 items-center rounded-full px-4 text-sm font-semibold ring-[1.5px] ring-[#c3ccc5] ring-inset">Suivi de l'activité</Link>}
          {sheet && <PrintButton />}
        </span>
      </PageTitle>
      <div className="flex flex-wrap items-center gap-2">
        <Badge tone={status ? SHEET_STATUS[status][1] : "gray"}>{status ? SHEET_STATUS[status][0] : "Pas encore commencée"}</Badge>
        <span className="text-sm text-muted">
          Responsable : {responsable ? name(responsable.member) : "à désigner"}
          {sheet ? ` · modifiée le ${formatDateTime(sheet.updatedAt)}` : ""}
          {sheet?.submittedAt ? ` · soumise le ${formatDateTime(sheet.submittedAt)}` : ""}
          {sheet?.decidedAt && (status === "VALIDEE" || status === "A_REVOIR") ? ` · ${status === "VALIDEE" ? "validée" : "renvoyée"} le ${formatDateTime(sheet.decidedAt)}` : ""}
        </span>
      </div>
      {status === "A_REVOIR" && sheet?.decisionNote && <p role="status" className="rounded-xl bg-flame-50 px-4 py-3 text-flame-800"><span className="font-semibold">À revoir, selon le bureau :</span> {sheet.decisionNote}</p>}
      {status === "VALIDEE" && sheet?.decisionNote && <p className="rounded-xl bg-brand-50 px-4 py-3 text-brand-800"><span className="font-semibold">Commentaire du bureau :</span> {sheet.decisionNote}</p>}
      <p className="text-sm text-muted print:hidden">
        {budget ? `Budget ${activity.plan.year} en vigueur, dépenses ${activity.commission ? `de la commission ${activity.commission.name}` : "générales"} : ${formatAriary(budget.prevu)} prévus, reste ${formatAriary(budget.reste)}.` : `Aucun budget adopté pour ${activity.plan.year}.`}
        {totals.depenses > 0 && ` Dépenses de cette fiche : ${formatAriary(totals.depenses)}.`}
        {budget && totals.depenses > budget.reste && <span className="font-semibold text-flame-800"> Le devis dépasse le reste du budget : à discuter avec le bureau.</span>}
      </p>

      {a.canEdit ? <SheetForm activityId={activity.id} initial={content} /> : <SheetView s={content} />}

      {a.canSubmit && (
        <Card className="print:hidden">
          <h2 className="mb-1 text-xl font-bold">Soumettre au bureau exécutif</h2>
          <p className="mb-3 text-sm text-muted">{missing.length ? `À compléter avant de soumettre (puis « Enregistrer la fiche ») : ${missing.join(", ")}.` : "La fiche est complète. Enregistrez vos dernières modifications, puis soumettez-la : elle ne se modifie plus pendant la validation."}</p>
          <ActionForm action={submitSheetAction.bind(null, activity.id)} className="flex flex-col items-start gap-2">
            <SubmitButton>Soumettre la fiche au bureau</SubmitButton>
          </ActionForm>
        </Card>
      )}
      {a.canDecide && (
        <Card className="print:hidden">
          <h2 className="mb-1 text-xl font-bold">Décision du bureau exécutif</h2>
          <p className="mb-3 text-sm text-muted">« Valider la fiche » autorise le lancement de l'activité ; « Renvoyer à revoir » rend la fiche au responsable avec votre commentaire. Il est prévenu par e-mail.</p>
          {/* Deux boutons plutôt qu'une liste : après une erreur, le formulaire se remet à zéro et un choix « À revoir » serait perdu. */}
          <ActionForm action={decideSheetAction.bind(null, activity.id)}>
            <Textarea label="Commentaire (obligatoire pour « Renvoyer à revoir »)" name="note" maxLength={1000} className="[&_textarea]:min-h-20" />
            <span className="flex flex-wrap gap-3">
              <SubmitButton name="decision" value="VALIDEE">Valider la fiche</SubmitButton>
              <SubmitButton name="decision" value="A_REVOIR" variant="outline">Renvoyer à revoir</SubmitButton>
            </span>
          </ActionForm>
        </Card>
      )}
      {status === "SOUMISE" && !a.canDecide && <p className="text-muted print:hidden">La fiche est en cours de validation par le bureau exécutif.</p>}
      {a.canReopen && (
        <ActionForm action={reopenSheetAction.bind(null, activity.id)} className="flex flex-col items-start gap-2 print:hidden">
          <SubmitButton variant="outline" size="sm">Rouvrir la fiche pour la modifier</SubmitButton>
        </ActionForm>
      )}
    </>
  );
}
