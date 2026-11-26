# Приглашения от начала до конца: настоящее приложение + настоящий сервер (tests/server/httpsrv2.mjs на 8791, перезапустить перед запуском).
# Проверяет, что окна «Тебя пригласил друг» / «Подарок от друга» / «Приглашение принято» появляются вовремя, один раз
# и всегда совпадают с тем, что на сервере (Plus включён или нет, дата, счётчик N из 5).
# python3 refe2e.py
import asyncio, json, sys, hmac, hashlib, time, urllib.parse, urllib.request, datetime
from playwright.async_api import async_playwright
TG0 = open("/home/claude/ptest/t5.py").read().split('TG_STUB="""')[1].split('"""')[0]
APP = "http://localhost:8765"; SRV = "http://localhost:8791"
def init_data(uid):
    user = json.dumps({"id": uid, "first_name": "U%d" % uid, "language_code": "ru"}, separators=(",", ":"))
    p = {"auth_date": str(int(time.time())), "query_id": "q%d" % uid, "user": user}
    dcs = "\n".join(f"{k}={p[k]}" for k in sorted(p)); sec = hmac.new(b"WebAppData", b"t", hashlib.sha256).digest()
    p["hash"] = hmac.new(sec, dcs.encode(), hashlib.sha256).hexdigest(); return urllib.parse.urlencode(p)
def tg_for(uid): return TG0.replace("initData:''", "initData:" + json.dumps(init_data(uid))).replace("user:{first_name:'Эдем'", "user:{id:%d,language_code:'ru',first_name:'U%d'" % (uid, uid))
def post(path, uid=None, body=None, bot=False):
    h = {"Content-Type": "application/json"}
    if bot: h["X-Telegram-Bot-Api-Secret-Token"] = "s"
    else: h["X-Init-Data"] = init_data(uid)
    t = urllib.request.urlopen(urllib.request.Request(SRV + path, data=json.dumps(body or {}).encode(), headers=h)).read().decode()
    try: return json.loads(t)
    except Exception: return {}
def start(uid, arg=""): return post("/bot", body={"message": {"from": {"id": uid, "first_name": "U%d" % uid, "language_code": "ru"}, "chat": {"id": uid, "type": "private"}, "text": "/start" + (" " + arg if arg else "")}}, bot=True)
def sync(uid, n=1): return post("/sync", uid, {"tz": 300, "lang": "ru", "nk": 2400, "nEnt": n, "day": "2026-11-26"})
def me(uid): return post("/me", uid)
BAD = []
def ok(name, cond, info=""):
    print(("ok  " if cond else "FAIL"), name, "" if cond else str(info)[:300])
    if not cond: BAD.append(name)
MON = ["января", "февраля", "марта", "апреля", "мая", "июня", "июля", "августа", "сентября", "октября", "ноября", "декабря"]
def dstr(ms): d = datetime.datetime.fromtimestamp(ms / 1000); return f"{d.day} {MON[d.month - 1]}"
SEED = {}
async def dev(b, uid, seed):
    ctx = await b.new_context(viewport={"width": 390, "height": 844}); errs = []
    await ctx.add_init_script("window.NOMI_MOVE={from:'nowhere',to:''}; if(!localStorage.getItem('seeded')){localStorage.setItem('porsiya.v1',%s);localStorage.setItem('seeded','1')}" % json.dumps(json.dumps(seed)))
    pg = await ctx.new_page(); pg.on("pageerror", lambda e: errs.append(str(e)[:200])); tg = tg_for(uid)
    async def h(r):
        u = r.request.url
        if "telegram.org" in u: await r.fulfill(status=200, content_type="application/javascript", body=tg); return
        if "googleapis" in u or "gstatic" in u or "openfoodfacts" in u: await r.abort(); return
        if "workers.dev" in u:
            try: resp = await r.fetch(url=SRV + u.split("workers.dev", 1)[1]); await r.fulfill(response=resp)
            except Exception:
                try: await r.abort()
                except Exception: pass
            return
        await r.continue_()
    await pg.route("**/*", h); await pg.goto(APP + "/?lang=ru#tgWebAppData=x&tgWebAppVersion=8.0"); pg.errs = errs
    return pg
async def note(pg, wait=9000):
    try: await pg.wait_for_selector("#sheet.open #rn-ok", timeout=wait)
    except Exception: return ""
    await pg.wait_for_timeout(500); return (await pg.inner_text("#sheet")).replace("\n", " / ")
