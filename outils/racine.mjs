/* ══ LA RACINE DU DEPOT, DEDUITE, JAMAIS ECRITE EN DUR ═════════════════════
   POURQUOI CE FICHIER EXISTE. Trente-neuf outils de ce dossier portaient
   « const R = "/home/user/magofeed" ». Chacun ne pouvait donc tourner que sur
   une seule machine — et c'est une des raisons pour lesquelles un seul des 46
   essais du depot etait branche au deploiement : on ne peut pas brancher a une
   mise en ligne un controle qui ne demarre nulle part ailleurs.

   Mesure du 28/11/2026 : le gate venait d'accueillir deux essais d'ecran, et
   le deploiement s'est arrete sur « ENOENT: no such file or directory, open
   '/home/user/magofeed/functions-a-deployer/outils-admin.js' » — sur un runner
   GitHub, ou le depot vit dans /home/runner/work/magofeed/magofeed.

   Ce fichier rend la racine du depot a partir de sa propre position, sans
   trailing slash pour que « RACINE + "/index.html" » reste propre. Sur la
   machine de developpement, la valeur est identique au chemin qui etait ecrit
   en dur : aucun outil ne change de comportement ici. Ailleurs, ils marchent.

   MAGO_RACINE reste prioritaire : quelques outils l'employaient deja pour
   travailler sur une copie du depot. */
import { fileURLToPath } from "node:url";

export const RACINE = process.env.MAGO_RACINE
  || fileURLToPath(new URL("..", import.meta.url)).replace(/\/+$/, "");
export default RACINE;
