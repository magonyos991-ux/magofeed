/* Decision d'Ilias du 29/12/2026 (« oui tout ») : sauvegarder ses deux comptes,
   remettre le pseudo et les compteurs du principal, puis supprimer l'ancien.
   Le journal est PUBLIC : des nombres et des oui/non, jamais une adresse ni une cle.
   Les copies vont dans _meta, que seul l'administrateur peut lire. */
import { JWT } from "google-auth-library";
import { createHash } from "node:crypto";
const ETAPE = process.env.ETAPE, c = JSON.parse(process.env.COMPTE), P = "magofeed-7f621";
if (c.project_id !== P) throw new Error("mauvais projet");
const j = new JWT({ email: c.client_email, key: c.private_key, scopes: ["https://www.googleapis.com/auth/cloud-platform"] });
const RACINE = `projects/${P}/databases/(default)/documents/`, D = "https://firestore.googleapis.com/v1/" + RACINE, A = `https://identitytoolkit.googleapis.com/v1/projects/${P}/accounts:`;
const PR = "uIUX1d3kAiUnkBujaYUIF3W21sH2", AN = "eGHJphYAQzfmGMejpQzVbpAmqz52";
const COPIE = { [PR]: "_meta/sauvegarde-compte-principal-20261229", [AN]: "_meta/sauvegarde-ancien-magofeed-admin-20261229" };
const dit = (n, x) => console.log("OK " + n + " " + JSON.stringify(x));
const stop = m => { console.log("ARRET " + m); process.exit(1); };
async function req(method, url, data) {
  try { return (await j.request({ url, method, data })).data; }
  catch (e) { const s = e.response ? e.response.status : "reseau"; if (s === 404 && method === "GET") return null; stop(method + " refuse, code " + s); }
}
/* Cles triees : Firestore ne rend pas toujours les champs dans le meme ordre. */
const tri = x => Array.isArray(x) ? x.map(tri) : x && typeof x === "object" ? Object.fromEntries(Object.keys(x).sort().map(k => [k, tri(x[k])])) : x;
const S = x => JSON.stringify(tri(x)), H = s => createHash("sha256").update(s).digest("hex");
const val = x => x == null ? null : "integerValue" in x ? Number(x.integerValue) : "doubleValue" in x ? x.doubleValue : "stringValue" in x ? x.stringValue : null;
const auth = async u => ((await req("POST", A + "lookup", { localId: [u] })).users || [])[0] || null;
async function sousDocs(chemin) {
  const out = [], cols = (await req("POST", D + chemin + ":listCollectionIds", { pageSize: 100 })).collectionIds || [];
  for (const col of cols) { let t = ""; do {
    const r = await req("GET", D + chemin + "/" + col + "?pageSize=300&showMissing=true" + (t ? "&pageToken=" + t : "")) || {};
    for (const d of r.documents || []) { const p = d.name.slice(d.name.indexOf("/documents/") + 11); if (d.fields) out.push({ chemin: p, fields: d.fields }); out.push(...await sousDocs(p)); }
    t = r.nextPageToken; } while (t); }
  return out;
}
async function releve(u) {
  const docs = [], prof = await req("GET", D + "users/" + u); if (!prof) stop("profil absent");
  docs.push({ chemin: "users/" + u, fields: prof.fields }, ...await sousDocs("users/" + u));
  for (const p of ["presence/" + u, "refMine/" + u]) { const d = await req("GET", D + p); if (d) docs.push({ chemin: p, fields: d.fields || {} }); }
  docs.sort((a, b) => a.chemin < b.chemin ? -1 : 1); return { prof, docs };
}
async function relireCopie(u) {
  const d = await req("GET", D + COPIE[u]); if (!d) return null;
  const txt = d.fields.contenu.stringValue; if (H(txt) !== d.fields.empreinte.stringValue) stop("copie abimee"); return JSON.parse(txt);
}
async function verifAncien() {
  const a = await auth(AN); if (!a) stop("ancien compte introuvable");
  if (a.email || a.phoneNumber || (a.providerUserInfo || []).length) stop("l'ancien compte n'est plus anonyme");
  if (String(a.lastRefreshAt || "").slice(0, 10) > "2026-08-31") stop("l'ancien compte a resservi");
  if (await req("GET", D + "admins/" + AN)) stop("l'ancien compte est admin");
  return a;
}

