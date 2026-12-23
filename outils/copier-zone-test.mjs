/* LANCÉ le 23/12/2026 à la demande d'Ilias (workflow copie-zone-test.yml).
   Remplit la base de TEST avec les magasins de Bruxelles et de Liège, lus en
   LECTURE SEULE dans la production par la même porte publique que la carte.
   Pas une copie aveugle :
   - seuls les champs du LIEU sont gardés (nom, position, enseigne, type,
     horaires, adresse, identifiant OpenStreetMap) ;
   - rien de ce que les gens ont fait n'est copié : ni confirmations, ni
     pseudos, ni propriétaire, ni certification, ni prix, ni rayons ;
   - chaque fiche porte copieTest = "2026-12-20" : `--retirer` les efface
     toutes, et rien d'autre ;
   - le script refuse d'écrire ailleurs que dans magofeed-test.
   Lancement : FIREBASE_TEST_SERVICE_ACCOUNT=<json> node outils/copier-zone-test.mjs [--retirer] */
import admin from "firebase-admin";
const sa = JSON.parse(process.env.FIREBASE_TEST_SERVICE_ACCOUNT || "{}");
if (sa.project_id !== "magofeed-test") { console.error("ARRET : la clé n'est pas celle de magofeed-test (" + sa.project_id + ")"); process.exit(2); }
admin.initializeApp({ credential: admin.credential.cert(sa), projectId: "magofeed-test" });
const db = admin.firestore();
const MARQUE = "2026-12-20";
if (process.argv.includes("--retirer")) {
  const snap = await db.collection("stores").where("copieTest", "==", MARQUE).get();
  for (let i = 0; i < snap.docs.length; i += 400) { const b = db.batch(); snap.docs.slice(i, i + 400).forEach(d => b.delete(d.ref)); await b.commit(); }
  console.log("retirées :", snap.size); process.exit(0);
}
const GARDER = ["name", "lat", "lng", "brand", "type", "hours", "address", "osmId", "geohash", "emoji"];
const val = v => v.doubleValue !== undefined ? Number(v.doubleValue) : v.integerValue !== undefined ? Number(v.integerValue) : v.stringValue !== undefined ? v.stringValue : v.booleanValue;
const k = "AIzaSyCjeQJcdpDJJdlqGX6Eb3MLKPCMP1YsNRM";
let n = 0;
for (const [lat, lngMin, lngMax] of [[50.8467, 4.05, 4.65], [50.6326, 5.3, 5.85]]) {
  let cur = null;
  for (let p = 0; p < 40; p++) {
    const sq = { from: [{ collectionId: "stores" }], where: { compositeFilter: { op: "AND", filters: [{ fieldFilter: { field: { fieldPath: "lat" }, op: "GREATER_THAN_OR_EQUAL", value: { doubleValue: lat - 0.18 } } }, { fieldFilter: { field: { fieldPath: "lat" }, op: "LESS_THAN_OR_EQUAL", value: { doubleValue: lat + 0.18 } } }] } },
      orderBy: [{ field: { fieldPath: "lat" } }, { field: { fieldPath: "__name__" } }], select: { fields: GARDER.map(f => ({ fieldPath: f })) }, limit: 1000 };
    if (cur) sq.startAt = { values: cur, before: false };
    const r = await fetch("https://firestore.googleapis.com/v1/projects/magofeed-7f621/databases/(default)/documents:runQuery?key=" + k, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ structuredQuery: sq }) });
    const lot = (await r.json()).filter(x => x.document).map(x => x.document);
    let b = db.batch(), m = 0, enCours = 0;
    for (const d of lot) {
      const f = {}; for (const c of GARDER) if (d.fields[c] && val(d.fields[c]) != null) f[c] = val(d.fields[c]);
      if (!(f.lng >= lngMin && f.lng <= lngMax) || typeof f.name !== "string") continue;
      f.copieTest = MARQUE; f.drinks = []; f.confirmations = {};
      b.set(db.collection("stores").doc(d.name.split("/").pop()), f); m++; enCours++;
      if (enCours === 400) { await b.commit(); b = db.batch(); enCours = 0; }   // un lot Firestore : 500 écritures au plus
    }
    if (enCours) await b.commit(); n += m;
    if (lot.length < 1000) break; const z = lot[lot.length - 1]; cur = [z.fields.lat, { referenceValue: z.name }];
  }
}
console.log("fiches de lieu copiées dans magofeed-test :", n);
