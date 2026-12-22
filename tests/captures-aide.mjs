// Captures d'écran des guides (apps/web/public/aide/<guide>), prises sur les données de démonstration (fictives).
// À relancer quand l'interface change : node tests/captures-aide.mjs   (site lancé, base avec démo)
// GUIDES=finances,dirigeants : seulement ces guides (par défaut : tous).
// Le guide Finances ajoute au besoin des données fictives (une recette, une pièce de dépense, un brouillon de budget),
// pour que les pages ne soient pas vides : à lancer sur une base de démonstration, jamais en production.
// Sans Chromium sur le poste : workflow GitHub « Captures des guides » (.github/workflows/captures-aide.yml).
import { mkdir } from "node:fs/promises";
import { chromium } from "playwright";
import sharp from "sharp";
const BASE = process.env.BASE_URL ?? "http://localhost:3000";
// CHROMIUM_PATH : utiliser un Chromium déjà installé au lieu de « playwright install ».
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined });
const dir = (guide) => decodeURIComponent(new URL(`../apps/web/public/aide/${guide}/`, import.meta.url).pathname).replace(/^\/([A-Z]:)/, "$1");
const ALL = ["candidats", "membres", "dirigeants", "finances"];
const only = process.env.GUIDES ? process.env.GUIDES.split(",").map((g) => g.trim()).filter(Boolean) : ALL;
for (const g of only) if (!ALL.includes(g)) throw new Error(`GUIDES : guide inconnu « ${g} » (${ALL.join(", ")})`);
const want = (g) => only.includes(g);
for (const g of only) await mkdir(dir(g), { recursive: true });

/** `landing` : page d'arrivée après la connexion (le comptable arrive sur /finances). */
async function session(email, landing = "/membre") {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 });
  ctx.setDefaultTimeout(120_000);
  // L'indicateur de développement de Next.js n'existe pas en production : on le masque sur les captures.
  await ctx.addInitScript(() => document.addEventListener("DOMContentLoaded", () => document.head.insertAdjacentHTML("beforeend", "<style>nextjs-portal{display:none!important}</style>")));
  const page = await ctx.newPage();
  if (email) {
    await page.goto(`${BASE}/connexion`);
    await page.fill("#email", email);
    await page.fill("#password", "PrideDemo2026!");
    // Better Auth limite les connexions rapprochées : on réessaie après « Trop de tentatives » ; tout autre échec arrête le script.
    const error = page.locator("form p[role=alert]");
    for (let i = 0; ; i++) {
      await page.getByRole("button", { name: "Se connecter" }).click();
      const outcome = await Promise.race([
        page.waitForURL(`${BASE}${landing}`, { timeout: 60_000 }).then(() => "ok"),
        error.waitFor({ timeout: 60_000 }).then(() => "alert"),
      ]).catch(() => "timeout");
      if (outcome === "ok") break;
      const message = outcome === "alert" ? await error.innerText() : `toujours sur ${page.url()}`;
      if (i >= 3 || !message.includes("Trop de tentatives")) throw new Error(`connexion de ${email} : ${message}`);
      console.log(`… ${email} : trop de tentatives, nouvel essai dans 11 s`);
      await page.waitForTimeout(11_000);
    }
  }
  const shot = async (guide, name, target = page) => {
    await page.waitForLoadState("networkidle");
    await target.screenshot({ path: dir(guide) + name });
    console.log("✔", `${guide}/${name}`);
  };
  return { page, shot };
}

// --- Candidats (sans connexion) ------------------------------------------------
if (want("candidats")) {
  const { page, shot } = await session();
  await page.goto(`${BASE}/adhesion`);
  await shot("candidats", "candidature-1.png");
  await page.locator("#candidature").scrollIntoViewIfNeeded();
  await page.getByText("Pièces du dossier").scrollIntoViewIfNeeded();
  await shot("candidats", "candidature-2.png");
  await page.close();
}

