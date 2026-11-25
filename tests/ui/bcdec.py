# Чтение штрихкода из кадра (наш разбор, без BarcodeDetector): набор картинок с поворотом, размытием, темнотой, перспективой, вверх ногами
import asyncio, json, time
from playwright.async_api import async_playwright
TG=open("/home/claude/ptest/t5.py").read().split('TG_STUB="""')[1].split('"""')[0]
async def main():
  cases=json.load(open("/home/claude/nomi/_bct/cases.json"))
  async with async_playwright() as p:
    b=await p.chromium.launch(); pg=await b.new_page()
    async def h(r):
      u=r.request.url
      if "telegram.org" in u: await r.fulfill(status=200,content_type="application/javascript",body=TG); return
      if "googleapis" in u or "gstatic" in u: await r.abort(); return
      await r.continue_()
    await pg.route("**/*",h)
    await pg.goto("http://localhost:8765/?demo=1"); await pg.wait_for_timeout(1500)
    res=await pg.evaluate("""async (cases)=>{const out=[];for(const c of cases){const im=new Image(); im.src='_bct/'+c.f; await im.decode(); const cv=document.createElement('canvas'); cv.width=im.width; cv.height=im.height; const x=cv.getContext('2d'); x.drawImage(im,0,0); const t=performance.now(); const r=__porsiya.bcScan(x.getImageData(0,0,cv.width,cv.height)); out.push([c.f,c.code,r,Math.round(performance.now()-t)]);} return out;}""",cases)
    ok=sum(1 for f,c,r,t in res if r==c); wrong=[x for x in res if x[2] and x[2]!=x[1]]; miss=[x[0] for x in res if not x[2] and x[1]]
    print("верно",ok,"из",len(res),"| ошибочных прочтений:",wrong,"| не прочитано:",miss)
    print("время на кадр, мс: макс",max(t for *_,t in res),"сред",sum(t for *_,t in res)//len(res))
    await b.close()
asyncio.run(main())
