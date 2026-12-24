/* ══ ESSAI : LA LISTE DES ETATS VIDES TIENT DEBOUT (T-018) ═══════════════════
   POURQUOI. T-018 ne corrige rien : il produit une liste de defauts
   (pilotage/ETATS.md) et une tache par defaut. Une liste de ce genre pourrit
   en silence : un defaut sans tache n'est jamais pris par le moteur, une tache
   qui ne cite plus sa source ne se relit plus, un etat cite que l'outil ne
   joue plus ne se re-mesure plus. Cet essai verifie les trois, sans
   navigateur (moins d'une seconde) :
     1. pilotage/ETATS.md et outils/tour-etats.mjs existent ;
     2. chaque defaut « ### En — … → T-xxx » a sa tache dans BACKLOG.md, et
        cette tache cite T-018 et « En » dans sa source ;
     3. chaque etat cite entre accents graves dans ETATS.md (ex.
        `accueil-zone-vide`) est un etat que tour-etats.mjs sait jouer.
   Un defaut corrige garde sa tache (statut fait) : l'essai reste vert.
   Usage : node outils/essai-etats.mjs */
import { readFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import { RACINE } from "./racine.mjs";

const etapes = [];
const verifier = (nom, ok, detail) => etapes.push([nom, !!ok, detail || ""]);
const lire = (f) => { try { return readFileSync(join(RACINE, f), "utf8"); } catch (e) { return null; } };

const etats = lire("pilotage/ETATS.md");
const outil = lire("outils/tour-etats.mjs");
const backlog = lire("pilotage/BACKLOG.md") || "";
verifier("1a. pilotage/ETATS.md existe", etats !== null);
verifier("1b. outils/tour-etats.mjs existe", outil !== null && existsSync(join(RACINE, "outils", "tour-etats.mjs")));

/* Les taches du BACKLOG, decoupees par titre « ## T-xxx ». */
const taches = {};
backlog.split(/^## /m).slice(1).forEach(bloc => {
  const m = bloc.match(/^(T-\d{3})\b/);
  if (m) taches[m[1]] = bloc;
});

const defauts = [...(etats || "").matchAll(/^### (E\d+) — .*→ (T-\d{3})\s*$/gm)].map(m => ({ e: m[1], t: m[2] }));
verifier("2a. au moins un defaut liste, chacun avec sa tache", defauts.length > 0, defauts.length + " defaut(s)");
for (const d of defauts) {
  const bloc = taches[d.t];
  const source = bloc && (bloc.match(/^- source: (.*)$/m) || [])[1];
  verifier("2b. " + d.e + " → " + d.t + " : la tache existe et cite T-018 et " + d.e,
    !!bloc && !!source && source.includes("T-018") && new RegExp("\\b" + d.e + "\\b").test(source),
    bloc ? "source : " + (source || "absente") : "tache introuvable dans BACKLOG.md");
}
/* Deux defauts ne partagent pas une tache : sinon l'un des deux serait
   declare « fait » le jour ou l'autre l'est. */
const vues = defauts.map(d => d.t);
verifier("2c. une tache par defaut", new Set(vues).size === vues.length, vues.join(", "));

const joues = new Set([...(outil || "").matchAll(/\{ nom: "([a-z0-9-]+)", (?:demarrage|base):/g)].map(m => m[1]));
const cites = [...new Set([...(etats || "").matchAll(/`([a-z0-9]+(?:-[a-z0-9]+)+)`/g)].map(m => m[1]))];
const inconnus = cites.filter(c => !joues.has(c));
verifier("3. chaque etat cite dans ETATS.md est joue par tour-etats.mjs", cites.length > 0 && inconnus.length === 0,
  inconnus.length ? "inconnus : " + inconnus.join(", ") : cites.length + " etat(s) cite(s), " + joues.size + " joue(s)");

let rouges = 0;
for (const [nom, ok, detail] of etapes) { if (!ok) rouges++; console.log((ok ? "  ok    " : "  ROUGE ") + nom + (detail ? "  -> " + detail : "")); }
console.log("\n" + (etapes.length - rouges) + "/" + etapes.length + " controles verts");
process.exit(rouges ? 1 : 0);
