#!/usr/bin/env node
/* ══ COMBIEN DE MAGASINS BELGES ONT UN HORAIRE, ET D'OU VIENT-IL ? (T-026) ══
   La reference avant/apres des taches T-027 a T-030. LECTURE SEULE : ce
   programme n'ecrit ni dans la base, ni dans le depot. Il imprime.

   QUATRE POPULATIONS, JAMAIS MELANGEES (regle du 14/12, pilotage/BACKLOG.md) :
     certifie : hours rempli ET certified === true. La seule que la regle tient pour « fiable ».
     autre    : hours rempli, magasin non certifie. Copie d'OpenStreetMap ou
                saisie communautaire : la base ne dit pas laquelle.
     fichier  : pas de hours, mais une ligne dans data/horaires-osm-be.json.
     aucun    : ni l'un ni l'autre (au mieux, l'app devine d'apres l'enseigne).

   UN HORAIRE PRESENT N'EST PAS UN HORAIRE LU. « Sur rendez-vous » remplit le
   champ sans donner d'heure : ces cas sont comptes a part (illisibles), avec
   les VRAIES fonctions de l'app, extraites de son texte — une copie ici
   finirait par lire autrement que l'ecran.

   LA BELGIQUE N'EST PAS UN RECTANGLE. Le sien contient Lille, Maastricht,
   Aix-la-Chapelle et Luxembourg : on tranche avec le trace de la frontiere.

   UN MAGASIN, PAS UNE FICHE. Des lieux portent deux fiches (981 mesures le
   16/09/2026) que l'app additionne a la lecture : on passe par sa propre
   fonction (fusionnerDoublons), sinon le jumeau nu gonfle « fichier » et
   « aucun ». Ecart connu avec l'app : elle garde la fiche la plus confirmee
   ou possedee, et cet outil ne demande ni les confirmations ni le
   proprietaire. Il peut donc garder l'autre jumelle : d'autres horaires, et,
   si la fiche gardee par l'app n'a pas d'osmId, « fichier » au lieu
   d'« aucun », ou l'inverse. Rare (977 paires sur 981 avaient l'osmId le 16/09), non chiffre.
   Apres fusion, « certifie » peut aussi porter des horaires venus de la
   jumelle OpenStreetMap : c'est ce que l'app affiche, pas une preuve de saisie.

   TOUT OU RIEN. Une lecture coupee au milieu donnerait un pourcentage
   plausible et faux : dans ce cas, code 2, « RIEN mesure », aucun chiffre.

   COUT : une lecture Firestore par magasin de la bande de latitude (donc aussi
   des voisins etrangers), facturee a l'usage. A lancer a la main, pas en
   boucle. --max arrete avant de depasser (60 000 par defaut).

   node outils/mesurer-horaires.mjs                        (vraie base)
   node outils/mesurer-horaires.mjs --json
   node outils/mesurer-horaires.mjs --fichier magasins.json [--osm horaires.json] */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { RACINE } from "./racine.mjs";
import { texteApp } from "./source-app.mjs";

const args = process.argv.slice(2);
/* process.exitCode + throw, pas process.exit : rien ne doit sortir sur stdout
   apres un arret, et stderr doit avoir le temps de partir. */
class Arret extends Error {}
const arreter = (raison) => { throw new Arret(raison); };
/* Une option sans valeur s'arrete : « --fichier » tout court partirait sinon
   lire la vraie base, a l'insu de celui qui l'a tape. */
const option = (nom) => {
  const i = args.indexOf(nom);
  if (i === -1) return null;
  if (!args[i + 1] || args[i + 1].startsWith("--")) arreter(nom + " attend une valeur");
  return args[i + 1];
};

