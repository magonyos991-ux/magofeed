/* © 2026 Magofeed — Tous droits réservés / All rights reserved.
   Titulaire des droits (mention légale) : Ilias Benabdellah. */

/* ══ LA FICHE D'UNE BOISSON REPOND D'ABORD (T-015) ═════════════════════════
   POURQUOI CET ESSAI EXISTE. Ilias a demande de revoir « le design des
   details de boisson ». Quelqu'un qui ouvre une fiche veut savoir OU L'ACHETER
   PRES DE LUI. La reponse existait, mais sous une carte de 210 px ; et quatre
   choses la rendaient fausse ou illisible :
     - « Le plus proche qui l'a » prenait le premier de la LISTE, donc changeait
       avec le tri : en tri « Fiable », le plus proche etait le plus confirme ;
     - en ouvrant une autre boisson pendant le chargement, la reponse de la
       boisson PRECEDENTE restait affichee, « En rayon » compris ;
     - « ouvert » restait en francais dans les dix autres langues ;
     - les dessins « photo » et « partager » etaient noirs sur un en-tete noir,
       et le nom de la boisson coupe des qu'il depassait une quinzaine de lettres.

   RESEAU COUPE, MAGASINS FABRIQUES, aucune ecriture. On mesure ce que l'ecran
   MONTRE (position, couleur calculee, element sous le doigt), pas le code.
   CODE 1 : un controle rate. CODE 2 : rien n'a pu etre mesure. */
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join } from "node:path";
import { RACINE as R } from "./racine.mjs";
import { ouvrirNavigateur } from "./navigateur.mjs";

const M = { ".html": "text/html", ".css": "text/css", ".js": "text/javascript", ".json": "application/json", ".svg": "image/svg+xml", ".png": "image/png" };
const srv = createServer(async (q, s) => {
  let u = decodeURIComponent(q.url.split("?")[0]); if (u === "/") u = "/index.html";
  try { const b = await readFile(join(R, u)); s.writeHead(200, { "content-type": M[extname(u)] || "application/octet-stream" }); s.end(b); }
  catch { s.writeHead(404); s.end(""); }
});
await new Promise(r => srv.listen(0, "127.0.0.1", r));
const port = srv.address().port;
let nav;
try { nav = await ouvrirNavigateur({}); }
catch (e) { console.error("ARRET : aucun navigateur utilisable (" + String(e && e.message).slice(0, 90) + ") — cet essai n'a RIEN mesure"); srv.close(); process.exit(2); }

const res = [];
const v = (nom, ok, det) => res.push([nom, !!ok, det === undefined ? "" : String(det)]);
const erreurs = [];

