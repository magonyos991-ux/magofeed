/* ══ CE QU'ON CONFIRME SANS RESEAU DOIT FINIR PAR PARTIR (T-025) ════════════
   LE DEFAUT. Au fond d'un supermarche, sans reseau, l'app disait « enregistre
   · +3 pts » et la confirmation etait perdue :
     - app ouverte sans reseau : le module Firebase ne se charge pas,
       window.fbConfirmStock n'existe pas, et les appelants font tous
       « if(window.fbConfirmStock) » — donc rien, en silence ;
     - app ouverte avec reseau, puis reseau coupe : le SDK garde l'ecriture en
       MEMOIRE seulement (aucun cache persistant) ; l'app fermee, elle disparait.

   CE QUE L'ESSAI JOUE. La vraie app, dans un vrai navigateur, avec un FAUX SDK
   Firebase fabrique ici et servi a la place de gstatic : une petite base en
   localStorage (« faux:base »), qui applique les increments et note chaque
   ecriture dans un journal (« faux:journal »). Les noms exportes sont lus dans
   la ligne d'import de l'app : un import ajoute demain ne casse pas l'essai.
   Rien ne sort : tout le reste du reseau est refuse. Aucune vraie base.

   « Fermer l'app » = recharger la page : toute la memoire JavaScript meurt,
   seul le stockage du telephone reste. C'est exactement la question posee.

   CODE 2 : rien n'a pu etre mesure (pas de navigateur). */
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join } from "node:path";
import { RACINE } from "./racine.mjs";
import { ouvrirNavigateur } from "./navigateur.mjs";
import { texteApp } from "./source-app.mjs";

const R = process.env.MAGO_RACINE || RACINE;
const M = { ".html": "text/html", ".css": "text/css", ".js": "text/javascript", ".json": "application/json", ".svg": "image/svg+xml", ".png": "image/png", ".webmanifest": "application/manifest+json" };
const srv = createServer(async (q, s) => {
  let u = decodeURIComponent(q.url.split("?")[0]); if (u === "/") u = "/index.html";
  try { const b = await readFile(join(R, u)); s.writeHead(200, { "content-type": M[extname(u)] || "application/octet-stream" }); s.end(b); }
  catch { s.writeHead(404); s.end(""); }
});
await new Promise(r => srv.listen(0, r));
const port = srv.address().port;

/* ── Le faux SDK ─────────────────────────────────────────────────────────── */
const src = texteApp(R);
const noms = {};
for (const m of src.matchAll(/import \{([^}]+)\} from "https:\/\/www\.gstatic\.com\/firebasejs\/[\d.]+\/(firebase-[a-z]+)\.js"/g)) {
  noms[m[2]] = m[1].split(",").map(x => x.trim().split(" as ")[0].trim()).filter(Boolean);
}
if (!noms["firebase-firestore"] || !noms["firebase-auth"]) { console.error("ARRET : les imports Firebase de l'app sont introuvables — cet essai n'a RIEN mesure"); srv.close(); process.exit(2); }
const VRAI = `
const L=(c,d)=>{try{return JSON.parse(localStorage.getItem(c))||d}catch(e){return d}};
const E=(c,v)=>localStorage.setItem(c,JSON.stringify(v));
const panne=()=>window.__fauxPanne||"";
const err=(c)=>{const e=new Error(c);e.code=c;return e};
const attente=()=>new Promise(r=>{(window.__fauxLibere=window.__fauxLibere||[]).push(r)});
const passer=async()=>{const p=panne();if(p==="muet"||navigator.onLine===false){await attente()}else if(p)throw err(p)};
const poser=(o,ch,v)=>{const k=ch.split(".");let x=o;for(const c of k.slice(0,-1))x=x[c]=(x[c]&&typeof x[c]==="object")?x[c]:{};const f=k[k.length-1];
  x[f]=v&&v.__inc!==undefined?(Number(x[f])||0)+v.__inc:v&&v.__union?[...new Set([...(x[f]||[]),...v.__union])]:v};
const instantane=(ref)=>{const d=L("faux:base",{})[ref.path];return{id:ref.id,ref,exists:()=>!!d,data:()=>d,metadata:{fromCache:false}}};
const vide=()=>({empty:true,size:0,docs:[],forEach(){},metadata:{fromCache:false},data:()=>({count:0})});
const note=(op,ref,d)=>{const j=L("faux:journal",[]);j.push({op,path:ref.path,d});E("faux:journal",j)};
const R={
 initializeApp:()=>({}),getFirestore:()=>({}),initializeFirestore:()=>({}),
 collection:(a,...p)=>({path:[a&&a.path,...p].filter(Boolean).join("/")}),
 doc:(a,...p)=>{const path=[a&&a.path,...p].filter(Boolean).join("/");return{path,id:path.split("/").pop()}},
 query:(c)=>c,increment:(n)=>({__inc:n}),arrayUnion:(...v)=>({__union:v}),serverTimestamp:()=>({__st:1}),
 getDoc:async(r)=>{if(panne()||navigator.onLine===false)throw err("unavailable");return instantane(r)},
 getDocFromServer:async(r)=>{const p=panne();if((p&&p!=="muet")||navigator.onLine===false)throw err("unavailable");return instantane(r)},
 getDocs:async()=>vide(),getCountFromServer:async()=>vide(),onSnapshot:()=>()=>{},
 updateDoc:async(r,d)=>{await passer();const b=L("faux:base",{});if(!b[r.path])throw err("not-found");for(const k in d)poser(b[r.path],k,d[k]);E("faux:base",b);note("maj",r,d)},
 addDoc:async(c,d)=>{await passer();note("ajout",c,d);return{id:"x"}},
 setDoc:async()=>{},deleteDoc:async()=>{},writeBatch:()=>({set(){},update(){},delete(){},commit:async()=>{}}),
 getAuth:()=>window.__fauxAuth,initializeAuth:()=>(window.__fauxAuth={currentUser:null}),
 onAuthStateChanged:(a,cb)=>{setTimeout(()=>{a.currentUser={uid:"uidEssai",isAnonymous:true,providerData:[],getIdToken:async()=>"x"};cb(a.currentUser)},50);return()=>{}},
 signInAnonymously:async(a)=>({user:a.currentUser}),setPersistence:async()=>{},getRedirectResult:async()=>null,
 isSupported:async()=>false,getFunctions:()=>({}),httpsCallable:()=>async()=>({data:{}}),
 Timestamp:{now:()=>({toMillis:()=>Date.now()}),fromMillis:(n)=>({toMillis:()=>n}),fromDate:(d)=>({toMillis:()=>+d})}
};
`;
const faux = f => VRAI + (noms[f] || []).map(n => `export const ${n}=R[${JSON.stringify(n)}]||Object.assign(function(){return {}},{credential(){return {}}});`).join("\n");

