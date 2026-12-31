/* © 2026 Magofeed — Tous droits réservés / All rights reserved.
   Titulaire des droits (mention légale) : Ilias Benabdellah.
   Marqueur de propriété intellectuelle — ne pas retirer. */

/* ══ « POUR TOI » : DES BOISSONS QUE TU N'AS PAS ENCORE, ET POURQUOI ═══════
   POURQUOI CE BLOC EXISTE. L'onglet « Recommandées » sert à recommander ses
   scans AUX AUTRES ; rien dans l'app ne proposait à l'utilisateur ce qu'il n'a
   pas encore goûté. C'est la raison de revenir quand on est chez soi.

   CE QUE LE CALCUL UTILISE, ET RIEN D'AUTRE : ce que l'utilisateur a LUI-MÊME
   fait sur ce téléphone — favoris, notes, scans, recommandations — et deux
   faits écrits dans la fiche : la marque et les saveurs lues dans le NOM
   (data/saveurs.js ; une fiche dont le nom ne dit rien n'a aucune saveur).
   Aucune devinette, aucun pourcentage, aucune donnée d'autres utilisateurs.

   HONNÊTETÉ : en dessous de trois signaux positifs, le bloc ne propose RIEN et
   le dit. Une « recommandation » sans matière serait une boisson tirée au sort
   présentée comme un goût.

   LIEN AVEC LE RADAR : une boisson confirmée récemment dans un magasin à moins
   de 5 km passe devant, et la carte le dit (« Vue chez X, à 400 m »). C'est
   ce qui rend la suggestion utile aujourd'hui, pas seulement agréable.

   ÉNERGISANTES : jamais proposées ici (décision D6 en attente d'Ilias : pas
   d'incitation à consommer tant qu'il n'a pas tranché).

   Le calcul (pourToiCalculer) est pur : il ne lit ni le DOM ni le stockage, pour
   être éprouvé tel quel (outils/essai-pour-toi.mjs). */

var POUR_TOI_MIN=3;      /* signaux positifs minimum avant de proposer quoi que ce soit */
var POUR_TOI_MAX=8;

/* La « famille » d'une fiche : les mots de son nom, triés, sans les mots qui ne
   changent que le sucre ou le format. « Fanta Zéro Citron » = « Fanta Citron ». */
var POUR_TOI_NEUTRES={zero:1,light:1,diet:1,sans:1,sucre:1,sucres:1,sugar:1,free:1,max:1,cl:1,ml:1,l:1,pack:1,bio:1,original:1};
function pourToiFamille(d){
  var m=String(d.name||"").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/[^a-z0-9 ]+/g," ").split(/\s+/);
  return m.filter(function(x){return x&&!POUR_TOI_NEUTRES[x]&&!/^\d+$/.test(x);}).sort().join(" ");
}
function pourToiSaveurs(id){
  var s=(typeof SAVEURS!=="undefined"&&SAVEURS[id])||"";
  var out=[],LET="abcdefghijklmnopqrstuvwxyz0123456789";
  for(var i=0;i<s.length;i++){var n=SAVEUR_NOMS[LET.indexOf(s.charAt(i))];if(n)out.push(n);}
  return out;
}

/* ctx = { drinks, favorites:[id], ratings:{id:1..5}, scans:[id], recos:[id],
           saveurs:function(id)->[nom], proche:function(id)->{nom,dist}|null }
   rend { assez:bool, signaux:n, liste:[{d, raison:{type,val}, proche}] } */
