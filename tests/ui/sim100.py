# Симуляция многих людей через настоящий сервер (tests/server/httpsrv2.mjs на 8791, нужен запущенный).
# Каждый человек: свой аккаунт (подписанный initData), 1 или 2 устройства, старый адрес (localhost) с мостом
# на новый (127.0.0.1) или сразу новый; действия через интерфейс: ручной ввод, штрихкод (с правкой названия),
# фото (с правкой названия), удаление, правка веса порции, «Мои блюда», сворачивание, перезапуск, обрыв связи,
# «Удалить всё». В конце: на каждом устройстве и на сервере ровно те записи, что человек сделал; без ошибок и NaN.
# python3 sim100.py [людей] [параллельно]
import asyncio, json, sys, hmac, hashlib, time, random, gzip, base64, urllib.parse, urllib.request
from playwright.async_api import async_playwright
N=int(sys.argv[1]) if len(sys.argv)>1 else 100; BASE=int(sys.argv[4]) if len(sys.argv)>4 else 20000; PAR=int(sys.argv[2]) if len(sys.argv)>2 else 8
TG0=open("/home/claude/ptest/t5.py").read().split('TG_STUB="""')[1].split('"""')[0]
OLD="http://localhost:8765"; NEW="http://127.0.0.1:8765"; SRV="http://localhost:8791"
IMG="/tmp/bct/c0_clean.jpg"
def ck(b):
  s=sum(int(d)*(3 if i%2==0 else 1) for i,d in enumerate(reversed(b))); return b+str((10-s%10)%10)
OFF={}
for i in range(20):
  c=ck("4870000%05d"%i)
  OFF[c]=None if i%5==4 else {"code":c,"status":1,"product":{"product_name":"Товар %d"%i,"nutriments":{"energy-kcal_100g":100+i*10,"proteins_100g":5,"fat_100g":3,"carbohydrates_100g":12},"quantity":["270 g","0,5 л","2 x 100 g","","1 kg"][i%5]}}
def init_data(uid):
  user=json.dumps({"id":uid,"first_name":"U%d"%uid,"language_code":"ru"},separators=(",",":"))
  p={"auth_date":str(int(time.time())),"query_id":"q%d"%uid,"user":user}
  dcs="\n".join(f"{k}={p[k]}" for k in sorted(p))
  sec=hmac.new(b"WebAppData",b"t",hashlib.sha256).digest()
  p["hash"]=hmac.new(sec,dcs.encode(),hashlib.sha256).hexdigest()
  return urllib.parse.urlencode(p)
def tg_for(uid):
  return TG0.replace("initData:''","initData:"+json.dumps(init_data(uid))).replace("user:{first_name:'Эдем'","user:{id:%d,language_code:'ru',first_name:'U%d'"%(uid,uid))
def peek(): return json.loads(urllib.request.urlopen(SRV+"/peek").read().decode())
def decode(d):
  if not d: return None
  try: return json.loads(d)
  except Exception: pass
  try: return json.loads(gzip.decompress(base64.b64decode(d)).decode())
  except Exception as e: return {"_bad":str(e)}
ISS=[]; LOG={"actions":{},"users":0}
def bad(uid,msg): ISS.append(f"u{uid}: {msg}"); print("FAIL",uid,msg[:300])
SEED={}
async def get_seed(b):
  c=await b.new_context(); p=await c.new_page()
  async def h(r):
    if "telegram.org" in r.request.url: await r.fulfill(status=200,content_type="application/javascript",body=TG0); return
    if "workers.dev" in r.request.url: await r.abort(); return
    await r.continue_()
  await p.route("**/*",h); await p.goto(OLD+"/?demo=1&lang=ru"); await p.wait_for_timeout(2500)
  s=json.loads(await p.evaluate("JSON.stringify(__porsiya.state)")); await c.close()
  SEED["old"]=s
  e=json.loads(json.dumps(s)); e["days"]={}; e["weights"]={k:v for k,v in list(e.get("weights",{}).items())[-1:]}; e["my"]=[]; e["combos"]=[]
  SEED["fresh"]=e
