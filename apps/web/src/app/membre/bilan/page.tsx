import { PageTitle } from "@/components/site/app-shell";
import { YearTabs } from "@/components/finances/budget-views";
import { MemberBilan } from "@/components/plan/evaluation-views";
import { evaluationBoard } from "@/lib/evaluation";
import { requireMember } from "@/lib/session";

/** Bilan simple du plan d'action pour tous les membres. */
export default async function BilanPage({ searchParams }: { searchParams: Promise<{ annee?: string }> }) {
  await requireMember();
  const year = Number((await searchParams).annee) || new Date().getFullYear();
  const board = await evaluationBoard(year);
  return (
    <>
      <PageTitle title="Bilan des activités" sub="Ce que l'association a réalisé de son plan d'action, avec les résultats obtenus." />
      <YearTabs base="/membre/bilan" year={year} />
      {board.plan ? <MemberBilan board={board} /> : <p className="text-muted">Aucun plan d'action adopté pour {year}.</p>}
    </>
  );
}
