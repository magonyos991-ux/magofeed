/* © 2026 Magofeed — Tous droits réservés / All rights reserved.
   Titulaire des droits (mention légale) : Ilias Benabdellah. */

/* ══ LE CHINOIS, ECRAN PAR ECRAN, DANS UN VRAI NAVIGATEUR ══════════════════
   POURQUOI CET OUTIL EXISTE, ET CE QU'IL CORRIGE DANS MA PROPRE MESURE.

   Magofeed propose dix langues. Le selecteur offre le chinois. Mesure du
   05/12/2026 : data/i18n.js (LANGS, les 337 libelles courts lus par _tr())
   n'avait que SEPT cles chinoises. Toutes les autres langues etaient a 337.

   UNE SESSION PRECEDENTE AVAIT DECIDE QUE CE N'ETAIT PAS GRAVE, et son
   commentaire dans data/i18n.js dit pourquoi : « tout le reste passe par la
   table et la passe DOM », avec une mesure a l'appui — « sur 301 textes de
   l'accueil, il ne restait que des noms de produits ». J'ai verifie avant de
   rien changer, et elle avait raison POUR L'ACCUEIL : apres avoir ecrit les
   330 libelles manquants, le compteur de caracteres chinois de
   outils/essai-navigateur.mjs passe de 384 a 395. Onze caracteres.

   MAIS ELLE AVAIT TORT POUR LE RESTE, et c'est mesurable : sur les 330 cles
   sans chinois, 120 etaient effectivement rattrapees par la passe DOM (leur
   texte francais est une cle de data/textes.js traduite en chinois) et 210
   ne l'etaient PAS — 148 absentes de la table, 59 phrases a trou ({n}, {p} :
   la passe DOM remplace un noeud de texte entier, jamais un gabarit) et 2
   portant du HTML. Ces 210-la s'affichaient en francais, et pas sur
   l'accueil : dans les messages, les reglages, le profil d'un joueur, les
   points en attente, les rappels de chasse.

   CET OUTIL MESURE CE QUE LE COMPTEUR DE L'ACCUEIL NE VOIT PAS. Il ouvre
   l'app, passe en chinois, visite plusieurs ecrans et cherche, mot pour mot,
   les valeurs FRANCAISES de LANGS a l'ecran. Chaque occurrence est une phrase
   que l'utilisateur chinois lit en francais.

   AUCUN RESEAU. Une route universelle refuse tout ce qui ne vient pas du
   serveur local, et deux controles le verifient au lieu de le croire : le SDK
   Firebase ne doit pas s'etre charge, ET des requetes doivent avoir ete
   refusees. Sans ca, l'essai creerait un compte anonyme dans la base de
   PRODUCTION a chaque passage — c'est arrive, et c'est mesure dans
   outils/essai-navigateur.mjs.

   CE QUE CET ESSAI NE COUVRE PAS, ET IL FAUT LE SAVOIR. Il visite sept ecrans
   sans compte connecte et sans donnees : une conversation ouverte, le profil
   d'un autre joueur, les points en attente, les rappels de chasse ne sont pas
   atteignables ici. Contre-epreuve du 05/12 avec l'ancien data/i18n.js (sept
   cles chinoises) : il rougit et nomme TROIS libelles (msgRowSub,
   msgOfflineSub, msgOfflineT), pas les 210 que la mesure statique trouve. Il
   prouve donc que le mecanisme mord et il attrapera une regression sur ces
   ecrans-la ; la preuve large reste la mesure statique de
   outils/verifier-textes.mjs, qui compare les 337 cles dans les dix langues.

   Lancer :  node outils/essai-chinois.mjs
*/

import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { readFileSync } from "node:fs";
import { extname, join } from "node:path";
import { createContext, runInContext } from "node:vm";
import { RACINE } from "./racine.mjs";
import { ouvrirNavigateur } from "./navigateur.mjs";

const TYPES = {
  ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8", ".json": "application/json; charset=utf-8",
  ".png": "image/png", ".jpg": "image/jpeg", ".svg": "image/svg+xml",
  ".webmanifest": "application/manifest+json", ".ico": "image/x-icon",
};

