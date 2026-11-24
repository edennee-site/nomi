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

async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(); pg=await (await b.new_context(viewport={"width":390,"height":844})).new_page()
        async def h(r):
            if "telegram.org" in r.request.url: await r.fulfill(status=200,content_type="application/javascript",body=TG); return
            if "googleapis" in r.request.url or "gstatic" in r.request.url: await r.abort(); return
            await r.continue_()
        await pg.route("**/*",h)
        await pg.goto("http://localhost:8765/?demo=1&lang=en"); await pg.wait_for_timeout(1500)
        await pg.evaluate("NOMI_I18N.miss.clear()")
        for sc in SC+[(a[0]+' f',dict(a[1],sex='f'))+tuple(a[2:]) for a in SC]:
            o=dict(sc[1]); o.pop("from_",None)
            await pg.evaluate(f"({BUILD})({json.dumps(o)})")
            if await pg.evaluate(f"__porsiya.wrapData({o['y']},{o['m']})===null"): continue
            await pg.evaluate(f"__porsiya.openWrap(__porsiya.wrapData({o['y']},{o['m']}))"); await pg.wait_for_timeout(300)
            n=await pg.evaluate("document.querySelectorAll('.wrap .wr-s').length")
            for i in range(n):
                await pg.wait_for_timeout(250)
                if i<n-1: await pg.mouse.click(350,422)
            await pg.wait_for_timeout(300)
            await pg.evaluate(f"__porsiya.drawWrapCard ? __porsiya.drawWrapCard(__porsiya.wrapData({o['y']},{o['m']})) : 0")
            await pg.evaluate("document.querySelector('.wrap .wr-x')&&document.querySelector('.wrap .wr-x').click()"); await pg.wait_for_timeout(500)
        m=await pg.evaluate("[...NOMI_I18N.miss]")
        open("wrapmiss.txt","w").write("\n".join(sorted(m)))
        print(len(m))
        await b.close()
asyncio.run(main())