function pourToiCalculer(ctx){
  var poids={},poidsMarque={},connus={},signaux=0,byId={};
  ctx.drinks.forEach(function(d){byId[String(d.id)]=d;});
  function noter(id,w){
    var d=byId[String(id)];if(!d)return;
    connus[String(id)]=1;
    if(w>0)signaux++;
    var mq=String(d.brand||"").toLowerCase();
    if(mq)poidsMarque[mq]=(poidsMarque[mq]||0)+w;
    ctx.saveurs(d.id).forEach(function(s){poids[s]=(poids[s]||0)+w;});
  }
  (ctx.favorites||[]).forEach(function(id){noter(id,2);});
  Object.keys(ctx.ratings||{}).forEach(function(id){
    var r=Number(ctx.ratings[id]);
    if(r>=4)noter(id,2);else if(r===3)noter(id,0.5);else if(r>=1)noter(id,-1.5);
  });
  (ctx.scans||[]).forEach(function(id){noter(id,1);});
  (ctx.recos||[]).forEach(function(id){noter(id,2);});
  /* Les trois gestes de la Vitrine (app/85-vitrine.js) : « déjà goûtée » ne dit
     RIEN du goût (on peut avoir goûté et détesté) : la boisson est seulement
     retirée des suggestions, poids zéro ; c'est la NOTE qui dira si elle a plu.
     « pas pour moi » fait baisser sa marque et ses saveurs, et la retire. Les saveurs choisies à l'accueil comptent chacune
     comme un signal : trois saveurs suffisent pour démarrer. */
  Object.keys(ctx.goutees||{}).forEach(function(id){noter(id,0);});
  Object.keys(ctx.pas||{}).forEach(function(id){noter(id,-1.5);});
  (ctx.gouts||[]).forEach(function(s){poids[s]=(poids[s]||0)+2;signaux++;});
  if(signaux<POUR_TOI_MIN)return{assez:false,signaux:signaux,liste:[]};

  var cand=[];
  ctx.drinks.forEach(function(d){
    if(connus[String(d.id)]||d.imp||d.cat==="Energy")return;
    var sc=0,best=null,bw=0,mq=String(d.brand||"").toLowerCase();
    ctx.saveurs(d.id).forEach(function(s){var w=poids[s]||0;if(w>0){sc+=w;if(w>bw){bw=w;best={type:"saveur",val:s};}}});
    var wm=poidsMarque[mq]||0;
    if(wm>0){sc+=wm*0.8;if(wm*0.8>bw){bw=wm*0.8;best={type:"marque",val:d.brand};}}
    if(!best||sc<=0)return;
    var p=ctx.proche?ctx.proche(d.id):null;
    cand.push({d:d,sc:sc,raison:best,proche:p});
  });
  /* Disponible près de toi : DEVANT, toujours. Un simple bonus de score ne
     suffisait pas (mesuré : rang 7 → 7) — or c'est la carte qui sert aujourd'hui. */
  cand.sort(function(a,b){return (b.proche?1:0)-(a.proche?1:0)||b.sc-a.sc||Number(a.d.id)-Number(b.d.id);});
  /* DIVERSITÉ, mesurée le 17/12 : sans ces règles, trois favoris donnaient
     « Fanta Citron Zéro » ET « Fanta Zéro Citron » côte à côte — le même
     produit deux fois — et huit cartes pouvaient toutes dire « mangue ».
     Trois règles : une seule fiche par FAMILLE (mêmes mots du nom, une fois
     retirés zéro, light, sans sucre…), une seule par marque au premier passage
     (une deuxième seulement s'il manque des cartes), trois par raison au plus. */
  var out=[],familles={},parMarque={},parRaison={};
  function pass(maxMarque){
    cand.forEach(function(c){
      if(out.length>=POUR_TOI_MAX||c._pris)return;
      var fam=pourToiFamille(c.d),mq=String(c.d.brand||"").toLowerCase(),rs=c.raison.type+":"+c.raison.val;
      if(familles[fam]||(parMarque[mq]||0)>=maxMarque||(parRaison[rs]||0)>=3)return;
      familles[fam]=1;parMarque[mq]=(parMarque[mq]||0)+1;parRaison[rs]=(parRaison[rs]||0)+1;
      c._pris=1;out.push(c);
    });
  }
  pass(1);pass(2);
  return{assez:true,signaux:signaux,liste:out};
}

