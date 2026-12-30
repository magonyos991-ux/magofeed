/* ══ LE SITE DE TEST : LA MÊME APP, BRANCHÉE SUR UN AUTRE FIREBASE ══════════
   POURQUOI. Ilias veut essayer les nouveautés d'une branche exp/* sur son
   iPhone, avec de vraies fonctions, SANS toucher aux données de production.
   Ce script fabrique _test/ : les fichiers du site, à l'identique, sauf la
   configuration Firebase, remplacée par celle du projet de TEST
   (config/firebase-test.json). Le flux .github/workflows/test.yml l'envoie
   sur l'hébergement de ce projet de test (https://<projet>.web.app).

   LE GARDE-FOU QUI COMPTE. Après le remplacement, on relit TOUS les fichiers
   texte de _test/ : s'il reste une seule mention du projet de production
   (identifiant, numéro d'expéditeur, appId), la construction ÉCHOUE. Un site
   de test qui parlerait encore à la production en écrivant des comptes, des
   présences ou des signalements serait exactement ce qu'Ilias a interdit.

   CE QUI NE MARCHE PAS EN TEST, VOLONTAIREMENT :
   - les notifications (clé VAPID de production retirée) ;
   - les Cloud Functions (un projet gratuit « Spark » ne peut pas en héberger) :
     points serveur, paiements, e-mails, fiche partagée. L'app les traite déjà
     comme indisponibles.
   Usage : node outils/construire-test.mjs   (code 1 si config vide ou fuite) */
import { readFileSync, writeFileSync, rmSync, mkdirSync, cpSync, readdirSync, statSync, existsSync } from "node:fs";
import { join, extname } from "node:path";
import { execFileSync } from "node:child_process";
import { RACINE } from "./racine.mjs";
const R=RACINE, OUT=join(R,"_test");
const PROD=["magofeed-7f621","227802468654","25e03050520d0bdced6abf","AIzaSyCjeQJcdpDJJdlqGX6Eb3MLKPCMP1YsNRM"];
const cfg=JSON.parse(readFileSync(join(R,"config/firebase-test.json"),"utf8"));
for(const k of ["apiKey","authDomain","projectId","appId"]){
  if(!cfg[k]){console.error("ARRET : config/firebase-test.json n'a pas de "+k+". Rien n'est construit.");process.exit(1);}
}
if(PROD.some(p=>JSON.stringify(cfg).includes(p))){console.error("ARRET : la config de TEST contient un identifiant de PRODUCTION.");process.exit(1);}

rmSync(OUT,{recursive:true,force:true});mkdirSync(OUT,{recursive:true});
for(const f of ["index.html","app.css","sw.js","manifest.json","privacy.html","terms.html","LICENSE"])cpSync(join(R,f),join(OUT,f));
for(const d of ["data","icons","screenshots","f","app"])if(existsSync(join(R,d)))cpSync(join(R,d),join(OUT,d),{recursive:true});
writeFileSync(join(OUT,"robots.txt"),"User-agent: *\nDisallow: /\n");

let h=readFileSync(join(OUT,"index.html"),"utf8");
const avant=h;
h=h.replace(/const firebaseConfig = \{[\s\S]*?\n\};/,"const firebaseConfig = "+JSON.stringify({apiKey:cfg.apiKey,authDomain:cfg.authDomain,projectId:cfg.projectId,storageBucket:cfg.storageBucket,messagingSenderId:cfg.messagingSenderId,appId:cfg.appId},null,2)+";");
if(h===avant){console.error("ARRET : bloc firebaseConfig introuvable dans index.html.");process.exit(1);}
h=h.replace(/var MAGO_FICHE_URL="https:\/\/europe-west1-magofeed-7f621\.cloudfunctions\.net\/fiche";/,'var MAGO_FICHE_URL="";');
h=h.replace(/window\.MAGO_VAPID_KEY = "[^"]*";/,'window.MAGO_VAPID_KEY = "";');
/* Bandeau visible : on ne doit jamais confondre le site de test avec la vraie app.
   Il tient DANS la zone de l'encoche (sous l'heure) : mesuré le 20/12 sur l'iPhone
   d'Ilias, l'ancien bandeau descendait de 18 px sous cette zone et mordait le logo. */
