/* ESSAI — La fiche boisson en Vitrine (point 2 du 18/12) et T-022.
   1. l'en-tête prend la couleur de la boisson, assombrie : le texte blanc reste lisible
   2. ses saveurs viennent de data/saveurs.js, rien d'autre
   3. les trois gestes sont là, au moins 44 px de haut, et ils agissent
   4. « Pas pour moi » se défait depuis la fiche
   5. sans Vitrine, la fiche d'avant est intacte (fond noir, aucun bloc ajouté)
   6. T-022 : un magasin relu du cache avec une vieille distance affiche la distance
      recalculée depuis ma position, pas celle du dernier passage
   7. thème sombre : même chose, zéro erreur */
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join } from "node:path";
import { RACINE } from "./racine.mjs";
import { ouvrirNavigateur, playwright } from "./navigateur.mjs";
const R=RACINE, M={".html":"text/html",".css":"text/css",".js":"text/javascript",".json":"application/json",".svg":"image/svg+xml",".png":"image/png"};
const srv=createServer(async(q,s)=>{let u=decodeURIComponent(q.url.split("?")[0]);if(u==="/")u="/index.html";
  try{const b=await readFile(join(R,u));s.writeHead(200,{"content-type":M[extname(u)]||"application/octet-stream"});s.end(b);}catch{s.writeHead(404);s.end("");}});
await new Promise(r=>srv.listen(0,r));const port=srv.address().port;
let nav,devices;
try{devices=(await playwright()).devices;nav=await ouvrirNavigateur({});}
catch(e){console.error("ARRET : aucun navigateur utilisable — cet essai n'a RIEN mesure");srv.close();process.exit(2);}
const etapes=[];const ok=(n,c,d)=>etapes.push([n,!!c,d||""]);const erreurs=[];
async function ouvrir(stock,sombre){
  const ctx=await nav.newContext({...devices["iPhone 13"],locale:"fr-BE",colorScheme:sombre?"dark":"light"});
  const pg=await ctx.newPage();pg.on("pageerror",e=>erreurs.push(String(e.message).slice(0,160)));
  await pg.route("**/*",r=>r.request().url().startsWith(`http://127.0.0.1:${port}/`)?r.continue():r.abort());
  await pg.addInitScript(st=>{try{["magoOnboard","magoob","magotuto","magoCoach"].forEach(k=>localStorage.setItem(k,"1"));for(const k in st)localStorage.setItem(k,st[k]);}catch(e){}},stock||{});
  await pg.goto(`http://127.0.0.1:${port}/index.html`,{waitUntil:"domcontentloaded"});
  await pg.waitForFunction(()=>window.DRINKS&&DRINKS.length>100&&window.renderVitrine,{timeout:40000});
  await pg.evaluate(()=>{document.getElementById("onboarding")?.remove();});
  return {ctx,pg};
}
const ouvrirFiche=(pg,re)=>pg.evaluate(re=>{const d=DRINKS.find(x=>new RegExp(re,"i").test(x.name));curSel=d;show("results");renderResults();return d.id;},re);
const lire=pg=>pg.evaluate(()=>{const hd=document.getElementById("hd-results");const p=document.getElementById("vt-fiche-plus");
  const bg=getComputedStyle(hd).backgroundImage;const m=bg.match(/rgb\((\d+), (\d+), (\d+)\)/);
  const lum=m?(0.2126*m[1]+0.7152*m[2]+0.0722*m[3])/255:1;
  return{bg,lum,sav:p?[...p.querySelectorAll(".vt-fs")].map(e=>e.textContent):null,
    gestes:p?[...p.querySelectorAll(".vt-fg")].map(e=>({t:e.textContent,h:e.getBoundingClientRect().height,on:e.classList.contains("on")})):[],
    attendu:pourToiSaveurs(curSel.id).length};});

