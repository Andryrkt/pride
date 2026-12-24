import { describe, expect, it } from "vitest";
import { followUpError, canAppraise, evaluationSummary, projectSheetMissing, projectSheetTotals, missionPeriodError, planMonths, calendarEntryError, planPeriodError, planPeriodLabel, normalizeReference, youtubeId, budgetSummary, shiftMonth, addDays, habitStreak, localDay, weekStart, assistantIntent, solidarityAmount, normalizePhone, agCanDeliberate, agrementAdopted, canVoteAtAG, convocationDelay, resolutionAdopted, voteValid, exclusionAdopted, formatAriary, isMinor, mandateActive, mandateEnd, memberNumber, periodsBetween, quorumAG, sectionSplit } from "./rules";
import { applicationSchema, paymentRequestSchema, projectSheetSchema } from "./schemas";

describe("règles des statuts", () => {
  it("référence de transaction : espaces et casse ne cachent pas un doublon", () => {
    expect(normalizeReference(" ab 12-c ")).toBe("AB12-C");
    expect(paymentRequestSchema.safeParse({ dueIds: ["x"], provider: "MVOLA", phone: "034 12 345 67", reference: " ab 12-c " }).data?.reference).toBe("AB12-C");
    expect(paymentRequestSchema.safeParse({ dueIds: ["x"], provider: "MVOLA", phone: "034 12 345 67", reference: "ab" }).success).toBe(false);
  });
  it("agrément : majorité des présents", () => {
    expect(agrementAdopted(3, 5)).toBe(true);
    expect(agrementAdopted(2, 5)).toBe(false);
    expect(agrementAdopted(2, 4)).toBe(false);
    expect(agrementAdopted(6, 5)).toBe(false);
  });
  it("exclusion : deux tiers des présents", () => {
    expect(exclusionAdopted(4, 6)).toBe(true);
    expect(exclusionAdopted(3, 6)).toBe(false);
    expect(exclusionAdopted(5, 7)).toBe(true);
  });
  it("quorum de l'AG", () => {
    expect(quorumAG(42)).toBe(22);
    expect(quorumAG(41)).toBe(21);
  });
  it("sections : 90 / 10", () => {
    expect(sectionSplit(50_000)).toEqual({ section: 45_000, association: 5_000 });
  });
  it("formats", () => {
    expect(formatAriary(10000)).toBe("10 000 Ar");
    expect(memberNumber(new Date(2026, 9, 21), 1)).toBe("PRIDE2026100001");
    expect(memberNumber(new Date(2026, 0, 5), 42)).toBe("PRIDE2026010042");
    expect(periodsBetween(new Date(2026, 10, 15), new Date(2027, 1, 1))).toEqual(["2026-11", "2026-12", "2027-01", "2027-02"]);
  });
  it("mandats : durée et période en cours", () => {
    const start = new Date("2026-09-27");
    expect(mandateEnd(start, 1).toISOString().slice(0, 10)).toBe("2027-09-27");
    expect(mandateEnd(start, 5).toISOString().slice(0, 10)).toBe("2031-09-27");
    const m = { startsAt: start, endsAt: mandateEnd(start, 1) };
    expect(mandateActive(m, new Date("2026-09-26T12:00:00Z"))).toBe(false);
    expect(mandateActive(m, new Date("2026-09-27T12:00:00Z"))).toBe(true);
    expect(mandateActive(m, new Date("2027-09-27T12:00:00Z"))).toBe(true);
    expect(mandateActive(m, new Date("2027-09-28T12:00:00Z"))).toBe(false);
    expect(mandateActive({ startsAt: start, endsAt: null }, new Date("2040-01-01"))).toBe(true);
  });
  it("AG : droit de vote", () => {
    const on = new Date("2026-10-15");
    expect(canVoteAtAG({ status: "ACTIF", category: "ACTIF", birthDate: "1990-01-01" }, on)).toBe(true);
    expect(canVoteAtAG({ status: "ACTIF", category: "ACTIF", birthDate: null }, on)).toBe(true);
    expect(canVoteAtAG({ status: "ACTIF", category: "ACTIF_MINEUR", birthDate: "2012-01-01" }, on)).toBe(false);
    expect(canVoteAtAG({ status: "ACTIF", category: "ACTIF", birthDate: "2012-01-01" }, on)).toBe(false);
    expect(canVoteAtAG({ status: "ACTIF", category: "BIENFAITEUR", birthDate: "1980-01-01" }, on)).toBe(false);
    expect(canVoteAtAG({ status: "EXCLU", category: "ACTIF", birthDate: "1980-01-01" }, on)).toBe(false);
  });
  it("AG : quorum et deuxième convocation", () => {
    expect(agCanDeliberate(22, 42, 1)).toBe(true);
    expect(agCanDeliberate(21, 42, 1)).toBe(false);
    expect(agCanDeliberate(3, 42, 2)).toBe(true);
  });
  it("AG : délai de convocation de 15 jours", () => {
    expect(convocationDelay(new Date("2026-10-01T18:00:00Z"), new Date("2026-10-16T08:00:00Z"))).toEqual({ days: 15, late: false });
    expect(convocationDelay(new Date("2026-10-02T08:00:00Z"), new Date("2026-10-16T08:00:00Z"))).toEqual({ days: 14, late: true });
  });
  it("AG : majorités des résolutions", () => {
    expect(resolutionAdopted("SIMPLE", { pour: 5, contre: 4, abstention: 11 }, 20)).toBe(true);
    expect(resolutionAdopted("SIMPLE", { pour: 4, contre: 4, abstention: 0 }, 8)).toBe(false);
    expect(resolutionAdopted("ABSOLUE", { pour: 10, contre: 2, abstention: 8 }, 20)).toBe(false);
    expect(resolutionAdopted("ABSOLUE", { pour: 11, contre: 2, abstention: 7 }, 20)).toBe(true);
    expect(resolutionAdopted("DEUX_TIERS", { pour: 14, contre: 6, abstention: 0 }, 21)).toBe(true);
    expect(resolutionAdopted("DEUX_TIERS", { pour: 13, contre: 0, abstention: 0 }, 21)).toBe(false);
    expect(voteValid({ pour: 15, contre: 6, abstention: 1 }, 21)).toBe(false);
    expect(resolutionAdopted("SIMPLE", { pour: 15, contre: 6, abstention: 1 }, 21)).toBe(false);
  });
  it("autodiscipline : jours et séries", () => {
    // 22 h à Paris ou UTC, c'est déjà le lendemain à Madagascar (UTC+3)
    expect(localDay(new Date("2026-11-03T22:00:00Z"))).toBe("2026-11-04");
    expect(addDays("2026-03-01", -1)).toBe("2026-02-28");
    expect(weekStart("2026-11-03")).toBe("2026-11-02"); // mardi
    expect(weekStart("2026-11-08")).toBe("2026-11-02"); // dimanche
    expect(weekStart("2026-11-02")).toBe("2026-11-02"); // lundi
    expect(habitStreak([], "2026-11-03")).toBe(0);
    expect(habitStreak(["2026-11-03", "2026-11-02", "2026-10-31"], "2026-11-03")).toBe(2);
    expect(habitStreak(["2026-11-02", "2026-11-01"], "2026-11-03")).toBe(2); // pas encore coché aujourd'hui
    expect(habitStreak(["2026-11-01"], "2026-11-03")).toBe(0); // hier manqué
  });
  it("mineur", () => {
    expect(isMinor(new Date(2010, 0, 1), new Date(2026, 9, 14))).toBe(true);
    expect(isMinor(new Date(2000, 0, 1), new Date(2026, 9, 14))).toBe(false);
  });
});

