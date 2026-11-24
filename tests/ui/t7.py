import asyncio, json, sys
from playwright.async_api import async_playwright
TH=sys.argv[1] if len(sys.argv)>1 else "light"
O="/home/claude/ptest/v2/ob_"+TH+"_"
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch(); ctx=await b.new_context(viewport={"width":390,"height":844},color_scheme=TH); pg=await ctx.new_page()
    errs=[]; pg.on("pageerror",lambda e:errs.append(str(e)))
    async def gem(r):
      body={"candidates":[{"content":{"parts":[{"text":json.dumps({"items":[{"name":"Плов","category":"dish","grams":320,"kcal":610,"protein":18,"fat":28,"carbs":70},{"name":"Салат ачичук","category":"veg","grams":120,"kcal":45,"protein":1,"fat":2,"carbs":6}]})}]}}]}
      await r.fulfill(status=200,content_type="application/json",body=json.dumps(body))
    await pg.route("**/generativelanguage.googleapis.com/**",gem)
    await pg.route("**/fonts.g*/**",lambda r:r.abort()); await pg.route("**/*telegram.org*",lambda r:r.abort())
    await pg.goto("http://localhost:8765/"); await pg.wait_for_timeout(1200)
    await pg.screenshot(path=O+"s0.png"); await pg.click("[data-goal=gain]"); await pg.wait_for_timeout(900)
    for i in range(1,4):
      await pg.screenshot(path=O+f"s{i}.png"); await pg.click("#ob-next"); await pg.wait_for_timeout(700)
    await pg.wait_for_timeout(2200); await pg.screenshot(path=O+"res.png")
    await pg.click("#ob-done"); await pg.wait_for_timeout(1000); await pg.screenshot(path=O+"empty.png")
    await pg.evaluate("__porsiya.state.settings.key='test'")
    await pg.click("#fab"); await pg.wait_for_timeout(700); await pg.screenshot(path=O+"photo0.png")
    await pg.set_input_files("#f-gal","/home/claude/ptest/plate.jpg"); await pg.wait_for_timeout(900); await pg.click("#p-go"); await pg.wait_for_timeout(1800)
    await pg.screenshot(path=O+"photo1.png")
    await pg.click("[data-edit='0']"); await pg.wait_for_timeout(500)
    await pg.fill("[data-mv='0:k']","700"); await pg.dispatch_event("[data-mv='0:k']","input"); await pg.wait_for_timeout(300)
    await pg.fill("[data-name='1']","Салат из помидоров"); await pg.dispatch_event("[data-name='1']","input")
    await pg.fill("#p-hint","это не плов, а рис с курицей"); await pg.dispatch_event("#p-hint","input"); await pg.wait_for_timeout(400)
    await pg.screenshot(path=O+"photo2.png", full_page=False)
    print("foot:", await pg.inner_text("#sh-foot"), "sum:", await pg.inner_text("#r-sum"))
    await pg.click("#r-add"); await pg.wait_for_timeout(1500); await pg.screenshot(path=O+"after.png")
    print("entries:", await pg.evaluate("Object.values(__porsiya.state.days).flat().map(e=>[e.n,e.k,e.cat])")); print(errs); await b.close()
asyncio.run(main())
