/**
 * Importe le plan d'action annuel COSP 2027 (orientation scolaire et professionnelle) en **brouillon** :
 * le bureau exécutif le relit et l'ajuste dans Dirigeants › Plan d'action annuel, puis le CA l'adopte.
 * Source : « Plan d'action annuel COSP 2027 » (document de travail, à valider par les instances).
 *
 * Les 5 axes stratégiques deviennent les objectifs du plan ; chaque activité garde son résultat attendu, la période
 * du calendrier prévisionnel (indicatif) et la commission qui la porte. Les cibles chiffrées indicatives sont reprises
 * dans les résultats attendus ou dans la description de l'axe.
 *
 * Ne fait rien si un plan d'action 2027 existe déjà (brouillon, adopté ou remplacé). Toutes les écritures se font
 * dans une transaction : en cas d'erreur, rien n'est importé.
 *
 *   pnpm --filter @pride/db import:plan-cosp-2027                                  # en local
 *   docker compose -f docker-compose.prod.yml exec web node migrator/import-plan-cosp-2027.mjs   # en production
 */
import { PLAN_CATEGORIES, planPeriodError, type PlanCategory } from "@pride/shared";
import { asc, eq } from "drizzle-orm";
import { closeDb, db } from "../src/index";
import * as s from "../src/schema";

const YEAR = 2027;

type Activity = { title: string; expected: string; category: PlanCategory; commission: string | null; start: number | null; end?: number; description?: string };
type Axis = { title: string; description: string; activities: Activity[] };

