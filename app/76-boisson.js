/* © 2026 Magofeed — Tous droits réservés / All rights reserved.
   Titulaire des droits (mention légale) : Ilias Benabdellah. */
/* MAGOFEED NE PARLE QUE DE BOISSONS SANS ALCOOL (01/01/2027, phase 2).
   Jusqu'ici l'alcool etait refuse, mais un paquet de biscuits passait : l'app
   « rappelait gentiment sa vocation » et laissait le bouton. Et le classement
   ne le voyait souvent meme pas, parce qu'Open Food Facts range les biscuits
   sous « plant-based-foods-AND-BEVERAGES ».

   Quatre reponses : boisson, aliment, alcool, inconnu.
     aliment / alcool  ne peuvent pas etre proposes ;
     inconnu           demande une declaration a la personne, et reste une
                       proposition : l'entree au catalogue repasse par ce test ;
     pas de reponse    (hors connexion) rien n'est cree, le scan est garde. */
var _TETE_BOISSON=/(^|-)(beverages?|drinks?|juices?|nectars?|waters|sodas?|colas?|teas|lemonades?|smoothies?|milkshakes?|tonic-water|shakes|kombuchas?|kefirs?|syrups?|milks|coffees|squashes|horchatas?|ayrans?|lassis?|buttermilks?|infusions?|cordials|refrescos?|bebidas?|zumos?|sucos?|succhi|bevande|sapjes|sappen|dranken|drankjes|frisdranken)$/;
var _DEBUT_BOISSON=/^(boissons?|jus|eaux?|nectars?|thes?-glaces?|limonades?|sirops?|laits?-vegetaux|getranke|getr\u00e4nke|s\u00e4fte|bebidas?|zumos?|sucos?|succhi|bevande|drank)(-|$)/;
/* Secs : a preparer, pas a boire (the en sachets, cafe moulu, cacao en poudre). */
var _SEC=/tea-bags|sachets|coffee-(beans|capsules|pods)|ground-coffee|instant-coffee|cafes?-(moulus?|en-grains)|(cocoa|chocolate|milk|drink|protein)-powders?|en-poudre|dehydrat|deshydrat|lyophilis|freeze-dried|infant|baby-milk|follow-on|maple-syrup|agave-syrup|corn-syrup|glucose-syrup|rice-syrup|date-syrup/;
/* Une boisson prete a boire, dite sans detour : elle l'emporte sur un « sec » mal pose. */
var _PRETE=/(^|-)(coffee-drinks|dairy-drinks|flavoured-milks|chocolate-milks|energy-drinks|iced-teas|sodas|colas|soft-drinks|juices|waters|smoothies|carbonated-drinks)$/;
var _TETE_ALIMENT=/(^|-)(snacks?|chips|crisps|popcorn|biscuits?|cookies|crackers|chocolates?|chocolats?|candies|bonbons?|confectioneries|cereals|mueslis|granolas|sauces?|soups?|soupes?|yogurts?|yoghurts?|yaourts?|cheeses|fromages?|pizzas?|desserts?|ice-creams|creams|creams?|nuts|legumes|meats?|viandes?|fish|fishes|seafood|breads?|pains|pastas?|pates|rices?|jams|preserves|marmalades|confitures?|spreads?|honeys|miels?|oils|huiles?|vinegars|condiments?|spices|salts|sugars|sucres|flours|farines|eggs|cakes|pastries|waffles|gaufres|bars|hams|sausages|meals|sandwiches|salads|pet-foods?|baby-foods?|compotes?|purees|dairy-desserts|butters|beurres?|margarines|tofu|chewing-gum|gums|chewing-gums)$/;
function natureCategories(tags){
  var bon=0,sec=0,prete=0,mange=0,yaourt=0;
  (tags||[]).forEach(function(t){
    t=String(t||"").toLowerCase().replace(/^[a-z]{2}:/,"").replace(/[\s_]+/g,"-");
    /* Ces rayons-la ne disent rien : « aliments et boissons », « laits liquides
       et en poudre », lait de coco (a boire ou a cuisiner), et les phrases
       « …-without-sugar-and-with-artificial-sweeteners ». */
    if(!t||/foods?-and-beverages|aliments-et-boissons|lebensmittel|liquid-and-powder|coconut-milks-and-creams|plant-based-creams/.test(t))return;
    t=t.replace(/-with(?:out)?-.*$/,"");
    if(_PRETE.test(t))prete=1;
    if(_SEC.test(t)){sec=1;return;}
    if(/drinkable|yogurt-drinks|yaourts-a-boire|drinking-yogurt/.test(t)||_TETE_BOISSON.test(t)||_DEBUT_BOISSON.test(t)){bon=1;return;}
    if(/yog?h?urts?$|yaourts?$/.test(t)){yaourt=1;return;}   /* un yaourt a boire porte aussi ce rayon-la */
    if(_TETE_ALIMENT.test(t))mange=1;
  });
  if(sec)return prete?"mele":"aliment";
  if(bon&&mange)return "mele";
  return bon?"boisson":(mange||yaourt?"aliment":"inconnu");
}
/* Le nom ne suffit qu'a refuser, et seulement quand il est sans equivoque. */
var _NOM_ALIMENT=/(^|[^a-z])(confitures?|biscuits?|cookies?|chips|crisps|pizzas?|spaghetti|macaroni|saucissons?|saucisses?|jambons?|fromages?|beurre|margarine|baguettes?|muesli|gaufres?|gaufrettes?|bonbons?|chewing[ -]?gums?|ketchup|mayonnaise|moutarde|huile d.olive|shampo\w*|dentifrice|lessive|savon|croquettes|pate a tartiner|tablettes? de chocolat|chocolat (?:noir|au lait) \d|glaces? vanille|nutella|kinder|haribo|pringles|doritos|oreo|m&m.?s)(?=[^a-z]|$)/;
var _NOM_BOISSON=/(^|[^a-z])(boissons?|drinks?|jus|juice|sap|laits?|milk|melk|thes?|tea|infusion|smoothie|shake|milkshake|sodas?|cola|eau|water|limonade|lemonade|nectar|sirop|kombucha|kefir|energy|frappe|latte|cappuccino|cacao a boire)(?=[^a-z]|$)/;
function nomAliment(nom){
  var t=normTxt(String(nom||""));
  return _NOM_ALIMENT.test(t)&&!_NOM_BOISSON.test(t);
}
function natureProduit(p){
  p=p||{};
  if(offIsAlcoholic(p))return "alcool";
  var n=natureCategories((p.categories_tags||[]).concat(p.categories_hierarchy||[]));
  if(n==="boisson"||n==="aliment")return n;
  return nomAliment((p.product_name_fr||"")+" "+(p.product_name||""))?"aliment":"inconnu";
}
/* Ce qu'Open Food Facts a deja repondu sur un code, garde sur l'appareil. */
var NATURES="magoNatures";
function noterNature(code,n){
  var l=lireJSON(NATURES,{}),k=codeNu(code);if(!k)return;
  delete l[k];l[k]=n;
  var c=Object.keys(l);if(c.length>300)c.slice(0,c.length-300).forEach(function(x){delete l[x];});
  ecrire(NATURES,l);
}
function natureConnue(code){return lireJSON(NATURES,{})[codeNu(code)]||null;}

