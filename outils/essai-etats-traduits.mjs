/* ══ ESSAI : LES ETATS VIDES PARLENT LA LANGUE CHOISIE, JUSQU'AU DERNIER MOT (T-040) ══
   POURQUOI CET ESSAI EXISTE. Le tour des etats (T-018, pilotage/ETATS.md E3)
   a vu, en anglais, des morceaux restes en francais sur les ecrans que
   personne ne regarde : « Aucun résultat » et « Proposer en photo » dans la
   recherche, « Enseigne ▾ » sur la carte, « 0 magasin · 0 vue en rayon · voir
   la fiche » sur la fiche boisson, « Ouvert · », « 1 min à pied », « C'est mon
   magasin », « 497 référencées » sur la fiche magasin, « ouvert · 1 boissons »
   dans la liste sous la carte, et en allemand « Distance ▾ ». Deux causes, toujours les memes :
     - une phrase entiere absente de data/textes.js (la table n'a pas la cle,
       la page la laisse telle quelle, sans rien signaler) ;
     - une phrase RECOLLEE (« Enseigne » + « ▾ », nombre + « référencée » + « s ») :
       la table a parfois le morceau, mais le texte affiche n'est jamais ce
       morceau-la, donc rien ne le trouve.
   Regle d'Ilias du 13/12 : « chaque mot doit être traduit », partout, dans les
   dix langues. L'essai joue donc chaque etat en anglais ET en allemand.

   CE QU'IL VERIFIE.
   A. (sans navigateur) chaque modele de phrase que ces ecrans demandent est
      dans la table, avec ses dix langues.
   B. (navigateur, via outils/tour-etats.mjs) six etats x deux langues : aucun
      des morceaux francais releves n'est VISIBLE a l'ecran. Les noms fabriques
      (magasins, adresses, boissons) sont retires avant la recherche par
      tour-etats lui-meme : « Night Shop Bourse » n'est pas un oubli.

   Ce qu'il ne verifie pas, et pourquoi : le type de magasin brut
   (« nightshop », « superette ») vient des donnees, pas d'une phrase de
   l'app ; et les « (s) » sont T-042.

   Usage : node outils/essai-etats-traduits.mjs */
