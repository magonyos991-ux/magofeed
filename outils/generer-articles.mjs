/* © 2026 Magofeed — Tous droits réservés / All rights reserved.
   Titulaire des droits (mention légale) : Ilias Benabdellah. */
/* FABRIQUE data/articles.js : ce qu'Open Food Facts dit de chaque code-barres
   du catalogue (emballage, contenance, lot, photo). Rien n'est deviné : ce que
   la fiche ne dit pas, ou dit de deux façons contraires, reste vide.

     node outils/generer-articles.mjs <releve.json>

   Le relevé est une liste de lignes [code, nom, nom_fr, marques, quantité,
   étiquettes d'emballage, catégories, chemin de la photo, complétude, scans, pays]. */
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { RACINE } from "./racine.mjs";
import { texteApp } from "./source-app.mjs";

if (!process.argv[2]) { console.error("ARRET : donne le relevé en argument"); process.exit(2); }
const app = texteApp(RACINE);
/* La MEME lecture que l'app : deux lecteurs finiraient par diverger. */
const fn = (n) => { const d = app.indexOf("function " + n + "("); let p = 0; for (let j = app.indexOf("{", d); ; j++) { if (app[j] === "{") p++; else if (app[j] === "}" && !--p) return app.slice(d, j + 1); } };
const lire = new Function(app.match(/var FORMATS_CONNUS=.*/)[0] + "\n" + ["formatPropre", "typeEmballage", "parseFormatFromOFF", "codeNu"].map(fn).join("\n") + "\nreturn {parseFormatFromOFF,codeNu};")();
const DRINKS = new Function("window", readFileSync(join(RACINE, "data/drinks.js"), "utf8") + "\nreturn DRINKS;")({});
const LETTRE = { canette: "c", "bouteille plastique": "p", "bouteille verre": "v", bouteille: "b", brique: "k", gourde: "g" };

const voulus = new Set(DRINKS.flatMap((d) => (d.barcodes || []).map(lire.codeNu)));
const vus = new Set(), lignes = [];
/* Les plus scannés en Belgique d'abord : l'ordre sert à choisir la photo d'un format. */
const releve = JSON.parse(readFileSync(process.argv[2], "utf8"))
  .sort((a, b) => (/belgium/.test(b[10]) - /belgium/.test(a[10])) || (b[9] || 0) - (a[9] || 0));
for (const [code, nom, nomFr, , quantite, pack, , img] of releve) {
  const k = lire.codeNu(code);
  if (!voulus.has(k) || vus.has(k)) continue;
  vus.add(k);
  const f = lire.parseFormatFromOFF({ product_name: nom, product_name_fr: nomFr, quantity: quantite, packaging_tags: String(pack || "").split(" ") });
  const c13 = String(code).padStart(13, "0"), chemin = c13.replace(/^(...)(...)(...)(.*)$/, "$1/$2/$3/$4");
  let photo = "";
  const m = String(img || "").match(/^(.+)\/front_([a-z]{2}\.\d+)\.400\.jpg$/);
  if (m) photo = m[1] === chemin ? m[2] : "";
  if (!f.cl && !f.type && !photo) continue;
  lignes.push([k, (LETTRE[f.type] || "") + (f.cl || "") + (f.lot ? "x" + f.lot : ""), photo].join("|").replace(/\|+$/, ""));
}
writeFileSync(join(RACINE, "data/articles.js"), `/* FICHIER FABRIQUÉ par outils/generer-articles.mjs — ne pas modifier à la main.
   Une ligne par code-barres : code | emballage+contenance(x lot) | photo.
   c canette, p bouteille en plastique, v bouteille en verre, b bouteille sans
   matière connue, k brique, g gourde ; rien = Open Food Facts ne le dit pas.
   Source : Open Food Facts (ODbL), relevé du 31/12/2026. */
window.ARTICLES_OFF="${lignes.join(";")}";
`);
console.log(lignes.length + " codes décrits sur " + voulus.size);
