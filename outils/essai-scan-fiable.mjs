/* © 2026 Magofeed — Tous droits réservés / All rights reserved.
   Titulaire des droits (mention légale) : Ilias Benabdellah. */
/* ESSAI — Le scan ne perd rien et n'invente rien (31/12/2026, phase 1).
   Vraie app, vrai catalogue, réseau coupé ; Open Food Facts est joué. */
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
const erreurs = [];
async function ouvrir(ls) {
  const ctx = await nav.newContext({ locale: "fr-BE", serviceWorkers: "block", viewport: { width: 390, height: 844 } }), pg = await ctx.newPage();
  await pg.route("**/*", r => r.request().url().startsWith(O + "/") ? r.continue() : r.abort());
  pg.on("pageerror", e => erreurs.push(String(e.message)));
  await pg.addInitScript(ls => { ["magoOnboard", "magoob", "magotuto", "magoCoach"].forEach(k => localStorage.setItem(k, "1")); if (!localStorage.getItem("essai")) { localStorage.setItem("essai", "1"); for (const k in ls) localStorage.setItem(k, ls[k]); } }, ls || {});
  await pret(pg, () => pg.goto(O + "/index.html", { waitUntil: "domcontentloaded" })); return pg;
}
async function pret(pg, aller) { await aller(); await pg.waitForFunction(() => window.DRINKS && DRINKS.length > 4000 && window.findFamilyDrink && document.readyState === "complete", null, { timeout: 40000 }); await pg.waitForTimeout(700); }
/* off : la fiche, null = inconnue, "panne" = pas de réponse */
const jouer = (pg, off) => pg.evaluate(off => { window.__off = off; window.__env = window.__env || []; window.fbAddFormatSuggestion = (...a) => { __env.push(a); return window.__sugg === "panne" ? Promise.reject(new Error("reseau")) : Promise.resolve(); };
  fetchOFFProduct = window.fetchOFFProduct = () => __off === "panne" ? Promise.reject(new Error("reseau")) : Promise.resolve(__off ? { status: 1, product: __off } : { status: 0 }); }, off);
const scan = async (pg, code, off) => { await jouer(pg, off); return pg.evaluate(async code => { show("scan"); submitManualCode(code); await new Promise(r => setTimeout(r, 450));
  const res = document.getElementById("scan-result"), b = document.getElementById("scan-btn"), e = scanHist.find(x => codeNu(x.code) === codeNu(code)) || {};
  const vl = document.getElementById("scan-vieux-lien"); return { txt: (res.innerText + (vl && !res.contains(vl) ? " | " + vl.innerText : "")).replace(/\s*\n+\s*/g, " | "), btn: b.style.display === "none" ? "" : b.textContent, choix: res.querySelectorAll(".kin-choice").length, nom: e.name, src: e.src, etat: findStatus(e).k }; }, code); };
const CANETTE = "5000112638769", COCA = { product_name: "Coca-Cola", product_name_fr: "Coca Cola 33cl", brands: "Coca-Cola", quantity: "33 cl", packaging_tags: ["en:can"], categories_tags: ["en:sodas", "en:colas"] };
const photo = async (pg, n) => { if (process.env.IMAGE) await pg.screenshot({ path: process.env.IMAGE + n + ".png" }); };

/* A. La canette d'Ilias, sur un téléphone qui avait retenu « Cola ». */
let pg = await ouvrir({ magoLiensCode: JSON.stringify({ [CANETTE]: 17860 }), magoScanHist: JSON.stringify([{ code: CANETTE, name: "Cola", brand: "Cola", cat: "Soda", ts: 1, src: "format", drinkId: 17860 }]) });
let r = await pg.evaluate(c => ({ etat: findStatus(scanHist[0]).k, gouts: pourToiContexte().scans.length, d: (drinkForBarcode(c) || {}).name || null }), CANETTE);
ok("1. le vieux lien « Cola » n'est plus affirmé nulle part, et le journal le garde « à vérifier »", r.etat === "averifier" && r.gouts === 0 && r.d === null, r);
r = await scan(pg, CANETTE, COCA); await photo(pg, "1");
ok("2. au scan : Coca-Cola Original, canette 33 cl, et l'ancien lien est rappelé", /Coca-Cola Original/.test(r.txt) && /Canette 33 cl/.test(r.txt) && /relié à « Cola »/.test(r.txt), r);
r = await pg.evaluate(async c => { document.getElementById("scan-btn").click(); await new Promise(r => setTimeout(r, 300)); return { d: drinkForBarcode(c).name, etat: findStatus(scanHist[0]).k, env: __env, reste: localStorage.getItem("magoSuggAttente") }; }, CANETTE);
ok("3. « Oui » relie à la bonne boisson et l'envoie", r.d === "Coca-Cola Original" && r.etat === "catalog" && r.env.length === 1 && r.env[0][0] === 1 && r.reste === "{}", r);
await pret(pg, () => pg.reload({ waitUntil: "domcontentloaded" })); r = await scan(pg, CANETTE, "panne");
ok("4. après fermeture, elle est reconnue même sans réseau", /Coca-Cola Original/.test(r.txt) && /catalogue/.test(r.txt), r); await pg.context().close();
pg = await ouvrir({ magoLiensCode: JSON.stringify({ [CANETTE]: 1 }) }); r = await scan(pg, CANETTE, COCA);
ok("5. un vieux lien juste est gardé sans rien demander", /Coca-Cola Original/.test(r.txt) && /catalogue/.test(r.txt), r); await pg.context().close();
pg = await ouvrir({ magoLiensCode: JSON.stringify({ "4006381333931": 10079 }) }); r = await scan(pg, "4006381333931", null);
const garde = await pg.evaluate(async () => { document.querySelector("#scan-vieux-lien button").click(); await new Promise(r => setTimeout(r, 300)); return (drinkForBarcode("4006381333931") || {}).id; });
ok("6. vieux lien qu'Open Food Facts ne connaît pas : un geste le reconfirme", /relié à/.test(r.txt) && garde === 10079, { r, garde });

