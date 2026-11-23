/* Nomi — языки интерфейса. Приложение пишет тексты по-русски, а этот модуль на лету переводит
   всё, что появляется на экране, на язык пользователя (en, kk, uz). Числа и даты в тексте
   заменяются на {0}, {1}… и подставляются обратно; переводы лежат в window.NOMI_DICT. */
(function () {
  "use strict";
  const CY = /[А-Яа-яЁё]/;
  const tg = window.Telegram && window.Telegram.WebApp;
  const LANGS = ["ru", "en", "kk", "uz"];
  // язык Telegram → язык Nomi: русскоязычные соседи получают русский, остальные английский
  function auto() {
    let c = "";
    try { c = (tg && tg.initDataUnsafe && tg.initDataUnsafe.user && tg.initDataUnsafe.user.language_code) || navigator.language || ""; } catch (e) {}
    c = String(c).slice(0, 2).toLowerCase();
    if (c === "kk" || c === "uz" || c === "en") return c;
    if (["ru", "be", "uk", "ky", "tg", "tt", "ba", "hy", "az", "ka", "tk", "mn"].includes(c)) return "ru";
    return c ? "en" : "ru";
  }
  let pref = "auto";
  try { pref = localStorage.getItem("nomi-lang") || "auto"; } catch (e) {}
  try { const q = location.search.match(/[?&]lang=(ru|en|kk|uz)/); if (q) pref = q[1]; } catch (e) {}
  const LANG = LANGS.includes(pref) ? pref : auto();
  document.documentElement.lang = LANG;

  // ---- даты: приложение пишет «23 ноября», «23 ноя», «Ноябрь 2026» ----
  const RU_G = ["января", "февраля", "марта", "апреля", "мая", "июня", "июля", "августа", "сентября", "октября", "ноября", "декабря"];
  const RU_S = ["янв", "фев", "мар", "апр", "мая", "июн", "июл", "авг", "сен", "окт", "ноя", "дек"];
  const RU_N = ["январь", "февраль", "март", "апрель", "май", "июнь", "июль", "август", "сентябрь", "октябрь", "ноябрь", "декабрь"];
  const MON = {
    en: ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"],
    kk: ["қаңтар", "ақпан", "наурыз", "сәуір", "мамыр", "маусым", "шілде", "тамыз", "қыркүйек", "қазан", "қараша", "желтоқсан"],
    uz: ["yanvar", "fevral", "mart", "aprel", "may", "iyun", "iyul", "avgust", "sentyabr", "oktyabr", "noyabr", "dekabr"],
  };
  const SHORT = {
    en: ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"],
    kk: ["қаң", "ақп", "нау", "сәу", "мам", "мау", "шіл", "там", "қыр", "қаз", "қар", "жел"],
    uz: ["yan", "fev", "mar", "apr", "may", "iyn", "iyl", "avg", "sen", "okt", "noy", "dek"],
  };
  const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
  function dateOut(kind, d, m, y) {
    const L = LANG;
    if (kind === "my") return L === "en" ? `${MON.en[m]} ${y}` : `${cap(MON[L][m])} ${y}`;
    if (kind === "s") return L === "en" ? `${SHORT.en[m]} ${d}` : L === "uz" ? `${d}-${SHORT.uz[m]}` : `${d} ${SHORT.kk[m]}`;
    if (L === "en") return `${MON.en[m]} ${d}${y ? ", " + y : ""}`;
    if (L === "uz") return `${y ? y + "-yil " : ""}${d}-${MON.uz[m]}`;
    return `${y ? y + " ж. " : ""}${d} ${MON.kk[m]}`;
  }
  const NUM = "\\d+(?:[\\s\\u00a0\\u202f\\u2060\\u2009]+\\d{3})*(?:[.,]\\d+)?";
  const DATE_LONG = `(\\d{1,2}) (${RU_G.join("|")})(?: (\\d{4}))?(?![а-яё])`;
  const DATE_SHORT = `(\\d{1,2}) (${RU_S.join("|")})(?![а-яё])`;
  const DATE_MY = `(${RU_N.map(cap).join("|")}|${RU_N.join("|")}) (\\d{4})`;
  const TOK = new RegExp(`${DATE_LONG}|${DATE_SHORT}|${DATE_MY}|(${NUM})`, "g");

  // слова после чисел приводим к одной форме («1 день», «3 дня» → «{n} дней»), число выберет форму в переводе
  const PL = {"месячный этап": "месячных этапов", "месячных этапа": "месячных этапов", "своё блюдо": "своих блюд", "своих блюда": "своих блюд", "блюдо": "блюд", "блюда": "блюд", "возвращение": "возвращений", "возвращения": "возвращений", "год": "лет", "года": "лет", "день": "дней", "дня": "дней", "достижение": "достижений", "достижения": "достижений", "запись": "записей", "записи": "записей", "месяц": "месяцев", "месяца": "месяцев", "неделю": "недель", "недели": "недель", "неделя": "недель", "позицию": "позиций", "позиции": "позиций", "порция": "порций", "порции": "порций", "продукт": "продуктов", "продукта": "продуктов", "раза": "раз", "тренировка": "тренировок", "тренировки": "тренировок"};
  const PL_RE = new RegExp("\\{n\\} (" + Object.keys(PL).sort((x, y) => y.length - x.length).join("|") + ")(?![а-яё])", "g");
  // названия продуктов из базы внутри фраз («подойдёт творог 5%») тоже становятся подстановкой {f}
  let FRE = null;
  const foodRe = () => {
    if (FRE !== null) return FRE;
    const F = (window.FOODS || []).map((f) => f.n).filter((n) => n.length > 2).sort((a, b) => b.length - a.length);
    FRE = F.length ? new RegExp("(?<![А-Яа-яЁё])(" + F.map((n) => n.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|") + ")(?![А-Яа-яЁё])", "gi") : false;
    return FRE;
  };
  const lowerFirst = (x) => x.charAt(0).toLowerCase() + x.slice(1);
  // текст → ключ словаря и значения, которые потом подставим обратно
  function parse(text) {
    const vals = [], fr = foodRe(), foods = [];
    // сначала продукты (их заменим маркером), потом числа и даты
    if (fr) text = text.replace(fr, (m) => { if (m.length === text.trim().length) return m; foods.push(m); return "\u0001"; });
    let fi = 0;
    const key = text.replace(new RegExp(TOK.source + "|\u0001", "g"), (m, ld, lm, ly, sd, sm, myM, myY, num) => {
      if (m === "\u0001") { const name = foods[fi++], low = name.charAt(0) === name.charAt(0).toLowerCase(); const full = (window.FOODS || []).find((f) => f.n.toLowerCase() === name.toLowerCase()); const t = tr1(full ? full.n : name) || name; vals.push({ v: low ? lowerFirst(t) : t }); return "{f}"; }
      if (ld) { vals.push({ v: dateOut("l", ld, RU_G.indexOf(lm), ly) }); return "{d}"; }
      if (sd) { vals.push({ v: dateOut("s", sd, RU_S.indexOf(sm)) }); return "{d}"; }
      if (myM) { vals.push({ v: dateOut("my", 0, RU_N.indexOf(myM.toLowerCase()), myY) }); return "{d}"; }
      const n = parseFloat(num.replace(/[\s  ⁠ ]/g, "").replace(",", "."));
      vals.push({ v: LANG === "en" ? num.replace(/(\d),(\d)/, "$1.$2") : num, n });
      return "{n}";
    });
    return { key: key.replace(PL_RE, (m, w) => "{n} " + PL[w]), vals };
  }
  // {0} — значение; {0|day|days} — английское число по значению
  function fill(tpl, vals) {
    return tpl.replace(/\{(\d+)(?:\|([^|}]*)\|([^}]*))?\}/g, (m, i, one, other) => {
      const x = vals[+i]; if (!x) return "";
      if (one === undefined) return x.v;
      return x.n === 1 ? one : other;
    });
  }
  const D = () => (window.NOMI_DICT && window.NOMI_DICT[LANG]) || {};
  const miss = new Set();
  function tr1(s) {
    const d = D();
    if (d[s] !== undefined) return d[s];
    const { key, vals } = parse(s);
    // в словаре числа и даты записаны как {n}/{d}; в переводе они пронумерованы {0}, {1}…
    const t = d[key];
    if (t !== undefined) return fill(t, vals);
    return null;
  }
  function translate(text) {
    try { return translate0(text); } catch (e) { return null; } // перевод никогда не должен ломать приложение
  }
  function translate0(text) {
    if (LANG === "ru" || !text || !CY.test(text)) return null;
    const lead = text.match(/^\s*/)[0], trail = text.match(/\s*$/)[0];
    const core = text.trim().replace(/\s+/g, " ");
    let out = tr1(core);
    // длинные тексты из нескольких частей: переводим по кусочкам
    if (out == null && / · /.test(core)) { const p = core.split(" · ").map((x) => tr1(x) ?? (CY.test(x) ? null : x)); if (p.every((x) => x != null)) out = p.join(" · "); }
    if (out == null && /[.!?] /.test(core)) { const p = core.split(/(?<=[.!?]) (?=[А-ЯЁA-Z0-9«])/).map((x) => tr1(x) ?? (CY.test(x) ? null : x)); if (p.length > 1 && p.every((x) => x != null)) out = p.join(" "); }
    if (out == null && /: /.test(core)) { const i = core.indexOf(": "); const a = tr1(core.slice(0, i)), b = tr1(core.slice(i + 2)) ?? (CY.test(core.slice(i + 2)) ? null : core.slice(i + 2)); if (a != null && b != null) out = a + ": " + b; }
    if (out == null) { miss.add(parse(core).key); return null; }
    return lead + out + trail;
  }
  const AT = ["placeholder", "aria-label", "title", "alt"];
  const skip = (el) => el && el.closest && el.closest("[data-notr],textarea,script,style");
  const skipA = (el) => el && el.closest && el.closest("[data-notr]"); // подсказки в полях ввода переводим
  // уже переведённое не трогаем повторно (казахский тоже кириллица)
  const done = new WeakMap();
  function doText(n) { if (done.get(n) === n.nodeValue || skip(n.parentElement)) return; const t = translate(n.nodeValue); if (t != null && t !== n.nodeValue) { n.nodeValue = t; done.set(n, t); } }
  function doAttr(el, a) { if (skipA(el)) return; const v = el.getAttribute(a); const m = done.get(el); if (m && m[a] === v) return; const t = translate(v); if (t != null && t !== v) { el.setAttribute(a, t); const o = m || {}; o[a] = t; done.set(el, o); } }
  function walk(root) {
    if (!root) return;
    if (root.nodeType === 3) return doText(root);
    if (root.nodeType !== 1) return;
    AT.forEach((a) => root.hasAttribute(a) && doAttr(root, a));
    if (skip(root)) return;
    const w = document.createTreeWalker(root, 5, { acceptNode: (x) => (x.nodeType === 1 && skip(x) ? (AT.forEach((a) => x.hasAttribute(a) && doAttr(x, a)), 2) : 1) });
    let x; while ((x = w.nextNode())) { if (x.nodeType === 3) doText(x); else AT.forEach((a) => x.hasAttribute(a) && doAttr(x, a)); }
  }
  function start() {
    if (LANG === "ru") return;
    try { walk(document.body); } catch (e) {}
    if (document.title) { const t = translate(document.title); if (t) document.title = t; }
    new MutationObserver((ms) => {
      for (const m of ms) {
        if (m.type === "characterData") doText(m.target);
        else if (m.type === "attributes") doAttr(m.target, m.attributeName);
        else m.addedNodes.forEach(walk);
      }
    }).observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: AT });
    if (tg) ["showAlert", "showConfirm"].forEach((f) => { const o = tg[f]; if (o) tg[f] = function (msg, ...r) { return o.call(this, translate(msg) || msg, ...r); }; });
  }
  // переводит строку из кода (для текстов вне страницы: подсказки, сообщения Telegram)
  const t = (s) => translate(s) || s;
  window.NOMI_I18N = { LANG, pref, auto, t, start, miss, LANGS, setLang(l) { try { localStorage.setItem("nomi-lang", l); } catch (e) {} } };
})();
