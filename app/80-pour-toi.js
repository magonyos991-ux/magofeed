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
    if(p)sc+=1.5;                                   /* disponible près de toi : devant */
    cand.push({d:d,sc:sc,raison:best,proche:p});
  });
  cand.sort(function(a,b){return b.sc-a.sc||Number(a.d.id)-Number(b.d.id);});
  var out=[],parMarque={};
  cand.forEach(function(c){
    if(out.length>=POUR_TOI_MAX)return;
    var mq=String(c.d.brand||"").toLowerCase();
    if((parMarque[mq]||0)>=2)return;               /* pas huit fois la même marque */
    parMarque[mq]=(parMarque[mq]||0)+1;out.push(c);
  });
  return{assez:true,signaux:signaux,liste:out};
}

/* ── l'écran : une carte « zone-card » sous « Près de toi maintenant » ── */
function pourToiContexte(){
  var scans=[],recos=[];
  (window.scanHist||[]).forEach(function(e){
    var d=null;
    if(e.drinkId!=null)d=(DRINKS||[]).find(function(x){return Number(x.id)===Number(e.drinkId);});
    if(!d&&e.code&&window.drinkForBarcode)d=drinkForBarcode(e.code);
    if(d)scans.push(d.id);
  });
  try{recos=Object.keys(window.mesRecos||{});}catch(e){}
  var proches=(STORES||[]).filter(function(s){return typeof s.dist==="number"&&s.dist<=5000&&s.confirmations;}).sort(function(a,b){return a.dist-b.dist;});
  var posSure=(typeof userLat==="number"&&!!userLat&&!window._posProvisional);
  return{
    drinks:DRINKS||[],favorites:favorites||[],ratings:userRatings||{},scans:scans,recos:recos,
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
function pourToiCarteHTML(c){
  var d=c.d,nom=desechapper(d.name||"");
  var ligne2=c.proche
    ? trh("Vue chez {m}, à {d}",{m:c.proche.nom,d:nearbyDistLabel(c.proche.dist)})
    : pourToiRaisonTexte(c.raison);
  var vert=!!c.proche;
  var aria=nom+". "+pourToiRaisonTexte(c.raison)+(c.proche?". "+ligne2:"");
  return '<div role="button" tabindex="0" data-pour-toi="'+attr(String(d.id))+'" aria-label="'+attr(aria)+'" '+
    'style="flex-shrink:0;width:148px;min-height:44px;display:flex;flex-direction:column;gap:7px;padding:10px 10px 11px;border-radius:14px;border:1.5px solid var(--border);background:var(--app-bg);cursor:pointer;-webkit-tap-highlight-color:transparent">'+
    '<div style="display:flex;align-items:center;gap:8px">'+
      '<span aria-hidden="true" style="position:relative;width:40px;height:40px;border-radius:11px;flex-shrink:0;display:flex;align-items:center;justify-content:center;overflow:hidden;background:'+(d.light||"var(--bg3)")+'">'+drinkIconHTML(d)+'</span>'+
      '<span style="font-size:12px;font-weight:800;color:var(--s1);line-height:1.22;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden">'+sanitize(nom)+'</span>'+
    '</div>'+
    '<div style="font-size:11px;font-weight:700;color:'+(vert?"var(--ok-txt)":"var(--s2)")+';line-height:1.3;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden">'+sanitize(ligne2)+'</div>'+
  '</div>';
}
function renderPourToi(){
  var host=document.getElementById("pour-toi-card");if(!host)return;
  if(typeof curCat!=="undefined"&&curCat&&curCat!=="Tous"){host.style.display="none";host.innerHTML="";return;}
  var res=pourToiCalculer(pourToiContexte());
  host.style.display="";host.innerHTML="";
  var card=document.createElement("div");
  card.className="zone-card";
  card.style.cssText="background:var(--bg2);border:1.5px solid var(--border);border-radius:18px;padding:14px 16px 12px";
  var titre=document.createElement("div");
  titre.style.cssText="font-size:13px;font-weight:800;color:var(--s1);margin-bottom:"+(res.assez?"10px":"6px");
  titre.textContent=tr("Pour toi");
  card.appendChild(titre);
  if(!res.assez){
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
    rail.style.cssText="display:flex;gap:8px;overflow-x:auto;padding:2px 0 4px;margin:0 -2px 2px;scrollbar-width:none;-webkit-overflow-scrolling:touch";
    rail.innerHTML=res.liste.map(pourToiCarteHTML).join("");
    res.liste.forEach(function(c,i){
      var el=rail.children[i];if(!el)return;
      var ouvrir=function(){playSound("pop");pick(c.d);};
      el.onclick=ouvrir;
      el.onkeydown=function(ev){if(ev.key==="Enter"||ev.key===" "){ev.preventDefault();ouvrir();}};
    });
    card.appendChild(rail);
  }
  host.appendChild(card);
}
window.renderPourToi=renderPourToi;
window.pourToiCalculer=pourToiCalculer;
