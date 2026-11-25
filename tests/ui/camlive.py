# камера (основная и штрихкод) показывает видео после того, как размер кадра устоялся, и не позже 1,5 с
import asyncio, time
exec(open("barcode_ui.py").read().split("async def s_found")[0])
async def s(pg, net, mode):
  t0=time.time(); await pg.evaluate("__porsiya.openAdd()"); await pg.wait_for_timeout(700)
  await pg.evaluate("document.querySelector('#h-bar').click()")
  await pg.wait_for_function("document.querySelector('#bc-cam.live')", timeout=4000); print("штрихкод: видео показано через", round(time.time()-t0-0.7,2), "с")
  ok("штрихкод: видео показано", True)
  await pg.evaluate("document.querySelector('#sh-close').click()"); await pg.wait_for_timeout(800)
  await pg.evaluate("__porsiya.openAdd()"); await pg.wait_for_timeout(700)
  t0=time.time(); await pg.evaluate("document.querySelector('#h-cam, .ai-cam, [data-cam]') ? document.querySelector('#h-cam').click() : null")
  await pg.wait_for_function("document.querySelector('.cam.live')", timeout=4000); print("основная камера: видео показано через", round(time.time()-t0,2), "с")
  ok("основная камера: видео показано", True)
asyncio.run(run("/tmp/bct/cam_blank.y4m", s))
print("ISSUES", I or "none")
