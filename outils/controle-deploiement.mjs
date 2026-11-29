#!/usr/bin/env node
/* LA COMMANDE DE DEPLOIEMENT DOIT TELECHARGER TOUT CE QUE LE SERVEUR EXIGE.
   ----------------------------------------------------------------------------
   functions-a-deployer/README.md porte une commande PowerShell qui va chercher
   les fichiers un par un, par leur nom, ecrits a la main. Le jour ou index.js
   a gagne un « require("./chasse-codes") », personne n'a pense a ajouter le
   nom dans cette liste. Resultat, le 24 septembre 2026 :

       Error: Cannot find module './chasse-codes'
       Error: Functions codebase could not be analyzed successfully.

   Le deploiement entier s'arrete. Pas une fonction n'est mise a jour, et rien
   ne dit que la cause est une liste de noms oubliee dans un fichier Markdown.

   Ce controle calcule ce dont le serveur a VRAIMENT besoin — index.js, puis
   tout ce qu'il exige, puis tout ce que ceux-la exigent a leur tour — et
   refuse que la commande en oublie un seul.

   node outils/controle-deploiement.mjs
*/
import { readFileSync, existsSync, readdirSync } from "node:fs";
import { join } from "node:path";

const DOSSIER = "functions-a-deployer";
const README = join(DOSSIER, "README.md");

let ko = 0;
const dit = (ok, quoi) => { if (!ok) ko++; console.log((ok ? "ok   " : "ECHEC") + " | " + quoi); };

/* Ce dont le serveur a besoin : la fermeture transitive depuis index.js. */
function exigences() {
  const vus = new Set(), pile = ["index"], absents = [];
  while (pile.length) {
    const m = pile.pop();
    if (vus.has(m)) continue;
    vus.add(m);
    const f = join(DOSSIER, m + ".js");
    if (!existsSync(f)) { absents.push(m + ".js"); continue; }
    for (const d of readFileSync(f, "utf8").matchAll(/require\("\.\/([a-z0-9-]+)"\)/g)) {
      if (!vus.has(d[1])) pile.push(d[1]);
    }
  }
  return { modules: [...vus].sort(), absents };
}
/* Ce que la commande telecharge : la liste @("a.js","b.js",...) du README. */
function listeDuReadme() {
  const md = readFileSync(README, "utf8");
  /* On s'ancre sur « foreach ($f in @( », pas sur le premier nom de la liste :
     la version precedente exigeait que « index.js » soit en tete, et ajouter
     package.json devant faisait croire que la commande avait disparu. */
  const m = md.match(/foreach \(\$f in @\(([^)]*)\)/);
  if (!m) return null;
  return m[1].split(",").map((x) => x.trim().replace(/^"|"$/g, "")).filter(Boolean);
}

const { modules, absents } = exigences();
const listeBrute = listeDuReadme();
/* La liste melange des modules (.js) et des fichiers de configuration. Les
   deux comptent, mais pas de la meme facon. */
const CONFIG = listeBrute ? listeBrute.filter((x) => !x.endsWith(".js")) : [];
const liste = listeBrute ? listeBrute.filter((x) => x.endsWith(".js")).map((x) => x.replace(/\.js$/, "")) : null;

