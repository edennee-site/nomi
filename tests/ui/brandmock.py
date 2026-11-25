import asyncio, json, os, glob, subprocess
from playwright.async_api import async_playwright
TG=open("/home/claude/ptest/t5.py").read().split('TG_STUB="""')[1].split('"""')[0]
CSS=r"""
.nl{position:relative;display:block;overflow:hidden;border-radius:30%;background:url(logo.png) center/cover;flex:none;isolation:isolate}
.nl:after{content:"";position:absolute;inset:0;background:linear-gradient(115deg,transparent 30%,rgba(255,255,255,.55) 48%,rgba(255,255,255,.15) 55%,transparent 68%) 0 0/250% 100% no-repeat;animation:nlShineS 8s ease-in-out infinite;mix-blend-mode:screen}
@keyframes nlShine{0%,55%{background-position:160% 0}85%,100%{background-position:-60% 0}}
.ai-logo.nlw{background:none;width:46px;height:46px;border-radius:15px}
.ai-logo.nlw .nl{width:46px;height:46px;border-radius:15px}
.pn-ic.nlw{background:none}.pn-ic.nlw .nl{width:36px;height:36px;border-radius:12px}
.nl-hero{position:relative;width:84px;height:84px;margin:14px 0 4px;display:grid;place-items:center;margin-top:2px}
.nl-glow{position:absolute;inset:30px;border-radius:50%;background:conic-gradient(from 0deg,#6a4dff,#3d8bff,#b06bff,#ff8ad8,#6a4dff);filter:blur(16px);opacity:.22;animation:nlSpin 8s linear infinite,nlPulse 4s ease-in-out infinite}
@keyframes nlSpin{to{transform:rotate(360deg)}}
@keyframes nlPulse{0%,100%{opacity:.14;scale:.92}50%{opacity:.26;scale:1.04}}
.nl-hero .nl{width:84px;height:84px;border-radius:26px;animation:nlHue 8s ease-in-out infinite alternate}
@keyframes nlHue{from{filter:hue-rotate(-10deg) saturate(1.02)}to{filter:hue-rotate(16deg) saturate(1.1)}}
.nl-hero .nl:after{background:linear-gradient(115deg,transparent 28%,rgba(255,255,255,.12) 40%,rgba(255,255,255,.6) 50%,rgba(255,255,255,.12) 60%,transparent 72%) 0 0/300% 100% no-repeat;animation:nlShineS 7s ease-in-out infinite}
@keyframes nlShineS{0%,40%{background-position:150% 0}75%,100%{background-position:-50% 0}}
@keyframes nlFloat{0%,100%{transform:translateY(0)}50%{transform:translateY(-4px)}}
.nl-sp{position:absolute;width:14px;height:14px;color:#8b7bff;animation:nlTw 5.5s ease-in-out infinite;opacity:0}
.nl-sp svg{width:100%;height:100%;display:block}
.nl-sp.a{top:2px;right:-18px;animation-delay:.3s}.nl-sp.b{bottom:10px;left:-20px;width:10px;height:10px;animation-delay:2.2s;color:#5aa0ff}.nl-sp.c{top:18px;left:-28px;width:8px;height:8px;animation-delay:3.9s;color:#d27bff}
@keyframes nlTw{0%{opacity:0;transform:scale(.4) rotate(0)}30%{opacity:.9;transform:scale(1) rotate(30deg)}60%{opacity:0;transform:scale(.5) rotate(60deg)}100%{opacity:0;transform:scale(.4) rotate(60deg)}}
.pw-by{display:flex;align-items:center;justify-content:center;gap:6px;margin-top:26px;font-size:12.5px;line-height:16px;color:var(--g50,#9a9aa0)}
.pw-by img{width:12px;height:12px;display:block;flex:none;position:relative;top:-2px}
"""
SP='<span class="nl-sp {c}"><svg viewBox="0 0 24 24"><path fill="currentColor" d="M12 0c.6 6.6 5.4 11.4 12 12-6.6.6-11.4 5.4-12 12-.6-6.6-5.4-11.4-12-12C6.6 11.4 11.4 6.6 12 0z"/></svg></span>'
HERO='<div class="ai-hero"><div class="nl-hero"><span class="nl"></span>'+SP.format(c="a")+SP.format(c="b")+SP.format(c="c")+'</div><b>Nomi AI</b><span>Распознаёт блюда на фото и сразу записывает их в дневник</span></div>'
FIX="""(()=>{
 const sw=(root)=>{ (root||document).querySelectorAll('.ai-logo').forEach(e=>{e.classList.add('nlw');e.innerHTML='<span class="nl"></span>';});
   (root||document).querySelectorAll('.pn-ic').forEach(e=>{e.classList.add('nlw');e.innerHTML='<span class="nl"></span>';});
   (root||document).querySelectorAll('.ai-name b').forEach(b=>{if(b.textContent.trim()==='Gemini')b.textContent='Nomi AI'});
   (root||document).querySelectorAll('.ai-name span').forEach(s=>{s.textContent=s.textContent.replace('Free Plan','Free')});
   (root||document).querySelectorAll('.pn-t b').forEach(s=>{s.textContent=s.textContent.replace('Free Plan','Nomi AI Free')});
 }; sw();})()"""
