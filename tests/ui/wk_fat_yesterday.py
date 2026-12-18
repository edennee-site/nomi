"""Weekly fat-task reasons on the actual sheet, with a synthetic diary and blocked external traffic."""
import json
import os
from pathlib import Path
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from functools import partial
from threading import Thread
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parents[2]
class Quiet(SimpleHTTPRequestHandler):
 def log_message(self,*a):pass
s=ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=ROOT));Thread(target=s.serve_forever,daemon=True).start()
u=f'http://127.0.0.1:{s.server_port}/'
source=(ROOT/'app.js').read_text()
anchor='  window.__porsiya = {'
source=source.replace(anchor,'''  window.checkFatUi = (cfg) => {
    if (sheetOpen) closeSheet();
    const t=todayKey(), y=dkey(addDays(fromKey(t),-1)), w=dkey(monday(fromKey(t)));
    const meal=(k,f,p=60,c=88)=>({id:"test",n:"Demo dish",k,f,p,c,g:420,meal:"lunch",t:Date.now()});
    S.profile.manual={on:true,k:2000,p:120,f:68,c:230};
    S.normDays[y]={k:2000,p:120,f:68,c:230,effective:2000,at:Date.now()};
    S.days[y]=cfg.rows.map(x=>meal(...x)); selDay=cfg.past ? y : t;
    const item={m:cfg.m||"fat",n:5,from:cfg.assignedNow ? t : w,fr:cfg.legacy ? 1:2};
    S.wk={w,from:w,it:[item],h:[],bx:null,fx:"x"};
    wkSheet(item);
  };
'''+anchor)
data=dict(v=1,onboarded=True,days={},weights={},diaryStart="2026-11-01",profile=dict(name="Demo",sex="m",age=30,height=175,weight=80,goal="keep",steps=0,train=dict(n=2,min=40,type="strength"),manual=dict(on=True,k=2000,p=120,f=68,c=230)),settings=dict(theme="light"))
cases=[
 (dict(rows=[]),True),(dict(rows=[[1100,60]]),True),(dict(rows=[[1800,33]]),True),
 (dict(rows=[[1800,83]]),True),(dict(rows=[[1400,60],[400,0,0,0]]),True),
 (dict(rows=[[1800,60]]),False),(dict(rows=[[1100,60]],past=True),False),
 (dict(rows=[[1100,60]],assignedNow=True),False),(dict(rows=[[1100,60]],m="kcal"),False),
 (dict(rows=[[1800,33]],legacy=True),False),(dict(rows=[[1100,33]],legacy=True),True)
]
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.getenv('CHROMIUM_EXECUTABLE'),args=['--no-sandbox','--disable-dev-shm-usage','--disable-gpu','--no-zygote'])
 for lang,heading in [('ru','Вчерашний день не засчитан'),('en',None),('uz',None),('kk',None)]:
  c=b.new_context(viewport={'width':390,'height':844},is_mobile=True,has_touch=True,locale=lang,timezone_id='Asia/Tashkent',reduced_motion='reduce')
  def route(r):
   if r.request.url.startswith(u) and '/app.js?' in r.request.url:return r.fulfill(content_type='text/javascript',body=source)
   if r.request.url.startswith(u):return r.continue_()
   return r.abort()
  c.route('**/*',route)
  pg=c.new_page(); pg.set_default_timeout(7000); errors=[]
  pg.on('pageerror',lambda e:errors.append(str(e)))
  pg.add_init_script('localStorage.setItem("porsiya.v1",'+json.dumps(json.dumps(data))+');')
  pg.clock.set_fixed_time('2026-12-18T11:00:00+05:00')
  pg.goto(u+'?lang='+lang,wait_until='domcontentloaded')
  pg.wait_for_function('!!window.checkFatUi')
  for i,(cfg,expect) in enumerate(cases if lang=='ru' else cases[:6]):
   pg.evaluate('cfg=>checkFatUi(cfg)',cfg)
   row=pg.locator('.wk-fat-yesterday')
   assert (row.count()==1)==expect,(lang,i,pg.locator('#sh-body').inner_text())
   if expect and heading:
    assert row.locator('b').text_content().replace('\xa0',' ')==heading
   if expect:
    assert row.locator('b').evaluate('(n)=>getComputedStyle(n).fontWeight')=='500'
  assert not errors,errors
  print(lang,'OK',flush=True)
  c.close()
 b.close()
