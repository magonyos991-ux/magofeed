/* ══ CAPTURES AVANT / APRES DE CHAQUE CHANGEMENT ═════════════════════════════
   POURQUOI CE FICHIER EXISTE. Ilias l'a demande le 11/12/2026 : voir ce qui
   change a chaque cycle, et attraper une regression graphique avant lui. Les
   essais du depot mesurent des nombres (une opacite, un compte de pins) ;
   aucun ne regardait l'ecran entier. Un bouton decale, un texte blanc sur
   fond blanc en mode sombre passaient tous les essais. Il manquait des yeux.

   CE QU'IL FAIT. Six ecrans (accueil, recherche, fiche boisson, fiche
   magasin, carte, reglages) x clair/sombre, a la taille d'un iPhone
   (390x844), reseau coupe, magasins FABRIQUES (rien n'est lu ni ecrit dans
   la vraie base). Avec « --avant <commit> », il capture aussi cette autre
   version dans un arbre a part (git worktree), puis compare pixel par pixel
   et dessine en rouge ce qui a bouge.

   POURQUOI IL N'EST PAS DANS LA PORTE. Un changement visuel peut etre voulu :
   il AVERTIT, il ne bloque pas. Ce sont le controleur independant et Ilias
   qui regardent les images. Il vit dans outils/ et pas dans outils/moteur/,
   que le moteur n'a pas le droit de modifier.

   POURQUOI LES IMAGES NE SONT PAS COMMITEES. Deux cycles par jour, 24 a 48
   images par cycle : en un mois le depot prendrait des centaines de Mo pour
   des images que personne ne relira. Le dossier est ignore par git
   (.gitignore) ; le rapport en texte dit l'essentiel.

   POURQUOI TOUT EST FIGE (heure, hasard, animations). Une capture qui change
   d'un passage a l'autre sans changement de code crie au loup a chaque
   cycle, et on cesse de la regarder. L'heure est figee un jeudi a 15h (les
   magasins sont ouverts, les horaires se lisent), le hasard est rejoue a
   l'identique, les animations sont coupees. essai-captures-ecrans.mjs
   verifie que deux passages du meme code donnent les memes pixels.

   Usage :
     node outils/captures-ecrans.mjs                     -> captures de la branche
     node outils/captures-ecrans.mjs --avant origin/main -> + celles de main, + differences
     options : --sortie=<dossier>  --ecrans=accueil,carte
   Sortie : <dossier>/apres/*.png, avant/*.png, diff/*.png, rapport.json,
   rapport.md. Code 0 : captures faites (meme s'il y a des differences) ;
   1 : un ecran n'a pas pu etre capture ; 2 : rien capture. */
