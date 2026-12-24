/* ══ ACCUEIL : « ON EXPLORE TA ZONE… » NE MENT PLUS (T-038) ═════════════════
   POURQUOI CET ESSAI. Le tour des etats vides (T-018, pilotage/ETATS.md E1)
   l'a mesure le 23/12 : quand la zone ne connait aucun magasin, la carte
   « Autour de toi » de l'accueil dit « On explore ta zone… Reviens dans un
   instant » avec l'onde de chargement — et elle le dit encore 30 s plus
   tard, reseau coupe, alors que plus rien ne cherche. Une promesse fausse :
   la personne attend une chose qui ne viendra pas.

   Ce que l'essai exige :
     1-2. reseau muet au premier lancement (rien ne repond, aucun cache) :
          l'onde au debut, puis, quand l'attente n'a plus de sens, un message
          qui dit la verite (« pas de reseau ») et plus de « On explore » ;
     3.   mode avion : on le dit tout de suite, sans faire semblant de chercher ;
     4.   un import OpenStreetMap EN COURS garde l'onde (on attend vraiment) ;
     5.   l'import echoue : la carte se redessine d'elle-meme et le dit ;
     6-7. la zone a repondu vide et l'import n'a rien trouve : « aucun magasin
          connu ici », avec « Ajouter un magasin » et « Explorer la carte » ;
     8.   « Ajouter un magasin » mene bien a l'ajout ;
     9.   la zone se remplit pendant l'attente : les magasins apparaissent ;
     10.  les dix autres langues : rien de ces messages ne reste en francais.

   RESEAU : tout ce qui ne vient pas du serveur local est refuse (SDK Firebase
   compris) : aucune ecriture ne peut partir. OpenStreetMap, Overture et
   l'import sont remplaces par des bouchons dans la page.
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
const attendre = async (pg, fn, plafond, arg) => { try { await pg.waitForFunction(fn, arg, { timeout: plafond }); return true; } catch (e) { return false; } };

async function contexte(horsLigne) {
  const ctx = await nav.newContext({ viewport: { width: 390, height: 844 }, geolocation: POS, permissions: ["geolocation"], locale: "fr-BE", serviceWorkers: "block" });
  await ctx.route("**/*", r => r.request().url().startsWith(`http://127.0.0.1:${port}/`) ? r.continue() : r.abort());
  await ctx.addInitScript((hl) => {
    try { ["magoOnboard", "magoob", "magotuto", "magoCoach"].forEach(function (k) { localStorage.setItem(k, "1"); }); } catch (e) { /* stockage bloque */ }
    if (hl) { try { Object.defineProperty(Navigator.prototype, "onLine", { get: function () { return false; }, configurable: true }); } catch (e) { /* tant pis */ } }
  }, horsLigne);
  const pg = await ctx.newPage();
  pg.on("pageerror", e => erreurs.push(String(e.message).slice(0, 160)));
  await pg.goto(`http://127.0.0.1:${port}/index.html`);
  await attendre(pg, () => window.DRINKS && DRINKS.length > 100 && document.getElementById("nearby-card"), 40000);
  await pg.evaluate("window.__poserZoneVide = " + poserZoneVide.toString());
  return { ctx, pg };
}
const carte = () => ((document.getElementById("nearby-card") || {}).innerText || "").replace(/\s+/g, " ").trim();
const onde = () => !!document.querySelector("#nearby-card .mago-load");
const RE_EXPLORE = /On explore ta zone/;

/* Pose une zone qui a repondu VIDE (le serveur dit « aucun magasin ici »),
   position connue, rien en cours. etat : la derniere recherche du monde. */
const poserZoneVide = (etat) => {
  window.userLat = 50.8793; window.userLng = 4.3511;
  STORES.length = 0; window._fbStoresLoaded = []; window._fbReady = true; window._fbLoading = false;
  _autoImportBusy = false;
  window._exploreDerniereRecherche = etat ? { etat: etat, quand: Date.now() } : null;
  renderNearby();
};

