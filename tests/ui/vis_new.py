# Визуальная проверка новых окон (25.11): порция (граммы / штрихкод / этикетка / порциями), набор, сканер, «нет в базе»,
# карточка записи, «На рабочий стол», камера. На 4 языках × 2 размера × 2 темы, плюс длинные названия.
# Ищет: вылезание за край, обрезанный текст, наложения элементов друг на друга, NaN/undefined, ошибки страницы.
# python3 vis_new.py [языки через запятую] [shots]
import asyncio, sys, json
from playwright.async_api import async_playwright
TG0=open("/home/claude/ptest/t5.py").read().split('TG_STUB="""')[1].split('"""')[0]
LANGS=(sys.argv[1] if len(sys.argv)>1 else "ru,en,kk,uz").split(","); SHOTS="shots" in sys.argv
def ck(b):
  s=sum(int(d)*(3 if i%2==0 else 1) for i,d in enumerate(reversed(b))); return b+str((10-s%10)%10)
C_FULL=ck("460000000010"); C_LONG=ck("460000000011"); C_NF=ck("460000000012")
OFF={C_FULL:{"product_name":"Йогурт питьевой клубника","nutriments":{"energy-kcal_100g":85,"proteins_100g":3,"fat_100g":2.5,"carbohydrates_100g":12},"quantity":"270 г","serving_size":"125 g"},
     C_LONG:{"product_name":"Очень длинное название продукта с брендом и вкусом малина‑черника‑земляника","nutriments":{"energy-kcal_100g":300,"proteins_100g":7,"fat_100g":12,"carbohydrates_100g":40},"quantity":"2 x 135 g"}}
