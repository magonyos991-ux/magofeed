/* © 2026 Magofeed — Tous droits réservés / All rights reserved.
   Titulaire des droits (mention légale) : Ilias Benabdellah. */
/* ESSAI — « Mes goûts » (retour d'Ilias du 26/12/2026) : toucher Citron faisait
   surgir les suggestions et disparaître le choix des saveurs, sans retour.
   Le compte est joué par un faux serveur en mémoire ; réseau coupé, aucune
   donnée réelle. La confidentialité côté serveur est éprouvée ailleurs
   (functions-a-deployer/tests-regles). */
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join } from "node:path";
import { RACINE } from "./racine.mjs";
import { ouvrirNavigateur } from "./navigateur.mjs";
const R = RACINE, M = { ".html": "text/html", ".css": "text/css", ".js": "text/javascript", ".json": "application/json", ".svg": "image/svg+xml", ".png": "image/png" };
const srv = createServer(async (q, s) => { let u = decodeURIComponent(q.url.split("?")[0]); if (u === "/") u = "/index.html";
  try { const b = await readFile(join(R, u)); s.writeHead(200, { "content-type": M[extname(u)] || "application/octet-stream" }); s.end(b); } catch { s.writeHead(404); s.end(""); } });
await new Promise(r => srv.listen(0, r)); const O = "http://127.0.0.1:" + srv.address().port;
let nav; try { nav = await ouvrirNavigateur({}); } catch (e) { console.error("ARRET : aucun navigateur — rien mesuré"); srv.close(); process.exit(2); }
const etapes = [], erreurs = []; const ok = (n, c, d) => etapes.push([n, !!c, d || ""]);
const ctx = await nav.newContext({ viewport: { width: 390, height: 844 }, locale: "fr-BE", hasTouch: true });
const pg = await ctx.newPage(); pg.on("pageerror", e => erreurs.push(String(e.message).slice(0, 150)));
await pg.route("**/*", r => r.request().url().startsWith(O + "/") ? r.continue() : r.abort());
await pg.addInitScript(() => { ["magoOnboard", "magoob", "magotuto", "magoCoach"].forEach(k => localStorage.setItem(k, "1")); });
const ouvrir = async () => { await pg.goto(O + "/index.html", { waitUntil: "domcontentloaded" }); await pg.waitForFunction(() => window.DRINKS && DRINKS.length > 100 && window.pourToiCalculer && window.renderVitrine, null, { timeout: 40000 }); await pg.waitForTimeout(2000); };
const essai = async (n, f, juge, arg) => { let r; try { r = await pg.evaluate(f, arg); } catch (e) { r = { err: String(e.message).slice(0, 160) }; } let c = false; try { c = !r.err && juge(r); } catch (e) { } ok(n, c, JSON.stringify(r).slice(0, 260)); };
await ouvrir();
await pg.evaluate(() => { window.T = { c: () => document.getElementById("pour-toi-card"), puce: (k, h) => (h || document).querySelector('[data-gout="' + k + '"]').click(), cartes: () => document.querySelectorAll("#pour-toi-card [data-pour-toi]").length, f: () => document.querySelector(".gouts-feuille"), att: ms => new Promise(r => setTimeout(r, ms || 60)) }; });

/* Le cas exact d'Ilias : deux signaux déjà là, une seule saveur suffisait. */
await essai("1. avec deux favoris, toucher Citron ne fait plus disparaître le choix", async () => { favorites.length = 0; DRINKS.filter(d => d.cat !== "Energy" && !d.imp && pourToiSaveurs(d.id).length).slice(0, 2).forEach(d => favorites.push(d.id)); renderPourToi();
  T.puce("citron", T.c()); await T.att(); T.puce("mangue", T.c()); await T.att(); return { cartes: T.cartes(), on: T.c().querySelectorAll(".vt-gout.on").length, stock: localStorage.getItem("magoGouts") }; }, r => r.cartes === 0 && r.on === 2 && !r.stock);
