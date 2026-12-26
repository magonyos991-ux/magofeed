/* ══ ACCUEIL VITRINE, DANS LA VRAIE APP ══════════════════════════════════
   Verrouille ce que app/85-vitrine.js promet, sur un iPhone 13 simulé :
   Radar d'une ligne (et sa carte complète dans la feuille), découverte du jour
   de 220 px au plus et jamais une boisson déjà connue, surprise facultative,
   saveurs aux vrais comptes, choix de saveurs pour un nouvel arrivant, les trois
   gestes qui changent vraiment les suggestions, l'ordre qui suit les habitudes,
   l'interrupteur qui rend l'accueil d'avant, zéro erreur, et un rendu rapide.
   Les magasins sont posés par l'essai (Firebase n'est pas joint d'ici) : ils
   éprouvent l'affichage, pas les données. */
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
const etapes=[];const ok=(n,c,d)=>etapes.push([n,!!c,d||""]);
const erreurs=[];
async function ouvrir(stock,sombre){
  const ctx=await nav.newContext({...devices["iPhone 13"],locale:"fr-BE",colorScheme:sombre?"dark":"light",geolocation:{latitude:50.8466,longitude:4.3528},permissions:["geolocation"]});
  const pg=await ctx.newPage();
  pg.on("pageerror",e=>erreurs.push(String(e.message).slice(0,160)));
  await pg.route("**/*",r=>r.request().url().startsWith(`http://127.0.0.1:${port}/`)?r.continue():r.abort());
  await pg.addInitScript(st=>{try{["magoOnboard","magoob","magotuto","magoCoach"].forEach(k=>localStorage.setItem(k,"1"));for(const k in st)localStorage.setItem(k,st[k]);}catch(e){}},stock||{});
  await pg.goto(`http://127.0.0.1:${port}/index.html`,{waitUntil:"domcontentloaded"});
  await pg.waitForFunction(()=>window.DRINKS&&DRINKS.length>100&&window.renderVitrine,{timeout:40000});
  await pg.evaluate(()=>{document.getElementById("onboarding")?.remove();});
  return {ctx,pg};
}
/* des magasins proches, avec une boisson confirmée, pour l'état « zone vivante » */
const poserMagasins=pg=>pg.evaluate(()=>{
  userLat=50.8466;userLng=4.3528;window._posProvisional=false;
  const ids=DRINKS.filter(d=>!d.imp).slice(0,3).map(d=>d.id);
  const base=[[50.8470,4.3530,"Essai A"],[50.8480,4.3520,"Essai B"],[50.8490,4.3550,"Essai C"],[50.8500,4.3500,"Essai D"]];
  base.forEach((b,i)=>{const c={};c[ids[i%3]]=2;STORES.push({id:"essai"+i,name:b[2],lat:b[0],lng:b[1],dist:120+i*150,confirmations:c,brand:"essai"});});
  renderNearby();
});

