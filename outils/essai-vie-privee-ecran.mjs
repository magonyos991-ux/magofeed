/* © 2026 Magofeed — Tous droits réservés / All rights reserved.
   Titulaire des droits (mention légale) : Ilias Benabdellah. */

/* ══ L'ECRAN CONFIDENTIALITE DOIT DIRE CE QUE LA BASE PUBLIE ══════════════
   CE QUI ETAIT FAUX, MESURE LE 06/12/2026 SUR L'EMULATEUR FIRESTORE. L'ecran
   affirmait que les « chasses » partagees sont « le seul endroit public ».
   Elles ne le sont pas : /discoveries est `allow read: if true` et porte
   byPseudo (le pseudo en clair) plus foundIn (les magasins), et /stores est
   lui aussi public — un visiteur SANS AUCUN COMPTE remonte donc « Alice » vers
   « Delhaize Ixelles » avec ses coordonnees exactes. Un compte BLOQUE par
   Alice lit la meme chose, et ca reste apres suppression du compte. Idem pour
   les cinq derniers gestes du profil public.

   CE QUE CET ESSAI MESURE. Que l'ecran porte les trois puces (Position GPS
   corrigee, Trouvailles, Profil public), que la phrase fausse a disparu, et
   que les trois sont TRADUITES quand le telephone n'est pas en francais —
   sinon la correction ne profite qu'aux francophones.

   IL SERT LE SITE ALLEGE, un fichier de langue par langue comme en ligne :
   c'est la seule facon de voir la vraie passe de traduction, et c'est la lecon
   de essai-entete-traduite, dont la premiere version servait le depot tel quel
   et restait verte pour rien.

   PASSAGE TEMOIN : on remet la phrase fausse dans une copie et on verifie que
   l'essai rougit.

   AUCUN RESEAU NE SORT. */
import { createServer } from "node:http";
import { readFile, mkdir, cp, rm } from "node:fs/promises";
import { existsSync } from "node:fs";
import { extname, join, dirname } from "node:path";
import { tmpdir } from "node:os";
import { execFileSync } from "node:child_process";
import { RACINE } from "./racine.mjs";
import { ouvrirNavigateur } from "./navigateur.mjs";
import { tranchesApp, texteApp } from "./source-app.mjs";

const R = process.env.MAGO_RACINE || RACINE;
const PORT = 8171;
const BAC = join(tmpdir(), "mago-vie-privee-" + process.pid);
const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8", ".json": "application/json; charset=utf-8",
  ".png": "image/png", ".jpg": "image/jpeg", ".svg": "image/svg+xml", ".ico": "image/x-icon" };

/* Les trois marqueurs francais qu'on cherche a l'ecran. */
const MARQUEURS = {
  gps: "11 km du nord au sud et 7 km d'est en ouest",
  trouvailles: "la fiche appartient à la communauté",
  profil: "Bloquer quelqu'un ne lui en ferme pas la lecture",
};
const PHRASE_FAUSSE = "qui sont le seul endroit public";

let ok = 0, rouge = 0;
const dit = (bon, quoi) => { if (bon) { ok++; console.log("  ok    " + quoi); } else { rouge++; console.log("  ROUGE " + quoi); } };

/* ── 1. l'app elle-meme porte bien les trois puces ──
   On lit l'app RECOLLEE (texteApp), pas index.html : le jour ou ce code
   partirait dans une tranche app/, une lecture directe cesserait de le voir
   SANS ROUGIR — elle compterait simplement moins. */
const html = texteApp(R);
for (const [nom, m] of Object.entries(MARQUEURS)) {
  dit(html.indexOf(m) !== -1, "1" + nom[0] + "  index.html porte la puce « " + nom + " »");
}
dit(html.indexOf(PHRASE_FAUSSE) === -1, "1z  et la phrase « " + PHRASE_FAUSSE + " » a disparu");

/* ── 2. le site allege, un fichier par langue ──
   On recopie le depot dans un bac jetable (les tranches app/ comprises :
   sans elles l'app ne demarre pas), puis on l'allege comme la mise en ligne
   le fait. alleger-site.mjs TRAVAILLE SUR PLACE, donc jamais sur le depot. */
await rm(BAC, { recursive: true, force: true });
await mkdir(BAC, { recursive: true });
for (const f of ["index.html", "app.css", "sw.js", "manifest.json"]) {
  try { await cp(join(R, f), join(BAC, f)); } catch (e) { /* facultatif */ }
}
for (const t of tranchesApp(R)) {
  await mkdir(join(BAC, dirname(t)), { recursive: true });
  await cp(join(R, t), join(BAC, t));
}
for (const d of ["data", "icons"]) {
  try { await cp(join(R, d), join(BAC, d), { recursive: true }); } catch (e) {}
}
execFileSync(process.execPath, [join(R, "outils/alleger-site.mjs"), BAC], { stdio: "pipe" });
if (!existsSync(join(BAC, "data", "textes.ar.js"))) {
  console.log("\n  ARRET : l'allegement n'a pas produit data/textes.ar.js"
    + " — cet essai ne mesure pas ce qu'il croit\n");
  process.exit(2);
}
const indexVrai = await readFile(join(BAC, "index.html"), "utf8");
const indexFaux = indexVrai.replace(
  "Le seul endroit où ta POSITION devient publique, ce sont les « chasses » partagées :",
  "et pour les « chasses » partagées, " + PHRASE_FAUSSE + ",");