class Dev:
  def __init__(s, uid, name): s.uid=uid; s.name=name; s.errs=[]; s.offline=False; s.pg=None
async def open_dev(b, d, origin, seed=None, move=False):
  ctx=await b.new_context(viewport={"width":390,"height":844})
  init="window.NOMI_MOVE="+("{from:'localhost',to:'%s'}"%NEW if move else "{from:'nowhere',to:''}")+";"
  init+="navigator.mediaDevices&&(navigator.mediaDevices.getUserMedia=()=>Promise.reject(new DOMException('no','NotAllowedError')));"
  if seed: init+="if(location.hostname==='localhost'&&!localStorage.getItem('seeded')){localStorage.setItem('porsiya.v1',%s);localStorage.setItem('seeded','1')}"%json.dumps(json.dumps(seed))
  await ctx.add_init_script(init)
  pg=await ctx.new_page(); d.pg=pg; d.ctx=ctx
  pg.on("pageerror",lambda e: d.errs.append(str(e)[:200]))
  tg=tg_for(d.uid)
  async def h(r):
    u=r.request.url
    if "telegram.org" in u: await r.fulfill(status=200,content_type="application/javascript",body=tg); return
    if "googleapis" in u or "gstatic" in u: await r.abort(); return
    if "openfoodfacts.org" in u:
      code=u.split("/product/")[1].split(".json")[0]; await asyncio.sleep(0.2)
      if OFF.get(code): await r.fulfill(status=200,content_type="application/json",headers={"Access-Control-Allow-Origin":"*"},body=json.dumps(OFF[code])); return
      await r.fulfill(status=404,content_type="application/json",headers={"Access-Control-Allow-Origin":"*"},body='{"status":0}'); return
    if "workers.dev" in u:
      if d.offline: await r.abort(); return
      path=u.split("workers.dev",1)[1]
      try: resp=await r.fetch(url=SRV+path); await r.fulfill(response=resp)
      except Exception:
        try: await r.abort()
        except Exception: pass
      return
    await r.continue_()
  await pg.route("**/*",h)
  await pg.goto(origin+"/?lang=ru#tgWebAppData=x&tgWebAppVersion=8.0")
  await pg.wait_for_timeout(4500 if move else 3000)
  return pg
async def clean(pg): await pg.evaluate("document.querySelectorAll('.celeb,.coach,.wrap').forEach(e=>e.remove())")
async def js(pg, s): return await pg.evaluate(s)
async def wait_sel(pg, sel, t=8000):
  try: await pg.wait_for_selector(sel, timeout=t, state="attached"); return True
  except Exception: return False
async def closed(pg): await pg.wait_for_function("!document.querySelector('#sheet.open, .sheet.open')", timeout=6000)
async def act_manual(d, nm):
  pg=d.pg; await js(pg,"__porsiya.openAdd()"); await pg.wait_for_timeout(700)
  await js(pg,"document.querySelector('#h-man').click()"); await pg.wait_for_timeout(600)
  await pg.fill("#m-n",nm); await pg.fill("#m-k",str(random.randint(50,700))); await pg.fill("#m-g",str(random.choice(["","150","250"])))
  if random.random()<0.5: await js(pg,"document.querySelector('#m-save').click()")
  await js(pg,"document.querySelector('#m-add').click()"); await pg.wait_for_timeout(900)
  return True
