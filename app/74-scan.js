/* © 2026 Magofeed — Tous droits réservés / All rights reserved.
   Titulaire des droits (mention légale) : Ilias Benabdellah. */
/* LE SCAN NE PERD RIEN ET N'INVENTE RIEN (31/12/2026, phase 1 de l'audit).
   Quatre memoires de cet appareil, toutes en plus des anciennes : une ancienne
   version de l'app les ignore et continue de marcher.
     magoLiensInfo   code -> {v,ts,type,cl} : lien confirme avec les regles d'aujourd'hui
     magoScansAttente  codes scannes sans reseau, a identifier plus tard
     magoSuggAttente   liens confirmes que le serveur n'a pas encore recus     */
var FORMATS_CONNUS={canette:1,bouteille:1,"bouteille verre":1,"bouteille plastique":1,brique:1,gourde:1};
/* Un format venu d'ailleurs : ce qu'on sait, ou rien. */
function formatPropre(f){
  if(!f)return null;
  var cl=Math.round(Number(f.cl)*10)/10,type=String(f.type||"").toLowerCase();
  if(type==="cannette")type="canette";
  if(!(cl>0&&cl<=3000))cl=null;
  if(!FORMATS_CONNUS[type])type=null;
  if(type==="canette"&&cl>100)type=null;      /* « canette 2 L » : l'un des deux est faux */
  if(!type&&!cl)return null;
  var o={};if(type)o.type=type;if(cl)o.cl=cl;
  if(f.img)o.img=f.img;
  if(f.code)o.code=String(f.code);if(f.lot>1)o.lot=Number(f.lot);
  return o;
}
/* A un centilitre pres : 355 ml s'ecrit 35,5 ici et 36 ailleurs. */
function memeFormat(a,b){return (!a.type||!b.type||a.type===b.type)&&(a.cl&&b.cl?Math.abs(a.cl-b.cl)<=1:a.cl===b.cl);}
function ajouterFormat(d,f){
  f=formatPropre(f);if(!d||!f)return false;
  if(!d.formats)d.formats=[];
  if(d.formats.some(function(x){return memeFormat(x,f);}))return false;
  d.formats.push(f);return true;
}
function libelleFormat(f){
  if(!f||(!f.type&&!f.cl))return tr("Format à confirmer");
  var t={canette:tr("Canette"),bouteille:tr("Bouteille"),"bouteille verre":tr("Bouteille"),"bouteille plastique":tr("Bouteille"),brique:tr("Brique"),gourde:tr("Gourde")}[String(f.type||"").toLowerCase()]||"";
  var v=f.cl?(f.cl>=100?String(f.cl/100).replace(".",curLang==="en"?".":",")+" L":String(f.cl).replace(".",curLang==="en"?".":",")+" cl"):"";
  return (t+" "+v).trim();
}

/* ── LES LIENS POSES AVANT LE 29/12 ── l'ancien rapprochement prenait une
   canette Coca-Cola pour « Cola », et le telephone le retenait a vie. On n'en
   efface aucun : on repose la question une fois, au prochain scan. */