/* B. Panne réseau. */
await pg.context().close(); pg = await ouvrir(); r = await scan(pg, "5901234123457", "panne"); await photo(pg, "2");
ok("7. sans réseau, le code est gardé et c'est dit", /gardé/.test(r.txt) && r.src === "attente" && r.btn === "Réessayer", r);
await pret(pg, () => pg.reload({ waitUntil: "domcontentloaded" })); await jouer(pg, { product_name: "Zorblax Kiwi", brands: "Zorblax" });
r = await pg.evaluate(async () => { const n = await identifierScansGardes(); return { n, nom: scanHist[0].name, file: localStorage.getItem("magoScansAttente"), lien: !!drinkForBarcode("5901234123457") }; });
ok("8. au retour du réseau, il est nommé sans être relié à quoi que ce soit", r.n === 1 && /Zorblax/.test(r.nom) && r.file === "{}" && !r.lien, r);
r = await scan(pg, "4012345678901", "panne"); await jouer(pg, COCA); r = await pg.evaluate(async () => { document.getElementById("scan-btn").click(); await new Promise(r => setTimeout(r, 400)); return document.getElementById("scan-result").innerText; });
ok("9. « Réessayer » relance la recherche du même code", /Coca-Cola Original/.test(r), r.replace(/\n+/g, " | "));
r = await pg.evaluate(async () => { window.__sugg = "panne"; confirmFamilyFormat(DRINKS.find(d => d.id === 1), "4012345678901", { type: "canette", cl: 33 }); await new Promise(r => setTimeout(r, 100)); const a = Object.keys(JSON.parse(localStorage.getItem("magoSuggAttente"))).length; window.__sugg = ""; viderSuggestions(); await new Promise(r => setTimeout(r, 100)); return { a, b: localStorage.getItem("magoSuggAttente") }; });
ok("10. une confirmation dont l'envoi échoue repart plus tard", r.a === 1 && r.b === "{}", r);
r = await pg.evaluate(async () => { const vrai = window.fetch, dit = async rep => { fetchWithTimeout = () => Promise.resolve(rep()); try { return (await vraiOFF("1")).status; } catch (e) { return "panne"; } }; const src = [...document.scripts].map(s => s.textContent).find(t => t.includes("function fetchOFFProduct(code){")); const i = src.indexOf("function fetchOFFProduct(code){"), j = src.indexOf("function findCachedScan", i); const vraiOFF = (0, eval)("(" + src.slice(i, j).trim() + ")"); void vrai;
  return [await dit(() => new Response('{"status":0}')), await dit(() => new Response("<html>", { status: 503 })), await dit(() => new Response('{"error":"trop"}', { status: 429 })), await dit(() => new Response('{"status":0}', { status: 404 }))]; });
ok("11. un serveur en panne n'est pas « produit inconnu »", JSON.stringify(r) === '[0,"panne","panne",0]', r);