async def act_barcode(d, nm):
  pg=d.pg; code=random.choice(list(OFF)); await js(pg,"__porsiya.openAdd()"); await pg.wait_for_timeout(700)
  await js(pg,"document.querySelector('#h-bar').click()"); await pg.wait_for_timeout(900)
  if not await wait_sel(pg,"#bc-in"): bad(d.uid,"штрихкод: нет поля для цифр"); return False
  await pg.fill("#bc-in",code); await js(pg,"document.querySelector('#bc-go').click()")
  ok=await wait_sel(pg,".portion #po-n, .bc-nf:not(:has(.spin))",9000)
  if OFF[code] is None:
    t=await pg.inner_text("#sh-body")
    if "нет в базе" not in t: bad(d.uid,"штрихкод нет в базе: "+t[:80])
    await js(pg,"document.querySelector('#bc-hand').click()"); await pg.wait_for_timeout(600)
    if not await wait_sel(pg,"#m-n",3000): bad(d.uid,"«Вручную» после «нет в базе» не открыл форму"); return False
    await pg.fill("#m-n",nm); await pg.fill("#m-k","123"); await js(pg,"document.querySelector('#m-add').click()"); await pg.wait_for_timeout(900); return True
  if not await wait_sel(pg,"#po-n",1000): bad(d.uid,"штрихкод: не открылась порция "+code); return False
  await pg.fill("#po-n",nm); await pg.keyboard.press("Enter")
  if random.random()<0.4: await js(pg,"document.querySelector('[data-step=\"g\"] button:last-child')?.click()")
  await js(pg,"document.querySelector('#po-add').click()"); await pg.wait_for_timeout(900)
  return True
async def act_photo(d, nm):
  pg=d.pg; await pg.set_input_files("#f-gal", IMG); await pg.wait_for_timeout(900)
  if not await wait_sel(pg,"#p-go",4000): bad(d.uid,"фото: нет кнопки Распознать"); return False
  await js(pg,"document.querySelector('#p-go').click()")
  if not await wait_sel(pg,"#r-add, .alert, .lim",20000): bad(d.uid,"фото: нет результата"); return False
  if not await pg.query_selector("#r-add"):
    t=await pg.inner_text("#sh-body"); LOG["actions"]["photo_fail"]=LOG["actions"].get("photo_fail",0)+1
    await js(pg,"document.querySelector('#sh-close').click()"); await pg.wait_for_timeout(700)
    if "Лимит" in t or "перегружено" in t or "лимит" in t: return False
    bad(d.uid,"фото: странный ответ "+t[:100]); return False
  await pg.fill('textarea[data-name="0"]',nm); await pg.wait_for_timeout(200)
  await js(pg,"document.querySelector('#r-add').click()"); await pg.wait_for_timeout(1000)
  return True
async def own(d, uid): return await js(d.pg,"Object.entries(__porsiya.state.days).flatMap(([k,a])=>a.filter(e=>(e.n||'').startsWith('u%d_')).map(e=>[e.id,e.n,e.g,e.k]))"%uid)
async def act_delete(d, exp):
  ents=await own(d,d.uid)
  if not ents: return False
  e=random.choice(ents); await js(d.pg,"__porsiya.editEntry(%s)"%json.dumps(e[0])); await d.pg.wait_for_timeout(700)
  await js(d.pg,"document.querySelector('#pe-del').click()"); await d.pg.wait_for_timeout(900)
  exp.discard(e[1]); return True
async def act_edit(d, exp):
  ents=await own(d,d.uid)
  if not ents: return False
  e=random.choice(ents); await js(d.pg,"__porsiya.editEntry(%s)"%json.dumps(e[0])); await d.pg.wait_for_timeout(700)
  if random.random()<0.5:
    nn=e[1]+"r"; await d.pg.fill("#pe-n",nn); exp.discard(e[1]); exp.add(nn)
  await js(d.pg,"document.querySelector('#pe-r') && (document.querySelector('#pe-r').value=+document.querySelector('#pe-r').value+10, document.querySelector('#pe-r').dispatchEvent(new Event('input')))")
  if random.random()<0.3: await js(d.pg,"document.querySelector('#pe-fav')?.click()")
  await js(d.pg,"document.querySelector('#pe-save').click()"); await d.pg.wait_for_timeout(800); return True
