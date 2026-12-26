/* © 2026 Magofeed — Tous droits réservés / All rights reserved.
   Titulaire des droits (mention légale) : Ilias Benabdellah.
   Marqueur de propriété intellectuelle — ne pas retirer. */

/* ══ ACCUEIL « VITRINE » (direction A, validée par Ilias le 17/12/2026) ══════
   POURQUOI. L'accueil ressemblait à un tableau de bord : le bloc « Autour de
   toi » occupait le premier écran avec dix vignettes de magasins, et rien ne
   donnait envie de flâner quand on ne cherche rien de précis. La Vitrine met
   les BOISSONS en vedette, sans rien retirer :
   - le Radar tient sur UNE ligne ; la carte complète d'avant (boissons vues,
     horaires, magasins, itinéraire) s'ouvre telle quelle dans une feuille ;
   - « Découverte du jour » remplace « Boisson du moment » (même règle de choix :
     les mieux notées) en une carte de 200 px au plus ; le dévoilement mystère
     est FACULTATIF (réglage sur la carte elle-même, éteint par défaut) ;
   - « Explorer par saveur » : de vrais comptes, lus dans le nom des fiches ;
   - trois gestes sur chaque boisson proposée — Déjà goûtée, Je veux la trouver
     (la vraie veille, toggleWatch), Pas pour moi — qui nourrissent « Pour toi » ;
   - l'ordre de trois blocs (Pour toi, saveurs, À découvrir) suit ce que la
     personne touche vraiment, calculé AU DÉMARRAGE seulement : jamais un bloc
     qui saute sous le doigt.
   RIEN DE FICTIF : un bloc sans vraies données ne s'affiche pas.
   INTERRUPTEUR : localStorage magoVitrine = "0" rend l'accueil d'avant. */

window.MAGO_VITRINE=(function(){try{return localStorage.getItem("magoVitrine")!=="0";}catch(e){return true;}})();

function vtLire(k){try{return localStorage.getItem(k);}catch(e){return null;}}
/* ── les trois gestes ── */
function vtGoutees(){return lireJSON("magoGoutees",{});}
function vtPas(){return lireJSON("magoPasPourMoi",{});}
function vtGouts(){return lireJSON("magoGouts",[]);}
function vtDrink(id){var L=window.DRINKS||[];for(var i=0;i<L.length;i++)if(Number(L[i].id)===Number(id))return L[i];return null;}
function vtRedessiner(){try{renderPourToi();}catch(e){}try{renderVitrine();}catch(e){}}
function vtGeste(quoi,id){
  var d=vtDrink(id);if(!d)return;
  if(quoi==="goutee"){var g=vtGoutees();g[d.id]=Date.now();ecrire("magoGoutees",g);
    var p=vtPas();if(p[d.id]){delete p[d.id];ecrire("magoPasPourMoi",p);}
    toast(tr("Noté : déjà goûtée. Tu peux la noter depuis sa fiche."));}
  else if(quoi==="pas"){var q=vtPas();q[d.id]=Date.now();ecrire("magoPasPourMoi",q);
    vtToastAnnuler(tr("Noté : on ne te la proposera plus."),function(){vtRemettre(d.id);});}
  else if(quoi==="remettre"){vtRemettre(d.id);}
  else if(quoi==="trouver"){try{if(!isWatched(d.id))toggleWatch(d);else toast(tr("Tu la cherches déjà : on te prévient dès qu'elle est vue près de toi."));}catch(e){}}
  else if(quoi==="fiche"){pick(d);}
  try{playSound("pop");}catch(e){}
  vtFermerFeuille();vtRedessiner();
}
function vtActions(id,jour){
  var d=vtDrink(id);if(!d)return;
  var veille=false;try{veille=isWatched(d.id);}catch(e){}
  var b=function(q,txt,sub){return '<button class="vt-act" data-vt-geste="'+q+'" data-id="'+attr(String(d.id))+'"><b>'+sanitize(txt)+'</b>'+(sub?'<small>'+sanitize(sub)+'</small>':'')+'</button>';};
  vtFeuille('<div class="vt-act-tete"><span class="vt-act-art" data-zoom-did="'+attr(String(d.id))+'" style="background:'+(d.light||"var(--bg3)")+'">'+vtArt(d)+'</span><b>'+sanitize(desechapper(d.name))+'</b></div>'+
    b("goutee",tr("Déjà goûtée"),tr("Elle ne te sera plus proposée. Note-la pour dire si tu as aimé"))+
    b("trouver",veille?tr("Tu la cherches déjà"):tr("Je veux la trouver"),tr("On te prévient dès qu'elle est vue près de toi"))+
    b("pas",tr("Pas pour moi"),tr("Masquée de tes suggestions. Sa marque et ses saveurs compteront moins"))+
    b("fiche",tr("Voir la fiche"),"")+
    /* Le réglage du mystère vit ici, sur la découverte elle-même : visible
       pour qui le cherche, sans encombrer la carte. */
    (jour?'<button class="vt-act" data-vt-surprise="1"><b>'+sanitize(vtLire("magoSurprise")==="1"?tr("Surprise chaque jour : oui"):tr("Surprise chaque jour : non"))+'</b><small>'+sanitize(tr("La découverte arrive cachée, tu la dévoiles d'un toucher"))+'</small></button>':""));
}
/* « Pas pour moi » se défait : tout de suite (bouton Annuler, 6 s), ou plus
   tard depuis « Boissons masquées » sous « Pour toi ». */
