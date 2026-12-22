"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { authClient } from "@/lib/auth-client";
import { ACTIVITY_PING, IDLE_TIMEOUT, IDLE_WARNING } from "@/lib/idle";
import { Button } from "@/components/ui/button";

/** Dernière activité, partagée entre les onglets : un membre actif dans un onglet n'est pas déconnecté par un autre. */
const KEY = "pride:derniere-activite";
const EVENTS = ["mousemove", "mousedown", "keydown", "wheel", "touchstart", "scroll"] as const;

/**
 * Déconnexion automatique après 15 minutes sans activité (souris, clavier, toucher, défilement).
 * Avertit une minute avant, avec un bouton « Rester connecté ». Le serveur vérifie aussi l'inactivité (lib/session.ts),
 * pour le cas où l'onglet a été fermé ou l'ordinateur mis en veille.
 */
export function IdleLogout() {
  const [remaining, setRemaining] = useState<number | null>(null);
  const lastWrite = useRef(0);
  const lastPing = useRef(0);
  const leaving = useRef(false);

  const logout = useCallback(async () => {
    if (leaving.current) return;
    leaving.current = true;
    await authClient.signOut().catch(() => {});
    window.location.assign(`/connexion?erreur=inactivite&suite=${encodeURIComponent(window.location.pathname)}`);
  }, []);

  const activity = useCallback(
    (force = false) => {
      const now = Date.now();
      // Écriture au plus toutes les 5 secondes : « mousemove » arrive des dizaines de fois par seconde.
      if (force || now - lastWrite.current > 5_000) {
        lastWrite.current = now;
        localStorage.setItem(KEY, String(now));
      }
      if (force || now - lastPing.current > ACTIVITY_PING) {
        lastPing.current = now;
        fetch("/api/activite", { method: "POST" })
          .then((r) => {
            if (r.status === 401) void logout();
          })
          .catch(() => {});
      }
    },
    [logout],
  );

  useEffect(() => {
    // La page vient d'être servie : le serveur a déjà noté l'activité.
    const start = Date.now();
    lastPing.current = start;
    lastWrite.current = start;
    localStorage.setItem(KEY, String(start));

    const onActivity = () => activity();
    for (const e of EVENTS) window.addEventListener(e, onActivity, { passive: true, capture: true });
    const timer = window.setInterval(() => {
      const left = (Number(localStorage.getItem(KEY)) || start) + IDLE_TIMEOUT - Date.now();
      if (left <= 0) logout();
      else setRemaining(left <= IDLE_WARNING ? Math.ceil(left / 1000) : null);
    }, 1_000);
    return () => {
      for (const e of EVENTS) window.removeEventListener(e, onActivity, { capture: true });
      window.clearInterval(timer);
    };
  }, [activity, logout]);

  if (remaining === null) return null;
  return (
    <div role="alertdialog" aria-live="assertive" aria-labelledby="idle-title" className="fixed inset-x-4 bottom-4 z-50 mx-auto flex max-w-lg flex-col gap-3 rounded-2xl border border-line bg-white p-5 shadow-xl print:hidden">
      <p id="idle-title" className="font-bold">Vous allez être déconnecté</p>
      <p className="text-[15px] text-[#3a4740]">
        Sans activité, vous serez déconnecté dans <strong>{remaining} s</strong>, pour protéger votre compte.
      </p>
      <Button type="button" className="self-start" onClick={() => activity(true)}>
        Rester connecté
      </Button>
    </div>
  );
}
