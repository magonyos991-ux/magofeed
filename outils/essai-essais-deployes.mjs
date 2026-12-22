/* ══ CHAQUE ESSAI EST AU DEPLOIEMENT, OU DIT POURQUOI IL N'Y EST PAS (T-004) ══
   POURQUOI CET ESSAI EXISTE. Mesure du 20/12/2026 : 73 essais dans outils/,
   32 seulement tournaient dans pages.yml. Les 41 autres ne gardaient rien, et
   rien ne disait si c'etait un oubli, un essai lent, un essai rouge ou un
   essai qui a besoin du reseau. Un essai que personne ne lance pourrit en
   silence : essai-carte-fiche est reste rouge des semaines pour une cle
   localStorage oubliee, et CLAUDE.md le classait « echec connu ».

   LA REGLE. Tout outils/essai-*.mjs est, dans .github/workflows/pages.yml :
     - soit LANCE sur une ligne de commande (« node outils/essai-X.mjs ») ;
     - soit nomme dans le bloc des essais dehors, une ligne par essai :
         #   dehors: essai-X — la raison, en clair
       avec une raison d'au moins quinze caracteres.
   Jamais les deux, jamais un essai dehors qui n'existe plus. Un nouvel essai
   oublie fait donc rougir ceci, et la personne qui l'ajoute doit choisir.

   Rien n'est lance ici : on lit deux choses du disque. Quelques millisecondes,
   aucun navigateur, aucun reseau. */
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { RACINE as R } from "./racine.mjs";
const yml = readFileSync(join(R, ".github/workflows/pages.yml"), "utf8");
const essais = readdirSync(join(R, "outils")).filter(f => /^essai-[a-z0-9-]+\.mjs$/.test(f)).map(f => f.replace(/\.mjs$/, "")).sort();

/* LANCES : seulement les lignes qui ne sont pas des commentaires. Un essai
   cite dans un commentaire (« essai-demarrage-leger N'EST PAS ICI ») n'est pas
   un essai qui tourne. */
const lances = new Set();
for (const ligne of yml.split("\n")) {
  if (/^\s*#/.test(ligne)) continue;
  /* Une ligne dont l'echec est avale (« || true », « ; true », « echo ») ne
     garde rien : elle ne compte pas comme lancee. */
  if (/\|\|\s*(true|:)|;\s*true\b|^\s*(run:\s*)?echo\b|continue-on-error/.test(ligne)) continue;
  for (const m of ligne.matchAll(/node outils\/(essai-[a-z0-9-]+)\.mjs/g)) lances.add(m[1]);
}
const dehors = new Map();
const doublonsDehors = [];
for (const m of yml.matchAll(/^\s*#\s+dehors:\s+(essai-[a-z0-9-]+)\s+—\s+(.*)$/gm)) {
  if (dehors.has(m[1])) doublonsDehors.push(m[1]);
  dehors.set(m[1], m[2].trim());
}

let echecs = 0;
function controle(ok, quoi, detail) {
  console.log(`  ${ok ? "ok   " : "ECHEC"} ${quoi}${detail ? "   " + detail : ""}`);
  if (!ok) echecs++;
}

const orphelins = essais.filter(e => !lances.has(e) && !dehors.has(e));
controle(orphelins.length === 0, "chaque essai est lance ou dit pourquoi il est dehors",
  orphelins.length ? orphelins.length + " sans decision : " + orphelins.join(", ") : essais.length + " essais");
const lesDeux = essais.filter(e => lances.has(e) && dehors.has(e));
controle(lesDeux.length === 0, "aucun essai n'est a la fois lance et dehors", lesDeux.join(", "));
const fantomes = [...dehors.keys()].filter(e => !essais.includes(e));
controle(fantomes.length === 0, "aucun essai dehors qui n'existe plus", fantomes.join(", "));
const lancesFantomes = [...lances].filter(e => !essais.includes(e));
controle(lancesFantomes.length === 0, "aucun essai lance qui n'existe plus", lancesFantomes.join(", "));
const courtes = [...dehors].filter(([, r]) => r.length < 15).map(([e]) => e);
controle(courtes.length === 0, "chaque raison dit quelque chose (15 caracteres au moins)", courtes.join(", "));
controle(doublonsDehors.length === 0, "aucun essai nomme deux fois dehors", doublonsDehors.join(", "));

console.log(`\n  ${lances.size} lances, ${dehors.size} dehors, ${essais.length} essais dans outils/`);
if (echecs) { console.log(`\n  ${echecs} CONTROLE(S) EN ECHEC`); process.exit(1); }
console.log("\n  tout est en ordre");
