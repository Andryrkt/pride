/**
 * Schéma de la base de données PRIDe (Drizzle ORM, PostgreSQL).
 * Les règles viennent des statuts et du règlement intérieur adoptés le 27 septembre 2026.
 */
import { relations, sql } from "drizzle-orm";
import {
  type AnyPgColumn,
  boolean,
  check,
  date,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  primaryKey,
  serial,
  text,
  timestamp,
  uniqueIndex,
} from "drizzle-orm/pg-core";

const id = () =>
  text("id")
    .primaryKey()
    .default(sql`gen_random_uuid()::text`);
const createdAt = () => timestamp("created_at", { withTimezone: true }).notNull().defaultNow();
const updatedAt = () =>
  timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date());

// ---------------------------------------------------------------------------
// Authentification (tables utilisées par Better Auth)
// ---------------------------------------------------------------------------

export const user = pgTable("user", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  emailVerified: boolean("email_verified").notNull().default(false),
  image: text("image"),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

export const session = pgTable("session", {
  id: text("id").primaryKey(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  token: text("token").notNull().unique(),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
  ipAddress: text("ip_address"),
  userAgent: text("user_agent"),
  userId: text("user_id")
    .notNull()
    .references(() => user.id, { onDelete: "cascade" }),
});

/** Jours où un compte a utilisé le site (connexion, puis au plus une fois toutes les 5 min) : statistiques d'utilisation de l'administrateur. */
export const activityDays = pgTable(
  "activity_days",
  {
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    day: date("day", { mode: "string" }).notNull(),
  },
  (t) => [primaryKey({ columns: [t.userId, t.day] }), index("activity_days_day_idx").on(t.day)],
);

export const account = pgTable("account", {
  id: text("id").primaryKey(),
  accountId: text("account_id").notNull(),
  providerId: text("provider_id").notNull(),
  userId: text("user_id")
    .notNull()
    .references(() => user.id, { onDelete: "cascade" }),
  accessToken: text("access_token"),
  refreshToken: text("refresh_token"),
  idToken: text("id_token"),
  accessTokenExpiresAt: timestamp("access_token_expires_at", { withTimezone: true }),
  refreshTokenExpiresAt: timestamp("refresh_token_expires_at", { withTimezone: true }),
  scope: text("scope"),
  password: text("password"),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

export const verification = pgTable("verification", {
  id: text("id").primaryKey(),
  identifier: text("identifier").notNull(),
  value: text("value").notNull(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

// ---------------------------------------------------------------------------
// Membres (statuts, titre II) et organes (titre III)
// ---------------------------------------------------------------------------

export const memberCategory = pgEnum("member_category", ["ACTIF", "ACTIF_MINEUR", "BIENFAITEUR"]);
export const memberStatus = pgEnum("member_status", ["ACTIF", "DEMISSIONNAIRE", "EXCLU", "DECEDE"]);

export const sections = pgTable("sections", {
  id: id(),
  name: text("name").notNull().unique(),
  region: text("region").notNull(),
  openedAt: date("opened_at", { mode: "date" }).notNull().defaultNow(),
  closedAt: date("closed_at", { mode: "date" }),
});

export const members = pgTable(
  "members",
  {
    id: id(),
    number: text("number").notNull().unique(), // PRIDE2026100001
    userId: text("user_id")
      .unique()
      .references(() => user.id, { onDelete: "set null" }),
    lastName: text("last_name").notNull(),
    firstNames: text("first_names").notNull(),
    birthDate: date("birth_date", { mode: "date" }),
    phone: text("phone"),
    email: text("email"),
    address: text("address"),
    profession: text("profession"),
    skills: text("skills").array().notNull().default(sql`'{}'::text[]`),
    /** Accord du membre pour figurer dans l'annuaire des compétences (loi n° 2014-038) : non par défaut. */
    shareSkills: boolean("share_skills").notNull().default(false),
    /** Fiche technique du premier compte administrateur (pas une personne) : sans cotisation, hors du compte des membres et du quorum. */
    technical: boolean("technical").notNull().default(false),
    category: memberCategory("category").notNull().default("ACTIF"),
    status: memberStatus("status").notNull().default("ACTIF"),
    /** Fin de la qualité de membre (démission, exclusion, décès) : date et note du registre. */
    statusChangedAt: date("status_changed_at", { mode: "date" }),
    statusNote: text("status_note"),
    joinedAt: date("joined_at", { mode: "date" }).notNull().defaultNow(),
    isFounder: boolean("is_founder").notNull().default(false),
    /** Mineur : parent ou tuteur membre (statuts, art. 5). */
    parentId: text("parent_id"),
    sponsorId: text("sponsor_id"),
    sectionId: text("section_id").references(() => sections.id),
    /** Photo d'identité de la carte (JPEG 600 × 800, sans métadonnées). */
    photoKey: text("photo_key"),
    /** Guides de démarrage masqués par le membre (tableau de bord membre / dirigeant). */
    onboardingMemberDoneAt: timestamp("onboarding_member_done_at", { withTimezone: true }),
    onboardingLeaderDoneAt: timestamp("onboarding_leader_done_at", { withTimezone: true }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index("members_last_name_idx").on(t.lastName)],
);

export const mandateRole = pgEnum("mandate_role", [
  "PRESIDENT",
  "VICE_PRESIDENT",
  "CONSEILLER",
  "COORDONNATEUR",
  "SECRETAIRE_GENERALE",
  "TRESORIER",
  "RESPONSABLE_COMMISSION",
  "RESPONSABLE_SECTION",
  "ADMIN_TECHNIQUE",
  /** Tient la comptabilité (espace Finances) sans être dirigeant ; désigné par le CA ou l'administrateur. */
  "COMPTABLE",
]);

export const commissions = pgTable("commissions", {
  id: id(),
  slug: text("slug").notNull().unique(),
  name: text("name").notNull(),
  description: text("description").notNull(),
  createdAt: createdAt(),
});

/** CA : 5 ans · bureau exécutif, responsables de commission et de section : 1 an. */
export const mandates = pgTable(
  "mandates",
  {
    id: id(),
    memberId: text("member_id")
      .notNull()
      .references(() => members.id, { onDelete: "cascade" }),
    role: mandateRole("role").notNull(),
    startsAt: date("starts_at", { mode: "date" }).notNull(),
    endsAt: date("ends_at", { mode: "date" }),
    commissionId: text("commission_id").references(() => commissions.id),
    sectionId: text("section_id").references(() => sections.id),
    createdAt: createdAt(),
  },
  (t) => [index("mandates_member_idx").on(t.memberId)],
);

export const commissionMemberships = pgTable(
  "commission_memberships",
  {
    memberId: text("member_id")
      .notNull()
      .references(() => members.id, { onDelete: "cascade" }),
    commissionId: text("commission_id")
      .notNull()
      .references(() => commissions.id, { onDelete: "cascade" }),
    joinedAt: createdAt(),
  },
  (t) => [primaryKey({ columns: [t.memberId, t.commissionId] })],
);

/**
 * Procédure d'exclusion (règlement intérieur, art. 2) : le membre est informé du motif et convoqué pour se défendre,
 * puis le CA délibère ; l'exclusion demande les deux tiers des membres présents.
 */
export const exclusionStatus = pgEnum("exclusion_status", ["OUVERTE", "ADOPTEE", "REJETEE"]);

export const exclusionProcedures = pgTable(
  "exclusion_procedures",
  {
    id: id(),
    memberId: text("member_id")
      .notNull()
      .references(() => members.id),
    reason: text("reason").notNull(),
    hearingAt: timestamp("hearing_at", { withTimezone: true }).notNull(),
    status: exclusionStatus("status").notNull().default("OUVERTE"),
    defense: text("defense"),
    meetingDate: date("meeting_date", { mode: "date" }),
    presents: integer("presents"),
    votesFor: integer("votes_for"),
    votesAgainst: integer("votes_against"),
    openedBy: text("opened_by"),
    decidedBy: text("decided_by"),
    decidedAt: timestamp("decided_at", { withTimezone: true }),
    createdAt: createdAt(),
  },
  // Une seule procédure en cours par membre.
  (t) => [uniqueIndex("exclusion_procedures_open_uq").on(t.memberId).where(sql`status = 'OUVERTE'`)],
);

// ---------------------------------------------------------------------------
// Assemblées générales et procès-verbaux (statuts, art. 18)
// ---------------------------------------------------------------------------

export const assemblyKind = pgEnum("assembly_kind", ["ORDINAIRE", "EXTRAORDINAIRE"]);
/** CARENCE : quorum non atteint sur première convocation (une deuxième AG est alors convoquée). */
export const assemblyStatus = pgEnum("assembly_status", ["PREPARATION", "CONVOQUEE", "EN_SEANCE", "CLOTUREE", "CARENCE"]);
export const majority = pgEnum("majority", ["SIMPLE", "ABSOLUE", "DEUX_TIERS"]);

/**
 * Une AG clôturée (ou constatée en carence) ne peut plus être modifiée, ni ses résolutions ni sa liste
 * d'émargement : un déclencheur PostgreSQL l'impose (migration 0002), comme pour le journal comptable.
 */
export const assemblies = pgTable(
  "assemblies",
  {
    id: id(),
    reference: text("reference").notNull().unique(), // AG-2026-01
    kind: assemblyKind("kind").notNull().default("ORDINAIRE"),
    title: text("title").notNull(),
    scheduledAt: timestamp("scheduled_at", { withTimezone: true }).notNull(),
    location: text("location").notNull(),
    agenda: text("agenda").notNull(),
    status: assemblyStatus("status").notNull().default("PREPARATION"),
    /** 1 : première convocation (quorum requis) · 2 : deuxième convocation (sans quorum). */
    convocationNumber: integer("convocation_number").notNull().default(1),
    previousId: text("previous_id"),
    convokedAt: timestamp("convoked_at", { withTimezone: true }),
    convocationsSent: integer("convocations_sent"),
    /** Photographie à l'ouverture de la séance : membres ayant droit de vote et quorum. */
    openedAt: timestamp("opened_at", { withTimezone: true }),
    eligibleVoters: integer("eligible_voters"),
    quorum: integer("quorum"),
    presidentId: text("president_id").references(() => members.id),
    secretaryId: text("secretary_id").references(() => members.id),
    closedAt: timestamp("closed_at", { withTimezone: true }),
    notes: text("notes"),
    createdBy: text("created_by"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index("assemblies_scheduled_idx").on(t.scheduledAt)],
);

/** Liste d'émargement. `canVote` est figé au moment de la signature. */
export const assemblyAttendances = pgTable(
  "assembly_attendances",
  {
    assemblyId: text("assembly_id")
      .notNull()
      .references(() => assemblies.id, { onDelete: "cascade" }),
    memberId: text("member_id")
      .notNull()
      .references(() => members.id),
    canVote: boolean("can_vote").notNull(),
    signedAt: timestamp("signed_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.assemblyId, t.memberId] })],
);

export const resolutions = pgTable(
  "resolutions",
  {
    id: id(),
    assemblyId: text("assembly_id")
      .notNull()
      .references(() => assemblies.id, { onDelete: "cascade" }),
    position: integer("position").notNull(),
    title: text("title").notNull(),
    text: text("text").notNull(),
    majority: majority("majority").notNull().default("SIMPLE"),
    /** Votants présents au moment du vote. */
    voters: integer("voters"),
    votesFor: integer("votes_for"),
    votesAgainst: integer("votes_against"),
    abstentions: integer("abstentions"),
    adopted: boolean("adopted"),
    votedAt: timestamp("voted_at", { withTimezone: true }),
  },
  (t) => [uniqueIndex("resolutions_position_uq").on(t.assemblyId, t.position)],
);

/**
 * Consultation en ligne : avis des membres (ex. thème de formation prioritaire), distincte des résolutions,
 * qui restent votées en séance d'AG (quorum des présents, pas de procuration).
 */
export const consultations = pgTable("consultations", {
  id: id(),
  question: text("question").notNull(),
  options: text("options").array().notNull(),
  closesAt: timestamp("closes_at", { withTimezone: true }).notNull(),
  createdBy: text("created_by"),
  createdAt: createdAt(),
});

/** Qui a voté (un vote par membre). Volontairement sans lien avec le bulletin : le vote est anonyme. */
export const consultationVoters = pgTable(
  "consultation_voters",
  {
    consultationId: text("consultation_id")
      .notNull()
      .references(() => consultations.id, { onDelete: "cascade" }),
    memberId: text("member_id")
      .notNull()
      .references(() => members.id),
  },
  (t) => [primaryKey({ columns: [t.consultationId, t.memberId] })],
);

/** Bulletins anonymes : seulement le choix, ni membre ni heure. */
export const consultationBallots = pgTable(
  "consultation_ballots",
  {
    id: id(),
    consultationId: text("consultation_id")
      .notNull()
      .references(() => consultations.id, { onDelete: "cascade" }),
    option: integer("option").notNull(),
  },
  (t) => [index("consultation_ballots_idx").on(t.consultationId)],
);

// ---------------------------------------------------------------------------
// Candidatures (règlement intérieur, art. 1)
// ---------------------------------------------------------------------------

export const applicationStatus = pgEnum("application_status", ["SOUMISE", "ENTRETIEN", "VOTE_CA", "AGREEE", "REFUSEE", "MEMBRE"]);
export const sponsorship = pgEnum("sponsorship", ["PARRAIN", "ENTRETIEN"]);
export const documentKind = pgEnum("document_kind", ["RESIDENCE", "CIN", "ACTE_NAISSANCE", "CV", "LETTRE"]);

export const applications = pgTable(
  "applications",
  {
    id: id(),
    reference: text("reference").notNull().unique(), // C-2026-0018
    status: applicationStatus("status").notNull().default("SOUMISE"),
    lastName: text("last_name").notNull(),
    firstNames: text("first_names").notNull(),
    birthDate: date("birth_date", { mode: "date" }).notNull(),
    phone: text("phone").notNull(),
    email: text("email"),
    address: text("address").notNull(),
    profession: text("profession"),
    skills: text("skills"),
    expectations: text("expectations"),
    category: memberCategory("category").notNull(),
    sponsorship: sponsorship("sponsorship").notNull(),
    sponsorId: text("sponsor_id").references(() => members.id),
    interviewAt: timestamp("interview_at", { withTimezone: true }),
    parentName: text("parent_name"),
    parentMemberNumber: text("parent_member_number"),
    /** Délibération du conseil d'administration. */
    meetingDate: date("meeting_date", { mode: "date" }),
    presents: integer("presents"),
    votesFor: integer("votes_for"),
    votesAgainst: integer("votes_against"),
    decidedAt: timestamp("decided_at", { withTimezone: true }),
    decidedBy: text("decided_by"),
    notes: text("notes"),
    memberId: text("member_id")
      .unique()
      .references(() => members.id),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index("applications_status_idx").on(t.status)],
);

export const applicationDocuments = pgTable(
  "application_documents",
  {
    id: id(),
    applicationId: text("application_id")
      .notNull()
      .references(() => applications.id, { onDelete: "cascade" }),
    kind: documentKind("kind").notNull(),
    storageKey: text("storage_key").notNull(),
    filename: text("filename").notNull(),
    mimeType: text("mime_type").notNull(),
    size: integer("size").notNull(),
    createdAt: createdAt(),
  },
  (t) => [uniqueIndex("application_documents_kind_uq").on(t.applicationId, t.kind)],
);

// ---------------------------------------------------------------------------
// Cotisations, paiements, comptabilité (statuts, titres IV et V)
// ---------------------------------------------------------------------------

export const dueKind = pgEnum("due_kind", ["DROIT_ENTREE", "COTISATION"]);
export const dueStatus = pgEnum("due_status", ["A_PAYER", "PAYEE"]);
export const paymentProvider = pgEnum("payment_provider", ["MVOLA", "ORANGE_MONEY", "AIRTEL_MONEY", "ESPECES"]);
export const paymentStatus = pgEnum("payment_status", ["EN_ATTENTE", "REUSSI", "ECHOUE"]);
export const ledgerDirection = pgEnum("ledger_direction", ["RECETTE", "DEPENSE"]);

export const payments = pgTable(
  "payments",
  {
    id: id(),
    memberId: text("member_id")
      .notNull()
      .references(() => members.id),
    amount: integer("amount").notNull(),
    provider: paymentProvider("provider").notNull(),
    phone: text("phone"),
    status: paymentStatus("status").notNull().default("EN_ATTENTE"),
    providerRef: text("provider_ref"), // référence de la transaction, déclarée par le membre
    paidTo: text("paid_to"), // numéro de l'association affiché au membre lors de sa déclaration
    proofKey: text("proof_key"),
    proofName: text("proof_name"),
    proofType: text("proof_type"),
    rejectionReason: text("rejection_reason"),
    receiptNumber: text("receipt_number").unique(), // R-2026-0418
    createdAt: createdAt(),
    confirmedAt: timestamp("confirmed_at", { withTimezone: true }),
  },
  // Une référence ne sert qu'une fois par opérateur ; elle se réutilise après un refus (erreur de saisie).
  (t) => [uniqueIndex("payments_provider_ref_uq").on(t.provider, t.providerRef).where(sql`${t.status} <> 'ECHOUE' and ${t.providerRef} is not null`)],
);

/** Numéros officiels de l'association : un opérateur sans numéro n'est pas proposé aux membres. */
export const paymentAccounts = pgTable("payment_accounts", {
  provider: paymentProvider("provider").primaryKey(),
  number: text("number").notNull(),
  holder: text("holder").notNull(),
  updatedAt: updatedAt(),
});

export const dues = pgTable(
  "dues",
  {
    id: id(),
    memberId: text("member_id")
      .notNull()
      .references(() => members.id, { onDelete: "cascade" }),
    kind: dueKind("kind").notNull(),
    period: text("period").notNull(), // "2026-10"
    amount: integer("amount").notNull(), // Ariary
    status: dueStatus("status").notNull().default("A_PAYER"),
    paidAt: timestamp("paid_at", { withTimezone: true }),
    paymentId: text("payment_id").references(() => payments.id),
    createdAt: createdAt(),
  },
  (t) => [uniqueIndex("dues_member_kind_period_uq").on(t.memberId, t.kind, t.period), index("dues_status_idx").on(t.status)],
);

/**
 * Journal comptable. Statuts, art. 21 : aucune écriture validée ne peut être modifiée ni supprimée.
 * Un déclencheur PostgreSQL (migration 0001) l'interdit ; les erreurs se corrigent par une rectification.
 */
export const ledgerEntries = pgTable("ledger_entries", {
  id: id(),
  number: serial("number").notNull().unique(),
  date: date("date", { mode: "date" }).notNull().defaultNow(),
  label: text("label").notNull(),
  direction: ledgerDirection("direction").notNull(),
  amount: integer("amount").notNull(),
  pieceRef: text("piece_ref"),
  paymentId: text("payment_id")
    .unique()
    .references(() => payments.id),
  correctsId: text("corrects_id"),
  /** Compte du livre (`LEDGER_ACCOUNTS`) ; vide pour les écritures antérieures au livre, qui ne peuvent plus être modifiées. */
  account: text("account"),
  /** Commission à laquelle l'écriture se rapporte (vide = générale), pour le suivi du budget. */
  commissionId: text("commission_id").references(() => commissions.id),
  createdBy: text("created_by"),
  createdAt: createdAt(),
});

// ---------------------------------------------------------------------------
// Actualités, événements, contact, traçabilité
// ---------------------------------------------------------------------------

/** FORMATION : session animée par des membres, avec un domaine et un nombre de places. */
export const postType = pgEnum("post_type", ["ARTICLE", "EVENEMENT", "ANNONCE", "FORMATION"]);
export const visibility = pgEnum("visibility", ["PUBLIC", "MEMBRES"]);

export const posts = pgTable(
  "posts",
  {
    id: id(),
    slug: text("slug").notNull().unique(),
    type: postType("type").notNull(),
    title: text("title").notNull(),
    excerpt: text("excerpt").notNull(),
    body: text("body").notNull(),
    imageUrl: text("image_url"),
    visibility: visibility("visibility").notNull().default("PUBLIC"),
    eventAt: timestamp("event_at", { withTimezone: true }),
    location: text("location"),
    /** Formation : domaine (Bureautique, Langues…) et nombre de places (vide = sans limite). */
    domain: text("domain"),
    capacity: integer("capacity"),
    publishedAt: timestamp("published_at", { withTimezone: true }).notNull().defaultNow(),
    authorId: text("author_id").references(() => members.id),
  },
  (t) => [index("posts_visibility_published_idx").on(t.visibility, t.publishedAt)],
);

/**
 * Documents officiels (statuts, règlement intérieur, PV, rapports…), publiés par la Secrétaire générale, le CA ou l'administrateur.
 * Une nouvelle version des statuts, du règlement ou de la présentation archive la précédente (`archivedAt`), sans la supprimer.
 */
export const officialDocuments = pgTable(
  "official_documents",
  {
    id: id(),
    kind: text("kind").notNull(),
    title: text("title").notNull(),
    description: text("description"),
    adoptedOn: date("adopted_on", { mode: "date" }),
    visibility: visibility("visibility").notNull().default("PUBLIC"),
    storageKey: text("storage_key").notNull(),
    filename: text("filename").notNull(),
    size: integer("size").notNull(),
    publishedBy: text("published_by").notNull(),
    publishedAt: createdAt(),
    archivedAt: timestamp("archived_at", { withTimezone: true }),
  },
  (t) => [index("official_documents_kind_idx").on(t.kind, t.archivedAt)],
);

/**
 * Ressources de l'espace « Apprendre » : texte, et si besoin une vidéo YouTube (lien seulement) et un PDF.
 * Réservées aux membres par défaut, ou en vitrine publique. Publiées par les responsables de la Commission formation et projets,
 * la Secrétaire générale et l'administrateur ; « Retirer » archive (jamais supprimé).
 */
export const resources = pgTable(
  "resources",
  {
    id: id(),
    theme: text("theme").notNull(),
    title: text("title").notNull(),
    summary: text("summary").notNull(),
    body: text("body").notNull(),
    videoUrl: text("video_url"),
    fileKey: text("file_key"),
    fileName: text("file_name"),
    visibility: visibility("visibility").notNull().default("MEMBRES"),
    authorId: text("author_id").notNull().references(() => members.id),
    publishedAt: createdAt(),
    archivedAt: timestamp("archived_at", { withTimezone: true }),
  },
  (t) => [index("resources_theme_idx").on(t.theme, t.archivedAt)],
);

export const eventRegistrations = pgTable(
  "event_registrations",
  {
    id: id(),
    postId: text("post_id")
      .notNull()
      .references(() => posts.id, { onDelete: "cascade" }),
    memberId: text("member_id").references(() => members.id),
    name: text("name"),
    phone: text("phone"),
    createdAt: createdAt(),
  },
  /** Inscription publique (sans compte) : un même numéro, normalisé « 0341234567 », ne s'inscrit qu'une fois. */
  (t) => [uniqueIndex("event_registrations_member_uq").on(t.postId, t.memberId), uniqueIndex("event_registrations_phone_uq").on(t.postId, t.phone)],
);

// ---------------------------------------------------------------------------
// Offres (stages, emplois, bénévolat), coups de main, demandes d'entrée en commission
// ---------------------------------------------------------------------------

export const offerType = pgEnum("offer_type", ["STAGE", "EMPLOI", "BENEVOLAT"]);
/** Une offre proposée par un membre n'est visible qu'une fois validée par un dirigeant. */
export const offerStatus = pgEnum("offer_status", ["PROPOSEE", "PUBLIEE", "REFUSEE", "CLOTUREE"]);

export const offers = pgTable(
  "offers",
  {
    id: id(),
    authorId: text("author_id")
      .notNull()
      .references(() => members.id),
    type: offerType("type").notNull(),
    title: text("title").notNull(),
    description: text("description").notNull(),
    location: text("location"),
    status: offerStatus("status").notNull().default("PROPOSEE"),
    decidedBy: text("decided_by"),
    decidedAt: timestamp("decided_at", { withTimezone: true }),
    decisionNote: text("decision_note"),
    createdAt: createdAt(),
  },
  (t) => [index("offers_status_idx").on(t.status)],
);

/** CV du membre (« Mon CV ») : données saisies (titre, profil, expériences, formations, langues…), visibles de lui seul. */
export const memberCvs = pgTable("member_cvs", {
  memberId: text("member_id")
    .primaryKey()
    .references(() => members.id, { onDelete: "cascade" }),
  data: jsonb("data").notNull(),
  updatedAt: updatedAt(),
});

export const ticketKind = pgEnum("ticket_kind", ["BUG", "AMELIORATION"]);
export const ticketStatus = pgEnum("ticket_status", ["NOUVEAU", "EN_COURS", "RESOLU", "REFUSE"]);

/** « Signaler un problème » : bug ou idée d'amélioration du site, traité par l'administrateur (T-0001, T-0002…). */
export const tickets = pgTable(
  "tickets",
  {
    id: id(),
    number: serial("number").notNull().unique(),
    memberId: text("member_id")
      .notNull()
      .references(() => members.id),
    kind: ticketKind("kind").notNull(),
    title: text("title").notNull(),
    description: text("description").notNull(),
    /** Page où était la personne et navigateur utilisé : notés automatiquement pour reproduire un bug. */
    page: text("page"),
    userAgent: text("user_agent"),
    screenshotKey: text("screenshot_key"),
    status: ticketStatus("status").notNull().default("NOUVEAU"),
    adminNote: text("admin_note"),
    handledBy: text("handled_by"),
    handledAt: timestamp("handled_at", { withTimezone: true }),
    createdAt: createdAt(),
  },
  (t) => [index("tickets_status_idx").on(t.status), index("tickets_member_idx").on(t.memberId)],
);

export const proposalKind = pgEnum("proposal_kind", ["ATELIER", "PROJET"]);
export const proposalStatus = pgEnum("proposal_status", ["RECUE", "RETENUE", "NON_RETENUE"]);

/** Proposition d'atelier ou idée de projet d'un membre, suivie dans Dirigeants › Propositions des membres. */
export const proposals = pgTable(
  "proposals",
  {
    id: id(),
    memberId: text("member_id")
      .notNull()
      .references(() => members.id),
    kind: proposalKind("kind").notNull(),
    title: text("title").notNull(),
    details: text("details").notNull(),
    status: proposalStatus("status").notNull().default("RECUE"),
    decidedBy: text("decided_by"),
    decidedAt: timestamp("decided_at", { withTimezone: true }),
    decisionNote: text("decision_note"),
    createdAt: createdAt(),
  },
  (t) => [index("proposals_status_idx").on(t.status), index("proposals_member_idx").on(t.memberId)],
);

/** « Je suis intéressé(e) » : les coordonnées du membre sont transmises à l'auteur de l'offre. */
export const offerInterests = pgTable(
  "offer_interests",
  {
    offerId: text("offer_id")
      .notNull()
      .references(() => offers.id, { onDelete: "cascade" }),
    memberId: text("member_id")
      .notNull()
      .references(() => members.id),
    createdAt: createdAt(),
  },
  (t) => [primaryKey({ columns: [t.offerId, t.memberId] })],
);

/** « Demander un coup de main » à un membre de l'annuaire des compétences (une fois par membre). */
export const helpRequests = pgTable(
  "help_requests",
  {
    fromId: text("from_id")
      .notNull()
      .references(() => members.id),
    toId: text("to_id")
      .notNull()
      .references(() => members.id),
    createdAt: createdAt(),
  },
  (t) => [primaryKey({ columns: [t.fromId, t.toId] })],
);

/** Demande d'entrée dans une commission, acceptée ou refusée par le CA, le Coordonnateur ou l'administrateur. */
export const commissionRequestStatus = pgEnum("commission_request_status", ["DEMANDEE", "ACCEPTEE", "REFUSEE"]);

export const commissionRequests = pgTable(
  "commission_requests",
  {
    id: id(),
    memberId: text("member_id")
      .notNull()
      .references(() => members.id, { onDelete: "cascade" }),
    commissionId: text("commission_id")
      .notNull()
      .references(() => commissions.id, { onDelete: "cascade" }),
    status: commissionRequestStatus("status").notNull().default("DEMANDEE"),
    decidedBy: text("decided_by"),
    decidedAt: timestamp("decided_at", { withTimezone: true }),
    createdAt: createdAt(),
  },
  // Une seule demande en attente par membre et par commission.
  (t) => [uniqueIndex("commission_requests_pending_uq").on(t.memberId, t.commissionId).where(sql`status = 'DEMANDEE'`)],
);

// ---------------------------------------------------------------------------
// Messagerie des membres : assistant automatique, puis responsables
// ---------------------------------------------------------------------------

export const messageRecipient = pgEnum("message_recipient", ["ASSISTANT", "TRESORIER", "SECRETARIAT", "COORDONNATEUR", "COMMISSION_SOCIALE"]);
export const messageSender = pgEnum("message_sender", ["MEMBRE", "ASSISTANT", "EQUIPE"]);

/** Une conversation par membre et par destinataire. Les dates de lecture servent aux pastilles « non lu ». */
export const conversations = pgTable(
  "conversations",
  {
    id: id(),
    memberId: text("member_id")
      .notNull()
      .references(() => members.id, { onDelete: "cascade" }),
    recipient: messageRecipient("recipient").notNull(),
    lastMessageAt: timestamp("last_message_at", { withTimezone: true }).notNull().defaultNow(),
    lastSender: messageSender("last_sender").notNull().default("MEMBRE"),
    memberReadAt: timestamp("member_read_at", { withTimezone: true }),
    staffReadAt: timestamp("staff_read_at", { withTimezone: true }),
    createdAt: createdAt(),
  },
  (t) => [uniqueIndex("conversations_member_recipient_uq").on(t.memberId, t.recipient), index("conversations_last_idx").on(t.lastMessageAt)],
);

export const messages = pgTable(
  "messages",
  {
    id: id(),
    conversationId: text("conversation_id")
      .notNull()
      .references(() => conversations.id, { onDelete: "cascade" }),
    sender: messageSender("sender").notNull(),
    /** Membre qui écrit (le membre lui-même, ou le dirigeant qui répond). Vide pour l'assistant. */
    authorId: text("author_id").references(() => members.id),
    body: text("body").notNull(),
    /** Assistant : liens utiles et boutons de réponse rapide (« MENU » ou « TRANSFERT »). */
    links: jsonb("links").$type<{ label: string; href: string }[]>(),
    chips: text("chips"),
    attachmentKey: text("attachment_key"),
    attachmentName: text("attachment_name"),
    attachmentType: text("attachment_type"),
    createdAt: createdAt(),
  },
  (t) => [index("messages_conversation_idx").on(t.conversationId, t.createdAt)],
);

export const contactMessages = pgTable("contact_messages", {
  id: id(),
  name: text("name").notNull(),
  email: text("email").notNull(),
  phone: text("phone"),
  subject: text("subject").notNull(),
  message: text("message").notNull(),
  handled: boolean("handled").notNull().default(false),
  createdAt: createdAt(),
});

/** Aide de solidarité (RI art. 6) : 50 000 Ar au membre, 25 000 Ar à sa famille proche. */
export const solidarityKind = pgEnum("solidarity_kind", ["MARIAGE", "NAISSANCE", "MALADIE", "DECES"]);
export const solidarityConcerns = pgEnum("solidarity_concerns", ["MEMBRE", "FAMILLE"]);
export const solidarityStatus = pgEnum("solidarity_status", ["DEMANDEE", "ACCORDEE", "REFUSEE", "VERSEE"]);

export const solidarityRequests = pgTable(
  "solidarity_requests",
  {
    id: id(),
    memberId: text("member_id")
      .notNull()
      .references(() => members.id),
    kind: solidarityKind("kind").notNull(),
    concerns: solidarityConcerns("concerns").notNull(),
    eventDate: date("event_date", { mode: "date" }).notNull(),
    message: text("message"),
    /** Pièce jointe facultative (certificat, faire-part…), visible des dirigeants seulement. */
    attachmentKey: text("attachment_key"),
    attachmentName: text("attachment_name"),
    attachmentType: text("attachment_type"),
    /** Montant fixé à la demande selon le bénéficiaire. */
    amount: integer("amount").notNull(),
    status: solidarityStatus("status").notNull().default("DEMANDEE"),
    decidedAt: timestamp("decided_at", { withTimezone: true }),
    decidedBy: text("decided_by"),
    decisionNote: text("decision_note"),
    /** Versement enregistré au journal comptable (dépense). */
    paidAt: timestamp("paid_at", { withTimezone: true }),
    createdAt: createdAt(),
  },
  // Une même déclaration envoyée deux fois ne crée qu'une demande.
  (t) => [uniqueIndex("solidarity_requests_uq").on(t.memberId, t.kind, t.concerns, t.eventDate), index("solidarity_requests_status_idx").on(t.status)],
);

/**
 * Budget annuel : préparé en brouillon (lignes générales et lignes des commissions), adopté par le CA, puis verrouillé.
 * Une modification passe par un budget rectificatif (version suivante) ; à son adoption, l'ancien devient « remplacé ».
 */
export const budgetStatus = pgEnum("budget_status", ["BROUILLON", "ADOPTE", "REMPLACE"]);

export const budgets = pgTable(
  "budgets",
  {
    id: id(),
    year: integer("year").notNull(),
    version: integer("version").notNull(),
    status: budgetStatus("status").notNull().default("BROUILLON"),
    /** Date de la réunion du CA qui l'a adopté. */
    adoptedOn: date("adopted_on", { mode: "date" }),
    adoptedBy: text("adopted_by"),
    createdBy: text("created_by").notNull(),
    createdAt: createdAt(),
  },
  (t) => [uniqueIndex("budgets_year_version_uq").on(t.year, t.version), uniqueIndex("budgets_draft_uq").on(t.year).where(sql`status = 'BROUILLON'`)],
);

/** Une ligne par compte du livre et par commission (commission vide = budget général). */
export const budgetLines = pgTable(
  "budget_lines",
  {
    id: id(),
    budgetId: text("budget_id")
      .notNull()
      .references(() => budgets.id),
    account: text("account").notNull(),
    commissionId: text("commission_id").references(() => commissions.id),
    label: text("label"),
    amount: integer("amount").notNull(),
    createdBy: text("created_by").notNull(),
    createdAt: createdAt(),
  },
  (t) => [uniqueIndex("budget_lines_uq").on(t.budgetId, t.account, sql`coalesce(${t.commissionId}, '')`)],
);

/**
 * Pièces de dépense. Statuts, art. 22 : signée par le Trésorier, visée par le CA, puis payée (écriture au journal).
 * Une pièce rejetée reste dans l'historique ; une nouvelle pièce peut être préparée pour la même aide.
 */
export const expenseStatus = pgEnum("expense_status", ["A_SIGNER", "A_VISER", "A_PAYER", "PAYEE", "REJETEE"]);

export const expenses = pgTable(
  "expenses",
  {
    id: id(),
    number: serial("number").notNull().unique(),
    label: text("label").notNull(),
    amount: integer("amount").notNull(),
    /** Compte du livre de la future écriture de dépense (`LEDGER_ACCOUNTS`). */
    account: text("account"),
    /** Ligne du budget adopté à laquelle la dépense est imputée (vide = hors budget). */
    budgetLineId: text("budget_line_id").references(() => budgetLines.id),
    /** Activité du plan d'action que la dépense sert (facultatif) : réalisé par activité dans le suivi et l'évaluation. */
    activityId: text("activity_id").references((): AnyPgColumn => actionPlanActivities.id),
    solidarityRequestId: text("solidarity_request_id").references(() => solidarityRequests.id),
    status: expenseStatus("status").notNull().default("A_SIGNER"),
    createdBy: text("created_by").notNull(),
    signedBy: text("signed_by"),
    signedAt: timestamp("signed_at", { withTimezone: true }),
    visaBy: text("visa_by"),
    visaAt: timestamp("visa_at", { withTimezone: true }),
    rejectedBy: text("rejected_by"),
    rejectReason: text("reject_reason"),
    ledgerEntryId: text("ledger_entry_id")
      .unique()
      .references(() => ledgerEntries.id),
    paidAt: timestamp("paid_at", { withTimezone: true }),
    createdAt: createdAt(),
  },
  (t) => [uniqueIndex("expenses_aid_uq").on(t.solidarityRequestId).where(sql`status <> 'REJETEE'`), index("expenses_status_idx").on(t.status)],
);

// ---------------------------------------------------------------------------
// Plan d'action annuel : objectifs et activités, préparé par le bureau exécutif, adopté par le CA
// ---------------------------------------------------------------------------

export const actionPlanStatus = pgEnum("action_plan_status", ["BROUILLON", "ADOPTE", "REMPLACE"]);

/** Une version du plan d'une année ; comme le budget, un plan adopté ne change plus : on prépare un plan révisé. */
export const actionPlans = pgTable(
  "action_plans",
  {
    id: id(),
    year: integer("year").notNull(),
    version: integer("version").notNull(),
    status: actionPlanStatus("status").notNull().default("BROUILLON"),
    /** Date de la réunion du CA qui l'a adopté. */
    adoptedOn: date("adopted_on", { mode: "date" }),
    adoptedBy: text("adopted_by"),
    createdBy: text("created_by").notNull(),
    createdAt: createdAt(),
  },
  (t) => [uniqueIndex("action_plans_year_version_uq").on(t.year, t.version), uniqueIndex("action_plans_draft_uq").on(t.year).where(sql`status = 'BROUILLON'`)],
);

export const actionPlanObjectives = pgTable(
  "action_plan_objectives",
  {
    id: id(),
    planId: text("plan_id")
      .notNull()
      .references(() => actionPlans.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    description: text("description"),
    createdBy: text("created_by").notNull(),
    createdAt: createdAt(),
  },
  (t) => [index("action_plan_objectives_plan_idx").on(t.planId)],
);

/** Activité prévue : une catégorie (`PLAN_CATEGORIES`), la commission qui la porte (vide = bureau exécutif), la période et le résultat attendu. */
export const actionPlanActivities = pgTable(
  "action_plan_activities",
  {
    id: id(),
    planId: text("plan_id")
      .notNull()
      .references(() => actionPlans.id, { onDelete: "cascade" }),
    objectiveId: text("objective_id")
      .notNull()
      .references(() => actionPlanObjectives.id),
    category: text("category").notNull(),
    title: text("title").notNull(),
    description: text("description"),
    commissionId: text("commission_id").references(() => commissions.id),
    /** Mois de début et de fin (1 à 12) ; vides = période à préciser. */
    startMonth: integer("start_month"),
    endMonth: integer("end_month"),
    /** Résultat attendu ou indicateur (ex. « 4 ateliers, 80 participants »). */
    expectedResult: text("expected_result"),
    /** Activité du plan précédent dont celle-ci est la copie (plan révisé) : ses missions la suivent à l'adoption. */
    copiedFromId: text("copied_from_id"),
    createdBy: text("created_by").notNull(),
    createdAt: createdAt(),
  },
  (t) => [index("action_plan_activities_plan_idx").on(t.planId)],
);

// ---------------------------------------------------------------------------
// Organigramme et responsabilités : missions confiées aux membres
// ---------------------------------------------------------------------------

/** RESPONSABLE : porte l'activité ou la mission (un seul par activité) · APPUI : aide le responsable. */
export const missionRole = pgEnum("mission_role", ["RESPONSABLE", "APPUI"]);

/**
 * Mission confiée à un membre : sur une activité du plan d'action adopté (`activityId`), ou mission libre hors plan (`title`).
 * Attribuée par le bureau exécutif, ou par le responsable d'une commission pour sa commission et son équipe.
 */
export const missions = pgTable(
  "missions",
  {
    id: id(),
    year: integer("year").notNull(),
    memberId: text("member_id")
      .notNull()
      .references(() => members.id),
    role: missionRole("role").notNull().default("RESPONSABLE"),
    activityId: text("activity_id").references(() => actionPlanActivities.id),
    title: text("title"),
    description: text("description"),
    /** Commission de la mission libre (vide = bureau exécutif) ; pour une activité, c'est celle de l'activité. */
    commissionId: text("commission_id").references(() => commissions.id),
    startsOn: date("starts_on", { mode: "string" }),
    endsOn: date("ends_on", { mode: "string" }),
    createdBy: text("created_by").notNull(),
    createdAt: createdAt(),
  },
  (t) => [
    index("missions_member_idx").on(t.memberId),
    index("missions_year_idx").on(t.year),
    uniqueIndex("missions_activity_member_uq").on(t.activityId, t.memberId).where(sql`activity_id is not null`),
    uniqueIndex("missions_activity_responsable_uq").on(t.activityId).where(sql`activity_id is not null and role = 'RESPONSABLE'`),
    check("missions_activity_or_title", sql`activity_id is not null or title is not null`),
  ],
);

// ---------------------------------------------------------------------------
// Fiches de projet : préparation d'une activité du plan par son responsable, validation par le bureau
// ---------------------------------------------------------------------------

export const projectSheetStatus = pgEnum("project_sheet_status", ["BROUILLON", "SOUMISE", "VALIDEE", "A_REVOIR"]);

/** Une fiche par activité du plan adopté ; contenu JSON validé par `projectSheetSchema` (packages/shared). */
export const projectSheets = pgTable("project_sheets", {
  id: id(),
  activityId: text("activity_id")
    .notNull()
    .unique()
    .references(() => actionPlanActivities.id),
  status: projectSheetStatus("status").notNull().default("BROUILLON"),
  content: jsonb("content").notNull(),
  updatedBy: text("updated_by").notNull(),
  updatedAt: updatedAt(),
  submittedBy: text("submitted_by"),
  submittedAt: timestamp("submitted_at", { withTimezone: true }),
  decidedBy: text("decided_by"),
  decidedAt: timestamp("decided_at", { withTimezone: true }),
  /** Commentaire du bureau (obligatoire pour « À revoir »). */
  decisionNote: text("decision_note"),
  createdAt: createdAt(),
});

// ---------------------------------------------------------------------------
// Suivi et évaluation des activités du plan
// ---------------------------------------------------------------------------

export const followUpStatus = pgEnum("follow_up_status", ["A_VENIR", "EN_COURS", "REALISEE", "REPORTEE", "ANNULEE"]);
/** Appréciation finale du bureau exécutif sur une activité réalisée ou annulée. */
export const appraisal = pgEnum("appraisal", ["ATTEINT", "PARTIEL", "NON_ATTEINT"]);

/** Suivi d'une activité du plan adopté, tenu par son responsable (et ses appuis) ou par le bureau, qui donne l'appréciation. */
export const activityFollowUps = pgTable("activity_follow_ups", {
  id: id(),
  activityId: text("activity_id")
    .notNull()
    .unique()
    .references(() => actionPlanActivities.id),
  status: followUpStatus("status").notNull().default("A_VENIR"),
  /** Avancement de 0 à 100 %. */
  progress: integer("progress").notNull().default(0),
  /** Date de réalisation (fin de l'activité). */
  doneOn: date("done_on", { mode: "string" }),
  participants: integer("participants"),
  results: text("results"),
  difficulties: text("difficulties"),
  lessons: text("lessons"),
  updatedBy: text("updated_by").notNull(),
  updatedAt: updatedAt(),
  appraisal: appraisal("appraisal"),
  appraisalNote: text("appraisal_note"),
  appraisedBy: text("appraised_by"),
  appraisedAt: timestamp("appraised_at", { withTimezone: true }),
  createdAt: createdAt(),
});

// ---------------------------------------------------------------------------
// Calendrier général annuel : rendez-vous saisis par le bureau (le reste vient du plan, des actualités et des AG)
// ---------------------------------------------------------------------------

/** MEMBRES : visible de tous les membres · DIRIGEANTS : rendez-vous interne, visible des dirigeants seuls. */
export const calendarVisibility = pgEnum("calendar_visibility", ["MEMBRES", "DIRIGEANTS"]);

/** Rendez-vous qui n'existe nulle part ailleurs : réunion du CA ou du bureau, échéance, fête… (`CALENDAR_KINDS`). */
export const calendarEntries = pgTable(
  "calendar_entries",
  {
    id: id(),
    kind: text("kind").notNull(),
    title: text("title").notNull(),
    day: date("day", { mode: "string" }).notNull(),
    /** Dernier jour d'un rendez-vous sur plusieurs jours (vide = un seul jour). */
    endDay: date("end_day", { mode: "string" }),
    location: text("location"),
    details: text("details"),
    visibility: calendarVisibility("visibility").notNull().default("MEMBRES"),
    createdBy: text("created_by").notNull(),
    createdAt: createdAt(),
  },
  (t) => [index("calendar_entries_day_idx").on(t.day)],
);

export const auditLogs = pgTable("audit_logs", {
  id: id(),
  actorId: text("actor_id"),
  action: text("action").notNull(),
  target: text("target"),
  details: jsonb("details"),
  createdAt: createdAt(),
});

/** Compteurs pour les numéros lisibles (membres, candidatures, reçus). */
export const counters = pgTable("counters", {
  key: text("key").primaryKey(),
  value: integer("value").notNull().default(0),
});

// ---------------------------------------------------------------------------
// Autodiscipline : données personnelles du membre, affichées à lui seul
// ---------------------------------------------------------------------------

export const goalStatus = pgEnum("goal_status", ["EN_COURS", "ATTEINT", "ABANDONNE"]);
export const reviewKind = pgEnum("review_kind", ["JOUR", "SEMAINE"]);

export const goals = pgTable(
  "discipline_goals",
  {
    id: id(),
    memberId: text("member_id")
      .notNull()
      .references(() => members.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    dueOn: date("due_on", { mode: "string" }),
    status: goalStatus("status").notNull().default("EN_COURS"),
    closedAt: timestamp("closed_at", { withTimezone: true }),
    createdAt: createdAt(),
  },
  (t) => [index("discipline_goals_member_idx").on(t.memberId)],
);

export const habits = pgTable(
  "discipline_habits",
  {
    id: id(),
    memberId: text("member_id")
      .notNull()
      .references(() => members.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    stoppedAt: timestamp("stopped_at", { withTimezone: true }),
    createdAt: createdAt(),
  },
  (t) => [index("discipline_habits_member_idx").on(t.memberId)],
);

export const habitChecks = pgTable(
  "discipline_habit_checks",
  {
    habitId: text("habit_id")
      .notNull()
      .references(() => habits.id, { onDelete: "cascade" }),
    day: date("day", { mode: "string" }).notNull(),
  },
  (t) => [primaryKey({ columns: [t.habitId, t.day] })],
);

/** Un bilan par jour ou par semaine, au choix du membre ; `periodStart` est le jour, ou le lundi de la semaine. */
export const reviews = pgTable(
  "discipline_reviews",
  {
    id: id(),
    memberId: text("member_id")
      .notNull()
      .references(() => members.id, { onDelete: "cascade" }),
    kind: reviewKind("kind").notNull(),
    periodStart: date("period_start", { mode: "string" }).notNull(),
    wins: text("wins"),
    blocks: text("blocks"),
    priority: text("priority"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [uniqueIndex("discipline_reviews_period_uq").on(t.memberId, t.kind, t.periodStart)],
);

// ---------------------------------------------------------------------------
// Relations (requêtes « db.query.* »)
// ---------------------------------------------------------------------------

export const userRelations = relations(user, ({ one }) => ({ member: one(members) }));

export const membersRelations = relations(members, ({ one, many }) => ({
  user: one(user, { fields: [members.userId], references: [user.id] }),
  parent: one(members, { fields: [members.parentId], references: [members.id], relationName: "parent" }),
  sponsor: one(members, { fields: [members.sponsorId], references: [members.id], relationName: "sponsor" }),
  section: one(sections, { fields: [members.sectionId], references: [sections.id] }),
  mandates: many(mandates),
  dues: many(dues),
  payments: many(payments),
  commissions: many(commissionMemberships),
}));

export const mandatesRelations = relations(mandates, ({ one }) => ({
  member: one(members, { fields: [mandates.memberId], references: [members.id] }),
  commission: one(commissions, { fields: [mandates.commissionId], references: [commissions.id] }),
  section: one(sections, { fields: [mandates.sectionId], references: [sections.id] }),
}));

export const commissionsRelations = relations(commissions, ({ many }) => ({
  memberships: many(commissionMemberships),
  mandates: many(mandates),
}));

export const commissionMembershipsRelations = relations(commissionMemberships, ({ one }) => ({
  member: one(members, { fields: [commissionMemberships.memberId], references: [members.id] }),
  commission: one(commissions, { fields: [commissionMemberships.commissionId], references: [commissions.id] }),
}));

export const applicationsRelations = relations(applications, ({ one, many }) => ({
  sponsor: one(members, { fields: [applications.sponsorId], references: [members.id] }),
  member: one(members, { fields: [applications.memberId], references: [members.id] }),
  documents: many(applicationDocuments),
}));

export const applicationDocumentsRelations = relations(applicationDocuments, ({ one }) => ({
  application: one(applications, { fields: [applicationDocuments.applicationId], references: [applications.id] }),
}));

export const duesRelations = relations(dues, ({ one }) => ({
  member: one(members, { fields: [dues.memberId], references: [members.id] }),
  payment: one(payments, { fields: [dues.paymentId], references: [payments.id] }),
}));

export const paymentsRelations = relations(payments, ({ one, many }) => ({
  member: one(members, { fields: [payments.memberId], references: [members.id] }),
  dues: many(dues),
}));

export const postsRelations = relations(posts, ({ one, many }) => ({
  author: one(members, { fields: [posts.authorId], references: [members.id] }),
  registrations: many(eventRegistrations),
}));

export const eventRegistrationsRelations = relations(eventRegistrations, ({ one }) => ({
  post: one(posts, { fields: [eventRegistrations.postId], references: [posts.id] }),
  member: one(members, { fields: [eventRegistrations.memberId], references: [members.id] }),
}));

export const assembliesRelations = relations(assemblies, ({ one, many }) => ({
  president: one(members, { fields: [assemblies.presidentId], references: [members.id], relationName: "president" }),
  secretary: one(members, { fields: [assemblies.secretaryId], references: [members.id], relationName: "secretary" }),
  previous: one(assemblies, { fields: [assemblies.previousId], references: [assemblies.id] }),
  attendances: many(assemblyAttendances),
  resolutions: many(resolutions),
}));

export const assemblyAttendancesRelations = relations(assemblyAttendances, ({ one }) => ({
  assembly: one(assemblies, { fields: [assemblyAttendances.assemblyId], references: [assemblies.id] }),
  member: one(members, { fields: [assemblyAttendances.memberId], references: [members.id] }),
}));

export const solidarityRequestsRelations = relations(solidarityRequests, ({ one }) => ({
  member: one(members, { fields: [solidarityRequests.memberId], references: [members.id] }),
}));

export const budgetsRelations = relations(budgets, ({ many }) => ({
  lines: many(budgetLines),
}));

export const budgetLinesRelations = relations(budgetLines, ({ one }) => ({
  budget: one(budgets, { fields: [budgetLines.budgetId], references: [budgets.id] }),
  commission: one(commissions, { fields: [budgetLines.commissionId], references: [commissions.id] }),
}));

export const actionPlansRelations = relations(actionPlans, ({ many }) => ({
  objectives: many(actionPlanObjectives),
  activities: many(actionPlanActivities),
}));

export const actionPlanObjectivesRelations = relations(actionPlanObjectives, ({ one, many }) => ({
  plan: one(actionPlans, { fields: [actionPlanObjectives.planId], references: [actionPlans.id] }),
  activities: many(actionPlanActivities),
}));

export const actionPlanActivitiesRelations = relations(actionPlanActivities, ({ one, many }) => ({
  missions: many(missions),
  sheet: one(projectSheets),
  followUp: one(activityFollowUps),
  expenses: many(expenses),
  plan: one(actionPlans, { fields: [actionPlanActivities.planId], references: [actionPlans.id] }),
  objective: one(actionPlanObjectives, { fields: [actionPlanActivities.objectiveId], references: [actionPlanObjectives.id] }),
  commission: one(commissions, { fields: [actionPlanActivities.commissionId], references: [commissions.id] }),
}));

export const activityFollowUpsRelations = relations(activityFollowUps, ({ one }) => ({
  activity: one(actionPlanActivities, { fields: [activityFollowUps.activityId], references: [actionPlanActivities.id] }),
}));

export const projectSheetsRelations = relations(projectSheets, ({ one }) => ({
  activity: one(actionPlanActivities, { fields: [projectSheets.activityId], references: [actionPlanActivities.id] }),
}));

export const missionsRelations = relations(missions, ({ one }) => ({
  member: one(members, { fields: [missions.memberId], references: [members.id] }),
  activity: one(actionPlanActivities, { fields: [missions.activityId], references: [actionPlanActivities.id] }),
  commission: one(commissions, { fields: [missions.commissionId], references: [commissions.id] }),
}));

export const expensesRelations = relations(expenses, ({ one }) => ({
  line: one(budgetLines, { fields: [expenses.budgetLineId], references: [budgetLines.id] }),
  activity: one(actionPlanActivities, { fields: [expenses.activityId], references: [actionPlanActivities.id] }),
  aid: one(solidarityRequests, { fields: [expenses.solidarityRequestId], references: [solidarityRequests.id] }),
  creator: one(members, { fields: [expenses.createdBy], references: [members.id], relationName: "expense_creator" }),
  signer: one(members, { fields: [expenses.signedBy], references: [members.id], relationName: "expense_signer" }),
  approver: one(members, { fields: [expenses.visaBy], references: [members.id], relationName: "expense_approver" }),
}));

export const offersRelations = relations(offers, ({ one, many }) => ({
  author: one(members, { fields: [offers.authorId], references: [members.id] }),
  interests: many(offerInterests),
}));

export const ticketsRelations = relations(tickets, ({ one }) => ({
  member: one(members, { fields: [tickets.memberId], references: [members.id] }),
}));

export const proposalsRelations = relations(proposals, ({ one }) => ({
  member: one(members, { fields: [proposals.memberId], references: [members.id] }),
}));

export const offerInterestsRelations =relations(offerInterests, ({ one }) => ({
  offer: one(offers, { fields: [offerInterests.offerId], references: [offers.id] }),
  member: one(members, { fields: [offerInterests.memberId], references: [members.id] }),
}));

export const commissionRequestsRelations = relations(commissionRequests, ({ one }) => ({
  member: one(members, { fields: [commissionRequests.memberId], references: [members.id] }),
  commission: one(commissions, { fields: [commissionRequests.commissionId], references: [commissions.id] }),
}));

export const conversationsRelations = relations(conversations, ({ one, many }) => ({
  member: one(members, { fields: [conversations.memberId], references: [members.id] }),
  messages: many(messages),
}));

export const messagesRelations = relations(messages, ({ one }) => ({
  conversation: one(conversations, { fields: [messages.conversationId], references: [conversations.id] }),
  author: one(members, { fields: [messages.authorId], references: [members.id] }),
}));

export const exclusionProceduresRelations = relations(exclusionProcedures, ({ one }) => ({
  member: one(members, { fields: [exclusionProcedures.memberId], references: [members.id] }),
}));

export const resolutionsRelations = relations(resolutions, ({ one }) => ({
  assembly: one(assemblies, { fields: [resolutions.assemblyId], references: [assemblies.id] }),
}));

export const habitsRelations = relations(habits, ({ many }) => ({ checks: many(habitChecks) }));

export const habitChecksRelations = relations(habitChecks, ({ one }) => ({
  habit: one(habits, { fields: [habitChecks.habitId], references: [habits.id] }),
}));

export const resourcesRelations = relations(resources, ({ one }) => ({ author: one(members, { fields: [resources.authorId], references: [members.id] }) }));

// ---------------------------------------------------------------------------
// « Mon budget » : pratique personnelle (espace Apprendre), visible du membre seul, sans lien avec la comptabilité
// ---------------------------------------------------------------------------

export const personalBudgetEntries = pgTable(
  "personal_budget_entries",
  {
    id: id(),
    memberId: text("member_id")
      .notNull()
      .references(() => members.id, { onDelete: "cascade" }),
    day: date("day", { mode: "string" }).notNull(),
    /** Clé de BUDGET_CATEGORIES : elle dit s'il s'agit d'un revenu ou d'une dépense. */
    category: text("category").notNull(),
    amount: integer("amount").notNull(), // Ariary
    label: text("label"),
    createdAt: createdAt(),
  },
  (t) => [index("personal_budget_entries_member_day_idx").on(t.memberId, t.day)],
);

/** Objectif d'épargne mensuel du membre. */
export const personalBudgetGoals = pgTable("personal_budget_goals", {
  memberId: text("member_id")
    .primaryKey()
    .references(() => members.id, { onDelete: "cascade" }),
  monthlySaving: integer("monthly_saving").notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});
