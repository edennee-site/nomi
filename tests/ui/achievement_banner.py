"""Achievement notification: same surface and action, no visible border or shadow."""
import functools
import json
import os
import threading
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

from playwright.sync_api import sync_playwright
from meal_rhythm import fixture, TG


class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *_):
        pass


root = Path(__file__).resolve().parents[2]
server = ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(Quiet, directory=root))
threading.Thread(target=server.serve_forever, daemon=True).start()
url = f"http://127.0.0.1:{server.server_port}/"
chromium = os.environ.get("NOMI_TEST_CHROMIUM")
with sync_playwright() as p:
    options = dict(executable_path=chromium, args=["--no-sandbox", "--no-zygote", "--disable-dev-shm-usage", "--disable-gpu"]) if chromium else {}
    b = p.chromium.launch(**options)
    for theme in ("light", "dark"):
        page=b.new_page(viewport={"width":393,"height":852},is_mobile=True,has_touch=True,reduced_motion="reduce")
        errors=[]
        page.on("pageerror", lambda e: errors.append(str(e)))
        def route(r):
            if "telegram.org" in r.request.url:
                return r.fulfill(content_type="application/javascript",body=TG)
            return r.continue_() if r.request.url.startswith(url) else r.abort()
        page.route("**/*",route)
        page.add_init_script("localStorage.setItem('porsiya.v1',"+json.dumps(json.dumps(fixture([],theme=theme)))+");")
        page.goto(url+"?lang=ru",wait_until="domcontentloaded")
        page.wait_for_function("!!window.__porsiya?.fx")
        page.evaluate("""()=>{
          const photo=__porsiya.fx.achList().find(a=>a.id==="photo");
          __porsiya.fx.celebrate({...photo,st:1,n:1,t:"Фотограф · этап 1"});
        }""")
        toast=page.locator(".ach-ban.on")
        toast.wait_for()
        assert "Фотограф · этап 1" in toast.inner_text()
        assert toast.evaluate("""e=>{
          const c=getComputedStyle(e), sample=document.createElement('i');
          sample.style.background='var(--card)'; e.append(sample);
          const match=c.backgroundColor===getComputedStyle(sample).backgroundColor;
          sample.remove();
          return match && c.boxShadow==='none' && c.borderTopWidth==='1px' && c.borderTopColor==='rgba(0, 0, 0, 0)';
        }"""), theme
        toast.click()
        page.locator("#sheet.open").wait_for()
        assert not errors, errors
        page.close()
        print("OK achievement banner",theme,flush=True)
    b.close()
server.shutdown()
