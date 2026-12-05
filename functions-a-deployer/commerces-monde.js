/**
 * Magofeed — LES COMMERCES DU MONDE ENTIER, quand OpenStreetMap n'en connait pas.
 *
 * LE PROBLEME
 * L'app decouvre les commerces d'une zone en interrogeant OpenStreetMap. A
 * Bruxelles, OSM connait 1 567 commerces au kilometre carre. A Filiates, en
 * Grece, il en connait UN — un salon funeraire — la ou Google Maps en montre
 * sept supermarches. Des regions entieres sont vides dans OSM : Balkans, Grece
 * rurale, Afrique, Amerique latine, Asie. Pour ces zones, l'app affichait
 * « aucun magasin », et c'etait faux.
 *
 * LA SOLUTION : OVERTURE MAPS
 * Une base ouverte de 74 millions de lieux, alimentee par Meta (les pages
 * Facebook et Instagram des commerces), Microsoft, Foursquare et les
 * localisateurs de magasins des grandes enseignes. Sa licence (CDLA Permissive
 * 2.0) autorise a STOCKER les donnees et a les afficher sur n'importe quelle
 * carte — contrairement a Google Places (affichage sur carte Google seulement,
 * stockage interdit) et a Foursquare (stockage interdit). Verifie sur
 * Filiates : Overture y connait 51 lieux, dont les deux superettes qu'on voit
 * sur Google. Reponse en sept secondes.
 *
 * COMMENT
 * Overture ne fournit pas d'API : ce sont des fichiers Parquet sur S3. Cette
 * fonction les interroge directement avec DuckDB, qui sait lire un fichier
 * distant en ne telechargeant que la partie qui couvre la zone demandee.
 * Aucun compte, aucune cle, aucun cout de lecture : le seau est public.
 *
 * CE QU'ELLE ECRIT — ET CE QU'ELLE N'ECRIT JAMAIS
 * Elle cree des magasins avec un rayon VIDE et source: "overture". Jamais de
 * drinksVerified, jamais de confirmation : personne n'a vu ce rayon. Un
 * commerce importe n'est qu'un endroit ou chercher ; ce sont les utilisateurs
 * qui diront ce qu'on y trouve. Elle refuse aussi tout ce qui vend de
 * l'alcool a titre principal (caves, magasins de biere, spiritueux) : ces
 * lieux n'entrent pas dans Magofeed.
 *
 * COUTS ET GARDE-FOUS
 * Chaque appel coute quelques secondes de calcul, pas de lecture facturee.
 * Une zone (case de 5 km) n'est interrogee qu'une fois par mois, quel que soit
 * le nombre d'utilisateurs qui l'ouvrent ; ensuite les magasins sont dans la
 * base et l'app les trouve normalement. Plafonds : 30 zones par jour et par
 * personne, 400 par jour pour toute l'app.
 *
 * DEPLOIEMENT
 *   1) copier ce fichier dans le dossier functions
 *   2) npm install @duckdb/node-api geofire-common     (dans functions)
 *   3) ajouter dans index.js :
 *        Object.assign(exports, require("./commerces-monde"));
 *   4) firebase deploy --only functions:chercherCommerces
 *   Le premier appel apres un deploiement est plus lent (DuckDB telecharge son
 *   extension de lecture distante dans /tmp) : c'est normal, une seule fois.
 */
const { onCall, HttpsError } = require("firebase-functions/v2/https");
const { initializeApp, getApps } = require("firebase-admin/app");
const { getFirestore, FieldValue } = require("firebase-admin/firestore");
const geofire = require("geofire-common");

if (!getApps().length) initializeApp();
const db = getFirestore();

const REGION = "europe-west1";
/* ══ LA RELEASE OVERTURE NE S'ECRIT PLUS EN DUR ═════════════════════
   Cette ligne disait :
     "s3://overturemaps-us-west-2/release/2026-08-19.0/theme=places/type=place/*"
   Overture publie une release par mois ET RETIRE LES ANCIENNES. Mesure du
   04/12/2026 sur le seau public, en listant release/ :
     release/2026-08-19.0/                      -> 0 objet   (celui d'ici)
     release/2026-10-21.0/                      -> existe
     release/2026-11-18.0/theme=places/type=place/ -> existe
   Le chemin epingle ne designait plus rien. read_parquet levait, le catch
   plus bas rendait « unavailable », et l'app affichait « La recherche des
   commerces a echoue » — PARTOUT DANS LE MONDE, pendant des semaines, sans
   que rien ne le signale. C'est la meme pourriture de version que le runtime
   Node du serveur en octobre : un nombre ecrit a la main dans un fichier, que
   personne ne confronte a la realite.

   Donc on ne l'ecrit plus a la main. La release est RESOLUE A L'EXECUTION en
   listant le seau, et le resultat est garde six heures par instance (c'est un
   appel HTTP de quelques kilo-octets, pas une lecture Parquet). Si la liste
   est illisible — reseau coupe, format change — on retombe sur la derniere
   release vue a la main, et on le DIT dans les journaux : un repli silencieux
   est exactement ce qui a fait durer la panne. */
