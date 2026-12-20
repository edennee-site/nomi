"""Compare previous-week card + JPEG and letter facts, with no live requests."""
import asyncio
import os
from datetime import datetime, timezone
from playwright.async_api import async_playwright
from wkshare_base import page

NOW = datetime(2026, 12, 21, 12, tzinfo=timezone.utc)
SETUP = """() => {
 const S=__porsiya.S(), W=__porsiya.ws;
 const date=i=>'2026-12-'+String(i);
 function put(i,k,p,f,c,slot=0) {
   const a={id:'e'+i+':'+slot, meal:slot?'dinner':'lunch', n:'Пример', k,p,f,c,g:150};
   (S.days[date(i)]??=[]).push(a);
 }
 function clear(){
   S.days={}; S.weights={}; S.normDays={}; S.diaryStart='2026-06-01';
   for(let i=7;i<=21;i++) S.normDays[date(i)]={k:2000,effective:2000,p:120,f:60,c:190,at:1};
   S.profile.weightSeed=null; S.settings.carry=false; S.plan=null;
 }
 function full(i,k,p=120){ put(i,k-100,p,60,190);put(i,100,0,0,25,1); }
 function letter(){const f=__porsiya.nomi.ltFacts();return [f.logged,f.inNorm,f.over,f.under,f.best];}
 clear();
 for(let i=14;i<=20;i++)full(i,2200);
 const upper=[letter(),W.data().inN];
 clear();
 [1799,1800,1801,2000,2199,2200,2201].forEach((n,j)=>full(14+j,n));
 put(21,9999,0,0,0);put(13,9999,0,0,0);
 const bounds=[letter(),W.data().inN,W.data().days,W.data().a.k];
 clear();
 full(14,1800); put(15,2000,0,0,0); full(16,2200,121); put(16,200,0,0,0,2);
 S.normDays[date(15)]={k:2400,effective:2400,p:240,f:120,c:220,at:1};
 S.weights={ '2026-06-01':80, '2026-12-14':72.2, '2026-12-16':72.3, '2026-12-20':null, '2026-12-21':75 };
 const mixed=W.data(); S.profile.weightSeed=date(14); const seed=W.data().dw;
 delete S.days[date(14)]; const noMacros=W.data(); S.weights={ '2026-06-01':80,'2026-12-16':72 }; const stale=W.data().dw;
 clear();
 put(14,1000,0,0,250); put(15,1000,1.2,0,250); const actualZero=W.data();
 clear();
 full(14,1800);put(15,2000,0,0,0);S.weights={ '2026-12-14':72.2,'2026-12-17':72.3 };
 return {upper,bounds,mixed,seed,noMacros,stale,actualZero};
}"""
I18N = {
    "ru": ("Дни с полными БЖУ: 1 из 2", "Нет данных"),
    "en": ("Days with complete macros: 1 of 2", "No data"),
    "kk": ("БЖК толық көрсетілген күндер: 1 / 2", "Дерек жоқ"),
    "uz": ("Oqsil, yog‘ va uglevodlar to‘liq kiritilgan kunlar: 1/2", "Ma’lumot yo‘q"),
}

