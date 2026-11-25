# камера штрихкода на холсте: индикатор, квадрат закрашен до углов, после «Ввести код вручную» (узкая) тоже, код читается, страховка
import asyncio, time
exec(open("barcode_ui.py").read().split("async def s_found")[0])
corners="""(()=>{const c=document.querySelector('.bc-cv'),x=c.getContext('2d');const pts=[[2,2],[c.width-3,2],[2,c.height-3],[c.width-3,c.height-3],[c.width/2|0,c.height/2|0]];return pts.map(([a,b])=>{const d=x.getImageData(a,b,1,1).data;return d[0]+d[1]+d[2]})})()"""
async def s(pg, net, mode):
  await pg.evaluate("__porsiya.openAdd()"); await pg.wait_for_timeout(700)
  t0=time.time(); await pg.evaluate("document.querySelector('#h-bar').click()"); await pg.wait_for_timeout(60)
  ok("сначала индикатор", await pg.evaluate("!document.querySelector('#bc-cam').classList.contains('live') && getComputedStyle(document.querySelector('#bc-cam'),'::after').content!=='none'"))
  await pg.wait_for_function("document.querySelector('#bc-cam.live')", timeout=3000); print("первый кадр через", round(time.time()-t0,2), "с")
  await pg.wait_for_timeout(500); px=await pg.evaluate(corners); ok("квадрат закрашен до углов", all(v>30 for v in px), px)
  ok("видео само не видно", await pg.evaluate("getComputedStyle(document.querySelector('#bc-cam video')).opacity")=="0")
  await pg.evaluate("document.querySelector('#bc-mb').click()"); await pg.wait_for_timeout(900)
  r=await pg.evaluate("(()=>{const b=document.querySelector('#bc-cam').getBoundingClientRect(),c=document.querySelector('.bc-cv');return [b.width/b.height, c.width/c.height]})()")
  px=await pg.evaluate(corners); ok("узкая камера: холст подстроился и закрашен", abs(r[0]-r[1])<0.05 and all(v>30 for v in px), (r,px))
  await pg.screenshot(path="/tmp/bccv.png")
async def s2(pg, net, mode):
  await pg.evaluate("__porsiya.openAdd()"); await pg.wait_for_timeout(700)
  await pg.evaluate("document.querySelector('#h-bar').click()"); await pg.wait_for_selector(".portion", timeout=8000)
  ok("код с камеры по-прежнему читается", True)
async def s3(pg, net, mode):
  await pg.evaluate("CanvasRenderingContext2D.prototype.drawImage=function(){}; Object.defineProperty(HTMLVideoElement.prototype,'videoWidth',{get(){return 0}})")
  await pg.evaluate("__porsiya.openAdd()"); await pg.wait_for_timeout(700)
  await pg.evaluate("document.querySelector('#h-bar').click()"); await pg.wait_for_timeout(3000)
  ok("страховка: видео напрямую", await pg.evaluate("document.querySelector('#bc-cam').classList.contains('raw') && getComputedStyle(document.querySelector('#bc-cam video')).opacity==='1'"))
async def m():
  await run("/tmp/bct/cam_gray.y4m", s); await run("/tmp/bct/cam_found.y4m", s2); await run("/tmp/bct/cam_blank.y4m", s3)
asyncio.run(m())
print("ISSUES", I or "none")
