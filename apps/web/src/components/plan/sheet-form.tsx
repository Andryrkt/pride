"use client";
import { useActionState, useState, useTransition } from "react";
import { Plus, Trash2 } from "lucide-react";
import { formatAriary, projectSheetTotals, type ProjectSheet } from "@pride/shared";
import { saveSheetAction } from "@/app/membre/fiches/actions";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { FormMessage, Input, Select, Textarea } from "@/components/ui/field";
import { initialFormState } from "@/lib/utils";

type Step = ProjectSheet["steps"][number];
type Line = ProjectSheet["budget"][number];
const NEW_STEP: Step = { when: "", what: "", who: "" };
const NEW_LINE = { direction: "DEPENSE", label: "", quantity: "1", unitPrice: "" } as const;
type LineDraft = { direction: Line["direction"]; label: string; quantity: string; unitPrice: string };

/**
 * Formulaire de la fiche de projet : rubriques, étapes et devis ajoutés ligne par ligne, totaux calculés en direct.
 * Envoyé par `onSubmit` et non par `<form action>` : React 19 remet alors le formulaire à zéro après l'envoi, et la
 * liste « Sens » d'une ligne de recette réafficherait « Dépense » (l'état, lui, reste juste).
 */
export function SheetForm({ activityId, initial }: { activityId: string; initial: ProjectSheet }) {
  const [state, action] = useActionState(saveSheetAction.bind(null, activityId), initialFormState);
  const [pending, startTransition] = useTransition();
  const [s, setS] = useState(initial);
  const [lines, setLines] = useState<LineDraft[]>(initial.budget.map((l) => ({ ...l, quantity: String(l.quantity), unitPrice: String(l.unitPrice) })));
  const set = <K extends keyof ProjectSheet>(k: K, v: ProjectSheet[K]) => setS((x) => ({ ...x, [k]: v }));
  const err = (path: string) => state.errors?.[path];
  const budget = lines.map((l) => ({ direction: l.direction, label: l.label.trim(), quantity: Number(l.quantity.replace(",", ".")), unitPrice: Number(l.unitPrice) }));
  const totals = projectSheetTotals(budget.filter((l) => Number.isFinite(l.quantity) && Number.isFinite(l.unitPrice)));
  const text = (k: "context" | "objectives" | "audience" | "location" | "humanResources" | "materials" | "partners" | "indicators" | "risks", label: string, max: number, hint?: string, area = true) =>
    area ? (
      <Textarea label={label} name={k} maxLength={max} value={s[k]} onChange={(e) => set(k, e.target.value)} error={err(k)} hint={hint} className="[&_textarea]:min-h-24" />
    ) : (
      <Input label={label} name={k} maxLength={max} value={s[k]} onChange={(e) => set(k, e.target.value)} error={err(k)} hint={hint} />
    );

  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(e) => {
        e.preventDefault();
        const data = new FormData(e.currentTarget);
        startTransition(() => action(data));
      }}
    >
      <input type="hidden" name="sheet" value={JSON.stringify({ ...s, budget })} />
      <FormMessage state={state} />
      <Card className="flex flex-col gap-3">
        <h2 className="text-xl font-bold">1. Pourquoi ce projet ?</h2>
        {text("context", "Contexte et justification", 2000, "Le besoin constaté, ce qui motive l'activité.")}
        {text("objectives", "Objectifs", 2000, "Ce que l'activité veut changer, en quelques points.")}
      </Card>
      <Card className="flex flex-col gap-3">
        <h2 className="text-xl font-bold">2. Pour qui, où et quand ?</h2>
        <div className="grid gap-3 sm:grid-cols-2">
          {text("audience", "Public visé", 500, "Ex. : jeunes du quartier, membres, femmes chefs de famille…", false)}
          <Input label="Nombre de bénéficiaires attendu" name="beneficiaries" type="number" min={0} step={1} value={s.beneficiaries ?? ""} onChange={(e) => set("beneficiaries", e.target.value === "" ? null : Number(e.target.value))} error={err("beneficiaries")} />
          {text("location", "Lieu", 200, undefined, false)}
          <div className="grid grid-cols-2 gap-3">
            <Input label="Début" name="startsOn" type="date" value={s.startsOn} onChange={(e) => set("startsOn", e.target.value)} error={err("startsOn")} />
            <Input label="Fin" name="endsOn" type="date" value={s.endsOn} onChange={(e) => set("endsOn", e.target.value)} error={err("endsOn")} />
          </div>
        </div>
      </Card>
      <Card className="flex flex-col gap-3">
        <h2 className="text-xl font-bold">3. Déroulement</h2>
        <p className="text-sm text-muted">Les grandes étapes, de la préparation au bilan.</p>
        {s.steps.map((st, i) => (
          <fieldset key={i} className="grid gap-2 rounded-xl bg-paper p-3 sm:grid-cols-[160px_1fr_200px_auto] sm:items-end">
            <legend className="sr-only">Étape {i + 1}</legend>
            <Input label={`Quand (étape ${i + 1})`} name={`when-${i}`} id={`step-when-${i}`} maxLength={60} value={st.when} onChange={(e) => set("steps", s.steps.map((x, j) => (j === i ? { ...x, when: e.target.value } : x)))} error={err(`steps.${i}.when`)} placeholder="Ex. : 1re semaine de mars" />
            <Input label={`Quoi (étape ${i + 1})`} name={`what-${i}`} id={`step-what-${i}`} maxLength={300} value={st.what} onChange={(e) => set("steps", s.steps.map((x, j) => (j === i ? { ...x, what: e.target.value } : x)))} error={err(`steps.${i}.what`)} />
            <Input label={`Qui (étape ${i + 1})`} name={`who-${i}`} id={`step-who-${i}`} maxLength={120} value={st.who} onChange={(e) => set("steps", s.steps.map((x, j) => (j === i ? { ...x, who: e.target.value } : x)))} />
            <Button type="button" variant="ghost" size="sm" aria-label={`Retirer l'étape ${i + 1}`} onClick={() => set("steps", s.steps.filter((_, j) => j !== i))}><Trash2 className="size-4" aria-hidden /></Button>
          </fieldset>
        ))}
        {s.steps.length < 15 && <Button type="button" variant="outline" size="sm" className="self-start" onClick={() => set("steps", [...s.steps, NEW_STEP])}><Plus className="size-4" aria-hidden /> Ajouter une étape</Button>}
      </Card>
      <Card className="flex flex-col gap-3">
        <h2 className="text-xl font-bold">4. Moyens</h2>
        {text("humanResources", "Moyens humains", 1000, "Qui fait quoi : responsable, membres en appui, intervenants.")}
        {text("materials", "Moyens matériels", 1000, "Salle, matériel, transport…")}
        {text("partners", "Partenaires", 1000, "Organismes ou personnes qui apportent de l'aide.")}
      </Card>
      <Card className="flex flex-col gap-3">
        <h2 className="text-xl font-bold">5. Devis</h2>
        <p className="text-sm text-muted">Indicatif : rien n'est écrit dans la comptabilité. Les dépenses réelles passent toujours par une pièce de dépense.</p>
        {lines.map((l, i) => (
          <fieldset key={i} className="grid gap-2 rounded-xl bg-paper p-3 sm:grid-cols-[140px_1fr_110px_150px_120px_auto] sm:items-end">
            <legend className="sr-only">Ligne {i + 1}</legend>
            <Select label={`Sens (ligne ${i + 1})`} name={`dir-${i}`} id={`line-dir-${i}`} value={l.direction} onChange={(e) => setLines(lines.map((x, j) => (j === i ? { ...x, direction: e.target.value as Line["direction"] } : x)))}>
              <option value="DEPENSE">Dépense</option>
              <option value="RECETTE">Recette</option>
            </Select>
            <Input label={`Libellé (ligne ${i + 1})`} name={`label-${i}`} id={`line-label-${i}`} maxLength={120} value={l.label} onChange={(e) => setLines(lines.map((x, j) => (j === i ? { ...x, label: e.target.value } : x)))} error={err(`budget.${i}.label`)} />
            <Input label={`Quantité (ligne ${i + 1})`} name={`qty-${i}`} id={`line-qty-${i}`} inputMode="decimal" value={l.quantity} onChange={(e) => setLines(lines.map((x, j) => (j === i ? { ...x, quantity: e.target.value } : x)))} error={err(`budget.${i}.quantity`)} />
            <Input label={`Prix unitaire Ar (ligne ${i + 1})`} name={`price-${i}`} id={`line-price-${i}`} type="number" min={0} step={1} value={l.unitPrice} onChange={(e) => setLines(lines.map((x, j) => (j === i ? { ...x, unitPrice: e.target.value } : x)))} error={err(`budget.${i}.unitPrice`)} />
            <p className="pb-3 text-right font-semibold whitespace-nowrap">{Number.isFinite(budget[i]!.quantity * budget[i]!.unitPrice) ? formatAriary(Math.round(budget[i]!.quantity * budget[i]!.unitPrice)) : "—"}</p>
            <Button type="button" variant="ghost" size="sm" aria-label={`Retirer la ligne ${i + 1}`} onClick={() => setLines(lines.filter((_, j) => j !== i))}><Trash2 className="size-4" aria-hidden /></Button>
          </fieldset>
        ))}
        {lines.length < 30 && <Button type="button" variant="outline" size="sm" className="self-start" onClick={() => setLines([...lines, { ...NEW_LINE }])}><Plus className="size-4" aria-hidden /> Ajouter une ligne</Button>}
        <p className="font-bold" aria-live="polite">Dépenses : {formatAriary(totals.depenses)} · recettes : {formatAriary(totals.recettes)} · solde : {formatAriary(totals.solde)}</p>
      </Card>
      <Card className="flex flex-col gap-3">
        <h2 className="text-xl font-bold">6. Résultats et risques</h2>
        {text("indicators", "Résultats attendus et indicateurs", 1000, "Comment on saura que l'activité a réussi (ex. : 4 ateliers, 80 participants, 70 % satisfaits).")}
        {text("risks", "Risques et solutions", 1000, "Ce qui pourrait mal se passer, et comment y répondre.")}
      </Card>
      <Button type="submit" disabled={pending} className="self-start">{pending ? "Envoi…" : "Enregistrer la fiche"}</Button>
    </form>
  );
}
