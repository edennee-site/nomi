"""Local-only Plus sheet checks. No live invoice, payment, or Telegram calls."""
import functools
import json
import math
import os
import threading
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

from playwright.sync_api import expect, sync_playwright
from meal_rhythm import fixture, TG


class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *_):
        pass


root = Path(__file__).resolve().parents[2]
server = ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(Quiet, directory=root))
threading.Thread(target=server.serve_forever, daemon=True).start()
url = f"http://127.0.0.1:{server.server_port}/"
chromium = os.environ.get("NOMI_TEST_CHROMIUM")
prefix = {"ru": "Лимит помогает", "en": "Limits help", "kk": "Лимит жүктемені", "uz": "Limit yuklamani"}
with sync_playwright() as p:
    launch = dict(executable_path=chromium, args=["--no-sandbox", "--no-zygote", "--disable-dev-shm-usage", "--disable-gpu"]) if chromium else {}
    browser = p.chromium.launch(**launch)
    for idx, lang in enumerate(prefix):
        if os.environ.get("NOMI_TEST_LANG") and os.environ["NOMI_TEST_LANG"] != lang:
            continue
        for theme in ("light", "dark"):
            for active in (False, True):
                width = 320 if idx % 2 == 0 else 390
                reduced = lang in ("kk", "uz")
                context = browser.new_context(viewport={"width": width, "height": 800},
                    is_mobile=True, has_touch=True, device_scale_factor=3 if os.environ.get("NOMI_PLUS_PREVIEW") else 1, reduced_motion="reduce" if reduced else "no-preference")
                page = context.new_page()
                page.set_default_timeout(10000)
                state = {"invoice": 0, "paid": False, "ready": lang != "uz" or active}
                errors = []
                page.on("pageerror", lambda e: errors.append(str(e)))

                def route(r):
                    req = r.request
                    u = req.url
                    if "telegram.org" in u:
                        stub = TG.replace("initData:''", "initData:'user=x&hash=y'")
                        stub = stub.replace("user:{first_name:", "user:{id:777,first_name:")
                        stub += ";window.Telegram.WebApp.openInvoice=(url,cb)=>{window.invoiceURL=url; window.invoiceCalls=(window.invoiceCalls||0)+1; window.payDone=cb;};"
                        return r.fulfill(content_type="text/javascript", body=stub)
                    if u.startswith(url):
                        return r.continue_()
                    endpoint = u.split("?")[0].rsplit("/", 1)[-1]
                    if endpoint == "me":
                        on = active or state["paid"]
                        data = dict(premium=on, owner=False, until=1799000000000 if on else 0, sub=on,
                                    limit=50 if on else 5, left=3, stars=100, free=5, max=50, ready=state["ready"])
                        return r.fulfill(json=data)
                    if endpoint == "invoice":
                        state["invoice"] += 1
                        assert req.post_data_json == {"lang": lang}
                        return r.fulfill(json={"link": "https://t.me/fake-invoice"})
                    if endpoint in ("sync", "stat", "stats", "health"):
                        return r.fulfill(json={})
                    return r.abort()

                page.route("**/*", route)
                long_case = lang == "ru" and theme == "light" and active
                if not long_case:
                    page.clock.install(time="2026-12-18T18:47:00+05:00")
                page.add_init_script("localStorage.setItem('porsiya.v1',"+json.dumps(json.dumps(fixture([], theme=theme)))+");")
                page.goto(url+"?lang="+lang, wait_until="domcontentloaded")
                page.locator('.tab[data-tab="profile"]').click()
                if long_case:
                    cdp = context.new_cdp_session(page)
                    cdp.send("Emulation.setCPUThrottlingRate", {"rate": 4})
                    page.evaluate("""()=>{
                      window.plusFrameCosts=[];
                      const original=requestAnimationFrame.bind(window);
                      window.requestAnimationFrame=(cb)=>original(cb.name==='paintLight' ? t=>{
                        const before=performance.now();cb(t);
                        window.plusFrameCosts.push(performance.now()-before);
                      } : cb);
                    }""")
                page.locator("#pr-ai").click()
                cards = page.locator("#sheet.open .np-plans .tier")
                assert cards.count() == 2
                expect(cards.nth(int(active)).locator(".t-now")).to_be_visible()
                assert cards.locator(".t-now").count()==1
                assert cards.nth(int(active)).get_attribute("aria-current")=="true"
                assert cards.evaluate_all("(xs,on)=>xs.every(x=>on?x.tagName==='DIV'&&x.tabIndex===-1&&!x.onclick:x.tagName==='BUTTON'&&x.tabIndex===0&&!!x.onclick)",active)
                assert cards.nth(1).evaluate("e=>e.classList.contains('np-selected')")
                if not active:
                    assert cards.nth(1).get_attribute("aria-pressed")=="true"
                    assert cards.nth(0).get_attribute("aria-pressed")=="false"
                preview = os.environ.get("NOMI_PLUS_PREVIEW") if lang=="ru" else None
                def screenshot(name):
                    if preview: page.locator("#sheet.open").screenshot(path=Path(preview)/(theme+"-"+name+".png"))
                desc = page.locator("#sheet.open .why [data-notr]").inner_text()
                assert desc.startswith(prefix[lang]) and all(n in desc for n in ("5","50")), desc
                if lang == "ru":
                    assert "В бесплатном тарифе" in desc and "Free" not in desc
                page.wait_for_function("!!document.querySelector('.np-pro.np-painted')")
                assert cards.locator(".tr-h").evaluate_all("(xs)=>xs.every(e=>e.scrollWidth<=e.clientWidth)")
                assert cards.nth(1).evaluate("el=>getComputedStyle(el).backgroundColor===getComputedStyle(el.previousElementSibling).backgroundColor")
                assert page.locator(".np-pro .np-canvas, .np-pro .np-ring").count() == 1
                assert cards.nth(1).evaluate("e=>getComputedStyle(e).getPropertyValue('--np-outline').trim()")=="2.2px"
                screenshot("subscribed" if active else "plus-picked")
                if theme == "light":
                    assert page.locator(".np-dot").count() == 0
                    canvas = page.locator(".np-canvas")
                    white = canvas.evaluate("""e=>{const p=e.getContext('2d').getImageData(0,0,e.width,e.height); const mid=4*(Math.floor(e.height/2)*e.width+Math.floor(e.width/2));return [p.data[mid+3],p.data.some((x,i)=>i%4===3&&x>128)]}""")
                    assert white == [0, True]
                    snapshot = canvas.evaluate("(e)=>e.toDataURL()")
                    page.wait_for_timeout(160)
                    assert (canvas.evaluate("(e)=>e.toDataURL()") == snapshot) == reduced
                else:
                    expect(page.locator(".np-ring")).to_have_css("padding-top","2.2px")
                    assert page.locator(".np-dot").count() >= 7
                    assert page.locator(".np-rotor").evaluate("(e)=>e.getAnimations().length") == int(not reduced)
                    if not reduced:
                        assert page.locator(".np-rotor").evaluate("e=>e.getAnimations()[0].effect.getTiming().iterations===Infinity")
                    if lang=="en" and active:
                        page.locator(".np-rotor").evaluate("e=>{e.getAnimations()[0].currentTime=6780}")
                        page.wait_for_function("document.querySelector('.np-rotor').getAnimations()[0].currentTime>6850")
                if not active:
                    for target in (cards.nth(0), page.locator(".np-fx")):
                        duration=target.evaluate("e=>parseFloat(getComputedStyle(e).transitionDuration)")
                        assert (duration<=.001 if reduced else abs(duration-.2)<.001), duration
                if long_case:
                    b = cards.nth(0).bounding_box()
                    page.mouse.move(b["x"]+b["width"]/2, b["y"]+b["height"]/2)
                    page.mouse.down()
                    page.wait_for_timeout(150)
                    assert cards.nth(0).evaluate("(e)=>getComputedStyle(e).transform") == "none"
                    page.mouse.up()
                    page.wait_for_timeout(7400)
                    old = canvas.evaluate("(e)=>e.toDataURL()")
                    page.wait_for_timeout(180)
                    assert canvas.evaluate("(e)=>e.toDataURL()") != old, "stopped after the first orbit"
                    costs=page.evaluate("plusFrameCosts")
                    assert len(costs)>60
                    print("4x CPU slowdown light callback: frames",len(costs),"p95 ms",round(sorted(costs)[int(len(costs)*.95)],2),flush=True)
                    page.evaluate("""()=>{
                      const sc=document.querySelector('#sh-body'), filler=document.createElement('div');
                      filler.style.height='950px';sc.append(filler);sc.scrollTop=sc.scrollHeight;
                    }""")
                    page.wait_for_function("""()=>{
                      const sh=document.querySelector('#sh-body').getBoundingClientRect();
                      return document.querySelector('.np-pro').getBoundingClientRect().bottom<sh.top;
                    }""")
                    page.wait_for_timeout(250)
                    off = canvas.evaluate("(e)=>e.toDataURL()")
                    count=page.evaluate("plusFrameCosts.length")
                    page.wait_for_timeout(170)
                    assert canvas.evaluate("(e)=>e.toDataURL()") == off and page.evaluate("plusFrameCosts.length")==count
                    page.evaluate("document.querySelector('#sh-body').scrollTop=0")
                    page.wait_for_timeout(300)
                    assert canvas.evaluate("(e)=>e.toDataURL()") != off
                    page.evaluate("""()=>{Object.defineProperty(document,'hidden',{configurable:true,value:true});document.dispatchEvent(new Event('visibilitychange'));}""")
                    count=page.evaluate("plusFrameCosts.length")
                    page.wait_for_timeout(170)
                    assert page.evaluate("plusFrameCosts.length")==count
                    page.evaluate("""()=>{delete document.hidden;document.dispatchEvent(new Event('visibilitychange'));}""")
                    page.wait_for_timeout(170)
                    assert page.evaluate("plusFrameCosts.length")>count
                    cdp.send("Emulation.setCPUThrottlingRate", {"rate": 1})
                if lang=="ru" and not active:
                    # Both Free-user buttons have the native .mc press motion. The paid-user
                    # read-only case is covered below and must remain unchanged.
                    for pos in (0,1):
                        target=cards.nth(pos); hit=target.bounding_box()
                        page.mouse.move(hit["x"]+hit["width"]/2,hit["y"]+hit["height"]/2)
                        page.mouse.down()
                        try:
                            page.wait_for_function("""pos=>{
                              const node=document.querySelectorAll('.np-plans .tier')[pos], t=getComputedStyle(node).transform;
                              return t!=='none' && new DOMMatrixReadOnly(t).a < .997;
                            }""", arg=pos)
                        finally:
                            page.mouse.up()
                        expect(target).to_have_attribute("aria-pressed","true")
                    expect(cards.nth(1)).to_have_css("transform","none")
                    page.wait_for_function("getComputedStyle(document.querySelector('.np-fx')).opacity==='1'")
                replay = lang=="en" and not active
                phase_reader = """e=>{
                   if(e.tagName!=='CANVAS') return e.getAnimations()[0]?.currentTime;
                   const w=e.width,h=e.height,d=e.getContext('2d').getImageData(0,0,w,h).data;
                   let x=0,y=0;
                   for(let i=3;i<d.length;i+=4){
                     const p=(i-3)/4,a=d[i];
                     if(a){x+=((p%w+.5)/w-.5)*a;y+=((Math.floor(p/w)+.5)/h-.5)*a;}
                   }
                   return Math.atan2(y,x);
                }"""
                fx = page.locator(".np-canvas" if theme=="light" else ".np-rotor")
                if replay:
                    page.wait_for_timeout(1300)
                    if theme=="light":
                        page.clock.pause_at(page.evaluate("Date.now()+250"))
                    before_resize=fx.evaluate(phase_reader)
                    before_resize_clock=page.evaluate("performance.now()")
                    old_ribbon=fx.element_handle()
                    cards.nth(1).evaluate("e=>e.style.width='95%'")
                    if theme=="light":
                        for _ in range(4):
                            page.clock.run_for(35)
                            page.wait_for_timeout(35)
                            if not old_ribbon.evaluate("e=>e.isConnected"):
                                break
                    else:
                        page.wait_for_timeout(170)
                    assert not old_ribbon.evaluate("e=>e.isConnected"), "resize did not rebuild the renderer"
                    after_resize=fx.evaluate(phase_reader)
                    if theme=="dark":
                        assert before_resize>700 and before_resize-60<=after_resize<=before_resize+page.evaluate("performance.now()")-before_resize_clock+250,(before_resize,after_resize)
                    else:
                        assert abs(math.atan2(math.sin(after_resize-before_resize),math.cos(after_resize-before_resize)))<.8,(before_resize,after_resize)
                        page.clock.resume()
                    fx.evaluate("e=>e.dataset.testSameLayer='yes'")
                expected_buy = int(not active and state["ready"])
                assert page.locator("#pm-buy").count() == expected_buy
                cards.nth(0).click()
                if not active:
                    assert cards.nth(0).get_attribute("aria-pressed")=="true"
                    assert cards.nth(1).get_attribute("aria-pressed")=="false"
                    expect(cards.nth(0)).to_have_css("box-shadow", "rgb(255, 255, 255) 0px 0px 0px 2.2px inset" if theme=="dark" else "rgb(0, 0, 0) 0px 0px 0px 2.2px inset")
                    assert cards.nth(0).evaluate("e=>e.getAnimations().every(a=>a.animationName!=='orbit')")
                    assert page.locator("#pm-buy").count()==0
                    expect(page.locator(".np-fx")).to_have_css("opacity","0")
                    if replay:
                        paused=fx.evaluate(phase_reader)
                        page.wait_for_timeout(460)
                        assert abs(fx.evaluate(phase_reader)-paused)<.06, (theme,paused,fx.evaluate(phase_reader))
                        if theme=="light":
                            paused_pixels=fx.evaluate("e=>e.toDataURL()")
                    screenshot("free-picked")
                click_clock=page.evaluate("performance.now()") if replay else 0
                if replay and theme=="light":
                    pixels=cards.nth(1).evaluate("e=>{e.click();return e.querySelector('canvas').toDataURL()}")
                    assert pixels==paused_pixels, "the first frame after selecting Plus jumped"
                else:
                    cards.nth(1).click()
                assert page.locator("#pm-buy").count() == expected_buy
                assert cards.nth(int(active)).locator(".t-now").count()==1 and state["invoice"] == 0
                if not active:
                    assert cards.nth(1).get_attribute("aria-pressed")=="true"
                    assert cards.nth(0).get_attribute("aria-pressed")=="false"
                    assert cards.nth(0).get_attribute("aria-current")=="true"
                    assert cards.nth(1).get_attribute("aria-current") is None
                    page.wait_for_function("!!document.querySelector('.np-pro.np-painted')")
                    expect(page.locator(".np-fx")).to_have_css("opacity","1")
                    if replay:
                        assert fx.get_attribute("data-test-same-layer")=="yes", "redrew on selection"
                        page.wait_for_timeout(140)
                        resumed=fx.evaluate(phase_reader)
                        if theme=="dark":
                            assert paused-25<=resumed<=paused+page.evaluate("performance.now()")-click_clock+250, (paused,resumed)
                        else:
                            step=abs(math.atan2(math.sin(resumed-paused),math.cos(resumed-paused)))
                            assert .02<step, (paused,resumed,step)
                        for _ in range(3):
                            cards.nth(0).click()
                            expect(page.locator(".np-fx")).to_have_css("opacity","0")
                            cards.nth(1).click()
                            expect(page.locator(".np-fx")).to_have_css("opacity","1")
                            assert fx.get_attribute("data-test-same-layer")=="yes"
                if not active and state["ready"] and lang == "ru" and theme == "light":
                    page.locator("#pm-buy").click()
                    page.wait_for_function("window.invoiceURL==='https://t.me/fake-invoice'")
                    page.evaluate("payDone('cancelled')")
                    assert page.locator("#pm-buy").is_enabled() and state["invoice"] == 1
                    page.wait_for_timeout(900)
                    page.locator("#pm-buy").click()
                    page.wait_for_function("window.invoiceCalls===2")
                    state["paid"] = True
                    page.evaluate("payDone('paid')")
                    page.locator("#sheet.open .pw-t").wait_for()
                    assert page.locator(".np-fx").count() == 0 and state["invoice"] == 2
                else:
                    page.locator("#sh-close").click()
                    page.wait_for_function("document.querySelectorAll('.np-fx').length===0")
                    if active and lang == "en" and theme == "dark":
                        page.locator("#pr-ai").click()
                        page.locator("#sheet.open .np-ring").wait_for()
                        page.evaluate("document.documentElement.dataset.theme='light'")
                        page.locator("#sheet.open .np-canvas").wait_for()
                        assert page.locator(".np-dot").count() == 0
                        page.locator("#sh-close").click()
                        page.wait_for_function("document.querySelectorAll('.np-fx').length===0")
                assert not errors, errors
                print("OK", lang, theme, width, "Plus" if active else "Free", flush=True)
                context.close()
    browser.close()
server.shutdown()
