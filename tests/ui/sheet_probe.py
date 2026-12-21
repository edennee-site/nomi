"""Check the owner-only diagnostic card; serve the repository on NOMI_TEST_URL first."""
from pathlib import Path
import os, re
from playwright.sync_api import sync_playwright
root=Path.cwd()
owner=re.search(r'const prepTrial = .*?meUid\(\) === "(\d+)"',(root/'app.js').read_text())[1]
stub=(root/'tests/ui/t5.py').read_text().split('TG_STUB="""')[1].split('"""')[0]
url=os.getenv('NOMI_TEST_URL','http://localhost:8775')
with sync_playwright() as p:
    for kind in ('chromium','webkit'):
        opts={'executable_path':os.environ['CHROME_BIN' if kind=='chromium' else 'WEBKIT_BIN']}
        if kind=='chromium':opts.update(args=['--no-sandbox','--no-zygote'])
        browser=getattr(p,kind).launch(**opts)
        for trial in (True,False):
            pg=browser.new_page(viewport={'width':390,'height':844}, is_mobile=True, has_touch=True)
            pg.route('**/*', lambda r:r.continue_() if r.request.url.startswith(url+'/') else r.abort())
            uid=owner if trial else '123456'
            src=stub.replace("initData:''","initData:'local-test'").replace("user:{first_name:",f"user:{{id:{uid},first_name:")
            pg.route('https://telegram.org/**',lambda r:r.fulfill(body=src,content_type='application/javascript'))
            pg.goto(url+'/?demo=1&lang=ru',wait_until='domcontentloaded')
            pg.wait_for_selector('#c-p')
            pg.click('#c-p')
            pg.wait_for_timeout(1250)
            pg.click('#sh-close')
            pg.wait_for_timeout(600)
            pg.evaluate("__porsiya.show('profile')")
            card=pg.get_by_text('Проверка выезда',exact=True)
            if trial:
                assert card.count()==1, (kind,trial)
                note=card.locator('..').text_content()
                assert all(x in note for x in ('Белки', 'во время выезда', 'после:', 'выезд:')) and 'нет замера' not in note,note
            else:
                assert card.count()==0,kind
            print(kind,'A' if trial else 'ordinary','gate and sample OK',flush=True)
            pg.close()
        browser.close()