/* 1-4 : l'accueil d'un habitué */
let {ctx,pg}=await ouvrir({});
await poserMagasins(pg);await pg.waitForTimeout(400);
const r1=await pg.evaluate(()=>{const l=document.querySelector("#nearby-card .vt-radar");return{cls:document.documentElement.classList.contains("vitrine"),h:l?l.getBoundingClientRect().height:0,txt:l?l.textContent:""};});
ok("1. Vitrine active et Radar sur une ligne (moins de 80 px)",r1.cls&&r1.h>0&&r1.h<80,Math.round(r1.h)+" px · "+r1.txt.slice(0,60));
await pg.evaluate(()=>document.querySelector("#nearby-card .vt-radar").click());await pg.waitForTimeout(500);
const r2=await pg.evaluate(()=>{const f=document.querySelector(".vt-feuille-radar");return{f:!!f,carte:!!(f&&f.querySelector(".zone-card")),mags:f?f.querySelectorAll("[aria-label*='voir sur la carte']").length:0,btn:!!(f&&f.querySelector(".vt-carte-btn"))};});
ok("2. la feuille du Radar contient la carte complète d'avant (magasins un par un, bouton carte)",r2.f&&r2.carte&&r2.mags>=3&&r2.btn,r2.mags+" magasins");
await pg.evaluate(()=>vtFermerFeuille());
const r3=await pg.evaluate(()=>{const j=document.querySelector("#vitrine-jour .vt-jour");if(!j)return{h:0};const id=j.querySelector("[data-vt-fiche]").getAttribute("data-vt-fiche");return{h:j.getBoundingClientRect().height,id,fav:favorites.indexOf(Number(id))>=0};});
ok("3. découverte du jour : 220 px au plus",r3.h>100&&r3.h<=220,Math.round(r3.h)+" px");
await pg.evaluate(id=>{favorites.push(Number(id));renderVitrine();},r3.id);
const r3b=await pg.evaluate(()=>document.querySelector("#vitrine-jour [data-vt-fiche]").getAttribute("data-vt-fiche"));
ok("4. une boisson mise en favori ne revient pas en découverte du jour",r3b!==r3.id,r3.id+" → "+r3b);
await pg.evaluate(()=>document.querySelector("#vitrine-jour .vt-jour-nom").click());await pg.waitForTimeout(600);
const r4=await pg.evaluate(()=>typeof curSel!=="undefined"&&curSel?String(curSel.id):"");
ok("4b. toucher le nom ouvre sa fiche",r4===r3b,r4);
await pg.evaluate(()=>{try{show("home");}catch(e){}});await pg.waitForTimeout(400);

/* 5. surprise facultative */
const r5=await pg.evaluate(()=>{document.querySelector("#vitrine-jour [data-vt-menu]").click();document.querySelector(".vt-feuille [data-vt-surprise]").click();const on=localStorage.getItem("magoSurprise");localStorage.setItem("magoRevele","2000-1-1");renderVitrine();const m=!!document.querySelector("#vitrine-jour .vt-mystere");document.querySelector("[data-vt-devoiler]")?.click();return{on,m,apres:!!document.querySelector("#vitrine-jour .vt-jour")};});
ok("5. la surprise s'allume sur demande, depuis le menu de la découverte, et le mystère se dévoile d'un toucher",r5.on==="1"&&r5.m&&r5.apres,JSON.stringify(r5));

/* 6. saveurs : vrais comptes */
const r6=await pg.evaluate(()=>{const t=[...document.querySelectorAll("#vitrine-saveurs .vt-saveur")];const mot=t[0]&&t[0].getAttribute("data-vt-saveur");
  const cle=Object.keys(POUR_TOI_NOM).find(k=>POUR_TOI_NOM[k]===mot);const vrai=DRINKS.filter(d=>!d.imp&&pourToiSaveurs(d.id).indexOf(cle)>=0).length;
  return{n:t.length,mot,aff:t[0]?t[0].querySelector("small").textContent:"",vrai};});
ok("6. explorer par saveur : au moins 4 tuiles, le compte affiché est le compte réel",r6.n>=4&&r6.aff.indexOf(String(r6.vrai))>=0,r6.n+" tuiles · "+r6.mot+" : "+r6.aff+" / "+r6.vrai);
await pg.evaluate(()=>document.querySelector("#vitrine-saveurs .vt-saveur").click());await pg.waitForTimeout(900);
const r6b=await pg.evaluate(()=>({on:!!document.querySelector("#s-search.on"),q:(document.getElementById("q")||{}).value}));
ok("6b. toucher une saveur ouvre la recherche sur ce mot",r6b.on&&r6b.q===r6.mot,JSON.stringify(r6b));
await pg.evaluate(()=>{try{show("home");}catch(e){}});await pg.waitForTimeout(400);
const scan=await pg.evaluate(async()=>{const pill=document.querySelector(".vt-scan-pill");const n=document.querySelector('#nav .ntab[data-screen="scan"]');const b=n.querySelector("svg").getBoundingClientRect();n.click();await new Promise(r=>setTimeout(r,700));return{pilule:getComputedStyle(pill).display,w:Math.round(b.width),on:!!document.querySelector("#s-scan.on")};});
ok("7. un seul scanner orange : le disque central (62 px) ouvre le scanner, la pastille de la recherche est retirée",scan.on&&scan.w>=56&&scan.pilule==="none",JSON.stringify(scan));
await ctx.close();

