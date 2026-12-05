/* ══ LE FICHIER REELLEMENT PUBLIE, OUVERT DANS UN VRAI NAVIGATEUR ══════════
   POURQUOI CE FICHIER EXISTE. Tous les garde-fous de ce depot lisent les
   fichiers du DISQUE. Ce qui part en ligne, lui, passe d'abord par
   outils/alleger-site.mjs, qui retire les commentaires et decoupe les textes
   par langue : 2344 Ko deviennent 1546 Ko. Personne n'ouvrait ce fichier-la.

   LE DEFAUT QUE CA A PRODUIT. Le depot avait PLUSIEURS nettoyeurs de
   commentaires differents — un par expressions regulieres pour les garde-fous,
   un caractere par caractere dans alleger-site.mjs, et des copies dans trois
   outils de textes et de scores. Ils ne voyaient pas le meme fichier, donc un
   garde-fou pouvait etre aveugle a une phrase que la production livrait
   pourtant. Demonstration : une phrase interdite posee sur une ligne contenant
   par ailleurs « var _sep = "a // b" » disparaissait du texte controle, le
   garde-fou affichait tout vert, et la phrase partait en ligne.

   IL N'Y EN A PLUS QU'UN, ET CE N'EST PLUS UNE PHRASE ECRITE. Elle l'etait :
   quatre copies naives survivaient encore le 29/11, dont une qui mangeait
   8 430 caracteres de index.html et cachait huit textes francais a
   l'inventaire des traductions. Elles sont parties, et c'est maintenant
   outils/essai-nettoyeur.mjs qui le MESURE — il balaie outils/,
   functions-a-deployer/ et growth/ et rougit si un fichier retire des
   commentaires lui-meme. Ce meme essai eprouve le nettoyeur unique sur une
   table de cas, y compris ses limites connues.

   Mais un seul nettoyeur ne suffit pas : il faut aussi que le fichier qu'il
   produit SE CHARGE. Ce controle-ci construit le site comme le fait le
   workflow, l'allege pour de vrai, puis l'ouvre dans Chromium et refuse la
   moindre erreur JavaScript. C'est le seul controle du depot qui regarde
   l'artefact publie plutot qu'une source.

   node outils/essai-site-allege.mjs
   ────────────────────────────────────────────────────────────────────────── */
