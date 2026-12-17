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
        p.wait_for_timeout(245)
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
    if lang=="ru":
        def midpoint():
            return p.evaluate("""() => {
              const e=document.querySelector('#meals [data-id="plov"]');
              const wrap=e.parentElement, before=e.offsetHeight;
              return [e,wrap].map(x=>{
                getComputedStyle(x).borderBottomLeftRadius;
                const a=x.getAnimations().find(a=>a.transitionProperty==='border-bottom-left-radius');
                if(!a)return [0,parseFloat(getComputedStyle(x).borderBottomLeftRadius),before];
                a.pause(); a.currentTime=100;
                const r=parseFloat(getComputedStyle(x).borderBottomLeftRadius);
                a.finish();
                return [a.effect.getTiming().duration,r,e.offsetHeight];
              });
            }""")
        row("bread").press("Shift+Space")
        for duration,radius,height in midpoint():
            assert duration==200 and 0 < radius < 20 and height==saved[1][1],(duration,radius,height)
        row("bread").press("Shift+Space")
        for duration,radius,height in midpoint():
            assert duration==200 and 0 < radius < 20 and height==saved[1][1],(duration,radius,height)
        p.wait_for_timeout(230)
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

def grammar(b):
    c,p,errors=setup(b,"ru",390)
    p.evaluate("""([day,a])=>{
      const s=__porsiya.S();
      s.days[day]=Array.from({length:21},(_,i)=>({...a,id:'gram'+i,t:a.t+i}));
      __porsiya.show('today',{force:true});
    }""",[TODAY,MEAL])
    def select(n,word,form):
        p.evaluate("""n=>{
          document.querySelector('#diary-pick-exit').click();
          [...document.querySelectorAll('#meals .item')].slice(0,n).forEach(e=>{
            e.dispatchEvent(new KeyboardEvent('keydown',{key:' ',shiftKey:true,bubbles:true,cancelable:true}));
          });
        }""",n)
        assert p.locator('#diary-pick-count').text_content()==f"Выбрано {n}"
        p.locator('#diary-pick-del').evaluate("e=>e.click()")
        assert p.locator('.diary-pick-question p').text_content()==f"{word} {n} {form}"
        p.locator('#dp-cancel').evaluate("e=>e.click()")
        p.locator('#diary-pick-move').evaluate("e=>e.click()")
        assert p.locator('#sh-body .pe-move-intro').text_content().startswith(f"{word} {n} {form} ")
        p.locator('#sh-close').evaluate("e=>e.click()")
    for n,word,form in [(1,"Выбрана","запись"),(2,"Выбрано","записи"),(4,"Выбрано","записи"),
                        (6,"Выбрано","записей"),(11,"Выбрано","записей"),(21,"Выбрана","запись")]:
        select(n,word,form)
    select(1,"Выбрана","запись")
    p.locator('#diary-pick-del').evaluate("e=>e.click()")
    p.locator('#dp-delete').evaluate("e=>e.click()")
    assert p.locator('#toast .tx').text_content()=="Удалена 1 запись"
    p.locator('#t-undo').evaluate("e=>e.click()")
    assert p.locator('#meals .item').count()==21
    assert not errors,errors
    c.close()
    print("Russian selection, transfer and deletion forms: 1/2/4/6/11/21 PASS")

if __name__=="__main__":
    with sync_playwright() as p:
        b=p.chromium.launch(executable_path=os.environ.get("NOMI_CHROMIUM"),args=["--no-sandbox","--no-zygote","--disable-gpu"])
        for lang,width in [("en",320),("ru",390),("kk",360)]:run(b,lang,width)
        grammar(b)
        b.close()
    print("ISSUES none")
