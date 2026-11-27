# Подсказка «что съесть»: в списке нет двух продуктов одной основы («Овсянка» и «Овсяная каша на молоке», «Гречка» и «Гречневая каша»).
import datetime, random
from playwright.sync_api import sync_playwright
OWN = [("Овсянка",250,225,7,4,38),("Овсяная каша на молоке",250,300,10,8,45),("Гречка",200,220,8,2,42),("Гречневая каша",200,210,7,2,40),
       ("Творог 5%",150,180,25,7,5),("Творог",150,170,24,6,5),("Куриная грудка",150,170,35,3,0),("Курица гриль",150,280,30,17,0),
       ("Рис отварной",200,230,5,1,50),("Рисовая каша",250,260,6,4,48),("Яйцо варёное",100,155,13,11,1),("Яйца",100,155,13,11,1),
       ("Банан",120,105,1,0,27),("Бананы",120,105,1,0,27),("Кефир",250,130,8,6,10),("Минтай",150,110,24,1,0)]
BAD=[]; shown=0
def base(n):
    w=n.lower().replace("ё","е").split()[0]; return w
with sync_playwright() as p:
    b=p.chromium.launch(); pg=b.new_page(viewport={"width":390,"height":844}); errs=[]
    pg.on("pageerror",lambda e: errs.append(str(e)))
    day=datetime.datetime(2026,11,20,19,30)
    pg.clock.install(time=day); pg.goto("http://localhost:8765/?demo=1&lang=ru"); pg.wait_for_timeout(2000)
    rnd=random.Random(5)
    for case in range(120):
        own=rnd.sample(OWN, rnd.randint(4,len(OWN)))
        days={}
        for back in range(1,25):
            k=(day-datetime.timedelta(days=back)).strftime("%Y-%m-%d")
            days[k]=[{"id":f"e{back}_{i}","n":o[0],"g":o[1],"k":o[2],"p":o[3],"f":o[4],"c":o[5],"meal":"lunch","t":int((day-datetime.timedelta(days=back)).timestamp()*1000)+i,"src":"manual"} for i,o in enumerate(own) if rnd.random()<.6]
        tk=day.strftime("%Y-%m-%d"); eat=rnd.choice([400,700,1000])
        days[tk]=[{"id":"t1","n":"Обед","g":300,"k":eat,"p":eat*0.05,"f":eat*0.02,"c":eat*0.15,"meal":"lunch","t":int(day.timestamp()*1000)-4*3600e3,"src":"manual"}]
        s={"v":2,"onboarded":True,"profile":{"name":"Т","sex":rnd.choice(["m","f"]),"age":30,"height":178,"weight":75,"goal":rnd.choice(["gain","keep","lose"]),"train":{"n":0,"min":60,"type":"strength"},"steps":0},"settings":{"carry":False},"days":days,"weights":{},"my":[],"combos":[]}
        R=pg.evaluate("(s)=>__porsiya.simTip(s)", s)
        names=[r["n"] for r in R["rows"]]
        if names: shown+=1
        for i in range(len(names)):
            for j in range(i+1,len(names)):
                a,c=base(names[i]),base(names[j]); L=min(4,len(a),len(c))
                if (a[:L]==c[:L] if L>=3 else a==c): BAD.append(f"{case}: {names}")
    if errs: BAD.append("ошибки "+str(errs[:2]))
    b.close()
for x in BAD[:10]: print("BAD",x)
print("списков показано",shown,"из 120 · ISSUES","none" if not BAD else len(BAD))
