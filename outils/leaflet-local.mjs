/* ══ LEAFLET POUR LES ESSAIS : COPIE LOCALE D'ABORD, CDNJS ENSUITE ═════════
   POURQUOI CE FICHIER EXISTE. Cinq essais de carte (carte-fiche, carte-fond,
   carte-regroupement, horaires-zone, retour) telechargeaient Leaflet depuis
   cdnjs cote Node, chacun avec sa propre boucle. Dans le conteneur du moteur
   autonome, cdnjs est injoignable (mesure du 11/12/2026 : « fetch failed ») :
   les cinq sortaient en « non mesure » au bout de 0 seconde, et la carte —
   coeur de l'app — n'etait jamais mesuree. essai-carte-doigt lisait deja
   node_modules/leaflet et passait : c'est ce repli qui est mis ici en commun.

   POURQUOI VERIFIER LA VERSION. L'app charge Leaflet 1.9.4 et
   leaflet.markercluster 1.5.3 (index.html, chargeur de la carte). Une copie
   locale d'une autre version mesurerait une autre carte que celle d'Ilias ;
   pire, markercluster 2.x est un module ES que addScriptTag ne sait pas
   charger (vu le 29/11). Une copie de la mauvaise version est donc REFUSEE et
   on tente cdnjs, comme avant.

   POURQUOI UNE EXCEPTION ET PAS process.exit. Chaque essai garde sa facon de
   dire « je n'ai rien mesure » (code 2, son propre message). Le module leve ;
   l'essai attrape et sort en 2. */
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { RACINE } from "./racine.mjs";

/* Adresse cdnjs -> paquet npm et fichier dans node_modules. Les .min de cdnjs
   n'existent pas dans le paquet npm : leaflet.js y est DEJA minifie, et les
   deux feuilles de style sont les memes regles sans compression. */
const COPIES = [
  [/\/leaflet\/1\.9\.4\/leaflet(\.min)?\.js$/, "leaflet", "1.9.4", "dist/leaflet.js"],
  [/\/leaflet\/1\.9\.4\/leaflet(\.min)?\.css$/, "leaflet", "1.9.4", "dist/leaflet.css"],
  [/\/leaflet\.markercluster\/1\.5\.3\/leaflet\.markercluster\.js$/, "leaflet.markercluster", "1.5.3", "dist/leaflet.markercluster.js"],
  [/\/leaflet\.markercluster\/1\.5\.3\/MarkerCluster\.Default(\.min)?\.css$/, "leaflet.markercluster", "1.5.3", "dist/MarkerCluster.Default.css"]
];

async function versionInstallee(racine, paquet) {
  try { return JSON.parse(await readFile(join(racine, "node_modules", paquet, "package.json"), "utf8")).version; }
  catch (e) { return null; }
}

/* liste : [[chemin servi, adresse cdnjs, type], ...] — le format que les cinq
   essais portaient deja. Rend { chemin servi: texte }.
   options.versions : remplace la version installee lue (sert a l'essai qui
   prouve le refus d'une mauvaise version, sans abimer node_modules).
   options.racine : autre racine du depot. */
export async function lireLeaflet(liste, options) {
  const o = options || {};
  const racine = o.racine || RACINE;
  const cache = {};
  for (const [chemin, url] of liste) {
    let texte = null;
    const copie = COPIES.find(c => c[0].test(url));
    if (copie) {
      const [, paquet, attendue, fichier] = copie;
      const installee = (o.versions && o.versions[paquet]) || await versionInstallee(racine, paquet);
      if (installee === attendue) {
        try { texte = await readFile(join(racine, "node_modules", paquet, fichier), "utf8"); }
        catch (e) { texte = null; }
      }
    }
    if (texte === null) {
      let r = null;
      try { r = await fetch(url); } catch (e) { r = null; }
      if (!r || !r.ok) {
        throw new Error("impossible de lire " + url + " (" + (r ? r.status : "reseau injoignable")
          + ", et pas de copie locale en bonne version : npm install --no-save leaflet@1.9.4 leaflet.markercluster@1.5.3)");
      }
      texte = await r.text();
    }
    cache[chemin] = texte;
  }
  return cache;
}