function vtRemettre(id){var q=vtPas();if(q[id]){delete q[id];ecrire("magoPasPourMoi",q);}toast(tr("Elle revient dans tes suggestions"));vtFermerFeuille();vtRedessiner();}
function vtToastAnnuler(msg,annuler){
  document.querySelectorAll(".vt-toast").forEach(function(e){e.remove();});
  var t=document.createElement("div");t.className="vt-toast";t.setAttribute("role","status");
  var s=document.createElement("span");s.textContent=msg;var b=document.createElement("button");b.textContent=tr("Annuler");
  b.onclick=function(){t.remove();annuler();};t.appendChild(s);t.appendChild(b);document.body.appendChild(t);
  setTimeout(function(){t.remove();},6000);
}
function vtMasquees(){
  var q=vtPas(),ids=Object.keys(q).sort(function(a,b){return q[b]-q[a];});
  if(!ids.length){vtFermerFeuille();return;}
  vtFeuille('<b style="display:block;font-size:18px;color:var(--s1);margin-bottom:6px">'+sanitize(tr("Boissons masquées"))+'</b>'+ids.map(function(id){var d=vtDrink(id);if(!d)return"";
    return '<div class="vt-act" style="display:flex;align-items:center;gap:12px"><span class="vt-act-art" data-zoom-did="'+attr(String(d.id))+'" style="background:'+(d.light||"var(--bg3)")+'">'+vtArt(d)+'</span><b style="flex:1;font-size:14.5px">'+sanitize(desechapper(d.name))+'</b><button class="vt-btn-blanc" style="background:var(--bg3);color:var(--s1)" data-vt-geste="remettre" data-id="'+attr(String(d.id))+'">'+sanitize(tr("Remettre"))+'</button></div>';}).join(""));
}
/* ══ MES GOÛTS : la feuille, l'enregistrement, le compte (26/12/2026) ══
   Rien ne change avant « Enregistrer mes goûts » ; fermer la feuille abandonne.
   L'état écrit en bas est VRAI : « dans ton compte » n'apparaît qu'une fois
   l'écriture confirmée par le serveur. */
function vtGoutsInfo(){return lireJSON("magoGoutsInfo",{});}
function vtGoutsEcrire(l,at,uid,sync){ecrire("magoGouts",l);ecrire("magoGoutsInfo",{at:at,uid:uid||null,sync:!!sync});}
function vtGoutsEnregistrer(liste){
  var l=goutsPropres(liste),info=vtGoutsInfo(),uid=window.fbCompteReel?window.fbCompteReel():null;
  _goutsBrouillon=null;
  vtGoutsEcrire(l,Date.now(),uid||info.uid,false);
  try{playSound("pop");}catch(e){}
  vtFermerFeuille();vtRedessiner();
  toast(l.length?tr("Goûts enregistrés"):tr("Tes saveurs sont remises à zéro"));
  vtGoutsSynchro();
}
var _goutsVus=null,_goutsEnCours=null;
function vtGoutsSynchro(){
  var uid=window.fbCompteReel?window.fbCompteReel():null;
  if(!uid||!window.fbChargerGouts)return Promise.resolve(false);
  if(_goutsEnCours)return _goutsEnCours.then(vtGoutsSynchro,vtGoutsSynchro);
  if(_goutsVus===uid&&vtGoutsInfo().sync&&vtGoutsInfo().uid===uid)return Promise.resolve(true);
  _goutsEnCours=(async function(){
    try{
      var distant=await window.fbChargerGouts(uid),info=vtGoutsInfo(),avant=goutsPropres(vtGouts());
      var f=goutsFusion(avant,info,distant,uid);
      /* Quelqu'un a enregistré pendant l'attente : son choix est plus récent. */
      if((vtGoutsInfo().at||0)!==(info.at||0)||window.fbCompteReel()!==uid)return false;
      /* À l'écran d'abord ; « dans ton compte » seulement après l'envoi. */
      vtGoutsEcrire(f.saveurs,f.at,uid,!f.pousser);
      if(!goutsMemes(avant,f.saveurs))vtRedessiner();
      if(f.pousser){
        await window.fbEnregistrerGouts(uid,f.saveurs,f.at);
        if(vtGoutsInfo().at!==f.at)return false;
        vtGoutsEcrire(f.saveurs,f.at,uid,true);
      }
      _goutsVus=uid;
      return true;
    }catch(e){console.warn("goûts, synchro :",e);return false;}
  })();
  return _goutsEnCours.then(function(r){_goutsEnCours=null;return r;});
}
/* ── MES FAVORIS suivent le même chemin (26/12/2026) : ils n'étaient gardés que
   sur le téléphone. Un cœur touché part au compte une seconde plus tard. ── */
