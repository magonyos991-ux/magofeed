/* ══ UN ESSAI NE LAISSE PAS NAITRE LE SERVICE WORKER SANS LE DEMANDER (T-008) ══
   POURQUOI CET ESSAI EXISTE. Presque tous les essais ferment l'exterieur avec
   pg.route("**" + "/*", abort). Or page.route ne voit PAS les requetes qu'un
   service worker fait : une fois sw.js aux commandes, les vignettes et les
   bibliotheques repartent par lui, et l'essai croit tout refuser.

   MESURE DU 21/12/2026, un mandataire compteur devant chaque essai, deux
   passages (service worker libre, puis bloque) : 37 essais et le controle avant
   mise en ligne le laissaient naitre, et 13 d'entre eux (plus essai-retour,
   qui laisse le reseau ouvert expres) tentaient alors de vraies requetes vers
   images.openfoodfacts.org, cdnjs.cloudflare.com ou une tuile de carte
   (jusqu'a 272 pour essai-recherche-rendu). Bloque : ces sorties-la tombent a
   zero, et aucun essai ne change de verdict, sauf les deux qui ont besoin du
   service worker (essai-amorcage, essai-service-worker).

   LA REGLE vit dans outils/navigateur.mjs : ouvrirNavigateur le bloque par
   defaut ; un essai qui en a besoin ecrit serviceWorkers: "allow", et
   controle-deploiement.mjs tient la liste exacte de ceux-la.

   CE QUI EST JOUE ICI. La vraie app, un mandataire qui compte ce qui sort et
   le refuse (rien n'atteint Internet), trois facons d'ouvrir une page :
     1. nav.newContext()  — aucun service worker, aucune sortie ;
     2. nav.newPage()     — pareil : c'est l'autre porte d'entree ;
     3. newContext avec « allow » — il DOIT naitre et ses requetes DOIVENT
        echapper a page.route. Sans cette scene, les deux premieres seraient
        vertes aussi le jour ou sw.js ne s'enregistre plus du tout.

   node outils/essai-sans-service-worker.mjs */
import { createServer, request } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join } from "node:path";
import { RACINE as R } from "./racine.mjs";
import { ouvrirNavigateur } from "./navigateur.mjs";

const M = { ".html": "text/html", ".css": "text/css", ".js": "text/javascript", ".json": "application/json", ".svg": "image/svg+xml", ".png": "image/png" };
const srv = createServer(async (q, s) => {
  let u = decodeURIComponent(q.url.split("?")[0]); if (u === "/") u = "/index.html";
  try { const b = await readFile(join(R, u)); s.writeHead(200, { "content-type": M[extname(u)] || "application/octet-stream" }); s.end(b); }
  catch { s.writeHead(404); s.end(""); }
});
await new Promise((r) => srv.listen(0, "127.0.0.1", r));
const APP = `http://127.0.0.1:${srv.address().port}/index.html`;

/* LE MANDATAIRE COMPTEUR. Tout le navigateur passe par lui, page et service
   worker : c'est le seul endroit d'ou l'on voit vraiment ce qui sort. Il fait
   suivre le serveur local lui-meme, au lieu de compter sur une option
   « bypass » : celle-ci n'est pas respectee partout (essai-service-worker,
   rouge sur GitHub le 20/12 pour cette raison). Tout le reste est note, et
   refuse. */
let sorties = [];
const mandataire = createServer((q, s) => {
  let u; try { u = new URL(q.url); } catch { s.writeHead(400); s.end(); return; }
  if (u.hostname !== "127.0.0.1") { sorties.push(u.hostname); s.writeHead(502); s.end(); return; }
  const p = request(u, { method: q.method, headers: q.headers }, (r) => { s.writeHead(r.statusCode, r.headers); r.pipe(s); });
  p.on("error", () => { try { s.writeHead(502); s.end(); } catch { /* deja parti */ } });
  q.pipe(p);
});
mandataire.on("connect", (q, s) => {
  sorties.push(q.url.replace(/:\d+$/, ""));
  s.on("error", () => { /* le navigateur a raccroche */ });
  s.end("HTTP/1.1 502 Refuse\r\n\r\n");
});
await new Promise((r) => mandataire.listen(0, "127.0.0.1", r));

