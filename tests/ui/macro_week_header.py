"""The three macro sheets share a compact seven-day section without the tally."""
import os
from playwright.sync_api import sync_playwright
from macro_coach_cards import NOW, dataset
from meal_rhythm import page_for

def main():
    chromium = os.environ.get("NOMI_TEST_CHROMIUM")
    opts = dict(executable_path=chromium, args=["--no-sandbox"]) if chromium else {}
    with sync_playwright() as w:
        b=w.chromium.launch(**opts)
        for lang, theme, width in (("ru","dark",390),("en","light",320),("kk","dark",320),("uz","light",390)):
            ctx,p,errors=page_for(b,lang,dataset(theme),width=width,now=NOW)
            p.locator("#sh-close").click()
            for k in ("p","f","c"):
                p.locator("#c-"+k).click()
                week=p.locator("#mw").locator("..")
                assert week.locator(":scope > .card-t + .card-s + #mw").count()==1
                assert week.locator(":scope > .c-head, :scope > .muted").count()==0
                summary=week.locator(".card-s").inner_text().strip()
                assert summary and (k!="p" or "71" in summary)
                assert week.locator("#mw .wb").count()==7
                assert week.evaluate("""e=>{
                    const h=e.querySelector('.card-t').getBoundingClientRect();
                    const s=e.querySelector('.card-s').getBoundingClientRect();
                    return Math.abs(s.top-h.bottom-3)<.5 && e.scrollWidth<=e.clientWidth;
                }""")
                assert p.locator("#sh-body .nm-tip .nm-say-b").inner_text().strip()
                p.locator("#sh-close").click()
            if lang=="ru":
                p.evaluate("""() => {
                    const s=__porsiya.S();
                    for (const d of Object.keys(s.days)) s.days[d]=[{id:d+'-k',n:'Только ккал',k:500,p:0,f:0,c:0,g:180,meal:'lunch',t:Date.parse(d+'T12:00:00Z')}];
                }""")
                p.locator("#c-p").click()
                sub=p.locator("#mw").locator("..").locator(".card-s")
                assert "БЖУ не указаны" in sub.inner_text()
                p.locator("#sh-close").click()
                p.evaluate("Object.keys(__porsiya.S().days).forEach(d=>delete __porsiya.S().days[d])")
                p.locator("#c-p").click()
                assert "когда начнёшь записывать еду" in sub.inner_text()
            assert not errors, errors
            ctx.close()
            print(lang, "OK")
        b.close()

if __name__=="__main__":
    main()