// --- Membres ---------------------------------------------------------------------
if (want("membres")) {
  const { page, shot } = await session();
  await page.goto(`${BASE}/connexion`);
  await shot("membres", "connexion-1.png");
  await page.close();
}
if (want("membres")) {
  const { page, shot } = await session("membre@pride.local");
  await page.goto(`${BASE}/membre/cotisations`);
  await shot("membres", "cotisations-1.png");
  // Photo : illustration neutre, pas de vrai visage
  const silhouette = Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="600" height="800"><rect width="600" height="800" fill="#cfe3d7"/><circle cx="300" cy="300" r="140" fill="#146b47"/><path d="M80 800c0-170 100-280 220-280s220 110 220 280z" fill="#146b47"/></svg>`,
  );
  await page.goto(`${BASE}/membre/profil`);
  await page.setInputFiles("#photo", { name: "illustration.png", mimeType: "image/png", buffer: await sharp(silhouette).png().toBuffer() });
  await page.getByRole("button", { name: "Enregistrer la photo" }).click();
  await page.getByText("Photo enregistrée").waitFor();
  await shot("membres", "carte-1.png", page.locator("main form").first());
  await shot("membres", "profil-1.png", page.locator("main form").nth(1));
  await page.goto(`${BASE}/membre`);
  await page.getByRole("img", { name: "Ma photo" }).waitFor();
  await shot("membres", "carte-2.png");
  await page.goto(`${BASE}/membre/formations`);
  await shot("membres", "formations-1.png");
  await page.goto(`${BASE}/membre/formations?vue=offres`);
  await shot("membres", "offres-1.png");
  await page.goto(`${BASE}/membre/competences`);
  await shot("membres", "commissions-1.png");
  await page.goto(`${BASE}/membre`);
  await page.locator("#solidarite").getByRole("button", { name: "Déclarer un événement" }).click();
  await shot("membres", "solidarite-1.png", page.locator("#solidarite"));
  await page.goto(`${BASE}/membre/messages`);
  await shot("membres", "messagerie-1.png");
  await page.goto(`${BASE}/membre/ag`);
  await page.locator("#consultations").scrollIntoViewIfNeeded();
  await shot("membres", "ag-1.png");
  await page.close();
}

// --- Dirigeants ------------------------------------------------------------------
const TICKET = "Le bouton « Imprimer » de la carte ne répond pas (exemple fictif)";
if (want("dirigeants")) {
  // Un signalement fictif, pour que la page Tickets de l'administrateur ne soit pas vide.
  const { page } = await session("membre@pride.local");
  await page.goto(`${BASE}/membre/signaler`);
  if ((await page.getByText(TICKET).count()) === 0) {
    await page.fill("#title", TICKET);
    await page.fill("#description", "Sur le tableau de bord, je clique sur « Imprimer » sous ma carte de membre et rien ne se passe. Téléphone Android, navigateur Chrome. (Signalement fictif de démonstration.)");
    await page.getByRole("button", { name: "Envoyer le signalement" }).click();
    await page.getByText(TICKET).first().waitFor();
  }
  await page.close();
}
if (want("dirigeants")) {
  /** L'encadré (Card) qui contient ce titre : la capture ne montre pas le reste de la fiche. */
  const card = (page, title) => page.getByRole("heading", { name: title, exact: true }).locator("xpath=ancestor::div[contains(@class, 'rounded-2xl')][1]");
  const { page, shot } = await session("admin@pride.local");
  await page.goto(`${BASE}/dirigeants`);
  await shot("dirigeants", "espace-1.png");
  await page.goto(`${BASE}/dirigeants/adhesions`);
  await page.getByRole("link", { name: /^C-/ }).first().click();
  await page.waitForURL(/adhesions\/.+/);
  await shot("dirigeants", "adhesions-1.png");
  await page.goto(`${BASE}/dirigeants/membres`);
  await shot("dirigeants", "registre-1.png");
  await page.goto(`${BASE}/dirigeants/ag`);
  await shot("dirigeants", "ag-1.png");
  await page.getByRole("heading", { name: "Consultations en ligne" }).scrollIntoViewIfNeeded();
  await shot("dirigeants", "consultations-1.png");
  await page.goto(`${BASE}/dirigeants/actualites`);
  await shot("dirigeants", "publier-1.png");
  await page.goto(`${BASE}/dirigeants/commissions/communication`);
  await shot("dirigeants", "commissions-1.png");
  await page.goto(`${BASE}/dirigeants/messages`);
  await shot("dirigeants", "messagerie-1.png");

  // Rôles : sur la fiche fictive de démonstration.
  await page.goto(`${BASE}/dirigeants/membres`);
  await page.getByRole("link", { name: /Fanja \(démo\)/ }).first().click();
  await page.waitForURL(/\/dirigeants\/membres\/.+/);
  await shot("dirigeants", "roles-1.png", card(page, "Rôles de dirigeant"));
  // Accès en ligne : une fiche sans compte (vice-président enregistré au démarrage). Seul l'encadré est capturé.
  await page.goto(`${BASE}/dirigeants/membres`);
  await page.getByRole("link", { name: /RANDRIAMANALINA/ }).first().click();
  await page.waitForURL(/\/dirigeants\/membres\/.+/);
  await shot("dirigeants", "acces-1.png", card(page, "Accès en ligne"));

  await page.goto(`${BASE}/dirigeants/connexions`);
  await page.getByText("Utilisateurs par jour").waitFor();
  await shot("dirigeants", "connexions-1.png");
  await page.goto(`${BASE}/dirigeants/tickets`);
  await page.getByText(TICKET).first().waitFor();
  await shot("dirigeants", "tickets-1.png");
  await page.goto(`${BASE}/dirigeants/documents`);
  await shot("dirigeants", "documents-1.png");
  await page.close();
}
if (want("dirigeants")) {
  // L'administrateur ne décide pas des aides : capture avec un membre du CA.
  const { page, shot } = await session("ca@pride.local");
  await page.goto(`${BASE}/dirigeants/solidarite`);
  await shot("dirigeants", "solidarite-1.png");
  await page.close();
}

// --- Finances --------------------------------------------------------------------
if (want("finances")) {
  // Le comptable : il enregistre les recettes, les encaissements et les pièces de dépense, et prépare le budget.
  const { page, shot } = await session("comptable@pride.local", "/finances");
  const absent = async (text) => (await page.getByText(text).count()) === 0;

  await page.goto(`${BASE}/finances/journal`);
  if (await absent("Don d'un partenaire (exemple fictif)")) {
    await page.fill("#label", "Don d'un partenaire (exemple fictif)");
    await page.locator("#account").selectOption("DONS");
    await page.fill("#amount", "150000");
    await page.fill("#pieceRef", "REC-0001");
    await page.getByRole("button", { name: "Enregistrer la recette" }).click();
    await page.getByText("Don d'un partenaire (exemple fictif)").first().waitFor();
  }
  // L'écriture dans le journal, avec « Validée · verrouillée » et la rectification.
  await page.goto(`${BASE}/finances/journal`);
  await page.locator("table").getByText("Don d'un partenaire (exemple fictif)").first().scrollIntoViewIfNeeded();
  await shot("finances", "journal-1.png");

  await page.goto(`${BASE}/finances/encaisser`);
  // Fiche fictive de démonstration (jamais un vrai membre : la capture montre ses mois à payer).
  const fanja = await page.locator("select[name=membre] option", { hasText: "Fanja (démo)" }).first().getAttribute("value");
  await page.locator("select[name=membre]").selectOption(fanja);
  await page.getByRole("button", { name: "Afficher ses échéances" }).click();
  await page.waitForURL(/membre=/);
  await shot("finances", "especes-1.png");

  await page.goto(`${BASE}/finances/depenses`);
  if (await absent("Fournitures pour la formation (exemple fictif)")) {
    await page.fill("#label", "Fournitures pour la formation (exemple fictif)");
    await page.locator("#imputation").selectOption("acc:FONCTIONNEMENT");
    await page.fill("#amount", "30000");
    await page.getByRole("button", { name: "Préparer la pièce" }).last().click();
    await page.getByText("Fournitures pour la formation (exemple fictif)").first().waitFor();
  }
  await shot("finances", "depenses-1.png");

  await page.goto(`${BASE}/finances/budget`);
  const prepare = page.getByRole("button", { name: /^Préparer le budget/ });
  if (await prepare.count()) {
    await prepare.click();
    await page.getByText("Ajouter ou modifier une ligne").waitFor();
  }
  if (await absent("Ateliers de formation (exemple fictif)")) {
    await page.locator("#account").selectOption("ACTIVITES_DEPENSES");
    await page.fill("#label", "Ateliers de formation (exemple fictif)");
    await page.fill("#amount", "400000");
    await page.getByRole("button", { name: "Enregistrer la ligne" }).click();
    await page.getByText("Ateliers de formation (exemple fictif)").first().waitFor();
  }
  await page.goto(`${BASE}/finances/budget`);
  await shot("finances", "budget-1.png");

  await page.goto(`${BASE}/finances/livre`);
  await shot("finances", "livre-1.png");
  await page.goto(`${BASE}/finances`);
  await shot("finances", "espace-1.png");
  await page.close();
}
if (want("finances")) {
  // Numéros mobile money : modifiables par le Trésorier (ici le Coordonnateur, qui le remplace) et le CA, pas par le comptable.
  const { page, shot } = await session("coordonnateur@pride.local");
  await page.goto(`${BASE}/finances/numeros`);
  await shot("finances", "numeros-1.png");
  await page.close();
}

await browser.close();
