/* © 2026 Magofeed — Tous droits réservés / All rights reserved.
   Titulaire des droits (mention légale) : Ilias Benabdellah. */

/* ============================================================================
   ESSAI DANS UN VRAI NAVIGATEUR
   ----------------------------------------------------------------------------
   POURQUOI. Les autres outils lisent la source ou la table. Ils ne peuvent pas
   dire si un bouton s'ouvre, si une carte s'affiche, si changer de langue
   change vraiment l'ecran. Un assemblage de chaines peut etre juste a la
   lecture et casser au rendu — c'est arrive : un tr() appele au moment du
   rendu figeait la langue, et l'ecran gardait le francais apres le changement.
   Ici on ouvre l'application, on clique, et on regarde ce qui est ecrit.

   AUCUN RESEAU — ET DEPUIS LE 29/11 SEULEMENT, C'EST VRAI. Cette ligne
   promettait « on ne touche ni Firebase ni OpenFoodFacts » alors que seul
   OpenFoodFacts etait coupe : la page chargeait le SDK depuis gstatic, creait
   un compte anonyme dans la base de PRODUCTION et y ecrivait presence/{uid} a
   chaque passage. La promesse tient maintenant a une route universelle (plus
   bas, avec la mesure qui l'a imposee), et DEUX controles la verifient a
   chaque passage au lieu de la croire. Les fonctions d'envoi restent
   remplacees par des doublures qui retiennent ce qu'on leur donne : on teste
   notre code, pas la connexion.

   Lancer :  node outils/essai-navigateur.mjs
   ============================================================================ */

import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join } from "node:path";

/* UN ESSAI QUI NE PEUT PAS MESURER SORT EN CODE 2, PAS EN CODE 0.
   Code 2 veut dire « je n'ai pas pu mesurer », et se distingue du code 1
   (« j'ai mesure et c'est faux »). Une etape de workflow echoue sur l'un comme
   sur l'autre : plus de faux vert possible. Ce code 2 est rendu plus bas, la
   ou le navigateur s'ouvre vraiment.

   IL Y AVAIT ICI UN IMPORT MORT, ET IL POUVAIT TUER L'ESSAI. Mesure du
   29/11 : ces lignes importaient « playwright » par son nom nu pour remplir
   une constante « chromium » que PLUS PERSONNE ne lisait depuis que cet essai
   passe par ouvrirNavigateur(). Lance depuis un arbre de travail sans
   node_modules, le nom nu ne se resolvait pas et l'essai sortait en code 2 —
   alors que navigateur.mjs, lui, trouve Playwright dans /opt. Un garde qui
   arrete l'essai pour une raison qui n'en est pas une. Un seul endroit
   choisit le navigateur. */

/* LE NAVIGATEUR PASSE PAR outils/navigateur.mjs, pas par un chemin en dur.
   Cet essai a ete branche dans pages.yml le 29/11 et a echoue au premier
   passage en CI : « /opt/pw-browsers/chromium » et
   « /opt/node22/lib/node_modules/playwright » n'existent que dans le conteneur
   de developpement. navigateur.mjs cherche le VRAI Chromium la ou il est, et
   ecarte le « headless shell », qui n'implemente pas l'API des permissions.
   La constante NAVIGATEUR qui vivait ici a ete retiree : deux endroits qui
   choisissent le navigateur, c'est un de trop. */
/* LES CHEMINS PARTENT DE LA RACINE, PAS DU REPERTOIRE COURANT. Mesure du
   29/11 : lance depuis un autre dossier, cet essai mourait en « ENOENT: no
   such file or directory ». Il marchait en CI par accident — GitHub Actions
   demarre dans GITHUB_WORKSPACE, qui est la racine du depot — et il casserait
   le jour ou une etape pose un « working-directory ». C'est la meme fragilite
   que les chemins de machine ecrits en dur, et outils/racine.mjs existe
   precisement pour elle. outils/controle-deploiement.mjs refuse maintenant
   « process.cwd() » dans un outil lance par un workflow. */
import { RACINE } from "./racine.mjs";
import { ouvrirNavigateur } from "./navigateur.mjs";
/* Le texte de l'app vient du RECONSTITUEUR (outils/source-app.mjs), pas de
   index.html en direct. Le bloc <script> de index.html est coupe en tranches
   app/*.js, et le reconstitueur les remet a la place exacte de leur balise.
   SANS LUI, CET OUTIL DEVIENT AVEUGLE AU CODE SORTI, et c'est MESURE : le
   05/12/2026, la premiere tranche a fait tomber essai-navigateur de 91/91 a
   90/91, sur un controle dont le motif venait de passer dans la tranche.
   Ma premiere regle « ne lis pas index.html en direct » ne cherchait que
   readFileSync et laissait passer cette forme-ci. */
import { texteApp } from "./source-app.mjs";
const TYPES = { ".html":"text/html", ".js":"text/javascript", ".css":"text/css", ".json":"application/json",
  ".png":"image/png", ".svg":"image/svg+xml", ".webmanifest":"application/manifest+json", ".ico":"image/x-icon" };