import { ouvrirNavigateur } from "./navigateur.mjs";
import { createServer } from "node:http";
import { readFile, mkdir, cp, rm } from "node:fs/promises";
import { dirname, extname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { tmpdir } from "node:os";
import { execFileSync, spawnSync } from "node:child_process";
import { tranchesApp } from "./source-app.mjs";

const R = fileURLToPath(new URL("..", import.meta.url));
const SITE = join(tmpdir(), "mago-site-allege");
const v = [];
const ok = (n, c, d) => v.push([n, !!c, d || ""]);

/* ── 1. ON CONSTRUIT LE SITE COMME LE WORKFLOW ───────────────────────────── */
await rm(SITE, { recursive: true, force: true });
await mkdir(SITE, { recursive: true });
for (const f of ["index.html", "app.css", "sw.js", "manifest.json"]) {
  await cp(join(R, f), join(SITE, f));
}
  /* ET LES TRANCHES app/*.js. CETTE LISTE EST UNE LISTE DE PLUS, et elle a
     ete trouvee le 05/12/2026 en posant la premiere tranche : cet outil
     assemble SON site a partir d'une liste a lui, qui ne connaissait pas
     app/. Le site qu'il construisait aurait donc servi un 404 sur la tranche,
     et l'app ne demarrait pas — sans que cet essai le dise, parce qu'un 404
     n'est pas une erreur JavaScript. Il validait un site casse.
     tranchesApp() lit les balises de index.html : une tranche ajoutee plus
     tard est copiee sans rien a modifier ici. */
for (const t of tranchesApp(R)) {
  await mkdir(join(SITE, dirname(t)), { recursive: true });
  await cp(join(R, t), join(SITE, t));
}
for (const d of ["data", "icons"]) {
  await cp(join(R, d), join(SITE, d), { recursive: true });
}
const tailleAvant = (await readFile(join(SITE, "index.html"))).length;
/* DEUX FLUX, ET LE CODE DE SORTIE. CE QUE LA RELECTURE DU 29/11 A MESURE.
   C'etait « execFileSync(..., { encoding: "utf8" }) », qui ne rend que la
   sortie standard — or l'avertissement de repli part par console.warn, donc
   sur l'erreur standard. Le controle juste en dessous ne pouvait donc JAMAIS
   echouer : contre-epreuve, un vrai gabarit imbrique injecte dans le module,
   le repli a bel et bien eu lieu, et ce controle est reste vert. Un garde-fou
   qui ne mesure rien, dans le lot dont le sujet etait exactement cela.
   ET LE CODE DE SORTIE A PART. execFileSync LEVE quand l'outil echoue, ce qui
   tuait bruyamment ce fichier ; spawnSync ne leve pas. Sans le controle
   explicite ci-dessous, passer a spawnSync rendrait ce controle vert sur un
   outil qui n'a pas tourne du tout — la meme fausse piste, par l'autre bout. */
const lance = spawnSync(process.execPath, [join(R, "outils", "alleger-site.mjs"), SITE],
  { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });
const sortie = (lance.stdout || "") + (lance.stderr || "");
const tailleApres = (await readFile(join(SITE, "index.html"))).length;

ok("alleger-site.mjs est bien alle au bout",
   !lance.error && lance.status === 0,
   lance.error ? String(lance.error.message)
               : "code de sortie " + String(lance.status) + (sortie ? " — " + sortie.trim().split("\n").pop() : ""));
ok("alleger-site.mjs n'a casse AUCUN bloc de script",
   !/n'a pas pu etre allege/.test(sortie),
   "quand un bloc ne se compile plus, le fichier d'origine est livre et le site reste gros"
   + (/n'a pas pu etre allege/.test(sortie) ? " — " + sortie.split(/\r?\n/).filter((l) => /n'a pas pu etre allege/.test(l)).join(" ") : ""));
ok("l'allegement a bien retire quelque chose",
   tailleApres < tailleAvant && tailleApres > tailleAvant * 0.5,
   Math.round(tailleAvant / 1024) + " Ko -> " + Math.round(tailleApres / 1024) + " Ko");

/* ── 2. CHAQUE BLOC DU FICHIER PUBLIE SE COMPILE ENCORE ──────────────────── */
{
  const publie = await readFile(join(SITE, "index.html"), "utf8");
  const re = /<script(?![^>]*\ssrc=)([^>]*)>([\s\S]*?)<\/script>/gi;
  let m, blocs = 0, casses = [];
  const tmpMod = join(SITE, "_bloc.mjs");
  while ((m = re.exec(publie)) !== null) {
    blocs++;
    if (/\bmodule\b/i.test(m[1])) {
      /* LE PLUS GROS BLOC DU FICHIER EST UN MODULE, et alleger-site.mjs ne
         pouvait pas le verifier : « new Function » ne connait pas « import ».
         C'est pourtant celui qui porte tout Firebase, donc toute la chaine des
         notifications. On l'ecrit et on demande a node de l'analyser. */
      try {
        await (await import("node:fs/promises")).writeFile(tmpMod, m[2]);
        execFileSync(process.execPath, ["--check", tmpMod], { stdio: "pipe" });
      } catch (e) { casses.push("module #" + blocs + " : " + String(e.message || e).slice(0, 120)); }
      continue;
    }
    try { new Function(m[2]); }
    catch (e) { casses.push("bloc #" + blocs + " : " + String(e.message || e).slice(0, 120)); }
  }
  ok("le fichier publie contient bien ses blocs de script", blocs >= 5, blocs + " blocs");
  ok("tous les blocs du fichier PUBLIE s'analysent, module compris",
     !casses.length, casses.join(" | "));
}

