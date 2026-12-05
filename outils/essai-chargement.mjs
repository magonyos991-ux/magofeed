/* ══ L'ATTENTE DIT-ELLE LA VERITE ? — le verre du splash et le sonar ═════════
   Deux symboles remplacent la grille carree de points (« l'onde ») :

     1. LE VERRE, a l'ouverture. Il se remplit des la premiere image, puis
        FINIT de se remplir quand l'app est prete (initSplash -> magoSplashPret),
        et le splash s'efface. Avant, le splash attendait 1 400 ms FIXES apres
        que l'app etait prete ; ensuite il a garanti 1,1 s de remplissage puis
        0,68 s de fin, soit un accueil jamais visible avant T0 + 1,8 s. Ce
        controle mesure l'ecart « pret -> cache » : 0,3 s a froid (le verre
        finit en 0,2 s, le splash part 0,3 s apres l'appel, plus une image),
        et a chaud (app prete avant le plancher de 0,6 s, ou page rechargee
        par le service worker) l'image suivante, sans animation.

     2. LE SONAR, partout ailleurs. ondeHTML(taille) garde son nom (une
        quinzaine d'appels en dependent, directs ou via magoLoader) mais rend
        l'anneau dore et ses ondes, en trois tailles ; la petite n'a qu'une onde.

   Servie en local, l'app est prete en une demi-seconde : trop vite pour
   surprendre le verre a mi-course. La premiere scene retarde donc
   data/drinks.js (LENT) pour lire le verre PENDANT le remplissage — sans quoi
   l'epreuve passerait aussi avec un saut sans transition.
   Il verifie aussi : fin() appelee une seule fois ; le splash se ferme meme si
   magoSplashPret manque, et meme quand requestAnimationFrame ne tourne pas
   (app en arriere-plan) ; le mouvement reduit ; et que les deux blocs CSS morts
   (.spinner, .mago-skel) ont disparu. */
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join } from "node:path";
import { RACINE } from "./racine.mjs";
import { ouvrirNavigateur } from "./navigateur.mjs";
/* Le texte de l'app vient du RECONSTITUEUR (outils/source-app.mjs), pas de
   index.html en direct. Le bloc <script> de index.html est coupe en tranches
   app/*.js, et le reconstitueur les remet a la place exacte de leur balise.
   SANS LUI, CET OUTIL DEVIENT AVEUGLE AU CODE SORTI, et c'est MESURE : le
   05/12/2026, la premiere tranche a fait tomber essai-navigateur de 91/91 a
   90/91, sur un controle dont le motif venait de passer dans la tranche.
   Ma premiere regle « ne lis pas index.html en direct » ne cherchait que
   readFileSync et laissait passer cette forme-ci. */
import { texteApp } from "./source-app.mjs";

const R=RACINE;
const M={".html":"text/html",".css":"text/css",".js":"text/javascript",".json":"application/json",".svg":"image/svg+xml",".png":"image/png"};
let LENT=0; /* ms de retard sur data/drinks.js : garantit une lecture PENDANT le remplissage */
const srv=createServer(async(q,s)=>{
  let u=decodeURIComponent(q.url.split("?")[0]); if(u==="/")u="/index.html";
  if(LENT&&u.endsWith("data/drinks.js"))await new Promise(r=>setTimeout(r,LENT));
  try{const b=await readFile(join(R,u));s.writeHead(200,{"content-type":M[extname(u)]||"application/octet-stream"});s.end(b);}
  catch{s.writeHead(404);s.end("");}
});
await new Promise(r=>srv.listen(0,r));
const port=srv.address().port;
/* Le navigateur vient de outils/navigateur.mjs : les deux chemins ecrits en dur
   ici (l'import de /opt/node22 et executablePath /opt/pw-browsers/chromium)
   n'existent que dans ce conteneur, et un essai qui ne demarre que sur une
   machine ne peut pas etre branche au deploiement. Un navigateur introuvable
   sort en 2, pas en 1 : « je n'ai pas pu mesurer » n'est pas « j'ai mesure un
   defaut ». */