const OVERTURE_SEAU = "overturemaps-us-west-2";
const OVERTURE_REGION_S3 = "us-west-2";
/* Repli : la plus recente vue le 04/12/2026. Elle finira par disparaitre elle
   aussi ; c'est pour ca qu'elle n'est qu'un repli, jamais le chemin normal. */
const OVERTURE_REPLI = "2026-11-18.0";
const OVERTURE_CACHE_MS = 6 * 3600 * 1000;

let _ovRelease = null, _ovQuand = 0;

/* Trie « 2026-11-18.0 » correctement, y compris si le suffixe passe a deux
   chiffres : la date en texte, puis le suffixe en nombre. */
function _ovPlusRecente(a, b) {
  const [da, na] = [a.slice(0, 10), Number(a.slice(11)) || 0];
  const [dbb, nb] = [b.slice(0, 10), Number(b.slice(11)) || 0];
  if (da !== dbb) return da < dbb ? -1 : 1;
  return na - nb;
}

async function releaseOverture() {
  if (_ovRelease && Date.now() - _ovQuand < OVERTURE_CACHE_MS) return _ovRelease;
  try {
    const url = "https://" + OVERTURE_SEAU + ".s3." + OVERTURE_REGION_S3 +
                ".amazonaws.com/?list-type=2&prefix=release/&delimiter=/";
    const rep = await fetch(url, { signal: AbortSignal.timeout(15000) });
    if (!rep.ok) throw new Error("HTTP " + rep.status);
    const xml = await rep.text();
    const vues = [];
    const re = /<Prefix>release\/(\d{4}-\d{2}-\d{2}\.\d+)\/<\/Prefix>/g;
    let m;
    while ((m = re.exec(xml)) !== null) vues.push(m[1]);
    if (!vues.length) throw new Error("aucune release dans la reponse du seau");
    vues.sort(_ovPlusRecente);
    const choisie = vues[vues.length - 1];
    if (choisie !== _ovRelease) console.log("overture-release:", choisie, "parmi", vues.length, "disponibles");
    _ovRelease = choisie;
  } catch (e) {
    /* On n'avale pas : si ce repli s'allume souvent, la resolution est cassee
       et c'est la prochaine panne mondiale qui s'annonce. */
    console.error("overture-release: liste illisible (" + (e && e.message) +
                  ") — repli sur " + OVERTURE_REPLI + ", qui peut avoir ete retiree.");
    _ovRelease = OVERTURE_REPLI;
  }
  _ovQuand = Date.now();
  return _ovRelease;
}

/* ══ LA COLONNE DES CATEGORIES NE S'ECRIT PLUS EN DUR NON PLUS ═══════════
   DEUXIEME PANNE MONDIALE EN UN MOIS, DE LA MEME FORME QUE LA PREMIERE, et la
   seconde n'a ete trouvee que parce que le correctif de la premiere portait en
   toutes lettres « NON VERIFIE : la lecture DuckDB n'a pas ete rejouee ici ».

   La requete nommait la colonne des categories en dur. Mesure du 05/12/2026,
   DESCRIBE sur la release reellement servie :
     18 colonnes : id, geometry, confidence, websites, emails, socials, phones,
     brand, addresses, names, sources, operating_status, basic_category,
     taxonomy, version, bbox, theme, type
     la colonne demandee : ABSENTE.
     « taxonomy » : STRUCT("primary" VARCHAR, hierarchy VARCHAR[], alternates VARCHAR[])
   Overture l'a renommee. La requete levait « Binder Error: Referenced table
   [...] not found! », le catch rendait « unavailable », et l'app affichait
   « La recherche des commerces a echoue » — le symptome EXACT de la release
   disparue. Reparer la release n'avait fait que deplacer la panne d'un cran,
   sans que rien ne le dise.

   Donc on ne suppose plus : on DEMANDE AU FICHIER quelle colonne il porte, une
   fois par instance. Si aucune des colonnes connues n'y est, on s'arrete en
   NOMMANT celles qu'on a vues, au lieu de laisser une erreur de SQL se
   deguiser en panne de reseau. */
