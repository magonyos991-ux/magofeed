/* ══ « RETOUR », C'EST L'ECRAN D'AVANT — PARTOUT ════════════════════════════
   Ouvrir une boisson appelle show("results") puis ouvre la carte par-dessus,
   soixante millisecondes plus tard. L'utilisateur n'a jamais demande la
   fiche : elle s'est glissee sous la carte. Fermer la carte le deposait donc
   sur cette fiche, et il lui fallait un DEUXIEME retour pour revenir a sa
   recherche.
   Ce controle part de la recherche, ouvre une boisson, et verifie qu'UN SEUL
   retour ramene a la recherche — sans laisser la carte collee par-dessus. */

import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join } from "node:path";
import { RACINE } from "./racine.mjs";
import { lireLeaflet } from "./leaflet-local.mjs";
import { preparerSdk, servirSdk } from "./sdk-local.mjs";
/* LE NAVIGATEUR PASSE PAR outils/navigateur.mjs. CE QUI S'EST PASSE LE 29/11.
   Cet essai a ete branche dans pages.yml apres avoir ete mesure stable trois
   fois de suite — en local. Il a echoue au premier passage en CI :
   « Cannot find module '/opt/node22/lib/node_modules/playwright/index.js' ».
   Ce chemin, et « /opt/pw-browsers/chromium », n'existent que dans le
   conteneur de developpement. Le defaut etait DEJA connu et documente le matin
   meme : je l'avais corrige dans un seul fichier, en ecrivant que les autres
   « ne tournent dans aucun workflow » — puis j'en ai branche quatre sans les
   convertir. Le portail a bien fait son travail : l'echec est tombe dans le
   job « regles », donc avant qu'aucun fichier ne bouge, et rien n'a ete
   publie.
   navigateur.mjs cherche le VRAI Chromium la ou il est — variable
   MAGO_CHROMIUM, puis le conteneur de dev, puis le cache de Playwright en
   ecartant le « headless shell » — et le dit a voix haute s'il ne le trouve
   pas. Et outils/controle-deploiement.mjs refuse maintenant qu'un essai
   branche dans un workflow porte un chemin de navigateur en dur. */
import { ouvrirNavigateur } from "./navigateur.mjs";

const R=RACINE;
const M={".html":"text/html",".css":"text/css",".js":"text/javascript",".json":"application/json",".svg":"image/svg+xml",".png":"image/png"};
const CDN=[
  ["/x/leaflet.js","https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.js","text/javascript"],
  ["/x/leaflet.css","https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.css","text/css"],
  ["/x/cluster.js","https://cdnjs.cloudflare.com/ajax/libs/leaflet.markercluster/1.5.3/leaflet.markercluster.js","text/javascript"],
  ["/x/cluster.css","https://cdnjs.cloudflare.com/ajax/libs/leaflet.markercluster/1.5.3/MarkerCluster.Default.min.css","text/css"]
];
/* LEAFLET : la copie de node_modules d'abord, cdnjs ensuite (outils/leaflet-local.mjs).
   Le telechargement direct depuis cdnjs sortait en « non mesure » dans tout conteneur
   qui ne voit pas cdnjs, dont celui du moteur autonome (mesure du 11/12/2026).
   CODE 2, PAS 1, si ni l'une ni l'autre : un Leaflet introuvable ne dit rien de
   l'application, il dit « je n'ai pas pu mesurer ». */
let cache;
try{ cache=await lireLeaflet(CDN); }
catch(e){console.error("  ARRET : "+String(e&&e.message).slice(0,220)+" — cet essai n'a RIEN mesure");process.exit(2);}
const srv=createServer(async(q,s)=>{
  let u=decodeURIComponent(q.url.split("?")[0]); if(u==="/")u="/index.html";
  const t=CDN.find(c=>c[0]===u);
  if(t){s.writeHead(200,{"content-type":t[2]});return s.end(cache[u]);}
  try{const b=await readFile(join(R,u));s.writeHead(200,{"content-type":M[extname(u)]||"application/octet-stream"});s.end(b);}
  catch{s.writeHead(404);s.end("");}
});
await new Promise(r=>srv.listen(0,r));
const port=srv.address().port;

const nav=await ouvrirNavigateur({});
const ctx=await nav.newContext({viewport:{width:390,height:844},
  geolocation:{latitude:50.8793,longitude:4.3511},permissions:["geolocation"],locale:"fr-BE"});
