/* ══ LE ROND « i » DE LA CARTE RESTE SOUS L'EN-TETE, QUOI QUI ARRIVE APRES ══
   T-020. Le rond « i » (#explore-legend-btn) et le haut de la feuille des
   magasins sont places grace a --exhead, la hauteur de l'en-tete de la carte.
   L'app la mesurait UNE seule fois, deux images apres l'ouverture. Or les puces
   de filtre sont dessinees 60 ms apres l'ouverture, la police peut arriver
   plus tard, et le titre peut passer sur deux lignes : l'en-tete grandit, et
   le rond reste trop haut, a moitie sous les puces. Le controleur independant
   de T-003 l'a vu sauter d'environ 30 px d'une capture a l'autre du meme code.

   Ce que cet essai joue, reseau coupe, magasins fabriques :
     1. ouverture simple : --exhead colle a l'en-tete reel, le rond est dessous ;
     2. l'en-tete grandit APRES l'ouverture (une rangee de puces de plus) :
        le rond et la feuille suivent ;
     3. l'en-tete rapetisse de nouveau : ils remontent (pas de trou) ;
     4. l'ecran change de taille (iPhone tourne, fenetre plus etroite) ;
     5. fermer puis rouvrir : toujours juste ;
     6. fiche magasin ouverte, 7. itineraire : la remesure ne reaffiche rien.
   Et a chaque fois, la part visible de la feuille (« Voir la liste ») ne
   bouge pas : elle est posee en pixels, une remesure oubliee la ferait
   glisser (vu aux captures du premier correctif).
   CODE 2 si on n'a rien pu mesurer (pas de navigateur, pas de Leaflet). */
import { ouvrirNavigateur } from "./navigateur.mjs";
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join } from "node:path";
import { RACINE } from "./racine.mjs";
import { lireLeaflet } from "./leaflet-local.mjs";

const R=RACINE;
const M={".html":"text/html",".css":"text/css",".js":"text/javascript",".json":"application/json",".svg":"image/svg+xml",".png":"image/png"};
const CDN=[
  ["/x/leaflet.js","https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.js","text/javascript"],
  ["/x/leaflet.css","https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.css","text/css"]
];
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

let nav;
try{ nav=await ouvrirNavigateur({}); }
catch(e){
  console.error("ARRET : aucun navigateur utilisable ("+String(e&&e.message).slice(0,90)+") — cet essai n'a RIEN mesure");
  srv.close(); process.exit(2);
}
const etapes=[];
function verifier(nom,cond,detail){etapes.push([nom,!!cond,detail||""]);}
const dors=ms=>new Promise(r=>setTimeout(r,ms));

const ctx=await nav.newContext({viewport:{width:390,height:844},serviceWorkers:"block",
  geolocation:{latitude:50.8466,longitude:4.3528},permissions:["geolocation"],locale:"fr-BE"});
const pg=await ctx.newPage();
const erreurs=[];
pg.on("pageerror",e=>erreurs.push(String(e.message).slice(0,140)));
/* Tout ce qui n'est pas le serveur local est coupe : ni Firebase, ni tuiles. */
let sorties=0;
await pg.route("**/*",(r)=>{
  if(r.request().url().startsWith(`http://127.0.0.1:${port}/`))return r.continue();
  sorties++; return r.abort();
});
await pg.addInitScript(()=>{try{["magoOnboard","magoob","magotuto","magoCoach"].forEach(function(k){localStorage.setItem(k,"1");});}catch(e){}});
await pg.goto(`http://127.0.0.1:${port}/index.html`);
await pg.waitForFunction(()=>window.DRINKS&&DRINKS.length>100,{timeout:40000});
await pg.evaluate(()=>{try{document.getElementById("onboarding")?.remove();}catch(e){}});
if(!(await pg.evaluate(()=>typeof L!=="undefined"))){
  await pg.addScriptTag({url:"/x/leaflet.js"});
  await pg.addStyleTag({url:"/x/leaflet.css"});
}
await pg.evaluate(()=>{
  window.userLat=50.8466;window.userLng=4.3528;
  const sto=[];for(let i=0;i<40;i++)sto.push({id:"o"+(880000000+i),fbId:"o"+(880000000+i),name:"Magasin "+i,type:"superette",
    lat:50.84+i*0.0004,lng:4.35+i*0.0003,drinks:[],confirmations:{},dist:0});
  window.fbQueryZone=function(){return Promise.resolve(sto.map(s=>Object.assign({},s)));};
  window.fbSaveHoursBatch=function(){return Promise.resolve(0);};
});

