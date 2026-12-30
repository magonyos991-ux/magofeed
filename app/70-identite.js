/* © 2026 Magofeed — Tous droits réservés / All rights reserved.
   Titulaire des droits (mention légale) : Ilias Benabdellah. */
/* L'IDENTITE (30/12/2026, plan valide par Ilias).
   Trois choses distinctes, qui n'en faisaient qu'une :
     - l'UID Firebase : la reference de tout (amis, messages, points). Invisible ;
     - le NOM : libre, modifiable, peut avoir des homonymes ;
     - l'@IDENTIFIANT : unique, garanti par la base (regle /identifiants), sert a
       se trouver. Un changement par mois.
   Et un principe : une amitie ou un message demandent un compte. Une session
   anonyme ne vit que dans la memoire d'une icone ; le pere d'Ilias a perdu la
   sienne en reinstallant l'app. Explorer et contribuer restent sans compte. */
var _monId=null,_monIdLe=0;
function idPropre(t,enCours){var v=normTxt(String(t||"")).replace(/^@/,"").replace(/[\s.\-']+/g,"_").replace(/[^a-z0-9_]/g,"").replace(/^[^a-z]+/,"").replace(/_+/g,"_").slice(0,20);return enCours?v:v.replace(/_$/,"");}
/* « Phenix Magnetique 120 » : un nom tire au sort, a ne pas proposer comme un choix. */
function pseudoAuto(n){return !n||n==="Explorateur"||(/^\S+ \S+ \d{3}$/.test(n)&&localStorage.getItem("magoPseudoChoisi")!=="1");}
/* Le meme jugement que la regle Firestore : refuser ici evite un refus muet. */
function nomOfficiel(n){
  n=String(n||"").toLowerCase();
  return /m[a4@]g[o0][^a-z0-9]*f[e3][^a-z0-9]*[e3][^a-z0-9]*d|magonyos/.test(n)||/^(admin|administrateur|administrator|moderateur|modérateur|moderator|support|officiel|official)([^a-z].*)?$/.test(n);
}
function compteDurable(){return !window.fbCompteReel||!!window.fbCompteReel();}
/* Rend true quand le geste demande un compte et qu'il n'y en a pas : la feuille
   l'explique, et rien n'est parti. */
function besoinCompte(){
  if(compteDurable())return false;
  var natif=typeof pushNatif==="function"&&pushNatif();
  var ov=msgFeuille("besoin-compte",'<div class="claim-title">'+tr("Il te faut un compte pour ça")+'</div>'+
    '<div style="font-size:13.5px;line-height:1.55;color:var(--s2);margin-bottom:14px">'+tr("Ton compte garde tes amis et tes messages si tu changes de téléphone ou réinstalles l'app. Tes points d'ici restent à toi.")+'</div>'+
    (natif?"":'<button class="msg-opt" data-k="google"><span class="msg-opt-t">'+tr("Continuer avec Google")+'</span></button>')+
    '<button class="msg-opt" data-k="up"><span class="msg-opt-t">'+tr("Créer un compte avec mon e-mail")+'</span></button>'+
    '<button class="msg-opt" data-k="in"><span class="msg-opt-t">'+tr("J'ai déjà un compte")+'</span></button>');
  if(ov)ov.querySelectorAll(".msg-opt").forEach(function(b){b.onclick=function(){
    var k=b.getAttribute("data-k");ov.fermer();
    if(k==="google")signInGoogle();else openAuthSheet(k);
  };});
  return true;
}
/* On quitte une session anonyme pour un compte QUI EXISTE DEJA. Favoris, gouts
   et scans suivent (fbSynchroPerso) ; les points, eux, sont au serveur sous
   l'ancien uid. On le dit avant, et la personne choisit. */
window.magoAvantBascule=function(){
  var pts=0;try{pts=ptsNets()||0;}catch(e){}
  if(!pts)return Promise.resolve(true);
  return new Promise(function(res){
    var ov=msgFeuille("avant-bascule",'<div class="claim-title">'+tr("Ce compte existe déjà")+'</div>'+
      '<div style="font-size:13.5px;line-height:1.55;color:var(--s2);margin-bottom:14px">'+trh("Tu vas le retrouver avec ses points et ses amis. Tes favoris, goûts et scans d'ici le rejoignent, mais pas tes {n} points gagnés sans compte.",{n:pts})+'</div>'+
      '<button class="claim-send" data-k="oui" style="background:var(--s1);color:var(--app-bg)">'+tr("Retrouver mon compte")+'</button>');
    if(!ov){res(true);return;}
    var dit=false,fin=function(v){if(!dit){dit=true;res(v);}};
    ov.querySelector("[data-k=oui]").onclick=function(){fin(true);ov.fermer();};
    ov.addEventListener("keydown",function(e){if(e.key==="Escape")fin(false);});
    ov.addEventListener("click",function(e){if(e.target===ov||(e.target.closest&&e.target.closest("[data-close]")))fin(false);});
  });
};
/* La ligne sous mon nom, dans le profil. */
function majIdentite(){
  var nom=document.getElementById("profile-name-display");if(!nom||!nom.parentNode)return;
  var l=document.getElementById("profile-identifiant");
  if(!l){
    l=document.createElement("button");l.id="profile-identifiant";l.className="id-ligne";l.type="button";
    nom.parentNode.insertBefore(l,nom.nextSibling);
    l.onclick=function(){if(!besoinCompte())ouvrirIdentite();};
  }
  l.textContent=_monId?"@"+_monId:(compteDurable()?tr("Choisis ton @identifiant"):tr("Crée ton compte pour ne rien perdre"));
  l.classList.toggle("a-faire",!_monId);
}
window.addEventListener("fbUserStatsLoaded",function(e){
  var d=(e&&e.detail)||{};_monId=d.identifiant||null;_monIdLe=msgMs(d.identifiantLe)||0;
  try{majIdentite();}catch(err){}
});
window.addEventListener("fbAuthChanged",function(){setTimeout(function(){try{majIdentite();}catch(e){}},0);});
/* Juste apres une connexion : le moment ou choisir un nom a un sens. */
function apresConnexion(){setTimeout(function(){
  if(compteDurable()&&!_monId)ouvrirIdentite();
},1800);}
function ouvrirIdentite(){
  var ov=msgFeuille("identite",'<div class="claim-title">'+tr("Ton identité")+'</div>'+
    '<label class="claim-lab" for="id-nom">'+tr("Ton nom")+'</label>'+
    '<div style="display:flex;gap:8px"><input class="claim-in id-in" id="id-nom" maxlength="24" autocomplete="nickname" placeholder="'+attr(tr("Ton prénom ou un surnom"))+'">'+
      '<button type="button" class="id-idee" id="id-idee">'+tr("Une idée")+'</button></div>'+
    '<label class="claim-lab" for="id-h">'+tr("Ton @identifiant, unique")+'</label>'+
    '<div class="id-boite"><span aria-hidden="true">@</span><input class="claim-in id-in" id="id-h" maxlength="20" autocapitalize="none" autocorrect="off" spellcheck="false" autocomplete="off"></div>'+
    '<div id="id-etat" class="id-etat" role="status" aria-live="polite"></div>'+
    '<button class="claim-send" id="id-ok" style="background:var(--s1);color:var(--app-bg)">'+tr("Enregistrer")+'</button>');
  if(!ov)return;
  var nom=ov.querySelector("#id-nom"),h=ov.querySelector("#id-h"),etat=ov.querySelector("#id-etat"),ok=ov.querySelector("#id-ok");
  var touche=!!_monId,tour=0,libre=!!_monId,durable=compteDurable();
  var bloqueJusque=_monId&&_monIdLe?_monIdLe+30*86400000:0;
  nom.value=!_monId&&pseudoAuto(userPseudo)?"":userPseudo;
  h.value=_monId||"";
  function dire(t,k){etat.textContent=t||"";etat.className="id-etat"+(k?" "+k:"");}
  if(!durable){h.disabled=true;dire(tr("Connecte-toi pour réserver ton @identifiant."));}
  else if(bloqueJusque>Date.now()){h.disabled=true;dire(trh("Tu pourras le changer à partir du {d}.",{d:new Date(bloqueJusque).toLocaleDateString(curLang||"fr")}));}
  function verifier(){
    var v=h.value,n=++tour;libre=false;
    if(h.disabled){libre=true;return;}
    if(!v){dire(tr("3 à 20 lettres, chiffres ou _."));return;}
    if(v===_monId){libre=true;dire("");return;}
    if(v.length<3){dire(tr("3 à 20 lettres, chiffres ou _."));return;}
    if(nomOfficiel(v)&&!isAdmin){dire(tr("Ce nom est réservé à l'équipe Magofeed."),"ko");return;}
    dire(tr("On vérifie…"));
    setTimeout(function(){
      if(n!==tour||!window.fbIdentifiantPris)return;
      window.fbIdentifiantPris(v).then(function(p){
        if(n!==tour)return;
        libre=!p;dire(p?trh("@{h} est déjà pris.",{h:v}):trh("@{h} est libre.",{h:v}),p?"ko":"ok");
      }).catch(function(){if(n===tour)dire(tr("Pas de connexion — réessaie."),"ko");});
    },300);
  }
  nom.oninput=function(){if(!touche&&!h.disabled){h.value=idPropre(nom.value);verifier();}};
  h.oninput=function(){touche=true;h.value=idPropre(h.value,true);verifier();};
  ov.querySelector("#id-idee").onclick=function(){nom.value=generatePseudo();nom.oninput();try{playSound("pop");}catch(e){}};
  if(nom.value)nom.oninput();
  ok.onclick=function(){
    var n=pseudoPropre(nom.value),v=h.disabled?"":h.value;
    if(n.length<2){dire(tr("Deux lettres au minimum"),"ko");nom.focus();return;}
    if(nomOfficiel(n)&&!isAdmin&&n!==userPseudo){dire(tr("Ce nom est réservé à l'équipe Magofeed."),"ko");return;}
    if(v&&v!==_monId&&!libre){verifier();return;}
    ok.disabled=true;
    var suite=(v&&v!==_monId)?window.fbPrendreIdentifiant(v,n):Promise.resolve({ok:true});
    suite.then(function(r){
      ok.disabled=false;
      if(!r||!r.ok){dire(r&&r.reason==="pris"?trh("@{h} est déjà pris.",{h:v}):tr("Impossible pour le moment"),"ko");return;}
      if(v&&v!==_monId){_monId=v;_monIdLe=Date.now();}
      userPseudo=n;try{localStorage.setItem("magopseudo",n);localStorage.setItem("magoPseudoChoisi","1");}catch(e){}
      applyPseudoDisplays();majIdentite();
      if(window.fbSyncUserStats)window.fbSyncUserStats(userStats);
      ov.fermer();toast(tr("C'est enregistré"));try{playSound("win");}catch(e){}
    });
  };
}
(window.__magoTranches=window.__magoTranches||{})[String((document.currentScript||{}).src||"").replace(/^.*\/app\//,"").replace(/\.js.*$/,"")||"?"]=true;
