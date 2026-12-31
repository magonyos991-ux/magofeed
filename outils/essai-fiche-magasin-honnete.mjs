/* ══ FICHE D'UN MAGASIN INCONNU : ON NE DIT PAS « 497 RÉFÉRENCÉES » (T-043) ══
   POURQUOI CE FICHIER EXISTE. Tour des etats du 23/12/2026 (pilotage/ETATS.md,
   E6) : un night shop dont personne n'a jamais rien signale affichait
   « Boissons 497 · 497 référencées » et une liste « À confirmer ». La liste est
   VOULUE (HISTORIQUE.md : « Un rayon probable n'est jamais un stock » ;
   rayonAppliquer la recopie dans la fiche pour qu'on puisse dire « tu l'as
   sans doute, confirme-le »). Le mot, lui, mentait : « référencées » laisse
   croire que le magasin a ces 497 boissons, alors que personne ne les y a vues.

   CE QUE CET ESSAI JOUE (base fabriquee, aucun reseau hors serveur local) :
     1. night shop sans aucun signalement : le compte ne dit plus
        « référencée(s) », il dit « à confirmer » ; une phrase visible dit que
        personne n'a encore rien signale ici ; la liste a confirmer reste la
        (c'est elle qui permet d'aider) ;
     2. le meme magasin avec deux boissons vues : « 2 vues ici · N à confirmer »,
        et plus la phrase « personne » (ce serait faux) ;
     3. la feuille de la carte (openStoreSheet) dit la meme chose que la fiche ;
     4. en anglais : aucun mot francais de ces phrases ne reste ;
     5. un magasin sans rayon ni boisson garde « Aucune boisson répertoriée » ;
     6. solde revenu a 0 alors que quelqu'un a dit « absente » : pas de
        « personne n'a rien signale » (fiche et feuille) ;
     7. seulement des ruptures : un compte, jamais une ligne vide ;
     8. le texte de partage du magasin (controle) : ne compte que les vues.
   Usage : node outils/essai-fiche-magasin-honnete.mjs */
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join } from "node:path";
import { RACINE } from "./racine.mjs";
import { ouvrirNavigateur } from "./navigateur.mjs";

const R = process.env.MAGO_RACINE || RACINE;
const M = { ".html": "text/html", ".css": "text/css", ".js": "text/javascript", ".json": "application/json", ".svg": "image/svg+xml", ".png": "image/png", ".webp": "image/webp" };
const srv = createServer(async (q, s) => {
  let u = decodeURIComponent(q.url.split("?")[0]); if (u === "/") u = "/index.html";
  try { const b = await readFile(join(R, u)); s.writeHead(200, { "content-type": M[extname(u)] || "application/octet-stream" }); s.end(b); }
  catch { s.writeHead(404); s.end(""); }
});
await new Promise(r => srv.listen(0, "127.0.0.1", r));
const port = srv.address().port;

let ok = 0, ko = 0;
function verifier(nom, cond, detail) {
  if (cond) { ok++; console.log("  OK     " + nom); }
  else { ko++; console.log("  ECHEC  " + nom + (detail ? "  — " + detail : "")); }
}

function preparer() {
  try {
    ["magoOnboard", "magoob", "magotuto"].forEach(k => localStorage.setItem(k, "1"));
    const vues = {}; ["home", "search", "scan", "results", "discover", "profile", "settings", "storedetail", "map", "explore", "rewards"].forEach(k => { vues[k] = 1; });
    localStorage.setItem("magoCoach", JSON.stringify(vues));
  } catch (e) { /* stockage refuse */ }
}

/* Trois magasins : un night shop inconnu, le meme avec deux boissons vues, et
   un lieu sans type ni enseigne (aucun rayon probable). */
function poserBase() {
  window.userLat = 50.8478; window.userLng = 4.3486;
  try { if (window.hideCoach) hideCoach(); } catch (e) { /* version sans */ }
  const base = { brand: "", address: "1 rue de l'Essai, 1000 Bruxelles", lat: 50.848, lng: 4.349, hours: "Mo-Su 08:00-22:00", dist: 120 };
  const S = [
    Object.assign({ id: "h1", fbId: "h1", name: "Night Shop Essai", type: "nightshop", drinks: [], confirmations: {} }, base),
    Object.assign({ id: "h2", fbId: "h2", name: "Night Shop Vu", type: "nightshop", drinks: [], confirmations: {} }, base),
    Object.assign({ id: "h3", fbId: "h3", name: "Lieu Sans Type", type: "", drinks: [], confirmations: {} }, base),
    /* Quelqu'un a parle, mais le solde est revenu a 0 (+1 puis -1) : la ligne
       dit « absente », l'en-tete ne doit pas dire « personne » (controle). */
    Object.assign({ id: "h4", fbId: "h4", name: "Night Shop Zero", type: "nightshop", drinks: [], confirmations: {}, absentAt: {}, absentBy: {} }, base),
    /* Seulement des ruptures : jamais un compte vide. */
    Object.assign({ id: "h5", fbId: "h5", name: "Lieu Ruptures", type: "", drinks: [], confirmations: {} }, base)
  ];
  window.STORES.length = 0; S.forEach(s => window.STORES.push(s));
  /* Deux boissons du rayon probable du night shop, vues par quelqu'un. */
  const ids = (window.rayonProbableIds ? window.rayonProbableIds(S[1]) : []).slice(0, 2);
  ids.forEach(id => { S[1].drinks.push(id); S[1].confirmations[id] = 2; });
  window.__vues = ids.length;
  const z = (window.rayonProbableIds ? window.rayonProbableIds(S[3]) : [])[0];
  S[3].drinks.push(z); S[3].confirmations[z] = 0; S[3].absentAt[z] = Date.now() - 3600000; S[3].absentBy[z] = "Testeur";
  const r = DRINKS.slice(0, 2).map(d => d.id);
  r.forEach(id => { S[4].drinks.push(id); S[4].confirmations[id] = -1; });
  window.fbQueryZone = function () { return Promise.resolve(S.map(s => Object.assign({}, s))); };
}