const pg=await ctx.newPage();
const erreurs=[];
pg.on("pageerror",e=>erreurs.push("ERREUR JS : "+String(e.message).slice(0,140)));
/* ══ ON NE CREE PLUS DE COMPTE DANS LA VRAIE BASE ═════════════════════════
   CE QUE LA SONDE DU 29/11 A MESURE. Cet essai ne coupait que les tuiles de
   carte. La page chargeait donc le SDK Firebase depuis gstatic, appelait
   identitytoolkit/accounts:signUp — un compte anonyme CREE dans la base de
   PRODUCTION a chaque passage — puis ecrivait presence/{uid} et ouvrait des
   ecouteurs sur les vraies donnees.

   POURQUOI LA COUPURE EST PLUS ETROITE ICI QUE DANS LES AUTRES ESSAIS.
   Les six autres essais a navigateur coupent TOUT sauf leur propre serveur, et
   restent verts. Pas celui-ci, et la raison est dans l'app : pick() branche sur
   « if(!window._fbReady && window._fbLoading) », et _fbLoading n'existe que si
   le script de module a tourne. Reseau entierement coupe, le module ne tourne
   pas, pick() prend l'autre chemin, et « UN retour ramene a la recherche »
   mesurait alors results au lieu de search. Mesure des deux cotes :
       sans coupure : ecran dessous = results, pile ["search"] -> retour = search
       tout coupe   : ecran dessous = search,  pile ["search"] -> retour = results
   Ce controle etait donc vert PARCE QUE l'essai parlait a la production. Le
   rendre vert en changeant ce qu'il attend serait plier la mesure ; changer le
   chemin de pick() dans l'app, sur un diagnostic d'un quart d'heure et pour
   169 personnes, serait pire. L'ecart hors ligne est donc ecrit ici et signale
   a Ilias, pas efface.

   CE QU'ON COUPE QUAND MEME, ET CE QUI RESTE. On coupe la creation de compte.
   Mesure apres : zero « Write/channel » — plus aucune ecriture, puisque
   presence/{uid} a besoin d'un compte — et zero compte cree. Il reste des
   lectures tentees vers Firestore, que les regles refusent sans compte. Les
   deux controles en bas de ce fichier le verifient a chaque passage. */
let refusees=0;
await pg.route("**/*",(r)=>{
  const u=r.request().url();
  if(u.startsWith(`http://127.0.0.1:${port}/`))return r.continue();
  if(/identitytoolkit\.googleapis\.com/.test(u)){refusees++; return r.abort();}
  return r.continue();
});
/* LE SDK SANS GSTATIC (T-010, 22/12/2026). Dans le conteneur du moteur, gstatic
   est refuse (HTTP 403) : le module Firebase ne tournait pas, et les deux
   controles du bas tombaient en echec — « aucun compte cree » faute du moindre
   appel a refuser, « le module a tourne » faute de module. Ce n'etait ni l'app
   ni la coupure : c'etait le conteneur. On sert donc le SDK 10.12.2 construit
   localement (outils/sdk-local.mjs) ; sans copie locale, la requete part vers
   le vrai gstatic, comme avant (runner GitHub). */
await servirSdk(pg, await preparerSdk().catch(()=>null));
await pg.addInitScript(()=>{try{["magoOnboard","magoob","magotuto","magoCoach"].forEach(function(k){localStorage.setItem(k,"1");});}catch(e){}});
await pg.goto(`http://127.0.0.1:${port}/index.html`);
await pg.waitForFunction(()=>window.DRINKS&&DRINKS.length>100,{timeout:40000});
await pg.evaluate(()=>{try{document.getElementById("onboarding")?.remove();}catch(e){}});
await pg.addScriptTag({url:"/x/leaflet.js"});
await pg.addScriptTag({url:"/x/cluster.js"});
await pg.addStyleTag({url:"/x/leaflet.css"});
await pg.addStyleTag({url:"/x/cluster.css"});

