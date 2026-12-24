import { asc, db, inArray, schema } from "@pride/db";
import { PageTitle } from "@/components/site/app-shell";
import { YearTabs } from "@/components/finances/budget-views";
import { MissionsBoard, MyMissions, OrgChart } from "@/components/plan/org-views";
import { assignableMembers, missionsOf, myMissions, orgChart } from "@/lib/missions";
import { canAssignMission, requireMember } from "@/lib/session";

/** Organisation (membres) : organigramme, « Mes missions » ; et pour un responsable de commission, les missions de sa commission. */
export default async function MemberOrgPage({ searchParams }: { searchParams: Promise<{ annee?: string }> }) {
  const v = await requireMember();
  const year = Number((await searchParams).annee) || new Date().getFullYear();
  const leads = v.commissionIds.length > 0;
  const [org, mine] = await Promise.all([orgChart(year), myMissions(v.member.id)]);

  let board = null;
  if (leads) {
    const by = { memberId: v.member.id, isBureau: false, commissionIds: v.commissionIds };
    const [all, commissions] = await Promise.all([missionsOf(year), db.query.commissions.findMany({ where: inArray(schema.commissions.id, v.commissionIds), orderBy: asc(schema.commissions.name) })]);
    const lists = new Map(await Promise.all(commissions.map(async (c) => [c.id, await assignableMembers(by, c.id)] as const)));
    const mineOnly = (c: string | null) => !!c && v.commissionIds.includes(c);
    board = (
      <MissionsBoard
        board={{ ...all, activities: all.activities.filter((a) => mineOnly(a.commissionId)), free: all.free.filter((m) => mineOnly(m.commissionId)) }}
        year={year}
        canAssign={(c) => mineOnly(c) && canAssignMission(v, c)}
        assignable={(c) => (c ? lists.get(c) ?? [] : [])}
        commissions={commissions}
      />
    );
  }

  return (
    <>
      <PageTitle title="Organisation" sub="Qui fait quoi dans PRIDe, et les missions qui vous sont confiées." />
      <section className="flex flex-col gap-3">
        <h2 className="text-2xl font-bold">Mes missions</h2>
        <MyMissions missions={mine} />
      </section>
      {board && (
        <section id="missions" className="flex flex-col gap-3">
          <h2 className="text-2xl font-bold">Missions de ma commission</h2>
          <YearTabs base="/membre/organisation" year={year} />
          <p className="text-muted">Vous attribuez les missions des activités de votre commission aux membres de votre équipe ; chacun est prévenu par e-mail.</p>
          {board}
        </section>
      )}
      <section className="flex flex-col gap-3">
        <h2 className="text-2xl font-bold">Organigramme</h2>
        <OrgChart org={org} year={year} />
      </section>
    </>
  );
}
