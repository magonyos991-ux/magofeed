/* ══ LES HORAIRES QUE L'IMPORT AVAIT PERDUS REVIENNENT-ILS ? ═══════════════
   Mesure sur la production : a Paris, 18 % des magasins avaient des
   horaires, alors qu'OpenStreetMap en connait pour la majorite de ceux qui
   n'en ont pas, sous leur propre identifiant. Le filtre « Ouvert » ecartait
   donc presque tout Paris comme « horaire inconnu ».
   Ce controle rejoue la scene avec de VRAIES lignes Overpass (Paris,
   novembre 2026, outils/donnees-essai/overpass-paris-horaires.tsv) :
     1. le serveur principal est sature (sa vraie reponse « at capacity ») :
        l'app doit passer au miroir ;
     2. les magasins a moins de 250 m de leur element OSM recoivent ses
        horaires ; un magasin au MEME identifiant mais a 3 km n'en recoit pas ;
     3. les horaires trouves partent vers la base (un seul lot) et restent
        sur l'appareil ;
     4. « N ouvert(s) · M horaire(s) inconnu(s) » compte les deux sur la
        meme zone, et le nombre d'inconnus baisse. */

/* ══ CE QUI A CHANGE LE 30/11, ET CE QUI N'AVAIT PAS BESOIN DE CHANGER ═════
   LE NAVIGATEUR. Il etait lance par deux chemins ecrits en dur
   (/opt/node22/lib/node_modules/playwright et /opt/pw-browsers/chromium) qui
   n'existent que dans ce conteneur : ailleurs, l'import echouait avant la
   premiere ligne utile, et c'est une des raisons pour lesquelles cet essai ne
   tourne dans aucun workflow. Il sort maintenant de navigateur.mjs, qui
   cherche le vrai Chromium la ou il peut etre.

   L'EXTERIEUR. Mesure du 29/11 au compteur de requetes : une page de Magofeed
   servie SANS coupure charge le SDK Firebase depuis www.gstatic.com, appelle
   POST identitytoolkit.googleapis.com/v1/accounts:signUp — donc CREE un compte
   anonyme dans la base de PRODUCTION — puis ecrit presence/{uid}.
   CET essai-ci ne le faisait pas : depuis sa premiere version il abandonnait
   deja gstatic.com et googleapis.com, donc aucun compte n'est ne de ses
   passages. Mais il nommait huit motifs d'hotes dans quatre routes, et ce
   qu'il ne nommait pas sortait pour de vrai. La coupure posee plus bas inverse
   la regle — seul notre serveur local passe — et elle COMPTE ce qu'elle
   refuse, ce qui donne le chiffre exact de ce qu'on ignorait :
       46 requetes externes sur un passage, vers six hotes.
       33 vers cinq hotes que l'ancienne route nommait deja (tile.openstreetmap
          .org 17, images.openfoodfacts.org 9, www.gstatic.com 5,
          cdnjs.cloudflare.com 1, fonts.googleapis.com 1).
       13 vers world.openfoodfacts.org, que son motif NE couvrait PAS :
          « images.openfoodfacts.org » ne correspond pas a « world. ». Treize
          vraies requetes quittaient la machine a chaque lancement.
   D'autres hotes d'index.html echappaient aussi a l'ancienne route
   (nominatim.openstreetmap.org, routing.openstreetmap.de, logo.clearbit.com,
   les fonctions cloud) : cette scene ne les appelle pas, donc rien n'a ete
   mesure vers eux — ils etaient seulement sans coupure. La route etroite a
   disparu : son motif est entierement inclus dans la coupure, et ses 33
   requetes entrent desormais dans le compte du bilan au lieu d'etre muettes.
   Passage de verification du 30/11, apres conversion : 11 controles verts,
   0 erreur JS, 46 requetes refusees, 0 requete aboutie dehors, code 0.
   Le fichier belge n'est pas concerne : hors coquille native,
   _cheminsHoraires() ne rend que le chemin RELATIF, donc horaires-osm-be.json
   arrive de notre serveur local et non de github.io. */
import { ouvrirNavigateur } from "./navigateur.mjs";
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { readFileSync } from "node:fs";
import { extname, join } from "node:path";
import { RACINE } from "./racine.mjs";