import { createServer } from "node:http";
import { readFile, writeFile, mkdir, rm } from "node:fs/promises";
import { existsSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { extname, join, resolve } from "node:path";
import { RACINE } from "./racine.mjs";
import { lireLeaflet } from "./leaflet-local.mjs";
import { ouvrirNavigateur } from "./navigateur.mjs";

const args = process.argv.slice(2);
const opt = (nom) => {
  const i = args.findIndex(a => a === "--" + nom || a.startsWith("--" + nom + "="));
  if (i < 0) return null;
  return args[i].includes("=") ? args[i].split("=").slice(1).join("=") : (args[i + 1] || "");
};
const git = (a, cwd) => String(execFileSync("git", a, { cwd: cwd || RACINE, encoding: "utf8" })).trim();

let branche = "inconnue";
try { branche = git(["rev-parse", "--abbrev-ref", "HEAD"]); } catch (e) { /* hors depot git */ }
/* En tete detachee, « HEAD » ne dit rien : le commit court le remplace. */
if (branche === "HEAD") { try { branche = "commit-" + git(["rev-parse", "--short", "HEAD"]); } catch (e) { /* garde HEAD */ } }
const SORTIE = resolve(opt("sortie") || join(RACINE, "pilotage", "etat", "captures", branche.replace(/[^A-Za-z0-9._-]+/g, "-")));
const AVANT = opt("avant");
const THEMES = ["clair", "sombre"];

/* ══ LES SIX ECRANS ══════════════════════════════════════════════════════════
   Chaque ecran part d'une page neuve : un ecran ne doit pas heriter de l'etat
   du precedent (une carte restee ouverte cacherait les reglages). Les noms
   de fonctions (navTo, pick, openStoreDetail, openExploreMap) sont ceux de
   l'app ; si une version future en renomme un, l'ecran sort en « non
   capture » avec le message, il ne se fait pas passer pour capture. */
const ECRANS = [
  { nom: "accueil", jouer: async () => { navTo("home"); } },
  { nom: "recherche", jouer: async () => {
    navTo("search");
    const q = document.getElementById("q");
    if (q) { q.value = "cola"; q.dispatchEvent(new Event("input", { bubbles: true })); }
  } },
  /* pick() ouvre d'abord la CARTE de la boisson ; la fiche elle-meme
     (#s-results) s'ouvre par le titre de cette carte. Sans ce second geste,
     « fiche-boisson » capturait la carte d'exploration, et un changement de
     la fiche passait a 0 % (vu au controle de T-024, 25/12). */
  { nom: "fiche-boisson", jouer: async () => {
    /* Les tuiles sont coupees ici : au 12e echec, l'app dit une seule fois
       « La carte de fond ne repond pas » — a un instant qui varie d'un
       passage a l'autre (3,8 % d'ecart sur le MEME code). Son drapeau
       « deja prevenu » est leve d'avance : la bulle dit vrai, mais elle parle
       de l'outil, pas du changement qu'on compare. */
    window._fondPrevenu = true;
    pick(window.__essaiBoisson);
    await new Promise(r => setTimeout(r, 400));
    const h = document.getElementById("explore-map-host"), t = document.getElementById("explore-titlebtn");
    if (h && getComputedStyle(h).display !== "none" && t) t.click();
  } },
  { nom: "fiche-magasin", jouer: async () => { openStoreDetail("e1"); } },
  { nom: "carte", jouer: async () => { openExploreMap({}); } },
  { nom: "reglages", jouer: async () => { navTo("settings"); } }
];
const voulus = (opt("ecrans") || "").split(",").filter(Boolean);
const ecrans = voulus.length ? ECRANS.filter(e => voulus.includes(e.nom)) : ECRANS;

const TYPES = { ".html": "text/html", ".css": "text/css", ".js": "text/javascript", ".json": "application/json", ".svg": "image/svg+xml", ".png": "image/png", ".webp": "image/webp", ".jpg": "image/jpeg", ".woff2": "font/woff2" };
/* Leaflet : copie locale (le conteneur du moteur n'atteint pas cdnjs). On
   ne peut pas la servir a l'adresse cdnjs que l'app demande : l'app pose une
   empreinte d'integrite (SRI) sur le fichier minifie de cdnjs, et la copie
   npm n'a pas les memes octets — le navigateur la refuserait, a raison. On
   l'injecte donc avant d'ouvrir l'ecran, comme essai-carte-piles : le
   chargeur de l'app voit Leaflet deja la et construit la vraie carte. */
const CDN = [
  ["/__leaflet/l.js", "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.js", "text/javascript"],
  ["/__leaflet/l.css", "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.css", "text/css"],
  ["/__leaflet/c.js", "https://cdnjs.cloudflare.com/ajax/libs/leaflet.markercluster/1.5.3/leaflet.markercluster.js", "text/javascript"]
];
let leaflet = {};
try { leaflet = await lireLeaflet(CDN); }
catch (e) { console.warn("  attention : Leaflet introuvable, la carte sera vide (" + String(e && e.message).slice(0, 120) + ")"); }

/* La police de Magofeed (Space Grotesk) vient de Google Fonts, coupe ici.
   Si @fontsource/space-grotesk est installe, on la sert : sinon les captures
   montreraient une police de repli et le controleur jugerait un autre
   dessin que celui d'Ilias. Sans elle, on le dit dans le rapport. */
const FONTE = join(RACINE, "node_modules", "@fontsource", "space-grotesk", "files");
const fonteLocale = existsSync(FONTE);
function cssFonte() {
  return [400, 500, 600, 700].map(p => "@font-face{font-family:'Space Grotesk';font-style:normal;font-weight:" + p
    + ";font-display:block;src:url(/__fonte/space-grotesk-latin-" + p + "-normal.woff2) format('woff2')}").join("\n");
}

function servir(racine) {
  const srv = createServer(async (q, s) => {
    let u = decodeURIComponent(q.url.split("?")[0]); if (u === "/") u = "/index.html";
    try {
      const l = CDN.find(c => c[0] === u);
      if (l && leaflet[u]) { s.writeHead(200, { "content-type": l[2] }); return s.end(leaflet[u]); }
      if (u.startsWith("/__fonte/")) {
        const b = await readFile(join(FONTE, u.slice(9).replace(/[^a-z0-9.-]/g, "")));
        s.writeHead(200, { "content-type": "font/woff2" }); return s.end(b);
      }
      const b = await readFile(join(racine, u));
      s.writeHead(200, { "content-type": TYPES[extname(u)] || "application/octet-stream" }); s.end(b);
    } catch (e) { s.writeHead(404); s.end(""); }
  });
  return new Promise(r => srv.listen(0, "127.0.0.1", () => r(srv)));
}

/* ══ LA BASE FABRIQUEE ═══════════════════════════════════════════════════════
   Douze magasins autour de la place Saint-Gery (Bruxelles), dont trois
   confirment la boisson de la fiche et un est certifie. Toujours les memes :
   la comparaison avant/apres ne doit voir que le code. */
function preparerPage() {
  try {
    ["magoOnboard", "magoob", "magotuto"].forEach(k => localStorage.setItem(k, "1"));
    /* Les bulles « Commence ici » de la premiere visite masqueraient la
       moitie de l'ecran : magoCoach dit qu'elles ont toutes ete vues. */
    const vues = {}; ["home", "search", "scan", "results", "discover", "profile", "settings", "storedetail", "map", "explore", "rewards", "amis", "messages"].forEach(k => { vues[k] = 1; });
    localStorage.setItem("magoCoach", JSON.stringify(vues));
  } catch (e) { /* stockage refuse */ }
  let x = 20261211;
  Math.random = function () { x = (x * 1103515245 + 12345) % 2147483648; return x / 2147483648; };
}
function poserBase() {
  window.userLat = 50.8478; window.userLng = 4.3486;
  try {
    const vues = JSON.parse(localStorage.getItem("magoCoach") || "{}");
    if (window.COACH_TIPS) Object.keys(COACH_TIPS).forEach(k => { vues[k] = 1; });
    localStorage.setItem("magoCoach", JSON.stringify(vues));
    if (window.hideCoach) hideCoach();
  } catch (e) { /* version sans bulles */ }
  const d = DRINKS.find(b => /cola/i.test(b.name) && b.brand) || DRINKS[0];
  window.__essaiBoisson = d;
  const noms = [["Delhaize Saint-Gery", "Delhaize", "supermarche"], ["Night Shop Bourse", "", "nightshop"], ["Carrefour Express Anspach", "Carrefour Express", "superette"],
    ["Alimentation Dansaert", "", "superette"], ["Proxy Sainte-Catherine", "Proxy", "superette"], ["Epicerie Marche aux Poulets", "", "epicerie"],
    ["Lidl Rue Neuve", "Lidl", "supermarche"], ["Okay Fossé-aux-Loups", "Okay", "superette"], ["Night Shop Lemonnier", "", "nightshop"],
    ["Spar Midi", "Spar", "superette"], ["Bio Planet Flandre", "Bio Planet", "bio"], ["Epicerie du Sablon", "", "epicerie"]];
  const S = noms.map((n, i) => ({
    id: "e" + i, fbId: "e" + i, name: n[0], brand: n[1], type: n[2],
    address: (10 + i) + " rue de l'Essai, 1000 Bruxelles",
    lat: 50.8478 + Math.cos(i * 0.9) * 0.004 * (1 + i % 3), lng: 4.3486 + Math.sin(i * 0.9) * 0.006 * (1 + i % 3),
    drinks: i < 6 ? [d.id] : [], confirmations: i < 3 ? { [d.id]: 2 + i } : {},
    hours: "Mo-Su 08:00-22:00", dist: 0
  }));
  window.STORES.length = 0; S.forEach(s => window.STORES.push(s));
  window.fbQueryZone = function () { return Promise.resolve(S.slice()); };
  const certif = window.storeCertifie;
  window.storeCertifie = function (s) { return !!s && s.id === "e1" ? true : (certif ? certif(s) : false); };
}

async function capturerVersion(racine, dossier, etiquette) {
  await mkdir(dossier, { recursive: true });
  const srv = await servir(racine);
  const port = srv.address().port;
  const nav = await ouvrirNavigateur({});
  const resultats = [];
  try {
    for (const theme of THEMES) {
      const ctx = await nav.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, serviceWorkers: "block",
        geolocation: { latitude: 50.8478, longitude: 4.3486 }, permissions: ["geolocation"], locale: "fr-BE", timezoneId: "Europe/Brussels",
        colorScheme: theme === "sombre" ? "dark" : "light" });
      /* Jeudi 10/12/2026 a 15h : magasins ouverts, et la meme heure a chaque passage. */
      try { await ctx.clock.setFixedTime(new Date("2026-12-10T15:00:00+01:00")); } catch (e) { /* Playwright ancien : heure reelle */ }
      await ctx.addInitScript(preparerPage);
      /* Seul notre serveur repond : aucune ecriture possible dans la vraie base. */
      await ctx.route("**/*", r => {
        const url = r.request().url();
        if (url.startsWith(`http://127.0.0.1:${port}/`)) return r.continue();
        if (fonteLocale && url.startsWith("https://fonts.googleapis.com/")) return r.fulfill({ status: 200, contentType: "text/css", body: cssFonte() });
        return r.abort();
      });
      for (const ecran of ecrans) {
        const nom = ecran.nom + "-" + theme;
        const pg = await ctx.newPage();
        const erreurs = [];
        pg.on("pageerror", e => erreurs.push(String(e.message).slice(0, 160)));
        try {
          await pg.goto(`http://127.0.0.1:${port}/index.html`, { waitUntil: "load", timeout: 60000 });
          await pg.waitForFunction(() => window.DRINKS && DRINKS.length > 100 && window.STORES, null, { timeout: 60000 });
          if (leaflet["/__leaflet/l.js"]) {
            await pg.addScriptTag({ url: "/__leaflet/l.js" });
            await pg.addStyleTag({ url: "/__leaflet/l.css" });
            await pg.addScriptTag({ url: "/__leaflet/c.js" });
          }
          await pg.evaluate(poserBase);
          await pg.evaluate(t => { try { setMode(t === "sombre" ? "dark" : "light"); } catch (e) { /* version sans setMode */ } }, theme);
          /* La police d'abord : un ecran mesure pendant que Space Grotesk
             arrive n'a pas la meme hauteur que le meme ecran mesure apres. */
          await pg.evaluate(() => document.fonts && document.fonts.ready);
          await pg.evaluate(ecran.jouer);
          await pg.waitForTimeout(ecran.nom === "carte" ? 2500 : 1500);
          /* ATTENDRE QUE L'ECRAN SE TAISE, PAS UN DELAI FIXE. Le controleur
             independant a vu la carte sombre differer de 0,28 % entre deux
             passages du meme code : sous charge, les pins n'avaient pas fini
             de se poser au bout de 3,5 s. On relit la page (taille du DOM,
             position de chaque pin) toutes les 300 ms jusqu'a trois lectures
             identiques de suite, 8 s au plus. */
          await pg.evaluate(async () => {
            const dors = ms => new Promise(r => setTimeout(r, ms));
            const lire = () => document.body.innerHTML.length + "|" + [...document.querySelectorAll(".leaflet-marker-icon,.leaflet-marker-pane > *")]
              .map(e => { const r = e.getBoundingClientRect(); return Math.round(r.left) + "," + Math.round(r.top) + "," + getComputedStyle(e).opacity; }).join(";");
            let avant = lire(), memes = 0;
            for (let i = 0; i < 27 && memes < 2; i++) { await dors(300); const l = lire(); memes = l === avant ? memes + 1 : 0; avant = l; }
          });
          /* LE ROND « i » DE LA CARTE. Il est place sous l'en-tete grace a
             --exhead, que l'app mesure UNE fois, deux images apres
             l'ouverture. Si les puces de filtre arrivent apres cette mesure,
             l'en-tete grandit et le rond reste trop haut : le controleur
             independant l'a vu sauter d'environ 30 px d'un passage a l'autre
             du meme code. C'est un defaut de l'app (note dans BACKLOG, T-020) ;
             ici on refait la mesure de l'app une fois l'ecran stable, pour
             photographier l'etat que l'app vise, et on note dans le rapport
             quand elle etait fausse.
             18/12/2026 : l'app suit maintenant l'en-tete (T-020, ResizeObserver)
             et l'en-tete porte enfin l'id « explore-head » — avant, ce
             querySelector ne trouvait rien et la correction ne jouait jamais.
             Elle reste comme filet : exhead_corrige doit rester vide. */
          const exhead = await pg.evaluate(() => {
            const hd = document.querySelector("#explore-head");
            const host = hd && hd.parentElement;
            if (!host || !hd.offsetHeight) return null;
            const avant = host.style.getPropertyValue("--exhead"), juste = (hd.offsetHeight + 8) + "px";
            host.style.setProperty("--exhead", juste);
            return avant === juste ? null : { avant, juste };
          });
          if (exhead) await pg.waitForTimeout(300);
          /* Tuiles de fond coupees : un fond fixe, sinon la carte est un trou
             qui varie selon ce qui a eu le temps de charger. */
          /* MAGO_CAPTURES_STYLE : sert a l'essai, qui prouve qu'un vrai
             changement visuel se voit dans la difference. « apres » seulement. */
          if (process.env.MAGO_CAPTURES_STYLE && etiquette === "apres") await pg.addStyleTag({ content: process.env.MAGO_CAPTURES_STYLE });
          if (ecran.nom === "carte") await pg.addStyleTag({ content: "#explore-map{background:#e4e2de!important}body.dark #explore-map{background:#2b2b2b!important}" });
          await pg.screenshot({ path: join(dossier, nom + ".png"), animations: "disabled", caret: "hide" });
          resultats.push({ ecran: nom, capture: true, erreurs, exhead_corrige: exhead || undefined });
        } catch (e) {
          resultats.push({ ecran: nom, capture: false, erreurs, raison: String(e && e.message).split("\n")[0].slice(0, 200) });
        }
        await pg.close();
      }
      await ctx.close();
    }
  } finally { await nav.close(); srv.close(); }
  for (const r of resultats) console.log("   " + etiquette.padEnd(6) + (r.capture ? "ok   " : "NON  ") + r.ecran.padEnd(22) + (r.raison || (r.erreurs.length ? r.erreurs.length + " erreur(s) JS" : "")));
  return resultats;
}

