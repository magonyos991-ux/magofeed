/* PORTE QUALITE : le controleur independant du moteur autonome.
   Elle juge la branche courante contre origin/main et rend un verdict
   PASSE ou REFUSE, ecrit dans pilotage/etat/porte-<branche>.json.

   Elle ne fait confiance a personne, pas meme a la session qui l'appelle :
   une branche refusee ne doit jamais etre poussee comme « prete ».

   Ce qu'elle verifie, dans cet ordre (du moins cher au plus cher) :
   1. on n'est pas sur main ;
   2. aucun fichier interdit n'est touche (moteur.json « jamais_toucher ») ;
   3. aucun marqueur de conflit, aucun secret, aucun nom de modele d'IA ajoute
      (regle de CLAUDE.md) ;
   4. ESLint, controle-deploiement, verifier-textes, francais-restant,
      controle-avant-mise-en-ligne : les controles « avant de livrer » de CLAUDE.md ;
   5. la batterie des essais du deploiement. Un essai rouge est REJOUE sur
      origin/main : s'il y est rouge aussi, c'est un defaut preexistant (note,
      pas bloquant) ; s'il y est vert, c'est une REGRESSION (bloquant).
   Usage : node outils/moteur/porte.mjs [--rapide]   (--rapide saute l'etape 5) */
