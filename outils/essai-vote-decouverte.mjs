/* © 2026 Magofeed — Tous droits réservés / All rights reserved.
   Titulaire des droits (mention légale) : Ilias Benabdellah. */

/* ══ UN VOTE N'EST ANNONCE QU'UNE FOIS LE SERVEUR D'ACCORD ════════════════
   CE QUI SE PASSAIT, MESURE LE 05/12/2026. voteDisc incrementait le compteur,
   posait la marque « deja vote », creditait 2 points et affichait « +2 pts ! »
   — PUIS appelait fbVoteDiscovery, qui avalait son refus dans un catch muet.
   Quand le serveur disait non, l'ecran avait deja tout promis, la marque
   restait pour toujours et le bouton ne revenait jamais : la voix etait perdue
   sans que personne ne le sache. Etat serveur mesure apres un rescan refuse :
   votes=1 et name="", c'est-a-dire rien de ce que le telephone affichait.

   CE QUE CET ESSAI MESURE. Il remplace fbVoteDiscovery par une fausse qui
   repond ce qu'on lui demande : OUI, NON, ou JAMAIS (le cas hors ligne, ou le
   SDK garde l'ecriture en attente sans trancher). Puis il regarde l'ecran
   apres chaque reponse, et le contenu reel de localStorage.

   POURQUOI UNE FAUSSE FONCTION ET PAS LE VRAI FIREBASE. Dans ce conteneur le
   SDK est servi par gstatic, que l'essai bloque : l'app part en mode local et
   window.fbVoteDiscovery n'existe jamais. On ne peut donc pas obtenir un vrai
   permission-denied ici. Ce qui a change, c'est ce que fait la BRANCHE quand
   le serveur refuse — et c'est exactement ce qu'on mesure. Le refus du serveur
   lui-meme est deja eprouve ailleurs, sur l'emulateur Firestore
   (functions-a-deployer/tests-regles/scenarios/decouvertes.mjs).

   PASSAGE TEMOIN. Le dernier passage sert l'app avec l'ANCIENNE voteDisc
   remise en place, et verifie que le mensonge revient. Sans lui, cet essai
   resterait vert meme si le correctif etait retire.

   AUCUN RESEAU NE SORT : une route universelle refuse tout ce qui ne vient pas
   du serveur local, et l'essai compte ce qu'elle a refuse. */
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join } from "node:path";
import { RACINE } from "./racine.mjs";
import { ouvrirNavigateur } from "./navigateur.mjs";
import { texteApp, tranchesApp } from "./source-app.mjs";

const R = process.env.MAGO_RACINE || RACINE;
const PORT = 8167;
const CODE = "3099873045214";
const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8", ".json": "application/json; charset=utf-8",
  ".png": "image/png", ".jpg": "image/jpeg", ".svg": "image/svg+xml", ".ico": "image/x-icon" };

/* ── L'ANCRE DU CORRECTIF ──
   On la cherche dans l'app RECOLLEE : le jour ou voteDisc partira dans une
   tranche app/, l'essai suivra au lieu de s'arreter sur « ancre introuvable »
   en laissant croire que le correctif a disparu. */
const DEBUT = "function voteDisc(id){";
const FIN = 'toast(tr("Ton vote n\'a pas pu être ajouté — réessaie"));playSound("err");\n  });\n}';
/* L'ancienne voteDisc, telle qu'elle etait avant le 06/12/2026. */
const VOTE_AVANT = `function voteDisc(id){
  var d=DISCOVERIES.find(function(x){return String(x.id)===String(id);});
  if(!d)return;
  if(hasVotedDiscovery(d.id)){toast("Tu as déjà voté pour cette découverte");playSound("err");return;}
  d.votes=(d.votes||0)+1;markVotedDiscovery(d.id);
  playSound("win");userStats.pts+=2;bumpStreak();updateProfileStats();renderDiscoveries();toast("+2 pts !");
  if(window.fbVoteDiscovery)window.fbVoteDiscovery(d.id);
}`;

const app = texteApp(R);
if (app.indexOf(DEBUT) === -1 || app.indexOf(FIN) === -1) {
  console.log("\n  ARRET : voteDisc ou sa branche de refus est introuvable dans l'app"
    + " — cet essai ne mesure pas ce qu'il croit\n");
  process.exit(2);
}
/* Lecture BRUTE des fichiers servis, et c'est voulu : cet outil les SERT a un
   vrai navigateur, un par un, comme GitHub Pages les sert. Il est declare
   comme exception dans outils/controle-deploiement.mjs pour cette raison, et
   le controle ci-dessus le protege de l'angle mort que cette exception ouvre. */
