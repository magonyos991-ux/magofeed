/* ESSAI : LEAFLET SANS CDNJS
   POURQUOI CET ESSAI EXISTE. Cinq essais de carte (carte-fiche, carte-fond,
   carte-regroupement, horaires-zone, retour) telechargeaient Leaflet depuis
   cdnjs COTE NODE avant d'ouvrir le navigateur. Dans un conteneur qui ne voit
   pas cdnjs — celui du moteur autonome, mesure le 11/12/2026 : « fetch failed »
   — ils sortaient tous les cinq en code 2 au bout de 0 seconde. La carte, coeur
   de l'app, n'etait donc jamais mesuree par le moteur. essai-carte-doigt, lui,
   lisait deja node_modules/leaflet et passait.

   Cet essai prouve trois choses, sans navigateur et sans reseau :
   1. le module partage outils/leaflet-local.mjs rend les quatre fichiers de
      Leaflet (js, css, regroupement js et css) SANS un seul appel reseau
      quand node_modules les porte dans la bonne version ;
   2. il refuse une copie locale de la mauvaise version (markercluster 2.x est
      un module ES que addScriptTag ne sait pas charger : vu le 29/11) et se
      rabat alors sur le CDN plutot que de servir un faux Leaflet ;
   3. les cinq essais passent par ce module : plus aucun ne garde sa propre
      boucle de telechargement.

   Code 0 : tout est vrai. Code 1 : un point est faux. Code 2 : Leaflet n'est
   pas installe ici, rien n'a ete mesure. */
import { readFile, access } from "node:fs/promises";
import { RACINE } from "./racine.mjs";

const R = RACINE;
let ko = 0;
function verifier(nom, ok, detail) {
  console.log((ok ? "  OK    " : "  ECHEC ") + nom + (detail ? " — " + detail : ""));
  if (!ok) ko++;
}

try {
  await access(R + "/node_modules/leaflet/dist/leaflet.js");
  await access(R + "/node_modules/leaflet.markercluster/dist/leaflet.markercluster.js");
} catch (e) {
  console.log("  ARRET : Leaflet n'est pas installe, cet essai n'a RIEN mesure");
  console.log("  Remede : npm install --no-save leaflet@1.9.4 leaflet.markercluster@1.5.3");
  process.exit(2);
}

const CDN = [
  ["/x/leaflet.js", "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.js", "text/javascript"],
  ["/x/leaflet.css", "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.css", "text/css"],
  ["/x/cluster.js", "https://cdnjs.cloudflare.com/ajax/libs/leaflet.markercluster/1.5.3/leaflet.markercluster.js", "text/javascript"],
  ["/x/cluster.css", "https://cdnjs.cloudflare.com/ajax/libs/leaflet.markercluster/1.5.3/MarkerCluster.Default.min.css", "text/css"]
];

/* Le reseau est COUPE pour de vrai : fetch est remplace par une fonction qui
   compte et qui leve. Si le module appelait cdnjs, on le verrait au compteur. */
let appels = [];
const fetchVrai = globalThis.fetch;
globalThis.fetch = async (u) => { appels.push(String(u)); throw new Error("reseau coupe par l'essai"); };

let mod = null;
try { mod = await import("./leaflet-local.mjs"); }
catch (e) { verifier("le module partage outils/leaflet-local.mjs existe", false, String(e && e.message).slice(0, 90)); }

if (mod) {
  verifier("le module partage outils/leaflet-local.mjs existe", typeof mod.lireLeaflet === "function", "lireLeaflet exportee");

  /* 1. Copie locale, bonne version : zero appel reseau. */
  let cache = null, err = null;
  try { cache = await mod.lireLeaflet(CDN); } catch (e) { err = e; }
  verifier("les quatre fichiers arrivent reseau coupe", !!cache && CDN.every(c => typeof cache[c[0]] === "string" && cache[c[0]].length > 1000),
    err ? String(err.message).slice(0, 90) : (cache ? Object.keys(cache).length + " fichiers" : "rien"));
  verifier("aucun appel reseau", appels.length === 0, appels.length + " appel(s)" + (appels[0] ? " : " + appels[0] : ""));
  if (cache) {
    verifier("leaflet.js est bien la 1.9.4", /1\.9\.4/.test(cache["/x/leaflet.js"] || "") && /L\.map|\.Map\b|leaflet/i.test(cache["/x/leaflet.js"] || ""));
    const cl = cache["/x/cluster.js"] || "";
    verifier("le regroupement est le script classique 1.5.3, pas un module ES", /MarkerClusterGroup/.test(cl) && !/^\s*import[\s*{]|export\s*\{/m.test(cl));
    verifier("les deux feuilles de style sont du CSS Leaflet", /\.leaflet-/.test(cache["/x/leaflet.css"] || "") && /marker-cluster/.test(cache["/x/cluster.css"] || ""));
  }

  /* 2. Mauvaise version locale : refusee, et le module se rabat sur le CDN
     (ici coupe : il doit donc ECHOUER, pas servir la copie). */
  appels = [];
  let refuse = false, servi = null;
  try { servi = await mod.lireLeaflet([CDN[2]], { versions: { "leaflet.markercluster": "9.9.9" } }); }
  catch (e) { refuse = true; }
  verifier("une copie locale de la mauvaise version n'est pas servie", refuse && !servi, refuse ? "refusee" : "SERVIE");
  verifier("et le module a tente le CDN a la place", appels.length === 1 && /cdnjs/.test(appels[0] || ""), appels.length + " appel(s)");

  /* Une adresse inconnue n'a pas de copie locale : elle part au CDN. */
  appels = [];
  try { await mod.lireLeaflet([["/x/autre.js", "https://cdnjs.cloudflare.com/ajax/libs/autre/1.0.0/autre.js", "text/javascript"]]); } catch (e) {}
  verifier("une adresse sans copie locale part au CDN", appels.length === 1, appels.length + " appel(s)");
}
globalThis.fetch = fetchVrai;

/* 3. Les cinq essais passent par le module. */
for (const nom of ["carte-fiche", "carte-fond", "carte-regroupement", "horaires-zone", "retour"]) {
  const src = await readFile(R + "/outils/essai-" + nom + ".mjs", "utf8");
  const importe = /from\s+["']\.\/leaflet-local\.mjs["']/.test(src);
  const boucle = /await\s+fetch\s*\(\s*url\s*\)/.test(src);
  verifier("essai-" + nom + " passe par leaflet-local.mjs", importe && !boucle,
    (importe ? "importe" : "n'importe pas") + (boucle ? ", garde sa boucle fetch" : ""));
}

console.log(ko ? "\n" + ko + " controle(s) en echec" : "\ntous les controles sont verts");
process.exit(ko ? 1 : 0);