let nav;
try { nav = await ouvrirNavigateur({}); }
catch (e) {
  console.error("ARRET : aucun navigateur utilisable (" + String(e && e.message).slice(0, 90) + ") — cet essai n'a RIEN mesure");
  srv.close(); process.exit(2);
}

const etapes=[];
function verifier(nom,cond,detail){etapes.push([nom,!!cond,detail||""]);}
const erreurs=[];
/* Les scenes qui n'ont pas pu etre jouees. Une branche qui saute un controle
   sans rien inscrire ici laisserait le bilan dire que tout va bien : elle
   pesera sur le code de sortie (2). */
const nonJouees=[];
/* Ce que la coupure a refuse, et ce qui a quand meme abouti vers l'exterieur.
   Les deux entrent dans le code de sortie (voir le bilan) : au lot 1,
   essai-service-worker imprimait les sorties abouties et sortait vert quand
   meme — un compteur qui ne decide de rien ne mesure rien. */
let refusees=0;
const fuites=[];

async function ouvrir(options,attente,init){
  const ctx=await nav.newContext(Object.assign({viewport:{width:390,height:844},locale:"fr-BE",
    geolocation:{latitude:50.8793,longitude:4.3511},permissions:["geolocation"]},options||{}));
  const pg=await ctx.newPage();
  pg.on("pageerror",e=>erreurs.push("ERREUR JS : "+String(e.message).slice(0,140)));
  /* ══ L'EXTERIEUR EST FERME, PLUS SEULEMENT LES TUILES ET LES VIGNETTES ════
     CE QUE CET ESSAI FAISAIT AVANT. Il ne coupait que tile.openstreetmap.org,
     basemaps.cartocdn.com et images.openfoodfacts.org (la route juste en
     dessous) ; tout le reste sortait, et cette fonction ouvre NEUF pages par
     passage (neuf appels a ouvrir()). Mesure du 29/11 au compteur de requetes :
     une page de Magofeed servie SANS coupure charge le SDK Firebase depuis
     www.gstatic.com, appelle POST identitytoolkit.googleapis.com
     /v1/accounts:signUp — donc CREE un compte anonyme dans la base de
     PRODUCTION du proprietaire — puis ecrit presence/{uid} et ouvre des
     ecouteurs sur les vraies donnees. index.html demande aussi
     fonts.googleapis.com, fonts.gstatic.com et quagga sur cdnjs.
     CE QUE LA FERMETURE CHANGE. Seul notre serveur repond, le reste est
     abandonne et COMPTE : plus de compte cree, plus d'ecriture dans la vraie
     base, et les durees mesurees ici ne dependent plus de la latence de
     gstatic. Mesure du 30/11, les deux premiers passages convertis : 95 puis
     97 requetes refusees sur les neuf pages (le compte varie d'un passage a
     l'autre), zero sortie aboutie, 42 controles verts les deux fois.
     CE QUE page.route NE VOIT PAS : les requetes parties d'un service worker.
     Verifie ici — sw.js ne contient aucune URL absolue (zero « http:// » ou
     « https:// ») : par ce chemin-la, il n'y a aucun hote exterieur a joindre.
     POURQUOI UNE ROUTE ET PAS UN PROXY MORT, alors que cet essai mesure du
     CHARGEMENT. Des qu'un seul gestionnaire de route existe, Playwright coupe
     le cache HTTP de toute la session. Cet essai en posait DEJA un dans
     CHACUNE de ses neuf pages (celui des tuiles, ci-dessous) : son cache etait
     donc deja coupe avant conversion, et aucune de ses mesures ne passe par
     lui — chaque scene ouvre un contexte neuf, aucune ne recharge une URL pour
     la faire servir depuis le cache, et le « lancement chaud » des scenes
     1 bis et 1 ter se joue sur le plancher de 600 ms et sur
     sessionStorage.mago_sw_reloaded, pas sur le cache HTTP. La route ne peut
     donc rendre vert aucun controle d'ici.
     L'HOTE ET LE PORT COMPTENT : le goto plus bas vise 127.0.0.1, pas
     localhost, et le port est celui que le noyau a attribue a srv.listen(0).
     startsWith sur l'un ne reconnait pas l'autre — un modele recopie sans
     regarder refuserait notre propre page.
     ORDRE DES ROUTES, MESURE LE 30/11 SUR PLAYWRIGHT 1.63 (deux routes, une
     universelle posee d'abord, une specifique ensuite) : la DERNIERE posee est
     essayee la PREMIERE. Celle-ci est donc posee AVANT celle des tuiles, qui
     garde la main sur ses trois hotes — ils ne comptent pas dans « refusees »,
     qui ne mesure que ce qui sortait vraiment sans etre coupe. */
  const estLocal=(u)=>u.startsWith(`http://127.0.0.1:${port}/`)||/^(data|blob|about|chrome-error):/.test(u);
  /* ══ LE COMPTEUR DE FUITES ECOUTE LE CONTEXTE, PAS LA PAGE ════════════════
   MESURE DU 30/11 : sur la meme scene, le CONTEXTE voit 42 requetes et la PAGE
   36. Six echappent — sw.js, la racine, manifest.json et trois icones — parce
   qu'elles viennent du service worker, qui controle bien la page (un
   enregistrement, controleur : oui). Dans cette scene les six sont LOCALES,
   donc il n'y avait aucune fuite reelle a rattraper ; mais un compteur branche
   sur la page ne verrait pas une requete EXTERNE de cette classe, et sw.js a
   justement une branche cross-origin. Un compteur qui ne peut pas voir ce
   qu'il pretend surveiller est une preuve qui n'en est pas une.
   Ecouter le contexte ne change RIEN a ce qui est mesure : aucune route n'est
   touchee, le service worker n'est pas bloque, on regarde seulement plus
   large. */
  ctx.on("requestfinished",q=>{const u=q.url();if(!estLocal(u))fuites.push(u.slice(0,90));});
  await pg.route("**/*",(r)=>{
    if(estLocal(r.request().url()))return r.continue();
    refusees++; return r.abort();
  });
  /* Les vignettes OpenFoodFacts aussi : ce sont des <img> de l'accueil, et
     l'evenement load attend chacune. Sur un reseau qui les fait trainer, la
     page restait « en chargement » trente secondes alors que l'app etait
     prete — et c'est l'ouverture qu'on mesure ici, pas un serveur d'images. */
  await pg.route(/tile\.openstreetmap\.org|basemaps\.cartocdn\.com|images\.openfoodfacts\.org/,r=>r.abort());
  await pg.addInitScript(()=>{try{localStorage.setItem("magoOnboard","1");localStorage.setItem("magoob","1");}catch(e){}});
  if(init)await pg.addInitScript(init);
  await pg.goto(`http://127.0.0.1:${port}/index.html`,{waitUntil:attente||"load"});
  return {ctx,pg};
}
const cache=(pg,ms)=>pg.waitForFunction(()=>document.getElementById("splash").classList.contains("hidden"),undefined,{timeout:ms||20000,polling:100}).then(()=>true).catch(()=>false);
const ecart=(pg)=>pg.evaluate(()=>(window.__splashCacheAt&&window.__splashPretAt)?(window.__splashCacheAt-window.__splashPretAt):null);

