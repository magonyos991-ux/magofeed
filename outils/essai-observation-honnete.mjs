/* © 2026 Magofeed — Tous droits réservés / All rights reserved.
   Titulaire des droits (mention légale) : Ilias Benabdellah. */

/* ══ UNE OBSERVATION DOIT ETRE VRAIE A L'ECRAN, TOUT DE SUITE ═══════════════
   DEUX DEFAUTS, TROUVES LE 06/12/2026 PAR TROIS VERIFICATEURS QUI CHERCHAIENT
   AUTRE CHOSE, ET VERIFIES LIGNE PAR LIGNE AVANT CORRECTION.

   1. SIGNALER UNE RUPTURE LAISSAIT LA FICHE DIRE « Vu par X · hier ».
   La fonction report(type) a deux branches voisines. La branche « en stock »
   appelle _noterObservation(s,d.id,true) ; la branche « rupture » ne l'appelait
   PAS. Or _noterObservation est le seul endroit qui pose l'observation sur
   l'objet magasin EN MEMOIRE — pour une rupture, s.absentBy et s.absentAt.
   Sans elle, aAt restait a 0 tandis que confirmedAt gardait une observation
   positive plus ancienne, donc vuParInfo calculait positif = (cAt > aAt) =
   vrai. La pastille continuait d'afficher « Vu » pour la boisson que la
   personne venait elle-meme de declarer ABSENTE, jusqu'a l'arrivee de
   l'instantane Firestore.
   MESURE : des DIX appelants de fbConfirmStock, NEUF etaient apparies a
   _noterObservation. Celui-la etait le seul qui ne l'etait pas. Et le
   commentaire de _noterObservation AFFIRMAIT qu'elle etait appelee par tous
   les chemins de confirmation — une phrase non mesuree qui a fait tomber un
   dessin entier le meme jour.

   2. DEUX ECRANS DISAIENT DEUX CHOSES DU MEME SIGNALEMENT.
   Pour un objet de chasse dont verdict vaut encore null — la personne n'a PAS
   repondu « elle y etait ? » — renderAlertsCard affirmait « Trouvée », tandis
   que renderTrouveesSemaine, sur la MEME donnee, affichait « vu ». Les
   commentaires de renderAlertsCard disent eux-memes que ce point « n'est qu'un
   SIGNALEMENT ». « Trouvée » affirmait donc le resultat d'une chasse non
   verifiee, et essai-affirmations ne le voyait pas. Corrige en _tr("seenWord"),
   deja traduit dans les onze langues, deja employe par l'autre ecran : zero
   texte neuf.

   CE QUE CET ESSAI VERROUILLE, ET LE CONTROLE QUI AURAIT ATTRAPE LE PREMIER.
   Il compte les appelants de fbConfirmStock et exige que CHACUN ait son
   _noterObservation a proximite. C'est le garde-fou qui manquait : un onzieme
   appelant pose sans son observation fera rougir le deploiement en se nommant.
   SA LIMITE, DITE A VOIX HAUTE : il mesure une PROXIMITE (une fenetre de
   quarante lignes, choisie parce que le plus eloigne des dix vrais appelants
   est a trente-deux lignes — mesure, pas devine), pas un appariement
   logique. Il imprime les distances, pour qu'un appariement douteux se voie.
   Un decoupage par accolades serait plus precis en apparence : c'est ce qu'un
   dessin refute le meme jour avait fait, et son decoupage tronquait les
   fonctions a 12 %, 25 %, 57 % et 69 % sans que rien ne le dise.

   PUIS IL JOUE LES DEUX DEFAUTS POUR DE VRAI, dans un vrai navigateur, avec
   les VRAIES fonctions : il conduit report("rupture") sur un magasin qui porte
   une observation positive d'hier, et il rend la carte des alertes.
   LES DEUX PASSAGES TEMOINS remettent l'etat d'avant, un defaut a la fois, et
   exigent de le retrouver. Sans eux, cet essai serait vert meme si les
   correctifs disparaissaient — et c'est mesure : le 06/12, sur une copie ou un
   dessin avait ete desactive d'UNE SEULE LIGNE, les 31 garde-fous du depot
   restaient verts, banc des 350 compris.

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

/* ── LES DEUX ANCRES, chacune present exactement une fois ─────────────────── */
const ANCRE_RUPTURE = "      _noterObservation(s,d.id,false);\n"
  + "      if(window.fbConfirmStock)window.fbConfirmStock(s.fbId||s.id,d.id,-1);";
const RUPTURE_AVANT = "      if(window.fbConfirmStock)window.fbConfirmStock(s.fbId||s.id,d.id,-1);";
const ANCRE_PASTILLE = '(w.verdict==="ok"?_tr("confirmedByYou"):_tr("seenWord"))';
const PASTILLE_AVANT = '(w.verdict==="ok"?_tr("confirmedByYou"):tr("Trouvée"))';