/* ── 3. LES ECRANS DES NOTIFICATIONS SONT ENCORE LA ──────────────────────── */
{
  const publie = await readFile(join(SITE, "index.html"), "utf8");
  /* Ce ne sont pas des reperes decoratifs : chacun est un morceau de la chaine
     des notifications, et chacun a deja disparu une fois d'un texte controle. */
  const attendus = [
    "push-row", "notif-state", "notif-test-row", "Tester la notification",
    "runNotifDiagnostic", "magoRejouerExtinction", "_libererDesPlaces",
    "_ecrirePush", "fbEnablePush", "fbDisablePush", "sans-appareil",
    "ton seul appareil enregistr"
  ];
  const perdus = attendus.filter((a) => !publie.includes(a));
  ok("l'allegement n'a emporte aucun morceau de la chaine des notifications",
     !perdus.length, perdus.join(", "));
  /* ET LES PHRASES INTERDITES NE SONT PAS DANS LE FICHIER PUBLIE NON PLUS.
     C'est ici que la question se pose vraiment : les autres controles la
     posent au fichier du disque. */
  const interdites = [
    "etat=\"notification envoy", "Tout est bon c", "tu dois recevoir la notif",
    "autre appareil l'a re", "la notification devrait arriver",
    "de tes 1 appareil", "0 de tes 0", "pas dans l'app"
  ];
  /* LES ACCENTS SONT ECRITS EN ECHAPPEMENTS DANS index.html (« envoyXXe »,
     ou XX est une sequence barre-u-zero-zero), et l'allegement ne les decode
     pas. Chercher la phrase accentuee telle qu'on la LIT a l'ecran ne
     trouverait donc rien dans le fichier publie : un controle d'absence qui ne
     peut pas echouer. On cherche les deux formes. */
  const echappe = (t) => t.replace(/[^\x00-\x7F]/g,
    (c) => "\\u" + c.charCodeAt(0).toString(16).toUpperCase().padStart(4, "0"));
  const presentes = interdites.filter((p) =>
    publie.includes(p) || publie.includes(echappe(p)));
  ok("aucune phrase interdite dans le fichier PUBLIE", !presentes.length, presentes.join(" | "));
  /* ET CETTE RECHERCHE SAIT-ELLE ECHOUER ? Si index.html cessait d'echapper
     ses accents, ou s'il les echappait autrement, la recherche ci-dessus
     deviendrait aveugle sans bruit. On verifie donc qu'au moins une des deux
     formes existe vraiment dans le fichier. */
  ok("la recherche de phrases porte bien sur la forme ecrite dans le fichier",
     publie.includes(echappe("é")) || publie.includes("é"),
     "ni forme echappee ni accent trouve : la recherche de phrases ne mesure rien");
}

/* ── 4. ET LE SITE PUBLIE S'OUVRE, SANS UNE ERREUR ───────────────────────── */
const M = { ".html": "text/html", ".css": "text/css", ".js": "text/javascript",
  ".json": "application/json", ".svg": "image/svg+xml", ".png": "image/png",
  ".webmanifest": "application/manifest+json" };
const srv = createServer(async (q, s) => {
  let u = decodeURIComponent(q.url.split("?")[0]);
  if (u === "/") u = "/index.html";
  try {
    const b = await readFile(join(SITE, u));
    s.writeHead(200, { "content-type": M[extname(u)] || "application/octet-stream" });
    s.end(b);
  } catch { s.writeHead(404); s.end(""); }
});
await new Promise((r) => srv.listen(0, r));
const port = srv.address().port;

const nav = await ouvrirNavigateur();
const ctx = await nav.newContext({ viewport: { width: 390, height: 844 }, locale: "fr-BE" });
/* ══ ON NE PARLE PAS A FIREBASE DEPUIS UN CONTROLE ═════════════════════════
   index.html cree un compte anonyme pour chaque visiteur (signInAnonymously).
   Un controle qui charge la page dans un navigateur cree donc un compte REEL
   dans le projet de production, a chaque execution — et celui-ci tourne a
   chaque deploiement. On coupe donc tout ce qui sort vers Google. Ce controle
   n'a besoin de rien de distant : le catalogue est dans le fichier, et ce
   qu'on mesure est que le fichier allege se charge et s'execute. */
