/* ══ LE COMPARATEUR D'INDEX SAIT-IL ENCORE MESURER ? ════════════════════════
   POURQUOI CE FICHIER EXISTE. outils/comparer-index-du-projet.mjs est le seul
   garde-fou qui empeche le bouton « Déployer le serveur » de supprimer un
   index cree a la main dans la console Firebase. Il ne tourne qu'en CI, contre
   la vraie liste du projet, que personne ne peut lire d'ici. Sans ce
   fichier-ci, rien ne verifierait qu'il distingue encore quoi que ce chose :
   un comparateur qui rend toujours zero serait vert pour toujours.

   Les cas sont construits a partir du VRAI functions-a-deployer/
   firestore.indexes.json, pas d'un gabarit : si quelqu'un ajoute un index au
   fichier, les cas suivent.

   node outils/essai-comparer-index.mjs
   ────────────────────────────────────────────────────────────────────────── */
import { readFileSync, writeFileSync, mkdirSync, rmSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { spawnSync } from "node:child_process";
import { RACINE } from "./racine.mjs";

const DOSSIER = join(tmpdir(), "mago-essai-index");
rmSync(DOSSIER, { recursive: true, force: true });
mkdirSync(DOSSIER, { recursive: true });

const OUTIL = join(RACINE, "outils", "comparer-index-du-projet.mjs");
const FICHIER = JSON.parse(readFileSync(join(RACINE, "functions-a-deployer", "firestore.indexes.json"), "utf8"));
const v = [];
const ok = (n, c, d) => v.push([n, !!c, d || ""]);
const copie = (x) => JSON.parse(JSON.stringify(x));

/* La liste que Google rend : les memes index, plus le « __name__ » final qu'il
   ajoute, plus un index a un seul champ qu'il gere tout seul et que le fichier
   du depot n'ecrit jamais. Un comparateur naif crie au loup sur ces deux-la. */
function commeGoogle() {
  const d = copie(FICHIER);
  for (const ix of d.indexes) ix.fields.push({ fieldPath: "__name__", order: "ASCENDING" });
  d.indexes.push({ collectionGroup: "catalog", queryScope: "COLLECTION",
    fields: [{ fieldPath: "name", order: "ASCENDING" }] });
  return d;
}
function lancer(nom, contenu) {
  const f = join(DOSSIER, nom + ".json");
  writeFileSync(f, typeof contenu === "string" ? contenu : JSON.stringify(contenu, null, 2));
  const r = spawnSync(process.execPath, [OUTIL, f], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });
  return { code: r.status, sortie: (r.stdout || "") + (r.stderr || "") };
}
const premier = FICHIER.indexes[0];

/* ── 1. LA LISTE DU PROJET CORRESPOND AU FICHIER : RIEN A SIGNALER ───────── */
{
  const r = lancer("identique", commeGoogle());
  ok("une liste conforme passe, malgre __name__ et les index a un seul champ",
     r.code === 0, "code " + r.code + (r.code ? " — " + r.sortie.trim().split("\n")[0] : ""));
}

/* ── 2. CHAQUE FACON DE PERDRE UN INDEX EST VUE ──────────────────────────── */
const pertes = {
  "un index cree a la main, absent du fichier": {
    collectionGroup: "reports", queryScope: "COLLECTION",
    fields: [{ fieldPath: "drinkId", order: "ASCENDING" },
             { fieldPath: "createdAt", order: "DESCENDING" },
             { fieldPath: "__name__", order: "DESCENDING" }] },
  "les memes champs dans l'ordre inverse": {
    collectionGroup: premier.collectionGroup, queryScope: "COLLECTION",
    fields: copie(premier.fields).reverse() },
  "le meme index, dernier champ en sens descendant": {
    collectionGroup: premier.collectionGroup, queryScope: "COLLECTION",
    fields: copie(premier.fields).map((c, i, t) =>
      (i === t.length - 1 ? Object.assign({}, c, { order: "DESCENDING" }) : c)) },
  "le meme index en portee de groupe de collections": {
    collectionGroup: premier.collectionGroup, queryScope: "COLLECTION_GROUP",
    fields: copie(premier.fields) }
};
for (const [quoi, ix] of Object.entries(pertes)) {
  const d = commeGoogle();
  d.indexes.push(ix);
  const r = lancer("perte-" + Object.keys(pertes).indexOf(quoi), d);
  ok("le deploiement refuse de perdre : " + quoi,
     r.code === 1 && /SUPPRIMERAIT cet index/.test(r.sortie),
     "code " + r.code);
}

/* ── 3. ET UNE EXCEPTION DE CHAMP, QUI PART PAR LE MEME « --force » ──────── */
{
  const d = commeGoogle();
  d.fieldOverrides = [{ collectionGroup: "catalog", fieldPath: "tags", indexes: [] }];
  const r = lancer("exception", d);
  ok("le deploiement refuse de perdre une exception de champ",
     r.code === 1 && /SUPPRIMERAIT cette exception/.test(r.sortie), "code " + r.code);
}

/* ── 4. L'ENVELOPPE « --json » DU CLI EST COMPRISE ───────────────────────── */
{
  const r = lancer("enveloppe", { status: "success", result: commeGoogle() });
  ok("l'enveloppe --json du CLI est comprise", r.code === 0, "code " + r.code);
}

/* ── 5. ET SURTOUT : UNE LISTE ILLISIBLE N'EST JAMAIS UN SUCCES ──────────── */
for (const [quoi, texte] of [
  ["un message d'erreur au lieu du JSON", "Error: Failed to authenticate, have you run firebase login?\n"],
  ["une sortie vide", ""],
  ["un JSON sans tableau d'index", JSON.stringify({ quelquechose: 1 })]
]) {
  const r = lancer("illisible-" + quoi.slice(0, 6).replace(/\W/g, ""), texte);
  ok("une liste illisible arrete tout : " + quoi, r.code === 2, "code " + r.code);
}

/* ── 6. ET LE CONTROLE REFUSE DE TOURNER SANS FICHIER ───────────────────── */
{
  const r = spawnSync(process.execPath, [OUTIL], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });
  ok("sans argument, le controle s'arrete au lieu d'annoncer le succes",
     r.status === 2, "code " + r.status);
}

let ko = 0;
for (const [n, c, d] of v) {
  console.log("  " + (c ? "ok  " : "KO  ") + " " + n + (d ? "   [" + d + "]" : ""));
  if (!c) ko++;
}
console.log("");
console.log((v.length - ko) + "/" + v.length + " controles passes");
rmSync(DOSSIER, { recursive: true, force: true });
process.exit(ko ? 1 : 0);
