# 2.1.431: задание недели не считает пропущенные и недописанные дни «недобором».
# Человек на наборе ест больше нормы 5 дней в неделю, а 2 дня не записывает → «Добирай норму калорий» выдаваться не должно.
import asyncio
from playwright.async_api import async_playwright
TG=open("/home/claude/ptest/t5.py").read().split('TG_STUB="""')[1].split('"""')[0]
JS=r"""(P)=>{
const W=__porsiya.wk, S=W.S();
S.settings.carry=false; S.profile.goal='gain'; S.profile.manual.on=false; S.plan=null; S.days={}; S.wk=null;
const key=(d)=>{const z=new Date(d.getTime()-d.getTimezoneOffset()*6e4);return z.toISOString().slice(0,10)};
const now=new Date(); now.setHours(12,0,0,0); const wd=(now.getDay()+6)%7; const mon=new Date(now.getTime()-wd*864e5);
for(let w=1; w<=3; w++) for(let d=0; d<7; d++){
  const day=new Date(mon.getTime()-(7*w)*864e5+d*864e5), k=key(day); if(d>=P.skipFrom) continue;
  const nk=__porsiya.dayNorm(k), nf=W.nf(k), kk=nk*(P.alt && d%2 ? P.alt : P.kr), f=nf.f*P.fr, p=nf.p*1.0, c=Math.max(0,(kk-p*4-f*9)/4);
  const parts = d===P.partialDay ? ['lunch'] : ['breakfast','lunch','dinner'];
  S.days[k]=parts.map((ml,i)=>({id:k+i, n:'Еда', meal:ml, t:+day+i*36e5, k:kk/parts.length*(d===P.partialDay?0.3:1), p:p/parts.length, f:f/parts.length, c:c/parts.length}));
}
W.sync(); return (S.wk.it||[]).map(x=>x.m);
}"""
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(); pg=await (await b.new_context(viewport={"width":390,"height":844})).new_page(); errs=[]; issues=[]
        pg.on("pageerror",lambda e: errs.append(str(e)))
        async def h(r):
            if "telegram.org" in r.request.url: await r.fulfill(status=200,content_type="application/javascript",body=TG); return
            if r.request.url.endswith(("/me","/sync","/log","/diary")): await r.fulfill(status=200,content_type="application/json",body='{}'); return
            await r.continue_()
        await pg.route("**/*",h)
        cases=[("перебор 5 дней, выходные не записаны", dict(kr=1.15, fr=1.4, skipFrom=5, partialDay=-1), lambda m: "enough" not in m),
               ("перебор 5 дней + один недописанный день", dict(kr=1.15, fr=1.4, skipFrom=6, partialDay=5), lambda m: "enough" not in m),
               ("правда недобор 80% в записанные дни", dict(kr=0.8, fr=1.0, skipFrom=5, partialDay=-1), lambda m: "enough" in m),
               ("перебор калорий, жиры в норме, выходные не записаны", dict(kr=1.15, fr=1.0, skipFrom=5, partialDay=-1), lambda m: "enough" not in m),
               ("всё записано: часть дней перебор, часть 92% нормы (зелёные)", dict(kr=1.15, alt=0.92, fr=1.0, skipFrom=7, partialDay=-1), lambda m: "enough" not in m),
               ("всё записано: половина дней 75% нормы", dict(kr=1.0, alt=0.75, fr=1.0, skipFrom=7, partialDay=-1), lambda m: "enough" in m),
               ("всё в норме, выходные не записаны", dict(kr=1.0, fr=1.0, skipFrom=5, partialDay=-1), lambda m: "enough" not in m)]
        for name, P, ok in cases:
            await pg.goto("http://localhost:8765/?demo=1&lang=ru"); await pg.wait_for_timeout(1200)
            m=await pg.evaluate(JS, P)
            print(name, "→", m)
            if not ok(m): issues.append(name)
        if errs: issues.append("ошибки: "+"; ".join(errs[:2]))
        print("ISSUES", issues or "none"); await b.close()
asyncio.run(main())
