/* Parcours REEL sur le site de TEST, moteur de Safari : anonyme -> compte ->
   deconnexion -> reconnexion -> autre telephone -> suppression du compte.
   Aucun e-mail ne part (sendOobCode intercepte) ; le compte est efface a la fin. */
import { webkit, devices } from "playwright"; import { randomBytes } from "node:crypto";
const mail = "essai-" + randomBytes(5).toString("hex") + "@example.com", mdp = randomBytes(12).toString("hex"); let rouge = 0;
const ok = (n, c, d) => { if (!c) rouge++; console.log("ETAPE " + (c ? "ok    " : "ECHEC ") + n + "  — " + JSON.stringify({ ...d, plein: undefined }).slice(0, 420)); };
const nav = await webkit.launch();
const tel = async () => { const c = await nav.newContext({ ...devices["iPhone 15 Pro"], locale: "fr-BE" }); const p = await c.newPage(); p.on("dialog", d => d.accept());
  await p.addInitScript(() => ["magoOnboard", "magoob", "magotuto", "magoCoach"].forEach(k => localStorage.setItem(k, "1")));
  await p.route("**/accounts:sendOobCode**", r => r.fulfill({ status: 200, headers: { "access-control-allow-origin": "*" }, contentType: "application/json", body: '{"email":"x"}' })); await ouvrir(p); return p; };
const ouvrir = async p => { await p.goto("https://magofeed-test.web.app/", { waitUntil: "load", timeout: 60000 }); await p.waitForFunction(() => window._fbUser && window.persoFavorisSynchro && window.fbSynchroPerso, null, { timeout: 60000 }); await p.waitForTimeout(6000); };
const etat = p => p.evaluate(async () => { const u = window._fbUser, r = fbCompteReel(); let srv = null; if (r) { srv = { gouts: ((await fbChargerGouts(r)) || {}).saveurs, fav: ((await fbChargerFavoris(r)) || {}).ids }; }
  return { v: (document.getElementById("mago-bandeau-test") || {}).textContent.slice(18, 25), plein: u.uid, uid: u.uid.slice(0, 6), reel: !!r, gouts: vtGouts().slice().sort(), fav: favorites.slice().sort(), scans: scanHist.map(x => x.code).sort(), diff: Object.keys(scanCounts).length, signals: userStats.signals, confirms: userStats.confirms, pts: userStats.pts, pseudo: userPseudo, srv }; });
const entrer = async (p, mode) => { await p.evaluate(m => { openAuthSheet(m); }, mode); await p.fill("#auth-email", mail); await p.fill("#auth-pass", mdp); await p.click("#auth-submit"); await p.waitForFunction(() => { const s = document.getElementById("auth-sheet"), e = document.getElementById("auth-error"); return s.style.display === "none" || (e && e.style.display === "block"); }, null, { timeout: 30000 }); const er = await p.evaluate(() => { const e = document.getElementById("auth-error"); return e.style.display === "block" ? e.textContent : ""; }); await p.waitForTimeout(6000); return er; };
try {
  const A = await tel();
  await A.evaluate(() => { vtGoutsEnregistrer(["mangue", "litchi"]); [DRINKS[3].id, DRINKS[4].id].forEach(i => { const e = document.createElement("div"); toggleFav(i, e); }); recordScan("5449000000996", "Essai A", "X", "Soda", "catalog", DRINKS[3].id); recordScan("5449000054227", "Essai B", "X", "Soda", "catalog", DRINKS[4].id); userStats.signals = 2; userStats.confirms = 1; fbSyncUserStats(userStats); }); await A.waitForTimeout(3500);
  const a0 = await etat(A); ok("0. anonyme : 2 gouts, 2 favoris, 2 scans", !a0.reel && a0.gouts.length === 2 && a0.fav.length === 2 && a0.scans.length === 2, a0);
  const e1 = await entrer(A, "up"); const t0 = Date.now(); let vu = null;
  for (let i = 0; i < 40; i++) { const x = await A.evaluate(async () => { const u = fbCompteReel(); return { i: localStorage.getItem("magoGoutsInfo"), g: !!(await fbChargerGouts(u)), f: !!(await fbChargerFavoris(u)) }; }); if (i === 0) console.log("ETAPE info  debut — " + JSON.stringify(x)); if (x.g && x.f) { vu = Date.now() - t0 + 6000; break; } await A.waitForTimeout(1000); }
  console.log("ETAPE info  dans le compte apres " + vu + " ms"); const a1 = await etat(A);
  ok("1. creation du compte Magofeed : MEME uid, donc memes points", !e1 && a1.reel && a1.uid === a0.uid, { e1, avant: a0.uid, apres: a1.uid });
  ok("2. gouts et favoris sont dans le compte", a1.srv && a1.srv.gouts?.length === 2 && a1.srv.fav?.length === 2, a1);
  await A.evaluate(() => fbSignOut()); await ouvrir(A); const a2 = await etat(A); ok("3. deconnecte : session anonyme neuve", !a2.reel && a2.uid !== a0.uid, a2);
  await A.evaluate(() => { ["magoGouts", "magoGoutsInfo", "magofavs", "magoFavsInfo", "magoScanHist", "magoScansUid", "magoscans"].forEach(k => localStorage.removeItem(k)); }); await ouvrir(A);
  const e4 = await entrer(A, "in"), a4 = await etat(A); ok("4. reconnexion apres effacement du telephone : tout revient DU COMPTE", !e4 && a4.uid === a0.uid && a4.gouts.join() === a0.gouts.join() && a4.fav.join() === a0.fav.join() && a4.scans.join() === a0.scans.join() && a4.diff === 2 && a4.signals >= 2 && a4.confirms >= 1 && a4.pseudo === a0.pseudo, { e4, ...a4 });
  const B = await tel(); await B.evaluate(() => { toggleFav(DRINKS[7].id, document.createElement("div")); }); const e5 = await entrer(B, "in"), b5 = await etat(B); ok("5. deuxieme telephone : tout y est, plus son propre favori", !e5 && b5.uid === a0.uid && b5.gouts.length === 2 && b5.fav.length === 3 && b5.scans.length === 2, { e5, ...b5 });
  await B.evaluate(() => { vtGoutsEnregistrer(["mangue"]); toggleFav(DRINKS[3].id, document.createElement("div")); }); await B.waitForTimeout(4000); await ouvrir(A); const a6 = await etat(A); ok("6. un retrait sur le 2e telephone suit sur le premier", a6.gouts.join() === "mangue" && a6.fav.length === 2, a6);
  const s = await Promise.race([A.evaluate(async m => { try { return await fbDeleteAccount(m); } catch (e) { return { err: e.code || String(e) }; } }, mdp), new Promise(r => setTimeout(() => r({ err: "fige apres 40 s" }), 40000))]);
  await A.waitForTimeout(4000); const lu = await A.evaluate(async u => (await fetch("https://firestore.googleapis.com/v1/projects/magofeed-test/databases/(default)/documents/users/" + u)).status, a0.plein);
  ok("7. compte supprime : fini, aucun reste, profil introuvable", s.ok && s.restes === 0 && lu === 404, { ...s, profil: lu });
  const C = await tel(); const e8 = await entrer(C, "in"); ok("8. on ne peut plus y entrer, et le message est clair", /incorrect/.test(e8), { e8 });
} catch (e) { rouge++; console.log("ETAPE ECHEC arret : " + String(e.message).slice(0, 400)); }
await nav.close(); console.log("ETAPE total rouge " + rouge); process.exit(rouge ? 1 : 0);