describe("candidature", () => {
  const base = {
    lastName: "RAKOTO", firstNames: "Hery", birthDate: "1998-04-02", phone: "034 12 345 67",
    address: "Analamahitsy", sponsorship: "ENTRETIEN", consent: true,
  };
  it("accepte une candidature majeure valide", () => {
    expect(applicationSchema.safeParse(base).success).toBe(true);
  });
  it("exige le parent pour un mineur", () => {
    const r = applicationSchema.safeParse({ ...base, birthDate: "2012-01-01" });
    expect(r.success).toBe(false);
  });
  it("exige le parrain si parrainage choisi", () => {
    const r = applicationSchema.safeParse({ ...base, sponsorship: "PARRAIN" });
    expect(r.success).toBe(false);
  });
  it("refuse un téléphone invalide", () => {
    expect(applicationSchema.safeParse({ ...base, phone: "12345" }).success).toBe(false);
  });
  it("numéro de téléphone normalisé", () => {
    expect(normalizePhone("034 12 345 67")).toBe("0341234567");
    expect(normalizePhone("+261 34 12 345 67")).toBe("0341234567");
    expect(normalizePhone("+261341234567")).toBe("0341234567");
  });
  it("aide de solidarité : 50 000 Ar au membre, 25 000 Ar à la famille", () => {
    expect(solidarityAmount("MEMBRE")).toBe(50_000);
    expect(solidarityAmount("FAMILLE")).toBe(25_000);
  });
  it("assistant : sujet de la question par mots-clés", () => {
    expect(assistantIntent("Combien je dois payer pour ma cotisation ?")).toBe("COTISATION");
    expect(assistantIntent("Prochaines formations")).toBe("FORMATION");
    expect(assistantIntent("Naissance de ma fille")).toBe("SOLIDARITE");
    expect(assistantIntent("Quand a lieu l'AG ?")).toBe("AG");
    expect(assistantIntent("ASSEMBLÉE GÉNÉRALE")).toBe("AG");
    expect(assistantIntent("Ma carte de membre")).toBe("CARTE");
    expect(assistantIntent("Je veux parler au trésorier de ma cotisation")).toBe("RESPONSABLE");
    expect(assistantIntent("Merci beaucoup")).toBe("MERCI");
    expect(assistantIntent("Bonjour")).toBe("INCONNU");
  });
});

