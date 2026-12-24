import { z } from "zod";
import { OFFER_TYPES, PAYMENT_PROVIDERS, SOLIDARITE_CONCERNE, SOLIDARITE_EVENEMENTS } from "./constants";
import { normalizeReference } from "./rules";

const phone = z
  .string({ required_error: "Téléphone : champ obligatoire" })
  .trim()
  .regex(/^(\+261|0)\s?3[2-9](\s?\d){7}$/, "Numéro de téléphone malgache invalide (ex. : 034 12 345 67)");

const required = (label: string) =>
  z.string({ required_error: `${label} : champ obligatoire` }).trim().min(1, `${label} : champ obligatoire`);

/** Fiche de renseignement (candidature en ligne). Les pièces jointes sont validées à part. */
export const applicationSchema = z
  .object({
    lastName: required("Nom").max(80),
    firstNames: required("Prénoms").max(120),
    birthDate: z.coerce.date({ errorMap: () => ({ message: "Date de naissance : champ obligatoire" }) }),
    phone,
    email: z.string().trim().email("E-mail invalide").optional().or(z.literal("").transform(() => undefined)),
    address: required("Quartier / ville").max(160),
    profession: z.string().trim().max(120).optional(),
    skills: z.string().trim().max(300).optional(),
    expectations: z.string().trim().max(2000).optional(),
    category: z.enum(["ACTIF", "BIENFAITEUR"]).default("ACTIF"),
    sponsorship: z.enum(["PARRAIN", "ENTRETIEN"], { errorMap: () => ({ message: "Parrainage : choisissez une option" }) }),
    sponsorMemberId: z.string().optional(),
    parentName: z.string().trim().max(120).optional(),
    parentMemberNumber: z.string().trim().max(20).optional(),
    consent: z.literal(true, { errorMap: () => ({ message: "Vous devez accepter l'utilisation de vos données." }) }),
  })
  .superRefine((v, ctx) => {
    if (v.sponsorship === "PARRAIN" && !v.sponsorMemberId) {
      ctx.addIssue({ code: "custom", path: ["sponsorMemberId"], message: "Choisissez votre parrain." });
    }
    const today = new Date();
    let age = today.getFullYear() - v.birthDate.getFullYear();
    const m = today.getMonth() - v.birthDate.getMonth();
    if (m < 0 || (m === 0 && today.getDate() < v.birthDate.getDate())) age--;
    if (age < 0 || age > 120) ctx.addIssue({ code: "custom", path: ["birthDate"], message: "Date de naissance invalide." });
    if (age < 18) {
      if (!v.parentName) ctx.addIssue({ code: "custom", path: ["parentName"], message: "Nom du parent ou tuteur membre : obligatoire pour un mineur." });
      if (!v.parentMemberNumber) ctx.addIssue({ code: "custom", path: ["parentMemberNumber"], message: "Numéro de membre du parent : obligatoire pour un mineur." });
    }
  });

export type ApplicationInput = z.infer<typeof applicationSchema>;

/** Formulaire de contact public : toujours adressé à l'association. */
export const contactSchema = z.object({
  name: required("Nom").max(120),
  email: z.string({ required_error: "E-mail : champ obligatoire" }).trim().email("E-mail invalide"),
  phone: z.string().trim().max(30).optional(),
  subject: required("Objet").max(160),
  message: required("Message").max(5000),
});

export type ContactInput = z.infer<typeof contactSchema>;

/** Inscription d'un visiteur (sans compte) à un événement public. */
export const eventRegistrationSchema = z.object({
  name: required("Nom et prénom").max(120),
  phone,
});

const keys = <T extends object>(o: T) => Object.keys(o) as [keyof T & string, ...(keyof T & string)[]];

/** Déclaration d'un événement heureux ou douloureux (aide de solidarité). */
export const solidarityRequestSchema = z.object({
  kind: z.enum(keys(SOLIDARITE_EVENEMENTS), { errorMap: () => ({ message: "Type d'événement : champ obligatoire" }) }),
  concerns: z.enum(keys(SOLIDARITE_CONCERNE), { errorMap: () => ({ message: "Concerne : champ obligatoire" }) }),
  eventDate: z.coerce.date({ errorMap: () => ({ message: "Date : champ obligatoire" }) }),
  message: z.string().trim().max(1000).optional(),
});

/** Offre de stage, d'emploi ou de bénévolat proposée par un membre. */
export const offerSchema = z.object({
  type: z.enum(keys(OFFER_TYPES), { errorMap: () => ({ message: "Type : champ obligatoire" }) }),
  title: required("Intitulé").max(140),
  description: required("Description").max(2000),
  location: z.string().trim().max(120).optional(),
});

/** Proposition d'atelier ou idée de projet, transmise à la Commission formation et projets. */
export const proposalSchema = z.object({
  kind: z.enum(["ATELIER", "PROJET"]),
  title: required("Titre").max(140),
  details: required("Détails").max(2000),
});

