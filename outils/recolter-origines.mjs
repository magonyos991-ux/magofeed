/* RECOLTE DES ORIGINES (pays) DU CATALOGUE, CHEZ OPEN FOOD FACTS.
   CE QU'ON PREND, ET CE QU'ON REFUSE.
   - origins_tags : l'origine déclarée des INGRÉDIENTS (ex. en:japan).
   - manufacturing_places_tags : où le produit est FABRIQUÉ.
   - REFUSÉ : countries_tags. C'est « où le produit est VENDU », pas d'où il vient.
   - REFUSÉ : le préfixe du code-barres (GS1). C'est le pays d'enregistrement de
     l'entreprise ; mesuré le 15/12 : seulement 10 boissons japonaises sur 4 236.
   Une fiche sans réponse reste « inconnu ». On n'en déduit rien.
   REPRISE : relancer repart du fichier de sortie, sans refaire ce qui est fait.
   Réseau : Open Food Facts est inaccessible du conteneur de travail ; cet outil
   tourne dans GitHub Actions (.github/workflows/origines.yml).
   Usage : node outils/recolter-origines.mjs [--max N] */
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { RACINE } from "./racine.mjs";
const SORTIE=RACINE+"/data/origines-brut.json";
const UA={"User-Agent":"Magofeed/1.0 (application communautaire de boissons sans alcool; contact via github.com/magonyos991-ux/magofeed)"};
const PAUSE=650;                      /* ~92 requêtes/minute, sous la limite de 100 */
const MAX=(()=>{const i=process.argv.indexOf("--max");return i>0?Number(process.argv[i+1]):Infinity;})();
globalThis.window={};
const DRINKS=(new Function(readFileSync(RACINE+"/data/drinks.js","utf8")+";return DRINKS;"))();
let etat={meta:{debut:new Date().toISOString(),requetes:0},faits:{}};
if(existsSync(SORTIE)){try{etat=JSON.parse(readFileSync(SORTIE,"utf8"));}catch(e){}}
const dort=ms=>new Promise(r=>setTimeout(r,ms));
const propre=a=>(Array.isArray(a)?a:[]).map(x=>String(x).replace(/^[a-z]{2}:/,"")).filter(x=>x&&x!=="unknown");
const aFaire=DRINKS.filter(d=>(d.barcodes||[]).length&&etat.faits[String(d.id)]===undefined);
console.log("catalogue "+DRINKS.length+" · déjà traitées "+Object.keys(etat.faits).length+" · à traiter "+Math.min(aFaire.length,MAX));
let n=0,ok=0,reseau=0;
for(const d of aFaire){
  if(n>=MAX)break;
  let rep=null,jointe=false;
  for(const c of (d.barcodes||[]).slice(0,3)){
    try{
      const r=await fetch("https://world.openfoodfacts.org/api/v0/product/"+encodeURIComponent(c)+".json?fields=origins_tags,manufacturing_places_tags",{headers:UA});
      etat.meta.requetes++;
      if(r.status===200){
        jointe=true;const j=await r.json();
        if(j&&j.status===1&&j.product){
          const o=propre(j.product.origins_tags),f=propre(j.product.manufacturing_places_tags);
          if(o.length||f.length){rep={o,f,ean:c};await dort(PAUSE);break;}
        }
      }else if(r.status===429){await dort(15000);}else reseau++;
    }catch(e){reseau++;}
    await dort(PAUSE);
  }
  /* null = interrogé, rien trouvé. On ne note « interrogé » que si OFF a répondu. */
  if(rep||jointe){etat.faits[String(d.id)]=rep;if(rep)ok++;}
  n++;
  if(n%100===0){writeFileSync(SORTIE,JSON.stringify(etat));console.log(Object.keys(etat.faits).length+" traitées · avec pays "+ok+" · erreurs réseau "+reseau);}
}
etat.meta.fin=new Date().toISOString();
writeFileSync(SORTIE,JSON.stringify(etat));
const tot=Object.values(etat.faits).filter(Boolean).length;
console.log("TERMINÉ : "+Object.keys(etat.faits).length+" interrogées, "+tot+" avec un pays ("+Math.round(100*tot/Math.max(1,Object.keys(etat.faits).length))+" %), erreurs réseau "+reseau);
