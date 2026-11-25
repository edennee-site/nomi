# Достижение «Возвращение»: скрыто, пока не получено; получено → один этап, «Получено», баннер без «этап/следующий»
import json, datetime
from playwright.sync_api import sync_playwright
td = datetime.date.today(); K = lambda d: d.isoformat()
def S(pattern, seen=None):
    # pattern: список дней назад, в которые есть еда
    days = {}
    for i in pattern:
        d = td - datetime.timedelta(days=i)
        days[K(d)] = [{"id": f"e{i}", "n": "Еда", "k": 2000, "p": 100, "f": 60, "c": 250, "g": 400, "meal": "lunch", "t": int(datetime.datetime(d.year, d.month, d.day, 13).timestamp()*1000)}]
    s = {"v": 1, "onboarded": True, "profile": {"name": "Т", "sex": "m", "age": 26, "height": 175, "weight": 72, "goal": "gain", "train": {"n": 3, "min": 60, "type": "strength"}, "steps": 0, "manual": {"on": False, "k": 0, "p": 0, "f": 0, "c": 0}},
         "days": days, "weights": {}, "settings": {}}
    if seen is not None: s["game"] = {"seen2": seen, "v": 3, "mode": "gain", "fresh": [], "unread": 0}
    return s
bad = []
def card(pg):
    return pg.evaluate("(()=>{const c=[...document.querySelectorAll('#sh-body .tr')].find(e=>/Возвращение|Comeback|Қайта|Qaytish/.test(e.querySelector('b').textContent)||e.querySelector('.tr-aa use[href=\"#i-refresh\"]'));return c?[c.querySelector('b').textContent,c.querySelector('.tr-st').textContent,!!c.querySelector('.tr-n'),c.querySelector('.tr-d').textContent]:null})()")
with sync_playwright() as p:
    b = p.chromium.launch()
    for lang in ["ru", "en"]:
        # 1) без пропусков: в списке нет
        pg = b.new_page(viewport={"width": 390, "height": 844}); errs = []; pg.on("pageerror", lambda e: errs.append(str(e)))
        pg.add_init_script("localStorage.setItem('porsiya.v1', %s);" % json.dumps(json.dumps(S([1, 2, 3, 4]))))
        pg.goto(f"http://localhost:8765/?lang={lang}"); pg.wait_for_timeout(1300); pg.evaluate("document.querySelectorAll('.celeb,.coach,.ach-ban').forEach(e=>e.remove())")
        pg.click("#t-streak"); pg.wait_for_timeout(900)
        c = card(pg); print(lang, "1 нет пропусков:", c)
        if c: bad.append((lang, "видно без получения", c))
        n1 = pg.evaluate("document.querySelectorAll('#sh-body .tr').length")
        if errs: bad.append(errs)
        pg.close()
        # 2) пропуск, вернулся 2 дня назад, вчера; сегодня добавляет 3-й день → баннер
        pg = b.new_page(viewport={"width": 390, "height": 844}); errs = []; pg.on("pageerror", lambda e: errs.append(str(e)))
        pg.add_init_script("localStorage.setItem('porsiya.v1', %s);" % json.dumps(json.dumps(S([1, 2, 6, 7, 8], seen={"comeback": 0}))))
        pg.goto(f"http://localhost:8765/?lang={lang}"); pg.wait_for_timeout(1300); pg.evaluate("document.querySelectorAll('.celeb,.coach,.ach-ban').forEach(e=>e.remove())")
        pg.click("#fab"); pg.wait_for_timeout(600); pg.click("#h-man"); pg.wait_for_timeout(600)
        pg.fill("#m-n", "Гречка"); pg.fill("#m-k", "300"); pg.dispatch_event("#m-k", "input"); pg.click("#m-add"); pg.wait_for_timeout(1200)
        ban = pg.evaluate("[...document.querySelectorAll('.celeb,.ach-ban')].map(e=>e.innerText.replace(/\\s+/g,' ')).join(' | ')")
        print(lang, "2 баннер:", ban)
        if not any(w in ban for w in ["Возвращение", "Comeback", "Return"]) and lang == "ru": bad.append((lang, "нет баннера", ban))
        if "этап" in ban.lower() or "stage" in ban.lower() or "level" in ban.lower(): bad.append((lang, "в баннере этап", ban))
        pg.evaluate("document.querySelectorAll('.celeb,.coach,.ach-ban').forEach(e=>e.remove())")
        pg.click("#t-streak"); pg.wait_for_timeout(900)
        c = card(pg); print(lang, "2 карточка:", c)
        if not c or c[2] or c[1] not in ("Получено", "Earned"): bad.append((lang, "карточка", c))
        if lang == "en" and c and any(ord(ch) > 1000 for ch in "".join(c[:2]+[c[3]])): bad.append((lang, "не переведено", c))
        pg.screenshot(path=f"/tmp/comeback_{lang}.png")
        if errs: bad.append(errs)
        pg.close()
        # 3) старый пользователь: раньше было 3 возвращения (seen 3) → без баннера, «Получено»
        pg = b.new_page(viewport={"width": 390, "height": 844}); errs = []; pg.on("pageerror", lambda e: errs.append(str(e)))
        pg.add_init_script("localStorage.setItem('porsiya.v1', %s);" % json.dumps(json.dumps(S([0, 1, 2, 6, 7, 8, 12, 13, 14, 18, 19, 20], seen={"comeback": 3}))))
        pg.goto(f"http://localhost:8765/?lang={lang}"); pg.wait_for_timeout(1300)
        pg.click("#fab"); pg.wait_for_timeout(600); pg.click("#h-man"); pg.wait_for_timeout(600)
        pg.fill("#m-n", "Гречка"); pg.fill("#m-k", "300"); pg.dispatch_event("#m-k", "input"); pg.click("#m-add"); pg.wait_for_timeout(1200)
        ban = pg.evaluate("[...document.querySelectorAll('.celeb,.ach-ban')].map(e=>e.innerText.replace(/\\s+/g,' ')).join(' | ')")
        if "Возвращение" in ban or "Comeback" in ban: bad.append((lang, "лишний баннер у старого", ban))
        pg.evaluate("document.querySelectorAll('.celeb,.coach,.ach-ban').forEach(e=>e.remove())")
        pg.click("#t-streak"); pg.wait_for_timeout(900)
        c = card(pg); print(lang, "3 старый:", c, "| баннер:", ban[:80])
        if not c: bad.append((lang, "старый не видит", c))
        if errs: bad.append(errs)
        pg.close()
    b.close()
print("ISSUES", bad or "none")