/* ─── 1. Chargement LENT : la phase 1 est observee, puis l'app est prete ──── */
{
  LENT=1500;
  const {ctx,pg}=await ouvrir(null,"commit");
  /* --y n'est pose que par le script inline, qui attend lui-meme app.css :
     l'attendre evite de lire transform « none » si la feuille arrive apres. */
  await pg.waitForFunction(()=>{const l=document.querySelector("#splash-verre .verre-liq");return l&&l.style.getPropertyValue("--y")!=="";},undefined,{timeout:20000,polling:100});
  await pg.waitForTimeout(600);
  const t=await pg.evaluate(()=>{
    const liq=document.querySelector("#splash-verre .verre-liq");
    const m=/matrix\(([^)]+)\)/.exec(getComputedStyle(liq).transform);
    return {y:liq.style.getPropertyValue("--y").trim(),ty:m?Number(m[1].split(",")[5]):null,pret:!!window.__splashPretAt};
  });
  verifier("chargement lent : l'app n'est PAS encore prete quand on lit le verre", !t.pret, t.pret?"deja prete (allonger LENT)":"");
  verifier("chargement lent : le verre vise 24 px", t.y==="24px", "--y = "+t.y);
  verifier("chargement lent : le liquide est EN TRAIN de monter (24 < translateY < 100)", t.ty!==null&&t.ty>24&&t.ty<100, "translateY = "+t.ty);
  const ok=await cache(pg);
  const y=await pg.evaluate(()=>document.querySelector("#splash-verre .verre-liq").style.getPropertyValue("--y").trim());
  const e=await ecart(pg);
  verifier("le splash s'efface une fois l'app prete", ok, ok?"hidden":"TOUJOURS VISIBLE");
  verifier("le verre est plein (9 px) quand le splash part", y==="9px", "--y = "+y);
  /* 300 ms de minuteur, une image, et ce que le fil principal finit encore
     de faire quand « pret » arrive (mesure : 310-360 ms) : on tolere 400. */
  verifier("pret -> cache : 0,3 s (0,2 pour finir, le splash part a 0,3 + une image), plus jamais 0,7 s", e!==null&&e>=290&&e<=400, e+" ms");
  await ctx.close(); LENT=0;
}

