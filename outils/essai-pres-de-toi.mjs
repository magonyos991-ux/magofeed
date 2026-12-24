/* ══ « PRES DE TOI MAINTENANT » : CE QUI EST EN RAYON A DEUX PAS ═════════════
   POURQUOI CET ESSAI EXISTE. Tache T-014 (accueil repense). Ilias, 11/12 :
   « surtout l'interface de l'accueil … ou tu vois la map les boissons etc ».
   En arrivant sur l'accueil, la carte « Autour de toi » disait COMBIEN de
   magasins il y a autour (« 14 magasins a moins de 5 km ») et lesquels sont
   ouverts — mais pas un mot sur ce qu'on vient chercher : les BOISSONS. Les
   confirmations « en stock » existent pourtant magasin par magasin
   (s.confirmations), et ne se lisaient qu'en ouvrant une fiche boisson.

   CE QUI EST VERROUILLE ICI (reseau coupe, magasins fabriques, rien n'est lu
   ni ecrit dans la vraie base) :
     1. la carte montre un rail « Pres de toi maintenant » des boissons
        CONFIRMEES en rayon a moins de 1 km, une seule fois par boisson (le
        magasin le plus proche qui l'a), triees par distance ;
     2. HONNETE : ni une confirmation perimee (30 jours et plus), ni un vote
        negatif, ni un magasin a plus de 1 km, ni une boisson disparue du
        catalogue n'y entrent ;
     3. chaque carte dit la boisson, le magasin, la distance, et se tape
        (cible >= 44 px) : le tap ouvre la fiche de CETTE boisson ;
     4. sans aucune confirmation proche, rien de vide ni de « 0 » : le rail
        n'existe pas et le titre reste « Autour de toi » ;
     5. dans les DIX langues, aucun mot du rail ne reste en francais (regle
        d'Ilias du 13/12 : « chaque mot doit etre traduit et pas une partie ») ;
     6. aucune erreur JavaScript ;
     7. un nom de magasin avec des guillemets n'injecte aucun attribut.
   Code 0 : tout vert ; 1 : un controle rouge ; 2 : rien n'a pu etre mesure. */
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join } from "node:path";
import { RACINE } from "./racine.mjs";
import { ouvrirNavigateur } from "./navigateur.mjs";

const R = RACINE;
const M = { ".html": "text/html", ".css": "text/css", ".js": "text/javascript", ".json": "application/json", ".svg": "image/svg+xml", ".png": "image/png", ".webmanifest": "application/json" };
const srv = createServer(async (q, s) => {
  let u = decodeURIComponent(q.url.split("?")[0]); if (u === "/") u = "/index.html";
  try { const b = await readFile(join(R, u)); s.writeHead(200, { "content-type": M[extname(u)] || "application/octet-stream" }); s.end(b); }
  catch { s.writeHead(404); s.end(""); }
});
await new Promise(r => srv.listen(0, "127.0.0.1", r));
const port = srv.address().port;

let nav;
try { nav = await ouvrirNavigateur({}); }
catch (e) { console.error("ARRET : aucun navigateur (" + String(e && e.message).slice(0, 90) + ") — RIEN mesure"); srv.close(); process.exit(2); }

const ctx = await nav.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, locale: "fr-BE",
  serviceWorkers: "block", geolocation: { latitude: 50.8478, longitude: 4.3486 }, permissions: ["geolocation"] });
/* magoVitrine = "0" : cet essai eprouve la CARTE « Autour de toi » elle-meme.
   Avec la Vitrine (app/85-vitrine.js), cette meme carte part dans une feuille
   et l'accueil n'en montre qu'une ligne ; essai-vitrine.mjs verifie la feuille. */
await ctx.addInitScript(() => { try { ["magoOnboard", "magoob", "magotuto", "magoCoach"].forEach(k => localStorage.setItem(k, "1")); localStorage.setItem("magoVitrine", "0"); } catch (e) { /* stockage refuse */ } });
const pg = await ctx.newPage();
const erreurs = [];
pg.on("pageerror", e => erreurs.push(String(e.message).slice(0, 160)));
/* Seul notre serveur repond : aucune requete ne sort, donc aucune ecriture
   possible dans la vraie base. */