console.log("le serveur a besoin de " + modules.length + " fichiers (index.js et tout ce qu'il entraine)\n");
dit(absents.length === 0, "chaque fichier exige existe dans le depot" + (absents.length ? " — introuvable(s) : " + absents.join(", ") : ""));
dit(liste !== null, "la commande de deploiement est bien dans " + README);
if (liste) {
  const manquants = modules.filter((m) => liste.indexOf(m) === -1);
  dit(manquants.length === 0,
    "la commande telecharge tout le necessaire" + (manquants.length ? " — OUBLIE(S) : " + manquants.map((x) => x + ".js").join(", ") : ""));
  /* Un fichier en trop ne casse rien (migration-geohash.js est un script a
     lancer a la main, volontairement present), mais un fichier qui n'existe
     pas ferait echouer le telechargement avant meme le deploiement. */
  const fantomes = liste.concat(CONFIG.map((c) => c.replace(/\.[^.]+$/, "")))
    .filter((m) => !existsSync(join(DOSSIER, m + ".js")) && !CONFIG.some((c) => c.replace(/\.[^.]+$/, "") === m && existsSync(join(DOSSIER, c))));
  dit(fantomes.length === 0,
    "la commande ne demande aucun fichier inexistant" + (fantomes.length ? " — fantome(s) : " + fantomes.map((x) => x + ".js").join(", ") : ""));
  /* package.json N'EST PAS un detail. Il porte les versions que le code
     attend — firebase-functions en tete. Le 23 octobre 2026 il manquait a la
     commande : le CLI a prevenu « package.json indicates an outdated version
     of firebase-functions », puis le deploiement est mort sur « User code
     failed to load. Cannot determine backend specification. Timeout after
     10000 ». Les index et les regles etaient deja passes ; les fonctions, non.
     Un « npm install » de quatre paquets choisis a la main ne remplace pas le
     manifeste. */
  dit(CONFIG.indexOf("package.json") !== -1,
    "la commande telecharge package.json (les versions que le code exige)");
  const enTrop = liste.filter((m) => modules.indexOf(m) === -1);
  if (enTrop.length) console.log("  .  | telecharges sans etre exiges (normal pour un script manuel) : " + enTrop.join(", "));
}
/* ══ ET LE FLOT DE CONTROLE DE LA COMMANDE, PAS SEULEMENT SA LISTE ═════════
   CE QUE CE CONTROLE NE REGARDAIT PAS. Il n'extrayait que la liste
   @("a.js","b.js",...) et imprimait « TOUT EST CONFORME » quel que soit le
   reste. Or le README affirme que la commande « s'arrete au premier
   probleme » : les 29 telechargements avaient bien recu un garde, les trois
   « cd » n'en avaient aucun. En PowerShell, « cd » vers un dossier absent est
   une erreur NON TERMINANTE : la commande continue, dans le mauvais
   repertoire, et les 29 fichiers du serveur se telechargent la ou l'invite
   s'est ouverte. Et « exit 1 » termine la session, donc ferme la fenetre avec
   le message qu'il vient d'imprimer.
   Un README qui promet un garde-fou qu'il n'a pas est de la meme famille
   qu'un ecran qui affirme ce qu'il ne sait pas. On le mesure donc ici. */
{
  const md = readFileSync(README, "utf8");
  const blocs = Array.from(md.matchAll(/```powershell\n([\s\S]*?)```/g)).map((m) => m[1]);
  dit(blocs.length >= 1, "le README porte bien au moins un bloc PowerShell ("
    + blocs.length + " trouve(s) — si 0, les controles suivants ne mesurent rien)");
  const principal = blocs.find((b) => /foreach \(\$f in @\(/.test(b)) || "";
  dit(principal.length > 200, "la commande de secours a bien ete retrouvee dans le README");
  if (principal) {
    /* Un « cd » nu, pas « Set-Location -ErrorAction Stop ». On cherche le mot
       isole, pour ne pas confondre avec un nom de fichier qui le contient. */
    const cdNus = (principal.match(/(^|;|\{)\s*cd\s/g) || []).length;
    dit(cdNus === 0, "aucun « cd » sans garde dans la commande ("
      + cdNus + " trouve(s) ; il faut « Set-Location -ErrorAction Stop »)");
    const setLoc = (principal.match(/Set-Location\s+-ErrorAction\s+Stop/g) || []).length;
    const setLocTotal = (principal.match(/Set-Location/g) || []).length;
    dit(setLocTotal > 0 && setLoc === setLocTotal,
      "chaque changement de dossier porte « -ErrorAction Stop » (" + setLoc + " sur " + setLocTotal + ")");
    const exits = (principal.match(/(^|;|\{)\s*exit\s+\d/g) || []).length;
    dit(exits === 0, "aucun « exit » : il fermerait la fenetre avec le message qu'il vient d'imprimer ("
      + exits + " trouve(s) ; il faut « throw »)");
    /* Chaque « firebase deploy » sauf le dernier doit etre suivi d'un test du
       code de sortie : sinon un echec n'arrete pas le suivant. */
    const deploiements = (principal.match(/firebase deploy/g) || []).length;
    const tests = (principal.match(/\$LASTEXITCODE/g) || []).length;
    dit(deploiements >= 3 && tests >= deploiements - 1,
      deploiements + " « firebase deploy » et " + tests + " test(s) de \$LASTEXITCODE "
      + "(il en faut au moins un de moins que de deploiements)");
    /* Et la phrase du README ne doit promettre un arret que si les gardes y
       sont. Les deux se tiennent : si quelqu'un retire les gardes, ce controle
       rougit avant que la phrase ne devienne fausse. */
    dit(/s'arrête au premier\s+problème/.test(md.replace(/>\s*/g, "").replace(/\n/g, " ")),
      "le README annonce bien l'arret au premier probleme (c'est ce que les controles ci-dessus tiennent)");
  }
}

/* Un fichier du dossier qui n'est branche nulle part : ce n'est pas une faute,
   mais il vaut mieux le savoir que le decouvrir un jour de panne. */
const surDisque = readdirSync(DOSSIER).filter((f) => f.endsWith(".js") && !f.endsWith(".modele")).map((f) => f.replace(/\.js$/, ""));
const orphelins = surDisque.filter((m) => modules.indexOf(m) === -1 && (!liste || liste.indexOf(m) === -1));
if (orphelins.length) console.log("  .  | presents dans le dossier mais branches nulle part : " + orphelins.join(", "));

console.log("\n" + (ko ? ko + " probleme(s) — le deploiement echouerait" : "TOUT EST CONFORME"));
process.exit(ko ? 1 : 0);
