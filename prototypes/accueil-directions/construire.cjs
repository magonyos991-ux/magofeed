// Assemble prototypes/accueil-directions/index.html (un seul fichier autonome).
const fs=require("fs"),p=require("path"),R=p.join(__dirname,"..","..");
const art=fs.readFileSync(p.join(R,"data/drinkart.js"),"utf8").replace(/<\/script/g,"<\\/script");
const html=`<!DOCTYPE html>
<html lang="fr"><head><meta charset="utf-8">
<title>Magofeed — trois directions pour l'accueil</title>
<meta name="claude:search" content="Trois directions visuelles pour l'écran d'accueil de Magofeed (Vitrine, Carte vivante, Éditorial), en mode clair et sombre, construites sur les vraies fonctions de l'app. Boissons et dessins réels ; magasins, chiffres du Radar et profil de goût d'exemple.">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<link href="https://fonts.googleapis.com/css2?family=Space+Grotesk:wght@500;600;700&display=swap" rel="stylesheet">
<style>${fs.readFileSync(p.join(__dirname,"style.css"),"utf8")}</style></head>
<body><div id="app"></div>
<script>${art}</script>
<script>window.__DATA__=${fs.readFileSync(p.join(__dirname,"donnees.json"),"utf8")};</script>
<script>${fs.readFileSync(p.join(__dirname,"app.js"),"utf8")}</script></body></html>`;
fs.writeFileSync(p.join(__dirname,"index.html"),html);console.log("index.html",html.length);
