/* ══ OUVRIR UN NAVIGATEUR, OU QUE L'ON SOIT ════════════════════════════════
   POURQUOI CE FICHIER EXISTE. Deux essais d'honnetete des ecrans —
   essai-affirmations et essai-alerte-admin — importaient Playwright par un
   chemin ecrit en dur :

       /opt/node22/lib/node_modules/playwright/index.js
       executablePath: "/opt/pw-browsers/chromium"

   Ces deux chemins n'existent que dans le conteneur de developpement. Sur un
   runner GitHub, l'import echoue avant la premiere ligne utile. C'est une des
   raisons pour lesquelles ces essais ne tournaient dans AUCUN workflow : on
   ne peut pas brancher au deploiement un controle qui ne demarre que sur une
   machine. Le meme defaut que les chemins « /home/user/magofeed » ecrits en
   dur dans les autres outils.

   Ici : on essaie les emplacements possibles, et on ne force l'executable que
   s'il est vraiment la. Partout ailleurs, Playwright trouve son navigateur
   tout seul. */
import { existsSync, readdirSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";

const EMPLACEMENTS = [
  "/opt/node22/lib/node_modules/playwright/index.js",   // conteneur de dev
  "playwright"                                          // npm install playwright
];
const CHROMIUM_PREINSTALLE = "/opt/pw-browsers/chromium";

export async function playwright() {
  let derniere = null;
  for (const emplacement of EMPLACEMENTS) {
    try {
      const m = await import(emplacement);
      const pw = m.default && m.default.chromium ? m.default : m;
      if (pw && pw.chromium) return pw;
    } catch (e) { derniere = e; }
  }
  throw new Error("Playwright introuvable. Essaye « npm install playwright » — "
    + String((derniere && derniere.message) || derniere));
}

/* ══ LE VRAI CHROMIUM, PAS LE « HEADLESS SHELL » ═══════════════════════════
   CE QUI S'EST PASSE LE 28/11 AU SOIR. Les essais d'ecran venaient d'entrer
   dans le gate. En local ils passaient (95/95), en CI ils rendaient 91/95 :
   trois controles tombaient, tous sur des branches que le diagnostic n'atteint
   que si la permission des notifications est accordee. A l'ecran, le CI lisait
   « Etat : denied » apres un grantPermissions pourtant reussi.

   LA CAUSE. Depuis Playwright 1.49, « chromium.launch() » sans affichage lance
   par defaut le « Chromium Headless Shell » — un binaire allege qui
   n'implemente pas l'API des permissions. grantPermissions n'y a donc aucun
   effet, en silence. Ce conteneur-ci porte le VRAI Chromium a
   /opt/pw-browsers/chromium, d'ou l'ecart entre les deux machines. Reproduit
   en pointant executablePath sur le headless shell : 91/95, exactement les
   trois memes controles.

   ON CHERCHE DONC LE BINAIRE, PAS UN CANAL. « channel: "chromium" » ferait
   l'affaire sur les versions recentes, mais son sens a change entre versions
   et on ne peut pas le verifier depuis une machine qui n'a pas celle du
   runner. Un chemin de fichier, lui, se verifie : existsSync. L'ordre est
   explicite, et le dernier recours est dit a voix haute — un essai qui mesure
   moins sans le dire est exactement ce que ce depot passe ses journees a
   retirer. */
const CANDIDATS_CHROMIUM = [
  () => process.env.MAGO_CHROMIUM,
  () => CHROMIUM_PREINSTALLE,                       // ce conteneur de dev
  () => chercherDansLeCache()                       // un runner GitHub
];

/* Dans le cache de Playwright : un dossier « chromium-<revision> », puis
   « chrome-linux64 » ou « chrome-linux », puis « chrome ». On prend la
   revision la plus haute, et on ecarte explicitement les dossiers
   « chromium_headless_shell- », qui portent le binaire allege. */
function chercherDansLeCache() {
  const base = process.env.PLAYWRIGHT_BROWSERS_PATH
    || join(homedir(), ".cache", "ms-playwright");
  let noms = [];
  try { noms = readdirSync(base); } catch (e) { return null; }
  const revs = noms
    .filter((n) => /^chromium-\d+$/.test(n))
    .map((n) => ({ n: n, r: Number(n.split("-")[1]) }))
    .sort((a, b) => b.r - a.r);
  for (const { n } of revs) {
    for (const d of ["chrome-linux64", "chrome-linux"]) {
      const c = join(base, n, d, "chrome");
      if (existsSync(c)) return c;
    }
  }
  return null;
}

export async function ouvrirNavigateur(options) {
  const pw = await playwright();
  const opts = Object.assign({}, options || {});
  if (!opts.executablePath && !opts.channel) {
    for (const trouver of CANDIDATS_CHROMIUM) {
      let c = null;
      try { c = trouver(); } catch (e) { c = null; }
      if (c && existsSync(c)) { opts.executablePath = c; break; }
    }
  }
  if (!opts.executablePath && !opts.channel) {
    console.warn("ATTENTION : aucun Chromium complet trouve (ni MAGO_CHROMIUM, ni "
      + "/opt/pw-browsers/chromium, ni le cache de Playwright). Playwright va lancer son "
      + "navigateur par defaut, qui peut etre le « headless shell » : les controles qui "
      + "dependent d'une permission de notification ne mesureront alors rien. "
      + "Remede : npx playwright install chromium");
  }
  return sansServiceWorker(await pw.chromium.launch(opts));
}

/* ══ LE SERVICE WORKER EST BLOQUE, SAUF SI L'ESSAI LE DEMANDE (T-008) ═══════
   page.route ne voit PAS les requetes d'un service worker. Des que sw.js
   prenait la main, un essai qui posait « tout refuser » laissait donc partir
   les vignettes et les bibliotheques vers Internet, sans le savoir. Mesure du
   21/12/2026, un mandataire compteur devant chaque essai : 37 essais et le
   controle avant mise en ligne le laissaient naitre, 13 d'entre eux sortaient
   ainsi pour de vrai (sans compter essai-retour, qui laisse le reseau ouvert
   expres). Sur un runner au reseau ouvert, l'essai pouvait meme recevoir le
   vrai Leaflet et jouer une autre scene que celle qu'on croit.

   POURQUOI ICI et pas dans chaque essai : dix-neuf l'ecrivaient deja un par
   un, les autres l'avaient oublie. Tous les essais ouvrent leur navigateur par
   cette fonction ; le defaut pose ici vaut pour ceux d'aujourd'hui et pour les
   suivants. Celui qui eprouve le service worker ecrit serviceWorkers: "allow"
   et s'inscrit dans la liste de controle-deploiement.mjs.

   On enveloppe les DEUX portes : newPage() ne doit pas dependre de la facon
   dont Playwright l'ecrit en interne. Preuve : outils/essai-sans-service-worker.mjs. */
function sansServiceWorker(nav) {
  for (const porte of ["newContext", "newPage"]) {
    const dOrigine = nav[porte].bind(nav);
    nav[porte] = (options) => dOrigine(Object.assign({ serviceWorkers: "block" }, options || {}));
  }
  return nav;
}

/* LA PERMISSION EST-ELLE VRAIMENT ACCORDEE ? A appeler apres grantPermissions,
   avant tout controle qui en depend. Rend true ou false, sans rien affirmer.
   Sans cela, un mauvais navigateur fait tomber trois controles sans rapport
   apparent, et on cherche le defaut dans l'application. */
export async function permissionAccordee(pg) {
  try {
    return await pg.evaluate(() => (typeof Notification !== "undefined")
      && Notification.permission === "granted");
  } catch (e) { return false; }
}
