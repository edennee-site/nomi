"""A completed calendar date keeps its real observed calories and macro goals."""
import os
from datetime import datetime, timezone
from pathlib import Path
from playwright.sync_api import sync_playwright
from meal_rhythm import fixture, page_for

MON,TUE,SUN = "2026-12-14","2026-12-15","2026-12-13"
stamp = lambda n: datetime(2026,12,n,20,tzinfo=timezone.utc)
data=fixture([])
data['profile'].update(goal='lose',manual={'on':False})
data['settings']['carry']=False
source=(Path(__file__).resolve().parents[2]/'app.js').read_text()
mark="  window.__porsiya.nomi ="
assert source.count(mark)==1
patched=source.replace(mark,"  window.auditMergeDiary = svMerge;\n"+mark)

def main():
    exe=os.environ.get('NOMI_TEST_CHROMIUM')
    opts=dict(executable_path=exe,args=['--no-sandbox','--no-zygote','--disable-gpu']) if exe else {}
    with sync_playwright() as w:
        b=w.chromium.launch(**opts)
        c,p,errs=page_for(b,'ru',data,now=stamp(14),old=patched)
        p.locator('#sh-close').click()
        snapshot=lambda day:p.evaluate("""d=>{const {k,p,f,c}=__porsiya.wk.nf(d);return {cal:__porsiya.dayNorm(d),mac:[k,p,f,c]};}""",day)
        original=snapshot(MON)
        p.evaluate("""([day,k])=>{
            const a=__porsiya;
            a.wk.addEntries([{n:"Приём пищи",k,p:25,f:14,c:50,g:450}], "lunch",day);
            a.toToday();a.show("today",{force:true});
        }""",[MON,original['cal']])
        assert p.evaluate("d=>__porsiya.S().normDays[d].effective",MON)==original['cal']
        p.clock.set_fixed_time(stamp(15))
        p.evaluate("""()=>{const a=__porsiya;a.S().profile.goal="gain";a.toToday();a.show("today",{force:true});}""")
        assert snapshot(MON)==original
        assert snapshot(TUE)['cal']!=original['cal']
        p.evaluate('__porsiya.show("history",{force:true})')
        assert '100%' in p.locator('#h-days [data-k="'+MON+'"]').inner_text()
        assert p.evaluate("d=>Object.hasOwn(__porsiya.S().normDays,d)",SUN) is False
        p.evaluate("""day=>__porsiya.wk.addEntries([{n:"Новая цель",k:300,p:12,f:8,c:35,g:180}],"dinner",day)""",TUE)
        persisted=p.evaluate("JSON.parse(localStorage.getItem('porsiya.v1'))")
        assert persisted['profile']['goal']=='gain'
        c.close()
        c,p,errors2=page_for(b,'ru',persisted,now=stamp(15),old=patched)
        p.locator('#sh-close').click()
        assert snapshot(MON)==original and p.evaluate('__porsiya.S().profile.goal')=='gain'
        assert not errors2,errors2
        merged=p.evaluate("""([m,t])=>{
             const l={onboarded:true,normDays:{[m]:{at:80,k:1780}}};
             const r={onboarded:true,normDays:{[m]:{at:70,k:2310},[t]:{at:90,k:2250}},days:{[t]:[{id:"food"}]}};
             const o=auditMergeDiary(l,r);
             return [o.normDays[m].k,o.normDays[t].k];
        }""",[MON,TUE])
        assert merged==[1780,2250]
        assert not errs,errs
        c.close();b.close()
    print("Past calories and macros survive a goal change and reload; legacy data not fabricated; dates merge: ISSUES none")

if __name__=='__main__': main()
