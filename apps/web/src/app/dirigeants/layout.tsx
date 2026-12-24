import { and, count, db, eq, inArray, ne, schema } from "@pride/db";
import { ROLE_LABELS } from "@pride/shared";
import { AppShell } from "@/components/site/app-shell";
import { unreadForStaff } from "@/lib/messaging";
import { requireDirigeant } from "@/lib/session";

export const dynamic = "force-dynamic";

export default async function DirigeantsLayout({ children }: { children: React.ReactNode }) {
  const v = await requireDirigeant();
  const [[{ n }], [{ aids }], [{ offers }], [{ ideas }], [{ bugs }], [{ joins }], convs, [{ sheets }]] = await Promise.all([
    db.select({ n: count() }).from(schema.applications).where(inArray(schema.applications.status, ["SOUMISE", "ENTRETIEN", "VOTE_CA", "AGREEE"])),
    db.select({ aids: count() }).from(schema.solidarityRequests).where(eq(schema.solidarityRequests.status, "DEMANDEE")),
    db.select({ offers: count() }).from(schema.offers).where(eq(schema.offers.status, "PROPOSEE")),
    db.select({ ideas: count() }).from(schema.proposals).where(eq(schema.proposals.status, "RECUE")),
    db.select({ bugs: count() }).from(schema.tickets).where(eq(schema.tickets.status, "NOUVEAU")),
    db.select({ joins: count() }).from(schema.commissionRequests).where(eq(schema.commissionRequests.status, "DEMANDEE")),
    db.query.conversations.findMany({ where: and(ne(schema.conversations.recipient, "ASSISTANT"), eq(schema.conversations.lastSender, "MEMBRE")) }),
    db.select({ sheets: count() }).from(schema.projectSheets).where(eq(schema.projectSheets.status, "SOUMISE")),
  ]);
  return (
    <AppShell
      dark
      space="Espace dirigeants"
      userName={ROLE_LABELS[v.roles[0]!]}
      initials={(v.member.firstNames[0] ?? "") + (v.member.lastName[0] ?? "")}
      photo={v.member.photoKey ? `/api/photo/${v.member.id}?v=${encodeURIComponent(v.member.photoKey)}` : null}
      nav={[
        { items: [{ href: "/dirigeants", label: "Tableau de bord" }] },
        {
          title: "Membres",
          items: [
            { href: "/dirigeants/adhesions", label: "Agrément des adhésions", badge: n },
            { href: "/dirigeants/membres", label: "Registre des membres" },
            { href: "/dirigeants/commissions", label: "Commissions", badge: joins },
            { href: "/dirigeants/solidarite", label: "Solidarité", badge: aids },
          ],
        },
        {
          title: "Échanges avec les membres",
          items: [
            { href: "/dirigeants/messages", label: "Messagerie", badge: convs.filter(unreadForStaff).length },
            { href: "/dirigeants/offres", label: "Offres des membres", badge: offers },
            { href: "/dirigeants/propositions", label: "Propositions des membres", badge: ideas },
          ],
        },
        {
          title: "Pilotage",
          items: [
            { href: "/dirigeants/plan-action", label: "Plan d'action annuel" },
            { href: "/dirigeants/calendrier", label: "Calendrier général" },
            { href: "/dirigeants/organigramme", label: "Organigramme et missions" },
            { href: "/dirigeants/fiches", label: "Fiches de projet", badge: v.isBureau ? sheets : 0 },
            { href: "/dirigeants/suivi", label: "Suivi et évaluation" },
          ],
        },
        {
          title: "Vie associative",
          items: [
            { href: "/dirigeants/ag", label: "Assemblées générales" },
            { href: "/dirigeants/documents", label: "Documents officiels" },
            { href: "/dirigeants/actualites", label: "Actualités et événements" },
          ],
        },
        { title: "Administration", items: v.isAdmin ? [{ href: "/dirigeants/connexions", label: "Utilisation du site" }, { href: "/dirigeants/tickets", label: "Tickets", badge: bugs }] : [] },
      ]}
      extra={[{ href: "/finances", label: "Finances" }, { href: "/membre", label: "Mon espace membre" }]}
    >
      {children}
    </AppShell>
  );
}
