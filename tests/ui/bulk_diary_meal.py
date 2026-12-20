"""The calendar and meal picker combine independently; both changes are atomic and undoable."""
import os
from playwright.sync_api import expect, sync_playwright
from bulk_diary import setup, TODAY, YESTERDAY

LABELS = {
 "ru": ("Не менять", "Обед", "Переместить", "Записи уже в этом приёме пищи"),
 "en": ("Keep as is", "Lunch", "Move", "Entries are already in this meal"),
 "kk": ("Өзгертпеу", "Түскі ас", "Ауыстыру", "Жазбалар бұл асқа бұрыннан қосылған"),
 "uz": ("O‘zgartirmaslik", "Tushlik", "Ko‘chirish", "Yozuvlar shu ovqatlanishga kiritilgan"),
}
def test(b,lang,width):
    c,p,errors=setup(b,lang,width)
    p.wait_for_timeout(300)
    get=lambda:p.evaluate("JSON.parse(JSON.stringify(__porsiya.S()))")
    at=lambda d:'[data-date="'+d+'"]'
    row=lambda i:p.locator('#meals [data-id="'+i+'"]')
    start=get()
    keep,lunch,move,same=LABELS[lang]
    def choose(*ids):
        for i in ids:
            row(i).evaluate("e=>e.dispatchEvent(new KeyboardEvent('keydown',{key:' ',shiftKey:true,bubbles:true,cancelable:true}))")
        assert p.locator("#meals [data-picked]").count()==len(ids)
        p.locator("#diary-pick-move").click()
    btn=p.locator("#pe-move-go")
    chip=p.locator("#bulk-meal")
    def setmeal(id):
        chip.click()
        p.locator('.menu.on [data-m="'+id+'"]').click()
    choose("egg","plov","fruit","bread")
    expect(chip.locator("b")).to_have_text(keep)
    assert chip.evaluate("e=>getComputedStyle(e).borderTopWidth")=="0px"
    expect(btn).to_be_disabled()
    expect(p.locator(at(TODAY))).to_be_enabled()
    chip.click()
    expect(p.locator('.menu.on [data-m]')).to_have_count(5)
    expect(p.locator('.menu.on [data-m].on')).to_have_count(0)
    assert p.locator('.menu.on').evaluate("e=>e.getBoundingClientRect().right<=innerWidth")
    p.locator('.menu.on [data-m="lunch"]').click()
    expect(chip.locator("b")).to_have_text(lunch)
    expect(btn).to_have_text(move)
    expect(btn).to_be_enabled()
    # Meal first, then date. Date first, then meal. Neither choice clears the other.
    p.locator(at(YESTERDAY)).click()
    expect(chip.locator("b")).to_have_text(lunch)
    expect(p.locator(at(YESTERDAY))).to_have_attribute("aria-pressed","true")
    if lang=="ru":
        expect(btn).to_have_text("Перенести на вчера в обед")
    else:
        expect(btn).to_contain_text(lunch)
    assert btn.evaluate("e=>e.scrollWidth<=e.clientWidth+1")
    setmeal("")
    expect(chip.locator("b")).to_have_text(keep)
    expect(p.locator(at(YESTERDAY))).to_have_attribute("aria-pressed","true")
    expect(btn).to_be_enabled()
    setmeal("lunch")
    expect(p.locator(at(YESTERDAY))).to_have_attribute("aria-pressed","true")
    p.locator(at(TODAY)).click()
    expect(chip.locator("b")).to_have_text(lunch)
    expect(btn).to_have_text(move)
    setmeal("")
    expect(btn).to_be_disabled()
    p.locator(at(YESTERDAY)).click()
    setmeal("lunch")
    assert get()["days"]==start["days"]
    btn.evaluate("e=>{e.click();e.click()}")
    result=get()
    assert TODAY not in result["days"]
    assert result["days"][YESTERDAY]==start["days"][YESTERDAY]+[{**e,"meal":"lunch","t":e["t"]-86400000} for e in start["days"][TODAY]]
    assert result["my"]==start["my"] and result["combos"]==start["combos"]
    p.locator("#t-undo").click()
    assert get()["days"]==start["days"]
    # Meal-only still keeps the day, portions, timestamps and entries in the same order.
    choose("egg","plov","fruit","bread")
    setmeal("lunch")
    btn.click()
    after=get()
    assert after["days"][YESTERDAY]==start["days"][YESTERDAY]
    assert [{**e,"meal":"lunch"} if e["id"] in ("egg","fruit") else e for e in start["days"][TODAY]]==after["days"][TODAY]
    p.locator("#t-undo").click()
    assert get()["days"]==start["days"]
    if lang=="ru":
        # An older day can reach Today plus a new meal; undo keeps a later unrelated edit.
        p.locator('#week [data-k="'+YESTERDAY+'"]').evaluate("e=>e.click()")
        choose("soup")
        p.locator(at(TODAY)).click()
        setmeal("dinner")
        expect(btn).to_have_text("Перенести на сегодня на ужин")
        btn.click()
        recent=get()["days"][TODAY][-1]
        assert recent=={**start["days"][YESTERDAY][0],"meal":"dinner","t":start["days"][YESTERDAY][0]["t"]+86400000}
        p.evaluate("d=>{__porsiya.S().days[d].find(e=>e.id==='soup').g+=5}",TODAY)
        p.locator("#t-undo").click()
        assert get()["days"][YESTERDAY]==[{**start["days"][YESTERDAY][0],"g":recent["g"]+5}]
        p.evaluate("d=>{__porsiya.S().days[d].find(e=>e.id==='soup').g-=5}",YESTERDAY)
        p.locator('#week [data-k="'+TODAY+'"]').evaluate("e=>e.click()")
        assert get()["days"]==start["days"]
    choose("plov","bread")
    setmeal("lunch")
    expect(btn).to_be_disabled()
    expect(btn).to_have_text(same)
    assert get()["days"]==start["days"]
    p.locator("#sh-close").click()
    if lang=="ru":
        p.locator("#diary-pick-move").click()
        setmeal("dinner")
        # A conflicting local change between the opening and confirmation must not move a subset.
        p.evaluate("d=>{__porsiya.S().days[d].find(e=>e.id==='plov').g+=5}",TODAY)
        btn.click()
        assert all(e["meal"]!="dinner" for e in get()["days"][TODAY])
        assert p.locator("#meals [data-picked]").count()==0
        choose("egg")
        setmeal("dinner")
        p.locator(at(YESTERDAY)).click()
        btn.click()
        # A subsequent meal edit may mutate the same object; Undo must not overwrite it.
        p.evaluate("d=>{__porsiya.S().days[d].find(e=>e.id==='egg').meal='snack'}",YESTERDAY)
        p.locator("#t-undo").click()
        assert next(e for e in get()["days"][YESTERDAY] if e["id"]=="egg")["meal"]=="snack"
        assert all(e["id"]!="egg" for e in get()["days"][TODAY])
    assert not errors,errors
    c.close()
    print(lang,width,"date+meal in both orders; same-day and previous-day; preserving records; undo: PASS",flush=True)

if __name__=="__main__":
    with sync_playwright() as p:
        b=p.chromium.launch(executable_path=os.environ.get("NOMI_CHROMIUM"),args=["--no-sandbox","--no-zygote","--disable-gpu"])
        for lang,width in [("ru",390),("en",320),("kk",360),("uz",320)]:test(b,lang,width)
        b.close()
    print("ISSUES none")
