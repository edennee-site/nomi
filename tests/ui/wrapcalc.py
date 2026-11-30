# 2.1.330: проверка расчётов итогов месяца на известных данных (ждать ISSUES none)
import asyncio
from playwright.async_api import async_playwright
JS = r"""
() => {
  const S = __porsiya.S(), pad = (n) => String(n).padStart(2, "0"), key = (d) => `2026-10-${pad(d)}`;
  S.days = {}; S.weights = {}; S.plan = null; S.profile.goal = "keep"; S.profile.manual = { on: true, k: 2000, p: 100, f: 70, c: 250 }; S.settings.carry = false;
  S.profile.train = Object.assign({}, S.profile.train || {}, { days: [] });
  const out = { };
  // 20 дней: 1..20. Днём: завтрак 8:00 400 ккал, обед 13:00 700, ужин 19:00 900 (всего 2000). В дни 1..10 ещё 23:00 мелочь 50 ккал (5 штук по 10)
  for (let d = 1; d <= 20; d++) {
    const t = (h) => +new Date(2026, 9, d, h, 0);
    const arr = [
      { id: "b" + d, n: "Овсянка", g: 200, k: 400, p: 20, f: 10, c: 60, meal: "breakfast", t: t(8), src: "photo" },
      { id: "l" + d, n: "Плов", g: 300, k: 700, p: 30, f: 25, c: 90, meal: "lunch", t: t(13), src: "manual" },
      { id: "d" + d, n: "Курица с рисом", g: 350, k: 900, p: d <= 15 ? 60 : 20, f: 20, c: 100, meal: "dinner", t: t(19), src: "photo" } ];
    if (d <= 10) for (let i = 0; i < 5; i++) arr.push({ id: "s" + d + i, n: "Орех " + i, g: 2, k: 10, p: 0, f: 1, c: 0, meal: "snack", t: t(23), src: "manual" });
    S.days[key(d)] = arr;
  }
  S.weights[key(2)] = 70; S.weights[key(20)] = 70;
  const w = __porsiya.wrapData(2026, 9);
  return { hours: w.hours, n: w.n, entries: w.entries, photos: w.photos, pct: w.pct, avgK: w.avgK, inNorm: w.inNorm, proDays: w.proDays, late: w.late, meals: w.meals, bf: w.bf, dn: w.dn, lu: w.lu, nm: w.nmAvg, w: w.w, top: w.top.map(x => [x.n, x.c]), nick: w.nick[1] };
}
"""
async def main():
  async with async_playwright() as p:
    b = await p.chromium.launch(); pg = await b.new_page()
    await pg.goto("http://localhost:8765/?demo=1&lang=ru"); await pg.wait_for_timeout(2500)
    r = await pg.evaluate(JS); iss = []
    def chk(c, m):
      if not c: iss.append(m)
    h = r["hours"]
    chk(h[19] == 900*20 and h[13] == 700*20 and h[8] == 400*20 and h[23] == 50*10, f"часы по калориям {h[8]},{h[13]},{h[19]},{h[23]}")
    chk(h.index(max(h)) == 19, "пик не в 19:00")
    chk(r["n"] == 20, "дней"); chk(r["entries"] == 20*3 + 50, f"блюд {r['entries']}"); chk(r["photos"] == 40, "по фото")
    avg = (2000*20 + 500) / 20
    chk(abs(r["avgK"] - avg) < 0.01, f"средние ккал {r['avgK']}")
    chk(abs(r["pct"] - avg / 2000) < 0.001, f"процент нормы {r['pct']}")
    chk(r["inNorm"] == 20, f"дней в норме {r['inNorm']}")
    chk(r["proDays"] == 15, f"дней с белком {r['proDays']}")
    chk(r["late"] == 0, f"поздних дней {r['late']} (мелочь после 22 не должна считаться)")
    chk(abs(r["meals"] - (10*4 + 10*3) / 20) < 0.01, f"приёмов {r['meals']}")
    chk(r["bf"] == 480 and r["lu"] == 780 and r["dn"] == 1140, f"время {r['bf']} {r['lu']} {r['dn']}")
    chk(abs(r["nm"]["p"] - 100) < 0.01 and abs(r["nm"]["f"] - 70) < 0.01, f"норма БЖУ {r['nm']}")
    chk(r["w"] and r["w"]["from"] == 70 and r["w"]["to"] == 70, f"вес {r['w']}")
    chk(r["top"][0][1] == 20, f"блюдо месяца {r['top'][:2]}")
    chk(r["nick"] == "Белковый стратег", f"прозвище {r['nick']}")
    print(r["nick"], round(r["pct"],3), r["late"], r["proDays"])
    print("ISSUES", iss or "none"); await b.close()
asyncio.run(main())
