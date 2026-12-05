/* ──────────────────────────────────────────────────────────────────────────────
   essai-workflows.mjs — un « if: » de workflow ne doit nommer que ce que
   GitHub y autorise, et chaque job doit pouvoir tourner.

   CE QUE CE CONTROLE A COUTE. Le 27/11/2026 a 14:44, .github/workflows/ios.yml
   a recu, au niveau du JOB :
       if: ${{ secrets.APPSTORE_PRIVATE_KEY != '' }}
   L'intention etait bonne — sauter le build iPhone tant que les cles Apple ne
   sont pas posees, au lieu d'echouer a chaque fusion. Mais le contexte
   « secrets » n'existe pas a cet endroit, et GitHub ne saute alors pas le job :
   il refuse LE FICHIER ENTIER. Message, sur la page de chaque execution :
   « Invalid workflow file — (Line: 86, Col: 9): Unrecognized named-value:
   'secrets'. » Mesure du 29/11 : 53 executions, 53 echecs, zero job, zero
   journal, zero check-run — donc rien de rouge sur le commit, et les filtres
   « branches » et « paths » du fichier n'etaient meme plus appliques. Aucun
   outil du depot ne regardait : controle-deploiement.mjs annonce « les
   workflows sont lisibles » apres un simple readdir, sans rien lire.

   LA REGLE EST RECOPIEE DE LA DOCUMENTATION, PAS DE MEMOIRE.
   https://docs.github.com/en/actions/reference/workflows-and-actions/contexts
   tableau « Context availability », qui precise : « The listed contexts are
   only available for the given workflow key, and may not be used anywhere
   else. » Les deux lignes qui comptent ici, mot pour mot :
       jobs.<job_id>.if        github, needs, vars, inputs
       jobs.<job_id>.steps.if  github, needs, strategy, matrix, job, runner,
                               env, vars, steps, inputs
   « secrets » n'est dans NI L'UNE NI L'AUTRE. C'est pourquoi ce controle
   fonctionne par LISTE BLANCHE et non en cherchant le mot « secrets » : un
   « if: ${{ env.X != '' }} » ou un « if: ${{ secrets['X'] != '' }} » au niveau
   d'un job casse le fichier exactement de la meme facon, et une liste noire les
   laisserait passer.

   IL REGARDE AUSSI trois choses qui rendent un fichier invalide de la meme
   maniere (execution rouge, aucun job, aucun journal) : qu'il y ait au moins un
   job, que chaque job sache sur quoi tourner (« runs-on » ou « uses »), et que
   chaque « needs » nomme un job qui existe.

   SANS AUCUNE DEPENDANCE ni reseau, comme controle-deploiement.mjs : il doit
   pouvoir tourner avant le moindre « npm ci ».

   IL NE PEUT PAS ETRE VERT SANS AVOIR RIEN LU : aucun fichier, aucun job, ou un
   « if: » dont il n'arrive pas a situer le niveau -> il ECHOUE et le dit.

     node outils/essai-workflows.mjs [dossier]      (defaut : .github/workflows)
   ────────────────────────────────────────────────────────────────────────────── */
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";

/* Le dossier : l'argument, sinon .github/workflows a la racine du depot
   (ce fichier vit dans outils/, la racine est donc son dossier parent). */
const dossier = resolve(
  process.argv[2] || join(dirname(fileURLToPath(import.meta.url)), "..", ".github", "workflows")
);

/* Le tableau officiel, pour les deux seuls emplacements ou ce controle se
   prononce. Tout autre emplacement n'est pas juge (voir plus bas). */
const PERMIS_IF_JOB = ["github", "needs", "vars", "inputs"];
const PERMIS_IF_ETAPE = ["github", "needs", "strategy", "matrix", "job", "runner", "env", "vars", "steps", "inputs"];

/* Les noms de contexte que GitHub connait. Un nom hors de cette liste dans une
   expression est une fonction (always(), fromJSON(), hashFiles()...) ou un
   litteral : ce controle ne le juge pas. */
const CONTEXTES = ["github", "env", "vars", "job", "jobs", "steps", "runner", "secrets", "strategy", "matrix", "needs", "inputs"];

/* Les contextes nommes par une expression. On neutralise d'abord les chaines,
   pour que « != '' » ou « 'secrets.x' » ne comptent pas. On accepte le point
   ET le crochet : secrets.X et secrets['X'] sont la meme faute. */
function contextesDe(expression) {
  const net = expression.replace(/'(?:[^']|'')*'/g, "''").replace(/"(?:[^"\\]|\\.)*"/g, '""');
  return CONTEXTES.filter((c) => new RegExp("(^|[^A-Za-z0-9_-])" + c + "\\s*[.\\[]").test(net));
}

/* Lecture du fichier par indentation. On ne cherche pas a comprendre tout le
   YAML : seulement a situer les cles sous « jobs: », ce qui suffit a distinguer
   un « if: » de job d'un « if: » d'etape. */