async def resume(pg, hide=5300):
  await js(pg,"Object.defineProperty(document,'visibilityState',{value:'hidden',configurable:true});document.dispatchEvent(new Event('visibilitychange'))")
  await pg.wait_for_timeout(hide)
  await js(pg,"Object.defineProperty(document,'visibilityState',{value:'visible',configurable:true});document.dispatchEvent(new Event('visibilitychange'))")
  await pg.wait_for_timeout(1800)
async def health(d, where):
  pg=d.pg
  t=await js(pg,"document.querySelector('.screen.active')?.innerText||''")
  for w in ["NaN","undefined","Infinity","null ккал"]:
    if w in t: bad(d.uid,f"{where}: на экране «{w}»")
  if d.errs: bad(d.uid,f"{where}: ошибки страницы {d.errs[:2]}"); d.errs.clear()
async def person(b, uid, kind):
  devs=[]; exp=set(); cnt=0
  def nm():
    nonlocal cnt; cnt+=1; return "u%d_%d"%(uid,cnt)
  try:
    if kind in ("old","old2"):
      A=Dev(uid,"A"); devs.append(A)
      await open_dev(b,A,OLD,SEED["old"],move=True)
      if "127.0.0.1" not in A.pg.url: bad(uid,"мост не перевёл на новый адрес: "+A.pg.url[:60]);
      n0=await js(A.pg,"Object.values(__porsiya.state.days).reduce((a,b)=>a+b.length,0)")
      nseed=sum(len(v) for v in SEED["old"]["days"].values())
      if n0!=nseed: bad(uid,f"после моста записей {n0}, было {nseed}")
      if await js(A.pg,"document.querySelector('.screen.active')?.id")!="s-today": bad(uid,"после моста не главный экран")
    else:
      A=Dev(uid,"A"); devs.append(A); await open_dev(b,A,NEW,SEED["fresh"] if False else None)
      # новый адрес без данных: сразу кладём готовый профиль в хранилище и перезапускаем (как будто анкета пройдена)
      await js(A.pg,"localStorage.setItem('porsiya.v1',%s);location.reload()"%json.dumps(json.dumps(SEED["fresh"]))); await A.pg.wait_for_timeout(3000)
    if kind in ("old2","two","wipe"):
      Bd=Dev(uid,"B"); devs.append(Bd); await A.pg.wait_for_timeout(3500); await open_dev(b,Bd,NEW)
      na=await js(A.pg,"Object.values(__porsiya.state.days).reduce((a,b)=>a+b.length,0)"); nb=await js(Bd.pg,"Object.values(__porsiya.state.days).reduce((a,b)=>a+b.length,0)")
      if na!=nb: bad(uid,f"второе устройство получило {nb} записей вместо {na}")
    acts=["manual","barcode","photo","delete","edit","resume","manual","barcode"]
    if kind=="offline": acts+=["offline"]
    random.shuffle(acts)
    for a in acts:
      d=random.choice(devs); LOG["actions"][a]=LOG["actions"].get(a,0)+1
      await clean(d.pg)
      if a=="manual": n=nm(); (await act_manual(d,n)) and exp.add(n)
      elif a=="barcode": n=nm(); (await act_barcode(d,n)) and exp.add(n)
      elif a=="photo": n=nm(); (await act_photo(d,n)) and exp.add(n)
      elif a=="delete": await act_delete(d,exp)
      elif a=="edit": await act_edit(d,exp)
      elif a=="resume":
        if len(devs)>1:
          o=[x for x in devs if x is not d][0]; await d.pg.wait_for_timeout(3000); await resume(o.pg)
        else: await resume(d.pg)
      elif a=="offline":
        d.offline=True; n=nm(); (await act_manual(d,n)) and exp.add(n); n=nm(); (await act_barcode(d,n)) and exp.add(n)
        await d.pg.wait_for_timeout(3000)
        if not await js(d.pg,"__porsiya.sm.dirty"): bad(uid,"без связи изменения не помечены к отправке")
        d.offline=False; await resume(d.pg)
      await d.pg.wait_for_timeout(300)
      await health(d,a)
      # если одно устройство что-то меняет, другое в этот момент тоже может работать
      if len(devs)>1 and random.random()<0.3:
        o=[x for x in devs if x is not d][0]; n=nm(); await clean(o.pg)
        if await act_manual(o,n): exp.add(n)
    if kind=="wipe":
      if random.random()<0.6: n=nm(); await clean(devs[1].pg); await act_manual(devs[1],n)  # запись на втором телефоне ещё не ушла на сервер
      await js(A.pg,"__porsiya.confirmReset()"); await A.pg.wait_for_timeout(600); await js(A.pg,"document.querySelector('#rs-yes').click()"); exp.clear()
      await A.pg.wait_for_timeout(3500); await resume(devs[1].pg)
      if await js(devs[1].pg,"Object.values(__porsiya.state.days).length")!=0: bad(uid,"«Удалить всё» не дошло до второго устройства")
    # финальная сверка: все устройства ушли в фон (дослали), потом вернулись (забрали)
    for d in devs: await js(d.pg,"Object.defineProperty(document,'visibilityState',{value:'hidden',configurable:true});document.dispatchEvent(new Event('visibilitychange'))")
    await asyncio.sleep(4)
    for d in devs: await resume(d.pg, 5300)
    if len(devs)>1: await asyncio.sleep(3); await resume(devs[0].pg, 5300)
    for d in devs:
      got=set(x[1] for x in await own(d,uid))
      if got!=exp: bad(uid,f"устройство {d.name}: лишние {sorted(got-exp)} нет {sorted(exp-got)}")
      if await js(d.pg,"__porsiya.sm.dirty"): bad(uid,f"устройство {d.name}: остались неотправленные изменения")
      await health(d,"финал")
    srv=[x for x in peek()["diary"] if x["uid"]==uid]
    if not srv: bad(uid,"на сервере нет дневника")
    else:
      j=decode(srv[0]["data"]) or {}
      if "_bad" in j: bad(uid,"сервер: дневник не читается "+j["_bad"])
      elif kind=="wipe" and not exp and not j.get("wiped") and any((j.get("days") or {}).values()): bad(uid,"сервер: после «Удалить всё» записи остались")
      else:
        sg=set(e.get("n") for a in (j.get("days") or {}).values() for e in a if str(e.get("n","")).startswith("u%d_"%uid))
        if sg!=exp: bad(uid,f"сервер: лишние {sorted(sg-exp)} нет {sorted(exp-sg)}")
        if kind in ("old","old2"):
          ns=sum(1 for a in (j.get("days") or {}).values() for e in a if not str(e.get("n","")).startswith("u"))
          if ns<sum(len(v) for v in SEED["old"]["days"].values())-6: bad(uid,f"сервер: старых записей только {ns}")
    LOG["users"]+=1
  except Exception as e:
    bad(uid,"сбой сценария: "+repr(e)[:300])
  finally:
    for d in devs:
      try: await d.ctx.close()
      except Exception: pass
async def main():
  random.seed(7)
  async with async_playwright() as p:
    b=await p.chromium.launch()
    await get_seed(b)
    kinds=["old"]*35+["old2"]*10+["two"]*25+["new"]*15+["offline"]*8+["wipe"]*7
    if len(sys.argv)>3: kinds=sys.argv[3].split(",")
    random.shuffle(kinds); kinds=(kinds*((N//len(kinds))+1))[:N]
    sem=asyncio.Semaphore(PAR); t0=time.time()
    async def one(i,k):
      async with sem: await person(b, BASE+i, k); print("done",i,k,round(time.time()-t0),"s", flush=True)
    await asyncio.gather(*[one(i,k) for i,k in enumerate(kinds)])
    await b.close()
  pk=peek()
  print("users done",LOG["users"],"actions",LOG["actions"])
  print("server requests",pk["stat"])
  print("ISSUES",len(ISS)); [print(" -",x) for x in ISS[:60]]
asyncio.run(main())
