// Organigramme et missions : le bureau confie une activité du plan (responsable, appui) et une mission hors plan ;
// un responsable de commission attribue seulement à son équipe ; le membre voit « Mes missions » ; l'administrateur consulte.
// Prérequis : base avec « pnpm db:seed » et l'application lancée. Ajoute pour le test une activité fictive au plan adopté
// de l'année (ou un plan fictif s'il n'y en a pas), une équipe et un mandat de responsable, tous retirés à la fin. Peut être relancé.
//   node tests/organigramme.e2e.mjs
import { chromium } from "playwright";
import pg from "pg";
const BASE = process.env.BASE_URL ?? "http://localhost:3000";
const db = new pg.Client({ connectionString: process.env.DATABASE_URL ?? "postgresql://pride:pride@localhost:5432/pride" });
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined });
const log = (...a) => console.log("✔", ...a);
const fail = (m) => { throw new Error(m); };
const run = Date.now().toString(36).toUpperCase();
const year = new Date().getFullYear();
const activityTitle = `Atelier de couture ${run} (fictif)`;
const freeTitle = `Animer la page Facebook ${run} (fictif)`;
const created = { plan: null, objective: null, activity: null, mandate: null, membership: null };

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

try {
  await db.connect();
  const commission = await one("select id, name from commissions where slug = 'formation-projets'");
  const fanja = await one(`select m.id, m.last_name, m.first_names from members m join "user" u on u.id = m.user_id where u.email = 'membre@pride.local'`);
  const coordo = await one(`select m.id from members m join "user" u on u.id = m.user_id where u.email = 'coordonnateur@pride.local'`);
  const helper = await one(`select m.id, m.last_name, m.first_names from members m left join "user" u on u.id = m.user_id where m.status = 'ACTIF' and not m.technical and m.id <> $1 and coalesce(u.email, '') not in ('admin@pride.local', 'coordonnateur@pride.local') order by m.last_name limit 1`, [fanja.id]);
  const label = (m) => `${m.last_name} ${m.first_names}`;

  // Préparation : une activité fictive de la commission dans le plan adopté, Fanja responsable de la commission, une équipe
  let plan = await one("select id from action_plans where year = $1 and status = 'ADOPTE'", [year]);
  if (!plan) {
    const v = (await one("select coalesce(max(version), 0) + 1 as v from action_plans where year = $1", [year])).v;
    plan = await one("insert into action_plans (year, version, status, adopted_on, created_by) values ($1, $2, 'ADOPTE', current_date, $3) returning id", [year, v, coordo.id]);
    created.plan = plan.id;
  }
  created.objective = (await one("insert into action_plan_objectives (plan_id, title, created_by) values ($1, $2, $3) returning id", [plan.id, `Objectif ${run} (fictif)`, coordo.id])).id;
  created.activity = (await one("insert into action_plan_activities (plan_id, objective_id, category, title, commission_id, start_month, end_month, created_by) values ($1, $2, 'FORMATION', $3, $4, 9, 10, $5) returning id", [plan.id, created.objective, activityTitle, commission.id, coordo.id])).id;
  created.mandate = (await one("insert into mandates (member_id, role, commission_id, starts_at) values ($1, 'RESPONSABLE_COMMISSION', $2, current_date) returning id", [fanja.id, commission.id])).id;
  if ((await db.query("insert into commission_memberships (member_id, commission_id) values ($1, $2) on conflict do nothing", [helper.id, commission.id])).rowCount === 1) created.membership = [helper.id, commission.id];

  // 1. Le Coordonnateur (bureau) confie l'activité : Fanja responsable, puis un membre en appui ; et une mission hors plan
  const coord = await login("coordonnateur@pride.local");
  await coord.getByRole("link", { name: "Espace dirigeants" }).click();
  await coord.getByRole("link", { name: "Organigramme et missions" }).click();
  await coord.waitForURL(/\/dirigeants\/organigramme/);
  await coord.getByRole("heading", { name: "Assemblée générale" }).waitFor();
  await coord.getByRole("heading", { name: `Commission ${commission.name}` }).waitFor();
  const card = coord.locator(`form:has(#m-${created.activity})`);
  await card.locator(`#m-${created.activity}`).selectOption({ label: label(fanja) });
  await card.locator(`#r-${created.activity}`).selectOption("RESPONSABLE");
  await card.getByRole("button", { name: "Attribuer" }).click();
  await card.getByText(/: responsable\. Un e-mail l'a prévenu/).waitFor();
  await card.locator(`#m-${created.activity}`).selectOption({ label: label(helper) });
  await card.locator(`#r-${created.activity}`).selectOption("APPUI");
  await card.getByRole("button", { name: "Attribuer" }).click();
  await card.getByText(/: en appui\. Un e-mail l'a prévenu/).waitFor();
  const free = coord.locator("form", { has: coord.getByRole("button", { name: "Confier la mission" }) });
  await free.getByLabel("Intitulé de la mission").fill(freeTitle);
  await free.getByLabel("Membre").selectOption({ label: label(helper) });
  await free.getByLabel("Rattachée à").selectOption({ label: `Commission ${commission.name}` });
  await free.getByRole("button", { name: "Confier la mission" }).click();
  await free.getByText(/Mission confiée à/).waitFor();
  log("Coordonnateur : responsable et appui de l'activité, mission hors plan confiée");

  // 2. L'administrateur consulte sans attribuer
  const admin = await login("admin@pride.local");
  await admin.goto(`${BASE}/dirigeants/organigramme?annee=${year}`);
  await admin.getByText(activityTitle).first().waitFor();
  if (await admin.getByRole("button", { name: /Attribuer|Confier la mission|Retirer/ }).count()) fail("l'administrateur peut attribuer des missions");
  log("administrateur : organigramme et missions en lecture seule");

  // 3. Fanja, responsable de la commission : « Mes missions », puis attribution limitée à son équipe
  const leader = await login("membre@pride.local");
  await leader.getByRole("link", { name: "Organisation et missions" }).click();
  await leader.waitForURL(/\/membre\/organisation/);
  const mine = leader.locator("section", { has: leader.getByRole("heading", { name: "Mes missions" }) });
  await mine.getByText(activityTitle).waitFor();
  await mine.getByText("Responsable", { exact: true }).first().waitFor();
  await leader.getByRole("heading", { name: "Missions de ma commission" }).waitFor();
  const options = await leader.locator(`#m-${created.activity} option`).allTextContents();
  // Proposés : l'équipe de la commission (membres actifs) et Fanja elle-même, personne d'autre.
  const { rows: team } = await db.query("select m.last_name, m.first_names from commission_memberships cm join members m on m.id = cm.member_id where cm.commission_id = $1 and m.status = 'ACTIF' and not m.technical and m.id <> $2", [commission.id, fanja.id]);
  const expected = ["Choisissez…", label(fanja), ...team.map(label)].sort();
  if (options.sort().join("|") !== expected.join("|")) fail(`membres proposés au responsable : ${options.join(", ")}`);
  await leader.getByText(freeTitle).waitFor();
  const removeButtons = leader.getByRole("button", { name: `Retirer la mission de ${helper.first_names} ${helper.last_name}` });
  const before = await removeButtons.count();
  if (before < 2) fail(`le responsable ne peut retirer que ${before} mission(s) de son équipe`);
  await removeButtons.first().click();
  // La ligne retirée disparaît de la page avec son message : on attend qu'il reste un bouton de moins.
  for (let i = 0; (await removeButtons.count()) !== before - 1; i++) {
    if (i > 120) fail("la mission retirée est toujours affichée");
    await leader.waitForTimeout(500);
  }
  log("responsable de commission : ses missions, membres proposés = son équipe, retrait d'une mission de sa commission");

  // 4. Traçabilité
  const { rows: [{ n }] } = await db.query("select count(*)::int as n from audit_logs where action like 'mission.%' and created_at > now() - interval '15 minutes'");
  if (n < 4) fail(`seulement ${n} action(s) tracée(s)`);
  log(`${n} actions tracées`);
  console.log("\nOrganigramme et missions : tout est bon.");
} finally {
  if (created.activity) await db.query("delete from missions where activity_id = $1", [created.activity]).catch(() => {});
  await db.query("delete from missions where title = $1", [freeTitle]).catch(() => {});
  if (created.activity) await db.query("delete from action_plan_activities where id = $1", [created.activity]).catch(() => {});
  if (created.objective) await db.query("delete from action_plan_objectives where id = $1", [created.objective]).catch(() => {});
  if (created.plan) await db.query("delete from action_plans where id = $1", [created.plan]).catch(() => {});
  if (created.mandate) await db.query("delete from mandates where id = $1", [created.mandate]).catch(() => {});
  if (created.membership) await db.query("delete from commission_memberships where member_id = $1 and commission_id = $2", created.membership).catch(() => {});
  await db.end().catch(() => {});
  await browser.close();
}
