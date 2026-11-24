# объединение двух дневников: цель по весу и профиль не теряются
import asyncio, json
from playwright.async_api import async_playwright
TG=open("/home/claude/ptest/t5.py").read().split('TG_STUB="""')[1].split('"""')[0]
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(); pg=await (await b.new_context()).new_page()
        async def h(r):
            if "telegram.org" in r.request.url: await r.fulfill(status=200,content_type="application/javascript",body=TG); return
            await r.continue_()
        await pg.route("**/*",h); await pg.goto("http://localhost:8765/?demo=1&lang=ru"); await pg.wait_for_timeout(1500)
        r=await pg.evaluate("""(()=>{
          const E=(id)=>({id,n:'x',k:100,p:1,f:1,c:1,t:1});
          const ip={onboarded:true,profile:{age:26,goal:'gain'},plan:{type:'gain',start:72,target:80},days:{'2026-11-24':[E('a'),E('b')]},weights:{'2026-11-01':72},my:[],combos:[]};
          const an={onboarded:true,profile:{age:27,goal:'keep'},plan:null,days:{'2026-11-24':[E('c'),E('d'),E('e')]},weights:{'2026-11-24':72},my:[],combos:[]};
          const M=__porsiya.svMerge;
          const o1=M(ip,an), o2=M(an,ip), o3=M({onboarded:false,profile:{},days:{},weights:{}},ip);
          const ids=o=>Object.values(o.days).flat().map(e=>e.id).sort().join('');
          return {o1:[!!o1.plan,o1.profile.goal,o1.profile.age,ids(o1)],o2:[!!o2.plan,o2.profile.goal,o2.profile.age,ids(o2)],o3:[!!o3.plan,o3.profile.age]};
        })()""")
        print(r)
        ok = r["o1"][:2]==[True,"gain"] and r["o2"][:2]==[True,"gain"] and r["o1"][3]=="abcde" and r["o2"][3]=="abcde" and r["o3"]==[True,26]
        print("FAILS", [] if ok else ["merge"])
        await b.close()
asyncio.run(main())
