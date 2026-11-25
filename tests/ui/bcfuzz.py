# Штрихкод целиком: строка в окне, живая камера (подставное видео), база Open Food Facts (подмена ответов), порция, запись,
# повтор из памяти без интернета, «нет в базе» → фото этикетки → запись, нет пищевой ценности, сбой сети, ввод цифр, камера запрещена, выключение камеры
import asyncio, json, sys
from playwright.async_api import async_playwright
TG=open("/home/claude/ptest/t5.py").read().split('TG_STUB="""')[1].split('"""')[0]
FOUND="4600699501381"; NF="5900000000015"
OFF={FOUND:{"code":FOUND,"status":1,"product":{"product_name":"Oat flakes","product_name_ru":"Хлопья овсяные","nutriments":{"energy-kcal_100g":352,"proteins_100g":12.3,"fat_100g":6.1,"carbohydrates_100g":61.8},"product_quantity":"400","serving_quantity":40}},
  "4607000000003":{"code":"4607000000003","status":1,"product":{"product_name":"Сок яблочный","nutriments":{}}},
  "4600000002706":{"code":"4600000002706","status":1,"product":{"product_name":"Тунец консервированный","nutriments":{"energy-kcal_100g":96,"proteins_100g":22,"fat_100g":1,"carbohydrates_100g":0},"product_quantity":270}},
  "4600000002713":{"code":"4600000002713","status":1,"product":{"product_name":"Фасоль в томате","nutriments":{"energy-kcal_100g":90,"proteins_100g":5,"fat_100g":0.5,"carbohydrates_100g":14},"quantity":"270 г"}},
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

# ---- жёсткие случаи (bcfuzz) ----
def P(code, prod): OFF[code]={"code":code,"status":1,"product":prod}
P("4600000000015",{"product_name":"Peanut butter","nutriments":{"energy-kcal_serving":190,"proteins_serving":7,"fat_serving":16,"carbohydrates_serving":7},"serving_quantity":32})
P("4600000000022",{"product_name":"Вода","nutriments":{"energy-kcal_100g":0,"proteins_100g":0,"fat_100g":0,"carbohydrates_100g":0},"quantity":"1,5 л"})
P("4600000000039",{"product_name":"Рис","nutriments":{"energy-kcal_100g":340,"proteins_100g":7,"fat_100g":1,"carbohydrates_100g":75},"quantity":"5 kg"})
P("4600000000046",{"product_name":"Кривой","nutriments":{"energy-kcal_100g":"abc","proteins_100g":-3}})
P("4600000000053",{"product_name":"Ошибка в кДж","nutriments":{"energy-kcal_100g":2000,"proteins_100g":5,"fat_100g":5,"carbohydrates_100g":5}})
P("4600000000060",{"product_name":"","nutriments":{"energy-kcal_100g":120,"proteins_100g":3,"fat_100g":2,"carbohydrates_100g":20}})
P("4600000000077",{"product_name":"<img src=x onerror=window.__x=1>","nutriments":{"energy-kcal_100g":100,"proteins_100g":1,"fat_100g":1,"carbohydrates_100g":1}})
P("4600000000084",{"product_name":"Очень "*40,"nutriments":{"energy-kcal_100g":100,"proteins_100g":1,"fat_100g":1,"carbohydrates_100g":1},"quantity":"2 x 135 g"})
P("4600000000091",{"product_name":"Sweet Corn","nutriments":{"energy-kcal_100g":76,"proteins_100g":2.6,"fat_100g":1.2,"carbohydrates_100g":12},"quantity":"340g"})
P("0012345000065",{"product_name":"UPC item","nutriments":{"energy-kcal_100g":50,"proteins_100g":1,"fat_100g":1,"carbohydrates_100g":8},"quantity":"12 oz (340 g)"})
async def manual(pg, code):
  await open_bar(pg); await pg.wait_for_timeout(700)
  await pg.evaluate("document.querySelector('#bc-mb')&&document.querySelector('#bc-mb').click()"); await pg.wait_for_timeout(400); await pg.fill("#bc-in", code); await pg.click("#bc-go"); await pg.wait_for_timeout(1400)
async def close(pg): await pg.evaluate("document.querySelector('#sh-close').click()"); await pg.wait_for_timeout(700)
g_=lambda pg: pg.evaluate("(document.querySelector('[data-step=\"g\"] [data-v]')||{}).textContent")
pre=lambda pg: pg.evaluate("[...document.querySelectorAll('[data-pm]')].map(b=>b.textContent)")
async def s_fuzz(pg, net, mode):
  await manual(pg,"4600000000015"); t=await body(pg)
  ok("только на порцию: 190 ккал/32 г → 594 на 100 г, порция 32 г", "594 ккал на 100 г" in t and (await g_(pg))=="32", (t[:120], await g_(pg)))
  await close(pg)
  await manual(pg,"4600000000022"); t=await body(pg)
  ok("вода 0 ккал открывается", "0 ккал на 100 г" in t, t[:120])
  ok("вода 1,5 л: кнопка Упаковка, по умолчанию 100 г", "Упаковка" in await pre(pg) and (await g_(pg))=="100", (await pre(pg), await g_(pg)))
  await pg.evaluate("[...document.querySelectorAll('[data-pm]')].filter(b=>b.textContent=='Упаковка').forEach(b=>b.click())"); await pg.wait_for_timeout(300)
  ok("Упаковка = 1500, ползунок не упирается", (await g_(pg))=="1500" and await pg.evaluate("+document.querySelector('#po-r').max>=1500"), await g_(pg))
  await close(pg)
  await manual(pg,"4600000000039")
  ok("5 кг: нет кнопки Упаковка (больше 3 кг)", "Упаковка" not in await pre(pg), await pre(pg)); await close(pg)
  await manual(pg,"4600000000046"); t=await body(pg); ok("мусор в цифрах → «нет пищевой ценности»", "нет пищевой ценности" in t, t[:100]); await close(pg)
  await manual(pg,"4600000000053"); t=await body(pg); ok("2000 ккал на 100 г (ошибка базы) → «нет пищевой ценности»", "нет пищевой ценности" in t, t[:100]); await close(pg)
  await manual(pg,"4600000000060"); t=await body(pg); ok("без названия → «Продукт»", "Продукт" in t, t[:100]); await close(pg)
  await manual(pg,"4600000000077"); ok("название с кодом не исполняется", not await pg.evaluate("window.__x")); await close(pg)
  await manual(pg,"4600000000084")
  ok("длинное название обрезано до 60, 2×135 г = 270 по умолчанию", await pg.evaluate("document.querySelector('#po-n').value.length<=60") and (await g_(pg))=="270", await g_(pg))
  ov=await pg.evaluate("(()=>{const s=document.querySelector('#sh-body');return [...s.querySelectorAll('*')].filter(e=>e.getBoundingClientRect().right>s.getBoundingClientRect().right+1).map(e=>e.className)})()")
  ok("длинное название не вылезает", not ov, ov); await close(pg)
  # неверная контрольная цифра: без запроса в базу
  n0=len(net["off"]); await open_bar(pg); await pg.wait_for_timeout(500); await pg.evaluate("document.querySelector('#bc-mb')&&document.querySelector('#bc-mb').click()"); await pg.wait_for_timeout(400); await pg.fill("#bc-in","4600000000092"); await pg.click("#bc-go"); await pg.wait_for_timeout(500)
  ok("опечатка в цифрах: подсказка, в базу не ходим", len(net["off"])==n0 and await pg.locator(".toast").count()>0, net["off"][n0:])
  await pg.fill("#bc-in","12345000065"); await pg.click("#bc-go"); await pg.wait_for_timeout(500); ok("11 цифр: подсказка", len(net["off"])==n0)
  await pg.fill("#bc-in","012345000065"); await pg.click("#bc-go"); await pg.wait_for_timeout(1400)
  ok("UPC 12 цифр → ищем с нулём впереди", net["off"][-1]=="0012345000065", net["off"][-1:])
  ok("«12 oz (340 g)» → упаковка 340 г по умолчанию", (await g_(pg))=="340", await g_(pg)); await close(pg)
  # переименование
  await manual(pg,"4600000000091")
  ok("Sweet Corn: 340 г по умолчанию", (await g_(pg))=="340")
  await pg.click("#po-n"); await pg.fill("#po-n","Кукуруза сладкая"); await pg.keyboard.press("Enter"); await pg.wait_for_timeout(300)
  ok("заголовок окна меняется вместе с названием", (await pg.inner_text("#sh-title"))=="Кукуруза сладкая")
  await pg.click("#po-add"); await pg.wait_for_timeout(1500)
  e=await ents(pg); ok("в дневник ушло новое название, 340 г, 258 ккал, src barcode", any(x[0]=="Кукуруза сладкая" and x[1]==340 for x in e) and await pg.evaluate("Object.values(__porsiya.state.days).flat().some(x=>x.n=='Кукуруза сладкая'&&x.src=='barcode'&&Math.round(x.k)==258)"), e[-2:])
  await pg.evaluate("document.querySelectorAll('.celeb,.coach,.toast').forEach(e=>e.remove())"); await close(pg)
  await manual(pg,"4600000000091")
  ok("второй раз: своё название и вес запомнились", await pg.evaluate("document.querySelector('#po-n').value")=="Кукуруза сладкая" and (await g_(pg))=="340")
  await pg.fill("#po-n","   "); await pg.locator("#po-n").blur(); await pg.wait_for_timeout(200)
  ok("пустое название не стирает старое", await pg.evaluate("document.querySelector('#po-n').value")=="Кукуруза сладкая" and (await pg.inner_text("#sh-title"))=="Кукуруза сладкая")
  await close(pg)
  # двойное нажатие «Найти»
  n0=len(net["off"]); await open_bar(pg); await pg.wait_for_timeout(500); await pg.evaluate("document.querySelector('#bc-mb')&&document.querySelector('#bc-mb').click()"); await pg.wait_for_timeout(400); await pg.fill("#bc-in","5900000000015")
  await pg.evaluate("document.querySelector('#bc-go').click();document.querySelector('#bc-go')&&document.querySelector('#bc-go').click()"); await pg.wait_for_timeout(1500)
  ok("двойное «Найти»: один запрос", len(net["off"])-n0<=1, net["off"][n0:])
  # закрыть окно во время поиска
  mode["off"]="slow"; await pg.click("#bc-again"); await pg.wait_for_timeout(500); await pg.evaluate("document.querySelector('#bc-mb')&&document.querySelector('#bc-mb').click()"); await pg.wait_for_timeout(400); await pg.fill("#bc-in","4600000000022"); await pg.click("#bc-go"); await pg.wait_for_timeout(400)
  await close(pg); mode["off"]="ok"; await pg.wait_for_timeout(500)
  # запись из штрихкода: правка веса в карточке записи считает верно
  await pg.evaluate("(()=>{const d=Object.values(__porsiya.state.days).flat().find(x=>x.n=='Кукуруза сладкая');__porsiya.editEntry(d.id)})()"); await pg.wait_for_timeout(900)
  await pg.screenshot(path="/tmp/bf_entry.png")
  ok("карточка записи открывается, видно карандаш у названия", await pg.locator("#pe-n").count()==1 and await pg.locator(".pe-wrap .pe-ed").count()==1)
async def main():
  await run("/tmp/bct/cam_nf.y4m", s_fuzz, perm=False)
  print("ISSUES", I or "none")
asyncio.run(main())
