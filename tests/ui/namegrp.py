# «Блюдо месяца», «Главные источники» и подсказка объединяют одинаковые блюда одинаково (nameKey):
# порядок слов, регистр, ё, «отварная/варёная». Разные блюда (овсянка на воде / на молоке) не склеиваются.
from playwright.sync_api import sync_playwright
BAD = []
with sync_playwright() as p:
    b = p.chromium.launch(); pg = b.new_page(viewport={"width": 390, "height": 844}); errs = []
    pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.goto("http://localhost:8765/?demo=1&lang=ru"); pg.wait_for_timeout(2000)
    r = pg.evaluate("""()=>{const P=__porsiya,S=P.state;const key=dt=>dt.getFullYear()+'-'+String(dt.getMonth()+1).padStart(2,'0')+'-'+String(dt.getDate()).padStart(2,'0');
      const now=new Date(); const y=now.getFullYear(), m=now.getMonth(); S.days={};
      const V=['Куриная грудка отварная','Грудка куриная отварная','куриная грудка варёная','Куриная  грудка отварная'];
      for(let d=1; d<=Math.min(now.getDate(),28); d++){const dt=new Date(y,m,d,13); const k=key(dt);
        S.days[k]=[{id:'a'+d,n:V[d%4===0?0:d%4],g:150,k:250,p:45,f:5,c:0,meal:'lunch',t:+dt,src:'manual'},
                   {id:'b'+d,n:d%2?'Овсянка':'Овсяная каша на молоке',g:250,k:d%2?220:320,p:8,f:d%2?4:9,c:40,meal:'breakfast',t:+dt-3600e3,src:'manual'}];}
      P.save(); P.refreshAll(); const w=P.wrapData(y,m); return {top:w?w.top.map(x=>x.n+':'+x.c):null, days:Object.keys(S.days).length};}""")
    print("итоги:", r)
    top = r["top"] or []
    if not top: BAD.append("нет итогов")
    else:
        if not top[0].startswith("Куриная грудка отварная"): BAD.append("первым должно быть чаще записанное название грудки: " + top[0])
        if sum(1 for t in top if "груд" in t.lower()) != 1: BAD.append("грудка разными строками в итогах")
        if not any(t.startswith("Овсянка:") for t in top) or not any(t.startswith("Овсяная каша на молоке:") for t in top): BAD.append("овсянка на воде и на молоке склеились")
    # «Главные источники» белков
    pg.evaluate("__porsiya.show('today')"); pg.wait_for_timeout(400)
    pg.click("#c-p"); pg.wait_for_timeout(700)
    txt = pg.evaluate("document.querySelector('#sh-body').innerText")
    main = txt.split("Главные источники")[-1]
    n = main.lower().count("грудка")
    if n != 1: BAD.append(f"в «Главных источниках» грудка {n} раз")
    src = [l for l in main.split("\n") if "груд" in l.lower()]
    if src and top and src[0].strip() != top[0].split(":")[0]: BAD.append("в источниках и итогах разное название: " + src[0] + " / " + top[0])
    print("источники:", [l for l in txt.split("\n") if "груд" in l.lower() or "овся" in l.lower()][:4])
    if errs: BAD.append("ошибки " + str(errs[:2]))
    b.close()
for x in BAD: print("BAD", x)
print("ISSUES", "none" if not BAD else len(BAD))
