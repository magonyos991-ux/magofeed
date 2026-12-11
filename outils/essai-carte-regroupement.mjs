/* ══ LA CARTE D'EXPLORATION NE TOMBE JAMAIS EN « TAS DE PINS » ═══════════════
   Defaut vu sur un iPhone reel, Paris au zoom ville : 1200 pins individuels
   empiles les uns sur les autres. Cause reproduite : quand le greffon de
   regroupement (leaflet.markercluster, servi par un CDN) ne se charge pas a
   temps, la carte se construisait avec une couche SANS regroupement — et la
   gardait toute la session.
   Ce controle rejoue la scene avec 1760 magasins fabriques sur Paris :
     1. greffon injoignable : la carte doit regrouper ELLE-MEME (grille) ;
     2. greffon qui arrive en retard : la carte doit passer seule au vrai
        regroupement ;
     3. dans les deux cas, l'en-tete annonce le VRAI nombre de la zone, pas
        le nombre de marqueurs dessines. */
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join } from "node:path";
import { RACINE } from "./racine.mjs";
import { lireLeaflet } from "./leaflet-local.mjs";
import { ouvrirNavigateur } from "./navigateur.mjs";

const R=RACINE;
const M={".html":"text/html",".css":"text/css",".js":"text/javascript",".json":"application/json",".svg":"image/svg+xml",".png":"image/png"};
const CDN=[
  ["/x/leaflet.js","https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.js","text/javascript"],
  ["/x/leaflet.css","https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.css","text/css"],
  ["/x/cluster.js","https://cdnjs.cloudflare.com/ajax/libs/leaflet.markercluster/1.5.3/leaflet.markercluster.js","text/javascript"]
];
/* CE TELECHARGEMENT EST COTE NODE, HORS DU NAVIGATEUR : la coupure posee plus
   bas ne le concerne pas, et c'est voulu — ce sont les VRAIS octets de Leaflet
   et du greffon, que notre propre serveur resservira ensuite en local.
   SORTIE 2 ET NON 1 : un CDN injoignable ne dit rien de l'application. Aucun
   des six controles n'a alors ete execute : c'est une mesure absente, pas un
   defaut mesure, et 1 la faisait lire comme « la carte tombe en tas de pins ».
   Le fetch qui LEVE (DNS, proxy) sortait meme en 1 sans un mot. */
/* LEAFLET : la copie de node_modules d'abord, cdnjs ensuite (outils/leaflet-local.mjs).
   Le telechargement direct depuis cdnjs sortait en « non mesure » dans tout conteneur
   qui ne voit pas cdnjs, dont celui du moteur autonome (mesure du 11/12/2026).
   CODE 2, PAS 1, si ni l'une ni l'autre : un Leaflet introuvable ne dit rien de
   l'application, il dit « je n'ai pas pu mesurer ». */
let cache;
try{ cache=await lireLeaflet(CDN); }
catch(e){console.error("  ARRET : "+String(e&&e.message).slice(0,220)+" — cet essai n'a RIEN mesure");process.exit(2);}
const srv=createServer(async(q,s)=>{
  let u=decodeURIComponent(q.url.split("?")[0]); if(u==="/")u="/index.html";
  const t=CDN.find(c=>c[0]===u);
  if(t){s.writeHead(200,{"content-type":t[2]});return s.end(cache[u]);}
  try{const b=await readFile(join(R,u));s.writeHead(200,{"content-type":M[extname(u)]||"application/octet-stream"});s.end(b);}
  catch{s.writeHead(404);s.end("");}
});
await new Promise(r=>srv.listen(0,r));
const port=srv.address().port;

/* Le chemin « /opt/pw-browsers/chromium » ecrit en dur n'existe que dans ce
   conteneur de developpement : sur un runner, cet essai mourait avant sa
   premiere ligne utile. outils/navigateur.mjs cherche le binaire la ou il peut
   etre et dit a voix haute quand il ne trouve que le « headless shell ».
   Un navigateur absent sort en 2, pas en 1 : aucun controle n'a echoue, rien
   n'a ete mesure. */
