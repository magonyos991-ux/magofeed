/* ══ UN MESSAGE A TROU NE SE TRADUIT PAS EN BLOC ════════════════════════════
   TROUVE PAR L'AUDIT DU 11/12/2026, pas par un utilisateur.

   deleteAccount() affichait, quand un document avait resiste a l'effacement :
     toast("Compte supprimé — " + r.restes + " donnée(s) à retirer, écris-moi")
   toast() traduit son texte avec tr(), qui cherche la phrase ENTIERE dans la
   table. Cette phrase n'existe jamais telle quelle — il y a un nombre au
   milieu — donc elle restait en francais dans les neuf autres langues. Et sur
   l'ecran le plus sensible de l'app : celui ou l'on efface ses donnees.

   Pourquoi aucun garde-fou ne l'a vu : les deux MORCEAUX (« Compte supprimé — »
   et « donnée(s) à retirer, écris-moi ») sont dans data/textes.js.
   francais-restant.mjs les y trouve et les croit traduits. Ils le sont — mais
   le code les colle AVANT de traduire, si bien que la traduction ne sert pas.

   Deux epreuves :
     A. EN VRAI : l'app en anglais, fbDeleteAccount simule (aucun reseau, aucun
        compte touche) qui rend { restes: 2 }. Le toast ne doit contenir aucun
        mot francais, et doit contenir le nombre 2.
     B. LA FAMILLE : on compte, avec un vrai analyseur (acorn), les appels a
        toast() dont l'argument colle du texte francais a une variable hors de
        tr()/trh(). Ce nombre a un CRAN : il ne peut que baisser. Beaucoup sont
        dans l'ecran d'administration (Ilias seul, en francais : voulu) ; le
        cran n'empeche pas qu'ils existent, il empeche qu'on en ajoute.
   Depuis T-002 (16/12/2026), trois epreuves de plus :
     C. HORS ADMINISTRATION, LE COMPTE EST ZERO. Un cran anonyme laissait
        echanger un message d'Ilias contre un message d'utilisateur. Chaque
        appel fautif est maintenant range selon la fonction qui le contient.
        « rendre(msg) », qui ne fait que passer son texte a toast(), compte.
     D. LES PHRASES SONT COMPLETES : chaque phrase de tr()/trh() affichee par un
        toast existe dans les dix langues, AVEC LES MEMES TROUS. Un trou oublie dans
        une traduction efface le nom du magasin sans rien signaler.
     E. EN VRAI, DANS LES DIX LANGUES : on joue les gestes (noter, rattacher,
        ajouter, chercher un magasin, tester les notifications…) et on compare
        le message affiche a sa version francaise : le nom et le nombre doivent
        y etre, aucun morceau de la phrase francaise ne doit y rester.
   Code 0 = vert ; 1 = rouge ; 2 = rien mesure (pas de navigateur). */
