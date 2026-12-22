// Déconnexion automatique après 15 minutes sans activité (site web) :
// - dans le navigateur : avertissement une minute avant, « Rester connecté », puis déconnexion et message sur la page de connexion ;
// - côté serveur (onglet fermé, ordinateur en veille) : une session sans activité depuis plus de 17 minutes est fermée ;
// - l'API de l'application mobile n'est pas concernée.
// On simule le temps écoulé (dernière activité dans le navigateur ou en base) au lieu d'attendre 15 minutes.
// Prérequis : base avec « pnpm db:seed » et l'application lancée. Peut être relancé.
//   node tests/inactivite.e2e.mjs
import { chromium, request } from "playwright";
import pg from "pg";
const BASE = process.env.BASE_URL ?? "http://localhost:3000";
const log = (...a) => console.log("✔", ...a);
const fail = (m) => { throw new Error(m); };
const db = new pg.Client({ connectionString: process.env.DATABASE_URL ?? "postgresql://pride:pride@localhost:5432/pride" });
const KEY = "pride:derniere-activite";
const MIN = 60_000;

/** Session ouverte par l'API de connexion, sans navigateur (comme l'application mobile). */
async function session(email) {
  const ctx = await request.newContext({ baseURL: BASE, timeout: 240_000, maxRedirects: 0, extraHTTPHeaders: { Origin: BASE } });
  let r = await ctx.post("/api/auth/sign-in/email", { data: { email, password: "PrideDemo2026!" } });
  // Better Auth limite les connexions rapprochées (3 en 10 secondes) : on attend la fin de la fenêtre.
  for (let i = 0; r.status() === 429 && i < 3; i++) {
    await new Promise((ok) => setTimeout(ok, 11_000));
    r = await ctx.post("/api/auth/sign-in/email", { data: { email, password: "PrideDemo2026!" } });
  }
  if (!r.ok()) fail(`connexion de ${email} : ${r.status()}`);
  return ctx;
}
/** Fait comme si la dernière activité des sessions du compte datait de `minutes` minutes. */
const age = (email, minutes) =>
  db.query(`update "session" set updated_at = now() - make_interval(mins => $2) where user_id = (select id from "user" where email = $1)`, [email, minutes]);

await db.connect();
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined });
const contexts = [];
try {
  // 1. Navigateur : avertissement, « Rester connecté », puis déconnexion
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  ctx.setDefaultTimeout(240_000);
  const page = await ctx.newPage();
  await page.goto(`${BASE}/connexion`);
  await page.fill("#email", "membre@pride.local");
  await page.fill("#password", "PrideDemo2026!");
  await page.getByRole("button", { name: "Se connecter" }).click();
  await page.waitForURL(`${BASE}/membre`);
  const warning = page.getByRole("alertdialog");

  await page.evaluate(([k, t]) => localStorage.setItem(k, String(t)), [KEY, Date.now() - 15 * MIN + 30_000]);
  await warning.getByText("Vous allez être déconnecté").waitFor({ timeout: 10_000 });
  log("avertissement affiché une minute avant la déconnexion");
  await warning.getByRole("button", { name: "Rester connecté" }).click();
  await warning.waitFor({ state: "hidden", timeout: 10_000 });
  await page.waitForTimeout(2_000);
  if (!page.url().endsWith("/membre")) fail(`« Rester connecté » n'a pas gardé la session : ${page.url()}`);
  log("« Rester connecté » garde la session");

  await page.evaluate(([k, t]) => localStorage.setItem(k, String(t)), [KEY, Date.now() - 16 * MIN]);
  await page.waitForURL(/\/connexion\?erreur=inactivite/, { timeout: 15_000 });
  if (!page.url().includes(`suite=${encodeURIComponent("/membre")}`)) fail(`pas de retour prévu vers la page quittée : ${page.url()}`);
  await page.getByText("Vous avez été déconnecté après 15 minutes sans activité").waitFor();
  await page.goto(`${BASE}/membre`);
  await page.waitForURL(/\/connexion/);
  log("déconnecté après 15 minutes sans activité, avec un message ; la session est bien fermée");

  // 2. Serveur : session restée sans activité (onglet fermé)
  const web = await session("membre@pride.local");
  contexts.push(web);
  if ((await web.get("/membre")).status() !== 200) fail("le membre n'accède pas à son espace");
  await age("membre@pride.local", 10);
  if ((await web.get("/membre")).status() !== 200) fail("session fermée après 10 minutes seulement");
  log("session gardée après 10 minutes sans activité");
  await age("membre@pride.local", 20);
  const r = await web.get("/membre");
  if (r.status() !== 307 || !r.headers().location?.includes("/connexion?erreur=session-terminee")) fail(`session encore ouverte après 20 minutes : ${r.status()} ${r.headers().location}`);
  if ((await web.get("/membre")).status() !== 307) fail("la session n'a pas été supprimée");
  log("session fermée par le serveur après 20 minutes sans activité, avec un message");

  // 3. Application mobile : pas de déconnexion après inactivité
  const mobile = await session("membre@pride.local");
  contexts.push(mobile);
  await age("membre@pride.local", 60);
  if ((await mobile.get("/api/v1/me")).status() !== 200) fail("l'API mobile a fermé une session inactive");
  log("API mobile non concernée");
  console.log("\nTous les contrôles sont passés.");
} catch (e) {
  console.error("✘", e.message);
  process.exitCode = 1;
} finally {
  // Ne laisse pas de sessions « vieillies » derrière soi.
  await db.query(`delete from "session" where user_id = (select id from "user" where email = 'membre@pride.local') and updated_at < now() - interval '5 minutes'`).catch(() => {});
  await Promise.all(contexts.map((c) => c.dispose()));
  await browser.close();
  await db.end();
}
