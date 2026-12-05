/* ══ LA REVENDICATION D'UN MAGASIN PORTE-T-ELLE SES PREUVES ? ═══════════════
   Un paiement ne prouve pas qui tient une boutique. Trois choses, oui : le
   numero d'entreprise (registre public, cle mod 97), le telephone du magasin,
   et une photo du code du jour prise sur place. Ce controle verifie :

     1. la cle mod 97 : 0477.472.701 passe, 0123.456.789 non, « BE » et les
        points sont toleres ;
     2. le code du jour : six chiffres, le meme pour les memes entrees, un
        autre le lendemain — l'administration le recalcule pour le comparer
        a la photo ;
     3. la feuille de demande montre les trois preuves et le code ;
     4. l'envoi REFUSE sans numero valide, puis sans photo, et transmet les
        preuves quand tout y est ;
     5. dans les sources : la regle serveur, l'index du compteur, le controle
        d'index qui l'exige, et le compteur lui-meme.

   CE QUE CET ESSAI FAISAIT A CHAQUE PASSAGE, ET QUI VIENT DE S'ARRETER.
   Mesure du 29/11 au compteur de requetes : servie sans coupure, cette page
   charge le SDK Firebase depuis www.gstatic.com, appelle
   POST identitytoolkit.googleapis.com/v1/accounts:signUp — donc CREE un compte
   anonyme dans la base de PRODUCTION du proprietaire — puis ecrit
   presence/{uid} et ouvre des ecouteurs sur les vraies donnees. signUp et les
   POST Write ont ete comptes : ce n'est pas une hypothese. La route qui vivait
   ici ne nommait que les tuiles, cartocdn et les images d'Open Food Facts :
   elle laissait donc passer exactement ce qui salissait la base.
   Desormais tout ce qui n'est pas notre propre serveur tombe. Rien de ce que
   cet essai mesure n'y perd : les cinq sections appellent des fonctions du
   script CLASSIQUE d'index.html (numeroEntrepriseValide ligne 24498,
   claimThisShop 24839, claimSubmit 25038), les boissons viennent de
   data/drinks.js servi en local, l'envoi passe par une doublure posee dans la
   page, et la section 5 lit des fichiers sur le disque. Le SDK Firebase, lui,
   vit dans un <script type="module"> separe (ligne 1670) : il ne se charge
   plus, et aucune des fonctions eprouvees ici n'en vient. */
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join } from "node:path";
import { RACINE } from "./racine.mjs";
/* LE NAVIGATEUR VIENT DE outils/navigateur.mjs, PAS D'UN CHEMIN EN DUR.
   « /opt/node22/lib/node_modules/playwright » et « /opt/pw-browsers/chromium »
   n'existent que dans ce conteneur de developpement : ecrits en dur, ils font
   echouer l'essai avant sa premiere ligne utile partout ailleurs. Et
   navigateur.mjs ecarte le « headless shell », le binaire allege que
   chromium.launch() prend par defaut depuis Playwright 1.49. */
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
const srv=createServer(async(q,s)=>{
  let u=decodeURIComponent(q.url.split("?")[0]); if(u==="/")u="/index.html";
  try{const b=await readFile(join(R,u));s.writeHead(200,{"content-type":M[extname(u)]||"application/octet-stream"});s.end(b);}
  catch{s.writeHead(404);s.end("");}
});
await new Promise(r=>srv.listen(0,r));
const port=srv.address().port;
/* CODE 2 : « je n'ai pas pu mesurer », et non « tout va bien ». Sans
   navigateur, ces 21 controles ne regardent rien, et un code 0 ferait passer
   leur absence pour un succes. Le code 1 reste reserve a « j'ai mesure et c'est
   faux ». Une etape de workflow echoue sur l'un comme sur l'autre. */
