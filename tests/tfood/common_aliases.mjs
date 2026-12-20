import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
globalThis.window = {};
(0, eval)(readFileSync(new URL("../../tfood.js", import.meta.url), "utf8"));
const {match, _dup} = window.TFOOD;
const rows =
[
 ["Чёрный чай с лимоном","чай с лимоном","tea with lemon","лимонды шай","limonli choy"],
 ["Куриный суп","куриный супчик",null,null,null],
 ["Омлет с сыром","сырный омлет","cheese omelet","ірімшікті омлет","pishloqli omlet"],
 ["Омлет с грибами","грибной омлет","mushroom omelette","саңырауқұлақты омлет","qo‘ziqorinli omlet"],
 ["Омлет с помидорами","омлет с томатами","tomato omelette","қызанақты омлет","pomidorli omlet"],
 ["Овсяная каша на молоке с бананом","молочная овсянка с бананом",null,"бананды сүтті сұлы ботқасы","bananli sutli suli bo‘tqasi"],
 ["Картофельное пюре с сыром","картофельное пюре с добавлением сыра","cheesy mashed potatoes","ірімшікті картоп езбесі","pishloqli kartoshka pyuresi"],
 ["Сырники с изюмом","сырнички с изюмом","raisin syrniki","мейізді сырник","mayiz qo‘shilgan sirnik"]
]
;
let passed=0;
for (const [name,...aliases] of rows) {
  const beverage=name==="Чёрный чай с лимоном";
  for (const [i,alias] of aliases.entries()) {
    if (!alias) continue;
    const lang=["ru","en","kk","uz"][i];
    const unit = beverage ? (i===0||i===2 ? "мл" : "ml") : (i===0||i===2 ? "г" : i===3 ? "gramm" : "g");
    const got=match(alias+" 150 "+unit,lang);
    const known=match(name+" 150 "+unit,lang);
    assert.ok(known && got, alias);
    assert.equal(got.items[0].grams,150,alias);
    assert.deepEqual(got,known,alias);
    passed++;
  }
}
assert.equal(_dup().length,0);
assert.equal(match("чай с лимоном 250 мл, сахар 10 г","ru").items[1].sugar,10);
assert.equal(match("чай с лимоном 250 мл и 10 г сахара","ru").items[1].sugar,10);
const combined=match("2 яйца и чай с лимоном 250 мл","ru");
assert.deepEqual(combined.items.map(x=>[x.name,x.grams]),[["Яйцо",110],["Чёрный чай с лимоном",250]]);
for (const food of ["чай с лимоном и сахаром", "чай с лимоном и мёдом", "tea with lemon and honey", "limonli choy va asal", "лимонды шай және бал", "чай с лимоном без лимона", "сырный омлет без сыра",
  "чай с лимоном 250 мл и сироп", "сырнички с изюмом со сгущёнкой", "матча на овсяном молоке",
  "самса с тыквой", "гречка 60 г", "½ порции омлета с томатами", "сырный омлет -100 г"]) {
  assert.equal(match(food,"ru"),null,food);
}
console.log(passed,"new variants; amounts, ingredients and uncertain cases: OK");
