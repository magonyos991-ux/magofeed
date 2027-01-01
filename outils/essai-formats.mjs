/* © 2026 Magofeed — Tous droits réservés / All rights reserved.
   Titulaire des droits (mention légale) : Ilias Benabdellah. */
/* ESSAI — Une boisson, plusieurs articles ; et rien d'autre que des boissons
   (01/01/2027, phase 2). Vraie app, vrai catalogue ; Open Food Facts est joué. */
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { readFileSync } from "node:fs";
import { extname, join } from "node:path";
import { RACINE } from "./racine.mjs";
import { ouvrirNavigateur } from "./navigateur.mjs";
import { texteApp } from "./source-app.mjs";
const M = { ".html": "text/html", ".css": "text/css", ".js": "text/javascript", ".json": "application/json" };
const srv = createServer(async (q, s) => { let u = decodeURIComponent(q.url.split("?")[0]); if (u === "/") u = "/index.html";
  try { const b = await readFile(join(RACINE, u)); s.writeHead(200, { "content-type": M[extname(u)] || "application/octet-stream" }); s.end(b); } catch { s.writeHead(404); s.end(""); } });
await new Promise(r => srv.listen(0, r)); const O = "http://127.0.0.1:" + srv.address().port;
let nav; try { nav = await ouvrirNavigateur({}); } catch (e) { console.error("ARRET : aucun navigateur — rien mesuré"); srv.close(); process.exit(2); }
let rouge = 0; const ok = (n, c, d) => { if (!c) rouge++; console.log((c ? "  ok    " : "  ECHEC ") + n + "  — " + (typeof d === "string" ? d : JSON.stringify(d)).slice(0, 460)); };
const erreurs = [];
const ctx = await nav.newContext({ locale: "fr-BE", serviceWorkers: "block", viewport: { width: 390, height: 844 } }), pg = await ctx.newPage();
const PNG = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==", "base64");
await pg.route("**/*", r => { const u = r.request().url(); return u.startsWith(O + "/") ? r.continue() : u.includes("images.openfoodfacts.org") && !globalThis.__sansPhotos ? r.fulfill({ status: 200, contentType: "image/png", headers: { "access-control-allow-origin": "*" }, body: PNG }) : r.abort(); });
pg.on("pageerror", e => erreurs.push(String(e.message)));
await pg.addInitScript(() => { ["magoOnboard", "magoob", "magotuto", "magoCoach"].forEach(k => localStorage.setItem(k, "1")); if (!localStorage.getItem("fav0")) { localStorage.setItem("fav0", "1"); localStorage.setItem("magoScanHist", JSON.stringify([{ code: "3017620422003", name: "Pâte à tartiner", brand: "X", cat: "", ts: 1, src: "off" }, { code: "5449000000088", name: "Fanta Orange", brand: "Fanta", cat: "Soda", ts: 2, src: "catalog", drinkId: 2 }])); } });
const pret = async aller => { await aller(); await pg.waitForFunction(() => window.DRINKS && DRINKS.length > 4000 && window.ARTICLES_OFF && window.findFamilyDrink && document.readyState === "complete", null, { timeout: 45000 }); await pg.waitForTimeout(800); };
await pret(() => pg.goto(O + "/index.html", { waitUntil: "domcontentloaded" }));
const jouer = off => pg.evaluate(off => { window.__off = off; window.fbAddFormatSuggestion = () => Promise.resolve(); window.__prop = window.__prop || []; window.fbAddDiscovery = (...a) => { __prop.push(a); return Promise.resolve({}); };
  fetchOFFProduct = window.fetchOFFProduct = () => __off === "panne" ? Promise.reject(new Error("reseau")) : Promise.resolve(__off ? { status: 1, product: __off } : { status: 0 }); }, off);
