# Советы «часто выше/ниже нормы» и набор на ужин на 4 языках (2.1.274): текст переведён, без кириллицы в en/uz
import datetime, json, sys
from playwright.sync_api import sync_playwright
exec(open('/home/claude/ptest/mealsug.py').read().split("# разные дни")[0])
LANG = sys.argv[1] if len(sys.argv) > 1 else "en"; iss = []
def st_pat(goal, mult, man=False):
    s = state(goal, [("Овсянка", 250, 8, "breakfast")], True)
    # прошлые 7 дней: калории = норма × mult (две записи в день, чтобы недобор засчитывался)
    return s, mult, man
with sync_playwright() as p:
    b = p.chromium.launch(); pg = b.new_page(viewport={"width": 390, "height": 844})
    def h(r):
        u = r.request.url
        if "telegram.org" in u: return r.fulfill(status=200, content_type="application/javascript", body=TG)
        if "workers.dev" in u or "google" in u or "gstatic" in u: return r.abort()
        r.continue_()
    pg.route("**/*", h); pg.clock.install(time=END + datetime.timedelta(hours=19, minutes=30)); pg.goto(f"http://localhost:8765/?demo=1&lang={LANG}"); pg.wait_for_timeout(2000)
    errs = []; pg.on("pageerror", lambda e: errs.append(str(e)))
    texts = []
    for goal in ("lose", "keep", "gain", "man"):
        for mult in (1.35, 0.6, 1.0, -1):
            s = state("keep" if goal == "man" else goal, [("Овсянка", 250, 8, "breakfast")], True)
            if goal == "man": s["profile"]["manual"] = {"on": True, "k": 2200, "p": 140, "f": 70, "c": 250}
            r = pg.evaluate("""([s, mult]) => { const P = __porsiya; P.simTip(s); const S = P.state;
              const keys = Object.keys(S.days).sort().slice(-15, -1);
              keys.forEach((k, i) => { const nk = P.dayNorm(k), mm = mult < 0 ? (i % 2 ? 0.45 : 1.6) : mult; const L = S.days[k]; const tot = L.reduce((a, e) => a + e.k, 0); const f = nk * mm / tot; L.forEach((e) => { e.k = Math.round(e.k * f); }); });
              const L = P.coachList().filter((m) => /^pat|^week$/.test(m.key)); return L.map((m) => [m.key, m.t, m.x]); }""", [s, mult])
            texts += [x for x in r]
            if mult == -1 and not any(x[0] == "patsw" for x in r): iss.append(f"нет «скачут» {goal}")
            if mult != 1.0 and not r: iss.append(f"нет совета {goal} {mult}")
    # перевод: вставляем в страницу и ждём переводчик
    tr = pg.evaluate("""async (T) => { const box = document.createElement("div"); document.body.appendChild(box); const out = [];
      for (const [k, t, x] of T) { box.innerHTML = `<b>${t}</b><p>${x}</p>`; await new Promise((r) => setTimeout(r, 120)); out.push(box.innerText); }
      box.innerHTML = `<p>Для ужина отлично подойдёт:</p><p>Отлично подойдёт:</p><p>Чтобы добрать:</p><p>Вместе около 800 ккал</p><p>Примерно столько можно съесть на ужин. Белок и жиры уже закрыты, остаток лучше добрать углеводами почти без жира. Если тяжело съесть столько, немного выйти за норму жиров не страшно: орехи или сыр добавят калорий меньшим объёмом. Например, на ужин:</p>`;
      await new Promise((r) => setTimeout(r, 150)); out.push(box.innerText); return out; }""", texts)
    miss = pg.evaluate("Object.keys((window.NOMI_I18N && NOMI_I18N.miss) || {})") if pg.evaluate("!!(window.NOMI_I18N && NOMI_I18N.miss)") else []
    for t in tr:
        print("—", t.replace("\n", " | "))
        if LANG in ("en", "uz") and any("а" <= ch <= "я" for ch in t.lower()): iss.append("кириллица: " + t[:80])
    print("MISS:", miss)
    if errs: iss.append(errs[:2])
    b.close()
print("ISSUES", iss if iss else "none")
