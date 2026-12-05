/* © 2026 Magofeed — Tous droits réservés / All rights reserved.
   Titulaire des droits (mention légale) : Ilias Benabdellah. */

/* ══ L'EN-TETE DE L'ACCUEIL DOIT PARLER LA LANGUE DU TELEPHONE ═════════════
   POURQUOI CET ESSAI EXISTE. Le 05/12/2026, sur le site PUBLIE, un telephone
   en arabe affichait un accueil entierement arabe — sauf deux lignes :
   l'en-tete disait « Bonsoir, Lynx Eclair 500 » et la ligne des compteurs
   « 8 du jour · 4450 en tout ». curLang valait pourtant « ar », LANGS.ar
   portait la salutation arabe, et tr() rendait l'arabe. Rappeler les deux
   fonctions a la main reparait tout de suite : c'etait un probleme d'ordre.

   AUCUN GARDE-FOU NE POUVAIT L'ATTRAPER, et c'est le vrai sujet.
   outils/essai-chinois.mjs verifie qu'aucun libelle francais ne reste a
   l'ecran, et il etait vert : sa liste de libelles vient des valeurs
   francaises de la table, or ces deux textes-la portent des valeurs DEJA
   substituees (un pseudo, « 8 », « 4450 »). Ils ne ressemblent a aucune
   entree. C'est aussi pour ca que traduirePage() passe a cote.

   CE QUE L'ESSAI FAIT. Il ouvre l'app avec un navigateur en arabe, puis en
   chinois, et exige que CES DEUX ELEMENTS PRECIS ne portent plus de mot
   latin (hors le pseudo, qui est un nom propre et reste tel quel). Puis il
   sert la page une seconde fois avec les deux rappels retires de setLang —
   l'app d'AVANT — et exige d'y retrouver le defaut. Sans ce second passage,
   l'essai serait vert meme si le correctif disparaissait.

   IL SERT LE SITE ALLEGE, PAS LE DEPOT, ET C'EST LA TOUTE L'HISTOIRE.
   Premiere version de cet essai : servir le depot tel quel. Le passage
   temoin etait VERT, donc l'essai ne mesurait rien. La raison est dans
   assurerLangue (index.html l. 8368) : tant que data/textes.js porte les dix
   langues, la fonction trouve la traduction sur place et rend la main
   IMMEDIATEMENT — aucune course possible. En production, alleger-site.mjs
   decoupe la table en un fichier par langue, et il faut aller le CHERCHER.
   C'est ce chargement-la qui laissait l'en-tete se dessiner en francais.
   On construit donc le site comme la mise en ligne le construit, et on
   RALENTIT le fichier de langue de 700 ms, comme le ferait un telephone sur
   un vrai reseau. Sans ce retard, le defaut ne se reproduit pas et l'essai
   se declarerait vert a tort.

   AUCUN RESEAU : une route universelle refuse tout ce qui ne vient pas du
   serveur local, et l'essai compte ce qu'elle a refuse. */
import { createServer } from "node:http";
import { readFile, mkdir, cp, writeFile, rm } from "node:fs/promises";
import { execFileSync } from "node:child_process";
import { tmpdir } from "node:os";
import { extname, join, dirname } from "node:path";
import { RACINE } from "./racine.mjs";
import { ouvrirNavigateur } from "./navigateur.mjs";
import { texteApp, tranchesApp } from "./source-app.mjs";

const R = process.env.MAGO_RACINE || RACINE;
const PORT = 8171;
const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8", ".json": "application/json; charset=utf-8",
  ".png": "image/png", ".jpg": "image/jpeg", ".svg": "image/svg+xml", ".ico": "image/x-icon" };

/* L'ANCRE DU CORRECTIF, cherchee dans l'app ENTIERE puis situee dans le
   fichier qui la porte — index.html aujourd'hui, une tranche app/ demain. */
const ANCRE = '  try{ if(typeof updateGreeting==="function")updateGreeting(); }catch(e){}\n'
  + '  try{ if(typeof renderTrends==="function")renderTrends(); }catch(e){}';
if (texteApp(R).indexOf(ANCRE) === -1) {
  console.log("\n  ARRET : les deux rappels de setLang sont introuvables dans l'app"
    + " — cet essai ne mesure pas ce qu'il croit\n");
  process.exit(2);
}
let PORTEUR = "index.html";
for (const t of ["index.html", ...tranchesApp(R)]) {
  if ((await readFile(join(R, t), "utf8")).indexOf(ANCRE) !== -1) { PORTEUR = t; break; }
}

/* ── DEUX SITES ALLEGES, comme la mise en ligne les construit ────────────── */
const BAC = join(tmpdir(), "mago-entete-" + process.pid);
async function batir(sansRappel) {
  const d = join(BAC, sansRappel ? "avant" : "apres");
  await mkdir(d, { recursive: true });
  for (const f of ["index.html", "app.css", "sw.js", "manifest.json"]) {
    try { await cp(join(R, f), join(d, f)); } catch (e) { /* facultatif */ }
  }
  for (const t of tranchesApp(R)) {
    await mkdir(join(d, dirname(t)), { recursive: true });
    await cp(join(R, t), join(d, t));
  }
  for (const dossier of ["data", "icons"]) {
    try { await cp(join(R, dossier), join(d, dossier), { recursive: true }); } catch (e) {}
  }
  if (sansRappel) {
    const f = join(d, PORTEUR);
    await writeFile(f, (await readFile(f, "utf8")).replace(ANCRE, ""));
  }
  execFileSync(process.execPath, [join(R, "outils/alleger-site.mjs"), d], { stdio: "pipe" });
  return d;
}
await rm(BAC, { recursive: true, force: true });
const SITES = { apres: await batir(false), avant: await batir(true) };
/* L'allegement a-t-il bien produit un fichier par langue ? Sinon la course
   que cet essai cherche n'existe pas, et il ne mesure rien. */
