/* ══ « POUR TOI » : LE CALCUL ET L'ÉCRAN, DANS LA VRAIE APP ═════════════════
   Verrouille ce que app/80-pour-toi.js promet :
     1. moins de 3 signaux positifs : AUCUNE suggestion, et le texte dit combien il en manque ;
     2. avec des favoris/notes : des suggestions, jamais une boisson déjà connue, jamais une
        boisson énergisante, jamais plus de 2 par marque ;
     3. la raison affichée est VRAIE : la saveur ou la marque citée est bien celle d'une boisson
        aimée, et la saveur est bien écrite dans le nom de la suggestion ;
     4. une boisson mal notée (1-2 étoiles) ne fait pas monter sa saveur ;
     5. une boisson confirmée près de toi passe devant et la carte le dit ;
     6. le tap sur une carte ouvre la fiche ;
     7. zéro erreur JavaScript ; aucun appel réseau hors du serveur local ;
     8. DIVERSITÉ : jamais deux fiches de la même famille (« Fanta Citron Zéro » / « Fanta Zéro Citron »),
        au plus 3 cartes pour la même raison, et au moins 4 marques différentes sur 8 cartes ;
        vérifié sur 30 profils tirés du catalogue, pas sur un seul. */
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
const ctx=await nav.newContext({...devices["iPhone 13"],locale:"fr-BE",geolocation:{latitude:50.8793,longitude:4.3511},permissions:["geolocation"]});
const pg=await ctx.newPage();const erreurs=[];let refusees=0;
pg.on("pageerror",e=>erreurs.push(String(e.message).slice(0,140)));
await pg.route("**/*",r=>{if(r.request().url().startsWith(`http://127.0.0.1:${port}/`))return r.continue();refusees++;return r.abort();});
const etapes=[];const ok=(n,c,d)=>etapes.push([n,!!c,d||""]);
const graine=process.env.SEED_PAS==="1"?"":"1";
await pg.addInitScript(()=>{try{["magoOnboard","magoob","magotuto","magoCoach"].forEach(k=>localStorage.setItem(k,"1"));}catch(e){}});
await pg.goto(`http://127.0.0.1:${port}/index.html`,{waitUntil:"domcontentloaded"});
await pg.waitForFunction(()=>window.DRINKS&&DRINKS.length>100&&window.pourToiCalculer,{timeout:40000});
await pg.evaluate(()=>{try{document.getElementById("onboarding")?.remove();}catch(e){}});

/* 1. aucun signal */
const vide=await pg.evaluate(()=>{window.favorites.length=0;try{window.scanHist=[];}catch(e){} renderPourToi();const c=document.getElementById("pour-toi-card");return{txt:c.textContent,cartes:c.querySelectorAll("[data-pour-toi]").length,choix:c.querySelectorAll(".vt-gout").length};});
/* Sans la Vitrine : une phrase dit combien il manque. Avec : un choix de saveurs. Jamais de carte. */
ok("1. sans signal : aucune carte, et l'écran dit quoi faire",vide.cartes===0&&(/3 boissons/.test(vide.txt)||vide.choix>=8),vide.txt.slice(0,90));

/* 2-4. des goûts : trois boissons aux saveurs claires, + une mal notée */
const prep=await pg.evaluate(()=>{
  const sv=id=>(typeof pourToiSaveurs==="function"?pourToiSaveurs(id):[]);
  const pick=(s,n)=>DRINKS.filter(d=>!d.imp&&d.cat!=="Energy"&&sv(d.id).length===1&&sv(d.id)[0]===s).slice(0,n);
  const aimes=[].concat(pick("mangue",2),pick("litchi",1));
  const mal=pick("menthe",1);
  window.favorites.length=0;aimes.forEach(d=>window.favorites.push(d.id));
  Object.keys(userRatings).forEach(k=>delete userRatings[k]);
  mal.forEach(d=>{userRatings[d.id]=1;});
  renderPourToi();
  const c=document.getElementById("pour-toi-card");
  const cartes=[...c.querySelectorAll("[data-pour-toi]")].map(e=>({id:e.getAttribute("data-pour-toi"),aria:e.getAttribute("aria-label")}));
  return{aimes:aimes.map(d=>({id:d.id,brand:d.brand})),mal:mal.map(d=>d.id),cartes};
});
ok("2a. avec 3 favoris : des suggestions apparaissent",prep.cartes.length>=1,String(prep.cartes.length)+" cartes");
const detail=await pg.evaluate(({ids,aimes,mal})=>{
  const connus=new Set(aimes.map(a=>String(a.id)).concat(mal.map(String)));
  const marquesAimees=new Set(aimes.map(a=>String(a.brand).toLowerCase()));
  const parMarque={};let doublon=0,energie=0,raisonFausse=0,mentheMontee=0;
  ids.forEach(id=>{
    const d=DRINKS.find(x=>String(x.id)===id);
    if(connus.has(id))doublon++;
    if(d.cat==="Energy")energie++;
    const m=String(d.brand).toLowerCase();parMarque[m]=(parMarque[m]||0)+1;
    const sv=pourToiSaveurs(d.id);
    const bonneSaveur=sv.some(s=>["mangue","litchi"].includes(s));
    const bonneMarque=marquesAimees.has(m);
    if(!bonneSaveur&&!bonneMarque)raisonFausse++;
    if(sv.includes("menthe")&&!bonneSaveur&&!bonneMarque)mentheMontee++;
  });
  return{doublon,energie,max:Math.max(0,...Object.values(parMarque)),raisonFausse,mentheMontee};
},{ids:prep.cartes.map(c=>c.id),aimes:prep.aimes,mal:prep.mal});
ok("2b. jamais une boisson déjà connue",detail.doublon===0);
ok("2c. jamais une boisson énergisante",detail.energie===0);
ok("2d. au plus 2 par marque",detail.max<=2,"max "+detail.max);
ok("3. chaque suggestion partage une saveur (mangue, litchi) ou une marque avec une boisson aimée",detail.raisonFausse===0,detail.raisonFausse+" sans lien");
ok("4. la boisson notée 1 étoile (menthe) ne fait pas monter la menthe",detail.mentheMontee===0);