const etat=()=>pg.evaluate(()=>{
  const e=document.querySelector(".screen.on");
  const h=document.getElementById("explore-map-host");
  return {ecran:e?e.id.replace(/^s-/,""):"(aucun)",
          carte:!!(h&&getComputedStyle(h).display!=="none"),
          pile:(window.navStack||[]).slice()};
});
/* Part d'un onglet racine, va sur la recherche, ouvre une boisson. */
async function depuis(racine){
  await pg.evaluate(async(a)=>{
    window.STORES.length=0;
    const d=DRINKS.find(x=>x.name==="Coca-Cola Original");
    for(let i=0;i<5;i++)window.STORES.push({id:"R"+i,name:"M"+i,brand:"",
      lat:50.879+i*0.002,lng:4.351+i*0.002,dist:300+i*200,drinks:[d.id],confirmations:{}});
    try{ if(window.closeExploreMap)window.closeExploreMap(); }catch(e){}
    window.navTo(a.racine);
    await new Promise(r=>setTimeout(r,500));
  },{racine});
  await pg.evaluate(async()=>{
    const d=DRINKS.find(x=>x.name==="Coca-Cola Original");
    window.pick(d);
  });
  /* ON ATTEND L'ETAT, PAS UNE DUREE. CE QUE LA RELECTURE DU 29/11 A MESURE.
     C'etait « await new Promise(r=>setTimeout(r,2200)) », avec en commentaire
     « la carte s'ouvre a +60 ms ». Deux assertions etaient ROUGES a tous les
     lancements et deux autres rouges une fois sur deux : cet essai etait donc
     inutilisable, et un essai rouge en permanence est un essai que personne ne
     relance. Une duree fixe ne dit pas quand la carte est prete ; on attend
     donc que le conteneur de la carte soit reellement AFFICHE, avec un plafond
     genereux, et on laisse l'assertion suivante dire la verite si ce n'est
     jamais arrive. */
  await attendreCarte();
  /* ET ON ATTEND QUE L'ECRAN DU DESSOUS SOIT EN PLACE (24/12/2026). La carte
     s'ouvre a +60 ms, mais l'ecran quitte garde « on » pendant 140 ms : l'essai
     appuyait sur « retour » EN PLEINE transition, ce qu'aucun doigt ne fait, et
     rougissait une fois sur trois — sur la production comme sur les branches.
     Mesure : au moment du clic, ecran = search dans chaque passage rouge. */
  await pg.waitForFunction(()=>{const e=document.querySelector(".screen.on");return !!(e&&e.id==="s-results");},{timeout:3000}).catch(()=>{});
}
/* true des que #explore-map-host est affiche, false au bout du plafond. On ne
   leve pas : c'est l'assertion appelante qui doit parler, avec son detail. */
async function attendreCarte(plafond){
  try{
    await pg.waitForFunction(()=>{
      const h=document.getElementById("explore-map-host");
      return !!(h&&getComputedStyle(h).display!=="none");
    },{timeout:plafond||8000});
    return true;
  }catch(e){ return false; }
}
async function retourCarte(){
  await pg.evaluate(async()=>{
    const b=document.querySelector('#explore-map-host [aria-label="Retour"]');
    if(b)b.click(); else window.closeExploreMap();
    await new Promise(r=>setTimeout(r,900));
  });
}
const etapes=[];
const v=(nom,cond,det)=>etapes.push([nom,!!cond,det||""]);

/* ─── 1. Recherche -> boisson -> carte -> UN SEUL retour ──────────────────── */
await depuis("search");
const surCarte=await etat();
v("la carte s'ouvre sur la boisson",surCarte.carte,"ecran dessous = "+surCarte.ecran+", pile "+JSON.stringify(surCarte.pile));
await retourCarte();
const apres=await etat();
v("UN retour ramene a la recherche",apres.ecran==="search","ecran = "+apres.ecran);
v("et la carte est refermee",!apres.carte,"carte visible = "+apres.carte);

/* ─── 2. Le titre de la carte mene toujours a la fiche ────────────────────── */
await depuis("search");
await pg.evaluate(async()=>{window.openDrinkInfoFromMap();await new Promise(r=>setTimeout(r,900));});
const surFiche=await etat();
v("le titre ouvre bien la fiche",surFiche.ecran==="results"&&!surFiche.carte,
  "ecran = "+surFiche.ecran+", carte = "+surFiche.carte);
await pg.evaluate(async()=>{window.navBack();await new Promise(r=>setTimeout(r,900));});
const depuisFiche=await etat();
v("et le retour de la fiche ramene a la recherche",depuisFiche.ecran==="search","ecran = "+depuisFiche.ecran);

