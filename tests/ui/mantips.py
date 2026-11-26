# ручная норма: ни одного совета/карточки про цель, этапы, темп, пересчёт нормы, тренировки
import asyncio
from playwright.async_api import async_playwright
BADW=["этап","Этап","план","План","Поставь цель","Пора взвеситься","уточн","Уточн","Неделя на поддержании","Вес стоит","Сегодня тренировка","Опережаешь","Отстаёшь","Идёшь по плану","До цели","Половина","пересчита","Пересчита","Норму можно"]
MODES=["","gain","plateau","adapt","behind","stage","train","over","pause","plus"]
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(); errs=[]; bad=[]
        for m in MODES:
          for hour in [9,13,19,22]:
            ctx=await b.new_context(viewport={"width":390,"height":844}); pg=await ctx.new_page(); pg.on("pageerror",lambda e:errs.append(str(e)))
            await pg.clock.install(time=f"2026-11-26T{hour:02d}:30:00")
            await pg.goto(f"http://localhost:8765/?demo={m}&lang=ru" if m else "http://localhost:8765/?demo&lang=ru"); await pg.wait_for_timeout(1500)
            await pg.evaluate("document.querySelectorAll('.celeb').forEach(e=>e.remove()); const S=__porsiya.state; S.profile.manual.on=true; if(!S.profile.manual.k){S.profile.manual.k=2400;S.profile.manual.p=140;S.profile.manual.f=70;S.profile.manual.c=280}; __porsiya.save(); __porsiya.show('profile'); __porsiya.show('today')")
            await pg.wait_for_timeout(800)
            txt=await pg.evaluate("[...document.querySelectorAll('#t-goal,#t-smart,#t-ins,.insight,.tip,.coach')].map(e=>e.innerText).join(' | ')")
            tips=await pg.evaluate("(__porsiya.coachList()||[]).map(t=>t.t+': '+t.x).join(' | ')")
            all_=txt+" || "+tips
            hit=[w for w in BADW if w in all_]
            if hit: bad.append((m,hour,hit,all_[:300]))
            await ctx.close()
        for x in bad: print("BAD",x)
        print("BADN",len(bad),"ERRS",errs[:3]); await b.close()
asyncio.run(main())
