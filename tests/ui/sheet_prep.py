"""Regressions for preparing an off-screen sheet before its slide. Serve the app locally first."""
import os, re
from pathlib import Path
from playwright.sync_api import sync_playwright
URL=os.getenv('NOMI_TEST_URL','http://localhost:8765')
root=Path(__file__).resolve().parents[2]
owner=re.search(r'const prepTrial = .*?meUid\(\) === "(\d+)"', (root/'app.js').read_text())[1]
stub=Path(__file__).with_name('t5.py').read_text().split('TG_STUB="""')[1].split('"""')[0]
def telegram(uid):
    return stub.replace("initData:''", "initData:'local-sheet-test'").replace("user:{first_name:", f"user:{{id:{uid},first_name:")

with sync_playwright() as p:
    kind=os.getenv('BROWSER','chromium')
    browser=p.webkit.launch(executable_path=os.getenv('WEBKIT_BIN')) if kind=='webkit' else p.chromium.launch(executable_path=os.getenv('CHROME_BIN'),args=['--no-sandbox','--no-zygote'])
    for theme in ['light','dark']:
        pg=browser.new_page(viewport={'width':390,'height':844}, is_mobile=True, has_touch=True, color_scheme=theme)
        pg.route('**/*',lambda r:r.continue_() if r.request.url.startswith(URL+'/') else r.abort())
        pg.route('https://telegram.org/**', lambda r:r.fulfill(body=telegram(owner),content_type='application/javascript'))
        errors=[];pg.on('pageerror',lambda e:errors.append(str(e)))
        pg.goto(URL+'/?demo=1&lang=ru',wait_until='domcontentloaded')
        pg.wait_for_selector('#c-p')
        pg.wait_for_timeout(700)
        prep=pg.evaluate("""()=>{document.querySelector('#c-p').click();const s=document.querySelector('#sheet');const b=document.querySelector('#sh-body');return [s.classList.contains('preopen'),s.classList.contains('open'),s.getBoundingClientRect().top>=innerHeight,getComputedStyle(b).overflowY]}""")
        assert prep==[True,False,True,'auto'],prep
        pg.wait_for_function("document.querySelector('#sheet').classList.contains('open')")
        pg.wait_for_timeout(620)
        assert pg.locator('#sh-title').text_content()=='Белки'
        assert pg.evaluate("getComputedStyle(document.querySelector('#sh-body')).overscrollBehaviorY")== 'contain'
        assert pg.evaluate("""()=>{const b=document.querySelector('#sh-body'); b.scrollTop=100; return b.scrollTop>0}""")
        pg.locator('#sh-close').click();pg.wait_for_timeout(570)
        assert pg.evaluate("""()=>{document.querySelector('#t-ava').click();__porsiya.closeSheet();return !document.querySelector('#sheet').classList.contains('preopen')}""")
        pg.wait_for_timeout(660)
        assert not pg.locator('#sheet').is_visible()
        pg.evaluate("""()=>{document.querySelector('#t-ava').click();__porsiya.closeSheet();document.querySelector('#c-p').click()}""")
        pg.wait_for_timeout(620)
        assert pg.locator('#sh-title').text_content()=='Белки' and pg.locator('#sheet').is_visible()
        pg.locator('#sh-close').click();pg.wait_for_timeout(570)
        assert pg.evaluate("""()=>{__porsiya.nameSheet();const s=document.querySelector('#sheet');return s.classList.contains('open')&&!s.classList.contains('preopen')&&s.classList.contains('pin')}""")
        assert not errors,errors
        print('OK',kind,theme,'prepared scroll + close-before-open + rapid reopen + pinned name form',flush=True)
        pg.close()
    pg=browser.new_page(viewport={'width':390,'height':844}, is_mobile=True, has_touch=True)
    pg.route('**/*',lambda r:r.continue_() if r.request.url.startswith(URL+'/') else r.abort())
    pg.route('https://telegram.org/**', lambda r:r.fulfill(body=telegram(12345),content_type='application/javascript'))
    pg.goto(URL+'/?demo=1&lang=ru',wait_until='domcontentloaded')
    pg.wait_for_selector('#c-p')
    assert pg.evaluate("""()=>{document.querySelector('#c-p').click();const s=document.querySelector('#sheet');return s.classList.contains('open')&&!s.classList.contains('preopen')&&!s.classList.contains('prep-a')}""")
    print('OK',kind,'ordinary Telegram account stays on the original path',flush=True)
    browser.close()