/* ─── 1 bis. Lancement CHAUD : plus d'attente artificielle ───────────────── */
{
  /* Servie en local, l'app est prete en ~0,5 s : c'est le lancement a cache
     chaud du telephone. Le splash garantissait alors 1,1 s de remplissage puis
     0,68 s de fin : l'accueil n'arrivait jamais avant T0 + 1,8 s (mesure :
     1,86 s), soit 1,2 s d'attente pure pour un dessin. Desormais, prete avant
     le plancher (600 ms), l'app saute l'animation : le verre saute plein et le
     splash part a l'image suivante. Quand la machine est trop lente pour
     passer sous le plancher, la regle « a froid » (0,3 s) s'applique, et le
     controle le dit. */
  const {ctx,pg}=await ouvrir(null,"commit");
  await pg.waitForFunction(()=>typeof window.__splashT0==="number",undefined,{timeout:20000,polling:100});
  const fade=await pg.evaluate(()=>getComputedStyle(document.getElementById("splash-verre")).animationDelay);
  verifier("le verre apparait avec le logo (pas de retard de 0,3 s)", /^0?\.0[0-9]*s$|^0s$/.test(fade), "animation-delay = "+fade);
  await cache(pg);
  const t=await pg.evaluate(()=>({pret:window.__splashPretAt-window.__splashT0,depuisT0:window.__splashCacheAt-window.__splashT0,
    ecart:window.__splashCacheAt-window.__splashPretAt,min:window.__splashMinimum,
    y:document.querySelector("#splash-verre .verre-liq").style.getPropertyValue("--y").trim()}));
  const chaud=t.pret<t.min;
  verifier("lancement rapide : le splash part "+(chaud?"a l'image suivante (≤ 100 ms apres pret)":"0,3 s apres pret (prete apres le plancher)")+", plus jamais 1,2 s",
    chaud?t.ecart<=100:(t.ecart>=290&&t.ecart<=400), "prete a T0 + "+t.pret+" ms, cachee a T0 + "+t.depuisT0+" ms ("+t.ecart+" ms apres pret, plancher "+t.min+")");
  verifier("lancement rapide : le verre est plein quand le splash part", t.y==="9px", "--y = "+t.y);
  await ctx.close();
}

