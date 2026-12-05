/* © 2026 Magofeed — Tous droits réservés / All rights reserved.
   Titulaire des droits (mention légale) : Ilias Benabdellah. */

/* ══ SI UNE TRANCHE NE SE CHARGE PAS, LA PANNE DOIT SE VOIR ════════════════
   POURQUOI CET ESSAI EXISTE. Le bloc <script> de index.html est coupe en
   tranches app/*.js. Chaque tranche est une requete HTTP de plus, donc un 404
   de plus possible : une entree oubliee dans pages.yml, un nom de fichier mal
   tape, un cache a moitie renouvele. SEPT regles de outils/controle-deploiement
   .mjs empechent de livrer une tranche absente d'une des cinq listes. Elles ne
   disent rien de ce qui arrive si, malgre tout, le fichier manque EN LIGNE.

   LA MAUVAISE REPONSE SERAIT « ca ne peut pas arriver ». La bonne est de
   choisir des tranches dont l'absence est VISIBLE, et de le MESURER. Une
   tranche dont l'absence passe inapercue laisse l'utilisateur devant une app
   a moitie morte, sans un mot : le splash part, l'accueil s'affiche, et une
   moitie des gestes ne repond pas. C'est la pire panne possible pour Ilias,
   qui ne lit pas les journaux du navigateur.

   CE QUE CET ESSAI FAIT. Il construit deux fois le site dans un dossier
   jetable — une fois complet, une fois avec un 404 simule sur UNE tranche —
   et il exige qu'au second passage le filet de demarrage se montre. Il
   recommence pour CHAQUE tranche : une tranche ajoutee plus tard est donc
   mesuree automatiquement, sans rien a modifier ici.

   MESURE DU 05/12/2026, premiere tranche (app/90-demarrage.js, 444 lignes) :
     avec   __MAGO_BOOTED__ = true,  aucun panneau, accueil affiche, 0 erreur JS
     sans   __MAGO_BOOTED__ = false, PANNEAU VISIBLE a 20 s, langue retombee au
            francais, introduction reapparue, 0 erreur JS, 1 requete 404
   J'AVAIS DOUTE DE CE RESULTAT ET J'AVAIS TORT : un des trois appels a
   __magoBootOK() est reste dans index.html (l. 33655, dans la fonction qui
   ferme le splash) et j'en avais deduit que le demarrage serait marque reussi
   malgre l'absence. La mesure dit le contraire : sans la tranche, le splash ne
   se ferme jamais, donc cet appel ne tourne pas. Le raisonnement etait faux,
   la mesure a tranche. C'est exactement pour ca que cet essai existe plutot
   qu'un commentaire.

   AUCUN RESEAU : une route universelle refuse tout ce qui ne vient pas du
   serveur local, et l'essai compte ce qu'elle a refuse au lieu de le croire.

   IL EST LENT, ET C'EST ASSUME : le filet de demarrage se declenche a 20
   secondes, donc chaque passage dure une vingtaine de secondes. Avec une
   tranche, l'essai dure environ 50 s. Si le nombre de tranches devient grand,
   c'est ici qu'il faudra choisir un echantillon — et le DIRE, pas le taire.

   Lancer :  node outils/essai-tranche-absente.mjs
*/

import { createServer } from "node:http";
import { readFileSync, writeFileSync, mkdirSync, rmSync, cpSync, existsSync } from "node:fs";
import { join, extname, dirname } from "node:path";
import { tmpdir } from "node:os";
import { RACINE } from "./racine.mjs";
import { tranchesApp } from "./source-app.mjs";
import { ouvrirNavigateur } from "./navigateur.mjs";

const TRANCHES = tranchesApp(RACINE);
if (!TRANCHES.length) {
  console.log("\n  AUCUNE TRANCHE app/ POUR L'INSTANT");
  console.log("  Le code vit encore entierement dans index.html : cet essai n'a rien a mesurer.");
  console.log("  Il devient exigeant a la seconde ou une tranche apparait.\n");
  process.exit(0);
}

const TYPES = {
  ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8", ".json": "application/json; charset=utf-8",
  ".png": "image/png", ".jpg": "image/jpeg", ".svg": "image/svg+xml",
  ".webmanifest": "application/manifest+json", ".ico": "image/x-icon",
};

/* Le site, assemble comme pages.yml l'assemble : index.html, la coquille, les
   donnees, les icones, et les tranches. */
const BAC = join(tmpdir(), "magofeed-tranche-absente");
rmSync(BAC, { recursive: true, force: true });
mkdirSync(BAC, { recursive: true });
for (const f of ["index.html", "app.css", "sw.js", "manifest.json"]) {
  if (existsSync(join(RACINE, f))) cpSync(join(RACINE, f), join(BAC, f));
}
for (const d of ["data", "icons"]) {
  if (existsSync(join(RACINE, d))) cpSync(join(RACINE, d), join(BAC, d), { recursive: true });
}
for (const t of TRANCHES) {
  mkdirSync(dirname(join(BAC, t)), { recursive: true });
  cpSync(join(RACINE, t), join(BAC, t));
}

let CACHEE = null;             // la tranche que le serveur refuse, ou null
const PORT = 8143;
const srv = createServer((q, r) => {
  const u = decodeURIComponent(q.url.split("?")[0]).replace(/^\/+/, "");
  if (CACHEE && u === CACHEE) { r.writeHead(404); r.end("absent"); return; }
  try {
    const f = join(BAC, u === "" ? "index.html" : u);
    r.writeHead(200, { "content-type": TYPES[extname(f)] || "application/octet-stream" });
    r.end(readFileSync(f));
  } catch { r.writeHead(404); r.end("non"); }
});
await new Promise((ok) => srv.listen(PORT, ok));

