# Штрихкод целиком: строка в окне, живая камера (подставное видео), база Open Food Facts (подмена ответов), порция, запись,
# повтор из памяти без интернета, «нет в базе» → фото этикетки → запись, нет пищевой ценности, сбой сети, ввод цифр, камера запрещена, выключение камеры
import asyncio, json, sys
from playwright.async_api import async_playwright
TG=open("/home/claude/ptest/t5.py").read().split('TG_STUB="""')[1].split('"""')[0]
FOUND="4600699501381"; NF="5900000000015"
OFF={FOUND:{"code":FOUND,"status":1,"product":{"product_name":"Oat flakes","product_name_ru":"Хлопья овсяные","nutriments":{"energy-kcal_100g":352,"proteins_100g":12.3,"fat_100g":6.1,"carbohydrates_100g":61.8},"product_quantity":"400","serving_quantity":40}},
  "4607000000007":{"code":"4607000000007","status":1,"product":{"product_name":"Сок яблочный","nutriments":{}}},
  "4600000002705":{"code":"4600000002705","status":1,"product":{"product_name":"Тунец консервированный","nutriments":{"energy-kcal_100g":96,"proteins_100g":22,"fat_100g":1,"carbohydrates_100g":0},"product_quantity":270}},
  "4600000002712":{"code":"4600000002712","status":1,"product":{"product_name":"Фасоль в томате","nutriments":{"energy-kcal_100g":90,"proteins_100g":5,"fat_100g":0.5,"carbohydrates_100g":14},"quantity":"270 г"}},
  "4006381333931":{"code":"4006381333931","status":1,"product":{"product_name":"Kekse","nutriments":{"energy-kj_100g":2000,"proteins_100g":"6,5","fat_100g":20,"carbohydrates_100g":60}}}}
LABEL=json.dumps({"items":[{"name":"Протеиновый батончик","category":"sweet","grams":100,"kcal":380,"protein":30,"fat":12,"carbohydrates":40,"carbs":40,"pack":60,"serving":0}]})
I=[]; ok=lambda n,c,i="": (print("ok",n) if c else I.append(f"{n} {i}"))
async def run(video, steps, perm=True):
  async with async_playwright() as p:
    b=await p.chromium.launch(args=["--use-fake-device-for-media-stream","--use-fake-ui-for-media-stream",f"--use-file-for-fake-video-capture={video}"])
    ctx=await b.new_context(viewport={"width":390,"height":844},device_scale_factor=2,permissions=["camera"] if perm else [])
    pg=await ctx.new_page(); errs=[]
    if not perm: await pg.add_init_script("navigator.mediaDevices.getUserMedia=()=>Promise.reject(new DOMException('denied','NotAllowedError'))")
    net={"off":[],"rec":[]}; mode={"off":"ok","rec":LABEL}
    pg.on("pageerror",lambda e: errs.append(str(e.stack)[:300]))
    async def h(r):
      u=r.request.url
      if "telegram.org" in u: await r.fulfill(status=200,content_type="application/javascript",body=TG); return
      if "googleapis" in u or "gstatic" in u: await r.abort(); return
      if "openfoodfacts.org" in u:
        code=u.split("/product/")[1].split(".json")[0]; net["off"].append(code)
        if mode["off"]=="down": await r.abort(); return
        if mode["off"]=="slow": await asyncio.sleep(12)
        if code in OFF: await r.fulfill(status=200,content_type="application/json",headers={"Access-Control-Allow-Origin":"*"},body=json.dumps(OFF[code])); return
        await r.fulfill(status=404,content_type="application/json",headers={"Access-Control-Allow-Origin":"*"},body=json.dumps({"code":code,"status":0,"status_verbose":"product not found"})); return
      if u.endswith("/recognize"): net["rec"].append(json.loads(r.request.post_data)); await asyncio.sleep(2.5 if mode.get("slow") else 0.6); await r.fulfill(status=200,content_type="application/json",body=mode["rec"]); return
      if "workers.dev" in u: await r.fulfill(status=200,content_type="application/json",body='{}'); return
      await r.continue_()
    await pg.route("**/*",h)
    await pg.goto("http://localhost:8765/?demo=1&lang=ru"); await pg.wait_for_timeout(2500)
    await pg.evaluate("if(!Telegram.WebApp.initData) Telegram.WebApp.initData='x=1'; document.querySelectorAll('.celeb,.coach').forEach(e=>e.remove())")
    await steps(pg, net, mode)
    ok("без ошибок страницы", not errs, errs)
    await b.close()