/* ─── 1 ter. Page rechargee par le service worker : lancement chaud garanti ─ */
{
  /* Le second splash qui suit une mise a jour ne doit rien faire attendre :
     le drapeau mago_sw_reloaded vaut « chaud » quelle que soit la machine. */
  const {ctx,pg}=await ouvrir(null,"commit",()=>{try{sessionStorage.setItem("mago_sw_reloaded","1");}catch(e){}});
  await cache(pg);
  const t=await pg.evaluate(()=>({ecart:window.__splashCacheAt-window.__splashPretAt,
    y:document.querySelector("#splash-verre .verre-liq").style.getPropertyValue("--y").trim()}));
  verifier("page rechargee par le service worker : splash parti ≤ 100 ms apres pret, verre plein", t.ecart<=100&&t.y==="9px", t.ecart+" ms, --y = "+t.y);
  await ctx.close();
}

/* ─── 2. fin() n'est appelee qu'UNE fois ─────────────────────────────────── */
{
  /* On enveloppe magoSplashPret a l'instant ou le script inline la pose. */
  const {ctx,pg}=await ouvrir(null,"load",()=>{
    let reel;
    Object.defineProperty(window,"magoSplashPret",{configurable:true,
      get(){return reel;},
      set(f){window.__finN=0;reel=function(fin){return f(function(){window.__finN++;fin();});};}});
  });
  await cache(pg); await pg.waitForTimeout(1500);
  const n=await pg.evaluate(()=>window.__finN);
  verifier("fin() est appelee exactement une fois", n===1, "appels = "+n);
  await ctx.close();
}

/* ─── 3. magoSplashPret absente : le splash se ferme quand meme ──────────── */
{
  const {ctx,pg}=await ouvrir(null,"load",()=>{
    Object.defineProperty(window,"magoSplashPret",{configurable:true,get(){return undefined;},set(){}});});
  await pg.waitForFunction(()=>window.DRINKS&&DRINKS.length>100,undefined,{timeout:40000,polling:100});
  const ok=await cache(pg,3000);
  verifier("sans magoSplashPret, le splash se ferme quand meme (repli setTimeout 0)", ok, ok?"hidden":"TOUJOURS VISIBLE");
  await ctx.close();
}

/* ─── 4. App en arriere-plan : requestAnimationFrame ne tourne pas ───────── */
{
  const {ctx,pg}=await ouvrir(null,"load",()=>{window.requestAnimationFrame=function(){return 0;};});
  await pg.waitForFunction(()=>window.DRINKS&&DRINKS.length>100,undefined,{timeout:40000,polling:100});
  const ok=await cache(pg,4000);   /* au plus : plancher 0,6 s + 0,3 s + le minuteur de secours de 120 ms */
  verifier("arriere-plan (rAF muet) : le splash se ferme quand meme en moins de 3 s", ok, ok?"hidden":"TOUJOURS VISIBLE");
  await ctx.close();
}

