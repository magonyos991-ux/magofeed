/* ══ LE POP DES PINS, PARTOUT, ET UNE SEULE FOIS ═════════════════════════════
   ILIAS, LE 13/12/2026 : « l'animation qui fait apparaitre les pins quand tu
   zoomes, parfois ils spawnent juste sans animation […] quand je te demande
   de faire un truc, ça doit marcher partout ».
   Il avait valide le 11/12 un pop franc (apparition d'un coup, un seul petit
   rebond, sans chute ni vibration). Mesure avant ce correctif : seuls DEUX
   dessins sur sept le jouaient (les piles et les points de rue). Les points
   de ville et de quartier apparaissaient sans rien, les gros pins de la carte
   Explorer avaient leur animation coupee, et ceux de la fiche boisson et du
   choix de magasin jouaient une AUTRE animation (« pinIn » : chute de 8 px et
   rebond plus fort). Et a chaque reconstruction de la carte (zoom, grand
   deplacement), les marqueurs deja a l'ecran rejouaient leur pop : tout
   « clignotait » alors que rien n'apparaissait.

   CE QUE L'ESSAI MESURE, SUR LE VRAI GREFFON DE REGROUPEMENT, RESEAU COUPE :
   un observateur note CHAQUE marqueur de magasin pose dans la page (point,
   pin, pile) et l'animation qu'il joue a cet instant. Une cle (carte, dessin,
   texte, position d'origine) dit si ce meme marqueur etait a l'ecran dans la
   seconde precedente — cette regle est ecrite ICI, independamment de l'app.
     A. tout marqueur qui APPARAIT joue le pop valide (magoPop, <= 0,3 s),
        a chaque zoom de 12 a 17, au dezoom, apres un grand deplacement ;
     B. un marqueur qui etait deja a l'ecran ne rejoue PAS le pop quand la
        carte se reconstruit (pas de clignotement) ; et s'il est repose
        PENDANT son pop, il le finit au lieu de s'arreter net ;
     C. la carte de la fiche boisson joue le meme pop, plus « pinIn » ;
     D. « moins de mouvement » demande par le telephone : aucune animation ;
     E. aucune erreur JavaScript.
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

const erreurs = [];
/* Une page prete : app chargee, Leaflet et le greffon poses, 180 magasins
   fabriques autour de Laeken, et l'observateur des marqueurs installe. */
