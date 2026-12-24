/* Sonde en LECTURE sur le site de test : Radar contre carte, magasins homonymes
   de l'aéroport de Zaventem. Rien n'est écrit. */
import { chromium, devices } from "playwright";
const nav = await chromium.launch({ channel: "chrome" });
const ctx = await nav.newContext({ ...devices["iPhone 13"], locale: "fr-BE", geolocation: { latitude: 50.8775, longitude: 4.348 }, permissions: ["geolocation"] });
const pg = await ctx.newPage();
await pg.addInitScript(() => { ["magoOnboard", "magoob", "magotuto", "magoCoach"].forEach(k => localStorage.setItem(k, "1")); });
await pg.goto("https://magofeed-test.web.app/", { waitUntil: "load", timeout: 60000 });
await pg.waitForFunction(() => window.STORES && STORES.length > 50, null, { timeout: 60000 }).catch(() => {});
await pg.waitForTimeout(6000);
console.log("bandeau", await pg.evaluate(() => document.body.innerText.slice(0, 120)));
const r = await pg.evaluate(async () => {
  const o = {};
  const km = (a, b, c, d) => { const x = (a - c) * 111, y = (b - d) * 111 * Math.cos(a * Math.PI / 180); return Math.sqrt(x * x + y * y); };
  o.stores = STORES.length; o.maxDist = Math.max(...STORES.map(s => s.dist || 0)); o.radar = document.getElementById("nearby-card").textContent;
  const z5 = await fbZoneLegere(50.8775, 4.348, 5); o.zone5brut = z5.filter(s => km(50.8775, 4.348, s.lat, s.lng) <= 5).length;
  if (window.fusionnerDoublons) o.zone5fus = fusionnerDoublons(z5.map(x => ({ ...x }))).filter(s => km(50.8775, 4.348, s.lat, s.lng) <= 5).length;
  const a = (await fbZoneLegere(50.8985, 4.4825, 1.6)).filter(s => km(50.8985, 4.4825, s.lat, s.lng) <= 1.6);
  o.aeroport = a.map(s => [s.name, s.brand, s.address || "", s.osmId || "", s.lat.toFixed(5), s.lng.toFixed(5), s.type || ""].join(" | ")).sort();
  const bx = z5; const n = {}; bx.forEach(s => { const k = String(s.name || "").toLowerCase().trim(); n[k] = (n[k] || 0) + 1; });
  o.bxl = { total: bx.length, adresse: bx.filter(s => s.address).length, homonymes: Object.keys(n).filter(k => n[k] > 1).length, dansHomonymes: bx.filter(s => n[String(s.name || "").toLowerCase().trim()] > 1).length };
  openExploreMap(); await new Promise(x => setTimeout(x, 12000));
  o.carte = { titre: (document.getElementById("explore-sheet-title") || {}).textContent, sous: (document.getElementById("explore-subtitle") || {}).textContent, bandeau: (document.getElementById("explore-status") || {}).textContent, zoom: exploreMap.getZoom(), brut: (window._exploreRawList || []).length };
  return o;
});
console.log("══ SONDE\n" + JSON.stringify(r, null, 1));
await nav.close();