ents=lambda pg: pg.evaluate("(()=>{const S=__porsiya.state;const d=new Date(),k=d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');return (S.days[k]||[]).map(e=>[e.n,e.g,e.k,e.p,e.src])})()")
live=lambda pg: pg.evaluate("[...document.querySelectorAll('video')].some(v=>v.srcObject&&v.srcObject.getTracks().some(t=>t.readyState==='live'))")
async def body(pg): return (await pg.inner_text("#sh-body"))+" "+(await pg.evaluate("(document.querySelector('#po-n')||{}).value||''"))
async def open_bar(pg):
  await pg.evaluate("__porsiya.openAdd()"); await pg.wait_for_timeout(800)
  await pg.evaluate("document.querySelector('#h-bar').click()"); await pg.wait_for_timeout(300)
async def s_found(pg, net, mode):
  await pg.evaluate("__porsiya.openAdd()"); await pg.wait_for_timeout(800)
  order=await pg.evaluate("[...document.querySelectorAll('#sh-body .mrow')].map(e=>e.id)")
  ok("строка штрихкода первая среди способов, сразу под Nomi AI", order[0]=="h-bar", order)
  await pg.screenshot(path="/tmp/b_home.png")
  await pg.evaluate("document.querySelector('#h-bar').click()"); await pg.wait_for_timeout(500)
  await pg.screenshot(path="/tmp/b_scan.png")
  await pg.wait_for_selector(".portion", timeout=8000)
  await pg.wait_for_timeout(900)
  await pg.screenshot(path="/tmp/b_found.png")
  t=await body(pg)
  ok("нашёлся: название по-русски, источник, 352 ккал на 100 г", "Хлопья овсяные" in t and "Найдено по штрихкоду" in t and "352 ккал на 100 г" in t, t[:200])
  pre=await pg.evaluate("[...document.querySelectorAll('[data-pm]')].map(b=>b.textContent+':'+b.classList.contains('on'))")
  ok("пресеты 100 г / Порция (выбрана) / Упаковка", pre==["100 г:false","Порция:true","Упаковка:false"], pre)
  ok("камера выключена после прочтения", not await live(pg))
  await pg.evaluate("[...document.querySelectorAll('[data-pm]')][2].click()"); await pg.wait_for_timeout(400)
  k=await pg.inner_text("#po-k"); ok("упаковка 400 г = 1408 ккал", "".join(ch for ch in k if ch.isdigit())=="1408", k)
  await pg.evaluate("[...document.querySelectorAll('[data-pm]')][1].click()"); await pg.wait_for_timeout(300)
  await pg.click("#po-add"); await pg.wait_for_timeout(1200)
  e=await ents(pg); last=e[-1]
  ok("запись: 40 г, 141 ккал, src barcode", last[0]=="Хлопья овсяные" and last[1]==40 and last[2]==141 and last[4]=="barcode", e[-2:])
  # повтор: из памяти, без запроса в базу
  n0=len(net["off"]); mode["off"]="down"
  await open_bar(pg); await pg.wait_for_selector(".portion", timeout=8000)
  ok("второй раз из памяти, без интернета", len(net["off"])==n0, net["off"])
  # назад из порции: снова сканер, камера включается; закрытие окна гасит камеру
  await pg.evaluate("document.querySelector('#sh-back, .sh-back, [aria-label=Назад]').click()"); await pg.wait_for_timeout(1500)
  ok("назад из порции → снова сканер, тот же код сразу не открывается", await pg.query_selector("#bc-cam") is not None and await live(pg))
  await pg.wait_for_selector(".portion", timeout=8000); ok("через пару секунд тот же код снова читается", True)
  await pg.evaluate("document.querySelector('#sh-back, .sh-back, [aria-label=Назад]').click()"); await pg.wait_for_timeout(400)
  await pg.evaluate("document.querySelector('#scrim').click()"); await pg.wait_for_timeout(800)
  ok("закрыли окно → камера выключена", not await live(pg))
  # назад со сканера на главную окна тоже гасит камеру
  await pg.evaluate("localStorage.removeItem('porsiya.demo.bc');localStorage.removeItem('porsiya.v1.bc')"); mode["off"]="slow"
  await open_bar(pg); await pg.wait_for_timeout(700)
  await pg.evaluate("document.querySelector('#sh-back, .sh-back, [aria-label=Назад]').click()"); await pg.wait_for_timeout(13500)
  ok("назад во время поиска: окно не перепрыгнуло на порцию, камера выключена", await pg.query_selector(".portion") is None and not await live(pg))
