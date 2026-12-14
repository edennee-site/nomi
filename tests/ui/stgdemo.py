from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b=p.chromium.launch(); pg=b.new_page(viewport={'width':390,'height':844},device_scale_factor=2)
    errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
    pg.goto('http://localhost:8765/?demo=stage'); pg.wait_for_timeout(3500)
    c=pg.query_selector('.celeb.stg'); print('celeb', bool(c), c.inner_text().replace('\n',' | ')[:200] if c else '')
    if c: pg.screenshot(path='/tmp/stg.png')
    for d in ['gain','behind','plateau','adapt']:
        pg.goto('http://localhost:8765/?demo='+d); pg.wait_for_timeout(1500)
        e=pg.query_selector('#goal-open'); print(d, e.inner_text().replace('\n',' | ') if e else None)
    print('errs',errs)
    b.close()
