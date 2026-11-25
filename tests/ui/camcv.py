# основная камера на холсте: индикатор до первого кадра, холст на весь экран без полос, снимок работает, после закрытия рисование останавливается
import asyncio, time
exec(open("barcode_ui.py").read().split("async def s_found")[0])
async def s(pg, net, mode):
  await pg.evaluate("__porsiya.openAdd()"); await pg.wait_for_timeout(700)
  t0=time.time(); await pg.evaluate("document.querySelector('#h-cam').click()"); await pg.wait_for_timeout(60)
  ok("сначала индикатор", await pg.evaluate("!document.querySelector('.cam').classList.contains('live') && getComputedStyle(document.querySelector('.cam-load')).opacity==='1'"))
  await pg.wait_for_function("document.querySelector('.cam.live')", timeout=3000); print("первый кадр через", round(time.time()-t0,2), "с")
  await pg.wait_for_timeout(500); await pg.screenshot(path="/tmp/camcv.png")
  px=await pg.evaluate("""(()=>{const c=document.querySelector('.cam-cv'),x=c.getContext('2d');const pts=[[2,2],[c.width-3,2],[2,c.height-3],[c.width-3,c.height-3],[c.width/2|0,c.height/2|0]];return pts.map(([a,b])=>{const d=x.getImageData(a,b,1,1).data;return d[0]+d[1]+d[2]})})()""")
  ok("холст закрашен до самых углов (нет чёрных полос)", all(v>30 for v in px), px)
  ok("видео само по себе не видно", await pg.evaluate("getComputedStyle(document.querySelector('.cam video')).opacity")=="0")
  ok("холст во весь экран", await pg.evaluate("(()=>{const r=document.querySelector('.cam-cv').getBoundingClientRect();return r.width==innerWidth&&r.height==innerHeight})()"))
  await pg.evaluate("document.querySelector('.cam-s').click()"); await pg.wait_for_timeout(1500)
  ok("снимок ушёл в распознавание", await pg.locator("#p-go").count()==1)
  ok("камера закрыта", await pg.locator(".cam").count()==0)
asyncio.run(run("/tmp/bct/cam_blank.y4m", s))
print("ISSUES", I or "none")
# страховка: холст не получает кадров → через 2,5 с видео напрямую
I.clear()
async def s2(pg, net, mode):
  await pg.evaluate("CanvasRenderingContext2D.prototype.drawImage=function(){}; Object.defineProperty(HTMLVideoElement.prototype,'videoWidth',{get(){return 0}})")
  await pg.evaluate("__porsiya.openAdd()"); await pg.wait_for_timeout(700)
  await pg.evaluate("document.querySelector('#h-cam').click()"); await pg.wait_for_timeout(3000)
  ok("страховка: видео показано напрямую", await pg.evaluate("document.querySelector('.cam').classList.contains('raw') && getComputedStyle(document.querySelector('.cam video')).opacity==='1'"))
asyncio.run(run("/tmp/bct/cam_blank.y4m", s2))
print("ISSUES2", I or "none")