async function page(largeur, hauteur) {
  const ctx = await nav.newContext({ viewport: { width: largeur, height: hauteur }, locale: "fr-BE", serviceWorkers: "block", hasTouch: true });
  await ctx.route("**/*", r => r.request().url().startsWith(`http://127.0.0.1:${port}/`) ? r.continue() : r.abort());
  await ctx.addInitScript(() => { try {
    ["magoOnboard", "magoob", "magotuto"].forEach(k => localStorage.setItem(k, "1"));
    const vues = {}; ["home", "search", "scan", "results", "map", "explore", "storedetail"].forEach(k => { vues[k] = 1; });
    localStorage.setItem("magoCoach", JSON.stringify(vues));
  } catch (e) { /* stockage bloque */ } });
  const pg = await ctx.newPage();
  pg.on("pageerror", e => erreurs.push(String(e.message).slice(0, 160)));
  await pg.goto(`http://127.0.0.1:${port}/index.html`);
  await pg.waitForFunction(() => window.DRINKS && DRINKS.length > 100 && window.STORES, null, { timeout: 40000 });
  await pg.evaluate(() => {
    const J = 86400000;
    window.__J = J;
    /* Un magasin fabrique : c = confirmations, vu = jours depuis la vue. */
    window.__mag = (id, nom, dist, did, o) => { o = o || {}; const t = Date.now();
      return { id, fbId: id, name: nom, brand: "", type: "superette", lat: 50.8793 + dist / 111000, lng: 4.3511, dist,
        hours: o.hours === undefined ? "24/7" : o.hours, drinks: [did],
        confirmations: o.c ? { [did]: o.c } : {}, seenAt: o.vu !== undefined ? { [did]: t - o.vu * J } : {},
        prices: o.prix ? { [did]: o.prix } : {}, absentAt: o.absent !== undefined ? { [did]: t - o.absent * J } : {}, priceHistory: o.prix ? { [did]: [{ p: o.prix, t: t - (o.prixVu || 0) * J }] } : {} }; };
    /* La fiche elle-meme, sans la carte plein ecran que pick() ouvre par-dessus. */
    window.__fiche = (d, mags, tri) => {
      window.userLat = 50.8793; window.userLng = 4.3511;
      STORES.length = 0; mags.forEach(s => STORES.push(s));
      window.fbEnsureStoresForDrink = null; window._fbLoading = false;
      curSort = tri || "distance"; curBrandFilter = null; curBudget = null; window._storeListExpanded = false;
      curSel = d; renderResults(); show("results");
    };
    window.__rep = () => { const r = document.getElementById("drink-reponse"); return r ? r.innerText.replace(/\s+/g, " ").trim() : ""; };
    /* Contraste WCAG entre deux couleurs ecrites n'importe comment : le canvas
       les rend en octets (color-mix et rgba compris), posees sur « fond ». */
    window.__octets = (c, fond) => { const k = document.createElement("canvas"); k.width = k.height = 1; const x = k.getContext("2d");
      if (fond) { x.fillStyle = fond; x.fillRect(0, 0, 1, 1); } x.fillStyle = c; x.fillRect(0, 0, 1, 1); return [...x.getImageData(0, 0, 1, 1).data].slice(0, 3); };
    window.__contraste = (a, b) => { const l = p => { const f = p.map(n => { n /= 255; return n <= .03928 ? n / 12.92 : Math.pow((n + .055) / 1.055, 2.4); }); return .2126 * f[0] + .7152 * f[1] + .0722 * f[2]; };
      const x = l(a), y = l(b); return Math.round((Math.max(x, y) + .05) / (Math.min(x, y) + .05) * 100) / 100; };
    window.__d = DRINKS.find(x => x.name === "Rockstar Punched") || DRINKS[50];
    window.__d2 = DRINKS.find(x => x.id !== __d.id && x.brand !== __d.brand);
  });
  return { pg, ctx };
}
const dors = ms => new Promise(r => setTimeout(r, ms));

