// Сборка tfood.js: node i18n-src/tfood_build.mjs (проверяет совпадения синонимов разных продуктов)
import fs from "fs"; import path from "path"; import { fileURLToPath } from "url";
const dir = path.dirname(fileURLToPath(import.meta.url));
const CATS = ["dish", "soup", "dough", "meat", "fish", "egg", "milk", "bread", "grain", "fruit", "veg", "nut", "sweet", "drink", "fast", "shaker"];
const rows = [], errs = [];
fs.readFileSync(path.join(dir, "tfood.txt"), "utf8").split("\n").forEach((line, n) => {
  line = line.trim(); if (!line || line.startsWith("#")) return;
  const f = line.split("|").map((x) => x.trim());
  if (f.length < 9) { errs.push(`${n + 1}: мало полей`); return; }
  const [ru, en, kk, uz, mac, g, pc, cat, ok, sug = "0", fl = "", sp = "0"] = f;
  const m = mac.split(/\s+/).map(Number);
  if (m.length !== 4 || m.some((v) => !(v >= 0))) errs.push(`${n + 1}: КБЖУ ${mac}`);
  const [k, p, fa, c] = m, est = p * 4 + c * 4 + fa * 9;
  // калории должны сходиться с БЖУ (алкоголь и клетчатка дают расхождение, для них флаг A)
  if (!fl.includes("A") && k > 20 && Math.abs(est - k) / k > 0.2) errs.push(`${n + 1}: ${ru.split(",")[0]} ккал ${k}, по БЖУ ${Math.round(est)}`);
  if (!CATS.includes(cat)) errs.push(`${n + 1}: категория ${cat}`);
  if (!(+g > 0)) errs.push(`${n + 1}: порция`);
  const nm = (x) => x.split(",").map((s) => s.trim()).filter(Boolean).join("|");
  rows.push([[nm(ru), nm(en), nm(kk), nm(uz)], k, p, fa, c, +g, +pc || 0, cat, +ok ? 1 : 0, +sug || 0, fl, +sp || 0]);
});
const code = fs.readFileSync(path.join(dir, "tfood_core.js"), "utf8").replace("__DATA__", JSON.stringify(rows));
const out = path.join(dir, "..", "tfood.js");
fs.writeFileSync(out, code);
globalThis.window = {}; (0, eval)(code);
const dup = window.TFOOD._dup();
dup.forEach((d) => errs.push(`одинаковый ключ «${d[0]}»: ${d[1]} и ${d[2]}`));
console.log(`продуктов ${rows.length}, размер ${Math.round(code.length / 1024)} КБ`);
if (errs.length) { console.log(errs.join("\n")); process.exit(1); }