/* ── l'écran : une carte « zone-card » sous « Près de toi maintenant » ── */
function pourToiContexte(){
  var scans=[],recos=[];
  (window.scanHist||[]).forEach(function(e){
    var d=null;
    if(window.scanAVerifier&&scanAVerifier(e))return;   /* boisson jamais confirmee : elle ne dit rien des gouts */
    if(e.drinkId!=null)d=(DRINKS||[]).find(function(x){return Number(x.id)===Number(e.drinkId);});
    if(!d&&e.code&&window.drinkForBarcode)d=drinkForBarcode(e.code);
    if(d)scans.push(d.id);
  });
  try{recos=Object.keys(window.mesRecos||{});}catch(e){}
  var proches=(STORES||[]).filter(function(s){return typeof s.dist==="number"&&s.dist<=5000&&s.confirmations;}).sort(function(a,b){return a.dist-b.dist;});
  var posSure=(typeof userLat==="number"&&!!userLat&&!window._posProvisional);
  return{
    drinks:DRINKS||[],favorites:favorites||[],ratings:userRatings||{},scans:scans,recos:recos,
    goutees:window.vtGoutees?vtGoutees():{},pas:window.vtPas?vtPas():{},gouts:window.vtGouts?vtGouts():[],
    saveurs:pourToiSaveurs,
    proche:function(id){
      if(!posSure)return null;
      for(var i=0;i<proches.length;i++){
        var s=proches[i];
        if(!(Number(s.confirmations[id])>0))continue;
        var v=null;try{v=vuParInfo(s,id);}catch(e){v=null;}
        if(v&&(!v.positif||v.vieux))continue;
        return{nom:s.name||"",dist:s.dist};
      }
      return null;
    }
  };
}
/* Nom français de chaque saveur : c'est la CLÉ de traduction (data/textes.js). */
var POUR_TOI_NOM={citron:"citron",orange:"orange",pomme:"pomme",fraise:"fraise",framboise:"framboise",cerise:"cerise",peche:"pêche",mangue:"mangue",ananas:"ananas",passion:"fruit de la passion",litchi:"litchi",coco:"coco",raisin:"raisin",melon:"melon",pasteque:"pastèque",myrtille:"myrtille",goyave:"goyave",banane:"banane",gingembre:"gingembre",cola:"cola",the:"thé",cafe:"café",vanille:"vanille",miel:"miel",menthe:"menthe",noix:"noix",tropical:"tropical",tomate:"tomate",concombre:"concombre",sureau:"sureau"};
function pourToiRaisonTexte(r){
  if(r.type==="saveur"){var nomFr=POUR_TOI_NOM[r.val]||r.val;return trh("Une saveur que tu aimes : {s}",{s:tr(nomFr)});}
  return trh("Une marque que tu aimes : {m}",{m:r.val});
}
/* LA CARTE : la boisson d'abord. Même grammaire que « À découvrir » (.dcard),
   pour que le bloc appartienne à l'app. Le POURQUOI tient en un mot dans une
   pastille (« Mangue », « Fanta ») ; la phrase entière n'est dite qu'une fois,
   sous le titre du bloc, et en entier au lecteur d'écran. Une ligne verte
   « Vue à 400 m » quand la boisson est confirmée près de toi. */
function pourToiMot(r){
  var t=r.type==="saveur"?tr(POUR_TOI_NOM[r.val]||r.val):String(r.val||"");
  return t.charAt(0).toUpperCase()+t.slice(1);
}
/* Carte Vitrine : la boisson en grand, sur SA couleur ; l'illustration maison
   déborde du haut de la carte. Le bouton « ••• » ouvre les trois gestes. */
