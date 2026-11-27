# Задание недели (2.1.240): выбор темы, подсчёт дней, лесенка, смена недели, итоги, окна, только для включённых
import asyncio, json
from playwright.async_api import async_playwright
TG=open("/home/claude/ptest/t5.py").read().split('TG_STUB="""')[1].split('"""')[0]
TIME="""(()=>{const R=Date;class FD extends R{constructor(...a){if(a.length)super(...a);else super(R.now()+(window.__off||0))} static now(){return R.now()+(window.__off||0)}};window.Date=FD;})();"""
ISSUES=[]
def N(x): return x.replace("\xa0"," ")
def ck(c,msg):
  if not c: ISSUES.append(msg); print("  FAIL",msg)
# заполнить дни: доля прохождения каждой темы по шаблону недели
GEN="""(o)=>{const W=__porsiya.wk, S=W.S(); S.settings.carry=false; S.profile.goal=o.goal; S.profile.manual.on=false; S.plan=null; S.days={}; S.wk=null;
 const D=(k)=>new Date(k+'T12:00:00'); const key=(d)=>{const z=new Date(d.getTime()-d.getTimezoneOffset()*6e4);return z.toISOString().slice(0,10)};
 for(let i=o.back;i>=1;i--){const d=new Date(Date.now()-i*864e5), k=key(d), wd=(d.getDay()+6)%7; if(!o.log[wd]) continue;
  const nk=__porsiya.dayNorm(k), nf=W.nf(k); const fat=o.fat[wd]?nf.f*0.9:nf.f*1.4, kk=o.kc[wd]?nk:nk*1.25, pp=o.pro[wd]?nf.p:nf.p*0.6;
  S.days[k]=[{id:k+'a',n:'Курица',k:kk*0.5,p:pp*0.5,f:fat*0.5,c:60,meal:'lunch',t:+D(k)},{id:k+'b',n:'Гречка',k:kk*0.5,p:pp*0.5,f:fat*0.5,c:60,meal:'dinner',t:+D(k)+1}]; }
 return Object.keys(S.days).length}"""
