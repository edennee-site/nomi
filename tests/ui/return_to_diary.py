"""Real Nomi UI after a diary break, with a synthetic diary and no external network."""
import asyncio
import datetime as dt
import json
import os
from pathlib import Path

from playwright.async_api import async_playwright

ROOT = Path(__file__).parent
URL = os.environ.get("NOMI_TEST_URL", "http://127.0.0.1:8765").rstrip("/") + "/"
NOW = dt.datetime(2026, 12, 15, 12, 30, tzinfo=dt.timezone.utc)
TG = (ROOT / "t5.py").read_text().split('TG_STUB="""')[1].split('"""')[0]
WORDS = {
    "ru": ("С возвращением в дневник", "Прошлые дни заполнять не нужно.", "Добавить еду"),
    "en": ("Welcome back to your diary", "No need to fill in past days.", "Add food"),
    "kk": ("Күнделікке қайта оралуыңызбен", "Өткен күндерді толтырудың қажеті жоқ.", "Тамақ қосу"),
    "uz": ("Kundalikka qaytganingiz bilan", "O‘tgan kunlarni to‘ldirish shart emas.", "Ovqat qo‘shish"),
}


def fixture(offsets, cooldown=False):
    days = {}
    for offset in offsets:
        day = NOW - dt.timedelta(days=offset)
        days[day.date().isoformat()] = [
            dict(id=f"fixture-{offset}", n="Обед", k=550, p=31, f=22, c=54,
                 g=310, meal="lunch", t=int(day.timestamp() * 1000))
        ]
    return dict(v=1, onboarded=True, days=days, weights={},
                settings={"coach": {"back": "2027-01-10"}} if cooldown else {},
                profile=dict(name="Алекс", sex="m", age=30, height=175, weight=82,
                             goal="lose", train=dict(n=2, min=40, type="strength"),
                             manual=dict(on=False, k=0, p=0, f=0, c=0)))


async def run(browser, lang, offsets, action, cooldown=False):
    ctx = await browser.new_context(viewport={"width": 390, "height": 844},
                                    is_mobile=True, has_touch=True, timezone_id="UTC")
    errors = []
    try:
        pg = await ctx.new_page()
        pg.on("pageerror", lambda e: errors.append(str(e)))

        async def route(r):
            if "telegram.org" in r.request.url:
                await r.fulfill(content_type="text/javascript", body=TG)
            elif r.request.url.startswith(URL):
                await r.continue_()
            else:
                await r.abort()

        await pg.route("**/*", route)
        await pg.clock.set_fixed_time(NOW)
        data = fixture(offsets, cooldown)
        await pg.add_init_script("localStorage.setItem('porsiya.v1', "
                                 + json.dumps(json.dumps(data)) + ");")
        await pg.goto(URL + "?lang=" + lang)
        await pg.locator("#s-today.active").wait_for()
        title, copy, label = WORDS[lang]
        toast = pg.locator(".coach").filter(has_text=title)
        if action == "none":
            await pg.wait_for_timeout(3400)
            assert await toast.count() == 0, (lang, offsets, cooldown)
        else:
            await toast.wait_for(timeout=9000)
            assert copy in await toast.inner_text(), await toast.inner_text()
            button = toast.locator("#co-act")
            assert await button.inner_text() == label, await button.inner_text()
            if action == "close":
                await toast.locator(".coach-x").click()
                await toast.wait_for(state="detached")
                assert not await pg.locator("#sheet").evaluate("e=>e.classList.contains('open')")
            else:
                await button.click()
                await pg.locator("#sheet.open #h-man").wait_for()
                await toast.wait_for(state="detached")
        assert await pg.evaluate("Object.keys(__porsiya.S().days).sort()") == sorted(data["days"])
        assert not errors, errors
        print(lang, offsets, action, "OK")
    finally:
        await ctx.close()


async def main():
    async with async_playwright() as p:
        executable = os.environ.get("NOMI_TEST_CHROMIUM")
        opts = dict(executable_path=executable, args=["--no-sandbox", "--no-zygote",
                    "--disable-dev-shm-usage", "--disable-gpu"]) if executable else {}
        browser = await p.chromium.launch(**opts)
        cases = [(lang, [4, 5, 7], "open") for lang in WORDS] + [
            ("ru", [7, 8], "close"), ("ru", [3, 4, 7], "none"),
            ("ru", [0, 4, 5], "none"), ("ru", [], "none"),
            ("ru", [4, 5], "none", True),
        ]
        for i in range(0, len(cases), 3):
            await asyncio.gather(*(run(browser, *case) for case in cases[i:i+3]))
        await browser.close()


if __name__ == "__main__":
    asyncio.run(main())