function pourToiCarteVitrine(c){
  var d=c.d,nom=desechapper(d.name||""),col=vtCouleur(d),t=vtTexte(col);
  var aria=nom+". "+pourToiRaisonTexte(c.raison)+(c.proche?". "+trh("Vue chez {m}, à {d}",{m:c.proche.nom,d:nearbyDistLabel(c.proche.dist)}):"");
  return '<div role="listitem" class="vt-pt" data-pour-toi="'+attr(String(d.id))+'">'+
    '<div class="vt-pt-art" aria-hidden="true" data-zoom-did="'+attr(String(d.id))+'">'+vtArt(d)+'</div>'+
    '<div class="vt-pt-fond" role="button" tabindex="0" aria-label="'+attr(aria)+'" style="background:'+col+';color:'+t+'">'+
      '<b>'+sanitize(nom)+'</b>'+
      '<span class="vt-pt-bas"><span class="vt-pt-pastille" style="background:'+(t==="#ffffff"?"rgba(255,255,255,.22)":"rgba(26,23,20,.12)")+'">'+(c.raison.type==="saveur"?"♥ ":"")+sanitize(pourToiMot(c.raison))+'</span>'+
      (c.proche?'<span class="vt-pt-proche">'+sanitize(trh("Vue à {d}",{d:nearbyDistLabel(c.proche.dist)}))+'</span>':'')+'</span>'+
    '</div>'+
    /* HORS du fond coloré : pendant l'appui, le fond rétrécit (transform) et
       emportait le bouton SOUS la photo ; le doigt se levait sur la photo. */
    '<button class="vt-pt-plus" aria-label="'+attr(tr("Plus d'options"))+'" data-vt-menu="'+attr(String(d.id))+'" style="color:'+t+'">•••</button>'+
  '</div>';
}
function pourToiCarteHTML(c){
  if(window.MAGO_VITRINE&&window.vtCouleur)return pourToiCarteVitrine(c);
  var d=c.d,nom=desechapper(d.name||"");
  try{queueImageFetch(d);}catch(e){}
  var aria=nom+". "+pourToiRaisonTexte(c.raison)+(c.proche?". "+trh("Vue chez {m}, à {d}",{m:c.proche.nom,d:nearbyDistLabel(c.proche.dist)}):"");
  return '<div role="listitem" class="dcard" tabindex="0" data-pour-toi="'+attr(String(d.id))+'" aria-label="'+attr(aria)+'" style="flex-shrink:0;width:152px">'+
    '<div class="dcard-photo" style="background:'+(d.light||"var(--bg3)")+'">'+drinkCardPhotoHTML(d)+'</div>'+
    '<div class="dcard-info" style="padding:10px 12px 12px">'+
      '<div class="dcard-name" aria-hidden="true">'+sanitize(nom)+'</div>'+
      '<div aria-hidden="true" style="display:flex;align-items:center;gap:6px;margin-top:7px;min-height:22px;flex-wrap:nowrap;overflow:hidden">'+
        '<span style="flex-shrink:0;max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:11px;font-weight:800;color:#1a1714;background:#f3e6cf;border-radius:99px;padding:3px 9px">'+sanitize(pourToiMot(c.raison))+'</span>'+
        (c.proche?'<span style="flex-shrink:0;font-size:11px;font-weight:800;color:var(--ok-txt);white-space:nowrap">'+sanitize(trh("Vue à {d}",{d:nearbyDistLabel(c.proche.dist)}))+'</span>':'')+
      '</div>'+
    '</div>'+
  '</div>';
}
/* ══ MES GOÛTS (26/12/2026, demande d'Ilias) ═══════════════════════════════
   Toucher une saveur l'enregistrait aussitôt : la troisième faisait surgir les
   suggestions et DISPARAÎTRE le choix, sans retour possible. Désormais on coche
   dans un brouillon, « Enregistrer mes goûts » décide, et le bouton « Mes
   goûts » du titre rouvre le choix à tout moment (feuille : app/85-vitrine.js).
   Le calcul des suggestions n'a pas bougé. */
var _goutsBrouillon=null;   /* choix en cours sur l'accueil, pas encore enregistré */
var GOUTS_ACCUEIL=["mangue","fraise","citron","peche","litchi","the","cola","ananas","melon","pasteque","framboise","coco"];
function goutsMemes(a,b){return a.length===b.length&&a.every(function(x){return b.indexOf(x)>=0;});}
function goutsPropres(l){var vu={};return(Array.isArray(l)?l:[]).filter(function(k){return typeof k==="string"&&Object.prototype.hasOwnProperty.call(POUR_TOI_NOM,k)&&!vu[k]&&(vu[k]=1);});}
function goutPuceHTML(k,on){
  var lib=tr(POUR_TOI_NOM[k]||k);
  return '<button type="button" class="vt-gout'+(on?" on":"")+'" data-gout="'+attr(k)+'" aria-pressed="'+(on?"true":"false")+'"><i style="background:'+((window.VT_TEINTE&&VT_TEINTE[k])||"#c69a57")+'"></i>'+sanitize(lib.charAt(0).toUpperCase()+lib.slice(1))+'</button>';
}
/* Coche ou décoche dans la liste donnée, sur place : rien ne saute sous le doigt. */
function goutBasculer(b,liste){
  var k=b.getAttribute("data-gout"),i=liste.indexOf(k);
  if(i>=0)liste.splice(i,1);else liste.push(k);
  b.classList.toggle("on",i<0);b.setAttribute("aria-pressed",i<0?"true":"false");
  try{playSound("pop");}catch(e){}
}
/* CE QUI A VRAIMENT SERVI, et rien d'autre : la phrase citait favoris, notes et
   scans même quand seules des saveurs choisies parlaient. */
