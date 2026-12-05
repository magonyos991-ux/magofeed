/* ══ « CARTE » N'EST PAS « ITINERAIRE » ════════════════════════════════════
   Le bouton « Carte » d'une fiche magasin appelle montrerMagasinSurCarte, qui
   appelle showRouteToStore(..., sansCompter=true). Ce quatrieme parametre
   n'etait lu que pour ne pas compter une visite ; or la fonction a DEUX
   sorties qui refermaient la carte et rouvraient la fiche — le magasin a plus
   de 50 km, et le trace qui echoue. Depuis une fiche, le bouton avait donc
   l'air mort : « quand j'appuie sur carte ca me remet directement dans
   detail ». Systematique a l'etranger, ou tout magasin regarde depuis chez soi
   est a plus de 50 km.

   CE QUE CET ESSAI MESURE : les deux sorties honorent sansCompter. Chaque cas
   est double d'un CONTROLE en mode itineraire, qui doit, lui, continuer
   d'ouvrir la fiche : sans ce controle, un zero ne prouverait rien — il
   pourrait venir d'une sonde qui ne detecte rien.

   LE RESEAU EST COUPE, sauf notre propre serveur. Sans cela la page charge
   Firebase depuis gstatic, appelle identitytoolkit/accounts:signUp et CREE un
   compte anonyme dans la vraie base a chaque passage. La coupure sert aussi a
   l'essai : elle fait echouer le calcul d'itineraire pour de vrai, ce qui
   declenche la seconde sortie sans avoir a la simuler. */
import { ouvrirNavigateur } from "./navigateur.mjs";
import { RACINE } from "./racine.mjs";
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join } from "node:path";

const M={".html":"text/html",".css":"text/css",".js":"text/javascript",".json":"application/json",".svg":"image/svg+xml",".png":"image/png"};
const srv=createServer(async(q,s)=>{let u=decodeURIComponent(q.url.split("?")[0]);if(u==="/")u="/index.html";
 try{const b=await readFile(join(RACINE,u));s.writeHead(200,{"content-type":M[extname(u)]||"application/octet-stream"});s.end(b);}
 catch{s.writeHead(404);s.end("");}});
await new Promise(r=>srv.listen(0,r));
const port=srv.address().port;

const nav=await ouvrirNavigateur();
const ctx=await nav.newContext({viewport:{width:390,height:844},
  geolocation:{latitude:50.8793,longitude:4.3511},permissions:["geolocation"],locale:"fr-BE"});
const pg=await ctx.newPage();
const errs=[]; pg.on("pageerror",e=>errs.push(String(e.message).slice(0,160)));

let refusees=0;
await pg.route("**/*",(r)=>{
  if(r.request().url().startsWith(`http://127.0.0.1:${port}/`))return r.continue();
  refusees++; return r.abort();
});
await pg.addInitScript(()=>{try{["magoOnboard","magoob","magotuto","magoCoach"].forEach(function(k){localStorage.setItem(k,"1");});}catch(e){}});
await pg.goto(`http://127.0.0.1:${port}/index.html`);
await pg.waitForFunction(()=>typeof window.showRouteToStore==="function",{timeout:40000});
await pg.evaluate(()=>{try{document.getElementById("onboarding")?.remove();}catch(e){}});

const res=[];
async function cas(nom, {lat,lng,sansCompter,attendu}){
  const r=await pg.evaluate(async ({lat,lng,sansCompter})=>{
    let ouvertures=0;
    const vrai=window.openStoreDetail;
    window.openStoreDetail=function(){ouvertures++;};
    const magasin={id:"essai",fbId:"essai",name:"Essai",lat:lat,lng:lng};
    window.userLat=50.8793; window.userLng=4.3511;
    window._navDest=magasin;
    window._vueAvantItineraire={souvenir:1};
    let leve=null;
    try{ window.showRouteToStore(lat,lng,magasin,sansCompter); }catch(e){ leve=String(e&&e.message||e); }
    await new Promise(r=>setTimeout(r,1600));
    const host=document.getElementById("explore-map-host");
    window.openStoreDetail=vrai;
    return {ouvertures, carteVisible: !!(host&&host.style.display!=="none"),
            leve, vueAvant: window._vueAvantItineraire};
  },{lat,lng,sansCompter});
  const ok = attendu==="carte" ? (r.ouvertures===0 && r.carteVisible) : (r.ouvertures===1);
  res.push([nom,ok,JSON.stringify(r)]);
}

/* Cancun, ~8000 km : la sortie des 50 km, atteinte avant tout calcul. */
await cas("CARTE, magasin a 8000 km    -> reste sur la carte",
  {lat:21.1619,lng:-86.8515,sansCompter:true, attendu:"carte"});
await cas("  controle : ITINERAIRE      -> ouvre la fiche",
  {lat:21.1619,lng:-86.8515,sansCompter:false,attendu:"fiche"});
/* A 5 km : on passe les 50 km, le calcul part, et le reseau coupe le fait
   echouer pour de vrai. C'est la seconde sortie. */
await cas("CARTE, trace impossible a 5 km -> reste sur la carte",
  {lat:50.9000,lng:4.4000,sansCompter:true, attendu:"carte"});
await cas("  controle : ITINERAIRE      -> ouvre la fiche",
  {lat:50.9000,lng:4.4000,sansCompter:false,attendu:"fiche"});

console.log("");
res.forEach(([n,ok,d])=>console.log((ok?"  ok    ":"  ECHEC ")+n.padEnd(46)+" "+d));
console.log("\n  requetes reseau refusees : "+refusees+"  (aucun compte cree dans la vraie base)");
console.log("  erreurs JavaScript : "+errs.length);
errs.slice(0,3).forEach(e=>console.log("    "+e));
const rates=res.filter(r=>!r[1]).length;
console.log("\n  "+(rates?rates+" CONTROLE(S) EN ECHEC":"TOUT EST VERT"));
await nav.close(); srv.close();
process.exit(rates?1:0);
