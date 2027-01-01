/* ══ LA MINI-CARTE SE DEPLACE A DEUX DOIGTS, ET ELLE LE RESTE ═══════════════
   « je ne peux toujours pas glisser sur la mini carte, je dois obligatoirement
   appuyer sur le plein ecran, tu n'as toujours pas repare cela » — signale
   DEUX fois par le fondateur.

   Ce qui a ete trouve, en rejouant le geste au doigt dans un navigateur :
   deux doigts deplaçaient DEJA l'apercu. C'est le gestionnaire de pincement de
   Leaflet, qui suit le centre des deux doigts ; initLeafletMap ne l'avait
   jamais coupe, contrairement au glisser et a la molette. Trois choses le
   rendaient inutilisable, et la deuxieme explique le « toujours » :

     1. la carte ne savait pas que la main avait pris le relais — seul un
        glisser a UN doigt posait le drapeau, et Leaflet n'emet pas dragstart
        pour un pincement. Des que le deplacement vidait le cadre de ses pins,
        le recadrage automatique reprenait la vue : 3139 m de saut en arriere ;
     2. replier le plein ecran ETEIGNAIT le pincement, et rien ne le rallumait
        jamais. Apres un seul aller-retour, deux doigts ne faisaient plus rien
        du tout. Un utilisateur qui avait ouvert le plein ecran une fois avait
        une mini-carte morte pour de bon ;
     3. rien ne l'indiquait.

   Un quatrieme defaut, trouve en chemin : openDrinkInfoFromMap replie la carte
   a la main, sans repasser par la bascule, et l'apercu gardait alors les
   gestes du plein ecran — UN doigt y deplaçait la carte et la page ne
   descendait plus vers la liste des magasins, l'inverse exact de l'intention.

   CE CONTROLE EPROUVE L'ETAT, PAS LE GESTE, et c'est delibere : la livraison
   des gestes multi-touches par le pilote de navigateur s'est revelee peu
   fiable d'un conteneur a l'autre (un simple appui y echoue aussi). L'etat,
   lui, est exactement ce que le correctif decide — et c'est lui qui etait faux.

   node outils/essai-carte-doigt.mjs
   ────────────────────────────────────────────────────────────────────────── */
import { createServer } from "node:http";
import { readFile, access } from "node:fs/promises";
import { extname, join } from "node:path";
import { RACINE } from "./racine.mjs";