const R=RACINE;
const M={".html":"text/html",".css":"text/css",".js":"text/javascript",".json":"application/json",".svg":"image/svg+xml",".png":"image/png"};
const CDN=[
  ["/x/leaflet.js","https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.js","text/javascript"],
  ["/x/leaflet.css","https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.css","text/css"],
  ["/x/cluster.js","https://cdnjs.cloudflare.com/ajax/libs/leaflet.markercluster/1.5.3/leaflet.markercluster.js","text/javascript"]
];
const cache={};
for(const [chemin,url] of CDN){
  /* CODE 2, PAS 1. Ce telechargement se fait cote Node, avant le navigateur :
     la coupure ne le concerne pas, et un CDN injoignable ne dit rien de
     l'application. Il dit « je n'ai pas pu mesurer ». Le fetch nu sortait
     aussi en code 1 par rejet non attrape : il est attrape. */
  let r;
  try{r=await fetch(url);}
  catch(e){console.error("ARRET : "+url+" injoignable ("+String(e&&e.message).slice(0,90)+") — cet essai n'a RIEN mesure");process.exit(2);}
  if(!r.ok){console.error("ARRET : impossible de telecharger "+url+" ("+r.status+") — cet essai n'a RIEN mesure");process.exit(2);}
  cache[chemin]=await r.text();
}
const TSV=readFileSync(join(R,"outils/donnees-essai/overpass-paris-horaires.tsv"),"utf8");
const LIGNES=TSV.split("\n").filter(l=>l.split("\t").length>=5).map(l=>{const c=l.split("\t");return {tp:c[0],id:c[1],la:+c[2],lo:+c[3]};});
/* ══ UN JEU DE DONNEES VIDE RENDRAIT TROIS CONTROLES VERTS SANS RIEN MESURER
   Si LIGNES est vide, total vaut 0 : « avecHeures>=Math.floor(total*0.95) »
   devient 0>=0, et les deux controles suivants comparent 0 a 0. Trois verts
   sur zero magasin. Ce fichier porte 60 lignes utilisables au 30/11 ; sous
   deux lignes la scene n'existe meme pas (il faut l'homonyme lointain, qui
   est LIGNES[0], et au moins un proche). Code 2, pas code 0. */
if(LIGNES.length<2){
  console.error("ARRET : outils/donnees-essai/overpass-paris-horaires.tsv ne donne que "
    +LIGNES.length+" ligne(s) utilisable(s), il en faut au moins 2 — cet essai n'a RIEN mesure");
  process.exit(2);
}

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
  /* CODE 2 : « je n'ai pas pu mesurer », et non « tout va bien ». */
  console.error("ARRET : aucun navigateur utilisable ("+String(e&&e.message).slice(0,90)+") — cet essai n'a RIEN mesure");
  srv.close(); process.exit(2);
}
const ctx=await nav.newContext({viewport:{width:390,height:844},serviceWorkers:"block",
  geolocation:{latitude:48.83,longitude:2.33},permissions:["geolocation"],locale:"fr-BE"});
const pg=await ctx.newPage();
const erreurs=[];
pg.on("pageerror",e=>erreurs.push("ERREUR JS : "+String(e.message).slice(0,140)));

/* ══ LA COUPURE, POSEE AVANT LES DOUBLURES ET AVANT LE PREMIER GOTO ═══════
   L'HOTE EXACT COMPTE : le goto plus bas vise 127.0.0.1, pas localhost, et
   startsWith ne les confond pas. Une coupure ecrite sur « localhost »
   refuserait notre propre page et cet essai ne mesurerait plus rien.
   L'ORDRE COMPTE AUSSI, et il a ete mesure le 30/11 : entre deux routes qui
   correspondent toutes les deux a une requete, Playwright donne la main a la
   DERNIERE enregistree. La coupure est donc posee en PREMIER, pour que les
   trois doublures qui suivent gardent leurs URL. Posee apres elles, elle les
   tuerait en silence : l'essai resterait vert en ayant perdu la scene du
   serveur sature, qui est precisement ce qu'il mesure.
   Firebase tombe ici avec le reste, et pas seulement pour la base de
   production : s'il arrivait, son module reinstallerait sa vraie ecriture
   par-dessus la capture de fbSaveHoursBatch faite plus bas. */
