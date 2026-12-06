#!/usr/bin/env node
/* ══ LE DEMARRAGE CHARGE LES MAGASINS PAR LE CHEMIN LEGER — ET LE PROUVE ═════
   Ce que cet essai joue : le VRAI index.html dans un VRAI Chromium, avec le
   VRAI SDK Firebase 10.12.2, face a une fausse base Firestore qui parle le
   format REST du vrai serveur (runQuery avec select et curseur, batchGet).
   Quatre choses sont verifiees, dans cet ordre :

     1. QUE CA PASSE PAR LE CHEMIN LEGER. Au demarrage, l'app interroge la zone
        en REST avec une liste de champs, et n'ouvre AUCUN canal du SDK pour les
        magasins. Sur l'ancien code, la requete REST n'existe pas : l'essai
        echoue (prouve dans les deux sens, comme le veut CLAUDE.md).
     2. QUE CE QUE L'APP GARDE EST CE QU'ELLE GARDAIT. Pour chaque magasin, les
        champs du cache local (compactStore) sont ceux de la base ; `drinks`
        d'un magasin « o » vaut ce que _stripAutoDrinks aurait conserve ; un
        magasin de la communaute garde ses boissons exactes, y compris un ancien
        signalement sans confirmation. Un seul ecart est ASSUME et compte : une
        confirmation sans rattachement (voir « limite connue » ci-dessous).
     3. LE GAIN. Octets recus, temps jusqu'au premier magasin, tas JavaScript.
     4. LE FILET. Reseau en erreur, zone vide, trop de magasins hors
        OpenStreetMap, batchGet en erreur, interrupteur local : dans chaque
        cas l'app retombe sur le chemin du SDK, celui d'avant.

   CE QUE CET ESSAI NE PEUT PAS FAIRE, ET LE DIT. Le SDK ne parle pas a une
   fausse base : son canal (WebChannel) n'est pas rejouable ici. L'« avant » des
   chiffres est donc le MEME contenu en documents entiers (la requete sans
   select), charge dans la page et garde en memoire comme l'ancien chemin le
   gardait. Il ne compte pas le travail propre au SDK (decodage protobuf,
   allers-retours du long polling) : le gain reel est donc, selon toute
   vraisemblance, plus grand que celui-ci, mais seul l'iPhone le dira.

   MAGO_COURT=1 ne joue que les scenes 1 et 2 (voir plus bas).

   LE RESEAU EST SIMULE (MAGO_MBIT, 20 Mbit/s par defaut, 60 ms de latence) :
   les secondes sont celles d'une 4G moyenne, pas celles de ce conteneur.

   LE SDK. gstatic est injoignable depuis certains conteneurs. Ordre : MAGO_SDK_DIR
   (un dossier de modules firebase-*.js deja assembles), sinon assemblage a la
   volee avec esbuild (MAGO_ESBUILD ou « esbuild ») depuis le paquet npm
   firebase@10.12.2 de functions-a-deployer/tests-regles, sinon le vrai gstatic.
   Sans SDK utilisable : sortie 2, « n'a RIEN mesure » — jamais un faux vert.

   LIMITE CONNUE. Si une base porte une confirmation > 0 pour une boisson qui
   n'est PAS dans `drinks` du magasin, l'ancien chemin ne la montrait pas (la
   boisson n'etait pas rattachee) et le chemin leger la montre (on reconstruit
   `drinks` depuis `confirmations`). Les ecritures de l'app rattachent et
   confirment ensemble ; l'essai en fabrique trois, les compte, et exige que ce
   soient les SEULS ecarts. */
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { existsSync, mkdtempSync, readdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { extname, join, basename } from "node:path";
import { RACINE } from "./racine.mjs";
import { ouvrirNavigateur } from "./navigateur.mjs";

const R = RACINE;
const MBIT = Number(process.env.MAGO_MBIT) || 20;
const LATENCE_MS = 60;
const PROJET = "magofeed-7f621";
const RACINE_DOC = "projects/" + PROJET + "/databases/(default)/documents/stores/";
const CENTRE = { lat: 50.8503, lng: 4.3517 };
const M = { ".html": "text/html", ".css": "text/css", ".js": "text/javascript", ".json": "application/json", ".svg": "image/svg+xml", ".png": "image/png" };

/* ── Les epreuves ─────────────────────────────────────────────────────────── */
const etapes = [];
function verifier(nom, cond, detail) { etapes.push([nom, !!cond, detail || ""]); }
const mo = (o) => (o / 1048576).toFixed(1) + " Mo";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/* ── Une base fabriquee, deterministe ─────────────────────────────────────── */
function prng(graine) {
  let a = graine >>> 0;
  return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const V = {
  i: (n) => ({ integerValue: String(n) }), d: (x) => ({ doubleValue: x }), s: (t) => ({ stringValue: t }),
  b: (x) => ({ booleanValue: x }), a: (l) => ({ arrayValue: { values: l } }), m: (o) => ({ mapValue: { fields: o } })
};
function haversineKm(la1, lo1, la2, lo2) {
  const r = Math.PI / 180, dLa = (la2 - la1) * r, dLo = (lo2 - lo1) * r;
  const a = Math.sin(dLa / 2) ** 2 + Math.cos(la1 * r) * Math.cos(la2 * r) * Math.sin(dLo / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(a));
}
/* nOsm magasins « o » dont 5 % sont dans la bande de latitude mais HORS du
   cercle de 10 km (le filtre doit les ecarter) ; nCom magasins de la communaute
   (identifiant sans « o ») ; trois « orphelins » (confirmation sans
   rattachement, voir LIMITE CONNUE). Rend { docs, verite }. */
function fabriquerBase(nOsm, nCom) {
  const rnd = prng(20261205);
  const docs = [], verite = {};
  const draw = () => {
    const x = rnd();
    if (x < 0.60) return Math.floor(rnd() * 20);
    if (x < 0.90) return 20 + Math.floor(rnd() * 130);
    if (x < 0.98) return 150 + Math.floor(rnd() * 250);
    return 400 + Math.floor(rnd() * 770);
  };
  const ids = (n) => { const s = new Set(); while (s.size < n) s.add(1 + Math.floor(rnd() * 4450)); return [...s]; };
  const pos = (horsCercle) => {
    if (horsCercle) return { lat: CENTRE.lat + (rnd() - 0.5) * 0.12, lng: CENTRE.lng + (rnd() < 0.5 ? -1 : 1) * (0.16 + rnd() * 0.05) };
    const r = 9.8 * Math.sqrt(rnd()), th = rnd() * 2 * Math.PI;
    return { lat: CENTRE.lat + (r * Math.sin(th)) / 111, lng: CENTRE.lng + (r * Math.cos(th)) / (111 * Math.cos(CENTRE.lat * Math.PI / 180)) };
  };
  const total = nOsm + nCom;
  for (let k = 0; k < total; k++) {
    const osm = k < nOsm, id = osm ? "o" + (100000 + k) : "m" + (7000 + k);
    const horsCercle = osm && rnd() < 0.05;
    const p = pos(horsCercle);
    const drinks = ids(osm ? draw() : Math.floor(rnd() * 8));
    const f = { name: V.s("Magasin " + id), lat: V.d(p.lat), lng: V.d(p.lng), type: V.s(osm ? "épicerie" : "night shop"), emoji: V.s("🛒") };
    const v = { id, osm, horsCercle, drinks: drinks.slice(), conf: {}, verifies: [] };
    if (rnd() < 0.3) { f.brand = V.s("Enseigne" + (k % 40)); v.brand = "Enseigne" + (k % 40); }
    if (osm) { f.osmId = V.s(String(100000 + k)); f.osmImport = V.b(true); f.geohash = V.s("u15" + k.toString(32)); }
    if (rnd() < 0.05) { f.certified = V.b(true); f.owner = V.s("uid" + k); f.certifiedAt = V.s("2026-11-01T10:00:00Z"); v.certified = true; }
    if (!osm) { f.community = V.b(true); f.address = V.s(k + " rue de l'Essai"); f.phone = V.s("+3221234" + k); v.address = k + " rue de l'Essai"; v.community = true; }
    f.drinks = V.a(drinks.map(V.i));
    /* Confirmations : 3 % des magasins, des boissons deja rattachees. */
    if (drinks.length && rnd() < 0.03) {
      const n = 1 + Math.floor(rnd() * 3), conf = {}, seen = {}, by = {}, at = {};
      for (let j = 0; j < n && j < drinks.length; j++) {
        const did = drinks[j]; const c = 1 + Math.floor(rnd() * 5);
        conf[did] = V.i(c); seen[did] = V.i(1760000000000); by[did] = V.s("Explo" + j); at[did] = V.i(1760000000000);
        v.conf[did] = c;
      }
      f.confirmations = V.m(conf); f.seenAt = V.m(seen); f.confirmedBy = V.m(by); f.confirmedAt = V.m(at);
    }
    /* Rayon verifie par catalogue d'enseigne : 6 % des magasins. */
    if (drinks.length > 12 && rnd() < 0.06) {
      const vd = drinks.slice(0, Math.min(drinks.length, 20 + Math.floor(rnd() * 160)));
      f.drinksVerified = V.a(vd.map(V.i)); f.verifiedSource = V.s("photos rayon (07/2026)");
      v.verifies = vd.slice(); v.verifiedSource = "photos rayon (07/2026)";
    }
    docs.push({ id, name: RACINE_DOC + id, lat: p.lat, f, v });
    verite[id] = v;
  }
  /* Un ancien signalement de la communaute : une boisson rattachee SANS
     confirmation. Il s'affichait sur l'ancien chemin, il doit s'afficher ici. */
  const premiereCom = docs.find((d) => !d.v.osm);
  if (premiereCom) { premiereCom.v.legacy = 4321; premiereCom.v.drinks.push(4321); premiereCom.f.drinks = V.a(premiereCom.v.drinks.map(V.i)); }
  /* Trois orphelins : confirmation > 0 pour une boisson absente de drinks. */
  verite.orphelins = [];
  docs.filter((d) => d.v.osm && !d.horsCercle && !d.v.horsCercle).slice(0, 3).forEach((d, j) => {
    const did = 4400 + j;
    d.v.drinks = d.v.drinks.filter((x) => x !== did); d.f.drinks = V.a(d.v.drinks.map(V.i));
    const conf = d.f.confirmations ? d.f.confirmations.mapValue.fields : {};
    conf[did] = V.i(2); d.f.confirmations = V.m(conf); d.v.conf[did] = 2; d.v.orphelin = did;
    verite.orphelins.push(d.id);
  });
  docs.sort((a, b) => (a.lat - b.lat) || (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
  return { docs, verite };
}
const choisir = (f, champs) => { if (!champs) return f; const o = {}; champs.forEach((c) => { if (f[c] !== undefined) o[c] = f[c]; }); return o; };

/* ── La fausse base : runQuery et batchGet, au format du vrai ──────────────── */
/* QUELLE SCENE PARLE ? Une trace qui ne le dit pas est illisible des que six
   scenes tournent a la suite : on ne sait pas si la requete qui manque manque
   a 4b ou a 4f. cas() pose ce nom avant d'ouvrir. */
let CAS_EN_COURS = "?";
function creerFausseBase(base, mode) {
  const stats = { runQuery: 0, runQuerySansSelect: 0, batchGet: 0, octets: 0, octetsSansSelect: 0, listen: 0, listenMagasins: 0 };
  async function emettre(route, corps, sansSelect) {
    const texte = JSON.stringify(corps), n = Buffer.byteLength(texte);
    stats.octets += n; if (sansSelect) stats.octetsSansSelect += n;
    await sleep(LATENCE_MS + (n * 8) / (MBIT * 1000));
    await route.fulfill({ status: 200, contentType: "application/json", headers: { "access-control-allow-origin": "*" }, body: texte });
  }
  async function traiter(route) {
    const rq = route.request(), url = rq.url();
    if (rq.method() === "OPTIONS") return route.fulfill({ status: 204, headers: { "access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-allow-methods": "*" } });
    if (/\/Listen\/channel|\/Write\/channel/.test(url)) {
      /* D'autres ecouteurs de l'app (compte, annonces...) ouvrent des canaux qui
         n'ont rien a voir avec les magasins : on ne compte pour les magasins que
         ceux dont la requete vise la collection « stores ». */
      let corps = ""; try { corps = decodeURIComponent(rq.postData() || ""); } catch (e) { corps = rq.postData() || ""; }
      stats.listen++;
      if (/"from":\[\{"collectionId":"stores"\}\]/.test(corps)) stats.listenMagasins++;
      /* ══ 4b ETAIT ROUGE UNE FOIS SUR TROIS, ET LA CAUSE ECRITE ICI ETAIT
         FAUSSE. CORRIGE LE 06/12/2026, PAR LA MESURE. ═════════════════════════
         CE QUE CE COMMENTAIRE DISAIT, et qui est dementi : « le SDK ouvre son
         canal en DEUX temps : une poignee de main, puis la vraie requete
         d'ecoute », et la coupure tuait la poignee de main.
         CE QUE J'AI MESURE, en elargissant la trace ci-dessous pour qu'elle
         montre le « from » au lieu des 260 premiers caracteres d'un en-tete
         (l'ancienne trace coupait AVANT la seule partie qui compte) : sur 32
         requetes de canal, AUCUNE n'est une poignee de main nue. Toutes portent
         deja un addTarget, et elles se repartissent en trois familles :
             "from":[{"collectionId":"stores"}]        <- celle que l'on compte
             "from":[{"collectionId":"discoveries"}]
             (aucun from)                              <- ecoute de documents nommes
         Le motif du compteur est donc JUSTE : il a reconnu « stores » 7 fois
         sur 30 requetes dans un passage complet.
         LA VRAIE CAUSE, lue dans trois passages de 4b etiquetes par scene :
             passage 1 : discoveries, documents, STORES      -> vert, 1,3 s
             passage 2 : discoveries, documents, STORES      -> vert, 0,8 s
             passage 3 : discoveries, documents, documents,
                         documents, et jamais stores         -> rouge, 90 s
         Toutes les requetes etant COUPEES, le SDK reessayait avec un delai qui
         double, et l'ordre dans lequel ses cibles montent dans une requete
         depend du minutage. La cible « stores » pouvait donc rester derriere
         des ecoutes de documents qui se reessayaient, au-dela des 90 s de
         patience. Ce n'etait pas une poignee de main perdue : c'etait une file
         d'attente servie dans un ordre que la coupure rendait aleatoire.
         LE CORRECTIF, ET POURQUOI IL NE COUTE AUCUNE MESURE. On REPOND, 200
         avec un corps vide, au lieu de couper. Le SDK considere la requete
         traitee et envoie la suivante sans attendre son delai de reprise.
         Rien ne sort du conteneur : la reponse est fabriquee ici, comme avant.
         Un corps vide ne porte aucun document, donc aucun faux magasin
         n'apparait — 4e rend toujours « premier lot : 783 », inchange.
         MESURE APRES, ET LA PREMIERE VERSION DE CE COMMENTAIRE DISAIT TROP
         FORT. J'avais ecrit « SIX passages sur six verts, et il entre dans
         pages.yml ». C'etait vrai de ces six passages-la, et faux comme
         conclusion : remesure le MEME JOUR apres un redemarrage du conteneur,
         4b rend 1 rouge sur 3 avec le SDK local. L'essai a donc ete RETIRE de
         pages.yml, et la raison est ecrite sur place dans ce fichier.
         CE QUI RESTE VRAI, ET QUI EST ACQUIS : la cause trouvee etait reelle,
         et repondre au canal aide pour de bon — quand 4b passe, l'attente est
         de 0,8 a 1,3 s, la ou c'etait « une seconde ou jamais ». Mais ce
         n'etait pas la SEULE cause. Ce qui reste a trouver est ce qui, une
         fois sur trois, empeche encore la cible « stores » de monter dans une
         requete en 90 s — et la trace etiquetee par scene, juste en dessous,
         est l'outil pour le voir : dans le passage rouge mesure, le SDK
         n'envoyait que des ecoutes de documents nommes.
         NE PAS REBRANCHER CET ESSAI DANS pages.yml avant de l'avoir vu vert
         dix fois de suite. Un essai rouge une fois sur trois dans le gate
         oblige Ilias a declencher un nouveau deploiement a la main, puisqu'un
         deploiement Pages en echec ne doit jamais etre relance. */
      /* LA TRACE MONTRE CE QUE LE COMPTEUR CHERCHE, pas les 260 premiers
         caracteres d'un en-tete. Mesure du 06/12/2026 : l'ancienne trace
         coupait AVANT le « from », c'est-a-dire exactement la seule partie
         qui decide si la requete vise « stores ». */
      if (process.env.MAGO_DEBUG) {
        const froms = corps.match(/"from":\[[^\]]*\]/g) || [];
        console.log("[canal SDK] " + CAS_EN_COURS.slice(0, 3) + " "
          + (/"from":\[\{"collectionId":"stores"\}\]/.test(corps) ? "COMPTE  " : "ignore  ")
          + (froms.length ? froms.join(" ") : "(aucun from — ecoute de documents nommes)"));
      }
      /* ON REPOND 200 VIDE AU LIEU DE COUPER — essai du 06/12/2026. */
      return route.fulfill({ status: 200, contentType: "text/plain",
        headers: { "access-control-allow-origin": "*" }, body: "" });
    }
    if (/:runQuery$/.test(url.split("?")[0])) {
      stats.runQuery++;
      if (mode.erreur500) return route.fulfill({ status: 500, contentType: "application/json", headers: { "access-control-allow-origin": "*" }, body: '{"error":{"message":"panne simulee","status":"INTERNAL"}}' });
      if (mode.vide) return emettre(route, [{ readTime: "2026-12-05T15:00:00Z" }], false);
      const sq = rq.postDataJSON().structuredQuery;
      let latMin = -1e9, latMax = 1e9;
      ((sq.where && sq.where.compositeFilter && sq.where.compositeFilter.filters) || []).forEach((x) => {
        const ff = x.fieldFilter, val = ff.value.doubleValue;
        if (ff.op === "GREATER_THAN_OR_EQUAL") latMin = val; else if (ff.op === "LESS_THAN_OR_EQUAL") latMax = val;
      });
      let liste = base.docs.filter((d) => d.lat >= latMin && d.lat <= latMax);
      if (sq.startAt) {
        const lat = sq.startAt.values[0].doubleValue, nom = sq.startAt.values[1].referenceValue;
        liste = liste.filter((d) => d.lat > lat || (d.lat === lat && d.name > nom));
      }
      liste = liste.slice(0, sq.limit || 1000);
      const champs = sq.select && sq.select.fields ? sq.select.fields.map((x) => x.fieldPath) : null;
      const sansSelect = !champs; if (sansSelect) stats.runQuerySansSelect++;
      const corps = liste.map((d) => ({ document: { name: d.name, fields: mode.ignorerSelect ? d.f : choisir(d.f, champs), createTime: "2026-09-01T00:00:00Z", updateTime: "2026-11-01T00:00:00Z" }, readTime: "2026-12-05T15:00:00Z" }));
      if (!corps.length) corps.push({ readTime: "2026-12-05T15:00:00Z" });
      return emettre(route, corps, sansSelect);
    }
    if (/:batchGet$/.test(url.split("?")[0])) {
      stats.batchGet++;
      if (mode.batchErreur) return route.fulfill({ status: 500, contentType: "application/json", headers: { "access-control-allow-origin": "*" }, body: '{"error":{"message":"batchGet en panne","status":"INTERNAL"}}' });
      const q = rq.postDataJSON(), champs = q.mask && q.mask.fieldPaths;
      const parNom = {}; base.docs.forEach((d) => { parNom[d.name] = d; });
      const corps = q.documents.map((nom) => parNom[nom]
        ? { found: { name: nom, fields: choisir(parNom[nom].f, champs), createTime: "2026-09-01T00:00:00Z", updateTime: "2026-11-01T00:00:00Z" }, readTime: "2026-12-05T15:00:00Z" }
        : { missing: nom, readTime: "2026-12-05T15:00:00Z" });
      return emettre(route, corps, false);
    }
    return route.abort();
  }
  return { traiter, stats };
}

/* ── Le SDK, sans gstatic ─────────────────────────────────────────────────── */
async function preparerSdk() {
  if (process.env.MAGO_SDK_DIR && existsSync(process.env.MAGO_SDK_DIR)) return process.env.MAGO_SDK_DIR;
  const paquets = join(R, "functions-a-deployer", "tests-regles", "node_modules");
  if (!existsSync(join(paquets, "firebase", "package.json"))) return null;
  let esbuild = null;
  for (const c of [process.env.MAGO_ESBUILD, "esbuild", "/tmp/outillage/node_modules/esbuild/lib/main.js"]) {
    if (!c) continue;
    try { esbuild = await import(c); break; } catch (e) { /* suivant */ }
  }
  if (!esbuild) return null;
  const src = mkdtempSync(join(tmpdir(), "sdk-src-")), out = mkdtempSync(join(tmpdir(), "sdk-out-"));
  const { writeFileSync } = await import("node:fs");
  const noms = ["app", "firestore", "auth", "messaging", "functions"];
  noms.forEach((n) => writeFileSync(join(src, "firebase-" + n + ".js"), 'export * from "firebase/' + n + '";\n'));
  await esbuild.build({ entryPoints: noms.map((n) => join(src, "firebase-" + n + ".js")), bundle: true, splitting: true, format: "esm", outdir: out, minify: true, nodePaths: [paquets], platform: "browser", conditions: ["browser", "import"], logLevel: "error" });
  return out;
}

/* ── Le serveur du depot ──────────────────────────────────────────────────── */
const srv = createServer(async (q, s) => {
  let u = decodeURIComponent(q.url.split("?")[0]); if (u === "/") u = "/index.html";
  try { const b = await readFile(join(R, u)); s.writeHead(200, { "content-type": M[extname(u)] || "application/octet-stream" }); s.end(b); }
  catch { s.writeHead(404); s.end(""); }
});
await new Promise((r) => srv.listen(0, r));
const ORIGINE = "http://127.0.0.1:" + srv.address().port;

let nav;
try { nav = await ouvrirNavigateur({}); }
catch (e) { console.error("ARRET : aucun navigateur utilisable (" + String(e && e.message).slice(0, 90) + ") — cet essai n'a RIEN mesure"); srv.close(); process.exit(2); }
let sdkDir = null;
try { sdkDir = await preparerSdk(); } catch (e) { console.warn("SDK local indisponible :", String(e && e.message).slice(0, 120)); }
/* ══ SANS SDK LOCAL, CET ESSAI NE MESURE PAS CE QU'IL CROIT ════════════════
   TROUVE LE 06/12/2026, APRES UN REDEMARRAGE DU CONTENEUR. preparerSdk rend
   null — sans rien afficher — des que esbuild manque ou que le paquet firebase
   n'est pas installe. La doublure de gstatic fait alors « r.continue() », donc
   le SDK est TELECHARGE POUR DE VRAI depuis www.gstatic.com. L'essai mesure
   alors le reseau, pas l'app, et il ne le dit pas.
   CE QUE CA A COUTE, exactement : apres le redemarrage, /tmp/outillage avait
   disparu avec esbuild, et l'epreuve 4b est passee a 3 ROUGES SUR 3. J'ai cru
   a une regression de l'app. Avec esbuild remis, 1 rouge sur 3. L'ecart entre
   les deux n'avait rien a voir avec l'app.
   ON S'ARRETE DONC EN CODE 2 — « je n'ai pas pu mesurer » — au lieu de rendre
   un vert ou un rouge qui ne veut rien dire. Remede nomme a voix haute.
   NOTE POUR LA CI : esbuild n'y est pas installe, donc cet essai s'y
   arreterait en code 2. C'est l'une des deux raisons pour lesquelles il a ete
   RETIRE de pages.yml le meme jour (l'autre est 4b). Pour le rebrancher, il
   faudra une etape « npm install esbuild » avant lui. */
if (!sdkDir) {
  console.log("\n  ARRET : pas de SDK Firebase local, donc cet essai telechargerait le vrai"
    + " SDK depuis gstatic et mesurerait le reseau au lieu de l'app.\n"
    + "  Remede : npm install dans functions-a-deployer/tests-regles, puis esbuild"
    + " joignable — par MAGO_ESBUILD, par « npm install esbuild », ou dans"
    + " /tmp/outillage/node_modules. On peut aussi pointer MAGO_SDK_DIR sur un"
    + " dossier deja construit.\n");
  try { await nav.close(); } catch (e) {}
  srv.close(); process.exit(2);
}

/* Ouvre l'app contre une fausse base. options : { coupe: interrupteur local } */
async function ouvrir(base, mode, options) {
  options = options || {};
  const ctx = await nav.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: "block" });
  const pg = await ctx.newPage();
  const fausse = creerFausseBase(base, mode);
  const avertissements = [], erreursPage = [];
  pg.on("console", (m) => { if (m.type() === "warning" || m.type() === "error") avertissements.push(m.text()); });
  pg.on("pageerror", (e) => erreursPage.push(String(e && e.message)));
  /* Coupure universelle, POSEE EN PREMIER : Playwright donne la priorite a la
     derniere route enregistree, donc les doublures ci-dessous (Firestore, SDK)
     passent avant elle. Tout le reste du monde est refuse : l'essai ne cree
     aucun compte et n'ecrit jamais dans la base de production. */
  await pg.route("**/*", (r) => (r.request().url().startsWith(ORIGINE + "/") ? r.continue() : r.abort()));
  await pg.route(/firestore\.googleapis\.com/, fausse.traiter);
  await pg.route(/www\.gstatic\.com\/firebasejs\/10\.12\.2\//, async (r) => {
    if (!sdkDir) return r.continue();
    const f = join(sdkDir, basename(new URL(r.request().url()).pathname));
    if (!existsSync(f)) return r.abort();
    return r.fulfill({ status: 200, contentType: "text/javascript", headers: { "access-control-allow-origin": "*" }, body: await readFile(f) });
  });
  await pg.addInitScript((arg) => {
    ["magoOnboard","magoob","magotuto","magoCoach"].forEach(function(k){localStorage.setItem(k,"1");});
    localStorage.setItem("magoLastPos", JSON.stringify({ lat: arg.lat, lng: arg.lng, ts: Date.now(), acc: 20 }));
    if (arg.coupe) localStorage.setItem("magoDemarrageSdk", "1");
    window.addEventListener("fbStoresLoaded", (e) => { if (window.__t1 === undefined) { window.__t1 = performance.now(); window.__n1 = (e.detail || []).length; } });
  }, { lat: CENTRE.lat, lng: CENTRE.lng, coupe: !!options.coupe });
  const cdp = await ctx.newCDPSession(pg);
  await cdp.send("Performance.enable");
  await pg.goto(ORIGINE + "/index.html", { waitUntil: "domcontentloaded" });
  return { ctx, pg, cdp, fausse, avertissements, erreursPage };
}
async function attendre(pg, expr, ms) { try { await pg.waitForFunction(expr, null, { timeout: ms }); return true; } catch (e) { return false; } }
async function tas(h) {
  await h.cdp.send("HeapProfiler.collectGarbage"); await sleep(300); await h.cdp.send("HeapProfiler.collectGarbage");
  const { metrics } = await h.cdp.send("Performance.getMetrics");
  return metrics.find((x) => x.name === "JSHeapUsedSize").value;
}

