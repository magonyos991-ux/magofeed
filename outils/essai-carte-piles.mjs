/* ══ ZONE BONDEE : DES PILES DE POINTS, PLUS DE BOULES NOIRES NUMEROTEES ════
   Ilias, le 11/12/2026, devant ses propres captures de l'ecran « Magasins »
   a Laeken (168 magasins) : la carte etait couverte de boules noires a
   chiffre, et en zoomant, 19 pins gris a initiale se marchaient dessus. Il
   les trouvait « grave moches » et a choisi, sur maquettes, « points
   discrets + piles ».
   Cet essai rejoue une zone dense fabriquee (180 magasins autour de Laeken,
   reseau coupe) avec le VRAI greffon de regroupement, et verifie :
     A. zoom quartier (14) : il y a des groupes, et TOUS sont des piles de
        points (classe pile), aucune boule pleine ;
     B. zoom rue (17) : aucun gros pin pour un magasin ni sur ni certifie ;
        ces magasins restent visibles en petits points a initiale ;
     C. un magasin certifie garde son gros pin dans la rue ;
     D. aucune erreur JavaScript ;
     E. VIF, pas fade (Ilias, 12/12 : « transparent, fade, pas attirant ») :
        points de pile pleins (opacite 1) d'au moins 16 px, « +N » orange,
        points de rue pleins d'au moins 22 px, plus aucun voile d'opacite .4
        dans la source, et un groupe d'une seule enseigne repete sa couleur ;
     F. aucune pile n'en recouvre une autre au zoom 14 (sinon le « +N » se
        cache), et un magasin ferme reste pale (opacite < 1) apres le pop.
   MAGO_CAPTURES=<dossier> : enregistre les deux vues (avant/apres).
   Code 0 vert, 1 rouge, 2 rien mesure. */
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join } from "node:path";
import { RACINE } from "./racine.mjs";
import { lireLeaflet } from "./leaflet-local.mjs";
import { ouvrirNavigateur } from "./navigateur.mjs";

const R = RACINE;
const M = { ".html": "text/html", ".css": "text/css", ".js": "text/javascript", ".json": "application/json", ".svg": "image/svg+xml", ".png": "image/png" };
const CDN = [
  ["/x/leaflet.js", "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.js", "text/javascript"],
  ["/x/leaflet.css", "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.css", "text/css"],
  ["/x/cluster.js", "https://cdnjs.cloudflare.com/ajax/libs/leaflet.markercluster/1.5.3/leaflet.markercluster.js", "text/javascript"]
];
let cache;
try { cache = await lireLeaflet(CDN); }
catch (e) { console.error("  ARRET : " + String(e && e.message).slice(0, 200) + " — cet essai n'a RIEN mesure"); process.exit(2); }
const srv = createServer(async (q, s) => {
  let u = decodeURIComponent(q.url.split("?")[0]); if (u === "/") u = "/index.html";
  const t = CDN.find(c => c[0] === u);
  if (t) { s.writeHead(200, { "content-type": t[2] }); return s.end(cache[u]); }
  try { const b = await readFile(join(R, u)); s.writeHead(200, { "content-type": M[extname(u)] || "application/octet-stream" }); s.end(b); }
  catch { s.writeHead(404); s.end(""); }
});
await new Promise(r => srv.listen(0, r));
const port = srv.address().port;
let nav;
try { nav = await ouvrirNavigateur({}); }
catch (e) { console.error("ARRET : aucun navigateur utilisable (" + String(e && e.message).slice(0, 90) + ") — cet essai n'a RIEN mesure"); srv.close(); process.exit(2); }
const ctx = await nav.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: "block",
  geolocation: { latitude: 50.885, longitude: 4.35 }, permissions: ["geolocation"], locale: "fr-BE" });
const pg = await ctx.newPage();
const erreurs = [];
pg.on("pageerror", e => erreurs.push(String(e.message).slice(0, 140)));
/* Seul notre serveur repond : aucun compte cree, aucune ecriture dans la vraie base. */
await pg.route("**/*", r => r.request().url().startsWith(`http://127.0.0.1:${port}/`) ? r.continue() : r.abort());
await pg.addInitScript(() => { try { ["magoOnboard", "magoob", "magotuto", "magoCoach"].forEach(k => localStorage.setItem(k, "1")); } catch (e) { /* stockage refuse */ } });