const R = RACINE;
const LEAFLET = R + "/node_modules/leaflet/dist/leaflet.js";
try {
  await access(LEAFLET);
} catch {
  /* CODE 2, PAS CODE 0. Mesure du 29/11 : sans Leaflet, cet outil s'arretait
     en code 0 — un SUCCES — apres avoir execute zero controle. Dans ce
     conteneur, node_modules/leaflet n'est pas installe : il n'a donc JAMAIS
     rien mesure tout en annonçant que tout allait bien. C'est la classe de
     defaut que le depot a retiree de cinq autres endroits. Code 2 veut dire
     « je n'ai pas pu mesurer », et se distingue du code 1 « j'ai mesure et
     c'est faux ». */
  console.log("\n  ARRET : Leaflet n'est pas installe, cet essai n'a RIEN mesure");
  console.log("  Remede : npm install --no-save leaflet@1.9.4 leaflet.markercluster@1.5.3");
  console.log("  (le CDN est injoignable depuis ce conteneur, d'ou la copie locale)\n");
  process.exit(2);
}
/* ══ ET CES DEUX FICHIERS NE DOIVENT PAS ETRE DES MODULES ES ══════════════
   CE QUI S'EST PASSE LE 30/11. Pour pouvoir verifier la conversion de cet
   outil, j'ai installe Leaflet sans epingler de version — « npm install
   --no-save leaflet leaflet.markercluster » — et npm a pris markercluster
   2.0.0. Or en 2.x, dist/leaflet.markercluster.js est un module ES minifie
   (« import*as e from"leaflet" », « export{...} »), alors que cet essai
   l'injecte par addScriptTag, donc comme script CLASSIQUE. Resultat : une
   erreur « Cannot use import statement outside a module », seize controles
   verts, et un code 1 — l'outil accusait l'application pour une version de
   bibliotheque que je venais d'installer de travers. Le reste du depot
   epingle 1.9.4 et 1.5.3 ; la variante classique de la 2.x s'appelle
   « -global.js », que ce chemin ne vise pas.
   ON VERIFIE DONC LA PROPRIETE, PAS LE NUMERO. Un numero de version se
   perime et ne dit pas pourquoi il compte ; ce qui compte ici est qu'un
   script classique ne peut pas contenir import ni export. Code 2, parce que
   la bonne bibliotheque manque : ce n'est pas l'application qui est en
   defaut, c'est l'essai qui ne peut pas mesurer. */
{
  const CLUSTER = R + "/node_modules/leaflet.markercluster/dist/leaflet.markercluster.js";
  const estModule = (t) => /\bimport\s*\*\s*as\b|\bexport\s*\{|^\s*export\s+(default|const|function|class)\b/m.test(t);
  const fautifs = [];
  for (const [nom, chemin] of [["leaflet", LEAFLET], ["leaflet.markercluster", CLUSTER]]) {
    let t = "";
    try { t = await readFile(chemin, "utf8"); } catch (e) { continue; }
    if (estModule(t)) fautifs.push(nom);
  }
  if (fautifs.length) {
    console.log("\n  ARRET : " + fautifs.join(" et ") + " est un module ES, et cet essai charge ces");
    console.log("  fichiers comme des scripts classiques. Cet essai n'a RIEN mesure.");
    console.log("  Remede : npm install --no-save leaflet@1.9.4 leaflet.markercluster@1.5.3");
    console.log("  (les versions que le reste du depot epingle sur le CDN)\n");
    process.exit(2);
  }
}
/* ══ CET OUTIL ATTEIGNAIT LA BASE DE PRODUCTION A CHAQUE PASSAGE ══════════
   Il ne coupait que les tuiles, cartocdn, cdnjs et unpkg. Mesure du 29/11 au
   compteur de requetes : une page de Magofeed servie sans coupure charge le
   SDK Firebase depuis gstatic, appelle identitytoolkit/accounts:signUp — un
   compte anonyme CREE dans la vraie base — puis ecrit presence/{uid}.
   Et les deux chemins « /opt/… » n'existent que dans le conteneur de
   developpement, ce qui empechait de brancher cet outil ou que ce soit.
   POURQUOI IL A ETE GARDE POUR LA FIN. Il a besoin de Leaflet depuis
   node_modules, qui n'etait pas installe ici : sa conversion aurait ete
   INVERIFIABLE — il serait sorti en code 2 sans rien mesurer, et j'aurais
   rapporte une conversion que personne n'a vue tourner. Leaflet a donc ete
   installe (npm install --no-save leaflet leaflet.markercluster, qui ne touche
   ni package.json ni package-lock.json) AVANT de convertir, pour que le
   passage de verification mesure quelque chose. */
import { ouvrirNavigateur } from "./navigateur.mjs";

const M = { ".html": "text/html", ".css": "text/css", ".js": "text/javascript", ".json": "application/json", ".svg": "image/svg+xml", ".png": "image/png" };
const LOC = {
  "/x/leaflet.js": [LEAFLET, "text/javascript"],
  "/x/cluster.js": [R + "/node_modules/leaflet.markercluster/dist/leaflet.markercluster.js", "text/javascript"],
};
const srv = createServer(async (q, s) => {
  let u = decodeURIComponent(q.url.split("?")[0]); if (u === "/") u = "/index.html";
  if (LOC[u]) { try { const b = await readFile(LOC[u][0]); s.writeHead(200, { "content-type": LOC[u][1] }); return s.end(b); } catch { s.writeHead(404); return s.end(""); } }
  try { const b = await readFile(join(R, u)); s.writeHead(200, { "content-type": M[extname(u)] || "application/octet-stream" }); s.end(b); }
  catch { s.writeHead(404); s.end(""); }
});
await new Promise((r) => srv.listen(0, r));
const port = srv.address().port;

let nav;
try { nav = await ouvrirNavigateur({}); }
catch (e) {
  /* CODE 2 : « je n'ai pas pu mesurer », pas « tout va bien ». */
  console.error("ARRET : aucun navigateur utilisable (" + String(e && e.message).slice(0, 90) + ") — cet essai n'a RIEN mesure");
  srv.close(); process.exit(2);
}
const ctx = await nav.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, locale: "fr-BE" });
const pg = await ctx.newPage();
const errs = [];
pg.on("pageerror", (e) => errs.push(String(e && e.message).slice(0, 200)));
/* Les tuiles et le CDN sont injoignables : on les coupe net plutot que
   d'attendre leur delai, sinon la page ne finit jamais de charger. */
