/* © 2026 Magofeed — Tous droits réservés / All rights reserved.
   Titulaire des droits (mention légale) : Ilias Benabdellah. */

/* ══ OU PEUT-ON COUPER index.html SANS RIEN CASSER ? ═══════════════════════
   POURQUOI CET OUTIL EXISTE. index.html porte 39 362 lignes, dont UN bloc
   <script> classique de 31 156. Mesure du 03/12 : une parenthese en trop a la
   ligne 29 530 tue ce bloc en entier — zero fonction de base sur quatre,
   l'application ne finit jamais de demarrer. Le filet de securite en tete de
   fichier fait son travail (un message et un bouton Recharger au lieu d'un
   ecran noir), mais recharger ne repare rien : l'erreur est dans le fichier
   publie. Decouper ce bloc confine donc une erreur de syntaxe a son morceau.

   LA TRANSFORMATION EST PLUS SURE QU'IL N'Y PARAIT. Un <script src> classique,
   sans async ni defer, s'execute exactement LA OU IL EST ECRIT dans la page.
   Couper le bloc et remplacer la partie sortie par un <script src> pose au
   meme endroit preserve donc l'ordre d'execution octet pour octet. C'est deja
   ce que font les dix fichiers data/*.js : aucune etape de build, on publie en
   poussant un commit.

   MAIS IL Y A UN PIEGE, ET C'EST LUI QUI DECIDE OU COUPER. Le hissage (var et
   function remontes en tete) se fait PAR SCRIPT, pas par page. Avant la coupe,
   un « window.f = f » a la ligne 40 trouve « function f » definie a la ligne
   9 000 : meme script, donc f est hissee. Apres la coupe, si f part dans le
   second fichier, cette meme ligne 40 leve une ReferenceError.
   Le critere de surete est donc precis et verifiable : AUCUN nom declare APRES
   la coupe ne doit etre lu par du code qui S'EXECUTE AU CHARGEMENT AVANT elle.

   ═══ CE QUE LA PREMIERE VERSION DE CET OUTIL A FAIT DE FAUX ═══════════════
   Elle comptait les accolades a la main pour savoir ou la profondeur revenait
   a zero. Ce compteur ne gerait ni les gabarits multi-lignes ni les
   expressions regulieres : une accolade dans l'un d'eux decale la profondeur
   pour TOUT le reste du fichier. Resultat, elle annonçait « 82 noms declares »
   et « 14 lignes qui s'executent » la ou un comptage independant par
   indentation en trouvait 1 341 et 206, et « la coupe la plus tardive qui
   tient est a la ligne 1367 » sur 31 156 — un chiffre qui aurait du sauter aux
   yeux tout seul. Elle rendait donc 270 coupes « sures » depuis une mesure
   cassee, avec l'aplomb d'un outil qui sait.
   C'est pourquoi cette version emploie acorn, l'analyseur syntaxique qu'eslint
   utilise deja dans ce depot : les frontieres d'instructions viennent d'un
   vrai arbre, pas d'un comptage de caracteres. Un outil qui mesure de travers
   est pire qu'un outil absent, parce qu'on le croit.

   CE QUE CET OUTIL NE FAIT PAS. Il ne coupe rien. Il mesure, il nomme les
   collisions, et il rend les coupes qui tiennent. C'est volontaire : un
   decoupage se fait une tranche a la fois, avec le portail complet vert et un
   deploiement verifie entre chaque.

   Lancer :  node outils/coutures-index.mjs
             node outils/coutures-index.mjs --ligne 29000
   ========================================================================== */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { createRequire } from "node:module";
import { RACINE } from "./racine.mjs";

const require = createRequire(import.meta.url);
let acorn;
try { acorn = require("acorn"); }
catch (e) {
  /* CODE 2 : « je n'ai pas pu mesurer », pas « tout va bien ». */
  console.error("ARRET : acorn est introuvable — cet outil n'a RIEN mesure");
  console.error("Remede : npm ci (acorn arrive avec eslint)");
  process.exit(2);
}

const src = readFileSync(join(RACINE, "index.html"), "utf8");

/* ── Le gros bloc : le plus grand <script> ni src ni module ───────────────── */
const blocs = [];
{
  const re = /<script([^>]*)>([\s\S]*?)<\/script>/g;
  let m;
  while ((m = re.exec(src))) blocs.push({ attrs: m[1] || "", corps: m[2] || "" });
}
const classiques = blocs.filter((b) => !/\bsrc=/.test(b.attrs) && !/type="module"/.test(b.attrs));
if (!classiques.length) {
  console.error("ARRET : aucun bloc <script> classique en ligne dans index.html — cet outil n'a RIEN mesure");
  process.exit(2);
}
const gros = classiques.sort((a, b) => b.corps.split("\n").length - a.corps.split("\n").length)[0];
const lignesBloc = gros.corps.split("\n");
const nbLignes = lignesBloc.length;