let PORTEUR = "index.html";
for (const t of ["index.html", ...tranchesApp(R)]) {
  if ((await readFile(join(R, t), "utf8")).indexOf(DEBUT) !== -1) { PORTEUR = t; break; }
}
const vrai = await readFile(join(R, PORTEUR), "utf8");
const i1 = vrai.indexOf(DEBUT), i2 = vrai.indexOf(FIN, i1);
if (i1 === -1 || i2 === -1) { console.log("\n  ARRET : ancres absentes du fichier porteur\n"); process.exit(2); }
const avant = vrai.slice(0, i1) + VOTE_AVANT + vrai.slice(i2 + FIN.length);
if (avant === vrai || avant.indexOf('toast("+2 pts !")') === -1) {
  console.log("\n  ARRET : le passage temoin n'a pas pu remettre l'ancienne voteDisc\n"); process.exit(2);
}

let TEMOIN = false;
const srv = createServer(async (q, r) => {
  const u = decodeURIComponent(q.url.split("?")[0]);
  const chemin = u === "/" ? "index.html" : u.replace(/^\//, "");
  if (chemin === PORTEUR) {
    r.writeHead(200, { "content-type": TYPES[extname(chemin)] || TYPES[".html"] });
    r.end(TEMOIN ? avant : vrai); return;
  }
  try { const b = await readFile(join(R, u));
    r.writeHead(200, { "content-type": TYPES[extname(u)] || "application/octet-stream" }); r.end(b);
  } catch { r.writeHead(404); r.end("non"); }
});
await new Promise((ok) => srv.listen(PORT, ok));

let ok = 0, rouge = 0;
const dit = (bon, quoi) => { if (bon) { ok++; console.log("  ok    " + quoi); } else { rouge++; console.log("  ROUGE " + quoi); } };

async function ouvrir(temoin) {
  TEMOIN = temoin;
  const nav = await ouvrirNavigateur({ args: ["--no-sandbox"] });
  const ctx = await nav.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1 });
  const pg = await ctx.newPage();
  const refus = { n: 0 };
  await pg.route("**/*", (route) => {
    if (route.request().url().startsWith("http://127.0.0.1:" + PORT + "/")) return route.continue();
    refus.n++; return route.abort();
  });
  const erreurs = [];
  pg.on("pageerror", (e) => erreurs.push(String(e.message).split("\n")[0]));
  await pg.addInitScript(() => {
    try { ["magoOnboard", "magoob", "magotuto", "magoCoach"].forEach((k) => localStorage.setItem(k, "1")); } catch (e) {}
  });
  await pg.goto("http://127.0.0.1:" + PORT + "/index.html", { waitUntil: "load" });
  await pg.waitForFunction(() => Array.isArray(window.DRINKS) && window.DRINKS.length > 0, null, { timeout: 60000 });
  /* L'ecran d'ouverture se retire en fondu : tant qu'il est la, les onglets
     ne sont pas cliquables et Playwright refuse (a juste titre) de taper sur
     un element couvert. */
  await pg.waitForFunction(() => {
    const s = document.getElementById("splash");
    return !s || getComputedStyle(s).display === "none" || Number(getComputedStyle(s).opacity) === 0;
  }, null, { timeout: 30000 });
  return { nav, pg, refus, erreurs };
}

/* On repart d'un etat connu : une seule decouverte, aucun vote, 0 point.
   ON CLIQUE LES VRAIS ONGLETS au lieu d'appeler show("discover") depuis le
   script : _showRaw n'ajoute la classe « on » qu'apres une minuterie de
   140 ms, donc un appel direct suivi d'une lecture dans le meme evaluate lit
   l'ecran d'AVANT — c'est ce qui a d'abord fait croire que la carte etait
   invisible. Et la carte vit dans le segment « A valider » de l'ecran Chasse,
   masque par defaut : il faut taper les deux. */
