import { PageTitle } from "@/components/site/app-shell";
import { YearTabs } from "@/components/finances/budget-views";
import { EvaluationTable, SummaryTiles } from "@/components/plan/evaluation-views";
import { PrintButton } from "@/components/ag/print-button";
import { evaluationBoard } from "@/lib/evaluation";
import { requireDirigeant } from "@/lib/session";

/** Tableau de suivi et d'évaluation du plan d'action adopté de l'année. */
export default async function EvaluationPage({ searchParams }: { searchParams: Promise<{ annee?: string }> }) {
  await requireDirigeant();
  const year = Number((await searchParams).annee) || new Date().getFullYear();
  const board = await evaluationBoard(year);
  return (
    <>
      <PageTitle title="Suivi et évaluation" sub="Pour chaque activité du plan d'action : où elle en est, ce qui a été réalisé par rapport au prévu, ce qu'elle a coûté, et l'appréciation du bureau exécutif. Base du rapport d'activité présenté à l'AG.">
        {board.plan && (
          <span className="flex flex-wrap gap-2 print:hidden">
            <a href={`/api/suivi?annee=${year}`} className="inline-flex min-h-10 items-center rounded-full px-4 text-sm font-semibold ring-[1.5px] ring-[#c3ccc5] ring-inset">Exporter (CSV)</a>
            <PrintButton />
          </span>
        )}
      </PageTitle>
      <YearTabs base="/dirigeants/suivi" year={year} />
      {!board.plan ? (
        <p className="text-muted">Aucun plan d'action adopté pour {year}.</p>
      ) : (
        <>
          <SummaryTiles summary={board.summary} money={board.money} />
          <p className="text-sm text-muted">Le suivi est tenu par le responsable de chaque activité et les membres en appui (ou le bureau). « Dépensé » = pièces de dépense payées rattachées à l'activité ; « engagé » = pièces en cours de visa. Participants / bénéficiaires prévus par la fiche de projet.</p>
          <EvaluationTable board={board} linkBase="/dirigeants/suivi" />
        </>
      )}
    </>
  );
}
