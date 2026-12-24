"use server";
import { revalidatePath } from "next/cache";
import { projectSheetSchema } from "@pride/shared";
import { decideSheet, reopenSheet, saveSheet, SheetError, submitSheet } from "@/lib/project-sheets";
import { audit, requireMember } from "@/lib/session";
import type { FormState } from "@/lib/utils";

async function run(activityId: string, job: (v: Awaited<ReturnType<typeof requireMember>>) => Promise<string>): Promise<FormState> {
  let message: string;
  try {
    message = await job(await requireMember());
  } catch (e) {
    if (e instanceof SheetError) return { ok: false, message: e.message };
    throw e;
  }
  for (const p of ["/membre/fiches", `/membre/fiches/${activityId}`, "/dirigeants/fiches", `/dirigeants/fiches/${activityId}`]) revalidatePath(p);
  return { ok: true, message };
}

export async function saveSheetAction(activityId: string, _p: FormState, f: FormData): Promise<FormState> {
  let raw: unknown;
  try { raw = JSON.parse(String(f.get("sheet") ?? "")); } catch { return { ok: false, message: "Formulaire illisible : rechargez la page." }; }
  const parsed = projectSheetSchema.safeParse(raw);
  if (!parsed.success) {
    const errors: Record<string, string> = {};
    for (const i of parsed.error.issues) errors[i.path.join(".")] ??= i.message;
    return { ok: false, message: `Vérifiez les champs indiqués en rouge : ${[...new Set(Object.values(errors))].slice(0, 3).join(" ; ")}.`, errors };
  }
  return run(activityId, async (v) => {
    const { sheet } = await saveSheet(v, activityId, parsed.data);
    await audit(v.member.id, "fiche.enregistree", sheet.id, { activityId });
    return "Fiche enregistrée.";
  });
}

export async function submitSheetAction(activityId: string): Promise<FormState> {
  return run(activityId, async (v) => {
    const a = await submitSheet(v, activityId);
    await audit(v.member.id, "fiche.soumise", a.sheet!.id, { activityId });
    return "Fiche soumise au bureau exécutif : il est prévenu par e-mail.";
  });
}

export async function decideSheetAction(activityId: string, _p: FormState, f: FormData): Promise<FormState> {
  // Bouton cliqué ; sans décision explicite (ancien formulaire, envoi incomplet), rien n'est validé.
  const raw = String(f.get("decision") ?? "");
  if (raw !== "VALIDEE" && raw !== "A_REVOIR") return { ok: false, message: "Choisissez « Valider la fiche » ou « Renvoyer à revoir »." };
  const decision = raw;
  const note = String(f.get("note") ?? "").trim().slice(0, 1000);
  return run(activityId, async (v) => {
    const a = await decideSheet(v, activityId, decision, note);
    await audit(v.member.id, decision === "VALIDEE" ? "fiche.validee" : "fiche.a_revoir", a.sheet!.id, { activityId, note });
    return decision === "VALIDEE" ? "Fiche validée : le responsable est prévenu." : "Fiche renvoyée « à revoir » : le responsable est prévenu.";
  });
}

export async function reopenSheetAction(activityId: string): Promise<FormState> {
  return run(activityId, async (v) => {
    const a = await reopenSheet(v, activityId);
    await audit(v.member.id, "fiche.rouverte", a.sheet!.id, { activityId });
    return "Fiche rouverte : modifiez-la puis soumettez-la de nouveau au bureau.";
  });
}