/* ── Les fonctions de l'app, telles qu'elle les execute ───────────────────── */
function fonctionsApp() {
  const src = texteApp();
  const prendre = (re, nom) => {
    const m = re.exec(src);
    if (!m) arreter(nom + " introuvable dans l'app : cet outil ne sait plus lire un horaire comme elle");
    return m[0];
  };
  /* Au bord gauche du fichier, une fonction finit a la premiere accolade
     fermante en colonne 0, ou sur sa propre ligne si elle est d'un trait. */
  const fonction = (nom) => prendre(new RegExp("^function " + nom + "\\(.*(?:\\}$|(?:\\n(?!\\}).*)*\\n\\})", "m"), nom);
  const variable = (nom) => prendre(new RegExp("^var " + nom + "\\s*=[^;]*;", "m"), nom);
  const corps = [variable("_DAYMAP"), variable("_OSM_REPARE"), variable("_NORM_SAISI"),
    ...["_formeOSM", "_reparerSeparateur", "normaliserHoraires", "parseOSMHours", "_horaireSaisi", "osmIdDe", "storeCertifie",
      "_cleLieu", "_richesseFiche", "_adressesDifferentes", "_absorber", "fusionnerDoublons"].map(fonction)].join("\n");
  return new Function(corps + `
    return { osmIdDe: osmIdDe, storeCertifie: storeCertifie, fusionnerDoublons: fusionnerDoublons,
      saisiLisible: function (s) { return !!(parseOSMHours(_horaireSaisi(s)) || parseOSMHours(s.hours)); },
      fichierLisible: function (t) { return !!parseOSMHours(_reparerSeparateur(t)); } };`)();
}

/* ── La frontiere ─────────────────────────────────────────────────────────── */
const ANNEAUX = JSON.parse(readFileSync(join(RACINE, "outils", "belgique-contour.json"), "utf8")).anneaux;
function enBelgique(lat, lng) {
  if (typeof lat !== "number" || typeof lng !== "number") return false;
  return ANNEAUX.some((a) => {
    let dedans = false;
    for (let i = 0, j = a.length - 1; i < a.length; j = i++) {
      const [xi, yi] = a[i], [xj, yj] = a[j];
      if ((yi > lat) !== (yj > lat) && lng < (xj - xi) * (lat - yi) / (yj - yi) + xi) dedans = !dedans;
    }
    return dedans;
  });
}

/* ── L'enseigne : la marque si elle est remplie, sinon le nom ─────────────────
   Mots entiers seulement (« Sparadrap » n'est pas un Spar), et Louis Delhaize
   AVANT Delhaize : ce sont deux enseignes sans rapport. Quand l'enseigne est
   aussi un mot courant, une regle plus stricte (3e case) s'applique au nom :
   « Action Sociale Match » n'est ni un Action ni un Match. */
