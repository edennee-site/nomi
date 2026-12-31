# 2.1.750 «Разбор от Nomi» после паузы: серия до паузы помнится («Пауза 4 дня / До неё было 4 недели без пропусков»), а не хвалится как идущая.
# Запуск: python3 tests/ui/nomipause.py   (нужен python3 -m http.server 8765 из корня репозитория)
import sys, json, re
from playwright.sync_api import sync_playwright
GEN = r"""
([gap, weeks, eaten, hole, lang]) => {
  const key = (d) => d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
  const at = (i) => { const d = new Date(); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() - i); return d; };
  const prof = { name: "Тест", sex: "m", age: 30, height: 178, weight: 78, goal: "keep", train: { n: 0 }, steps: 0, manual: { on: false } };
  const base = { onboarded: true, profile: prof, plan: null, days: {}, weights: {}, settings: { carry: false } };
  const P = window.__porsiya; P.nomi.sim(base);
  const food = (k, d, r) => { const nm = P.wk.nf(k), K = nm.k * r; return [["breakfast", 8, .3], ["lunch", 13, .4], ["dinner", 19, .3]].map(([m, h, w], j) => { const t = new Date(d); t.setHours(h, 0, 0, 0); return { id: k + j, n: m === "dinner" ? "Курица с рисом" : "Овсянка", g: 300, k: Math.round(K * w), p: +(nm.p * w).toFixed(1), f: +(nm.f * w).toFixed(1), c: +(nm.c * w).toFixed(1), meal: m, t: t.getTime() }; }); };
  const last = at(gap + 1), wd = (last.getDay() + 6) % 7, sunday = wd === 6, tail = sunday ? 0 : wd + 1, days = {};
  // записи: целые недели до недели последнего дня и сама она до последнего дня
  for (let i = gap + 1; i < gap + 1 + tail + weeks * 7; i++) { const d = at(i); days[key(d)] = food(key(d), d, 1); }
  if (hole && weeks >= 2) delete days[key(at(gap + 1 + tail + 3))];
  if (eaten) { const d = at(0); days[key(d)] = food(key(d), d, .4); }
  base.days = days; const R = P.nomi.sim(base);
  return { mem: R.mem || null, all: JSON.stringify(R), wd: (new Date().getDay() + 6) % 7, tail };
}
"""
plural = lambda n, a, b, c: (c if 10 < abs(n) % 100 < 20 else a if abs(n) % 10 == 1 else b if 1 < abs(n) % 10 < 5 else c)
issues = []; n = 0; seen = set()
with sync_playwright() as p:
    b = p.chromium.launch(); pg = b.new_page(viewport={"width": 390, "height": 844})
    pg.goto("http://localhost:8765/?demo=1&nomi=1&lang=ru"); pg.wait_for_timeout(2000)
    for gap in range(0, 17):
        for weeks in (0, 1, 2, 3, 4, 5, 9, 21):
            for eaten in (False, True):
                for hole in (False, True):
                    R = pg.evaluate(GEN, [gap, weeks, eaten, hole, "ru"]); m = R["mem"]; n += 1; who = f"пауза {gap}, недель {weeks}, сегодня {'есть' if eaten else 'пусто'}{', дыра' if hole else ''}"
                    whole = 0 if hole and weeks >= 2 else weeks
                    want = (not eaten) and 2 <= gap <= 11 and whole >= 2
                    if want:
                        T = f"Пауза {gap} {plural(gap, 'день', 'дня', 'дней')}"; S = f"До неё {'была' if whole % 10 == 1 and whole % 100 != 11 else 'было'} {whole} {plural(whole, 'неделя', 'недели', 'недель')} без пропусков. Продолжай с сегодня."
                        if not m or m.get("t") != T or m.get("s") != S: issues.append(f"{who}: нет карточки паузы | {json.dumps(m, ensure_ascii=False)}")
                        else: seen.add((T, S))
                    elif m and m.get("t", "").startswith("Пауза"): issues.append(f"{who}: пауза не к месту | {json.dumps(m, ensure_ascii=False)}")
                    # похвала идущей серии не говорится, если на этой неделе до сегодня есть пропуск
                    if "подряд без пропусков" in R["all"] and gap >= 1 and R["wd"] >= 1: issues.append(f"{who}: похвала серии при пропуске на этой неделе | {json.dumps(m, ensure_ascii=False)}")
                    if re.search("undefined|NaN", R["all"]): issues.append(f"{who}: мусор в тексте")
    # окно на экране и переводы
    for lang in ("ru", "en", "kk", "uz"):
        pg2 = b.new_page(viewport={"width": 390, "height": 844}); pg2.goto(f"http://localhost:8765/?demo=1&nomi=1&lang={lang}"); pg2.wait_for_timeout(2000)
        pg2.evaluate(GEN, [4, 4, False, False, lang]); pg2.evaluate("window.__porsiya.nomi.sheet()"); pg2.wait_for_timeout(400)
        t = pg2.evaluate("document.querySelector('#sh-body').innerText").replace("\u00a0", " "); miss = pg2.evaluate("(window.NOMI_I18N&&NOMI_I18N.miss)?[...NOMI_I18N.miss]:[]")
        want = {"ru": "Пауза 4 дня", "en": "A 4-day pause", "kk": "4 күн үзіліс", "uz": "4 kunlik tanaffus"}[lang]; n += 1
        if want not in t: issues.append(f"{lang}: в окне нет «{want}» | {t[:300]}")
        if lang != "ru" and re.search("Пауза|До неё|Продолжай", t): issues.append(f"{lang}: русский остаток в окне | {t[:300]}")
        if [x for x in miss if "Пауза" in x or "До неё" in x]: issues.append(f"{lang}: нет перевода {miss}")
        if lang == "ru": pg2.screenshot(path="/tmp/deep/bot-pause.png")
        pg2.close()
    b.close()
print(n, "случаев;", len(seen), "разных строк паузы")
print("ISSUES", "none" if not issues else len(issues))
for x in issues[:25]: print(" ", x[:400])
