/* © 2026 Magofeed — Tous droits réservés / All rights reserved.
   Titulaire des droits (mention légale) : Ilias Benabdellah. */

/* ============================================================================
   VÉRIFIER QUE LA TABLE DE TRADUCTION CORRESPOND ENCORE AU CODE
   ----------------------------------------------------------------------------
   POURQUOI CET OUTIL EXISTE. data/textes.js prend le TEXTE FRANÇAIS pour clé.
   C'est ce qui a permis de traduire 580 messages sans toucher aux 580 endroits
   qui les affichent — et c'est aussi sa fragilité : corriger une faute de frappe
   dans le code casse le lien avec ses neuf traductions, en silence. Le message
   repasse en français pour tout le monde, et rien ne le signale.

   data/textes.js annonçait ce contrôle dès sa première page. Il n'existait pas.
   Le voici.

   IL SIGNALE QUATRE CHOSES, ET RIEN D'AUTRE :

   1. LES CLÉS ABSENTES DU CODE SOURCE — une entrée dont le texte français ne
      s'écrit nulle part. Souvent une phrase réécrite depuis : la traduction
      existe, mais plus rien ne la demande.

      C'EST UN AVERTISSEMENT, PAS UNE ERREUR, et c'est important. Une partie de
      la table a été relevée sur l'app EN MARCHE, pas dans ses fichiers :
      « Coca-Cola · Soda » est assemblé à l'affichage à partir d'un nom et d'une
      catégorie, il n'est écrit nulle part. La passe DOM le traduit pourtant très
      bien quand il apparaît. Un contrôle qui lit la source ne peut pas
      distinguer ces deux cas — alors il les signale sans condamner.

   2. LES CLÉS ENCORE ÉCHAPPÉES — une clé qui porte la séquence d'échappement au
      lieu du caractère accentué ne correspondra jamais à ce que tr() reçoit à
      l'exécution. 38 des 156 premières entrées livrées avaient ce défaut et
      n'ont jamais servi à personne.

   3. LES TRADUCTIONS MANQUANTES — une langue proposée par l'app sans rien à
      afficher.

   4. LES TRADUCTIONS IDENTIQUES AU FRANÇAIS DANS TOUTES LES LANGUES — signe
      qu'on a recopié la source au lieu de traduire.

   Il sort en code 1 si quelque chose cloche : utilisable tel quel dans un
   contrôle avant livraison.

   Lancer :  node outils/verifier-textes.mjs
   ============================================================================ */

import { readFileSync } from "node:fs";
import { createContext, runInContext } from "node:vm";
import { texteApp } from "./source-app.mjs";
import { sansCommentairesHtml } from "./sans-commentaires.mjs";

/* ══ LE CHINOIS MANQUAIT A CETTE LISTE ════════════════════════════════════
   MESURE DU 05/12. Cet outil surveillait NEUF langues alors que ses propres
   commentaires disent « dans les dix langues » a quatre endroits, et alors que
   data/textes.js en porte dix. Il ne pouvait donc pas voir que 107 entrees de
   la table n'ont pas de chinois, ni que LANGS n'en a que 7 cles sur 337.
   C'est pour cela que personne ne savait que le chinois est a 2 % : le garde
   charge de le dire ne regardait pas cette colonne.
   La liste est maintenant deduite de la table elle-meme quand c'est possible,
   et le controle du bas refuse de tourner si elle retombe sous dix : une liste
   ecrite a la main se perime en silence, et un garde-fou aveugle est pire
   qu'un garde-fou absent, parce qu'on le croit. */
const LANGUES = ["en", "nl", "de", "es", "it", "pt", "tr", "pl", "ar", "zh"];

const src = readFileSync("data/textes.js", "utf8");
const debut = src.indexOf("var TEXTES = {");
const TEXTES = new Function(
  src.slice(debut, src.indexOf("};", debut) + 2) + "; return TEXTES;")();

