/* © 2026 Magofeed — Tous droits réservés / All rights reserved. */

/* ══ LE DESSIN DES BOISSONS SANS PHOTO OFFICIELLE SE LIT-IL ? ═════════════
   DEMANDE D'ILIAS (11/12/2026) : « les images de boissons qui n'ont pas de
   photo officiel ». Tâche T-016 du pilotage.

   CE QUI A ETE MESURE LE 18/12/2026, AVANT LE CORRECTIF. Sur 4 450 boissons,
   443 n'ont pas de photo dans le catalogue et 272 d'entre elles tombent sur
   le gabarit « generique » de data/drinkart.js (les autres ont un gabarit de
   marque). Ce gabarit dessinait :
     - une canette de 96 unites de large sur 360 : dans la carte de boisson
       (138 px de haut), le nom de marque sortait a 4 a 7 px — illisible ;
     - les eaux (Spa, St-Yorre, Bru...) en canette rouge ou bleue ;
     - « 33cl » ecrit sur TOUTE canette, quel que soit le format du catalogue ;
     - le parfum en couleur derivee du parfum, parfois sous le contraste AA
       sur l'etiquette blanche, et le volume en clair sur le corps colore ;
     - en police systeme, pas en Space Grotesk.

   CE QUE CET ESSAI VERROUILLE, sur CHACUNE des boissons concernees (pas un
   exemple — regle d'Ilias du 13/12 : « ça doit marcher partout ») :
     1. le nom de marque fait au moins 10 px dans une carte de boisson ;
     2. aucun texte ne sort du dessin ni n'en chevauche un autre ;
     3. la forme suit le produit : brique pour jus et laits, bouteille pour
        eaux, sports et thes glaces, canette fine pour energie et cafe,
        et toujours le format du catalogue quand il en donne un ;
     4. le volume ecrit est celui du catalogue ;
     5. tout texte est sur l'etiquette blanche avec un contraste AA (4,5) ;
     6. police Space Grotesk ;
     7. jamais deux boissons avec le meme dessin ; ni NaN ni undefined ;
     8. les gabarits de MARQUE ne bougent pas d'un caractere (hors champ) ;
     9. dans la VRAIE app (reseau coupe) : vignette de liste, carte de
        boisson et visionneuse posent ce dessin, marque lisible, 0 erreur JS.

   Aucun fichier du depot n'est modifie. Aucun reseau sortant. */