const scan = async (code, off) => { await jouer(off); return pg.evaluate(async code => { show("scan"); submitManualCode(code); await new Promise(r => setTimeout(r, 450)); const res = document.getElementById("scan-result"), b = document.getElementById("scan-btn"); return { txt: res.innerText.replace(/\s*\n+\s*/g, " | "), btn: b.style.display === "none" ? "" : b.innerText }; }, code); };
const cle = () => pg.evaluate(async () => { document.getElementById("scan-btn").click(); await new Promise(r => setTimeout(r, 500)); });
const pilule = () => pg.evaluate(() => ({ t: document.getElementById("res-fmt").innerText.trim(), note: document.getElementById("res-art").innerText, on: !!document.querySelector(".fmt-pil.on"), img: (document.querySelector("#res-emoji img") || {}).src || "", fiche: document.getElementById("s-results").classList.contains("on"), carte: document.getElementById("explore-map-host") ? document.getElementById("explore-map-host").classList.contains("in") : false }));
const COCA = { product_name: "Coca-Cola", brands: "Coca-Cola", quantity: "33 cl", packaging_tags: ["en:can"], categories_tags: ["en:beverages", "en:sodas"], image_front_url: "https://images.openfoodfacts.org/images/products/500/011/263/8769/front_fr.35.400.jpg" };

/* A. Le catalogue entier : rien d'inventé. */
let r = await pg.evaluate(() => { const table = new Map(ARTICLES_OFF.split(";").map(l => [l.slice(0, l.indexOf("|")), l.slice(l.indexOf("|") + 1)])); let n = 0, faux = [], photo = [], compte = {}, multi = 0;
  DRINKS.forEach(d => { const l = articlesDe(d); if (l.length > 1) multi++; l.forEach(a => { n++; compte[_rayonArticle(a)] = (compte[_rayonArticle(a)] || 0) + 1;
    if (a.codes.length) a.codes.forEach(c => { const m = (table.get(codeNu(c)) || "").match(/^([a-z]?)([\d.]*)(?:x(\d+))?/) || []; if ((a.type || null) !== (({ c: "canette", p: "bouteille plastique", v: "bouteille verre", b: "bouteille", k: "brique", g: "gourde" })[m[1]] || null) || Math.abs((a.cl || 0) - (+m[2] || 0)) > .6 || a.lot !== (+m[3] || 0)) faux.push(d.id + ":" + c); if (!porteCode(d.barcodes, c)) faux.push("code " + c); });
    else if (!getDrinkFormats(d).some(f => (f.type || null) === a.type && (f.cl || null) === a.cl)) faux.push(d.id);
    if (a.img && /openfoodfacts/.test(a.img) && a.codes.length && !a.codes.some(c => a.img.replace(/\D/g, "").includes(codeNu(c)))) photo.push(d.id); }); });
  return { n, multi, adresse: !DRINKS.some(d => articlesDe(d).some(a => a.img && a.codes.length && !/^https:\/\/images\.openfoodfacts\.org\/images\/products\/(\d{3}\/){3}\d+\/front_[a-z]{2}\.\d+\.400\.jpg$/.test(a.img) && /front_/.test(a.img))), compte, faux: faux.slice(0, 5), photo: photo.slice(0, 5), nf: faux.length, np: photo.length }; });
ok("1. chaque format affiché vient d'une donnée, jamais d'une supposition", r.n > 5000 && r.nf === 0, r);
ok("2. la photo d'un format est celle d'un de ses codes-barres", r.np === 0 && r.adresse, { photo: r.photo, adresse: r.adresse });
ok("3. canettes, plastique, verre, briques et packs sont séparés", ["canette", "bouteille plastique", "bouteille verre", "brique", "pack"].every(k => r.compte[k] > 20), r.compte);
r = await pg.evaluate(() => ({ ids: DRINKS.length, uniques: new Set(DRINKS.map(d => String(d.id))).size, ecartes: Object.keys(CODES_ECARTES).filter(c => drinkForBarcode(c)), gardes: Object.keys(CODES_ECARTES).filter(c => DRINKS.some(d => porteCode(d.barcodes, c))).length, montres: DRINKS.flatMap(d => articlesDe(d).flatMap(a => a.codes)).filter(c => CODES_ECARTES[codeNu(c)] != null) }));
ok("4. les 11 codes contredits n'ouvrent plus la mauvaise boisson, et restent dans les données", r.ecartes.length === 0 && r.gardes === 11 && r.montres.length === 0 && r.ids === r.uniques, r);

