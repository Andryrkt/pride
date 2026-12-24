// Plan d'action annuel : préparation par le bureau exécutif (objectifs, activités), droits de chacun,
// adoption par le CA (objectif sans activité refusé), verrouillage, consultation par les membres, plan révisé.
// Prérequis : base avec « pnpm db:seed » et l'application lancée. Travaille sur le plan de l'année en cours
// (un plan révisé à chaque passage, données marquées « fictif »). Peut être relancé.
//   node tests/plan-action.e2e.mjs
import { chromium } from "playwright";
import pg from "pg";
const BASE = process.env.BASE_URL ?? "http://localhost:3000";
const db = new pg.Client({ connectionString: process.env.DATABASE_URL ?? "postgresql://pride:pride@localhost:5432/pride" });
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined });
const log = (...a) => console.log("✔", ...a);
const fail = (m) => { throw new Error(m); };
const run = Date.now().toString(36).toUpperCase();
const year = new Date().getFullYear();
const PAGE = `${BASE}/dirigeants/plan-action?annee=${year}`;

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
/** Texte littéral dans une expression régulière (les titres contiennent « (fictif) »). */
const esc = (t) => t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const formWith = (page, button) => page.locator("form", { has: page.getByRole("button", { name: button, exact: true }) });

async function addObjective(page, title) {
  const form = formWith(page, "Ajouter l'objectif");
  await form.getByLabel("Intitulé de l'objectif").fill(title);
  await form.getByRole("button", { name: "Ajouter l'objectif" }).click();
  await page.getByRole("heading", { name: new RegExp(`Objectif \\d+ : ${esc(title)}`) }).waitFor();
}
async function addActivity(page, { objective, title, category, commission, start, end, result }) {
  const form = formWith(page, "Ajouter l'activité");
  await form.getByLabel("Intitulé de l'activité").fill(title);
  await form.getByLabel("Objectif").selectOption({ label: objective });
  await form.getByLabel("Catégorie").selectOption({ label: category });
  if (commission) await form.getByLabel("Porté par").selectOption({ label: `Commission ${commission}` });
  if (start) await form.getByLabel("De (mois)").selectOption({ label: start });
  if (end) await form.getByLabel("À (mois)").selectOption({ label: end });
  if (result) await form.getByLabel("Résultat attendu").fill(result);
  await form.getByRole("button", { name: "Ajouter l'activité" }).click();
  await form.getByText("Activité ajoutée.").waitFor();
}

