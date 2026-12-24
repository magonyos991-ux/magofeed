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
import { RACINE } from "./racine.mjs";
import { retirerCommentairesJs } from "./sans-commentaires.mjs";
import { tranchesApp, tranchesNonReconstituables } from "./source-app.mjs";
import { builtinModules } from "node:module";
/* Les modules que Node fournit lui-meme : « fs », « path », « node:fs »... */
const NATIFS = new Set(builtinModules.concat(builtinModules.map((m) => "node:" + m)));

const DOSSIER = "functions-a-deployer";
/* Le dossier des outils, deduit de la racine, jamais ecrit en dur : voir
   outils/racine.mjs et la panne de CI du 28/11 qui a cree ce fichier-la. */
const DOSSIER_OUTILS = join(RACINE, "outils");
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

/* ══ L'ENVOI ET LE DEPLOIEMENT NE DOIVENT PAS VIVRE DANS LE MEME JOB ═══════
   CE QUE PERSONNE NE MESURAIT, ET CE QUE CA A COUTE DEUX FOIS.
   Le 26/11, l'artefact du site est finalise a 05:55:06,077 et deploy-pages
   interroge l'API a 05:55:06,370 — 293 ms plus tard — « Found 0 artifact(s) ».
   Le 29/11, run 46234324326 : finalise a 06:41:55,639 (ID 15299223272,
   7 142 003 octets), interroge a 06:41:56,005 — 363 ms — meme reponse. Dans
   les deux cas l'artefact EXISTE : c'est l'API de GitHub qui ne l'a pas encore
   propage. Et dans les deux cas le site est reste sur sa version precedente,
   sans que rien ne le dise.

   Tant que l'envoi et le deploiement sont dans le MEME job, il n'y a que
   quelques centaines de millisecondes entre les deux. Un job separe demarre un
   runner neuf : des dizaines de secondes passent, et la course disparait
   largement. C'est aussi la forme documentee par GitHub pour un site construit
   (starter pages/jekyll.yml). Et cela desarme la moitie du piege du bouton
   « Re-run » : « Re-run failed jobs » ne relance plus le job qui televerse.

   Ce controle-ci tient la separation : sans lui, une refonte future peut
   remettre les deux dans le meme job sans que rien ne rougisse, et la course
   revient.

   PAS DE DEPENDANCE : on ne charge PAS js-yaml, qui n'est installe que dans
   functions-a-deployer/tests-regles et donc absent du job qui publie le site.
   Un controle qui ne demarre pas la ou il doit tourner ne mesure rien. On
   decoupe donc le fichier par ses cles de job — une ligne « <nom>: » a deux
   espaces d'indentation — et on lit le texte de chaque bloc. */
{
  const chemin = join(RACINE, ".github", "workflows", "pages.yml");
  let lignes = null;
  try { lignes = readFileSync(chemin, "utf8").split(/\r?\n/); } catch (e) { lignes = null; }
  dit(!!lignes, "pages.yml est lisible" + (lignes ? "" : " — ILLISIBLE, les controles suivants ne mesurent rien"));
  if (lignes) {
    /* On ne commence a decouper qu'apres la ligne « jobs: », pour ne pas
       prendre « on: », « permissions: » ou « concurrency: » pour des jobs. */
    const iJobs = lignes.findIndex((l) => /^jobs:\s*$/.test(l));
    dit(iJobs !== -1, "pages.yml porte bien une section « jobs: »"
      + (iJobs === -1 ? " — introuvable, les controles suivants ne mesurent rien" : ""));
    const blocs = [];
    if (iJobs !== -1) {
      for (let i = iJobs + 1; i < lignes.length; i++) {
        const m = /^ {2}([A-Za-z_][A-Za-z0-9_-]*):\s*$/.exec(lignes[i]);
        if (m) blocs.push({ nom: m[1], debut: i, lignes: [] });
        else if (blocs.length) blocs[blocs.length - 1].lignes.push(lignes[i]);
      }
    }
    dit(blocs.length >= 2, "au moins deux jobs trouves dans pages.yml ("
      + (blocs.map((b) => b.nom).join(", ") || "aucun") + ")");
    if (blocs.length >= 2) {
      /* ON NE LIT PAS LES COMMENTAIRES. Premiere version de ce controle : il
         cherchait « deploy-pages » dans le texte brut du bloc, et le trouvait
         dans le long commentaire ci-dessus, qui raconte justement la course de
         deploy-pages — le commentaire vit entre les deux cles de job, donc
         dans le bloc du PREMIER. Resultat : « un seul job televerse (publier)
         et un seul deploie (publier, deployer) », un faux positif sur un
         fichier parfaitement correct. C'est le defaut que ce depot passe ses
         journees a retirer, commis en l'ecrivant. On retire donc les lignes de
         commentaire — celles dont le premier caractere non blanc est un « # »,
         qui est exactement la forme de cette prose-la. */
      const texte = (b) => b.lignes.filter((l) => !/^\s*#/.test(l)).join("\n");
      const porte = (b, motif) => texte(b).indexOf(motif) !== -1;
      const envoie = blocs.filter((b) => porte(b, "upload-pages-artifact"));
      const deploie = blocs.filter((b) => porte(b, "deploy-pages"));
      dit(envoie.length === 1 && deploie.length === 1,
        "un seul job televerse (" + (envoie.map((b) => b.nom).join(", ") || "aucun")
        + ") et un seul deploie (" + (deploie.map((b) => b.nom).join(", ") || "aucun") + ")");
      if (envoie.length === 1 && deploie.length === 1) {
        dit(envoie[0].nom !== deploie[0].nom,
          "et ce ne sont PAS les memes : sinon une relance televerse un second artefact du"
          + " meme nom, deploy-pages repond « Artifact count is 2 », et l'execution devient"
          + " irreparable (tous les deux dans « " + envoie[0].nom + " »)");
        const be = new RegExp("^\\s*needs:.*\\b" + envoie[0].nom + "\\b", "m");
        dit(be.test(texte(deploie[0])),
          "le job qui deploie attend celui qui televerse (« needs: " + envoie[0].nom + " »)");
        dit(/name:\s*github-pages/.test(texte(deploie[0])),
          "et c'est lui qui porte l'environnement github-pages, avec l'URL de la page");
        /* Une seule etape apres l'envoi, c'est la fenetre d'echec la plus
           petite possible. Chaque etape de plus dans le job qui deploie est une
           occasion d'echouer APRES que l'artefact soit parti. */
        const etapes = (texte(deploie[0]).match(/^\s{6}- /gm) || []).length;
        dit(etapes >= 1 && etapes <= 2,
          "le job de deploiement ne fait QUE deployer (" + etapes + " etape(s))");
      }
    }
  }
}

/* ══ UN ESSAI BRANCHE DANS UN WORKFLOW NE DOIT PAS PORTER DE CHEMIN EN DUR ══
   CE QUI S'EST PASSE LE 29/11, ET QUE CE CONTROLE AURAIT ARRETE. Quatre essais
   ont ete branches dans pages.yml apres avoir ete mesures stables trois fois
   de suite — en local. Le premier passage en CI est tombe sur :
     « Cannot find module '/opt/node22/lib/node_modules/playwright/index.js'
       imported from .../outils/essai-recalcul-scores.mjs »
   Ce chemin, et « /opt/pw-browsers/chromium », n'existent que dans le
   conteneur de developpement. Le defaut etait DEJA connu et documente le matin
   meme ; le correctif avait ete borne aux fichiers « qui tournent dans un
   workflow », et quatre fichiers sont entres dans un workflow apres.
   « Stable en local trois fois » etait donc une condition necessaire et pas
   suffisante. Celle-ci l'est : si un fichier lance par un workflow porte un
   chemin de machine en dur, la mise en ligne s'arrete ici, avant tout.
   Le passage par outils/navigateur.mjs est la bonne forme : il cherche le vrai
   Chromium la ou il est et ecarte le « headless shell ». */
{
  const dossier = join(RACINE, ".github", "workflows");
  let fichiersWf = [];
  try { fichiersWf = readdirSync(dossier).filter((f) => /\.ya?ml$/.test(f)); } catch (e) { fichiersWf = []; }
  dit(fichiersWf.length > 0, "les workflows sont lisibles ("
    + (fichiersWf.join(", ") || "AUCUN — ce controle ne mesurerait rien") + ")");
  /* Les outils que les workflows lancent vraiment, releves sur la commande. */
  const lances = new Set();
  const dossiersDeTravail = new Set();
  for (const w of fichiersWf) {
    let t = "";
    try { t = readFileSync(join(dossier, w), "utf8"); } catch (e) { continue; }
    /* On ignore les lignes de commentaire du YAML : un nom cite dans une
       explication n'est pas un outil lance. */
    const code = t.split(/\r?\n/).filter((l) => !/^\s*#/.test(l)).join("\n");
    /* TOUS LES OUTILS LANCES, PAS SEULEMENT CEUX DE outils/. lint.yml lance
       « node verifier-css.mjs » et « node verifier-contraste.mjs », a la racine
       du depot : la premiere version de ce controle ne regardait que
       « outils/… » et les laissait donc hors de sa portee, alors qu'ils peuvent
       porter exactement le meme defaut. */
    for (const m of code.matchAll(/node\s+((?:[A-Za-z0-9_.-]+\/)*[A-Za-z0-9_.-]+\.mjs)/g)) lances.add(m[1]);
    /* ET LES DOSSIERS DE TRAVAIL DECLARES DANS CE FICHIER. Un « node x.mjs »
       sous un « working-directory: a/b » se resout dans a/b, pas a la racine.
       La premiere version de ce controle cherchait tout a la racine et
       signalait « lancer-scenario.mjs (introuvable) » comme un chemin en dur :
       un faux rouge, sur un outil parfaitement sain lance depuis
       functions-a-deployer/tests-regles. On releve donc les dossiers de travail
       du fichier et on essaie chacun. */
    for (const m of code.matchAll(/working-directory:\s*([^\s#]+)/g)) dossiersDeTravail.add(m[1]);
  }
  dit(lances.size >= 5, lances.size + " outil(s) lance(s) par les workflows"
    + (lances.size < 5 ? " — trop peu, ce controle ne mesure probablement pas ce qu'il croit" : ""));
  /* Un chemin de machine en dur : les deux du conteneur de developpement, et
     toute racine de depot ecrite en clair. navigateur.mjs et racine.mjs ont le
     droit de les nommer : ce sont eux qui gerent le repli.

     LES MOTIFS SONT ASSEMBLES PAR MORCEAUX, ET CE N'EST PAS UNE COQUETTERIE.
     Ecrits en clair, ils apparaissaient dans le code de CE fichier, qui est
     lui-meme lance par les deux workflows : le controle se signalait
     lui-meme, quatre fois. La solution facile — s'exempter par son nom —
     donne un detecteur avec un angle mort exactement la ou il compte. En les
     assemblant, le litteral n'existe nulle part et la regle vaut pour tout le
     monde, ce fichier compris. */
  const MOTIFS = ["/opt" + "/node22", "/opt" + "/pw-browsers",
                  "/home" + "/user/magofeed", "/home" + "/runner/work",
                  /* ET LE REPERTOIRE COURANT, QUI EST LA MEME FRAGILITE.
                     Mesure du 29/11 : essai-signalement et essai-navigateur
                     construisaient leurs chemins depuis process.cwd() et
                     mouraient en « ENOENT » des qu'on les lancait d'ailleurs.
                     Ils marchaient en CI par accident, GitHub Actions demarrant
                     dans GITHUB_WORKSPACE — et ils casseraient le jour ou une
                     etape pose un « working-directory ». outils/racine.mjs
                     existe pour cela, et aucun outil branche n'a de raison
                     legitime de dependre du repertoire d'appel. */
                  "process" + ".cwd()"];
  const EXEMPTS = ["outils/navigateur.mjs", "outils/racine.mjs"];
  const fautifs = [];
  const introuvables = [];
  for (const rel of [...lances].sort()) {
    if (EXEMPTS.indexOf(rel) !== -1) continue;
    /* La racine d'abord, puis chaque dossier de travail declare. On RETIENT
       lequel a repondu : c'est ce qui distingue un repertoire courant choisi
       d'un repertoire courant subi. */
    let src = null, trouveALaRacine = false;
    for (const base of ["", ...dossiersDeTravail]) {
      try {
        src = readFileSync(join(RACINE, base, rel), "utf8");
        trouveALaRacine = (base === "");
        break;
      } catch (e) { /* on essaie le suivant */ }
    }
    if (src === null) { introuvables.push(rel); continue; }
    /* On ne lit que le CODE : ce depot cite beaucoup ces chemins dans ses
       commentaires, pour expliquer justement ce defaut-la. */
    const code = retirerCommentairesJs(src);
    for (const motif of MOTIFS) {
      if (code.indexOf(motif) === -1) continue;
      /* LE REPERTOIRE COURANT N'EST UN DEFAUT QUE QUAND IL EST SUBI.
         Un outil introuvable a la racine mais trouve sous un
         « working-directory » est forcement lance avec ce dossier — sinon le
         workflow serait deja casse. Son repertoire courant est donc CHOISI par
         le workflow, et s'en servir est correct : c'est le cas de
         functions-a-deployer/tests-regles/lancer-scenario.mjs.
         La premiere version de ce controle le signalait, et c'etait un faux
         rouge sur du code sain. Les chemins de MACHINE, eux, restent fautifs
         partout : aucun dossier de travail ne les rend portables. */
      if (motif === "process" + ".cwd()" && !trouveALaRacine) continue;
      fautifs.push(rel + " : " + motif);
    }
  }
  dit(fautifs.length === 0, fautifs.length
    ? "CHEMIN DE MACHINE EN DUR dans un outil lance par un workflow : " + fautifs.join(" ; ")
      + " — passe par outils/navigateur.mjs (navigateur) ou outils/racine.mjs (depot)"
    : "aucun outil lance par un workflow ne porte de chemin de machine en dur ("
      + ([...lances].length - introuvables.length) + " outil(s) lu(s))");
  /* UN OUTIL QU'ON NE TROUVE PAS N'EST PAS UN OUTIL SAIN. Soit le workflow
     nomme un fichier qui n'existe plus — et alors l'etape echouera en CI —
     soit ce controle ne sait pas ou le chercher, et il ne mesure donc rien sur
     lui. Les deux valent un rouge : on ne tait pas ce qu'on n'a pas lu. */
  dit(introuvables.length === 0, introuvables.length
    ? "OUTIL INTROUVABLE, donc non verifie : " + introuvables.join(", ")
      + " — soit le workflow nomme un fichier disparu, soit il le lance depuis un dossier"
      + " que ce controle n'a pas releve"
    : "chaque outil lance par un workflow a bien ete trouve et lu");

  /* ══ ET LES OUTILS QUE LES WORKFLOWS NE LANCENT PAS ══════════════════════
     MESURE DU 06/12/2026. Le controle ci-dessus ne lit que les outils
     effectivement lances par un workflow, et c'est ainsi qu'il a ete ecrit :
     « si un fichier lance par un workflow porte un chemin de machine en dur,
     la mise en ligne s'arrete ici ». Resultat, les autres pourrissaient
     librement — et HUIT en portaient encore deux chacun ce matin :
     essai-annonce-affichage, -marque et -outil, essai-firestore-reseau,
     essai-hors-ligne-probables, essai-nutrition-hors-ligne, essai-vert-merite
     et repetition-commercant, tous avec « import("/opt/node22/…") » puis
     « executablePath: "/opt/pw-browsers/chromium" ». Aucun ne tournait dans un
     workflow, donc aucun n'etait vu.
     CE QUE CA COUTE, ET CE N'EST PAS THEORIQUE : le jour ou l'un entre dans un
     workflow, il casse le deploiement — et c'est exactement l'histoire que
     raconte le commentaire du controle precedent (« quatre fichiers sont
     entres dans un workflow apres »). Un outil hors CI qu'Ilias lance a la
     main sur sa propre machine echoue de la meme facon, avant sa premiere
     ligne utile.
     ON ETEND DONC LA REGLE A TOUS LES OUTILS .mjs, mais aux deux chemins de
     MACHINE seulement : process.cwd() reste legitime pour un outil manuel
     lance depuis le depot, et le signaler partout noierait le controle.
     SA LIMITE, DITE : il lit le code apres retirerCommentairesJs, qui ne sait
     pas qu'un « /* » peut vivre dans une chaine de caracteres. Un faux rouge
     est donc possible ; il nomme le fichier et le motif, ce qui le rend
     diagnosticable en une lecture. */
  const MOTIFS_MACHINE = ["/opt" + "/node22", "/opt" + "/pw-browsers"];
  const horsWf = [];
  const fautifsHorsWf = [];
  for (const rel of candidatsMjs()) {
    if (EXEMPTS.indexOf(rel) !== -1) continue;
    if (lances.has(rel)) continue;              // deja juge par le controle ci-dessus
    let src = null;
    try { src = readFileSync(join(RACINE, rel), "utf8"); } catch (e) { continue; }
    horsWf.push(rel);
    const code = retirerCommentairesJs(src);
    for (const motif of MOTIFS_MACHINE) {
      if (code.indexOf(motif) !== -1) fautifsHorsWf.push(rel + " : " + motif);
    }
  }
  dit(horsWf.length >= 10, horsWf.length + " outil(s) .mjs hors workflow lu(s)"
    + (horsWf.length < 10 ? " — trop peu, ce controle ne mesure pas ce qu'il croit" : ""));
  dit(fautifsHorsWf.length === 0, fautifsHorsWf.length
    ? "CHEMIN DE MACHINE EN DUR dans un outil hors workflow : " + fautifsHorsWf.join(" ; ")
      + " — passe par outils/navigateur.mjs, sinon il ne demarre pas ailleurs qu'ici"
    : "aucun outil hors workflow ne porte de chemin de machine en dur");
}

/* Tous les outils .mjs du depot, dans les trois dossiers ou ils vivent. Sert
   au controle des chemins de machine hors workflow, juste au-dessus. */
function candidatsMjs() {
  const out = [];
  for (const base of ["outils", "", "functions-a-deployer/tests-regles/scenarios"]) {
    let noms = [];
    try { noms = readdirSync(join(RACINE, base)); } catch (e) { noms = []; }
    for (const n of noms) if (n.endsWith(".mjs")) out.push(base ? base + "/" + n : n);
  }
  return out.sort();
}

/* ══ UN OUTIL QUI SERT L'APP LUI-MEME NE DOIT PAS SORTIR SUR INTERNET ══════
   CE QUE LA SONDE DU 29/11 A MESURE, ET CE CONTROLE L'AURAIT ARRETE. Quatre
   outils ouvraient l'application depuis leur propre serveur local en ne
   coupant qu'OpenFoodFacts, les tuiles de carte, ou rien du tout. Compteur de
   requetes du navigateur, sur la machine de developpement comme sur le
   runner :

       https://www.gstatic.com/firebasejs          le SDK se chargeait
       POST identitytoolkit.../accounts:signUp     un compte anonyme CREE
       POST .../Firestore/Write/channel            presence/{uid} ECRIT
       43 GET + 29 POST .../Firestore/Listen       la PRODUCTION lue

   Chaque passage creait donc un compte et ecrivait un document dans la vraie
   base d'Ilias. Onze passages de pages.yml ce jour-la, plus les passages en
   local. Et ce n'etait pas seulement sale : c'est ce qui a rendu
   essai-navigateur rouge en CI et vert en local. Apres la connexion anonyme,
   l'ecouteur des conversations repose MSG.rows a [] ; tombe entre deux
   sections de l'essai, l'ami disparaissait, partagerMagasin partait sur le
   partage par lien — qui n'ouvre aucune feuille — et le rouge accusait la
   traduction. La seule difference entre les deux machines etait le moment ou
   Firestore repondait.

   LA REGLE. Un outil qui sert l'application depuis son propre serveur n'a
   aucune raison legitime d'atteindre un hote exterieur : tout ce qui sort est
   involontaire. Il doit donc poser une route universelle qui refuse. Huit
   outils passent par navigateur.mjs. Six refusent tout sauf leur propre
   serveur. Deux ont une coupure plus etroite, et chacun ecrit pourquoi chez
   lui : essai-site-allege laisse passer le CODE du SDK depuis gstatic, qui ne
   cree aucun compte, parce que sans lui les sept fonctions de poussee qu'il
   mesure n'existent pas ; essai-retour ne refuse que la creation de compte,
   parce que le chemin de pick() dans l'app depend de _fbLoading. Dans les deux
   cas la route universelle existe, et chacun des huit verifie a l'execution
   qu'elle a bien refuse quelque chose.

   LA PORTEE EST TOUS LES OUTILS, PAS SEULEMENT CEUX DES WORKFLOWS. Le defaut
   s'est produit aussi en local : un outil lance a la main crée un compte tout
   autant. On lit donc tout outils/*.mjs et tout *.mjs de la racine.

   LES MOTIFS SONT ASSEMBLES PAR MORCEAUX, pour la meme raison que plus haut :
   ecrits en clair, ils apparaitraient dans le code de CE fichier, qui est
   lui-meme lance par deux workflows. Il se serait alors declare « outil a
   navigateur » et se serait valide tout seul en trouvant ses propres motifs —
   un detecteur vert pour une raison fausse. Assembles, les litteraux
   n'existent nulle part et la regle vaut pour tout le monde. */
{
  const OUVRE = "ouvrirNav" + "igateur(";
  const SERT = "createSer" + "ver(";
  const UNIVERSELLE = 'route("**' + '/*"';
  const AVORTE = ".abo" + "rt()";
  /* ET LES OUTILS QUI LANCENT CHROMIUM EUX-MEMES. La premiere version de cette
     regle ne reconnaissait « ouvre un navigateur » qu'a ouvrirNavigateur(.
     J'avais ecrit ici « trois outils » : c'etait le chiffre d'avant la mesure,
     obtenu en cherchant ouvrirNavigateur et process.exit(0). Une fois le motif
     chromium.launch ajoute, le controle en a compte VINGT-HUIT. Ils portent un
     executablePath ecrit en dur et passaient tous a travers : un angle mort
     exactement la ou la regle compte — le meme reproche que je faisais a une
     exemption par le nom. */
  const LANCE = "chromium.lau" + "nch(";
  /* Les outils que les workflows lancent vraiment, releves sur la commande —
     meme releve que la regle des chemins en dur, plus haut. */
  const lancesParWorkflow = new Set();
  {
    const d = join(RACINE, ".github", "workflows");
    let fs2 = [];
    try { fs2 = readdirSync(d).filter((f) => /\.ya?ml$/.test(f)); } catch (e) { fs2 = []; }
    for (const w of fs2) {
      let t = "";
      try { t = readFileSync(join(d, w), "utf8"); } catch (e) { continue; }
      const c = t.split(/\r?\n/).filter((l) => !/^\s*#/.test(l)).join("\n");
      for (const m of c.matchAll(/node\s+((?:[A-Za-z0-9_.-]+\/)*[A-Za-z0-9_.-]+\.mjs)/g)) lancesParWorkflow.add(m[1]);
    }
  }
  const candidats = [];
  for (const base of ["outils", "", "functions-a-deployer/tests-regles/scenarios"]) {
    let noms = [];
    try { noms = readdirSync(join(RACINE, base)); } catch (e) { noms = []; }
    for (const n of noms) if (n.endsWith(".mjs")) candidats.push(base ? base + "/" + n : n);
  }
  dit(candidats.length >= 10, candidats.length
    + " outil(s) .mjs lu(s) pour la regle du reseau"
    + (candidats.length < 10 ? " — trop peu, ce controle ne mesure pas ce qu'il croit" : ""));
  /* ══ DEUX POPULATIONS, ET CE N'EST PAS LA MEME GRAVITE ════════════════════
     MESURE DU 30/11, FIN DU CHANTIER. 36 outils de ce depot servent
     l'application depuis leur propre serveur et ouvrent un navigateur.
     VINGT-NEUF passent par navigateur.mjs et ferment l'exterieur (verifie
     ci-dessous, et chacun le verifie aussi a l'execution). Les 7 autres
     lancent chromium eux-memes, avec « /opt/pw-browsers/chromium » ecrit en
     dur — mais ces sept COUPENT DEJA FIREBASE : essai-annonce-affichage,
     -marque et -outil, essai-nutrition-hors-ligne et essai-vert-merite par une
     route universelle ; essai-firestore-reseau en refusant tout sauf 127.0.0.1
     et gstatic ; essai-hors-ligne-probables en refusant gstatic, googleapis,
     firebase et openfoodfacts.

     CE QUE CELA PERMET D'ECRIRE, ET QUI EST VERIFIABLE LIGNE PAR LIGNE : plus
     AUCUN outil de ce depot n'atteint la base de production. Ce qui reste aux
     sept est un defaut de portabilite — deux chemins de machine ecrits en dur
     qui les empechent de tourner ailleurs qu'ici — pas un dommage.

     LES TROIS DERNIERS ONT ETE FAITS A LA MAIN, chacun pour une raison :
     essai-carte-fond porte une route-DOUBLURE qui fabrique les reponses
     d'Overpass, donc la coupure devait passer AVANT elle — verifie par son
     propre controle « la reponse horaires arrive pendant le vol », reste vert ;
     essai-carte-doigt avait besoin de Leaflet, absent de ce conteneur, donc sa
     conversion aurait ete inverifiable — Leaflet a ete installe avant, et cet
     outil MESURE pour la premiere fois ici (16 controles verts, 20 requetes
     refusees) ; essai-amorcage, enfin, ne creait PAS de compte en production,
     contrairement a ce que j'avais ecrit d'apres ses seuls motifs de route.

     DIX-SEPT ONT ETE CONVERTIS LE 30/11 — un a la main pour eprouver la
     recette, puis deux lots de huit — et seize sont verts ; le dix-septieme,
     essai-carte-fiche, rend 38 controles verts et un code 2 parce qu'une scene
     n'a pas ete jouee, ce qui est la doctrine qui fonctionne et non un echec.
     La coupure ne coute donc aucune mesure.

     ET LA CONVERSION A DETERRE 34 FAUX-VERTS, sous les quatre formes connues.
     Trois exemples qui disent la variete du defaut : dans essai-carte-boisson,
     un compteur « couches exactes » etait calcule sur 30 ouvertures, imprime,
     et seule la PREMIERE etait jugee — 29 mesures sur 30 partaient a l'ecran
     sans verdict. Dans essai-horaires, trois controles rendent vrai sans rien
     mesurer quand le jeu de donnees ne contient aucune valeur 24/7. Et
     essai-service-worker a REFUSE la route universelle pour son premier
     contexte, avec raison : des qu'un seul gestionnaire de route existe,
     Playwright desactive le cache HTTP de toute la session, et ce cache EST le
     defaut que cet essai rejoue ; il ferme donc l'exterieur par un proxy mort.

     UN ANGLE MORT MESURE, ET PAS REFERME PARTOUT. Un compteur de fuites
     branche sur la PAGE ne voit pas tout : sonde du 30/11, meme scene, 42
     requetes vues par le CONTEXTE contre 36 par la page — six echappent
     (sw.js, la racine, manifest.json et trois icones), parce qu'elles viennent
     du service worker, qui controle bien la page (1 enregistrement,
     controleur : oui). Dans cette scene les six sont LOCALES, donc aucune
     fuite reelle ; mais un compteur branche sur pg ne verrait pas une requete
     EXTERNE de cette classe.

     COMBIEN D'OUTILS SONT DANS CE CAS : DIX-SEPT, et pas huit comme ecrit ici
     d'abord. Le huit venait d'un comptage fait sur les seuls 17 fichiers des
     deux lots du 30/11, alors que la population concernee est TOUS les outils
     modernes — y compris ceux convertis avant ce jour-la. Recompte sur les 26 :
     dix-sept ne bloquent pas le service worker et n'emploient pas de proxy
     mort (controle-avant-mise-en-ligne, essai-affirmations, -alerte-admin,
     -carte-demontee, -chargement, -doublons, -entree-catalogue,
     -fiche-magasin, -horaires, -navigateur, -photo-tap, -recalcul-scores,
     -recherche-rendu, -retour, -revendication, -signalement, -site-allege).
     C'est la cinquieme fois en deux jours qu'un chiffre que j'avance est
     corrige par une mesure, et la deuxieme fois qu'il l'est dans CE
     commentaire : le premier etait « ils ne coupent rien ou presque ».

     CE QUE CELA CHANGE, ET CE QUE CELA NE CHANGE PAS. Le dommage principal —
     la creation d'un compte anonyme en production — est ferme chez tous les
     26, parce que le SDK Firebase ne peut plus se charger : c'est le module de
     gstatic qui appelle signUp, et il est refuse. Ce qui est incomplet chez
     ces dix-sept, c'est la PREUVE de leur isolement, pas l'isolement lui-meme.
     Remede, qui ne change rien a ce qui est mesure : brancher le compteur de
     fuites sur le contexte (ctx, ou pg.context()) au lieu de la page. Ou
     serviceWorkers:"block" quand l'essai ne mesure pas le service worker —
     mais c'est un changement de comportement, qui demande de relancer.
     REFERME LE 21/12/2026 (T-008) : navigateur.mjs bloque le service worker
     par defaut, pour tous. La regle est plus bas (AVEC_SW).
     Le motif de ce controle ne reconnait que la forme litterale
     « route("**''/*" ». Il ne voit donc pas les formes a expression reguliere
     ni a fonction, et c'est sans consequence : la regle de coupure ne
     s'applique qu'aux outils modernes, qui emploient tous la forme litterale.
     Le decompte ci-dessus, lui, a ete fait a la main et porte sa date.

     POURQUOI ON NE LES BLOQUE PAS TOUS AUJOURD'HUI. Aucun des 27 n'est lance
     par un workflow : ils ne tournent que quand quelqu'un les lance a la main.
     Le defaut est le meme, la portee ne l'est pas — ce qui a sali la base de
     production douze fois le 29/11, c'est le passage automatique a chaque
     poussee. Les 27 sont un chantier, pas un detour avant une mise en ligne.
     Trois d'entre eux ont ete lances une fois ce jour-la, pour savoir de quoi
     on parle : essai-amorcage rend code 0 en touchant la production ;
     essai-carte-doigt n'avait JAMAIS rien mesure ici — sans
     node_modules/leaflet il sortait en code 0, corrige depuis en code 2 ;
     interface-chasse-navigateur etait rouge a 49/68 sans que personne le voie,
     et c'est en lisant ses rouges qu'on a trouve le mensonge du journal de la
     chasse (le journal affirmait que les gens avaient ete prevenus alors que
     rien n'etait parti). Celui-la a ete remis d'aplomb le meme jour et compte
     desormais parmi les neuf.

     CE QUE CE CONTROLE EXIGE DONC, ET QUI SUFFIT A EMPECHER LE RETOUR :
       1. aucun de ces 7 ne peut entrer dans un workflow — c'est exactement le
          chemin par lequel le defaut est devenu automatique ce matin ;
       2. leur nombre ne peut pas augmenter ;
       3. les outils modernes, eux, doivent couper, sans exception.
     Un compteur plutot qu'une liste de noms : une liste aurait pourri au
     premier renommage, et l'important n'est pas lequel mais combien, et
     qu'aucun ne soit branche.

     LE CRAN SE RESSERRE QUAND LA DETTE EST PAYEE. Ce chiffre est passe de 28 a
     27 quand interface-chasse-navigateur a ete converti, puis a 18, a 10 et a
     7 a mesure des lots. Sans ce
     resserrage, on pourrait en reintroduire un en silence sous un plafond
     devenu trop large : un garde-fou qui ne descend jamais finit par ne plus
     rien garder. Qui en convertit un abaisse ce nombre, et le controle rougit
     pour le lui rappeler. */
  /* ZERO DEPUIS LE 06/12/2026, et ce cran-la ne doit plus jamais remonter.
     Les HUIT derniers ont ete convertis ce jour-la : essai-annonce-affichage,
     -marque et -outil, essai-firestore-reseau, essai-hors-ligne-probables,
     essai-nutrition-hors-ligne, essai-vert-merite et repetition-commercant.
     Chacun lance desormais ouvrirNavigateur et chacun a ete relance : les huit
     sont verts. Plus aucun outil de ce depot ne porte « /opt/node22 » ni
     « /opt/pw-browsers » dans son code — le controle des chemins de machine,
     plus haut, le verifie maintenant sur les 137 outils hors workflow, et plus
     seulement sur ceux qu'un workflow lance. */
  const DETTE_MESUREE = 0;
  /* ══ UNE SEULE EXCEPTION, ET ELLE PORTE SA MESURE ═════════════════════════
     essai-amorcage ne pose pas de route universelle, et il ne DOIT pas en poser
     une : ce qu'il mesure, c'est precisement le demarrage de l'app selon que le
     SDK et l'API sont joignables ou non. Ses scenes basculent donc deux
     drapeaux, sdk et api, dans une route a fonction — forme que le motif
     litteral de ce controle ne reconnait pas. Lui imposer la route universelle
     reviendrait a lui retirer son objet.
     POURQUOI C'EST SANS DANGER, MESURE LE 30/11 EN BLOQUANT LA TENTATIVE POUR
     NE RIEN CREER : sa seule scene qui ouvre l'API tourne en mode repetition,
     et l'URL de creation de compte y est
         http://127.0.0.1:9399/identitytoolkit.googleapis.com/v1/accounts:signUp
     c'est-a-dire l'emulateur Auth LOCAL, pas Google. Les autres scenes laissent
     sdk et api a false : le SDK ne se charge meme pas. La seule sortie reelle
     mesuree est fonts.googleapis.com, une feuille de style.
     L'EXCEPTION EST VERROUILLEE : la liste doit valoir exactement ce nom. Un
     deuxieme outil qui s'en reclamerait fait rougir le deploiement, et si
     celui-ci recevait un jour sa route universelle, il rougirait aussi — pour
     qu'on retire son nom plutot que de le laisser dormir ici. */
  /* ══ DEUXIEME EXCEPTION, ARRIVEE LE 06/12/2026 ════════════════════════════
     essai-firestore-reseau coupe l'exterieur PLUS SEVEREMENT que la route
     universelle que ce controle cherche, mais sous une forme que son motif
     litteral ne reconnait pas — exactement comme essai-amorcage. Ses trois
     scenes posent chacune une route a FONCTION :
       scene 1 : tout est refuse sauf 127.0.0.1 et gstatic.com (c'est le
                 chargement du SDK qu'elle mesure) ;
       scene 2 : tout est refuse sauf 127.0.0.1 et github.io, et les deux
                 doublures qui fabriquent les horaires sont posees AVANT cette
                 route — correct, puisque son predicat EXCLUT github.io, donc
                 elle ne prend pas la main sur elles ;
       scene 3 : tout est refuse sauf 127.0.0.1.
     Il n'etait pas dans cette liste avant parce qu'il lancait chromium
     lui-meme : il tombait dans l'autre population, celle de la dette. Sa
     conversion du 06/12 l'a fait basculer ici, et c'est ce controle qui l'a
     signale — il a donc fait son travail. Son propre bilan compte ce qu'il a
     refuse et dit « web : aucune requete vers le site publie ».
     L'EXCEPTION RESTE VERROUILLEE A DEUX NOMS : un troisieme outil qui s'en
     reclamerait fait rougir le deploiement. */
  const EXCEPTION_MESUREE = ["outils/essai-amorcage.mjs", "outils/essai-firestore-reseau.mjs"];
  const sansCoupure = [];
  const dette = [];
  let aNavigateur = 0;
  for (const rel of candidats.sort()) {
    let src = "";
    try { src = readFileSync(join(RACINE, rel), "utf8"); } catch (e) { continue; }
    const code = retirerCommentairesJs(src);
    if (code.indexOf(SERT) === -1) continue;
    const parNavigateurMjs = code.indexOf(OUVRE) !== -1;
    const lanceLuiMeme = code.indexOf(LANCE) !== -1;
    if (!parNavigateurMjs && !lanceLuiMeme) continue;
    aNavigateur++;
    if (lanceLuiMeme && !parNavigateurMjs) { dette.push(rel); continue; }
    if (code.indexOf(UNIVERSELLE) === -1 || code.indexOf(AVORTE) === -1) sansCoupure.push(rel);
  }
  /* ══ UNE COUPURE UNIVERSELLE POSEE TROP TARD TUE LES DOUBLURES ════════════
     MESURE DU 30/11, faite parce que je refusais de deviner la regle. Deux
     routes qui correspondent toutes les deux a une requete : laquelle traite ?
     Sonde de vingt lignes, une page locale, une route universelle et une route
     specifique sur « exemple.test » :

         universelle enregistree EN PREMIER  -> c'est la SPECIFIQUE qui traite
         universelle enregistree EN DERNIER  -> c'est l'UNIVERSELLE qui traite

     Playwright donne donc la priorite a la DERNIERE route enregistree. Une
     coupure universelle ajoutee a la fin tue en silence toutes les doublures du
     fichier — celles qui fabriquent une reponse d'Overpass, une image, une
     bibliotheque. Et l'essai peut rester VERT en ayant perdu ce qu'il mesurait,
     ce qui est la pire des deux issues.
     Les neuf outils convertis le 30/11 ont ete verifies un par un sur ce point :
     les trois qui ont des doublures (images-stockage, photo-tap,
     service-worker) les enregistrent bien APRES la coupure.
     LIMITE DE CE CONTROLE, dite a voix haute : il compare des NUMEROS DE LIGNE,
     pas l'ordre d'execution. Une route posee dans une fonction appelee plus
     tard echapperait a la comparaison. C'est un filet, pas une preuve, et le
     message le dit pour qu'on verifie a la main. */
  const ROUTE = ".rou" + "te(";
  const mauvaisOrdre = [];
  for (const rel of candidats.sort()) {
    let src = "";
    try { src = readFileSync(join(RACINE, rel), "utf8"); } catch (e) { continue; }
    const code = retirerCommentairesJs(src);
    if (code.indexOf(UNIVERSELLE) === -1) continue;
    const lignes = code.split(/\r?\n/);
    let ligneUniverselle = -1;
    const ligneAutres = [];
    for (let i = 0; i < lignes.length; i++) {
      if (lignes[i].indexOf(UNIVERSELLE) !== -1) { if (ligneUniverselle === -1) ligneUniverselle = i; continue; }
      if (lignes[i].indexOf(ROUTE) !== -1) ligneAutres.push(i);
    }
    if (ligneUniverselle === -1) continue;
    const apres = ligneAutres.filter((l) => l < ligneUniverselle);
    if (apres.length) mauvaisOrdre.push(rel + " (universelle a la ligne " + (ligneUniverselle + 1)
      + ", doublure(s) avant elle : " + apres.map((l) => l + 1).join(", ") + ")");
  }
  dit(mauvaisOrdre.length === 0, mauvaisOrdre.length
    ? "COUPURE POSEE APRES UNE DOUBLURE : " + mauvaisOrdre.join(" ; ")
      + " — Playwright donne la priorite a la DERNIERE route enregistree, donc la coupure"
      + " universelle tue ces doublures et l'essai peut rester vert en ayant perdu ce qu'il"
      + " mesurait. Pose la coupure AVANT. Ce controle lit des numeros de ligne : si la"
      + " route est posee dans une fonction appelee plus tard, verifie a la main"
    : "aucune coupure universelle n'est posee apres une doublure de route");

  dit(dette.length <= DETTE_MESUREE, "outils a navigateur qui lancent chromium eux-memes : "
    + dette.length + " (dernier compte : " + DETTE_MESUREE + ")"
    + (dette.length <= DETTE_MESUREE ? "" : " — EN AUGMENTATION : un nouvel outil ne doit pas"
      + " naitre sur l'ancien modele ; passe par outils/navigateur.mjs et coupe le reseau"));
  /* ET AUCUN D'EUX NE DOIT ETRE BRANCHE DANS UN WORKFLOW. C'est la regle qui
     compte vraiment : ce matin, quatre essais sont entres dans pages.yml et le
     defaut est devenu automatique a chaque poussee. */
  const branchesHorsNorme = dette.filter((rel) => lancesParWorkflow.has(rel));
  dit(branchesHorsNorme.length === 0, branchesHorsNorme.length
    ? "OUTIL HORS NORME BRANCHE DANS UN WORKFLOW : " + branchesHorsNorme.join(", ")
      + " — il lance chromium lui-meme avec un chemin de machine en dur et ne coupe pas le"
      + " reseau : en CI il echouerait a l'import, ou creerait un compte anonyme dans la base"
      + " de PRODUCTION a chaque poussee. Passe par outils/navigateur.mjs et coupe le reseau"
    : "aucun outil hors norme n'est branche dans un workflow");
  /* SI ON N'EN TROUVE AUCUN, CE CONTROLE NE MESURE RIEN, ET IL DOIT LE DIRE.
     Le jour ou ouvrirNavigateur est renomme, la conjonction ne reconnait plus
     personne et la regle passerait au vert en ne regardant rien. */
  dit(aNavigateur >= 5, aNavigateur + " outil(s) qui servent l'app et ouvrent un navigateur"
    + (aNavigateur < 5 ? " — trop peu : les motifs ne reconnaissent plus rien" : ""));
  const attendue = EXCEPTION_MESUREE.slice().sort().join(", ");
  const vue = sansCoupure.slice().sort().join(", ");
  dit(vue === attendue, vue === attendue
    ? "les seuls outils sans route universelle LITTERALE sont les deux dont la coupure passe par"
      + " une route a fonction (essai-amorcage, essai-firestore-reseau), et les deux ont ete"
      + " mesures : aucune sortie reelle vers la base de production"
    : "LISTE DES OUTILS SANS ROUTE UNIVERSELLE INEXACTE — mesure : [" + (vue || "aucun")
      + "] ; declare : [" + attendue + "]");
  dit(sansCoupure.filter((r) => EXCEPTION_MESUREE.indexOf(r) === -1).length === 0,
    sansCoupure.filter((r) => EXCEPTION_MESUREE.indexOf(r) === -1).length
    ? "OUTIL QUI SORT SUR INTERNET : " + sansCoupure.filter((r) => EXCEPTION_MESUREE.indexOf(r) === -1).join(", ")
      + " — il sert l'app depuis son propre serveur et ne pose pas de route universelle qui"
      + " refuse. Mesure du 29/11 : cela cree un compte anonyme et ecrit dans la base de"
      + " PRODUCTION a chaque passage, et rend la mesure dependante du reseau"
    : "chaque outil qui sert l'app coupe le reseau vers l'exterieur");
}

/* ══ LA DECOUPE DE index.html : TROIS REGLES QUI LA RENDENT SURE ═══════════
   CE QUE ILIAS A DEMANDE, ET POURQUOI C'EST DANGEREUX SANS GARDE-FOU. Une
   amie developpeuse lui a dit ce que n'importe quel developpeur dirait : un
   fichier de 39 431 lignes avec un bloc <script> de 31 225 lignes doit etre
   coupe, sinon on ne suit plus les modifications. Elle a raison. La coupe
   elle-meme est sans danger : un <script src> classique s'execute exactement
   la ou il est ecrit, et outils/coutures-index.mjs mesure 1501 frontieres sur
   1503 ou l'on peut couper sans deplacer un octet d'ordre d'execution.

   CE QUI EST DANGEREUX, C'EST TOUT CE QUI TIENT UNE LISTE DE FICHIERS A COTE.
   Trois listes explicites doivent rester d'accord, et aucune ne se deduit :
     - index.html : les balises <script src="app/...">
     - sw.js      : APP_SHELL, le cache hors ligne
     - pages.yml  : les « cp » qui rassemblent _site/
   Une tranche oubliee dans pages.yml est un 404 en production : l'app ne
   demarre plus, pour les 169 comptes, et le gate actuel ne le verrait pas.
   Une tranche oubliee dans APP_SHELL ne casse rien tout de suite — elle casse
   l'app HORS LIGNE apres la prochaine mise a jour du cache, c'est-a-dire plus
   tard, ailleurs, sans rien dans les journaux. C'est exactement la panne qui
   a deja eu lieu sur data/nutrition.js et data/drinkart.js, et dont sw.js
   porte encore le commentaire.

   Ces regles ne demandent RIEN tant qu'aucune tranche n'existe. Elles
   deviennent exigeantes a la seconde ou la premiere apparait. */
{
  /* On passe par source-app plutot que de lire index.html ici : la regle
     suivante interdit justement de le lire en direct, et elle s'est attrapee
     elle-meme a l'ecriture de ce bloc. tranchesApp rend les balises
     reconstituables, tranchesNonReconstituables celles qui portent un
     type="module", un defer ou un async — il faut les deux, parce qu'une
     tranche oubliee dans pages.yml est un 404 quelle que soit sa balise. */
  const balises = [...tranchesApp(RACINE), ...tranchesNonReconstituables(RACINE)];
  const dossierApp = existsSync(join(RACINE, "app"))
    ? readdirSync(join(RACINE, "app")).filter((x) => x.endsWith(".js")).map((x) => "app/" + x)
    : [];

  if (!balises.length && !dossierApp.length) {
    console.log("  .  | aucune tranche app/ pour l'instant : les trois regles de"
      + " decoupe sont posees et ne demandent rien (voir outils/source-app.mjs)");
  } else {
    /* 1. LES TROIS LISTES D'ACCORD. */
    const sw = existsSync(join(RACINE, "sw.js")) ? readFileSync(join(RACINE, "sw.js"), "utf8") : "";
    const wf = existsSync(join(RACINE, ".github/workflows/pages.yml"))
      ? readFileSync(join(RACINE, ".github/workflows/pages.yml"), "utf8") : "";
    const horsCache = balises.filter((b) => sw.indexOf('"./' + b + '"') === -1);
    const horsCopie = balises.filter((b) => {
      /* soit le fichier est cite nommement, soit le dossier app/ est copie en entier */
      return wf.indexOf(b) === -1 && !/cp -r [^\n]*\bapp\b/.test(wf);
    });
    dit(horsCache.length === 0, horsCache.length
      ? "TRANCHE ABSENTE DE APP_SHELL (sw.js) : " + horsCache.join(", ")
        + " — l'app continuerait de marcher en ligne et tomberait HORS LIGNE apres le"
        + " prochain renouvellement du cache, sans rien dans les journaux"
      : balises.length + " tranche(s) app/ toutes presentes dans APP_SHELL de sw.js");
    dit(horsCopie.length === 0, horsCopie.length
      ? "TRANCHE NON COPIEE DANS _site (pages.yml) : " + horsCopie.join(", ")
        + " — c'est un 404 en production et l'app ne demarre plus du tout"
      : balises.length + " tranche(s) app/ bien rassemblee(s) dans _site par pages.yml");

    /* 2. AUCUNE TRANCHE ORPHELINE SUR LE DISQUE, ET AUCUNE BALISE SANS FICHIER. */
    const sansBalise = dossierApp.filter((x) => balises.indexOf(x) === -1);
    const sansFichier = balises.filter((x) => !existsSync(join(RACINE, x)));
    dit(sansFichier.length === 0, sansFichier.length
      ? "BALISE SANS FICHIER : " + sansFichier.join(", ") + " — 404 en production"
      : "chaque balise app/ a son fichier sur le disque");
    dit(sansBalise.length === 0, sansBalise.length
      ? "FICHIER app/ QUE index.html NE CHARGE PAS : " + sansBalise.join(", ")
        + " — du code qui ne s'execute jamais, ou une balise oubliee"
      : "aucun fichier app/ orphelin");

    /* 3. LES DEUX OUTILS QUI CITENT DES NUMEROS DE LIGNE DOIVENT LES TRADUIRE.
       inventaire-textes et francais-restant ecrivent « index.html l. 23145 ».
       Des la premiere tranche, une ligne du texte recolle n'est plus une ligne
       de index.html : tout ce qui suit la tranche glisse. Sans reperesApp, ces
       outils enverraient quelqu'un lire une ligne qui ne parle pas du sujet.
       Cette regle rend donc la premiere tranche impossible avant la reparation,
       au lieu de compter sur la memoire de celui qui coupe. */
    const aTraduire = ["inventaire-textes", "francais-restant"];
    const sansReperes = aTraduire.filter((n) => {
      const p = join(DOSSIER_OUTILS, n + ".mjs");
      return !existsSync(p) || readFileSync(p, "utf8").indexOf("reperesApp") === -1;
    });
    /* 4. L'APP INSTALLEE EMBARQUE LE SITE, ET SA LISTE EST ENCORE UNE AUTRE.
       scripts/assembler-www.mjs copie le site dans www/ pour Capacitor, avec
       sa PROPRE liste : fichiers = [index.html, app.css, sw.js, ...] et
       dossiers = ["data", "icons"]. « app » n'y est pas. Une tranche absente
       de cette liste ne casse pas le site web — elle casse l'app INSTALLEE
       depuis l'App Store et Google Play, et seulement au prochain build, donc
       loin de la coupe et sans rapport visible avec elle. */
    const aw = existsSync(join(RACINE, "scripts/assembler-www.mjs"))
      ? readFileSync(join(RACINE, "scripts/assembler-www.mjs"), "utf8") : "";
    const awOk = /dossiers\s*=\s*\[[^\]]*"app"/.test(aw)
      || balises.every((b) => aw.indexOf(b) !== -1);
    dit(awOk, awOk
      ? "l'app installee embarque bien les tranches app/ (assembler-www.mjs)"
      : "LA TRANCHE N'EST PAS EMBARQUEE DANS L'APP INSTALLEE :"
        + " scripts/assembler-www.mjs copie dossiers = [\"data\", \"icons\"] et ne"
        + " connait pas app/ — l'app de l'App Store et de Google Play ne demarrerait"
        + " plus au prochain build, loin de la coupe et sans rapport visible");

    /* 5. L'EMPREINTE ?v=<commit> DOIT COUVRIR LES TRANCHES.
       pages.yml estampille les URL avec ?v=<commit> pour que le cache HTTP du
       navigateur n'ait plus a choisir : « s#(<script src="data/[...].js)"#...# »
       et le meme pour app.css et pour les entrees de APP_SHELL dans sw.js.
       AUCUN de ces motifs ne correspond a app/. assembler-www.mjs porte les
       deux memes motifs pour l'app installee. Une tranche sans empreinte est
       servie depuis le cache HTTP apres une mise a jour : l'utilisateur
       continue de faire tourner l'ANCIEN code, et plus rien ne correspond —
       c'est la panne la plus difficile a comprendre de toutes celles de cette
       liste, parce que le deploiement est vert et que le site a jour existe. */
    const estampille = (texte, quoi) => {
      const lignes = texte.split("\n").filter((l) => l.indexOf("?v=") !== -1);
      /* « app/ » OU « app\\/ » : dans un motif JavaScript la barre est echappee
         (app\\/[A-Za-z0-9_.-]+\\.js), dans un sed de pages.yml elle ne l'est pas.
         Chercher une seule des deux formes a fait rater assembler-www.mjs a
         l'ecriture de cette regle. */
      return { ok: lignes.some((l) => l.indexOf("app/") !== -1 || l.indexOf("app\\/") !== -1),
               n: lignes.length, quoi };
    };
    const eWf = estampille(wf, "pages.yml");
    const eAw = estampille(aw, "scripts/assembler-www.mjs");
    for (const e of [eWf, eAw]) {
      dit(e.ok, e.ok
        ? "l'empreinte ?v= couvre les tranches app/ dans " + e.quoi
        : "TRANCHE SANS EMPREINTE ?v= dans " + e.quoi + " (" + e.n + " ligne(s) d'estampillage,"
          + " aucune ne parle de app/) — apres une mise a jour le navigateur servirait la"
          + " tranche depuis son cache HTTP et l'utilisateur ferait tourner l'ANCIEN code,"
          + " avec un deploiement vert");
    }

    /* 6. LE LINTER DOIT VOIR LES TRANCHES — LA SIXIEME LISTE.
       TROIS RELECTURES INDEPENDANTES L'ONT TROUVEE LE 05/12, et mes six
       premieres regles ne la couvraient pas. eslint.config.mjs n'avait de bloc
       que pour les fichiers .html, pour data/ + sw.js, et pour
       functions-a-deployer/ + growth/. Mesure directe : « npx eslint
       --print-config app/x.js » rendait ZERO regle, ZERO globale et sourceType
       « module » alors que le code est un script classique. Une tranche
       sortait donc entierement du linter EN SILENCE — et ce linter bloque le
       deploiement, dans lint.yml comme dans pages.yml.
       ET DANS LES DEUX SENS : les tranches et le bloc en ligne de index.html
       partagent un seul espace de noms, donc il faut aussi que le bloc des
       fichiers .html connaisse les noms declares par les tranches, sinon
       no-undef crie au loup sur du code sain (91 erreurs mesurees avec un bloc
       app/ naif). D'ou globalsFromApp et globalsFromIndexInline.
       Mesure apres correction, sur une tranche reelle de 31 195 lignes :
       20 regles, 1 533 globales, sourceType script, et « npx eslint . » rend
       zero erreur des DEUX cotes.
       C'est un controle de FORME : il verifie que le bloc et les deux
       fonctions existent, pas qu'eslint fait son travail. Son travail a ete
       mesure a la main ce jour-la, et les chiffres sont ci-dessus. */
    const cfg = existsSync(join(RACINE, "eslint.config.mjs"))
      ? readFileSync(join(RACINE, "eslint.config.mjs"), "utf8") : "";
    const blocApp = /files:\s*\[\s*"app\/\*\*\/\*\.js"\s*\]/.test(cfg);
    const vuDeHtml = /globalsFromApp\(\)/.test(cfg) && /\.\.\.globalsFromApp\(\)/.test(cfg);
    const vuDeApp = /globalsFromIndexInline\(\)/.test(cfg);
    dit(blocApp && vuDeHtml && vuDeApp,
      (blocApp && vuDeHtml && vuDeApp)
        ? "le linter couvre les tranches app/, et les deux cotes se voient"
        : "LE LINTER NE COUVRE PAS LES TRANCHES : eslint.config.mjs manque"
          + (blocApp ? "" : " le bloc files:[\"app/**/*.js\"]")
          + (vuDeHtml ? "" : " globalsFromApp() dans le bloc des .html")
          + (vuDeApp ? "" : " globalsFromIndexInline() dans le bloc app/")
          + " — une tranche sortirait du linter en silence, alors qu'il bloque le deploiement");

    /* 7. UN OUTIL QUI ASSEMBLE SON PROPRE SITE DOIT COPIER LES TRANCHES.
       LA SEPTIEME LISTE, TROUVEE EN POSANT LA PREMIERE TRANCHE LE 05/12/2026.
       Deux essais construisent leur site dans un dossier jetable a partir
       d'une liste a eux — ["index.html","app.css","sw.js","manifest.json"] et
       ["data","icons"] — qui ne connaissait pas app/.
       CE QUE CA A COUTE, MESURE : essai-site-allege a servi un site ou la
       tranche faisait 404, l'app ne demarrait pas, et il est reste VERT. Son
       sujet est « le site REELLEMENT publie s'ouvre sans erreur JavaScript »,
       et un 404 n'est pas une erreur JavaScript. Il validait un site mort.
       essai-service-worker avait le meme trou, et son sujet est justement le
       cache hors ligne.
       Les deux copient maintenant tranchesApp(), donc une tranche ajoutee
       plus tard les suit sans rien a modifier. Cette regle verifie que cet
       appel est toujours la : c'est un controle de FORME, dit comme tel. */
    const ASSEMBLEURS = ["outils/essai-site-allege.mjs", "outils/essai-service-worker.mjs"];
    const sansTranches = ASSEMBLEURS.filter((rel) => {
      const p = join(RACINE, rel);
      if (!existsSync(p)) return true;
      const t = readFileSync(p, "utf8");
      /* ON EXIGE LA BOUCLE, PAS LE SEUL NOM. Ma premiere version cherchait
         « tranchesApp( » : la ligne d'import la contient deja, donc le
         controle restait vert meme apres avoir supprime la boucle de copie.
         Un controle qu'une ligne d'import suffit a satisfaire ne mesure rien. */
      return !/for\s*\(\s*const\s+\w+\s+of\s+tranchesApp\(/.test(t);
    });
    dit(sansTranches.length === 0, sansTranches.length
      ? "OUTIL QUI ASSEMBLE UN SITE SANS LES TRANCHES : " + sansTranches.join(", ")
        + " — il servira un 404 sur chaque tranche et restera VERT, parce qu'un 404"
        + " n'est pas une erreur JavaScript"
      : ASSEMBLEURS.length + " outil(s) qui assemblent un site copient bien les tranches app/");

    /* 8. L'ALLEGEMENT DOIT CONNAITRE app/.
       allegerIndex() ne nettoie QUE les blocs <script> SANS attribut src : une
       tranche partirait donc en ligne avec tous ses commentaires. MESURE DU
       05/12 sur une tranche reelle de 31 185 lignes : 1869 Ko -> 1241 Ko brut,
       602 -> 335 Ko compresses. Soit 267 Ko compresses telecharges en trop par
       CHAQUE visiteur, a chaque renouvellement du cache, sur sa connexion
       mobile. C'est un controle de FORME — il verifie que la fonction existe et
       qu'elle est appelee, pas qu'elle fait son travail ; son travail a ete
       mesure a la main ce jour-la, et le chiffre est ci-dessus. */
    const al = existsSync(join(DOSSIER_OUTILS, "alleger-site.mjs"))
      ? readFileSync(join(DOSSIER_OUTILS, "alleger-site.mjs"), "utf8") : "";
    const alOk = /function allegerTranches\(/.test(al) && /\ballegerTranches\(\);/.test(al)
      && al.indexOf('SITE + "/app"') !== -1;
    dit(alOk, alOk
      ? "l'allegement du site connait les tranches app/ (allegerTranches)"
      : "L'ALLEGEMENT NE CONNAIT PAS app/ : outils/alleger-site.mjs ne nettoie que les"
        + " blocs <script> sans src, donc la tranche partirait en ligne avec tous ses"
        + " commentaires — mesure du 05/12 : 267 Ko compresses en trop par visiteur");

    dit(sansReperes.length === 0, sansReperes.length
      ? "OUTIL QUI CITERAIT UNE LIGNE FAUSSE : " + sansReperes.join(", ")
        + " — il ecrit « index.html l. N » et une tranche existe ; il doit passer par"
        + " reperesApp (outils/source-app.mjs) pour nommer le vrai fichier et la vraie ligne"
      : "les outils qui citent des lignes traduisent bien vers le vrai fichier");
  }
}

/* ══ PLUS AUCUN OUTIL NE LIT index.html EN DIRECT ══════════════════════════
   MESURE DU 05/12 : 52 outils mentionnent index.html, et neuf en lisaient le
   TEXTE avec readFileSync pour y chercher une fonction, une phrase francaise
   ou une forme interdite. Des la premiere tranche, ces neuf-la cessent de
   voir le code sorti du fichier — et ils ne rougissent pas, ils comptent
   simplement MOINS. Deux d'entre eux sont verifier-textes et francais-restant,
   branches au portail avec un cran : un cran qui descend parce que l'outil est
   devenu aveugle, c'est le defaut exact que ce depot retire partout.
   Ils passent donc tous par outils/source-app.mjs, qui rend l'app recollee.

   TROIS EXCEPTIONS, DECLAREES ET MESUREES :
     source-app      c'est lui qui lit, par definition
     coutures-index  son SUJET est « ou couper index.html » : lui donner le
                     texte recolle lui ferait mesurer une tranche deja sortie
     alleger-site    il travaille sur _site/index.html, le fichier publie,
                     pas sur la source du depot */
/* ET IL BALAIE TOUT LE DEPOT, PAS SEULEMENT outils/. C'EST UNE ERREUR QUE
   J'AI FAITE LE 05/12 ET QUI VAUT D'ETRE ECRITE. Mon premier comptage
   cherchait les lecteurs dans « outils/*.mjs » et « scenarios/*.mjs » — or
   « scenarios/ » n'existe pas a la racine : les scenarios vivent dans
   functions-a-deployer/tests-regles/scenarios/. Le motif n'a donc rien
   trouve, SANS RIEN DIRE, et j'ai annonce neuf lecteurs alors qu'il y en
   avait DIX-HUIT. Les neuf oublies comprenaient verifier-contraste.mjs, qui
   tourne dans lint.yml, et deux scenarios qui tournent dans pages.yml et
   serveur.yml. Un balayage qui se limite a un dossier repete cette erreur a
   chaque fichier nouveau ; celui-ci descend l'arbre. */
function toutesLesSources(depart, trouvees) {
  for (const e of readdirSync(depart, { withFileTypes: true })) {
    if (e.name === "node_modules" || e.name === ".git" || e.name === "_site"
        || e.name === "deploiement") continue;
    const p = join(depart, e.name);
    if (e.isDirectory()) toutesLesSources(p, trouvees);
    else if (e.name.endsWith(".mjs") || e.name.endsWith(".test.mjs")) trouvees.push(p);
  }
  return trouvees;
}
{
  /* Les exceptions sont nommees par leur chemin depuis la racine, pour qu'un
     fichier d'un autre dossier portant le meme nom ne soit pas dispense par
     accident. */
  const EXCEPTIONS = [
    "outils/source-app.mjs",     // c'est lui qui lit, par definition
    "outils/coutures-index.mjs", // son SUJET est « ou couper index.html »
    "outils/alleger-site.mjs",   // il travaille sur _site/index.html, le fichier publie
    /* construire-test travaille sur _test/index.html, la COPIE qu'il vient de
       faire, pour y remplacer la configuration Firebase. Il copie app/ tel
       quel, et il relit tout _test/ apres coup : si la configuration sortait un
       jour dans une tranche, son controle de fuite le dirait en rouge. */
    "outils/construire-test.mjs",
    /* QUATRIEME EXCEPTION, ET SA RAISON EST L'INVERSE DES AUTRES. Le travail de
       globalsFromIndexInline() est precisement de distinguer ce qui est ENCORE
       dans les blocs <script> en ligne de ce qui est SORTI dans une tranche :
       les premiers deviennent des globales pour le bloc app/, les seconds pour
       le bloc des fichiers .html, via globalsFromApp(). Le reconstitueur
       effacerait exactement cette distinction en recollant tout, et les deux
       listes deviendraient identiques. Lire index.html en direct est donc ici
       la bonne lecture, pas un oubli. */
    "eslint.config.mjs",
    /* CINQUIEME ET SIXIEME EXCEPTIONS, pour la meme raison : ces deux essais
       ASSEMBLENT leur propre site dans un dossier jetable, puis lisent la
       COPIE qu'ils viennent d'ecrire — pas la source du depot. C'est
       exactement ce qu'il faut : ils eprouvent ce qu'ils servent. Leur liste
       de copie, elle, doit connaitre app/, et c'est la regle juste au-dessus
       qui s'en charge ; sans elle, le 05/12/2026, essai-site-allege a servi un
       site ou la tranche faisait 404 et il est reste VERT, parce qu'un 404
       n'est pas une erreur JavaScript. */
    "outils/essai-site-allege.mjs",
    "outils/essai-service-worker.mjs",
    /* SEPTIEME EXCEPTION, pour une raison voisine mais pas identique : cet
       essai SERT les fichiers du depot un par un a un vrai navigateur, comme
       GitHub Pages les sert, et il doit en servir UN dans une version
       modifiee — la minuterie repoussee tres loin — pour montrer l'app
       d'AVANT le correctif. Recoller l'app lui enleverait precisement ce
       qu'il eprouve : des fichiers separes, serv(is) separement.
       L'ANGLE MORT QUE CETTE EXCEPTION OUVRE EST BOUCHE DANS L'ESSAI : il
       cherche son ancre dans texteApp() d'abord, donc dans l'app ENTIERE, et
       seulement ensuite il regarde lequel des fichiers la porte — index.html
       aujourd'hui, une tranche app/ demain. Il ne peut donc pas devenir
       aveugle a un deplacement de code. */
    "outils/essai-fiche-sans-reponse.mjs",
    /* HUITIEME EXCEPTION, meme raison que la septieme : cet essai COPIE les
       fichiers du depot pour en batir deux sites alleges — celui d'avant le
       correctif et celui d'apres — puis les sert a un vrai navigateur. Il lui
       faut donc les fichiers separes, pas l'app recollee. Et comme la
       septieme, il cherche d'abord son ancre dans texteApp(), donc dans l'app
       ENTIERE : il ne peut pas devenir aveugle a un deplacement de code. */
    "outils/essai-entete-traduite.mjs",
    /* NEUVIEME EXCEPTION, meme raison que la huitieme : cet essai recopie le
       depot dans un bac jetable, l'allege (un fichier de langue par langue,
       comme en ligne) et sert le resultat a un vrai navigateur — dont une
       version ou la phrase fausse est remise, pour le passage temoin. Il lui
       faut donc les fichiers separes, pas l'app recollee.
       L'ANGLE MORT EST BOUCHE : ses trois controles de contenu lisent
       texteApp(), donc l'app ENTIERE, et la lecture directe ne sert qu'a
       SERVIR la copie du bac. */
    "outils/essai-vie-privee-ecran.mjs",
  ];
  const fautifs = [];
  const sources = toutesLesSources(RACINE, []);
  for (const p of sources) {
    const rel = p.slice(RACINE.length + 1);
    if (EXCEPTIONS.indexOf(rel) !== -1) continue;
    const nu = retirerCommentairesJs(readFileSync(p, "utf8"));
    /* TOUTES LES FORMES DE LECTURE, PAS SEULEMENT readFileSync. ET C'EST UNE
       ERREUR DE MA MAIN QUI A COUTE UNE DEMI-HEURE. Ma premiere version ne
       cherchait que readFileSync : elle laissait passer les QUINZE outils qui
       lisent avec « await readFile », la version promesse. La premiere tranche
       a donc fait tomber essai-navigateur de 91/91 a 90/91 — sur un controle
       dont le motif venait de passer dans la tranche — alors que la regle
       censee empecher exactement ca etait verte. On cherche maintenant
       readFileSync, readFile, promises.readFile et createReadStream, avec le
       chemin dans les 110 caracteres qui suivent (les appels sont parfois
       ecrits sur deux lignes). */
    const FORMES = [
      /readFileSync\s*\(/g,
      /(?<!Sync)\breadFile\s*\(/g,
      /promises\s*\.\s*readFile\s*\(/g,
      /createReadStream\s*\(/g,
    ];
    /* ON LIT LES ARGUMENTS DE L'APPEL, PAS SON VOISINAGE, et c'est ma deuxieme
       correction sur cette regle. Une fenetre de 110 caracteres apres l'appel
       attrapait un serveur local dont le gestionnaire fait « readFile(join(R,
       u)) » et dont la ligne suivante parle de index.html : trois faux
       positifs, dont essai-chargement. On remonte donc jusqu'a la parenthese
       fermante correspondante, et on ne regarde QUE ce qu'il y a dedans. */
    const argumentsDe = (texte, depart) => {
      let prof = 0;
      for (let i = depart; i < texte.length && i < depart + 400; i++) {
        if (texte[i] === "(") prof++;
        else if (texte[i] === ")") { prof--; if (prof === 0) return texte.slice(depart, i + 1); }
      }
      return texte.slice(depart, depart + 400);
    };
    let vu = false;
    for (const re of FORMES) {
      re.lastIndex = 0;
      let m;
      while (!vu && (m = re.exec(nu)) !== null) {
        const ouvre = nu.indexOf("(", m.index);
        if (ouvre === -1) continue;
        if (argumentsDe(nu, ouvre).indexOf("index.html") !== -1) vu = true;
      }
      if (vu) break;
    }
    if (vu) fautifs.push(rel);
  }
  /* UN BALAYAGE QUI NE TROUVE RIEN DOIT LE DIRE : si le parcours casse, la
     liste des fautifs est vide et la regle semblerait tenue. */
  dit(sources.length >= 100, sources.length + " fichier(s) .mjs parcouru(s) dans tout le depot"
    + (sources.length >= 100 ? "" : " — TROP PEU, le parcours ne mesure pas ce qu'il croit"));
  dit(fautifs.length === 0, fautifs.length
    ? "FICHIER QUI LIT index.html EN DIRECT : " + fautifs.join(", ")
      + " — il deviendra aveugle a la premiere tranche sans rien dire ; passe par"
      + " texteApp() de outils/source-app.mjs"
    /* LE NOMBRE EST COMPTE, PAS ECRIT. Il disait « les trois exceptions »
       alors qu'une quatrieme venait d'etre declaree : un message qui annonce
       le mauvais chiffre est exactement ce que ce depot retire partout. */
    : "aucun des " + sources.length + " fichiers .mjs ne lit index.html en direct,"
      + " hors les " + EXCEPTIONS.length + " exceptions declarees ("
      + EXCEPTIONS.join(", ") + ")");

  /* ══ SAUTER L'INTRODUCTION DEMANDE DEUX CLES, PAS UNE ═══════════════════
     CE QUE LE 05/12/2026 A MESURE, en prenant une simple capture d'ecran.
     Les outils a navigateur posent localStorage magoOnboard=1 pour sauter
     l'introduction. Ca ne suffit plus : l'ecran « Magofeed · 1 sur 5 » est
     tenu par une AUTRE cle, magoob. Avec la seule magoOnboard, la page
     s'ouvre sur l'introduction, PAR-DESSUS l'ecran que l'outil croit
     mesurer. Dix-neuf outils sur trente-sept etaient dans ce cas.
     CE QUE CA FAUSSAIT POUR DE VRAI, mesure avant/apres sur les memes
     outils : essai-chinois comptait 285 caracteres chinois sur l'ecran
     Messages, il y en a 28 — les 257 autres etaient le texte de
     l'introduction. Et essai-carte-fiche sortait en « SCENE NON JOUEE »
     parce que sa carte etait couverte ; il est vert depuis.
     CE QUE CA NE CASSAIT PAS, et c'est pour ca que personne ne l'a vu : un
     outil qui ne fait que LIRE le DOM trouve quand meme le bon ecran sous
     l'introduction, et un outil qui CLIQUE aurait rougi bruyamment, puisque
     Playwright refuse de cliquer un element couvert.
     resetOnboarding() nomme les quatre cles : magoob, magotuto, magoOnboard,
     magoCoach. On exige au moins les deux qui comptent. */
  const sansIntro = [];
  for (const p2 of sources) {
    const rel2 = p2.slice(RACINE.length + 1);
    const t2 = readFileSync(p2, "utf8");
    if (t2.indexOf("magoOnboard") === -1) continue;
    if (t2.indexOf("magoob") === -1) sansIntro.push(rel2);
  }
  const avecIntro = sources.filter((p2) => readFileSync(p2, "utf8").indexOf("magoOnboard") !== -1).length;
  dit(avecIntro >= 20, avecIntro + " outil(s) sautent l'introduction"
    + (avecIntro >= 20 ? "" : " — TROP PEU, cette regle ne mesure pas ce qu'elle croit"));
  dit(sansIntro.length === 0, sansIntro.length
    ? "OUTIL QUI POSE magoOnboard SANS magoob : " + sansIntro.join(", ")
      + " — il mesurera l'app SOUS l'ecran d'introduction, sans rien dire"
    : "les " + avecIntro + " outils qui sautent l'introduction posent bien les deux cles (magoOnboard et magoob)");

  /* ══ LE SERVICE WORKER NE VIT QUE LA OU ON L'EPROUVE (T-008, 21/12/2026) ═══
     page.route ne voit pas ses requetes : un essai qui le laisse naitre croit
     tout refuser et sort quand meme. navigateur.mjs le bloque donc par defaut
     (prouve en vrai par essai-sans-service-worker). Ici, on tient la liste
     EXACTE de ceux qui le rouvrent : un essai de plus doit s'y inscrire, un
     essai qui n'en a plus besoin doit en sortir. */
  const AVEC_SW = ["outils/essai-amorcage.mjs", "outils/essai-sans-service-worker.mjs", "outils/essai-service-worker.mjs"];
  const CLE_SW = "service" + "Workers";
  const rouvrent = [];
  for (const p3 of sources) {
    const code3 = retirerCommentairesJs(readFileSync(p3, "utf8"));
    /* Tout ce qui n'est pas litteralement « block » compte : une variable
       pourrait valoir « allow » sans que ce texte apparaisse. */
    const poses = [...code3.matchAll(new RegExp(CLE_SW + "[\"']?\\s*:\\s*([^,}\\n]*)", "g"))].map((m) => m[1].trim());
    if (poses.some((v) => !/^["']block["']$/.test(v))) rouvrent.push(p3.slice(RACINE.length + 1).split("\\").join("/"));
  }
  rouvrent.sort();
  dit(rouvrent.join(", ") === AVEC_SW.join(", "), rouvrent.join(", ") === AVEC_SW.join(", ")
    ? "le service worker n'est laisse libre que par les " + AVEC_SW.length + " essais qui l'eprouvent"
    : "LISTE DES ESSAIS QUI LAISSENT VIVRE LE SERVICE WORKER INEXACTE — mesure : [" + (rouvrent.join(", ") || "aucun")
      + "] ; declare : [" + AVEC_SW.join(", ") + "]. page.route ne voit pas ses requetes :"
      + " retire l'option si l'essai ne l'eprouve pas, sinon inscris-le ici");
}

/* ══ UN LECTEUR DE YAML MINIMAL, ET SANS AUCUNE DEPENDANCE ════════════════
   POURQUOI PAS LE PAQUET « yaml ». Cet outil est la PREMIERE etape du job
   regles, avant tout « npm install » : lui donner une dependance externe
   violerait la regle qu'il porte juste en dessous, et le ferait tomber
   exactement comme essai-source-app est tombe le 05/12/2026.
   Ce lecteur ne lit donc que la forme que les workflows de ce depot
   emploient : « jobs: », un job par cle a deux espaces, « steps: », des
   etapes en « - name: » / « run: », avec les blocs « run: | » multi-lignes.
   Il rend [{ nom, etapes:[{ nom, run }] }]. Il ne pretend pas lire du YAML en
   general, et il le dit : si une forme lui echappe, le controle qui l'emploie
   compte moins d'etapes et rougit sur « TROP PEU ». */
function lireYamlSimple(texte) {
  const lignes = texte.split(/\r?\n/);
  const jobs = [];
  let dansJobs = false, job = null, etape = null, blocRun = null, indentRun = 0;
  const finirEtape = () => { if (job && etape) job.etapes.push(etape); etape = null; blocRun = null; };
  for (const l of lignes) {
    if (/^jobs:\s*$/.test(l)) { dansJobs = true; continue; }
    if (!dansJobs) continue;
    if (/^[A-Za-z_]/.test(l)) { finirEtape(); if (job) jobs.push(job); job = null; dansJobs = false; continue; }
    /* un bloc « run: | » en cours : tout ce qui est plus indente lui appartient */
    if (blocRun !== null) {
      const vide = /^\s*$/.test(l);
      const indent = l.length - l.replace(/^\s*/, "").length;
      if (vide || indent > indentRun) { etape.run += "\n" + l; continue; }
      blocRun = null;
    }
    const mJob = l.match(/^  ([A-Za-z0-9_-]+):\s*$/);
    if (mJob) { finirEtape(); if (job) jobs.push(job); job = { nom: mJob[1], etapes: [] }; continue; }
    if (!job) continue;
    const mNom = l.match(/^\s*-\s*name:\s*(.*)$/);
    if (mNom) { finirEtape(); etape = { nom: mNom[1].replace(/^["']|["']$/g, "").trim(), run: "" }; continue; }
    const mUses = l.match(/^\s*-\s*uses:\s*(.*)$/);
    if (mUses) { finirEtape(); etape = { nom: "uses " + mUses[1].trim(), run: "" }; continue; }
    if (!etape) continue;
    const mRunBloc = l.match(/^(\s*)run:\s*[|>]\s*$/);
    if (mRunBloc) { blocRun = true; indentRun = mRunBloc[1].length; continue; }
    const mRun = l.match(/^\s*run:\s*(.+)$/);
    if (mRun) { etape.run += "\n" + mRun[1]; continue; }
  }
  finirEtape();
  if (job) jobs.push(job);
  return jobs;
}

/* ══ L'ORDRE DES ETAPES EST UNE DEPENDANCE, ET RIEN NE LE REGARDAIT ════════
   CE QUE CETTE REGLE AURAIT EVITE, ET QUI EST ARRIVE LE 05/12/2026. Le run
   47557721229 a rendu le deploiement ROUGE. La cause : essai-source-app.mjs
   avait ete branche en HUITIEME etape du job regles, et son 20e controle
   lance coutures-index.mjs, qui importe acorn. A cet endroit du job, aucun
   « npm install » racine n'avait encore eu lieu : l'outil est sorti en code 2
   (« je n'ai RIEN pu mesurer »), sortie vide, et l'essai a rougi a juste
   titre. Les sept regles de decoupe comparent des LISTES DE FICHIERS ; aucune
   ne regardait l'ORDRE des etapes. Or un essai qui LANCE un autre outil
   herite de ses dependances, et la position d'une etape dans un job est une
   dependance comme une autre.

   CE QUE CETTE REGLE MESURE. Pour chaque outil lance par une etape de
   workflow, on suit ses imports DANS LE DEPOT (de maniere transitive) et on
   releve les paquets EXTERNES — tout ce qui n'est ni « node: » ni un chemin
   relatif. Si un paquet externe est requis, une etape PRECEDENTE du MEME job
   doit l'installer : soit nommement (« npm install acorn… »), soit par un
   « npm ci » ou un « npm install » a la racine qui pose tout l'arbre.
   Playwright compte comme installe par « npx playwright install » aussi bien
   que par « npm install playwright ».

   CE QU'ELLE NE MESURE PAS, ecrit pour qu'on ne s'y trompe pas : elle ne
   regarde pas les dependances d'un paquet externe, ni les outils lances
   indirectement par un shell (une variable, une boucle). Elle attrape la
   forme qui a casse le deploiement, pas toutes les formes possibles. */
{
  const dossierWf = join(RACINE, ".github", "workflows");
  let fichiers = [];
  try { fichiers = readdirSync(dossierWf).filter((x) => /\.ya?ml$/.test(x)); } catch (e) { fichiers = []; }

  /* Les paquets externes dont un outil a besoin, imports du depot suivis. */
  const cacheBesoins = new Map();
  function besoinsDe(rel, vus) {
    if (cacheBesoins.has(rel)) return cacheBesoins.get(rel);
    const out = new Set();
    cacheBesoins.set(rel, out);           // coupe les cycles
    const p = join(RACINE, rel);
    if (!existsSync(p)) return out;
    const t = retirerCommentairesJs(readFileSync(p, "utf8"));
    for (const m of t.matchAll(/(?:^|\n)\s*import\s[^;]*?from\s*["']([^"']+)["']|require\(\s*["']([^"']+)["']\s*\)/g)) {
      const cible = m[1] || m[2];
      /* LES MODULES NATIFS, AVEC OU SANS LE PREFIXE « node: ». Plusieurs
         fichiers du depot ecrivent « from "fs" » ou « require("child_process") »
         a l'ancienne. Ma premiere version les prenait pour des paquets a
         installer et accusait controle-deploiement lui-meme d'avoir besoin de
         « fs ». builtinModules est la liste que Node lui-meme connait. */
      if (!cible || cible.startsWith("node:") || NATIFS.has(cible)) continue;
      if (cible.startsWith(".") || cible.startsWith("/")) {
        /* un fichier du depot : on suit */
        const abs = cible.startsWith("/") ? cible : join(RACINE, rel, "..", cible);
        const relSuivant = abs.startsWith(RACINE) ? abs.slice(RACINE.length + 1) : null;
        if (relSuivant && !vus.has(relSuivant)) { vus.add(relSuivant); for (const b of besoinsDe(relSuivant, vus)) out.add(b); }
        continue;
      }
      /* un paquet externe : on garde son nom de tete (sans le chemin interne) */
      out.add(cible.startsWith("@") ? cible.split("/").slice(0, 2).join("/") : cible.split("/")[0]);
    }
    /* UN OUTIL QUI LANCE UN AUTRE OUTIL HERITE DE SES BESOINS, et c'est
       precisement le cas qui a casse le deploiement : essai-source-app lance
       coutures-index, qui importe acorn.
       ON NE SUIT QUE CE QUI EST VRAIMENT LANCE, et j'ai du m'y reprendre
       deux fois. Ma premiere version suivait toute chaine finissant par
       « .mjs » : elle tombait sur « eslint.config.mjs » cite dans un
       commentaire et reclamait eslint-plugin-html pour la premiere etape. Ma
       deuxieme exigeait « outils/ » : elle tombait sur
       « outils/coutures-index.mjs », qui figure dans la LISTE D'EXCEPTIONS de
       ce fichier, et reclamait acorn. Un nom cite n'est pas un lancement.
       On ne regarde donc que l'interieur d'un appel execFileSync, spawnSync,
       execSync ou fork : c'est la seule forme qui lance vraiment. */
    for (const appel of t.matchAll(/(?:execFileSync|execSync|spawnSync|spawn|execFile|exec|fork)\s*\(([\s\S]{0,240}?)\)/g)) {
      for (const m of appel[1].matchAll(/["']?([A-Za-z0-9_./-]*outils\/[A-Za-z0-9_-]+\.mjs)["']?/g)) {
        const essai = "outils/" + m[1].split("outils/").pop();
        if (/\.config\.mjs$/.test(essai)) continue;
        if (existsSync(join(RACINE, essai)) && !vus.has(essai)) {
          vus.add(essai);
          for (const b of besoinsDe(essai, vus)) out.add(b);
        }
      }
    }
    return out;
  }

  const fautes = [];
  let etapesVues = 0;
  for (const w of fichiers) {
    let doc = null;
    try { doc = lireYamlSimple(readFileSync(join(dossierWf, w), "utf8")); } catch (e) { doc = null; }
    if (!doc) continue;
    for (const job of doc) {
      /* Pour chaque etape, la liste des commandes des etapes PRECEDENTES. */
      let avant = "";
      for (const etape of job.etapes) {
        etapesVues++;
        const outils = [...etape.run.matchAll(/node\s+((?:[A-Za-z0-9_.-]+\/)*[A-Za-z0-9_.-]+\.mjs)/g)].map((m) => m[1]);
        for (const o of outils) {
          for (const paquet of besoinsDe(o, new Set([o]))) {
            const posePartout = /npm\s+ci\b/.test(avant)
              || /npm\s+install\s*(?:--[a-z-]+\s*)*$/m.test(avant)
              || new RegExp("npm\\s+install[^\\n]*\\b" + paquet.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).test(avant)
              || (paquet === "playwright" && /npx\s+playwright\s+install/.test(avant));
            if (!posePartout) {
              fautes.push(w + " / " + job.nom + " / « " + etape.nom + " » lance " + o
                + " qui a besoin de « " + paquet + " », qu'aucune etape precedente n'installe");
            }
          }
        }
        avant += "\n" + etape.run;
      }
    }
  }
  /* UN CONTROLE QUI N'A RIEN PARCOURU DOIT LE DIRE. */
  dit(etapesVues >= 20, etapesVues + " etape(s) de workflow parcourue(s) pour l'ordre des dependances"
    + (etapesVues >= 20 ? "" : " — TROP PEU, ce controle ne mesure pas ce qu'il croit"));
  dit(fautes.length === 0, fautes.length
    ? "DEPENDANCE INSTALLEE TROP TARD : " + fautes.slice(0, 4).join(" ; ")
      + " — c'est exactement la panne du run 47557721229"
    : "chaque outil lance par un workflow a ses paquets installes par une etape precedente");
}

/* Un fichier du dossier qui n'est branche nulle part : ce n'est pas une faute,
   mais il vaut mieux le savoir que le decouvrir un jour de panne. */
const surDisque = readdirSync(DOSSIER).filter((f) => f.endsWith(".js") && !f.endsWith(".modele")).map((f) => f.replace(/\.js$/, ""));
const orphelins = surDisque.filter((m) => modules.indexOf(m) === -1 && (!liste || liste.indexOf(m) === -1));
if (orphelins.length) console.log("  .  | presents dans le dossier mais branches nulle part : " + orphelins.join(", "));

console.log("\n" + (ko ? ko + " probleme(s) — le deploiement echouerait" : "TOUT EST CONFORME"));
process.exit(ko ? 1 : 0);
