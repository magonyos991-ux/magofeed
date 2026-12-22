/* ESSAI — iPhone d'Ilias, 22/12/2026, relevé #diag : firebase-messaging.js
   « Load failed », les quatre autres fichiers du SDK chargés. Comme le module de
   l'app IMPORTAIT ce fichier, le navigateur refusait tout le module : pas de
   base, pas de carte (« 0 magasin »), pas de position.
   On rejoue exactement ça : SEUL firebase-messaging.js est refusé. On exige
   que le module démarre, que la carte récupère et affiche les magasins (en-tête
   = liste = marqueurs), et que l'activation des notifications le dise au lieu
   de planter. Puis la même chose sans blocage : rien ne change pour les autres. */
import { ouvrirNavigateur, playwright } from "./navigateur.mjs";
import * as Z from "./fausse-zone.mjs";
let env, nav, devices;
try { env = await Z.demarrer(); devices = (await playwright()).devices; nav = await ouvrirNavigateur({}); }
catch (e) { console.error("ARRET : outillage absent — rien mesuré : " + e.message); process.exit(2); }
const docs = Z.zoneSynthetique();
const etapes = []; const ok = (n, c, d) => etapes.push([n, !!c, d || ""]); const erreurs = [];
for (const bloque of [true, false]) {
  const t = bloque ? "notifications bloquées" : "sans blocage";
  const h = await Z.ouvrirApp(nav, devices, docs, { env, bloquer: bloque ? /firebase-messaging\.js/ : null });
  await h.pg.waitForTimeout(2000);
  const mod = await h.pg.evaluate(() => ({ debut: !!window._modDebut, fin: !!window._modFin, zone: typeof window.fbQueryZone, push: typeof window.fbEnablePush }));
  ok(`1. ${t} : le module Firebase démarre et va jusqu'au bout`, mod.debut && mod.fin && mod.zone === "function", JSON.stringify(mod));
  await h.pg.evaluate(() => openExploreMap({})); await h.pg.waitForTimeout(2500);
  await h.pg.evaluate(() => exploreMap.setView([50.8467, 4.3525], 14, { animate: false }));
  for (let i = 0; i < 40; i++) { const st = await h.pg.evaluate(() => document.getElementById("explore-status").textContent); if (!/Chargement/.test(st)) break; await h.pg.waitForTimeout(300); }
  await h.pg.waitForTimeout(1200);
  const c = await h.pg.evaluate(() => ({ sub: document.getElementById("explore-subtitle").textContent, titre: document.getElementById("explore-sheet-title").textContent,
    marqueurs: exploreLayer.getLayers().length, diag: window._diagZone || null }));
  const n = Number((c.sub.match(/\d+/) || [0])[0]);
  ok(`2. ${t} : la carte récupère les magasins par la base (requête légère)`, c.diag && typeof c.diag.legere === "number" && c.diag.legere > 50, JSON.stringify(c.diag));
  ok(`3. ${t} : en-tête = liste = marqueurs, et non nul`, n > 50 && Number((c.titre.match(/\d+/) || [0])[0]) === n && c.marqueurs === n, `« ${c.sub} » · « ${c.titre} » · ${c.marqueurs} marqueurs`);
  if (bloque) {
    const p = await h.pg.evaluate(async () => { window.MAGO_VAPID_KEY = window.MAGO_VAPID_KEY || "cle-essai"; try { return await window.fbEnablePush(50.84, 4.35, true); } catch (e) { return { plante: String(e.message) }; } });
    ok("4. notifications bloquées : l'activation répond « messaging-bloque » au lieu de planter", p && p.ok === false && p.reason === "messaging-bloque", JSON.stringify(p));
  }
  erreurs.push(...h.erreurs); await h.ctx.close();
}
ok("5. aucune erreur JavaScript", erreurs.length === 0, erreurs.slice(0, 3).join(" | "));
await nav.close(); Z.arreter();
let tout = true; for (const [n, c, d] of etapes) { console.log((c ? "  ok    " : "  ECHEC ") + n + (d ? "  — " + d : "")); if (!c) tout = false; }
console.log(tout ? "\nTOUT EST CONFORME" : "\nECHEC"); process.exit(tout ? 0 : 1);
