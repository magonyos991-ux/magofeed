/* ══ FICHE BOISSON SANS FOND DE CARTE : UN MESSAGE, ET LA VRAIE LISTE (T-041) ══
   POURQUOI CE FICHIER EXISTE. Tour des etats du 23/12/2026 (pilotage/ETATS.md,
   E4) : premiere ouverture sans reseau, Leaflet n'arrive pas. Toucher une
   boisson ouvrait la fiche ET la carte Explorer par-dessus. On voyait alors :
     - au centre « La carte n'a pas pu se charger » (la carte Explorer) ;
     - en bas, le toast « Carte indisponible — vérifie ta connexion » (lance
       par la mini-carte de la fiche, cachee DERRIERE) : deux fois la meme
       nouvelle ;
     - la feuille « Magasins autour de toi » vide, la bulle « Chargement… »
       pour toujours, alors que l'en-tete promet « la liste reste
       accessible » : la liste ne se remplissait qu'une fois la carte
       construite, et la carte ne se construisait jamais.

   CE QUE CET ESSAI JOUE. Reseau coupe (cdnjs refuse : Leaflet echoue pour de
   vrai), base fabriquee de douze magasins (six referencent la boisson),
   position a Saint-Gery. Puis :
     1. pick(boisson) : la carte Explorer s'ouvre et dit son echec ;
     2. un seul message d'echec visible (pas de toast « Carte indisponible »
        en plus de la boite) ;
     3. plus de « Chargement… » visible au bout de 3 s ;
     4. la feuille liste les magasins ou chercher la boisson (meme regle que
        la carte, magasinALaBoisson), ceux ou on l'a vue en tete ;
     5. « Voir la liste des magasins » ouvre bien cette liste ;
     6. sans filtre (openExploreMap({})), la liste montre les douze magasins ;
     7. la mini-carte de la fiche, ouverte SEULE (carte Explorer fermee),
        previent toujours par le toast : la on n'a pas d'autre message ;
     8-10. sans reseau du tout (la base echoue, ou ne repond jamais) : les
        magasins deja connus, ou « Pas de reseau pour l'instant » si l'app
        n'en connait aucun — jamais « Aucun magasin ici ».
   Rien n'est lu ni ecrit dans la vraie base : tout ce qui n'est pas le
   serveur local est refuse. */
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

/* Douze magasins fabriques autour de Saint-Gery (meme base que tour-etats). */
function poserBase() {
  window.userLat = 50.8478; window.userLng = 4.3486;
  try { if (window.hideCoach) hideCoach(); } catch (e) { /* version sans */ }
  const d = DRINKS.find(b => /cola/i.test(b.name) && b.brand) || DRINKS[0];
  window.__essaiBoisson = d;
  const S = [];
  for (let i = 0; i < 12; i++) S.push({
    id: "e" + i, fbId: "e" + i, name: "Magasin essai " + i, brand: "", type: "superette",
    address: (10 + i) + " rue de l'Essai, 1000 Bruxelles",
    lat: 50.8478 + Math.cos(i * 0.9) * 0.004 * (1 + i % 3), lng: 4.3486 + Math.sin(i * 0.9) * 0.006 * (1 + i % 3),
    drinks: i < 6 ? [d.id] : [], confirmations: i < 3 ? { [d.id]: 2 + i } : {},
    hours: "Mo-Su 08:00-22:00", dist: 0
  });
  window.STORES.length = 0; S.forEach(s => window.STORES.push(s));
  window.fbQueryZone = function () { return Promise.resolve(S.map(s => Object.assign({}, s))); };
  /* Un toast ne reste que quelques secondes : on note chaque message dit,
     plutot que de chercher a l'attraper a l'ecran au bon moment. */
  window.__toasts = [];
  const t0 = window.toast;
  window.toast = function (m) { window.__toasts.push(String(m)); return t0.apply(this, arguments); };
}