function pourToiSources(ctx){
  var l=[],connu={};(ctx.drinks||[]).forEach(function(d){connu[String(d.id)]=1;});
  var a=function(ids){return(ids||[]).some(function(id){return connu[String(id)];});};
  if((ctx.gouts||[]).length)l.push("saveurs");
  if(a(ctx.favorites))l.push("favoris");
  if(a(Object.keys(ctx.ratings||{}).filter(function(id){return Number(ctx.ratings[id])>=1;})))l.push("notes");
  if(a(ctx.scans))l.push("scans");
  if(a(ctx.recos))l.push("recos");
  return l;
}
function pourToiSourcesTexte(l){
  var n={saveurs:tr("tes saveurs préférées"),favoris:tr("tes favoris"),notes:tr("tes notes"),scans:tr("tes scans"),recos:tr("tes recommandations")};
  var m=l.map(function(k){return n[k];});
  try{return new Intl.ListFormat(curLang||"fr",{type:"conjunction"}).format(m);}catch(e){return m.join(", ");}
}
/* QUI GAGNE, LE TÉLÉPHONE OU LE COMPTE ? Fonction pure (outils/essai-gouts.mjs).
   info={at,uid} : date du choix local, et compte auquel il appartient.
   - choix d'un AUTRE compte : on prend celui du compte connecté, on ne mélange pas ;
   - choix fait sans compte : on réunit les deux, rien n'est perdu ;
   - même compte : le plus récent gagne, un retrait compris. */