import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { readFileSync, existsSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { extname, join } from "node:path";
import { RACINE as R } from "./racine.mjs";
import { ouvrirNavigateur } from "./navigateur.mjs";

let ok = 0, rouge = 0;
const dit = (bon, quoi) => { if (bon) { ok++; console.log("  ok    " + quoi); } else { rouge++; console.log("  ROUGE " + quoi); } };

/* ── 0. Le gabarit de marque ne doit pas bouger : comparaison de source ──
   Le chantier ne touche QUE le generique. Si origin/main n'est pas lisible
   (copie sans historique), on le dit au lieu de pretendre avoir verifie. */
function gabarits(src) {
  const morceaux = {}; const re = /\/\* ── art_([a-z0-9-]+)\.js ── \*\//g;
  let m, prec = null, debut = 0;
  while ((m = re.exec(src))) { if (prec) morceaux[prec] = src.slice(debut, m.index); prec = m[1]; debut = m.index; }
  if (prec) morceaux[prec] = src.slice(debut);
  return morceaux;
}
const artIci = readFileSync(join(R, "data/drinkart.js"), "utf8");
let artBase = null;
try { artBase = execFileSync("git", ["-C", R, "show", "origin/main:data/drinkart.js"], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"], maxBuffer: 1 << 26 }); } catch (e) { artBase = null; }
if (artBase) {
  /* La contenance ecrite est mise de cote : depuis le 31/12/2026 elle suit la
     fiche (clEcrit) au lieu d'un « 33cl » ecrit en dur. Le dessin, lui, ne bouge pas. */
  const sansVolume = (t) => t.replace(/var cl=[^\n]*/g, "var cl;").replace(/>(?:\d+cl|'\+clEcrit\(d,'cl'\)\+')</g, ">VOL<");
  const a = gabarits(sansVolume(artIci)), b = gabarits(sansVolume(artBase));
  const bouges = Object.keys(b).filter((k) => k !== "generique" && a[k] !== b[k]);
  dit(bouges.length === 0 && Object.keys(b).length === Object.keys(a).length,
    "gabarits de marque identiques a origin/main (" + (Object.keys(b).length - 1) + " gabarits" + (bouges.length ? ", bouges : " + bouges.join(", ") : "") + ")");
} else console.log("  --    gabarits de marque : origin/main illisible ici, NON MESURE");

/* ── serveur local + navigateur, reseau coupe ── */
const M = { ".html": "text/html", ".css": "text/css", ".js": "text/javascript", ".json": "application/json", ".svg": "image/svg+xml", ".png": "image/png", ".woff2": "font/woff2" };
const srv = createServer(async (q, s) => {
  let u = decodeURIComponent(q.url.split("?")[0]); if (u === "/") u = "/index.html";
  try { const b = await readFile(join(R, u)); s.writeHead(200, { "content-type": M[extname(u)] || "application/octet-stream" }); s.end(b); }
  catch { s.writeHead(404); s.end(""); }
});
await new Promise((r) => srv.listen(0, r));
const port = srv.address().port;
const LOCAL = `http://127.0.0.1:${port}/`;
let nav;
try { nav = await ouvrirNavigateur({}); }
catch (e) { console.error("ARRET : aucun navigateur utilisable — cet essai n'a RIEN mesure"); srv.close(); process.exit(2); }
let refusees = 0;
const erreurs = [];
async function page(vp) {
  const pg = await nav.newPage({ viewport: vp || { width: 390, height: 844 } });
  pg.on("pageerror", (e) => erreurs.push(String(e.message).slice(0, 140)));
  await pg.route("**/*", (r) => { if (r.request().url().startsWith(LOCAL)) return r.continue(); refusees++; return r.abort(); });
  return pg;
}

/* ── 1. Banc : chaque boisson concernee, dessinee seule ── */
const banc = await page({ width: 900, height: 900 });
/* La police maison, servie en local si elle est installee (comme les captures) ;
   sinon police de repli : les textes doivent tenir QUAND MEME (textLength). */
const fonte = existsSync(join(R, "node_modules/@fontsource/space-grotesk/files/space-grotesk-latin-700-normal.woff2"))
  ? [500, 600, 700].map((p) => "@font-face{font-family:'Space Grotesk';font-weight:" + p + ";font-display:block;src:url(" + LOCAL + "node_modules/@fontsource/space-grotesk/files/space-grotesk-latin-" + p + "-normal.woff2) format('woff2')}").join("") : "";
console.log("  police : " + (fonte ? "Space Grotesk locale" : "police de repli (Space Grotesk non installee)"));
await banc.setContent(`<!doctype html><meta charset=utf-8><link rel=stylesheet href="${LOCAL}app.css"><style>${fonte}</style><body style="margin:0;background:#f4f2ee">
<script src="${LOCAL}data/drinks.js"></script><script src="${LOCAL}data/drinkart.js"></script>`);
await banc.evaluate(() => document.fonts && document.fonts.load("700 20px 'Space Grotesk'")).catch(() => {});
await banc.waitForFunction(() => window.DRINKS && window.artPourBoisson, null, { timeout: 20000 });

const res = await banc.evaluate(() => {
  function n(s) { return String(s || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, ""); }
  function lum(h) { h = String(h).replace("#", ""); if (h.length === 3) h = h.replace(/./g, (x) => x + x);
    const c = [0, 2, 4].map((i) => parseInt(h.substr(i, 2), 16) / 255).map((v) => v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4));
    return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; }
  function contraste(a, b) { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); }
  const L = DRINKS.filter((d) => { const b = n(d.brand); return !d.img && !ART[b] && b !== "hata kosen" && b !== "sangaria"; });
  /* Une decouverte de la communaute : identifiant texte, pas de format. */
  L.push({ id: "disc8fQk2", name: "Kombucha Maison Gingembre", brand: "Kombucha Maison", color: "#f1c40f", cat: "Autre" });
  const out = { n: L.length, petits: [], debords: [], chevauche: [], forme: [], volume: [], contr: [], police: [], coupes: [], horsEtiquette: [], nan: [], doublons: 0, exemples: {} };
  const vus = {};
  /* La carte de boisson TELLE QUE L'APP LA POSE (grille de deux colonnes a
     390 px, .dcard-photo de 138 px, enveloppe de drinkCardPhotoHTML) : le
     dessin y prend toute la largeur et l'app n'en montre que le milieu. C'est
     la que le nom doit se lire. */
  const carte = document.createElement("div");
  carte.className = "dcard"; carte.style.width = "175px";
  carte.innerHTML = '<div class="dcard-photo"><div id="env" style="position:absolute;inset:0;display:flex;align-items:center;justify-content:center;background:#fff;padding:8%"></div></div>';
  document.body.appendChild(carte);
  const env = carte.querySelector("#env"), photo = carte.querySelector(".dcard-photo");
  for (const d of L) {
    const svg = artPourBoisson(d) || "";
    const cle = svg.replace(/id="[^"]*"|url\(#[^)]*\)/g, "");
    if (vus[cle]) out.doublons++; vus[cle] = 1;
    if (/NaN|undefined/.test(svg)) out.nan.push(d.name);
    if (!/Space Grotesk/.test(svg)) out.police.push(d.name);
    env.innerHTML = svg;
    const s = env.querySelector("svg"); if (!s) { out.petits.push(d.name + " (aucun dessin)"); continue; }
    const sr = s.getBoundingClientRect(); const ech = Math.min(sr.width / 240, sr.height / 360);
    const pr = photo.getBoundingClientRect();
    const textes = [...s.querySelectorAll("text")];
    const tailleMax = Math.max(0, ...textes.map((t) => parseFloat(t.getAttribute("font-size") || "0")));
    if (tailleMax * ech < 10) out.petits.push(d.name + " " + (tailleMax * ech).toFixed(1) + "px");
    textes.forEach((t) => { const r = t.getBoundingClientRect();
      if (r.top < pr.top - 0.5 || r.bottom > pr.bottom + 0.5 || r.left < pr.left - 0.5 || r.right > pr.right + 0.5) out.coupes.push(d.name + " « " + t.textContent + " »"); });
    /* le texte tient dans l'etiquette blanche (rectangle marque data-etiquette) */
    const et = s.querySelector("[data-etiquette]");
    if (!et) out.horsEtiquette.push(d.name + " (pas d'etiquette)");
    else { const e = et.getBBox(); textes.forEach((t) => { const b = t.getBBox();
      if (b.x < e.x - 0.5 || b.x + b.width > e.x + e.width + 0.5 || b.y < e.y - 0.5 || b.y + b.height > e.y + e.height + 0.5) out.horsEtiquette.push(d.name + " « " + t.textContent + " »"); }); }
    /* 2. debordement et chevauchement, en unites du dessin */
    const bb = textes.map((t) => t.getBBox());
    bb.forEach((b, i) => { if (b.x < 0 || b.y < 0 || b.x + b.width > 240 || b.y + b.height > 360) out.debords.push(d.name + " « " + textes[i].textContent + " »"); });
    for (let i = 0; i < bb.length; i++) for (let j = i + 1; j < bb.length; j++) {
      const a = bb[i], b = bb[j];
      const ix = Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x), iy = Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y);
      if (ix > 1 && iy > 1) out.chevauche.push(d.name + " « " + textes[i].textContent + " » / « " + textes[j].textContent + " »");
    }
    /* 3. forme */
    const f0 = d.formats && d.formats[0] || {};
    const forme = s.getAttribute("data-forme") || "(aucune)";
    let attendu = null;
    if (f0.type === "brique") attendu = /^brique$/;
    else if (f0.type === "bouteille") attendu = /^bouteille/;
    else if (f0.type === "canette") attendu = /^canette/;
    else if (d.cat === "Jus" || d.cat === "Lacté") attendu = /^brique$/;
    else if (d.cat === "Eau" || d.cat === "Sport" || d.cat === "Ice Tea") attendu = /^bouteille/;
    else if (d.cat === "Energy" || d.cat === "Café") attendu = /^canette-fine$/;
    else attendu = /^canette$/;
    if (!attendu.test(forme)) out.forme.push(d.name + " [" + (f0.type || d.cat) + " → " + forme + "]");
    out.exemples[forme] = (out.exemples[forme] || 0) + 1;
    /* 4. volume */
    if (f0.cl) { const txt = textes.map((t) => t.textContent).join(" | ");
      if (!new RegExp("(^|\\D)" + String(f0.cl).replace(".", "[.,]") + " ?cl", "i").test(txt)) out.volume.push(d.name + " (catalogue " + f0.cl + " cl, dessin : " + (txt.match(/\d+[.,]?\d* ?cl/i) || ["rien"])[0] + ")"); }
    /* 5. contraste : tout texte est pose sur l'etiquette blanche */
    textes.forEach((t) => { const f = t.getAttribute("fill") || "#000"; if (!/^#[0-9a-f]{3,6}$/i.test(f) || contraste(f, "#ffffff") < 4.5) out.contr.push(d.name + " « " + t.textContent + " » " + f); });
  }
  return out;
});

const peu = (l) => l.length + (l.length ? " — ex. " + l.slice(0, 3).join(" ; ") : "");
console.log("\n  " + res.n + " boissons dessinees par le gabarit generique (dont 1 decouverte de la communaute)");
console.log("  formes : " + JSON.stringify(res.exemples));
dit(res.n > 200, "le banc couvre bien les boissons sans photo (" + res.n + ")");
dit(res.petits.length === 0, "1. marque lisible (>= 10 px) dans une carte de boisson : trop petites " + peu(res.petits));
dit(res.coupes.length === 0, "1b. tout le texte est visible dans la carte (rien de coupe par le cadre) : coupes " + peu(res.coupes));
dit(res.horsEtiquette.length === 0, "2c. chaque texte tient dans l'etiquette blanche : dehors " + peu(res.horsEtiquette));
dit(res.debords.length === 0, "2a. aucun texte hors du dessin : " + peu(res.debords));
dit(res.chevauche.length === 0, "2b. aucun texte sur un autre : " + peu(res.chevauche));
dit(res.forme.length === 0, "3. la forme suit le produit (format du catalogue, sinon categorie) : fausses " + peu(res.forme));
dit(res.volume.length === 0, "4. le volume ecrit est celui du catalogue : faux " + peu(res.volume));
dit(res.contr.length === 0, "5. tout texte en contraste AA sur l'etiquette blanche : sous 4,5 " + peu(res.contr));
dit(res.police.length === 0, "6. police Space Grotesk : sans " + peu(res.police));
dit(res.doublons === 0, "7a. jamais deux boissons avec le meme dessin : " + res.doublons + " doublon(s)");
dit(res.nan.length === 0, "7b. ni NaN ni undefined dans le dessin : " + peu(res.nan));
await banc.close();

/* ── 9. Dans la vraie app : les trois endroits qui montrent le dessin ── */
const pg = await page({ width: 390, height: 844 });
await pg.addInitScript(() => { try { ["magoOnboard", "magoob", "magotuto", "magoCoach"].forEach((k) => localStorage.setItem(k, "1")); } catch (e) {} });
await pg.goto(LOCAL + "index.html", { waitUntil: "domcontentloaded" });
await pg.waitForFunction(() => window.DRINKS && DRINKS.length > 100 && window.artPourBoisson && typeof drinkIconHTML === "function", null, { timeout: 40000 });
const app = await pg.evaluate(() => {
  const d = DRINKS.find((x) => x.name === "Spa Touch Citron") || DRINKS.find((x) => x.brand === "Spa" && !x.img);
  const out = { nom: d && d.name };
  if (!d) return out;
  const hote = document.createElement("div"); hote.style.cssText = "position:fixed;left:0;top:0;z-index:99999;background:#fff";
  hote.innerHTML = '<div class="rphoto" id="z1"></div><div class="dcard" style="width:170px"><div class="dcard-photo" id="z2"></div></div>';
  document.body.appendChild(hote);
  document.getElementById("z1").innerHTML = drinkIconHTML(d);
  document.getElementById("z2").innerHTML = drinkCardPhotoHTML(d);
  function mesure(el) { const s = el && el.querySelector("svg"); if (!s) return null;
    const r = s.getBoundingClientRect(); const ech = Math.min(r.width / 240, r.height / 360);
    const t = Math.max(0, ...[...s.querySelectorAll("text")].map((x) => parseFloat(x.getAttribute("font-size") || 0)));
    return { forme: s.getAttribute("data-forme"), marque: +(t * ech).toFixed(1) }; }
  out.liste = mesure(document.getElementById("z1"));
  out.carte = mesure(document.getElementById("z2"));
  try { _zoomSansPhoto(d); out.zoom = mesure(document.getElementById("img-zoom-art")); } catch (e) { out.zoom = "erreur " + e.message; }
  hote.remove();
  return out;
});
console.log("\n  dans l'app, « " + app.nom + " » : " + JSON.stringify({ liste: app.liste, carte: app.carte, zoom: app.zoom }));
dit(app.liste && /^bouteille/.test(app.liste.forme || ""), "9a. vignette de liste : le dessin generique (bouteille pour une eau)");
dit(app.carte && app.carte.forme && app.carte.marque >= 10, "9b. carte de boisson : marque a " + (app.carte && app.carte.marque) + " px (>= 10)");
dit(app.zoom && app.zoom.forme, "9c. visionneuse sans photo : le meme dessin");
dit(erreurs.length === 0, "9d. 0 erreur JavaScript" + (erreurs.length ? " : " + erreurs.slice(0, 3).join(" | ") : ""));

await nav.close(); srv.close();
console.log("\n  (requetes vers l'exterieur refusees : " + refusees + ")");
console.log("\n" + (rouge ? "ECHEC : " + rouge + " rouge(s), " + ok + " ok" : "VERT : " + ok + "/" + ok));
process.exit(rouge ? 1 : 0);
