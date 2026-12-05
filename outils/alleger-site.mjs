/* ════════════════════════════════════════════════════════════════════════════
   ALLEGER CE QUI PART SUR LE RESEAU, SANS TOUCHER AUX SOURCES
   ----------------------------------------------------------------------------
   Mesure sur telephone milieu de gamme en 4G lente, avant : 8,1 secondes avant
   que l'application soit utilisable. Deux causes, mesurees :

     reception du index.html         6 233 ms   583 Ko compresses
     data/textes.js                  4 995 ms   334 Ko compresses

   textes.js porte les DIX langues. Chacun n'en lit qu'une — et un francophone
   n'en lit aucune, puisque tr() rend la cle telle quelle quand la langue est
   le francais. On telechargeait 334 Ko pour rien.

   Ce script ne modifie AUCUN fichier du depot. Il ecrit dans _site/, c'est-a-
   dire uniquement ce qui part en ligne. Les sources restent lisibles, avec
   leurs commentaires, pour qui travaille dessus.

   Il fait deux choses :
   1. decouper data/textes.js en une coquille (les fonctions, table vide) plus
      un fichier par langue, charge seulement si la langue n'est pas le francais
   2. retirer les commentaires de ce qui est livre — 30 % de index.html, et au
      passage cesser de publier tout le raisonnement de conception

   SI QUELQUE CHOSE ECHOUE, ON NE LIVRE PAS UNE VERSION ABIMEE : le fichier
   d'origine est recopie tel quel et le script le dit. Un site lent vaut mieux
   qu'un site casse.
════════════════════════════════════════════════════════════════════════════ */
import { readFileSync, writeFileSync, mkdirSync, existsSync, readdirSync } from "node:fs";
import { retirerCommentairesJs } from "./sans-commentaires.mjs";
import { gzipSync } from "node:zlib";

const SITE = process.argv[2] || "_site";
if (!existsSync(SITE)) { console.error("Dossier introuvable : " + SITE); process.exit(1); }

const ko = (b) => (Buffer.byteLength(b) / 1024).toFixed(0);
const koz = (b) => (gzipSync(Buffer.from(b)).length / 1024).toFixed(0);
let gagne = 0;

/* ── 1. LES TEXTES, UNE LANGUE A LA FOIS ─────────────────────────────────── */
function decouperTextes() {
  const src = readFileSync("data/textes.js", "utf8");
  const g = {};
  try { (new Function("window", src + "\nwindow.__T=TEXTES;"))(g); } catch (e) {
    console.warn("  textes.js : non evaluable (" + e.message.slice(0, 60) + ") — laisse tel quel");
    return;
  }
  const T = g.__T;
  if (!T || typeof T !== "object") { console.warn("  textes.js : TEXTES introuvable — laisse tel quel"); return; }

  const langues = {};
  for (const cle of Object.keys(T)) for (const lg of Object.keys(T[cle] || {})) langues[lg] = 1;
  const listeLangues = Object.keys(langues).sort();

  /* La coquille : le fichier d'origine avec la grande table remplacee par {}.
     On repere la table par son ouverture exacte, pas par une acrobatie. */
  const marque = "var TEXTES = {";
  const i = src.indexOf(marque);
  if (i === -1) { console.warn("  textes.js : debut de table introuvable — laisse tel quel"); return; }
  /* Fin de la table : l'accolade qui equilibre, en ignorant ce qui est dans
     une chaine. Les traductions contiennent des accolades ({n}, {t}). */
  /* IL FAUT AUSSI SAUTER LES COMMENTAIRES. Premiere version : elle ne les
     sautait pas, et les commentaires de ce fichier sont en francais — « l'app »,
     « l'avis ». L'apostrophe passait pour une ouverture de chaine qui ne se
     fermait jamais, et la fin de table etait trouvee 800 000 caracteres trop
     loin, en plein milieu d'une fonction. */
  let p = 0, j = i + marque.length - 1, dans = null, ech = false, fin = -1;
  for (; j < src.length; j++) {
    const c = src[j], d = src[j + 1];
    if (dans) { if (ech) ech = false; else if (c === "\\") ech = true; else if (c === dans) dans = null; continue; }
    if (c === "/" && d === "*") { const f = src.indexOf("*/", j + 2); if (f === -1) break; j = f + 1; continue; }
    if (c === "/" && d === "/") { const f = src.indexOf("\n", j); if (f === -1) break; j = f; continue; }
    if (c === '"' || c === "'") { dans = c; continue; }
    if (c === "{") p++;
    else if (c === "}") { p--; if (!p) { fin = j; break; } }
  }
  if (fin === -1) { console.warn("  textes.js : fin de table introuvable — laisse tel quel"); return; }

  const coquille = src.slice(0, i) + "var TEXTES = {}" + src.slice(fin + 1);
  /* Garde-fou : la coquille doit rester du JavaScript valide ET garder tr(). */
  try {
    const t = {}; (new Function("window", coquille + "\nwindow.__ok=(typeof tr===\"function\"&&typeof trh===\"function\");"))(t);
    if (!t.__ok) throw new Error("tr/trh absentes de la coquille");
  } catch (e) {
    console.warn("  textes.js : coquille invalide (" + e.message.slice(0, 60) + ") — laisse tel quel");
    return;
  }

  const avant = readFileSync(SITE + "/data/textes.js");
  writeFileSync(SITE + "/data/textes.js", coquille);
  mkdirSync(SITE + "/data", { recursive: true });
  let totalLangues = 0;
  for (const lg of listeLangues) {
    const une = {};
    for (const cle of Object.keys(T)) { const v = T[cle] && T[cle][lg]; if (v) une[cle] = { [lg]: v }; }
    const corps = "/* Magofeed — textes " + lg + ", genere au deploiement. Source : data/textes.js */\n"
      + "TEXTES = " + JSON.stringify(une) + ";\n";
    writeFileSync(SITE + "/data/textes." + lg + ".js", corps);
    totalLangues += gzipSync(Buffer.from(corps)).length;
  }
  const g1 = gzipSync(avant).length, g2 = gzipSync(Buffer.from(coquille)).length;
  const moyenne = Math.round(totalLangues / listeLangues.length);
  gagne += (g1 - g2);
  console.log("  textes : " + koz(avant) + " Ko -> " + koz(coquille) + " Ko de coquille"
    + " + " + (moyenne / 1024).toFixed(0) + " Ko pour UNE langue (" + listeLangues.length + " fichiers)");
  console.log("           un francophone ne telecharge plus que la coquille.");
}

