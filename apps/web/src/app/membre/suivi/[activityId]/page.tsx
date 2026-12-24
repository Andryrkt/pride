import { notFound } from "next/navigation";
import { FollowUpPage } from "@/components/plan/evaluation-views";
import { FollowUpError, followUpAccess } from "@/lib/evaluation";
import { requireMember } from "@/lib/session";

/** Suivi d'une activité confiée au membre (responsable, appui, responsable de la commission). */
export default async function MemberFollowUpPage({ params }: { params: Promise<{ activityId: string }> }) {
  const v = await requireMember();
  const { activityId } = await params;
  const a = await followUpAccess(v, activityId).catch((e) => { if (e instanceof FollowUpError) notFound(); throw e; });
  if (!a.canView) notFound();
  return <FollowUpPage a={a} back={{ href: "/membre/fiches", label: "Mes activités" }} sheetHref={`/membre/fiches/${activityId}`} />;
}
