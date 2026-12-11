/* CHOISIR : lit pilotage/BACKLOG.md et pilotage/moteur.json, puis dit au
   cycle s'il a le droit de travailler, et sur quelle tache.

   Sortie : un JSON sur stdout. Code 0 = une tache est choisie ; code 3 = rien
   a faire (et la raison est dans le JSON). Le cycle s'arrete proprement sur 3 :
   « ne pas creer artificiellement de taches pour continuer a travailler ».

   POURQUOI UN PROGRAMME ET PAS LE JUGEMENT DU MODELE
   Les garde-fous qui comptent (pause, budget du jour, tentatives ratees,
   taches reservees a Ilias) doivent tenir meme si la session qui lit ce
   resultat se trompe ou s'emballe. Un chiffre calcule ici ne se negocie pas. */
import { readFileSync, existsSync } from "node:fs";
import { execSync } from "node:child_process";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const R = process.env.MAGO_RACINE || join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const P = join(R, "pilotage");
const sortir = (code, obj) => { console.log(JSON.stringify(obj, null, 1)); process.exit(code); };

const cfg = JSON.parse(readFileSync(join(P, "moteur.json"), "utf8"));
if (cfg.arret_total) sortir(3, { travail: false, raison: "arret_total=true dans pilotage/moteur.json" });
if (!cfg.actif && !process.argv.includes("--demonstration")) sortir(3, { travail: false, raison: "actif=false : Ilias n'a pas encore active le moteur" });
if (cfg.pause) sortir(3, { travail: false, raison: "pause=true dans pilotage/moteur.json" });

/* Budget : on compte les cycles du jour (heure de Bruxelles) dans le journal. */
const jour = new Date().toLocaleDateString("fr-CA", { timeZone: "Europe/Brussels" });
const jpath = join(P, "etat", "journal.jsonl");
const lignes = existsSync(jpath) ? readFileSync(jpath, "utf8").split("\n").filter(Boolean).map(l => { try { return JSON.parse(l); } catch { return null; } }).filter(Boolean) : [];
const cyclesDuJour = lignes.filter(l => l.type === "debut_cycle" && l.jour === jour).length;
if (cyclesDuJour >= cfg.cycles_max_par_jour) sortir(3, { travail: false, raison: `budget du jour atteint : ${cyclesDuJour}/${cfg.cycles_max_par_jour} cycles` });

/* Lecture du backlog. Format strict, documente en tete de BACKLOG.md. */
function lireBacklog(texte) {
  const taches = [];
  for (const bloc of texte.split(/^## /m).slice(1)) {
    const m = /^(T-\d+)\s*·\s*(.+)$/m.exec(bloc.split("\n")[0]);
    if (!m) continue;
    const champ = n => ((new RegExp("^- " + n + "\\s*:\\s*(.*)$", "m").exec(bloc) || [])[1] || "").trim();
    taches.push({ id: m[1], titre: m[2].trim(), statut: champ("statut"), autonomie: champ("autonomie"),
      priorite: Number(champ("priorite")) || 9, tentatives: Number(champ("tentatives")) || 0, depend: champ("depend") });
  }
  return taches;
}
const taches = lireBacklog(readFileSync(join(P, "BACKLOG.md"), "utf8"));

/* LE VERROU, C'EST LA BRANCHE SUR GITHUB.
   Chaque cycle travaille sur sa propre branche auto/t-xxx : le statut qu'il
   ecrit dans BACKLOG.md n'est visible que sur CETTE branche. Sans verrou
   partage, le cycle suivant, parti de main, reprendrait la meme tache.
   Donc : une branche auto/t-xxx qui existe sur origin = tache prise.
   Si elle a une PR ouverte, elle attend Ilias (on n'y touche pas) ;
   si elle n'en a pas, c'est un cycle coupe en route : on la reprend.
   Sans acces a GitHub, on refuse de travailler plutot que de deviner. */
let branchesAuto = new Set(), branchesAvecPR = new Set();
if (!process.argv.includes("--hors-ligne")) {
  try {
    const out = execSync("git ls-remote --heads origin 'auto/*'", { cwd: R, encoding: "utf8", timeout: 60000 });
    for (const l of out.split("\n")) { const m = /refs\/heads\/(auto\/\S+)/.exec(l); if (m) branchesAuto.add(m[1]); }
    if (branchesAuto.size) {
      const prs = execSync("env -u GH_TOKEN gh api 'repos/magonyos991-ux/magofeed/pulls?state=all&per_page=100' --jq '.[].head.ref'", { cwd: R, encoding: "utf8", timeout: 60000 });
      prs.split("\n").filter(Boolean).forEach(b => branchesAvecPR.add(b));
    }
  } catch (e) { sortir(3, { travail: false, raison: "verrou illisible (GitHub injoignable) : " + String(e.message).slice(0, 120) }); }
}
const brancheDe = t => cfg.branche_prefixe + t.id.toLowerCase();
const coupees = taches.filter(t => t.statut !== "fait" && branchesAuto.has(brancheDe(t)) && !branchesAvecPR.has(brancheDe(t)) && t.autonomie === "auto" && t.tentatives < cfg.tentatives_max_par_tache);
for (const t of taches) if (branchesAuto.has(brancheDe(t)) && t.statut === "a-faire") t.statut = branchesAvecPR.has(brancheDe(t)) ? "a-valider" : "en-cours";
const faites = new Set(taches.filter(t => t.statut === "fait").map(t => t.id));
const candidates = taches.filter(t =>
  t.statut === "a-faire" && t.autonomie === "auto" &&
  t.tentatives < cfg.tentatives_max_par_tache &&
  (!t.depend || t.depend.split(/[ ,]+/).filter(Boolean).every(d => faites.has(d))));
candidates.sort((a, b) => a.priorite - b.priorite || a.id.localeCompare(b.id));
/* Une tache coupee en route passe AVANT tout : reprendre apres une coupure
   plutot que d'ouvrir un deuxieme chantier. Une tache dont la PR attend
   Ilias n'est jamais reprise. */
const enCours = coupees[0] || taches.find(t => t.statut === "en-cours" && t.autonomie === "auto" && t.tentatives < cfg.tentatives_max_par_tache && !branchesAvecPR.has(brancheDe(t)));
const choix = enCours || candidates[0];
if (!choix) sortir(3, { travail: false, raison: "aucune tache autonome eligible dans BACKLOG.md", attente_ilias: taches.filter(t => t.statut === "attente-ilias").map(t => t.id) });
sortir(0, { travail: true, jour, cycles_du_jour: cyclesDuJour, reprise: !!enCours, tache: choix,
  branche: cfg.branche_prefixe + choix.id.toLowerCase() });
