/* ESSAI — le bandeau du bas de la carte tient dans l'écran et ne se pose plus
   sous un message court (T-039, pilotage/ETATS.md E2, captures du 23/12/2026).
   Deux défauts vus sur les captures du tour des états :
     1. #explore-status était en nowrap sans largeur maximale : « Personne ne
        vend … par ici · « Tous les magasins » pour voir le reste » sortait des
        deux côtés. (Corrigé le 22/12 dans la sortie Vitrine, arrivé sur main le
        24/12 : on le garde ici, en français ET en allemand, où les phrases
        sont plus longues.)
     2. le toast (« La carte de fond ne répond pas ») vivait à 96 px du bas,
        le bandeau à 92 px : le toast se posait PAR-DESSUS le bandeau, deux
        messages l'un dans l'autre.
   Exigé, à 390 px de large (iPhone 13), en fr et en de, sur la carte d'une zone
   vide, la carte d'une boisson signalée et avec la phrase la plus longue :
     - bord gauche ≥ 8 px, bord droit ≤ 382 px, texte sur plusieurs lignes au besoin ;
     - un toast affiché pendant que le bandeau est là ne le chevauche pas, et
       reste dans l'écran ;
     - bandeau caché (liste ouverte) : le toast reprend sa place habituelle.
   La carte tourne sur une FAUSSE base (outils/fausse-zone.mjs) : rien ne sort,
   rien n'est écrit. */
import { ouvrirNavigateur, playwright } from "./navigateur.mjs";
import * as Z from "./fausse-zone.mjs";
let env, nav, devices;
try { env = await Z.demarrer(); devices = (await playwright()).devices; nav = await ouvrirNavigateur({}); }
catch (e) { console.error("ARRET : outillage absent — cet essai n'a RIEN mesuré : " + e.message); process.exit(2); }
const etapes = []; const ok = (n, c, d) => etapes.push([n, !!c, d || ""]);
const erreurs = [];
const LONGUE = "La recherche des commerces a échoué — réessaie dans un moment";

async function mesurer(pg) {
  return pg.evaluate(() => {
    const st = document.getElementById("explore-status"), t = document.getElementById("toast");
    const r = st ? st.getBoundingClientRect() : null, q = t.getBoundingClientRect();
    return { vu: !!(st && st.offsetParent !== null && getComputedStyle(st).display !== "none"),
      g: r && Math.round(r.left), d: r && Math.round(r.right), h: r && Math.round(r.top), b: r && Math.round(r.bottom), texte: st ? st.textContent : "",
      lignes: r ? (() => { const c = getComputedStyle(st); return Math.round((st.clientHeight - parseFloat(c.paddingTop) - parseFloat(c.paddingBottom)) / (parseFloat(c.lineHeight) || 16)); })() : 0,
      toast: { g: Math.round(q.left), d: Math.round(q.right), h: Math.round(q.top), b: Math.round(q.bottom), montre: t.classList.contains("show"), texte: t.textContent },
      boutons: ["explore-add-fab", "explore-recenter-fab"].map(id => document.getElementById(id)).filter(e => e && e.offsetParent !== null && parseFloat(getComputedStyle(e).opacity) > 0.1)
        .map(e => { const b = e.getBoundingClientRect(); return { id: e.id, g: Math.round(b.left), d: Math.round(b.right), h: Math.round(b.top), b: Math.round(b.bottom) }; }),
      W: innerWidth, H: innerHeight };
  });
}
const tient = m => m.vu && m.g >= 8 && m.d <= m.W - 8;
const croise = (q, r) => !(q.b <= r.h || q.h >= r.b || q.d <= r.g || q.g >= r.d);
/* Ni le bandeau, ni un bouton (« + Magasin », recentrer) : monter le toast
   au-dessus du bandeau ne doit pas le poser sur le bouton d'à côté (vu sur la
   première capture du correctif, 24/12). */
const seCroisent = (m) => croise(m.toast, m) || m.boutons.some(b => croise(m.toast, b));
const dans = m => m.toast.h >= 0 && m.toast.b <= m.H && m.toast.g >= 0 && m.toast.d <= m.W;
const dire = m => `bandeau ${m.g}→${m.d} px, ${m.h}→${m.b} (${m.lignes} ligne(s)) « ${m.texte.slice(0, 70)} » · toast ${m.toast.g}→${m.toast.d}, ${m.toast.h}→${m.toast.b}` + m.boutons.map(b => ` · ${b.id} ${b.g}→${b.d}, ${b.h}→${b.b}`).join("");

