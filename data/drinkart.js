/* ═══ MOTEUR DE DESSIN PAR BOISSON ═══════════════════════════════════════
   Chaque marque a son GABARIT (l'identite reelle du produit : le CIAO blanc
   penche sur canette couleur du parfum, la bouteille Codd du Ramune, la
   canette noire a eclaboussure du Tango...) et chaque parfum le decline avec
   SA couleur (d.color) et SON nom — plus jamais la meme image pour deux
   boissons differentes. Les marques sans gabarit passent par « generique »,
   qui reste distinct par boisson (couleur + marque + parfum ecrits).
   Une nouvelle boisson ajoutee au catalogue a donc son dessin immediatement.
   Assemble a l'origine par un script de scratchpad qui n'est pas dans le
   depot ; le gabarit generique est edite ici directement depuis le 18/12/2026. */
var ART={};
function shade(hex,f){hex=String(hex||'#888').replace('#','');
 var r=parseInt(hex.substr(0,2),16),g=parseInt(hex.substr(2,2),16),b=parseInt(hex.substr(4,2),16);
 if(f>=0){r+=(255-r)*f;g+=(255-g)*f;b+=(255-b)*f;}else{r*=1+f;g*=1+f;b*=1+f;}
 return '#'+[r,g,b].map(function(x){return Math.round(Math.max(0,Math.min(255,x))).toString(16).padStart(2,'0');}).join('');}
/* GRAINE NUMERIQUE STABLE A PARTIR D'UN IDENTIFIANT QUELCONQUE.
   Les motifs decoratifs (bulles, gouttes de fruit, eclaboussure) sont
   jitteres par « id*17 », ce qui suppose un identifiant NUMERIQUE. Le
   catalogue n'en a que des nombres — mais le reste de l'application, non. Une
   decouverte de la communaute porte « disc<alphanum> », et "disc123"*17 vaut
   NaN : le SVG sortait avec cx="NaN" cy="NaN", le navigateur refusait chaque
   cercle, et la console criait sur CHAQUE carte de decouverte pendant que la
   canette s'affichait nue. Un nombre reste lui-meme, au bit pres : AUCUN
   dessin du catalogue ne bouge d'un pixel. Tout le reste est hache. */
function graineId(v){
  if(typeof v==="number"&&isFinite(v))return v;
  var s=String(v==null?"":v);
  if(/^-?\d+(\.\d+)?$/.test(s)){var n=Number(s);if(isFinite(n))return n;}
  var h=0;for(var i=0;i<s.length;i++)h=(h*31+s.charCodeAt(i))>>>0;
  return h;
}
function artPourBoisson(d){
  if(!d||!d.brand)return null;
  var b=(d.brand||"").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"");
  /* Alias : les fabricants de ramune (Hata Kosen, Sangaria) partagent le
     gabarit de la bouteille Codd. */
  if(b==="hata kosen"||b==="sangaria")b="ramune";
  var fn=ART[b]||ART["generique"];
  if(!fn)return null;
  /* Une contenance inconnue laisse un <text> vide : on l'enleve. */
  try{return svgTaille(svgIdsUniques(fn(d).replace(/<text\b[^>]*><\/text>/g,"")));}catch(e){return null;}
}
/* UN DESSIN, SES PROPRES DEGRADES (24/12/2026). Les identifiants viennent de la
   boisson : la meme canette dessinee sur deux ecrans portait deux fois le meme
   « id ». Le navigateur prend le PREMIER de la page ; si cet ecran-la est cache
   (display:none), le degrade n'existe pas et la canette visible sort vide.
   Mesure sur le site de test : B'lue Litchi en carre blanc dans Tendances. */
/* SAFARI donnait 0 pixel de large a un <svg> sans dimensions pose dans une boite
   flex : le dessin existait, mais le carre restait blanc. Chrome, lui, devinait.
   Des attributs, pas du style : toute regle CSS (height:100%;width:auto) gagne. */
