/* ══ UN MESSAGE A TROU NE SE TRADUIT PAS EN BLOC ════════════════════════════
   TROUVE PAR L'AUDIT DU 11/12/2026, pas par un utilisateur.

   deleteAccount() affichait, quand un document avait resiste a l'effacement :
     toast("Compte supprimé — " + r.restes + " donnée(s) à retirer, écris-moi")
   toast() traduit son texte avec tr(), qui cherche la phrase ENTIERE dans la
   table. Cette phrase n'existe jamais telle quelle — il y a un nombre au
   milieu — donc elle restait en francais dans les neuf autres langues. Et sur
   l'ecran le plus sensible de l'app : celui ou l'on efface ses donnees.

   Pourquoi aucun garde-fou ne l'a vu : les deux MORCEAUX (« Compte supprimé — »
   et « donnée(s) à retirer, écris-moi ») sont dans data/textes.js.
   francais-restant.mjs les y trouve et les croit traduits. Ils le sont — mais
   le code les colle AVANT de traduire, si bien que la traduction ne sert pas.

   Deux epreuves :
     A. EN VRAI : l'app en anglais, fbDeleteAccount simule (aucun reseau, aucun
        compte touche) qui rend { restes: 2 }. Le toast ne doit contenir aucun
        mot francais, et doit contenir le nombre 2.
     B. LA FAMILLE : on compte, avec un vrai analyseur (acorn), les appels a
        toast() dont l'argument colle du texte francais a une variable hors de
        tr()/trh(). Ce nombre a un CRAN : il ne peut que baisser. Beaucoup sont
        dans l'ecran d'administration (Ilias seul, en francais : voulu) ; le
        cran n'empeche pas qu'ils existent, il empeche qu'on en ajoute.
   Code 0 = vert ; 1 = rouge ; 2 = rien mesure (pas de navigateur). */
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join } from "node:path";
import { parse } from "acorn";
import { RACINE } from "./racine.mjs";
import { ouvrirNavigateur } from "./navigateur.mjs";
import { texteApp } from "./source-app.mjs";

const R = RACINE;
/* Le cran : mesure le 11/12/2026 APRES le correctif de deleteAccount.
   Le baisser quand on en traduit d'autres ; ne jamais le monter. */
const CRAN_TOAST_A_TROUS = 94;

const echecs = [];
const ok = (cond, nom, detail = "") => { console.log(`${cond ? "ok  " : "NON "} ${nom}${detail ? " — " + detail : ""}`); if (!cond) echecs.push(nom); };