let {ctx,pg}=await ouvrir({});
const id=await ouvrirFiche(pg,"Boing.*Mangue");await pg.waitForTimeout(500);
let r=await lire(pg);
ok("1. en-tête à la couleur de la boisson, assez sombre pour le texte blanc",/gradient/.test(r.bg)&&!/26, 23, 20\)/.test(r.bg.split(",").slice(0,4).join(","))&&r.lum<0.5,"luminance "+r.lum.toFixed(2));
ok("2. saveurs = celles lues dans le nom (data/saveurs.js)",r.sav&&r.sav.length===Math.min(4,r.attendu)&&r.sav.some(s=>/mangue/i.test(s)),(r.sav||[]).join(", "));
ok("3a. trois gestes d'au moins 44 px",r.gestes.length===3&&r.gestes.every(g=>g.h>=44),r.gestes.map(g=>g.t+" "+Math.round(g.h)).join(" · "));
await pg.click('[data-vt-fg="goutee"]');await pg.waitForTimeout(300);
r=await lire(pg);const g1=await pg.evaluate(id=>!!JSON.parse(localStorage.getItem("magoGoutees")||"{}")[id],id);
ok("3b. « Déjà goûtée » s'enregistre et s'allume",g1&&r.gestes[0].on,r.gestes[0].t);
await pg.click('[data-vt-fg="goutee"]');await pg.waitForTimeout(300);
const g2=await pg.evaluate(id=>!!JSON.parse(localStorage.getItem("magoGoutees")||"{}")[id],id);
ok("3c. un second toucher la retire",!g2);
await pg.click('[data-vt-fg="pas"]');await pg.waitForTimeout(300);
const p1=await pg.evaluate(id=>!!JSON.parse(localStorage.getItem("magoPasPourMoi")||"{}")[id],id);r=await lire(pg);
await pg.click('[data-vt-fg="pas"]');await pg.waitForTimeout(300);
const p2=await pg.evaluate(id=>!!JSON.parse(localStorage.getItem("magoPasPourMoi")||"{}")[id],id);
ok("4. « Pas pour moi » se pose puis se défait depuis la fiche",p1&&r.gestes[2].on&&!p2);
/* T-022 */
const t22=await pg.evaluate(()=>{
  userLat=50.8466;userLng=4.3528;window._posProvisional=false;
  const d=DRINKS.find(x=>!x.imp);const c={};c[d.id]=2;
  /* magasin à ~330 m, mais dist du cache = 5 km (le dernier passage était ailleurs) */
  STORES.push({id:"essai22",name:"Essai Vingt-Deux",lat:50.8496,lng:4.3528,dist:5000,confirmations:c,drinks:[d.id],brand:"essai"});
  curSel=d;show("results");renderResults();
  const el=[...document.querySelectorAll("#store-list *")].find(e=>e.children.length<4&&/Essai Vingt-Deux/.test(e.textContent));
  const bloc=el?el.closest("[class]"):null;let t="";let p=el;for(let i=0;i<5&&p;i++){if(/\d\s?(m|km)\b/.test(p.textContent)){t=p.textContent;break;}p=p.parentElement;}
  return{trouve:!!el,t:t.replace(/\s+/g," ").slice(0,120),dist:STORES.find(s=>s.id==="essai22").dist};});
ok("6. T-022 : la fiche recalcule la distance depuis ma position (≈330 m, pas 5 km)",t22.trouve&&t22.dist>250&&t22.dist<420&&!/5[.,]0 km/.test(t22.t),"dist="+t22.dist+" · "+t22.t);
await ctx.close();
/* 5 : sans Vitrine */
({ctx,pg}=await ouvrir({magoVitrine:"0"}));
await ouvrirFiche(pg,"Boing.*Mangue");await pg.waitForTimeout(400);
const r5=await pg.evaluate(()=>({plus:!!document.getElementById("vt-fiche-plus"),bg:document.getElementById("hd-results").style.background}));
ok("5. sans Vitrine : la fiche d'avant, intacte",!r5.plus&&!r5.bg,JSON.stringify(r5));
await ctx.close();
/* 7 : sombre */
({ctx,pg}=await ouvrir({magoTheme:"dark"},true));
await pg.evaluate(()=>{try{document.body.classList.add("dark");}catch(e){}});
await ouvrirFiche(pg,"Sangaria|Ramune");await pg.waitForTimeout(400);
r=await lire(pg);
ok("7. thème sombre : couleur gardée, texte lisible",r.lum<0.5&&r.gestes.length===3,"luminance "+r.lum.toFixed(2));
await ctx.close();
ok("8. aucune erreur JavaScript",erreurs.length===0,erreurs.join(" | "));
await nav.close();srv.close();
let tout=true;for(const [n,c,d] of etapes){console.log((c?"  ok   ":"  ECHEC ")+n+(d?"  — "+d:""));if(!c)tout=false;}
console.log(tout?"\nTOUT EST CONFORME":"\nECHEC");process.exit(tout?0:1);
