# 2.1.424: «Пересчитать план» и уточнение нормы сдвигают план, а не начинают заново.
# Проверки: стартовый вес тот же, пройденный путь (done) тот же, отставание/опережение ≈ 0,
# срок цели сдвигается в нужную сторону, дата старта не позже сегодня, без пройденного пути — старт от текущего веса.
# Запуск: python3 -m http.server 8765 в корне репозитория, затем python3 planslip.py
from playwright.sync_api import sync_playwright
import datetime, json

URL = "http://localhost:8765/?demo=adapt&lang=ru"
ISS = []
today = datetime.date.today()
def ago(n): return (today - datetime.timedelta(days=n)).isoformat()

INFO = """(()=>{const p=__porsiya.pinfo(), P=__porsiya.S().plan;
 return {sd:P.startDate, st:P.start, pace:P.pace, done:+p.done.toFixed(3), diff:+p.diff.toFixed(2), end:p.end.toISOString().slice(0,10), tw:p.tw, reached:p.reached, wrong:p.wrong}})()"""

CASES = [
  # имя, план, ожидание: slip (сдвиг) / reset (старт от текущего веса) / none
  ("похудение, отстаёт, пройдено ~45%", dict(type="lose", start=89, startDate=ago(120), target=78, pace=1), "slip"),
  ("похудение, отстаёт сильно", dict(type="lose", start=92, startDate=ago(200), target=78, pace=2), "slip"),
  ("похудение, впереди плана", dict(type="lose", start=86, startDate=ago(10), target=78, pace=0), "slip"),
  ("похудение, вес ушёл вверх (не туда)", dict(type="lose", start=82, startDate=ago(60), target=74, pace=1), "reset"),
  ("похудение, вес почти у старта", dict(type="lose", start=84.3, startDate=ago(60), target=74, pace=1), "slip"),
  ("похудение, неделя на поддержании внутри", dict(type="lose", start=89, startDate=ago(120), target=78, pace=1, brk={"from": ago(40), "to": ago(33)}), "slip"),
  ("набор, отстаёт, пройдено ~50%", dict(type="gain", start=78, startDate=ago(120), target=90, pace=2), "slip"),
  ("набор, впереди плана", dict(type="gain", start=82, startDate=ago(14), target=95, pace=0), "slip"),
  ("набор, вес ушёл вниз", dict(type="gain", start=86, startDate=ago(50), target=95, pace=1), "reset"),
  ("цель достигнута", dict(type="lose", start=95, startDate=ago(300), target=84.5, pace=1), "none"),
  ("отставание меньше дня", None, "none"),
]

