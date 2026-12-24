/* Sur le site de TEST seulement : captures et mesures des finitions du
   24/12/2026, en clair et en sombre. fbAddReport est coupé, aucun signalement. */
import { chromium, webkit, devices } from "playwright";
import { mkdirSync, writeFileSync } from "node:fs";
mkdirSync("/tmp/vues", { recursive: true }); const tout = {};
for (const [nom, moteur] of [["safari", webkit], ["chrome", chromium]]) {
  const nav = await moteur.launch(), err = [], m = tout[nom] = {};
  const ctx = await nav.newContext({ ...devices["iPhone 15 Pro"], locale: "fr-BE", geolocation: { latitude: 50.8775, longitude: 4.348 }, permissions: ["geolocation"] });
  const pg = await ctx.newPage(); pg.on("pageerror", e => err.push(String(e.message).slice(0, 160)));
  await pg.addInitScript(() => { ["magoOnboard", "magoob", "magotuto", "magoCoach"].forEach(k => localStorage.setItem(k, "1")); });
  const pas = async (n, f, arg) => { try { m[n] = await Promise.race([pg.evaluate(f, arg), new Promise((_, r) => setTimeout(() => r(new Error("trop long")), 45000))]); } catch (e) { m[n] = "ERREUR " + String(e.message).slice(0, 160); } };
  const vue = async n => { await pg.waitForTimeout(900); await pg.screenshot({ path: `/tmp/vues/${nom}-${n}.jpg`, type: "jpeg", quality: 70, scale: "css" }).catch(e => { m["vue-" + n] = String(e.message).slice(0, 80); }); };
  await pg.goto("https://magofeed-test.web.app/", { waitUntil: "load", timeout: 60000 });
  await pg.waitForFunction(() => window.STORES && STORES.length > 50, null, { timeout: 60000 }).catch(() => {});
  await pg.waitForTimeout(7000);
  await pas("depart", () => { window.fbAddReport = function () {}; return { v: (document.getElementById("mago-bandeau-test") || {}).textContent, stores: STORES.length, radar: document.getElementById("nearby-card").textContent.slice(0, 120) }; });
  await vue("1-accueil"); await pas("d1", () => { document.querySelector("#s-home .scroll").scrollTop = 620; }); await pg.waitForTimeout(3000); await vue("2-defile");
  await pas("entete", () => { const c = document.getElementById("cats-home").getBoundingClientRect(), s = document.querySelector("#s-home .scroll").getBoundingClientRect(); return { catsBas: c.bottom, listeHaut: s.top }; });
  await pas("cadres", () => { const o = {}; document.querySelectorAll("#s-home img[data-cadre]").forEach(i => { o[i.getAttribute("data-cadre")] = (o[i.getAttribute("data-cadre")] || 0) + 1; }); return o; });
  await pas("d2", () => { document.querySelector("#s-home .scroll").scrollTop = 0; vtOuvrirRadar(); }); await vue("3-radar"); await pas("d3", () => vtFermerFeuille());
  await pas("d4", () => navTo("discover")); await pg.waitForTimeout(5000); await vue("4-chasse"); await pas("chasse", () => document.getElementById("chasse-list").innerText.slice(0, 500));
  await pas("d5", () => chasseSegTap("tendances")); await pg.waitForTimeout(2500); await vue("5-tendances"); await pas("semaine", () => document.getElementById("top-semaine").innerText.slice(0, 200));
  await pas("reco", async () => { const d = DRINKS.find(x => x.img && /fanta/i.test(x.brand)); pick(d); await new Promise(r => setTimeout(r, 2500)); setRec("yes"); await new Promise(r => setTimeout(r, 500)); return { avant: !!mesRecos[d.id], b: document.querySelector('#reco-sheet [data-r="ok"]').textContent }; }); await vue("6-confirmer");
  await pas("reco2", () => { document.querySelector('#reco-sheet [data-r="ok"]').click(); return { apres: !!mesRecos[curSel.id] }; }); await vue("7-enregistree");
  await pas("reco3", async () => { document.querySelector('#reco-sheet [data-r="non"]').click(); await new Promise(r => setTimeout(r, 600)); return { retiree: !mesRecos[curSel.id] }; }); await vue("8-fiche");
  await pas("d6", () => { try { closeExploreMap(); } catch (e) {} navTo("search"); }); await pg.waitForTimeout(1500); await pas("d6b", () => { const i = document.querySelector("#s-search input"); i.value = "mogu"; i.dispatchEvent(new Event("input", { bubbles: true })); i.blur(); }); await pg.waitForTimeout(4000); await vue("9-recherche");
  await pas("d7", () => { openExploreMap({}); }); await pg.waitForTimeout(14000); await vue("a-carte");
  await pas("carte", async () => { const o = { titre: document.getElementById("explore-sheet-title").textContent, zoom: exploreMap.getZoom(), charges: (window._exploreRawList || []).length };
    const c = exploreMap.getCenter(); exploreMap.panBy([140, 90]); await new Promise(r => setTimeout(r, 5000)); o.bouge = c.distanceTo(exploreMap.getCenter()) > 50; o.titreApres = document.getElementById("explore-sheet-title").textContent;
    const s = (window._exploreRawList || [])[0]; let vu = null; const p = partagerMagasinLien; partagerMagasinLien = x => { vu = _nomPourEnvoi(x); }; const a = partagerMagasinAmis; partagerMagasinAmis = partagerMagasinLien; partagerMagasinId(String(s.fbId || s.id)); partagerMagasinLien = p; partagerMagasinAmis = a; o.partage = vu; return o; });
  await pas("d8", () => { document.querySelector("#explore-sheet-title").parentNode.click(); }); await vue("b-liste");
  await pas("pin", async () => { const r = document.querySelector("#explore-sheet-list .exsheet-row[onclick^='exploreSheetPick']"); const n = r.innerText.slice(0, 60); r.click(); await new Promise(x => setTimeout(x, 3500)); return n; }); await vue("c-magasin");
  await pas("sombre", async () => { try { closeExploreMap(); } catch (e) {} document.body.classList.add("dark"); navTo("home"); document.querySelector("#s-home .scroll").scrollTop = 0; }); await pg.waitForTimeout(1500);
  await vue("s1-accueil"); await pas("s", () => { document.querySelector("#s-home .scroll").scrollTop = 620; }); await vue("s2-defile"); await pas("s3", () => navTo("discover")); await pg.waitForTimeout(1500); await vue("s3-chasse"); await pas("d9", () => { navTo("search"); }); await pg.waitForTimeout(2500); await vue("s4-recherche"); await pas("d10", async () => { openExploreMap({}); await new Promise(r => setTimeout(r, 9000)); exploreMap.setView([50.8995, 4.4825], 16); }); await pg.waitForTimeout(7000); await pas("d11", () => { document.querySelector("#explore-sheet-title").parentNode.click(); }); await vue("s5-aeroport"); await pas("aero", () => [...document.querySelectorAll("#explore-sheet-list .exsheet-row")].map(r => r.innerText.replace(/\n+/g, " · ").slice(0, 70)).filter(t => /smith|relay|hub/i.test(t)).slice(0, 12));
  await pas("dessins", () => { try { closeExploreMap(); } catch (e) {} navTo("discover"); return [...document.querySelectorAll("#s-discover .ch-thumb svg")].map(e => { const r = e.getBoundingClientRect(); return Math.round(r.width) + "x" + Math.round(r.height); }); });
  m.erreurs = err; await nav.close();
}
writeFileSync("/tmp/vues/mesures.json", JSON.stringify(tout, null, 1)); console.log(JSON.stringify(tout, null, 1));