let arbre;
try {
  arbre = acorn.parse(gros.corps, { ecmaVersion: "latest", locations: true, allowReturnOutsideFunction: false });
} catch (e) {
  /* Si le bloc ne parse pas, l'app est deja cassee : on le dit, on ne devine pas. */
  console.error("ARRET : le gros bloc de index.html ne parse pas — " + String(e && e.message).slice(0, 120));
  console.error("Cet outil n'a RIEN mesure. Repare d'abord la syntaxe.");
  process.exit(2);
}

/* ── Les instructions de premier niveau, avec leurs lignes exactes ────────── */
const DECLARATIONS = new Set(["FunctionDeclaration", "ClassDeclaration", "VariableDeclaration"]);
const instr = arbre.body.map((n) => ({
  type: n.type,
  ligne: n.loc.start.line,
  fin: n.loc.end.line,
  noeud: n,
  declare: DECLARATIONS.has(n.type),
}));

/* Les noms que chaque instruction DECLARE au premier niveau. */
function nomsDeclares(n) {
  const out = [];
  if (n.type === "FunctionDeclaration" || n.type === "ClassDeclaration") {
    if (n.id && n.id.name) out.push(n.id.name);
  } else if (n.type === "VariableDeclaration") {
    for (const d of n.declarations) {
      /* On ne traite que la forme simple « var x = … ». Une deconstruction
         (« var {a,b} = … ») est rare au premier niveau ici ; si elle apparait,
         elle est comptee comme NON reconnue et le controle du bas le dit, pour
         qu'on ne croie pas avoir tout vu. */
      if (d.id && d.id.type === "Identifier") out.push(d.id.name);
      else out.push(null);
    }
  }
  return out;
}

const declareParNom = new Map();   /* nom -> index d'instruction */
let declarationsNonReconnues = 0;
instr.forEach((it, i) => {
  if (!it.declare) return;
  for (const nom of nomsDeclares(it.noeud)) {
    if (nom === null) { declarationsNonReconnues++; continue; }
    if (!declareParNom.has(nom)) declareParNom.set(nom, i);
  }
});

/* ── Les noms LUS par une instruction, a l'execution ──────────────────────── */
/* ON NE DESCEND PAS DANS LES CORPS DE FONCTION, et c'est la troisieme erreur
   que cet outil a commise avant de le faire. Il annonçait que la coupe a la
   ligne 28 000 casserait l'app, a cause de la ligne 21 849 :

       window.magoSessionLost = function(lastMail, provider){

   C'est l'affectation d'une FONCTION. Son corps lit bien signInGoogle et
   openAuthSheet, declarees 6 000 lignes plus loin — mais seulement quand on
   l'APPELLE, c'est-a-dire quand la personne a perdu sa session, pas au
   chargement. Compter ces lectures fabriquait deux collisions imaginaires qui
   bloquaient a elles seules toutes les coupes avant la ligne 29 000.
   On saute donc les corps de fonction et de classe — SAUF quand la fonction
   est immediatement appelee (« (function(){…})() »), puisque la son corps
   tourne bel et bien au chargement.
   LIMITE DITE A VOIX HAUTE : une fonction rangee dans une variable puis
   appelee plus bas DANS LA MEME instruction de premier niveau echapperait a ce
   raisonnement. Le compteur affiche plus bas dit combien de corps ont ete
   sautes, pour qu'on sache de quoi cet outil ne repond pas. */
let corpsSautes = 0;
const PORTE_UN_CORPS = new Set(["FunctionExpression", "ArrowFunctionExpression",
  "FunctionDeclaration", "ClassExpression", "ClassDeclaration"]);