function liensInfo(){return lireJSON("magoLiensInfo",{});}
function lienConfirme(code,fmt){
  var l=liensInfo(),f=formatPropre(fmt)||{};
  l[codeNu(code)]={v:2,ts:Date.now(),type:f.type||null,cl:f.cl||null};
  ecrire("magoLiensInfo",l);
  if(fmt&&(f.type||f.cl||fmt.img))garderArticle(code,{type:f.type,cl:f.cl,lot:fmt.lot,img:fmt.img});
}
function codeAuCatalogue(code){
  return (DRINKS||[]).some(function(d){return !(d._codesPerso&&porteCode(d._codesPerso,code))&&porteVraiment(d,code);});
}
/* La boisson d'un vieux lien pas encore reverifie, ou null. */
function vieuxLien(code){
  var liens=ownLinks(),k=cleCode(liens,code);
  if(k==null||liensInfo()[codeNu(code)]||codeAuCatalogue(code)||barcodeDisavowed(code,liens[k]))return null;
  var id=_fusionVers(liens[k]);
  return DRINKS.find(function(x){return Number(x.id)===Number(id);})||null;
}
/* Une ligne du journal dont la boisson n'a jamais ete confirmee. */
function scanAVerifier(e){
  if(!e||e.code==null||liensInfo()[codeNu(e.code)]||codeAuCatalogue(e.code))return false;
  return cleCode(ownLinks(),e.code)!=null||e.src==="format"||CODES_ECARTES[codeNu(e.code)]!=null;
}
function rappelVieuxLien(ancien,code,res){
  if(!ancien||!res||document.getElementById("scan-vieux-lien"))return;
  var b=document.createElement("div");
  b.id="scan-vieux-lien";b.className="scan-injected";
  b.style.cssText="margin-top:10px;padding:11px 13px;border-radius:13px;background:var(--bg2);border:1.5px solid var(--border);text-align:center";
  b.innerHTML='<div style="font-size:12.5px;font-weight:700;color:var(--s1);line-height:1.45">'+trh("Avant, ce code était relié à « {b} ».",{b:ancien.name})+'</div>'+
    '<button type="button" style="margin-top:8px;min-height:44px;padding:0 16px;border-radius:12px;border:1.5px solid var(--border);background:var(--app-bg);color:var(--s1);font-size:12.5px;font-weight:800;font-family:inherit;cursor:pointer">'+trh("Oui, c'est bien {b}",{b:ancien.name})+'</button>';
  b.querySelector("button").onclick=function(){confirmFamilyFormat(ancien,code,null);resoudreCode(code);};
  /* Sous les vraies reponses : l'ancien lien est une issue, pas la suggestion. */
  var non=document.getElementById("scan-not-family");
  if(non&&non.style.display!=="none"){b.style.margin="10px 20px 0";non.parentNode.insertBefore(b,non.nextSibling);}
  else res.appendChild(b);
}

/* ── SANS RESEAU, LE CODE EST GARDE ── */
var SCANS_ATTENTE="magoScansAttente",_attenteEnCours=null;
function garderScan(code){
  var l=lireJSON(SCANS_ATTENTE,{});l[codeNu(code)]={code:String(code),ts:Date.now()};
  ecrire(SCANS_ATTENTE,l);
  var e=findCachedScan(code);
  if(e)recordScan(code,e.name,e.brand,e.cat,e.src,e.drinkId);
  else recordScan(code,"Produit "+code,"","","attente");
}
function _oublierAttente(cle,code){var l=lireJSON(code,{});delete l[cle];ecrire(code,l);}
/* On NOMME ce qu'on a retrouve, on ne relie rien : relier reste un geste. */
function identifierScansGardes(){
  if(_attenteEnCours)return _attenteEnCours;
  var cles=Object.keys(lireJSON(SCANS_ATTENTE,{})).slice(0,20),n=0;
  if(!cles.length||navigator.onLine===false)return Promise.resolve(0);
  function un(){
    var k=cles.shift();if(!k)return n;
    var e=lireJSON(SCANS_ATTENTE,{})[k];if(!e)return un();
    var d=drinkForBarcode(e.code);
    if(d){patchScanEntry(e.code,{name:d.name,brand:d.brand,cat:d.cat,src:"catalog",drinkId:d.id});_oublierAttente(k,SCANS_ATTENTE);n++;return un();}
    return fetchOFFProduct(e.code).then(function(j){
      _oublierAttente(k,SCANS_ATTENTE);
      var s=findCachedScan(e.code);
      if(j&&j.status===1&&s&&(s.src==="attente"||s.src==="inconnu")){
        var b=offBestProduct(j.product||{}),nat=natureProduit(j.product);
        if(nat!=="alcool")noterNature(e.code,nat);
        if(nat==="aliment"&&b)b.cat="Snacks";   /* hors catalogue : le journal le garde, rien ne le propose */
        if(b&&b.name){patchScanEntry(e.code,{name:b.name,brand:b.brand||"",cat:b.cat||""});n++;}
      }
      return un();
    },function(){return n;});                    /* toujours pas de reseau : on reviendra */
  }
  _attenteEnCours=Promise.resolve(un()).then(function(r){
    _attenteEnCours=null;
    if(r>0){renderScanHistory();toast(tr("Réseau retrouvé : tes scans gardés sont identifiés"));}
    return r;
  },function(){_attenteEnCours=null;return 0;});
  return _attenteEnCours;
}