function persoFavInfo(){return lireJSON("magoFavsInfo",{});}
function persoFavPropre(l){var vu={};return(Array.isArray(l)?l:[]).filter(function(i){return(typeof i==="number"||typeof i==="string")&&i!==""&&!vu[i]&&(vu[i]=1);}).map(function(i){return isFinite(i)?Number(i):i;});}
var _favTimer=null,_favEnCours=null,_favVu=null;
function persoFavorisChanges(){
  var uid=window.fbCompteReel?window.fbCompteReel():null;
  ecrire("magoFavsInfo",{at:Date.now(),uid:uid||persoFavInfo().uid||null,sync:false});
  clearTimeout(_favTimer);_favTimer=setTimeout(persoFavorisSynchro,1000);
}
function persoFavorisSynchro(){
  var uid=window.fbCompteReel?window.fbCompteReel():null;
  if(!uid||!window.fbChargerFavoris)return Promise.resolve(false);
  if(_favEnCours)return _favEnCours.then(persoFavorisSynchro,persoFavorisSynchro);
  if(_favVu===uid&&persoFavInfo().sync&&persoFavInfo().uid===uid)return Promise.resolve(true);
  _favEnCours=(async function(){
    try{
      var x=await window.fbChargerFavoris(uid),info=persoFavInfo(),avant=persoFavPropre(favorites);
      var f=goutsFusion(avant,info,x?{saveurs:x.ids,at:x.at}:null,uid,persoFavPropre);
      if((persoFavInfo().at||0)!==(info.at||0)||window.fbCompteReel()!==uid)return false;
      /* On remplit le MÊME tableau : toute l'app garde sa référence dessus. */
      favorites.length=0;f.saveurs.forEach(function(i){favorites.push(i);});
      ecrire("magofavs",favorites);ecrire("magoFavsInfo",{at:f.at,uid:uid,sync:!f.pousser});
      if(!goutsMemes(avant,f.saveurs)){try{renderFavs();}catch(e){}vtRedessiner();}
      if(f.pousser){
        await window.fbEnregistrerFavoris(uid,f.saveurs,f.at);
        if(persoFavInfo().at!==f.at)return false;
        ecrire("magoFavsInfo",{at:f.at,uid:uid,sync:true});
      }
      _favVu=uid;
      return true;
    }catch(e){console.warn("favoris, synchro :",e);return false;}
  })();
  return _favEnCours.then(function(r){_favEnCours=null;return r;});
}
window.persoFavorisChanges=persoFavorisChanges;window.persoFavorisSynchro=persoFavorisSynchro;
window.addEventListener("fbAuthChanged",function(){vtGoutsSynchro();persoFavorisSynchro();});
window.addEventListener("online",function(){vtGoutsSynchro();persoFavorisSynchro();});
if(window._fbUser){vtGoutsSynchro();persoFavorisSynchro();}
function vtOuvrirGouts(){
  var garde=goutsPropres(vtGouts()),choix=(_goutsBrouillon||garde).slice(),info=vtGoutsInfo();
  var uid=window.fbCompteReel?window.fbCompteReel():null;
  var toutes=GOUTS_ACCUEIL.concat(Object.keys(POUR_TOI_NOM).filter(function(k){return GOUTS_ACCUEIL.indexOf(k)<0;}));
  var autres=pourToiSources(pourToiContexte()).filter(function(x){return x!=="saveurs";});
  var ou=!uid?tr("Gardées sur ce téléphone. Connecte-toi pour les retrouver ailleurs."):
    (info.sync&&info.uid===uid?tr("Gardées sur ce téléphone et dans ton compte."):tr("Gardées sur ce téléphone. Elles rejoindront ton compte dès que possible."));
  var sh=vtFeuille('<div class="gouts-tete"><b>'+sanitize(tr("Mes goûts"))+'</b><button type="button" class="gouts-x" data-gouts="fermer" aria-label="'+attr(tr("Fermer"))+'">✕</button></div>'+
    '<div class="gouts-note">'+sanitize(tr("Choisis autant de saveurs que tu veux, puis enregistre."))+'</div>'+
    '<div class="vt-gouts gouts-toutes">'+toutes.map(function(k){return goutPuceHTML(k,choix.indexOf(k)>=0);}).join("")+'</div>'+
    (autres.length?'<div class="gouts-note" style="margin-top:14px">'+sanitize(trh("Tes suggestions tiennent aussi compte de : {l}",{l:pourToiSourcesTexte(autres)}))+'</div>':'')+
    '<div class="gouts-note" style="margin-top:'+(autres.length?"6":"14")+'px">'+sanitize(ou)+'</div>'+
    '<div class="gouts-bas"><div class="gouts-ligne"><span role="status" data-gouts-n="1"></span><button type="button" data-gouts="zero">'+sanitize(tr("Réinitialiser"))+'</button></div>'+
    '<button type="button" class="vt-carte-btn" data-gouts="ok">'+sanitize(tr("Enregistrer mes goûts"))+'</button></div>',"gouts-feuille");
  sh.setAttribute("aria-label",tr("Mes goûts"));
  var maj=function(){
    var n=choix.length;
    sh.querySelector("[data-gouts-n]").textContent=!n?tr("Aucune saveur choisie"):(n===1?tr("1 saveur choisie"):trh("{n} saveurs choisies",{n:n}));
    sh.querySelector('[data-gouts="zero"]').disabled=!n;
    sh.querySelector('[data-gouts="ok"]').disabled=goutsMemes(choix,garde);
  };
  sh.addEventListener("click",function(ev){
    var b=ev.target.closest("[data-gout]"),a=ev.target.closest("[data-gouts]");
    if(b){goutBasculer(b,choix);maj();return;}
    if(!a)return;
    var q=a.getAttribute("data-gouts");
    if(q==="fermer")vtFermerFeuille();
    else if(q==="ok")vtGoutsEnregistrer(choix);
    else if(q==="zero"){choix=[];sh.querySelectorAll("[data-gout]").forEach(function(e){e.classList.remove("on");e.setAttribute("aria-pressed","false");});maj();}
  });
  maj();
}
window.vtOuvrirGouts=vtOuvrirGouts;window.vtGoutsSynchro=vtGoutsSynchro;window.vtGoutsEnregistrer=vtGoutsEnregistrer;
/* ── feuille du bas (actions et Radar) ── */
function vtFeuille(html,cls){
  vtFermerFeuille();
  var bg=document.createElement("div");bg.className="vt-voile";bg.onclick=vtFermerFeuille;
  var sh=document.createElement("div");sh.className="vt-feuille "+(cls||"");sh.setAttribute("role","dialog");
  if(typeof html==="string")sh.innerHTML='<div class="vt-poignee"></div>'+html;else{sh.innerHTML='<div class="vt-poignee"></div>';sh.appendChild(html);}
  document.body.appendChild(bg);document.body.appendChild(sh);
  sh.addEventListener("click",function(ev){var t=ev.target.closest("[data-vt-geste]");if(t){ev.preventDefault();vtGeste(t.getAttribute("data-vt-geste"),t.getAttribute("data-id"));}});
  return sh;
}
function vtFermerFeuille(){document.querySelectorAll(".vt-voile,.vt-feuille").forEach(function(e){e.remove();});}

