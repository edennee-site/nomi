# шторка: пока камера включается, видео под шторкой, кнопки поверх видны; потом шторка уходит
import asyncio, time
exec(open("barcode_ui.py").read().split("async def s_found")[0])
async def s(pg, net, mode):
  await pg.evaluate("__porsiya.openAdd()"); await pg.wait_for_timeout(700)
  await pg.evaluate("document.querySelector('#h-cam').click()"); await pg.wait_for_timeout(120)
  st=await pg.evaluate("(()=>{const c=document.querySelector('.cam'),v=c.querySelector('.vcover');const top=(x)=>{const r=x.getBoundingClientRect();const e=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);return e&&(x.contains(e)||e===x)};return [c.classList.contains('live'),getComputedStyle(v).opacity,top(c.querySelector('.cam-x')),top(c.querySelector('.cam-s'))]})()")
  ok("основная: сначала шторка, крестик и кнопка съёмки поверх", st[0]==False and st[1]=="1" and st[2] and st[3], st)
  t0=time.time(); await pg.wait_for_function("document.querySelector('.cam.live')", timeout=3000); print("основная: шторка ушла через", round(time.time()-t0+0.12,2))
  await pg.wait_for_timeout(500); ok("основная: шторка прозрачная", await pg.evaluate("getComputedStyle(document.querySelector('.cam .vcover')).opacity")=="0")
  await pg.evaluate("document.querySelector('.cam-x').click()"); await pg.wait_for_timeout(600)
  await pg.evaluate("document.querySelector('#h-bar').click()"); await pg.wait_for_timeout(150)
  st=await pg.evaluate("(()=>{const c=document.querySelector('#bc-cam');return [c.classList.contains('live'),getComputedStyle(c.querySelector('.vcover')).opacity,getComputedStyle(c,'::after').content]})()")
  ok("штрихкод: сначала шторка и индикатор", st[0]==False and st[1]=="1" and st[2]!="none", st)
  t0=time.time(); await pg.wait_for_function("document.querySelector('#bc-cam.live')", timeout=3000); print("штрихкод: шторка ушла через", round(time.time()-t0+0.15,2))
  await pg.screenshot(path="/tmp/bccover.png")
asyncio.run(run("/tmp/bct/cam_blank.y4m", s))
print("ISSUES", I or "none")
