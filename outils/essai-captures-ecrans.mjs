/* ══ LES CAPTURES AVANT/APRES DISENT-ELLES LA VERITE ? ═══════════════════════
   outils/captures-ecrans.mjs photographie six ecrans en clair et en sombre,
   pour la branche et pour une autre version, et dessine ce qui a change.
   Un tel outil peut mentir de trois facons, et cet essai les attrape :
     A. il ne capture pas tout : 12 images de chaque cote, aucune « NON » ;
     B. il crie au loup : le MEME code capture deux fois doit donner les memes
        pixels (sinon chaque cycle annoncerait des changements imaginaires) ;
     C. il est aveugle : un vrai changement visuel (style injecte dans la
        version « apres ») doit sortir en difference franche, image rouge a
        l'appui ;
     D. il photographie toujours le meme ecran : les six ecrans d'un theme
        sont six images differentes, et clair != sombre ;
     E. il remplit le depot : les images sont ignorees par git, le rapport
        rapport.md existe.
   Code 0 vert, 1 rouge, 2 rien mesure. */
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync, rmSync } from "node:fs";
import { createHash } from "node:crypto";
import { join } from "node:path";
import { RACINE } from "./racine.mjs";

const R = RACINE;
const OUTIL = join(R, "outils", "captures-ecrans.mjs");
const etapes = [];
const verifier = (nom, ok, det) => etapes.push([nom, !!ok, det || ""]);
const finir = () => {
  console.log("\n  CAPTURES AVANT/APRES : FIDELES ?\n");
  let ko = 0;
  for (const [nom, ok, det] of etapes) { if (!ok) ko++; console.log("   " + (ok ? "ok  " : "ECHEC") + "  " + nom.padEnd(58) + " " + det); }
  console.log(ko ? `\n  ROUGE : ${ko} controle(s)` : "\n  VERT");
  process.exit(ko ? 1 : 0);
};

verifier("l'outil outils/captures-ecrans.mjs existe", existsSync(OUTIL), "");
if (!existsSync(OUTIL)) finir();

const D1 = join(R, "pilotage", "etat", "captures", "_essai-meme-code");
const D2 = join(R, "pilotage", "etat", "captures", "_essai-change");
const lancer = (args, env) => spawnSync(process.execPath, [OUTIL, ...args], { cwd: R, encoding: "utf8", timeout: 900000, env: { ...process.env, ...(env || {}) } });

/* B : la branche contre elle-meme. */
const r1 = lancer(["--avant", "HEAD", "--sortie=" + D1]);
if (r1.status === 2 || !existsSync(join(D1, "rapport.json"))) {
  console.log((r1.stdout || "") + (r1.stderr || ""));
  console.log("\n  RIEN mesure : l'outil n'a rien capture"); process.exit(2);
}
const rap = JSON.parse(readFileSync(join(D1, "rapport.json"), "utf8"));
const ok = l => (l || []).filter(x => x.capture).length;
verifier("A. 12 ecrans captures (version de la branche)", ok(rap.apres) === 12, ok(rap.apres) + "/" + (rap.apres || []).length + " " + (rap.apres || []).filter(x => !x.capture).map(x => x.ecran + ": " + x.raison).join(" | "));
verifier("A. 12 ecrans captures (version avant)", ok(rap.avantCaptures) === 12, ok(rap.avantCaptures) + "/" + (rap.avantCaptures || []).length);
verifier("A. code de sortie 0", r1.status === 0, "code " + r1.status);
const diffs = rap.differences || [];
const pire = diffs.reduce((m, d) => Math.max(m, d.pourcent || 0), 0);
verifier("B. meme code : 12 comparaisons faites", diffs.filter(d => d.compare).length === 12, diffs.filter(d => d.compare).length + "/12");
verifier("B. meme code : aucun ecran ne change de plus de 0,2 %", diffs.length === 12 && pire <= 0.2, "pire : " + pire + " % " + diffs.filter(d => d.pourcent > 0.2).map(d => d.ecran).join(", "));

/* D : six ecrans distincts, et le theme sombre est bien sombre. */
const empreinte = f => existsSync(f) ? createHash("sha1").update(readFileSync(f)).digest("hex") : "absent:" + f;
for (const theme of ["clair", "sombre"]) {
  const h = ["accueil", "recherche", "fiche-boisson", "fiche-magasin", "carte", "reglages"].map(e => empreinte(join(D1, "apres", e + "-" + theme + ".png")));
  verifier("D. six ecrans differents en " + theme, new Set(h).size === 6, new Set(h).size + " image(s) distincte(s)");
}
verifier("D. accueil clair != accueil sombre", empreinte(join(D1, "apres", "accueil-clair.png")) !== empreinte(join(D1, "apres", "accueil-sombre.png")), "");

/* C : un changement visible doit se voir. */
const r2 = lancer(["--avant", "HEAD", "--ecrans=accueil", "--sortie=" + D2], { MAGO_CAPTURES_STYLE: "body{filter:invert(1)!important}" });
let rap2 = null;
try { rap2 = JSON.parse(readFileSync(join(D2, "rapport.json"), "utf8")); } catch (e) { rap2 = null; }
const d2 = rap2 && (rap2.differences || []).find(d => d.ecran === "accueil-clair");
verifier("C. couleurs inversees : plus de 20 % des pixels changent", !!d2 && d2.pourcent > 20, d2 ? d2.pourcent + " %" : "pas de comparaison (code " + r2.status + ")");
verifier("C. l'image des differences est ecrite", existsSync(join(D2, "diff", "accueil-clair.png")), "");

/* E : rien de lourd dans le depot. */
const ign = spawnSync("git", ["check-ignore", "-q", join(D1, "apres", "accueil-clair.png")], { cwd: R });
verifier("E. les images sont ignorees par git", ign.status === 0, "");
verifier("E. rapport.md ecrit", existsSync(join(D1, "rapport.md")), "");

rmSync(D1, { recursive: true, force: true }); rmSync(D2, { recursive: true, force: true });
finir();
