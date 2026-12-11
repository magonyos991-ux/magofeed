/* LIVRER : met en ligne la branche courante (avance main en avance rapide),
   SEULEMENT si tout est vert, puis suit le deploiement GitHub Pages.

   POURQUOI CE PROGRAMME
   Le 11/12/2026 au soir, Ilias a demande que le moteur fasse « tout solo »,
   mise en ligne comprise : plus personne ne relit avant publication. Les
   garde-fous doivent donc tenir sans jugement humain et sans le jugement de
   la session qui l'appelle. Il refuse si :
   - pilotage/moteur.json : fusion_auto n'est pas true, ou pause/arret_total ;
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
const sh = (c) => String(execSync(c, { cwd: R, encoding: "utf8", maxBuffer: 1 << 26 }) ?? "").trim();
const refuser = (raison) => { console.log("LIVRAISON REFUSEE : " + raison); journal("livraison_refusee", raison); process.exit(1); };
function journal(type, note) { try { execSync(`node outils/moteur/journal.mjs ${type} "branche=${branche}" ${JSON.stringify("note=" + String(note).slice(0, 300))}`, { cwd: R, stdio: "ignore" }); } catch { /* le journal ne bloque pas */ } }

const cfg = JSON.parse(readFileSync(join(R, "pilotage", "moteur.json"), "utf8"));
const branche = sh("git rev-parse --abbrev-ref HEAD");
const nom = branche.replace(/[^A-Za-z0-9._-]+/g, "-");
if (cfg.fusion_auto !== true) refuser("fusion_auto n'est pas active dans pilotage/moteur.json : ouvrir une PR a la place");
if (cfg.pause || cfg.arret_total) refuser("moteur en pause ou a l'arret");
if (!/^(auto|claude)\//.test(branche)) refuser("branche " + branche + " : seules auto/* et claude/* se livrent");

/* Un verdict ne vaut que pour le code qu'il a juge. On compare tout le depot
   SAUF pilotage/etat (ou l'on range justement les verdicts, apres coup). */
function verdict(fichier, attendu) {
  const p = join(R, "pilotage", "etat", fichier);
  if (!existsSync(p)) refuser(fichier + " absent");
  const v = JSON.parse(readFileSync(p, "utf8"));
  if (v.verdict !== attendu) refuser(fichier + " dit " + v.verdict + ", pas " + attendu);
  if (!v.commit) refuser(fichier + " ne dit pas sur quel commit il a juge");
  /* Une porte --rapide saute les essais : elle aide a travailler, jamais a publier. */
  if (v.rapide) refuser(fichier + " vient d'une porte --rapide (sans les essais) : relancer la porte complete");
  try { execSync(`git diff --quiet ${v.commit} HEAD -- . ':!pilotage/etat'`, { cwd: R }); }
  catch { refuser(fichier + " a juge " + v.commit.slice(0, 7) + " ; le code a change depuis : relancer"); }
}
verdict("porte-" + nom + ".json", "PASSE");
verdict("controle-" + nom + ".json", "ACCEPTE");

if (sh("git status --porcelain -- . ':!pilotage/etat'")) refuser("des changements ne sont pas commites");
sh("git fetch -q --depth=60 origin +refs/heads/main:refs/remotes/origin/main");
try { execSync("git merge-base --is-ancestor origin/main HEAD", { cwd: R }); }
catch { refuser("main a avance : fusionner origin/main, relancer la porte et le controle"); }
if (/^<{7} /m.test(sh("git grep -n -e '^<<<<<<< ' HEAD -- . || true"))) refuser("marqueur de conflit dans le depot");

sh("git -c push.negotiate=true push -q origin HEAD:refs/heads/" + branche);
sh("git -c push.negotiate=true push -q origin HEAD:refs/heads/main");
const sha = sh("git rev-parse HEAD");
console.log("main avance a " + sha.slice(0, 7));
journal("livraison", "main=" + sha.slice(0, 7));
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