/* Mesure : bas reel de l'en-tete, haut du rond, haut de la feuille, --exhead. */
const mesurer=()=>pg.evaluate(()=>{
  const host=document.getElementById("explore-map-host");
  const btn=document.getElementById("explore-legend-btn");
  const sheet=document.getElementById("explore-sheet");
  const hd=host&&host.firstElementChild;
  if(!host||!btn||!hd)return null;
  const h=hd.getBoundingClientRect(), b=btn.getBoundingClientRect();
  const hr=host.getBoundingClientRect();
  /* Haut de la feuille A PLEINE HAUTEUR = bas du host - sa hauteur. On lit sa
     hauteur, pas sa position : la feuille est a l'apercu, translatee vers le bas. */
  const sh=sheet?sheet.offsetHeight:0;
  return {basTete:Math.round(h.bottom-hr.top), hautTete:Math.round(hd.offsetHeight),
    hautRond:Math.round(b.top-hr.top), var:host.style.getPropertyValue("--exhead"),
    hautFeuille:sheet?Math.round(hr.height-sh):null,
    /* Part de la feuille reellement visible a l'ecran (etat « apercu ») :
       elle ne doit pas bouger quand l'en-tete change de taille. */
    vue:sheet?Math.round(hr.bottom-sheet.getBoundingClientRect().top):null};
});
const juste=(m)=>m&&m.var===(m.hautTete+8)+"px";
const sous=(m)=>m&&m.hautRond>=m.basTete;
const decrire=(m)=>m?("en-tete bas="+m.basTete+" rond haut="+m.hautRond+" --exhead="+m.var+" feuille haut="+m.hautFeuille):"rien";

/* 1. Ouverture simple */
await pg.evaluate(()=>openExploreMap({}));
await dors(1500);
let m1=await mesurer();
verifier("1 : --exhead colle a l'en-tete reel apres l'ouverture",juste(m1),decrire(m1));
verifier("1 : le rond est sous l'en-tete",sous(m1),decrire(m1));

/* 2. L'en-tete grandit APRES l'ouverture : une rangee de puces de plus,
   exactement ce que font des puces ou une police qui arrivent en retard. */
await pg.evaluate(()=>{
  const c=document.getElementById("explore-chips");
  const d=document.createElement("div");d.id="essai-rangee";d.style.cssText="height:34px;flex:0 0 100%";
  c.parentNode.insertBefore(d,c.nextSibling);
});
await dors(400);
let m2=await mesurer();
verifier("2 : l'en-tete a bien grandi (scene jouee)",m2&&m1&&m2.basTete>=m1.basTete+30,"avant="+(m1&&m1.basTete)+" apres="+(m2&&m2.basTete));
verifier("2 : --exhead suit l'en-tete qui grandit",juste(m2),decrire(m2));
verifier("2 : le rond reste sous l'en-tete",sous(m2),decrire(m2));
verifier("2 : la feuille commence sous l'en-tete",m2&&m2.hautFeuille>=m2.basTete,decrire(m2));
verifier("2 : l'apercu de la feuille ne glisse pas",m1&&m2&&Math.abs(m2.vue-m1.vue)<=1,"visible avant="+(m1&&m1.vue)+" apres="+(m2&&m2.vue));

/* 3. Il rapetisse de nouveau : le rond remonte, pas de trou. */
await pg.evaluate(()=>{document.getElementById("essai-rangee")?.remove();});
await dors(400);
let m3=await mesurer();
verifier("3 : --exhead suit l'en-tete qui rapetisse",juste(m3),decrire(m3));
verifier("3 : l'apercu de la feuille ne glisse pas",m1&&m3&&Math.abs(m3.vue-m1.vue)<=1,"visible avant="+(m1&&m1.vue)+" apres="+(m3&&m3.vue));

/* 4. L'ecran change de taille : titre long + ecran etroit = deux lignes. */
await pg.evaluate(()=>{const t=document.getElementById("explore-title");if(t){t.style.whiteSpace="normal";t.textContent="Une boisson au nom vraiment tres long qui passe sur plusieurs lignes";}});
await pg.setViewportSize({width:300,height:700});
await dors(500);
let m4=await mesurer();
verifier("4 : apres changement de taille, --exhead est juste",juste(m4),decrire(m4));
verifier("4 : le rond reste sous l'en-tete",sous(m4),decrire(m4));
await pg.setViewportSize({width:390,height:844});