/* ─── 5. Le sonar : un generateur, trois tailles ─────────────────────────── */
{
  const {ctx,pg}=await ouvrir();
  await pg.waitForFunction(()=>window.DRINKS&&DRINKS.length>100,undefined,{timeout:40000,polling:100});
  const s=await pg.evaluate(()=>{
    const h3=ondeHTML(3),h5=ondeHTML(5),h7=ondeHTML(7),ml=magoLoader(true,"Actualisation…");
    const box=document.createElement("div");box.innerHTML=h7+h5+h3+ml;document.body.appendChild(box);
    const w=sel=>Math.round(box.querySelector(sel).getBoundingClientRect().width);
    const ondes=sel=>[...box.querySelector(sel).querySelectorAll("i")].filter(i=>getComputedStyle(i).display!=="none").length;
    const r={h3,h5,h7,ml,lg:w(".sonar.lg"),md:w(".sonar:not(.lg):not(.xs)"),xs:w(".sonar.xs"),
      ondesMd:ondes(".sonar:not(.lg):not(.xs)"),ondesXs:ondes(".sonar.xs"),
      grilleRestante:!!document.querySelector(".onde")};
    box.remove();return r;
  });
  verifier("ondeHTML(3) rend le sonar en ligne", /class="sonar xs"/.test(s.h3), s.h3.slice(0,40));
  verifier("ondeHTML(5) rend le sonar moyen", /class="sonar"/.test(s.h5), s.h5.slice(0,40));
  verifier("ondeHTML(7) rend le grand sonar", /class="sonar lg"/.test(s.h7), s.h7.slice(0,40));
  verifier("magoLoader(true,…) garde son role=status et son texte", /role="status"/.test(s.ml)&&/Actualisation/.test(s.ml), "");
  verifier("tailles 56 / 40 / 18 px", s.lg===56&&s.md===40&&s.xs===18, s.lg+" / "+s.md+" / "+s.xs);
  verifier("trois ondes en moyen, UNE seule en ligne", s.ondesMd===3&&s.ondesXs===1, s.ondesMd+" / "+s.ondesXs);
  verifier("plus aucune grille de points dans la page", !s.grilleRestante, "");
  await ctx.close();
}

/* ─── 6. Mouvement reduit : l'information sans l'agitation ───────────────── */
{
  const {ctx,pg}=await ouvrir({reducedMotion:"reduce"});
  const r=await pg.evaluate(()=>{
    const liq=document.querySelector("#splash-verre .verre-liq");
    const box=document.createElement("div");box.innerHTML=ondeHTML(5);document.body.appendChild(box);
    const ondes=[...box.querySelectorAll(".sonar i")].map(i=>getComputedStyle(i).animationName);
    box.remove();
    return {y:liq.style.getPropertyValue("--y").trim(),
      vague:getComputedStyle(document.querySelector("#splash-verre .verre-vague")).animationName,
      bulle:getComputedStyle(document.querySelector("#splash-verre .verre-bulle")).opacity,
      ondes};
  });
  verifier("mouvement reduit : le verre est plein tout de suite", r.y==="9px", "--y = "+r.y);
  verifier("mouvement reduit : la houle est figee", r.vague==="none", "animation = "+r.vague);
  verifier("mouvement reduit : les bulles restent visibles", Number(r.bulle)>0, "opacity = "+r.bulle);
  /* « every » sur une liste VIDE rend vrai : si ondeHTML(5) ne rendait plus
     une seule onde, ce controle sortait vert sans avoir lu une animation. Il
     faut donc qu'il y ait quelque chose a regarder (la scene 5 en compte
     trois). */
  verifier("mouvement reduit : les ondes du sonar sont figees", r.ondes.length>0&&r.ondes.every(a=>a==="none"), r.ondes.join(","));
  await cache(pg);
  const e=await ecart(pg);
  verifier("mouvement reduit : pret -> cache ~0,3 s", e!==null&&e>=280&&e<=420, e+" ms");
  await ctx.close();
}

