/* ESSAI — « 1 magasin · Bruxelles » (Ilias, 20/12/2026) et la fiabilité de la carte.
   La carte tourne sur une FAUSSE base au format REST du vrai serveur
   (outils/fausse-zone.mjs) : rien ne sort du conteneur, rien n'est écrit.
   Données : synthétiques par défaut ; MAGO_ZONE_FICHIER=extrait-zone.json pour
   rejouer un extrait réel de la production (lu par GitHub Actions, jamais versionné).
   Ce qu'on exige, pour Bruxelles, Liège, un déplacement, deux zooms, la position :
     en-tête = titre de la liste = marqueurs = magasins attendus (calculés HORS de
     l'app : base → cadre affiché élargi de 25 % → cercle chargé → doublons réunis). */
import { ouvrirNavigateur, playwright } from "./navigateur.mjs";
import * as Z from "./fausse-zone.mjs";
import { texteApp } from "./source-app.mjs";
let env, nav, devices;
try { env = await Z.demarrer(); devices = (await playwright()).devices; nav = await ouvrirNavigateur({}); }
catch (e) { console.error("ARRET : outillage absent — cet essai n'a RIEN mesuré : " + e.message); process.exit(2); }
const docs = process.env.MAGO_ZONE_FICHIER ? Z.zoneDepuisFichier(process.env.MAGO_ZONE_FICHIER) : Z.zoneSynthetique();
/* Deux magasins dont le NOM contient une ville, comme on en trouve dans la vraie
   base : « Liège » + Entrée partait vers eux au lieu de la ville (mesuré sur
   l'extrait réel le 20/12/2026). */
docs.push({ id: "oEssaiLg", f: { name: { stringValue: "Night Shop Liège" }, lat: { doubleValue: 50.8501 }, lng: { doubleValue: 4.3601 } } },
          { id: "oEssaiBx", f: { name: { stringValue: "Carrefour Express Bruxelles-Midi" }, lat: { doubleValue: 50.8361 }, lng: { doubleValue: 4.3362 } } });
const etapes = []; const ok = (n, c, d) => etapes.push([n, !!c, d || ""]);
const tousErreurs = [];
async function ouvrir(d, o) { const h = await Z.ouvrirApp(nav, devices, d, { env, ...(o || {}) }); await h.pg.waitForTimeout(1500); await h.pg.evaluate(() => openExploreMap({})); await h.pg.waitForTimeout(2500); return h; }
async function chercher(pg, ville) {
  await pg.fill("#explore-city-q", ville); await pg.press("#explore-city-q", "Enter"); await pg.waitForTimeout(1200);
  /* Les LIEUX seulement : au-dessus d'eux, la recherche propose les magasins dont le
     nom contient le mot (« Belgium Food … » à Liège, vu sur l'extrait réel), et ces
     lignes-là portent un onclick en attribut (exploreAllerAuMagasin). */
  const c = await pg.evaluate(() => { const b = [...document.querySelectorAll("#explore-city-results [role=button]")].find(e => !e.getAttribute("onclick") && /Belgique|Belgium|België/.test(e.textContent)); if (b) b.click(); return !!b; });
  await attendreCalme(pg); return c;
}
async function attendreCalme(pg) { await pg.waitForTimeout(800); for (let i = 0; i < 40; i++) { const st = await pg.evaluate(() => (document.getElementById("explore-status") || {}).textContent || ""); if (!/Chargement|Loading|Laden/.test(st)) break; await pg.waitForTimeout(300); } await pg.waitForTimeout(700); }
const nombre = t => { const m = String(t || "").replace(/\s/g, "").match(/(\d+)/); return m ? Number(m[1]) : null; };
async function mesure(pg) {
  const m = await pg.evaluate(() => {
    const c = exploreMap.getCenter(), b0 = exploreMap.getBounds(), b = b0.pad(0.25);
    const ne = b0.getNorthEast(), sw = b0.getSouthWest(), cLat = (ne.lat + sw.lat) / 2;
    const dLa = (ne.lat - sw.lat) * 111 / 2, dLo = (ne.lng - sw.lng) * 111 * Math.cos(cLat * Math.PI / 180) / 2;
    const rk = Math.sqrt(dLa * dLa + dLo * dLo);
    const L = exploreLayer.getLayers();
    const noms = {}; let doublons = 0;
    L.forEach(mk => { const p = mk.getLatLng(); const k = Math.round(p.lat * 2000) + ":" + Math.round(p.lng * 2000); noms[k] = (noms[k] || 0) + 1; });
    return { z: exploreMap.getZoom(), sub: document.getElementById("explore-subtitle").textContent, titre: (document.getElementById("explore-sheet-title") || {}).textContent,
      status: document.getElementById("explore-status").textContent, marqueurs: L.length, rk, cLat: (ne.lat + sw.lat) / 2, cLng: (ne.lng + sw.lng) / 2,
      b: { s: b.getSouth(), n: b.getNorth(), w: b.getWest(), e: b.getEast() }, lignes: document.querySelectorAll("#explore-sheet-list .exsheet-row[onclick^='exploreSheetPick']").length };
  });
  m.attendu = Z.attendusDansCadre(docs, m.b, m.rk > 30 ? null : { lat: m.cLat, lng: m.cLng, r: Math.min(m.rk * 1.5, 20) });
  m.nEntete = nombre(m.sub); m.nTitre = nombre(m.titre); return m;
}
const coherent = m => m.nEntete === m.attendu && m.nTitre === m.attendu && m.marqueurs === m.attendu;
const dire = m => `attendu ${m.attendu} · en-tête « ${m.sub} » · liste « ${m.titre} » · marqueurs ${m.marqueurs} · zoom ${m.z}`;