describe("ressources", () => {
  it("reconnaît les liens YouTube et refuse le reste", () => {
    expect(youtubeId("https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=10s")).toBe("dQw4w9WgXcQ");
    expect(youtubeId("https://youtu.be/dQw4w9WgXcQ?si=abc")).toBe("dQw4w9WgXcQ");
    expect(youtubeId("https://m.youtube.com/shorts/dQw4w9WgXcQ")).toBe("dQw4w9WgXcQ");
    expect(youtubeId(" https://www.youtube.com/embed/dQw4w9WgXcQ ")).toBe("dQw4w9WgXcQ");
    expect(youtubeId("https://vimeo.com/123456")).toBeNull();
    expect(youtubeId("https://evil.example/watch?v=dQw4w9WgXcQ")).toBeNull();
    expect(youtubeId("https://www.youtube.com/watch?v=court")).toBeNull();
    expect(youtubeId("javascript:alert(1)")).toBeNull();
    expect(youtubeId("pas un lien")).toBeNull();
  });
});

describe("mon budget", () => {
  it("calcule revenus, dépenses, reste et parts par catégorie", () => {
    const s = budgetSummary(
      [
        { category: "SALAIRE", amount: 400_000 },
        { category: "ALIMENTATION", amount: 150_000 },
        { category: "TRANSPORT", amount: 50_000 },
        { category: "ALIMENTATION", amount: 50_000 },
        { category: "INCONNUE", amount: 999 },
      ],
      100_000,
    );
    expect(s).toMatchObject({ income: 400_000, expenses: 250_000, balance: 150_000, goal: 100_000, goalProgress: 1, goalReached: true });
    expect(s.byCategory).toEqual([
      { category: "ALIMENTATION", amount: 200_000, share: 0.8 },
      { category: "TRANSPORT", amount: 50_000, share: 0.2 },
    ]);
  });
  it("objectif non atteint, mois en négatif, pas d'objectif", () => {
    expect(budgetSummary([{ category: "SALAIRE", amount: 100 }, { category: "LOISIRS", amount: 75 }], 100)).toMatchObject({ balance: 25, goalProgress: 0.25, goalReached: false });
    expect(budgetSummary([{ category: "LOISIRS", amount: 50 }], 100)).toMatchObject({ balance: -50, goalProgress: 0, goalReached: false });
    expect(budgetSummary([], null)).toMatchObject({ income: 0, expenses: 0, balance: 0, byCategory: [], goal: null, goalProgress: null, goalReached: null });
  });
  it("passe d'un mois à l'autre, y compris en changeant d'année", () => {
    expect(shiftMonth("2026-01", -1)).toBe("2025-12");
    expect(shiftMonth("2026-12", 1)).toBe("2027-01");
    expect(shiftMonth("2026-11", 0)).toBe("2026-11");
  });
});