function identifiantsLus(n) {
  const out = new Set();
  const vu = new Set();
  (function marche(x, parent, cle) {
    if (!x || typeof x !== "object" || vu.has(x)) return;
    if (Array.isArray(x)) { for (const y of x) marche(y, parent, cle); return; }
    if (!x.type) { for (const k of Object.keys(x)) marche(x[k], x, k); return; }
    vu.add(x);
    if (PORTE_UN_CORPS.has(x.type)) {
      const appeleeToutDeSuite = parent
        && (parent.type === "CallExpression" || parent.type === "NewExpression")
        && cle === "callee";
      if (!appeleeToutDeSuite) { corpsSautes++; return; }
    }
    if (x.type === "Identifier") {
      /* « a.b » : b n'est pas une lecture de global. « {b: 1} » non plus. */
      const estPropriete = parent
        && ((parent.type === "MemberExpression" && cle === "property" && !parent.computed)
          || (parent.type === "Property" && cle === "key")
          || (parent.type === "MethodDefinition" && cle === "key"));
      if (!estPropriete) out.add(x.name);
      return;
    }
    for (const k of Object.keys(x)) {
      if (k === "loc" || k === "start" || k === "end" || k === "range") continue;
      marche(x[k], x, k);
    }
  })(n, null, null);
  return out;
}

const executantes = [];
instr.forEach((it, i) => { if (!it.declare) executantes.push(i); });
const lectures = new Map();
for (const i of executantes) lectures.set(i, identifiantsLus(instr[i].noeud));

/* ── Est-ce qu'une coupe avant l'instruction k tient ? ────────────────────── */
function evaluer(k) {
  const collisions = [];
  for (const i of executantes) {
    if (i >= k) continue;
    for (const nom of lectures.get(i)) {
      const ou = declareParNom.get(nom);
      if (ou !== undefined && ou >= k) {
        collisions.push({ ligneLecture: instr[i].ligne, nom, ligneDeclaration: instr[ou].ligne });
      }
    }
  }
  /* ══ ET LA SYNTAXE, QUE CET OUTIL NE REGARDAIT PAS ══════════════════════
     CE QU'IL MESURAIT, ET CE QU'IL NE MESURAIT PAS. Cet outil ne verifiait
     que le HISSAGE : « aucun nom declare apres la coupe n'est lu par du code
     qui s'execute avant ». C'est necessaire et ce n'est pas suffisant. Une
     coupe posee AU MILIEU d'une instruction ne produit aucune collision de
     hissage et casse pourtant les DEUX moitiés : le premier fichier finit sur
     une accolade ouverte, le second commence sur une accolade fermante.
     MESURE DU 05/12/2026, sur le vrai fichier : couper a la ligne 30782 du
     bloc — le « }); » qui ferme l'instruction commencee en 30779 — donne
     « Unexpected end of input » pour le reste et « Unexpected token '}' »
     pour la tranche. Zero collision de hissage, et l'app ne demarre plus.
     On compile donc les deux morceaux. C'est la verite de terrain : un
     morceau que new Function refuse ne s'executera pas dans un navigateur. */
  const garde = lignesBloc.slice(0, instr[k].ligne - 1).join("\n");
  const tranche = lignesBloc.slice(instr[k].ligne - 1).join("\n");
  let syntaxe = null;
  try { new Function(garde); } catch (e) { syntaxe = "le RESTE ne compile pas : " + String(e && e.message).split("\n")[0]; }
  if (!syntaxe) { try { new Function(tranche); } catch (e) { syntaxe = "la TRANCHE ne compile pas : " + String(e && e.message).split("\n")[0]; } }
  return { ok: collisions.length === 0 && !syntaxe, collisions, syntaxe,
           ligne: instr[k].ligne, apres: nbLignes - instr[k].ligne + 1 };
}

