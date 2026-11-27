# достижение «Задания недели»: серия недель подряд с выполненным заданием (этапы 1, 2, 4, 8, 12)
import asyncio, json
from playwright.async_api import async_playwright
TG = open("t5.py").read().split('TG_STUB="""')[1].split('"""')[0]
ISS = []
def ok(c, m):
  if not c: ISS.append(m)
async def main():
  async with async_playwright() as p:
    b = await p.chromium.launch()
    for lang in ["ru", "en", "kk", "uz"]:
      ctx = await b.new_context(viewport={"width": 390, "height": 844}); pg = await ctx.new_page()
      errs = []; pg.on("pageerror", lambda e: errs.append(str(e)))
      await pg.route("**/*", lambda r: r.fulfill(status=200, content_type="application/javascript", body=TG) if "telegram.org" in r.request.url else (r.abort() if "workers.dev" in r.request.url or "google" in r.request.url else r.continue_()))
      await pg.goto(f"http://localhost:8765/?demo&lang={lang}"); await pg.wait_for_timeout(2200)
      # истории: (список ok по неделям, ожидаемая лучшая серия)
      cases = [([], 0), ([1], 1), ([1, 1, 0, 1], 2), ([1, 1, 1, 1, 0], 4), ([0] * 3 + [1] * 9, 9), ([1] * 13, 13)]
      for hist, best in cases:
        r = await pg.evaluate("""(h) => { const S = __porsiya.wk.S(); const m = new Date(2026, 5, 1);
          S.wk = S.wk || {}; S.wk.h = h.map((o, i) => { const d = new Date(m); d.setDate(d.getDate() + 7 * i); const k = d.toISOString().slice(0, 10); return { w: k, from: k, it: [{ m: 'pro', n: 3, g: o ? 3 : 1 }], ok: !!o }; });
          let st = 0; h.forEach((o) => st = o ? st + 1 : 0); S.wk.st = st; delete S.wk.best;
          const a = __porsiya.fx.achList().find((x) => x.id === 'wkser'); return a ? { val: a.val, st: a.st, next: a.next, d: a.d, t: a.t } : null; }""", hist)
        ok(r is not None, f"{lang}: нет достижения");
        if not r: continue
        ok(r["val"] == best, f"{lang} {hist}: серия {r['val']} ожидалась {best}")
        exp = sum(1 for t in [1, 2, 4, 8, 12] if best >= t) + (1 if best >= 18 else 0)
        ok(r["st"] == exp, f"{lang} {hist}: этап {r['st']} ожидался {exp}")
      # лучшая серия сохраняется, даже если история обрезана (26 недель)
      r = await pg.evaluate("""() => { const S = __porsiya.wk.S(); S.wk.h = []; S.wk.st = 0; S.wk.best = 7; return __porsiya.fx.achList().find((x) => x.id === 'wkser').val; }""")
      ok(r == 7, f"{lang}: best не учтён ({r})")
      # мусор в best
      r = await pg.evaluate("""() => { const S = __porsiya.wk.S(); S.wk.best = 'abc'; S.wk.h = [null, {ok: true}, 5]; return __porsiya.fx.achList().find((x) => x.id === 'wkser').val; }""")
      ok(r == 1, f"{lang}: мусор дал {r}")
      # экран достижений открывается, текст переведён
      await pg.evaluate("""() => { const S = __porsiya.wk.S(); S.wk.best = 3; S.wk.h = []; __porsiya.wk.render(); }""")
      await pg.evaluate("document.querySelectorAll('.celeb,.coach,.ach-ban').forEach(e=>e.remove())")
      await pg.click("#t-streak"); await pg.wait_for_timeout(900)
      txt = await pg.inner_text("#sh-body")
      want = {"ru": "Задания недели", "en": "Weekly tasks", "kk": "Апта тапсырмалары", "uz": "Hafta vazifalari"}[lang]
      ok(want in txt, f"{lang}: на экране нет «{want}»")
      if lang != "ru": ok("Выполняй" not in txt and "Выполни " not in txt, f"{lang}: русский текст на экране")
      if lang == "ru": await pg.screenshot(path="/tmp/achwk.png", full_page=False)
      ok(not errs, f"{lang}: ошибки {errs}")
      await ctx.close()
    # без задания недели (NOMI_WK = false) достижения нет
    ctx = await b.new_context(); pg = await ctx.new_page()
    await pg.add_init_script("window.NOMI_WK = false")
    await pg.route("**/*", lambda r: r.fulfill(status=200, content_type="application/javascript", body=TG) if "telegram.org" in r.request.url else (r.abort() if "workers.dev" in r.request.url or "google" in r.request.url else r.continue_()))
    await pg.goto("http://localhost:8765/?demo&lang=ru"); await pg.wait_for_timeout(2000)
    r = await pg.evaluate("() => !!__porsiya.fx.achList().find((x) => x.id === 'wkser')")
    ok(not r, "при выключенном задании достижение есть")
    await b.close()
  print("ISSUES", ISS if ISS else "none")
asyncio.run(main())
