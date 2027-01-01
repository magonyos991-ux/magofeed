/* © 2026 Magofeed — Tous droits réservés / All rights reserved.
   Titulaire des droits (mention légale) : Ilias Benabdellah. */
/* UNE BOISSON, PLUSIEURS ARTICLES (01/01/2027, phase 2 de l'audit).
   La fiche reste LA fiche : meme identifiant, memes favoris, memes notes,
   memes chasses. En dessous, chaque code-barres est un article avec son
   emballage, sa contenance, sa photo et sa source (data/articles.js). Rien
   n'est ecrit dans les fiches : retirer ce fichier rend l'app d'avant.

   Ce qui n'est pas connu se dit « a preciser ». Jamais de format devine. */

/* DES CODES RANGES SOUS LA MAUVAISE BOISSON. Le nom lu sur Open Food Facts
   contredit la fiche : Zero chez l'original, citron chez l'orange, confiture au
   rayon jus. Ils ne sont pas effaces, ils cessent d'affirmer : au scan, l'app
   repose la question. Liste relue une par une ; les cas douteux n'y sont pas. */
var CODES_ECARTES={"5449000000088":2,"8057192002901":15469,"5449000314789":17830,"8718452537303":17922,
  "3608330145650":16353,"8410707110452":15700,"5711953079580":11256,"90435331":11418,"26052199":14872,
  "3362530005113":0,"6133018000190":0};
function codeEcarte(code,drinkId){
  var v=CODES_ECARTES[codeNu(code)];
  return v!=null&&(v===0||Number(v)===Number(drinkId));
}
/* La boisson porte ce code, et rien ne la contredit. */
function porteVraiment(d,code){return porteCode(d.barcodes,code)&&!codeEcarte(code,d.id);}

var _artTable=null,_artCache={};
function _artOff(code){
  if(!_artTable){
    if(!window.ARTICLES_OFF)return null;
    _artTable=new Map();
    window.ARTICLES_OFF.split(";").forEach(function(l){var i=l.indexOf("|");_artTable.set(l.slice(0,i),l.slice(i+1));});
  }
  return _artTable.get(codeNu(code))||null;
}
/* data/articles.js arrive sans bloquer l'ouverture : on repasse quand il est la. */
window.articlesPrets=function(){
  _artCache={};
  if(window.curSel&&document.getElementById("s-results").classList.contains("on")){renderFormats(curSel);renderStoreList();}
  var q=document.getElementById("q");if(q&&q.value&&lireFormatCherche(q.value))renderList();
};
var _ART_TYPES={c:"canette",p:"bouteille plastique",v:"bouteille verre",b:"bouteille",k:"brique",g:"gourde"};
/* Un code arrive apres data/articles.js (valide par l'administrateur, ou relie
   par la personne) : ce qu'Open Food Facts en dit est garde sur l'appareil. */