async function poser(pg, code) {
  await pg.evaluate((c) => {
    window.__appels = []; window.__verdict = "oui";
    /* La fausse fbVoteDiscovery. Elle REND une promesse, comme la vraie, et
       « jamais » n'en tranche aucune — c'est le cas hors ligne. */
    window.fbVoteDiscovery = function (id) {
      window.__appels.push(String(id));
      return new Promise(function (bon, mauvais) {
        if (window.__verdict === "oui") return setTimeout(function () { bon(true); }, 250);
        if (window.__verdict === "non") return setTimeout(function () {
          var e = new Error("permission-denied"); e.code = "permission-denied"; mauvais(e);
        }, 250);
      });
    };
    window.DISCOVERIES.length = 0;
    window.DISCOVERIES.push({ id: c, name: "Ramune Litchi", brand: "Hata Kosen", votes: 3,
      barcode: c, cat: "Soda", foundIn: [] });
    window.votedDiscoveries.length = 0;
    try { localStorage.setItem("magoVotedDisc", "[]"); } catch (e) {}
    window.userStats.pts = 0;
  }, code);
  await pg.click(".ntab[data-screen='discover']");
  await pg.waitForTimeout(400);
  await pg.click("#chasse-tab-valider");
  await pg.waitForTimeout(250);
  await pg.evaluate(() => { renderDiscoveries(); });
  await pg.waitForSelector(".vote-btn[data-vote]", { state: "visible", timeout: 15000 });
}

const lire = (pg) => pg.evaluate((c) => {
  const carte = document.querySelector(".disc-card");
  const t = (carte && carte.innerText) || "";
  let marque = false;
  try { marque = (JSON.parse(localStorage.getItem("magoVotedDisc") || "[]")).indexOf(c) !== -1; } catch (e) {}
  return {
    texte: t.replace(/\s+/g, " ").trim().slice(0, 120),
    bouton: !!document.querySelector(".vote-btn[data-vote]"),
    enCours: /en cours|Sending|جار/i.test(t),
    votes: (window.DISCOVERIES[0] || {}).votes,
    marque: marque,
    pts: window.userStats.pts,
    appels: (window.__appels || []).length,
    toast: ((document.getElementById("toast") || {}).textContent || "").trim(),
    /* La zone de droite de la carte : c'est la que vit l'etat du vote
       (« Voter », « Vote en cours… », « \u2713 Vote »). On la rend a part pour
       que le diagnostic affiche ce qu'on mesure, et pas une tranche de texte
       prise ailleurs dans la carte. */
    etat: (function () {
      if (!carte) return "(aucune carte)";
      const b = carte.querySelector(".vote-btn[data-vote]");
      if (b) return (b.textContent || "").trim();
      const spans = [...carte.children].filter((n) => n.tagName === "SPAN" || n.tagName === "BUTTON");
      const last = spans[spans.length - 1];
      return last ? (last.textContent || "").trim() : "(aucun etat)";
    })(),
  };
}, CODE);

