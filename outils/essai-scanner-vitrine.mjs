/* ESSAI — Le scanner avec la Vitrine (22/12/2026, avant la mise en production).
   La Vitrine a touché au scanner : le bouton central orange, la pilule de
   la recherche, et le compte des scans (vues et scans séparés le 18/12,
   compteur historique figé dans magoScanBase). Aucun essai ne le couvrait.
   1. le bouton central ouvre l'écran du scanner ;
   2. la pilule « Scanner » de la recherche est cachée en Vitrine (un seul scanner) ;
   3. un vrai scan est noté : historique, magoScansReels, scansAcquis +1 ;
   4. rescanner le même code ne double ni l'historique ni le compteur ;
   5. ouvrir une fiche (une vue) ne compte PAS comme un scan ;
   6. le compteur d'un utilisateur existant est préservé : sa base figée vaut
      son ancien nombre et ne descend jamais ;
   7. zéro erreur JavaScript. */
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join } from "node:path";
import { RACINE } from "./racine.mjs";
import { ouvrirNavigateur, playwright } from "./navigateur.mjs";
const R = RACINE, M = { ".html": "text/html", ".css": "text/css", ".js": "text/javascript", ".json": "application/json", ".svg": "image/svg+xml", ".png": "image/png" };
const srv = createServer(async (q, s) => { let u = decodeURIComponent(q.url.split("?")[0]); if (u === "/") u = "/index.html";
  try { const b = await readFile(join(R, u)); s.writeHead(200, { "content-type": M[extname(u)] || "application/octet-stream" }); s.end(b); } catch { s.writeHead(404); s.end(""); } });
await new Promise(r => srv.listen(0, r)); const O = "http://127.0.0.1:" + srv.address().port;
let nav, devices; try { devices = (await playwright()).devices; nav = await ouvrirNavigateur({}); } catch (e) { console.error("ARRET : aucun navigateur — rien mesuré"); srv.close(); process.exit(2); }
const etapes = []; const ok = (n, c, d) => etapes.push([n, !!c, d || ""]); const erreurs = [];
const ctx = await nav.newContext({ ...devices["iPhone 13"], locale: "fr-BE", permissions: [] });
const pg = await ctx.newPage(); pg.on("pageerror", e => erreurs.push(String(e.message).slice(0, 150)));
await pg.route("**/*", r => r.request().url().startsWith(O + "/") ? r.continue() : r.abort());
/* Un utilisateur EXISTANT : 7 boissons déjà « scannées » à l'ancienne (scanCounts local). */
await pg.addInitScript(() => { try { ["magoOnboard", "magoob", "magotuto", "magoCoach"].forEach(k => localStorage.setItem(k, "1"));
  if (!localStorage.getItem("magoEssaiPose")) { localStorage.setItem("magoEssaiPose", "1"); localStorage.setItem("magoscans", JSON.stringify({ 1: 2, 2: 1, 3: 1, 4: 5, 5: 1, 6: 1, 7: 1 })); localStorage.setItem("magoscansRepare", "1"); } } catch (e) {} });
await pg.goto(O + "/index.html", { waitUntil: "domcontentloaded" });
await pg.waitForFunction(() => window.DRINKS && DRINKS.length > 100 && window.renderVitrine, null, { timeout: 40000 });
await pg.waitForTimeout(1500);
const cle = await pg.evaluate(() => { const m = String(Function.prototype.toString.call(window.incrementScan || function () {})).match(/["'](mago[A-Za-z]*)["']/); return { scanCounts: typeof scanCounts === "object" ? Object.keys(scanCounts).length : -1 }; });
const base0 = await pg.evaluate(() => ({ acquis: scansAcquis(), base: localStorage.getItem("magoScanBase"), anciens: Object.keys(scanCounts || {}).length }));
ok("6. utilisateur existant : son compteur historique est gardé (base figée = ses anciens scans)", base0.anciens === 7 && Number(base0.base) === 7 && base0.acquis === 7, JSON.stringify(base0));
/* 1-2 */
await pg.click('.ntab[data-screen="scan"]'); await pg.waitForTimeout(800);
const ecran = await pg.evaluate(() => { const s = document.getElementById("s-scan"); return s && (s.classList.contains("active") || getComputedStyle(s).display !== "none"); });
ok("1. le bouton central ouvre le scanner", ecran);
await pg.evaluate(() => { try { navTo("home"); } catch (e) { show("home"); } }); await pg.waitForTimeout(500);
const pilule = await pg.evaluate(() => { const p = document.querySelector(".vt-scan-pill"); return p ? getComputedStyle(p).display : "absente"; });
ok("2. en Vitrine, un seul scanner : la pilule de la recherche est cachée", pilule === "none" || pilule === "absente", pilule);
/* 3-4 */
const scan = await pg.evaluate(() => { const d = DRINKS.find(x => x.ean || x.code) || DRINKS[0]; const code = String(d.ean || d.code || "5449000000996");
  const a = scansAcquis(); recordScan(code, d.name, d.brand || "", "", "camera", d.id); const b = scansAcquis();
  recordScan(code, d.name, d.brand || "", "", "camera", d.id); const c = scansAcquis();
  return { a, b, c, hist: scanHist.filter(e => codeNu(e.code) === codeNu(code)).length, reels: Object.keys(JSON.parse(localStorage.getItem("magoScansReels") || "{}")).length }; });
ok("3. un vrai scan est noté (historique, scans réels, compteur +1)", scan.b === scan.a + 1 && scan.hist === 1 && scan.reels === 1, JSON.stringify(scan));
ok("4. rescanner le même code ne double rien", scan.c === scan.b && scan.hist === 1, JSON.stringify(scan));
/* 5 */
const vue = await pg.evaluate(() => { const a = scansAcquis(); const d = DRINKS[42]; pick(d); return { a, b: scansAcquis(), vues: Object.keys(JSON.parse(localStorage.getItem("magoVues") || "{}")).length }; });
ok("5. ouvrir une fiche est une vue, pas un scan", vue.b === vue.a && vue.vues >= 1, JSON.stringify(vue));
/* 6 bis : recharger ne fait pas descendre le compteur */
await pg.reload({ waitUntil: "domcontentloaded" }); await pg.waitForFunction(() => window.DRINKS && DRINKS.length > 100, null, { timeout: 40000 }); await pg.waitForTimeout(800);
const apres = await pg.evaluate(() => scansAcquis());
ok("6b. après rechargement, le compteur n'a pas bougé", apres === scan.c, apres + " (avant : " + scan.c + ")");
ok("7. aucune erreur JavaScript", erreurs.length === 0, erreurs.slice(0, 3).join(" | "));
await ctx.close(); await nav.close(); srv.close();
let tout = true; for (const [n, c, d] of etapes) { console.log((c ? "  ok    " : "  ECHEC ") + n + (d ? "  — " + d : "")); if (!c) tout = false; }
console.log(tout ? "\nTOUT EST CONFORME" : "\nECHEC"); process.exit(tout ? 0 : 1);