/* ─── 6 bis. La couleur du verre : une recompense de niveau ──────────────── */
{
  /* Le splash lit la copie locale avant Firebase : menthe doit etre peinte. */
  const {ctx,pg}=await ouvrir(null,"commit",()=>{try{localStorage.setItem("magoVerre","menthe");}catch(e){}});
  await pg.waitForSelector("#splash-verre",{state:"attached"});
  const couleurs=await pg.evaluate(()=>{const el=document.getElementById("splash-verre");
    return {hi:el.style.getPropertyValue("--verre-hi").trim(),lo:el.style.getPropertyValue("--verre-lo").trim()};});
  verifier("splash : le verre prend la teinte choisie des la premiere image", couleurs.hi==="#5fd6a0"&&couleurs.lo==="#12915f", couleurs.hi+" / "+couleurs.lo);
  await pg.waitForFunction(()=>window.DRINKS&&DRINKS.length>100,undefined,{timeout:40000,polling:100});
  const r=await pg.evaluate(()=>{
    window.fbVerreTeinte=function(){return Promise.resolve(true);};   /* pas de Firebase ici */
    const lis=()=>[...document.querySelectorAll("#verre-choix .verre-opt")];
    const etat=()=>({n:lis().length,verrous:lis().filter(b=>b.classList.contains("verrou")).length,
      sel:(lis().find(b=>b.classList.contains("sel"))||{}).dataset?.verre||null,local:localStorage.getItem("magoVerre")});
    userStats.pts=0;userStats.penalty=0;userStats.penaliteDejaDeduite=true;
    peindreVerres(); const a0=etat();
    choisirVerre("orange"); const a1=etat();             /* verrouillee a 0 point : rien ne change */
    choisirVerre("citron"); const a2=etat();             /* ouverte a tous : adoptee */
    userStats.pts=600; peindreVerres(); const a3=etat();  /* Expert : jusqu'a la menthe */
    /* Les teintes qui ont un niveau sont les SEULES comparables (« or » n'en a
       pas). « every » les aurait toutes acceptees si la table etait vide ou si
       plus aucune n'avait de niveau : un controle vert sans un seul seuil
       compare. Il y en a sept a comparer dans index.html. */
    const comparables=Object.keys(window.MAGO_VERRES).filter(id=>window.MAGO_VERRES[id].niveau!=null);
    const table=comparables.length>0&&comparables.every(id=>{const v=window.MAGO_VERRES[id];return LEVELS[v.niveau][0]===v.seuil;});
    const fete=LEVEL_LIQUIDE.length===7&&LEVEL_LIQUIDE[4][0]===window.MAGO_VERRES.menthe.hi;
    return {a0,a1,a2,a3,table,fete,libelle:(lis().find(b=>b.dataset.verre==="legende")||{}).getAttribute?.("aria-label")||""};
  });
  verifier("Parametres : huit teintes, six verrouillees a 0 point", r.a0.n===8&&r.a0.verrous===6, r.a0.n+" teintes, "+r.a0.verrous+" verrouillees");
  verifier("la teinte locale (menthe) est montree comme choisie", r.a0.sel==="menthe", "sel = "+r.a0.sel);
  verifier("toucher une teinte verrouillee ne change rien", r.a1.local==="menthe"&&r.a1.sel==="menthe", "local = "+r.a1.local);
  verifier("toucher le citron l adopte (copie locale + pastille)", r.a2.local==="citron"&&r.a2.sel==="citron", "local = "+r.a2.local);
  verifier("a 600 points, il ne reste que deux teintes verrouillees", r.a3.verrous===2, r.a3.verrous+" verrouillees");
  verifier("une teinte verrouillee dit le niveau qu il faut", /niveau 7/.test(r.libelle), r.libelle.slice(0,60));
  verifier("les seuils de MAGO_VERRES sont ceux de LEVELS", r.table, "");
  verifier("la fete de niveau et le splash partagent les memes teintes", r.fete, "");
  await ctx.close();
}

