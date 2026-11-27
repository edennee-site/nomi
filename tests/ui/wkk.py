# 2.1.285: вечером на похудении при задании «калории в норме» не пишем «доедать не нужно»
import datetime, sys
from playwright.sync_api import sync_playwright
TG=open("/home/claude/ptest/t5.py").read().split('TG_STUB="""')[1].split('"""')[0]
iss=[]
with sync_playwright() as p:
  b=p.chromium.launch()
  for lang in ["ru","en","kk","uz"]:
    for force in ["kcal","pro"]:
      pg=b.new_page(viewport={"width":390,"height":844}); errs=[]; pg.on("pageerror",lambda e: errs.append(str(e)))
      def h(r):
        u=r.request.url
        if "telegram.org" in u: return r.fulfill(status=200,content_type="application/javascript",body=TG)
        if "workers.dev" in u or "google" in u or "gstatic" in u: return r.abort()
        r.continue_()
      pg.route("**/*",h); pg.clock.install(time=datetime.datetime(2026,11,26,20,10)); pg.clock.resume()
      pg.goto(f"http://localhost:8765/?demo=behind&wk={force}&lang={lang}"); pg.wait_for_timeout(2300)
      # убираем ужин и перекус: съедено около половины нормы
      pg.evaluate("""()=>{const S=__porsiya.wk.S(), tk=Object.keys(S.days).sort().pop(); const nk=__porsiya.dayNorm(tk), nf=__porsiya.wk.nf(tk); S.days[tk]=[{id:'a1',n:'Куриная грудка отварная',meal:'lunch',t:Date.now()-5*3600e3,g:400,k:Math.round(nk*0.25),p:Math.round(nf.p*0.6),f:5,c:10},{id:'a2',n:'Творог 5%',meal:'breakfast',t:Date.now()-9*3600e3,g:300,k:Math.round(nk*0.25),p:Math.round(nf.p*0.45),f:5,c:10}]; __porsiya.wk.render();}""")
      pg.wait_for_timeout(400)
      t=pg.evaluate("()=>{const e=document.querySelector('#t-ins');return e?e.innerText.replace(/\\s+/g,' '):''}")
      wk=pg.evaluate("()=>{const e=document.querySelector('#t-wk');return e?e.innerText.replace(/\\s+/g,' '):''}")
      print(lang,force,"|",t[:220],"||",wk[:90])
      if force=="kcal":
        if lang=="ru" and "доедать через силу не нужно" in t: iss.append(f"{lang}: «не нужно» при задании kcal")
        if lang=="ru" and "задание недели" not in t: iss.append(f"{lang}: нет строки про задание")
        if lang in ("en","uz") and any("а"<=c<="я" for c in t.lower()): iss.append(f"{lang}: кириллица {t[:80]}")
      else:
        if lang=="ru" and "задание недели" in t: iss.append(f"{lang}: строка про задание без задания kcal")
      if errs: iss.append(errs[:1])
      pg.close()
  b.close()
print("ISSUES", iss or "none")
