// Données du prototype : fiches RÉELLES du catalogue (data/drinks.js) + attributs de DÉMO.
// pays = pays d'origine de la MARQUE, saisi à la main pour le prototype (à remplacer par Open Food Facts).
// tags = saveurs de démo, posées à la main (à remplacer par une méthode vérifiable).
const fs=require("fs"),vm=require("vm"),path=require("path");
const R=path.join(__dirname,"..","..","..");
const ctx={window:{},console};vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(R,"data/drinks.js"),"utf8")+";this.DRINKS=DRINKS;",ctx);
const SEL={
 10074:["JP",["pétillant","agrumes"],["jp"]],11081:["JP",["pétillant","fruité"],["jp"]],11393:["JP",["pétillant","agrumes"],["jp"]],
 11394:["JP",["pétillant","fruité"],["jp"]],11395:["JP",["pétillant","exotique"],["jp"]],11396:["JP",["pétillant","fruité"],["jp"]],
 11265:["JP",["lacté"],["jp"]],11397:["JP",["pétillant","lacté"],["jp"]],13032:["JP",["lacté","fruité"],["jp"]],
 11027:["JP",["agrumes"],["jp"]],11282:["JP",["lacté"],["jp"]],11340:["JP",["thé"],["jp"]],
 10108:["TH",["exotique","fruité"],["asie"]],10109:["TH",["exotique"],["asie"]],11076:["TH",["exotique"],["asie"]],
 11336:["HK",["thé","agrumes"],["asie"]],14631:["SG",["végétal"],["asie"]],
 10007:["US",["thé"],["ame"]],10008:["US",["thé","fruité"],["ame"]],400:["US",["cola","pétillant"],["ame"]],11381:["US",["pétillant"],["ame"]],
 200:["US",["agrumes","pétillant"],["ame"]],2001:["US",["fruité","pétillant"],["ame"]],2002:["US",["exotique","pétillant"],["ame"]],
 2400:["MX",["agrumes","pétillant"],["ame"]],2401:["MX",["exotique","pétillant"],["ame"]],2402:["MX",["exotique","pétillant"],["ame"]],
 10073:["PE",["pétillant","fruité"],["ame"]],11344:["BR",["pétillant","fruité"],["ame"]],10066:["CA",["pétillant","épicé"],["ame"]],
 3300:["UK",["pétillant","amer"],["uk"]],1800:["UK",["fruité"],["uk"]],2200:["UK",["pétillant"],["uk"]],10051:["UK",["exotique","fruité"],["uk"]],
 10081:["FR",["exotique","fruité"],[]],9:["FR",["exotique"],[]],10035:["FR",["fruité"],[]],
 11348:["TR",["lacté"],["med"]],11241:["TR",["lacté"],["med"]],10112:["TR",["pétillant","agrumes"],["med"]],10113:["TR",["pétillant","agrumes"],["med"]],
 10079:["DZ",["pétillant"],["med"]],11109:["DZ",["pétillant","agrumes"],["med"]],
 10:["AT",["énergie"],[]]
};
const out=[];
for(const id of Object.keys(SEL)){
  const d=ctx.DRINKS.find(x=>x.id==id); if(!d){console.error("introuvable",id);process.exit(1);}
  const o={id:d.id,name:d.name,brand:d.brand,cat:d.cat,color:d.color,light:d.light,tag:d.tag,formats:d.formats,
    pays:SEL[id][0],tags:SEL[id][1],col:SEL[id][2]};
  if(d.cat==="Energy")o.noCollect=true;
  out.push(o);
}
fs.writeFileSync(path.join(__dirname,"donnees.json"),JSON.stringify(out));
console.log("fiches",out.length);
