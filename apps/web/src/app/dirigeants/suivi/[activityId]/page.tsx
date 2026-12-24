import { notFound } from "next/navigation";
import { FollowUpPage } from "@/components/plan/evaluation-views";
import { FollowUpError, followUpAccess } from "@/lib/evaluation";
import { requireDirigeant } from "@/lib/session";

/** Suivi d'une activité côté dirigeants : lecture, mise à jour par le bureau, appréciation. */
export default async function LeaderFollowUpPage({ params }: { params: Promise<{ activityId: string }> }) {
  const v = await requireDirigeant();
  const { activityId } = await params;
  const a = await followUpAccess(v, activityId).catch((e) => { if (e instanceof FollowUpError) notFound(); throw e; });
  return <FollowUpPage a={a} back={{ href: `/dirigeants/suivi?annee=${a.activity.plan.year}`, label: "Tableau de suivi" }} sheetHref={`/dirigeants/fiches/${activityId}`} />;
}
