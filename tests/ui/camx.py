import asyncio
exec(open("barcode_ui.py").read().split("async def s_found")[0])
async def s(pg, net, mode):
  await pg.evaluate("__porsiya.openAdd()"); await pg.wait_for_timeout(700)
  await pg.evaluate("document.querySelector('#h-cam').click()"); await pg.wait_for_timeout(1500)
  await pg.screenshot(path="/tmp/camx.png")
asyncio.run(run("/tmp/bct/cam_blank.y4m", s))
