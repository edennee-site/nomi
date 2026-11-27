# Ввод вручную: все случаи через настоящий интерфейс + полгода жизни с ручными записями (без веса, дробные порции,
# только БЖУ, кривые числа). Ищет NaN/undefined/Infinity, «0 г», неверные калории, ошибки и кривые подписи.
import sys, re, json
from playwright.sync_api import sync_playwright
TG = open("/home/claude/ptest/t5.py").read().split('TG_STUB="""')[1].split('"""')[0]
N = int(sys.argv[1]) if len(sys.argv) > 1 else 60
BAD = []
def bad(*a):
    BAD.append(" ".join(str(x) for x in a)); print("BAD", *a)
BADTXT = re.compile(r"NaN|undefined|Infinity|\[object|null|-\d+ ккал|0,5 порция|1,5 порция|2,5 порция")

with sync_playwright() as p:
    b = p.chromium.launch(); ctx = b.new_context(viewport={"width": 390, "height": 844}); pg = ctx.new_page(); errs = []
    pg.on("pageerror", lambda e: errs.append(str(e)))
    def route(r):
        u = r.request.url
        if "telegram.org" in u: return r.fulfill(status=200, content_type="application/javascript", body=TG)
        if "workers.dev" in u or "gstatic" in u or "openfoodfacts" in u: return r.abort()
        return r.continue_()
    pg.route("**/*", route)
    pg.goto("http://localhost:8765/?demo=1&lang=ru"); pg.wait_for_timeout(2500)
    W = lambda ms=400: pg.wait_for_timeout(ms)
    ev = pg.evaluate
    def scan(where):
        t = ev("document.body.innerText")
        m = BADTXT.search(t)
        z = ev("[...document.querySelectorAll('.it > span, .ft > span')].map(x=>x.textContent).filter(x=>/^0 г|^ г| 0 г ·/.test(x))")
        if z: bad(where, "вес 0 г в строке:", z[:3])
        if m: bad(where, "текст:", m.group(0), "…", t[max(0, m.start()-50):m.end()+20].replace("\n", " "))
    def close():
        ev("(()=>{const x=document.querySelector('#sh-close'); if(x) x.click();})()"); W(450)
    def today_entries():
        return ev("(()=>{const S=__porsiya.state;const d=new Date();const k=d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');return S.days[k]||[]})()")
    ev("(()=>{const S=__porsiya.state;const d=new Date();const k=d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');S.days[k]=[];S.my=[];S.combos=[];__porsiya.save();__porsiya.refreshAll();})()")
    W(500)

    def manual(n, k="", g="", P="", F="", C="", save=False):
        ev("document.querySelectorAll('.celeb,.coach').forEach(e=>e.remove());__porsiya.openAdd()"); W(700)
        ev("document.querySelector('#h-man').click()"); W(500)
        for sel, v in (("#m-n", n), ("#m-k", k), ("#m-g", g), ("#m-p", P), ("#m-f", F), ("#m-c", C)):
            pg.fill(sel, v)
        if save: ev("document.querySelector('#m-save').click()")
        W(150)
        dis = ev("(()=>{const b=document.querySelector('#m-add');return !b||b.disabled||b.classList.contains('off')||b.getAttribute('aria-disabled')==='true'})()")
        lbl = ev("(()=>{const b=document.querySelector('#m-add');return b?b.textContent:''})()")
        if dis:
            close(); return None, lbl
        before = len(today_entries())
        ev("document.querySelector('#m-add').click()"); W(1300)
        L = today_entries()
        if len(L) != before + 1: bad("запись не добавилась", n); return None, lbl
        return L[-1], lbl

    # ---------- 1. все виды ручного ввода ----------
    e, l = manual("Суп домашний", k="250")
    if not e or e.get("g") or e.get("q") != 1 or e["k"] != 250: bad("без веса", e)
    e, l = manual("Протеин", P="24", F="2", C="3")
    if not e or e["k"] != 24*4+2*9+3*4: bad("калории из БЖУ", e, l)
    e, l = manual("Каша 250 г", k="300", g="250", P="8", F="5", C="50")
    if not e or e["g"] != 250 or e["k"] != 300: bad("с весом", e)
    e, l = manual("Дробные", k="123,6", g="150,5", P="12,5", F="3,25", C="0,5")
    if not e or e["k"] != 124 or e["p"] != 12.5: bad("запятая", e)
    e, l = manual("Минус", k="-50")
    if e: bad("минус принят", e)
    e, l = manual("Огромное", k="999999")
    if not e or e["k"] != 99999: bad("огромное", e)
    e, l = manual("Буквы", k="абв")
    if e: bad("буквы приняты", e)
    e, l = manual("   ", k="100")
    if e: bad("пустое название принято", e)
    e, l = manual("", k="100")
    if e: bad("без названия принято", e)
    e, l = manual("Пустые калории")
    if e: bad("0 ккал принято", e)
    e, l = manual("Почти без веса", k="80", g="0,4")
    if e and (e.get("g") == 0 and not e.get("q")): bad("вес 0,4 г: нет ни граммов, ни порции", e)
    e, l = manual('<b>Тег</b> "кавычки" & ёлка', k="100")
    if not e or e["n"] != '<b>Тег</b> "кавычки" & ёлка': bad("спецсимволы", e)
    if ev("!!document.querySelector('#today b b, .item-wrap b > b')"): bad("тег в названии сработал как HTML")
    long = "Очень длинное название блюда " * 4
    e, l = manual(long, k="100")
    if not e or len(e["n"]) > 60: bad("длинное название", e and len(e["n"]))
    e, l = manual("Только калории и вес", k="500", g="100")
    if not e or e["g"] != 100: bad("ккал+вес", e)
    e, l = manual("Калории меньше БЖУ", k="50", P="30", F="30", C="30")
    if not e or e["k"] != 50: bad("свои калории важнее БЖУ", e)
    W(300); ev("__porsiya.show('today')"); W(500); scan("главный после ручного ввода")

    # ---------- 2. «Мои блюда» из ручного ввода ----------
    e1, _ = manual("Мой салат", k="180", P="5", F="12", C="10", save=True)
    e2, _ = manual("Мой творог", k="200", g="200", P="32", F="4", C="6", save=True)
    my = ev("__porsiya.state.my")
    a = next((x for x in my if x["n"] == "Мой салат"), None); c = next((x for x in my if x["n"] == "Мой творог"), None)
    if not a or a.get("g") or round(a["k"]) != 180: bad("мои блюда без веса", a)
    if not c or c["g"] != 200 or round(c["k"]) != 100: bad("мои блюда с весом (на 100 г)", c)
    # повторное сохранение того же названия с другими цифрами
    manual("Мой салат", k="400", save=True)
    a2 = [x for x in ev("__porsiya.state.my") if x["n"] == "Мой салат"]
    if len(a2) != 1: bad("дубль в моих блюдах", len(a2))
    elif round(a2[0]["k"]) != 400: bad("повторное сохранение с тем же названием не обновило цифры (осталось", round(a2[0]["k"]), "вместо 400)")
    # добавить из Моих блюд: без веса → порции
    ev("__porsiya.openAdd()"); W(700); scan("окно добавить еду (мои блюда)")
    i = ev("__porsiya.state.my.findIndex(x=>x.n==='Мой творог')")
    ev(f"document.querySelector('[data-mi=\"{i}\"]').click()"); W(600); scan("порция с весом")
    ev("(()=>{const b=document.querySelector('#po-add');b&&b.click()})()"); W(1200)
    L = today_entries(); last = L[-1]
    if last["n"] != "Мой творог" or last["g"] != 200 or last["k"] != 200: bad("из моих блюд с весом", last)
    ev("__porsiya.openAdd()"); W(700)
    i = ev("__porsiya.state.my.findIndex(x=>x.n==='Мой салат')")
    ev(f"document.querySelector('[data-mi=\"{i}\"]').click()"); W(600); scan("порция без веса")
    # нажать ×1,5 если есть
    ev("(()=>{const b=[...document.querySelectorAll('.presets button, .pre')].find(x=>/1,5|1\\.5/.test(x.textContent)); b&&b.click()})()"); W(300)
    scan("порция ×1,5")
    ev("(()=>{const b=document.querySelector('#po-add');b&&b.click()})()"); W(1200)
    last = today_entries()[-1]
    if last["n"] != "Мой салат" or last.get("g") or last.get("q") not in (1, 1.5): bad("из моих блюд порцией", last)
    elif round(last["k"]) != round(a2[0]["k"] * last["q"]): bad("калории порции", last, a2[0]["k"])

    # ---------- 3. карточка записи: правка без веса и с весом ----------
    L = today_entries()
    q_e = next(x for x in L if x["n"] == "Суп домашний"); g_e = next(x for x in L if x["n"] == "Каша 250 г")
    ev(f"__porsiya.editEntry('{q_e['id']}')"); W(600); scan("карточка без веса")
    txt = ev("document.querySelector('#sh-body').innerText")
    if "порц" not in txt: bad("в карточке без веса нет количества порций")
    ev("(()=>{const b=document.querySelector('[data-step=\"q\"] [data-d=\"1\"], [data-step=\"q\"] .plus, [data-step=\"q\"] button:last-child');b&&b.click()})()"); W(250)
    ev("(()=>{const b=document.querySelector('[data-step=\"q\"] [data-d=\"1\"], [data-step=\"q\"] .plus, [data-step=\"q\"] button:last-child');b&&b.click()})()"); W(250)
    shown = ev("document.querySelector('#pe-k').textContent.replace(/\\s/g,'')")
    ev("document.querySelector('#pe-save').click()"); W(900)
    q2 = next(x for x in today_entries() if x["id"] == q_e["id"])
    if q2.get("g") or round(q2["k"]) != round(250 * q2["q"]) or str(round(q2["k"])) != shown: bad("правка порций", q2, shown)
    scan("главный после правки порций")
    ev(f"__porsiya.editEntry('{g_e['id']}')"); W(600)
    ev("(()=>{const r=document.querySelector('#pe-r'); r.value=500; r.dispatchEvent(new Event('input'))})()"); W(200)
    ev("document.querySelector('#pe-save').click()"); W(900)
    g2 = next(x for x in today_entries() if x["id"] == g_e["id"])
    if g2["g"] != 500 or g2["k"] != 600: bad("правка граммов", g2)
    # правка КБЖУ вручную в карточке записи без веса
    ev(f"__porsiya.editEntry('{q_e['id']}')"); W(600)
    ev("document.querySelector('#pe-mb').click()"); W(300)
    pg.fill("[data-pv='k']", "777"); W(200)
    ev("document.querySelector('#pe-save').click()"); W(900)
    q3 = next(x for x in today_entries() if x["id"] == q_e["id"])
    if q3["k"] != 777: bad("правка ккал в карточке", q3)

    # ---------- 4. звёздочка приёма пищи, набор, повторить вчерашний ----------
    ev("__porsiya.show('today')"); W(500)
    meals = ev("[...document.querySelectorAll('.meal-group')].length")
    stars = ev("[...document.querySelectorAll('.meal-group .mstar, .meal-group [data-star], .meal-group .star')].length")
    ev("(()=>{const s=document.querySelector('.meal-group .mstar, .meal-group [data-star], .meal-group .star');s&&s.click()})()"); W(800)
    scan("окно набора")
    ev("(()=>{const b=document.querySelector('#cb-save, #sh-foot .btn');b&&b.click()})()"); W(900)
    cb = ev("__porsiya.state.combos")
    if cb:
        items = cb[0]["items"]
        for it in items:
            if not it.get("g") and not it.get("q"): bad("в наборе блюдо без веса и без порции", it)
        ev(f"__porsiya.comboSheet(__porsiya.state.combos[0])") if ev("typeof __porsiya.comboSheet") == "function" else None
        W(600); scan("окно набора (открыть)"); close()
    # вчера: ручные записи, потом «Повторить вчерашний»
    ev("""(()=>{const S=__porsiya.state;const d=new Date();d.setDate(d.getDate()-1);const k=d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
      const t=+d; S.days[k]=['breakfast','lunch','dinner','snack'].flatMap((m,i)=>[{id:'y'+i,n:'Ручное '+m,q:i%2?0.5:2,g:0,k:300+i,p:10,f:5,c:30,meal:m,t:t+i,src:'manual'},{id:'yg'+i,n:'С весом '+m,g:120,k:150,p:5,f:2,c:20,meal:m,t:t+i+10,src:'manual'}]);
      const td=new Date();const tk=td.getFullYear()+'-'+String(td.getMonth()+1).padStart(2,'0')+'-'+String(td.getDate()).padStart(2,'0');S.days[tk]=S.days[tk].filter(e=>e.meal!==(__porsiya.state.days[tk][0]||{}).meal&&false);__porsiya.save();__porsiya.refreshAll();})()""")
    W(700); scan("главный перед «Повторить»")
    rep = ev("!!document.querySelector('#rep-btn')")
    if rep:
        ev("document.querySelector('#rep-btn').click()"); W(1200)
        L = today_entries()
        for x in L:
            if x["n"].startswith("Ручное") and (x.get("g") or x.get("q") not in (0.5, 2)): bad("повтор: потерялась порция", x)
        scan("главный после «Повторить»")
    else:
        bad("ИНФО: кнопки «Повторить вчерашний» нет (проверь время суток)")

    # ---------- 5. полгода жизни: много ручных записей всех видов ----------
    GEN = r"""(seed)=>{let s=seed; const R=()=>{s=(s*1103515245+12345)%2147483648;return s/2147483648}; const pick=a=>a[Math.floor(R()*a.length)];
     const key=dt=>dt.getFullYear()+'-'+String(dt.getMonth()+1).padStart(2,'0')+'-'+String(dt.getDate()).padStart(2,'0');
     const goal=pick(['gain','lose','keep']);
     const d={v:2,onboarded:true,profile:{name:'Тест',sex:pick(['m','f']),age:30,height:175,weight:75,goal,train:{n:pick([0,3]),min:60,type:'strength'},steps:0},settings:{carry:R()<.5},days:{},weights:{},my:[],combos:[]};
     if(R()<.25)d.profile.manual={on:true,k:pick([1800,2500]),p:120,f:60,c:200};
     const names=['Суп домашний','Мамины котлеты','Плов','Салат','Вкусняшка','Курица гриль','Гречка','Кофе','Бутерброд','Борщ','Перекус','Творог','Омлет','Протеин'];
     let id=0;
     for(let back=182;back>=0;back--){const dt=new Date();dt.setDate(dt.getDate()-back);const k=key(dt); if(R()<.25)continue;
      if(R()<.1)d.weights[k]=75+(R()-.5)*4;
      const n=1+Math.floor(R()*5);
      for(let i=0;i<n;i++){dt.setHours(7+i*3,5); const P=Math.round(R()*40),F=Math.round(R()*25),C=Math.round(R()*80); const kind=R();
       const e={id:'m'+(id++),n:pick(names)+(R()<.1?' '+i:''),meal:pick(['breakfast','lunch','dinner','snack']),t:+dt,src:R()<.75?'manual':pick(['photo','text','db','barcode'])};
       if(kind<.45){e.q=pick([1,1,1,.5,1.5,2,3]);e.g=0;} else if(kind<.55){e.g=0;} else if(kind<.6){e.q=undefined;} else e.g=pick([50,100,180,250,400,1000]);
       const onlyM=R()<.2; e.k=onlyM?P*4+F*9+C*4:Math.round(R()*900)+1; e.p=P;e.f=F;e.c=C; if(R()<.05){e.p=0;e.f=0;e.c=0;}
       (d.days[k]=d.days[k]||[]).push(e);}
     }
     for(let i=0;i<8;i++){const g=R()<.5?pick([100,200]):0; d.my.push(g?{n:'Моё с весом '+i,g,k:150,p:10,f:5,c:15,t:[]}:{n:'Моё порцией '+i,g:0,k:320,p:12,f:9,c:40,t:[]});}
     d.combos.push({id:'cx',n:'Обед',items:[{n:'Суп',q:1,k:200,p:8,f:6,c:20},{n:'Хлеб',g:40,k:100,p:3,f:1,c:20},{n:'Чай',k:2,p:0,f:0,c:0}]});
     return d;}"""
    CHECK = r"""async (d)=>{const P=__porsiya; const out=[]; const t=x=>new Promise(r=>setTimeout(r,x)); const RX=new RegExp(%s);
     P.simTip(d); P.save(); P.refreshAll();
     const scan=(w,el)=>{const txt=(el||document.body).innerText; const z=[...(el||document).querySelectorAll('.it > span, .ft > span')].map(x=>x.textContent).filter(x=>/^0 г|^ г| 0 г ·/.test(x)); if(z.length)out.push(w+': вес 0 г в строке '+z[0]); const m=txt.match(RX); if(m)out.push(w+': «'+m[0]+'» … '+txt.slice(Math.max(0,m.index-45),m.index+25).replace(/\n/g,' '));};
     for(const tab of ['today','history','calendar','profile']){P.show(tab); await t(70); scan(tab);}
     P.show('history'); await t(60); for(let i=0;i<6;i++){const b=document.querySelector('#h-prev, .h-prev, [data-nav="-1"]'); if(!b)break; b.click(); await t(80); scan('история назад '+i);}
     P.show('calendar'); await t(60); for(let i=0;i<6;i++){const b=document.querySelector('#cal-prev, .cal-prev, [data-m="-1"]'); if(!b)break; b.click(); await t(80); scan('календарь назад '+i);}
     P.show('today'); await t(40);
     for(const sel of ['#c-cal','#c-p','#c-c','#c-f','#t-streak']){const el=document.querySelector(sel); if(!el)continue; el.click(); await t(480); scan('окно '+sel,document.querySelector('#sh-body')); const x=document.querySelector('#sh-close'); if(x)x.click(); await t(420);}
     // карточка каждой сегодняшней записи + часть старых
     const S=P.state; const ids=[]; Object.keys(S.days).slice(-4).forEach(k=>(S.days[k]||[]).forEach(e=>e&&ids.push(e.id)));
     for(const id of ids.slice(0,10)){P.editEntry(id); await t(420); scan('карточка '+id,document.querySelector('#sh-body')); const x=document.querySelector('#sh-close'); if(x)x.click(); await t(420);}
     P.openAdd(); await t(600); scan('добавить еду',document.querySelector('#sh-body'));
     const mi=[...document.querySelectorAll('[data-mi]')]; for(const b of mi.slice(0,4)){b.click(); await t(450); scan('моё блюдо',document.querySelector('#sh-body')); const bk=document.querySelector('#sh-back, .sh-back'); if(bk){bk.click(); await t(400);} else {P.openAdd(); await t(500);} }
     const x=document.querySelector('#sh-close'); if(x)x.click(); await t(420);
     try{const w=P.wrapData&&P.wrapData(); if(w){const js=JSON.stringify(w); if(/NaN|null,"g"|Infinity/.test(js))out.push('итоги: '+js.match(/NaN|Infinity|null,"g"/)[0]);}}catch(e){out.push('итоги исключение '+e.message);}
     // подсказка: в списке продуктов не должно быть записей без веса
     const tip=P.simTip(d); (tip.rows||[]).forEach(r=>{if(!(r.g>0)||!isFinite(r.k))out.push('подсказка: продукт без веса '+r.n);});
     try{const c=P.coachList(); JSON.stringify(c).match(/NaN|undefined|Infinity/)&&out.push('советы NaN');}catch(e){out.push('советы исключение '+e.message);}
     try{const a=P.achList(); a.forEach(x=>{if(!isFinite(x.val)&&x.val!==undefined)out.push('достижение '+x.id+' '+x.val);});}catch(e){out.push('достижения исключение '+e.message);}
     return out.slice(0,5);}""" % json.dumps(BADTXT.pattern)
    for i in range(N):
        d = ev(GEN, 7000 + i)
        try: r = ev(CHECK, d)
        except Exception as e: r = ["исключение " + str(e)[:200]]
        if errs: r = r + ["ошибка " + errs[0][:200]]; errs.clear()
        for x in r: bad("человек", i, x)
    if errs: bad("ошибки страницы", errs[:3])
    b.close()
print("ISSUES", "none" if not BAD else len(BAD))
