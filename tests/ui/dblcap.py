import sys; sys.path.insert(0,'/home/claude/ptest')
from playwright.sync_api import sync_playwright
import re
with sync_playwright() as p:
  b=p.chromium.launch(); pg=b.new_page()
  pg.clock.install(time="2026-11-29T20:00:00")
  pg.goto("http://localhost:8765/?demo=1"); pg.wait_for_timeout(1500)
  r=pg.evaluate("""()=>{const P=__porsiya; const prof={sex:'m',age:26,h:178,w:70,act:1.4,goal:'gain'};
   const d=new Date(); const k=d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
   const days={}; days[k]=[{id:'a',n:'Курица',k:900,p:160,f:30,c:40,g:300,meal:'lunch',t:+d-5e6,src:'manual'},{id:'b',n:'Гречка с курицей',k:900,p:20,f:30,c:120,g:300,meal:'dinner',t:+d-1e6,src:'manual'}];
   return P.simTip({v:1,onboarded:true,profile:prof,days,weights:{},settings:{carry:false,patSeen:{x:'x'}}});}""")
  t=r.get("text") or ""; print("ISSUES", "two captions" if len(re.findall(r"(?:подойдёт|Например|Чтобы добрать):", t))>1 else "none", "|", t)
  b.close()