/* 1. La base de test telle qu'elle était : vide. */
/* 1a se lit dans la source : à l'exécution, la première réponse de la base
   remplace STORES et cache le magasin écrit en dur (c'est pourquoi il ne
   s'est vu que là où la base était vide : le site de test). */
const decl = (texteApp().match(/var STORES=\[[^\]]{0,400}\]/) || [""])[0];
ok("1a. aucun magasin écrit en dur au démarrage (var STORES=[])", /^var STORES=\[\s*\]$/.test(decl), decl.slice(0, 90) || "déclaration introuvable");
let h = await ouvrir([]);
await chercher(h.pg, "Bruxelles");
let m = await mesure(h.pg);
ok("1b. base vide + « Bruxelles » : aucun magasin annoncé", (m.nEntete || 0) === 0 && m.marqueurs === 0, `« ${m.sub} » · ${m.marqueurs} marqueur(s)`);
tousErreurs.push(...h.erreurs); await h.ctx.close();

/* 2-6. Une base réaliste. */
h = await ouvrir(docs);
await chercher(h.pg, "Bruxelles"); m = await mesure(h.pg);
ok("2. Bruxelles : en-tête = liste = marqueurs = base", coherent(m) && m.attendu > 100, dire(m));
const bxl = m.attendu;
ok("2b. Bruxelles : le cadre plus grand que la zone chargée est dit", m.rk * 1.5 <= 20 || /20 km/.test(m.status), m.status);
await h.pg.evaluate(() => exploreMap.setView([50.8467, 4.3525], 13, { animate: false })); await attendreCalme(h.pg); m = await mesure(h.pg);
ok("3. zoom avant (13) : en-tête = liste = marqueurs = base", coherent(m), dire(m));
await h.pg.evaluate(() => exploreMap.setView([50.8467, 4.3525], 15, { animate: false })); await attendreCalme(h.pg); m = await mesure(h.pg);
ok("3b. zoom rue (15) : en-tête = liste = marqueurs = base", coherent(m), dire(m));
await h.pg.evaluate(() => exploreMap.panBy([260, 120], { animate: false })); await attendreCalme(h.pg); m = await mesure(h.pg);
ok("4. déplacement de la carte : en-tête = liste = marqueurs = base", coherent(m), dire(m));
await h.pg.evaluate(() => exploreMap.setView([50.8467, 4.3525], 9, { animate: false })); await attendreCalme(h.pg); m = await mesure(h.pg);
ok("5. zoom arrière (9) : on demande de zoomer, aucun chiffre inventé", m.marqueurs === 0 && m.nEntete === null, `« ${m.status} » · « ${m.sub} »`);
await chercher(h.pg, "Liège"); m = await mesure(h.pg);
ok("6. une autre commune (Liège) : en-tête = liste = marqueurs = base", coherent(m) && m.attendu > 20, dire(m));
await chercher(h.pg, "Ixelles"); m = await mesure(h.pg);
ok("6b. une commune de Bruxelles (Ixelles) : en-tête = liste = marqueurs = base", coherent(m) && m.attendu > 20, dire(m));
/* 7. Doublons : deux fiches du même lieu ne font qu'un marqueur */
const dbl = await h.pg.evaluate(() => { const L = exploreLayer.getLayers().map(mk => mk.getLatLng()); let n = 0; const vus = {};
  (window._exploreRawList || []).forEach(s => { const k = String(s.name).toLowerCase(); (vus[k] = vus[k] || []).push(s); });
  Object.values(vus).forEach(g => { for (let i = 0; i < g.length; i++) for (let j = i + 1; j < g.length; j++) { const d = Math.hypot((g[i].lat - g[j].lat) * 111000, (g[i].lng - g[j].lng) * 70000); if (d < 45) n++; } }); return n; });
