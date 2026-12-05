/* ══ CE QUE LE BOUTON POURRAIT SUPPRIMER CHEZ GOOGLE ════════════════════════
   POURQUOI CE FICHIER EXISTE. Le bouton « Déployer le serveur » lance

       firebase deploy --only firestore:rules,firestore:indexes,functions
                       --non-interactive --force

   Et « --force » a un sens precis dans firebase-tools : un index qui existe
   DANS LE PROJET mais pas dans functions-a-deployer/firestore.indexes.json est
   SUPPRIME, sans question (api.js : shouldDeleteIndexes = options.force, puis
   « for (const index of indexesToDelete) await this.deleteIndex(index) »).

   POURQUOI CE N'EST PAS THEORIQUE ICI. L'app elle-meme invite a creer des
   index a la main : « Créer l'index manquant » (index.html, deux ecrans
   d'administration) et le lien en un clic ecrit dans _meta/santePoints par
   points-et-parrainage.js quand une requete tombe sur failed-precondition. Un
   index cree par ce chemin-la n'est PAS dans le fichier du depot. Le
   deploiement suivant l'efface, et la requete qui en dependait retombe en
   panne — sans qu'aucun ecran ne dise pourquoi.

   CE QUE CE CONTROLE FAIT, ET CE QU'IL NE FAIT PAS. Il compare la liste
   REELLE du projet au fichier du depot et refuse le deploiement si le projet
   porte un index que le fichier ignore. Il ne juge pas si cet index est utile :
   il refuse d'en perdre un en silence. Le remede est alors au choix — ajouter
   l'index au fichier (c'est ce qu'il faut faire s'il sert), ou le supprimer
   d'abord dans la console si l'on veut vraiment s'en debarrasser.
   outils/controle-index.mjs, lui, fait l'inverse : il verifie que le FICHIER
   n'a pas perdu un index dont une requete du code a besoin. Les deux sont
   necessaires et aucun ne remplace l'autre.

   USAGE
     firebase firestore:indexes --project <projet> > /tmp/projet.json
     node outils/comparer-index-du-projet.mjs /tmp/projet.json
   Code de sortie 0 si rien ne serait perdu, 1 sinon, 2 si la liste du projet
   est illisible — jamais 0 par defaut : un controle qui ne peut pas mesurer
   doit le dire, pas annoncer le succes.
   ────────────────────────────────────────────────────────────────────────── */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { RACINE } from "./racine.mjs";

const chemin = process.argv[2];
if (!chemin) {
  console.error("ARRET : donne le fichier JSON rendu par « firebase firestore:indexes ».");
  process.exit(2);
}

function lire(f, quoi) {
  let brut;
  try { brut = readFileSync(f, "utf8"); }
  catch (e) { console.error("ARRET : " + quoi + " illisible (" + f + ") : " + e.message); process.exit(2); }
  try { return JSON.parse(brut); }
  catch (e) {
    /* LE CLI PEUT PARLER AVANT SON JSON. « firebase firestore:indexes » ecrit
       bien la specification en JSON sur la sortie standard, mais firebase-tools
       y glisse parfois un avis de mise a jour ou une ligne d'authentification.
       On retente donc sur le plus grand bloc entre accolades, et on ne tombe
       en code 2 que si cela echoue aussi — jamais en silence. */
    const d = brut.indexOf("{"), fin = brut.lastIndexOf("}");
    if (d !== -1 && fin > d) {
      try { return JSON.parse(brut.slice(d, fin + 1)); } catch (e2) { /* on tombe plus bas */ }
    }
    console.error("ARRET : " + quoi + " n'est pas du JSON (" + f + ") : " + e.message);
    console.error("Les 200 premiers caracteres : " + brut.slice(0, 200));
    process.exit(2);
  }
}

const projet = lire(chemin, "la liste du projet");
const fichier = lire(join(RACINE, "functions-a-deployer", "firestore.indexes.json"), "le fichier du depot");

/* « firebase firestore:indexes » rend {indexes, fieldOverrides} ; avec --json
   il enveloppe dans {status, result}. On accepte les deux formes, et on refuse
   de deviner si aucune ne s'y trouve. */
const corps = (projet && projet.result && typeof projet.result === "object") ? projet.result : projet;
if (!corps || !Array.isArray(corps.indexes)) {
  console.error("ARRET : la liste du projet ne porte pas de tableau « indexes ». "
    + "Verifie la commande : firebase firestore:indexes --project <projet>");
  process.exit(2);
}

/* L'ORDRE DES CHAMPS COMPTE dans un index composite : on ne trie pas. En
   revanche Google ajoute __name__ en fin de certains index et le fichier du
   depot ne l'ecrit jamais : on le retire des deux cotes pour ne pas crier au
   loup. Un index a un seul champ est gere par Firestore tout seul et n'est
   jamais dans le fichier : on l'ignore aussi. */
function empreinte(ix) {
  const sens = (c) => c.order || c.arrayConfig
    || (c.vectorConfig ? "VECTOR:" + JSON.stringify(c.vectorConfig) : "?");
  const champs = (ix.fields || [])
    .filter((c) => c.fieldPath !== "__name__")
    .map((c) => c.fieldPath + ":" + sens(c));
  return String(ix.collectionGroup) + "|" + String(ix.queryScope || "COLLECTION") + "|" + champs.join(",");
}
const utile = (ix) => (ix.fields || []).filter((c) => c.fieldPath !== "__name__").length >= 2;

const auFichier = new Set((fichier.indexes || []).map(empreinte));
const perdus = corps.indexes.filter(utile).filter((ix) => !auFichier.has(empreinte(ix)));

/* Les « fieldOverrides » partent par le meme chemin et le meme --force. Le
   fichier du depot n'en a aucun : s'il en apparait un dans le projet, le
   deploiement l'effacerait. */
const ovFichier = new Set((fichier.fieldOverrides || []).map((o) => String(o.collectionGroup) + "|" + String(o.fieldPath)));
const ovPerdus = (corps.fieldOverrides || []).filter((o) => !ovFichier.has(String(o.collectionGroup) + "|" + String(o.fieldPath)));

console.log("Index dans le projet : " + corps.indexes.length
  + " (dont " + corps.indexes.filter(utile).length + " composites)"
  + " ; dans le fichier du depot : " + (fichier.indexes || []).length);

if (!perdus.length && !ovPerdus.length) {
  console.log("TOUT EST SUR : le deploiement ne supprimerait aucun index ni exception de champ.");
  process.exit(0);
}

for (const ix of perdus) {
  console.error("::error::Le deploiement SUPPRIMERAIT cet index du projet : " + empreinte(ix)
    + " — il n'est pas dans functions-a-deployer/firestore.indexes.json.");
}
for (const o of ovPerdus) {
  console.error("::error::Le deploiement SUPPRIMERAIT cette exception de champ : "
    + o.collectionGroup + "." + o.fieldPath);
}
console.error("");
console.error("ARRET AVANT TOUT DEPLOIEMENT. Rien n'a ete touche chez Google.");
console.error("Au choix :");
console.error("  — si ces index servent (c'est le cas de tout index cree par un lien");
console.error("    « Créer l'index manquant »), recopie-les dans");
console.error("    functions-a-deployer/firestore.indexes.json, puis relance ;");
console.error("  — si tu veux vraiment t'en debarrasser, supprime-les d'abord dans la");
console.error("    console Firebase, pour que ce soit un geste et pas un effet de bord.");
console.error("Le JSON a recopier est dans " + chemin + " (etape precedente du journal).");
process.exit(1);
