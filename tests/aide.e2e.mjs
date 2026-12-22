// Aide (/aide) : guides des candidats, des membres, des dirigeants et Finances, questions fréquentes.
// Chaque page s'ouvre, chaque capture se charge, l'impression est propre ; le guide des dirigeants leur est réservé,
// le guide Finances au comptable et aux dirigeants.
// Prérequis : application lancée, base avec démo.
//   node tests/aide.e2e.mjs
import { chromium } from "playwright";
import { PDFDocument } from "pdf-lib";
const BASE = process.env.BASE_URL ?? "http://localhost:3000";
// CHROMIUM_PATH : utiliser un Chromium déjà installé au lieu de « playwright install ».
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined });
const log = (...a) => console.log("✔", ...a);
const fail = (m) => { throw new Error(m); };

/** `landing` : page d'arrivée après la connexion (le comptable arrive sur /finances). */
async function login(email, landing = "/membre") {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  ctx.setDefaultTimeout(120_000);
  const page = await ctx.newPage();
  if (email) {
    await page.goto(`${BASE}/connexion`);
    await page.fill("#email", email);
    await page.fill("#password", "PrideDemo2026!");
    // Better Auth limite les connexions rapprochées : on réessaie après « Trop de tentatives » ; tout autre message fait échouer le test.
    // Message d'erreur du formulaire (Next.js ajoute aussi un élément role="alert" vide, à ignorer).
    const error = page.locator("form p[role=alert]");
    for (let i = 0; ; i++) {
      await page.getByRole("button", { name: "Se connecter" }).click();
      const outcome = await Promise.race([
        page.waitForURL(`${BASE}${landing}`, { timeout: 60_000 }).then(() => "ok"),
        error.waitFor({ timeout: 60_000 }).then(() => "alert"),
      ]).catch(() => "timeout");
      if (outcome === "ok") break;
      const message = outcome === "alert" ? await error.innerText() : `toujours sur ${page.url()}`;
      if (i >= 3 || !message.includes("Trop de tentatives")) fail(`connexion de ${email} : ${message}`);
      await page.waitForTimeout(11_000);
    }
  }
  return page;
}

async function checkGuide(page, guide) {
  await page.goto(`${BASE}/aide/${guide}`);
  const links = await page.locator("main ol a").evaluateAll((as) => as.map((a) => a.getAttribute("href")));
  if (links.length < 2) fail(`${guide} : ${links.length} page(s) seulement`);
  for (const href of links) {
    await page.goto(`${BASE}${href}`);
    await page.locator("main ol li").first().waitFor();
    const broken = await page.locator("main img").evaluateAll((imgs) => Promise.all(imgs.map(async (i) => { i.scrollIntoView(); await i.decode().catch(() => {}); return i.naturalWidth > 0 ? null : i.getAttribute("src"); })));
    if (broken.some(Boolean)) fail(`${href} : capture introuvable ${broken.filter(Boolean).join(", ")}`);
  }
  await page.goto(`${BASE}/aide/${guide}/imprimer`);
  await page.locator("article").last().waitFor();
  await page.evaluate(async () => { for (const i of document.images) { i.loading = "eager"; await i.decode().catch(() => {}); } });
  const pdf = await PDFDocument.load(await page.pdf({ format: "A4", printBackground: true }));
  if (pdf.getPageCount() < links.length + 1) fail(`${guide} : PDF de ${pdf.getPageCount()} page(s) pour ${links.length} parties`);
  log(`${guide} : ${links.length} pages, captures chargées, PDF de ${pdf.getPageCount()} pages A4`);
}

try {
  // Visiteur : candidats, membres, questions ; pas de guide des dirigeants
  const visitor = await login();
  await visitor.goto(`${BASE}/aide`);
  if (await visitor.getByText("Guide des dirigeants").count()) fail("guide des dirigeants visible par un visiteur");
  if (await visitor.getByText("Guide Finances").count()) fail("guide Finances visible par un visiteur");
  await checkGuide(visitor, "candidats");
  await checkGuide(visitor, "membres");
  await visitor.goto(`${BASE}/aide/dirigeants`);
  if (!visitor.url().includes("/connexion")) fail("guide des dirigeants ouvert sans connexion");
  log("guide des dirigeants refusé à un visiteur");
  await visitor.goto(`${BASE}/aide/finances`);
  if (!visitor.url().includes("/connexion")) fail("guide Finances ouvert sans connexion");
  log("guide Finances refusé à un visiteur");

  await visitor.goto(`${BASE}/aide/questions`);
  const questions = visitor.locator("main details");
  if ((await questions.count()) < 15) fail(`seulement ${await questions.count()} questions`);
  await questions.first().locator("summary").click();
  await visitor.getByText("Déposez votre candidature en ligne").waitFor();
  log(await questions.count(), "questions fréquentes, réponses dépliables");

  await visitor.goto(`${BASE}/aide/membres/cotisations`);
  await visitor.emulateMedia({ media: "print" });
  if (await visitor.getByRole("navigation", { name: "Navigation principale" }).isVisible()) fail("le menu du site apparaît à l'impression");
  log("impression : menus et boutons masqués");

  // Membre simple : toujours pas de guide des dirigeants
  const member = await login("membre@pride.local");
  await member.goto(`${BASE}/aide/dirigeants`);
  if (member.url().includes("/aide/dirigeants")) fail("guide des dirigeants ouvert à un simple membre");
  log("guide des dirigeants refusé à un simple membre");
  await member.goto(`${BASE}/aide`);
  if (await member.getByText("Guide Finances").count()) fail("guide Finances visible par un simple membre");
  await member.goto(`${BASE}/aide/finances`);
  if (member.url().includes("/aide/finances")) fail("guide Finances ouvert à un simple membre");
  log("guide Finances refusé à un simple membre");

  // Comptable : guide Finances, pas de guide des dirigeants
  const comptable = await login("comptable@pride.local", "/finances");
  await comptable.goto(`${BASE}/aide`);
  await comptable.getByText("Guide Finances").waitFor();
  if (await comptable.getByText("Guide des dirigeants").count()) fail("guide des dirigeants visible par le comptable");
  await checkGuide(comptable, "finances");
  await comptable.goto(`${BASE}/aide/dirigeants`);
  if (comptable.url().includes("/aide/dirigeants")) fail("guide des dirigeants ouvert au comptable");
  log("comptable : guide Finances ouvert, guide des dirigeants refusé");

  // Dirigeant : le guide apparaît et s'ouvre
  const admin = await login("admin@pride.local");
  await admin.goto(`${BASE}/aide`);
  await admin.getByText("Guide des dirigeants").waitFor();
  await checkGuide(admin, "dirigeants");
  await admin.goto(`${BASE}/aide`);
  await admin.getByText("Guide Finances").waitFor();
  log("dirigeant : guide Finances proposé");
  console.log("\nTous les contrôles sont passés.");
} catch (e) {
  console.error("✘", e.message);
  process.exitCode = 1;
} finally {
  await browser.close();
}
