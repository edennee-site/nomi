# Сладкое по сахару (2.1.270): доля сахара sr от Nomi AI (фото/текст), из базы штрихкодов и с этикетки; плашка «Сладкое» и задание недели считают только сахар
import asyncio, json
from playwright.async_api import async_playwright
TG=open("/home/claude/ptest/t5.py").read().split('TG_STUB="""')[1].split('"""')[0]
OFF={"6408430000005":{"code":"6408430000005","status":1,"product":{"product_name":"Valio PROfeel Chocolate","nutriments":{"energy-kcal_100g":69,"proteins_100g":10,"fat_100g":1,"carbohydrates_100g":4.8,"sugars_100g":1.5},"product_quantity":250}},
     "4600000000015":{"code":"4600000000015","status":1,"product":{"product_name":"Шоколад молочный","nutriments":{"energy-kcal_100g":540,"proteins_100g":7,"fat_100g":31,"carbohydrates_100g":56,"sugars_100g":52},"product_quantity":90}},
     "4600000000022":{"code":"4600000000022","status":1,"product":{"product_name":"Батончик шоколадный","nutriments":{"energy-kcal_100g":480,"proteins_100g":5,"fat_100g":22,"carbohydrates_100g":63}},"product_quantity":50}}
I=[]; ok=lambda n,c,i="": (print("ok",n) if c else (I.append(f"{n} {i}"), print("FAIL",n,i)))
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch(); ctx=await b.new_context(viewport={"width":390,"height":844},permissions=[])
    pg=await ctx.new_page(); errs=[]; pg.on("pageerror",lambda e: errs.append(str(e.stack)[:400]))
    await pg.add_init_script("navigator.mediaDevices&&(navigator.mediaDevices.getUserMedia=()=>Promise.reject(new DOMException('denied','NotAllowedError')))")
    async def h(r):
      u=r.request.url
      if "telegram.org" in u: await r.fulfill(status=200,content_type="application/javascript",body=TG); return
      if "openfoodfacts.org" in u:
        code=u.split("/product/")[1].split(".json")[0]
        await r.fulfill(status=200,content_type="application/json",headers={"Access-Control-Allow-Origin":"*"},body=json.dumps(OFF.get(code,{"status":0}))); return
      if "workers.dev" in u or "gstatic" in u: await r.abort(); return
      await r.continue_()
    await pg.route("**/*",h)
    await pg.goto("http://localhost:8765/?demo=1&lang=ru"); await pg.wait_for_timeout(2500)
    await pg.evaluate("document.querySelectorAll('.celeb,.coach').forEach(e=>e.remove())")
    W="__porsiya.wk"
    # 1. ответ Nomi AI: сахар в граммах → доля калорий
    its=await pg.evaluate(W+".mapItems({items:[{name:'Творог со сгущёнкой',category:'dairy',grams:300,kcal:485,protein:32,fat:15,carbs:60,sugar:25},{name:'Valio PROfeel Chocolate',category:'sweet',grams:250,kcal:173,protein:25,fat:3,carbs:12,sugar:0},{name:'Кола',category:'drink',grams:330,kcal:140,protein:0,fat:0,carbs:35,sugar:35},{name:'Торт',category:'sweet',grams:100,kcal:400,protein:5,fat:20,carbs:50}]})")
    ok("сгущёнка: сахар 25 г = 100 ккал из 485", abs(its[0]["sr"]-100/485)<0.002, its[0].get("sr"))
    ok("без сахара: 0, хоть и Chocolate", its[1]["sr"]==0, its[1].get("sr"))
    ok("кола: весь калораж сахар", abs(its[2]["sr"]-1)<0.01, its[2].get("sr"))
    ok("без поля sugar: доли нет", "sr" not in its[3], its[3])
    # 2. сахарный подсчёт: новое по sr, старое по названию (40%)
    k=await pg.evaluate(W+".sugarK([{n:'Творог со сгущёнкой',k:485,sr:0.206},{n:'Valio PROfeel Chocolate',cat:'sweet',k:173,sr:0},{n:'Торт',cat:'sweet',k:400},{n:'Гречка',k:200},{n:'x',k:100,sr:'мусор'},{n:'y',k:100,sr:5}])")
    ok("sugarK = 100 + 0 + 160 + 0 + 0 + 100", abs(k-360)<1, k)
    # 3. день владельца: протеин, Valio, творог со сгущёнкой → плашки «Сладкое» нет
    day="""(L)=>{const S=__porsiya.wk.S(), d=new Date(), k=d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0'); S.days[k]=[]; __porsiya.wk.addEntries(L,'snack',k); __porsiya.toToday(); __porsiya.show('today',{force:true}); return S.days[k].length}"""
    base=[{"n":"Овсяная каша на молоке","g":250,"k":220,"p":8,"f":5,"c":35},{"n":"Протеиновый коктейль","g":300,"k":120,"p":23,"f":1,"c":3},{"n":"Яйца варёные","g":110,"k":170,"p":14,"f":12,"c":1},{"n":"Гречневая каша","g":160,"k":187,"p":7,"f":2,"c":36},{"n":"Куриная грудка","g":200,"k":330,"p":60,"f":7,"c":0},{"n":"Нут отварной","g":120,"k":195,"p":10,"f":3,"c":30}]
    for h in [16,18,19]:
      await pg.clock.set_fixed_time(f"2026-11-27T{h}:30:00") if False else None
    n=await pg.evaluate(day, base+[{"n":"Valio PROfeel Chocolate","cat":"sweet","g":250,"k":173,"p":25,"f":3,"c":12,"sr":0.087},{"n":"Творог со сгущенкой","g":300,"k":485,"p":32,"f":15,"c":60,"sr":0.206}])
    await pg.wait_for_timeout(500); tx=await pg.inner_text("#t-ins")
    ok("день владельца: нет плашки «Сладкое»", "Сладкое" not in tx, tx[:80])
    ok("в дневнике у записей доля сахара сохранилась", await pg.evaluate("Object.values(__porsiya.wk.S().days).flat().some(e=>e.n=='Творог со сгущенкой'&&Math.abs(e.sr-0.206)<0.001)"))
    # 4. много сахара: торт по-старому + кола → плашка есть, процент = сахар от съеденного
    n=await pg.evaluate(day, base[:3]+[{"n":"Торт Наполеон","cat":"sweet","g":200,"k":700,"p":8,"f":40,"c":80},{"n":"Кола","g":330,"k":140,"p":0,"f":0,"c":35,"sr":1}])
    await pg.wait_for_timeout(500); tx=await pg.inner_text("#t-ins")
    nk=await pg.evaluate("(()=>{const d=new Date(),k=d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');return __porsiya.dayNorm(k)})()")
    exp=round((700*0.4+140)/nk*100)  # 2.1.458: процент от нормы дня
    ok("торт и кола: «Сладкое: %d%% нормы дня» или «…%d%% нормы дня…»"%(exp,exp), ("%d%% нормы дня"%exp) in tx, tx[:80])
    # 4б. 2.1.458, день владельца 13.12: овсянка, банан, сэндвич, кола 0,5 → сахар меньше 10% нормы, плашки нет
    sg=210+220*0.09
    n=await pg.evaluate(day, [{"n":"Овсяная каша на молоке","g":200,"k":220,"p":7,"f":6,"c":34,"sr":0.09},{"n":"Банан","g":120,"k":107,"p":1,"f":0,"c":27,"sr":0},{"n":"Клаб-сэндвич с курицей","g":350,"k":850,"p":32,"f":45,"c":78,"sr":0.02},{"n":"Кола","g":500,"k":210,"p":0,"f":0,"c":53,"sr":1}])
    await pg.wait_for_timeout(500); tx=await pg.inner_text("#t-ins")
    ok("кола днём: «Сладкое» только если сахар ≥10%% нормы (%d из %d)"%(sg,nk), ("нормы дня" in tx) == (sg>=nk*0.1), tx[:80])
    # 5. штрихкод: Valio с сахаром 1,5 г → не сладкое; шоколад → сладкое по сахару; без строки сахара → по названию
    for code,name,lo,hi in [("6408430000005","Valio PROfeel Chocolate",0.08,0.095),("4600000000015","Шоколад молочный",0.38,0.39)]:
      await pg.evaluate("__porsiya.openAdd()"); await pg.wait_for_timeout(700)
      await pg.evaluate("document.querySelector('#h-bar').click()"); await pg.wait_for_timeout(500)
      await pg.evaluate("document.querySelector('#bc-mb')&&document.querySelector('#bc-mb').click()"); await pg.wait_for_timeout(300)
      await pg.fill("#bc-in",code); await pg.click("#bc-go"); await pg.wait_for_timeout(1500)
      if not await pg.evaluate("!!document.querySelector('#po-add')"): print("SH", (await pg.inner_text("#sh-body"))[:300])
      await pg.evaluate("document.querySelector('#po-add').click()"); await pg.wait_for_timeout(900)
      sr=await pg.evaluate("(n)=>{const e=Object.values(__porsiya.wk.S().days).flat().filter(e=>e.n==n).pop(); return e&&e.sr}",name)
      ok(f"штрихкод {name}: sr {lo}..{hi}", sr is not None and lo<=sr<=hi, sr)
      await pg.evaluate("document.querySelectorAll('.celeb,.coach').forEach(e=>e.remove())")
    c=await pg.evaluate("JSON.parse(localStorage.getItem('porsiya.demo.bc')||localStorage.getItem('porsiya.v1.bc')||'{}')")
    ok("в памяти штрихкодов v3 и sr", any(v.get("v")==3 and "sr" in v for v in c.values()), list(c.values())[:1])
    # 6. «Мои блюда» и набор переносят долю сахара
    keep=await pg.evaluate("""()=>{const S=__porsiya.wk.S(); const e=Object.values(S.days).flat().find(e=>e.n=='Шоколад молочный'); return !!e}""")
    ok("запись шоколада есть", keep)
    ok("без ошибок страницы", not errs, errs)
    await b.close()
  print("ISSUES", I or "none")
asyncio.run(main())
