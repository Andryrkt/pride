import { notFound, redirect } from "next/navigation";
import { SheetPage } from "@/components/plan/sheet-views";
import { emptySheet, SheetError, sheetAccess } from "@/lib/project-sheets";
import { requireMember } from "@/lib/session";

/** Fiche de projet d'une activité, côté membre : le responsable et les membres en appui la préparent. */
export default async function MemberSheetPage({ params }: { params: Promise<{ activityId: string }> }) {
  const v = await requireMember();
  const { activityId } = await params;
  const a = await sheetAccess(v, activityId).catch((e) => { if (e instanceof SheetError) notFound(); throw e; });
  if (!a.canView) redirect("/membre/fiches");
  return <SheetPage a={a} back={{ href: "/membre/fiches", label: "Mes fiches de projet" }} content={a.sheet?.content ?? emptySheet(a.activity.expectedResult)} />;
}
