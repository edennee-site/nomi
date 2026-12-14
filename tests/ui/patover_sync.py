# Run against the local Nomi server at port 8765 (override with NOMI_TEST_URL).
# Uses the real client serializer, a stub Telegram and no external services.
from pathlib import Path
from urllib.parse import urlsplit
import os
from playwright.sync_api import sync_playwright

base = os.environ.get("NOMI_TEST_URL", "http://localhost:8765/").rstrip("/")
tg = Path(__file__).with_name("t5.py").read_text().split('TG_STUB="""')[1].split('"""')[0]
tg = tg.replace("initData:''", "initData:'mock=1'")
with sync_playwright() as p:
    browser = p.chromium.launch()
    page = browser.new_page(viewport={"width": 390, "height": 844})
    def route(r):
        host = urlsplit(r.request.url).hostname
        if host == "telegram.org":
            return r.fulfill(status=200, content_type="application/javascript", body=tg)
        if host in ("localhost", "127.0.0.1"):
            return r.continue_()
        if host and host.endswith(".workers.dev"):
            return r.fulfill(status=200, content_type="application/json", body='{"ok":true}')
        return r.abort()
    page.route("**/*", route)
    page.goto(base + "/")
    page.wait_for_function("typeof __porsiya !== 'undefined'")
    with page.expect_request(lambda req: req.method == "POST" and req.url.endswith("/sync") and (req.post_data_json or {}).get("pat") is not None) as request:
        page.evaluate("""() => {
          const p = __porsiya;
          p.simTip({v: 1, onboarded: true, profile: {name: 'Test', sex: 'm', age: 35, height: 176, weight: 80, goal: 'lose'}, days: {}, weights: {}, settings: {carry: false}});
          for (let i=0; i<=12; i++) {
            const d = new Date();
            d.setDate(d.getDate() - i);
            const key = `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
            const k = Math.round(p.dayNorm(key) * ((i === 0 || i === 2 || i === 5) ? 1.36 : 1));
            p.state.days[key] = [{id: key, n: 'Meal', k, g: 300, p: 80, f: 20, c: 20, meal: 'lunch', t: +d, src: 'manual'}];
          }
          p.save();
        }""")
    summary = request.value.post_data_json
    assert summary["pat"] == {"g": "lose", "n": 12, "o": 0, "u": 0, "overDays": 2}, summary["pat"]
    assert summary["k"] > 1.3 * summary["nk"], summary
    print("ISSUES none")
    browser.close()
