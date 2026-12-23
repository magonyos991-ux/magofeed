/* ESSAI — Toute image de boisson s'agrandit au toucher (Ilias, 23/12/2026 :
   « partout si y a une image et qu'on appuie dessus c'est censé l'agrandir »),
   et la vignette de la carte n'est plus jamais un carré blanc. On exige :
   1. une image de boisson posée n'importe où (drinkIconHTML) ouvre la visionneuse ;
   2. toucher l'image n'ouvre PAS ce que la carte autour aurait ouvert ;
   3. la croix referme la visionneuse ;
   4. la photo d'une découverte (hors catalogue) s'agrandit aussi ;
   5. une tuile de saveur reste un bouton de saveur (pas de zoom) ;
   6. carte ouverte sur une boisson sans boisson sélectionnée (cas du scan) :
      la vignette montre la boisson et s'agrandit ;
   7. les images de l'accueil Vitrine portent le repère ;
   9. deux doigts grossissent la photo, et le lâcher ne ferme pas ;
  10. un tap sur la photo grossie la ramène à sa taille, sans fermer ;
  11. un petit glissement vers le bas : la photo revient ;
  12. un vrai glissement vers le bas ferme la visionneuse ;
   8. zéro erreur JavaScript. */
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
const etapes = []; const ok = (n, c, d) => etapes.push([n, !!c, d || ""]); const erreurs = [];
const ctx = await nav.newContext({ viewport: { width: 390, height: 844 }, locale: "fr-BE", hasTouch: true });
const pg = await ctx.newPage(); pg.on("pageerror", e => erreurs.push(String(e.message).slice(0, 150)));
await pg.route("**/*", r => r.request().url().startsWith(O + "/") ? r.continue() : r.abort());
await pg.addInitScript(() => { ["magoOnboard", "magoob", "magotuto", "magoCoach"].forEach(k => localStorage.setItem(k, "1")); });
await pg.goto(O + "/index.html", { waitUntil: "domcontentloaded" });
await pg.waitForFunction(() => window.DRINKS && DRINKS.length > 100 && typeof _peindreImage === "function", null, { timeout: 40000 });
await pg.waitForFunction(() => typeof openDrinkZoom === "function" && typeof drinkIconHTML === "function", null, { timeout: 40000 });
await pg.waitForTimeout(1500);
const ouvert = () => pg.evaluate(() => { const o = document.getElementById("img-zoom"); return !!o && getComputedStyle(o).display !== "none"; });
const fermer = async () => { await pg.evaluate(() => { try { closeDrinkZoom(); } catch (e) {} }); await pg.waitForTimeout(500); };
// 1-2 : une image dans une carte cliquable quelconque
await pg.evaluate(() => {
  const d = DRINKS[5]; window._carteOuverte = 0;
  const c = document.createElement("div"); c.id = "essai-carte"; c.style.cssText = "position:fixed;left:10px;top:200px;width:120px;height:120px;z-index:99999;background:#eee";
  c.onclick = () => { window._carteOuverte++; };
  c.innerHTML = '<div style="width:80px;height:80px" class="essai-vign">' + drinkIconHTML(d) + '</div>';
  document.body.appendChild(c);
});
await pg.click("#essai-carte .essai-vign", { position: { x: 40, y: 40 } });
await pg.waitForTimeout(400);
ok("1. une image de boisson quelconque ouvre la visionneuse", await ouvert());
ok("2. la carte autour ne s'ouvre pas en même temps", (await pg.evaluate(() => window._carteOuverte)) === 0);
await pg.click("#img-zoom-close").catch(() => {});
await pg.waitForTimeout(600);
ok("3. la croix referme la visionneuse", !(await ouvert()));
await fermer();
await pg.evaluate(() => document.getElementById("essai-carte").remove());
// 4 : photo de découverte
const nomPhoto = await pg.evaluate(async () => {
  const c = document.createElement("canvas"); c.width = 60; c.height = 90; const x = c.getContext("2d"); x.fillStyle = "#c33"; x.fillRect(0, 0, 60, 90);
  const b = document.createElement("div"); b.className = "disc-img"; b.id = "essai-decouverte"; b.style.cssText = "position:fixed;left:10px;top:200px;width:58px;height:58px;z-index:99999";
  document.body.appendChild(b); _peindreImage(b, c.toDataURL("image/png"), false); return true;
});
await pg.click("#essai-decouverte", { position: { x: 29, y: 29 } }).catch(() => {});
await pg.waitForTimeout(400);
ok("4. la photo d'une découverte s'agrandit", nomPhoto && await ouvert());
await fermer();
await pg.evaluate(() => document.getElementById("essai-decouverte").remove());
// 5 : tuile de saveur
await pg.evaluate(() => {
  window._saveur = 0; const b = document.createElement("button"); b.id = "essai-saveur"; b.style.cssText = "position:fixed;left:10px;top:200px;width:100px;height:100px;z-index:99999";
  b.onclick = () => { window._saveur++; };
  b.innerHTML = '<span class="vt-saveur-art" style="display:block;width:80px;height:80px">' + drinkIconHTML(DRINKS[7]) + '</span>'; document.body.appendChild(b);
});
await pg.click("#essai-saveur", { position: { x: 50, y: 50 } });
await pg.waitForTimeout(400);
ok("5. une tuile de saveur reste un bouton de saveur", !(await ouvert()) && (await pg.evaluate(() => window._saveur)) === 1);
await pg.evaluate(() => document.getElementById("essai-saveur").remove());
// 6 : carte ouverte sur une boisson, sans boisson sélectionnée (le scan)
const vig = await pg.evaluate(async () => {
  const d = DRINKS[12]; try { curSel = null; } catch (e) {}
  try { openExploreMap({ drinkId: d.id, name: d.name }); } catch (e) { return { err: String(e) }; }
  for (let i = 0; i < 40; i++) { await new Promise(r => setTimeout(r, 250)); const t = document.getElementById("explore-thumb"); if (t && t.innerHTML.trim()) break; }
  const t = document.getElementById("explore-thumb");
  return { html: t ? t.innerHTML.trim().length : -1, vu: t ? getComputedStyle(t).display : "", nom: d.name };
});
ok("6a. carte sur une boisson sans sélection : la vignette n'est pas vide", vig.html > 20 && vig.vu !== "none", JSON.stringify(vig));
await pg.click("#explore-thumb").catch(() => {});
await pg.waitForTimeout(400);
const nomZoom = await pg.evaluate(() => (document.getElementById("img-zoom-name") || {}).textContent || "");
ok("6b. la toucher l'agrandit, sur la bonne boisson", (await ouvert()) && nomZoom === vig.nom, nomZoom);
await fermer();
// 7 : accueil Vitrine
const rep = await pg.evaluate(() => {
  const sel = [".vt-jour-art", ".vt-pt-art", ".vt-radar-can"]; const out = {};
  sel.forEach(s => { const els = document.querySelectorAll(s); out[s] = { n: els.length, marques: [...els].filter(e => e.hasAttribute("data-zoom-did")).length }; });
  return out;
});
const vus = Object.values(rep).filter(x => x.n > 0);
ok("7. les images de l'accueil portent le repère", vus.length > 0 && vus.every(x => x.marques === x.n), JSON.stringify(rep));
// 9-12 : les gestes, avec de vrais TouchEvent
await pg.evaluate(() => openDrinkZoom(DRINKS[3]));
await pg.waitForTimeout(500);
const geste = (pts, pause = 30) => pg.evaluate(async ([pts, pause]) => {
  const ov = document.getElementById("img-zoom");
  const mk = (l) => l.map((p, i) => new Touch({ identifier: i + 1, target: ov, clientX: p[0], clientY: p[1] }));
  for (const [type, l] of pts) { const t = mk(l); ov.dispatchEvent(new TouchEvent(type, { touches: type === "touchend" ? [] : t, changedTouches: t, bubbles: true, cancelable: true })); await new Promise(r => setTimeout(r, pause)); }
}, [pts, pause]);
const echelle = () => pg.evaluate(() => { const c = _zoomCible(); const m = (c.style.transform || "").match(/scale\(([\d.]+)\)/); return m ? Number(m[1]) : 1; });
await geste([["touchstart", [[170, 400], [220, 400]]], ["touchmove", [[150, 400], [240, 400]]], ["touchmove", [[110, 400], [280, 400]]], ["touchend", [[110, 400], [280, 400]]]]);
await pg.mouse.click(195, 400); await pg.waitForTimeout(350);
const e9 = await echelle();
ok("9. deux doigts grossissent la photo, le lâcher ne ferme pas", e9 > 2.5 && await ouvert(), "échelle " + e9);
await pg.mouse.click(195, 400); await pg.waitForTimeout(400);
ok("10. un tap sur la photo grossie la ramène à sa taille, sans fermer", (await echelle()) === 1 && await ouvert());
await geste([["touchstart", [[195, 300]]], ["touchmove", [[195, 330]]], ["touchmove", [[195, 360]]], ["touchend", [[195, 360]]]], 250);
await pg.waitForTimeout(400);
ok("11. un petit glissement lent vers le bas : la photo revient", await ouvert());
await geste([["touchstart", [[195, 300]]], ["touchmove", [[195, 380]]], ["touchmove", [[195, 470]]], ["touchmove", [[195, 540]]], ["touchend", [[195, 540]]]]);
await pg.waitForTimeout(500);
ok("12. un vrai glissement vers le bas ferme la visionneuse", !(await ouvert()));
ok("8. aucune erreur JavaScript", erreurs.length === 0, erreurs.join(" | "));
await ctx.close(); await nav.close(); srv.close();
let tout = true; for (const [n, c, d] of etapes) { console.log((c ? "  ok    " : "  ECHEC ") + n + (d ? "  — " + d : "")); if (!c) tout = false; }
console.log(tout ? "\nTOUT EST CONFORME" : "\nECHEC"); process.exit(tout ? 0 : 1);
