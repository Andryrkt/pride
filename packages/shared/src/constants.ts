/**
 * Règles tirées des statuts et du règlement intérieur de PRIDe
 * (adoptés par l'Assemblée générale du 27 septembre 2026).
 * Les montants sont en Ariary et peuvent être révisés chaque année par l'AG.
 */
export const TARIFS = {
  ACTIF: { droitEntree: 5_000, cotisationMensuelle: 10_000, label: "Membre actif" },
  ACTIF_MINEUR: { droitEntree: 5_000, cotisationMensuelle: 5_000, label: "Membre actif mineur" },
  BIENFAITEUR: { droitEntree: 20_000, cotisationMensuelle: 60_000, label: "Membre bienfaiteur" },
} as const;

export type MemberCategory = keyof typeof TARIFS;

/** Règlement intérieur, art. 6 : aide versée lors d'un événement heureux ou douloureux. */
export const AIDE_SOLIDARITE = { membre: 50_000, famille: 25_000 } as const;

/** Destinataires de la messagerie membres : l'assistant automatique, puis les responsables à qui il transmet. */
export const MESSAGE_RECIPIENTS = {
  ASSISTANT: "Assistant PRIDe",
  TRESORIER: "Trésorier",
  SECRETARIAT: "Secrétariat général",
  COORDONNATEUR: "Coordonnateur",
  COMMISSION_SOCIALE: "Commission sociale",
} as const;
export type MessageRecipient = keyof typeof MESSAGE_RECIPIENTS;

/** Offres partagées entre membres. */
export const OFFER_TYPES = { STAGE: "Stage", EMPLOI: "Emploi", BENEVOLAT: "Bénévolat" } as const;
export type OfferType = keyof typeof OFFER_TYPES;

/** Événements ouvrant droit à l'aide de solidarité (heureux ou douloureux). */
export const SOLIDARITE_EVENEMENTS = { MARIAGE: "Mariage", NAISSANCE: "Naissance", MALADIE: "Maladie ou hospitalisation", DECES: "Décès" } as const;
export type SolidariteEvenement = keyof typeof SOLIDARITE_EVENEMENTS;
/** Bénéficiaire : le membre lui-même, ou sa famille proche. */
export const SOLIDARITE_CONCERNE = { MEMBRE: "Moi-même", FAMILLE: "Parent, frère ou sœur" } as const;
export type SolidariteConcerne = keyof typeof SOLIDARITE_CONCERNE;

/** Règlement intérieur, art. 8 bis : part des cotisations laissée à une section régionale. */
export const PART_SECTION = 0.9;

export const COMMISSIONS = [
  { slug: "formation-projets", name: "Formation et projets", description: "Conçoit et organise les formations et les projets." },
  { slug: "finances", name: "Finances", description: "Recherche des moyens financiers au-delà des cotisations." },
  { slug: "logistique", name: "Logistique", description: "Organise et gère les moyens matériels des activités." },
  { slug: "communication", name: "Communication", description: "Fait connaître PRIDe, en interne et en externe." },
  { slug: "sociale", name: "Sociale", description: "Anime la vie sociale et la solidarité entre membres." },
  { slug: "partenariats", name: "Partenariats", description: "Développe les liens avec les organismes publics et privés." },
  { slug: "enquete", name: "Enquête", description: "Mène les études utiles au développement de l'association." },
] as const;

/**
 * Plan d'action annuel : grandes catégories d'activités (liste proposée, à valider avec le bureau).
 * Colonne texte `category` : on peut ajouter une catégorie sans migration, pas renommer une clé utilisée.
 */
export const PLAN_CATEGORIES = {
  FORMATION: "Formation et renforcement des capacités",
  PROJETS: "Projets de développement",
  SOLIDARITE: "Solidarité et vie sociale",
  VIE_ASSOCIATIVE: "Vie associative et gouvernance",
  COMMUNICATION: "Communication et visibilité",
  RESSOURCES: "Partenariats et recherche de moyens",
} as const;
export type PlanCategory = keyof typeof PLAN_CATEGORIES;

