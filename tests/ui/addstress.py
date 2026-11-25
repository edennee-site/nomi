# Стресс добавления еды: битые/пустые/огромные файлы, двойные нажатия, закрытие и смена вкладок во время распознавания,
# быстрые повторы, текст и ручной ввод. Считаем записи в дневнике и ловим ошибки страницы.
import asyncio, json, sys
from playwright.async_api import async_playwright
TG=open("/home/claude/ptest/t5.py").read().split('TG_STUB="""')[1].split('"""')[0]
OK=json.dumps({"items":[{"name":"Гречка","category":"grain","grams":200,"kcal":220,"protein":8,"fat":2,"carbs":46},{"name":"Яйцо варёное","category":"egg","grams":110,"kcal":170,"protein":14,"fat":12,"carbs":1}]})
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch(); pg=await (await b.new_context(viewport={"width":390,"height":844},has_touch=True)).new_page()
    errs=[]; seen=[]; I=[]; delay={"s":1.5}
    pg.on("pageerror",lambda e: errs.append(str(e)[:160]))
    async def h(r):
      u=r.request.url
      if "telegram.org" in u: await r.fulfill(status=200,content_type="application/javascript",body=TG); return
      if "googleapis" in u or "gstatic" in u: await r.abort(); return
      if u.endswith("/recognize"):
        seen.append(1); await asyncio.sleep(delay["s"]); await r.fulfill(status=200,content_type="application/json",body=OK); return
      if "workers.dev" in u: await r.fulfill(status=200,content_type="application/json",body='{}'); return
      await r.continue_()
    await pg.route("**/*",h)
    await pg.goto("http://localhost:8765/?demo=1&lang=ru"); await pg.wait_for_timeout(1500)
    ev=pg.evaluate; W=pg.wait_for_timeout
    await ev("if(!Telegram.WebApp.initData) Telegram.WebApp.initData='x=1'; document.querySelectorAll('.celeb,.coach').forEach(e=>e.remove())")
    cnt=lambda: ev("(()=>{const S=__porsiya.state;const d=new Date(),k=d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');return (S.days[k]||[]).length})()")
    ok=lambda n,c,i="": (print("ok",n) if c else I.append(f"{n} {i}"))
    toast=lambda: ev("(document.querySelector('.toast')||{}).textContent||''")
    # 1. плохие файлы
    for f,exp in [("/tmp/broken.jpg","bad"),("/tmp/empty.jpg","bad"),("/tmp/text.jpg","bad"),("/tmp/huge.png","good"),("/tmp/pano.jpg","good")]:
      await ev("__porsiya.openAdd()"); await W(600)
      await pg.set_input_files("#f-gal",f); await W(2500 if "huge" in f else 900)
      has=await pg.query_selector("#pv img"); t=await toast()
      ok("файл "+f, (has and exp=="good") or (not has and exp=="bad" and "Не удалось" in t), f"img={bool(has)} toast={t!r}")
      if has:
        sz=await ev("(()=>{const i=document.querySelector('#pv img');return [i.naturalWidth,i.naturalHeight,i.src.length]})()")
        ok("сжато "+f, max(sz[:2])<=1024 and sz[2]<600000, sz)
      await ev("__porsiya.closeSheet && __porsiya.closeSheet()"); await pg.keyboard.press("Escape"); await W(500)
    # 2. фото: двойное «Распознать» = один запрос; двойное «Добавить» = одна порция записей
    n0=await cnt(); seen.clear()
    await ev("__porsiya.openAdd()"); await W(600); await pg.set_input_files("#f-gal","/home/claude/ptest/plate.jpg"); await W(900)
    await pg.click("#p-go"); await pg.click("#p-go", force=True, no_wait_after=True) if await pg.query_selector("#p-go") else None
    await W(2500); ok("двойное «Распознать» → 1 запрос", len(seen)==1, len(seen))
    await pg.click("#r-add"); 
    try: await pg.click("#r-add", timeout=300)
    except Exception: pass
    await W(1200); ok("двойное «Добавить» → 2 записи", await cnt()==n0+2, (n0, await cnt()))
    # 3. закрыть окно во время распознавания, потом открыть ручной ввод: результат не должен никуда влезть
    n0=await cnt(); delay["s"]=2
    await ev("__porsiya.openAdd()"); await W(600); await pg.set_input_files("#f-gal","/home/claude/ptest/plate.jpg"); await W(900)
    await pg.click("#p-go"); await W(300); await pg.keyboard.press("Escape"); await ev("Telegram.WebApp.BackButton._f && Telegram.WebApp.BackButton._f()"); await W(400)
    await ev("__porsiya.openAdd()"); await W(500); await pg.click("#h-man"); await W(2600)
    ok("закрыли во время распознавания: ручной ввод цел", await pg.query_selector("#m-k") is not None and await pg.query_selector("#r-add") is None)
    ok("закрыли во время распознавания: записи не добавились", await cnt()==n0)
    await ev("Telegram.WebApp.BackButton._f && Telegram.WebApp.BackButton._f()"); await W(300); await ev("Telegram.WebApp.BackButton._f && Telegram.WebApp.BackButton._f()"); await W(500)
    # 4. «Другое фото» во время распознавания
    await ev("__porsiya.openAdd()"); await W(600); await pg.set_input_files("#f-gal","/home/claude/ptest/plate.jpg"); await W(900)
    await pg.click("#p-go"); await W(300); await pg.click("#p-retake"); await W(2400)
    ok("«Другое фото» во время распознавания: результата нет", await pg.query_selector("#r-add") is None)
    # 5. новое фото во время распознавания старого
    await pg.set_input_files("#f-gal","/tmp/pano.jpg"); await W(900); await pg.click("#p-go"); await W(300)
    await pg.set_input_files("#f-gal","/home/claude/ptest/plate.jpg"); await W(2500)
    st=await ev("[!!document.querySelector('#r-add'), !!document.querySelector('#p-go')]")
    ok("новое фото во время распознавания: старый результат не прилип", st==[False,True], st)
    await ev("Telegram.WebApp.BackButton._f && Telegram.WebApp.BackButton._f()"); await W(300); await ev("Telegram.WebApp.BackButton._f && Telegram.WebApp.BackButton._f()"); await W(500)
    # 6. текст: двойное «Посчитать»
    seen.clear(); delay["s"]=1
    await ev("__porsiya.openAdd()"); await W(600); await pg.click("#h-txt"); await W(600)
    await pg.fill("#t-in","гречка 200 г, 2 яйца")
    btn=await pg.query_selector("#sh-foot .btn"); await btn.click()
    try: await btn.click(timeout=300)
    except Exception: pass
    await W(2000); ok("текст: двойное нажатие → 1 запрос", len(seen)==1, len(seen))
    n0=await cnt(); await pg.click("#r-add"); await W(1200); ok("текст: добавлено 2", await cnt()==n0+2, (n0,await cnt()))
    # 7. ручной ввод: двойное «Добавить»
    n0=await cnt(); await ev("__porsiya.openAdd()"); await W(600); await pg.click("#h-man"); await W(600)
    await pg.fill("#m-n","Тестовый суп"); await pg.fill("#m-k","250")
    btn=await pg.query_selector("#sh-foot .btn"); await btn.click()
    try: await btn.click(timeout=300)
    except Exception: pass
    await W(1200); ok("ручной: двойное нажатие → 1 запись", await cnt()==n0+1, (n0,await cnt()))
    # 7б. минус и огромные числа в ручном вводе
    await ev("__porsiya.openAdd()"); await W(600); await pg.click("#h-man"); await W(600)
    await pg.fill("#m-n","Минус"); await pg.fill("#m-k","-50"); await pg.fill("#m-p","1e9"); await W(300)
    ft=await pg.inner_text("#sh-foot"); ok("ручной: минус не принимается", "−" not in ft and "-" not in ft, ft)
    await ev("Telegram.WebApp.BackButton._f && Telegram.WebApp.BackButton._f()"); await W(300); await ev("Telegram.WebApp.BackButton._f && Telegram.WebApp.BackButton._f()"); await W(500)
    # 8. быстрые переключения вкладок при открытом распознавании
    await ev("__porsiya.openAdd()"); await W(600); await pg.set_input_files("#f-gal","/home/claude/ptest/plate.jpg"); await W(900); await pg.click("#p-go")
    for t in ["history","calendar","profile","today"]*2: await ev(f"document.querySelector('.tab[data-tab={t}]').click()"); await W(60)
    await W(2200)
    # 9. правка записи: порция ×2 через ввод, смена приёма пищи; удаление и отмена
    await ev("document.querySelectorAll('.sheet.open').length && Telegram.WebApp.BackButton._f && Telegram.WebApp.BackButton._f()"); await W(500)
    await ev("__porsiya.show('today')"); await W(500)
    e0=await ev("(()=>{const S=__porsiya.state,k=Object.keys(S.days).sort().pop(),e=S.days[k].find(x=>x.g>0);return e&&{id:e.id,k:e.k,g:e.g,meal:e.meal,day:k}})()")
    await ev(f"__porsiya.editEntry('{e0['id']}')"); await W(700)
    await pg.click('[data-step="g"] .val'); await W(200); await pg.keyboard.press("Control+A"); await pg.keyboard.type(str(e0['g']*2)); await pg.keyboard.press("Enter"); await W(300)
    newMeal="d" if e0["meal"]!="d" else "b"
    await ev(f"(()=>{{const b=document.querySelector('#pe-meal');b&&b.click()}})()"); await W(400)
    await ev(f"(()=>{{const x=document.querySelector('[data-meal=\"{newMeal}\"]');x&&x.click()}})()"); await W(300)
    await pg.click("#pe-save"); await W(800)
    e1=await ev(f"(()=>{{const S=__porsiya.state;for(const k in S.days){{const e=S.days[k].find(x=>x.id==='{e0['id']}');if(e)return {{k:e.k,g:e.g,meal:e.meal}}}}}})()")
    ok("правка: граммы ×2 → ккал ×2", e1 and e1["g"]==min(3000,e0["g"]*2) and abs(e1["k"]-e0["k"]*e1["g"]/e0["g"])<=1, (e0,e1))
    n0=await ev(f"__porsiya.state.days['{e0['day']}'].length")
    await ev(f"__porsiya.editEntry('{e0['id']}')"); await W(700); await pg.click("#pe-del"); await W(900)
    n1=await ev(f"(__porsiya.state.days['{e0['day']}']||[]).length")
    ok("удаление", n1==n0-1, (n0,n1))
    await ev("(()=>{const t=document.querySelector('.toast button, .toast .t-undo, #t-undo');t&&t.click()})()"); await W(700)
    n2=await ev(f"(__porsiya.state.days['{e0['day']}']||[]).length")
    ok("отмена удаления", n2==n0, (n0,n2))
    await ev(f"__porsiya.editEntry('{e0['id']}')"); await W(700); await pg.click("#pe-del"); await W(900)
    await ev("(()=>{const t=document.querySelector('#t-undo');if(t){t.click();t.click();t.click()}})()"); await W(700)
    n3=await ev(f"(__porsiya.state.days['{e0['day']}']||[]).length")
    ok("тройное «Отменить» → одна запись", n3==n0, (n0,n3))
    print("errs", errs); print("ISSUES", I or "none")
    await b.close()
asyncio.run(main())