let langueAPart = true;
try { await readFile(join(SITES.apres, "data", "textes.ar.js")); }
catch (e) { langueAPart = false; }
if (!langueAPart) {
  console.log("\n  ARRET : alleger-site n'a pas produit data/textes.ar.js —"
    + " le chargement de langue ne sera pas asynchrone, cet essai ne mesure rien\n");
  process.exit(2);
}

let SANS_RAPPEL = false;
let languesRalenties = 0;
const srv = createServer(async (q, r) => {
  const u = decodeURIComponent(q.url.split("?")[0]);
  const racine = SANS_RAPPEL ? SITES.avant : SITES.apres;
  /* LE SEUL FICHIER RALENTI : celui de la langue. 700 ms, l'ordre de grandeur
     d'un telephone sur un reseau mediocre. */
  if (/\/data\/textes\.[a-z]{2}\.js$/.test(u)) {
    languesRalenties++;
    await new Promise((ok) => setTimeout(ok, 700));
  }
  try { const b = await readFile(join(racine, u === "/" ? "index.html" : u.replace(/^\//, "")));
    r.writeHead(200, { "content-type": TYPES[extname(u)] || "application/octet-stream" }); r.end(b);
  } catch { r.writeHead(404); r.end("non"); }
});
await new Promise((ok) => srv.listen(PORT, ok));

async function lire(locale, sansRappel) {
  SANS_RAPPEL = sansRappel;
  const nav = await ouvrirNavigateur({ args: ["--no-sandbox"] });
  const ctx = await nav.newContext({ viewport: { width: 390, height: 844 }, locale, deviceScaleFactor: 1 });
  const pg = await ctx.newPage();
  let refusees = 0;
  await pg.route("**/*", (route) => {
    if (route.request().url().startsWith("http://127.0.0.1:" + PORT + "/")) return route.continue();
    refusees++; return route.abort();
  });
  const erreurs = [];
  pg.on("pageerror", (e) => erreurs.push(String(e.message).split("\n")[0]));
  await pg.addInitScript(() => {
    try { ["magoOnboard", "magoob", "magotuto", "magoCoach"].forEach((k) => localStorage.setItem(k, "1")); } catch (e) {}
    /* UN PSEUDO CONNU, pour que la salutation francaise prenne sa branche
       « avec prenom » — celle qui etait affichee le jour du constat. */
    try { localStorage.setItem("magoPseudo", "Lynx"); } catch (e) {}
  });
  await pg.goto("http://127.0.0.1:" + PORT + "/index.html", { waitUntil: "load" });
  await pg.waitForFunction(() => Array.isArray(window.DRINKS) && window.DRINKS.length > 0, null, { timeout: 60000 });
  await pg.waitForTimeout(2600);
  const e = await pg.evaluate(() => {
    const txt = (id) => ((document.getElementById(id) || {}).textContent || "").trim();
    return { langue: window.curLang, salutation: txt("t-greeting"), compteurs: txt("home-count") || txt("trend-count") || "" };
  });
  await nav.close();
  return { ...e, refusees, erreurs };
}

/* « Lynx » est le pseudo : c'est un nom propre, il reste tel quel dans toutes
   les langues. On cherche donc un mot latin QUI N'EST PAS lui. */
const motLatinEtranger = (s) => (String(s).match(/[A-Za-zÀ-ÿ]{3,}/g) || []).filter((m) => m !== "Lynx");

const ar = await lire("ar", false);
const zh = await lire("zh", false);
const arAvant = await lire("ar", true);
srv.close();
await rm(BAC, { recursive: true, force: true });

const controles = [];
const dit = (nom, ok, info) => controles.push([ok, nom, info || ""]);
dit("en arabe, l'app est bien en arabe", ar.langue === "ar", "curLang=" + ar.langue);
dit("en arabe, la salutation n'a plus de mot francais",
  motLatinEtranger(ar.salutation).length === 0, "« " + ar.salutation + " »");
dit("en chinois, l'app est bien en chinois", zh.langue === "zh", "curLang=" + zh.langue);
dit("en chinois, la salutation n'a plus de mot francais",
  motLatinEtranger(zh.salutation).length === 0, "« " + zh.salutation + " »");
dit("la coupure a refuse le reseau exterieur", ar.refusees > 0, ar.refusees + " refusee(s)");
dit("le fichier de langue a bien ete charge a part, et ralenti",
  languesRalenties >= 3, languesRalenties + " chargement(s) de langue ralenti(s) de 700 ms");
dit("aucune erreur JavaScript", ar.erreurs.length + zh.erreurs.length === 0,
  (ar.erreurs[0] || zh.erreurs[0] || "").slice(0, 70));
/* LE PASSAGE TEMOIN. */
dit("SANS les deux rappels, la salutation reste francaise (c'etait le defaut)",
  motLatinEtranger(arAvant.salutation).length > 0, "« " + arAvant.salutation + " »");

console.log("\n  L'EN-TETE DE L'ACCUEIL, DANS LA LANGUE DU TELEPHONE\n");
let ko = 0;
for (const [ok, nom, info] of controles) {
  if (!ok) ko++;
  console.log("  " + (ok ? "ok   " : "ECHEC") + " | " + nom + (info ? "   " + info : ""));
}
console.log("\n  " + (ko ? ko + " CONTROLE(S) EN ECHEC" : "les " + controles.length + " controles tiennent") + "\n");
process.exit(ko ? 1 : 0);
