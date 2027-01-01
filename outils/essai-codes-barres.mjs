/* © 2026 Magofeed — Tous droits réservés / All rights reserved.
   Titulaire des droits (mention légale) : Ilias Benabdellah. */
/* ESSAI — Un code inconnu ne devient jamais une autre boisson (29/12/2026).
   Le vrai catalogue et la vraie app : 1-2 les codes connus ; 3 chaque boisson
   cachée puis « scannée » ; 4-5 des cas choisis ; 6 le vrai écran du scan. */
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join } from "node:path";
import { RACINE } from "./racine.mjs";
import { ouvrirNavigateur } from "./navigateur.mjs";
const M = { ".html": "text/html", ".css": "text/css", ".js": "text/javascript", ".json": "application/json" };
const srv = createServer(async (q, s) => { let u = decodeURIComponent(q.url.split("?")[0]); if (u === "/") u = "/index.html";
  try { const b = await readFile(join(RACINE, u)); s.writeHead(200, { "content-type": M[extname(u)] || "application/octet-stream" }); s.end(b); } catch { s.writeHead(404); s.end(""); } });
await new Promise(r => srv.listen(0, r)); const O = "http://127.0.0.1:" + srv.address().port;
let nav; try { nav = await ouvrirNavigateur({}); } catch (e) { console.error("ARRET : aucun navigateur — rien mesuré"); srv.close(); process.exit(2); }
let rouge = 0; const ok = (n, c, d) => { if (!c) rouge++; console.log((c ? "  ok    " : "  ECHEC ") + n + "  — " + (typeof d === "string" ? d : JSON.stringify(d)).slice(0, 420)); };
const ctx = await nav.newContext({ locale: "fr-BE", serviceWorkers: "block" }), pg = await ctx.newPage();
await pg.route("**/*", r => r.request().url().startsWith(O + "/") ? r.continue() : r.abort());
await pg.addInitScript(() => ["magoOnboard", "magoob", "magotuto", "magoCoach"].forEach(k => localStorage.setItem(k, "1")));
await pg.goto(O + "/index.html", { waitUntil: "domcontentloaded" });
await pg.waitForFunction(() => window.DRINKS && DRINKS.length > 4000 && window.findFamilyDrink && window._statsReady !== null, null, { timeout: 40000 });
const a = await pg.evaluate(() => { let n = 0, faux = 0, cle = 0; DRINKS.forEach(d => (d.barcodes || []).forEach(c => { n++; if (!validGTIN(String(c))) cle++; const t = drinkForBarcode(String(c)); if (codeEcarte(c, d.id) ? t : !t || t.id !== d.id) faux++; })); return { n, faux, cle }; });
ok("1. chaque code du catalogue rend exactement sa boisson, sauf les codes contredits qui redemandent", a.n > 6000 && a.faux === 0, a);
ok("2. aucune clé de contrôle fausse", a.cle === 0, a.cle);
const b = await pg.evaluate(() => { const mots = d => normFamilyTxt(d.name).split(/[^a-z0-9]+/).filter(Boolean).sort().join(" "), f = []; let vus = 0;
  for (let i = 0; i < DRINKS.length; i++) { const d = DRINKS.splice(i, 1)[0]; const x = findFamilyDrink(d.name, d.brand); DRINKS.splice(i, 0, d); vus++; if (x && mots(x) !== mots(d)) f.push(d.name + " -> " + x.name); }
  return { vus, n: f.length, f: f.filter((_, i) => i % Math.ceil(f.length / 40 || 1) === 0) }; });
ok("3. boisson absente du catalogue : (presque) jamais une autre à la place (≤ 30, les doublons du catalogue)", b.n <= 30, b.n + " sur " + b.vus); if (process.env.VOIR) console.log(b.f.join("\n"));
const c = await pg.evaluate(() => { const f = (n, m) => { const x = findFamilyDrink(n, m); return x ? x.name : null; }; return {
  memes: [["Coca-Cola", "Coca-Cola"], ["Coca-Cola Original 33 cl", "Coca-Cola"], ["Coca Cola canette 0,5 L", "Coca-Cola"], ["Coca-Cola Original 6 x 33cl", "Coca-Cola"]].map(x => f(...x)),
  autres: [["Reign Melon Mania", "Reign"], ["Pago Nectar Bio Abricot Test", "Pago"], ["Auchan Cola Test zéro", "Auchan"], ["Coca-Cola Original Pêche blanche", "Coca-Cola"], ["Cuvée du quartier cola", "Cuvée du quartier"], ["Coca-Cola boisson énergisante test", "Coca-Cola"]].map(x => [x[0], f(...x)]),
  soi: DRINKS.filter(d => { const x = findFamilyDrink(d.name, d.brand); return x && normFamilyTxt(x.name) === normFamilyTxt(d.name); }).length }; });
ok("4. un autre format de la même boisson est reconnu", c.memes.every(x => x === "Coca-Cola Original"), c.memes);
ok("5. un autre goût ou une autre marque ne l'est pas", c.autres.every(x => x[1] === null || x[1] === x[0]), c.autres);
ok("5b. le nom exact du catalogue retrouve sa fiche", c.soi >= 4440, c.soi + " sur 4450");
/* 6. le vrai écran : trois lectures du même code, puis la fiche Open Food Facts. */
const scan = (nom, marque) => pg.evaluate(async ({ nom, marque }) => { localStorage.removeItem("magoScanHist"); window.scanHist = []; window.fetchOFFProduct = () => Promise.resolve({ status: 1, product: { product_name: nom, brands: marque, quantity: "50 cl", categories_tags: ["en:beverages"] } });
  try { fetchOFFProduct = window.fetchOFFProduct; } catch (e) { } qualiteLecture = () => 0; for (let i = 0; i < 5; i++) onBarcodeDetected({ codeResult: { code: "5901234123457" } }); await new Promise(r => setTimeout(r, 600));
  const r = document.getElementById("scan-result"); return { texte: r.textContent.slice(0, 160), choix: r.querySelectorAll(".kin-choice").length, note: (scanHist[0] || {}).name, id: (scanHist[0] || {}).drinkId || null }; }, { nom, marque });
let r = await scan("Reign Melon Essai", "Reign"); ok("6. autre goût : l'app demande et ne note aucune boisson à la place", r.choix >= 1 && r.id === null && /Reign Melon Essai/.test(r.note), r);
r = await scan("Coca-Cola", "Coca-Cola"); ok("7. autre format : proposé directement", r.choix === 0 && r.id === 1, r);
await nav.close(); srv.close(); console.log(rouge ? "\nECHEC" : "\nTOUT EST CONFORME"); process.exit(rouge ? 1 : 0);
