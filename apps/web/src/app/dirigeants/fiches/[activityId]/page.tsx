import { notFound } from "next/navigation";
import { SheetPage } from "@/components/plan/sheet-views";
import { emptySheet, SheetError, sheetAccess } from "@/lib/project-sheets";
import { requireDirigeant } from "@/lib/session";

/** Fiche de projet d'une activité, côté dirigeants : lecture, validation par le bureau (qui peut aussi la compléter). */
export default async function LeaderSheetPage({ params }: { params: Promise<{ activityId: string }> }) {
  const v = await requireDirigeant();
  const { activityId } = await params;
  const a = await sheetAccess(v, activityId).catch((e) => { if (e instanceof SheetError) notFound(); throw e; });
  return <SheetPage a={a} back={{ href: `/dirigeants/fiches?annee=${a.activity.plan.year}`, label: "Toutes les fiches" }} content={a.sheet?.content ?? emptySheet(a.activity.expectedResult)} />;
}
