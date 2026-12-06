/* © 2026 Magofeed — Tous droits réservés / All rights reserved.
   Titulaire des droits (mention légale) : Ilias Benabdellah. */

/* ══ LE PROFIL PUBLIC NE NOMME PLUS LE MAGASIN, ET IL NE L'ECRIT PLUS ═══════
   POURQUOI CET ESSAI EXISTE. Mesure du 06/12/2026 a l'emulateur Firestore,
   avec les vraies regles du depot : /users est lisible par n'importe qui SANS
   AUCUN COMPTE (firestore.rules l.184), et chaque geste de users/{uid}.recent
   portait le NOM du magasin. Sortie exacte de la sonde :
     users.recent[0] = Fritz-Kola Sans Sucre @ Delhaize Ixelles
   Donc un visiteur lisait sur Internet « Alice a confirme Fritz-Kola chez
   Delhaize Ixelles », pour 169 comptes reels, sans jamais s'inscrire. Un
   pseudo BLOQUE lisait la meme chose (epreuve A4). Une suppression de compte
   n'effacait rien (epreuve A6). Et ce n'etait pas un residu : c'etait un
   ecran, ppGestesHTML, dont la phrase francaise disait « a confirme {d} chez
   {s} » dans les onze langues.

   DEUXIEME DEFAUT, TROUVE EN MESURANT LE PREMIER. Le repli qui retirait
   « chez {s} » quand il n'y avait pas de magasin a nommer etait la regex
   /\s\S+\s\{s\}/ : elle suppose que le magasin est introduit par exactement un
   mot entre deux espaces. Vrai en francais, faux ailleurs. Mesure sur les 44
   chaines : 7 CASSAIENT — 4 en turc, ou « {s} » OUVRE la phrase (« {s}
   magazasinda {d} dogruladi »), et 3 en chinois, ou il n'y a pas d'espace.
   Ces sept-la affichaient « {s} » en clair a l'ecran.

   CE QUE L'ESSAI VERROUILLE. Les deux defauts d'un coup, et il verrouille le
   CORRECTIF, pas la mesure : aucune des 44 chaines ne porte plus « {s} »,
   ppGestesHTML ne lit plus g.s du tout, et fbSyncUserStats ne l'ecrit plus.
   Puis il appelle la VRAIE fonction, dans un vrai navigateur, sur un geste
   qui PORTE un magasin — comme les vieux documents deja en base — et exige
   que le nom n'apparaisse nulle part, en francais, en turc et en chinois.

   LE PASSAGE TEMOIN EST LA PIECE QUI COMPTE. Mesure du 06/12/2026 : sur une
   copie ou les bornes de texte avaient ete desactivees, DOUZE garde-fous du
   depot restaient verts, banc des 350 compris. Un essai sans temoin ne prouve
   donc rien. Ici le temoin remet l'ancien corps de ppGestesHTML ET les
   anciennes chaines turques, et exige de retrouver les DEUX defauts : le nom
   du magasin affiche en francais, et « {s} » en clair en turc. Sans ce
   passage, cet essai serait vert meme si le correctif disparaissait.

   CE QU'IL NE MESURE PAS, et je le dis. Que fbSyncUserStats n'envoie rien :
   il faudrait une vraie identite Firebase, que le reseau est coupe ici. Le
   controle 4 lit la source. Ce qui le rend sans danger est mesure ailleurs :
   gesteValide (firestore.rules l.107) fait hasOnly(['t','d','s','j']) avec
   's' OPTIONNEL, donc retirer le champ ne peut refuser aucune ecriture, meme
   depuis une app encore en cache. Aucun deploiement serveur n'est requis.

   AUCUN RESEAU : une route universelle refuse tout ce qui ne vient pas du
   serveur local, et l'essai compte ce qu'elle a refuse. */
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join } from "node:path";
import { RACINE } from "./racine.mjs";
import { ouvrirNavigateur } from "./navigateur.mjs";
import { texteApp } from "./source-app.mjs";

const R = process.env.MAGO_RACINE || RACINE;
const M = { ".html":"text/html; charset=utf-8", ".css":"text/css; charset=utf-8",
  ".js":"text/javascript; charset=utf-8", ".json":"application/json; charset=utf-8",
  ".svg":"image/svg+xml", ".png":"image/png", ".jpg":"image/jpeg", ".ico":"image/x-icon" };

