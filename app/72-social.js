/* © 2026 Magofeed — Tous droits réservés / All rights reserved.
   Titulaire des droits (mention légale) : Ilias Benabdellah. */
/* SE TROUVER ET S'ENVOYER (30/12/2026) : QR code, lien d'ami, boisson seule.
   Le QR se scanne DEPUIS Magofeed : sur iPhone, l'appareil photo ouvrirait le
   lien dans Safari, ou la personne n'est pas connectee.
   Les deux bibliotheques ne sont chargees qu'a l'usage (data/lib/). */
var _libs={};
function chargerLib(nom){
  return _libs[nom]||(_libs[nom]=new Promise(function(ok,non){
    var s=document.createElement("script");s.src="data/lib/"+nom+".js";s.onload=ok;
    s.onerror=function(){_libs[nom]=null;s.remove();non(new Error("offline"));};
    document.head.appendChild(s);
  }));
}
function lienAmi(){return shareBaseURL()+"#a="+_monId;}
/* Rend l'identifiant porte par un lien ou un QR code, ou null. */
function idDuLien(t){var m=/[#&?]a=([a-z][a-z0-9_]{2,19})(?![a-z0-9_])/.exec(String(t||""));return m?m[1]:null;}
function sansIdentifiant(){
  if(besoinCompte())return true;
  if(!_monId){ouvrirIdentite();return true;}
  return false;
}
function monQR(){
  if(sansIdentifiant())return;
  chargerLib("qrcode").then(function(){
    var q=window.qrcode(0,"M");q.addData(lienAmi());q.make();
    var n=q.getModuleCount(),c="";
    for(var y=0;y<n;y++)for(var x=0;x<n;x++)if(q.isDark(y,x))c+="M"+(x+4)+" "+(y+4)+"h1v1h-1z";
    var ov=msgFeuille("mon-qr",'<div class="claim-title" style="text-align:center">@'+sanitize(_monId)+'</div>'+
      /* Noir sur blanc quel que soit le theme : un QR inverse ne se lit pas partout. */
      '<svg id="qr-svg" viewBox="0 0 '+(n+8)+' '+(n+8)+'" role="img" aria-label="'+attr(tr("Mon QR code"))+'" shape-rendering="crispEdges"><path fill="#fff" d="M0 0h'+(n+8)+'v'+(n+8)+'H0z"/><path fill="#000" d="'+c+'"/></svg>'+
      '<div style="font-size:13.5px;line-height:1.5;color:var(--s2);text-align:center;margin:12px 0 16px">'+tr("Ton ami le scanne depuis Magofeed : Profil, Mes amis, Scanner un code.")+'</div>'+
      '<button class="claim-send" id="qr-lien" style="background:var(--s1);color:var(--app-bg)">'+tr("Envoyer mon lien")+'</button>');
    if(ov)ov.querySelector("#qr-lien").onclick=partagerMonLien;
  }).catch(function(){msgErreurToast("offline");});
}
function partagerMonLien(){
  var t=trh("Ajoute-moi sur Magofeed : @{h}",{h:_monId}),u=lienAmi();
  if(navigator.share){navigator.share({title:"Magofeed",text:t,url:u}).catch(function(){});return;}
  Promise.resolve(navigator.clipboard?navigator.clipboard.writeText(t+"\n"+u):Promise.reject())
    .then(function(){toast(tr("Copié — colle-le dans ton message"));})
    .catch(function(){prompt(tr("Copie et envoie :"),u);});
}
/* D'un identifiant a la fiche publique, ou se trouve le bouton Ajouter. */
function ouvrirParIdentifiant(h){
  if(h===_monId){toast(tr("C'est ton propre code"));return Promise.resolve(false);}
  if(!window.fbUidDe){msgErreurToast("offline");return Promise.resolve(false);}
  return window.fbUidDe(h).then(function(uid){
    if(!uid){toast(tr("Personne ne porte cet identifiant."));return false;}
    if(uid===msgMe()){toast(tr("C'est ton propre code"));return false;}
    amisVoirProfil(uid);return true;
  }).catch(function(){msgErreurToast("offline");return false;});
}
function scannerAmi(){
  if(!navigator.mediaDevices||!navigator.mediaDevices.getUserMedia){toast(_tr("camUnavailable"));return;}
  var ov=msgFeuille("scan-ami",'<div class="claim-title">'+tr("Vise le QR code de ton ami")+'</div>'+
    '<div class="qr-cam"><video playsinline muted autoplay></video></div><div class="id-etat" role="status" aria-live="polite" style="text-align:center;margin-top:10px"></div>');
  if(!ov)return;
  var v=ov.querySelector("video"),etat=ov.querySelector(".id-etat"),flux=null,fini=false;
  var arreter=function(){fini=true;if(flux)flux.getTracks().forEach(function(t){t.stop();});flux=null;};
  Promise.all([chargerLib("jsqr"),navigator.mediaDevices.getUserMedia({video:{facingMode:"environment"}}).then(function(f){flux=f;})]).then(function(){
    v.srcObject=flux;var jeu=v.play();if(jeu&&jeu.catch)jeu.catch(function(){});
    var c=document.createElement("canvas"),x=c.getContext("2d",{willReadFrequently:true});
    var lire=function(){
      if(fini)return;
      /* Feuille fermee (Annuler, Echap, fond), ou app passee derriere : la camera s'eteint. */
      if(!ov.isConnected||!ov.classList.contains("in")||document.hidden){arreter();if(ov.isConnected)ov.fermer();return;}
      if(v.videoWidth){
        var e=Math.min(1,640/Math.max(v.videoWidth,v.videoHeight));
        c.width=Math.round(v.videoWidth*e);c.height=Math.round(v.videoHeight*e);
        x.drawImage(v,0,0,c.width,c.height);
        var r=window.jsQR(x.getImageData(0,0,c.width,c.height).data,c.width,c.height,{inversionAttempts:"dontInvert"});
        if(r&&r.data){
          var h=idDuLien(r.data);
          if(h){arreter();ov.fermer();try{playSound("win");}catch(err){}ouvrirParIdentifiant(h);return;}
          etat.textContent=tr("Ce QR code n'est pas un profil Magofeed.");
        }
      }
      setTimeout(lire,180);
    };
    setTimeout(lire,300);   // pas avant l'ouverture de la feuille : on la croirait deja fermee
  }).catch(function(e){
    arreter();
    etat.textContent=/NotAllowed|Permission/i.test(String(e&&e.name))?tr("Caméra refusée. Autorise-la dans les réglages du téléphone."):tr("Impossible pour le moment");
  });
}
/* ── Un lien d'ami vient d'etre ouvert ── on attend la session et la fin de
   l'accueil : ouvrir un profil derriere un ecran de bienvenue serait invisible. */
function suivreLienAmi(){
  var h=idDuLien(location.hash);if(!h)return;
  try{history.replaceState(null,"",location.pathname+location.search);}catch(e){}
  var n=0,t=setInterval(function(){
    if(++n>600){clearInterval(t);return;}
    if(!window._fbUser||!window.fbUidDe||localStorage.getItem("magoob")!=="1")return;
    clearInterval(t);ouvrirParIdentifiant(h);
  },500);
}
window.addEventListener("hashchange",suivreLienAmi);
suivreLienAmi();
/* ── Une boisson a un ami, sans magasin ── meme feuille que pour un magasin. */
function carteBoisson(d){return {type:"spot",drinkId:d.id,drinkName:String(d.name||"").slice(0,60)};}
function partagerBoisson(d){
  d=d||curSel;if(!d)return;
  if(!msgAmisPourPartage().length){shareDrink(d);return;}
  feuillePartage(tr("Envoyer cette boisson"),d.name,function(){return carteBoisson(d);},function(){shareDrink(d);});
}
(window.__magoTranches=window.__magoTranches||{})[String((document.currentScript||{}).src||"").replace(/^.*\/app\//,"").replace(/\.js.*$/,"")||"?"]=true;