/* ── LA MEME BOISSON, LA MEME IMAGE PARTOUT (24/12/2026) ──
   La Vitrine montrait un DESSIN de marque (Fanta, Ramune, Arizona…) la ou la
   recherche et la chasse montraient la photo du meme produit. La vraie photo
   passe maintenant devant, partout ; le dessin ne sert plus que de remplacant,
   quand il n'y a pas de photo. Seules les tuiles de saveur restent dessinees :
   elles representent un gout, pas un produit. */
function vtArt(d,dessin){
  if(!dessin){try{queueImageFetch(d);}catch(e){}if(getCachedDrinkImage(d))return drinkIconHTML(d);}
  var s=null;try{s=window.artPourBoisson?artPourBoisson(d):null;}catch(e){s=null;}return s||drinkIconHTML(d);
}
function vtLum(c){c=String(c||"#888").replace("#","");if(c.length===3)c=c.replace(/(.)/g,"$1$1");var r=parseInt(c.substr(0,2),16),g=parseInt(c.substr(2,2),16),b=parseInt(c.substr(4,2),16);return isNaN(r)?0.5:(0.299*r+0.587*g+0.114*b)/255;}
function vtMix(a,b,t){function h(c){c=String(c||"#888").replace("#","");if(c.length===3)c=c.replace(/(.)/g,"$1$1");return[parseInt(c.substr(0,2),16)||0,parseInt(c.substr(2,2),16)||0,parseInt(c.substr(4,2),16)||0];}var x=h(a),y=h(b);return"#"+[0,1,2].map(function(i){return("0"+Math.round(x[i]*(1-t)+y[i]*t).toString(16)).slice(-2);}).join("");}
/* La couleur « vitrine » : franche en clair, profonde en sombre ; une couleur
   trop pâle (eau, lait) est réchauffée vers l'or pour ne pas faire un bloc blanc. */
function vtCouleur(d){var c=d.color||"#c69a57";if(vtLum(c)>0.82)c=vtMix(c,"#c69a57",0.4);/* en sombre, mesuré le 17/12 : à 62 % de couleur les cartes paraissaient
   délavées. À 88 % elles restent franches sans éblouir sur fond noir. */
  return document.body.classList.contains("dark")?vtMix("#151210",c,0.88):c;}
function vtTexte(c){return vtLum(c)>0.6?"#1a1714":"#ffffff";}

/* ══ DÉCOUVERTE DU JOUR ════════════════════════════════════════════════ */
function vtJourCle(){var t=new Date();return t.getFullYear()+"-"+(t.getMonth()+1)+"-"+t.getDate();}
/* Même règle que l'ancienne « Boisson du moment » (renderDeals) : d'abord les
   boissons réellement bien notées par la communauté, sinon l'amorçage interne.
   On écarte ce que la personne connaît déjà et les énergisantes (D6). */