/* ═══ Scene 0 : le SDK s'est-il charge ? Sinon on n'a RIEN mesure. ═══════════ */
const GRANDE = fabriquerBase(4745, 120);
const attendus = GRANDE.docs.filter((d) => !d.v.horsCercle && haversineKm(CENTRE.lat, CENTRE.lng, d.lat, Number(d.f.lng.doubleValue)) <= 10);
let hNouveau = await ouvrir(GRANDE, {});
const sdkOk = await attendre(hNouveau.pg, () => typeof window.fbLoadNearbyStores === "function", 30000);
if (!sdkOk) {
  console.error("ARRET : le module Firebase n'a pas demarre (SDK introuvable : ni MAGO_SDK_DIR, ni esbuild + firebase@10.12.2, ni gstatic) — cet essai n'a RIEN mesure");
  await nav.close(); srv.close(); process.exit(2);
}

/* ═══ Scene 1 : le chemin leger, sur une zone grande comme Paris ═════════════ */
const okChargement = await attendre(hNouveau.pg, () => window._fbReady === true, 120000);
const nouveau = await hNouveau.pg.evaluate(() => ({
  chemin: window._fbDernierChargement || null, t1: window.__t1, n1: window.__n1,
  charges: (window._fbStoresLoaded || []).map((s) => ({
    fbId: s.fbId, id: s.id, name: s.name, brand: s.brand || "", type: s.type || "", certified: s.certified === true, owner: s.owner || null,
    address: s.address || "", phone: s.phone || "", community: s.community === true,
    drinks: s.drinks || [], drinksVerified: s.drinksVerified || [], conf: s.confirmations || {}, verifiedSource: s.verifiedSource || null,
    pins: s._pins === true, dist: s.dist
  }))
}));
verifier("1a. le chargement du demarrage a abouti", okChargement && nouveau.n1 > 0, "premier lot : " + nouveau.n1 + " magasins");
verifier("1b. c'est le chemin LEGER qui a repondu", nouveau.chemin && nouveau.chemin.chemin === "leger", JSON.stringify(nouveau.chemin));
verifier("1c. une requete de zone en REST avec liste de champs, et AUCUN document entier", hNouveau.fausse.stats.runQuery > 0 && hNouveau.fausse.stats.runQuerySansSelect === 0, "runQuery=" + hNouveau.fausse.stats.runQuery + " sans select=" + hNouveau.fausse.stats.runQuerySansSelect);
verifier("1d. aucun canal du SDK ouvert pour les magasins au demarrage", hNouveau.fausse.stats.listenMagasins === 0, "canaux pour les magasins=" + hNouveau.fausse.stats.listenMagasins + " (autres ecouteurs de l'app : " + (hNouveau.fausse.stats.listen - hNouveau.fausse.stats.listenMagasins) + ")");
verifier("1e. exactement les magasins du cercle de 10 km (le filtre ecarte les autres)", nouveau.charges.length === attendus.length, nouveau.charges.length + " charges / " + attendus.length + " attendus");
verifier("1f. aucun magasin n'est marque _pins : leur assortiment est connu", nouveau.charges.every((s) => !s.pins), "");