function articlesGardes(){return lireJSON("magoArticles",{});}
function garderArticle(code,f){
  var l=articlesGardes(),k=codeNu(code);if(!k)return;
  delete l[k];l[k]={type:f.type||null,cl:f.cl||null,lot:f.lot>1?f.lot:0,img:f.img&&estUrlOFF(f.img)?f.img:null};
  var c=Object.keys(l);if(c.length>200)c.slice(0,c.length-200).forEach(function(x){delete l[x];});
  ecrire("magoArticles",l);_artCache={};
}
function formatDeFiche(p){
  var f=parseFormatFromOFF(p);f.img=p.image_front_url||p.image_url||null;return f;
}
/* Rien de connu sur l'article scanne : on demande, une fois, sans faire attendre. */
function completerArticle(d,code){
  if(_artOff(code)||articlesGardes()[codeNu(code)]||!window.ARTICLES_OFF||navigator.onLine===false)return;
  fetchOFFProduct(code).then(function(j){
    if(!j||j.status!==1)return;
    garderArticle(code,formatDeFiche(j.product||{}));
    if(window.curSel===d&&_artVise&&_artVise.code===code){renderFormats(d);renderStoreList();}
  },function(){});
}
/* L'article d'un code : ce qu'on sait, et de qui on le tient. */
function articleDuCode(d,code){
  var a={code:String(code),type:null,cl:null,lot:0,img:null,src:"inconnu"};
  var v=(d.formats||[]).find(function(f){return f.code&&codeNu(f.code)===codeNu(code);});
  var l=_artOff(code),m;
  if(l){
    m=l.match(/^([a-z]?)([\d.]*)(?:x(\d+))?(?:\|(.+))?$/);
    if(m){
      a.type=_ART_TYPES[m[1]]||null;a.cl=Number(m[2])||null;a.lot=Number(m[3])||0;a.src="off";
      if(m[4]){
        var c=codeNu(code);while(c.length<13)c="0"+c;
        a.img="https://images.openfoodfacts.org/images/products/"+c.replace(/^(...)(...)(...)(.*)$/,"$1/$2/$3/$4")+"/front_"+m[4]+".400.jpg";
      }
    }
  }
  var p=l?null:articlesGardes()[codeNu(code)];
  if(v){a.type=v.type||a.type;a.cl=v.cl||a.cl;a.lot=v.lot||a.lot;a.src="verifie";}
  else if(p){a.type=p.type;a.cl=p.cl;a.lot=p.lot||0;a.src="off";}
  if(p&&p.img)a.img=p.img;
  return a;
}
function _memeArticle(g,a){
  return (g.type||null)===(a.type||null)&&(g.lot||0)===(a.lot||0)&&((!g.cl&&!a.cl)||(g.cl&&a.cl&&Math.abs(g.cl-a.cl)<=0.6));
}
/* « Bouteille 50 cl » sans matiere, ou « 50 cl » tout court, quand la fiche
   connait deja une bouteille en plastique de 50 cl : ce n'est pas un format de
   plus, c'est un format mal decrit. */
