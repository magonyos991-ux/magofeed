/* LIVRER : met en ligne la branche courante (avance main en avance rapide),
   SEULEMENT si tout est vert, puis suit le deploiement GitHub Pages.

   POURQUOI CE PROGRAMME
   Le 11/12/2026 au soir, Ilias a demande que le moteur fasse « tout solo »,
   mise en ligne comprise : plus personne ne relit avant publication. Les
   garde-fous qui se calculent sont donc ici, dans du code. LIMITE ASSUMEE :
   le verdict du controle independant est un fichier ecrit par la session ;
   ce programme verifie qu'il existe et qu'il vise ce code-ci, pas qu'il est
   sincere. Il refuse si :
   - pilotage/moteur.json DE MAIN (pas celui de la branche : une branche ne
     peut pas s'auto-autoriser) : actif ou fusion_auto pas true, pause, arret_total ;
   - la porte a juge un arbre qui n'etait pas propre (non commite) ;
   - on n'est pas sur une branche auto/* ou claude/* ;
   - la porte qualite de CETTE branche n'a pas rendu PASSE sur ce code-ci
     (pilotage/etat/porte-<branche>.json, commit compare hors pilotage/etat) ;
   - le controle independant n'a pas rendu ACCEPTE sur ce code-ci
     (pilotage/etat/controle-<branche>.json) ;
   - main a avance depuis (il faut fusionner origin/main et relancer la porte) ;
   - un marqueur de conflit traine.
   Le push est en avance rapide : git refuse tout ce qui reecrirait main.
   Usage : node outils/moteur/livrer.mjs [--sans-attendre] */
