/* © 2026 Magofeed — Tous droits réservés / All rights reserved.
   Titulaire des droits (mention légale) : Ilias Benabdellah. */

/* ══ UN CHEVRON NE DOIT PAS POUVOIR ENTRER DANS UN PSEUDO ═══════════════════
   POURQUOI CET ESSAI EXISTE. Mesure du 06/12/2026, navigateur et emulateur
   Firestore. Aucune des QUATRE sources de la cle localStorage « magopseudo »
   ne passait par nomPropre — la seule fonction de l'app qui retire < et >.
   Sortie exacte de la sonde, pseudo pose a « <img src=x onerror=alert(1)>Ju » :
       byPseudo fabrique = "<img src=x onerror=alert"   (24 car., chevron INTACT)
       obPseudoSaisi()   = "<img src=x onerror=alert"   (idem)
   Et a l'emulateur, avec les vraies regles du depot : « CREATION : un byPseudo
   de 24 caracteres avec un CHEVRON passe » — les regles ne verifient que
   « is string » et « size() <= 24 ».

   IL N'Y AVAIT PAS DE TROU VIVANT, ET JE LE DIS. Les cinq rendus de ce pseudo
   echappent, verifies un par un le meme jour : vuParHTML, vuParTexte,
   renderVuesRecentes, renderDiscoveries et le panneau admin font tous
   sanitize(). Ce correctif n'a donc ferme aucune faille ouverte — il a deplace
   la garde du RENDU vers l'ECRITURE. La raison est dans le depot, pas dans une
   theorie : data/drinkart.js l.947 documente le cas ou cette asymetrie a
   morde. Un nom ecrit en entites HTML traverse nomPropre SANS porter de
   chevron litteral, puis discoveryIconHTML le REDECODE expres (desechapper)
   avant de dessiner — et un seul gabarit sur 23 n'echappait pas. Une garde au
   rendu tombe le jour ou un sixieme rendu oublie sanitize ; une garde a
   l'ecriture tient toute seule.

   CE QUE L'ESSAI VERROUILLE, DANS UN VRAI NAVIGATEUR.
   1. pseudoPropre decode PUIS retire PUIS coupe — dans cet ordre, sinon
      « &lt;img » redevient « <img », ou la coupe a 24 laisse un chevron.
   2. Les quatre sources passent par lui, y compris celle qui vient de la BASE
      (app/90-demarrage.js) et celle qui passe par un prompt(), ou aucun
      maxlength n'est possible.
   3. Un pseudo DEJA pose, sale, est nettoye au chargement — sans quoi les
      comptes existants continueraient a publier un chevron indefiniment.
   4. Un pseudo legitime, accents compris, n'est pas touche.
   5. Un pseudo qui ne garde RIEN apres nettoyage ne remplace pas l'ancien en
      silence : l'app le dit.
   LE PASSAGE TEMOIN remet les deux lignes d'avant et exige de retrouver le
   chevron. Sans lui, cet essai serait vert meme si le correctif disparaissait —
   et c'est mesure : le 06/12, sur une copie ou trois bornes avaient ete
   desactivees, DOUZE garde-fous du depot restaient verts, banc des 350 compris.

   AUCUN RESEAU : une route universelle refuse tout ce qui ne vient pas du
   serveur local, et l'essai compte ce qu'elle a refuse. */
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join } from "node:path";
import { RACINE } from "./racine.mjs";
import { ouvrirNavigateur } from "./navigateur.mjs";
import { texteApp } from "./source-app.mjs";

const R = process.env.MAGO_RACINE || RACINE;
const M = { ".html":"text/html; charset=utf-8", ".css":"text/css; charset=utf-8",
  ".js":"text/javascript; charset=utf-8", ".json":"application/json; charset=utf-8",
  ".svg":"image/svg+xml", ".png":"image/png", ".jpg":"image/jpeg", ".ico":"image/x-icon" };

const HOSTILE = "<img src=x onerror=alert(1)>Ju";
const ENTITES = "&lt;img src=x onerror=alert(1)&gt;Ju";
const LEGITIME = "Lynx Éclair 500";

/* ── LES ANCRES DU CORRECTIF ───────────────────────────────────────────────── */
const ANCRE_SAISIE = '  return pseudoPropre(e&&e.value||"");';
const SAISIE_AVANT = '  return (e&&e.value||"").trim().replace(/\\s+/g," ").slice(0,24);';
const ANCRE_CHARGEMENT = "  var _psPropre=pseudoPropre(userPseudo);";
const CHARGEMENT_AVANT = "  var _psPropre=userPseudo;";   // ne nettoie plus rien