let nav;
try { nav=await ouvrirNavigateur({}); }
catch (e) {
  console.error("ARRET : aucun navigateur utilisable ("+String(e&&e.message).slice(0,90)+") — cet essai n'a RIEN mesure");
  srv.close(); process.exit(2);
}
const ctx=await nav.newContext({viewport:{width:390,height:844},locale:"fr-BE"});
const pg=await ctx.newPage();
const erreurs=[];
pg.on("pageerror",e=>erreurs.push("ERREUR JS : "+String(e.message).slice(0,140)));
/* ══ LA COUPURE : TOUT L'EXTERIEUR, PAS SEULEMENT LES TUILES ════════════════
   L'HOTE ET LE PORT COMPTENT. Le goto juste dessous vise 127.0.0.1 — pas
   localhost, que startsWith ne reconnaitrait pas — et le port est celui que le
   noyau a attribue a srv.listen(0), donc une variable et pas un nombre. Un
   modele recopie sans regarder refuserait notre propre page. Les fichiers de
   l'app (data/drinks.js, data/textes.js, sw.js) viennent de ce meme serveur :
   ils passent par r.continue().
   POURQUOI UNE ROUTE ET PAS UN PROXY MORT. Des qu'un seul gestionnaire de route
   existe, Playwright coupe le cache HTTP de toute la session. Cet essai en
   portait DEJA un avant conversion (les trois motifs d'hier) : son cache etait
   donc deja desactive, et rien ici ne se mesure a travers lui — ni en-tete
   max-age, ni cache.addAll d'un service worker, ni rechargement servi depuis le
   cache. On mesure une cle mod 97, six chiffres, des champs de formulaire, deux
   refus d'envoi puis un envoi, et des fichiers du disque : la route ne peut
   rendre vert aucun de ces 21 controles.
   Les vignettes d'Open Food Facts que l'ancienne route nommait tombent ici
   aussi : ce sont des <img> de l'accueil que l'evenement load attend et qui ne
   disent rien de la revendication. Elle est posee AVANT le premier goto et
   avant toute autre route : Playwright essaie le DERNIER gestionnaire
   enregistre en premier, donc une coupure universelle posee plus bas tuerait en
   silence les doublures du fichier. */
const estLocal=(u)=>u.startsWith(`http://127.0.0.1:${port}/`)||/^(data|blob|chrome-error):/.test(u);
let refusees=0;
const fuites=[];
/* UNE SORTIE QUI ABOUTIT EST UNE FUITE, ET ELLE PESE SUR LE CODE DE SORTIE
   (voir le bilan). Au lot 1, essai-service-worker calculait ce chiffre,
   l'imprimait au bilan et sortait vert quand meme : un compteur qui n'entre
   dans aucune decision ne mesure rien. Ici l'enjeu est direct — une sortie vers
   www.gstatic.com veut dire que le SDK est reparti, donc qu'un compte anonyme a
   pu etre cree dans la base de production. */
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
ctx.on("requestfinished",(q)=>{const u=q.url();if(!estLocal(u))fuites.push(u.slice(0,90));});
await pg.route("**/*",(r)=>{
  if(estLocal(r.request().url()))return r.continue();
  refusees++; return r.abort();
});
await pg.addInitScript(()=>{try{localStorage.setItem("magoOnboard","1");localStorage.setItem("magoob","1");}catch(e){}});
await pg.goto(`http://127.0.0.1:${port}/index.html`);
await pg.waitForFunction(()=>window.DRINKS&&DRINKS.length>100,undefined,{timeout:40000,polling:100});

const etapes=[];
function verifier(nom,cond,detail){etapes.push([nom,!!cond,detail||""]);}

/* ─── 1. Le numero d'entreprise ──────────────────────────────────────────── */
const bce=await pg.evaluate(()=>({
  juste:numeroEntrepriseValide("0477472701"),
  tolere:numeroEntrepriseValide("BE 0477.472.701"),
  faux:numeroEntrepriseValide("0123456789"),
  court:numeroEntrepriseValide("477472701"),
  texte:numeroEntrepriseValide("mon magasin"),
  affiche:numeroEntrepriseAffiche("BE0477472701")
}));
verifier("cle mod 97 : 0477.472.701 est accepte", bce.juste, "");
verifier("« BE », points et espaces sont toleres", bce.tolere, "");
verifier("0123.456.789 (cle fausse) est refuse", !bce.faux, "");
verifier("neuf chiffres ou du texte sont refuses", !bce.court&&!bce.texte, "");
verifier("affichage 0477.472.701", bce.affiche==="0477.472.701", bce.affiche);