describe("plan d'action annuel", () => {
  it("période d'une activité", () => {
    expect(planPeriodError(null, null)).toBeNull();
    expect(planPeriodError(3, null)).toBeNull();
    expect(planPeriodError(3, 6)).toBeNull();
    expect(planPeriodError(null, 6)).toBe("Indiquez aussi le mois de début.");
    expect(planPeriodError(6, 3)).toBe("Le mois de fin est avant le mois de début.");
    expect(planPeriodError(0, 3)).toBe("Mois inconnu.");
    expect(planPeriodError(3, 13)).toBe("Mois inconnu.");
    expect(planPeriodLabel(null, null)).toBe("à préciser");
    expect(planPeriodLabel(3, null)).toBe("mars");
    expect(planPeriodLabel(3, 3)).toBe("mars");
    expect(planPeriodLabel(3, 6)).toBe("mars à juin");
  });
});

describe("calendrier général", () => {
  it("mois couverts par une activité", () => {
    expect(planMonths(null, null)).toEqual([]);
    expect(planMonths(3, null)).toEqual([3]);
    expect(planMonths(3, 3)).toEqual([3]);
    expect(planMonths(3, 6)).toEqual([3, 4, 5, 6]);
  });
  it("dates d'un rendez-vous", () => {
    expect(calendarEntryError("2026-03-14", null, 2026)).toBeNull();
    expect(calendarEntryError("2026-12-30", "2027-01-02", 2026)).toBeNull();
    expect(calendarEntryError("", null, 2026)).toBe("Indiquez la date.");
    expect(calendarEntryError("2027-01-05", null, 2026)).toBe("La date doit tomber en 2026.");
    expect(calendarEntryError("2026-03-14", "2026-03-10", 2026)).toBe("La date de fin est avant la date de début.");
    expect(calendarEntryError("2026-03-01", "2026-05-01", 2026)).toBe("Un rendez-vous dure au plus 31 jours.");
    expect(calendarEntryError("2026-03-14", "abc", 2026)).toBe("Date de fin inconnue.");
  });
});

describe("missions", () => {
  it("période facultative", () => {
    expect(missionPeriodError(null, null)).toBeNull();
    expect(missionPeriodError("2026-03-01", null)).toBeNull();
    expect(missionPeriodError(null, "2026-06-30")).toBeNull();
    expect(missionPeriodError("2026-03-01", "2026-06-30")).toBeNull();
    expect(missionPeriodError("2026-06-30", "2026-03-01")).toBe("La date de fin est avant la date de début.");
    expect(missionPeriodError("hier", null)).toBe("Date inconnue.");
  });
});

