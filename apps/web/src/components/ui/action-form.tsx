"use client";
import { useActionState, useEffect, useRef, useTransition } from "react";
import { FormMessage } from "./field";
import { FormPending } from "./submit-button";
import { initialFormState, type FormState } from "@/lib/utils";

/**
 * Formulaire relié à une Server Action, avec message de retour.
 * Envoyé à la main, et non par `<form action>` : React 19 remet alors le formulaire à zéro après chaque envoi, même
 * refusé, et le membre perdait ce qu'il avait saisi ou choisi (une liste déroulante revenait à son premier choix).
 * Ici, après une erreur, tout reste tel quel ; après une réussite, le formulaire est vidé comme avant.
 */
export function ActionForm({ action, children, className }: { action: (prev: FormState, data: FormData) => Promise<FormState>; children: React.ReactNode; className?: string }) {
  const [state, formAction] = useActionState(action, initialFormState);
  const [pending, startTransition] = useTransition();
  const form = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state !== initialFormState && state.ok) form.current?.reset();
  }, [state]);
  return (
    <form
      ref={form}
      className={className ?? "flex flex-col gap-4"}
      onSubmit={(e) => {
        e.preventDefault();
        if (pending) return;
        const data = new FormData(e.currentTarget);
        // Le bouton cliqué (ex. « Valider » ou « Renvoyer à revoir ») n'est pas dans FormData : on l'ajoute.
        const submitter = (e.nativeEvent as SubmitEvent).submitter;
        if ((submitter instanceof HTMLButtonElement || submitter instanceof HTMLInputElement) && submitter.name) data.append(submitter.name, submitter.value);
        startTransition(() => formAction(data));
      }}
    >
      <FormPending.Provider value={pending}>
        <FormMessage state={state} />
        {children}
      </FormPending.Provider>
    </form>
  );
}