function vtDecouverteDuJour(){
  var L=window.DRINKS||[];if(!L.length)return null;
  var connu={};(favorites||[]).forEach(function(i){connu[i]=1;});Object.keys(userRatings||{}).forEach(function(i){connu[i]=1;});
  Object.keys(vtGoutees()).forEach(function(i){connu[i]=1;});Object.keys(vtPas()).forEach(function(i){connu[i]=1;});
  var ok=function(d){return !d.imp&&d.cat!=="Energy"&&!connu[d.id];};
  var pool=L.filter(function(d){return ok(d)&&realAgg(d)&&(d.stars||0)>=4;});
  if(pool.length<3)pool=L.filter(function(d){return ok(d)&&(d.stars||0)>=4.3;});
  if(!pool.length)pool=L.filter(ok);
  if(!pool.length)return null;
  return pool[Math.floor(Date.now()/86400000)%pool.length];
}
function vtJourHTML(d){
  var c=vtCouleur(d),t=vtTexte(c),sv=[];try{sv=pourToiSaveurs(d.id).slice(0,2);}catch(e){}
  return '<div class="vt-jour vt-entree" style="background:'+c+';color:'+t+'">'+
    '<span class="vt-jour-halo" style="background:'+(t==="#ffffff"?"rgba(255,255,255,.14)":"rgba(255,255,255,.5)")+'"></span>'+
    '<span class="vt-jour-art" aria-hidden="true" data-zoom-did="'+attr(String(d.id))+'">'+vtArt(d)+'</span>'+
    '<div class="vt-jour-txt">'+
      '<span class="vt-jour-k">'+sanitize(tr("Découverte du jour"))+'</span>'+
      /* Le nom se coupe a deux lignes (overflow:hidden), ce qui rognerait sa
         propre zone de toucher : elle vit sur une enveloppe (T-024). */
      '<div class="vt-jour-zone" role="button" tabindex="0" data-vt-fiche="'+attr(String(d.id))+'"><b class="vt-jour-nom">'+sanitize(desechapper(d.name))+'</b></div>'+
      '<span class="vt-jour-sub">'+sanitize(desechapper(d.brand||""))+(sv.length?' · '+sanitize(sv.map(function(s){return tr(POUR_TOI_NOM[s]||s);}).join(", ")):'')+'</span>'+
      '<span class="vt-jour-btns">'+
        '<button class="vt-btn-blanc" data-vt-fiche="'+attr(String(d.id))+'">'+sanitize(tr("Où la trouver"))+'</button>'+
        '<button class="vt-rond" aria-label="'+attr(tr("Plus d'options"))+'" data-vt-menu="'+attr(String(d.id))+'" data-vt-jour="1">•••</button>'+
      '</span>'+
    '</div>'+
  '</div>';
}
function renderVitrine(){
  var host=document.getElementById("vitrine-jour");
  if(!host)return;
  if(!window.MAGO_VITRINE||(typeof curCat!=="undefined"&&curCat&&curCat!=="Tous")){host.innerHTML="";host.style.display="none";vtSaveurs();return;}
  host.style.display="";
  var d=vtDecouverteDuJour();
  if(!d){host.innerHTML="";host.style.display="none";}
  else if(vtLire("magoSurprise")==="1"&&vtLire("magoRevele")!==vtJourCle()){
    host.innerHTML='<button class="vt-mystere vt-entree" data-vt-devoiler="1"><span class="vt-mystere-sil" aria-hidden="true">?</span><span><b>'+sanitize(tr("Ta découverte du jour"))+'</b><small>'+sanitize(tr("Touche pour la dévoiler"))+'</small></span></button>';
  }else host.innerHTML=vtJourHTML(d);
  vtSaveurs();
}

/* ══ EXPLORER PAR SAVEUR ═══════════════════════════════════════════════
   Le compte est celui des fiches dont le NOM porte la saveur (data/saveurs.js).
   La couleur de la tuile est un choix de dessin par saveur, pas une donnée. */
var VT_TEINTE={orange:"#f39c12",citron:"#e5c100",pomme:"#5cb85c",the:"#2e8b57",mangue:"#f0a020",peche:"#f08a6c",myrtille:"#5b4bb7",cola:"#7b2d26",fraise:"#e74c3c",ananas:"#e8b923",framboise:"#c0396b",passion:"#e07b39",coco:"#b9a58a",cerise:"#a5132e",raisin:"#7d3c98",litchi:"#e8a0b4",melon:"#8fcf6b",pasteque:"#e85d75",gingembre:"#c8963e",menthe:"#3fb68b",cafe:"#6f4e37",vanille:"#e6c88a",miel:"#d9a21b",banane:"#f1d14b",goyave:"#ef7f8e",tropical:"#ff8c42",noix:"#a0785a",sureau:"#c9c3a0",tomate:"#d9412b",concombre:"#76b852"};
var _vtSavCache=null;
function vtComptesSaveurs(){
  var L=window.DRINKS||[];if(_vtSavCache&&_vtSavCache.n===L.length)return _vtSavCache.v;
  var n={},rep={};
  L.forEach(function(d){if(d.imp)return;var s=pourToiSaveurs(d.id);s.forEach(function(k){n[k]=(n[k]||0)+1;
    /* l'illustration : de préférence une fiche qui n'a QUE cette saveur et un gabarit de marque */
    if(s.length===1&&(!rep[k]||(!rep[k].art&&window.ART&&ART[String(d.brand||"").toLowerCase()])))rep[k]={d:d,art:!!(window.ART&&ART[String(d.brand||"").toLowerCase()])};});});
  var v=Object.keys(n).filter(function(k){return n[k]>=10&&rep[k];}).sort(function(a,b){return n[b]-n[a];}).slice(0,10).map(function(k){return{k:k,n:n[k],d:rep[k].d};});
  _vtSavCache={n:L.length,v:v};return v;
}
function vtSaveurs(){
  var host=document.getElementById("vitrine-saveurs");if(!host)return;
  var filtre=(typeof curCat!=="undefined"&&curCat&&curCat!=="Tous");
  var L=(window.MAGO_VITRINE&&!filtre&&typeof SAVEURS!=="undefined")?vtComptesSaveurs():[];
  if(L.length<4){host.innerHTML="";host.style.display="none";return;}
  host.style.display="";
  if(host.getAttribute("data-sig")===String(L.length)+document.body.classList.contains("dark"))return;
  host.setAttribute("data-sig",String(L.length)+document.body.classList.contains("dark"));
  var dark=document.body.classList.contains("dark");
  host.innerHTML='<div class="sec-hd"><div class="t-section">'+sanitize(tr("Explorer par saveur"))+'</div></div>'+
    '<div class="vt-saveurs" role="list">'+L.map(function(x){
      var nomFr=POUR_TOI_NOM[x.k]||x.k,lib=tr(nomFr);lib=lib.charAt(0).toUpperCase()+lib.slice(1);
      var c=VT_TEINTE[x.k]||"#c69a57";if(dark)c=vtMix("#151210",c,0.88);var t=vtTexte(c);
      return '<button role="listitem" class="vt-saveur" data-vt-saveur="'+attr(nomFr)+'" style="background:'+c+';color:'+t+'" aria-label="'+attr(lib+", "+trh("{n} boissons",{n:x.n}))+'">'+
        '<b>'+sanitize(lib)+'</b><small>'+sanitize(trh("{n} boissons",{n:x.n}))+'</small><span class="vt-saveur-art" aria-hidden="true">'+vtArt(x.d,true)+'</span></button>';
    }).join("")+'</div>';
}
function vtChercherSaveur(mot){
  try{show("search");}catch(e){}
  setTimeout(function(){var q=document.getElementById("q");if(!q)return;q.value=mot;try{renderList();}catch(e){}},280);
}

