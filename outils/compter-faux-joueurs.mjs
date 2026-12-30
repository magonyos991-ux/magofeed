/* LECTURE SEULE. Journal public : uniquement des NOMBRES, ni pseudo, ni identifiant, ni date par compte. */
import { JWT } from "google-auth-library";
const c = JSON.parse(process.env.COMPTE), P = "magofeed-7f621"; if (c.project_id !== P) throw new Error("mauvais projet");
const j = new JWT({ email: c.client_email, key: c.private_key, scopes: ["https://www.googleapis.com/auth/cloud-platform"] });
const lire = async u => { try { return (await j.request({ url: u, method: "GET" })).data; } catch (e) { if (e.response && e.response.status === 404) return null; console.log("ARRET lecture refusee"); process.exit(1); } };
const D = `https://firestore.googleapis.com/v1/projects/${P}/databases/(default)/documents/`;
async function tout(col, champs) { let t = "", o = []; do { const r = await lire(D + col + "?pageSize=300" + champs.map(x => "&mask.fieldPaths=" + x).join("") + (t ? "&pageToken=" + encodeURIComponent(t) : "")) || {}; o.push(...(r.documents || [])); t = r.nextPageToken; } while (t); return o; }
const comptes = new Map(); let t = ""; do { const r = await lire(`https://identitytoolkit.googleapis.com/v1/projects/${P}/accounts:batchGet?maxResults=1000` + (t ? "&nextPageToken=" + encodeURIComponent(t) : "")) || {}; (r.users || []).forEach(u => comptes.set(u.localId, !(u.providerUserInfo || []).length && !u.email && !u.phoneNumber)); t = r.nextPageToken; } while (t);
const id = d => d.name.split("/").pop(), v = (d, k) => { const x = (d.fields || {})[k]; return x ? (x.stringValue ?? Number(x.integerValue ?? x.doubleValue ?? 0)) : null; };
const profils = await tout("users", ["pseudo", "points"]), admins = new Set((await tout("admins", ["x"])).map(id)), trace = new Set();
for (const [col, ch] of [["reports", "by"], ["discoveries", "by"], ["amis", "members"], ["conversations", "members"], ["feedback", "by"], ["watches", "uid"]]) for (const d of await tout(col, [ch])) { const f = (d.fields || {})[ch]; if (f) (f.arrayValue ? (f.arrayValue.values || []).map(x => x.stringValue) : [f.stringValue]).forEach(x => x && trace.add(x)); }
const n = { profils: profils.length, admins: 0, compteReel: 0, pseudoChoisi: 0, aPoints: 0, aLaisseUneTrace: 0, homonymesAdmin: 0, vides: 0 };
for (const d of profils) { const u = id(d), ps = v(d, "pseudo") || "", auto = !ps || ps === "Explorateur" || /^\p{L}+ \p{L}+ \d{3}$/u.test(ps);
  if (admins.has(u)) n.admins++; else if (comptes.get(u) === false) n.compteReel++; else if (ps === "Magofeed Admin") n.homonymesAdmin++; else if (!auto) n.pseudoChoisi++; else if ((v(d, "points") || 0) > 0) n.aPoints++; else if (trace.has(u)) n.aLaisseUneTrace++; else n.vides++; }
console.log("OK " + JSON.stringify(n)); console.log("OK connexions " + JSON.stringify({ total: comptes.size, anonymes: [...comptes.values()].filter(Boolean).length }));
