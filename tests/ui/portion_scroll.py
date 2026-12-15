"""Native Chromium touch scrolling over portion buttons; no real account/services."""
import os
from playwright.sync_api import sync_playwright
from voice_trial import fixture

with sync_playwright() as p:
    exe=os.environ.get("NOMI_TEST_CHROMIUM")
    br=p.chromium.launch(**({"executable_path":exe,"args":["--no-sandbox","--no-zygote","--disable-gpu"]} if exe else {}))
    c,g,net,errors=fixture(br,424242)
    meals=[{"name":"Тестовое блюдо "+str(i),"grams":200,"kcal":200,"protein":16,"fat":4,"carbs":25} for i in range(9)]
    g.route("**/recognize", lambda r:r.fulfill(json={"items":meals}))
    g.locator("#t-in").fill("Эмуляция fixture: неизвестное тесью под зелёным муссом.")
    g.locator("#p-re").tap()
    g.locator("#p-res .res-item").nth(8).wait_for()
    sh=g.locator("#sh-body")
    st=g.locator('#p-res [data-step="g4"]')
    plus=st.locator('[data-d="1"]')
    minus=st.locator('[data-d="-1"]')
    val=st.locator('[data-v]')
    cdp=c.new_cdp_session(g)
    def touch(kind, x=0, y=0):
        cdp.send("Input.dispatchTouchEvent",{"type":kind,"touchPoints":[] if kind in ("touchEnd","touchCancel") else [{"x":x,"y":y,"id":1}]})
    def center(b):
        b.evaluate("""e=>{
          const s=e.closest('#sh-body'), pos=e.getBoundingClientRect(), sr=s.getBoundingClientRect();
          s.scrollTop+=pos.top+pos.height/2-(sr.top+sr.height/2);
        }""")
        g.wait_for_timeout(170)
        q=b.bounding_box()
        assert 100<q["y"]<720, (q,sh.evaluate("e=>[e.scrollTop,e.scrollHeight,e.clientHeight]"))
        return q["x"]+q["width"]/2,q["y"]+q["height"]/2
    g.wait_for_timeout(650)
    initial=(val.inner_text(),g.locator("#r-sum").inner_text())
    assert initial[0]=="200",initial
    for i,btn in enumerate((plus,minus)):
        x,y=center(btn)
        before=sh.evaluate("e=>e.scrollTop")
        touch("touchStart",x,y)
        g.wait_for_timeout(650)
        assert (val.inner_text(),g.locator("#r-sum").inner_text())==initial,(i,initial,val.inner_text(),g.locator("#r-sum").inner_text())
        for off in (4,12,25,42,62,84):
            touch("touchMove",x,y+(-off if i==0 else off))
            g.wait_for_timeout(25)
        touch("touchEnd")
        g.wait_for_timeout(220)
        after_scroll=sh.evaluate("e=>e.scrollTop")
        assert abs(after_scroll-before)>20,(i,before,after_scroll,x,y)
        assert val.inner_text()=="200"
    x,y=center(plus)
    touch("touchStart",x,y)
    g.wait_for_timeout(620)
    touch("touchCancel")
    assert val.inner_text()=="200"
    plus.tap()
    assert val.inner_text()=="210"
    minus.tap()
    assert val.inner_text()=="200"
    minus.press("Enter")
    assert val.inner_text()=="190"
    assert not errors, errors
    c.close()
    # CDP's mobile touch emulation may map Playwright mouse input to touch.
    c,g,net,errors=fixture(br,424242,mobile=False)
    g.route("**/recognize", lambda r:r.fulfill(json={"items":meals}))
    g.locator("#t-in").fill("Эмуляция fixture: неизвестное тесью под зелёным муссом.")
    g.locator("#p-re").click()
    st=g.locator('#p-res [data-step="g4"]')
    plus=st.locator('[data-d="1"]')
    val=st.locator('[data-v]')
    plus.wait_for()
    sh=g.locator("#sh-body")
    g.wait_for_timeout(650)
    x,y=center(plus)
    g.mouse.move(x,y)
    g.mouse.down()
    g.wait_for_timeout(580)
    g.mouse.up()
    assert int(val.inner_text())>=220,val.inner_text()
    after=val.inner_text()
    g.wait_for_timeout(520)
    assert val.inner_text()==after
    assert not errors, errors
    print("Touch scroll from either button including delayed drag: no grams changed; tap, keyboard, and desktop repeat work. ISSUES none")
    c.close()
    br.close()
