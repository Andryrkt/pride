/**
 * Saisit le budget prévisionnel COSP 2027 (orientation scolaire et professionnelle) dans le **brouillon** du budget
 * 2027 : le comptable, le Trésorier ou le Coordonnateur le relit dans Finances › Budget, puis le CA l'adopte.
 * Source : « Plan d'action annuel COSP 2027 », section 8 (estimation illustrative, total 2 350 000 Ar).
 *
 * Une ligne par compte du livre et par commission (règle du budget) : « Formation des membres » (300 000 Ar) et
 * « Activités d'orientation » (600 000 Ar) tombent sur le même compte de la même commission et forment une seule ligne
 * de 900 000 Ar, détaillée dans son libellé. Les commissions suivent celles du plan d'action COSP 2027.
 *
 * Remplit le brouillon 2027 s'il est vide, ou le crée. Ne fait rien si le budget 2027 est déjà adopté ou si son
 * brouillon a déjà des lignes. Une seule transaction : en cas d'erreur, rien n'est saisi.
 *
 *   pnpm --filter @pride/db import:budget-cosp-2027                                  # en local
 *   docker compose -f docker-compose.prod.yml exec web node migrator/import-budget-cosp-2027.mjs   # en production
 */
import { LEDGER_ACCOUNTS, type LedgerAccount } from "@pride/shared";
import { asc, count, eq } from "drizzle-orm";
import { closeDb, db } from "../src/index";
import * as s from "../src/schema";

const YEAR = 2027;
const TOTAL = 2_350_000;

// commission : slug, ou null = budget général.
const LINES: { account: LedgerAccount; commission: string | null; label: string; amount: number }[] = [
  { account: "ACTIVITES_DEPENSES", commission: "formation-projets", label: "COSP : formation des membres (300 000 Ar) et activités d'orientation (600 000 Ar)", amount: 900_000 },
  { account: "FONCTIONNEMENT", commission: "communication", label: "COSP : communication et visibilité", amount: 250_000 },
  { account: "FONCTIONNEMENT", commission: "partenariats", label: "COSP : développement des partenariats", amount: 200_000 },
  { account: "ACTIVITES_DEPENSES", commission: "sociale", label: "COSP : vie sociale et solidarité", amount: 300_000 },
  { account: "FONCTIONNEMENT", commission: null, label: "COSP : frais administratifs", amount: 200_000 },
  { account: "FONCTIONNEMENT", commission: "logistique", label: "COSP : déplacements et logistique", amount: 350_000 },
  { account: "AUTRES_DEPENSES", commission: null, label: "COSP : imprévus", amount: 150_000 },
];

async function main() {
  // Contrôles avant toute écriture : comptes de dépense, montants, total, une ligne par compte et commission.
  const commissions = new Map((await db.query.commissions.findMany()).map((c) => [c.slug, c.id]));
  const keys = new Set<string>();
  for (const l of LINES) {
    if (LEDGER_ACCOUNTS[l.account]?.[1] !== "DEPENSE") throw new Error(`Compte de dépense inconnu : ${l.account}`);
    if (!Number.isInteger(l.amount) || l.amount <= 0) throw new Error(`Montant invalide : ${l.label}`);
    if (l.label.length > 200) throw new Error(`Libellé trop long : ${l.label}`);
    if (l.commission && !commissions.has(l.commission)) throw new Error(`Commission introuvable : ${l.commission}`);
    const key = `${l.account}/${l.commission ?? ""}`;
    if (keys.has(key)) throw new Error(`Deux lignes pour le même compte et la même commission : ${key}`);
    keys.add(key);
  }
  const total = LINES.reduce((t, l) => t + l.amount, 0);
  if (total !== TOTAL) throw new Error(`Total ${total} Ar au lieu de ${TOTAL} Ar`);

  const budgets = await db.query.budgets.findMany({ where: eq(s.budgets.year, YEAR) });
  const adopted = budgets.find((b) => b.status === "ADOPTE");
  if (adopted) {
    console.log(`Le budget ${YEAR} est déjà adopté (version ${adopted.version}) : rien n'est saisi. Pour le modifier, préparez un budget rectificatif dans Finances › Budget.`);
    return;
  }
  let draft = budgets.find((b) => b.status === "BROUILLON");
  if (draft) {
    const [{ n }] = await db.select({ n: count() }).from(s.budgetLines).where(eq(s.budgetLines.budgetId, draft.id));
    if (n > 0) {
      console.log(`Le brouillon du budget ${YEAR} a déjà ${n} ligne(s) : rien n'est saisi (complétez-le dans Finances › Budget).`);
      return;
    }
  }

  // Auteur : la fiche technique de l'administrateur (créée par le seed), sinon le premier membre enregistré.
  const author =
    (await db.query.members.findFirst({ where: eq(s.members.technical, true), orderBy: asc(s.members.createdAt) })) ??
    (await db.query.members.findFirst({ orderBy: asc(s.members.createdAt) }));
  if (!author) throw new Error("Aucun membre en base : lancez d'abord les données initiales (seed).");

  const budgetId = await db.transaction(async (tx) => {
    if (!draft) {
      const version = budgets.reduce((v, b) => Math.max(v, b.version), 0) + 1;
      [draft] = await tx.insert(s.budgets).values({ year: YEAR, version, status: "BROUILLON", createdBy: author.id }).returning();
    }
    await tx.insert(s.budgetLines).values(
      LINES.map((l) => ({ budgetId: draft!.id, account: l.account, commissionId: l.commission ? commissions.get(l.commission)! : null, label: l.label, amount: l.amount, createdBy: author.id })),
    );
    await tx.insert(s.auditLogs).values({ actorId: author.id, action: "budget.importe", target: draft!.id, details: { year: YEAR, source: "Budget prévisionnel COSP 2027", lines: LINES.length, total } });
    return draft!.id;
  });
  console.log(`Budget ${YEAR} : ${LINES.length} lignes de dépense saisies dans le brouillon, total ${total.toLocaleString("fr-FR")} Ar (budget ${budgetId}).`);
  console.log("À faire dans l'appli : relecture dans Finances › Budget (recettes à ajouter), puis adoption par le CA.");
}

try {
  await main();
} finally {
  await closeDb();
}