let nav;
try { nav = await ouvrirNavigateur({}); }
catch (e) { console.error("ARRET : aucun navigateur utilisable (" + String(e && e.message).slice(0, 90) + ") — cet essai n'a RIEN mesure"); srv.close(); process.exit(2); }

const POS = { latitude: 50.8793, longitude: 4.3511 };
const J = 86400000, H = 3600000;
const res = [];
const v = (nom, ok, det) => { res.push(!!ok); console.log((ok ? "  ok     " : "  ECHEC  ") + nom + (det !== undefined && det !== "" ? "  [" + det + "]" : "")); };

/* Une scene = un telephone neuf. sdk : le module Firebase est-il joignable ? */
async function scene(titre, jouer, langue) {
  console.log("\n" + titre);
  const reglage = { sdk: true };
  const ctx = await nav.newContext({ viewport: { width: 390, height: 844 }, geolocation: POS, permissions: ["geolocation"], locale: "fr-BE", serviceWorkers: "block" });
  await ctx.route("**/*", r => {
    const u = r.request().url();
    if (u.startsWith(`http://127.0.0.1:${port}/`)) return r.continue();
    const m = u.match(/^https:\/\/www\.gstatic\.com\/firebasejs\/[\d.]+\/(firebase-[a-z]+)\.js/);
    if (m && reglage.sdk) return r.fulfill({ status: 200, contentType: "text/javascript", headers: { "access-control-allow-origin": "*" }, body: faux(m[1]) });
    return r.abort();
  });
  await ctx.addInitScript((l) => { try { ["magoOnboard", "magoob", "magotuto", "magoCoach"].forEach(k => localStorage.setItem(k, "1")); localStorage.setItem("magopseudo", "Testeur"); if (l) localStorage.setItem("magolang", l); } catch (e) { /* stockage bloque */ } }, langue || "");
  const pg = await ctx.newPage(), erreurs = [];
  pg.on("pageerror", e => erreurs.push(String(e.message).slice(0, 140)));
  const o = {
    pg, ctx, reglage,
    ouvrir: async (premiere) => {
      if (premiere) await pg.goto(`http://127.0.0.1:${port}/index.html`); else await pg.reload();
      await pg.waitForFunction(() => window.DRINKS && DRINKS.length > 100 && typeof window.enregistrerStock === "function", null, { timeout: 40000 });
      if (reglage.sdk) await pg.waitForFunction(() => window.__fauxAuth && window.__fauxAuth.currentUser && window.fbSavePrice, null, { timeout: 20000 });
      else await pg.waitForTimeout(400);
    },
    /* Deux magasins en memoire (comme apres un chargement) et dans la fausse
       base. E1 est a ~110 m : sur place, donc plein tarif. */
    magasins: () => pg.evaluate(([la, lo]) => {
      const mk = (id, d) => ({ id, fbId: id, name: "Magasin " + id, brand: "", lat: la + d, lng: lo, dist: Math.round(d * 111000), drinks: [], confirmations: {}, prices: {} });
      STORES = [mk("E1", 0.001), mk("E2", 0.002)]; window.STORES = STORES; userLat = la; userLng = lo;
      if (!localStorage.getItem("faux:base")) localStorage.setItem("faux:base", JSON.stringify({ "stores/E1": { name: "Magasin E1", confirmations: {} }, "stores/E2": { name: "Magasin E2", confirmations: {} } }));
    }, [POS.latitude, POS.longitude]),
    journal: () => pg.evaluate(() => JSON.parse(localStorage.getItem("faux:journal") || "[]")),
    base: () => pg.evaluate(() => JSON.parse(localStorage.getItem("faux:base") || "{}")),
    file: () => pg.evaluate(() => JSON.parse(localStorage.getItem("magoEnvois") || "[]")),
    toast: () => pg.evaluate(() => document.getElementById("toast").textContent),
    attendreJournal: async (n, plafond) => { try { await pg.waitForFunction(k => JSON.parse(localStorage.getItem("faux:journal") || "[]").length >= k, n, { timeout: plafond || 12000 }); } catch (e) { /* le controle suivant le dira */ } await pg.waitForTimeout(500); }
  };
  try { await jouer(o); v("aucune erreur JavaScript", erreurs.length === 0, erreurs.slice(0, 2).join(" | ")); }
  catch (e) { v("la scene s'est jouee jusqu'au bout", false, String(e && e.message).split("\n")[0].slice(0, 200)); }
  await ctx.close().catch(() => {});
}
const confs = j => j.filter(x => x.op === "maj" && Object.keys(x.d).some(k => k.startsWith("confirmations.")));
const reps = j => j.filter(x => x.op === "ajout" && x.path === "reports");