/* ═══ Scene 2 : ce que l'app garde est ce qu'elle gardait ═══════════════════ */
const parId = {}; nouveau.charges.forEach((s) => { parId[s.fbId] = s; });
const egal = (a, b) => JSON.stringify(a) === JSON.stringify(b);
let ecartsChamps = [], ecartsDrinks = [], ecartsVerif = [], ecartsConf = [], ecartsOrphelins = [];
attendus.forEach((d) => {
  const s = parId[d.id], v = d.v;
  if (!s) { ecartsChamps.push(d.id + " absent"); return; }
  const champs = { name: "Magasin " + d.id, brand: v.brand || "", certified: v.certified === true, address: v.address || "", community: v.community === true, verifiedSource: v.verifiedSource || null };
  Object.keys(champs).forEach((k) => { if (!egal(s[k], champs[k])) ecartsChamps.push(d.id + "." + k); });
  /* Ce que _stripAutoDrinks aurait garde d'un magasin « o » : drinks ∩ conf>0.
     Pour les autres : drinks entiers. */
  const attenduDrinks = v.osm ? v.drinks.filter((x) => (v.conf[x] || 0) > 0) : v.drinks;
  const aDrinks = s.drinks.map(Number).sort((a, b) => a - b), eDrinks = attenduDrinks.slice().sort((a, b) => a - b);
  if (v.orphelin) { ecartsOrphelins.push(d.id); return; }
  if (!egal(aDrinks, eDrinks)) ecartsDrinks.push(d.id);
  /* Magasin « o » : drinksVerified filtre par confirmations > 0, comme le fait
     _stripAutoDrinks (le cas courant). Les autres : tel quel. */
  const attenduVerif = v.osm ? v.verifies.filter((x) => (v.conf[x] || 0) > 0) : v.verifies;
  if (!egal(s.drinksVerified.map(Number), attenduVerif)) ecartsVerif.push(d.id);
  const cA = {}; Object.keys(s.conf).forEach((k) => { cA[k] = Number(s.conf[k]); });
  const cE = {}; Object.keys(v.conf).forEach((k) => { cE[k] = v.conf[k]; });
  if (!egal(cA, cE)) ecartsConf.push(d.id);
});
verifier("2a. les champs que le cache local conserve sont ceux de la base", ecartsChamps.length === 0, ecartsChamps.slice(0, 4).join(", "));
verifier("2b. `drinks` d'un magasin « o » = ce que _stripAutoDrinks garde ; un magasin de la communaute garde les siens", ecartsDrinks.length === 0, ecartsDrinks.slice(0, 4).join(", "));
verifier("2c. drinksVerified : tel quel pour la communaute ; filtre par confirmations pour un magasin « o », comme _stripAutoDrinks (le vert se merite)", ecartsVerif.length === 0, ecartsVerif.slice(0, 4).join(", "));
verifier("2d. les confirmations sont celles de la base", ecartsConf.length === 0, ecartsConf.slice(0, 4).join(", "));
const legacy = attendus.find((d) => d.v.legacy);
verifier("2e. l'ancien signalement sans confirmation d'un magasin de la communaute est conserve", legacy && parId[legacy.id] && parId[legacy.id].drinks.map(Number).includes(legacy.v.legacy), legacy ? legacy.id : "aucun");
const orphelinsVus = ecartsOrphelins.filter((id) => parId[id] && parId[id].drinks.map(Number).includes(GRANDE.verite[id].orphelin));
verifier("2f. LIMITE CONNUE : les confirmations sans rattachement apparaissent, et ce sont les seuls ecarts", ecartsOrphelins.length === 3 && orphelinsVus.length === 3, orphelinsVus.length + "/3 orphelins montres");
verifier("2g. aucune erreur JavaScript dans la page", hNouveau.erreursPage.length === 0, hNouveau.erreursPage.slice(0, 2).join(" | "));

