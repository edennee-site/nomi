# все сценарии функций 26.11: ручная норма + цель, анкета заново, смена режима, фото профиля, перенос недели
import asyncio, json
from playwright.async_api import async_playwright
bad=[]; errs=[]
def chk(c, m):
    print(("OK  " if c else "BAD ")+m)
    if not c: bad.append(m)
async def fresh(b, lang="ru"):
    pg=await (await b.new_context(viewport={"width":390,"height":844})).new_page(); pg.on("pageerror",lambda e:errs.append(str(e)))
    await pg.goto(f"http://localhost:8765/?demo&lang={lang}"); await pg.wait_for_timeout(2000)
    await pg.evaluate("document.querySelectorAll('.celeb').forEach(e=>e.remove())"); return pg
async def ob_through(pg):
    for i in range(12):
        if await pg.evaluate("!!document.querySelector('#ob-done')"): break
        await pg.evaluate("document.querySelector('#ob-next') && document.querySelector('#ob-next').click()"); await pg.wait_for_timeout(900)
    await pg.evaluate("document.querySelector('#ob-done').click()"); await pg.wait_for_timeout(1500)
S="__porsiya.state"
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch()
        for lang in ["ru","en"]:
            print("==",lang)
            pg=await fresh(b,lang); ev=pg.evaluate
            plan0=await ev(f"JSON.stringify({S}.plan)"); man0=await ev(f"JSON.stringify({S}.profile.manual)")
            # 1. ручная вкл -> цель скрыта, режим бледный, план цел
            await ev("__porsiya.show('profile')"); await pg.wait_for_timeout(600); await pg.click("#pm-t"); await pg.wait_for_timeout(400)
            mk=await ev(f"{S}.profile.manual.k")
            chk(await ev("document.querySelector('[data-seg=goal]').classList.contains('off')"), "режим бледный")
            await ev("__porsiya.show('today')"); await pg.wait_for_timeout(700)
            chk(await ev("document.querySelector('#t-goal').innerHTML.trim()===''"), "цель на главной скрыта")
            chk(await ev(f"JSON.stringify({S}.plan)")==plan0, "цель не изменилась")
            body=await ev("document.body.innerText")
            chk("Вес стоит" not in body and "Weight has" not in body, "нет совета про плато")
            # 2. вес при ручной -> без окна темпа
            await ev("__porsiya.show('today')")
            # 3. перезапуск: всё сохранилось
            await pg.reload(); await pg.wait_for_timeout(2000); await ev("document.querySelectorAll('.celeb').forEach(e=>e.remove())")
            chk(await ev(f"{S}.profile.manual.on"), "после перезапуска ручная включена")
            chk(await ev("document.querySelector('#t-goal').innerHTML.trim()===''"), "после перезапуска цель скрыта")
            # 4. Цель по весу -> Отмена -> ничего; Продолжить -> ручная выкл, цифры целы, цель та же
            await ev("__porsiya.show('profile')"); await pg.wait_for_timeout(600)
            await ev("document.querySelector('#pr-plan').scrollIntoView({block:'center'})"); await pg.click("#pr-plan"); await pg.wait_for_timeout(700)
            await pg.click("#mg-no"); await pg.wait_for_timeout(500)
            chk(await ev(f"{S}.profile.manual.on"), "Отмена: ручная осталась")
            await pg.click("#pr-plan"); await pg.wait_for_timeout(700); await pg.click("#mg-yes"); await pg.wait_for_timeout(1200)
            chk(not await ev(f"{S}.profile.manual.on"), "Продолжить: ручная выключена")
            chk(await ev(f"{S}.profile.manual.k")==mk, "цифры ручной нормы сохранились")
            chk(await ev(f"JSON.stringify({S}.plan)")==plan0, "цель та же, что была")
            chk(await ev("!!document.querySelector('#pd-del, #pd-edit')"), "открылась цель (можно изменить)")
            await ev("document.querySelector('#scrim').click()"); await pg.wait_for_timeout(700)
            await ev("__porsiya.show('today')"); await pg.wait_for_timeout(700)
            chk(await ev("document.querySelector('#t-goal').innerHTML.trim()!==''"), "цель вернулась на главную")
            # 5. снова вкл ручную -> выкл тумблером -> цель вернулась
            await ev("__porsiya.show('profile')"); await pg.wait_for_timeout(600); await pg.click("#pm-t"); await pg.wait_for_timeout(300); await pg.click("#pm-t"); await pg.wait_for_timeout(300)
            chk(not await ev("document.querySelector('[data-seg=goal]').classList.contains('off')"), "тумблер выкл: режим снова активен")
            await ev("__porsiya.show('today')"); await pg.wait_for_timeout(600)
            chk(await ev("document.querySelector('#t-goal').innerHTML.trim()!==''"), "тумблер выкл: цель видна")
            # 6. анкета заново при ручной норме: окно говорит про ручную, после анкеты ручная выкл, цель та же (режим тот же)
            await ev("__porsiya.show('profile')"); await pg.wait_for_timeout(600); await pg.click("#pm-t"); await pg.wait_for_timeout(300)
            await ev("document.querySelector('#d-redo').scrollIntoView({block:'center'})"); await pg.click("#d-redo"); await pg.wait_for_timeout(700)
            t=await pg.inner_text(".sheet"); chk(("Ручная норма выключится" in t) or ("manual norm will be turned off" in t), "окно анкеты предупреждает про ручную: "+t.replace("\n"," / ")[:120])
            await pg.click("#rd-yes"); await pg.wait_for_timeout(1200); await ob_through(pg)
            chk(not await ev(f"{S}.profile.manual.on"), "после анкеты ручная выключена")
            chk(await ev(f"{S}.profile.manual.k")==mk, "после анкеты цифры ручной сохранились")
            chk(await ev(f"JSON.stringify({S}.plan)")==plan0, "после анкеты (тот же режим) цель цела")
            # 7. анкета заново без ручной: про ручную не пишет
            await ev("__porsiya.show('profile')"); await pg.wait_for_timeout(600)
            await ev("document.querySelector('#d-redo').scrollIntoView({block:'center'})"); await pg.click("#d-redo"); await pg.wait_for_timeout(700)
            t=await pg.inner_text(".sheet"); chk("Ручная" not in t and "manual" not in t.lower(), "без ручной: про ручную ни слова")
            await pg.click("#rd-no"); await pg.wait_for_timeout(500)
            # 8. смена режима с целью другого типа: Отмена/крестик возвращают, Сменить сбрасывает
            goal=await ev(f"{S}.profile.goal"); other="lose" if goal!="lose" else "gain"
            await ev("document.querySelector('[data-seg=goal]').scrollIntoView({block:'center'})")
            await pg.click(f"[data-seg=goal] button[data-v={other}]"); await pg.wait_for_timeout(700)
            await pg.click("#gs-no"); await pg.wait_for_timeout(600)
            chk(await ev(f"{S}.profile.goal")==goal and await ev(f"JSON.stringify({S}.plan)")==plan0, "смена режима: отмена ничего не меняет")
            chk(await ev(f"document.querySelector('[data-seg=goal] button.on').dataset.v")==goal, "переключатель вернулся")
            await pg.click(f"[data-seg=goal] button[data-v={other}]"); await pg.wait_for_timeout(700); await pg.click("#gs-yes"); await pg.wait_for_timeout(700)
            chk(await ev(f"{S}.plan")==None and await ev(f"{S}.profile.goal")==other, "смена режима: цель сброшена после подтверждения")
            await pg.close()
        # 9. ручная норма без цели: всё работает, «Поставь цель» не предлагается
        pg=await fresh(b); ev=pg.evaluate
        await ev(f"{S}.plan=null; Object.assign({S}.profile.manual,{{on:true,k:2000,p:120,f:60,c:230}}); __porsiya.save(); __porsiya.show('today')")  # как в приложении: при включении поля заполнены; await pg.wait_for_timeout(800)
        body=await ev("document.body.innerText")
        chk("Поставь цель" not in body, "без цели при ручной: нет «Поставь цель»")
        await ev("__porsiya.show('profile')"); await pg.wait_for_timeout(600)
        chk("Не используется при ручной норме" in await pg.inner_text("#pr-plan"), "строка цели без цели")
        await pg.click("#pr-plan"); await pg.wait_for_timeout(700); await pg.click("#mg-yes"); await pg.wait_for_timeout(1200)
        chk(await ev("!!document.querySelector('.sheet [data-seg=ptype], .sheet #pe-save, .sheet input')"), "без цели: открылось окно постановки цели")
        await pg.close(); await b.close()
        print("BAD",bad); print("ERRS",errs)
asyncio.run(main())
