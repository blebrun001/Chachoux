import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch();
const context = await browser.newContext({
  viewport: { width: 375, height: 812 },
  timezoneId: "Europe/Paris",
  locale: "fr-FR",
});
const p = await context.newPage();
p.setDefaultTimeout(5000);
p.on("pageerror", console.error);
p.on("console", (m) => {
  if (m.type() === "error") console.log(m.text().slice(0, 200));
});
const url = process.env.TEST_URL || "http://localhost:4173/Chachoux/";
const snap = (name) => p.screenshot({ path: "/tmp/chachoux-" + name + ".png" });
const click = (name) => p.getByRole("button", { name, exact: true }).click();
const wait = (t) => p.getByText(t, { exact: true }).first().waitFor();
const uid = crypto.randomUUID();
let medWrites = 0;
let db = null,
  fail = false;
await context.route("https://*.supabase.co/**", async (route) => {
  const { action, arg } = route.request().postDataJSON();
  let json = true;
  if (action === "create")
    db = {
      family: "test",
      revision: 1,
      settings: { ml: 120 },
      events: [],
      members: { [uid]: arg.label },
    };
  if (action === "read") json = db;
  if (action === "settings") {
    db.settings = arg.body;
    db.revision++;
  }
  if (action === "write") {
    if (fail)
      return route.fulfill({ status: 400, json: { message: "failure" } });
    if (arg.body?.kind === "med") medWrites++;
    const old = db.events.find((e) => e.id === arg.id);
    if (old && old.version !== arg.version) json = { conflict: old };
    else {
      db.events = db.events.filter((e) => e.id !== arg.id);
      if (arg.body)
        db.events.push({ ...arg, author: uid, version: arg.version + 1 });
      db.revision++;
    }
  }
  return route.fulfill({
    body: JSON.stringify(json),
    contentType: "application/json",
  });
});
try {
  await p.goto(url);
  await wait("Recevoir mon lien");
  await p.evaluate(() => navigator.serviceWorker.ready.then(() => true));
  await snap("login");
  await p.evaluate(
    (uid) =>
      localStorage.setItem(
        "chachoux-session",
        JSON.stringify({
          user: { id: uid },
          expires_at: Date.now() / 1000 + 3600,
          access_token: "test",
          refresh_token: "test",
        }),
      ),
    uid,
  );
  await p.reload();
  await p.getByLabel("Votre prénom").fill("Alex");
  await click("Créer le carnet");
  await click("Biberon");
  assert.equal(
    await p.getByLabel("Quantité bue", { exact: true }).inputValue(),
    "120",
  );
  await click("Ajouter 30 ml");
  await click("Enregistrer");
  await wait("150 ml");
  await click("Annuler");
  await wait("0 ml");
  await wait("Synchronisé");
  await click("Couche");
  await click("Les deux");
  await click("Gros");
  await click("Liquides");
  await p.getByLabel("Note").fill("Essai");
  await click("Enregistrer");
  await wait("Synchronisé");
  for (const name of ["Vitamine D", "Bain", "Biberon"]) {
    await click(name);
    await click("Enregistrer");
    await wait("Synchronisé");
  }
  await p.locator("dialog").waitFor({ state: "detached" });
  await wait("120 ml");
  await snap("home");
  await context.setOffline(true);
  await click("Médicament");
  await p.getByLabel("Nom du médicament").fill("Prise annulée");
  await p.getByLabel("Dose donnée").fill("Essai");
  await click("Enregistrer");
  await wait("1 en attente");
  await click("Annuler");
  await wait("Hors connexion");
  await click("Médicament");
  await p.getByLabel("Nom du médicament").fill("Test hors ligne");
  await p.getByLabel("Dose donnée").fill("Essai");
  await click("Enregistrer");
  await wait("1 en attente");
  await p.locator(".row").filter({ hasText: "Test hors ligne" }).click();
  await p.getByLabel("Dose donnée").fill("Correction locale");
  await click("Enregistrer les modifications");
  await p
    .getByText(/Correction locale/)
    .first()
    .waitFor();
  await wait("1 en attente");
  if (process.env.EXPIRY)
    await p.evaluate(() => {
      const s = JSON.parse(localStorage["chachoux-session"]);
      s.expires_at = 1;
      localStorage["chachoux-session"] = JSON.stringify(s);
    });
  await p.reload();
  await wait("1 en attente");
  await p.emulateMedia({ colorScheme: "dark" });
  await snap("offline");
  if (process.env.EXPIRY) {
    console.log("Expired offline OK");
    await browser.close();
    process.exit(0);
  }
  fail = true;
  await context.setOffline(false);
  await p.getByText(/Échec · Médicament/).waitFor();
  fail = false;
  await click("Réessayer");
  await wait("Synchronisé");
  assert.equal(db.events.filter((e) => e.body.kind === "med").length, 1);
  assert.equal(medWrites, 1);
  assert.equal(
    db.events.find((e) => e.body.kind === "med").body.dose,
    "Correction locale",
  );
  await click("Historique");
  await p.locator(".row").filter({ hasText: "Biberon" }).click();
  const old = db.events.find((e) => e.body.kind === "milk");
  old.version++;
  old.body.ml = 210;
  db.revision++;
  await click("Retirer 30 ml");
  await click("Enregistrer les modifications");
  await wait("Corrections en conflit");
  await p.getByRole("button", { name: /Cet appareil · Biberon/ }).click();
  await wait("Synchronisé");
  assert.equal(db.events.find((e) => e.body.kind === "milk").body.ml, 90);
  const download = p.waitForEvent("download");
  await click("Exporter le CSV");
  assert.equal((await download).suggestedFilename(), "chachoux.csv");
  await click("Réglages");
  await p.getByLabel("Biberon par défaut").fill("180");
  await click("Enregistrer");
  await wait("Synchronisé");
  await click("Accueil");
  await click("Biberon");
  assert.equal(
    await p.getByLabel("Quantité bue", { exact: true }).inputValue(),
    "180",
  );
  await click("Fermer");
  for (const width of [320, 375, 660, 1280]) {
    await p.setViewportSize({ width, height: 900 });
    assert(
      await p.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
  }
  console.log("Mobile OK");
} catch (err) {
  console.error((await p.locator("body").innerText()).slice(0, 500));
  throw err;
} finally {
  await browser.close();
}
