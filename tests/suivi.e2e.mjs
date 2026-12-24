// Suivi et évaluation : le responsable d'une activité tient son suivi (en cours, puis réalisée avec résultats) ;
// le comptable rattache une pièce de dépense à l'activité ; le bureau apprécie l'activité (commentaire exigé si l'objectif
// n'est pas atteint entièrement) ; le tableau des dirigeants, l'export CSV et le bilan des membres reprennent le tout.
// Prérequis : base avec « pnpm db:seed » et l'application lancée. Ajoute pour le test une activité fictive au plan adopté
// de l'année (ou un plan fictif) et la confie à membre@pride.local ; tout est retiré à la fin. Peut être relancé.
//   node tests/suivi.e2e.mjs
import { chromium } from "playwright";
import pg from "pg";
const BASE = process.env.BASE_URL ?? "http://localhost:3000";
const db = new pg.Client({ connectionString: process.env.DATABASE_URL ?? "postgresql://pride:pride@localhost:5432/pride" });
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined });
const log = (...a) => console.log("✔", ...a);
const fail = (m) => { throw new Error(m); };
const run = Date.now().toString(36).toUpperCase();
const year = new Date().getFullYear();
const title = `Atelier de jardinage ${run} (fictif)`;
const piece = `Graines et outils ${run} (fictif)`;
const created = { plan: null, objective: null, activity: null };

