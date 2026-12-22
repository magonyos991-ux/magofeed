/* ══ LA LISTE ET LA CARTE DISENT-ELLES LA MEME CHOSE DE CHAQUE MAGASIN ? ════
   POURQUOI CET ESSAI EXISTE. Tache T-017 (Ilias, 11/12 : « la recherche des
   magasins avec les pins »). Une boisson ouverte, l'app montre les magasins
   a QUATRE endroits : la carte Explorer (pins), la liste qui glisse sous
   cette carte, l'apercu de carte de la fiche, et la liste « Magasins
   proches » de la fiche. Chacun calculait « l'a / possible / ne l'a pas »
   avec sa propre formule, recopiee en ligne. Mesure avant correctif, sur six
   magasins fabriques :
     - une confirmation vieille de deux mois : pastille ORANGE « A
       reconfirmer » dans la liste de la fiche, mais pin VERT coche sur les
       deux cartes, et en tete de la liste comme si elle etait sure ;
     - un magasin du catalogue de l'enseigne que des gens ont depuis signale
       absent : VERT « Au catalogue » dans la liste, absent de l'apercu ;
     - un magasin signale absent : pin de marque normal sur la carte
       Explorer, comme un « possible » ;
     - la liste sous la carte Explorer ne disait AUCUN statut, et la triait
       par distance seule : le plus proche d'abord, meme quand il ne l'a pas.

   CE QUI EST VERROUILLE (reseau coupe, magasins fabriques, rien n'est lu ni
   ecrit dans la vraie base) :
     1. une seule reponse : window.statutStockPour rend sure / maybe / no ;
     2. la liste de la fiche : meme statut que cette reponse, et l'ordre
        « sur d'abord » (sur, puis possible, puis absent ; la distance dans
        chaque groupe) ; l'en-tete compte autant de « en rayon » que de surs ;
        la carte reponse nomme le plus proche des SURS ;
     3. l'apercu de carte de la fiche : chaque pin a ce statut-la, et aucun
        absent n'y est epingle ;
     4. la carte Explorer : pin vert = sur, pin grise = absent, pin de
        marque = possible ; la puce « En stock » ne garde que les surs ;
     5. la liste sous la carte Explorer : chaque ligne porte le statut, avec
        le meme mot et la meme couleur que la fiche, dans l'ordre « sur
        d'abord » ;
     6. les mots de statut existent dans les dix langues ;
     7. aucune erreur JavaScript.
   Code 0 : tout vert ; 1 : un controle rouge ; 2 : rien n'a pu etre mesure. */
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join } from "node:path";
import { RACINE } from "./racine.mjs";
import { lireLeaflet } from "./leaflet-local.mjs";
import { ouvrirNavigateur } from "./navigateur.mjs";

const R = RACINE;
const M = { ".html": "text/html", ".css": "text/css", ".js": "text/javascript", ".json": "application/json", ".svg": "image/svg+xml", ".png": "image/png" };
const CDN = [
  ["/x/leaflet.js", "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.js", "text/javascript"],
  ["/x/leaflet.css", "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.css", "text/css"],
  ["/x/cluster.js", "https://cdnjs.cloudflare.com/ajax/libs/leaflet.markercluster/1.5.3/leaflet.markercluster.js", "text/javascript"]
];
let cache;
try { cache = await lireLeaflet(CDN); }
catch (e) { console.error("  ARRET : " + String(e && e.message).slice(0, 200) + " — cet essai n'a RIEN mesure"); process.exit(2); }
const srv = createServer(async (q, s) => {
  let u = decodeURIComponent(q.url.split("?")[0]); if (u === "/") u = "/index.html";
  const t = CDN.find(c => c[0] === u);
  if (t) { s.writeHead(200, { "content-type": t[2] }); return s.end(cache[u]); }
  try { const b = await readFile(join(R, u)); s.writeHead(200, { "content-type": M[extname(u)] || "application/octet-stream" }); s.end(b); }
  catch { s.writeHead(404); s.end(""); }
});
await new Promise(r => srv.listen(0, "127.0.0.1", r));
const port = srv.address().port;
let nav;
try { nav = await ouvrirNavigateur({}); }
catch (e) { console.error("ARRET : aucun navigateur utilisable (" + String(e && e.message).slice(0, 90) + ") — cet essai n'a RIEN mesure"); srv.close(); process.exit(2); }
const ctx = await nav.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: "block",
  geolocation: { latitude: 50.8793, longitude: 4.3511 }, permissions: ["geolocation"], locale: "fr-BE" });