const nav = await ouvrirNavigateur({ args: ["--no-sandbox"] });

async function ouvrir() {
  const ctx = await nav.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1 });
  const pg = await ctx.newPage();
  let refusees = 0, quatreCentQuatre = 0;
  await pg.route("**/*", (route) => {
    if (route.request().url().startsWith("http://127.0.0.1:" + PORT + "/")) return route.continue();
    refusees++; return route.abort();
  });
  pg.on("response", (r) => { if (r.status() === 404) quatreCentQuatre++; });
  const erreurs = [];
  pg.on("pageerror", (e) => erreurs.push(String(e.message).split("\n")[0]));
  await pg.addInitScript(() => { try { ["magoOnboard","magoob","magotuto","magoCoach"].forEach(function(k){localStorage.setItem(k,"1");}); } catch (e) {} });
  await pg.goto("http://127.0.0.1:" + PORT + "/index.html", { waitUntil: "load" });
  /* LE FILET SE DECLENCHE A 20 SECONDES : on attend 23, pas 5. Attendre moins
     rendrait cet essai vert pour une mauvaise raison. */
  await pg.waitForTimeout(23000);
  const etat = await pg.evaluate(() => {
    const t = document.body.innerText || "";
    return {
      booted: window.__MAGO_BOOTED__ === true,
      /* Le filet du haut de index.html annonce que l'app n'a pas demarre et
         propose de recharger. On cherche ce qu'il ECRIT, pas son identifiant. */
      panneau: /n'a pas réussi|pas reussi|Recharger|bloqué|bloque/i.test(t),
      ecran: (document.querySelector(".screen.on") || {}).id || "(aucun)",
      drinks: Array.isArray(window.DRINKS) ? window.DRINKS.length : -1,
    };
  });
  await ctx.close();
  return Object.assign(etat, { refusees, quatreCentQuatre, erreurs });
}

const etapes = [];
const dit = (nom, ok, info) => etapes.push([nom, !!ok, info || ""]);

CACHEE = null;
const complet = await ouvrir();
console.log("\n  SI UNE TRANCHE NE SE CHARGE PAS\n");
console.log("  site complet : __MAGO_BOOTED__=" + complet.booted + ", panneau=" + complet.panneau
  + ", ecran=" + complet.ecran + ", boissons=" + complet.drinks
  + ", 404=" + complet.quatreCentQuatre + ", erreurs JS=" + complet.erreurs.length);

dit("le site complet demarre", complet.booted === true,
    complet.booted ? "" : "l'essai ne mesure rien si meme le site complet ne demarre pas");
dit("et il n'affiche AUCUN panneau de panne", complet.panneau === false);
dit("aucune requete 404 sur le site complet", complet.quatreCentQuatre === 0,
    complet.quatreCentQuatre === 0 ? ""
      : complet.quatreCentQuatre + " 404 — une tranche manque deja dans le site assemble");
dit("aucune erreur JavaScript sur le site complet", complet.erreurs.length === 0,
    complet.erreurs.slice(0, 2).join(" | "));
dit("la coupure a bien refuse des requetes vers l'exterieur", complet.refusees > 0,
    complet.refusees + " refusees");

for (const t of TRANCHES) {
  CACHEE = t;
  const sans = await ouvrir();
  console.log("  sans " + t + " : __MAGO_BOOTED__=" + sans.booted + ", panneau=" + sans.panneau
    + ", 404=" + sans.quatreCentQuatre + ", erreurs JS=" + sans.erreurs.length);
  dit("le 404 sur " + t + " a bien eu lieu", sans.quatreCentQuatre > 0,
      sans.quatreCentQuatre + " 404 (sans ca, le reste de ce controle ne dit rien)");
  dit("sans " + t + ", la panne SE VOIT", sans.panneau === true,
      sans.panneau ? "" : "l'app s'affiche a moitie morte SANS un mot : choisis une autre frontiere, "
        + "ou fais en sorte que l'absence se voie");
  dit("sans " + t + ", le demarrage n'est PAS annonce reussi", sans.booted === false,
      sans.booted ? "__MAGO_BOOTED__ vaut true alors que la tranche manque" : "");
}

await nav.close();
srv.close();
rmSync(BAC, { recursive: true, force: true });

console.log("");
let ko = 0;
for (const [nom, ok, info] of etapes) {
  if (!ok) ko++;
  console.log("  " + (ok ? "ok   " : "ECHEC") + " | " + nom + (info ? "   " + info : ""));
}
/* UN ESSAI QUI N'A PAS TOURNE EN ENTIER DOIT LE DIRE : cinq controles sur le
   site complet, trois par tranche. */
const attendus = 5 + 3 * TRANCHES.length;
if (etapes.length !== attendus) {
  console.log("\n  ARRET : " + etapes.length + " controles pour " + TRANCHES.length
    + " tranche(s), il en faut " + attendus + " — cet essai n'a pas tourne en entier\n");
  process.exit(2);
}
console.log("\n  " + (ko ? ko + " ECHEC(S)" : "les " + etapes.length + " controles tiennent")
  + "   (" + TRANCHES.length + " tranche(s) mesuree(s))\n");
process.exit(ko ? 1 : 0);
