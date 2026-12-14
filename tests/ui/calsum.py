from playwright.sync_api import sync_playwright
import datetime
with sync_playwright() as p:
  b=p.chromium.launch()
  for fake in [None, "2027-01-01T10:00:00"]:
    pg=b.new_page(viewport={"width":390,"height":844},locale="ru-RU"); errs=[]; pg.on("pageerror",lambda e:errs.append(str(e)))
    if fake: pg.clock.install(time=datetime.datetime.fromisoformat(fake))
    pg.goto("http://localhost:8765/?demo=1&lang=ru"); pg.wait_for_timeout(3000)
    pg.evaluate("__porsiya.show('calendar',{force:true})"); pg.wait_for_timeout(1200)
    print(fake, "|", pg.inner_text("#cal-sum").replace("\n"," "))
    exp=pg.evaluate("""()=>{const S=__porsiya.S(),now=new Date(),t=now.getFullYear()+'-'+String(now.getMonth()+1).padStart(2,'0')+'-'+String(now.getDate()).padStart(2,'0');
      const ks=Object.keys(S.days||{}).filter(k=>k.slice(0,7)===t.slice(0,7)&&k<t&&(S.days[k]||[]).length);return ks.length+' logged before today'}""")
    print("  expect:",exp,"ERR",errs)
    pg.click("#cal-p"); pg.wait_for_timeout(900); print("  prev month |", pg.inner_text("#cal-sum").replace("\n"," "))
    pg.close()
  b.close()