const COLONNES_CATEGORIE = ["taxonomy", "categories"];
let _ovColCat = null;

async function colonneCategorie(con, chemin) {
  if (_ovColCat) return _ovColCat;
  let presentes = [];
  try {
    const d = await con.runAndReadAll(
      "DESCRIBE SELECT * FROM read_parquet('" + chemin + "', hive_partitioning=1) LIMIT 0");
    presentes = d.getRowObjects().map(function (r) {
      return String(r.column_name != null ? r.column_name : Object.values(r)[0]);
    });
  } catch (e) {
    console.error("overture-schema: DESCRIBE illisible (" + (e && e.message) + ")");
  }
  const trouvee = COLONNES_CATEGORIE.find(function (c) { return presentes.indexOf(c) !== -1; });
  if (!trouvee) {
    console.error("overture-schema: aucune colonne de categorie connue. Vues : " + presentes.join(", "));
    throw new HttpsError("unavailable",
      "Le fichier Overture a change de forme : aucune colonne de categorie connue ("
      + COLONNES_CATEGORIE.join(", ") + ").");
  }
  if (trouvee !== COLONNES_CATEGORIE[0]) {
    console.warn("overture-schema: colonne de categorie = " + trouvee
      + ", et non " + COLONNES_CATEGORIE[0] + " — le schema a bouge, mets la liste a jour.");
  }
  _ovColCat = trouvee;
  return trouvee;
}

function cheminOverture(release) {
  return "s3://" + OVERTURE_SEAU + "/release/" + release + "/theme=places/type=place/*";
}
const RAYON_KM = 2.5;
/* Second passage pour les zones presque vides : voir le commentaire en face
   des deux appels a lire(), plus bas. */
const RAYON_LARGE_KM = 12;
const SEUIL_ZONE_VIDE = 8;
/* VERSION DE L'IMPORT. A augmenter d'un a chaque fois qu'on elargit les
   categories ou qu'on change la facon de chercher. Une zone deja marquee
   « faite » avec une version plus ancienne est reinterrogee tout de suite, au
   lieu d'attendre la fin de son mois de cache. Sans ce numero, une
   amelioration du code ne changeait rien pendant trente jours pour toutes les
   villes deja visitees — y compris celles ou la recherche avait justement mal
   marche.
     1  version d'origine : 19 categories, rayon fixe de 2,5 km
     2  4 categories de plus (boulangerie, confiserie, alimentation, glacier)
        et un second passage a 12 km quand la zone est presque vide. Mesure sur
        Filiates : 4 commerces trouves en version 1, 49 en version 2. */
const VERSION_IMPORT = 2;
const JOURS_CACHE_ZONE = 30;
const PLAFOND_PERSO_JOUR = 30;
const PLAFOND_GLOBAL_JOUR = 400;
const MAX_LIEUX = 300;

/* Categories Overture retenues -> type affiche dans l'app. Relevees sur la
   Belgique et ses alentours, triees par frequence. Tout ce qui n'est pas ici
   est ignore ; l'alcool est EXCLU explicitement plus bas, par securite. */
const CATEGORIES = {
  grocery_store: "epicerie", supermarket: "supermarche", convenience_store: "superette",
  mini_market: "superette", kiosk: "kiosque", discount_store: "discount",
  department_store: "grand magasin", delicatessen: "epicerie fine",
  health_food_store: "bio", organic_grocery_store: "bio", ethical_grocery: "bio",
  korean_grocery_store: "epicerie asiatique", asian_grocery_store: "epicerie asiatique",
  international_grocery_store: "epicerie du monde", farmers_market: "marche",
  night_market: "marche", public_market: "marche", gas_station: "station-service",
  truck_gas_station: "station-service",
  /* Ajoutees apres avoir compte les categories REELLES du fichier Overture sur
     quatre zones de trois continents (Bruxelles, Athenes, Casablanca, Tokyo) :
     ce ne sont pas des noms devines, ils existent et sont frequents. Toutes
     vendent une bouteille a emporter quelque part dans le monde — en Grece
     rurale, la boulangerie et le magasin de bonbons sont souvent les deux
     seuls commerces du village. Volontairement PAS retenues : cafe,
     coffee_shop, bar, restaurant (on y consomme sur place, on n'y achete pas
     sa canette), shopping et shopping_center (un centre commercial n'est pas
     un magasin), wholesale_store (grossiste, ferme au public). */
  bakery: "boulangerie", candy_store: "confiserie", food: "alimentation",
  ice_cream_shop: "glacier"
};
const ALCOOL = /liquor|wine|beer|spirit|winery|brewery|distill|cave|vinot|bar$/i;
const NON_COMMERCE = /ferment|brew|brasserie|distiller|roaster|torref|winery|vineyard|cannery|wholesale|grossist|warehouse|entrepot|\busine\b|factory|manufacture|atelier|workshop|production|logistic/i;

