import asyncio, json, sys
from playwright.async_api import async_playwright
TG=open("/home/claude/ptest/t5.py").read().split('TG_STUB="""')[1].split('"""')[0]
BUILD = r"""
(o) => {
  const S = __porsiya.state, pad = (n) => String(n).padStart(2, "0"), key = (y, m, d) => `${y}-${pad(m + 1)}-${pad(d)}`;
  S.days = {}; S.weights = {}; S.my = []; S.combos = []; S.game = S.game || {}; S.game.frozen = o.frozen || [];
  S.profile.sex = o.sex || "m"; S.profile.goal = o.goal || "gain"; S.profile.name = o.name == null ? "Эдем" : o.name;
  S.profile.manual = o.manual || { on: false, k: 2300, p: 130, f: 70, c: 285 };
  S.plan = o.plan === undefined ? { type: "gain", start: 70, startDate: key(o.y, o.m, 1), target: 76, pace: 1 } : o.plan;
  const dim = new Date(o.y, o.m + 1, 0).getDate(); let seed = o.seed || 3; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const names = o.names || ["Плов", "Овсянка", "Курица с рисом", "Творог", "Банан", "Лагман"];
  for (let d = 1; d <= dim; d++) {
    if (o.days && !o.days.includes(d)) continue;
    if (!o.days && (o.from && d < o.from)) continue;
    if (!o.days && o.skip && o.skip(d)) continue;
    const arr = [], meals = o.meals || [["breakfast", 8], ["lunch", 13], ["dinner", 19], ["snack", 16]];
    meals.forEach(([meal, h], j) => {
      const k = o.kcal != null ? o.kcal : 300 + Math.round(rnd() * 500), t = new Date(o.y, o.m, d, o.hour != null ? o.hour : h, Math.round(rnd() * 59));
      const n = names[(d + j) % names.length];
      arr.push(o.portion ? { id: "e" + d + j, n, cat: "dish", g: 0, q: 1, k, p: k * 0.06, f: k * 0.03, c: k * 0.12, meal, t: +t, src: j % 2 ? "photo" : "manual" }
        : { id: "e" + d + j, n, cat: "dish", g: 200, k, p: k * 0.06, f: k * 0.03, c: k * 0.12, meal, t: +t, src: j % 2 ? "photo" : "manual" });
    });
    S.days[key(o.y, o.m, d)] = arr;
    if (o.wEvery && d % o.wEvery === 0) S.weights[key(o.y, o.m, d)] = +(o.w0 + (o.wd || 0) * d / dim).toFixed(1);
  }
  (o.wExtra || []).forEach(([k, v]) => (S.weights[k] = v));
  (o.prev || []).forEach((d) => { S.days[key(o.py, o.pm, d)] = [{ id: "p" + d, n: "Суп", cat: "dish", g: 300, k: 400, p: 20, f: 10, c: 50, meal: "lunch", t: +new Date(o.py, o.pm, d, 13) }]; });
  return true;
}
"""
SC = [
 ("обычный месяц", dict(y=2026,m=9,wEvery=3,w0=71,wd=1.1)),
 ("ровно 3 дня", dict(y=2026,m=9,days=[3,10,20])),
 ("2 дня -> нет итогов", dict(y=2026,m=9,days=[3,10]), "null"),
 ("без взвешиваний", dict(y=2026,m=9)),
 ("одно взвешивание", dict(y=2026,m=9,wExtra=[["2026-10-15",72]])),
 ("вес до месяца + один в месяце", dict(y=2026,m=9,wExtra=[["2026-09-20",71],["2026-10-15",72]])),
 ("без цели, поддержание", dict(y=2026,m=9,plan=None,goal="keep",wEvery=5,w0=80,wd=-0.4)),
 ("похудение, вес вниз", dict(y=2026,m=9,goal="lose",plan={"type":"lose","start":90,"startDate":"2026-09-01","target":80,"pace":1},wEvery=4,w0=88,wd=-2.5)),
 ("цель достигнута", dict(y=2026,m=9,plan={"type":"gain","start":70,"startDate":"2026-08-01","target":72,"pace":1},wEvery=4,w0=71,wd=2)),
 ("женщина", dict(y=2026,m=9,sex="f",wEvery=3,w0=60,wd=-1,goal="lose",plan={"type":"lose","start":62,"startDate":"2026-09-01","target":55,"pace":1})),
 ("только порции без граммов", dict(y=2026,m=9,portion=True)),
 ("без завтрака и ужина", dict(y=2026,m=9,meals=[["lunch",13],["snack",16]])),
 ("всё ночью 23:00", dict(y=2026,m=9,hour=23)),
 ("одна запись в день", dict(y=2026,m=9,meals=[["lunch",13]])),
 ("длинные названия и эмодзи", dict(y=2026,m=9,names=["Очень длинное название блюда домашнего приготовления с кучей ингредиентов и соусом 🍝🍝","😀","<b>x</b>&amp;\"'"])),
 ("огромные калории", dict(y=2026,m=9,kcal=9000)),
 ("крошечные калории", dict(y=2026,m=9,kcal=5)),
 ("нулевые калории", dict(y=2026,m=9,kcal=0)),
 ("февраль 28 дней", dict(y=2026,m=1)),
 ("январь, прошлый месяц декабрь", dict(y=2027,m=0,prev=[1,2,3,4,5],py=2026,pm=11)),
 ("пришёл 28-го", dict(y=2026,m=9,from_=None,days=[28,29,30,31])),
 ("каждый день 31/31", dict(y=2026,m=9)),
 ("одинаковые блюда разным регистром", dict(y=2026,m=9,names=["Плов","плов","ПЛОВ "])),
 ("заморозки серии", dict(y=2026,m=9,days=[1,2,3,5,6,7],frozen=["2026-10-04"])),
 ("ручная норма с нулями", dict(y=2026,m=9,manual={"on":True,"k":0,"p":0,"f":0,"c":0})),
 ("без имени", dict(y=2026,m=9,name="")),
 ("прошлый месяц лучше", dict(y=2026,m=9,days=[1,2,3,4],prev=list(range(1,25)),py=2026,pm=8)),
]
BAD = ["NaN","undefined","Infinity","null","[object","function"]
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch()
        VP={"a":(390,844,"light"),"b":(360,560,"dark"),"c":(375,667,"light")}
        for vw,vh,theme in [VP[k] for k in sys.argv[1]]:
            ctx=await b.new_context(viewport={"width":vw,"height":vh},color_scheme=theme)
            pg=await ctx.new_page(); errs=[]
            pg.on("pageerror",lambda e: errs.append(str(e)))
            async def h(r):
                if "telegram.org" in r.request.url: await r.fulfill(status=200,content_type="application/javascript",body=TG); return
                if "googleapis" in r.request.url or "gstatic" in r.request.url: await r.abort(); return
                await r.continue_()
            await pg.route("**/*",h)
            await pg.goto("http://localhost:8765/?demo=1&lang=ru"); await pg.wait_for_timeout(1500)
            if theme=="dark": await pg.evaluate("__porsiya.state.settings.theme='dark'; document.documentElement.dataset.theme='dark'")
            fails=[]
            for sc in SC[int(sys.argv[2]):int(sys.argv[3])]:
                name,o=sc[0],dict(sc[1]); exp=sc[2] if len(sc)>2 else None
                o.pop("from_",None)
                errs.clear()
                await pg.evaluate(f"({BUILD})({json.dumps(o)})")
                isnull=await pg.evaluate(f"__porsiya.wrapData({o['y']},{o['m']})===null")
                if exp=="null":
                    if not isnull: fails.append((name,"expected null"))
                    continue
                if isnull: fails.append((name,"unexpected null")); continue
                await pg.evaluate(f"__porsiya.openWrap(__porsiya.wrapData({o['y']},{o['m']}))"); await pg.wait_for_timeout(400)
                n=await pg.evaluate("document.querySelectorAll('.wrap .wr-s').length")
                probs=[]
                for i in range(n):
                    await pg.wait_for_timeout(1700 if i in (0,n-1) else 1300)
                    r=await pg.evaluate("""(BAD)=>{const s=document.querySelector('.wrap .wr-s.on'); if(!s) return ['no active slide'];
                      const t=s.textContent, out=[]; BAD.forEach(b=>{ if(t.includes(b)) out.push('text has '+b); });
                      const W=innerWidth,H=innerHeight;
                      s.querySelectorAll('.wr-in *').forEach(e=>{ if(e.closest('svg') && e.tagName!=='svg') return; const st=getComputedStyle(e); if(st.display==='none'||st.visibility==='hidden') return; const r=e.getBoundingClientRect(); if(!r.width||!r.height) return;
                        if(r.right>W+1.5||r.left<-1.5||r.bottom>H+1.5) out.push('out of screen: '+(e.className.baseVal!=null?e.className.baseVal:e.className)+' '+e.tagName+' "'+(e.textContent||'').slice(0,30)+'" '+Math.round(r.left)+','+Math.round(r.top)+' '+Math.round(r.right)+'x'+Math.round(r.bottom)); });
                      const v=s.querySelector('.wr-vis'), bd=s.querySelector('.wr-body'), hd=s.querySelector('.wr-head');
                      if(v&&bd){ const a=v.firstElementChild&&v.firstElementChild.getBoundingClientRect(), b=bd.getBoundingClientRect(); if(a&&a.bottom>b.top+2) out.push('chart overlaps text '+Math.round(a.bottom)+'>'+Math.round(b.top)); }
                      if(hd&&bd){ const a=hd.getBoundingClientRect(), b=bd.getBoundingClientRect(); if(a.bottom>b.top+2) out.push('head overlaps list'); }
                      const tp=s.querySelector('.wr-top'); const first=s.querySelector('.wr-vis,.wr-head,.wr-body'); if(tp&&first){ const fe=(first.firstElementChild||first).getBoundingClientRect(); if(fe.top<tp.getBoundingClientRect().bottom-2) out.push('content under header'); }
                      return [...new Set(out)].slice(0,4);}""", BAD)
                    if r: probs.append((i,r))
                    if i<n-1: await pg.mouse.click(vw-40,vh//2)
                await pg.evaluate("document.querySelector('.wrap .wr-x')&&document.querySelector('.wrap .wr-x').click(); document.querySelector('#wr-close2')&&document.querySelector('#wr-close2').click()")
                await pg.wait_for_timeout(700)
                left=await pg.evaluate("document.querySelectorAll('.wrap').length")
                if probs or errs or left: fails.append((name,n,probs[:3],errs[:2],"wraps left "+str(left)))
                else: print(f"  ok {vw}x{vh} {theme}: {name} ({n} экранов)")
            print(f"=== {vw}x{vh} {theme} FAILS:", len(fails))
            for f in fails: print("   ", f)
            await ctx.close()
        await b.close()
asyncio.run(main())