function svgTaille(svg){
  if(!svg)return svg;
  return svg.replace(/^\s*<svg\b([^>]*)>/,function(m,a){return /\swidth=/.test(a)?m:'<svg width="100%" height="100%"'+a+">";});
}
var _svgN=0;
function svgIdsUniques(svg){
  if(!svg||svg.indexOf(" id=")<0)return svg;
  var suf="_"+(++_svgN).toString(36),ids={};
  return svg.replace(/ id=(["'])([^"']+)\1/g,function(m,q,i){ids[i]=1;return " id="+q+i+suf+q;})
    .replace(/url\(#([^)]+)\)/g,function(m,i){return ids[i]?"url(#"+i+suf+")":m;})
    .replace(/href=(["'])#([^"']+)\1/g,function(m,q,i){return ids[i]?"href="+q+"#"+i+suf+q:m;});
}


/* ── art_arizona.js ── */
// Gabarit parametrique Arizona — grande canette haute 66cl, fond pastel du parfum,
// motifs decoratifs (fleurs de cerisier OU rayures fines), "AriZona" bordeaux en haut,
// parfum en capitales dans un cartouche clair. Un accent derive du NOM (rotation de
// teinte) garantit que deux parfums partageant la meme couleur catalogue restent distincts.
ART["arizona"]=function(d){
  var c=d.color||'#16a085', id=d.id, BX='#7c1f2e';
  // Parfum = nom sans prefixe de marque
  var fl=String(d.name||'').replace(new RegExp('^\\s*'+String(d.brand||'Arizona'),'i'),'')
        .replace(/arizona/ig,'').replace(/\s+/g,' ').trim()||'Original';
  fl=fl.toUpperCase();
  // Hash du parfum -> variation stable par NOM (pas seulement par couleur)
  var h=0; for(var z=0;z<fl.length;z++) h=(h*31+fl.charCodeAt(z))>>>0;
  // Rotation de teinte (hex -> hsl -> hex) pour l'accent du parfum
  function hue(hex,deg){
    var x=String(hex).replace('#',''),r=parseInt(x.substr(0,2),16)/255,g=parseInt(x.substr(2,2),16)/255,b=parseInt(x.substr(4,2),16)/255;
    var mx=Math.max(r,g,b),mn=Math.min(r,g,b),l=(mx+mn)/2,s2=0,hh=0,dd=mx-mn;
    if(dd>0){s2=l>0.5?dd/(2-mx-mn):dd/(mx+mn);
      if(mx===r)hh=((g-b)/dd+(g<b?6:0));else if(mx===g)hh=(b-r)/dd+2;else hh=(r-g)/dd+4;hh*=60;}
    hh=(hh+deg+360)%360;
    function f(n){var k=(n+hh/30)%12,a=s2*Math.min(l,1-l);
      return Math.round(255*(l-a*Math.max(-1,Math.min(k-3,9-k,1))));}
    return '#'+[f(0),f(8),f(4)].map(function(v){return v.toString(16).padStart(2,'0');}).join('');
  }
  var deg=((h%9)-4)*16;                 // -64..+64 deg, stable par parfum
  var ac=hue(c,deg);                    // accent du parfum (bandeau, motif, cartouche)
  // Luminance pour choisir texte clair ou fonce sur le bandeau
  var hx2=String(ac).replace('#',''),
      lum=0.299*parseInt(hx2.substr(0,2),16)+0.587*parseInt(hx2.substr(2,2),16)+0.114*parseInt(hx2.substr(4,2),16);
  var bandTxt=lum>165?shade(ac,-0.62):'#fff';
  // Decoupe du parfum en 1 ou 2 lignes equilibrees
  var words=fl.split(' '), lines=[fl];
  if(fl.length>10&&words.length>1){
    var best=null;
    for(var i=1;i<words.length;i++){
      var a=words.slice(0,i).join(' '), b=words.slice(i).join(' ');
      var m=Math.max(a.length,b.length);
      if(!best||m<best.m) best={m:m,a:a,b:b};
    }
    lines=[best.a,best.b];
  }
  var maxL=0; for(var j=0;j<lines.length;j++) maxL=Math.max(maxL,lines[j].length);
  var fs=Math.min(15,60/(0.64*maxL)); if(fs<8.5)fs=8.5;
  function tfit(s){var est=0.64*fs*s.length;return est>60?' textLength="60" lengthAdjust="spacingAndGlyphs"':'';}
  var body='M92,54 C86,62 82,72 82,84 L82,298 C82,306 84,311 89,315 C92,317.5 97,318 101,318 L139,318 C143,318 148,317.5 151,315 C156,311 158,306 158,298 L158,84 C158,72 154,62 148,54 Z';
  // Motif decoratif : 3 variantes par hash — fleurs de cerisier, rayures fines, bulles
  var pat='', pc=shade(ac,-0.05), off=(h%9)*2, vr=h%3;
  if(vr===0){
    var spots=[[97,140],[147,128],[89,238],[150,262],[118,300],[143,198],[93,200],[126,246]];
    for(var p=0;p<spots.length;p++){
      var bx=spots[p][0]+((p%2)?-off:off)*0.35, by=spots[p][1]+((p+h)%5)*1.5, s=(p%3===0?8:6);
      for(var k=0;k<5;k++){
        var ang=k*72+off*5;
        var px=bx+Math.cos(ang*Math.PI/180)*s*0.62, py=by+Math.sin(ang*Math.PI/180)*s*0.62;
        pat+='<ellipse cx="'+px.toFixed(1)+'" cy="'+py.toFixed(1)+'" rx="'+(s*0.52).toFixed(1)+'" ry="'+(s*0.34).toFixed(1)
           +'" fill="'+pc+'" opacity="0.45" transform="rotate('+ang+' '+px.toFixed(1)+' '+py.toFixed(1)+')"/>';
      }
      pat+='<circle cx="'+bx.toFixed(1)+'" cy="'+by.toFixed(1)+'" r="'+(s*0.3).toFixed(1)+'" fill="#fff" opacity="0.75"/>';
    }
  }else if(vr===1){
    var slope=(h%4===1)?-34:34;
    for(var q=0;q<15;q++){
      var x0=60+q*11+off;
      pat+='<path d="M'+x0+',40 L'+(x0+slope)+',330" stroke="'+pc+'" stroke-width="'+((q%3===0)?3.2:1.8)+'" opacity="0.34"/>';
    }
  }else{
    for(var u=0;u<28;u++){
      var ux=90+((u*53+h)%64), uy=52+((u*97+h*7)%266), ur=2.2+((u+h)%3)*1.6;
      pat+='<circle cx="'+ux+'" cy="'+uy+'" r="'+ur.toFixed(1)+'" fill="'+pc+'" opacity="0.4"/>'
         +((u%4===0)?'<circle cx="'+ux+'" cy="'+uy+'" r="'+(ur*0.45).toFixed(1)+'" fill="#fff" opacity="0.6"/>':'');
    }
  }
  // Cartouche parfum : 1 ou 2 lignes, texte fonce du parfum
  var ink=shade(ac,-0.55), cart;
  if(lines.length===1){
    cart='<rect x="85" y="148" width="70" height="35" rx="7" fill="#fdf9ee" stroke="'+shade(ac,-0.35)+'" stroke-width="1.8"/>'
    +'<text x="120" y="'+(165.5+fs*0.36).toFixed(1)+'" text-anchor="middle" font-size="'+fs.toFixed(1)+'" font-weight="800" fill="'+ink+'"'+tfit(lines[0])+'>'+lines[0]+'</text>';
  }else{
    cart='<rect x="85" y="141" width="70" height="50" rx="7" fill="#fdf9ee" stroke="'+shade(ac,-0.35)+'" stroke-width="1.8"/>'
    +'<text x="120" y="'+(157.5+fs*0.36).toFixed(1)+'" text-anchor="middle" font-size="'+fs.toFixed(1)+'" font-weight="800" fill="'+ink+'"'+tfit(lines[0])+'>'+lines[0]+'</text>'
    +'<text x="120" y="'+(174.5+fs*0.36).toFixed(1)+'" text-anchor="middle" font-size="'+fs.toFixed(1)+'" font-weight="800" fill="'+ink+'"'+tfit(lines[1])+'>'+lines[1]+'</text>';
  }
  return '<svg viewBox="0 0 240 360" xmlns="http://www.w3.org/2000/svg" font-family="system-ui,sans-serif">'
  +'<defs>'
  // fond pastel vertical, 3 stops
  +'<linearGradient id="azb'+id+'" x1="0" y1="0" x2="0" y2="1">'
  +'<stop offset="0" stop-color="'+shade(c,0.62)+'"/>'
  +'<stop offset="0.5" stop-color="'+shade(c,0.5)+'"/>'
  +'<stop offset="1" stop-color="'+shade(c,0.34)+'"/>'
  +'</linearGradient>'
  // modelage cylindrique horizontal
  +'<linearGradient id="azs'+id+'" x1="0" y1="0" x2="1" y2="0">'
  +'<stop offset="0" stop-color="#fff" stop-opacity="0.3"/>'
  +'<stop offset="0.28" stop-color="#fff" stop-opacity="0"/>'
  +'<stop offset="0.78" stop-color="#000" stop-opacity="0"/>'
  +'<stop offset="1" stop-color="#000" stop-opacity="0.22"/>'
  +'</linearGradient>'
  // couvercle alu
  +'<linearGradient id="azt'+id+'" x1="0" y1="0" x2="1" y2="0">'
  +'<stop offset="0" stop-color="#f4f5f6"/>'
  +'<stop offset="0.5" stop-color="#c8ccd1"/>'
  +'<stop offset="1" stop-color="#969ca3"/>'
  +'</linearGradient>'
  // bandeau bas : accent du parfum
  +'<linearGradient id="azf'+id+'" x1="0" y1="0" x2="0" y2="1">'
  +'<stop offset="0" stop-color="'+ac+'"/>'
  +'<stop offset="0.55" stop-color="'+shade(ac,-0.14)+'"/>'
  +'<stop offset="1" stop-color="'+shade(ac,-0.34)+'"/>'
  +'</linearGradient>'
  +'<clipPath id="azc'+id+'"><path d="'+body+'"/></clipPath>'
  +'</defs>'
  // ombre au sol
  +'<ellipse cx="120" cy="334" rx="58" ry="8" fill="#000" opacity="0.13"/>'
  // corps de la canette
  +'<path d="'+body+'" fill="url(#azb'+id+')"/>'
  +'<g clip-path="url(#azc'+id+')">'
  +pat
  // anneau accent sous le col
  +'<rect x="80" y="66" width="80" height="6" fill="'+ac+'" opacity="0.85"/>'
  +'<rect x="80" y="72" width="80" height="1.6" fill="'+shade(ac,-0.35)+'" opacity="0.6"/>'
  // bandeau bas accent parfum
  +'<rect x="80" y="288" width="80" height="32" fill="url(#azf'+id+')"/>'
  +'<rect x="80" y="288" width="80" height="2.4" fill="#fff" opacity="0.4"/>'
  +'<text x="120" y="307" text-anchor="middle" font-size="10" font-weight="800" fill="'+bandTxt+'" letter-spacing="1">'+clEcrit(d,'cl')+'</text>'
  // modelage cylindrique + reflet gauche + bord droit assombri
  +'<rect x="80" y="40" width="80" height="290" fill="url(#azs'+id+')"/>'
  +'<rect x="88" y="76" width="9" height="222" rx="4.5" fill="#fff" opacity="0.42"/>'
  +'<rect x="150" y="76" width="7" height="222" rx="3.5" fill="'+shade(c,-0.4)+'" opacity="0.22"/>'
  +'</g>'
  // contour de la canette
  +'<path d="'+body+'" fill="none" stroke="'+shade(c,-0.42)+'" stroke-width="2.4" stroke-linejoin="round"/>'
  // fond clair derriere le wordmark pour lisibilite sur motif
  +'<rect x="86" y="84" width="68" height="26" rx="6" fill="'+shade(c,0.62)+'" opacity="0.75"/>'
  // wordmark AriZona : grand A, grand Z, bordeaux
  +'<text x="120" y="104" text-anchor="middle" font-weight="800" fill="'+BX+'" textLength="62" lengthAdjust="spacingAndGlyphs">'
  +'<tspan font-size="29">A</tspan><tspan font-size="17">ri</tspan><tspan font-size="29">Z</tspan><tspan font-size="17">ona</tspan></text>'
  // ornement sous le wordmark
  +'<path d="M95,116 L113,116 M127,116 L145,116" stroke="'+BX+'" stroke-width="1.5" opacity="0.85"/>'
  +'<path d="M120,112 L124,116 L120,120 L116,116 Z" fill="'+BX+'"/>'
  // cartouche parfum
  +cart
  // categorie sous le cartouche
  +'<text x="120" y="207" text-anchor="middle" font-size="9" font-weight="700" fill="'+BX+'" letter-spacing="1.6" opacity="0.85">'+String(d.cat||'ICE TEA').toUpperCase()+'</text>'
  // couvercle alu
  +'<ellipse cx="120" cy="54" rx="28.5" ry="7" fill="url(#azt'+id+')" stroke="#7d848b" stroke-width="1.6"/>'
  +'<ellipse cx="120" cy="54" rx="20" ry="4.4" fill="#aeb4ba" stroke="#8b9198" stroke-width="1"/>'
  +'<rect x="114.5" y="51.4" width="11" height="4.4" rx="2.2" fill="#8b9198"/>'
  +'</svg>';
};


/* ── art_calpico.js ── */
// Gabarit parametrique Calpico — bouteille PET blanche opaque legerement cintree.
// Chaque parfum : bouchon d.color, pois disperses d.color (tailles variees),
// "CALPICO" en teinte foncee du parfum, nom du parfum en dessous.
// Variante "Calpis Soda" : chip SODA + petites bulles (pour la distinguer du meme parfum non gazeux).
ART["calpico"]=function(d){
  var c=d.color||'#f5b7b1', id=d.id;
  var isSoda=/soda/i.test(String(d.name||''));
  // Parfum = nom sans prefixe de marque
  var fl=String(d.name||'')
    .replace(/calpis\s*soda/ig,'').replace(/calpico/ig,'').replace(/calpis/ig,'')
    .replace(new RegExp(String(d.brand||''),'ig'),'').replace(/\s+/g,' ').trim()||'Original';
  var n=fl.length;
  var ffs=n<=6?13:(n<=9?11.5:(n<=12?10.5:10));
  var est=ffs*0.6*n;
  var tfit=est>78?' textLength="78" lengthAdjust="spacingAndGlyphs"':'';
  // luminance : les parfums tres pales (Original, Litchi) ont besoin de tons renforces
  var h=String(c).replace('#',''),
      lum=0.299*parseInt(h.substr(0,2),16)+0.587*parseInt(h.substr(2,2),16)+0.114*parseInt(h.substr(4,2),16);
  var cc=lum>205?shade(c,-0.18):c;   // couleur de base renforcee si pale
  var dk=shade(cc,-0.5);             // teinte foncee du parfum (textes)
  var d1=cc, d2=shade(cc,-0.2), d3=lum>205?shade(c,-0.06):shade(c,0.22);  // 3 tons de pois
  var s='<svg viewBox="0 0 240 360" xmlns="http://www.w3.org/2000/svg" font-family="system-ui,sans-serif">'
  +'<defs>'
  // plastique blanc laiteux : reflet a gauche, bord droit assombri (3+ stops)
  +'<linearGradient id="cpb'+id+'" x1="0" y1="0" x2="1" y2="0">'
  +'<stop offset="0" stop-color="#ffffff"/>'
  +'<stop offset="0.22" stop-color="#fffdfb"/>'
  +'<stop offset="0.6" stop-color="#f4f0ec"/>'
  +'<stop offset="1" stop-color="#d8d1cb"/>'
  +'</linearGradient>'
  // bouchon : couleur du parfum, 3 stops
  +'<linearGradient id="cpc'+id+'" x1="0" y1="0" x2="1" y2="0">'
  +'<stop offset="0" stop-color="'+shade(cc,0.3)+'"/>'
  +'<stop offset="0.45" stop-color="'+cc+'"/>'
  +'<stop offset="1" stop-color="'+shade(cc,-0.32)+'"/>'
  +'</linearGradient>'
  +'</defs>'
  // ombre au sol
  +'<ellipse cx="120" cy="336" rx="60" ry="9" fill="#000" opacity="0.12"/>'
  // corps PET blanc opaque, legerement cintre
  +'<path d="M100,57 L100,72 C99,84 76,94 73,120 C70,148 84,170 83,204 C82,242 71,260 71,298 L71,313 Q71,331 89,331 L151,331 Q169,331 169,313 L169,298 C169,260 158,242 157,204 C156,170 170,148 167,120 C164,94 141,84 140,72 L140,57 Z"'
  +' fill="url(#cpb'+id+')" stroke="#c7bfb9" stroke-width="2.5" stroke-linejoin="round"/>'
  // ombre douce sous l epaule (plastique laiteux)
  +'<path d="M78,126 Q120,140 162,126" stroke="#d8d1cb" stroke-width="5" fill="none" opacity="0.45" stroke-linecap="round"/>'
  // pois epars couleur parfum, tailles variees — epaule
  +'<circle cx="100" cy="100" r="5" fill="'+d1+'"/>'
  +'<circle cx="127" cy="93" r="7" fill="'+d3+'"/>'
  +'<circle cx="150" cy="109" r="4" fill="'+d2+'"/>'
  // pois epars — ventre
  +'<circle cx="93" cy="216" r="6" fill="'+d2+'"/>'
  +'<circle cx="119" cy="209" r="9" fill="'+d1+'"/>'
  +'<circle cx="147" cy="222" r="5" fill="'+d3+'"/>'
  +'<circle cx="100" cy="247" r="10" fill="'+d3+'"/>'
  +'<circle cx="135" cy="253" r="6.5" fill="'+d2+'"/>'
  +'<circle cx="157" cy="241" r="4" fill="'+d1+'"/>'
  +'<circle cx="88" cy="279" r="5" fill="'+d1+'"/>'
  +'<circle cx="117" cy="285" r="11" fill="'+d2+'"/>'
  +'<circle cx="149" cy="288" r="7" fill="'+d3+'"/>'
  +'<circle cx="97" cy="311" r="7" fill="'+d3+'"/>'
  +'<circle cx="131" cy="316" r="5" fill="'+d1+'"/>'
  +'<circle cx="158" cy="310" r="4.5" fill="'+d2+'"/>'
  // reflet vertical clair a gauche (sous les textes)
  +'<rect x="79" y="134" width="9" height="168" rx="4.5" fill="#fff" opacity="0.75"/>'
  +'<path d="M96,80 Q86,96 82,116" stroke="#fff" stroke-width="5" fill="none" opacity="0.8" stroke-linecap="round"/>'
  // bord droit assombri
  +'<rect x="156" y="134" width="7" height="170" rx="3.5" fill="#a99f97" opacity="0.32"/>'
  +'<path d="M145,80 Q156,96 160,118" stroke="#a99f97" stroke-width="4" fill="none" opacity="0.35" stroke-linecap="round"/>'
  // marque en haut, teinte foncee du parfum
  +'<text x="120" y="157" text-anchor="middle" font-size="21" font-weight="800" fill="'+dk+'" textLength="74" lengthAdjust="spacingAndGlyphs">CALPICO</text>'
  // parfum en dessous, en petit
  +'<text x="120" y="177" text-anchor="middle" font-size="'+ffs+'" font-weight="700" fill="'+dk+'"'+tfit+'>'+String(fl).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;')+'</text>'
  +(isSoda
    ? '<rect x="94" y="182" width="52" height="15" rx="7.5" fill="'+dk+'"/>'
     +'<text x="120" y="193.5" text-anchor="middle" font-size="10" font-weight="800" fill="#fff" letter-spacing="1.6">SODA</text>'
     // bulles gazeuses : anneaux blancs sur les gros pois -> motif different a taille icone
     +'<circle cx="119" cy="209" r="4.5" fill="none" stroke="#fff" stroke-width="2.2" opacity="0.9"/>'
     +'<circle cx="100" cy="247" r="5" fill="none" stroke="#fff" stroke-width="2.2" opacity="0.9"/>'
     +'<circle cx="117" cy="285" r="5.5" fill="none" stroke="#fff" stroke-width="2.2" opacity="0.9"/>'
     +'<circle cx="149" cy="288" r="3.5" fill="none" stroke="#fff" stroke-width="2" opacity="0.9"/>'
     +'<circle cx="88" cy="145" r="2.2" fill="'+d2+'" opacity="0.8"/>'
     +'<circle cx="153" cy="152" r="1.8" fill="'+d2+'" opacity="0.8"/>'
     +'<circle cx="92" cy="188" r="1.8" fill="'+d2+'" opacity="0.8"/>'
     +'<circle cx="150" cy="184" r="2.2" fill="'+d2+'" opacity="0.8"/>'
    : '')
  // collerette blanche sous le bouchon
  +'<rect x="97" y="55" width="46" height="6" rx="3" fill="#efeae5" stroke="#c7bfb9" stroke-width="1.4"/>'
  // bouchon couleur parfum, strie
  +'<rect x="95" y="27" width="50" height="26" rx="5" fill="url(#cpc'+id+')"/>'
  +'<rect x="93" y="47" width="54" height="8" rx="4" fill="'+shade(c,-0.25)+'"/>'
  +'<path d="M103,30 L103,46 M110,30 L110,46 M117,30 L117,46 M124,30 L124,46 M131,30 L131,46 M138,30 L138,46" stroke="'+shade(c,-0.42)+'" stroke-width="1.6" opacity="0.55"/>'
  +'<rect x="99" y="30" width="5" height="14" rx="2.5" fill="#fff" opacity="0.45"/>'
  +'</svg>';
  return s;
};


/* ── art_chupa-chups.js ── */
// Gabarit parametrique Chupa Chups Sparkling — canette SLIM 25cl.
// Identite : corps degrade couleur du parfum, bande blanche centrale facon
// papier de sucette (rayures obliques aux extremites), badge fleur jaune
// 8 petales a coeur rouge "Chupa Chups", "sparkling" en italique puis le
// PARFUM en capitales sous la bande, couvercle aluminium.
ART["chupa chups"]=function(d){
  var c=d.color||'#e74c3c', id=d.id;
  function esc(s){return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');}
  // Parfum = nom sans le prefixe de marque ni la gamme "Sparkling"
  var fl=String(d.name||'')
    .replace(new RegExp(String(d.brand||'Chupa Chups'),'ig'),'')
    .replace(/chupa\s*chups/ig,'').replace(/sparkling/ig,'')
    .replace(/\s+/g,' ').trim()||'Original';
  // Cesure en 1 ou 2 lignes equilibrees
  var words=fl.toUpperCase().split(' '), lines;
  if(fl.length<=11||words.length===1){lines=[words.join(' ')];}
  else{
    var best=null;
    for(var i=1;i<words.length;i++){
      var a=words.slice(0,i).join(' '), b=words.slice(i).join(' ');
      var m=Math.max(a.length,b.length);
      if(!best||m<best.m)best={m:m,a:a,b:b};
    }
    lines=[best.a,best.b];
  }
  var L=0; for(var j=0;j<lines.length;j++) L=Math.max(L,lines[j].length);
  var fs=lines.length===1?(L<=6?15:L<=8?13.5:L<=10?12:11):(L<=8?12.5:L<=11?11.5:L<=14?10.5:9.5);
  var ls=L<=8?1.4:0.5;
  // Couleur du texte selon la clarte du parfum
  var hx=String(c).replace('#','');
  var lum=(0.299*parseInt(hx.substr(0,2),16)+0.587*parseInt(hx.substr(2,2),16)+0.114*parseInt(hx.substr(4,2),16))/255;
  var tc=lum>0.62?shade(c,-0.62):'#ffffff';
  var cl=clEcrit(d,' cl');
  // Silhouette de la canette slim
  var P='M84,74 C76,80 71,86 71,94 L71,290 C71,299 74,305 78,311 C81,316 84,319 92,319 L148,319 C156,319 159,316 162,311 C166,305 169,299 169,290 L169,94 C169,86 164,80 156,74 Z';
  // Rayures obliques (papier de sucette torsade), miroir gauche/droite
  var sl='',sr='';
  for(var t=30;t<118;t+=10){
    sl+='<path d="M'+t+',224 L'+(t+42)+',144" stroke="'+c+'" stroke-width="5" opacity="0.95"/>';
  }
  for(var u=124;u<212;u+=10){
    sr+='<path d="M'+u+',224 L'+(u-42)+',144" stroke="'+c+'" stroke-width="5" opacity="0.95"/>';
  }
  // Fleur jaune 8 petales
  var petals='';
  for(var k=0;k<8;k++){
    petals+='<ellipse cx="0" cy="-23" rx="9.5" ry="14" fill="#f9d61b" stroke="#e2b40c" stroke-width="1" transform="rotate('+(k*45)+')"/>';
  }
  // Lignes du parfum
  var ftxt='';
  var y0=lines.length===1?263:255;
  for(var li=0;li<lines.length;li++){
    var len=lines[li].length;
    var est=len*fs*0.7+(len-1)*ls;
    var tfit=est>88?' textLength="88" lengthAdjust="spacingAndGlyphs"':'';
    ftxt+='<text x="120" y="'+(y0+li*fs*1.18)+'" text-anchor="middle" font-size="'+fs+'" font-weight="800" letter-spacing="'+ls+'" fill="'+tc+'"'+tfit+'>'+esc(lines[li])+'</text>';
  }
  return '<svg viewBox="0 0 240 360" xmlns="http://www.w3.org/2000/svg" font-family="system-ui,sans-serif">'
  +'<defs>'
  // corps : degrade vertical du parfum (4 stops)
  +'<linearGradient id="ccb'+id+'" x1="0" y1="0" x2="0" y2="1">'
  +'<stop offset="0" stop-color="'+shade(c,0.3)+'"/>'
  +'<stop offset="0.42" stop-color="'+c+'"/>'
  +'<stop offset="0.78" stop-color="'+shade(c,-0.16)+'"/>'
  +'<stop offset="1" stop-color="'+shade(c,-0.36)+'"/>'
  +'</linearGradient>'
  // galbe cylindrique : reflet a gauche, bord droit assombri
  +'<linearGradient id="cco'+id+'" x1="0" y1="0" x2="1" y2="0">'
  +'<stop offset="0" stop-color="#ffffff" stop-opacity="0.5"/>'
  +'<stop offset="0.17" stop-color="#ffffff" stop-opacity="0.07"/>'
  +'<stop offset="0.45" stop-color="#ffffff" stop-opacity="0"/>'
  +'<stop offset="0.78" stop-color="#000000" stop-opacity="0"/>'
  +'<stop offset="0.93" stop-color="#000000" stop-opacity="0.16"/>'
  +'<stop offset="1" stop-color="#000000" stop-opacity="0.32"/>'
  +'</linearGradient>'
  // couvercle aluminium
  +'<linearGradient id="ccl'+id+'" x1="0" y1="0" x2="1" y2="0">'
  +'<stop offset="0" stop-color="#eef1f3"/>'
  +'<stop offset="0.45" stop-color="#c3cad0"/>'
  +'<stop offset="1" stop-color="#8d959c"/>'
  +'</linearGradient>'
  +'<clipPath id="ccp'+id+'"><path d="'+P+'"/></clipPath>'
  +'<clipPath id="ccsl'+id+'"><rect x="71" y="152" width="24" height="64"/></clipPath>'
  +'<clipPath id="ccsr'+id+'"><rect x="145" y="152" width="24" height="64"/></clipPath>'
  +'</defs>'
  // ombre au sol
  +'<ellipse cx="120" cy="331" rx="56" ry="8" fill="#000" opacity="0.15"/>'
  // corps colore
  +'<path d="'+P+'" fill="url(#ccb'+id+')"/>'
  +'<g clip-path="url(#ccp'+id+')">'
  // bulles (soda petillant)
  +'<g fill="#ffffff" opacity="0.35">'
  +'<circle cx="100" cy="112" r="3"/><circle cx="128" cy="100" r="2.2"/>'
  +'<circle cx="112" cy="133" r="2"/><circle cx="141" cy="124" r="2.8"/>'
  +'<circle cx="90" cy="139" r="1.8"/><circle cx="98" cy="287" r="2"/>'
  +'<circle cx="143" cy="293" r="2.4"/>'
  +'</g>'
  // bande blanche centrale, papier de sucette
  +'<rect x="71" y="152" width="98" height="64" fill="#ffffff"/>'
  +'<g clip-path="url(#ccsl'+id+')">'+sl+'</g>'
  +'<g clip-path="url(#ccsr'+id+')">'+sr+'</g>'
  +'<line x1="71" y1="152" x2="169" y2="152" stroke="'+shade(c,-0.25)+'" stroke-width="1" opacity="0.45"/>'
  +'<line x1="71" y1="216" x2="169" y2="216" stroke="'+shade(c,-0.25)+'" stroke-width="1" opacity="0.45"/>'
  // ombres internes haut/bas
  +'<rect x="71" y="76" width="98" height="12" fill="#000" opacity="0.06"/>'
  +'<ellipse cx="120" cy="321" rx="46" ry="7" fill="#000" opacity="0.18"/>'
  // galbe + reflet vertical clair a gauche
  +'<rect x="66" y="60" width="108" height="266" fill="url(#cco'+id+')"/>'
  +'<rect x="79" y="102" width="8" height="192" rx="4" fill="#ffffff" opacity="0.4"/>'
  +'</g>'
  // badge fleur pose sur la bande, sur un disque blanc
  +'<g transform="translate(120,184)">'
  +'<circle r="38.5" fill="#ffffff" stroke="'+shade(c,-0.3)+'" stroke-width="1" stroke-opacity="0.25"/>'
  +petals
  +'<circle r="17.5" fill="#e0242a" stroke="#b8161c" stroke-width="1"/>'
  +'<text x="0" y="-2.5" text-anchor="middle" font-size="8" font-style="italic" font-weight="700" fill="#ffffff">Chupa</text>'
  +'<text x="0" y="7.5" text-anchor="middle" font-size="8" font-style="italic" font-weight="700" fill="#ffffff">Chups</text>'
  +'</g>'
  // gamme + parfum sous la bande
  +'<text x="120" y="238" text-anchor="middle" font-size="11" font-style="italic" font-weight="600" letter-spacing="0.5" fill="'+tc+'" opacity="0.92">sparkling</text>'
  +ftxt
  // contenance
  +'<text x="120" y="306" text-anchor="middle" font-size="8.5" font-weight="600" letter-spacing="1" fill="'+tc+'" opacity="0.8">'+cl+'</text>'
  // contour du corps
  +'<path d="'+P+'" fill="none" stroke="'+shade(c,-0.55)+'" stroke-width="1.5" opacity="0.6"/>'
  // couvercle aluminium
  +'<ellipse cx="120" cy="74" rx="38" ry="8.5" fill="url(#ccl'+id+')" stroke="#7d868e" stroke-width="1.5"/>'
  +'<ellipse cx="120" cy="74" rx="30" ry="5.5" fill="#c7ced4" stroke="#939ba3" stroke-width="1"/>'
  +'<rect x="113" y="70" width="14" height="6.5" rx="3" fill="#aab2b9" stroke="#7d868e" stroke-width="1"/>'
  +'<circle cx="117" cy="73.2" r="1.9" fill="#8b939b"/>'
  +'</svg>';
};


/* ── art_ciao.js ── */
// Gabarit parametrique « Ciao » (la boisson energisante de Squeezie) : canette
// SLIM 250 ml en aluminium brosse teinte dans la couleur du parfum (d.color),
// col et pied argent. Wordmark CIAO trace en chemins (capitales geometriques
// annees 70 : C ouvert, I-feuille, A sans barre, O a l'eclat) pose en blanc
// argent le long de la canette, « ENERGY » italique en bas dans la teinte claire
// du parfum, « GOÛT <PARFUM> » vertical a gauche, petite feuille en haut a gauche.
// Pas de fruit : seule la couleur distingue les parfums, comme sur le vrai produit.
// La gamme Kombucha n'existe plus au catalogue : si une bouteille Kombucha arrive
// quand meme ici, on retombe sur le gabarit generique plutot que de planter.
ART["ciao"]=function(d){
  if(/kombucha/i.test(String(d.name||''))&&ART["generique"])return ART["generique"](d);
  // Parfum = nom sans « Ciao » ni « Energy »
  var fl=String(d.name||'').replace(/ciao/ig,'').replace(/energy/ig,'').replace(/\([^)]*\)?/g,'')
        .replace(/\s+/g,' ').trim()||'Original';
  var key=fl.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');
  // Teintes reelles des 6 parfums (base / teinte claire des textes) ; d.color
  // reste prioritaire pour la base, la teinte claire vient de la table ou de shade().
  var T={'double litchi':['#3B1E78','#A98BF0'],'kiwi concombre':['#0F4A3A','#46D79B'],
         'coco citron vert':['#142A66','#39B6F0'],'peche blanche':['#E24A1C','#F7B45B'],
         'pomme rhubarbe':['#B5177E','#F3A6D8'],'abricot framboise':['#A8163F','#F08CA8']};
  var t=T[key]||null;
  var c=d.color||(t?t[0]:'#3B1E78'), lt=t?t[1]:shade(c,0.55);
  var id=d.id||0, uid='ci'+id, F='system-ui,sans-serif';
  function esc(s){return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');}
  // « GOÛT PARFUM » vertical, lu de bas en haut : 1 ou 2 lignes (GOÛT + 1er mot / reste)
  var FL=fl.toUpperCase(), ws=FL.split(' ');
  var l1='GOÛT '+ws[0], l2=ws.slice(1).join(' ');
  function vtx(s,x,y0,fs){
    var est=s.length*fs*0.7;
    var fit=est>118?' textLength="118" lengthAdjust="spacingAndGlyphs"':'';
    return '<text transform="translate('+x+','+y0+') rotate(-90)" font-family="'+F+'" font-size="'+fs+'" font-weight="800" letter-spacing="0.8" fill="'+lt+'"'+fit+'>'+esc(s)+'</text>';
  }
  var side=l2?vtx(l1,88,240,8.2)+vtx(l2,96,240,8.2):vtx(l1,92,240,8.5);
  // Brossage : fines bandes verticales claires/sombres, positions fixes (pas de hasard)
  var BW=[[84,3,0.2],[90,1.2,0.1],[97,2,0.05],[103,1,0.08],[109,3,0.04],[116,1.4,0.07],[123,2.4,0.05],
          [130,1,0.08],[136,2,0.05],[142,1.4,0.07],[148,3,0.05],[153,1.2,0.12]];
  var brush='';
  for(var i=0;i<BW.length;i++){
    brush+='<rect x="'+BW[i][0]+'" y="60" width="'+BW[i][1]+'" height="262" fill="#fff" opacity="'+BW[i][2]+'"/>';
  }
  brush+='<rect x="100" y="60" width="1.2" height="262" fill="#000" opacity="0.08"/>'
        +'<rect x="127" y="60" width="1.6" height="262" fill="#000" opacity="0.07"/>'
        +'<rect x="146" y="60" width="1.2" height="262" fill="#000" opacity="0.1"/>';
  // Wordmark CIAO en chemins (hauteur de capitale 100, ligne de base y=0)
  var C='M90.5,-20.6 A50,50 0 1 1 90.5,-79.4 L66.2,-61.8 A20,20 0 1 0 66.2,-38.2 Z';    // C ouvert a droite
  var I='M6,0 L6,-72 L34,-72 L34,0 Z M20,-76 C8,-88 10,-106 30,-112 C42,-98 38,-82 20,-76 Z';   // I : fut droit, feuille en guise de point
  var A='M0,0 L34,-100 L62,-100 L96,0 L70,0 L61,-26 L35,-26 L26,0 Z M40,-48 L48,-74 L56,-48 Z'; // A : deux jambes, barre, contre-poincon triangulaire
  var O='M50,-100 A50,50 0 1 0 50.1,-100 Z M18,-24 C28,-54 52,-76 84,-78 C74,-48 50,-26 18,-24 Z'; // O a l'eclat en feuille
  var word='<g fill="url(#'+uid+'w)">'
    +'<path d="'+C+'"/>'
    +'<path d="'+I+'" transform="translate(100,0)" fill-rule="evenodd"/>'
    +'<path d="'+A+'" transform="translate(152,0)" fill-rule="evenodd"/>'
    +'<path d="'+O+'" transform="translate(256,0)" fill-rule="evenodd"/>'
    +'</g>';
  var body='M87,58 L153,58 L161,72 L161,306 C161,313 155,317 146,318 L94,318 C85,317 79,313 79,306 L79,72 Z';
  return '<svg viewBox="0 0 240 360" xmlns="http://www.w3.org/2000/svg" font-family="'+F+'">'
  +'<defs>'
  // corps : cylindre teinte, reflet a gauche, bord droit sombre
  +'<linearGradient id="'+uid+'b" x1="0" y1="0" x2="1" y2="0">'
  +'<stop offset="0" stop-color="'+shade(c,0.18)+'"/>'
  +'<stop offset="0.12" stop-color="'+shade(c,0.06)+'"/>'
  +'<stop offset="0.42" stop-color="'+c+'"/>'
  +'<stop offset="0.76" stop-color="'+shade(c,-0.2)+'"/>'
  +'<stop offset="0.93" stop-color="'+shade(c,-0.48)+'"/>'
  +'<stop offset="1" stop-color="'+shade(c,-0.3)+'"/>'
  +'</linearGradient>'
  // aluminium argent (couvercle, pied)
  +'<linearGradient id="'+uid+'m" x1="0" y1="0" x2="1" y2="0">'
  +'<stop offset="0" stop-color="#f2f3f5"/>'
  +'<stop offset="0.45" stop-color="#c3c7cd"/>'
  +'<stop offset="1" stop-color="#7c8189"/>'
  +'</linearGradient>'
  // sheen argent du wordmark
  +'<linearGradient id="'+uid+'w" x1="0" y1="0" x2="1" y2="1">'
  +'<stop offset="0" stop-color="#fff"/>'
  +'<stop offset="0.5" stop-color="#e9e9ee"/>'
  +'<stop offset="1" stop-color="#fff"/>'
  +'</linearGradient>'
  +'<clipPath id="'+uid+'c"><path d="'+body+'"/></clipPath>'
  +'</defs>'
  // ombre au sol
  +'<ellipse cx="120" cy="330" rx="50" ry="7" fill="#000" opacity="0.15"/>'
  // pied argent (visible sous le corps)
  +'<path d="M83,300 L157,300 L157,316 C157,323 150,327 141,327 L99,327 C90,327 83,323 83,316 Z" fill="url(#'+uid+'m)"/>'
  +'<path d="M86,322 Q120,330 154,322" fill="none" stroke="#6d727a" stroke-width="1.2" opacity="0.6"/>'
  // corps de la canette
  +'<path d="'+body+'" fill="url(#'+uid+'b)"/>'
  +'<g clip-path="url(#'+uid+'c)">'
  +brush
  // feuille stylisee en haut a gauche
  +'<g transform="translate(91,84) scale(0.9)" fill="'+lt+'">'
  +'<path d="M0,0 C-4,-1 -8,-4 -9,-8 C-6,-9 -3,-8 0,-6 C-1,-10 0,-14 3,-17 C6,-14 7,-10 6,-6 C9,-8 12,-9 15,-8 C14,-4 10,-1 6,0 L3,4 Z"/>'
  +'</g>'
  // « + CAFÉINE GUARANA » et « faible en calories », minuscules, en teinte claire
  +'<text transform="translate(88.5,158) rotate(-90)" font-family="'+F+'" font-size="4.6" font-weight="700" letter-spacing="1" fill="'+lt+'" opacity="0.9">+ CAFÉINE GUARANA</text>'
  +'<text transform="translate(88.5,302) rotate(-90)" font-family="'+F+'" font-size="4.6" font-weight="600" letter-spacing="0.6" fill="'+lt+'" opacity="0.9">faible en calories</text>'
  // parfum vertical
  +side
  // wordmark CIAO : pose le long de la canette (lu de haut en bas), glyphes penches
  +'<g transform="translate(126,180) rotate(90) skewX(18) scale(0.56) translate(-178,50)">'+word+'</g>'
  // ENERGY italique gras en bas
  +'<text x="124" y="304" text-anchor="middle" font-family="'+F+'" font-style="italic" font-weight="900" font-size="15" letter-spacing="0.5" fill="'+lt+'" textLength="64" lengthAdjust="spacingAndGlyphs">ENERGY</text>'
  // 250ml
  +'<text x="122" y="313" text-anchor="middle" font-family="'+F+'" font-size="4.8" font-weight="500" letter-spacing="0.4" fill="#fff" opacity="0.8">250ml | Zero Bullshit</text>'
  // reflet principal a gauche + bord droit assombri
  +'<rect x="83" y="60" width="6" height="262" fill="#fff" opacity="0.18"/>'
  +'<rect x="155" y="60" width="6" height="262" fill="#000" opacity="0.22"/>'
  +'</g>'
  // col : fine bande argent sous le couvercle
  +'<path d="M87,58 L153,58 L154.5,61 L85.5,61 Z" fill="url(#'+uid+'m)"/>'
  // couvercle aluminium
  +'<ellipse cx="120" cy="58" rx="33" ry="6.5" fill="url(#'+uid+'m)" stroke="#6d727a" stroke-width="0.8"/>'
  +'<ellipse cx="120" cy="57.6" rx="26" ry="4.2" fill="#d4d7dc" stroke="#9aa0a8" stroke-width="0.7"/>'
  +'<ellipse cx="120" cy="57.6" rx="7" ry="1.8" fill="none" stroke="#9aa0a8" stroke-width="0.9"/>'
  +'<rect x="116" y="55.4" width="12" height="3.4" rx="1.7" fill="#9aa0a8"/>'
  +'</svg>';
};


/* ── art_coca-cola.js ── */
// Gabarit parametrique Coca-Cola — canette de la couleur du parfum (rouge,
// noir pour le zero, argent pour le light), le ruban blanc qui traverse, le nom
// en blanc penche par-dessus, le parfum dessous.
ART["coca-cola"]=function(d){
  var c=d.color||'#c0392b', id=d.id||0;
  var lt=shade(c,0.72), dk=shade(c,-0.45);
  function esc(s){return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');}
  var fl=String(d.name||'').replace(new RegExp('^\\s*'+String(d.brand||'Coca-Cola'),'i'),'')
        .replace(/\([^)]*\)?/g,'').replace(/\s+/g,' ').trim();
  var FL=(fl||'Original').toUpperCase();
  var fs=FL.length<=8?13.5:(FL.length<=12?11.5:(FL.length<=17?10:8.8));
  var fit=FL.length*fs*0.62>94?' textLength="94" lengthAdjust="spacingAndGlyphs"':'';
  /* Le nom doit tenir DANS la canette (96 px) : sans contrainte il etait
     coupe des deux cotes et se lisait « oca-Co ». */
  var nom=String(d.brand||'Coca-Cola');
  var fnom=nom.length<=6?30:(nom.length<=9?25:21);
  var fitn=nom.length*fnom*0.52>90?' textLength="90" lengthAdjust="spacingAndGlyphs"':'';
  return '<svg viewBox="0 0 240 360" xmlns="http://www.w3.org/2000/svg" font-family="Georgia,system-ui,serif">'
  +'<defs>'
  +'<linearGradient id="kb'+id+'" x1="0" y1="0" x2="1" y2="0">'
  +'<stop offset="0" stop-color="'+shade(c,0.32)+'"/><stop offset="0.18" stop-color="'+shade(c,0.10)+'"/>'
  +'<stop offset="0.56" stop-color="'+c+'"/><stop offset="0.88" stop-color="'+shade(c,-0.34)+'"/>'
  +'<stop offset="1" stop-color="'+shade(c,-0.08)+'"/></linearGradient>'
  +'<linearGradient id="kl'+id+'" x1="0" y1="0" x2="1" y2="0">'
  +'<stop offset="0" stop-color="#eceef1"/><stop offset="0.5" stop-color="#aab0b8"/><stop offset="1" stop-color="#71767e"/></linearGradient>'
  +'<clipPath id="kc'+id+'"><path d="M77,58 C73,64 72,70 72,78 L72,288 C72,300 75,308 81,314 L83,317 C85,320 89,321 95,321 L145,321 C151,321 155,320 157,317 L159,314 C165,308 168,300 168,288 L168,78 C168,70 167,64 163,58 Z"/></clipPath>'
  +'</defs>'
  +'<ellipse cx="120" cy="336" rx="58" ry="8" fill="#000" opacity="0.16"/>'
  +'<path d="M77,58 C73,64 72,70 72,78 L72,288 C72,300 75,308 81,314 L83,317 C85,320 89,321 95,321 L145,321 C151,321 155,320 157,317 L159,314 C165,308 168,300 168,288 L168,78 C168,70 167,64 163,58 Z"'
  +' fill="url(#kb'+id+')" stroke="'+dk+'" stroke-width="1.6"/>'
  +'<g clip-path="url(#kc'+id+')">'
  /* Le ruban : une vague blanche qui traverse toute la canette, releve a
     droite — la signature visuelle qu'on lit meme en vignette. */
  +'<path d="M60,232 C92,200 132,258 186,204 L186,238 C134,288 94,232 60,262 Z" fill="#fff"/>'
  +'<text x="120" y="176" text-anchor="middle" font-size="'+fnom+'" font-style="italic" font-weight="700" letter-spacing="-0.6" fill="#fff"'+fitn+'>'+esc(nom)+'</text>'
  +'<text x="120" y="290" text-anchor="middle" font-family="system-ui,sans-serif" font-size="'+fs+'" font-weight="800" letter-spacing="0.7" fill="'+lt+'"'+fit+'>'+esc(FL)+'</text>'
  +'<rect x="78" y="60" width="13" height="258" rx="6" fill="#fff" opacity="0.16"/>'
  +'</g>'
  +'<path d="M77,58 C90,52 150,52 163,58 L163,66 C150,60 90,60 77,66 Z" fill="url(#kl'+id+')"/>'
  +'<ellipse cx="120" cy="58" rx="43" ry="7" fill="url(#kl'+id+')" stroke="#8d949c" stroke-width="1"/>'
  +'<ellipse cx="120" cy="58" rx="30" ry="4.2" fill="#c9ced4"/>'
  +'<path d="M75,300 C88,308 152,308 165,300 L165,306 C152,314 88,314 75,306 Z" fill="#000" opacity="0.18"/>'
  +'</svg>';
};


/* ── art_fanta.js ── */
// Gabarit parametrique Fanta — canette de la couleur du parfum, la grande
// volute blanche en diagonale (la « swirl » qu'on reconnait de loin), le nom
// de la marque en blanc arrondi par-dessus, le parfum en dessous.
ART["fanta"]=function(d){
  var c=d.color||'#e67e22', id=d.id||0;
  var lt=shade(c,0.68), dk=shade(c,-0.42);
  function esc(s){return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');}
  var fl=String(d.name||'').replace(new RegExp('^\\s*'+String(d.brand||'Fanta'),'i'),'')
        .replace(/\([^)]*\)?/g,'').replace(/\s+/g,' ').trim();
  var FL=(fl||'Orange').toUpperCase();
  var fs=FL.length<=8?13.5:(FL.length<=12?11.5:(FL.length<=17?10:8.8));
  var fit=FL.length*fs*0.62>94?' textLength="94" lengthAdjust="spacingAndGlyphs"':'';
  /* Le nom de la marque doit tenir DANS la canette (96 px de large) : sans
     cette contrainte il debordait a droite et se faisait couper. */
  var nom=String(d.brand||'Fanta'), fnom=nom.length<=6?36:(nom.length<=9?29:24);
  var fitn=nom.length*fnom*0.58>92?' textLength="92" lengthAdjust="spacingAndGlyphs"':'';
  return '<svg viewBox="0 0 240 360" xmlns="http://www.w3.org/2000/svg" font-family="system-ui,sans-serif">'
  +'<defs>'
  +'<linearGradient id="fb'+id+'" x1="0" y1="0" x2="1" y2="0">'
  +'<stop offset="0" stop-color="'+shade(c,0.34)+'"/><stop offset="0.18" stop-color="'+shade(c,0.12)+'"/>'
  +'<stop offset="0.56" stop-color="'+c+'"/><stop offset="0.88" stop-color="'+shade(c,-0.32)+'"/>'
  +'<stop offset="1" stop-color="'+shade(c,-0.08)+'"/></linearGradient>'
  +'<linearGradient id="fl'+id+'" x1="0" y1="0" x2="1" y2="0">'
  +'<stop offset="0" stop-color="#eceef1"/><stop offset="0.5" stop-color="#aab0b8"/><stop offset="1" stop-color="#71767e"/></linearGradient>'
  +'<clipPath id="fc'+id+'"><path d="M77,58 C73,64 72,70 72,78 L72,288 C72,300 75,308 81,314 L83,317 C85,320 89,321 95,321 L145,321 C151,321 155,320 157,317 L159,314 C165,308 168,300 168,288 L168,78 C168,70 167,64 163,58 Z"/></clipPath>'
  +'</defs>'
  +'<ellipse cx="120" cy="336" rx="58" ry="8" fill="#000" opacity="0.16"/>'
  +'<path d="M77,58 C73,64 72,70 72,78 L72,288 C72,300 75,308 81,314 L83,317 C85,320 89,321 95,321 L145,321 C151,321 155,320 157,317 L159,314 C165,308 168,300 168,288 L168,78 C168,70 167,64 163,58 Z"'
  +' fill="url(#fb'+id+')" stroke="'+dk+'" stroke-width="1.6"/>'
  +'<g clip-path="url(#fc'+id+')">'
  /* Les deux volutes : une large en blanc, une plus fine en teinte foncee
     juste dessous, comme le tourbillon de fruit du vrai emballage. */
  +'<path d="M60,206 C96,168 128,214 178,150 L186,178 C136,246 100,196 62,232 Z" fill="#fff" opacity="0.95"/>'
  +'<path d="M60,232 C98,198 126,240 182,182 L186,196 C132,262 96,222 60,248 Z" fill="'+dk+'" opacity="0.55"/>'
  +'<text x="120" y="146" text-anchor="middle" font-size="'+fnom+'" font-weight="800" letter-spacing="-1.2" fill="#fff" stroke="'+dk+'" stroke-width="1.4" paint-order="stroke" stroke-linejoin="round"'+fitn+'>'+esc(nom)+'</text>'
  +'<text x="120" y="286" text-anchor="middle" font-size="'+fs+'" font-weight="800" letter-spacing="0.7" fill="'+lt+'"'+fit+'>'+esc(FL)+'</text>'
  +'<rect x="78" y="60" width="13" height="258" rx="6" fill="#fff" opacity="0.16"/>'
  +'</g>'
  +'<path d="M77,58 C90,52 150,52 163,58 L163,66 C150,60 90,60 77,66 Z" fill="url(#fl'+id+')"/>'
  +'<ellipse cx="120" cy="58" rx="43" ry="7" fill="url(#fl'+id+')" stroke="#8d949c" stroke-width="1"/>'
  +'<ellipse cx="120" cy="58" rx="30" ry="4.2" fill="#c9ced4"/>'
  +'<path d="M75,300 C88,308 152,308 165,300 L165,306 C152,314 88,314 75,306 Z" fill="#000" opacity="0.18"/>'
  +'</svg>';
};


/* ── art_generique.js ── */
// Gabarit generique — les boissons sans gabarit de marque ET sans photo
// (272 au 18/12/2026, plus toutes les decouvertes de la communaute).
// Refait le 18/12/2026 (tache T-016) apres mesure dans la vraie carte de
// boisson : l'ancienne canette faisait 96 unites de large sur 360, et la carte
// n'en montre que le MILIEU, en pleine largeur. Le nom de marque y sortait a
// 4-9 px, le volume etait coupe par le cadre, « 33cl » etait ecrit sur des
// canettes de 25, et les eaux etaient dessinees en canette. Donc :
// - CINQ formes qui suivent le produit (le format du catalogue d'abord, sinon
//   la categorie) : brique (jus, laits), bouteille plastique (eaux, sports,
//   thes glaces), bouteille en verre, canette fine (energie, cafe), canette ;
// - des contenants LARGES, aux vraies proportions, pour que l'etiquette ait de
//   la place ;
// - TOUT le texte sur une etiquette blanche centree dans la bande que la carte
//   montre (y 92..268), en Space Grotesk, contraste AA garanti par calcul ;
// - le nom est ecrit en typographie maison : jamais d'imitation de logo.
// Deux boissons ne se dessinent jamais pareil : couleur, marque, parfum et
// motif decale par l'identifiant.
/* La contenance ecrite sur le dessin : celle qu'on connait, sinon rien. Un
   dessin qui annoncait « 33 cl » au hasard se lisait comme une information. */
function clEcrit(d,u){
  var f=null;try{f=window.getDrinkFormats?window.getDrinkFormats(d)[0]:(d.formats||[])[0];}catch(e){}
  return f&&f.cl?String(f.cl).replace('.',',')+u:'';
}
ART["generique"]=function(d){
  var c=/^#[0-9a-f]{6}$/i.test(String(d.color||''))?d.color:'#888888';
  var id=d.id||0, gid=graineId(id), sid='gq'+String(id).replace(/[^A-Za-z0-9_-]/g,'_');
  var F="'Space Grotesk',system-ui,sans-serif", ENCRE='#1a1714';
  var f0=(d.formats&&d.formats[0])||{};
  var type=f0.type||"", cat=d.cat||"";
  function esc(s){return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');}
  // ---- la forme : le catalogue d'abord, la categorie sinon ----------------
  var forme;
  if(type==="brique"||(!type&&(cat==="Jus"||cat==="Lact\u00e9")))forme="brique";
  else if(type==="bouteille"||(!type&&(cat==="Eau"||cat==="Sport"||cat==="Ice Tea"))){
    /* Plastique pour ce qui se boit en grand format ou en sport ; verre pour
       les limonades et sodas en petite bouteille. */
    forme=(cat==="Eau"||cat==="Sport"||cat==="Ice Tea"||(f0.cl||0)>=50)?"bouteille-pet":"bouteille";
  }
  else if((cat==="Energy"||cat==="Caf\u00e9")&&!((f0.cl||0)>=44))forme="canette-fine";
  else forme="canette";
  var volume=clEcrit(d,' cl');
  // ---- les couleurs, contraste mesure --------------------------------------
  function lin(h){h=String(h).replace('#','');return [0,2,4].map(function(i){var v=parseInt(h.substr(i,2),16)/255;return v<=0.03928?v/12.92:Math.pow((v+0.055)/1.055,2.4);});}
  function lum(h){var l=lin(h);return 0.2126*l[0]+0.7152*l[1]+0.0722*l[2];}
  function surBlanc(h){return 1.05/(lum(h)+0.05);}
  /* Le parfum garde la teinte de la boisson, assombrie jusqu'a lire en AA
     (4,5) sur l'etiquette blanche ; marge a 4,8 pour les arrondis. */
  var parfumCol=shade(c,-0.35), garde=0;
  while(surBlanc(parfumCol)<4.8&&garde<12){parfumCol=shade(parfumCol,-0.15);garde++;}
  var clair=lum(c)>0.55;                       // corps tres clair : contours plus marques
  var trait=shade(c,clair?-0.45:-0.5);
  // ---- les textes ----------------------------------------------------------
  var brand=String(d.brand||'').trim()||'?';
  var fl=String(d.name||'').replace(new RegExp('^\\s*'+brand.replace(/[.*+?^${}()|[\]\\]/g,'\\$&'),'i'),'')
        .replace(/\([^)]*\)?/g,'').replace(/\s+/g,' ').trim()||'Original';
  var BR=brand.toUpperCase(), FL=fl.toUpperCase();
  /* Largeur estimee d'une capitale grasse en Space Grotesk : 0,66 em. On
     prend large expres : au-dela, textLength resserre le mot dans la place,
     quelle que soit la police reellement chargee (repli systeme compris). */
  function larg(t,fs){return t.length*fs*0.68;}
  function deux(T){
    if(T.indexOf(' ')<0)return [T];
    var ws=T.split(' '),best=null;
    for(var i=1;i<ws.length;i++){var a=ws.slice(0,i).join(' '),b=ws.slice(i).join(' '),m=Math.max(a.length,b.length);if(!best||m<best.m)best={m:m,l:[a,b]};}
    return best.l;
  }
  function plusLong(L){var m=0;for(var i=0;i<L.length;i++)if(L[i].length>m)m=L[i].length;return m;}
  // ---- geometrie par forme -------------------------------------------------
  var G={
    "canette":      {x0:44, x1:196},
    "canette-fine": {x0:64, x1:176},
    "bouteille":    {x0:52, x1:188},
    "bouteille-pet":{x0:48, x1:192},
    "brique":       {x0:50, x1:190}
  }[forme];
  var eX0=G.x0+9, eX1=G.x1-9, eW=eX1-eX0, maxW=eW-14;
  /* Marque : une ligne aussi grande que possible ; deux lignes si un nom a
     plusieurs mots ne tient pas a 24. */
  var bl=[BR], bfs=Math.min(44,maxW/(0.68*BR.length));
  if(bfs<24&&BR.indexOf(' ')>=0){bl=deux(BR);bfs=Math.min(40,maxW/(0.68*plusLong(bl)));}
  bfs=Math.max(19,Math.round(bfs*10)/10);
  var fll=[FL], ffs=Math.min(17,maxW/(0.68*FL.length));
  if(ffs<13&&FL.indexOf(' ')>=0){fll=deux(FL);ffs=Math.min(17,maxW/(0.68*plusLong(fll)));}
  ffs=Math.max(12,Math.round(ffs*10)/10);
  var vfs=12;
  /* Hauteurs de ligne prises sur la boite reelle d'un texte (jambages et
     accents compris : « PASTÈQUE », « AÇAÏ »), pas sur la taille nominale :
     a 1,02 em, deux lignes de marque se chevauchaient. */
  /* LS : interligne du parfum. A 1,24, « ICED TEA » / « SAVEUR PÊCHE » se
     touchaient sur la machine de publication (accents), qui l'a refuse. */
  var LH=1.24, LS=1.38, hTot=12+bl.length*bfs*LH+4+3.5+6+fll.length*ffs*LS+4+vfs*LH+8;
  /* Centree dans la bande que la carte de boisson montre (y 92..268). */
  var eY0=Math.round(180-hTot/2);
  function txt(t,y,fs,poids,fill,ls){
    var fit=larg(t,fs)+ls*t.length>maxW*0.92?' textLength="'+Math.round(Math.min(maxW,larg(t,fs)))+'" lengthAdjust="spacingAndGlyphs"':'';
    return '<text x="120" y="'+y.toFixed(1)+'" text-anchor="middle" font-size="'+fs+'" font-weight="'+poids+'" letter-spacing="'+ls+'" fill="'+fill+'"'+fit+'>'+esc(t)+'</text>';
  }
  var y=eY0+12, et='';
  for(var j=0;j<bl.length;j++){et+=txt(bl[j],y+bfs*0.94,bfs,700,ENCRE,0);y+=bfs*LH;}
  y+=4;
  et+='<rect x="104" y="'+y.toFixed(1)+'" width="32" height="3.5" rx="1.75" fill="'+c+'"/>';
  y+=3.5+6;
  for(var k=0;k<fll.length;k++){et+=txt(fll[k],y+ffs*0.94,ffs,600,parfumCol,0.6);y+=ffs*LS;}
  y+=4;
  et+=txt(volume,y+vfs*0.94,vfs,500,'#5c5650',0.4);
  var etiquette='<rect data-etiquette="1" x="'+eX0+'" y="'+eY0+'" width="'+eW+'" height="'+Math.round(hTot)+'" rx="12" fill="#ffffff" stroke="'+shade(c,-0.25)+'" stroke-width="1.2"/>'+et;
  // ---- decor : quelques bulles ou gouttes, decalees par l'identifiant ------
  function decor(nb,zones,r0,coul){
    var s='';
    for(var q=0;q<nb;q++){
      var z=zones[q%zones.length];
      var jx=((gid*17+q*29)%13)-6, jy=((gid*23+q*13)%17)-8;
      s+='<circle cx="'+(z[0]+jx)+'" cy="'+(z[1]+jy)+'" r="'+(r0+(q%3)*1.6)+'" fill="'+coul+'"/>';
    }
    return s;
  }
  var D='<defs><linearGradient id="'+sid+'c" x1="0" y1="0" x2="1" y2="0">'
    +'<stop offset="0" stop-color="'+shade(c,0.3)+'"/><stop offset="0.22" stop-color="'+shade(c,0.08)+'"/>'
    +'<stop offset="0.62" stop-color="'+c+'"/><stop offset="1" stop-color="'+shade(c,-0.3)+'"/></linearGradient>'
    +'<linearGradient id="'+sid+'m" x1="0" y1="0" x2="1" y2="0">'
    +'<stop offset="0" stop-color="#e9ebee"/><stop offset="0.5" stop-color="#b9bec5"/><stop offset="1" stop-color="#868b93"/></linearGradient></defs>';
  var ombre='<ellipse cx="120" cy="344" rx="'+((G.x1-G.x0)/2-4)+'" ry="7" fill="#000" fill-opacity="0.14"/>';
  var reflet=function(x,y0,h){return '<rect x="'+x+'" y="'+y0+'" width="9" height="'+h+'" rx="4.5" fill="#fff" fill-opacity="0.3"/>';};
  var corps='', haut='';
  if(forme==="canette"||forme==="canette-fine"){
    var x0=G.x0,x1=G.x1,yt=forme==="canette"?40:24,yb=334;
    corps='<path d="M'+(x0+8)+','+yt+' L'+(x1-8)+','+yt+' Q'+x1+','+yt+' '+x1+','+(yt+14)+' L'+x1+','+(yb-16)+' Q'+x1+','+yb+' '+(x1-14)+','+yb+' L'+(x0+14)+','+yb+' Q'+x0+','+yb+' '+x0+','+(yb-16)+' L'+x0+','+(yt+14)+' Q'+x0+','+yt+' '+(x0+8)+','+yt+' Z" fill="url(#'+sid+'c)" stroke="'+trait+'" stroke-width="1.6"/>'
      +decor(6,[[x0+22,yt+34],[x1-24,yt+52],[x0+30,yb-36],[x1-28,yb-24],[120,yt+22],[x1-20,yb-56]],3.2,shade(c,0.38))
      +reflet(x0+9,yt+20,yb-yt-44)
      +'<path d="M'+(x0+12)+','+(yb-6)+' Q120,'+(yb+3)+' '+(x1-12)+','+(yb-6)+'" fill="none" stroke="'+shade(c,-0.45)+'" stroke-width="2.4" stroke-linecap="round"/>';
    haut='<ellipse cx="120" cy="'+yt+'" rx="'+((x1-x0)/2-6)+'" ry="9" fill="url(#'+sid+'m)" stroke="#6b7078" stroke-width="1.2"/>'
      +'<ellipse cx="120" cy="'+(yt-1)+'" rx="'+((x1-x0)/2-18)+'" ry="5.5" fill="#d3d7dc" stroke="#9aa0a7" stroke-width="1"/>'
      +'<rect x="110" y="'+(yt-5)+'" width="20" height="6" rx="3" fill="#a3a8af"/>';
  }
  else if(forme==="bouteille"){
    // verre : col fin, epaules rondes, capsule couronne couleur foncee
    var sil='M106,46 L106,84 C106,104 54,118 54,152 L54,316 C54,328 62,334 74,334 L166,334 C178,334 186,328 186,316 L186,152 C186,118 134,104 134,84 L134,46 Z';
    corps='<path d="'+sil+'" fill="url(#'+sid+'c)" stroke="'+trait+'" stroke-width="1.6"/>'
      +decor(5,[[78,160],[164,176],[80,300],[160,296],[120,128]],2.6,shade(c,0.42))
      +reflet(64,150,166)+'<rect x="111" y="52" width="6" height="34" rx="3" fill="#fff" fill-opacity="0.4"/>';
    haut='<rect x="101" y="28" width="38" height="20" rx="4" fill="'+shade(c,-0.5)+'" stroke="'+shade(c,-0.65)+'" stroke-width="1"/>'
      +'<path d="M101,44 L139,44" stroke="'+shade(c,-0.25)+'" stroke-width="2.4"/>';
  }
  else if(forme==="bouteille-pet"){
    // plastique : bouchon a stries, col court, epaules larges, deux gorges
    var pet='M102,62 L102,72 C102,88 50,96 50,124 L50,318 C50,328 58,334 70,334 L170,334 C182,334 190,328 190,318 L190,124 C190,96 138,88 138,72 L138,62 Z';
    corps='<path d="'+pet+'" fill="url(#'+sid+'c)" stroke="'+trait+'" stroke-width="1.6"/>'
      +'<path d="M52,106 Q120,98 188,106 M52,300 Q120,308 188,300" fill="none" stroke="'+shade(c,-0.3)+'" stroke-width="2"/>'
      +decor(4,[[72,282],[168,288],[90,318],[150,316]],2.4,shade(c,0.42))
      +reflet(60,112,196);
    haut='<rect x="98" y="54" width="44" height="9" rx="2" fill="'+shade(c,-0.2)+'" stroke="'+trait+'" stroke-width="1"/>'
      +'<rect x="100" y="26" width="40" height="30" rx="5" fill="'+shade(c,-0.5)+'" stroke="'+shade(c,-0.65)+'" stroke-width="1"/>'
      +'<path d="M108,30 L108,52 M116,30 L116,52 M124,30 L124,52 M132,30 L132,52" stroke="'+shade(c,-0.3)+'" stroke-width="2"/>';
  }
  else{
    // brique : dessus en pignon, bouchon, pli de l'arete
    corps='<path d="M50,72 L190,72 L190,322 Q190,334 178,334 L62,334 Q50,334 50,322 Z" fill="url(#'+sid+'c)" stroke="'+trait+'" stroke-width="1.6"/>'
      +decor(4,[[70,90],[170,96],[72,316],[166,312]],3.4,shade(c,0.36))
      +'<path d="M178,74 L178,330" stroke="#000" stroke-opacity="0.14" stroke-width="10"/>'
      +reflet(58,80,240);
    haut='<path d="M50,72 L66,40 L174,40 L190,72 Z" fill="'+shade(c,0.25)+'" stroke="'+trait+'" stroke-width="1.6"/>'
      +'<path d="M50,72 L66,40 L66,72 Z" fill="'+shade(c,-0.15)+'"/><path d="M190,72 L174,40 L174,72 Z" fill="'+shade(c,-0.3)+'"/>'
      +'<rect x="128" y="24" width="26" height="18" rx="4" fill="'+shade(c,-0.5)+'" stroke="'+shade(c,-0.65)+'" stroke-width="1"/>';
  }
  return '<svg viewBox="0 0 240 360" xmlns="http://www.w3.org/2000/svg" data-forme="'+forme+'" font-family="'+F+'">'
    +D+ombre+corps+haut+etiquette+'</svg>';
};


/* ── art_jarritos.js ── */
// Gabarit parametrique Jarritos — bouteille en verre : corps court et trapu,
// col tres long et fin avec 4 anneaux, capsule couronne couleur du parfum,
// liquide eclatant d.color, etiquette blanche presque carree avec "Jarritos"
// en arc (couleur foncee du parfum) et le PARFUM en dessous.
ART["jarritos"]=function(d){
  var c=d.color||'#e67e22', id=d.id;
  var dk=shade(c,-0.45);
  // Parfum = nom sans le prefixe de marque
  var fl=String(d.name||'').replace(new RegExp('^\\s*'+String(d.brand||'Jarritos'),'i'),'').replace(/\s+/g,' ').trim()||'Original';
  var FL=fl.toUpperCase();
  // decoupe en 2 lignes si trop long
  var lines=[FL];
  if(FL.length>11 && FL.indexOf(' ')>-1){
    var ws=FL.split(' '), a='', b='';
    for(var i=0;i<ws.length;i++){ if(a.length<=FL.length/2-1) a+=(a?' ':'')+ws[i]; else b+=(b?' ':'')+ws[i]; }
    if(!b){ b=a.split(' ').pop(); a=a.split(' ').slice(0,-1).join(' '); }
    lines=[a,b];
  }
  var mx=0; for(var j=0;j<lines.length;j++) if(lines[j].length>mx) mx=lines[j].length;
  var fs=mx<=6?14:(mx<=9?12:(mx<=12?10.5:9.5));
  if(lines.length>1 && fs>10.5) fs=10.5;
  function tspan(t,y){
    var est=t.length*fs*0.68;
    var fit=est>80?' textLength="80" lengthAdjust="spacingAndGlyphs"':'';
    return '<text x="120" y="'+y+'" text-anchor="middle" font-size="'+fs+'" font-weight="800" letter-spacing="0.3" fill="'+dk+'"'+fit+'>'+t+'</text>';
  }
  var flavorTxt= lines.length===1 ? tspan(lines[0],292) : tspan(lines[0],286)+tspan(lines[1],298);
  // capsule couronne : bord crante en bas
  var zig='M100,30 Q100,25 105,25 L135,25 Q140,25 140,30 L140,41';
  for(var x=138;x>=102;x-=4){ zig+=' L'+x+',45 L'+(x-2)+',41'; }
  zig+=' Z';
  // 4 anneaux du col
  var rings='';
  var ry=[55,67,79,91];
  for(var k=0;k<4;k++){
    rings+='<rect x="104" y="'+ry[k]+'" width="32" height="7" rx="3.5" fill="url(#jn'+id+')" stroke="'+dk+'" stroke-width="1.6"/>';
  }
  return '<svg viewBox="0 0 240 360" xmlns="http://www.w3.org/2000/svg" font-family="system-ui,sans-serif">'
  +'<defs>'
  // liquide vertical 3 stops
  +'<linearGradient id="jl'+id+'" x1="0" y1="0" x2="0" y2="1">'
  +'<stop offset="0" stop-color="'+shade(c,0.3)+'"/>'
  +'<stop offset="0.55" stop-color="'+c+'"/>'
  +'<stop offset="1" stop-color="'+shade(c,-0.25)+'"/>'
  +'</linearGradient>'
  // col / anneaux horizontal
  +'<linearGradient id="jn'+id+'" x1="0" y1="0" x2="1" y2="0">'
  +'<stop offset="0" stop-color="'+shade(c,0.5)+'"/>'
  +'<stop offset="0.5" stop-color="'+shade(c,0.05)+'"/>'
  +'<stop offset="1" stop-color="'+shade(c,-0.35)+'"/>'
  +'</linearGradient>'
  // capsule couronne
  +'<linearGradient id="jc'+id+'" x1="0" y1="0" x2="1" y2="0">'
  +'<stop offset="0" stop-color="'+shade(c,0.45)+'"/>'
  +'<stop offset="0.5" stop-color="'+shade(c,-0.05)+'"/>'
  +'<stop offset="1" stop-color="'+shade(c,-0.45)+'"/>'
  +'</linearGradient>'
  // etiquette blanche legerement chaude
  +'<linearGradient id="jw'+id+'" x1="0" y1="0" x2="1" y2="0">'
  +'<stop offset="0" stop-color="#ffffff"/>'
  +'<stop offset="0.6" stop-color="#f8f5ef"/>'
  +'<stop offset="1" stop-color="#e9e2d6"/>'
  +'</linearGradient>'
  // arc pour le mot Jarritos
  +'<path id="ja'+id+'" d="M83,263 Q120,235 157,263"/>'
  +'</defs>'
  // ombre au sol
  +'<ellipse cx="120" cy="334" rx="62" ry="9" fill="#000" opacity="0.14"/>'
  // silhouette bouteille remplie de liquide (col tres long + corps court et trapu)
  +'<path d="M109,46 L109,192 C109,212 66,210 66,240 L66,302 Q66,322 86,322 L154,322 Q174,322 174,302 L174,240 C174,210 131,212 131,192 L131,46 Z"'
  +' fill="url(#jl'+id+')" stroke="'+dk+'" stroke-width="2.5" stroke-linejoin="round"/>'
  // espace vide en haut du col + surface du liquide
  +'<rect x="110.4" y="47" width="19.2" height="13" fill="#edf4f7"/>'
  +'<ellipse cx="120" cy="60" rx="9.6" ry="2.6" fill="'+shade(c,0.45)+'"/>'
  // 4 anneaux du col
  +rings
  // bulles dans le corps
  +'<circle cx="90" cy="244" r="2.4" fill="#fff" opacity="0.55"/>'
  +'<circle cx="156" cy="226" r="2" fill="#fff" opacity="0.5"/>'
  +'<circle cx="99" cy="220" r="1.7" fill="#fff" opacity="0.5"/>'
  +'<circle cx="150" cy="316" r="2.2" fill="#fff" opacity="0.45"/>'
  // bande sombre a la base (assise du verre)
  +'<rect x="72" y="311" width="96" height="8" rx="4" fill="'+shade(c,-0.4)+'" opacity="0.3"/>'
  // reflet vertical clair a gauche
  +'<rect x="70" y="232" width="8" height="82" rx="4" fill="#fff" opacity="0.38"/>'
  +'<rect x="112" y="102" width="4" height="82" rx="2" fill="#fff" opacity="0.45"/>'
  // bord droit assombri
  +'<path d="M169,236 Q172,272 168,314" stroke="'+shade(c,-0.5)+'" stroke-width="6" fill="none" opacity="0.32" stroke-linecap="round"/>'
  +'<path d="M128.5,66 L128.5,186" stroke="'+shade(c,-0.5)+'" stroke-width="3" fill="none" opacity="0.3" stroke-linecap="round"/>'
  // etiquette blanche presque carree
  +'<rect x="76" y="232" width="88" height="78" rx="8" fill="url(#jw'+id+')" stroke="#d8d2c6" stroke-width="1.5"/>'
  // "Jarritos" en arc, couleur foncee du parfum
  +'<text font-size="20" font-weight="800" font-style="italic" fill="'+dk+'" letter-spacing="0.3">'
  +'<textPath href="#ja'+id+'" startOffset="50%" text-anchor="middle">Jarritos</textPath></text>'
  // petit trait sous l\'arc
  +'<path d="M98,271 Q120,278 142,271" stroke="'+dk+'" stroke-width="1.6" fill="none" stroke-linecap="round"/>'
  // PARFUM
  +flavorTxt
  // capsule couronne couleur du parfum
  +'<path d="'+zig+'" fill="url(#jc'+id+')" stroke="'+shade(c,-0.55)+'" stroke-width="1.8" stroke-linejoin="round"/>'
  +'<rect x="106" y="27.5" width="8" height="14" rx="3.5" fill="#fff" opacity="0.4"/>'
  +'</svg>';
};


/* ── art_milkis.js ── */
// Gabarit parametrique Milkis — canette 250ml coreenne.
// Identite : moitie haute blanche / moitie basse degradee d.color, separees par
// une vague douce. "MILKIS" bleu #2b6cb8 incline sur le blanc, parfum en petites
// capitales dessous, gouttes de lait stylisees sur la partie coloree.
ART["milkis"]=function(d){
  var c=d.color||'#aed6f1', id=d.id;
  /* ECHAPPEMENT : SEUL GABARIT SUR 23 QUI N'EN AVAIT PAS (mesure du 06/12/2026).
     Le nom arrive ici DECODE : discoveryIconHTML passe desechapper(d.name)
     (index.html l.31213), justement pour reafficher les vieux noms pollues.
     Un document discoveries dont le nom vaut « &lt;/text&gt;&lt;a
     href=//x.tld&gt;clic » ne porte AUCUN chevron litteral — il traverse donc
     nomPropre et toute garde qui ne cherche que < et > — mais desechapper le
     rend a l'etat brut, et la ligne du parfum l'interpolait tel quel : le
     <text> se refermait et un lien s'inserait dans CHAQUE carte qui affiche
     cette boisson. Chaine mesuree de bout en bout dans
     outils/essai-dessins-echappes.mjs. */
  function esc(s){return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');}
  // Parfum = nom sans le prefixe de marque
  var fl=String(d.name||'').replace(new RegExp(String(d.brand||'Milkis'),'ig'),'').replace(/milkis/ig,'').replace(/\s+/g,' ').trim()||'Original';
  var FL=fl.toUpperCase();
  var n=FL.length;
  var fs=n<=5?15:(n<=7?13.5:(n<=9?12:10.5));
  var ls=n<=7?2.4:1.6;
  var est=n*fs*0.72+(n-1)*ls;
  var tfit=est>126?' textLength="126" lengthAdjust="spacingAndGlyphs"':'';
  var flc=shade(c,-0.52);
  // silhouette de la canette
  var P='M62,78 C54,84 48,90 48,98 L48,292 C48,300 52,306 56,312 C59,317 62,320 70,320 L170,320 C178,320 181,317 184,312 C188,306 192,300 192,292 L192,98 C192,90 186,84 178,78 Z';
  // goutte de lait stylisee
  function dp(x,y,s){
    return '<g transform="translate('+x+','+y+') scale('+s+')">'
      +'<path d="M0,-14 C5,-6 9,-1 9,4 A9,9 0 1,1 -9,4 C-9,-1 -5,-6 0,-14 Z" fill="#ffffff" stroke="'+shade(c,-0.35)+'" stroke-width="1.2" stroke-opacity="0.45"/>'
      +'<circle cx="-3" cy="3.5" r="2.4" fill="'+shade(c,0.8)+'" opacity="0.85"/>'
      +'</g>';
  }
  return '<svg viewBox="0 0 240 360" xmlns="http://www.w3.org/2000/svg" font-family="system-ui,sans-serif">'
  +'<defs>'
  // blanc de la canette (galbe horizontal)
  +'<linearGradient id="mkb'+id+'" x1="0" y1="0" x2="1" y2="0">'
  +'<stop offset="0" stop-color="#ffffff"/>'
  +'<stop offset="0.5" stop-color="#fbfcfd"/>'
  +'<stop offset="0.82" stop-color="#eef1f4"/>'
  +'<stop offset="1" stop-color="#dbe1e6"/>'
  +'</linearGradient>'
  // bas colore du parfum (4 stops verticaux)
  +'<linearGradient id="mkc'+id+'" x1="0" y1="0" x2="0" y2="1">'
  +'<stop offset="0" stop-color="'+shade(c,0.32)+'"/>'
  +'<stop offset="0.4" stop-color="'+c+'"/>'
  +'<stop offset="0.75" stop-color="'+shade(c,-0.18)+'"/>'
  +'<stop offset="1" stop-color="'+shade(c,-0.38)+'"/>'
  +'</linearGradient>'
  // couvercle aluminium
  +'<linearGradient id="mkl'+id+'" x1="0" y1="0" x2="1" y2="0">'
  +'<stop offset="0" stop-color="#eef1f3"/>'
  +'<stop offset="0.45" stop-color="#c3cad0"/>'
  +'<stop offset="1" stop-color="#8d959c"/>'
  +'</linearGradient>'
  // galbe cylindrique global
  +'<linearGradient id="mko'+id+'" x1="0" y1="0" x2="1" y2="0">'
  +'<stop offset="0" stop-color="#ffffff" stop-opacity="0.5"/>'
  +'<stop offset="0.16" stop-color="#ffffff" stop-opacity="0.06"/>'
  +'<stop offset="0.45" stop-color="#ffffff" stop-opacity="0"/>'
  +'<stop offset="0.78" stop-color="#000000" stop-opacity="0"/>'
  +'<stop offset="0.94" stop-color="#000000" stop-opacity="0.15"/>'
  +'<stop offset="1" stop-color="#000000" stop-opacity="0.3"/>'
  +'</linearGradient>'
  +'<clipPath id="mkp'+id+'"><path d="'+P+'"/></clipPath>'
  +'</defs>'
  // ombre au sol
  +'<ellipse cx="120" cy="330" rx="72" ry="9" fill="#000" opacity="0.14"/>'
  // corps blanc
  +'<path d="'+P+'" fill="url(#mkb'+id+')"/>'
  +'<g clip-path="url(#mkp'+id+')">'
  // moitie basse coloree, separee par une vague douce
  +'<path d="M40,208 C70,196 95,214 122,206 C150,198 172,206 200,196 L200,345 L40,345 Z" fill="url(#mkc'+id+')"/>'
  // crete de vague laiteuse + seconde vague
  +'<path d="M40,208 C70,196 95,214 122,206 C150,198 172,206 200,196" fill="none" stroke="#ffffff" stroke-width="5.5" stroke-linecap="round" opacity="0.95"/>'
  +'<path d="M40,221 C72,210 98,225 126,218 C152,212 176,219 200,209" fill="none" stroke="'+shade(c,0.55)+'" stroke-width="3" stroke-linecap="round" opacity="0.6"/>'
  // gouttes de lait stylisees
  +dp(92,252,1.05)+dp(143,238,0.72)+dp(126,290,0.9)
  // contenance
  +'<text x="120" y="313" text-anchor="middle" font-size="9.5" font-weight="600" letter-spacing="1" fill="#ffffff" opacity="0.9">250 ml</text>'
  // ombre du fond
  +'<ellipse cx="120" cy="322" rx="68" ry="8" fill="#000" opacity="0.18"/>'
  // ombre sous le couvercle
  +'<rect x="44" y="80" width="152" height="14" fill="#000" opacity="0.05"/>'
  // galbe + reflet vertical clair a gauche, bord droit assombri
  +'<rect x="44" y="60" width="152" height="266" fill="url(#mko'+id+')"/>'
  +'<rect x="57" y="104" width="10" height="200" rx="5" fill="#ffffff" opacity="0.45"/>'
  +'</g>'
  // logo incline + parfum en petites capitales
  +'<g transform="rotate(-7 120 140)">'
  +'<text x="120" y="147" text-anchor="middle" font-size="35" font-weight="800" font-style="italic" fill="#2b6cb8" letter-spacing="1" textLength="128" lengthAdjust="spacingAndGlyphs">MILKIS</text>'
  +'<path d="M64,155 Q120,163 176,151" fill="none" stroke="#2b6cb8" stroke-width="3" stroke-linecap="round" opacity="0.9"/>'
  +'<text x="120" y="179" text-anchor="middle" font-size="'+fs+'" font-weight="700" letter-spacing="'+ls+'" fill="'+flc+'"'+tfit+'>'+esc(FL)+'</text>'
  +'</g>'
  // contour du corps
  +'<path d="'+P+'" fill="none" stroke="#8d979f" stroke-width="2" opacity="0.9"/>'
  // couvercle aluminium
  +'<ellipse cx="120" cy="76" rx="58" ry="11.5" fill="url(#mkl'+id+')" stroke="#7d868e" stroke-width="1.5"/>'
  +'<ellipse cx="120" cy="76" rx="47" ry="8" fill="#c7ced4" stroke="#939ba3" stroke-width="1"/>'
  +'<rect x="112" y="71" width="17" height="7.5" rx="3.5" fill="#aab2b9" stroke="#7d868e" stroke-width="1"/>'
  +'<circle cx="117" cy="74.8" r="2.2" fill="#8b939b"/>'
  +'</svg>';
};


/* ── art_mogu-mogu.js ── */
// Gabarit parametrique Mogu Mogu — bouteille PET courte et trapue, epaules
// carrees, petit goulot, bouchon vert. Jus = d.color avec cubes de nata de
// coco blancs, etiquette blanche bordee de la couleur du parfum.
// Gamme "Ice Tea" : bouteille plus haute + bandeau ICE TEA sur l'etiquette.
ART["mogu mogu"]=function(d){
  var c=d.color||'#f39c12', id=d.id;
  var raw=String(d.name||'');
  var ice=/ice\s*tea/i.test(raw);
  // Parfum = nom sans le prefixe de marque (et sans "Ice Tea")
  var fl=raw.replace(/mogu\s*mogu/ig,'').replace(/ice\s*tea/ig,'').replace(/\s+/g,' ').trim()||'Original';
  fl=fl.toUpperCase();
  var n=fl.length;
  var pfs=n<=6?14:(n<=9?13:(n<=12?11:9.5));
  var fit=(pfs*0.62*n)>94?' textLength="94" lengthAdjust="spacingAndGlyphs"':'';
  var dk=shade(c,-0.42);            // couleur foncee du parfum (logo)
  var vg='#3fae5a';                 // vert bouchon
  var t=ice?-30:0;                  // decalage vertical : Ice Tea plus haute
  // micro-variation deterministe par parfum : distingue les parfums
  // auxquels le catalogue donne la meme couleur
  var hs=0; for(var i=0;i<fl.length;i++) hs+=fl.charCodeAt(i);
  var v=((hs%7)-3)*0.03;            // -0.09 .. +0.09
  // etiquette
  var ly=ice?176:184, lh=ice?96:84;
  var my1=ice?216:214, my2=ice?239:240;      // lignes MOGU / MOGU
  var mfs=ice?22:25;
  var py=ice?246:248, pty=ice?259:261.5;     // pastille parfum
  var s='<svg viewBox="0 0 240 360" xmlns="http://www.w3.org/2000/svg" font-family="system-ui,sans-serif">'
  +'<defs>'
  // jus : degrade vertical 4 stops de la couleur du parfum
  +'<linearGradient id="mgJ'+id+'" x1="0" y1="0" x2="0" y2="1">'
  +'<stop offset="0" stop-color="'+shade(c,0.3+v)+'"/>'
  +'<stop offset="0.35" stop-color="'+shade(c,0.08+v)+'"/>'
  +'<stop offset="0.72" stop-color="'+shade(c,v)+'"/>'
  +'<stop offset="1" stop-color="'+shade(c,-0.2+v)+'"/>'
  +'</linearGradient>'
  // bouchon vert
  +'<linearGradient id="mgC'+id+'" x1="0" y1="0" x2="1" y2="0">'
  +'<stop offset="0" stop-color="'+shade(vg,0.35)+'"/>'
  +'<stop offset="0.5" stop-color="'+vg+'"/>'
  +'<stop offset="1" stop-color="'+shade(vg,-0.35)+'"/>'
  +'</linearGradient>'
  +'</defs>'
  // ombre au sol
  +'<ellipse cx="120" cy="336" rx="66" ry="9" fill="#000" opacity="0.13"/>'
  // corps PET trapu, epaules carrees, petit goulot
  +'<path d="M104,'+(76+t)+' L104,'+(85+t)+' C104,'+(91+t)+' 98,'+(93+t)+' 88,'+(97+t)
  +' Q58,'+(106+t)+' 58,'+(126+t)+' L58,304 Q58,326 80,326 L160,326 Q182,326 182,304'
  +' L182,'+(126+t)+' Q182,'+(106+t)+' 152,'+(97+t)+' C142,'+(93+t)+' 136,'+(91+t)+' 136,'+(85+t)
  +' L136,'+(76+t)+' Z" fill="#f2f6f7" stroke="'+shade(c,-0.5)+'" stroke-width="2.5" stroke-linejoin="round"/>'
  // le jus (rempli jusqu au goulot)
  +'<path d="M108,'+(80+t)+' L108,'+(85+t)+' C108,'+(93+t)+' 101,'+(96+t)+' 91,'+(100+t)
  +' Q63,'+(109+t)+' 63,'+(127+t)+' L63,303 Q63,321 81,321 L159,321 Q177,321 177,303'
  +' L177,'+(127+t)+' Q177,'+(109+t)+' 149,'+(100+t)+' C139,'+(96+t)+' 132,'+(93+t)+' 132,'+(85+t)
  +' L132,'+(80+t)+' Z" fill="url(#mgJ'+id+')"/>'
  // ligne d epaule
  +'<path d="M66,'+(122+t)+' Q120,'+(112+t)+' 174,'+(122+t)+'" stroke="'+shade(c,-0.3)+'" stroke-width="2" fill="none" opacity="0.3"/>'
  // cubes de nata de coco (8, blancs, legerement inclines)
  +'<g fill="#fff" opacity="0.95" stroke="'+shade(c,-0.22)+'" stroke-width="1.2">'
  +'<rect x="76" y="'+(136+t)+'" width="14" height="14" rx="2.8" transform="rotate(-12 83 '+(143+t)+')"/>'
  +'<rect x="108" y="'+(126+t)+'" width="13" height="13" rx="2.6" transform="rotate(8 114 '+(132+t)+')"/>'
  +'<rect x="146" y="'+(140+t)+'" width="14" height="14" rx="2.8" transform="rotate(16 153 '+(147+t)+')"/>'
  +'<rect x="90" y="'+(160+t)+'" width="12" height="12" rx="2.4" transform="rotate(-18 96 '+(166+t)+')"/>'
  +'<rect x="128" y="'+(162+t)+'" width="13" height="13" rx="2.6" transform="rotate(5 134 '+(168+t)+')"/>'
  // — en dessous de l etiquette
  +'<rect x="80" y="288" width="14" height="14" rx="2.8" transform="rotate(10 87 295)"/>'
  +'<rect x="118" y="296" width="13" height="13" rx="2.6" transform="rotate(-13 124 302)"/>'
  +'<rect x="150" y="284" width="12" height="12" rx="2.4" transform="rotate(18 156 290)"/>'
  +'</g>'
  // mention nata de coco sur le jus
  +'<text x="120" y="281" text-anchor="middle" font-size="7.5" font-weight="700" fill="#fff" opacity="0.85" letter-spacing="1">NATA DE COCO</text>'
  // rainures PET du bas
  +'<path d="M63,302 L177,302 M63,310 L177,310" stroke="'+shade(c,-0.3)+'" stroke-width="1.6" opacity="0.3"/>'
  // etiquette blanche joyeuse bordee de la couleur du parfum
  +'<rect x="54" y="'+ly+'" width="132" height="'+lh+'" rx="11" fill="#fff" stroke="'+c+'" stroke-width="5"/>'
  +'<rect x="61" y="'+(ly+7)+'" width="118" height="'+(lh-14)+'" rx="7" fill="none" stroke="'+shade(c,0.55)+'" stroke-width="1.5"/>'
  // points joyeux couleur parfum
  +'<circle cx="71" cy="'+(ly+17)+'" r="3.2" fill="'+shade(c,0.15)+'"/>'
  +'<circle cx="169" cy="'+(ly+17)+'" r="3.2" fill="'+shade(c,0.15)+'"/>'
  +'<circle cx="66" cy="'+(ly+27)+'" r="2" fill="'+shade(c,0.4)+'"/>'
  +'<circle cx="174" cy="'+(ly+27)+'" r="2" fill="'+shade(c,0.4)+'"/>'
  +(ice
    ? '<rect x="82" y="'+(ly+6)+'" width="76" height="15" rx="7.5" fill="'+dk+'"/>'
      +'<text x="120" y="'+(ly+17.2)+'" text-anchor="middle" font-size="10" font-weight="800" fill="#fff" letter-spacing="2">ICE TEA</text>'
    : '')
  // MOGU MOGU en lettres rondes de la couleur foncee du parfum
  +'<text x="120" y="'+my1+'" text-anchor="middle" font-size="'+mfs+'" font-weight="800" fill="'+dk+'" stroke="'+dk+'" stroke-width="2" paint-order="stroke" stroke-linejoin="round" letter-spacing="1.5">MOGU</text>'
  +'<text x="120" y="'+my2+'" text-anchor="middle" font-size="'+mfs+'" font-weight="800" fill="'+dk+'" stroke="'+dk+'" stroke-width="2" paint-order="stroke" stroke-linejoin="round" letter-spacing="1.5">MOGU</text>'
  // le parfum, sur pastille foncee
  +'<rect x="68" y="'+py+'" width="104" height="19" rx="9.5" fill="'+dk+'"/>'
  +'<text x="120" y="'+pty+'" text-anchor="middle" font-size="'+pfs+'" font-weight="700" fill="#fff"'+fit+'>'+String(fl).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;')+'</text>'
  // reflet vertical clair a gauche (au-dessus et en dessous de l etiquette)
  +'<rect x="68" y="'+(132+t)+'" width="10" height="'+(ly-138-t)+'" rx="5" fill="#fff" opacity="0.5"/>'
  +'<rect x="68" y="'+(ly+lh+6)+'" width="10" height="'+(316-ly-lh-6)+'" rx="5" fill="#fff" opacity="0.4"/>'
  +'<path d="M98,'+(94+t)+' Q78,'+(102+t)+' 70,'+(118+t)+'" stroke="#fff" stroke-width="4.5" fill="none" opacity="0.55" stroke-linecap="round"/>'
  // bord droit assombri
  +'<rect x="165" y="'+(132+t)+'" width="9" height="'+(ly-138-t)+'" rx="4.5" fill="'+shade(c,-0.5)+'" opacity="0.2"/>'
  +'<rect x="165" y="'+(ly+lh+6)+'" width="9" height="'+(316-ly-lh-6)+'" rx="4.5" fill="'+shade(c,-0.5)+'" opacity="0.18"/>'
  // goulot + bouchon vert strie
  +'<rect x="100" y="'+(72+t)+'" width="40" height="6" rx="3" fill="'+shade(vg,-0.25)+'"/>'
  +'<rect x="98" y="'+(52+t)+'" width="44" height="22" rx="5" fill="url(#mgC'+id+')"/>'
  +'<path d="M106,'+(55+t)+' L106,'+(71+t)+' M113,'+(54+t)+' L113,'+(72+t)+' M120,'+(54+t)+' L120,'+(72+t)
  +' M127,'+(54+t)+' L127,'+(72+t)+' M134,'+(55+t)+' L134,'+(71+t)+'" stroke="'+shade(vg,-0.4)+'" stroke-width="1.6" opacity="0.6"/>'
  +'<rect x="102" y="'+(55+t)+'" width="4" height="14" rx="2" fill="#fff" opacity="0.4"/>'
  +'</svg>';
  return s;
};


/* ── art_monster.js ── */
// Gabarit parametrique Monster — canette haute NOIRE, les trois griffes de la
// couleur du parfum en travers (la signature qu'on reconnait de loin), le nom
// en capitales sous les griffes, le parfum en bas.
ART["monster"]=function(d){
  var c=d.color||'#39ff14', id=d.id||0;
  var lt=shade(c,0.45);
  function esc(s){return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');}
  var fl=String(d.name||'').replace(new RegExp('^\\s*'+String(d.brand||'Monster'),'i'),'')
        .replace(/\([^)]*\)?/g,'').replace(/\s+/g,' ').trim();
  var FL=(fl||'Energy').toUpperCase();
  var fs=FL.length<=8?13:(FL.length<=13?11:(FL.length<=18?9.5:8.4));
  var fit=FL.length*fs*0.78>86?' textLength="86" lengthAdjust="spacingAndGlyphs"':'';
  var nom=String(d.brand||'Monster').toUpperCase();
  var fnom=nom.length<=7?26:(nom.length<=10?21:17);
  var fitn=nom.length*fnom*0.78>90?' textLength="90" lengthAdjust="spacingAndGlyphs"':'';
  /* Trois griffes : des bandes effilees, legerement en biais, un peu decalees
     l'une de l'autre — dessinees en chemins pour rester nettes a 44 px. */
  function griffe(x,ep){
    return 'M'+x+',96 C'+(x+7)+',150 '+(x+3)+',196 '+(x-9)+',250 L'+(x-9+ep)+',252 C'+(x+3+ep*0.7)+',196 '+(x+7+ep*0.6)+',150 '+(x+ep)+',96 Z';
  }
  return '<svg viewBox="0 0 240 360" xmlns="http://www.w3.org/2000/svg" font-family="system-ui,sans-serif">'
  +'<defs>'
  +'<linearGradient id="mb'+id+'" x1="0" y1="0" x2="1" y2="0">'
  +'<stop offset="0" stop-color="#3b3b40"/><stop offset="0.18" stop-color="#1c1c20"/>'
  +'<stop offset="0.55" stop-color="#0d0d10"/><stop offset="0.88" stop-color="#050506"/>'
  +'<stop offset="1" stop-color="#2a2a2e"/></linearGradient>'
  +'<linearGradient id="ml'+id+'" x1="0" y1="0" x2="1" y2="0">'
  +'<stop offset="0" stop-color="#eceef1"/><stop offset="0.5" stop-color="#aab0b8"/><stop offset="1" stop-color="#71767e"/></linearGradient>'
  +'<linearGradient id="mg'+id+'" x1="0" y1="0" x2="0" y2="1">'
  +'<stop offset="0" stop-color="'+shade(c,0.35)+'"/><stop offset="1" stop-color="'+shade(c,-0.2)+'"/></linearGradient>'
  +'<clipPath id="mc'+id+'"><path d="M77,58 C73,64 72,70 72,78 L72,288 C72,300 75,308 81,314 L83,317 C85,320 89,321 95,321 L145,321 C151,321 155,320 157,317 L159,314 C165,308 168,300 168,288 L168,78 C168,70 167,64 163,58 Z"/></clipPath>'
  +'</defs>'
  +'<ellipse cx="120" cy="336" rx="58" ry="8" fill="#000" opacity="0.16"/>'
  +'<path d="M77,58 C73,64 72,70 72,78 L72,288 C72,300 75,308 81,314 L83,317 C85,320 89,321 95,321 L145,321 C151,321 155,320 157,317 L159,314 C165,308 168,300 168,288 L168,78 C168,70 167,64 163,58 Z"'
  +' fill="url(#mb'+id+')" stroke="#000" stroke-width="1.6"/>'
  +'<g clip-path="url(#mc'+id+')">'
  +'<path d="'+griffe(96,13)+'" fill="url(#mg'+id+')"/>'
  +'<path d="'+griffe(120,15)+'" fill="url(#mg'+id+')"/>'
  +'<path d="'+griffe(144,13)+'" fill="url(#mg'+id+')"/>'
  +'<text x="120" y="278" text-anchor="middle" font-size="'+fnom+'" font-weight="800" letter-spacing="1.4" fill="#fff"'+fitn+'>'+esc(nom)+'</text>'
  +'<text x="120" y="298" text-anchor="middle" font-size="'+fs+'" font-weight="800" letter-spacing="0.8" fill="'+lt+'"'+fit+'>'+esc(FL)+'</text>'
  +'<rect x="78" y="60" width="12" height="258" rx="6" fill="#fff" opacity="0.10"/>'
  +'</g>'
  +'<path d="M77,58 C90,52 150,52 163,58 L163,66 C150,60 90,60 77,66 Z" fill="url(#ml'+id+')"/>'
  +'<ellipse cx="120" cy="58" rx="43" ry="7" fill="url(#ml'+id+')" stroke="#8d949c" stroke-width="1"/>'
  +'<ellipse cx="120" cy="58" rx="30" ry="4.2" fill="#c9ced4"/>'
  +'<path d="M75,300 C88,308 152,308 165,300 L165,306 C152,314 88,314 75,306 Z" fill="#000" opacity="0.22"/>'
  +'</svg>';
};


/* ── art_mountain-dew.js ── */
// Gabarit parametrique Mountain Dew — canette 33cl : corps degrade dans la
// couleur du parfum, bande diagonale sombre #0f260c portant "MTN" blanc
// italique au-dessus de "DEW" rouge contoure blanc, PARFUM en capitales
// blanches sous la bande, eclats anguleux discrets, couvercle aluminium.
ART["mountain dew"]=function(d){
  var c=d.color||'#39b54a', id=d.id;
  var dk=shade(c,-0.45), lt=shade(c,0.55);
  // Parfum = nom sans le prefixe de marque
  var fl=String(d.name||'').replace(new RegExp('^\\s*'+String(d.brand||'Mountain Dew'),'i'),'').replace(/\s+/g,' ').trim()||'Original';
  var FL=fl.toUpperCase();
  // decoupe en 2 lignes si trop long
  var lines=[FL];
  if(FL.length>12 && FL.indexOf(' ')>-1){
    var ws=FL.split(' '), a='', b='';
    for(var i=0;i<ws.length;i++){ if(a.length<=FL.length/2-1) a+=(a?' ':'')+ws[i]; else b+=(b?' ':'')+ws[i]; }
    if(!b){ b=a.split(' ').pop(); a=a.split(' ').slice(0,-1).join(' '); }
    lines=[a,b];
  }
  var mx=0; for(var j=0;j<lines.length;j++) if(lines[j].length>mx) mx=lines[j].length;
  var fs=mx<=7?15:(mx<=10?13:(mx<=13?11.5:10.5));
  function tsp(t,y){
    var est=t.length*fs*0.72;
    var fit=est>112?' textLength="112" lengthAdjust="spacingAndGlyphs"':'';
    return '<text x="120" y="'+y+'" text-anchor="middle" font-size="'+fs+'" font-weight="800" letter-spacing="1.2" fill="#ffffff" paint-order="stroke" stroke="'+shade(c,-0.55)+'" stroke-width="2.6" stroke-linejoin="round"'+fit+'>'+t+'</text>';
  }
  var flavorTxt= lines.length===1 ? tsp(lines[0],252) : tsp(lines[0],245)+tsp(lines[1],261);
  // silhouette de la canette (33cl : large, epaule haute, base retrecie)
  var body='M64,66 L176,66 L188,90 L188,284 Q188,298 176,304 L171,309 Q164,313 152,313 L88,313 Q76,313 69,309 L64,304 Q52,298 52,284 L52,90 Z';
  return '<svg viewBox="0 0 240 360" xmlns="http://www.w3.org/2000/svg" font-family="system-ui,sans-serif">'
  +'<defs>'
  // corps : degrade horizontal 5 stops dans la couleur du parfum
  +'<linearGradient id="mdb'+id+'" x1="0" y1="0" x2="1" y2="0">'
  +'<stop offset="0" stop-color="'+shade(c,0.42)+'"/>'
  +'<stop offset="0.28" stop-color="'+shade(c,0.12)+'"/>'
  +'<stop offset="0.55" stop-color="'+c+'"/>'
  +'<stop offset="0.85" stop-color="'+shade(c,-0.28)+'"/>'
  +'<stop offset="1" stop-color="'+shade(c,-0.45)+'"/>'
  +'</linearGradient>'
  // couvercle aluminium
  +'<linearGradient id="mdl'+id+'" x1="0" y1="0" x2="1" y2="0">'
  +'<stop offset="0" stop-color="#f2f4f5"/>'
  +'<stop offset="0.5" stop-color="#c2c7cb"/>'
  +'<stop offset="1" stop-color="#878d92"/>'
  +'</linearGradient>'
  +'<clipPath id="mdc'+id+'"><path d="'+body+'"/></clipPath>'
  +'</defs>'
  // ombre au sol
  +'<ellipse cx="120" cy="331" rx="76" ry="10" fill="#000" opacity="0.15"/>'
  // corps de la canette
  +'<path d="'+body+'" fill="url(#mdb'+id+')" stroke="'+shade(c,-0.55)+'" stroke-width="2" stroke-linejoin="round"/>'
  +'<g clip-path="url(#mdc'+id+')">'
  // eclats anguleux discrets (teintes du parfum)
  +'<path d="M80,100 L110,85 L94,113 Z" fill="'+lt+'" opacity="0.45"/>'
  +'<path d="M150,92 L174,103 L157,121 Z" fill="'+lt+'" opacity="0.32"/>'
  +'<path d="M120,120 L136,112 L128,128 Z" fill="'+lt+'" opacity="0.35"/>'
  +'<path d="M84,272 L112,259 L97,287 Z" fill="'+shade(c,-0.35)+'" opacity="0.45"/>'
  +'<path d="M146,266 L174,278 L153,295 Z" fill="'+shade(c,-0.35)+'" opacity="0.4"/>'
  // bande diagonale sombre + logo
  +'<g transform="rotate(-12 120 180)">'
  +'<rect x="4" y="138" width="232" height="82" fill="#0f260c" stroke="'+lt+'" stroke-width="2.5"/>'
  +'<text x="120" y="172" text-anchor="middle" font-size="30" font-weight="900" font-style="italic" letter-spacing="2.5" fill="#ffffff">MTN</text>'
  +'<text x="120" y="209" text-anchor="middle" font-size="34" font-weight="900" font-style="italic" letter-spacing="3" fill="#e03131" paint-order="stroke" stroke="#ffffff" stroke-width="2.2" stroke-linejoin="round">DEW</text>'
  // PARFUM en capitales blanches sous la bande
  +flavorTxt
  +'</g>'
  // base : assombrissement + lisere aluminium
  +'<rect x="52" y="294" width="136" height="20" fill="'+shade(c,-0.5)+'" opacity="0.35"/>'
  +'<path d="M56,297 Q120,322 184,297" stroke="#d7dadd" stroke-width="4" fill="none" opacity="0.8"/>'
  // bord droit assombri
  +'<rect x="176" y="66" width="12" height="248" fill="'+shade(c,-0.55)+'" opacity="0.3"/>'
  // reflet vertical clair a gauche
  +'<rect x="60" y="78" width="14" height="222" rx="7" fill="#fff" opacity="0.3"/>'
  +'<rect x="64" y="84" width="5" height="210" rx="2.5" fill="#fff" opacity="0.5"/>'
  +'</g>'
  // couvercle aluminium
  +'<path d="M64,66 L52,90 L188,90 L176,66 Z" fill="url(#mdl'+id+')" opacity="0.28"/>'
  +'<ellipse cx="120" cy="66" rx="57" ry="11.5" fill="url(#mdl'+id+')" stroke="#767c81" stroke-width="1.6"/>'
  +'<ellipse cx="120" cy="66" rx="44" ry="8" fill="#b7bcc1" stroke="#8f959a" stroke-width="1.2"/>'
  +'<rect x="103" y="62" width="20" height="5.5" rx="2.7" fill="#cdd2d6" stroke="#8f959a" stroke-width="1"/>'
  +'<circle cx="131" cy="65" r="4.6" fill="#c4c9cd" stroke="#8f959a" stroke-width="1.2"/>'
  +'<path d="M66,63 Q120,52 174,63" stroke="#f4f6f7" stroke-width="1.6" fill="none" opacity="0.8"/>'
  +'</svg>';
};


/* ── art_pepsi.js ── */
// Gabarit parametrique Pepsi — canette 33cl de la couleur du parfum, le disque
// bicolore (rouge en haut, bleu en bas, vague blanche au milieu) au centre, le
// nom de la marque en blanc dessous, le parfum en teinte claire tout en bas.
// Dessin stylise : on cherche la silhouette et les couleurs qu'on reconnait en
// rayon, pas la reproduction d'un logo.
ART["pepsi"]=function(d){
  var c=d.color||'#1a56db', id=d.id||0;
  var lt=shade(c,0.62), dk=shade(c,-0.45);
  function esc(s){return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');}
  var fl=String(d.name||'').replace(new RegExp('^\\s*'+String(d.brand||'Pepsi'),'i'),'')
        .replace(/\([^)]*\)?/g,'').replace(/\s+/g,' ').trim();
  var FL=(fl||'Original').toUpperCase();
  var fs=FL.length<=7?14:(FL.length<=11?12:(FL.length<=15?10.5:9));
  var fit=FL.length*fs*0.62>92?' textLength="92" lengthAdjust="spacingAndGlyphs"':'';
  /* Le disque : deux demi-disques separes par une vague. Les couleurs sont
     celles du produit, pas celles du parfum — c'est ce qui le rend
     reconnaissable ; le parfum, lui, colore la canette. */
  var CX=120, CY=163, R=47;
  /* La vague blanche doit rester lisible a 44 px : on l'epaissit (7 px) et on
     la fait onduler nettement, sinon le disque se lit comme deux aplats colles. */
  var haut='M'+(CX-R)+','+(CY-4)+' A'+R+','+R+' 0 0 1 '+(CX+R)+','+(CY-4)+' C'+(CX+20)+','+(CY-15)+' '+(CX-18)+','+(CY+3)+' '+(CX-R)+','+(CY-4)+' Z';
  var bas ='M'+(CX-R)+','+(CY+6)+' C'+(CX-18)+','+(CY+13)+' '+(CX+20)+','+(CY-5)+' '+(CX+R)+','+(CY+6)+' A'+R+','+R+' 0 0 1 '+(CX-R)+','+(CY+6)+' Z';
  return '<svg viewBox="0 0 240 360" xmlns="http://www.w3.org/2000/svg" font-family="system-ui,sans-serif">'
  +'<defs>'
  +'<linearGradient id="pb'+id+'" x1="0" y1="0" x2="1" y2="0">'
  +'<stop offset="0" stop-color="'+shade(c,0.30)+'"/><stop offset="0.17" stop-color="'+shade(c,0.10)+'"/>'
  +'<stop offset="0.55" stop-color="'+c+'"/><stop offset="0.88" stop-color="'+shade(c,-0.34)+'"/>'
  +'<stop offset="1" stop-color="'+shade(c,-0.10)+'"/></linearGradient>'
  +'<linearGradient id="pl'+id+'" x1="0" y1="0" x2="1" y2="0">'
  +'<stop offset="0" stop-color="#eceef1"/><stop offset="0.5" stop-color="#aab0b8"/><stop offset="1" stop-color="#71767e"/></linearGradient>'
  +'<clipPath id="pc'+id+'"><path d="M77,58 C73,64 72,70 72,78 L72,288 C72,300 75,308 81,314 L83,317 C85,320 89,321 95,321 L145,321 C151,321 155,320 157,317 L159,314 C165,308 168,300 168,288 L168,78 C168,70 167,64 163,58 Z"/></clipPath>'
  +'</defs>'
  +'<ellipse cx="120" cy="336" rx="58" ry="8" fill="#000" opacity="0.16"/>'
  +'<path d="M77,58 C73,64 72,70 72,78 L72,288 C72,300 75,308 81,314 L83,317 C85,320 89,321 95,321 L145,321 C151,321 155,320 157,317 L159,314 C165,308 168,300 168,288 L168,78 C168,70 167,64 163,58 Z"'
  +' fill="url(#pb'+id+')" stroke="'+dk+'" stroke-width="1.6"/>'
  +'<g clip-path="url(#pc'+id+')">'
  +'<rect x="72" y="86" width="96" height="4" fill="#fff" opacity="0.10"/>'
  +'<circle cx="'+CX+'" cy="'+CY+'" r="'+(R+5)+'" fill="#fff"/>'
  +'<path d="'+haut+'" fill="#e32934"/>'
  +'<path d="'+bas+'" fill="#0a4fa0"/>'
  +'<text x="120" y="238" text-anchor="middle" font-size="34" font-weight="800" letter-spacing="-1.5" fill="#fff">'+esc((d.brand||'pepsi').toLowerCase())+'</text>'
  +'<text x="120" y="266" text-anchor="middle" font-size="'+fs+'" font-weight="800" letter-spacing="0.8" fill="'+lt+'"'+fit+'>'+esc(FL)+'</text>'
  +'<rect x="78" y="60" width="13" height="258" rx="6" fill="#fff" opacity="0.16"/>'
  +'</g>'
  +'<path d="M77,58 C90,52 150,52 163,58 L163,66 C150,60 90,60 77,66 Z" fill="url(#pl'+id+')"/>'
  +'<ellipse cx="120" cy="58" rx="43" ry="7" fill="url(#pl'+id+')" stroke="#8d949c" stroke-width="1"/>'
  +'<ellipse cx="120" cy="58" rx="30" ry="4.2" fill="#c9ced4"/>'
  +'<path d="M75,300 C88,308 152,308 165,300 L165,306 C152,314 88,314 75,306 Z" fill="#000" opacity="0.18"/>'
  +'</svg>';
};


/* ── art_prime.js ── */
// Gabarit parametrique Prime.
// Bouteille sport : bouchon sport gris (bec + capuchon strie), corps transparent
// rempli du liquide couleur parfum (degrade 4 stops), large etiquette BLANCHE :
// goutte couleur parfum, "PRIME" noir enorme, "HYDRATION" fin dessous,
// PARFUM en capitales couleur parfum. d.cat==="Energy" -> canette slim, meme identite.
ART["prime"]=function(d){
  var c=d.color||'#3498db', id=d.id;
  var fl=String(d.name||'').replace(new RegExp('^\\s*'+String(d.brand||'Prime'),'i'),'')
        .replace(/\s+/g,' ').trim();
  var isE=(d.cat==='Energy');
  if(isE) fl=fl.replace(/^energy\s*/i,'');
  fl=(fl||'Original').toUpperCase();
  var cl=clEcrit(d,'cl');

  function wrap(t,maxC){
    var w=t.split(' '),L=[],cur='';
    for(var i=0;i<w.length;i++){
      if(((cur?cur+' ':'')+w[i]).length<=maxC||!cur) cur=(cur?cur+' ':'')+w[i];
      else{L.push(cur);cur=w[i];}
    }
    if(cur)L.push(cur);
    if(L.length>2){L[1]=L.slice(1).join(' ');L=L.slice(0,2);}
    return L;
  }
  // bloc parfum : capitales couleur parfum (assombrie pour rester lisible sur blanc)
  var flCol=shade(c,-0.12);
  function flavorBlock(cx,yc,maxW,maxC){
    var L=wrap(fl,maxC||13),n=L.length;
    var maxLen=0;for(var i=0;i<n;i++)maxLen=Math.max(maxLen,L[i].length);
    var fs=Math.min(n===1?15:11.2, maxW/(0.62*maxLen));
    fs=Math.max(fs,6.8);
    var gap=fs+2.4, y0=yc-((n-1)*gap)/2, out='';
    for(var j=0;j<n;j++){
      var est=fs*0.68*L[j].length;
      var fit=est>maxW?' textLength="'+maxW+'" lengthAdjust="spacingAndGlyphs"':'';
      out+='<text x="'+cx+'" y="'+(y0+j*gap)+'" text-anchor="middle" font-family="system-ui,sans-serif"'
        +' font-size="'+fs.toFixed(1)+'" font-weight="800" letter-spacing="0.4" fill="'+flCol+'"'+fit+'>'+L[j]+'</text>';
    }
    return out;
  }
  // goutte logo couleur parfum
  function drop(cx,cy,s){
    return '<path d="M'+cx+' '+(cy-s)+' C'+(cx+s*0.9)+' '+(cy+s*0.1)+' '+(cx+s*0.72)+' '+(cy+s)
      +' '+cx+' '+(cy+s)+' C'+(cx-s*0.72)+' '+(cy+s)+' '+(cx-s*0.9)+' '+(cy+s*0.1)+' '+cx+' '+(cy-s)+'Z"'
      +' fill="'+c+'"/><ellipse cx="'+(cx-s*0.22)+'" cy="'+(cy+s*0.3)+'" rx="'+(s*0.16)+'" ry="'+(s*0.3)+'" fill="#ffffff" opacity="0.7"/>';
  }

  // degrades communs
  var defs='<linearGradient id="pLq'+id+'" x1="0" y1="0" x2="1" y2="0">'
    +'<stop offset="0" stop-color="'+shade(c,0.42)+'"/>'
    +'<stop offset="0.28" stop-color="'+shade(c,0.14)+'"/>'
    +'<stop offset="0.62" stop-color="'+c+'"/>'
    +'<stop offset="1" stop-color="'+shade(c,-0.38)+'"/></linearGradient>'
    +'<linearGradient id="pCap'+id+'" x1="0" y1="0" x2="1" y2="0">'
    +'<stop offset="0" stop-color="#d9dde1"/><stop offset="0.35" stop-color="#aeb5bb"/>'
    +'<stop offset="0.7" stop-color="#868d93"/><stop offset="1" stop-color="#5d646a"/></linearGradient>'
    +'<linearGradient id="pLbl'+id+'" x1="0" y1="0" x2="1" y2="0">'
    +'<stop offset="0" stop-color="#e9eaeb"/><stop offset="0.22" stop-color="#ffffff"/>'
    +'<stop offset="0.72" stop-color="#f7f7f7"/><stop offset="1" stop-color="#d8d9da"/></linearGradient>';

  /* ============ CANETTE SLIM (Energy) ============ */
  if(isE){
    var can='<svg viewBox="0 0 240 360" xmlns="http://www.w3.org/2000/svg">'
      +'<defs>'+defs+'</defs>'
      +'<ellipse cx="120" cy="342" rx="56" ry="9" fill="#000000" opacity="0.16"/>'
      +'<path d="M86 60 Q86 50 98 48 L142 48 Q154 50 154 60 L154 316 Q154 334 138 336 L102 336 Q86 334 86 316 Z" fill="url(#pLq'+id+')"/>'
      +'<ellipse cx="120" cy="49" rx="30" ry="7" fill="#c6cbd0"/>'
      +'<ellipse cx="120" cy="48" rx="26" ry="5.4" fill="#9aa1a7"/>'
      +'<ellipse cx="120" cy="47.4" rx="22" ry="4.2" fill="#b8bec4"/>'
      +'<rect x="113" y="43.6" width="14" height="4.6" rx="2.3" fill="#7d848a"/>'
      +'<rect x="92" y="120" width="56" height="130" fill="#dfe0e1"/>'
      +'<rect x="90" y="120" width="58" height="130" fill="url(#pLbl'+id+')"/>'
      +'<rect x="90" y="120" width="60" height="130" fill="none" stroke="'+shade(c,-0.4)+'" stroke-opacity="0.25" stroke-width="1"/>'
      +drop(120,141,10)
      +'<text x="120" y="187" text-anchor="middle" font-family="system-ui,sans-serif" font-size="27" font-weight="900" fill="#111111" textLength="54" lengthAdjust="spacingAndGlyphs">PRIME</text>'
      +'<text x="120" y="199" text-anchor="middle" font-family="system-ui,sans-serif" font-size="7.4" font-weight="700" letter-spacing="2.4" fill="#333333" textLength="52" lengthAdjust="spacingAndGlyphs">ENERGY</text>'
      +flavorBlock(120,226,54,8)
      +'<text x="120" y="326" text-anchor="middle" font-family="system-ui,sans-serif" font-size="9" font-weight="700" fill="#ffffff" opacity="0.85">'+cl+'</text>'
      +'<rect x="92" y="58" width="10" height="270" rx="5" fill="#ffffff" opacity="0.32"/>'
      +'<path d="M146 52 L152 56 L152 320 Q152 331 141 334 L136 334 Q148 330 148 318 Z" fill="#000000" opacity="0.14"/>'
      +'</svg>';
    return can;
  }

  /* ============ BOUTEILLE SPORT (defaut) ============ */
  var s='<svg viewBox="0 0 240 360" xmlns="http://www.w3.org/2000/svg">'
    +'<defs>'+defs+'</defs>'
    // ombre au sol
    +'<ellipse cx="120" cy="342" rx="64" ry="9" fill="#000000" opacity="0.16"/>'
    // bec sport
    +'<rect x="108" y="14" width="24" height="15" rx="6" fill="url(#pCap'+id+')"/>'
    +'<rect x="110" y="12" width="20" height="6" rx="3" fill="#e4e7ea"/>'
    // capuchon
    +'<rect x="96" y="27" width="48" height="24" rx="7" fill="url(#pCap'+id+')"/>'
    // base striee du bouchon
    +'<rect x="90" y="49" width="60" height="20" rx="5" fill="url(#pCap'+id+')"/>'
    +'<g stroke="#5a6167" stroke-width="1.4" opacity="0.5">'
    +'<line x1="98" y1="51" x2="98" y2="67"/><line x1="106" y1="51" x2="106" y2="67"/>'
    +'<line x1="114" y1="51" x2="114" y2="67"/><line x1="122" y1="51" x2="122" y2="67"/>'
    +'<line x1="130" y1="51" x2="130" y2="67"/><line x1="138" y1="51" x2="138" y2="67"/></g>'
    // epaule
    +'<path d="M92 69 L148 69 L162 86 Q166 90 166 98 L74 98 Q74 90 78 86 Z" fill="url(#pLq'+id+')"/>'
    +'<path d="M92 69 L148 69 L162 86 Q166 90 166 98 L74 98 Q74 90 78 86 Z" fill="#ffffff" opacity="0.16"/>'
    // corps rempli de liquide
    +'<path d="M74 96 L166 96 L166 314 Q166 332 148 332 L92 332 Q74 332 74 314 Z" fill="url(#pLq'+id+')"/>'
    // surface du liquide (petit espace d air)
    +'<rect x="74" y="96" width="92" height="12" fill="'+shade(c,0.62)+'" opacity="0.9"/>'
    +'<ellipse cx="120" cy="108" rx="46" ry="4" fill="'+shade(c,0.35)+'"/>'
    // contour plastique
    +'<path d="M74 96 L166 96 L166 314 Q166 332 148 332 L92 332 Q74 332 74 314 Z" fill="none" stroke="'+shade(c,-0.5)+'" stroke-opacity="0.5" stroke-width="1.4"/>'
    // etiquette blanche large
    +'<rect x="71" y="138" width="98" height="126" rx="5" fill="url(#pLbl'+id+')"/>'
    +'<rect x="71" y="138" width="98" height="126" rx="5" fill="none" stroke="#c9cacb" stroke-width="0.8"/>'
    // goutte logo couleur parfum
    +drop(120,155,11)
    // wordmark PRIME
    +'<text x="120" y="204" text-anchor="middle" font-family="system-ui,sans-serif" font-size="34" font-weight="900" fill="#111111" textLength="88" lengthAdjust="spacingAndGlyphs">PRIME</text>'
    +'<text x="120" y="217" text-anchor="middle" font-family="system-ui,sans-serif" font-size="7.6" font-weight="700" letter-spacing="2.6" fill="#333333" textLength="84" lengthAdjust="spacingAndGlyphs">HYDRATION</text>'
    // parfum couleur parfum
    +flavorBlock(120,242,88)
    // stries de prise en main sous l etiquette
    +'<rect x="76" y="286" width="88" height="3" rx="1.5" fill="#000000" opacity="0.10"/>'
    +'<rect x="76" y="294" width="88" height="3" rx="1.5" fill="#000000" opacity="0.10"/>'
    +'<rect x="76" y="302" width="88" height="3" rx="1.5" fill="#000000" opacity="0.10"/>'
    // contenance
    +'<text x="120" y="322" text-anchor="middle" font-family="system-ui,sans-serif" font-size="9.5" font-weight="700" fill="#ffffff" opacity="0.88">'+cl+'</text>'
    // reflet vertical clair a gauche
    +'<rect x="80" y="104" width="11" height="220" rx="5.5" fill="#ffffff" opacity="0.34"/>'
    +'<rect x="99" y="30" width="7" height="36" rx="3.5" fill="#ffffff" opacity="0.4"/>'
    // bord droit assombri
    +'<path d="M160 100 L166 104 L166 314 Q166 330 150 332 L144 332 Q160 328 160 312 Z" fill="#000000" opacity="0.15"/>'
    +'</svg>';
  return s;
};


/* ── art_ramune.js ── */
// Gabarit parametrique Ramune — bouteille Codd japonaise en verre clair.
// Chaque parfum : liquide teinte d.color, etiquette d.color bordee de rouge,
// nom du parfum ecrit sous le bandeau RAMUNE.
ART["ramune"]=function(d){
  var c=d.color||'#5dade2', id=d.id;
  /* Le bandeau dit RAMUNE seulement si c'en est une (marque Ramune, ou le mot
     dans le nom). Sinon, la vraie marque : mesuré le 18/12, « Sangaria Melon
     Soda » portait RAMUNE sur son étiquette — un dessin qui contredit la fiche. */
  var bandeau=(/ramune/i.test(String(d.name||''))||/^ramune$/i.test(String(d.brand||'')))?'RAMUNE':String(d.brand||'').toUpperCase().replace(/&/g,'&amp;').replace(/</g,'&lt;').slice(0,9);
  // Parfum = nom sans prefixe de marque
  var fl=String(d.name||'').replace(/ramune/ig,'').replace(new RegExp(String(d.brand||''),'ig'),'').replace(/\s+/g,' ').trim()||'Original';
  var n=fl.length;
  var ffs=n<=6?11.5:(n<=9?10.5:(n<=12?9.5:8.5));
  var est=ffs*0.62*n;
  var tfit=est>56?' textLength="56" lengthAdjust="spacingAndGlyphs"':'';
  var dk=shade(c,-0.45);
  return '<svg viewBox="0 0 240 360" xmlns="http://www.w3.org/2000/svg" font-family="system-ui,sans-serif">'
  +'<defs>'
  // liquide : teinte claire du parfum, 3 stops
  +'<linearGradient id="rq'+id+'" x1="0" y1="0" x2="0" y2="1">'
  +'<stop offset="0" stop-color="'+shade(c,0.55)+'"/>'
  +'<stop offset="0.5" stop-color="'+shade(c,0.35)+'"/>'
  +'<stop offset="1" stop-color="'+shade(c,0.05)+'"/>'
  +'</linearGradient>'
  // etiquette : couleur du parfum, 3 stops horizontaux
  +'<linearGradient id="rb'+id+'" x1="0" y1="0" x2="1" y2="0">'
  +'<stop offset="0" stop-color="'+shade(c,0.3)+'"/>'
  +'<stop offset="0.45" stop-color="'+c+'"/>'
  +'<stop offset="1" stop-color="'+shade(c,-0.28)+'"/>'
  +'</linearGradient>'
  // verre clair
  +'<linearGradient id="rg'+id+'" x1="0" y1="0" x2="1" y2="0">'
  +'<stop offset="0" stop-color="#ffffff"/>'
  +'<stop offset="0.55" stop-color="#e3edf4"/>'
  +'<stop offset="1" stop-color="#bfd2de"/>'
  +'</linearGradient>'
  // bouchon plastique bleu
  +'<linearGradient id="rc'+id+'" x1="0" y1="0" x2="1" y2="0">'
  +'<stop offset="0" stop-color="#6ea8ea"/>'
  +'<stop offset="0.5" stop-color="#3a72c4"/>'
  +'<stop offset="1" stop-color="#274f92"/>'
  +'</linearGradient>'
  +'</defs>'
  // ombre au sol
  +'<ellipse cx="120" cy="332" rx="52" ry="8" fill="#000" opacity="0.13"/>'
  // corps de la bouteille (verre)
  +'<path d="M104,52 L104,60 C97,66 91,76 91,90 C91,104 97,114 103,122 C107,127 107,129 104,132 q6,4.5 0,9 q6,4.5 0,9 C96,156 85,160 85,172 L85,306 Q85,320 99,320 L141,320 Q155,320 155,306 L155,172 C155,160 144,156 136,150 q-6,-4.5 0,-9 q-6,-4.5 0,-9 C133,129 133,127 137,122 C143,114 149,104 149,90 C149,76 143,66 136,60 L136,52 Z"'
  +' fill="url(#rg'+id+')" stroke="#8fa9ba" stroke-width="2.5" stroke-linejoin="round"/>'
  // liquide : remplit le corps
  +'<path d="M108,136 q4,3.5 0,7 q4,3.5 0,7 C100,156 89,162 89,172 L89,304 Q89,316 101,316 L139,316 Q151,316 151,304 L151,172 C151,162 140,156 132,150 q-4,-3.5 0,-7 q-4,-3.5 0,-7 Z" fill="url(#rq'+id+')" opacity="0.55"/>'
  // flaque de liquide au fond de la chambre
  +'<ellipse cx="120" cy="114" rx="9" ry="3.2" fill="url(#rq'+id+')" opacity="0.35"/>'
  // bille de verre dans la chambre
  +'<circle cx="120" cy="90" r="12.5" fill="'+shade(c,0.78)+'" opacity="0.95" stroke="#7e98aa" stroke-width="1.6"/>'
  +'<path d="M112,96.5 A10.5,10.5 0 0 0 128,96.5 A14,10 0 0 1 112,96.5" fill="'+shade(c,0.35)+'" opacity="0.55"/>'
  +'<circle cx="115.5" cy="85.5" r="3.8" fill="#fff" opacity="0.95"/>'
  +'<circle cx="125" cy="93" r="1.6" fill="#fff" opacity="0.7"/>'
  // bulles blanches dans le liquide
  +'<circle cx="104" cy="190" r="2.6" fill="#fff" opacity="0.85"/>'
  +'<circle cx="132" cy="206" r="2" fill="#fff" opacity="0.8"/>'
  +'<circle cx="116" cy="222" r="3" fill="#fff" opacity="0.85"/>'
  +'<circle cx="140" cy="182" r="2.2" fill="#fff" opacity="0.8"/>'
  +'<circle cx="122" cy="172" r="1.7" fill="#fff" opacity="0.75"/>'
  +'<circle cx="99" cy="214" r="1.8" fill="#fff" opacity="0.75"/>'
  +'<circle cx="128" cy="309" r="2" fill="#fff" opacity="0.7"/>'
  +'<circle cx="118" cy="107" r="1.6" fill="#fff" opacity="0.8"/>'
  // etiquette basse : bandeau couleur parfum borde de rouge
  +'<rect x="85" y="234" width="70" height="50" rx="3" fill="#c0392b"/>'
  +'<rect x="88" y="238.5" width="64" height="41" rx="2" fill="url(#rb'+id+')"/>'
  +'<rect x="88" y="238.5" width="64" height="4" fill="#fff" opacity="0.25"/>'
  +'<text x="120" y="263.5" text-anchor="middle" font-size="13" font-weight="800" fill="#fff" textLength="'+(bandeau.length>6?56:46)+'" lengthAdjust="spacingAndGlyphs" stroke="'+shade(c,-0.4)+'" stroke-width="2.4" paint-order="stroke" stroke-linejoin="round">'+bandeau+'</text>'
  // parfum en dessous, en petit, sur pastille blanche
  +'<rect x="87" y="289" width="66" height="16" rx="8" fill="#fff" opacity="0.93"/>'
  +'<text x="120" y="300.5" text-anchor="middle" font-size="'+ffs+'" font-weight="700" fill="'+dk+'"'+tfit+'>'+String(fl).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;')+'</text>'
  // reflet vertical clair a gauche
  +'<rect x="91.5" y="168" width="7" height="140" rx="3.5" fill="#fff" opacity="0.5"/>'
  +'<path d="M100,72 Q95,86 99,102" stroke="#fff" stroke-width="4" fill="none" opacity="0.55" stroke-linecap="round"/>'
  // bord droit assombri
  +'<rect x="146" y="168" width="6" height="140" rx="3" fill="'+shade(c,-0.35)+'" opacity="0.2"/>'
  +'<path d="M141,74 Q146,88 141,104" stroke="#5a7484" stroke-width="3" fill="none" opacity="0.25" stroke-linecap="round"/>'
  // bouchon plastique bleu avec stries
  +'<rect x="103" y="26" width="34" height="26" rx="4" fill="url(#rc'+id+')"/>'
  +'<rect x="101" y="47" width="38" height="7" rx="3.5" fill="#2c5aa3"/>'
  +'<path d="M110,29 L110,46 M117,28 L117,46 M124,28 L124,46 M131,29 L131,46" stroke="#1d3f76" stroke-width="1.6" opacity="0.55"/>'
  +'<rect x="106" y="29" width="4" height="15" rx="2" fill="#fff" opacity="0.35"/>'
  +'</svg>';
};


/* ── art_red-bull.js ── */
// Gabarit parametrique Red Bull — canette SLIM haute a la couleur de l'edition
// (les Editions sont des canettes entierement colorees), le damier bleu nuit /
// rouge en biais devant le disque dore : la marque qu'on reconnait a 3 metres.
// Le nom de l'edition est ecrit sous le damier.
ART["red bull"]=function(d){
  var c=d.color||'#1a56db', id=d.id||0;
  var clair=shade(c,0.45), fonce=shade(c,-0.45);
  function esc(s){return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');}
  var fl=String(d.name||'').replace(new RegExp('^\\s*'+String(d.brand||'Red Bull'),'i'),'')
        .replace(/\bEdition\b/ig,' ').replace(/\([^)]*\)?/g,'').replace(/\s+/g,' ').trim();
  var FL=(fl||'Original').toUpperCase();
  // deux lignes si le parfum est long : la canette slim est etroite
  var lignes=[FL];
  if(FL.length>11 && FL.indexOf(' ')>-1){
    var ws=FL.split(' '), a='', b='';
    for(var i=0;i<ws.length;i++){ if(a.length<FL.length/2) a+=(a?' ':'')+ws[i]; else b+=(b?' ':'')+ws[i]; }
    if(!b){ b=a.split(' ').pop(); a=a.split(' ').slice(0,-1).join(' '); }
    lignes=[a,b];
  }
  var mx=0; for(var j=0;j<lignes.length;j++) if(lignes[j].length>mx) mx=lignes[j].length;
  var fs=mx<=6?12:(mx<=9?10.5:(mx<=13?9:8));
  function tsp(t,y){
    var fit=t.length*fs*0.78>58?' textLength="58" lengthAdjust="spacingAndGlyphs"':'';
    return '<text x="120" y="'+y+'" text-anchor="middle" font-size="'+fs+'" font-weight="800" letter-spacing="0.4" fill="#ffffff"'+fit+'>'+esc(t)+'</text>';
  }
  var parfum = lignes.length===1 ? tsp(lignes[0],252) : tsp(lignes[0],246)+tsp(lignes[1],246+fs+2);
  var corps='M92,52 C88,58 87,64 87,72 L87,292 C87,304 90,311 95,316 L97,318 C99,320 102,321 107,321 L133,321 C138,321 141,320 143,318 L145,316 C150,311 153,304 153,292 L153,72 C153,64 152,58 148,52 Z';
  return '<svg viewBox="0 0 240 360" xmlns="http://www.w3.org/2000/svg" font-family="system-ui,sans-serif">'
  +'<defs>'
  +'<linearGradient id="rb'+id+'" x1="0" y1="0" x2="1" y2="0">'
  +'<stop offset="0" stop-color="'+shade(c,0.42)+'"/><stop offset="0.2" stop-color="'+shade(c,0.16)+'"/>'
  +'<stop offset="0.55" stop-color="'+c+'"/><stop offset="0.88" stop-color="'+shade(c,-0.35)+'"/>'
  +'<stop offset="1" stop-color="'+shade(c,0.06)+'"/></linearGradient>'
  +'<linearGradient id="rl'+id+'" x1="0" y1="0" x2="1" y2="0">'
  +'<stop offset="0" stop-color="#eceef1"/><stop offset="0.5" stop-color="#aab0b8"/><stop offset="1" stop-color="#71767e"/></linearGradient>'
  +'<radialGradient id="rs'+id+'" cx="0.4" cy="0.34" r="0.85">'
  +'<stop offset="0" stop-color="#ffe98f"/><stop offset="0.7" stop-color="#f6bd27"/><stop offset="1" stop-color="#d99105"/></radialGradient>'
  +'<clipPath id="rc'+id+'"><path d="'+corps+'"/></clipPath>'
  +'</defs>'
  +'<ellipse cx="120" cy="336" rx="44" ry="7" fill="#000" opacity="0.16"/>'
  +'<path d="'+corps+'" fill="url(#rb'+id+')" stroke="'+shade(c,-0.55)+'" stroke-width="1.4"/>'
  +'<g clip-path="url(#rc'+id+')">'
  /* bandeau clair du haut : les canettes Red Bull ont le tiers superieur plus clair */
  +'<path d="M85,52 L155,52 L155,120 C140,127 100,127 85,120 Z" fill="'+clair+'" opacity="0.55"/>'
  +'<text x="120" y="98" text-anchor="middle" font-size="15" font-weight="800" letter-spacing="0.8" fill="'+fonce+'" textLength="60" lengthAdjust="spacingAndGlyphs">RED BULL</text>'
  /* le disque dore + les deux carres en biais (le taureau stylise en damier) */
  +'<circle cx="120" cy="178" r="33" fill="url(#rs'+id+')"/>'
  +'<path d="M120,140 L152,172 L120,204 L88,172 Z" fill="#0d2f7a"/>'
  +'<path d="M120,166 L152,198 L120,230 L88,198 Z" fill="#cf1226" opacity="0.92"/>'
  +parfum
  +'<rect x="92" y="54" width="9" height="262" rx="4" fill="#fff" opacity="0.34"/>'
  +'<path d="M150,60 L150,314" stroke="#000" stroke-width="6" opacity="0.22" stroke-linecap="round"/>'
  +'</g>'
  +'<path d="M92,52 C102,47 138,47 148,52 L148,60 C138,55 102,55 92,60 Z" fill="url(#rl'+id+')"/>'
  +'<ellipse cx="120" cy="52" rx="30" ry="6" fill="url(#rl'+id+')" stroke="#8d949c" stroke-width="1"/>'
  +'<ellipse cx="120" cy="52" rx="20" ry="3.4" fill="#c9ced4"/>'
  +'<path d="M96,319 Q120,325 144,319" fill="none" stroke="#7d838c" stroke-width="2.4" stroke-linecap="round"/>'
  +'</svg>';
};


/* ── art_schweppes.js ── */
// Gabarit parametrique Schweppes — canette a la couleur du parfum, medaillon
// ovale blanc cercle d'or au centre avec « Schweppes » en italique, le parfum
// dessous, et les bulles qui montent (l'eau petillante d'origine).
ART["schweppes"]=function(d){
  var c=d.color||'#f1c40f', id=d.id||0, gid=graineId(id);
  var fonce=shade(c,-0.55);
  function esc(s){return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');}
  var fl=String(d.name||'').replace(new RegExp('^\\s*'+String(d.brand||'Schweppes'),'i'),'')
        .replace(/\bSelection\b/ig,' ').replace(/\([^)]*\)?/g,'').replace(/\s+/g,' ').trim();
  var FL=(fl||'Tonic').toUpperCase();
  var lignes=[FL];
  if(FL.length>11 && FL.indexOf(' ')>-1){
    var ws=FL.split(' '), a='', b='';
    for(var i=0;i<ws.length;i++){ if(a.length<FL.length/2) a+=(a?' ':'')+ws[i]; else b+=(b?' ':'')+ws[i]; }
    if(!b){ b=a.split(' ').pop(); a=a.split(' ').slice(0,-1).join(' '); }
    lignes=[a,b];
  }
  var mx=0; for(var j=0;j<lignes.length;j++) if(lignes[j].length>mx) mx=lignes[j].length;
  var fs=mx<=6?14:(mx<=9?12:(mx<=13?10.5:9));
  function tsp(t,y){
    var fit=t.length*fs*0.78>84?' textLength="84" lengthAdjust="spacingAndGlyphs"':'';
    return '<text x="120" y="'+y+'" text-anchor="middle" font-size="'+fs+'" font-weight="800" letter-spacing="0.7" fill="#ffffff"'+fit+'>'+esc(t)+'</text>';
  }
  var parfum = lignes.length===1 ? tsp(lignes[0],254) : tsp(lignes[0],248)+tsp(lignes[1],248+fs+2);
  // bulles deterministes par d.id
  var bulles='';
  for(var k=0;k<9;k++){
    var bx=84+((gid*17+k*29)%72), by=96+((gid*23+k*41)%196), br=1.6+((gid+k*5)%4)*0.7;
    bulles+='<circle cx="'+bx+'" cy="'+by+'" r="'+br.toFixed(1)+'" fill="#fff" opacity="0.30"/>';
  }
  var corps='M77,58 C73,64 72,70 72,78 L72,288 C72,300 75,308 81,314 L83,317 C85,320 89,321 95,321 L145,321 C151,321 155,320 157,317 L159,314 C165,308 168,300 168,288 L168,78 C168,70 167,64 163,58 Z';
  return '<svg viewBox="0 0 240 360" xmlns="http://www.w3.org/2000/svg" font-family="system-ui,sans-serif">'
  +'<defs>'
  +'<linearGradient id="sb'+id+'" x1="0" y1="0" x2="1" y2="0">'
  +'<stop offset="0" stop-color="'+shade(c,0.4)+'"/><stop offset="0.2" stop-color="'+shade(c,0.14)+'"/>'
  +'<stop offset="0.55" stop-color="'+c+'"/><stop offset="0.88" stop-color="'+shade(c,-0.38)+'"/>'
  +'<stop offset="1" stop-color="'+shade(c,0.04)+'"/></linearGradient>'
  +'<linearGradient id="sl'+id+'" x1="0" y1="0" x2="1" y2="0">'
  +'<stop offset="0" stop-color="#eceef1"/><stop offset="0.5" stop-color="#aab0b8"/><stop offset="1" stop-color="#71767e"/></linearGradient>'
  +'<clipPath id="sc'+id+'"><path d="'+corps+'"/></clipPath>'
  +'</defs>'
  +'<ellipse cx="120" cy="336" rx="58" ry="8" fill="#000" opacity="0.16"/>'
  +'<path d="'+corps+'" fill="url(#sb'+id+')" stroke="'+fonce+'" stroke-width="1.5"/>'
  +'<g clip-path="url(#sc'+id+')">'
  +bulles
  /* medaillon ovale : le sceau Schweppes */
  +'<ellipse cx="120" cy="168" rx="46" ry="40" fill="#ffffff" opacity="0.96"/>'
  +'<ellipse cx="120" cy="168" rx="46" ry="40" fill="none" stroke="#c9a227" stroke-width="3"/>'
  +'<ellipse cx="120" cy="168" rx="39" ry="33" fill="none" stroke="'+fonce+'" stroke-width="1.4" opacity="0.5"/>'
  +'<text x="120" y="167" text-anchor="middle" font-size="17" font-weight="800" font-style="italic" fill="'+fonce+'" textLength="76" lengthAdjust="spacingAndGlyphs">Schweppes</text>'
  +'<path d="M84,176 Q120,186 156,176" fill="none" stroke="#c9a227" stroke-width="2.2" stroke-linecap="round"/>'
  +'<text x="120" y="195" text-anchor="middle" font-size="8" font-weight="700" letter-spacing="1.2" fill="#c9a227" textLength="52" lengthAdjust="spacingAndGlyphs">DEPUIS 1783</text>'
  +parfum
  +'<rect x="79" y="76" width="8" height="230" rx="4" fill="#fff" opacity="0.28"/>'
  +'<path d="M162,72 L162,306" stroke="#000" stroke-width="7" opacity="0.2" stroke-linecap="round"/>'
  +'</g>'
  +'<path d="M77,58 Q120,50 163,58 L163,63 Q120,71 77,63 Z" fill="url(#sl'+id+')" stroke="#5c6167" stroke-width="1"/>'
  +'<path d="M80,57.2 Q120,50.4 160,57.2" fill="none" stroke="#f4f6f8" stroke-width="2.4" stroke-linecap="round"/>'
  +'<path d="M84,319 Q120,326 156,319" fill="none" stroke="#7d838c" stroke-width="2.6" stroke-linecap="round"/>'
  +'</svg>';
};


/* ── art_sumol.js ── */
// Gabarit parametrique Sumol — canette standard 33cl.
// Haut blanc avec "SUMOL" vert incline souligne d'une virgule orange,
// moitie basse = grande zone de la couleur du parfum (degrade) avec fruit stylise
// (cercle + quartier dans des teintes du parfum), parfum en capitales blanches.
// Variantes Zero : badge noir "ZERO" au-dessus du parfum.
ART["sumol"]=function(d){
  var c=d.color||'#e67e22', id=d.id;
  // Parfum = nom sans le prefixe de marque
  var fl=String(d.name||'').replace(new RegExp('^\\s*'+String(d.brand||'Sumol'),'i'),'')
        .replace(/\s+/g,' ').trim()||'Original';
  fl=fl.toUpperCase();
  // variante Zero -> badge distinct, on retire le mot du nom
  var zero=/^Z[ÉE]RO\b/.test(fl);
  if(zero) fl=fl.replace(/^Z[ÉE]RO\s*/,'')||'ORIGINAL';
  // decoupe en 1 ou 2 lignes si trop long
  var lines=[fl];
  if(fl.length>12 && fl.indexOf(' ')>=0){
    var w=fl.split(' '), l1='', i=0;
    while(i<w.length && (l1+' '+w[i]).trim().length<fl.length/2){ l1=(l1+' '+w[i]).trim(); i++; }
    if(!l1){ l1=w[0]; i=1; }
    lines=[l1, w.slice(i).join(' ')];
  }
  var maxLen=Math.max(lines[0].length,(lines[1]||'').length);
  var fs=maxLen<=6?17:(maxLen<=9?14.5:(maxLen<=12?12.5:11));
  function ftxt(t,y){
    var est=fs*0.68*t.length;
    var fit=est>96?' textLength="96" lengthAdjust="spacingAndGlyphs"':'';
    return '<text x="120" y="'+y+'" text-anchor="middle" font-size="'+fs+'" font-weight="800" fill="#fff"'
      +' stroke="'+shade(c,-0.42)+'" stroke-width="2.4" paint-order="stroke" stroke-linejoin="round"'+fit+'>'+t+'</text>';
  }
  var flavorTxt = lines.length===1 ? ftxt(lines[0],293)
    : ftxt(lines[0],283)+ftxt(lines[1],283+fs+4);
  // badge ZERO (pastille noire) pour les variantes sans sucre
  var zeroBadge = zero
    ? '<rect x="94" y="255" width="52" height="17" rx="8.5" fill="#1c1c1e" stroke="#fff" stroke-width="1.4"/>'
      +'<text x="120" y="267.5" text-anchor="middle" font-size="11" font-weight="800" fill="#fff" letter-spacing="1">ZÉRO</text>'
    : '';
  // sur les Zero, on remonte le fruit pour laisser la place au badge
  var fy=zero?-9:0;

  var body='M66,58 L66,64 C60,70 58,76 58,84 L58,300 C58,312 61,318 68,323 L74,328 L166,328 L172,323 C179,318 182,312 182,300 L182,84 C182,76 180,70 174,64 L174,58 Z';

  return '<svg viewBox="0 0 240 360" xmlns="http://www.w3.org/2000/svg" font-family="system-ui,sans-serif">'
  +'<defs>'
  // corps blanc (leger degrade metal)
  +'<linearGradient id="smw'+id+'" x1="0" y1="0" x2="1" y2="0">'
  +'<stop offset="0" stop-color="#ffffff"/><stop offset="0.45" stop-color="#ffffff"/>'
  +'<stop offset="0.8" stop-color="#f2f3f5"/><stop offset="1" stop-color="#dde0e4"/>'
  +'</linearGradient>'
  // zone parfum : degrade vertical 4 stops
  +'<linearGradient id="smz'+id+'" x1="0" y1="0" x2="0" y2="1">'
  +'<stop offset="0" stop-color="'+shade(c,0.22)+'"/>'
  +'<stop offset="0.35" stop-color="'+c+'"/>'
  +'<stop offset="0.75" stop-color="'+shade(c,-0.14)+'"/>'
  +'<stop offset="1" stop-color="'+shade(c,-0.3)+'"/>'
  +'</linearGradient>'
  // fruit entier : degrade radial dans les teintes du parfum
  +'<radialGradient id="smf'+id+'" cx="0.35" cy="0.3" r="0.95">'
  +'<stop offset="0" stop-color="'+shade(c,0.45)+'"/>'
  +'<stop offset="0.55" stop-color="'+shade(c,0.08)+'"/>'
  +'<stop offset="1" stop-color="'+shade(c,-0.3)+'"/>'
  +'</radialGradient>'
  // couvercle aluminium
  +'<linearGradient id="sml'+id+'" x1="0" y1="0" x2="1" y2="0">'
  +'<stop offset="0" stop-color="#eef0f3"/><stop offset="0.45" stop-color="#c6ccd3"/>'
  +'<stop offset="0.75" stop-color="#9aa2ab"/><stop offset="1" stop-color="#7e868f"/>'
  +'</linearGradient>'
  +'<clipPath id="smc'+id+'"><path d="'+body+'"/></clipPath>'
  +'</defs>'
  // ombre au sol
  +'<ellipse cx="120" cy="335" rx="68" ry="9" fill="#000" opacity="0.14"/>'
  // corps
  +'<path d="'+body+'" fill="url(#smw'+id+')" stroke="#b7bec6" stroke-width="2"/>'
  +'<g clip-path="url(#smc'+id+')">'
  // grande zone couleur du parfum, bord superieur en vague
  +'<path d="M58,208 C86,182 138,198 182,172 L182,332 L58,332 Z" fill="url(#smz'+id+')"/>'
  // filet clair le long de la vague
  +'<path d="M58,208 C86,182 138,198 182,172" fill="none" stroke="'+shade(c,0.55)+'" stroke-width="3" opacity="0.75"/>'
  // fruit entier + petite feuille (teintes du parfum)
  +'<g transform="translate(0,'+fy+')">'
  +'<circle cx="104" cy="228" r="25" fill="url(#smf'+id+')"/>'
  +'<path d="M95,215 A13,13 0 0 1 113,210" stroke="'+shade(c,0.6)+'" stroke-width="4" fill="none" stroke-linecap="round" opacity="0.85"/>'
  +'<path d="M104,204 C105,196 112,192 119,193 C117,200 112,205 105,205 Z" fill="'+shade(c,-0.45)+'"/>'
  // quartier coupe : interieur clair, ecorce couleur, segments
  +'<circle cx="147" cy="238" r="19" fill="'+shade(c,0.82)+'" stroke="'+shade(c,-0.18)+'" stroke-width="4"/>'
  +'<g stroke="'+c+'" stroke-width="1.9" stroke-linecap="round">'
  +'<path d="M147,238 L147,224 M147,238 L159,230.5 M147,238 L159.5,243 M147,238 L152,251 M147,238 L140,250.5 M147,238 L135,242.5 M147,238 L136.5,229"/>'
  +'</g>'
  +'<circle cx="147" cy="238" r="3" fill="'+c+'"/>'
  +'</g>'
  // badge ZERO eventuel + PARFUM en capitales blanches
  +zeroBadge
  +flavorTxt
  // contenance
  +'<text x="120" y="318" text-anchor="middle" font-size="9.5" font-weight="600" fill="#fff" opacity="0.85">'+clEcrit(d,'cl')+'</text>'
  // reflet vertical clair a gauche + bord droit assombri
  +'<rect x="66" y="66" width="11" height="258" rx="5.5" fill="#fff" opacity="0.5"/>'
  +'<rect x="166" y="60" width="16" height="270" fill="#000" opacity="0.13"/>'
  +'</g>'
  // logo SUMOL vert incline + virgule orange
  +'<g transform="rotate(-8 120 120)">'
  +'<text x="120" y="128" text-anchor="middle" font-size="30" font-weight="800" font-style="italic" fill="#1a9e4b" textLength="96" lengthAdjust="spacingAndGlyphs">SUMOL</text>'
  +'<circle cx="74" cy="138" r="5.5" fill="#f0821e"/>'
  +'<path d="M74,143 C102,153 142,148 166,132 C142,144 106,146 75,134 Z" fill="#f0821e"/>'
  +'</g>'
  // couvercle aluminium
  +'<path d="M66,58 L66,50 Q66,46 71,46 L169,46 Q174,46 174,50 L174,58 Z" fill="url(#sml'+id+')" stroke="#8b939c" stroke-width="1.6"/>'
  +'<ellipse cx="120" cy="46.5" rx="54" ry="8" fill="#d5dae0" stroke="#8b939c" stroke-width="1.6"/>'
  +'<ellipse cx="120" cy="46.5" rx="43" ry="5.8" fill="#b9c0c8"/>'
  +'<rect x="108" y="43" width="24" height="6" rx="3" fill="#98a0a9"/>'
  +'</svg>';
};


/* ── art_tango.js ── */
// Gabarit parametrique Tango — canette 33cl NOIRE, grande eclaboussure ronde
// energique de la couleur du parfum (5-6 pointes organiques) au centre,
// "TANGO" en enormes capitales blanches penchees par-dessus, le PARFUM en
// capitales couleur claire du parfum sous le nom. Couvercle aluminium.
ART["tango"]=function(d){
  var c=d.color||'#e67e22', id=d.id||0, gid=graineId(id);
  var lt=shade(c,0.55), dk=shade(c,-0.5);
  function esc(s){return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');}
  // Parfum = nom sans le prefixe de marque, sans parenthese
  var fl=String(d.name||'').replace(new RegExp('^\\s*'+String(d.brand||'Tango'),'i'),'')
        .replace(/\([^)]*\)?/g,'').replace(/\s+/g,' ').trim()||'Original';
  var FL=fl.toUpperCase();
  // decoupe en 2 lignes equilibrees si trop long
  var lines=[FL];
  if(FL.length>10 && FL.indexOf(' ')>-1){
    var ws=FL.split(' '), a='', b='';
    for(var i=0;i<ws.length;i++){ if(a.length<FL.length/2) a+=(a?' ':'')+ws[i]; else b+=(b?' ':'')+ws[i]; }
    if(!b){ b=a.split(' ').pop(); a=a.split(' ').slice(0,-1).join(' '); }
    lines=[a,b];
  }
  var mx=0; for(var j=0;j<lines.length;j++) if(lines[j].length>mx) mx=lines[j].length;
  var fs=mx<=6?15:(mx<=9?13:(mx<=12?11.5:10));
  function tsp(t,y){
    var est=t.length*fs*0.66;
    var fit=est>86?' textLength="86" lengthAdjust="spacingAndGlyphs"':'';
    return '<text x="120" y="'+y+'" text-anchor="middle" font-size="'+fs+'" font-weight="800" letter-spacing="0.6" fill="'+lt+'"'+fit+'>'+esc(t)+'</text>';
  }
  var flavorTxt= lines.length===1 ? tsp(lines[0],258) : tsp(lines[0],251)+tsp(lines[1],251+fs+3);
  // Eclaboussure : 6 pointes energiques, jitter deterministe par d.id,
  // arcs concaves profonds ; ecrasee en x pour tenir dans la canette
  var cx=120, cy=170, n=6, rot=((gid*37)%21-10)*Math.PI/180;
  var RO=[56,49,59,52,57,50], AJ=[0.10,-0.15,0.19,-0.08,0.13,-0.17];
  var pts=[];
  for(var k=0;k<n;k++){
    var rr=RO[k]+((gid*13+k*7)%9)-4;
    var ang=-Math.PI/2 + k*2*Math.PI/n + AJ[k] + rot;
    pts.push([cx+rr*Math.cos(ang)*0.8, cy+rr*Math.sin(ang)*1.04, ang]);
  }
  var sp='M'+pts[0][0].toFixed(1)+','+pts[0][1].toFixed(1);
  for(var k2=0;k2<n;k2++){
    var p1=pts[k2], p2=pts[(k2+1)%n];
    var am=p1[2]+Math.PI/n; // angle du creux
    var rv=27+(k2%2?3:-2);
    var qx=cx+rv*Math.cos(am)*0.9, qy=cy+rv*Math.sin(am)*1.04;
    sp+=' Q'+qx.toFixed(1)+','+qy.toFixed(1)+' '+p2[0].toFixed(1)+','+p2[1].toFixed(1);
  }
  sp+=' Z';
  return '<svg viewBox="0 0 240 360" xmlns="http://www.w3.org/2000/svg" font-family="system-ui,sans-serif">'
  +'<defs>'
  // corps noir : cylindre, reflet a gauche, bord droit sombre
  +'<linearGradient id="tb'+id+'" x1="0" y1="0" x2="1" y2="0">'
  +'<stop offset="0" stop-color="#454549"/>'
  +'<stop offset="0.18" stop-color="#232326"/>'
  +'<stop offset="0.55" stop-color="#111113"/>'
  +'<stop offset="0.88" stop-color="#050506"/>'
  +'<stop offset="1" stop-color="#2b2b2f"/>'
  +'</linearGradient>'
  // couvercle aluminium
  +'<linearGradient id="tl'+id+'" x1="0" y1="0" x2="1" y2="0">'
  +'<stop offset="0" stop-color="#eceef1"/>'
  +'<stop offset="0.5" stop-color="#aab0b8"/>'
  +'<stop offset="1" stop-color="#71767e"/>'
  +'</linearGradient>'
  // eclaboussure : radial 3+ stops de d.color
  +'<radialGradient id="ts'+id+'" cx="0.42" cy="0.36" r="0.85">'
  +'<stop offset="0" stop-color="'+shade(c,0.4)+'"/>'
  +'<stop offset="0.45" stop-color="'+shade(c,0.08)+'"/>'
  +'<stop offset="0.8" stop-color="'+c+'"/>'
  +'<stop offset="1" stop-color="'+shade(c,-0.28)+'"/>'
  +'</radialGradient>'
  +'<clipPath id="tc'+id+'"><path d="M77,58 C73,64 72,70 72,78 L72,288 C72,300 75,308 81,314 L83,317 C85,320 89,321 95,321 L145,321 C151,321 155,320 157,317 L159,314 C165,308 168,300 168,288 L168,78 C168,70 167,64 163,58 Z"/></clipPath>'
  +'</defs>'
  // ombre au sol
  +'<ellipse cx="120" cy="336" rx="58" ry="8" fill="#000" opacity="0.16"/>'
  // corps de la canette
  +'<path d="M77,58 C73,64 72,70 72,78 L72,288 C72,300 75,308 81,314 L83,317 C85,320 89,321 95,321 L145,321 C151,321 155,320 157,317 L159,314 C165,308 168,300 168,288 L168,78 C168,70 167,64 163,58 Z"'
  +' fill="url(#tb'+id+')" stroke="#000" stroke-width="1.6"/>'
  +'<g clip-path="url(#tc'+id+')">'
  // eclaboussure + gouttelettes
  +'<path d="'+sp+'" fill="url(#ts'+id+')"/>'
  +'<circle cx="82" cy="121" r="4.5" fill="'+c+'"/>'
  +'<circle cx="160" cy="212" r="5" fill="'+c+'"/>'
  +'<circle cx="88" cy="228" r="3.2" fill="'+shade(c,-0.12)+'"/>'
  +'<circle cx="157" cy="109" r="3.5" fill="'+shade(c,0.15)+'"/>'
  // brillance discrete dans l\'eclaboussure
  +'<ellipse cx="106" cy="146" rx="15" ry="8" fill="#fff" opacity="0.14" transform="rotate(-18 106 146)"/>'
  +'</g>'
  // TANGO : enormes capitales blanches penchees (ombre coloree + blanc)
  +'<g transform="rotate(-8 120 178)">'
  +'<text x="122" y="181" text-anchor="middle" font-size="35" font-weight="900" font-style="italic" letter-spacing="0.5" fill="'+dk+'" textLength="98" lengthAdjust="spacingAndGlyphs">TANGO</text>'
  +'<text x="120" y="179" text-anchor="middle" font-size="35" font-weight="900" font-style="italic" letter-spacing="0.5" fill="#ffffff" textLength="98" lengthAdjust="spacingAndGlyphs">TANGO</text>'
  +'</g>'
  // PARFUM en couleur claire du parfum
  +flavorTxt
  // 33cl
  +'<text x="120" y="306" text-anchor="middle" font-size="10" font-weight="600" letter-spacing="1.5" fill="#8b8b90">'+clEcrit(d,'cl')+'</text>'
  // reflet vertical clair a gauche
  +'<rect x="79" y="76" width="8" height="230" rx="4" fill="#fff" opacity="0.16"/>'
  +'<rect x="81" y="86" width="4" height="120" rx="2" fill="#fff" opacity="0.22"/>'
  // bord droit assombri
  +'<path d="M162,72 L162,306" stroke="#000" stroke-width="7" opacity="0.35" stroke-linecap="round"/>'
  // couvercle aluminium
  +'<path d="M77,58 Q120,50 163,58 L163,63 Q120,71 77,63 Z" fill="url(#tl'+id+')" stroke="#5c6167" stroke-width="1"/>'
  +'<path d="M80,57.2 Q120,50.4 160,57.2" fill="none" stroke="#f4f6f8" stroke-width="2.4" stroke-linecap="round"/>'
  // assise en bas
  +'<path d="M84,319 Q120,326 156,319" fill="none" stroke="#7d838c" stroke-width="2.6" stroke-linecap="round"/>'
  +'</svg>';
};


/* ── art_trio.js ── */
// Gabarit parametrique TRIO : Pocari Sweat (canette bleu roi, vague blanche),
// Inca Kola (bouteille verre, liquide dore, etiquette bleu roi) et
// Guarana Antarctica (canette verte, cercle rouge cercle de blanc).
// Chaque parfum prend d.color (degrade 3+ stops via shade) et son nom est ecrit sur le produit.
(function(){
  // ---- helpers locaux ----
  function px(h){h=String(h||'#888888').replace('#','');if(h.length===3)h=h.replace(/./g,function(x){return x+x;});
    return [parseInt(h.substr(0,2),16),parseInt(h.substr(2,2),16),parseInt(h.substr(4,2),16)];}
  function mix(a,b,t){var A=px(a),B=px(b);
    return '#'+A.map(function(v,i){return Math.round(v+(B[i]-v)*t).toString(16).padStart(2,'0');}).join('');}
  function lum(c){var p=px(c);return (p[0]*0.299+p[1]*0.587+p[2]*0.114)/255;}
  function esc(s){return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');}
  function fit(t,maxW,fs){var est=fs*0.62*String(t).length;
    if(est<=maxW)return ' font-size="'+fs+'"';
    var f2=Math.max(7,maxW/(0.62*String(t).length));
    return ' font-size="'+f2.toFixed(1)+'" textLength="'+maxW+'" lengthAdjust="spacingAndGlyphs"';}
  function flavorOf(d){
    var s=String(d.name||''),b=String(d.brand||'');
    var rx=function(w){return new RegExp(w.replace(/[.*+?^${}()|[\]\\]/g,'\\$&'),'ig');};
    s=s.replace(rx(b),' ');
    b.split(/\s+/).forEach(function(w){if(w.length>2)s=s.replace(rx(w),' ');});
    s=s.replace(/\s+/g,' ').trim();
    // nom nu (= la marque seule) -> "Classique", pour que chaque parfum ait un nom distinct
    return s||'Classique';
  }
  function pill(cx,y,w,txt,fg,bg){
    return '<rect x="'+(cx-w/2)+'" y="'+y+'" width="'+w+'" height="17" rx="8.5" fill="'+(bg||'#fff')+'" opacity="0.95" stroke="#000" stroke-opacity="0.16" stroke-width="1"/>'
      +'<text x="'+cx+'" y="'+(y+12.5)+'" text-anchor="middle" font-weight="700" fill="'+fg+'"'+fit(txt,w-12,10.5)+'>'+esc(txt)+'</text>';
  }
  // ---- canette commune ----
  var CAN='M77,57 Q74,62 74,74 L74,286 Q74,300 84,307 L90,313 Q94,316 102,316 L138,316 Q146,316 150,313 L156,307 Q166,300 166,286 L166,74 Q166,62 163,57 Z';
  function canTop(id){
    return '<linearGradient id="'+id+'sl" x1="0" y1="0" x2="1" y2="0">'
      +'<stop offset="0" stop-color="#d8dde2"/><stop offset="0.45" stop-color="#f2f5f7"/><stop offset="1" stop-color="#9aa4ad"/></linearGradient>';
  }
  function canLid(id){
    return '<rect x="76" y="44" width="88" height="13" rx="5" fill="url(#'+id+'sl)"/>'
      +'<ellipse cx="120" cy="46" rx="42" ry="5.5" fill="#e8ecef" stroke="#aab3bb" stroke-width="1.5"/>'
      +'<ellipse cx="120" cy="46.5" rx="29" ry="3.4" fill="#cfd6db"/>'
      +'<rect x="112" y="44.2" width="16" height="4" rx="2" fill="#b6bfc7"/>';
  }
  function canShine(){
    return '<rect x="80" y="60" width="10" height="248" rx="5" fill="#fff" opacity="0.3"/>'
      +'<rect x="151" y="60" width="10" height="248" rx="5" fill="#000" opacity="0.17"/>'
      +'<rect x="74" y="58" width="92" height="5" fill="#fff" opacity="0.2"/>';
  }
  var CAN_FOOT='<path d="M98,316 L142,316 L138,322 L102,322 Z" fill="#8b949c"/>';
  var GROUND='<ellipse cx="120" cy="332" rx="58" ry="9" fill="#000" opacity="0.13"/>';

  // ================= POCARI SWEAT =================
  function drawPocari(d){
    var id='pk'+d.id, c=d.color||'#5dade2';
    var fl=flavorOf(d);
    var ion=/ion\s*water/i.test(String(d.name||''));
    var body=ion? mix(c,'#7db8e8',0.6) : mix(c,'#2456a8',0.75);
    var s='<svg viewBox="0 0 240 360" xmlns="http://www.w3.org/2000/svg" font-family="system-ui,sans-serif">';
    s+='<defs>'+canTop(id)
      +'<linearGradient id="'+id+'b" x1="0" y1="0" x2="1" y2="0">'
      +(ion
        ? '<stop offset="0" stop-color="'+shade(body,0.68)+'"/><stop offset="0.4" stop-color="'+shade(body,0.42)+'"/><stop offset="0.8" stop-color="'+body+'"/><stop offset="1" stop-color="'+shade(body,-0.16)+'"/>'
        : '<stop offset="0" stop-color="'+shade(body,0.28)+'"/><stop offset="0.45" stop-color="'+body+'"/><stop offset="1" stop-color="'+shade(body,-0.32)+'"/>')
      +'</linearGradient>'
      +'<clipPath id="'+id+'cl"><path d="'+CAN+'"/></clipPath></defs>';
    s+=GROUND+CAN_FOOT;
    s+='<path d="'+CAN+'" fill="url(#'+id+'b)"/>';
    s+='<g clip-path="url(#'+id+'cl)">';
    if(ion){
      // vague fine
      s+='<path d="M70,206 C100,186 140,226 170,198" stroke="#fff" stroke-width="6" fill="none" opacity="0.95"/>'
        +'<path d="M70,222 C100,202 140,242 170,214" stroke="#fff" stroke-width="2.5" fill="none" opacity="0.7"/>';
    }else{
      // grande vague blanche diagonale
      s+='<path d="M74,262 C110,252 128,190 166,148 L166,224 C132,258 106,290 74,304 Z" fill="#fff"/>';
    }
    s+=canShine()+'</g>';
    if(ion){
      var dk=shade(body,-0.55);
      s+='<rect x="87" y="74" width="66" height="15" rx="7.5" fill="'+shade(body,-0.45)+'"/>'
        +'<text x="120" y="85" text-anchor="middle" font-size="8.5" font-weight="700" fill="#fff" textLength="54" lengthAdjust="spacingAndGlyphs">POCARI SWEAT</text>'
        +'<text x="120" y="152" text-anchor="middle" font-size="33" font-weight="800" fill="'+dk+'">ION</text>'
        +'<text x="120" y="178" text-anchor="middle" font-size="19" font-weight="800" fill="'+dk+'" textLength="76" lengthAdjust="spacingAndGlyphs">WATER</text>';
      // le parfum ("Ion Water") est deja ecrit en grand : pas de pastille redondante
    }else{
      s+='<text x="120" y="112" text-anchor="middle" font-size="26" font-weight="800" fill="#fff" textLength="82" lengthAdjust="spacingAndGlyphs">POCARI</text>'
        +'<text x="120" y="141" text-anchor="middle" font-size="26" font-weight="800" fill="#fff" textLength="82" lengthAdjust="spacingAndGlyphs">SWEAT</text>'
        +pill(120,248,66,fl,shade(body,-0.35));
    }
    return s+'</svg>';
  }

  // ================= INCA KOLA =================
  function drawInca(d){
    var id='ik'+d.id, c=d.color||'#f4d03f';
    var fl=flavorOf(d);
    var zero=/z[ée]ro/i.test(String(d.name||''))||lum(c)<0.22;
    var L=zero?'#f4d03f':c;                 // liquide dore (le Zero garde le cola dore)
    var lab=zero?c:'#1d4f8a';               // etiquette bleu roi, noire pour le Zero
    var s='<svg viewBox="0 0 240 360" xmlns="http://www.w3.org/2000/svg" font-family="system-ui,sans-serif">';
    s+='<defs>'
      +'<linearGradient id="'+id+'g" x1="0" y1="0" x2="1" y2="0">'
      +'<stop offset="0" stop-color="#f3f6f8"/><stop offset="0.55" stop-color="#dfe8ee"/><stop offset="1" stop-color="#b9c9d4"/></linearGradient>'
      +'<linearGradient id="'+id+'q" x1="0" y1="0" x2="0" y2="1">'
      +'<stop offset="0" stop-color="'+shade(L,0.38)+'"/><stop offset="0.5" stop-color="'+L+'"/><stop offset="1" stop-color="'+shade(L,-0.2)+'"/></linearGradient>'
      +'<linearGradient id="'+id+'l" x1="0" y1="0" x2="1" y2="0">'
      +'<stop offset="0" stop-color="'+shade(lab,0.22)+'"/><stop offset="0.5" stop-color="'+lab+'"/><stop offset="1" stop-color="'+shade(lab,-0.32)+'"/></linearGradient>'
      +'<linearGradient id="'+id+'c" x1="0" y1="0" x2="0" y2="1">'
      +'<stop offset="0" stop-color="#f0d060"/><stop offset="0.5" stop-color="#d4a72c"/><stop offset="1" stop-color="#9a7418"/></linearGradient>'
      +'</defs>';
    s+='<ellipse cx="120" cy="330" rx="52" ry="8" fill="#000" opacity="0.13"/>';
    // verre
    s+='<path d="M108,44 L108,82 C108,102 97,113 91,129 C87,140 85,150 85,162 L85,300 Q85,318 103,318 L137,318 Q155,318 155,300 L155,162 C155,150 153,140 149,129 C143,113 132,102 132,82 L132,44 Z"'
      +' fill="url(#'+id+'g)" stroke="#93a8b6" stroke-width="2.5" stroke-linejoin="round"/>';
    // liquide jaune dore fluo
    s+='<path d="M111.5,64 L111.5,83 C111.5,103 100,114 94.5,130 C90.8,140.6 88.8,150.4 88.8,162 L88.8,299 Q88.8,314.5 104,314.5 L136,314.5 Q151.2,314.5 151.2,299 L151.2,162 C151.2,150.4 149.2,140.6 145.5,130 C140,114 128.5,103 128.5,83 L128.5,64 Z"'
      +' fill="url(#'+id+'q)" opacity="0.96"/>';
    s+='<ellipse cx="120" cy="64.5" rx="8.5" ry="2.4" fill="'+shade(L,0.5)+'" opacity="0.9"/>';
    // bulles
    s+='<circle cx="104" cy="150" r="2" fill="#fff" opacity="0.55"/>'
      +'<circle cx="136" cy="172" r="2.4" fill="#fff" opacity="0.5"/>'
      +'<circle cx="112" cy="118" r="1.6" fill="#fff" opacity="0.6"/>'
      +'<circle cx="130" cy="292" r="2.2" fill="#fff" opacity="0.45"/>'
      +'<circle cx="100" cy="288" r="1.7" fill="#fff" opacity="0.45"/>';
    // etiquette
    s+='<rect x="85" y="196" width="70" height="62" rx="4" fill="url(#'+id+'l)" stroke="#e6c34f" stroke-width="2"/>'
      +'<text x="120" y="222" text-anchor="middle" font-size="16.5" font-weight="800" fill="#f2c94c" textLength="54" lengthAdjust="spacingAndGlyphs">INCA</text>'
      +'<text x="120" y="241" text-anchor="middle" font-size="16.5" font-weight="800" fill="#f2c94c" textLength="54" lengthAdjust="spacingAndGlyphs">KOLA</text>'
      +'<rect x="94" y="247" width="52" height="2" fill="#f2c94c" opacity="0.8"/>';
    // variante "Original" : ruban dore en coin d'etiquette + pastille doree (la distingue du Classique)
    var orig=/original/i.test(fl);
    if(orig){
      // ruban dore en coin, decoupe aux limites de l'etiquette
      s+='<clipPath id="'+id+'rb"><rect x="85" y="196" width="70" height="62" rx="4"/></clipPath>'
        +'<g clip-path="url(#'+id+'rb)"><g transform="rotate(-38 96 206)">'
        +'<rect x="70" y="200" width="52" height="12" fill="#e6b91e" stroke="#9a7418" stroke-width="1"/></g></g>';
    }
    // parfum
    s+=pill(120,266,62,fl,zero?'#26221e':shade(lab,-0.1),orig?'#f6dd7a':'#fff');
    // reflet gauche / bord droit / brillance col
    s+='<rect x="90" y="168" width="7" height="132" rx="3.5" fill="#fff" opacity="0.5"/>'
      +'<path d="M104,58 Q100,74 103,90" stroke="#fff" stroke-width="3.5" fill="none" opacity="0.6" stroke-linecap="round"/>'
      +'<rect x="146" y="168" width="5.5" height="132" rx="2.75" fill="'+shade(L,-0.55)+'" opacity="0.28"/>';
    // capsule couronne doree
    s+='<rect x="104" y="30" width="32" height="12" rx="3" fill="url(#'+id+'c)"/>'
      +'<path d="M104,40 l3.5,6 4.5,-6 4,6 4,-6 4,6 4,-6 4.5,6 3.5,-6" fill="#b8891f"/>'
      +'<rect x="107" y="32" width="5" height="7" rx="2.5" fill="#fff" opacity="0.4"/>';
    return s+'</svg>';
  }

  // ================= GUARANA ANTARCTICA =================
  function drawGuarana(d){
    var id='ga'+d.id, c=d.color||'#1e8c4a';
    var fl=flavorOf(d);
    // variante Zero : canette vert sombre presque noire (pas un noir pur)
    if(lum(c)<0.2) c=mix(c,'#0e4425',0.42);
    var s='<svg viewBox="0 0 240 360" xmlns="http://www.w3.org/2000/svg" font-family="system-ui,sans-serif">';
    s+='<defs>'+canTop(id)
      +'<linearGradient id="'+id+'b" x1="0" y1="0" x2="1" y2="0">'
      +'<stop offset="0" stop-color="'+shade(c,0.26)+'"/><stop offset="0.45" stop-color="'+c+'"/><stop offset="1" stop-color="'+shade(c,-0.4)+'"/></linearGradient>'
      +'<linearGradient id="'+id+'r" x1="0" y1="0" x2="0" y2="1">'
      +'<stop offset="0" stop-color="#e64545"/><stop offset="0.5" stop-color="#cc2424"/><stop offset="1" stop-color="#921313"/></linearGradient>'
      +'<clipPath id="'+id+'cl"><path d="'+CAN+'"/></clipPath></defs>';
    s+=GROUND+CAN_FOOT;
    s+='<path d="'+CAN+'" fill="url(#'+id+'b)"/>';
    s+='<g clip-path="url(#'+id+'cl)">'
      // fines ondulations claires en haut
      +'<path d="M70,84 C100,76 140,92 170,82" stroke="#fff" stroke-width="2.5" fill="none" opacity="0.4"/>'
      +canShine()+'</g>';
    // cercle rouge cercle de blanc
    s+='<circle cx="120" cy="158" r="41" fill="url(#'+id+'r)" stroke="#fff" stroke-width="4.5"/>'
      +'<path d="M92,140 A34,34 0 0 1 132,126" stroke="#fff" stroke-width="3" fill="none" opacity="0.4" stroke-linecap="round"/>'
      +'<text x="120" y="163" text-anchor="middle" font-size="13" font-weight="800" fill="#fff" textLength="62" lengthAdjust="spacingAndGlyphs">GUARANÁ</text>';
    s+='<text x="120" y="224" text-anchor="middle" font-size="12" font-weight="800" fill="#fff" letter-spacing="1" textLength="80" lengthAdjust="spacingAndGlyphs">ANTARCTICA</text>';
    s+=pill(120,246,68,fl,shade(c,-0.45));
    return s+'</svg>';
  }

  // ---- dispatch par marque (le previewer n'utilise que la 1re cle) ----
  function dispatch(d){
    var b=(String(d.brand||'')+' '+String(d.name||'')).toLowerCase();
    if(b.indexOf('inca')>=0)return drawInca(d);
    if(b.indexOf('guaran')>=0||b.indexOf('antarctica')>=0)return drawGuarana(d);
    return drawPocari(d);
  }
  ART["pocari sweat"]=dispatch;
  ART["inca kola"]=dispatch;
  ART["guarana antarctica"]=dispatch;
})();


/* ── art_vimto.js ── */
// Gabarit parametrique Vimto.
// Bouteille verre galbee SYMETRIQUE : capsule violet fonce, liquide pourpre #3d1257,
// etiquette violette #5c2a8a, grand V blanc, "VIMTO" rouge contoure blanc,
// PARFUM en petites capitales claires + LISERES d.color en haut/bas d'etiquette.
// d.cat==="Energy" -> canette slim violette, meme identite.
ART["vimto"]=function(d){
  var c=d.color||'#6c3483', id=d.id, V='#5c2a8a', LQ='#3d1257';
  var fl=String(d.name||'').replace(new RegExp('^\\s*'+String(d.brand||'Vimto'),'i'),'')
        .replace(/\s+/g,' ').trim()||'Original';
  fl=fl.toUpperCase();
  var cl=clEcrit(d,'cl');
  // decoupe du parfum en 1 a 3 lignes
  function wrap(t,maxC){
    var w=t.split(' '),L=[],cur='';
    for(var i=0;i<w.length;i++){
      if(((cur?cur+' ':'')+w[i]).length<=maxC||!cur) cur=(cur?cur+' ':'')+w[i];
      else{L.push(cur);cur=w[i];}
    }
    if(cur)L.push(cur);
    if(L.length>3){L[2]=L.slice(2).join(' ');L=L.slice(0,3);}
    return L;
  }
  // texte de parfum clair teinte parfum, contour violet fonce (lisible sur le V blanc)
  var flFill=shade(c,0.85), flStroke=shade(V,-0.55);
  function flavorBlock(cx,yc,maxW,maxC){
    var L=wrap(fl,maxC),n=L.length;
    var maxLen=0;for(var i=0;i<n;i++)maxLen=Math.max(maxLen,L[i].length);
    var fs=Math.min(n===1?9.5:(n===2?8.4:7.4), maxW/(0.62*maxLen));
    fs=Math.max(fs,6.4);
    var gap=fs+2.6, y0=yc-((n-1)*gap)/2, out='';
    for(var j=0;j<n;j++){
      var est=fs*0.66*L[j].length+0.6*(L[j].length-1);
      var fit=' textLength="'+Math.min(maxW,est).toFixed(1)+'" lengthAdjust="spacingAndGlyphs"';
      out+='<text x="'+cx+'" y="'+(y0+j*gap)+'" text-anchor="middle" font-size="'+fs+'"'
        +' font-weight="700" letter-spacing="0.6" fill="'+flFill+'"'
        +' stroke="'+flStroke+'" stroke-width="2" paint-order="stroke" stroke-linejoin="round"'+fit+'>'+L[j]+'</text>';
    }
    return out;
  }
  // wordmark VIMTO rouge contoure blanc
  function wordmark(y,fsz,tl){
    return '<g transform="rotate(-4 120 '+(y-6)+')">'
      +'<text x="120" y="'+y+'" text-anchor="middle" font-size="'+fsz+'" font-weight="800"'
      +' fill="#e02d2d" stroke="#ffffff" stroke-width="3.4" paint-order="stroke" stroke-linejoin="round"'
      +' textLength="'+tl+'" lengthAdjust="spacingAndGlyphs">VIMTO</text></g>';
  }
  // degrade liseré parfum (3 stops via shade)
  var lisGrad='<linearGradient id="vLs'+id+'" x1="0" y1="0" x2="1" y2="0">'
    +'<stop offset="0" stop-color="'+shade(c,0.3)+'"/>'
    +'<stop offset="0.5" stop-color="'+c+'"/>'
    +'<stop offset="1" stop-color="'+shade(c,-0.35)+'"/></linearGradient>';
  // degrade etiquette violette (cylindre)
  var lblGrad='<linearGradient id="vLb'+id+'" x1="0" y1="0" x2="1" y2="0">'
    +'<stop offset="0" stop-color="'+shade(V,-0.22)+'"/>'
    +'<stop offset="0.3" stop-color="'+shade(V,0.16)+'"/>'
    +'<stop offset="0.62" stop-color="'+V+'"/>'
    +'<stop offset="1" stop-color="'+shade(V,-0.42)+'"/></linearGradient>';

  /* ============ CANETTE SLIM (Energy) ============ */
  if(d.cat==='Energy'){
    var body='M96,54 L96,60 C90,65 89,71 89,79 L89,299 C89,310 92,316 98,321 L103,325 L137,325 L142,321 C148,316 151,310 151,299 L151,79 C151,71 150,65 144,60 L144,54 Z';
    return '<svg viewBox="0 0 240 360" xmlns="http://www.w3.org/2000/svg" font-family="system-ui,sans-serif">'
    +'<defs>'+lisGrad+lblGrad
    +'<linearGradient id="vAl'+id+'" x1="0" y1="0" x2="1" y2="0">'
    +'<stop offset="0" stop-color="#eef0f3"/><stop offset="0.45" stop-color="#c6ccd3"/>'
    +'<stop offset="0.75" stop-color="#9aa2ab"/><stop offset="1" stop-color="#7e868f"/></linearGradient>'
    +'<clipPath id="vCl'+id+'"><path d="'+body+'"/></clipPath>'
    +'</defs>'
    +'<ellipse cx="120" cy="333" rx="46" ry="7.5" fill="#000" opacity="0.15"/>'
    +'<path d="'+body+'" fill="url(#vLb'+id+')" stroke="'+shade(V,-0.55)+'" stroke-width="1.6"/>'
    +'<g clip-path="url(#vCl'+id+')">'
    // liserés parfum haut et bas
    +'<rect x="89" y="60" width="62" height="11" fill="url(#vLs'+id+')"/>'
    +'<rect x="89" y="290" width="62" height="10" fill="url(#vLs'+id+')"/>'
    +'<rect x="89" y="300" width="62" height="26" fill="'+shade(V,-0.5)+'"/>'
    // reflet gauche / bord droit assombri (SOUS les textes)
    +'<rect x="95" y="60" width="7" height="260" rx="3.5" fill="#fff" opacity="0.35"/>'
    +'<rect x="141" y="56" width="10" height="272" fill="#000" opacity="0.2"/>'
    // grand V blanc
    +'<path d="M103,86 L120,158 L137,86" fill="none" stroke="#ffffff" stroke-width="14" stroke-linecap="round" stroke-linejoin="round"/>'
    +'<path d="M103,86 L120,158 L137,86" fill="none" stroke="#e2ccf4" stroke-width="14" stroke-linecap="round" stroke-linejoin="round" opacity="0.22"/>'
    +wordmark(152,17,54)
    // PARFUM
    +flavorBlock(120,198,56,12)
    // eclair energetique couleur parfum
    +'<path d="M126,218 L110,248 L119,248 L114,274 L132,240 L122,240 Z" fill="url(#vLs'+id+')" stroke="#ffffff" stroke-width="1.6" stroke-linejoin="round"/>'
    +'<text x="120" y="316" text-anchor="middle" font-size="8" font-weight="600" fill="#d8c2ef" opacity="0.9">'+cl+'</text>'
    +'</g>'
    // couvercle aluminium
    +'<path d="M96,54 L96,48 Q96,44 101,44 L139,44 Q144,44 144,48 L144,54 Z" fill="url(#vAl'+id+')" stroke="#8b939c" stroke-width="1.5"/>'
    +'<ellipse cx="120" cy="44.5" rx="26" ry="5.5" fill="#d5dae0" stroke="#8b939c" stroke-width="1.5"/>'
    +'<ellipse cx="120" cy="44.5" rx="19" ry="3.8" fill="#b9c0c8"/>'
    +'<rect x="113" y="41.8" width="14" height="4.6" rx="2.3" fill="#98a0a9"/>'
    +'</svg>';
  }

  /* ============ BOUTEILLE VERRE GALBEE (defaut) ============ */
  body='M107,48 L133,48 C133,70 133,85 134,100 C138,122 158,132 164,152 C167,170 163,185 162,205 C161,235 166,260 168,288 C169,308 163,318 152,323 C142,327 131,328 120,328 C109,328 98,327 88,323 C77,318 71,308 72,288 C74,260 79,235 78,205 C77,185 73,170 76,152 C82,132 102,122 106,100 C107,85 107,70 107,48 Z';
  return '<svg viewBox="0 0 240 360" xmlns="http://www.w3.org/2000/svg" font-family="system-ui,sans-serif">'
  +'<defs>'+lisGrad+lblGrad
  // liquide pourpre profond
  +'<linearGradient id="vLq'+id+'" x1="0" y1="0" x2="1" y2="0">'
  +'<stop offset="0" stop-color="#12051f"/><stop offset="0.25" stop-color="#33104c"/>'
  +'<stop offset="0.45" stop-color="#471861"/><stop offset="0.7" stop-color="'+LQ+'"/>'
  +'<stop offset="0.88" stop-color="#1d0a2e"/><stop offset="1" stop-color="#0e0418"/></linearGradient>'
  // verre vide du col
  +'<linearGradient id="vGl'+id+'" x1="0" y1="0" x2="1" y2="0">'
  +'<stop offset="0" stop-color="#3d2158"/><stop offset="0.3" stop-color="#cdb2e8"/>'
  +'<stop offset="0.5" stop-color="#e8dcf6"/><stop offset="0.75" stop-color="#b494d8"/>'
  +'<stop offset="1" stop-color="#2a1440"/></linearGradient>'
  // capsule metal violet fonce
  +'<linearGradient id="vCp'+id+'" x1="0" y1="0" x2="1" y2="0">'
  +'<stop offset="0" stop-color="#241038"/><stop offset="0.3" stop-color="#7a54ae"/>'
  +'<stop offset="0.55" stop-color="#4a2a78"/><stop offset="1" stop-color="#1a0a32"/></linearGradient>'
  +'<clipPath id="vCl'+id+'"><path d="'+body+'"/></clipPath>'
  +'</defs>'
  // ombre au sol
  +'<ellipse cx="120" cy="336" rx="58" ry="8" fill="#000" opacity="0.15"/>'
  // corps rempli de liquide
  +'<path d="'+body+'" fill="url(#vLq'+id+')" stroke="#1d0a2e" stroke-width="1.6"/>'
  +'<g clip-path="url(#vCl'+id+')">'
  // col vide au-dessus du liquide + surface
  +'<rect x="104" y="46" width="32" height="42" fill="url(#vGl'+id+')"/>'
  +'<ellipse cx="120" cy="88" rx="13.5" ry="3.4" fill="'+V+'"/>'
  +'<ellipse cx="120" cy="87.4" rx="9.5" ry="2.1" fill="#7d44ae" opacity="0.8"/>'
  // fond de bouteille : verre epais
  +'<path d="M72,298 Q120,330 168,298 L168,330 L72,330 Z" fill="#160724" opacity="0.55"/>'
  +'<path d="M92,318 Q120,328 148,318 Q120,311 92,318 Z" fill="#4a2570" opacity="0.55"/>'
  // fines bulles
  +'<g fill="#c9a0ee">'
  +'<circle cx="102" cy="164" r="1.9" opacity="0.5"/><circle cx="134" cy="150" r="1.5" opacity="0.45"/>'
  +'<circle cx="117" cy="184" r="1.3" opacity="0.4"/><circle cx="141" cy="192" r="1.8" opacity="0.45"/>'
  +'<circle cx="97" cy="309" r="1.4" opacity="0.4"/><circle cx="142" cy="311" r="1.6" opacity="0.42"/>'
  +'</g>'
  // reflet vertical clair a gauche + gloss epaule + bord droit assombri (SOUS l'etiquette)
  +'<rect x="85" y="150" width="7" height="164" rx="3.5" fill="#fff" opacity="0.32"/>'
  +'<rect x="109" y="52" width="4" height="34" rx="2" fill="#fff" opacity="0.55"/>'
  +'<path d="M97,128 C90,136 84,144 80,154 L86,158 C91,148 97,140 104,133 Z" fill="#fff" opacity="0.4"/>'
  +'<rect x="150" y="100" width="18" height="228" fill="#000" opacity="0.18"/>'
  // condensation
  +'<circle cx="94" cy="176" r="2" fill="#eaf0ff" opacity="0.5"/>'
  +'<circle cx="147" cy="162" r="1.7" fill="#eaf0ff" opacity="0.5"/>'
  +'<circle cx="146" cy="314" r="1.7" fill="#eaf0ff" opacity="0.45"/>'
  +'<circle cx="99" cy="141" r="1.4" fill="#eaf0ff" opacity="0.45"/>'
  +'</g>'
  // ===== GRANDE ETIQUETTE VIOLETTE (clippee sur la silhouette) =====
  +'<g clip-path="url(#vCl'+id+')">'
  +'<path d="M66,206 Q120,215 174,206 L174,296 Q120,305 66,296 Z" fill="url(#vLb'+id+')"/>'
  // liserés couleur du parfum haut et bas
  +'<path d="M66,206 Q120,215 174,206 L174,215 Q120,224 66,215 Z" fill="url(#vLs'+id+')"/>'
  +'<path d="M66,287 Q120,296 174,287 L174,296 Q120,305 66,296 Z" fill="url(#vLs'+id+')"/>'
  // ombre portee de l'etiquette
  +'<path d="M66,203.5 Q120,212.5 174,203.5 L174,206 Q120,215 66,206 Z" fill="#0e0318" opacity="0.5"/>'
  +'<path d="M66,296 Q120,305 174,296 L174,298.5 Q120,307.5 66,298.5 Z" fill="#0e0318" opacity="0.5"/>'
  // semis de bulles teinte parfum + blanc
  +'<circle cx="88" cy="224" r="2.8" fill="'+shade(c,0.15)+'" opacity="0.9"/>'
  +'<circle cx="95" cy="233" r="1.8" fill="#ffffff" opacity="0.8"/>'
  +'<circle cx="152" cy="227" r="2.4" fill="'+shade(c,0.15)+'" opacity="0.85"/>'
  +'<circle cx="146" cy="236" r="1.6" fill="#ffffff" opacity="0.75"/>'
  // grand V blanc
  +'<path d="M97,222 L120,264 L143,222" fill="none" stroke="#ffffff" stroke-width="13" stroke-linecap="round" stroke-linejoin="round"/>'
  +'<path d="M97,222 L120,264 L143,222" fill="none" stroke="#e2ccf4" stroke-width="13" stroke-linecap="round" stroke-linejoin="round" opacity="0.22"/>'
  // VIMTO rouge contoure blanc
  +wordmark(256,21,78)
  // PARFUM en petites capitales claires
  +flavorBlock(120,278,82,15)
  +'</g>'
  +'<g clip-path="url(#vCl'+id+')">'
  // contenance sous l'etiquette
  +'<text x="120" y="315" text-anchor="middle" font-size="8" font-weight="600" fill="#c9a0ee" opacity="0.85">'+cl+'</text>'
  // voile doux de sheen par-dessus l'etiquette (courbure cylindre)
  +'<rect x="85" y="204" width="7" height="98" rx="3.5" fill="#fff" opacity="0.12"/>'
  +'<rect x="152" y="204" width="14" height="98" fill="#000" opacity="0.1"/>'
  +'</g>'
  // ===== ETIQUETTE DE COL =====
  +'<rect x="104" y="104" width="32" height="31" rx="4.5" fill="url(#vLb'+id+')" stroke="#e9d6fa" stroke-width="0.8" opacity="0.97"/>'
  +'<path d="M112,111 L120,124 L128,111" fill="none" stroke="#ffffff" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round"/>'
  +'<text x="120" y="132.5" text-anchor="middle" font-size="5.6" font-weight="700" letter-spacing="0.8" fill="#ffffff">VIMTO</text>'
  // ===== CAPSULE METAL violet fonce =====
  +'<path d="M103,37 Q120,31 137,37 L137,54 Q120,57 103,54 Z" fill="url(#vCp'+id+')"/>'
  +'<path d="M103,37 Q120,30 137,37 L137,40.5 Q120,34 103,40.5 Z" fill="#8a62ba" opacity="0.9"/>'
  +'<g stroke="#0e0420" stroke-width="1.1" opacity="0.55">'
  +'<line x1="108" y1="38.5" x2="108" y2="54.6"/><line x1="114" y1="36.6" x2="114" y2="55.4"/>'
  +'<line x1="120" y1="36" x2="120" y2="55.8"/><line x1="126" y1="36.6" x2="126" y2="55.4"/>'
  +'<line x1="132" y1="38.5" x2="132" y2="54.6"/>'
  +'</g>'
  +'<rect x="105.5" y="38" width="4" height="15" rx="2" fill="#fff" opacity="0.3"/>'
  +'<path d="M103,54 Q120,57 137,54 L137,58 Q120,61 103,58 Z" fill="#22093e"/>'
  +'</svg>';
};