/* B. Le scan ouvre le bon article. */
await scan("5000112638769", COCA); await cle(); await scan("5000112638769", COCA); await cle(); r = await pilule();
ok("5. la canette d'Ilias : la fiche s'ouvre sur « Canette 33 cl », sans passer par la carte", r.t === "Canette 33 cl" && r.on && r.fiche && !r.carte && r.note === "Ton scan" && /5000112638769/.test(r.img.replace(/\D/g, "")), r);
const deux = await pg.evaluate(() => { const l = articlesDe(DRINKS.find(d => d.id === 1)).filter(a => a.codes.length && a.img && !a.lot && a.type); return [l.find(a => a.type === "canette" && a.cl === 33).codes[0], l.find(a => a.type === "bouteille plastique" && a.cl === 150).codes[0]]; });
const vus = []; for (const c of deux) { await scan(c, "panne"); await cle(); vus.push(await pilule()); }
ok("6. deux codes de la même boisson ouvrent deux articles, chacun avec sa photo", vus[0].t === "Canette 33 cl" && /^Bouteille plastique 1,5 L$/.test(vus[1].t) && vus.every((v, i) => v.img.replace(/\D/g, "").includes(deux[i].replace(/^0+/, ""))) && vus[0].img !== vus[1].img, vus.map(v => v.t + " " + v.img.slice(-34)));
r = await pg.evaluate(async () => { pick(DRINKS.find(d => d.id === 1)); await new Promise(r => setTimeout(r, 300)); openDrinkInfoFromMap(); await new Promise(r => setTimeout(r, 200)); return { t: document.getElementById("res-fmt").innerText.trim(), choisi: articleChoisi() }; });
ok("7. ouverte sans scan, une boisson à plusieurs formats n'en choisit aucun", /^\d+ formats$/.test(r.t) && r.choisi === null, r);
r = await pg.evaluate(async () => { ouvrirFormats(); const a = articlesDe(curSel).find(a => a.type === "bouteille plastique" && a.cl === 200); const b = document.querySelector('[data-k="' + a.k + '"]'), h = b.getBoundingClientRect().height; b.click(); await new Promise(r => setTimeout(r, 100)); const t = document.getElementById("fmt-corps").innerText; const v = _volumeMl(curSel); document.querySelector("#fmt-feuille .claim-cancel").click(); await new Promise(r => setTimeout(r, 400)); return { h, rayons: [...new Set(articlesDe(curSel).map(_rayonArticle))].length, t: t.replace(/\n+/g, " | ").slice(0, 190), v, pil: document.getElementById("res-fmt").innerText.trim(), ferme: !document.getElementById("fmt-feuille") }; });
ok("8. la feuille : un geste choisit, dit le code et la source, et le sucre suit la contenance", r.h >= 44 && /Open Food Facts, pas encore vérifié/.test(r.t) && /\d{8,13}/.test(r.t) && r.v === 2000 && r.pil === "Bouteille plastique 2 L" && r.ferme, r);
r = await pg.evaluate(async () => { const d = DRINKS.find(d => !articlesDe(d).length); pick(d, { code: "x" }); await new Promise(r => setTimeout(r, 300)); return { t: document.getElementById("res-fmt").innerText.trim(), f: curFormat }; });
ok("9. sans donnée : « Format à confirmer »", r.t === "Format à confirmer" && !r.f, r);
globalThis.__sansPhotos = true;
r = await pg.evaluate(async c => { const d = DRINKS.find(d => d.id === 1); pick(d, { code: c }); await new Promise(r => setTimeout(r, 900)); photoArticlePerdue(document.querySelector("#res-emoji img")); return document.getElementById("res-art").innerText; }, deux[0]);
ok("10. photo de l'article introuvable : l'app dit qu'elle montre celle d'un autre format", /photo d'un autre format/i.test(r), r); globalThis.__sansPhotos = false;
await scan("5449000000088", { product_name: "Fanta Lemon", brands: "Fanta", quantity: "1 l", categories_tags: ["en:sodas"] }); r = await pg.evaluate(() => ({ t: document.getElementById("scan-result").innerText, h: findStatus({ code: "5449000000088", name: "Fanta Orange", cat: "Soda", src: "catalog", drinkId: 2 }).k }));
ok("11. Fanta Lemon n'est plus affirmé « Fanta Orange » : l'app demande", /peut-être|Lemon|Citron/i.test(r.t) && !/Déjà scanné|au catalogue !/.test(r.t) && r.h === "averifier", { t: r.t.replace(/\n+/g, " | ").slice(0, 200), h: r.h });
r = await pg.evaluate(() => { const d = DRINKS.find(d => d.id === 2); confirmFamilyFormat(d, "5449000000088", null); return (drinkForBarcode("5449000000088") || {}).id; });
ok("12. si la personne confirme quand même, sa réponse est respectée", r === 2, String(r));

/* C. Les magasins. */
r = await pg.evaluate(async code => { const t = Date.now(), d = DRINKS.find(d => d.id === 1); STORES.length = 0; STORES.push({ id: "vieux", fbId: "vieux", name: "Ancien", lat: 50.88, lng: 4.34, dist: 200, drinks: [1], confirmations: { 1: 3 }, confirmedAt: { 1: t }, seenAt: { 1: t } }, { id: "neuf", fbId: "neuf", name: "Nouveau", lat: 50.88, lng: 4.35, dist: 300, drinks: [], confirmations: {} });
  window.__ajout = []; window.fbAddDrinkToStore = (...a) => { __ajout.push(a); return Promise.resolve(); }; window.fbAddReport = () => Promise.resolve();
  _ecrireRattachement(STORES[1], { drinkId: 1, code, from: "scan" }); pick(d, { code }); await new Promise(r => setTimeout(r, 300));
  const a = articleChoisi(), un = { ajout: __ajout, avec: magasinsAvecArticle(a).map(s => s.id), ancien: STORES[0].articlesVus || null, liste: document.getElementById("store-list").innerText.replace(/\n+/g, " | ").slice(0, 400) };
  const b = articlesDe(d).find(x => x.cl === 150 && x.type === "bouteille plastique"); choisirArticle(b.k); un.autre = document.querySelector(".fmt-dispo").innerText;
  STORES[1].absentAt = { 1: t + 7200000 }; un.rupture = magasinsAvecArticle(a).length; return un; }, deux[0]);
ok("13. un signalement après scan porte le code lu, et seulement lui", r.ajout.length === 1 && r.ajout[0][2] === deux[0].replace(/^0+/, "") && r.avec.join() === "neuf", r);
ok("14. l'ancien signalement reste, sans format attribué", r.ancien === null && /Ancien/.test(r.liste), r.liste);
ok("15. un format que personne n'a signalé le dit ; une rupture plus récente annule", /aucun magasin signalé pour ce format/.test(r.autre) && r.rupture === 0, { autre: r.autre, rupture: r.rupture });
r = await pg.evaluate(() => { const e = envoiDecrire("ajout", "neuf", 1, { c: "5449000000996" }), v = envoiDecrire("ajout", "neuf", 1, {}); return { c: e.c, ancien: "c" in v }; });
const src = texteApp(RACINE), maj = new Function("arrayUnion", "increment", src.slice(src.indexOf("function _majAjout"), src.indexOf("/* Memorise le magasin ou une decouverte")) + "return _majAjout;")(x => x, x => x);
ok("16. hors connexion, le code attend avec le signalement ; un envoi d'une ancienne version passe tel quel", r.c === "5449000000996" && !r.ancien && Object.keys(maj({ did: 1, t: 1e12, qui: "x", c: "5449000000996" }, 0)).includes("articlesVus.1.5449000000996") && !Object.keys(maj({ did: 1, t: 1e12, qui: "x" }, 0)).some(k => /articlesVus/.test(k)), r);

/* D. La recherche. */
const cherche = q => pg.evaluate(async q => { show("search"); setSearchMode("drinks"); const e = document.getElementById("q"); e.value = q; renderList(); await new Promise(r => setTimeout(r, 120)); return [...document.querySelectorAll("#search-list .ritem")].slice(0, 6).map(x => x.innerText.replace(/\n+/g, " | ")); }, q);
r = { a: await cherche("coca 33cl"), b: await cherche("coca canette"), c: await cherche("fanta bouteille verre"), d: await cherche("coca pack"), e: await cherche("7up"), f: await cherche("coca 77cl") };
ok("17. « coca 33cl », « coca canette », « coca pack » trouvent le format", /Coca-Cola.*33 cl/.test(r.a[0] || "") && r.a.slice(0, 5).every(x => /33 cl/.test(x)) && r.b.slice(0, 4).every(x => /Canette/.test(x)) && /Pack de/.test(r.d[0] || ""), [r.a[0], r.b[0], r.d[0]]);
ok("18. une recherche sans format marche comme avant, un format inconnu laisse la boisson", /7up/i.test(r.e[0] || "") && /Coca/.test(r.f[0] || "") && await pg.evaluate(() => /pas encore connu/.test(document.getElementById("search-list").innerText)), [r.e[0], r.f[0]]);
await cherche("coca canette"); r = await pg.evaluate(async () => { [...document.querySelectorAll("#search-list .ritem")].find(x => /Canette/.test(x.innerText)).click(); await new Promise(r => setTimeout(r, 300)); return articleChoisi() && articleChoisi().type; });
ok("19. ouvrir un résultat garde le format cherché", r === "canette", String(r));

/* E. Rien d'autre que des boissons sans alcool. */
const BISCUIT = { product_name: "Petits Beurre Test", brands: "Zorblax", categories_tags: ["en:plant-based-foods-and-beverages", "en:plant-based-foods", "en:snacks", "en:biscuits"] };
const nProp = () => pg.evaluate(() => ({ p: __prop.length, d: DISCOVERIES.length }));
const avant = await nProp();
r = await scan("4006381333931", BISCUIT); let j = await pg.evaluate(() => ({ k: findStatus(scanHist[0]).k, carte: document.querySelector(".find-card").innerText }));
ok("20. un biscuit scanné : refusé, aucun bouton pour l'ajouter, et le journal ne le propose pas", /Ce n'est pas une boisson/.test(r.txt) && r.btn === "" && j.k === "horssujet" && !/Proposer/i.test(j.carte), { r, j });
r = await pg.evaluate(async () => { addDiscovery("Petits Beurre Test", "Zorblax", "4006381333931", ""); addDiscovery("Confiture de fraises", "", "5901234123457", ""); addDiscovery("Truc", "", "5901234123457", "Snacks"); await new Promise(r => setTimeout(r, 200)); return 1; });
ok("21. les autres portes sont fermées aussi : correction, nom tapé, rayon", JSON.stringify(await nProp()) === JSON.stringify(avant), await nProp());
await scan("5012345678900", "panne"); await jouer("panne"); await pg.evaluate(async () => { addDiscovery("Machin Croquant", "", "5012345678900", ""); await new Promise(r => setTimeout(r, 200)); });
const hors = await nProp(); await jouer(BISCUIT); r = await pg.evaluate(async () => { await identifierScansGardes(); addDiscovery("Machin Croquant", "", "5012345678900", ""); await new Promise(r => setTimeout(r, 200)); return { k: findStatus(scanHist.find(e => e.code === "5012345678900")).k, n: natureConnue("5012345678900") }; });
ok("22. scanné hors connexion : rien n'est créé, puis identifié comme aliment, il reste dehors", JSON.stringify(hors) === JSON.stringify(avant) && JSON.stringify(await nProp()) === JSON.stringify(avant) && r.k === "horssujet" && r.n === "aliment", r);
r = await scan("3017620422003", { ...BISCUIT, product_name: "Pâte à tartiner" }); if (r.btn) await cle(); const apres = await pg.evaluate(() => document.getElementById("scan-result").innerText);
ok("23. un aliment scanné AVANT cette version est revérifié au moment de l'ajouter", JSON.stringify(await nProp()) === JSON.stringify(avant) && /pas une boisson/.test(apres), apres.replace(/\n+/g, " | "));
await scan("4012345678901", { product_name: "Zorblax Mystère", brands: "Zorblax" }); await cle(); r = await pg.evaluate(async () => { const f = document.getElementById("nature-feuille"), t = f ? f.innerText : ""; const n0 = __prop.length; if (f) f.querySelector(".claim-cancel").click(); await new Promise(r => setTimeout(r, 400)); const n1 = __prop.length; addDiscovery("Zorblax Mystère", "Zorblax", "4012345678901", ""); document.querySelector("#nature-feuille .claim-send").click(); await new Promise(r => setTimeout(r, 200)); return { t: t.slice(0, 60), non: n1 - n0, oui: __prop.length - n1 }; });
ok("24. quand personne ne sait, la personne doit le déclarer ; « non » n'envoie rien", /sans alcool/.test(r.t) && r.non === 0 && r.oui === 1, r);
await jouer({ product_name: "Zorblax Cola", brands: "Zorblax", categories_tags: ["en:beverages", "en:sodas"] }); r = await pg.evaluate(async () => { const n = __prop.length; addDiscovery("Zorblax Cola", "Zorblax", "4260000000011", "Soda"); await new Promise(r => setTimeout(r, 200)); return __prop.length - n; });
ok("25. une vraie boisson passe sans question", r === 1, String(r));
await jouer(BISCUIT); r = await pg.evaluate(async () => { const n = DRINKS.length; window.__promu = 0; window.fbPromoteDiscovery = () => { __promu++; return Promise.resolve(); }; promoteDiscovery({ id: "4260000000028", barcode: "4260000000028", name: "Ancien Passager", cat: "Autre" }); await new Promise(r => setTimeout(r, 250)); mergeCatalog([{ id: 990001, docId: "990001", name: "Zorblax Barre", brand: "Z", cat: "Snacks", barcodes: ["99000100"] }, { id: 990002, docId: "990002", name: "Zorblax Jus", brand: "Z", cat: "Jus", barcodes: ["99000200"] }]); return { promu: __promu, plus: DRINKS.length - n, rayon: CATS.includes("Snacks") || VALID_CATS.includes("Snacks") }; });
ok("26. ni la promotion, ni une fiche du serveur ne font entrer un aliment", r.promu === 0 && r.plus === 1 && !r.rayon, r);
r = await pg.evaluate(() => [["en:beverages", "en:hot-beverages", "en:teas", "en:tea-bags"], ["en:beverages", "en:coffees", "en:ground-coffees"], ["en:snacks", "en:chocolates"], ["en:dairies", "en:yogurts"], ["en:dairies", "en:yogurts", "en:yogurt-drinks"], ["en:dairies", "en:milks-liquid-and-powder", "en:milks"], ["en:energy-drinks", "en:energy-drink-without-sugar-and-with-artificial-sweeteners"], ["fr:boissons", "fr:boissons-gazeuses"], []].map(natureCategories).join(" "));
ok("27. le tri : thé en sachets, café moulu, yaourt à boire, lait, édulcorants", r === "aliment aliment aliment aliment boisson boisson boisson boisson inconnu", r);
const ia = readFileSync(join(RACINE, "functions-a-deployer/catalogue-ia.js"), "utf8"), rb = new Function(ia.slice(ia.indexOf("const RAYON_BOISSON"), ia.indexOf("const norm =")) + "return rayonBoisson;")();
ok("28. le serveur a le même verrou (pas encore déployé)", rb("en:plant-based-foods-and-beverages, en:biscuits") === false && rb("en:beverages, en:sodas") === true && rb("") === null && /fiche\.drink !== true/.test(ia), [rb("en:biscuits"), rb("en:sodas"), rb("")]);

/* F. Ce qui appartient aux gens. */
r = await pg.evaluate(async () => { localStorage.setItem("temoin", "1"); const d = DRINKS.find(d => d.id === 1); const av = favorites.length; if (favorites.indexOf(1) === -1) toggleFav(1); pick(d, { type: "canette", cl: 33 }); await new Promise(r => setTimeout(r, 200)); return { fav: favorites.indexOf(1) !== -1, av, id: curSel.id }; });
ok("29. favoris et identifiants restent ceux de la boisson, quel que soit le format ouvert", r.fav && r.id === 1, r);
ok("30. aucune erreur JavaScript", !erreurs.length, erreurs.slice(0, 3));
await nav.close(); srv.close(); console.log(rouge ? "\nECHEC" : "\nTOUT EST CONFORME"); process.exit(rouge ? 1 : 0);
