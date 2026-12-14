"""Deterministic local browser checks for weekly challenge edge cases."""
import os
from playwright.sync_api import sync_playwright

PORT = int(os.getenv("NOMI_TEST_PORT", "8765"))
BASE = f"http://127.0.0.1:{PORT}"
# Expose private helpers only in the test browser, before the app runs the first render.
HOOK = """window.__porsiya.wk.edge = { item: wkItem, next: wkNext, finish: wkFinish, bonus: wkBonus };"""
INIT = r"""
() => {
  const P=__porsiya,W=P.wk,H=W.edge,S=P.S(),now=Date;
  const mon='2026-12-14', thu='2026-12-17', fri='2026-12-18', sat='2026-12-19', sun='2026-12-20', next='2026-12-21';
  let clock;
  Date=class extends now {
    constructor(...args){ super(...(args.length?args:[clock])); }
    static now(){ return clock; }
  };
  const setDate=(day)=>{ clock=+new now(day+'T19:00:00'); };
  const primary=(m,n,from)=>({m,n,...(from?{from}:{})});
  const put=(k,K,p=100,f=40,sugar=0,meals=2)=>{ S.days[k]=Array.from({length:meals},(_,i)=>({id:k+i,n:'Обед',k:K/meals,p:p/meals,f:f/meals,c:99,s:sugar/meals,sr:sugar*4/K,meal:i?'dinner':'lunch',t:+new now(k+'T18:00:00')})); };
  const clean=(date,it,from=mon,bx=null)=>{ setDate(date); S.days={}; S.profile.manual={on:true,k:2000,p:100,f:50,c:275}; S.profile.goal='keep'; S.profile.train={n:0,min:60,type:"mixed",days:[]}; S.plan=null; S.settings.carry=false;
    S.wk={w:mon,from,it,bx,lv:{},h:[],st:0,fx:'test'}; };
  window.WKT={P,W,H,S,mon,thu,fri,sat,sun,next,setDate,primary,put,clean};
}
"""

