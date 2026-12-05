/* © 2026 Magofeed — Tous droits réservés / All rights reserved.
   Titulaire des droits (mention légale) : Ilias Benabdellah. */

/* ══ UNE FICHE NE DOIT PAS TOURNER DANS LE VIDE POUR TOUJOURS ══════════════
   POURQUOI CET ESSAI EXISTE. Quand on tape sur une boisson avant que les
   magasins soient charges, la fiche s'ouvre avec un squelette et attend
   l'evenement fbStoresLoaded. Le chargement des magasins l'emet dans les deux
   cas qu'il connait : il a reussi, ou il a echoue — le bloc de secours emet
   alors une liste vide expres, pour ne bloquer personne.

   IL RESTE UN TROISIEME CAS. Le reseau qui ACCEPTE la connexion et ne repond
   JAMAIS : Wi-Fi de gare, portail captif, reseau d'entreprise, quota epuise
   cote serveur. Ni succes ni erreur, donc aucun evenement, donc aucun des
   deux filets. Avant cet essai, le squelette tournait pour toujours.

   CE QUE L'ESSAI FAIT, ET CE QU'IL NE FAIT PAS. Il POSE l'etat « Firebase
   charge encore » (_fbLoading vrai, _fbReady faux) au lieu de le provoquer
   par le reseau. PREMIERE TENTATIVE, ECARTEE PAR LA MESURE : laisser trainer
   les requetes vers firestore.googleapis.com. Elle n'a rien reproduit —
   0 requete prise au filet, _fbLoading a faux — parce que dans un conteneur
   sans reseau le SDK Firebase (servi par gstatic) ne se charge jamais :
   l'app part en mode local et la branche visee n'est pas prise du tout.
   Poser l'etat mesure donc exactement ce qui a change : ce que fait la
   BRANCHE quand l'evenement n'arrive pas. Le reseau qui ne repond pas n'est
   qu'une des facons d'y arriver ; le quota epuise et le portail captif en
   sont d'autres.
   L'ecoute est posee APRES que l'app a deja emis son fbStoresLoaded de mode
   local : elle ne le recevra donc jamais. C'est exactement le blocage.
   Puis il regarde l'ecran deux fois : a 3 s le squelette doit etre la (sinon
   l'essai ne mesure pas ce qu'il croit) ; a 19 s la minuterie doit avoir
   parle.

   IL SERT LA PAGE DEUX FOIS : une fois telle quelle, une fois avec la
   minuterie repoussee tres loin — c'est l'app d'AVANT le correctif. Sans ce
   second passage, l'essai serait vert meme si la minuterie etait retiree.

   IL EST LENT, ET C'EST ASSUME : la minuterie est a 15 s, donc chaque
   passage attend 19 s. Attendre moins le rendrait vert pour une mauvaise
   raison.

   AUCUN RESEAU NE SORT : une route universelle refuse tout ce qui ne vient
   pas du serveur local, et l'essai compte ce qu'elle a refuse. */
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join } from "node:path";
import { RACINE } from "./racine.mjs";
import { ouvrirNavigateur } from "./navigateur.mjs";
import { texteApp, tranchesApp } from "./source-app.mjs";

const R = process.env.MAGO_RACINE || RACINE;
const PORT = 8163;
const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8", ".json": "application/json; charset=utf-8",
  ".png": "image/png", ".jpg": "image/jpeg", ".svg": "image/svg+xml", ".ico": "image/x-icon" };

/* L'ANCRE DU CORRECTIF, CHERCHEE DANS L'APP ENTIERE. Si elle disparait, cet
   essai doit s'arreter au lieu de servir deux fois la meme page et de se
   declarer vert.
   ON CHERCHE D'ABORD DANS L'APP RECOLLEE (texteApp), puis on trouve LEQUEL
   des fichiers la porte : index.html aujourd'hui, une tranche app/ demain si
   la decoupe avance. Sans ce detour, le jour ou ce code partirait dans une
   tranche, l'essai s'arreterait sur « ancre introuvable » alors que le
   correctif serait toujours la. */
