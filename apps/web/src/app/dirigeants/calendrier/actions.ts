"use server";
import { revalidatePath } from "next/cache";
import { addCalendarEntry, CalendarError, removeCalendarEntry } from "@/lib/calendar";
import { audit, canManageCalendar, requireMember } from "@/lib/session";
import type { FormState } from "@/lib/utils";

async function run(job: () => Promise<string>): Promise<FormState> {
  let message: string;
  try {
    message = await job();
  } catch (e) {
    if (e instanceof CalendarError) return { ok: false, message: e.message };
    throw e;
  }
  revalidatePath("/dirigeants/calendrier");
  revalidatePath("/membre/calendrier");
  return { ok: true, message };
}

async function manager() {
  const v = await requireMember();
  if (!canManageCalendar(v)) throw new CalendarError("Les rendez-vous du calendrier sont saisis par le bureau exécutif.");
  return v;
}

export async function addCalendarEntryAction(year: number, _p: FormState, f: FormData): Promise<FormState> {
  const text = (name: string, max: number) => String(f.get(name) ?? "").trim().slice(0, max);
  return run(async () => {
    const v = await manager();
    const e = await addCalendarEntry(
      year,
      { kind: text("kind", 50), title: text("title", 200), day: text("day", 10), endDay: text("endDay", 10) || null, location: text("location", 200), details: text("details", 1000), visibility: text("visibility", 20) === "DIRIGEANTS" ? "DIRIGEANTS" : "MEMBRES" },
      v.member.id,
    );
    await audit(v.member.id, "calendrier.ajout", e.id, { kind: e.kind, title: e.title, day: e.day, visibility: e.visibility });
    return "Rendez-vous ajouté au calendrier.";
  });
}

export async function removeCalendarEntryAction(id: string): Promise<FormState> {
  return run(async () => {
    const v = await manager();
    const e = await removeCalendarEntry(id);
    await audit(v.member.id, "calendrier.retrait", id, { kind: e.kind, title: e.title, day: e.day });
    return "Rendez-vous retiré.";
  });
}