/* Ce qui est visible a l'ecran, comme un oeil le lirait. */
function lire() {
  const vis = (el) => {
    if (!el) return false;
    const cs = getComputedStyle(el);
    if (cs.display === "none" || cs.visibility === "hidden" || Number(cs.opacity) === 0) return false;
    const b = el.getBoundingClientRect();
    return b.width > 0 && b.height > 0 && b.bottom > 0 && b.top < innerHeight;
  };
  const toasts = (window.__toasts || []).slice();
  const boite = document.getElementById("explore-map-fail");
  const elsCh = Array.from(document.querySelectorAll("#explore-map-host *")).filter(el => el.children.length === 0 && /Chargement/.test(el.textContent) && vis(el));
  const chargement = elsCh.length;
  const ouCh = elsCh.map(el => (el.parentElement && el.parentElement.id) || el.className || el.tagName).join(",");
  const lignes = Array.from(document.querySelectorAll("#explore-sheet-list .exsheet-row[onclick^='exploreSheetPick']"));
  return {
    toasts,
    boite: vis(boite),
    chargement, ouCh,
    magasins: lignes.length,
    noms: lignes.map(l => l.textContent.replace(/\s+/g, " ").slice(0, 60)),
    sousTitre: (document.getElementById("explore-subtitle") || {}).textContent || "",
    titreListe: (document.getElementById("explore-sheet-title") || {}).textContent || ""
  };
}

const nav = await ouvrirNavigateur({});
async function page() {
  const ctx = await nav.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: "block", locale: "fr-BE", timezoneId: "Europe/Brussels",
    geolocation: { latitude: 50.8478, longitude: 4.3486 }, permissions: ["geolocation"] });
  try { await ctx.clock.setFixedTime(new Date("2026-12-10T15:00:00+01:00")); } catch (e) { /* ancien Playwright */ }
  await ctx.addInitScript(preparer);
  await ctx.route("**/*", r => r.request().url().startsWith(`http://127.0.0.1:${port}/`) ? r.continue() : r.abort());
  const pg = await ctx.newPage();
  const erreurs = [];
  pg.on("pageerror", e => erreurs.push(String(e.message).slice(0, 160)));
  await pg.goto(`http://127.0.0.1:${port}/index.html`, { waitUntil: "load", timeout: 60000 });
  await pg.waitForFunction(() => window.DRINKS && DRINKS.length > 100 && window.STORES, null, { timeout: 60000 });
  await pg.evaluate(poserBase);
  return { ctx, pg, erreurs };
}

