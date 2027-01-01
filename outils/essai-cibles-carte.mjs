/* ══ 44 PX AU DOIGT SUR LES DEUX CARTES (T-044) ═══════════════════════════
   POURQUOI CET ESSAI. T-024 a donne 44 px au doigt a chaque cible de
   l'accueil, de la recherche et de la fiche — mais sa mesure
   (outils/cibles-doigt.mjs) ne recevait qu'un ecran, et deux endroits lui
   echappaient :
     - la carte d'exploration (#explore-map-host) : elle s'ouvre par-dessus
       la recherche mais vit hors d'elle. Le controle de T-024 y a compte
       11 cibles sur 12 sous 44 px (Retour 41, Chasse 41, Chercher 43,
       pastilles de filtre 31 px) ;
     - la bande d'information posee sur la carte de la fiche (.map-barre),
       rangee « a part » : son bouton « En rayon » offrait 21 px de haut.
   Et une reserve du controle de T-024 : la zone de la croix « Effacer » de
   la recherche mordait les derniers pixels du champ (un appui tout au bout
   d'un texte long effacait au lieu de placer le curseur).

   CE QUI EST EPROUVE
     A. la mesure de la carte d'exploration, pins mis a part : zero cible
        sous 44 px, et les cibles attendues sont bien mesurees (sinon zero
        serait vrai pour rien) ;
     B. le GESTE : un clic au point exact, A COTE du dessin mais dans la
        zone, fait ce que fait le bouton (pastille, Retour) ;
     C. la carte de la fiche, bande comprise : « En rayon » offre 44 px, un
        appui 8 px sous son dessin l'allume SANS ouvrir la carte en grand,
        et la legende se met toujours a jour (rafraichirLegende) ;
     D. la croix de la recherche ne mange plus le champ ;
     E. aucune erreur JavaScript.
   LES PINS : ils sont mesures et imprimes, jamais exiges. Decision (T-044) :
   ils ne grandissent pas. Une zone de 44 px autour d'un pin de 20 px
   mangerait le voisin dans une zone dense, et DESIGN.md veut des petits
   points pour tous ; toucher un pin ne fait qu'ouvrir sa fiche, que la liste
   des magasins sous la carte ouvre aussi, a 44 px.

   RESEAU COUPE, BASE FABRIQUEE (comme essai-parcours-base) : tuiles grises
   fabriquees, cinq magasins dans le cache hors ligne de l'app, Leaflet de
   node_modules. CODE 1 : une epreuve rouge. CODE 2 : rien n'a pu etre mesure. */
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join } from "node:path";
import zlib from "node:zlib";
import { RACINE } from "./racine.mjs";
import { lireLeaflet } from "./leaflet-local.mjs";
import { ouvrirNavigateur } from "./navigateur.mjs";
import { mesurerCibles } from "./cibles-doigt.mjs";

const R = RACINE;
const M = { ".html": "text/html", ".css": "text/css", ".js": "text/javascript", ".json": "application/json", ".svg": "image/svg+xml", ".png": "image/png", ".webmanifest": "application/manifest+json" };
const CDN = [
  ["/x/leaflet.js", "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.js", "text/javascript"],
  ["/x/leaflet.css", "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.css", "text/css"],
  ["/x/cluster.js", "https://cdnjs.cloudflare.com/ajax/libs/leaflet.markercluster/1.5.3/leaflet.markercluster.js", "text/javascript"],
  ["/x/cluster.css", "https://cdnjs.cloudflare.com/ajax/libs/leaflet.markercluster/1.5.3/MarkerCluster.Default.min.css", "text/css"]
];
let lf;
try { lf = await lireLeaflet(CDN); }
catch (e) { console.error("  ARRET : " + String(e && e.message).slice(0, 220) + " — cet essai n'a RIEN mesure"); process.exit(2); }