const ENSEIGNES = [
  ["Louis Delhaize", /\blouis delhaize\b/], ["Delhaize", /\bdelhaize\b|\bshop ?(&|and|n) ?go\b/],
  ["Carrefour", /\bcarrefour\b/], ["Colruyt", /\bcolruyt\b/], ["Okay", /\bokay\b/], ["Bio-Planet", /\bbio[- ]?planet\b/],
  ["Aldi", /\baldi\b/], ["Lidl", /\blidl\b/], ["Spar", /\bspar\b/], ["Intermarche", /\bintermarche\b/],
  ["Albert Heijn", /\balbert heijn\b/], ["Jumbo", /\bjumbo\b/], ["Match", /\bmatch\b/, /^match$/], ["Cora", /\bcora\b/],
  ["Action", /\baction\b/, /^action$/], ["Kruidvat", /\bkruidvat\b/], ["Press Shop / Relay", /\bpress shop\b|\brelay\b/, /\bpress shop\b|^relay$/],
  ["Night & Day", /\bnight ?(&|and|n|en|et) ?day\b/], ["Total", /\btotal(energies)?\b/, /^total\b|\btotalenergies\b/], ["Q8", /\bq8\b/],
  ["Shell", /\bshell\b/], ["Esso", /\besso\b/], ["Texaco", /\btexaco\b/],
];
const plat = (t) => String(t || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
function enseigneDe(s) {
  const marque = plat(s.brand).trim(), nom = plat(s.name).trim();
  const e = ENSEIGNES.find(([, re]) => re.test(marque)) || ENSEIGNES.find(([, re, strict]) => (strict || re).test(nom));
  return e ? e[0] : "Independants et autres";
}

/* ── Lire la base : page par page, curseur (lat, __name__) comme l'app ────── */
const BASE = (process.env.MAGO_FIRESTORE || "https://firestore.googleapis.com")
  + "/v1/projects/magofeed-7f621/databases/(default)/documents:runQuery";
const CHAMPS = ["name", "brand", "lat", "lng", "hours", "certified", "type", "osm", "osmId"];
function valeur(v) {
  if (!v) return undefined;
  if (v.stringValue !== undefined) return v.stringValue;
  if (v.doubleValue !== undefined) return Number(v.doubleValue);
  if (v.integerValue !== undefined) return Number(v.integerValue);
  if (v.booleanValue !== undefined) return v.booleanValue;
  return undefined;
}
async function lireBase(max) {
  const lats = ANNEAUX.flat().map((c) => c[1]);
  const filtre = (op, x) => ({ fieldFilter: { field: { fieldPath: "lat" }, op, value: { doubleValue: x } } });
  const parPage = Number(process.env.MAGO_PAGE) || 1000;
  const out = [];
  let curseur = null;
  for (;;) {
    if (out.length + parPage > max) arreter("plafond de " + max + " lectures atteint avant la fin (--max pour l'elargir)");
    const sq = {
      from: [{ collectionId: "stores" }],
      where: { compositeFilter: { op: "AND", filters: [filtre("GREATER_THAN_OR_EQUAL", Math.min(...lats)), filtre("LESS_THAN_OR_EQUAL", Math.max(...lats))] } },
      orderBy: [{ field: { fieldPath: "lat" } }, { field: { fieldPath: "__name__" } }],
      select: { fields: CHAMPS.map((f) => ({ fieldPath: f })) }, limit: parPage,
    };
    if (curseur) sq.startAt = { values: curseur, before: false };
    let rep, rows;
    try {
      rep = await fetch(BASE, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ structuredQuery: sq }), signal: AbortSignal.timeout(60000) });
      rows = await rep.json();
    } catch (e) { arreter("base injoignable apres " + out.length + " magasins (" + (rep ? "HTTP " + rep.status : String((e.cause && e.cause.message) || e.message)) + ")"); }
    const err = Array.isArray(rows) ? rows.map((x) => x.error).find(Boolean) : (rows && rows.error) || { status: "forme inattendue" };
    if (!rep.ok || err) arreter("la base a repondu une erreur apres " + out.length + " magasins (" + (err ? err.status + " " + (err.message || "") : "HTTP " + rep.status) + ")");
    /* Une vraie fin porte un accuse (readTime). Un tableau vide n'en est pas une. */
    if (!rows.length || !rows.every((x) => x.document || x.readTime)) arreter("reponse vide ou inattendue apres " + out.length + " magasins");
    const docs = rows.filter((x) => x.document).map((x) => x.document);
    for (const d of docs) {
      const s = { id: d.name.split("/").pop() };
      for (const c of CHAMPS) s[c] = valeur((d.fields || {})[c]);
      out.push(s);
    }
    if (docs.length < parPage) return out;
    const der = docs[docs.length - 1];
    curseur = [der.fields.lat, { referenceValue: der.name }];
  }
}