function lire(texte) {
  const lignes = texte.split(/\r?\n/);
  const jobs = new Map();          // id -> { ligne, cles:Set, needs:[], ifs:[] }
  const ifsNonClasses = [];
  let indentJobs = null, indentJob = null, jobCourant = null, indentSteps = null;

  for (let i = 0; i < lignes.length; i++) {
    const brut = lignes[i], noLigne = i + 1;
    if (brut.trim() === "" || /^\s*#/.test(brut)) continue;
    const indent = brut.match(/^[ \t]*/)[0].length;
    const corps = brut.slice(indent);

    if (indent === 0) {                                  // cle de premier niveau
      indentJobs = /^jobs\s*:/.test(corps) ? 0 : null;
      indentJob = jobCourant = indentSteps = null;
      continue;
    }
    if (indentJobs === null) continue;                    // hors du bloc jobs:

    const cle = corps.match(/^([A-Za-z0-9_.-]+)\s*:/);

    /* Un identifiant de job : premiere cle indentee sous « jobs: ». */
    if (cle && (indentJob === null || indent === indentJob) && !/^-/.test(corps)) {
      if (indentJob === null) indentJob = indent;
      if (indent === indentJob) {
        jobCourant = { id: cle[1], ligne: noLigne, cles: new Set(), needs: [], ifs: [] };
        jobs.set(cle[1], jobCourant);
        indentSteps = null;
        continue;
      }
    }
    if (!jobCourant) continue;
    if (indent <= indentJob) continue;

    /* Les cles directes du job sont a un seul cran sous l'identifiant. On prend
       le premier cran rencontre comme reference. */
    if (cle && jobCourant.indentCles === undefined && !/^-/.test(corps)) jobCourant.indentCles = indent;
    const estCleDuJob = cle && indent === jobCourant.indentCles;

    if (estCleDuJob) {
      jobCourant.cles.add(cle[1]);
      if (cle[1] === "steps") { indentSteps = indent; continue; }
      if (cle[1] === "needs") {
        const v = corps.slice(cle[0].length).trim();
        if (v.startsWith("[")) for (const n of v.replace(/[[\]]/g, "").split(",")) { const s = n.trim().replace(/^['"]|['"]$/g, ""); if (s) jobCourant.needs.push([noLigne, s]); }
        else if (v) jobCourant.needs.push([noLigne, v.replace(/^['"]|['"]$/g, "")]);
        else for (let k = i + 1; k < lignes.length; k++) {               // liste sur plusieurs lignes
          const m = lignes[k].match(/^\s*-\s*(.+?)\s*$/); if (!m) break;
          jobCourant.needs.push([k + 1, m[1].replace(/^['"]|['"]$/g, "")]);
        }
        continue;
      }
    }

    /* Un « if: », a l'un des deux niveaux que ce controle sait juger. */
    const mIf = corps.match(/^if\s*:\s*(.*)$/);
    if (mIf) {
      let valeur = mIf[1];
      if (valeur === "" || valeur === "|" || valeur === ">") {           // valeur sur les lignes suivantes
        const bout = [];
        for (let k = i + 1; k < lignes.length; k++) {
          if (lignes[k].trim() === "") { bout.push(""); continue; }
          if (lignes[k].match(/^[ \t]*/)[0].length <= indent) break;
          bout.push(lignes[k].trim()); i = k;
        }
        valeur = bout.join(" ");
      }
      const emplacement = estCleDuJob ? "job" : (indentSteps !== null && indent > indentSteps ? "etape" : null);
      if (emplacement === null) ifsNonClasses.push([noLigne, valeur.trim()]);
      else jobCourant.ifs.push({ ligne: noLigne, valeur: valeur.trim(), emplacement });
    }
  }
  return { jobs, ifsNonClasses };
}

/* ── Le controle ───────────────────────────────────────────────────────────── */
let fichiers = [];
try {
  if (!statSync(dossier).isDirectory()) throw new Error("ce n'est pas un dossier");
  fichiers = readdirSync(dossier).filter((f) => /\.ya?ml$/.test(f)).sort();
} catch (e) {
  console.error("ECHEC : " + dossier + " est illisible (" + e.message + ").");
  console.error("Ce controle n'a rien mesure, il ne peut donc pas etre vert.");
  process.exit(1);
}
if (fichiers.length === 0) {
  console.error("ECHEC : aucun fichier .yml dans " + dossier + ".");
  console.error("Ce controle n'a rien mesure, il ne peut donc pas etre vert : soit le");
  console.error("chemin est faux, soit les workflows ont disparu.");
  process.exit(1);
}

let vus = 0, fautes = 0, nbJobs = 0, nbIfs = 0;
const dit = (ok, quoi) => { vus++; if (!ok) fautes++; console.log((ok ? "  ok   " : "  ECHEC") + " | " + quoi); };

console.log("Dossier : " + dossier);
console.log(fichiers.length + " fichier(s) de workflow, lus ligne a ligne (aucune dependance).");
console.log("");

for (const f of fichiers) {
  const texteBrut = readFileSync(join(dossier, f), "utf8");

  /* ══ UN « name: » NON CITE NE DOIT PAS CONTENIR « : » ═════════════════════
     CE QUE J'AI CASSE LE 29/11 EN BRANCHANT CE CONTROLE. L'etape que j'ajoutais
     s'appelait « Les workflows compilent (contextes des « if: », jobs, needs) ».
     Le « : » suivi d'une espace, dans un scalaire non cite, fait voir a YAML une
     imbrication : « bad indentation of a sequence entry at line 100, column 58 ».
     pages.yml devenait invalide — donc le SITE aurait cesse de se deployer, avec
     exactement la signature de ios.yml : execution rouge, zero job, zero
     journal. Et ni ce controle-ci ni controle-deploiement ne l'ont vu : tous
     deux lisent ligne a ligne et avaient bien trouve les trois jobs.
     La validation complete du YAML demanderait js-yaml, que ce fichier refuse
     justement pour pouvoir tourner avant le moindre « npm ci ». Cette regle-ci
     ne couvre donc QUE le piege qui a mordu — et c'est le seul endroit du
     fichier ou un texte libre en francais est ecrit — mais elle le couvre pour
     de bon. */
  const lignesBrutes = texteBrut.split(/\r?\n/);
  for (let i = 0; i < lignesBrutes.length; i++) {
    const m = lignesBrutes[i].match(/^\s*-?\s*name:\s*(.*)$/);
    if (!m) continue;
    const v = m[1].trim();
    if (v === "" || /^['"]/.test(v)) continue;          // vide, ou deja cite
    dit(v.indexOf(": ") === -1 && !/:$/.test(v),
      f + ":" + (i + 1) + " : le « name: » ne contient pas de « : » non cite"
      + (v.indexOf(": ") !== -1 || /:$/.test(v)
          ? "\n         -> " + v.slice(0, 80)
            + "\n            Un deux-points dans un scalaire non cite fait voir a YAML une"
            + "\n            imbrication, et le fichier devient INVALIDE : execution rouge,"
            + "\n            zero job, zero journal. Entoure le nom de guillemets droits."
          : ""));
  }

  const { jobs, ifsNonClasses } = lire(texteBrut);
  nbJobs += jobs.size;

  dit(jobs.size > 0, f + " : " + jobs.size + " job(s) nomme(s)"
    + (jobs.size ? " (" + [...jobs.keys()].join(", ") + ")" : " — un workflow sans aucun job ne peut rien faire"));

  for (const [l, v] of ifsNonClasses) {
    dit(false, f + ":" + l + " : « if: » dont ce controle ne sait pas situer le niveau — "
      + "il refuse de le declarer bon (" + v.slice(0, 60) + ")");
  }

  for (const job of jobs.values()) {
    /* Sur quoi ce job tourne-t-il ? */
    dit(job.cles.has("runs-on") || job.cles.has("uses"),
      f + " : le job « " + job.id + " » (ligne " + job.ligne + ") dit sur quoi il tourne (runs-on ou uses)");

    /* Un « needs » doit nommer un job qui existe. */
    for (const [l, cible] of job.needs) {
      dit(jobs.has(cible), f + ":" + l + " : « needs: " + cible + " » nomme un job de ce fichier"
        + (jobs.has(cible) ? "" : " — il n'existe pas ; GitHub refuse le fichier"));
    }

    /* Le coeur : les contextes d'un « if: ». */
    for (const { ligne, valeur, emplacement } of job.ifs) {
      nbIfs++;
      const permis = emplacement === "job" ? PERMIS_IF_JOB : PERMIS_IF_ETAPE;
      const ou = emplacement === "job" ? "jobs.<job_id>.if" : "jobs.<job_id>.steps.if";
      const interdits = contextesDe(valeur).filter((c) => !permis.includes(c));
      dit(interdits.length === 0,
        f + ":" + ligne + " : le « if: » de " + (emplacement === "job" ? "JOB" : "l'etape")
        + " « " + job.id + " » n'utilise que des contextes disponibles"
        + (interdits.length
            ? "\n         -> « " + interdits.join(", ") + " » n'est PAS disponible dans " + ou
              + "\n            (permis : " + permis.join(", ") + " — docs.github.com, tableau « Context availability »)"
              + "\n            " + valeur.slice(0, 90)
              + "\n            GitHub ne saute pas le job : il refuse le FICHIER ENTIER. L'execution"
              + "\n            nait rouge, sans aucun job, sans journal, et aucun check-run n'apparait"
              + "\n            sur le commit — donc personne ne le voit."
            : ""));
    }
  }
}

console.log("");
if (nbJobs === 0) {
  console.error("ECHEC : aucun job trouve dans " + fichiers.length + " fichier(s).");
  console.error("La lecture est donc cassee, ou les fichiers ont change de forme : dans les");
  console.error("deux cas ce controle ne mesure plus ce qu'il croit mesurer.");
  process.exit(1);
}
console.log(nbJobs + " job(s) et " + nbIfs + " « if: » confrontes au tableau officiel.");
if (fautes) {
  console.error("\n" + (vus - fautes) + "/" + vus + " controles verts — " + fautes + " PROBLEME(S).");
  process.exit(1);
}
console.log("\nTOUT EST CONFORME — " + vus + "/" + vus + " controles verts.");