for (const langue of ["fr", "de"]) {
  for (const cas of ["carte-zone-vide", "boisson-signalee"]) {
    const docs = cas === "boisson-signalee" ? Z.zoneSynthetique() : [];
    const h = await Z.ouvrirApp(nav, devices, docs, { env, geo: { latitude: 50.8466, longitude: 4.3528 }, stock: langue === "fr" ? {} : { magolang: langue } });
    const pg = h.pg;
    await pg.waitForTimeout(1500);
    await pg.evaluate(async l => { if (l !== "fr" && window.setLang && window.curLang !== l) setLang(l); for (let i = 0; i < 30 && window.curLang !== l && l !== "fr"; i++) await new Promise(r => setTimeout(r, 100)); }, langue);
    const lu = await pg.evaluate(() => window.curLang || "fr");
    await pg.evaluate(c => { if (c === "carte-zone-vide") openExploreMap({}); else { const d = DRINKS.find(b => b.brand && /tea|the/i.test(b.name)) || DRINKS[5]; pick(d); } }, cas);
    /* La recherche des magasins se termine : on attend que le bandeau ne dise plus « Chargement ». */
    await pg.waitForTimeout(2500);
    for (let i = 0; i < 40; i++) { const s = await pg.evaluate(() => (document.getElementById("explore-status") || {}).textContent || ""); if (s && !/Chargement|Laden/.test(s)) break; await pg.waitForTimeout(300); }
    const p = `${langue} · ${cas}`;
    let m = await mesurer(pg);
    ok(`${p} : langue jouée`, lu === langue, `curLang=${lu}`);
    ok(`${p} : le bandeau tient dans l'écran (8 → ${m.W - 8} px)`, tient(m), dire(m));
    /* Un message court pendant que le bandeau est là : celui que la carte dit
       quand ses tuiles ne répondent pas, celui des captures du 23/12. */
    await pg.evaluate(() => toast("La carte de fond ne répond pas"));
    await pg.waitForTimeout(450);
    m = await mesurer(pg);
    ok(`${p} : le toast ne se pose ni sur le bandeau ni sur un bouton`, m.vu && m.toast.montre && !seCroisent(m), dire(m));
    ok(`${p} : le toast reste dans l'écran`, dans(m), dire(m));
    /* La phrase la plus longue que le bandeau sache dire, dans la langue jouée. */
    await pg.evaluate(t => { const st = document.getElementById("explore-status"); st.textContent = tr(t); }, LONGUE);
    await pg.evaluate(() => toast("La carte de fond ne répond pas"));
    await pg.waitForTimeout(450);
    m = await mesurer(pg);
    ok(`${p} : phrase la plus longue, le bandeau passe à la ligne dans l'écran`, tient(m) && m.lignes >= 2, dire(m));
    ok(`${p} : phrase la plus longue, toujours aucun chevauchement`, m.toast.montre && !seCroisent(m) && dans(m), dire(m));
    if (cas === "boisson-signalee") {
      /* Liste ouverte : le bandeau se cache, le toast reprend sa place (sinon
         il resterait perché au milieu de l'écran pour rien). */
      await pg.evaluate(() => { try { setExploreSheet("max"); } catch (e) { } });
      await pg.waitForTimeout(600);
      await pg.evaluate(() => toast("La carte de fond ne répond pas"));
      await pg.waitForTimeout(450);
      const r = await pg.evaluate(() => { const t = document.getElementById("toast"), st = document.getElementById("explore-status");
        return { cache: !st || st.style.display === "none", inline: t.style.bottom, bas: Math.round(innerHeight - t.getBoundingClientRect().bottom) }; });
      ok(`${p} : bandeau caché, le toast reprend sa place habituelle`, r.cache && r.inline === "" && r.bas >= 90 && r.bas <= 160, JSON.stringify(r));
    }
    erreurs.push(...h.erreurs);
    await h.ctx.close();
  }
}
ok("aucune erreur JavaScript", erreurs.length === 0, erreurs.slice(0, 3).join(" | "));
await nav.close(); Z.arreter();
let rouges = 0;
for (const [n, c, d] of etapes) { if (!c) rouges++; console.log((c ? "OK    " : "ECHEC ") + n + (d ? "  — " + d : "")); }
console.log(`\n${etapes.length - rouges}/${etapes.length} conformes${rouges ? " — " + rouges + " ECHEC" : ""}`);
process.exit(rouges ? 1 : 0);
