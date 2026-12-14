import json
from playwright.sync_api import sync_playwright
from datetime import date, timedelta
t=date.today(); k=lambda d:(t-timedelta(days=d)).isoformat()
W={}
for i,d in enumerate(range(40,0,-3)): W[k(d)]=round(72.0+ (40-d)*0.04,1)
W[k(0)]=74.3  # скачок воды
iss=[]
with sync_playwright() as p:
  b=p.chromium.launch(); pg=b.new_page(viewport={'width':390,'height':844})
  pg.goto('http://localhost:8765/?demo=gain'); pg.wait_for_timeout(1500)
  r=pg.evaluate("""(W)=>{const S=__porsiya.S(); S.weights=W; S.plan={type:'gain',start:72,startDate:'%s',target:80,pace:0}; S.profile.goal='gain'; S.profile.manual.on=false; const pi=__porsiya.planInfo?__porsiya.planInfo():null; return pi?{cur:pi.cur,tw:pi.tw,frac:pi.stage&&pi.stage.frac,n:pi.stage&&pi.stage.n,to:pi.stage&&pi.stage.to}:'noapi'}"""%k(110),W)
  print(r)
  b.close()
