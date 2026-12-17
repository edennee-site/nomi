"""Grouped highlights in the diary stay separate across gaps and meals."""
import os
from playwright.sync_api import sync_playwright
from bulk_diary import setup, TODAY, MEAL

RADII = ["borderTopLeftRadius","borderTopRightRadius","borderBottomLeftRadius","borderBottomRightRadius"]

def run(b,lang,width):
    c,p,errors=setup(b,lang,width)
    p.evaluate("""([d,a])=>{const s=__porsiya.S();s.days[d].push({...a,id:'tea',n:'Чай',t:a.t+2});s.days[d].push({...a,id:'rice',n:'Рис',t:a.t+3});__porsiya.show('today',{force:true});}""",[TODAY,MEAL])
    row=lambda id:p.locator('#meals [data-id="'+id+'"]')
    def key(id):
        row(id).press("Shift+Space")
        p.wait_for_timeout(120)
    def clear(): p.locator("#diary-pick-exit").evaluate("e=>e.click()")
    def geom(): return p.evaluate("Array.from(document.querySelectorAll('#meals .item')).map(el=>[el.offsetTop,el.offsetHeight])")
    def radii(id):
        return row(id).evaluate("(el,r)=>[el,el.parentElement].map(e=>r.map(k=>getComputedStyle(e)[k]))",RADII)
    saved=geom()
    pure=["20px"]*4
    first=["20px","20px","0px","0px"]
    last=["0px","0px","20px","20px"]
    mid=["0px"]*4
    key("plov")
    assert radii("plov")==[pure,pure]
    key("bread")
    assert radii("plov")==[first,first] and radii("bread")==[last,last], (radii("plov"), radii("bread"), p.locator("#meals [data-picked]").count())
    key("tea")
    assert radii("bread")==[mid,mid] and radii("tea")==[last,last]
    key("fruit")
    assert radii("fruit")==[pure,pure] # next group
    key("bread")
    assert radii("plov")==[pure,pure] and radii("tea")==[pure,pure]
    assert geom()==saved
    for sel in ['#diary-pick-move','#diary-pick-del']:
        assert p.locator(sel+" svg").evaluate("e=>getComputedStyle(e).top")=="-0.5px"
        assert p.locator(sel).evaluate("e=>getComputedStyle(e).top")=="auto"
    assert p.locator("#diary-pick-exit svg").evaluate("e=>getComputedStyle(e).top")=="auto"
    clear()
    assert geom()==saved and radii("plov")==[pure,pure]
    assert not errors,errors
    c.close()
    print(lang,width,"same heights; isolated, paired and triple radii; exact icon offset: PASS")

if __name__=="__main__":
    with sync_playwright() as p:
        b=p.chromium.launch(executable_path=os.environ.get("NOMI_CHROMIUM"),args=["--no-sandbox","--no-zygote","--disable-gpu"])
        for lang,width in [("en",320),("ru",390),("kk",360)]:run(b,lang,width)
        b.close()
    print("ISSUES none")
