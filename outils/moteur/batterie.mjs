/* BATTERIE : lance les essais du depot un par un, avec un delai maximum,
   et ecrit le verdict brut de chacun dans pilotage/etat/batterie-DERNIERE.json.

   POURQUOI CE FICHIER EXISTE
   Le moteur autonome doit pouvoir dire « avant mon changement, tel essai etait
   vert ; apres, il est rouge » sans le deviner. Il compare donc deux passages
   de cette batterie. Le verdict d'un essai, c'est son CODE DE SORTIE et rien
   d'autre : on ne lit pas ses phrases pour decider, on les garde seulement
   pour qu'un humain comprenne.

   Usage :
     node outils/moteur/batterie.mjs                 -> les essais de pages.yml
     node outils/moteur/batterie.mjs --tous          -> tous les outils/essai-*.mjs
     node outils/moteur/batterie.mjs essai-retour    -> un ou plusieurs essais nommes
   Options : --sortie=chemin.json  --delai=180 (secondes par essai)

   Aucun essai ici ne touche la vraie base : ceux du depot coupent le reseau
   (voir controle-avant-mise-en-ligne.mjs, « AUCUN RESEAU, POUR DE VRAI »).
   Un essai qui sortirait quand meme est un defaut de l'essai, a corriger. */
import { spawn } from "node:child_process";
import { readFileSync, readdirSync, writeFileSync, mkdirSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const RACINE = process.env.MAGO_RACINE || join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const args = process.argv.slice(2);
const opt = (n, d) => { const a = args.find(x => x.startsWith("--" + n + "=")); return a ? a.split("=").slice(1).join("=") : d; };
const delai = Number(opt("delai", 180)) * 1000;
const sortie = opt("sortie", join(RACINE, "pilotage", "etat", "batterie-DERNIERE.json"));
const noms = args.filter(a => !a.startsWith("--"));

/* La liste par defaut est CELLE DU DEPLOIEMENT, lue dans pages.yml et non
   recopiee ici : si quelqu'un ajoute un essai au deploiement, la batterie le
   voit sans qu'on y pense. */
function essaisDuDeploiement() {
  const y = readFileSync(join(RACINE, ".github/workflows/pages.yml"), "utf8");
  const vus = new Set();
  for (const m of y.matchAll(/node outils\/((?:essai|verifier|francais|controle)-[a-z0-9-]+)\.mjs(?![^\n]*_site)/g)) vus.add(m[1]);
  return [...vus];
}
let liste;
if (noms.length) liste = noms.map(n => n.replace(/\.mjs$/, "").replace(/^outils\//, ""));
else if (args.includes("--tous")) liste = readdirSync(join(RACINE, "outils")).filter(f => /^essai-.*\.mjs$/.test(f)).map(f => f.replace(/\.mjs$/, ""));
else liste = essaisDuDeploiement();

function lancer(nom) {
  return new Promise(res => {
    const t0 = Date.now();
    const p = spawn(process.execPath, [join("outils", nom + ".mjs")], { cwd: RACINE, env: { ...process.env, MAGO_RACINE: RACINE } });
    let txt = "";
    p.stdout.on("data", d => { txt += d; }); p.stderr.on("data", d => { txt += d; });
    const minuterie = setTimeout(() => { p.kill("SIGKILL"); }, delai);
    p.on("close", (code, signal) => {
      clearTimeout(minuterie);
      const dur = Date.now() - t0;
      /* « NON_MESURE » : l'essai dit lui-meme qu'il n'a rien pu mesurer (code 2,
         ou « RIEN mesure » quand un essai plus ancien sort en 1). Le compter
         ROUGE ferait accuser l'app d'un reseau bloque ; le compter VERT
         ferait croire qu'on a verifie. Il a sa propre case. */
      const nonMesure = code === 2 || /RIEN mesur/i.test(txt);
      const verdict = signal === "SIGKILL" ? "DELAI" : (code === 0 ? "VERT" : (nonMesure ? "NON_MESURE" : "ROUGE"));
      res({ essai: nom, verdict, code, duree_ms: dur, fin: txt.trim().split("\n").slice(-6).join("\n").slice(-900) });
    });
  });
}

/* LE BILAN S'ECRIT APRES CHAQUE ESSAI, PAS A LA FIN.
   Premier passage complet du 11/12 : 66 essais, coupe au bout de dix minutes
   par la limite de la session, et rien d'ecrit — une heure de mesure perdue.
   Desormais un passage coupe laisse ce qu'il a mesure, et --reprendre saute
   les essais deja juges dans le fichier de sortie. */
const resultats = [];
if (args.includes("--reprendre")) { try { resultats.push(...JSON.parse(readFileSync(sortie, "utf8")).resultats); } catch { /* rien a reprendre */ } }
const dejaFaits = new Set(resultats.map(r => r.essai));
mkdirSync(dirname(sortie), { recursive: true });
for (const nom of liste) {
  if (dejaFaits.has(nom)) continue;
  const r = await lancer(nom);
  resultats.push(r);
  console.log(`${r.verdict.padEnd(10)} ${String(Math.round(r.duree_ms / 1000)).padStart(4)} s  ${nom}`);
  writeFileSync(sortie, JSON.stringify(bilanDe(false), null, 1));
}
function bilanDe(complet) { return {
  date: new Date().toISOString(),
  commit: (() => { try { return readFileSync(join(RACINE, ".git/HEAD"), "utf8").trim(); } catch { return "?"; } })(),
  total: resultats.length,
  verts: resultats.filter(r => r.verdict === "VERT").length,
  rouges: resultats.filter(r => r.verdict === "ROUGE" || r.verdict === "DELAI").map(r => r.essai),
  nonMesures: resultats.filter(r => r.verdict === "NON_MESURE").map(r => r.essai),
  complet, prevus: liste.length,
  resultats,
}; }
const bilan = bilanDe(true);
writeFileSync(sortie, JSON.stringify(bilan, null, 1));
console.log(`\n${bilan.verts}/${bilan.total} verts` + (bilan.rouges.length ? ` — rouges : ${bilan.rouges.join(", ")}` : "") + (bilan.nonMesures.length ? ` — non mesures ici : ${bilan.nonMesures.join(", ")}` : ""));
process.exit(bilan.rouges.length ? 1 : 0);