let nav;
try{ nav=await ouvrirNavigateur({}); }
catch(e){
  console.error("ARRET : aucun navigateur utilisable ("+String(e&&e.message).slice(0,90)+") — cet essai n'a RIEN mesure");
  srv.close(); process.exit(2);
}
/* serviceWorkers:"block" : le service worker de l'application va chercher le
   CDN lui-meme, et les requetes qu'il fait echappent a pg.route — la panne
   rejouee ci-dessous ne serait alors pas une panne. */
const ctx=await nav.newContext({viewport:{width:390,height:844},serviceWorkers:"block",
  geolocation:{latitude:48.8566,longitude:2.3522},permissions:["geolocation"],locale:"fr-BE"});
const pg=await ctx.newPage();
const erreurs=[];
const nonJouees=[];
pg.on("pageerror",e=>erreurs.push("ERREUR JS : "+String(e.message).slice(0,140)));

/* ══ L'EXTERIEUR EST FERME, PLUS SEULEMENT LE GREFFON ══════════════════════
   CE QUE CET ESSAI FAISAIT AVANT. Il ne coupait que leaflet.markercluster et
   les tuiles. Tout le reste sortait. Mesure du 29/11 au compteur de requetes :
   une page de Magofeed servie sans coupure charge le SDK Firebase depuis
   www.gstatic.com — cinq modules importes en tete d'index.html (app, firestore,
   auth, messaging, functions) —, appelle POST identitytoolkit.googleapis.com
   /v1/accounts:signUp, donc CREE un compte anonyme dans la base de PRODUCTION
   du proprietaire, puis ecrit presence/{uid} et ouvre des ecouteurs sur les
   vraies donnees. A chaque passage de cet essai, qui ne parle que de pastilles
   sur une carte.
   CE QUE LA FERMETURE CHANGE. Seul notre propre serveur repond ; tout le reste
   est abandonne et COMPTE. Plus de compte cree, plus d'ecriture dans la vraie
   base, et les 1760 magasins fabriques plus bas ne sont plus melanges aux
   vrais. Leaflet et le greffon, eux, viennent du serveur local (/x/...) : la
   scene rejouee est exactement la meme.
   POURQUOI UNE ROUTE ET PAS UN PROXY MORT. Des qu'une seule route existe,
   Playwright coupe le cache HTTP de toute la session. Cet essai posait DEJA
   deux routes avant conversion : le cache etait donc deja coupe, et rien ici
   ne se mesure a travers lui — ni en-tete max-age, ni cache.addAll, ni
   rechargement servi depuis le cache. On compte des elements du DOM
   (.mago-cluster, les pins) et on lit le texte de l'en-tete. La route ne peut
   donc pas rendre vert un controle qui dependrait du cache.
   ORDRE DES ROUTES, MESURE SUR PLAYWRIGHT 1.63.0 DANS CE CONTENEUR : avec une
   route universelle posee en premier puis une route specifique, seule la
   SPECIFIQUE se declenche pour l'URL qu'elle vise — la derniere posee est
   essayee la premiere. Celle-ci est donc posee AVANT les deux autres pour leur
   laisser la main : le greffon garde son abandon, qui EST la panne rejouee.
   L'HOTE ET LE PORT COMPTENT : le goto plus bas vise 127.0.0.1, pas localhost,
   et le port est celui que le noyau a attribue a srv.listen(0). startsWith sur
   l'un ne reconnait pas l'autre — un modele recopie sans regarder refuserait
   notre propre page, et les six controles tomberaient tous. */