try {
  /* ─── 1. L'essentiel en haut, sur un iPhone courant et sur le plus petit ── */
  for (const [l, h] of [[390, 844], [320, 568]]) {
    const { pg, ctx } = await page(l, h);
    await pg.evaluate(() => __fiche(__d, [__mag("a", "Night Shop Bockstael", 110, __d.id), __mag("b", "Carrefour Express Laeken", 349, __d.id, { c: 3, vu: 1, prix: 1.35, prixVu: 1 })]));
    await dors(700);
    const m = await pg.evaluate(() => {
      const r = document.getElementById("drink-reponse").getBoundingClientRect(), c = document.getElementById("map-box").getBoundingClientRect();
      const b = [...document.querySelectorAll("#drink-reponse button")].find(x => /Y aller/.test(x.textContent));
      const q = b && b.getBoundingClientRect(), n = document.getElementById("nav").getBoundingClientRect();
      const t = q && document.elementFromPoint(q.left + q.width / 2, q.bottom - 4);
      return { rep: r.top, repBas: r.bottom, carte: c.top, carteH: c.height, bas: q ? q.bottom : 9999, hb: q ? q.height : 0, nav: n.top, touche: !!(t && b.contains(t)), large: document.documentElement.scrollWidth,
        coupe: [...document.querySelectorAll("#drink-reponse *")].filter(e => { const z = e.getBoundingClientRect(); return z.width && (z.left < 0 || z.right > innerWidth + 1); }).length };
    });
    v(l + " px : la reponse est AU-DESSUS de la carte", m.rep > 0 && m.repBas <= m.carte + 1, "reponse " + Math.round(m.rep) + "-" + Math.round(m.repBas) + ", carte " + Math.round(m.carte));
    v(l + " px : « Y aller » se touche sans defiler", m.touche && m.bas <= m.nav && m.hb >= 44, "bas du bouton " + Math.round(m.bas) + ", barre du bas " + Math.round(m.nav) + ", haut. " + Math.round(m.hb));
    v(l + " px : la carte garde sa taille (Ilias : « la carte en petit est une catastrophe »)", m.carteH >= 205, Math.round(m.carteH) + " px");
    v(l + " px : rien ne deborde", m.coupe === 0 && m.large <= l, m.coupe + " element(s), page " + m.large);
    /* LE BAS DE LA FICHE, une fois defilee au bout : les derniers boutons ne
       doivent passer ni sous la barre d'onglets, ni sous le disque orange du
       scanner que la Vitrine fait depasser de 30 px au-dessus d'elle. */
    const bas = await pg.evaluate(async () => {
      const sc = document.querySelector("#s-results > div"); sc.scrollTop = sc.scrollHeight;
      await new Promise(r => setTimeout(r, 300));
      const vitrine = document.documentElement.classList.contains("vitrine");
      const cibles = [...document.querySelectorAll("#s-results .extbtn")];
      const caches = cibles.filter(b => { const r = b.getBoundingClientRect(), t = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return !(t === b || b.contains(t)); });
      sc.scrollTop = 0;
      return { vitrine, n: cibles.length, caches: caches.map(b => b.textContent.trim()) };
    });
    v(l + " px : en bas de la fiche, rien n'est sous la barre" + (bas.vitrine ? " ni sous le scanner orange" : ""), bas.n > 0 && bas.caches.length === 0, bas.n + " bouton(s), caches : " + (bas.caches.join(", ") || "aucun"));
    if (process.env.MAGO_CAPTURE_FICHE) await pg.screenshot({ path: process.env.MAGO_CAPTURE_FICHE + "-" + l + ".png" });
    await ctx.close();
  }

  const { pg } = await page(390, 844);
  const rep = () => pg.evaluate(() => __rep());

  /* ─── 2. « Le plus proche » est le plus proche, quel que soit le tri ───── */
  for (const tri of ["distance", "open", "trust"]) {
    await pg.evaluate(t => __fiche(__d, [__mag("a", "Alfa", 110, __d.id), __mag("b", "Bravo", 349, __d.id, { c: 1, vu: 2, hours: "" }), __mag("c", "Charlie", 900, __d.id, { c: 9, vu: 1 })], t), tri);
    const t = await rep();
    v("tri « " + tri + " » : le plus proche qui l'a est Bravo (349 m)", /Bravo/.test(t) && /3(49|50) m/.test(t) && !/Charlie|Alfa/.test(t), t.slice(0, 80));
  }
  await pg.evaluate(() => __fiche(__d, [1, 2, 3, 4, 5, 6, 7].map(i => __mag("p" + i, "Perime " + i, 100 * i, __d.id, { c: 2, vu: 60 })).concat([__mag("f", "Frais", 1500, __d.id, { c: 1, vu: 1 })])));
  let t = await rep();
  v("une vue fraiche au-dela des six premieres cartes est trouvee", /Frais/.test(t) && /qui l.a/i.test(t), t.slice(0, 80));
  await pg.evaluate(() => __fiche(__d, [__mag("n", "Negatif", 100, __d.id, { c: -2, vu: 1 }), __mag("p", "Peut-etre", 400, __d.id)]));
  t = await rep();
  v("un magasin signale sans la boisson n'est pas propose s'il y en a un autre", /Peut-etre/.test(t) && !/Negatif/.test(t) && /Pas encore confirm/.test(t), t.slice(0, 90));
  await pg.evaluate(() => __fiche(__d, [__mag("n", "Negatif", 100, __d.id, { c: -2, vu: 1 })]));
  t = await rep();
  v("s'il n'y a que lui, la reponse dit « Absente », pas « pas encore confirme »", /Absente/.test(t) && !/Pas encore confirm/.test(t), t.slice(0, 90));

  /* Cas releves par le controle independant (18/12). */
  t = await pg.evaluate(() => { const a = __mag("a", "Ancien", 600, __d.id, { c: 1, vu: 1 }), b = __mag("b", "Vrai", 900, __d.id, { c: 1, vu: 1 });
    /* « dist » vient d'un vieux passage : a 600 m dans le cache, Vrai est en fait tout pres. */
    b.lat = 50.8793 + 200 / 111000; __fiche(__d, [a, b]); return __rep(); });
  v("le plus proche se mesure depuis ma position, pas la distance du cache", /Vrai/.test(t) && /200 m/.test(t), t.slice(0, 80));
  t = await pg.evaluate(() => { __fiche(__d, [__mag("v", "Vieux", 300, __d.id, { c: 4, vu: 60 })]); return __rep(); });
  v("une confirmation ancienne dit « a reconfirmer » et depuis quand, pas « pas encore confirme »", /reconfirmer/i.test(t) && /60 j/.test(t) && !/Pas encore confirm/.test(t), t.slice(0, 100));
  const abs = await pg.evaluate(() => { __fiche(__d, [__mag("n", "Negatif", 100, __d.id, { c: -2, vu: 1 })]);
    const r = document.querySelector("#drink-reponse .rep-go"); return { t: __rep(), fond: r ? getComputedStyle(r).backgroundColor : "", titre: (document.querySelector("#drink-reponse .rep-titre") || {}).textContent || "" }; });
  v("signalee absente : ni orange d'action, ni « la reference »", !/référence/.test(abs.titre) && abs.fond !== "rgb(230, 126, 34)", abs.titre + " / " + abs.fond);
  t = await pg.evaluate(() => { const c = __mag("c", "Catalogue", 100, __d.id, { c: -3, vu: 1 }); c.drinksVerified = [__d.id];
    __fiche(__d, [c, __mag("p", "Possible", 400, __d.id)]); return __rep(); });
  v("au catalogue mais signalee absente : pas de vert", !/qui l.a/i.test(t), t.slice(0, 80));

  /* Second controle independant (18/12) : deux « oui » puis un « non » du jour
     laissent un solde positif. La derniere observation est negative : pas de vert. */
  const recent = await pg.evaluate(() => { __fiche(__d, [__mag("r", "RecentAbsent", 200, __d.id, { c: 1, vu: 20, absent: 0.04 })]);
    const g = document.querySelector("#drink-reponse .rep-go"); return { t: __rep(), fond: g ? getComputedStyle(g).backgroundColor : "" }; });
  v("signalee absente aujourd'hui malgre un solde positif : pas de vert ni d'orange", !/qui l.a/i.test(recent.t) && /Absente/.test(recent.t) && recent.fond !== "rgb(230, 126, 34)", recent.t.slice(0, 90) + " / " + recent.fond);
  const ar = await pg.evaluate(() => { setLang("ar"); __fiche(__d, [__mag("b", "Bravo", 349, __d.id, { c: 3, vu: 1 })]);
    const e = document.querySelector("#drink-reponse .rep-dist"); const r = e ? getComputedStyle(e).direction : ""; setLang("fr"); return r; });
  v("en arabe, la distance se lit « 350 m », pas « m 350 »", ar === "ltr", ar);

  /* ─── 3. Ce que la reponse dit, et ce qu'elle tait ────────────────────── */
  await pg.evaluate(() => __fiche(__d, [__mag("b", "Bravo", 349, __d.id, { c: 3, vu: 1, prix: 1.35, prixVu: 1 })]));
  t = await rep();
  v("la reponse dit quand elle a ete vue, si c'est ouvert et le prix", /vue hier/.test(t) && /ouvert/i.test(t) && /1,35/.test(t), t);
  await pg.evaluate(() => __fiche(__d, [__mag("b", "Bravo", 349, __d.id, { c: 3, vu: 1, prix: 1.35, prixVu: 40 })]));
  t = await rep();
  v("un prix vieux de 40 jours n'y est pas presente comme celui du jour", /Bravo/.test(t) && !/1,35/.test(t), t);
  const injection = await pg.evaluate(() => { window.__pirate = 0;
    __fiche(__d, [__mag("x", '<img src=x onerror="window.__pirate=1">"X', 200, __d.id, { c: 1, vu: 1 })]);
    return new Promise(r => setTimeout(() => r({ p: window.__pirate, img: document.querySelectorAll("#drink-reponse img").length }), 300)); });
  v("un nom de magasin piege n'execute rien", injection.p === 0 && injection.img === 0, JSON.stringify(injection));

  /* ─── 4. Jamais la reponse d'une autre boisson ────────────────────────── */
  const autre = await pg.evaluate(() => {
    window.drinkDemandAgg = { [__d.id]: 12 };
    __fiche(__d, [__mag("b", "Bravo", 349, __d.id, { c: 3, vu: 1, prix: 1.35, prixVu: 1 })]);
    const avant = __rep();
    window._fbReady = false; window._fbLoading = true; pick(__d2);
    const r = { avant, titre: document.getElementById("res-title").textContent, apres: __rep(), badges: document.getElementById("res-badges").innerText.trim() + document.getElementById("res-demande").innerText.trim() };
    window.drinkDemandAgg = {};
    window._fbLoading = false; return r;
  });
  v("ouvrir une autre boisson pendant le chargement efface l'ancienne reponse", /Bravo/.test(autre.avant) && autre.apres === "" && !/en rayon|1,35|12 personnes/.test(autre.badges), autre.titre + " affichait « " + autre.apres.slice(0, 60) + " » / « " + autre.badges.replace(/\s+/g, " ") + " »");
  const elargie = await pg.evaluate(() => {
    __fiche(__d, [__mag("b", "Bravo", 349, __d.id, { c: 3, vu: 1 })]);
    /* Recherche elargie en cours : une promesse qui ne repond pas encore. */
    window._fbExpandedFor = {}; window.fbEnsureStoresForDrink = () => new Promise(() => {});
    const seuls = [__mag("b", "Bravo", 349, __d.id, { c: 3, vu: 1 })]; STORES.length = 0; seuls.forEach(s => STORES.push(s));
    const garde = window.magasinALaBoisson; curSel = __d2;
    if (garde(STORES[0], __d2.id)) STORES[0].type = "inconnu";
    STORES.length = 0; renderResults();
    const r = __rep(); window.fbEnsureStoresForDrink = null; return r;
  });
  v("pendant la recherche elargie aussi", elargie === "", "« " + elargie.slice(0, 60) + " »");

  /* ─── 5. Onze langues : pas un mot de francais dans la reponse ────────── */
  const fautes = [];
  for (const l of ["ar", "de", "en", "es", "it", "nl", "pl", "pt", "tr", "zh"]) {
    for (const cas of ["sure", "possible", "absente"]) {
      await pg.evaluate(([l, cas]) => { setLang(l);
        __fiche(__d, [cas === "sure" ? __mag("b", "Bravo", 349, __d.id, { c: 3, vu: 3 }) : cas === "possible" ? __mag("b", "Bravo", 349, __d.id) : __mag("b", "Bravo", 349, __d.id, { c: -1, vu: 1 })]); }, [l, cas]);
      await dors(120);
      t = await rep();
      const fr = t.match(/ouvert|ferm[ée]|\bvue?\b|proche|rayon|confirm[ée]\b|Absente|Y aller|Préviens|il y a/i);
      if (fr || !/Bravo/.test(t)) fautes.push(l + "/" + cas + " « " + (fr ? fr[0] : "vide") + " »");
    }
  }
  v("la reponse est entierement traduite (10 langues x 3 etats)", fautes.length === 0, fautes.slice(0, 5).join(", ") + (fautes.length > 5 ? " … " + fautes.length + " en tout" : "") || "30/30");
  await pg.evaluate(() => setLang("fr"));

  /* ─── 6. L'en-tete se lit et se touche, en clair et en sombre ─────────── */
  for (const theme of ["light", "dark"]) {
    await pg.evaluate(th => { setMode(th); __fiche(__d, [__mag("b", "Bravo", 349, __d.id, { c: 3, vu: 1, prix: 1.35, prixVu: 1 }), __mag("c", "Charlie", 600, __d.id, { c: 2, vu: 1, prix: 1.9, prixVu: 1 })]); }, theme);
    await dors(500);
    const e = await pg.evaluate(() => {
      /* Fond reel d'un bouton de l'en-tete : le voile blanc a 15 % pose sur
         la couleur la plus CLAIRE du degrade (le pire cas). */
      const fond = __octets("rgba(255,255,255,.15)", "#3a3330");
      const dessins = ["res-photo", "res-share", "res-fav"].map(id => { const s = document.querySelector("#" + id + " svg"); return [id, s ? __contraste(__octets(getComputedStyle(s).stroke), fond) : 0]; });
      const doigts = ["res-photo", "res-share", "res-fav"].map(id => { const b = document.getElementById(id), r = b.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2;
        return [id, [[-21, 0], [21, 0], [0, -21], [0, 21]].every(([a, c]) => { const t = document.elementFromPoint(x + a, y + c); return t === b || b.contains(t); })]; });
      const b = [...document.querySelectorAll("#drink-reponse button")].find(x => /Y aller/.test(x.textContent)), cs = getComputedStyle(b);
      const p = document.querySelector("#store-list .pchip.best"), page = getComputedStyle(document.querySelector("#store-list .store-card")).backgroundColor;
      const cp = p && getComputedStyle(p);
      const fp = p && "rgb(" + __octets(cp.backgroundColor, page).join(",") + ")";
      const lignes = [...document.querySelectorAll("#drink-reponse *")].filter(x => [...x.childNodes].some(n => n.nodeType === 3 && n.textContent.trim()) && x.tagName !== "BUTTON")
        .map(x => { const c = getComputedStyle(x), f = getComputedStyle(x.closest("[data-carte-reponse]") || x).backgroundColor; const a = __octets(getComputedStyle(document.body).getPropertyValue("--app-bg").trim()); return __contraste(__octets(c.color), __octets(f, "rgb(" + a.join(",") + ")")); });
      return { dessins, doigts, fondCta: __octets(cs.backgroundColor), cta: __contraste(__octets(cs.color), __octets(cs.backgroundColor)), prix: p ? __contraste(__octets(cp.color), __octets(fp)) : 0, lignes: Math.min(...lignes) };
    });
    v(theme + " : les dessins de l'en-tete se voient (contraste >= 3)", e.dessins.every(x => x[1] >= 3), e.dessins.map(x => x.join(" ")).join(", "));
    v(theme + " : chaque bouton de l'en-tete offre 42 px au doigt", e.doigts.every(x => x[1]), e.doigts.map(x => x.join(" ")).join(", "));
    v(theme + " : « Y aller » est l'orange d'action, lisible (>= 4,5)", e.fondCta.join() === "230,126,34" && e.cta >= 4.5, e.fondCta.join() + ", contraste " + e.cta);
    v(theme + " : les textes de la reponse sont lisibles (>= 4,5)", e.lignes >= 4.5, "le pire " + e.lignes);
    v(theme + " : la pastille « le moins cher » est lisible (>= 4,5)", e.prix >= 4.5, "contraste " + e.prix);
  }
  await pg.evaluate(() => setMode("light"));

  /* ─── 7. Le nom de la boisson se lit en entier ────────────────────────── */
  const noms = await pg.evaluate(() => {
    const el = document.getElementById("res-title"), garde = el.textContent; let coupes = 0; const ex = [];
    const L = DRINKS.filter((d, i) => i % 5 === 0);
    L.forEach(d => { el.textContent = d.name; if (el.scrollWidth > el.clientWidth + 1 || el.scrollHeight > el.clientHeight + 2) { coupes++; if (ex.length < 3) ex.push(d.name); } });
    el.textContent = garde; return { n: L.length, coupes, ex };
  });
  v("aucun nom de boisson n'est coupe dans l'en-tete", noms.n > 500 && noms.coupes === 0, noms.coupes + " sur " + noms.n + (noms.ex.length ? " (ex. " + noms.ex.join(" ; ") + ")" : ""));

  v("aucune erreur JavaScript", erreurs.length === 0, erreurs.slice(0, 3).join(" | "));
} catch (e) {
  v("l'essai s'est joue jusqu'au bout", false, String(e && e.message).split("\n")[0].slice(0, 220));
} finally { await nav.close().catch(() => {}); srv.close(); }

console.log("\nFICHE BOISSON — la reponse d'abord (reseau coupe, magasins fabriques)\n");
for (const [n, ok, d] of res) console.log((ok ? "  ok     " : "  ECHEC  ") + n + (d ? "  [" + d + "]" : ""));
const rates = res.filter(r => !r[1]).length;
console.log("\n" + (rates ? rates + " ECHEC(S) sur " + res.length : "TOUT VERT : " + res.length + "/" + res.length));
process.exit(rates ? 1 : 0);
