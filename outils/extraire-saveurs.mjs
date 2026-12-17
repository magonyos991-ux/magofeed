/* SAVEURS LUES DANS LE NOM DE LA BOISSON — rien d'autre, rien d'inventé.
   POURQUOI : le catalogue n'a aucun champ « saveur ». Plutôt que d'en deviner,
   on ne retient que ce qui est ÉCRIT dans le nom ou l'alias de la fiche
   (« Ramune Fraise » → fraise). Une fiche dont le nom ne dit rien reste SANS
   saveur : « inconnu » reste « inconnu ». Le dictionnaire est ci-dessous,
   lisible et corrigeable ; une saveur par mot entier, jamais par morceau de mot.
   Sortie : data/saveurs.js (lu par l app) + rapport de couverture.
   Usage : node outils/extraire-saveurs.mjs */
import { readFileSync, writeFileSync } from "node:fs";
import { RACINE } from "./racine.mjs";
globalThis.window={};
const DRINKS=(new Function(readFileSync(RACINE+"/data/drinks.js","utf8")+";return DRINKS;"))();
/* saveur -> mots (minuscules, sans accent) qui la nomment, toutes langues du catalogue */
const DICO={
 citron:["citron","lemon","limon","limone","zitrone","lime","citron vert","yuzu"],
 orange:["orange","portakal","naranja","arancia","mandarine","mandarin","clementine","tangerine","agrumes","citrus","pamplemousse","grapefruit","pomelo"],
 pomme:["pomme","apple","apfel","manzana","mela","elma"],
 fraise:["fraise","strawberry","erdbeer","fresa","fragola","cilek"],
 framboise:["framboise","raspberry","himbeere","frambuesa","lampone"],
 cerise:["cerise","cherry","kirsch","cereza","ciliegia"],
 peche:["peche","peach","pfirsich","melocoton","pesca"],
 mangue:["mangue","mango"],
 ananas:["ananas","pineapple"],
 passion:["passion","maracuja","fruit de la passion"],
 litchi:["litchi","lychee","lichi"],
 coco:["coco","coconut","kokos"],
 raisin:["raisin","grape","traube","uva"],
 melon:["melon"],
 pasteque:["pasteque","watermelon"],
 myrtille:["myrtille","blueberry","cassis","blackcurrant","mure","blackberry","cranberry","airelle","baies","berry","berries"],
 goyave:["goyave","guava","guayaba"],
 banane:["banane","banana"],
 gingembre:["gingembre","ginger"],
 cola:["cola"],
 the:["tea","the vert","the noir","the glace","green tea","iced tea","ice tea","matcha","oolong","ocha","hojicha","black tea"],
 cafe:["cafe","coffee","espresso","latte","cappuccino","moka","mocha"],
 vanille:["vanille","vanilla","cream soda"],
 miel:["miel","honey"],
 menthe:["menthe","mint","menta"],
 noix:["amande","almond","noisette","hazelnut","pistache","pistachio"],
 tropical:["tropical","tropicaux","exotique","exotic"],
 tomate:["tomate","tomato"],
 concombre:["concombre","cucumber"],
 sureau:["sureau","elderflower","fleur de sureau"]
};
const norm=s=>String(s||"").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/[^a-z0-9 ]+/g," ").replace(/\s+/g," ").trim();
const motsDe=t=>" "+norm(t)+" ";
const sortie={};let avec=0;const freq={};
for(const d of DRINKS){
  const t=motsDe(d.name+" "+(d.aka||[]).join(" ")),trouve=[];
  for(const [s,mots] of Object.entries(DICO)){
    if(mots.some(m=>t.includes(" "+norm(m)+" ")))trouve.push(s);
  }
  if(trouve.length){sortie[d.id]=trouve;avec++;trouve.forEach(s=>freq[s]=(freq[s]||0)+1);}
}
/* Fichier lu par l'app : liste des noms de saveurs, puis id -> lettres (une lettre = une saveur, par rang dans la liste). */
const NOMS=Object.keys(DICO),LET="abcdefghijklmnopqrstuvwxyz0123456789";
const compact={};Object.keys(sortie).forEach(id=>{compact[id]=sortie[id].map(x=>LET[NOMS.indexOf(x)]).join("");});
writeFileSync(RACINE+"/data/saveurs.js","/* SAVEURS lues dans le nom des fiches (outils/extraire-saveurs.mjs). Fichier genere : ne pas editer a la main.\n   Une fiche absente n'a pas de saveur connue. SAVEUR_NOMS[rang de la lettre] = nom ; SAVEURS[id] = lettres. */\nvar SAVEUR_NOMS="+JSON.stringify(NOMS)+";\nvar SAVEURS="+JSON.stringify(compact)+";\n");
console.log("fiches : "+DRINKS.length+"  avec au moins une saveur lue dans le nom : "+avec+" ("+Math.round(100*avec/DRINKS.length)+" %)");
console.log("sans saveur (inconnu, laissé tel quel) : "+(DRINKS.length-avec));
console.log(Object.entries(freq).sort((a,b)=>b[1]-a[1]).map(x=>x[0]+" "+x[1]).join(", "));
