import random, json
exec(open("gen.py").read().split("for i in range(12):")[0])
random.seed(11); cases=[]
for i in range(200):
  code,bits=ean13("%012d"%random.randrange(10**12)); bar=draw(bits,random.choice([3,4,5]))
  scene(bar,code,f"h{i}.jpg",rot=random.uniform(-9,9),blur=random.uniform(0,2.0),scale=random.uniform(0.5,1.2),bright=random.uniform(0.4,1.2),contrast=random.uniform(0.5,1.1),noise=random.choice([0,10,20]),grad=random.random()<.4,upside=random.random()<.3,persp=random.choice([0,0,0.1,0.18]))
for i in range(60):
  im=Image.new("RGB",(720,360),(random.randint(150,240),)*3); d=ImageDraw.Draw(im); x=0
  while x<720:
    w=random.randint(1,12); 
    if random.random()<.5: d.rectangle([x,random.randint(40,120),x+w,random.randint(240,330)],fill=(random.randint(0,60),)*3)
    x+=w+random.randint(1,12)
  im=im.filter(ImageFilter.GaussianBlur(random.uniform(0,1.5))); n=f"n{i}.jpg"; im.save(n); cases.append({"f":n,"code":None})
json.dump(cases,open("cases.json","w")); print(len(cases))
