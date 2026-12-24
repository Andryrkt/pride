import { asc, db, schema } from "@pride/db";
import { PageTitle } from "@/components/site/app-shell";
import { YearTabs } from "@/components/finances/budget-views";
import { MissionsBoard, OrgChart } from "@/components/plan/org-views";
import { assignableMembers, missionsOf, orgChart } from "@/lib/missions";
import { canAssignMission, requireDirigeant } from "@/lib/session";

/** Organigramme et responsabilités : qui fait quoi, et les missions confiées aux membres pour l'année. */
export default async function OrgPage({ searchParams }: { searchParams: Promise<{ annee?: string }> }) {
  const v = await requireDirigeant();
  const year = Number((await searchParams).annee) || new Date().getFullYear();
  const by = { memberId: v.member.id, isBureau: v.isBureau, commissionIds: v.commissionIds };
  const [org, board, commissions] = await Promise.all([orgChart(year), missionsOf(year), db.query.commissions.findMany({ orderBy: asc(schema.commissions.name) })]);
  // Membres proposés, commission par commission (le bureau voit tous les membres actifs).
  const keys = [null, ...commissions.map((c) => c.id)].filter((c) => canAssignMission(v, c));
  const lists = new Map(await Promise.all(keys.map(async (k) => [k ?? "", await assignableMembers(by, k)] as const)));
  const unassigned = board.activities.filter((a) => !a.responsable).length;

  return (
    <>
      <PageTitle title="Organigramme et responsabilités" sub="Qui fait quoi dans l'association, et les missions confiées aux membres : responsable et appuis de chaque activité du plan d'action, missions hors plan." />
      <section className="flex flex-col gap-3">
        <h2 className="text-2xl font-bold">Organigramme</h2>
        <OrgChart org={org} year={year} />
      </section>
      <section id="missions" className="flex flex-col gap-3">
        <h2 className="text-2xl font-bold">Missions</h2>
        <YearTabs base="/dirigeants/organigramme" year={year} />
        <p className="text-muted">
          Le bureau exécutif attribue toutes les missions ; un responsable de commission attribue celles de sa commission aux membres de son équipe (depuis son espace membre). Le membre est prévenu par e-mail.
          {board.plan && ` ${unassigned ? `${unassigned} activité(s) sans responsable.` : "Chaque activité a un responsable."}`}
        </p>
        <MissionsBoard board={board} year={year} canAssign={(c) => canAssignMission(v, c)} assignable={(c) => lists.get(c ?? "") ?? []} commissions={commissions} />
      </section>
    </>
  );
}