await essai("2. un redessin de l'accueil garde les saveurs cochées", () => { renderPourToi(); return { on: [...T.c().querySelectorAll(".vt-gout.on")].map(e => e.dataset.gout).sort() }; }, r => r.on.join() === "citron,mangue");
await essai("3. « Enregistrer mes goûts » : enregistré, et les suggestions arrivent", async () => { const b = T.c().querySelector("[data-gouts-ok]"), t = b.textContent; b.click(); await T.att(); return { t, cartes: T.cartes(), stock: JSON.parse(localStorage.getItem("magoGouts")).sort() }; }, r => r.t === "Enregistrer mes goûts" && r.cartes > 2 && r.stock.join() === "citron,mangue");
await essai("4. « Mes goûts » reste à côté de « Pour toi », touchable sur 44 px", () => { const b = T.c().querySelector(".pt-gouts"), a = getComputedStyle(b, "::after"), t = b.parentNode.firstChild.getBoundingClientRect(), r = b.getBoundingClientRect(); return { t: b.textContent, h: parseFloat(a.height), ligne: Math.abs((t.top + t.bottom) - (r.top + r.bottom)) < 6 && r.left > t.right }; }, r => r.t === "Mes goûts" && r.h >= 44 && r.ligne);
await essai("5. la feuille montre les 30 saveurs, celles choisies cochées, bouton visible sans défiler", async () => { T.c().querySelector(".pt-gouts").click(); await T.att(400); const f = T.f(), k = f.querySelector('[data-gouts="ok"]').getBoundingClientRect(); return { n: f.querySelectorAll("[data-gout]").length, on: f.querySelectorAll(".vt-gout.on").length, bas: k.bottom <= innerHeight && k.top > 0, inactif: f.querySelector('[data-gouts="ok"]').disabled }; }, r => r.n === 30 && r.on === 2 && r.bas && r.inactif);
await essai("6. fermer sans enregistrer ne change rien", async () => { T.puce("coco", T.f()); T.f().querySelector('[data-gouts="fermer"]').click(); await T.att(); return { f: !!T.f(), stock: JSON.parse(localStorage.getItem("magoGouts")).length }; }, r => !r.f && r.stock === 2);
await essai("7. ajouter et retirer, puis enregistrer", async () => { vtOuvrirGouts(); T.puce("citron", T.f()); T.puce("coco", T.f()); T.puce("vanille", T.f()); const n = T.f().querySelector("[data-gouts-n]").textContent; T.f().querySelector('[data-gouts="ok"]').click(); await T.att(); return { n, f: !!T.f(), stock: JSON.parse(localStorage.getItem("magoGouts")).sort().join() }; }, r => r.n === "3 saveurs choisies" && !r.f && r.stock === "coco,mangue,vanille");
await essai("8. la phrase ne cite que ce qui a servi", () => { const t = () => T.c().children[0].children[1].textContent, o = {}; o.a = t(); favorites.length = 0; renderPourToi(); o.b = t(); userRatings[DRINKS[5].id] = 4; renderPourToi(); o.c = t(); delete userRatings[DRINKS[5].id]; return o; }, r => /saveurs préférées et tes favoris$/.test(r.a) && /tes saveurs préférées$/.test(r.b) && /saveurs préférées et tes notes$/.test(r.c));
await ouvrir();
await essai("9. app fermée puis rouverte : les goûts sont là", () => ({ s: vtGouts().sort().join(), cartes: document.querySelectorAll("#pour-toi-card [data-pour-toi]").length }), r => r.s === "coco,mangue,vanille" && r.cartes > 2);

/* trois points */
await essai("10. ••• puis « Pas pour moi » : la boisson part, et on peut annuler", async () => { const att = ms => new Promise(r => setTimeout(r, ms)), c = document.querySelector("#pour-toi-card [data-pour-toi]"), id = c.dataset.pourToi, b = c.querySelector(".vt-pt-plus"), z = b.getBoundingClientRect(); b.click(); await att(100);
  const g = document.querySelector('.vt-feuille [data-vt-geste="pas"]'), txt = g.textContent; g.click(); await att(100); const parti = !document.querySelector('[data-pour-toi="' + id + '"]'), lien = !!document.querySelector("[data-vt-masquees]"); document.querySelector(".vt-toast button").click(); await att(100);
  return { z: [z.width, z.height], txt, parti, lien, fiche: !!document.querySelector("#s-results.on"), revenue: !!document.querySelector('[data-pour-toi="' + id + '"]') }; }, r => r.z[0] >= 44 && r.z[1] >= 44 && /Pas pour moi/.test(r.txt) && r.parti && r.lien && !r.fiche && r.revenue);