let refusees=0;
await pg.route("**/*",(r)=>{
  if(r.request().url().startsWith(`http://127.0.0.1:${port}/`))return r.continue();
  refusees++; return r.abort();
});
/* Le greffon du CDN est rendu INJOIGNABLE : c'est la panne qu'on rejoue. */
await pg.route(/leaflet\.markercluster/,r=>r.abort());
await pg.route(/tile\.openstreetmap\.org|basemaps\.cartocdn\.com|images\.openfoodfacts\.org/,r=>r.abort());
await pg.addInitScript(()=>{try{["magoOnboard","magoob","magotuto","magoCoach"].forEach(function(k){localStorage.setItem(k,"1");});}catch(e){}});

const etapes=[];
function verifier(nom,cond,detail){etapes.push([nom,!!cond,detail||""]);}

const mesure=()=>pg.evaluate(()=>{
  const st=document.getElementById("explore-status");
  return {
    cluster:!!(window.exploreLayer&&exploreLayer.getVisibleParent),
    bulles:document.querySelectorAll("#explore-map .mago-cluster").length,
    pins:document.querySelectorAll("#explore-map .leaflet-marker-icon .mago-dot, #explore-map .leaflet-marker-icon .mago-pin-head").length,
    statut:st?st.textContent:"",
    zone:window._essaiZone||0
  };
});

/* ══ UNE SCENE QUI N'A PAS EU LIEU NE DOIT PAS PASSER POUR UN SUCCES ═══════
   Avant, la pose de la scene etait a nu : si le goto, l'attente des 100
   boissons de data/drinks.js ou l'injection de Leaflet levait, l'essai mourait
   sans bilan, et si un jour quelqu'un l'avait rattrapee en silence les trois
   controles suivants auraient simplement disparu du compte — zero controle
   rouge, code 0, « tout va bien ». C'est la forme discrete du faux vert.
   Desormais chaque scene manquee est NOMMEE dans nonJouees, et nonJouees pese
   sur le code de sortie. */
let scene1=false;
try{
await pg.goto(`http://127.0.0.1:${port}/index.html`);
await pg.waitForFunction(()=>window.DRINKS&&DRINKS.length>100,{timeout:40000});
await pg.evaluate(()=>{try{document.getElementById("onboarding")?.remove();}catch(e){}});
/* Leaflet seul, sans le greffon. Il vient de NOTRE serveur : la coupure posee
   plus haut abandonne celui que la page va chercher chez cdnjs. */
await pg.addScriptTag({url:"/x/leaflet.js"});
await pg.addStyleTag({url:"/x/leaflet.css"});
await pg.evaluate(async()=>{
  const dors=ms=>new Promise(r=>setTimeout(r,ms));
  window.userLat=48.8566;window.userLng=2.3522;
  const L0=[];let x=12345;const rnd=()=>{x=(x*1103515245+12345)%2147483648;return x/2147483648;};
  const marques=["Carrefour City","Franprix","Monoprix","Casino","G20","Night Shop","Epicerie","Proxi","Spar","Relay"];
  for(let i=0;i<1760;i++){
    const m=marques[i%marques.length];
    L0.push({id:"p"+i,fbId:"p"+i,name:m+" "+i,brand:m,type:"superette",
      lat:48.815+rnd()*0.085,lng:2.255+rnd()*0.16,drinks:[1],confirmations:{},dist:0});
  }
  window.STORES.length=0;L0.slice(0,1400).forEach(s=>window.STORES.push(s));
  window.fbQueryZone=function(){return Promise.resolve(L0.slice());};
  openExploreMap({});await dors(2500);
  exploreMap.setView([48.857,2.335],13,{animate:false});await dors(2500);
  /* Le vrai nombre de magasins du cadre affiche (+25 % de marge, comme l'app). */
  const b=exploreMap.getBounds().pad(0.25);
  window._essaiZone=L0.filter(s=>b.contains([s.lat,s.lng])).length;
});
scene1=true;
}catch(e){
  nonJouees.push("greffon injoignable : la scene n'a pas pu etre posee ("+String(e&&e.message).slice(0,90)+")");
}
if(scene1){
const panne=await mesure();
verifier("greffon absent : couche de secours",!panne.cluster,"cluster="+panne.cluster);
verifier("greffon absent : des bulles, pas un tas",panne.bulles>=20&&panne.pins<150,
  panne.bulles+" bulles, "+panne.pins+" pins");
verifier("greffon absent : le vrai total annonce",panne.zone>0&&panne.statut.indexOf(String(panne.zone))!==-1,
  "zone="+panne.zone+" | "+panne.statut);
}