// Commissions (slugs) : axes 1 et 2 → Formation et projets ; axe 3 → Partenariats ; axe 4 → Sociale ;
// axe 5 → bureau exécutif (null), sauf les publications → Communication.
const PLAN: Axis[] = [
  {
    title: "Axe 1 – Accompagnement et orientation des jeunes",
    description:
      "Aider les jeunes à mieux comprendre leurs capacités, leurs possibilités et les choix qui s'offrent à eux.\nCibles indicatives 2027 : 200 jeunes sensibilisés, 6 ateliers pédagogiques organisés, 30 jeunes accompagnés individuellement, 5 établissements ayant accueilli au moins une activité.",
    activities: [
      { title: "Présentation du COSP dans les établissements", expected: "Les responsables et équipes éducatives comprennent le rôle et les services du COSP.", category: "PROJETS", commission: "formation-projets", start: 2 },
      { title: "Sensibilisation à l'orientation scolaire et professionnelle", expected: "Les jeunes comprennent l'intérêt de réfléchir à leur parcours. Cible indicative : 200 jeunes sensibilisés.", category: "PROJETS", commission: "formation-projets", start: 3, end: 4, description: "Mars : rencontres avec les enseignants et les parents. Avril : sensibilisation des élèves." },
      { title: "Ateliers de connaissance de soi", expected: "Les jeunes identifient progressivement leurs intérêts, aptitudes et valeurs.", category: "PROJETS", commission: "formation-projets", start: 4 },
      { title: "Ateliers de découverte des métiers", expected: "Les jeunes découvrent différents métiers et leurs réalités.", category: "PROJETS", commission: "formation-projets", start: 5 },
      { title: "Ateliers de choix de formation", expected: "Les jeunes disposent d'informations pour comparer les parcours de formation.", category: "PROJETS", commission: "formation-projets", start: 6, end: 9, description: "Juin : atelier sur les choix de formation. Septembre : campagne d'orientation scolaire et information sur les parcours de formation." },
      { title: "Entretiens individuels d'accompagnement", expected: "Les jeunes qui en ont besoin bénéficient d'un échange individualisé. Cible indicative : 30 jeunes accompagnés individuellement.", category: "PROJETS", commission: "formation-projets", start: 6, end: 10, description: "Selon les besoins ; en juillet, accompagnement et information des nouveaux bacheliers selon le calendrier des résultats et des inscriptions." },
      { title: "Ateliers de réorientation", expected: "Les jeunes concernés identifient des pistes réalistes pour la suite de leur parcours.", category: "PROJETS", commission: "formation-projets", start: 10, description: "Selon les demandes." },
    ],
  },
  {
    title: "Axe 2 – Renforcement des capacités des membres",
    description:
      "Développer les compétences des membres pour préparer et réaliser des activités d'accompagnement de qualité, dans le respect de leurs rôles et limites.\nCible indicative 2027 : 15 membres ayant suivi une formation interne.",
    activities: [
      { title: "Formation sur le rôle et la posture du COSP", expected: "Les membres comprennent leur mission, leur posture et les limites de leur intervention.", category: "FORMATION", commission: "formation-projets", start: 2 },
      { title: "Formation aux techniques d'animation", expected: "Les membres peuvent préparer et animer des ateliers.", category: "FORMATION", commission: "formation-projets", start: 2 },
      { title: "Initiation à l'écoute active et à la communication", expected: "Les échanges avec les jeunes sont plus attentifs et respectueux.", category: "FORMATION", commission: "formation-projets", start: 2 },
      { title: "Formation à la recherche documentaire", expected: "Les membres savent rechercher et vérifier des informations sur les formations et métiers.", category: "FORMATION", commission: "formation-projets", start: 2 },
      { title: "Partage d'expériences et analyse de pratiques", expected: "Les membres apprennent des expériences menées et améliorent leurs méthodes.", category: "FORMATION", commission: "formation-projets", start: null },
    ],
  },
  {
    title: "Axe 3 – Développement des partenariats",
    description:
      "Construire un réseau de partenaires pour faciliter les activités du COSP et améliorer l'accès des jeunes à des informations pertinentes.\nCibles indicatives 2027 : 10 établissements contactés, 3 partenariats formalisés.",
    activities: [
      { title: "Rencontres avec les établissements scolaires", expected: "Des établissements sont sensibilisés et des collaborations sont envisagées. Cible indicative : 10 établissements contactés.", category: "RESSOURCES", commission: "partenariats", start: 2, end: 3 },
      { title: "Rencontres avec les universités et centres de formation", expected: "Des informations sur les filières, conditions d'accès et parcours sont collectées.", category: "RESSOURCES", commission: "partenariats", start: 8, description: "Collecte et actualisation des informations sur les formations." },
      { title: "Rencontres avec les entreprises et professionnels", expected: "Les jeunes peuvent mieux comprendre les réalités du monde professionnel.", category: "RESSOURCES", commission: "partenariats", start: 8 },
      { title: "Recherche de partenaires techniques et financiers", expected: "Des pistes de soutien et de collaboration sont identifiées.", category: "RESSOURCES", commission: "partenariats", start: 8 },
      { title: "Formalisation de partenariats", expected: "Les collaborations retenues sont précisées par écrit lorsque nécessaire. Cible indicative : 3 partenariats formalisés.", category: "RESSOURCES", commission: "partenariats", start: 8 },
    ],
  },
  {
    title: "Axe 4 – Vie associative et solidarité",
    description: "Renforcer la cohésion, l'engagement et la solidarité entre les membres et dans la communauté.\nCible indicative 2027 : 2 actions sociales réalisées.",
    activities: [
      { title: "Journée de cohésion ou team building", expected: "Les relations et la coopération entre les membres sont renforcées.", category: "SOLIDARITE", commission: "sociale", start: null },
      { title: "Rencontres conviviales entre membres", expected: "L'intégration et la participation des membres progressent.", category: "SOLIDARITE", commission: "sociale", start: null },
      { title: "Collecte de fournitures ou de livres", expected: "Des ressources éducatives sont mobilisées pour des bénéficiaires identifiés.", category: "SOLIDARITE", commission: "sociale", start: 11 },
      { title: "Action citoyenne ou environnementale", expected: "Les membres participent à une action utile à la communauté.", category: "SOLIDARITE", commission: "sociale", start: 11 },
      { title: "Rencontre de fin d'année", expected: "Les membres partagent les réalisations et clôturent l'année ensemble.", category: "SOLIDARITE", commission: "sociale", start: 12 },
    ],
  },
  {
    title: "Axe 5 – Organisation, communication et développement institutionnel",
    description: "Assurer le bon fonctionnement, la transparence et la pérennité de l'association.\nCible indicative 2027 : 4 bilans périodiques (rapports trimestriels).",
    activities: [
      { title: "Réunions du bureau exécutif et de coordination", expected: "Les décisions et le suivi des activités sont assurés.", category: "VIE_ASSOCIATIVE", commission: null, start: 1, end: 12, description: "Point mensuel sur les activités réalisées, à venir, les retards et les besoins de décision." },
      { title: "Assemblée générale", expected: "Les membres sont informés et participent aux décisions relevant de l'assemblée.", category: "VIE_ASSOCIATIVE", commission: null, start: 1, description: "Assemblée générale ou réunion de cadrage : validation du plan d'action, du budget et des responsabilités." },
      { title: "Élaboration et suivi du budget annuel", expected: "Les ressources et dépenses sont planifiées et suivies.", category: "VIE_ASSOCIATIVE", commission: null, start: 1, end: 12 },
      { title: "Publications et campagnes de communication", expected: "La visibilité et la compréhension des actions du COSP progressent.", category: "COMMUNICATION", commission: "communication", start: 1, end: 12 },
      { title: "Recherche de financements et mobilisation des ressources", expected: "Des ressources potentielles sont identifiées et sollicitées.", category: "RESSOURCES", commission: null, start: null },
      { title: "Rapports d'activité et rapports financiers", expected: "La gestion et les réalisations sont documentées. Cible indicative : 4 bilans trimestriels.", category: "VIE_ASSOCIATIVE", commission: null, start: 3, end: 12, description: "Bilans trimestriels ; en décembre, rapport d'activité et rapport financier de l'année." },
      { title: "Évaluation annuelle", expected: "Les acquis, difficultés et pistes d'amélioration sont identifiés.", category: "VIE_ASSOCIATIVE", commission: null, start: 11, end: 12, description: "Novembre : évaluation intermédiaire ou préparation du bilan. Décembre : bilan annuel." },
    ],
  },
];