async function ouvrir(mouvementReduit) {
  const ctx = await nav.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: "block", reducedMotion: mouvementReduit ? "reduce" : "no-preference",
    geolocation: { latitude: 50.885, longitude: 4.35 }, permissions: ["geolocation"], locale: "fr-BE" });
  const pg = await ctx.newPage();
  pg.on("pageerror", e => erreurs.push(String(e.message).slice(0, 140)));
  /* Seul notre serveur repond : aucun compte cree, aucune ecriture dans la vraie base. */
  await pg.route("**/*", r => r.request().url().startsWith(`http://127.0.0.1:${port}/`) ? r.continue() : r.abort());
  await pg.addInitScript(() => { try { ["magoOnboard", "magoob", "magotuto", "magoCoach"].forEach(k => localStorage.setItem(k, "1")); } catch (e) { /* stockage refuse */ } });
  await pg.goto(`http://127.0.0.1:${port}/index.html`);
  await pg.waitForFunction(() => window.DRINKS && DRINKS.length > 100, { timeout: 40000 });
  await pg.addScriptTag({ url: "/x/leaflet.js" });
  await pg.addStyleTag({ url: "/x/leaflet.css" });
  await pg.addScriptTag({ url: "/x/cluster.js" });
  await pg.evaluate(() => {
    window.userLat = 50.885; window.userLng = 4.35;
    let x = 4242; const rnd = () => { x = (x * 1103515245 + 12345) % 2147483648; return x / 2147483648; };
    const marques = ["Lidl", "Delhaize", "Carrefour Express", "Night Shop", "Alimentation", "Proxy", "Okay", "Aldi", "Spar"];
    const d = DRINKS[0].id, now = Date.now(), L0 = [];
    for (let i = 0; i < 180; i++) {
      const m = marques[i % marques.length], sur = i % 11 === 0;
      L0.push({ id: "z" + i, fbId: "z" + i, name: m + " " + i, brand: m, type: "superette",
        lat: 50.878 + rnd() * 0.014, lng: 4.338 + rnd() * 0.024, drinks: [d],
        confirmations: sur ? { [d]: 2 } : {}, seenAt: sur ? { [d]: now - 86400000 } : {}, dist: 0 });
    }
    window.STORES.length = 0; L0.forEach(s => window.STORES.push(s));
    window.fbQueryZone = function () { return Promise.resolve(L0.slice()); };

    /* L'OBSERVATEUR. Pour chaque marqueur de magasin pose dans la page : sa
       cle, et l'animation que le navigateur lui donne a cet instant (le style
       est force avant de lire, donc c'est bien celle qui va se jouer). */
    const journal = window._essaiPop = [];
    const affiches = new Map();   // cle -> nombre d'exemplaires a l'ecran
    const partis = new Map();     // cle -> heure de la derniere disparition
    const debuts = new Map();     // cle -> heure ou son pop a commence
    const dessin = el => el.querySelector(".mago-pin,.mago-dot,.mago-cluster");
    const couche = el => {
      for (const c of [window.exploreMap, window._leafletMap]) {
        if (!c || !c._layers) continue;
        for (const k in c._layers) { const l = c._layers[k]; if (l && l._icon === el) return { l, carte: c }; }
      }
      return null;
    };
    const cleDe = el => {
      const des = dessin(el); if (!des) return null;
      const t = couche(el); if (!t) return null;
      const ll = t.l._llOrig || t.l._wLatLng || t.l.getLatLng();
      return (t.carte === window.exploreMap ? "explore" : "fiche") + "|" + des.className.replace(/\bmago-sans-pop\b/g, "").trim() + "|" + des.textContent + "|" + ll.lat.toFixed(5) + "," + ll.lng.toFixed(5);
    };
    new MutationObserver(muts => {
      const now = performance.now();
      for (const m of muts) {
        for (const n of m.removedNodes) {
          if (!(n instanceof HTMLElement) || !n.__cle) continue;
          affiches.set(n.__cle, Math.max(0, (affiches.get(n.__cle) || 1) - 1)); partis.set(n.__cle, now);
        }
        for (const n of m.addedNodes) {
          if (!(n instanceof HTMLElement) || !n.classList.contains("leaflet-marker-icon")) continue;
          const des = dessin(n); if (!des) continue;
          const cle = cleDe(n); if (!cle) continue;
          n.__cle = cle;
          const cs = getComputedStyle(des);
          const deja = (affiches.get(cle) || 0) > 0 || (partis.has(cle) && now - partis.get(cle) < 1000);
          if (!deja) debuts.set(cle, now);
          const depuis = deja && debuts.has(cle) ? now - debuts.get(cle) : null;
          journal.push({ cle, deja, depuis, delai: parseFloat(cs.animationDelay) * (/ms$/.test(cs.animationDelay) ? 1 : 1000) || 0,
            anim: cs.animationName, duree: parseFloat(cs.animationDuration) || 0, sorte: des.className.split(" ").slice(0, 3).join(" ") });
          affiches.set(cle, (affiches.get(cle) || 0) + 1);
        }
      }
    }).observe(document.body, { childList: true, subtree: true });
  });
  return { ctx, pg };
}
/* Joue une etape et rend ce que l'observateur a vu pendant ce temps-la. */
async function etape(pg, fn, arg) {
  await pg.evaluate(() => { window._essaiPop.length = 0; });
  await pg.evaluate(fn, arg);
  await pg.waitForTimeout(2600);
  return pg.evaluate(() => window._essaiPop.slice());
}
const resume = j => {
  const nouveaux = j.filter(x => !x.deja), revus = j.filter(x => x.deja);
  const sansPop = nouveaux.filter(x => x.anim !== "magoPop" || x.duree > 0.3);
  /* Un marqueur repose PENDANT son pop (moins de 260 ms apres son
     apparition) doit le FINIR, repris ou il en etait (delai negatif) — le
     couper l'arretait en plein grossissement. Repose apres : immobile. Une
     marge de 60 ms couvre l'ecart entre les deux horloges. */
  const enCours = x => x.depuis != null && x.depuis < 260;
  const coupes = revus.filter(x => enCours(x) && !(x.anim === "magoPop" && Math.abs(-x.delai - x.depuis) < 60));
  const rejoues = revus.filter(x => !enCours(x) && x.anim !== "none");
  const sortes = {};
  sansPop.forEach(x => { sortes[x.sorte + " (" + x.anim + ")"] = (sortes[x.sorte + " (" + x.anim + ")"] || 0) + 1; });
  return { nouveaux: nouveaux.length, revus: revus.length, sansPop: sansPop.length, rejoues: rejoues.length, coupes: coupes.length, enCours: revus.filter(enCours).length, detail: Object.entries(sortes).map(([k, n]) => k + " ×" + n).join(", ") };
};

