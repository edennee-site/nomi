# 2.1.644: карточка цели в разборе Nomi: заголовок не спорит с цифрами (по плану / стоит / не снижается / медленнее / быстрее / цель)
import asyncio, datetime
from playwright.async_api import async_playwright
T = datetime.date.today()
def k(d): return (T - datetime.timedelta(days=d)).isoformat()
# (название, тип, дней с начала плана, вес на старте, вес ~14 дней назад, вес сейчас, цель)
CASES = []
for typ, st, tg in [("lose", 80, 70), ("gain", 70, 78)]:
    s = 1 if typ == "gain" else -1
    for name, ago, w14, now in [
        ("стоит, план 30 дней", 30, st, st), ("стоит, план 10 дней (рано)", 10, st, st),
        ("в нужную сторону", 30, st + s*0.4, st + s*0.9), ("не в ту сторону +0,5", 30, st, st - s*0.5),
        ("сильно отстаёт", 60, st, st), ("не в ту сторону, план 16 дней", 16, st, st - s*0.5), ("быстрее плана", 30, st + s*0.8, st + s*3), ("чуть в нужную 0,05", 30, st, st + s*0.05),
        ("цель достигнута", 120, tg - s*0.3, tg + s*0.2)]:
        CASES.append((typ, name, ago, st, w14, now, tg))
async def main():
    I = []
    async with async_playwright() as p:
        b = await p.chromium.launch(); pg = await b.new_page(); errs = []; pg.on("pageerror", lambda e: errs.append(str(e)))
        await pg.goto("http://localhost:8765/?demo=1&lang=ru"); await pg.wait_for_timeout(2500)
        for typ, name, ago, st, w14, now, tg in CASES:
            ws = {k(ago): st, k(14): w14, k(7): (w14 + now) / 2, k(1): now}
            r = await pg.evaluate("""([typ, sd, st, tg, ws]) => { const S = __porsiya.S(); S.profile.goal = typ; S.manual = null; S.plan = { type: typ, start: st, startDate: sd, target: tg, pace: 1 }; S.weights = ws; S.brk = null;
              const g = __porsiya.nomi.goal(), pi = __porsiya.nomi.pinfo(); return g ? { t: g.t, s: g.s, diff: pi && pi.diff, wk: pi && pi.wk } : null; }""", [typ, k(ago), st, tg, ws])
            dlt = now - w14; dir = 1 if typ == "gain" else -1
            line = f"{typ:4} {name:28} → {r and r['t']} | {r and r['s']} (diff {r and round(r['diff'] or 0, 2)}, wk {r and r['wk']})"
            print(line)
            if not r: I.append("нет карточки: " + name); continue
            t = r["t"]
            if t == "Вес идёт по плану" and dlt * dir < 0.1: I.append("по плану, хотя вес не сдвинулся: " + typ + " " + name)
            if t in ("Вес пока стоит",) and abs(dlt) >= 0.3: I.append("«стоит», а вес сдвинулся: " + name)
            if t == "Вес пока не снижается" and typ != "lose": I.append("не снижается на наборе")
            if t == "Вес пока не растёт" and typ != "gain": I.append("не растёт на похудении")
            if name == "цель достигнута" and t != "Цель достигнута": I.append("цель не засчитана " + typ)
        if errs: I.append("ошибки " + errs[0][:100])
        await b.close()
    print("ISSUES", "; ".join(I) if I else "none")
asyncio.run(main())