function _compatible(precis,flou){
  return !!precis.type&&precis.type!=="bouteille"&&(!flou.type||(flou.type==="bouteille"&&/^bouteille /.test(precis.type)))&&
    (precis.lot||0)===(flou.lot||0)&&precis.cl&&flou.cl&&Math.abs(precis.cl-flou.cl)<=1;
}
/* Les formats d'une boisson. flou : a preciser, parce qu'un format mieux decrit existe. */
function articlesDe(d){
  if(!d)return [];
  var sig=(d.barcodes||[]).length+":"+(d.formats||[]).length+":"+(window.ARTICLES_OFF?1:0);
  var c=_artCache[d.id];if(c&&c.sig===sig&&c.d===d)return c.l;
  var l=[],vus={};
  (d.barcodes||[]).forEach(function(code){
    var k=codeNu(code);if(!k||vus[k]||codeEcarte(code,d.id)&&!liensInfo()[k])return;vus[k]=1;
    var a=articleDuCode(d,code);if(!a.type&&!a.cl)return;
    var g=l.find(function(x){return _memeArticle(x,a);});
    if(!g){g={type:a.type,cl:a.cl,lot:a.lot,img:null,src:a.src,codes:[]};l.push(g);}
    g.codes.push(a.code);if(!g.img)g.img=a.img;if(a.src==="verifie")g.src="verifie";
  });
  getDrinkFormats(d).forEach(function(f){
    var a={type:f.type||null,cl:f.cl||null,lot:f.lot||0};
    if(!a.type&&!a.cl)return;
    if(l.some(function(g){return _memeArticle(g,a)||_compatible(g,a);}))return;
    l.push({type:a.type,cl:a.cl,lot:a.lot,img:f.img||null,src:"catalogue",codes:[]});
  });
  l.forEach(function(g){g.flou=l.some(function(x){return x!==g&&_compatible(x,g);});g.k=(g.type||"?")+":"+(g.cl||"?")+"x"+g.lot;});
  l.sort(function(a,b){return _ART_ORDRE.indexOf(_rayonArticle(a))-_ART_ORDRE.indexOf(_rayonArticle(b))||(a.cl||1e4)-(b.cl||1e4)||a.lot-b.lot;});
  _artCache[d.id]={sig:sig,l:l,d:d};
  return l;
}
var _ART_ORDRE=["canette","bouteille plastique","bouteille verre","bouteille","brique","gourde","pack","?"];
function _rayonArticle(a){return a.lot>1?"pack":(a.type||"?");}
function _nomRayon(r){
  return {canette:tr("Canettes"),"bouteille plastique":tr("Bouteilles en plastique"),"bouteille verre":tr("Bouteilles en verre"),bouteille:tr("Bouteilles"),
    brique:tr("Briques"),gourde:tr("Gourdes"),pack:tr("Packs"),"?":tr("Emballage à préciser")}[r];
}
function _dessinRayon(r,t){
  var p={canette:'<path d="M8 3h8l1.5 2.4v13.2L16 21H8l-1.5-2.4V5.4z"/><path d="M6.7 6.2h10.6M6.7 17.8h10.6"/>',
    "bouteille plastique":'<path d="M10 2.5h4v3l2.3 3.2c.5.7.7 1.3.7 2.1v8.7a2 2 0 0 1-2 2H9a2 2 0 0 1-2-2v-8.7c0-.8.2-1.4.7-2.1L10 5.5z"/><path d="M7 12.2h10M7 16.4h10"/>',
    "bouteille verre":'<path d="M10.5 2.5h3V8c0 1.3 3 2.3 3 4.5v7a2 2 0 0 1-2 2h-5a2 2 0 0 1-2-2v-7c0-2.2 3-3.2 3-4.5z"/><path d="M10.5 4.8h3"/>',
    bouteille:'<path d="M10 2.5h4v4l2.5 3.5v9.5a2 2 0 0 1-2 2h-5a2 2 0 0 1-2-2V10L10 6.5z"/>',
    brique:'<path d="M6.5 8.5h11V21h-11zM6.5 8.5 9 4h6l2.5 4.5"/><path d="M12.5 4l2.2-1.8"/>',
    gourde:'<path d="M10 2.5h4v3h-4zM8 5.5h8c-.3 4 1.5 8 1.5 13.5 0 1.2-.8 2-2 2h-7c-1.2 0-2-.8-2-2C6.5 13.5 8.3 9.5 8 5.5z"/>',
    pack:'<path d="M3.5 8h5v11h-5zM9.5 8h5v11h-5zM15.5 8h5v11h-5z"/><path d="M3 12.5h18"/><path d="M9.5 5.2h5"/>',
    "?":'<path d="M8 3h8l1.5 2.4v13.2L16 21H8l-1.5-2.4V5.4z" stroke-dasharray="2.6 2.4"/>'}[r]||"";
  return '<svg width="'+t+'" height="'+t+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+p+'</svg>';
}
function _volumeArticle(a){return a.cl?libelleFormat({cl:a.cl}):"";}
function libelleArticle(a){
  if(!a)return tr("Format à confirmer");
  var t={"bouteille plastique":tr("Bouteille plastique"),"bouteille verre":tr("Bouteille verre")}[a.type]||(a.type?libelleFormat({type:a.type}):"");
  var n=(t+" "+_volumeArticle(a)).trim()||tr("Format à confirmer");
  return a.lot>1?trh("Pack de {n}",{n:a.lot})+" · "+n:n;
}

/* ── LE CHOIX SUR LA FICHE ──
   curFormat garde son role d'avant (le volume du bloc sucre). _artChoisi dit ce
   que la personne a vraiment choisi ou scanne ; sans geste, rien n'est choisi. */
var _artVise=null,_artChoisi=null;
/* vise : {code} apres un scan, {type,cl,lot} depuis la recherche. */
function viserArticle(d,vise){
  if(vise&&vise.code&&d)completerArticle(d,String(vise.code));
  _artVise=vise&&d?{id:d.id,code:vise.code?String(vise.code):null,f:vise.code?null:vise}:null;_artChoisi=null;}