const src = texteApp(R);
for (const [nom, a] of [["obPseudoSaisi", ANCRE_SAISIE], ["nettoyage au chargement", ANCRE_CHARGEMENT]]) {
  if (src.split(a).length - 1 !== 1) {
    console.log("\n  ARRET : l'ancre « " + nom + " » n'est pas trouvee exactement une fois"
      + " — cet essai ne mesure pas ce qu'il croit\n");
    process.exit(2);
  }
}

let TEMOIN = false;
const srv = createServer(async (q, r) => {
  let u = decodeURIComponent(q.url.split("?")[0]); if (u === "/") u = "/index.html";
  try {
    let b = await readFile(join(R, u.replace(/^\//, "")));
    if (TEMOIN && u === "/index.html") {
      b = Buffer.from(String(b).replace(ANCRE_SAISIE, SAISIE_AVANT)
                               .replace(ANCRE_CHARGEMENT, CHARGEMENT_AVANT), "utf8");
    }
    r.writeHead(200, { "content-type": M[extname(u)] || "application/octet-stream" }); r.end(b);
  } catch { r.writeHead(404); r.end(""); }
});
await new Promise((ok) => srv.listen(0, ok));
const port = srv.address().port;

async function passage(temoin) {
  TEMOIN = temoin;
  let nav;
  try { nav = await ouvrirNavigateur({ args: ["--no-sandbox"] }); }
  catch (e) {
    console.error("ARRET : aucun navigateur utilisable (" + String(e && e.message).slice(0, 90)
      + ") — cet essai n'a RIEN mesure");
    srv.close(); process.exit(2);
  }
  const ctx = await nav.newContext({ viewport: { width: 390, height: 844 }, locale: "fr-BE", deviceScaleFactor: 1 });
  const pg = await ctx.newPage();
  const erreurs = [];
  pg.on("pageerror", (e) => erreurs.push(String(e.message).split("\n")[0].slice(0, 120)));
  let refusees = 0;
  await pg.route("**/*", (route) => {
    if (route.request().url().startsWith("http://127.0.0.1:" + port + "/")) return route.continue();
    refusees++; return route.abort();
  });
  /* LE PSEUDO SALE EST POSE AVANT QUE L'APP DEMARRE : c'est l'etat d'un
     appareil dont le pseudo a ete ecrit avant le correctif. */
  await pg.addInitScript((sale) => {
    try { ["magoOnboard","magoob","magotuto","magoCoach"].forEach(function(k){ localStorage.setItem(k,"1"); }); } catch (e) {}
    try { localStorage.setItem("magopseudo", sale); } catch (e) {}
  }, HOSTILE);
  await pg.goto("http://127.0.0.1:" + port + "/index.html", { waitUntil: "domcontentloaded" });
  await pg.waitForFunction(() => Array.isArray(window.DRINKS) && window.DRINKS.length > 100, null, { timeout: 60000 });

  const m = await pg.evaluate((a) => {
    const prop = (typeof window.pseudoPropre === "function") ? window.pseudoPropre : null;
    /* CE QUE fbAddDiscovery ENVOIE, mot pour mot (index.html l.7780) : c'est
       la seule ecriture de byPseudo dans discoveries. */
    const byPseudo = (localStorage.getItem("magopseudo") || "Explorateur").slice(0, 24);
    /* La saisie de l'ecran d'introduction, avec la valeur posee PAR SCRIPT —
       ce qui contourne le maxlength="24" du champ, comme le fait
       recoVersProposition sur d'autres champs. */
    let saisie = null;
    try {
      const e = document.getElementById("ob-pseudo");
      if (e) { e.value = a.hostile; saisie = obPseudoSaisi(); }
    } catch (err) { saisie = "ERREUR " + err.message; }
    return {
      existe: !!prop,
      hostile: prop ? prop(a.hostile) : null,
      entites: prop ? prop(a.entites) : null,
      legitime: prop ? prop(a.legitime) : null,
      long: prop ? prop("A".repeat(300)) : null,
      coupe: prop ? prop("Ju".repeat(11) + "<img") : null,   // le chevron vit au-dela du 22e
      vide: prop ? prop("<><> ") : null,
      stocke: localStorage.getItem("magopseudo"),
      userPseudo: window.userPseudo,
      byPseudo: byPseudo,
      saisie: saisie
    };
  }, { hostile: HOSTILE, entites: ENTITES, legitime: LEGITIME });
  await nav.close();
  return { m, erreurs, refusees };
}

const apres = await passage(false);
const avant = await passage(true);
srv.close();

const controles = [];
const dit = (nom, ok, info) => controles.push([!!ok, nom, info || ""]);
const sansChevron = (s) => typeof s === "string" && s.indexOf("<") === -1 && s.indexOf(">") === -1;
const A = apres.m;

/* ── La source ─────────────────────────────────────────────────────────────── */
dit("pseudoPropre est bien dans l'app, et il appelle nomPropre",
  /function pseudoPropre\(t\)\{\s*return nomPropre\(t\)\.slice\(0,24\);/.test(src), "une seule ligne");
dit("plus aucune source de pseudo ne coupe a 24 sans nettoyer",
  src.indexOf('(e&&e.value||"").trim().replace(/\\s+/g," ").slice(0,24)') === -1
  && src.indexOf("newName.trim().slice(0,24)") === -1
  && src.indexOf("String(d.pseudo).slice(0,24)") === -1,
  "les trois anciennes formes ont disparu");
dit("le pseudo qui revient du compte passe par le nettoyeur",
  src.indexOf("var incomingPseudo=d.pseudo?pseudoPropre(d.pseudo):null;") !== -1, "app/90-demarrage.js");

/* ── Le nettoyeur lui-meme ─────────────────────────────────────────────────── */
dit("pseudoPropre existe a l'execution", A.existe, A.existe ? "oui" : "ABSENT");
dit("un pseudo hostile perd ses chevrons", sansChevron(A.hostile), "« " + A.hostile + " »");
dit("ecrit en ENTITES HTML, il les perd aussi (on decode AVANT de retirer)",
  sansChevron(A.entites), "« " + A.entites + " »");
dit("un pseudo legitime, accents compris, n'est pas touche",
  A.legitime === LEGITIME, "« " + A.legitime + " »");
dit("300 caracteres deviennent 24", A.long && A.long.length === 24, (A.long || "").length + " caracteres");
dit("un chevron place au-dela du 22e caractere ne survit pas a la coupe",
  sansChevron(A.coupe) && A.coupe.length <= 24, "« " + A.coupe + " » (" + (A.coupe || "").length + ")");
dit("un pseudo qui ne garde rien rend une chaine vide (l'app le dit a l'ecran)",
  A.vide === "", "« " + A.vide + " »");

/* ── Les quatre portes ─────────────────────────────────────────────────────── */
dit("un pseudo DEJA pose, sale, est nettoye au chargement",
  sansChevron(A.stocke), "magopseudo = « " + A.stocke + " »");
dit("et la variable de l'app suit", sansChevron(A.userPseudo), "userPseudo = « " + A.userPseudo + " »");
dit("ce que fbAddDiscovery enverrait en base n'a plus de chevron",
  sansChevron(A.byPseudo), "byPseudo = « " + A.byPseudo + " »");
dit("la saisie de l'ecran d'introduction nettoie une valeur posee PAR SCRIPT",
  sansChevron(A.saisie), "obPseudoSaisi() = « " + A.saisie + " »");
dit("aucune erreur JavaScript", apres.erreurs.length === 0, apres.erreurs[0] || "");
dit("la coupure a refuse le reseau exterieur", apres.refusees > 0, apres.refusees + " refusee(s)");

/* ── LE PASSAGE TEMOIN ─────────────────────────────────────────────────────── */
dit("TEMOIN : sans le nettoyage au chargement, le chevron restait en base",
  !sansChevron(avant.m.byPseudo), "byPseudo = « " + avant.m.byPseudo + " »");
dit("TEMOIN : et la saisie d'avant le laissait passer aussi",
  !sansChevron(avant.m.saisie), "obPseudoSaisi() = « " + avant.m.saisie + " »");

console.log("\n  UN CHEVRON NE PEUT PLUS ENTRER DANS UN PSEUDO\n");
let ko = 0;
for (const [ok, nom, info] of controles) {
  if (!ok) ko++;
  console.log("  " + (ok ? "ok   " : "ECHEC") + " | " + nom + (info ? "   " + info : ""));
}
console.log("\n  " + (ko ? ko + " CONTROLE(S) EN ECHEC" : "les " + controles.length + " controles tiennent") + "\n");
process.exit(ko ? 1 : 0);
