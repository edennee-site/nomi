import random, math, json
from PIL import Image, ImageDraw, ImageFilter, ImageFont, ImageEnhance
L=["0001101","0011001","0010011","0111101","0100011","0110001","0101111","0111011","0110111","0001011"]
G=["".join("1" if c=="0" else "0" for c in x)[::-1] for x in L]
R=["".join("1" if c=="0" else "0" for c in x) for x in L]
PAR=["LLLLLL","LLGLGG","LLGGLG","LLGGGL","LGLLGG","LGGLLG","LGGGLL","LGLGLG","LGLGGL","LGGLGL"]
def chk(ds):
  s=sum(d*(3 if i%2==0 else 1) for i,d in enumerate(reversed(ds))); return (10-s%10)%10
def ean13(d12):
  ds=[int(c) for c in d12]; ds.append(chk(ds)); p=PAR[ds[0]]
  bits="101"+"".join((L if p[i]=="L" else G)[ds[1+i]] for i in range(6))+"01010"+"".join(R[ds[7+i]] for i in range(6))+"101"
  return "".join(map(str,ds)),bits
def ean8(d7):
  ds=[int(c) for c in d7]; ds.append(chk(ds))
  bits="101"+"".join(L[d] for d in ds[:4])+"01010"+"".join(R[d] for d in ds[4:])+"101"
  return "".join(map(str,ds)),bits
def draw(bits,mod,h=160):
  W=len(bits)*mod+40*mod; im=Image.new("L",(W,h+40),255); d=ImageDraw.Draw(im)
  for i,b in enumerate(bits):
    if b=="1": d.rectangle([20*mod+i*mod,10,20*mod+(i+1)*mod-1,10+h],fill=0)
  return im
random.seed(7); cases=[]
def scene(bar,code,name,rot=0,blur=0,noise=0,bright=1.0,contrast=1.0,grad=False,scale=1.0,bg=(200,180,150),W=720,H=360,ink=0,persp=0,upside=False):
  b=bar.convert("RGB")
  if ink: b=Image.eval(b,lambda v: v if v>128 else ink)
  if scale!=1: b=b.resize((max(10,int(b.width*scale)),max(10,int(b.height*scale))),Image.BILINEAR)
  if upside: b=b.rotate(180)
  if persp:
    w,h=b.size; b=b.transform((w,h),Image.QUAD,(0,0,int(w*persp),h,w,h,w-int(w*persp)*0,0),Image.BILINEAR,fillcolor=(255,255,255))
  b=b.rotate(rot,expand=True,fillcolor=bg,resample=Image.BILINEAR)
  im=Image.new("RGB",(W,H),bg); im.paste(b,((W-b.width)//2,(H-b.height)//2))
  if grad:
    g=Image.linear_gradient("L").rotate(90).resize((W,H)); im=Image.composite(im,Image.new("RGB",(W,H),(40,40,40)),g.point(lambda v:150+v*105//255))
  if blur: im=im.filter(ImageFilter.GaussianBlur(blur))
  im=ImageEnhance.Brightness(im).enhance(bright); im=ImageEnhance.Contrast(im).enhance(contrast)
  if noise:
    px=im.load()
    for _ in range(W*H//3):
      x,y=random.randrange(W),random.randrange(H); r,g,bb=px[x,y]; n=random.randint(-noise,noise); px[x,y]=(max(0,min(255,r+n)),)*3
  im.save(name,quality=70); cases.append({"f":name,"code":code})
for i in range(12):
  code,bits=ean13("%012d"%random.randrange(10**12)); bar=draw(bits,4)
  scene(bar,code,f"c{i}_clean.jpg")
  scene(bar,code,f"c{i}_rot6.jpg",rot=random.choice([-6,6]))
  scene(bar,code,f"c{i}_blur.jpg",blur=1.3)
  scene(bar,code,f"c{i}_small.jpg",scale=0.62)
  scene(bar,code,f"c{i}_dark.jpg",bright=0.45,contrast=0.7,noise=12)
  scene(bar,code,f"c{i}_grad.jpg",grad=True,blur=0.8)
  scene(bar,code,f"c{i}_flip.jpg",upside=True)
  scene(bar,code,f"c{i}_persp.jpg",persp=0.12,blur=0.6)
  scene(bar,code,f"c{i}_ink.jpg",ink=90,noise=8)
for i in range(5):
  code,bits=ean8("%07d"%random.randrange(10**7)); scene(draw(bits,4),code,f"e8_{i}.jpg",blur=0.7)
# UPC-A = EAN-13 с нулём впереди
code,bits=ean13("0"+"%011d"%random.randrange(10**11)); scene(draw(bits,4),code,"upc.jpg")
# негатив: без штрихкода (текст и полосы) — не должен ничего прочитать
im=Image.new("RGB",(720,360),(220,210,190)); d=ImageDraw.Draw(im)
for x in range(0,720,13): d.rectangle([x,100,x+random.randint(2,8),260],fill=(20,20,20))
im.save("neg1.jpg"); cases.append({"f":"neg1.jpg","code":None})
im=Image.open("/home/claude/nomi/_bct/label.jpg").resize((720,880)).crop((0,260,720,620)); im.save("neg2.jpg"); cases.append({"f":"neg2.jpg","code":None})
json.dump(cases,open("cases.json","w"))
print(len(cases))