/* 8-10 : un nouvel arrivant, les gestes */
({ctx,pg}=await ouvrir({}));
const r8=await pg.evaluate(()=>{favorites.length=0;Object.keys(userRatings).forEach(k=>delete userRatings[k]);window.scanHist=[];localStorage.removeItem("magoGouts");renderPourToi();
  return{choix:document.querySelectorAll("#pour-toi-card .vt-gout").length,cartes:document.querySelectorAll("#pour-toi-card [data-pour-toi]").length};});
ok("8. nouvel arrivant : un choix de saveurs, aucune carte inventée",r8.choix>=8&&r8.cartes===0,JSON.stringify(r8));
const r8h=await pg.evaluate(()=>Math.round(document.getElementById("pour-toi-card").getBoundingClientRect().height));
ok("8b. le choix des saveurs tient sur une ligne (moins de 130 px)",r8h>0&&r8h<130,r8h+" px");
for(const k of ["mangue","litchi","fraise"]){await pg.evaluate(k=>{[...document.querySelectorAll("#pour-toi-card .vt-gout")][["mangue","fraise","citron","peche","litchi"].indexOf(k)].click();},k);await pg.waitForTimeout(120);}
/* 26/12/2026 (Ilias) : cocher ne suffit plus, on enregistre. La troisième saveur
   faisait surgir les cartes et disparaître le choix. */
