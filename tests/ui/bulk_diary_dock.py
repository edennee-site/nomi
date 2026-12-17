"""Variant B belongs to the sticky state only, without changes to diary layout."""
import os
from playwright.sync_api import expect, sync_playwright
from bulk_diary import setup, TODAY, MEAL

TRASH = {"ru":"Удалить","en":"Delete","kk":"Жою","uz":"O‘chirish"}

def test(b,lang,width,tg_top):
    ctx,p,errors=setup(b,lang,width)
    p.evaluate("""([d,e,top])=>{
        document.documentElement.style.setProperty('--tg-top',top+'px');
        const s=__porsiya.S();
        s.days[d]=Array.from({length:18},(_,i)=>({...e,id:'dock'+i,t:e.t+i,meal:i>12?'dinner':'lunch'}));
        __porsiya.show('today',{force:true});
    }""",[TODAY,MEAL,tg_top])
    head=p.locator(".meals-h")
    bar=p.locator("#diary-pick")
    delete=p.locator("#diary-pick-del")
    move=p.locator("#diary-pick-move")
    label=delete.locator(".diary-pick-del-label")
    start=p.evaluate("document.querySelector('.meals-h').getBoundingClientRect().top+scrollY")
    def scroll(y):
        p.evaluate("y=>window.scrollTo({top:y,behavior:'instant'})",y)
    def selected(id):
        p.locator('[data-id="'+id+'"]').evaluate("e=>e.dispatchEvent(new KeyboardEvent('keydown',{key:' ',shiftKey:true,bubbles:true,cancelable:true}))")
    def still():
        return p.evaluate("""() => {
            const h=document.querySelector('.meals-h'), m=document.querySelector('#meals');
            return [h.offsetHeight, m.offsetTop, Array.from(m.querySelectorAll('.item')).map(e=>e.offsetHeight)];
        }""")
    scroll(start-tg_top-80)
    p.wait_for_timeout(160)
    normal=still()
    selected("dock0")
    selected("dock1")
    expect(label).to_be_visible()
    expect(p.locator(".pick-docked")).to_have_count(0)
    assert still()==normal
    if lang in ("ru", "en"):
        phases=p.evaluate("""() => {
            const head=document.querySelector('.meals-h'), bar=document.querySelector('#diary-pick');
            const label=document.querySelector('.diary-pick-del-label');
            const read=()=>[parseFloat(getComputedStyle(bar,'::before').opacity),
                            parseFloat(getComputedStyle(label).opacity),
                            parseFloat(getComputedStyle(bar).height)];
            const tryState=(on)=>{
                const first=read(); head.classList.toggle('pick-docked',on); read();
                const anim=head.getAnimations({subtree:true}).filter(a=>a instanceof CSSTransition);
                for(const a of anim){a.pause();a.currentTime=100}
                const mid=read();
                for(const a of anim)a.finish();
                return {first,mid,last:read(),count:anim.length};
            };
            return [tryState(true),tryState(false)];
        }""")
        for on, phase in zip((True, False), phases):
            first,mid,last=phase["first"],phase["mid"],phase["last"]
            if lang=="ru":
                assert phase["count"]>=3 and 0<mid[0]<1 and 0<mid[1]<1,phase
                assert min(first[2],last[2])<mid[2]<max(first[2],last[2]),phase
            else:
                assert phase["count"]==0 and mid==last,phase
            assert last[0] == int(on) and last[1] == int(not on),phase
        assert still()==normal
    scroll(start+200)
    expect(p.locator(".meals-h.pick-docked")).to_have_count(1)
    expect(label).to_be_hidden()
    expect(delete).to_have_accessible_name(TRASH[lang])
    expect(delete.locator("svg")).to_be_visible()
    expect(move).to_be_visible()
    assert p.locator("#diary-pick-count").evaluate("e=>e.scrollWidth<=e.clientWidth+1")
    box=bar.bounding_box()
    assert abs(box["y"]-(tg_top+9))<=1.5, (lang,box,tg_top)
    assert box["x"]>=12 and box["x"]+box["width"]<=width-12 and box["height"]==48
    assert not p.locator("#tabbar").evaluate("el=>el.classList.contains('hide')")
    assert still()==normal
    scroll(start+400)
    p.wait_for_timeout(100)
    assert abs(bar.bounding_box()["y"]-box["y"])<1.5
    assert still()==normal
    delete.tap()
    expect(p.locator(".diary-pick-question")).to_be_visible()
    p.locator("#dp-cancel").tap()
    expect(p.locator(".meals-h.pick-docked")).to_have_count(1)
    move.tap()
    expect(p.locator("#pe-move-grid")).to_be_visible()
    p.locator("#sh-close").tap()
    expect(p.locator(".meals-h.pick-docked")).to_have_count(1)
    assert p.evaluate("d=>__porsiya.S().days[d].length",TODAY)==18
    scroll(start-tg_top-80)
    expect(p.locator(".pick-docked")).to_have_count(0)
    expect(label).to_be_visible()
    assert still()==normal
    p.locator("#diary-pick-exit").tap()
    expect(p.locator("#meals [data-picked]")).to_have_count(0)
    assert still()==normal
    assert not errors,errors
    ctx.close()
    print(lang,width,"inline and docked layouts, scroll, reversal, modal controls: PASS",flush=True)

if __name__=="__main__":
    with sync_playwright() as p:
        b=p.chromium.launch(executable_path=os.environ.get("NOMI_CHROMIUM"),args=["--no-sandbox","--no-zygote","--disable-gpu"])
        for args in [("ru",390,40),("en",320,0),("kk",360,68),("uz",320,40)]:test(b,*args)
        b.close()
    print("ISSUES none")
