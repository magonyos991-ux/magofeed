/* ══ FINITIONS DU 18/12/2026, DANS LA VRAIE APP ═════════════════════════
   1. VUES ≠ SCANS : ouvrir une fiche ne fait plus progresser le badge des
      scanneurs ni la statistique « Scans » ; un vrai scan, si. L'ACQUIS est
      gardé : ce qui était compté avant cette version est figé, jamais perdu.
   2. Navigation : un mot sous chaque icône, « Chasse » sous une cible.
   3. Introduction : deux écrans (« 1 sur 2 », puis le pseudo).
   4. Salutation : « Bonjour » seul tant que le pseudo est celui tiré au sort ;
      le pseudo, lui, n'est pas modifié.
   5. Zéro erreur JavaScript. */
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join } from "node:path";
import { RACINE } from "./racine.mjs";
import { ouvrirNavigateur, playwright } from "./navigateur.mjs";
const M={".html":"text/html",".css":"text/css",".js":"text/javascript",".json":"application/json",".svg":"image/svg+xml",".png":"image/png"};
const srv=createServer(async(q,s)=>{let u=decodeURIComponent(q.url.split("?")[0]);if(u==="/")u="/index.html";try{const b=await readFile(join(RACINE,u));s.writeHead(200,{"content-type":M[extname(u)]||"application/octet-stream"});s.end(b);}catch{s.writeHead(404);s.end("");}});
await new Promise(r=>srv.listen(0,r));const port=srv.address().port;
let nav,devices;try{devices=(await playwright()).devices;nav=await ouvrirNavigateur({});}catch(e){console.error("ARRET : aucun navigateur utilisable — cet essai n'a RIEN mesure");srv.close();process.exit(2);}
const etapes=[],erreurs=[];const ok=(n,c,d)=>etapes.push([n,!!c,d||""]);
async function ouvrir(stock,intro){
  const ctx=await nav.newContext({...devices["iPhone 13"],locale:"fr-BE"});const pg=await ctx.newPage();
  pg.on("pageerror",e=>erreurs.push(String(e.message).slice(0,160)));
  await pg.route("**/*",r=>r.request().url().startsWith(`http://127.0.0.1:${port}/`)?r.continue():r.abort());
  await pg.addInitScript(([st,intro])=>{try{if(!intro)["magoOnboard","magoob","magotuto","magoCoach"].forEach(k=>localStorage.setItem(k,"1"));for(const k in st)localStorage.setItem(k,st[k]);}catch(e){}},[stock||{},!!intro]);
  await pg.goto(`http://127.0.0.1:${port}/index.html`,{waitUntil:"domcontentloaded"});
  await pg.waitForFunction(()=>window.DRINKS&&DRINKS.length>100&&window.scansAcquis,{timeout:40000});await pg.waitForTimeout(500);
  return {ctx,pg};
}
/* 1. un nouvel arrivant ouvre trois fiches, puis scanne une fois */
let {ctx,pg}=await ouvrir({});
const v=await pg.evaluate(async()=>{const avant=scansAcquis();const ids=DRINKS.filter(d=>!d.imp).slice(0,3);for(const d of ids){pick(d);await new Promise(r=>setTimeout(r,150));}
  const apresVues=scansAcquis(),vues=Object.keys(lireJSON("magoVues",{})).length,stat=document.getElementById("stat-scans").textContent;
  const toastScan=[...document.querySelectorAll("*")].some(e=>e.children.length===0&&/Scanneur/.test(e.textContent)&&e.offsetParent);
  recordScan("5449000000996","Essai","Essai","Soda","code",ids[0].id);const apresScan=scansAcquis();
  return{avant,apresVues,vues,stat,toastScan,apresScan};});
ok("1a. ouvrir trois fiches : trois vues, zéro scan, aucun badge Scanneur",v.avant===0&&v.apresVues===0&&v.vues===3&&!v.toastScan,JSON.stringify(v));
ok("1b. un vrai scan fait progresser le compteur",v.apresScan===1,String(v.apresScan));
await ctx.close();
/* 1c. l'acquis d'avant cette version est gardé */
({ctx,pg}=await ouvrir({magoscans:JSON.stringify({"1":1,"2":1,"3":1}),magoscansRepare:"1"}));
const h=await pg.evaluate(async()=>{const a=scansAcquis();pick(DRINKS.find(d=>!d.imp));await new Promise(r=>setTimeout(r,150));const b=scansAcquis();recordScan("3017620422003","Essai","Essai","Jus","code",null);return{a,b,c:scansAcquis(),base:localStorage.getItem("magoScanBase")};});
ok("1c. l'acquis est figé (3), une vue ne l'augmente pas, un scan oui (4)",h.a===3&&h.b===3&&h.c===4&&h.base==="3",JSON.stringify(h));
/* 2. navigation */
const n=await pg.evaluate(()=>[...document.querySelectorAll("#nav .ntab")].map(t=>{const l=t.querySelector(".ntab-lbl");return(l&&getComputedStyle(l).display!=="none"?l.textContent.trim():"(caché)")+(t.getAttribute("data-screen")==="discover"?" cercles:"+t.querySelectorAll("svg circle").length:"");}));
ok("2. un mot sous chaque icône, « Chasse » sous une cible",n.every(x=>!/caché/.test(x))&&n.some(x=>/^Chasse cercles:3$/.test(x)),n.join(" | "));
/* 4. salutation */
const g=await pg.evaluate(()=>{localStorage.setItem("magopseudo","Lynx Ultra 811");userPseudo="Lynx Ultra 811";updateGreeting();const a=document.getElementById("t-greeting").textContent;userPseudo="Ilias";updateGreeting();const b=document.getElementById("t-greeting").textContent;return{a,b,garde:localStorage.getItem("magopseudo")};});
ok("4. « Bonjour » seul avec un pseudo tiré au sort, le prénom choisi sinon ; le pseudo n'est pas modifié",/^(Bonjour|Bonsoir)$/.test(g.a)&&/, Ilias$/.test(g.b)&&g.garde==="Lynx Ultra 811",JSON.stringify(g));
await ctx.close();
/* 3. introduction */
({ctx,pg}=await ouvrir({},true));
const o=await pg.evaluate(async()=>{const tag0=document.querySelector("#ob-0 .ob-tag").textContent;const prom=document.querySelectorAll("#ob-0 .vt-ob-promesses > div").length;obNext();await new Promise(r=>setTimeout(r,500));const act=document.querySelector(".ob-slide.active");return{tag0,prom,suivant:act&&act.id,tag:act&&act.querySelector(".ob-tag").textContent,passer:!!document.getElementById("ob-skip-btn")};});
ok("3. introduction en deux écrans : « 1 sur 2 » avec trois promesses, puis le pseudo",/1 sur 2/.test(o.tag0)&&o.prom===3&&o.suivant==="ob-4"&&/2 sur 2/.test(o.tag)&&o.passer,JSON.stringify(o));
await ctx.close();
ok("5. zéro erreur JavaScript",erreurs.length===0,erreurs.join(" | "));
let ko=0;for(const [nm,c,d] of etapes){if(!c)ko++;console.log((c?"ok    ":"ECHEC ")+"| "+nm+(d?"  ["+d+"]":""));}
console.log(ko?"\n"+ko+" ECHEC(S)":"\nTOUT EST CONFORME");
await nav.close();srv.close();process.exit(ko?1:0);
