"""Weekly task boundaries and calendar-week totals in multiple timezones."""
import os
from datetime import datetime, timezone
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright

BASE = os.environ.get("NOMI_TEST_URL", "http://localhost:8765")
CASES = [
    ("log", [], False), ("log", [("lunch", 1800, 100, 60, 0)], False),
    ("log", [("lunch", 900, 50, 30, 0), ("lunch", 900, 50, 30, 0)], False),
    ("log", [("lunch", 900, 50, 30, 0), ("dinner", 900, 50, 30, 0)], True),
    *[("kcal", [("lunch", x, 100, 75, 0)], ok) for x, ok in [(1799, False), (1800, True), (2000, True), (2200, True), (2201, False)]],
    *[("enough", [("lunch", x, 100, 75, 0)], ok) for x, ok in [(1799, False), (1800, True), (2350, True)]],
    *[("pro", [("lunch", 1800, x, 75, 0)], ok) for x, ok in [(89.9, False), (90, True), (100, True)]],
    *[("fat", [("lunch", k, 100, f, 0)], ok) for k, f, ok in [(1399, 80, False), (1400, 88, True), (1400, 88.1, False), (1500, 75, True)]],
    *[("sweet", [("lunch", k, 100, 75, sweet)], ok) for k, sweet, ok in [(1199, 0, False), (1200, 200, True), (1200, 201, False), (2000, 100, True)]],
]
RUN = """(cases) => {
  const P = __porsiya, S = P.wk.S(), now = new Date(), wd = (now.getDay() + 6) % 7;
  const key = d => [d.getFullYear(), String(d.getMonth()+1).padStart(2,'0'), String(d.getDate()).padStart(2,'0')].join('-');
  const day = n => {const d = new Date(now); d.setDate(d.getDate()+n); return key(d);};
  const meal = ([slot, k, p, f, sweet], i) => ({id:String(i), meal:slot, n:'Тест', k,p,f,c:25,sr:k ? sweet/k : 0,t:+now});
  const tk=day(0);
  S.profile.manual = {on:true,k:2000,p:100,f:80,c:220};
  S.plan = null; S.settings.carry=false; S.trainOv={};
  const got=cases.map(([m, rows]) => { S.days = {[tk]:rows.map(meal)}; return P.wk.pass(m,tk) });
  S.days = {
    [day(-wd-1)]:[meal(['lunch', 2000, 100, 80, 0],0)],
    [day(-wd)]:[meal(['lunch', 1800, 80, 70, 0],1)],
    [tk]:[meal(['dinner', 2200, 120, 90, 0],2)],
    [day(1)]:[meal(['dinner', 9000, 500, 100, 0],3)]
  };
  const pair=P.weekPair();
  const between=day(-wd+2);
  S.days = {
    [day(-wd)]:[meal(['lunch', 1800, 110.1, 70, 0],1)],
    [between]:[meal(['lunch', 2000, 170.2, 80, 0],2)],
    [tk]:[meal(['dinner', 2200, 132.2, 90, 0],3)]
  };
  return { got, today:tk, pair, protein:P.weekPair().wkc.avgP };
}"""
ZONES = [
    ("Asia/Tashkent", datetime(2026, 12, 13, 17, 45, tzinfo=timezone.utc), "2026-12-13", "2026-12-07"),
    ("America/Los_Angeles", datetime(2026, 3, 9, 5, 30, tzinfo=timezone.utc), "2026-03-08", "2026-03-02"),
    ("Pacific/Kiritimati", datetime(2026, 1, 4, 9, 30, tzinfo=timezone.utc), "2026-01-04", "2025-12-29"),
]
with sync_playwright() as p:
    browser = p.chromium.launch()
    for zone, at, expected_day, expected_monday in ZONES:
        page = browser.new_page(timezone_id=zone)
        page.clock.set_fixed_time(at)
        page.route("**/*", lambda r: r.continue_() if urlsplit(r.request.url).netloc == urlsplit(BASE).netloc else r.abort())
        page.goto(BASE + "/?demo=1&lang=ru")
        page.wait_for_function("window.__porsiya?.wk")
        r = page.evaluate(RUN, CASES)
        bad = [(m, rows, ok, got) for (m, rows, ok), got in zip(CASES, r["got"], strict=True) if got != ok]
        assert not bad, (zone, bad)
        assert r["today"] == expected_day, r
        curr, prev = r["pair"]["wkc"], r["pair"]["wkp"]
        assert [curr[k] for k in ["w", "days", "avgK", "avgP", "inNorm"]] == [expected_monday, 2, 2000, 100, 2], curr
        assert [prev[k] for k in ["days", "avgK", "avgP", "inNorm"]] == [1, 2000, 100, 1], prev
        assert r["protein"] == 138, (zone, r["protein"])
        print(zone, len(CASES), "task checks and weekly totals passed")
        page.close()
    browser.close()
print("ISSUES none")
