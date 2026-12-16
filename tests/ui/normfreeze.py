"""2.1.562: нормы прошлых дней не меняются, если потом сменить темп цели."""
import os
from playwright.sync_api import sync_playwright
from meal_rhythm import fixture, page_for, NOW

data = fixture([(500, 800, 700, 300)] * 9)
data['profile'].update(goal='gain', weight=73.4, manual={'on': False, 'k': 0, 'p': 0, 'f': 0, 'c': 0})
data['settings']['carry'] = True
data['plan'] = dict(type='gain', start=72, startDate='2026-11-24', target=80, pace=1, pref=1, kadj=0)
data['weights'] = {'2026-11-24': 72, '2026-12-10': 73.4}

def main():
    exe = os.environ.get('NOMI_TEST_CHROMIUM')
    opts = dict(executable_path=exe, args=['--no-sandbox', '--no-zygote', '--disable-gpu']) if exe else {}
    bad = []
    with sync_playwright() as w:
        b = w.chromium.launch(**opts)
        c, p, errs = page_for(b, 'ru', data)
        p.locator('#sh-close').click()
        p.wait_for_timeout(300)
        keys = sorted(k for k in data['days'])
        nd = p.evaluate("()=>__porsiya.S().normDays")
        for k in keys:
            if k not in nd: bad.append('не заморожен ' + k)
            elif nd[k]['at'] != 1: bad.append('at ' + k)
        before = p.evaluate("ks=>ks.map(k=>__porsiya.dayNorm(k))", keys)
        tk = p.evaluate("()=>__porsiya.dayNorm(new Date().toISOString().slice(0,10))")
        p.evaluate("()=>{const a=__porsiya;a.S().plan.pace=0;a.S().plan.pref=0;a.save();a.toToday();a.show('today',{force:true});}")
        after = p.evaluate("ks=>ks.map(k=>__porsiya.dayNorm(k))", keys)
        if before != after: bad.append('прошлые нормы сменились %s -> %s' % (before, after))
        persisted = p.evaluate("JSON.parse(localStorage.getItem('porsiya.v1'))")
        c.close()
        c, p, errs2 = page_for(b, 'ru', persisted)
        p.locator('#sh-close').click()
        again = p.evaluate("ks=>ks.map(k=>__porsiya.dayNorm(k))", keys)
        if again != before: bad.append('после перезапуска %s' % again)
        bad += errs + errs2
        c.close(); b.close()
    print('ISSUES', bad or 'none')

if __name__ == '__main__': main()