try {
  /* ─── 1-2. Reseau muet, premier lancement, aucun cache ───────────────── */
  {
    const { ctx, pg } = await contexte(false);
    await pg.evaluate(() => { window.userLat = 50.8793; window.userLng = 4.3511; STORES.length = 0; renderNearby(); });
    const t0 = await pg.evaluate(carte);
    v("1. reseau muet : au debut, l'accueil attend (onde)", RE_EXPLORE.test(t0) && await pg.evaluate(onde), t0.slice(0, 90));
    const fini = await attendre(pg, (re) => !new RegExp(re).test(((document.getElementById("nearby-card") || {}).innerText || "")), 16000, RE_EXPLORE.source);
    const t1 = await pg.evaluate(carte);
    v("2. reseau muet : avant 16 s, « On explore » disparait et la carte dit « pas de reseau »",
      fini && /Pas de réseau/.test(t1) && !(await pg.evaluate(onde)), t1.slice(0, 110));
    await ctx.close();
  }

  /* ─── 3. Mode avion ───────────────────────────────────────────────────── */
  {
    const { ctx, pg } = await contexte(true);
    await pg.evaluate(() => { window.userLat = 50.8793; window.userLng = 4.3511; STORES.length = 0; window._fbLoading = false; _autoImportBusy = false; window._exploreDerniereRecherche = null; renderNearby(); });
    const t = await pg.evaluate(carte);
    v("3. mode avion : « pas de reseau » tout de suite, sans onde", /Pas de réseau/.test(t) && !RE_EXPLORE.test(t) && !(await pg.evaluate(onde)), t.slice(0, 110));
    await ctx.close();
  }

  {
    const { ctx, pg } = await contexte(false);
    /* ─── 4. Import en cours : on attend vraiment ─────────────────────── */
    await pg.evaluate(poserZoneVide, "monde");
    const t4 = await pg.evaluate(carte);
    v("4. import du monde en cours : l'onde et « On explore ta zone » restent", RE_EXPLORE.test(t4) && await pg.evaluate(onde), t4.slice(0, 90));

    /* ─── 5. L'import echoue, par le vrai chemin de l'app ─────────────── */
    await pg.evaluate(() => {
      window.__poserZoneVide(null);
      try { localStorage.removeItem("magoAutoZones"); localStorage.removeItem("magoAutoEchecs"); } catch (e) { /* */ }
      window.overpassJSON = function () { return Promise.reject(new Error("bouchon : Overpass muet")); };
      overpassJSON = window.overpassJSON;
      window.fbChercherCommercesMonde = undefined;
      autoImportZone(50.8793, 4.3511);
      renderNearby();
    });
    const pendant = await pg.evaluate(carte);
    const echoue = await attendre(pg, () => /n'a pas abouti|n’a pas abouti/.test(((document.getElementById("nearby-card") || {}).innerText || "")), 4000);
    const t5 = await pg.evaluate(carte);
    v("5. l'import echoue : la carte se redessine seule et dit que la recherche n'a pas abouti",
      echoue && !RE_EXPLORE.test(t5) && !(await pg.evaluate(onde)), "pendant : " + pendant.slice(0, 50) + " | apres : " + t5.slice(0, 90));

    /* ─── 6-8. Zone vide, import fini sans rien ───────────────────────── */
    await pg.evaluate(poserZoneVide, "faite");
    const t6 = await pg.evaluate(carte);
    v("6. zone vide, import fini : « aucun magasin connu ici », plus d'onde", /Aucun magasin connu ici/.test(t6) && !RE_EXPLORE.test(t6) && !(await pg.evaluate(onde)), t6.slice(0, 110));
    const boutons = await pg.evaluate(() => [...document.querySelectorAll("#nearby-card [role=button]")].map(b => b.textContent.trim()));
    v("7. deux actions : « Ajouter un magasin » et « Explorer la carte »", boutons.includes("Ajouter un magasin") && boutons.includes("Explorer la carte"), boutons.join(" / "));
    const mene = await pg.evaluate(async () => {
      let ouverte = 0, ajout = 0;
      const o1 = window.openExploreMap, o2 = window.exploreAddStore;
      window.openExploreMap = function () { ouverte++; window.exploreMap = window.exploreMap || {}; };
      window.exploreAddStore = function () { ajout++; };
      const b = [...document.querySelectorAll("#nearby-card [role=button]")].find(x => x.textContent.trim() === "Ajouter un magasin");
      if (b) b.click();
      for (let i = 0; i < 30 && !ajout; i++) await new Promise(r => setTimeout(r, 100));
      window.openExploreMap = o1; window.exploreAddStore = o2;
      return { ouverte, ajout };
    });
    v("8. « Ajouter un magasin » ouvre la carte puis l'ajout", mene.ouverte === 1 && mene.ajout === 1, JSON.stringify(mene));

    /* ─── 9. La zone se remplit pendant l'attente ─────────────────────── */
    await pg.evaluate(async () => {
      try { exploreMap = null; window.exploreMap = null; } catch (e) { /* */ }
      window.__poserZoneVide(null);
      try { localStorage.removeItem("magoAutoZones"); localStorage.removeItem("magoAutoEchecs"); } catch (e) { /* */ }
      const els = [0, 1, 2, 3, 4, 5].map(i => ({ type: "node", id: 9100 + i, lat: 50.8793 + i * 0.001, lon: 4.3511 + i * 0.001, tags: { shop: "convenience", name: "Epicerie Essai " + i } }));
      window.overpassJSON = function () { return Promise.resolve({ elements: els }); };
      overpassJSON = window.overpassJSON;
      window.fbQueryZone = function () { return Promise.resolve([]); };
      window.fbImportStores = function (l) { return Promise.resolve(l.length); };
      window.fbChercherCommercesMonde = undefined;
      autoImportZone(50.8793, 4.3511);
    });
    const plein = await attendre(pg, () => /magasins à moins de 5 km|magasins? près de toi/.test(((document.getElementById("nearby-card") || {}).innerText || "")), 5000);
    const t9 = await pg.evaluate(carte);
    /* « N magasins près de toi » : la ligne Radar de la Vitrine (24/12/2026). */
    v("9. la zone se remplit : les magasins apparaissent a la place de l'attente", plein && !RE_EXPLORE.test(t9), t9.slice(0, 110));

    /* ─── 10. Les dix autres langues ──────────────────────────────────── */
    const FR = /Aucun magasin connu ici|Sois le premier|Pas de réseau|n'a pas abouti|n’a pas abouti|Ajouter un magasin|Explorer la carte|s'afficheront|s’afficheront|Réessaie/;
    const restes = [];
    for (const l of ["ar", "de", "en", "es", "it", "nl", "pl", "pt", "tr", "zh"]) {
      for (const etat of ["faite", "echec", "horsligne"]) {
        const t = await pg.evaluate(async (o) => {
          if (window.curLang !== o.l) { setLang(o.l); for (let i = 0; i < 50 && window.curLang !== o.l; i++) await new Promise(r => setTimeout(r, 50)); }
          window.userLat = 50.8793; window.userLng = 4.3511;
          STORES.length = 0; window._fbStoresLoaded = []; window._fbReady = true; window._fbLoading = false; _autoImportBusy = false;
          window._exploreDerniereRecherche = o.etat === "horsligne" ? null : { etat: o.etat, quand: Date.now() };
          window._fbDernierEchec = o.etat === "horsligne" ? Date.now() : 0;
          if (o.etat === "horsligne") window._fbStoresLoaded = undefined;
          renderNearby();
          await new Promise(r => setTimeout(r, 80));
          return ((document.getElementById("nearby-card") || {}).innerText || "").replace(/\s+/g, " ").trim();
        }, { l, etat });
        if (FR.test(t) || /On explore/.test(t)) restes.push(l + "/" + etat + " : " + t.slice(0, 60));
      }
    }
    await pg.evaluate(() => { setLang("fr"); window._fbDernierEchec = 0; });
    v("10. dix langues x trois etats : aucun mot de ces messages ne reste en francais", restes.length === 0, restes.slice(0, 3).join(" | ") || "30/30 traduits");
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