function refusAliment(code,nom){
  /* Sur l'ecran de scan, le refus reste ecrit, et le bouton « Ajouter » s'en va. */
  if(code&&document.getElementById("s-scan").classList.contains("on"))ecranAliment(code,nom);
  toast(tr("Magofeed ne recense que les boissons sans alcool — produit non ajouté"));
  try{playSound("err");}catch(e){}
}
/* L'ecran de scan, quand ce n'est pas une boisson : plus de bouton pour l'ajouter. */
function ecranAliment(code,nom){
  var res=document.getElementById("scan-result"),btn=document.getElementById("scan-btn");
  if(!res||!btn)return;
  res.className="scan-result";
  res.innerHTML='<div style="text-align:center"><div style="font-size:14.5px;font-weight:800;color:var(--s1)">'+tr("Ce n'est pas une boisson")+'</div>'+
    (nom?'<div style="font-size:13px;font-weight:700;color:var(--s2);margin-top:3px">'+sanitize(nom)+'</div>':"")+
    '<div style="font-size:12.5px;color:var(--s2);margin-top:6px;line-height:1.45">'+tr("Magofeed ne recense que les boissons sans alcool.")+'</div></div>';
  btn.style.display="none";   /* « Scanner un autre » est deja juste au-dessus */
  renderWhereFound(null);window._lastUnknownCode=null;
  try{playSound("err");}catch(e){}
}
/* LE PASSAGE OBLIGE DE TOUTE PROPOSITION. suite() n'est appelee que si le
   produit est une boisson, ou si la personne le declare quand personne ne sait. */