async def s_nf(pg, net, mode):
  await open_bar(pg)
  await pg.wait_for_selector(".bc-nf", timeout=8000); await pg.wait_for_timeout(500)
  await pg.screenshot(path="/tmp/b_nf.png")
  t=await body(pg)
  ok("нет в базе: текст и номер", "Продукта нет в базе" in t and "5 900000 000015" in t, t)
  await pg.click("#bc-lab"); await pg.wait_for_timeout(1500)
  mode["slow"]=1; await pg.click(".cam-s"); await pg.wait_for_timeout(800)
  ttl=await pg.inner_text("#sh-title"); ok("экран фото этикетки называется «Этикетка»", ttl=="Этикетка", ttl)
  await pg.screenshot(path="/tmp/b_lab_wait.png")
  await pg.wait_for_selector(".portion", timeout=8000); await pg.wait_for_timeout(700)
  await pg.screenshot(path="/tmp/b_lab_found.png")
  ok("распознавание сразу, в режиме этикетки", len(net["rec"])==1 and net["rec"][0].get("label")==1, [{k:v for k,v in x.items() if k!="image"} for x in net["rec"]])
  t=await body(pg)
  ok("порция: с этикетки, 380 ккал на 100 г", "Перенесено с этикетки" in t and "380 ккал на 100 г" in t, t[:200])
  pre=await pg.evaluate("[...document.querySelectorAll('[data-pm]')].map(b=>b.textContent+':'+b.classList.contains('on'))")
  ok("пресеты 100 г / Упаковка (выбрана, 60 г)", pre==["100 г:false","Упаковка:true"], pre)
  await pg.click("#po-add"); await pg.wait_for_timeout(1200)
  e=await ents(pg); ok("запись 60 г, 228 ккал, src label", e[-1][1]==60 and e[-1][2]==228 and e[-1][4]=="label", e[-1])
  await open_bar(pg); await pg.wait_for_selector(".portion", timeout=8000)
  ok("тот же код второй раз: сразу из памяти, фото не тратится", len(net["rec"])==1)
  await pg.evaluate("document.querySelector('#scrim').click()"); await pg.wait_for_timeout(600)
  # не прочиталась этикетка
  await pg.evaluate("localStorage.removeItem('porsiya.demo.bc');localStorage.removeItem('porsiya.v1.bc')")
  mode["rec"]=json.dumps({"items":[]})
  await open_bar(pg); await pg.wait_for_selector(".bc-nf", timeout=8000)
  await pg.click("#bc-lab"); await pg.wait_for_timeout(1500); await pg.click(".cam-s"); await pg.wait_for_selector("#lb-re", timeout=8000)
  t=await pg.inner_text("#p-res"); ok("этикетка не прочиталась: понятная подсказка", "Не получилось прочитать этикетку" in t, t)
  await pg.screenshot(path="/tmp/b_lab_bad.png")
  await pg.evaluate("document.querySelector('#sh-back, .sh-back, [aria-label=Назад]').click()"); await pg.wait_for_timeout(700)
  ok("назад с этикетки → снова «нет в базе»", await pg.query_selector(".bc-nf") is not None)
  await pg.click("#bc-again"); await pg.wait_for_selector(".bc-nf", timeout=8000)
  ok("«Сканировать другой» снова включает камеру и читает код", "Продукта нет в базе" in await body(pg))