const r9a=await pg.evaluate(()=>{const c=document.getElementById("pour-toi-card");const n=c.querySelectorAll("[data-pour-toi]").length,on=c.querySelectorAll(".vt-gout.on").length;c.querySelector("[data-gouts-ok]").click();return{n,on};});
ok("9a. trois saveurs cochées : rien ne change avant « Enregistrer mes goûts »",r9a.n===0&&r9a.on===3,JSON.stringify(r9a));
const r9=await pg.evaluate(()=>[...document.querySelectorAll("#pour-toi-card [data-pour-toi]")].map(e=>e.getAttribute("data-pour-toi")));
ok("9. trois saveurs enregistrées : des suggestions apparaissent tout de suite",r9.length>=3,r9.length+" cartes");
const cible=r9[0];
await pg.evaluate(id=>document.querySelector(`[data-pour-toi="${id}"] [data-vt-menu]`).click(),cible);await pg.waitForTimeout(300);
const menu=await pg.evaluate(()=>[...document.querySelectorAll(".vt-feuille .vt-act")].map(b=>b.getAttribute("data-vt-geste")));
ok("10a. « ••• » ouvre les trois gestes et la fiche",["goutee","trouver","pas","fiche"].every(g=>menu.indexOf(g)>=0),menu.join(","));
await pg.evaluate(()=>document.querySelector('.vt-feuille [data-vt-geste="pas"]').click());await pg.waitForTimeout(300);
const r10=await pg.evaluate(id=>({stocke:!!vtPas()[id],encore:!!document.querySelector(`[data-pour-toi="${id}"]`),jour:document.querySelector("#vitrine-jour [data-vt-fiche]")?.getAttribute("data-vt-fiche")}),cible);
ok("10b. « Pas pour moi » : retenue, et la boisson quitte les suggestions",r10.stocke&&!r10.encore,JSON.stringify(r10));
const r10u=await pg.evaluate(async id=>{const t=document.querySelector(".vt-toast button");if(!t)return{toast:false};t.click();await new Promise(r=>setTimeout(r,200));return{toast:true,retire:!vtPas()[id],revenue:!!document.querySelector(`[data-pour-toi="${id}"]`)};},cible);
ok("10e. « Pas pour moi » s'annule d'un toucher, et la boisson revient",r10u.toast&&r10u.retire&&r10u.revenue,JSON.stringify(r10u));
const r10m=await pg.evaluate(async id=>{vtGeste("pas",id);await new Promise(r=>setTimeout(r,100));const l=document.querySelector("#pour-toi-card [data-vt-masquees]");if(!l)return{lien:false};l.click();await new Promise(r=>setTimeout(r,200));const b=document.querySelector(`.vt-feuille [data-vt-geste="remettre"][data-id="${id}"]`);if(!b)return{lien:true,feuille:false};b.click();await new Promise(r=>setTimeout(r,200));return{lien:true,feuille:true,retire:!vtPas()[id]};},cible);
ok("10f. plus tard aussi : « boissons masquées · gérer » puis « Remettre »",r10m.lien&&r10m.feuille&&r10m.retire,JSON.stringify(r10m));
const r10n=await pg.evaluate(()=>{const ids=DRINKS.filter(d=>!d.imp&&pourToiSaveurs(d.id).length).slice(0,4).map(d=>d.id);const g={};ids.forEach(i=>g[i]=1);const r=pourToiCalculer({drinks:DRINKS,favorites:[],ratings:{},scans:[],recos:[],goutees:g,pas:{},gouts:[],saveurs:pourToiSaveurs});return{assez:r.assez,signaux:r.signaux};});
ok("10g. « Déjà goûtée » ne vaut pas « j'ai aimé » : quatre goûtées seules ne font aucun signal",!r10n.assez&&r10n.signaux===0,JSON.stringify(r10n));
const r10c=await pg.evaluate(()=>{const ctx=pourToiContexte();const sans=pourToiCalculer(Object.assign({},ctx,{goutees:{}})).liste.map(c=>c.d.id);const id=sans[0];const g={};g[id]=Date.now();localStorage.setItem("magoGoutees",JSON.stringify(g));const avec=pourToiCalculer(pourToiContexte()).liste.map(c=>c.d.id);return{id,retire:avec.indexOf(id)<0};});
ok("10c. « Déjà goûtée » retire la boisson des suggestions",r10c.retire,String(r10c.id));
const r10d=await pg.evaluate(()=>{const d=DRINKS.find(x=>!x.imp&&!isWatched(x.id));try{vtGeste("trouver",d.id);}catch(e){return "erreur "+e.message;}return isWatched(d.id)||!!document.querySelector(".mago-sheet,.sheet,[role=dialog]")?"ok":"rien";});
ok("10d. « Je veux la trouver » passe par la vraie veille",r10d==="ok",r10d);
/* 15-17. finitions du 18/12 */
const r15=await pg.evaluate(async()=>{const h=document.getElementById("wanted-card")||document.body;const box=document.createElement("div");box.setAttribute("data-id",String(DRINKS.find(d=>!d.imp).id));box.innerHTML='<img src="https://images.openfoodfacts.org/absente.jpg" alt="">';h.appendChild(box);await new Promise(r=>setTimeout(r,1500));const im=box.querySelector("img");return{cache:im.style.display==="none",dessin:!!box.querySelector(".vt-filet svg")};});
ok("15. une photo qui ne charge pas est remplacée par l'illustration (jamais d'image cassée)",r15.cache&&r15.dessin,JSON.stringify(r15));
const r16=await pg.evaluate(async()=>{const sc=document.querySelector("#s-home .scroll");const hd=document.querySelector("#s-home>div:first-child");const a=hd.getBoundingClientRect().height;sc.scrollTop=400;sc.dispatchEvent(new Event("scroll"));await new Promise(r=>setTimeout(r,500));const b=hd.getBoundingClientRect().height;sc.scrollTop=0;sc.dispatchEvent(new Event("scroll"));await new Promise(r=>setTimeout(r,500));const c=hd.getBoundingClientRect().height;return{a:Math.round(a),b:Math.round(b),c:Math.round(c)};});
/* -12 au moins : la salutation se replie. En mode web (pas « natif »), la
   marge de 52 px fond aussi, et le gain dépasse 50 px. */
