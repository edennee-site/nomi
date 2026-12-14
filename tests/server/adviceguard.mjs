// Logic of reminder selection, no I/O; see normal server test setup in CLAUDE.md.
import assert from "node:assert/strict";
import { _pick as pick } from "./wk.mjs";

const day = "2026-12-02";
const L = (h) => ({ day, h, dow: 3 });
const base = { lang: "ru", day, last: day, logged: true, goal: "keep", nk: 2000, np: 120, k: 2000, p: 25, streak: 4 };
for (const goal of ["lose", "gain", "keep", "man"]) {
  const s = { ...base, goal: goal === "man" ? "gain" : goal, pat: { g: goal, n: 12, o: 0, u: 0 } };
  for (const k of [2000, 2270]) {
    assert.equal(pick({ ...s, k }, L(17)), null, `17h: ${goal}, ${k}: don't tell the user to eat more`);
    const evening = { ...s, k };
    assert.match(pick(evening, L(21)), /^(✅|📊)/u, `21h: ${goal}, ${k}: show the summary`);
    assert.equal(evening._kind, "day");
  }
  assert.match(pick({ ...s, k: 1450 }, L(17)), /^🥩/u, `${goal}: low protein reminder still works below the calorie target`);
}
for (const goal of ["lose", "gain"]) {
  const overs = (overDays) => ({ ...base, goal, k: goal === "lose" ? 2700 : 2380, p: 120, pat: { g: goal, n: 12, o: 0, u: 0, overDays } });
  assert.match(pick(overs(1), L(21)), /нормально|не страшно/u);
  assert.match(pick(overs(2), L(21)), /это выше нормы/u);
}
const pattern = pick({ ...base, goal: "lose", lang: "en", pat: { g: "lose", n: 12, o: 8, u: 0 } }, L(21));
assert.match(pattern, /8 days above your calorie target in the last 2 weeks/);
console.log("ISSUES none");
