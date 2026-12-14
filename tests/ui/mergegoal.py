"""Проверка конфликта дневника: правки еды не возвращают прежнюю цель."""
import os
from pathlib import Path
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright

BASE = os.environ.get("NOMI_TEST_URL", "http://localhost:8765")
TG = Path(__file__).with_name("t5.py").read_text().split('TG_STUB="""')[1].split('"""')[0]
with sync_playwright() as p:
    b = p.chromium.launch()
    page = b.new_page()
    def route(r):
        u = urlsplit(r.request.url)
        if u.hostname == "telegram.org":
            r.fulfill(content_type="text/javascript", body=TG)
        elif u.netloc == urlsplit(BASE).netloc:
            r.continue_()
        else:
            r.abort()
    page.route("**/*", route)
    page.goto(BASE + "/?demo=1&lang=ru")
    page.wait_for_function("window.__porsiya")
    result = page.evaluate("""() => {
      const P = __porsiya, clone = x => JSON.parse(JSON.stringify(x));
      const base = {onboarded: true, profile: {goal: 'lose'}, days: {}, settings: {},
        plan: {type: 'lose', start: 90, target: 80, startDate: '2026-12-01', pace: 1}};
      const diary = clone(base);
      diary.days['2026-12-10'] = [{id: 'meal', n: 'Обед', k: 200, t: 1000}];
      const removed = clone(base); removed.plan = null;
      const keep = clone(removed); keep.profile.goal = 'keep';
      const revised = clone(base); revised.plan.target = 82;
      const gain = clone(base);
      gain.profile.goal = 'gain';
      gain.plan = {...gain.plan, type: 'gain', target: 94};
      const autoStage = clone(diary);
      autoStage.plan.ms = {sig: 'auto', n: 2, c: 1};
      const free = clone(keep);
      const describe = out => [out.profile.goal, out.plan?.target ?? null,
        out.days['2026-12-10']?.[0].id ?? null];
      P.sm.b = P.svFp(base);
      const outcomes = [
        [describe(P.svMerge(removed, diary)), ['lose', null, 'meal']],
        [describe(P.svMerge(diary, removed)), ['lose', null, 'meal']],
        [describe(P.svMerge(keep, diary)), ['keep', null, 'meal']],
        [describe(P.svMerge(diary, keep)), ['keep', null, 'meal']],
        [describe(P.svMerge(revised, diary)), ['lose', 82, 'meal']],
        [describe(P.svMerge(diary, revised)), ['lose', 82, 'meal']],
        [describe(P.svMerge(gain, diary)), ['gain', 94, 'meal']],
        [describe(P.svMerge(diary, gain)), ['gain', 94, 'meal']],
        [describe(P.svMerge(gain, revised)), ['gain', 94, null]],
        [describe(P.svMerge(removed, autoStage)), ['lose', null, 'meal']],
        [describe(P.svMerge(autoStage, removed)), ['lose', null, 'meal']],
        [describe(P.svMerge(autoStage, revised)), ['lose', 82, 'meal']],
        [describe(P.svMerge(autoStage, gain)), ['gain', 94, 'meal']],
        [P.svMerge(base, autoStage).plan.ms?.n, 2]
      ];
      P.sm.b = P.svFp(free);
      const diaryWithoutGoal = clone(free); diaryWithoutGoal.days = diary.days;
      outcomes.push([describe(P.svMerge(diaryWithoutGoal, gain)), ['gain', 94, 'meal']]);
      delete P.sm.b.goalPlan;
      outcomes.push([describe(P.svMerge(diaryWithoutGoal, gain)), ['gain', 94, 'meal']]);
      const wiped = clone(keep); wiped.ep = 123;
      outcomes.push([describe(P.svMerge(diary, wiped)), ['keep', null, null]]);
      return outcomes;
    }""")
    b.close()
failed = [(i, got, want) for i, (got, want) in enumerate(result, 1) if got != want]
print("cases", len(result), "ISSUES", failed or "none")
assert not failed
