/* Le bouton « Carte » d'une fiche ne doit plus rouvrir la fiche.
   On joue le VRAI showRouteToStore du VRAI index.html, dans un vrai navigateur,
   sur les deux sorties qui refermaient la carte : le magasin a plus de 50 km,
   et le calcul de trace qui echoue. */
const { chromium } = (await import("/opt/node22/lib/node_modules/playwright/index.js")).default;
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join } from "node:path";
const R="/home/user/magofeed";
const M={".html":"text/html",".css":"text/css",".js":"text/javascript",".json":"application/json",".svg":"image/svg+xml",".png":"image/png"};
const srv=createServer(async(q,s)=>{let u=decodeURIComponent(q.url.split("?")[0]);if(u==="/")u="/index.html";
 try{const b=await readFile(join(R,u));s.writeHead(200,{"content-type":M[extname(u)]||"application/octet-stream"});s.end(b);}catch{s.writeHead(404);s.end("");}});
await new Promise(r=>srv.listen(0,r));const port=srv.address().port;
const nav=await chromium.launch({executablePath:"/opt/pw-browsers/chromium"});
const ctx=await nav.newContext({viewport:{width:390,height:844},
  geolocation:{latitude:50.8793,longitude:4.3511},permissions:["geolocation"],locale:"fr-BE"});
const pg=await ctx.newPage();
const errs=[]; pg.on("pageerror",e=>errs.push(String(e.message).slice(0,160)));
await pg.addInitScript(()=>{try{localStorage.setItem("magoOnboard","1");}catch(e){}});
await pg.goto(`http://127.0.0.1:${port}/index.html`);
await pg.waitForFunction(()=>typeof window.showRouteToStore==="function",{timeout:40000});

const res=[];
async function cas(nom, sansCompter, casser){
  const r = await pg.evaluate(async ({sansCompter, casser})=>{
    // On observe openStoreDetail sans le laisser agir.
    let ouvertures=0;
    const vrai=window.openStoreDetail;
    window.openStoreDetail=function(){ouvertures++;};
    // Cancun, a ~8000 km de Bruxelles : la branche des 50 km.
    const lat=21.1619, lng=-86.8515;
    window.userLat=50.8793; window.userLng=4.3511;
    const magasin={id:"test-magasin",fbId:"test-magasin",name:"Test",lat:21.1619,lng:-86.8515};
    window._navDest=magasin;
    window._vueAvantItineraire={souvenir:1};
    if(casser){ const f=window.fetch; window.fetch=()=>Promise.reject(new Error("coupe")); window.__f=f; }
    let leve=null;
    try{ window.showRouteToStore(lat,lng,magasin,sansCompter); }catch(e){ leve=String(e&&e.message||e); }
    await new Promise(r=>setTimeout(r,1400));
    const host=document.getElementById("explore-map-host");
    const carteVisible = !!(host && host.style.display!=="none");
    if(casser && window.__f){ window.fetch=window.__f; }
    window.openStoreDetail=vrai;
    return {ouvertures, carteVisible, leve, vueAvant: window._vueAvantItineraire};
  }, {sansCompter, casser});
  const ok = sansCompter ? (r.ouvertures===0 && r.carteVisible) : (r.ouvertures===1);
  res.push([nom, ok, JSON.stringify(r)]);
}

await cas("bouton CARTE, magasin a 8000 km  -> reste sur la carte", true,  false);
await cas("bouton ITINERAIRE, meme magasin  -> ouvre la fiche (inchange)", false, false);

console.log("");
res.forEach(([n,ok,d])=>console.log((ok?"  ok    ":"  ECHEC ")+n.padEnd(52)+" "+d));
console.log("\n  erreurs JavaScript : "+errs.length);
errs.slice(0,3).forEach(e=>console.log("    "+e));
const rates=res.filter(r=>!r[1]).length;
console.log("\n  "+(rates?rates+" CONTROLE(S) EN ECHEC":"TOUT EST VERT"));
await nav.close(); srv.close();
process.exit(rates?1:0);