ok("7. doublons (même nom, < 45 m) réunis : aucune paire à l'écran", dbl === 0, dbl + " paire(s)");
/* 8. Filtre Ouvert : les horaires inconnus restent */
await h.pg.evaluate(() => exploreMap.setView([50.8467, 4.3525], 14, { animate: false })); await attendreCalme(h.pg);
const avant = await mesure(h.pg);
await h.pg.evaluate(() => { window._exploreChips.open = true; exploreLoadStores(true); }); await attendreCalme(h.pg);
const ouv = await h.pg.evaluate(() => { const t = document.getElementById("explore-sheet-title").textContent; const inc = document.querySelectorAll("#explore-sheet-list .exsheet-row").length;
  const lib = [...document.querySelectorAll("#explore-sheet-list .exsheet-row")].filter(r => /horaires inconnus/.test(r.textContent)).length;
  const parts = (t.match(/\d+/g) || []).map(Number); return { t, parts, sub: document.getElementById("explore-subtitle").textContent, marqueurs: exploreLayer.getLayers().length, lib,
    inconnusAvant: (window._exploreRawList || []).filter(s => b => 1).length }; });
const nSub = nombre(ouv.sub);
ok("8a. « Ouvert » : les magasins aux horaires inconnus restent sur la carte, marqués dans la liste", ouv.lib > 0 && ouv.parts.length === 2 && ouv.marqueurs === nSub, `« ${ouv.t} » · en-tête « ${ouv.sub} » · ${ouv.marqueurs} marqueurs · ${ouv.lib} ligne(s) « horaires inconnus » (avant le filtre : ${avant.attendu})`);
ok("8b. « Ouvert » : ouverts + inconnus = en-tête", ouv.parts[0] + ouv.parts[1] === nSub, ouv.parts.join(" + ") + " = " + nSub);
await h.pg.evaluate(() => { window._exploreChips.open = false; exploreLoadStores(true); }); await attendreCalme(h.pg);
/* 9. Position : recentrage, tri par distance, « voir plus » */
await h.ctx.grantPermissions(["geolocation"]); await h.ctx.setGeolocation({ latitude: 50.8467, longitude: 4.3525 });
await h.pg.evaluate(() => { userLat = 50.8467; userLng = 4.3525; window._posProvisional = false; exploreCenterUser(); }); await attendreCalme(h.pg); m = await mesure(h.pg);
ok("9. position activée et recentrage : en-tête = liste = marqueurs = base", coherent(m), dire(m));
const tri = await h.pg.evaluate(() => [...document.querySelectorAll("#explore-sheet-list .exsheet-row")].map(r => { const t = r.textContent.match(/(\d+(?:[.,]\d+)?)\s?(km|m)\b/g); if (!t) return null; const x = t[t.length - 1].match(/(\d+(?:[.,]\d+)?)\s?(km|m)/); return Number(x[1].replace(",", ".")) * (x[2] === "km" ? 1000 : 1); }).filter(v => v != null));
ok("10. liste triée par distance", tri.length > 5 && tri.every((v, i) => i === 0 || v >= tri[i - 1] - 50), tri.slice(0, 6).join(" ≤ ") + " …");
await h.pg.evaluate(() => exploreMap.setView([50.8467, 4.3525], 13, { animate: false })); await attendreCalme(h.pg);
const l1 = await h.pg.evaluate(() => document.querySelectorAll("#explore-sheet-list .exsheet-row[onclick^='exploreSheetPick']").length);
await h.pg.evaluate(() => { if (typeof exploreListePlus === "function") exploreListePlus(); }); await h.pg.waitForTimeout(300);
const l2 = await h.pg.evaluate(() => document.querySelectorAll("#explore-sheet-list .exsheet-row[onclick^='exploreSheetPick']").length);
ok("11. la liste ne s'arrête plus à 80 : « voir plus » en ajoute", l1 === 80 && l2 > 80, l1 + " → " + l2);
/* 12. Fiche magasin, même pour un magasin sorti de STORES */
const fiche = await h.pg.evaluate(() => { const s = window._exploreRawList[window._exploreRawList.length - 1]; STORES.length = 0; exploreSheetPick(String(s.id)); return s.name; });
await h.pg.waitForTimeout(1200);
const fiche2 = await h.pg.evaluate(n => { try { openStoreDetail(String((STORES.find(s => s.name === n) || {}).id)); } catch (e) { return "erreur " + e.message; } return null; }, fiche);
await h.pg.waitForTimeout(1500);
const vu = await h.pg.evaluate(() => { const e = document.getElementById("s-storedetail"); const r = e && e.getBoundingClientRect(); return e ? (getComputedStyle(e).display !== "none" && r.width > 0) + " · " + (e.innerText || "").slice(0, 80).replace(/\n/g, " ") : "absent"; });
ok("12. ouverture d'une fiche magasin depuis la liste (même hors de STORES)", !fiche2 && vu.startsWith("true") && vu.indexOf(fiche) >= 0, fiche + " → " + vu);
await h.pg.evaluate(() => { try { show("search"); } catch (e) {} });
/* 13. Ajout d'un magasin, et doublon prévenu */
await h.pg.evaluate(() => { try { closeStoreDetail && closeStoreDetail(); } catch (e) {} openExploreMap({}); });
await h.pg.waitForTimeout(1500);
const ajout = await h.pg.evaluate(async () => {
  const ecrits = []; window.fbCreateStore = s => { ecrits.push({ name: s.name, lat: s.lat, lng: s.lng }); return Promise.resolve(); };
  const proche = (window._exploreRawList || []).find(s => s.name && s.lat);
  window.__confirms = []; window.confirm = q => { window.__confirms.push(q); return false; };
  addStorePos = { lat: proche.lat + 0.0001, lng: proche.lng };
  const champ = document.getElementById("add-store-name") || (() => { const i = document.createElement("input"); i.id = "add-store-name"; document.body.appendChild(i); return i; })();
  champ.value = proche.name; saveNewStore(); await new Promise(r => setTimeout(r, 300));
  const refuse = ecrits.length;
  addStorePos = { lat: 50.9, lng: 4.2 }; champ.value = "Épicerie Essai Neuve"; saveNewStore(); await new Promise(r => setTimeout(r, 600));
  return { confirms: window.__confirms.length, refuse, ecrits: ecrits.map(e => e.name), dansStores: STORES.some(s => s.name === "Épicerie Essai Neuve") };
});
ok("13a. ajout d'un magasin qui existe déjà à < 60 m : on demande, et rien n'est écrit si on refuse", ajout.confirms === 1 && ajout.refuse === 0, JSON.stringify(ajout));
ok("13b. ajout d'un magasin neuf : écrit et visible", ajout.ecrits.indexOf("Épicerie Essai Neuve") >= 0 && ajout.dansStores, ajout.ecrits.join(", "));
tousErreurs.push(...h.erreurs); await h.ctx.close();
/* 16. Mode boisson, boisson que personne n'a confirmée : la liste ne dit plus
   « Aucun magasin ici » sous une carte couverte de pins gris (22/12/2026). */
{
  const hb = await Z.ouvrirApp(nav, devices, docs, { env });
  await hb.pg.waitForTimeout(1500);
  await hb.pg.evaluate(() => { const d = DRINKS.find(x => /Sac Sac/i.test(x.name)) || DRINKS[5]; openExploreMap({ drinkId: d.id, name: d.name }); });
  await hb.pg.waitForTimeout(2500);
  await hb.pg.evaluate(() => exploreMap.setView([50.8467, 4.3525], 14, { animate: false })); await attendreCalme(hb.pg);
  const b = await hb.pg.evaluate(() => ({ titre: document.getElementById("explore-sheet-title").textContent, gris: (window._exploreHorsBoisson || []).length }));
  ok("16. boisson jamais confirmée : la liste dit où la chercher, au lieu de « Aucun magasin ici »", b.gris > 0 && /Personne ne l.a confirm/.test(b.titre) && Number((b.titre.match(/\d+/) || [0])[0]) === b.gris, `« ${b.titre} » · ${b.gris} magasins gris`);
  const b2 = await hb.pg.evaluate(() => { const st = document.getElementById("explore-status"), r = st.getBoundingClientRect();
    return { sub: document.getElementById("explore-subtitle").textContent, gauche: Math.round(r.left), droite: Math.round(r.right), large: innerWidth, texte: st.textContent.slice(0, 60) }; });
  ok("16b. boisson jamais confirmée : l'en-tête dit la même chose que la liste (plus de « 0 magasin »)", /Personne ne l.a confirm/.test(b2.sub) && Number((b2.sub.match(/\d+/) || [0])[0]) === b.gris, `« ${b2.sub} »`);
  ok("16c. le bandeau du bas tient dans l'écran (plus coupé des deux côtés)", b2.gauche >= 0 && b2.droite <= b2.large, `de ${b2.gauche} à ${b2.droite} px sur ${b2.large} · « ${b2.texte}… »`);
  /* 16d-16f (23/12/2026) : le bandeau ne prétend plus que personne ne la vend,
     la liste MONTRE les magasins où la chercher, et toucher l'un d'eux ouvre
     la question « Tu la vois en rayon ? ». */
  ok("16d. bandeau honnête : pas « personne ne vend », mais « personne n'a encore signalé »", !/ne vend/.test(b2.texte) && /encore signal/.test(b2.texte), `« ${b2.texte} »`);
  const b3 = await hb.pg.evaluate(() => ({ lignes: document.querySelectorAll("#explore-sheet-list .exsheet-row[onclick^='exploreSheetPick']").length, gris: (window._exploreHorsBoisson || []).length,
    pied: /pas dans la liste/.test(document.getElementById("explore-sheet-list").textContent) }));
  ok("16e. la liste montre les magasins où la chercher (plus de liste vide), et l'ajout du sien", b3.lignes === Math.min(80, b3.gris) && b3.pied, JSON.stringify(b3));
  await hb.pg.evaluate(() => { const r = document.querySelector("#explore-sheet-list .exsheet-row[onclick^='exploreSheetPick']"); r.click(); });
  await hb.pg.waitForTimeout(1500);
  const b4 = await hb.pg.evaluate(() => ({ banniere: !!document.getElementById("route-banner"), boutons: document.querySelectorAll("#route-stock-row button").length,
    texte: ((document.getElementById("route-banner") || {}).textContent || "").slice(0, 80) }));
  ok("16f. toucher un de ces magasins demande « Tu la vois en rayon ? » (signaler en un geste)", b4.banniere && b4.boutons === 2 && /rayon/.test(b4.texte), JSON.stringify(b4));
  /* « En stock » demande une relecture (magasin + boisson) avant tout envoi ;
     on refuse : rien ne doit partir. */
  const b5 = await hb.pg.evaluate(async () => {
    const env = []; const avant = window.fbAddReport; window.fbAddReport = function () { env.push([...arguments]); };
    document.querySelector("#route-stock-row button").click();
    await new Promise(r => setTimeout(r, 900));
    const fiche = document.getElementById("relecture-sheet"); const txt = fiche ? fiche.textContent.slice(0, 120) : "";
    const non = document.getElementById("relecture-non"); if (non) non.click();
    await new Promise(r => setTimeout(r, 700)); window.fbAddReport = avant;
    return { relecture: !!fiche, txt, envoyes: env.length };
  });
  ok("16g. « En stock » fait relire magasin et boisson, et un refus n'envoie rien", b5.relecture && b5.envoyes === 0, JSON.stringify(b5));
  tousErreurs.push(...hb.erreurs); await hb.ctx.close();
}
/* 14. Langues et thème sombre */
for (const [lang, sombre] of [["nl-BE", false], ["ar", true], ["en-GB", true]]) {
  const hh = await ouvrir(docs, { locale: lang, sombre });
  await hh.pg.evaluate(() => exploreMap.setView([50.8467, 4.3525], 13, { animate: false })); await attendreCalme(hh.pg);
  const mm = await mesure(hh.pg);
  const fr = /magasin|autour de toi|dans cette zone/i.test(mm.sub + " " + mm.titre + " " + mm.status);
  ok(`14. ${lang}${sombre ? " sombre" : ""} : chiffres cohérents et pas de français dans l'en-tête`, coherent(mm) && !fr, dire(mm));
  tousErreurs.push(...hh.erreurs); await hh.ctx.close();
}
ok("15. aucune erreur JavaScript", tousErreurs.length === 0, tousErreurs.slice(0, 3).join(" | "));
await nav.close(); Z.arreter();
let tout = true; for (const [n, c, d] of etapes) { console.log((c ? "  ok    " : "  ECHEC ") + n + (d ? "  — " + d : "")); if (!c) tout = false; }
console.log("\n" + (process.env.MAGO_ZONE_FICHIER ? "données : extrait réel de production (" + docs.length + " fiches)" : "données : synthétiques (" + docs.length + " fiches)"));
console.log(tout ? "TOUT EST CONFORME" : "ECHEC"); process.exit(tout ? 0 : 1);