import { execSync, spawnSync } from "node:child_process";
import { readFileSync, writeFileSync, mkdirSync, existsSync, rmSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const R = process.env.MAGO_RACINE || join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const cfg = JSON.parse(readFileSync(join(R, "pilotage", "moteur.json"), "utf8"));
const sh = (c, o = {}) => String(execSync(c, { cwd: R, encoding: "utf8", maxBuffer: 1 << 28, ...o }) ?? "").trim();
const etapes = [];
const noter = (nom, ok, detail = "") => { etapes.push({ nom, ok, detail: String(detail).slice(0, 1500) }); console.log(`${ok ? "ok   " : "NON  "} ${nom}${detail ? " — " + String(detail).split("\n")[0].slice(0, 160) : ""}`); };
const lancer = (args, env = {}) => { const r = spawnSync(process.execPath, args, { cwd: R, encoding: "utf8", env: { ...process.env, MAGO_RACINE: R, ...env }, maxBuffer: 1 << 27, timeout: 600000 }); return { ok: r.status === 0, sortie: ((r.stdout || "") + (r.stderr || "")).trim() }; };

const branche = sh("git rev-parse --abbrev-ref HEAD");
/* « propre » au DEBUT et a la FIN : un arbre modifie puis remis en etat
   pendant les essais ne doit pas passer pour du code commite et juge. */
const propreAvant = sh("git status --porcelain -- . ':!pilotage/etat'") === "";
const nomPreuve = branche.replace(/[^A-Za-z0-9._-]+/g, "-");
noter("pas sur main", branche !== "main" && branche !== "HEAD", branche);

/* La base est origin/main. MOTEUR_BASE permet de juger une branche partie
   d'une autre (ex. tant que le moteur lui-meme n'est pas fusionne dans main).
   UNE BASE INTROUVABLE EST UN REFUS, PAS UN REPLI. Premiere version : si la
   base demandee n'existait pas, la porte jugeait contre « main » sans le
   dire, et comparait donc la branche a autre chose que ce qu'on lui avait
   demande (vu le 11/12 : 19 fichiers juges au lieu de 5). */
const demandee = process.env.MOTEUR_BASE || "origin/main";
let base = null;
for (const b of [demandee, demandee.replace(/^origin\//, "")]) {
  try { sh("git rev-parse --verify --quiet " + b + "^{commit}", { stdio: ["ignore", "pipe", "ignore"] }); base = b; break; } catch { /* essayer la suivante */ }
}
noter("base de comparaison trouvee", !!base, base || ("introuvable : " + demandee));
if (!base) { console.log("\nVERDICT : REFUSE"); process.exit(1); }
const fichiers = sh(`git diff --name-only ${base}...HEAD`).split("\n").filter(Boolean)
  .concat(sh("git diff --name-only HEAD").split("\n").filter(Boolean));
const touches = [...new Set(fichiers)];
/* La liste des chemins interdits vient de la BASE, pas de la branche : une
   branche ne peut pas se retirer elle-meme un interdit. */
let jamais = cfg.jamais_toucher;
try { jamais = JSON.parse(sh("git show " + base + ":pilotage/moteur.json")).jamais_toucher || jamais; } catch { /* base sans moteur.json : la copie locale */ }
const interdits = touches.filter(f => jamais.some(p => f === p || f.startsWith(p)));
noter("aucun fichier interdit touche", interdits.length === 0, interdits.join(", ") || `${touches.length} fichier(s) modifie(s)`);

const ajouts = sh(`git diff ${base}...HEAD -U0`) + "\n" + sh("git diff HEAD -U0");
const lignesAjoutees = ajouts.split("\n").filter(l => l.startsWith("+") && !l.startsWith("+++"));
const conflits = lignesAjoutees.filter(l => /^\+(<{7}|>{7})( |$)/.test(l));
noter("aucun marqueur de conflit", conflits.length === 0, conflits.length ? conflits.length + " marqueur(s)" : "");
const SECRETS = [/-----BEGIN [A-Z ]*PRIVATE KEY-----/, /\bsk_(live|test)_[0-9a-zA-Z]{10,}/, /\bxkeysib-[0-9a-f]{20,}/, /"private_key"\s*:/, /\bAKIA[0-9A-Z]{16}\b/, /\bghp_[0-9A-Za-z]{30,}/, /\bsk-ant-[0-9A-Za-z-]{20,}/];
const fuites = lignesAjoutees.filter(l => SECRETS.some(re => re.test(l)));
noter("aucun secret ajoute", fuites.length === 0, fuites.length ? fuites.length + " ligne(s) suspecte(s) — contenu non affiche" : "");
/* CLAUDE.md : « Jamais de nom de modele d'IA dans un commit, un commentaire ou
   un fichier du depot. » Le nom de l'assistant seul n'est pas un nom de modele. */
const MODELE = /\b(claude-(opus|sonnet|haiku|fable)[-\w.]*|(Opus|Sonnet|Haiku|Fable|Mythos) \d|GPT-\d)/;
const modeles = lignesAjoutees.filter(l => MODELE.test(l));
const commits = sh(`git log ${base}..HEAD --format=%B`);
noter("aucun nom de modele d'IA ajoute", modeles.length === 0 && !MODELE.test(commits), modeles[0] || (MODELE.test(commits) ? "dans un message de commit" : ""));

const eslint = join(R, "node_modules", ".bin", "eslint");
if (existsSync(eslint)) { const r = spawnSync(eslint, ["."], { cwd: R, encoding: "utf8", maxBuffer: 1 << 26 }); noter("ESLint", r.status === 0, (r.stdout || "").trim().split("\n").slice(-3).join(" ")); }
else noter("ESLint", false, "eslint absent : npm install eslint@9.15.0 eslint-plugin-html@8.1.2 --no-save");
for (const o of ["controle-deploiement", "verifier-textes", "francais-restant", "controle-avant-mise-en-ligne"]) {
  const r = lancer([join("outils", o + ".mjs")]);
  noter(o, r.ok, r.sortie.split("\n").slice(-2).join(" "));
}

if (!process.argv.includes("--rapide")) {
  /* Une preuve PAR BRANCHE, jamais un fichier « DERNIERE » partage : deux
     branches qui l'ecrivaient toutes les deux conflictaient a chaque fusion
     (vu le 11/12 en fusionnant T-001 et T-009). */
  const sortie = join(R, "pilotage", "etat", "batterie-" + nomPreuve + ".json");
  lancer([join("outils", "moteur", "batterie.mjs"), "--sortie=" + sortie]);
  const bat = JSON.parse(readFileSync(sortie, "utf8"));
  const regressions = [], preexistants = [], nonMesures = [...(bat.nonMesures || [])];
  if (bat.rouges.length) {
    /* Les « non mesures » de la branche ne sont pas rejoues : ils ne disent rien. */
    /* Rejouer les rouges sur main, dans un arbre a part, pour classer. */
    const arbre = "/tmp/porte-main-" + process.pid;
    try {
      sh(`git worktree add --detach ${arbre} ${base}`);
      sh(`ln -s ${join(R, "node_modules")} ${join(arbre, "node_modules")}`, { stdio: "ignore" });
      for (const e of bat.rouges) {
        const r = spawnSync(process.execPath, [join("outils", e + ".mjs")], { cwd: arbre, encoding: "utf8", env: { ...process.env, MAGO_RACINE: arbre }, timeout: 300000 });
        /* Sur la base aussi, « non mesure » (code 2 ou ARRET/RIEN mesure)
           ne prouve rien : on le range a part, jamais en regression. */
        if (r.status === 0) regressions.push(e);
        else if (r.status === 2 || /RIEN mesur/i.test((r.stdout || "") + (r.stderr || ""))) nonMesures.push(e);
        else preexistants.push(e);
      }
    } finally { try { sh(`git worktree remove --force ${arbre}`); } catch { rmSync(arbre, { recursive: true, force: true }); } }
  }
  noter(`batterie du deploiement (${bat.verts}/${bat.total} verts)`, regressions.length === 0,
    (regressions.length ? "REGRESSION : " + regressions.join(", ") + ". " : "") + (preexistants.length ? "rouge aussi sur la base (preexistant) : " + preexistants.join(", ") + ". " : "") + (nonMesures.length ? "NON MESURE ici (a mesurer ailleurs) : " + [...new Set(nonMesures)].join(", ") : ""));
}

const verdict = etapes.every(e => e.ok) ? "PASSE" : "REFUSE";
const rapport = { date: new Date().toISOString(), branche, commit: sh("git rev-parse HEAD"), propre: propreAvant && sh("git status --porcelain -- . ':!pilotage/etat'") === "", rapide: process.argv.includes("--rapide"), base, verdict, fichiers: touches, etapes };
mkdirSync(join(R, "pilotage", "etat"), { recursive: true });
writeFileSync(join(R, "pilotage", "etat", "porte-" + nomPreuve + ".json"), JSON.stringify(rapport, null, 1));
console.log(`\nVERDICT : ${verdict}`);
process.exit(verdict === "PASSE" ? 0 : 1);