/* ══ LE RADAR EN UNE LIGNE ═════════════════════════════════════════════
   renderNearby() construit toujours SA carte, entière et vivante. On ne la
   jette pas : on la range dans la feuille, et l'accueil n'affiche qu'une
   ligne. Toute action d'avant (horaires, magasins, itinéraire, rail des
   boissons vues) reste à un toucher. */
var _vtCarteRadar=null;
function vitrinePoserRadar(host,card,etat,info){
  if(!window.MAGO_VITRINE)return false;
  _vtCarteRadar=card;
  var ligne=document.createElement("div");
  ligne.className="vt-radar vt-entree";ligne.setAttribute("role","button");ligne.setAttribute("tabindex","0");
  var titre,sous,droite="";
  if(etat==="sans-position"){
    titre=tr("Les magasins autour de toi");sous=tr("Active ta position pour les voir");
    droite='<span class="vt-radar-btn">'+sanitize(tr("Activer"))+'</span>';
    ligne.onclick=function(){try{if(info&&info.activer)info.activer();}catch(e){}};
    ligne.setAttribute("aria-label",tr("Activer ma position"));
  }else if(etat==="zone-vide"){
    titre=(info&&info.titre)||tr("On explore ta zone…");sous=(info&&info.sous)||tr("Les magasins arrivent dans un instant");
    /* L'onde dit qu'on cherche VRAIMENT (cette ligne n'est plus posée que
       pendant une recherche, voir renderNearby). */
    try{droite=magoLoader(true);}catch(e){}
    ligne.onclick=function(){try{playSound("pop");openExploreMap();}catch(e){}};
    ligne.setAttribute("aria-label",tr("Explorer la carte"));
  }else{
    var n=info.n,ouv=info.ouverts;
    /* Le perimetre est ECRIT : la carte, elle, compte ce qui est a l'ecran, et
       les deux nombres semblaient se contredire (24/12/2026). */
    titre=n>1?trh("{n} magasins à moins de 5 km",{n:n}):tr("1 magasin à moins de 5 km");
    sous=(ouv!=null?trh("{o} ouverts",{o:ouv})+" · ":"")+trh("le plus proche à {d}",{d:info.proche});
    droite=(info.pres||[]).slice(0,3).map(function(e,i){return '<span class="vt-radar-can" data-zoom-did="'+attr(String(e.d.id))+'" style="background:'+(e.d.light||"var(--bg3)")+';margin-left:'+(i?"-10px":"0")+'">'+vtArt(e.d)+'</span>';}).join("");
    ligne.onclick=function(){try{playSound("pop");}catch(e){}vtOuvrirRadar();};
    ligne.setAttribute("aria-label",titre+". "+sous);
  }
  ligne.onkeydown=function(ev){if(ev.key==="Enter"||ev.key===" "){ev.preventDefault();ligne.onclick();}};
  ligne.innerHTML='<span class="'+(etat==="sans-position"?"vt-radar-pin":"mago-live-dot vt-radar-dot")+'"'+(etat==="zone-vide"?' style="background:#f59e0b"':'')+'></span>'+
    '<span class="vt-radar-txt"><b>'+sanitize(titre)+'</b><small>'+sanitize(sous)+'</small></span>'+
    '<span class="vt-radar-droite">'+droite+'</span>'+(etat==="sans-position"?'':'<span class="vt-chev" aria-hidden="true">›</span>');
  host.innerHTML="";host.appendChild(ligne);
  /* la feuille est ouverte : on y remplace la carte par la neuve */
  var f=document.querySelector(".vt-feuille-radar .vt-radar-corps");if(f){f.innerHTML="";f.appendChild(card);}
  return true;
}
function vtOuvrirRadar(){
  if(!_vtCarteRadar)return;
  var w=document.createElement("div");
  w.innerHTML='<div class="vt-radar-corps"></div>'+
    '<div style="font-size:12px;font-weight:600;color:var(--s2);line-height:1.4;margin:12px 2px 0">'+sanitize(tr("Ici, on compte à 5 km autour de toi. La carte compte ce que tu vois à l'écran : son nombre change quand tu zoomes ou te déplaces."))+'</div>'+
    '<button class="vt-carte-btn">'+sanitize(tr("Ouvrir la carte"))+'</button>';
  w.firstChild.appendChild(_vtCarteRadar);
  w.lastChild.onclick=function(){vtFermerFeuille();try{openExploreMap();}catch(e){}};
  vtFeuille(w,"vt-feuille-radar");
}

/* ══ L'ORDRE QUI SUIT LES HABITUDES ═══════════════════════════════════
   Chaque toucher dans un des trois blocs ajoute 1 point, qui perd 10 % par
   jour. Au démarrage, et seulement au démarrage, les trois blocs sont rangés
   par score. Sans historique, l'ordre de départ est gardé. */