/* ══ LA DIFFERENCE, PIXEL PAR PIXEL ══════════════════════════════════════════
   Faite dans le navigateur (canvas) : aucune bibliotheque d'image a
   installer. Un pixel compte comme change si une composante bouge de plus de
   24/255 — en dessous, c'est le lissage des polices, pas un changement. */
async function comparer(dossierAvant, dossierApres, dossierDiff, noms) {
  await mkdir(dossierDiff, { recursive: true });
  const nav = await ouvrirNavigateur({});
  const pg = await nav.newPage();
  const sorties = [];
  try {
    for (const nom of noms) {
      const a = join(dossierAvant, nom + ".png"), b = join(dossierApres, nom + ".png");
      if (!existsSync(a) || !existsSync(b)) { sorties.push({ ecran: nom, compare: false }); continue; }
      const r = await pg.evaluate(async ([ua, ub]) => {
        const charger = src => new Promise((ok, ko) => { const i = new Image(); i.onload = () => ok(i); i.onerror = ko; i.src = src; });
        const [ia, ib] = await Promise.all([charger(ua), charger(ub)]);
        const w = Math.max(ia.width, ib.width), h = Math.max(ia.height, ib.height);
        const lire = im => { const c = document.createElement("canvas"); c.width = w; c.height = h; const x = c.getContext("2d"); x.drawImage(im, 0, 0); return x.getImageData(0, 0, w, h).data; };
        const da = lire(ia), db = lire(ib);
        const c = document.createElement("canvas"); c.width = w; c.height = h; const x = c.getContext("2d");
        const out = x.createImageData(w, h); let n = 0;
        for (let i = 0; i < da.length; i += 4) {
          const diff = Math.abs(da[i] - db[i]) > 24 || Math.abs(da[i + 1] - db[i + 1]) > 24 || Math.abs(da[i + 2] - db[i + 2]) > 24;
          if (diff) { n++; out.data[i] = 230; out.data[i + 1] = 30; out.data[i + 2] = 30; out.data[i + 3] = 255; }
          else { const g = (db[i] + db[i + 1] + db[i + 2]) / 3; out.data[i] = out.data[i + 1] = out.data[i + 2] = 255 - (255 - g) * 0.3; out.data[i + 3] = 255; }
        }
        x.putImageData(out, 0, 0);
        return { pixels: n, total: w * h, image: c.toDataURL("image/png") };
      }, ["data:image/png;base64," + (await readFile(a)).toString("base64"), "data:image/png;base64," + (await readFile(b)).toString("base64")]);
      const pourcent = Math.round(r.pixels / r.total * 10000) / 100;
      if (r.pixels) await writeFile(join(dossierDiff, nom + ".png"), Buffer.from(r.image.split(",")[1], "base64"));
      sorties.push({ ecran: nom, compare: true, pixels: r.pixels, pourcent });
    }
  } finally { await nav.close(); }
  return sorties;
}