describe("fiche de projet", () => {
  const empty = projectSheetSchema.parse({ steps: [], budget: [] });
  it("brouillon vide accepté, rubriques manquantes listées", () => {
    expect(empty.beneficiaries).toBeNull();
    expect(projectSheetMissing(empty)).toEqual(["Contexte et justification", "Objectifs", "Public visé", "Date de début", "Déroulement (au moins une étape)", "Résultats attendus et indicateurs"]);
  });
  it("fiche complète", () => {
    const full = projectSheetSchema.parse({ context: "c", objectives: "o", audience: "jeunes", startsOn: "2026-03-01", steps: [{ when: "mars", what: "atelier" }], budget: [], indicators: "80 participants" });
    expect(projectSheetMissing(full)).toEqual([]);
  });
  it("dates et lignes contrôlées", () => {
    expect(projectSheetSchema.safeParse({ steps: [], budget: [], startsOn: "2026-05-01", endsOn: "2026-04-01" }).success).toBe(false);
    expect(projectSheetSchema.safeParse({ steps: [], budget: [{ direction: "DEPENSE", label: "x", quantity: 0, unitPrice: 10 }] }).success).toBe(false);
    expect(projectSheetSchema.safeParse({ steps: [], budget: [{ direction: "DEPENSE", label: "x", quantity: 1, unitPrice: 10.5 }] }).success).toBe(false);
  });
  it("totaux du devis", () => {
    expect(projectSheetTotals([
      { direction: "DEPENSE", label: "Tissu", quantity: 2.5, unitPrice: 8_000 },
      { direction: "DEPENSE", label: "Salle", quantity: 1, unitPrice: 30_000 },
      { direction: "RECETTE", label: "Participations", quantity: 20, unitPrice: 2_000 },
    ])).toEqual({ depenses: 50_000, recettes: 40_000, solde: -10_000 });
    expect(projectSheetTotals([])).toEqual({ depenses: 0, recettes: 0, solde: 0 });
  });
});

describe("suivi et évaluation", () => {
  const f = (o: Partial<Parameters<typeof followUpError>[0]>) => followUpError({ status: "EN_COURS", progress: 50, doneOn: null, participants: null, ...o });
  it("cohérence du suivi", () => {
    expect(f({})).toBeNull();
    expect(f({ status: "REALISEE", progress: 100, doneOn: "2026-04-10", participants: 30 })).toBeNull();
    expect(f({ progress: 120 })).toBe("L'avancement va de 0 à 100 %.");
    expect(f({ participants: -1 })).toBe("Le nombre de participants est un nombre entier.");
    expect(f({ status: "REALISEE", progress: 100 })).toBe("Indiquez la date de réalisation.");
    expect(f({ status: "REALISEE", progress: 80, doneOn: "2026-04-10" })).toBe("Une activité réalisée est avancée à 100 %.");
    expect(f({ doneOn: "2026-04-10" })).toBe("La date de réalisation ne se donne que pour une activité réalisée.");
  });
  it("appréciation après la fin seulement", () => {
    expect(canAppraise("REALISEE")).toBe(true);
    expect(canAppraise("ANNULEE")).toBe(true);
    expect(canAppraise("EN_COURS")).toBe(false);
  });
  it("bilan : taux sans les annulées, activités sans suivi à venir", () => {
    const s = evaluationSummary([
      { status: "REALISEE", progress: 100, appraisal: "ATTEINT" },
      { status: "REALISEE", progress: 100, appraisal: "PARTIEL" },
      { status: "EN_COURS", progress: 40, appraisal: null },
      { status: null, progress: null, appraisal: null },
      { status: "ANNULEE", progress: 0, appraisal: "NON_ATTEINT" },
    ]);
    expect(s.total).toBe(5);
    expect(s.byStatus).toEqual({ A_VENIR: 1, EN_COURS: 1, REALISEE: 2, REPORTEE: 0, ANNULEE: 1 });
    expect(s.realisationRate).toBe(0.5);
    expect(s.averageProgress).toBe(60);
    expect(s.byAppraisal).toEqual({ ATTEINT: 1, PARTIEL: 1, NON_ATTEINT: 1 });
    expect(evaluationSummary([])).toMatchObject({ total: 0, realisationRate: null, averageProgress: null });
  });
});
