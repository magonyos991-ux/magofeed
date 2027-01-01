/* ══ LE PARCOURS DE BASE, DE BOUT EN BOUT, SANS RESEAU ══════════════════════
   POURQUOI CET ESSAI (T-011). Ilias l'a dit le 11/12 : la priorite n°1 est un
   « parcours de base fiable », et il ne veut plus decouvrir les accrocs en
   tapant sur chaque bouton. Une soixantaine d'essais eprouvent chacun UN
   morceau de l'app ; aucun ne jouait le trajet qu'une personne fait vraiment :
     ouvrir l'app (cache vide, puis cache plein) -> chercher une boisson ->
     ouvrir sa fiche -> trouver le magasin VERT le plus proche -> « Y aller »
     (trace du chemin) -> confirmer qu'elle est en rayon -> revenir a la liste.
   Un morceau peut etre vert tout seul et le trajet casse a la jointure.

   RESEAU COUPE, BASE FABRIQUEE. Tout ce qui ne vient pas de notre serveur est
   refuse et compte. Les seules reponses venues « d'ailleurs » sont fabriquees
   ici, et sont dites :
     - les tuiles de la carte : un carre gris uni (sinon la carte affiche,
       a raison, « La carte n'a pas pu se charger » et il n'y a rien a mesurer) ;
     - le calcul de chemin a pied (routing.openstreetmap.de) : une ligne de
       trois points entre la position et le magasin demande ;
     - les magasins : cinq magasins poses dans le cache hors ligne de l'app
       (IndexedDB « stores:last »), exactement la ou l'app les range elle-meme.
   Leaflet vient de node_modules (outils/leaflet-local.mjs) et est pose par
   addScriptTag, comme dans les autres essais de carte : l'app le charge avec
   une empreinte d'integrite (SRI) que la copie npm, minifiee autrement, ne
   respecte pas. Aucun compte n'est cree, aucune ecriture ne part : le SDK
   Firebase (gstatic) est refuse comme le reste.

   CE QUI FAIT ECHOUER L'ESSAI (code 1) : une etape du trajet qui ne mene pas a
   la suivante, une erreur JavaScript, ou une sortie reseau aboutie.
   CE QUI NE LE FAIT PAS ECHOUER : les ACCROCS CONNUS. Le trajet marche, mais
   quelque chose y gene. Chacun est mesure a chaque passage, imprime avec le
   numero de sa tache dans pilotage/BACKLOG.md, et ne devient bloquant que
   quand sa tache le corrige (elle remplace alors « accroc » par « v »). Les
   rendre rouges aujourd'hui rendrait cet essai rouge en permanence, et un
   essai toujours rouge est un essai que plus personne ne lit.

   CODE 2 : rien n'a pu etre mesure (pas de navigateur, pas de Leaflet). */
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join } from "node:path";
import zlib from "node:zlib";
import { RACINE } from "./racine.mjs";
import { lireLeaflet } from "./leaflet-local.mjs";
import { ouvrirNavigateur } from "./navigateur.mjs";
import { mesurerCibles } from "./cibles-doigt.mjs";

const R = RACINE;
const M = { ".html": "text/html", ".css": "text/css", ".js": "text/javascript", ".json": "application/json", ".svg": "image/svg+xml", ".png": "image/png", ".webmanifest": "application/manifest+json" };
const CDN = [
  ["/x/leaflet.js", "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.js", "text/javascript"],
  ["/x/leaflet.css", "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.css", "text/css"],
  ["/x/cluster.js", "https://cdnjs.cloudflare.com/ajax/libs/leaflet.markercluster/1.5.3/leaflet.markercluster.js", "text/javascript"],
  ["/x/cluster.css", "https://cdnjs.cloudflare.com/ajax/libs/leaflet.markercluster/1.5.3/MarkerCluster.Default.min.css", "text/css"]
];
let lf;
try { lf = await lireLeaflet(CDN); }
catch (e) { console.error("  ARRET : " + String(e && e.message).slice(0, 220) + " — cet essai n'a RIEN mesure"); process.exit(2); }

/* Une tuile grise unie de 256 px, fabriquee ici : pas de fichier binaire dans
   le depot pour un carre gris. */