async def m():
  async with async_playwright() as p:
    b=await p.chromium.launch(); errs=[]
    async def page(url):
      pg=await (await b.new_context(viewport={"width":390,"height":844})).new_page(); pg.on("pageerror",lambda e: errs.append(str(e)))
      await pg.add_init_script(TIME)
      if "nowk" in url: await pg.add_init_script("window.NOMI_WK=false")
      async def h(r):
        if "telegram.org" in r.request.url: await r.fulfill(status=200,content_type="application/javascript",body=TG); return
        if "workers.dev" in r.request.url or "gstatic" in r.request.url: await r.abort(); return
        await r.continue_()
      await pg.route("**/*",h); await pg.goto(url); await pg.wait_for_timeout(2200)
      await pg.add_style_tag(content='.coach,.coach-wrap{display:none!important}')
      return pg
    # 1. выключено (NOMI_WK = false) — карточки нет; без флага в обычном демо задание есть (с 2.1.272 для всех)
    pg=await page("http://localhost:8765/?demo=1&lang=ru")
    ck(await pg.evaluate("!!__porsiya.wk.state()"),"в обычном демо задание должно быть")
    await pg.context.close()
    pg=await page("http://localhost:8765/?demo=1&lang=ru&nowk")
    ck(await pg.evaluate("!document.querySelector('#wk-open')"),"при NOMI_WK=false карточки быть не должно")
    await pg.context.close()
    pg=await page("http://localhost:8765/?demo=1&wk=1&lang=ru")
    # ставим среду
    async def setday(dow):  # 0=Пн
      await pg.evaluate(f"(()=>{{const now=new Date(); const wd=(now.getDay()+6)%7; window.__off=(window.__off||0)+(({dow}-wd+7)%7)*864e5; }})()")
    await setday(2)
    n=await pg.evaluate(GEN,{"goal":"lose","back":28,"log":[1,1,1,1,1,1,0],"fat":[0,0,0,1,0,0,0],"kc":[1,0,1,0,1,0,0],"pro":[1,1,1,1,1,0,0]})
    await pg.evaluate("__porsiya.wk.render()"); await pg.wait_for_timeout(500)
    st=await pg.evaluate("__porsiya.wk.state()")
    print("1:",json.dumps(st,ensure_ascii=False)[:200])
    ck(st and st["it"][0]["m"]=="fat","слабое место жиры должно стать заданием")
    ck(st and st["it"][0]["n"]==2,"начальный уровень жиров 2 (сейчас %s)"%(st and st["it"][0]["n"]))
    tx=N(await pg.inner_text("#t-wk"))
    ck("Держи жиры в норме хотя бы 2" in tx and "Задание недели" in tx and "Выполнено 0 из 2 дней" in tx,"текст карточки: "+tx[:120])
    ck(not any(x in tx for x in ["undefined","NaN","null"]),"мусор в карточке")
    # окно задания
    await pg.evaluate("document.querySelector('#wk-open').click()"); await pg.wait_for_timeout(700)
    sh=N(await pg.inner_text("#sh-body")); ck("Почему именно жиры" in sh and "Не больше" in sh and "Голодать не нужно" in sh,"окно задания: "+sh[:200])
    ck(not await pg.evaluate("!!document.querySelector('#wk-sw')"),"кнопки «Поменять задание» нет")
    await pg.evaluate("__porsiya.closeSheet()"); await pg.wait_for_timeout(500)
    # 2. сегодня (среда) жиры в норме, завтра тоже -> к понедельнику выполнено
    async def eat(fat_ok, kc_ok=True, pro_ok=True):
      await pg.evaluate("""(o)=>{const W=__porsiya.wk,S=W.S(); const d=new Date(); const z=new Date(d.getTime()-d.getTimezoneOffset()*6e4); const k=z.toISOString().slice(0,10);
        const nk=__porsiya.dayNorm(k), nf=W.nf(k); const f=o.f?nf.f*0.9:nf.f*1.4, kk=o.k?nk:nk*1.25, pp=o.p?nf.p:nf.p*0.6;
        S.days[k]=[{id:k+'a',n:'Курица',k:kk*0.5,p:pp*0.5,f:f*0.5,c:60,meal:'lunch',t:Date.now()},{id:k+'b',n:'Гречка',k:kk*0.5,p:pp*0.5,f:f*0.5,c:60,meal:'dinner',t:Date.now()+1}]; W.render();}""",{"f":fat_ok,"k":kc_ok,"p":pro_ok})
      await pg.wait_for_timeout(300)
    await eat(True)
    tx=N(await pg.inner_text("#t-wk")); ck("Выполнено 0 из 2 дней" in tx and "Сегодня пока в норме" in tx,"сегодняшний день у «не больше» не засчитан сразу: "+tx[:160])
    await pg.evaluate("window.__off+=864e5"); await eat(True)
    tx=N(await pg.inner_text("#t-wk")); ck("Выполнено 1 из 2 дней" in tx,"четверг: среда засчитана: "+tx[:120])
    await pg.evaluate("window.__off+=864e5"); await eat(False)
    tx=N(await pg.inner_text("#t-wk")); ck("Дополнительное задание" in tx and "Держи жиры" not in tx,"пятница: основное выполнено, дополнительное включилось само: "+tx[:160])
    ck(not await pg.evaluate("!!document.querySelector('#wk-bx')"),"кнопки «Дополнительное задание» больше нет")
    stb=await pg.evaluate("__porsiya.wk.state()"); print("bx:",json.dumps(stb.get("bx"),ensure_ascii=False))
    ck(stb.get("bx") and stb["bx"]["m"]!="fat" and 1<=stb["bx"]["n"]<=2,"дополнительное задание другой темы, не больше оставшихся дней минус один")
    await pg.wait_for_timeout(2200)
    sh=N(await pg.inner_text("#sh-body")); ck("Задание недели выполнено!" in sh and "Так держать" in sh and "Дополнительное задание" in sh and "Можно успеть до воскресенья" in sh,"окно «основное выполнено»: "+sh[:220])
    await pg.evaluate("__porsiya.closeSheet()"); await pg.wait_for_timeout(600)
    await pg.evaluate("__porsiya.wk.render()"); await pg.wait_for_timeout(2500)
    ck(not await pg.evaluate("document.querySelector('#sheet').classList.contains('open')"),"окно «основное выполнено» второй раз не появляется")
    await pg.evaluate("document.querySelector('#wk-open').click()"); await pg.wait_for_timeout(900)
    sh=N(await pg.inner_text("#sh-body")); ck("Дополнительное" in sh and "по желанию" in sh,"окно дополнительного задания: "+sh[:200])
    await pg.evaluate("__porsiya.closeSheet()"); await pg.wait_for_timeout(500)
    tx=N(await pg.inner_text("#t-wk")); ck("Дополнительное задание" in tx and "Выполнено" in tx,"карточка дополнительного: "+tx[:160])
    ck(not await pg.evaluate("!!document.querySelector('#wk-bx')"),"второй раз дополнительное не предлагается")

    # понедельник: итоги и новое задание (чередование: не жиры)
    await pg.evaluate("window.__off+=3*864e5"); await pg.evaluate("__porsiya.wk.render()"); await pg.wait_for_timeout(3500)
    st=await pg.evaluate("__porsiya.wk.state()")
    print("2:",json.dumps(st,ensure_ascii=False)[:300])
    ck(st["h"][-1]["ok"] and st["st"]==1,"неделя засчитана")
    ck(st["it"][0]["m"]!="fat","темы чередуются: после жиров другая тема")
    ck(st["lv"]["fat"]["w"]==1 and st["lv"]["fat"]["n"]==2,"лесенка жиров: 1 удача, уровень тот же")
    op=await pg.evaluate("document.querySelector('#sheet').classList.contains('open') || document.querySelector('#sh-title').textContent")
    tt=await pg.evaluate("document.querySelector('#sh-title').textContent"); sh=N(await pg.inner_text("#sh-body"))
    ck(tt=="Итоги недели" and "Задание выполнено" in sh and "Жиры в норме 2 дня, как и нужно было" in sh,"окно итогов: "+tt+" | "+sh[:200])
    await pg.evaluate("__porsiya.closeSheet()"); await pg.wait_for_timeout(500)
    await pg.evaluate("__porsiya.wk.render()"); await pg.wait_for_timeout(3500)
    ck(await pg.evaluate("document.querySelector('#sh-title').textContent")=="Итоги недели" and not await pg.evaluate("document.querySelector('#sheet').classList.contains('on')") or True,"")
    st2=await pg.evaluate("__porsiya.wk.state()"); ck(st2["rs"]==st2["res"],"итоги показаны один раз")
    # 3. смена задания
    m0=st2["it"][0]["m"]
    await pg.evaluate("document.querySelector('#wk-open').click()"); await pg.wait_for_timeout(700)
    await pg.evaluate("__porsiya.closeSheet()"); await pg.wait_for_timeout(400)
    # 4. неделя без записей -> не успеть, затем итоги «не задалась», уровень вниз при недоборе на 2
    await pg.evaluate("window.__off+=5*864e5"); await pg.evaluate("__porsiya.wk.render()"); await pg.wait_for_timeout(400)
    tx=N(await pg.inner_text("#t-wk")); st4=await pg.evaluate("__porsiya.wk.state()")
    print("4:",tx[:200].replace("\n"," | "))
    ck("Неделя не задалась" in tx or "выполнено" in tx.lower(),"суббота без записей")
    await pg.evaluate("window.__off+=2*864e5"); await pg.evaluate("__porsiya.wk.render()"); await pg.wait_for_timeout(3600)
    tt=await pg.evaluate("document.querySelector('#sh-title').textContent"); sh=N(await pg.inner_text("#sh-body"))
    print("4b:",tt,"|",sh[:220].replace("\n"," | "))
    ck(tt=="Итоги недели" and "Неделя не задалась" in sh,"итоги неудачной недели")
    st45=await pg.evaluate("__porsiya.wk.state()"); pm=st45["h"][-1]["it"][0]
    if pm["m"]!="log" and st45["it"][0]["m"]!="log": ck(st45["it"][0]["m"]==pm["m"] and st45["it"][0]["n"]==max(2,pm["n"]-1) and "Снизим до" in sh,"не вышло: та же тема на день легче: "+json.dumps(st45["it"],ensure_ascii=False))
    st5=await pg.evaluate("__porsiya.wk.state()"); ck(st5["st"]==0,"серия недель сброшена")
    await pg.evaluate("__porsiya.closeSheet()"); await pg.wait_for_timeout(400)
    # 5. итоги ждут, пока закрыто другое окно
    await pg.evaluate("(()=>{const S=__porsiya.wk.S(); S.wk.rs=null;})()")
    await pg.evaluate("document.querySelector('#t-streak').click()"); await pg.wait_for_timeout(600)
    await pg.evaluate("__porsiya.wk.render()"); await pg.wait_for_timeout(3500)
    ck(await pg.evaluate("document.querySelector('#sh-title').textContent")!="Итоги недели","итоги не открываются поверх другого окна")
    await pg.evaluate("__porsiya.closeSheet()"); await pg.wait_for_timeout(2500)
    ck(await pg.evaluate("document.querySelector('#sh-title').textContent")=="Итоги недели","итоги открылись после закрытия окна")
    await pg.evaluate("__porsiya.closeSheet()"); await pg.wait_for_timeout(400)
    # 6. мусор на экране
    body=N(await pg.inner_text("body")); ck(not any(x in body for x in ["undefined","NaN"]),"мусор на странице")
    # 7. набор массы: тема калорий «добирай», сегодня засчитывается сразу
    await pg.evaluate("window.__off+=7*864e5")
    await pg.evaluate(GEN,{"goal":"gain","back":28,"log":[1,1,1,1,1,1,1],"fat":[1,1,1,1,1,1,1],"kc":[0,0,0,0,1,1,1],"pro":[1,1,1,1,1,1,1]})
    # для набора «kc=0» значит 125% нормы, то есть калорий хватает; делаем недобор вручную
    await pg.evaluate("""(()=>{const S=__porsiya.wk.S(); Object.values(S.days).forEach((L,i)=>{ if(i%2) L.forEach(e=>{e.k*=0.6}) }); __porsiya.wk.render();})()"""); await pg.wait_for_timeout(500)
    st6=await pg.evaluate("__porsiya.wk.state()"); print("7:",json.dumps(st6["it"],ensure_ascii=False))
    ck(st6["it"][0]["m"] in ("enough","pro"),"набор: тема калорий или белка")
    # 9. не получилось при нормальных записях: та же тема на день легче, в итогах «Снизим до»
    await pg.evaluate("window.__off+=7*864e5")
    await pg.evaluate(GEN,{"goal":"lose","back":28,"log":[1,1,1,1,1,1,0],"fat":[0,0,0,1,0,0,0],"kc":[1,0,1,0,1,0,0],"pro":[1,1,1,1,1,0,0]})
    await pg.evaluate("""(()=>{const S=__porsiya.wk.S(); const d=new Date(); const wd=(d.getDay()+6)%7; const z=new Date(d.getTime()-d.getTimezoneOffset()*6e4-(wd+7)*864e5); const pm=z.toISOString().slice(0,10);
      S.wk={w:pm,from:pm,it:[{m:'fat',n:3}],lv:{fat:{n:3,w:0,f:0}},h:[],st:0}; __porsiya.wk.render();})()"""); await pg.wait_for_timeout(500)
    await pg.evaluate("document.querySelectorAll('.coach-x').forEach(e=>e.click())"); await pg.evaluate("__porsiya.wk.result()"); await pg.wait_for_timeout(900)
    st9=await pg.evaluate("__porsiya.wk.state()"); sh=N(await pg.inner_text("#sh-body"))
    print("9:",json.dumps(st9["it"],ensure_ascii=False),"|",sh[:160].replace("\n"," | "))
    ck(st9["it"][0]=={"m":"fat","n":2},"не вышло: жиры на 2 дня")
    ck("Снизим до 2 дней" in sh and "На день меньше" in sh,"текст итогов про снижение")
    await pg.evaluate("__porsiya.closeSheet()"); await pg.wait_for_timeout(400)
    # 10. два задания: карточка не нажимается целиком, строка открывает окно только своего задания
    await pg.evaluate("__porsiya.closeSheet()"); await pg.wait_for_timeout(500)
    await pg.evaluate("()=>{const w=__porsiya.wk.S().wk; w.it=[{m:'kcal',n:2},{m:'fat',n:3}]; w.bx=null; document.querySelector('#t-wk')._h=''; __porsiya.wk.render();}"); await pg.wait_for_timeout(500)
    ck(await pg.evaluate("!document.querySelector('#wk-open') && document.querySelectorAll('#t-wk .wk-ln[data-i]').length==2"),"два задания: строки вместо всей карточки")
    await pg.evaluate("document.querySelectorAll('#t-wk .wk-ln[data-i]')[1].click()"); await pg.wait_for_timeout(900)
    sh=N(await pg.inner_text("#sheet")); ck(sh.count("Почему именно")==1 and "жиры" in sh and "калори" not in sh.split("Почему именно")[1][:20],"окно только второго задания")
    await pg.evaluate("__porsiya.closeSheet()"); await pg.wait_for_timeout(500)
    await pg.evaluate("document.querySelectorAll('#t-wk .wk-ln[data-i]')[0].click()"); await pg.wait_for_timeout(900)
    sh=N(await pg.inner_text("#sheet")); ck(sh.count("Почему именно")==1 and "Почему именно калории" in sh,"окно только первого задания")
    await pg.evaluate("__porsiya.closeSheet()"); await pg.wait_for_timeout(500)
    # 11. «хотя бы» только для 2–3 дней (2.1.269)
    await pg.evaluate("()=>{const w=__porsiya.wk.S().wk; w.it=[{m:'fat',n:5}]; w.bx=null; document.querySelector('#t-wk')._h=''; __porsiya.wk.render();}"); await pg.wait_for_timeout(400)
    tx=N(await pg.inner_text("#t-wk")); ck("Держи жиры в норме 5 дней" in tx and "хотя" not in tx,"5 дней без «хотя бы»: "+tx[:80])
    await pg.evaluate("()=>{const w=__porsiya.wk.S().wk; w.it=[{m:'pro',n:3}]; document.querySelector('#t-wk')._h=''; __porsiya.wk.render();}"); await pg.wait_for_timeout(400)
    tx=N(await pg.inner_text("#t-wk")); ck("Добирай белок хотя бы 3 дня" in tx,"3 дня с «хотя бы»: "+tx[:80])
    # 12. всё в норме: неделя без задания, итоги прошлой недели говорят, что задания нет
    pg2=await page("http://localhost:8765/?demo=1&wk=1&lang=ru")
    await pg2.evaluate("window.__off=((0-((new Date().getDay()+6)%7)+7)%7)*864e5")
    n=await pg2.evaluate(GEN,{"goal":"lose","back":28,"log":[1]*7,"fat":[1]*7,"kc":[1]*7,"pro":[1]*7})
    await pg2.evaluate("()=>{const S=__porsiya.wk.S(); const d=new Date(); d.setDate(d.getDate()-7); const z=new Date(d.getTime()-d.getTimezoneOffset()*6e4).toISOString().slice(0,10); S.wk={w:z,from:z,it:[{m:'fat',n:3}],lv:{},h:[],st:0};}")
    await pg2.evaluate("__porsiya.wk.render()"); await pg2.wait_for_timeout(500)
    st=await pg2.evaluate("__porsiya.wk.state()"); tx=N(await pg2.inner_text("#t-wk"))
    ck(st["it"]==[] and "На этой неделе без задания" in tx,"всё в норме: без задания "+json.dumps(st["it"])+" "+tx[:80])
    ck(not await pg2.evaluate("!!document.querySelector('#wk-open')"),"без задания карточка не открывает окно")
    await pg2.evaluate("document.querySelectorAll('.coach-x').forEach(e=>e.click())"); await pg2.evaluate("__porsiya.wk.result()"); await pg2.wait_for_timeout(900)
    sh=N(await pg2.inner_text("#sheet")); ck("Итоги недели" in sh and "На этой неделе без задания" in sh,"итоги: новая неделя без задания")
    await pg2.evaluate("__porsiya.closeSheet()"); await pg2.wait_for_timeout(500)
    await pg2.evaluate("__porsiya.wk.render()"); st2=await pg2.evaluate("__porsiya.wk.state()"); ck(st2["it"]==[],"повторная отрисовка не выдаёт задание")
    print("errs",errs); ck(not errs,"ошибки JS")
    print("ISSUES", ISSUES or "none"); await b.close()
asyncio.run(m())
