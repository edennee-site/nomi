import asyncio
exec(open("bcfuzz.py").read().split("async def s_fuzz")[0])
async def s(pg, net, mode):
  await manual(pg,"4600000000039"); await pg.wait_for_timeout(900)
  print("presets visible:", await pg.evaluate("getComputedStyle(document.querySelector('.presets')).display"))
  el=await pg.query_selector(".portion"); await el.screenshot(path="/tmp/bcsrc1.png")
  await close(pg); await manual(pg,"4600000000091"); await pg.wait_for_timeout(900)
  print("presets visible 2:", await pg.evaluate("getComputedStyle(document.querySelector('.presets')).display"))
asyncio.run(run("/tmp/bct/cam_nf.y4m", s, perm=False))
