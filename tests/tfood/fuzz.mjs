// Жёсткая проверка разбора: node tests/tfood/fuzz.mjs
// 1) каждый синоним каждого продукта в разных формах находит именно этот продукт;
// 2) сотни описаний, которые база понимать не должна, уходят нейросети (null);
// 3) цифры результата сходятся с базой.
import fs from "fs"; import path from "path"; import { fileURLToPath } from "url";
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
const code = fs.readFileSync(path.join(root, "tfood.js"), "utf8");
globalThis.window = {}; (0, eval)(code);
const D = JSON.parse(code.match(/const D = (\[.*?\]);\n/s)[1]);
const M = window.TFOOD.match, L = ["ru", "en", "kk", "uz"];
let bad = 0, n = 0; const err = (s) => { bad++; if (bad < 60) console.log("ОШИБКА " + s); };
const nameOf = (r, li) => (r[0][li] || r[0][0]).split("|")[0].replace(/^~/, "").replace(/(\d)\.(\d)/g, li === 1 ? "$1.$2" : "$1,$2");
// 1
D.forEach((r, i) => r[0].forEach((names, li) => names.split("|").forEach((a0) => {
  const gen = a0.startsWith("~"), a = a0.replace(/^~/, ""), D_ = r[10].includes("D");
  const forms = [[a, r[5]], [a + " 150 г", 150], ["150 g " + a, 150], [a + " 300г", 300]];
  if (r[6]) forms.push(["2 " + a, r[6] * 2], [a + " 3 шт", r[6] * 3]);
  if (r[10].includes("L")) forms.push([a + " 200 мл", 200], ["стакан " + a, 250]);
  for (const [t, g] of forms) {
    n++;
    const res = M(t, L[li]); const exp = D_ && gen && g < 90 ? null : g;
    if (exp === null) { if (res) err(`«${t}» должно уйти нейросети`); continue; }
    if (!res || res.items.length !== 1) { err(`«${t}» не найдено (${nameOf(r, 0)})`); continue; }
    const x = res.items[0];
    if (x.name !== nameOf(r, li)) err(`«${t}» → ${x.name}, ждали ${nameOf(r, li)}`);
    if (Math.abs(x.grams - Math.round(g)) > 0) err(`«${t}» граммы ${x.grams}, ждали ${g}`);
    if (Math.abs(x.kcal - Math.round(r[1] * x.grams / 100)) > 1) err(`«${t}» ккал ${x.kcal}`);
  }
})));
// 2: должно уйти нейросети
const AI = `курица|мясо|рыба|суп|салат|каша|масло|йогурт|колбаса|сок яблочный свежевыжатый|котлета с пюре|плов с салатом|гречка с котлетой|макароны с сыром|творог со сметаной|творог с бананом|овсянка с бананом|кофе 3 в 1|бутерброд|сэндвич|ролл с лососем|салат из свежих овощей|фрукты|овощи|ягоды с творогом|омлет из 3 яиц|яичница из двух яиц|суп-лапша домашняя|мамин борщ|обед в столовой|бизнес-ланч|завтрак|ужин|перекус|что-то сладкое|немного орехов|горсть орехов|чуть-чуть сыра|много воды|большой банан|маленькое яблоко|средняя порция плова|тарелка супа|миска салата|пачка творога|банка тунца|бутылка колы|ложка сахара|ложка мёда|2-3 яйца|1-2 банана|банан 2 шт 240 г|200 г гречки 100 г курицы|гречка 200 г курица|курица 150|свинина|говядина|баранина|фарш|рыба жареная|рыба запечённая|салат цезарь без соуса|пицца пепперони|бургер двойной|картошка с грибами|грибной соус|соус|подлива|гарнир|котлеты с макаронами|плов 2 тарелки|кола 2 бутылки|пиво 2 бутылки|кофе латте с сиропом|чай с лимоном и мёдом|молоко с мёдом|кефир с отрубями|творожок агуша|йогурт danone|протеин с бананом|овсянка с ягодами и мёдом|я съел банан|съела яблоко|выпил кофе|на завтрак овсянка|в обед плов|вечером кефир|banana smoothie bowl|chicken|meat|fish|soup|salad|steak with fries|pasta with sauce|rice and chicken curry|bowl of cereal|cup of soup|handful of nuts|big apple|tovuq|go'sht|baliq|sho'rva|salat|qovurilgan tovuq go'shti|тауық|ет|балық|көже|бір тарелка палау|колбаса варёная 3 куска хлеба|2 банана и 3 яблока по 100 г|яйца 2 шт по 60 г|вареники|творожок|тушёная|варёная|жареное|копчёное`.split("|");
for (const t of AI) for (const l of L) { n++; const r = M(t, l); if (r) err(`«${t}» [${l}] должно уйти нейросети, а нашлось ${r.items.map((x) => x.name).join(", ")}`); }
console.log(`проверок ${n}, ошибок ${bad}`); console.log(bad ? "ISSUES " + bad : "ISSUES none");
// 3: случайные списки из 2–5 продуктов с разными разделителями и количествами
let seed = 7; const rnd = (k) => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed % k; };
const SEP = [", ", " и ", "\n", "; ", " + ", ",", " and ", " va ", " және "];
let multi = 0;
for (let k = 0; k < 4000; k++) {
  const li = rnd(4), cnt = 2 + rnd(4), parts = [], exp = [];
  for (let j = 0; j < cnt; j++) {
    const i = rnd(D.length), r = D[i], al = r[0][rnd(4)].split("|"), a0 = al[rnd(al.length)], a = a0.replace(/^~/, "");
    if (/\s(и|and|va|және)\s/.test(" " + a + " ")) { j--; continue; }
    const mode = rnd(3); let t = a, g = r[5];
    if (mode === 1) { g = 100 + rnd(300); t = a + " " + g + " г"; } else if (mode === 2 && r[6]) { const c = 1 + rnd(4); g = c * r[6]; t = c + " " + a; }
    if (r[10].includes("D") && a0.startsWith("~") && g < 90) { j--; continue; }
    parts.push(t); exp.push(i + ":" + Math.round(g));
  }
  const text = parts.join(SEP[rnd(SEP.length)]); n++; multi++;
  const res = M(text, L[li]);
  if (!res) { err(`список «${text}» не разобран`); continue; }
  const got = res.items.map((x) => { const i = D.findIndex((r) => r[0].some((nm, l) => nameOf(r, l) === x.name)); return i + ":" + x.grams; });
  // название может совпадать у разных языков, сверяем по граммам и числу позиций
  if (res.items.length !== exp.length || res.items.some((x, j) => x.grams !== +exp[j].split(":")[1])) err(`список «${text}» → ${JSON.stringify(res.items.map((x) => x.name + ":" + x.grams))}`);
}
console.log(`списков ${multi}`); console.log(bad ? "ISSUES " + bad : "ISSUES none");