/* ── 2. LES COMMENTAIRES NE PARTENT PLUS EN LIGNE ────────────────────────── */
/* LE SCANNER VIT MAINTENANT DANS outils/sans-commentaires.mjs, ET IL N'Y EN A
   PLUS QU'UN. Il etait ici en propre, et les garde-fous en avaient un autre, a
   expressions regulieres. Les deux ne voyaient pas le meme fichier — 29,1 %
   retire ici, 31,2 % par le garde-fou — donc le garde-fou pouvait etre aveugle
   a une phrase que ce fichier-ci livrait. Le detail des trois defauts est dans
   l'en-tete de sans-commentaires.mjs. Le garde-fou de compilation ci-dessous
   reste : si le nettoyage casse un bloc, c'est le bloc d'origine qui part. */

function allegerIndex() {
  const chemin = SITE + "/index.html";
  const src = readFileSync(chemin, "utf8");
  const avant = gzipSync(Buffer.from(src)).length;
  /* Les commentaires HTML d'abord, sauf la mention de droits d'auteur en tete :
     elle est la preuve de propriete intellectuelle, elle reste. */
  let out = "", reste = src, premier = true;
  for (;;) {
    const i = reste.indexOf("<!--");
    if (i === -1) { out += reste; break; }
    const f = reste.indexOf("-->", i + 4);
    if (f === -1) { out += reste; break; }
    const bloc = reste.slice(i, f + 3);
    out += reste.slice(0, i);
    if (premier && /©|Copyright|droits/i.test(bloc)) { out += bloc; premier = false; }
    reste = reste.slice(f + 3);
  }
  /* Puis chaque bloc <script> sans attribut src. */
  let res = "", pos = 0;
  const re = /<script(?![^>]*\ssrc=)([^>]*)>([\s\S]*?)<\/script>/gi;
  /* L'AVERTISSEMENT NOMME LE BLOC ET LA CAUSE. Il disait seulement « un bloc
     n'a pas pu etre allege ». Avec neuf blocs dans index.html, dont un module
     de six mille lignes, cela n'aidait personne a trouver la ligne fautive —
     et le repli coute de 1 a 263 Ko selon le bloc touche. */
  let m, casses = [], noBloc = 0;
  while ((m = re.exec(out)) !== null) {
    noBloc++;
    const corps = m[2];
    let net = corps;
    try {
      net = retirerCommentairesJs(corps);
      /* Garde-fou : le resultat doit rester analysable. On n'EXECUTE pas (le
         code touche au DOM), on verifie seulement qu'il se compile. */
      if (!/\bmodule\b/i.test(m[1])) new Function(net);
    } catch (e) {
      net = corps;
      casses.push("bloc #" + noBloc + " : " + String((e && e.message) || e).split("\n")[0]);
    }
    res += out.slice(pos, m.index) + "<script" + m[1] + ">" + net + "</script>";
    pos = m.index + m[0].length;
  }
  res += out.slice(pos);
  if (casses.length) {
    console.warn("  index.html : un bloc n'a pas pu etre allege, il est livre tel quel — "
      + casses.join(" ; "));
  }
  writeFileSync(chemin, res);
  const apres = gzipSync(Buffer.from(res)).length;
  gagne += (avant - apres);
  console.log("  index.html : " + ko(src) + " Ko -> " + ko(res) + " Ko brut   ("
    + (avant / 1024).toFixed(0) + " -> " + (apres / 1024).toFixed(0) + " Ko compresses)");
}