PREM_FIX="""(()=>{ document.querySelector('#sh-title').textContent='Доступ к Nomi AI';
 const h=document.querySelector('.ai-hero'); h.outerHTML=%s;
 document.querySelectorAll('.tr-n').forEach(t=>{if(t.textContent.trim()==='Free Plan')t.textContent='Free'});
 const w=document.querySelector('.why'); if(w){ const tx=w.querySelector('div'); tx.innerHTML='<b>Почему есть лимит</b>Каждое распознавание стоит денег. Бесплатно Nomi AI работает в общей очереди, в часы нагрузки медленнее. С Nomi Plus фото обрабатываются без очереди.'; }
 const n=document.querySelector('#sh-body .note'); const by=document.createElement('div'); by.className='pw-by'; by.innerHTML='<img src="gemini.png?v=1" alt="">Работает на Google Gemini'; (n||document.querySelector('#sh-body')).after ? n.after(by) : 0;
})()"""%json.dumps(HERO)
async def run(name, demo, th, video=False):
  async with async_playwright() as p:
    b=await p.chromium.launch()
    kw=dict(viewport={"width":390,"height":844},device_scale_factor=2,color_scheme=th)
    ctx=await b.new_context(**kw); pg=await ctx.new_page()
    frames=[]
    if video:
      cdp=await ctx.new_cdp_session(pg)
      import base64
      async def on_frame(ev):
        frames.append((ev["metadata"]["timestamp"], base64.b64decode(ev["data"])))
        try: await cdp.send("Page.screencastFrameAck",{"sessionId":ev["sessionId"]})
        except Exception: pass
      cdp.on("Page.screencastFrame", lambda ev: asyncio.ensure_future(on_frame(ev)))
    async def h(r):
      u=r.request.url
      if "telegram.org" in u: await r.fulfill(status=200,content_type="application/javascript",body=TG.replace("colorScheme:'light'",f"colorScheme:'{th}'")); return
      if "googleapis" in u or "gstatic" in u: await r.abort(); return
      await r.continue_()
    await pg.route("**/*",h)
    await pg.goto(f"http://localhost:8765/?demo={demo}&lang=ru"); await pg.wait_for_timeout(2200)
    await pg.evaluate("document.querySelectorAll('.celeb,.coach').forEach(e=>e.remove())")
    await pg.add_style_tag(content=CSS)
    await pg.evaluate("__porsiya.openAdd();"+FIX); await pg.wait_for_timeout(1200)
    if video: await cdp.send("Page.startScreencast",{"format":"jpeg","quality":92,"maxWidth":780,"maxHeight":1688,"everyNthFrame":1})
    if video: await pg.wait_for_timeout(5200)
    await pg.screenshot(path=f"/tmp/br_{name}_add.png")
    await pg.evaluate("document.querySelector('#h-ai').click();"+PREM_FIX); await pg.wait_for_timeout(1200)
    if not video:
      await pg.screenshot(path=f"/tmp/br_{name}_plus.png")
      await pg.evaluate("document.querySelector('#sh-body').scrollTop=999"); await pg.wait_for_timeout(300)
      await pg.screenshot(path=f"/tmp/br_{name}_bottom.png")
    else:
      await pg.wait_for_timeout(11000)
      await pg.evaluate("document.querySelectorAll('.tier')[1].click()"); await pg.wait_for_timeout(2500)
    if video:
      await cdp.send("Page.stopScreencast"); await asyncio.sleep(0.3)
      os.makedirs("/tmp/vf",exist_ok=True); os.system("rm -f /tmp/vf/*")
      frames.sort(); lst=[]
      for i,(t,d) in enumerate(frames):
        fn=f"/tmp/vf/{i:05d}.jpg"; open(fn,"wb").write(d)
        dur=(frames[i+1][0]-t) if i+1<len(frames) else 0.1
        lst.append(f"file '{fn}'\nduration {max(0.001,dur):.4f}")
      lst.append(f"file '/tmp/vf/{len(frames)-1:05d}.jpg'")
      open("/tmp/vf/list.txt","w").write("\n".join(lst))
      subprocess.run(["ffmpeg","-loglevel","error","-y","-f","concat","-safe","0","-i","/tmp/vf/list.txt","-vf","fps=30,scale=780:-2","-c:v","libx264","-preset","veryfast","-crf","20","-pix_fmt","yuv420p","/tmp/nomi_ai_preview.mp4"])
    await ctx.close(); await b.close()
async def main():
  await run("free","1","light"); await run("plusd","plus","dark"); await run("plus","plus","light")
  await run("vid","1","light",video=True)
asyncio.run(main())
