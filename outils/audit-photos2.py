"""Deuxième passe : pour les photos douteuses (dos, vieille adresse « front.N »),
montrer la photo actuelle à côté de TOUTES les photos de face que le même
produit a aujourd'hui sur Open Food Facts. Rien n'est modifié."""
import json,re,io,os,time,math,urllib.request
from concurrent.futures import ThreadPoolExecutor
from PIL import Image,ImageDraw
from pyzbar import pyzbar
UA={"User-Agent":"Magofeed-audit/1.0 (https://github.com/magonyos991-ux/magofeed)"}
D={d["id"]:d for d in json.load(open("/tmp/drinks.json"))};ids=json.load(open("outils/audit-ids.json"))
def get(u):
    for i in range(4):
        try:return urllib.request.urlopen(urllib.request.Request(u,headers=UA),timeout=40).read()
        except Exception as e:err=e;time.sleep(3*(i+1))
    raise err
P={i:re.search(r"/products/([\d/]+)/",D[i]["img"]).group(1) for i in ids}
C={i:P[i].replace("/","") for i in ids};info={}
codes=sorted(set(C.values()))
for n in range(0,len(codes),50):
    l=codes[n:n+50]
    try:
        j=json.loads(get("https://world.openfoodfacts.org/api/v2/search?code="+",".join(l)+"&fields=code,product_name,images&page_size=60"))
        for p in j.get("products",[]):info[p["code"].lstrip("0")]=p
    except Exception as e:print("lot",n,e)
    time.sleep(7)
print("codes",len(codes),"trouvés",len(info),flush=True)
ordre=["fr","en","nl","de","es","it"]
res=[]
for i in ids:
    p=info.get(C[i].lstrip("0"));alt=[]
    if p:
        im=p.get("images") or {}
        for k in sorted([k for k in im if re.fullmatch(r"front_[a-z]{2}",k)],key=lambda k:ordre.index(k[6:]) if k[6:] in ordre else 9):
            u=f"https://images.openfoodfacts.org/images/products/{P[i]}/{k}.{im[k].get('rev')}.400.jpg"
            if u!=D[i]["img"]:alt.append(u)
    res.append({"id":i,"name":D[i]["name"],"brand":D[i]["brand"],"img":D[i]["img"],"alt":alt[:4],"off":(p or {}).get("product_name")})
def dl(u):
    try:
        b=get(u);im=Image.open(io.BytesIO(b)).convert("RGB");cb=len([c for c in pyzbar.decode(im) if c.type!="QRCODE"]);s=im.size;im.thumbnail((104,104));return u,(im,cb,s)
    except Exception as e:return u,None
us=sorted({u for r in res for u in [r["img"]]+r["alt"]})
with ThreadPoolExecutor(4) as ex:I=dict(ex.map(dl,us))
for r in res:
    r["mort"]=I[r["img"]] is None;r["alt"]=[u for u in r["alt"] if I[u]]
    r["cb"]=[I[u][1] if I[u] else -1 for u in [r["img"]]+r["alt"]]
os.makedirs("resultat",exist_ok=True);json.dump(res,open("resultat/paires.json","w"),ensure_ascii=False)
L=[r for r in res if r["alt"]];sans=[r for r in res if not r["alt"]]
print("avec autre",len(L),"sans",len(sans))
def planche(L,nom):
    COLS=4;PAR=60
    for n in range(0,len(L),PAR):
        l=L[n:n+PAR];W=Image.new("RGB",(COLS*480,math.ceil(len(l)/COLS)*122),(120,120,120));d=ImageDraw.Draw(W)
        for q,r in enumerate(l):
            x,y=(q%COLS)*480+4,(q//COLS)*122
            d.text((x,y),f"{r['id']} {r['name'][:46]}",fill=(255,255,0))
            for m,u in enumerate(([r["img"]]+r["alt"])[:4]):
                if I[u]:W.paste(I[u][0],(x+m*114,y+13))
                if m==0:d.line((x+110,y+13,x+110,y+118),fill=(255,60,60),width=2)
        W.save(f"resultat/{nom}-{n//PAR:02d}.jpg",quality=74)
planche(L,"paires");planche(sans,"seules")
