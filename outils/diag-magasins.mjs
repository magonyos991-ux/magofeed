/* DIAGNOSTIC EN LECTURE SEULE — « 1 magasin · Bruxelles » (Ilias, 20/12/2026).
   Ne fait QUE des lectures REST publiques (la même porte que la carte de l'app,
   sans compte, sans clé de service). Aucune écriture, sur aucun projet.
   Mesure, pour la production et pour le projet de test :
   1. le nombre total de magasins (agrégation count) ;
   2. les coordonnées : présentes, numériques, valides, type (double/entier/texte) ;
   3. la requête exacte de la carte pour Bruxelles (bande de latitude, pages de
      1000, 20 pages max, coupe en longitude, coupe au cercle, fusion des doublons) ;
   4. si la limite de 20 pages tronque la bande (magasins perdus au nord). */
const PROJETS=[["production","magofeed-7f621","AIzaSyCjeQJcdpDJJdlqGX6Eb3MLKPCMP1YsNRM"],["test","magofeed-test","AIzaSyA90HQ4sy-xfhPGiaptI5AihBkVd4Ozl8o"]];
const BXL={lat:50.8467,lng:4.3525};
const CHAMPS=["name","lat","lng","brand","geohash","hours","certified","type","emoji","owner","osmId","confirmations"];
const url=(pid,k,s)=>`https://firestore.googleapis.com/v1/projects/${pid}/databases/(default)/documents${s}?key=${k}`;
async function post(pid,k,s,body){const r=await fetch(url(pid,k,s),{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify(body)});const t=await r.text();if(!r.ok)throw new Error(r.status+" "+t.slice(0,200));return JSON.parse(t);}
const val=v=>!v?undefined:v.doubleValue!==undefined?Number(v.doubleValue):v.integerValue!==undefined?Number(v.integerValue):v.stringValue!==undefined?v.stringValue:v.nullValue!==undefined?null:v.booleanValue!==undefined?v.booleanValue:v.mapValue?"[map]":v.arrayValue?"[array]":"[?]";
const typ=v=>!v?"absent":Object.keys(v)[0];
function hav(a,b,c,d){const R=6371,x=(c-a)*Math.PI/180,y=(d-b)*Math.PI/180;const s=Math.sin(x/2)**2+Math.cos(a*Math.PI/180)*Math.cos(c*Math.PI/180)*Math.sin(y/2)**2;return 2*R*Math.asin(Math.sqrt(s));}
function boite(lat,lng,r){const dLa=r/111,dLo=r/(111*Math.cos(lat*Math.PI/180));return{latMin:lat-dLa,latMax:lat+dLa,lngMin:lng-dLo,lngMax:lng+dLo};}
async function pages(pid,k,where,champs,par,max){
  const docs=[];let cur=null,np=0;
  for(;np<max;np++){
    const sq={from:[{collectionId:"stores"}],orderBy:[{field:{fieldPath:"lat"}},{field:{fieldPath:"__name__"}}],limit:par};
    if(where)sq.where=where;if(champs)sq.select={fields:champs.map(f=>({fieldPath:f}))};
    if(cur)sq.startAt={values:cur,before:false};
    const rep=await post(pid,k,":runQuery",{structuredQuery:sq});const lot=rep.filter(x=>x.document).map(x=>x.document);
    docs.push(...lot);if(lot.length<par)return{docs,tronque:false,pages:np+1};
    const d=lot[lot.length-1];cur=[d.fields.lat,{referenceValue:d.name}];
  }
  return{docs,tronque:true,pages:np};
}
function fusion(L){const g={};const out=[];for(const s of L){const n=String(s.name||"").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/[^a-z0-9]+/g,"");if(!n){out.push(s);continue;}(g[n]=g[n]||[]).push(s);}
  for(const n in g){const amas=[];for(const s of g[n]){let p=null;for(const a of amas){if(a.some(t=>hav(s.lat,s.lng,t.lat,t.lng)*1000<45)){p=a;break;}}if(p)p.push(s);else amas.push([s]);}out.push(...amas.map(a=>a[0]));}return out;}
