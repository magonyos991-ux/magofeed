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
import { existsSync } from "node:fs";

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

export async function ouvrirNavigateur(options) {
  const pw = await playwright();
  const opts = Object.assign({}, options || {});
  if (!opts.executablePath && existsSync(CHROMIUM_PREINSTALLE)) {
    opts.executablePath = CHROMIUM_PREINSTALLE;
  }
  return pw.chromium.launch(opts);
}
