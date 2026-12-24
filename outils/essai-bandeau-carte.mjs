/* ══ ESSAI : LE BANDEAU DU BAS DE LA CARTE TIENT DANS L'ECRAN (T-033) ═══════
   POURQUOI. Le tour des etats (T-018, pilotage/ETATS.md E2) a photographie le
   bandeau #explore-status sortir des DEUX cotes de l'ecran, coupe et
   illisible : il etait en « white-space:nowrap », et des phrases comme
   « Personne ne vend Lipton Ice Tea Pasteque par ici · « Tous les magasins »
   pour voir le reste » ou « La recherche des commerces a echoue — reessaie
   dans un moment » font deux fois la largeur d'un iPhone. Sur la fiche
   boisson, le toast « La carte de fond ne repond pas » se posait en plus
   PAR-DESSUS (toast a 96 px du bas, bandeau a 92 px).

   CE QU'IL MESURE, a 390x844, en francais ET en allemand (phrases plus
   longues), reseau coupe, base fabriquee (rien n'est lu ni ecrit dans la
   vraie base) :
     1. carte, zone vide : le bandeau affiche par l'app tient entre 8 et 382 px ;
     2. carte, recherche echouee (exploreStatutHonnete, le vrai texte) : idem ;
     3. fiche d'une boisson que personne ne vend (mode filtre, la phrase la
        plus longue) : idem ;
     4. le texte du bandeau n'est pas rogne (scrollWidth <= clientWidth) ;
     5. un toast lance pendant que le bandeau est visible ne le chevauche pas ;
     6. le bandeau, plus haut quand il passe a la ligne, ne glisse pas sous
        le bouton « + Magasin » quand celui-ci est affiche ;
     7. un toast DEJA affiche suit le bandeau quand celui-ci grandit (ordre
        reel sur la fiche boisson : le fond casse previent avant la phrase) ;
     8. le zoom (+/−) en bas a gauche n'est pas recouvert par le bandeau.
   Usage : node outils/essai-bandeau-carte.mjs */
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join, resolve } from "node:path";
import { RACINE } from "./racine.mjs";
import { lireLeaflet } from "./leaflet-local.mjs";
import { ouvrirNavigateur } from "./navigateur.mjs";

const R = resolve(process.env.MAGO_RACINE || RACINE);
const TYPES = { ".html": "text/html", ".css": "text/css", ".js": "text/javascript", ".json": "application/json", ".svg": "image/svg+xml", ".png": "image/png", ".webp": "image/webp", ".woff2": "font/woff2" };
const CDN = [
  ["/__leaflet/l.js", "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.js", "text/javascript"],
  ["/__leaflet/l.css", "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.css", "text/css"],
  ["/__leaflet/c.js", "https://cdnjs.cloudflare.com/ajax/libs/leaflet.markercluster/1.5.3/leaflet.markercluster.js", "text/javascript"]
];
let leaflet = {};
try { leaflet = await lireLeaflet(CDN); } catch (e) { console.log("  SCENE NON JOUEE : Leaflet introuvable (" + String(e && e.message).slice(0, 100) + ")"); process.exit(2); }

const srv = createServer(async (q, s) => {
  let u = decodeURIComponent(q.url.split("?")[0]); if (u === "/") u = "/index.html";
  try {
    const l = CDN.find(c => c[0] === u);
    if (l && leaflet[u]) { s.writeHead(200, { "content-type": l[2] }); return s.end(leaflet[u]); }
    const b = await readFile(join(R, u));
    s.writeHead(200, { "content-type": TYPES[extname(u)] || "application/octet-stream" }); s.end(b);
  } catch (e) { s.writeHead(404); s.end(""); }
});
await new Promise(r => srv.listen(0, "127.0.0.1", r));
const port = srv.address().port;

function preparer() {
  try {
    ["magoOnboard", "magoob", "magotuto"].forEach(k => localStorage.setItem(k, "1"));
    const vues = {}; ["home", "search", "scan", "results", "discover", "profile", "settings", "storedetail", "map", "explore", "rewards", "amis", "messages"].forEach(k => { vues[k] = 1; });
    localStorage.setItem("magoCoach", JSON.stringify(vues));
  } catch (e) { /* stockage refuse */ }
}

/* base : "vide" (aucun magasin) ou "pleine" (des magasins, mais aucun ne
   vend la boisson choisie : c'est la phrase « Personne ne vend … »). */
