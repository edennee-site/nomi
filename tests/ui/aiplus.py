# Карточка Nomi AI: кнопка «Получить Plus» (без цены); окно «Доступ к Nomi AI»: новый текст «Почему есть лимит»
import re
from playwright.sync_api import sync_playwright
bad = []
with sync_playwright() as p:
    b = p.chromium.launch()
    for lang in ["ru", "en", "kk", "uz"]:
      for vw in [360, 390]:
        pg = b.new_page(viewport={"width": vw, "height": 800}, device_scale_factor=2); errs = []; pg.on("pageerror", lambda e: errs.append(str(e)))
        pg.goto(f"http://localhost:8765/?demo=1&lang={lang}"); pg.wait_for_timeout(1800)
        pg.evaluate("document.querySelectorAll('.celeb,.coach,.ach-ban').forEach(e=>e.remove())")
        pg.click("#fab"); pg.wait_for_timeout(900)
        btn = pg.inner_text(".ai-card .ai-buy"); sub = pg.inner_text(".ai-card .ai-name span")
        fit = pg.evaluate("(()=>{const c=document.querySelector('.ai-card').getBoundingClientRect(),b=document.querySelector('.ai-card .ai-buy').getBoundingClientRect(),n=document.querySelector('.ai-card .ai-name').getBoundingClientRect();return b.right<=c.right-6 && n.right<=b.left+1 && b.height<40})()")
        if vw == 390: pg.locator(".ai-card").first.screenshot(path=f"/tmp/aip_card_{lang}.png")
        pg.click(".ai-card"); pg.wait_for_timeout(1200)
        why = pg.inner_text(".why")
        if vw == 390:
            pg.locator(".why").scroll_into_view_if_needed(); pg.wait_for_timeout(300); pg.locator(".why").screenshot(path=f"/tmp/aip_why_{lang}.png")
        print(lang, vw, "|", btn, "|", sub, "| влезает", fit, "|", why.replace("\n", " / ")[:170])
        if not fit: bad.append((lang, vw, "кнопка не влезает"))
        if "$" in btn or "100" in btn: bad.append((lang, "цена на кнопке"))
        if lang in ("en", "uz") and re.search(r"[А-Яа-яЁё]", btn + why): bad.append((lang, "не переведено", btn, why))
        if "5" not in why or "50" not in why: bad.append((lang, "нет чисел", why))
        if "стоит денег" in why: bad.append("старый текст")
        if errs: bad.append(errs)
        pg.close()
    b.close()
print("ISSUES", bad or "none")

# окно открывается с выбранным Nomi Plus и кнопкой оплаты; «Лимит исчерпан» с кнопкой «Получить Plus»
bad2 = []
with sync_playwright() as p:
    b = p.chromium.launch()
    for lang in ["ru", "en", "kk", "uz"]:
        pg = b.new_page(viewport={"width": 360, "height": 740}, device_scale_factor=2); errs = []; pg.on("pageerror", lambda e: errs.append(str(e)))
        pg.goto(f"http://localhost:8765/?demo=1&lang={lang}"); pg.wait_for_timeout(1800)
        pg.evaluate("document.querySelectorAll('.celeb,.coach,.ach-ban').forEach(e=>e.remove())")
        pg.click("#fab"); pg.wait_for_timeout(900); pg.click(".ai-card .ai-buy"); pg.wait_for_timeout(1200)
        sel = pg.evaluate("(document.querySelector('#sh-body .tier.sel')||{}).dataset?.tier"); buy = pg.evaluate("(document.querySelector('#pm-buy')||{}).innerText||''")
        why = pg.inner_text(".why")
        print(lang, "выбрано:", sel, "| кнопка:", buy.replace("\n", " "), "|", why.split("\n")[-1][-90:])
        if sel != "pro" or not buy: bad2.append((lang, "не Plus", sel, buy))
        if errs: bad2.append(errs)
        pg.close()
        pg = b.new_page(viewport={"width": 360, "height": 740}, device_scale_factor=2); errs = []; pg.on("pageerror", lambda e: errs.append(str(e)))
        pg.goto(f"http://localhost:8765/?demo=limit&lang={lang}"); pg.wait_for_timeout(1800)
        pg.evaluate("document.querySelectorAll('.celeb,.coach,.ach-ban').forEach(e=>e.remove())")
        pg.click("#fab"); pg.wait_for_timeout(900)
        hp = pg.evaluate("(document.querySelector('#h-plus')||{}).innerText||''")
        fit = pg.evaluate("(()=>{const e=document.querySelector('#h-plus');if(!e)return true;const r=e.getBoundingClientRect();return r.right<=innerWidth-8 && e.scrollWidth<=e.clientWidth+1})()")
        print(lang, "лимит:", hp, fit)
        if lang == "ru": pg.locator(".hshot").first.screenshot(path="/tmp/aip_limit_ru.png")
        if not hp or "$" in hp or not fit: bad2.append((lang, "h-plus", hp, fit))
        if errs: bad2.append(errs)
        pg.close()
    b.close()
print("ISSUES2", bad2 or "none")