function tuileGrise() {
  const w = 256, h = 256, ligne = w * 3 + 1, brut = Buffer.alloc(ligne * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const o = y * ligne + 1 + x * 3; brut[o] = 0xe8; brut[o + 1] = 0xe6; brut[o + 2] = 0xe1; }
  const T = []; for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; T[n] = c >>> 0; }
  const crc = b => { let c = 0xffffffff; for (const x of b) c = T[(c ^ x) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
  const bloc = (t, d) => { const l = Buffer.alloc(4); l.writeUInt32BE(d.length); const td = Buffer.concat([Buffer.from(t), d]); const c = Buffer.alloc(4); c.writeUInt32BE(crc(td)); return Buffer.concat([l, td, c]); };
  const ih = Buffer.alloc(13); ih.writeUInt32BE(w, 0); ih.writeUInt32BE(h, 4); ih[8] = 8; ih[9] = 2;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), bloc("IHDR", ih), bloc("IDAT", zlib.deflateSync(brut)), bloc("IEND", Buffer.alloc(0))]);
}
const TUILE = tuileGrise();

const srv = createServer(async (q, s) => {
  let u = decodeURIComponent(q.url.split("?")[0]); if (u === "/") u = "/index.html";
  const t = CDN.find(c => c[0] === u);
  if (t) { s.writeHead(200, { "content-type": t[2] }); return s.end(lf[u]); }
  try { const b = await readFile(join(R, u)); s.writeHead(200, { "content-type": M[extname(u)] || "application/octet-stream" }); s.end(b); }
  catch { s.writeHead(404); s.end(""); }
});
await new Promise(r => srv.listen(0, r));
const port = srv.address().port;

let nav;
try { nav = await ouvrirNavigateur({}); }
catch (e) { console.error("ARRET : aucun navigateur utilisable (" + String(e && e.message).slice(0, 90) + ") — cet essai n'a RIEN mesure"); srv.close(); process.exit(2); }

const POS = { latitude: 50.8793, longitude: 4.3511 };
/* serviceWorkers « block » : le service worker garderait l'app d'un passage a
   l'autre et le « cache vide » ne le serait plus. */
const ctx = await nav.newContext({ viewport: { width: 390, height: 844 }, geolocation: POS, permissions: ["geolocation"], locale: "fr-BE", serviceWorkers: "block", hasTouch: true });
const refus = {};
let sortiesFabriquees = 0;
await ctx.route("**/*", r => {
  const u = r.request().url();
  if (u.startsWith(`http://127.0.0.1:${port}/`)) return r.continue();
  if (/^https:\/\/tile\.openstreetmap\.org\//.test(u)) { sortiesFabriquees++; return r.fulfill({ status: 200, contentType: "image/png", body: TUILE }); }
  const m = u.match(/^https:\/\/routing\.openstreetmap\.de\/routed-foot\/route\/v1\/foot\/([-\d.]+),([-\d.]+);([-\d.]+),([-\d.]+)/);
  if (m) {
    sortiesFabriquees++;
    const [a, b, c, d] = m.slice(1).map(Number);
    const coords = [[a, b], [(a + c) / 2 + 0.0004, (b + d) / 2], [c, d]];
    return r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ routes: [{ distance: 430, duration: 340, geometry: { type: "LineString", coordinates: coords } }] }) });
  }
  let h = "?"; try { h = new URL(u).host; } catch (e) { /* adresse illisible : comptee « ? » */ }
  refus[h] = (refus[h] || 0) + 1;
  return r.abort();
});
await ctx.addInitScript(() => { try { ["magoOnboard", "magoob", "magotuto", "magoCoach"].forEach(function (k) { localStorage.setItem(k, "1"); }); } catch (e) { /* stockage bloque */ } });

const pg = await ctx.newPage();
const erreurs = [];
pg.on("pageerror", e => erreurs.push(String(e.message).slice(0, 160)));

const etapes = [], accrocs = [], mesures = [];
const v = (nom, cond, det) => { etapes.push([nom, !!cond, det || ""]); return !!cond; };
const accroc = (tache, nom, present, det) => accrocs.push([tache, nom, !!present, det || ""]);
const mesure = (nom, val) => mesures.push([nom, val]);
const attendre = async (fn, arg, plafond) => { try { await pg.waitForFunction(fn, arg, { timeout: plafond || 8000 }); return true; } catch (e) { return false; } };
const etat = () => pg.evaluate(() => {
  const e = document.querySelector(".screen.on"), h = document.getElementById("explore-map-host");
  return { ecran: e ? e.id.replace(/^s-/, "") : "(aucun)", carte: !!(h && getComputedStyle(h).display !== "none") };
});
/* Cibles qu'un doigt atteint sur moins de 44 px (la taille de doigt
   d'Apple) dans l'ecran affiche. La mesure (zone reellement touchee, et non
   plus la boite de l'element) est dans outils/cibles-doigt.mjs (T-024). */
