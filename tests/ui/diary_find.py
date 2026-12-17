"""Diary search is local and independent of History's report range."""
import datetime as dt
import os
from playwright.sync_api import expect, sync_playwright
from bulk_diary import setup, TODAY, YESTERDAY, MEAL

TITLE={"ru":"Поиск по дневнику","en":"Search diary","kk":"Күнделіктен іздеу","uz":"Kundalikdan qidirish"}
EMPTY={"ru":"Ничего не найдено","en":"No entries found","kk":"Жазба табылмады","uz":"Hech narsa topilmadi"}
OLD="2026-09-12"

def run(b,lang,width):
    ctx,p,errors=setup(b,lang,width)
    p.evaluate("""([d,y,old,obj])=>{
      const s=__porsiya.S();
      s.days[d].push({...obj,id:'baked',n:'Запечённая гречка с курицей',meal:'lunch',t:obj.t+2});
      s.days[y].push({...obj,id:'evil',n:'Плов <img src=x onerror=alert(1)>',g:140,meal:'dinner',t:obj.t-86400000});
      s.days[old]=[{...obj,id:'old',n:'Плов с курицей',g:210,k:370,meal:'dinner',t:Date.parse(old+'T17:08Z')}];
      for (let i=0;i<35;i++) {
        const date=new Date(Date.UTC(2026,9,26-i,14)).toISOString().slice(0,10);
        (s.days[date] ||= []).push({...obj,id:'many'+i,n:'Плов '+i,t:Date.parse(date+'T14:00Z')});
      }
      s.my.push({...obj,id:'fav-only',n:'То, чего нет в дневнике'});
      __porsiya.show('history',{force:true});
    }""",[TODAY,YESTERDAY,OLD,MEAL])
    captured=[]
    p.on("request",lambda req:captured.append(req.url) if "/recognize" in req.url or "/voice" in req.url else None)
    p.locator("#diary-find-open").click()
    expect(p.locator("#sh-title")).to_have_text(TITLE[lang])
    q=p.locator("#diary-query")
    rows=p.locator(".diary-find-row")
    q.fill("дневнике")
    expect(p.locator("#diary-find-status")).to_have_text(EMPTY[lang])
    expect(rows).to_have_count(0)
    q.fill("курицей запеченная")
    expect(rows).to_have_count(1)
    expect(rows.locator("b")).to_have_text("Запечённая гречка с курицей")
    q.fill("  ПЛОВ  ")
    expect(rows).to_have_count(30)
    expect(rows.first.locator("b")).to_have_text("Домашний плов")
    expect(rows.nth(1).locator("b")).to_have_text("Плов <img src=x onerror=alert(1)>")
    expect(p.locator("#diary-find-list img")).to_have_count(0)
    p.locator("#diary-find-more").click()
    expect(rows).to_have_count(38)
    expect(rows.last.locator("b")).to_have_text("Плов с курицей")
    assert rows.last.evaluate("e=>e.getBoundingClientRect().right<=innerWidth")
    q.fill("плов   курицей")
    expect(rows).to_have_count(1)
    rows.first.click()
    expect(p.locator("#pe-n")).to_have_value("Плов с курицей")
    expect(p.locator("#pe-copy")).to_be_visible()
    p.locator("#sh-back").click()
    expect(q).to_have_value("плов   курицей")
    expect(rows).to_have_count(1)
    rows.first.click()
    if lang=="ru":
        p.locator("#pe-date").click()
        expect(p.locator("#pe-move-grid")).to_be_visible()
        p.locator("#sh-back").click()
        expect(p.locator("#pe-n")).to_have_value("Плов с курицей")
        p.locator("#sh-back").click()
        expect(q).to_have_value("плов   курицей")
        rows.first.click()
    p.locator("#pe-copy").click()
    expect(p.locator("#pct-add")).to_be_visible()
    p.locator("#sh-back").click()
    expect(p.locator("#pe-n")).to_have_value("Плов с курицей")
    p.locator("#sh-back").click()
    expect(q).to_have_value("плов   курицей")
    rows.first.click()
    p.locator("#pe-copy").click()
    before=p.evaluate("d=>structuredClone(__porsiya.S().days[d])",OLD)
    p.locator("#pct-add").evaluate("e=>{e.click();e.click()}")
    after=p.evaluate("""([d,old])=>({today:__porsiya.S().days[d],old:__porsiya.S().days[old]})""",[TODAY,OLD])
    assert after["old"]==before
    copies=[e for e in after["today"] if e["n"]=="Плов с курицей"]
    assert len(copies)==1 and copies[0]["g"]==210 and copies[0]["k"]==370 and copies[0]["meal"]=="dinner"
    assert copies[0]["id"]!="old"
    assert not errors,errors
    assert not captured,captured
    ctx.close()
    print(lang,width,"local matching, date range, pagination, safe labels, exact entry and copying: PASS",flush=True)

if __name__=="__main__":
    with sync_playwright() as p:
        b=p.chromium.launch(executable_path=os.environ.get("NOMI_CHROMIUM"),args=["--no-sandbox","--no-zygote","--disable-gpu"])
        for lang,width in [("ru",390),("en",320),("kk",360),("uz",320)]:run(b,lang,width)
        b.close()
    print("ISSUES none")