var VT_BLOCS=["pour-toi-card","vitrine-saveurs","vt-trends-wrap"];
function vtHabitudes(){var h=lireJSON("magoHabitudes",{}),j=Math.floor(Date.now()/86400000);if(h._j!==j){Object.keys(h).forEach(function(k){if(k!=="_j")h[k]=h[k]*Math.pow(0.9,Math.max(1,j-(h._j||j)));});h._j=j;}return h;}
function vtNoter(bloc){var h=vtHabitudes();h[bloc]=(h[bloc]||0)+1;ecrire("magoHabitudes",h);}
function vtOrdonner(){
  if(!window.MAGO_VITRINE)return;
  var h=vtHabitudes(),els=VT_BLOCS.map(function(id){return document.getElementById(id);});
  if(els.some(function(e){return !e;}))return;
  var parent=els[0].parentNode;if(els.some(function(e){return e.parentNode!==parent;}))return;
  var ordre=VT_BLOCS.map(function(id,i){return{id:id,i:i,s:h[id]||0};}).sort(function(a,b){return(b.s-a.s)||(a.i-b.i);});
  if(ordre.every(function(o,i){return o.i===i;}))return;
  /* 2 = DOCUMENT_POSITION_PRECEDING : e est avant m */
  var ancre=els[0];var min=els.reduce(function(m,e){return(m.compareDocumentPosition(e)&2)?e:m;},ancre);
  var repere=document.createComment("vt");parent.insertBefore(repere,min);
  ordre.forEach(function(o){parent.insertBefore(document.getElementById(o.id),repere);});
  repere.remove();
}

/* ── un seul écouteur pour tout ce qui est « vitrine » ── */
document.addEventListener("click",function(ev){
  var t=ev.target;if(!t||!t.closest)return;
  VT_BLOCS.forEach(function(id){if(t.closest("#"+id))vtNoter(id);});
  var a;
  if((a=t.closest("[data-vt-menu]"))){ev.stopPropagation();vtActions(a.getAttribute("data-vt-menu"),a.hasAttribute("data-vt-jour"));return;}
  if((a=t.closest("[data-vt-masquees]"))){ev.stopPropagation();vtMasquees();return;}
  if((a=t.closest("[data-vt-fiche]"))){var d=vtDrink(a.getAttribute("data-vt-fiche"));if(d){try{playSound("pop");}catch(e){}pick(d);}return;}
  if((a=t.closest("[data-vt-saveur]"))){try{playSound("pop");}catch(e){}vtChercherSaveur(a.getAttribute("data-vt-saveur"));return;}
  if((a=t.closest("[data-vt-surprise]"))){ev.stopPropagation();var on=vtLire("magoSurprise")==="1";ecrire("magoSurprise",on?"0":"1");if(!on)ecrire("magoRevele",vtJourCle());toast(on?tr("Surprise désactivée"):tr("Demain, ta découverte arrivera en mystère"));vtFermerFeuille();renderVitrine();return;}
  if((a=t.closest("[data-vt-devoiler]"))){ecrire("magoRevele",vtJourCle());try{playSound("pop");}catch(e){}var host=document.getElementById("vitrine-jour");var d2=vtDecouverteDuJour();if(host&&d2){host.innerHTML=vtJourHTML(d2);var j=host.firstChild;if(j)j.classList.add("vt-devoile");}return;}
  if((a=t.closest("[data-vt-scan]"))){ev.stopPropagation();try{playSound("pop");show("scan");}catch(e){}return;}
},true);

/* ══ FINITIONS (18/12/2026) ═════════════════════════════════════════════
   1. JAMAIS DE MINIATURE VIDE. Une photo Open Food Facts qui ne se charge pas
      (hors ligne, lien mort) laissait l'icône « image cassée » du navigateur —
      mesuré sur la carte « Boisson recherchée ». Partout dans l'app, on la
      remplace par l'illustration maison. Ce filet vaut avec ou sans Vitrine. */
function vtFiletImage(ev){
  var im=ev.target;if(!im||im.tagName!=="IMG")return;
  var src=String(im.getAttribute("src")||"");if(src.indexOf("openfoodfacts")<0||im.getAttribute("data-vt-filet"))return;
  im.setAttribute("data-vt-filet","1");
  var d=null,el=im;while(el&&el!==document.body&&!d){var id=el.getAttribute&&(el.getAttribute("data-pour-toi")||el.getAttribute("data-vt-fiche")||el.getAttribute("data-id")||el.getAttribute("data-drink"));if(id)d=vtDrink(id);el=el.parentNode;}
  var svg=null;try{svg=d&&window.artPourBoisson?artPourBoisson(d):null;}catch(e){}
  if(!svg){try{svg=ART.generique({id:"filet"+Math.floor(Math.random()*1e6),name:"",brand:"",color:"#c69a57"});}catch(e){svg=null;}}
  var box=document.createElement("span");box.className="vt-filet";box.setAttribute("aria-hidden","true");
  if(svg)box.innerHTML=svg;
  im.style.display="none";im.parentNode&&im.parentNode.insertBefore(box,im);
}
document.addEventListener("error",vtFiletImage,true);

/* 2. EN-TÊTE QUI SE RESSERRE. En haut de l'accueil : logo, salutation, recherche.
      Dès qu'on descend, la salutation se replie et la marge du haut fond : la
      recherche et les icônes restent, on gagne ~55 px pour les boissons. Une
      seule classe posée par un écouteur passif, une fois par image. */
