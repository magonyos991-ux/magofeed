/* PARCOURS RÉEL — le site de TEST (magofeed-test.web.app), dans WebKit (moteur
   de Safari sur iPhone) et Chromium, position dans le quartier Bockstael
   (Laeken, Bruxelles), près de chez Ilias. Ce qu'Ilias a fait le 23/12/2026 :
   scanner un B'lue Litchi, le choisir, ouvrir la carte, et vouloir dire qu'il
   l'a vu dans un magasin près de chez lui.
   LECTURE SEULE : la relecture « C'est bien ici » est REFUSÉE à chaque fois,
   et fbAddReport est intercepté. Rien n'est écrit, ni en test ni en prod. */
import { chromium, webkit, devices } from "playwright";
const URL = "https://magofeed-test.web.app/";
const POS = { latitude: 50.8775, longitude: 4.3480 };
let toutOk = true;
for (const [nom, moteur] of [["webkit", webkit], ["chromium", chromium]]) {
  const nav = await moteur.launch();
  const ctx = await nav.newContext({ ...devices["iPhone 13"], locale: "fr-BE", geolocation: POS, permissions: ["geolocation"] });
  const pg = await ctx.newPage(); const err = [];
  /* WebKit remonte comme « pageerror » le refus CORS d'un fetch pourtant
     rattrapé par l'app (Overpass) : on le note à part, sans le compter. */
  const cors = [];
  pg.on("pageerror", e => { const m = String(e.message); if (/access control checks/.test(m)) cors.push(m.slice(0, 90)); else err.push(m.slice(0, 160)); });
  await pg.addInitScript(() => { ["magoOnboard", "magoob", "magotuto", "magoCoach"].forEach(k => localStorage.setItem(k, "1")); });
  await pg.goto(URL, { waitUntil: "load", timeout: 60000 });
  await pg.waitForFunction(() => window.DRINKS && DRINKS.length > 100 && typeof openExploreMap === "function", null, { timeout: 60000 });
  const version = await pg.evaluate(() => (document.getElementById("mago-bandeau-test") || {}).textContent || "");
  /* Combien de magasins la liste de démarrage tient-elle, et quand ? (WebKit
     en avait 0 au premier passage, Chromium 1 400.) */
  const demarrage = await pg.evaluate(async () => {
    const t0 = Date.now(); const pas = [];
    window.addEventListener("fbStoresLoaded", e => pas.push("evt " + ((e.detail || []).length) + " à " + Math.round((Date.now() - t0) / 1000) + " s"));
    for (let i = 0; i < 45; i++) { if ((window.STORES || []).length) break; await new Promise(r => setTimeout(r, 1000)); }
    return { stores: (window.STORES || []).length, apres: Math.round((Date.now() - t0) / 1000) + " s", pas, userLat: typeof userLat === "number" ? userLat : String(typeof userLat),
      diag: window._diagZone ? JSON.stringify(window._diagZone).slice(0, 300) : "aucun", charge: window._fbStoresLoaded ? window._fbStoresLoaded.length : "non" };
  });
  const L = []; const ok = (n, c, d) => { L.push((c ? "  ok    " : "  ECHEC ") + n + (d ? "  — " + d : "")); if (!c) toutOk = false; };
  const d = await pg.evaluate(() => { const x = DRINKS.find(d => /b.?lue/i.test((d.brand || "") + " " + d.name) && /litchi|lychee/i.test(d.name)); return x ? { id: x.id, name: x.name } : null; });
  ok("0b. la liste de démarrage se remplit", demarrage.stores > 0, JSON.stringify(demarrage));
  ok("0. B'lue Litchi existe au catalogue", !!d, JSON.stringify(d) + " · " + version.slice(0, 60));
  if (!d) { console.log(`\n══ ${nom} ══\n` + L.join("\n")); await nav.close(); continue; }
  // 1. Juste après le scan : « Où l'as-tu trouvé ? »
  const apres = await pg.evaluate(async (d) => {
    try { pick(DRINKS.find(x => x.id === d.id)); } catch (e) {}
    renderWhereFound({ drinkId: d.id, from: "scan" });
    await new Promise(r => setTimeout(r, 2500));
    const h = document.getElementById("scan-where"); return { lignes: h ? (h.textContent.match(/C'est ici/g) || []).length : -1, autre: h ? /Autre magasin/.test(h.textContent) : false, stores: (window.STORES || []).length };
  }, d);
  ok("1. après le scan, « Où l'as-tu trouvé ? » propose des magasins proches et « Autre magasin… »", apres.autre && apres.lignes > 0, JSON.stringify(apres));
  // 2. La carte de la boisson
  await pg.evaluate((d) => { renderWhereFound(null); openExploreMap({ drinkId: d.id, name: d.name }); }, d);
  await pg.waitForTimeout(16000);
  const carte = await pg.evaluate(() => ({
    titre: (document.getElementById("explore-sheet-title") || {}).textContent, sous: (document.getElementById("explore-subtitle") || {}).textContent,
    bandeau: (document.getElementById("explore-status") || {}).textContent, marqueurs: window.exploreLayer ? exploreLayer.getLayers().length : -1,
    lignes: document.querySelectorAll("#explore-sheet-list .exsheet-row[onclick^='exploreSheetPick']").length,
    gris: (window._exploreHorsBoisson || []).length, charges: (window._exploreRawList || []).length,
    vignette: ((document.getElementById("explore-thumb") || {}).innerHTML || "").length }));
  ok("2a. la carte charge les vrais magasins autour", carte.charges > 100, `${carte.charges} chargés · ${carte.marqueurs} marqueurs`);
  ok("2b. aucune phrase qui affirme une absence", !/ne vend|Personne ne vend/.test(carte.bandeau + carte.sous + carte.titre), `« ${carte.bandeau} » · « ${carte.sous} » · « ${carte.titre} »`);
  ok("2c. la liste montre les magasins où la chercher", carte.lignes > 0, `${carte.lignes} ligne(s) · ${carte.gris} gris`);
  ok("2d. la vignette de la boisson n'est pas vide", carte.vignette > 20, carte.vignette + " car.");
  // 3. Toucher la vignette : la photo en grand
  await pg.evaluate(() => document.getElementById("explore-thumb").click()); await pg.waitForTimeout(600);
  const zoom = await pg.evaluate(() => { const o = document.getElementById("img-zoom"); const v = o && getComputedStyle(o).display !== "none"; try { closeDrinkZoom(); } catch (e) {} return v; });
  ok("3. toucher la vignette l'agrandit", zoom);
  await pg.waitForTimeout(500);
  // 4. Toucher le magasin le plus proche, puis « En stock », puis REFUSER
  const sig = await pg.evaluate(async () => {
    const env = []; const av = window.fbAddReport; window.fbAddReport = function () { env.push(1); };
    const r = document.querySelector("#explore-sheet-list .exsheet-row[onclick^='exploreSheetPick']"); const nomMag = r ? r.textContent.slice(0, 40) : "";
    if (r) r.click(); await new Promise(x => setTimeout(x, 4000));
    const b = document.getElementById("route-banner"); const boutons = document.querySelectorAll("#route-stock-row button").length;
    let relecture = false, txt = "";
    if (boutons) { document.querySelector("#route-stock-row button").click(); await new Promise(x => setTimeout(x, 1500));
      const f = document.getElementById("relecture-sheet"); relecture = !!f; txt = f ? f.textContent.slice(0, 90) : "";
      const n = document.getElementById("relecture-non"); if (n) n.click(); await new Promise(x => setTimeout(x, 800)); }
    window.fbAddReport = av; return { nomMag, banniere: !!b, boutons, relecture, txt, envoyes: env.length };
  });
  ok("4a. toucher un magasin proche demande « Tu la vois en rayon ? »", sig.banniere && sig.boutons === 2, JSON.stringify({ m: sig.nomMag, b: sig.boutons }));
  ok("4b. « En stock » fait relire magasin + boisson ; refusé, rien n'est envoyé", sig.relecture && sig.envoyes === 0, `« ${sig.txt} »`);
  ok("5. aucune erreur JavaScript", err.length === 0, err.slice(0, 3).join(" | ") + (cors.length ? ` · ${cors.length} refus CORS rattrapés (Overpass)` : ""));
  console.log(`\n══ ${nom} ══\n` + L.join("\n"));
  await nav.close();
}
console.log(toutOk ? "\nPARCOURS CONFORME" : "\nPARCOURS EN ECHEC");
process.exit(toutOk ? 0 : 1);