/* ── UNE CONFIRMATION N'EST PLUS PERDUE SI L'ENVOI ECHOUE ── */
var SUGG_ATTENTE="magoSuggAttente",_suggVol={};
function envoyerSuggestion(id,nom,code,fmt){
  var l=lireJSON(SUGG_ATTENTE,{}),f=formatPropre(fmt)||{};
  l[String(code)]={id:id,nom:nom,type:f.type||null,cl:f.cl||null,ts:Date.now()};
  ecrire(SUGG_ATTENTE,l);
  viderSuggestions();
}
function viderSuggestions(){
  if(!window.fbAddFormatSuggestion||navigator.onLine===false)return;
  var l=lireJSON(SUGG_ATTENTE,{});
  Object.keys(l).slice(0,20).forEach(function(c){
    var s=l[c];if(_suggVol[c])return;_suggVol[c]=1;
    var fini=function(){delete _suggVol[c];_oublierAttente(c,SUGG_ATTENTE);};
    window.fbAddFormatSuggestion(s.id,s.nom,c,{type:s.type,cl:s.cl}).then(fini,function(e){
      /* Refus : quelqu'un a deja propose ce code. Recommencer n'y changerait rien. */
      if(/permission-denied|invalid-argument/.test(String(e&&e.code)))fini();
      else{delete _suggVol[c];console.warn("suggestion gardee:",e);}
    });
  });
}
function _reprises(){setTimeout(function(){try{identifierScansGardes();}catch(e){}try{viderSuggestions();}catch(e){}},2500);}
window.addEventListener("online",_reprises);
window.addEventListener("fbAuthChanged",function(e){if(e.detail)_reprises();});
document.addEventListener("visibilitychange",function(){if(!document.hidden)_reprises();});

/* ── CE QUE L'ADMINISTRATEUR VALIDE ARRIVE A TOUT LE MONDE ──────────────────
   Valider un code sur une boisson du catalogue de base ecrit une fiche serveur
   SANS NOM, et mergeCatalog jetait les fiches sans nom : 20 validations etaient
   dans ce cas le 31/12/2026. On les applique ici, sans toucher a la base.
   Un code deja porte par une autre boisson y reste : deux de ces validations
   visaient la mauvaise fiche. */
function appliquerFicheSansNom(r,codesConnus){
  var id=_fusionVers(r.docId!=null?r.docId:r.id);
  var d=DRINKS.find(function(x){return Number(x.id)===Number(id);});
  if(!d)return false;
  retirerCodes(d,r,codesConnus);
  var pris=0;
  (r.barcodes||[]).forEach(function(c){
    var k=codeNu(c);if(!k)return;
    if(codesConnus[k]&&codesConnus[k]!==d){pris++;return;}
    if(!d.barcodes)d.barcodes=[];
    if(indexCode(d.barcodes,c)===-1)d.barcodes.push(String(c));
    codesConnus[k]=d;
  });
  /* Le format accompagne le code : si le code etait mal range, lui aussi. */
  if(!pris)(r.formats||[]).forEach(function(f){ajouterFormat(d,f);});
  return true;
}
function retirerCodes(d,r,codesConnus){
  (r.barcodesRetires||[]).forEach(function(c){
    var i=indexCode(d.barcodes,c);
    if(i!==-1)d.barcodes.splice(i,1);
    if(codesConnus[codeNu(c)]===d)delete codesConnus[codeNu(c)];
  });
}
(window.__magoTranches=window.__magoTranches||{})[String((document.currentScript||{}).src||"").replace(/^.*\/app\//,"").replace(/\.js.*$/,"")||"?"]=true;