if (ETAPE === "reparer") {
  const a = await verifAncien();
  for (const u of [PR, AN]) {
    const r = await releve(u), contenu = S({ uid: u, docs: r.docs, ...(u === AN ? { auth: { localId: a.localId, createdAt: a.createdAt, lastLoginAt: a.lastLoginAt } } : {}) });
    if (contenu.length > 900000) stop("copie trop grosse");
    if (!await req("GET", D + COPIE[u])) await req("PATCH", D + COPIE[u] + "?currentDocument.exists=false", { fields: { contenu: { stringValue: contenu }, empreinte: { stringValue: H(contenu) }, faiteLe: { timestampValue: new Date().toISOString() } } });
    const relu = await relireCopie(u);
    dit("copie " + (u === PR ? "principal" : "ancien"), { documents: relu.docs.length, octets: contenu.length, relueIdentique: S(relu) === contenu });
    if (S(relu) !== contenu) stop("la copie ne correspond pas a la base");
  }
  const av = await req("GET", D + "users/" + PR), but = { pseudo: { stringValue: "Magofeed Admin" }, pseudoLower: { stringValue: "magofeed admin" }, confirms: { integerValue: "84" }, signals: { integerValue: "9" } };
  if (val(av.fields.confirms) > 84 || val(av.fields.signals) > 9) stop("les compteurs ont deja depasse la valeur prevue");
  /* updateTime : si le profil a bouge entre-temps, Firestore refuse au lieu d'ecraser. */
  await req("PATCH", D + "users/" + PR + "?" + Object.keys(but).map(k => "updateMask.fieldPaths=" + k).join("&") + "&currentDocument.updateTime=" + encodeURIComponent(av.updateTime), { fields: but });
  await new Promise(r => setTimeout(r, 8000));
}
if (ETAPE === "supprimer") {
  await verifAncien(); const r = await releve(AN), relu = await relireCopie(AN);
  if (!relu || S(relu.docs) !== S(r.docs)) stop("la copie ne correspond pas : rien n'est supprime");
  const f = r.prof.fields; if (val(f.pseudo) !== "Magofeed Admin" || val(f.points) !== 175) stop("ce n'est pas le compte attendu");
  const cibles = r.docs.map(d => d.chemin); if (!cibles.every(p => p === "presence/" + AN || p === "refMine/" + AN || p === "users/" + AN || p.startsWith("users/" + AN + "/"))) stop("cible inattendue");
  await req("POST", A + "delete", { localId: AN });
  for (const p of cibles) await req("DELETE", D + p.split("/").map(encodeURIComponent).join("/"));
  dit("ancien supprime", { compteParti: !await auth(AN), profilParti: !await req("GET", D + "users/" + AN), documents: cibles.length, copieLisible: !!await relireCopie(AN) });
}
/* Dans tous les cas : le principal compare a sa copie, champ par champ. */
{ const relu = await relireCopie(PR), ap = (await req("GET", D + "users/" + PR)).fields, avant = relu.docs.find(d => d.chemin === "users/" + PR).fields;
  const changes = [...new Set([...Object.keys(avant), ...Object.keys(ap)])].filter(k => S(avant[k] ?? null) !== S(ap[k] ?? null)).sort();
  dit("principal", { pseudo: val(ap.pseudo), points: val(ap.points), confirms: val(ap.confirms), signals: val(ap.signals), champsChanges: changes, admin: !!await req("GET", D + "admins/" + PR) }); }
