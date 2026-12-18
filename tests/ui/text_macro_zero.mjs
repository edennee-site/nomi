import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
import { runInNewContext } from "node:vm";
const source = readFileSync(new URL("../../app.js", import.meta.url), "utf8");
const take = (from, to) => {
  const i = source.indexOf(from), j = source.indexOf(to, i);
  assert(i >= 0 && j > i);
  return source.slice(i, j);
};
const macros = take("  const EDIT_MACROS", "  function focusFoodNameAtEnd");
const result = take("  function renderResults()", "  function commitPhoto()");
for (const lang of ["ru", "en", "kk", "uz"]) {
  for (const mode of ["text", "photo"]) {
    const counters = { sync: 0 };
    const root = {};
    const xp = { id: "r-sum" };
    const more = {};
    const name = { value: "Soup", style: {}, dataset: { name: "0" } };
    const nutrition = { k: 130, p: 8, f: 6, c: 12 };
    const fields = Object.keys(nutrition).map(k => ({ value: String(nutrition[k]), dataset: { foodMacro: k } }));
    const panel = {};
    const button = {}, caption = {}, error = {}, slot = { classList: { toggle() {} } };
    const pen = {};
    const elements = { "#p-res": root, "#r-sum": xp, "#r-more": more, "#re-0": panel,
      '[data-edit="0"]': pen, '[data-fix="0"]': slot, "[data-fix-go]": button, span: caption,
      "[data-fix-error]": error };
    const item = { g: 200, n: "Soup", per: Object.fromEntries(Object.entries(nutrition).map(([k,v])=>[k,v/2])) };
    const second = { g: 50, n: "Bread", per: { k: 220, p: 8, f: 2, c: 45 } };
    const add = { items: [item, second], tab: mode, recT: 1 };
    elements["#re-1"] = {};
    const beforeSecond = JSON.stringify(second.per);
    runInNewContext(macros + result + "\nrenderResults();", {
      add, addDraftSave: () => {}, I18N: { LANG: lang }, fmt: String, esc: String, tr: s => s, foodFixText: () => ({}),
      $: key => elements[key], $$: key => key === "[data-name]" ? [name] : key === "input[data-mv]" ? fields : [],
      icon: () => "", mealLine: () => "", stepperHTML: () => "", renderFoot() {}, bindSteppers() {},
      bindMealLine() {}, addBlank() {}, foodEstimateNote: () => "", requestAnimationFrame() {},
      scaleFood: (per,g) => Object.fromEntries(Object.entries(per).map(([k,v])=>[k,v*g/100])),
      foodNumber: value => Number(value.replace(",", ".")) || 0,
      syncFoodMacros: (_root, _values) => { counters.sync++; }
    });
    assert.equal((root.innerHTML.match(/placeholder="0"/g) || []).length, mode === "text" ? 8 : 0);
    for (const field of fields) {
      const k = field.dataset.foodMacro;
      field.value = "";
      field.oninput();
      assert.equal(item[k], 0);
      assert.equal(field.value, "", "Editing buffer remains empty; placeholder displays 0.");
      if (mode === "text") {
        field.onblur();
        assert.equal(field.value, "0");
      } else assert.equal(field.onblur, undefined);
      field.value = "12,5";
      field.oninput();
      field.onblur?.();
      assert.equal(item[k], 12.5);
      assert.equal(field.value, "12,5");
    }
    assert.equal(JSON.stringify(second.per), beforeSecond, "Do not change other dishes.");
    assert(counters.sync > 0);
    console.log(lang, mode, "OK");
  }
}
