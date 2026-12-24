import { and, count, db, eq, gte, isNotNull, schema } from "@pride/db";
import { AppShell } from "@/components/site/app-shell";
import { requireMember } from "@/lib/session";
import { newPostsSince } from "@/lib/utils";
import { unreadForMember } from "@/lib/messaging";

export const dynamic = "force-dynamic";

export default async function MemberLayout({ children }: { children: React.ReactNode }) {
  const v = await requireMember();
  const m = v.member;
  const [[{ news }], convs, [{ tasks }]] = await Promise.all([
    db.select({ news: count() }).from(schema.posts).where(gte(schema.posts.publishedAt, newPostsSince())),
    db.query.conversations.findMany({ where: eq(schema.conversations.memberId, m.id) }),
    // Missions sur une activité du plan : le membre a des fiches de projet à préparer.
    db.select({ tasks: count() }).from(schema.missions).where(and(eq(schema.missions.memberId, m.id), isNotNull(schema.missions.activityId))),
  ]);
  return (
    <AppShell
      space="Espace membres"
      userName={`${m.firstNames} ${m.lastName.charAt(0)}.`}
      initials={(m.firstNames[0] ?? "") + (m.lastName[0] ?? "")}
      photo={m.photoKey ? `/api/photo/${m.id}?v=${encodeURIComponent(m.photoKey)}` : null}
      nav={[
        { items: [{ href: "/membre", label: "Tableau de bord" }] },
        {
          title: "Mon adhésion",
          items: [
            { href: "/membre/cotisations", label: "Mes cotisations" },
            { href: "/membre/messages", label: "Messagerie", badge: convs.filter(unreadForMember).length },
            { href: "/membre/actualites", label: "Actualités", badge: news },
          ],
        },
        {
          title: "Apprendre et participer",
          items: [
            { href: "/membre/formations", label: "Apprendre", also: ["/membre/ressources", "/membre/discipline", "/membre/mon-budget"] },
            { href: "/membre/competences", label: "Compétences et commissions" },
            { href: "/membre/ag", label: "Assemblée générale" },
          ],
        },
        {
          title: "L'association",
          items: [
            { href: "/membre/plan-action", label: "Plan d'action" },
            { href: "/membre/calendrier", label: "Calendrier" },
            { href: "/membre/organisation", label: "Organisation et missions" },
            { href: "/membre/bilan", label: "Bilan des activités" },
          ],
        },
      ]}
      extra={[
        ...(v.isDirigeant ? [{ href: "/dirigeants", label: "Espace dirigeants" }] : []),
        ...(v.isDirigeant || v.isComptable ? [{ href: "/finances", label: "Finances" }] : []),
        ...(v.commissionIds.length ? [{ href: "/membre/budget", label: "Budget de ma commission" }] : []),
        ...(tasks || v.commissionIds.length ? [{ href: "/membre/fiches", label: "Mes fiches de projet" }] : []),
      ]}
    >
      {children}
    </AppShell>
  );
}