async function main() {
  const existing = await db.query.actionPlans.findFirst({ where: eq(s.actionPlans.year, YEAR) });
  if (existing) {
    console.log(`Un plan d'action ${YEAR} existe déjà (version ${existing.version}, ${existing.status}) : rien n'est importé.`);
    return;
  }

  // Contrôles avant toute écriture : catégories, périodes, longueurs (comme la saisie dans l'appli), commissions.
  const commissions = new Map((await db.query.commissions.findMany()).map((c) => [c.slug, c.id]));
  for (const axis of PLAN) {
    if (axis.title.length > 200 || axis.description.length > 2000) throw new Error(`Axe trop long : ${axis.title}`);
    for (const a of axis.activities) {
      if (!(a.category in PLAN_CATEGORIES)) throw new Error(`Catégorie inconnue pour « ${a.title} »`);
      const period = planPeriodError(a.start, a.end ?? a.start);
      if (period) throw new Error(`${a.title} : ${period}`);
      if (a.title.length > 200 || a.expected.length > 500 || (a.description?.length ?? 0) > 2000) throw new Error(`Texte trop long : ${a.title}`);
      if (a.commission && !commissions.has(a.commission)) throw new Error(`Commission introuvable : ${a.commission}`);
    }
  }

  // Auteur : la fiche technique de l'administrateur (créée par le seed), sinon le premier membre enregistré.
  const author =
    (await db.query.members.findFirst({ where: eq(s.members.technical, true), orderBy: asc(s.members.createdAt) })) ??
    (await db.query.members.findFirst({ orderBy: asc(s.members.createdAt) }));
  if (!author) throw new Error("Aucun membre en base : lancez d'abord les données initiales (seed).");

  const counts = await db.transaction(async (tx) => {
    const [plan] = await tx.insert(s.actionPlans).values({ year: YEAR, version: 1, status: "BROUILLON", createdBy: author.id }).returning();
    let activities = 0;
    for (const axis of PLAN) {
      const [objective] = await tx.insert(s.actionPlanObjectives).values({ planId: plan!.id, title: axis.title, description: axis.description, createdBy: author.id }).returning();
      await tx.insert(s.actionPlanActivities).values(
        axis.activities.map((a) => ({
          planId: plan!.id,
          objectiveId: objective!.id,
          category: a.category,
          title: a.title,
          description: a.description ?? null,
          commissionId: a.commission ? commissions.get(a.commission)! : null,
          startMonth: a.start,
          endMonth: a.start === null ? null : (a.end ?? a.start),
          expectedResult: a.expected,
          createdBy: author.id,
        })),
      );
      activities += axis.activities.length;
    }
    await tx.insert(s.auditLogs).values({ actorId: author.id, action: "plan.importe", target: plan!.id, details: { year: YEAR, source: "Plan d'action annuel COSP 2027", objectives: PLAN.length, activities } });
    return { planId: plan!.id, activities };
  });
  console.log(`Plan d'action ${YEAR} importé en brouillon : ${PLAN.length} objectifs (axes), ${counts.activities} activités (plan ${counts.planId}).`);
  console.log("À faire dans l'appli : relecture par le bureau exécutif (Dirigeants › Plan d'action annuel), puis adoption par le CA.");
}

try {
  await main();
} finally {
  await closeDb();
}
