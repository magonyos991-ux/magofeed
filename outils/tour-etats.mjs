/* ══ TOUR DU PROPRIETAIRE : LES ECRANS VIDES, D'ATTENTE ET D'ERREUR (T-018) ══
   POURQUOI CE FICHIER EXISTE. Ilias l'a demande des le debut (§9 de sa
   demande initiale) : regarder les ecrans que personne ne regarde. Les
   captures de T-003 montrent l'app QUAND TOUT VA BIEN : douze magasins, une
   position, du reseau. Or une vraie personne voit d'abord l'app quand rien
   ne va : premiere ouverture dans le metro, position refusee, quartier sans
   magasin connu, recherche qui ne trouve rien. Aucun outil du depot ne
   photographiait ces etats-la, et un defaut qui n'existe que la (un texte
   reste en francais, une attente qui ne finit jamais, « undefined » a
   l'ecran) n'etait attrape par personne avant Ilias.

   CE QU'IL FAIT. Il joue une liste d'etats (DEMARRAGE, ACCUEIL, RECHERCHE,
   FICHES, CARTE, PROFIL, MESSAGES, AMIS) a la taille d'un iPhone (390x844),
   en francais clair, francais sombre et anglais clair, reseau coupe, base
   FABRIQUEE (rien n'est lu ni ecrit dans la vraie base). Pour chacun il
   prend une capture et RELEVE, sans juger a la place d'un humain :
     - les erreurs JavaScript ;
     - un ecran presque muet (moins de 20 caracteres visibles) ;
     - « undefined », « NaN », « null », « [object » visibles ;
     - en anglais, les lignes visibles qui gardent des mots francais ;
     - une attente qui dure (« On explore ta zone… », « Chargement… »)
       la ou l'etat n'est pas cense attendre.
   La liste des defauts, elle, est ecrite par une personne qui regarde les
   images (pilotage/ETATS.md) : un releve automatique dit ou regarder, il ne
   dit pas ce qui est moche.

   POURQUOI IL NE CORRIGE RIEN ET NE BLOQUE RIEN. T-018 produit des taches,
   pas du code. Il sort en 0 des que les etats sont captures, meme avec des
   releves ; en 1 si un etat n'a pas pu etre joue ; en 2 si rien.

   POURQUOI LES IMAGES NE SONT PAS COMMITEES : meme raison que
   captures-ecrans.mjs (pilotage/etat/ est ignore par git).

   Usage : node outils/tour-etats.mjs [--sortie=<dossier>] [--etats=a,b] [--attente=ms]
           [--variantes=fr-clair,fr-sombre,en-clair]
   Sortie : <dossier>/<etat>-<variante>.png, releve.json, releve.md. */
import { createServer } from "node:http";
import { readFile, writeFile, mkdir, rm } from "node:fs/promises";
import { existsSync, readdirSync } from "node:fs";
import { extname, join, resolve } from "node:path";
import { RACINE } from "./racine.mjs";
import { lireLeaflet } from "./leaflet-local.mjs";
import { ouvrirNavigateur } from "./navigateur.mjs";

const args = process.argv.slice(2);
const opt = (nom) => {
  const a = args.find(x => x.startsWith("--" + nom + "="));
  return a ? a.split("=").slice(1).join("=") : null;
};
const SORTIE = resolve(opt("sortie") || join(RACINE, "pilotage", "etat", "tour-etats"));
const RACINE_APP = resolve(process.env.MAGO_TOUR_APP || RACINE);

/* ══ LES VARIANTES ═══════════════════════════════════════════════════════════
   L'anglais en clair seulement : un texte francais reste francais en sombre,
   la troisieme passe ne dirait rien de plus et coute une minute. */
const VARIANTES = [
  { nom: "fr-clair", langue: "fr", theme: "light" },
  { nom: "fr-sombre", langue: "fr", theme: "dark" },
  { nom: "en-clair", langue: "en", theme: "light" },
  /* Une seconde langue, hors des trois passes par defaut : la regle d'Ilias
     du 13/12 (« chaque mot doit etre traduit ») vaut pour les dix langues, et
     une phrase recollee peut etre juste en anglais et fausse ailleurs.
     outils/essai-etats-traduits.mjs la demande avec --variantes. */
  { nom: "de-clair", langue: "de", theme: "light", horsDefaut: true }
].filter(v => opt("variantes") ? opt("variantes").split(",").includes(v.nom) : !v.horsDefaut);

