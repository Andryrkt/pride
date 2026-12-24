"use client";
import { useActionState, useState, useTransition } from "react";
import { FOLLOW_UP_STATUS, type FollowUpStatus } from "@pride/shared";
import { saveFollowUpAction } from "@/app/membre/suivi/actions";
import { Card } from "@/components/ui/card";
import { FormMessage, Input, Select, Textarea } from "@/components/ui/field";
import { Button } from "@/components/ui/button";
import { initialFormState } from "@/lib/utils";

export type FollowUpValues = { status: FollowUpStatus; progress: number; doneOn: string; participants: string; results: string; difficulties: string; lessons: string };

/**
 * Mise à jour du suivi : champs contrôlés, envoyés par `onSubmit` et non par `<form action>`, car React 19 remet alors
 * le formulaire à zéro après l'envoi et une liste déroulante contrôlée reviendrait à sa valeur de départ.
 */
export function FollowUpForm({ activityId, initial }: { activityId: string; initial: FollowUpValues }) {
  const [state, action] = useActionState(saveFollowUpAction.bind(null, activityId), initialFormState);
  const [pending, startTransition] = useTransition();
  const [f, setF] = useState(initial);
  const set = <K extends keyof FollowUpValues>(k: K, v: FollowUpValues[K]) => setF((x) => ({ ...x, [k]: v }));
  const done = f.status === "REALISEE";
  const fixedProgress = done || f.status === "A_VENIR";
  return (
    <Card>
      <h2 className="mb-1 text-xl font-bold">Mettre à jour le suivi</h2>
      <p className="mb-3 text-sm text-muted">À chaque étape importante, et à la fin de l'activité : ce qui a été fait, les résultats, les difficultés.</p>
      <form
        className="flex flex-col gap-3"
        onSubmit={(e) => {
          e.preventDefault();
          const data = new FormData(e.currentTarget);
          startTransition(() => action(data));
        }}
      >
        <FormMessage state={state} />
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Select label="État" name="status" value={f.status} onChange={(e) => { const s = e.target.value as FollowUpStatus; setF((x) => ({ ...x, status: s, progress: s === "REALISEE" ? 100 : s === "A_VENIR" ? 0 : x.progress, doneOn: s === "REALISEE" ? x.doneOn : "" })); }}>
            {(Object.keys(FOLLOW_UP_STATUS) as FollowUpStatus[]).map((s) => <option key={s} value={s}>{FOLLOW_UP_STATUS[s]}</option>)}
          </Select>
          <Input label="Avancement (%)" name="progress" type="number" min={0} max={100} step={5} value={f.progress} readOnly={fixedProgress} onChange={(e) => set("progress", Number(e.target.value))} hint={fixedProgress ? "Fixé par l'état." : undefined} />
          <Input label="Réalisée le" name="doneOn" type="date" value={f.doneOn} disabled={!done} required={done} onChange={(e) => set("doneOn", e.target.value)} hint={done ? undefined : "Quand l'activité est réalisée."} />
          <Input label="Participants" name="participants" type="number" min={0} step={1} value={f.participants} onChange={(e) => set("participants", e.target.value)} />
        </div>
        <Textarea label="Résultats obtenus" name="results" maxLength={2000} value={f.results} onChange={(e) => set("results", e.target.value)} hint="Comparés aux résultats attendus : chiffres, réalisations, retours des participants." className="[&_textarea]:min-h-24" />
        <div className="grid gap-3 sm:grid-cols-2">
          <Textarea label="Difficultés rencontrées" name="difficulties" maxLength={2000} value={f.difficulties} onChange={(e) => set("difficulties", e.target.value)} className="[&_textarea]:min-h-20" />
          <Textarea label="Leçons et recommandations" name="lessons" maxLength={2000} value={f.lessons} onChange={(e) => set("lessons", e.target.value)} hint="Ce qu'il faudra refaire ou changer l'an prochain." className="[&_textarea]:min-h-20" />
        </div>
        <Button type="submit" disabled={pending} className="self-start">{pending ? "Envoi…" : "Enregistrer le suivi"}</Button>
      </form>
    </Card>
  );
}