/* ══ L'EXTERIEUR EST FERME, ET LE COMPTEUR DECIDE ═════════════════════════
   L'ancienne route nommait quatre hotes ; elle est REMPLACEE et non doublee,
   pour que tout ce qui sortait entre dans le compteur. Les bibliotheques
   Leaflet arrivent par des URL RELATIVES (« /x/leaflet.js »), donc par notre
   propre serveur : elles passent.
   Zero refus ne voudrait pas dire « rien n'a essaye de sortir » mais « la
   route n'est pas posee la ou je crois » — index.html importe cinq modules
   Firebase depuis gstatic. Ce compteur pese donc sur le code de sortie. */
let refusees = 0;
await pg.route("**/*", (r) => {
  if (r.request().url().startsWith(`http://127.0.0.1:${port}/`)) return r.continue();
  refusees++; return r.abort();
});
await pg.addInitScript(() => { try { ["magoOnboard", "magoob", "magotuto", "magoCoach"].forEach((k) => localStorage.setItem(k, "1")); } catch (e) {} });
await pg.goto(`http://127.0.0.1:${port}/index.html`, { waitUntil: "domcontentloaded", timeout: 60000 });
await pg.waitForFunction(() => typeof window.initLeafletMap === "function", { timeout: 40000 });
await pg.addScriptTag({ url: "/x/leaflet.js" }).catch(() => {});
await pg.addScriptTag({ url: "/x/cluster.js" }).catch(() => {});