try {
  await scene("A. App OUVERTE sans reseau (le module Firebase ne se charge pas)", async o => {
    o.reglage.sdk = false;
    await o.ouvrir(true); await o.magasins();
    await o.pg.evaluate(() => enregistrerStock("E1", 15, 1.3));
    const t = await o.toast();
    /* Capture facultative du message, pour le regarder. */
    if (process.env.MAGO_CAPTURE_TOAST) { await o.pg.waitForTimeout(500); await o.pg.screenshot({ path: process.env.MAGO_CAPTURE_TOAST }); }
    v("le message dit que ce sera envoye plus tard", /envoyé plus tard/.test(t), t);
    await o.pg.evaluate(() => toast("Autre message"));
    v("le message suivant n'herite pas de cette mention", (await o.toast()) === "Autre message", await o.toast());
    v("la confirmation, le prix et le rapport sont gardes sur le telephone", (await o.file()).length === 3, (await o.file()).length + " envoi(s) garde(s)");
    o.reglage.sdk = true;
    await o.ouvrir(); await o.attendreJournal(3);
    const j = await o.journal(), b = (await o.base())["stores/E1"];
    v("app rouverte avec du reseau : la confirmation part, une fois (+1)", confs(j).length === 1 && b.confirmations["15"] === 1, "solde " + b.confirmations["15"]);
    v("le prix part aussi", b.prices && b.prices["15"] === 1.3, JSON.stringify(b.prices));
    const r = reps(j)[0];
    v("le rapport (les points) part avec la distance d'alors, signe de son auteur", reps(j).length === 1 && /^fiche\|\d+$/.test(r.d.note) && r.d.by === "uidEssai" && r.d.storeName === "Magasin E1" && r.d.type === "stock", r ? r.d.note + " / " + r.d.by : "aucun rapport");
    v("le rapport ne porte que les champs admis par les regles", !!r && Object.keys(r.d).every(k => ["by", "byPseudo", "type", "storeId", "drinkId", "storeName", "lat", "lng", "tz", "note", "createdAt"].includes(k)), r ? Object.keys(r.d).join(",") : "");
    v("plus rien en attente", (await o.file()).length === 0);
    await o.ouvrir(); await o.pg.waitForTimeout(5000);
    v("relancee encore : rien n'est renvoye deux fois", (await o.journal()).length === j.length, (await o.journal()).length + " ecriture(s)");
  });

  await scene("B. Reseau coupe APRES l'ouverture : chaque chemin, puis app fermee", async o => {
    await o.ouvrir(true); await o.magasins();
    await o.ctx.setOffline(true);
    await o.pg.evaluate(() => {
      window.prompt = () => "2.10"; window.confirm = () => true;
      const s1 = STORES[0], d = i => DRINKS.find(x => x.id === i), ids = window.__ids = DRINKS.slice(20, 29).map(x => x.id);
      const barre = { parentElement: document.createElement("div") };
      enregistrerStock("E1", ids[0], null);                                    // fiche boisson, oui
      doConfirm(barre, "E1", ids[1], -1);                                       // fiche boisson, non
      curStoreDetail = s1; sdSetStock(ids[2], true); sdSetStock(ids[3], false); // fiche magasin
      reportTarget = { store: s1, drink: d(ids[4]) }; report("rupture");        // feuille « signaler »
      exploreFilter = { drinkId: ids[5], name: "x" }; mapStockReport("E1", false); // carte
      repondreIndication(ids[6], "E1", true);                                   // reponse a une alerte
      curStoreDetail = s1; addDrinkToStoreHere(d(ids[7]));                      // ajouter une boisson
      quickPrice("E1", ids[8]);                                                 // prix depuis la carte
    });
    await o.pg.waitForTimeout(300);
    v("rien n'est parti pendant la coupure", (await o.journal()).length === 0);
    await o.ctx.setOffline(false);
    o.reglage.sdk = true;
    await o.ouvrir(); await o.attendreJournal(17);
    const ids = await o.pg.evaluate(() => DRINKS.slice(20, 29).map(x => x.id));
    const b = (await o.base())["stores/E1"], j = await o.journal();
    ["fiche boisson, « oui »", "fiche boisson, « non »", "fiche magasin, en stock", "fiche magasin, rupture", "feuille « signaler », rupture", "carte, rupture", "reponse a une alerte", "ajouter une boisson"].forEach((n, i) => {
      const attendu = [1, -1, 1, -1, -1, -1, 1, 1][i];
      v(n + " : parti au retour du reseau", b.confirmations[ids[i]] === attendu && reps(j).some(r => r.d.drinkId === ids[i]), "solde " + b.confirmations[ids[i]]);
    });
    v("ajouter une boisson : elle entre bien dans le rayon", (b.drinks || []).includes(ids[7]), JSON.stringify(b.drinks));
    v("prix depuis la carte : parti", b.prices && b.prices[ids[8]] === 2.1, JSON.stringify(b.prices));
    v("rien en double", confs(j).length === 8 && reps(j).length === 9, confs(j).length + " confirmations, " + reps(j).length + " rapports");
  });

  await scene("C. Le reseau revient SANS fermer l'app", async o => {
    await o.ouvrir(true); await o.magasins();
    await o.ctx.setOffline(true);
    await o.pg.evaluate(() => enregistrerStock("E1", 15, null));
    await o.pg.waitForTimeout(300);
    await o.ctx.setOffline(false);
    await o.attendreJournal(2);
    const b = (await o.base())["stores/E1"];
    v("la confirmation part toute seule, une fois", b.confirmations["15"] === 1 && reps(await o.journal()).length === 1, "solde " + b.confirmations["15"]);
    v("l'app le dit", /retour|envoy/i.test(await o.toast()), await o.toast());
    v("plus rien en attente", (await o.file()).length === 0);
  });

  await scene("D. Le telephone se croit connecte, mais rien ne passe (fond de magasin)", async o => {
    await o.ouvrir(true); await o.magasins();
    await o.pg.evaluate(() => { window.__fauxPanne = "muet"; enregistrerStock("E1", 15, null); });
    await o.pg.waitForTimeout(10000);
    v("sans accuse de reception, l'envoi est garde", (await o.file()).length === 2, (await o.file()).length + " garde(s)");
    /* Les LECTURES passent, l'ecriture est toujours en vol : rejouer maintenant
       compterait deux fois. On laisse le temps au rejeu de partir (1,5 s). */
    await o.pg.evaluate(() => { window.dispatchEvent(new Event("online")); });
    await o.pg.waitForTimeout(2500);
    await o.pg.evaluate(() => { window.__fauxPanne = ""; window.__fauxLibere.splice(0).forEach(f => f()); });
    await o.attendreJournal(2);
    const b = (await o.base())["stores/E1"];
    v("l'accuse arrive enfin : compte une seule fois, et plus rien de garde", b.confirmations["15"] === 1 && (await o.file()).length === 0, "solde " + b.confirmations["15"] + ", " + (await o.file()).length + " garde(s)");
    await o.pg.evaluate(() => { window.__fauxPanne = "muet"; enregistrerStock("E2", 15, null); });
    await o.pg.waitForTimeout(10000);
    await o.ouvrir(); await o.attendreJournal(4);
    v("et un seul rapport", reps(await o.journal()).filter(r => r.d.storeId === "E1").length === 1);
    v("app fermee avant l'accuse : renvoye au lancement suivant", (await o.base())["stores/E2"].confirmations["15"] === 1, JSON.stringify((await o.base())["stores/E2"].confirmations));
  });

  await scene("E. Garde n'est pas aveugle : vieux, refuse, depasse", async o => {
    await o.ouvrir(true); await o.magasins();
    await o.ctx.setOffline(true);
    await o.pg.evaluate(() => { [15, 16, 17].forEach(i => enregistrerStock("E1", i, null)); enregistrerStock("E2", 15, null); });
    await o.pg.waitForTimeout(300);
    /* 15 : vieux de 2 jours, et quelqu'un est passe hier. 16 : vieux de 9 jours.
       E2 a ete supprime entre-temps. 17 : ordinaire, fait il y a 5 h. */
    await o.pg.evaluate(([J, H]) => {
      const f = JSON.parse(localStorage.getItem("magoEnvois") || "[]"), n = Date.now();
      f.forEach(e => { e.t = n - (e.did === 15 ? 2 * J : e.did === 16 ? 9 * J : 5 * H); });
      localStorage.setItem("magoEnvois", JSON.stringify(f));
      const b = JSON.parse(localStorage.getItem("faux:base")); delete b["stores/E2"];
      b["stores/E1"].confirmedAt = { 15: n - J }; b["stores/E1"].confirmedBy = { 15: "Moha" }; b["stores/E1"].seenAt = { 15: n - J };
      localStorage.setItem("faux:base", JSON.stringify(b));
    }, [J, H]);
    await o.ctx.setOffline(false); await o.ouvrir(); await o.attendreJournal(5);
    const b = (await o.base())["stores/E1"], age = (Date.now() - ((b.confirmedAt || {})[17] || 0)) / H;
    v("la date ecrite est celle de l'observation, pas celle de l'envoi", age >= 5 && age < 6.1, age.toFixed(1) + " h");
    v("un passage plus recent garde son nom et sa date", b.confirmedBy && b.confirmedBy[15] === "Moha" && b.confirmations[15] === 1, JSON.stringify(b.confirmedBy));
    v("une observation de plus de 7 jours n'est plus envoyee", b.confirmations[16] === undefined, String(b.confirmations[16]));
    v("un magasin supprime ne bloque pas la file", (await o.file()).length === 0, (await o.file()).length + " garde(s)");
  });

  await scene("F. En anglais, aucun mot francais ; avec reseau, rien ne change", async o => {
    await o.ouvrir(true); await o.magasins();
    await o.pg.evaluate(() => enregistrerStock("E1", 15, null));
    const enLigne = await o.toast();
    await o.attendreJournal(2);
    v("avec reseau : envoye tout de suite, sans mention", !/later/i.test(enLigne) && (await o.journal()).length === 2 && (await o.file()).length === 0, enLigne);
    await o.ctx.setOffline(true);
    await o.pg.evaluate(() => enregistrerStock("E1", 16, null));
    v("hors ligne, en anglais", /will be sent later/i.test(await o.toast()) && !/réseau|envoy/i.test(await o.toast()), await o.toast());
    const question = await o.pg.evaluate(() => { let q = ""; window.confirm = m => { q = m; return false; }; seDeconnecter(); return q; });
    v("se deconnecter hors ligne previent que les envois gardes seront perdus", /will be lost/.test(question), question.replace(/\s+/g, " ").slice(0, 120));
    await o.pg.evaluate(() => { window.__retrait = Storage.prototype.removeItem; Storage.prototype.removeItem = () => { throw new Error("stockage refuse"); }; });
    const avant = (await o.journal()).length;
    await o.ctx.setOffline(false); await o.pg.waitForTimeout(5000);
    v("stockage qui refuse le retrait : chaque envoi part une fois, pas en boucle", (await o.journal()).length === avant + 2, ((await o.journal()).length - avant) + " ecriture(s)");
  }, "en");
} finally { await nav.close().catch(() => {}); srv.close(); }

const rates = res.filter(x => !x).length;
console.log("\n" + (rates ? rates + " ECHEC(S) sur " + res.length : "TOUT VERT : " + res.length + "/" + res.length));
process.exit(rates ? 1 : 0);