const ANCRE = "}, 15000);\n    window.addEventListener(\"fbStoresLoaded\", onReady, {once: true});";
const PATCHE = ANCRE.replace("}, 15000);", "}, 9000000);");
if (texteApp(R).indexOf(ANCRE) === -1) {
  console.log("\n  ARRET : la minuterie du squelette est introuvable dans l'app"
    + " — cet essai ne mesure pas ce qu'il croit\n");
  process.exit(2);
}
/* Lecture BRUTE, et c'est voulu : cet outil SERT ces fichiers a un vrai
   navigateur, un par un, comme GitHub Pages les sert. Il est declare comme
   exception dans outils/controle-deploiement.mjs pour cette raison, et la
   ligne ci-dessus le protege de l'angle mort que cette exception ouvre. */
let PORTEUR = "index.html";
for (const t of ["index.html", ...tranchesApp(R)]) {
  if ((await readFile(join(R, t), "utf8")).indexOf(ANCRE) !== -1) { PORTEUR = t; break; }
}
const porteurVrai = await readFile(join(R, PORTEUR), "utf8");
const porteurAvant = porteurVrai.replace(ANCRE, PATCHE);

let SANS_MINUTERIE = false;
const srv = createServer(async (q, r) => {
  const u = decodeURIComponent(q.url.split("?")[0]);
  const chemin = u === "/" ? "index.html" : u.replace(/^\//, "");
  if (chemin === PORTEUR) {
    const t = SANS_MINUTERIE ? porteurAvant : porteurVrai;
    r.writeHead(200, { "content-type": TYPES[extname(chemin)] || TYPES[".html"] }); r.end(t); return;
  }
  try { const b = await readFile(join(R, u));
    r.writeHead(200, { "content-type": TYPES[extname(u)] || "application/octet-stream" }); r.end(b);
  } catch { r.writeHead(404); r.end("non"); }
});
await new Promise((ok) => srv.listen(PORT, ok));

async function passage(sansMinuterie) {
  SANS_MINUTERIE = sansMinuterie;
  const nav = await ouvrirNavigateur({ args: ["--no-sandbox"] });
  const ctx = await nav.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1 });
  const pg = await ctx.newPage();
  let refusees = 0;
  await pg.route("**/*", (route) => {
    const url = route.request().url();
    if (url.startsWith("http://127.0.0.1:" + PORT + "/")) return route.continue();
    refusees++; return route.abort();
  });
  const erreurs = [];
  pg.on("pageerror", (e) => erreurs.push(String(e.message).split("\n")[0]));
  await pg.addInitScript(() => {
    try { ["magoOnboard", "magoob", "magotuto", "magoCoach"].forEach((k) => localStorage.setItem(k, "1")); } catch (e) {}
  });
  await pg.goto("http://127.0.0.1:" + PORT + "/index.html", { waitUntil: "load" });
  await pg.waitForFunction(() => Array.isArray(window.DRINKS) && window.DRINKS.length > 0, null, { timeout: 60000 });

  /* ON POSE L'ETAT, ET ON LE DIT. Voir l'en-tete : le SDK ne peut pas se
     charger ici, donc on ne peut pas l'obtenir par le reseau. */
  const etat = await pg.evaluate(() => {
    window._fbReady = false; window._fbLoading = true;
    return { ready: window._fbReady === true, loading: window._fbLoading === true };
  });
  await pg.evaluate(() => { try { pick(window.DRINKS[0]); } catch (e) { window.__erreurPick = String(e && e.message); } });

  const lire = () => pg.evaluate(() => {
    const l = document.getElementById("store-list");
    const t = (l && l.innerText) || "";
    return {
      squelette: l ? l.querySelectorAll(".skel").length : -1,
      message: t.replace(/\s+/g, " ").trim().slice(0, 90),
      reessayer: !!(l && [...l.querySelectorAll('[role="button"]')].length),
      nutrition: ((document.getElementById("drink-nutri") || {}).innerHTML || "").length,
      ecran: (document.querySelector(".screen.on") || {}).id || "?",
    };
  });
  await pg.waitForTimeout(3000);
  const tot = await lire();
  await pg.waitForTimeout(16000);
  const tard = await lire();
  /* ET SI LA REPONSE ARRIVE QUAND MEME, APRES LE MESSAGE ? La minuterie ne
     doit pas avoir coupe l'ecoute. Ma premiere version la coupait : sur un
     reseau lent, les magasins arrivaient juste apres la minuterie et la fiche
     restait bloquee sur « la liste n'arrive pas » pour toujours, alors que
     les donnees etaient la. On emet donc l'evenement tardivement et on exige
     que la fiche se refasse. */
  await pg.evaluate(() => {
    window._fbReady = true; window._fbLoading = false;
    window.dispatchEvent(new CustomEvent("fbStoresLoaded", { detail: window.STORES || [] }));
  });
  await pg.waitForTimeout(1200);
  const apresCoup = await lire();
  await nav.close();
  return { etat, tot, tard, apresCoup, refusees, erreurs };
}

