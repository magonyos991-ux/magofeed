/* © 2026 Magofeed — Tous droits réservés / All rights reserved.
   Titulaire des droits (mention légale) : Ilias Benabdellah.
   Marqueur de propriété intellectuelle — ne pas retirer. */

/* ============================================================================
   ESLint — filet de sécurité pour un projet SANS build
   ----------------------------------------------------------------------------
   Pourquoi ce fichier existe : l'app est un gros index.html et quelques scripts
   classiques, sans bundler. Rien ne relit ce code à notre place. Deux bugs bien
   réels sont passés inaperçus faute d'un tel filet :

     • handleDeepLink déclarée DEUX fois — la seconde écrasait la première, et
       les liens partagés vers une boisson de la communauté ne s'ouvraient pas.
     • BRAND_DOMAINS déclarée DEUX fois avec des contenus différents (marques de
       boissons / enseignes de magasins) — 227 marques affichées, zéro logo.

   Les deux sont des `no-redeclare`, attrapés en une seconde par cette config.

   PARTI PRIS : uniquement des règles qui attrapent des BUGS. Aucune règle de
   style (indentation, guillemets, points-virgules). Un linter qui râle sur la
   forme finit ignoré, et c'est le fond qu'on veut voir.

   Lancer :  npm install eslint@9 eslint-plugin-html@8 --no-save && npx eslint .
   ============================================================================ */

import html from "eslint-plugin-html";
import { parse } from "espree";
import { readFileSync, readdirSync } from "node:fs";

/* Les scripts de data/ déclarent des globales que index.html consomme
   (DRINKS, curSel, toast, playSound…). Sans build ni imports, ESLint ne peut
   pas le deviner : on les lui donne. La liste est CALCULÉE à chaque exécution
   plutôt qu'écrite à la main — ajouter une variable dans data/state.js suffit,
   il n'y a pas de liste à tenir à jour, donc rien qui se désynchronise. */
function globalsFromData() {
  const out = {};
  for (const file of readdirSync("data").filter((f) => f.endsWith(".js"))) {
    const ast = parse(readFileSync(`data/${file}`, "utf8"), { ecmaVersion: 2022, sourceType: "script" });
    for (const node of ast.body) {
      if (node.type === "VariableDeclaration")
        for (const d of node.declarations) if (d.id.type === "Identifier") out[d.id.name] = "writable";
      if (node.type === "FunctionDeclaration" && node.id) out[node.id.name] = "writable";
    }
  }
  return out;
}

/* ══ LES NOMS DE L'APPLICATION, OU QU'ILS VIVENT ═══════════════════════════
   LA SIXIEME LISTE, ET PERSONNE NE L'AVAIT COMPTEE. Le bloc <script> de
   31 225 lignes de index.html va etre coupe en tranches app/*.js. Trois
   relectures independantes du 05/12/2026 ont trouve la meme chose, que mes
   six regles de decoupe ne couvraient pas : eslint.config.mjs n'a de bloc que
   pour les fichiers .html, pour data/ et sw.js, et functions-a-deployer/ + growth/.
   Mesure directe : « npx eslint --print-config app/x.js » rend ZERO regle,
   ZERO globale et sourceType "module" — alors que le code est un script
   classique. Une tranche sortirait donc entierement du linter EN SILENCE, et
   ce linter bloque le deploiement (lint.yml et pages.yml).

   ET LE PROBLEME EST DANS LES DEUX SENS. Les tranches et le bloc en ligne de
   index.html partagent UN SEUL espace de noms global, parce qu'un <script src>
   classique n'isole rien. Apres une coupe :
     - une tranche qui appelle une fonction restee dans index.html,
     - et du code reste dans index.html qui appelle une fonction sortie,
   sont tous deux parfaitement corrects a l'execution. Sans les globales
   ci-dessous, no-undef en ferait des erreurs : une relecture a mesure 91
   erreurs no-undef avec un bloc app/ naif. Eteindre no-undef serait la
   solution facile et la mauvaise : c'est la regle qui attrape une faute de
   frappe sur un nom de variable. On declare donc les noms, des deux cotes.

   Meme methode que globalsFromData juste au-dessus : acorn, les instructions
   de PREMIER NIVEAU seulement. Tant qu'aucune tranche n'existe, ces deux
   fonctions rendent ce qu'elles ont toujours rendu et rien ne change. */
function nomsDuPremierNiveau(code, source) {
  const out = {};
  let ast = null;
  for (const type of ["script", "module"]) {
    try { ast = parse(code, { ecmaVersion: 2022, sourceType: type }); break; } catch (e) { ast = null; }
  }
  /* UN FICHIER QU'ON N'ARRIVE PAS A LIRE DOIT LE DIRE. Rendre {} en silence
     ferait croire qu'il ne declare rien, et no-undef crierait au loup sur du
     code sain — exactement le defaut que ce depot retire partout. */
  if (!ast) { console.error("eslint.config.mjs : " + source + " n'a pas pu etre analyse ; ses noms ne seront pas declares"); return out; }
  for (const node of ast.body) {
    if (node.type === "VariableDeclaration")
      for (const d of node.declarations) if (d.id.type === "Identifier") out[d.id.name] = "writable";
    if (node.type === "FunctionDeclaration" && node.id) out[node.id.name] = "writable";
    if (node.type === "ClassDeclaration" && node.id) out[node.id.name] = "writable";
  }
  return out;
}