/* MAGO_COURT=1 : scenes 1 et 2 seulement. Sert a rejouer l'essai sur l'ANCIEN
   code (MAGO_RACINE=<copie de l'ancien depot>) sans attendre les delais du SDK
   que la fausse base ne sert pas : il doit y echouer, c'est la preuve dans les
   deux sens. */
if (process.env.MAGO_COURT) { await hNouveau.ctx.close(); await bilan(); }

/* ═══ Scene 3 : le gain ═════════════════════════════════════════════════════ */
const octetsNouveau = hNouveau.fausse.stats.octets;
const tasNouveau = await tas(hNouveau);
/* « Avant » (substitut, voir l'en-tete) : meme zone, meme reseau simule, documents
   entiers, charges dans la page et gardes en memoire. Page de reference : le
   meme demarrage, interrupteur coupe (le SDK, sans base, ne charge rien). */
const hBase = await ouvrir(GRANDE, {}, { coupe: true });
await attendre(hBase.pg, () => !!window._fbDernierChargement, 60000);
await sleep(1500);
const tasBase = await tas(hBase);
const hPlein = await ouvrir(GRANDE, {}, { coupe: true });
await attendre(hPlein.pg, () => !!window._fbDernierChargement, 60000);
await sleep(1500);
const boite = { latMin: CENTRE.lat - 10 / 111, latMax: CENTRE.lat + 10 / 111 };
const plein = await hPlein.pg.evaluate(async (arg) => {
  const t0 = performance.now(); let docs = [], curseur = null;
  for (let p = 0; p < 20; p++) {
    const sq = { from: [{ collectionId: "stores" }], where: { compositeFilter: { op: "AND", filters: [
      { fieldFilter: { field: { fieldPath: "lat" }, op: "GREATER_THAN_OR_EQUAL", value: { doubleValue: arg.latMin } } },
      { fieldFilter: { field: { fieldPath: "lat" }, op: "LESS_THAN_OR_EQUAL", value: { doubleValue: arg.latMax } } }] } },
      orderBy: [{ field: { fieldPath: "lat" } }, { field: { fieldPath: "__name__" } }], limit: 1000 };
    if (curseur) sq.startAt = { values: curseur, before: false };
    const r = await fetch("https://firestore.googleapis.com/v1/projects/" + arg.projet + "/databases/(default)/documents:runQuery", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ structuredQuery: sq }) });
    const rows = await r.json(); const lot = rows.filter((x) => x.document).map((x) => x.document);
    const conv = (v) => v.stringValue !== undefined ? v.stringValue : v.doubleValue !== undefined ? v.doubleValue : v.integerValue !== undefined ? Number(v.integerValue) : v.booleanValue !== undefined ? v.booleanValue : v.arrayValue ? (v.arrayValue.values || []).map(conv) : v.mapValue ? Object.fromEntries(Object.entries(v.mapValue.fields || {}).map(([k, x]) => [k, conv(x)])) : null;
    lot.forEach((d) => { const o = {}; Object.keys(d.fields).forEach((k) => { o[k] = conv(d.fields[k]); }); o.__id = d.name.split("/").pop(); docs.push(o); });
    if (lot.length < 1000) break;
    const der = lot[lot.length - 1]; curseur = [{ doubleValue: der.fields.lat.doubleValue }, { referenceValue: der.name }];
  }
  window.__plein = docs;
  return { n: docs.length, ms: performance.now() - t0 };
}, { latMin: boite.latMin, latMax: boite.latMax, projet: PROJET });
const tasPlein = await tas(hPlein);
const octetsPlein = hPlein.fausse.stats.octetsSansSelect;
const dNouveau = tasNouveau - tasBase, dPlein = tasPlein - tasBase;
console.log("\n── LES CHIFFRES (reseau simule " + MBIT + " Mbit/s, " + LATENCE_MS + " ms ; base fabriquee de " + GRANDE.docs.length + " magasins) ──");
console.log("octets recus      : documents entiers " + mo(octetsPlein) + "   →   chemin leger " + mo(octetsNouveau) + "   (" + Math.round(100 * octetsNouveau / octetsPlein) + " %)");
console.log("premier magasin   : documents entiers " + (plein.ms / 1000).toFixed(1) + " s (tout recu, avant d'afficher)   →   chemin leger " + (nouveau.t1 / 1000).toFixed(1) + " s depuis l'ouverture de la page, dont " + ((nouveau.chemin && nouveau.chemin.ms) / 1000).toFixed(1) + " s de chargement");
console.log("tas JavaScript    : l'app avec ses " + nouveau.charges.length + " magasins pese +" + mo(dNouveau) + " de plus que la meme page sans magasin ; les documents entiers bruts, eux, ne pesent que +" + mo(dPlein) + " en memoire JS");
console.log("                   → la memoire de l'ANCIEN chemin etait dans le SDK (flux, decodage), que cet essai ne peut pas rejouer : a verifier sur l'iPhone, pas ici");
console.log("magasins charges  : " + nouveau.charges.length + " (dont " + (nouveau.chemin && nouveau.chemin.horsO) + " hors OpenStreetMap lus en entier)\n");
verifier("3a. le chemin leger recoit moins de la moitie des octets des documents entiers", octetsNouveau < 0.5 * octetsPlein, mo(octetsNouveau) + " contre " + mo(octetsPlein));
verifier("3b. le chargement du demarrage est plus court que le telechargement des documents entiers", nouveau.chemin && nouveau.chemin.ms < plein.ms, ((nouveau.chemin && nouveau.chemin.ms) / 1000).toFixed(1) + " s contre " + (plein.ms / 1000).toFixed(1) + " s");
/* GARDE-FOU, PAS PREUVE DE GAIN. On ne compare pas au tas de l'ancien chemin :
   ce tas-la etait celui du SDK, injouable ici. On pose un budget, pour qu'une
   regression qui retiendrait les assortiments entiers en memoire se voie. */