for(const [nom,pid,k] of PROJETS){
  console.log(`\n══════ ${nom.toUpperCase()} (${pid}) ══════`);
  try{
    const c=await post(pid,k,":runAggregationQuery",{structuredAggregationQuery:{structuredQuery:{from:[{collectionId:"stores"}]},aggregations:[{alias:"n",count:{}}]}});
    console.log("1. magasins au total (count) :",c[0]?.result?.aggregateFields?.n?.integerValue);
  }catch(e){console.log("1. count refusé :",e.message);}
  /* 2. tous les magasins, sans tri (un orderBy lat écarterait ceux dont lat n'est pas un nombre) */
  let tous=[],tok="";
  try{
    for(let i=0;i<300;i++){const r=await fetch(`https://firestore.googleapis.com/v1/projects/${pid}/databases/(default)/documents/stores?key=${k}&pageSize=1000&mask.fieldPaths=lat&mask.fieldPaths=lng&mask.fieldPaths=name${tok?"&pageToken="+tok:""}`);
      const j=await r.json();if(!r.ok){console.log("2. liste refusée :",JSON.stringify(j).slice(0,200));break;}tous.push(...(j.documents||[]));if(!j.nextPageToken)break;tok=j.nextPageToken;}
  }catch(e){console.log("2. liste :",e.message);}
  const T={};let valides=0,zero=0,horsBornes=0;const bxlTous=[];
  for(const d of tous){const f=d.fields||{};const t=typ(f.lat)+"/"+typ(f.lng);T[t]=(T[t]||0)+1;
    const la=Number(val(f.lat)),lo=Number(val(f.lng));
    if(!isFinite(la)||!isFinite(lo)||f.lat==null||f.lng==null)continue;
    if(la===0&&lo===0){zero++;continue;}if(Math.abs(la)>90||Math.abs(lo)>180){horsBornes++;continue;}
    valides++;if(hav(BXL.lat,BXL.lng,la,lo)<=12)bxlTous.push({name:val(f.name),lat:la,lng:lo,t:typ(f.lat)});}
  console.log("2. documents listés :",tous.length,"· types lat/lng :",JSON.stringify(T));
  console.log("   coordonnées valides :",valides,"· (0,0) :",zero,"· hors bornes :",horsBornes);
  console.log("   dans 12 km de Bruxelles (toute la base, sans requête) :",bxlTous.length,"· dont lat non-double :",bxlTous.filter(s=>s.t!=="doubleValue").length);
  console.log("   exemples :",bxlTous.slice(0,8).map(s=>s.name).join(" | "));
  /* 3. la requête de la carte, à l'identique */
  for(const r of [3,6,12]){
    const b=boite(BXL.lat,BXL.lng,r);
    const where={compositeFilter:{op:"AND",filters:[{fieldFilter:{field:{fieldPath:"lat"},op:"GREATER_THAN_OR_EQUAL",value:{doubleValue:b.latMin}}},{fieldFilter:{field:{fieldPath:"lat"},op:"LESS_THAN_OR_EQUAL",value:{doubleValue:b.latMax}}}]}};
    try{
      const p=await pages(pid,k,where,CHAMPS,1000,20);
      const pts=p.docs.map(d=>({name:val(d.fields.name),lat:Number(val(d.fields.lat)),lng:Number(val(d.fields.lng))})).filter(s=>isFinite(s.lat)&&isFinite(s.lng));
      const lng=pts.filter(s=>s.lng>=b.lngMin&&s.lng<=b.lngMax);const cer=lng.filter(s=>hav(BXL.lat,BXL.lng,s.lat,s.lng)<=r);
      const vrais=bxlTous.filter(s=>hav(BXL.lat,BXL.lng,s.lat,s.lng)<=r).length;
      console.log(`3. rayon ${r} km : bande ${p.docs.length} docs en ${p.pages} page(s)${p.tronque?" — TRONQUÉE à 20 pages":""} · boîte ${lng.length} · cercle ${cer.length} · après fusion ${fusion(cer).length} · base entière dans ce cercle ${vrais}`);
      if(p.tronque){const last=pts[pts.length-1];console.log("   dernière latitude lue :",last&&last.lat,"· nord de Bruxelles jusqu'à",b.latMax.toFixed(4),"→ magasins perdus :",vrais-cer.length);}
    }catch(e){console.log(`3. rayon ${r} km : requête refusée :`,e.message);}
  }
}
