/* Capture d'écran de la fiche boisson (outil de travail, pas un essai). */
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join } from "node:path";
import { RACINE } from "./racine.mjs";
import { ouvrirNavigateur, playwright } from "./navigateur.mjs";
const R=RACINE, M={".html":"text/html",".css":"text/css",".js":"text/javascript",".json":"application/json",".svg":"image/svg+xml",".png":"image/png"};
const srv=createServer(async(q,s)=>{let u=decodeURIComponent(q.url.split("?")[0]);if(u==="/")u="/index.html";
  try{const b=await readFile(join(R,u));s.writeHead(200,{"content-type":M[extname(u)]||"application/octet-stream"});s.end(b);}catch{s.writeHead(404);s.end("");}});
await new Promise(r=>srv.listen(0,r));const port=srv.address().port;
const devices=(await playwright()).devices;const nav=await ouvrirNavigateur({});
const sombre=process.argv[2]==="sombre";const dest=process.argv[3]||"/tmp/cap";
const ctx=await nav.newContext({...devices["iPhone 13"],locale:"fr-BE",colorScheme:sombre?"dark":"light"});
const pg=await ctx.newPage();
await pg.route("**/*",r=>r.request().url().startsWith(`http://127.0.0.1:${port}/`)?r.continue():r.abort());
await pg.addInitScript(()=>{["magoOnboard","magoob","magotuto","magoCoach"].forEach(k=>localStorage.setItem(k,"1"));});
await pg.goto(`http://127.0.0.1:${port}/index.html`,{waitUntil:"domcontentloaded"});
await pg.waitForFunction(()=>window.DRINKS&&DRINKS.length>100&&window.renderVitrine,{timeout:40000});
await pg.evaluate(()=>{document.getElementById("onboarding")?.remove();});
await pg.waitForTimeout(800);
await pg.evaluate(()=>{const d=DRINKS.find(x=>/Boing.*Mangue/i.test(x.name))||DRINKS[0];pick(d);});
await pg.waitForTimeout(1200);
await pg.evaluate(()=>document.getElementById("explore-titlebtn")?.click());await pg.waitForTimeout(1200);
const H=await pg.evaluate(()=>{const s=document.getElementById("s-results");const sc=[...s.querySelectorAll("*")].find(e=>e.scrollHeight>e.clientHeight+50&&getComputedStyle(e).overflowY!="visible");window._sc=sc;return sc?sc.scrollHeight:0;});
for(let i=0,y=0;y<H&&i<6;i++,y+=700){await pg.evaluate(y=>{if(window._sc)window._sc.scrollTop=y;},y);await pg.waitForTimeout(300);await pg.screenshot({path:`${dest}/fiche${sombre?"-s":""}${i}.png`});}
console.log("hauteur",H);
await nav.close();srv.close();