const CLES = ["ppGConfirm","ppGRupture","ppGScan","ppGDisc"];
const MAGASIN = "Delhaize Ixelles";
const BOISSON = "Fritz-Kola Sans Sucre";

/* ── LES ANCRES DU CORRECTIF ────────────────────────────────────────────────
   Chacune doit exister EXACTEMENT une fois : c'est ce qui permet au temoin de
   remettre l'etat d'avant sans toucher a autre chose. Si l'une bouge, l'essai
   s'arrete en code 2 (« je n'ai pas pu mesurer ») au lieu de se declarer vert. */
const ANCRE_CORPS =
  '    var dn=String(g.d||"").slice(0,40);\n'
  + '    var d=dn?(DRINKS||[]).find(function(x){return String(x.name||"").toLowerCase()===dn.toLowerCase();}):null;\n'
  + '    /* Le champ du magasin existe encore dans les vieux documents : on ne le\n'
  + '       lit plus. */\n'
  + '    var phrase=_tr(cles[g.t]).replace("{d}",\'<b>\'+sanitize(dn||"?")+\'</b>\');';
/* L'ancien corps, mot pour mot, tel qu'il etait avant le 06/12/2026. */
const CORPS_AVANT =
  '    var dn=String(g.d||"").slice(0,40),sn=String(g.s||"").slice(0,40);\n'
  + '    var d=dn?(DRINKS||[]).find(function(x){return String(x.name||"").toLowerCase()===dn.toLowerCase();}):null;\n'
  + '    var phrase=_tr(cles[g.t]).replace("{d}",\'<b>\'+sanitize(dn||"?")+\'</b>\');\n'
  + '    phrase=sn?phrase.replace("{s}",sanitize(sn)):phrase.replace(/\\s\\S+\\s\\{s\\}/,"");';
const ANCRE_ECRITURE =
  '          d: String((a.drink && a.drink.name) || "").slice(0, 40),\n'
  + '          j: String(a.day || jourAuj).slice(0, 10)';

/* Les chaines d'avant, pour le temoin : les quatre turques (« {s} » ouvre la
   phrase, le repli ne mord pas) et la francaise de ppGConfirm (le magasin
   s'affiche en clair). */
const CHAINES_AVANT = [
  ['"ppGConfirm":"{d} doğruladı"', '"ppGConfirm":"{s} mağazasında {d} doğruladı"'],
  ['"ppGConfirm":"a confirmé {d}"', '"ppGConfirm":"a confirmé {d} chez {s}"']
];

const src = texteApp(R);
const i18n = await readFile(join(R, "data/i18n.js"), "utf8");
for (const [nom, a] of [["corps de ppGestesHTML", ANCRE_CORPS], ["ecriture du geste", ANCRE_ECRITURE]]) {
  if (src.split(a).length - 1 !== 1) {
    console.log("\n  ARRET : l'ancre « " + nom + " » n'est pas trouvee exactement une fois"
      + " — cet essai ne mesure pas ce qu'il croit\n");
    process.exit(2);
  }
}
for (const [a] of CHAINES_AVANT) {
  if (i18n.split(a).length - 1 !== 1) {
    console.log("\n  ARRET : la chaine « " + a + " » n'est pas dans data/i18n.js exactement une fois"
      + " — le passage temoin ne pourrait pas remettre le defaut\n");
    process.exit(2);
  }
}

