/* ══ HORS LIGNE : LES MAGASINS GARDES S'AFFICHENT TOUT DE SUITE (T-021) ════
   POURQUOI CET ESSAI. essai-parcours-base l'a mesure le 12/12 : telephone
   sans reseau, cache plein, le premier magasin apparaissait a 6,3 s. La cause
   etait un minuteur fixe : l'app ne lisait le cache hors ligne (IndexedDB
   « stores:last ») que 6 s apres le demarrage, « au cas ou » Firestore
   repondrait avant. Pendant ces 6 s, l'accueil disait « On explore ta zone… »
   alors que les magasins etaient deja sur le telephone.

   Le correctif lit le cache tout de suite. Il ne doit pas pour autant :
     - ecraser des magasins frais (Firestore a repondu avant le cache) ;
     - empecher les magasins frais de remplacer le cache ensuite ;
     - se faire effacer par un echec de Firestore (liste vide) : le serveur
       qui ne repond pas ne rend pas le cache faux ;
     - annoncer « Mode hors-ligne » a quelqu'un qui a du reseau et dont le
       serveur repond dans les secondes qui suivent.

   RESEAU : tout ce qui ne vient pas du serveur local est refuse (le SDK
   Firebase compris) : aucune ecriture ne peut partir. Les magasins sont
   fabriques et poses la ou l'app les range elle-meme.
   CODE 1 : une epreuve rouge ou une erreur JavaScript. CODE 2 : rien mesure. */
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join } from "node:path";
import { RACINE } from "./racine.mjs";
import { ouvrirNavigateur } from "./navigateur.mjs";

const R = RACINE;
const M = { ".html": "text/html", ".css": "text/css", ".js": "text/javascript", ".json": "application/json", ".svg": "image/svg+xml", ".png": "image/png", ".webmanifest": "application/manifest+json" };
const srv = createServer(async (q, s) => {
  let u = decodeURIComponent(q.url.split("?")[0]); if (u === "/") u = "/index.html";
  try { const b = await readFile(join(R, u)); s.writeHead(200, { "content-type": M[extname(u)] || "application/octet-stream" }); s.end(b); }
  catch { s.writeHead(404); s.end(""); }
});
await new Promise(r => srv.listen(0, r));
const port = srv.address().port;

let nav;
try { nav = await ouvrirNavigateur({}); }
catch (e) { console.error("ARRET : aucun navigateur utilisable (" + String(e && e.message).slice(0, 90) + ") — cet essai n'a RIEN mesure"); srv.close(); process.exit(2); }

const POS = { latitude: 50.8793, longitude: 4.3511 };
const epreuves = [], erreurs = [];
const v = (nom, cond, det) => { epreuves.push([nom, !!cond, det || ""]); return !!cond; };

/* horsLigne : navigator.onLine force a false, comme un telephone en mode avion.
   Sinon le reseau est seulement « muet » (on refuse tout sauf le serveur local) :
   le cas d'un serveur qui ne repond pas alors que le telephone se croit connecte. */
async function contexte(horsLigne) {
  const ctx = await nav.newContext({ viewport: { width: 390, height: 844 }, geolocation: POS, permissions: ["geolocation"], locale: "fr-BE", serviceWorkers: "block" });
  await ctx.route("**/*", r => r.request().url().startsWith(`http://127.0.0.1:${port}/`) ? r.continue() : r.abort());
  await ctx.addInitScript((hl) => {
    try { ["magoOnboard", "magoob", "magotuto", "magoCoach"].forEach(function (k) { localStorage.setItem(k, "1"); }); } catch (e) { /* stockage bloque */ }
    if (hl) { try { Object.defineProperty(Navigator.prototype, "onLine", { get: function () { return false; }, configurable: true }); } catch (e) { /* tant pis */ } }
  }, horsLigne);
  const pg = await ctx.newPage();
  pg.on("pageerror", e => erreurs.push(String(e.message).slice(0, 160)));
  return { ctx, pg };
}

