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

# ── UNE ICÔNE POSÉE SUR UNE TOILE ───────────────────────────────────────────
# L'icône du 24/12/2026 est un carré noir aux coins arrondis, posé sur une
# toile BLANCHE avec une marge. La toile n'est pas l'icône : garder la marge
# donnerait sur l'iPhone un cadre blanc autour d'un petit carré noir. On la
# repère (couleur des coins très différente de celle du carré), on recadre
# au carré qui contient la forme, centré sur elle, et on en tire deux sources :
#   PLEINE   : la toile devient la couleur du carré. Pour les systèmes qui
#              arrondissent eux-mêmes (iPhone, Android, maskables) : leur
#              masque redessine les coins, le dessin reste identique.
#   ARRONDIE : la toile devient transparente, les coins restent ceux dessinés
#              par Ilias. Pour l'onglet, la PWA « any », la notification.
import numpy as np
from collections import deque
A = np.asarray(rgba).astype(np.int16)
lum = A[:, :, :3].mean(2)
coin = lum[2:8, 2:8].mean()
ARRONDIE = rgba
if coin > 200:
    sombre = lum < 60
    ys, xs = np.where(sombre)
    x0, x1, y0, y1 = xs.min(), xs.max(), ys.min(), ys.max()
    cote = max(x1 - x0, y1 - y0) + 1
    cx, cy = (x0 + x1) / 2, (y0 + y1) / 2
    gx, gy = int(round(cx - cote / 2)), int(round(cy - cote / 2))
    # Toile = pixels clairs reliés aux bords de l'image (remplissage)
    vu = np.zeros(lum.shape, bool); q = deque()
    for x in range(w):
        for y in (0, h - 1):
            if lum[y, x] > 200 and not vu[y, x]: vu[y, x] = True; q.append((y, x))
    for y in range(h):
        for x in (0, w - 1):
            if lum[y, x] > 200 and not vu[y, x]: vu[y, x] = True; q.append((y, x))
    while q:
        y, x = q.popleft()
        for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            yy, xx = y + dy, x + dx
            if 0 <= yy < h and 0 <= xx < w and not vu[yy, xx] and lum[yy, xx] > 200:
                vu[yy, xx] = True; q.append((yy, xx))
    # Liseré anticrénelé : pixels gris collés à la toile
    bord = np.zeros_like(vu)
    for dy in range(-2, 3):
        for dx in range(-2, 3):
            bord |= np.roll(np.roll(vu, dy, 0), dx, 1)
    bord &= ~vu & (lum > 60)
    noir = np.median(A[sombre][:, :3], axis=0).astype(np.uint8)
    # PLEINE
    P = A.copy().astype(np.uint8)
    P[vu | bord, :3] = noir; P[:, :, 3] = 255
    # ARRONDIE : la toile disparaît, le liseré garde sa douceur en alpha
    T = A.copy().astype(np.float32)
    alpha = np.full(lum.shape, 255.0)
    alpha[vu] = 0
    alpha[bord] = np.clip((255 - lum[bord]) / (255 - noir.mean()) * 255, 0, 255)
    T[bord, :3] = noir; T[:, :, 3] = alpha
    def recadre(arr):
        im = Image.fromarray(arr.astype(np.uint8), "RGBA")
        toile = Image.new("RGBA", (cote, cote), (0, 0, 0, 0))
        toile.paste(im.crop((gx, gy, gx + cote, gy + cote)), (0, 0))
        return toile
    pleine, ARRONDIE = recadre(P), recadre(T)
    # Les bandes ajoutées pour faire un carré (forme 1065×1079) : couleur du carré
    pp = pleine.load()
    for y in range(cote):
        for x in range(cote):
            if pp[x, y][3] == 0: pp[x, y] = tuple(int(c) for c in noir) + (255,)
    rgba = pleine
    w = h = cote
    print(f"toile détectée : forme {x1-x0+1}×{y1-y0+1} à ({x0},{y0}), recadrée en {cote}×{cote}, couleur {tuple(noir)}")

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

def taille(n, opaque=False, arrondie=False):
    im = (ARRONDIE if arrondie else rgba).resize((n, n), Image.LANCZOS)
    if opaque:
        base = Image.new("RGBA", (n, n), (FOND or (255, 255, 255)) + (255,))
        base.alpha_composite(im)
        return base.convert("RGB")
    return im

def rond(n):
    """Icône ronde Android : la pleine, découpée en disque."""
    im = rgba.resize((n * 4, n * 4), Image.LANCZOS)
    m = Image.new("L", (n * 4, n * 4), 0)
    from PIL import ImageDraw
    ImageDraw.Draw(m).ellipse((0, 0, n * 4 - 1, n * 4 - 1), fill=255)
    im.putalpha(m)
    return im.resize((n, n), Image.LANCZOS)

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
ecrire(taille(512, arrondie=True), "icons/icon-512.png")
ecrire(taille(192, arrondie=True), "icons/icon-192.png")
ecrire(maskable(512), "icons/icon-512-maskable.png")
ecrire(maskable(192), "icons/icon-192-maskable.png")
ecrire(taille(180, opaque=True), "icons/apple-touch-icon.png")
ecrire(taille(32, arrondie=True), "icons/favicon-32.png")
# iOS natif (Capacitor) : une seule image 1024, opaque (Apple refuse l'alpha)
ios = "ios/App/App/Assets.xcassets/AppIcon.appiconset/AppIcon-512@2x.png"
if os.path.exists(os.path.join(R, ios)):
    ecrire(taille(1024, opaque=True), ios)
# Android natif : icône classique, ronde, et couches adaptatives
res = "android/app/src/main/res"
if os.path.isdir(os.path.join(R, res)):
    for d, n in {"mdpi": 48, "hdpi": 72, "xhdpi": 96, "xxhdpi": 144, "xxxhdpi": 192}.items():
        ecrire(taille(n, arrondie=True), f"{res}/mipmap-{d}/ic_launcher.png")
        ecrire(rond(n), f"{res}/mipmap-{d}/ic_launcher_round.png")
        # Couche avant adaptative : 108 dp dont 66 % visibles en toute forme
        f = n * 108 // 48
        ecrire(maskable(f, 0.66), f"{res}/mipmap-{d}/ic_launcher_foreground.png")
        ecrire(Image.new("RGB", (f, f), FOND or (255, 255, 255)), f"{res}/mipmap-{d}/ic_launcher_background.png")
print("fini")
