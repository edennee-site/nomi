# 2.1.470: этапы до настоящего начала цели не показываются; поздравление с этапом работает
from playwright.sync_api import sync_playwright
from datetime import date, timedelta
t=date.today(); k=lambda d:(t-timedelta(days=d)).isoformat()
iss=[]
def setup(pg, W, plan, since=None):
    pg.evaluate("""([W,P])=>{const S=__porsiya.S(); S.weights=W; S.plan=P; S.profile.goal=P.type; S.profile.manual.on=false; __porsiya.show('today',{force:true})}""",[W,plan])
    pg.wait_for_timeout(500)
def info(pg):
    return pg.evaluate("""()=>{const pi=__porsiya.pinfo(); return {n:pi.stage&&pi.stage.n, to:pi.stage&&pi.stage.to, hid:pi.hid, list:pi.ms.map(m=>[m.d.getMonth()+1,m.exp,m.ok]), since:pi.since, card:document.querySelector('#goal-open .gk-t span').textContent}}""")
with sync_playwright() as p:
    b=p.chromium.launch(); pg=b.new_page(viewport={'width':390,'height':844})
    pg.goto('http://localhost:8765/?demo=gain'); pg.wait_for_timeout(1500)
    # A: как у владельца: взвешивания с 21 дня назад, план сдвинут назад на 110 дней
    W={k(d):round(72.0+(21-d)*0.08,1) for d in range(21,-1,-3)}; W[k(0)]=74.3
    setup(pg,W,{'type':'gain','start':72,'startDate':k(110),'target':80,'pace':0})
    a=info(pg); print('A',a)
    if a['hid']<2: iss.append('A: не скрыты ранние этапы')
    if a['list'][0][0] not in ((t-timedelta(days=21)).month,(t-timedelta(days=21)).month%12+1): iss.append('A: список начинается не с месяца начала')
    if a['n']!=a['list'].index(next(m for m in a['list'] if not m[2]))+1 and a['n']>len(a['list']): iss.append('A: номер этапа')
    # B: обычный план без сдвига: ничего не скрыто
    W2={k(d):round(70+(60-d)*0.02,1) for d in range(60,-1,-4)}
    setup(pg,W2,{'type':'gain','start':70,'startDate':k(60),'target':76,'pace':1})
    bb=info(pg); print('B',bb)
    if bb['hid']!=0: iss.append('B: скрыто у обычного плана')
    # C: since задан явно
    setup(pg,W,{'type':'gain','start':72,'startDate':k(110),'target':80,'pace':0,'since':k(21)})
    c=info(pg); print('C',c)
    if c['hid']!=a['hid']: iss.append('C: since не совпал с взвешиванием')
    # D: planSlip ставит since
    setup(pg,W,{'type':'gain','start':72,'startDate':k(21),'target':80,'pace':1})
    r=pg.evaluate("""()=>{const S=__porsiya.S(); const before=S.plan.startDate; __porsiya.planSlip&&__porsiya.planSlip(); return [before,S.plan.startDate,S.plan.since]}""")
    print('D',r)
    # E: окно цели: номера в списке с 1, нет сентября
    setup(pg,W,{'type':'gain','start':72,'startDate':k(110),'target':80,'pace':0})
    pg.click('#goal-open'); pg.wait_for_timeout(900)
    rows=pg.evaluate("""()=>[...document.querySelectorAll('#sheet .msl > div')].map(d=>d.innerText.replace(/\\n/g,' '))""")
    print('E',rows[:4])
    pg.screenshot(path='/tmp/sh_e.png')
    b.close()
print('ISSUES', iss or 'none')