function _trouverArticle(d,v){
  var l=articlesDe(d);
  if(v.code)return l.find(function(g){return porteCode(g.codes,v.code);})||null;
  return l.find(function(g){return repondAuFormat(g,v.f);})||null;
}
function renderFormats(d){
  var el=document.getElementById("res-fmt");if(!el||!d)return;
  var l=articlesDe(d);
  if(_artVise&&String(_artVise.id)===String(d.id)){
    var g=_trouverArticle(d,_artVise);
    _artChoisi=g?{id:d.id,k:g.k,code:_artVise.code}:null;
    if(!g&&_artVise.code)_artChoisi={id:d.id,k:null,code:_artVise.code};
  }else if(!_artChoisi||String(_artChoisi.id)!==String(d.id)){
    /* Un seul format connu : le montrer n'est pas choisir a la place de quelqu'un. */
    _artChoisi=l.length===1?{id:d.id,k:l[0].k,code:null}:null;
  }
  _peindreFormat(d);
}
function articleChoisi(){
  if(!window.curSel||!_artChoisi||String(_artChoisi.id)!==String(curSel.id)||!_artChoisi.k)return null;
  return articlesDe(curSel).find(function(g){return g.k===_artChoisi.k;})||null;
}
/* La photo de CET article : celle du code scanne, sinon celle d'un code du meme format. */
function _photoArticle(a){
  if(!a)return null;
  if(_artChoisi&&_artChoisi.code&&window.curSel)return articleDuCode(curSel,_artChoisi.code).img;
  return a.img;
}
function _peindreFormat(d){
  var el=document.getElementById("res-fmt"),l=articlesDe(d),a=articleChoisi(),scan=_artChoisi&&_artChoisi.code,base=getDrinkFormats(d)[0]||null;
  curFormat=a?{type:a.type,cl:a.cl}:base;
  var n=l.filter(function(g){return !g.flou;}).length,t,ico,cls="fmt-pil";
  if(a){t=libelleArticle(a);ico=_dessinRayon(_rayonArticle(a),17);cls+=" on";}
  else if(scan||!n){t=tr("Format à confirmer");ico=_dessinRayon("?",17);cls+=" inconnu";}
  else{t=trh("{n} formats",{n:n});ico=_dessinRayon(_rayonArticle(l[0]),17);}
  var ouvrable=n>0;
  el.innerHTML='<button type="button" class="'+cls+'"'+(ouvrable?' aria-haspopup="dialog" onclick="ouvrirFormats()"':' disabled')+'>'+ico+'<span>'+sanitize(t)+'</span>'+
    (ouvrable?'<svg class="fmt-chev" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>':"")+'</button>';
  var photo=_photoArticle(a),pic=document.getElementById("res-emoji");
  if(pic){
    pic.innerHTML=photo?_vignetteArticle(d,photo,a?_rayonArticle(a):"?"):drinkIconHTML(d);
    pic.setAttribute("data-article",photo?"1":"");
  }
  var note=document.getElementById("res-art");
  if(note){
    var dit=[];
    if(scan)dit.push(tr("Ton scan"));
    if(a&&!photo)dit.push(tr("photo d'un autre format"));
    note.textContent=dit.join(" · ").replace(/^./,function(c){return c.toUpperCase();});
  }
}
function photoArticleVenue(img){var s=img.parentNode&&img.parentNode.querySelector(".fmt-attend");if(s)s.remove();}
function _vignetteArticle(d,url,r){
  return '<span data-zoom-did="'+attr(d.id)+'" style="position:relative;display:block;width:100%;height:100%;border-radius:inherit;overflow:hidden;background:#fff">'+
    /* La silhouette attend la photo : Open Food Facts met parfois dix secondes. */
    '<span class="fmt-attend">'+_dessinRayon(r,30)+'</span>'+
    '<img src="'+attr(offTaille(url,200))+'" alt=""'+imgOFF(url)+' style="position:relative;width:100%;height:100%;object-fit:contain;padding:6%;box-sizing:border-box" data-vt-filet="1" onload="photoArticleVenue(this)" onerror="photoArticlePerdue(this)"></span>';
}
/* La photo ne vient pas (hors connexion) : on revient a celle de la boisson, et on le dit. */
function photoArticlePerdue(img){
  /* data-vt-filet : le filet general dessinerait une canette, meme pour une bouteille. */
  var c=img&&img.closest(".fmt-photo"),a=articleChoisi();
  if(c){c.innerHTML=_dessinRayon(a?_rayonArticle(a):"?",30);return;}
  var h=img&&img.closest("#res-emoji");
  if(!h||!window.curSel){if(img)img.remove();return;}
  h.innerHTML=drinkIconHTML(curSel);h.setAttribute("data-article","");
  var note=document.getElementById("res-art"),t=tr("photo d'un autre format");
  if(note&&note.textContent.toLowerCase().indexOf(t.toLowerCase())===-1)note.textContent=(note.textContent?note.textContent+" · "+t:t.charAt(0).toUpperCase()+t.slice(1));
}
function zoomFiche(){
  var a=articleChoisi(),u=_photoArticle(a),h=document.getElementById("res-emoji");
  if(u&&h&&h.getAttribute("data-article")){openPhotoZoom(u,curSel.name+" · "+libelleArticle(a));return;}
  openDrinkZoom();
}
function choisirArticle(k){
  if(!window.curSel)return;
  _artVise=null;_artChoisi=k?{id:curSel.id,k:k,code:null}:null;
  _peindreFormat(curSel);
  try{var n=document.getElementById("drink-nutri");if(n)n.innerHTML=nutriHTML(curSel);}catch(e){}
  renderStoreList();
  playSound("pop");
}