const src = texteApp(R);
for (const [nom, a] of [["l'observation de la rupture", ANCRE_RUPTURE], ["la pastille des alertes", ANCRE_PASTILLE]]) {
  if (src.split(a).length - 1 !== 1) {
    console.log("\n  ARRET : l'ancre « " + nom + " » n'est pas trouvee exactement une fois"
      + " — cet essai ne mesure pas ce qu'il croit\n");
    process.exit(2);
  }
}

let SANS_RUPTURE = false, AVEC_TROUVEE = false;
const srv = createServer(async (q, r) => {
  let u = decodeURIComponent(q.url.split("?")[0]); if (u === "/") u = "/index.html";
  try {
    let b = await readFile(join(R, u.replace(/^\//, "")));
    if (u === "/index.html" && (SANS_RUPTURE || AVEC_TROUVEE)) {
      let t = String(b);
      if (SANS_RUPTURE) t = t.replace(ANCRE_RUPTURE, RUPTURE_AVANT);
      if (AVEC_TROUVEE) t = t.replace(ANCRE_PASTILLE, PASTILLE_AVANT);
      b = Buffer.from(t, "utf8");
    }
    r.writeHead(200, { "content-type": M[extname(u)] || "application/octet-stream" }); r.end(b);
  } catch { r.writeHead(404); r.end(""); }
});
await new Promise((ok) => srv.listen(0, ok));
const port = srv.address().port;

async function passage(sansRupture, avecTrouvee) {
  SANS_RUPTURE = sansRupture; AVEC_TROUVEE = avecTrouvee;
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
  await pg.addInitScript(() => {
    try { ["magoOnboard","magoob","magotuto","magoCoach"].forEach(function(k){ localStorage.setItem(k,"1"); }); } catch (e) {}
    try { localStorage.setItem("magopseudo", "Zdoudex"); } catch (e) {}
  });
  await pg.goto("http://127.0.0.1:" + port + "/index.html", { waitUntil: "domcontentloaded" });
  await pg.waitForFunction(() => Array.isArray(window.DRINKS) && window.DRINKS.length > 100, null, { timeout: 60000 });

  const m = await pg.evaluate(() => {
    const hier = Math.floor((Date.now() - 26 * 3600000) / 3600000) * 3600000;
    const d = window.DRINKS[0];
    /* UN MAGASIN QUI PORTE UNE OBSERVATION POSITIVE D'HIER, signee par
       quelqu'un d'autre : c'est l'etat le plus courant d'une fiche. */
    const s = { id: "st-essai", fbId: "st-essai", name: "Delhaize Essai",
      drinks: [d.id], confirmations: {}, seenAt: {}, confirmedBy: {}, confirmedAt: {} };
    s.confirmations[d.id] = 2; s.seenAt[d.id] = hier;
    s.confirmedBy[d.id] = "Alice"; s.confirmedAt[d.id] = hier;
    const avant = { texte: vuParTexte(s, d.id), html: vuParHTML(s, d.id) };
    /* ON CONDUIT LA VRAIE report(), par son vrai point d'entree. */
    window.reportTarget = { store: s, drink: d };
    let erreur = null;
    try { report("rupture"); } catch (e) { erreur = String(e.message).slice(0, 90); }
    const apres = { texte: vuParTexte(s, d.id), html: vuParHTML(s, d.id),
      absentAt: !!(s.absentAt && s.absentAt[d.id]), erreur: erreur };
    /* ET LA CARTE DES ALERTES, pour un signalement NON confirme par moi. */
    let pastille = "(pas de carte)", extrait = "";
    try {
      window.drinkWatches = [{ id: d.id, triggered: true, verdict: null,
        storeId: "st-essai", storeName: "Delhaize Essai", dist: 400, triggeredAt: hier }];
      renderAlertsCard();
      const host = document.getElementById("alerts-card");
      pastille = host ? (host.textContent || "") : "(hote absent)";
      /* L'EXTRAIT MONTRE LA PASTILLE, PAS LE DEBUT DE LA CARTE. Ma premiere
         version imprimait les 70 premiers caracteres du bloc entier — donc le
         titre « Tes alertes » et jamais le mot juge. Un champ d'information
         qui montre autre chose que ce qui est mesure est exactement ce que ce
         depot passe ses journees a retirer. On coupe autour du nom du magasin,
         qui est dans la pastille. */
      const ou = pastille.indexOf("Delhaize Essai");
      extrait = ou >= 0 ? pastille.slice(Math.max(0, ou - 30), ou + 40) : pastille.slice(0, 70);
    } catch (e) { pastille = "ERREUR " + String(e.message).slice(0, 70); }
    return { avant, apres, pastille, extrait };
  });
  await nav.close();
  return { m, erreurs, refusees };
}

const apres = await passage(false, false);
const temoinRupture = await passage(true, false);
const temoinPastille = await passage(false, true);
srv.close();

/* ── LE CONTROLE QUI MANQUAIT : chaque appelant a son observation ─────────── */
const lignes = src.split("\n");
const estDefinition = (l) => /window\.fbConfirmStock\s*=/.test(l);
const appelants = [];
for (let i = 0; i < lignes.length; i++) {
  if (lignes[i].indexOf("fbConfirmStock(") === -1 || estDefinition(lignes[i])) continue;
  let dist = null;
  for (let k = 0; k <= 40 && dist === null; k++) {
    for (const j of [i - k, i + k]) {
      if (j < 0 || j >= lignes.length) continue;
      if (lignes[j].indexOf("_noterObservation(") !== -1 && lignes[j].indexOf("function _noterObservation") === -1) { dist = j - i; break; }
    }
  }
  appelants.push({ ligne: i + 1, dist: dist });
}
const orphelins = appelants.filter((a) => a.dist === null);

const controles = [];
const dit = (nom, ok, info) => controles.push([!!ok, nom, info || ""]);
const A = apres.m;

dit("les appelants de fbConfirmStock sont tous connus", appelants.length === 10,
  appelants.length + " appelant(s)");
dit("chacun a son _noterObservation a proximite", orphelins.length === 0,
  orphelins.length ? "ORPHELIN(S) : l." + orphelins.map((a) => a.ligne).join(", l.")
    : "distances : " + appelants.map((a) => a.dist).join(" "));
dit("la pastille des alertes n'affirme plus « Trouvée »",
  src.indexOf('tr("Trouvée")') === -1, "zero occurrence");
dit("les deux ecrans emploient la meme cle pour un signalement non confirme",
  (src.match(/_tr\("seenWord"\)/g) || []).length >= 2,
  (src.match(/_tr\("seenWord"\)/g) || []).length + " emploi(s) de seenWord");

dit("avant le signalement, la fiche disait bien « vu par Alice » (la scene est juste)",
  A.avant.texte.indexOf("vu par Alice") === 0, "« " + A.avant.texte + " »");
dit("report(\"rupture\") s'execute sans erreur", !A.apres.erreur, A.apres.erreur || "aucune");
dit("la rupture pose bien l'observation negative", A.apres.absentAt, A.apres.absentAt ? "absentAt pose" : "ABSENT");
dit("apres le signalement, la fiche ne dit plus « vu »",
  A.apres.texte.indexOf("vu") !== 0 && A.apres.texte.indexOf("Alice") === -1,
  "« " + A.apres.texte + " »");
dit("et la pastille de la fiche ne dit plus « Vu »",
  A.apres.html.indexOf(">Vu") === -1 && A.apres.html.indexOf("Alice") === -1,
  A.apres.html.indexOf("Absente") !== -1 ? "elle dit « Absente »" : "« Vu » absent");
dit("la carte des alertes ne dit pas « Trouvée » pour un simple signalement",
  A.pastille.indexOf("Trouvée") === -1, "« " + String(A.extrait).replace(/\s+/g, " ") + " »");
dit("aucune erreur JavaScript", apres.erreurs.length === 0, apres.erreurs[0] || "");
dit("la coupure a refuse le reseau exterieur", apres.refusees > 0, apres.refusees + " refusee(s)");

/* ── LES DEUX PASSAGES TEMOINS, un defaut a la fois ───────────────────────── */
dit("TEMOIN 1 : sans l'appel, la fiche continuait de dire « vu par Alice »",
  temoinRupture.m.apres.texte.indexOf("vu par Alice") === 0 && !temoinRupture.m.apres.absentAt,
  "« " + temoinRupture.m.apres.texte + " »");
dit("TEMOIN 2 : avec l'ancienne cle, la carte affirmait « Trouvée »",
  temoinPastille.m.pastille.indexOf("Trouvée") !== -1,
  "« " + String(temoinPastille.m.extrait).replace(/\s+/g, " ") + " »");

console.log("\n  UNE OBSERVATION DOIT ETRE VRAIE A L'ECRAN, TOUT DE SUITE\n");
let ko = 0;
for (const [ok, nom, info] of controles) {
  if (!ok) ko++;
  console.log("  " + (ok ? "ok   " : "ECHEC") + " | " + nom + (info ? "   " + info : ""));
}
console.log("\n  " + (ko ? ko + " CONTROLE(S) EN ECHEC" : "les " + controles.length + " controles tiennent") + "\n");
process.exit(ko ? 1 : 0);
