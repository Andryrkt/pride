// Fiche de projet : le responsable d'une activité prépare sa fiche (rubriques, étapes, devis calculé), la soumet ;
// le bureau la renvoie « à revoir » puis la valide ; l'administrateur consulte sans décider.
// Prérequis : base avec « pnpm db:seed » et l'application lancée. Ajoute pour le test une activité fictive au plan adopté
// de l'année (ou un plan fictif) et confie l'activité à membre@pride.local ; tout est retiré à la fin. Peut être relancé.
//   node tests/fiche-projet.e2e.mjs
import { chromium } from "playwright";
import pg from "pg";
const BASE = process.env.BASE_URL ?? "http://localhost:3000";
const db = new pg.Client({ connectionString: process.env.DATABASE_URL ?? "postgresql://pride:pride@localhost:5432/pride" });
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined });
const log = (...a) => console.log("✔", ...a);
const fail = (m) => { throw new Error(m); };
const run = Date.now().toString(36).toUpperCase();
const year = new Date().getFullYear();
const title = `Atelier de couture ${run} (fictif)`;
const created = { plan: null, objective: null, activity: null };

async function login(email) {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  ctx.setDefaultTimeout(120_000);
  const page = await ctx.newPage();
  await page.goto(`${BASE}/connexion`);
  await page.fill("#email", email);
  await page.fill("#password", "PrideDemo2026!");
  // Better Auth limite les connexions rapprochées : on réessaie après « Trop de tentatives ».
  const error = page.locator("form p[role=alert]");
  for (let i = 0; ; i++) {
    await page.getByRole("button", { name: "Se connecter" }).click();
    const outcome = await Promise.race([
      page.waitForURL(`${BASE}/membre`, { timeout: 60_000 }).then(() => "ok"),
      error.waitFor({ timeout: 60_000 }).then(() => "alert"),
    ]).catch(() => "timeout");
    if (outcome === "ok") break;
    const message = outcome === "alert" ? await error.innerText() : `toujours sur ${page.url()}`;
    if (i >= 3 || !message.includes("Trop de tentatives")) fail(`connexion de ${email} : ${message}`);
    await page.waitForTimeout(11_000);
  }
  return page;
}
const one = async (q, p) => (await db.query(q, p)).rows[0];
const badge = (page, text) => page.locator("span", { hasText: new RegExp(`^${text}$`) }).first();
async function save(page) {
  await page.getByRole("button", { name: "Enregistrer la fiche" }).click();
  await page.getByText("Fiche enregistrée.").waitFor();
}