/** Calendrier général : types de rendez-vous saisis par le bureau (colonne texte, comme `PLAN_CATEGORIES`). */
export const CALENDAR_KINDS = {
  REUNION_CA: "Réunion du conseil d'administration",
  REUNION_BUREAU: "Réunion du bureau exécutif",
  ECHEANCE: "Échéance",
  FETE: "Fête ou journée",
  AUTRE: "Autre rendez-vous",
} as const;
export type CalendarKind = keyof typeof CALENDAR_KINDS;

/** Suivi des activités du plan : état d'avancement et appréciation finale du bureau. */
export const FOLLOW_UP_STATUS = { A_VENIR: "À venir", EN_COURS: "En cours", REALISEE: "Réalisée", REPORTEE: "Reportée", ANNULEE: "Annulée" } as const;
export type FollowUpStatus = keyof typeof FOLLOW_UP_STATUS;
export const APPRAISALS = { ATTEINT: "Objectif atteint", PARTIEL: "Objectif atteint en partie", NON_ATTEINT: "Objectif non atteint" } as const;
export type Appraisal = keyof typeof APPRAISALS;

export const MONTH_NAMES = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"] as const;

/** Assemblée générale : la convocation est envoyée au moins 15 jours avant la réunion. */
export const AG_DELAI_CONVOCATION_JOURS = 15;

/** Seuls les membres actifs majeurs votent à l'AG (ni mineurs, ni bienfaiteurs, pas de procuration). */
export const AG_CATEGORIES_VOTANTES: MemberCategory[] = ["ACTIF"];

export const MAJORITES = {
  SIMPLE: { label: "Majorité simple", detail: "plus de voix pour que de voix contre" },
  ABSOLUE: { label: "Majorité absolue", detail: "plus de la moitié des votants présents" },
  DEUX_TIERS: { label: "Majorité des deux tiers", detail: "au moins deux tiers des votants présents" },
} as const;

export type Majorite = keyof typeof MAJORITES;

/** Autodiscipline : on commence petit, trois habitudes en cours au maximum. */
export const MAX_HABITUDES = 3;

/** « Mon budget » (pratique personnelle, visible du membre seul) : catégories ; la catégorie dit s'il s'agit d'un revenu ou d'une dépense. */
export const BUDGET_CATEGORIES = {
  SALAIRE: { label: "Salaire", kind: "REVENU" },
  ACTIVITE: { label: "Activité, commerce", kind: "REVENU" },
  AIDE_RECUE: { label: "Aide reçue", kind: "REVENU" },
  AUTRE_REVENU: { label: "Autre revenu", kind: "REVENU" },
  ALIMENTATION: { label: "Alimentation", kind: "DEPENSE" },
  TRANSPORT: { label: "Transport", kind: "DEPENSE" },
  LOGEMENT: { label: "Logement (loyer, eau, électricité)", kind: "DEPENSE" },
  SANTE: { label: "Santé", kind: "DEPENSE" },
  EDUCATION: { label: "Éducation", kind: "DEPENSE" },
  COMMUNICATION: { label: "Téléphone et internet", kind: "DEPENSE" },
  FAMILLE: { label: "Famille et dons", kind: "DEPENSE" },
  LOISIRS: { label: "Loisirs", kind: "DEPENSE" },
  AUTRE_DEPENSE: { label: "Autre dépense", kind: "DEPENSE" },
} as const;
export type BudgetCategory = keyof typeof BUDGET_CATEGORIES;

/** Thèmes des ressources (textes, vidéos, PDF) de l'espace « Apprendre ». */
export const RESOURCE_THEMES = {
  AUTODISCIPLINE: "Autodiscipline",
  FINANCES: "Intelligence financière",
  BUREAUTIQUE: "Bureautique",
  LANGUES: "Langues",
  ENTREPRENEURIAT: "Entrepreneuriat",
  AUTRE: "Autres thèmes",
} as const;
export type ResourceTheme = keyof typeof RESOURCE_THEMES;

/** Les responsables de commission sont désignés pour un an. */
export const DUREE_MANDAT_COMMISSION = 1;

