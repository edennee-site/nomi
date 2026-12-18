"""Actual Nomi bubbles on all three detail screens, with weekly verdicts in current and historical diaries."""
import os
from datetime import datetime,timedelta,timezone
from playwright.sync_api import sync_playwright
from meal_rhythm import fixture,page_for

NOW=datetime(2026,12,28,12,tzinfo=timezone.utc)
DAY=NOW.date().isoformat()
OLD=(NOW-timedelta(days=5)).date().isoformat()
def dataset(theme):
    data=fixture([],theme=theme)
    data["profile"].update(goal="keep",manual={"on":True,"k":2000,"p":120,"f":62,"c":240})
    data["normDays"]={}
    data["days"]={}
    for i in range(1,15):
        d=(NOW-timedelta(days=i)).date().isoformat()
        a=[("Рис",26,22,100,"lunch","grain"),("Суп",28,24,105,"dinner","soup"),("Омлет & зелень",17,4,4,"breakfast","egg")]
        data["days"][d]=[dict(id=f"{d}-{j}",n=n,p=p,f=f,c=c,k=p*4+f*9+c*4,g=180,t=int((NOW-timedelta(days=i)).timestamp()*1000)+j,meal=meal,cat=cat) for j,(n,p,f,c,meal,cat) in enumerate(a)]
        data["normDays"][d]=dict(at=1,k=2000,p=120,f=62,c=240,effective=2000,carry=False)
    return data

def main():
    exe=os.environ.get("NOMI_TEST_CHROMIUM")
    opts=dict(executable_path=exe,args=["--no-sandbox","--no-zygote","--disable-gpu"]) if exe else {}
    with sync_playwright() as w:
        b=w.chromium.launch(**opts)
        for lang,width,theme,word in [("ru",320,"light","Белка"),("en",390,"light","Protein"),("kk",390,"dark","ақуыз"),("uz",390,"dark","oqsil")]:
            ctx,p,errors=page_for(b,lang,dataset(theme),width=width,now=NOW)
            p.locator("#sh-close").click()
            lines=[]
            for macro in ("p","f","c"):
                p.locator("#c-"+macro).click()
                bubble=p.locator("#sh-body .nm-tip .nm-say-b")
                bubble.wait_for()
                text=bubble.inner_text()
                assert 12<len(text)<260 and "undefined" not in text and "настройки" not in text,text
                assert sum(text.count(m) for m in ".!?")>=2,text
                if macro=="p":
                    assert word.lower() in text.lower(),(lang,text)
                    assert "49" not in text and "Омлет" not in text,text
                    assert bubble.locator("span[data-notr]").count()==1
                lines.append(text)
                p.locator("#sh-close").click()
            assert len(set(lines))==3
            # Four days with plenty of protein, three well below target, all
            # with sufficient records and calories. The message must guide,
            # not call the larger protein days a problem.
            p.evaluate("""() => { const s=__porsiya.S();
                for (const [i,d] of Object.keys(s.days).sort().reverse().entries()) {
                  for (const e of s.days[d]) {
                    const next = e.p * (i<4 ? 2 : 1);
                    e.k += 4*(next-e.p); e.p=next;
                  }
                }
            }""")
            # Force the day cards to pick up the modified diary.
            p.locator("#c-p").click()
            mixed=p.locator("#sh-body .nm-tip .nm-say-b").inner_text()
            assert "49" not in mixed and "Омлет" not in mixed,mixed
            assert sum(mixed.count(mark) for mark in ".!?")>=2,mixed
            if lang=="ru":
                assert "в 4 из последних 7 дней" in mixed or "в 3 из последних 7 дней" in mixed,mixed
                assert "перебор" not in mixed,mixed
            p.locator("#sh-close").click()
            p.evaluate("""d=>{__porsiya.show('history',{force:true}); document.querySelector('#h-days [data-k="'+d+'"]').click()}""",OLD)
            p.locator("#c-f").click()
            bubble=p.locator("#sh-body .nm-tip .nm-say-b")
            before=bubble.inner_text()
            assert "Омлет" not in before and 12<len(before)<260,before
            p.locator("#sh-close").click()
            # Same historical comment after today's records and target change.
            p.evaluate("""d=>{const a=__porsiya,s=a.S();s.profile.manual.k=4000;
                s.days[d]=[{id:'new',n:'Сегодня',k:3000,p:45,f:120,c:250,g:450,t:Date.now(),meal:'dinner'}]}""",DAY)
            p.locator("#c-f").click()
            assert bubble.inner_text()==before,(lang,before,bubble.inner_text())
            assert not errors,errors
            ctx.close()
        # Real protein detail and Nomi review, not just the classifier.
        data=dataset("light")
        for d, entries in data["days"].items():
            entries.append(dict(id=d+"-unknown",n="Только ккал",p=0,f=0,c=0,k=450,g=180,t=int(NOW.timestamp()*1000),meal="snack"))
        data["days"][DAY]=[dict(id="today-unknown",n="Только ккал",p=0,f=0,c=0,k=450,g=180,t=int(NOW.timestamp()*1000),meal="lunch")]
        ctx,p,errors=page_for(b,"ru",data,width=390,now=NOW)
        assert p.evaluate("() => !['pro','rpro'].includes(__porsiya.nomi.review().prob?.k)")
        assert p.evaluate("() => __porsiya.nomi.macKey('p')")== "standard"
        p.locator("#sh-close").click()
        p.locator("#c-p").click()
        assert "БЖУ не указаны" in p.locator(".d-hero").inner_text()
        assert "Осталось" not in p.locator(".d-hero").inner_text()
        assert p.locator("#sh-body").get_by_text("в норме 0 из 7",exact=True).count()==0
        assert not errors,errors
        ctx.close()
        ctx,p,errors=page_for(b,"ru",dataset("light"),width=320,now=NOW)
        p.locator("#sh-close").click()
        p.evaluate("window.NOMI_MASCOT = 0")
        for k,expected in (("p","по 30 г"),("f","за весь день"),("c","Углеводы есть")):
            p.locator("#c-"+k).click()
            assert expected in p.locator("#sh-body .tip-line").inner_text()
            assert p.locator("#sh-body .nm-tip").count()==0
            p.locator("#sh-close").click()
        assert not errors,errors
        ctx.close()
        b.close()
    print("All 3 real cards, 4 languages, narrow/dark, no dish names and historical isolation: ISSUES none")

if __name__=="__main__": main()