/* LU SUR LA SOURCE, PAS DANS LE NAVIGATEUR.
   La liste des champs demandes a Firestore vit dans le script de module, qui
   ne s'execute pas sans reseau (il importe le SDK depuis un CDN). On la lit
   donc dans le fichier. C'est le coeur du correctif anti-plantage : si
   « drinks » revenait dans cette projection, la carte de Paris repasserait de
   2,8 Mo a 65,7 Mo et le telephone tuerait l'onglet. */
const statiques = [];
{
  const src = texteApp(RACINE);
  const m = src.match(/var MAGO_CHAMPS_LEGER = ([^;]+);/);
  const champs = m ? m[1] : "";
  statiques.push(["la projection allegee est declaree", !!m]);
  statiques.push(["elle ne demande pas les assortiments",
    !!m && !/"drinks"/.test(champs) && !/"drinksVerified"/.test(champs)]);
  statiques.push(["elle demande les confirmations", /"confirmations"/.test(champs)]);
  statiques.push(["la carte ne passe plus par le drapeau geohash jamais leve",
    !/pinsSeuls && MAGO_GEOHASH_READY/.test(src)]);
  statiques.push(["un magasin allege est complete avant d'annoncer son rayon",
    /window\.magasinCompleter/.test(src) && /window\.fbMagasinComplet/.test(src)]);
  /* Le journal du scanner est ecrit AVANT de savoir ce qu'est le produit :
     sinon un code inconnu qu'on ne nomme pas ne laisse aucune trace. */
  statiques.push(["un code inconnu est journalise des le scan",
    /recordScan\(code,"Produit "\+code,"","","inconnu"\)/.test(src)]);
  statiques.push(["le raccourci catalogue est sous le resultat, pas sous le bouton",
    /res\.appendChild\(lnk\)/.test(src) && !/btn\.parentNode\.insertBefore\(lnk,/.test(src)]);
  /* On vise l'APPEL dans addDiscovery, pas la definition : « function
     sauverDecouvertes(){ } » contient deja « sauverDecouvertes() », donc un
     motif nu passait meme quand plus personne n'appelait la fonction. */
  statiques.push(["une trouvaille personnelle est rangee a chaque ajout",
    /bumpStreak\(\);\s*sauverDecouvertes\(\);/.test(src)
    && /idbGet\("discoveries:mine"/.test(src)
    && /idbSet\("discoveries:mine"/.test(src)]);
  statiques.push(["la synchronisation serveur ne remplace plus les trouvailles",
    /DISCOVERIES=fusionnerDecouvertes\(e\.detail\)/.test(src)]);
  /* LA CHASSE DOIT ALLER JUSQU'A LA VALIDATION, ET ETRE VUE DE TOUS.
     Ces quatre-la se lisent sur la source : la premiere touche une fonction du
     module Firebase (absente sans reseau), les trois autres tiennent a l'ordre
     exact des lignes, qu'un rendu ne montrerait pas. */
  statiques.push(["la chasse ne s'arrete PAS au simple signalement",
    !/w\.triggeredAt=Date\.now\(\);[\s\S]{0,600}?fbLeaveHunt/.test(src)]);
  statiques.push(["elle s'arrete quand la personne valide (verdict ok)",
    /w\.verdict="ok";[\s\S]{0,500}?window\.fbLeaveHunt\)window\.fbLeaveHunt\(did\)/.test(src)]);
  statiques.push(["une reponse « non » ne retire pas la chasse",
    !/w\.verdict="ko";[\s\S]{0,300}?fbLeaveHunt/.test(src)]);
  statiques.push(["la liste des chasses n'est plus bornee par la zone personnelle",
    /fbLoadNearbyHunts\(userLat,userLng,20000\)/.test(src)
    && !/fbLoadNearbyHunts\(userLat,userLng,_hrClamp/.test(src)]);
  statiques.push(["le dedoublonnage a l'import regarde le champ osmId",
    /String\(existant\.osmId\|\|""\)===numero/.test(src)]);
}

const srv = createServer(async (q, r) => {
  try {
    const u = decodeURIComponent(q.url.split("?")[0]);
    const f = join(RACINE, u === "/" ? "/index.html" : u);
    const b = await readFile(f);
    r.writeHead(200, { "content-type": TYPES[extname(f)] || "application/octet-stream" });
    r.end(b);
  } catch { r.writeHead(404); r.end("non"); }
});
await new Promise((ok) => srv.listen(8099, ok));

let nav;
try { nav = await ouvrirNavigateur({}); }
catch (e) { console.error("ARRET : aucun navigateur utilisable (" + String(e.message).slice(0, 90) + ") — cet essai n'a RIEN mesure"); srv.close(); process.exit(2); }

const page = await nav.newPage();
/* ══ AUCUN RESEAU, POUR DE VRAI ═══════════════════════════════════════════
   CE QUE LA MESURE DU 29/11 A MONTRE. L'en-tete de ce fichier promet « AUCUN
   RESEAU : on ne touche ni Firebase ni OpenFoodFacts ». Seul OpenFoodFacts
   etait coupe. Sonde au compteur de requetes, sur la machine de
   developpement comme sur le runner :

       https://www.gstatic.com/firebasejs          le SDK se chargeait
       POST identitytoolkit.../accounts:signUp     un compte anonyme etait CREE
       POST .../Firestore/Write/channel            presence/{uid} etait ECRIT
       43 GET + 29 POST .../Firestore/Listen       la base de PRODUCTION etait lue

   Chaque passage de cet essai creait donc un compte anonyme et ecrivait un
   document dans la vraie base. Onze passages de pages.yml le 29/11, et trois
   essais de ce genre par passage.

   ET C'EST CE QUI A RENDU L'ESSAI ROUGE EN CI. Apres la connexion anonyme,
   l'app demarre l'ecouteur des conversations, qui emet « fbConversations »
   avec zero ligne ; la main de l'app pose alors MSG.rows = []. Si cela tombe
   entre la section 1 et la section 3, partagerMagasin ne voit plus d'ami et
   part sur partagerMagasinLien — qui n'ouvre AUCUNE feuille. Le controle
   « la feuille se traduit » rendait ECHEC en accusant la traduction, qui est
   innocente. Reproduit a l'identique dans un arbre de travail en forcant
   l'evenement a la main : 87/88, « titre en anglais : "" », les memes mots.
   La seule difference entre les deux machines etait le moment ou la reponse
   de Firestore arrivait.

   Mesure apres coupure : fbUser = undefined, le SDK ne se charge plus, aucun
   compte cree, et les 88 controles restent verts. La coupure ne coute aucune
   mesure. C'est deja ce que fait outils/essai-alerte-admin.mjs. */
let refusees = 0;
await page.route("**/*", (r) => {
  if (r.request().url().startsWith("http://localhost:8099/")) return r.continue();
  refusees++; return r.abort();
});
await page.goto("http://localhost:8099/index.html", { waitUntil: "load" });
await page.waitForTimeout(2500);

const r = await page.evaluate(async () => {
  const etapes = [];
  /* LE TROISIEME ARGUMENT ETAIT JETE. Trois appels de ce fichier calculaient
     deja un diagnostic — « premiere divergence a l'index 1842 », le nombre de
     caracteres compares — et le passaient a dit(), qui ne le gardait pas et a
     une impression qui ne l'affichait pas. Un rouge qui cache l'information
     que l'essai venait de calculer. On le garde et on l'affiche. */
  const dit = (nom, ok, info) => etapes.push([nom, !!ok, info || ""]);
  const pause = (ms) => new Promise((ok) => setTimeout(ok, ms));
  const out = { etapes };
  /* Le SDK Firebase vit dans un script de module qui s'arrete a son premier
     import si le CDN est coupe. fbMesConversations n'existe donc que si ce
     module a tourne — c'est le temoin le plus simple d'un essai qui a touche
     la production. */
  out.sdk = typeof window.fbMesConversations === "function";

  /* ── 1. Envoyer un magasin a quelqu'un, depuis la carte ────────────── */
  window._fbUser = { uid: "moi" };
  MSG.rows = [{ cid: "ami_moi", members: ["moi", "ami"], state: "open", unread: {}, lastAt: Date.now() }];
  MSG.users["ami"] = { pseudo: "Zdoudex" };
  MSG.blocs = [];
  let envoye = null;
  window.fbOuvrirConversation = async () => ({ ok: true, cid: "ami_moi", conv: { cid: "ami_moi", state: "open" } });
  window.fbEnvoyerMessage = async (cid, msg) => { envoye = { cid, msg }; return { ok: true }; };
  window.fbConvId = (a, b) => [a, b].sort().join("_");

  const magasin = { id: "s1", fbId: "s1", name: "WHSmith", brand: "WHSmith", lat: 50.9010, lng: 4.4844, drinks: [] };
  partagerMagasin(magasin);
  const ov = document.getElementById("share-store");
  dit("la feuille d'envoi s'ouvre", ov);
  if (ov) {
    const opts = [...ov.querySelectorAll(".msg-opt")];
    dit("l'ami est propose", opts.some((o) => o.textContent.indexOf("Zdoudex") !== -1));
    dit("le partage par lien reste propose", opts.some((o) => o.getAttribute("data-k") === "lien"));
    const ligne = opts.find((o) => o.getAttribute("data-uid") === "ami");
    if (ligne) ligne.click();
    await pause(400);
  }
  dit("un message est parti", envoye);
  if (envoye) {
    dit("le magasin y est", envoye.msg.storeId === "s1" && envoye.msg.storeName === "WHSmith");
    dit("aucune boisson inventee", !("drinkName" in envoye.msg) && !("drinkId" in envoye.msg));
    dit("les coordonnees suivent", envoye.msg.lat === 50.9010 && envoye.msg.lng === 4.4844);
  }

  /* ── 2. La carte, telle que la voit celui qui recoit ────────────────── */
  window.userLat = 50.85; window.userLng = 4.35;
  const html = msgBulleHTML({ type: "spot", storeId: "s1", storeName: "WHSmith", lat: 50.9010, lng: 4.4844, by: "ami" }, false, Date.now(), "Zdoudex");
  out.carte = html.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();
  dit("la carte nomme le magasin", html.indexOf("WHSmith") !== -1);
  dit("bouton pour y aller", html.indexOf('data-act="go"') !== -1);
  dit("bouton d'itineraire", html.indexOf('data-act="nav"') !== -1);
  dit("pas de bouton Fiche, il n'y a pas de boisson", html.indexOf('data-act="fiche"') === -1);

  /* ── 3. La feuille suit la langue ───────────────────────────────────── */
  const titreEn = (() => {
    setLang("en");
    /* ON REPLANTE L'ETAT JUSTE AVANT DE MESURER. L'ami pose en section 1
       disparaissait ici en CI : la main de l'app remettait MSG.rows a [] des
       que Firestore repondait. Le reseau est coupe desormais, donc plus
       personne ne peut le faire — mais replanter ne coute rien et tient la
       mesure si autre chose touche un jour a cet etat. Tout ce bloc est
       synchrone : ni minuteur ni reponse reseau ne peut s'intercaler entre la
       plantation et la lecture. */
    window._fbUser = { uid: "moi" };
    MSG.rows = [{ cid: "ami_moi", members: ["moi", "ami"], state: "open", unread: {}, lastAt: Date.now() }];
    MSG.users["ami"] = { pseudo: "Zdoudex" };
    MSG.blocs = [];
    const v = document.getElementById("share-store"); if (v) v.remove();
    partagerMagasin(magasin);
    const o = document.getElementById("share-store");
    out.feuilleRouverte = !!o;
    const t = o ? (o.querySelector(".claim-title") || {}).textContent : "";
    if (o) o.remove();
    return typeof t === "string" ? t : "";
  })();
  out.titreEn = titreEn;
  /* LE CONTROLE NE DOIT PAS ACCUSER L'INNOCENT. Sans cette ligne, « la feuille
     se traduit » rougissait alors que la feuille ne s'etait pas ouverte du
     tout : le rouge nommait la traduction au lieu de nommer la cause. */
  dit("la feuille se rouvre apres le changement de langue", out.feuilleRouverte,
      out.feuilleRouverte ? "" : "partagerMagasin n'a ouvert aucune feuille — amis vus : "
        + (typeof msgAmisPourPartage === "function" ? msgAmisPourPartage().length : "?"));
  dit("la feuille se traduit", titreEn === "Send this shop",
      out.feuilleRouverte ? "" : "NON MESURE : sans feuille, ce rouge ne dit rien de la traduction");

  /* ── 4. Revenir d'une fiche magasin ne doit pas perdre la boisson ───── */
  window.exploreFilter = { drinkId: 200, name: "Mountain Dew Original" };
  window._exploreFromDrink = true;
  window.storeDetailReturn = "__explore__";
  if (typeof exploreFilter !== "undefined") { try { eval("exploreFilter = window.exploreFilter"); } catch (e) {} }
  const faux = { getBounds: () => ({ getNorthEast: () => ({lat:48.9,lng:2.4}), getSouthWest: () => ({lat:48.8,lng:2.3}) }),
                 invalidateSize: () => {} };
  const vraiMap = window.exploreMap;
  try { eval("exploreMap = faux"); } catch (e) { window.exploreMap = faux; }
  /* L'hote de la carte n'existe qu'une fois la carte ouverte. On le pose ici
     pour emprunter le chemin QUI ETAIT CASSE — celui qui reaffiche la carte
     deja construite. Sans lui, le test passait par la reouverture complete,
     qui elle n'a jamais perdu le filtre : on aurait teste le mauvais chemin. */
  let hote = document.getElementById("explore-map-host"), posePourLeTest = false;
  if (!hote) { hote = document.createElement("div"); hote.id = "explore-map-host"; document.body.appendChild(hote); posePourLeTest = true; }
  closeStoreDetail();
  await pause(120);
  const apres = (typeof exploreFilter !== "undefined") ? exploreFilter : window.exploreFilter;
  dit("le filtre boisson survit au retour", !!apres && apres.drinkId === 200);
  if (posePourLeTest) hote.remove();
  dit("le nom de la boisson survit aussi", apres && apres.name === "Mountain Dew Original");
  try { eval("exploreMap = vraiMap"); } catch (e) { window.exploreMap = vraiMap; }
  try { eval("exploreFilter = null"); } catch (e) {}

  /* ── 5. « En stock » veut dire confirme, dans la liste comme sur la carte ── */
  const rattache = { drinks: [200], confirmations: {} };
  const confirme = { drinks: [200], confirmations: { 200: 2 } };
  const absent = { drinks: [], confirmations: { 200: 5 } };
  const negatif = { drinks: [200], confirmations: { 200: -1 } };
  dit("rattache seul n'est PAS en stock", magasinConfirmePour(rattache, 200) === false);
  dit("confirme EST en stock", magasinConfirmePour(confirme, 200) === true);
  dit("pas la boisson, pas de stock", magasinConfirmePour(absent, 200) === false);
  dit("signale absent, pas de stock", magasinConfirmePour(negatif, 200) === false);

  /* ── 6. Les fleches de bord pointent vers ce qu'on verra en arrivant ── */
  {
    const mapEl = document.createElement("div"); mapEl.id = "explore-map"; document.body.appendChild(mapEl);
    const sauveMap = window.exploreMap, sauveListe = window._exploreRawList, sauveChips = window._exploreChips;
    const hors = { getSize: () => ({ x: 400, y: 800 }),
                   latLngToContainerPoint: () => ({ x: 900, y: 400 }),  /* toujours hors champ */
                   setView: () => {}, getZoom: () => 14 };
    try { eval("exploreMap = hors"); } catch (e) { window.exploreMap = hors; }
    try { eval("exploreFilter = {drinkId:200,name:'Mountain Dew Original'}"); } catch (e) {}
    window._routeLayer = null;
    window._exploreRawList = [{ id: "x1", name: "Piste", lat: 48.88, lng: 2.35, brand: "", drinks: [200], confirmations: {} }];

    window._exploreChips = { instock: true };
    renderInStockArrows();
    const avecPuce = document.querySelectorAll("#explore-edge-arrows [role=button]").length;
    const bandeau = document.getElementById("explore-pistes");
    dit("puce « En stock » : aucune fleche vers un magasin non confirme", avecPuce === 0);
    dit("la carte vide s'explique au lieu de rester muette", !!bandeau && /1/.test(bandeau.textContent));

    window._exploreChips = { instock: false };
    renderInStockArrows();
    const sansPuce = document.querySelectorAll("#explore-edge-arrows [role=button]").length;
    dit("puce eteinte : la piste redevient signalee", sansPuce === 1);
    dit("et le bandeau disparait", !document.getElementById("explore-pistes"));

    try { eval("exploreMap = sauveMap"); } catch (e) { window.exploreMap = sauveMap; }
    try { eval("exploreFilter = null"); } catch (e) {}
    window._exploreRawList = sauveListe; window._exploreChips = sauveChips;
    mapEl.remove();
    const w = document.getElementById("explore-edge-arrows"); if (w) w.remove();
  }

  /* ── 7. Chercher « Bonbon » doit trouver les boutiques qui s'appellent ainsi ── */
  {
    /* Une epreuve precedente a bascule l'app en anglais. Sans remettre la
       langue, on comparerait du francais attendu a de l'anglais affiche — et
       l'echec parlerait de traduction alors qu'on teste une recherche. */
    setLang("fr"); await pause(250);
    const liste = document.createElement("div"); liste.id = "brand-picker-list"; document.body.appendChild(liste);
    const sauve = window._exploreRawList;
    window._exploreRawList = [
      { id: "b1", name: "La Bonbonnière", lat: 48.87, lng: 2.31, brand: "", drinks: [] },
      { id: "b2", name: "Bonbons De Montmarte", lat: 48.88, lng: 2.34, brand: "", drinks: [] },
      { id: "b3", name: "Carrefour City", lat: 48.86, lng: 2.35, brand: "Carrefour", drinks: [] },
    ];
    renderBrandPickerList("bonbon");
    const t = liste.textContent;
    dit("« bonbon » trouve les boutiques qui portent ce nom", t.indexOf("Bonbonnière") !== -1 && t.indexOf("Bonbons De Montmarte") !== -1);
    dit("et ne dit plus qu'il n'y a rien", t.indexOf("Aucune enseigne") === -1);
    renderBrandPickerList("carref");
    dit("une vraie enseigne reste proposee", liste.textContent.indexOf("Carrefour") !== -1);
    renderBrandPickerList("zzzzqx");
    dit("et quand il n'y a vraiment rien, on le dit", /Aucune enseigne ni magasin/.test(liste.textContent));
    window._exploreRawList = sauve;
    liste.remove();
  }

  /* ── 8. Le champ de la carte cherche aussi les MAGASINS ────────────── */
  {
    const sauve = window._exploreRawList;
    window._exploreRawList = [
      { id: "s1", fbId: "s1", name: "La Bonbonnière", lat: 48.877, lng: 2.332, brand: "", drinks: [] },
      { id: "s2", fbId: "s2", name: "Panshi Sweets", lat: 48.8785, lng: 2.3577, brand: "", drinks: [] },
      { id: "s3", fbId: "s3", name: "Carrefour City", lat: 48.86, lng: 2.35, brand: "Carrefour", drinks: [] },
    ];
    const r1 = _rechercheLocaleMagasins("bonbon").map((x) => x.name);
    dit("« bonbon » trouve « La Bonbonnière » sans accent ni majuscule", r1.indexOf("La Bonbonnière") !== -1);
    const r2 = _rechercheLocaleMagasins("sweets").map((x) => x.name);
    dit("« sweets » trouve la boutique par son nom", r2.indexOf("Panshi Sweets") !== -1);
    const r3 = _rechercheLocaleMagasins("carrefour").map((x) => x.name);
    dit("une enseigne se trouve toujours", r3.indexOf("Carrefour City") !== -1);
    dit("une frappe d'une lettre ne declenche rien", _rechercheLocaleMagasins("b").length === 0);
    const ligne = _ligneMagasinTrouve(window._exploreRawList[0]);
    dit("la ligne proposee porte le nom du magasin", ligne.indexOf("La Bonbonnière") !== -1);
    dit("et elle mene a ce magasin precis", ligne.indexOf("exploreAllerAuMagasin") !== -1 && ligne.indexOf("s1") !== -1);
    /* On ne teste PAS ici la recherche dans la base entiere : le module
       Firebase ne s'initialise pas sans reseau, donc aucune fonction fb* n'existe
       dans cet essai. L'affirmer reviendrait a tester la connexion, pas le code.
       Cette requete-la a ete verifiee directement contre la base de production. */
    window._exploreRawList = sauve;
  }

  /* ── 9. La carte allegee : un magasin sans son rayon ne ment pas ───── */
  {
    /* Le chemin allege (fbZoneLegere) charge les magasins SANS le champ
       « drinks » — 65,7 Mo contre 2,8 Mo sur Paris. Un magasin ainsi charge
       porte la reponse « il a cette boisson » dans _aBoisson, pas dans
       drinks. Tout code qui interroge drinks en direct repond « il ne l'a
       pas » a un magasin a qui on n'a rien demande : c'est le bug qui faisait
       disparaitre les pins « en stock ». */
    dit("le point unique de verite existe", typeof magasinALaBoisson === "function");
    const leger = { id: "L1", fbId: "L1", name: "Epicerie du coin", lat: 48.85, lng: 2.35,
                    _pins: true, drinks: [], confirmations: {}, _aBoisson: { 200: true } };
    dit("un magasin allege sait qu'il a la boisson", magasinALaBoisson(leger, 200) === true);
    dit("et qu'il n'a pas les autres", magasinALaBoisson(leger, 11350) === false);
    dit("sans le drapeau, il ne l'a pas", magasinALaBoisson({ drinks: [] }, 200) === false);
    dit("le tableau drinks marche toujours", magasinALaBoisson({ drinks: [200] }, 200) === true);

    dit("rattache ne veut pas dire en stock", magasinConfirmePour(leger, 200) === false);
    leger.confirmations = { 200: 1 };
    dit("une confirmation, et c'est du stock", magasinConfirmePour(leger, 200) === true);
    const verifie = { id: "L2", fbId: "L2", name: "Night shop", lat: 48.85, lng: 2.35,
                      _pins: true, drinks: [], confirmations: {}, _aBoisson: { 200: true }, _rayonVerifie: { 200: true } };
    dit("un rayon verifie compte aussi", magasinConfirmePour(verifie, 200) === true);
    dit("mais pas pour une autre boisson", magasinConfirmePour(verifie, 11350) === false);

    /* La fiche ne doit jamais annoncer « 0 boisson » a un magasin dont on n'a
       pas demande le rayon. */
    const sauveS = window.STORES;
    window.STORES = [ { id: "L3", fbId: "L3", name: "Proxy Delhaize", lat: 48.85, lng: 2.35, _pins: true, drinks: [], confirmations: {} } ];
    try { openStoreSheet("L3"); } catch (e) {}
    const txt = (document.getElementById("map-sheet-content") || {}).innerText || "";
    dit("la fiche d'un magasin allege n'annonce pas 0 boisson", txt.indexOf("0 boisson") === -1);
    try { closeStoreSheet(); } catch (e) {}
    window.STORES = sauveS;
  }

  /* ── 9 quater. La chasse de quelqu'un d'autre reste visible ────────── */
  {
    /* On ne cache une chasse « parce que je l'ai deja a cote » que si elle est
       LA MIENNE. Pour celle d'un autre, avoir la boisson a cote est justement
       ce qui me permet de l'aider. */
    const sauveS = window.STORES, sauveW = window.drinkWatches;
    const boisson = DRINKS[0];
    window.STORES = [{ id: "P1", fbId: "P1", name: "Epicerie d'a cote", lat: 50.8466, lng: 4.3528,
                       dist: 300, drinks: [boisson.id], confirmations: {}, drinksVerified: [boisson.id] }];
    window.drinkWatches = [];
    const host = document.getElementById("chasse-list");
    dit("l'ecran de la chasse existe", !!host);
    if (host) {
      _peindreChasse({ [String(boisson.id)]: { id: boisson.id, chercheurs: 2, moi: false, distKm: 40, lastAt: Date.now() } });
      const txtAutre = host.innerText || "";
      dit("la chasse d'un autre reste affichee meme si j'ai la boisson a cote",
          txtAutre.indexOf(boisson.name) !== -1);
      _peindreChasse({ [String(boisson.id)]: { id: boisson.id, chercheurs: 1, moi: true, distKm: 0, lastAt: Date.now() } });
      const txtMienne = host.innerText || "";
      dit("la mienne disparait, elle : je n'ai plus a la chercher",
          txtMienne.indexOf(boisson.name) === -1);
    }
    window.STORES = sauveS; window.drinkWatches = sauveW;
  }

  /* ── 9 bis. Les independants ont un rayon probable, jamais un stock ── */
  {
    const coca = DRINKS.find((d) => /coca-cola/i.test(d.brand || "") && !d.imp);
    const dew = DRINKS.find((d) => /mountain dew/i.test(d.brand || "") && /original/i.test(d.name || ""));
    dit("le catalogue a bien un Coca et un Mountain Dew Original", !!coca && !!dew);

    const nuit = { id: "N1", name: "Night-Shop Flagey", brand: "", type: "", drinks: [], confirmations: {} };
    const boul = { id: "N2", name: "Boulangerie Paul", brand: "", type: "boulangerie", drinks: [], confirmations: {} };
    const muet = { id: "N3", name: "Chez M.", brand: "", type: "", drinks: [], confirmations: {} };
    const usa  = { id: "N4", name: "Randy American Market", brand: "", type: "", drinks: [], confirmations: {} };

    dit("un night shop est une piste pour le Coca", magasinALaBoisson(nuit, coca.id));
    dit("une epicerie americaine est une piste pour le Mountain Dew", magasinALaBoisson(usa, dew.id));
    dit("une boulangerie ne promet rien", !magasinALaBoisson(boul, coca.id));
    dit("un magasin dont on ne sait rien ne promet rien", !magasinALaBoisson(muet, coca.id));

    /* LE POINT CRITIQUE. Un rayon probable ne doit JAMAIS devenir un stock :
       sinon la carte promet une boisson que personne n'a vue. */
    dit("mais une piste n'est PAS un stock", !magasinConfirmePour(nuit, coca.id));
    dit("ni pour l'epicerie americaine", !magasinConfirmePour(usa, dew.id));
    nuit.confirmations = {}; nuit.confirmations[coca.id] = 1;
    dit("il faut qu'un humain l'ait vue", magasinConfirmePour(nuit, coca.id));

    /* Le rayon probable ne doit pas etre recopie dans chaque magasin : c'est
       ce qui coutait 7,2 Mo de memoire sur la seule bande parisienne.
       Des objets NEUFS : ceux du dessus ont deja ete etiquetes par les
       appels precedents, et une deuxieme etiquette ne recopie plus rien —
       on ne verrait donc pas la recopie si elle revenait. */
    const neufs = [
      { id: "M1", name: "Night-Shop Flagey", brand: "", type: "", drinks: [], confirmations: {} },
      { id: "M2", name: "Randy American Market", brand: "", type: "", drinks: [], confirmations: {} },
      { id: "M3", name: "Carrefour Market", brand: "Carrefour", type: "", drinks: [], confirmations: {} },
    ];
    neufs.forEach((x) => window.rayonProbableCle(x));
    dit("etiqueter un magasin ne lui recopie aucune boisson",
        neufs.every((x) => x.drinks.length === 0));
    dit("mais l'etiquette est bien posee",
        neufs[0]._cleRayon === "t:nightshop" && neufs[1]._cleRayon === "t:americain" && neufs[2]._cleRayon.indexOf("e:Carrefour") === 0);
    dit("et rien n'est pose sur ce qu'on ne connait pas", muet._cleRayon === "" && boul._cleRayon === "");

    /* Ouvrir une fiche, la, il faut bien lister le rayon. */
    window.rayonAppliquer(usa);
    dit("ouvrir une fiche materialise le rayon de CE magasin", usa.drinks.length > 100);
    dit("et le Mountain Dew y figure", usa.drinks.indexOf(dew.id) !== -1);
    dit("cela ne cree toujours pas de stock", !magasinConfirmePour(usa, dew.id));
  }

  /* ── 9 quinquies. Un nom de produit n'est pas du HTML ──────────────── */
  {
    /* sanitize() est un echappeur d'AFFICHAGE. Applique a la source, sur une
       valeur qui part en base et sera echappee une seconde fois au rendu, il
       grave « &amp; » dans le nom. Open Food Facts dit « Dr Pepper & Cream
       Soda » ; la base de Magofeed contenait « Dr Pepper &amp;amp; Cream
       Soda ». Ce n'etait pas qu'une faute a l'ecran : le dedoublonnage du
       catalogue comparait les noms, et le mot parasite « amp » a suffi a faire
       croire a deux boissons differentes. */
    const r = offBestProduct({ product_name: "Dr Pepper & Cream Soda", brands: "Dr Pepper" });
    dit("le nom garde son esperluette telle quelle", r.name.indexOf("&amp;") === -1 && r.name.indexOf("&") !== -1);
    dit("la marque aussi", offBestProduct({ product_name: "X", brands: "Ben & Jerry's" }).brand.indexOf("&amp;") === -1);

    /* Et comme la valeur n'est plus echappee a la source, chaque affichage doit
       l'echapper lui-meme — sinon un nom venu d'Open Food Facts, que n'importe
       qui peut modifier, deviendrait du HTML execute chez les autres. */
    const piege = offBestProduct({ product_name: '<img src=x onerror=alert(1)>', brands: "" });
    const bac = document.createElement("div");
    bac.innerHTML = '<div>' + sanitize(piege.name) + '</div>';
    dit("un nom piege ne devient pas une balise", bac.querySelector("img") === null);
    dit("mais il reste lisible tel quel", (bac.textContent || "").indexOf("onerror") !== -1);
  }

  /* ── 9 ter. Deux fiches pour un magasin, et le journal du scanner ──── */
  {
    /* Mesure sur la base : 981 lieux portent deux fiches au meme nom et aux
       memes coordonnees. La carte posait deux pins l'un sur l'autre — c'est
       le « deux ALDI » signale. On additionne au lieu de choisir. */
    /* La fusion elle-meme vit dans le script de module, qui ne demarre pas
       sans reseau : elle est verifiee par outils/essai-zone-reelle.mjs, qui
       fait tourner ce code-la contre la base de production. Ici on verifie
       ce qui est a notre portee : la reconnaissance du meme magasin. */
    /* Le champ osmId etait le chainon manquant du dedoublonnage a l'import. */
    dit("une fiche ancienne est reconnue par son champ osmId",
        window.memeMagasinOsm({ id: "5DoQ", osmId: "254636773" }, { id: "o254636773", osm: 254636773 }));
    dit("une fiche recente est reconnue par son identifiant",
        window.memeMagasinOsm({ id: "o254636773" }, { id: "o254636773", osm: 254636773 }));
    dit("un autre magasin n'est pas confondu",
        !window.memeMagasinOsm({ id: "5DoQ", osmId: "999" }, { id: "o254636773", osm: 254636773 }));

    /* Une trouvaille ajoutee doit survivre a la synchronisation serveur. */
    const sauveD = DISCOVERIES.slice();
    DISCOVERIES.length = 0;
    DISCOVERIES.push({ id: "4068261006076", name: "River Ice Cold", barcode: "4068261006076", votes: 1, _mienne: true });
    const duServeur = [{ id: 1, name: "Poms Pomme", barcode: "111", votes: 12 }];
    const fusion = window.fusionnerDecouvertes(duServeur);
    dit("la trouvaille personnelle survit a la liste du serveur",
        fusion.some((d) => String(d.barcode) === "4068261006076"));
    dit("et la liste du serveur est gardee", fusion.some((d) => String(d.barcode) === "111"));
    const deuxFois = window.fusionnerDecouvertes([{ id: "4068261006076", name: "River", barcode: "4068261006076", votes: 4 }]);
    dit("le serveur fait foi quand il connait deja le code",
        deuxFois.filter((d) => String(d.barcode) === "4068261006076").length === 1);
    DISCOVERIES.length = 0;
    sauveD.forEach((d) => DISCOVERIES.push(d));
  }

  /* ── 9. Le chinois : atteignable, et il change vraiment l'ecran ─────── */
  dit("le chinois est propose", Object.keys(LANGS).indexOf("zh") !== -1);
  /* CE QUE CETTE ASSERTION MESURAIT VRAIMENT. Elle comparait deux captures
     de 4000 caracteres de document.body.innerText et exigeait l'EGALITE
     STRICTE. Elle tombait une fois sur deux ou trois. La relecture du 29/11 a
     instrumente l'echec : la difference n'est jamais linguistique — c'est une
     ligne de CHIFFRES, un compteur (par exemple « 17 »), qui apparait ou
     disparait entre les deux captures selon l'instant ou le compte de
     decouvertes arrive. Elle decale tout le reste d'un cran, et l'egalite
     stricte tombe.
     Un essai qui rougit une fois sur deux sur un compteur n'apprend rien sur
     la langue, et il apprend a ne plus le lancer. On compare donc ce que
     l'assertion VEUT dire : que le TEXTE revenu est le meme texte francais.
     Les lignes purement numeriques sont retirees des deux cotes — et, pour que
     le controle garde une morsure, on verifie aussi qu'il reste bien du texte
     a comparer, et qu'aucun caractere chinois ne survit au retour. */
  const texteStable = () => document.body.innerText.slice(0, 4000)
    .split("\n").filter((l) => !/^\s*[\d\s.,%+-]*\s*$/.test(l)).join("\n");
  setLang("fr"); await pause(700);
  const fr1 = texteStable();
  setLang("zh"); await pause(900);
  out.han = (document.body.innerText.slice(0, 4000).match(/[一-鿿]/g) || []).length;
  dit("l'accueil passe en chinois", out.han > 150);
  setLang("fr"); await pause(900);
  const fr2 = texteStable();
  dit("la comparaison des langues porte bien sur du texte", fr1.length > 400,
      fr1.length + " caracteres compares (sous 400, l'assertion suivante ne mesure rien)");
  dit("le retour au francais ne perd rien", fr1 === fr2,
      fr1 === fr2 ? "" : "premiere divergence a l'index "
        + (() => { let i = 0; while (i < fr1.length && fr1[i] === fr2[i]) i++; return i; })());
  dit("et il ne reste aucun caractere chinois a l'ecran",
      (fr2.match(/[一-鿿]/g) || []).length === 0);
  return out;
});

console.log("carte rendue : " + JSON.stringify(r.carte));
console.log("titre en anglais : " + JSON.stringify(r.titreEn));
console.log("caracteres chinois a l'ecran : " + r.han + "\n");
/* LA COUPURE EST-ELLE VRAIMENT EN PLACE ? DEUX CONTROLES, PAS UN.
   « Le SDK n'est pas la » tout seul serait vert aussi le jour ou le motif de
   route ne correspond plus a rien : il suffirait que le module echoue pour une
   autre raison. On exige donc AUSSI que des requetes aient ete refusees —
   l'app a bien essaye de sortir, et elle n'a pas pu. Les deux ensemble ne
   peuvent pas etre verts par accident. */
statiques.push(["l'essai n'a pas touche la production (le SDK Firebase ne s'est pas charge)", r.sdk === false]);
statiques.push(["et la coupure a bien refuse des requetes vers l'exterieur", refusees > 0,
  refusees + " requetes refusees"]);

let ko = 0;
const toutes = statiques.concat(r.etapes);
for (const [nom, ok, info] of toutes) { if (!ok) ko++; console.log((ok ? "ok   " : "ECHEC") + " | " + nom + (info ? "   " + info : "")); }
console.log("\n" + (toutes.length - ko) + "/" + toutes.length + " conformes");
await nav.close(); srv.close();
process.exit(ko ? 1 : 0);