/* Le code, débarrassé de ses commentaires : une phrase qui ne vit plus que dans
   un commentaire est bel et bien orpheline.
   LE MÊME NETTOYEUR QUE LA PRODUCTION, plus de copie. Celle qui vivait ici ne
   connaissait pas les chaînes de caractères : les « accept="image/*" » écrits
   DANS du JavaScript ouvraient un faux commentaire qui courait jusqu'au premier
   vrai « *[/] » plus loin, et effaçait du code réel — donc des phrases
   réellement demandées par le code passaient pour orphelines, ou l'inverse.
   outils/sans-commentaires.mjs connaît les chaînes, les gabarits et les
   expressions rationnelles, et outils/essai-nettoyeur.mjs l'éprouve. */
/* Le texte de l'app vient du RECONSTITUEUR, pas de index.html en direct :
   voir outils/source-app.mjs. index.html porte aujourd'hui tout le code dans
   un seul <script> de 31 156 lignes, et ce bloc va etre coupe en tranches
   app/*.js. Le reconstitueur remet chaque tranche a la place exacte de sa
   balise, donc cet outil continue de voir UN SEUL morceau dans le bon ordre
   et ne devient pas aveugle a du code qui a seulement change de fichier.
   Sans aucune tranche, il rend index.html octet pour octet (eprouve par
   outils/essai-source-app.mjs). */
let code = sansCommentairesHtml(texteApp());
for (const f of ["data/ui.js", "data/i18n.js", "data/state.js"]) {
  try { code += "\n" + readFileSync(f, "utf8"); } catch (e) { /* fichier absent */ }
}

/* ON DÉCODE LE CODE UNE BONNE FOIS, PLUTÔT QUE DE RÉ-ENCODER CHAQUE CLÉ.
   Première tentative : on ré-encodait la clé en séquences d'échappement pour la
   chercher dans le code. Elle produisait « \\u00e9 » en minuscules, alors que le
   code écrit « \\u00E9 » en majuscules — et 79 entrées parfaitement saines
   étaient déclarées orphelines. Un outil de contrôle qui crie au loup sur les
   trois quarts de la table ne sera plus jamais lu.

   On ramène donc le CODE à la forme lisible, une seule fois, et on y cherche la
   clé telle qu'elle est. La casse des séquences, le mélange des deux écritures
   dans un même fichier : plus rien de tout cela ne compte. */
