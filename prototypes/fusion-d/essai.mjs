import pkg from "/opt/node22/lib/node_modules/playwright/index.js";const {chromium}=pkg;
const f="file://"+process.cwd()+"/index.html";
const b=await chromium.launch({executablePath:"/usr/bin/google-chrome",args:["--no-sandbox"]});
const c=await b.newContext({viewport:{width:390,height:844},deviceScaleFactor:2,hasTouch:true});
const p=await c.newPage();const err=[];
p.on("pageerror",e=>err.push("PAGE "+e.message));p.on("console",m=>{if(m.type()==="error")err.push("CONS "+m.text());});
await p.route(/fonts\.(googleapis|gstatic)/,r=>r.abort());
await p.goto(f);await p.waitForTimeout(500);
const sh=async n=>{await p.waitForTimeout(450);await p.screenshot({path:"/tmp/shots/"+n+".png"});};
const clk=async s=>{await p.click(s,{timeout:4000});};
await sh("01-onb");
await clk('[data-a="prefpick"][data-v="agrumes"]');await clk('[data-a="prefpick"][data-v="pétillant"]');
await p.fill("#onbname","Ilias");await clk('[data-a="onbgo"]');await sh("02-home");
await p.evaluate(()=>document.getElementById("scr-home").scrollTo(0,900));await sh("03-home-bas");
// deck
await p.evaluate(()=>document.getElementById("scr-home").scrollTo(0,0));
await clk('.hero + * [data-a="deck"], [data-a="deck"]');await sh("04-deck");
for(let i=0;i<8;i++){await clk('[data-a="dwish"]');await p.waitForTimeout(350);}
await clk('[data-a="dno"]');await p.waitForTimeout(350);await clk('[data-a="dno"]');await p.waitForTimeout(350);
await sh("05-deck2");
await clk('[data-a="dtasted"]');await p.waitForTimeout(500);await sh("06-note");
await clk('[data-a="star"][data-v="5"]');await p.fill("#note","Très frais.");await clk('[data-a="ratesave"]');
await clk('.ov [data-a="back"]');await p.waitForTimeout(300);await sh("07-home-perso");
// radar
await clk('[data-a="tab"][data-v="radar"]');await sh("08-radar");
await clk('[data-a="focuspick"]');await p.fill("#fsq","ramune");await clk('[data-a="setfocus"]');await sh("09-radar-ramune");
await clk('[data-a="store"][data-v="s1"]');await sh("10-store");
await clk('[data-a="go"]');await sh("11-route");
await clk('[data-a="store"][data-v="s1"]');await clk('[data-a="here"]');await sh("12-scan");
await clk('.ov [data-a="scanpick"]');await sh("13-reveal");
await clk('[data-a="revx"]');
// cercle
await clk('[data-a="tab"][data-v="cercle"]');await sh("14-cercle");
await clk('[data-a="seg"][data-v="gens"]');await sh("15-gens");
await clk('[data-a="profile"][data-v="sofia"]');await sh("16-sofia");
await p.evaluate(()=>{const o=document.querySelector(".ov");o.scrollTo(0,1200)});await sh("17-sofia-bas");
await clk('[data-a="compat"]');await sh("18-compat");
await p.mouse.click(195,60);await p.waitForTimeout(300);
await clk('.ov [data-a="back"]');
// moi
await clk('[data-a="tab"][data-v="moi"]');await sh("19-moi");
await p.evaluate(()=>document.getElementById("scr-moi").scrollTo(0,800));await sh("20-moi-bas");
await clk('[data-a="col"][data-v="jp"]');await sh("21-col");
const st=await p.evaluate(()=>({n:Object.keys(window.__mago.S.ans).length,coll:Object.keys(window.__mago.S.coll)}));
console.log(JSON.stringify(st));console.log("ERREURS",err.length,err.slice(0,5));
await b.close();
