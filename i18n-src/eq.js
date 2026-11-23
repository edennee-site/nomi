// сравнение ключей JS (i18n.js) и Python (canon.py) на одних и тех же текстах
global.window = {}; global.document = { documentElement: {}, body: null }; global.localStorage = { getItem: () => "en" }; global.location = { search: "" }; global.navigator = { language: "en" };
const fs = require("fs");
eval(fs.readFileSync("/home/claude/nomi/foods.js", "utf8").replace("window.FOODS", "global.window.FOODS"));
let src = fs.readFileSync("/home/claude/nomi/i18n.js", "utf8").replace("window.NOMI_I18N = {", "window.NOMI_I18N = { parse,");
eval(src);
const S = JSON.parse(fs.readFileSync("samples.json", "utf8"));
let bad = 0;
for (const [t, k] of S) { const core = t.trim().replace(/\s+/g, " "); const j = window.NOMI_I18N.parse(core).key; if (j !== k) { bad++; if (bad < 15) console.log(JSON.stringify(t), "\n  js:", j, "\n  py:", k); } }
console.log("samples", S.length, "mismatch", bad);
