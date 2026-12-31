/* AUDIT EN LECTURE SEULE. Que des GET, sur des donnees publiques :
   Open Food Facts, et les collections que tout visiteur de Magofeed lit deja.
   Aucun uid, aucun pseudo : ces champs sont ecartes avant d'ecrire. */
import { readFileSync } from "node:fs"; import { gzipSync } from "node:zlib";
const src=readFileSync("data/drinks.js","utf8"); const DRINKS=new Function(src+"\nreturn DRINKS;")();
const dors=m=>new Promise(r=>setTimeout(r,m)); const UA={"User-Agent":"Magofeed-audit/1.0 (https://github.com/magonyos991-ux/magofeed)"};
const sortir=(nom,o)=>{const b=gzipSync(JSON.stringify(o)).toString("base64");for(let i=0;i<b.length;i+=8000)console.log("@@"+nom+"@@"+b.slice(i,i+8000));};
async function off(){
  const codes=[...new Set(DRINKS.flatMap(d=>d.barcodes||[]))].concat(["5000112638769"]); const out=[];let rates=0;
  for(let i=0;i<codes.length;i+=90){
    const u="https://world.openfoodfacts.org/api/v2/search?code="+codes.slice(i,i+90).join(",")+"&fields=code,product_name,product_name_fr,generic_name_fr,brands,quantity,packaging_tags,categories_tags,image_front_url,completeness,scans_n,countries_tags&page_size=100";
    let ok=false;for(let t=0;t<4&&!ok;t++){try{const r=await fetch(u,{headers:UA,signal:AbortSignal.timeout(40000)});if(!r.ok)throw new Error(r.status);const j=await r.json();
      j.products.forEach(p=>out.push([p.code,p.product_name||"",p.product_name_fr||"",p.brands||"",p.quantity||"",(p.packaging_tags||[]).slice(0,8).join(" "),(p.categories_tags||[]).slice(-4).join(" "),(p.image_front_url||"").replace("https://images.openfoodfacts.org/images/products/",""),p.completeness,p.scans_n||0,(p.countries_tags||[]).slice(0,6).join(" ")]));ok=true;}catch(e){console.log("reprise",i,String(e.message||e));await dors(15000);}}
    if(!ok)rates++;await dors(6500);
  }
  console.log("OFF codes",codes.length,"recus",out.length,"lots rates",rates);sortir("off",out);
}
async function images(){
  const urls=[...new Set(DRINKS.flatMap(d=>[d.img].concat((d.formats||[]).map(f=>f.img))).filter(Boolean))];const mort=[];let k=0;
  await Promise.all(Array.from({length:6},async()=>{while(k<urls.length){const u=urls[k++];let s=0;for(let t=0;t<3;t++){try{const r=await fetch(u,{method:"HEAD",headers:UA,signal:AbortSignal.timeout(20000)});s=r.status;if(s<500&&s!==429)break;}catch(e){s=-1;}await dors(2000);}if(s!==200)mort.push([u,s]);await dors(60);}}));
  console.log("images",urls.length,"non 200",mort.length);sortir("img",mort);
}
const F="https://firestore.googleapis.com/v1/projects/magofeed-7f621/databases/(default)/documents/";
const val=v=>{const k=Object.keys(v)[0],x=v[k];return k==="integerValue"||k==="doubleValue"?Number(x):k==="arrayValue"?(x.values||[]).map(val):k==="mapValue"?Object.fromEntries(Object.entries(x.fields||{}).map(([a,b])=>[a,val(b)])):x;};
async function coll(nom,champs){const out=[];let p="";do{const r=await fetch(F+nom+"?pageSize=300"+champs.map(c=>"&mask.fieldPaths="+c).join("")+(p?"&pageToken="+p:""));if(!r.ok){console.log(nom,"refus",r.status);return out;}const j=await r.json();(j.documents||[]).forEach(d=>out.push(Object.assign({_id:d.name.split("/").pop()},Object.fromEntries(Object.entries(d.fields||{}).map(([a,b])=>[a,val(b)])))));p=j.nextPageToken||"";}while(p);console.log(nom,out.length);return out;}
async function base(){
  sortir("catalog",await coll("catalog",["id","name","brand","cat","barcodes","img","formats","discoveryId","removed","hidden"]));
  sortir("disc",await coll("discoveries",["name","brand","cat","barcode","votes","promoted","rejected","hasPhoto","manualProposal"]));
  sortir("merges",await coll("drinkMerges",["from","to"]));sortir("chasse",await coll("chasseCodes",["drinkId","drinkName","barcode","pose"]));
  const m=await fetch(F+"meta/drinkImages");if(m.ok){sortir("dimg",val({mapValue:{fields:(await m.json()).fields||{}}}));}
  const s=await fetch(F+"stats/scanCounts");if(s.ok)sortir("scans",val({mapValue:{fields:(await s.json()).fields||{}}}));
  const ph=await coll("drinkPhotos",["drinkId"]);sortir("dphotos",ph.map(x=>x._id));
  const st=await coll("stores",["drinks","drinksVerified","confirmations"]);const n={};let avec=0;st.forEach(x=>{const l=new Set((x.drinks||[]).concat(Array.isArray(x.drinksVerified)?x.drinksVerified:[]).map(String));if(l.size)avec++;l.forEach(i=>n[i]=(n[i]||0)+1);});console.log("magasins avec boissons",avec);sortir("rayons",n);
}
await Promise.all([off(),images().catch(e=>console.log("images",e.message)),base().catch(e=>console.log("base",e.message))]);
