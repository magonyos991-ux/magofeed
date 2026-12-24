/* ESSAI — Une photo très haute ne devient plus une fente (capture d'Ilias,
   Chasse, « Pepsi Mountain Dew », 22/12/2026). _peindreImage pose la photo
   d'un produit dans une vignette carrée de 58 px. En « contain », une bouteille
   quatre fois plus haute que large y faisait 15 px de large. On exige :
   1. photo très haute (1:4) : elle remplit la vignette (cover), cadrée haut ;
   2. photo ordinaire (3:4) : elle reste entière (contain), rien n'est coupé ;
   3. photo de l'utilisateur (cover demandé) : inchangée ;
   4. zéro erreur JavaScript. */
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
await pg.waitForFunction(() => window.DRINKS && DRINKS.length > 100 && typeof _peindreImage === "function", null, { timeout: 40000 });
const r = await pg.evaluate(async () => {
  const png = (w, h) => { const c = document.createElement("canvas"); c.width = w; c.height = h; const x = c.getContext("2d"); x.fillStyle = "#3a3"; x.fillRect(0, 0, w, h); return c.toDataURL("image/png"); };
  const essai = async (w, h, cover) => { const b = document.createElement("div"); b.className = "disc-img"; document.body.appendChild(b);
    _peindreImage(b, png(w, h), cover); const img = b.querySelector("img"); await new Promise(res => { if (img.complete) res(); else img.onloadend = res; setTimeout(res, 1500); });
    await new Promise(res => setTimeout(res, 50)); return { fit: getComputedStyle(img).objectFit, pos: getComputedStyle(img).objectPosition, tr: img.style.transform, fond: getComputedStyle(b).backgroundColor }; };
  return { haute: await essai(100, 400, false), ordinaire: await essai(300, 400, false), perso: await essai(300, 400, true) };
});
/* 24/12/2026 : même but (plus de fente dans un carré blanc), nouvelle règle
   (cadrerPhoto) : jamais plus de 38 % coupés, et la couleur du bord au lieu du blanc. */
ok("1. photo très haute (1:4) : agrandie, sans fond blanc", /scale\(/.test(r.haute.tr) && r.haute.fond !== "rgb(255, 255, 255)", JSON.stringify(r.haute));
ok("2. photo ordinaire (3:4) : elle remplit la vignette", r.ordinaire.fit === "cover", JSON.stringify(r.ordinaire));
ok("3. photo de l'utilisateur (cover) : inchangée", r.perso.fit === "cover", JSON.stringify(r.perso));
ok("4. aucune erreur JavaScript", erreurs.length === 0, erreurs.join(" | "));
await ctx.close(); await nav.close(); srv.close();
let tout = true; for (const [n, c, d] of etapes) { console.log((c ? "  ok    " : "  ECHEC ") + n + (d ? "  — " + d : "")); if (!c) tout = false; }
console.log(tout ? "\nTOUT EST CONFORME" : "\nECHEC"); process.exit(tout ? 0 : 1);