const estLocal=(u)=>u.startsWith(`http://127.0.0.1:${port}/`)||/^(data|blob|chrome-error):/.test(u);
/* Les deux doublures Overpass sont fabriquees par Playwright : elles ne
   quittent pas la machine, donc elles ne comptent pas comme fuite. */
const estDoublure=(u)=>/overpass-api\.de|maps\.mail\.ru/.test(u);
let refusees=0;const hotes={};const fuites=[];
/* Une requete qui ABOUTIT dehors veut dire que la coupure a laisse passer
   quelque chose : le bilan ne peut plus etre vert (voir le bas du fichier). */
pg.on("requestfinished",q=>{const u=q.url();if(!estLocal(u)&&!estDoublure(u))fuites.push(u.slice(0,100));});
await pg.route("**/*",(r)=>{
  const u=r.request().url();
  if(estLocal(u))return r.continue();
  refusees++;
  try{const h=new URL(u).host;hotes[h]=(hotes[h]||0)+1;}catch(e){}
  return r.abort();
});
/* Le serveur principal SATURE : sa vraie reponse, en 200 avec un texte. */
let principal=0,miroir=0;
await pg.route(/overpass-api\.de/,r=>{principal++;r.fulfill({status:200,contentType:"text/plain",
  body:"# 502 Gateway Timeout\n\nThis Overpass API server is currently at capacity."});});
await pg.route(/maps\.mail\.ru/,r=>{miroir++;r.fulfill({status:200,contentType:"text/csv",body:TSV,
  headers:{"access-control-allow-origin":"*"}});});
await pg.route(/overpass\.kumi\.systems/,r=>r.abort());
await pg.addInitScript(()=>{try{["magoOnboard","magoob","magotuto","magoCoach"].forEach(function(k){localStorage.setItem(k,"1");});localStorage.removeItem("magoHorairesZone");}catch(e){}
  // samedi 10 h : la plupart des commerces dont on connait l'horaire sont ouverts
  window.__forceNow=new Date(2026,10,28,10,0).getTime();});
await pg.goto(`http://127.0.0.1:${port}/index.html`);
await pg.waitForFunction(()=>window.DRINKS&&DRINKS.length>100,{timeout:40000});
await pg.evaluate(()=>{try{document.getElementById("onboarding")?.remove();}catch(e){}});
await pg.addScriptTag({url:"/x/leaflet.js"});
await pg.addScriptTag({url:"/x/cluster.js"});
await pg.addStyleTag({url:"/x/leaflet.css"});

const etapes=[];
function verifier(nom,cond,detail){etapes.push([nom,!!cond,detail||""]);}

