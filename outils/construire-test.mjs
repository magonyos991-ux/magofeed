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
/* Bandeau visible : on ne doit jamais confondre le site de test avec la vraie app. */
h=h.replace(/<body([^>]*)>/,'<body$1><div id="mago-bandeau-test" style="position:fixed;left:0;right:0;top:0;z-index:2147483647;pointer-events:none;background:#b91c1c;color:#fff;font:800 11px/1.6 system-ui,sans-serif;text-align:center;padding-top:env(safe-area-inset-top,0px)">VERSION DE TEST · données séparées de la vraie app</div>');
h=h.replace(/<meta name="robots"[^>]*>/,"");
h=h.replace("<head>","<head>\n<meta name=\"robots\" content=\"noindex,nofollow\">");
writeFileSync(join(OUT,"index.html"),h);

/* Relecture de TOUT le site produit. */
const fuites=[];
(function parcourir(d){for(const n of readdirSync(d)){const p=join(d,n);
  if(statSync(p).isDirectory()){parcourir(p);continue;}
  if(![".html",".js",".json",".css",".txt",".webmanifest"].includes(extname(p)))continue;
  const t=readFileSync(p,"utf8");for(const x of PROD)if(t.includes(x))fuites.push(p.slice(OUT.length+1)+" contient "+x.slice(0,14)+"…");}})(OUT);
if(fuites.length){console.error("ARRET : le site de test mentionne encore la PRODUCTION :\n  "+fuites.join("\n  "));process.exit(1);}
console.log("_test/ construit pour le projet "+cfg.projectId+" · aucune mention de la production");