/* 5. Fermer, faire grandir l'en-tete pendant qu'il est cache, rouvrir. */
await pg.evaluate(()=>closeExploreMap());
await dors(800);
await pg.evaluate(()=>{
  const c=document.getElementById("explore-chips");
  const d=document.createElement("div");d.id="essai-rangee2";d.style.cssText="height:40px;flex:0 0 100%";
  c.parentNode.insertBefore(d,c.nextSibling);
});
await pg.evaluate(()=>openExploreMap({}));
await dors(1500);
let m5=await mesurer();
verifier("5 : apres reouverture, --exhead est juste",juste(m5),decrire(m5));
verifier("5 : le rond est sous l'en-tete",sous(m5),decrire(m5));
verifier("5 : l'apercu de la feuille est le meme qu'a la premiere ouverture",m1&&m5&&Math.abs(m5.vue-m1.vue)<=1,"visible 1="+(m1&&m1.vue)+" 5="+(m5&&m5.vue));

/* 6 et 7. Une remesure ne doit RIEN reafficher d'autre que la feuille a sa
   place : ni le statut, ni les boutons flottants, ni la feuille rangee pendant
   un itineraire. Un premier jet appelait setExploreSheet, qui reaffichait tout
   par-dessus la fiche magasin et la banniere de route (vu par le controle). */
const etatVisible=()=>pg.evaluate(()=>{
  const st=document.getElementById("explore-status"), fab=document.getElementById("explore-add-fab"), sh=document.getElementById("explore-sheet");
  return {statut:st?st.style.display:"", fab:fab?fab.style.opacity:"", feuille:sh?sh.style.transform:""};
});
const grandir=(id,h)=>pg.evaluate(([id,h])=>{
  const c=document.getElementById("explore-chips");
  const d=document.createElement("div");d.id=id;d.style.cssText="height:"+h+"px;flex:0 0 100%";
  c.parentNode.insertBefore(d,c.nextSibling);
},[id,h]);
/* 6. Fiche d'un magasin ouverte (le vrai exploreShowCard). */
await pg.evaluate(()=>{const s=(window._exploreRawList&&window._exploreRawList[0])||{id:"o880000000",name:"Magasin 0",lat:50.84,lng:4.35,drinks:[],confirmations:{}};exploreShowCard(s);});
await dors(500);
const c6a=await etatVisible();
await grandir("essai-rangee3",30);
await dors(500);
const c6b=await etatVisible();
verifier("6 : fiche magasin ouverte, les boutons flottants restent caches",c6a.fab===c6b.fab,"avant="+c6a.fab+" apres="+c6b.fab);
verifier("6 : fiche magasin ouverte, le statut ne reapparait pas",c6a.statut===c6b.statut,"avant="+c6a.statut+" apres="+c6b.statut);
try{await pg.evaluate(()=>{if(typeof exploreHideCard==="function")exploreHideCard();});}catch(e){}
/* 7. Itineraire : l'etat que pose le code de route (feuille rangee a 110 %,
   statut et boutons caches, banniere #route-banner). */
await pg.evaluate(()=>{
  const sh=document.getElementById("explore-sheet");sh.style.transform="translateY(110%)";
  const st=document.getElementById("explore-status");if(st)st.style.display="none";
  setExploreFab(false);
  const b=document.createElement("div");b.id="route-banner";document.getElementById("explore-map-host").appendChild(b);
});
await dors(300);
const c7a=await etatVisible();
await grandir("essai-rangee4",30);
await dors(500);
const c7b=await etatVisible();
verifier("7 : itineraire, la feuille reste rangee",c7b.feuille==="translateY(110%)",c7b.feuille);
verifier("7 : itineraire, statut et boutons restent caches",c7a.statut===c7b.statut&&c7a.fab===c7b.fab,JSON.stringify(c7a)+" -> "+JSON.stringify(c7b));

verifier("aucune erreur JavaScript",erreurs.length===0,erreurs.slice(0,3).join(" | "));
await ctx.close(); await nav.close(); srv.close();

let ko=0;
for(const [nom,ok,det] of etapes){ if(!ok)ko++; console.log((ok?"  OK    ":"  ECHEC ")+nom+(det?"  ("+det+")":"")); }
console.log(`\nrond-legende : ${etapes.length-ko}/${etapes.length} — ${ko?ko+" ECHEC":"tout est vert"} (requetes externes coupees : ${sorties})`);
process.exit(ko?1:0);