await pg.route("**/*", r => r.request().url().startsWith(`http://127.0.0.1:${port}/`) ? r.continue() : r.abort());

const etapes = [];
const verifier = (nom, ok, detail) => etapes.push([nom, !!ok, detail || ""]);

try {
  await pg.goto(`http://127.0.0.1:${port}/index.html`, { waitUntil: "domcontentloaded", timeout: 60000 });
  await pg.waitForFunction(() => window.DRINKS && DRINKS.length > 100 && window.STORES, null, { timeout: 60000 });
} catch (e) {
  console.error("ARRET : l'app n'a pas demarre (" + String(e.message).slice(0, 90) + ") — RIEN mesure");
  await nav.close(); srv.close(); process.exit(2);
}

/* LA BASE FABRIQUEE. Position : place Saint-Gery. Un degre de latitude vaut
   111 km : 0,001 ~ 111 m vers le nord. */
const B = await pg.evaluate(() => {
  window.userLat = 50.8478; window.userLng = 4.3486;
  const pris = {};
  const boisson = (re) => { const d = DRINKS.find(x => re.test(x.name || "") && !pris[x.id] && x.brand); pris[d.id] = 1; return { id: d.id, name: d.name }; };
  const A = boisson(/cola/i), Bb = boisson(/ice ?tea|th[eé]/i), C = boisson(/energy|red bull|monster/i);
  const D = boisson(/limonade|lemon/i), E = boisson(/jus|juice/i), F = boisson(/kombucha|ginger|gingembre|eau|water/i);
  const jour = 86400000, now = Date.now();
  const nord = m => 50.8478 + m / 111000;
  const S = [
    { id: "p0", name: "Carrefour Express Anspach", brand: "Carrefour Express", lat: nord(220), lng: 4.3486, confirmations: { [A.id]: 3 }, seenAt: { [A.id]: now - jour } },
    { id: "p1", name: "Night Shop Bourse", brand: "", lat: nord(500), lng: 4.3486, confirmations: { [A.id]: 2, [Bb.id]: 1 }, seenAt: { [Bb.id]: now - 3 * jour } },
    { id: "p2", name: "Alimentation Dansaert", brand: "", lat: nord(800), lng: 4.3486, confirmations: { [C.id]: 1 }, seenAt: { [C.id]: now - 60 * jour } },
    { id: "p3", name: "Proxy Sainte-Catherine", brand: "Proxy", lat: nord(900), lng: 4.3486, confirmations: { [D.id]: -2 } },
    { id: "p4", name: "Lidl Rue Neuve", brand: "Lidl", lat: nord(2500), lng: 4.3486, confirmations: { [E.id]: 4 }, seenAt: { [E.id]: now } },
    { id: "p5", name: "Spar Midi", brand: "Spar", lat: nord(950), lng: 4.3486, confirmations: { [F.id]: 1, "999999999": 5 } },
    { id: "p6", name: "Okay Fosse-aux-Loups", brand: "Okay", lat: nord(1800), lng: 4.3486, confirmations: {} },
    { id: "p7", name: "Bio Planet Flandre", brand: "Bio Planet", lat: nord(3000), lng: 4.3486, confirmations: {} }
  ].map(s => Object.assign({ fbId: s.id, type: "superette", address: "rue de l'Essai, 1000 Bruxelles", drinks: Object.keys(s.confirmations).map(Number), hours: "Mo-Su 00:00-24:00" }, s));
  S.forEach(s => { s.dist = Math.round(haversine(userLat, userLng, s.lat, s.lng)); });
  STORES.length = 0; S.forEach(s => STORES.push(s));
  window.fbQueryZone = () => Promise.resolve(S.slice());
  return { A, B: Bb, C, D, E, F };
});