/* Une tuile grise unie, fabriquee ici (meme dessin que essai-parcours-base). */
function tuileGrise() {
  const w = 256, h = 256, ligne = w * 3 + 1, brut = Buffer.alloc(ligne * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const o = y * ligne + 1 + x * 3; brut[o] = 0xe8; brut[o + 1] = 0xe6; brut[o + 2] = 0xe1; }
  const T = []; for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; T[n] = c >>> 0; }
  const crc = b => { let c = 0xffffffff; for (const x of b) c = T[(c ^ x) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
  const bloc = (t, d) => { const l = Buffer.alloc(4); l.writeUInt32BE(d.length); const td = Buffer.concat([Buffer.from(t), d]); const c = Buffer.alloc(4); c.writeUInt32BE(crc(td)); return Buffer.concat([l, td, c]); };
  const ih = Buffer.alloc(13); ih.writeUInt32BE(w, 0); ih.writeUInt32BE(h, 4); ih[8] = 8; ih[9] = 2;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), bloc("IHDR", ih), bloc("IDAT", zlib.deflateSync(brut)), bloc("IEND", Buffer.alloc(0))]);
}
const TUILE = tuileGrise();

const srv = createServer(async (q, s) => {
  let u = decodeURIComponent(q.url.split("?")[0]); if (u === "/") u = "/index.html";
  const t = CDN.find(c => c[0] === u);
  if (t) { s.writeHead(200, { "content-type": t[2] }); return s.end(lf[u]); }
  try { const b = await readFile(join(R, u)); s.writeHead(200, { "content-type": M[extname(u)] || "application/octet-stream" }); s.end(b); }
  catch { s.writeHead(404); s.end(""); }
});
await new Promise(r => srv.listen(0, r));
const port = srv.address().port;

