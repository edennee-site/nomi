# трёхстороннее слияние: удаление и правка на одном телефоне не откатываются другим, новые записи с обеих сторон сохраняются
import asyncio, json
from playwright.async_api import async_playwright
TG=open("/home/claude/ptest/t5.py").read().split('TG_STUB="""')[1].split('"""')[0]
I=[]; ok=lambda n,c,i="": (print("ok",n) if c else I.append(f"{n} {i}"))
async def m():
  async with async_playwright() as p:
    b=await p.chromium.launch(); pg=await (await b.new_context()).new_page()
    async def h(r):
      if "telegram.org" in r.request.url: await r.fulfill(status=200,content_type="application/javascript",body=TG); return
      if "workers.dev" in r.request.url: await r.abort(); return
      await r.continue_()
    await pg.route("**/*",h); await pg.goto("http://localhost:8765/?demo=1&lang=ru"); await pg.wait_for_timeout(2000)
    r=await pg.evaluate("""(()=>{
      const P=__porsiya, M=P.svMerge, E=(id,n,g)=>({id,n,g:g||100,k:100,p:1,f:1,c:1,t:id.charCodeAt(0)});
      const base={onboarded:true,days:{'2026-11-25':[E('a','A'),E('b','B'),E('c','C'),E('d','D')]},my:[{n:'Суп',g:300,k:50},{n:'Каша',g:200,k:90}],combos:[],weights:{'2026-11-20':80,'2026-11-21':79}};
      const cp=x=>JSON.parse(JSON.stringify(x));
      const loc=cp(base), srv=cp(base);
      loc.days['2026-11-25']=loc.days['2026-11-25'].filter(e=>e.id!=='a');           // тут удалили a
      srv.days['2026-11-25']=srv.days['2026-11-25'].filter(e=>e.id!=='b');           // там удалили b
      loc.days['2026-11-25'].find(e=>e.id==='c').n='C-тут';                           // тут переименовали c
      srv.days['2026-11-25'].find(e=>e.id==='d').g=250;                                // там изменили вес d
      loc.days['2026-11-25'].push(E('x','новое тут')); srv.days['2026-11-25'].push(E('y','новое там'));
      loc.my[0].n='Суп мамы';                                                          // переименовали своё блюдо
      srv.my=srv.my.filter(x=>x.n!=='Каша');                                          // там удалили своё блюдо
      delete loc.weights['2026-11-20']; srv.weights['2026-11-22']=78;
      const sm=P.sm; sm.b=P.svFp(base);
      const o=M(loc,srv), o2=M(srv,loc);
      const ids=x=>x.days['2026-11-25'].map(e=>e.id+':'+e.n+':'+e.g).sort().join(',');
      sm.b=null; const legacy=M(loc,srv);
      return {o:ids(o), o2:ids(o2), my:o.my.map(x=>x.n).join(','), w:Object.keys(o.weights).sort().join(','), legacy:ids(legacy)};
    })()""")
    print(r)
    ok("удалённое тут и там не вернулось, правки обеих сторон, новые с обеих сторон", r["o"]=="c:C-тут:100,d:D:250,x:новое тут:100,y:новое там:100", r["o"])
    ok("симметрично", r["o"]==r["o2"], r["o2"])
    ok("свои блюда: переименование и удаление", r["my"]=="Суп мамы", r["my"])
    ok("вес: удаление тут и новый там", r["w"]=="2026-11-21,2026-11-22", r["w"])
    ok("без общей версии (старые телефоны): ничего не теряется", all(x in r["legacy"] for x in ["a:","b:","x:","y:"]), r["legacy"])
    await b.close()
  print("ISSUES", I or "none")
asyncio.run(m())
