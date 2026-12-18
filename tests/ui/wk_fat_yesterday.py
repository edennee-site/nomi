"""Yesterday's weekly-task hints on the actual sheet; no external requests."""
import json
import os
import re
from pathlib import Path
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from functools import partial
from threading import Thread
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[2]


class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *a):
        pass

    def do_GET(self):
        if self.path.split("?", 1)[0] != "/app.js":
            return super().do_GET()
        self.send_response(200)
        self.send_header("Content-Type", "text/javascript; charset=utf-8")
        self.send_header("Content-Length", str(len(app_script)))
        self.end_headers()
        self.wfile.write(app_script)


data = dict(v=1, onboarded=True, days={}, weights={}, diaryStart="2026-11-01",
            profile=dict(name="Demo", sex="m", age=30, height=175, weight=80, goal="keep", steps=0,
                         train=dict(n=2, min=40, type="strength"), manual=dict(on=True, k=2000, p=120, f=68, c=230)),
            settings=dict(theme="light"))
anchor = '  window.__porsiya = {'
source = (ROOT/'app.js').read_text()
assert source.count(anchor) == 1
source = source.replace(anchor, '''  window.configureYesterdayTest = (cfg) => {
    if (sheetOpen) closeSheet();
    const t=todayKey(), y=dkey(addDays(fromKey(t),-1)), w=dkey(monday(fromKey(t)));
    const pw=dkey(addDays(fromKey(w),-7)), prev=dkey(addDays(fromKey(t),-2));
    const entries=rows=>rows.map(([k,f=60,p=96,c=88,meal="lunch",sr=0],i)=>({id:"record"+i,n:"Demo dish",k,f,p,c,g:420,meal,sr,t:Date.now()}));
    S.profile.manual={on:true,k:2000,p:120,f:68,c:230};
    S.normDays[y]={k:2000,p:120,f:cfg.fatTarget??68,c:230,effective:cfg.kcalTarget??2000,at:Date.now()};
    S.days={[y]:entries(cfg.rows)};
    if (cfg.done || cfg.bonus) S.days[prev]=entries([[2000,60,120,88,"lunch"],[150,10,5,15,"dinner"]]);
    selDay=cfg.past ? y : t;
    const item={m:cfg.m,n:4,from:cfg.assignedNow ? t : w,fr:cfg.rule ?? (cfg.legacy ? 1:2)};
    const main={m:"log",n:1,from:w};
    const h=[{w:pw,from:pw,it:[main]}];
    if (cfg.bonus) item.from = cfg.assignedNow ? t : y;
    if (cfg.done) item.n=1;
    S.wk={w,from:w,it:cfg.bonus ? [main] : cfg.done ? [item,{m:"kcal",n:4,from:w}] : [item],
      h,bx:cfg.bonus ? {...item,nt:1} : null,fx:"x"};
    const box = document.querySelector("#t-wk"); box._h="";
    renderWeekTask();
    if (cfg.bonus && !wkBxOn()) throw new Error("fixture: bonus inactive");
  };
'''+anchor)

cases = [
    ("log", [[1800]], "только один приём пищи", {}),
    ("log", [[900], [900]], "только один приём пищи", {}),
    ("log", [[900], [900,40,60,88,"dinner"]], None, {}),
    ("kcal", [[1650]], "1800–2200 ккал", {}),
    ("kcal", [[2350]], "не больше 2200 ккал", {}),
    ("kcal", [[1800]], None, {}),
    ("kcal", [[2200]], None, {}),
    ("kcal", [[1800]], "1801–2201 ккал", dict(kcalTarget=2001)),
    ("enough", [[1799]], "хотя бы 1800 ккал", {}),
    ("enough", [[1800]], None, {}),
    ("enough", [[2350]], None, {}),
    ("pro", [[1800,60,96]], "96 г белка. Для зачёта не хватило 12 г.", {}),
    ("pro", [[1800,60,107.9]], "не хватило меньше 1 г.", {}),
    ("pro", [[1800,60,108]], None, {}),
    ("pro", [[1800,60,128]], None, {}),
    ("fat", [[1100,60]], "Жиры в норме. Записано 55% цели по ккал, для зачёта нужно хотя бы 70%.", {}),
    ("fat", [[1800,33]], "33 г жиров. Для зачёта нужно хотя бы 44.2 г.", {}),
    ("fat", [[1800,83]], "83 г жиров. Для зачёта нужно не больше 74.8 г.", {}),
    ("fat", [[1400,60], [400,0,0,0]], "В части блюд записаны только ккал", {}),
    ("fat", [[1800,60]], None, {}),
    ("fat", [[1400,44.2]], None, {}),
    ("fat", [[1400,74.8]], None, {}),
    ("fat", [[1800,33]], None, dict(legacy=True)),
    ("fat", [[1100,33]], "Записано 55% цели по ккал", dict(legacy=True)),
    ("fat", [[1800,0]], "цель по жирам", dict(fatTarget=0)),
    ("sweet", [[1800,60,96,88,"lunch",.14]], "примерно 252 ккал. Для зачёта нужно не больше 200 ккал.", {}),
    ("sweet", [[1100]], "55% цели по ккал, для зачёта нужно хотя бы 60%.", {}),
    ("sweet", [[1200,60,96,88,"lunch",.16]], None, {}),
    ("sweet", [[1100,60,96,88,"lunch",.25]], "примерно 275 ккал. Для зачёта нужно не больше 200 ккал.", {}),
    ("sweet", [[2002,60,96,88,"lunch",.1]], "чуть выше лимита", dict(kcalTarget=2001)),
    *[(m, [], "не было записей о еде", {}) for m in ("log","kcal","enough","pro","fat","sweet")],
    ("pro", [[1800]], None, dict(past=True)),
    ("kcal", [[1100]], None, dict(assignedNow=True)),
    ("pro", [[1800]], None, dict(done=True)),
    ("sweet", [[1100]], "хотя бы 60%", dict(bonus=True)),
    ("sweet", [[1100]], None, dict(bonus=True,assignedNow=True)),
    ("fat", [[1400,43]], None, dict(rule=3)),
    ("fat", [[1400,43]], "Для зачёта нужно хотя бы 44.2 г.", {}),
    ("fat", [[1400,40.7]], "Для зачёта нужно хотя бы 40.8 г.", dict(rule=3)),
    ("fat", [[1400,40.8]], None, dict(rule=3)),
    ("fat", [[1399,43]], "для зачёта нужно хотя бы 70%", dict(rule=3)),
    ("pro", [[1500,60,100], [450,0,0,0,"dinner"]], "Не хватает данных по белку", {}),
    ("pro", [[1500,60,125], [450,0,0,0,"dinner"]], None, {}),
    ("pro", [[1500,60,100], [32,0,0,0,"dinner"]], "Не хватает данных по белку", {}),
    ("pro", [[1500,60,100], [29,0,0,0,"dinner"]], "не хватило 8 г.", {}),
    ("pro", [[1500,60,100], [450,0,0,112,"dinner"]], "не хватило 8 г.", {}),

    ("kcal", [[1100]], None, dict(monday=True)),
]
headings = {
    'ru': 'Вчерашний день не засчитан', 'en': 'Yesterday didn’t count',
    'uz': 'Kechagi kun hisobga olinmadi', 'kk': 'Кешегі күн есептелмеді',
}
# Distinct anchors for every non-Russian added failure reason.
words = {
    "en": ("Only one meal", "The day counts", "The limit", "At least", "g of protein", "Added sugar contributed", "Added sugar was within"),
    "kk": ("Бір ғана", "есептелу аралығы", "аспау", "кемінде", "ақуыз", "қанттан шамамен", "қант шектен аспаған"),
    "uz": ("Faqat bir", "oraliq", "oshmasligi", "kamida", "oqsil", "shakardan taxminan", "shakar me’yorda"),
}
branches = dict(zip((0,3,4,8,11,25,26),range(7)))


