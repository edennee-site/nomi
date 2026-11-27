// 2.1.270: Nomi AI отдаёт добавленный сахар (sugar, г) для фото и текста и сахар на 100 г для этикетки; поле есть в схеме ответа
import fs from "fs";
const s = fs.readFileSync(new URL("./wk.mjs", import.meta.url), "utf8"), I = [];
const ok = (n, c) => (c ? console.log("ok", n) : I.push(n));
const lines = s.split("\n");
const P = (name) => lines.find((l) => l.startsWith(`const ${name} =`)) || "";
ok("фото: просим добавленный сахар", /sugar — добавленный сахар/.test(P("PROMPT")) && /сахарозаменител/.test(P("PROMPT")));
ok("текст: просим добавленный сахар", /sugar — добавленный сахар/.test(P("PROMPT_TEXT")));
ok("этикетка: сахар на 100 г или -1", /sugar — сахара на 100 г/.test(P("PROMPT_LABEL")) && /-1/.test(P("PROMPT_LABEL")));
ok("схема: поле sugar", /sugar: \{ type: "NUMBER" \}/.test(P("SCHEMA")));
console.log("ISSUES", I.length ? I : "none");
