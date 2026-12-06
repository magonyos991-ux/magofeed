/* © 2026 Magofeed — Tous droits réservés / All rights reserved. */

/* ══ UN NOM DE BOISSON PEUT-IL REFERMER LA BALISE DU DESSIN ? ══════════════
   CE QUI A ETE TROUVE LE 06/12/2026. data/drinkart.js porte 23 gabarits de
   canette. Vingt-deux echappent le nom du parfum avant de l'ecrire dans le
   SVG ; UN SEUL ne le faisait pas, « milkis », qui interpolait FL brut.

   POURQUOI C'ETAIT ATTEIGNABLE MALGRE nomPropre. nomPropre (index.html
   l.13799) fait desechapper(t) PUIS retire < et > : un nom tape dans l'app
   ressort donc propre. Mais un document discoveries peut aussi arriver
   autrement — une ecriture SDK directe, ou un document ecrit avant que
   nomPropre existe — et porter « &lt;/text&gt;&lt;a href=//x.tld&gt;clic ».
   Cette chaine n'a AUCUN chevron litteral : elle traverse toute garde qui ne
   cherche que < et >. Puis discoveryIconHTML (index.html l.31213) la DECODE
   volontairement, avec desechapper, pour reafficher les vieux noms pollues —
   et la charge redevient « </text><a href=//x.tld>clic » juste avant d'entrer
   dans le gabarit.

   CE QUE CET ESSAI MESURE, ET CE QU'IL NE MESURE PAS. Il execute le VRAI
   data/drinkart.js et le VRAI desechapper recopie de index.html, puis demande
   a chaque gabarit de dessiner une boisson hostile. Il ne lance pas de
   navigateur : la question est « le texte sort-il litteral du gabarit », et
   elle se repond sur la chaine rendue. Un passage temoin remet le defaut dans
   une COPIE en memoire pour prouver que l'essai sait rougir.

   Aucun fichier du depot n'est modifie. Aucun reseau. */

import { readFileSync } from "node:fs";
import { join } from "node:path";
import { texteApp } from "./source-app.mjs";
import { RACINE as R } from "./racine.mjs";

let ok = 0, rouge = 0;
const dit = (bon, quoi) => { if (bon) { ok++; console.log("  ok    " + quoi); } else { rouge++; console.log("  ROUGE " + quoi); } };

/* La charge : exactement ce qu'un document Firestore peut porter sans jamais
   montrer un chevron. */
const EN_BASE = "&lt;/text&gt;&lt;a href=//x.tld&gt;clic";

/* ── 1. desechapper : on prend la VRAIE fonction de l'app, pas une copie ──
   On la decoupe du texte recolle et on l'evalue : si l'app la change un jour,
   cet essai suit, au lieu de mesurer une recopie perimee. */
const app = texteApp(R);
const iDes = app.indexOf("function desechapper(t){");
dit(iDes !== -1, "desechapper() trouvee dans l'app");
const finDes = app.indexOf("\n}", iDes);
const srcDes = app.slice(iDes, finDes + 2);
const desechapper = new Function(srcDes + "\nreturn desechapper;")();
dit(desechapper(EN_BASE) === "</text><a href=//x.tld>clic",
  "desechapper rend la charge brute : " + JSON.stringify(desechapper(EN_BASE)));

/* L'app decode-t-elle encore le nom avant de dessiner ? Si cette ligne
   disparait un jour, la menace change de forme et l'essai doit le dire. */
dit(app.indexOf("name:desechapper(String(d.name||\"\"))") !== -1,
  "discoveryIconHTML decode encore le nom avant de dessiner (index.html)");

/* ── 2. charger les gabarits reels ── */
function chargerArt(source) {
  const bac = {};
  new Function("globalThis", "window",
    source + "\nglobalThis.__ART=ART;globalThis.__APB=artPourBoisson;")(bac, bac);
  return { ART: bac.__ART, artPourBoisson: bac.__APB };
}
const SRC = readFileSync(join(R, "data", "drinkart.js"), "utf8");
const { ART, artPourBoisson } = chargerArt(SRC);
const noms = Object.keys(ART).sort();
dit(noms.length >= 20, noms.length + " gabarits charges depuis data/drinkart.js");

/* ── 3. chaque gabarit, le nom hostile ET la marque hostile ── */
const CHARGE = desechapper(EN_BASE);
function laisseSortir(svg) {
  /* Insensible a la casse : un gabarit peut passer le texte en majuscules. */
  return /<\/text>\s*<a\s+href/i.test(String(svg));
}
const troues = [];
for (const n of noms) {
  for (const champ of ["name", "brand"]) {
    const d = { id: "disc1", name: n, brand: n, color: "#88aacc", cl: 33, type: "soda", cat: "Soda" };
    d[champ] = CHARGE;
    let svg = "";
    try { svg = String(ART[n](d) || ""); } catch (e) { svg = ""; }
    if (laisseSortir(svg)) troues.push(n + " (" + champ + ")");
  }
}
dit(troues.length === 0, "aucun gabarit ne laisse sortir la balise"
  + (troues.length ? " — TROUES : " + troues.join(", ") : " (" + noms.length * 2 + " essais)"));

/* ── 4. la chaine complete, comme l'app la joue ── */
const svgChaine = String(artPourBoisson({
  id: "disc1", name: desechapper(EN_BASE), brand: "Milkis", color: "#aed6f1", cat: "Soda",
}) || "");
dit(svgChaine.length > 100, "artPourBoisson rend bien un dessin pour une marque a gabarit");
dit(!laisseSortir(svgChaine), "la chaine base -> desechapper -> dessin ne laisse rien sortir");
dit(svgChaine.indexOf("&lt;/TEXT&gt;") !== -1 || svgChaine.indexOf("&lt;/text&gt;") !== -1,
  "le texte hostile est bien PRESENT, mais echappe (le dessin n'est pas simplement vide)");

/* ── 5. PASSAGE TEMOIN : l'essai sait-il rougir ? ──
   On remet le defaut dans une COPIE en memoire de data/drinkart.js, puis on
   relance le meme controle. Sans ce passage, un essai qui ne mesure plus rien
   resterait vert pour toujours. */
/* L'ancre doit etre la ligne DE MILKIS, pas la premiere de la famille :
   cinq gabarits ecrivent desormais « +esc(FL)+'</text>' », et un replace de
   chaine ne touche que la PREMIERE occurrence. Le premier temoin que j'ai
   ecrit retirait donc la garde d'un AUTRE gabarit et restait vert en croyant
   mesurer milkis. On s'ancre sur ce qui n'appartient qu'a lui : la position
   y="179" et l'interlettrage variable. */
const ANCRE = "letter-spacing=\"'+ls+'\" fill=\"'+flc+'\"'+tfit+'>'+esc(FL)+'</text>'";
dit(SRC.split(ANCRE).length - 1 === 1, "temoin : la ligne de milkis est reconnaissable une seule fois");
const SANS_GARDE = SRC.replace(ANCRE, ANCRE.replace("esc(FL)", "FL"));
dit(SANS_GARDE !== SRC, "temoin : la garde est bien retiree de la copie");
const t = chargerArt(SANS_GARDE);
const svgTemoin = String(t.artPourBoisson({
  id: "disc1", name: desechapper(EN_BASE), brand: "Milkis", color: "#aed6f1", cat: "Soda",
}) || "");
dit(laisseSortir(svgTemoin), "temoin : sans la garde, la balise SORT — l'essai sait rougir");

console.log("\n  " + ok + "/" + (ok + rouge) + " controles\n");
process.exit(rouge ? 1 : 0);