/* Les noms declares par les tranches app/*.js : indispensables au bloc des fichiers .html, sinon le code reste dans index.html ne les verrait plus. */
function globalsFromApp() {
  let fichiers = [];
  try { fichiers = readdirSync("app").filter((f) => f.endsWith(".js")).sort(); } catch (e) { return {}; }
  const out = {};
  for (const f of fichiers) Object.assign(out, nomsDuPremierNiveau(readFileSync(`app/${f}`, "utf8"), `app/${f}`));
  return out;
}

/* Les noms declares par les blocs <script> EN LIGNE de index.html :
   indispensables au bloc des tranches app/, sinon une tranche ne verrait plus le
   code qui est reste. On ne prend que les blocs sans src et sans type, c'est
   a dire ceux qui portent le JavaScript de l'application. */
function globalsFromIndexInline() {
  let html = "";
  try { html = readFileSync("index.html", "utf8"); } catch (e) { return {}; }
  const out = {};
  const re = /<script(?![^>]*\s(?:src|type)=)[^>]*>([\s\S]*?)<\/script>/gi;
  let m, n = 0;
  while ((m = re.exec(html)) !== null) { n++; Object.assign(out, nomsDuPremierNiveau(m[1], "index.html, bloc en ligne " + n)); }
  return out;
}

const BROWSER = {
  window: "writable", document: "readonly", console: "readonly", navigator: "readonly",
  location: "writable", history: "readonly", localStorage: "readonly", sessionStorage: "readonly",
  indexedDB: "readonly", caches: "readonly", self: "readonly", clients: "readonly",
  setTimeout: "readonly", clearTimeout: "readonly", setInterval: "readonly", clearInterval: "readonly",
  requestAnimationFrame: "readonly", cancelAnimationFrame: "readonly", fetch: "readonly",
  Request: "readonly", Response: "readonly", Headers: "readonly",
  AbortController: "readonly", Notification: "readonly", CustomEvent: "readonly", Event: "readonly",
  URL: "readonly", URLSearchParams: "readonly", Blob: "readonly", FormData: "readonly",
  FileReader: "readonly", Image: "readonly", Audio: "readonly", DOMParser: "readonly",
  AudioContext: "readonly", webkitAudioContext: "readonly", TextEncoder: "readonly",
  atob: "readonly", btoa: "readonly", crypto: "readonly", performance: "readonly",
  matchMedia: "readonly", getComputedStyle: "readonly", screen: "readonly",
  /* Ajoutes avec la traduction du DOM : traduirePage() parcourt les noeuds de
     texte (NodeFilter) et se redeclenche apres chaque salve de rendu
     (MutationObserver). Sans ces deux lignes le garde-fou les signalait comme
     des variables inexistantes, alors que ce sont des API du navigateur. */
  NodeFilter: "readonly", MutationObserver: "readonly", WeakMap: "readonly",
  devicePixelRatio: "readonly", alert: "readonly", confirm: "readonly", prompt: "readonly",
  /* Bibliothèques chargées par <script> depuis un CDN */
  L: "readonly", Quagga: "readonly", firebase: "readonly",
  /* Injecté par la coquille native Capacitor (app des stores). Tout accès
     réel est gardé par window.Capacitor && … : sur le web, il n'existe pas. */
  Capacitor: "readonly",
  /* Défini par le <script> classique d'index.html, appelé depuis le <script
     type="module"> Firebase. Les deux blocs ont des portées distinctes pour
     ESLint ; au navigateur, une fonction du script classique EST une globale.
     L'appel réel est de toute façon gardé par un typeof === "function". */
  checkWatches: "readonly"
};

const BUG_RULES = {
  /* builtinGlobals:false — sinon data/state.js se ferait reprocher de déclarer
     les globales que cette même config annonce. On garde ce qui compte : deux
     déclarations du même nom DANS un même fichier, très exactement les deux
     bugs cités plus haut. */
  "no-redeclare": ["error", { builtinGlobals: false }],
  "no-undef": "error",            // faute de frappe sur un nom de variable
  "no-dupe-keys": "error",        // clé écrite deux fois dans un objet
  "no-dupe-args": "error",
  "no-duplicate-case": "error",
  "no-unreachable": "error",      // code derrière un return : mort sans le dire
  /* UNE EXPRESSION QUI NE FAIT RIEN. Ajouté après avoir écrit exactement ce
     bug : une ligne « +'<div>…' » collée APRÈS le point-virgule d'une
     affectation innerHTML. C'est du JavaScript valide — un plus unaire sur une
     chaîne — donc node --check passe, la page se charge, et le bloc HTML
     n'apparaît simplement jamais. Aucune erreur, aucun symptôme, un lien de
     signalement invisible. Les court-circuits (a && f()) et les ternaires
     restent autorisés : le fichier s'en sert partout, légitimement. */
  "no-unused-expressions": ["error", { allowShortCircuit: true, allowTernary: true }],
  "no-func-assign": "error",
  "no-cond-assign": "error",      // if (a = b) au lieu de ==
  "no-self-assign": "error",
  "no-constant-condition": ["error", { checkLoops: false }],
  "no-sparse-arrays": "error",
  "no-unsafe-negation": "error",
  "no-empty-pattern": "error",
  "use-isnan": "error",
  "valid-typeof": "error",
  "no-compare-neg-zero": "error",
  "no-unsafe-finally": "error",
  "getter-return": "error",
  "no-obj-calls": "error"
};