I=[]
CHECK="""((where)=>{
  const out=[]; const W=innerWidth;
  const root=document.querySelector('#sheet.open')||document.querySelector('.cam')||document.body;
  const vis=e=>{if(e.closest('.collapse:not(.open)'))return false;const s=getComputedStyle(e);if(s.visibility==='hidden'||s.display==='none'||+s.opacity===0)return false;const r=e.getBoundingClientRect();return r.width>0&&r.height>0};
  const els=[...root.querySelectorAll('*')].filter(vis);
  for(const e of els){const r=e.getBoundingClientRect();
    if((r.right>W+1||r.left<-1)&&!e.closest('.cam video,.bc-cam video')&&getComputedStyle(e).position!=='fixed')out.push('край: '+(e.className||e.tagName)+' '+Math.round(r.left)+'..'+Math.round(r.right));
    const s=getComputedStyle(e);
    if(e.children.length===0&&e.textContent.trim()&&e.tagName!=='INPUT'&&(s.overflow==='hidden'||s.textOverflow==='ellipsis')&&e.scrollWidth>e.clientWidth+1&&!e.closest('#sh-title'))out.push('обрезан текст: «'+e.textContent.trim().slice(0,40)+'»');
    if(/NaN|undefined|Infinity/.test(e.children.length===0?e.textContent:''))out.push('мусор: '+e.textContent.slice(0,40));}
  // наложения: листовые элементы с текстом или иконки внутри карточки порции/окна, попарно
  const leaf=[...root.querySelectorAll('.portion *, .bc-nf *, .sh-foot *, .meal-group .item *, .presets .fchip, .cam-top *, .cam-bot > *')].filter(vis).filter(e=>(e.children.length===0&&e.textContent.trim())||e.tagName==='svg'||e.matches('.fchip,.cam-s,.cam-g,.cam-x'));
  const R=leaf.map(e=>[e,e.getBoundingClientRect()]);
  for(let i=0;i<R.length;i++)for(let j=i+1;j<R.length;j++){const [a,ra]=R[i],[b,rb]=R[j];if(a.contains(b)||b.contains(a))continue;
    const ox=Math.min(ra.right,rb.right)-Math.max(ra.left,rb.left), oy=Math.min(ra.bottom,rb.bottom)-Math.max(ra.top,rb.top);
    if(ox>2&&oy>2)out.push('наложение: «'+(a.textContent.trim()||a.className.baseVal||a.className).slice(0,25)+'» и «'+(b.textContent.trim()||b.className.baseVal||b.className).slice(0,25)+'»');}
  return [...new Set(out)].slice(0,8);
})"""
async def one(b, lang, w, h, theme):
  tg=TG0.replace("colorScheme:'light'",f"colorScheme:'{theme}'")
  ctx=await b.new_context(viewport={"width":w,"height":h},device_scale_factor=2 if SHOTS else 1,permissions=[])
  await ctx.add_init_script("navigator.mediaDevices&&(navigator.mediaDevices.getUserMedia=()=>Promise.reject(new DOMException('no','NotAllowedError')))")
  pg=await ctx.new_page(); errs=[]
  pg.on("pageerror",lambda e: errs.append(str(e)[:150]))
  async def hnd(r):
    u=r.request.url
    if "telegram.org" in u: await r.fulfill(status=200,content_type="application/javascript",body=tg); return
    if "workers.dev" in u or "googleapis" in u: await r.abort(); return
    if "openfoodfacts" in u:
      code=u.split("/product/")[1].split(".json")[0]
      if code in OFF: await r.fulfill(status=200,content_type="application/json",headers={"Access-Control-Allow-Origin":"*"},body=json.dumps({"status":1,"product":OFF[code]})); return
      await r.fulfill(status=404,content_type="application/json",headers={"Access-Control-Allow-Origin":"*"},body='{"status":0}'); return
    await r.continue_()
  await pg.route("**/*",hnd)
  await pg.goto(f"http://localhost:8765/?demo=1&lang={lang}"); await pg.wait_for_timeout(1800)
  tag=f"{lang} {w}x{h} {theme}"
  async def chk(where):
    await pg.wait_for_timeout(450)
    r=await pg.evaluate(CHECK+"(%s)"%json.dumps(where))
    for x in r: I.append(f"{tag} · {where}: {x}")
    if SHOTS: await pg.screenshot(path=f"/tmp/vis_{lang}_{w}_{theme}_{where}.png")
  async def ev(s): await pg.evaluate(s); await pg.wait_for_timeout(700)
  clean="document.querySelectorAll('.celeb,.coach,.ach-ban').forEach(e=>e.remove())"
  async def add(): await ev(clean+";if(document.querySelector('#sheet.open'))document.querySelector('#sh-close').click()"); await pg.wait_for_timeout(400); await ev("__porsiya.openAdd()")
  pick="[...document.querySelectorAll('.fitem')].filter(e=>%s)[0].click()"
  # главное окно «Добавить еду» (прокрутка до «Моих блюд»)
  await add(); await ev("document.querySelector('#sh-body').scrollTop=9999"); await chk("добавить еду")
  # набор (переименуем в длинное)
  await ev("__porsiya.state.combos[0].n='Завтрак перед тренировкой с бананом и протеином'")
  await add(); await ev(pick%"Object.keys(e.dataset).some(k=>/co/.test(k))"); await chk("набор")
  # блюдо порциями
  await add(); await ev(pick%"/(Протеиновый|Protein|protein|Proteinli|Протеинді)/i.test(e.innerText)||e.innerText.includes('200 ')"); await chk("порциями")
  # блюдо в граммах
  await add(); await ev(pick%"!Object.keys(e.dataset).some(k=>/co/.test(k))"); await chk("граммы")
  # сканер (камеры нет → поле цифр)
  await add(); await ev("document.querySelector('#h-bar').click()"); await chk("сканер")
  for code,name in [(C_FULL,"штрихкод"),(C_LONG,"штрихкод длинный"),(C_NF,"нет в базе")]:
    await add(); await ev("document.querySelector('#h-bar').click()"); await pg.wait_for_timeout(300)
    await pg.fill("#bc-in",code); await ev("document.querySelector('#bc-go').click()"); await pg.wait_for_timeout(600); await chk(name)
  # этикетка: подставляем результат напрямую
  await add(); await ev("document.querySelector('#h-bar').click()")
  await pg.fill("#bc-in",C_FULL); await ev("document.querySelector('#bc-go').click()"); await pg.wait_for_timeout(500)
  await ev("(()=>{const k=Object.keys(localStorage).find(k=>k.endsWith('.bc'));const a=JSON.parse(localStorage.getItem(k));a[%s].src='label';localStorage.setItem(k,JSON.stringify(a))})()"%json.dumps(C_FULL))
  await add(); await ev("document.querySelector('#h-bar').click()"); await pg.fill("#bc-in",C_FULL); await ev("document.querySelector('#bc-go').click()"); await pg.wait_for_timeout(500); await chk("этикетка")
  # добавить → карточка записи этого продукта
  await ev("document.querySelector('#po-add').click()"); await pg.wait_for_timeout(900); await ev(clean)
  await ev("(()=>{const e=Object.values(__porsiya.state.days).flat().filter(x=>x.src).pop();__porsiya.editEntry(e.id)})()"); await chk("карточка записи")
  await ev("document.querySelector('#pe-n').focus()"); await chk("правка названия")
  # «На рабочий стол»
  await ev(clean+";document.querySelector('#sheet.open')&&document.querySelector('#sh-close').click()"); await pg.wait_for_timeout(400)
  await ev("__porsiya.show('profile')"); await ev("document.querySelector('#pr-home').click()"); await pg.wait_for_timeout(1800); await chk("на рабочий стол")
  for e in errs: I.append(f"{tag}: ошибка страницы {e}")
  await ctx.close()
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch()
    for lang in LANGS:
      for (w,h) in [(360,640),(390,844)]:
        for th in ["light","dark"]:
          await one(b,lang,w,h,th); print("done",lang,w,th,flush=True)
    await b.close()
  print("ISSUES",len(I)); [print(" -",x) for x in I[:80]]
asyncio.run(main())