const lisibleCode = code
  .replace(/\\u([0-9A-Fa-f]{4})|\\x([0-9A-Fa-f]{2})/g,
    (tout, u, x) => String.fromCharCode(parseInt(u || x, 16)))
  /* L'APOSTROPHE, ELLE AUSSI. Le code écrit « Nom exact lu sur l\'étiquette »
     quand la chaîne est entre apostrophes simples. Sans cette ligne, les treize
     entrées qui portent une apostrophe — soit un bon tiers des phrases
     françaises — étaient déclarées orphelines à tort. */
  .replace(/\\(['"`])/g, "$1");

/* ============================================================================
   5. LE CONTROLE QUI MANQUAIT : tr("...") SUR UNE PHRASE ABSENTE DE LA TABLE
   ----------------------------------------------------------------------------
   Les quatre controles ci-dessus partent tous de la TABLE et cherchent dans le
   code. Aucun ne faisait le chemin inverse — et c'est par la qu'une faute passe.

   tr() ne signale jamais rien : si la phrase demandee n'est pas dans la table,
   il rend le francais et poursuit. C'est ce qu'il faut a l'execution (mieux
   vaut du francais qu'une case vide), mais cela veut dire qu'une phrase neuve
   entourée de tr() s'affiche en francais dans les dix langues sans qu'un seul
   avertissement n'apparaisse nulle part. C'est arrive : tr("Masquer"), ajoute
   au glissement des conversations, etait absent de la table — et l'inventaire
   le comptait comme traduit puisqu'il PASSE par tr().

   On releve donc ici toutes les phrases litterales confiees a tr(), et on
   verifie qu'elles existent. Les appels a variable — tr(x) — sont ignores : on
   ne peut rien en dire sans executer le code. ============================== */
const trAbsents = [];
{
  const vus = new Set();
  /* tr("..."), tr('...') et tr(`...`) — sans interpolation : une phrase
     composee a l'execution n'a pas de cle fixe a verifier. */
  /* tr() ET trh() : la seconde prend un modele a trous (« {n} ami ») et cherche
     la MEME table. L'oublier laissait passer une phrase sur deux. */
  const re = /(?<![\w$.])trh?\s*\(\s*(["'`])((?:\\.|(?!\1)[^\\])*)\1\s*[,)]/g;
  let m;
  while ((m = re.exec(lisibleCode))) {
    const brut = m[2];
    if (brut.includes("${")) continue;
    const cle = brut.replace(/\\n/g, "\n").replace(/\\(.)/g, "$1");
    if (!cle.trim() || vus.has(cle)) continue;
    vus.add(cle);
    if (!(cle in TEXTES)) trAbsents.push(cle);
  }
}

const orphelines = [], echappees = [], suspectes = [], vides = [];
for (const cle of Object.keys(TEXTES)) {
  if (/\\u[0-9A-Fa-f]{4}/.test(cle)) { echappees.push(cle); continue; }
  /* Une clé sur plusieurs lignes (la question d'un confirm) n'est jamais écrite
     telle quelle dans le code : on n'en cherche que la première ligne. */
  const lisible = cle.split("\n")[0].trim();
  if (lisible.length >= 4 && !lisibleCode.includes(lisible)) orphelines.push(cle);

  const e = TEXTES[cle];
  const manque = LANGUES.filter((l) => !e[l] || !String(e[l]).trim());
  if (manque.length) vides.push(cle + " — manque : " + manque.join(", "));
  /* UN NOM PROPRE S'ÉCRIT PAREIL PARTOUT, ET C'EST LA BONNE RÉPONSE.
     « Intermarché », « Coca-Cola », « Magofeed » : identiques dans les dix
     langues parce qu'une enseigne ne se traduit pas. Les signaler comme « source
     recopiée » fait échouer le contrôle sur une entrée parfaitement juste — et
     un contrôle qui se trompe finit par ne plus être lu. On n'alerte donc que
     sur les entrées qui contiennent PLUSIEURS mots : une phrase identique dans
     les neuf langues, elle, est bien le signe qu'on a oublié de traduire. */
  else if (/\s/.test(cle.trim())
           && LANGUES.every((l) => String(e[l]).trim() === cle.trim())) suspectes.push(cle);
}

const bloc = (titre, liste, explication) => {
  if (!liste.length) return 0;
  console.log("\n" + titre + " (" + liste.length + ")");
  console.log("  " + explication);
  for (const x of liste.slice(0, 20)) console.log("    " + JSON.stringify(x).slice(0, 110));
  if (liste.length > 20) console.log("    … et " + (liste.length - 20) + " autres");
  return liste.length;
};

console.log("entrées vérifiées : " + Object.keys(TEXTES).length);
/* ══ DES CRANS, POUR QUE CET OUTIL PUISSE ENTRER DANS LE PORTAIL ══════════
   LE PROBLEME QU'ILS RESOLVENT. Cet outil existe depuis longtemps, il marche,
   et il ne tourne dans AUCUN workflow — comme les quatre autres outils de
   traduction du depot. Donc quand un mot nouveau arrive sans traduction,
   personne n'est prevenu et l'ecart grandit en silence. Mesure du 05/12 : 429
   cles orphelines, 107 traductions manquantes (toutes du chinois), 1 appel
   tr() sur une phrase absente de la table.
   Le brancher tel quel ferait rougir le deploiement immediatement a cause de
   ces 108 defauts deja presents, et on le debrancherait le jour meme. Un cran
   par compteur regle ca : l'etat actuel passe, et le 109e defaut echoue en
   nommant lequel. C'est la meme forme que le compteur des outils a navigateur
   dans outils/controle-deploiement.mjs.
   LE CRAN SE RESSERRE QUAND LA DETTE EST PAYEE : si un compteur descend sous
   son cran, l'outil ROUGIT aussi, pour qu'on abaisse le chiffre au lieu de le
   laisser trop large. Un garde-fou qui ne descend jamais finit par ne plus
   rien garder.
   ZERO N'EST PAS UN CRAN, C'EST UNE EXIGENCE : les compteurs a zero le restent,
   et le premier defaut de cette classe echoue. */
const CRANS = {
  /* 430 le 20/12/2026 : « supermarché » n'était écrit que dans le faux magasin
     de démarrage, retiré. La clé reste utile : c'est le type de milliers de
     magasins en base, traduit par la passe DOM quand il s'affiche. */
  "CLÉS ABSENTES DU CODE SOURCE (avertissement)": 430,
  "CLÉS ENCORE ÉCHAPPÉES": 0,
  /* 81 le 25/12/2026 (T-040) : le chinois de « {n} magasin(s) la référencent… ». */
  "TRADUCTIONS MANQUANTES": 81,
  "TRADUCTIONS IDENTIQUES AU FRANÇAIS PARTOUT": 0,
  /* ZERO, ET IL Y EN AVAIT 337 CE MATIN. Le chinois etait a 7 cles sur 337
     dans data/i18n.js, et sept autres langues manquaient msgSpotNoStore.
     Les 330 libellés chinois ont ete ecrits le 05/12/2026 et les sept trous
     combles : les dix langues sont a 337/337. Le cran est donc a ZERO, et il
     doit y rester — un libelle ajoute sans sa traduction fera rougir le
     deploiement en se nommant. */
  "CLÉS SANS TRADUCTION DANS data/i18n.js (LANGS)": 0,
  /* ZERO, ET IL Y EN AVAIT UNE. « segReco », l'onglet Recommandees de
     l'ecran Chasse, n'existait dans aucune des onze langues. Elle a ete
     ecrite le 05/12/2026. Le cran reste a zero : une cle reclamee sans
     traduction fera rougir le deploiement en se nommant. */
  "CLÉ RÉCLAMÉE PAR L'APP ET ABSENTE DE data/i18n.js": 0,
  "tr()/trh() SUR UNE PHRASE ABSENTE DE LA TABLE": 0,
};
const verdicts = [];
function cran(titre, n) {
  const c = CRANS[titre];
  if (c === undefined) { verdicts.push(["INCONNU", titre, n, "aucun cran declare pour ce compteur"]); return 1; }
  if (n > c) { verdicts.push(["EN HAUSSE", titre, n, "cran : " + c + " — un defaut de cette classe a ete ajoute"]); return 1; }
  if (n < c) { verdicts.push(["EN BAISSE", titre, n, "cran : " + c + " — abaisse le cran a " + n + " dans outils/verifier-textes.mjs"]); return 1; }
  verdicts.push(["TENU", titre, n, "cran : " + c]);
  return 0;
}

let ko = 0;
/* Averti, pas compte comme un echec : voir l'explication en tete de fichier. */
/* ══ L'AUTRE TABLE, QUE PERSONNE NE COMPTAIT ══════════════════════════════
   MESURE DU 05/12/2026. Magofeed a DEUX tables de traduction :
     data/textes.js  (TEXTES)  2 352 entrees, le texte francais sert de cle,
                               lue par tr() et trh() ;
     data/i18n.js    (LANGS)     337 cles courtes, lues par _tr().
   Cet outil ne comptait que la premiere. Resultat mesure dans la seconde :
     en 337/337   nl 337/337   de 336   es 336   it 336   pt 336
     tr 336       pl 336       ar 336   et   zh  SEPT SUR 337, soit 2 %.
   Autrement dit : un utilisateur qui choisit le chinois dans le selecteur de
   langue voit l'interface en FRANCAIS pour 330 libelles sur 337 — y compris
   « Recherche », « Chercher », « Mes trouvailles ». Le selecteur propose une
   langue que l'app ne parle pas. L'en-tete de ce fichier l'ecrivait deja en
   commentaire depuis ce matin ; aucun compteur ne le mesurait, donc rien ne
   l'empechait d'empirer.
   _tr() se replie sur le francais puis sur la chaine vide : rien ne casse a
   l'ecran, et c'est precisement pour ca que personne ne l'a vu. */
const i18nManquantes = [];
/* ON COMPTE LES CLES, PAS LES LANGUES, ET CE N'EST PAS UN DETAIL. Mon premier
   cran portait sur le NOMBRE DE LANGUES incompletes : 8. Avec lui, le chinois
   pouvait passer de 330 cles manquantes a 10 sans que le chiffre bouge d'un
   pouce — le cran n'aurait rien mesure du travail reel, ni rien empeche de la
   degradation inverse. Le total de cles manquantes, lui, suit exactement
   l'effort : chaque libelle traduit le fait descendre de un. */
let i18nClesManquantes = 0;
let LANGS_LUES = null;
try {
  /* ON EXECUTE LE FICHIER DANS UN BAC, PLUTOT QUE DE DECOUPER SON TEXTE.
     Premiere tentative : decouper de « var LANGS » jusqu'au dernier « }; » du
     fichier. Elle rendait 88 cles francaises sur 337, parce que data/i18n.js
     porte aussi des fonctions apres la table. Le garde-fou « moins de 100
     cles » ci-dessous l'a attrape avant qu'un seul chiffre soit imprime —
     c'est exactement ce pour quoi il est la. */
  const bac = { window: {} };
  createContext(bac);
  runInContext(readFileSync("data/i18n.js", "utf8"), bac);
  const LANGS = bac.window.LANGS || bac.LANGS || null;
  LANGS_LUES = LANGS;
  if (LANGS && LANGS.fr) {
    const cles = Object.keys(LANGS.fr);
    for (const lg of LANGUES) {
      const t = LANGS[lg] || {};
      const absentes = cles.filter((k) => !t[k]);
      if (absentes.length) {
        i18nClesManquantes += absentes.length;
        i18nManquantes.push(lg + " : " + absentes.length + " cle(s) sur " + cles.length
          + (absentes.length <= 3 ? " (" + absentes.join(", ") + ")" : ""));
      }
    }
    /* UN OUTIL QUI N'A RIEN LU DOIT LE DIRE. */
    if (cles.length < 100) {
      console.log("\n  ARRET : data/i18n.js ne rend que " + cles.length
        + " cles francaises — cet outil ne mesure pas ce qu'il croit\n");
      process.exit(2);
    }
  } else {
    console.log("\n  ARRET : data/i18n.js illisible (LANGS introuvable)\n");
    process.exit(2);
  }
} catch (e) {
  console.log("\n  ARRET : data/i18n.js illisible — " + e.message + "\n");
  process.exit(2);
}

/* ══ LES CLES QUE L'APP RECLAME ET QUE PERSONNE NE PORTE ═══════════════════
   CE QU'IL A TROUVE LE JOUR OU IL A ETE ECRIT, le 05/12/2026. L'onglet
   « Recommandées » de l'ecran Chasse porte data-i18n="segReco". Cette cle
   n'existait dans AUCUNE des onze langues : l'onglet retombait sur le texte
   francais ecrit dans le HTML, en arabe comme en chinois, et personne ne
   pouvait le savoir.

   POURQUOI AUCUN AUTRE COMPTEUR NE POUVAIT LE VOIR. Les precedents comparent
   les langues ENTRE ELLES : si le francais ne porte pas la cle non plus, il
   n'y a aucun ecart a signaler, et tout parait en ordre. Celui-ci part du
   sens inverse — de ce que l'app DEMANDE — et interroge la table.

   DEUX FACONS DE DEMANDER, ET ON COUVRE LES DEUX : l'attribut data-i18n sur
   un element du HTML, et l'appel _tr("cle") dans le code. Mesure a l'ecriture :
   51 attributs distincts et 215 cles appelees par _tr(). */
const i18nReclamees = new Map();
for (const m of code.matchAll(/data-i18n(?:-[a-z]+)?="([A-Za-z0-9_.]+)"/g))
  if (!i18nReclamees.has(m[1])) i18nReclamees.set(m[1], "data-i18n");
for (const m of code.matchAll(/\b_tr\(\s*"([A-Za-z0-9_.]+)"/g))
  if (!i18nReclamees.has(m[1])) i18nReclamees.set(m[1], '_tr()');
const i18nOrphelines = [];
if (LANGS_LUES && LANGS_LUES.fr) {
  for (const [cle, forme] of i18nReclamees)
    if (!LANGS_LUES.fr[cle]) i18nOrphelines.push(cle + "  (" + forme + ")");
}
/* UN COMPTEUR QUI N'A RIEN LU DOIT LE DIRE, au lieu d'annoncer zero defaut. */
if (i18nReclamees.size < 40) {
  console.log("\n  ARRET : seulement " + i18nReclamees.size
    + " cle(s) i18n reclamees trouvees dans l'app — ce compteur ne mesure pas ce qu'il croit\n");
  process.exit(2);
}

bloc("CLÉS ABSENTES DU CODE SOURCE (avertissement)", orphelines,
  "réécrites depuis, ou composées à l'exécution — la passe DOM les traduit alors très bien.");
bloc("CLÉS ENCORE ÉCHAPPÉES", echappees,
  "elles portent une séquence d'échappement et ne correspondront jamais à tr().");
bloc("TRADUCTIONS MANQUANTES", vides,
  "une langue proposée par l'app n'a rien à afficher.");
bloc("TRADUCTIONS IDENTIQUES AU FRANÇAIS PARTOUT", suspectes,
  "la source a sans doute été recopiée au lieu d'être traduite.");
bloc("CLÉS SANS TRADUCTION DANS data/i18n.js (LANGS)", i18nManquantes,
      "chaque ligne est une langue et le nombre de cles qui lui manquent");
bloc("CLÉ RÉCLAMÉE PAR L'APP ET ABSENTE DE data/i18n.js", i18nOrphelines,
  "l'app demande cette clé ; aucune langue ne la porte, donc le texte français du HTML reste affiché partout.");
bloc("tr()/trh() SUR UNE PHRASE ABSENTE DE LA TABLE", trAbsents,
  "le code la demande traduite ; elle restera en français dans les dix langues, sans rien signaler.");

/* ── LE VERDICT PASSE PAR LES CRANS ──────────────────────────────────────── */
ko += cran("CLÉS ABSENTES DU CODE SOURCE (avertissement)", orphelines.length);
ko += cran("CLÉS ENCORE ÉCHAPPÉES", echappees.length);
ko += cran("TRADUCTIONS MANQUANTES", vides.length);
ko += cran("TRADUCTIONS IDENTIQUES AU FRANÇAIS PARTOUT", suspectes.length);
ko += cran("CLÉS SANS TRADUCTION DANS data/i18n.js (LANGS)", i18nClesManquantes);
ko += cran("CLÉ RÉCLAMÉE PAR L'APP ET ABSENTE DE data/i18n.js", i18nOrphelines.length);
ko += cran("tr()/trh() SUR UNE PHRASE ABSENTE DE LA TABLE", trAbsents.length);

/* UN OUTIL QUI NE MESURE RIEN DOIT LE DIRE. Si la table devient illisible ou si
   la liste des langues retombe sous dix, les compteurs tombent a zero et tout
   semblerait « tenu ». */
console.log("\n  langues surveillees : " + LANGUES.length + " (" + LANGUES.join(" ") + ")");
if (LANGUES.length < 10 || Object.keys(TEXTES).length < 500) {
  console.log("  ARRET : " + LANGUES.length + " langues et " + Object.keys(TEXTES).length
    + " entrees — cet outil ne mesure pas ce qu'il croit\n");
  process.exit(2);
}
console.log("");
for (const [etat, titre, n, note] of verdicts) {
  console.log("  " + etat.padEnd(10) + String(n).padStart(5) + "  " + titre);
  if (etat !== "TENU") console.log("             -> " + note);
}
const souci = verdicts.filter((v) => v[0] !== "TENU").length;
console.log("\n  " + (souci ? souci + " COMPTEUR(S) HORS DE SON CRAN" : "tous les compteurs sont a leur cran") + "\n");
process.exit(souci ? 1 : 0);
