"""При обрыве связи удаление не должно притворяться успешным."""
import json
import os
from pathlib import Path
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright

BASE = os.environ.get("NOMI_TEST_URL", "http://localhost:8765")
TG = Path(__file__).with_name("t5.py").read_text().split('TG_STUB="""')[1].split('"""')[0]
TG = TG.replace("initData:''", "initData:'test-only'").replace("user:{first_name:", "user:{id:9001,first_name:")
rev, diary, online, del_calls, race_on_del, worker_old = 9, None, False, 0, False, False
with sync_playwright() as p:
    b = p.chromium.launch()
    page = b.new_page()
    page.add_init_script("window.CompressionStream = undefined; window.DecompressionStream = undefined;")
    def route(r):
        global rev, diary, del_calls, race_on_del
        u = urlsplit(r.request.url)
        if u.hostname == "telegram.org":
            r.fulfill(content_type="text/javascript", body=TG)
        elif u.netloc == urlsplit(BASE).netloc:
            r.continue_()
        elif u.path == "/diary":
            req = r.request.post_data_json
            if req["op"] in ("del", "del_v2"):
                del_calls += 1
                if not online:
                    r.abort()
                    return
                if worker_old and req["op"] == "del_v2":
                    r.fulfill(status=400, json={"error": "bad"})
                    return
                if race_on_del:
                    race_on_del = False
                    rev += 1
                    row = next(iter(diary["days"].values()))
                    row.append(dict(row[0], id="write-during-delete", n="Сохранено во время удаления"))
                if req["op"] == "del_v2" and req.get("base") != rev:
                    r.fulfill(status=409, json={"error": "conflict", "rev": rev})
                    return
                rev += 1
                diary = {"wiped": 1}
                r.fulfill(json={"rev": rev, "ok": True})
            elif req["op"] == "get":
                r.fulfill(json={"rev": rev, "data": diary})
            else:
                raise AssertionError("Unexpected diary write")
        elif u.hostname == "nomi.eden-nee-mail.workers.dev":
            r.fulfill(json={})
        else:
            r.abort()
    page.route("**/*", route)

    page.goto(BASE + "/?demo=1&lang=ru")
    page.wait_for_selector("#s-today.active")
    diary = page.evaluate("JSON.parse(JSON.stringify(__porsiya.state))")
    n = sum(map(len, diary["days"].values()))
    page.evaluate("sessionStorage.clear()")
    page.goto(BASE + "/?lang=ru")
    page.wait_for_selector("#s-today.active")
    page.evaluate("__porsiya.confirmReset()")
    page.locator("#rs-yes").click()
    page.wait_for_timeout(600)
    local = page.evaluate("Object.values(__porsiya.state.days).flat().length")
    toast = page.locator("#toast").inner_text()
    print("failed attempt:", local, n, "request count", del_calls, "toast:", toast)
    if local != n:
        page.reload()
        page.wait_for_selector("#s-today.active")
        print("old diary reappeared:", page.evaluate("Object.values(__porsiya.state.days).flat().length"))
    assert local == n and del_calls == 1 and toast.strip(), "Offline deletion discarded the local diary without confirmation"
    assert diary.get("wiped") != 1
    # После неуверенного ответа у сервера может быть новая версия дневника с другого телефона.
    # Нажатие по ещё не сверенной версии не должно удалять её.
    online = True
    rev += 1
    first = next(iter(diary["days"].values()))[0].copy()
    first.update(id="new-after-uncertain", n="Новое с другого телефона")
    next(iter(diary["days"].values())).append(first)
    page.evaluate("__porsiya.confirmReset()")
    page.locator("#rs-yes").click()
    page.wait_for_function("Object.values(__porsiya.state.days).flat().some(e => e.id === 'new-after-uncertain')")
    assert del_calls == 1 and diary.get("wiped") != 1
    print("unseen revision preserved; retry required fresh confirmation")
    race_on_del = True
    page.evaluate("__porsiya.confirmReset()")
    page.locator("#rs-yes").click()
    page.wait_for_function("Object.values(__porsiya.state.days).flat().some(e => e.id === 'write-during-delete')")
    assert del_calls == 2 and diary.get("wiped") != 1
    assert "Дневник изменился" in page.locator("#toast").inner_text()
    print("concurrent save preserved at moment of deletion")
    worker_old = True
    page.evaluate("__porsiya.confirmReset()")
    page.locator("#rs-yes").click()
    page.wait_for_function("document.querySelector('#toast').innerText.includes('не подтверждено')")
    assert del_calls == 3 and diary.get("wiped") != 1
    assert page.evaluate("Object.values(__porsiya.state.days).flat().some(e => e.id === 'write-during-delete')")
    print("old worker during rollout fails safely")
    worker_old = False
    page.evaluate("__porsiya.confirmReset()")
    page.locator("#rs-yes").click()
    page.wait_for_selector("#s-onboard.active")
    assert page.evaluate("Object.values(__porsiya.state.days).flat().length") == 0
    assert diary == {"wiped": 1} and del_calls == 4
    page.reload()
    page.wait_for_selector("#s-onboard.active")
    assert page.evaluate("Object.values(__porsiya.state.days).flat().length") == 0
    print("confirmed deletion stayed deleted on reload; ISSUES none")
    b.close()
