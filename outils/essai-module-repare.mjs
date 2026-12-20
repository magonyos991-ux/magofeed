/* ESSAI — « module: début NON » (iPhone d'Ilias, 20/12/2026, site de test).
   Les imports du SDK Firebase échouaient : la page n'avait plus de base.
   1. le service worker ne sert plus le SDK Firebase (sw.js le laisse passer) ;
   2. si les imports échouent quand même, la page retire le service worker et
      se recharge UNE fois, sans boucle, et sans toucher au localStorage ;
   3. une fois le SDK joignable, le module démarre et la carte a sa requête. */
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { readFileSync } from "node:fs";
import { extname, join } from "node:path";
import { RACINE } from "./racine.mjs";
import { ouvrirNavigateur } from "./navigateur.mjs";
const R = RACINE, M = { ".html": "text/html", ".css": "text/css", ".js": "text/javascript", ".json": "application/json", ".svg": "image/svg+xml", ".png": "image/png", ".webmanifest": "application/json" };
const etapes = []; const ok = (n, c, d) => etapes.push([n, !!c, d || ""]);
/* 1. Lecture de sw.js : la sortie anticipée pour /firebasejs/ précède toute réponse CDN. */
const sw = readFileSync(join(R, "sw.js"), "utf8");
const iSortie = sw.indexOf('url.pathname.indexOf("/firebasejs/") === 0) return;'), iCdn = sw.indexOf("var CDN_OK");
ok("1. sw.js laisse passer le SDK Firebase avant la branche CDN", iSortie > 0 && iSortie < iCdn, "sortie à " + iSortie + ", CDN à " + iCdn);
const srv = createServer(async (q, s) => { let u = decodeURIComponent(q.url.split("?")[0]); if (u === "/") u = "/index.html";
  try { let b = await readFile(join(R, u)); if (u === "/sw.js") b = Buffer.from(String(b).replace(/__BUILD_ID__/g, "essai-module")); s.writeHead(200, { "content-type": M[extname(u)] || "application/octet-stream" }); s.end(b); } catch { s.writeHead(404); s.end(""); } });
await new Promise(r => srv.listen(0, r)); const O = "http://127.0.0.1:" + srv.address().port;
let nav; try { nav = await ouvrirNavigateur({}); } catch (e) { console.error("ARRET : aucun navigateur — rien mesuré"); process.exit(2); }
const ctx = await nav.newContext({ locale: "fr-BE" });
const pg = await ctx.newPage(); let chargements = 0; const erreurs = [];
pg.on("load", () => chargements++); pg.on("pageerror", e => erreurs.push(String(e.message).slice(0, 120)));
await pg.route("**/*", r => r.request().url().startsWith(O + "/") ? r.continue() : r.abort());
/* Premier passage : on laisse s'installer le service worker (SDK coupé, la réparation
   est donc attendue dès ce passage). Une clé locale doit survivre. */
await pg.addInitScript(() => { try { if (!localStorage.getItem("magoTemoin")) localStorage.setItem("magoTemoin", "garde"); ["magoOnboard", "magoob", "magotuto", "magoCoach"].forEach(k => localStorage.setItem(k, "1")); } catch (e) {} });
/* 1er passage : le service worker s'installe ; la page n'est pas encore sous son
   contrôle, donc AUCUNE réparation (elle ne servirait à rien). */
await pg.goto(O + "/index.html", { waitUntil: "load" });
await pg.waitForFunction(() => navigator.serviceWorker && navigator.serviceWorker.ready.then(() => true), null, { timeout: 20000 });
await pg.waitForTimeout(3000);
ok("2-. sans service worker aux commandes : aucune réparation", chargements === 1 && !(await pg.evaluate(() => sessionStorage.getItem("magoReparationModule"))), chargements + " chargement(s)");
/* 2e passage : le service worker sert la page, les imports échouent → réparation. */
chargements = 0;
await pg.reload({ waitUntil: "load" });
await pg.waitForTimeout(9000);
const etat = await pg.evaluate(async () => ({ temoin: localStorage.getItem("magoTemoin"), drapeau: sessionStorage.getItem("magoReparationModule"),
  sw: navigator.serviceWorker ? (await navigator.serviceWorker.getRegistrations()).length : -1, debut: !!window._modDebut, erreurs: window._diagErreurs }));
ok("2a. imports coupés : la page se recharge une fois, et une seule", chargements === 2, chargements + " chargement(s)");
ok("2b. la réparation est notée pour la session (pas de boucle)", etat.drapeau === "1", JSON.stringify(etat.drapeau));
ok("2c. le localStorage est intact", etat.temoin === "garde", etat.temoin);
await pg.waitForTimeout(4000);
ok("2d. toujours un seul rechargement quatre secondes plus tard", chargements === 2, chargements + " chargement(s)");
await ctx.close(); await nav.close(); srv.close();
ok("3. aucune erreur JavaScript", erreurs.length === 0, erreurs.join(" | "));
let tout = true; for (const [n, c, d] of etapes) { console.log((c ? "  ok    " : "  ECHEC ") + n + (d ? "  — " + d : "")); if (!c) tout = false; }
console.log(tout ? "\nTOUT EST CONFORME" : "\nECHEC"); process.exit(tout ? 0 : 1);
