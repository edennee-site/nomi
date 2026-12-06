// Проверка самой базы: node tests/tfood/data.mjs
import fs from "fs"; import path from "path"; import { fileURLToPath } from "url";
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
const code = fs.readFileSync(path.join(root, "tfood.js"), "utf8");
const D = JSON.parse(code.match(/const D = (\[.*?\]);\n/s)[1]);
let bad = 0; const err = (s) => { bad++; console.log("ОШИБКА " + s); };
const nm = (r, l) => r[0][l].split("|")[0];
const seen = [new Set(), new Set(), new Set(), new Set()];
D.forEach((r) => {
  const [names, k, p, f, c, g, pc, cat, ok, sug, fl, sp] = r, ru = nm(r, 0);
  if (/[а-яё]/i.test(r[0][1])) err(`${ru}: кириллица в английском «${r[0][1]}»`);
  if (/[а-яёәғқңөұүһі]/i.test(r[0][3])) err(`${ru}: кириллица в узбекском «${r[0][3]}»`);
  if (/[a-z]/i.test(r[0][2].replace(/coca-cola/g, ""))) err(`${ru}: латиница в казахском «${r[0][2]}»`);
  for (let l = 0; l < 4; l++) { const n = nm(r, l).replace(/^~/, "").toLowerCase(); if (seen[l].has(n)) err(`повтор названия «${n}» (${l})`); seen[l].add(n); if (!n) err(`${ru}: пустое название ${l}`); }
  if (k > 900 || p > 100 || f > 100 || c > 100 || p + f + c > 101) err(`${ru}: невозможные числа на 100 г`);
  const portion = (k * g) / 100; if (portion > 1100) err(`${ru}: порция ${g} г = ${Math.round(portion)} ккал, слишком много`);
  if (sug > c + 0.5) err(`${ru}: сахара больше углеводов`);
  if (sug >= 8 && ok) err(`${ru}: сладкое помечено как можно советовать`);
  if (["drink"].includes(cat) && !fl.includes("L")) err(`${ru}: напиток без флага L`);
  if (pc && (pc < 1 || pc > 400)) err(`${ru}: вес штуки ${pc}`);
  if (fl.includes("D") && !r[0].some((n) => n.includes("~"))) err(`${ru}: флаг D без общего названия`);
});
console.log(`продуктов ${D.length}`); console.log(bad ? "ISSUES " + bad : "ISSUES none");
