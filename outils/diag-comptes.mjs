import { JWT } from "google-auth-library";
const c = JSON.parse(process.env.COMPTE), P = "magofeed-7f621"; if (c.project_id !== P) { console.log("REFUS projet"); process.exit(1); }
const j = new JWT({ email: c.client_email, key: c.private_key, scopes: ["https://www.googleapis.com/auth/cloud-platform"] });
const D = `https://firestore.googleapis.com/v1/projects/${P}/databases/(default)/documents`, A = `https://identitytoolkit.googleapis.com/v1/projects/${P}/accounts:lookup`;
/* LE VERROU : seules des lectures peuvent sortir d'ici. */
async function lire(url, corps) {
  if (corps && !(url === A || /documents(\/[^:]*)?:(runQuery|runAggregationQuery|listCollectionIds)$/.test(url))) throw new Error("ecriture refusee");
  try { return (await j.request({ url, method: corps ? "POST" : "GET", data: corps })).data; } catch (e) { return { err: e.response ? e.response.status : "reseau" }; } }
const v = x => x == null ? null : "integerValue" in x ? Number(x.integerValue) : "doubleValue" in x ? x.doubleValue : "stringValue" in x ? x.stringValue : "booleanValue" in x ? x.booleanValue : "timestampValue" in x ? x.timestampValue : "arrayValue" in x ? (x.arrayValue.values || []).length : null;
const jour = t => t ? String(t).slice(0, 10) : null, dit = (n, x) => console.log("LU " + n + " " + JSON.stringify(x));
const existe = async p => { const r = await lire(D + "/" + p); return r.err ? (r.err === 404 ? false : "erreur " + r.err) : true; };
async function tous(col, champ, uid, op = "EQUAL", champs, groupe) { const r = await lire(D + ":runQuery", { structuredQuery: { from: [{ collectionId: col, allDescendants: !!groupe }], where: { fieldFilter: { field: { fieldPath: champ }, op, value: { stringValue: uid } } }, ...(champs ? { select: { fields: champs.map(f => ({ fieldPath: f })) } } : {}), limit: 3000 } }); return Array.isArray(r) ? r.filter(x => x.document).map(x => x.document.fields || {}) : { err: r.err }; }
const groupe = (l, f) => l.reduce((o, x) => { const k = String(v(x[f])); o[k] = (o[k] || 0) + 1; return o; }, {});
const C = { principal: "uIUX1d3kAiUnkBujaYUIF3W21sH2", admin: "eGHJphYAQzfmGMejpQzVbpAmqz52" }, mails = {};
const ad = await lire(D + "/admins?pageSize=50&mask.fieldPaths=__name__"); dit("admins", { err: ad.err, total: (ad.documents || []).length, principal: (ad.documents || []).some(x => x.name.endsWith(C.principal)), admin: (ad.documents || []).some(x => x.name.endsWith(C.admin)) });
for (const [n, u] of Object.entries(C)) {
  const a = await lire(A, { localId: [u] }), x = (a.users || [])[0]; mails[n] = x && x.email;
  dit(n + ".auth", x ? { fournisseurs: (x.providerUserInfo || []).map(p => p.providerId), aUneAdresse: !!x.email, adresseIlias: /^magonyos991@gmail\.com$/i.test(x.email || ""), verifiee: !!x.emailVerified, cree: jour(new Date(+x.createdAt).toISOString()), derniereConnexion: x.lastLoginAt ? jour(new Date(+x.lastLoginAt).toISOString()) : null, dernierJeton: jour(x.lastRefreshAt), bloque: !!x.disabled } : { existe: false, err: a.err });
  const p = await lire(D + "/users/" + u), f = p.fields || {}; dit(n + ".profil", Object.fromEntries(["pseudo", "points", "pointsHerites", "pointsPreuves", "refPoints", "pointsOfferts", "pointsChasse", "penalty", "signals", "confirms", "discAccepted", "streak", "bestStreak", "favs"].map(k => [k, v(f[k])])));
  const r = await tous("reports", "by", u, "EQUAL", ["type", "createdAt", "byPseudo", "counted", "credited"]);
  if (r.err) dit(n + ".contributions", r); else { const d = r.map(x => v(x.createdAt)).filter(Boolean).sort(), ps = {}; r.forEach(x => { const k = v(x.byPseudo), t = v(x.createdAt); const o = ps[k] = ps[k] || { n: 0, de: t, a: t }; o.n++; if (t < o.de) o.de = t; if (t > o.a) o.a = t; }); Object.values(ps).forEach(o => { o.de = jour(o.de); o.a = jour(o.a); }); dit(n + ".contributions", { total: r.length, parType: groupe(r, "type"), comptees: r.filter(x => x.counted).length, creditees: r.filter(x => Number(v(x.credited)) > 0 || v(x.credited) === true).length, premiere: jour(d[0]), derniere: jour(d[d.length - 1]), signeesPar: ps }); }
  const de = await tous("discoveries", "by", u, "EQUAL", ["status", "createdAt"]); dit(n + ".decouvertes", de.err ? de : { total: de.length, etat: groupe(de, "status") });
  const lie = {}; for (const [col, ch, op] of [["drinkPhotos", "by"], ["discoveryPhotos", "by"], ["photoSuggestions", "by"], ["formatSuggestions", "by"], ["feedback", "by"], ["watches", "uid"], ["shopClaims", "uid"], ["penalties", "uid"], ["pointsDons", "uid"], ["conversations", "members", "ARRAY_CONTAINS"], ["amis", "uids", "ARRAY_CONTAINS"], ["stores", "owner"]]) { const l = await tous(col, ch, u, op, [ch]); lie[col] = l.err ? "err " + l.err : l.length; } dit(n + ".lie", lie);
  const s = await lire(D + "/users/" + u + "/scans?pageSize=300&mask.fieldPaths=__name__"); const pres = await lire(D + "/presence/" + u);
  dit(n + ".prive", { scans: s.err || (s.documents || []).length, gouts: await existe(`users/${u}/prive/gouts`), favoris: await existe(`users/${u}/prive/favoris`), commercant: await existe("merchants/" + u), codeParrain: await existe("refMine/" + u), jetonPush: await existe("pushTokens/" + u), derniereVue: jour(v((pres.fields || {}).lastSeen)) });
}
dit("memeAdresse", { oui: !!mails.principal && mails.principal === mails.admin });