try {
  await db.connect();
  const fanja = await one(`select m.id from members m join "user" u on u.id = m.user_id where u.email = 'membre@pride.local'`);
  const coordo = await one(`select m.id from members m join "user" u on u.id = m.user_id where u.email = 'coordonnateur@pride.local'`);
  let plan = await one("select id from action_plans where year = $1 and status = 'ADOPTE'", [year]);
  if (!plan) {
    const v = (await one("select coalesce(max(version), 0) + 1 as v from action_plans where year = $1", [year])).v;
    plan = await one("insert into action_plans (year, version, status, adopted_on, created_by) values ($1, $2, 'ADOPTE', current_date, $3) returning id", [year, v, coordo.id]);
    created.plan = plan.id;
  }
  created.objective = (await one("insert into action_plan_objectives (plan_id, title, created_by) values ($1, $2, $3) returning id", [plan.id, `Objectif ${run} (fictif)`, coordo.id])).id;
  created.activity = (await one("insert into action_plan_activities (plan_id, objective_id, category, title, start_month, end_month, expected_result, created_by) values ($1, $2, 'FORMATION', $3, 9, 10, '3 ateliers, 30 participantes', $4) returning id", [plan.id, created.objective, title, coordo.id])).id;
  await db.query("insert into missions (year, member_id, role, activity_id, created_by) values ($1, $2, 'RESPONSABLE', $3, $4)", [year, fanja.id, created.activity, coordo.id]);

  // 1. Le responsable remplit la fiche : rubriques, une étape, une ligne de devis (total calculé), puis soumet
  const leader = await login("membre@pride.local");
  await leader.getByRole("link", { name: "Mes fiches de projet" }).click();
  await leader.getByRole("link", { name: title }).click();
  await leader.waitForURL(new RegExp(`/membre/fiches/${created.activity}`));
  if ((await leader.getByLabel("Résultats attendus et indicateurs").inputValue()) !== "3 ateliers, 30 participantes") fail("le résultat attendu de l'activité n'est pas repris");
  await leader.getByLabel("Contexte et justification").fill("Des jeunes femmes du quartier cherchent un métier (fictif).");
  await save(leader);
  await leader.getByRole("button", { name: "Soumettre la fiche au bureau" }).click();
  await leader.getByText(/Fiche incomplète : Objectifs, Public visé, Date de début, Déroulement/).waitFor();
  await leader.getByLabel("Objectifs", { exact: true }).fill("Apprendre la couture de base (fictif).");
  await leader.getByLabel("Public visé").fill("Jeunes femmes du quartier");
  await leader.getByLabel("Début", { exact: true }).fill(`${year}-09-05`);
  await leader.getByRole("button", { name: "Ajouter une étape" }).click();
  await leader.getByLabel("Quand (étape 1)").fill("1re semaine de septembre");
  await leader.getByLabel("Quoi (étape 1)").fill("Premier atelier");
  await leader.getByRole("button", { name: "Ajouter une ligne" }).click();
  await leader.getByLabel("Libellé (ligne 1)").fill("Tissu (mètres)");
  await leader.getByLabel("Quantité (ligne 1)").fill("2,5");
  await leader.getByLabel("Prix unitaire Ar (ligne 1)").fill("8000");
  await leader.getByText("Dépenses : 20 000 Ar · recettes : 0 Ar · solde : -20 000 Ar").waitFor();
  await leader.getByRole("button", { name: "Ajouter une ligne" }).click();
  await leader.getByLabel("Sens (ligne 2)").selectOption("RECETTE");
  await leader.getByLabel("Libellé (ligne 2)").fill("Participation des familles");
  await leader.getByLabel("Prix unitaire Ar (ligne 2)").fill("5000");
  await leader.getByRole("button", { name: "Enregistrer la fiche" }).click();
  // « Fiche enregistrée. » est déjà affiché depuis le premier envoi : on attend la ligne en base, puis la fin de l'envoi.
  for (let i = 0; ; i++) {
    const row = await one("select content from project_sheets where activity_id = $1", [created.activity]);
    if (row?.content?.budget?.length === 2) break;
    if (i >= 60) fail("la ligne de recette n'est pas enregistrée");
    await leader.waitForTimeout(500);
  }
  await leader.getByRole("button", { name: "Enregistrer la fiche", disabled: false }).waitFor();
  // Après l'enregistrement, la ligne de recette doit rester affichée « Recette » (pas de remise à zéro du formulaire).
  if ((await leader.getByLabel("Sens (ligne 2)").inputValue()) !== "RECETTE") fail("la ligne de recette réaffiche « Dépense » après l'enregistrement");
  await leader.getByText("Dépenses : 20 000 Ar · recettes : 5 000 Ar · solde : -15 000 Ar").waitFor();
  await leader.getByRole("button", { name: "Soumettre la fiche au bureau" }).click();
  await badge(leader, "Soumise au bureau").waitFor();
  if (await leader.getByRole("button", { name: "Enregistrer la fiche" }).count()) fail("la fiche soumise reste modifiable");
  log("responsable : fiche remplie (devis 2,5 × 8 000 = 20 000 Ar, recette de 5 000 Ar restée « Recette » après l'enregistrement), refus si incomplète, puis soumise et verrouillée");

  // 2. L'administrateur consulte sans décider
  const admin = await login("admin@pride.local");
  await admin.goto(`${BASE}/dirigeants/fiches/${created.activity}`);
  await admin.getByText("Premier atelier").waitFor();
  if (await admin.getByRole("button", { name: /Valider la fiche|Renvoyer à revoir/ }).count()) fail("l'administrateur peut décider");
  log("administrateur : fiche en lecture, pas de décision");

  // 3. Le Coordonnateur (bureau) : tâche, « À revoir » avec commentaire obligatoire
  const coord = await login("coordonnateur@pride.local");
  await coord.goto(`${BASE}/dirigeants`);
  await coord.getByText(/fiches? de projet à valider/).first().waitFor();
  await coord.goto(`${BASE}/dirigeants/fiches?annee=${year}`);
  await coord.getByRole("link", { name: title }).click();
  await coord.getByRole("button", { name: "Renvoyer à revoir" }).click();
  await coord.getByText("Expliquez ce qu'il faut revoir.").waitFor();
  // Après l'erreur, le choix « à revoir » ne doit pas se transformer en validation.
  if ((await one("select status from project_sheets where activity_id = $1", [created.activity])).status !== "SOUMISE") fail("la fiche a changé d'état après une décision refusée");
  await coord.getByLabel("Commentaire (obligatoire pour « Renvoyer à revoir »)").fill("Précisez le lieu des ateliers.");
  await coord.getByRole("button", { name: "Renvoyer à revoir" }).click();
  await badge(coord, "À revoir").waitFor();
  log("Coordonnateur : tâche « à valider », commentaire exigé, fiche renvoyée « à revoir »");

  // 4. Le responsable corrige et soumet de nouveau ; le bureau valide
  await leader.reload();
  await leader.getByText("À revoir, selon le bureau :").waitFor();
  await leader.getByLabel("Lieu").fill("CLT Tsiadana");
  await save(leader);
  await leader.getByRole("button", { name: "Soumettre la fiche au bureau" }).click();
  await badge(leader, "Soumise au bureau").waitFor();
  await coord.reload();
  await coord.getByText("CLT Tsiadana").waitFor();
  await coord.getByRole("button", { name: "Valider la fiche" }).click();
  await badge(coord, "Validée").waitFor();
  await leader.reload();
  await badge(leader, "Validée").waitFor();
  await leader.getByRole("button", { name: "Imprimer ou enregistrer en PDF" }).waitFor();
  await leader.getByRole("button", { name: "Rouvrir la fiche pour la modifier" }).waitFor();
  const { rows: [{ n }] } = await db.query("select count(*)::int as n from audit_logs where action like 'fiche.%' and created_at > now() - interval '15 minutes'");
  if (n < 7) fail(`seulement ${n} action(s) tracée(s)`);
  log(`responsable : correction et nouvelle soumission ; bureau : fiche validée (imprimable, rouvrable) ; ${n} actions tracées`);
  console.log("\nFiche de projet : tout est bon.");
} finally {
  if (created.activity) {
    await db.query("delete from project_sheets where activity_id = $1", [created.activity]).catch(() => {});
    await db.query("delete from missions where activity_id = $1", [created.activity]).catch(() => {});
    await db.query("delete from action_plan_activities where id = $1", [created.activity]).catch(() => {});
  }
  if (created.objective) await db.query("delete from action_plan_objectives where id = $1", [created.objective]).catch(() => {});
  if (created.plan) await db.query("delete from action_plans where id = $1", [created.plan]).catch(() => {});
  await db.end().catch(() => {});
  await browser.close();
}