/* ── LA FEUILLE DES FORMATS ── */
var _ART_SOURCES={verifie:"Vérifié par Magofeed",off:"D'après Open Food Facts, pas encore vérifié",catalogue:"Connu du catalogue, sans code-barres"};
function ouvrirFormats(){
  if(!window.curSel)return;
  var ov=msgFeuille("fmt-feuille",'<div class="claim-title">'+sanitize(desechapper(curSel.name))+'</div><div id="fmt-corps"></div>');
  if(!ov)return;
  ov.querySelector(".claim-cancel").textContent=tr("Fermer");
  ov.querySelector("#fmt-corps").addEventListener("click",function(e){
    var b=e.target.closest("[data-k]");if(!b)return;
    var k=b.getAttribute("data-k"),a=articleChoisi();
    choisirArticle(a&&a.k===k&&!(_artChoisi&&_artChoisi.code)?"":k);
    _peindreFeuille();
  });
  _peindreFeuille();
}
function _peindreFeuille(){
  var h=document.getElementById("fmt-corps");if(!h)return;
  var l=articlesDe(curSel),a=articleChoisi(),photo=_photoArticle(a),html="";
  if(a){
    var codes=_artChoisi.code?[_artChoisi.code]:a.codes,vus=magasinsAvecArticle(a).length;
    html+='<div class="fmt-carte"><div class="fmt-photo">'+(photo?'<span class="fmt-attend">'+_dessinRayon(_rayonArticle(a),30)+'</span><img src="'+attr(offTaille(photo,200))+'" alt=""'+imgOFF(photo)+' onload="photoArticleVenue(this)" data-vt-filet="1" onerror="photoArticlePerdue(this)">':_dessinRayon(_rayonArticle(a),30))+'</div>'+
      '<div class="fmt-dit"><b>'+sanitize(libelleArticle(a))+'</b>'+
      '<span>'+tr(_ART_SOURCES[a.src]||_ART_SOURCES.off)+'</span>'+
      (codes.length?'<span class="fmt-code">'+sanitize(codes[0])+(codes.length>1?" "+trh("et {n} autre(s)",{n:codes.length-1}):"")+'</span>':"")+
      '<span>'+(vus?trh("Vu en magasin : {n}",{n:vus}):tr("Aucun magasin signalé pour ce format"))+'</span></div></div>';
  }else html+='<div class="fmt-aide">'+tr("Choisis un format pour voir sa photo et où il a été vu.")+'</div>';
  _ART_ORDRE.forEach(function(r){
    var g=l.filter(function(x){return _rayonArticle(x)===r&&(!x.flou||(a&&a.k===x.k));});
    if(!g.length)return;
    html+='<div class="fmt-rayon"><div class="fmt-ico">'+_dessinRayon(r,26)+'</div><div class="fmt-liste"><div class="fmt-nom">'+_nomRayon(r)+'</div><div class="fmt-vols">'+
      g.map(function(x){
        var on=!!(a&&a.k===x.k),v=r==="pack"?x.lot+" × "+(_volumeArticle(x)||"?"):(_volumeArticle(x)||tr("Contenance à préciser"));
        return '<button type="button" class="fmt-vol'+(on?" on":"")+'" data-k="'+attr(x.k)+'" aria-pressed="'+on+'" aria-label="'+attr(libelleArticle(x))+'">'+sanitize(v)+(x.src==="verifie"?'<i aria-hidden="true">✓</i>':"")+'</button>';
      }).join("")+'</div></div></div>';
  });
  var flous=l.filter(function(x){return x.flou;}).reduce(function(n,x){return n+x.codes.length;},0);
  if(flous)html+='<div class="fmt-aide">'+trh("Codes-barres dont l'emballage reste à préciser : {n}",{n:flous})+'</div>';
  h.innerHTML=html;
}

