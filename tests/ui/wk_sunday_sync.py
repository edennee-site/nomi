# Sunday live progress vs Monday Telegram totals, against a local HTTP server.
from pathlib import Path
from urllib.parse import urlsplit
import json, os, subprocess
from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parents[2]
base = os.environ.get("NOMI_TEST_URL", "http://localhost:8765/").rstrip("/")
worker = Path(os.environ.get("NOMI_TEST_WORKER", root / "server/worker.js"))
tg = Path(__file__).with_name("t5.py").read_text().split('TG_STUB="""')[1].split('"""')[0]
tg = tg.replace("initData:''", "initData:'mock=1'")
cases = [
    ("Asia/Kathmandu", "2027-01-03T13:30:00Z", "2027-01-04", True),
    ("Pacific/Marquesas", "2027-01-04T05:30:00Z", "2027-01-04", True),
    ("America/New_York", "2027-03-15T00:00:00Z", "2027-03-15", False),
]
with sync_playwright() as p:
    browser = p.chromium.launch()
    for timezone, at, monday, pass_sunday in cases:
        ctx = browser.new_context(timezone_id=timezone)
        page = ctx.new_page()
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
        page.clock.set_fixed_time(at)
        page.goto(base + "/?lang=ru")
        page.wait_for_function("typeof __porsiya !== 'undefined'")
        with page.expect_request(lambda r: r.method == "POST" and r.url.endswith("/sync") and (r.post_data_json or {}).get("wk")) as request:
            page.evaluate("""(passSunday) => {
              const p = __porsiya;
              p.simTip({v: 1, onboarded: true, profile: {name:'QA', sex:'m', age:35, height:176, weight:80, goal:'keep'}, days:{}, weights:{}, settings:{carry:false}});
              const key = (n) => {
                const d = new Date();
                d.setDate(d.getDate() - n);
                return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
              };
              for (const i of [4, 2, 0]) {
                const k = key(i);
                p.state.days[k] = [{id:k, n:'Meal', k:p.dayNorm(k), p:140, f:i === 4 || (i === 0 && !passSunday) ? 250 : 25, c:100, sugar:0, g:300, meal:'lunch', t:Date.now()}];
              }
              p.state.wk = {w:key(6), from:key(6), it:[{m:'fat',n:2}], bx:{m:'sweet',n:1,from:key(0)}, lv:{}, h:[]};
              p.save();
            }""", pass_sunday)
        summary = request.value.post_data_json
        expect = [{"m":"fat","n":2,"g":2 if pass_sunday else 1,"ok":int(pass_sunday),"bx":0}]
        if pass_sunday:
            expect.append({"m":"sweet","n":1,"g":1,"ok":1,"bx":1})
        assert summary["wkc"]["t"] == expect, (timezone, summary["wkc"]["t"], expect)
        assert summary["wk"]["it"] == [{"m":"fat","n":2,"g":1,"ok":0,"bx":0}], (timezone, summary["wk"])
        script = """import fs from 'node:fs';
import {pathToFileURL} from 'node:url';
const {_pick} = await import(pathToFileURL(process.argv[1]));
const s = JSON.parse(fs.readFileSync(0,'utf8'));
console.log(_pick(s, {day:process.argv[2], h:10, dow:1}));"""
        actual = subprocess.check_output(["node", "--input-type=module", "-e", script, str(worker), monday], input=json.dumps(summary), text=True)
        assert "Записи: 3 из 7 дней" in actual, (timezone, actual)
        expect_text = "Все задания недели выполнены" if pass_sunday else "выполнено 1 из 2 дней"
        assert expect_text in actual, (timezone, actual)
        print(timezone, monday, "pass")
        ctx.close()
    browser.close()
