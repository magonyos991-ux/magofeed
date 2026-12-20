/* DIAGNOSTIC — le VRAI site de test, ouvert dans WebKit (le moteur de Safari
   sur iPhone) et dans Chromium, au centre de Bruxelles. Ilias voit « Aucun
   magasin dans cette zone » sur son iPhone, un Chromium neuf en voit 150.
   Environnement de test seulement (magofeed-test). */
import { chromium, webkit, devices } from "playwright";
const URL = "https://magofeed-test.web.app/";
for (const [nom, moteur] of [["webkit", webkit], ["chromium", chromium]]) {
  const nav = await moteur.launch();
  const ctx = await nav.newContext({ ...devices["iPhone 13"], locale: "fr-BE" });
  const pg = await ctx.newPage();
  const log = [], echecs = [], fs = [];
  pg.on("console", m => { if (m.type() === "error" || m.type() === "warning") log.push(m.type() + ": " + m.text().slice(0, 220)); });
  pg.on("pageerror", e => log.push("pageerror: " + String(e.message).slice(0, 220)));
  pg.on("requestfailed", r => echecs.push(r.url().slice(0, 120) + " → " + (r.failure() || {}).errorText));
  pg.on("response", r => { if (/firestore\.googleapis\.com/.test(r.url())) fs.push(r.status() + " " + r.request().method() + " " + r.url().replace(/\?.*/, "").slice(-60)); });
  await pg.addInitScript(() => { ["magoOnboard", "magoob", "magotuto", "magoCoach"].forEach(k => localStorage.setItem(k, "1")); });
  await pg.goto(URL, { waitUntil: "load", timeout: 60000 });
  await pg.waitForFunction(() => window.DRINKS && DRINKS.length > 100, null, { timeout: 60000 });
  await pg.waitForTimeout(4000);
  await pg.evaluate(() => openExploreMap({}));
  await pg.waitForTimeout(3000);
  await pg.evaluate(() => exploreMap.setView([50.8466, 4.3528], 15, { animate: false }));
  await pg.waitForTimeout(12000);
  const m = await pg.evaluate(() => ({ sub: document.getElementById("explore-subtitle").textContent, status: document.getElementById("explore-status").textContent,
    marqueurs: exploreLayer.getLayers().length, raw: (window._exploreRawList || []).length, legere: typeof window.fbZoneLegere, zone: typeof window.fbQueryZone, stores: (window.STORES || []).length }));
  /* Appel direct de la requête légère, pour voir ce qu'elle rend */
  const direct = await pg.evaluate(async () => { try { const r = await window.fbQueryZone(50.8466, 4.3528, 2); return "rend " + (r ? r.length : r); } catch (e) { return "erreur " + e.message; } });
  console.log(`\n══ ${nom} ══\n`, JSON.stringify(m), "\n requête directe :", direct);
  console.log(" firestore :", fs.slice(0, 15).join(" | "));
  console.log(" échecs réseau :", echecs.filter(u => !/tile|cartocdn|openfoodfacts/.test(u)).slice(0, 10).join(" | "));
  console.log(" console :", log.slice(0, 15).join(" | "));
  await nav.close();
}
