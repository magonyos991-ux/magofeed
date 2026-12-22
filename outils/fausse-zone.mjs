/* OUTILLAGE D'ESSAI — une fausse base Firestore « au format du vrai » pour
   rejouer la carte, et le chargement de l'app sans aucun accès au monde.
   - zoneSynthetique() : des magasins plausibles autour de Bruxelles et Liège
     (doublons à moins de 45 m, horaires inconnus, magasins confirmés ou non).
   - zoneDepuisFichier(chemin) : un extrait REST réel (lecture publique, fait
     dans GitHub Actions par diag-extrait-zone.mjs), jamais versionné.
   - ouvrirApp() : sert le dépôt, le SDK Firebase compilé en local, Leaflet en
     local, et répond à runQuery / batchGet. Toute autre requête est COUPÉE :
     aucun compte n'est créé et rien n'est jamais écrit dans une vraie base. */
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { existsSync, mkdtempSync, writeFileSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { extname, join, basename } from "node:path";
import { RACINE } from "./racine.mjs";
import { lireLeaflet } from "./leaflet-local.mjs";
const R = RACINE, M = { ".html": "text/html", ".css": "text/css", ".js": "text/javascript", ".json": "application/json", ".svg": "image/svg+xml", ".png": "image/png", ".webmanifest": "application/json" };
const V = { s: x => ({ stringValue: String(x) }), d: x => ({ doubleValue: x }), b: x => ({ booleanValue: x }), i: x => ({ integerValue: String(x) }) };
function prng(s) { return () => { s = (s * 1103515245 + 12345) % 2147483648; return s / 2147483648; }; }
export function zoneSynthetique() {
  const rnd = prng(20261220), docs = [];
  const villes = [[50.8467, 4.3525, 1800, "Bx"], [50.6326, 5.5797, 420, "Lg"]];
  const enseignes = ["Delhaize", "Carrefour Express", "Proxy Delhaize", "Aldi", "Lidl", "Night Shop", "Spar", "Okay"];
  let k = 0;
  for (const [la, lo, n, v] of villes) {
    for (let j = 0; j < n; j++, k++) {
      const r = 11.5 * Math.sqrt(rnd()), th = rnd() * 2 * Math.PI;
      const lat = la + r * Math.sin(th) / 111, lng = lo + r * Math.cos(th) / (111 * Math.cos(la * Math.PI / 180));
      const ens = rnd() < 0.45 ? enseignes[Math.floor(rnd() * enseignes.length)] : null;
      const nom = (ens || "Épicerie") + " " + v + j;
      const f = { name: V.s(nom), lat: V.d(lat), lng: V.d(lng), type: V.s("supermarché"), osmId: V.s(String(900000 + k)) };
      if (ens) f.brand = V.s(ens);
      if (rnd() < 0.55) f.hours = V.s("Mo-Sa 08:00-20:00");          // 45 % : horaires inconnus
      if (rnd() < 0.08) f.confirmations = { mapValue: { fields: { [String(1 + Math.floor(rnd() * 40))]: V.i(1 + Math.floor(rnd() * 3)) } } };
      docs.push({ id: "o" + (900000 + k), f });
      /* 10 % : une seconde fiche du même lieu (même nom, 5 à 30 m), le motif mesuré en production */
      if (rnd() < 0.10) { const g = { ...f, lat: V.d(lat + (5 + rnd() * 25) / 111000) }; delete g.osmId; docs.push({ id: "x" + k, f: g }); }
    }
  }
  return docs;
}
export function zoneDepuisFichier(chemin) {
  return JSON.parse(readFileSync(chemin, "utf8")).map(d => ({ id: String(d.name).split("/").pop(), f: d.fields }));
}
const num = v => v ? Number(v.doubleValue ?? v.integerValue) : NaN;
async function preparerSdk() {
  if (process.env.MAGO_SDK_DIR && existsSync(process.env.MAGO_SDK_DIR)) return process.env.MAGO_SDK_DIR;
  const paquets = join(R, "functions-a-deployer", "tests-regles", "node_modules");
  if (!existsSync(join(paquets, "firebase", "package.json"))) throw new Error("SDK absent : npm install dans functions-a-deployer/tests-regles");
  let esbuild = null;
  for (const c of [process.env.MAGO_ESBUILD, "esbuild", "/tmp/outillage/node_modules/esbuild/lib/main.js"]) { if (!c) continue; try { esbuild = await import(c); break; } catch (e) { } }
  if (!esbuild) throw new Error("esbuild absent (npm install esbuild dans /tmp/outillage)");
  const src = mkdtempSync(join(tmpdir(), "sdk-src-")), out = mkdtempSync(join(tmpdir(), "sdk-out-"));
  const noms = ["app", "firestore", "auth", "messaging", "functions"];
  noms.forEach(n => writeFileSync(join(src, "firebase-" + n + ".js"), 'export * from "firebase/' + n + '";\n'));
  await esbuild.build({ entryPoints: noms.map(n => join(src, "firebase-" + n + ".js")), bundle: true, splitting: true, format: "esm", outdir: out, minify: true, nodePaths: [paquets], platform: "browser", conditions: ["browser", "import"], logLevel: "error" });
  process.env.MAGO_SDK_DIR = out; return out;
}
const CDN = [
  ["leaflet.js", "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.js", "text/javascript"],
  ["leaflet.css", "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.css", "text/css"],
  ["cluster.js", "https://cdnjs.cloudflare.com/ajax/libs/leaflet.markercluster/1.5.3/leaflet.markercluster.js", "text/javascript"],
  ["cluster.css", "https://cdnjs.cloudflare.com/ajax/libs/leaflet.markercluster/1.5.3/MarkerCluster.Default.min.css", "text/css"]
];
let serveur = null, ORIGINE = "";
export async function demarrer() {
  const sdk = await preparerSdk();
  const lf = await lireLeaflet(CDN);
  serveur = createServer(async (q, s) => { let u = decodeURIComponent(q.url.split("?")[0]); if (u === "/") u = "/index.html";
    try { const b = await readFile(join(R, u)); s.writeHead(200, { "content-type": M[extname(u)] || "application/octet-stream" }); s.end(b); } catch { s.writeHead(404); s.end(""); } });
  await new Promise(r => serveur.listen(0, r)); ORIGINE = "http://127.0.0.1:" + serveur.address().port;
  return { sdk, lf };
}
export function arreter() { try { serveur.close(); } catch (e) { } }
/* Nominatim simulé : Bruxelles et Liège, avec leurs vrais cadres. */
const LIEUX = {
  bruxelles: { lat: "50.8465573", lon: "4.351697", display_name: "Bruxelles, Ville de Bruxelles, Bruxelles-Capitale, Belgique", class: "boundary", type: "administrative", boundingbox: ["50.7963", "50.9137", "4.3138", "4.4370"], address: { city: "Bruxelles", country: "Belgique", state: "Bruxelles-Capitale" } },
  liege: { lat: "50.6450944", lon: "5.5736112", display_name: "Liège, Wallonie, Belgique", class: "boundary", type: "administrative", boundingbox: ["50.5627", "50.6880", "5.5054", "5.6760"], address: { city: "Liège", country: "Belgique", state: "Wallonie" } },
  ixelles: { lat: "50.8333", lon: "4.3667", display_name: "Ixelles, Bruxelles-Capitale, Belgique", class: "boundary", type: "administrative", boundingbox: ["50.8136", "50.8460", "4.3561", "4.4055"], address: { town: "Ixelles", country: "Belgique", state: "Bruxelles-Capitale" } }
};
export async function ouvrirApp(nav, devices, docs, opts) {
  opts = opts || {};
  const { sdk, lf } = opts.env;
  const ctx = await nav.newContext({ ...devices["iPhone 13"], locale: opts.locale || "fr-BE", colorScheme: opts.sombre ? "dark" : "light", serviceWorkers: "block",
    ...(opts.geo ? { geolocation: opts.geo, permissions: ["geolocation"] } : {}) });
  const pg = await ctx.newPage();
  const erreurs = [], stats = { runQuery: 0 };
  pg.on("pageerror", e => erreurs.push(String(e.message).slice(0, 200)));
  const parId = {}; docs.forEach(d => { parId[d.id] = d; });
  const tri = docs.map(d => ({ d, lat: num(d.f.lat), name: "projects/P/databases/(default)/documents/stores/" + d.id })).filter(x => isFinite(x.lat)).sort((a, b) => a.lat - b.lat || (a.name < b.name ? -1 : 1));
  const json = (r, b) => r.fulfill({ status: 200, contentType: "application/json", headers: { "access-control-allow-origin": "*" }, body: JSON.stringify(b) });
  await pg.route("**/*", r => r.request().url().startsWith(ORIGINE + "/") ? r.continue() : r.abort());
  await pg.route(/cdnjs\.cloudflare\.com/, r => { const c = CDN.find(x => x[1].split("/").pop().replace(".min", "") === r.request().url().split("/").pop().replace(".min", "")); return c ? r.fulfill({ status: 200, contentType: c[2], body: lf[c[0]] }) : r.abort(); });
  await pg.route(/www\.gstatic\.com\/firebasejs\/10\.12\.2\//, async r => { const f = join(sdk, basename(new URL(r.request().url()).pathname)); return existsSync(f) ? r.fulfill({ status: 200, contentType: "text/javascript", headers: { "access-control-allow-origin": "*" }, body: await readFile(f) }) : r.abort(); });
  await pg.route(/nominatim\.openstreetmap\.org\/search/, r => { const q = decodeURIComponent((new URL(r.request().url())).searchParams.get("q") || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, ""); const l = Object.keys(LIEUX).filter(k => q.indexOf(k) === 0).map(k => LIEUX[k]); return json(r, l); });
  await pg.route(/nominatim\.openstreetmap\.org\/reverse/, r => json(r, { address: { city: "Bruxelles", country: "Belgique" } }));
  await pg.route(/firestore\.googleapis\.com/, async r => {
    const rq = r.request(), url = rq.url().split("?")[0];
    if (rq.method() === "OPTIONS") return r.fulfill({ status: 204, headers: { "access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-allow-methods": "*" } });
    if (/\/Listen\/channel|\/Write\/channel/.test(url)) return r.fulfill({ status: 200, contentType: "text/plain", headers: { "access-control-allow-origin": "*" }, body: "" });
    if (/:runQuery$/.test(url)) {
      stats.runQuery++;
      const sq = rq.postDataJSON().structuredQuery;
      if (!sq.from || sq.from[0].collectionId !== "stores") return json(r, [{ readTime: "2026-12-20T05:00:00Z" }]);
      let mn = -1e9, mx = 1e9, autre = false;
      ((sq.where && (sq.where.compositeFilter ? sq.where.compositeFilter.filters : [sq.where])) || []).forEach(x => {
        const ff = x.fieldFilter; if (!ff) { autre = true; return; }
        if (ff.field.fieldPath !== "lat") { autre = true; return; }
        const v = num(ff.value); if (/GREATER/.test(ff.op)) mn = v; else if (/LESS/.test(ff.op)) mx = v; });
      if (autre) return json(r, [{ readTime: "2026-12-20T05:00:00Z" }]);   // requêtes par boisson, par nom… : rien
      let l = tri.filter(x => x.lat >= mn && x.lat <= mx);
      if (sq.startAt) { const la = num(sq.startAt.values[0]), nm = sq.startAt.values[1].referenceValue; l = l.filter(x => x.lat > la || (x.lat === la && x.name > nm)); }
      l = l.slice(0, sq.limit || 1000);
      const champs = sq.select && sq.select.fields ? sq.select.fields.map(x => x.fieldPath) : null;
      const out = l.map(x => { let f = x.d.f; if (champs) { f = {}; champs.forEach(c => { if (x.d.f[c] !== undefined) f[c] = x.d.f[c]; }); } return { document: { name: x.name, fields: f, createTime: "2026-09-01T00:00:00Z", updateTime: "2026-11-01T00:00:00Z" }, readTime: "2026-12-20T05:00:00Z" }; });
      return json(r, out.length ? out : [{ readTime: "2026-12-20T05:00:00Z" }]);
    }
    if (/:batchGet$/.test(url)) { const q = rq.postDataJSON(); return json(r, q.documents.map(n => { const d = parId[n.split("/").pop()]; return d ? { found: { name: n, fields: d.f, createTime: "2026-09-01T00:00:00Z", updateTime: "2026-11-01T00:00:00Z" }, readTime: "x" } : { missing: n, readTime: "x" }; })); }
    if (/\/stores\/[^/:]+$/.test(url) && rq.method() === "GET") { const d = parId[url.split("/").pop()]; return d ? json(r, { name: url, fields: d.f }) : r.fulfill({ status: 404, body: "{}" }); }
    return json(r, [{ readTime: "x" }]);
  });
  /* opts.bloquer : une adresse à refuser (ex. le SDK des notifications, comme le
     bloqueur de l'iPhone d'Ilias le 22/12/2026). Posée en dernier : prioritaire. */
  if (opts.bloquer) await pg.route(opts.bloquer, r => r.abort("blockedbyclient"));
  await pg.addInitScript(a => { try { ["magoOnboard", "magoob", "magotuto", "magoCoach"].forEach(k => localStorage.setItem(k, "1")); for (const k in a) localStorage.setItem(k, a[k]); } catch (e) { } }, opts.stock || {});
  await pg.goto(ORIGINE + "/index.html", { waitUntil: "domcontentloaded" });
  await pg.waitForFunction(() => window.DRINKS && DRINKS.length > 100, null, { timeout: 40000 });
  await pg.evaluate(() => { document.getElementById("onboarding")?.remove(); });
  /* Leaflet posé AVANT que l'app ne le demande : la copie npm n'a pas les octets
     exacts du fichier cdnjs, et l'empreinte (integrity) le refuserait. L'app
     voit window.L et ne télécharge rien (même méthode que essai-carte-piles). */
  await pg.addScriptTag({ content: lf["leaflet.js"] }); await pg.addStyleTag({ content: lf["leaflet.css"] });
  await pg.addScriptTag({ content: lf["cluster.js"] }); await pg.addStyleTag({ content: lf["cluster.css"] });
  return { ctx, pg, erreurs, stats };
}
/* Ce que la carte DEVRAIT montrer, calculé hors de l'app : magasins de la base
   dans le cadre visible (marge 25 %, la règle écrite dans exploreLoadStores), une
   fois les doublons (même nom, < 45 m) réunis. */
/* b : cadre élargi (s,n,w,e) ; c : cercle chargé {lat,lng,r km} (facultatif). */
export function attendusDansCadre(docs, b, c) {
  const pts = docs.map(d => ({ id: d.id, n: String((d.f.name || {}).stringValue || ""), lat: num(d.f.lat), lng: num(d.f.lng) })).filter(s => isFinite(s.lat) && isFinite(s.lng));
  const h = (a, c) => { const x = (c.lat - a.lat) * 111000, y = (c.lng - a.lng) * 111000 * Math.cos(a.lat * Math.PI / 180); return Math.sqrt(x * x + y * y); };
  const g = {}; const uniques = [];
  for (const s of pts) { const k = s.n.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, ""); if (!k) { uniques.push(s); continue; } (g[k] = g[k] || []).push(s); }
  for (const k in g) { const amas = []; for (const s of g[k]) { const a = amas.find(a => a.some(t => h(s, t) < 45)); if (a) a.push(s); else amas.push([s]); } amas.forEach(a => uniques.push(a[0])); }
  const dansC = s => { if (!c) return true; const x = (s.lat - c.lat) * 111.195, y = (s.lng - c.lng) * 111.195 * Math.cos(c.lat * Math.PI / 180); return Math.sqrt(x * x + y * y) <= c.r * 0.999; };
  return uniques.filter(s => s.lat >= b.s && s.lat <= b.n && s.lng >= b.w && s.lng <= b.e && dansC(s)).length;
}