const r=await pg.evaluate(async(LIGNES)=>{
  const dors=ms=>new Promise(r=>setTimeout(r,ms));
  window.userLat=48.83;window.userLng=2.33;
  /* Capture de l'ecriture vers la base. */
  window.__ecrits=[];
  window.fbSaveHoursBatch=function(p){window.__ecrits.push(p.length);return Promise.resolve(p.length);};
  const zone=[];
  LIGNES.slice(1).forEach((l,i)=>{
    /* a ~20 m de l'element OSM, sans horaires, identifiant « o<num> » */
    zone.push({id:"o"+l.id,fbId:"o"+l.id,name:"Commerce "+i,lat:l.la+0.00015,lng:l.lo+0.0001,drinks:[1],confirmations:{},dist:0});
  });
  /* Un magasin dont l'identifiant EXISTE dans OSM, mais a 3 km de l'element
     qui le porte (coincidence de numeros noeud/chemin, ou fiche mal placee) :
     il ne doit RIEN recevoir. */
  zone.push({id:"o"+LIGNES[0].id,fbId:"o"+LIGNES[0].id,name:"Homonyme lointain",lat:LIGNES[0].la+0.027,lng:LIGNES[0].lo,drinks:[1],confirmations:{},dist:0});
  /* Magasins sans identifiant OSM : hors champ, ils gardent leur etat. */
  for(let i=0;i<5;i++)zone.push({id:"m"+i,fbId:"m"+i,name:"Saisi "+i,lat:48.832+i*0.0003,lng:2.335,drinks:[1],confirmations:{},dist:0});
  window.STORES.length=0;
  window.fbQueryZone=function(){return Promise.resolve(zone.slice());};
  openExploreMap({});await dors(2000);
  /* Toute la zone du jeu d'essai a l'ecran (il couvre ~8 km de large). */
  exploreMap.fitBounds(L.latLngBounds(zone.map(s=>[s.lat,s.lng])),{animate:false});await dors(1500);
  /* « Ouvert » allume AVANT le comblement */
  window._exploreChips=window._exploreChips||{};window._exploreChips.open=true;
  exploreLoadStores(true);await dors(600);
  const avant={inc:window._exploreInconnus,titre:(document.getElementById("explore-sheet-title")||{}).textContent};
  await dors(6000);       // 1,2 s de pause + la requete + le nouveau rendu
  exploreLoadStores(true);await dors(800);
  const apres={inc:window._exploreInconnus,titre:(document.getElementById("explore-sheet-title")||{}).textContent};
  const raw=window._exploreRawList||[];
  const homonyme=raw.find(s=>s.name==="Homonyme lointain");
  const avecHeures=raw.filter(s=>/^o\d+$/.test(String(s.id))&&s.hours).length;
  const cacheLocal=JSON.parse(localStorage.getItem("magoHorairesZone")||"{}");
  return {avant,apres,avecHeures,total:LIGNES.length-1,homonyme:homonyme?(homonyme.hours||null):"absent",
    ecrits:window.__ecrits,cache:Object.keys(cacheLocal.trouves||{}).length};
},LIGNES);

verifier("serveur sature : on a bien essaye le principal",principal>=1,"principal="+principal);
verifier("serveur sature : le miroir a repondu",miroir>=1,"miroir="+miroir);
verifier("horaires retrouves sur les magasins proches",r.avecHeures>=Math.floor(r.total*0.95),r.avecHeures+"/"+r.total);
verifier("meme identifiant a 3 km : rien recu",r.homonyme===null,"homonyme="+r.homonyme);
verifier("tout ce qui est trouve part vers la base",r.ecrits.reduce((a,b)=>a+b,0)===r.avecHeures,JSON.stringify(r.ecrits));
verifier("gardes sur l'appareil",r.cache===r.avecHeures,"cache="+r.cache);
verifier("le nombre d'inconnus baisse",r.apres.inc<r.avant.inc,r.avant.inc+" -> "+r.apres.inc);
verifier("la phrase du titre suit",String(r.apres.titre).indexOf(String(r.apres.inc))!==-1,r.apres.titre);

/* Deuxieme passage : plus aucune requete (tout est connu ou deja essaye). */
const avantRequetes=principal+miroir;
await pg.evaluate(async()=>{exploreLoadStores(true);await new Promise(r=>setTimeout(r,3000));});
verifier("une zone deja comblee ne redemande rien",principal+miroir===avantRequetes,(principal+miroir-avantRequetes)+" requete(s) de plus");

/* Les horaires trouves se RELISENT comme OpenStreetMap les publie, a toute
   heure. La relecture adversariale l'a montre : relus comme une saisie
   humaine, « Su » devenait muet (dimanche « Ferme ») et une virgule entre
   deux plages creait une plage sans jour (« Ouvert » le dimanche). Le samedi
   10 h du controle ci-dessus ne pouvait pas le voir. */
const relu=await pg.evaluate(()=>{
  const moments=[new Date(2026,10,29,11,0),new Date(2026,10,29,15,0),new Date(2026,11,1,13,0),new Date(2026,11,1,15,0),new Date(2026,11,2,20,0)];
  const ouvert=(rules,now)=>{if(!rules)return null;const day=now.getDay(),t=now.getHours()*60+now.getMinutes();let o=false;
    rules.forEach(r=>r.ranges.forEach(([a,b])=>{if(b>a){if(r.days.includes(day)&&t>=a&&t<b)o=true;}else{if(r.days.includes(day)&&t>=a)o=true;if(r.days.includes((day+6)%7)&&t<b)o=true;}}));return o;};
  let total=0,faux=0;const ex=[];
  (window._exploreRawList||[]).filter(s=>/^o\d+$/.test(String(s.id))&&s.hours).forEach(s=>{
    const vrai=parseOSMHours(_reparerSeparateur(s.hours));
    moments.forEach(m=>{total++;const lu=openInfo(s,m).open;if(lu!==ouvert(vrai,m)){faux++;if(ex.length<2)ex.push(s.hours+" @"+m.toString().slice(0,10));}});
  });
  return {total,faux,ex};
});
verifier("relus comme OSM, dimanche et semaine",relu.total>0&&relu.faux===0,relu.faux+"/"+relu.total+" "+relu.ex.join(" | "));

