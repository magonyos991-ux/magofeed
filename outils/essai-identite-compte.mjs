/* © 2026 Magofeed — Tous droits réservés / All rights reserved.
   Titulaire des droits (mention légale) : Ilias Benabdellah. */
/* ESSAI — Le nom choisi et l'@identifiant (30/12/2026).
   Même faux Firebase que essai-amis. L'unicité, elle, se prouve au banc des
   règles : ici on vérifie ce que la personne voit et ce qui part vers la base. */
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join } from "node:path";
import { RACINE } from "./racine.mjs";
import { ouvrirNavigateur } from "./navigateur.mjs";
import { texteApp } from "./source-app.mjs";
const M = { ".html": "text/html", ".css": "text/css", ".js": "text/javascript", ".json": "application/json" };
const srv = createServer(async (q, s) => { let u = decodeURIComponent(q.url.split("?")[0]); if (u === "/") u = "/index.html";
  try { const b = await readFile(join(RACINE, u)); s.writeHead(200, { "content-type": M[extname(u)] || "application/octet-stream" }); s.end(b); } catch { s.writeHead(404); s.end(""); } });
await new Promise(r => srv.listen(0, r)); const O = "http://127.0.0.1:" + srv.address().port;
let nav; try { nav = await ouvrirNavigateur({}); } catch (e) { console.error("ARRET : aucun navigateur — rien mesuré"); srv.close(); process.exit(2); }
/* Les noms importés depuis gstatic, pour que le faux module les exporte tous. */
const noms = new Set(); for (const m of texteApp().matchAll(/import\s*\{([^}]*)\}\s*from\s*["'][^"']*gstatic[^"']*["']/g)) m[1].split(",").forEach(x => { const n = x.trim().split(/\s+as\s+/)[0]; if (n) noms.add(n); });
const faux = [...noms].map(n => `export const ${n} = /^[A-Z]/.test("${n}") ? class { constructor(...a) { this.a = a; } static credential() { return {}; } static now() { const t = Date.now(); return { seconds: t / 1000, toMillis: () => t }; } } : (...a) => window.__fb("${n}", a);`).join("\n");
let rouge = 0; const ok = (n, c, d) => { if (!c) rouge++; console.log((c ? "  ok    " : "  ECHEC ") + n + "  — " + String(JSON.stringify(d)).slice(0, 300)); };
const base0 = {}; const f = (id, pseudo, plus) => { base0["users/" + id] = { pseudo, pseudoLower: pseudo.toLowerCase(), points: 0, confirms: 5, ...plus }; };
[["a", 537], ["b", 211], ["c", 640], ["d", 902]].forEach(([i, n]) => f("machine" + i, "Phénix Magnétique " + n));
f("papa", "Phénix Magnétique 120", { confirms: 0 }); f("actif", "Phénix Actif 7", { points: 80 }); f("loup", "Loup Solaire 9");
base0["users/vieux"] = { pseudo: "Éclair Ancien", points: 3 };
async function scene(uid, pseudo, base, anonyme) {
  const ctx = await nav.newContext({ locale: "fr-BE", viewport: { width: 393, height: 852 }, serviceWorkers: "block" }), pg = await ctx.newPage(); const err = []; pg.on("pageerror", e => err.push(String(e.message)));
  await pg.route("**/*", r => { const u = r.request().url(); if (u.startsWith(O + "/")) return r.continue(); if (/gstatic\.com\/firebasejs/.test(u)) return r.fulfill({ contentType: "text/javascript", headers: { "access-control-allow-origin": "*" }, body: faux }); return r.abort(); });
  await pg.addInitScript(({ uid, pseudo, base, anonyme }) => {
    ["magoOnboard", "magoob", "magotuto", "magoCoach"].forEach(k => localStorage.setItem(k, "1")); localStorage.setItem("magopseudo", pseudo);
    window.__base = base; window.__lectures = 0; const ecoutes = [];
    const user = { uid, isAnonymous: anonyme, email: anonyme ? null : uid + "@exemple.test", providerData: anonyme ? [] : [{ providerId: "google.com" }], getIdToken: async () => "x" };
    const sd = (p, d) => ({ id: p.split("/").pop(), exists: () => !!d, data: () => d && { ...d }, metadata: {} });
    const lire = q => { let l = Object.keys(base).filter(k => k.startsWith(q.path + "/") && k.split("/").length === q.path.split("/").length + 1).map(k => [k, base[k]]);
      for (const c of q.c || []) { if (c.k === "where" && c.a[1] === "array-contains") l = l.filter(x => (x[1][c.a[0]] || []).includes(c.a[2])); else if (c.k === "where") l = l.filter(x => x[1][c.a[0]] === c.a[2]);
        if (c.k === "orderBy") { q.o = c.a[0]; l = l.filter(x => x[1][q.o] !== undefined).sort((a, b) => a[1][q.o] < b[1][q.o] ? -1 : 1); }
        if (c.k === "startAt") l = l.filter(x => x[1][q.o] >= c.a[0]); if (c.k === "endAt") l = l.filter(x => x[1][q.o] <= c.a[0]); if (c.k === "limit") l = l.slice(0, c.a[0]); }
      const d = l.map(x => sd(...x)); return { docs: d, size: d.length, empty: !d.length, forEach: g => d.forEach(g), metadata: {}, docChanges: () => [] }; };
    const prevenir = () => ecoutes.forEach(([q, cb]) => cb(q.c ? lire(q) : sd(q.path, base[q.path])));
    window.__fb = (n, a) => {
      if (n === "getAuth" || n === "initializeAuth") return window.__auth = { currentUser: null };
      if (n === "onAuthStateChanged") { setTimeout(() => { window.__auth.currentUser = user; a[1](user); }, 100); return () => { }; }
      if (n === "doc") return a.length === 1 ? { path: a[0].path + "/auto" + (window.__no = (window.__no || 0) + 1), id: "auto" } : { path: a.slice(1).join("/") }; if (n === "collection") return { path: a.slice(1).join("/"), c: [] };
      if (n === "query") return { path: a[0].path, c: a.slice(1) }; if (["where", "orderBy", "startAt", "endAt", "limit"].includes(n)) return { k: n, a };
      if (n === "getDoc") return Promise.resolve(sd(a[0].path || "x", base[a[0].path])); if (/^getDocs/.test(n)) { window.__lectures++; return Promise.resolve(lire(a[0])); }
      if (n === "setDoc" || n === "updateDoc") { base[a[0].path] = { ...(n === "updateDoc" || (a[2] && a[2].merge) ? base[a[0].path] : {}), ...a[1] }; setTimeout(prevenir, 0); return Promise.resolve(); }
      if (n === "writeBatch") { const f = []; return { set: (r, d, o) => f.push(["setDoc", [r, d, o]]), update: (r, d) => f.push(["updateDoc", [r, d]]), commit: async () => { f.forEach(x => window.__fb(...x)); } }; }
      if (n === "increment") return a[0]; if (n === "arrayUnion") return a;
      if (n === "onSnapshot") { const cb = a.find(x => typeof x === "function"); ecoutes.push([a[0], cb]); setTimeout(() => cb(a[0].c ? lire(a[0]) : sd(a[0].path || "x", base[a[0].path])), 0); return () => { }; }
      if (n === "serverTimestamp") return { seconds: 1798628000 }; if (n === "httpsCallable") return () => Promise.reject(new Error("pas de serveur")); if (n === "isSupported") return Promise.resolve(false);
      if (/^(sign|link|update|delete|add|get[A-Z].*(Token|Result|Count))/.test(n)) return Promise.reject(new Error("non joué")); return {};
    };
  }, { uid, pseudo, base, anonyme: !!anonyme });
  await pg.goto(O + "/index.html", { waitUntil: "domcontentloaded" });
  await pg.waitForFunction(() => window.fbSearchUsers && window.__auth && window.__auth.currentUser && typeof renderAmis === "function" && typeof userStats === "object", null, { timeout: 40000 }); await pg.waitForTimeout(1200);
  return { pg, err, ctx };
}
const att = (pg, m) => pg.waitForTimeout(m), propre = pg => pg.evaluate(() => { const o = document.getElementById("feedback-ov"); if (o) o.remove(); });
const texte = (pg, q) => pg.evaluate(q => (document.querySelector(q) || {}).textContent || "", q);
const photo = async (pg, n) => { if (process.env.IMAGE) { await att(pg, 400); await pg.screenshot({ path: process.env.IMAGE + n + ".png" }); } };
/* A. Compte connecté, pseudo tiré au sort, pas encore d'identifiant. */
let b = { ...base0, "users/papa": { ...base0["users/papa"] }, "identifiants/loup": { uid: "loup" }, "users/loup": { ...base0["users/loup"], identifiant: "loup" } };
let s = await scene("papa", "Phénix Magnétique 120", b); await s.pg.evaluate(() => show("profile")); await att(s.pg, 1500); await propre(s.pg);
ok("1. le profil invite à choisir un @identifiant", /Choisis ton @identifiant/.test(await texte(s.pg, "#profile-identifiant")), await texte(s.pg, "#profile-identifiant")); await photo(s.pg, "1");
await s.pg.click("#profile-identifiant"); await att(s.pg, 400);
ok("2. le pseudo tiré au sort n'est pas proposé comme un choix", await s.pg.inputValue("#id-nom") === "", await s.pg.inputValue("#id-nom"));
await s.pg.fill("#id-nom", "Loup"); await att(s.pg, 700); ok("3. identifiant déjà pris : dit tout de suite", /déjà pris/.test(await texte(s.pg, "#id-etat")), await texte(s.pg, "#id-etat"));
await s.pg.click("#id-ok"); await att(s.pg, 700); ok("4. et rien ne part", !(await s.pg.evaluate(() => __base["users/papa"].identifiant)), 0);
await s.pg.fill("#id-h", "Magofeed_Admin"); await att(s.pg, 500); ok("5. nom de l'équipe refusé", /réservé/.test(await texte(s.pg, "#id-etat")), await texte(s.pg, "#id-etat"));
await s.pg.fill("#id-nom", "Karim B."); await s.pg.fill("#id-h", "Karim Élite!"); await att(s.pg, 700);
ok("6. la frappe est mise en forme, et libre", await s.pg.inputValue("#id-h") === "karim_elite" && /est libre/.test(await texte(s.pg, "#id-etat")), [await s.pg.inputValue("#id-h"), await texte(s.pg, "#id-etat")]); await photo(s.pg, "2");
await s.pg.fill("#id-h", "abcdefghijklmnopqrst"); ok("7. vingt caractères tiennent", (await s.pg.inputValue("#id-h")).length === 20, await s.pg.inputValue("#id-h"));
await s.pg.fill("#id-h", "karim_elite"); await att(s.pg, 700); await s.pg.click("#id-ok"); await att(s.pg, 900);
const p = await s.pg.evaluate(() => ({ u: __base["users/papa"], i: __base["identifiants/karim_elite"], l: document.getElementById("profile-identifiant").textContent, n: document.getElementById("profile-name-display").textContent, ouverte: !!document.getElementById("identite") }));
ok("8. profil et annuaire écrits ensemble, écran à jour", p.u.identifiant === "karim_elite" && p.u.pseudo === "Karim B." && p.i.uid === "papa" && p.l === "@karim_elite" && p.n === "Karim B." && !p.ouverte, p); await photo(s.pg, "3");
const apres = await s.pg.evaluate(() => __base); ok("9. aucune erreur JavaScript", !s.err.length, s.err); await s.ctx.close();
/* B. Recherche par identifiant. */
s = await scene("ilias", "Ilias", { ...apres, "users/ilias": { pseudo: "Ilias", points: 663, identifiant: "ilias" } }); await propre(s.pg);
const ch = q => s.pg.evaluate(async q => { show("amis"); const e = document.getElementById("amis-q"); e.value = q; amisChercher(); await new Promise(r => setTimeout(r, 900)); return [...document.querySelectorAll("#amis-body .msg-row")].map(x => x.textContent); }, q);
let r = await ch("@karim"); ok("10. « @karim » trouve son identifiant, et lui seul", r.length === 1 && /@karim_elite/.test(r[0]), r); await photo(s.pg, "4");
r = await ch("@loup"); ok("11. « @loup » ne ramène pas les noms", r.length === 1 && /@loup/.test(r[0]), r); r = await ch("karim"); ok("12. sans arobase, le nom marche toujours", r.length === 1, r); await s.ctx.close();
/* C. Sans compte : on explique, et rien ne part. */
s = await scene("anon", "Tigre Turbo 345", { ...apres }, true); await propre(s.pg); r = await ch("@karim"); await s.pg.click("#amis-body .msg-row button"); await att(s.pg, 600);
const a = await s.pg.evaluate(() => ({ f: !!document.getElementById("besoin-compte"), l: Object.keys(__base).filter(k => k.startsWith("amis/")).length })); ok("13. ajouter un ami sans compte : la feuille explique, rien ne part", a.f && !a.l, a); await photo(s.pg, "5");
await s.pg.click("#besoin-compte [data-k=in]"); await att(s.pg, 700); ok("14. « J'ai déjà un compte » ouvre la connexion", await s.pg.evaluate(() => { const e = document.getElementById("auth-email"); return !!e && e.getBoundingClientRect().height > 0; }), 0);
/* D. Bascule : la personne est prévenue, et fermer vaut non. */
const bas = await s.pg.evaluate(async () => { const t = m => new Promise(r => setTimeout(r, m)); userStats.points = 40; window.ptsNets = () => 40; const p1 = magoAvantBascule(); await t(100); const txt = document.getElementById("avant-bascule").textContent; document.querySelector("#avant-bascule [data-close]").click(); const non = await p1; await t(400); const p2 = magoAvantBascule(); await t(100); document.querySelector("#avant-bascule [data-k=oui]").click(); return { txt, non, oui: await p2 }; });
ok("15. avant de changer de compte, les points laissés sont annoncés", /40 points/.test(bas.txt) && bas.non === false && bas.oui === true, bas); ok("16. aucune erreur JavaScript", !s.err.length, s.err); await s.ctx.close();
/* E. Premier lancement : champ vide. */
s = await scene("neuf", "", {}, true); const ob = await s.pg.evaluate(() => { try { obCablerComptes(); } catch (e) { return String(e); } return document.getElementById("ob-pseudo").value; }); ok("17. à l'arrivée, le champ du nom est vide", ob === "", ob); await s.ctx.close();
/* F. QR code, lien, boisson seule. */
const amis = { "amis/ilias_papa": { members: ["ilias", "papa"], state: "ok", requestBy: "ilias" } };
s = await scene("ilias", "Ilias", { ...apres, ...amis, "users/ilias": { pseudo: "Ilias", points: 663, identifiant: "ilias" } }); await propre(s.pg);
await s.pg.evaluate(() => { show("amis"); navigator.share = d => { window.__partage = d; return Promise.resolve(); }; }); await att(s.pg, 900); await photo(s.pg, "6"); await s.pg.click("text=Mon QR code"); await s.pg.waitForSelector("#qr-svg", { timeout: 8000 }); await att(s.pg, 500); await photo(s.pg, "7");
const lu = await s.pg.evaluate(async () => { await chargerLib("jsqr"); const i = new Image(); i.src = "data:image/svg+xml," + encodeURIComponent(document.getElementById("qr-svg").outerHTML.replace("<svg ", '<svg xmlns="http://www.w3.org/2000/svg" width="400" height="400" ')); await i.decode(); const c = document.createElement("canvas"); c.width = c.height = 400; const x = c.getContext("2d"); x.drawImage(i, 0, 0, 400, 400); const r = jsQR(x.getImageData(0, 0, 400, 400).data, 400, 400); document.getElementById("qr-lien").click(); return { lu: r && r.data, id: r && idDuLien(r.data), p: window.__partage }; });
ok("18. mon QR se relit et porte mon identifiant ; le lien aussi", lu.id === "ilias" && /#a=ilias$/.test(lu.p.url) && /@ilias/.test(lu.p.text), lu);
const l = await s.pg.evaluate(async () => { const t = m => new Promise(r => setTimeout(r, m)); document.querySelector("#mon-qr [data-close]").click(); await t(400); location.hash = "#a=karim_elite"; await t(1800); const v = { ecran: [...document.querySelectorAll(".screen")].filter(e => e.getBoundingClientRect().height > 0 && getComputedStyle(e).visibility !== "hidden").map(e => e.id).join(), txt: document.getElementById("userprofile-body").textContent.slice(0, 80), hash: location.hash }; const n = await ouvrirParIdentifiant("personne_ici"); return { ...v, n, faux: idDuLien("https://exemple.test/#a=Z"), autre: idDuLien("#a=karim_elite<script>") }; });
ok("19. un lien d'ami ouvre sa fiche", /s-userprofile/.test(l.ecran) && /Karim B\..*@karim_elite/.test(l.txt) && !l.hash, l); ok("20. identifiant inconnu ou lien faux : rien ne s'ouvre", l.n === false && l.faux === null && l.autre === "karim_elite", l);
const bo = await s.pg.evaluate(async () => { const t = m => new Promise(r => setTimeout(r, m)); const d = DRINKS[0]; partagerBoisson(d); await t(500); const x = document.querySelector("#share-store [data-uid]"); if (!x) return "aucun ami"; x.click(); await t(2600); const m = Object.keys(__base).filter(k => k.includes("/messages/")).map(k => __base[k])[0]; return { m, nom: d.name, bulle: m && msgBulleHTML(m, false, Date.now(), "Ilias") }; });
ok("21. une boisson part seule, sans magasin inventé", bo.m && bo.m.type === "spot" && String(bo.m.drinkName) === bo.nom.slice(0, 60) && !("storeId" in bo.m) && /data-act="fiche"/.test(bo.bulle) && !/data-act="go"/.test(bo.bulle), bo); /* La caméra : un vrai flux vidéo qui montre d'abord un QR étranger, puis le bon. */
const cam = await s.pg.evaluate(async () => { const t = m => new Promise(r => setTimeout(r, m)); await chargerLib("qrcode"); show("amis"); await t(400);
  const c = document.createElement("canvas"); c.width = 640; c.height = 480; const x = c.getContext("2d"); let montre = "https://exemple.test/menu"; const dessin = () => { const q = qrcode(0, "M"); q.addData(montre); q.make(); const n = q.getModuleCount(), k = 7; x.fillStyle = "#ddd"; x.fillRect(0, 0, 640, 480); x.fillStyle = "#fff"; x.fillRect(140, 60, (n + 8) * k, (n + 8) * k); x.fillStyle = "#000"; for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) if (q.isDark(i, j)) x.fillRect(140 + (j + 4) * k, 60 + (i + 4) * k, k, k); }; const h = setInterval(dessin, 60);
  const flux = c.captureStream(15); Object.defineProperty(navigator, "mediaDevices", { value: { getUserMedia: async () => flux }, configurable: true }); scannerAmi(); await t(1800); const refus = (document.querySelector("#scan-ami .id-etat") || {}).textContent; montre = "https://magofeed-test.web.app/#a=karim_elite"; await t(2200); clearInterval(h);
  const v = { refus, ferme: !document.getElementById("scan-ami"), eteinte: flux.getTracks().every(t => t.readyState === "ended"), fiche: /@karim_elite/.test(document.getElementById("userprofile-body").textContent) };
  const c2 = document.createElement("canvas"); c2.getContext("2d"); const f2 = c2.captureStream(5); navigator.mediaDevices.getUserMedia = async () => f2; scannerAmi(); await t(700); document.querySelector("#scan-ami [data-close]").click(); await t(700); v.annule = f2.getTracks().every(t => t.readyState === "ended"); return v; });
ok("22. scan : code étranger refusé, code d'ami ouvert, caméra éteinte (même après Annuler)", /n'est pas un profil/.test(cam.refus) && cam.ferme && cam.eteinte && cam.fiche && cam.annule, cam); ok("23. aucune erreur JavaScript", !s.err.length, s.err); await s.ctx.close();
await nav.close(); srv.close(); console.log(rouge ? "\nECHEC" : "\nTOUT EST CONFORME"); process.exit(rouge ? 1 : 0);