const petitesCibles = (ou) => pg.evaluate(mesurerCibles, ou);

try {
  /* ─── 1. Cache vide, reseau coupe ─────────────────────────────────────── */
  let t0 = Date.now();
  await pg.goto(`http://127.0.0.1:${port}/index.html`);
  const catalogue = await attendre(() => window.DRINKS && DRINKS.length > 100, null, 40000);
  const tCatalogue = Date.now() - t0;
  v("cache vide : le catalogue arrive", catalogue, tCatalogue + " ms");
  mesure("cache vide : catalogue pret", tCatalogue + " ms");
  await pg.waitForTimeout(7000); // au-dela du repli hors ligne de l'app (6 s)
  const vide = await pg.evaluate(() => {
    const e = document.querySelector(".screen.on");
    return { ecran: e ? e.id : "", texte: e ? e.innerText.length : 0, magasins: (window.STORES || []).length };
  });
  v("cache vide : un ecran rempli s'affiche (pas de page blanche)", vide.ecran === "s-home" && vide.texte > 200, vide.ecran + ", " + vide.texte + " caracteres");
  mesure("cache vide : magasins connus apres 7 s", vide.magasins);

  /* ─── 2. Cache plein : cinq magasins fabriques dans IndexedDB ──────────
     Magasin 1 : le plus pres (110 m) mais personne ne l'a confirmee (orange).
     Magasin 2 : 380 m, confirmee hier par 3 personnes (VERT) : la bonne reponse.
     Magasin 3 : 600 m, vert aussi mais plus loin.
     Magasin 4 : 420 m, signalee absente (rouge).
     Magasin 5 : 1,1 km, a verifier.
     La distance rangee (dist) est celle du dernier passage, comme dans le
     vrai cache : l'app est censee la recalculer depuis la position. */
  const boisson = await pg.evaluate(() => { const d = DRINKS.find(x => x.name === "Rockstar Punched") || DRINKS[50]; return { id: d.id, name: d.name }; });
  await pg.evaluate(async (did) => {
    const now = Date.now(), B = [50.8793, 4.3511];
    const mk = (i, dl, dg, dist, conf, vu) => ({ id: "E" + i, fbId: "E" + i, name: "Magasin " + i, brand: "Carrefour Express", lat: B[0] + dl, lng: B[1] + dg, dist,
      drinks: [did], confirmations: conf ? { [did]: conf } : {}, seenAt: vu ? { [did]: vu } : {} });
    const stores = [mk(1, 0.0009, 0.0005, 110, 0, 0), mk(2, 0.0025, 0.0030, 380, 3, now - 86400000), mk(3, 0.004, 0.004, 600, 2, now - 2 * 86400000),
      mk(4, -0.003, 0.002, 420, -2, now - 86400000), mk(5, 0.008, -0.006, 1100, 0, 0)];
    await new Promise((ok, ko) => {
      const q = indexedDB.open("magofeed", 1);
      q.onupgradeneeded = () => q.result.createObjectStore("kv");
      q.onerror = ko;
      q.onsuccess = () => { const tx = q.result.transaction("kv", "readwrite"); tx.objectStore("kv").put({ ts: now - 3600000, stores }, "stores:last"); tx.oncomplete = ok; tx.onerror = ko; };
    });
  }, boisson.id);
  t0 = Date.now();
  await pg.reload();
  await attendre(() => window.DRINKS && DRINKS.length > 100, null, 40000);
  const premier = await attendre(() => (window.STORES || []).some(s => /^E\d$/.test(String(s.id))), null, 20000);
  const tPremier = Date.now() - t0;
  v("cache plein : les magasins du cache arrivent sans reseau", premier, premier ? tPremier + " ms" : "aucun apres 20 s");
  mesure("cache plein : premier magasin", tPremier + " ms");
  /* T-021 corrige : ex-accroc devenu bloquant. Les magasins gardes etaient
     lus par un minuteur fixe de 6 s (6,3 s mesure le 12/12) ; ils sont lus
     des le demarrage. Detail dans essai-magasins-hors-ligne.mjs. */
  v("cache plein : les magasins du cache arrivent en moins de 2 s (T-021)", premier && tPremier < 2000, tPremier + " ms");
  await pg.evaluate(async (u) => { for (const f of u) { await new Promise((ok, ko) => { const el = document.createElement(f.endsWith(".css") ? "link" : "script"); if (f.endsWith(".css")) { el.rel = "stylesheet"; el.href = f; } else el.src = f; el.onload = ok; el.onerror = ko; document.head.appendChild(el); }); } }, ["/x/leaflet.js", "/x/cluster.js", "/x/leaflet.css", "/x/cluster.css"]);
  const accueil = await petitesCibles(".screen.on");

  /* ─── 3. Recherche : on TAPE le nom, on touche la suggestion ──────────── */
  await pg.evaluate(() => window.navTo("search"));
  await attendre(() => document.getElementById("s-search").classList.contains("on"));
  await pg.click("#q");
  await pg.keyboard.type("Rockstar Punch", { delay: 30 });
  const sug = await attendre((n) => { const r = document.querySelector("#sug .sug-row"); return !!(r && (r.getAttribute("aria-label") || "").indexOf(n) !== -1); }, boisson.name);
  v("recherche : la suggestion propose la boisson tapee", sug, boisson.name);
  /* Le panneau de suggestions ARRIVE : il glisse de 8 px vers le bas pendant
     0,22 s (sugEntre), puis ses lignes en cascade. Mesure en plein glissement,
     il mord 8 px de trop sur la zone de la boite (vu : « arretee par sug »).
     On mesure l'ecran que le doigt rencontre, une fois pose. */
  await pg.waitForTimeout(600);
  const recherche = await petitesCibles("#s-search");
  await pg.click("#sug .sug-row");
  const carte = await attendre(() => { const h = document.getElementById("explore-map-host"); return !!(h && getComputedStyle(h).display !== "none"); });
  v("recherche : toucher la suggestion ouvre la carte de la boisson", carte, JSON.stringify(await etat()));
  const pins = await attendre(() => document.querySelectorAll("#explore-map-host .leaflet-marker-icon").length >= 2, null, 8000);
  v("carte : les magasins qui l'ont sont poses", pins, (await pg.evaluate(() => document.querySelectorAll("#explore-map-host .leaflet-marker-icon").length)) + " pin(s)");

  /* ─── 4. Fiche : le titre de la carte ouvre la fiche ──────────────────── */
  await pg.click("#explore-titlebtn");
  const fiche = await attendre(() => document.getElementById("s-results").classList.contains("on") && getComputedStyle(document.getElementById("explore-map-host")).display === "none");
  v("fiche : le titre de la carte ouvre la fiche", fiche, JSON.stringify(await etat()));
  const reponse = await pg.evaluate(() => { const r = document.getElementById("drink-reponse"); return r ? r.innerText.replace(/\s+/g, " ") : ""; });
  v("fiche : « le plus proche qui l'a » designe le magasin VERT le plus proche (Magasin 2)", /Magasin 2\b/.test(reponse) && !/Magasin [14]\b/.test(reponse), reponse.slice(0, 90));
  const cartes = await pg.evaluate(() => [...document.querySelectorAll("#store-list .store-card .store-name")].map(e => e.textContent));
  v("fiche : la liste montre les cinq magasins", cartes.length === 5, cartes.join(", "));
  /* La vraie distance de Magasin 2 depuis la position : ~349 m. Le cache dit
     380 m (position d'un ancien passage). */
  const distFiche = await pg.evaluate(() => { const m = (document.getElementById("drink-reponse") || {}).innerText.match(/(\d+)\s*m\b/); return m ? Number(m[1]) : null; });
  accroc("T-022", "fiche : distance du cache affichee au lieu de la distance depuis ma position", distFiche != null && Math.abs(distFiche - 349) > 15, "affiche " + distFiche + " m, vrai ~349 m");
  /* { carte: true } : la bande d'information est mesuree comme le reste
     depuis T-044 ; seuls les pins restent a part. */
  const ficheCibles = await petitesCibles({ ou: "#s-results", carte: true });

  /* ─── 5. « Y aller » : le chemin se trace dans la carte de la fiche ───── */
  await pg.click("#drink-reponse button");
  const trace = await attendre(() => {
    const b = document.getElementById("map-box"), n = document.getElementById("nav-dist");
    return !!(b && b.classList.contains("map-fullscreen") && n && /\d+\s*(m|km)/.test(n.textContent) && b.querySelectorAll(".leaflet-overlay-pane path").length >= 2);
  }, null, 10000);
  v("Y aller : la carte passe en plein ecran et le chemin a pied est trace", trace, await pg.evaluate(() => (document.getElementById("nav-dist") || {}).textContent || "pas de banniere"));
  const bandeau = await pg.evaluate(() => [...document.querySelectorAll("#drink-route-banner [role=button]")].map(b => {
    const r = b.getBoundingClientRect(), t = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
    return { nom: b.getAttribute("aria-label"), cache: !(t === b || b.contains(t)), par: t ? (t.id || t.tagName.toLowerCase()) : "" };
  }));
  const caches = bandeau.filter(b => b.cache);
  /* Capture facultative de l'etat « Y aller » (pour comparer avant / apres a
     l'oeil : outils/captures-ecrans.mjs ne joue pas ce moment-la). */
  if (process.env.MAGO_CAPTURE_YALLER) await pg.screenshot({ path: process.env.MAGO_CAPTURE_YALLER });
  /* T-023 corrige : ex-accroc devenu bloquant. Un doigt pose au centre de
     « Annuler » ou de « Google Maps » doit toucher CE bouton, pas l'onglet de
     la barre du bas. Les deux boutons doivent exister (sinon « aucun cache »
     serait vrai pour rien). */
  v("Y aller : « Annuler » et « Google Maps » du bandeau sont touchables (rien par-dessus)", bandeau.length === 2 && caches.length === 0,
    bandeau.length + " bouton(s) ; " + (caches.map(b => b.nom + " sous " + b.par).join(" ; ") || "touchables"));
  /* Le carre de tete du bandeau etait vide (une icone y avait ete retiree) :
     un aplat noir muet. Il doit porter un dessin (svg) ou ne pas exister. */
  const carreVide = await pg.evaluate(() => {
    const b = document.getElementById("drink-route-banner"); if (!b) return "pas de bandeau";
    const vides = [...b.querySelectorAll("div")].filter(d => { const r = d.getBoundingClientRect(); return r.width >= 30 && r.width <= 48 && Math.abs(r.width - r.height) < 2 && !d.children.length && !d.textContent.trim(); });
    return vides.length ? vides.length + " carre(s) vide(s)" : "";
  });
  v("Y aller : le bandeau n'a pas de carre vide", carreVide === "", carreVide || "aucun");
  /* Annuler comme le ferait un doigt QUI ATTEINT le bouton (voir T-023). */
  await pg.evaluate(() => { const b = document.querySelector('#drink-route-banner [aria-label^="Annuler"]'); if (b) b.click(); });
  const annule = await attendre(() => !document.getElementById("drink-route-banner"));
  v("Y aller : Annuler retire le chemin", annule);
  await pg.evaluate(() => { const b = document.getElementById("map-box"); if (b && b.classList.contains("map-fullscreen")) window.toggleDrinkMapFull(); });
  await attendre(() => !document.getElementById("map-box").classList.contains("map-fullscreen"));

  /* ─── 6. Confirmer en rayon depuis la liste de la fiche ───────────────── */
  const avant = await pg.evaluate((did) => { const s = STORES.find(x => x.id === "E2"); return { conf: Number((s.confirmations || {})[did]) || 0, confirms: userStats.confirms }; }, boisson.id);
  const carte2 = pg.locator("#store-list .store-card", { hasText: "Magasin 2" });
  await carte2.locator(".comm-pli").click();
  const oui = carte2.locator(".cfbtn.yes");
  const ouiVisible = await oui.isVisible().catch(() => false);
  v("confirmer : « C'est exact ? » deplie Oui / Non", ouiVisible);
  /* « Oui » n'enregistre rien tout seul : il ouvre « Prix vu ? » et c'est le
     OK de ce champ qui confirme (doConfirm puis confirmWithPrice). On joue
     les deux touches, avec un prix, comme quelqu'un devant le rayon. */
  if (ouiVisible) await oui.click();
  const prix = carte2.locator("#price-input-E2");
  const champPrix = await prix.isVisible().catch(() => false);
  v("confirmer : « Oui » demande le prix vu", champPrix);
  if (champPrix) { await prix.fill("1.30"); await carte2.locator('button[onclick^="confirmWithPrice"]').click(); }
  const confirme = await attendre((a) => userStats.confirms > a.confirms, avant);
  const apres = await pg.evaluate((did) => { const s = STORES.find(x => x.id === "E2"); return { conf: Number((s.confirmations || {})[did]) || 0, confirms: userStats.confirms, toast: (document.getElementById("toast") || {}).textContent || "" }; }, boisson.id);
  /* T-025 corrige : ex-accroc devenu bloquant. Ouverte sans reseau, l'app n'a
     pas le module Firebase ; la confirmation doit etre gardee sur le telephone,
     et l'ecran dire qu'elle partira plus tard. L'envoi lui-meme est eprouve
     par outils/essai-envoi-hors-ligne.mjs. */
  const gardes = await pg.evaluate(() => JSON.parse(localStorage.getItem("magoEnvois") || "[]").map(e => e.k + ":" + e.sid));
  v("confirmer sans reseau : garde sur le telephone, et l'app le dit", ["conf:E2", "prix:E2", "rep:E2"].every(x => gardes.includes(x)) && /envoyé plus tard/.test(apres.toast), gardes.join(", ") + " « " + apres.toast + " »");
  v("confirmer : OK enregistre la confirmation et le prix", confirme && apres.conf === avant.conf + 1 && /1[.,]30/.test(apres.toast), "confirmations " + avant.conf + " -> " + apres.conf + ", mes confirmations " + avant.confirms + " -> " + apres.confirms + (apres.toast ? ", « " + apres.toast.trim().slice(0, 50) + " »" : ""));

  /* ─── 7. Retour a la liste de recherche ───────────────────────────────── */
  await pg.click("#s-results .res-back");
  const retour = await attendre(() => document.getElementById("s-search").classList.contains("on"));
  const liste = await pg.evaluate(() => ({ q: document.getElementById("q").value, txt: document.getElementById("search-list").innerText }));
  v("retour : UN retour ramene a la recherche", retour, JSON.stringify(await etat()));
  v("retour : la recherche tapee et sa liste sont toujours la", liste.q === "Rockstar Punch" && liste.txt.indexOf("Rockstar Punched") !== -1, "q = « " + liste.q + " »");

  /* ─── 8. Bilan transversal ────────────────────────────────────────────── */
  v("aucune erreur JavaScript sur tout le trajet", erreurs.length === 0, erreurs.slice(0, 3).join(" | "));
  const tot = accueil.n + recherche.n + ficheCibles.n;
  mesure("cibles < 44 px (accueil / recherche / fiche)", accueil.n + " / " + recherche.n + " / " + ficheCibles.n + " sur " + (accueil.mesurees + recherche.mesurees + ficheCibles.mesurees) + " mesurees");
  /* T-024 corrige : ex-accroc devenu bloquant. Chaque cible des trois ecrans
     du trajet doit offrir 44 px au doigt dans les deux sens, sans etre
     recouverte. La carte (pins, bande) est comptee a part : voir T-044. */
  v("cibles : toutes atteignables sur 44 px au moins (accueil, recherche, fiche) (T-024)", tot === 0,
    [].concat(accueil.tous, recherche.tous, ficheCibles.tous, accueil.couvertes, recherche.couvertes, ficheCibles.couvertes).slice(0, 8).join(" ; ") || "aucune sous 44 px");
  mesure("pins poses sur la carte (hors exigence, decision T-044)", [].concat(accueil.carte, recherche.carte, ficheCibles.carte).join(" ; ") || "aucune");
  if (process.env.MAGO_CIBLES_DETAIL) console.log(JSON.stringify({ accueil: accueil.noms, recherche: recherche.noms, fiche: ficheCibles.noms }));
  mesure("sorties reseau refusees", Object.entries(refus).map(([h, n]) => h + " ×" + n).join(", ") || "aucune");
  mesure("reponses fabriquees (tuiles, chemin)", sortiesFabriquees);
} catch (e) {
  v("le trajet s'est joue jusqu'au bout", false, String(e && e.message).split("\n")[0].slice(0, 200));
} finally {
  await nav.close().catch(() => {});
  srv.close();
}

console.log("\nPARCOURS DE BASE — reseau coupe, base fabriquee\n");
for (const [n, ok, d] of etapes) console.log((ok ? "  ok     " : "  ECHEC  ") + n + (d ? "  [" + d + "]" : ""));
console.log("\nMesures");
for (const [n, val] of mesures) console.log("  " + n + " : " + val);
console.log("\nAccrocs connus (ne font pas echouer l'essai ; chacun a sa tache)");
for (const [t, n, present, d] of accrocs) console.log("  " + (present ? "ACCROC " : "corrige") + " " + t + " " + n + (d ? "  [" + d + "]" : ""));
const rates = etapes.filter(e => !e[1]).length;
console.log("\n" + (rates ? rates + " ECHEC(S) sur " + etapes.length : "TOUT VERT : " + etapes.length + "/" + etapes.length) + " — " + accrocs.filter(a => a[2]).length + " accroc(s) connu(s)");
process.exit(rates ? 1 : 0);