const pg = await ctx.newPage();
const erreurs = [];
pg.on("pageerror", e => erreurs.push(String(e.message).slice(0, 160)));
/* Seul notre serveur repond : aucun compte cree, aucune ecriture dans la vraie base. */
await pg.route("**/*", r => r.request().url().startsWith(`http://127.0.0.1:${port}/`) ? r.continue() : r.abort());
await pg.addInitScript(() => { try { ["magoOnboard", "magoob", "magotuto", "magoCoach"].forEach(k => localStorage.setItem(k, "1")); } catch (e) { /* stockage refuse */ } });

const etapes = [];
const verifier = (nom, ok, detail) => etapes.push([nom, !!ok, detail || ""]);
const fin = async (code) => { await nav.close(); srv.close(); process.exit(code); };

try {
  await pg.goto(`http://127.0.0.1:${port}/index.html`, { waitUntil: "domcontentloaded", timeout: 60000 });
  await pg.waitForFunction(() => window.DRINKS && DRINKS.length > 100 && window.STORES, null, { timeout: 60000 });
  await pg.addScriptTag({ url: "/x/leaflet.js" });
  await pg.addStyleTag({ url: "/x/leaflet.css" });
  await pg.addScriptTag({ url: "/x/cluster.js" });
} catch (e) {
  console.error("ARRET : l'app n'a pas demarre (" + String(e.message).slice(0, 90) + ") — RIEN mesure");
  await fin(2);
}
if (await pg.evaluate(() => typeof window.L === "undefined" || !window.L.markerClusterGroup)) {
  console.error("  ARRET : Leaflet ne s'est pas charge dans la page — RIEN mesure");
  await fin(2);
}

/* LA BASE FABRIQUEE. Six magasins sur une ligne vers le nord, assez espaces
   (100 m a 1,5 km) pour qu'aucun regroupement ne les fonde a zoom 15. */
const ATTENDU = { s1: "sure", s2: "maybe", s3: "maybe", s4: "no", s5: "no", s6: "sure" };
const B = await pg.evaluate(() => {
  window.userLat = 50.8793; window.userLng = 4.3511;
  const d = DRINKS.find(x => x.name === "Coca-Cola Original") || DRINKS.find(x => x.brand);
  const jour = 86400000, now = Date.now();
  const nord = m => 50.8793 + m / 111000;
  const S = [
    /* frais : confirme hier, a 900 m */
    { id: "s1", name: "Frais Neuf-Cents", lat: nord(900), confirmations: { [d.id]: 2 }, seenAt: { [d.id]: now - jour } },
    /* perime : confirme il y a deux mois, le plus proche des confirmes */
    { id: "s2", name: "Perime Deux-Cents", lat: nord(200), confirmations: { [d.id]: 3 }, seenAt: { [d.id]: now - 60 * jour } },
    /* possible : rattache, personne n'y est alle */
    { id: "s3", name: "Possible Trois-Cents", lat: nord(300), confirmations: {} },
    /* absent : deux personnes ont dit non */
    { id: "s4", name: "Absent Cent", lat: nord(100), confirmations: { [d.id]: -2 } },
    /* catalogue de l'enseigne, mais signale absent depuis */
    { id: "s5", name: "Catalogue Contredit", lat: nord(400), confirmations: { [d.id]: -1 }, drinksVerified: [d.id] },
    /* catalogue de l'enseigne, jamais contredit, le plus loin */
    { id: "s6", name: "Catalogue Quinze-Cents", lat: nord(1500), confirmations: {}, drinksVerified: [d.id] }
  ].map(s => Object.assign({ fbId: s.id, brand: "", type: "superette", lng: 4.3511, address: "rue de l'Essai, 1000 Bruxelles",
    drinks: [d.id], hours: "Mo-Su 00:00-24:00", reports: [] }, s));
  S.forEach(s => { s.dist = Math.round(haversine(userLat, userLng, s.lat, s.lng)); });
  STORES.length = 0; S.forEach(s => STORES.push(s));
  window.fbQueryZone = function () { return Promise.resolve(S.slice()); };
  window._fbReady = true; window._fbLoading = false;
  return { id: d.id, name: d.name, pos: S.map(s => [s.id, s.lat]) };
});
const idDeLat = (lat) => { let m = null, e = 1e9; for (const [id, la] of B.pos) { const x = Math.abs(la - lat); if (x < e) { e = x; m = id; } } return e < 1e-5 ? m : null; };

/* 1. Une seule reponse. */
const unique = await pg.evaluate((did) => {
  if (typeof window.statutStockPour !== "function") return null;
  const o = {}; STORES.forEach(s => { o[s.id] = window.statutStockPour(s, did); }); return o;
}, B.id);
verifier("1. window.statutStockPour existe", !!unique);
verifier("1. elle rend le statut attendu pour les six magasins", unique && Object.keys(ATTENDU).every(k => unique[k] === ATTENDU[k]), JSON.stringify(unique));
const REF = unique || ATTENDU;

