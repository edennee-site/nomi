# Слишком быстрое изменение веса (2.1.283): совет «Вес уходит/растёт очень быстро» по наклону веса за 4 недели, 4 языка
import datetime, sys
from playwright.sync_api import sync_playwright
TG = open("/home/claude/ptest/t5.py").read().split('TG_STUB="""')[1].split('"""')[0]
LANGS = sys.argv[1:] or ["ru", "en", "kk", "uz"]
NOW = datetime.datetime(2026, 11, 28, 13, 0)
iss = []
# (название, цель, ручная норма, стартовый вес, кг в неделю, дней от первого взвешивания, ожидаемый ключ/заголовок или None)
CASES = [
    ("похудение 1,6 кг/нед на 80 кг", "lose", False, 80, -1.6, 35, "уходит"),
    ("похудение 0,6 кг/нед", "lose", False, 80, -0.6, 35, None),
    ("похудение быстро, но первые 2 недели (вода)", "lose", False, 80, -2.0, 14, None),
    ("набор 0,7 кг/нед на 65 кг", "gain", False, 65, 0.7, 35, "растёт"),
    ("набор 0,25 кг/нед", "gain", False, 65, 0.25, 35, None),
    ("поддержание, вес падает быстро", "keep", False, 75, -1.2, 40, "уходит"),
    ("поддержание, вес растёт быстро", "keep", False, 75, 0.6, 40, "растёт"),
    ("похудение, вес растёт (не про скорость похудения)", "lose", False, 80, 0.6, 35, None),
    ("набор, вес падает", "gain", False, 65, -1.0, 35, None),
    ("ручная норма, вес уходит быстро", "keep", True, 90, -1.5, 35, "уходит"),
    ("два взвешивания", "lose", False, 80, -2, 35, "2pts"),
    ("колебания воды ±1 кг без тренда", "lose", False, 80, 0.0, 35, "noise"),
]
with sync_playwright() as p:
    b = p.chromium.launch()
    for lang in LANGS:
        pg = b.new_page(viewport={"width": 390, "height": 844}); errs = []
        pg.on("pageerror", lambda e: errs.append(str(e)))
        def h(r):
            u = r.request.url
            if "telegram.org" in u: return r.fulfill(status=200, content_type="application/javascript", body=TG)
            if "workers.dev" in u or "google" in u or "gstatic" in u: return r.abort()
            r.continue_()
        pg.route("**/*", h); pg.clock.install(time=NOW); pg.goto(f"http://localhost:8765/?demo=1&lang={lang}"); pg.wait_for_timeout(1800)
        for name, goal, man, w0, kgw, span, want in CASES:
            r = pg.evaluate("""([goal, man, w0, kgw, span, mode]) => { const P = __porsiya;
              P.simTip({ v: 1, onboarded: true, profile: { name: "P", sex: "m", age: 30, height: 178, weight: w0, goal, steps: 0, train: { n: 0, min: 60, type: "strength" }, manual: { on: man, k: 2000, p: 120, f: 70, c: 220 } }, days: {}, weights: {}, settings: { carry: false } });
              const S = P.state, now = new Date(); S.weights = {}; S.settings.coach = {};
              const dk = (d) => d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
              const days = mode === "2pts" ? [span, 0] : Array.from({ length: Math.floor(span / 3) + 1 }, (_, i) => span - i * 3);
              days.forEach((d, i) => { const t = new Date(now); t.setDate(t.getDate() - d); const noise = mode === "noise" ? (i % 2 ? 1 : -1) : (i % 3 - 1) * 0.2; S.weights[dk(t)] = Math.round((w0 + kgw * (span - d) / 7 + noise) * 10) / 10; });
              // еда последних дней в норме, чтобы не мешали другие советы
              for (let i = 1; i <= 10; i++) { const t = new Date(now); t.setDate(t.getDate() - i); const k = dk(t), nk = P.dayNorm(k); S.days[k] = ["breakfast", "lunch", "dinner"].map((m, j) => ({ id: k + j, n: "Гречка с курицей", k: Math.round(nk / 3), p: 30, f: 10, c: 50, g: 300, meal: m, t: +t - j * 3600e3, src: "manual" })); }
              const L = P.coachList().filter((m) => m.key === "fastw"); return L.map((m) => [m.t, m.x]); }""", [goal, man, w0, kgw, span, want if want in ("2pts", "noise") else ""])
            exp = want if want not in ("2pts", "noise") else None
            got = r[0][0] if r else None
            if exp is None and r: iss.append(f"{lang} {name}: лишний совет «{got}»")
            if exp and not r: iss.append(f"{lang} {name}: нет совета")
            if exp and r and exp not in r[0][0]: iss.append(f"{lang} {name}: не тот совет «{got}»")
            if r and lang == "ru" and ("NaN" in r[0][1] or "undefined" in r[0][1]): iss.append(f"мусор {r[0][1]}")
            if r and lang == "ru": print(f"  {name}: {r[0][0]} | {r[0][1][:150]}")
            # перевод
            if r and lang != "ru":
                tr = pg.evaluate("""async ([t, x]) => { const box = document.createElement("div"); document.body.appendChild(box); box.innerHTML = `<b>${t}</b><p>${x}</p>`; await new Promise((r) => setTimeout(r, 150)); const o = box.innerText; box.remove(); return o; }""", r[0])
                if any("а" <= ch <= "я" for ch in tr.lower()) and lang in ("en", "uz"): iss.append(f"{lang} не переведено: {tr[:120]}")
                if lang == "kk" and any(w in tr for w in ("Последние", "Безопасный", "Ешь ")): iss.append(f"kk не переведено: {tr[:120]}")
                if name.startswith("похудение 1,6") or name.startswith("набор 0,7"): print(f"  {lang}: {tr[:200]!r}")
        if errs: iss.append(f"{lang} ошибки {errs[:2]}")
        pg.close()
    b.close()
print("ISSUES", iss if iss else "none")
