#!/usr/bin/env python3
"""Audit des photos du catalogue (24/12/2026), lecture seule.

Pour chaque fiche qui a une photo Open Food Facts : la télécharger, chercher
un code-barres ou un tableau nutritionnel lisible (signe d'un DOS d'emballage),
et mesurer le fond. Pour les suspectes, demander à Open Food Facts les autres
photos « de face » du même produit. Rien n'est modifié : un JSON et des
planches de contrôle, à regarder avant toute décision."""
import json, re, io, os, sys, time, urllib.request, subprocess, math
from concurrent.futures import ThreadPoolExecutor
from PIL import Image, ImageDraw
import numpy as np, pytesseract
from pyzbar import pyzbar
UA={"User-Agent":"Magofeed-audit/1.0 (https://github.com/magonyos991-ux/magofeed)"}
D=json.load(open("/tmp/drinks.json"))
def get(u,n=3):
    for i in range(n):
        try: return urllib.request.urlopen(urllib.request.Request(u,headers=UA),timeout=25).read()
        except Exception as e:
            err=str(e); time.sleep(1.5*(i+1))
    raise RuntimeError(err)
MOTS=re.compile(r"ingr[ée]dien|nutritio|valeur|[ée]nergie|kcal|glucides|mati[èe]res|saturate|carbohydr|voedingswaarde|n[äa]hrwert|zutaten|brennwerte|protein|sucres|consommer|conserver|ingredi[eë]nt|acidit",re.I)
def un(d):
    r={"id":d["id"],"img":d["img"],"name":d["name"],"brand":d["brand"],"bc":d.get("bc")}
    try: im=Image.open(io.BytesIO(get(d["img"]))).convert("RGB")
    except Exception as e: r["err"]=str(e)[:80]; return r
    r["w"],r["h"]=im.size
    a=np.asarray(im.resize((64,64))).astype(int)
    b=np.concatenate([a[0],a[-1],a[:,0],a[:,-1]])
    r["bord"]=[int(x) for x in b.mean(0)]; r["bordclair"]=round(float((b.min(1)>225).mean()),2)
    try: r["cb"]=[c.type for c in pyzbar.decode(im) if c.type!="QRCODE"]
    except Exception: r["cb"]=[]
    try:
        g=im.convert("L"); k=900/max(g.size); g=g.resize((int(g.width*k),int(g.height*k)))
        t=pytesseract.image_to_string(g,lang="fra+eng+nld",config="--psm 11",timeout=25)
        r["mots"]=sorted(set(m.lower() for m in MOTS.findall(t))); r["nbmots"]=len(re.findall(r"[A-Za-zÀ-ÿ]{4,}",t))
    except Exception as e: r["mots"]=[]; r["nbmots"]=-1
    im.thumbnail((150,150)); im.save(f"/tmp/v/{d['id']}.png"); return r
os.makedirs("/tmp/v",exist_ok=True)
with ThreadPoolExecutor(4) as ex: R=list(ex.map(un,D))
S=[r for r in R if not r.get("err") and (r["cb"] or len(r["mots"])>=2 or r["nbmots"]>=45)]
print("photos",len(R),"erreurs",len([r for r in R if r.get("err")]),"suspectes",len(S),flush=True)
for r in S:
    m=re.search(r"/products/([\d/]+)/",r["img"]); code=m.group(1).replace("/","") if m else r["bc"]
    r["code"]=code
    try:
        p=json.loads(get(f"https://world.openfoodfacts.org/api/v2/product/{code}?fields=code,product_name,brands,images,selected_images"))
        im=p["product"].get("images",{})
        r["alt"]={k:v.get("rev") for k,v in im.items() if k.startswith("front")}
        r["nb_brutes"]=len([k for k in im if k.isdigit()]); r["off"]=p["product"].get("product_name")
    except Exception as e: r["alt_err"]=str(e)[:80]
    time.sleep(0.7)
os.makedirs("resultat",exist_ok=True)
json.dump(R,open("resultat/audit.json","w"),ensure_ascii=False)
def planche(L,nom,C=12):
    for n in range(0,len(L),96):
        l=L[n:n+96]; W=Image.new("RGB",(C*160,math.ceil(len(l)/C)*172),(120,120,120)); dr=ImageDraw.Draw(W)
        for i,r in enumerate(l):
            x,y=(i%C)*160+5,(i//C)*172+14
            try: W.paste(Image.open(f"/tmp/v/{r['id']}.png"),(x,y))
            except Exception: pass
            dr.text((x,y-13),str(r["id"]),fill=(255,255,0))
        W.save(f"resultat/{nom}-{n//96:02d}.jpg",quality=72)
S.sort(key=lambda r:(-len(r["cb"]),-len(r["mots"]),-r["nbmots"]))
planche(S,"suspectes")
import random; random.seed(3); planche(random.sample([r for r in R if not r.get("err")],192),"hasard")