/* ── B. la famille, dans la source ─────────────────────────────────────── */
const html = texteApp();
const blocs = [...html.matchAll(/<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/gi)].map(m => m[1]);
const FRANCAIS = /[a-zàâçéèêëîïôûùüÿœ]{3,}/i;
let aTrous = 0; const exemples = [];
function contientTexteColle(n, dansTr) {
  if (!n || typeof n !== "object") return false;
  if (n.type === "CallExpression" && n.callee && /^(tr|trh|_tr)$/.test(n.callee.name || "")) return false;
  if (n.type === "BinaryExpression" && n.operator === "+") {
    const lit = [n.left, n.right].some(c => c.type === "Literal" && typeof c.value === "string" && FRANCAIS.test(c.value));
    const variable = [n.left, n.right].some(c => !(c.type === "Literal"));
    if (lit && variable && !dansTr) return true;
  }
  for (const k of Object.keys(n)) {
    if (k === "loc" || k === "start" || k === "end") continue;
    const v = n[k];
    if (Array.isArray(v) ? v.some(x => contientTexteColle(x, dansTr)) : (v && typeof v.type === "string" && contientTexteColle(v, dansTr))) return true;
  }
  return false;
}
function visiter(n) {
  if (!n || typeof n !== "object") return;
  if (n.type === "CallExpression" && n.callee && n.callee.name === "toast" && n.arguments[0] && contientTexteColle(n.arguments[0], false)) {
    aTrous++; if (exemples.length < 3) exemples.push(n.loc ? "ligne " + n.loc.start.line : "?");
  }
  for (const k of Object.keys(n)) { const v = n[k]; if (Array.isArray(v)) v.forEach(visiter); else if (v && typeof v.type === "string") visiter(v); }
}
let analyses = 0;
for (const b of blocs) { try { visiter(parse(b, { ecmaVersion: "latest", sourceType: "script", locations: true })); analyses++; } catch { /* bloc non JS (JSON, modele) */ } }
ok(analyses > 0, "la source a ete analysee", analyses + " bloc(s)");
ok(aTrous <= CRAN_TOAST_A_TROUS, "toast() a texte francais colle : sous le cran", `${aTrous} (cran ${CRAN_TOAST_A_TROUS})`);
if (aTrous < CRAN_TOAST_A_TROUS) console.log(`     -> il en reste ${aTrous} : baisser CRAN_TOAST_A_TROUS a ${aTrous}`);
const corpsSuppr = (/function deleteAccount\([\s\S]*?\n\}/.exec(html) || [""])[0];
ok(corpsSuppr.length > 0 && !/toast\([^;]*"Compte supprim[^"]*"\s*\+/.test(corpsSuppr), "deleteAccount ne colle plus de texte avant traduction");

/* ── A. en vrai, dans l'app, en anglais ────────────────────────────────── */
const M = { ".html": "text/html", ".css": "text/css", ".js": "text/javascript", ".json": "application/json", ".svg": "image/svg+xml", ".png": "image/png" };
const srv = createServer(async (q, s) => { let u = decodeURIComponent(q.url.split("?")[0]); if (u === "/") u = "/index.html";
  try { const b = await readFile(join(R, u)); s.writeHead(200, { "content-type": M[extname(u)] || "application/octet-stream" }); s.end(b); } catch { s.writeHead(404); s.end(""); } });
await new Promise(r => srv.listen(0, r)); const port = srv.address().port;
let nav;
try { nav = await ouvrirNavigateur({}); }
catch (e) { console.error("ARRET : aucun navigateur utilisable (" + String(e && e.message).slice(0, 90) + ") — epreuve A non mesuree"); srv.close(); process.exit(2); }
/* serviceWorkers: "block" : les requetes d'un service worker echappent a
   page.route. Sans cette ligne, un service worker actif echappait a la
   coupure ; avec elle, il ne peut plus naitre, et « aucun reseau » est vrai
   par construction. Releve par le controle independant du 11/12 (sa premiere
   mesure, par le proxy, melangeait d'autres essais : aucune fuite n'a ete
   prouvee, seulement la possibilite). */
const ctx = await nav.newContext({ viewport: { width: 390, height: 844 }, locale: "en-GB", serviceWorkers: "block" });
const pg = await ctx.newPage();
const erreurs = []; pg.on("pageerror", e => erreurs.push(String(e.message).slice(0, 140)));
/* Aucun reseau : la suppression est SIMULEE, aucun compte n'existe ni n'est touche. */
await pg.route("**/*", r => r.request().url().startsWith(`http://127.0.0.1:${port}/`) ? r.continue() : r.abort());
await pg.addInitScript(() => { try { ["magoOnboard", "magoob", "magotuto", "magoCoach"].forEach(k => localStorage.setItem(k, "1")); } catch (e) { /* stockage refuse */ } });
await pg.goto(`http://127.0.0.1:${port}/index.html`);
await pg.waitForFunction(() => window.DRINKS && DRINKS.length > 100 && typeof deleteAccount === "function", { timeout: 40000 });
const vu = await pg.evaluate(async () => {
  curLang = "en";
  /* La page se recharge 2,6 s apres le toast : on la retient, on lit avant. */
  window.setTimeout = (function (st) { return function (f, d) { return d >= 1000 ? 0 : st(f, d); }; })(window.setTimeout);
  window.fbDeleteAccount = function () { return Promise.resolve({ restes: 2 }); };
  deleteAccount("mot-de-passe-factice");
  await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
  await Promise.resolve();
  return document.getElementById("toast").textContent;
});
ok(/\b2\b/.test(vu), "le toast porte le nombre de donnees restantes", JSON.stringify(vu));
ok(!/supprim|donn[ée]e|écris|retirer/i.test(vu), "en anglais, le toast n'a aucun mot francais", JSON.stringify(vu));
ok(/deleted/i.test(vu), "en anglais, le toast dit « deleted »");
ok(erreurs.length === 0, "aucune erreur JavaScript", erreurs.join(" | "));
await nav.close(); srv.close();
console.log(echecs.length ? `\nROUGE : ${echecs.length} epreuve(s)` : "\nVERT");
process.exit(echecs.length ? 1 : 0);
