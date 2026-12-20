"""20.12: в карточке «7 дней» окон БЖУ незаконченный сегодняшний день не тянет среднее вниз; у новичка с одним днём считается как раньше."""
import os
from playwright.sync_api import sync_playwright
from macro_coach_cards import NOW, dataset
from meal_rhythm import page_for

SET = """([today, todayP, pastP, pastDays]) => {
  const s = __porsiya.S(); Object.keys(s.days).forEach(d => delete s.days[d]);
  const t = Date.parse(today + 'T12:00:00Z');
  for (let i = 0; i <= pastDays; i++) {
    const d = new Date(t - i * 864e5).toISOString().slice(0, 10), p = i ? pastP : todayP;
    s.days[d] = [{id: d + '-a', n: 'Курица', k: p * 4 + 400, p, f: 10, c: 60, g: 200, meal: 'lunch', t: Date.parse(d + 'T12:00:00Z')}];
  }
}"""

def avg_text(p):
    p.locator("#c-p").click()
    s = p.locator("#mw").locator("..").locator(".card-s").inner_text().strip()
    p.locator("#sh-close").click()
    return s

def main():
    chromium = os.environ.get("NOMI_TEST_CHROMIUM")
    opts = dict(executable_path=chromium, args=["--no-sandbox"]) if chromium else {}
    issues = []
    with sync_playwright() as w:
        b = w.chromium.launch(**opts)
        ctx, p, errors = page_for(b, "ru", dataset("light"), width=390, now=NOW)
        p.locator("#sh-close").click()
        today = p.evaluate("__porsiya.todayKey ? __porsiya.todayKey() : new Date(Date.now()+5*36e5).toISOString().slice(0,10)")
        p.evaluate(SET, [today, 10, 100, 6])
        s = avg_text(p)
        if "В среднем 100 г" not in s: issues.append("сегодня утром тянет среднее: " + s)
        p.evaluate(SET, [today, 30, 0, 0])
        s = avg_text(p)
        if "В среднем 30 г" not in s: issues.append("новичок с одним днём: " + s)
        if errors: issues.append(str(errors))
        ctx.close(); b.close()
    print("ISSUES " + ("none" if not issues else "\n" + "\n".join(issues)))

if __name__ == "__main__":
    main()