function goutsFusion(local,info,distant,uid,propre){
  var P=propre||goutsPropres;local=P(local);info=info||{};   /* propre : le même arbitrage sert aux favoris */
  var d=distant?P(distant.saveurs):null,da=distant?Number(distant.at)||0:0,la=Number(info.at)||0;
  if(info.uid&&info.uid!==uid)return{saveurs:d||[],at:da,pousser:false};
  if(!d)return{saveurs:local,at:la||Date.now(),pousser:local.length>0||la>0};
  if(!info.uid){var u=P(d.concat(local));return goutsMemes(u,d)?{saveurs:d,at:da,pousser:false}:{saveurs:u,at:Date.now(),pousser:true};}
  return la>da?{saveurs:local,at:la,pousser:true}:{saveurs:d,at:da,pousser:false};
}
window.goutsFusion=goutsFusion;window.pourToiSources=pourToiSources;
function renderPourToi(){
  var host=document.getElementById("pour-toi-card");if(!host)return;
  if(typeof curCat!=="undefined"&&curCat&&curCat!=="Tous"){host.style.display="none";host.innerHTML="";return;}
  var cx=pourToiContexte(),res=pourToiCalculer(cx);
  /* Un redessin (magasins arrivés, photo chargée) ne doit pas ramener le rail au début. */
  var anc=host.querySelector(".vt-gouts-ligne"),defil=anc?anc.scrollLeft:0;
  host.style.display="";host.innerHTML="";
  var card=document.createElement("div");
  card.className="zone-card";
  card.style.cssText="background:var(--bg2);border:1.5px solid var(--border);border-radius:18px;padding:14px 16px 12px";
  var titre=document.createElement("div");
  titre.style.cssText="font-size:13px;font-weight:800;color:var(--s1);margin-bottom:"+(res.assez?"10px":"6px");
  if(window.MAGO_VITRINE&&window.vtOuvrirGouts){
    titre.className="pt-titre";
    var tx=document.createElement("span");tx.textContent=tr("Pour toi");titre.appendChild(tx);
    var bg=document.createElement("button");bg.type="button";bg.className="pt-gouts";bg.textContent=tr("Mes goûts");
    bg.setAttribute("aria-haspopup","dialog");bg.onclick=function(){vtOuvrirGouts();};titre.appendChild(bg);
  }else titre.textContent=tr("Pour toi");
  card.appendChild(titre);
  if(res.assez&&res.liste.length){
    titre.style.marginBottom="2px";
    var st=document.createElement("div");
    st.style.cssText="font-size:12px;font-weight:600;color:var(--s2);margin-bottom:10px";
    st.textContent=trh("Choisies d'après {l}",{l:pourToiSourcesTexte(pourToiSources(cx))});
    card.appendChild(st);
  }
  if(!res.assez&&window.MAGO_VITRINE&&typeof SAVEURS!=="undefined"){
    /* Nouvel arrivant : il coche ses saveurs, puis il enregistre. */
    var garde=goutsPropres(vtGouts()),choix=_goutsBrouillon||garde.slice();
    var p0=document.createElement("div");
    p0.style.cssText="font-size:12.5px;font-weight:600;color:var(--s2);line-height:1.35;margin-bottom:8px";
    /* Une ligne, pas un paragraphe : mesuré le 18/12, le choix des saveurs
       prenait 250 px de l'accueil d'un nouvel arrivant. */
    var manque=POUR_TOI_MIN-res.signaux;
    p0.textContent=res.signaux<=0?tr("Touche les saveurs qui te tentent, puis enregistre :")
      :(manque===1?tr("Encore 1 saveur ou 1 boisson aimée, et tes suggestions arrivent."):trh("Encore {n} saveurs ou boissons aimées, et tes suggestions arrivent.",{n:manque}));
    card.appendChild(p0);
    var gl=document.createElement("div");gl.className="vt-gouts vt-gouts-ligne";
    var bs=document.createElement("button");bs.type="button";bs.className="vt-carte-btn";bs.setAttribute("data-gouts-ok","1");
    bs.textContent=tr("Enregistrer mes goûts");
    var voir=function(){bs.style.display=goutsMemes(choix,garde)?"none":"";};
    gl.innerHTML=GOUTS_ACCUEIL.concat(garde.filter(function(k){return GOUTS_ACCUEIL.indexOf(k)<0;})).map(function(k){return goutPuceHTML(k,choix.indexOf(k)>=0);}).join("");
    gl.onclick=function(ev){var b=ev.target.closest("[data-gout]");if(!b)return;goutBasculer(b,choix);_goutsBrouillon=choix;voir();};
    bs.onclick=function(){vtGoutsEnregistrer(choix);};
    card.appendChild(gl);card.appendChild(bs);voir();
  }else if(!res.assez){
    var n=POUR_TOI_MIN-res.signaux;
    var p=document.createElement("div");
    p.style.cssText="font-size:12.5px;font-weight:600;color:var(--s2);line-height:1.4";
    p.textContent=n===POUR_TOI_MIN?tr("Ajoute 3 boissons en favori ou note-les : tes suggestions apparaîtront ici.")
      :(n===1?tr("Encore 1 boisson en favori ou notée, et tes suggestions apparaîtront ici.")
              :trh("Encore {n} boissons en favori ou notées, et tes suggestions apparaîtront ici.",{n:n}));
    card.appendChild(p);
  }else if(!res.liste.length){
    var q=document.createElement("div");
    q.style.cssText="font-size:12.5px;font-weight:600;color:var(--s2);line-height:1.4";
    q.textContent=tr("Rien de nouveau à te proposer pour l'instant.");
    card.appendChild(q);
  }else{
    var rail=document.createElement("div");
    rail.setAttribute("role","list");rail.setAttribute("aria-label",tr("Pour toi"));
    rail.style.cssText="display:flex;gap:10px;overflow-x:auto;padding:2px 2px 8px;margin:0 -2px 2px;scroll-snap-type:x proximity;scrollbar-width:none;-webkit-overflow-scrolling:touch";
    rail.innerHTML=res.liste.map(pourToiCarteHTML).join("");
    res.liste.forEach(function(c,i){
      var el=rail.children[i];if(!el)return;
      var ouvrir=function(){playSound("pop");pick(c.d);};
      el.onclick=ouvrir;
      el.onkeydown=function(ev){if(ev.key==="Enter"||ev.key===" "){ev.preventDefault();ouvrir();}};
    });
    card.appendChild(rail);
  }
  /* « Pas pour moi » n'est jamais définitif : le lien rouvre la liste. */
  var nMasq=window.vtPas?Object.keys(vtPas()).length:0;
  if(window.MAGO_VITRINE&&nMasq){var lm=document.createElement("button");lm.className="vt-masquees";lm.setAttribute("data-vt-masquees","1");
    lm.textContent=nMasq===1?tr("1 boisson masquée · gérer"):trh("{n} boissons masquées · gérer",{n:nMasq});card.appendChild(lm);}
  host.appendChild(card);
  if(defil){var nl=host.querySelector(".vt-gouts-ligne");if(nl)nl.scrollLeft=defil;}
}
window.renderPourToi=renderPourToi;
window.pourToiCalculer=pourToiCalculer;
window.pourToiFamille=pourToiFamille;
/* Dernière ligne : cette tranche est arrivée et s'est exécutée en entier (voir __magoBootOK dans index.html). */
/* Le nom vient de l'adresse du fichier : un nom écrit en dur (« 80-pour-toi »)
   passait pour une phrase française non traduite. */
(window.__magoTranches=window.__magoTranches||{})[String((document.currentScript||{}).src||"").replace(/^.*\/app\//,"").replace(/\.js.*$/,"")||"?"]=true;