/* ─── 2. Le code du jour ─────────────────────────────────────────────────── */
const code=await pg.evaluate(()=>({
  a:codeDuJour("u1","s1","2026-11-01"), b:codeDuJour("u1","s1","2026-11-01"),
  lendemain:codeDuJour("u1","s1","2026-11-02"), autre:codeDuJour("u2","s1","2026-11-01"),
  jour:jourLocal()
}));
verifier("six chiffres, toujours les memes pour les memes entrees", /^\d{6}$/.test(code.a)&&code.a===code.b, code.a);
verifier("un autre code le lendemain, un autre pour un autre compte", code.lendemain!==code.a&&code.autre!==code.a, code.a+" / "+code.lendemain+" / "+code.autre);
verifier("jourLocal au format AAAA-MM-JJ", /^\d{4}-\d{2}-\d{2}$/.test(code.jour), code.jour);

/* ─── 3. La feuille montre les trois preuves ─────────────────────────────── */
const feuille=await pg.evaluate(()=>{
  window._fbUser={uid:"u-test",isAnonymous:false};
  window.fbMyShopClaim=null;
  curStoreDetail={id:"s-test",fbId:"s-test",name:"Night Shop Test",lat:50.88,lng:4.35};
  claimThisShop();
  const q=id=>!!document.getElementById(id);
  return {bce:q("claim-bce"),tel:q("claim-phone"),photo:q("claim-photo"),
    code:(document.getElementById("claim-code")||{}).textContent||"",
    attendu:codeDuJour("u-test","s-test",jourLocal()),
    capture:(document.getElementById("claim-photo")||{}).getAttribute?.("capture")||""};
});
verifier("la feuille a les champs numero d'entreprise, telephone, photo", feuille.bce&&feuille.tel&&feuille.photo, "");
verifier("le code affiche est celui du compte, du magasin et du jour", feuille.code===feuille.attendu, feuille.code+" = "+feuille.attendu);
verifier("la photo s'ouvre sur l'appareil photo (capture=environment)", feuille.capture==="environment", feuille.capture);

/* ─── 4. L'envoi exige les preuves, puis les transmet ────────────────────── */
const envoi=await pg.evaluate(async()=>{
  const appels=[]; window.fbSubmitShopClaim=(s,infos)=>{appels.push(infos);return Promise.resolve(true);};
  const toasts=[]; const _toast=window.toast; window.toast=t=>{toasts.push(String(t));};
  document.getElementById("claim-contact").value="Alice — 0470 00 00 00";
  document.getElementById("claim-bce").value="BE 0123.456.789";          /* cle fausse */
  claimSubmit(); const apresFaux=appels.length;
  document.getElementById("claim-bce").value="BE 0477.472.701";          /* juste, mais pas de photo */
  window._claimPreuve=null; claimSubmit(); const apresSansPhoto=appels.length;
  window._claimPreuve="data:image/jpeg;base64,"+"A".repeat(200);          /* tout y est */
  document.getElementById("claim-phone").value="02 123 45 67";
  claimSubmit(); await new Promise(r=>setTimeout(r,50));
  window.toast=_toast;
  const d=appels[0]||{};
  return {apresFaux,apresSansPhoto,n:appels.length,bce:d.bce,tel:d.telephone,code:d.code,codeJour:d.codeJour,
    preuve:typeof d.preuve==="string"&&d.preuve.startsWith("data:image/"),toasts:toasts.slice(0,2)};
});
verifier("sans numero valide : rien ne part, un toast explique", envoi.apresFaux===0&&/entreprise/.test(envoi.toasts[0]||""), envoi.toasts[0]||"(aucun toast)");
verifier("sans photo : rien ne part, un toast explique", envoi.apresSansPhoto===0&&/photo/.test(envoi.toasts[1]||""), envoi.toasts[1]||"(aucun toast)");
verifier("avec tout : la demande part une fois, avec ses preuves", envoi.n===1&&envoi.bce==="0477472701"&&envoi.tel==="02 123 45 67"&&envoi.preuve, "bce="+envoi.bce+" tel="+envoi.tel);
verifier("le code et sa date partent avec la demande", /^\d{6}$/.test(envoi.code||"")&&/^\d{4}-\d{2}-\d{2}$/.test(envoi.codeJour||""), (envoi.code||"?")+" le "+(envoi.codeJour||"?"));