/* ══ LES ETATS ═══════════════════════════════════════════════════════════════
   base : "pleine" (douze magasins), "vide" (la zone ne rend aucun magasin),
   "attente" (la zone ne repond jamais). position : false = permission
   refusee. demarrage : capture faite PENDANT le chargement, sans attendre
   le catalogue (delai en ms). attend : true si l'etat EST une attente (on
   ne releve pas alors « attente qui dure »). Les noms de fonctions sont
   ceux de l'app ; une fonction disparue donne « non joue » avec la raison. */
const ETATS = [
  { nom: "demarrage-1s", demarrage: 1000, attend: true, quoi: "Premiere seconde de l'ouverture, cache vide, reseau coupe" },
  { nom: "demarrage-4s", demarrage: 4000, attend: true, quoi: "Quatre secondes apres l'ouverture, cache vide, reseau coupe" },
  { nom: "accueil-attente", base: "attente", attend: true, quoi: "Accueil : la zone ne repond pas (serveur lent)", jouer: () => { navTo("home"); try { if (window.renderNearby) renderNearby(); } catch (e) { /* version sans */ } } },
  { nom: "accueil-zone-vide", base: "vide", quoi: "Accueil : aucun magasin connu autour", jouer: () => { navTo("home"); try { if (window.renderNearby) renderNearby(); } catch (e) { /* version sans */ } } },
  { nom: "accueil-sans-position", base: "pleine", position: false, quoi: "Accueil : position refusee", jouer: () => { navTo("home"); try { if (window.renderNearby) renderNearby(); } catch (e) { /* version sans */ } } },
  { nom: "recherche-vide", base: "pleine", quoi: "Recherche ouverte, rien de tape", jouer: () => { navTo("search"); } },
  { nom: "recherche-sans-resultat", base: "pleine", quoi: "Recherche d'un mot qui n'existe pas", jouer: () => {
    navTo("search");
    const q = document.getElementById("q");
    if (q) { q.value = "xqzwvkj"; q.dispatchEvent(new Event("input", { bubbles: true })); }
  } },
  { nom: "fiche-boisson-sans-magasin", base: "pleine", quoi: "Fiche d'une boisson qu'aucun magasin n'a", jouer: () => { pick(window.__boissonSeule); } },
  { nom: "fiche-boisson-zone-vide", base: "vide", quoi: "Fiche boisson quand la zone n'a aucun magasin", jouer: () => { pick(window.__essaiBoisson); } },
  { nom: "fiche-magasin-vide", base: "pleine", quoi: "Fiche d'un magasin sans aucune boisson connue", jouer: () => { openStoreDetail("e8"); } },
  { nom: "carte-zone-vide", base: "vide", carte: true, quoi: "Carte des magasins, zone vide", jouer: () => { openExploreMap({}); } },
  { nom: "carte-sans-position", base: "pleine", position: false, carte: true, quoi: "Carte des magasins, position refusee", jouer: () => { openExploreMap({}); } },
  { nom: "profil-invite", base: "pleine", quoi: "Profil sans compte (aucune favorite, aucun point)", jouer: () => { navTo("profile"); } },
  { nom: "messages-vides", base: "pleine", quoi: "Messages sans aucune conversation", jouer: () => { openMessages(); } },
  { nom: "amis-vides", base: "pleine", quoi: "Amis : aucun ami", jouer: () => { openAmis(); } },
  { nom: "activite-vide", base: "pleine", quoi: "Activite : rien encore", jouer: () => { openActivity(); } },
  { nom: "recompenses", base: "pleine", quoi: "Recompenses sans compte", jouer: () => { navTo("rewards"); } }
].filter(e => !opt("etats") || opt("etats").split(",").includes(e.nom));

const TYPES = { ".html": "text/html", ".css": "text/css", ".js": "text/javascript", ".json": "application/json", ".svg": "image/svg+xml", ".png": "image/png", ".webp": "image/webp", ".jpg": "image/jpeg", ".woff2": "font/woff2" };
/* Leaflet et la police : copies locales, comme captures-ecrans.mjs (le
   conteneur du moteur n'atteint ni cdnjs ni Google Fonts). */
const CDN = [
  ["/__leaflet/l.js", "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.js", "text/javascript"],
  ["/__leaflet/l.css", "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.css", "text/css"],
  ["/__leaflet/c.js", "https://cdnjs.cloudflare.com/ajax/libs/leaflet.markercluster/1.5.3/leaflet.markercluster.js", "text/javascript"]
];
let leaflet = {};
try { leaflet = await lireLeaflet(CDN); }
catch (e) { console.warn("  attention : Leaflet introuvable, les cartes seront vides (" + String(e && e.message).slice(0, 120) + ")"); }
const FONTE = join(RACINE, "node_modules", "@fontsource", "space-grotesk", "files");
const fonteLocale = existsSync(FONTE);
const cssFonte = () => [400, 500, 600, 700].map(p => "@font-face{font-family:'Space Grotesk';font-style:normal;font-weight:" + p
  + ";font-display:block;src:url(/__fonte/space-grotesk-latin-" + p + "-normal.woff2) format('woff2')}").join("\n");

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

