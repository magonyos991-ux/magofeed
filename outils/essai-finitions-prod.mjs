/* © 2026 Magofeed — Tous droits réservés / All rights reserved.
   Titulaire des droits (mention légale) : Ilias Benabdellah. */
/* ESSAI — Les finitions demandées par Ilias le 24/12/2026 après avoir essayé la
   Vitrine dans la PWA. Aucune donnée réelle : base fabriquée, réseau coupé.
   A. accueil et barre : catégories hors du défilement, vide sous la barre, mot
      « Scanner » lisible en clair et en sombre ;
   B. recommandation : rien d'écrit avant « Confirmer », retour visuel,
      modifier, retirer, raisons facultatives ;
   C. chasses : les miennes, celles de ma zone, les lointaines repliées ;
   D. tendances : sept jours datés, et le total sous son vrai nom ;
   E. Radar : doublons réunis, périmètre écrit ;
   F. magasins homonymes distingués, jusque dans un message ;
   G. photos : même taille de produit partout, jamais de dessin qui transparaît,
      pas de photo de dos ;
   H. zéro erreur JavaScript. */
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join } from "node:path";
import { RACINE } from "./racine.mjs";
import { ouvrirNavigateur } from "./navigateur.mjs";
import { texteApp } from "./source-app.mjs";
const R = RACINE, M = { ".html": "text/html", ".css": "text/css", ".js": "text/javascript", ".json": "application/json", ".svg": "image/svg+xml", ".png": "image/png" };
const srv = createServer(async (q, s) => { let u = decodeURIComponent(q.url.split("?")[0]); if (u === "/") u = "/index.html";
  try { const b = await readFile(join(R, u)); s.writeHead(200, { "content-type": M[extname(u)] || "application/octet-stream" }); s.end(b); } catch { s.writeHead(404); s.end(""); } });
await new Promise(r => srv.listen(0, r)); const O = "http://127.0.0.1:" + srv.address().port;
let nav; try { nav = await ouvrirNavigateur({}); } catch (e) { console.error("ARRET : aucun navigateur — rien mesuré"); srv.close(); process.exit(2); }
const etapes = []; const ok = (n, c, d) => etapes.push([n, !!c, d || ""]); const erreurs = [];
const ctx = await nav.newContext({ viewport: { width: 390, height: 844 }, locale: "fr-BE", hasTouch: true });
const pg = await ctx.newPage(); pg.on("pageerror", e => erreurs.push(String(e.message).slice(0, 150)));
await pg.route("**/*", r => r.request().url().startsWith(O + "/") ? r.continue() : r.abort());
await pg.addInitScript(() => { ["magoOnboard", "magoob", "magotuto", "magoCoach"].forEach(k => localStorage.setItem(k, "1")); });
await pg.goto(O + "/index.html", { waitUntil: "domcontentloaded" });
await pg.waitForFunction(() => window.DRINKS && DRINKS.length > 100 && typeof renderRecommandees === "function" && window.renderVitrine, null, { timeout: 40000 });
await pg.waitForTimeout(2500);
const essai = async (n, f, arg, juge) => { let r; try { r = await pg.evaluate(f, arg); } catch (e) { r = { err: String(e.message).slice(0, 160) }; } let c = false; try { c = !r.err && juge(r); } catch (e) { } ok(n, c, JSON.stringify(r).slice(0, 260)); };

// ── A
await essai("A1. les catégories sont dans l'en-tête, elles ne défilent plus sous lui", async () => {
  const c = document.getElementById("cats-home"), sc = document.querySelector("#s-home .scroll"); const y = () => Math.round(c.getBoundingClientRect().top), h = () => Math.round(sc.getBoundingClientRect().top - c.getBoundingClientRect().bottom);
  const a = [y(), h()]; sc.scrollTop = 600; await new Promise(r => setTimeout(r, 600)); const b = [y(), h()]; sc.scrollTop = 0; await new Promise(r => setTimeout(r, 500));
  return { dansPage: sc.contains(c), avant: a, apres: b, n: c.children.length }; }, 0, r => !r.dansPage && r.n > 5 && r.avant[1] >= 0 && r.apres[1] >= 0 && r.apres[0] > 0);
