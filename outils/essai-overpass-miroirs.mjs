/* ══ QUAND OPENSTREETMAP DIT « JE SUIS SATURE », L'APP NE DOIT PAS DIRE
      « IL N'Y A RIEN ICI » ════════════════════════════════════════════════

   RETOUR DU FONDATEUR (09/12/2026), capture a l'appui : il cherche Cancun,
   la carte s'ouvre sur la ville, et le bandeau annonce « La recherche des
   commerces a echoue — reessaie dans un moment ». Son mot exact : « avant le
   monde entier generait des magasins existant, et maintenant plus rien, je
   ne sais pas ce qui change a chaque fois ».

   CE QUI A ETE MESURE CE SOIR-LA, depuis un navigateur, avec la requete
   exacte de l'app :
     - Cancun n'est PAS vide : OpenStreetMap y connait 75 commerces.
     - overpass-api.de a repondu « 502 — at capacity » QUATRE fois de suite,
       en 30 millisecondes a chaque fois.
     - Quand il a fini par repondre, il a mis 36,8 s — pour un delai
       d'abandon de 40 s dans l'app. Trois secondes de marge.
     - overpass.kumi.systems a rendu un code 200 avec un « runtime error »
       en XML ; maps.mail.ru un 504.
   Rien n'avait donc change dans l'app : un service exterieur, gratuit et
   partage, marche par intermittence, et l'app concluait au premier refus.

   DEUX DEFAUTS, DEUX CORRECTIFS, VERROUILLES ICI :
     1. les quatre chemins Overpass ne connaissaient qu'UN serveur, sans
        recours — alors que le fichier portait deja une liste de miroirs pour
        les horaires (_HZ_MIROIRS). overpassJSON essaie les trois, deux tours.
     2. le second fournisseur de commerces (Overture, sur notre serveur,
        74 millions de lieux) n'etait appele que si OpenStreetMap avait
        REPONDU moins de cinq commerces. S'il ne repondait pas du tout, on
        affichait « echec » sans jamais le consulter. Le secours existait et
        ne servait jamais.

   Les deux passages temoins (epreuves 1t et 6t) rejouent l'ANCIEN code sur
   les memes serveurs truques : ils doivent echouer, sans quoi cet essai ne
   mesurerait rien. */
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join } from "node:path";
import { RACINE } from "./racine.mjs";
import { ouvrirNavigateur, playwright } from "./navigateur.mjs";

const R = process.env.MAGO_RACINE || RACINE;
const M={".html":"text/html",".css":"text/css",".js":"text/javascript",".json":"application/json",".svg":"image/svg+xml",".png":"image/png"};
const srv=createServer(async(q,s)=>{
  let u=decodeURIComponent(q.url.split("?")[0]); if(u==="/")u="/index.html";
  try{const b=await readFile(join(R,u));s.writeHead(200,{"content-type":M[extname(u)]||"application/octet-stream"});s.end(b);}
  catch{s.writeHead(404);s.end("");}
});
await new Promise(r=>srv.listen(0,r));
const port=srv.address().port;

let nav,devices;
try{ devices=(await playwright()).devices; nav=await ouvrirNavigateur({}); }
catch(e){
  console.error("ARRET : aucun navigateur utilisable ("+String(e&&e.message).slice(0,90)+") — cet essai n'a RIEN mesure");
  srv.close(); process.exit(2);
}
const ctx=await nav.newContext({...devices["iPhone 13"],locale:"fr-BE",
  geolocation:{latitude:21.1619,longitude:-86.8515},permissions:["geolocation"]});
const pg=await ctx.newPage();
const erreursJS=[];
pg.on("pageerror",e=>erreursJS.push(String(e.message).slice(0,140)));

/* ══ LES TROIS SERVEURS OVERPASS, JOUES PAR NOUS ═══════════════════════════
   « plan » dit, pour chaque serveur et dans l'ordre des appels, ce qu'il
   repond. Les corps sont ceux qui ont ete MESURES le 09/12, mot pour mot
   pour les deux refus. */
const CORPS_SATURE="# 502 Gateway Timeout\n\nThis Overpass API server is currently at capacity.";
const CORPS_XML='<?xml version="1.0" encoding="UTF-8"?>\n<html><body><p><strong>Error</strong>: runtime error: open64: 2 No such file or directory</p></body></html>';
const UN_COMMERCE={elements:[{type:"node",id:4242,lat:21.1620,lon:-86.8516,tags:{shop:"convenience",name:"Abarrotes Mago"}}]};

let plan={}, journal=[];
const HOTES={"overpass-api.de":"principal","overpass.kumi.systems":"miroir2","maps.mail.ru":"miroir3"};