/* ── Compter ──────────────────────────────────────────────────────────────── */
const POP = ["certifie", "autre", "fichier", "aucun"];
function mesurer(magasins, osm) {
  const F = fonctionsApp();
  const m = { total: 0, populations: { certifie: 0, autre: 0, fichier: 0, aucun: 0 }, illisibles: { certifie: 0, autre: 0, fichier: 0 }, certifiesSansHours: 0, enseignes: {} };
  const uniques = [...new Map(magasins.map((s) => [s.id, { ...s }])).values()];
  for (const s of F.fusionnerDoublons(uniques)) {
    if (!enBelgique(s.lat, s.lng)) continue;
    const saisi = typeof s.hours === "string" && s.hours.trim() !== "";
    const cle = F.osmIdDe(s), ligne = cle && Object.hasOwn(osm, cle) ? osm[cle] : "";
    const pop = saisi ? (F.storeCertifie(s) ? "certifie" : "autre") : ligne ? "fichier" : "aucun";
    m.total++;
    m.populations[pop]++;
    if (!saisi && F.storeCertifie(s)) m.certifiesSansHours++;
    if (saisi ? !F.saisiLisible(s) : ligne && !F.fichierLisible(ligne)) m.illisibles[pop]++;
    const nom = enseigneDe(s);
    const e = m.enseignes[nom] = m.enseignes[nom] || { total: 0, certifie: 0, autre: 0, fichier: 0, aucun: 0 };
    e.total++;
    e[pop]++;
  }
  return m;
}
const pc = (a, b) => (100 * a / b).toFixed(1).replace(".", ",") + " %";
function tableau(m, dateOsm) {
  const noms = { certifie: "Certifiés, horaires dans la base", autre: "Non certifiés, horaires dans la base (copie OSM ou communauté)", fichier: "Seulement dans le fichier OpenStreetMap", aucun: "Aucun horaire" };
  const l = ["Magasins belges : " + m.total + ". Mesuré le " + new Date().toISOString().slice(0, 10) + ", fichier OpenStreetMap du " + dateOsm + ".",
    "Fiches en double fusionnées comme dans l'app, à quelques cas près. Frontière approchée : à un kilomètre environ du trait, quelques magasins sont du mauvais côté ; l'enclave de Baerle-Duc n'est pas comptée.", "",
    "| Population | Magasins | Part | Dont texte sans heure lisible |", "|---|---|---|---|"];
  for (const p of POP) l.push("| " + [noms[p], m.populations[p], pc(m.populations[p], m.total), p === "aucun" ? "—" : m.illisibles[p]].join(" | ") + " |");
  l.push("", "Certifiés sans horaires dans la base : " + m.certifiesSansHours + " (comptés dans les deux dernières lignes).", "",
    "| Enseigne | Magasins | Certifiés | Base, non certifiés | Fichier seul | Aucun |", "|---|---|---|---|---|---|");
  for (const [nom, e] of Object.entries(m.enseignes).sort((a, b) => b[1].total - a[1].total))
    l.push("| " + [nom, e.total, ...POP.map((p) => e[p] + " (" + pc(e[p], e.total) + ")")].join(" | ") + " |");
  return l.join("\n");
}

try {
  const cheminOsm = option("--osm") || join(RACINE, "data", "horaires-osm-be.json");
  const osm = JSON.parse(readFileSync(cheminOsm, "utf8"));
  let dateOsm = "(date inconnue)";
  if (!option("--osm")) dateOsm = String(JSON.parse(readFileSync(cheminOsm.replace(/\.json$/, ".meta.json"), "utf8")).date).slice(0, 10);
  const source = option("--fichier");
  const max = Number(option("--max") || 60000);
  if (!(max > 0)) arreter("--max attend un nombre");
  const magasins = source ? JSON.parse(readFileSync(source, "utf8")) : await lireBase(max);
  const m = mesurer(magasins, osm);
  if (!m.total) arreter("aucun magasin belge dans ce qui a ete lu");
  console.log(args.includes("--json") ? JSON.stringify(m, null, 1) : tableau(m, dateOsm));
} catch (e) {
  console.error("ARRET : " + e.message + " — RIEN mesure, aucun chiffre a reprendre");
  if (!(e instanceof Arret)) console.error(e.stack);
  process.exitCode = 2;
}