function preparerPage(langue) {
  try {
    ["magoOnboard", "magoob", "magotuto"].forEach(k => localStorage.setItem(k, "1"));
    const vues = {}; ["home", "search", "scan", "results", "discover", "profile", "settings", "storedetail", "map", "explore", "rewards", "amis", "messages"].forEach(k => { vues[k] = 1; });
    localStorage.setItem("magoCoach", JSON.stringify(vues));
    if (langue && langue !== "fr") localStorage.setItem("magolang", langue);
  } catch (e) { /* stockage refuse */ }
  let x = 20261223;
  Math.random = function () { x = (x * 1103515245 + 12345) % 2147483648; return x / 2147483648; };
}

/* La base fabriquee : la meme que captures-ecrans.mjs (douze magasins autour
   de Saint-Gery). « vide » et « attente » remplacent la reponse de la zone. */
function poserBase(o) {
  if (o.position !== false) { window.userLat = 50.8478; window.userLng = 4.3486; }
  else { window.userLat = null; window.userLng = null; }
  try {
    const vues = JSON.parse(localStorage.getItem("magoCoach") || "{}");
    if (window.COACH_TIPS) Object.keys(COACH_TIPS).forEach(k => { vues[k] = 1; });
    localStorage.setItem("magoCoach", JSON.stringify(vues));
    if (window.hideCoach) hideCoach();
  } catch (e) { /* version sans bulles */ }
  const d = DRINKS.find(b => /cola/i.test(b.name) && b.brand) || DRINKS[0];
  window.__essaiBoisson = d;
  window.__boissonSeule = DRINKS.find(b => b.id !== d.id && b.brand && /tea|the/i.test(b.name)) || DRINKS[5];
  const noms = [["Delhaize Saint-Gery", "Delhaize", "supermarche"], ["Night Shop Bourse", "", "nightshop"], ["Carrefour Express Anspach", "Carrefour Express", "superette"],
    ["Alimentation Dansaert", "", "superette"], ["Proxy Sainte-Catherine", "Proxy", "superette"], ["Epicerie Marche aux Poulets", "", "epicerie"],
    ["Lidl Rue Neuve", "Lidl", "supermarche"], ["Okay Fossé-aux-Loups", "Okay", "superette"], ["Night Shop Lemonnier", "", "nightshop"],
    ["Spar Midi", "Spar", "superette"], ["Bio Planet Flandre", "Bio Planet", "bio"], ["Epicerie du Sablon", "", "epicerie"]];
  const S = o.base === "pleine" ? noms.map((n, i) => ({
    id: "e" + i, fbId: "e" + i, name: n[0], brand: n[1], type: n[2],
    address: (10 + i) + " rue de l'Essai, 1000 Bruxelles",
    lat: 50.8478 + Math.cos(i * 0.9) * 0.004 * (1 + i % 3), lng: 4.3486 + Math.sin(i * 0.9) * 0.006 * (1 + i % 3),
    drinks: i < 6 ? [d.id] : [], confirmations: i < 3 ? { [d.id]: 2 + i } : {},
    hours: "Mo-Su 08:00-22:00", dist: 0
  })) : [];
  window.STORES.length = 0; S.forEach(s => window.STORES.push(s));
  window.fbQueryZone = o.base === "attente" ? function () { return new Promise(function () { /* ne repond jamais */ }); }
    : function () { return Promise.resolve(S.slice()); };
}

/* ══ LE RELEVE ═══════════════════════════════════════════════════════════════
   Ne lit que ce qui est VISIBLE dans l'ecran (390x844), pas tout le DOM :
   un texte francais cache dans un ecran ferme n'est pas un defaut vu. Les
   noms fabriques (magasins, rues, boissons) sont retires avant la recherche
   de francais : « Epicerie du Sablon » n'est pas une traduction oubliee. */