/* Cinq magasins dans le cache, tous a moins de 1,2 km de la position. */
async function remplirCache(pg) {
  await pg.evaluate(async () => {
    const now = Date.now(), B = [50.8793, 4.3511], did = DRINKS[50].id;
    const mk = (i, dl, dg, dist) => ({ id: "E" + i, fbId: "E" + i, name: "Magasin " + i, brand: "Carrefour Express", lat: B[0] + dl, lng: B[1] + dg, dist, drinks: [did], confirmations: {}, seenAt: {} });
    const stores = [mk(1, 0.0009, 0.0005, 110), mk(2, 0.0025, 0.003, 380), mk(3, 0.004, 0.004, 600), mk(4, -0.003, 0.002, 420), mk(5, 0.008, -0.006, 1100)];
    await new Promise((ok, ko) => {
      const q = indexedDB.open("magofeed", 1);
      q.onupgradeneeded = () => q.result.createObjectStore("kv");
      q.onerror = ko;
      q.onsuccess = () => { const tx = q.result.transaction("kv", "readwrite"); tx.objectStore("kv").put({ ts: now - 3600000, stores }, "stores:last"); tx.oncomplete = ok; tx.onerror = ko; };
    });
  });
}
const duCache = () => (window.STORES || []).some(s => /^E\d$/.test(String(s.id)));
const attendre = async (pg, fn, plafond) => { try { await pg.waitForFunction(fn, null, { timeout: plafond }); return true; } catch (e) { return false; } };