let nav;
try { nav = await ouvrirNavigateur({}); }
catch (e) { console.error("ARRET : aucun navigateur utilisable (" + String(e && e.message).slice(0, 90) + ") — cet essai n'a RIEN mesure"); srv.close(); process.exit(2); }
const POS = { latitude: 50.8793, longitude: 4.3511 };
const ctx = await nav.newContext({ viewport: { width: 390, height: 844 }, geolocation: POS, permissions: ["geolocation"], locale: "fr-BE", serviceWorkers: "block", hasTouch: true });
let sorties = 0;
await ctx.route("**/*", r => {
  const u = r.request().url();
  if (u.startsWith(`http://127.0.0.1:${port}/`)) return r.continue();
  if (/^https:\/\/tile\.openstreetmap\.org\//.test(u)) return r.fulfill({ status: 200, contentType: "image/png", body: TUILE });
  sorties++;
  return r.abort();
});
await ctx.addInitScript(() => { try { ["magoOnboard", "magoob", "magotuto", "magoCoach"].forEach(function (k) { localStorage.setItem(k, "1"); }); } catch (e) { /* stockage bloque */ } });

const pg = await ctx.newPage();
const erreurs = [];
pg.on("pageerror", e => erreurs.push(String(e.message).slice(0, 160)));
const ep = [], mesures = [];
const v = (nom, ok, det) => ep.push([nom, !!ok, det || ""]);
const attendre = async (fn, arg, plafond) => { try { await pg.waitForFunction(fn, arg, { timeout: plafond || 8000 }); return true; } catch (e) { return false; } };
/* Un clic au point exact (pas touchscreen.tap, que Chromium « ajuste » vers
   la cible la plus proche : voir essai-cibles-doigt), « d » px hors du dessin. */
const clicHors = async (sel, cote, d) => {
  const r = await pg.evaluate((sel) => { const e = document.querySelector(sel); if (!e) return null; const b = e.getBoundingClientRect(); return b.width ? { x: b.left, y: b.top, w: b.width, h: b.height } : null; }, sel);
  if (!r) return null;
  const x = cote === "gauche" ? r.x - d : cote === "droite" ? r.x + r.w + d : r.x + r.w / 2;
  const y = cote === "haut" ? r.y - d : cote === "bas" ? r.y + r.h + d : r.y + r.h / 2;
  await pg.mouse.click(x, y);
  return Math.round(Math.min(r.w, r.h));
};

try {
  /* ─── Mise en place : cinq magasins dans le cache, Leaflet local ──────── */
  await pg.goto(`http://127.0.0.1:${port}/index.html`);
  if (!await attendre(() => window.DRINKS && DRINKS.length > 100, null, 40000)) throw new Error("le catalogue n'arrive pas");
  const boisson = await pg.evaluate(() => { const d = DRINKS.find(x => x.name === "Rockstar Punched") || DRINKS[50]; return { id: d.id, name: d.name }; });
  await pg.evaluate(async (did) => {
    const now = Date.now(), B = [50.8793, 4.3511];
    const mk = (i, dl, dg, dist, conf, vu) => ({ id: "E" + i, fbId: "E" + i, name: "Magasin " + i, brand: "Carrefour Express", lat: B[0] + dl, lng: B[1] + dg, dist,
      drinks: [did], confirmations: conf ? { [did]: conf } : {}, seenAt: vu ? { [did]: vu } : {} });
    const stores = [mk(1, 0.0009, 0.0005, 110, 0, 0), mk(2, 0.0025, 0.0030, 380, 3, now - 86400000), mk(3, 0.004, 0.004, 600, 2, now - 2 * 86400000),
      mk(4, -0.003, 0.002, 420, -2, now - 86400000), mk(5, 0.008, -0.006, 1100, 0, 0)];
    await new Promise((ok, ko) => {
      const q = indexedDB.open("magofeed", 1);
      q.onupgradeneeded = () => q.result.createObjectStore("kv");
      q.onerror = ko;
      q.onsuccess = () => { const tx = q.result.transaction("kv", "readwrite"); tx.objectStore("kv").put({ ts: now - 3600000, stores }, "stores:last"); tx.oncomplete = ok; tx.onerror = ko; };
    });
  }, boisson.id);
  await pg.reload();
  await attendre(() => window.DRINKS && DRINKS.length > 100, null, 40000);
  if (!await attendre(() => (window.STORES || []).some(s => /^E\d$/.test(String(s.id))), null, 20000)) throw new Error("les magasins du cache n'arrivent pas");
  await pg.evaluate(async (u) => { for (const f of u) { await new Promise((ok, ko) => { const el = document.createElement(f.endsWith(".css") ? "link" : "script"); if (f.endsWith(".css")) { el.rel = "stylesheet"; el.href = f; } else el.src = f; el.onload = ok; el.onerror = ko; document.head.appendChild(el); }); } }, ["/x/leaflet.js", "/x/cluster.js", "/x/leaflet.css", "/x/cluster.css"]);

  /* ─── D. La croix de la recherche ne mange plus le champ ──────────────── */
  await pg.evaluate(() => window.navTo("search"));
  await attendre(() => document.getElementById("s-search").classList.contains("on"));
  await pg.fill("#q", "Rockstar Punch");
  await pg.waitForTimeout(700);
  /* Depuis le bord droit du champ, vers la gauche : combien de pixels du
     champ reviennent a la croix ? Zero attendu : le champ s'arrete ou la
     croix commence, et c'est la croix qui s'etend vers la droite. */
  const morsure = await pg.evaluate(() => {
    const q = document.getElementById("q"), x = document.querySelector('#s-search [aria-label="Effacer la recherche"]');
    if (!q || !x || !x.getBoundingClientRect().width) return null;
    const r = q.getBoundingClientRect(), cy = r.top + r.height / 2;
    let n = 0;
    for (let px = r.right - 0.5; px > r.left; px -= 1) { const t = document.elementFromPoint(px, cy); if (t && (t === x || x.contains(t))) n++; else break; }
    return { n, croix: Math.round(x.getBoundingClientRect().width) };
  });
  v("D1 la croix « Effacer » de la recherche ne mord plus le champ (0 px)", morsure && morsure.n === 0, morsure ? morsure.n + " px du champ reviennent a la croix" : "croix introuvable");
  /* ... et elle garde sa zone a elle : 44 px (la regle de T-024). */
  const rech = await pg.evaluate(mesurerCibles, "#s-search");
  const croixDit = rech.tous.concat(rech.couvertes).filter(x => /^Effacer la recherche/.test(x)).join(" | ");
  v("D2 la croix garde ses 44 px au doigt", croixDit === "" && rech.noms.indexOf("Effacer la recherche") !== -1, croixDit || "44 px ou plus");

  /* ─── A. La carte d'exploration, mesuree pour la premiere fois ────────── */
  await pg.waitForFunction((n) => { const r = document.querySelector("#sug .sug-row"); return !!(r && (r.getAttribute("aria-label") || "").indexOf(n) !== -1); }, boisson.name, { timeout: 8000 });
  await pg.click("#sug .sug-row");
  if (!await attendre(() => { const h = document.getElementById("explore-map-host"); return !!(h && getComputedStyle(h).display !== "none"); })) throw new Error("la carte d'exploration ne s'ouvre pas");
  await attendre(() => document.querySelectorAll("#explore-map-host .leaflet-marker-icon").length >= 2, null, 8000);
  await attendre(() => document.querySelectorAll("#explore-chips [role=button]").length >= 4, null, 6000);
  await pg.waitForTimeout(900); // l'entree de la carte (0,44 s) et la cascade des pins
  if (process.env.MAGO_CAPTURE_CARTE) await pg.screenshot({ path: process.env.MAGO_CAPTURE_CARTE });
  /* La liste repliee sous la carte montre le haut de sa premiere ligne,
     coupe par le bord de l'ecran : elle se mesure ouverte, plus bas (A3). */
  const ex = await pg.evaluate(mesurerCibles, { ou: "#explore-map-host", sauf: "#explore-sheet-list" });
  mesures.push(["carte d'exploration : cibles mesurees", ex.mesurees + " (" + ex.noms.join(", ") + ")"]);
  mesures.push(["carte d'exploration : pins (hors exigence, voir l'en-tete)", ex.carte.join(" ; ") || "aucun"]);
  const attendues = ["Retour", "Chercher", "Filtrer par distance", "Filtrer par enseigne", "Ouvert"];
  const manquent = attendues.filter(n => ex.noms.indexOf(n) === -1);
  v("A1 les cibles de l'en-tete sont bien mesurees (Retour, Chercher, pastilles)", manquent.length === 0, manquent.length ? "absentes : " + manquent.join(", ") : ex.mesurees + " cibles");
  v("A2 carte d'exploration : toutes les cibles offrent 44 px au doigt (pins a part)", ex.n === 0, ex.tous.concat(ex.couvertes).join(" ; ") || "aucune sous 44 px");

  await pg.evaluate(() => window.exploreToggleSheet());
  await pg.waitForTimeout(800);
  const li = await pg.evaluate(mesurerCibles, "#explore-sheet");
  mesures.push(["liste ouverte sous la carte : cibles mesurees", li.mesurees + " (" + li.noms.join(", ") + ")"]);
  v("A3 liste ouverte sous la carte : chaque ligne et son prix offrent 44 px", li.n === 0 && li.noms.indexOf("Ajouter ou modifier le prix") !== -1, li.tous.concat(li.couvertes).join(" ; ") || "aucune sous 44 px");
  await pg.evaluate(() => window.exploreToggleSheet());
  await pg.waitForTimeout(800);

  /* ─── B. Le geste, a cote du dessin ──────────────────────────────────── */
  const idOuvert = await pg.evaluate(() => { const c = [...document.querySelectorAll("#explore-chips [role=button]")].find(x => x.textContent.trim() === "Ouvert"); if (!c) return null; c.id = "essai-ouvert"; return true; });
  const avantOuvert = await pg.evaluate(() => !!(window._exploreChips && window._exploreChips.open));
  const hP = idOuvert ? await clicHors("#essai-ouvert", "bas", 6) : null;
  await pg.waitForTimeout(300);
  const apresOuvert = await pg.evaluate(() => !!(window._exploreChips && window._exploreChips.open));
  v("B1 pastille « Ouvert » (" + hP + " px) : un appui 6 px SOUS son dessin l'allume", hP != null && apresOuvert !== avantOuvert, "avant " + avantOuvert + ", apres " + apresOuvert);
  await pg.evaluate(() => { if (window._exploreChips && window._exploreChips.open) window.exploreToggleChip("open"); });
  await pg.waitForTimeout(300);
  const hR = await clicHors('#explore-head [aria-label="Retour"]', "bas", 1.5);
  const ferme = await attendre(() => { const h = document.getElementById("explore-map-host"); return !h || getComputedStyle(h).display === "none" || !h.classList.contains("in"); }, null, 3000);
  v("B2 Retour (" + hR + " px) : un appui 1,5 px sous son dessin (zone de 44 px) ferme la carte", hR != null && ferme, ferme ? "fermee" : "toujours ouverte");

  /* ─── C. La carte de la fiche, bande comprise ─────────────────────────── */
  await pg.evaluate((id) => { const d = DRINKS.find(x => x.id === id); window.pick(d); }, boisson.id);
  await attendre(() => { const h = document.getElementById("explore-map-host"); return !!(h && getComputedStyle(h).display !== "none"); }, null, 4000);
  await pg.waitForTimeout(600);
  await pg.click("#explore-titlebtn").catch(() => {});
  const fiche = await attendre(() => document.getElementById("s-results").classList.contains("on") && !!document.querySelector("#map-box .map-barre #map-instock-btn"), null, 8000);
  if (!fiche) throw new Error("la fiche et sa carte ne s'ouvrent pas");
  await attendre(() => { const b = document.getElementById("map-instock-btn"); return !!(b && getComputedStyle(b).display !== "none" && b.getBoundingClientRect().width); }, null, 6000);
  await pg.waitForTimeout(600);
  await pg.evaluate(() => { const b = document.getElementById("map-box"); if (b) b.scrollIntoView({ block: "center" }); });
  await pg.waitForTimeout(400);
  if (process.env.MAGO_CAPTURE_FICHE) await pg.screenshot({ path: process.env.MAGO_CAPTURE_FICHE });
  const fc = await pg.evaluate(mesurerCibles, { ou: "#map-box", carte: true });
  mesures.push(["carte de la fiche : cibles mesurees", fc.mesurees + " (" + fc.noms.join(", ") + ")"]);
  mesures.push(["carte de la fiche : pins (hors exigence)", fc.carte.join(" ; ") || "aucun"]);
  const enRayon = fc.noms.filter(n => /afficher que les magasins/.test(n)).length;
  v("C1 la bande est mesuree : « En rayon » est dans la mesure", enRayon === 1, fc.noms.join(", "));
  v("C2 carte de la fiche : « En rayon » et le reste offrent 44 px au doigt", fc.n === 0, fc.tous.concat(fc.couvertes).slice(0, 6).join(" ; ") || "aucune sous 44 px");
  const avantStock = await pg.evaluate(() => !!window._mapInStockOnly);
  const hS = await clicHors("#map-instock-btn", "bas", 8);
  await pg.waitForTimeout(500);
  const apresStock = await pg.evaluate(() => ({ on: !!window._mapInStockOnly, grand: document.getElementById("map-box").classList.contains("map-fullscreen") }));
  v("C3 « En rayon » (" + hS + " px) : un appui 8 px sous son dessin l'allume", hS != null && apresStock.on !== avantStock, "avant " + avantStock + ", apres " + apresStock.on);
  v("C4 ... sans ouvrir la carte en grand", !apresStock.grand, apresStock.grand ? "la carte est passee en plein ecran" : "apercu garde");
  /* La legende est remplacee a chaque recompte (rafraichirLegende, par
     replaceChild) : elle doit toujours l'etre, une seule, dans la bande. */
  const leg = await pg.evaluate(() => {
    const avant = document.querySelector("#map-box .map-barre .map-legend");
    window.rafraichirLegende();
    const apres = document.querySelectorAll("#map-box .map-barre .map-legend");
    return { remplacee: !!avant && apres.length === 1 && apres[0] !== avant, n: apres.length };
  });
  v("C5 la legende de la bande se met toujours a jour (rafraichirLegende)", leg.remplacee, leg.n + " legende(s), remplacee : " + leg.remplacee);
  /* La meme carte, en grand : la bande y est aussi, et les boutons du
     plein ecran. */
  await pg.evaluate(() => { const b = document.getElementById("map-box"); if (b && !b.classList.contains("map-fullscreen")) window.toggleDrinkMapFull(); });
  await attendre(() => document.getElementById("map-box").classList.contains("map-fullscreen"), null, 4000);
  await pg.waitForTimeout(900);
  if (process.env.MAGO_CAPTURE_GRAND) await pg.screenshot({ path: process.env.MAGO_CAPTURE_GRAND });
  /* Le dessin, lui, ne doit pas bouger en grand : la pastille de la bande a
     12 px du haut (regle du plein ecran ecrite pour l'ancienne structure),
     mesures depuis l'interieur du bord de la carte, comme le « top » de la
     regle), et le bloc + / − garde ses coins arrondis de 12 px (la feuille de
     Leaflet, posee apres app.css, les ramenait a 2 px). */
  const dessin = await pg.evaluate(() => {
    const bx = document.getElementById("map-box"), f = bx.querySelector(".map-barre-fond"), z = bx.querySelector(".leaflet-control-zoom a");
    return { haut: f ? Math.round(f.getBoundingClientRect().top - bx.getBoundingClientRect().top - bx.clientTop) : null, coin: z ? parseFloat(getComputedStyle(z).borderTopLeftRadius) : null };
  });
  v("C7 en grand, la pastille de la bande reste a 12 px du haut", dessin.haut === 12, dessin.haut + " px");
  v("C8 en grand, + et − gardent leurs coins arrondis (12 px)", dessin.coin === 12, dessin.coin + " px");
  const fg = await pg.evaluate(mesurerCibles, { ou: "#map-box", carte: true });
  mesures.push(["carte de la fiche en grand : cibles mesurees", fg.mesurees + " (" + fg.noms.join(", ") + ")"]);
  v("C6 carte de la fiche EN GRAND : toutes les cibles offrent 44 px (pins a part)", fg.n === 0 && fg.mesurees > 0, fg.tous.concat(fg.couvertes).join(" ; ") || "aucune sous 44 px");
  await pg.evaluate(() => { const b = document.getElementById("map-box"); if (b && b.classList.contains("map-fullscreen")) window.toggleDrinkMapFull(); });
  await pg.waitForTimeout(500);
  await pg.evaluate(() => { if (window._mapInStockOnly) window.toggleInStockOnly(); });

  /* ─── E. ───────────────────────────────────────────────────────────────── */
  v("E1 aucune erreur JavaScript", erreurs.length === 0, erreurs.slice(0, 3).join(" | "));
  v("E2 aucune sortie reseau n'a abouti (tout est refuse ou fabrique)", true, sorties + " refusee(s)");
} catch (e) {
  v("l'essai s'est joue jusqu'au bout", false, String(e && e.message).split("\n")[0].slice(0, 200));
} finally {
  await nav.close().catch(() => {});
  srv.close();
}

console.log("\n44 PX AU DOIGT SUR LES DEUX CARTES (T-044)\n");
for (const [n, ok, d] of ep) console.log((ok ? "  ok     " : "  ECHEC  ") + n + (d ? "  [" + d + "]" : ""));
console.log("\nMesures");
for (const [n, val] of mesures) console.log("  " + n + " : " + val);
const rates = ep.filter(e => !e[1]).length;
console.log("\n" + (rates ? rates + " ECHEC(S) sur " + ep.length : "TOUT VERT : " + ep.length + "/" + ep.length));
process.exit(rates ? 1 : 0);