def normalized(s):
    return re.sub(r'(?<=\d) (?=\d{3}\b)', '', s.replace('\u2060','').replace('\u2009',' ').replace('\xa0',' '))


app_script = source.encode()
s = ThreadingHTTPServer(('127.0.0.1',0), partial(Quiet,directory=ROOT))
Thread(target=s.serve_forever,daemon=True).start()
url = f'http://127.0.0.1:{s.server_port}/'
with sync_playwright() as p:
    b = p.chromium.launch(executable_path=os.getenv('CHROMIUM_EXECUTABLE'), args=['--no-sandbox','--disable-dev-shm-usage','--disable-gpu','--no-zygote'])
    for lang,heading in headings.items():
        c = b.new_context(viewport={'width':390,'height':844},is_mobile=True,has_touch=True,locale=lang,timezone_id='Asia/Tashkent',reduced_motion='reduce')

        c.route('**/*',lambda r:r.continue_() if r.request.url.startswith(url) else r.abort())
        page = c.new_page()
        page.set_default_timeout(25000)
        errors = []
        page.on('pageerror',lambda e:errors.append(str(e)))
        page.add_init_script('localStorage.setItem("porsiya.v1",'+json.dumps(json.dumps(data))+');')
        page.clock.set_fixed_time('2026-12-18T11:00:00+05:00')
        page.goto(url+'?lang='+lang,wait_until='domcontentloaded')
        page.wait_for_function('!!window.configureYesterdayTest')
        for i,(kind,rows,expected,opts) in enumerate(cases):
            if opts.get('monday'):
                page.clock.set_fixed_time('2026-12-21T11:00:00+05:00')
            cfg = dict(m=kind,rows=rows,**opts)
            selector = '#t-wk .wk-ln[data-i="0"]' if opts.get('done') else '#wk-open'
            if i==0:
                page.evaluate('cfg=>configureYesterdayTest(cfg)',cfg)
                page.locator(selector).click()
            rendered = page.evaluate("""([cfg,selector,click])=>{
              if (click) {configureYesterdayTest(cfg); document.querySelector(selector).click();}
              const row=document.querySelector('#sh-body .wk-yesterday');
              if (!row) return null;
              const title=row.querySelector('b');
              return [title.textContent, getComputedStyle(title).fontWeight, row.querySelector('.wk-rt > span').textContent];
            }""",[cfg,selector,i!=0])
            assert bool(rendered)==bool(expected),(lang,i,rendered)
            if expected:
                title, weight, body = rendered
                assert normalized(title)==heading,(lang,i,title)
                assert weight=='500'
                body = normalized(body)
                assert not re.search(r'undefined|NaN|Infinity',body),(lang,i,body)
                if lang=='ru':
                    assert expected in body,(lang,i,body)
                    if opts.get('legacy'):
                        assert 'в норме' not in body,(lang,i,body)
                elif i in branches:
                    assert words[lang][branches[i]] in body,(lang,i,body)
        assert not errors,errors
        print(lang,len(cases),'cases OK',flush=True)
        c.close()
    b.close()
s.shutdown()