async function quotaJour(uid) {
  const jour = new Date().toISOString().slice(0, 10);
  const persoRef = db.collection("aiQuota").doc(uid);
  const globalRef = db.collection("_meta").doc("overtureQuota");
  return db.runTransaction(async (t) => {
    const [p, g] = await Promise.all([t.get(persoRef), t.get(globalRef)]);
    const dp = p.exists ? p.data() : {};
    const dg = g.exists ? g.data() : {};
    const nPerso = dp.ovJour === jour ? (dp.ovCount || 0) : 0;
    if (nPerso >= PLAFOND_PERSO_JOUR) return { blocked: true, raison: "quota" };
    const nGlobal = dg.jour === jour ? (dg.zones || 0) : 0;
    if (nGlobal >= PLAFOND_GLOBAL_JOUR) return { blocked: true, raison: "quota-global" };
    t.set(persoRef, { ovJour: jour, ovCount: nPerso + 1 }, { merge: true });
    t.set(globalRef, { jour: jour, zones: nGlobal + 1 }, { merge: true });
    return { blocked: false };
  });
}

/* DuckDB est charge une fois par instance et reutilise : l'extension httpfs
   se telecharge dans /tmp au premier appel (le seul dossier inscriptible d'une
   Cloud Function), et les appels suivants la retrouvent. */
let _duck = null;
async function duck() {
  if (_duck) return _duck;
  const { DuckDBInstance } = require("@duckdb/node-api");
  const inst = await DuckDBInstance.create(":memory:");
  const con = await inst.connect();
  await con.run("SET home_directory='/tmp'; SET extension_directory='/tmp/duckdb_ext';");
  await con.run("INSTALL httpfs; LOAD httpfs;");
  /* Le seau Overture est public : on lit sans identifiants. Les deux SET vides
     sont volontaires — sans eux, DuckDB peut ramasser une variable
     d'environnement AWS de l'hote et se faire refuser. */
  await con.run("SET s3_region='us-west-2'; SET s3_access_key_id=''; SET s3_secret_access_key='';");
  _duck = con;
  return con;
}

function normTxt(t) {
  return String(t == null ? "" : t).toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
}
function distanceM(aLat, aLng, bLat, bLng) {
  const dLa = (aLat - bLat) * 111000, dLo = (aLng - bLng) * 111000 * Math.cos(aLat * Math.PI / 180);
  return Math.sqrt(dLa * dLa + dLo * dLo);
}