/* Le greffon arrive enfin : la carte doit basculer seule au vrai regroupement. */
let scene2=false;
if(!scene1){
  nonJouees.push("greffon en retard : la premiere scene n'ayant pas eu lieu, « en retard » ne veut rien dire");
}else{
try{
await pg.addScriptTag({url:"/x/cluster.js"});
await pg.evaluate(async()=>{
  const dors=ms=>new Promise(r=>setTimeout(r,ms));
  window._clusterRetenteT=0;
  exploreLoadStores(true);await dors(2500);
});
scene2=true;
}catch(e){
  nonJouees.push("greffon en retard : la scene n'a pas pu etre posee ("+String(e&&e.message).slice(0,90)+")");
}
}
if(scene2){
const retard=await mesure();
verifier("greffon en retard : bascule au regroupement",retard.cluster,"cluster="+retard.cluster);
verifier("greffon en retard : des bulles, pas un tas",retard.bulles>=10&&retard.pins<150,
  retard.bulles+" bulles, "+retard.pins+" pins");
verifier("greffon en retard : le vrai total annonce",retard.statut.indexOf(String(retard.zone))!==-1,
  "zone="+retard.zone+" | "+retard.statut);
}

console.log("\n  LA CARTE D'EXPLORATION TOMBE-T-ELLE EN TAS DE PINS ?\n");
let ko=0;
for(const [nom,ok,det] of etapes){
  if(!ok)ko++;
  console.log("   "+(ok?"ok  ":"ECHEC")+"  "+nom.padEnd(44)+" "+det);
}
console.log("\n  erreurs JavaScript : "+erreurs.length);
erreurs.slice(0,4).forEach(e=>console.log("    "+e));
/* LE COMPTEUR DOIT PESER SUR LE CODE DE SORTIE, PAS SEULEMENT S'IMPRIMER. Au
   lot 1, essai-service-worker affichait au bilan les requetes externes qui
   ABOUTISSAIENT et sortait vert quand meme. Zero requete refusee ne dit pas
   « rien ne cherchait a sortir » : la page importe cinq modules Firebase de
   www.gstatic.com des sa premiere ligne de script. Zero refus signifie donc que
   la coupure n'a pas pris la main, qu'elle n'a rien prouve, et qu'on ne peut
   pas affirmer que ce passage n'a pas cree de compte dans la vraie base. */
console.log("  requetes vers l'exterieur refusees par la coupure : "+refusees
  +(refusees===0?"  — RIEN A COUPER : la coupure n'a rien prouve":""));
for(const s of nonJouees)console.log("  SCENE NON JOUEE : "+s);
/* 1 L'EMPORTE SUR 2 : un controle rouge est un defaut mesure ; une scene
   sautee ou une coupure muette est une mesure absente, et une mesure absente
   ne doit pas se faire passer pour un succes. */
const code=(ko!==0||erreurs.length!==0)?1
  :(nonJouees.length!==0||refusees===0)?2:0;
console.log("\n  "+(code===0?"TOUT EST VERT"
  :code===2?"RIEN DE ROUGE, MAIS "
      +(nonJouees.length?nonJouees.length+" SCENE(S) NON JOUEE(S)":"COUPURE MUETTE")
      +" : CE PASSAGE N'A PAS MESURE"
  :ko+" CONTROLE(S) EN ECHEC"));
await nav.close(); srv.close();
process.exit(code);
