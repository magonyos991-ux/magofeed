/* © 2026 Magofeed — Tous droits réservés / All rights reserved.
   Titulaire des droits (mention légale) : Ilias Benabdellah. */
/* ESSAI — Trouver quelqu'un et l'ajouter (30/12/2026, captures d'Ilias).
   Un faux Firebase en mémoire qui sait trier, borner et limiter comme le vrai :
   un nouveau venu, une recherche sans accent, une demande. */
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
      if (n === "increment") return a[0];
      if (n === "onSnapshot") { const cb = a.find(x => typeof x === "function"); ecoutes.push([a[0], cb]); setTimeout(() => cb(a[0].c ? lire(a[0]) : sd(a[0].path || "x", base[a[0].path])), 0); return () => { }; }
      if (n === "serverTimestamp") return { seconds: 1798628000 }; if (n === "httpsCallable") return () => Promise.reject(new Error("pas de serveur")); if (n === "isSupported") return Promise.resolve(false);
      if (/^(sign|link|update|delete|add|get[A-Z].*(Token|Result|Count))/.test(n)) return Promise.reject(new Error("non joué")); return {};
    };
  }, { uid, pseudo, base, anonyme: !!anonyme });
  await pg.goto(O + "/index.html", { waitUntil: "domcontentloaded" });
  await pg.waitForFunction(() => window.fbSearchUsers && window.__auth && window.__auth.currentUser && typeof renderAmis === "function" && typeof userStats === "object", null, { timeout: 40000 }); await pg.waitForTimeout(1200);
  return { pg, err, ctx };
}
const chercher = (pg, q) => pg.evaluate(async q => { show("amis"); const e = document.getElementById("amis-q"); e.value = q; amisChercher(); await new Promise(r => setTimeout(r, 900)); return [...document.querySelectorAll("#amis-body .msg-row .msg-name")].map(x => x.textContent); }, q);
/* A. Le nouveau venu ouvre son profil. */
let b = { ...base0 }; delete b["users/papa"]; let s = await scene("papa", "Phénix Magnétique 120", b);
const avant = await s.pg.evaluate(() => !!__base["users/papa"]); await s.pg.evaluate(() => show("profile")); await s.pg.waitForTimeout(2500);
const fiche = await s.pg.evaluate(() => __base["users/papa"]); ok("1. ouvrir son profil suffit à être trouvable", !avant && fiche && fiche.pseudo === "Phénix Magnétique 120" && !("points" in fiche), { avant, fiche: fiche && fiche.pseudo }); await s.ctx.close();
/* B. Ilias cherche. */
s = await scene("ilias", "Magofeed Admin", { ...base0, "users/ilias": { pseudo: "Magofeed Admin", points: 663, confirms: 84 } });
let r = await chercher(s.pg, "Phenix"); ok("2. « Phenix » sans accent trouve tous les Phénix", r.length === 6, r); ok("3. un joueur qui a des points passe devant", r[0] === "Phénix Actif 7", r[0]);
r = await chercher(s.pg, "phenix magnetique 120"); ok("4. pseudo complet, sans accent ni majuscule : lui seul", r.length === 1 && r[0] === "Phénix Magnétique 120", r);
r = await chercher(s.pg, "PHENIX 120"); ok("5. deux morceaux du pseudo suffisent", r.length === 1 && r[0] === "Phénix Magnétique 120", r);
r = await chercher(s.pg, "eclair"); ok("6. un ancien profil est trouvé aussi", r[0] === "Éclair Ancien", r);
r = await chercher(s.pg, "loup"); ok("7. rien d'étranger dans les résultats", r.length === 1, r);
await chercher(s.pg, "phenix magnetique"); const v = await s.pg.evaluate(() => [...document.querySelectorAll("#amis-body .msg-row")].map(x => { const n = x.querySelector(".msg-name"), k = x.querySelector("button").getBoundingClientRect(); return { coupe: n.scrollWidth > n.clientWidth + 1, h: Math.round(k.height), l: Math.round(k.width) }; }));
ok("8. pseudos lisibles en entier, bouton d'au moins 44 px", v.length === 5 && v.every(x => !x.coupe && x.h >= 44), v);
if (process.env.IMAGE) await s.pg.screenshot({ path: process.env.IMAGE });
await chercher(s.pg, "phenix 120"); await s.pg.evaluate(() => { const o = document.getElementById("feedback-ov"); if (o) o.remove(); }); await s.pg.click("#amis-body .msg-row button"); await s.pg.waitForTimeout(900);
const d = await s.pg.evaluate(() => ({ lien: Object.keys(__base).filter(k => k.startsWith("amis/")).map(k => __base[k].state + "/" + __base[k].requestBy), bouton: document.querySelector("#amis-body .msg-row button").textContent, onglet: document.getElementById("amis-seg").textContent }));
ok("9. la demande part, le bouton et l'onglet le disent", d.lien[0] === "request/ilias" && /Annuler/.test(d.bouton) && /Demandes · 1/.test(d.onglet), d); const envoye = await s.pg.evaluate(() => __base); await s.ctx.close();
/* C. Il la reçoit et accepte. */
s = await scene("papa", "Phénix Magnétique 120", envoye); const c = await s.pg.evaluate(async () => { const att = m => new Promise(r => setTimeout(r, m)); amisOnglet("dem"); show("amis"); await att(1200); const b = document.querySelector("[data-ami-ok]"), nom = (document.querySelector("#amis-body .req-card .msg-name") || {}).textContent; if (b) b.click(); await att(900); amisOnglet("amis"); await att(500); return { nom, amis: [...document.querySelectorAll("#amis-body .msg-name")].map(x => x.textContent), seg: document.getElementById("amis-seg").textContent }; });
ok("10. il voit le nom du demandeur, accepte, et devient ami", c.nom === "Magofeed Admin" && c.amis[0] === "Magofeed Admin" && /Amis · 1/.test(c.seg), c); const e = await s.pg.evaluate(async () => { const att = m => new Promise(r => setTimeout(r, m)); const st = { id: "m1", fbId: "m1", name: "Colruyt", lat: 50.88, lng: 4.34, drinks: [] }; STORES.push(st); partagerMagasin(st); await att(500); const b = [...document.querySelectorAll("#share-store [data-uid]")], noms = b.map(x => x.querySelector(".msg-opt-t").textContent); if (b[0]) b[0].click(); await att(2500);
  const m = Object.keys(__base).filter(k => k.includes("/messages/")).map(k => __base[k]); return { noms, envoye: m.map(x => x.type + ":" + x.storeName), fil: Object.keys(__base).filter(k => /^conversations\/[^/]+$/.test(k)).map(k => __base[k].state) }; });
ok("11. un ami jamais contacté reçoit un magasin directement", e.noms[0] === "Magofeed Admin" && e.envoye[0] === "spot:Colruyt" && e.fil[0] === "open", e); ok("12. aucune erreur JavaScript", !s.err.length, s.err);
await nav.close(); srv.close(); console.log(rouge ? "\nECHEC" : "\nTOUT EST CONFORME"); process.exit(rouge ? 1 : 0);