export const ROLE_LABELS = {
  PRESIDENT: "Président du conseil d'administration",
  VICE_PRESIDENT: "Vice-président",
  CONSEILLER: "Conseiller d'administration",
  COORDONNATEUR: "Coordonnateur",
  SECRETAIRE_GENERALE: "Secrétaire générale",
  TRESORIER: "Trésorier",
  RESPONSABLE_COMMISSION: "Responsable de commission",
  RESPONSABLE_SECTION: "Responsable de section",
  ADMIN_TECHNIQUE: "Administrateur du site",
  COMPTABLE: "Comptable",
} as const;

export type MandateRole = keyof typeof ROLE_LABELS;

/** Rôles membres du conseil d'administration (statuts, art. 10). */
export const CA_ROLES: MandateRole[] = ["PRESIDENT", "VICE_PRESIDENT", "CONSEILLER"];
/** Rôles du bureau exécutif (statuts, art. 14). */
export const BUREAU_ROLES: MandateRole[] = ["COORDONNATEUR", "SECRETAIRE_GENERALE", "TRESORIER"];
/** Rôles de dirigeant attribués par l'administrateur sur la fiche du membre (CA et bureau exécutif). */
export const LEADER_ROLES: MandateRole[] = [...CA_ROLES, ...BUREAU_ROLES];
/** Rôles que l'administrateur attribue sur la fiche : dirigeants, et un autre administrateur (sans date de fin). */
export const ASSIGNABLE_ROLES: MandateRole[] = [...LEADER_ROLES, "ADMIN_TECHNIQUE"];
/** Durée des mandats en années : CA 5 ans (art. 11), bureau exécutif 1 an (art. 16). */
export const DUREE_MANDAT_CA = 5;
export const DUREE_MANDAT_BUREAU = 1;
/** Rôles tenus par une seule personne à la fois (le CA compte plusieurs conseillers). */
export const POSTES_UNIQUES: MandateRole[] = ["PRESIDENT", "VICE_PRESIDENT", ...BUREAU_ROLES];
/** Rôles ayant accès à l'espace dirigeants. */
export const DIRIGEANT_ROLES: MandateRole[] = [...CA_ROLES, ...BUREAU_ROLES, "ADMIN_TECHNIQUE"];

export const DOCUMENT_KINDS = {
  RESIDENCE: "Certificat de résidence",
  CIN: "CIN (photocopie légalisée)",
  ACTE_NAISSANCE: "Acte de naissance",
  CV: "Curriculum vitae",
  LETTRE: "Lettre de motivation",
} as const;

export type DocumentKind = keyof typeof DOCUMENT_KINDS;

export const PAYMENT_PROVIDERS = {
  MVOLA: "MVola",
  ORANGE_MONEY: "Orange Money",
  AIRTEL_MONEY: "Airtel Money",
} as const;

export type PaymentProviderId = keyof typeof PAYMENT_PROVIDERS;

/**
 * Comptes du livre comptable (catégorie de chaque écriture). Liste proposée, à valider avec le comptable :
 * on peut en ajouter sans migration (colonne texte), mais ne pas renommer une clé déjà utilisée.
 */
export const LEDGER_ACCOUNTS = {
  COTISATIONS: ["Cotisations et droits d'entrée", "RECETTE"],
  DONS: ["Dons et subventions", "RECETTE"],
  ACTIVITES_RECETTES: ["Recettes d'activités (formations, événements)", "RECETTE"],
  AUTRES_RECETTES: ["Autres recettes", "RECETTE"],
  AIDES_SOLIDARITE: ["Aides de solidarité", "DEPENSE"],
  ACTIVITES_DEPENSES: ["Activités (formations, événements)", "DEPENSE"],
  FONCTIONNEMENT: ["Fonctionnement (fournitures, communication, transport)", "DEPENSE"],
  AUTRES_DEPENSES: ["Autres dépenses", "DEPENSE"],
} as const satisfies Record<string, readonly [string, "RECETTE" | "DEPENSE"]>;
export type LedgerAccount = keyof typeof LEDGER_ACCOUNTS;
export const accountsFor = (direction: "RECETTE" | "DEPENSE") => (Object.keys(LEDGER_ACCOUNTS) as LedgerAccount[]).filter((k) => LEDGER_ACCOUNTS[k][1] === direction);

export const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;
export const ACCEPTED_UPLOAD_TYPES = ["application/pdf", "image/jpeg", "image/png", "image/webp"];