/* C. Le catalogue du serveur. */
await pg.context().close(); pg = await ouvrir();
r = await pg.evaluate(() => { const nom = c => (drinkForBarcode(c) || {}).name || null; const avant = DRINKS.length;
  mergeCatalog([{ docId: "1", barcodes: ["5449000000286"], formats: [{ type: "bouteille", cl: 200 }] }, { docId: "8", barcodes: ["5060896625577"], formats: [{ type: "canette", cl: 77 }] }, { docId: "17781", barcodes: ["5000112658637"] }, { docId: "888888", barcodes: ["12345670"] }, { docId: "3", barcodes: [], barcodesRetires: ["5449000014535"] },
    { docId: "9", id: 999001, name: "Zorblax Kiwi", brand: "Zorblax", cat: "Exotique", barcodes: ["11", "12", "13", "14", "15", "16", "17"], formats: [{ type: "canette", cl: 25 }] }, { docId: "10", id: 999002, name: "Zorblax Fraise", brand: "Zorblax", cat: "Exotique", ai: true, barcodes: ["21"], formats: [{ type: "canette", cl: 25 }] }]);
  const z = DRINKS.find(d => d.id === 999001), y = DRINKS.find(d => d.id === 999002);
  return { valide: nom("5449000000286"), hamilton: nom("5060896625577"), f8: getDrinkFormats(DRINKS.find(d => d.id === 8)).some(f => f.cl === 77), fusion: nom("5000112658637"), retire: nom("5449000014535"), plus: DRINKS.length - avant, z: [z.barcodes.length, getDrinkFormats(z)], y: getDrinkFormats(y) }; });
ok("12. un code validé par l'admin est reconnu", r.valide === "Coca-Cola Original", r.valide);
ok("13. un code validé sur la mauvaise boisson reste à la bonne", /Hamilton/.test(r.hamilton) && !r.f8, r.hamilton);
ok("14. une validation posée sur une fiche fusionnée suit la fusion", /Coca-Cola Z/.test(r.fusion || ""), r.fusion);
ok("15. un code retiré par l'admin l'est vraiment", r.retire === null, r.retire);
ok("16. la fiche de la communauté garde ses codes et ses formats ; ceux d'une IA seule attendent", r.plus === 2 && r.z[0] === 7 && r.z[1].length === 1 && r.z[1][0].cl === 25 && r.y.length === 0, r);

/* D. Aucune contenance inventée. */
r = await pg.evaluate(() => { let faux = 0, inconnus = 0, vus = 0; DRINKS.filter(d => !d.community).forEach(d => { const g = getDrinkFormats(d); vus++; if (!g.length) inconnus++; g.forEach(f => { const su = (d.formats || []).some(x => memeFormat(x, f)) || (d.size && parseFormatFromOFF({ quantity: d.size }).cl === f.cl); if (!su) faux++; }); });
  let dessin = 0, dessines = 0; DRINKS.filter(d => !getDrinkFormats(d).length).forEach(d => { const h = artPourBoisson(d); if (h) dessines++; if (/>\s*[\d.,]+ ?cl\s*</.test(h || "")) dessin++; }); return { vus, inconnus, faux, dessin, dessines, connu: DRINKS.filter(d => (d.formats || []).length && /[\d.,]+ ?cl\s*</.test(artPourBoisson(d) || "")).length }; });
ok("17. chaque contenance affichée vient d'une donnée", r.vus > 4400 && r.faux === 0, r); ok("18. aucun dessin n'annonce une contenance inconnue", r.dessin === 0 && r.dessines > 1000 && r.connu > 300, r);
r = await pg.evaluate(async () => { const d = DRINKS.find(d => !getDrinkFormats(d).length && !articlesDe(d).length && d.cat === "Soda"); pick(d); await new Promise(r => setTimeout(r, 900)); const e = document.getElementById("res-fmt"); return { nom: d.name, puce: e.innerText, f: curFormat }; }); await photo(pg, "3");
ok("19. sans donnée, la fiche dit « Format à confirmer »", r.puce === "Format à confirmer" && r.f === null, r);
r = await pg.evaluate(() => [["6 x 33 cl"], ["24x330ml"], ["1,2 L (6x20cl)"], ["1.5L x 6"], ["355 ml"], ["12 fl oz"], ["1,5 l"], ["33cl"], [""], ["2 l", ["en:can"]], ["1 l", ["en:tetra-pak"]], ["33 cl", ["en:american-style"]], ["1 l", ["en:plastic", "en:bottle-cap"]], ["75 cl", ["en:glass", "en:bottle"]], ["33 cl", ["en:can", "en:bottle"]]].map(([q, t]) => { const f = parseFormatFromOFF({ quantity: q, packaging_tags: t }); return [f.type, f.cl, f.lot].join("/"); }));
ok("20. lecture des contenances : lots, onces, contradictions", r.join(" ") === "/33/6 /33/24 /20/6 /150/6 /35.5/0 /35.5/0 /150/0 /33/0 //0 /200/0 brique/100/0 /33/0 /100/0 bouteille verre/75/0 /33/0", r.join(" "));
ok("21. aucune erreur JavaScript", !erreurs.length, erreurs.slice(0, 3));
await nav.close(); srv.close(); console.log(rouge ? "\nECHEC" : "\nTOUT EST CONFORME"); process.exit(rouge ? 1 : 0);
