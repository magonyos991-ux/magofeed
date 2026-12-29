/* © 2026 Magofeed — Tous droits réservés / All rights reserved.
   Titulaire des droits (mention légale) : Ilias Benabdellah. */
/* ESSAI — Se connecter sur un appareil neuf n'écrase pas le profil (28/12/2026).
   Le vrai module de l'app, face à un faux SDK Firebase en mémoire : le profil met
   3 s à arriver, et un geste envoie les compteurs avant. Aucune donnée réelle. */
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
/* Le faux SDK exporte exactement les noms que l'app importe. */
const noms = new Set(); for (const m of texteApp(R).matchAll(/import\s*\{([^}]*)\}\s*from\s*["'][^"']*firebase-[^"']*["']/g)) m[1].split(",").forEach(x => { const n = x.trim().split(/\s+as\s+/)[0]; if (n) noms.add(n); });
const faux = [...noms].map(n => `export const ${n}=function(...a){return globalThis.__fb("${n}",a);};`).join("\n");
let rouge = 0; const ok = (n, c, d) => { if (!c) rouge++; console.log((c ? "  ok    " : "  ECHEC ") + n + "  — " + JSON.stringify(d).slice(0, 240)); };
async function scene({ profil, admin, panne, listes }) {
  const ctx = await nav.newContext({ locale: "fr-BE" }), pg = await ctx.newPage();
  await pg.route("**/*", r => { const u = r.request().url(); if (u.startsWith(O + "/")) return r.continue(); if (/gstatic\.com\/firebasejs/.test(u)) return r.fulfill({ contentType: "text/javascript", headers: { "access-control-allow-origin": "*" }, body: faux }); return r.abort(); });
  await pg.addInitScript(({ profil, admin, panne, listes }) => {
    ["magoOnboard", "magoob", "magotuto", "magoCoach"].forEach(k => localStorage.setItem(k, "1"));
    const user = { uid: "U", isAnonymous: false, email: "a@b.test", emailVerified: true, providerData: [{ providerId: "google.com" }], getIdToken: async () => "x" }, base = { "users/U": profil }; if (admin) base["admins/U"] = { ok: 1 };
    window.__avecListes = !!listes; window.__base = base; window.__ecrits = []; const snap = (p, d) => ({ exists: () => !!d, data: () => d && { ...d }, id: p.split("/").pop(), metadata: {} });
    const att = ms => new Promise(r => setTimeout(r, ms));
    window.__fb = (n, a) => {
      if (n === "getAuth" || n === "initializeAuth") return window.__auth = { currentUser: null };
      if (n === "onAuthStateChanged") { setTimeout(() => { window.__auth.currentUser = user; a[1](user); }, 200); return () => { }; }
      if (n === "doc") return { path: a.slice(1).join("/") };
      if (n === "getDoc") return (async () => { const p = a[0].path || ""; if (p === "users/U") { await att(3000); if (panne) throw new Error("coupé"); } else if (p === "admins/U") await att(3600); return snap(p, base[p]); })();
      if (n === "setDoc") { if (a[0].path === "users/U") { window.__ecrits.push(a[1]); base["users/U"] = { ...base["users/U"], ...a[1] }; } return Promise.resolve(); }
      if (n === "collection") return { path: a.slice(1).join("/") };
      if (n === "query") return { path: (a[0] || {}).path };
      if (/^getDocs/.test(n) && listes && listes[(a[0] || {}).path]) return (async () => { const l = listes[a[0].path], d = Object.keys(l).map(k => ({ id: k, data: () => ({ ...l[k] }), exists: () => true })); await att(a[0].path === "discoveries" ? 500 : 4000); return { empty: false, size: d.length, docs: d, forEach: f => d.forEach(f), metadata: {} }; })();
      if (/^getDocs/.test(n)) return Promise.resolve({ empty: true, size: 0, docs: [], forEach() { } });
      if (n === "onSnapshot") return () => { };
      if (n === "httpsCallable") return () => Promise.reject(new Error("pas de serveur"));
      if (n === "isSupported") return Promise.resolve(false);
      if (/^(sign|link|update|delete|add|get[A-Z].*(Token|Result|Count))/.test(n)) return Promise.reject(new Error("non joué"));
      return {};
    };
  }, { profil, admin, panne, listes });
  await pg.goto(O + "/index.html", { waitUntil: "domcontentloaded" });
  await pg.waitForFunction(() => window.fbSyncUserStats && window.__auth && window.__auth.currentUser && typeof userStats === "object", null, { timeout: 40000 });
  const local = await pg.evaluate(() => { fbSyncUserStats(userStats); return userPseudo; });
  await pg.waitForTimeout(6500); if (listes) { await pg.evaluate(() => fbLoadCommunityData()); await pg.waitForTimeout(1500); } const r = await pg.evaluate(() => ({ base: (({ pseudo, signals, confirms }) => ({ pseudo, signals, confirms }))(__base["users/U"]), ecran: userPseudo, scans: document.getElementById("stat-scans").textContent, decouvertes: document.getElementById("stat-disc").textContent, discAccepted: __base["users/U"].discAccepted, notif: (() => { if (!window.__avecListes) return null; window.dispatchEvent(new CustomEvent("fbNotifsReady", { detail: [{ type: "promoted", docId: "n1", title: "x" }] })); return userStats.discAccepted; })(), ecrits: __ecrits.filter(x => "signals" in x).length })); await ctx.close(); return { local, ...r };
}
const p = { pseudo: "Zdoudex", signals: 87, confirms: 42, points: 500 };
let r = await scene({ profil: p }); ok("1. un geste avant l'arrivée du profil n'écrase ni compteurs ni pseudo", r.base.signals === 87 && r.base.confirms === 42 && r.base.pseudo === "Zdoudex" && r.ecran === "Zdoudex", r);
ok("2. la synchro part quand même ensuite", r.ecrits >= 1, r.ecrits);
r = await scene({ profil: p, panne: true }); ok("3. profil illisible : rien n'est écrit", r.ecrits === 0 && r.base.signals === 87, r);
r = await scene({ profil: { ...p, pseudo: "Magonyos" }, admin: true }); ok("4. le fondateur garde « Magonyos » sur un téléphone neuf", r.base.pseudo === "Magonyos" && r.ecran === "Magonyos", r);
/* 29/12/2026, compte d'Ilias : 32 scans et 26 decouvertes acceptees en base, « 0 » et « 0 » a l'ecran. */
const scans = {}, dec = {}; for (let i = 0; i < 32; i++) scans["54000000000" + (10 + i)] = { code: "54000000000" + (10 + i), name: "Essai " + i, ts: 1e12 + i };
for (let i = 0; i < 7; i++) dec["87000000000" + (10 + i)] = { by: i < 6 ? "U" : "V", promoted: i !== 5, name: "Trouvaille " + i, brand: "", barcode: "87000000000" + (10 + i), votes: 1 };
r = await scene({ profil: { ...p, discAccepted: 0 }, listes: { "users/U/scans": scans, discoveries: dec } });
ok("5. un appareil neuf affiche les 32 scans revenus du compte", r.scans === "32", r.scans);
ok("6. les découvertes acceptées se comptent, sans celle en attente ni celle d'un autre", r.decouvertes === "5", r.decouvertes);
ok("7. une notification déjà comptée n'ajoute rien", r.notif === 5, r.notif);
ok("8. pseudo et compteurs du compte intacts", r.base.pseudo === "Zdoudex" && r.base.confirms === 42 && r.base.signals === 87, r.base);
await nav.close(); srv.close(); console.log(rouge ? "\nECHEC" : "\nTOUT EST CONFORME"); process.exit(rouge ? 1 : 0);