async def close_note(pg): await pg.click("#rn-ok"); await pg.wait_for_timeout(1300)
async def clean(pg): await pg.evaluate("document.querySelectorAll('.celeb,.coach,.wrap,.ach-ban').forEach(e=>e.remove())")
async def add_manual(pg, name="Гречка"):
    await clean(pg); await pg.evaluate("__porsiya.openAdd()"); await pg.wait_for_timeout(700)
    await pg.evaluate("document.querySelector('#h-man').click()"); await pg.wait_for_timeout(600)
    await pg.fill("#m-n", name); await pg.fill("#m-k", "320"); await pg.evaluate("document.querySelector('#m-add').click()"); await pg.wait_for_timeout(600)
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch()
        c = await b.new_context(); pg0 = await c.new_page()
        async def h0(r):
            if "telegram.org" in r.request.url: await r.fulfill(status=200, content_type="application/javascript", body=TG0); return
            if "workers.dev" in r.request.url: await r.abort(); return
            await r.continue_()
        await pg0.route("**/*", h0); await pg0.goto(APP + "/?demo=1&lang=ru"); await pg0.wait_for_timeout(2500)
        old = json.loads(await pg0.evaluate("JSON.stringify(__porsiya.state)")); await c.close()
        fresh = json.loads(json.dumps(old)); fresh["days"] = {}; fresh["my"] = []; fresh["combos"] = []

        # ---- 1. Обычный путь: A приглашает F ----
        A, F = 41001, 41002
        start(A); sync(A); start(F, "r%d" % A)
        f = await dev(b, F, fresh); t = await note(f)
        ok("друг после настройки: окно «Тебя пригласил друг»", "Тебя пригласил друг" in t and "Запиши первое блюдо" in t and "Понятно" in t and "Действует до" not in t, t)
        m = me(F); ok("в этот момент Plus у друга НЕ включён", not m["premium"] and m["limit"] == 5 and m["ref"]["wait"] > 0, m)
        await close_note(f); ok("после «Понятно» второго окна нет", not await f.query_selector("#sheet.open #rn-ok"))
        # как у владельца: открыл добавление еды и закрыл, ничего не записав
        await clean(f); await f.evaluate("__porsiya.openAdd()"); await f.wait_for_timeout(900); await f.click("#sh-close"); t = await note(f, 6000)
        ok("закрыл окно еды без записи: никакого окна про подарок", t == "", t); ok("и Plus по-прежнему нет", not me(F)["premium"])
        await f.reload(); t = await note(f, 6000); ok("перезапуск без еды: окно ожидания второй раз не показывается", t == "", t)
        # первая запись
        await add_manual(f); t = await note(f, 15000); m = me(F)
        ok("после первой записи: окно «Подарок от друга»", "Подарок от друга" in t and "3 дня Nomi Plus в подарок" in t and "Действует до" in t, t)
        ok("в этот момент Plus у друга уже включён на сервере", m["premium"] and m["gift"] and m["limit"] == 50 and m["ref"]["got"] > 0, m)
        ok("дата в окне = дата на сервере", dstr(m["until"]) in t, dstr(m["until"]) + " | " + t)
        await close_note(f); ok("одно окно, не два", not await f.query_selector("#sheet.open #rn-ok"))
        await f.click('.tab[data-tab="profile"]'); await f.wait_for_timeout(1200); pt = await f.inner_text("#app")
        ok("в профиле у друга Nomi Plus", "Nomi Plus" in pt and "Free" not in pt.split("Пригласить друга")[0][-400:], pt[:300].replace("\n", " / "))
        await f.reload(); t = await note(f, 6000); ok("перезапуск: «Подарок от друга» второй раз не показывается", t == "", t)
        await add_manual(f, "Курица"); t = await note(f, 6000); ok("вторая запись еды: окон нет", t == "", t)
        ok("у друга ошибок нет", not f.errs, f.errs)
        # пригласивший открывает приложение
        a = await dev(b, A, old); t = await note(a); m = me(A)
        ok("пригласивший: окно «Приглашение принято», +3 дня, 1 из 5", "Приглашение принято" in t and "+3 дня Nomi Plus" in t and "1 из 5" in t and "Действует до" in t, t)
        ok("у пригласившего Plus включён, дата совпадает", m["premium"] and m["ref"]["n"] == 1 and dstr(m["until"]) in t, m)
        await close_note(a); await a.reload(); t = await note(a, 6000); ok("пригласивший: второй раз не показывается", t == "", t)

        # ---- 2. Пока приложение закрыто, еду записали ещё двое друзей ----
        for x in (41010, 41011): start(x, "r%d" % A); sync(x)
        await a.reload(); t = await note(a); m = me(A)
        ok("двое сразу: «+6 дней», 3 из 5", "+6 дней Nomi Plus" in t and "3 из 5" in t and dstr(m["until"]) in t, t)
        ok("на сервере 9 дней", abs((m["until"] - time.time() * 1000) / 864e5 - 9) < 0.05, m["until"])
        await close_note(a)
        # ---- 3. Приложение открыто, друг записал еду: окно при возврате в приложение ----
        start(41012, "r%d" % A); sync(41012)
        await a.evaluate("Object.defineProperty(document,'visibilityState',{value:'hidden',configurable:true});document.dispatchEvent(new Event('visibilitychange'))"); await a.wait_for_timeout(300)
        await a.evaluate("(()=>{const n=Date.now;Date.now=()=>n()+30000})()")
        await a.evaluate("Object.defineProperty(document,'visibilityState',{value:'visible',configurable:true});document.dispatchEvent(new Event('visibilitychange'))")
        t = await note(a, 8000); ok("вернулся в приложение: «Приглашение принято», 4 из 5", "Приглашение принято" in t and "+3 дня" in t and "4 из 5" in t, t)
        if t: await close_note(a)
        # ---- 4. Потолок: ещё трое, засчитан только один ----
        for x in (41013, 41014, 41015): start(x, "r%d" % A); sync(x)
        await a.reload(); t = await note(a); m = me(A)
        ok("потолок: «+3 дня», 5 из 5", "+3 дня Nomi Plus" in t and "5 из 5" in t, t)
        ok("на сервере ровно 15 дней и 5 друзей", m["ref"]["n"] == 5 and abs((m["until"] - time.time() * 1000) / 864e5 - 15) < 0.05, m)
        ok("лишние друзья свой подарок получили", all(me(x)["premium"] for x in (41013, 41014, 41015)))
        if t: await close_note(a)
        start(41016, "r%d" % A); sync(41016); await a.reload(); t = await note(a, 6000)
        ok("после 5 из 5: окон нет, дни не растут", t == "" and abs((me(A)["until"] - time.time() * 1000) / 864e5 - 15) < 0.05, t)
        await a.click('.tab[data-tab="profile"]'); await a.wait_for_timeout(1200); await a.click("#pr-ref"); await a.wait_for_timeout(900); st = (await a.inner_text("#sheet")).replace("\n", " / ")
        ok("окно «Пригласить друга»: 5 из 5, все засчитаны", "5 из 5" in st and "Все 5 друзей засчитаны" in st, st)
        ok("у пригласившего ошибок нет", not a.errs, a.errs)

        # ---- 5. Друг получил подарок и сам пригласил: новый телефон показывает оба окна по очереди ----
        start(41020, "r%d" % F); sync(41020)
        f2 = await dev(b, F, fresh); t1 = await note(f2)
        ok("новый телефон друга: сначала «Подарок от друга» (подарок ещё действует)", "Подарок от друга" in t1, t1)
        await close_note(f2); t2 = await note(f2, 6000)
        ok("следом «Приглашение принято», 1 из 5", "Приглашение принято" in t2 and "1 из 5" in t2, t2)
        if t2: await close_note(f2)
        ok("третьего окна нет", (await note(f2, 4000)) == "")
        m = me(F); ok("у него 6 дней: свой подарок и за друга", abs((m["until"] - time.time() * 1000) / 864e5 - 6) < 0.05, m["until"])

        # ---- 6. Кто не считается: уже пользуется Nomi ----
        start(41030); sync(41030, 5); start(41030, "r%d" % A); sync(41030, 6)
        o = await dev(b, 41030, old); t = await note(o, 7000); m = me(41030)
        ok("старый пользователь по ссылке: окон нет, Plus нет", t == "" and not m["premium"] and m["ref"]["wait"] == 0 and m["ref"]["got"] == 0, t)
        await b.close()
    print("ISSUES", BAD if BAD else "none")
asyncio.run(main())
