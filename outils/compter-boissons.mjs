/* ══ COMBIEN DE BOISSONS LE CATALOGUE PORTE-T-IL ? ══════════════════════════
   POURQUOI CE FICHIER EXISTE. La chaine de publication a besoin d'un ancrage
   qui ne PERIME PAS pour savoir si les pages de partage « Ou trouver X » sont
   toutes la. Les deux ancrages existants perimaient :

     - f/manifest.json dit « count: 688 ». C'est le compte du dernier passage
       du generateur dont le resultat a ete COMMITE, le 13 octobre. Le CI ne
       recommit jamais ce fichier, donc ce nombre est gele pour toujours. Le
       garde-fou des 90 % de growth/build-share-pages.js s'y compare : son
       seuil vaut donc 619 alors que le catalogue en porte 4450.
     - le nombre de pages commitees dans f/ vaut 692, meme raison.

   Consequence mesuree par la relecture du 29/11 : un effondrement du catalogue
   de 4450 a 620 boissons passait le garde-fou des 90 %, produisait 791 pages,
   et franchissait aussi le plancher des 692 pages commitees. 3 830 liens
   « Ou trouver X » devenaient des 404 sans que rien ne rougisse.

   Le catalogue lui-meme, lui, ne perime pas : il est dans le depot, a cote des
   pages. Une page par boisson native, plus les renvois de fusion — donc le
   nombre de pages publiees ne doit JAMAIS descendre sous le nombre de
   boissons.

   Il n'ouvre aucun navigateur et ne lit qu'un fichier : 40 millisecondes.
   Il sort en code 2 — jamais 0 — s'il ne peut pas compter.

   node outils/compter-boissons.mjs        -> ecrit le nombre, et rien d'autre
   ────────────────────────────────────────────────────────────────────────── */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { RACINE } from "./racine.mjs";

let src;
try {
  src = readFileSync(join(RACINE, "data", "drinks.js"), "utf8");
} catch (e) {
  console.error("ARRET : data/drinks.js est illisible — " + e.message);
  process.exit(2);
}
/* La banniere de tete du fichier de donnees, et rien d'autre : ancree a la
   position zero, sans drapeau global. Ce n'est pas un nettoyeur de
   commentaires (voir outils/sans-commentaires.mjs, le seul du depot). */
let DRINKS;
try {
  DRINKS = new Function(src.replace(/^\/\*[\s\S]*?\*\//, "") + "\nreturn DRINKS;")();
} catch (e) {
  console.error("ARRET : data/drinks.js ne s'evalue pas — " + e.message);
  process.exit(2);
}
if (!Array.isArray(DRINKS) || DRINKS.length === 0) {
  console.error("ARRET : DRINKS n'est pas un tableau non vide. Compter zero boisson serait "
    + "un ancrage que tout franchit : on refuse de rendre un chiffre faux.");
  process.exit(2);
}
process.stdout.write(String(DRINKS.length));