const avec = await passage(false);
const sans = await passage(true);
srv.close();

const controles = [];
const dit = (nom, ok, info) => controles.push([ok, nom, info || ""]);

dit("l'app attend bien les magasins quand on ouvre la fiche",
  avec.etat.loading === true && avec.etat.ready === false,
  "_fbLoading=" + avec.etat.loading + " _fbReady=" + avec.etat.ready);
dit("la coupure a refuse le reste du reseau", avec.refusees > 0, avec.refusees + " refusee(s)");
dit("a 3 s, le squelette est bien la (sinon l'essai ne mesure rien)",
  avec.tot.squelette > 0, avec.tot.squelette + " element(s) de squelette");
dit("la fiche est deja utilisable : le bloc nutrition est rendu",
  avec.tot.nutrition > 50, avec.tot.nutrition + " caracteres");
dit("a 19 s, le squelette a disparu", avec.tard.squelette === 0, avec.tard.squelette + " restant(s)");
dit("a 19 s, l'ecran DIT que la liste n'arrive pas",
  /n'arrive pas|not coming|لا تصل/i.test(avec.tard.message), "« " + avec.tard.message + " »");
dit("et il propose de reessayer", avec.tard.reessayer, avec.tard.reessayer ? "bouton present" : "aucun bouton");
dit("il ne pretend PAS qu'il n'y a aucun magasin",
  !/aucun magasin|0 magasin|no shop/i.test(avec.tard.message), "« " + avec.tard.message + " »");
dit("si la reponse arrive APRES le message, la fiche se refait toute seule",
  !/n'arrive pas|not coming/i.test(avec.apresCoup.message),
  "« " + (avec.apresCoup.message || "(liste vide)") + " »");
dit("aucune erreur JavaScript", avec.erreurs.length === 0,
  avec.erreurs.length + (avec.erreurs[0] ? " : " + avec.erreurs[0].slice(0, 60) : ""));
/* LE PASSAGE TEMOIN : sans la minuterie, le squelette tourne encore a 19 s. */
dit("SANS la minuterie, le squelette tourne encore a 19 s (c'etait le defaut)",
  sans.tard.squelette > 0, sans.tard.squelette + " element(s) de squelette, message : « " + sans.tard.message + " »");
dit("SANS la minuterie, l'ecran ne dit RIEN",
  !/n'arrive pas|not coming/i.test(sans.tard.message), "« " + sans.tard.message + " »");

console.log("\n  UNE FICHE OUVERTE PENDANT QUE LE RESEAU NE REPOND PAS\n");
let ko = 0;
for (const [ok, nom, info] of controles) {
  if (!ok) ko++;
  console.log("  " + (ok ? "ok   " : "ECHEC") + " | " + nom + (info ? "   " + info : ""));
}
console.log("\n  " + (ko ? ko + " CONTROLE(S) EN ECHEC" : "les " + controles.length + " controles tiennent") + "\n");
process.exit(ko ? 1 : 0);
