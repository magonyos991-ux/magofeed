/* ══ 44 PX AU DOIGT : LA MESURE, PUIS LE GESTE (T-024) ════════════════════
   POURQUOI CET ESSAI. essai-parcours-base exige depuis T-024 que chaque cible
   de l'accueil, de la recherche et de la fiche offre 44 px au doigt. Il le
   mesure avec outils/cibles-doigt.mjs, qui demande au navigateur, point par
   point, qui recoit un appui. Deux choses restaient a prouver :
     A. que la MESURE dit vrai : qu'elle ecarte les faux cas annonces par la
        tache (champ en lecture seule dans une boite plus grande, credit de la
        carte) sans fermer les yeux sur les vrais (zone rognee par une rangee
        qui defile, zone mangee par une voisine, cible recouverte) ;
     B. qu'une zone elargie par un ::before transparent fait vraiment partir
        le GESTE : un vrai tap (ecran tactile, 390 px), pose A COTE du dessin
        mais dans la zone, doit faire ce que fait le bouton (clic au point
        exact, voir tapHors). Un hit-test vert
        sur un pseudo-element qui ne declencherait rien serait un mensonge.
   RESEAU COUPE : tout ce qui ne vient pas du serveur local est refuse.
   CODE 1 : une epreuve rouge. CODE 2 : rien n'a pu etre mesure. */
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join } from "node:path";
import { RACINE } from "./racine.mjs";
import { ouvrirNavigateur } from "./navigateur.mjs";
import { mesurerCibles } from "./cibles-doigt.mjs";

const R = RACINE;
const M = { ".html": "text/html", ".css": "text/css", ".js": "text/javascript", ".json": "application/json", ".svg": "image/svg+xml", ".png": "image/png", ".webmanifest": "application/manifest+json" };
const srv = createServer(async (q, s) => {
  let u = decodeURIComponent(q.url.split("?")[0]); if (u === "/") u = "/index.html";
  if (u === "/banc.html") { s.writeHead(200, { "content-type": "text/html" }); return s.end(BANC); }
  try { const b = await readFile(join(R, u)); s.writeHead(200, { "content-type": M[extname(u)] || "application/octet-stream" }); s.end(b); }
  catch { s.writeHead(404); s.end(""); }
});

/* Le banc de la mesure : une page fabriquee, un cas par ligne, chacun avec
   son identifiant et ce que la mesure DOIT en dire. */
const Z = "content:'';position:absolute;left:50%;top:50%;width:max(100%,44px);height:max(100%,44px);transform:translate(-50%,-50%)";
const BANC = `<!doctype html><meta name=viewport content="width=device-width"><style>
body{margin:0;font:14px sans-serif} .l{position:relative;margin:30px 20px;height:60px}
b{display:inline-block;height:34px;width:80px;background:#ddd;border:0}
.z{position:relative} .z::before{${Z}}
.rang{display:flex;overflow-x:auto;height:34px}
.cache{position:absolute;inset:0;background:rgba(0,0,0,.01)}
</style>
<div class=l><button id=nu style="height:34px;width:80px">nu</button></div>
<div class=l><button id=zone class=z style="height:34px;width:80px">zone</button></div>
<div class=l><div class=rang><button id=rogne class=z style="height:34px;width:80px;flex:none">rogne</button></div></div>
<div class=l><div id=boite onclick="1" style="height:50px;width:200px;display:flex;align-items:center"><input id=lecture readonly style="height:18px;width:150px;border:0"></div></div>
<div class=l><label id=etiq style="display:flex;align-items:center;height:48px;width:240px;background:#eee"><input id=champ style="height:18px;width:150px;border:0"><span id=croix role=button class=z style="width:14px;height:18px">x</span></label></div>
<div class=l><div style="display:flex;align-items:center;height:48px;width:240px;background:#eee"><input id=nulabel style="height:18px;width:150px;border:0"></div></div>
<div class=l><div class="leaflet-control-attribution"><a id=credit href="#">Leaflet</a></div><div class="leaflet-marker-icon" role=button id=pin style="position:absolute;left:150px;top:0;width:20px;height:20px;background:red"></div></div>
<div class=l><button id=couvert style="height:50px;width:80px">couvert</button><div class=cache></div></div>
<div class=l style="display:flex;gap:2px"><button id=mange class=z style="height:44px;width:30px">mange</button><button id=mangeuse class=z style="height:44px;width:30px">mangeuse</button></div>
`;