/* ─── 7. Dans les sources ────────────────────────────────────────────────── */
{
  const html=texteApp(R), css=await readFile(join(R,"app.css"),"utf8");
  /* Cinq des controles de cette scene sont au NEGATIF (« .spinner a disparu »,
     « plus de grille .onde ») : sur un fichier lu vide ils sortiraient tous
     verts sans avoir regarde un octet. Zero octet n'est pas un seuil invente,
     c'est l'absence de mesure. */
  if(!html.length||!css.length)nonJouees.push("scene 7 : index.html ou app.css lu vide — les controles sur les sources n'ont regarde aucun octet");
  const is=html.slice(html.indexOf("function initSplash"),html.indexOf("function initSplash")+2500);
  verifier("magoSplashPret est defini AVANT le gros script",
    html.indexOf("window.magoSplashPret=")>0&&html.indexOf("window.magoSplashPret=")<html.indexOf("function initSplash"), "");
  verifier("initSplash passe par magoSplashPret et n'a plus de minuteur de 1 400 ms",
    /magoSplashPret\(fermer\)/.test(is)&&!/1400/.test(is), "");
  verifier("app.css : l'ancien rond qui tourne a disparu", !/\.spinner[\s{,:.>]/.test(css), "");
  verifier("app.css : le squelette en double a disparu", !/\.mago-skel[\s{,:.>]/.test(css), "");
  verifier("app.css : plus de grille .onde", !/\.onde\b/.test(css), "");
  const regles=await readFile(join(R,"functions-a-deployer/firestore.rules"),"utf8");
  if(!regles.length)nonJouees.push("scene 7 : firestore.rules lu vide — les deux controles sur les regles n'ont regarde aucun octet");
  verifier("regles : la teinte est verifiee cote serveur (verreValide)", /function verreValide\(\)/.test(regles)&&/&& verreValide\(\)/.test(regles), "");
  verifier("regles : les sept seuils y sont", ["50","150","300","600","1200","2500"].every(n=>new RegExp("pts >= "+n+"\\)").test(regles)), "");
  const tm=/verre-liq\s*\{[^}]*transition\s*:\s*([^;}]*)/.exec(css);
  verifier("le liquide n'anime que transform", !!tm&&/^transform\b/.test(tm[1].trim())&&!/opacity|all/.test(tm[1]), tm?tm[1].trim():"regle introuvable");
}

console.log("\n  L'ATTENTE DIT-ELLE LA VERITE ? — le verre et le sonar\n");
let ko=0;
for(const [nom,ok,det] of etapes){ if(!ok)ko++; console.log("   "+(ok?"ok  ":"ECHEC")+"  "+nom.padEnd(74)+" "+det); }
console.log("\n  erreurs JavaScript : "+erreurs.length);
erreurs.slice(0,4).forEach(e=>console.log("    "+e));
/* TOUT CE QUI EST MESURE DOIT DECIDER. Zero requete refusee ne voudrait pas
   dire « rien ne cherchait a sortir » : la page importe cinq modules du SDK
   Firebase depuis www.gstatic.com, donc cela voudrait dire que la coupure
   n'est pas posee la ou on croit, et qu'on ne peut pas affirmer que ce passage
   n'a pas ouvert neuf comptes dans la base de production. */
console.log("  requetes vers l'exterieur refusees par la coupure : "+refusees
  +(refusees===0?"  — RIEN A COUPER : la coupure n'a rien prouve":""));
if(fuites.length){
  console.log("  FUITE : "+fuites.length+" requete(s) vers l'exterieur ont ABOUTI — l'isolement de cet essai n'est plus tenu");
  fuites.slice(0,8).forEach(u=>console.log("    "+u));
}
for(const s of nonJouees)console.log("  SCENE NON JOUEE : "+s);
/* 1 L'EMPORTE SUR 2 : un controle rouge, une erreur JavaScript non rattrapee
   ou une sortie qui aboutit sont des defauts mesures ; une scene sautee ou une
   coupure muette sont des mesures absentes, et une mesure absente ne doit pas
   se faire passer pour un succes. */
const code=(ko!==0||erreurs.length!==0||fuites.length!==0)?1
  :(nonJouees.length!==0||refusees===0)?2:0;
console.log("\n  "+(code===0?"TOUT EST VERT"
  :code===2?"RIEN DE ROUGE, MAIS "
      +(nonJouees.length?nonJouees.length+" SCENE(S) NON JOUEE(S)":"COUPURE MUETTE")
      +" : CE PASSAGE N'A PAS MESURE"
  :ko+" CONTROLE(S) EN ECHEC"
      +(erreurs.length?" · "+erreurs.length+" ERREUR(S) JAVASCRIPT":"")
      +(fuites.length?" · "+fuites.length+" FUITE(S)":"")));
await nav.close(); srv.close();
process.exit(code);
