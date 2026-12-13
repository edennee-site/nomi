import asyncio,math
from playwright.async_api import async_playwright
TG=open("t5.py").read().split('TG_STUB="""')[1].split('"""')[0]
async def m():
  async with async_playwright() as p:
    b=await p.chromium.launch(); pg=await (await b.new_context(viewport={"width":390,"height":844},device_scale_factor=2)).new_page()
    await pg.route("**/*", lambda r: r.fulfill(status=200,content_type="application/javascript",body=TG) if "telegram.org" in r.request.url else (r.abort() if "workers.dev" in r.request.url or "google" in r.request.url else r.continue_()))
    await pg.goto("http://localhost:8765/?demo=plusok&lang=ru")
    await pg.wait_for_selector("#sh-body .pw.go",timeout=8000)
    pts=await pg.evaluate("""async()=>{const e=document.querySelectorAll('.pw-cf i')[3];const out=[];const t0=performance.now();while(performance.now()-t0<2100){const m=new DOMMatrix(getComputedStyle(e).transform);out.push([Math.round(performance.now()-t0),m.e,m.f,+getComputedStyle(e).opacity]);await new Promise(r=>requestAnimationFrame(r));}return out}""")
    d=[math.hypot(a[1],a[2]) for a in pts]
    stalls=0
    for i in range(5,len(d)-1):
      if pts[i][0]<1500 and abs(d[i+1]-d[i])<0.01 and abs(d[i]-d[i-1])<0.01: stalls+=1
    print("frames",len(pts),"dist start/mid/end",round(d[0]),round(d[len(d)//2]),round(d[-1]),"stall frames before 1.5s:",stalls,"final op",pts[-1][3])
    await pg.wait_for_timeout(500); await pg.screenshot(path="/tmp/claude-0/pw3.png")
    await b.close()
asyncio.run(m())
