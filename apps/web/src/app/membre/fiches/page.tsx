import Link from "next/link";
import { planPeriodLabel } from "@pride/shared";
import { PageTitle } from "@/components/site/app-shell";
import { Badge, Card } from "@/components/ui/card";
import { mySheets, SHEET_STATUS } from "@/lib/project-sheets";
import { requireMember } from "@/lib/session";

const ROLE = { RESPONSABLE: "Vous êtes responsable", APPUI: "Vous êtes en appui", COMMISSION: "Activité de votre commission" } as const;

/** Les fiches de projet des activités confiées au membre (ou de la commission qu'il dirige). */
export default async function MySheetsPage() {
  const v = await requireMember();
  const rows = await mySheets(v);
  return (
    <>
      <PageTitle title="Mes fiches de projet" sub="Préparez chaque activité qui vous est confiée (objectifs, public, déroulement, moyens, devis, résultats attendus) : le responsable soumet la fiche au bureau exécutif, qui la valide. Puis tenez son suivi : avancement, résultats obtenus, difficultés." />
      {rows.length === 0 ? (
        <p className="text-muted">Aucune activité du plan d'action ne vous est confiée pour le moment (voir « Organisation et missions »).</p>
      ) : (
        <Card className="p-0">
          <ul className="divide-y divide-line">
            {rows.map(({ activity: a, role }) => (
              <li key={a.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-4">
                <div>
                  <Link href={`/membre/fiches/${a.id}`} className="font-semibold text-brand-700 hover:underline">{a.title}</Link>
                  <p className="text-sm text-muted">{ROLE[role]} · plan d'action {a.plan.year} · {a.commission ? `Commission ${a.commission.name}` : "Bureau exécutif"} · {planPeriodLabel(a.startMonth, a.endMonth)}</p>
                </div>
                <span className="flex flex-wrap items-center gap-3">
                  <Badge tone={a.sheet ? SHEET_STATUS[a.sheet.status][1] : "gray"}>Fiche : {a.sheet ? SHEET_STATUS[a.sheet.status][0].toLowerCase() : "pas encore commencée"}</Badge>
                  {a.plan.status === "ADOPTE" && <Link href={`/membre/suivi/${a.id}`} className="text-sm font-semibold text-brand-700 hover:underline">Suivi de l'activité</Link>}
                </span>
              </li>
            ))}
          </ul>
        </Card>
      )}
    </>
  );
}