import { execSync } from "node:child_process";
import { readFileSync, existsSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const R = process.env.MAGO_RACINE || join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const sh = (c) => String(execSync(c, { cwd: R, encoding: "utf8", maxBuffer: 1 << 26, stdio: ["ignore", "pipe", "pipe"] }) ?? "").trim();
const refuser = (raison) => { console.log("LIVRAISON REFUSEE : " + raison); journal("livraison_refusee", raison); process.exit(1); };
function journal(type, note) { try { execSync(`node outils/moteur/journal.mjs ${type} "branche=${branche}" ${JSON.stringify("note=" + String(note).slice(0, 300))}`, { cwd: R, stdio: "ignore" }); } catch { /* le journal ne bloque pas */ } }

const branche = sh("git rev-parse --abbrev-ref HEAD");
const nom = branche.replace(/[^A-Za-z0-9._-]+/g, "-");
if (!/^(auto|claude)\/[A-Za-z0-9._-]+$/.test(branche)) refuser("branche « " + branche + " » : seules auto/<nom> et claude/<nom> (lettres, chiffres, . _ -) se livrent");
sh("git fetch -q --depth=60 origin +refs/heads/main:refs/remotes/origin/main");
/* La configuration qui decide est celle de MAIN, lue apres le fetch : un arret
   pose par Ilias sur main s'applique tout de suite, et une branche qui met
   fusion_auto a true dans sa propre copie ne s'autorise pas elle-meme. */
let cfg;
try { cfg = JSON.parse(sh("git show origin/main:pilotage/moteur.json")); } catch { refuser("pilotage/moteur.json illisible sur origin/main"); }
if (cfg.actif !== true) refuser("moteur eteint sur main (actif n'est pas true)");
if (cfg.fusion_auto !== true) refuser("fusion_auto n'est pas active sur main : ouvrir une PR a la place");
if (cfg.pause || cfg.arret_total) refuser("moteur en pause ou a l'arret sur main");

/* Un verdict ne vaut que pour le code qu'il a juge. On compare tout le depot
   SAUF pilotage/etat (ou l'on range justement les verdicts, apres coup). */
function verdict(fichier, attendu) {
  const p = join(R, "pilotage", "etat", fichier);
  if (!existsSync(p)) refuser(fichier + " absent");
  const v = JSON.parse(readFileSync(p, "utf8"));
  if (v.verdict !== attendu) refuser(fichier + " dit " + v.verdict + ", pas " + attendu);
  /* Un identifiant complet, rien d'autre : « HEAD » ou un nom de branche ferait
     comparer le code a lui-meme et passerait toujours (contournement prouve
     par le controle independant du 11/12). */
  if (!/^[0-9a-f]{40}$/.test(String(v.commit || ""))) refuser(fichier + " : « commit » doit etre l'identifiant complet (40 caracteres hexadecimaux)");
  if (fichier.startsWith("porte-") && v.propre !== true) refuser(fichier + " : la porte a juge un arbre non commite ; commiter puis relancer la porte");
  /* Une porte --rapide saute les essais : elle aide a travailler, jamais a publier. */
  if (v.rapide) refuser(fichier + " vient d'une porte --rapide (sans les essais) : relancer la porte complete");
  try { execSync(`git diff --quiet ${v.commit} HEAD -- . ':!pilotage/etat'`, { cwd: R }); }
  catch { refuser(fichier + " a juge " + v.commit.slice(0, 7) + " ; le code a change depuis : relancer"); }
}
verdict("porte-" + nom + ".json", "PASSE");
verdict("controle-" + nom + ".json", "ACCEPTE");

if (sh("git status --porcelain -- . ':!pilotage/etat'")) refuser("des changements ne sont pas commites");
try { execSync("git merge-base --is-ancestor origin/main HEAD", { cwd: R }); }
catch { refuser("main a avance : fusionner origin/main, relancer la porte et le controle"); }
/* git grep : code 0 = trouve, 1 = rien, autre = erreur (qui refuse aussi).
   Premiere version : la sortie « HEAD:fichier:ligne:<<<<<<< » ne pouvait
   jamais correspondre a la regex, et « || true » avalait les erreurs. */
try { execSync("git grep -q -I -e '^<<<<<<< ' -e '^>>>>>>> ' HEAD -- . ':!pilotage/etat'", { cwd: R, stdio: "ignore" }); refuser("marqueur de conflit dans le depot"); }
catch (e) { if (e.status !== 1) refuser("recherche des marqueurs de conflit impossible (code " + e.status + ")"); }

sh("git -c push.negotiate=true push -q origin HEAD:refs/heads/" + branche);
sh("git -c push.negotiate=true push -q origin HEAD:refs/heads/main");
const sha = sh("git rev-parse HEAD");
console.log("main avance a " + sha.slice(0, 7));
journal("livraison", "main=" + sha.slice(0, 7));
/* La branche livree disparait : choisir.mjs lit « branche auto/* sans PR »
   comme un cycle coupe a reprendre ; laissee en place, la tache livree serait
   reprise a chaque cycle (releve par le controle independant du 11/12). */
if (branche.startsWith("auto/")) { try { sh("git -c push.negotiate=true push -q origin --delete " + branche); } catch { console.log("branche " + branche + " non supprimee sur GitHub : a supprimer"); } }
if (process.argv.includes("--sans-attendre")) process.exit(0);

/* Suivre le deploiement. NE JAMAIS « rerun » un deploiement Pages en echec
   (CLAUDE.md : GitHub le rend irreparable) — on le signale, c'est tout. */
const fin = Date.now() + 30 * 60 * 1000;
while (Date.now() < fin) {
  let etat = "";
  try { etat = sh(`env -u GH_TOKEN gh api 'repos/magonyos991-ux/magofeed/actions/runs?branch=main&per_page=10' --jq '[.workflow_runs[] | select(.head_sha=="${sha}" and .name=="Deploy to GitHub Pages")][0] | "\\(.status) \\(.conclusion)"'`); } catch { /* reessayer */ }
  if (etat.startsWith("completed")) {
    const ok = etat.endsWith("success");
    console.log("Deploiement GitHub Pages : " + (ok ? "SUCCES" : "ECHEC (" + etat + ") — ne pas relancer le meme run ; corriger sur une branche"));
    journal(ok ? "deploiement_ok" : "deploiement_echec", sha.slice(0, 7) + " " + etat);
    process.exit(ok ? 0 : 1);
  }
  execSync("sleep 45");
}
console.log("Deploiement toujours en cours apres 30 min : a verifier au prochain cycle");
journal("deploiement_inconnu", sha.slice(0, 7));
process.exit(1);