await new Promise(r => srv.listen(0, r));
const port = srv.address().port;
let nav;
try { nav = await ouvrirNavigateur({}); }
catch (e) { console.error("ARRET : aucun navigateur utilisable (" + String(e && e.message).slice(0, 90) + ") — cet essai n'a RIEN mesure"); srv.close(); process.exit(2); }
const ctx = await nav.newContext({ viewport: { width: 390, height: 844 }, locale: "fr-BE", serviceWorkers: "block", hasTouch: true });
await ctx.route("**/*", r => r.request().url().startsWith(`http://127.0.0.1:${port}/`) ? r.continue() : r.abort());
await ctx.addInitScript(() => { try { ["magoOnboard", "magoob", "magotuto", "magoCoach"].forEach(function (k) { localStorage.setItem(k, "1"); }); } catch (e) { /* stockage bloque */ } });

const ep = [];
const v = (nom, ok, det) => ep.push([nom, !!ok, det || ""]);
const pg = await ctx.newPage();
const erreurs = [];
pg.on("pageerror", e => erreurs.push(String(e.message).slice(0, 160)));

try {
  /* ─── A. La mesure, sur le banc ───────────────────────────────────────── */
  await pg.goto(`http://127.0.0.1:${port}/banc.html`);
  const m = await pg.evaluate(mesurerCibles, "body");
  const dit = id => m.tous.concat(m.couvertes).filter(x => x.indexOf(id + " ") === 0).join(" | ");
  v("A1 un bouton de 34 px sans zone est compte", /^nu \(/.test(dit("nu")), dit("nu") || "pas compte");
  v("A2 le meme, avec une zone ::before de 44 px, ne l'est plus", dit("zone") === "", dit("zone") || "pas compte");
  v("A3 une zone rognee par une rangee qui defile est comptee (rognee = perdue)", /rogne \(\d+×(3[0-9]) px/.test(dit("rogne")), dit("rogne") || "pas compte");
  v("A4 un champ en lecture seule dans une boite de 50 px : ni lui ni la boite", m.noms.indexOf("lecture") === -1 && dit("boite") === "", "mesures : " + m.noms.join(", "));
  v("A5 un champ de 18 px dans un <label> de 48 px n'est pas compte", dit("champ") === "", dit("champ") || "pas compte");
  v("A6 la croix posee dans ce label garde sa zone a elle (le label ne la mange pas)", dit("croix") === "" && m.noms.indexOf("x") !== -1, dit("croix") || "pas compte");
  v("A7 le meme champ dans une boite qui n'est PAS un label est compte", /^nulabel/.test(dit("nulabel")), dit("nulabel") || "pas compte");
  v("A8 le credit de la carte est hors mesure ; un pin est range a part (« carte »)", m.noms.indexOf("Leaflet") === -1 && m.carte.length === 1, "carte : " + m.carte.join(", "));
  v("A9 une cible recouverte a son centre est comptee « couverte »", /^couvert sous/.test(dit("couvert")), dit("couvert") || "pas compte");
  v("A10 une zone mangee par la voisine est comptee, avec le nom de la voisine", /^mange \(.*arretee par mangeuse/.test(dit("mange")), dit("mange") || "pas compte");

  /* ─── B. Le geste, dans l'app ────────────────────────────────────────── */
  await pg.goto(`http://127.0.0.1:${port}/index.html`);
  const pret = await pg.waitForFunction(() => window.DRINKS && DRINKS.length > 100 && document.querySelector("#cats-home .chip"), null, { timeout: 40000 }).then(() => true, () => false);
  if (!pret) throw new Error("l'accueil ne s'est pas affiche (pas de pastilles de categorie)");
  await pg.waitForTimeout(1500);
  /* Un tap a « dy » pixels AU-DESSUS du bord haut du dessin, au milieu en
     largeur : hors du bouton dessine, dans sa zone. */
  const tapHors = async (sel, cote, d) => {
    const r = await pg.evaluate((sel) => { const e = document.querySelector(sel); if (!e) return null; e.scrollIntoView({ block: "center", inline: "center" }); const b = e.getBoundingClientRect(); return { x: b.left, y: b.top, w: b.width, h: b.height }; }, sel);
    if (!r) return null;
    const x = cote === "gauche" ? r.x - d : cote === "droite" ? r.x + r.w + d : r.x + r.w / 2;
    const y = cote === "haut" ? r.y - d : cote === "bas" ? r.y + r.h + d : r.y + r.h / 2;
    /* Un clic au point exact, et pas touchscreen.tap : Chromium « ajuste »
       un tap vers la cible la plus proche (touch adjustment, actif en mode
       mobile), et le vieux code passait alors cet essai sans aucune zone.
       Safari ne promet pas cet ajustement : on eprouve la zone, pas lui. */
    await pg.mouse.click(x, y);
    return Math.round(Math.min(r.w, r.h));
  };
  /* B1. Une pastille de categorie (34 px) : tap 4 px sous son dessin. */
  const soda = await pg.evaluate(() => { const c = [...document.querySelectorAll("#cats-home .chip")][1]; if (!c) return null; c.id = "essai-chip"; return c.textContent.trim(); });
  const hChip = await tapHors("#essai-chip", "bas", 4);
  await pg.waitForTimeout(300);
  const chipOn = await pg.evaluate(() => { const c = document.getElementById("essai-chip") || [...document.querySelectorAll("#cats-home .chip")].find(x => x.classList.contains("on")); return !!(c && c.classList.contains("on")) || [...document.querySelectorAll("#cats-home .chip.on")].map(x => x.textContent.trim()).join(","); });
  v("B1 pastille « " + soda + " » (" + hChip + " px de haut) : un tap 4 px SOUS son dessin l'allume", chipOn === true, String(chipOn));
  /* B2. L'avatar (40 px) : tap 2 px au-dessus de son dessin -> le profil. */
  await pg.evaluate(() => window.show("home"));
  await pg.waitForTimeout(300);
  const hAv = await tapHors("#s-home .avatar", "haut", 1.5);
  const profil = await pg.waitForFunction(() => { const e = document.querySelector(".screen.on"); return e && e.id === "s-profile"; }, null, { timeout: 4000 }).then(() => true, () => false);
  v("B2 avatar (" + hAv + " px) : un tap 1,5 px au-dessus de son dessin ouvre le profil", profil, await pg.evaluate(() => (document.querySelector(".screen.on") || {}).id));
  /* B3. Le champ de recherche (18 px de haut) : tap dans la boite, 5 px
     au-dessus du champ lui-meme -> le curseur est dans le champ. */
  await pg.evaluate(() => window.navTo("search"));
  await pg.waitForFunction(() => document.getElementById("s-search").classList.contains("on"), null, { timeout: 4000 });
  await pg.evaluate(() => { const q = document.getElementById("q"); q.blur(); });
  await pg.waitForTimeout(300);
  const hQ = await tapHors("#q", "haut", 5);
  await pg.waitForTimeout(200);
  const focus = await pg.evaluate(() => (document.activeElement || {}).id || (document.activeElement || {}).tagName);
  v("B3 champ de recherche (" + hQ + " px) : un tap 5 px au-dessus du champ, dans sa boite, y met le curseur", focus === "q", "focus : " + focus);
  /* B4. La croix « Effacer » (13 px) : tap 12 px a sa droite -> champ vide. */
  /* Le texte est pose par fill, pas tape : B4 ne doit pas dependre de B3
     (sans curseur, la frappe n'irait nulle part et « vide » serait vrai). */
  await pg.fill("#q", "Rockstar");
  await pg.waitForTimeout(700);
  const hX = await tapHors('#s-search [aria-label="Effacer la recherche"]', "bas", 9);
  await pg.waitForTimeout(300);
  const vide = await pg.evaluate(() => document.getElementById("q").value);
  const avantX = "Rockstar";
  v("B4 croix « Effacer » (" + hX + " px) : un tap 9 px sous son dessin vide la recherche", vide === "", "q = « " + vide + " » (avant : « " + avantX + " »)");
  /* B5. La croix de la carte d'exploration (28 px, posee en absolu dans le
     champ « ville ») : tap 7 px sous son dessin -> champ vide. La troisieme
     croix du meme nom : la regle d'Ilias veut toutes les croix, pas deux. */
  await pg.evaluate(() => { window.navTo("home"); window.openExploreMap({}); });
  await pg.waitForTimeout(1200);
  await pg.click("#explore-city-q");
  await pg.keyboard.type("co", { delay: 30 });
  await pg.waitForTimeout(600);
  const hC = await tapHors("#explore-city-clear", "bas", 7);
  await pg.waitForTimeout(300);
  const videC = await pg.evaluate(() => (document.getElementById("explore-city-q") || {}).value);
  v("B5 croix « Effacer » de la carte (" + hC + " px) : un tap 7 px sous son dessin vide le champ", hC != null && videC === "", "champ = « " + videC + " » (avant : « co »)");
  /* B6. Les retours JS : aucune erreur sur tout le geste. */
  v("B6 aucune erreur JavaScript", erreurs.length === 0, erreurs.slice(0, 3).join(" | "));
} catch (e) {
  v("l'essai s'est joue jusqu'au bout", false, String(e && e.message).split("\n")[0].slice(0, 200));
} finally {
  await nav.close().catch(() => {});
  srv.close();
}

console.log("\n44 PX AU DOIGT — la mesure, puis le geste (T-024)\n");
for (const [n, ok, d] of ep) console.log((ok ? "  ok     " : "  ECHEC  ") + n + (d ? "  [" + d + "]" : ""));
const rates = ep.filter(e => !e[1]).length;
console.log("\n" + (rates ? rates + " ECHEC(S) sur " + ep.length : "TOUT VERT : " + ep.length + "/" + ep.length));
process.exit(rates ? 1 : 0);