const etapes = await pg.evaluate(() => {
  const v = []; const ok = (n, c, d) => v.push([n, !!c, d || ""]);
  const sp = document.getElementById("splash"); if (sp) sp.remove();
  let box = document.getElementById("map-box");
  if (!box) {
    box = document.createElement("div"); box.id = "map-box";
    box.style.cssText = "position:relative;width:360px;height:208px"; document.body.appendChild(box);
  }
  box.innerHTML = '<div id="leaflet-map" style="width:100%;height:100%"></div><div id="map-full-btn">⛶</div>';
  window.initLeafletMap(50.8793, 4.3511);
  const m = window._leafletMap;
  const etat = () => ({
    tz: !!(m.touchZoom && m.touchZoom.enabled()),
    dg: !!(m.dragging && m.dragging.enabled()),
    swz: !!(m.scrollWheelZoom && m.scrollWheelZoom.enabled()),
    mz: m.getMinZoom(),
  });

  const a = etat();
  ok("apercu neuf : deux doigts possibles", a.tz, "touchZoom=" + a.tz);
  ok("apercu neuf : un doigt ne deplace pas", a.dg === false, "dragging=" + a.dg);
  ok("apercu neuf : plancher de zoom pose", a.mz === 11, "minZoom=" + a.mz);

  window.toggleDrinkMapFull();
  const b = etat();
  ok("plein ecran : tout est actif", b.dg && b.swz && b.tz, "dragging=" + b.dg + " molette=" + b.swz);
  ok("plein ecran : le plancher saute", b.mz === 0, "minZoom=" + b.mz);

  window.toggleDrinkMapFull();
  const c = etat();
  /* LE CONTROLE QUI COMPTE. Avant le correctif, touchZoom valait false ici :
     la mini-carte etait morte pour de bon des le premier aller-retour. */
  ok("APRES RETOUR : deux doigts marchent ENCORE", c.tz === true, "touchZoom=" + c.tz + " (valait false avant)");
  ok("APRES RETOUR : un doigt ne deplace toujours pas", c.dg === false, "dragging=" + c.dg);
  ok("APRES RETOUR : le plancher est revenu", c.mz === 11, "minZoom=" + c.mz);

  /* Le troisieme chemin : celui qui repliait la carte sans recouper les gestes. */
  window.toggleDrinkMapFull();
  const avant = etat();
  document.getElementById("map-box").classList.remove("map-fullscreen");
  try { window.apercuReplie(window._leafletMap); } catch (e) {}
  const d = etat();
  ok("troisieme chemin : les gestes du plein ecran sont recoupes",
    avant.dg === true && d.dg === false && d.swz === false, "dragging " + avant.dg + " -> " + d.dg + ", molette " + d.swz);
  ok("troisieme chemin : deux doigts restent possibles", d.tz === true, "touchZoom=" + d.tz);

  /* Deux doigts QUI BOUGENT sont le signal honnete : un seul doigt est un
     debut de defilement de page, pas une manipulation de carte. */
  window._mapMainUtilisateur = false;
  const hote = m.getContainer();
  const faux = (n) => {
    const t = []; for (let i = 0; i < n; i++) t.push({ clientX: 100 + i * 40, clientY: 300, identifier: i });
    const ev = new Event("touchmove", { bubbles: true }); ev.touches = t; hote.dispatchEvent(ev);
  };
  faux(1);
  ok("un doigt qui bouge n'est PAS la main sur la carte", window._mapMainUtilisateur === false, "_mapMainUtilisateur=" + window._mapMainUtilisateur);
  faux(2);
  ok("DEUX doigts qui bougent = la main sur la carte", window._mapMainUtilisateur === true, "_mapMainUtilisateur=" + window._mapMainUtilisateur);

  /* ══ LA BANDE D'INFORMATION N'EST PAS UNE PORTE ══════════════════════════
     « La minimap ouvre en grand quand j'appuie sur le +10 » : le libelle est
     inerte, mais la carte vive reprend a 16 px de son centre, et c'est un
     bouton « ouvrir en grand » de 360x208. Un doigt qui vise 13 px de haut
     tombe une fois sur trois a cote. On eprouve la zone morte autour de la
     bande, pas le libelle lui-meme. */
  const bx2 = document.getElementById("map-box");
  if (bx2.classList.contains("map-fullscreen")) window.toggleDrinkMapFull();
  /* La pastille dessinee : depuis T-044, .map-barre est une enveloppe
     transparente de 10 px de marge, et la garde mesure .map-barre-fond. */
  let bar = bx2.querySelector(".map-barre-fond") || bx2.querySelector(".map-barre");
  if (!bar) {
    bar = document.createElement("div"); bar.className = "map-barre";
    bar.style.cssText = "position:absolute;top:8px;left:8px;right:46px;height:29px;z-index:900";
    bar.textContent = "2 en rayon  +10 plus loin";
    bx2.appendChild(bar);
  }
  const rb = bar.getBoundingClientRect();
  const clic = (x, y) => {
    if (document.getElementById("map-box").classList.contains("map-fullscreen")) window.toggleDrinkMapFull();
    m.fire("click", { originalEvent: { clientX: x, clientY: y } });
    return document.getElementById("map-box").classList.contains("map-fullscreen");
  };
  const cx = rb.left + rb.width / 2;
  ok("appui SUR la bande : n'ouvre pas", clic(cx, rb.top + rb.height / 2) === false, "centre de la bande");
  ok("appui a 10 px AU-DESSUS : n'ouvre pas", clic(cx, rb.top - 10) === false, "la marge d'un demi-doigt");
  ok("appui a 10 px EN DESSOUS : n'ouvre pas", clic(cx, rb.bottom + 10) === false, "la marge d'un demi-doigt");
  const corps = clic(cx, rb.bottom + 70);
  ok("appui sur le CORPS de la carte : ouvre toujours", corps === true, "l'apercu reste une invitation");
  if (document.getElementById("map-box").classList.contains("map-fullscreen")) window.toggleDrinkMapFull();
  return v;
});

console.log("\n  LA MINI-CARTE SE DEPLACE A DEUX DOIGTS, ET ELLE LE RESTE\n");
let ko = 0;
for (const [n, o, d] of etapes) { if (!o) ko++; console.log("   " + (o ? "ok  " : "ECHEC") + "  " + n.padEnd(50) + " " + d); }
console.log("\n  erreurs JavaScript : " + errs.length);
errs.slice(0, 3).forEach((e) => console.log("    " + e));
console.log("\n  " + (ko === 0 && errs.length === 0 ? "TOUT EST VERT" : ko + " CONTROLE(S) EN ECHEC"));
await nav.close(); srv.close();
console.log("  requetes externes refusees : " + refusees);
const coupureMuette = refusees === 0;
if (coupureMuette) console.log("  COUPURE MUETTE : aucune requete refusee — la route n'est pas posee la ou cet essai croit");
process.exit(ko === 0 && errs.length === 0 && !coupureMuette ? 0 : 1);