/* 4 et 5. La carte Explorer et sa liste : pick() y mene tout seul. */
await pg.evaluate((id) => { window.pick(DRINKS.find(x => x.id === id)); }, B.id);
await pg.waitForFunction(() => window.exploreLayer && exploreLayer.getLayers && exploreLayer.getLayers().length >= 6, null, { timeout: 30000 }).catch(() => {});
await pg.evaluate(async () => { try { exploreMap.setView([50.8793 + 700 / 111000, 4.3511], 15, { animate: false }); } catch (e) { /* mesure ci-dessous */ } await new Promise(r => setTimeout(r, 2500)); });
const ex = await pg.evaluate(() => {
  const g = window.exploreLayer;
  const pins = (g && g.getLayers ? g.getLayers() : []).map(m => {
    const ll = m.getLatLng(); const h = (m.options.icon && m.options.icon.options.html) || "";
    return { lat: ll.lat, sure: !!m.options.magoSure, grise: /saturate\(\.15\)/.test(h) };
  });
  const lignes = [...document.querySelectorAll("#explore-sheet-list .exsheet-row")].map(r => {
    const p = r.querySelector("[data-statut]");
    return { nom: (r.textContent || "").replace(/\s+/g, " ").trim(), statut: p ? p.getAttribute("data-statut") : null,
      texte: p ? p.textContent.trim() : "", couleur: p ? getComputedStyle(p).color : "" };
  });
  return { pins, lignes, filtre: !!window.exploreFilter };
});
verifier("4. la carte Explorer est ouverte sur la boisson", ex.filtre && ex.pins.length >= 6, "pins=" + ex.pins.length);
const exStatut = {};
ex.pins.forEach(p => { const id = idDeLat(p.lat); if (id) exStatut[id] = p.sure ? "sure" : (p.grise ? "no" : "maybe"); });
verifier("4. carte Explorer : chaque pin a le statut de la reponse unique", Object.keys(ATTENDU).every(k => exStatut[k] === REF[k]), "vu " + JSON.stringify(exStatut));
const NOMS = { s1: "Frais Neuf-Cents", s2: "Perime Deux-Cents", s3: "Possible Trois-Cents", s4: "Absent Cent", s5: "Catalogue Contredit", s6: "Catalogue Quinze-Cents" };
const idDeNom = (t) => Object.keys(NOMS).find(k => t.includes(NOMS[k]));
const ordreAttendu = ["s1", "s6", "s2", "s3", "s4", "s5"];
const ordreEx = ex.lignes.map(l => idDeNom(l.nom)).filter(Boolean);
verifier("5. liste Explorer : les six magasins y sont", ordreEx.length === 6, JSON.stringify(ordreEx));
verifier("5. liste Explorer : chaque ligne dit son statut", ex.lignes.length >= 6 && ex.lignes.every(l => l.statut), JSON.stringify(ex.lignes.map(l => l.statut)));
verifier("5. liste Explorer : le statut de chaque ligne est celui de la carte", ex.lignes.every(l => { const k = idDeNom(l.nom); return k && l.statut === exStatut[k]; }), JSON.stringify(ex.lignes.map(l => [idDeNom(l.nom), l.statut])));
verifier("5. liste Explorer : sur d'abord, puis possible, puis absent (distance dans chaque groupe)", JSON.stringify(ordreEx) === JSON.stringify(ordreAttendu), "vu " + JSON.stringify(ordreEx));

/* 4. La puce « En stock » ne garde que les surs. */
const enStock = await pg.evaluate(() => {
  const avant = window._exploreChips.instock; window._exploreChips.instock = true;
  let r = []; try { r = exploreApplyChips(STORES.slice()).map(s => s.id); } catch (e) { r = ["ERREUR " + e.message]; }
  window._exploreChips.instock = avant; return r.sort();
});
verifier("4. puce « En stock » : seulement les surs", JSON.stringify(enStock) === JSON.stringify(["s1", "s6"]), JSON.stringify(enStock));