/* Les valeurs francaises de LANGS, lues sur le disque : c'est la liste exacte
   de ce que _tr() peut rendre en francais faute de traduction. */
function valeursFrancaises() {
  const bac = { window: {} };
  createContext(bac);
  runInContext(readFileSync(join(RACINE, "data/i18n.js"), "utf8"), bac);
  const L = bac.window.LANGS || bac.LANGS;
  if (!L || !L.fr) return null;
  /* On ecarte ce qui ne peut pas servir de preuve :
       - les gabarits ({n}, {p}) : a l'ecran ils sont deja substitues ;
       - ce qui porte du HTML : jamais un noeud de texte simple ;
       - les chaines de moins de 5 caracteres : « en », « vu », « (moi) »
         apparaissent dans trop de mots pour qu'une occurrence prouve quoi que
         ce soit ;
       - ce qui ne contient aucune lettre accentuee NI espace : un mot nu comme
         « Scanner » ou « Points » est le meme en anglais et se retrouve dans
         des noms de produits. */
  return Object.keys(L.fr)
    .map((k) => ({ cle: k, fr: String(L.fr[k]) }))
    .filter((x) => !/\{[a-zA-Z]+\}/.test(x.fr))
    .filter((x) => !/<[a-z]/i.test(x.fr))
    .filter((x) => x.fr.length >= 5)
    .filter((x) => /[àâäéèêëîïôöùûüçœ]/i.test(x.fr) || x.fr.indexOf(" ") !== -1);
}

const ATTENDUES = valeursFrancaises();
if (!ATTENDUES || ATTENDUES.length < 100) {
  console.error("ARRET : " + (ATTENDUES ? ATTENDUES.length : 0)
    + " valeurs francaises retenues dans data/i18n.js — cet outil ne mesure pas ce qu'il croit");
  process.exit(2);
}

const PORT = 8137;
const srv = createServer(async (q, r) => {
  try {
    const u = decodeURIComponent(q.url.split("?")[0]);
    const f = join(RACINE, u === "/" ? "/index.html" : u);
    const b = await readFile(f);
    r.writeHead(200, { "content-type": TYPES[extname(f)] || "application/octet-stream" });
    r.end(b);
  } catch { r.writeHead(404); r.end("non"); }
});
await new Promise((ok) => srv.listen(PORT, ok));

/* ouvrirNavigateur rend le NAVIGATEUR, pas un objet : ses options sont celles
   du lancement, pas celles du contexte. Le gabarit du telephone se pose donc
   sur le contexte, juste apres. */
const nav = await ouvrirNavigateur({ args: ["--no-sandbox"] });
const ctx = await nav.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1 });
const pg = await ctx.newPage();

/* LA COUPURE, ET SON COMPTEUR. Un essai qui promet « aucun reseau » doit
   pouvoir le prouver : on compte ce qui a ete refuse. */
let refusees = 0;
await pg.route("**/*", (route) => {
  if (route.request().url().startsWith("http://127.0.0.1:" + PORT + "/")) return route.continue();
  refusees++; return route.abort();
});

const erreurs = [];
pg.on("pageerror", (e) => erreurs.push(String(e.message).split("\n")[0]));
await pg.addInitScript(() => { try { ["magoOnboard","magoob","magotuto","magoCoach"].forEach(function(k){localStorage.setItem(k,"1");}); } catch (e) {} });
await pg.goto("http://127.0.0.1:" + PORT + "/index.html", { waitUntil: "load" });
await pg.waitForTimeout(2200);