/* ── Soit une coupe precise, soit la liste de celles qui tiennent ─────────── */
const iArg = process.argv.indexOf("--ligne");
if (iArg !== -1) {
  const cible = Number(process.argv[iArg + 1]);
  let k = instr.findIndex((it) => it.ligne >= cible);
  if (k === -1) k = instr.length - 1;
  /* ══ LA LIGNE DEMANDEE N'EST PAS FORCEMENT UNE FRONTIERE ════════════════
     CE QUE CETTE BRANCHE FAISAIT, ET POURQUOI C'ETAIT TROMPEUR. Elle recalait
     la cible sur la frontiere d'instruction SUIVANTE, evaluait CELLE-LA, puis
     concluait « CETTE COUPE TIENT » et sortait en code 0. Elle repondait donc
     a une autre question que celle posee. Quelqu'un qui demande la ligne N,
     lit « CETTE COUPE TIENT » et coupe a N casse l'app : trois relectures
     independantes du 05/12/2026 ont mesure que, sur 56 lignes annoncees par
     des plans de decoupe, 19 tombaient DANS une instruction.
     Maintenant : si la ligne demandee n'est pas un debut d'instruction, c'est
     ROUGE, et le message nomme les frontieres juste avant et juste apres. */
  const debuts = instr.map((it) => it.ligne);
  if (debuts.indexOf(cible) === -1) {
    const avant = debuts.filter((l) => l < cible).pop();
    const apres = debuts.find((l) => l > cible);
    console.log("\n  COUPE DEMANDEE A LA LIGNE " + cible + " DU BLOC\n");
    console.log("  CETTE LIGNE N'EST PAS UNE FRONTIERE D'INSTRUCTION.");
    console.log("  Couper ici laisserait une instruction a cheval sur les deux fichiers :");
    console.log("  le reste finirait sur une accolade ouverte et la tranche commencerait");
    console.log("  sur une accolade fermante. Aucune collision de hissage, et l'app morte.");
    console.log("");
    console.log("  frontiere juste avant : " + (avant === undefined ? "(aucune)" : "ligne " + avant));
    console.log("  frontiere juste apres : " + (apres === undefined ? "(aucune)" : "ligne " + apres));
    console.log("\n  relance avec l'une des deux, pas avec " + cible + "\n");
    process.exit(1);
  }
  const r = evaluer(k);
  console.log("\n  COUPE DEMANDEE A LA LIGNE " + cible + " DU BLOC");
  console.log("  c'est bien un debut d'instruction de premier niveau\n");
  console.log("  lignes qui partiraient dans le second fichier : " + r.apres);
  console.log("  collisions de hissage : " + r.collisions.length);
  for (const c of r.collisions.slice(0, 20)) {
    console.log("    ligne " + c.ligneLecture + " lit « " + c.nom + " », declare ligne " + c.ligneDeclaration);
  }
  if (r.syntaxe) console.log("  SYNTAXE : " + r.syntaxe);
  console.log("\n  " + (r.ok
    ? "CETTE COUPE TIENT (hissage ET syntaxe verifies sur les deux moities)"
    : (r.syntaxe ? "CETTE COUPE CASSERAIT L'APP : " + r.syntaxe
                 : r.collisions.length + " COLLISION(S) — CETTE COUPE CASSERAIT L'APP")) + "\n");
  process.exit(r.ok ? 0 : 1);
}

console.log("\n  OU COUPER LE GROS BLOC DE index.html\n");
console.log("  bloc mesure                          : " + nbLignes + " lignes");
console.log("  instructions de premier niveau        : " + instr.length);
console.log("    dont declarations                  : " + instr.filter((i) => i.declare).length);
console.log("    dont code qui s'execute            : " + executantes.length);
console.log("  noms declares au premier niveau      : " + declareParNom.size);
console.log("  corps de fonction sautes (ils ne tournent pas au chargement) : " + corpsSautes);
if (declarationsNonReconnues) {
  console.log("  declarations NON reconnues (deconstructions) : " + declarationsNonReconnues
    + "  <- ce controle ne les suit pas, verifie-les a la main");
}

/* UN CONTROLE QUI NE TROUVE RIEN NE MESURE RIEN, ET DOIT LE DIRE. Le jour ou la
   structure du fichier change au point que plus une instruction n'est reconnue,
   cet outil rendrait « aucune coupe » avec le meme aplomb que « tout va bien ». */
if (instr.length < 50 || declareParNom.size < 50) {
  console.log("\n  ARRET : trop peu d'instructions reconnues (" + instr.length + " instructions, "
    + declareParNom.size + " noms) — cet outil ne mesure pas ce qu'il croit\n");
  process.exit(2);
}

const tiennent = [];
for (let k = 1; k < instr.length; k++) {
  const r = evaluer(k);
  if (r.ok) tiennent.push({ k, ligne: r.ligne, apres: r.apres });
}
console.log("  frontieres d'instruction qui TIENNENT : " + tiennent.length + " sur " + (instr.length - 1));

if (!tiennent.length) {
  console.log("\n  AUCUNE coupe simple ne tient : il faudra deplacer les exports");
  console.log("  (les lignes « window.x = x ») avec leur declaration.\n");
  process.exit(1);
}
const parTaille = tiennent.slice().sort((a, b) => b.apres - a.apres);
console.log("\n  les cinq coupes qui emportent le plus de lignes :");
for (const t of parTaille.slice(0, 5)) {
  console.log("    ligne " + String(t.ligne).padStart(6) + "  ->  " + String(t.apres).padStart(6) + " lignes dans le second fichier");
}
const tardive = tiennent[tiennent.length - 1];
console.log("\n  la plus tardive qui tient : ligne " + tardive.ligne + " (" + tardive.apres + " lignes)");
console.log("\n  Pour eprouver une coupe precise : node outils/coutures-index.mjs --ligne <n>\n");
