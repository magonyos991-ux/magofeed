/* ══ LE SITE DE TEST NE PARLE JAMAIS À LA PRODUCTION ═════════════════════
   Construit _test/ avec une configuration de test factice, l'ouvre dans un
   iPhone simulé et ENREGISTRE chaque requête que la page tente (elles sont
   toutes coupées : rien ne sort d'ici). Puis vérifie :
     1. aucune requête ne nomme le projet de production (identifiant, numéro
        d'expéditeur, clé d'API) — ni Firestore, ni Auth, ni Functions ;
     2. l'app tente bien de joindre le projet de TEST (preuve qu'elle a lu la
        bonne configuration, et pas qu'elle est simplement restée muette) ;
     3. la configuration Firebase vue par la page est celle du test ;
     4. aucun fichier servi ne contient un identifiant de production ;
     5. le bandeau « VERSION DE TEST » est affiché ; le site n'est pas indexable.
   Lancé avant chaque déploiement de test par .github/workflows/test.yml. */
import { createServer } from "node:http";
import { readFile, readdir, stat } from "node:fs/promises";
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { extname, join } from "node:path";
import { RACINE } from "./racine.mjs";
import { ouvrirNavigateur, playwright } from "./navigateur.mjs";
const PROD=["magofeed-7f621","227802468654","AIzaSyCjeQJcdpDJJdlqGX6Eb3MLKPCMP1YsNRM"];
const CFG=join(RACINE,"config/firebase-test.json");
/* En CI, la vraie configuration de test est déjà là ; en local on pose une factice, rendue ensuite. */
const original=readFileSync(CFG,"utf8");let factice=false;
if(!JSON.parse(original).projectId){factice=true;const c=JSON.parse(original);Object.assign(c,{apiKey:"AIzaESSAI-ISOLATION",authDomain:"essai-isolation.firebaseapp.com",projectId:"essai-isolation",storageBucket:"essai-isolation.firebasestorage.app",messagingSenderId:"111",appId:"1:111:web:essai"});writeFileSync(CFG,JSON.stringify(c,null,2));}
const projetTest=JSON.parse(readFileSync(CFG,"utf8")).projectId;
try{execFileSync("node",[join(RACINE,"outils/construire-test.mjs")],{stdio:"pipe"});}
finally{if(factice)writeFileSync(CFG,original);}
const OUT=join(RACINE,"_test"),M={".html":"text/html",".css":"text/css",".js":"text/javascript",".json":"application/json",".svg":"image/svg+xml",".png":"image/png"};
const srv=createServer(async(q,s)=>{let u=decodeURIComponent(q.url.split("?")[0]);if(u==="/")u="/index.html";try{const b=await readFile(join(OUT,u));s.writeHead(200,{"content-type":M[extname(u)]||"application/octet-stream"});s.end(b);}catch{s.writeHead(404);s.end("");}});
await new Promise(r=>srv.listen(0,r));const port=srv.address().port;
const etapes=[];const ok=(n,c,d)=>etapes.push([n,!!c,d||""]);
let nav,devices;
try{devices=(await playwright()).devices;nav=await ouvrirNavigateur({});}catch(e){console.error("ARRET : aucun navigateur utilisable");srv.close();process.exit(2);}
const ctx=await nav.newContext({...devices["iPhone 13"],locale:"fr-BE",geolocation:{latitude:50.8466,longitude:4.3528},permissions:["geolocation"]});
const pg=await ctx.newPage();const vues=[];
/* Le SDK Firebase (www.gstatic.com) doit pouvoir se charger : sans lui l'app
   ne tente rien, et l'absence de fuite ne prouverait rien. Tout le reste est coupé. */
let sdk=0;
await pg.route("**/*",r=>{const u=r.request().url();if(u.startsWith(`http://127.0.0.1:${port}/`))return r.continue();
  if(u.startsWith("https://www.gstatic.com/firebasejs/")){return r.continue().then(()=>{sdk++;}).catch(()=>{});}vues.push(u+" "+(r.request().postData()||""));return r.abort();});
pg.on("websocket",w=>vues.push(w.url()));
await pg.addInitScript(()=>{try{["magoOnboard","magoob","magotuto","magoCoach"].forEach(k=>localStorage.setItem(k,"1"));}catch(e){}});
await pg.goto(`http://127.0.0.1:${port}/index.html`,{waitUntil:"domcontentloaded"});
await pg.waitForFunction(()=>window.DRINKS&&DRINKS.length>100,{timeout:40000});
await pg.waitForTimeout(9000);   /* Auth anonyme, lectures Firestore, présence : on laisse tout partir */
const fuite=vues.filter(u=>PROD.some(p=>u.includes(p)));
ok("1. aucune requête vers le projet de production",fuite.length===0,fuite.slice(0,3).join(" | ")||vues.length+" requêtes tentées");
const versTest=vues.filter(u=>u.includes(projetTest)||u.includes("AIzaESSAI"));
const sdkCharge=await pg.evaluate(()=>!!(window.fbDb||window.fbAuth||window.fbReady||window.firebaseApp||window.fbUid!==undefined));
if(versTest.length||sdkCharge||process.env.CI)ok("2. l'app tente bien de joindre le projet de test",versTest.length>0,versTest.length+" vers « "+projetTest+" »");
else console.log("NON MESURÉ | 2. le SDK Firebase n'a pas pu se charger ici (réseau fermé) : ce contrôle tourne dans GitHub avant chaque déploiement de test");
const cfgPage=await pg.evaluate(()=>{try{const s=[...document.scripts].map(x=>x.textContent).join("\n");const m=s.match(/projectId"?\s*:\s*"([^"]+)"/);return m?m[1]:"";}catch(e){return "";}});
ok("3. la configuration lue par la page est celle du test",cfgPage===projetTest,cfgPage);
const fichiers=[];async function tour(d){for(const n of await readdir(d)){const p=join(d,n);if((await stat(p)).isDirectory())await tour(p);else if(/\.(html|js|json|css|txt)$/.test(n))fichiers.push(p);}}await tour(OUT);
const sales=fichiers.filter(f=>{const t=readFileSync(f,"utf8");return PROD.some(p=>t.includes(p));});
ok("4. aucun fichier servi ne contient un identifiant de production",sales.length===0,sales.length?sales.join(", "):fichiers.length+" fichiers relus");
const band=await pg.evaluate(()=>{const b=document.getElementById("mago-bandeau-test");const r=document.querySelector('meta[name="robots"]');return{b:!!b&&getComputedStyle(b).display!=="none",r:r?r.content:""};});
const robots=existsSync(join(OUT,"robots.txt"))?readFileSync(join(OUT,"robots.txt"),"utf8"):"";
ok("5. bandeau « VERSION DE TEST » visible, site non indexable",band.b&&/noindex/.test(band.r)&&/Disallow: \//.test(robots),JSON.stringify(band));
let ko=0;for(const [n,c,d] of etapes){if(!c)ko++;console.log((c?"ok    ":"ECHEC ")+"| "+n+(d?"  ["+d+"]":""));}
console.log(ko?"\n"+ko+" ECHEC(S)":"\nTOUT EST CONFORME");
await nav.close();srv.close();process.exit(ko?1:0);