try {
  await db.connect();
  // Un brouillon laissé par un passage interrompu est retiré (un brouillon n'engage rien).
  const drafts = "select id from action_plans where status = 'BROUILLON' and year = $1";
  await db.query(`delete from action_plan_activities where plan_id in (${drafts})`, [year]);
  await db.query(`delete from action_plan_objectives where plan_id in (${drafts})`, [year]);
  await db.query("delete from action_plans where status = 'BROUILLON' and year = $1", [year]);
  const { rows: [{ v: previous }] } = await db.query("select max(version) as v from action_plans where year = $1 and status = 'ADOPTE'", [year]);

  // 1. La Secrétaire générale (bureau) ouvre la préparation, saisit objectifs et activités ; elle n'adopte pas
  const sg = await login("secretaire@pride.local");
  await sg.getByRole("link", { name: "Espace dirigeants" }).click();
  await sg.getByRole("link", { name: "Plan d'action annuel" }).click();
  await sg.goto(PAGE);
  await sg.getByRole("button", { name: new RegExp(`Préparer (le plan d'action|un plan révisé) ${year}`) }).click();
  await sg.getByText(/en préparation/).first().waitFor();
  const o1 = `Former les membres ${run} (fictif)`;
  const o2 = `Objectif sans activité ${run} (fictif)`;
  await addObjective(sg, o1);
  await addObjective(sg, o2);
  await addActivity(sg, { objective: `Objectif 1 : ${o1}`, title: `Ateliers d'informatique ${run} (fictif)`, category: "Formation et renforcement des capacités", commission: "Formation et projets", start: "mars", end: "juin", result: "4 ateliers, 80 participants" });
  await sg.getByText("Porté par : Commission Formation et projets · Période : mars à juin").first().waitFor();
  if (await sg.getByRole("button", { name: "Adopter le plan d'action" }).count()) fail("la Secrétaire générale peut adopter le plan");
  log("Secrétaire générale : brouillon ouvert, 2 objectifs, 1 activité (commission, période), adoption non proposée");

  // 2. L'administrateur voit le brouillon sans pouvoir le modifier ni l'adopter
  const admin = await login("admin@pride.local");
  await admin.goto(PAGE);
  await admin.getByRole("heading", { name: /^Brouillon :/ }).waitFor();
  await admin.getByText(o1).first().waitFor();
  if (await admin.getByRole("button", { name: /Ajouter l'objectif|Adopter le plan d'action/ }).count()) fail("l'administrateur peut modifier ou adopter le plan");
  log("administrateur : brouillon en lecture seule");

  // 3. Le CA : refus tant qu'un objectif n'a pas d'activité, puis adoption après le retrait de cet objectif
  const ca = await login("ca@pride.local");
  await ca.goto(`${BASE}/dirigeants`);
  await ca.getByText(new RegExp(`Adopter le plan d'action ${year}`)).first().waitFor();
  await ca.goto(PAGE);
  await ca.getByRole("button", { name: "Adopter le plan d'action" }).click();
  await ca.getByText(/Objectif sans activité : « Objectif sans activité/).waitFor();
  log("CA : tâche « Adopter le plan d'action » ; adoption refusée avec un objectif vide");
  await sg.reload();
  // Seul l'objectif sans activité propose « Retirer l'objectif ».
  await sg.getByRole("button", { name: "Retirer l'objectif" }).click();
  // La carte de l'objectif (et son message) disparaît de la page : c'est la confirmation.
  await sg.getByRole("heading", { name: new RegExp(esc(o2)) }).waitFor({ state: "detached" });
  await ca.reload();
  await ca.getByRole("button", { name: "Adopter le plan d'action" }).click();
  await ca.getByText(/adopté : il est maintenant verrouillé/).waitFor();
  const { rows: versions } = await db.query("select version, status from action_plans where year = $1 order by version", [year]);
  if (versions.filter((p) => p.status === "ADOPTE").length !== 1 || versions.at(-1).status !== "ADOPTE") fail(`versions : ${JSON.stringify(versions)}`);
  if (previous && versions.find((p) => p.version === previous)?.status !== "REMPLACE") fail("l'ancienne version n'est pas « remplacée »");
  log(`CA : plan adopté (version ${versions.at(-1).version})${previous ? `, version ${previous} remplacée` : ""}`);

  // 4. Verrouillage : plus de formulaire sur le plan adopté ; proposition d'un plan révisé
  await sg.goto(PAGE);
  await sg.getByRole("button", { name: `Préparer un plan révisé ${year}` }).waitFor();
  if (await sg.getByRole("button", { name: "Ajouter l'objectif" }).count()) fail("le plan adopté reste modifiable");
  log("plan adopté verrouillé ; « Préparer un plan révisé » proposé");

  // 5. Les membres voient le plan adopté, pas le brouillon
  const membre = await login("membre@pride.local");
  await membre.getByRole("link", { name: "Plan d'action", exact: true }).click();
  await membre.waitForURL(/\/membre\/plan-action/);
  await membre.getByRole("heading", { name: new RegExp(`Objectif 1 : ${esc(o1)}`) }).waitFor();
  await membre.getByText("Résultat attendu : 4 ateliers, 80 participants").first().waitFor();
  await membre.goto(PAGE);
  await membre.waitForURL(`${BASE}/membre`);
  log("membre : plan adopté visible, espace dirigeants fermé");

  // 6. Plan révisé : il reprend les objectifs et les activités du plan en vigueur
  await sg.getByRole("button", { name: `Préparer un plan révisé ${year}` }).click();
  await sg.getByRole("heading", { name: /Brouillon : plan révisé/ }).waitFor();
  const { rows: [copy] } = await db.query(
    "select (select count(*) from action_plan_objectives o where o.plan_id = p.id)::int as objectives, (select count(*) from action_plan_activities a where a.plan_id = p.id)::int as activities from action_plans p where year = $1 and status = 'BROUILLON'",
    [year],
  );
  const { rows: [src] } = await db.query(
    "select (select count(*) from action_plan_objectives o where o.plan_id = p.id)::int as objectives, (select count(*) from action_plan_activities a where a.plan_id = p.id)::int as activities from action_plans p where year = $1 and status = 'ADOPTE'",
    [year],
  );
  if (copy.objectives !== src.objectives || copy.activities !== src.activities) fail(`plan révisé : ${JSON.stringify(copy)} au lieu de ${JSON.stringify(src)}`);
  const { rows: [{ n }] } = await db.query("select count(*)::int as n from audit_logs where action like 'plan.%' and created_at > now() - interval '15 minutes'");
  if (n < 6) fail(`seulement ${n} action(s) tracée(s)`);
  log(`plan révisé : ${copy.objectives} objectif(s) et ${copy.activities} activité(s) repris ; ${n} actions tracées`);
  // Le brouillon de test ne reste pas en place.
  await db.query(`delete from action_plan_activities where plan_id in (${drafts})`, [year]);
  await db.query(`delete from action_plan_objectives where plan_id in (${drafts})`, [year]);
  await db.query("delete from action_plans where status = 'BROUILLON' and year = $1", [year]);
  console.log("\nPlan d'action annuel : tout est bon.");
} finally {
  await db.end().catch(() => {});
  await browser.close();
}
