from playwright.sync_api import sync_playwright
from datetime import date, timedelta
t=date.today(); k=lambda d:(t-timedelta(days=d)).isoformat()
W={k(d):round(72.0+(40-d)*0.04,1) for d in range(40,0,-3)}; W[k(0)]=74.3
for lang in ['ru','en','kk','uz']:
 for wid in [360,390]:
  with sync_playwright() as p:
   b=p.chromium.launch(); pg=b.new_page(viewport={'width':wid,'height':844},device_scale_factor=2)
   pg.goto('http://localhost:8765/?demo=gain&lang='+lang); pg.wait_for_timeout(1500)
   pg.evaluate("""(W)=>{const S=__porsiya.S(); S.weights=W; S.plan={type:'gain',start:72,startDate:'%s',target:80,pace:0}; S.profile.manual.on=false; __porsiya.show('today',{force:true})}"""%k(110),W)
   pg.wait_for_timeout(700)
   r=pg.evaluate("""()=>{const w=document.querySelector('#goal-open .gk-w'); const s=w.querySelectorAll(':scope>span'); const rg=(el)=>{const r=document.createRange(); r.selectNodeContents(el); return r.getBoundingClientRect()}; const L=rg(s[0].querySelector('b')), R=rg(s[1].querySelector('b')); const d=w.querySelectorAll('.drow i'); const a=d[0].getBoundingClientRect(), z=d[d.length-1].getBoundingClientRect(); const e0=s[0].querySelector('em').getBoundingClientRect(), e1=s[1].querySelector('em').getBoundingClientRect(), card=document.querySelector('#goal-open').getBoundingClientRect(); return [Math.round(a.left-L.right), Math.round(R.left-z.right), Math.round(e1.left-e0.right), e1.right<=card.right-10, s[0].querySelector('em').textContent]}""")
   print(lang,wid,r)
   if lang=='ru' and wid==390: pg.query_selector('#goal-open').screenshot(path='/tmp/gk.png')
   b.close()