/* ── LE SERVEUR : le depot tel quel, ou l'app d'AVANT quand TEMOIN est pose ── */
let TEMOIN = false;
const srv = createServer(async (q, r) => {
  let u = decodeURIComponent(q.url.split("?")[0]); if (u === "/") u = "/index.html";
  try {
    let b = await readFile(join(R, u.replace(/^\//, "")));
    if (TEMOIN && u === "/index.html") b = Buffer.from(String(b).replace(ANCRE_CORPS, CORPS_AVANT), "utf8");
    if (TEMOIN && u === "/data/i18n.js") {
      let t = String(b);
      for (const [ap, av] of CHAINES_AVANT) t = t.replace(ap, av);
      b = Buffer.from(t, "utf8");
    }
    r.writeHead(200, { "content-type": M[extname(u)] || "application/octet-stream" }); r.end(b);
  } catch { r.writeHead(404); r.end(""); }
});
await new Promise((ok) => srv.listen(0, ok));
const port = srv.address().port;

/* ── UN PASSAGE : on ouvre l'app, puis on appelle la VRAIE ppGestesHTML sur un
   geste qui PORTE un magasin, dans les trois langues qui comptent ─────────── */
async function passage(temoin) {
  TEMOIN = temoin;
  let nav;
  try { nav = await ouvrirNavigateur({ args: ["--no-sandbox"] }); }
  catch (e) {
    console.error("ARRET : aucun navigateur utilisable (" + String(e && e.message).slice(0, 90)
      + ") — cet essai n'a RIEN mesure");
    srv.close(); process.exit(2);
  }
  const ctx = await nav.newContext({ viewport: { width: 390, height: 844 }, locale: "fr-BE", deviceScaleFactor: 1 });
  const pg = await ctx.newPage();
  const erreurs = [];
  pg.on("pageerror", (e) => erreurs.push(String(e.message).split("\n")[0].slice(0, 120)));
  let refusees = 0;
  await pg.route("**/*", (route) => {
    if (route.request().url().startsWith("http://127.0.0.1:" + port + "/")) return route.continue();
    refusees++; return route.abort();
  });
  /* magoOnboard ET magoob : magoOnboard seul laisse l'ecran « Magofeed · 1 sur
     5 » par-dessus tout, et 19 outils mesuraient l'app SOUS cet ecran sans le
     savoir (mesure du 05/12/2026). */
  await pg.addInitScript(() => {
    try { ["magoOnboard","magoob","magotuto","magoCoach"].forEach(function(k){ localStorage.setItem(k,"1"); }); } catch (e) {}
  });
  await pg.goto("http://127.0.0.1:" + port + "/index.html", { waitUntil: "domcontentloaded" });
  await pg.waitForFunction(() => Array.isArray(window.DRINKS) && window.DRINKS.length > 100, null, { timeout: 60000 });

  const rendus = {};
  for (const lg of ["fr", "tr", "zh"]) {
    await pg.evaluate((l) => { try { setLang(l); } catch (e) { window.curLang = l; } }, lg);
    await pg.waitForFunction((l) => window.curLang === l, lg, { timeout: 20000 }).catch(() => {});
    /* DEUX JEUX DE GESTES, et il en faut deux, parce que les deux defauts ne
       se montrent pas dans le meme etat.
         AVEC magasin : la forme des documents DEJA EN BASE, que la migration
         n'a pas encore nettoyes — c'est la fuite, le nom s'affichait.
         SANS magasin : la forme que le client ecrit maintenant — c'est le
         repli, et c'est LUI qui cassait pour 7 chaines sur 44 (« {s} » reste
         en clair quand il n'y a rien a mettre a sa place). Mesure : le premier
         essai de ce fichier n'avait que le jeu AVEC magasin, et son temoin ne
         reproduisait donc pas le second defaut. */
    rendus[lg] = await pg.evaluate((a) => {
      const gestes = function(avecMagasin){
        return { pseudo: "Alice", recent: ["confirm","rupture","scan","disc"].map(function(t){
          var g = { t: t, d: a.boisson, j: "2026-12-06" };
          if (avecMagasin) g.s = a.magasin;
          return g;
        }) };
      };
      return { avec: ppGestesHTML(gestes(true)), sans: ppGestesHTML(gestes(false)), langue: window.curLang };
    }, { boisson: BOISSON, magasin: MAGASIN });
  }
  await nav.close();
  return { rendus, erreurs, refusees };
}

const apres = await passage(false);
const avant = await passage(true);
srv.close();

/* ── LE BILAN ──────────────────────────────────────────────────────────────── */
const controles = [];
const dit = (nom, ok, info) => controles.push([!!ok, nom, info || ""]);

/* 1. Les 44 chaines : plus un seul « {s} », et « {d} » toujours la. */
let avecS = [], sansD = [], total = 0;
try {
  const o = new Function("window", i18n + "\nreturn {LANGS};")({});
  for (const lg of Object.keys(o.LANGS)) for (const k of CLES) {
    const v = o.LANGS[lg][k]; total++;
    if (typeof v !== "string") { sansD.push(lg + "." + k + " MANQUE"); continue; }
    if (v.indexOf("{s}") !== -1) avecS.push(lg + "." + k);
    if (v.indexOf("{d}") === -1) sansD.push(lg + "." + k);
  }
} catch (e) { avecS.push("LECTURE IMPOSSIBLE : " + String(e.message).slice(0, 60)); }
dit("les 44 phrases des gestes existent dans les 11 langues", total === 44, total + " chaine(s)");
dit("aucune ne nomme plus le magasin", avecS.length === 0, avecS.join(" ") || "0 avec {s}");
dit("toutes nomment encore la boisson", sansD.length === 0, sansD.join(" ") || "0 sans {d}");

/* 2 a 4. La source : plus de lecture de g.s, plus de repli devine, plus d'ecriture. */
const fonction = src.slice(src.indexOf("function ppGestesHTML(u){"), src.indexOf("function ppFeuilleStat("));
dit("ppGestesHTML ne lit plus g.s", fonction.indexOf("g.s") === -1 && !/\bsn\b/.test(fonction),
  fonction.indexOf("g.s") === -1 ? "aucune lecture" : "g.s encore lu");
dit("le repli devine par une regex a disparu", fonction.indexOf("\\s\\S+\\s") === -1
  && fonction.indexOf('replace("{s}"') === -1, "plus de /\\s\\S+\\s\\{s\\}/");
dit("fbSyncUserStats n'ecrit plus le nom du magasin dans le geste",
  src.indexOf('s: String((a.store && a.store.name) || "").slice(0, 40),') === -1,
  "champ s absent de l'ecriture");

/* 5 a 13. L'ecran, dans un vrai navigateur, sur un geste QUI PORTE un magasin. */
for (const lg of ["fr", "tr", "zh"]) {
  const avecM = apres.rendus[lg].avec || "", sansM = apres.rendus[lg].sans || "";
  dit("[" + lg + "] la langue est bien celle demandee", apres.rendus[lg].langue === lg,
    "curLang=" + apres.rendus[lg].langue);
  dit("[" + lg + "] un vieux geste porte encore son magasin : le nom n'apparait nulle part",
    avecM.indexOf(MAGASIN) === -1, avecM.indexOf(MAGASIN) === -1 ? "absent des 4 gestes" : "VU a l'ecran");
  dit("[" + lg + "] vieux geste : « {s} » ne s'affiche pas en clair", avecM.indexOf("{s}") === -1,
    avecM.indexOf("{s}") === -1 ? "aucun" : "VU a l'ecran");
  dit("[" + lg + "] geste neuf, sans magasin : « {s} » ne s'affiche pas en clair",
    sansM.indexOf("{s}") === -1, sansM.indexOf("{s}") === -1 ? "aucun" : "VU a l'ecran");
  dit("[" + lg + "] la boisson est nommee 4 fois sur 4, dans les deux formes",
    avecM.split(BOISSON).length - 1 === 4 && sansM.split(BOISSON).length - 1 === 4,
    (avecM.split(BOISSON).length - 1) + " et " + (sansM.split(BOISSON).length - 1) + " fois");
}
dit("aucune erreur JavaScript", apres.erreurs.length === 0, apres.erreurs[0] || "");
dit("la coupure a refuse le reseau exterieur", apres.refusees > 0, apres.refusees + " refusee(s)");

/* 14 et 15. LE PASSAGE TEMOIN : les deux defauts doivent revenir. */
dit("TEMOIN : avec l'ancien code, un vieux geste affichait son magasin (la fuite)",
  (avant.rendus.fr.avec || "").indexOf(MAGASIN) !== -1,
  (avant.rendus.fr.avec || "").indexOf(MAGASIN) !== -1 ? "« " + MAGASIN + " » retrouve en francais" : "non reproduit");
dit("TEMOIN : avec l'ancien code, un geste SANS magasin affichait « {s} » en turc (le repli casse)",
  (avant.rendus.tr.sans || "").indexOf("{s}") !== -1,
  (avant.rendus.tr.sans || "").indexOf("{s}") !== -1 ? "« {s} » retrouve en turc" : "non reproduit");
dit("TEMOIN : et en francais le repli marchait, lui — c'est bien la langue qui decidait",
  (avant.rendus.fr.sans || "").indexOf("{s}") === -1 && (avant.rendus.fr.sans || "").indexOf("chez") === -1,
  "le francais perdait bien « chez {s} »");

console.log("\n  LE PROFIL PUBLIC NE NOMME PLUS LE MAGASIN\n");
let ko = 0;
for (const [ok, nom, info] of controles) {
  if (!ok) ko++;
  console.log("  " + (ok ? "ok   " : "ECHEC") + " | " + nom + (info ? "   " + info : ""));
}
console.log("\n  " + (ko ? ko + " CONTROLE(S) EN ECHEC" : "les " + controles.length + " controles tiennent") + "\n");
process.exit(ko ? 1 : 0);