import { spawnSync } from "node:child_process";
import { readFileSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import vm from "node:vm";
import { RACINE } from "./racine.mjs";

const etapes = [];
const verifier = (nom, ok, detail) => etapes.push([nom, !!ok, detail || ""]);
const LANGUES = ["ar", "de", "en", "es", "it", "nl", "pl", "pt", "tr", "zh"];

/* ── A. La table ─────────────────────────────────────────────────────────── */
const ctx = {};
vm.createContext(ctx);
vm.runInContext(readFileSync(join(RACINE, "data", "textes.js"), "utf8") + ";this.TEXTES=TEXTES;", ctx);
const MODELES = [
  "Aucun résultat",
  "Proposer en photo",
  "Aucune boisson {b} ici",
  "Enseigne",
  "Enseigne : {b}",
  "Distance",
  "Toutes",
  "Itinéraire dans Google Maps",
  "Aucune boisson répertoriée pour ce magasin",
  "Aucun résultat pour ce filtre",
  "En rayon",
  "Mode commerçant",
  "{n} magasin", "{n} magasins",
  "{n} vue en rayon", "{n} vues en rayon",
  "voir la fiche",
  "{n} magasins ici · zoome pour tous les voir",
  "C'est mon magasin",
  "Tableau de bord",
  "Google Maps · {n} min à pied",
  "Google Maps · {k} km",
  /* singulier ET pluriel : ces phrases etaient deja accordees en francais,
     on ne les abime pas en « (s) » pour les traduire (trUn, data/textes.js) */
  "{n} boisson", "{n} boissons",
  "{n} boisson référencée", "{n} boissons référencées",
  /* « {n} référencée(s) » et « … dans ce magasin » ont quitte l'app avec T-043 :
     elles presentaient le rayon probable comme reference. */
  /* T-043 : le compte honnete de la fiche magasin et de la feuille de carte */
  "{n} vue ici", "{n} vues ici", "{n} à confirmer",
  "{s} — {n} boisson vue ici sur Magofeed", "{s} — {n} boissons vues ici sur Magofeed",
  "Personne n'a encore rien signalé ici",
  "Personne n'a encore rien signalé ici. Ces boissons sont souvent dans ce genre de magasin : aide à vérifier.",
  "{n} magasin(s) la référencent · aucune vue en rayon",
  "ouvert",
  "fermé",
  "sans doute ouvert",
  "sans doute fermé",
  "Ouvert",
  "Fermé",
  "Sans doute ouvert",
  "Sans doute fermé"
];
for (const m of MODELES) {
  const e = ctx.TEXTES[m];
  const manque = e ? LANGUES.filter(l => !e[l] || !String(e[l]).trim()) : LANGUES;
  /* un modele a trous doit garder ses trous dans chaque langue */
  const trous = (m.match(/\{\w+\}/g) || []);
  const perdus = e ? LANGUES.filter(l => e[l] && trous.some(t => !String(e[l]).includes(t))) : [];
  verifier("A. « " + m + " » est dans la table, dix langues, trous gardes",
    !!e && !manque.length && !perdus.length,
    !e ? "absente" : (manque.length ? "manque : " + manque.join(",") : (perdus.length ? "trou perdu en " + perdus.join(",") : "")));
}

/* ── B. Ce que l'ecran montre ────────────────────────────────────────────── */
const ETATS = ["recherche-sans-resultat", "fiche-boisson-sans-magasin", "fiche-boisson-zone-vide",
  "fiche-magasin-vide", "carte-zone-vide", "carte-sans-position"];
const VARIANTES = ["en-clair", "de-clair"];
/* Les morceaux releves le 23/12 et le 25/12 (pilotage/ETATS.md E3). Un mot
   par motif, pour que le message dise lequel est reste. */
const INTERDITS = [
  ["Aucun résultat", /Aucun r[ée]sultat/i],
  ["Aucune boisson", /Aucune boisson/i],
  ["Proposer en photo", /Proposer en photo/i],
  ["Enseigne", /Enseigne/],
  /* « Distance ▾ » : le mot est le meme en anglais, pas en allemand */
  ["Distance (hors anglais)", /^Distance ▾$/, "en-clair"],
  ["magasin(s)", /\bmagasins?\b/i],
  ["vue en rayon", /vues? en rayon/i],
  ["voir la fiche", /voir la fiche/i],
  ["C'est mon magasin", /C['’]est mon magasin/i],
  ["Tableau de bord", /Tableau de bord/i],
  ["ouvert / fermé", /(^|[^\p{L}])(ouvert|ferm[ée])([^\p{L}]|$)/iu],
  ["sans doute", /sans doute/i],
  ["à pied", /à pied/i],
  ["référencée", /r[ée]f[ée]renc[ée]e/i],
  ["boisson(s)", /\bboissons?\b/i]
];

const sortie = mkdtempSync(join(tmpdir(), "mago-etats-traduits-"));
try {
  const r = spawnSync(process.execPath, [join(RACINE, "outils", "tour-etats.mjs"), "--sortie=" + join(sortie, "tour"),
    "--etats=" + ETATS.join(","), "--variantes=" + VARIANTES.join(",")], { encoding: "utf8", timeout: 900000, env: process.env });
  let releve = null;
  try { releve = JSON.parse(readFileSync(join(sortie, "tour", "releve.json"), "utf8")); } catch (e) { releve = null; }
  verifier("B0. le tour des etats a tourne", !!releve, releve ? "" : "sortie " + r.status + " : " + String(r.stderr || r.stdout).slice(-300));
  for (const etat of ETATS) for (const v of VARIANTES) {
    const x = releve && releve.resultats.find(y => y.etat === etat && y.variante === v);
    if (!x || !x.joue) { verifier("B. " + etat + " " + v + " : etat joue", false, x ? x.raison : "absent du releve"); continue; }
    const net = String(x.net || "");
    const vaut = INTERDITS.filter(([, , sauf]) => sauf !== v);
    const restes = vaut.filter(([, re]) => net.split("\n").some(l => re.test(l)));
    const lignes = net.split("\n").filter(l => vaut.some(([, re]) => re.test(l))).slice(0, 4);
    verifier("B. " + etat + " " + v + " : aucun mot francais visible",
      net.replace(/\s/g, "").length > 20 && !restes.length,
      restes.length ? restes.map(e => e[0]).join(", ") + "  dans : « " + lignes.join(" » « ") + " »" : "");
  }
} finally { rmSync(sortie, { recursive: true, force: true }); }

let rouges = 0;
for (const [nom, ok, detail] of etapes) { if (!ok) rouges++; console.log((ok ? "  ok    " : "  ROUGE ") + nom + (detail ? "  -> " + detail : "")); }
console.log("\n" + (etapes.length - rouges) + "/" + etapes.length + " controles verts");
process.exit(rouges ? 1 : 0);