/* ─── 5. Dans les sources ────────────────────────────────────────────────── */
{
  const regles=await readFile(join(R,"functions-a-deployer/firestore.rules"),"utf8");
  const index=JSON.parse(await readFile(join(R,"functions-a-deployer/firestore.indexes.json"),"utf8"));
  const ctrl=await readFile(join(R,"outils/controle-index.mjs"),"utf8");
  const html=texteApp(R);
  verifier("regles : revendicationValide existe et verifie la cle mod 97 cote serveur", /function revendicationValide\(\)/.test(regles)&&/% 97/.test(regles)&&/&& revendicationValide\(\)/.test(regles), "");
  verifier("regles : aucun champ inconnu n'entre dans une demande (hasOnly)", /revendicationValide[\s\S]{0,400}hasOnly\(/.test(regles), "");
  verifier("index : reports (type, createdAt) pour le compteur", index.indexes.some(i=>i.collectionGroup==="reports"&&i.fields.map(f=>f.fieldPath).join(",")==="type,createdAt"), "");
  verifier("controle-index exige cet index", /reports\|type:ASCENDING\|createdAt:ASCENDING/.test(ctrl), "");
  verifier("le compteur « confirmations humaines / 7 j » existe", /confirmWeek/.test(html)&&/confirmations humaines \/ 7 j/.test(html), "");
  verifier("l'administration montre le code attendu et la fiche officielle", /Code attendu/.test(html)&&/kbopub\.economie\.fgov\.be/.test(html), "");
}

console.log("\n  LA REVENDICATION D'UN MAGASIN PORTE-T-ELLE SES PREUVES ?\n");
let ko=0;
for(const [nom,ok,det] of etapes){ if(!ok)ko++; console.log("   "+(ok?"ok  ":"ECHEC")+"  "+nom.padEnd(70)+" "+det); }
console.log("\n  erreurs JavaScript : "+erreurs.length);
erreurs.slice(0,4).forEach(e=>console.log("    "+e));
/* TOUT CE QUI EST MESURE DOIT DECIDER. Zero requete refusee ne voudrait pas
   dire « rien ne cherchait a sortir » : cela voudrait dire que la coupure n'a
   rien eu a couper, donc qu'elle n'a rien prouve, donc qu'on ne peut pas
   affirmer que ce passage n'a ouvert aucun compte dans la base de production. */
console.log("  requetes vers l'exterieur refusees par la coupure : "+refusees
  +(refusees===0?"  — RIEN A COUPER : la coupure n'a rien prouve":""));
if(fuites.length){
  console.log("  FUITE : "+fuites.length+" requete(s) vers l'exterieur ont ABOUTI — l'isolement de cet essai n'est plus tenu");
  fuites.slice(0,8).forEach(u=>console.log("    "+u));
}
/* 1 L'EMPORTE SUR 2 : un controle rouge, une erreur JavaScript non rattrapee ou
   une sortie qui aboutit sont des defauts MESURES ; une coupure muette est une
   mesure ABSENTE, et une mesure absente ne doit pas se faire passer pour un
   succes. */
/* « codeSortie » et non « code » : la section 2 tient deja un « code », celui
   du jour. */
const codeSortie=(ko!==0||erreurs.length!==0||fuites.length!==0)?1:(refusees===0)?2:0;
console.log("\n  "+(codeSortie===0?"TOUT EST VERT"
  :codeSortie===2?"RIEN DE ROUGE, MAIS COUPURE MUETTE : CE PASSAGE N'A PAS MESURE"
  :ko+" CONTROLE(S) EN ECHEC"
    +(erreurs.length?" · "+erreurs.length+" ERREUR(S) JAVASCRIPT":"")
    +(fuites.length?" · "+fuites.length+" FUITE(S) VERS L'EXTERIEUR":"")));
await nav.close(); srv.close();
process.exit(codeSortie);