function verifierBoisson(code,nom,cat,suite){
  if(cat==="Snacks"||nomAliment(nom)){refusAliment(code,nom);return;}
  var n=natureConnue(code);
  if(n==="boisson"){suite();return;}
  if(n==="aliment"){refusAliment(code,nom);return;}
  if(n==="inconnu"){_declarerBoisson(nom,suite);return;}
  if(codeNu(code).length<7){_declarerBoisson(nom,suite);return;}   /* proposition par photo : aucun code a verifier */
  function plusTard(){
    garderScan(code);
    toast(tr("Pas de réseau : ton scan est gardé. Tu pourras proposer ce produit une fois vérifié."));
  }
  if(navigator.onLine===false){plusTard();return;}
  fetchOFFProduct(code).then(function(j){
    n=j&&j.status===1?natureProduit(j.product):"inconnu";
    if(n==="alcool"){
      if(!(window._alcoholOverrides||{})[String(code).replace(/[^0-9]/g,"")]){toast("Magofeed reste 100% sans alcool — boisson non ajoutée");playSound("err");return;}
      n="inconnu";
    }else noterNature(code,n);
    if(n==="aliment")refusAliment(code,nom);
    else if(n==="boisson")suite();
    else _declarerBoisson(nom,suite);
  },plusTard);
}
function _declarerBoisson(nom,suite){
  var ov=msgFeuille("nature-feuille",'<div class="claim-title">'+tr("Est-ce bien une boisson sans alcool ?")+'</div>'+
    '<div style="font-size:13.5px;line-height:1.5;color:var(--s2);margin-bottom:14px"><b style="color:var(--s1)">'+sanitize(nom||"")+'</b><br>'+tr("Personne ne le sait encore pour ce produit. Regarde l'étiquette avant de répondre.")+'</div>'+
    '<button type="button" class="claim-send" style="background:var(--s1);color:var(--app-bg)">'+tr("Oui, c'est une boisson sans alcool")+'</button>');
  if(!ov)return;
  ov.querySelector(".claim-cancel").textContent=tr("Non, ou je ne suis pas sûr");
  ov.querySelector(".claim-send").onclick=function(){ov.fermer();suite();};
}
/* DERNIER VERROU : rien qui ne soit une boisson ne s'affiche au catalogue,
   quel que soit l'appareil ou la fonction serveur qui l'a ecrit. */
function ficheHorsSujet(r){return !!r&&!!r.name&&(r.cat==="Snacks"||nomAliment(r.name));}
(window.__magoTranches=window.__magoTranches||{})[String((document.currentScript||{}).src||"").replace(/^.*\/app\//,"").replace(/\.js.*$/,"")||"?"]=true;
