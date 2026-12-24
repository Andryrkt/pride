"use server";
import { revalidatePath } from "next/cache";
import { addFreeMission, assignActivity, MissionError, removeMission, type Assigner } from "@/lib/missions";
import { audit, requireMember } from "@/lib/session";
import type { FormState } from "@/lib/utils";

async function run(job: (by: Assigner, actorId: string) => Promise<string>): Promise<FormState> {
  let message: string;
  try {
    const v = await requireMember();
    if (!v.isBureau && !v.commissionIds.length) throw new MissionError("Les missions sont attribuées par le bureau exécutif et les responsables de commission.");
    message = await job({ memberId: v.member.id, isBureau: v.isBureau, commissionIds: v.commissionIds }, v.member.id);
  } catch (e) {
    if (e instanceof MissionError) return { ok: false, message: e.message };
    throw e;
  }
  revalidatePath("/dirigeants/organigramme");
  revalidatePath("/membre/organisation");
  return { ok: true, message };
}

const text = (f: FormData, name: string, max: number) => String(f.get(name) ?? "").trim().slice(0, max);

export async function assignActivityAction(activityId: string, _p: FormState, f: FormData): Promise<FormState> {
  return run(async (by, actorId) => {
    const memberId = text(f, "memberId", 100);
    if (!memberId) throw new MissionError("Choisissez un membre.");
    const role = text(f, "role", 20) === "APPUI" ? "APPUI" : "RESPONSABLE";
    const { mission, replaced, member } = await assignActivity(activityId, memberId, role, by);
    await audit(actorId, "mission.activite", mission.id, { activityId, memberId, role, replaced });
    return `${member.firstNames} ${member.lastName} : ${role === "RESPONSABLE" ? "responsable" : "en appui"}${replaced ? " (remplace le responsable précédent)" : ""}. Un e-mail l'a prévenu(e).`;
  });
}

export async function addFreeMissionAction(year: number, _p: FormState, f: FormData): Promise<FormState> {
  return run(async (by, actorId) => {
    const { mission, member } = await addFreeMission(
      year,
      { memberId: text(f, "memberId", 100), title: text(f, "title", 200), description: text(f, "description", 1000), commissionId: text(f, "commissionId", 100) || null, startsOn: text(f, "startsOn", 10) || null, endsOn: text(f, "endsOn", 10) || null },
      by,
    );
    await audit(actorId, "mission.libre", mission.id, { memberId: member.id, title: mission.title, commissionId: mission.commissionId });
    return `Mission confiée à ${member.firstNames} ${member.lastName}. Un e-mail l'a prévenu(e).`;
  });
}

export async function removeMissionAction(id: string): Promise<FormState> {
  return run(async (by, actorId) => {
    const m = await removeMission(id, by);
    await audit(actorId, "mission.retrait", id, { memberId: m.memberId, activityId: m.activityId, title: m.title, role: m.role });
    return "Mission retirée.";
  });
}