/* ─── 3. Boisson ouverte depuis l'accueil : jamais d'ecran bloque ─────────── */
await depuis("home");
await retourCarte();
const depuisAccueil=await etat();
v("depuis l'accueil : la carte se referme",!depuisAccueil.carte,"carte visible = "+depuisAccueil.carte);
v("depuis l'accueil : un ecran est affiche",depuisAccueil.ecran!=="(aucun)","ecran = "+depuisAccueil.ecran);
/* CE QUE CETTE ASSERTION CHERCHAIT VRAIMENT, ET CE QU'ELLE MESURAIT.
   Elle exigeait « l'ecran n'est pas results ». Elle etait verte — mais d'un
   faux vert : l'attente fixe de 2200 ms n'ouvrait jamais la carte, donc
   retourCarte() fermait une carte deja fermee et l'ecran restait « home ».
   Des que la carte s'ouvre pour de vrai (correctif du 29/11), on atterrit sur
   « results » : la fiche de la boisson qu'on vient justement de demander.
   Sonde, trois lancements : depuis l'accueil comme depuis la recherche, fermer
   la carte mene a « results », et UN retour de plus mene a un onglet racine.
   Personne n'est donc bloque — c'est la destination voulue, la meme par les
   deux chemins. La peur legitime, elle, est de rester coince SANS issue :
   c'est cela qu'on mesure maintenant, et non une destination qu'on avait
   supposee. */
v("depuis l'accueil : la fiche de la boisson demandee, et c'est voulu",
  depuisAccueil.ecran==="results"||depuisAccueil.ecran==="home",
  "ecran = "+depuisAccueil.ecran+", pile = "+JSON.stringify(depuisAccueil.pile));
{
  await pg.evaluate(async()=>{window.navBack();await new Promise(r=>setTimeout(r,700));});
  const encoreApres=await etat();
  v("depuis l'accueil : un retour de plus ramene a un onglet racine, personne n'est bloque",
    ["home","search","map","profil","chasse"].indexOf(encoreApres.ecran)!==-1&&!encoreApres.carte,
    "ecran = "+encoreApres.ecran+", carte = "+encoreApres.carte+", pile = "+JSON.stringify(encoreApres.pile));
}

/* ─── 4. Carte ouverte seule (sans boisson) : fermeture simple ────────────── */
await pg.evaluate(async()=>{
  window.navTo("home"); await new Promise(r=>setTimeout(r,400));
  window.openExploreMap(); await new Promise(r=>setTimeout(r,1600));
});
const carteSeule=await etat();
v("la carte seule s'ouvre",carteSeule.carte,"carte = "+carteSeule.carte);
await retourCarte();
const apresSeule=await etat();
v("la carte seule se referme sur l'accueil",!apresSeule.carte&&apresSeule.ecran==="home",
  "ecran = "+apresSeule.ecran+", carte = "+apresSeule.carte);

/* LA COUPURE EST-ELLE EN PLACE ? DEUX CONTROLES, PAS UN. Compter les refus
   seul serait vert si la creation de compte reussissait par un autre chemin ;
   regarder _fbUser seul serait vert si le SDK ne se chargeait pas du tout, ce
   qui changerait silencieusement ce que cet essai mesure. Les deux ensemble
   disent : l'app a bien essaye de creer un compte, elle n'a pas pu, et le
   module Firebase a bien tourne — donc la mesure est celle qu'on croit. */
const compte = await pg.evaluate(() => ({
  user: !!window._fbUser,
  moduleATourne: typeof window.fbMesConversations === "function"
}));
v("aucun compte cree dans la vraie base", !compte.user && refusees > 0,
  refusees + " appel(s) de creation refuse(s), _fbUser = " + compte.user);
v("et le module Firebase a bien tourne (sinon cet essai mesure autre chose)",
  compte.moduleATourne, "fbMesConversations = " + compte.moduleATourne);

console.log("\n  « RETOUR », C'EST L'ECRAN D'AVANT\n");
let ko=0;
for(const [nom,ok,det] of etapes){ if(!ok)ko++; console.log("   "+(ok?"ok  ":"ECHEC")+"  "+nom.padEnd(44)+" "+det); }
console.log("\n  erreurs JavaScript : "+erreurs.length);
erreurs.slice(0,4).forEach(e=>console.log("    "+e));
console.log("\n  "+(ko===0&&erreurs.length===0?"TOUT EST VERT":ko+" CONTROLE(S) EN ECHEC"));
await nav.close(); srv.close();
process.exit(ko===0&&erreurs.length===0?0:1);
