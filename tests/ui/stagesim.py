# 2.1.470: этапы цели в разных жизненных ситуациях: плато, откат, похудение и обратный набор, шум воды
import random, sys, json
from playwright.sync_api import sync_playwright
from datetime import datetime, timedelta
seed=int(sys.argv[1]) if len(sys.argv)>1 else 1; V='v' in sys.argv
iss=[]
def traj(kind, days, typ):
    s=1 if typ=='gain' else -1; w=70.0 if typ=='gain' else 84.0; out=[]; r=random.Random(seed*100+sum(map(ord,kind))+(7 if typ=="lose" else 0))
    rate=0.25*0.7/7 if typ=='gain' else 0.5*0.84/7  # близко к плану
    for d in range(days):
        if kind=='steady': w+=s*rate
        elif kind=='plateau': w+= 0 if 50<=d<80 else s*rate
        elif kind=='regress': w+= s*rate*2 if d<90 else (-s*0.05 if d<120 else s*rate*2)
        elif kind=='rebound': w+= s*rate*1.5 if d<100 else -s*0.04
        elif kind=='fast': w+=s*rate*3
        elif kind=='wrong': w-=s*0.02
        out.append(round(w+r.uniform(-0.5,0.5) if kind!='steady' else w,1))
    return out
start=datetime(2026,6,1,9,0)
with sync_playwright() as p:
    b=p.chromium.launch(); pg=b.new_page(viewport={'width':390,'height':844})
    for typ in ['gain','lose']:
      for kind in ['steady','plateau','regress','rebound','fast','wrong']:
        pg.clock.set_fixed_time(start); pg.goto('http://localhost:8765/?demo=gain'); pg.wait_for_timeout(1200)
        T=traj(kind,200,typ); w0=T[0]
        tgt=round(w0+6,1) if typ=='gain' else round(w0-10,1)
        pg.evaluate("""([w0,tgt,typ,sd])=>{const S=__porsiya.S(); S.weights={[sd]:w0}; S.plan={type:typ,start:w0,startDate:sd,target:tgt,pace:1}; S.profile.goal=typ; S.profile.manual.on=false; S.plan.ms=null;}""",[w0,tgt,typ,start.strftime('%Y-%m-%d')])
        cel=[]; prev=None; reached=set(); hist=[]
        for d in range(0,200):
            now=start+timedelta(days=d); pg.clock.set_fixed_time(now)
            k=now.strftime('%Y-%m-%d')
            if d%3==0: pg.evaluate("([k,w])=>{__porsiya.S().weights[k]=w}",[k,T[d]])
            r=pg.evaluate("""()=>{const S=__porsiya.S(), n0=S.plan.ms?S.plan.ms.n:null; __porsiya.checkStage(); document.querySelectorAll('.celeb').forEach(e=>e.remove()); const pi=__porsiya.pinfo(); return {n0, n1:S.plan.ms?S.plan.ms.n:null, st:pi.stage?{n:pi.stage.n,to:pi.stage.to,f:pi.stage.frac,from:pi.stage.from}:null, hid:pi.hid, tw:pi.tw, reached:pi.reached, ok:pi.ms.filter(m=>m.ok).length, len:pi.ms.length, cur:pi.ms.findIndex(m=>m.cur)}}""")
            st=r['st']
            if r['n0'] is not None and r['n1']>r['n0']: cel.append((d,r['n1']))
            if r['hid']: iss.append(f'{typ} {kind} d{d}: скрыты этапы у обычного плана')
            if st:
                if not (0<=st['f']<=1) or st['f']!=st['f']: iss.append(f'{typ} {kind} d{d}: процент {st["f"]}')
                if st['n']<1 or st['n']>r['len']: iss.append(f'{typ} {kind} d{d}: номер этапа {st["n"]}')
                if r['cur']+1!=st['n']: iss.append(f'{typ} {kind} d{d}: в списке текущий {r["cur"]+1}, на карточке {st["n"]}')
            hist.append((d,st['n'] if st else 'done',round(st['f'],2) if st else 1,round(r['tw'],2)))
        # поздравление с одним этапом не больше раза
        ns=[n for _,n in cel]
        if len(ns)!=len(set(ns)): iss.append(f'{typ} {kind}: повторное поздравление {ns}')
        if ns!=sorted(ns): iss.append(f'{typ} {kind}: поздравления не по порядку {ns}')
        back=[ (x[0],x[1]) for x,y in zip(hist,hist[1:]) if isinstance(x[1],int) and isinstance(y[1],int) and y[1]<x[1]]
        ns2=[h[1] if isinstance(h[1],int) else 99 for h in hist]
        flip=sum(1 for i in range(1,len(ns2)) if ns2[i]<ns2[i-1] and any(ns2[j]>=ns2[i-1] for j in range(i,min(len(ns2),i+5))))
        if flip and V:
            for i in range(1,len(ns2)):
                if ns2[i]<ns2[i-1] and any(ns2[j]>=ns2[i-1] for j in range(i,min(len(ns2),i+5))): print('   FLIP',hist[max(0,i-4):i+6])
        if flip: iss.append(f'{typ} {kind}: этап дёргается туда-обратно {flip} раз')
        print(typ,kind,'дёрг',flip,'поздравления',ns,'шаги назад',len(back),'конец',hist[-1])
        if V: print('  ',[h for h in hist if h[0]%10==0])
    b.close()
print('ISSUES', iss[:15] or 'none', len(iss))