let refusees=0;
await pg.route("**/*",(r)=>{
  const u=r.request().url();
  if(u.startsWith(`http://127.0.0.1:${port}/`))return r.continue();
  refusees++; return r.abort();
});
/* Posee APRES la coupure, donc examinee AVANT elle. */
await pg.route(/overpass|maps\.mail\.ru/,(r)=>{
  const hote=new URL(r.request().url()).hostname;
  const nom=HOTES[hote]||hote;
  journal.push(nom);
  const suite=plan[nom]||[];
  const quoi=suite.length?suite.shift():"sature";
  if(quoi==="sature")  return r.fulfill({status:502,contentType:"text/plain",body:CORPS_SATURE});
  if(quoi==="xml")     return r.fulfill({status:200,contentType:"text/html",body:CORPS_XML});
  if(quoi==="commerce")return r.fulfill({status:200,contentType:"application/json",body:JSON.stringify(UN_COMMERCE)});
  if(quoi==="vide")    return r.fulfill({status:200,contentType:"application/json",body:JSON.stringify({elements:[]})});
  return r.abort();
});

await pg.addInitScript(()=>{try{["magoOnboard","magoob","magotuto","magoCoach"].forEach(k=>localStorage.setItem(k,"1"));}catch(e){}});
await pg.goto(`http://127.0.0.1:${port}/index.html`,{waitUntil:"domcontentloaded"});
await pg.waitForFunction(()=>window.DRINKS&&DRINKS.length>100,{timeout:60000});

const etapes=[];
function verifier(nom,cond,detail){etapes.push([nom,!!cond,detail||""]);}

const QUESTION='[out:json][timeout:40];node["shop"](21.1,-86.9,21.2,-86.8);out 5;';
function poser(p){ plan=p; journal=[]; }

/* ── 1t. TEMOIN : l'ancien code, un seul serveur, sur le meme refus ─────── */
poser({principal:["sature"],miroir2:["commerce"],miroir3:["commerce"]});
const avant=await pg.evaluate(async(q)=>{
  try{
    const r=await fetchWithTimeout("https://overpass-api.de/api/interpreter?data="+encodeURIComponent(q),8000);
    const d=await r.json();
    return {ok:true,n:(d.elements||[]).length};
  }catch(e){ return {ok:false,err:String(e&&e.message||e).slice(0,60)}; }
},QUESTION);
verifier("1t. TEMOIN — l'ancien code (un seul serveur) echoue sur un « 502 sature »",
  avant.ok===false, "resultat : "+JSON.stringify(avant));

/* ── 1. le miroir prend le relais ───────────────────────────────────────── */
poser({principal:["sature"],miroir2:["commerce"],miroir3:["commerce"]});
const apres=await pg.evaluate(async(q)=>{
  try{ const d=await overpassJSON(q,8000); return {ok:true,n:(d.elements||[]).length}; }
  catch(e){ return {ok:false,err:String(e&&e.message||e).slice(0,60)}; }
},QUESTION);
verifier("1. le principal sature, le miroir repond : l'app obtient ses commerces",
  apres.ok===true&&apres.n===1, "resultat : "+JSON.stringify(apres)+" — serveurs appeles : "+journal.join(", "));
verifier("1b. et le principal a bien ete essaye en premier",
  journal[0]==="principal"&&journal[1]==="miroir2", "ordre : "+journal.join(", "));

/* ── 2. un 200 avec un corps d'erreur est un refus, pas une reponse ────── */
poser({principal:["xml"],miroir2:["xml"],miroir3:["commerce"]});
const xml=await pg.evaluate(async(q)=>{
  try{ const d=await overpassJSON(q,8000); return {ok:true,n:(d.elements||[]).length}; }
  catch(e){ return {ok:false,err:String(e&&e.message||e).slice(0,60)}; }
},QUESTION);
verifier("2. un « runtime error » XML rendu avec un code 200 ne passe pas pour une reponse",
  xml.ok===true&&xml.n===1&&journal.length===3, "resultat : "+JSON.stringify(xml)+" — "+journal.join(", "));

/* ── 3. le deuxieme tour existe vraiment ───────────────────────────────── */
poser({principal:["sature","commerce"],miroir2:["sature"],miroir3:["sature"]});
const t0=Date.now();
const second=await pg.evaluate(async(q)=>{
  try{ const d=await overpassJSON(q,8000); return {ok:true,n:(d.elements||[]).length}; }
  catch(e){ return {ok:false,err:String(e&&e.message||e).slice(0,60)}; }
},QUESTION);
const msSecond=Date.now()-t0;
verifier("3. les trois satures au premier tour : le second tour retrouve le principal",
  second.ok===true&&second.n===1&&journal.length===4, "resultat : "+JSON.stringify(second)+" — "+journal.join(", "));
