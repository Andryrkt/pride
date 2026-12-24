import Link from "next/link";
import { planPeriodLabel } from "@pride/shared";
import { PageTitle } from "@/components/site/app-shell";
import { YearTabs } from "@/components/finances/budget-views";
import { Badge, Card } from "@/components/ui/card";
import { SHEET_STATUS, sheetsOverview } from "@/lib/project-sheets";
import { requireDirigeant } from "@/lib/session";

/** Fiches de projet de l'année : une par activité du plan adopté, avec son état. */
export default async function SheetsPage({ searchParams }: { searchParams: Promise<{ annee?: string }> }) {
  await requireDirigeant();
  const year = Number((await searchParams).annee) || new Date().getFullYear();
  const { plan, rows } = await sheetsOverview(year);
  const count = (s: keyof typeof SHEET_STATUS | null) => rows.filter((r) => (r.sheet?.status ?? null) === s).length;
  return (
    <>
      <PageTitle title="Fiches de projet" sub="Chaque activité du plan d'action est préparée dans une fiche par son responsable, puis validée par le bureau exécutif avant d'être lancée." />
      <YearTabs base="/dirigeants/fiches" year={year} />
      {!plan ? (
        <p className="text-muted">Aucun plan d'action adopté pour {year}.</p>
      ) : (
        <>
          <p className="text-muted">{rows.length} activité(s) : {count("VALIDEE")} validée(s), {count("SOUMISE")} à valider, {count("A_REVOIR")} à revoir, {count("BROUILLON")} en préparation, {count(null)} pas encore commencée(s).</p>
          <Card className="overflow-x-auto p-0">
            <table className="w-full min-w-170 text-left text-[14.5px]">
              <thead className="bg-paper text-xs tracking-wider text-muted uppercase">
                <tr><th className="px-4 py-3">Activité</th><th>Porté par</th><th>Responsable</th><th className="px-4">Fiche</th></tr>
              </thead>
              <tbody>
                {rows.map(({ activity: a, sheet, responsable }) => (
                  <tr key={a.id} className="border-t border-line align-top">
                    <td className="px-4 py-3"><Link href={`/dirigeants/fiches/${a.id}`} className="font-semibold text-brand-700 hover:underline">{a.title}</Link><br /><span className="text-sm text-muted">{planPeriodLabel(a.startMonth, a.endMonth)}</span></td>
                    <td className="py-3">{a.commission ? `Commission ${a.commission.name}` : "Bureau exécutif"}</td>
                    <td className="py-3">{responsable ? `${responsable.firstNames} ${responsable.lastName}` : <span className="text-flame-800">à désigner</span>}</td>
                    <td className="px-4 py-3"><Badge tone={sheet ? SHEET_STATUS[sheet.status][1] : "gray"}>{sheet ? SHEET_STATUS[sheet.status][0] : "Pas encore commencée"}</Badge></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>
        </>
      )}
    </>
  );
}
