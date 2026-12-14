from playwright.sync_api import sync_playwright
from datetime import date, timedelta
t=date.today(); k=lambda d:(t-timedelta(days=d)).isoformat()
W={k(d):round(72.0+(40-d)*0.04,1) for d in range(40,0,-3)}; W[k(0)]=74.3
for lang in ['ru','en']:
 with sync_playwright() as p:
  b=p.chromium.launch(); pg=b.new_page(viewport={'width':390,'height':844},device_scale_factor=2)
  pg.goto('http://localhost:8765/?demo=gain&lang='+lang); pg.wait_for_timeout(1500)
  pg.evaluate("""(W)=>{const S=__porsiya.S(); S.weights=W; S.plan={type:'gain',start:72,startDate:'%s',target:80,pace:0}; S.profile.manual.on=false; __porsiya.show('today',{force:true})}"""%k(110),W)
  pg.wait_for_timeout(800)
  el=pg.query_selector('#goal-open'); print(lang, el.inner_text().replace('\n',' | ')); el.screenshot(path='/tmp/gc_%s.png'%lang)
  b.close()