/* Un VRAI doigt, sur une carte qui a une VRAIE photo : l'essai 10 appelle
   .click() et ne voyait pas la photo passer devant le bouton pendant l'appui. */
{ const png = await readFile(join(R, "icons", "icon-192.png")).catch(() => readFile(join(R, "icon-192.png")));
  await pg.route("**/images.openfoodfacts.org/**", r => r.fulfill({ status: 200, contentType: "image/png", headers: { "access-control-allow-origin": "*" }, body: png }));
  await pg.evaluate(() => { renderPourToi(); document.getElementById("pour-toi-card").scrollIntoView({ block: "center" }); }); await pg.waitForTimeout(1500);
  const photo = pg.locator("#pour-toi-card .vt-pt:has(img[data-cadre])"); const n = await photo.count(); let vu = "";
  try { await photo.first().locator(".vt-pt-plus").click({ timeout: 4000 }); await pg.waitForTimeout(300); vu = await pg.evaluate(() => document.querySelector(".vt-feuille") ? "menu" : "rien"); } catch (e) { vu = "bloqué par la photo"; }
  await pg.evaluate(() => vtFermerFeuille()); ok("10b. appuyer sur ••• d'une carte avec photo ouvre bien le menu", n > 0 && vu === "menu", n + " photo(s), " + vu); }

/* fusion */
await essai("11. téléphone ou compte : le bon gagne", () => { const F = goutsFusion, j = x => x.saveurs.slice().sort().join() + (x.pousser ? "+" : ""); return {
  sansCompte: j(F(["coco"], {}, { saveurs: ["mangue"], at: 5 }, "A")), localRecent: j(F(["coco"], { at: 9, uid: "A" }, { saveurs: ["mangue"], at: 5 }, "A")), videRecent: j(F([], { at: 9, uid: "A" }, { saveurs: ["mangue"], at: 5 }, "A")),
  compteRecent: j(F(["coco"], { at: 3, uid: "A" }, { saveurs: ["mangue"], at: 5 }, "A")), autre: j(F(["coco"], { at: 9, uid: "A" }, { saveurs: ["mangue"], at: 5 }, "B")), autreVide: j(F(["coco"], { at: 9, uid: "A" }, null, "B")), premier: j(F(["coco"], {}, null, "A")), neuf: j(F([], {}, null, "A")), sale: j(F([], {}, { saveurs: ["mangue", "<b>", 4, "constructor", "mangue"], at: 1 }, "A")) }; },
  r => r.sansCompte === "coco,mangue+" && r.localRecent === "coco+" && r.videRecent === "+" && r.compteRecent === "mangue" && r.autre === "mangue" && r.autreVide === "" && r.premier === "coco+" && r.neuf === "" && r.sale === "mangue");
await essai("12. compte : un choix part au serveur, un autre téléphone le retrouve", async () => { const att = ms => new Promise(r => setTimeout(r, ms || 80)), S = window.S = { A: { saveurs: ["litchi"], at: 1 } }; window.U = "A"; window.fbCompteReel = () => U; window.fbChargerGouts = async u => S[u] || null; window.fbEnregistrerGouts = async (u, s, at) => { S[u] = { saveurs: s.slice(), at }; };
  await vtGoutsSynchro(); const union = S.A.saveurs.slice().sort().join(); vtOuvrirGouts(); const dit = document.querySelector(".gouts-feuille").textContent; vtGoutsEnregistrer(["melon"]); await att(); const pousse = S.A.saveurs.join();
  localStorage.removeItem("magoGouts"); localStorage.removeItem("magoGoutsInfo"); await vtGoutsSynchro(); return { union, dit: /et dans ton compte/.test(dit), pousse, neuf: vtGouts().join() }; }, r => r.union === "coco,litchi,mangue,vanille" && r.dit && r.pousse === "melon" && r.neuf === "melon");