/* Le fichier belge n'est pas encore arrive : un magasin qui s'y trouve n'est
   pas cherche sur le reseau (l'app a deja son horaire dans sa poche). */
const avantBE=principal+miroir;
await pg.evaluate(async()=>{
  window.__horairesGardes=[HORAIRES_OSM,_horairesEtat];
  HORAIRES_OSM=null;_horairesEtat=1;
  const bxl=[];for(let i=0;i<12;i++)bxl.push({id:"o"+(880000000+i),fbId:"o"+(880000000+i),name:"Bruxelles "+i,lat:50.84+i*0.001,lng:4.35,drinks:[1],confirmations:{}});
  comblerHorairesZone(bxl);await new Promise(r=>setTimeout(r,1500));
  HORAIRES_OSM=window.__horairesGardes[0];_horairesEtat=window.__horairesGardes[1];
});
verifier("fichier belge en route : pas de requete en double",principal+miroir===avantBE,(principal+miroir-avantBE)+" requete(s)");

console.log("\n  LES HORAIRES PERDUS A L'IMPORT REVIENNENT-ILS ?\n");
let ko=0;
for(const [nom,ok,det] of etapes){
  if(!ok)ko++;
  console.log("   "+(ok?"ok  ":"ECHEC")+"  "+nom.padEnd(48)+" "+det);
}
console.log("\n  erreurs JavaScript : "+erreurs.length);
erreurs.slice(0,4).forEach(e=>console.log("    "+e));
console.log("  requetes refusees par la coupure : "+refusees
  +(refusees?" ("+Object.keys(hotes).sort().map(h=>h+" x"+hotes[h]).join(", ")+")":""));

/* ══ CE QUI EST COMPTE DOIT DECIDER ═══════════════════════════════════════
   Quatre fois en deux jours ce depot a retire un compteur calcule, imprime, et
   qui n'entrait dans aucune decision ; le dernier etait les requetes externes
   abouties de essai-service-worker, ecrites au bilan d'un essai qui sortait
   vert quand meme. Les deux compteurs de la coupure pesent donc ici :
     - une requete qui ABOUTIT dehors contamine la mesure -> code 1 ;
     - zero requete refusee veut dire que la coupure n'a rien vu passer, donc
       que la page n'a pas charge ou que la route n'est plus posee -> code 2,
       « je n'ai pas pu mesurer », et surtout pas un bilan vert.
   Quand les deux s'appliquent, 1 l'emporte sur 2 : un controle rouge est un
   echec, pas un doute. */
if(fuites.length){
  console.log("  FUITE : "+fuites.length+" requete(s) vers l'exterieur ont abouti — l'isolement n'est plus tenu");
  fuites.slice(0,6).forEach(u=>console.log("    "+u));
}
const muette=refusees===0;
if(muette)console.log("  COUPURE MUETTE : aucune requete externe refusee — la page n'a pas charge, ou la coupure n'est plus posee");
const soucis=[];
if(ko)soucis.push(ko+" CONTROLE(S) EN ECHEC");
if(erreurs.length)soucis.push(erreurs.length+" ERREUR(S) JAVASCRIPT");
if(fuites.length)soucis.push(fuites.length+" FUITE(S) VERS L'EXTERIEUR");
if(muette)soucis.push("RIEN MESURE");
console.log("\n  "+(soucis.length?soucis.join(" · "):"TOUT EST VERT"));
await nav.close(); srv.close();
process.exit((ko||erreurs.length||fuites.length)?1:(muette?2:0));