let nav;
try { nav = await ouvrirNavigateur({ proxy: { server: `http://127.0.0.1:${mandataire.address().port}` } }); }
catch (e) {
  console.error("ARRET : aucun navigateur utilisable (" + String(e && e.message).slice(0, 90) + ") — cet essai n'a RIEN mesure");
  process.exit(2);
}

let echecs = 0;
function controle(ok, quoi, detail) {
  console.log(`  ${ok ? "ok   " : "ECHEC"} ${quoi}${detail ? "   " + detail : ""}`);
  if (!ok) echecs++;
}

/* Les deux familles d'hotes que sw.js reprend a son compte. On les demande a
   la main plutot que d'attendre que l'app affiche une vignette : la scene ne
   depend plus de ce que l'accueil montre ce jour-la. On ne juge qu'eux : le
   navigateur a son propre bavardage (accounts.google.com), qui n'est pas
   l'affaire de l'app. */
const TEMOINS = ["images.openfoodfacts.org", "cdnjs.cloudflare.com"];

async function jouer(ouvrirPage, attendreControle) {
  const pg = await ouvrirPage();
  let refusees = 0;
  await pg.route("**/*", (r) => {
    if (r.request().url().startsWith("http://127.0.0.1:")) return r.continue();
    refusees++; return r.abort();
  });
  await pg.addInitScript(() => { try { for (const k of ["magoOnboard", "magoob", "magotuto", "magoCoach"]) localStorage.setItem(k, "1"); } catch (e) { /* page vide */ } });
  await pg.goto(APP, { waitUntil: "load", timeout: 60000 });
  await pg.waitForFunction(() => !!window.DRINKS, undefined, { timeout: 60000 });
  /* Laisser au service worker le temps de prendre la main. Quand on l'attend,
     on l'attend vraiment ; quand on dit qu'il ne viendra pas, on lui laisse
     six secondes (mesure ici : la main prise en moins d'une seconde). */
  const aux = await pg.waitForFunction(() => !!(navigator.serviceWorker && navigator.serviceWorker.controller),
    undefined, { timeout: attendreControle ? 45000 : 6000, polling: 200 }).then(() => true, () => false);
  sorties = [];
  const avant = refusees;
  await pg.evaluate((hotes) => Promise.all(hotes.map((h, i) => new Promise((fini) => {
    const e = document.createElement(i ? "script" : "img");
    e.onload = e.onerror = () => fini();
    e.src = "https://" + h + "/essai-t008/" + (i ? "x.js" : "x.jpg");
    document.body.appendChild(e);
  }))), TEMOINS);
  const inscrits = await pg.evaluate(async () => {
    try { return (await navigator.serviceWorker.getRegistrations()).length; } catch (e) { return 0; }
  });
  const dehors = TEMOINS.filter((h) => sorties.includes(h));
  const vues = refusees - avant;
  await pg.context().close();
  return { aux, inscrits, dehors, vues };
}

const dire = (m) => `(aux commandes : ${m.aux ? "oui" : "non"}, enregistres : ${m.inscrits}, sorties : ${m.dehors.join(" + ") || "aucune"}, refusees par la page : ${m.vues})`;
for (const [nom, ouvrir] of [
  ["nav.newContext()", async () => (await nav.newContext({ viewport: { width: 390, height: 844 }, locale: "fr-BE" })).newPage()],
  ["nav.newPage()", () => nav.newPage({ viewport: { width: 390, height: 844 }, locale: "fr-BE" })]
]) {
  const m = await jouer(ouvrir, false);
  controle(!m.aux && m.inscrits === 0, nom + " : le service worker ne nait pas", dire(m));
  controle(m.dehors.length === 0 && m.vues >= TEMOINS.length, nom + " : tout ce qui part vers l'exterieur est vu et refuse par page.route", dire(m));
}
const libre = await jouer(async () => (await nav.newContext({ viewport: { width: 390, height: 844 }, locale: "fr-BE", serviceWorkers: "allow" })).newPage(), true);
controle(libre.aux && libre.inscrits === 1, "avec « allow », il nait et prend la main", dire(libre));
controle(libre.dehors.length === TEMOINS.length, "avec « allow », ses requetes echappent bien a page.route (l'essai sait voir une fuite)", dire(libre));

await nav.close(); srv.close(); mandataire.close();
if (echecs) { console.log(`\n  ${echecs} CONTROLE(S) EN ECHEC`); process.exit(1); }
console.log("\n  tout est en ordre");
process.exit(0);