/* ── OU A-T-ON VU CE FORMAT ? ──
   articlesVus.{boisson}.{code} = heure. Seul un scan l'ecrit : le code a ete lu
   sur l'article. Les signalements d'avant n'en ont pas, et l'app le dit au lieu
   de leur en preter un. Une rupture plus recente annule. */
function articleVuChez(s,did,a){
  var m=s&&s.articlesVus&&s.articlesVus[did];if(!m||!a)return 0;
  var t=0;a.codes.forEach(function(c){t=Math.max(t,Number(m[codeNu(c)])||0);});
  return t>(Number(s.absentAt&&s.absentAt[did])||0)?t:0;
}
function magasinsAvecArticle(a){
  return window.curSel?(STORES||[]).filter(function(s){return articleVuChez(s,curSel.id,a)&&magasinALaBoisson(s,curSel.id);}):[];
}
function noterArticleVu(s,did,code){
  var k=codeNu(code);if(!s||!k||did==null)return;
  if(!s.articlesVus)s.articlesVus={};if(!s.articlesVus[did])s.articlesVus[did]={};
  s.articlesVus[did][k]=Math.floor(Date.now()/3600000)*3600000;
}
/* Le code ne part avec le signalement que s'il designe bien cette boisson. */
function codePourSignalement(ctx){
  if(!ctx||ctx.drinkId==null||!ctx.code)return null;
  var d=drinkForBarcode(ctx.code);
  return d&&Number(d.id)===Number(ctx.drinkId)?codeNu(ctx.code):null;
}
function formatDispoHTML(){
  var a=articleChoisi();if(!a||articlesDe(curSel).length<2&&!magasinsAvecArticle(a).length)return "";
  var n=magasinsAvecArticle(a).length;
  return '<div class="fmt-dispo"><span class="fmt-dispo-i">'+_dessinRayon(_rayonArticle(a),20)+'</span><span><b>'+sanitize(libelleArticle(a))+'</b> — '+
    (n?trh("Vu en magasin : {n}",{n:n}):tr("aucun magasin signalé pour ce format. La liste ci-dessous concerne la boisson, tous formats confondus."))+'</span></div>';
}
function formatVuHTML(s){
  var a=articleChoisi(),t=a?articleVuChez(s,curSel.id,a):0;
  return t?'<span class="fmt-vu">'+_dessinRayon(_rayonArticle(a),13)+sanitize(libelleArticle(a)+" · "+jourGrossier(t))+'</span>':"";
}

