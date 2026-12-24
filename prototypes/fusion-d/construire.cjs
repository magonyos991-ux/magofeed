// Assemble prototypes/fusion-d/index.html : un seul fichier autonome (catalogue réel + dessins du dépôt + démo étiquetée).
const fs=require("fs"),p=require("path");
const R=p.join(__dirname,"..","..");
const art=fs.readFileSync(p.join(R,"data/drinkart.js"),"utf8");
const data=fs.readFileSync(p.join(__dirname,"src/donnees.json"),"utf8");
const css=fs.readFileSync(p.join(__dirname,"src/style.css"),"utf8");
const js=fs.readFileSync(p.join(__dirname,"src/app.js"),"utf8");
const html=`<!DOCTYPE html>
<html lang="fr"><head><meta charset="utf-8">
<title>Magofeed — prototype direction D</title>
<meta name="claude:search" content="Prototype interactif de la direction D de Magofeed : accueil personnalisé, tri des envies, profils de goût, carnet de collections et Radar. Les boissons sont réelles, les magasins et les amis sont de démonstration.">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta name="theme-color" content="#f4f2ee">
<link rel="preconnect" href="https://fonts.googleapis.com"><link href="https://fonts.googleapis.com/css2?family=Space+Grotesk:wght@500;700&display=swap" rel="stylesheet">
<style>${css}
@keyframes dash{to{stroke-dashoffset:0}}</style></head>
<body><div id="app"></div>
<script>${art.replace(/<\/script/g,"<\\/script")}</script>
<script>window.__DATA__=${data};</script>
<script>${js}</script></body></html>`;
fs.writeFileSync(p.join(__dirname,"index.html"),html);
console.log("index.html",html.length,"octets");