const BLOQUES = [], PASSES = [];
await ctx.route("**/*", (route) => {
  const u = route.request().url();
  /* Le site lui-meme : toujours. */
  if (/^https?:\/\/(127\.0\.0\.1|localhost)(:|\/)/.test(u)) return route.continue();
  /* Le CODE du SDK Firebase vient de gstatic : sans lui, fbEnablePush et les
     six autres fonctions ne sont jamais definies, et ce controle ne mesurerait
     plus rien. C'est du code statique, il ne cree aucun compte. */
  if (/^https:\/\/www\.gstatic\.com\//.test(u)) { PASSES.push(u); return route.continue(); }
  /* Tout le reste — et surtout les points d'entree de Firebase : creation de
     compte (identitytoolkit), Firestore, installations. */
  BLOQUES.push(u);
  return route.abort();
});
const pg = await ctx.newPage();
const erreurs = [];
pg.on("pageerror", (e) => erreurs.push(String(e.message).slice(0, 160)));
await pg.addInitScript(() => { try { ["magoOnboard","magoob","magotuto","magoCoach"].forEach(function(k){localStorage.setItem(k,"1");}); } catch (e) {} });
await pg.goto(`http://127.0.0.1:${port}/index.html`);
/* On attend que le catalogue soit en place : c'est la preuve que le gros
   module s'est execute jusqu'au bout, pas seulement qu'il s'analyse. */
let charge = true;
try {
  await pg.waitForFunction(() => window.DRINKS && window.DRINKS.length > 100
    && typeof window.fbEnablePush === "function", { timeout: 45000 });
} catch (e) { charge = false; }
ok("le site PUBLIE se charge : catalogue en place et fbEnablePush definie",
   charge, charge ? "" : "le module allege ne s'execute pas jusqu'au bout");

const dedans = await pg.evaluate(() => ({
  drinks: (window.DRINKS || []).length,
  fonctions: ["fbEnablePush", "fbDisablePush", "magoRejouerExtinction", "magoIdAppareil",
    "runNotifDiagnostic", "settingsTestPush", "togglePush"].filter((n) => typeof window[n] === "function"),
  panneau: !!document.getElementById("push-row")
}));
ok("le catalogue du fichier publie est complet", dedans.drinks > 100, dedans.drinks + " boissons");
ok("les sept fonctions de la chaine des notifications existent dans le fichier publie",
   dedans.fonctions.length === 7, dedans.fonctions.join(", "));
ok("le panneau des notifications est dans le DOM publie", dedans.panneau, "");
ok("aucune erreur JavaScript dans le site publie", erreurs.length === 0, erreurs.join(" | "));
/* ET LA PREUVE QUE LA COUPURE A BIEN EU LIEU. Sans elle, ce controle creerait
   un compte anonyme REEL dans le projet de production a chaque deploiement —
   et il tourne a chaque deploiement. */
const FUITES = PASSES.filter((u) => /identitytoolkit|firestore\.googleapis|firebaseinstallations|firebasedatabase/.test(u));
ok("le filtre de reseau est bien actif", BLOQUES.length > 0,
   BLOQUES.length + " appel(s) sortant(s) coupe(s)");
ok("aucun appel n'a atteint Firebase : aucun compte anonyme n'a ete cree",
   FUITES.length === 0, FUITES.slice(0, 2).join(" | "));
ok("seul le code du SDK a pu sortir, et rien d'autre",
   PASSES.every((u) => /^https:\/\/www\.gstatic\.com\//.test(u)),
   PASSES.filter((u) => !/gstatic/.test(u)).slice(0, 2).join(" | "));

await nav.close();
await new Promise((r) => srv.close(r));
await rm(SITE, { recursive: true, force: true });

let ko = 0;
for (const [n, c, d] of v) { if (!c) ko++; console.log(`${c ? "  ok  " : "  KO  "} ${n}${d ? "   [" + d + "]" : ""}`); }
console.log(`\n${v.length - ko}/${v.length} controles passes`);
process.exit(ko ? 1 : 0);