function lireEcran(noms) {
  const W = innerWidth, H = innerHeight;
  const lignes = [];
  const marche = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  let n;
  while ((n = marche.nextNode())) {
    const t = n.nodeValue.replace(/\s+/g, " ").trim();
    if (!t) continue;
    const el = n.parentElement;
    if (!el || el.closest("script,style,noscript")) continue;
    const cs = getComputedStyle(el);
    if (cs.visibility === "hidden" || cs.display === "none" || Number(cs.opacity) === 0) continue;
    const r = document.createRange(); r.selectNodeContents(n);
    const b = r.getBoundingClientRect();
    if (!b.width || !b.height || b.bottom < 0 || b.top > H || b.right < 0 || b.left > W) continue;
    /* Derriere un voile ou sous un autre ecran : le point du milieu doit
       appartenir a l'element (ou a un de ses enfants). */
    const p = document.elementFromPoint(Math.min(W - 1, Math.max(0, b.left + b.width / 2)), Math.min(H - 1, Math.max(0, b.top + b.height / 2)));
    if (p && p !== el && !el.contains(p) && !p.contains(el)) continue;
    lignes.push(t);
  }
  const texte = lignes.join("\n");
  let net = texte;
  for (const nom of noms) if (nom) net = net.split(nom).join(" ");
  const FR = /\b(aucune?|rien|magasins?|boissons?|autour|toi|ton|ta|tes|ici|encore|pas de|chargement|recherche|connecte|ajoute|position|carte|zone|plus proche|pour l'instant|dans|avec|sans|une?|les|des|du|est|sois|premier)\b/gi;
  const francais = net.split("\n").map(l => ({ l, n: (l.match(FR) || []).length })).filter(x => x.n >= 2 || (x.n >= 1 && /[éèàùçê]/.test(x.l))).map(x => x.l.slice(0, 140));
  return {
    caracteres: texte.replace(/\s/g, "").length,
    texte: texte.slice(0, 4000),
    /* le meme texte, noms fabriques retires : ce que lit essai-etats-traduits */
    net: net.slice(0, 4000),
    suspects: [...new Set((texte.match(/\b(undefined|NaN|null)\b|\[object/g) || []))],
    francais: [...new Set(francais)].slice(0, 25),
    attente: /On explore ta zone|Chargement|Recherche de ta position|Exploring your area|Loading/i.test(texte)
  };
}

async function jouerEtat(nav, port, etat, v) {
  const ctx = await nav.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, serviceWorkers: "block",
    geolocation: { latitude: 50.8478, longitude: 4.3486 }, permissions: etat.position === false ? [] : ["geolocation"],
    locale: v.langue === "en" ? "en-GB" : v.langue === "de" ? "de-DE" : "fr-BE", timezoneId: "Europe/Brussels", colorScheme: v.theme });
  try { await ctx.clock.setFixedTime(new Date("2026-12-10T15:00:00+01:00")); } catch (e) { /* Playwright ancien */ }
  await ctx.addInitScript(preparerPage, v.langue);
  await ctx.route("**/*", r => {
    const url = r.request().url();
    if (url.startsWith(`http://127.0.0.1:${port}/`)) return r.continue();
    if (fonteLocale && url.startsWith("https://fonts.googleapis.com/")) return r.fulfill({ status: 200, contentType: "text/css", body: cssFonte() });
    return r.abort();
  });
  const pg = await ctx.newPage();
  const erreurs = [];
  pg.on("pageerror", e => erreurs.push(String(e.message).slice(0, 160)));
  const nom = etat.nom + "-" + v.nom;
  try {
    if (etat.demarrage) {
      await pg.goto(`http://127.0.0.1:${port}/index.html`, { waitUntil: "commit", timeout: 60000 });
      await pg.waitForTimeout(etat.demarrage);
    } else {
      await pg.goto(`http://127.0.0.1:${port}/index.html`, { waitUntil: "load", timeout: 60000 });
      await pg.waitForFunction(() => window.DRINKS && DRINKS.length > 100 && window.STORES, null, { timeout: 60000 });
      if (leaflet["/__leaflet/l.js"]) {
        await pg.addScriptTag({ url: "/__leaflet/l.js" }); await pg.addStyleTag({ url: "/__leaflet/l.css" }); await pg.addScriptTag({ url: "/__leaflet/c.js" });
      }
      await pg.evaluate(poserBase, { base: etat.base, position: etat.position });
      await pg.evaluate(async (o) => {
        try { setMode(o.theme === "dark" ? "dark" : "light"); } catch (e) { /* version sans */ }
        if (o.langue !== "fr" && window.setLang && window.curLang !== o.langue) {
          setLang(o.langue);
          for (let i = 0; i < 50 && window.curLang !== o.langue; i++) await new Promise(r => setTimeout(r, 100));
        }
      }, v);
      await pg.evaluate(() => document.fonts && document.fonts.ready);
      await pg.evaluate(etat.jouer);
      await pg.waitForTimeout(Number(opt("attente")) || (etat.carte ? 2500 : 1800));
    }
    const noms = await pg.evaluate(() => (window.STORES || []).map(s => s.name).concat((window.STORES || []).map(s => s.address), (window.DRINKS || []).slice(0, 0).map(d => d.name),
      [window.__essaiBoisson && window.__essaiBoisson.name, window.__boissonSeule && window.__boissonSeule.name, window.__essaiBoisson && window.__essaiBoisson.brand, window.__boissonSeule && window.__boissonSeule.brand]).filter(Boolean)).catch(() => []);
    const lu = await pg.evaluate(lireEcran, noms);
    if (etat.carte) await pg.addStyleTag({ content: "#explore-map{background:#e4e2de!important}body.dark #explore-map{background:#2b2b2b!important}" }).catch(() => {});
    await pg.screenshot({ path: join(SORTIE, nom + ".png"), animations: "disabled", caret: "hide" });
    const releves = [];
    if (erreurs.length) releves.push(erreurs.length + " erreur(s) JS : " + erreurs[0]);
    if (lu.caracteres < 20) releves.push("ecran presque muet (" + lu.caracteres + " caracteres visibles)");
    if (lu.suspects.length) releves.push("visible : " + lu.suspects.join(", "));
    if (v.langue !== "fr" && lu.francais.length) releves.push(lu.francais.length + " ligne(s) en francais : « " + lu.francais.slice(0, 3).join(" » « ") + " »");
    if (!etat.attend && lu.attente) releves.push("une attente reste affichee alors que la reponse est arrivee");
    return { etat: etat.nom, variante: v.nom, quoi: etat.quoi, joue: true, releves, francais: lu.francais, texte: lu.texte, net: lu.net, erreurs };
  } catch (e) {
    return { etat: etat.nom, variante: v.nom, quoi: etat.quoi, joue: false, raison: String(e && e.message).split("\n")[0].slice(0, 200), releves: [], erreurs };
  } finally { await ctx.close(); }
}

