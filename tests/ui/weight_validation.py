"""Exercise the actual weight sheet and the profile weight entry without external services."""
import json
import os
from pathlib import Path
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from functools import partial
from threading import Thread
from playwright.sync_api import sync_playwright, expect
root=Path(os.getenv("NOMI_ROOT",str(Path(__file__).resolve().parents[2])))
class Quiet(SimpleHTTPRequestHandler):
 def log_message(self,*a): pass
 def do_GET(self):
  if self.path.split("?",1)[0] == "/app.js":
   raw=source.encode()
   self.send_response(200);self.send_header("Content-Type","text/javascript");self.send_header("Content-Length",str(len(raw)));self.end_headers();self.wfile.write(raw);return
  super().do_GET()
srv=ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=root))
Thread(target=srv.serve_forever,daemon=True).start();url=f'http://127.0.0.1:{srv.server_port}/'
source=(root/'app.js').read_text();mark='  window.__porsiya = {'
source=source.replace(mark,'''  window.weightSmoke={
    set:(type,baseline=70)=>{
      if(sheetOpen)closeSheet();
      const tk=todayKey(), date=(n)=>dkey(addDays(fromKey(tk),n)); S.profile.weight=baseline; S.plan=null;
      S.diaryStart=date(-48);
      if(type==="question"){S.diaryStart=date(-2);S.profile.weightSeed=S.diaryStart;S.weights={[S.diaryStart]:baseline};}
      else if(type==="legacy"){S.diaryStart=date(-2);delete S.profile.weightSeed;S.weights={[S.diaryStart]:baseline};}
      else if(type==="same"){S.profile.weightSeed=null;S.weights={[date(-3)]:baseline,[tk]:baseline};}
      else{S.profile.weightSeed=null;S.weights={[date(type==="stale"?-8:type==="boundary"?-7:-1)]:baseline};}
      show("history");
    },
    prof:()=>{show("profile");editParam("pw");},
    view:()=>({weights:S.weights, today:S.weights[todayKey()]??null, profile:S.profile.weight, seed:S.profile.weightSeed, old:S.normDays[dkey(addDays(fromKey(todayKey()),-1))]??null,k:norm(todayKey()).k}),
  };
'''+mark)
fixture=dict(v=2,onboarded=True,days={},weights={'2026-12-17':70},diaryStart='2026-12-01',
 profile=dict(name='Test',sex='m',age=31,height=175,weight=70,goal='keep',steps=0,train=dict(n=0,min=0,type='strength')),settings=dict(theme='light'))
def setup(page,mode='fresh',weight=70,profile=False):
 page.evaluate('([mode,w])=>weightSmoke.set(mode,w)',[mode,weight])
 if profile:page.evaluate('weightSmoke.prof()')
 else:page.locator('#w-add').dispatch_event('click')
 expect(page.locator('#sheet')).to_have_class(__import__('re').compile(r'\bopen\b'))
 return page.evaluate('weightSmoke.view()')
def input_weight(page,value,profile=False):
 m='weight' if profile else 'w'
 page.locator(f'[data-step="{m}"] .val').dispatch_event('click')
 inp=page.locator(f'[data-step="{m}"] .val-in');inp.fill(str(value));inp.press('Enter')
def save(page,profile=False):
 page.locator('#ep-save' if profile else '#ws-save').dispatch_event('click')
def st(page):return page.evaluate('weightSmoke.view()')
REPEAT = '.weight-review-repeat [data-step=w]'
def native_field_style(page, step):
 return page.locator(step).evaluate("""e=>[...e.querySelectorAll('.val,button')].map(n=>{
  const c=getComputedStyle(n);return [Math.round(n.getBoundingClientRect().width),Math.round(n.getBoundingClientRect().height),c.fontSize,c.backgroundColor,c.borderRadius];
 })""")
def repeat(page, raw, commit=True):
 page.locator(REPEAT+' .val').tap()
 inp=page.locator(REPEAT+' .val-in');expect(inp).to_be_focused()
 assert inp.get_attribute('inputmode')=='decimal'
 inp.fill(raw)
 if commit: inp.press('Enter')