/* 2 et 3. La fiche : liste « Magasins proches » et son apercu de carte. */
const fiche = await pg.evaluate(async () => {
  try { openDrinkInfoFromMap(); } catch (e) { /* on force ci-dessous */ }
  try { show("results"); } catch (e) { /* deja la */ }
  window._storeListExpanded = true; window.mapRenderedFor = null; window._mapInStockOnly = false;
  renderStoreList(); renderMap();
  await new Promise(r => setTimeout(r, 2800));
  const COUL = { "rgb(22, 163, 74)": "sure", "rgb(245, 158, 11)": "maybe", "rgb(220, 38, 38)": "no" };
  const cartes = [...document.querySelectorAll("#store-list .store-card")].map(c => ({
    nom: (c.querySelector(".store-name") || {}).textContent || "", statut: COUL[getComputedStyle(c).borderLeftColor] || getComputedStyle(c).borderLeftColor }));
  const badges = (document.getElementById("res-badges") || {}).textContent || "";
  const rep = (document.getElementById("drink-reponse") || {}).textContent || "";
  const pins = (window._mapPins || []).map((p, i) => ({ lat: p[0], etat: (window._mapPinsEtat || [])[i] }));
  return { cartes, badges, rep, pins };
});
const ordreFiche = fiche.cartes.map(c => idDeNom(c.nom)).filter(Boolean);
verifier("2. liste fiche : les six magasins y sont", ordreFiche.length === 6, JSON.stringify(ordreFiche));
verifier("2. liste fiche : chaque carte a le statut de la reponse unique", fiche.cartes.every(c => { const k = idDeNom(c.nom); return k && c.statut === REF[k]; }), JSON.stringify(fiche.cartes.map(c => [idDeNom(c.nom), c.statut])));
verifier("2. liste fiche : sur d'abord, puis possible, puis absent", JSON.stringify(ordreFiche) === JSON.stringify(ordreAttendu), "vu " + JSON.stringify(ordreFiche));
verifier("2. en-tete : « 2 en rayon »", /(^|\D)2 en rayon/.test(fiche.badges), fiche.badges);
verifier("2. la carte reponse nomme le plus proche des surs", fiche.rep.includes(NOMS.s1), fiche.rep.slice(0, 90));
const apercu = {}; fiche.pins.forEach(p => { const id = idDeLat(p.lat); if (id) apercu[id] = p.etat; });
verifier("3. apercu de la fiche : surs et possibles epingles avec leur statut", ["s1", "s2", "s3", "s6"].every(k => apercu[k] === REF[k]), JSON.stringify(apercu));
verifier("3. apercu de la fiche : aucun absent epingle", !("s4" in apercu) && !("s5" in apercu), JSON.stringify(apercu));

/* 6. Les mots de statut, dans les dix langues. */
const mots = await pg.evaluate(() => {
  const T = window.TEXTES || window.MAGO_TEXTES || null;
  const L = ["ar", "de", "en", "es", "it", "nl", "pl", "pt", "tr", "zh"];
  const manque = [];
  ["En stock", "Au catalogue", "\u00c0 v\u00e9rifier", "\u00c0 reconfirmer", "Absente"].forEach(m => {
    L.forEach(l => {
      const t = (typeof trDans === "function") ? trDans(m, l) : (T && T[m] && T[m][l]);
      if (!t) manque.push(m + "/" + l);
    });
  });
  return { manque, table: !!T || typeof trDans === "function" };
});
verifier("6. les mots de statut sont traduits dans les dix langues", mots.table && mots.manque.length === 0, mots.table ? mots.manque.slice(0, 8).join(", ") : "table des textes introuvable");

/* 6b. Rendues en anglais, les pastilles des deux listes ne gardent aucun mot
   francais (regle d'Ilias du 13/12 : « chaque mot doit etre traduit »). */
const en = await pg.evaluate(async (b) => {
  setLang("en");
  for (let i = 0; i < 50 && window.curLang !== "en"; i++) await new Promise(r => setTimeout(r, 100));
  window.exploreFilter = { drinkId: b.id, name: b.name };
  renderExploreSheet(STORES.slice());
  renderStoreList();
  await new Promise(r => setTimeout(r, 600));
  const feuille = [...document.querySelectorAll("#explore-sheet-list [data-statut]")].map(p => p.textContent.trim());
  const fiche = [...document.querySelectorAll("#store-list .store-card")].map(c => {
    const p = [...c.querySelectorAll("span")].find(x => /^[✓✕?] /.test(x.textContent.trim()));
    return p ? p.textContent.trim() : "";
  });
  return { langue: window.curLang, feuille, fiche };
}, B);
const FR = /En stock|Au catalogue|vérifier|reconfirmer|Absente/;
verifier("6. en anglais : aucune pastille de statut en français (deux listes)", en.langue === "en" && en.feuille.length >= 6 && en.fiche.length >= 6 && ![...en.feuille, ...en.fiche].some(t => FR.test(t)), JSON.stringify(en));
await pg.evaluate(() => setLang("fr"));

verifier("7. aucune erreur JavaScript", erreurs.length === 0, erreurs.slice(0, 3).join(" | "));

await nav.close(); srv.close();
let rouges = 0;
for (const [nom, ok, detail] of etapes) { if (!ok) rouges++; console.log((ok ? "  ok    " : "  ROUGE ") + nom + (ok || !detail ? "" : "  -> " + detail)); }
console.log("\n" + (etapes.length - rouges) + "/" + etapes.length + " controles verts");
process.exit(rouges ? 1 : 0);