verifier("3c. garde-fou : le tas JavaScript de l'app chargee reste sous 25 Mo pour " + nouveau.charges.length + " magasins", dNouveau < 25 * 1048576, "+" + mo(dNouveau));
await hBase.ctx.close(); await hPlein.ctx.close(); await hNouveau.ctx.close();

/* ═══ Scene 4 : le filet ════════════════════════════════════════════════════ */
const PETITE = fabriquerBase(300, 40);
const TROP = fabriquerBase(200, 700);
const SANS_LIMITE = fabriquerBase(200, 590);
async function cas(nom, base, mode, options, attendu) {
  CAS_EN_COURS = nom;
  const h = await ouvrir(base, mode, options);
  await attendre(h.pg, () => !!window._fbDernierChargement, 60000);
  /* Quand on attend le SDK, on attend sa REQUETE au lieu de dormir un temps
     fixe. Depuis le 06/12/2026 la fausse base REPOND au canal (200, corps
     vide) au lieu de le couper : le SDK n'attend plus son delai de reprise et
     sa cible « stores » arrive en 0,3 a 1,5 s, mesure sur six passages. La
     patience reste longue par prudence, mais elle ne sert plus. */
  /* COMBIEN DE TEMPS ON A ATTENDU, ECRIT DANS LE MESSAGE. Sans ca, un echec
     disait « canaux SDK=0 » sans dire si on avait attendu un quart de seconde
     ou une minute, et il n'y avait aucun moyen de savoir si la patience
     manquait ou si l'app n'avait rien tente. Mesure du 05/12 : l'epreuve 4b
     (zone vide) echouait environ une fois sur trois a 30 s de patience, AVANT
     comme APRES la coupe en tranches — ce n'etait donc pas la coupe. REPAREE
     le 06/12 : la fausse base REPOND au canal au lieu de le couper, et six
     passages sur six sont verts (voir le commentaire de creerFausseBase, qui
     corrige aussi la cause que ce fichier donnait, et qui etait fausse). */
  let attenduMs = 0;
  if (attendu.sdk) {
    for (let i = 0; i < 360 && h.fausse.stats.listenMagasins === 0; i++) { await sleep(250); attenduMs += 250; }
  } else await sleep(500);
  const r = await h.pg.evaluate(() => ({ chemin: (window._fbDernierChargement || {}).chemin, n: window.__n1 }));
  const st = h.fausse.stats;
  verifier(nom, r.chemin === attendu.chemin && (attendu.sdk ? st.listenMagasins > 0 : st.listenMagasins === 0) && (!attendu.avert || h.avertissements.some((a) => a.indexOf(attendu.avert) >= 0)),
    "chemin=" + r.chemin + " canaux SDK pour les magasins=" + st.listenMagasins + " runQuery=" + st.runQuery + " batchGet=" + st.batchGet
    + (attendu.sdk ? " attente=" + (attenduMs / 1000).toFixed(1) + " s" + (attenduMs >= 90000 ? " (PATIENCE EPUISEE : l'app n'a rien tente, ou le delai de reprise du SDK a depasse 90 s)" : "") : ""));
  await h.ctx.close();
  return r;
}
await cas("4a. reseau en erreur (500) : on retombe sur le SDK, avec une trace", PETITE, { erreur500: true }, {}, { chemin: "sdk", sdk: true, avert: "démarrage allégé indisponible" });
await cas("4b. zone vide : on laisse le SDK trancher (une zone vide peut etre un reseau mort)", PETITE, { vide: true }, {}, { chemin: "sdk", sdk: true });
await cas("4c. plus de " + 600 + " magasins hors OpenStreetMap : on renonce, le SDK repond", TROP, {}, {}, { chemin: "sdk", sdk: true, avert: "on laisse le SDK" });
await cas("4d. batchGet en erreur : on retombe sur le SDK", SANS_LIMITE, { batchErreur: true }, {}, { chemin: "sdk", sdk: true, avert: "démarrage allégé indisponible" });
const rLimite = await cas("4e. juste sous la limite : le chemin leger reste, et lit les magasins hors OpenStreetMap en entier", SANS_LIMITE, {}, {}, { chemin: "leger", sdk: false });
verifier("4e'. ... et des magasins sont bien affiches", rLimite.n > 0, "premier lot : " + rLimite.n);
await cas("4f. interrupteur local magoDemarrageSdk=1 : le SDK, comme avant", PETITE, {}, { coupe: true }, { chemin: "sdk", sdk: true });

/* ── Bilan ────────────────────────────────────────────────────────────────── */
async function bilan() {
  await nav.close(); srv.close();
  let ko = 0;
  etapes.forEach(([n, ok, d]) => { console.log((ok ? "✓ " : "✗ ") + n + (d ? "  [" + d + "]" : "")); if (!ok) ko++; });
  console.log("\n" + (ko ? ko + " epreuve(s) en echec sur " + etapes.length : "TOUT EST VERT : " + etapes.length + " epreuves"));
  process.exit(ko ? 1 : 0);
}
await bilan();
