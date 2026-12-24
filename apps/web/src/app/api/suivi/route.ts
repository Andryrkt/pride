import { evaluationCsv } from "@/lib/evaluation";
import { getViewerFromRequest } from "@/lib/session";

/** Export du tableau de suivi et d'évaluation d'une année (CSV pour Excel) : dirigeants seulement. */
export async function GET(req: Request) {
  const v = await getViewerFromRequest(req);
  if (!v?.member || v.member.status !== "ACTIF" || !v.isDirigeant) return new Response("Accès refusé", { status: 403 });
  const year = Number(new URL(req.url).searchParams.get("annee")) || new Date().getFullYear();
  return new Response(await evaluationCsv(year), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="suivi-plan-pride-${year}.csv"`,
      "Cache-Control": "private, no-store",
    },
  });
}