await essai("13. un autre compte sur le même téléphone : rien ne se mélange", async () => { U = "B"; await vtGoutsSynchro(); const b = vtGouts().join(), sb = S.B || null; U = "A"; await vtGoutsSynchro(); return { b, sb, a: vtGouts().join() }; }, r => r.b === "" && !r.sb && r.a === "melon");
await essai("14. panne réseau : le choix reste ici, l'écran ne prétend pas l'avoir envoyé, puis il part", async () => { const v = window.fbEnregistrerGouts; window.fbEnregistrerGouts = async () => { throw new Error("coupé"); }; vtGoutsEnregistrer(["melon", "the"]); await new Promise(r => setTimeout(r, 80)); vtOuvrirGouts(); const t = document.querySelector(".gouts-feuille").textContent; document.querySelector('[data-gouts="fermer"]').click(); const avant = S.A.saveurs.length, ici = vtGouts().length;
  window.fbEnregistrerGouts = v; window.dispatchEvent(new Event("online")); await new Promise(r => setTimeout(r, 80)); return { ici, avant, honnete: /dès que possible/.test(t) && !/et dans ton compte/.test(t), apres: S.A.saveurs.length }; }, r => r.ici === 2 && r.avant === 1 && r.honnete && r.apres === 2);
await essai("15. réinitialiser puis enregistrer : zéro saveur, ici et dans le compte, le choix revient", async () => { vtOuvrirGouts(); const f = document.querySelector(".gouts-feuille"); f.querySelector('[data-gouts="zero"]').click(); const encore = vtGouts().length; f.querySelector('[data-gouts="ok"]').click(); await new Promise(r => setTimeout(r, 100)); return { encore, ici: vtGouts().length, la: S.A.saveurs.length, choix: document.querySelectorAll("#pour-toi-card .vt-gout").length }; }, r => r.encore === 2 && r.ici === 0 && r.la === 0 && r.choix === 12);
await essai("15b. favoris : ceux d'avant le compte le rejoignent, un retrait suit, un autre compte ne les reçoit pas", async () => { const att = ms => new Promise(r => setTimeout(r, ms || 80)), F = { A: { ids: [DRINKS[9].id], at: 1 } }, d = DRINKS.slice(3, 5).map(x => x.id); window.fbChargerFavoris = async u => F[u] || null; window.fbEnregistrerFavoris = async (u, ids, at) => { F[u] = { ids: ids.slice(), at }; };
  U = null; localStorage.removeItem("magoFavsInfo"); favorites.length = 0; d.forEach(i => favorites.push(i)); const ref = favorites; U = "A"; await persoFavorisSynchro(); const union = F.A.ids.length, meme = ref === favorites && favorites.length === 3;
  const c = document.createElement("div"); document.body.appendChild(c); toggleFav(d[0], c); c.remove(); await att(1300); const retrait = F.A.ids.length;
  U = "B"; await persoFavorisSynchro(); const b = favorites.length, fb = F.B || null; U = "A"; await persoFavorisSynchro(); return { union, meme, retrait, b, fb, retour: favorites.length }; }, r => r.union === 3 && r.meme && r.retrait === 2 && r.b === 0 && !r.fb && r.retour === 2);
await essai("15c. Paramètres : l'initiale du pseudo se lit (elle était claire sur fond clair)", () => { applyPseudoDisplays(); const e = document.querySelector("#avatar-initials > *"); return { fond: e ? getComputedStyle(e).backgroundColor : "aucun" }; }, r => /^rgb\(/.test(r.fond));
await essai("16. en allemand, rien ne reste en français", async () => { setLang("de"); await new Promise(r => setTimeout(r, 500)); vtOuvrirGouts(); const t = document.querySelector(".gouts-feuille").textContent + T0(); function T0() { return document.getElementById("pour-toi-card").textContent; } document.querySelector('[data-gouts="fermer"]').click(); return { t }; }, r => !/goûts|saveur|Choisi|téléphone|Réinit/.test(r.t) && /Geschmack/.test(r.t));
ok("17. aucune erreur JavaScript", erreurs.length === 0, erreurs.join(" | "));
await ctx.close(); await nav.close(); srv.close();
let tout = true; for (const [n, c, d] of etapes) { console.log((c ? "  ok    " : "  ECHEC ") + n + (d ? "  — " + d : "")); if (!c) tout = false; }
console.log(tout ? "\nTOUT EST CONFORME" : "\nECHEC"); process.exit(tout ? 0 : 1);
