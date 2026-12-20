// Еда словами без нейросети: строгий разбор простых описаний («банан», «гречка 200 г», «2 яйца», «творог 5%»).
// Правило: если хоть что-то в описании не понято уверенно, возвращаем null, и описание уходит нейросети как раньше.
// Файл tfood.js собирается из этого кода и базы i18n-src/tfood.txt командой: node i18n-src/tfood_build.mjs
(function (G) {
  const D = __DATA__;
  const LANGS = ["ru", "en", "kk", "uz"];
  // ---------- нормализация ----------
  const APO = /[ʻʼ’‘`´']/g;
  function prep(s) {
    return String(s || "").toLowerCase().replace(/ё/g, "е").replace(APO, "'")
      .replace(/(\d),(\d)/g, "$1.$2").replace(/(^|\D)\.|\.(?!\d)/g, "$1 ")
      // 5 процентный, 5-процентная, 5 процентов, 5 percent, 5 foizli, 5 пайыздық → 5%
      .replace(/(\d+(?:\.\d+)?)\s*-?\s*(?:%|процент[а-я]*|percent|foiz[a-z]*|пайыз[а-яәғқңөұүһі]*)/g, " $1% ")
      .replace(/(\d)([a-zа-яәғқңөұүһі'])/g, "$1 $2").replace(/([a-zа-яәғқңөұүһі])(\d)/g, "$1 $2");
  }
  const LET = "a-zа-яәғқңөұүһі";
  const tokens = (s) => s.split(new RegExp(`[^${LET}0-9.%']+`)).map((t) => t.replace(/^[.']+|[.']+$/g, "")).filter(Boolean);
  // ---------- единицы и числа ----------
  const U = {};
  const unit = (t, ws) => ws.split(" ").forEach((w) => (U[w] = t));
  unit("g", "г гр грам грамм грамма граммов g gr gram grams gramm gramlar грамм");
  unit("kg", "кг kg кило килограмм килограмма килограммов kilo kilogram");
  unit("ml", "мл ml миллилитр миллилитра миллилитров millilitr");
  unit("l", "л l литр литра литров liter litre liters litres litr");
  unit("pc", "скуп скупа скупов scoop scoops шт штук штука штуки штучка штучки pc pcs piece pieces dona ta дана");
  unit("pc", "кусок куска кусочек кусочка кусочков кусков ломтик ломтика ломтиков slice slices bolak bo'lak кесек тілім");
  unit("cup", "стакан стакана стаканов чашка чашки чашек кружка кружки кружек cup cups glass glasses mug stakan piyola кесе");
  unit("por", "порция порции порций порцию portion portions serving servings porsiya порциясы");
  unit("x", "ложка ложки ложек ложку spoon spoons qoshiq qoshiq қасық тарелка тарелки plate tarelka bowl миска пачка пачки упаковка банка бутылка");
  const NUM = {};
  const num = (v, ws) => ws.split(" ").forEach((w) => (NUM[w] = v));
  num(1, "один одна одно одну a an one bir бір"); num(2, "два две two ikki екі"); num(3, "три three uch үш"); num(4, "четыре four to'rt төрт");
  num(5, "пять five besh бес"); num(6, "шесть six olti алты"); num(7, "семь seven yetti жеті"); num(8, "восемь eight sakkiz сегіз");
  num(9, "девять nine to'qqiz тоғыз"); num(10, "десять ten o'n он"); num(0.5, "пол половина половинка половину половинку half yarim жарты"); num(1.5, "полтора полторы");
  const SPOON = { tbsp: [["столовая", "ложка"], ["столовые", "ложки"], ["столовых", "ложек"], ["столовую", "ложку"], ["ст", "л"], ["ст", "ложка"], ["ст", "ложки"], ["tbsp"], ["tablespoon"], ["tablespoons"], ["osh", "qoshiq"]], tsp: [["чайная", "ложка"], ["чайные", "ложки"], ["чайных", "ложек"], ["чайную", "ложку"], ["ч", "л"], ["ч", "ложка"], ["ч", "ложки"], ["tsp"], ["teaspoon"], ["teaspoons"], ["choy", "qoshiq"]] };
  function mergeSpoons(T) {
    const out = [];
    for (let i = 0; i < T.length; i++) {
      let hit = null;
      for (const k in SPOON) for (const p of SPOON[k]) if (!hit && p.every((w, j) => T[i + j] === w)) hit = [k, p.length];
      if (hit) { out.push("\u0001" + hit[0]); i += hit[1] - 1; } else out.push(T[i]);
    }
    return out;
  }
  // ---------- слова названия ----------
  // способы приготовления и жирность: разные написания сводим к одному
  const ADJ = "(ый|ий|ая|яя|ое|ее|ые|ие|ой|ую|ого|его|ом|ем|ых|их|ым|им|ыми|ими|ою)";
  const CANON = [
    [new RegExp("^(от)?вар[её]?н+" + ADJ + "$"), "варен"], [new RegExp("^отварн" + ADJ + "$"), "варен"],
    [new RegExp("^(об|под)?жар[её]?н+" + ADJ + "$"), "жарен"], [new RegExp("^(за)?печ[её]н+" + ADJ + "$"), "запечен"],
    [new RegExp("^туш[её]н+" + ADJ + "$"), "тушен"], [new RegExp("^копч[её]н+" + ADJ + "$"), "копчен"], [new RegExp("^сол[её]н+" + ADJ + "$"), "солен"],
    [new RegExp("^консервирован+" + ADJ + "$"), "консерв"], [new RegExp("^обезжирен+" + ADJ + "$"), "0%"], [/^со$/, "с"],
    [/^(boiled|cooked)$/, "boiled"], [/^(grilled|roasted)$/, "grilled"],
  ];
  const RU_END = ["ями", "ами", "ого", "его", "ому", "ему", "ыми", "ими", "ых", "их", "ую", "юю", "ая", "яя", "ое", "ее", "ые", "ие", "ый", "ий", "ой", "ей", "ом", "ем", "ам", "ям", "ах", "ях", "ов", "ев", "а", "я", "ы", "и", "у", "ю", "е", "о", "ь", "й"];
  function stem(w) {
    if (/\d/.test(w)) return w;
    for (const [re, to] of CANON) if (re.test(w)) return to;
    w = w.replace(/'/g, "");
    if (/[а-яәғқңөұүһі]/.test(w)) {
      const kk = w.match(/^(.{3,}?)(лар|лер|дар|дер|тар|тер)$/); if (kk) w = kk[1];
      for (const e of RU_END) if (w.length - e.length >= 2 && w.endsWith(e)) return w.slice(0, -e.length);
      return w;
    }
    const uz = w.match(/^(.{3,}?)lar$/); if (uz) return uz[1];
    if (w.length > 4 && w.endsWith("ies")) return w.slice(0, -3) + "y";
    if (w.length > 4 && /(ches|shes|xes|sses|oes)$/.test(w)) return w.slice(0, -2);
    if (w.length > 3 && w.endsWith("s") && !w.endsWith("ss")) return w.slice(0, -1);
    return w;
  }
  const keyOf = (ws) => ws.map(stem).filter(Boolean).sort().join(" ");
  // ---------- индекс ----------
  // запись базы: [названия по языкам "имя|синоним|~общий синоним", к, б, ж, у, порция г, штука г, категория, ok, сахар на 100 г, флаги, г в столовой ложке]
  let IDX = null, DUP = [];
  function index() {
    if (IDX) return IDX;
    IDX = new Map();
    D.forEach((r, i) => r[0].forEach((names) => names.split("|").forEach((a) => {
      const gen = a.startsWith("~"), k = keyOf(tokens(prep(a.replace(/^~/, ""))));
      if (!k) return;
      const was = IDX.get(k);
      if (was && was.i !== i) DUP.push([k, D[was.i][0][0].split("|")[0], r[0][0].split("|")[0]]);
      if (!was || was.i === i) IDX.set(k, { i, gen: gen && (!was || was.gen) });
    })));
    return IDX;
  }
  // ---------- разбор ----------
  const SPLIT = /([\n;,+&]|\s(?:и|а также|and|va|hamda|және|мен|плюс|plus)\s)/;
  const SWEET_LINK = /^(?:и|and|va|hamda|және|мен)$/i;
  function parseSeg(seg) {
    let T = mergeSpoons(tokens(prep(seg))).filter((t) => t !== "of");
    if (!T.length) return null;
    const isNum = (t) => t != null && (/^\d+(\.\d+)?$/.test(t) || NUM[t] != null);
    const val = (t) => (NUM[t] != null ? NUM[t] : parseFloat(t));
    const isU = (t) => t != null && (U[t] || t[0] === "\u0001");
    const uOf = (t) => (t[0] === "\u0001" ? t.slice(1) : U[t]);
    let q = null;
    // количество в начале: «200 г гречки», «2 яйца»
    if (isNum(T[0])) {
      if (isU(T[1])) { q = { n: val(T[0]), u: uOf(T[1]) }; T = T.slice(2); } else { q = { n: val(T[0]), u: null }; T = T.slice(1); }
    } else if (isU(T[0])) { if (uOf(T[0]) === "x") return null; q = { n: 1, u: uOf(T[0]) }; T = T.slice(1); }
    // количество в конце: «гречка 200 г», «банан 2», «яйца 2 шт»
    const L = T.length;
    if (L >= 2 && isU(T[L - 1]) && isNum(T[L - 2])) { if (q) return null; q = { n: val(T[L - 2]), u: uOf(T[L - 1]) }; T = T.slice(0, -2); }
    else if (L >= 1 && /^\d+(\.\d+)?$/.test(T[L - 1])) { if (q) return null; q = { n: val(T[L - 1]), u: null }; T = T.slice(0, -1); }
    if (!T.length) return null;
    // в названии не должно остаться чисел и единиц: значит, фраза сложнее, чем мы понимаем
    if (T.some((t) => /^\d+(\.\d+)?$/.test(t) || U[t] || t[0] === "\u0001" || NUM[t] != null)) return null;
    const hit = index().get(keyOf(T));
    if (!hit) return null;
    const r = D[hit.i], [, k, p, f, c, gDef, pc, cat, ok, sug, fl, sp] = r;
    let g;
    if (!q) g = gDef;
    else {
      const n = q.n; if (!(n > 0)) return null;
      const u = q.u, liq = fl.includes("L");
      if (u === "g") g = n; else if (u === "kg") g = n * 1000;
      else if (u === "ml") { if (!liq) return null; g = n; } else if (u === "l") { if (!liq) return null; g = n * 1000; }
      else if (u === "cup") { if (!liq) return null; g = n * 250; }
      else if (u === "pc") { if (!pc) return null; g = n * pc; }
      else if (u === "por") g = n * gDef;
      else if (u === "tbsp" || u === "tsp") { if (!sp) return null; g = n * (u === "tbsp" ? sp : sp / 3); }
      else if (u === "x") return null;
      else if (u === null) {
        if (pc && n <= 20 && Number.isInteger(n * 2)) g = n * pc;
        else if (n >= 20) g = n;
        else return null;
      } else return null;
      // «гречка 60 г» без слова «варёная»: может быть сухая крупа, лучше спросить нейросеть
      if (fl.includes("D") && hit.gen && (u === "g" || u === "kg" || (u === null && n >= 20)) && g < 90) return null;
    }
    if (!(g >= 1) || g > (fl.includes("L") ? 3000 : 2000)) return null;
    return { i: hit.i, g: Math.round(g), measured: !!q };
  }
  function match(text, lang) {
    const raw = String(text || "").trim();
    // Не терять знак или знак дроби при разбиении на слова: сомнительный вес отдаём нейросети.
    if (/[¼-¾⅐-⅟⁄]/u.test(raw) || /(?:^|[^\d])[-−]\s*(?=\d|\.\d)/u.test(raw)) return null;
    const s = raw.replace(/(\d),(\d)/g, "$1.$2").replace(/(^|[^\d])\.(?=\d)/g, (_, lead) => lead + "0.");
    if (s.length < 2 || s.length > 300) return null;
    const segs = [], pieces = s.split(SPLIT);
    for (let i = 0; i < pieces.length; i += 2) {
      const part = pieces[i].trim();
      if (part) segs.push([part, (pieces[i - 1] || "").trim()]);
    }
    if (!segs.length || segs.length > 12) return null;
    const li = Math.max(0, LANGS.indexOf(lang));
    const out = [];
    let prev = "";
    for (const [seg, link] of segs) {
      const m = parseSeg(seg); if (!m) return null;
      const r = D[m.i], g = m.g, x = g / 100, r1 = (v) => Math.round(v * 10) / 10;
      const food = r[0][0].split("|")[0];
      // «Чай с лимоном и мёдом» не означает отдельную стандартную порцию мёда.
      // Для связанной добавки нужен размер, а для перечисления сохраняем обычные порции.
      if (prev === "Чёрный чай с лимоном" && !m.measured && SWEET_LINK.test(link) &&
          (food === "Сахар" || food === "Мёд")) return null;
      prev = food;
      out.push({ name: (r[0][li] || r[0][0]).split("|")[0].replace(/^~/, "").replace(/(\d)\.(\d)/g, li === 1 ? "$1.$2" : "$1,$2"), category: r[7], grams: g, kcal: Math.round(r[1] * x), protein: r1(r[2] * x), fat: r1(r[3] * x), carbs: r1(r[4] * x), sugar: r1(r[9] * x), ok: !!r[8] });
    }
    return { items: out };
  }
  G.TFOOD = { match, size: D.length, _dup: () => (index(), DUP), _key: (s) => keyOf(tokens(prep(s))), _parse: parseSeg };
})(typeof window !== "undefined" ? window : globalThis);
