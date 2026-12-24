"use client";
import { createContext, useContext } from "react";
import { useFormStatus } from "react-dom";
import { Button } from "./button";

/** Envoi en cours d'un formulaire envoyé à la main (`ActionForm`), que `useFormStatus` ne voit pas. */
export const FormPending = createContext(false);

export function SubmitButton({ children, pendingLabel = "Envoi…", ...props }: React.ComponentProps<typeof Button> & { pendingLabel?: string }) {
  const { pending: native } = useFormStatus();
  const manual = useContext(FormPending);
  const pending = native || manual;
  return (
    <Button type="submit" disabled={pending} {...props}>
      {pending ? pendingLabel : children}
    </Button>
  );
}