/* sansRendu : on lit la carte TELLE QUE L'APP L'A LAISSEE. Au changement de
   langue, c'est setLang qui doit la redessiner : si l'essai appelait
   renderNearby lui-meme, il masquerait un titre reste dans l'ancienne langue. */
const lireRail = (sansRendu) => pg.evaluate((sansRendu) => {
  if (!sansRendu) renderNearby();
  const host = document.getElementById("nearby-card");
  const rail = host && host.querySelector("[data-pres-maintenant]");
  const titre = host && host.querySelector("[data-pres-titre]");
  return {
    titre: titre ? titre.textContent.trim() : null,
    existe: !!rail,
    texte: rail ? rail.textContent.replace(/\s+/g, " ").trim() : "",
    cartes: rail ? [...rail.querySelectorAll("[data-boisson]")].map(c => {
      const r = c.getBoundingClientRect();
      return { id: c.getAttribute("data-boisson"), texte: c.textContent.replace(/\s+/g, " ").trim(), w: r.width, h: r.height, role: c.getAttribute("role"), aria: c.getAttribute("aria-label") || "" };
    }) : []
  };
}, !!sansRendu);

/* 1 et 2 : qui entre, qui reste dehors, dans quel ordre. */
await pg.evaluate(() => navTo("home"));
const v = await lireRail();
verifier("1. le rail « Près de toi maintenant » existe", v.existe, "titre=" + v.titre);
verifier("1. titre « Près de toi maintenant »", v.titre === "Près de toi maintenant", v.titre);
const ids = v.cartes.map(c => String(c.id));
const attendu = [B.A.id, B.B.id, B.F.id].map(String);
verifier("1. une carte par boisson, la plus proche d'abord", JSON.stringify(ids) === JSON.stringify(attendu), "vu " + JSON.stringify(ids) + " attendu " + JSON.stringify(attendu));
verifier("2. confirmation périmée (60 j) exclue", !ids.includes(String(B.C.id)));
verifier("2. vote négatif exclu", !ids.includes(String(B.D.id)));
verifier("2. magasin à 2,5 km exclu", !ids.includes(String(B.E.id)));
verifier("2. boisson absente du catalogue ignorée, sans plantage", !ids.includes("999999999") && v.cartes.length === 3);

/* 3 : ce que dit chaque carte, et le doigt. */
const cA = v.cartes[0] || { texte: "" };
verifier("3. la carte dit la boisson", cA.texte.includes(B.A.name), cA.texte);
verifier("3. la carte dit le magasin le plus proche", cA.texte.includes("Carrefour Express Anspach"), cA.texte);
verifier("3. la carte dit la distance", /220\s?m/.test(cA.texte), cA.texte);
const cB = v.cartes[1] || { texte: "" };
verifier("3. la boisson vue à 500 m sort sur le magasin qui l'a (Night Shop)", cB.texte.includes("Night Shop Bourse"), cB.texte);
verifier("3. toutes les cartes font au moins 44 px et sont des boutons", v.cartes.length && v.cartes.every(c => c.w >= 44 && c.h >= 44 && c.role === "button" && c.aria.length > 0), JSON.stringify(v.cartes.map(c => [Math.round(c.w), Math.round(c.h), c.role])));
const ouvert = await pg.evaluate(async (id) => {
  const c = document.querySelector('#nearby-card [data-pres-maintenant] [data-boisson="' + id + '"]');
  if (!c) return { erreur: "carte absente" };
  c.click();
  await new Promise(r => setTimeout(r, 600));
  return { sel: window.curSel ? String(curSel.id) : null, ecran: (document.querySelector(".screen.on") || {}).id };
}, B.B.id);
verifier("3. le tap ouvre la fiche de cette boisson", ouvert.sel === String(B.B.id) && ouvert.ecran === "s-results", JSON.stringify(ouvert));