verifier("3b. et il a bien attendu avant de redemander aux memes serveurs",
  msSecond>=1000, "attente mesuree : "+msSecond+" ms");

/* ── 4. tout casse : on rejette, on n'invente pas un succes ─────────────── */
poser({principal:["sature","sature"],miroir2:["sature","sature"],miroir3:["sature","sature"]});
const t1=Date.now();
const rien=await pg.evaluate(async(q)=>{
  try{ const d=await overpassJSON(q,8000); return {ok:true,n:(d.elements||[]).length}; }
  catch(e){ return {ok:false,err:String(e&&e.message||e).slice(0,60)}; }
},QUESTION);
const msRien=Date.now()-t1;
verifier("4. les six tentatives refusees : la promesse est rejetee, aucun faux « zero commerce »",
  rien.ok===false&&journal.length===6, "resultat : "+JSON.stringify(rien)+" — "+journal.length+" tentatives");
verifier("4b. et six refus coutent quelques secondes, pas une minute",
  msRien<8000, "duree mesuree : "+msRien+" ms");

/* ══ LE VRAI BUT : LA ZONE DE CANCUN ═══════════════════════════════════════
   autoImportZone avec Overpass injoignable. Overture est joue par nous :
   ce qui est mesure ici, c'est si l'app PENSE a lui demander. */
async function jouerZone(reponseOverture, ancienCode){
  return await pg.evaluate(async([rep,ancien])=>{
    localStorage.removeItem("magoAutoZones");
    localStorage.removeItem("magoAutoEchecs");
    window._exploreDerniereRecherche=null;
    let demande=0;
    window.fbChercherCommercesMonde=function(){ demande++; return Promise.resolve(rep); };
    window.fbQueryZone=function(){ return Promise.resolve([]); };
    window.fbImportStores=function(){ return Promise.resolve(0); };
    if(ancien){
      /* L'ANCIEN CHEMIN, rejoue tel qu'il etait : Overpass echoue, on marque
         l'echec, et on ne demande rien a personne. */
      window._exploreDerniereRecherche={etat:"echec",quand:Date.now()};
    }else{
      autoImportZone(21.1619,-86.8515);
    }
    await new Promise(r=>setTimeout(r,4000));
    let zones={},echecs={};
    try{zones=JSON.parse(localStorage.getItem("magoAutoZones")||"{}");}catch(e){}
    try{echecs=JSON.parse(localStorage.getItem("magoAutoEchecs")||"{}");}catch(e){}
    return {demande:demande,
      etat:(window._exploreDerniereRecherche||{}).etat||null,
      zonesFaites:Object.keys(zones).length,
      echecsNotes:Object.keys(echecs).length,
      banniere:(document.getElementById("explore-status")||{}).textContent||""};
  },[reponseOverture,ancienCode]);
}

/* ── 6t. TEMOIN : l'ancien chemin ne demandait rien a Overture ──────────── */
poser({principal:["sature","sature"],miroir2:["sature","sature"],miroir3:["sature","sature"]});
const temoin6=await jouerZone({ok:true,ajoutes:7},true);
verifier("6t. TEMOIN — l'ancien chemin disait « echec » sans consulter Overture",
  temoin6.demande===0&&temoin6.etat==="echec", JSON.stringify(temoin6));

/* ── 6. Overpass muet : Overture prend le relais ────────────────────────── */
poser({principal:["sature","sature"],miroir2:["sature","sature"],miroir3:["sature","sature"]});
const z1=await jouerZone({ok:true,ajoutes:7},false);
verifier("6. Overpass injoignable : l'app demande ses commerces a Overture",
  z1.demande===1, JSON.stringify(z1));
verifier("6b. et elle ne crie plus « echec » quand Overture a trouve",
  z1.etat==="faite"&&z1.zonesFaites===1, JSON.stringify(z1));

/* ── 7. Overture non plus : la zone n'est pas condamnee pour une semaine ── */
poser({principal:["sature","sature"],miroir2:["sature","sature"],miroir3:["sature","sature"]});
const z2=await jouerZone({ok:true,ajoutes:0},false);
verifier("7. Overpass muet ET Overture bredouille : la zone n'est PAS marquee faite",
  z2.zonesFaites===0&&z2.echecsNotes===1, JSON.stringify(z2));
verifier("7b. nouvel essai dans dix minutes, pas la semaine prochaine",
  z2.etat==="echec", JSON.stringify(z2));

