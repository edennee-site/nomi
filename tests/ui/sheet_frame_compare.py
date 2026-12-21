"""Exercise both owner-only entrance drivers and the normal-account control."""
from pathlib import Path
import os, re
from playwright.sync_api import sync_playwright
root=Path.cwd()
owner=re.search(r'const sheetProbeOwner = .*?meUid\(\) === "(\d+)"',(root/'app.js').read_text())[1]
stub=(root/'tests/ui/t5.py').read_text().split('TG_STUB="""')[1].split('"""')[0]
url=os.getenv('NOMI_TEST_URL','http://localhost:8775')
with sync_playwright() as p:
    for kind in os.getenv('BROWSERS','chromium,webkit').split(','):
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
            pg.evaluate("__porsiya.show('profile')")
            button=pg.locator('#pr-sheet-frame')
            assert button.count()==int(trial), (kind,trial)
            if trial:
                button.evaluate('(el)=>el.click()')
                pg.evaluate("__porsiya.show('today')")
                pg.evaluate("document.querySelector('#c-p').click()")
                pg.wait_for_function("document.querySelector('#sheet').classList.contains('frame-enter')")
                peek=pg.evaluate("""()=>new Promise(resolve=>{
                  const a=[];
                  const s=document.querySelector('#sheet');
                  function tick(){
                    a.push(Number.parseFloat(s.style.getPropertyValue('--sheet-frame-y'))||104);
                    if(a.length===6||!s.classList.contains('frame-enter'))resolve(a);else requestAnimationFrame(tick);
                  }
                  requestAnimationFrame(tick);
                })""")
                assert len(set(peek))>1,peek
                pg.wait_for_timeout(1250)
                pg.evaluate("__porsiya.closeSheet(); __porsiya.show('profile')")
                assert pg.get_by_text('Белки (по кадрам):',exact=False).count()==1, kind
                pg.wait_for_timeout(600)
                button.evaluate('(el)=>el.click()')
                pg.evaluate("__porsiya.show('today'); document.querySelector('#c-p').click()")
                pg.wait_for_function("document.querySelector('#sheet').classList.contains('open')")
                assert not pg.evaluate("document.querySelector('#sheet').classList.contains('frame-enter')")
                pg.wait_for_timeout(1100)
                pg.evaluate("__porsiya.closeSheet(); __porsiya.show('profile')")
                assert pg.get_by_text('Белки (обычный):',exact=False).count()==1, kind
            else:
                pg.evaluate("__porsiya.show('today'); document.querySelector('#c-p').click()")
                assert not pg.evaluate("document.querySelector('#sheet').classList.contains('frame-enter')")
            print(kind,'A' if trial else 'ordinary','toggle and opening OK',flush=True)
            pg.close()
        browser.close()