/** Délibération du conseil d'administration sur une candidature. */
export const agrementSchema = z
  .object({
    meetingDate: z.coerce.date(),
    presents: z.coerce.number().int().min(1).max(7),
    pour: z.coerce.number().int().min(0).max(7),
    contre: z.coerce.number().int().min(0).max(7),
  })
  .refine((v) => v.pour + v.contre <= v.presents, { message: "Plus de votes que de membres présents.", path: ["pour"] });

export const paymentRequestSchema = z.object({
  dueIds: z.array(z.string().min(1)).min(1, "Choisissez au moins une échéance à payer."),
  provider: z.enum(Object.keys(PAYMENT_PROVIDERS) as [keyof typeof PAYMENT_PROVIDERS, ...(keyof typeof PAYMENT_PROVIDERS)[]]),
  phone,
  reference: required("Référence de la transaction").min(4, "Référence de la transaction trop courte").max(60).transform(normalizeReference),
});

export type PaymentRequest = z.infer<typeof paymentRequestSchema>;

export const paymentAccountSchema = z.object({
  number: phone,
  holder: required("Nom du titulaire").max(120),
});

export const profileSchema = z.object({
  phone,
  address: required("Quartier / ville").max(160),
  profession: z.string().trim().max(120).optional(),
  skills: z.array(z.string().trim().min(1).max(40)).max(15),
  shareSkills: z.boolean(),
});

/** Niveaux de langue proposés dans le CV. */
export const CV_LANGUAGE_LEVELS = ["Langue maternelle", "Courant", "Intermédiaire", "Notions"] as const;
const short = (label: string, max = 120) => required(label).max(max, `${label} : ${max} caractères au maximum`);
const optional = (max: number) => z.string().trim().max(max, `${max} caractères au maximum`).default("");

/** CV du membre (« Mon CV ») : contact et compétences viennent de sa fiche ; seul le reste est saisi ici. */
export const cvSchema = z.object({
  title: short("Titre du CV", 100),
  summary: optional(800),
  experiences: z
    .array(z.object({ role: short("Poste ou mission"), org: short("Organisme"), period: short("Période", 60), description: optional(600) }))
    .max(10, "10 expériences au maximum"),
  education: z.array(z.object({ diploma: short("Diplôme ou formation"), school: short("Établissement"), year: short("Année", 30) })).max(8, "8 formations au maximum"),
  languages: z.array(z.object({ name: short("Langue", 40), level: z.enum(CV_LANGUAGE_LEVELS) })).max(6, "6 langues au maximum"),
  interests: optional(300),
  showPhoto: z.boolean().default(true),
});
export type Cv = z.infer<typeof cvSchema>;

/**
 * Fiche de projet d'une activité du plan d'action (préparée par son responsable, validée par le bureau).
 * Le brouillon peut rester incomplet : `projectSheetMissing` dit ce qui manque pour la soumettre.
 */
const day = z.string().trim().regex(/^(\d{4}-\d{2}-\d{2})?$/, "Date inconnue").default("");
export const projectSheetSchema = z.object({
  context: optional(2000),
  objectives: optional(2000),
  audience: optional(500),
  beneficiaries: z.number().int("Nombre de bénéficiaires : nombre entier").min(0).max(100_000).nullable().default(null),
  location: optional(200),
  startsOn: day,
  endsOn: day,
  steps: z.array(z.object({ when: short("Quand", 60), what: short("Quoi", 300), who: optional(120) })).max(15, "15 étapes au maximum"),
  humanResources: optional(1000),
  materials: optional(1000),
  partners: optional(1000),
  budget: z
    .array(
      z.object({
        direction: z.enum(["DEPENSE", "RECETTE"]),
        label: short("Libellé", 120),
        quantity: z.number({ invalid_type_error: "Quantité : nombre" }).positive("Quantité : supérieure à zéro").max(100_000),
        unitPrice: z.number({ invalid_type_error: "Prix unitaire : nombre" }).int("Prix unitaire : nombre entier d'ariary").min(0).max(100_000_000),
      }),
    )
    .max(30, "30 lignes de budget au maximum"),
  indicators: optional(1000),
  risks: optional(1000),
}).refine((s) => !s.startsOn || !s.endsOn || s.endsOn >= s.startsOn, { message: "La date de fin est avant la date de début.", path: ["endsOn"] });
export type ProjectSheet = z.infer<typeof projectSheetSchema>;

/** « Signaler un problème » (bug ou amélioration du site). */
export const TICKET_KINDS = { BUG: "Bug : quelque chose ne marche pas", AMELIORATION: "Amélioration : une idée pour le site" } as const;
export const ticketSchema = z.object({
  kind: z.enum(["BUG", "AMELIORATION"], { errorMap: () => ({ message: "Type : champ obligatoire" }) }),
  title: short("Titre", 140),
  description: required("Description").max(4000, "Description : 4 000 caractères au maximum"),
  // Seule une adresse interne au site (« /membre/... ») est gardée : le champ caché peut être modifié par le navigateur.
  page: z.string().trim().max(300).default("").transform((p) => (p.startsWith("/") && !p.startsWith("//") && !p.includes("\\") ? p : "")),
});