const css = await readFile(join(R, "app.css"), "utf8");
ok("A2. la barre ne laisse plus 44 px vides sous ses mots (34 px de l'iPhone − 10)", /--nav-bas:max\(8px,calc\(env\(safe-area-inset-bottom,0px\) - 10px\)\)/.test(css) && /padding:8px 8px var\(--nav-bas\)/.test(css));
ok("A3. app installée : hauteur de l'écran entier (100lvh)", /@media \(display-mode:standalone\)\{[^@]*#app\{height:100vh!important;height:100lvh!important\}/.test(css));
for (const sombre of [false, true]) await essai(`A4. « Scanner » lisible, halo court (${sombre ? "sombre" : "clair"})`, s => {
  document.body.classList.toggle("dark", s); const l = document.querySelector('#nav .ntab[data-screen="scan"] .ntab-lbl'), v = document.querySelector('#nav .ntab[data-screen="scan"] svg');
  const rgb = c => c.match(/[\d.]+/g).slice(0, 3).map(Number), lum = c => { const f = rgb(c).map(x => { x /= 255; return x <= .03928 ? x / 12.92 : Math.pow((x + .055) / 1.055, 2.4); }); return .2126 * f[0] + .7152 * f[1] + .0722 * f[2]; };
  [l, v, document.getElementById("app")].forEach(e => { e.style.transition = "none"; }); const a = lum(getComputedStyle(l).color), b = lum(getComputedStyle(document.getElementById("app")).backgroundColor), k = (Math.max(a, b) + .05) / (Math.min(a, b) + .05);
  const flous = (getComputedStyle(v).boxShadow.replace(/rgba?\([^)]*\)/g, "").match(/-?[\d.]+px/g) || []).map(parseFloat).filter((x, i) => i % 4 === 2);
  const ecart = l.getBoundingClientRect().top - v.getBoundingClientRect().bottom; document.body.classList.remove("dark"); return { contraste: +k.toFixed(1), flou: Math.max(...flous), ecart: +ecart.toFixed(1) }; }, sombre, r => r.contraste >= 7 && r.flou <= 6 && r.ecart >= 5);

// ── B
await essai("B1. « Recommander » n'écrit rien avant la confirmation", async () => { const d = DRINKS[20]; curSel = d; setRec("yes"); await new Promise(r => setTimeout(r, 400));
  const b = document.querySelector('#reco-sheet [data-r="ok"]'); return { txt: b && b.textContent, reco: !!mesRecos[d.id], avis: userRecs[d.id] || null, stock: localStorage.getItem("mago_recos") }; }, 0, r => /Confirmer ma recommandation/.test(r.txt) && !r.reco && !r.avis && !/"/.test(r.stock || ""));
await essai("B2. confirmée sans raison : enregistrée, et l'écran le dit", async () => { const d = curSel; document.querySelector('#reco-sheet [data-r="ok"]').click(); await new Promise(r => setTimeout(r, 200));
  return { reco: mesRecos[d.id], avis: userRecs[d.id], stock: JSON.parse(localStorage.getItem("mago_recos"))[d.id], dit: document.querySelector("#reco-sheet .reco-ok").textContent, boutons: [...document.querySelectorAll("#reco-sheet .reco-btn")].map(b => b.textContent) }; }, 0, r => r.avis === "yes" && r.stock && r.reco.motifs.length === 0 && /enregistrée/.test(r.dit) && r.boutons.length === 3);
await essai("B3. modifier : les raisons changent seulement après « Enregistrer »", async () => { const d = curSel; document.querySelector('#reco-sheet [data-r="mod"]').click(); document.querySelectorAll("#reco-sheet .reco-mot")[1].click(); const avant = mesRecos[d.id].motifs.length;
  document.querySelector('#reco-sheet [data-r="ok"]').click(); return { avant, apres: mesRecos[d.id].motifs }; }, 0, r => r.avant === 0 && r.apres.length === 1);
await essai("B4. retirer : la recommandation et l'avis disparaissent", async () => { const d = curSel; document.querySelector('#reco-sheet [data-r="non"]').click(); await new Promise(r => setTimeout(r, 500)); return { reco: !!mesRecos[d.id], avis: userRecs[d.id] || null, feuille: !!document.getElementById("reco-sheet") }; }, 0, r => !r.reco && !r.avis && !r.feuille);

// ── C
await essai("C1. zone 10 km, aide élargie éteinte : la chasse à 13 km est repliée hors de la zone", () => {
  userLat = 50.85; userLng = 4.35; window.magoHuntRadius = 10; window.magoSecours = false; window._chasseLoinOuvert = null; STORES = [];
  const m = {}; [[30, true, 0], [31, false, 4], [32, false, 13], [33, false, 80]].forEach(x => { const d = DRINKS[x[0]]; m[d.id] = { id: d.id, chercheurs: 1, moi: x[1], distKm: x[2], lastAt: Date.now() }; }); window._essaiM = m; _peindreChasse(m);
  const h = document.getElementById("chasse-list"), t = h.innerText || h.textContent, pos = i => h.textContent.indexOf(DRINKS[i].name);
  return { miennes: pos(30) > h.textContent.indexOf("Tes chasses"), zone: pos(31) > h.textContent.indexOf("Dans ta zone"), a13: pos(32), a80: pos(33), bouton: (document.getElementById("ch-loin") || {}).textContent, badge: (document.querySelector('#nav .ntab[data-screen="discover"] .ntab-badge') || {}).textContent }; }, 0,
  r => r.miennes && r.zone && r.a13 < 0 && r.a80 < 0 && /2 chasses plus loin/.test(r.bouton) && /^2/.test(r.badge));
await essai("C2. un toucher les montre avec leur distance, rien n'est perdu", () => { document.getElementById("ch-loin").click(); const t = document.getElementById("chasse-list").textContent; return { a13: t.includes(DRINKS[32].name) && /13 km/.test(t), a80: t.includes(DRINKS[33].name) }; }, 0, r => r.a13 && r.a80);
await essai("C3. aide élargie allumée : elles sont ouvertes d'office", () => { window._chasseLoinOuvert = null; window.magoSecours = true; _peindreChasse(window._essaiM); const v = document.getElementById("chasse-list").textContent.includes(DRINKS[32].name); window.magoSecours = false; return { v }; }, 0, r => r.v);

// ── D
await essai("D1. la semaine est datée et séparée du total", async () => { const a = DRINKS[40], b = DRINKS[41], c = DRINKS[42], z = DRINKS[43]; window.fbVuesSemaine = async () => ({ [a.id]: 3, [b.id]: 7, [c.id]: 1 }); scanCountsGlobal = { [z.id]: 900 }; renderTopScanned(); await new Promise(r => setTimeout(r, 100));
  const s = document.getElementById("top-semaine").textContent, t = document.getElementById("top-scanned").textContent; return { ordre: s.indexOf(b.name) < s.indexOf(a.name) && s.indexOf(a.name) < s.indexOf(c.name), sansTotal: !s.includes(z.name), total: t.includes(z.name), titre: document.getElementById("t-semaine").textContent }; }, 0, r => r.ordre && r.sansTotal && r.total && /7 derniers jours/.test(r.titre));
await essai("D2. deux boissons vues ne font pas une tendance : l'écran le dit", async () => { window.fbVuesSemaine = async () => ({ [DRINKS[40].id]: 2, [DRINKS[41].id]: 1 }); renderTopScanned(); await new Promise(r => setTimeout(r, 100)); return { t: document.getElementById("top-semaine").textContent }; }, 0, r => /Pas encore assez/.test(r.t));
const src = texteApp(R);
ok("D3. chaque consultation est aussi comptée au jour (stats/vuesJ-AAAA-MM-JJ), sans identifiant", /"vuesJ-" \+ new Date/.test(src) && /setDoc\(doc\(db, "stats", _cleVuesJour\(0\)\), patch/.test(src));

// ── E
ok("E1. la liste qui arrive à l'accueil est la liste SANS doublons", /window\.STORES = stores;[\s\S]{0,400}window\._fbStoresLoaded = stores;[\s\S]{0,200}detail: stores/.test(src) && /stores = fusionnerRayonEnseigne\(slimStores\(fusionnerDoublons\(stores\)\)\)/.test(src));
await essai("E2. le Radar écrit son périmètre et explique la carte", async () => { STORES = [1, 2, 3, 4].map(i => ({ id: "e" + i, name: "Épicerie " + i, lat: 50.85 + i / 1000, lng: 4.35, dist: i * 111, drinks: [], confirmations: {} })); window._posProvisional = false; renderNearby();
  const l = document.querySelector("#nearby-card .vt-radar").textContent; vtOuvrirRadar(); const f = document.querySelector(".vt-feuille-radar").textContent; vtFermerFeuille(); return { l, f: /La carte compte ce que tu vois/.test(f) }; }, 0, r => /4 magasins à moins de 5 km/.test(r.l) && r.f);

// ── F : le cas de l'aéroport de Zaventem (positions lues sur la base de test)
await essai("F1. trois WHSmith de l'aéroport : trois lignes différentes", () => { const W = (id, la, ln, x) => ({ id, name: "WHSmith", brand: "WHSmith", lat: la, lng: ln, dist: 100, drinks: [], confirmations: {}, ...(x || {}) });
  STORES = [W("w1", 50.89779, 4.48340), W("w2", 50.89886, 4.48348), W("w3", 50.90117, 4.48151), { id: "h", name: "hub", lat: 50.89775, lng: 4.48344 }, { id: "g", name: "Gourmet", lat: 50.90199, lng: 4.48204 }];
  const p = STORES.map(precisionMagasin); STORES[1].address = "Hall B, Leopoldlaan"; const q = precisionMagasin(STORES[1]); return { p, q, envoi: _nomPourEnvoi(STORES[0]) }; }, 0,
  r => new Set(r.p.slice(0, 3)).size === 3 && r.p.slice(0, 3).every(Boolean) && r.p[3] === "" && /hub/.test(r.p[0]) && r.q === "Hall B" && /WHSmith · à côté de hub/.test(r.envoi));
await essai("F2. un magasin sans homonyme ne reçoit aucune précision", () => { STORES = [{ id: "a", name: "Chez Ali", lat: 50.85, lng: 4.35 }, { id: "b", name: "Lidl", lat: 50.851, lng: 4.35 }]; return { p: STORES.map(precisionMagasin) }; }, 0, r => r.p.every(x => x === ""));
await essai("F3. envoyer un magasin connu de la carte seule, puis « Y aller » chez celui qui le reçoit", async () => { const s = { id: "carte1", fbId: "carte1", name: "Shop Carte", lat: 50.86, lng: 4.36, drinks: [], confirmations: {} }; STORES = []; window._exploreRawList = [s];
  const vu = {}; const a = window.partagerMagasin; const g = partagerMagasin; partagerMagasin = x => { vu.partage = x && x.name; }; partagerMagasinId("carte1"); partagerMagasin = g;
  STORES = []; const o = openStoreDetail; openStoreDetail = id => { vu.ouvert = id; }; let f = document.getElementById("th-fil"); if (!f) { f = document.createElement("div"); f.id = "th-fil"; document.body.appendChild(f); }
  const b = document.createElement("button"); b.setAttribute("data-act", "go"); b.setAttribute("data-store", "carte1"); f.appendChild(b); b.click(); await new Promise(r => setTimeout(r, 200)); openStoreDetail = o; b.remove(); return vu; }, 0, r => r.partage === "Shop Carte" && r.ouvert === "carte1");

// ── G
const PH = `async ([W,H,fond,x,y,w,h,boite,classe]) => { const c=document.createElement("canvas");c.width=W;c.height=H;const g=c.getContext("2d");g.fillStyle=fond;g.fillRect(0,0,W,H);if(fond==="scene"){for(let i=0;i<W;i+=9)for(let j=0;j<H;j+=9){g.fillStyle="hsl("+((i*7+j*13)%360)+",60%,"+(20+(i*3+j)%50)+"%)";g.fillRect(i,j,9,9);}}else{g.fillStyle="#c0392b";g.fillRect(x,y,w,h);}
  const p=document.createElement("div");p.className=classe||"";p.style.cssText="position:fixed;left:0;top:0;width:"+boite[0]+"px;height:"+boite[1]+"px";p.innerHTML=drinkIconHTML({id:"ph"+Math.random(),name:"Essai",brand:"X",color:"#c0392b",light:"#eee",cat:"Soda",img:c.toDataURL()});document.body.appendChild(p);
  const im=p.querySelector("img");for(let i=0;i<40&&!im.getAttribute("data-cadre");i++)await new Promise(r=>setTimeout(r,50));const m=(im.style.transform.match(/scale\\(([\\d.]+)\\)/)||[])[1],A=_analyserPhoto(im),R=boite[0]/boite[1],fw=A.r>=R?1:A.r/R,fh=A.r>=R?R/A.r:1;
  const out={type:im.getAttribute("data-cadre"),fit:im.style.objectFit,k:Number(m||1),taille:A.b?+(Math.max(A.b[2]*fw,A.b[3]*fh)*Number(m||1)).toFixed(2):null,dessous:getComputedStyle(im.previousElementSibling||im).visibility,scene:im.classList.contains("ph-scene"),fond:getComputedStyle(im.parentNode).backgroundColor};p.remove();return out; }`;
const photo = a => pg.evaluate(`(${PH})(${JSON.stringify(a)})`).catch(e => ({ err: String(e.message).slice(0, 120) }));
const g1 = await photo([400, 400, "#ffffff", 170, 140, 60, 120, [48, 48]]), g2 = await photo([200, 400, "#ffffff", 20, 10, 160, 380, [48, 48]]), g3 = await photo([200, 400, "#ffffff", 20, 10, 160, 380, [170, 138]]);
ok("G1. petite canette au milieu du blanc, ou bouteille serrée : même taille à l'écran (84 %)", [g1, g2, g3].every(g => g.type === "uni" && Math.abs(g.taille - .84) < .04), JSON.stringify([g1.taille, g2.taille, g3.taille]));
ok("G2. le dessin de secours ne transparaît plus autour de la photo", [g1, g2, g3].every(g => g.dessous === "hidden"), g1.dessous);
const g4 = await photo([300, 400, "scene", 0, 0, 0, 0, [48, 48]]), g5 = await photo([150, 400, "scene", 0, 0, 0, 0, [48, 48]]);
ok("G3. photo de rayon : elle remplit le cadre, et jamais plus de 38 % coupés", g4.fit === "cover" && g5.fit === "contain" && g5.k > 1.5 && g5.k < 1.8 && g5.fond !== "rgb(255, 255, 255)", JSON.stringify([g4, g5]).slice(0, 240));
const g6 = await photo([300, 400, "scene", 0, 0, 0, 0, [160, 180], "vt-jour-art"]);
ok("G4. sur une carte colorée, une photo de rayon reste une photo encadrée", g6.scene === true, JSON.stringify(g6).slice(0, 160));
const g7 = await photo([300, 400, "scene", 0, 0, 0, 0, [225, 138]]);
ok("G4b. grande carte : la photo est montrée presque entière (au plus 12 % coupés)", g7.fit === "contain" && g7.k <= 1.12, JSON.stringify(g7).slice(0, 160));
const g8 = await pg.evaluate(async () => { const c = document.createElement("canvas"); c.width = 300; c.height = 400; const g = c.getContext("2d"); for (let i = 0; i < 300; i += 9) for (let j = 0; j < 400; j += 9) { g.fillStyle = "hsl(" + (i * 7 + j * 13) % 360 + ",60%,40%)"; g.fillRect(i, j, 9, 9); }
  const b = document.createElement("div"); b.className = "vt-jour-art"; b.style.cssText = "position:fixed;left:0;top:0;width:170px;height:180px"; b.innerHTML = drinkIconHTML({ id: "phj", name: "E", brand: "X", color: "#c0392b", light: "#eee", cat: "Soda", img: c.toDataURL() }); document.body.appendChild(b);
  const im = b.querySelector("img"); for (let i = 0; i < 40 && !im.getAttribute("data-cadre"); i++) await new Promise(r => setTimeout(r, 50)); const o = { cadre: im.offsetWidth / im.offsetHeight, photo: .75, h: im.offsetHeight }; b.remove(); return o; });
ok("G4c. découverte du jour : le cadre prend les proportions de la photo, rien n'est coupé", Math.abs(g8.cadre - .75) < .02 && g8.h > 120, JSON.stringify(g8));
await essai("G4d. le cœur des favoris reste devant la photo", async () => { navTo("home"); await new Promise(r => setTimeout(r, 600)); const f = document.querySelector("#s-home .dcard-fav"); f.scrollIntoView({ block: "center" }); await new Promise(r => setTimeout(r, 500)); const z = +getComputedStyle(f).zIndex, m = Math.max(...[...f.parentNode.children].filter(e => e !== f && !e.classList.contains("dcard-rating")).map(e => +getComputedStyle(e).zIndex || 0)); return { z, m }; }, 0, r => r.z > r.m);
await essai("G5. dos d'emballage : plus de photo, le dessin propre à la place", () => { const L = DRINKS.filter(d => d.sansPhoto); return { n: L.length, avecImg: L.filter(d => d.img).length, rend: L.every(d => !getCachedDrinkImage(d) && /<svg/.test(drinkIconHTML(d))) }; }, 0, r => r.n >= 25 && r.avecImg === 0 && r.rend);
await essai("G5b. un dessin garde ses couleurs quand le même est caché sur un autre écran", async () => {
  const d = DRINKS.find(x => x.id === 12001), c = document.createElement("div"); c.style.display = "none"; c.innerHTML = drinkIconHTML(d); document.body.prepend(c);
  const v = document.createElement("div"); v.innerHTML = drinkIconHTML(d) + drinkCanSVG(d, 15) + drinkCanSVG(d, 15); document.body.appendChild(v);
  const refs = [...new Set((v.innerHTML.match(/url\((?:&quot;)?#[^)&"]+/g) || []).map(x => x.replace(/.*#/, "")))]; const bons = refs.filter(i => v.contains(document.getElementById(i))).length; const ids = [...v.querySelectorAll("[id]")].map(e => e.id);
  c.remove(); v.remove(); return { refs: refs.length, bons, doubles: ids.length - new Set(ids).size }; }, 0, r => r.refs >= 3 && r.bons === r.refs && r.doubles === 0);
await essai("G5c. tout dessin porte ses dimensions (sans elles, Safari lui donne 0 pixel)", () => { const vus = {}, sans = []; DRINKS.forEach(d => { if (vus[d.brand]) return; vus[d.brand] = 1; const a = artPourBoisson(d); if (a && !/^\s*<svg[^>]* width=/.test(a)) sans.push(d.brand); }); return { marques: Object.keys(vus).length, sans: sans.length }; }, 0, r => r.marques > 500 && r.sans === 0);
await essai("G6. la même boisson a la même image à l'accueil et dans la recherche", () => { const d = DRINKS.find(x => x.img && /fanta/i.test(x.brand)); return { photo: /<img/.test(vtArt(d)), saveur: /<img/.test(vtArt(d, true)) }; }, 0, r => r.photo && !r.saveur);

ok("H. aucune erreur JavaScript", erreurs.length === 0, erreurs.join(" | "));
await ctx.close(); await nav.close(); srv.close();
let tout = true; for (const [n, c, d] of etapes) { console.log((c ? "  ok    " : "  ECHEC ") + n + (d ? "  — " + d : "")); if (!c) tout = false; }
console.log(tout ? "\nTOUT EST CONFORME" : "\nECHEC"); process.exit(tout ? 0 : 1);