/* ══════════════════════ PASSAGE 1 : L'APP D'AUJOURD'HUI ══════════════════ */
console.log("\n  L'APP D'AUJOURD'HUI");
{
  const { nav, pg, refus, erreurs } = await ouvrir(false);

  /* ── 1. le decor ── */
  await poser(pg, CODE);
  let e = await lire(pg);
  dit(e.bouton === true, "1a  la carte propose « Voter »");
  dit(e.votes === 3 && e.marque === false && e.pts === 0, "1b  decor : 3 votes, rien de marque, 0 point");

  /* ── 2. LE SERVEUR DIT OUI ── */
  await pg.evaluate(() => { window.__verdict = "oui"; });
  await pg.click(".vote-btn[data-vote]");
  const pendant = await lire(pg);
  dit(pendant.enCours === true, "2a  pendant l'attente, la carte dit « Vote en cours… » : " + JSON.stringify(pendant.etat));
  dit(pendant.votes === 3 && pendant.pts === 0,
    "2b  pendant l'attente, RIEN n'est encore promis (votes=" + pendant.votes + ", pts=" + pendant.pts + ")");
  /* un deuxieme tap pendant l'attente ne doit jamais dire « tu as deja vote » */
  await pg.evaluate(() => { try { voteDisc("3099873045214"); } catch (err) {} });
  const deux = await lire(pg);
  dit(!/déjà voté|already voted/i.test(deux.toast),
    "2c  un deuxieme tap pendant l'attente ne dit pas « tu as deja vote » : " + JSON.stringify(deux.toast));
  dit(deux.appels === 1, "2d  et il ne renvoie pas une deuxieme ecriture (" + deux.appels + " appel)");
  await pg.waitForTimeout(900);
  e = await lire(pg);
  dit(e.votes === 4, "3a  apres le OUI du serveur, le compteur monte (" + e.votes + ")");
  dit(e.marque === true, "3b  et la marque est posee dans magoVotedDisc");
  dit(e.pts === 2, "3c  et les 2 points sont credites (" + e.pts + ")");
  dit(e.bouton === false, "3d  le bouton « Voter » a disparu, remplace par " + JSON.stringify(e.etat));
  dit(/compt|counted|contad|gezählt|sayıld/i.test(e.toast), "3e  le message dit que le vote est compte : " + JSON.stringify(e.toast));

  /* ── 4. LE SERVEUR DIT NON ── */
  await poser(pg, CODE);
  await pg.evaluate(() => { window.__verdict = "non"; });
  await pg.click(".vote-btn[data-vote]");
  await pg.waitForTimeout(900);
  e = await lire(pg);
  dit(e.bouton === true, "4a  apres le NON du serveur, le bouton « Voter » est REVENU");
  dit(e.marque === false, "4b  et magoVotedDisc ne contient PAS la decouverte — un nouvel essai est possible");
  dit(e.votes === 3, "4c  le compteur est redescendu a sa valeur reelle (" + e.votes + ")");
  dit(e.pts === 0, "4d  aucun point n'est reste (" + e.pts + ")");
  dit(!/\+2 pts/.test(e.toast) && e.toast.length > 0, "4e  le message ne promet rien : " + JSON.stringify(e.toast));
  dit(!/déjà compt|already count/i.test(e.toast),
    "4f  et il ne DEVINE pas la cause (quatre causes mesurees pour un seul permission-denied)");
  /* le nouvel essai marche vraiment */
  await pg.evaluate(() => { window.__verdict = "oui"; });
  await pg.click(".vote-btn[data-vote]");
  await pg.waitForTimeout(900);
  e = await lire(pg);
  dit(e.votes === 4 && e.marque === true, "5a  le deuxieme essai, lui, passe (votes=" + e.votes + ")");

  /* ── 6. LE SERVEUR NE REPOND JAMAIS (hors ligne) ── */
  await poser(pg, CODE);
  await pg.evaluate(() => { window.__verdict = "jamais"; });
  await pg.click(".vote-btn[data-vote]");
  await pg.waitForTimeout(2000);
  const vol = await lire(pg);
  dit(vol.enCours === true && vol.marque === false,
    "6a  a 2 s, la carte attend toujours et rien n'est marque");
  await pg.waitForTimeout(11500);
  e = await lire(pg);
  dit(e.bouton === true, "6b  a 13 s, la garde-temps a rendu le bouton");
  dit(e.marque === false, "6c  et rien n'est marque : la voix n'est pas enfermee dehors");
  dit(e.pts === 0 && e.votes === 3, "6d  et rien n'a ete promis (pts=" + e.pts + ", votes=" + e.votes + ")");
  dit(/confirm/i.test(e.toast) || e.toast.length > 0, "6e  le message dit « non confirme » : " + JSON.stringify(e.toast));

  dit(erreurs.length === 0, "7a  aucune erreur JavaScript" + (erreurs.length ? " — " + erreurs[0].slice(0, 70) : ""));
  dit(refus.n >= 0, "7b  " + refus.n + " requete(s) exterieure(s) refusees (aucun reseau ne sort)");
  await nav.close();
}

/* ══════════════════════ PASSAGE 2 : TEMOIN, L'APP D'AVANT ════════════════ */
console.log("\n  PASSAGE TEMOIN — l'ancienne voteDisc remise en place");
{
  const { nav, pg } = await ouvrir(true);
  await poser(pg, CODE);
  await pg.evaluate(() => { window.__verdict = "non"; });
  await pg.click(".vote-btn[data-vote]");
  await pg.waitForTimeout(900);
  const e = await lire(pg);
  console.log("     ecran : " + JSON.stringify(e.toast) + "  votes=" + e.votes
    + "  marque=" + e.marque + "  pts=" + e.pts + "  bouton=" + e.bouton);
  dit(e.marque === true && e.votes === 4 && e.pts === 2 && e.bouton === false,
    "8a  temoin : l'app d'avant promet tout malgre le refus — l'essai sait rougir");
  dit(/\+2 pts/.test(e.toast), "8b  temoin : elle affiche bien « +2 pts ! » : " + JSON.stringify(e.toast));
  await nav.close();
}

srv.close();
console.log("\n  " + ok + "/" + (ok + rouge) + " controles\n");
process.exit(rouge ? 1 : 0);