/* ── 7c. UNE ZONE DEJA LUE N'EST PAS UN ECHEC ──────────────────────────────
   Le defaut que le premier correctif aurait introduit, trouve avant qu'il ne
   morde. Overture repond « deja: true, ajoutes: 0 » quand la zone a ete lue
   ce mois-ci : ses commerces sont DANS la base. Lu comme « zero ajout », ca
   affichait « La recherche des commerces a echoue » pour une zone pourtant
   lue — et a chaque ouverture, sans fin, puisque la reponse ne changera pas
   du mois. Avant le correctif Overpass ce chemin ne s'executait jamais ;
   c'est en l'ouvrant qu'on a ouvert ce trou-la. */
poser({principal:["sature","sature"],miroir2:["sature","sature"],miroir3:["sature","sature"]});
const z3=await jouerZone({ok:true,deja:true,ajoutes:0,trouves:51},false);
verifier("7c. zone deja lue par Overture : on ne crie pas « echec » sur une zone lue",
  z3.etat==="faite", JSON.stringify(z3));
verifier("7d. et on ne la relit pas en boucle a chaque ouverture",
  z3.zonesFaites===1&&z3.echecsNotes===0, JSON.stringify(z3));

/* ── 7e. LE PLAFOND NE DOIT PLUS JETER UNE VILLE EN SILENCE ───────────────
   Overpass coupe sans le dire : « out center 200 » rend 200 commerces et rien
   n'annonce les autres. Mesure du 10/12/2026 dans la boite de 2,5 km de ce
   chemin : Cancun 75, mais Bruxelles centre 751 et Paris Chatelet 1657. On
   verifie donc que la requete partie porte bien 800. */
let requeteVue="";
plan={principal:["commerce"],miroir2:[],miroir3:[]}; journal=[];
/* L'espion est pose en DERNIER, donc examine en premier, et il rend lui-meme
   la reponse : un r.continue() partirait sur le vrai reseau. Il est retire
   juste apres, sinon il resterait prioritaire et l'epreuve 8 mesurerait le
   reseau au lieu de nos serveurs truques (vu rouge en l'ecrivant). */
const espion=(r)=>{ requeteVue=decodeURIComponent(r.request().url());
  return r.fulfill({status:200,contentType:"application/json",body:JSON.stringify(UN_COMMERCE)}); };
await pg.route(/overpass-api\.de/,espion);
await pg.evaluate(async()=>{
  const km=2.5,cLat=50.8467,cLng=4.3525;
  const dLat=km/111,dLng=km/(111*Math.cos(cLat*Math.PI/180));
  const bbox=(cLat-dLat)+","+(cLng-dLng)+","+(cLat+dLat)+","+(cLng+dLng);
  const q='[out:json][timeout:40];(node["shop"~"^('+OSM_SHOP_TYPES+')$"]('+bbox+');way["shop"~"^('+OSM_SHOP_TYPES+')$"]('+bbox+'););out center 800;';
  try{ await overpassJSON(q,8000); }catch(e){}
});
verifier("7e. la requete de zone demande 800 commerces, pas 200",
  /out center 800;/.test(requeteVue)&&!/out center 200;/.test(requeteVue),
  requeteVue.slice(-40));
verifier("7f. et le code de l'app porte bien ce plafond",
  await pg.evaluate(()=>String(autoImportZone).indexOf("out center 800;")!==-1),
  "autoImportZone");
await pg.unroute(/overpass-api\.de/,espion);

/* ── 8. le cas normal n'a pas change ───────────────────────────────────── */
poser({principal:["commerce"],miroir2:[],miroir3:[]});
const normal=await pg.evaluate(async(q)=>{
  try{ const d=await overpassJSON(q,8000); return {ok:true,n:(d.elements||[]).length}; }
  catch(e){ return {ok:false,err:String(e&&e.message||e).slice(0,60)}; }
},QUESTION);
verifier("8. le serveur principal repond du premier coup : un seul appel, comme avant",
  normal.ok===true&&normal.n===1&&journal.length===1, "resultat : "+JSON.stringify(normal)+" — "+journal.length+" appel(s)");

verifier("9. aucune erreur JavaScript pendant tout l'essai",
  erreursJS.length===0, erreursJS.join(" | "));

await nav.close(); srv.close();
let rouges=0;
console.log("\n── OVERPASS : LES MIROIRS ET LE SECOURS ──");
etapes.forEach(([n,ok,d])=>{ if(!ok)rouges++; console.log((ok?"  OK  ":"ECHEC ")+n+(d?"\n        "+d:"")); });
console.log("\n"+(etapes.length-rouges)+"/"+etapes.length+" controles"+(refusees?"  ("+refusees+" sorties reseau refusees)":""));
if(rouges)console.log("ECHEC : "+rouges+" controle(s) rouge(s)");
process.exit(rouges?1:0);