try {
  /* ── 1 à 5 : depuis une boisson ───────────────────────────────────────── */
  {
    const { ctx, pg, erreurs } = await page();
    await pg.evaluate(() => pick(window.__essaiBoisson));
    await pg.waitForTimeout(600);
    const tot = await pg.evaluate(lire);
    await pg.waitForTimeout(2400);
    const e = await pg.evaluate(lire);
    console.log("  (mesure) a 0,6 s : chargement=" + tot.chargement + " magasins=" + tot.magasins + " ; a 3 s : chargement=" + e.chargement + " magasins=" + e.magasins + " ou=" + e.ouCh + " toasts=" + JSON.stringify(e.toasts));
    verifier("1. la carte Explorer dit son echec", e.boite, "boite d'echec invisible");
    verifier("2. un seul message d'echec (aucun toast « Carte indisponible » en plus)", !e.toasts.some(t => /Carte indisponible/.test(t)), "toast : " + e.toasts.join(" / "));
    verifier("3. plus de « Chargement… » visible a 3 s", e.chargement === 0, e.chargement + " element(s)");
    /* Combien la carte en aurait garde : la regle de l'app elle-meme
       (referencee, rayon probable de l'enseigne ou du type, declaration de
       marque), pas un chiffre ecrit ici. Pour un cola dans douze superettes,
       c'est les douze : le rayon probable d'une superette contient le cola. */
    const attendu = await pg.evaluate(() => STORES.filter(s => magasinALaBoisson(s, window.__essaiBoisson.id)).length);
    verifier("4. la liste montre les magasins ou chercher la boisson (" + attendu + ")", attendu > 0 && e.magasins === attendu, e.magasins + " ligne(s) ; titre « " + e.titreListe + " »");
    verifier("4c. ceux ou on l'a vue viennent en tete", /Magasin essai [012]\b/.test(e.noms[0] || ""), "premier : « " + (e.noms[0] || "") + " »");
    verifier("4b. l'en-tete dit que la liste reste accessible", /liste reste accessible/.test(e.sousTitre), "« " + e.sousTitre + " »");
    await pg.evaluate(() => { const b = Array.from(document.querySelectorAll("#explore-map-fail button")).find(x => /Voir la liste/.test(x.textContent)); if (b) b.click(); });
    await pg.waitForTimeout(700);
    const ouverte = await pg.evaluate(() => {
      const l = document.getElementById("explore-sheet-list"); if (!l) return false;
      const b = l.getBoundingClientRect(); const premier = l.querySelector(".exsheet-row[onclick^='exploreSheetPick']");
      if (!premier) return false;
      const p = premier.getBoundingClientRect();
      return b.height > 200 && p.top < innerHeight && p.bottom > 0 && (() => { const el = document.elementFromPoint(p.left + p.width / 2, p.top + Math.min(p.height / 2, 20)); return !!(el && premier.contains(el)); })();
    });
    verifier("5. « Voir la liste des magasins » montre un magasin touchable", ouverte);
    verifier("5b. aucune erreur JavaScript", !erreurs.length, erreurs[0]);
    await ctx.close();
  }
  /* ── 6 : carte sans filtre ────────────────────────────────────────────── */
  {
    const { ctx, pg, erreurs } = await page();
    await pg.evaluate(() => openExploreMap({}));
    await pg.waitForTimeout(3000);
    const e = await pg.evaluate(lire);
    verifier("6. sans boisson, la liste montre les 12 magasins", e.magasins === 12, e.magasins + " ligne(s) ; chargement=" + e.chargement);
    verifier("6b. plus de « Chargement… » visible", e.chargement === 0, e.chargement + " element(s)");
    verifier("6c. aucune erreur JavaScript", !erreurs.length, erreurs[0]);
    await ctx.close();
  }
  /* ── 7 : la mini-carte de la fiche, seule, previent toujours ─────────── */
  {
    const { ctx, pg } = await page();
    const t = await pg.evaluate(async () => {
      pick(window.__essaiBoisson);
      await new Promise(r => setTimeout(r, 1500));
      closeExploreMap();
      await new Promise(r => setTimeout(r, 500));
      window.__toasts = [];
      /* renderMap (la mini-carte de la fiche) : carte Explorer fermee, le
         toast est son seul moyen de dire l'echec, il doit rester. */
      try { renderMap(); } catch (e) { window.__toasts.push("ERREUR " + e.message); }
      await new Promise(r => setTimeout(r, 1500));
      return window.__toasts;
    });
    verifier("7. sans carte Explorer ouverte, la mini-carte de la fiche previent par le toast", t.some(m => /Carte indisponible/.test(m)), JSON.stringify(t));
    await ctx.close();
  }
  /* ── 8 à 10 : SANS RESEAU DU TOUT, la base ne repond pas non plus ─────
     Le cas reel de la tache (premiere ouverture sans reseau). Le controle
     independant l'a demande : avec une base qui repond, on n'eprouvait que
     « Leaflet bloque », pas « hors ligne ». */
  async function sansBase(mode, vider) {
    const { ctx, pg, erreurs } = await page();
    await pg.evaluate(({ mode, vider }) => {
      window.fbQueryZone = mode === "erreur"
        ? function () { return Promise.reject(new Error("horsLigne")); }
        : function () { return new Promise(function () { /* ne repond jamais */ }); };
      if (vider) window.STORES.length = 0;
      openExploreMap({ drinkId: window.__essaiBoisson.id, name: window.__essaiBoisson.name });
    }, { mode, vider });
    await pg.waitForTimeout(mode === "erreur" ? 2500 : 9500);
    const e = await pg.evaluate(lire);
    const liste = await pg.evaluate(() => (document.getElementById("explore-sheet-list") || {}).textContent || "");
    await ctx.close();
    return { e, liste, erreurs };
  }
  {
    const { e, erreurs } = await sansBase("erreur", false);
    verifier("8. base en erreur : la liste montre les magasins deja connus (12)", e.magasins === 12, e.magasins + " ligne(s) ; titre « " + e.titreListe + " »");
    verifier("8b. jamais « Aucun magasin ici » quand on n'a pas pu demander", !/Aucun magasin/.test(e.titreListe), e.titreListe);
    verifier("8c. aucune erreur JavaScript", !erreurs.length, erreurs[0]);
  }
  {
    const { e } = await sansBase("muette", false);
    verifier("9. base muette : au bout de 8 s, les magasins deja connus (12)", e.magasins === 12, e.magasins + " ligne(s) ; titre « " + e.titreListe + " »");
    verifier("9b. plus de « Chargement… » visible", e.chargement === 0, e.chargement + " element(s)");
  }
  {
    const { e, liste } = await sansBase("erreur", true);
    verifier("10. rien de connu et pas de reseau : on le dit", /Pas de r.seau/.test(e.titreListe) && /connexion reviendra/.test(liste), "titre « " + e.titreListe + " » ; liste « " + liste.slice(0, 80) + " »");
    verifier("10b. et pas « Aucun magasin ici »", !/Aucun magasin/.test(e.titreListe + liste), e.titreListe);
  }
} finally { await nav.close(); srv.close(); }

console.log("\n  " + ok + "/" + (ok + ko) + " conformes" + (ko ? " — ECHEC" : ""));
process.exit(ko ? 1 : 0);