with sync_playwright() as p:
  b = p.chromium.launch()
  pg = b.new_page(viewport={"width": 390, "height": 844})
  errs = []; pg.on("pageerror", lambda e: errs.append(str(e)))
  pg.goto(URL); pg.wait_for_timeout(2500)
  for name, plan, exp in CASES:
    if plan is None:
      # план точно по тренду: сдвиг не нужен
      pg.evaluate("p => Object.assign(__porsiya.S().plan, p, {brk: undefined})", dict(type="lose", start=89, startDate=ago(120), target=78, pace=1))
      pg.evaluate("__porsiya.planSlip()")
      plan = pg.evaluate("Object.assign({}, __porsiya.S().plan)")
    pg.evaluate("p => { const P = __porsiya.S().plan; delete P.brk; Object.assign(P, p); }", plan)
    a = pg.evaluate(INFO)
    pg.evaluate("__porsiya.planSlip()")
    z = pg.evaluate(INFO)
    bad = []
    if z["sd"] > today.isoformat(): bad.append("старт в будущем")
    if exp == "slip":
      if z["st"] != a["st"]: bad.append("стартовый вес изменился")
      if abs(z["done"] - a["done"]) > 0.001: bad.append("пройденный путь изменился")
      if abs(z["diff"]) > 0.15: bad.append(f"отставание осталось {z['diff']}")
      if a["diff"] < 0 and not z["end"] > a["end"]: bad.append("срок не сдвинулся позже")
      if a["diff"] > 0 and not z["end"] < a["end"]: bad.append("срок не сдвинулся раньше")
    if exp == "reset":
      if z["sd"] != today.isoformat() or abs(z["st"] - round(a["tw"], 1)) > 0.05: bad.append("не начат от текущего веса")
      if z["done"] != 0: bad.append("done не 0")
    if exp == "none":
      if (z["sd"], z["st"]) != (a["sd"], a["st"]): bad.append("план изменился, хотя не должен")
    print(("OK  " if not bad else "BAD ") + name, f"| done {a['done']}→{z['done']} diff {a['diff']}→{z['diff']} конец {a['end']}→{z['end']} старт {a['sd']}→{z['sd']}", "; ".join(bad))
    ISS += [name + ": " + x for x in bad]

  # интерфейс: «Сверка с целью» кнопки, уточнение нормы с отменой, «Вес стоит»
  def setp(pl):
    pg.evaluate("p => { const P = __porsiya.S().plan; delete P.brk; Object.assign(P, p); }", pl)
  for act in ["shift", "faster", "slower"]:
    setp(dict(type="lose", start=89, startDate=ago(120), target=78, pace=1))
    a = pg.evaluate(INFO)
    pg.evaluate("__porsiya.planCheck()"); pg.wait_for_timeout(600)
    btn = pg.locator(f'[data-pc="{act}"]')
    if not btn.count():
      print("    (нет кнопки", act, "в этой ситуации)"); pg.evaluate("__porsiya.closeSheet && __porsiya.closeSheet()"); pg.wait_for_timeout(500); continue
    pg.evaluate(f"""[...document.querySelectorAll('[data-pc="{act}"]')].pop().click()"""); pg.wait_for_timeout(700)
    z = pg.evaluate(INFO); t = pg.locator(".toast").inner_text() if pg.locator(".toast").count() else ""
    bad = []
    if z["st"] != a["st"]: bad.append("стартовый вес изменился")
    if abs(z["done"] - a["done"]) > 0.001: bad.append("пройденный путь изменился")
    if abs(z["diff"]) > 0.15: bad.append(f"отставание {z['diff']}")
    print(("OK  " if not bad else "BAD ") + "кнопка " + act, f"| темп {a['pace']}→{z['pace']} done {a['done']}→{z['done']} diff {a['diff']}→{z['diff']} |", t.replace("\n", " "), "; ".join(bad))
    ISS += ["кнопка " + act + ": " + x for x in bad]
    pg.evaluate("__porsiya.closeSheet && __porsiya.closeSheet()"); pg.wait_for_timeout(500)

  # смена темпа (кнопки «Ускорить»/«Замедлить» делают pace±1 и planSlip)
  for d in (1, -1):
    setp(dict(type="lose", start=89, startDate=ago(120), target=78, pace=1)); a = pg.evaluate(INFO)
    pg.evaluate(f"(()=>{{const P=__porsiya.S().plan; P.pace += {d}; __porsiya.planSlip();}})()"); z = pg.evaluate(INFO)
    bad = [x for x, c in [("стартовый вес изменился", z["st"] != a["st"]), ("пройденный путь изменился", abs(z["done"] - a["done"]) > 0.001), (f"отставание {z['diff']}", abs(z["diff"]) > 0.15), ("старт в будущем", z["sd"] > today.isoformat())] if c]
    print(("OK  " if not bad else "BAD ") + ("ускорить" if d > 0 else "замедлить"), f"| темп {a['pace']}→{z['pace']} done {a['done']}→{z['done']} diff {a['diff']}→{z['diff']} конец {a['end']}→{z['end']}", "; ".join(bad))
    ISS += [("темп " + str(d)) + ": " + x for x in bad]
  pg.goto(URL); pg.wait_for_timeout(2500)
  setp(dict(type="lose", start=89, startDate=ago(120), target=78, pace=1)); pg.evaluate("__porsiya.refreshAll && __porsiya.refreshAll()"); pg.wait_for_timeout(500)
  a = pg.evaluate(INFO); txt = pg.locator(".smart").first.inner_text() if pg.locator(".smart").count() else ""
  if "прогресс сохранится" not in txt: ISS.append("уточнение: нет фразы про прогресс")
  if pg.locator("#sm-ok").count():
    pg.click("#sm-ok"); pg.wait_for_timeout(700); z = pg.evaluate(INFO)
    ok = z["st"] == a["st"] and abs(z["done"] - a["done"]) < 0.001 and abs(z["diff"]) < 0.15
    pg.click(".toast button"); pg.wait_for_timeout(500); u = pg.evaluate(INFO)
    ok2 = (u["sd"], u["st"]) == (a["sd"], a["st"])
    print(("OK  " if ok and ok2 else "BAD ") + "уточнение нормы + отмена", f"| done {a['done']}→{z['done']} diff {a['diff']}→{z['diff']} отмена вернула: {ok2}")
    if not ok: ISS.append("уточнение: план сдвинут неверно")
    if not ok2: ISS.append("уточнение: отмена не вернула план")
  else: ISS.append("уточнение: нет карточки")
  b.close()
  if errs: ISS += ["ошибка JS: " + e for e in errs]
print("ISSUES", "none" if not ISS else "\n" + "\n".join(ISS))