function lireFiche() {
  const vis = (el) => {
    if (!el) return false;
    const cs = getComputedStyle(el);
    if (cs.display === "none" || cs.visibility === "hidden" || Number(cs.opacity) === 0) return false;
    const b = el.getBoundingClientRect(); return b.width > 0 && b.height > 0;
  };
  const liste = document.getElementById("sd-drink-list");
  const lignes = liste ? liste.querySelectorAll(".store-card").length : 0;
  const zone = document.getElementById("sd-ancre-boissons");
  const textesVisibles = [zone, liste].filter(Boolean).map(el => Array.from(el.querySelectorAll("*")).filter(x => x.children.length === 0 && vis(x)).map(x => x.textContent).join(" | ")).join(" | ");
  return {
    compte: (document.getElementById("sd-drink-count") || {}).textContent || "",
    lignes,
    aConfirmer: liste ? Array.from(liste.querySelectorAll(".sd-stat.todo")).length : 0,
    personne: /Personne n.a encore rien signal|Nobody has reported anything here yet/i.test(textesVisibles),
    textes: textesVisibles.slice(0, 400)
  };
}

const nav = await ouvrirNavigateur({});
async function page(langue) {
  const ctx = await nav.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: "block", locale: "fr-BE", timezoneId: "Europe/Brussels",
    geolocation: { latitude: 50.8478, longitude: 4.3486 }, permissions: ["geolocation"] });
  await ctx.addInitScript(preparer);
  if (langue) await ctx.addInitScript((l) => { try { localStorage.setItem("magolang", l); } catch (e) { /* refuse */ } }, langue);
  await ctx.route("**/*", r => r.request().url().startsWith(`http://127.0.0.1:${port}/`) ? r.continue() : r.abort());
  const pg = await ctx.newPage();
  const erreurs = [];
  pg.on("pageerror", e => erreurs.push(String(e.message).slice(0, 160)));
  await pg.goto(`http://127.0.0.1:${port}/index.html`, { waitUntil: "load", timeout: 60000 });
  await pg.waitForFunction(() => window.DRINKS && DRINKS.length > 100 && window.STORES, null, { timeout: 60000 });
  await pg.evaluate(poserBase);
  if (langue) await pg.evaluate((l) => { try { if (window.setLang) setLang(l); else if (window.changerLangue) changerLangue(l); } catch (e) { /* version sans */ } }, langue);
  return { ctx, pg, erreurs };
}
async function ouvrir(pg, id) {
  await pg.evaluate((i) => openStoreDetail(i), id);
  await pg.waitForTimeout(900);
  return pg.evaluate(lireFiche);
}