const etapes = [];
const verifier = (nom, ok, det) => etapes.push([nom, !!ok, det || ""]);
let jouee = false;
try {
  /* ─── Carte Explorer, du zoom ville au zoom rue, puis retour ──────────── */
  const { ctx, pg } = await ouvrir(false);
  const ouverture = await etape(pg, () => { openExploreMap({}); });
  const vues = [["ouverture de la carte", ouverture]];
  for (const z of [12, 13, 14, 15, 16, 17]) vues.push(["zoom " + z, await etape(pg, (z) => { exploreMap.setView([50.885, 4.35], z, { animate: false }); }, z)]);
  vues.push(["grand deplacement au zoom 17", await etape(pg, () => { exploreMap.panBy([180, 300], { animate: false }); })]);
  vues.push(["dezoom a 13", await etape(pg, () => { exploreMap.setView([50.885, 4.35], 13, { animate: false }); })]);
  /* Rien ne bouge : un simple rafraichissement des donnees reconstruit la
     carte. C'est la que le clignotement se voyait le plus. */
  vues.push(["reconstruction sans mouvement", await etape(pg, () => { exploreLoadStores(true); })]);

  let total = 0, rejouesTotal = 0;
  for (const [nom, j] of vues) {
    const r = resume(j);
    total += r.nouveaux; rejouesTotal += r.rejoues;
    verifier("A. " + nom + " : chaque marqueur qui apparait fait le pop", r.sansPop === 0,
      r.nouveaux + " apparu(s), " + r.sansPop + " sans pop" + (r.detail ? " : " + r.detail : ""));
    if (r.revus) verifier("B. " + nom + " : ce qui etait deja la ne clignote pas", r.rejoues === 0, r.revus + " deja a l'ecran, " + r.rejoues + " ont rejoue le pop");
    if (r.enCours) verifier("B. " + nom + " : un pop en cours n'est jamais coupe", r.coupes === 0, r.enCours + " repose(s) pendant leur pop, " + r.coupes + " coupe(s)");
  }
  verifier("A. des marqueurs sont bien apparus pendant le parcours", total > 50, total + " apparition(s)");
  verifier("B. la reconstruction sans mouvement a bien repose des marqueurs", resume(vues[vues.length - 1][1]).revus > 0, resume(vues[vues.length - 1][1]).revus + " reposes");

  /* ─── Carte de la fiche boisson ─────────────────────────────────────── */
  const fiche = await etape(pg, () => {
    try { closeExploreMap(); } catch (e) { /* deja fermee */ }
    const d = DRINKS[0];
    curSel = d; show("results");
    try { renderResults(); } catch (e) { try { renderStoreList(); } catch (e2) { /* selon la version */ } }
  });
  const rf = resume(fiche.filter(x => x.cle.startsWith("fiche")));
  verifier("C. fiche boisson : les pins apparaissent avec le meme pop", rf.nouveaux > 0 && rf.sansPop === 0, rf.nouveaux + " apparu(s), " + rf.sansPop + " sans pop" + (rf.detail ? " : " + rf.detail : ""));
  await ctx.close();

  /* ─── Moins de mouvement ─────────────────────────────────────────────── */
  const red = await ouvrir(true);
  const jr = [].concat(await etape(red.pg, () => { openExploreMap({}); }),
    await etape(red.pg, () => { exploreMap.setView([50.885, 4.35], 17, { animate: false }); }));
  const animes = jr.filter(x => x.anim !== "none").length;
  verifier("D. moins de mouvement : aucun marqueur anime", jr.length > 0 && animes === 0, jr.length + " marqueur(s), " + animes + " anime(s)");
  await red.ctx.close();
  jouee = total > 0;
} catch (e) {
  console.error("  scene non jouee : " + String(e && e.message).slice(0, 200));
}
verifier("E. aucune erreur JavaScript", erreurs.length === 0, erreurs.slice(0, 3).join(" | "));
await nav.close(); srv.close();
console.log("\n  LE POP DES PINS, PARTOUT ET UNE SEULE FOIS ?\n");
let ko = 0;
for (const [nom, ok, det] of etapes) { if (!ok) ko++; console.log("   " + (ok ? "ok  " : "ECHEC") + "  " + nom.padEnd(64) + " " + det); }
if (!jouee) { console.log("\n  RIEN mesure : la scene n'a pas pu etre jouee"); process.exit(2); }
console.log(ko ? `\n  ROUGE : ${ko} controle(s)` : "\n  VERT");
process.exit(ko ? 1 : 0);