def main():
    with sync_playwright() as p:
        browser=p.chromium.launch()
        pg=browser.new_page(viewport={"width":390,"height":844})
        def route(r):
            url=r.request.url
            if not url.startswith(BASE+"/"): return r.abort()
            if "/app.js?" not in url: return r.continue_()
            res=r.fetch()
            js=res.text()
            marker="  window.__porsiya.planSlip ="
            assert js.count(marker)==1
            return r.fulfill(response=res,body=js.replace(marker,HOOK+"\n"+marker))
        pg.route("**/*",route)
        pg.goto(BASE+"/?demo=1&lang=ru")
        pg.wait_for_function("window.__porsiya?.wk?.edge")
        pg.evaluate(INIT)
        result=pg.evaluate(r"""() => {
          const {P,W,H,S,mon,thu,fri,sat,sun,next,setDate,primary,put,clean}=WKT, out={};
          clean(fri,[primary('fat',2)]);
          put(fri,1200,100,53);
          W.render(); out.fatIncomplete=!document.querySelector('#t-wk').textContent.includes('засчитывается');
          put(fri,1400,100,53);
          W.render(); out.fatProvisional=document.querySelector('#t-wk').textContent.includes('Сегодня жиров чуть больше нормы.')
            && H.item(S.wk.it[0]).g===0;
          out.fridayLimitNoBonus=H.next(S.wk.it[0],false)==='Новое задание будет в понедельник';
          clean(fri,[primary('pro',1)]);
          out.fridayCreditBonus=H.next(S.wk.it[0],false).includes('дополнительное');
          put(fri,1000,90); out.proToday=H.item(S.wk.it[0]).g===1;
          out.bonusFriday=H.bonus()?.from===sat;
          setDate(sat); out.bonusSaturday=H.bonus()===null;
          clean(sun,[primary('kcal',2)],sat);
          put(fri,2000);put(sat,1800);put(sun,2200);
          out.limitSundayProvisional=H.item(S.wk.it[0]).g===1;
          setDate(next); H.finish();out.sundayFinal=S.wk.h[0].it[0].g===2 && S.wk.h[0].ok;
          clean(sun,[primary('log',2,fri)],thu,{m:'pro',n:1,from:sat,nt:1});
          put(thu,1000);put(fri,1000,100,40,0,1);put(sat,1000,100,40,0,1);
          out.afterEditPrimary=H.item(S.wk.it[0]).g===0;
          setDate(next); H.finish();out.revokedBonus=!S.wk.h[0].bx && !S.wk.lv.pro;
          clean(sun,[primary('pro',2,fri)]);
          put(thu,2000,90);put(fri,2000,89.9);put(sat,2000,90);
          out.proBoundaryAndStart=H.item(S.wk.it[0]).g===1;
          put(sun,1199,100,50,50);
          out.sweetIncomplete=!W.pass('sweet',sun);
          put(sun,1200,100,50,50);
          out.sweetAtBound=W.pass('sweet',sun);
          put(sun,1200,100,50,50.25);
          out.sweetAboveBound=!W.pass('sweet',sun);
          put(sun,1400,100,55);
          out.fatAtBothBounds=W.pass('fat',sun);
          put(sun,1400,100,55.01);
          out.fatAboveBound=!W.pass('fat',sun);

          clean(next,[]); S.profile.manual.on=false; S.profile.goal='gain';
          for(let i=1;i<=21;i++){
            const d=new Date(next+'T12:00:00'); d.setDate(d.getDate()-i); const k=d.toISOString().slice(0,10), nf=W.nf(k);
            put(k,P.dayNorm(k)*1.15,nf.p,nf.f*0.85);
          }
          S.wk={w:null,from:null,it:null,bx:null,lv:{enough:{n:3,w:0,f:1}},h:[{w:mon,it:[{m:'enough',n:3,g:0}],ok:false}],st:0};
          W.sync();
          out.recoveredGainDoesNotRepeat=S.wk.it.every(x=>x.m!=='enough');
          clean(sun,[primary('fat',1)],sun); S.wk.lv={fat:{n:5,w:0,f:0}};
          setDate(next);H.finish();out.shortFirstWeekKeepsLevel=S.wk.lv.fat.n===5;

          clean(sun,[primary('pro',2)]);
          put(fri,1000,90);put(sat,1200,90);
          setDate(next); H.finish(); const saved=S.wk.h[0]; delete S.days[fri]; delete S.days[sat];
          S.wk.w=next; S.wk.it=[]; S.wk.res=mon; S.wk.rs=null;
          W.result();
          out.savedDots=!!document.querySelector('.wk-res') && document.querySelectorAll('#sh-body .wk-cd .ok').length===2;
          P.closeSheet();
          return out;
        }""")
        # Result with two primary assignments: the one that failed explains the failure.
        pg.wait_for_timeout(550)
        result.update(pg.evaluate(r"""() => {
          const {P,W,S,mon,next}=WKT;
          S.wk.w=next; S.wk.it=[]; S.wk.rs=null; S.wk.res=mon;
          S.wk.h=[{w:mon,from:mon,it:[{m:'pro',n:2,g:3},{m:'fat',n:2,g:1}],ok:false,bx:null}];
          try { W.result(); } catch(e){ return {failureWithoutNextTask:false, failedSecondExplained:false};}
          const body=(document.querySelector('#sh-body .wk-res')?.textContent||'').replace(/ /g,' ');
          return {failureWithoutNextTask:body.includes('Неделя не задалась'), failedSecondExplained:body.includes('Жиры в норме') && !body.includes('Белка хватило')};
        }"""))
        for lang, expected in (
            ("en","Fat is slightly above your target today."),
            ("kk","Бүгін май мөлшері нормадан сәл жоғары."),
            ("uz","Bugun yog‘ miqdori me’yordan biroz yuqori."),
        ):
            pg.goto(BASE+f"/?demo=1&lang={lang}")
            pg.wait_for_function("window.__porsiya?.wk?.edge")
            pg.evaluate(INIT)
            pg.evaluate("""() => {
              const {W,clean,fri,primary,put}=WKT;
              clean(fri,[primary('fat',2)]);
              put(fri,1400,100,53); W.render();
            }""")
            pg.wait_for_function("s => document.querySelector('#t-wk').textContent.includes(s)", arg=expected,timeout=5000)
            result[f"fatCopy/{lang}"]=True
        fails=[k for k,v in result.items() if not v]
        print(f"{len(result)} cases; ISSUES", fails or "none")
        assert not fails

if __name__=="__main__":
    main()
