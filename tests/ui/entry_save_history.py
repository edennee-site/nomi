"""Saving without edits is a no-op; a real edit updates only the entry's own day."""
import os
from playwright.sync_api import expect, sync_playwright
from bulk_diary import setup, TODAY, YESTERDAY

SAVED={"ru":"Сохранено","en":"Saved","kk":"Сақталды","uz":"Saqlandi"}

def test(b,lang,width):
    ctx,p,errors=setup(b,lang,width)
    today=lambda:p.evaluate("d=>structuredClone(__porsiya.S().days[d])",TODAY)
    old=lambda:p.evaluate("d=>structuredClone(__porsiya.S().days[d])",YESTERDAY)
    dayrow=p.locator('#h-days [data-k="'+YESTERDAY+'"] .pv2 b')
    p.locator('.tab[data-tab="history"]').click()
    expect(dayrow).to_have_text("120")
    before=old(); today_before=today()
    def open_entry():
        p.locator("#diary-find-open").click()
        p.locator("#diary-query").fill("Суп")
        p.locator(".diary-find-row").click()
        expect(p.locator("#pe-n")).to_have_value("Суп")
    def save():
        p.locator("#pe-save").click()
        expect(p.locator("#sheet")).not_to_have_class("sheet open")
        expect(p.locator("#sheet.open")).to_have_count(0)
    open_entry()
    save()
    assert old()==before and today()==today_before
    expect(p.locator("#toast.show")).to_have_count(0)
    expect(dayrow).to_have_text("120")
    open_entry()
    plus=p.locator('[data-step="g"] [data-d="1"]')
    minus=p.locator('[data-step="g"] [data-d="-1"]')
    plus.tap(); minus.tap()
    p.locator("#pe-n").fill("Другой суп")
    p.locator("#pe-n").fill("Суп")
    p.locator("#pe-n").blur()
    save()
    assert old()==before and today()==today_before
    expect(p.locator("#toast.show")).to_have_count(0)
    open_entry()
    plus.tap()
    expect(p.locator("#pe-k")).to_have_text("125")
    save()
    after=old()
    assert len(after)==1 and after[0]["id"]==before[0]["id"]
    assert after[0]["t"]==before[0]["t"] and after[0]["meal"]==before[0]["meal"]
    assert after[0]["g"]==260 and after[0]["k"]==125
    assert today()==today_before
    expect(dayrow).to_have_text("125")
    expect(p.locator("#toast.show .tx")).to_have_text(SAVED[lang])
    assert not errors,errors
    ctx.close()
    print(lang,width,"unchanged edit has no toast or write; same-day History updates after real edit: PASS",flush=True)

if __name__=="__main__":
    with sync_playwright() as p:
        b=p.chromium.launch(executable_path=os.environ.get("NOMI_CHROMIUM"),args=["--no-sandbox","--no-zygote","--disable-gpu"])
        for lang,width in [("ru",390),("en",320),("kk",360),("uz",320)]:test(b,lang,width)
        b.close()
    print("ISSUES none")