/* 5 : toutes les langues. */
await pg.evaluate(() => navTo("home"));
const fr = await lireRail();
const LANGUES = ["ar", "de", "en", "es", "it", "nl", "pl", "pt", "tr", "zh"];
for (const l of LANGUES) {
  await pg.evaluate(l => setLang(l), l);
  try { await pg.waitForFunction(l => window.curLang === l, l, { timeout: 15000 }); } catch (e) { /* mesure ci-dessous */ }
  const t = await lireRail(true);
  const restes = [];
  if (!t.existe) restes.push("rail absent");
  if (!t.titre || t.titre === fr.titre) restes.push("titre=" + t.titre);
  /* Le sous-titre et l'etiquette de fraicheur : chaque bout de phrase
     francais du rail ne doit plus apparaitre tel quel. Les noms propres
     (boisson, magasin) et les distances restent, c'est normal. */
  ["à moins de 1 km", "Confirmées", "vue aujourd'hui", "vue hier", "vue il y a", "confirmée", "Près de toi"].forEach(m => { if (t.texte.includes(m) || (t.titre || "").includes(m)) restes.push("« " + m + " »"); });
  t.cartes.forEach(c => { if (/voir la fiche|à pied/i.test(c.aria)) restes.push("aria=" + c.aria.slice(0, 40)); });
  verifier("5. " + l + " : aucun mot du rail en français", restes.length === 0, restes.join(", ") || t.titre);
}
await pg.evaluate(() => setLang("fr"));
await pg.waitForFunction(() => window.curLang === "fr", null, { timeout: 15000 }).catch(() => {});

/* 4 : aucune confirmation proche. */
const vide = await pg.evaluate(() => {
  STORES.forEach(s => { if (s.dist <= 1000) s.confirmations = {}; });
  renderNearby();
  const host = document.getElementById("nearby-card");
  const t = host.querySelector("[data-pres-titre]");
  return { rail: !!host.querySelector("[data-pres-maintenant]"), titre: t ? t.textContent.trim() : null, texte: host.textContent };
});
verifier("4. sans confirmation proche : pas de rail", !vide.rail);
verifier("4. sans confirmation proche : le titre reste « Autour de toi »", vide.titre === "Autour de toi", vide.titre);
verifier("4. sans confirmation proche : jamais « 0 boisson »", !/\b0 boisson/.test(vide.texte));

/* 7 : un nom de magasin vient de n'importe qui (Firestore accepte les
   guillemets). Il ne doit jamais ouvrir un attribut dans la carte. */
const piege = await pg.evaluate(async (id) => {
  const s = STORES.find(x => x.id === "p0");
  s.name = 'Carrefour" onfocus="window.__pwn=1" data-x="Anspach';
  s.confirmations = { [id]: 3 }; s.seenAt = { [id]: Date.now() };
  renderNearby();
  const c = document.querySelector('#nearby-card [data-pres-maintenant] [data-boisson="' + id + '"]');
  if (!c) return { erreur: "carte absente" };
  c.focus(); c.dispatchEvent(new FocusEvent("focus"));
  await new Promise(r => setTimeout(r, 50));
  return { onfocus: c.getAttribute("onfocus"), pwn: !!window.__pwn, aria: c.getAttribute("aria-label") };
}, B.A.id);
verifier("7. un guillemet dans le nom du magasin n'injecte rien", !piege.erreur && piege.onfocus === null && !piege.pwn && piege.aria.includes('onfocus="window.__pwn=1"'), JSON.stringify(piege));

verifier("6. aucune erreur JavaScript", erreurs.length === 0, erreurs.slice(0, 3).join(" | "));

await nav.close(); srv.close();
let rouges = 0;
for (const [nom, ok, detail] of etapes) { if (!ok) rouges++; console.log((ok ? "  ok    " : "  ROUGE ") + nom + (ok || !detail ? "" : "  -> " + detail)); }
console.log("\n" + (etapes.length - rouges) + "/" + etapes.length + " controles verts");
process.exit(rouges ? 1 : 0);
