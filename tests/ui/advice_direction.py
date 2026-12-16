# Mixed diary histories: check that Nomi's advice points toward the configured calorie goal.
# Run against the local app (python3 -m http.server 8765), never the production bot.
import os
from playwright.sync_api import sync_playwright

PORT = int(os.environ.get("NOMI_TEST_PORT", "8765"))
CASES = r"""
() => {
  const P = window.__porsiya, out = {};
  const key = d => new Date(+d - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
  const person = (goal, ratios, fats, food = "Курица с рисом", manual = false, incomplete = false, extra = 14) => {
    const S = { onboarded:true, profile:{ name:"Тест", sex:"m", age:32,height:180,weight:82,
      goal, train:{n:0}, manual:{on:manual, k:2400,p:150,f:70,c:290} }, days:{}, weights:{}, normDays:{}, settings:{carry:false} };
    P.nomi.sim(S);
    for (let i = 1; i <= extra; i++) {
      const d = new Date(); d.setDate(d.getDate()-i); d.setHours(13,0,0,0);
      const k = key(d), nm = P.wk.nf(k), r = ratios(i,d.getDay()), f = nm.f * fats,
        p = nm.p * 0.9, kcal = nm.k * r, c = Math.max(0,(kcal-4*p-9*f)/4);
      const n = incomplete && i > 5 ? 1 : 2;
      S.normDays[k] = { k:nm.k, p:nm.p, f:nm.f, c:nm.c, effective:nm.k, carry:false, at:+d }; // как у живого человека: норма дня сохраняется в тот же день (2.1.534)
      S.days[k] = Array.from({length:n}, (_,j) => ({id:k+j,n:food,meal:j===0?"lunch":"dinner",
        k:kcal/n,p:p/n,f:f/n,c:c/n,t:+d+j*1000}));
    }
    return P.nomi.sim(S);
  };
  out.weekendsLow = person("keep", (_i,wd) => wd===0 || wd===6 ? 0.78 : 0.60, 0.9);
  out.weekendsOver = person("lose", (_i,wd) => wd===0 || wd===6 ? 1.33 : 0.98, 0.9);
  out.mixedGain = person("gain", i => i <= 8 ? 0.74 : 1.22, 1.35);
  out.recentOver = person("lose", i => i <= 2 ? 1.24 : 0.74, 0.9);
  out.swapLow = person("lose", () => 0.76, 0.8, "Салат с майонезом");
  out.swapHigh = person("lose", () => 1.22, 0.9, "Салат с майонезом");
  out.swapSparse = person("keep", () => 1.19, 0.9, "Салат с майонезом", true, true);
  P.nomi.swap({t:"Тестовая замена",s:"Сэкономь калории"});
  out.aiSwapLow = person("keep", () => 0.75, 0.9);
  out.aiSwapHigh = person("keep", () => 1.20, 0.9);
  person("gain", () => 1.20, 2.7);
  out.gainCarbsOver = P.nomi.mac("c");
  person("gain", () => 0.74, 1.35);
  out.gainCarbsUnder = P.nomi.mac("c");
  person("gain", () => 1.20, 0.98);
  out.gainFatOver = P.nomi.mac("f");
  const prev = (i) => { const d=new Date(); d.setDate(d.getDate()-((d.getDay()+6)%7)-i*7); return key(d); };
  const weekly = (fats, failed) => {
    person("gain", () => 0.67, fats, "Курица с рисом", false, false, 30);
    const S = P.wk.S(), hist = (i,m,ok)=>({w:prev(i),it:[{m,n:2,g:ok?2:0}],ok});
    S.wk = { lv:{}, h: failed ? [hist(1,"fat",false)] : [hist(2,"pro",true), hist(1,"enough",true)], st:0 };
    P.wk.sync();
    return P.wk.state().it.map(x=>x.m);
  };
  out.weeklyLow = weekly(0.8,false);
  out.weeklyStaleFat = weekly(0.8,true);
  out.weeklyRealFat = weekly(1.28,false);
  return out;
}
"""

def main():
    with sync_playwright() as p:
        browser = p.chromium.launch()
        page = browser.new_page()
        page.route("**/*", lambda r: r.continue_() if r.request.url.startswith(f"http://127.0.0.1:{PORT}/") else r.abort())
        page.goto(f"http://127.0.0.1:{PORT}/?demo=1&lang=ru")
        page.wait_for_function("window.__porsiya && window.__porsiya.nomi")
        r = page.evaluate(CASES)
        for key, item in r.items():
            if isinstance(item, (str, list)):
                print(key, item)
            else:
                print(key, item["mode"], (item["prob"] or {}).get("k"), (item["swap"] or {}).get("t"))
        issue = lambda x: (r[x]["prob"] or {}).get("k")
        checks = {
            "low weekends are not excess": r["weekendsLow"]["mode"] == "under" and issue("weekendsLow") != "we",
            "real weekend excess remains": issue("weekendsOver") == "we",
            "gain deficit takes priority over minority excess": r["mixedGain"]["mode"] == "under" and issue("mixedGain") not in ("fat", "rfat"),
            "last two days do not reverse persistent deficit": r["recentOver"]["mode"] == "under" and issue("recentOver") != "rkcal",
            "no calorie-cutting fallback on under-eating": r["swapLow"]["mode"] == "under" and not r["swapLow"]["swap"],
            "fallback stays on real overage": bool(r["swapHigh"]["swap"]),
            "no calorie-cutting advice on sparse diary": issue("swapSparse") == "part" and not r["swapSparse"]["swap"],
            "no calorie-cutting AI advice on under-eating": r["aiSwapLow"]["mode"] == "under" and not r["aiSwapLow"]["swap"],
            "AI swap stays on real overage": (r["aiSwapHigh"]["swap"] or {}).get("t") == "Тестовая замена",
            "weekly tasks do not interpret low calories as excess fat or sweets": r["weeklyLow"] == ["enough"],
            "no automatic repeat of already resolved fat task": r["weeklyStaleFat"] == ["enough"],
            "recorded fat excess still counts even on low calories": "fat" in r["weeklyRealFat"],
        }
        checks.update({
            "macro carbs advice does not add calories on gain overage": not any(x in r["gainCarbsOver"] for x in ("добавить", "есть больше")),
            "macro carbs advice still adds on gain deficit": "добавить" in r["gainCarbsUnder"],
            "macro fat advice does not try to add calories on gain overage": "добрать калории" not in r["gainFatOver"],
        })
        failures = [k for k,v in checks.items() if not v]
        print("ISSUES", failures or "none")
        assert not failures

if __name__ == "__main__":
    main()
