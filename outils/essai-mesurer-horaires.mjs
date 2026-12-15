/* ══ LA MESURE DES HORAIRES COMPTE JUSTE, OU NE DIT RIEN (T-026) ════════════
   outils/mesurer-horaires.mjs donne la reference avant/apres des taches T-027 a
   T-030 : si elle range un magasin dans la mauvaise population, toutes les
   comparaisons suivantes seront fausses sans que personne ne le voie.

   Magasins et fichier d'horaires FABRIQUES, dossier jetable, aucun reseau :
   la vraie base n'est jamais interrogee ici. Le faux serveur Firestore de la
   derniere partie ecoute sur 127.0.0.1.

   node outils/essai-mesurer-horaires.mjs */
import { execFile } from "node:child_process";
import { createServer } from "node:http";
import { mkdtempSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { RACINE } from "./racine.mjs";

const SCRIPT = join(RACINE, "outils", "mesurer-horaires.mjs");
const bac = mkdtempSync(join(tmpdir(), "magofeed-mesure-"));
let nok = 0, n = 0;
const v = (nom, ok, det) => {
  n++;
  if (!ok) nok++;
  console.log((ok ? "ok     " : "ECHEC  ") + nom + (ok || det === undefined ? "" : " — " + String(det).slice(0, 300)));
};
const ecrire = (nom, o) => { const p = join(bac, nom); writeFileSync(p, JSON.stringify(o)); return p; };
const lancer = (args, env) => new Promise((fin) => execFile(process.execPath, [SCRIPT, ...args],
  { encoding: "utf8", timeout: 60000, env: { ...process.env, ...env } },
  (e, so, se) => fin({ code: e ? e.code : 0, so, se })));
const lire = (r) => { try { return JSON.parse(r.so); } catch { return null; } };

const BXL = { lat: 50.8466, lng: 4.3528 };
const magasins = [
  /* certifie avec hours : la seule saisie « fiable » ; son numero est AUSSI dans le fichier. */
  { id: "o1", name: "Chez Ali", ...BXL, hours: "Mo-Su 08:00-22:00", certified: true },
  /* certified doit etre le booleen true, comme dans storeCertifie. */
  { id: "o2", name: "Lidl", brand: "Lidl", ...BXL, hours: "Mo-Sa 08:00-20:00", certified: "true" },
  { id: "o3", name: "Lidl Ixelles", brand: "Lidl", ...BXL, hours: "Mo-Sa 08:00-20:00" },
  /* hours present mais illisible : il compte, et il est signale. */
  { id: "o4", name: "Epicerie", ...BXL, hours: "sur rendez-vous" },
  /* seulement le fichier : par identifiant, par osm, par osmId. */
  { id: "o5", name: "Delhaize Flagey", ...BXL },
  { id: "abc", name: "Louis Delhaize", osm: 6, ...BXL },
  { id: "def", name: "Proxy Delhaize", osmId: "7", hours: "   ", ...BXL },
  /* certifie SANS hours : il tombe dans la population du fichier. */
  { id: "o8", name: "Chez Zed", certified: true, ...BXL },
  /* aucun : hors du fichier, ou sans identifiant OpenStreetMap. */
  { id: "o99", name: "Night and Day", ...BXL },
  { id: "ghi", name: "Sparadrap", ...BXL },
  /* Belgique, pres des bords. */
  { id: "o101", name: "Arlon", lat: 49.6833, lng: 5.8167 },
  { id: "o102", name: "Mouscron", lat: 50.7400, lng: 3.2300 },
  { id: "o103", name: "Eupen", lat: 50.6300, lng: 6.0300 },
  { id: "o104", name: "Ostende", lat: 51.2200, lng: 2.9150 },
  /* Dans le rectangle de la Belgique, mais ailleurs. */
  { id: "o201", name: "Lille", lat: 50.6292, lng: 3.0573, hours: "24/7" },
  { id: "o202", name: "Maastricht", lat: 50.8514, lng: 5.6910, hours: "24/7" },
  { id: "o203", name: "Aix-la-Chapelle", lat: 50.7753, lng: 6.0839, hours: "24/7" },
  { id: "o204", name: "Luxembourg", lat: 49.6117, lng: 6.1300, hours: "24/7" },
  { id: "o205", name: "Bergen op Zoom", lat: 51.4949, lng: 4.2911, hours: "24/7" },
  { id: "o206", name: "Sans position", hours: "24/7" },
  /* DEUX FICHES, UN MAGASIN : l'app les fusionne (fusionnerDoublons), la mesure
     aussi. Sans cela le jumeau nu gonfle « fichier » ou « aucun ». */
  { id: "AbCdEf", name: "Chez Momo", osmId: "301", lat: 50.85, lng: 4.36, hours: "lundi-samedi 8h-20h", certified: true },
  { id: "o301", name: "chez momo", lat: 50.85, lng: 4.36 },
  { id: "XyZ", name: "Nord Shop", osmId: "302", lat: 50.86, lng: 4.36, hours: "24/7" },
  { id: "o302", name: "Nord-Shop", lat: 50.8601, lng: 4.36 },
  /* Meme nom a 1 km : deux vrais magasins. */
  { id: "o303", name: "Nord Shop", lat: 50.869, lng: 4.36 },
  /* Un mot courant n'est pas une enseigne ; la marque remplie, si. */
  { id: "o304", name: "Action Sociale Match", lat: 50.87, lng: 4.37 },
  { id: "o305", name: "Supermarche du coin", brand: "Match", lat: 50.87, lng: 4.38 },
];
const fichier = { 1: "24/7", 5: "Mo-Sa 08:00-20:00", 6: "24/7", 7: "Enkel op afspraak", 8: "24/7", 301: "24/7",
  /* virgule a la place du point-virgule : l'app la repare avant de lire. */
  303: "Mo-Fr 09:00-18:00, Sa 09:00-17:00" };
const fMag = ecrire("magasins.json", magasins), fOsm = ecrire("osm.json", fichier);

const r = await lancer(["--fichier", fMag, "--osm", fOsm, "--json"]);
const m = lire(r);
v("la mesure sort en code 0 et rend un JSON", r.code === 0 && m, r.se || r.so);
if (m) {
  const p = m.populations, e = m.enseignes;
  v("19 magasins belges ; voisins etrangers, sans-position et fiches en double ecartes", m.total === 19, m.total);
  v("2 certifies avec hours (« true » en texte n'est pas une certification)", p.certifie === 2, p.certifie);
  v("4 autres avec hours", p.autre === 4, p.autre);
  v("5 seulement dans le fichier (id, osm, osmId, certifie sans hours)", p.fichier === 5, p.fichier);
  v("8 sans aucun horaire", p.aucun === 8, p.aucun);
  v("les populations s'additionnent exactement au total", p.certifie + p.autre + p.fichier + p.aucun === m.total);
  v("2 horaires presents mais illisibles par l'app, comptes a part",
    m.illisibles.autre === 1 && m.illisibles.fichier === 1 && m.illisibles.certifie === 0, JSON.stringify(m.illisibles));
  v("1 certifie sans hours signale", m.certifiesSansHours === 1, m.certifiesSansHours);
  v("Lidl : 2 magasins, 2 « autre »", e.Lidl && e.Lidl.total === 2 && e.Lidl.autre === 2, JSON.stringify(e.Lidl));
  v("Louis Delhaize n'est pas compte chez Delhaize",
    e["Louis Delhaize"] && e["Louis Delhaize"].total === 1 && e.Delhaize && e.Delhaize.total === 2, JSON.stringify(e));
  v("« Sparadrap » n'est pas un Spar", !e.Spar, JSON.stringify(e.Spar));
  v("un mot courant dans un nom n'est pas une enseigne, la marque remplie en est une", e.Match && e.Match.total === 1 && !e.Action, JSON.stringify(e));
  v("la somme des enseignes (independants compris) fait le total",
    Object.values(e).reduce((a, x) => a + x.total, 0) === m.total);
}
const t = await lancer(["--fichier", fMag, "--osm", fOsm]);
v("le tableau lisible ne nomme aucun magasin independant",
  t.code === 0 && /certifi/i.test(t.so) && !/Chez Ali|Chez Zed|Sparadrap/.test(t.so), t.so || t.se);
/* C'est CE tableau qu'on recopie dans TESTS.md : ses chiffres aussi s'eprouvent. */
for (const ligne of ["| Certifiés, horaires dans la base | 2 | 10,5 % | 0 |", "| Non certifiés, horaires dans la base (copie OSM ou communauté) | 4 | 21,1 % | 1 |",
  "| Seulement dans le fichier OpenStreetMap | 5 | 26,3 % | 1 |", "| Aucun horaire | 8 | 42,1 % | — |",
  "| Lidl | 2 | 0 (0,0 %) | 2 (100,0 %) | 0 (0,0 %) | 0 (0,0 %) |"]) v("tableau : " + ligne, t.so.split("\n").includes(ligne), t.so);
v("le tableau previent que la frontiere est approchee", /fronti/i.test(t.so));
const sansValeur = await lancer(["--fichier"], { MAGO_FIRESTORE: "http://127.0.0.1:9" });
v("--fichier sans valeur s'arrete, sans partir lire la vraie base", sansValeur.code === 2 && /--fichier attend/.test(sansValeur.se), sansValeur.se);
const vide = await lancer(["--fichier", ecrire("vide.json", []), "--osm", fOsm, "--json"]);
v("zero magasin : code 2 et « RIEN mesure », jamais un tableau a 0 %",
  vide.code === 2 && /RIEN mesur/.test(vide.se) && !vide.so.trim(), vide.code + vide.so);

/* ── Le chemin reseau, contre un faux Firestore local ─────────────────────── */
const valeur = (k, x) => typeof x === "boolean" ? { booleanValue: x }
  : typeof x === "number" ? (k === "osm" ? { integerValue: String(x) } : { doubleValue: x })
  : { stringValue: x };
const enDoc = (s) => {
  const f = {};
  for (const [k, x] of Object.entries(s)) if (k !== "id") f[k] = valeur(k, x);
  return { document: { name: "projects/p/databases/(default)/documents/stores/" + s.id, fields: f } };
};
const toutes = magasins.filter((s) => s.lat !== undefined).sort((a, b) => a.lat - b.lat || (a.id < b.id ? -1 : 1));
let mode = "normal";
const recues = [];
const srv = createServer((q, s) => {
  let c = "";
  q.on("data", (d) => { c += d; });
  q.on("end", () => {
    recues.push({ methode: q.method, url: q.url, corps: c });
    if (mode === "refus") { s.writeHead(403); return s.end("interdit"); }
    if (mode === "coupe" && recues.length > 1) return s.end(JSON.stringify([{ error: { status: "UNAVAILABLE", message: "coupure" } }]));
    if (mode === "vide" && recues.length > 1) return s.end("[]");
    const sq = JSON.parse(c).structuredQuery;
    /* Le faux serveur OBEIT a la requete : mauvaise collection, mauvaise bande
       ou mauvais tri donnent donc de mauvais chiffres, et l'essai rougit. */
    if (sq.from[0].collectionId !== "stores" || sq.orderBy.map((o) => o.field.fieldPath).join() !== "lat,__name__"
      || (sq.startAt && sq.startAt.before !== false)) return s.end(JSON.stringify([{ error: { status: "REQUETE_INATTENDUE" } }]));
    const borne = (op) => sq.where.compositeFilter.filters.find((x) => x.fieldFilter.op === op).fieldFilter.value.doubleValue;
    const places = toutes.filter((x) => x.lat >= borne("GREATER_THAN_OR_EQUAL") && x.lat <= borne("LESS_THAN_OR_EQUAL"));
    let d = 0;
    if (sq.startAt) {
      const id = sq.startAt.values[1].referenceValue.split("/").pop();
      d = places.findIndex((x) => x.id === id) + 1;
    }
    const lot = places.slice(d, d + sq.limit);
    return s.end(JSON.stringify(lot.length ? lot.map(enDoc) : [{ readTime: "x" }]));
  });
});
await new Promise((k) => srv.listen(0, "127.0.0.1", k));
const env = { MAGO_FIRESTORE: "http://127.0.0.1:" + srv.address().port, MAGO_PAGE: "5" };
const rejouer = async (nouveau, plus = []) => { mode = nouveau; recues.length = 0; return lancer(["--osm", fOsm, "--json", ...plus], env); };
const muet = (x) => x.code === 2 && !x.so.trim() && /RIEN mesur/.test(x.se);

const net = await rejouer("normal"), mn = lire(net);
v("lecture page par page : exactement la meme mesure que par fichier, enseignes comprises",
  m && mn && JSON.stringify(Object.entries(mn.enseignes).sort()) === JSON.stringify(Object.entries(m.enseignes).sort())
    && JSON.stringify({ ...mn, enseignes: 0 }) === JSON.stringify({ ...m, enseignes: 0 }), net.se || net.so);
v("toute la Belgique est demandee, du sud (49,50) au nord (51,50)", recues.length > 0 && recues.every((x) => { const b = JSON.parse(x.corps).structuredQuery.where.compositeFilter.filters.map((y) => y.fieldFilter.value.doubleValue).sort(); return b[0] <= 49.51 && b[1] >= 51.49; }));
v("plusieurs pages, et uniquement des lectures (:runQuery)",
  recues.length >= 3 && recues.every((x) => x.methode === "POST" && /:runQuery$/.test(x.url)), recues.length);
v("aucun champ personnel demande (ni owner, ni confirmations)",
  recues.length > 0 && recues.every((x) => !/owner|confirmations|email|phone/.test(x.corps)));
const coupe = await rejouer("coupe");
v("coupure au milieu : code 2, aucun chiffre partiel", muet(coupe), coupe.code + coupe.so + coupe.se);
const muette = await rejouer("vide");
v("page vide sans accuse de lecture : code 2, aucun chiffre partiel", muet(muette), muette.code + muette.so + muette.se);
const plafond = await rejouer("normal", ["--max", "10"]);
v("plafond de lectures atteint : code 2, aucun chiffre partiel", muet(plafond) && recues.length <= 2, plafond.code + plafond.so + plafond.se);
const refus = await rejouer("refus");
v("base refusee : code 2 et « RIEN mesure »", muet(refus), refus.code + refus.so + refus.se);

srv.close();
rmSync(bac, { recursive: true, force: true });
console.log("\n" + (n - nok) + "/" + n + (nok ? " — " + nok + " ECHEC" : " — tout est vert"));
process.exit(nok ? 1 : 0);