h=h.replace(/<body([^>]*)>/,'<body$1><div id="mago-bandeau-test" style="position:fixed;left:0;right:0;top:0;z-index:2147483647;pointer-events:none;background:#b91c1c;color:#fff;font:800 9px/1 system-ui,sans-serif;text-align:center;box-sizing:border-box;height:max(env(safe-area-inset-top,0px),13px);display:flex;align-items:flex-end;justify-content:center;padding-bottom:2px">VERSION DE TEST · données séparées de la vraie app</div>');
/* INSTALLEE, L'APP DE TEST NE SE DISTINGUAIT PLUS DE LA VRAIE (30/12/2026). Le
   pere d'Ilias l'avait sur son ecran d'accueil et cherchait son fils dans l'autre
   base. Le nom sous l'icone le dit, et l'app installee le dit a chaque ouverture. */
{const m=JSON.parse(readFileSync(join(OUT,"manifest.json"),"utf8"));m.name="Magofeed TEST";m.short_name="Mago TEST";writeFileSync(join(OUT,"manifest.json"),JSON.stringify(m,null,2));}
h=h.replace(/(<meta name="apple-mobile-web-app-title" content=")[^"]*"/,'$1Mago TEST"');
h=h.replace(/<\/body>/,`<script>(function(){try{if(!(navigator.standalone||matchMedia("(display-mode: standalone)").matches))return;var d=document.createElement("div");d.setAttribute("role","dialog");d.style.cssText="position:fixed;inset:0;z-index:2147483646;background:#b91c1c;color:#fff;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:18px;padding:28px;text-align:center;font:600 16px/1.45 system-ui,sans-serif";d.innerHTML='<div style="font-size:24px;font-weight:800">Ceci est l\u2019app de TEST</div><div>Tes amis, tes points et tes magasins sont dans la vraie app. Ici, personne ne peut te trouver.</div><a href="https://magonyos991-ux.github.io/magofeed/" style="background:#fff;color:#b91c1c;padding:14px 22px;border-radius:14px;font-weight:800;text-decoration:none">Ouvrir la vraie app</a><button style="background:none;border:1.5px solid #fff;color:#fff;padding:12px 20px;border-radius:14px;font:inherit">Continuer en test</button>';d.querySelector("button").onclick=function(){d.remove();};document.body.appendChild(d);}catch(e){}})();</script></body>`);
/* L'EMPREINTE DE VERSION. pages.yml estampille sw.js et index.html à chaque
   déploiement ; ce script ne le faisait pas (mesuré le 18/12 : Ilias voyait
   encore, sur son iPhone, la version du 17/12 après trois déploiements). Un
   sw.js identique d'un déploiement à l'autre, c'est un navigateur qui ne voit
   JAMAIS qu'il y a du neuf, et qui ressert sa copie en cache indéfiniment. */
const sha=(process.env.GITHUB_SHA||(()=>{try{return execFileSync("git",["rev-parse","HEAD"],{cwd:R}).toString().trim();}catch(e){return "local";}})()).slice(0,7);
const quand=new Date().toLocaleString("fr-BE",{timeZone:"Europe/Brussels",day:"2-digit",month:"2-digit",hour:"2-digit",minute:"2-digit"}).replace(",","");
const empreinte=sha+" · test · "+quand;
h=h.replace("build __BUILD_ID__","build "+empreinte);
h=h.replace("VERSION DE TEST · données séparées de la vraie app","VERSION DE TEST · "+sha+" · données séparées");
let sw=readFileSync(join(OUT,"sw.js"),"utf8");
sw=sw.replace("magofeed-__BUILD_ID__","magofeed-test-"+sha+"-"+Date.now().toString(36));
writeFileSync(join(OUT,"sw.js"),sw);
h=h.replace(/<meta name="robots"[^>]*>/,"");
h=h.replace("<head>","<head>\n<meta name=\"robots\" content=\"noindex,nofollow\">");
writeFileSync(join(OUT,"index.html"),h);
for(const f of ["index.html","sw.js"]){if(readFileSync(join(OUT,f),"utf8").includes("__BUILD_ID__")){console.error("ARRET : "+f+" porte encore __BUILD_ID__ : l'estampillage n'a pas mordu, le site de test resterait figé.");process.exit(1);}}
console.log("version estampillée : "+empreinte);

/* Relecture de TOUT le site produit. */
const fuites=[];
(function parcourir(d){for(const n of readdirSync(d)){const p=join(d,n);
  if(statSync(p).isDirectory()){parcourir(p);continue;}
  if(![".html",".js",".json",".css",".txt",".webmanifest"].includes(extname(p)))continue;
  const t=readFileSync(p,"utf8");for(const x of PROD)if(t.includes(x))fuites.push(p.slice(OUT.length+1)+" contient "+x.slice(0,14)+"…");}})(OUT);
if(fuites.length){console.error("ARRET : le site de test mentionne encore la PRODUCTION :\n  "+fuites.join("\n  "));process.exit(1);}
console.log("_test/ construit pour le projet "+cfg.projectId+" · aucune mention de la production");