dit(indexFaux !== indexVrai, "2a  temoin : la phrase fausse a pu etre remise dans la copie");

let TEMOIN = false;
const srv = createServer(async (q, r) => {
  const u = decodeURIComponent(q.url.split("?")[0]);
  const chemin = u === "/" ? "index.html" : u.replace(/^\//, "");
  if (chemin === "index.html") {
    r.writeHead(200, { "content-type": TYPES[".html"] }); r.end(TEMOIN ? indexFaux : indexVrai); return;
  }
  try { const b = await readFile(join(BAC, chemin));
    r.writeHead(200, { "content-type": TYPES[extname(chemin)] || "application/octet-stream" }); r.end(b);
  } catch { r.writeHead(404); r.end("non"); }
});
await new Promise((o) => srv.listen(PORT, o));

async function lireEcran(langue, temoin) {
  TEMOIN = temoin;
  const nav = await ouvrirNavigateur({ args: ["--no-sandbox"] });
  const ctx = await nav.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1 });
  const pg = await ctx.newPage();
  await pg.route("**/*", (route) =>
    route.request().url().startsWith("http://127.0.0.1:" + PORT + "/") ? route.continue() : route.abort());
  const erreurs = [];
  pg.on("pageerror", (e) => erreurs.push(String(e.message).split("\n")[0]));
  await pg.addInitScript((lg) => {
    try {
      ["magoOnboard", "magoob", "magotuto", "magoCoach"].forEach((k) => localStorage.setItem(k, "1"));
      if (lg) localStorage.setItem("magolang", lg);
    } catch (e) {}
  }, langue);
  await pg.goto("http://127.0.0.1:" + PORT + "/index.html", { waitUntil: "load" });
  await pg.waitForFunction(() => Array.isArray(window.DRINKS) && window.DRINKS.length > 0, null, { timeout: 60000 });
  /* L'ecran se pose apres une minuterie de 140 ms (voir _showRaw) : on appelle
     puis on attend, au lieu de lire dans le meme tour. */
  await pg.evaluate(() => { try { show("privacy"); } catch (e) {} });
  await pg.waitForTimeout(1200);
  await pg.evaluate(() => { try { traduirePage(); } catch (e) {} });
  await pg.waitForTimeout(400);
  const vu = await pg.evaluate(() => {
    const el = document.getElementById("s-privacy");
    return {
      texte: ((el && el.innerText) || "").replace(/\s+/g, " "),
      ecran: (document.querySelector(".screen.on") || {}).id || "?",
      langue: window.curLang,
    };
  });
  await nav.close();
  return { ...vu, erreurs };
}

/* ── 3. en francais ── */
const fr = await lireEcran("fr", false);
dit(fr.ecran === "s-privacy", "3a  l'ecran Confidentialite est bien affiche (" + fr.ecran + ")");
for (const [nom, m] of Object.entries(MARQUEURS)) {
  dit(fr.texte.indexOf(m) !== -1, "3" + nom[0] + "  la puce « " + nom + " » est a l'ecran en francais");
}
dit(fr.texte.indexOf(PHRASE_FAUSSE) === -1, "3z  la phrase fausse n'est plus a l'ecran");

/* ── 4. en arabe : les trois puces doivent etre traduites ── */
const ar = await lireEcran("ar", false);
dit(ar.langue === "ar", "4a  l'app est bien en arabe (" + ar.langue + ")");
for (const [nom, m] of Object.entries(MARQUEURS)) {
  dit(ar.texte.indexOf(m) === -1, "4" + nom[0] + "  la puce « " + nom + " » n'est PLUS en francais en arabe");
}
/* Et elle n'est pas simplement absente : un mot arabe propre a chaque puce. */
const ARABE = { gps: "المطاردات", trouvailles: "المجتمع", profil: "حجب" };
for (const [nom, m] of Object.entries(ARABE)) {
  dit(ar.texte.indexOf(m) !== -1, "5" + nom[0] + "  et elle est bien PRESENTE en arabe (puce « " + nom + " »)");
}
dit(ar.erreurs.length === 0, "5z  aucune erreur JavaScript" + (ar.erreurs.length ? " — " + ar.erreurs[0].slice(0, 60) : ""));

/* ── 6. PASSAGE TEMOIN ── */
const faux = await lireEcran("fr", true);
dit(faux.texte.indexOf(PHRASE_FAUSSE) !== -1,
  "6a  temoin : avec la phrase fausse remise, l'essai la VOIT — il sait rougir");

srv.close();
await rm(BAC, { recursive: true, force: true });
console.log("\n  " + ok + "/" + (ok + rouge) + " controles\n");
process.exit(rouge ? 1 : 0);