const r = await pg.evaluate(async (attendues) => {
  const pause = (ms) => new Promise((ok) => setTimeout(ok, ms));
  const out = { ecrans: [], sdk: typeof window.fbMesConversations === "function", han: 0 };
  try { setLang("zh"); } catch (e) { out.erreurLangue = String(e && e.message); }
  await pause(900);

  /* Les ecrans qu'un utilisateur traverse vraiment. On ne force rien : si un
     ecran ne s'ouvre pas, on le dit au lieu de compter zero. */
  const ECRANS = ["home", "search", "scan", "discover", "profile", "settings", "messages"];
  for (const e of ECRANS) {
    let ouvert = false;
    try { navTo(e); ouvert = true; } catch (err) { /* ecran absent */ }
    await pause(420);
    const t = document.body.innerText || "";
    const vues = attendues.filter((x) => t.indexOf(x.fr) !== -1);
    out.ecrans.push({
      nom: e, ouvert: ouvert,
      actif: (document.querySelector(".screen.on") || {}).id || "?",
      caracteres: t.length,
      han: (t.match(/[一-鿿]/g) || []).length,
      francais: vues.map((x) => x.cle),
    });
  }
  out.han = out.ecrans.reduce((a, b) => a + b.han, 0);
  try { setLang("fr"); } catch (e) {}
  await pause(500);
  return out;
}, ATTENDUES);

await nav.close();
srv.close();

const etapes = [];
const dit = (nom, ok, info) => etapes.push([nom, !!ok, info || ""]);

console.log("\n  LE CHINOIS, ECRAN PAR ECRAN");
console.log("  " + ATTENDUES.length + " libelles francais de data/i18n.js cherches mot pour mot\n");
const toutes = new Set();
for (const e of r.ecrans) {
  for (const c of e.francais) toutes.add(c);
  console.log("  " + e.nom.padEnd(10) + (e.ouvert ? "" : "(non ouvert) ")
    + String(e.caracteres).padStart(6) + " caracteres, " + String(e.han).padStart(4) + " chinois, "
    + String(e.francais.length).padStart(3) + " libelle(s) francais"
    + (e.actif !== ("s-" + e.nom) ? "   ecran actif : " + e.actif : ""));
}
const liste = [...toutes];
console.log("\n  libelles francais vus au moins une fois : " + liste.length
  + (liste.length ? "\n     " + liste.slice(0, 24).join(", ") + (liste.length > 24 ? " …" : "") : ""));

dit("l'essai a bien ouvert des ecrans", r.ecrans.filter((e) => e.ouvert).length >= 5,
    r.ecrans.filter((e) => e.ouvert).length + " ecran(s) ouvert(s) sur " + r.ecrans.length);
dit("le chinois s'affiche vraiment", r.han > 300, r.han + " caracteres chinois sur tous les ecrans");
dit("l'essai n'a pas touche la production (le SDK Firebase ne s'est pas charge)", r.sdk === false);
dit("et la coupure a bien refuse des requetes vers l'exterieur", refusees > 0,
    refusees + " requetes refusees");
dit("aucune erreur JavaScript", erreurs.length === 0,
    erreurs.length ? erreurs.slice(0, 3).join(" | ") : "");

/* ══ LE CRAN ══════════════════════════════════════════════════════════════
   Mesure du 05/12/2026, apres l'ecriture des 330 libelles chinois : ZERO
   libelle francais de data/i18n.js reste a l'ecran en chinois. Le cran est
   donc a zero et doit y rester. Un libelle ajoute sans sa traduction
   chinoise se montrera ici, nomme par sa cle. */
const CRAN = 0;
if (liste.length > CRAN) {
  dit("aucun libelle francais ne reste a l'ecran en chinois", false,
      liste.length + " libelle(s) — cran : " + CRAN + " ; traduis-les dans data/i18n.js");
} else if (liste.length < CRAN) {
  dit("aucun libelle francais ne reste a l'ecran en chinois", false,
      "il n'en reste que " + liste.length + " : abaisse le cran a " + liste.length + " dans cet outil");
} else {
  dit("aucun libelle francais ne reste a l'ecran en chinois", true, "cran : " + CRAN);
}

console.log("");
let ko = 0;
for (const [nom, ok, info] of etapes) {
  if (!ok) ko++;
  console.log("  " + (ok ? "ok   " : "ECHEC") + " | " + nom + (info ? "   " + info : ""));
}
if (etapes.length < 6) {
  console.log("\n  ARRET : " + etapes.length + " controles seulement — cet essai n'a pas tourne en entier\n");
  process.exit(2);
}
console.log("\n  " + (ko ? ko + " ECHEC(S)" : "les " + etapes.length + " controles tiennent") + "\n");
process.exit(ko ? 1 : 0);
