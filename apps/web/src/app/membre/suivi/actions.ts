"use server";
import { revalidatePath } from "next/cache";
import { APPRAISALS, type Appraisal, type FollowUpStatus } from "@pride/shared";
import { appraiseActivity, FollowUpError, saveFollowUp } from "@/lib/evaluation";
import { audit, requireMember } from "@/lib/session";
import type { FormState } from "@/lib/utils";

async function run(activityId: string, job: (v: Awaited<ReturnType<typeof requireMember>>) => Promise<string>): Promise<FormState> {
  let message: string;
  try {
    message = await job(await requireMember());
  } catch (e) {
    if (e instanceof FollowUpError) return { ok: false, message: e.message };
    throw e;
  }
  for (const p of ["/dirigeants/suivi", `/dirigeants/suivi/${activityId}`, `/membre/suivi/${activityId}`, "/membre/bilan", "/membre/fiches"]) revalidatePath(p);
  return { ok: true, message };
}

const num = (f: FormData, k: string) => {
  const v = String(f.get(k) ?? "").trim();
  return v === "" ? null : Number(v);
};

export async function saveFollowUpAction(activityId: string, _p: FormState, f: FormData): Promise<FormState> {
  const text = (k: string, max: number) => String(f.get(k) ?? "").trim().slice(0, max);
  return run(activityId, async (v) => {
    const { row, clearedAppraisal } = await saveFollowUp(v, activityId, {
      status: text("status", 20) as FollowUpStatus,
      progress: num(f, "progress") ?? 0,
      doneOn: text("doneOn", 10) || null,
      participants: num(f, "participants"),
      results: text("results", 2000),
      difficulties: text("difficulties", 2000),
      lessons: text("lessons", 2000),
    });
    await audit(v.member.id, "suivi.mis_a_jour", row.id, { activityId, status: row.status, progress: row.progress });
    return `Suivi enregistré.${clearedAppraisal ? " L'activité n'est plus terminée : l'appréciation du bureau est retirée." : ""}`;
  });
}

export async function appraiseAction(activityId: string, _p: FormState, f: FormData): Promise<FormState> {
  // Un bouton par appréciation (pas de liste qui se remettrait à zéro après une erreur).
  const appraisal = String(f.get("appraisal") ?? "");
  if (!(appraisal in APPRAISALS)) return { ok: false, message: "Choisissez une appréciation." };
  const note = String(f.get("note") ?? "").trim().slice(0, 1000);
  return run(activityId, async (v) => {
    const row = await appraiseActivity(v, activityId, appraisal as Appraisal, note);
    await audit(v.member.id, "suivi.appreciation", row.id, { activityId, appraisal, note });
    return `Appréciation enregistrée : ${APPRAISALS[appraisal as Appraisal].toLowerCase()}.`;
  });
}