async def main():
    chromium = os.environ.get("NOMI_TEST_CHROMIUM")
    async with async_playwright() as p:
        b = await p.chromium.launch(**({"executable_path": chromium, "args": ["--no-sandbox"]} if chromium else {}))
        for lang, (partial, none) in I18N.items():
            for theme in ("light", "dark"):
                pg = await page(b, theme, url=f"?demo=1&lang={lang}", timezone="Asia/Tashkent")
                errors = []
                pg.on("pageerror", lambda e: errors.append(str(e)))
                await pg.clock.set_fixed_time(NOW)
                if theme == "dark":
                    await pg.set_viewport_size({"width": 320, "height": 720})
                r = await pg.evaluate(SETUP)
                assert r["upper"][0][:4] == [7, 7, 0, 0] and r["upper"][0][4] and r["upper"][1] == 7, r["upper"]
                assert r["bounds"][0][:4] == [7, 5, 1, 1] and r["bounds"][1:3] == [5, 7], r["bounds"]
                m = r["mixed"]
                assert (m["days"], m["macDays"], m["a"], m["n"], m["dw"]) == (
                    3, 1, {"k":2067,"p":120,"f":60,"c":215}, {"k":2133,"p":120,"f":60,"c":190}, .1), m
                assert r["seed"] is None and r["stale"] is None
                assert r["noMacros"]["macDays"] == 0
                assert r["noMacros"]["a"] == {"k": 2200, "p": None, "f": None, "c": None}
                assert r["actualZero"]["macDays"] == 2 and r["actualZero"]["a"]["f"] == 0
                if lang == "ru" and theme == "light":
                    active = """() => {
                        const S=__porsiya.S(), k='2026-12-13';
                        S.days[k]=S.days['2026-12-14'].map(x=>({...x}));
                        const d=__porsiya.ws.data(), f=__porsiya.nomi.ltFacts();
                        return [d.mon.getDate(),d.sun.getDate(),d.days,f.logged];
                    }"""
                    await pg.clock.set_fixed_time(datetime(2026, 12, 20, 18, 59, 59, tzinfo=timezone.utc))
                    assert await pg.evaluate(active) == [7,13,1,1]
                    await pg.clock.set_fixed_time(datetime(2026, 12, 20, 19, tzinfo=timezone.utc))
                    assert await pg.evaluate(active) == [14,20,2,2]
                    await pg.clock.set_fixed_time(NOW)
                await pg.locator('[data-tab=history]').click()
                await pg.locator("#ws-open").click()
                note = pg.locator(".ws-mn")
                await note.wait_for()
                assert await note.text_content() == partial, (lang, await note.text_content())
                assert await note.evaluate("el=>el.scrollWidth<=el.clientWidth"), lang
                assert await pg.locator(".ws-rw").nth(1).locator("b").inner_text() in ("120 / 120 г", "120 / 120 g"), lang
                await pg.evaluate("""() => {
                    window.__shareCapture = [];
                    const c = CanvasRenderingContext2D.prototype, f = c.fillText;
                    c.fillText = function(text, x, y, ...rest) {
                        if (this.canvas.width === 1080) {
                            const w=this.measureText(text).width, left=this.textAlign==='right'?x-w:x, right=left+w;
                            __shareCapture.push({text,left,right,y});
                        }
                        return f.call(this,text,x,y,...rest);
                    };
                    Object.defineProperty(navigator,'canShare',{configurable:true,value:()=>true});
                    Object.defineProperty(navigator,'share',{configurable:true,value:async ({files})=>{
                        const first=new Uint8Array(await files[0].slice(0,2).arrayBuffer());
                        window.__sharePayload=[files[0].name,files[0].type,[...first]];
                    }});
                }""")
                if lang == "kk":
                    assert await pg.locator(".ws-rw span").nth(2).inner_text() == "Май"
                await pg.locator("#ws-go").click()
                await pg.wait_for_function("window.__sharePayload")
                assert await pg.evaluate("window.__sharePayload") == [
                    "nomi-week-2026-12-14.jpg", "image/jpeg", [255, 216]]
                jpeg = await pg.evaluate("window.__shareCapture")
                assert partial in [x["text"] for x in jpeg], (lang, jpeg)
                if lang == "kk":
                    assert "Май" in [x["text"] for x in jpeg]
                assert all(x["left"] >= 72 and x["right"] <= 1008 for x in jpeg), (lang, jpeg)
                await pg.evaluate("""() => {
                    __porsiya.closeSheet(true);
                    delete __porsiya.S().days['2026-12-14'];
                    __porsiya.ws.open();
                }""")
                await pg.locator(".ws-card").wait_for()
                assert await pg.locator(".ws-mn").count() == 0
                vals = await pg.locator(".ws-rw b").all_text_contents()
                assert vals[1:4] == [none] * 3, (lang, vals)
                drawn = await pg.evaluate("""async () => {
                    __shareCapture=[];
                    await __porsiya.ws.draw();
                    return __shareCapture.map(x=>x.text);
                }""")
                assert drawn.count(none) == 3, (lang, drawn)
                assert not errors, errors
                print(lang, theme, "bounds, mixed and missing macros, weight, preview and JPEG", flush=True)
                await pg.context.close()
        await b.close()
    print("ISSUES none")

asyncio.run(main())