/* ── 3. LES TRANCHES app/*.js, QUAND IL Y EN AURA ───────────────────────── */
/* POURQUOI CETTE FONCTION EXISTE AVANT LA PREMIERE TRANCHE. Le bloc <script>
   de 31 225 lignes de index.html va etre coupe en fichiers app/*.js — c'est ce
   qu'une amie developpeuse a conseille a Ilias, et il a choisi « par tranches,
   sans build ». allegerIndex() ci-dessus ne nettoie QUE les blocs <script>
   SANS attribut src : une tranche partirait donc en ligne avec tous ses
   commentaires.

   CE QUE CA COUTERAIT, MESURE. index.html passe de 2344 a 1546 Ko ici : les
   commentaires font un TIERS du fichier, parce que ce depot commente le
   pourquoi de chaque correction. Une tranche de 31 185 lignes emporterait donc
   environ 800 Ko de commentaires chez chaque visiteur, sur sa connexion
   mobile. Ce n'est pas un detail d'octets : c'est le temps d'ouverture de
   l'app.

   Le garde-fou de compilation est le meme que pour index.html : si le
   nettoyage casse le fichier, c'est l'original qui part en ligne, avec un
   avertissement qui NOMME le fichier et la cause. Et si la tranche tombe au
   milieu d'une construction (une fonction coupee en deux), new Function()
   refusera le morceau : le repli protege ce cas aussi. */
function allegerTranches() {
  const dossier = SITE + "/app";
  if (!existsSync(dossier)) {
    console.log("  app/ : aucune tranche (le code vit encore entierement dans index.html)");
    return;
  }
  const fichiers = readdirSync(dossier).filter((x) => x.endsWith(".js")).sort();
  if (!fichiers.length) { console.log("  app/ : dossier present mais vide"); return; }
  const casses = [];
  let brutAvant = 0, brutApres = 0, zAvant = 0, zApres = 0;
  for (const nom of fichiers) {
    const p = dossier + "/" + nom;
    const src = readFileSync(p, "utf8");
    let net = src;
    try {
      net = retirerCommentairesJs(src);
      new Function(net);
    } catch (e) {
      net = src;
      casses.push(nom + " : " + String((e && e.message) || e).split("\n")[0]);
    }
    writeFileSync(p, net);
    brutAvant += Buffer.byteLength(src); brutApres += Buffer.byteLength(net);
    zAvant += gzipSync(Buffer.from(src)).length; zApres += gzipSync(Buffer.from(net)).length;
  }
  gagne += (zAvant - zApres);
  if (casses.length) {
    console.warn("  app/ : " + casses.length + " tranche(s) livree(s) telles quelles — "
      + casses.join(" ; "));
  }
  console.log("  app/ : " + fichiers.length + " tranche(s), "
    + (brutAvant / 1024).toFixed(0) + " Ko -> " + (brutApres / 1024).toFixed(0) + " Ko brut   ("
    + (zAvant / 1024).toFixed(0) + " -> " + (zApres / 1024).toFixed(0) + " Ko compresses)");
}

console.log("Allegement de ce qui part en ligne :");
decouperTextes();
allegerIndex();
allegerTranches();
console.log("  total economise sur le reseau : " + (gagne / 1024).toFixed(0) + " Ko compresses");