async def s_noperm(pg, net, mode):
  await open_bar(pg); await pg.wait_for_timeout(1500)
  t=await body(pg); ok("камеры нет: сообщение и ввод цифр", "Камера недоступна" in t, t[:120])
  await pg.screenshot(path="/tmp/b_nocam.png")
  # ручной ввод: неверный и верный, нет пищевой ценности, kJ и запятая, сбой сети
  ok("камеры нет: поле для цифр открыто сразу", await pg.evaluate("document.querySelector('#bc-man').classList.contains('open')") and await pg.query_selector("#bc-go") is not None)
  await pg.fill("#bc-in","123"); await pg.click("#bc-go"); await pg.wait_for_timeout(400)
  tst=await pg.evaluate("(document.querySelector('.toast')||{}).textContent||''"); ok("короткий код: подсказка", "13 или 8" in tst, tst)
  await pg.wait_for_timeout(900); await pg.fill("#bc-in","4607000000007"); await pg.click("#bc-go"); await pg.wait_for_selector(".bc-nf", timeout=5000)
  t=await body(pg); ok("без пищевой ценности: название и предложение снять этикетку", "В базе нет пищевой ценности" in t and "Сок яблочный" in t, t)
  await pg.click("#bc-again"); await pg.wait_for_timeout(900)
  await pg.fill("#bc-in","4006381333931"); await pg.keyboard.press("Enter"); await pg.wait_for_selector(".portion", timeout=5000)
  t=await body(pg); ok("кДж → ккал (2000 кДж = 478), запятая в белке", "478 ккал на 100 г" in t, t[:150])
  await pg.evaluate("document.querySelector('#sh-back, .sh-back, [aria-label=Назад]').click()"); await pg.wait_for_timeout(900)
  await pg.fill("#bc-in","4600000002705"); await pg.click("#bc-go"); await pg.wait_for_selector(".portion", timeout=5000); await pg.wait_for_timeout(700)
  g=await pg.inner_text('[data-step="g"] [data-v]'); ok("банка 270 г: по умолчанию вся банка", g.strip()=="270", g)
  await pg.evaluate("document.querySelector('#sh-back, .sh-back, [aria-label=Назад]').click()"); await pg.wait_for_timeout(900)
  await pg.fill("#bc-in","4600000002712"); await pg.click("#bc-go"); await pg.wait_for_selector(".portion", timeout=5000); await pg.wait_for_timeout(700)
  g=await pg.inner_text('[data-step="g"] [data-v]'); ok("вес только текстом «270 г»: тоже вся банка", g.strip()=="270", g)
  # старая запись в памяти (без веса упаковки) запрашивается заново
  await pg.evaluate("document.querySelector('#sh-back, .sh-back, [aria-label=Назад]').click()"); await pg.wait_for_timeout(900)
  await pg.evaluate("(()=>{const k=Object.keys(localStorage).find(k=>k.endsWith('.bc')); const a=JSON.parse(localStorage.getItem(k)); a['4600000002712']={n:'Фасоль в томате',k:90,p:5,f:0.5,c:14,pk:0,sv:0,src:'off',g:100,t:1}; localStorage.setItem(k,JSON.stringify(a));})()")
  n0=len(net["off"]); await pg.fill("#bc-in","4600000002712"); await pg.click("#bc-go"); await pg.wait_for_selector(".portion", timeout=5000); await pg.wait_for_timeout(700)
  g=await pg.inner_text('[data-step="g"] [data-v]'); ok("старая запись без веса: запрос заново, 270 г", g.strip()=="270" and len(net["off"])==n0+1, (g, net["off"][n0:]))
  await pg.evaluate("document.querySelector('#sh-back, .sh-back, [aria-label=Назад]').click()"); await pg.wait_for_timeout(900)
  mode["off"]="down"; await pg.wait_for_timeout(900)
  await pg.fill("#bc-in","4600000000015"); await pg.click("#bc-go"); await pg.wait_for_selector(".bc-nf", timeout=5000)
  t=await body(pg); ok("нет интернета: «Не удалось открыть базу» и повтор", "Не удалось открыть базу" in t and await pg.query_selector("#bc-retry") is not None, t)
  mode["off"]="ok"; await pg.wait_for_timeout(900); await pg.click("#bc-retry"); await pg.wait_for_function("!document.querySelector('.bc-nf .spin')", timeout=6000)
  t=await body(pg); ok("повтор: теперь «нет в базе»", "Продукта нет в базе" in t, t)
  await pg.wait_for_timeout(900); await pg.click("#bc-hand"); await pg.wait_for_timeout(600)
  ok("«Вручную» открывает ручной ввод", await pg.inner_text("#sh-title")=="Ввести вручную")
async def main():
  import sys
  if "only" not in sys.argv:
    await run("/tmp/bct/cam_found.y4m", s_found)
    await run("/tmp/bct/cam_nf.y4m", s_nf)
  await run("/tmp/bct/cam_nf.y4m", s_noperm, perm=False)
  print("ISSUES", I or "none")
asyncio.run(main())