try {
  /* ─── A. Reseau muet : le cache arrive tout de suite ─────────────────── */
  {
    const { ctx, pg } = await contexte(false);
    await pg.goto(`http://127.0.0.1:${port}/index.html`);
    await attendre(pg, () => window.DRINKS && DRINKS.length > 100, 40000);
    await remplirCache(pg);
    const t0 = Date.now();
    await pg.reload();
    await attendre(pg, () => window.DRINKS && DRINKS.length > 100, 40000);
    const ok = await attendre(pg, duCache, 12000);
    const t = Date.now() - t0;
    v("1. reseau muet : les magasins du cache arrivent en moins de 2 s", ok && t < 2000, ok ? t + " ms" : "aucun apres 12 s");

    /* L'accueil ne dit plus « On explore ta zone… » une fois le cache la. */
    await attendre(pg, () => window.STORES && STORES.length && !/On explore ta zone/.test((document.getElementById("nearby-card") || {}).innerText || ""), 3000);
    const zone = await pg.evaluate(() => ((document.getElementById("nearby-card") || {}).innerText || "").replace(/\s+/g, " ").slice(0, 80));
    v("2. accueil : la carte « Autour de toi » montre les magasins gardes", ok && zone && !/On explore ta zone/.test(zone), zone || "(carte absente)");

    /* Le telephone se croit connecte : pas de « Mode hors-ligne » tout de suite
       (le serveur peut repondre dans la seconde) ; il vient si rien n'arrive. */
    const tot = await pg.evaluate(() => /Mode hors-ligne/.test(document.body.innerText));
    v("3. reseau muet : pas d'annonce « Mode hors-ligne » dans les premieres secondes", !tot, tot ? "annonce affichee" : "");
    const tard = await attendre(pg, () => /Mode hors-ligne/.test(document.body.innerText), 9000);
    v("4. reseau muet : l'annonce « Mode hors-ligne » vient quand le serveur se tait", tard, tard ? "" : "jamais affichee");

    /* Firestore echoue (liste vide) : le cache reste. Puis il repond : le frais remplace. */
    await pg.evaluate(() => { window._fbReady = true; window.dispatchEvent(new CustomEvent("fbStoresLoaded", { detail: [] })); });
    const garde = await pg.evaluate(() => (window.STORES || []).length + " magasin(s), cache " + ((window.STORES || []).some(s => /^E\d$/.test(String(s.id))) ? "garde" : "efface"));
    v("5. un echec du serveur (liste vide) n'efface pas les magasins gardes", /cache garde/.test(garde), garde);
    await pg.evaluate(() => {
      const f = [{ id: "F1", fbId: "F1", name: "Magasin frais", lat: 50.88, lng: 4.352, dist: 150, drinks: [], confirmations: {}, seenAt: {} }];
      window.STORES = f; window._fbStoresLoaded = f; window._fbReady = true;
      window.dispatchEvent(new CustomEvent("fbStoresLoaded", { detail: f }));
    });
    const frais = await pg.evaluate(() => (window.STORES || []).map(s => s.id).join(","));
    v("6. les magasins frais du serveur remplacent le cache", frais === "F1", frais);
    /* La vraie course : le serveur a repondu, PUIS la lecture du cache revient.
       offlineDataApplied est remis a false pour que la lecture parte vraiment. */
    await pg.evaluate(() => {
      offlineDataApplied = false; window._fbStoresLoaded = undefined; window._fbReady = false;
      lireMagasinsGardes(); // la lecture IndexedDB part ; son rappel reviendra plus tard
      const f = [{ id: "F1", fbId: "F1", name: "Magasin frais", lat: 50.88, lng: 4.352, dist: 150, drinks: [], confirmations: {}, seenAt: {} }];
      window.STORES = f; window._fbStoresLoaded = f; window._fbReady = true;
      window.dispatchEvent(new CustomEvent("fbStoresLoaded", { detail: f }));
    });
    await pg.waitForTimeout(800);
    const reste = await pg.evaluate(() => (window.STORES || []).map(s => s.id).join(","));
    v("7. une lecture tardive du cache n'ecrase pas les magasins frais", reste === "F1", reste);
    await ctx.close();
  }

  /* ─── A2. Vraie zone vide : le serveur repond « aucun magasin ici » ──── */
  {
    const { ctx, pg } = await contexte(false);
    await pg.goto(`http://127.0.0.1:${port}/index.html`);
    await attendre(pg, () => window.DRINKS && DRINKS.length > 100, 40000);
    await remplirCache(pg);
    /* La reponse vide arrive APRES le depart de la lecture du cache, AVANT son retour. */
    await pg.evaluate(() => {
      const vide = []; offlineDataApplied = false;
      lireMagasinsGardes(); // la lecture IndexedDB part avant la reponse
      window.STORES = vide; window._fbStoresLoaded = vide; window._fbReady = true;
      window.dispatchEvent(new CustomEvent("fbStoresLoaded", { detail: vide }));
      lireMagasinsGardes();
    });
    await pg.waitForTimeout(800);
    /* Le cache etait deja pose quand le serveur a dit « zone vide » : l'annonce de 6 s ne doit pas mentir. */
    await pg.evaluate(() => { offlineDataApplied = true; _horsLigneAnnonce = false; annoncerHorsLigne(); });
    const z = await pg.evaluate(() => ({ n: (window.STORES || []).length, annonce: /Mode hors-ligne/.test(document.body.innerText) }));
    v("10. vraie zone vide du serveur : le cache ne la recouvre pas, et pas d'annonce « hors ligne »", z.n === 0 && !z.annonce, z.n + " magasin(s), annonce " + (z.annonce ? "affichee" : "non"));
    await ctx.close();
  }

  /* ─── B. Mode avion : le cache arrive, et l'app le dit tout de suite ─── */
  {
    const { ctx, pg } = await contexte(true);
    await pg.goto(`http://127.0.0.1:${port}/index.html`);
    await attendre(pg, () => window.DRINKS && DRINKS.length > 100, 40000);
    await remplirCache(pg);
    const t0 = Date.now();
    await pg.reload();
    await attendre(pg, () => window.DRINKS && DRINKS.length > 100, 40000);
    const ok = await attendre(pg, duCache, 12000);
    const t = Date.now() - t0;
    v("8. mode avion : les magasins du cache arrivent en moins de 2 s", ok && t < 2000, ok ? t + " ms" : "aucun apres 12 s");
    const dit = await attendre(pg, () => /Mode hors-ligne/.test(document.body.innerText), 2500);
    v("9. mode avion : « Mode hors-ligne · donnees du … » s'affiche tout de suite", dit, dit ? "" : "pas d'annonce apres 2,5 s");
    await ctx.close();
  }
} catch (e) {
  erreurs.push("essai interrompu : " + String(e && e.message).slice(0, 200));
}
await nav.close(); srv.close();

for (const [n, ok, d] of epreuves) console.log((ok ? "  ok     " : "  ECHEC  ") + n + (d ? "  [" + d + "]" : ""));
for (const e of erreurs) console.log("  ERREUR JS  " + e);
const rates = epreuves.filter(e => !e[1]).length + erreurs.length;
console.log("\n" + (rates ? rates + " ECHEC(S) sur " + epreuves.length : "TOUT VERT : " + epreuves.length + "/" + epreuves.length));
process.exit(rates ? 1 : (epreuves.length ? 0 : 2));