export default [
  { ignores: ["node_modules/**", "f/**", "promo/**", "icons/**", "android/**", "ios/**", "www/**", "mobile/**", "data/lib/**"] },
  {
    /* index.html : eslint-plugin-html extrait les blocs <script>.
       sourceType "module" pour que le bloc Firebase (import …) soit analysé
       lui aussi — sans quoi ~1900 lignes échapperaient au linter. */
    files: ["**/*.html"],
    plugins: { html },
    settings: { "html/javascript-mime-types": ["text/javascript", "module"] },
    languageOptions: {
      ecmaVersion: 2022,
      sourceType: "module",
      globals: { ...BROWSER, ...globalsFromData(), ...globalsFromApp() }
    },
    rules: BUG_RULES
  },
  {
    /* LES TRANCHES app/*.js. Script CLASSIQUE, pas module : un <script src>
       sans type="module" s'execute dans l'espace global et au moment ou il
       est ecrit — c'est toute la raison pour laquelle la coupe est sans
       danger. Declarer "module" ici ferait analyser le code sous des regles
       qui ne sont pas les siennes (mode strict implicite, hissage different).
       Tant que le dossier app/ n'existe pas, ce bloc ne s'applique a rien. */
    files: ["app/**/*.js"],
    languageOptions: {
      ecmaVersion: 2022,
      sourceType: "script",
      globals: { ...BROWSER, ...globalsFromData(), ...globalsFromApp(), ...globalsFromIndexInline() }
    },
    rules: BUG_RULES
  },
  {
    files: ["data/**/*.js", "sw.js"],
    languageOptions: {
      ecmaVersion: 2022,
      sourceType: "script",
      globals: { ...BROWSER, ...globalsFromData(), renderStoreList: "readonly", require: "readonly", module: "writable", process: "readonly" }
    },
    rules: BUG_RULES
  },
  {
    /* Cloud Functions et scripts de build : Node, pas navigateur.
       (build-share-pages.js pilote Playwright : le code passé à page.evaluate()
       s'exécute, lui, dans le navigateur — d'où window ici.) */
    files: ["functions-a-deployer/**/*.js", "growth/**/*.js"],
    languageOptions: {
      ecmaVersion: 2022,
      sourceType: "script",
      globals: { require: "readonly", module: "writable", exports: "writable", process: "readonly",
                 Buffer: "readonly", __dirname: "readonly", console: "readonly", URL: "readonly",
                 fetch: "readonly", setTimeout: "readonly", TextEncoder: "readonly",
                 /* Globales de Node 18+, au meme titre que fetch : sans elles,
                    le garde-fou signalait comme « variable inexistante » un
                    delai d'attente parfaitement valide. */
                 AbortSignal: "readonly", AbortController: "readonly",
                 URLSearchParams: "readonly", crypto: "readonly",
                 window: "readonly", document: "readonly" }
    },
    rules: {
      ...BUG_RULES,
      /* L'ANCIENNE API NAMESPACEE DU SDK ADMIN, INTERDITE ICI.
         Ajoute apres un deploiement rate le 6 septembre 2026. outils-admin.js
         faisait `const admin = require("firebase-admin")` puis
         `admin.firestore()`. Cette forme a ete retiree des versions recentes du
         SDK : la propriete n'y est plus une fonction. Le module plantait donc
         des sa premiere ligne utile, et comme firebase deploy charge le code
         dans un serveur de decouverte, le seul message affiche etait
         « User code failed to load. Cannot determine backend specification.
         Timeout after 10000 ». Aucun nom de fichier, aucun numero de ligne :
         une heure de recherche pour une ligne. La regle nomme le coupable en
         une seconde. Trois fichiers etaient touches — outils-admin.js,
         catalogue-ia.js et migration-geohash.js. */
      "no-restricted-syntax": ["error",
        {
          selector: "MemberExpression[object.name='admin'][property.name=/^(firestore|messaging|storage|auth|database|credential|initializeApp|apps)$/]",
          message: "API namespacee retiree du SDK admin. Utilise firebase-admin/firestore (getFirestore, FieldValue, FieldPath), firebase-admin/messaging (getMessaging) ou firebase-admin/app (initializeApp, cert)."
        },
        {
          selector: "CallExpression[callee.name='require'][arguments.0.value='firebase-admin']",
          message: "require(\"firebase-admin\") n'ouvre que l'ancienne API namespacee. Importe le sous-module precis : firebase-admin/app, firebase-admin/firestore, firebase-admin/messaging."
        }
      ]
    }
  }
];
