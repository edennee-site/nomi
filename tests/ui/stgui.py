from playwright.sync_api import sync_playwright
iss=[]
with sync_playwright() as p:
    b=p.chromium.launch()
    for lang in ['ru','en','kk','uz']:
      for w in [360,390]:
        pg=b.new_page(viewport={'width':w,'height':780},device_scale_factor=2); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
        for demo in ['behind','gain','stage']:
            pg.goto(f'http://localhost:8765/?demo={demo}&lang={lang}'); pg.wait_for_timeout(1600)
            pg.evaluate("document.querySelectorAll('.celeb').forEach(e=>e.remove())")
            c=pg.query_selector('#goal-open')
            if not c: iss.append(f'{lang} {w} {demo}: нет карточки'); continue
            r=pg.evaluate("""()=>{const c=document.querySelector('#goal-open'), cr=c.getBoundingClientRect(); const bad=[...c.querySelectorAll('*')].filter(e=>{const r=e.getBoundingClientRect(); return r.width&&(r.right>cr.right+1||r.left<cr.left-1)}).map(e=>e.className); const sp=c.querySelector('.gk-t span'); return {t:c.innerText.replace(/\\n/g,' | '), bad, wrap: sp.scrollWidth>sp.clientWidth+1}}""")
            if r['bad']: iss.append(f'{lang} {w} {demo}: вылезает {r["bad"][:3]}')
            if lang!='ru' and any(ch in r['t'] for ch in 'отстаёшьЭтап'[:0]): pass
            if lang in('en','uz') and any('а'<=ch<='я' for ch in r['t'].lower()): iss.append(f'{lang} {demo}: кириллица {r["t"]}')
            if w==360: print(lang,demo,r['t'][:110])
            c.click(); pg.wait_for_timeout(900)
            L=pg.evaluate("""()=>[...document.querySelectorAll('#sheet .msl > div')].map(d=>d.className+':'+d.innerText.replace(/\\n/g,' '))""")
            cur=[x for x in L if x.startswith('cur')]
            if len(cur)!=1: iss.append(f'{lang} {w} {demo}: в списке текущих {len(cur)}')
            pp=pg.evaluate("document.querySelector('#pd-p')&&document.querySelector('#pd-p').textContent")
            pg.evaluate("__porsiya.closeSheet&&__porsiya.closeSheet()"); pg.wait_for_timeout(500)
        if errs: iss.append(f'{lang} {w}: ошибки {errs[:2]}')
        pg.close()
    b.close()
print('ISSUES', iss or 'none')