async function login(email, home = "/membre") {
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
      page.waitForURL(`${BASE}${home}`, { timeout: 60_000 }).then(() => "ok"),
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
const followUp = () => one("select * from activity_follow_ups where activity_id = $1", [created.activity]);
// Attend qu'une condition sur la base soit vraie (le message « Suivi enregistré. » reste affiché d'un envoi à l'autre).
async function until(check, what) {
  for (let i = 0; i < 60; i++) {
    const row = await followUp();
    if (row && check(row)) return row;
    await new Promise((r) => setTimeout(r, 500));
  }
  fail(`${what} : ${JSON.stringify(await followUp())}`);
}
const badge = (page, text) => page.locator("span", { hasText: new RegExp(`^${text}$`) }).first();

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
  created.activity = (await one("insert into action_plan_activities (plan_id, objective_id, category, title, start_month, end_month, expected_result, created_by) values ($1, $2, 'FORMATION', $3, 5, 6, '20 jardiniers formés', $4) returning id", [plan.id, created.objective, title, coordo.id])).id;
  await db.query("insert into missions (year, member_id, role, activity_id, created_by) values ($1, $2, 'RESPONSABLE', $3, $4)", [year, fanja.id, created.activity, coordo.id]);

  // 1. Le responsable : « Suivi de l'activité » depuis ses fiches, en cours à 40 %, puis réalisée (avancement fixé à 100 %)
  const leader = await login("membre@pride.local");
  await leader.goto(`${BASE}/membre/fiches`);
  await leader.locator("li", { hasText: title }).getByRole("link", { name: "Suivi de l'activité" }).click();
  await leader.waitForURL(new RegExp(`/membre/suivi/${created.activity}`));
  await leader.getByText("20 jardiniers formés").waitFor();
  await leader.getByLabel("État").selectOption("EN_COURS");
  await leader.getByLabel("Avancement (%)").fill("40");
  await leader.getByRole("button", { name: "Enregistrer le suivi" }).click();
  await leader.getByText("Suivi enregistré.").waitFor();
  if ((await followUp())?.progress !== 40) fail("l'avancement de 40 % n'est pas enregistré");
  if ((await leader.getByLabel("État").inputValue()) !== "EN_COURS") fail("l'état choisi a été remis à zéro après l'enregistrement");
  await leader.getByLabel("État").selectOption("REALISEE");
  if ((await leader.getByLabel("Avancement (%)").inputValue()) !== "100") fail("l'avancement d'une activité réalisée n'est pas fixé à 100 %");
  await leader.getByLabel("Réalisée le").fill(`${year}-06-14`);
  await leader.getByLabel("Participants").fill("17");
  await leader.getByLabel("Résultats obtenus").fill("17 jardiniers formés, 2 potagers créés (fictif).");
  await leader.getByLabel("Difficultés rencontrées").fill("Pluies tardives (fictif).");
  await leader.getByRole("button", { name: "Enregistrer le suivi" }).click();
  await until((r) => r.status === "REALISEE" && r.progress === 100 && r.participants === 17 && r.done_on !== null, "suivi « réalisée » mal enregistré");
  if (await leader.getByText("Appréciation du bureau exécutif").count()) fail("le responsable peut apprécier son activité");
  log("responsable : suivi en cours (40 %), puis réalisée le 14/06 avec 17 participants et les résultats ; pas d'appréciation");

  // 2. Le comptable rattache une pièce de dépense à l'activité (engagée tant qu'elle n'est pas payée)
  const comptable = await login("comptable@pride.local", "/finances");
  await comptable.goto(`${BASE}/finances/depenses`);
  const form = comptable.locator("form", { has: comptable.getByRole("button", { name: "Préparer la pièce" }) }).last();
  await form.getByLabel("Objet de la dépense").fill(piece);
  await form.getByLabel("Imputation (ligne du budget)").selectOption("acc:FONCTIONNEMENT");
  await form.getByLabel("Montant (Ar)").fill("32000");
  await form.getByLabel("Activité du plan d'action (facultatif)").selectOption(created.activity);
  await form.getByRole("button", { name: "Préparer la pièce" }).click();
  await comptable.getByText(`Activité du plan : ${title}`).waitFor();
  if (!(await one("select id from expenses where label = $1 and activity_id = $2", [piece, created.activity]))) fail("la pièce n'est pas rattachée à l'activité");
  log("comptable : pièce de dépense de 32 000 Ar rattachée à l'activité");

  // 3. Le Coordonnateur (bureau) : tâche, tableau (engagé), commentaire exigé pour « en partie », appréciation
  const coord = await login("coordonnateur@pride.local");
  await coord.goto(`${BASE}/dirigeants`);
  await coord.getByText(/activités? terminées? à apprécier/).first().waitFor();
  await coord.goto(`${BASE}/dirigeants/suivi?annee=${year}`);
  const row = coord.locator("tr", { hasText: title });
  await row.getByText("Réalisée", { exact: true }).waitFor();
  await row.getByText("32 000 Ar engagés").waitFor();
  await row.getByRole("link", { name: title }).click();
  await coord.waitForURL(new RegExp(`/dirigeants/suivi/${created.activity}`));
  await coord.getByRole("button", { name: "Objectif atteint en partie" }).click();
  await coord.getByText("Expliquez en quelques mots pourquoi l'objectif n'est pas atteint entièrement.").waitFor();
  if ((await followUp()).appraisal !== null) fail("une appréciation refusée a été enregistrée");
  await coord.getByLabel("Commentaire").fill("17 formés sur 20 prévus (fictif).");
  await coord.getByRole("button", { name: "Objectif atteint en partie" }).click();
  await coord.getByText("Appréciation enregistrée : objectif atteint en partie.").waitFor();
  if ((await followUp()).appraisal !== "PARTIEL") fail("appréciation non enregistrée");
  const csv = await coord.evaluate(async (y) => (await fetch(`/api/suivi?annee=${y}`)).text(), year);
  if (!csv.includes(title) || !csv.includes("Objectif atteint en partie") || !csv.includes("17 formés sur 20 prévus")) fail("l'export CSV ne reprend pas le suivi");
  log("Coordonnateur : tâche « à apprécier », engagé affiché, commentaire exigé, objectif « atteint en partie », export CSV");

  // 4. Les membres voient le bilan simple ; pas le tableau des dirigeants ni l'export
  await leader.goto(`${BASE}/membre/bilan?annee=${year}`);
  const card = leader.locator("div", { hasText: title }).filter({ hasText: "17 jardiniers formés, 2 potagers créés" }).last();
  await card.waitFor();
  await badge(leader, "Objectif atteint en partie").waitFor();
  await leader.goto(`${BASE}/dirigeants/suivi`);
  if (leader.url().includes("/dirigeants/suivi")) fail("un membre ouvre le tableau des dirigeants");
  const status = await leader.evaluate(async () => (await fetch("/api/suivi")).status);
  if (status !== 403) fail(`export CSV ouvert à un membre (${status})`);
  log("membre : bilan avec l'activité réalisée et son appréciation ; tableau et export refusés");

  // 5. Le responsable rouvre l'activité : l'appréciation est retirée
  await leader.goto(`${BASE}/membre/suivi/${created.activity}`);
  await leader.getByLabel("État").selectOption("EN_COURS");
  await leader.getByLabel("Avancement (%)").fill("90");
  await leader.getByRole("button", { name: "Enregistrer le suivi" }).click();
  await leader.getByText("l'appréciation du bureau est retirée").waitFor();
  if ((await followUp()).appraisal !== null) fail("l'appréciation reste sur une activité rouverte");
  const { rows: [{ n }] } = await db.query("select count(*)::int as n from audit_logs where action like 'suivi.%' and created_at > now() - interval '15 minutes'");
  if (n < 4) fail(`seulement ${n} action(s) tracée(s)`);
  log(`responsable : activité rouverte, appréciation retirée ; ${n} actions tracées`);
  console.log("\nSuivi et évaluation : tout est bon.");
} finally {
  if (created.activity) {
    await db.query("delete from expenses where activity_id = $1 and status <> 'PAYEE'", [created.activity]).catch(() => {});
    await db.query("delete from activity_follow_ups where activity_id = $1", [created.activity]).catch(() => {});
    await db.query("delete from missions where activity_id = $1", [created.activity]).catch(() => {});
    await db.query("delete from action_plan_activities where id = $1", [created.activity]).catch(() => {});
  }
  if (created.objective) await db.query("delete from action_plan_objectives where id = $1", [created.objective]).catch(() => {});
  if (created.plan) await db.query("delete from action_plans where id = $1", [created.plan]).catch(() => {});
  await db.end().catch(() => {});
  await browser.close();
}