(function(){
  var home=document.getElementById("s-home");if(!home||!window.MAGO_VITRINE)return;
  var sc=home.querySelector(".scroll");if(!sc)return;var att=false,etat=false;
  sc.addEventListener("scroll",function(){if(att)return;att=true;requestAnimationFrame(function(){att=false;var c=sc.scrollTop>40;if(c!==etat){etat=c;home.classList.toggle("vt-compact",c);}});},{passive:true});
})();

/* 3. INTRODUCTION EN DEUX ÉCRANS : les étiquettes « 1 sur 5 » deviennent
      « 1 sur 2 » et « 2 sur 2 » ; les points 2 à 4 disparaissent (CSS). */
(function(){
  if(!window.MAGO_VITRINE)return;
  function poser(){var a=document.querySelector("#ob-0 .ob-tag"),b=document.querySelector("#ob-4 .ob-tag");
    if(a)a.textContent=tr("Magofeed · 1 sur 2");if(b)b.textContent=tr("Magofeed · 2 sur 2");}
  if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",poser);else poser();
  setTimeout(poser,600);
})();

/* ══ LA FICHE BOISSON, À LA MANIÈRE DE LA VITRINE (point 2, 18/12) ═════════
   La fiche gardait son en-tête noir d'avant : la boisson, star de l'accueil,
   redevenait une ligne grise dès qu'on la touchait. Ici elle garde SA couleur,
   montre ses saveurs (lues dans son nom, jamais inventées) et porte les trois
   gestes de l'accueil. Rien n'est retiré : l'appareil photo, le partage, le
   cœur, la note, les formats restent à leur place. La couleur est assombrie
   pour que le texte blanc d'origine reste lisible même sur une boisson jaune. */
function vtFicheFond(d){var c=vtCouleur(d);return[vtMix(c,"#1a1714",0.42),vtMix(c,"#1a1714",0.66)];}
function vtFicheEnTete(d){
  var hd=document.getElementById("hd-results");if(!hd)return;
  var vieux=document.getElementById("vt-fiche-plus");
  if(!window.MAGO_VITRINE||!d){hd.style.background="";if(vieux)vieux.remove();return;}
  var f=vtFicheFond(d);hd.style.background="linear-gradient(160deg,"+f[0]+","+f[1]+")";
  var sav=[];try{sav=pourToiSaveurs(d.id);}catch(e){}
  var goutee=!!vtGoutees()[d.id],pas=!!vtPas()[d.id],veille=false;try{veille=isWatched(d.id);}catch(e){}
  var puce=function(q,txt,on){return '<button type="button" class="vt-fg'+(on?' on':'')+'" data-vt-fg="'+q+'" aria-pressed="'+(on?"true":"false")+'">'+sanitize(txt)+'</button>';};
  var html=(sav.length?'<div class="vt-fiche-sav">'+sav.slice(0,4).map(function(k){var nomFr=(window.POUR_TOI_NOM&&POUR_TOI_NOM[k])||k,lib=tr(nomFr);
      return '<span class="vt-fs"><i style="background:'+(VT_TEINTE[k]||"#c69a57")+'"></i>'+sanitize(lib.charAt(0).toUpperCase()+lib.slice(1))+'</span>';}).join("")+'</div>':'')+
    '<div class="vt-fiche-gestes">'+
      puce("goutee",goutee?tr("Goûtée ✓"):tr("Déjà goûtée"),goutee)+
      puce("trouver",veille?tr("Je la cherche ✓"):tr("Je veux la trouver"),veille)+
      puce("pas",pas?tr("Masquée · remettre"):tr("Pas pour moi"),pas)+
    '</div>';
  if(!vieux){vieux=document.createElement("div");vieux.id="vt-fiche-plus";hd.appendChild(vieux);
    vieux.addEventListener("click",function(ev){var b=ev.target.closest("[data-vt-fg]");if(!b||!curSel)return;
      var q=b.getAttribute("data-vt-fg"),id=curSel.id;
      if(q==="goutee"&&vtGoutees()[id]){var g=vtGoutees();delete g[id];ecrire("magoGoutees",g);toast(tr("Retirée de tes boissons goûtées"));vtRedessiner();}
      else if(q==="pas"&&vtPas()[id])vtRemettre(id);
      else vtGeste(q,id);
      /* toggleWatch peut ouvrir sa propre feuille : on relit l'état juste après */
      vtFicheEnTete(curSel);setTimeout(function(){if(curSel&&Number(curSel.id)===Number(id))vtFicheEnTete(curSel);},400);});}
  vieux.innerHTML=html;
}

window.renderVitrine=renderVitrine;
window.vtFicheEnTete=vtFicheEnTete;
window.vitrinePoserRadar=vitrinePoserRadar;
window.vtActions=vtActions;
window.vtGoutees=vtGoutees;window.vtPas=vtPas;window.vtGouts=vtGouts;
if(window.MAGO_VITRINE){document.documentElement.classList.add("vitrine");}
(function(){function go(){try{vtOrdonner();}catch(e){}}if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",go);else go();})();
/* Dernière ligne : cette tranche est arrivée et s'est exécutée en entier (voir __magoBootOK dans index.html). */
/* Le nom vient de l'adresse du fichier : un nom écrit en dur (« 80-pour-toi »)
   passait pour une phrase française non traduite. */
(window.__magoTranches=window.__magoTranches||{})[String((document.currentScript||{}).src||"").replace(/^.*\/app\//,"").replace(/\.js.*$/,"")||"?"]=true;
