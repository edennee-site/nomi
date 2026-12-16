# 2.1.470, вторая проверка этапов: разная частота взвешиваний (каждый день / раз в 3 дня / раз в неделю / раз в 2 недели),
# смена темпа посреди пути («Замедлить»/«Ускорить» через planSlip), «Пересчитать от текущего веса», редкие пропуски взвешиваний.
import random, sys
from playwright.sync_api import sync_playwright
from datetime import datetime, timedelta
seed=int(sys.argv[1]) if len(sys.argv)>1 else 1; V='v' in sys.argv
iss=[]; stat={}
def traj(kind, days, typ, rs):
    s=1 if typ=='gain' else -1; w=70.0 if typ=='gain' else 84.0; out=[]
    rate=0.25*0.7/7 if typ=='gain' else 0.5*0.84/7
    for d in range(days):
        if kind=='steady': w+=s*rate
        elif kind=='plateau': w+= 0 if 40<=d<90 else s*rate
        elif kind=='regress': w+= s*rate*2 if d<80 else (-s*0.05 if d<110 else s*rate*2)
        elif kind=='rebound': w+= s*rate*1.5 if d<90 else -s*0.04
        elif kind=='fast': w+=s*rate*3
        elif kind=='zigzag': w+= s*rate*1.2 + (0.03 if (d//20)%2 else -0.03)*s
        out.append(round(w+rs.uniform(-0.6,0.6),1))
    return out
start=datetime(2026,6,1,9,0)
with sync_playwright() as p:
    b=p.chromium.launch(); pg=b.new_page(viewport={'width':390,'height':844})
    errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
    rs0=random.Random(seed)
    cases=[]
    for typ in ['gain','lose']:
        for kind in ['steady','plateau','regress','rebound','fast','zigzag']:
            cases.append((typ,kind,rs0.choice([1,3,7,14]),rs0.choice(['none','slow','fast','recalc'])))
    for typ,kind,freq,ev in cases:
        rs=random.Random(seed*1000+len(kind)*7+(1 if typ=='lose' else 0)+freq)
        pg.clock.set_fixed_time(start); pg.goto('http://localhost:8765/?demo=gain'); pg.wait_for_timeout(1200)
        T=traj(kind,200,typ,rs); w0=T[0]; tgt=round(w0+6,1) if typ=='gain' else round(w0-10,1)
        sd=start.strftime('%Y-%m-%d')
        pg.evaluate("""([w0,tgt,typ,sd])=>{const S=__porsiya.S(); S.weights={[sd]:w0}; S.plan={type:typ,start:w0,startDate:sd,target:tgt,pace:1}; S.profile.goal=typ; S.profile.manual.on=false; S.plan.ms=null;}""",[w0,tgt,typ,sd])
        cel=[]; hist=[]; seg=0; evday=rs.randint(50,120); since0=sd
        for d in range(200):
            now=start+timedelta(days=d); pg.clock.set_fixed_time(now); k=now.strftime('%Y-%m-%d')
            if d%freq==0 and rs.random()>0.1: pg.evaluate("([k,w])=>{__porsiya.S().weights[k]=w}",[k,T[d]])
            if d==evday and ev!='none':
                r=pg.evaluate("""(ev)=>{const S=__porsiya.S(); const pi=__porsiya.pinfo(); if(!pi||pi.reached) return 'skip';
                    if(ev==='slow'){S.plan.pace=Math.max(0,S.plan.pace-1); __porsiya.planSlip();}
                    else if(ev==='fast'){S.plan.pace=Math.min(2,S.plan.pace+1); __porsiya.planSlip();}
                    else {S.plan.start=Math.round(pi.tw*10)/10; S.plan.startDate=(()=>{const t=new Date(); return t.getFullYear()+'-'+String(t.getMonth()+1).padStart(2,'0')+'-'+String(t.getDate()).padStart(2,'0')})();}
                    return S.plan.startDate+' since '+(S.plan.since||'-')}""",ev)
                seg+=1; hist.append(('EV',d,ev,r))
            r=pg.evaluate("""()=>{const S=__porsiya.S(), n0=S.plan.ms?S.plan.ms.n:null, sig0=S.plan.ms?S.plan.ms.sig:null; __porsiya.checkStage(); document.querySelectorAll('.celeb').forEach(e=>e.remove()); const pi=__porsiya.pinfo();
              const st=pi.stage; return {n0, n1:S.plan.ms?S.plan.ms.n:null, sig0, sig1:S.plan.ms?S.plan.ms.sig:null, st:st?{n:st.n,to:st.to,f:st.frac,d:+st.d}:null, hid:pi.hid, since:pi.since, tw:pi.tw, cur:pi.cur, done:pi.done, reached:pi.reached, diff:pi.diff,
                ms:pi.ms.map(m=>({d:+m.d, ok:m.ok, cur:m.cur, exp:m.exp})), sd:S.plan.startDate, now:Date.now()}}""")
            st=r['st']; tag=f'{typ} {kind} f{freq} {ev} d{d}'
            if r['n0'] is not None and r['n1']>r['n0'] and r['sig0']==r['sig1']: cel.append((seg,r['n1']))
            if st:
                if not (0<=st['f']<=1): iss.append(f'{tag}: процент {st["f"]}')
                cur=[i for i,m in enumerate(r['ms']) if m['cur']]
                if len(cur)!=1 or cur[0]+1!=st['n']: iss.append(f'{tag}: текущий в списке {cur}, на карточке {st["n"]}')
                # 2.1.543: текущим может быть этап этого месяца, пока прошлый ждёт веса; непройденным до текущего можно быть только этапу с уже прошедшей датой
                if any(not m['ok'] and m['d'] > r['now'] for m in r['ms'][:st['n']-1]): iss.append(f'{tag}: до текущего есть непройденный будущий этап')
                if any(m['ok'] for m in r['ms'][st['n']:]): iss.append(f'{tag}: после текущего есть пройденный')
            # этапы до настоящего начала не видны
            for m in r['ms']:
                if datetime.fromtimestamp(m['d']/1000).strftime('%Y-%m-%d')<=r['since'] and not m['cur'] and m['ok'] and r['ms'].index(m)==0 and r['hid']==0 and r['since']>r['sd']:
                    iss.append(f'{tag}: виден этап до начала цели')
            # в окне цели «100% всего пути», а цель не достигнута
            if not r['reached'] and r['done']>=0.995: stat['done100']=stat.get('done100',0)+1; 
            hist.append((d, st['n'] if st else 'done', round(st['f'],2) if st else 1, round(r['tw'],2), r['hid']))
        # поздравления: внутри одного плана по одному разу и по порядку
        for sgi in set(s for s,_ in cel):
            ns=[n for s,n in cel if s==sgi]
            if len(ns)!=len(set(ns)) or ns!=sorted(ns): iss.append(f'{typ} {kind} f{freq} {ev}: поздравления {ns}')
        ns2=[h[1] if isinstance(h[1],int) else 99 for h in hist if h[0]!='EV']
        H0=[h for h in hist if h[0]!='EV']; tws=[h[3] for h in H0]
        # дёрганье = этап ушёл назад и вернулся за 5 дней, хотя средний вес почти не менялся (меньше 0,3 кг): реальное движение веса не в счёт
        evd=[h[1] for h in hist if h[0]=='EV']; days=[h[0] for h in H0]
        # смена темпа или пересчёт плана перенумеровывает этапы: это новый план, а не дёрганье
        flip=sum(1 for i in range(1,len(ns2)) if not any(days[i-1]<=e<=days[i] for e in evd) and ns2[i]<ns2[i-1] and any(ns2[j]>=ns2[i-1] and abs(max(tws[i-1:j+1])-min(tws[i-1:j+1]))<0.3 for j in range(i,min(len(ns2),i+5))))
        if flip:
            H=[h for h in hist if h[0]!='EV']
            for i in range(1,len(ns2)):
                if ns2[i]<ns2[i-1]: print('   FLIP',evday,H[max(0,i-3):i+5])
            iss.append(f'{typ} {kind} f{freq} {ev}: этап дёргается {flip}')
        evs=[h for h in hist if h[0]=='EV']
        print(typ,kind,'взвеш. раз в',freq,'дн.',ev,'поздр',[n for _,n in cel],'событие',evs,'конец',[h for h in hist if h[0]!='EV'][-1])
        if V: print('   ',[h for h in hist if h[0]!='EV' and h[0]%15==0])
    print('ERRS',errs[:3]); b.close()
print('STAT',stat)
print('ISSUES', iss[:12] or 'none', len(iss))