/* ══ ARBRE A PART POUR L'AUTRE VERSION ═══════════════════════════════════════
   Meme methode que la porte : git worktree, node_modules partage par un lien. */
async function arbreDe(ref) {
  const sha = git(["rev-parse", "--verify", ref + "^{commit}"]);
  const arbre = "/tmp/captures-avant-" + process.pid;
  git(["worktree", "add", "--detach", arbre, sha]);
  try { execFileSync("ln", ["-s", join(RACINE, "node_modules"), join(arbre, "node_modules")]); } catch (e) { /* deja la */ }
  return { arbre, sha };
}

/* LE DOSSIER DE SORTIE EST VIDE AVANT CHAQUE PASSAGE : on refuse donc tout
   dossier qui contiendrait autre chose que des captures. « --sortie=. »
   effacerait le depot ; « --sortie --avant » prendrait le drapeau pour un
   dossier (vu par le controleur independant de T-003). */
{
  const { homedir } = await import("node:os");
  const brut = opt("sortie");
  const { readdirSync } = await import("node:fs");
  const interdit = [RACINE, homedir(), "/", "/tmp"].some(d => d === SORTIE || d.startsWith(SORTIE + "/"));
  /* Un dossier existant n'est vide que s'il est deja un dossier de captures
     (il porte rapport.json) ou s'il est vide : « --sortie=outils » ne doit
     pas effacer outils/. */
  let contenu = [];
  try { contenu = readdirSync(SORTIE); } catch (e) { contenu = []; }
  const etranger = contenu.length > 0 && !contenu.includes("rapport.json");
  if (brut !== null && (brut === "" || brut.startsWith("-"))) {
    console.error("  ARRET : --sortie sans valeur (« " + brut + " ») : donne un dossier, --sortie=<dossier>.");
    process.exit(2);
  }
  if (interdit || etranger) {
    console.error("  ARRET : dossier de sortie refuse (" + SORTIE + ") : " + (interdit ? "il contient le depot ou le dossier personnel" : "il contient autre chose que des captures") + ", et il serait vide avant capture.");
    process.exit(2);
  }
}
await rm(SORTIE, { recursive: true, force: true });
await mkdir(SORTIE, { recursive: true });
console.log("\n  CAPTURES D'ECRAN — " + branche + (AVANT ? " contre " + AVANT : "") + "\n");
if (!fonteLocale) console.log("   attention : police Space Grotesk absente (npm install --no-save @fontsource/space-grotesk) — captures en police de repli\n");