/* ── CHERCHER UN FORMAT ── « coca 33cl », « fanta bouteille verre », « oasis pack ». */
function lireFormatCherche(q){
  var t=" "+String(q||"").toLowerCase().replace(/,/g,".").replace(/\s+/g," ")+" ",f={},m;
  if((m=t.match(/ (?:x ?(\d+)|(\d+) ?[x×*]) ?(?=\d|\s)/))){f.lot=Number(m[1]||m[2]);t=t.replace(m[0],"  ");}
  if((m=t.match(/ (\d+(?:\.\d+)?) ?(ml|cl|dl|l|litres?|liters?) /))){
    var v=Number(m[1]);f.cl=Math.round((m[2]==="ml"?v/10:m[2]==="cl"?v:m[2]==="dl"?v*10:v*100)*10)/10;t=t.replace(m[0],"  ");
  }
  [[/ (canettes?|cannettes?|blikje|blik|lattina) /,"canette"],[/ (?:bouteilles? )?(?:en )?(?:plastique|pet) /,"bouteille plastique"],[/ (?:bouteilles? )(?:en )?verre /,"bouteille verre"],
   [/ (bouteilles?|bottle|flesje|fles) /,"bouteille"],[/ (briques?|briquettes?|tetra) /,"brique"],[/ (gourdes?) /,"gourde"]].some(function(r){
    if(!r[0].test(t))return false;f.type=r[1];t=t.replace(r[0],"  ");return true;
  });
  if(/ (packs?|multipacks?) /.test(t)&&!f.lot){f.lot=-1;t=t.replace(/ (packs?|multipacks?) /,"  ");}
  if(!f.type&&!f.cl&&!f.lot)return null;
  f.reste=t.replace(/\s+/g," ").trim();
  return f;
}
function repondAuFormat(a,f){
  if(f.type&&a.type!==f.type&&!(f.type==="bouteille"&&/^bouteille/.test(a.type||"")))return false;
  if(f.cl&&!(a.cl&&Math.abs(a.cl-f.cl)<=1))return false;
  if(f.lot)return f.lot<0?a.lot>1:a.lot===f.lot;
  return !(a.lot>1&&(f.type||f.cl));
}
function articleCherche(d,f){return f?articlesDe(d).find(function(a){return repondAuFormat(a,f);})||null:null;}
/* Ce que la recherche doit faire de la saisie. Un « format » que personne ne
   porte (« 7up l ») n'en est pas un : on cherche le texte tel quel. */
var _rechFmt=null;
function preparerRecherche(q,base){
  _rechFmt=null;
  var f=lireFormatCherche(q);if(!f||!window.ARTICLES_OFF)return {q:q,base:base};
  var avec=base.filter(function(d){return articleCherche(d,f);});
  if(!avec.length)return {q:q,base:base};
  var r=normTxt(f.reste);
  if(r&&!avec.some(function(d){return fuzzyHit(d.name,r)||fuzzyHit(d.brand,r)||aliasTouche(d,r)||fuzzyIncludes(f.reste,null,formesFiche(d).cadre);}))
    return {q:f.reste,base:base,rate:f};
  _rechFmt=f;
  return {q:f.reste,base:avec};
}
function suffixeFormat(d){var a=articleCherche(d,_rechFmt);return a?" · "+sanitize(libelleArticle(a)):"";}
function bandeauFormat(r){
  if(!r.rate)return null;
  var b=document.createElement("div");b.className="fmt-aide";
  b.textContent=trh("« {f} » : format pas encore connu pour cette recherche. Voici la boisson.",{f:libelleArticle({type:r.rate.type,cl:r.rate.cl,lot:r.rate.lot>1?r.rate.lot:0})});
  return b;
}
(window.__magoTranches=window.__magoTranches||{})[String((document.currentScript||{}).src||"").replace(/^.*\/app\//,"").replace(/\.js.*$/,"")||"?"]=true;
