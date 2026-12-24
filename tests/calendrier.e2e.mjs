// Calendrier général annuel : rendez-vous ajoutés par le bureau (ouverts aux membres ou internes), droits de chacun,
// grille des activités du plan adopté, mois par mois, retrait.
// Prérequis : base avec « pnpm db:seed » et l'application lancée. Rendez-vous fictifs de l'année en cours, retirés à la fin. Peut être relancé.
//   node tests/calendrier.e2e.mjs
import { chromium } from "playwright";
import pg from "pg";
const BASE = process.env.BASE_URL ?? "http://localhost:3000";
const db = new pg.Client({ connectionString: process.env.DATABASE_URL ?? "postgresql://pride:pride@localhost:5432/pride" });
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined });
const log = (...a) => console.log("✔", ...a);
const fail = (m) => { throw new Error(m); };
const run = Date.now().toString(36).toUpperCase();
const year = new Date().getFullYear();
const open = `Fête de l'association ${run} (fictif)`;
const internal = `Réunion du CA ${run} (fictif)`;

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
async function addEntry(page, { title, kind, day, endDay, visibility }) {
  const form = page.locator("form", { has: page.getByRole("button", { name: "Ajouter au calendrier" }) });
  await form.getByLabel("Intitulé").fill(title);
  await form.getByLabel("Type").selectOption({ label: kind });
  await form.getByLabel("Visible par").selectOption({ label: visibility });
  await form.getByLabel("Date").fill(day);
  if (endDay) await form.getByLabel("Jusqu'au (facultatif)").fill(endDay);
  await form.getByRole("button", { name: "Ajouter au calendrier" }).click();
  await form.getByText("Rendez-vous ajouté au calendrier.").waitFor();
}
const month = (page, m) => page.locator(`#mois-${m}`);

try {
  await db.connect();
  await db.query("delete from calendar_entries where title like '%(fictif)' and title ~ '^(Fête de l''association|Réunion du CA) '");

  // 1. Le Coordonnateur (bureau) ajoute un rendez-vous ouvert à tous et un rendez-vous interne
  const coord = await login("coordonnateur@pride.local");
  await coord.getByRole("link", { name: "Espace dirigeants" }).click();
  await coord.getByRole("link", { name: "Calendrier général" }).click();
  await coord.waitForURL(/\/dirigeants\/calendrier/);
  await addEntry(coord, { title: open, kind: "Fête ou journée", day: `${year}-11-14`, endDay: `${year}-11-15`, visibility: "Tous les membres" });
  await addEntry(coord, { title: internal, kind: "Réunion du conseil d'administration", day: `${year}-11-20`, visibility: "Dirigeants seulement" });
  await month(coord, 11).getByText(open).waitFor();
  await month(coord, 11).getByText(internal).waitFor();
  await month(coord, 11).getByText(/14 novembre au .*15 novembre/).waitFor();
  await month(coord, 11).getByText("Dirigeants seulement").first().waitFor();
  log("Coordonnateur : 2 rendez-vous ajoutés en novembre (sur deux jours, interne signalé)");

  // Contrôle des dates côté serveur : une date hors de l'année est refusée
  await coord.goto(`${BASE}/dirigeants/calendrier?annee=${year}`);
  const form = coord.locator("form", { has: coord.getByRole("button", { name: "Ajouter au calendrier" }) });
  await form.getByLabel("Intitulé").fill(`Hors année ${run} (fictif)`);
  await form.getByLabel("Type").selectOption({ label: "Échéance" });
  await form.getByLabel("Date").evaluate((el, d) => { el.removeAttribute("max"); el.value = d; }, `${year + 1}-02-01`);
  await form.getByRole("button", { name: "Ajouter au calendrier" }).click();
  await form.getByText(`La date doit tomber en ${year}.`).waitFor();
  // Après une erreur, le formulaire garde ce qui a été saisi et choisi (pas de remise à zéro par React).
  await coord.waitForTimeout(500);
  if ((await form.getByLabel("Intitulé").inputValue()) !== `Hors année ${run} (fictif)`) fail("l'intitulé saisi est effacé après l'erreur");
  const kind = await form.getByLabel("Type").evaluate((el) => el.selectedOptions[0]?.textContent);
  if (kind !== "Échéance") fail(`le type choisi est remis à « ${kind} » après l'erreur`);
  log("date hors de l'année refusée par le serveur ; intitulé et type gardés après l'erreur");

  // 2. L'administrateur (pas du bureau) voit le calendrier sans pouvoir le modifier
  const admin = await login("admin@pride.local");
  await admin.goto(`${BASE}/dirigeants/calendrier?annee=${year}`);
  await month(admin, 11).getByText(internal).waitFor();
  if (await admin.getByRole("button", { name: /Ajouter au calendrier|Retirer/ }).count()) fail("l'administrateur peut modifier le calendrier");
  log("administrateur : calendrier en lecture seule, rendez-vous interne visible");

  // 3. Le membre voit le rendez-vous ouvert, pas l'interne ; et la grille du plan adopté s'il y en a un
  const membre = await login("membre@pride.local");
  await membre.getByRole("link", { name: "Calendrier", exact: true }).click();
  await membre.waitForURL(/\/membre\/calendrier/);
  await month(membre, 11).getByText(open).waitFor();
  if (await membre.getByText(internal).count()) fail("le membre voit un rendez-vous interne");
  if (await membre.getByRole("button", { name: /Ajouter au calendrier|Retirer/ }).count()) fail("le membre peut modifier le calendrier");
  const { rows: [activity] } = await db.query(
    "select a.title from action_plan_activities a join action_plans p on p.id = a.plan_id where p.year = $1 and p.status = 'ADOPTE' and a.start_month is not null order by a.created_at limit 1",
    [year],
  );
  if (activity) {
    await membre.getByRole("rowheader", { name: new RegExp(activity.title.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")) }).waitFor();
    log(`membre : rendez-vous ouvert visible, interne caché, grille du plan (« ${activity.title} »)`);
  } else {
    log("membre : rendez-vous ouvert visible, interne caché (pas de plan adopté cette année)");
  }

  // 4. Retrait d'un rendez-vous par le bureau, tracé
  await coord.goto(`${BASE}/dirigeants/calendrier?annee=${year}`);
  await coord.getByRole("button", { name: `Retirer « ${internal} »` }).click();
  await coord.getByText(internal).waitFor({ state: "detached" });
  const { rows: [{ n }] } = await db.query("select count(*)::int as n from audit_logs where action in ('calendrier.ajout', 'calendrier.retrait') and created_at > now() - interval '15 minutes'");
  if (n < 3) fail(`seulement ${n} action(s) tracée(s)`);
  log(`rendez-vous interne retiré ; ${n} actions tracées`);
  await db.query("delete from calendar_entries where title = $1", [open]);
  console.log("\nCalendrier général : tout est bon.");
} finally {
  await db.end().catch(() => {});
  await browser.close();
}