exports.chercherCommerces = onCall(
  /* 300 s et non 120 : depuis la version 2, une zone presque vide est relue
     une seconde fois sur un rayon plus large, ce qui double le temps de
     lecture du fichier Overture. Un depassement de delai laisserait la zone
     marquee « en-cours » et perdrait le travail. */
  { region: REGION, memory: "1GiB", timeoutSeconds: 300, maxInstances: 5 },
  async (req) => {
    const uid = req.auth && req.auth.uid;
    if (!uid) throw new HttpsError("unauthenticated", "Connexion requise.");

    const lat = Number(req.data && req.data.lat), lng = Number(req.data && req.data.lng);
    if (!(Number.isFinite(lat) && Number.isFinite(lng) && lat >= -85 && lat <= 85 && lng >= -180 && lng <= 180)) {
      throw new HttpsError("invalid-argument", "Position invalide.");
    }

    /* Une case de ~5 km. Interrogee une fois par mois, pour tout le monde :
       une fois les magasins ecrits dans la base, l'app les charge par la voie
       normale, il n'y a plus de raison de retourner chez Overture. */
    const cell = "z_" + Math.round(lat * 20) + "_" + Math.round(lng * 20);
    const zoneRef = db.collection("zonesOverture").doc(cell);
    const zone = await zoneRef.get();
    if (zone.exists) {
      const zd = zone.data() || {};
      const q = zd.quand;
      const ms = q && q.toMillis ? q.toMillis() : 0;
      const age = Date.now() - ms;
      /* Une marque « en-cours » de plus de trois minutes est un cadavre : la
         fonction a depasse son delai avant d'ecrire « faite » ou de retirer la
         marque. Sans ce test, la zone resterait consideree comme traitee
         pendant trente jours alors que rien n'a ete ecrit. */
      const cadavre = zd.etat === "en-cours" && age > 3 * 60000;
      /* Zone traitee par une version plus ancienne du code : on la refait,
         meme si son mois n'est pas ecoule. C'est ce qui fait qu'une
         amelioration profite tout de suite aux endroits deja visites. */
      const perimee = (Number(zd.version) || 1) < VERSION_IMPORT;
      if (!cadavre && !perimee && age < JOURS_CACHE_ZONE * 86400000) {
        return { ok: true, deja: true, ajoutes: 0, trouves: zd.trouves || 0 };
      }
    }

    const quota = await quotaJour(uid);
    if (quota.blocked) return { ok: false, reason: quota.raison };

    /* La case est marquee AVANT la requete, avec un etat « en cours », pour
       que deux personnes ouvrant la meme ville en meme temps ne lancent pas
       deux lectures d'Overture. Si la requete echoue, la marque est retiree :
       l'echec ne condamne pas la zone (c'est exactement l'erreur que faisait
       l'app cote client avec OpenStreetMap). */
    await zoneRef.set({ quand: FieldValue.serverTimestamp(), etat: "en-cours", par: uid }, { merge: true });

    const cats = Object.keys(CATEGORIES).map((c) => "'" + c + "'").join(",");

    async function lire(rayonKm) {
      const dLat = rayonKm / 111, dLng = rayonKm / (111 * Math.cos(lat * Math.PI / 180));
      const xmin = lng - dLng, xmax = lng + dLng, ymin = lat - dLat, ymax = lat + dLat;
      const con = await duck();
      const OVERTURE = cheminOverture(await releaseOverture());
      const COL = await colonneCategorie(con, OVERTURE);
      const r = await con.runAndReadAll(`
        SELECT id, names.primary AS nom, ${COL}.primary AS cat, confidence,
               bbox.ymin AS lat, bbox.xmin AS lon
        FROM read_parquet('${OVERTURE}', hive_partitioning=1)
        WHERE bbox.xmin >= ${xmin} AND bbox.xmax <= ${xmax}
          AND bbox.ymin >= ${ymin} AND bbox.ymax <= ${ymax}
          AND ${COL}.primary IN (${cats})
          AND confidence >= 0.5
        ORDER BY confidence DESC
        LIMIT ${MAX_LIEUX}
      `);
      return r.getRowObjects();
    }

    /* DEUX PASSAGES, et le second ne sert qu'aux endroits vides. Un rayon de
       2,5 km convient a une ville ; dans un village, il ne contient parfois
       que trois commerces alors que le bourg voisin est a 6 km. Mesure sur
       Filiates : le fichier Overture n'y connait que quatre commerces dans
       2,5 km. Plutot que de rendre une carte presque vide, on relit une fois
       a 12 km. Dans une ville le premier passage depasse toujours le seuil,
       donc ce second passage ne s'y declenche jamais et ne coute rien. */
    let lieux, rayonUtilise = RAYON_KM;
    try {
      lieux = await lire(RAYON_KM);
      if (lieux.length < SEUIL_ZONE_VIDE) {
        const large = await lire(RAYON_LARGE_KM);
        if (large.length > lieux.length) { lieux = large; rayonUtilise = RAYON_LARGE_KM; }
      }
    } catch (e) {
      await zoneRef.delete().catch(() => {});
      console.error("overture:", e && e.message);
      throw new HttpsError("unavailable", "La source de commerces ne repond pas. Reessaie dans un moment.");
    }

    /* Filtres : un nom, pas d'alcool, pas de producteur ou d'entrepot. */
    const candidats = lieux.map((l) => ({
      id: "ov" + String(l.id).replace(/[^A-Za-z0-9]/g, "").slice(0, 40),
      name: String(l.nom || "").trim().slice(0, 60),
      cat: String(l.cat || ""),
      lat: Number(l.lat), lng: Number(l.lon),
      confidence: Number(l.confidence) || 0
    })).filter((c) => c.name && Number.isFinite(c.lat) && Number.isFinite(c.lng)
      && !ALCOOL.test(c.cat) && !ALCOOL.test(c.name) && !NON_COMMERCE.test(c.name));

    /* Dedoublonnage contre ce qui existe deja dans la zone (import OSM, ajouts
       communautaires) : meme nom a moins de 60 m, ou meme identifiant. */
    const bounds = geofire.geohashQueryBounds([lat, lng], (rayonUtilise + 0.5) * 1000);
    const existants = [];
    for (const b of bounds) {
      const snap = await db.collection("stores").orderBy("geohash").startAt(b[0]).endAt(b[1]).limit(2000).get();
      snap.forEach((d) => { const x = d.data() || {}; existants.push({ id: d.id, name: x.name || "", lat: x.lat, lng: x.lng }); });
    }
    const neufs = candidats.filter((c) => !existants.some((s) => {
      if (s.id === c.id) return true;
      if (typeof s.lat !== "number") return false;
      const proche = distanceM(s.lat, s.lng, c.lat, c.lng) < 60;
      if (!proche) return false;
      /* Espaces et ponctuation retires avant comparaison : « Sweet Shop » et
         « SweetShop » sont le meme commerce — vu en production a Lille, un
         releve manuel et un import a 14 m que ce filtre laissait passer. */
      const a = normTxt(s.name).replace(/[^a-z0-9]/g, ""), b = normTxt(c.name).replace(/[^a-z0-9]/g, "");
      /* ══ DEUX CHAINES VIDES NE SONT PAS LE MEME MAGASIN ══════════════════
         Le nettoyage ci-dessus ne garde que [a-z0-9]. Un nom ecrit en
         cyrillique, en japonais, en arabe ou en thai n'a aucun de ces
         caracteres : il devient la chaine VIDE. La ligne suivante comparait
         alors "" a "" et concluait « meme magasin » — donc tout commerce au
         nom non latin situe a moins de 60 m d'un autre deja en base etait
         jete, en silence.
         C'est un defaut qui ne touche QUE les pays qui n'ecrivent pas en
         alphabet latin : mesure sur les 300 lieux reellement traites, part
         des commerces ayant un voisin a moins de 60 m dont le nom n'a aucune
         lettre latine — Moscou 23,3 %, Osaka 16,4 %, Le Caire 14,2 %,
         Bangkok 11,4 % ; Bruxelles, Sao Paulo, Lagos, Lima, Mexico : 0,0 %.
         Sans nom comparable, on ne conclut pas : on garde. Un doublon visible
         se corrige ; un magasin jamais ecrit ne se retrouve pas. */
      if (!a || !b) return false;
      return a === b || (a.length > 3 && b.includes(a)) || (b.length > 3 && a.includes(b));
    }));

    /* Ecriture par lots. Rayon VIDE, aucune verification : un endroit ou
       chercher, rien de plus. */
    let batch = db.batch(), n = 0, ecrits = 0;
    for (const c of neufs) {
      batch.set(db.collection("stores").doc(c.id), {
        name: c.name,
        emoji: "",
        lat: c.lat, lng: c.lng,
        geohash: geofire.geohashForLocation([c.lat, c.lng]),
        type: CATEGORIES[c.cat] || "commerce",
        source: "overture",
        sourceLicence: "CDLA-Permissive-2.0",
        sourceConfiance: Math.round(c.confidence * 100) / 100,
        drinks: [], confirmations: {},
        createdAt: FieldValue.serverTimestamp()
      }, { merge: true });
      ecrits++;
      if (++n >= 450) { await batch.commit(); batch = db.batch(); n = 0; }
    }
    if (n) await batch.commit();

    await zoneRef.set({
      quand: FieldValue.serverTimestamp(), etat: "faite", version: VERSION_IMPORT,
      rayonKm: rayonUtilise,
      trouves: candidats.length, ajoutes: ecrits, par: uid
    }, { merge: true });

    console.log("overture", cell, "rayon", rayonUtilise + "km", "trouves", candidats.length, "ajoutes", ecrits);
    return { ok: true, deja: false, trouves: candidats.length, ajoutes: ecrits, rayonKm: rayonUtilise };
  }
);
