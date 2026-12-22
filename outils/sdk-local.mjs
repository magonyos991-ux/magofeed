/* ══ LE SDK FIREBASE POUR LES ESSAIS, SANS GSTATIC ══════════════════════════
   POURQUOI CE FICHIER EXISTE (T-010, 22/12/2026). L'app charge le SDK
   modulaire 10.12.2 depuis www.gstatic.com. Dans le conteneur du moteur
   autonome, gstatic est refuse par le reseau (mesure : « www.gstatic.com:443
   — connect_rejected, HTTP 403 »). Les essais qui attendaient le vrai SDK
   (firestore-reseau, retour) rendaient alors des ECHECS qui ne disaient rien
   de l'app : « le SDK Firebase est charge : gstatic injoignable »,
   « le module Firebase a bien tourne : non ».
   essai-demarrage-leger savait deja construire le SDK a la volee avec esbuild
   depuis le paquet npm firebase@10.12.2 ; sa recette est mise ici en commun,
   inchangee, et il l'importe.

   OU CHERCHER LE PAQUET. functions-a-deployer/tests-regles/node_modules
   d'abord (l'emplacement historique), puis node_modules a la racine (ce que
   CYCLE.md installe : `npm install --no-save ... esbuild firebase@10.12.2`).
   La version est VERIFIEE : un autre SDK mesurerait une autre app.

   Rend le dossier des fichiers construits (firebase-app.js, firebase-firestore.js…)
   ou null si esbuild ou le paquet manquent. Chaque essai decide quoi faire de
   ce null — en general, sortir en code 2 « rien mesure ». */
import { existsSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { RACINE } from "./racine.mjs";

export const VERSION_SDK = "10.12.2";
let deja = null;

function dossierPaquets(racine) {
  for (const d of [join(racine, "functions-a-deployer", "tests-regles", "node_modules"), join(racine, "node_modules")]) {
    try {
      const v = JSON.parse(readFileSync(join(d, "firebase", "package.json"), "utf8")).version;
      if (v === VERSION_SDK) return d;
    } catch (e) { /* suivant */ }
  }
  return null;
}

export async function preparerSdk(options) {
  const o = options || {};
  const racine = o.racine || RACINE;
  if (process.env.MAGO_SDK_DIR && existsSync(process.env.MAGO_SDK_DIR)) return process.env.MAGO_SDK_DIR;
  if (deja) return deja;
  const paquets = dossierPaquets(racine);
  if (!paquets) return null;
  let esbuild = null;
  for (const c of [process.env.MAGO_ESBUILD, "esbuild", join(racine, "node_modules", "esbuild", "lib", "main.js"), "/tmp/outillage/node_modules/esbuild/lib/main.js"]) {
    if (!c) continue;
    try { esbuild = await import(c); break; } catch (e) { /* suivant */ }
  }
  if (!esbuild) return null;
  const src = mkdtempSync(join(tmpdir(), "sdk-src-")), out = mkdtempSync(join(tmpdir(), "sdk-out-"));
  const noms = ["app", "firestore", "auth", "messaging", "functions"];
  noms.forEach((n) => writeFileSync(join(src, "firebase-" + n + ".js"), 'export * from "firebase/' + n + '";\n'));
  await esbuild.build({ entryPoints: noms.map((n) => join(src, "firebase-" + n + ".js")), bundle: true, splitting: true, format: "esm", outdir: out, minify: true, nodePaths: [paquets], platform: "browser", conditions: ["browser", "import"], logLevel: "error" });
  deja = out;
  return out;
}

/* Sert le SDK construit a la place de gstatic, sur une page Playwright.
   A poser APRES la coupure generale : Playwright essaie la DERNIERE route
   posee en premier. Sans dossier, la requete part vers le vrai gstatic
   (runner GitHub, qui le voit) : rien ne change la-bas. */
export async function servirSdk(pg, dossier) {
  const { readFile } = await import("node:fs/promises");
  const { basename } = await import("node:path");
  await pg.route(/www\.gstatic\.com\/firebasejs\/10\.12\.2\//, async (r) => {
    if (!dossier) return r.continue();
    const f = join(dossier, basename(new URL(r.request().url()).pathname));
    if (!existsSync(f)) return r.abort();
    return r.fulfill({ status: 200, contentType: "text/javascript", headers: { "access-control-allow-origin": "*" }, body: await readFile(f) });
  });
}
