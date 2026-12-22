import "server-only";
import { notFound } from "next/navigation";
import { GUIDES, isGuide, type GuideAccess } from "@/content/guides";
import { requireDirigeant, requireFinances, type Viewer } from "./session";

/** Le guide est-il ouvert à cet utilisateur ? Dirigeants : dirigeants connectés ; Finances : comptable et dirigeants. */
export function canReadGuide(access: GuideAccess, v: Viewer) {
  if (access === "dirigeants") return Boolean(v?.isDirigeant);
  if (access === "finances") return Boolean(v?.isDirigeant || v?.isComptable);
  return true;
}

/** Guide demandé dans l'adresse ; renvoie vers la connexion (ou l'espace membre) si le guide est réservé. */
export async function guideFor(key: string) {
  if (!isGuide(key)) notFound();
  const guide = GUIDES[key];
  if (guide.acces === "dirigeants") await requireDirigeant();
  if (guide.acces === "finances") await requireFinances();
  return { key, ...guide };
}