/* Le dossier est vide avant chaque passage : on refuse tout dossier qui ne
   serait pas deja un dossier de tour (meme garde que captures-ecrans). */
{
  const { homedir } = await import("node:os");
  const interdit = [RACINE, homedir(), "/", "/tmp"].some(d => d === SORTIE || d.startsWith(SORTIE + "/"));
  let contenu = []; try { contenu = readdirSync(SORTIE); } catch (e) { contenu = []; }
  if (interdit || (contenu.length && !contenu.includes("releve.json"))) {
    console.error("  ARRET : dossier de sortie refuse (" + SORTIE + ")"); process.exit(2);
  }
}
await rm(SORTIE, { recursive: true, force: true });
await mkdir(SORTIE, { recursive: true });
console.log("\n  TOUR DES ETATS VIDES / ATTENTE / ERREUR — " + ETATS.length + " etats x " + VARIANTES.length + " variantes\n");

const srv = await servir(RACINE_APP);
const port = srv.address().port;
const nav = await ouvrirNavigateur({});
const resultats = [];
try {
  for (const etat of ETATS) for (const v of VARIANTES) {
    const r = await jouerEtat(nav, port, etat, v);
    resultats.push(r);
    console.log("   " + (r.joue ? (r.releves.length ? "RELEVE " : "ok     ") : "NON    ") + (r.etat + "-" + r.variante).padEnd(40) + (r.raison || r.releves.join(" | ")).slice(0, 200));
  }
} finally { await nav.close(); srv.close(); }

await writeFile(join(SORTIE, "releve.json"), JSON.stringify({ date: new Date().toISOString(), police: fonteLocale ? "Space Grotesk (locale)" : "repli", resultats }, null, 1));
const md = ["# Tour des etats — releve automatique", "", "390x844, reseau coupe, base fabriquee. Le releve dit ou regarder ; la liste des defauts est dans pilotage/ETATS.md.", "",
  "| Etat | Variante | Joue | Releves |", "|---|---|---|---|"];
for (const r of resultats) md.push("| " + r.etat + " | " + r.variante + " | " + (r.joue ? "oui" : "NON : " + r.raison) + " | " + (r.releves.join(" ; ").replace(/\|/g, "/") || "—") + " |");
await writeFile(join(SORTIE, "releve.md"), md.join("\n") + "\n");
const nonJoues = resultats.filter(r => !r.joue).length;
console.log("\n  " + (resultats.length - nonJoues) + "/" + resultats.length + " etats joues, " + resultats.filter(r => r.releves.length).length + " avec releve -> " + SORTIE);
if (nonJoues === resultats.length) process.exit(2);
process.exit(nonJoues ? 1 : 0);