ok("16. l'en-tête se resserre en descendant et revient en haut",r16.b<=r16.a-12&&Math.abs(r16.c-r16.a)<3,JSON.stringify(r16));
const r17=await pg.evaluate(()=>{const s=DRINKS.find(d=>/^sangaria$/i.test(d.brand)&&!/ramune/i.test(d.name));const r=DRINKS.find(d=>/ramune/i.test(d.name));return{sang:s?/>RAMUNE</.test(artPourBoisson(s)):null,ram:r?/>RAMUNE</.test(artPourBoisson(r)):null};});
ok("17. l'étiquette dessinée dit la vraie marque (Sangaria n'est pas étiqueté RAMUNE)",r17.sang===false&&r17.ram===true,JSON.stringify(r17));

await ctx.close();

/* 11. l'ordre suit les habitudes, au démarrage */
({ctx,pg}=await ouvrir({magoHabitudes:JSON.stringify({"vitrine-saveurs":6,_j:Math.floor(Date.now()/86400000)})}));
await pg.waitForTimeout(300);
const r11=await pg.evaluate(()=>{const a=document.getElementById("vitrine-saveurs"),b=document.getElementById("pour-toi-card");return !!(a.compareDocumentPosition(b)&4);});
ok("11. les saveurs, souvent touchées, passent avant « Pour toi »",r11);
await ctx.close();

/* 12. l'interrupteur rend l'accueil d'avant */
({ctx,pg}=await ouvrir({magoVitrine:"0"}));
await poserMagasins(pg);await pg.waitForTimeout(300);
const r12=await pg.evaluate(()=>({ligne:!!document.querySelector(".vt-radar"),carte:!!document.querySelector("#nearby-card .zone-card"),jour:document.getElementById("vitrine-jour").innerHTML.length,pill:getComputedStyle(document.querySelector(".vt-scan-pill")).display}));
ok("12. magoVitrine=0 : l'accueil d'avant, intact",!r12.ligne&&r12.carte&&r12.jour===0&&r12.pill==="none",JSON.stringify(r12));
await ctx.close();

/* 13. sombre + vitesse */
({ctx,pg}=await ouvrir({magoDark:"1"},true));
await poserMagasins(pg);
const sombre=await pg.evaluate(()=>{document.body.classList.add("dark");const c=vtCouleur({color:"#e74c3c"});const h=c.replace("#","");const l=(0.299*parseInt(h.substr(0,2),16)+0.587*parseInt(h.substr(2,2),16)+0.114*parseInt(h.substr(4,2),16))/255;const n=document.querySelector('#nav .ntab[data-screen="scan"] svg').getBoundingClientRect();return{c,l,w:n.width};});
ok("13a. en sombre, une carte rouge reste éclatante ; le scanner central fait au moins 56 px",sombre.l>0.3&&sombre.w>=56,JSON.stringify(sombre));
const t=await pg.evaluate(()=>{const a=performance.now();for(let i=0;i<10;i++){renderVitrine();renderPourToi();}return (performance.now()-a)/10;});
ok("13. découverte + saveurs + Pour toi se dessinent en moins de 40 ms",t<40,t.toFixed(1)+" ms");
await ctx.close();
ok("14. zéro erreur JavaScript sur tous les parcours",erreurs.length===0,erreurs.join(" | "));

let ko=0;for(const [n,c,d] of etapes){if(!c)ko++;console.log((c?"ok    ":"ECHEC ")+"| "+n+(d?"  ["+d+"]":""));}
console.log(ko?"\n"+ko+" ECHEC(S)":"\nTOUT EST CONFORME");
await nav.close();srv.close();process.exit(ko?1:0);