function poserBase(base) {
  window.userLat = 50.8478; window.userLng = 4.3486;
  try { if (window.COACH_TIPS) { const v = JSON.parse(localStorage.getItem("magoCoach") || "{}"); Object.keys(COACH_TIPS).forEach(k => { v[k] = 1; }); localStorage.setItem("magoCoach", JSON.stringify(v)); } if (window.hideCoach) hideCoach(); } catch (e) { /* sans bulles */ }
  /* La boisson au nom le plus long qu'on trouve : le pire cas reel. */
  const longues = DRINKS.filter(b => b.name && b.brand).sort((a, b) => b.name.length - a.name.length);
  window.__boisson = longues[0] || DRINKS[0];
  const S = base === "pleine" ? Array.from({ length: 8 }, (_, i) => ({
    id: "b" + i, fbId: "b" + i, name: "Magasin " + i, brand: "", type: "superette", address: i + " rue de l'Essai, 1000 Bruxelles",
    lat: 50.8478 + Math.cos(i) * 0.003, lng: 4.3486 + Math.sin(i) * 0.004, drinks: [], confirmations: {}, hours: "Mo-Su 08:00-22:00", dist: 0
  })) : [];
  window.STORES.length = 0; S.forEach(s => window.STORES.push(s));
  window.fbQueryZone = function () { return Promise.resolve(S.slice()); };
}

function mesurer() {
  const st = document.getElementById("explore-status");
  if (!st) return { absent: true };
  const cs = getComputedStyle(st);
  const r = st.getBoundingClientRect();
  return { visible: cs.display !== "none" && r.width > 0, texte: st.textContent.trim().slice(0, 160), gauche: Math.round(r.left), droite: Math.round(r.right),
    haut: r.top, bas: r.bottom, rogne: st.scrollWidth > st.clientWidth + 1 };
}