try {
  {
    const { ctx, pg, erreurs } = await page();
    const a = await ouvrir(pg, "h1");
    console.log("  (mesure) h1 : « " + a.compte + " », " + a.lignes + " lignes, " + a.aConfirmer + " « À confirmer »");
    verifier("1. magasin inconnu : le compte ne dit pas « référencée(s) »", a.compte && !/r[ée]f[ée]renc/i.test(a.compte), "« " + a.compte + " »");
    verifier("1b. il dit « à confirmer »", /à confirmer/.test(a.compte), "« " + a.compte + " »");
    verifier("1c. une phrase visible dit que personne n'a encore rien signale ici", a.personne, a.textes.slice(0, 160));
    verifier("1d. la liste a confirmer reste (on peut aider)", a.lignes > 0 && a.aConfirmer === a.lignes, a.lignes + " lignes, " + a.aConfirmer + " a confirmer");

    const b = await ouvrir(pg, "h2");
    const vues = await pg.evaluate(() => window.__vues);
    console.log("  (mesure) h2 : « " + b.compte + " » (" + vues + " vues posees)");
    verifier("2. deux boissons vues : « " + vues + " vues ici » dans le compte", vues === 2 && new RegExp("^" + vues + " vues ici").test(b.compte), "« " + b.compte + " »");
    verifier("2b. et le reste « à confirmer »", /· \d+ à confirmer$/.test(b.compte), "« " + b.compte + " »");
    verifier("2c. plus de phrase « personne n'a rien signale »", !b.personne, b.textes.slice(0, 160));

    const c = await ouvrir(pg, "h3");
    verifier("5. sans rayon ni boisson : « Aucune boisson répertoriée »", /Aucune boisson répertoriée/.test(c.textes) && !c.personne, c.textes.slice(0, 160) + " / compte « " + c.compte + " »");

    const z = await ouvrir(pg, "h4");
    console.log("  (mesure) h4 (solde revenu a 0) : « " + z.compte + " »");
    verifier("6. solde revenu a 0 mais quelqu'un a parle : pas de « personne n'a rien signale »", !z.personne && !/r[ée]f[ée]renc/i.test(z.compte), z.textes.slice(0, 160));
    const rp = await ouvrir(pg, "h5");
    console.log("  (mesure) h5 (ruptures seules) : « " + rp.compte + " »");
    verifier("7. seulement des ruptures : le compte n'est pas vide", /^2 boissons$/.test(rp.compte), "« " + rp.compte + " »");

    /* 3. La feuille de la carte : meme verite. */
    await pg.evaluate(() => { try { closeStoreDetail && closeStoreDetail(); } catch (e) { /* */ } });
    const f = await pg.evaluate(async () => {
      openStoreSheet("h1");
      await new Promise(r => setTimeout(r, 300));
      const t1 = (document.getElementById("map-sheet-content") || {}).textContent || "";
      openStoreSheet("h2");
      await new Promise(r => setTimeout(r, 300));
      const t2 = (document.getElementById("map-sheet-content") || {}).textContent || "";
      openStoreSheet("h4");
      await new Promise(r => setTimeout(r, 300));
      const t4 = (document.getElementById("map-sheet-content") || {}).textContent || "";
      return { t1, t2, t4 };
    });
    verifier("3. feuille de carte, magasin inconnu : pas de « référencées », « personne » dit", !/r[ée]f[ée]renc/i.test(f.t1) && /Personne n.a encore rien signal/.test(f.t1), f.t1.replace(/\s+/g, " ").slice(0, 160));
    verifier("3b. feuille de carte, deux vues : « 2 vues ici »", /2 vues ici/.test(f.t2) && !/r[ée]f[ée]renc/i.test(f.t2), f.t2.replace(/\s+/g, " ").slice(0, 160));
    /* 8. Le texte de partage du magasin part chez un ami : meme verite. */
    const part = await pg.evaluate(async () => {
      const dits = [];
      try { Object.defineProperty(navigator, "share", { configurable: true, value: (o) => { dits.push(o.text); return Promise.resolve(); } }); } catch (e) { dits.push("ERREUR " + e.message); }
      const h1 = STORES.find(x => x.id === "h1"), h2 = STORES.find(x => x.id === "h2");
      window.rayonAppliquer(h1); window.rayonAppliquer(h2);
      partagerMagasinLien(h1); partagerMagasinLien(h2);
      return dits;
    });
    verifier("8. partage d'un magasin inconnu : pas de « référencée(s) », aucun nombre de boissons", part.length === 2 && !/r[ée]f[ée]renc|boisson/i.test(part[0].split("\n")[0]), JSON.stringify(part[0]));
    verifier("8b. partage avec deux boissons vues : « 2 boissons vues ici »", part.length === 2 && /2 boissons vues ici/.test(part[1]), JSON.stringify(part[1]));
    verifier("6b. feuille de carte, solde revenu a 0 : pas de « personne »", !/Personne n.a encore rien signal/.test(f.t4), f.t4.replace(/\s+/g, " ").slice(0, 160));
    verifier("aucune erreur JavaScript (fr)", !erreurs.length, erreurs[0]);
    await ctx.close();
  }
  {
    const { ctx, pg, erreurs } = await page("en");
    const lang = await pg.evaluate(() => (typeof curLang !== "undefined" ? curLang : "?"));
    const a = await ouvrir(pg, "h1");
    const b = await ouvrir(pg, "h2");
    console.log("  (mesure) en (" + lang + ") : « " + a.compte + " » / « " + b.compte + " »");
    const fr = /à confirmer|vues? ici|Personne|signalé|référenc/i;
    verifier("4. en anglais : aucun mot francais dans le compte ni la phrase (inconnu)", lang === "en" && !fr.test(a.compte) && !fr.test(a.textes.replace(/À confirmer/g, "")) && a.personne, "« " + a.compte + " » " + a.textes.slice(0, 160));
    verifier("4b. en anglais : aucun mot francais dans le compte (deux vues)", lang === "en" && !fr.test(b.compte), "« " + b.compte + " »");
    verifier("aucune erreur JavaScript (en)", !erreurs.length, erreurs[0]);
    await ctx.close();
  }
} finally {
  await nav.close(); srv.close();
}
console.log("\n" + ok + "/" + (ok + ko) + (ko ? " — ECHEC" : " — tout est vert"));
process.exit(ko ? 1 : 0);
