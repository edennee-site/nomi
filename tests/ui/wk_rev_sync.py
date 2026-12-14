# Two browser contexts exercise the real diary and summary client paths against a mock server.
from pathlib import Path
from urllib.parse import urlsplit
import json, os
from playwright.sync_api import sync_playwright

base = os.environ.get("NOMI_TEST_URL", "http://localhost:8765/").rstrip("/")
tg = Path(__file__).with_name("t5.py").read_text().split('TG_STUB="""')[1].split('"""')[0]
tg = tg.replace("initData:''", "initData:'mock=1'").replace("user:{first_name:", "user:{id:31,first_name:")
server = {"rev":0, "data":None, "failPut":True, "failSync":True}
seen = []

with sync_playwright() as p:
    browser = p.chromium.launch()
    def device(name):
        ctx = browser.new_context(timezone_id="Asia/Tashkent")
        ctx.add_init_script("delete window.CompressionStream; delete window.DecompressionStream;")
        page = ctx.new_page()
        def route(r):
            u = urlsplit(r.request.url)
            if u.hostname == "telegram.org":
                return r.fulfill(status=200, content_type="application/javascript", body=tg)
            if u.hostname in ("localhost", "127.0.0.1"):
                return r.continue_()
            if not u.hostname or not u.hostname.endswith(".workers.dev"):
                return r.abort()
            a = r.request.post_data_json or {}
            status, result = 200, {}
            if u.path == "/diary":
                op = a["op"]
                result = {"rev":server["rev"],"data":server["data"]}
                if op == "put":
                    if server["failPut"]:
                        server["failPut"] = False
                        status, result = 503, {}
                    elif a["base"] != server["rev"]:
                        status = 409
                    else:
                        server["rev"] += 1
                        server["data"] = a["data"]
                        result = {"rev":server["rev"]}
                seen.append((name, op, status, result["rev"] if "rev" in result else None))
            elif u.path == "/sync":
                if a.get("weekRev") and server["failSync"]:
                    server["failSync"] = False
                    status = 503
                seen.append((name,"sync",status,a))
            return r.fulfill(status=status, content_type="application/json", body=json.dumps(result))
        page.route("**/*", route)
        page.goto(base + "/?lang=ru")
        page.wait_for_function("typeof __porsiya !== 'undefined'")
        return ctx, page
    a_ctx, a = device("A")
    a.wait_for_timeout(300)
    with a.expect_request(lambda r: r.url.endswith("/diary") and (r.post_data_json or {}).get("op") == "put"):
        a.evaluate("""() => {
          const p = __porsiya;
          p.simTip({v:1,onboarded:true,profile:{name:'QA',sex:'m',age:35,height:176,weight:80,goal:'keep'},days:{},weights:{},settings:{carry:false}});
          p.save();
        }""")
    a.wait_for_timeout(150)
    assert any(x[0:3] == ("A","put",503) for x in seen), seen
    assert not any(x[1] == "sync" and x[3].get("weekRev") for x in seen), seen
    with a.expect_response(lambda r: r.url.endswith("/sync") and r.status == 503):
        a.evaluate("__porsiya.save()")
    assert server["rev"] >= 1
    rev = server["rev"]
    a.wait_for_timeout(100)
    with a.expect_response(lambda r: r.url.endswith("/sync") and r.status == 200 and (r.request.post_data_json or {}).get("weekRev") == rev):
        a.evaluate("__porsiya.svPull()")   # clean same-revision pull retries a failed confirmed snapshot
    b_ctx, b = device("B")
    b.wait_for_timeout(500)
    assert any(x[0:3] == ("B","get",200) and x[3] == rev for x in seen), seen
    assert any(x[0:3] == ("B","sync",200) and x[3].get("weekRev") == rev for x in seen), seen
    assert all(x[3]["weekRev"] <= server["rev"] for x in seen if x[1] == "sync" and x[3].get("weekRev")), seen
    a_ctx.close()
    b_ctx.close()
    browser.close()
    print("ISSUES none")