const etapes = [];
const verifier = (nom, ok, detail) => etapes.push([nom, !!ok, detail || ""]);
const nav = await ouvrirNavigateur({});
try {
  for (const langue of ["fr", "de"]) {
    for (const scene of ["zone-vide", "echec", "personne"]) {
      const ctx = await nav.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, serviceWorkers: "block",
        geolocation: { latitude: 50.8478, longitude: 4.3486 }, permissions: ["geolocation"], locale: "fr-BE", timezoneId: "Europe/Brussels" });
      await ctx.addInitScript(preparer);
      await ctx.route("**/*", r => r.request().url().startsWith(`http://127.0.0.1:${port}/`) ? r.continue() : r.abort());
      const pg = await ctx.newPage();
      const erreurs = [];
      pg.on("pageerror", e => erreurs.push(String(e.message).slice(0, 140)));
      const nom = langue + " " + scene;
      try {
        await pg.goto(`http://127.0.0.1:${port}/index.html`, { waitUntil: "load", timeout: 60000 });
        await pg.waitForFunction(() => window.DRINKS && DRINKS.length > 100 && window.STORES, null, { timeout: 60000 });
        await pg.addScriptTag({ url: "/__leaflet/l.js" }); await pg.addStyleTag({ url: "/__leaflet/l.css" }); await pg.addScriptTag({ url: "/__leaflet/c.js" });
        await pg.evaluate(poserBase, scene === "personne" ? "pleine" : "vide");
        await pg.evaluate(async (l) => {
          if (l !== "fr" && window.setLang) { setLang(l); for (let i = 0; i < 50 && window.curLang !== l; i++) await new Promise(r => setTimeout(r, 100)); }
        }, langue);
        if (scene === "personne") await pg.evaluate(() => { pick(window.__boisson); });
        else await pg.evaluate(() => { openExploreMap({}); });
        await pg.waitForTimeout(2500);
        if (scene === "echec") {
          /* Le vrai texte de l'app pour une recherche de commerces en echec
             (exploreStatutHonnete), traduit par la vraie table. */
          await pg.evaluate(() => {
            const st = document.getElementById("explore-status");
            st.style.display = "block";
            st.textContent = tr("La recherche des commerces a \u00E9chou\u00E9 \u2014 r\u00E9essaie dans un moment");
          });
          await pg.waitForTimeout(100);
        }
        const m = await pg.evaluate(mesurer);
        if (!m.visible) { verifier(nom + " : bandeau visible", false, "SCENE NON JOUEE : bandeau absent ou cache (" + (m.texte || "") + ")"); continue; }
        verifier(nom + " : le bandeau tient entre 8 et 382 px", m.gauche >= 8 && m.droite <= 382, m.gauche + " → " + m.droite + " px · « " + m.texte + " »");
        verifier(nom + " : le texte n'est pas rogne", !m.rogne, m.rogne ? "texte plus large que le bandeau" : "");
        /* En passant a la ligne, le bandeau grandit vers le haut : il ne doit
           pas passer sous le bouton « + Magasin » (150 px du bas, a droite). */
        const fab = await pg.evaluate(() => { const f = document.getElementById("explore-add-fab"); if (!f) return null; const r = f.getBoundingClientRect(); return { vu: getComputedStyle(f).opacity !== "0" && r.width > 0, haut: r.top, bas: r.bottom, gauche: r.left, droite: r.right }; });
        if (fab && fab.vu) {
          const touche = fab.bas > m.haut && fab.haut < m.bas && fab.droite > m.gauche && fab.gauche < m.droite;
          verifier(nom + " : le bandeau ne passe pas sous « + Magasin »", !touche, "bouton " + Math.round(fab.haut) + "–" + Math.round(fab.bas) + " · bandeau " + Math.round(m.haut) + "–" + Math.round(m.bas));
        }
        await pg.evaluate(() => toast("La carte de fond ne répond pas"));
        await pg.waitForTimeout(400);
        const t = await pg.evaluate(() => { const r = document.getElementById("toast").getBoundingClientRect(); return { haut: r.top, bas: r.bottom }; });
        const m2 = await pg.evaluate(mesurer);
        const chevauche = m2.visible && t.bas > m2.haut && t.haut < m2.bas;
        verifier(nom + " : le toast ne chevauche pas le bandeau", !chevauche,
          "toast " + Math.round(t.haut) + "–" + Math.round(t.bas) + " · bandeau " + Math.round(m2.haut) + "–" + Math.round(m2.bas));
        /* L'ordre reel sur la fiche boisson : le fond de carte casse previent
           (toast) AVANT que le bandeau recoive sa phrase longue. Le toast deja
           affiche doit suivre le bandeau qui grandit. */
        await pg.evaluate(() => { const st = document.getElementById("explore-status"); st.textContent = st.textContent + " \u00B7 " + st.textContent; });
        await pg.waitForTimeout(200);
        const t3 = await pg.evaluate(() => { const r = document.getElementById("toast").getBoundingClientRect(); return { haut: r.top, bas: r.bottom }; });
        const m3 = await pg.evaluate(mesurer);
        verifier(nom + " : le toast deja affiche suit le bandeau qui grandit", !(t3.bas > m3.haut && t3.haut < m3.bas),
          "toast " + Math.round(t3.haut) + "–" + Math.round(t3.bas) + " · bandeau " + Math.round(m3.haut) + "–" + Math.round(m3.bas));
        /* Le zoom (+/−) en bas a gauche : le « − » ne doit pas passer sous le bandeau. */
        const z = await pg.evaluate(() => { const e = document.querySelector("#explore-map .leaflet-control-zoom"); if (!e) return null; const r = e.getBoundingClientRect(); return { haut: r.top, bas: r.bottom, gauche: r.left, droite: r.right }; });
        if (z) verifier(nom + " : le zoom (+/−) n'est pas sous le bandeau", !(z.bas > m3.haut && z.haut < m3.bas && z.droite > m3.gauche && z.gauche < m3.droite),
          "zoom " + Math.round(z.haut) + "–" + Math.round(z.bas) + " · bandeau " + Math.round(m3.haut) + "–" + Math.round(m3.bas));
        else verifier(nom + " : le zoom (+/−) est present", false, "SCENE NON JOUEE : controle de zoom absent");
        if (erreurs.length) verifier(nom + " : aucune erreur JS", false, erreurs[0]);
      } catch (e) {
        verifier(nom + " : scene jouee", false, "SCENE NON JOUEE : " + String(e && e.message).split("\n")[0].slice(0, 160));
      } finally { await ctx.close(); }
    }
  }
} finally { await nav.close(); srv.close(); }

let rouges = 0;
for (const [nom, ok, detail] of etapes) { if (!ok) rouges++; console.log((ok ? "  ok    " : "  ROUGE ") + nom + (detail ? "  -> " + detail : "")); }
console.log("\n" + (etapes.length - rouges) + "/" + etapes.length + " controles verts");
process.exit(rouges ? 1 : 0);
