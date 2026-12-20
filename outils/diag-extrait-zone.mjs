/* LECTURE SEULE : extrait de la bande de magasins de production autour de
   Bruxelles et de Liège, au format REST, pour rejouer la carte dans un essai
   sans réseau. Champs de la carte uniquement ; « owner » (un uid) est remplacé
   par un simple drapeau. Le fichier part en artefact de run, jamais dans le dépôt. */
import { writeFileSync } from "node:fs";
const pid="magofeed-7f621",k="AIzaSyCjeQJcdpDJJdlqGX6Eb3MLKPCMP1YsNRM";
const CH=["name","lat","lng","brand","geohash","hours","certified","type","emoji","owner","osmId","confirmations"];
const out=[];const vus={};
for(const [lat,lngMin,lngMax] of [[50.8467,3.9,4.9],[50.6326,5.1,6.1]]){
  const d=0.2;let cur=null;
  for(let p=0;p<40;p++){
    const sq={from:[{collectionId:"stores"}],where:{compositeFilter:{op:"AND",filters:[{fieldFilter:{field:{fieldPath:"lat"},op:"GREATER_THAN_OR_EQUAL",value:{doubleValue:lat-d}}},{fieldFilter:{field:{fieldPath:"lat"},op:"LESS_THAN_OR_EQUAL",value:{doubleValue:lat+d}}}]}},
      orderBy:[{field:{fieldPath:"lat"}},{field:{fieldPath:"__name__"}}],select:{fields:CH.map(f=>({fieldPath:f}))},limit:1000};
    if(cur)sq.startAt={values:cur,before:false};
    const r=await fetch(`https://firestore.googleapis.com/v1/projects/${pid}/databases/(default)/documents:runQuery?key=${k}`,{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({structuredQuery:sq})});
    const lot=(await r.json()).filter(x=>x.document).map(x=>x.document);
    for(const doc of lot){const f=doc.fields||{};const lng=Number(f.lng?.doubleValue??f.lng?.integerValue);
      if(f.owner)f.owner={booleanValue:true};
      if(lng>=lngMin&&lng<=lngMax&&!vus[doc.name]){vus[doc.name]=1;out.push({name:doc.name.replace("magofeed-7f621","PROJET"),fields:f});}}
    if(lot.length<1000)break;const z=lot[lot.length-1];cur=[z.fields.lat,{referenceValue:z.name}];
  }
}
writeFileSync("extrait-zone.json",JSON.stringify(out));console.log("documents extraits :",out.length);