let apres = [];
try { apres = await capturerVersion(RACINE, join(SORTIE, "apres"), "apres"); }
catch (e) { console.error("  ARRET : " + String(e && e.message).slice(0, 200) + " — RIEN capture"); process.exit(2); }

let avant = null, diffs = null, shaAvant = null;
if (AVANT) {
  let a = null;
  try {
    a = await arbreDe(AVANT); shaAvant = a.sha;
    avant = await capturerVersion(a.arbre, join(SORTIE, "avant"), "avant");
  } catch (e) { console.error("  la version « avant » n'a pas pu etre capturee : " + String(e && e.message).split("\n")[0].slice(0, 200)); }
  finally {
    if (a) { try { git(["worktree", "remove", "--force", a.arbre]); } catch (e) { await rm(a.arbre, { recursive: true, force: true }); } }
  }
  if (avant) diffs = await comparer(join(SORTIE, "avant"), join(SORTIE, "apres"), join(SORTIE, "diff"), apres.map(r => r.ecran));
}

/* Deux passages du meme code : le bruit residuel est le lissage du texte
   (mesures du 12/12 dans essai-captures-ecrans). En dessous de 0,2 %, on dit
   « pareil » ; l'image rouge reste ecrite pour qui veut verifier. */
const BRUIT = 0.2;
const rapport = {
  date: new Date().toISOString(), branche, commit: (() => { try { return git(["rev-parse", "HEAD"]); } catch (e) { return null; } })(),
  avant: AVANT ? { ref: AVANT, commit: shaAvant } : null, police: fonteLocale ? "Space Grotesk (locale)" : "repli",
  seuil_bruit_pourcent: BRUIT, apres, avantCaptures: avant, differences: diffs,
  changes: diffs ? diffs.filter(d => d.compare && d.pourcent > BRUIT).map(d => d.ecran) : null
};
await writeFile(join(SORTIE, "rapport.json"), JSON.stringify(rapport, null, 1));
const lignes = ["# Captures — " + branche, "", "Commit " + (rapport.commit || "?").slice(0, 7) + (AVANT ? " contre " + AVANT + " (" + String(shaAvant || "?").slice(0, 7) + ")" : "") + ". 390x844, reseau coupe, magasins fabriques. Police : " + rapport.police + ".", ""];
lignes.push("| Ecran | Capture | Erreurs JS | Pixels changes |", "|---|---|---|---|");
for (const r of apres) {
  const d = diffs && diffs.find(x => x.ecran === r.ecran);
  lignes.push("| " + r.ecran + " | " + (r.capture ? "oui" : "NON : " + r.raison) + " | " + r.erreurs.length + " | " + (d ? (d.compare ? d.pourcent + " %" + (d.pourcent > BRUIT ? " **CHANGE**" : "") : "non compare") : "—") + " |");
}
await writeFile(join(SORTIE, "rapport.md"), lignes.join("\n") + "\n");

console.log("");
if (diffs) for (const d of diffs) console.log("   " + (d.compare ? (d.pourcent > BRUIT ? "CHANGE " : "pareil ") : "?      ") + d.ecran.padEnd(22) + (d.compare ? d.pourcent + " % des pixels" : "non compare"));
const rates = apres.filter(r => !r.capture).length;
console.log("\n  " + (apres.length - rates) + "/" + apres.length + " ecrans captures -> " + SORTIE);
if (rates === apres.length) process.exit(2);
process.exit(rates ? 1 : 0);
