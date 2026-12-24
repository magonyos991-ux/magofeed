/* ESSAI — Scan fait avant l'arrivée des magasins (WebKit, 23/12/2026 : magasins
   à 9 s, scan à 8 s). On exige :
   1. sans aucun magasin en mémoire, « Où l'as-tu trouvé ? » propose quand même
      « Autre magasin… » (avant : tout le bloc disparaissait) ;
   2. quand les magasins arrivent, les trois plus proches apparaissent ;
   3. zéro erreur JavaScript. */
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join } from "node:path";
import { RACINE } from "./racine.mjs";
import { ouvrirNavigateur } from "./navigateur.mjs";
const R = RACINE, M = { ".html": "text/html", ".css": "text/css", ".js": "text/javascript", ".json": "application/json", ".svg": "image/svg+xml", ".png": "image/png" };
const srv = createServer(async (q, s) => { let u = decodeURIComponent(q.url.split("?")[0]); if (u === "/") u = "/index.html";
  try { const b = await readFile(join(R, u)); s.writeHead(200, { "content-type": M[extname(u)] || "application/octet-stream" }); s.end(b); } catch { s.writeHead(404); s.end(""); } });
await new Promise(r => srv.listen(0, r)); const O = "http://127.0.0.1:" + srv.address().port;
let nav; try { nav = await ouvrirNavigateur({}); } catch (e) { console.error("ARRET : aucun navigateur — rien mesuré"); srv.close(); process.exit(2); }
const etapes = []; const ok = (n, c, d) => etapes.push([n, !!c, d || ""]); const erreurs = [];
const ctx = await nav.newContext({ viewport: { width: 390, height: 844 }, locale: "fr-BE" });
const pg = await ctx.newPage(); pg.on("pageerror", e => erreurs.push(String(e.message).slice(0, 150)));
await pg.route("**/*", r => r.request().url().startsWith(O + "/") ? r.continue() : r.abort());
await pg.addInitScript(() => { ["magoOnboard", "magoob", "magotuto", "magoCoach"].forEach(k => localStorage.setItem(k, "1")); });
await pg.goto(O + "/index.html", { waitUntil: "domcontentloaded" });
await pg.waitForFunction(() => window.DRINKS && DRINKS.length > 100 && typeof renderWhereFound === "function", null, { timeout: 40000 });
const r = await pg.evaluate(async () => {
  STORES = []; window.STORES = STORES;
  renderWhereFound({ drinkId: DRINKS[4].id, from: "scan", _fresh: true });
  const h = document.getElementById("scan-where");
  const avant = { vu: h.style.display, autre: /Autre magasin/.test(h.textContent), ici: (h.textContent.match(/C'est ici/g) || []).length };
  const faux = [1, 2, 3, 4].map(i => ({ id: "t" + i, name: "Épicerie " + i, lat: 50.85 + i / 1000, lng: 4.35, dist: i * 100 }));
  window.dispatchEvent(new CustomEvent("fbStoresLoaded", { detail: faux }));
  await new Promise(x => setTimeout(x, 300));
  return { avant, apres: (h.textContent.match(/C'est ici/g) || []).length };
});
ok("1. sans magasin en mémoire, « Autre magasin… » reste proposé", r.avant.vu === "block" && r.avant.autre && r.avant.ici === 0, JSON.stringify(r.avant));
ok("2. les magasins arrivent : les trois plus proches apparaissent", r.apres === 3, String(r.apres));
ok("3. aucune erreur JavaScript", erreurs.length === 0, erreurs.join(" | "));
await ctx.close(); await nav.close(); srv.close();
let tout = true; for (const [n, c, d] of etapes) { console.log((c ? "  ok    " : "  ECHEC ") + n + (d ? "  — " + d : "")); if (!c) tout = false; }
console.log(tout ? "\nTOUT EST CONFORME" : "\nECHEC"); process.exit(tout ? 0 : 1);