const etapes = [];
const verifier = (nom, ok, det) => etapes.push([nom, !!ok, det || ""]);
const captures = process.env.MAGO_CAPTURES || "";
let jouee = false, vue14 = null, vue17 = null;
try {
  await pg.goto(`http://127.0.0.1:${port}/index.html`);
  await pg.waitForFunction(() => window.DRINKS && DRINKS.length > 100, { timeout: 40000 });
  await pg.addScriptTag({ url: "/x/leaflet.js" });
  await pg.addStyleTag({ url: "/x/leaflet.css" });
  await pg.addScriptTag({ url: "/x/cluster.js" });
  await pg.evaluate(async () => {
    const dors = ms => new Promise(r => setTimeout(r, ms));
    window.userLat = 50.885; window.userLng = 4.35;
    let x = 4242; const rnd = () => { x = (x * 1103515245 + 12345) % 2147483648; return x / 2147483648; };
    const marques = ["Lidl", "Delhaize", "Carrefour Express", "Night Shop", "Alimentation", "Proxy", "Okay", "Aldi", "Spar"];
    const L0 = [];
    for (let i = 0; i < 180; i++) {
      const m = marques[i % marques.length];
      L0.push({ id: "z" + i, fbId: "z" + i, name: m + " " + i, brand: m, type: "superette",
        lat: 50.878 + rnd() * 0.014, lng: 4.338 + rnd() * 0.024, drinks: [1], confirmations: {}, dist: 0 });
    }
    window._essaiCertifId = "z7";
    window.STORES.length = 0; L0.forEach(s => window.STORES.push(s));
    window.fbQueryZone = function () { return Promise.resolve(L0.slice()); };
    /* Un seul magasin certifie : il doit garder son gros pin dans la rue. */
    window._essaiAvant = window.storeCertifie;
    window.storeCertifie = function (s) { return !!s && s.id === "z7"; };
    openExploreMap({}); await dors(2500);
  });
  await pg.evaluate(async () => { exploreMap.setView([50.885, 4.35], 14, { animate: false }); await new Promise(r => setTimeout(r, 2500)); });
  if (captures) await pg.addStyleTag({ content: "#explore-map{background:#e4e2de repeating-linear-gradient(90deg,transparent 0 37px,#f6f5f2 37px 40px),repeating-linear-gradient(0deg,transparent 0 53px,#f6f5f2 53px 56px)!important}" });
  await pg.waitForTimeout(400);
  vue14 = await pg.evaluate(() => {
    const pts = [...document.querySelectorAll("#explore-map .mago-cluster.pile i")];
    const pill = document.querySelector("#explore-map .mago-cluster.pile b");
    return {
      groupes: document.querySelectorAll("#explore-map .mago-cluster").length,
      piles: document.querySelectorAll("#explore-map .mago-cluster.pile").length,
      ptsMinOpacite: pts.length ? Math.min(...pts.map(e => Number(getComputedStyle(e).opacity))) : 0,
      ptsMinTaille: pts.length ? Math.min(...pts.map(e => e.getBoundingClientRect().width)) : 0,
      pillFond: pill ? getComputedStyle(pill).backgroundColor : "",
      chevauchements: (() => {
        /* Le rectangle reel d'une pile = l'union de ses points et de son « +N ». */
        const boites = [...document.querySelectorAll("#explore-map .mago-cluster.pile")].map(p => {
          const r = [...p.children].map(c => c.getBoundingClientRect());
          return { l: Math.min(...r.map(b => b.left)), r: Math.max(...r.map(b => b.right)), t: Math.min(...r.map(b => b.top)), b: Math.max(...r.map(b => b.bottom)) };
        });
        let n = 0;
        for (let i = 0; i < boites.length; i++) for (let j = i + 1; j < boites.length; j++) {
          const a = boites[i], b = boites[j];
          if (a.l < b.r - 1 && b.l < a.r - 1 && a.t < b.b - 1 && b.t < a.b - 1) n++;
        }
        return n;
      })(),
      unicolore: (() => { try { return pileGroupeIcone(3, ["#0050aa"]).options.html.split("#0050aa").length - 1; } catch (e) { return -1; } })(),
    };
  });
  if (captures) await pg.screenshot({ path: join(captures, "zoom14.png") });
  /* Dans la rue, centre sur le magasin certifie. */
  await pg.evaluate(async () => {
    const s = STORES.find(t => t.id === window._essaiCertifId);
    exploreMap.setView([s.lat, s.lng], 17, { animate: false }); await new Promise(r => setTimeout(r, 2500));
  });
  vue17 = await pg.evaluate(() => {
    const pins = [...document.querySelectorAll("#explore-map .leaflet-marker-icon .mago-pin-head")];
    const rue = [...document.querySelectorAll("#explore-map .leaflet-marker-icon .mago-dot.rue:not(.closed)")];
    return {
      rueMinOpacite: rue.length ? Math.min(...rue.map(e => Number(getComputedStyle(e).opacity))) : 0,
      rueMinTaille: rue.length ? Math.min(...rue.map(e => e.getBoundingClientRect().width)) : 0,
      grosPins: pins.length,
      points: document.querySelectorAll("#explore-map .leaflet-marker-icon .mago-dot").length,
      groupesPleins: document.querySelectorAll("#explore-map .mago-cluster:not(.pile)").length,
    };
  });
  if (captures) await pg.screenshot({ path: join(captures, "zoom17.png") });
  jouee = true;
} catch (e) {
  console.error("  scene non jouee : " + String(e && e.message).slice(0, 160));
}
if (jouee) {
  verifier("A. zoom 14 : il y a des groupes", vue14.groupes >= 3, vue14.groupes + " groupe(s)");
  verifier("A. zoom 14 : tous les groupes sont des piles", vue14.groupes > 0 && vue14.piles === vue14.groupes, vue14.piles + "/" + vue14.groupes + " en pile");
  verifier("B. zoom 17 : aucune boule pleine", vue17.groupesPleins === 0, vue17.groupesPleins + " boule(s) pleine(s)");
  verifier("B. zoom 17 : les magasins ordinaires sont des points", vue17.points >= 5, vue17.points + " point(s)");
  verifier("C. zoom 17 : seul le certifie a un gros pin", vue17.grosPins === 1, vue17.grosPins + " gros pin(s)");
}
verifier("D. aucune erreur JavaScript", erreurs.length === 0, erreurs.join(" | "));
if (jouee) {
  verifier("E. points de pile pleins et >= 16 px", vue14.ptsMinOpacite === 1 && vue14.ptsMinTaille >= 16, "opacite " + vue14.ptsMinOpacite + ", " + Math.round(vue14.ptsMinTaille) + " px");
  verifier("E. « +N » sur fond orange", vue14.pillFond === "rgb(230, 126, 34)", vue14.pillFond);
  verifier("E. groupe d'une seule enseigne : sa couleur x3", vue14.unicolore === 3, vue14.unicolore + " point(s) de sa couleur");
  verifier("F. zoom 14 : aucune pile n'en recouvre une autre", vue14.chevauchements === 0, vue14.chevauchements + " chevauchement(s)");
  const ferme = await pg.evaluate(async () => {
    const d = document.createElement("div"); d.className = "mago-dot moyen rue closed"; d.textContent = "F";
    document.getElementById("explore-map").appendChild(d);
    await new Promise(r => setTimeout(r, 600));
    const o = Number(getComputedStyle(d).opacity); d.remove(); return o;
  });
  verifier("F. un magasin ferme reste pale apres le pop", ferme < 1, "opacite " + ferme);
  verifier("E. points de rue pleins et >= 22 px", vue17.rueMinOpacite === 1 && vue17.rueMinTaille >= 22, "opacite " + vue17.rueMinOpacite + ", " + Math.round(vue17.rueMinTaille) + " px");
}
{
  const { texteApp } = await import("./source-app.mjs");
  const src = texteApp();
  verifier("E. plus de voile « opacity:.4 » sur les magasins", src.indexOf('"opacity:.4;filter:grayscale(1)"') === -1, "");
}
await nav.close(); srv.close();
console.log("\n  ZONE BONDEE : PILES DE POINTS, PAS DE BOULES ?\n");
let ko = 0;
for (const [nom, ok, det] of etapes) { if (!ok) ko++; console.log("   " + (ok ? "ok  " : "ECHEC") + "  " + nom.padEnd(52) + " " + det); }
if (!jouee) { console.log("\n  RIEN mesure : la scene n'a pas pu etre jouee"); process.exit(2); }
console.log(ko ? `\n  ROUGE : ${ko} controle(s)` : "\n  VERT");
process.exit(ko ? 1 : 0);