with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.getenv("CHROMIUM_EXECUTABLE"),args=['--no-sandbox','--disable-dev-shm-usage','--disable-gpu','--no-zygote'])
 for lang in ('ru','en','uz','kk'):
  c=b.new_context(viewport={'width':390,'height':844},is_mobile=True,has_touch=True,locale=lang,timezone_id='Asia/Tashkent',reduced_motion='reduce')
  def route(r):
   a=r.request.url
   if a.startswith(url):return r.continue_()
   return r.abort()
  c.route('**/*',route)
  pg=c.new_page();pg.set_default_timeout(30000);err=[];pg.on('pageerror',lambda e:err.append(str(e)))
  pg.clock.set_fixed_time('2026-12-18T16:00:00+05:00')
  pg.add_init_script('localStorage.setItem("porsiya.v1",'+json.dumps(json.dumps(fixture))+'); localStorage.setItem("nomi-lang",'+json.dumps(lang)+');')
  pg.goto(url+'?lang='+lang,wait_until='domcontentloaded');pg.wait_for_function('!!window.weightSmoke')
  before=setup(pg)
  assert not pg.locator('#wg-error').is_visible()
  input_weight(pg,7)
  expect(pg.locator('#wg-error')).to_be_visible();expect(pg.locator('#ws-save')).to_be_disabled();assert st(pg)==before
  input_weight(pg,251)
  expect(pg.locator('#wg-error')).to_be_visible();expect(pg.locator('#ws-save')).to_be_disabled();assert st(pg)==before
  input_weight(pg,'70kg');expect(pg.locator('#wg-error')).to_be_visible();expect(pg.locator('#ws-save')).to_be_disabled();assert st(pg)==before
  input_weight(pg,71.4);save(pg)
  assert st(pg)['today']==71.4 and st(pg)['old']==before['old']
  before=setup(pg)
  input_weight(pg,65);save(pg)
  expect(pg.locator('#wg-save')).to_be_visible();assert not pg.locator(REPEAT).count() and st(pg)==before
  pg.locator('#wg-save').dispatch_event('click');assert st(pg)['today']==65
  before=setup(pg)
  same_style=native_field_style(pg,'[data-step=w]')
  input_weight(pg,120);save(pg)
  expect(pg.locator(REPEAT)).to_be_visible();expect(pg.locator('#wg-save')).to_be_disabled()
  assert pg.locator('#sheet').bounding_box()['height']<420
  assert pg.locator('.weight-review-repeat p').inner_text().endswith({
   'ru':'Уточни ещё раз.','en':'Double-check it.','uz':'Yana bir bor tekshir.','kk':'Тағы бір рет тексер.'
  }[lang])
  if lang=='ru' and os.getenv('NOMI_SCREENSHOT'):
   pg.screenshot(path=os.environ['NOMI_SCREENSHOT'],animations='disabled')
  assert native_field_style(pg,REPEAT)==same_style,(lang,native_field_style(pg,REPEAT),same_style)
  assert pg.locator('#sheet input').count()==0
  assert not pg.locator('#sheet').evaluate("e=>e.classList.contains('pin')")
  repeat(pg,'70');expect(pg.locator('#wg-save')).to_be_enabled();assert st(pg)==before  # 2.1.679: поправленный вес тоже можно сохранить
  repeat(pg,'120.01');expect(pg.locator('#wg-save')).to_be_enabled()
  repeat(pg,'120,0');expect(pg.locator('#wg-save')).to_be_enabled();assert st(pg)==before
  pg.locator('#sh-back').dispatch_event('click');assert st(pg)==before
  expect(pg.locator('#ws-save')).to_be_visible()
  assert '120' in pg.locator('[data-step=w] [data-v]').inner_text()
  save(pg)
  repeat(pg,'120',False);pg.locator('#wg-save').tap();assert st(pg)['today']==120
  # 2.1.679: ошиблись (ввели 120), в окне перепроверки ввели верный вес: сохраняется он
  before=setup(pg);input_weight(pg,120);save(pg)
  repeat(pg,'71',False);pg.locator('#wg-save').tap();assert st(pg)['today']==71,st(pg)
  if lang=='ru':
   for mode in ('question','legacy'):
    before=setup(pg,mode,50);input_weight(pg,70);save(pg);expect(pg.locator('#wg-save')).to_be_visible()
    assert not pg.locator(REPEAT).count() and st(pg)==before
    pg.locator('#wg-save').dispatch_event('click');assert st(pg)['today']==70 and st(pg)['weights']['2026-12-16']==50 and st(pg)['seed'] is None
   setup(pg,'stale');input_weight(pg,120);save(pg);assert st(pg)['today']==120
   before=setup(pg,'boundary');input_weight(pg,120);save(pg);expect(pg.locator(REPEAT)).to_be_visible()
   pg.locator(REPEAT+' .val').tap()
   expect(pg.locator(REPEAT+' .val-in')).to_be_focused()
   # Telegram/WebKit can briefly shrink the layout viewport during a keyboard resize.
   # The repeat window must not independently pin itself or collapse its body.
   pg.set_viewport_size({'width':390,'height':460})
   expect(pg.locator(REPEAT+' .val-in')).to_be_visible()
   assert pg.locator('#sh-body').bounding_box()['height']>115
   assert pg.locator(REPEAT+' .val-in').bounding_box()['y'] > pg.locator('#sh-title').bounding_box()['y'] + pg.locator('#sh-title').bounding_box()['height']
   pg.set_viewport_size({'width':390,'height':844})
   pg.locator('#sh-close').dispatch_event('click');assert st(pg)==before
   setup(pg,'same');input_weight(pg,71);save(pg);assert len(st(pg)['weights'])==2 and st(pg)['today']==71
   before=setup(pg,profile=True);input_weight(pg,7,True);expect(pg.locator('#ep-save')).to_be_disabled();assert st(pg)==before
   input_weight(pg,65,True);save(pg,True);expect(pg.locator('#wg-save')).to_be_visible()
   pg.locator('#wg-save').dispatch_event('click');assert st(pg)['today']==65
  assert not err,err
  print(lang,'OK',flush=True);c.close()
 b.close()