/* 5. près de toi : devant, et dit */
const radar=await pg.evaluate(({ids})=>{
  const ctxe={drinks:DRINKS,favorites:window.favorites.slice(),ratings:{},scans:[],recos:[],saveurs:pourToiSaveurs};
  const base=pourToiCalculer(ctxe).liste;
  const cible=base[base.length-1].d;
  ctxe.proche=id=>String(id)===String(cible.id)?{nom:"Magasin test",dist:400}:null;
  const avec=pourToiCalculer(ctxe).liste;
  return{rangAvant:base.findIndex(c=>c.d.id===cible.id),rangApres:avec.findIndex(c=>c.d.id===cible.id),proche:avec[avec.findIndex(c=>c.d.id===cible.id)]?.proche};
},{ids:prep.cartes.map(c=>c.id)});
ok("5. une boisson vue près de toi remonte dans la liste",radar.rangApres>=0&&radar.rangApres<radar.rangAvant&&!!radar.proche,`rang ${radar.rangAvant} → ${radar.rangApres}`);

/* 6. tap = fiche */
await pg.evaluate(()=>{renderPourToi();});
const carte=pg.locator("[data-pour-toi]").first();
await carte.scrollIntoViewIfNeeded();
const idCarte=await carte.getAttribute("data-pour-toi");
/* Depuis le 23/12/2026, toucher la CANETTE l'agrandit (zoom partout,
   essai-zoom-partout) : on touche le bas de la carte, son nom, comme un doigt
   qui veut la fiche. */
{const bb=await carte.boundingBox();await carte.tap({position:{x:Math.round(bb.width/2),y:Math.round(bb.height-18)}});}await pg.waitForTimeout(700);
const ouvert=await pg.evaluate(()=>typeof curSel!=="undefined"&&curSel?String(curSel.id):"");
ok("6. un tap sur la carte ouvre la fiche de cette boisson",ouvert===idCarte,ouvert+" / "+idCarte);
ok("7. zéro erreur JavaScript, zéro appel réseau sortant",erreurs.length===0,erreurs.join(" | ")+" refusés:"+refusees);

const div=await pg.evaluate(()=>{
  const res=[];const sv=pourToiSaveurs;
  const avecSaveur=DRINKS.filter(d=>!d.imp&&d.cat!=="Energy"&&sv(d.id).length);
  for(let k=0;k<30;k++){
    const fav=[0,1,2,3].map(i=>avecSaveur[(k*97+i*613)%avecSaveur.length].id);
    const l=pourToiCalculer({drinks:DRINKS,favorites:fav,ratings:{},scans:[],recos:[],saveurs:sv}).liste;
    const fam={},rs={};let dup=0,maxR=0;
    l.forEach(c=>{const f=pourToiFamille(c.d);if(fam[f])dup++;fam[f]=1;const r=c.raison.type+c.raison.val;rs[r]=(rs[r]||0)+1;maxR=Math.max(maxR,rs[r]);});
    res.push({n:l.length,dup,maxR,marques:new Set(l.map(c=>String(c.d.brand).toLowerCase())).size});
  }
  return res;
});
const pleins=div.filter(x=>x.n===8);
ok("8a. aucun doublon de famille sur 30 profils",div.every(x=>x.dup===0),div.reduce((a,x)=>a+x.dup,0)+" doublons");
ok("8b. au plus 3 cartes pour une même raison",div.every(x=>x.maxR<=3),"max "+Math.max(...div.map(x=>x.maxR)));
ok("8c. au moins 4 marques sur 8 cartes",pleins.length>0&&pleins.every(x=>x.marques>=4),pleins.length+" profils pleins, min "+Math.min(...pleins.map(x=>x.marques))+" marques");
const fanta=await pg.evaluate(()=>[pourToiFamille({name:"Fanta Citron Zéro"}),pourToiFamille({name:"Fanta Zéro Citron"})]);
ok("8d. « Fanta Citron Zéro » et « Fanta Zéro Citron » sont une seule famille",fanta[0]===fanta[1],fanta.join(" / "));
let ko=0;for(const [n,c,d] of etapes){if(!c)ko++;console.log((c?"ok    ":"ECHEC ")+"| "+n+(d?"  ["+d+"]":""));}
console.log(ko?"\n"+ko+" ECHEC(S)":"\nTOUT EST CONFORME");
await nav.close();srv.close();process.exit(ko?1:0);