import { createServer } from "node:http";
import { readFileSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { extname, join } from "node:path";
import { parse } from "acorn";
import { RACINE } from "./racine.mjs";
import { ouvrirNavigateur } from "./navigateur.mjs";
import { texteApp } from "./source-app.mjs";

const R = RACINE;
/* Le cran : 94 le 11/12/2026 (deleteAccount), 58 le 16/12/2026 (T-002). Il ne
   reste que l'ecran d'administration, en francais expres. Le baisser quand on en traduit d'autres ; ne jamais le monter. */
const CRAN_TOAST_A_TROUS = 58;

const echecs = [];
const ok = (cond, nom, detail = "") => { console.log(`${cond ? "ok  " : "NON "} ${nom}${detail ? " — " + detail : ""}`); if (!cond) echecs.push(nom); };

/* ── B. la famille, dans la source ─────────────────────────────────────── */
const html = texteApp();
const blocs = [...html.matchAll(/<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/gi)].map(m => m[1]);
const FRANCAIS = /[a-zàâçéèêëîïôûùüÿœ]{3,}/i;
let aTrous = 0;
const horsAdmin = [], modeles = new Set();
/* Le message passe par tr()/trh() : ce qu'il y a dedans est traduit, y compris
   les valeurs qui remplissent les trous. */
const estTraduit = n => n.type === "CallExpression" && n.callee && /^(tr|trh|_tr|toastEchec)$/.test(n.callee.name || "");
/* « Une phrase longue » + « coupee en deux pour la lisibilite du code » n'a pas
   de trou : JavaScript la recolle avant l'appel. On la rend entiere. */
function phraseFixe(n) {
  if (n.type === "Literal" && typeof n.value === "string") return n.value;
  if (n.type !== "BinaryExpression" || n.operator !== "+") return null;
  const g = phraseFixe(n.left), d = phraseFixe(n.right);
  return g === null || d === null ? null : g + d;
}
function contientTexteColle(n) {
  if (!n || typeof n !== "object" || estTraduit(n)) return false;
  /* `Déjà connu : ${nom}` est la meme faute, ecrite autrement. */
  if (n.type === "TemplateLiteral" && n.expressions.length && n.quasis.some(q => FRANCAIS.test(q.value.cooked || ""))) return true;
  if (n.type === "BinaryExpression" && n.operator === "+" && phraseFixe(n) === null) {
    const morceaux = [];
    (function aplatir(x) { if (x.type === "BinaryExpression" && x.operator === "+" && phraseFixe(x) === null) { aplatir(x.left); aplatir(x.right); } else morceaux.push(x); })(n);
    if (morceaux.some(x => { const p = phraseFixe(x); return p !== null && FRANCAIS.test(p); })) return true;
  }
  return enfants(n).some(contientTexteColle);
}
function enfants(n) {
  const r = [];
  for (const k of Object.keys(n)) {
    if (k === "loc") continue;
    const v = n[k];
    if (Array.isArray(v)) r.push(...v.filter(x => x && typeof x.type === "string"));
    else if (v && typeof v.type === "string") r.push(v);
  }
  return r;
}
/* CE QUI EST A ILIAS SEUL, et reste en francais expres. Deux signes, les memes
   que francais-restant.mjs : la fonction s'ouvre sur une garde isAdmin, ou elle
   est nommee ici parce qu'on ne l'atteint que depuis l'ecran Administration.
   Si l'une d'elles sert un jour a tout le monde, il faut la retirer d'ici. */
const ADMIN = new Set(["actionSensible", "adminBasculerCertif", "_lancerAssignation", "_lancerPurge",
  "bannerReportStore",      /* le seul message a trou est dans la branche if(isAdmin) */
  "osmRunImport",           /* bouton de la feuille « Importer les magasins OSM » (adm-zone) */
  "renderDeclarationsMarque", "renderFichesSansCode", "renderFormatSuggestions", "renderPhotoSuggestions",
  "renderSecurite", "admChangerPass", "admCertifierUn", "admReprendrePhotos", "admApproveClaim", "admRejectClaim",
  "admRevokeClaim", "adminRenameDiscovery", "promoteDiscovery"]);
function gardeAdmin(f) {
  const corps = f.body && f.body.type === "BlockStatement" ? f.body.body : [];
  return corps.slice(0, 3).some(st => st.type === "IfStatement" && (function chercher(x) {
    return (x.type === "Identifier" && x.name === "isAdmin") || enfants(x).some(chercher);
  })(st.test));
}
function releverModeles(n) {
  if (n.type === "CallExpression" && n.callee && /^trh?$/.test(n.callee.name || "") && n.arguments[0]) {
    const p = phraseFixe(n.arguments[0]); if (p) modeles.add(p);
  }
  enfants(n).forEach(releverModeles);
}
function visiter(n, admin, nom) {
  if (/Function/.test(n.type)) {
    const ici = (n.id && n.id.name) || n._nom || "";
    if (ici) nom = ici;
    admin = admin || ADMIN.has(ici) || gardeAdmin(n);
  }
  if (n.type === "AssignmentExpression" && n.left.type === "MemberExpression" && n.left.property.name) n.right._nom = n.left.property.name;
  if (n.type === "VariableDeclarator" && n.init && n.id.name) n.init._nom = n.id.name;
  if (n.type === "CallExpression" && n.callee && /^(toast|rendre)$/.test(n.callee.name || "") && n.arguments[0]) {
    if (contientTexteColle(n.arguments[0])) { aTrous++; if (!admin) horsAdmin.push(nom + " (l. +" + n.loc.start.line + ")"); }
    if (!admin) releverModeles(n.arguments[0]);
  }
  enfants(n).forEach(x => visiter(x, admin, nom));
}
let analyses = 0, illisibles = 0;
/* Le bloc type="module" (Firebase) etait saute : lu comme un script ordinaire,
   il ne s'analyse pas, et le catch l'avalait sans un mot. */
for (const b of blocs) {
  let arbre = null;
  for (const sourceType of ["script", "module"]) { try { arbre = parse(b, { ecmaVersion: "latest", sourceType, locations: true }); break; } catch { /* on tente l'autre forme */ } }
  if (arbre) { analyses++; visiter(arbre, false, "?"); } else illisibles++;
}
ok(analyses > 0 && illisibles === 0, "la source a ete analysee en entier", analyses + " bloc(s), " + illisibles + " illisible(s)");
ok(aTrous <= CRAN_TOAST_A_TROUS, "toast() a texte francais colle : sous le cran", `${aTrous} (cran ${CRAN_TOAST_A_TROUS})`);
if (aTrous < CRAN_TOAST_A_TROUS) console.log(`     -> il en reste ${aTrous} : baisser CRAN_TOAST_A_TROUS a ${aTrous}`);

/* ── C. hors administration : zero ─────────────────────────────────────── */
ok(horsAdmin.length === 0, "aucun message a trou non traduit hors administration", horsAdmin.length + (horsAdmin.length ? " : " + horsAdmin.join(", ") : ""));

/* ── D. les modeles affiches par un toast, dans les dix langues ────────── */
const LANGUES = ["en", "nl", "de", "es", "it", "pt", "tr", "pl", "ar", "zh"];
const srcTextes = readFileSync(join(R, "data/textes.js"), "utf8"), dT = srcTextes.indexOf("var TEXTES = {");
const TEXTES = new Function(srcTextes.slice(dT, srcTextes.indexOf("};", dT) + 2) + "; return TEXTES;")();
const trous = t => (String(t).match(/\{\w+\}/g) || []).sort().join("");
const aTrou = [...modeles].filter(m => trous(m));
/* TOUTES les phrases confiees a tr()/trh() dans un toast, pas seulement celles
   qui ont un trou : tr("Connecté") + " · " + nom n'en a pas, et il lui manquait
   le chinois. Releve par le controle independant du 16/12/2026. */
const incomplets = [...modeles].filter(m => LANGUES.some(l => !(TEXTES[m] && TEXTES[m][l]) || trous(TEXTES[m][l]) !== trous(m)));
ok(aTrou.length > 10 && incomplets.length === 0, "chaque phrase traduite d'un toast existe dans les dix langues, avec les memes trous",
  modeles.size + " phrase(s) dont " + aTrou.length + " a trous" + (incomplets.length ? ", incompletes : " + incomplets.map(m => m + " [" + LANGUES.filter(l => !(TEXTES[m] && TEXTES[m][l])).join(",") + "]").join(" | ") : ""));
const corpsSuppr = (/function deleteAccount\([\s\S]*?\n\}/.exec(html) || [""])[0];
ok(corpsSuppr.length > 0 && !/toast\([^;]*"Compte supprim[^"]*"\s*\+/.test(corpsSuppr), "deleteAccount ne colle plus de texte avant traduction");

/* ── A. en vrai, dans l'app, en anglais ────────────────────────────────── */
const M = { ".html": "text/html", ".css": "text/css", ".js": "text/javascript", ".json": "application/json", ".svg": "image/svg+xml", ".png": "image/png" };
const srv = createServer(async (q, s) => { let u = decodeURIComponent(q.url.split("?")[0]); if (u === "/") u = "/index.html";
  try { const b = await readFile(join(R, u)); s.writeHead(200, { "content-type": M[extname(u)] || "application/octet-stream" }); s.end(b); } catch { s.writeHead(404); s.end(""); } });
await new Promise(r => srv.listen(0, r)); const port = srv.address().port;
let nav;
try { nav = await ouvrirNavigateur({}); }
catch (e) { console.error("ARRET : aucun navigateur utilisable (" + String(e && e.message).slice(0, 90) + ") — epreuve A non mesuree"); srv.close(); process.exit(2); }
/* serviceWorkers: "block" : les requetes d'un service worker echappent a
   page.route. Sans cette ligne, un service worker actif echappait a la
   coupure ; avec elle, il ne peut plus naitre, et « aucun reseau » est vrai
   par construction. Releve par le controle independant du 11/12 (sa premiere
   mesure, par le proxy, melangeait d'autres essais : aucune fuite n'a ete
   prouvee, seulement la possibilite). */
const ctx = await nav.newContext({ viewport: { width: 390, height: 844 }, locale: "en-GB", serviceWorkers: "block" });
const pg = await ctx.newPage();
const erreurs = []; pg.on("pageerror", e => erreurs.push(String(e.message).slice(0, 140)));
/* Aucun reseau : la suppression est SIMULEE, aucun compte n'existe ni n'est touche. */
await pg.route("**/*", r => r.request().url().startsWith(`http://127.0.0.1:${port}/`) ? r.continue() : r.abort());
await pg.addInitScript(() => { try { ["magoOnboard", "magoob", "magotuto", "magoCoach"].forEach(k => localStorage.setItem(k, "1")); } catch (e) { /* stockage refuse */ } });
await pg.goto(`http://127.0.0.1:${port}/index.html`);
await pg.waitForFunction(() => window.DRINKS && DRINKS.length > 100 && typeof deleteAccount === "function", { timeout: 40000 });
const vu = await pg.evaluate(async () => {
  curLang = "en";
  /* La page se recharge 2,6 s apres le toast : on la retient, on lit avant. */
  window.setTimeout = (function (st) { return function (f, d) { return d >= 1000 ? 0 : st(f, d); }; })(window.setTimeout);
  window.fbDeleteAccount = function () { return Promise.resolve({ restes: 2 }); };
  deleteAccount("mot-de-passe-factice");
  await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
  await Promise.resolve();
  return document.getElementById("toast").textContent;
});
ok(/\b2\b/.test(vu), "le toast porte le nombre de donnees restantes", JSON.stringify(vu));
ok(!/supprim|donn[ée]e|écris|retirer/i.test(vu), "en anglais, le toast n'a aucun mot francais", JSON.stringify(vu));
ok(/deleted/i.test(vu), "en anglais, le toast dit « deleted »");

const NOM_BOISSON = await pg.evaluate(() => DRINKS[0].name);
/* ── E. les gestes, en francais puis dans les dix langues ──────────────────
   Le nom du magasin porte un « & » EXPRES : toast() ecrit du texte, pas du
   HTML, et un nom passe par sanitize() s'affichait « Fruits &amp; Cie ». */
const jouer = lg => pg.evaluate(async (lg) => {
  curLang = lg;
  const recolte = {}, vrai = window.toast;
  const pause = () => new Promise(r => { const c = new MessageChannel(); c.port1.onmessage = () => r(); c.port2.postMessage(0); });
  let dits = [];
  window.toast = function (m) { vrai(m); dits.push(document.getElementById("toast").textContent); };
  const geste = async (nom, f) => { dits = []; let err = ""; try { f(); } catch (e) { err = "ERREUR " + e.message; } for (let i = 0; i < 6; i++) await pause(); recolte[nom] = dits.join(" // ") || err || "(aucun message)"; };
  const MAG = { id: 990001, fbId: "essai", name: "Fruits & Cie", brand: "", lat: 50.85, lng: 4.35, dist: 40, drinks: [], confirmations: {} };
  const D = DRINKS[0], net = () => Promise.reject(new Error("xx-code-7"));
  STORES = window.STORES = [MAG];
  window.awardOnce = () => true; window.awardFree = () => true;
  ["fbAddReport", "fbConfirmStock", "fbSyncUserStats", "fbAddDrinkToStore", "fbTouchCache"].forEach(k => { window[k] = () => Promise.resolve(); });
  window.openStoreDetail = window.show = window.pick = window.renderStoreDetail = window.pushActivity = () => {};

  /* Les badges ont leur geste a eux : un badge gagne au passage melerait son
     message a celui qu'on mesure. La carte (Leaflet) ne se charge pas hors
     reseau : la fonction n'a besoin que d'un cadre. */
  const vraisBadges = window.checkBadges; window.checkBadges = () => {};
  if (!window.L) window.L = { latLngBounds: () => ({}) };

  /* noter une boisson */
  curSel = D; userRatings = {}; userRatings[D.id] = 3;
  await geste("note deja", () => setRating(3));
  await geste("note changee", () => setRating(4));
  /* signaler */
  await geste("rattachement sur place", () => _ecrireRattachement(MAG, { drinkId: D.id }));
  window.awardFree = () => false;
  await geste("deja rattache", () => _ecrireRattachement(MAG, { drinkId: D.id }));
  window.awardFree = () => true;
  MAG.dist = 5000;
  await geste("rattachement de loin", () => _ecrireRattachement(MAG, { drinkId: D.id }));
  MAG.dist = 40; curStoreDetail = MAG;
  await geste("ajout au magasin", () => addDrinkToStoreHere(D));
  window.awardOnce = () => false;
  await geste("deja au magasin", () => addDrinkToStoreHere(D));
  window.awardOnce = () => true;
  for (const n of [1, 2]) {
    window._rafaleStore = MAG; window._rafaleCount = n;
    await geste("rafale " + n, () => endRafale());
    window.fbCommunityAddDrinks = () => Promise.resolve(n); _addDrinksSel = {}; _addDrinksSel[D.id] = 1;
    await geste("ajout groupe " + n, () => submitAddDrinks());
  }
  window.fbCommunityAddDrinks = net; _addDrinksSel = {}; _addDrinksSel[D.id] = 1;
  await geste("ajout groupe refuse", () => submitAddDrinks());
  /* scanner */
  disavowBarcode("5449000000996", D.id);
  await geste("code desavoue", () => confirmFamilyFormat(D, "5449000000996", {}));
  DISCOVERIES = window.DISCOVERIES = [{ id: "5449000000997", barcode: "5449000000997", name: "Fizz Test", votes: 1 }];
  markVotedDiscovery("5449000000997");
  await geste("deja suggeree", () => addDiscovery("Fizz Test", "", "5449000000997", ""));
  /* la carte */
  window.exploreMap = { setView() {}, fitBounds() {}, fire() {} };
  await geste("un magasin trouve", () => exploreCadrerMagasins("Fruits"));
  STORES.push(Object.assign({}, MAG, { id: 990002, fbId: "essai2" }));
  await geste("deux magasins trouves", () => exploreCadrerMagasins("Fruits"));
  STORES.pop();
  /* badge, sanction, alerte de boisson */
  const unBadge = window.badgeDefs; earnedBadges = {};
  window.badgeDefs = () => unBadge().filter(b => b.key === "discoverer").map(b => Object.assign(b, { value: 1 }));
  await geste("badge", () => vraisBadges());
  window.badgeDefs = unBadge;
  localStorage.setItem("magoPenaltyVu", "1");
  await geste("sanction", () => annoncerSanction(4));
  drinkWatches = [{ id: D.id, name: D.name }];
  const proche = window.magasinProcheAvec; window.magasinProcheAvec = () => ({ store: MAG, dist: 40 });
  await geste("alerte trouvee", () => checkWatches());
  window.magasinProcheAvec = proche;
  /* hors ligne */
  const idb = window.idbGet, pret = window._fbReady; STORES = window.STORES = []; window._fbReady = false; offlineDataApplied = false;
  window.idbGet = (k, f) => f({ ts: new Date(2026, 11, 3, 9, 5).getTime(), stores: [MAG] });
  await geste("hors ligne", () => offlineFallbackCheck());
  window.idbGet = idb; window._fbReady = pret;
  /* tester la notification : tout ce que le serveur peut repondre */
  const reponses = { "ancien serveur": { ok: true }, "aucun appareil": { ok: true, parties: 0, appareils: 0 }, "un appareil": { ok: true, parties: 1, appareils: 1 },
    "deux appareils": { ok: true, parties: 1, appareils: 2 }, "sans jeton": { reason: "no-token" }, "jeton expire": { reason: "stale-token" }, "refus": { reason: "refuse", echecs: ["xx-code-7"] } };
  window._pushToken = "";
  await geste("notif telephone sans jeton", () => settingsTestPush());
  window._pushToken = "jeton-factice";
  for (const k of Object.keys(reponses)) { window.fbTestPush = () => Promise.resolve(reponses[k]); await geste("notif " + k, () => settingsTestPush()); }
  /* paiement d'un commercant */
  curStoreDetail = MAG; window.fbOuvrirVerification = net;
  await geste("paiement impossible", () => verifierParPaiement());
  window.toast = vrai; window.checkBadges = vraisBadges;
  return recolte;
}, lg);
/* Ce que le message doit porter, quelle que soit la langue. */
const PORTE = { "note deja": ["3/5"], "note changee": ["4/5"], "rattachement sur place": ["Fruits & Cie", "+3"], "deja rattache": ["Fruits & Cie"], "rattachement de loin": ["Fruits & Cie"],
  "ajout au magasin": ["Fruits & Cie", "+3"], "deja au magasin": ["Fruits & Cie"], "rafale 1": ["Fruits & Cie"], "rafale 2": ["2", "Fruits & Cie"], "ajout groupe 2": ["2"],
  "ajout groupe refuse": ["xx-code-7"], "deja suggeree": ["Fizz Test"], "un magasin trouve": ["Fruits & Cie"], "deux magasins trouves": ["2"], "sanction": ["3"], "alerte trouvee": ["Fruits & Cie", "40"],
  "notif deux appareils": ["1", "2"], "notif refus": ["xx-code-7"], "paiement impossible": ["xx-code-7"] };
const fr = await jouer("fr");
const muets = Object.keys(fr).filter(k => /^\(aucun|^ERREUR/.test(fr[k]));
ok(muets.length === 0, "les " + Object.keys(fr).length + " gestes affichent bien un message", muets.map(k => k + " = " + fr[k]).join(" | "));
for (const lg of ["fr", ...LANGUES]) {
  const r = lg === "fr" ? fr : await jouer(lg), fautes = [];
  for (const k of Object.keys(fr)) {
    for (const p of PORTE[k] || []) if (!r[k].includes(p)) fautes.push(k + " a perdu " + JSON.stringify(p) + " : " + r[k]);
    if (/&amp;|\{\w+\}|undefined|null/.test(r[k])) fautes.push(k + " mal rempli : " + r[k]);
    if (lg === "fr") continue;
    /* Message par message : un geste en affiche parfois deux (« Ajout… » puis
       le resultat), et le premier, reste en francais, se cachait derriere le
       second, traduit. */
    const dits = r[k].split(" // "), memes = fr[k].split(" // ").filter(m => dits.includes(m));
    if (memes.length) { fautes.push(k + " reste en francais : " + memes.join(" // ")); continue; }
    /* Deux signes d'un morceau reste en francais : trois mots de suite intacts,
       ou un mot accentue entier (« enregistré », « déjà »). Deux mots ne
       suffisent pas a accuser : « visible par(a) », « un stock » sont voisins
       d'une langue latine a l'autre, et l'essai rougissait a tort. */
    const decouper = t => " " + (t.toLowerCase().match(/[a-zà-ÿœğışżźćńłęąś'’]+|[^\s]/g) || []).join(" ") + " ";
    const sansValeurs = [...(PORTE[k] || []), NOM_BOISSON].reduce((t, p) => t.split(p).join(" | "), fr[k]);
    const mots = decouper(sansValeurs).trim().split(" "), dit = decouper(r[k]);
    const restes = mots.filter(m => m.length > 3 && /[éèêëàâçùûîïôœ]/.test(m));
    for (let i = 0; i + 2 < mots.length; i++) { const t = mots.slice(i, i + 3); if (t.every(m => /^[a-zà-ÿœ'’]{2,}$/.test(m))) restes.push(t.join(" ")); }
    const garde = restes.find(x => dit.includes(" " + x + " "));
    if (garde) fautes.push(k + " garde « " + garde + " » : " + r[k]);
  }
  ok(fautes.length === 0, "gestes en " + lg, fautes.length + " faute(s)" + (fautes.length ? "\n       " + fautes.slice(0, 40).join("\n       ") : ""));
}
if (process.env.MAGO_VOIR) console.log(JSON.stringify({ fr, vu: await jouer(process.env.MAGO_VOIR) }, null, 1));
ok(erreurs.length === 0, "aucune erreur JavaScript", erreurs.join(" | "));
await nav.close(); srv.close();
console.log(echecs.length ? `\nROUGE : ${echecs.length} epreuve(s)` : "\nVERT");
process.exit(echecs.length ? 1 : 0);
