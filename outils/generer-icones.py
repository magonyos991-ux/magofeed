#!/usr/bin/env python3
"""Fabrique TOUS les formats de l'icône Magofeed à partir d'UNE image source.

POURQUOI. L'icône vit à quinze endroits (PWA, écran d'accueil iPhone, onglet,
Android, iOS natif, notifications). Les refaire à la main, c'est en oublier
un, ou en déformer un. Ce script part de l'image choisie par Ilias et n'invente
rien : il redimensionne (Lanczos), ne recadre pas, ne recolore pas.

Seules deux familles demandent plus qu'un redimensionnement, et ni l'une ni
l'autre ne touche au dessin :
  - « maskable » (Android, PWA) : Android découpe l'icône en cercle ou en
    goutte. Le dessin entier doit tenir dans le cercle central (80 %) ; on le
    pose donc sur un carré de SA PROPRE couleur de fond, lue dans les coins
    de l'image source.
  - iPhone (apple-touch-icon) : iOS remplit la transparence en NOIR. Si la
    source a des coins transparents, on les remplit avec la couleur du fond.

Usage : python3 outils/generer-icones.py chemin/vers/icone.png [--dossier .]
L'image source doit être carrée et faire au moins 1024 px.
"""
import sys, os, argparse
from PIL import Image

p = argparse.ArgumentParser()
p.add_argument("source")
p.add_argument("--dossier", default=".")
a = p.parse_args()
R = a.dossier

src = Image.open(a.source)
src.load()
if src.mode not in ("RGB", "RGBA"):
    src = src.convert("RGBA")
w, h = src.size
if w != h:
    sys.exit(f"ARRET : l'image fait {w}×{h}, elle doit être carrée (aucun recadrage inventé)")
if w < 1024:
    sys.exit(f"ARRET : l'image fait {w} px, il en faut au moins 1024 pour l'App Store")

rgba = src.convert("RGBA")

def fond():
    """Couleur du fond : médiane des quatre coins opaques (sinon le blanc)."""
    px = rgba.load()
    pts = [(2, 2), (w - 3, 2), (2, h - 3), (w - 3, h - 3)]
    opaques = [px[x, y][:3] for x, y in pts if px[x, y][3] > 250]
    if not opaques:
        return None
    opaques.sort(key=lambda c: sum(c))
    return opaques[len(opaques) // 2]

FOND = fond()
a_transparence = rgba.getextrema()[3][0] < 255

def taille(n, opaque=False):
    im = rgba.resize((n, n), Image.LANCZOS)
    if opaque:
        base = Image.new("RGBA", (n, n), (FOND or (255, 255, 255)) + (255,))
        base.alpha_composite(im)
        return base.convert("RGB")
    return im

def maskable(n, zone=0.80):
    couleur = (FOND or (255, 255, 255)) + (255,)
    base = Image.new("RGBA", (n, n), couleur)
    k = round(n * zone)
    im = rgba.resize((k, k), Image.LANCZOS)
    base.alpha_composite(im, ((n - k) // 2, (n - k) // 2))
    return base

def ecrire(im, chemin):
    chemin = os.path.join(R, chemin)
    os.makedirs(os.path.dirname(chemin), exist_ok=True)
    im.save(chemin)
    print(f"  {chemin}  {im.size[0]}×{im.size[1]}")

print(f"source {w}×{h}, fond {FOND}, transparence {'oui' if a_transparence else 'non'}")
# PWA et site
ecrire(taille(1024, opaque=True), "icons/icon-1024.png")
ecrire(taille(512), "icons/icon-512.png")
ecrire(taille(192), "icons/icon-192.png")
ecrire(maskable(512), "icons/icon-512-maskable.png")
ecrire(maskable(192), "icons/icon-192-maskable.png")
ecrire(taille(180, opaque=True), "icons/apple-touch-icon.png")
ecrire(taille(32), "icons/favicon-32.png")
# iOS natif (Capacitor) : une seule image 1024, opaque (Apple refuse l'alpha)
ios = "ios/App/App/Assets.xcassets/AppIcon.appiconset/AppIcon-512@2x.png"
if os.path.exists(os.path.join(R, ios)):
    ecrire(taille(1024, opaque=True), ios)
# Android natif : icône classique, ronde, et couches adaptatives
res = "android/app/src/main/res"
if os.path.isdir(os.path.join(R, res)):
    for d, n in {"mdpi": 48, "hdpi": 72, "xhdpi": 96, "xxhdpi": 144, "xxxhdpi": 192}.items():
        ecrire(taille(n, opaque=True), f"{res}/mipmap-{d}/ic_launcher.png")
        ecrire(taille(n, opaque=True), f"{res}/mipmap-{d}/ic_launcher_round.png")
        # Couche avant adaptative : 108 dp dont 66 % visibles en toute forme
        f = n * 108 // 48
        ecrire(maskable(f, 0.66), f"{res}/mipmap-{d}/ic_launcher_foreground.png")
        ecrire(Image.new("RGB", (f, f), FOND or (255, 255, 255)), f"{res}/mipmap-{d}/ic_launcher_background.png")
print("fini")
