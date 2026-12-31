/* Nomi — трекер калорий по фото. Telegram Mini App, без сборки. */
(function () {
  "use strict";

  // ---------- helpers ----------
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const tg = window.Telegram && window.Telegram.WebApp ? window.Telegram.WebApp : null;
  // 2.1.330: новый вид итогов месяца для всех (класс wr2 на html, стили итогов и плашки под ним)
  document.documentElement.classList.add("wr2");
  // язык: интерфейс пишется по-русски, i18n.js переводит то, что появляется на экране
  const I18N = window.NOMI_I18N || { LANG: "ru", pref: "auto", t: (x) => x, start() {}, setLang() {}, relang() {}, auto: () => "ru" };
  const tr = (x) => I18N.t(x);
  // ошибки на устройстве пользователя: снимаем заставку, чтобы не было белого экрана, и отправляем отчёт на сервер (видно в логах)
  let errN = 0;
  function reportErr(e, where) {
    try { document.documentElement.classList.remove("boot"); } catch (x) {}
    // «Script error.» без подробностей: сбой чужого скрипта (Telegram, браузер телефона), сведений о нём нет, не шлём
    if (/^Script error\.?$/.test(String((e && e.message) || e)) && !(e && e.stack)) return;
    if (errN++ > 5 || !window.NOMI_API) return;
    try { fetch(window.NOMI_API.replace(/\/$/, "") + "/log", { method: "POST", keepalive: true, headers: { "Content-Type": "application/json", "X-Init-Data": (tg && tg.initData) || "" }, body: JSON.stringify({ w: where || "", m: String((e && e.message) || e).slice(0, 300), s: String((e && e.stack) || "").slice(0, 900), v: window.NOMI_V, l: I18N.LANG, p: (tg && tg.platform) || "", ua: navigator.userAgent.slice(0, 160) }) }).catch(() => {}); } catch (x) {}
  }
  window.addEventListener("error", (ev) => reportErr(ev.error || ev.message, "window"));
  window.addEventListener("unhandledrejection", (ev) => reportErr(ev.reason, "promise"));
  I18N.start();
  // после перезагрузки (смена языка, обновление) браузер возвращает старую прокрутку: экран «Сегодня» оказывался ниже содержимого и выглядел пустым
  try { history.scrollRestoration = "manual"; } catch (e) {}
  window.scrollTo(0, 0);
  const inTg = !!(tg && tg.platform && tg.platform !== "unknown");
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (m) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[m]));
  const r0 = (n) => Math.round(n || 0);
  const r1 = (n) => Math.round((n || 0) * 10) / 10;
  const fmt = (n) => { const v = r0(n); return (v < 0 ? "−" : "") + Math.abs(v).toString().replace(/\B(?=(\d{3})+(?!\d))/g, "\u2060\u2009\u2060"); };
  const fmtS = (n) => (n > 0 ? "+" : "") + fmt(n);
  const dec = (n) => String(r1(n)).replace(".", ",");
  const macroDecimal = (n) => String(r1(n));
  // БЖУ блюда сначала приводим к той же точности, с которой пишем в дневник.
  const fmtEntryMacro = (n) => { const g = r1(n); return g > 0 && g < 1 ? macroDecimal(g) : fmt(g); };
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  const icon = (id, cls = "") => `<svg class="${cls}"><use href="#i-${id}"/></svg>`;
  // 2.1.226: микроанимации. Галочка, которая дорисовывается линией
  const CHK = `<svg class="ck" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path pathLength="1" d="m5 12.5 4.5 4.5L19 7.5"/></svg>`;
  const pad = (n) => String(n).padStart(2, "0");
  const dkey = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const fromKey = (k) => { const [y, m, d] = k.split("-").map(Number); return new Date(y, m - 1, d); };
  const todayKey = () => dkey(new Date());
  const dayIndex = (k) => Date.parse(k + "T00:00:00Z") / 864e5; // календарные дни без влияния летнего времени
  const dateKeyOK = (k) => typeof k === "string" && /^\d{4}-\d\d-\d\d$/.test(k) && dkey(fromKey(k)) === k;
  const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
  const monday = (d) => addDays(d, -((d.getDay() + 6) % 7));
  const WD = ["Вс", "Пн", "Вт", "Ср", "Чт", "Пт", "Сб"];
  const WDF = ["воскресенье", "понедельник", "вторник", "среда", "четверг", "пятница", "суббота"];
  const MON = ["января", "февраля", "марта", "апреля", "мая", "июня", "июля", "августа", "сентября", "октября", "ноября", "декабря"];
  const MONN = ["январь", "февраль", "март", "апрель", "май", "июнь", "июль", "август", "сентябрь", "октябрь", "ноябрь", "декабрь"];
  const MONS = ["янв", "фев", "мар", "апр", "мая", "июн", "июл", "авг", "сен", "окт", "ноя", "дек"];
  const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
  const plural = (n, a, b, c) => { n = Math.abs(n) % 100; const n1 = n % 10; if (n > 10 && n < 20) return c; if (n1 > 1 && n1 < 5) return b; if (n1 === 1) return a; return c; };
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const NM_Q = /[?&]nomi=1/.test(location.search); // 2.1.360: Nomi в браузере для проверки
  // ── 2.1.360 Nomi: живой маскот вместо аватарки и окно «Разбор от Nomi» (пока только аккаунт владельца) ──
  // Включение: аккаунт 7522707503; в браузере ?nomi=1; в тестах window.NOMI_MASCOT = 1 / 0.
  function nmOn() {
    if (window.NOMI_MASCOT != null) return !!window.NOMI_MASCOT;
    return true; // 2.1.367: для всех (решение владельца 05.12)
  }
  const NM = { list: [], run: false, last: 0, fed: false, uid: 0, sheetEnterUntil: 0 };
  let toastEnd = 0; // 2.1.678: когда плашка сверху начнёт уходить (для радости Nomi после еды)
  const NM_H = { t: 1, b: 0.08 }, NM_C = { t: 0.12, b: 0.12 }, NM_SL = { t: 0.3, b: -0.05 }, NM_SQ = { t: 0.45, b: 0.5 };
  const NM_PULL = { t: 0.5, b: -0.18 }; // 2.1.438: когда тянут, глаза довольной дугой
  const NM_GRR = { t: 0.22, b: 0.28 }; // 2.1.368: «зажмурился» от частых тапов
  // проба только у владельца (потом всем): ?nmlab=1 в браузере, window.NOMI_LAB в тестах
  // 2.1.425: кайма по краю без SVG-маски (на Android маска рисовалась квадратом в углу): три радиальных градиента, на вид как прежние линейный × маска
  // 2.1.393 проба «объёмный Nomi» (светотень, отсвет снизу, мягкий блик): аккаунт «А», ?nm3d=1, в тестах window.NOMI_3D. Откат: убрать V3 в nmMake.
  function nm3d() { return window.NOMI_3D !== false; } // 2.1.394 у всех
  const NM_DZ = { t: 0.26, b: 0.3 };
  // 2.1.403: сонное приоткрывание по кривой (0 закрыт, 1 приоткрыт): тяжело открыл, веки чуть опускаются; моргание вниз быстро, вверх медленнее и ниже; в конце медленно засыпает
  const NM_DZK1 = [[0, 0], [320, 1], [700, 0.88], [860, 0.05], [940, 0.05], [1220, 0.72], [1600, 0.6], [2300, 0]];
  const NM_DZK2 = [[0, 0], [320, 1], [700, 0.88], [860, 0.05], [940, 0.05], [1220, 0.72], [1500, 0.64], [1660, 0.04], [1760, 0.04], [2060, 0.5], [2400, 0.42], [3100, 0]];
  const nmDzK = (ph, n) => { const K = n > 1 ? NM_DZK2 : NM_DZK1; for (let i = 1; i < K.length; i++) if (ph <= K[i][0]) { const [a, va] = K[i - 1], [b, vb] = K[i], u = (ph - a) / (b - a), e = u * u * (3 - 2 * u); return va + (vb - va) * e; } return 0; };
  const NM_DZ_PEEK = { t: 0.11, b: 0.50 }, NM_DZ_PEEK_MS = 1445;
  const nmDzEase = (v) => { const u = Math.max(0, Math.min(1, v)); return u * u * (3 - 2 * u); };
  const nmDzStart = (m, t, peek = false) => {
    m.dzPeek = peek;
    m.dzN = peek ? 1 : Math.random() < 0.25 ? 2 : 1;
    m.dzS = t;
    m.dz = t + (peek ? NM_DZ_PEEK_MS : (m.dzN > 1 ? NM_DZK2 : NM_DZK1).slice(-1)[0][0]);
  };
  const NM_BASE = { neutral: { t: 1, b: 1, s: 1, look: 1 }, sleepy: { t: -0.24, b: 0.42, s: 0.9, look: 0.2, ly: 3 } }; // 2.1.398: сон с закрытыми глазами (дуга «︶», верх глаза ниже центра), было полуоткрыто t/b 0.42
  // эмоции: шаги [длительность мс, цели]. L/R глаза {t верх, b низ}, s размер глаз, g расстояние между глазами,
  // lx/ly взгляд, X/Y растяжение тела, A наклон тела, U подъём тела
  const NM_EMO = {
    smile: [[1400, { L: NM_H, R: NM_H, X: 1.04, Y: 0.97 }]],
    wink: [[160, { R: NM_C, A: -4 }], [650, { R: NM_C, L: NM_H, A: -5, X: 1.03 }], [200, {}]],
    wow: [[140, { s: 1.2, X: 0.95, Y: 1.07, U: -3 }], [900, { s: 1.18, Y: 1.04 }], [300, {}]],
    sus: [[300, { L: NM_SQ, R: NM_SQ, lx: -10 }], [700, { L: NM_SQ, R: NM_SQ, lx: 10 }], [400, { L: NM_SQ, R: NM_SQ, lx: 0 }]],
    think: [[400, { lx: 8, ly: -8, L: { t: 1, b: 0.75 }, R: { t: 0.8, b: 1 }, A: 4 }], [1300, { lx: 8, ly: -8, L: { t: 1, b: 0.75 }, R: { t: 0.8, b: 1 }, A: 4 }]],
    yawn: [[500, { L: NM_C, R: NM_C }], [700, { L: NM_C, R: NM_C }], /* 2.1.383: без вытягивания тела (владелец) */ [300, { L: { t: 0.5, b: 0.5 }, R: { t: 0.5, b: 0.5 } }], [300, {}]],
    look: [[250, { lx: -11, A: -3 }], [350, { lx: -11, A: -3 }], [250, { lx: 11, A: 3 }], [400, { lx: 11, A: 3 }], [300, {}]],
    shy: [[400, { L: NM_H, R: NM_H, ly: 6, lx: -5, A: -6, s: 0.95 }], [1000, { L: NM_H, R: NM_H, ly: 6, lx: -5, A: -6, s: 0.95 }]],
    brr: [[90, { A: -7, X: 1.04 }], [90, { A: 7 }], [90, { A: -6 }], [90, { A: 5 }], [90, { A: -3 }], [200, { L: NM_C, R: NM_C }], [200, {}]],
    bliss: [[300, { L: NM_SL, R: NM_SL, X: 1.05, Y: 0.95 }], [1100, { L: NM_SL, R: NM_SL, X: 1.05, Y: 0.95 }]],
    love: [[400, { s: 1.1, lx: 0, ly: 0 }], [350, { s: 1.1, L: NM_C, R: NM_C }], [500, { s: 1.1 }], [400, { s: 1.1, L: NM_H, R: NM_H }]],
    peek: [[300, { lx: -12, ly: 4, X: 0.96, A: -8, s: 1.05 }], [900, { lx: -12, ly: 4, X: 0.96, A: -8, s: 1.05 }], [300, {}]],
    giggle: [[120, { L: NM_H, R: NM_H, Y: 0.96, X: 1.03 }], [120, { L: NM_H, R: NM_H, Y: 1.02 }], [120, { L: NM_H, R: NM_H, Y: 0.96, X: 1.03 }], [120, { L: NM_H, R: NM_H, Y: 1.02 }], [120, { L: NM_H, R: NM_H, Y: 0.97 }], [500, { L: NM_H, R: NM_H }]],
    puff: [[250, { L: NM_H, R: NM_H, Y: 0.97, X: 1.02 }], [1300, { L: NM_H, R: NM_H }]],
    // 2.1.382 проба: после записи еды чуть приседает и довольно щурится
    fed: [[170, { L: NM_C, R: NM_C, Y: 0.95, X: 1.04, U: 1.5 }], [260, { L: NM_H, R: NM_H, Y: 1.03, X: 0.98, U: -1 }], [1300, { L: NM_SL, R: NM_SL, X: 1.03, Y: 0.97 }], [300, { L: NM_H, R: NM_H }]],
  };
  const NM_IDLE = Object.keys(NM_EMO).filter((k) => k !== "puff" && k !== "brr" && k !== "fed"); // сам по себе только глазами; тело двигается лишь от касания и после еды
  // Контуры глаз из утверждённого эскиза; цвет и светотень тела те же, что у обычного Номи.
  const NM_RETURN_EYES = [{"center":[34.700693233415684,51.726924019461315],"points":[[22.009,51.727],[21.899,50.466],[21.896,49.18],[21.966,47.864],[22.12,46.516],[22.531,45.222],[23.342,44.137],[24.506,43.36],[25.815,42.841],[27.08,42.441],[28.23,42.043],[29.273,41.572],[30.273,41.039],[31.286,40.471],[32.325,39.784],[33.442,38.951],[34.701,37.919],[36.166,36.853],[37.767,36.314],[39.298,36.57],[40.637,37.396],[41.781,38.48],[42.76,39.666],[43.598,40.885],[44.292,42.135],[44.866,43.384],[45.332,44.623],[45.722,45.836],[46.028,47.035],[46.238,48.227],[46.381,49.404],[46.438,50.571],[46.47,51.727],[46.418,52.881],[46.309,54.036],[46.128,55.193],[45.857,56.348],[45.496,57.497],[45.049,58.641],[44.51,59.778],[43.873,60.899],[43.117,61.982],[42.23,62.995],[41.209,63.903],[40.075,64.701],[38.834,65.352],[37.505,65.826],[36.117,66.111],[34.701,66.186],[33.293,66.023],[31.927,65.673],[30.624,65.166],[29.406,64.51],[28.284,63.732],[27.265,62.855],[26.348,61.905],[25.526,60.901],[24.819,59.836],[24.189,58.75],[23.644,57.637],[23.17,56.503],[22.782,55.342],[22.461,54.162],[22.221,52.956]],"hair":[30.606791609079853,47.32835912699814,3.4539079795538443,3.4764990519208623]},{"center":[64.94595483732554,51.68143012252039],"points":[[53.116,51.681],[53.065,50.511],[53.115,49.328],[53.222,48.125],[53.402,46.9],[53.668,45.653],[54.023,44.383],[54.48,43.092],[55.049,41.785],[55.761,40.49],[56.633,39.241],[57.654,38.038],[58.866,37.004],[60.298,36.358],[61.903,36.382],[63.515,37.151],[64.946,38.279],[66.172,39.232],[67.275,39.974],[68.303,40.615],[69.311,41.144],[70.332,41.605],[71.384,42.047],[72.529,42.441],[73.795,42.833],[75.113,43.337],[76.252,44.127],[77.02,45.228],[77.434,46.509],[77.637,47.832],[77.728,49.139],[77.746,50.421],[77.706,51.681],[77.564,52.924],[77.354,54.15],[77.049,55.353],[76.658,56.533],[76.206,57.7],[75.692,58.862],[75.081,59.999],[74.362,61.097],[73.518,62.126],[72.576,63.1],[71.527,63.994],[70.361,64.754],[69.097,65.365],[67.76,65.827],[66.367,66.112],[64.946,66.186],[63.534,66.021],[62.165,65.663],[60.864,65.137],[59.656,64.453],[58.551,63.646],[57.567,62.725],[56.7,61.73],[55.939,60.688],[55.296,59.601],[54.74,58.501],[54.288,57.378],[53.917,56.25],[53.603,55.122],[53.386,53.981],[53.224,52.836]],"hair":[60.54688114754203,46.319586258645195,3.482498378293201,3.5223646249122753]}];
  // 2.1.612: ежегодный новогодний режим по местному времени устройства.
  let nmWinterTimer=0, nrFestiveSync=null, nmNewYearWasAwake;
  const nmNewYearAwake = (d) => d.getMonth()===0 && d.getDate()===1;
  const NR_FESTIVE_COPY = {
    ru: ["Хоу Хоу Хоу! В Новый год с новыми целями! 🎄", "С Новым {year} годом!"],
    en: ["Ho ho ho! A new year, new goals! 🎄", "Happy New Year {year}!"],
    uz: ["Hou-hou-hou! Yangi yilga yangi maqsadlar bilan! 🎄", "Yangi {year}-yil muborak!"],
    kk: ["Хоу-хоу-хоу! Жаңа жылды жаңа мақсаттармен бастайық! 🎄", "Жаңа {year} жыл құтты болсын!"],
  };
  const nrFestiveCopy = () => {
    const d=new Date(), month=d.getMonth(), day=d.getDate();
    return (month===11 && day>=30 || month===0 && day<=2) ? NR_FESTIVE_COPY[I18N.LANG] || NR_FESTIVE_COPY.ru : null;
  };
  const nrFestiveYear = () => {
    const d=new Date();
    return d.getFullYear()+(d.getMonth()===11?1:0);
  };
  const nrFestiveHTML = (text) => `<span data-notr>${text}</span>`;
  function nmWinterRefresh() {
    clearTimeout(nmWinterTimer);
    nmWinterTimer=0;
    const d=new Date(), now=+d, year=d.getFullYear()-(d.getMonth()===0 && d.getDate()<8?1:0);
    const start=+new Date(year,11,25), end=+new Date(year+1,0,8), active=now>=start && now<end;
    const awake=nmNewYearAwake(d), repaint=reduced && nmNewYearWasAwake!=null && awake!==nmNewYearWasAwake;
    nmNewYearWasAwake=awake;
    let seen=false;
    for (const m of NM.list) {
      if (!m.winterUid || !m.el.isConnected) continue;
      seen=true;
      if (active && !m.winter) nmWinterMount(m,m.winterUid);
      else if (!active && m.winter) {
        m.winter.el.ownerSVGElement.style.removeProperty("transform");
        m.winter.el.remove();
        m.el.classList.remove("wr-hat");
        m.winter=null;
      }
      if (repaint) nmFrame(m,performance.now(),0);
    }
    if (nrFestiveSync) nrFestiveSync();
    const next=[start,+new Date(year,11,30),+new Date(year+1,0,1),+new Date(year+1,0,2),+new Date(year+1,0,3),end].find(at=>at>now);
    if (seen && Number.isFinite(next)) nmWinterTimer=setTimeout(nmWinterRefresh,Math.min(next-now,2147480000));
  }
  document.addEventListener("visibilitychange",()=>{if(!document.hidden)nmWinterRefresh();});
  function nmWinterMarkup(u) {
    return `<g class="nm-winter" transform="translate(50 51) scale(.71875)" aria-hidden="true" pointer-events="none"><defs><radialGradient id="nmw${u}-velvet" cx="36%" cy="36%" r="75%">
  <stop stop-color="#ff8074"/><stop offset=".40" stop-color="#f14346"/><stop offset=".76" stop-color="#ca2738"/><stop offset="1" stop-color="#a31732"/>
 </radialGradient>
 <linearGradient id="nmw${u}-foldShade" x1=".24" y1=".16" x2=".87" y2=".92">
  <stop stop-color="#bb2336" stop-opacity="0"/><stop offset=".52" stop-color="#a82035" stop-opacity=".30"/><stop offset="1" stop-color="#8a172f" stop-opacity=".59"/>
 </linearGradient>
 <linearGradient id="nmw${u}-fur" x1="0" y1="0" x2=".16" y2="1">
   <stop stop-color="#f7e8e9"/><stop offset=".25" stop-color="#fff9f5"/><stop offset=".54" stop-color="#fffefa"/><stop offset=".82" stop-color="#f0e3eb"/><stop offset="1" stop-color="#cfb7d2"/>
 </linearGradient>
 <linearGradient id="nmw${u}-furShade">
   <stop stop-color="#987292" stop-opacity=".25"/><stop offset=".20" stop-color="#a88bbb" stop-opacity="0"/><stop offset=".77" stop-color="#a88bbb" stop-opacity="0"/><stop offset="1" stop-color="#88669b" stop-opacity=".30"/>
 </linearGradient>
 <linearGradient id="nmw${u}-bodyShade" x1="0" y1="0" x2="0" y2="1">
   <stop stop-color="#73558d" stop-opacity=".44"/><stop offset="1" stop-color="#73558d" stop-opacity="0"/>
 </linearGradient>
 <radialGradient id="nmw${u}-pom" cx="35%" cy="33%" r="76%">
   <stop stop-color="#fffefa"/><stop offset=".53" stop-color="#fff6ee"/><stop offset=".83" stop-color="#ead7e5"/><stop offset="1" stop-color="#c6acce"/>
 </radialGradient>
 <clipPath id="nmw${u}-shadeRound"><circle r="64"/></clipPath></defs>
  <path clip-path="url(#nmw${u}-shadeRound)" d="M-65 -45 H65 V-18 C58 -24 40 -24 29 -24 C3 -26 -45 -27 -65 -13Z" fill="url(#nmw${u}-bodyShade)"/>
  <path data-nmw="crown" fill="url(#nmw${u}-velvet)"/>
  <path data-nmw="crownfold" fill="url(#nmw${u}-foldShade)"/>
  <path data-nmw="crease" fill="none" stroke="#ffc4b7" stroke-width="2.0" stroke-opacity=".24" stroke-linecap="round"/>
  <path d="M-63 -42 C-60 -45 -58 -46 -55 -46 Q-52 -51 -47 -50 Q-44 -54 -39 -52 Q-35 -55 -31 -54 Q-27 -57 -21 -55 Q-16 -59 -11 -56 Q-8 -58 -4 -57 Q1 -60 5 -57 Q10 -59 15 -56 Q19 -59 24 -55 Q29 -57 33 -54 Q37 -55 42 -52 Q46 -54 50 -50 Q54 -51 57 -47 Q61 -47 63 -43 Q67 -42 67 -38 Q70 -34 67 -31 Q68 -27 64 -26 Q62 -22 57 -23 Q54 -23 51 -26 Q47 -25 43 -28 Q40 -27 36 -29 Q31 -28 26 -31 Q22 -30 17 -32 Q12 -30 8 -32 Q3 -30 -2 -32 Q-7 -30 -12 -32 Q-16 -30 -21 -31 Q-26 -29 -31 -30 Q-36 -27 -40 -28 Q-44 -25 -48 -26 Q-52 -22 -57 -23 Q-62 -22 -64 -26 Q-68 -27 -67 -31 Q-70 -33 -67 -37 Q-67 -41 -63 -42Z" fill="url(#nmw${u}-fur)"/>
  <path d="M-63 -42 C-60 -45 -58 -46 -55 -46 Q-52 -51 -47 -50 Q-44 -54 -39 -52 Q-35 -55 -31 -54 Q-27 -57 -21 -55 Q-16 -59 -11 -56 Q-8 -58 -4 -57 Q1 -60 5 -57 Q10 -59 15 -56 Q19 -59 24 -55 Q29 -57 33 -54 Q37 -55 42 -52 Q46 -54 50 -50 Q54 -51 57 -47 Q61 -47 63 -43 Q67 -42 67 -38 Q70 -34 67 -31 Q68 -27 64 -26 Q62 -22 57 -23 Q54 -23 51 -26 Q47 -25 43 -28 Q40 -27 36 -29 Q31 -28 26 -31 Q22 -30 17 -32 Q12 -30 8 -32 Q3 -30 -2 -32 Q-7 -30 -12 -32 Q-16 -30 -21 -31 Q-26 -29 -31 -30 Q-36 -27 -40 -28 Q-44 -25 -48 -26 Q-52 -22 -57 -23 Q-62 -22 -64 -26 Q-68 -27 -67 -31 Q-70 -33 -67 -37 Q-67 -41 -63 -42Z" fill="url(#nmw${u}-furShade)"/>
  <path d="M-54 -42 Q-50 -45 -47 -43 M-37 -46 Q-32 -50 -28 -47 M-22 -48 Q-16 -51 -13 -49 M-8 -49 Q-2 -52 3 -50 M7 -49 Q12 -51 16 -48 M23 -48 Q27 -51 32 -47 M38 -46 Q42 -48 46 -44 M50 -41 Q54 -44 58 -40" fill="none" stroke="#fffefa" stroke-width="2.8" stroke-linecap="round" opacity=".58"/>
  <path d="M-57 -28 Q-53 -28 -51 -30 M-45 -31 Q-41 -33 -36 -32 M25 -35 Q30 -35 33 -33 M49 -30 Q53 -31 57 -28" fill="none" stroke="#b396b2" stroke-width="1.55" stroke-linecap="round" opacity=".23"/>
  <g data-nmw="ball">
    <path d="M-2 -13.6 Q1.4 -16.6 4.4 -13.7 Q8.5 -14.8 10.2 -11.3 Q14.3 -11.1 14 -7.6 Q17 -5.5 15.5 -2.3 Q17.9 .9 15.5 3.4 Q16.2 7.3 12.9 9 Q12.5 12.3 8.6 12.2 Q7.3 15.7 3 14.7 Q.6 17.2 -3 15 Q-7 16.3 -8.4 12.3 Q-12.4 12.8 -13 9.2 Q-16.9 7.8 -15.2 3.6 Q-18.2 1.1 -15.8 -2.1 Q-17.8 -5.9 -14.2 -8 Q-14.5 -11.8 -10.6 -12 Q-8.9 -15.6 -5.4 -13.7 Q-4 -15 -2 -13.6Z" fill="#7b4c6f" opacity=".14" transform="translate(.15 1.55)"/>
    <path d="M-2 -13.6 Q1.4 -16.6 4.4 -13.7 Q8.5 -14.8 10.2 -11.3 Q14.3 -11.1 14 -7.6 Q17 -5.5 15.5 -2.3 Q17.9 .9 15.5 3.4 Q16.2 7.3 12.9 9 Q12.5 12.3 8.6 12.2 Q7.3 15.7 3 14.7 Q.6 17.2 -3 15 Q-7 16.3 -8.4 12.3 Q-12.4 12.8 -13 9.2 Q-16.9 7.8 -15.2 3.6 Q-18.2 1.1 -15.8 -2.1 Q-17.8 -5.9 -14.2 -8 Q-14.5 -11.8 -10.6 -12 Q-8.9 -15.6 -5.4 -13.7 Q-4 -15 -2 -13.6Z" fill="url(#nmw${u}-pom)"/>
    <path d="M-9 -6 Q-9 -10 -5 -9 M-4 -9 Q-2 -12 1 -11 M3 -8 Q6 -10 9 -7 M-11 -1 Q-10 -5 -7 -3 M-5 2 Q-4 -2 0 -1 M3 4 Q5 1 8 2 M-8 7 Q-7 4 -4 5" fill="none" stroke="#fffdf7" stroke-width="1.9" stroke-linecap="round" opacity=".5"/>
  </g></g>`;
  }
  const nmWinterGeometry=({tilt,pom,tf})=>{
 const rotate=(x,y,f=1)=>{const r=(tilt*f)*Math.PI/180,X=x-48,Y=y+66;return [48+X*Math.cos(r)-Y*Math.sin(r),-66+X*Math.sin(r)+Y*Math.cos(r)]};
 const p=(x,y,f=1)=>rotate(x,y,f).map(v=>v.toFixed(2)).join(' ');
 const attach=rotate(72,-44);
 const a=(22+pom)*Math.PI/180, dx=10.1*Math.sin(a),dy=10.1*Math.cos(a);
 const crown=`M-62 -41 C-62 -56 -55 -72 -43 -86 C-34 -97 -18 -105 -4 -105 C10 -105 22 -101 33 -96 C47 -88 ${p(56,-80,.31)} ${p(64,-67,.62)} C${p(68,-58,.83)} ${p(75,-47)} ${p(78,-43)} C${p(81,-39)} ${p(81,-34)} ${p(75,-33)} C${p(69,-31)} ${p(66,-36)} ${p(62,-42,.77)} C${p(58,-46,.56)} ${p(53,-51,.31)} 46 -50 C47 -47 54 -43 60 -40 C36 -40 -38 -42 -62 -41Z`;
 const fold=`M14 -103 C26 -101 38 -95 ${p(49,-85,.25)} C${p(56,-78,.42)} ${p(60,-74,.51)} ${p(64,-67,.62)} C${p(68,-58,.83)} ${p(75,-47)} ${p(78,-43)} C${p(81,-39)} ${p(81,-34)} ${p(75,-33)} C${p(69,-31)} ${p(66,-36)} ${p(62,-42,.77)} C${p(58,-46,.56)} ${p(53,-51,.31)} 46 -50 C47 -47 54 -43 60 -40 L37 -46 C27 -59 36 -77 31 -88 Q25 -96 14 -103Z`;
 return {crown, fold, ball:`translate(${(attach[0]+dx).toFixed(2)} ${(attach[1]+dy).toFixed(2)}) rotate(${(tilt+pom).toFixed(2)}) scale(${(1+tf).toFixed(4)} ${(1-tf).toFixed(4)})`};
};
  function nmWinterPaint(h, tilt, pom, tf) {
    // Не переписываем SVG во время покоя: остальную анимацию Номи не задеваем.
    const key = tilt.toFixed(2) + ":" + pom.toFixed(2) + ":" + tf.toFixed(4);
    if (key === h.key) return;
    const a = nmWinterGeometry({tilt, pom, tf});
    h.crown.setAttribute("d", a.crown);
    h.crownfold.setAttribute("d", a.fold);
    h.ball.setAttribute("transform", a.ball);
    h.key = key;
  }
  function nmWinterMount(m, u) {
    const firstEye=m.eyes[0];
    if (!firstEye) return;
    firstEye.insertAdjacentHTML("beforebegin", nmWinterMarkup(u));
    const el=firstEye.previousElementSibling;
    // Шапка и Номи уменьшаются вместе. Размер кнопки и родные движения .nm-sq прежние.
    if (m.el.classList.contains("wr-story-mascot")) {
      // В живых итогах сохраняем родной поворот/жест SVG и масштаб шапки из wr-hat.
      m.el.classList.add("wr-hat");
      el.ownerSVGElement.style.removeProperty("transform");
    } else el.ownerSVGElement.style.transform="scale(.88)";
    const h=m.winter={el,tilt:0,pom:0,tv:0,pv:0,ax:0,ay:0,va:0,vu:0,key:""};
    for (const k of ["crown","crownfold","ball"]) h[k]=el.querySelector('[data-nmw="'+k+'"]');
    el.querySelector('[data-nmw="crease"]').setAttribute("d","M-47 -76 C-38 -89 -24 -98 -12 -100 Q0 -102 9 -100");
    nmWinterPaint(h,0,0,0);
  }
  function nmWinterFrame(m, dt) {
    const h=m.winter;
    if (!h || reduced || !(dt>0)) return;
    const clamp=(x,a,b)=>Math.max(a,Math.min(x,b));
    const va=m.V.A+m.vlean*.28+m.VD.x/m.size*1.5, vu=m.V.U+m.VD.y/m.size*1.5;
    const q=1-Math.exp(-42*dt);
    h.ax+=((va-h.va)/dt-h.ax)*q; h.ay+=((vu-h.vu)/dt-h.ay)*q;
    h.va=va; h.vu=vu;
    const push=clamp(-1.57*h.ax-.80*h.ay,-1370,1370);
    const pushPom=clamp(-2.45*h.ax-3.35*h.ay+push*.22,-2300,2300);
    for (let i=0;i<4;i++) {
      const t=dt/4;
      h.tv+=(push-23**2*h.tilt-1.72*23*h.tv)*t;
      h.tilt+=h.tv*t;
      if (Math.abs(h.tilt)>4.7) { h.tilt=clamp(h.tilt,-4.7,4.7); h.tv*=.25; }
      h.pv+=(pushPom-17**2*h.pom-1.58*17*h.pv)*t;
      h.pom+=h.pv*t;
      if (Math.abs(h.pom)>13) { h.pom=clamp(h.pom,-13,13); h.pv*=.25; }
    }
    const snap=(x)=>Math.abs(x)<.012?0:x;
    const tf=clamp(-h.tv*.0005,-.026,.026);
    nmWinterPaint(h,snap(h.tilt),snap(h.pom),Math.abs(tf)<.0002?0:tf);
  }
  // Фиксированные выражения для слайдов: векторные контуры глаз с макета, тело и моргание штатного Номи.
  const WR_FACE = {"wink":[["M34.41,30.71L36.35,30.71L38.81,31.37L41.65,33.10L43.53,35.02L45.08,37.41L45.99,39.53L46.64,41.65L47.15,45.10L47.02,48.67L46.51,51.59L45.86,53.58L44.18,56.76L43.27,57.95L40.75,60.27L38.81,61.33L35.96,62.00L33.63,61.86L31.30,61.07L29.36,59.88L27.87,58.48L25.93,55.83L24.64,53.05L23.86,50.13L23.60,48.01L23.60,44.56L23.86,42.58L24.64,39.66L26.06,36.61L27.49,34.62L29.36,32.83L31.56,31.51L34.41,30.71Z",46.35,[31.48,39.02,3.21]],["M68.44,38.67L73.23,38.80L74.00,39.20L74.59,40.06L74.46,41.38L73.49,42.24L69.34,42.11L65.85,42.78L62.87,44.23L61.00,45.89L64.43,45.43L66.63,45.43L69.47,45.82L72.06,46.62L74.00,47.55L75.88,48.94L76.14,50.27L75.56,51.26L74.65,51.66L73.74,51.52L71.29,50.07L67.02,49.01L63.91,49.01L61.58,49.40L58.86,50.20L56.66,51.26L55.37,51.13L54.66,50.40L54.53,48.94L55.31,47.35L57.12,44.83L58.99,42.91L61.45,41.05L63.78,39.86L66.76,38.93L68.44,38.67Z",45.45,null]],"smile":[["M34.28,30.66L37.00,30.79L38.81,31.32L40.62,32.25L43.40,34.84L44.95,37.10L46.51,41.09L47.15,45.21L46.89,49.34L46.64,50.13L46.05,50.73L45.41,51.00L44.50,50.86L40.36,48.87L36.74,47.94L34.02,47.94L31.95,48.34L25.48,51.00L24.57,50.73L23.99,50.00L23.60,48.01L23.60,44.42L24.25,40.83L25.41,37.77L27.49,34.58L29.36,32.78L31.56,31.45L34.28,30.66Z",41.31,[31.47,38.99,3.2]],["M64.43,30.66L66.11,30.66L67.92,31.05L70.38,32.25L73.03,34.58L75.10,37.77L76.27,40.96L76.91,44.55L76.91,48.40L76.27,50.40L75.68,50.86L74.39,50.86L70.51,49.00L66.37,47.94L63.91,47.94L61.32,48.47L55.37,51.00L54.33,50.73L53.88,50.13L53.36,47.74L53.36,44.95L54.01,40.96L55.43,37.37L56.99,34.98L59.38,32.65L61.71,31.32L64.43,30.66Z",41.32,[61.29,38.99,3.21]]],"wow":[["M22.22,30.71L24.16,30.84L26.10,31.37L29.07,33.23L30.94,35.15L31.97,36.74L33.53,40.19L34.43,45.10L34.43,47.48L34.04,50.53L33.27,53.18L31.85,56.23L30.81,57.69L28.42,60.01L26.10,61.33L24.16,61.86L21.19,61.86L18.99,61.20L16.92,60.01L14.66,57.82L13.11,55.57L12.08,53.31L11.17,50.13L10.91,48.14L10.91,44.56L11.30,42.05L12.33,38.73L13.76,36.08L15.63,33.76L18.08,31.90L20.02,31.11L22.22,30.71Z",46.35,[18.83,39.03,3.22]],["M51.29,30.71L53.62,30.98L55.56,31.64L58.14,33.36L59.50,34.76L60.53,36.21L61.95,39.00L62.73,41.38L63.24,44.30L63.24,48.28L62.86,50.80L61.95,53.71L60.53,56.50L59.24,58.22L57.11,60.14L55.81,60.94L52.97,61.86L50.13,61.86L48.19,61.33L45.61,59.88L43.60,57.95L42.05,55.70L40.76,52.78L40.12,50.40L39.73,47.22L39.86,44.03L40.37,41.12L41.15,38.86L42.96,35.55L44.96,33.36L46.77,32.04L48.84,31.11L51.29,30.71Z",46.35,[47.7,39.03,3.22]]]};
  const WR_WINK = {"shine":[61.28,39.02,3.21],"center":46.35};
  const WR_WINK_AT=1120, WR_WINK_REPEAT=6900, WR_WINK_CLOSE=140, WR_WINK_HOLD=185, WR_WINK_OPEN=245;
  function wrapWinkPhase(now,start) {
    const t = now - start - WR_WINK_AT;
    if(t < 0) return t;
    const f = t % WR_WINK_REPEAT;
    return f > WR_WINK_REPEAT - 400 ? f - WR_WINK_REPEAT : f;
  }
  function wrapCoverWink(now, start) {
    // Раз на обычном слайде, повтор только если задержаться на обложке.
    return nmWinkWeight(wrapWinkPhase(now,start));
  }
  function nmWinkWeight(f) {
    const release = WR_WINK_CLOSE + WR_WINK_HOLD;
    if (reduced || f < 0) return 0;
    if (f < WR_WINK_CLOSE) return nmReturnEase(f / WR_WINK_CLOSE);
    if (f < release) return 1;
    if (f < release + WR_WINK_OPEN) return 1 - nmReturnEase((f - release) / WR_WINK_OPEN);
    return 0;
  }
  // Обе дуги века соединены в одну гладкую форму, без изломов и второго штриха.
  const WR_LID_OPEN = [53.4,46.35, 53.4,37.7,58.7,30.7,65.18,30.7, 71.65,30.7,76.95,37.7,76.95,46.35,
    76.95,55,71.65,62,65.18,62, 58.7,62,53.4,55,53.4,46.35];
  const WR_LID_SHUT = [54.9,49.0, 55.0,47.15,60.3,42.8,65.05,42.8, 69.8,42.8,75.4,46.45,75.5,48.55,
    75.63,51.65,69.72,46.55,65.17,46.55, 60.42,46.55,54.76,52.05,54.9,49.0];
  function wrapWinkEye(w) {
    const p=WR_LID_OPEN.map((x,i)=>nmLerp(x,WR_LID_SHUT[i],w).toFixed(2));
    return "M"+p.slice(0,2).join(" ")+"C"+p.slice(2).join(" ")+"Z";
  }
  function wrapCoverGesture(now,start) {
    return nmWinkTilt(wrapWinkPhase(now,start));
  }
  function nmWinkTilt(f) {
    if (reduced || f<=-115 || f>=665) return null;
    const lean=nmReturnEase((f+115)/280)*(1-nmReturnEase((f-240)/425));
    // Только наклон вокруг опоры: без подъёма, смещения или растягивания.
    return 4.6*lean;
  }
  // Та же дуга закрытого века, но привязана к открытому глазу живого Номи.
  function nmWinkLocalPath(w,cx,cy,rx,ht,hb) {
    const p=WR_LID_OPEN.map((x,i)=>{
      const v=nmLerp(x,WR_LID_SHUT[i],w);
      return (i%2 ? cy + (v-46.35)*(v<46.35 ? ht : hb)/15.65 : cx + (v-65.175)*rx/11.775).toFixed(2);
    });
    return "M"+p.slice(0,2).join(" ")+"C"+p.slice(2).join(" ")+"Z";
  }
  function wrapNomiEyes(m, now) {
    const face = m.wrapFace, cover = !!m.wrapGestureSvg;
    const wink = cover ? wrapCoverWink(now,m.wrapEntered) : 0;
    const k = cover ? wrapCoverGesture(now,m.wrapEntered) : null;
    const dx = .14*m.lx, dy = .14*m.ly;
    if (cover && (k || m.wrapMoving)) {
      m.wrapMoving = !!k;
      m.wrapGestureSvg.style.transform = k ? `rotate(${k.toFixed(2)}deg)` : "";
    }
    m.eyes.forEach((g, i) => {
      const [d, y, shine] = face[i];
      const transient = cover && i === 1;
      const shape = g.querySelector(".nm-ey"), clip = g.querySelector("clipPath path");
      const h = g.querySelector(".nm-hl");
      if (transient) {
        if (g.wrapWink !== wink) {
          g.wrapWink = wink;
          const p = wrapWinkEye(wink);
          shape.setAttribute("d",p);clip.setAttribute("d",p);
          h.setAttribute("opacity",(1-nmReturnEase(wink/.75)).toFixed(2));
        }
      }
      if (!g.wrapReady) {
        if (!transient) { shape.setAttribute("d",d);clip.setAttribute("d",d); }
        const ref = transient ? WR_WINK.shine : shine, h2 = g.querySelector(".nm-hl2");
        if (ref) { h.setAttribute("cx",ref[0]);h.setAttribute("cy",ref[1]);h.setAttribute("r",ref[2]);h.setAttribute("opacity","1"); }
        else h.setAttribute("opacity","0");
        if (m.el.classList.contains("wr-m-rhythm")) shape.setAttribute("fill","#1c152f");
        if (h2) h2.setAttribute("opacity","0");
        g.wrapReady = true;
      }
      const cy = transient ? WR_WINK.center : y;
      const sy = 1 - (shine || transient ? .90 : .28) * m.blink * (transient ? 1-wink : 1) - (cover && i === 0 ? .15*wink : 0);
      g.setAttribute("transform", `translate(${dx.toFixed(2)} ${(dy+cy*(1-sy)).toFixed(2)}) scale(1 ${sy.toFixed(3)})`);
    });
  }
  function nmMake(el, size) {
    if (!el) return null;
    const u = ++NM.uid, LAB = window.NOMI_LAB !== false, V3 = nm3d(); // 2.1.381 «живее», с 2.1.384 у всех; V3 — проба объёма 2.1.393
    el.classList.add("nmi"); el.style.fontSize = size / 10 + "px";
    // Слайды итогов переиспользуют DOM: прежняя шапка и класс не переживают новый nmMake.
    if (el.classList.contains("wr-story-mascot")) el.classList.remove("wr-hat");
    el.innerHTML = `<div class="nm-sq"><svg viewBox="0 0 100 100"><defs>
      <radialGradient id="nmb${u}" cx="40%" cy="34%" r="70%"><stop offset="0" stop-color="#fff"/><stop offset=".45" stop-color="#f1edff"/><stop offset=".85" stop-color="#d9d0fc"/><stop offset="1" stop-color="#c7bbf8"/></radialGradient>
      <radialGradient id="nmr${u}" gradientUnits="userSpaceOnUse" cx="50" cy="51" r="50"><stop offset=".7" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#fff"/></radialGradient>
      <mask id="nmk${u}" maskUnits="userSpaceOnUse" x="0" y="0" width="100" height="100"><rect width="100" height="100" fill="url(#nmr${u})"/></mask>
      <linearGradient id="nmt${u}" x1="0" y1="0" x2="1" y2="1">${LAB ? `<stop offset="0" stop-color="#a7aefc" stop-opacity=".55"/><stop offset=".55" stop-color="#d4c6ff" stop-opacity=".18"/><stop offset="1" stop-color="#ffbccb" stop-opacity=".55"/>` : `<stop offset="0" stop-color="#7d88ff" stop-opacity=".9"/><stop offset=".55" stop-color="#b9a8ff" stop-opacity=".25"/><stop offset="1" stop-color="#ff8db0" stop-opacity=".8"/>`}</linearGradient>
      ${V3 ? `<radialGradient id="nms${u}" cx="36%" cy="30%" r="80%"><stop offset=".5" stop-color="#6a55d8" stop-opacity="0"/><stop offset=".82" stop-color="#6a55d8" stop-opacity=".17"/><stop offset="1" stop-color="#5440c4" stop-opacity=".38"/></radialGradient>
      <radialGradient id="nmp${u}" cx="32%" cy="22%" r="20%"><stop offset="0" stop-color="#fff" stop-opacity=".95"/><stop offset=".4" stop-color="#fff" stop-opacity=".5"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>` : ""}
      ${LAB ? `<radialGradient id="nmra${u}" gradientUnits="userSpaceOnUse" cx="53" cy="54" r="58"><stop offset=".76" stop-color="#a7aefc" stop-opacity="0"/><stop offset="1" stop-color="#a7aefc" stop-opacity=".5"/></radialGradient><radialGradient id="nmrb${u}" gradientUnits="userSpaceOnUse" cx="47" cy="48" r="58"><stop offset=".76" stop-color="#ffbccb" stop-opacity="0"/><stop offset="1" stop-color="#ffbccb" stop-opacity=".5"/></radialGradient><radialGradient id="nmrc${u}" gradientUnits="userSpaceOnUse" cx="50" cy="51" r="50"><stop offset=".7" stop-color="#d4c6ff" stop-opacity="0"/><stop offset="1" stop-color="#d4c6ff" stop-opacity=".18"/></radialGradient>` : ""}
      ${LAB ? `<radialGradient id="nme${u}" cx="38%" cy="32%" r="75%"><stop offset="0" stop-color="#3b3456"/><stop offset=".5" stop-color="#17142a"/><stop offset="1" stop-color="#0a0912"/></radialGradient>` : ""}
      </defs><path class="nm-bd" fill="url(#nmb${u})"/>${LAB ? `<path class="nm-bd" fill="url(#nmra${u})"/><path class="nm-bd" fill="url(#nmrb${u})"/><path class="nm-bd" fill="url(#nmrc${u})"/>` : `<path class="nm-bd" fill="url(#nmt${u})" mask="url(#nmk${u})"/>`}${V3 ? `<path class="nm-bd" fill="url(#nms${u})"/><path class="nm-bd" fill="url(#nmp${u})"/>` : ""}
      ${[0, 1].map((i) => `<g class="nm-eg"><clipPath id="nmc${u}_${i}"><path/></clipPath><path class="nm-ey" fill="${LAB ? `url(#nme${u})` : "#15131f"}"/><circle class="nm-hl" r="3.3" fill="#fff" clip-path="url(#nmc${u}_${i})"/>${LAB ? `<circle class="nm-hl2" r="1.5" fill="#fff" clip-path="url(#nmc${u}_${i})"/>` : ""}</g>`).join("")}</svg></div>
      <div class="nm-gl"></div><span class="nm-zs"><span class="nm-z">z</span><span class="nm-z">z</span><span class="nm-z">z</span></span>`;
    const now = performance.now();
    const m = { el, inSheet: !!el.closest("#sheet"), sq: el.querySelector(".nm-sq"), eyes: [...el.querySelectorAll(".nm-eg")], bd: [...el.querySelectorAll(".nm-bd")], ph: Math.random() * 9,
      e: [{ t: 1, b: 1 }, { t: 1, b: 1 }], s: 1, g: 1, lx: 0, ly: 0, vx: 0, vy: 0, tlx: 0, tly: 0, nextLook: now + 2500,
      B: { X: 1, Y: 1, A: 0, U: 0 }, V: { X: 0, Y: 0, A: 0, U: 0 }, D: { x: 0, y: 0 }, VD: { x: 0, y: 0 }, drag: null, size, blink: 0, blinkT: -1, nextBlink: now + 1800, dbl: false, act: null, actT: 0, nextEmo: now + 6000 + Math.random() * 4000, last: [],
      lab: LAB, gr: null, br: Math.random(), bper: 3.8, bb: 0, lean: 0, vlean: 0, sx: 0, sy2: 0, stx: 0, sty: 0, nextSac: now + 700, bdur: 220 };
    if (LAB) m.gr = el.querySelector("#nmb" + u);
    m.wrapFace = WR_FACE[el.dataset.wrapMood] || null;
    m.wrapEntered = now;
    m.curveWink = el.id === "t-ava" || el.id === "nr-m";
    if (m.curveWink) m.winkSvg = el.querySelector(".nm-sq svg");
    if (m.wrapFace && el.classList.contains("wr-m-cover")) m.wrapGestureSvg = el.querySelector(".nm-sq svg");
    if (m.wrapFace) {
      m.nextEmo = Infinity;
      if (m.gr && el.dataset.wrapMood === "smile") {
        ["#ffffff", "#f6fefd", "#deeff3", "#c2cceb"].forEach((color, i) => m.gr.children[i].setAttribute("stop-color", color));
      }
    }
    NM.list = NM.list.filter((x) => x.el !== el); NM.list.push(m);
    // Все живые Номи носят одну шапку по одному местному календарю.
    // Отдельный SVG для экспорта итогов создаётся вне DOM и не регистрируется.
    if (el.isConnected && el.matches("#t-ava, #nr-m, .nm-say-m, .nr-lt-m, .wr-story-mascot")) { m.winterUid=u; nmWinterRefresh(); }
    nmFrame(m, now, 0); // сразу правильная форма, даже без анимации
    if (!reduced && !NM.run) { NM.run = true; NM.last = performance.now(); requestAnimationFrame(nmTick); }
    return m;
  }
  // Два полных местных дня без записей. Новому дневнику эта реакция не показывается.
  const NM_RETURN = { at: -Infinity, state: null, day: "", on: false, lastTear: -Infinity, fed: "" };
  const NM_RETURN_KEY = "porsiya.v1.nmreturn";
  const nmReturnEase = (x) => { x = Math.max(0, Math.min(1, x)); return x*x*x*(x*(x*6-15)+10); };
  function nmReturnFedKey(k) { return (Number(S.ep) || 0) + ":" + (S.diaryStart || "") + ":" + k; }
  function nmReturnActive(at = performance.now(), fresh = false) {
    if (!fresh && NM_RETURN.state === S && at - NM_RETURN.at < 220) return NM_RETURN.on;
    const k = todayKey(), prev = addDays(fromKey(k), -1), y = dkey(prev), yy = dkey(addDays(prev, -1)), key = nmReturnFedKey(k);
    if (NM_RETURN.day !== key) {
      NM_RETURN.day = key; NM_RETURN.lastTear = -Infinity;
      try { NM_RETURN.fed = localStorage.getItem(NM_RETURN_KEY) || ""; } catch (e) { NM_RETURN.fed = ""; }
    }
    NM_RETURN.state = S; NM_RETURN.at = at;
    // Достаточно найти хотя бы одну более раннюю непустую дату. Два последних дня проверяем напрямую.
    return NM_RETURN.on = !!(S.onboarded && NM_RETURN.fed !== key && !dayEntries(k).length && !dayEntries(y).length && !dayEntries(yy).length &&
      Object.keys(S.days).some((d) => d < yy && dayEntries(d).length));
  }
  function nmReturnFood(k) {
    const key = nmReturnFedKey(k);
    NM_RETURN.fed = key; NM_RETURN.day = key; NM_RETURN.on = false; NM_RETURN.at = -Infinity;
    try { localStorage.setItem(NM_RETURN_KEY, key); } catch (e) {}
  }
  const NM_RETURN_GREET = {
    ru: "Я тут немного соскучился.<br>Рад, что ты снова здесь 🤍",
    en: "I missed you a little.<br>Glad you’re back 🤍",
    uz: "Seni biroz sog‘indim.<br>Qaytganingdan xursandman 🤍",
    kk: "Сені сәл сағындым.<br>Қайта келгеніңе қуаныштымын 🤍",
  };
  const NM_RETURN_HEAD = {
    ru: ["С возвращением", "Прошлые дни заполнять не нужно. Можно продолжить с сегодняшнего."],
    en: ["Welcome back", "No need to fill in past days. Just pick up from today."],
    uz: ["Yana xush kelibsan", "O‘tgan kunlarni to‘ldirish shart emas. Bugundan davom et."],
    kk: ["Қош келдің", "Өткен күндерді толтыру міндетті емес. Бүгіннен жалғастыра бер."],
  };
  const nmMood = () => {
    const now=new Date();
    return !nmNewYearAwake(now) && !dayEntries(todayKey()).length && (now.getHours() < 7 || nmDemoSleep()) ? "sleepy" : "neutral";
  };
  const nmDemoSleep = () => { try { return sessionStorage.getItem("nomi-demo") === "1" && sessionStorage.getItem("nomi-sleep") === "1"; } catch (e) { return false; } }; // демо спящего Nomi: ?demo=sleep / startapp=demo_sleep, сегодня без еды, спит в любое время // 2.1.414: спит только до 7:00 (пока нет еды), с 7:00 бодрый всегда
  function nmPick(m) { const pool = NM_IDLE.filter((k) => !m.last.includes(k)), k = pool[(Math.random() * pool.length) | 0]; m.last.push(k); if (m.last.length > 4) m.last.shift(); return k; }
  function nmPlay(m, k, body) {
    if (!m || reduced) return;
    m.act = m.lab && k === "puff" ? "fed" : k; m.actBody = !!body || k === "puff"; m.actT = performance.now(); m.blinkT = -1; m.blink = 0;
    if (k === "puff") { m.el.classList.remove("glow"); void m.el.offsetWidth; m.el.classList.add("glow"); clearTimeout(m._g); m._g = setTimeout(() => m.el.classList.remove("glow"), 2100); }
  }
  // глаз: верх и низ как половинки эллипса, точки ставятся равномерно по контуру и сглаживаются соседями, поэтому углы мягкие
  function nmEye(cx, cy, rx, ht, hb) {
    const N = 24, p = [];
    for (let i = 0; i <= N; i++) { const a = Math.PI - (i / N) * Math.PI; p.push([cx + rx * Math.cos(a), cy - ht * Math.sin(a)]); }
    for (let i = 1; i < N; i++) { const a = (i / N) * Math.PI; p.push([cx + rx * Math.cos(a), cy + hb * Math.sin(a)]); }
    const L = [0]; for (let i = 1; i <= p.length; i++) { const A = p[i - 1], B = p[i % p.length]; L.push(L[i - 1] + Math.hypot(B[0] - A[0], B[1] - A[1])); }
    const M = 64, T = L[p.length]; let q = [], j = 0;
    for (let k = 0; k < M; k++) { const d = (k / M) * T; while (L[j + 1] < d) j++; const t = (d - L[j]) / (L[j + 1] - L[j] || 1), A = p[j], B = p[(j + 1) % p.length]; q.push([A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t]); }
    for (let pass = 0; pass < 3; pass++) q = q.map((_, i) => { let x = 0, y = 0; for (let w = -2; w <= 2; w++) { const v = q[(i + w + M) % M]; x += v[0]; y += v[1]; } return [x / 5, y / 5]; });
    return "M" + q.map((v) => v[0].toFixed(2) + "," + v[1].toFixed(2)).join("L") + "Z";
  }
  function nmBlob(t, sy) {
    const N = 40, pts = [];
    for (let i = 0; i < N; i++) { const q = (i / N) * Math.PI * 2, r = 46 * (1 + 0.014 * Math.sin(3 * q + t * 0.5) + 0.008 * Math.sin(4 * q - t * 0.7 + 1.3) + 0.012 * Math.sin(2 * q + t * 0.35 + 2.1)); pts.push([50 + r * Math.cos(q) * (2 - sy), 51 + r * Math.sin(q) * sy]); }
    let d = `M${pts[0][0].toFixed(2)},${pts[0][1].toFixed(2)}`;
    for (let i = 0; i < N; i++) { const p0 = pts[(i - 1 + N) % N], p1 = pts[i], p2 = pts[(i + 1) % N], p3 = pts[(i + 2) % N]; d += `C${(p1[0] + (p2[0] - p0[0]) / 6).toFixed(2)},${(p1[1] + (p2[1] - p0[1]) / 6).toFixed(2)} ${(p2[0] - (p3[0] - p1[0]) / 6).toFixed(2)},${(p2[1] - (p3[1] - p1[1]) / 6).toFixed(2)} ${p2[0].toFixed(2)},${p2[1].toFixed(2)}`; }
    return d + "Z";
  }
  const nmLerp = (a, b, t) => a + (b - a) * t;
  const NM_RETURN_BASE = { t:.95, b:1.06, s:1, look:0, ly:1 };
  function nmReturnTear(m, now, elapsed, driftX, driftY) {
    const svg=m.sq.querySelector("svg"), ease=nmReturnEase, clamp=(x)=>Math.max(0,Math.min(1,x));
    if (!m.tearStack) {
      const ns="http://www.w3.org/2000/svg";
      const t=document.createElementNS(ns,"g");
      const id=svg.querySelector("defs radialGradient").id+"-water";
      const grad=document.createElementNS(ns,"radialGradient");
      grad.setAttribute("id",id); grad.setAttribute("cx","38%"); grad.setAttribute("cy","28%"); grad.setAttribute("r","73%");
      [["0%","#faffff",".80"],["47%","#e7f0fc",".52"],["80%","#b1c8e8",".65"],["100%","#8097c9",".9"]].forEach(([offset,col,a])=>{
        const stop=document.createElementNS(ns,"stop");
        stop.setAttribute("offset",offset); stop.setAttribute("stop-color",col);stop.setAttribute("stop-opacity",a);
        grad.append(stop);
      });
      svg.querySelector("defs").append(grad);
      const clip=document.createElementNS(ns,"clipPath"), circle=document.createElementNS(ns,"circle");
      clip.setAttribute("id",id+"-cheek");
      circle.setAttribute("cx","50");circle.setAttribute("cy","50");circle.setAttribute("r","46.05");
      clip.append(circle);svg.querySelector("defs").append(clip);
      t.setAttribute("clip-path","url(#"+id+"-cheek)");
      t.innerHTML='<path class="tear-well" d="M -4.7 -0.8 Q -1 1.15 4 -0.95 Q 1.9 1.6 0.3 1.4 Q -2 1.3 -4.7 -0.8 Z" fill="#e4e9ff"/><g class="tear-bead"><path d="M -.76 -2.81 C -.14 -3.25 .59 -2.68 1.07 -1.9 C 1.58 -1.05 2.31 -.29 2.54 .82 C 2.86 2.37 1.74 3.46 .18 3.57 C -1.54 3.67 -2.74 2.65 -2.67 1.12 C -2.61 -.37 -1.89 -1.97 -.76 -2.81 Z" fill="url(#'+id+')"/><path d="M -1.62 .58 Q -1.44 -.26 -.94 -.68" fill="none" stroke="#fff" stroke-linecap="round" stroke-width=".72" opacity=".95"/><path d="M -.05 2.98 Q 1.06 2.97 1.62 2.28" fill="none" stroke="#edf2ff" stroke-linecap="round" stroke-width=".4" opacity=".54"/></g>';
      t.style.pointerEvents="none";
      const track=document.createElementNS(ns,"g");
      Array.from(t.children).forEach(n=>track.append(n));t.append(track);m.tearTrack=track;
      svg.append(t); m.tearStack=t; m.tearBead=t.querySelector(".tear-bead"); m.tearWell=t.querySelector(".tear-well");
    }
    if (m.tearStart!=null && now-m.tearStart>2035) m.tearStart=null;
    if (m.tearStart==null && elapsed>=775 && now-NM_RETURN.lastTear>=60000 && now >= (m.tearCheck || 0)) {
      m.tearCheck = now + 460;
      const face = m.el.getBoundingClientRect(), body = $("#sh-body").getBoundingClientRect();
      if (face.width && face.bottom > Math.max(0, body.top) && face.top < Math.min(innerHeight, body.bottom)) {
        m.tearStart=now; NM_RETURN.lastTear=now;
      }
    }
    const tearTime=m.tearStart==null?0:775+(now-m.tearStart);
    const ec=NM_RETURN_EYES[1].center;
    const settleGrow=ease((tearTime-775)/460);
    const progress=clamp((tearTime-1410)/1390);
    const u=progress*progress*(.55+.45*progress), v=1-u;
    const ax=ec[0]+5.75+driftX*(1-ease(progress*3.4)), ay=ec[1]+12.05+driftY*(1-ease(progress*3.4));
    const dx=3*v*v*u*3.0+3*v*u*u*2.1-u*u*u*4.65;
    const dy=3*v*v*u*10.5+3*v*u*u*23.8+u*u*u*37.8;
    const pull=ease((tearTime-1270)/236)*(1-ease((tearTime-1590)/570));
    const qscale=1.12*settleGrow*(1.30+.11*ease(progress*3.2));
    m.tearTrack.setAttribute("transform","translate("+ax.toFixed(2)+" "+ay.toFixed(2)+")");
    m.tearStack.setAttribute("opacity",m.tearStart==null?"0":"1");
    m.tearWell.setAttribute("opacity",(.72*settleGrow*(1-ease((tearTime-1380)/260))).toFixed(3));
    m.tearWell.setAttribute("transform","rotate(7)");
    // The detached bead retains its opacity. The cheek's edge occludes it at the end.
    m.tearBead.setAttribute("opacity",tearTime>=775?"1":"0");
    m.tearBead.setAttribute("transform","translate("+(dx+.22).toFixed(2)+" "+(dy+1.54).toFixed(2)+") rotate("+(3-12*progress).toFixed(2)+") scale("+(qscale*(1-.13*pull)).toFixed(3)+" "+(qscale*(1+.34*pull+.12*progress)).toFixed(3)+")");
  }
  function nmFrame(m, now, dt) {
        const hero = m.el.id === "nr-m", host = hero || m.el.id === "t-ava";
    const missing = host && nmReturnActive(now);
    const mood = missing ? "return" : m.wrapFace ? "neutral" : nmMood(), base = missing ? NM_RETURN_BASE : NM_BASE[mood]; let tg = {};
    const ease = nmReturnEase;
    if (missing && m.returnAt == null) { m.returnAt = now; m.returnEnd = null; }
    if (!missing && m.returnAt != null && m.returnEnd == null) m.returnEnd = now;
    const blend = missing ? 1 : (!reduced && m.returnEnd != null ? 1-ease((now-m.returnEnd)/610) : 0);
    if (!blend && m.returnAt != null) m.returnAt = m.returnEnd = m.tearStart = null;
    const elapsed = m.returnAt == null ? 0 : now-m.returnAt;
    let lift = 0, quiet = 0, driftX = 0, driftY = 0;
    if (blend) {
      lift = reduced ? 1 : ease((elapsed-370)/1000);
      quiet = reduced ? 0 : ease((elapsed-2060)/850);
      const peek = reduced ? 0 : ease((elapsed-250)/390)*(1-ease((elapsed-745)/415));
      const follow = reduced ? 0 : ease((elapsed-1780)/360)*(1-ease((elapsed-2550)/510));
      driftX = blend*(-3.5*peek+2.9*follow-(1-lift)*1.3);
      driftY = blend*(2.85*peek+3.2*follow-.32*lift);
    }
    const zzz = mood === "sleepy", dz = zzz && m.dz > now; // 2.1.399: спит — на касания глазами не реагирует; после нескольких тапов еле приоткрывает глаза (dz) и снова засыпает
    if (zzz && (m.drag || m.press || dz)) { tg = dz ? { s: 0.95 } : {}; m.act = null; m.annoy = 0; }
    else if (m.drag || m.press) { const dx = m.drag ? m.drag.x : 0, dy = m.drag ? m.drag.y : 0, lx = (dx / m.size) * 40, ly = (dy / m.size) * 30;
      tg = { L: NM_PULL, R: NM_PULL, s: 1.04, lx: lx * 0.5, ly: ly * 0.5 }; m.act = null; } // 2.1.438: тянут — довольные глаза дугой «︵ ︵» (прищур владельцу не нравился)
    else if (m.annoy && now < m.annoy) { tg = { L: NM_GRR, R: NM_GRR, s: 0.98 }; m.act = null; } // много тапов подряд: зажмурился и ждёт
    else if (m.annoy) m.annoy = 0;
    else if (m.curveWink && m.act === "wink") {
      if (mood !== "neutral" || blend || now - m.actT >= 780) m.act = null;
    }
    else if (m.act) { let t = now - m.actT, done = true; for (const [d, v] of NM_EMO[m.act]) { if (t < d) { tg = v; done = false; break; } t -= d; } if (done) m.act = null; }
    if(missing && !m.press && !m.drag) {
      tg={lx:-4.0+(4.3*lift)-1.2*quiet,ly:4.0-2.9*lift+1.1*quiet,s:1};
      tg.L={t:.96,b:1.07}; tg.R={t:.93,b:1.09};
    }
    if (!reduced && !m.act && !m.drag && mood === "neutral" && now > m.nextEmo) { nmPlay(m, nmPick(m)); m.nextEmo = now + 5500 + Math.random() * 5000; }
    const livePhase = m.curveWink && m.act === "wink" && mood === "neutral" && !blend && !m.press && !m.drag && !m.annoy ? now - m.actT - 115 : Infinity;
    const liveWink = nmWinkWeight(livePhase), liveTilt = nmWinkTilt(livePhase);
    if (liveTilt || m.winkTilting) {
      m.winkTilting = !!liveTilt;
      m.winkSvg.style.rotate = liveTilt ? liveTilt.toFixed(2)+"deg" : "";
      m.winkSvg.style.transformOrigin = liveTilt ? "50% 72%" : "";
    }

    // глаза на пружинах: чуть проскакивают и мягко встают, поэтому эмоции не «плоские»
    const K = m.act || m.drag || m.press ? 240 : 140, Dm = m.act || m.drag || m.press ? 17 : 15;
    const spr = (o, k, T) => { if (!dt) { o[k] = T; return; } const vk = "v" + k; o[vk] = (o[vk] || 0) + ((T - o[k]) * K - (o[vk] || 0) * Dm) * dt; o[k] += o[vk] * dt; };
    [tg.L, tg.R].forEach((q, i) => { q = q || base; spr(m.e[i], "t", q.t); spr(m.e[i], "b", q.b); });
    let peekTilt = 0;
    if (zzz && dz) {
      const p = now - m.dzS, peek = m.dzPeek;
      const k = peek ? nmDzEase(p / 355) * (1 - 0.14 * nmDzEase((p - 410) / 215)) * (1 - nmDzEase((p - 860) / 585)) : nmDzK(p, m.dzN);
      const eye = peek ? NM_DZ_PEEK : NM_DZ;
      m.e.forEach((e, i) => {
        const w = peek && i === 0 ? 0 : k;
        e.t = nmLerp(base.t, eye.t, w); e.b = nmLerp(base.b, eye.b, w); e.vt = 0; e.vb = 0;
      });
      if (peek) {
        const look = nmDzEase((p - 210) / 310) * (1 - nmDzEase((p - 850) / 450));
        tg.lx = 3.1 * look; tg.ly = -0.4 * look; peekTilt = 1.9 * look;
      }
    }
    spr(m, "s", tg.s || base.s); spr(m, "g", tg.g || 1);
    if (dt) {
      // взгляд: чаще прямо, изредка в сторону и обратно
      if (now > m.nextLook) { const away = m.tlx || m.tly, ox = m.tlx, oy = m.tly; m.nextLook = now + (away ? 900 + Math.random() * 1400 : 3000 + Math.random() * 4000);
        if (!away && Math.random() < 0.5) { m.tlx = (Math.random() * 2 - 1) * 9 * base.look; m.tly = (Math.random() * 2 - 1) * 5 * base.look; } else { m.tlx = 0; m.tly = 0; }
        if (!m.act && !m.drag && Math.hypot(m.tlx - ox, m.tly - oy) > 12 && Math.random() < 0.45 && m.blinkT < 0) m.blinkT = now; }
      const tp = m.lab && m.tap && now < m.tap.u && !m.act && !m.drag && !m.press && mood !== "sleepy" ? m.tap : null;
      const tx = tg.lx != null ? tg.lx : tp ? tp.x : m.tlx, ty = (base.ly || 0) + (tg.ly != null ? tg.ly : tp ? tp.y : m.tly);
      const soft = tg.lx == null && !tp, gk = soft ? 34 : 70, gd = soft ? 11.4 : 12; // 2.1.428: сам по себе взгляд переводится плавно, без рывка
      m.vx += ((tx - m.lx) * gk - m.vx * gd) * dt; m.vy += ((ty - m.ly) * gk - m.vy * gd) * dt; m.lx += m.vx * dt; m.ly += m.vy * dt;
      if (m.lab) {
        // микродвижения взгляда: короткие быстрые сдвиги и остановки, как у живых глаз
        const calm = !m.act && !m.drag && !m.press && mood === "neutral";
        if (now > m.nextSac) { m.stx = calm ? (Math.random() * 2 - 1) * 0.9 : 0; m.sty = calm ? (Math.random() * 2 - 1) * 0.6 : 0; m.nextSac = now + 350 + Math.random() * 1300; }
        const q = Math.min(1, dt * 12); m.sx += (m.stx - m.sx) * q; m.sy2 += (m.sty - m.sy2) * q;
        // тело с запозданием тянется за взглядом
        m.vlean += ((m.lx - m.lean) * 38 - m.vlean * 8.5) * dt; m.lean += m.vlean * dt;
        // дыхание: медленный вдох, выдох быстрее, пауза; длина вдоха каждый раз своя
        m.br += dt / m.bper; if (m.br >= 1) { m.br -= 1; m.bper = 3.1 + Math.random() * 1.8; }
        const ez = (x) => 0.5 - 0.5 * Math.cos(Math.PI * x), pb = m.br;
        m.bb = pb < 0.44 ? ez(pb / 0.44) : pb < 0.8 ? 1 - ez((pb - 0.44) / 0.36) : 0;
      }
      for (const k of ["X", "Y", "A", "U"]) { const T = tg[k] != null && (m.actBody || m.drag) ? tg[k] : k === "X" || k === "Y" ? 1 : 0; m.V[k] += ((T - m.B[k]) * 220 - m.V[k] * 15) * dt; m.B[k] += m.V[k] * dt; }
      // резина: тело тянется за пальцем и упруго возвращается
      const dX = m.drag ? m.drag.x : 0, dY = m.drag ? m.drag.y : 0;
      m.VD.x += ((dX - m.D.x) * 260 - m.VD.x * 12) * dt; m.VD.y += ((dY - m.D.y) * 260 - m.VD.y * 12) * dt; m.D.x += m.VD.x * dt; m.D.y += m.VD.y * dt;
      const len = Math.hypot(m.D.x, m.D.y), ang = (Math.atan2(m.D.y, m.D.x) * 180) / Math.PI, st = 0.075 * (1 - Math.exp(-len / (m.size * 0.3)));
      m.P = (m.P || 0) + (((m.press ? 1 : 0) - (m.P || 0)) * (m.press ? 18 : 9)) * dt; // нажатие: тело чуть сжимается под пальцем
      m.sq.style.transform = `scale(${(1 - m.P * 0.04).toFixed(3)})` + (len > 0.3 ? ` translate(${(m.D.x * 0.36).toFixed(1)}px,${(m.D.y * 0.36).toFixed(1)}px) rotate(${ang.toFixed(1)}deg) scale(${(1 + st).toFixed(3)},${(1 / (1 + st)).toFixed(3)}) rotate(${(-ang).toFixed(1)}deg) ` : " ") + `translateY(${m.B.U.toFixed(2)}%) rotate(${(m.B.A + peekTilt).toFixed(2)}deg) scale(${m.B.X.toFixed(3)},${m.B.Y.toFixed(3)})` +
        (m.lab ? ` translate(${(m.lean * 0.16).toFixed(2)}%,${(m.blink * 0.9 - m.bb * 0.7).toFixed(2)}%) rotate(${(m.lean * 0.28).toFixed(2)}deg) scale(${(1 + m.bb * 0.007 + m.blink * 0.006).toFixed(4)},${(1 + m.bb * 0.016 - m.blink * 0.014).toFixed(4)})` : "");
      if (m.blinkT < 0 && now > m.nextBlink && !m.act && !m.drag && mood !== "sleepy") {
        const phase = m.wrapFace && m.el.classList.contains("wr-m-cover") ? wrapWinkPhase(now,m.wrapEntered) : Infinity;
        if (phase < -400 || phase >= WR_WINK_CLOSE+WR_WINK_HOLD+WR_WINK_OPEN+150) m.blinkT = now;
      } // на обложке обычное моргание не перебивает подмигивание
      if (m.blinkT >= 0) { const p = (now - m.blinkT) / (mood === "sleepy" ? 700 : m.lab ? m.bdur : 220);
        m.blink = p < 0.4 ? Math.sin((p / 0.4) * Math.PI / 2) : p < 1 ? Math.cos(((p - 0.4) / 0.6) * Math.PI / 2) : 0;
        if (p >= 1) { m.blinkT = -1; m.blink = 0; m.bdur = 160 + Math.random() * 170; if (!m.dbl && Math.random() < 0.22) { m.dbl = true; m.nextBlink = now + 120; } else { m.dbl = false; m.nextBlink = now + 2800 + Math.random() * 3200; } } }
    }
    const bt = now / 1000 + m.ph, bd = nmBlob(reduced ? 0 : bt * (mood === "sleepy" ? 0.5 : 1), reduced ? 1 : 1 + (m.lab ? 0.006 : 0.018) * Math.sin(bt * 1.6));
    if (m.gr && !reduced) { m.gr.setAttribute("cx", (40 - m.lean * 0.35).toFixed(1) + "%"); m.gr.setAttribute("cy", (34 - m.bb * 2 + m.blink * 1.5).toFixed(1) + "%"); }

    m.bd.forEach((p) => p.setAttribute("d", bd));
    const zzOn = mood === "sleepy" && !m.act && !(m.dz > now) && !reduced;
    if (zzOn !== m.zzOn) { m.zzOn = zzOn; m.el.classList.toggle("zz", zzOn); const zs = m.el.querySelector(".nm-zs"); // «z» гаснут плавно: анимация идёт ещё секунду, пока слой растворяется
      if (zs) { clearTimeout(m.zsT); if (zzOn) zs.classList.add("on"); else m.zsT = setTimeout(() => zs.classList.remove("on"), 1000); } }
    if (m.wrapFace) { wrapNomiEyes(m, now); return; }
    const o = 1 - m.blink * 0.92, f = Math.min(1, Math.abs(m.lx) / 22), rx = 12.2 * m.s * (1 - 0.2 * f), ry = 16 * m.s, gap = 15 * m.s * m.g * (1 - 0.18 * f);
    m.eyes.forEach((g, i) => {
      const cx = 50 + (i ? gap : -gap) + m.lx + (m.lab ? m.sx : 0), cy = 47 + m.ly + (m.lab ? m.sy2 : 0), near = (i ? 1 : -1) * Math.sign(m.lx) > 0 ? 1 - 0.08 * f : 1 + 0.04 * f, e = m.e[i];
      let ht = ry * e.t * near * (m.lab ? 1 - m.blink * 0.95 : o), hb = ry * e.b * near * (m.lab ? 1 - m.blink * 0.72 : o); if (ht + hb < 3) ht = 3 - hb; // в пробе глаз закрывает верхнее веко
      if (i && hero && missing && !reduced && sheetOpen) {
        const svg=m.sq.querySelector("svg");
        nmReturnTear(m, now, elapsed, driftX, driftY);
      } else if(i && m.tearStack) m.tearStack.setAttribute("opacity",0);
      if (!i && liveWink) { ht*=1-.15*liveWink; hb*=1-.15*liveWink; }
      const regularEye=i && liveWink ? nmWinkLocalPath(liveWink,cx,cy,rx*near,ht,hb) : nmEye(cx, cy, rx * near, ht, hb);
      const shape=blend ? NM_RETURN_EYES[i] : null;

      const d=blend<=0?regularEye:(() => {
        const base=regularEye.slice(1,-1).split("L").map(v=>v.split(",").map(Number));
        const points=shape.points.map(([x,y],j)=>{
          const by=shape.center[1]-1.0, u=y-by;
          // Same top- and bottom-lid weights and the same blink timer as the ordinary Nomi.
          const flatten=by+u*(1-m.blink*(u<0 ? .95 : .72));
          return [nmLerp(base[j][0],x+driftX,blend),nmLerp(base[j][1],flatten+driftY,blend)];
        });
        return "M"+points.map(v=>v.map(n=>n.toFixed(2)).join(",")).join("L")+"Z";
      })(); g.querySelector(".nm-ey").setAttribute("d", d); g.querySelector("clipPath path").setAttribute("d", d);
      const hl = g.querySelector(".nm-hl"); hl.setAttribute("cx", (cx - rx * 0.32).toFixed(2)); hl.setAttribute("cy", (cy - ht * 0.45).toFixed(2)); const ho = Math.max(0, Math.min(1, (ht + hb) / ry - 0.5)) * (i && liveWink ? 1-nmReturnEase(liveWink/.75) : 1); hl.setAttribute("opacity", ho.toFixed(2));
      if(blend>0) {
        const [x,y,rxh,ryh]=shape.hair;
        hl.setAttribute("r",nmLerp(3.3,(rxh+ryh)/2,blend).toFixed(3));
        hl.setAttribute("cx",nmLerp(cx-rx*.32,x+driftX,blend).toFixed(3));
        hl.setAttribute("cy",nmLerp(cy-ht*.45,y+driftY,blend).toFixed(3));
        hl.setAttribute("opacity",nmLerp(ho,1-Math.max(0,(m.blink-.27)/.73),blend).toFixed(3));
        if(!g.returnColor) { g.returnColor=true; g.regularFill=g.querySelector(".nm-ey").getAttribute("fill"); }
        hl.setAttribute("fill",blend>.65?"#fcf7df":"#fff");
        g.querySelector(".nm-ey").setAttribute("fill",blend>.7?"#100d16":g.regularFill);
      } else if (g.returnColor) {
        g.returnColor=false; hl.setAttribute("r","3.3"); hl.setAttribute("fill","#fff");
        g.querySelector(".nm-ey").setAttribute("fill",g.regularFill);
      }
      const h2 = m.lab && g.querySelector(".nm-hl2"); if (h2) { h2.setAttribute("cx", (cx + rx * 0.34).toFixed(2)); h2.setAttribute("cy", (cy + hb * 0.42).toFixed(2)); h2.setAttribute("opacity", (ho * 0.42 * (1-blend)).toFixed(2)); }
    });
    if (m.winter) nmWinterFrame(m, dt);
  }
  // 2.1.678: плашка сверху закрывает Nomi; радость после еды начинается, когда плашка уже уходит (чуть раньше её ухода)
  function nmToastFree(now) { const t = document.getElementById("toast"); return !t || !t.classList.contains("show") || now >= toastEnd - 200; }
  function nmTick(now) {
    NM.list = NM.list.filter((m) => m.el.isConnected);
    if (!NM.list.length || document.hidden) { NM.run = false; return; }
    const dt = Math.min(0.05, (now - NM.last) / 1000); NM.last = now;
    if (NM.fed && !sheetOpen && nmToastFree(now)) { NM.fed = false; const h = NM.list.find((m) => m.el.id === "t-ava"); if (h) nmPlay(h, "puff"); }
    // Готовый кадр уже отрисован в nmMake. Пока окно выезжает, не перерисовываем SVG
    // поверх перехода. После закрытия его содержимое остаётся в DOM, но больше не анимируется.
    if (!NM.hold && !(sheetOpen && now < NM.sheetEnterUntil)) NM.list.forEach((m) => {
      if (m.inSheet && !sheetOpen) return;
      try { nmFrame(m, now, dt); } catch (e) {}
    });
    requestAnimationFrame(nmTick);
  }
  // 2.1.382 проба: касание экрана, и Nomi коротко смотрит в ту сторону
  document.addEventListener("pointerdown", (ev) => {
    NM.list.forEach((m) => { if (!m.lab || m.el.contains(ev.target)) return; const r = m.el.getBoundingClientRect(); if (!r.width || r.bottom < 0 || r.top > innerHeight) return;
      const dx = ev.clientX - (r.left + r.width / 2), dy = ev.clientY - (r.top + r.height / 2), d = Math.hypot(dx, dy) || 1;
      m.tap = { x: (dx / d) * 9 * Math.min(1, d / 120), y: (dy / d) * 6 * Math.min(1, d / 120), u: performance.now() + 1100 }; m.nextLook = performance.now() + 1500; });
  }, { passive: true, capture: true });
  document.addEventListener("visibilitychange", () => { if (!document.hidden && NM.list.length && !NM.run && !reduced) { NM.run = true; NM.last = performance.now(); requestAnimationFrame(nmTick); } });
  // 2.1.371: реплика от Nomi (маленький живой Nomi + облачко), как вариант D из макетов
  const NM_TL = `<svg class="nm-tl" viewBox="0 0 16 17" aria-hidden="true"><path d="M16,0 L8,0 C8,7 6.5,12 2,15 C1,15.7 1.3,17 2.8,17 L16,17 Z"/></svg>`;
  const nmSay = (t) => { const L = (Array.isArray(t) ? t : [t]).filter(Boolean); // несколько облачков подряд, хвостик только у последнего, как в чате
    return `<div class="nm-say"><span class="nm-say-m"></span><div class="nm-col">${L.map((x, i) => `<div class="nm-say-b">${i === L.length - 1 ? NM_TL : ""}${x}</div>`).join("")}</div></div>`; };
  function nmSayInit() { $$(".nm-say-m").forEach((el) => { if (!el.classList.contains("nmi")) nmMake(el, 34); }); }
  function nmHeader() {
    const av = $("#t-ava"); if (!av) return;
    if (!av.classList.contains("nmi")) { av.classList.add("nm-ava"); av.setAttribute("aria-label", "Nomi"); av._ai = "nomi"; nmMake(av, 46); }
    else if (reduced) { const m = NM.list.find((x) => x.el === av); if (m && (m.returnAt != null || nmReturnActive(performance.now(), true))) nmFrame(m, performance.now(), 0); }
  }

  // ── Разбор от Nomi: итоги последних 14 дней (без сегодняшнего, поэтому весь день один и тот же), всё считается в приложении ──
  const NR_SWAP = [
    [/майонез|mayonnaise|mayonez/i, "Замени майонез сметаной", "Так салаты и блюда станут легче"],
    [/(^|[^а-яё])(кола|газировк|лимонад)|coca|cola|soda|lemonade|gazli/i, "Попробуй напитки без сахара", "Сладкие напитки дают калории, но не сытость"],
    [/(^|[^а-яё])сок([^а-яё]|$)|juice|sharbat|шырын/i, "Вместо сока лучше целый фрукт", "В нём меньше сахара и больше клетчатки"],
    [/жарен|жарен|fried|qovurilgan|қуырылған/i, "Чаще запекай, чем жарь", "Меньше масла, а вкус почти тот же"],
    [/с сахаром|with sugar|shakar bilan|қант қосылған/i, "Попробуй класть меньше сахара", "К новому вкусу привыкаешь за пару недель"],
  ];
  const reviewDay = (L, k, nk) => nk > 0 && k >= nk * 0.35 && new Set(L.map((e) => e.meal)).size >= 2;
  function nomiReview() {
    const g = manualOn() || brkOn() ? "keep" : S.plan ? S.plan.type : S.profile.goal === "lose" || S.profile.goal === "gain" ? S.profile.goal : "keep";
    const lowT = g === "lose" ? 0.8 : g === "gain" ? 0.9 : 0.85;
    const D = []; let logged = 0, part = 0, bf = 0, noMk = 0; const names = {};
    for (let i = 1; i <= 14; i++) {
      const k = dkey(addDays(new Date(), -i)), L = dayEntries(k); if (!L.length) continue; logged++;
      L.forEach((e) => { const n = String(e.n || "").toLowerCase(); if (n) names[n] = (names[n] || 0) + 1; });
      if (L.some((e) => e.meal === "breakfast")) bf++;
      const nk = dayNorm(k), nm = normFor(k), t = totals(k); if (!(nk > 0)) continue;
      if (!reviewDay(L, t.k, nk)) { part++; continue; }
      const dn = L.filter((e) => e.meal === "dinner").reduce((a, e) => a + (+e.k || 0), 0), wd = fromKey(k).getDay();
      const bp = L.filter((e) => e.meal === "breakfast").reduce((a, e) => a + (+e.p || 0), 0);
      const mk = 4 * t.p + 9 * t.f + 4 * t.c >= t.k * 0.6; if (!mk) noMk++; // 2.1.563: записи без БЖУ (только калории) не считаются нехваткой белка
      const missing = unknownMacroKcal(L), ps = proteinStatus(L, t.p, nm.p * .9, missing);
      const pr = ps === "unset" || ps === "unknown" || (!mk && !missing) ? null : t.p / nm.p;
      D.push({ k, i, r: t.k / nk, p: pr, pComplete: mk && !missing, bfKnown: !L.some((e) => e.meal === "breakfast" && kcalOnly(e)), f: !mk ? 1 : nm.f > 0 ? t.f / nm.f : 1, c: !mk ? 1 : nm.c > 0 ? t.c / nm.c : 1, sg: t.k > 0 ? sugarK(L) / t.k : 0, bp: L.some((e) => e.meal === "breakfast") ? bp : -1, dn: t.k > 0 ? dn / t.k : 0, we: wd === 0 || wd === 6 });
    }
    const F = D.length, noMac = F > 0 && noMk / F > 0.3, cnt = (fn) => D.filter(fn).length, avg = (a) => (a.length ? a.reduce((s, d) => s + d.r, 0) / a.length : 0);
    const kin = cnt((d) => Math.abs(d.r - 1) <= 0.1), ov = cnt((d) => d.r > 1.1), un = cnt((d) => d.r < lowT);
    const proDays = D.filter((d) => d.p != null), pN = proDays.length, pOk = cnt((d) => d.p >= 0.9), pLow = cnt((d) => d.p != null && d.p < 0.75), fHi = cnt((d) => d.f > 1.2), din = cnt((d) => d.dn >= 0.5);
    const hi = cnt((d) => d.r > 1.3), lo = cnt((d) => d.r < 0.65);
    const W = D.filter((d) => d.we), Wd = D.filter((d) => !d.we), weX = W.length >= 2 && Wd.length >= 4 && avg(Wd) > 0 ? avg(W) / avg(Wd) : 0;
    const wdIn = Wd.length >= 4 && Wd.filter((d) => Math.abs(d.r - 1) <= 0.1).length / Wd.length >= 0.6;
    const st = streakInfo().n, ofN = (a, b) => `${a} из ${b} дней`;
    // 2.1.397 (владелец): кто ведёт дневник дольше 2 недель, в шапке «За 2 недели …», чтобы было ясно, откуда «из 14»; новичкам как раньше
    const fk = Object.keys(S.days).filter(isLogged).sort()[0], w2 = !!fk && fk <= dkey(addDays(new Date(), -14)), hd = (x) => (w2 ? "За 2 недели " + x[0].toLowerCase() + x.slice(1) : x);
    const R = { mode: "", g, F, logged, chips: [], prob: null, act: null, goal: nrGoal(), swap: null, empty: false };
    if (F < 3) {
      R.empty = true;
      R.head = { t: nrHd(["Пока мало данных", "Записей пока маловато"]), s: "Записывай еду каждый день, и через несколько дней здесь появится разбор." };
      R.act = { t: "Начни с простого", s: "Записывай всё, что ешь, даже примерно" };
      return R;
    }
    // 2.1.557 (владелец): разбор не спорит с репликами Nomi в окнах «Белки», «Жиры», «Углеводы» (там последние 7 дней).
    // mv(k): что окно говорит сейчас: Low / High / Mixed («по-разному») / Ok (Ok, Perfect, Near, Recorded) / "" (данных в окне мало, оно не делает вывода)
    const mv = (k) => { try { const x = macroCoach(k, todayKey()).key.slice(1); return /^(Ok|Perfect|Near|Recorded)$/.test(x) ? "Ok" : /^(Low|High|Mixed)$/.test(x) ? x : ""; } catch (e) { return ""; } };
    const mP = mv("p"), mF = mv("f"), mC = mv("c"), okM = (m) => m === "Ok" || m === ""; // хвалить можно, только если окно тоже не видит проблемы
    const rIn = kin / F, rOv = ov / F, rUn = un / F, rP = pOk / F, swing = F >= 8 && hi >= 3 && lo >= 3;
    const mean = avg(D), lowEnergy = mean < 0.9;
    let mode;
    if (swing) { mode = "swing"; R.head = { t: nrHd(["Калории сильно скачут", "То густо, то пусто", "Дни очень разные"]), s: "То заметно меньше нормы, то заметно больше." }; }
    else if (rIn >= 0.7 && rP >= 0.7 && okM(mP) && !noMac) { mode = "great"; R.head = { t: w2 ? nrHd(["Отличные две недели", "Две недели как по нотам", "Очень ровные две недели", "Сильные две недели", "Ты просто молодец", "Так держать!", "Лучше и не придумаешь", "Ты отлично справляешься"]) : nrHd(["Отличное начало", "Хороший старт"]), s: "Калории и белок в норме почти каждый день." }; }
    else if (rOv >= 0.5 && mean > 1) { mode = "over"; R.head = { t: nrHd(["Калории часто выше нормы", "Калорий часто выходит больше нормы", "Многовато калорий"]), s: hd(`Выше нормы ${ofN(ov, F)}.`) }; }
    else if (rUn >= 0.5 && mean < 1) { mode = "under";
      R.head = g === "gain" ? { t: nrHd(["Калорий не хватает для набора", "Для набора еды маловато", "Норму калорий часто не добираешь"]), s: hd(`Ниже нормы ${ofN(un, F)}.`) } : g === "lose" ? { t: nrHd(["Калорий часто намного меньше нормы", "Ты ешь слишком мало", "Калорий заметно меньше нормы"]), s: hd(`Так было ${ofN(un, F)}. Слишком мало еды мешает результату.`) } : { t: nrHd(["Калорий часто меньше нормы", "Калорий часто выходит меньше нормы", "Калорий часто не хватает до нормы"]), s: hd(`Ниже нормы ${ofN(un, F)}.`) }; }
    else if (rIn >= 0.5) { mode = "good"; R.head = { t: NR_GOOD_HEAD(), s: hd(`Калории в норме ${ofN(kin, F)}.`) }; }
    else { mode = "mixed"; R.head = { t: nrHd(["Есть что улучшить", "Есть пара моментов", "Есть над чем поработать"]), s: hd(`Калории в норме ${ofN(kin, F)}.`) }; }
    // слабые места по важности: сначала полнота записей, потом причины перебора, белок, жиры
    const P = [];
    const span = fk ? Math.min(14, Math.max(1, Math.round((new Date(dkey(addDays(new Date(), -1))) - new Date(fk)) / 864e5) + 1)) : 14; // 2.1.461 (владелец): у новичка считаем с первого дня записей, а не «3 из 14»
    if (logged * 2 < span) P.push(["rare", "cal", "cal", "Записей пока немного", `Еда записана ${ofN(logged, span)}.`, "Записывай еду каждый день", "Даже примерно: так разбор будет точнее"]);
    if (logged >= 5 && part / logged >= 0.4) P.push(["part", "dish", "cal", "Похоже, записано не всё", `Неполные записи ${ofN(part, logged)}.`, "Записывай всё, даже перекусы", "Тогда разбор и советы будут точнее"]);
    if (weX >= 1.2 && avg(W) > 1.1 && g !== "gain" && mode !== "under" && !lowEnergy && !brkOn()) P.push(["we", "cal", "cal", "В выходные калорий больше", `Примерно на ${Math.round((weX - 1) * 100)}% больше, чем в будни.`, "Держи выходные ближе к будням", "Тогда вся неделя будет в норме"]);
    if (din / F >= 0.6 && g !== "gain" && (mode === "over" || mode === "mixed" || mode === "swing")) P.push(["din", "dinner", "cal", "Ужин самый плотный", `Больше половины калорий на ужин ${ofN(din, F)}.`, "Распределяй еду ровнее по дню", "Так вечером будет меньше голода"]);
    // 2.1.418 (владелец: «чтобы не увели человека куда не надо»): белок и жиры выбираются по тяжести (как часто × насколько × важность для цели),
    // а совет учитывает калории: при переборе не «добавь», а «замени»; при недоборе не «урежь», а «добавь»; на наборе при недоборе жиры не трогаем
    const cs = mode === "under" || lowEnergy ? "under" : mode === "over" || (mean > 1 && rOv >= 0.4) ? "over" : "ok";
    const sev = (bad, f, sample = D) => { const B = sample.filter(bad); return B.length && B.length / sample.length >= 0.5 ? (B.length / sample.length) * (B.reduce((a, d) => a + f(d), 0) / B.length) : 0; };
    const NUT = [
      { k: "pro", w: g === "keep" ? 1 : 1.3, s: pLow >= 2 ? sev((d) => d.p < 0.75, (d) => 0.9 - d.p, proDays) : 0 },
      { k: "fat", w: g === "lose" ? 1.2 : g === "gain" ? (cs === "under" ? 0 : 0.7) : 1, s: sev((d) => d.f > 1.2, (d) => d.f - 1.1) },
      { k: "flo", w: g === "gain" ? 1.2 : 1.1, s: sev((d) => d.f < 0.6, (d) => 0.7 - d.f) },
    ].map((x) => ({ ...x, sc: x.s * x.w })).filter((x) => x.sc > 0)
      .filter((x) => (x.k === "pro" ? mP !== "Ok" : x.k === "fat" ? mF === "High" || mF === "" : mF === "Low" || mF === "")) // окно этого макро за неделю говорит обратное
      .sort((a, b) => b.sc - a.sc);
    const proAct = cs === "over" ? ["Замени часть гарнира белковым", "Так белка больше, а калорий не прибавится"] : cs === "under" ? ["Добавляй белковое в каждый приём пищи", "Так проще добрать и белок, и калории"] : ["Добавляй больше белка в приёмы пищи", "Так белок будет в норме чаще"];
    const fatAct = cs === "under" ? ["Замени часть жирного белковым и крупами", "Калорий будет столько же, а жиров меньше"] : cs === "over" ? ["Выбирай менее жирные блюда", "Это самый простой способ снизить калории"] : ["Выбирай менее жирные блюда", "Так жиры придут в норму"];
    const floAct = cs === "over" ? ["Замени часть сладкого и гарнира орехами или рыбой", "Жиры нужны организму, в том числе для гормонов"] : cs === "under" ? ["Добавляй орехи, рыбу или масло в салаты", "Так проще добрать и жиры, и калории"] : ["Добавляй орехи, рыбу или масло в салаты", "Жиры нужны организму, в том числе для гормонов"];
    const fLo = cnt((d) => d.f < 0.6);
    const NT = {
      pro: ["pro", "protein", "pro", "Белка часто не хватает", `Белка заметно не хватало ${ofN(pLow, pN)}.`, ...proAct],
      fat: ["fat", "fat", "fat", "Жиры часто выше нормы", `Выше нормы ${ofN(fHi, F)}.` + (cs === "under" ? " Лучше заменить часть жирного, а не урезать еду." : ""), ...fatAct],
      flo: ["flo", "fat", "fat", "Жиров часто мало", `Заметно меньше нормы ${ofN(fLo, F)}.`, ...floAct],
    };
    if (NUT.length) P.push(NT[NUT[0].k]);
    // последние 2 дня: если вчера и позавчера заметно выше/ниже, говорим об этом, даже когда за 2 недели всё ровно
    const k1 = dkey(addDays(new Date(), -1)), k2 = dkey(addDays(new Date(), -2)), Y2 = D.filter((d) => d.k === k1 || d.k === k2);
    if (Y2.length === 2 && !P.some((x) => x[0] === "rare" || x[0] === "part")) {
      const RP = [];
      if (Y2.every((d) => d.f > 1.2) && fHi / F < 0.5 && cs !== "under") RP.push(["rfat", "fat", "fat", "Последние дни жиры выше нормы", "Вчера и позавчера заметно больше нормы. Ближайшие дни лучше не\u00a0перебирать.", "Выбирай менее жирные блюда", "Так жиры быстро вернутся в норму"]);
      if (g !== "gain" && Y2.every((d) => d.r > 1.15) && mode !== "over" && mode !== "swing" && mode !== "under" && !P.some((x) => x[0] === "we")) RP.push(["rkcal", "flame", "cal", "Последние дни калорий больше нормы", "Вчера и позавчера заметно больше нормы. Ближайшие дни лучше не\u00a0перебирать.", "Держись ближе к норме", "Пара спокойных дней, и всё выровняется"]);
      if (Y2.every((d) => d.p != null && d.p < 0.75) && pLow / pN < 0.5) RP.push(["rpro", "protein", "pro", "Последние дни мало белка", "Вчера и позавчера заметно меньше нормы. Ближайшие дни лучше добрать.", ...(cs === "over" ? proAct : ["Добавляй больше белка в приёмы пищи", "Так белок быстро вернётся в норму"])]);
      if (g === "gain" && Y2.every((d) => d.r < 0.85) && mode !== "under") RP.push(["rlow", "flame", "cal", "Последние дни калорий мало", "Вчера и позавчера заметно меньше нормы. Ближайшие дни лучше добрать.", "Добирай норму каждый день", "Для набора это самое важное"]);
      P.unshift(...RP.slice(0, 1));
    }
    const pr = mode === "swing" ? P.find((x) => x[0] === "rare" || x[0] === "part") : P[0]; // при скачках главное — скачки, остальное не путаем
    R.mode = mode;
    if (pr) { R.prob = { k: pr[0], ic: pr[1], c: pr[2], t: pr[3], s: pr[4] }; R.act = { t: pr[5], s: pr[6] }; }
    // «отличные две недели» только без слабых мест; иначе «на верном пути» и одно слабое место
    if (mode === "great" && pr) { mode = "good"; R.head = { t: NR_GOOD_HEAD(), s: hd(`Калории в норме ${ofN(kin, F)}.`) }; }
    const WEAK = { pro: "белок", fat: "жиры", flo: "жиры", we: "выходные" };
    if (mode === "good" && pr && WEAK[pr[0]]) R.head.s += ` Слабое место одно: ${WEAK[pr[0]]}.`;
    // если отдельной причины нет, совет на неделю по общему состоянию
    if (!R.act || mode === "swing" || (mode === "under" && (!pr || pr[0] !== "rare"))) {
      const A = { swing: ["Старайся есть примерно поровну каждый день", "Так меньше голода и тяги к перекусам"],
        over: ["Держись ближе к норме", "Небольшие порции работают лучше запретов"],
        under: g === "gain" ? ["Ешь немного больше обычного", "Для набора важно добирать норму каждый день"] : g === "lose" ? ["Не урезай еду слишком сильно", "Так вес уходит стабильнее"] : ["Старайся добирать норму", "Так и вес будет стабильным, и сил хватит"] };
      if (A[mode]) R.act = { t: A[mode][0], s: A[mode][1] };
    }
    // 2.1.707: совет не повторяет прошлонедельный, если есть другой вариант
    const wn = nrWeekN(), NA = (() => { try { return JSON.parse(localStorage.getItem("porsiya.v1.nract")) || {}; } catch (e) { return {}; } })();
    const prevT = NA.w === wn ? NA.pt : NA.t;
    const pair = (a) => { let x = nrRot(a, wn); if (a.length > 1 && x[0] === prevT) x = nrRot(a, wn + 1); return { t: x[0], s: x[1] }; };
    if (!R.act) R.act = mode === "great" || mode === "good" ? pair(NR_ACT_OK) : pair([["Старайся держаться ближе к норме", "Чем ровнее дни, тем лучше результат"], ["Записывай еду сразу после приёма пищи", "Так видно, сколько ещё осталось"], ["Перед ужином загляни в остаток", "Так легче уложиться в норму"], ["Записывай всё, что ешь", "Так видно, где ешь больше нормы"]]);
    // 2.1.650: давние слабые места (выходные, перебор) говорим каждую неделю по-разному, смысл тот же
    else if (pr && pr[0] === "we") R.act = pair([["Держи выходные ближе к будням", "Тогда вся неделя будет в норме"], ["Спланируй выходные заранее", "Так легче уложиться в норму"], ["В кафе выбирай блюда попроще", "Например, мясо или рыбу с овощами"], ["Не пропускай завтрак в выходные", "Тогда к вечеру меньше голода"]]);
    else { const V = NR_ACT_VAR[R.act.t + "|" + R.act.s]; if (V) R.act = pair(V); }
    if (R.act && (NA.w !== wn || NA.t !== R.act.t)) { try { localStorage.setItem("porsiya.v1.nract", JSON.stringify({ w: wn, t: R.act.t, pt: NA.w === wn ? NA.pt : (NA.t || "") })); } catch (e) {} }
    // успехи (2.1.410, владелец): 19 плашек, показываем 3; из каждой группы не больше одной (n «в норме», p белок, b завтрак, s серия, z записи),
    // сначала «новое» (pri), остальные по кругу, порядок меняется раз в 3 дня; только то, что не спорит с выводом и слабым местом
    const C = [], pk = pr ? pr[0] : "", pkb = pk.replace(/^r(?=fat|pro)/, ""), add = (ic, c, t, gr, pri) => C.push({ ic, c, t, gr, pri: !!pri });
    const ok = (fn) => F > 0 && cnt(fn) / F, cOk = ok((d) => Math.abs(d.c - 1) <= 0.15);
    const bal = !noMac && F >= 5 && ok((d) => d.pComplete && d.p >= 0.9 && d.f <= 1.15 && d.f >= 0.7 && Math.abs(d.c - 1) <= 0.15) >= 0.6 && pkb !== "pro" && pkb !== "fat" && okM(mP) && okM(mF) && okM(mC);
    if (rIn >= 0.6 && mode !== "good" && mode !== "great") add("flame", "cal", "Калории в норме", "n");
    if (bal) add("bal", "cal", "Баланс БЖУ", "np");
    if (!noMac && !bal && rP >= 0.7 && mode !== "great" && pkb !== "pro" && okM(mP)) add("protein", "pro", "Белок в норме", "np");
    if (!noMac && !bal && F >= 5 && fHi === 0 && fLo / F < 0.3 && pkb !== "fat" && pkb !== "flo" && okM(mF)) add("drop-f", "fat", "Жиры в норме", "n");
    if (!noMac && !bal && F >= 5 && cOk >= 0.7 && okM(mC)) add("wheat-f", "carb", "Углеводы в норме", "n");
    const w7 = D.filter((d) => d.i <= 7);
    if (w7.length === 7 && w7.every((d) => Math.abs(d.r - 1) <= 0.1)) add("cup-f", "cal", "Неделя в норме", "n");
    if (pk === "we" && wdIn) add("bag-f", "carb", "Удачные будни", "n");
    if (pk !== "we" && W.length >= 3 && W.every((d) => Math.abs(d.r - 1) <= 0.1)) add("heart-f", "pro", "Удачные выходные", "n");
    if (F >= 5 && ov === 0 && g !== "gain" && mode !== "under" && !swing && pk !== "rkcal") add("check-f", "carb", "Без переборов", "n");
    // «Рекорд серии» только первые 3 дня после того, как побит прошлый рекорд (не меньше 5 дней), дальше обычная «Серия N дней»
    const si = streakInfo(); let pb = 0, run = 0, prv = null;
    if (si.start) Object.keys(S.days).filter((k) => k < si.start && isLogged(k)).sort().forEach((k) => { run = prv && dkey(addDays(fromKey(prv), 1)) === k ? run + 1 : 1; pb = Math.max(pb, run); prv = k; });
    if (pb >= 5 && st > pb && st - pb <= 3) add("crown-f", "cal", "Рекорд серии", "s", 1);
    else if (st >= 5) add("bolt-f", "cal", `Серия ${st} ${plural(st, "день", "дня", "дней")}`, "s");
    if (logged === 14) add("calchk-f", "carb", "Без пропусков", "z");
    else if (logged >= 7 && part === 0 && pk !== "part") add("list-f", "fat", "Полные записи", "z");
    const bd = D.filter((d) => d.bp >= 0 && d.bfKnown);
    if (logged >= 7 && bf / logged >= 0.85) add("sun-f", "fat", "Завтрак каждый день", "b");
    if (!noMac && bd.length >= 5 && bd.filter((d) => d.bp >= 20).length / bd.length >= 0.7 && pkb !== "pro" && mP !== "Low") add("protein", "pro", "Белковый завтрак", "bp");
    const pa = (a) => a.reduce((x, d) => x + Math.min(d.p, 1.3), 0) / a.length, pw1 = D.filter((d) => d.i <= 7 && d.pComplete && d.p != null), pw2 = D.filter((d) => d.i > 7 && d.pComplete && d.p != null);
    if (!noMac && pw1.length >= 3 && pw2.length >= 3 && pa(pw1) - pa(pw2) >= 0.15 && pa(pw1) >= 0.8 && pk !== "rpro") add("up-f", "pro", "Белок растёт", "p", 1);
    const wr = !R.goal && g !== "keep" && !manualOn() ? wRate() : null;
    if (wr && (g === "lose" ? wr.kgw <= -0.1 && wr.pct >= -1 : wr.kgw >= 0.05 && wr.pct <= 0.5)) add("target-f", "cal", "Вес идёт к цели", "w");
    const nk14 = new Set(Object.keys(names).map(nameKey)).size;
    if (logged >= 7 && nk14 >= 15) add("leaf-f", "carb", "Разнообразное меню", "o");
    if (F >= 5 && ok((d) => d.sg <= 0.1) >= 0.8 && mode !== "over") add("sweet", "pro", "Сладкое в меру", "x");
    const per = Math.floor(fromKey(todayKey()) / 864e5 / 3), rest = C.filter((x) => !x.pri), sh = rest.length ? per % rest.length : 0;
    const ord = C.filter((x) => x.pri).concat(rest.slice(sh), rest.slice(0, sh)), out = [], used = new Set();
    ord.forEach((x) => { if (out.length < 3 && ![...x.gr].some((q) => used.has(q))) { out.push(x); [...x.gr].forEach((q) => used.add(q)); } });
    R.chips = out.map((x) => ({ ic: x.ic, c: x.c, t: x.t }));
    try { R.mem = nrMemory(R, pk); } catch (e) { R.mem = null; }
    const ai = typeof PREM !== "undefined" && PREM && PREM.swap; // ночная замена от Nomi AI (сервер), иначе запасные правила
    // Замена рассчитана на экономию калорий; не предлагать её при недоборе или сомнительных записях.
    const swapOk = g !== "gain" && !brkOn() && mode !== "under" && mode !== "swing" && !lowEnergy
      && !P.some((x) => x[0] === "rare" || x[0] === "part");
    const aiOk = ai && (ai.none || (ai.t && (!ai.from || Object.keys(names).some((x) => nameKey(x) === nameKey(ai.from))))); // 2.1.563: блюдо из ночной замены ещё есть в дневнике
    if (swapOk && aiOk) { if (!ai.none) R.swap = { t: ai.t, s: ai.s }; }
    else if (swapOk) {
      let best = null;
      NR_SWAP.forEach((s) => { const n = Object.keys(names).filter((x) => s[0].test(x)).reduce((a, x) => a + names[x], 0); if (n >= 3 && (!best || n > best.n)) best = { n, t: s[1], s: s[2] }; });
      if (best) R.swap = { t: best.t, s: best.s };
    }
    return R;
  }
  function nrGoal() {
    if (!S.plan || manualOn() || brkOn()) return null;
    const pi = planInfo(); if (!pi || (!pi.forecast && !pi.reached)) return null;
    const ws = weightDates(), tk = todayKey(); if (!ws.length || ws[ws.length - 1] < dkey(addDays(new Date(), -10))) return null;
    const cur = +S.weights[ws[ws.length - 1]], old = ws.filter((k) => k <= dkey(addDays(new Date(), -12)) && k >= dkey(addDays(new Date(), -21))).pop();
    const dec = (x) => String(r1(Math.abs(x))).replace(".", ",");
    let s; if (old) { const dlt = r1(cur - S.weights[old]); s = Math.abs(dlt) < 0.1 ? "Вес почти не изменился за 2 недели" : `${dlt > 0 ? "+" : "−"}${dec(dlt)} кг за 2 недели`; } else s = `Сейчас ${dec(cur)} кг`;
    let t = pi.reached ? "Цель достигнута" : Math.abs(pi.diff) <= 1 || pi.wk < 2 ? "Вес идёт по плану" : pi.diff > 0 ? "Вес идёт быстрее плана" : "Вес идёт медленнее плана";
    // 2.1.644 (владелец: «по плану» рядом с «вес почти не изменился» читалось как противоречие): отставание до 1 кг, но вес за 2 недели
    // не сдвинулся в нужную сторону: честно «стоит» / «не снижается» / «не растёт», без тревоги (до 1 кг это часто вода)
    if (!pi.reached && old && Math.abs(pi.diff) <= 1) {
      const dlt = cur - S.weights[old], dir = S.plan.type === "gain" ? 1 : -1;
      if (dlt * dir < 0.1) { if (Math.abs(dlt) < 0.3) { t = "Вес пока стоит"; s = "Отставание небольшое, так бывает из-за воды"; } else t = dir < 0 ? "Вес пока не снижается" : "Вес пока не растёт"; }
    }
    const st = pi.reached ? null : pi.stage;
    const avg = !!(st && pi.trend && Math.abs(pi.tw - cur) >= 0.05);
    return { t, s, frac: st ? st.frac : 1, l: avg ? `В среднем ${dec(pi.tw)} кг` : `Сейчас ${dec(cur)} кг`, // 2.1.434 (владелец): слева текущий вес, а не начало этапа
      r: st ? `Этап ${st.n}: ${dec(st.to)} кг к ${st.d.getDate()} ${MON[st.d.getMonth()]}` : "" };
    void tk;
  }
  // режим для разбора и ночной замены: ручная норма считается поддержанием
  const nrGoalType = () => (manualOn() ? "keep" : S.plan ? S.plan.type : S.profile.goal === "lose" || S.profile.goal === "gain" ? S.profile.goal : "keep");
  // частые блюда за 14 дней: название, сколько раз, средние ккал за порцию (для ночной замены на сервере)
  function nrFreq() {
    const M = {};
    for (let i = 0; i <= 13; i++) dayEntries(dkey(addDays(new Date(), -i))).forEach((e) => { const n = String(e.n || "").trim(); if (!n || n.length > 60) return; const k = n.toLowerCase().replace(/ё/g, "е"); const o = M[k] || (M[k] = { n, c: 0, k: 0 }); o.c++; o.k += +e.k || 0; });
    return Object.values(M).filter((x) => x.c >= 2).sort((a, b) => b.c - a.c).slice(0, 10).map((x) => ({ n: x.n, c: x.c, k: Math.round(x.k / x.c) }));
  }
  // 2.1.414: к какому времени (минуты от полуночи) человек обычно уже записал первую еду: медиана первой записи за 14 дней + 1 час; без истории 12:00
  function nrFirstBy() {
    const F = [];
    for (let i = 1; i <= 14; i++) { const k = dkey(addDays(new Date(), -i)); const T = dayEntries(k).filter((e) => e.t && dkey(new Date(e.t)) === k).map((e) => { const d = new Date(e.t); return d.getHours() * 60 + d.getMinutes(); }); if (T.length) F.push(Math.min(...T)); }
    if (F.length < 3) return 12 * 60;
    F.sort((a, b) => a - b); return Math.max(7 * 60, F[F.length >> 1] + 60);
  }
  const NR_GOOD_HEAD = () => nrHd(["Ты на верном пути", "Хороший результат", "Ты хорошо держишься", "Неплохо получается", "Ещё немного, и будет идеально"]);
  // 2.1.702 (владелец: «Похвали себя» на неделю звучит странно): когда всё хорошо, совет на неделю тоже настоящий, про дневник и еду
  const NR_ACT_OK = [["Записывай блюдо сразу до или после приёма пищи", "К вечеру многое забывается"], ["Записывай перекусы и напитки", "Сладкий кофе тоже даёт калории"], ["Указывай граммы, если знаешь", "Так расчёт будет немного точнее"], ["Сохрани частые блюда в «Мои блюда»", "Сможешь добавлять их в одно касание"], ["Взвешивайся периодически натощак", "Так будет видно, как меняется вес"], ["Фотографируй еду до того, как начнёшь есть", "Так Nomi лучше разглядит порцию"], ["Сканируй штрихкоды на упаковках", "Цифры возьмутся прямо с этикетки"], ["Сохраняй приёмы пищи в наборы", "Сможешь добавить весь завтрак, обед или ужин в одно касание"], ["Добавляй белок в каждый приём пищи", "Так дольше держится сытость"], ["Добавляй овощи к обеду и ужину", "Так сытнее при тех же калориях"], ["Попробуй новое блюдо", "С разным меню есть не надоедает"]];
  // 2.1.650: другие формулировки тех же советов (смысл тот же), чтобы давнее слабое место не звучало одинаково неделями
  // 2.1.707 (владелец: «у одной и той же проблемы тексты не должны быть шаблонными, Распределяй еду ровнее по дню звучит странно»):
  // у каждого совета на слабое место несколько формулировок, меняются раз в неделю. Ключ = совет из правила, значение = все варианты (сам ключ не показывается)
  const NR_ACT_VAR = {
    "Записывай еду каждый день|Даже примерно: так разбор будет точнее": [["Записывай еду каждый день", "Даже примерно, разбор станет точнее"], ["Записывай хотя бы завтрак, обед и ужин", "Так разбор уже будет точнее"], ["Фотографируй еду перед тем, как есть", "Это займёт пару секунд"], ["Записывай сразу, а не вечером", "Так ничего не забудется"]],
    "Записывай всё, даже перекусы|Тогда разбор и советы будут точнее": [["Записывай всё, даже перекусы", "Тогда разбор будет точнее"], ["Не забывай про перекусы и напитки", "Из них тоже набирается немало"], ["Записывай и то, что ешь на ходу", "Это чаще всего забывают"]],
    "Распределяй еду ровнее по дню|Так вечером будет меньше голода": [["Не пропускай обед", "Иначе вечером тянет съесть больше"], ["Перенеси часть еды на обед", "Вечером будет легче остановиться"], ["Добавь перекус между обедом и ужином", "Например, творог, йогурт или фрукт"]],
    "Замени часть гарнира белковым|Так белка больше, а калорий не прибавится": [["Замени часть гарнира мясом или рыбой", "Калорий столько же, а белка больше"], ["Бери белковое вместо сладкого перекуса", "Например, творог или йогурт"], ["Начинай приём пищи с белкового", "Так сытость приходит быстрее"]],
    "Добавляй белковое в каждый приём пищи|Так проще добрать и белок, и калории": [["Добавляй белковое в каждый приём пищи", "Так легче добрать и белок, и калории"], ["Добавь к завтраку яйца или творог", "Это сразу около 15 г белка"], ["Держи под рукой белковый перекус", "Творог, кефир или яйцо выручат"]],
    "Добавляй больше белка в приёмы пищи|Так белок будет в норме чаще": [["Добавляй больше белка в приёмы пищи", "Так белка будет хватать чаще"], ["Начинай день с белкового завтрака", "Яйца, творог или йогурт подойдут"], ["Держи под рукой белковый перекус", "Творог, кефир или яйцо выручат"], ["Добавляй мясо, рыбу или бобовые к обеду", "Так белка будет хватать чаще"]],
    "Добавляй больше белка в приёмы пищи|Так белок быстро вернётся в норму": [["Добавляй больше белка в приёмы пищи", "Так белок быстро вернётся в норму"], ["Начинай день с белкового завтрака", "Яйца, творог или йогурт подойдут"]],
    "Замени часть жирного белковым и крупами|Калорий будет столько же, а жиров меньше": [["Замени часть жирного белковым и крупами", "Калорий столько же, а жиров меньше"], ["Меньше масла и соусов, больше круп", "Сытно, но без лишних жиров"]],
    "Выбирай менее жирные блюда|Это самый простой способ снизить калории": [["Выбирай менее жирные блюда", "Так проще всего снизить калории"], ["Готовь на пару или в духовке", "Так жира в блюдах меньше"], ["Следи за соусами и маслом", "Лишний жир чаще всего прячется там"], ["Бери мясо и молочное понежирнее", "Курица, индейка, нежирный творог"]],
    "Выбирай менее жирные блюда|Так жиры придут в норму": [["Выбирай менее жирные блюда", "Так жиры придут в норму"], ["Готовь на пару или в духовке", "Так жира в блюдах меньше"], ["Следи за соусами и маслом", "Лишний жир чаще всего прячется там"]],
    "Выбирай менее жирные блюда|Так жиры быстро вернутся в норму": [["Выбирай менее жирные блюда", "Так жиры быстро вернутся в норму"], ["Пару дней поменьше масла и соусов", "Этого хватит, чтобы выровнять жиры"]],
    "Замени часть сладкого и гарнира орехами или рыбой|Жиры нужны организму, в том числе для гормонов": [["Вместо сладкого перекуса бери орехи", "Жиры тоже нужны организму"], ["Ешь рыбу пару раз в неделю", "В ней много полезных жиров"], ["Добавь к обеду немного сыра или авокадо", "Это добавит полезных жиров"]],
    "Добавляй орехи, рыбу или масло в салаты|Так проще добрать и жиры, и калории": [["Добавляй орехи, рыбу или масло в салаты", "Так легче добрать и жиры, и калории"], ["Бери горсть орехов на перекус", "Это сытно и полезно"], ["Ешь рыбу пару раз в неделю", "В ней много полезных жиров"]],
    "Добавляй орехи, рыбу или масло в салаты|Жиры нужны организму, в том числе для гормонов": [["Добавляй в салаты ложку масла", "Жиры тоже нужны организму"], ["Бери горсть орехов на перекус", "Это сытно и полезно"], ["Ешь рыбу пару раз в неделю", "В ней много полезных жиров"]],
    "Держись ближе к норме|Пара спокойных дней, и всё выровняется": [["Держись ближе к норме", "Пара спокойных дней, и всё выровняется"], ["Пару дней ешь чуть легче", "И всё быстро выровняется"]],
    "Добирай норму каждый день|Для набора это самое важное": [["Добирай норму каждый день", "Для набора это самое важное"], ["Добавь ещё один перекус", "Так легче добрать калории"]],
    "Старайся есть примерно поровну каждый день|Так меньше голода и тяги к перекусам": [["Старайся есть одинаково каждый день", "Так меньше голода и тяги к перекусам"], ["Не пропускай приёмы пищи", "Тогда не будет дней с перебором"], ["После плотного дня не голодай", "Просто ешь как обычно"]],
    "Держись ближе к норме|Небольшие порции работают лучше запретов": [["Держись ближе к норме", "Небольшие порции лучше запретов"], ["Бери порции чуть меньше", "Так легче уложиться в норму"], ["Ешь не спеша", "Сытость приходит не сразу"], ["Записывай еду до того, как съешь", "Так легче вовремя остановиться"]],
    "Ешь немного больше обычного|Для набора важно добирать норму каждый день": [["Ешь немного больше обычного", "Для набора важно добирать норму"], ["Добавь ещё один перекус", "Например, творог, орехи или банан"], ["Бери порции чуть больше", "Так легче добрать норму"], ["Добавляй сытные напитки", "Молоко, кефир или смузи"]],
    "Не урезай еду слишком сильно|Так вес уходит стабильнее": [["Не урезай еду слишком сильно", "Так вес уходит стабильнее"], ["Ешь хотя бы три раза в день", "Сильный голод мешает похудению"], ["Не бойся съедать свою норму", "Она уже рассчитана для похудения"]],
    "Старайся добирать норму|Так и вес будет стабильным, и сил хватит": [["Старайся добирать норму", "Тогда и сил будет больше"], ["Не пропускай приёмы пищи", "Тогда норму добрать легче"], ["Добавь небольшой перекус", "Например, йогурт или фрукт"]],
  };
  const NR_GREET_OK = ["Всё идёт хорошо, продолжай в том же духе.", "Есть чему порадоваться, загляни ниже.", "Ты хорошо держишься, так держать!", "Мне нравится, как у тебя идут дела.", "У тебя всё получается, это видно по записям.", "Приятно смотреть на твой дневник.", "Ты молодец, продолжай в том же ритме.", "Хорошая работа за эти две недели.", "Всё ровно, как и нужно. Продолжай!", "Дела идут отлично, держи этот ритм.", "Рад тебя видеть, ты отлично справляешься.", "Видно, что ты стараешься, и это работает."];
  const NR_GREET_SO = ["Давай посмотрим вместе, что можно улучшить.", "Свежий разбор готов, давай посмотрим.", "Давай посмотрим, как у тебя дела.", "Разберёмся вместе, что можно подправить.", "Каждый день можно начать с чистого листа.", "Без спешки, шаг за шагом всё получится.", "Немного подправим, и всё получится."];
  // 2.1.650: смена формулировки «спокойных» мест (заголовок, совет на неделю): заголовок раз в 3 дня, совет раз в неделю (с понедельника)
  const nrPer3 = () => Math.floor(fromKey(todayKey()) / 864e5 / 3);
  // 2.1.708–2.1.709: заголовок разбора меняется раз в 3 дня (решение владельца), соседние периоды не совпадают
  const nrDayN = () => Math.floor(fromKey(todayKey()) / 864e5);
  const nrHd = (a) => nrRot(a, nrPer3());
  const nrWeekN = () => Math.floor(monday(fromKey(todayKey())) / 864e5 / 7);
  const nrRot = (a, n) => a[((n % a.length) + a.length) % a.length];
  // 2.1.650 (владелец: «Nomi помнит историю»): одно наблюдение из истории записей (закрытые недели, месяц назад), меняется раз в 3 дня
  function nrMemory(R, pk) {
    const tk = todayKey(), M = [], dayInfo = (k) => {
      const L = dayEntries(k); if (!L.length) return { log: 0 };
      const nk = dayNorm(k), t = totals(k), full = reviewDay(L, t.k, nk), r = full ? t.k / nk : 0, nm = normFor(k);
      const mk = full && 4 * t.p + 9 * t.f + 4 * t.c >= t.k * 0.6 && nm.p > 0;
      return { log: 1, full, r, inN: full && Math.abs(r - 1) <= 0.1, ov: full && r > 1.1, p: mk ? Math.min(t.p / nm.p, 1.3) : null, bf: L.some((e) => e.meal === "breakfast") };
    };
    const mon = monday(fromKey(tk)), wk = (j) => { const a = []; for (let i = 0; i < 7; i++) a.push(dayInfo(dkey(addDays(mon, -7 * j + i)))); return { L: a.filter((d) => d.log).length, n: a.filter((d) => d.inN).length, bf: a.filter((d) => d.bf).length, D: a }; };
    const W = [null, wk(1), wk(2), wk(3), wk(4)];
    const rng = (a, b) => { const o = []; for (let i = a; i <= b; i++) o.push(dayInfo(dkey(addDays(fromKey(tk), -i)))); return o.filter((d) => d.full); };
    const A = rng(1, 14), B = rng(15, 28), C = rng(15, 42);
    // уже N дней с записями (только в ту неделю, когда рубеж пройден)
    const all = Object.keys(S.days).filter((k) => k <= tk && isLogged(k)).length, last7 = Array.from({ length: 7 }, (_, i) => isLogged(dkey(addDays(fromKey(tk), -i)))).filter(Boolean).length;
    const ms = [30, 50, 100, 150, 200, 300, 365, 500, 730, 1000].filter((m) => all >= m && all - last7 < m).pop();
    // 2.1.750 (владелец 31.12: не заходил несколько дней, а разбор хвалит «4 недели подряд без пропусков»): после паузы в 2–11 дней, пока сегодня нет записей,
    // Nomi помнит серию до паузы, а не хвалит её как идущую. Один пропущенный день, пауза от 12 дней (разбор уже начинается заново) и серия короче двух недель молчат.
    let gap = 0; while (gap < 14 && !isLogged(dkey(addDays(fromKey(tk), -(gap + 1))))) gap++;
    if (!isLogged(tk) && gap >= 2 && gap <= 11) {
      const last = addDays(fromKey(tk), -(gap + 1)), m0 = monday(last), sunday = dkey(addDays(m0, 6)) === dkey(last);
      let whole = true; if (!sunday) for (let d = m0; dkey(d) < dkey(last); d = addDays(d, 1)) if (!isLogged(dkey(d))) { whole = false; break; }
      let start = sunday ? m0 : addDays(m0, -7), before = 0;
      while (whole && before < 52) { let ok = true; for (let i = 0; i < 7; i++) if (!isLogged(dkey(addDays(start, i)))) { ok = false; break; } if (!ok) break; before++; start = addDays(start, -7); }
      if (before >= 2) M.push({ t: `Пауза ${gap} ${plural(gap, "день", "дня", "дней")}`, s: `До неё ${before % 10 === 1 && before % 100 !== 11 ? "была" : "было"} ${before} ${plural(before, "неделя", "недели", "недель")} без пропусков. Продолжай с сегодня.`, pri: 1 });
    }
    if (ms) M.push({ t: `Уже ${ms} дней с записями`, s: "Это большой путь, так держать.", pri: 1 });
    let full = 0; while (full < 52) { const w = full + 1 <= 4 ? W[full + 1] : wk(full + 1); if (w.L !== 7) break; full++; }
    // на этой неделе до сегодня уже есть пропущенный день: серия прервана, её больше не хвалим
    let missed = false; for (let d = mon; dkey(d) < tk; d = addDays(d, 1)) if (!isLogged(dkey(d))) { missed = true; break; }
    if (full >= 2 && !missed) M.push({ t: `${full} ${plural(full, "неделя", "недели", "недель")} подряд без пропусков`, s: "Дневник уже вошёл в привычку." });
    if (R.mode !== "over" && R.mode !== "swing") {
      if (W[1].n >= 4 && [2, 3, 4].every((j) => W[j].L >= 3 && W[j].n < W[1].n)) M.push({ t: "Прошлая неделя лучшая за\u00a0месяц", s: `Калории в норме ${W[1].n} из 7 дней.` });
      else if (W[2].L >= 4 && W[1].n - W[2].n >= 2) M.push({ t: "Прошлая неделя лучше позапрошлой", s: `Дней в норме: было ${W[2].n}, стало ${W[1].n}.` });
    }
    const oA = A.filter((d) => d.ov).length, oB = B.filter((d) => d.ov).length;
    if (R.g !== "gain" && R.mode !== "over" && A.length >= 8 && B.length >= 8 && oB >= 4 && oA <= oB - 3) M.push({ t: "Переборов стало меньше", s: `Переборов: было ${oB}, стало ${oA}.` });
    const pa = (a) => { const x = a.filter((d) => d.p != null); return x.length >= 5 ? x.reduce((s, d) => s + d.p, 0) / x.length : null; }, pA = pa(A), pC = pa(C);
    if (pA != null && pC != null && pA - pC >= 0.12 && pA >= 0.85 && !/pro/.test(pk)) M.push({ t: "Белка стало больше", s: "По сравнению с прошлым месяцем." });
    const sd = (a) => { const m = a.reduce((s, d) => s + d.r, 0) / a.length; return Math.sqrt(a.reduce((s, d) => s + (d.r - m) ** 2, 0) / a.length); };
    if (R.mode !== "swing" && A.length >= 8 && B.length >= 8 && sd(B) >= 0.18 && sd(A) <= sd(B) * 0.65) M.push({ t: "Дни стали ровнее", s: "Калории скачут меньше, чем раньше." });
    if (W[1].L >= 6 && W[1].bf >= 6 && W[3].L >= 5 && W[4].L >= 5 && W[3].bf + W[4].bf <= (W[3].L + W[4].L) * 0.5) M.push({ t: "Завтрак стал привычкой", s: "Месяц назад его часто не было." });
    if (!M.length) return null;
    const P = M.find((x) => x.pri); return P || nrRot(M, nrPer3());
  }
  function nrGreet(R) {
    const h = new Date().getHours(), hi = h < 5 ? "Доброй ночи!" : h < 12 ? "Доброе утро!" : h < 18 ? "Привет!" : "Добрый вечер!";
    if (nmReturnActive(performance.now(), true)) return `<span data-notr>${NM_RETURN_GREET[I18N.LANG] || NM_RETURN_GREET.ru}</span>`;
    if (R.empty) return `${hi} Я Nomi, буду разбирать твои записи.`;
    if (nmMood() === "sleepy") return `${hi} ${h < 5 ? "Я сплю" : "Я ещё сплю"}, но разбор уже готов.`; // 2.1.400: спящий Nomi в облачке говорит, что спит, а разбор можно читать
    if (h >= 7 && !dayEntries(todayKey()).length && new Date().getHours() * 60 + new Date().getMinutes() >= nrFirstBy()) return `${hi} Пора записать первый приём пищи.`; // 2.1.414: только если опаздывает по своей привычке
    const y1 = isLogged(dkey(addDays(new Date(), -1))), y2 = isLogged(dkey(addDays(new Date(), -2))), y3 = isLogged(dkey(addDays(new Date(), -3)));
    if (!y1 && !y2 && !y3 && !isLogged(todayKey())) return `${hi} С возвращением.`;
    const doy = Math.floor((new Date() - new Date(new Date().getFullYear(), 0, 0)) / 864e5);
    // фраза в облачке по общему итогу, а не по мелочам: при «на верном пути» не звучит тревожно
    const ok = R.mode === "great" || R.mode === "good";
    // 2.1.650 (владелец: «больше разных общих фраз»): по дню из набора, соседние дни никогда не совпадают, весь набор проходит по кругу
    const ph = ok ? NR_GREET_OK : NR_GREET_SO;
    return `${hi} ${ph[(doy * 5) % ph.length]}`;
  }
  const NR_RHYTHM_MEALS = [
    ["breakfast", "Завтрак", "ккал приходится на завтрак"],
    ["lunch", "Обед", "ккал приходится на обед"],
    ["dinner", "Ужин", "ккал приходится на ужин"],
    ["snack", "Перекусы", "ккал приходится на перекусы"]
  ];
  function nrRhythm() {
    const sums = [0, 0, 0, 0], now = new Date();
    let days = 0;
    for (let i = 1; i <= 14; i++) {
      const k = dkey(addDays(now, -i)), L = dayEntries(k);
      if (!L.length) continue;
      const meals = [0, 0, 0, 0];
      let ok = true;
      for (const e of L) {
        const j = NR_RHYTHM_MEALS.findIndex((m) => m[0] === e.meal), n = +e.k;
        if (!Number.isFinite(n) || n < 0 || (j < 0 && n > 0)) { ok = false; break; }
        if (j >= 0) meals[j] += n;
      }
      const total = meals.reduce((a, n) => a + n, 0);
      if (!ok || !reviewDay(L, total, dayNorm(k))) continue;
      // Среднее долей по дням: день с большей калорийностью не получает больший вес.
      days++;
      meals.forEach((n, j) => { sums[j] += n / total; });
    }
    if (days < 5) return null;
    const raw = sums.map((n) => 100 * n / days), pct = raw.map(Math.floor);
    const ranked = raw.map((n, i) => ({ i, rest: n - pct[i] })).sort((a, b) => b.rest - a.rest || a.i - b.i);
    // Распределяем остаток округления так, чтобы четыре показанные доли всегда давали 100%.
    ranked.slice(0, 100 - pct.reduce((a, n) => a + n, 0)).forEach(({ i }) => { pct[i]++; });
    const lead = raw.reduce((best, n, i) => n > raw[best] ? i : best, 0);
    return { days, pct, lead };
  }
  function nrRhythmHTML(r) {
    if (!r) return "";
    return `<section class="card nr-rhythm" aria-label="Режим питания">
      <div class="nr-rhythm-head"><div><div class="card-t">Режим питания</div><div class="card-s">Средняя доля ккал</div></div><span class="nr-rhythm-days">${r.days} из 14 дней</span></div>
      <div class="nr-rhythm-focus"><b class="num">${r.pct[r.lead]}<small>%</small></b><span>${NR_RHYTHM_MEALS[r.lead][2]}</span></div>
      <div class="nr-rhythm-rule" aria-hidden="true"></div>
      <div class="nr-rhythm-meals">${NR_RHYTHM_MEALS.map((m, i) => i === r.lead ? "" : `<div><span>${m[1]}</span><b class="num">${r.pct[i]}%</b></div>`).join("")}</div>
    </section>`;
  }
  // ── 18.12 ПРОБА только у аккаунта «А» (в браузере ?nr2=1, в тестах window.NOMI_NR2): «Карта аппетита» и «Письмо от Nomi» в разборе ──
  const nrLab = () => window.NOMI_NR2 == null ? true : !!window.NOMI_NR2; // 2.1.643: карта аппетита и письмо от Nomi для всех (в тестах NOMI_NR2 = 0 выключает)
  // Карта аппетита: калории по часам (6–23) и дням недели за 14 завершённых дней. Время у записи = когда её добавили, а не когда ели,
  // поэтому запись засчитывается «как есть», только если добавлена в тот же день и в часы своего приёма пищи; иначе ставим её на обычный
  // час этого приёма у человека (медиана «живых» записей), без него на типичный час. Если «живых» меньше половины калорий, карту не показываем.
  const NR_AP_WIN = { breakfast: [5, 11, 8], lunch: [11, 16, 13], dinner: [16, 22, 19] };
  function nrAppetite() {
    const now = new Date(), rows = [], live = { breakfast: [], lunch: [], dinner: [] };
    let days = 0, kAll = 0, kLive = 0;
    for (let i = 1; i <= 14; i++) {
      const d = addDays(now, -i), k = dkey(d), L = dayEntries(k);
      if (!L.length) continue;
      days++;
      const wd = (d.getDay() + 6) % 7;
      for (const e of L) {
        const kc = +e.k; if (!(kc > 0) || !(+e.t > 0)) continue;
        const at = new Date(+e.t), h = at.getHours(), same = dkey(at) === k, w = NR_AP_WIN[e.meal];
        const ok = same && (w ? h >= w[0] && h < w[1] : h >= 6);
        kAll += kc; if (ok) { kLive += kc; if (w) live[e.meal].push(h); }
        rows.push({ wd, h: ok ? h : null, meal: e.meal, kc });
      }
    }
    if (days < 5 || !kAll || kLive / kAll < 0.5) return null;
    const med = (a) => { if (!a.length) return null; const b = a.slice().sort((x, y) => x - y); return b[Math.floor(b.length / 2)]; };
    const typ = {}; Object.keys(NR_AP_WIN).forEach((m) => { typ[m] = med(live[m]) ?? NR_AP_WIN[m][2]; });
    const grid = Array.from({ length: 7 }, () => new Array(18).fill(0)), wdSum = new Array(18).fill(0), weSum = new Array(18).fill(0);
    const weDays = new Set();
    for (const r of rows) {
      const h = r.h != null ? r.h : typ[r.meal]; if (h == null || h < 6) continue;
      grid[r.wd][h - 6] += r.kc; (r.wd >= 5 ? weSum : wdSum)[h - 6] += r.kc; if (r.wd >= 5) weDays.add(r.wd);
    }
    const max = Math.max(...grid.flat()); if (!(max > 0)) return null;
    const arg = (a) => a.reduce((b, v, i) => v > a[b] ? i : b, 0) + 6;
    const tot = wdSum.map((v, i) => v + weSum[i]), main = arg(tot), wdP = arg(wdSum), weP = weSum.some((v) => v > 0) ? arg(weSum) : null;
    // подпись в 2 строки рядом с часом (владелец: «главный час» непонятно)
    let s = "больше всего калорий<br>приходится на это время", hour = main;
    if (weP != null && Math.abs(weP - wdP) >= 3) { hour = wdP; s = weP > wdP && weP >= 17 ? "так в будни, а в выходные<br>больше ближе к вечеру" : `так в будни, а в выходные<br>больше около ${weP}:00`; }
    return { grid, max, main: hour, s };
  }
  function nrAppetiteHTML(a) {
    if (!a) return "";
    const D = ["Пн", "Вт", "Ср", "Чт", "Пт", "Сб", "Вс"];
    // 19.12 (владелец): при прокрутке до карты квадраты проявляются волной по диагонали (--d = задержка клетки)
    const cells = a.grid.map((row, r) => row.map((v, c) => { const x = v / a.max; return `<i style="--d:${(r + c) * 26}ms${x >= 0.08 ? `;background:rgba(101,83,224,${(0.15 + x * 0.85).toFixed(2)})` : ""}"></i>`; }).join("")).join("");
    return `<section class="card nr-ap${reduced ? "" : " pre"}" aria-label="Карта аппетита">
      <div class="card-t">Карта аппетита</div><div class="card-s">Когда ты ешь, по часам и дням недели</div>
      <div class="nr-ap-g"><div class="nr-ap-d">${D.map((x) => `<span>${x}</span>`).join("")}</div><div class="nr-ap-c">${cells}</div></div>
      <div class="nr-ap-x"><span>6:00</span><span>12:00</span><span>18:00</span><span>23:00</span></div>
      <div class="nr-rhythm-rule" aria-hidden="true"></div>
      <div class="nr-ap-k"><b class="num">${a.main}:00</b><span>${a.s}</span></div>
    </section>`;
  }
  // Письмо от Nomi: раз в неделю (неделя с понедельника), пишет сервер (/letter) по фактам прошлых 7 дней. Пока письма нет, карточки нет.
  const LT_KEY = "porsiya.v1.letter", LT_DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
  const ltMonday = (d) => addDays(d, -((d.getDay() + 6) % 7));
  const ltWeek = (d = new Date()) => dkey(ltMonday(d));
  function ltCached() { try { const c = JSON.parse(localStorage.getItem(LT_KEY) || "null"), u = meUid(); return c && c.wk === ltWeek() && c.v === 6 && (!u || String(c.u) === String(u)) ? c : null; } catch (e) { return null; } }
  function ltFacts(now = new Date()) {
    const f = { name: S.profile.name || "", sex: S.profile.sex === "f" ? "f" : "m", goal: manualOn() ? "man" : (S.profile.goal || "keep"), logged: 0, inNorm: 0, over: 0, under: 0, proDays: 0, proBelow: 0, best: "", hard: "", top: "" };
    let best = null, hard = null; const names = [];
    const mon = ltMonday(now); // 19.12 (владелец): письмо про прошлую неделю целиком, пн–вс
    // 2.1.649 (владелец: «серия уже 25» устаревает за день): серия на конец прошлой недели (streak) и на её начало (s0), только для повода «прошёл 30 дней подряд»
    const runTo = (d) => { let n = 0; while (isLogged(dkey(d)) || isFrozen(dkey(d))) { if (isLogged(dkey(d))) n++; d = addDays(d, -1); } return n; };
    f.streak = runTo(addDays(mon, -1)); f.s0 = runTo(addDays(mon, -8));
    for (let i = 1; i <= 7; i++) {
      const d = addDays(mon, -i), k = dkey(d), L = dayEntries(k); if (!L.length) continue;
      f.logged++; L.forEach((e) => names.push(e));
      const kc = L.reduce((a, e) => a + (+e.k || 0), 0), nk = dayNorm(k); if (!reviewDay(L, kc, nk)) continue;
      const band = weeklyKcalBand(kc, nk), dv = Math.abs(kc - nk) / nk;
      f[band]++;
      const p = L.reduce((a, e) => a + (+e.p || 0), 0), ps = proteinStatus(L, p, normFor(k).p * 0.9);
      if (ps === "ready") f.proDays++; else if (ps === "below" && !unknownMacroKcal(L)) f.proBelow++;
      if (band === "inNorm" && (!best || dv < best.dv)) best = { dv, d };
      if (dv > 0.15 && (!hard || dv > hard.dv)) hard = { dv, d };
    }
    f.days = Math.max(0, Math.round((Date.parse(dkey(addDays(mon, -1))) - Date.parse(diaryFrom())) / 864e5) + 1); // дней с Nomi на конец прошлой недели: для поводов «месяц вместе»
    if (best) f.best = LT_DAYS[best.d.getDay()];
    if (hard) f.hard = LT_DAYS[hard.d.getDay()];
    const c = {}; names.forEach((e) => { const nk = nameKey(e.n); if (nk) (c[nk] = c[nk] || []).push(e); });
    const topK = Object.keys(c).sort((a, b) => c[b].length - c[a].length)[0]; if (topK && c[topK].length >= 2) f.top = nameOf(c[topK]).slice(0, 40);
    return f;
  }
  let ltBusy = false;
  async function ltLoad() {
    if (!nrLab() || DEMO || ltBusy || ltCached() || !API || !inTg || !tg.initData) return;
    const now = new Date(), wk = ltWeek(now);
    let f; try { f = ltFacts(now); } catch (e) { reportErr(e, "letter facts"); return; }
    if (f.logged < 3) return;
    ltBusy = true;
    try {
      const r = await fetch(API.replace(/\/$/, "") + "/letter", { method: "POST", headers: { "Content-Type": "application/json", "X-Init-Data": tg.initData }, body: JSON.stringify({ wk, f, lang: I18N.LANG }) });
      const j = r.ok ? await r.json() : null;
      if (j && j.text && j.wk === ltWeek()) { localStorage.setItem(LT_KEY, JSON.stringify({ wk: j.wk, text: j.text, v: j.v || 1, u: meUid() || "" })); ltShow(); }
    } catch (e) {} finally { ltBusy = false; }
  }
  const ltText = () => { if (window.NOMI_LETTER) return String(window.NOMI_LETTER); const c = nrLab() && ltCached(); return c ? c.text : ""; };
  function ltHTML(t) {
    if (!t) return "";
    return `<section class="card nr-lt" aria-label="Письмо от Nomi"><div class="nr-lt-h"><div><div class="card-t">Письмо от Nomi</div><div class="card-s">Итоги прошлой недели</div></div><div class="nr-lt-m"></div></div>
      <div class="nr-lt-b"><p>${esc(t)}</p><div class="nr-lt-sig">С заботой, твой Номи</div></div><button class="nr-lt-more" type="button">Читать полностью${icon("down")}</button></section>`;
  }
  function apReveal() {
    const el = document.querySelector(".nr-ap.pre"); if (!el) return;
    const go = () => { el.classList.add("go"); el.classList.remove("pre"); };
    if (!("IntersectionObserver" in window)) return go();
    const io = new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting)) { io.disconnect(); go(); } }, { threshold: 0.2 });
    io.observe(el);
  }
  function ltBind() {
    const c = $(".nr-lt"); if (!c || c._b) return; c._b = 1;
    const m = c.querySelector(".nr-lt-m"); if (m) nmMake(m, 36);
    const b = c.querySelector(".nr-lt-b"), btn = c.querySelector(".nr-lt-more");
    if (b.scrollHeight <= 92) { c.classList.add("open"); return; } // короткое письмо: сразу целиком
    btn.onclick = () => { stAdd("v_letter"); haptic("light"); b.style.maxHeight = b.scrollHeight + "px"; c.classList.add("open"); setTimeout(() => { b.style.maxHeight = "none"; }, 420); };
  }
  function ltShow() { // письмо пришло, пока открыт разбор: добавить карточку в конец
    if (!sheetOpen || !$("#nr-m") || $(".nr-lt")) return;
    const end = $(".nr-end"), t = ltText(); if (!end || !t) return;
    end.insertAdjacentHTML("beforebegin", ltHTML(t)); const c = $(".nr-lt"); c.classList.add("nr-lt-in"); ltBind();
  }
  function nomiSheet() {
    haptic("light"); stAdd("v_nomi");
    const R = nomiReview(), rhythm = nrRhythm(), ic = (id, c) => `<svg class="nr-i c-${c}"><use href="#i-${id}"/></svg>`;
    const card = (x, extra = "") => `<div class="card nr-card${extra}"><span class="nr-ic g-${x.c}">${icon(x.ic)}</span><div><b>${x.t}</b><span>${x.s}</span></div></div>`;
    const gl = R.goal;
    const welcome = nmReturnActive(performance.now(), true) ? (NM_RETURN_HEAD[I18N.LANG] || NM_RETURN_HEAD.ru) : null;
    const NM_RET2 = { ru: "Рад снова тебя видеть", en: "Good to see you again", uz: "Seni yana ko‘rganimdan xursandman", kk: "Сені қайта көргеніме қуаныштымын" };
    const headText = (i, fallback) => welcome ? `<span data-notr>${i === 0 && nrPer3() % 2 ? (NM_RET2[I18N.LANG] || NM_RET2.ru) : welcome[i]}</span>` : fallback;
    let festive=nrFestiveCopy();
    const greeting = () => festive ? nrFestiveHTML(festive[0]) : nrGreet(R);
    const heading = () => festive ? nrFestiveHTML(festive[1].replace("{year}", nrFestiveYear())) : headText(0, R.head.t);
    const dots = gl ? `<div class="nr-dots">${Array.from({ length: 24 }, (_, i) => `<i class="${i < Math.round(gl.frac * 24) ? "on" : ""}"></i>`).join("")}</div><div class="nr-dl"><span>${gl.l}</span><span>${gl.r}</span></div>` : "";
    const body = `<div class="nr-top"><div class="nr-bub">${greeting()}</div><div class="nr-mw"><div class="nr-halo"></div><div id="nr-m" class="nr-m"></div></div>
      <div class="nr-h">${heading()}</div><div class="nr-s">${headText(1, R.head.s)}</div></div>
      ${R.chips.length ? `<div class="nr-chips">${R.chips.map((c) => `<span class="nr-chip">${ic(c.ic, c.c)}${c.t}</span>`).join("")}</div>` : ""}
      ${R.mem ? card({ ic: "sparkles", c: "cal", t: R.mem.t, s: R.mem.s }, " nr-mem") : ""}
      ${R.prob ? card(R.prob, " nr-prob") : ""}
      ${R.act ? `<div class="d-hero g-cal nr-act"><div class="nr-lab">${icon("sparkles")}Совет на неделю</div><div class="nr-at">${R.act.t}</div><div class="nr-as">${R.act.s}</div></div>` : ""}
      ${nrRhythmHTML(rhythm)}
      ${nrLab() ? nrAppetiteHTML(nrAppetite()) : ""}
      ${R.swap ? card({ ic: "refresh", c: "carb", t: R.swap.t, s: R.swap.s }, " nr-swap") : ""}
      ${gl ? `<div class="card nr-card nr-goal"><div class="nr-row"><span class="nr-ic g-cal">${icon("target")}</span><div><b>${gl.t}</b><span>${gl.s}</span></div></div>${dots}</div>` : ""}
      ${nrLab() ? ltHTML(ltText()) : ""}
      <div class="nr-end">Разбор от Nomi AI</div>`;
    const hd = $("#t-ava"); if (hd) hd.classList.add("nm-away");
    openSheet("Разбор от Nomi", body, "", { onClose: () => { nrFestiveSync=null; const h = $("#t-ava"); if (h) h.classList.remove("nm-away"); } });
    const el = $("#nr-m"), m = nmMake(el, 96);
    if (nrLab()) { ltBind(); ltLoad(); apReveal(); }
    setTimeout(() => {
      if (reduced || !sheetOpen || $("#nr-m") !== el) return;
      if (nmReturnActive()) return;
      if (nmMood() !== "sleepy") nmPlay(m, "smile");
      else nmDzStart(m, performance.now(), Math.random() < 0.2); // изредка приоткрывает только один глаз
    }, 500);
    // облачко ровно по тексту: при переносе на 2 строки браузер растягивает его на всю ширину, подгоняем по самой длинной строке
    const fitBub = () => { const b = $(".nr-bub"); if (!b || !b.firstChild) return; b.style.width = ""; const r = document.createRange(); r.selectNodeContents(b); const ws = [...r.getClientRects()].map((x) => x.width); if (ws.length > 1) { const cs = getComputedStyle(b); b.style.width = Math.ceil(Math.max(...ws) + parseFloat(cs.paddingLeft) + parseFloat(cs.paddingRight) + 1) + "px"; } };
    nrFestiveSync = () => {
      if (!sheetOpen || $("#nr-m")!==el) { nrFestiveSync=null; return; }
      const next=nrFestiveCopy();
      if (next===festive) return;
      festive=next;
      const top=el.closest(".nr-top");
      top.querySelector(".nr-bub").innerHTML=greeting();
      top.querySelector(".nr-h").innerHTML=heading();
      raf2(fitBub);
    };
    raf2(fitBub); setTimeout(fitBub, 200);
    // тянуть пальцем: тело растягивается, глаза щурятся или округляются; отпустил — упруго возвращается и реагирует
    let p0 = null, moved = false;
    const soft = (v) => { const d = m.size * 0.5, x = Math.abs(v); return Math.sign(v) * (1 - 1 / ((x * 0.5) / d + 1)) * d; }; // как резинка в iOS: чем дальше, тем туже, но без упора
    el.addEventListener("pointerdown", (e) => { p0 = { x: e.clientX, y: e.clientY, id: e.pointerId }; moved = false; m.press = true; stAdd("nm_poke"); try { el.setPointerCapture(e.pointerId); } catch (x) {} e.stopPropagation(); });
    el.addEventListener("pointermove", (e) => { if (!p0 || e.pointerId !== p0.id) return; const dx = e.clientX - p0.x, dy = e.clientY - p0.y; if (!moved && Math.hypot(dx, dy) < 6) return; if (!moved) haptic("light"); moved = true; m.drag = { x: soft(dx), y: soft(dy) }; });
    const up = (e) => { if (!p0 || (e && e.pointerId !== p0.id)) return; p0 = null; m.press = false;
      if (moved) { const r = m.drag ? Math.hypot(m.drag.x, m.drag.y) / m.size : 0; m.drag = null; haptic("light"); if (nmMood() === "sleepy") return; setTimeout(() => nmPlay(m, r > 0.1 ? ["wow", "giggle", "brr"][(Math.random() * 3) | 0] : "giggle", true), 60); }
      else { haptic("light");
        if (nmMood() === "sleepy") { // спит: одиночный тап без реакции, 3 тапа подряд — еле приоткрыл глаза и снова уснул
          const t = performance.now(); m.stN = t - (m.stT || 0) < 900 ? (m.stN || 0) + 1 : 1; m.stT = t;
          if (!(m.dz > t) && m.stN >= 3) { nmDzStart(m, t); m.stN = 0; }
          return; }
        { // 2.1.370 у всех: частые тапы не перебирают эмоции, а Nomi зажмуривается; одна эмоция не прерывается следующей сразу
          const t = performance.now(); m.tapN = t - (m.tapT || 0) < 650 ? (m.tapN || 0) + 1 : 1; m.tapT = t;
          if (m.tapN >= 2 || m.annoy) { m.annoy = t + 900; m.V.Y -= 2.2; m.V.X += 2.2; return; }
          if (m.act && t - m.actT < 700) { m.V.Y -= 2; m.V.X += 2; return; }
        }
        nmPlay(m, nmPick(m), true); } };
    el.addEventListener("pointerup", up); el.addEventListener("pointercancel", up); el.addEventListener("lostpointercapture", () => { if (p0) up(); });
  }
  const raf2 = (f) => requestAnimationFrame(() => requestAnimationFrame(f));
  const haptic = (t = "light") => { try { if (!inTg) return; if (t === "ok") tg.HapticFeedback.notificationOccurred("success"); else if (t === "err") tg.HapticFeedback.notificationOccurred("error"); else if (t === "sel") tg.HapticFeedback.selectionChanged(); else tg.HapticFeedback.impactOccurred(t); } catch (e) {} };
  const dayLabel = (k) => { const tk = todayKey(); if (k === tk) return "Сегодня"; if (k === dkey(addDays(new Date(), -1))) return "Вчера"; const d = fromKey(k); return d.getDate() + " " + MON[d.getMonth()]; };

  const MEALS = [
    { id: "breakfast", n: "Завтрак", i: "breakfast" },
    { id: "lunch", n: "Обед", i: "lunch" },
    { id: "dinner", n: "Ужин", i: "dinner" },
    { id: "snack", n: "Перекус", i: "snack" },
  ];
  const mealByTime = (d = new Date()) => { const h = d.getHours(); if (h >= 5 && h < 11) return "breakfast"; if (h >= 11 && h < 16) return "lunch"; if (h >= 16 && h < 22) return "dinner"; return "snack"; };
  const meal = (id) => MEALS.find((m) => m.id === id) || MEALS[3];

  // категории продуктов → иконки
  const CAT_RULES = [
    ["shaker", /протеин|гейнер/i], ["soup", /суп|шурп|мастав|борщ|бульон|лагман/i], ["dough", /манты|самс|чучвар|пельмен|варени|ханум|блин|сырник/i],
    ["fast", /шаурм|бургер|пицц|хот-дог|фри\b|картофель фри/i], ["dish", /плов|оши|кичири|димлам|долм|нарын|бешбармак|голубц|гуляш|казан|по-флотски|макароны с/i],
    ["fish", /лосос|тунец|рыб|ролл|сёмг|семг/i], ["meat", /шашлык|кури|говядин|баранин|индейк|фарш|мясо|сосиск|тандыр|котлет/i],
    ["egg", /яйц|яичн|омлет|глазунь/i], ["milk", /творог|йогурт|молок|кефир|катык|сузьм|ряженк|сыр|курт|сметан|коктейль/i],
    ["bread", /хлеб|лепёшк|лепешк|лаваш|нон\b/i], ["grain", /рис|гречк|овсян|хлопь|булгур|макарон|картоф|пюре|картошк|каша/i],
    ["fruit", /банан|яблок|апельсин|виноград|хурм|гранат|финик|изюм|груш|арбуз|дын|курага|авокадо|фрукт|мандарин/i],
    ["veg", /огур|помидор|салат|брокколи|ачичук|оливье|цезарь|овощ/i], ["nut", /орех|миндал|фисташ|семечк|арахис|масло/i],
    ["sweet", /печенье|печенья|шоколад|морожен|торт|мёд|мед\b|медовик|сгущ|конфет|десерт|(?<!протеиновый )батончик|пирожн|вафл|зефир|мармелад|халв|пахлав|чак-чак|нишолд|наввот|кәмпит|балмұздақ|тәтті|chocolate|candy|candies|(?<!rice )\bcake|cheesecake|cupcake|cookie|biscuit|ice cream|dessert|donut|doughnut|brownie|waffle|caramel|marshmallow|sweets|halva|shokolad|konfet|\btort\b|muzqaymoq|pechenye|shirinlik|holva|\basal\b|\bhoney\b/i], ["drink", /чай|кофе|кола|сок|напит|латте|капучино/i],
  ];
  const CATS = ["dish", "soup", "dough", "meat", "fish", "egg", "milk", "bread", "grain", "fruit", "veg", "nut", "sweet", "drink", "fast", "shaker"];
  const catOf = (n, c) => (c && CATS.includes(c) ? c : (CAT_RULES.find(([, re]) => re.test(n)) || ["dish"])[0]);
  const ficHTML = (e, cls = "") => (e.img ? `<span class="fic ${cls}"><img src="${e.img}" alt=""></span>` : "");

  // ---------- state ----------
  // демо: отдельное хранилище, без облака и сервера, настоящие данные не трогаются
  // ссылки: ?demo, ?demo=train в браузере или t.me/бот?startapp=demo, startapp=demo_train в Telegram
  const START = (inTg && tg.initDataUnsafe && tg.initDataUnsafe.start_param) || "";
  const DEMO = /^demo/.test(START) || /[?&]demo/.test(location.search) || (() => { try { return sessionStorage.getItem("nomi-demo") === "1"; } catch (e) { return false; } })();
  const demoEve = () => { try { return DEMO && sessionStorage.getItem("nomi-eve") === "1"; } catch (e) { return false; } }; // демо набора на ужин видно в любое время
  try { if (DEMO) sessionStorage.setItem("nomi-demo", "1"); } catch (e) {}
  const DEMO_ERR = DEMO && (/[?&]demo=err/.test(location.search) || /^demo_err/.test(START));
  const DEMO_PLUSOK = DEMO && (/[?&]demo=plusok/.test(location.search) || /^demo_plusok/.test(START)); // 2.1.450
  const DEMO_DAY = DEMO_ERR && (/[?&]demo=errday/.test(location.search) || /^demo_errday/.test(START)); // 2.1.445: демо «квота на сегодня кончилась»
  // версия для профиля: 2.1.10 соответствует сборке 129, каждая следующая сборка добавляет единицу
  const APP_VER = "2.1." + Math.max(10, (window.NOMI_V || 129) - 119);
  const KEY = DEMO ? "porsiya.demo" : "porsiya.v1";
  // Два аккаунта Telegram на одном телефоне делят одно хранилище браузера. Дневник каждого аккаунта держим отдельно:
  // при смене аккаунта данные прежнего убираются в его отделение (porsiya.u<id>:…), данные нового достаются из своего.
  // Первый запуск этой версии: всё, что уже лежит на телефоне, считаем данными открывшего аккаунта (как было раньше).
  let acctBad = false; // не получилось разложить данные двух аккаунтов: в этот раз без сервера, чтобы чужой дневник не ушёл не тому аккаунту
  (function acctSwitch() {
    if (DEMO || !inTg) return;
    const u = tg.initDataUnsafe && tg.initDataUnsafe.user, id = String((u && u.id) || "");
    if (!/^\d{1,15}$/.test(id)) return;
    const AK = "porsiya.acct", KS = [KEY, KEY + ".srv", KEY + ".st", KEY + ".ref"], box = (who, k) => "porsiya.u" + who + ":" + k;
    try {
      const was = localStorage.getItem(AK);
      if (was === id) return;
      if (!was || !/^\d{1,15}$/.test(was)) { localStorage.setItem(AK, id); return; }
      const mine = {}; KS.forEach((k) => { mine[k] = localStorage.getItem(box(id, k)); localStorage.removeItem(box(id, k)); }); // своё отделение освобождаем сразу: так хватит места
      try { KS.forEach((k) => {
        const v = localStorage.getItem(k);
        if (v == null) return;
        try { localStorage.setItem(box(was, k), v); }
        catch (e) { // места мало: прежний дневник без миниатюр фото (они есть только на этом телефоне, сам дневник цел)
          if (k !== KEY) throw e;
          const d = JSON.parse(v); Object.values(d.days || {}).forEach((a) => (a || []).forEach((x) => x && delete x.img)); localStorage.setItem(box(was, k), JSON.stringify(d));
        }
      }); } catch (e) { KS.forEach((k) => { try { if (mine[k] != null) localStorage.setItem(box(id, k), mine[k]); } catch (e2) {} }); acctBad = true; return; }
      KS.forEach((k) => localStorage.removeItem(k)); // прежний аккаунт уже в своём отделении
      localStorage.setItem(AK, id);
      try { KS.forEach((k) => { if (mine[k] != null) localStorage.setItem(k, mine[k]); }); }
      catch (e) { KS.forEach((k) => localStorage.removeItem(k)); } // не влезло: откроемся как новый телефон, дневник придёт с сервера
    } catch (e) { acctBad = true; }
  })();
  const defaults = () => ({
    v: 2, onboarded: false, diaryStart: "",
    profile: { name: "", avatar: "", sex: "m", age: 26, height: 175, weight: 72, goal: "gain", train: { n: 3, min: 60, type: "strength" }, steps: 0, manual: { on: false, k: 0, p: 0, f: 0, c: 0 } },
    days: {}, weights: {}, normDays: {}, my: [], combos: [], recent: [],
    settings: { theme: "auto", key: "", model: "gemini-flash-latest", carry: true }, // баланс недели у новых включён (решение владельца 26.11)
  });
  let S = defaults();
  function migrate(d) {
    const out = Object.assign(defaults(), d);
    out.profile = Object.assign(defaults().profile, d.profile || {});
    out.profile.manual = Object.assign(defaults().profile.manual, (d.profile || {}).manual || {});
    if (!d.profile || !d.profile.train) {
      const a = d.profile && typeof d.profile.activity === "number" ? d.profile.activity : 2;
      out.profile.train = { n: [0, 2, 3, 5][a] || 3, min: 60, type: "strength" };
    }
    out.settings = Object.assign(defaults().settings, (d.settings || d.onboarded) ? { carry: false } : {}, d.settings || {}); // у старых, кто не трогал тумблер, он остаётся выключенным
    ["my", "combos", "recent"].forEach((k) => { if (!Array.isArray(out[k])) out[k] = []; });
    clean(out);
    out.diaryStart = out.onboarded ? diaryEvidence(out) || todayKey() : "";
    out.v = 2;
    return out;
  }
  // У старых дневников дата начала восстанавливается по самому раннему сохранённому следу
  // (первый вес обычно записывается при анкете). Не привязываем её к текущей первой записи еды.
  function earliestDiaryKey(...keys) {
    return keys.reduce((best, k) => dateKeyOK(k) && (!best || k < best) ? k : best, "");
  }
  function diaryEvidence(o) {
    let first = earliestDiaryKey(o.diaryStart, o.settings?.fs?.at);
    for (const [k, a] of Object.entries(o.days || {})) if (Array.isArray(a) && a.length) first = earliestDiaryKey(first, k);
    for (const k of Object.keys(o.weights || {})) first = earliestDiaryKey(first, k);
    for (const k of Object.keys(o.normDays || {})) first = earliestDiaryKey(first, k);
    return first;
  }
  const diaryFrom = () => earliestDiaryKey(S.diaryStart, todayKey());
  const foodDayOK = (k) => dateKeyOK(k) && k <= todayKey() && (DEMO || k >= diaryFrom());
  const diaryDateText = (k) => { const d = fromKey(k); return d.getDate() + " " + MON[d.getMonth()] + (d.getFullYear() !== new Date().getFullYear() ? " " + d.getFullYear() : ""); };
  const diaryStartText = () => tr(`Дневник начинается ${diaryDateText(diaryFrom())}`);
  const foodDateNotice = (k) => toast(k > todayKey() ? tr("Нельзя добавить еду в будущий день") : diaryStartText());
  // защита от испорченных данных (старые версии, синхронизация, ручные правки): числа становятся числами в разумных пределах,
  // неизвестные значения заменяются стандартными. Иначе на экранах NaN/Infinity, а при неизвестном типе тренировки приложение падает
  // 2.1.270: калории из добавленного сахара. У записей с фото, текста и штрихкода есть доля сахара sr (0..1) от Nomi AI или
  // базы продуктов: сладким считается только сахар (Valio без сахара не сладкое, у творога со сгущёнкой только сгущёнка).
  // У старых и ручных записей sr нет: сладкое по названию, сахар примерно 40% калорий десерта.
  function sugarK(L) {
    return (L || []).reduce((a, e) => { const k = +e.k || 0, r = e.sr == null ? NaN : +e.sr;
      return a + (isFinite(r) ? k * Math.min(1, Math.max(0, r)) : catOf(e.n || "", e.cat) === "sweet" ? k * 0.4 : 0); }, 0);
  }
  function clean(o) {
    const D = defaults().profile, n = (v, d, a, b) => { const x = +v; return isFinite(x) && v !== null && v !== "" ? Math.min(b, Math.max(a, x)) : d; };
    const p = o.profile;
    p.sex = p.sex === "f" ? "f" : "m";
    p.age = Math.round(n(p.age, D.age, 14, 90)); p.height = Math.round(n(p.height, D.height, 130, 220)); p.weight = n(p.weight, D.weight, 30, 250);
    if (!["gain", "lose", "keep"].includes(p.goal)) p.goal = "keep";
    if (!p.train || typeof p.train !== "object") p.train = Object.assign({}, D.train);
    p.train.n = Math.round(n(p.train.n, 0, 0, 14)); p.train.min = Math.round(n(p.train.min, 60, 15, 180));
    if (!["strength", "cardio", "mixed"].includes(p.train.type)) p.train.type = "strength";
    if (p.train.days != null && !Array.isArray(p.train.days)) delete p.train.days;
    p.steps = Math.round(n(p.steps, 0, 0, 30000));
    ["k", "p", "f", "c"].forEach((k) => (p.manual[k] = Math.round(n(p.manual[k], 0, 0, 20000))));
    if (!o.days || typeof o.days !== "object") o.days = {};
    for (const k of Object.keys(o.days)) {
      if (!Array.isArray(o.days[k])) { delete o.days[k]; continue; }
      o.days[k] = o.days[k].filter((e) => e && typeof e === "object");
      o.days[k].forEach((e) => { ["k", "p", "f", "c"].forEach((m) => (e[m] = n(e[m], 0, 0, 1e5))); if (typeof e.n !== "string") e.n = e.n == null ? "" : String(e.n); });
      if (!o.days[k].length) delete o.days[k];
    }
    if (!o.weights || typeof o.weights !== "object") o.weights = {};
    for (const k of Object.keys(o.weights)) { const w = +o.weights[k]; if (o.weights[k] === null || !isFinite(w) || w < 20 || w > 400) delete o.weights[k]; else o.weights[k] = w; }
    delete o.planOff; // отложенная цель (2.1.170) больше не используется
    const pl = o.plan;
    const dateOK = dateKeyOK;
    o.normDays = Object.fromEntries(Object.entries(o.normDays || {}).filter(([k, v]) => dateOK(k) && v && Number.isFinite(v.at)
      && ["k", "p", "f", "c", "effective"].every(f => Number.isFinite(v[f]) && v[f] >= 0) && v.k > 0 && v.effective > 0 && typeof v.carry === "boolean"));
    const kgOK = (v) => Number.isFinite(+v) && +v >= 20 && +v <= 400;
    if (pl && (typeof pl !== "object" || !["lose", "gain"].includes(pl.type) || !kgOK(pl.start) || !kgOK(pl.target) || !dateOK(pl.startDate))) delete o.plan;
    else if (pl) {
      pl.start = +pl.start; pl.target = +pl.target; pl.pace = Math.round(n(pl.pace, 1, 0, 2));
      // 2.1.554: автонастройка. kadj = поправка калорий от бота (в пределах ±300), pref = темп, который выбрал человек, botPace = темп снизил бот
      pl.kadj = Math.round(n(pl.kadj, 0, -300, 300)); pl.pref = Math.round(n(pl.pref, pl.pace, 0, 2)); pl.botPace = !!pl.botPace; if (pl.lastAct != null && !/^[a-z]{1,12}$/.test(pl.lastAct)) delete pl.lastAct;
      if (pl.auto !== undefined && !dateOK(pl.auto)) delete pl.auto;
      if (pl.ask && !(typeof pl.ask === "object" && ["fastgain", "maxgain", "limlose", "fastlose", "restorepace"].includes(pl.ask.k))) delete pl.ask;
      pl.askOff = Object.fromEntries(Object.entries(pl.askOff && typeof pl.askOff === "object" ? pl.askOff : {}).filter(([, v]) => dateOK(v)));
      if (!dateOK(pl.since)) delete pl.since;
      const validBreak = (b) => !!b && dateOK(b.from) && dateOK(b.to) && b.from < b.to;
      if (!validBreak(pl.brk)) delete pl.brk;
      if (Array.isArray(pl.brks)) pl.brks = pl.brks.filter(validBreak);
      else delete pl.brks;
    }
    if (o.game && o.game.frozen != null && !Array.isArray(o.game.frozen)) o.game.frozen = [];
    return o;
  }
  // ---------- аналитика для владельца: анонимные счётчики, хранятся отдельно от дневника, уезжают в сводке /sync ----------
  const STK = KEY + ".st";
  let ST = {}; try { ST = JSON.parse(localStorage.getItem(STK) || "{}") || {}; } catch (e) { ST = {}; }
  const stSave = () => { try { localStorage.setItem(STK, JSON.stringify(ST)); } catch (e) {} };
  function stAdd(k, n = 1) { if (DEMO) return; ST[k] = (ST[k] || 0) + n; stSave(); }
  // 2.1.280: время распознавания (анонимно, в счётчиках st): rt_<p|x>_<f|p>_ms — сумма мс, _n — сколько, _slow — дольше 15 с, _err — ошибка или нет ответа
  async function recFetch(kind, url, opts) {
    const t0 = performance.now(), pl = PREM && PREM.premium ? "p" : "f", k = `rt_${kind}_${pl}_`;
    const done = (ok) => { if (DEMO) return; const ms = Math.round(performance.now() - t0); ST[k + "ms"] = (ST[k + "ms"] || 0) + ms; ST[k + "n"] = (ST[k + "n"] || 0) + 1; if (ms > 15000) ST[k + "slow"] = (ST[k + "slow"] || 0) + 1; if (!ok) ST[k + "err"] = (ST[k + "err"] || 0) + 1; stSave(); };
    try { const r = await fetch(url, opts); done(r.ok); return r; } catch (e) { done(false); throw e; }
  }
  // дни, когда приложение открывали (последние 40): по ним считается, возвращаются ли люди
  function trackDay() { if (DEMO) return; const k = todayKey(), cut = dkey(addDays(new Date(), -40)); ST.act = (ST.act || []).filter((d) => d >= cut); if (!ST.act.includes(k)) { ST.act.push(k); stSave(); } }
  function load() {
    try {
      const raw = localStorage.getItem(KEY), d = raw ? JSON.parse(raw) : null;
      S = d ? migrate(d) : defaults();
      if (!DEMO && S.onboarded && d.diaryStart !== S.diaryStart) putLocal();
    } catch (e) { S = defaults(); }
  }
  let saveT = 0;
  function save() {
    NM_RETURN.at = -Infinity;
    rememberTodayNorm();
    putLocal();
    clearTimeout(saveT); saveT = setTimeout(() => { cloudPush(); serverSync(); }, 1200);
    svSoon();
  }
  // запись на телефон с запасными ступенями, если память переполнена: стираем демо-данные, потом старые миниатюры,
  // потом все миниатюры. Если и это не помогло, один раз предупреждаем (копия на сервере всё равно уходит)
  let fullWarned = false;
  function putLocal() {
    const steps = [() => {}, () => { if (!DEMO) localStorage.removeItem("porsiya.demo"); }, pruneThumbs, () => Object.values(S.days).forEach((a) => a.forEach((e) => delete e.img))];
    for (const st of steps) { try { st(); localStorage.setItem(KEY, JSON.stringify(S)); return true; } catch (e) {} }
    if (!fullWarned) { fullWarned = true; setTimeout(() => toast("Память приложения на телефоне заполнена. Записи сохраняются на сервере."), 300); }
    return false;
  }
  function pruneThumbs() { const keys = Object.keys(S.days).sort(); for (const k of keys.slice(0, Math.max(0, keys.length - 7))) S.days[k].forEach((e) => delete e.img); }

  // Telegram CloudStorage: резервная копия без фото
  const CS = !DEMO && inTg && tg.CloudStorage && tg.isVersionAtLeast && tg.isVersionAtLeast("6.9") ? tg.CloudStorage : null;
  function cloudPush() {
    if (!CS) return;
    try {
      const lite = JSON.parse(JSON.stringify(S));
      Object.values(lite.days).forEach((arr) => arr.forEach((e) => delete e.img));
      delete lite.profile.avatar;
      let str = JSON.stringify(lite);
      // лимит облака Telegram: при переполнении оставляем последние 180 дней, затем 90
      for (const keep of [180, 90]) { if (str.length <= 60 * 4000) break; const cut = dkey(addDays(new Date(), -keep)); Object.keys(lite.days).forEach((k) => { if (k < cut) delete lite.days[k]; }); str = JSON.stringify(lite); }
      const parts = Math.ceil(str.length / 4000);
      if (parts > 60) return;
      for (let i = 0; i < parts; i++) CS.setItem("p" + i, str.slice(i * 4000, (i + 1) * 4000));
      CS.setItem("pn", String(parts));
    } catch (e) {}
  }
  function cloudPull(done) {
    if (!CS) return done();
    let fin = false; const end = () => { if (!fin) { fin = true; done(); } };
    setTimeout(end, 1500);
    try {
      CS.getItem("pn", (err, n) => {
        n = parseInt(n, 10); if (err || !n) return end();
        const keys = Array.from({ length: n }, (_, i) => "p" + i);
        CS.getItems(keys, (err2, vals) => {
          try {
            if (!err2 && vals) {
              const d = JSON.parse(keys.map((k) => vals[k] || "").join(""));
              const cnt = (x) => Object.values(x.days || {}).reduce((a, b) => a + b.length, 0);
              if (!S.onboarded || cnt(d) > cnt(S)) {
                const imgs = {}; Object.values(S.days).forEach((arr) => arr.forEach((e) => { if (e.img) imgs[e.id] = e.img; }));
                const ava = S.profile.avatar;
                const localStart = (+S.ep || 0) === (+d.ep || 0) ? S.diaryStart : "";
                S = migrate(d); S.diaryStart = earliestDiaryKey(S.diaryStart, localStart); S.profile.avatar = S.profile.avatar || ava;
                Object.values(S.days).forEach((arr) => arr.forEach((e) => { if (imgs[e.id]) e.img = imgs[e.id]; }));
                putLocal();
              }
            }
          } catch (e) {}
          end();
        });
      });
    } catch (e) { end(); }
  }

  // ---------- дневник на сервере ----------
  // Главная копия дневника хранится на сервере (привязана к аккаунту Telegram), телефон держит свою копию для скорости.
  // SM = {rev: версия сервера, с которой совпадает этот телефон; dirty: есть неотправленные изменения}
  // Фото блюд и аватар остаются только на телефоне.
  const SKEY = KEY + ".srv";
  let SM = (() => { try { return Object.assign({ rev: 0, dirty: false }, JSON.parse(localStorage.getItem(SKEY) || "{}")); } catch (e) { return { rev: 0, dirty: false }; } })();
  const smSave = () => { try { localStorage.setItem(SKEY, JSON.stringify(SM)); } catch (e) {} };
  let svOff = DEMO, svBusy = false, svT = 0, svChg = 0, svPend = null;
  const svCan = () => !svOff && !acctBad && !!API && inTg && !!tg.initData;
  // фото блюд остаются на телефоне; аватарка маленькая (до ~40 КБ) и едет вместе с дневником
  const liteS = (x) => { const l = JSON.parse(JSON.stringify(x)); Object.values(l.days || {}).forEach((arr) => arr.forEach((e) => delete e.img)); if (l.profile) l.profile.avatar = l.profile.avatar || ""; return l; };
  const nEnt = (x) => Object.values((x && x.days) || {}).reduce((a, b) => a + b.length, 0);
  // Дневник ездит сжатым (gzip + base64): сервер на бесплатном тарифе почти не тратит процессор, а трафик в ~30 раз меньше.
  // Старые телефоны без CompressionStream (iOS до 16.4) шлют обычный JSON, сервер понимает оба вида.
  const CSOK = typeof CompressionStream === "function" && typeof DecompressionStream === "function";
  async function gzB64(str) { const u = new Uint8Array(await new Response(new Blob([str]).stream().pipeThrough(new CompressionStream("gzip"))).arrayBuffer()); let o = ""; for (let i = 0; i < u.length; i += 0x8000) o += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000)); return btoa(o); }
  async function gunzB64(b64) { const u = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0)); return await new Response(new Blob([u]).stream().pipeThrough(new DecompressionStream("gzip"))).text(); }
  async function svCall(body, ms = 12000) {
    const c = new AbortController(), t = setTimeout(() => c.abort(), ms);
    try {
      if (CSOK) body.gz = body.gz || 1; // просим ответ сжатым
      const payload = JSON.stringify(body);
      // keepalive: если приложение закрыли сразу после записи, небольшая отправка всё равно дойдёт
      const r = await fetch(API.replace(/\/$/, "") + "/diary", { method: "POST", headers: { "Content-Type": "application/json", "X-Init-Data": tg.initData }, body: payload, signal: c.signal, keepalive: payload.length < 60000 });
      const j = await r.json().catch(() => ({}));
      if (j.off) svOff = true;
      if (typeof j.gz === "string") { try { j.data = JSON.parse(await gunzB64(j.gz)); } catch (e) { return { st: 0, j: {} }; } }
      return { st: r.status, j };
    } catch (e) { return { st: 0, j: {} }; } finally { clearTimeout(t); }
  }
  let svFail = 0, svSent = "", svSentRev = -1; // что последним ушло на сервер: одинаковое не шлём второй раз
  // объединение двух версий: записи еды по номеру записи, вес по дате, свои блюда по названию, наборы по номеру
  // отпечаток версии, которая сейчас на сервере (номера записей и короткий хеш каждой): по нему при встрече двух версий
  // видно, что удалено и что исправлено на каждой стороне, и удаление или правка не откатываются
  const hs = (o) => { const t = JSON.stringify(o, (k, v) => (k === "img" ? undefined : v)); let h = 5381; for (let i = 0; i < t.length; i++) h = ((h << 5) + h + t.charCodeAt(i)) | 0; return (h >>> 0).toString(36); };
  const svGoalPlan = (d) => ({ goal: (d.profile || {}).goal || null, plan: d.plan || null });
  const svGoalPlanHash = ({ goal, plan }) => {
    // ms обновляется при обычном ведении дневника и не означает, что человек изменил цель.
    const spec = plan ? { ...plan } : null; if (spec) delete spec.ms;
    return hs({ goal, plan: spec });
  };
  function svFp(d) {
    if (!d) return null;
    const e = {}, m = {}, c = {}, w = {};
    Object.values(d.days || {}).forEach((a) => (a || []).forEach((x) => { if (x && x.id) e[x.id] = hs(x); }));
    (d.my || []).forEach((x) => { if (x && x.n) m[x.n] = hs(x); });
    (d.combos || []).forEach((x) => { if (x && x.id) c[x.id] = hs(x); });
    Object.entries(d.weights || {}).forEach(([k, v]) => (w[k] = hs(v)));
    return { e, m, c, w, ep: +d.ep || 0, goalPlan: svGoalPlanHash(svGoalPlan(d)) };
  }
  const setBase = (d) => { SM.b = svFp(d); smSave(); };
  // слияние трёх версий одного ключа: l (телефон), s (сервер), b (отпечаток последней общей версии)
  function tw(l, s, b, preferL) {
    if (l !== undefined && s !== undefined) return b === undefined ? (preferL ? l : s) : hs(l) !== b ? l : s;
    if (l !== undefined) return b !== undefined && hs(l) === b ? undefined : l; // на сервере удалили (а тут не меняли)
    if (s !== undefined) return b !== undefined && hs(s) === b ? undefined : s; // тут удалили (а там не меняли)
    return undefined;
  }
  function mergeNormDays(left = {}, right = {}, preferL = true) {
    const l = left || {}, r = right || {}, out = {};
    for (const k of new Set([...Object.keys(l), ...Object.keys(r)])) {
      if (!dateKeyOK(k)) continue;
      const a = l[k], b = r[k];
      if (a || b) out[k] = !a ? b : !b ? a : a.at === b.at ? (preferL ? a : b) : a.at > b.at ? a : b;
    }
    return out;
  }
  // объединение двух версий: записи еды по номеру записи, вес по дате, свои блюда по названию, наборы по номеру
  function svMerge(loc, srv) {
    // после «Удалить всё» у дневника новая отметка ep: дневник «до удаления» не подмешиваем, берём более новый целиком
    const le = +loc.ep || 0, se = +srv.ep || 0;
    if (le !== se) return JSON.parse(JSON.stringify(le > se ? loc : srv));
    const B = SM.b && (+SM.b.ep || 0) === le ? SM.b : null; // общая версия известна, если телефон уже сверялся с сервером
    // профиль и цель берём с того телефона, где данных больше: сначала цель по весу, потом число записей
    const score = (x) => (x.onboarded ? 1e7 : 0) + (x.plan ? 1e6 : 0) + nEnt(x) * 10 + Object.keys(x.weights || {}).length;
    const main = score(srv) > score(loc) ? srv : loc, other = main === srv ? loc : srv, pL = main === loc;
    const out = JSON.parse(JSON.stringify(main));
    // записи еды
    const ix = (d) => { const m = new Map(); Object.entries(d.days || {}).forEach(([k, a]) => (a || []).forEach((e) => e && e.id && m.set(e.id, [k, e]))); return m; };
    const L = ix(loc), Sv = ix(srv), days = {};
    new Set([...L.keys(), ...Sv.keys()]).forEach((id) => {
      const l = L.get(id), s2 = Sv.get(id), v = tw(l && l[1], s2 && s2[1], B ? B.e[id] : undefined, pL);
      if (!v) return; const k = (v === (l && l[1]) ? l : s2)[0];
      (days[k] = days[k] || []).push(JSON.parse(JSON.stringify(v)));
    });
    Object.values(days).forEach((a) => a.sort((x, y) => (x.t || 0) - (y.t || 0)));
    out.days = days;
    out.diaryStart = earliestDiaryKey(diaryEvidence(loc), diaryEvidence(srv));
    // свои блюда (по названию) и наборы (по номеру): порядок как на основном телефоне, новые со второго в конец
    const lst = (a, b2, key, bm) => {
      const ma = new Map((loc[a] || []).filter(Boolean).map((x) => [x[key], x])), mb = new Map((srv[a] || []).filter(Boolean).map((x) => [x[key], x]));
      const order = [...new Set([...((main[a] || []).filter(Boolean).map((x) => x[key])), ...((other[a] || []).filter(Boolean).map((x) => x[key]))])];
      return order.map((kk) => tw(ma.get(kk), mb.get(kk), bm ? bm[kk] : undefined, pL)).filter(Boolean);
    };
    out.my = lst("my", 0, "n", B && B.m); out.combos = lst("combos", 0, "id", B && B.c);
    const W = {}; new Set([...Object.keys(loc.weights || {}), ...Object.keys(srv.weights || {})]).forEach((k) => { const v = tw((loc.weights || {})[k], (srv.weights || {})[k], B ? B.w[k] : undefined, pL); if (v !== undefined) W[k] = v; });
    out.weights = W;
    // Подтверждённое взвешивание важнее старой отметки анкеты на втором устройстве.
    if (loc.profile?.weightSeed === null || srv.profile?.weightSeed === null) out.profile = Object.assign({}, out.profile, { weightSeed: null });
    else if (out.profile?.weightSeed === undefined && dateKeyOK(other.profile?.weightSeed) && W[other.profile.weightSeed] != null) out.profile = Object.assign({}, out.profile, { weightSeed: other.profile.weightSeed });
    // Нормы объединяем по датам независимо от того, с какого устройства взят профиль.
    out.normDays = mergeNormDays(loc.normDays, srv.normDays, pL);
    out.onboarded = !!(loc.onboarded || srv.onboarded);
    if (!(out.profile || {}).avatar && (other.profile || {}).avatar) out.profile = Object.assign({}, out.profile, { avatar: other.profile.avatar });
    // Цель и режим меняются вместе. При известной общей версии новые записи
    // на другом телефоне не должны возвращать удалённую или исправленную цель.
    if (B && B.goalPlan !== undefined) {
      const lp = svGoalPlan(loc), sp = svGoalPlan(srv);
      const lc = svGoalPlanHash(lp) !== B.goalPlan, sc = svGoalPlanHash(sp) !== B.goalPlan;
      const gp = lc === sc ? (lc || pL ? lp : sp) : (lc ? lp : sp);
      out.plan = gp.plan ? JSON.parse(JSON.stringify(gp.plan)) : null;
      if (gp.goal) out.profile = Object.assign({}, out.profile, { goal: gp.goal });
    } else if (!out.plan && other.plan) { out.plan = other.plan; out.profile = Object.assign({}, out.profile, { goal: other.plan.type }); }
    // задание недели: у обоих телефонов одно и то же. Новее неделя побеждает; та же неделя — задание с сервера (его уже видел другой телефон),
    // а отметки «итоги показаны» и «окно дополнительного показано» не теряем
    const wl = loc.wk && typeof loc.wk === "object" ? loc.wk : null, ws = srv.wk && typeof srv.wk === "object" ? srv.wk : null;
    if (wl || ws) {
      const pick = !wl ? ws : !ws ? wl : String(wl.w || "") > String(ws.w || "") ? wl : ws;
      const o = JSON.parse(JSON.stringify(pick)), z = pick === ws ? wl : ws;
      if (z && z.w === o.w) { if ((+z.pzAt || 0) > (+o.pzAt || 0)) { o.pz = z.pz || null; o.pzAt = z.pzAt; } if (z.res && z.rs === o.res) o.rs = z.rs; if (z.bx && o.bx && z.bx.m === o.bx.m && z.bx.nt === 1) o.bx.nt = 1; }
      if (z) o.best = Math.max(+o.best || 0, +z.best || 0); // лучшая серия недель не теряется ни на одном телефоне
      out.wk = o;
    }
    return out;
  }
  // поставить версию с сервера, сохранив фото и аватар этого телефона
  function svApply(d) {
    const imgs = {}; Object.values(S.days).forEach((arr) => arr.forEach((e) => { if (e.img) imgs[e.id] = e.img; }));
    const ava = S.profile.avatar, theme = S.settings.theme, was = S.onboarded;
    const srvAva = d.profile && Object.prototype.hasOwnProperty.call(d.profile, "avatar"); // старые копии на сервере без аватарки: оставляем свою
    const g0 = S.game && S.game.seen2 && S.game.v === 3 && (+S.ep || 0) === (+d.ep || 0) ? S.game : null; // какие достижения этот телефон уже показал (после «Удалить всё» на другом телефоне не переносим)
    const localStart = (+S.ep || 0) === (+d.ep || 0) ? S.diaryStart : "";
    S = migrate(d);
    if (S.onboarded) S.diaryStart = earliestDiaryKey(S.diaryStart, localStart);
    // копия с сервера или с другого телефона может знать о достижениях меньше: уже показанное здесь не показываем снова
    if (g0 && S.game && S.game.seen2 && S.game.v === 3) { Object.entries(g0.seen2).forEach(([k, v]) => { if (v > (S.game.seen2[k] || 0)) S.game.seen2[k] = v; }); S.game.mode = S.game.mode || g0.mode; }
    else if (g0 && !S.game) S.game = JSON.parse(JSON.stringify(g0)); if (!srvAva) S.profile.avatar = ava; if (theme && was) S.settings.theme = theme; // новый телефон или новый адрес: тема с сервера
    Object.values(S.days).forEach((arr) => arr.forEach((e) => { if (imgs[e.id]) e.img = imgs[e.id]; }));
    putLocal();
    return was;
  }
  // перерисовать экран после замены данных (окна не трогаем: подождём, пока закроются)
  let svBooted = false;
  function svRedraw(wasOnb) {
    if (!svBooted) return;
    lastVals.clear(); applyTheme();
    if (!wasOnb && S.onboarded) { show("today", { force: true }); return; }
    if (cur && cur !== "onboard") show(cur, { force: true });
  }
  // забрать изменения с сервера. first: этот телефон ещё ни разу не сверялся с сервером
  async function svPull() {
    if (!svCan() || svBusy) return "skip";
    if (sheetOpen) { svPend = "pull"; return "later"; }
    svBusy = true; const chg0 = svChg;
    try {
      const { st, j } = await svCall({ op: "get" });
      if (svOff) return "off";
      if (st !== 200) return "fail";
      const wiped = !!(j.data && j.data.wiped); // на другом телефоне нажали «Удалить всё»
      if (!j.data || !j.rev || (wiped && SM.rev === 0)) { svBusy = false; if (S.onboarded) { SM.dirty = true; SM.rev = j.rev || 0; smSave(); svPush(true); } return "empty"; }
      if (j.rev === SM.rev) { svBusy = false; if (S.onboarded && j.data.diaryStart !== S.diaryStart) { SM.dirty = true; smSave(); } if (SM.dirty) svPush(true); else { svSent = JSON.stringify(liteS(S)); svSentRev = j.rev; if (!SM.b) setBase(j.data); serverSync(); } return "same"; }
      if (sheetOpen) { svPend = "pull"; return "later"; }
      if (wiped) { svGotWipe(j.rev); return "wiped"; }
      const both = (SM.rev === 0 ? S.onboarded : SM.dirty) || svChg !== chg0; // данные на обоих концах или правки, пока шёл запрос
      const was = svApply(both ? svMerge(S, j.data) : j.data);
      const needsPush = both || (S.onboarded && j.data.diaryStart !== S.diaryStart);
      SM.rev = j.rev; SM.dirty = needsPush; SM.b = svFp(j.data); smSave(); // общая версия теперь та, что на сервере
      if (!needsPush) { svSent = JSON.stringify(liteS(S)); svSentRev = j.rev; } // телефон теперь совпадает с сервером
      svRedraw(was);
      svBusy = false;
      if (needsPush) svPush(true);
      else if (!SM.dirty) serverSync();
      return "got";
    } finally { svBusy = false; }
  }
  // отправить дневник на сервер (не чаще раза в 2,5 с; при конфликте объединяем и пробуем снова)
  function svSoon() { if (!svCan() || !S.onboarded) return; svChg++; SM.dirty = true; smSave(); clearTimeout(svT); svT = setTimeout(() => svPush(), 2500); }
  async function svPush(now, tries = 0) {
    if (!svCan() || !S.onboarded || !SM.dirty) return;
    if (svBusy) { clearTimeout(svT); svT = setTimeout(() => svPush(), 1500); return; }
    svBusy = true; const chg = svChg;
    try {
      const lite = liteS(S), str = JSON.stringify(lite);
      if (str === svSent && SM.rev === svSentRev) { if (svChg === chg) { SM.dirty = false; smSave(); serverSync(); } return; } // ничего не изменилось: запрос не нужен
      const { st, j } = await svCall(CSOK ? { op: "put", base: SM.rev, gz: await gzB64(str) } : { op: "put", base: SM.rev, data: lite });
      if (st === 200 && j.rev) { SM.rev = j.rev; svSent = str; svSentRev = j.rev; svFail = 0; if (svChg === chg) SM.dirty = false; SM.b = svFp(lite); smSave(); if (!SM.dirty) serverSync(); return; }
      // нет связи или сервер ответил ошибкой: повторим сами через 20 с, 40 с … до 5 минут, даже если человек больше ничего не трогает
      if (st === 0 || st >= 500) { svFail = Math.min(svFail + 1, 5); clearTimeout(svT); svT = setTimeout(() => svPush(), Math.min(300000, 20000 * 2 ** (svFail - 1))); return; }
      if (st === 409 && tries < 3) {
        if (sheetOpen) { svPend = "pull"; return; }
        if (j.data && j.data.wiped) { if (SM.rev) { svGotWipe(j.rev); return; } SM.rev = j.rev; smSave(); } // удалили на другом телефоне: неотправленное здесь тоже стирается
        else if (j.data && j.rev) { const was = svApply(svMerge(S, j.data)); SM.rev = j.rev; SM.b = svFp(j.data); smSave(); svRedraw(was); }
        else { SM.rev = 0; smSave(); }
        svBusy = false; return svPush(true, tries + 1);
      }
    } finally { svBusy = false; }
  }
  // на другом телефоне нажали «Удалить всё»: этот телефон тоже очищается (даже если тут были неотправленные записи)
  function svGotWipe(rev) {
    const theme = S.settings.theme; S = defaults(); S.settings.theme = theme;
    putLocal();
    SM = { rev, dirty: false, b: null }; smSave(); svSent = ""; svSentRev = -1;
    if (svBooted) { lastVals.clear(); selDay = todayKey(); weekAnchor = null; calMonth = null; calSel = null; startOnboarding(); }
  }
  // «Удалить всё»: сначала подтверждение сервера, затем локальная очистка.
  // Иначе при обрыве связи человек увидит пустой дневник, а при открытии вернутся старые данные.
  async function svWipe(base) {
    if (acctBad) return false;
    if (!svCan()) return true;
    if (svBusy) return false;
    if (base !== SM.rev) return "changed";
    svBusy = true;
    try {
      if (SM.wipeUnclear) {
        const { st, j } = await svCall({ op: "get" });
        if (st !== 200) return false;
        if (!j.off && ((j.rev || 0) !== base || (j.data && j.data.wiped))) return "changed";
      }
      if (svCan()) {
        const { st, j } = await svCall({ op: "del_v2", base });
        if (st === 409 && j.error === "conflict") return "changed";
        if (st !== 200 || (!j.off && (j.ok !== true || j.rev !== base + 1))) { SM.wipeUnclear = true; smSave(); return false; }
        SM = { rev: j.rev || 0, dirty: false, b: null }; smSave();
      } else { SM = { rev: 0, dirty: false, b: null }; smSave(); }
      clearTimeout(svT);
      svSent = ""; svSentRev = -1;
      return true;
    } finally { svBusy = false; }
  }
  // запуск: телефон, который уже сверялся с сервером, открывается сразу и проверяет сервер в фоне.
  // Новый телефон сначала спрашивает сервер (не дольше 4 с), потом старую копию в облаке Telegram.
  function svBoot(go) {
    const start = () => { go(); svBooted = true; };
    if (!svCan()) return cloudPull(go);
    // данные на телефоне пропали или повреждены, а отметка синхронизации осталась: забираем дневник с сервера как новый телефон,
    // иначе показали бы анкету и потом отправили пустой дневник поверх серверного
    if (SM.rev > 0 && !S.onboarded && !SM.dirty) { SM.rev = 0; smSave(); }
    if (SM.rev > 0) { start(); svPull(); return; }
    let done = false;
    const viaCloud = () => cloudPull(() => { start(); svPull(); });
    const t = setTimeout(() => { if (!done) { done = true; viaCloud(); } }, 4000);
    svPull().then((r) => { clearTimeout(t); if (done) return; done = true; if (r === "got" || r === "same" || (r === "empty" && S.onboarded)) start(); else viaCloud(); });
  }

  // ---------- nutrition math ----------
  const GOALS = {
    gain: { n: "Набрать массу", s: "Небольшой профицит для роста мышц", i: "muscle", adj: 0.1, pk: 1.8 },
    lose: { n: "Похудеть", s: "Мягкий дефицит, мышцы сохраняются", i: "down-trend", adj: -0.15, pk: 2.0 },
    keep: { n: "Держать форму", s: "Поддерживать вес и рельеф", i: "equal", adj: 0, pk: 1.8 },
  };
  // 2.1.346: средняя нагрузка за всё время занятия вместе с отдыхом между подходами (силовая 4, смешанная 5,5, кардио 7)
  const TTYPES = { strength: { n: "Силовые", met: 4 }, cardio: { n: "Кардио", met: 7 }, mixed: { n: "Смешанные", met: 5.5 } };
  // 2.1.347 (владелец): прошлые дни считаются по старому расчёту тренировок (до 2.1.346), чтобы зелёные дни не стали жёлтыми задним числом; новый расчёт с этого дня
  const TR_CUT = "2026-12-01", TR_OLD = { strength: 5, cardio: 7.5, mixed: 6 };
  const basalRate = (p) => 10 * p.weight + 6.25 * p.height - 5 * p.age + (p.sex === "f" ? -161 : 5);
  const calorieFloor = (p, bmr = basalRate(p)) => Math.ceil(Math.max(bmr * 0.9, p.sex === "f" ? 1200 : 1500) / 10) * 10;
  function calcNorm(p = S.profile, plan = p === S.profile ? S.plan : null, day) {
    const bmr = basalRate(p);
    const base = bmr * 1.2;
    const t = p.train || { n: 0, min: 0, type: "strength" };
    const old = (day || todayKey()) < TR_CUT, met = old ? TR_OLD[t.type] || TR_OLD.strength : (TTYPES[t.type] || TTYPES.strength).met - 1;
    const train = (t.n * t.min * met * 3.5 * p.weight) / 200 / 7; // минус 1: покой за это время уже входит в обычный расход (иначе считался дважды)
    const steps = p.steps > 0 ? Math.max(0, p.steps - 4000) * 0.0005 * p.weight : 0;
    // расход, уточнённый по реальным данным человека (см. adaptInfo)
    const ar = p === S.profile && p.adapt && p.adapt.r ? clamp(p.adapt.r, 0.8, 1.2) : 1;
    const tdee = (base + train + steps) * ar;
    const g = GOALS[p.goal];
    let k = tdee * (1 + g.adj);
    if (p.goal === "lose") k = Math.max(k, tdee - 600);
    if (plan) { const adj = planAdj(plan, p) + (plan.kadj || 0); k = clamp(tdee + adj, tdee * 0.75, tdee * 1.2); }
    if (plan && brkOn(plan, day || todayKey())) k = tdee;
    k = Math.max(Math.round(k / 10) * 10, calorieFloor(p, bmr)); // округление тоже не опускает ниже минимума
    const hM = p.height / 100, refW = Math.min(p.weight, 25 * hM * hM); // при лишнем весе белок считаем от нормального веса
    const pr = Math.min(220, Math.round(refW * g.pk));
    const fa = Math.round(Math.max(refW * 0.8, (k * 0.25) / 9));
    const ca = Math.max(0, Math.round((k - pr * 4 - fa * 9) / 4));
    return { k, p: pr, f: fa, c: ca, tdee: Math.round(tdee), bmr: Math.round(bmr), train: Math.round(train), steps: Math.round(steps), ar };
  }
  // ---------- цель по весу ----------
  // темп в % от веса в неделю. Набор у женщин примерно на треть медленнее: мышцы растут медленнее, при том же проценте
  // заметная часть набора шла бы в жир (55 кг: ~0,25 / 0,4 / 0,65 кг в месяц). Похудение для всех одинаково
  const PACE = { lose: [0.35, 0.5, 0.75], gain: [0.15, 0.25, 0.4], gainF: [0.105, 0.167, 0.272] };
  const PACE_N = ["Спокойно", "Умеренно", "Быстрее"];
  const paceOf = (type, pace, p = S.profile) => (type === "gain" && p && p.sex === "f" ? PACE.gainF : PACE[type])[pace];
  const planKgWeek = (pl, p = S.profile) => (pl.start * paceOf(pl.type, pl.pace, p)) / 100;
  // неделя на поддержании посреди похудения: норма без дефицита, график плана сдвигается на эти дни
  // при ручной норме цель по весу скрыта (не удалена): этапы, советы и проверки цели не показываем (решение владельца 26.11)
  const manualOn = () => !!(S.profile && S.profile.manual && S.profile.manual.on && S.profile.manual.k > 0); // пустая ручная норма (стёрли поле) не действует, как и в norm(): иначе цель скрыта, а цифры идут по расчёту с целью
  const breakWindows = (pl) => {
    const windows = [...(Array.isArray(pl?.brks) ? pl.brks : []), pl?.brk].filter(b => b && dateKeyOK(b.from) && dateKeyOK(b.to) && b.from < b.to).sort((a,b) => a.from.localeCompare(b.from));
    const merged = [];
    for (const b of windows) {
      const q = merged[merged.length - 1];
      if (q && q.to >= b.from) { if (q.to < b.to) q.to = b.to; }
      else merged.push({ from: b.from, to: b.to });
    }
    return merged;
  };
  const brkOn = (pl = S.plan, k = todayKey()) => !!(pl && ((pl.brk && k >= pl.brk.from && k < pl.brk.to) || (pl.brks || []).some(b => k >= b.from && k < b.to)));
  const breakDays = (windows, start, until) => windows.reduce((n, b) => n + Math.max(0, Math.min(dayIndex(b.to), until) - Math.max(dayIndex(b.from), start)), 0);
  function postponed(date, windows, start) {
    let d = date;
    for (const b of windows) {
      const from = Math.max(dayIndex(b.from), start);
      if (dayIndex(dkey(d)) <= from) break;
      d = addDays(d, Math.max(0, dayIndex(b.to) - from));
    }
    return d;
  }
  const planAdj = (pl, p = S.profile) => (pl.type === "lose" ? -1 : 1.2) * (planKgWeek(pl, p) * 7700) / 7;
  const weightDates = () => { const tk = todayKey(); return Object.keys(S.weights).filter(k => k <= tk && dateKeyOK(k)).sort(); };
  const curWeight = () => { const keys = weightDates(); return keys.length ? S.weights[keys[keys.length - 1]] : S.profile.weight; };
  // ---------- тренд веса: сглаживание дневных скачков (вода, соль) ----------
  // ежедневный ряд с интерполяцией между взвешиваниями и экспоненциальное сглаживание (α = 0,2)
  let trendCache = null;
  function trendSeries() {
    const ent = weightDates().map(k => [k, S.weights[k]]);
    const sig = todayKey() + ":" + JSON.stringify(ent); // синхронизация может исправить старый вес, не меняя последний
    if (trendCache && trendCache.sig === sig) return trendCache.map;
    const map = {};
    if (ent.length) {
      let i = 0, t = ent[0][1];
      const end = todayKey(), last = ent[ent.length - 1][0];
      for (let d = fromKey(ent[0][0]); dkey(d) <= end; d = addDays(d, 1)) {
        const k = dkey(d);
        // 2.1.536: после последнего взвешивания тренд не сдвигается сам: меняется только от новых записей веса
        if (k > last) { map[k] = t; continue; }
        while (i < ent.length - 1 && ent[i + 1][0] <= k) i++;
        let v = ent[i][1];
        if (i < ent.length - 1 && ent[i][0] < k) { const a = dayIndex(ent[i][0]), b = dayIndex(ent[i + 1][0]); v = ent[i][1] + ((ent[i + 1][1] - ent[i][1]) * (dayIndex(k) - a)) / (b - a); }
        t = k === ent[0][0] ? v : t + 0.2 * (v - t);
        map[k] = t;
      }
    }
    trendCache = { sig, map };
    return map;
  }
  // тренд надёжен, если за 4 недели не меньше 3 взвешиваний
  function weightTrend() {
    const ent = weightDates(), since = dkey(addDays(new Date(), -28));
    if (ent.filter((k) => k >= since).length < 3) return null;
    const m = trendSeries(), tk = todayKey(), wk = dkey(addDays(new Date(), -7));
    if (m[tk] == null || m[wk] == null) return null;
    return { now: m[tk], perWeek: m[tk] - m[wk], at: (k) => m[k] };
  }
  // расход по факту за 28 дней, заканчивая днём «off» дней назад: средняя записанная еда минус изменение сглаженного веса
  function adaptWin(off) {
    const N = 28, end = addDays(new Date(), -off), start = addDays(end, -(N - 1)), sk = dkey(start), ek = dkey(end);
    const keys = []; for (let d = new Date(start); dkey(d) <= ek; d = addDays(d, 1)) { const k = dkey(d); if (isLogged(k)) keys.push(k); }
    if (keys.length < 20) return null; // нужны почти все дни, иначе недозапись исказит расчёт
    const wk = weightDates().filter((k) => k >= dkey(addDays(start, -3)) && k <= dkey(addDays(end, 1)));
    if (wk.length < 4 || dayIndex(wk[wk.length - 1]) - dayIndex(wk[0]) < 14) return null;
    // сглаживанию тренда нужно время разогнаться: окно не раньше чем через 10 дней после первого взвешивания
    const first = weightDates()[0]; if (!first || sk < dkey(addDays(fromKey(first), 10))) return null;
    const TS = trendSeries(); if (TS[sk] == null || TS[ek] == null) return null;
    const dW = TS[ek] - TS[sk], slope = dW / (N - 1), avg = keys.reduce((a, k) => a + totals(k).k, 0) / keys.length;
    return { dW, slope, avg, real: avg - slope * 7700, days: keys.length };
  }
  // ---------- уточнение расхода по данным: что ел и как менялся тренд веса за 4 недели ----------
  // 27.11 (симуляция похудения tests/ui/losesim.py): за 3 недели колебания воды (±0,5 кг) сопоставимы с самим похудением,
  // и у людей, которые всё делали правильно, норма «прыгала» туда-обратно. Теперь 4 недели, порог 200 ккал или 10%,
  // и вывод должен подтвердиться и неделю назад (то же направление), иначе это вода
  function adaptInfo() {
    if (manualOn() || brkOn() || (S.plan && planInfo().reached)) return null;
    const P = S.plan, goal = P ? P.type : S.profile.goal, w = adaptWin(1), w2 = adaptWin(8); if (!w || !w2) return null;
    const n = calcNorm();
    if (w.avg < n.bmr * 0.85) return null; // явно записано не всё (норма на похудении бывает около 0,9 базового обмена)
    const base = n.tdee / n.ar, cur = n.tdee, lim = Math.max(200, cur * 0.1);
    const r = clamp(w.real / base, 0.8, 1.2), next = base * r;
    if (Math.abs(next - cur) < lim) return null; // небольшие расхождения это вода и неточность записей
    const next2 = base * clamp(w2.real / base, 0.8, 1.2); if (Math.sign(next2 - cur) !== Math.sign(next - cur) || Math.abs(next2 - cur) < lim * 0.75) return null;
    // с целью по весу уточняем норму, только если темп заметно расходится с планом и в нужную сторону
    const rate = (goal === "lose" ? -w.slope : w.slope) * 7, planRate = P ? planKgWeekEff(P) : 0;
    if (P && (goal === "lose" || goal === "gain")) {
      const spendsLess = next < cur; // тратит меньше расчётного
      if (goal === "lose" && (spendsLess ? rate > planRate * 0.8 : rate < planRate * 1.1)) return null;
      if (goal === "gain" && (spendsLess ? rate < planRate * 1.1 : rate > planRate * 0.8)) return null;
    }
    // за один шаг меняем не больше чем на 10%
    const rr = clamp(r, n.ar * 0.9, n.ar * 1.1);
    const nk = (() => { const sv = S.profile.adapt; S.profile.adapt = { r: rr }; const k = calcNorm().k; S.profile.adapt = sv; return k; })();
    if (Math.abs(nk - n.k) < 50) return null; // норма упёрлась в безопасный минимум: предлагать нечего
    return { avg: Math.round(w.avg / 10) * 10, dW: w.dW, real: Math.round(w.real / 10) * 10, cur: Math.round(cur / 10) * 10, r: rr, days: w.days, nk, rate, planRate };
  }
  // ---------- плато: 3 недели вес не идёт к цели ----------
  function plateauInfo() {
    const pi = S.plan && planInfo();
    if (manualOn() || brkOn() || (pi && (!pi.forecast || pi.reached))) return null;
    const goal = S.plan ? S.plan.type : S.profile.goal; if (goal !== "lose" && goal !== "gain") return null;
    const dates = weightDates(), first = dates[0], today = dayIndex(todayKey());
    if (!first || today - dayIndex(first) < 42) return null; // первые 6 недель не называем плато
    if (S.plan && today - dayIndex(planSince(S.plan)) < 21) return null;
    const TS = trendSeries(), a = TS[dkey(addDays(new Date(), -21))], b = TS[todayKey()];
    if (a == null || b == null || dates.filter((k) => k >= dkey(addDays(new Date(), -21))).length < 3) return null;
    const dW = b - a, stuck = goal === "lose" ? dW > -0.2 : dW < 0.15;
    if (!stuck) return null;
    let logged = 0; for (let i = 1; i <= 21; i++) if (isLogged(dkey(addDays(new Date(), -i)))) logged++;
    return { goal, dW, logged };
  }
  // долгий дефицит: предлагаем неделю на поддержании раз в 12 недель
  function breakInfo() {
    const P = S.plan; if (!P || P.type !== "lose" || manualOn()) return null;
    const tk = todayKey(); if (S.settings.brkSkip && S.settings.brkSkip > tk) return null;
    const windows = breakWindows(P), last = windows[windows.length - 1], started = planSince(P);
    const since = last && last.to > started ? last.to : started, d = dayIndex(tk) - dayIndex(since);
    if (d < 84) return null;
    const pi = planInfo(); if (!pi || !pi.forecast || pi.reached || Math.abs(P.target - pi.tw) < 1.5) return null; // у цели паузу не предлагаем
    const ws = weightAt(since), kg = ws != null ? r1(ws - pi.tw) : 0;
    return { w: Math.floor(d / 7), kg: kg > 0.5 ? kg : 0 };
  }
  const weightAt = (k) => { const e = Object.entries(S.weights).filter(([d]) => d <= k).sort((a, b) => a[0].localeCompare(b[0])); return e.length ? e[e.length - 1][1] : null; };
  // +m месяцев без перескока: 31 января + 1 = 28 (29) февраля, а не 3 марта
  const addMonths = (d, m) => { const x = new Date(d), day = x.getDate(); x.setDate(1); x.setMonth(x.getMonth() + m); x.setDate(Math.min(day, new Date(x.getFullYear(), x.getMonth() + 1, 0).getDate())); return x; };
  // реальный темп: если калорийность упёрлась в безопасный минимум, темп ниже выбранного
  function planEnergyGap(pl, p = S.profile) {
    const n = calcNorm(p, Object.assign({}, pl, { brk: null, brks: [] }));
    return pl.type === "lose" ? n.tdee - n.k : n.k - n.tdee;
  }
  function planKgWeekEff(pl, p = S.profile) {
    const ach = (planEnergyGap(pl, p) * 7) / 7700 / (pl.type === "lose" ? 1 : 1.2);
    return Math.max(0.05, Math.min(planKgWeek(pl, p), ach));
  }
  function planNote(pi) {
    if (pi.reached) return "Цель достигнута. Можно закрепить результат на поддержании или поставить новую цель.";
    if (pi.wk < 2) return "В первые две недели вес колеблется из-за воды и соли. Темп станет понятен после второй недели.";
    if (pi.wrong) return `Вес идёт в другую сторону. Проверь, что записываешь всё, включая напитки и перекусы, и держись нормы ${fmt(norm().k)} ккал. Если так уже несколько недель, пересчитай план от текущего веса.`;
    if (pi.diff <= -1.5) return "Отставание заметное. Чаще попадай в норму калорий и пересчитай план от текущего веса, чтобы этапы снова стали реальными.";
    if (pi.diff <= -0.6) return "Небольшое отставание нормально: вес колеблется день ото дня. Если отстаёшь уже несколько недель, пересчитай план от текущего веса.";
    if (pi.diff >= 1.5) return "Идёшь заметно быстрее плана. Если держать норму тяжело или падают силы, выбери спокойный темп.";
    return "Отмечай вес раз в несколько дней утром, чтобы прогресс считался точнее.";
  }
  // 2.1.423: при отставании план не начинается заново, а сдвигается на отставание: старт и пройденный путь сохраняются, срок цели позже
  // настоящее начало цели: отметка since (ставит planSlip), иначе дата старта, но не раньше первого взвешивания
  function planSince(pl) {
    if (pl.since && /^\d{4}-\d\d-\d\d$/.test(pl.since)) return pl.since > pl.startDate ? pl.since : pl.startDate;
    const f = weightDates()[0]; // первое взвешивание: вес записывается в анкете, до цели
    return f && f > pl.startDate ? f : pl.startDate;
  }
  function planSlip() {
    if (!S.plan || planEnergyGap(S.plan) <= 0) return;
    S.plan.since = planSince(S.plan); // до сдвига: дальше старт уедет в прошлое, а этапы до этой даты не показываем
    // отставание или опережение по тренду переводим в дни и двигаем дату старта (две итерации из‑за недели на поддержании).
    // если сдвиг ушёл бы позже сегодняшнего дня, пройденного пути нет (вес у старта или ушёл в другую сторону): тогда старт = текущий вес
    for (let i = 0; i < 2; i++) {
      const pi = planInfo(); if (!pi || pi.reached) return;
      const lag = Math.round((-pi.diff / pi.kw) * 7); if (!lag) return;
      const sd = addDays(fromKey(S.plan.startDate), lag), t = fromKey(todayKey());
      if (sd > t) { S.plan.start = r1(pi.tw); S.plan.startDate = todayKey(); return; }
      S.plan.startDate = dkey(sd);
    }
  }
  function planInfo(pl = S.plan) {
    if (!pl) return null;
    const sign = pl.type === "lose" ? -1 : 1, total = Math.abs(pl.target - pl.start), since = planSince(pl);
    const cur = curWeight(), T = weightTrend(), tw = T ? T.now : cur;
    // 2.1.539: этап и цель засчитываются, только если средний вес не хуже отметки 7 дней подряд: один день воды или редкие взвешивания ничего не решают
    // 2.1.549: этап отмечается сразу, как средний вес дошёл до отметки (в пределах его периода), и не снимается от воды: достаточно одного дня, когда тренд был у отметки
    // пройден ли этап, решает сглаженная линия веса за всю историю: она есть при любой частоте взвешиваний и не меняется задним числом.
    // Раньше здесь был weightTrend (нужно 3 взвешивания за 4 недели): при взвешивании раз в 2 недели он то был, то нет, и этапы снимались и возвращались через день
    const TS = trendSeries();
    const reachedSince = (exp, from) => { if (!from) return false; const now0 = new Date(); let d = new Date(from), n = 0; for (; d <= now0 && n < 400; d = addDays(d, 1), n++) { const v = TS[dkey(d)]; if (v != null && sign * (r1(v) - exp) >= 0) return true; } return false; }; // с точностью до 0,1 кг, как вес показан: сглаженный вес подходит к постоянному весу бесконечно близко, но не равен ему
    // без тренда (меньше 3 взвешиваний за 4 недели) цель засчитывают два последних взвешивания подряд у цели, не дальше 60 дней друг от друга: одно может быть водой
    const lastTwo = (() => { const ws = weightDates(); if (ws.length < 2) return null; const a = ws[ws.length - 2], b = ws[ws.length - 1]; return dayIndex(b) - dayIndex(a) <= 60 ? [S.weights[a], S.weights[b]] : null; })();
    const holds = (exp) => T ? sign * (r1(T.now) - exp) >= 0 : !!lastTwo && lastTwo.every((w) => sign * (w - exp) >= 0);
    const core = [pl.type, pl.start, pl.startDate, pl.target, pl.pace].join("|");
    const pastMs = pl.ms && typeof pl.ms.sig === "string" && pl.ms.sig.indexOf(core + "|") === 0 ? pl.ms : null;
    const done = clamp((sign * ((sign > 0 ? Math.min(tw, cur) : Math.max(tw, cur)) - pl.start)) / (total || 1), 0, 1), near = sign * (tw - pl.target);
    // После подтверждения цели такой же гистерезис, как у обычного этапа: одно колебание весов не открывает её снова.
    const reached = holds(pl.target) || (!!pastMs && !!pastMs.finish && sign * (tw - pl.target) >= -0.5); // уже засчитанная цель снимается, только если средний вес ушёл назад больше чем на 0,5 кг
    // Не рисуем этапы и даты, если расчётная норма не ведёт вес в нужную сторону.
    if (sign * (pl.target - pl.start) <= 0 || planEnergyGap(pl) <= 0) return { forecast: false, stage: null, sign, total, kw: 0, km: 0, weeks: 0, end: null, expected: null, cur, done: reached ? 1 : Math.min(done, 0.99), diff: 0, ms: [], hid: 0, msFrom: pl.start, since, reached, wk: 0, tw, trend: T, wrong: false };
    const kw = planKgWeekEff(pl);
    const now = new Date(), tk = todayKey(), sd = fromKey(pl.startDate), start = dayIndex(pl.startDate), day = dayIndex(tk), windows = breakWindows(pl);
    const weeks = Math.max(1, total / kw), end = postponed(addDays(sd, Math.round(weeks * 7)), windows, start);
    const wElapsed = Math.max(0, (day - start - breakDays(windows, start, day)) / 7);
    const expected = pl.start + sign * Math.min(total, kw * wElapsed), diff = sign * (tw - expected);
    const milestone = (d, exp) => { const past = d <= now; return { d, exp, past, cur: false, w: past ? weightAt(dkey(d)) : null }; };
    const ms = [];
    // 20–400 кг и минимум 0,05 кг в неделю укладываются в 1800 месяцев; не крутимся на битых датах.
    for (let i = 1; i <= 1800; i++) {
      const due = addMonths(sd, i), d = postponed(due, windows, start);
      if (!Number.isFinite(+d) || !Number.isFinite(+end) || d >= end) break;
      const exp = r1(pl.start + sign * kw * ((dayIndex(dkey(due)) - start) / 7));
      if (sign * (pl.target - exp) <= 0) break; // округление не создаёт второй «финиш»
      ms.push(milestone(d, exp));
    }
    ms.push(milestone(end, pl.target)); // последний этап совпадает с целью и сроком плана
    // 2.1.470: этап пройден, если до него дошёл средний вес; откат возвращает на прежний этап,
    // но пройденный этап (pl.ms.c, ставит checkStage) снимается, только если средний вес ушёл назад больше чем на 0,5 кг, а снятый снова засчитывается только по полному весу (иначе номер этапа дёргался бы от воды)
    let hid = 0;
    while (hid < ms.length - 1 && dkey(ms[hid].d) <= since) hid++;
    ms.forEach((m, i) => { m.ok = i === ms.length - 1 ? reached : reachedSince(m.exp, i ? ms[i - 1].d : sd); });
    { let gap = false; for (let i = 0; i < ms.length - 1; i++) { if (!ms[i].ok) gap = true; else if (gap) ms[i].ok = false; } if (gap && ms.length) ms[ms.length - 1].ok = false; } // 2.1.537: пройденные этапы идут подряд с начала
    // 2.1.543: в текущем месяце показываем этап этого месяца, даже если прошлый ещё ждёт подтверждения веса
    const nx0 = ms.find((m) => !m.ok), ps = ms.find((m) => m.d > now) || (nx0 && !nx0.ok ? ms[ms.length - 1] : null), nx = nx0 && ps && nx0.d <= now && ps !== nx0 ? ps : nx0; if (nx) nx.cur = true; // срок плана прошёл, а цель не достигнута: текущим остаётся последний этап (цель), а не прошлый просроченный
    // 2.1.470: этапы, закончившиеся до настоящего начала цели (появляются, когда «Замедлить темп» / «Пересчитать план» сдвигают старт назад), не показываем
    if (nx && ms.indexOf(nx) < hid) hid = ms.indexOf(nx);
    let stage = null;
    if (nx) { const i = ms.indexOf(nx), from = i ? ms[i - 1].exp : pl.start; stage = { n: i + 1 - hid, from, to: nx.exp, d: nx.d, last: i === ms.length - 1, frac: clamp((sign * (tw - from)) / (Math.abs(nx.exp - from) || 1), 0, 0.99) }; if (DEMO && pl.dfr) stage.frac = pl.dfr; } // 2.1.463: демо для скриншота задаёт процент этапа
    return { forecast: true, stage, sign, total, kw, km: kw * 4.345, weeks, end, expected, cur, done: reached ? 1 : Math.min(done, 0.99), diff, ms: ms.slice(hid), hid, msFrom: hid ? ms[hid - 1].exp : pl.start, since, reached, // одно взвешивание у цели, а средний вес ещё не дошёл: 99%, не 100%
      wk: wElapsed, tw, trend: T, wrong: wElapsed >= 2 && sign * (tw - pl.start) <= -0.5 };
  }
  // ручная норма с пустыми калориями (стёрли поле) не считается: иначе проценты делятся на ноль
  function norm(day) { const m = S.profile.manual; return m.on && m.k > 0 ? { k: m.k, p: m.p, f: m.f, c: m.c } : calcNorm(S.profile, S.plan, day); }
  // тренировочные дни: норма выше в день тренировки и ниже в день отдыха, недельная сумма та же. Разница идёт в углеводы
  const wdIdx = (k) => (fromKey(k).getDay() + 6) % 7; // 0 = понедельник
  function trainSet() { const t = S.profile.train || {}; return !manualOn() && t.n > 0 && Array.isArray(t.days) && t.days.length > 0; }
  function planTrain(k) { const t = S.profile.train; return !!(t.days && t.days.includes(wdIdx(k)) && (!t.since || k >= t.since)); }
  function isTrainDay(k) { const ov = (S.trainOv || {})[k]; return ov != null ? ov : planTrain(k); }
  function trainDelta(k) {
    if (!trainSet()) return 0;
    const tr = trainSpread(k);
    return isTrainDay(k) ? tr.train : tr.rest;
  }
  const pastNorm = (k) => k < todayKey() ? S.normDays[k] : null;
  function normFor(k) {
    const p = pastNorm(k);
    if (p) return { k: p.k, p: p.p, f: p.f, c: p.c };
    const b = norm(k), d = trainDelta(k);
    return d ? Object.assign({}, b, { k: b.k + d, c: Math.max(0, Math.round(b.c + d / 4)) }) : b;
  }
  const dayEntries = (k) => S.days[k] || [];
  // У записей «только ккал» нули БЖУ не являются измеренными нулями.
  const kcalOnly = (e) => +e.k > 0 && !Number(e.p) && !Number(e.f) && !Number(e.c);
  const unknownMacroKcal = (L) => L.reduce((n, e) => n + (kcalOnly(e) ? +e.k : 0), 0);
  function proteinStatus(L, p, target, missing = unknownMacroKcal(L)) {
    if (!(target > 0)) return "unset";
    if (p + 1e-8 >= target) return "ready";
    return missing > 0 && p + missing / 4 + 1e-8 >= target ? "unknown" : "below";
  }
  const proteinDataText = (key) => ({
    ru: { missing: "В части блюд БЖУ не указаны.", unknown: "Не хватает данных по белку: в части блюд указаны только ккал.", limited: "Среднее только по дням с полными данными." },
    en: { missing: "Some foods don’t have macros recorded.", unknown: "There’s not enough protein data: some foods only have calories recorded.", limited: "Average based only on days with complete data." },
    kk: { missing: "Кей тағамдарда БЖК көрсетілмеген.", unknown: "Ақуыз туралы дерек жеткіліксіз: кей тағамдарда тек ккал көрсетілген.", limited: "Орташа мән тек дерегі толық күндер бойынша есептелген." },
    uz: { missing: "Ba’zi taomlarda oqsil, yog‘ va uglevodlar ko‘rsatilmagan.", unknown: "Oqsil bo‘yicha ma’lumot yetarli emas: ba’zi taomlarda faqat kkal yozilgan.", limited: "O‘rtacha qiymat faqat ma’lumoti to‘liq kunlar bo‘yicha hisoblangan." },
  }[I18N.LANG] || { missing: "В части блюд БЖУ не указаны.", unknown: "Не хватает данных по белку: в части блюд указаны только ккал.", limited: "Среднее только по дням с полными данными." })[key];
  const totals = (k) => {
    const t = dayEntries(k).reduce((a, e) => { a.k += e.k; a.p += e.p; a.f += e.f; a.c += e.c; return a; }, { k: 0, p: 0, f: 0, c: 0 });
    // Записи содержат целые ккал и десятые грамма. Убираем погрешность сложения, не округляя до целых.
    for (const f of ["k", "p", "f", "c"]) t[f] = Math.round(t[f] * 1e8) / 1e8;
    return t;
  };
  const percentOf = (v, n) => n > 0 ? Math.round(v * 100 / n) : 0;
  const scaleFood = (f, g) => ({ k: (f.k * g) / 100, p: (f.p * g) / 100, f: (f.f * g) / 100, c: (f.c * g) / 100 });
  // баланс недели: сумма (норма − съедено) за прошедшие дни недели с записями
  function weekBalance(k) {
    const d = fromKey(k), mon = monday(d);
    let bal = 0, days = 0;
    for (let x = new Date(mon); dkey(x) !== k; x = addDays(x, 1)) { const kk = dkey(x); if (dayEntries(kk).length) { bal += normFor(kk).k - totals(kk).k; days++; } }
    return { bal, days };
  }
  // норма дня с переносом недобора/перебора прошлых дней недели (до 25%)
  const carryOn = (k) => pastNorm(k)?.carry ?? (!!S.settings.carry && (manualOn() || !brkOn(S.plan, k)));
  function dayNorm(k) { const saved = pastNorm(k); if (saved) return saved.effective; const nm = normFor(k).k; if (!carryOn(k)) return nm; const wb = weekBalance(k), lo = Math.min(nm, calorieFloor(S.profile)); // перенос перебора не опускает норму ниже безопасного минимума (как и сама расчётная норма)
    return Math.round(Math.max(lo, nm + clamp(wb.bal, -nm * 0.25, nm * 0.25))); }
  // 2.1.562 (владелец: прошлая неделя была зелёной, после «Замедлить темп» стала оранжевой): нормы прошлых дней
  // замораживаются при первом же открытии, пока план ещё старый. Раньше дни до 15.12 без сохранённой нормы
  // считались заново по текущему плану. at = 1: настоящая сохранённая норма с другого телефона всегда важнее.
  function freezePastNorms() {
    if (DEMO || !S.onboarded) return false;
    const tk = todayKey(); let ch = false, fix = null, real = S.plan;
    try { // разово: у владельца темп сменили 14.12 с умеренного на спокойный, дни до этого считаем по прежнему темпу
      if (S.plan && S.plan.type === "gain" && !localStorage.getItem("porsiya.v1.nfix1") && String(tg && tg.initDataUnsafe && tg.initDataUnsafe.user && tg.initDataUnsafe.user.id) === "7522707503") fix = Object.assign({}, S.plan, { pace: 1, kadj: 0 });
    } catch (e) {}
    try {
      for (let i = 60; i >= 1; i--) {
        const k = dkey(addDays(new Date(), -i)); if (k >= tk || S.normDays[k] || !dayEntries(k).length) continue;
        S.plan = fix && k < "2026-12-14" ? fix : real;
        const { k: base, p, f, c } = normFor(k), effective = dayNorm(k), carry = carryOn(k);
        if (!(base > 0) || !Number.isFinite(effective) || effective <= 0) continue;
        S.normDays[k] = { k: base, p, f, c, effective, carry, at: 1 }; ch = true;
      }
    } finally { S.plan = real; }
    if (fix) try { localStorage.setItem("porsiya.v1.nfix1", "1"); } catch (e) {}
    return ch;
  }
  function rememberTodayNorm() {
    freezePastNorms();
    const k = todayKey();
    if (!S.onboarded || !dayEntries(k).length) return false;
    const { k: base, p, f, c } = normFor(k), effective = dayNorm(k), carry = carryOn(k);
    const value = { k: base, p, f, c, effective, carry };
    if (!Number.isFinite(effective) || effective <= 0 || !(base > 0)) return false;
    const prev = S.normDays[k];
    if (prev && Object.keys(value).every(key => value[key] === prev[key])) return false;
    S.normDays[k] = { ...value, at: Date.now() };
    return true;
  }
  // серия: дни подряд, в которых есть хотя бы одна запись
  // ---------- серия, заморозки, очки, достижения ----------
  const isLogged = (k) => dayEntries(k).length > 0;
  const isFrozen = (k) => !!(S.game && S.game.frozen && S.game.frozen.includes(k));
  function streakInfo() {
    const tk = todayKey(), today = isLogged(tk);
    let d = today ? new Date() : addDays(new Date(), -1), n = 0, start = null;
    while (isLogged(dkey(d)) || isFrozen(dkey(d))) { if (isLogged(dkey(d))) { n++; start = dkey(d); } d = addDays(d, -1); }
    const keys = Object.keys(S.days).filter(isLogged).concat((S.game && S.game.frozen) || []).sort();
    let best = 0, run = 0, prev = null;
    keys.forEach((k) => { if (k === prev) return; const cont = prev && dkey(addDays(fromKey(prev), 1)) === k; run = cont ? run + (isLogged(k) ? 1 : 0) : (isLogged(k) ? 1 : 0); best = Math.max(best, run); prev = k; });
    return { n, today, risk: !today && n > 0, best: Math.max(best, n), start, freezes: (S.game && S.game.fz) || 0 };
  }
  const MILES = [3, 7, 14, 30, 60, 100];
  function gameInit() {
    if (!S.game) S.game = { fz: 0, frozen: [], fzAward: "", seen: null };
    // заморозка спасает пропущенные дни, если серия была
    const st0 = streakInfo();
    let y = addDays(new Date(), -1), used = 0;
    // 2.1.354 (владелец: «не надо такое»): заморозки больше не выдаются и не тратятся; уже замороженные прошлые дни серию не рвут
    if (false && !isLogged(dkey(y)) && !isFrozen(dkey(y))) {
      let back = y, miss = [];
      while (!isLogged(dkey(back)) && !isFrozen(dkey(back)) && miss.length < 3) { miss.push(dkey(back)); back = addDays(back, -1); }
      if ((isLogged(dkey(back)) || isFrozen(dkey(back))) && miss.length <= S.game.fz) { S.game.frozen.push(...miss); S.game.fz -= miss.length; used = miss.length; }
    }
    if (!S.game.seen2 || S.game.v !== 3) { S.game.seen2 = {}; achList().forEach((t) => (S.game.seen2[t.id] = t.st)); S.game.v = 3; S.game.fresh = []; S.game.unread = 0; }
    save();
    return used;
  }
  function awardFreeze() {
    return false; // 2.1.354: заморозки убраны
    const st = streakInfo();
    if (st.n && st.n % 7 === 0 && S.game.fzAward !== st.start + ":" + st.n && S.game.fz < 2) { S.game.fz++; S.game.fzAward = st.start + ":" + st.n; save(); return true; }
    return false;
  }
  function runs(keys, pred) { let best = 0, cur = 0, prev = null; keys.forEach((k) => { const ok = pred(k); const cont = prev && dkey(addDays(fromKey(prev), 1)) === k; cur = ok ? (cont ? cur + 1 : 1) : 0; if (!ok) cur = 0; best = Math.max(best, cur); prev = k; }); return best; }
  function gameStats() {
    const keys = Object.keys(S.days).filter(isLogged).sort(), nm = norm();
    let photos = 0, entries = 0, inNorm = 0, proDays = 0, xp = 0, todayXp = 0, bfDays = 0, fullDays = 0, early = 0, lightEve = 0, sweetOk = 0, proMeals = 0;
    const T = {}; keys.forEach((k) => (T[k] = totals(k)));
    keys.forEach((k) => {
      const t = T[k], arr = S.days[k];
      entries += arr.length; photos += arr.filter((e) => e.src === "photo").length;
      const nk = dayNorm(k); if (Math.abs(t.k - nk) <= nk * 0.1) inNorm++; if (t.p >= normFor(k).p * 0.95) proDays++;
      if (arr.some((e) => e.meal === "breakfast")) bfDays++;
      if (["breakfast", "lunch", "dinner"].every((m) => arr.some((e) => e.meal === m))) fullDays++;
      if (arr.some((e) => e.meal === "breakfast" && new Date(e.t).getHours() < 10)) early++;
      const mk = (m) => arr.filter((e) => e.meal === m).reduce((a, e) => a + e.k, 0), mp = (m) => arr.filter((e) => e.meal === m).reduce((a, e) => a + e.p, 0);
      if (mk("dinner") > 0 && t.k >= nk * 0.6 && mk("dinner") <= t.k * 0.35) lightEve++;
      if (t.k >= nk * 0.6 && sugarK(arr) <= t.k * 0.1) sweetOk++;
      if (["breakfast", "lunch", "dinner"].every((m) => mp(m) >= 20)) proMeals++;
    });
    // выходные в норме: суббота и воскресенье одной недели
    let weekends = 0; keys.forEach((k) => { const d = fromKey(k); if (d.getDay() !== 6) return; const sun = dkey(addDays(d, 1)); if (sun >= todayKey()) return; /* 2.1.308: выходные засчитываются, только когда воскресенье закончилось */ const ok = (x) => T[x] && Math.abs(T[x].k - dayNorm(x)) <= dayNorm(x) * 0.1 && T[x].f <= normFor(x).f + 25 && T[x].p >= normFor(x).p * 0.9; /* 2.1.309 (владелец): жиры не больше нормы + 25 г, белок не меньше 90% нормы */ if (ok(k) && ok(sun)) weekends++; });
    // разнообразие: разных блюд за 30 дней
    const names = new Set(); for (let i = 0; i < 30; i++) dayEntries(dkey(addDays(new Date(), -i))).forEach((e) => names.add(e.n.trim().toLowerCase()));
    // возвращения: после пропуска снова 3 дня подряд
    let comeback = 0; { let gap = false, run = 0; const all0 = []; if (keys.length) for (let d = fromKey(keys[0]); dkey(d) <= todayKey(); d = addDays(d, 1)) all0.push(dkey(d)); all0.forEach((k) => { if (T[k]) { run++; if (gap && run === 3) { comeback++; gap = false; } } else { if (run) gap = true; run = 0; } }); }
    const all = []; if (keys.length) for (let d = fromKey(keys[0]); dkey(d) <= todayKey(); d = addDays(d, 1)) all.push(dkey(d));
    const has = (k) => !!T[k];
    const proRun = runs(all, (k) => has(k) && T[k].p >= normFor(k).p * 0.95);
    const carbRun = runs(all, (k) => has(k) && T[k].c >= normFor(k).c * 0.9);
    const fatRun = runs(all, (k) => has(k) && T[k].f <= normFor(k).f * 1.1);
    const noOver = runs(all, (k) => has(k) && T[k].k <= dayNorm(k) * 1.1);
    const surplus = runs(all, (k) => has(k) && T[k].k >= dayNorm(k) * 0.95);
    const wk = weightDates().map(k => [k, S.weights[k]]);
    const w0 = S.plan ? S.plan.start : wk.length ? wk[0][1] : S.profile.weight, wc = curWeight();
    const pi = S.plan ? planInfo() : null;
    const wks = {}; keys.forEach((k) => { const w = dkey(monday(fromKey(k))); if (Math.abs(T[k].k - dayNorm(k)) <= dayNorm(k) * 0.1) wks[w] = (wks[w] || 0) + 1; });
    const goodWeeks = Object.values(wks).filter((v) => v >= 5).length;
    const precise = keys.filter((k) => Math.abs(T[k].k - dayNorm(k)) <= dayNorm(k) * 0.05).length;
    const balanced = keys.filter((k) => T[k].p >= normFor(k).p * 0.9 && Math.abs(T[k].c - normFor(k).c) <= normFor(k).c * 0.15 && Math.abs(T[k].f - normFor(k).f) <= normFor(k).f * 0.15).length;
    const proKg = keys.filter((k) => T[k].p >= (weightAt(k) || S.profile.weight) * 1.8).length;
    const wkSet = new Set(wk.map(([k]) => dkey(monday(fromKey(k)))));
    let weighWeeks = 0; { let m = monday(new Date()); if (!wkSet.has(dkey(m))) m = addDays(m, -7); while (wkSet.has(dkey(m))) { weighWeeks++; m = addDays(m, -7); } }
    let bestWW = 0, wrun = 0; [...wkSet].sort().forEach((k, i, a) => { wrun = i && dkey(addDays(fromKey(a[i - 1]), 7)) === k ? wrun + 1 : 1; bestWW = Math.max(bestWW, wrun); });
    const wAvg = {}; wk.forEach(([k, v]) => { const m = dkey(monday(fromKey(k))); (wAvg[m] = wAvg[m] || []).push(v); });
    const wl = Object.keys(wAvg).sort().map((m) => [m, wAvg[m].reduce((a, b) => a + b, 0) / wAvg[m].length]);
    let clean = 0; for (let i = 1; i < wl.length; i++) { if (dkey(addDays(fromKey(wl[i - 1][0]), 7)) !== wl[i][0]) continue; const ch = ((wl[i][1] - wl[i - 1][1]) / wl[i - 1][1]) * 100; if (ch >= 0.1 && ch <= 0.5) clean++; }
    // ровный вес: недели, где средний вес изменился не больше чем на 0,5%
    let stableW = 0; for (let i = 1; i < wl.length; i++) { if (dkey(addDays(fromKey(wl[i - 1][0]), 7)) !== wl[i][0]) continue; if (Math.abs((wl[i][1] - wl[i - 1][1]) / wl[i - 1][1]) * 100 <= 0.5) stableW++; }
    return { early, lightEve, sweetOk, proMeals, weekends, variety: names.size, comeback, stableW, goodWeeks, precise, balanced, proKg, weighWeeks: Math.max(weighWeeks, bestWW), clean, w0,
      lostPct: Math.max(0, ((w0 - wc) / w0) * 100), gainedPct: Math.max(0, ((wc - w0) / w0) * 100),
      wkSer: wkSerBest(), own: S.my.length + S.combos.length, days: keys.length, photos, entries, inNorm, proDays, bfDays, fullDays, weights: wk.length, combos: S.combos.length,
      proRun, carbRun, fatRun, noOver, surplus, planMs: pi ? pi.ms.filter((m) => m.ok).length + pi.hid : 0, planDone: pi && pi.reached ? 1 : 0, todayXp: 0 };
  }
  // бесконечные этапы: дальше ряд продолжается ×1,5
  // 2.1.281: лучшая серия недель подряд с выполненным заданием недели (недели без задания серию не рвут и не продлевают: их нет в истории)
  function wkSerBest() {
    try { const w = S.wk; if (!w || !wkOn()) return 0; let b = Math.max(0, +w.best || 0, +w.st || 0), c = 0;
      (Array.isArray(w.h) ? w.h : []).filter((x) => x && typeof x === "object").sort((a, b2) => (String(a.w) < String(b2.w) ? -1 : 1)).forEach((x, i, a) => { if (x.pz) return; /* 2.1.669: пауза серию не рвёт и не продлевает */ const gap = i && dkey(addDays(fromKey(String(a[i - 1].w)), 7)) !== x.w; c = x.ok ? (gap ? 1 : c + 1) : 0; if (c > b) b = c; }); // по истории считаем строго подряд, дальше серию ведёт w.st
      return Math.min(b, 520); } catch (e) { return 0; }
  }
  function tierAt(base, i) { if (i < base.length) return base[i]; let v = base[base.length - 1]; for (let j = base.length; j <= i; j++) v = Math.round((v * 1.5) / (v >= 10 ? 5 : 0.5)) * (v >= 10 ? 5 : 0.5); return v; }
  // иллюстрации достижений: белый рисунок в несколько слоёв прозрачности на градиенте, как карточки БЖУ на главной; неполученные серые
  const ACH_ART = {"streak": "<path d=\"M14 52l36-8M14 44l36 8\" stroke=\"#fff\" stroke-opacity=\"0.45\" stroke-width=\"6\" stroke-linecap=\"round\" stroke-linejoin=\"round\" fill=\"none\"/><circle cx=\"50\" cy=\"44\" r=\"3\" fill=\"#fff\"/><circle cx=\"50\" cy=\"52\" r=\"3\" fill=\"#fff\"/> <path d=\"M32 4c5 9 15 13 15 27a15 15 0 0 1-30 0c0-8 4-12 7-15 0 6 2 9 5 9-1-10 1-16 3-21z\" fill=\"#fff\" fill-opacity=\"0.38\"/> <path d=\"M32 18c3 7 10 10 10 18a10 10 0 0 1-20 0c0-5 2-8 5-10 0 4 1 6 3 6-1-7 0-10 2-14z\" fill=\"#fff\" fill-opacity=\"0.7\"/> <path d=\"M32 30c2 4 5 6 5 10a5 5 0 0 1-10 0c0-4 3-6 5-10z\" fill=\"#fff\"/><path d=\"M22.5 24c-1.6 2.5-2.5 5.5-2.5 8.5\" stroke=\"#fff\" stroke-opacity=\"1\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" fill=\"none\"/> <circle cx=\"18\" cy=\"14\" r=\"1.5\" fill=\"#fff\" fill-opacity=\"0.8\"/><circle cx=\"47\" cy=\"10\" r=\"1.2\" fill=\"#fff\" fill-opacity=\"0.8\"/>", "diary": "<path d=\"M8 16c8-3 16-3 24 1v37c-8-4-16-4-24-1z\" fill=\"#fff\" fill-opacity=\"0.85\"/><path d=\"M56 16c-8-3-16-3-24 1v37c8-4 16-4 24-1z\" fill=\"#fff\" fill-opacity=\"0.55\"/> <path d=\"M13 25h13M13 31h13M13 37h10M13 43h12\" stroke=\"#fff\" stroke-opacity=\"0.35\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" fill=\"none\" stroke=\"var(--aa-k)\"/><path d=\"M38 25h13M38 31h9M38 37h13\" stroke=\"#fff\" stroke-opacity=\"0.6\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" fill=\"none\"/> <path d=\"M44 14h6v14l-3-2.5-3 2.5z\" fill=\"#fff\"/><path d=\"M38 60l3-9 14-14 4 4-14 14z\" fill=\"#fff\"/><path d=\"M38 60l3-9 5 5z\" fill=\"#fff\" fill-opacity=\"0.5\"/>", "norm": "<path d=\"M24 46l-6 13M40 46l6 13\" stroke=\"#fff\" stroke-opacity=\"0.55\" stroke-width=\"3.2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" fill=\"none\"/><circle cx=\"32\" cy=\"28\" r=\"22\" fill=\"#fff\" fill-opacity=\"0.3\"/><circle cx=\"32\" cy=\"28\" r=\"17\" fill=\"#fff\" fill-opacity=\"0.85\"/> <circle cx=\"32\" cy=\"28\" r=\"12.5\" fill=\"none\" stroke=\"var(--aa-k)\" stroke-width=\"3.4\"/><circle cx=\"32\" cy=\"28\" r=\"5.5\" fill=\"var(--aa-k)\"/> <path d=\"M32 28L53 7\" stroke=\"#fff\" stroke-opacity=\"1\" stroke-width=\"2.4\" stroke-linecap=\"round\" stroke-linejoin=\"round\" fill=\"none\"/><path d=\"M49 7.5l2-4.5 1.2 5.8zM52.5 10.8l4.5-2-5.8-1.2z\" fill=\"#fff\"/>", "precise": "<path d=\"M28 18c-8-4-18 1-18 14 0 12 8 22 15 22 3 0 4-1 7-1s4 1 7 1c7 0 15-10 15-22 0-13-10-18-18-14-2 1-6 1-8 0z\" fill=\"#fff\" fill-opacity=\"0.45\"/> <path d=\"M18 26c0-4 3-7 6-8\" stroke=\"#fff\" stroke-opacity=\"0.9\" stroke-width=\"2.6\" stroke-linecap=\"round\" stroke-linejoin=\"round\" fill=\"none\"/><path d=\"M32 18c0-5 2-9 5-11\" stroke=\"#fff\" stroke-opacity=\"1\" stroke-width=\"2.6\" stroke-linecap=\"round\" stroke-linejoin=\"round\" fill=\"none\"/><path d=\"M34 12c5-5 12-4 14-1-4 4-10 5-14 1z\" fill=\"#fff\" fill-opacity=\"0.8\"/> <circle cx=\"33\" cy=\"35\" r=\"11\" fill=\"#fff\" fill-opacity=\"0.9\"/><circle cx=\"33\" cy=\"35\" r=\"11\" fill=\"none\" stroke=\"#fff\" stroke-width=\"2.6\"/> <path d=\"M33 20v8M33 42v8M18 35h8M40 35h8\" stroke=\"#fff\" stroke-opacity=\"1\" stroke-width=\"2.6\" stroke-linecap=\"round\" stroke-linejoin=\"round\" fill=\"none\"/><circle cx=\"33\" cy=\"35\" r=\"3\" fill=\"var(--aa-k)\"/>", "protein": "<g transform=\"translate(32 32) scale(1.1) translate(-32 -32)\"><g transform=\"translate(38 26) rotate(135)\"><path d=\"M16 0H30\" stroke=\"#fff\" stroke-width=\"5.4\" stroke-linecap=\"round\"/><circle cx=\"32.5\" cy=\"-3.6\" r=\"4\" fill=\"#fff\"/><circle cx=\"32.5\" cy=\"3.6\" r=\"4\" fill=\"#fff\"/><path d=\"M18 -4.6C12 -8.1 8 -13.5 -2 -13.5C-11 -13.5 -16.5 -7.5 -16.5 0C-16.5 7.5 -11 13.5 -2 13.5C8 13.5 12 8.1 18 4.6Q20.6 0 18 -4.6Z\" fill=\"#fff\" fill-opacity=\".35\" stroke=\"#fff\" stroke-opacity=\".35\" stroke-width=\"7\" stroke-linejoin=\"round\"/><path d=\"M18 -4.6C12 -8.1 8 -13.5 -2 -13.5C-11 -13.5 -16.5 -7.5 -16.5 0C-16.5 7.5 -11 13.5 -2 13.5C8 13.5 12 8.1 18 4.6Q20.6 0 18 -4.6Z\" fill=\"#fff\" fill-opacity=\".95\"/><path d=\"M-3 -9.5C3 -9.5 8 -7.5 12 -4\" stroke=\"var(--aa-k)\" stroke-opacity=\".16\" stroke-width=\"3.2\" stroke-linecap=\"round\" fill=\"none\"/><path d=\"M-12.5 4.5A10.5 10.5 0 0 0 -5 10\" stroke=\"#fff\" stroke-width=\"2.8\" stroke-linecap=\"round\" fill=\"none\"/></g></g><path d=\"M13 13l1 2.4 2.4 1-2.4 1-1 2.4-1-2.4-2.4-1 2.4-1z\" fill=\"#fff\" fill-opacity=\".85\"/><circle cx=\"53\" cy=\"52\" r=\"1.8\" fill=\"#fff\" fill-opacity=\".75\"/>", "balance": "<circle cx=\"32\" cy=\"34\" r=\"24\" fill=\"#fff\" fill-opacity=\"0.3\"/><circle cx=\"32\" cy=\"34\" r=\"19\" fill=\"#fff\" fill-opacity=\"0.85\"/> <path d=\"M32 34V15A19 19 0 0 1 48.5 43.5z\" fill=\"var(--aa-k)\" fill-opacity=\".55\"/><path d=\"M32 34L15.5 43.5A19 19 0 0 1 32 15z\" fill=\"var(--aa-k)\" fill-opacity=\".25\"/> <path d=\"M18 26a16 16 0 0 1 7-8\" stroke=\"#fff\" stroke-opacity=\"1\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" fill=\"none\"/> <circle cx=\"51\" cy=\"13\" r=\"7.5\" fill=\"#fff\"/><path d=\"M47.6 13l2.4 2.4 4.4-4.6\" stroke=\"var(--aa-k)\" stroke-width=\"2.3\" fill=\"none\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/>", "meals": "<path d=\"M10 30a22 22 0 0 1 44 0\" stroke=\"#fff\" stroke-opacity=\"0.4\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" fill=\"none\" stroke-dasharray=\"1 4\"/> <circle cx=\"12\" cy=\"30\" r=\"7\" fill=\"#fff\"/><path d=\"M9 32a3 3 0 0 1 6 0z\" fill=\"var(--aa-k)\"/><path d=\"M7.6 32.6h8.8M12 25.8v1.6M8.2 27.6l1 1M15.8 27.6l-1 1\" stroke=\"var(--aa-k)\" stroke-width=\"1.3\" stroke-linecap=\"round\"/> <circle cx=\"32\" cy=\"11\" r=\"7\" fill=\"#fff\"/><circle cx=\"32\" cy=\"11\" r=\"3\" fill=\"var(--aa-k)\"/> <circle cx=\"52\" cy=\"30\" r=\"7\" fill=\"#fff\"/><path d=\"M52.5 26.5a3.6 3.6 0 1 0 3.2 4.6 2.8 2.8 0 0 1-3.2-4.6z\" fill=\"var(--aa-k)\"/> <path d=\"M12 40h40a20 16 0 0 1-40 0z\" fill=\"#fff\" fill-opacity=\"0.95\"/><path d=\"M11 40h42\" stroke=\"#fff\" stroke-opacity=\"1\" stroke-width=\"2.4\" stroke-linecap=\"round\" stroke-linejoin=\"round\" fill=\"none\"/><path d=\"M20 47c6 2 18 2 24 0\" stroke=\"var(--aa-k)\" stroke-opacity=\".25\" stroke-width=\"2\" stroke-linecap=\"round\" fill=\"none\"/>", "week": "<rect x=\"9\" y=\"12\" width=\"46\" height=\"42\" rx=\"9\" fill=\"#fff\" fill-opacity=\"0.85\"/><path d=\"M9 21a9 9 0 0 1 9-9h28a9 9 0 0 1 9 9v3H9z\" fill=\"#fff\"/> <rect x=\"18\" y=\"7\" width=\"4\" height=\"10\" rx=\"2\" fill=\"#fff\"/><rect x=\"42\" y=\"7\" width=\"4\" height=\"10\" rx=\"2\" fill=\"#fff\"/> <circle cx=\"16.0\" cy=\"33\" r=\"2.6\" fill=\"var(--aa-k)\" fill-opacity=\"0.9\"/><circle cx=\"22.4\" cy=\"33\" r=\"2.6\" fill=\"var(--aa-k)\" fill-opacity=\"0.9\"/><circle cx=\"28.8\" cy=\"33\" r=\"2.6\" fill=\"var(--aa-k)\" fill-opacity=\"0.9\"/><circle cx=\"35.2\" cy=\"33\" r=\"2.6\" fill=\"var(--aa-k)\" fill-opacity=\"0.9\"/><circle cx=\"41.6\" cy=\"33\" r=\"2.6\" fill=\"var(--aa-k)\" fill-opacity=\"0.9\"/><circle cx=\"48.0\" cy=\"33\" r=\"2.6\" fill=\"var(--aa-k)\" fill-opacity=\"0.2\"/><circle cx=\"16.0\" cy=\"42\" r=\"2.6\" fill=\"var(--aa-k)\" fill-opacity=\".2\"/><circle cx=\"22.4\" cy=\"42\" r=\"2.6\" fill=\"var(--aa-k)\" fill-opacity=\".2\"/><circle cx=\"28.8\" cy=\"42\" r=\"2.6\" fill=\"var(--aa-k)\" fill-opacity=\".2\"/><circle cx=\"35.2\" cy=\"42\" r=\"2.6\" fill=\"var(--aa-k)\" fill-opacity=\".2\"/> <path d=\"M48 39l2.6 5.4 5.9.8-4.3 4.1 1 5.8-5.2-2.8-5.2 2.8 1-5.8-4.3-4.1 5.9-.8z\" fill=\"#fff\" stroke=\"var(--aa-k)\" stroke-opacity=\".35\" stroke-width=\"1.2\" stroke-linejoin=\"round\"/>", "weigh": "<rect x=\"9\" y=\"13\" width=\"46\" height=\"42\" rx=\"12\" fill=\"#fff\" fill-opacity=\"0.4\"/><rect x=\"13\" y=\"17\" width=\"38\" height=\"34\" rx=\"9\" fill=\"#fff\" fill-opacity=\"0.3\"/> <path d=\"M18 34a14 14 0 0 1 28 0z\" fill=\"#fff\"/><path d=\"M22 32.5l1.5-.6M24.5 26.5l1.2 1M32 23.2v1.6M39.5 26.5l-1.2 1M42 32.5l-1.5-.6\" stroke=\"var(--aa-k)\" stroke-opacity=\".5\" stroke-width=\"1.4\" stroke-linecap=\"round\"/> <path d=\"M32 34l5-7\" stroke=\"var(--aa-k)\" stroke-width=\"2.2\" stroke-linecap=\"round\"/><circle cx=\"32\" cy=\"34\" r=\"2.2\" fill=\"var(--aa-k)\"/> <rect x=\"19\" y=\"40\" width=\"26\" height=\"6\" rx=\"3\" fill=\"#fff\" fill-opacity=\"0.7\"/>", "photo": "<g transform=\"rotate(12 44 20)\"><rect x=\"34\" y=\"6\" width=\"20\" height=\"24\" rx=\"3\" fill=\"#fff\" fill-opacity=\"0.55\"/><rect x=\"37\" y=\"9\" width=\"14\" height=\"13\" rx=\"2\" fill=\"#fff\" fill-opacity=\"0.6\"/></g> <rect x=\"6\" y=\"20\" width=\"46\" height=\"32\" rx=\"9\" fill=\"#fff\" fill-opacity=\"0.38\"/><rect x=\"17\" y=\"14\" width=\"15\" height=\"9\" rx=\"3\" fill=\"#fff\" fill-opacity=\"0.38\"/> <rect x=\"41\" y=\"25\" width=\"6\" height=\"4\" rx=\"2\" fill=\"#fff\"/><circle cx=\"12\" cy=\"26\" r=\"1.6\" fill=\"#fff\"/> <circle cx=\"29\" cy=\"37\" r=\"12.5\" fill=\"#fff\"/><circle cx=\"29\" cy=\"37\" r=\"9\" fill=\"var(--aa-k)\"/><circle cx=\"29\" cy=\"37\" r=\"5\" fill=\"#fff\" fill-opacity=\"0.45\"/><circle cx=\"26\" cy=\"34\" r=\"2\" fill=\"#fff\"/>", "own": "<rect x=\"9\" y=\"20\" width=\"34\" height=\"34\" rx=\"6\" fill=\"#fff\" fill-opacity=\"0.85\"/><path d=\"M15 32h16M15 38h20M15 44h13\" stroke=\"var(--aa-k)\" stroke-opacity=\".4\" stroke-width=\"2.2\" stroke-linecap=\"round\"/> <path d=\"M31 20h7v14l-3.5-2.6L31 34z\" fill=\"var(--aa-k)\"/> <path d=\"M38 26h18v7a2 2 0 0 1-2 2H40a2 2 0 0 1-2-2z\" fill=\"#fff\" fill-opacity=\"0.65\"/><path d=\"M39 26c-5-1-6-8-1-10 0-5 6-8 10-4 3-4 10-2 10 3 5 1 4 10-1 11z\" fill=\"#fff\"/> <path d=\"M45 22c0-2 1-4 3-5M51 22c0-2-1-3-2-4\" stroke=\"var(--aa-k)\" stroke-opacity=\".25\" stroke-width=\"1.4\" stroke-linecap=\"round\" fill=\"none\"/>", "early": "<path d=\"M4 40a28 28 0 0 1 56 0z\" fill=\"#fff\" fill-opacity=\"0.22\"/><circle cx=\"32\" cy=\"40\" r=\"15\" fill=\"#fff\" fill-opacity=\"0.5\"/> <path d=\"M32 17v5M15 24l3.5 3.5M49 24l-3.5 3.5M8 38h4M52 38h4\" stroke=\"#fff\" stroke-opacity=\"0.7\" stroke-width=\"2.6\" stroke-linecap=\"round\" stroke-linejoin=\"round\" fill=\"none\"/> <path d=\"M18 40h24l-3 15a3 3 0 0 1-3 2H24a3 3 0 0 1-3-2z\" fill=\"#fff\"/><path d=\"M42 44h3a4 4 0 0 1 0 8h-4\" stroke=\"#fff\" stroke-opacity=\"1\" stroke-width=\"2.6\" stroke-linecap=\"round\" stroke-linejoin=\"round\" fill=\"none\"/> <path d=\"M26 34c0-3 3-3 3-6M33 34c0-3 3-3 3-6\" stroke=\"#fff\" stroke-opacity=\"1\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" fill=\"none\"/><rect x=\"23\" y=\"45\" width=\"14\" height=\"3\" rx=\"1.5\" fill=\"var(--aa-k)\" fill-opacity=\".3\"/>", "weekend": "<path d=\"M30 14L24 57\" stroke=\"#fff\" stroke-opacity=\"0.8\" stroke-width=\"2.6\" stroke-linecap=\"round\" stroke-linejoin=\"round\" fill=\"none\"/><path d=\"M6 24c6-14 34-18 46-4-4-1-8 1-10 3-3-3-8-4-12-2-4-3-10-3-14 0-3-2-7-2-10 3z\" fill=\"#fff\" fill-opacity=\"0.9\"/> <path d=\"M18 22c2-6 6-9 12-9-3 3-5 6-6 10M30 13c6 0 10 3 13 9\" stroke=\"var(--aa-k)\" stroke-opacity=\".3\" stroke-width=\"1.6\" fill=\"none\"/> <path d=\"M38 36h14l-2 18a2 2 0 0 1-2 2h-6a2 2 0 0 1-2-2z\" fill=\"#fff\" fill-opacity=\"0.45\"/><path d=\"M39 43h12l-1 11a2 2 0 0 1-2 2h-6a2 2 0 0 1-2-2z\" fill=\"#fff\" fill-opacity=\"0.85\"/><path d=\"M46 36l4-9\" stroke=\"#fff\" stroke-opacity=\"1\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" fill=\"none\"/> <circle cx=\"14\" cy=\"47\" r=\"7\" fill=\"#fff\"/><path d=\"M10.8 47l2.2 2.2 4.2-4.4\" stroke=\"var(--aa-k)\" stroke-width=\"2.2\" fill=\"none\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/>", "variety": "<circle cx=\"20\" cy=\"26\" r=\"7\" fill=\"#fff\" fill-opacity=\"0.75\"/><path d=\"M31 13c6 1 10 7 9 15-6-2-10-7-9-15z\" fill=\"#fff\"/><path d=\"M32 15l6 11\" stroke=\"var(--aa-k)\" stroke-opacity=\".3\" stroke-width=\"1.4\"/> <ellipse cx=\"45\" cy=\"24\" rx=\"5\" ry=\"9\" fill=\"#fff\" fill-opacity=\"0.6\" transform=\"rotate(25 45 24)\"/><circle cx=\"27\" cy=\"30\" r=\"5\" fill=\"#fff\" fill-opacity=\"0.9\"/><circle cx=\"27\" cy=\"30\" r=\"3\" fill=\"var(--aa-k)\" fill-opacity=\".25\"/> <path d=\"M6 34h52a26 20 0 0 1-52 0z\" fill=\"#fff\" fill-opacity=\"0.85\"/><path d=\"M6 34h52a26 20 0 0 1-2.4 8.4H8.4A26 20 0 0 1 6 34z\" fill=\"#fff\"/><path d=\"M14 43c6 1 12-1 18 0s12 1 18 0\" stroke=\"var(--aa-k)\" stroke-opacity=\".35\" stroke-width=\"2\" fill=\"none\"/>", "comeback": "<path d=\"M12 22a22 22 0 0 1 38-6\" stroke=\"#fff\" stroke-opacity=\"0.55\" stroke-width=\"4\" stroke-linecap=\"round\" stroke-linejoin=\"round\" fill=\"none\"/><path d=\"M52 8v10H42\" stroke=\"#fff\" stroke-opacity=\"0.55\" stroke-width=\"4\" stroke-linecap=\"round\" stroke-linejoin=\"round\" fill=\"none\"/> <path d=\"M10 46c0-6 4-10 10-10l6-4c4 4 10 5 16 6 8 1 12 4 12 9v4H10z\" fill=\"#fff\" fill-opacity=\"0.9\"/><path d=\"M10 51h44v3a3 3 0 0 1-3 3H13a3 3 0 0 1-3-3z\" fill=\"#fff\"/> <path d=\"M27 36l3 3M31 34l3 3M35 33l3 3\" stroke=\"var(--aa-k)\" stroke-opacity=\".45\" stroke-width=\"2\" stroke-linecap=\"round\"/><path d=\"M10 51h44\" stroke=\"var(--aa-k)\" stroke-opacity=\".25\" stroke-width=\"1.4\"/>", "minus": "<path d=\"M14 12h36l-3 44H40l-8-26-8 26h-7z\" fill=\"#fff\" fill-opacity=\"0.5\"/><path d=\"M14 12h36v6H14z\" fill=\"#fff\" fill-opacity=\"0.7\"/> <path d=\"M6 30c10-4 42-4 52 0\" stroke=\"#fff\" stroke-opacity=\"1\" stroke-width=\"6\" stroke-linecap=\"round\" stroke-linejoin=\"round\" fill=\"none\"/><path d=\"M12 28.6v3M18 27.8v2.4M24 27.3v3M30 27.1v2.4M36 27.1v3M42 27.3v2.4M48 27.8v3M54 28.7v2.4\" stroke=\"var(--aa-k)\" stroke-opacity=\".5\" stroke-width=\"1.1\"/> <circle cx=\"51\" cy=\"47\" r=\"8\" fill=\"#fff\"/><path d=\"M47 47h8\" stroke=\"var(--aa-k)\" stroke-width=\"3\" stroke-linecap=\"round\"/>", "calm": "<ellipse cx=\"32\" cy=\"49\" rx=\"17\" ry=\"6.5\" fill=\"#fff\" fill-opacity=\"0.45\"/><ellipse cx=\"32\" cy=\"36\" rx=\"13\" ry=\"5\" fill=\"#fff\" fill-opacity=\"0.65\"/><ellipse cx=\"32\" cy=\"25\" rx=\"9\" ry=\"3.8\" fill=\"#fff\" fill-opacity=\"0.85\"/><ellipse cx=\"32\" cy=\"16.5\" rx=\"5.5\" ry=\"2.7\" fill=\"#fff\"/> <path d=\"M44 8c5 0 9 3 9 8-5 0-9-3-9-8z\" fill=\"#fff\" fill-opacity=\"0.9\"/><path d=\"M12 18c-4 0-7 3-7 7 4 0 7-3 7-7z\" fill=\"#fff\" fill-opacity=\"0.6\"/> <path d=\"M21 47h6M37 34h4M28 24h3\" stroke=\"#fff\" stroke-opacity=\"0.9\" stroke-width=\"1.6\" stroke-linecap=\"round\" stroke-linejoin=\"round\" fill=\"none\"/>", "keepm": "<rect x=\"14\" y=\"30\" width=\"36\" height=\"4\" rx=\"2\" fill=\"#fff\" fill-opacity=\"0.55\"/> <rect x=\"8\" y=\"16\" width=\"10\" height=\"32\" rx=\"4\" fill=\"#fff\"/><rect x=\"17\" y=\"20\" width=\"7\" height=\"24\" rx=\"3\" fill=\"#fff\" fill-opacity=\"0.65\"/> <rect x=\"46\" y=\"16\" width=\"10\" height=\"32\" rx=\"4\" fill=\"#fff\"/><rect x=\"40\" y=\"20\" width=\"7\" height=\"24\" rx=\"3\" fill=\"#fff\" fill-opacity=\"0.65\"/> <rect x=\"11\" y=\"19\" width=\"2.6\" height=\"12\" rx=\"1.3\" fill=\"var(--aa-k)\" fill-opacity=\".25\"/><rect x=\"49\" y=\"19\" width=\"2.6\" height=\"12\" rx=\"1.3\" fill=\"var(--aa-k)\" fill-opacity=\".25\"/>", "eve": "<path d=\"M30 6a14 14 0 1 0 14 18 11 11 0 0 1-14-18z\" fill=\"#fff\" fill-opacity=\"0.9\"/><circle cx=\"24\" cy=\"16\" r=\"1.6\" fill=\"var(--aa-k)\" fill-opacity=\".2\"/><circle cx=\"28\" cy=\"24\" r=\"1.2\" fill=\"var(--aa-k)\" fill-opacity=\".2\"/> <path d=\"M48 6l1.2 2.8 2.8 1.2-2.8 1.2L48 14l-1.2-2.8L44 10l2.8-1.2zM54 22l.9 2.1 2.1.9-2.1.9-.9 2.1-.9-2.1-2.1-.9 2.1-.9z\" fill=\"#fff\" fill-opacity=\"0.8\"/> <ellipse cx=\"32\" cy=\"49\" rx=\"24\" ry=\"7\" fill=\"#fff\" fill-opacity=\"0.4\"/><ellipse cx=\"32\" cy=\"48\" rx=\"17\" ry=\"4.5\" fill=\"#fff\" fill-opacity=\"0.5\"/> <path d=\"M20 47c2-5 8-7 12-5 3-3 9-2 11 2 2 0 3 1 3 3z\" fill=\"#fff\"/><circle cx=\"27\" cy=\"45\" r=\"2\" fill=\"var(--aa-k)\" fill-opacity=\".4\"/><circle cx=\"37\" cy=\"45\" r=\"1.7\" fill=\"var(--aa-k)\" fill-opacity=\".3\"/>", "sweet": "<path d=\"M16 34h32l-4 20a3 3 0 0 1-3 2H23a3 3 0 0 1-3-2z\" fill=\"#fff\" fill-opacity=\"0.55\"/><path d=\"M23 34l2 22M31 34l.5 22M39 34l-1 22\" stroke=\"#fff\" stroke-opacity=\"0.6\" stroke-width=\"1.6\" stroke-linecap=\"round\" stroke-linejoin=\"round\" fill=\"none\"/> <path d=\"M14 34c-3-1-3-7 1-8 0-6 6-8 9-6 2-6 14-6 16 0 3-2 9 0 9 6 4 1 4 7 1 8z\" fill=\"#fff\"/> <circle cx=\"32\" cy=\"15\" r=\"4.5\" fill=\"#fff\" fill-opacity=\"0.85\"/><path d=\"M32 11c1-3 3-5 6-5\" stroke=\"#fff\" stroke-opacity=\"1\" stroke-width=\"1.6\" stroke-linecap=\"round\" stroke-linejoin=\"round\" fill=\"none\"/> <path d=\"M20 27l1.4-1M27 24l1.6.6M39 26l-1-1.4M44 30l1.4-.6M33 29l.4 1.6M24 30l1-1.6\" stroke=\"var(--aa-k)\" stroke-opacity=\".45\" stroke-width=\"1.6\" stroke-linecap=\"round\"/>", "plus": "<path d=\"M22 22a10 10 0 0 1 20 0v4h-5v-4a5 5 0 0 0-10 0v4h-5z\" fill=\"#fff\" fill-opacity=\"0.8\"/> <path d=\"M14 39c0-10 8-16 18-16s18 6 18 16c0 7-3 11-7 15H21c-4-4-7-8-7-15z\" fill=\"#fff\"/><path d=\"M20 34c2-4 6-6 10-6\" stroke=\"var(--aa-k)\" stroke-opacity=\".2\" stroke-width=\"3\" stroke-linecap=\"round\" fill=\"none\"/> <rect x=\"24\" y=\"38\" width=\"16\" height=\"9\" rx=\"3\" fill=\"var(--aa-k)\" fill-opacity=\".85\"/><path d=\"M28 42.5h8M32 39.5v6\" stroke=\"#fff\" stroke-opacity=\"1\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" fill=\"none\"/> <path d=\"M51 20V8M46 13l5-5 5 5\" stroke=\"#fff\" stroke-opacity=\"1\" stroke-width=\"3\" stroke-linecap=\"round\" stroke-linejoin=\"round\" fill=\"none\"/>", "surplus": "<path d=\"M20 16c0-4 4-4 4-8M28 16c0-4 4-4 4-8M36 16c0-4 4-4 4-8\" stroke=\"#fff\" stroke-opacity=\"0.55\" stroke-width=\"2.2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" fill=\"none\"/> <path d=\"M14 28c2-7 10-10 18-9 8-1 16 2 18 9z\" fill=\"#fff\" fill-opacity=\"0.65\"/><circle cx=\"38\" cy=\"24\" r=\"3\" fill=\"#fff\"/><path d=\"M20 26c2-3 6-4 9-3\" stroke=\"#fff\" stroke-opacity=\"1\" stroke-width=\"3\" stroke-linecap=\"round\" stroke-linejoin=\"round\" fill=\"none\"/> <path d=\"M8 28h48a24 24 0 0 1-48 0z\" fill=\"#fff\"/><path d=\"M14 36c8 3 28 3 36 0\" stroke=\"var(--aa-k)\" stroke-opacity=\".3\" stroke-width=\"2.4\" stroke-linecap=\"round\" fill=\"none\"/> <circle cx=\"51\" cy=\"47\" r=\"7\" fill=\"var(--aa-k)\"/><path d=\"M48 47h6M51 44v6\" stroke=\"#fff\" stroke-opacity=\"1\" stroke-width=\"2.4\" stroke-linecap=\"round\" stroke-linejoin=\"round\" fill=\"none\"/>", "pro2": "<rect x=\"16\" y=\"10\" width=\"20\" height=\"6\" rx=\"2\" fill=\"#fff\"/><rect x=\"18\" y=\"6\" width=\"16\" height=\"5\" rx=\"2\" fill=\"#fff\" fill-opacity=\"0.7\"/> <path d=\"M15 16h22l-2 38a3 3 0 0 1-3 3H20a3 3 0 0 1-3-3z\" fill=\"#fff\" fill-opacity=\"0.45\"/><path d=\"M16.4 30h19.2l-1.6 24a3 3 0 0 1-3 3H21a3 3 0 0 1-3-3z\" fill=\"#fff\" fill-opacity=\"0.85\"/> <rect x=\"19\" y=\"37\" width=\"14\" height=\"8\" rx=\"2\" fill=\"var(--aa-k)\" fill-opacity=\".8\"/><path d=\"M22 41h8\" stroke=\"#fff\" stroke-opacity=\"1\" stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\" fill=\"none\"/> <rect x=\"40\" y=\"42\" width=\"18\" height=\"4\" rx=\"2\" fill=\"#fff\" fill-opacity=\"0.7\"/><rect x=\"38\" y=\"36\" width=\"6\" height=\"16\" rx=\"2.5\" fill=\"#fff\"/><rect x=\"54\" y=\"36\" width=\"6\" height=\"16\" rx=\"2.5\" fill=\"#fff\"/>", "clean": "<path d=\"M8 54h48\" stroke=\"#fff\" stroke-opacity=\"0.5\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" fill=\"none\"/> <rect x=\"10\" y=\"40\" width=\"9\" height=\"14\" rx=\"2.5\" fill=\"#fff\" fill-opacity=\"0.35\"/><rect x=\"22\" y=\"33\" width=\"9\" height=\"21\" rx=\"2.5\" fill=\"#fff\" fill-opacity=\"0.55\"/><rect x=\"34\" y=\"26\" width=\"9\" height=\"28\" rx=\"2.5\" fill=\"#fff\" fill-opacity=\"0.75\"/><rect x=\"46\" y=\"19\" width=\"9\" height=\"35\" rx=\"2.5\" fill=\"#fff\"/> <path d=\"M14 34l12-7 12-6 12-9\" stroke=\"var(--aa-k)\" stroke-width=\"2.4\" fill=\"none\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/> <path d=\"M50 12c0-5 4-8 9-8 0 5-4 8-9 8zM50 12c-1-4-4-6-8-6 0 4 3 6 8 6z\" fill=\"#fff\"/> <circle cx=\"14\" cy=\"34\" r=\"2.4\" fill=\"#fff\" stroke=\"var(--aa-k)\" stroke-width=\"1.8\"/><circle cx=\"26\" cy=\"27\" r=\"2.4\" fill=\"#fff\" stroke=\"var(--aa-k)\" stroke-width=\"1.8\"/><circle cx=\"38\" cy=\"21\" r=\"2.4\" fill=\"#fff\" stroke=\"var(--aa-k)\" stroke-width=\"1.8\"/>", "pmeal": "<rect x=\"6\" y=\"20\" width=\"52\" height=\"32\" rx=\"9\" fill=\"#fff\" fill-opacity=\"0.45\"/> <rect x=\"10\" y=\"24\" width=\"20\" height=\"24\" rx=\"5\" fill=\"#fff\"/><rect x=\"33\" y=\"24\" width=\"21\" height=\"11\" rx=\"4\" fill=\"#fff\"/><rect x=\"33\" y=\"37\" width=\"21\" height=\"11\" rx=\"4\" fill=\"#fff\"/> <path d=\"M13 40c-1-6 3-11 8-11 5 0 7 4 6 8-1 5-7 6-14 3z\" fill=\"var(--aa-k)\" fill-opacity=\".45\"/> <ellipse cx=\"43.5\" cy=\"29.5\" rx=\"6\" ry=\"3.6\" fill=\"var(--aa-k)\" fill-opacity=\".18\"/><circle cx=\"44\" cy=\"29.5\" r=\"2\" fill=\"var(--aa-k)\" fill-opacity=\".55\"/> <circle cx=\"39\" cy=\"42.5\" r=\"3\" fill=\"var(--aa-k)\" fill-opacity=\".45\"/><circle cx=\"43.5\" cy=\"41.5\" r=\"3.4\" fill=\"var(--aa-k)\" fill-opacity=\".6\"/><circle cx=\"48\" cy=\"43\" r=\"3\" fill=\"var(--aa-k)\" fill-opacity=\".45\"/> <rect x=\"18\" y=\"14\" width=\"28\" height=\"7\" rx=\"3.5\" fill=\"#fff\" fill-opacity=\"0.8\"/>", "stablew": "<path d=\"M14 14h36M14 50h36\" stroke=\"#fff\" stroke-opacity=\"0.6\" stroke-width=\"2.4\" stroke-linecap=\"round\" stroke-linejoin=\"round\" fill=\"none\" stroke-dasharray=\"1 5\"/> <rect x=\"6\" y=\"24\" width=\"52\" height=\"16\" rx=\"5\" fill=\"#fff\"/><rect x=\"20\" y=\"27\" width=\"24\" height=\"10\" rx=\"5\" fill=\"var(--aa-k)\" fill-opacity=\".15\"/> <ellipse cx=\"32\" cy=\"32\" rx=\"4.5\" ry=\"3\" fill=\"var(--aa-k)\" fill-opacity=\".6\"/><path d=\"M27 27v10M37 27v10\" stroke=\"var(--aa-k)\" stroke-opacity=\".5\" stroke-width=\"1.4\"/> <circle cx=\"12\" cy=\"32\" r=\"2.4\" fill=\"var(--aa-k)\" fill-opacity=\".3\"/><circle cx=\"52\" cy=\"32\" r=\"2.4\" fill=\"var(--aa-k)\" fill-opacity=\".3\"/>", "stage": "<path d=\"M4 54L24 22l8 12 6-8 22 28z\" fill=\"#fff\" fill-opacity=\"0.45\"/><path d=\"M24 22l5 8-3 2-3-3-3 4-3-1z\" fill=\"#fff\"/><path d=\"M38 26l5 7-3 1-2-2-2 3-2-2z\" fill=\"#fff\"/> <path d=\"M4 54c8-4 14-2 20-6 6-4 12 0 18-4 6-3 12 2 18 10z\" fill=\"#fff\" fill-opacity=\"0.85\"/> <path d=\"M14 54c4-3 6-8 12-10 6-2 8-6 10-11 1-2 2-4 2-7\" stroke=\"var(--aa-k)\" stroke-opacity=\".45\" stroke-width=\"1.8\" stroke-dasharray=\"2 3\" fill=\"none\" stroke-linecap=\"round\"/> <path d=\"M38 26V8\" stroke=\"#fff\" stroke-opacity=\"1\" stroke-width=\"2.2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" fill=\"none\"/><path d=\"M38 8h13l-3 4 3 4H38z\" fill=\"#fff\"/>", "wkser": "<path d=\"M32 58c9.4 0 17-7.2 17-16.5 0-8.6-6-14.5-9.9-20.3-1.3 4.7-3.6 7.5-6.3 8.6.8-8.1-2.1-15.4-8.6-20.8.3 9.4-9.2 16.7-9.2 32.5 0 9.3 7.6 16.5 17 16.5z\" fill=\"#fff\" fill-opacity=\"0.85\"/><path d=\"M32 58c4.7 0 8.5-3.6 8.5-8.3 0-4.3-3-7.3-5-10.2-.6 2.4-1.8 3.8-3.1 4.3.4-4.1-1-7.7-4.3-10.4.2 4.7-4.6 8.4-4.6 16.3 0 4.7 3.8 8.3 8.5 8.3z\" fill=\"#fff\"/><circle cx=\"48\" cy=\"47\" r=\"9\" fill=\"#fff\"/><path d=\"M43.8 47.2l2.9 2.9 5.6-5.8\" stroke=\"var(--aa-k)\" stroke-width=\"2.6\" fill=\"none\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/>"};
  const ACH_TONE = { early: "sun", comeback: "sun", weekend: "teal", calm: "teal", sweet: "pink" }; // свои цвета у части наград, чтобы список не был однообразным
  const achArt = (id, ic, col, st, cls = "") => `<span class="aa c-${ACH_TONE[id] || col} ${st ? "" : "off"} ${cls}" data-notr>${ACH_ART[id] ? `<svg viewBox="0 0 64 64" aria-hidden="true">${ACH_ART[id]}</svg>` : icon(ic)}</span>`;
  function track(id, ic, col, t, val, base, desc, unit, top) {
    let st = 0; while (val >= tierAt(base, st)) st++;
    if (top && st >= base.length) return { id, ic, col, t, val, st: base.length, prev: base[base.length - 1], next: base[base.length - 1], pct: 1, d: desc(base[base.length - 1]), unit, done: true, max: true }; // 2.1.308: у «Разнообразия» последний этап, дальше не растёт (окно 30 дней, больше нереально)
    const prev = st ? tierAt(base, st - 1) : 0, next = tierAt(base, st);
    return { id, ic, col, t, val, st, prev, next, pct: clamp(val / next, 0, 1), d: desc(next), unit, done: st > 0 };
  }
  // разовое достижение-сюрприз: один этап, в списке не видно, пока не получено (подсказка не должна звать пропускать дни)
  const once = (t) => Object.assign(t, { max: true, hide: !t.done }, t.done ? { st: 1, next: 1, pct: 1 } : {});
  function achList() {
    const g = gameStats(), best = streakInfo().best, mode = S.plan ? S.plan.type : S.profile.goal;
    const n = (v) => (Number.isInteger(v) ? v : dec(v));
    const D = (x) => `${x} ${plural(x, "день", "дня", "дней")}`;
    const L = [
      track("streak", "bolt", "pro", "Серия", best, [3, 7, 14, 30, 60, 100], (x) => `Отмечай питание ${D(x)} подряд`, "дн."),
      track("diary", "cal", "cal", "Дневник", g.days, [3, 10, 30, 60, 120, 240], (x) => `${D(x)} с записями`, "дн."),
      track("norm", "target", "carb", "В точку", g.inNorm, [1, 5, 15, 30, 60], (x) => `${D(x)} в норме калорий`, "дн."),
      track("precise", "crosshair", "cal", "Снайпер", g.precise, [1, 3, 10, 25, 50], (x) => `${D(x)}, когда калории совпали с нормой с точностью до 5%`, "дн."),
      track("protein", "protein", "pro", "Белковая серия", g.proRun, [2, 5, 10, 20, 40], (x) => `Закрывай белок ${D(x)} подряд`, "дн."),
      track("balance", "check", "carb", "Баланс БЖУ", g.balanced, [1, 5, 15, 30, 60], (x) => `${D(x)}, когда белки, жиры и углеводы в норме`, "дн."),
      track("meals", "dinner", "fat", "Режим", g.fullDays, [1, 7, 21, 50, 100], (x) => `${D(x)} с завтраком, обедом и ужином`, "дн."),
      track("week", "star", "carb", "Идеальная неделя", g.goodWeeks, [1, 2, 4, 8, 16], (x) => `${x} ${plural(x, "неделя", "недели", "недель")}, ${plural(x, "в которой", "в которых", "в которых")} 5 дней в норме`, "нед."),
      ...(wkOn() ? [track("wkser", "wk", "cal", "Задания недели", g.wkSer, [1, 2, 4, 8, 12], (x) => x === 1 ? "Выполни задание недели" : `Выполняй задание недели: ${x} ${plural(x, "неделя", "недели", "недель")} подряд`, "нед.")] : []),
      track("weigh", "scale", "fat", "Контроль веса", g.weighWeeks, [1, 2, 4, 8, 16], (x) => x === 1 ? "Взвесься на этой неделе" : `Взвешивайся каждую неделю: ${x} ${plural(x, "неделя", "недели", "недель")} подряд`, "нед."),
      track("photo", "cam", "cal", "Фотограф", g.photos, [1, 5, 15, 40, 100], (x) => `${x} ${plural(x, "блюдо", "блюда", "блюд")} по фото`, "фото"),
      track("own", "bookmark", "pro", "Своя кухня", g.own, [1, 3, 7, 15, 30], (x) => `Сохрани ${x} ${plural(x, "своё блюдо", "своих блюда", "своих блюд")} или набор`, "шт."),
      track("early", "breakfast", "fat", "Ранний старт", g.early, [3, 7, 21, 50, 100], (x) => `${D(x)} с завтраком до 10:00`, "дн."),
      track("weekend", "sparkles", "cal", "Выходные под контролем", g.weekends, [1, 2, 4, 8, 16], (x) => x === 1 ? "Суббота и воскресенье в норме калорий, белка и жиров" : `Выходные в норме ${x} ${plural(x, "раз", "раза", "раз")}: суббота и воскресенье`, "раз"),
      track("variety", "sprout", "carb", "Разнообразие", g.variety, [5, 10, 15, 20, 30], /* 2.1.306 (владелец: «75 разных блюд за 30 дней — бред»), было [10, 20, 35, 50, 75] */ (x) => `${x} разных блюд за 30 дней`, "блюд", true),
      once(track("comeback", "refresh", "pro", "Возвращение", Math.min(g.comeback, 1), [1], () => gx("Вернулся после пропуска и отметил 3\u00a0дня подряд", "Вернулась после пропуска и отметила 3\u00a0дня подряд"), "раз")),
    ];
    const pctT = (x, verb) => `${verb} ${n(x)}% веса, это ${dec((g.w0 * x) / 100)} кг`;
    const G = mode === "lose" ? [
      track("minus", "down-trend", "carb", "Минус", r1(g.lostPct), [1, 2, 3, 5, 7, 10], (x) => pctT(x, "Сбрось"), "%"),
      track("calm", "check", "carb", "Без переборов", g.noOver, [3, 7, 14, 30, 60], (x) => `${D(x)} подряд без перебора калорий`, "дн."),
      track("keepm", "dumbbell", "pro", "Сохрани мышцы", g.proKg, [3, 7, 14, 30, 60], (x) => `${D(x)} с белком от 1,8 г на кг веса`, "дн."),
      track("eve", "dinner", "cal", "Лёгкий вечер", g.lightEve, [3, 7, 14, 30, 60], (x) => `${D(x)}, когда ужин не больше 35% калорий`, "дн."),
      track("sweet", "sweet", "pro", "Сладкое в меру", g.sweetOk, [3, 7, 14, 30, 60], (x) => `${D(x)}, когда сладкое не больше 10% калорий`, "дн."),
    ] : mode === "gain" ? [
      track("plus", "muscle", "carb", "Плюс", r1(g.gainedPct), [1, 2, 3, 5, 7, 10], (x) => pctT(x, "Набери"), "%"),
      track("surplus", "flame", "pro", "Профицит", g.surplus, [3, 7, 14, 30, 60], (x) => `Добирай калории ${D(x)} подряд`, "дн."),
      track("pro2", "dumbbell", "pro", "Строитель", g.proKg, [3, 7, 14, 30, 60], (x) => `${D(x)} с белком от 1,8 г на кг веса`, "дн."),
      track("clean", "up-trend", "carb", "Чистый набор", g.clean, [1, 2, 4, 8, 12], (x) => `${x} ${plural(x, "неделя", "недели", "недель")} с плавным ростом веса, до 0,5% в неделю`, "нед."),
      track("pmeal", "medal", "pro", "Белок в каждом приёме", g.proMeals, [3, 7, 14, 30, 60], (x) => `${D(x)}, когда в завтраке, обеде и ужине не меньше 20 г белка`, "дн."),
    ] : [
      track("calm", "check", "carb", "Стабильность", g.noOver, [3, 7, 14, 30, 60], (x) => `${D(x)} подряд без перебора калорий`, "дн."),
      track("keepm", "dumbbell", "pro", "Сохрани мышцы", g.proKg, [3, 7, 14, 30, 60], (x) => `${D(x)} с белком от 1,8 г на кг веса`, "дн."),
      track("stablew", "equal", "fat", "Ровный вес", g.stableW, [1, 2, 4, 8, 16], (x) => `${x} ${plural(x, "неделя", "недели", "недель")}, когда вес изменился не больше чем на 0,5%`, "нед."),
      track("eve", "dinner", "cal", "Лёгкий вечер", g.lightEve, [3, 7, 14, 30, 60], (x) => `${D(x)}, когда ужин не больше 35% калорий`, "дн."),
      track("sweet", "sweet", "pro", "Сладкое в меру", g.sweetOk, [3, 7, 14, 30, 60], (x) => `${D(x)}, когда сладкое не больше 10% калорий`, "дн."),
    ];
    if (S.plan) G.push(track("stage", "flag", "carb", "Этапы цели", g.planMs, [1, 2, 3, 6, 12], (x) => `Пройди ${x} ${plural(x, "месячный этап", "месячных этапа", "месячных этапов")}`, "эт."));
    L.common = L.slice(); L.goal = G; L.mode = mode;
    const all = L.concat(G); all.common = L; all.goal = G; all.mode = mode;
    return all;
  }
  function gameLevel(A) { const st = A.reduce((a, t) => a + t.st, 0); const lv = 1 + Math.floor(st / 3); return { lv, st, inLv: st % 3, need: 3 }; }
  function checkAch() {
    if (!S.game) return null;
    const A = achList();
    if (!S.game.seen2) { S.game.seen2 = {}; A.forEach((t) => (S.game.seen2[t.id] = t.st)); save(); return null; }
    // сменилась цель: норма и набор достижений пересчитаны, баннеры не показываем, просто запоминаем новое состояние
    if (S.game.mode !== A.mode) { S.game.mode = A.mode; A.forEach((t) => (S.game.seen2[t.id] = Math.max(t.st, S.game.seen2[t.id] || 0))); save(); return null; }
    // трек, который раньше не показывался (сменили цель, новые достижения), принимаем молча: без баннера
    A.forEach((t) => { if (S.game.seen2[t.id] == null) S.game.seen2[t.id] = t.st; });
    const ups = A.filter((t) => t.st > (S.game.seen2[t.id] || 0));
    A.forEach((t) => (S.game.seen2[t.id] = Math.max(t.st, S.game.seen2[t.id] || 0)));
    if (!ups.length) { save(); return null; }
    const up = ups[0];
    S.game.fresh = Array.from(new Set((S.game.fresh || []).concat(ups.map((t) => t.id))));
    S.game.unread = (S.game.unread || 0) + ups.length - 1; save();
    return { id: up.id, n: ups.length, ic: up.ic, col: up.col, st: up.st, t: up.max ? up.t : `${up.t} · этап ${up.st}`, d: up.d }; // 2.1.433 (владелец): без «Следующий этап:»
  }
  const status = (k) => { const n = dayEntries(k).length; if (!n) return ""; const v = totals(k).k, nm = dayNorm(k); if (v > nm * 1.1) return "ov"; if (v >= nm * 0.9) return "in"; return "un"; };

  // ---------- numbers ----------
  const lastVals = new Map();
  let quiet = false;
  function countUp(el, to, opts = {}) {
    if (!el) return;
    if (quiet && !opts.force) { if (opts.key) lastVals.set(opts.key, to); el._cu = null; el.textContent = opts.dec ? dec(to) : (opts.sign ? fmtS(to) : fmt(to)); return; }
    const key = opts.key;
    const from = key && lastVals.has(key) ? lastVals.get(key) : (opts.from != null ? opts.from : 0);
    if (key) lastVals.set(key, to);
    const show = (v) => { el.textContent = opts.dec ? dec(v) : (opts.sign ? fmtS(v) : fmt(v)); };
    if (reduced || from === to) { show(to); return; }
    const dur = opts.dur || 850, t0 = performance.now(), ease = (t) => 1 - Math.pow(1 - t, 3.2);
    const tok = {}; el._cu = tok;
    (function step(t) { if (el._cu !== tok) return; const p = clamp((t - t0) / dur, 0, 1); show(from + (to - from) * ease(p)); if (p < 1) requestAnimationFrame(step); })(t0);
  }
  // ряд точек прогресса
  function dotRow(n, cls = "") { return `<div class="drow ${cls}">${Array.from({ length: n }, (_, i) => `<i style="transition-delay:${(i * 0.018).toFixed(3)}s"></i>`).join("")}</div>`; }
  function setDots(row, v, max, opts = {}) {
    if (!row) return;
    const dots = $$("i", row), n = dots.length;
    const on = max ? Math.round(clamp(v / max, 0, 1) * n) : 0;
    const ov = opts.over && max && v > max ? Math.round(clamp((v - max) / max, 0, 1) * n) : 0;
    dots.forEach((d, i) => { d.classList.toggle("on", i < on && !(ov > 0 && i >= n - ov)); d.classList.toggle("ov", ov > 0 && i >= n - ov); });
  }

  // ---------- theme ----------
  let themeT = 0;
  function applyTheme(animate) {
    let t = S.settings.theme;
    if (t === "auto") t = (inTg && tg.colorScheme) || (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light");
    const root = document.documentElement;
    if (animate && root.dataset.theme !== t && document.startViewTransition && !reduced) {
      // Telegram иногда присылает смену темы дважды подряд: вторая анимация прерывает первую, это не ошибка, тема всё равно применяется
      try { const vt = document.startViewTransition(() => { root.dataset.theme = t; }); [vt.ready, vt.finished, vt.updateCallbackDone].forEach((p) => p && p.catch(() => {})); } catch (e) { root.dataset.theme = t; }
    }
    else root.dataset.theme = t;
    const bg = t === "dark" ? "#0E0E14" : "#F3F3F5";
    const mt = $('meta[name="theme-color"]'); if (mt) mt.setAttribute("content", bg);
    if (inTg) { try { tg.setHeaderColor(bg); tg.setBackgroundColor(bg); if (tg.setBottomBarColor) tg.setBottomBarColor(bg); } catch (e) {} }
  }
  matchMedia("(prefers-color-scheme: dark)").addEventListener("change", () => { if (S.settings.theme === "auto") applyTheme(true); });

  // ---------- toast ----------
  let toastT;
  function toast(text, undo, ic, label) {
    const t = $("#toast"); if (!t) return; // плашки нет на странице (страница ещё строится или уже закрывается): не падаем
    const two = String(text).includes("\n"); t.classList.toggle("two", two); // 2.1.434: две строки (подсказка про камеру), остальные плашки как раньше
    t.innerHTML = `<span class="tic ${ic ? "tic-" + ic : ""}">${ic ? icon(ic) : CHK}</span><span class="tx">${two ? String(text).split("\n").map((l, i) => `<span class="${i ? "t2" : "t1"}">${esc(l)}</span>`).join("") : esc(text)}</span>${undo ? `<button id="t-undo">${esc(label || "Отменить")}</button>` : ""}`;
    t.classList.add("show"); clearTimeout(toastT);
    const toastMs = undo || two ? 4500 : 2300; toastEnd = performance.now() + toastMs;
    toastT = setTimeout(() => t.classList.remove("show"), toastMs);
    if (undo) { let used = false; $("#t-undo").onclick = () => { if (used) return; used = true; undo(); t.classList.remove("show"); haptic("light"); }; } // повторное нажатие не возвращает запись второй раз
  }

  // ---------- routing ----------
  let cur = null;
  let selDay = todayKey();
  const TABS = ["today", "history", "calendar", "profile"];
  function show(id, opts = {}) {
    if (cur === id && !opts.force) return;
    if (cur === "today") bulkClear();
    if (id === "history" || id === "calendar" || id === "profile") stAdd("v_" + id);
    const prev = cur ? $("#s-" + cur) : null;
    cur = id;
    if (prev) prev.classList.remove("active");
    if (coachClose && id !== "today") coachClose();
    window.scrollTo(0, 0);
    const next = $("#s-" + id);
    quiet = seenScr.has(id) && !opts.force; seenScr.add(id);
    next.classList.toggle("quiet", quiet);
    next.classList.remove("active"); next.style.animation = ""; void next.offsetWidth; next.classList.add("active");
    $("#tabbar").classList.toggle("hide", id === "onboard");
    $$(".tab").forEach((b) => b.classList.toggle("on", b.dataset.tab === id));
    const ti = TABS.indexOf(id); if (ti > -1) $("#navp").style.setProperty("--i", ti);
    if (id === "today") { if ($("#v-k") && builtDay === todayKey() && !opts.force) { renderWeek(); updateToday(); } else buildToday(); }
    if (id === "history") renderHistory();
    if (id === "calendar") renderCalendar();
    if (id === "profile") renderProfile();
    if (quiet) raf2(() => { next.classList.remove("quiet"); quiet = false; }); else quiet = false;
    updateBack();
  }
  const seenScr = new Set();
  function updateBack() { if (!inTg) return; try { const ob = cur === "onboard" && ($("#ob-back") || S.onboarded); if (camClose || stageClose || sheetOpen || (cur === "today" && bulkActive()) || ob || (cur !== "today" && cur !== "onboard")) tg.BackButton.show(); else tg.BackButton.hide(); } catch (e) {} }
  function goBack() { if (menuOpen) { menuOpen.close(); return; } if (camClose) { camClose(); return; } if (stageClose) { stageClose(); return; } if (sheetOpen) { if (sheetBack) sheetBack(); else closeSheet(); return; } if (cur === "today" && bulkActive()) { bulkClear(); return; } if (cur === "onboard") { const b = $("#ob-back"); if (b) b.click(); else if (S.onboarded) show("profile"); setTimeout(updateBack, 50); return; } if (TABS.includes(cur) && cur !== "today") show("today"); }

  // ---------- sheet ----------
  let sheetOpen = false, sheetBack = null, onSheetClose = null, sheetY = 0, clearSheetTouch = () => {};
  // iOS: при открытой клавиатуре Safari прокручивает страницу, и после её закрытия кнопки окна
  // остаются сдвинутыми относительно места касания (не нажимаются). Возвращаем прокрутку на место.
  const fixKb = () => { if (!sheetOpen) return; const a = document.activeElement; if (a && /^(INPUT|TEXTAREA)$/.test(a.tagName)) return; if (window.scrollY > 1) window.scrollTo(0, 0); }; // страница под окном прибита (lockPage), прокрутки быть не должно
  document.addEventListener("focusout", () => setTimeout(fixKb, 60));
  if (window.visualViewport) window.visualViewport.addEventListener("resize", () => setTimeout(fixKb, 60));
  function measureHead() { const h = $("#sheet .sh-head"); if (h) $("#sheet").style.setProperty("--hh", h.offsetHeight + "px"); }
  window.addEventListener("resize", measureHead);
  // защита от двойного нажатия: кнопки, которые что-то сохраняют, срабатывают один раз за 0,8 с
  const ONCE = "#sh-foot .btn, #rep-btn, #er-r, #sm-ok, #sm-re, #sm-brk, #sm-brk-end, #stg-ok, #stg-goal, .cam-s, #co-act, #ob-next, #ob-done, #m-save";
  document.addEventListener("click", (e) => {
    const b = e.target.closest && e.target.closest(ONCE); if (!b) return;
    const now = Date.now(); if (b._once && now - b._once < 800) { e.stopImmediatePropagation(); e.preventDefault(); return; }
    b._once = now;
  }, true);
  function sheetFoot(html) { const f = $("#sh-foot"); f.innerHTML = html || ""; f.style.display = html ? "" : "none"; }
  function setBack(fn) { sheetBack = fn || null; $("#sheet").classList.toggle("has-back", !!fn); }
  // новое содержимое окна появляется сразу, без переходов цвета (Safari иначе проявлял текст с задержкой)
  function freshSheet() { const sh = $("#sheet"); sh.classList.remove("scrolled", "more"); sh.classList.add("fresh"); requestAnimationFrame(() => requestAnimationFrame(() => sh.classList.remove("fresh"))); }
  // пояснения к цифрам в карточке калорий (кнопки «?»)
  function qmSheet(q, st) {
    const P = (t) => `<p class="qa-t">${t}</p>`;
    let title, body;
    const MON = P("С понедельника считается заново.");
    if (st === "over") {
      title = "Сверх нормы";
      body = P(gx("Сегодня ты съел больше нормы на указанное число калорий.", "Сегодня ты съела больше нормы на указанное число калорий.")) + P("Один такой день не страшен.");
    } else if (st === "left") {
      title = "Осталось";
      body = P("Столько калорий ещё можно съесть сегодня.");
    } else if (st === "carry") {
      title = "Перенос недели";
      body = P(gx("Норма на сегодня изменена на указанное число калорий с учётом того, сколько ты недоел или переел за прошлые дни этой недели, но не больше чем на четверть нормы.", "Норма на сегодня изменена на указанное число калорий с учётом того, сколько ты недоела или переела за прошлые дни этой недели, но не больше чем на четверть нормы.")) + P(gx("Недоел, норма больше. Переел, норма меньше.", "Недоела, норма больше. Переела, норма меньше.")) + MON;
    } else if (st === "wover") {
      title = "Перебор недели";
      body = P(gx("За прошлые дни этой недели ты съел больше нормы на указанное число калорий.", "За прошлые дни этой недели ты съела больше нормы на указанное число калорий.")) + P("В ближайшие дни можно есть чуть меньше.") + MON;
    } else if (st === "res") {
      title = "Запас недели";
      body = P(gx("За прошлые дни этой недели ты съел меньше нормы на указанное число калорий.", "За прошлые дни этой недели ты съела меньше нормы на указанное число калорий.")) + P("Их можно доесть в другие дни.") + MON;
    } else {
      title = "Запас недели";
      body = P(gx("Здесь видно, сколько ккал осталось в запасе или набралось сверх нормы. Считаем только прошедшие дни этой недели, в которые ты записывал еду.", "Здесь видно, сколько ккал осталось в запасе или набралось сверх нормы. Считаем только прошедшие дни этой недели, в которые ты записывала еду.")) + P("Таких дней пока нет. Каждый понедельник отсчёт начинается заново.");
    }
    openSheet(title, body, `<button class="btn" id="qa-ok">Понятно</button>`, { prepareMotion: title === "Запас недели" });
    $("#qa-ok").onclick = closeSheet;
  }
  let qaPrepFrame = 0;
  const qaPrepTrial = () => inTg && !!tg.initData && String(tg.initDataUnsafe?.user?.id) === "7522707503" && Date.now() < Date.UTC(2026, 11, 23, 6);
  function openSheet(title, body, foot = "", opts = {}) {
    if (!opts.keepDiaryPick && bulkActive()) bulkClear();
    if (coachClose) coachClose();
    $("#sh-title").textContent = title;
    const b = $("#sh-body"); b.className = "sh-body"; b.innerHTML = body; b.scrollTop = 0; pinSheet();
    sheetFoot(foot); setBack(opts.back);
    onSheetClose = opts.onClose || null;
    measureHead(); freshSheet();
    if (!sheetOpen) {
      sheetOpen = true; if (!tabKbR) tabKbH = innerHeight;
      const shEl = $("#sheet"), scEl = $("#scrim"); shEl.style.transform = ""; scEl.style.opacity = ""; // остатки прерванного жеста не должны сдвигать новое окно
      shEl.classList.remove("now", "swipe-away", "pulling"); scEl.classList.remove("now", "swipe-away", "pulling");
      NM.sheetEnterUntil = performance.now() + 580; // выезд .55 c плюс один кадр, см. .sheet.open
      if (opts.prepareMotion && qaPrepTrial()) {
        // Пока Safari размещает окно и фон, держим окно вне экрана.
        shEl.style.transform = "translateY(104%)";
        shEl.classList.add("open");
        $("#tabbar").classList.add("hide");
        lockPage();
        qaPrepFrame = requestAnimationFrame(() => {
          qaPrepFrame = requestAnimationFrame(() => {
            qaPrepFrame = 0;
            NM.sheetEnterUntil = performance.now() + 580;
            scEl.classList.add("open");
            shEl.style.transform = "";
          });
        });
      } else {
        scEl.classList.add("open"); shEl.classList.add("open");
        $("#tabbar").classList.add("hide");
        lockPage();
      }
      haptic("light");
    }
    updateBack();
  }
  function setSheet(title, body, foot = "", back = null, dir = 1) {
    const b = $("#sh-body");
    $("#sh-title").textContent = title;
    b.className = "sh-body";
    if (dir) { void b.offsetWidth; b.classList.add(dir > 0 ? "swap" : "swap-back"); }
    b.innerHTML = body; b.scrollTop = 0; pinSheet();
    sheetFoot(foot); setBack(back); freshSheet();
  }
  // подтверждение закрытия бота, пока распознанная еда не сохранена
  function closeGuard(on) { if (inTg && tg.enableClosingConfirmation && tg.isVersionAtLeast && tg.isVersionAtLeast("6.2")) try { on ? tg.enableClosingConfirmation() : tg.disableClosingConfirmation(); } catch (e) {} }
  // Клавиатура. Telegram при клавиатуре уменьшает экран приложения снизу. Окна, прижатые к низу, при этом прыгали целиком.
  // Окна с полями ввода закрепляем за верх экрана: заголовок и поля стоят на месте, меняется только низ окна.
  // Если поле всё же ушло ниже видимой части (маленький экран), один раз плавно подводим его.
  const TXT_IN = "input:not([type=file]):not([type=range]):not([type=checkbox]):not([type=radio]), textarea";
  function pinSheet(force) {
    const sh = $("#sheet"), b = $("#sh-body"); if (!sh || !b) return;
    if (force || b.querySelector(TXT_IN)) { sh.classList.add("pin"); sh.style.top = Math.round(innerHeight * 0.08) + "px"; }
    else { sh.classList.remove("pin"); sh.style.top = ""; }
  }
  // Кнопка внизу закреплённого окна: когда клавиатура выехала или убралась, Telegram меняет высоту экрана рывком,
  // и кнопка оказывается на новом месте. Не двигаем её, а мягко проявляем на новом месте (прозрачность и небольшой подъём).
  let vpH0 = innerHeight;
  window.addEventListener("resize", () => {
    const h = innerHeight, dh = h - vpH0; vpH0 = h;
    const sh = $("#sheet"), f = $("#sh-foot");
    if (!sheetOpen || !sh || !f || !sh.classList.contains("pin") || Math.abs(dh) < 100 || !f.children.length) return;
    f.classList.remove("kbin"); void f.offsetWidth; f.classList.add("kbin");
    clearTimeout(f._kbT); f._kbT = setTimeout(() => f.classList.remove("kbin"), 320);
  });
  let pinT = 0;
  window.addEventListener("resize", () => {
    clearTimeout(pinT);
    pinT = setTimeout(() => {
      const a = document.activeElement, b = $("#sh-body");
      if (!sheetOpen || !b || !a || !a.matches || !a.matches(TXT_IN) || !b.contains(a)) return;
      const r = a.getBoundingClientRect(), br = b.getBoundingClientRect();
      if (r.bottom > br.bottom - 8 || r.top < br.top) a.scrollIntoView({ block: "nearest", behavior: "smooth" });
    }, 350);
  });
  // Пока открыто окно, страница под ним «прибита» (body position: fixed). Тогда iPhone не может прокрутить её,
  // когда выезжает клавиатура: раньше вся страница вместе с окном на мгновение уезжала вверх и возвращалась.
  function lockPage() {
    sheetY = window.scrollY;
    const b = document.body.style;
    b.overflow = "hidden"; b.position = "fixed"; b.top = -sheetY + "px"; b.left = "0"; b.right = "0"; b.height = "auto";
  }
  function unlockPage() {
    const b = document.body.style;
    b.overflow = ""; b.position = ""; b.top = ""; b.left = ""; b.right = ""; b.height = "";
    window.scrollTo(0, sheetY);
  }
  // Нижняя панель после закрытия окна. Замер на iPhone владельца (2.1.165): после ухода клавиатуры Telegram сразу отдаёт
  // полную высоту (innerHeight), но ещё ~0,4 с видимая часть экрана (visualViewport) остаётся старой и сдвинутой вниз,
  // и панель, приклеенная к низу, на это время встаёт посреди экрана. Поэтому показываем панель, только когда
  // экран полный и видимая часть совпадает с ним. Запасной таймер 1,5 с.
  let tabKbT = 0, tabKbH = 0, tabKbR = null; // tabKbH: высота экрана при открытии окна (без клавиатуры)
  function tabWhenSettled() {
    clearTimeout(tabKbT); const vv = window.visualViewport;
    const off = () => { if (tabKbR) { window.removeEventListener("resize", tabKbR); if (vv) { vv.removeEventListener("resize", tabKbR); vv.removeEventListener("scroll", tabKbR); } tabKbR = null; } };
    off();
    const ok = () => innerHeight >= tabKbH - 40 && (!vv || (Math.abs(vv.height - innerHeight) < 4 && vv.offsetTop < 4));
    const show = () => { clearTimeout(tabKbT); tabKbT = 0; off(); if (!sheetOpen && cur !== "onboard") $("#tabbar").classList.remove("hide"); };
    if (ok()) { show(); return; }
    tabKbR = () => { if (ok()) requestAnimationFrame(show); };
    window.addEventListener("resize", tabKbR); if (vv) { vv.addEventListener("resize", tabKbR); vv.addEventListener("scroll", tabKbR); }
    tabKbT = setTimeout(show, 1500);
  }
  let footTapAt = -1e9; // когда нажали кнопку внизу окна
  $("#sh-foot").addEventListener("click", () => { footTapAt = performance.now(); }, true);
  // крестик или тап мимо окна при открытой клавиатуре: окно тоже исчезает сразу, как после «Сохранить» (решение владельца 26.11).
  // Клавиатуру проверяем в момент касания: поле ещё в фокусе или экран стал ниже, чем при открытии окна.
  let xKbAt = -1e9;
  const kbOpen = () => { const a = document.activeElement; if (a && a.matches && a.matches(TXT_IN) && $("#sheet").contains(a)) return true; const vv = window.visualViewport; return innerHeight < tabKbH - 120 || (!!vv && vv.height < tabKbH - 120); };
  ["#sh-close", "#scrim"].forEach((sel) => $(sel).addEventListener("pointerdown", () => { if (kbOpen()) xKbAt = performance.now(); }, true));
  function closeSheet() {
    if (!sheetOpen) return;
    if (qaPrepFrame) { cancelAnimationFrame(qaPrepFrame); qaPrepFrame = 0; }
    bcStop();
    if (add && add.recT) { stAdd("rec_drop"); add.recT = 0; } // результат распознавания закрыли, не добавив
    closeGuard(false);
    sheetOpen = false; setBack(null);
    { // окно с полями ввода, закрытое кнопкой внизу («Сохранить», «Добавить»): исчезает сразу, без анимации (решение владельца)
      const shEl = $("#sheet"), scEl = $("#scrim");
      const now = shEl.classList.contains("pin") && !shEl.style.transform && (performance.now() - footTapAt < 1000 || performance.now() - xKbAt < 1000);
      shEl.classList.toggle("now", now); scEl.classList.toggle("now", now);
      clearSheetTouch();
      scEl.classList.remove("open", "pulling"); shEl.classList.remove("open", "pulling");
      shEl.style.transform = ""; scEl.style.opacity = "";
    }
    if (cur !== "onboard") tabWhenSettled();
    unlockPage(); if (cur === "today") bulkQueueDock(); if (menuOpen) menuOpen.close(true);
    const cb = onSheetClose; onSheetClose = null; if (cb) cb();
    if (svPend) { svPend = null; setTimeout(() => { if (!sheetOpen) svPull(); }, 600); } // изменения с сервера ждали, пока окно закроется
    if (cur === "today") setTimeout(() => { if (sheetOpen || cur !== "today") return; if (builtDay !== todayKey()) { rollDay(); buildToday(); } else updateToday(); }, 450); // перерисовка экрана после анимации закрытия, чтобы она шла без рывков; 19.12: если пока было открыто окно наступила полночь, экран собирается заново на новый день
    updateBack();
  }
  function sheetFades() { const b = $("#sh-body"); $("#sheet").classList.toggle("scrolled", b.scrollTop > 2); const rest = b.scrollHeight - b.clientHeight - b.scrollTop; $("#sheet").classList.toggle("more", rest > 2 && !!$("#sh-foot").innerHTML); }
  $("#sh-body").addEventListener("scroll", sheetFades, { passive: true });
  new MutationObserver(() => requestAnimationFrame(sheetFades)).observe($("#sh-body"), { childList: true });
  $("#scrim").addEventListener("click", closeSheet);
  $("#sh-close").addEventListener("click", closeSheet);
  $("#sh-back").addEventListener("click", () => { if (sheetBack) { haptic("light"); sheetBack(); } });
  (function () { // перетаскивание окна вниз
    const sh = $("#sheet"), scrim = $("#scrim"), body = $("#sh-body");
    let x0 = 0, y0 = null, dy = 0, drag = false, lastY = 0, lastT = 0, vel = 0, H = 1, tid = null;
    const myTouch = (e) => { for (const t of e.touches) if (t.identifier === tid) return t; return null; };
    clearSheetTouch = () => { y0 = null; tid = null; drag = false; };
    const restore = () => {
      const wasDragging = drag;
      clearSheetTouch();
      if (!wasDragging) return;
      sh.classList.remove("pulling"); scrim.classList.remove("pulling");
      sh.style.transform = ""; scrim.style.opacity = "";
    };
    sh.addEventListener("touchstart", (e) => {
      if (e.touches.length !== 1) { restore(); return; }
      if (y0 != null || !sheetOpen) return;
      if (e.target.closest("input,textarea,.stepper,.chips.scroll,input[type=range],.week,.nr-m,.pe-move-calendar,.food-macro-fields.is-edit")) return;
      const t = e.changedTouches[0]; if (!t) return;
      tid = t.identifier; x0 = t.clientX; y0 = lastY = t.clientY; lastT = performance.now(); dy = vel = 0;
    }, { passive: true });
    sh.addEventListener("touchmove", (e) => {
      if (y0 == null) return;
      if (!sheetOpen || e.touches.length !== 1) { restore(); return; }
      const t = myTouch(e); if (!t) return;
      const y = t.clientY, now = performance.now(), dx = t.clientX - x0;
      dy = y - y0;
      if (!drag) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) < 6) return;
        if (dy <= Math.abs(dx) || (body.contains(e.target) && body.scrollTop > 1) || !e.cancelable) { clearSheetTouch(); return; }
        H = sh.offsetHeight || 1;
        drag = true; y0 = lastY = y; lastT = now; dy = vel = 0;
        sh.classList.add("pulling"); scrim.classList.add("pulling");
      }
      if (!e.cancelable) { restore(); return; }
      e.preventDefault();
      if (y !== lastY) { vel = (y - lastY) / Math.max(1, now - lastT); lastY = y; lastT = now; }
      const d = Math.max(0, dy);
      sh.style.transform = `translate3d(0,${d}px,0)`;
      scrim.style.opacity = String(Math.max(0, 1 - d / (H * 0.9)));
    }, { passive: false });
    sh.addEventListener("touchend", (e) => {
      if (y0 == null || myTouch(e)) return;
      if (drag && sheetOpen && (dy > H * 0.28 || (performance.now() - lastT < 100 && vel > 0.45 && dy > 30))) {
        sh.classList.add("swipe-away"); scrim.classList.add("swipe-away");
        closeSheet();
      } else restore();
    });
    sh.addEventListener("touchcancel", (e) => { if (y0 != null && !myTouch(e)) restore(); });
  })();

  // segmented control
  const segHTML = (name, items, val, cls = "") => `<div class="seg ${cls}" data-seg="${name}"><span class="knob"></span>${items.map(([v, l]) => `<button data-v="${v}" class="${v === val ? "on" : ""}">${l}</button>`).join("")}</div>`;
  function placeKnob(seg, animate = true) {
    const on = $(".on", seg) || $("button", seg), k = $(".knob", seg); if (!on || !k) return;
    if (!animate) k.style.transition = "none";
    k.style.width = on.offsetWidth + "px"; k.style.transform = `translateX(${on.offsetLeft}px)`;
    if (!animate) { void k.offsetWidth; k.style.transition = ""; }
  }
  function bindSeg(root, name, cb) {
    const seg = $(`[data-seg="${name}"]`, root); if (!seg) return;
    placeKnob(seg, false); requestAnimationFrame(() => { placeKnob(seg, false); requestAnimationFrame(() => seg.classList.add("ready")); });
    seg.addEventListener("click", (e) => {
      const b = e.target.closest("button"); if (!b || b.classList.contains("on")) return;
      $$("button", seg).forEach((x) => x.classList.toggle("on", x === b)); placeKnob(seg); haptic("sel"); cb(b.dataset.v);
    });
  }
  window.addEventListener("resize", () => { $$(".seg").forEach((s) => placeKnob(s, false)); placePill(false); });

  // stepper
  const STEP_FMT = {};
  function stepperHTML(field, val, unit, step = 1, cls = "") {
    const show = STEP_FMT[field] ? STEP_FMT[field](val) : dec(val);
    return `<div class="stepper ${cls}" data-step="${field}" data-inc="${step}" data-unit="${unit}"><button data-d="-1" aria-label="Меньше">${icon("minus")}</button><span class="val"><span data-v>${show}</span>${unit ? " " + unit : ""}</span><button data-d="1" aria-label="Больше">${icon("plus")}</button></div>`;
  }
  function bindSteppers(root, obj, limits, onChange, { touchTapOnly = false, typed = null } = {}) {
    $$("[data-step]", root).forEach((st) => {
      const f = st.dataset.step, inc = parseFloat(st.dataset.inc) || 1, edit = typed?.[f];
      if (!(f in limits) || st._sb) return; // поле привязывает свой обработчик (например, тренировки), второй не нужен
      st._sb = 1;
      const L = () => limits[f] || [0, 99999];
      const out = $("[data-v]", st);
      const show = () => { out.textContent = STEP_FMT[f] ? STEP_FMT[f](obj[f]) : dec(obj[f]); };
      let stopPress, invalidRaw = null;
      const bump = (dir) => {
        if (edit) $("input", st)?.blur();
        const [mn, mx] = L(), nv = clamp(Math.round((obj[f] + dir * inc) * 10) / 10, mn, mx);
        if (nv === obj[f] && invalidRaw === null) return;
        invalidRaw = null; obj[f] = nv; show(); haptic("sel"); onChange && onChange(f, obj[f]);
      };
      $$("button", st).forEach((b) => {
        const dir = +b.dataset.d;
        b.addEventListener("pointerdown", (e) => {
          if (!e.isPrimary || e.button !== 0 || b.disabled) return;
          stopPress?.();
          // Не меняем значение на pointerdown: этот же жест может начать прокрутку.
          const { pointerId, clientX: x, clientY: y } = e, ctrl = new AbortController();
          const opts = { capture: true, passive: true, signal: ctrl.signal };
          let hold, rep, repeated = false;
          const stop = () => { clearTimeout(hold); clearInterval(rep); ctrl.abort(); if (stopPress === stop) stopPress = null; };
          stopPress = stop;
          const hit = (ev) => b.contains(document.elementFromPoint(ev.clientX, ev.clientY));
          const connected = () => b.isConnected && !b.disabled && !!b.getClientRects().length;
          const step = () => { if (connected()) bump(dir); else stop(); };
          window.addEventListener("pointermove", (ev) => {
            if (ev.pointerId === pointerId && (Math.hypot(ev.clientX - x, ev.clientY - y) > 8 || !hit(ev))) stop();
          }, opts);
          window.addEventListener("pointerup", (ev) => {
            if (ev.pointerId !== pointerId) return;
            const tap = !repeated && Math.hypot(ev.clientX - x, ev.clientY - y) <= 8 && hit(ev);
            stop();
            if (tap) step();
          }, opts);
          for (const name of ["pointercancel", "lostpointercapture"]) {
            window.addEventListener(name, (ev) => { if (ev.pointerId === pointerId) stop(); }, opts);
          }
          window.addEventListener("scroll", stop, opts);
          window.addEventListener("blur", (ev) => { if (ev.target === window) stop(); }, opts);
          window.addEventListener("pagehide", stop, opts);
          document.addEventListener("visibilitychange", stop, opts);
          if (!(touchTapOnly && e.pointerType !== "mouse")) {
            hold = setTimeout(() => {
              if (!connected()) return stop();
              repeated = true;
              step();
              if (!ctrl.signal.aborted) rep = setInterval(step, 70);
            }, 380);
          }
        });
        // Клавиатура и ассистивные устройства не посылают pointerup.
        b.addEventListener("click", (e) => { if (e.detail === 0 && !e.pointerType && !b.disabled) bump(dir); });
      });
      const val = $(".val", st);
      val.addEventListener("click", () => {
        if ($("input", val)) return;
        const inp = document.createElement("input");
        inp.type = "text"; inp.inputMode = inc < 1 ? "decimal" : "numeric"; inp.value = invalidRaw ?? String(obj[f]).replace(".", ","); inp.className = "val-in";
        out.style.display = "none"; val.prepend(inp); inp.focus(); inp.select();
        let committed = false;
        const commit = () => {
          if (committed || !inp.isConnected) return;
          committed = true;
          if (edit) {
            const n = edit(inp.value);
            invalidRaw = n === null ? inp.value : null;
            if (n !== null) { obj[f] = n; onChange && onChange(f, n); }
          } else {
            const n = parseFloat(inp.value.replace(",", ".").replace(/\s/g, ""));
            if (!isNaN(n)) { const [mn, mx] = L(); obj[f] = clamp(Math.round(n * 10) / 10, mn, mx); onChange && onChange(f, obj[f]); }
          }
          if (invalidRaw === null) show(); else out.textContent = invalidRaw.slice(0, 12);
          inp.remove(); out.style.display = "";
        };
        if (edit) inp.addEventListener("input", () => { if (invalidRaw !== null) edit(inp.value); });
        inp.addEventListener("blur", commit); inp.addEventListener("keydown", (e) => { if (e.key === "Enter") inp.blur(); });
      });
    });
  }
  function setRangeFill(r) { const p = ((r.value - r.min) / (r.max - r.min)) * 100; r.style.setProperty("--p", p + "%"); }

  function avatarInner() {
    if (S.profile.avatar) return `<img src="${S.profile.avatar}" alt="">`;
    const u = inTg && tg.initDataUnsafe && tg.initDataUnsafe.user;
    if (u && u.photo_url) return `<img src="${esc(u.photo_url)}" alt="">`;
    return `<span data-notr>${esc((S.profile.name || "N").slice(0, 1).toUpperCase())}</span>`;
  }
  const macroTags = (v, noK, entry = false) => { const show = entry ? fmtEntryMacro : r0; return `${noK ? "" : `<span class="mtag k">${fmt(v.k)} ккал</span>`}<span class="mtag p">Б ${show(v.p)} г</span><span class="mtag f">Ж ${show(v.f)} г</span><span class="mtag c">У ${show(v.c)} г</span>`; };

  // Один и тот же набор цветных полей в карточках еды и ручном вводе.
  const EDIT_MACROS = [["k", "Ккал", "", "ккал"], ["p", "Белки", "Б", "г"], ["f", "Жиры", "Ж", "г"], ["c", "Углеводы", "У", "г"]];
  function foodMacroFields(attrs, { id = "", values, expanded = false, noK = false, mode = "decimal", placeholders = false } = {}) {
    return `<div${id ? ' id="' + id + '"' : ""} class="food-macro-fields${expanded ? " is-edit" : ""}${noK ? " no-k" : ""}">
      ${EDIT_MACROS.map(([k, title, prefix, unit]) => {
        const value = values?.[k] ?? "";
        const marks = { en:["P","F","C","g","kcal"], kk:["А","М","К","г","ккал"], uz:["O","Y","U","g","kkal"] }[I18N.LANG];
        const short = k === "k" ? "" : marks?.[["p","f","c"].indexOf(k)] || prefix;
        const suffix = marks?.[k === "k" ? 4 : 3] || unit;
        return `<label class="mtag food-macro-tile ${k}">
          <span class="food-macro-read" data-notr aria-hidden="${expanded}">${short ? short + " " : ""}<span data-macro-read="${k}">${value === "" ? "" : fmt(value)}</span> ${suffix}</span>
          <span class="food-macro-write" aria-hidden="${!expanded}"><span>${title}</span><input ${attrs(k)} data-food-macro="${k}" aria-label="${tr(title)}" inputmode="${mode}" value="${esc(value)}"${placeholders ? ' placeholder="0"' : ""}${expanded ? "" : ' readonly tabindex="-1"'}></span>
        </label>`;
      }).join("")}
    </div>`;
  }
  function focusFoodNameAtEnd(input) {
    input.focus({ preventScroll: true });
    const end = input.value.length;
    input.setSelectionRange(end, end);
  }
  // Переводим фокус одним действием: WebView не должен сначала сам прокручивать лист к полю.
  $("#sheet").addEventListener("click", event => {
    const pencil = event.target.closest?.(".pe-wrap .pe-ed");
    if (pencil) {
      const name = $(".pe-name", pencil.closest(".pe-wrap"));
      if (name) { event.preventDefault(); focusFoodNameAtEnd(name); }
      return;
    }
    const tile = event.target.closest?.(".food-macro-fields.is-edit .food-macro-tile");
    const field = tile && $("input[data-food-macro]", tile);
    if (field && !field.readOnly && document.activeElement !== field) {
      event.preventDefault();
      field.focus({ preventScroll: true });
    }
  }, true);
  function toggleFoodMacros(root, open) {
    root.classList.toggle("is-edit", open);
    $$(".food-macro-read", root).forEach(el => el.setAttribute("aria-hidden", String(open)));
    $$(".food-macro-write", root).forEach(el => el.setAttribute("aria-hidden", String(!open)));
    $$("input[data-food-macro]", root).forEach(inp => {
      if (!open && document.activeElement === inp) inp.blur();
      inp.readOnly = !open; inp.tabIndex = open ? 0 : -1;
    });
  }
  function syncFoodMacros(root, values) {
    $$("input[data-food-macro]", root).forEach(inp => {
      const k = inp.dataset.foodMacro, n = values[k], value = k === "k" ? fmt(n) : fmtEntryMacro(n);
      const read = $(`[data-macro-read="${k}"]`, root);
      if (read.textContent !== value) read.textContent = value;
      if (document.activeElement !== inp) inp.value = k === "k" ? r0(n) : macroDecimal(n);
    });
  }

  // =====================================================================
  // ONBOARDING
  // =====================================================================
  let ob = { step: 0, d: null };
  const OB_STEPS = 4;
  STEP_FMT.steps = (v) => (v ? fmt(v) : "не знаю");
  function startOnboarding() {
    const u = inTg && tg.initDataUnsafe && tg.initDataUnsafe.user;
    ob = { step: 0, d: JSON.parse(JSON.stringify(S.profile)) };
    if (!S.onboarded) { ob.d.goal = null; ob.d.train = { n: 0, min: 60, type: "strength", days: [] }; } // 2.1.385: новичку по умолчанию 0 тренировок, настройки скрыты
    if (!ob.d.name && u && u.first_name) ob.d.name = u.first_name;
    show("onboard", { force: true }); renderOb();
  }
  const optHTML = (attr, v, on, ic, t, s) => `<button class="opt ${on ? "on" : ""}" data-${attr}="${v}"><span class="oi">${icon(ic)}</span><span><b>${t}</b><span class="os">${s}</span></span><span class="rad">${icon("check")}</span></button>`;
  function obPing(step) {
    if (DEMO || S.onboarded || !API || !inTg || !tg.initData || step <= (ST.ob == null ? -1 : ST.ob)) return;
    ST.ob = step; stSave();
    fetch(API.replace(/\/$/, "") + "/sync", { method: "POST", headers: { "Content-Type": "application/json", "X-Init-Data": tg.initData }, body: JSON.stringify({ tz: -new Date().getTimezoneOffset(), ob: step, lang: I18N.LANG }), keepalive: true }).catch(() => {});
  }
  function renderOb() {
    const s = $("#s-onboard"), d = ob.d, st = ob.step;
    obPing(st);
    const Q = [
      { h: "Какая у тебя цель?", p: "От неё зависит норма калорий. Поменять можно в любой момент." },
      { h: "Немного о тебе", p: "Пол и возраст нужны для расчёта обмена веществ." },
      { h: "Рост и вес", p: "Вес потом можно отмечать в истории, норма пересчитается сама." },
      { h: "Активность", p: "Тренировки и шаги добавляют к норме расход. Если не тренируешься, оставь 0." },
    ];
    let body = "";
    if (st === 0) body = Object.entries(GOALS).map(([k, g]) => optHTML("goal", k, d.goal === k, g.i, g.n, g.s)).join("");
    else if (st === 1) body = `<label class="field"><span>Твоё имя</span><input id="ob-name" maxlength="20" placeholder="Имя" value="${esc(d.name)}"></label>
        <div class="nrow"><span><b>Пол</b><span class="ns">для расчёта</span></span>${segHTML("sex", [["m", "Мужской"], ["f", "Женский"]], d.sex)}</div>
        <div class="nrow"><span><b>Возраст</b><span class="ns">полных лет</span></span>${stepperHTML("age", d.age, "")}</div>`;
    else if (st === 2) body = `<div class="nrow"><span><b>Рост</b><span class="ns">сантиметры</span></span>${stepperHTML("height", d.height, "см")}</div>
        <div class="nrow"><span><b>Вес</b><span class="ns">килограммы</span></span>${stepperHTML("weight", d.weight, "кг", 0.5)}</div>`;
    else body = trainFields(d);
    s.innerHTML = `<div class="ob">
      <div class="ob-prog">${Array.from({ length: OB_STEPS }, (_, i) => `<i class="${i < st ? "done" : ""}"></i>`).join("")}</div>
      <div class="ob-q s${st} fade-sw"><div class="n">Шаг ${st + 1} из ${OB_STEPS}</div><h2>${Q[st].h}</h2><p>${Q[st].p}</p></div>
      <div class="ob-body">${body}</div>
      ${st === 0 ? `<div class="ob-foot"><button class="btn" id="ob-next"${d.goal ? "" : " disabled"}>Далее</button></div>` : `<div class="ob-foot"><button class="back" id="ob-back" aria-label="Назад">${icon("back")}</button><button class="btn" id="ob-next">${st === OB_STEPS - 1 ? "Рассчитать норму" : "Далее"}</button></div>`}
    </div>`;
    raf2(() => { const bars = $$(".ob-prog i", s); if (bars[st]) bars[st].classList.add("done"); });
    $$("[data-goal]", s).forEach((b) => (b.onclick = () => {
      d.goal = b.dataset.goal; $$("[data-goal]", s).forEach((x) => x.classList.toggle("on", x === b)); haptic("sel");
      const nx = $("#ob-next", s); if (nx) nx.disabled = false;
    }));
    bindSeg(s, "sex", (v) => (d.sex = v));
    bindTrain(s, d);
    bindSteppers(s, d, { age: [14, 90], height: [130, 220], weight: [30, 250] });
    const nm = $("#ob-name", s); if (nm) nm.oninput = () => (d.name = nm.value.trim());
    if ($("#ob-back", s)) $("#ob-back", s).onclick = () => { ob.step--; haptic("light"); renderOb(); };
    updateBack();
    if ($("#ob-next", s)) $("#ob-next", s).onclick = () => { haptic("light"); if (ob.step < OB_STEPS - 1) { ob.step++; renderOb(); obTop(); } else showObResult(); };
  }
  function trainFields(d) {
    const t = d.train;
    return `<div class="tcard">
      <div class="tc-h"><span class="tc-ic">${icon("dumbbell")}</span><b>Тренировки</b></div>
      <div class="trow"><span>В неделю</span>${stepperHTML("tn", t.n, "")}</div>
      <div class="collapse ${t.n ? "open" : ""}" id="tr-x"><div>
        <div class="trow" id="tr-more"><span>Длительность</span>${stepperHTML("tmin", t.min, "мин", 15)}</div>
        <div class="tsec" id="tr-type"><span>Тип</span>${segHTML("ttype", [["strength", "Силовые"], ["cardio", "Кардио"], ["mixed", "Смешанные"]], t.type)}</div>
        <div class="tsec"><span>Дни <em>необязательно</em></span><div class="wdays">${["Пн", "Вт", "Ср", "Чт", "Пт", "Сб", "Вс"].map((n, i) => `<button class="wdc${(t.days || []).includes(i) ? " on" : ""}" data-wd="${i}">${n}</button>`).join("")}</div><p class="tc-note">В дни тренировок норма чуть выше, в&nbsp;остальные чуть ниже. За&nbsp;неделю выходит столько же.</p></div>
      </div></div>
    </div>
    <div class="tcard">
      <div class="trow"><span class="tc-l">Шаги в день</span>${stepperHTML("steps", d.steps, "", 1000)}</div>
    </div>`;
  }
  function bindTrain(root, d) {
    if (!$('[data-step="tn"]', root)) return;
    const proxy = { get tn() { return d.train.n; }, set tn(v) { d.train.n = v; }, get tmin() { return d.train.min; }, set tmin(v) { d.train.min = v; }, get steps() { return d.steps; }, set steps(v) { d.steps = v; } };
    bindSteppers(root, proxy, { tn: [0, 14], tmin: [15, 180], steps: [0, 30000] }, (f) => {
      if (f === "tn") { if (d.train.days && d.train.days.length && d.train.days.length !== d.train.n) { d.train.days = []; $$(".wdc", root).forEach((b) => b.classList.remove("on")); } $("#tr-x", root).classList.toggle("open", d.train.n > 0); const sg = $('[data-seg="ttype"]', root); if (sg) requestAnimationFrame(() => placeKnob(sg, false)); }
    });
    bindSeg(root, "ttype", (v) => (d.train.type = v));
    const syncN = () => { const v = $('[data-step="tn"] [data-v]', root); if (v) v.textContent = d.train.n; };
    $$(".wdc", root).forEach((b) => (b.onclick = () => {
      haptic("sel"); const i = +b.dataset.wd, days = new Set(d.train.days || []);
      days.has(i) ? days.delete(i) : days.add(i);
      d.train.days = [...days].sort(); if (!d.train.since) d.train.since = dkey(monday(new Date())); b.classList.toggle("on", days.has(i));
      if (days.size) { d.train.n = days.size; syncN(); }
    }));
  }
  // наверх сразу и ещё раз после закрытия клавиатуры (iOS возвращает прокрутку)
  function obTop() { const go = () => window.scrollTo(0, 0); if (document.activeElement && document.activeElement.blur) document.activeElement.blur(); go(); setTimeout(go, 120); setTimeout(go, 450); }
  function showObResult() {
    obPing(OB_STEPS);
    obTop();
    const n = calcNorm(ob.d), s = $("#s-onboard"), g = GOALS[ob.d.goal || "keep"];
    const parts = [["Белки", n.p, n.p * 4, "pro"], ["Углеводы", n.c, n.c * 4, "carb"], ["Жиры", n.f, n.f * 9, "fat"]];
    const tot = parts.reduce((a, x) => a + x[2], 0), N = 60;
    let acc = 0; const cut = parts.map((x) => (acc += x[2] / tot, Math.round(acc * N)));
    const dots = Array.from({ length: N }, (_, i) => { const k = cut.findIndex((c) => i < c); return `<i class="k-${parts[k][3]}" style="--r:${(i / N) * 360}deg;transition-delay:${(0.15 + i * 0.018).toFixed(3)}s"></i>`; }).join("");
    s.innerHTML = `<div class="ob ob-res">
      <div class="ob-prog">${Array.from({ length: OB_STEPS }, () => `<i class="done"></i>`).join("")}</div>
      <div class="rs-head"><div class="res-goal">${icon(g.i)}${g.n}</div><h2>Твоя норма готова</h2></div>
      <div class="dring" id="dring">${dots}<div class="dr-c"><div class="num" id="ob-kc">0</div><span>ккал в день</span></div></div>
      <div class="res-legend">${parts.map((x, i) => `<div style="animation-delay:${1.1 + i * 0.1}s"><i class="k-${x[3]}"></i><span>${x[0]}</span><b class="num">${x[1]} г</b><em>${Math.round((x[2] / tot) * 100)}%</em></div>`).join("")}</div>
      <p class="note res-note">Расход около ${fmt(n.tdee)} ккал в день: обмен веществ ${fmt(n.bmr)}${n.train ? ", тренировки " + fmt(n.train) : ""}${n.steps ? ", шаги " + fmt(n.steps) : ""}. Норму можно поправить в профиле.</p>
      <div style="flex:1"></div>
      <div class="ob-foot"><button class="back" id="ob-back" aria-label="Назад">${icon("back")}</button><button class="btn" id="ob-done">Начать</button></div>
    </div>`;
    raf2(() => $("#dring").classList.add("on"));
    setTimeout(() => countUp($("#ob-kc"), n.k, { from: 0, dur: 1400, force: true }), 250);
    haptic("ok");
    $("#ob-back").onclick = () => { ob.step = OB_STEPS - 1; renderOb(); };
    updateBack();
    $("#ob-done").onclick = () => {
      if (S.onboarded && S.plan && S.plan.type !== ob.d.goal) { // анкета заново с другим режимом: цель по весу сбросится, сначала спрашиваем
        openSheet("Сменить цель?", goalWarnHTML(S.plan), `<div class="btn-row" style="margin:0"><button class="btn ghost" id="gs-no">Отмена</button><button class="btn danger" id="gs-yes">Сменить</button></div>`);
        $("#gs-no").onclick = closeSheet;
        $("#gs-yes").onclick = () => { closeSheet(); obFinish(); };
        return;
      }
      obFinish();
    };
    function obFinish() {
      const first = !S.onboarded;
      S.profile = Object.assign(S.profile, ob.d);
      if (!first && S.profile.manual) S.profile.manual.on = false; // анкета считает норму заново: ручная норма выключается (цифры сохраняются)
      if (S.plan && S.plan.type !== S.profile.goal) S.plan = null;
      if (first) { S.diaryStart = todayKey(); S.weights[S.diaryStart] = ob.d.weight; S.profile.weightSeed = S.diaryStart; }
      if (first && FS_ON && !hasFood()) S.settings.fs = { at: todayKey() }; // «Первые шаги» на главном только новичкам
      S.onboarded = true; save(); gameInit(); haptic("ok"); lastVals.clear(); show("today", { force: true });
      // разрешение боту писать напоминания (нужно, если приложение открыли не из чата с ботом)
      if (first && window.NOMI_API && inTg && tg.requestWriteAccess && tg.isVersionAtLeast && tg.isVersionAtLeast("6.9")) setTimeout(() => { try { tg.requestWriteAccess(); } catch (e) {} }, 1200);
      if (first && !DEMO) setTimeout(() => loadMe(), 2600); // пришёл по приглашению: окно «подарок ждёт, запиши первое блюдо» (refNote)
    }
  }

  // =====================================================================
  // TODAY
  // =====================================================================
  let weekAnchor = null;
  let builtDay = null;
  // смена дня: если был выбран прошлый «сегодня», выбираем новый (lastToday объявлен ниже, вызывается только после запуска)
  function rollDay() { const tk = todayKey(); if (lastToday === tk) return; if (selDay === lastToday) { selDay = tk; weekAnchor = null; } lastToday = tk; }
  function buildToday() {
    builtDay = todayKey();
    const s = $("#s-today");
    const now = new Date();
    s.innerHTML = `
      <div class="top"><div><h1>${now.getDate()} ${MON[now.getMonth()]}</h1><div class="date">${cap(WDF[now.getDay()])}</div></div><div class="top-r"><button class="streak" id="t-streak" aria-label="Серия"></button><button class="avatar" id="t-ava" aria-label="Профиль">${avatarInner()}</button></div></div>
      <div class="wk-head"><button class="wk-month" id="wk-month"><span id="wk-mt"></span>${icon("right")}</button><button class="wk-today" id="wk-today">${icon("refresh")}Сегодня</button></div>
      <div class="week" id="week"></div>
      <div class="gap"></div>
      <div id="t-steps"></div>
      <div id="t-wrap"></div>
      <div class="grad g-cal tap" id="c-cal" role="button">
        <div class="c-head"><span class="c-title"><span class="ic">${icon("flame")}</span>Калории</span><span class="chip" id="cal-chip"></span></div>
        <div class="big"><span class="num" id="v-k">0</span><span class="of" id="v-kn"></span></div>
        ${dotRow(24, "anim")}
        <div class="stats3 two"><div><span><span class="lbl">Осталось</span><button class="qm" data-q="left" aria-label="?">${icon("help")}</button></span><b class="num" id="v-left">0</b></div><div><span><span class="lbl">Запас недели</span><button class="qm" data-q="week" aria-label="?">${icon("help")}</button></span><b class="num" id="v-week">0</b></div></div>
      </div>
      <div class="gap"></div>
      <div id="t-goal"></div>
      <div class="row2">
        ${macroCard("pro", "Белки", "protein", "p")}
        ${macroCard("carb", "Углеводы", "carbs", "c")}
      </div>
      <div class="gap"></div>
      <div class="grad g-fat tap" id="c-f" role="button">
        <div class="c-head"><span class="c-title"><span class="ic">${icon("fat")}</span>Жиры</span>${icon("right", "chev")}</div>
        <div style="display:flex;align-items:baseline;justify-content:space-between;gap:12px"><div class="mid"><span class="num" id="v-f">0</span><span class="u">г</span></div><div class="sub" id="s-f"></div></div>
        ${dotRow(24, "anim")}
      </div>
      <div id="t-wk"></div>
      <div id="t-trw"></div>
      <div id="t-smart"></div>
      <div id="t-ins"></div>
      <div class="section-h meals-h"><h2 id="m-title">Приёмы пищи</h2><span class="muted" id="m-sum"></span>${bulkBarHTML()}</div>
      <div id="meals"></div>`;
    $("#diary-pick-exit").onclick = bulkClear;
    $("#diary-pick-del").onclick = bulkDeleteSheet;
    $("#diary-pick-move").onclick = bulkMoveSheet;
    $("#t-ava").onclick = () => (nmOn() ? nomiSheet() : show("profile"));
    $("#t-streak").onclick = streakSheet;
    $("#wk-month").onclick = () => { haptic("light"); const d = weekAnchor || fromKey(selDay); calMonth = new Date(d.getFullYear(), d.getMonth(), 1); calSel = selDay; show("calendar"); };
    $("#wk-today").onclick = () => { haptic("light"); const tk = todayKey(); if (selDay === tk) { weekAnchor = fromKey(tk); renderWeek(); updateToday(); } else selectDay(tk); };
    $("#c-cal").onclick = () => openCalDetail();
    $$("#c-cal .qm").forEach((q) => (q.onclick = (e) => { e.stopPropagation(); haptic("light"); qmSheet(q.dataset.q, q.dataset.st || (q.dataset.q === "left" ? "left" : "none")); }));
    $("#c-p").onclick = () => openMacroDetail("p");
    $("#c-c").onclick = () => openMacroDetail("c");
    $("#c-f").onclick = () => openMacroDetail("f");
    renderWeek();
    updateToday(true);
  }
  function macroCard(kind, label, ic, key) {
    return `<div class="grad g-${kind} tap" id="c-${key}" role="button">
      <div class="c-head"><span class="c-title"><span class="ic">${icon(ic)}</span>${label}</span></div>
      <div class="mid"><span class="num" id="v-${key}">0</span><span class="u">г</span></div>
      <div class="sub" id="s-${key}"></div>
      ${dotRow(12, "anim sm")}
    </div>`;
  }
  function updateToday(first) {
    if (cur !== "today" || !$("#v-k")) return;
    if (rememberTodayNorm()) save();
    const nm = normFor(selDay), t = totals(selDay), kN = dayNorm(selDay), left = kN - t.k, pct = percentOf(t.k, kN);
    const isToday = selDay === todayKey();
    setMonthLabel(weekAnchor || fromKey(selDay));
    const st = streakInfo(), sp = $("#t-streak");
    sp.className = "streak" + (st.today ? " on" : st.risk ? " risk" : "") + (sp.classList.contains("bump") ? " bump" : "");
    sp.innerHTML = `${icon("bolt")}<span class="num">${st.n}</span>`; updBadge();
    $("#wk-today").classList.toggle("show", !isToday);
    $("#cal-chip").textContent = t.k ? pct + "% нормы" : "Норма " + fmt(kN);
    $("#v-kn").textContent = "из " + fmt(kN) + " ккал";
    countUp($("#v-k"), r0(t.k), { key: "k" });
    const lb = $("#v-left"); countUp(lb, left >= 0 ? r0(left) : r0(-left), { key: "left" }); lb.previousElementSibling.querySelector(".lbl").textContent = left > -0.5 ? "Осталось" : "Сверх нормы";
    lb.previousElementSibling.querySelector(".qm").dataset.st = left > -0.5 ? "left" : "over";
    const wb = weekBalance(selDay);
    const wl = $("#v-week").previousElementSibling.querySelector(".lbl");
    wl.nextElementSibling.dataset.st = carryOn(selDay) && wb.days ? "carry" : wb.days ? (wb.bal >= 0 ? "res" : "wover") : "none";
    if (carryOn(selDay) && wb.days) { wl.textContent = "Перенос недели"; countUp($("#v-week"), kN - nm.k, { key: "wk", sign: true }); }
    else if (wb.days) { wl.textContent = wb.bal >= 0 ? "Запас недели" : "Перебор недели"; countUp($("#v-week"), r0(Math.abs(wb.bal)), { key: "wk" }); }
    else { wl.textContent = "Запас недели"; $("#v-week").textContent = "—"; lastVals.delete("wk"); }
    ["p", "c", "f"].forEach((k) => {
      countUp($("#v-" + k), r0(t[k]), { key: k });
      const rest = r0(nm[k] - t[k]), over = r0(t[k] - nm[k]); // 2.1.460: перебор округляем как в окне подробностей (Math.round(-2.5) = -2, а 2.5 → 3)
      $("#s-" + k).textContent = rest > 0 ? `из ${nm[k]} г` : over > 0 ? `+${over} г сверх нормы` : "норма закрыта";
    });
    setDots($("#c-cal .drow"), t.k, kN, { over: true });
    renderSteps(); renderWrapBanner(); renderTodayGoal(); renderTrainWeek(); try { renderWeekTask(); } catch (e) { reportErr(e, "week task"); } renderSmart();
    const av = $("#t-ava"), ai = avatarInner(); if (nmOn()) nmHeader(); else if (av && av._ai !== ai) { av.innerHTML = ai; av._ai = ai; }
    setDots($("#c-p .drow"), t.p, nm.p, { over: true }); setDots($("#c-c .drow"), t.c, nm.c, { over: true }); setDots($("#c-f .drow"), t.f, nm.f, { over: true });
    if (first) raf2(() => $$("#s-today .drow").forEach((r) => r.classList.add("go")));
    $("#t-ins").innerHTML = insightHTML(t, Object.assign({}, nm, { k: kN }), isToday);
    $("#m-title").textContent = isToday ? "Приёмы пищи" : "Приёмы пищи · " + dayLabel(selDay).toLowerCase();
    $("#m-sum").textContent = dayEntries(selDay).length ? fmt(t.k) + " ккал" : "";
    renderMeals();
  }
  // тренировки недели: дни из профиля стоят по умолчанию, любой день можно отметить или снять разово
  function setTrainOv(key, v) { S.trainOv = S.trainOv || {}; if (v === planTrain(key)) delete S.trainOv[key]; else S.trainOv[key] = v; }
  // плато в подсказке: с целью по весу и полными записями бот сам меняет калории (autoAdjust), подсказка с советом добавить/убрать калории была бы вторым голосом
  const platCard = () => { const pl = plateauInfo(); return pl && !(S.plan && !manualOn() && pl.logged >= 17) ? pl : null; };
  // ---------- умные подсказки: уточнение нормы и плато ----------
  function renderSmart() {
    const box = $("#t-smart"); if (!box) return;
    let html = "";
    const st = S.settings, tk = todayKey(), isToday = selDay === tk;
    const P = manualOn() ? null : S.plan, brk = isToday && P && brkOn(P), bwin = P ? breakWindows(P) : [], curBrk = bwin.find((b) => tk >= b.from && tk < b.to), lastBrkTo = bwin.length ? bwin[bwin.length - 1].to : null, afterBrk = !!(lastBrkTo && tk < dkey(addDays(fromKey(lastBrkTo), 14))); // после паузы вес ещё колеблется (паузы бывают и в pl.brks)
    const ad = isToday && !afterBrk && !(st.adaptSkip && st.adaptSkip > tk) ? adaptInfo() : null;
    const pl = isToday && !afterBrk && !ad && !(st.platSkip && st.platSkip > tk) ? platCard() : null;
    const db = isToday && !ad && !pl ? breakInfo() : null;
    if (brk) {
      const left = dayIndex((curBrk || P.brk).to) - dayIndex(tk);
      html = `<div class="gap"></div><div class="card tip c-carb smart"><div class="tip-h"><span class="tip-ic">${icon("sofa")}</span><b>Неделя на поддержании</b></div>
        <p>Норма ${fmt(dayNorm(tk))} ккал, без дефицита. ${left > 1 ? `Осталось ${left} ${plural(left, "день", "дня", "дней")}.` : "Сегодня последний день."} Вес может немного подрасти за счёт воды и гликогена, это нормально и уйдёт в первую неделю после паузы. План сдвинут на эти дни.</p>
        <div class="tip-acts"><button class="btn sm ghost" id="sm-brk-end">Закончить раньше</button></div></div>`;
    } else if (db) {
      html = `<div class="gap"></div><div class="card tip c-carb smart"><div class="tip-h"><span class="tip-ic">${icon("sofa")}</span><b>${db.w} ${plural(db.w, "неделя", "недели", "недель")} на дефиците</b></div>
        <p>${db.kg ? `Ушло ${dec(db.kg)} кг, и о` : "О"}рганизм постепенно привыкает к дефициту: расход снижается, голод растёт. Неделя на поддержании помогает восстановиться, после неё вес обычно снова идёт легче. План сдвинется на неделю.</p>
        <div class="tip-acts"><button class="btn sm" id="sm-brk">Неделя на поддержании</button><button class="btn sm ghost" id="sm-brk-no">Не сейчас</button></div></div>`;
    } else if (ad) {
      const down = ad.real < ad.cur, goal = S.plan ? S.plan.type : S.profile.goal;
      const flat = Math.abs(ad.dW) < 0.3, kgs = `${dec(Math.abs(r1(ad.dW)))} кг`, fast = goal === "lose" ? !down : goal === "gain" ? down : false;
      const moved = flat ? "а вес не меняется" : `а вес ${ad.dW < 0 ? "снизился" : "вырос"} ${fast || goal === "keep" ? "на" : "всего на"} ${kgs}${goal === "keep" ? "" : fast ? ", быстрее плана" : ", медленнее плана"}`;
      const aim = goal === "lose" ? (down ? (flat ? "Чтобы вес пошёл вниз" : "Чтобы идти по плану") : "Темп сохранится, если") : goal === "gain" ? (down ? "При таком темпе растёт в основном жир. Чтобы набирать по плану" : flat ? "Чтобы вес пошёл вверх" : "Чтобы идти по плану") : "Чтобы вес держался";
      const nk = ad.nk, rpi = S.plan && !manualOn() ? planInfo() : null, rb = !!(rpi && !rpi.reached && rpi.diff < -1); // 2.1.421: при отставании от плана больше 1 кг вместе с нормой пересчитываем и план
      html = `<div class="gap"></div><div class="card tip c-cal smart"><div class="tip-h"><span class="tip-ic">${icon("target")}</span><b>Норму можно уточнить</b></div>
        <p>Последние 4 недели ты ешь в среднем ${fmt(ad.avg)} ккал в день, ${moved}. ${aim === "Темп сохранится, если" ? `Норму можно поднять до ${fmt(nk)} ккал без потери темпа.` : `${aim}, ${down ? "снизим" : "поднимем"} норму до ${fmt(nk)} ккал.`}${rb ? " Срок цели сдвинем, прогресс сохранится." : ""}</p>
        <div class="tip-acts"><button class="btn sm" id="sm-ok">Уточнить норму</button><button class="btn sm ghost" id="sm-no">Не сейчас</button></div></div>`;
    } else if (pl) {
      const lose = pl.goal === "lose", few = pl.logged < 17;
      html = `<div class="gap"></div><div class="card tip c-${lose ? "carb" : "pro"} smart"><div class="tip-h"><span class="tip-ic">${icon("mountain")}</span><b>Вес стоит 3 недели</b></div>
        <p>${few ? `Записано ${pl.logged} ${plural(pl.logged, "день", "дня", "дней")} из 21. Без полной картины не понять причину: записывай всё, включая напитки и перекусы, и через пару недель норма уточнится сама.`
          : lose ? "Калории записаны почти каждый день, а вес не снижается. Так бывает: организм привыкает к дефициту. Помогает неделя на поддержании, затем возвращение к норме, или пересчёт плана."
          : "Калории записаны почти каждый день, а вес не растёт. Добавь 150–200 ккал в день, лучше углеводами вокруг тренировок, и проверь, что силовые нагрузки растут."}</p>
        <div class="tip-acts">${S.plan && !few ? `<button class="btn sm" id="sm-re">Пересчитать план</button>` : ""}<button class="btn sm ghost" id="sm-hide">Понятно</button></div></div>`;
    }
    if (box._h === html) return; box._h = html; box.innerHTML = html;
    const later = (key, days) => { S.settings[key] = dkey(addDays(new Date(), days)); save(); renderSmart(); };
    if ($("#sm-ok")) $("#sm-ok").onclick = () => { haptic("ok");
      const wasA = S.profile.adapt, rpi = S.plan && !manualOn() ? planInfo() : null, wasP = rpi && !rpi.reached && rpi.diff < -1 ? { start: S.plan.start, startDate: S.plan.startDate } : null;
      const wasK = S.plan ? { kadj: S.plan.kadj, auto: S.plan.auto } : null;
      S.profile.adapt = { r: ad.r, date: tk }; if (S.plan) { S.plan.kadj = 0; S.plan.auto = tk; } if (wasP) planSlip(); // расход уточнён по данным: поправка бота больше не нужна
      S.settings.adaptSkip = dkey(addDays(new Date(), 14)); S.settings.platSkip = dkey(addDays(new Date(), 21)); save(); lastVals.clear(); refreshAll();
      toast(wasP ? "Норма и план уточнены" : `Норма уточнена: ${fmt(norm().k)} ккал`, () => { S.profile.adapt = wasA; if (wasP && S.plan) Object.assign(S.plan, wasP); if (wasK && S.plan) Object.assign(S.plan, wasK); save(); lastVals.clear(); refreshAll(); }); };
    if ($("#sm-no")) $("#sm-no").onclick = () => { haptic("light"); later("adaptSkip", 21); };
    if ($("#sm-brk")) $("#sm-brk").onclick = () => { haptic("ok");
      if (S.plan.brk && S.plan.brk.from < S.plan.brk.to) S.plan.brks = breakWindows(S.plan);
      S.plan.brk = { from: tk, to: dkey(addDays(fromKey(tk), 7)) }; save(); lastVals.clear(); refreshAll(); toast(`Неделя на поддержании: ${fmt(dayNorm(tk))} ккал`); };
    if ($("#sm-brk-no")) $("#sm-brk-no").onclick = () => { haptic("light"); later("brkSkip", 60); };
    if ($("#sm-brk-end")) $("#sm-brk-end").onclick = () => { haptic("light"); if (S.plan.brk && tk >= S.plan.brk.from && tk < S.plan.brk.to) S.plan.brk.to = tk; (S.plan.brks || []).forEach((b) => { if (tk >= b.from && tk < b.to) b.to = tk; }); save(); lastVals.clear(); refreshAll(); toast(`Дефицит возвращён: ${fmt(dayNorm(tk))} ккал`); };
    if ($("#sm-hide")) $("#sm-hide").onclick = () => { haptic("light"); later("platSkip", 60); };
    if ($("#sm-re")) $("#sm-re").onclick = () => { haptic("ok"); S.plan.auto = todayKey(); planSlip(); save(); later("platSkip", 21); toast("План пересчитан, прогресс сохранён"); refreshAll(); };
  }
  // ---------- тренер: совет дня по данным человека ----------
  // правила по порядку важности; не больше одного совета в день, каждый показывается один раз
  // как человек держится нормы последние 14 дней (без сегодня). Выше нормы: больше 110%; ниже: на похудении меньше 80%, на наборе 90%, иначе 85%
  // (только дни, где записано 2+ приёма пищи, иначе это скорее недозапись). О перекосе говорим, только если он повторяется: 5+ таких дней за 2 недели,
  // хотя бы 2 из них на последней неделе и в среднем за 2 недели заметно выше (больше 105%) или ниже нормы. Одна неудачная неделя или колебания вокруг нормы не в счёт.
  function normPat() {
    const g = manualOn() ? "man" : S.plan ? S.plan.type : S.profile.goal, lowT = g === "lose" ? 0.8 : g === "gain" ? 0.9 : 0.85;
    let n = 0, o = 0, u = 0, o7 = 0, u7 = 0, inN = 0, od = 0, ud = 0, st = 0, sn = 0, hi = 0, lo = 0;
    for (let i = 1; i <= 14; i++) {
      const k = dkey(addDays(new Date(), -i)); if (!isLogged(k)) continue;
      const t = totals(k).k, nk = dayNorm(k); if (!(nk > 0)) continue; n++; st += t; sn += nk;
      if (t > nk * 1.1) { o++; od += t - nk; if (i <= 7) o7++; } else if (t < nk * lowT && new Set(dayEntries(k).map((e) => e.meal)).size >= 2) { u++; ud += nk - t; if (i <= 7) u7++; }
      if (i <= 7 && Math.abs(t - nk) <= nk * 0.1) inN++;
      if (t > nk * 1.3) hi++; else if (t < nk * 0.6 && new Set(dayEntries(k).map((e) => e.meal)).size >= 2) lo++; // сильные скачки: то почти не ел, то сильно больше нормы
    }
    const r = sn ? st / sn : 1;
    const overDays = o; // Счётчик до отсечения тренда: нужен боту, чтобы не называть повторный перебор разовым.
    if (!(n >= 6 && o >= 5 && o7 >= 2 && r > 1.05)) o = 0;
    if (!(n >= 6 && u >= 5 && u7 >= 2 && r < (g === "lose" ? 0.87 : 0.93))) u = 0;
    const sw = n >= 8 && hi >= 3 && lo >= 3 ? { hi, lo } : null; if (sw) { o = 0; u = 0; } // при сильных скачках «часто выше/ниже» вводит в заблуждение: говорим про скачки
    return { g, n, o, u, overDays, sw, in: inN, od: o ? od / o : 0, ud: u ? ud / u : 0 };
  }
  // 2.1.291/2.1.292: сколько калорий и белка (в долях нормы дня) человек обычно успевает записать к 17:00: медиана за 14 дней,
  // только дни с 2+ приёмами пищи (иначе это недозапись). Бот по этому решает, слать ли днём «Половина дня позади» и «Белка пока»:
  // у того, кто ест 2 раза в день или всегда ест немного, к 17:00 мало — это его обычный день, а не забытый обед.
  // Для белка берём только дни, где белок к вечеру дошёл до 80% нормы: кому белка не хватает всегда, тому напоминание нужно.
  function h17() {
    const K = [], P = [];
    for (let i = 1; i <= 14; i++) {
      const k = dkey(addDays(new Date(), -i)), L = dayEntries(k); if (!L.length || new Set(L.map((e) => e.meal)).size < 2) continue;
      const nk = dayNorm(k), np = normFor(k).p, t = totals(k); if (!(nk > 0)) continue;
      let ek = 0, ep = 0; L.forEach((e) => { if (e.t && new Date(e.t).getHours() < 17) { ek += +e.k || 0; ep += +e.p || 0; } });
      K.push(ek / nk); if (np > 0 && t.p >= np * 0.8 && !unknownMacroKcal(L)) P.push(ep / np);
    }
    if (K.length < 3) return null;
    const med = (a) => { a = a.slice().sort((x, y) => x - y); const m = a.length >> 1; return a.length % 2 ? a[m] : (a[m - 1] + a[m]) / 2; }, r2 = (x) => Math.round(Math.min(1, Math.max(0, x)) * 100) / 100;
    return { k: r2(med(K)), p: P.length >= 3 ? r2(med(P)) : null, n: K.length };
  }
  function recentDays(n) {
    const out = []; for (let i = 1; i <= n; i++) { const k = dkey(addDays(new Date(), -i)); if (isLogged(k)) out.push({ k, t: totals(k), nm: normFor(k) }); }
    return out;
  }
  // 2.1.283: темп изменения веса за последние 4 недели (кг в неделю, по наклону прямой), только если взвешиваний 3+ на отрезке 14+ дней
  // и с первого взвешивания прошло 3 недели (в начале похудения уходит вода, это не опасно)
  // наклон веса за 28 дней, заканчивая днём tk (2.1.554: нужен и для решений бота, на дату две недели назад)
  // наклон веса за W дней (по умолчанию 28), кг в неделю, и его ошибка se (по разбросу взвешиваний вокруг прямой)
  function wRateAt(tk, W = 28) {
    const all = weightDates().filter((k) => k <= tk); if (all.length < 3) return null;
    if (tk < dkey(addDays(fromKey(all[0]), 21))) return null;
    const since = dkey(addDays(fromKey(tk), -W)), pts = all.filter((k) => k >= since).map((k) => [dayIndex(k) - dayIndex(since), +S.weights[k]]).filter((x) => x[1] > 0);
    if (pts.length < 3 || pts[pts.length - 1][0] - pts[0][0] < 14) return null;
    const n = pts.length, mx = pts.reduce((a, x) => a + x[0], 0) / n, my = pts.reduce((a, x) => a + x[1], 0) / n;
    const sxx = pts.reduce((a, x) => a + (x[0] - mx) ** 2, 0); if (!sxx) return null;
    const b = pts.reduce((a, x) => a + (x[0] - mx) * (x[1] - my), 0) / sxx, kgw = b * 7;
    const ssr = pts.reduce((a, x) => a + (x[1] - my - b * (x[0] - mx)) ** 2, 0), se = n > 2 ? Math.sqrt(ssr / (n - 2) / sxx) * 7 : 9;
    return isFinite(kgw) ? { kgw, pct: (kgw / my) * 100, se, w: my } : null;
  }
  function wRate() { return wRateAt(todayKey()); }
  function coachList() {
    const tk = todayKey(), now = new Date(), h = now.getHours(), L = [];
    const goal = S.plan ? S.plan.type : S.profile.goal, nm = normFor(tk), pi = S.plan && !manualOn() ? planInfo() : null, brk = brkOn();
    const r7 = recentDays(7), r14 = recentDays(14), avg = (a, f) => a.reduce((x, d) => x + f(d), 0) / Math.max(1, a.length);
    const add = (m) => L.push(m), pid = S.plan ? `${S.plan.startDate}${S.plan.target}` : ""; // каждый совет показываем один раз
    // возвращение после перерыва
    const lastK = Object.keys(S.days).filter((k) => k < tk && isLogged(k)).sort().pop();
    const gap = lastK ? Math.round((fromKey(tk) - fromKey(lastK)) / 864e5) - 1 : 0;
    if (gap >= 3 && !isLogged(tk)) add({ key: "back", cd: 30, ic: "refresh", col: "cal", t: "С возвращением в дневник",
      x: "Начни с одного приёма пищи сегодня. Прошлые дни заполнять не нужно.", act: "Добавить еду",
      fn: () => { const day = todayKey(); if (cur === "today" && selDay === day && !sheetOpen && !isLogged(day)) openAdd(); } });
    // у самой цели
    if (pi && !pi.reached && Math.abs(S.plan.target - pi.tw) <= 1) add({ key: "near" + pid, cd: 36500, ic: "flag", col: "carb", t: "Цель по весу близко", x: `До целевого веса осталось ${dec(r1(Math.abs(S.plan.target - pi.tw)))} кг. Когда достигнешь цели, Nomi предложит перейти на поддержание веса.` });
    // как человек держится нормы последние 2 недели (normPat): разовые отклонения нормальны, о повторяющихся говорим прямо и коротко
    const np_ = normPat();
    if (!brk && np_.n >= 6) {
      const D = (n) => `${n} ${plural(n, "день", "дня", "дней")}`, X = (v) => fmt(Math.round(v / 10) * 10), gg = np_.g;
      const cdm = S.settings.coach || {}, act = (k) => typeof cdm[k] === "string" && cdm[k] > tk; // недавно показанный совет про норму не сменяется другим тут же
      if (act("patsw") || ((act("pato") || act("patu")) && np_.sw)) {}
      else if (np_.o >= 5 && np_.o >= np_.u) add({ key: "pato", cd: 7, ic: "flame", col: "pro", t: "Калории часто выше нормы", x: `${D(np_.o)} из последних 14 калории были выше нормы, в среднем на ${X(np_.od)} ккал. ` + (gg === "gain" ? "Твоя норма уже учитывает цель набора веса." : "Старайся держаться своей нормы.") });
      else if (np_.u >= 5) add({ key: "patu", cd: 7, ic: "cal", col: "cal", t: "Калории часто ниже нормы", x: `Калории были ниже нормы ${D(np_.u)} из последних 14, в среднем на ${X(np_.ud)} ккал. ` + (gg === "gain" ? "Твоя норма уже учитывает цель набора веса." : "Если что-то не записано, добавь.") });
      else if (np_.sw) add({ key: "patsw", cd: 14, ic: "cal", col: "cal", t: "Калории сильно колеблются", x: `За последние 14 дней калории были заметно ниже нормы ${D(np_.sw.lo)} и заметно выше нормы ${D(np_.sw.hi)}.` });
    }
    // слишком быстрое изменение веса (физиологический предел, с целью и без): похудение больше 1% веса в неделю, набор больше 0,5%
    { const wr = brk ? null : wRate(), kg = wr ? dec(r1(Math.abs(wr.kgw))) : "";
      if (wr && wr.pct <= -1 && goal !== "gain") add({ key: "fastw", cd: 14, ic: "down-trend", col: "carb", t: "Вес уходит очень быстро", x: `Последние недели вес снижается примерно на ${kg} кг в неделю. ${manualOn() ? "Проверь свою ручную норму калорий." : "Следи за самочувствием и обсуди резкие изменения веса со специалистом."}` });
      else if (wr && wr.pct >= 0.5 && goal !== "lose") add({ key: "fastw", cd: 14, ic: "up-trend", col: "carb", t: "Вес растёт очень быстро", x: `Последние недели вес растёт примерно на ${kg} кг в неделю. ${manualOn() ? "Проверь свою ручную норму калорий." : "Следи за самочувствием и обсуди резкие изменения веса со специалистом."}` });
    }
    // день тренировки: объясняем один раз для выбранных дней, дальше норма видна в карточке калорий
    const trainPlus = trainSet() && isTrainDay(tk) ? trainRest().plus : 0;
    if (trainPlus > 0 && h < 18) {
      const d = trainPlus;
      add({ key: "train" + (S.profile.train.days || []).join(""), cd: 36500, ic: "dumbbell", col: "carb", t: "Сегодня тренировка", x: `Сегодня норма калорий составляет ${fmt(nm.k)} ккал, на ${fmt(d)} ккал больше обычной. Она учитывает тренировку.` });
    }
    // давно не взвешивался
    if (S.plan && !manualOn()) {
      const lw = weightDates().pop(), dd = lw ? dayIndex(tk) - dayIndex(lw) : 99;
      if (dd >= 7) add({ key: "weigh", cd: 7, ic: "scale", col: "fat", t: "Пора взвеситься", x: `${lw ? `Последний вес записан ${dd} ${plural(dd, "день", "дня", "дней")} назад. ` : ""}Записи веса помогают Nomi уточнять норму калорий.`, act: "Записать вес", fn: () => weightSheet() }); // каждые 7 дней без веса (решение владельца 26.11)
    }
    // темп относительно плана
    const card = !!($("#t-smart") && $("#t-smart").textContent.trim()); // карточка на главной уже объясняет темп
    if (pi && !pi.reached && !brk && !card && pi.wk >= 2 && pi.trend && !pi.wrong) {
      const lose = S.plan.type === "lose", wk = Math.floor(pi.wk), kg = dec(r1(Math.abs(pi.tw - S.plan.start)));
      if (Math.abs(pi.diff) <= 0.5) add({ key: "pace-ok" + pid, cd: 36500, ic: "check", col: "carb", t: "Вес меняется по плану", x: `Изменение веса за ${wk} ${plural(wk, "неделю", "недели", "недель")}: ${lose ? "−" : "+"}${kg} кг. Это соответствует твоему плану.` });
      else if (pi.diff > 0.5) add({ key: "pace-up" + pid, cd: 36500, ic: lose ? "down-trend" : "up-trend", col: "carb", t: "Вес меняется быстрее плана", x: lose ? `Вес на ${dec(r1(pi.diff))} кг ниже запланированного на сегодня. Следи за самочувствием.` : `Вес на ${dec(r1(pi.diff))} кг выше запланированного на сегодня. Следи за самочувствием.` });
      else {
        const lg = r14.length, over = avg(r14, (d) => d.t.k - d.nm.k), eat = lose ? over > 100 : over < -100;
        const why = lg < 10 ? `В дневнике есть записи за ${lg} ${plural(lg, "день", "дня", "дней")} из последних 14.` : eat ? `За последние 2 недели калории в среднем на ${fmt(Math.round(Math.abs(over) / 10) * 10)} ккал ${lose ? "выше" : "ниже"} нормы.` : "Калории при этом в пределах нормы.";
        const fix = lg < 10 ? "Записывай также напитки и перекусы." : eat ? "Старайся держаться своей нормы." : "Если отставание сохранится, Nomi сам подстроит норму.";
        add({ key: "pace-down" + pid, cd: 36500, ic: "clock", col: "pro", t: "Вес меняется медленнее плана", x: `Разница с планом ${dec(r1(-pi.diff))} кг. ${why} ${fix}` });
      }
    }
    // половина этапа
    if (pi && pi.stage && !brk && pi.stage.frac >= 0.5 && pi.stage.frac < 1 && pi.diff > -0.5)
      add({ key: "half" + pid, cd: 36500, ic: "flag", col: "carb", t: "Половина этапа плана позади", x: `До следующей отметки веса (${dec(pi.stage.to)} кг) осталось ${dec(r1(Math.abs(pi.stage.to - pi.cur)))} кг. Срок по плану: ${fmtDY(pi.stage.d)}.` });
    // белок за неделю
    const proteinDays = r7.filter((d) => { const L = dayEntries(d.k); return reviewDay(L, d.t.k, dayNorm(d.k)) && !unknownMacroKcal(L); });
    if (!brk && !manualOn() && (goal === "lose" || goal === "gain") && proteinDays.length >= 5) {
      const p = avg(proteinDays, (d) => d.t.p), np = avg(proteinDays, (d) => d.nm.p);
      const isOver = avg(proteinDays, (d) => d.t.k / dayNorm(d.k)) > 1.1;
      if (p < np * 0.8) {
        const f = myProteinFoods()[0];
        add({ key: "prot", cd: 14, ic: "protein", col: "pro", t: "Белок ниже нормы за неделю", x: `В среднем за неделю ${r0(p)} г белка в день при норме ${r0(np)} г. ${isOver ? "Замени часть гарнира белковым." : f && (I18N.LANG === "ru" || (window.FOODS || []).some((x) => x.n.toLowerCase() === f.n.toLowerCase())) ? `Из того, что ты ешь, больше всего белка даёт ${f.n.toLowerCase()}: добавь его ещё раз в течение дня.` : "Проще всего добавить его в завтрак: творог, яйца или йогурт."}` });
      }
    }
    // хорошая неделя
    if (r7.length >= 6 && !card) { const inN = r7.filter((d) => Math.abs(d.t.k - d.nm.k) <= d.nm.k * 0.1).length; if (inN >= 5) add({ key: "week", cd: 14, ic: "check", col: "carb", t: "Калории чаще всего в норме", x: `В ${inN} из последних 7 дней калории были в пределах нормы. Так держать!` }); }
    // цели нет
    if (!S.plan && !manualOn() && (goal === "lose" || goal === "gain")) add({ key: "noplan", cd: 36500, ic: "target", col: "cal", t: "Поставь цель по весу", x: "Укажи целевой вес. Nomi рассчитает норму калорий и будет отслеживать твой прогресс.", act: "Поставить цель", fn: () => openGoal() });
    return L;
  }
  function coachPick() { const tk = todayKey(), cd = S.settings.coach || {}; { const lim = { weigh: 8, over: 15, low: 15, lowg: 15, prot: 15, back: 31, pato: 8, patu: 8, patsw: 15, fastw: 15, week: 15 }; Object.keys(lim).forEach((k) => { if (cd[k] && cd[k] > dkey(addDays(new Date(), lim[k]))) delete cd[k]; }); } /* повторяющиеся советы раньше показывались один раз навсегда (26.11): теперь снова через 7, 14 или 30 дней, старые отметки «навсегда» снимаются */ return coachList().find((m) => !(cd[m.key] && cd[m.key] > tk)) || null; }
  let coachClose = null;
  function coachPop(force) {
    if (!S.onboarded || cur !== "today" || sheetOpen || stageBusy || coachClose || selDay !== todayKey()) return;
    const tk = todayKey(); if (!force && S.settings.coachDay === tk) return;
    const first = Object.keys(S.days).filter(isLogged).sort()[0];
    if (!force && (!first || (fromKey(tk) - fromKey(first)) / 864e5 < 3)) return; // первые дни без советов
    const m = coachPick(); if (!m) return;
    const cdm = (S.settings.coach = S.settings.coach || {});
    Object.keys(cdm).forEach((k) => { if (cdm[k] <= tk) delete cdm[k]; });
    cdm[m.key] = dkey(addDays(new Date(), m.cd)); S.settings.coachDay = tk; save();
    const el = document.createElement("div"); el.className = `coach tip c-${m.col}`; el.setAttribute("role", "status");
    el.innerHTML = `<div class="tip-h"><span class="tip-ic">${icon(m.ic, m.ic === "protein" ? "nudge" : "")}</span><b>${esc(m.t)}</b><button class="coach-x" aria-label="Закрыть">${icon("x")}</button></div><p>${esc(m.x)}</p>${m.act ? `<div class="tip-acts"><button class="btn sm" id="co-act">${esc(m.act)}</button></div>` : ""}`;
    document.body.appendChild(el); raf2(() => el.classList.add("on")); haptic("light");
    const close = () => { if (coachClose !== closeF) return; coachClose = null; el.classList.remove("on"); el.classList.add("off"); setTimeout(() => el.remove(), 450); };
    const closeF = close; coachClose = close;
    $(".coach-x", el).onclick = () => { haptic("light"); close(); };
    if (m.fn) $("#co-act", el).onclick = () => { haptic("medium"); close(); setTimeout(m.fn, 200); };
    // смахнуть вниз
    let y0 = null, dy = 0;
    el.addEventListener("touchstart", (e) => { y0 = e.touches[0].clientY; dy = 0; el.style.transition = "none"; }, { passive: true });
    el.addEventListener("touchmove", (e) => { if (y0 == null) return; dy = Math.max(0, e.touches[0].clientY - y0); el.style.transform = `translate(-50%, ${dy}px)`; }, { passive: true }); // 2.1.433 (запись владельца): было translateY, карточка теряла центровку (translateX −50%) и прыгала вправо при касании
    el.addEventListener("touchend", () => { el.style.transition = ""; el.style.transform = ""; if (dy > 50) close(); y0 = null; });
  }
  const coachLater = (ms = 1800) => setTimeout(() => (stageBusy ? afterStage.push(() => setTimeout(coachPop, 600)) : coachPop()), ms);
  // ---------- Задание недели (2.1.240): одно небольшое задание по слабому месту, лесенка сложности, темы чередуются ----------
  // Пока только аккаунт владельца «А» (и демо с ?wk=1). Данные в S.wk: w — понедельник недели, from — день выдачи, it — пункты [{m, n}],
  // lv — лесенка каждой темы {n, w (удачных подряд), f (неудачных подряд), ms (освоена, понедельник)}, h — история, st — недель подряд, res — неделя, чьи итоги показать, rs — показанные итоги, sw — неделя, когда меняли задание
  // 2.1.269 (владелец): «хотя бы» только для 2–3 дней; 4–6 дней без «хотя бы» («Держи жиры в норме 5 дней»)
  const wkN = (n) => (n <= 3 ? `хотя\u00a0бы\u00a0` : "") + `${n}\u00a0${plural(n, "день", "дня", "дней")}`;
  const WK = {
    log: { ic: "dish", c: "carb", t: (n) => `Записывай еду ${wkN(n)}`, lbl: "Еда записана", po: "по записям", ph: "с записями", lim: 0 },
    kcal: { ic: "flame", c: "cal", t: (n) => `Укладывайся в норму калорий ${wkN(n)}`, lbl: "Калории в норме", po: "по калориям", ph: "с калориями в норме", lim: 1 },
    enough: { ic: "flame", c: "cal", t: (n) => `Добирай норму калорий ${wkN(n)}`, lbl: "Калорий хватило", po: "по калориям", ph: "с нормой калорий", lim: 0 },
    pro: { ic: "protein", c: "pro", t: (n) => `Добирай белок ${wkN(n)}`, lbl: "Белка хватило", po: "по белку", ph: "с нормой белка", lim: 0 },
    fat: { ic: "fat", c: "fat", t: (n) => `Держи жиры в норме ${wkN(n)}`, lbl: "Жиры в норме", po: "по жирам", ph: "с жирами в норме", lim: 1 },
    sweet: { ic: "sweet", c: "cal", t: (n) => `Держи сладкое в меру ${wkN(n)}`, lbl: "Сладкое в меру", po: "по сладкому", ph: "со сладким в меру", lim: 1 },
  };
  const WK_W = { lose: { kcal: 1, fat: 0.8, pro: 0.7, sweet: 0.6 }, gain: { enough: 1, pro: 0.9, fat: 0.4, sweet: 0.2 }, keep: { kcal: 1, pro: 0.7, fat: 0.6, sweet: 0.4 } };
  // демо-ссылки на каждую тему: ?demo=1&wk=fat или startapp=demo_wk_fat (fat, kcal, pro, sweet, log, enough, two = два задания)
  const WK_FORCE = (() => { try { const m = (START.match(/^demo_wk_([a-z]+)/) || location.search.match(/[?&]wk=([a-z]+)/) || [])[1]; if (DEMO && m) sessionStorage.setItem("nomi-wkf", m); return DEMO ? sessionStorage.getItem("nomi-wkf") || "" : ""; } catch (e) { return ""; } })();
  const wkOn = () => window.NOMI_WK !== false; // с 2.1.272 для всех (в тестах NOMI_WK = false выключает)
  const wkGoal = () => (manualOn() ? "keep" : WK_W[S.profile.goal] ? S.profile.goal : "keep");
  const sweetK = (L) => sugarK(L);
  // засчитан ли день по теме (для прошедшего дня окончательно; для сегодня «пока»)
  const WK_FAT_MIN = 0.65, WK_FAT_MAX = 1.1, WK_FAT_KCAL = 0.7;
  const wkFatRule = x => x?.m === "fat" && (x.fr === 2 || x.fr === 3) ? x.fr : false;
  const wkFatMin = rule => rule === 3 ? 0.60 : WK_FAT_MIN;
  const wkNewItem = x => x.m === "fat" ? { ...x, fr: 3 } : x;
  // 18.12: «жиров мало» в подсказке на главной с той же границы, что у текущего задания по жирам (новые 60%, выданные раньше 65%)
  const tipFatMin = () => { const w = S.wk || {}, x = (w.it || []).concat(w.bx ? [w.bx] : []).find((i) => i && i.m === "fat"); return x ? wkFatMin(wkFatRule(x)) : wkFatMin(3); };
  // Не пересчитываем уже выданные задания по новому правилу.
  const wkFatNum = (n, ratio) => Math.round(n * ratio * 1e8) / 1e8;
  const wkFatInRange = (f, target, rule) => target > 0 && f >= wkFatNum(target, wkFatMin(rule)) && f <= wkFatNum(target, WK_FAT_MAX);
  // У записи только с ккал нули БЖУ означают отсутствие данных, а не измеренные нули.
  // Используем крайний случай: до 1 г жира на каждые 9 ккал без БЖУ.
  function wkFatState(L, t, fatTarget, kcalTarget, rule) {
    if (!(fatTarget > 0)) return "unset";
    const lo = wkFatNum(fatTarget, wkFatMin(rule)), hi = wkFatNum(fatTarget, WK_FAT_MAX);
    if (t.f > hi) return "above";
    const missingKcal = unknownMacroKcal(L);
    const possible = Math.round((t.f + missingKcal / 9) * 1e8) / 1e8;
    if (possible < lo) return "below";
    if (missingKcal > 0 && (t.f < lo || possible > hi)) return "unknown";
    if (t.k < kcalTarget * WK_FAT_KCAL) return "pending";
    return wkFatInRange(t.f, fatTarget, rule) ? "ready" : "below";
  }
  function wkPass(m, k, fatRange = false) {
    const L = dayEntries(k); if (!L.length) return false;
    const t = totals(k), nk = dayNorm(k), nf = normFor(k);
    if (m === "log") return new Set(L.map((e) => e.meal || e.id)).size >= 2;
    if (m === "kcal") return Math.abs(t.k - nk) <= nk * 0.1;
    if (m === "enough") return t.k >= nk * 0.9; // 2.1.432: как зелёный день в календаре (status: от 90% нормы)
    if (m === "pro") return proteinStatus(L, t.p, nf.p * 0.9) === "ready";
    if (m === "fat") return fatRange ? wkFatState(L, t, nf.f, nk, fatRange) === "ready" : t.f <= nf.f * WK_FAT_MAX && t.k >= nk * WK_FAT_KCAL;
    if (m === "sweet") return sweetK(L) <= nk * 0.1 && t.k >= nk * 0.6; // как в «Цели на день»: сахара не больше 10% нормы
    return false;
  }
  function wkDayMark(x, k) {
    if (wkPass(x.m, k, wkFatRule(x))) return "ok";
    return x.m === "pro" && proteinStatus(dayEntries(k), totals(k).p, normFor(k).p * .9) === "unknown" ? "unsure" : "miss";
  }
  const wkUncertain = (x) => x.m === "pro" && Array.isArray(x.marks) && x.g < x.n
    && x.g + x.marks.filter((v) => v === "unsure").length >= x.n;
  const wkDays = (mon) => Array.from({ length: 7 }, (_, i) => dkey(addDays(fromKey(mon), i)));
  // сколько дней засчитано: прошедшие дни недели с дня выдачи; сегодня засчитывается сразу у тем «добрать», у тем «не больше» только когда день закончится
  function wkGot(mon, from, m, final, fatRange = false) {
    const tk = todayKey(); let g = 0;
    wkDays(mon).forEach((k) => { if (k < from || k > tk) return; if (k === tk && !final && WK[m].lim) return; if (wkPass(m, k, fatRange)) g++; });
    return g;
  }
  // статистика за последние полные недели до понедельника mon (не больше 3, только недели после первой записи)
  function wkStats(mon) {
    const first = Object.keys(S.days).filter(isLogged).sort()[0]; if (!first) return null;
    const weeks = [1, 2, 3].map((i) => dkey(addDays(fromKey(mon), -7 * i))).filter((w) => dkey(addDays(fromKey(w), 6)) >= first);
    if (!weeks.length) return null;
    // 2.1.431: темы, кроме «Записи», считаем только по полным дням (2+ приёма пищи) и пересчитываем на неделю.
    // Раньше пропущенный или недописанный день считался «не хватило калорий / белка», и человеку с перебором выдавалось «Добирай норму калорий».
    // 2.1.669: дни на паузе (болел, уехал) не считаются ни пропуском, ни слабым местом
    const pzOf = {}; (S.wk && Array.isArray(S.wk.h) ? S.wk.h : []).forEach((h) => { if (h && h.pz) pzOf[h.w] = h.pz; });
    const days = []; let pzN = 0; weeks.forEach((w) => wkDays(w).forEach((k) => { if (k < first) return; if (pzOf[w] && k >= pzOf[w]) { pzN++; return; } days.push(k); }));
    const wEff = weeks.length - pzN / 7; if (wEff < 3 / 7) return null;
    const full = days.filter((k) => wkPass("log", k)), avg = {};
    Object.keys(WK).forEach((m) => {
      if (m === "log") { avg[m] = full.length / wEff; return; }
      // Дни с недобором и без превышения не доказывают, что жиров или сладкого слишком много.
      // Тему по жирам по-прежнему выбираем по переборам, а не по недобору.
      // Поэтому для истории выбора используем верхний лимит, а не новый диапазон зачёта.
      if (m === "pro") {
        const statuses = full.map((k) => proteinStatus(dayEntries(k), totals(k).p, normFor(k).p * .9)).filter((v) => v === "ready" || v === "below");
        const short = statuses.filter((v) => v === "below").length;
        avg[m] = short >= 2 ? (statuses.length - short) / statuses.length * 7 : null;
        return;
      }
      const known = m === "fat" || m === "sweet" ? full.filter((k) => {
        const nk = dayNorm(k), t = totals(k);
        return m === "fat" ? t.k >= nk * 0.7 || t.f > normFor(k).f * 1.1
          : t.k >= nk * 0.6 || sweetK(dayEntries(k)) > nk * 0.1;
      }) : full;
      avg[m] = known.length ? (known.filter((k) => wkPass(m, k)).length / known.length) * 7
        : m === "fat" || m === "sweet" ? null : 0;
    });
    return { n: weeks.length, avg };
  }
  function wkPool(st, except) {
    const W = WK_W[wkGoal()], lv = S.wk.lv, mon = S.wk.w;
    return Object.keys(W).filter((m) => m !== except && (m !== "fat" || normFor(todayKey()).f > 0) && !(lv[m] && lv[m].ms && dkey(addDays(fromKey(lv[m].ms), 28)) > mon))
      .filter((m) => st.avg[m] != null && st.avg[m] <= 4.5) // 2.1.432: слабое место только заметное (за неделю получалось не больше 4–5 дней), не на самой границе
      .map((m) => ({ m, s: W[m] * Math.max(0, 5.5 - st.avg[m]) / 5.5 })).filter((x) => x.s > 0.08).sort((a, b) => b.s - a.s).slice(0, 3).map((x) => x.m);
  }
  function wkLevel(m, st, left) {
    const L = S.wk.lv[m], logd = st ? st.avg.log : 0;
    let n = L ? L.n : Math.max(2, Math.floor(st ? st.avg[m] : 2));
    const cap = m === "log" ? 6 : Math.max(2, Math.min(6, Math.round(logd)));
    n = Math.max(2, Math.min(cap, 6, n));
    return Math.max(1, Math.min(n, left));
  }
  function wkAssign(mon, from, except) {
    const hist = S.wk.h.filter((x) => !x.pz), st = wkStats(mon), left = wkDays(mon).filter((k) => k >= from).length, last = hist[hist.length - 1]; // 2.1.669: недели на паузе не в счёт
    let m, it;
    if (!st || st.avg.log < 4) { m = "log"; it = [{ m, n: st ? wkLevel("log", st, left) : Math.max(1, Math.min(3, left)) }]; }
    else {
      // «не вышло» считаем по тому заданию, которое не выполнено (при двух заданиях первое могло получиться)
      const failM = last && !last.ok && (last.it.find((x) => x.g < x.n && !wkUncertain(x)) || {}).m, lastMs = last ? last.it.map((x) => x.m) : [];
      const pool = wkPool(st, except), prevM = failM || (last && last.it[0] && last.it[0].m), L0 = prevM && S.wk.lv[prevM];
      // не получилось: остаёмся на слабом месте, но на день легче; два раза подряд не вышло даже на 2 днях — другая тема.
      // получилось: на этой неделе другая тема, чтобы не было однообразно
      const stay = !except && last && !last.ok && prevM && (failM || !last.it.some(wkUncertain)) && prevM !== "log" && WK_W[wkGoal()][prevM] && !(L0 && L0.f >= 2 && L0.n <= 2)
        && (prevM !== "fat" || normFor(todayKey()).f > 0) && st.avg[prevM] != null && st.avg[prevM] <= 4.5;
      m = stay ? prevM : pool.find((x) => !lastMs.includes(x)) || pool[0] || null;
      // 2.1.269 (владелец): слабых мест нет — неделя без задания, на карточке похвала (раньше выдавалось запасное задание на калории)
      if (!m) { S.wk.w = mon; S.wk.from = from; S.wk.it = []; S.wk.bx = null; S.wk.pz = null; return; }
      if (except && m === except) m = Object.keys(WK_W[wkGoal()]).find((x) => x !== except);
      it = [{ m, n: wkLevel(m, st, left) }];
      // второй пункт (редко, 2.1.254): записывает 5+ дней, две прошлые недели выполнены, прошлая была с одним заданием
      const m2 = pool.find((x) => x !== m), prev2 = hist[hist.length - 2];
      if (!except && st.avg.log >= 5 && last && last.ok && last.it.length === 1 && prev2 && prev2.ok && m2) it.push({ m: m2, n: Math.max(1, Math.min(4, left, Math.max(2, Math.floor(st.avg[m2])))) });
    }
    S.wk.w = mon; S.wk.from = from; S.wk.it = it.map(wkNewItem); S.wk.bx = null; S.wk.pz = null;
  }
  // Итоги фиксируются при закрытии недели: поздние правки дневника не меняют уже выданный итог.
  function wkSavedItem(w, x) {
    const from = x.from || w.from || w.w, tk = todayKey();
    const marks = wkDays(w.w).map((k) => k < from ? "pre" : k > tk ? "fut" : wkDayMark(x, k));
    return { m: x.m, n: x.n, g: marks.filter((v) => v === "ok").length, from, marks, ...(wkFatRule(x) ? { fr: wkFatRule(x) } : {}) };
  }
  function wkFinish() {
    const w = S.wk; if (!w.w || !w.it || !w.it.length) return;
    if (wkPz()) { // 2.1.669: неделя на паузе — без итогов, лесенка и серия не меняются
      const it = w.it.map((x) => { const r = wkSavedItem(w, x); r.marks = r.marks.map((v, i) => (wkDays(w.w)[i] >= w.pz ? "pz" : v)); r.g = r.marks.filter((v) => v === "ok").length; return r; });
      // 2.1.674: из двух заданий одно выполнено до паузы: оно засчитывается в лесенку своей темы, невыполненное ничего не меняет
      w.it.forEach((x) => { const r = wkSavedItem(w, x); if (r.g < r.n) return; const L = w.lv[x.m] || (w.lv[x.m] = { n: Math.max(2, x.n), w: 0, f: 0 }); L.n = Math.max(2, L.n, x.n); L.w++; L.f = 0; if (L.w >= 2) { if (L.n >= 5) L.ms = w.w; L.n = Math.min(6, L.n + 1); L.w = 0; } });
      w.h.push({ w: w.w, from: w.from || w.w, it, ok: false, bx: null, pz: w.pz }); if (w.h.length > 26) w.h.splice(0, w.h.length - 26);
      w.res = null; w.pz = null; return;
    }
    const it = w.it.map((x) => wkSavedItem(w, x)), ok = it.every((x) => x.g >= x.n);
    it.forEach((x) => {
      // короткая неделя (задание урезано оставшимися днями) лесенку не опускает: при удаче уровень не ниже прежнего, при неудаче −1 от выданного
      const L = w.lv[x.m] || (w.lv[x.m] = { n: Math.max(2, x.n), w: 0, f: 0 });
      if (x.g >= x.n) { L.n = Math.max(2, L.n, x.n); L.w++; L.f = 0; if (L.w >= 2) { if (L.n >= 5) L.ms = w.w; L.n = Math.min(6, L.n + 1); L.w = 0; } }
      else if (!wkUncertain(x)) {
        L.f++; L.w = 0;
        const span = x.marks.filter((v) => v !== "pre").length;
        if (!(x.n === span && x.n < L.n)) L.n = Math.max(2, Math.min(L.n, x.n) - 1);
      }
    });
    // дополнительное задание: удача засчитывается в лесенку темы, неудача ничего не меняет
    let bx = null;
    if (ok && w.bx && w.bx.m) {
      bx = wkSavedItem(w, w.bx);
      if (bx.g >= bx.n) { const L = w.lv[bx.m] || (w.lv[bx.m] = { n: Math.max(2, bx.n), w: 0, f: 0 }); L.n = Math.max(2, L.n); L.w++; L.f = 0; if (L.w >= 2) { if (L.n >= 5) L.ms = w.w; L.n = Math.min(6, L.n + 1); L.w = 0; } }
    }
    w.st = ok ? (w.st || 0) + 1 : 0; w.best = Math.max(+w.best || 0, w.st);
    w.pz = null; // 2.1.674
    w.h.push({ w: w.w, from: w.from || w.w, it, ok, bx }); if (w.h.length > 26) w.h.splice(0, w.h.length - 26);
    w.res = w.w;
  }
  // испорченные или старые данные (с сервера, другого телефона) не должны ронять задание: выкидываем то, что не похоже на задание
  function wkClean() {
    const okM = (x) => x && typeof x === "object" && WK[x.m] && isFinite(+x.n) && +x.n >= 1 && +x.n <= 7;
    const day = (k) => typeof k === "string" && /^\d{4}-\d\d-\d\d$/.test(k);
    if (!S.wk || typeof S.wk !== "object" || Array.isArray(S.wk)) S.wk = { lv: {}, h: [], st: 0 };
    const w = S.wk;
    if (!w.lv || typeof w.lv !== "object" || Array.isArray(w.lv)) w.lv = {};
    Object.keys(w.lv).forEach((m) => { const L = w.lv[m]; if (!WK[m] || !L || typeof L !== "object" || !isFinite(+L.n)) delete w.lv[m]; else { L.n = Math.max(2, Math.min(6, Math.round(+L.n))); L.w = +L.w || 0; L.f = +L.f || 0; if (L.ms && !day(L.ms)) delete L.ms; } });
    if (!Array.isArray(w.h)) w.h = [];
    w.h = w.h.filter((h) => h && typeof h === "object" && day(h.w) && Array.isArray(h.it) && h.it.length && h.it.every((x) => okM(x)));
    if (w.w != null && !day(w.w)) { w.w = null; w.it = null; }
    if (w.it != null && (!Array.isArray(w.it) || !w.it.every(okM))) { w.w = null; w.it = null; }
    if (w.from != null && !day(w.from)) w.from = w.w;
    if (w.bx != null && (!okM(w.bx) || !day(w.bx.from))) w.bx = null;
    if (w.res != null && !day(w.res)) w.res = null;
    if (w.pz != null && (!day(w.pz) || !day(w.w) || w.pz < w.w || w.pz > dkey(addDays(fromKey(w.w), 6)))) w.pz = null;
    w.st = Math.max(0, Math.round(+w.st || 0)); w.best = Math.max(w.st, Math.min(520, Math.round(+w.best || 0) || 0));
  }
  // раз в неделю: подвести итог прошлой и выдать новое; вызывать можно сколько угодно раз
  function wkSync() {
    if (!wkOn() || !S.onboarded || stepsOn()) return false;
    const mon = dkey(monday(new Date())), tk = todayKey();
    wkClean();
    if (WK_FORCE && S.wk.fx !== WK_FORCE && (WK[WK_FORCE] || WK_FORCE === "two")) { S.wk.w = mon; S.wk.from = mon; S.wk.it = (WK_FORCE === "two" ? ["kcal", "fat"] : [WK_FORCE]).map((m) => wkNewItem({ m, n: Math.min(6, wkGot(mon, mon, m, true, m === "fat") + 2) })); S.wk.bx = null; S.wk.res = null; S.wk.fx = WK_FORCE; save(); return true; }
    // 2.1.305 (владелец: новая анкета, а задание сразу «неделя не задалась»): в самую первую неделю (истории ещё нет) задание,
    // которое уже не выполнить, выдаётся заново с сегодняшнего дня на оставшиеся дни, без «не задалась»
    if (S.wk.w === mon && Array.isArray(S.wk.it) && S.wk.it.length && !(S.wk.h || []).length && !S.wk.bx && !S.wk.pz && (S.wk.from || mon) < tk && S.wk.it.some((x) => wkItem(x).lost)) { wkAssign(mon, tk); save(); return true; }
    // 2.1.431, разово на неделю 07.12: задание, выданное в эту ночь по старому подсчёту (пропущенный день = недобор), выдаём заново, если по нему ещё ничего не засчитано
    if (S.wk.w === mon && mon === "2026-12-07" && !S.wk.r432 && Array.isArray(S.wk.it) && S.wk.it.length && !S.wk.bx && S.wk.it.every((x) => !wkGot(mon, x.from || S.wk.from || mon, x.m, true))) { wkAssign(mon, S.wk.from || mon); S.wk.r432 = 1; save(); return true; }
    if (S.wk.w === mon && Array.isArray(S.wk.it)) return true;
    if (S.wk.w && S.wk.w < mon) { const gap = dkey(addDays(fromKey(S.wk.w), 7)) < mon; wkFinish(); if (gap) S.wk.st = 0; } // целую неделю приложение не открывали: серия заданий прерывается (неделя без задания серию не рвёт: у неё своя запись w)
    wkAssign(mon, S.wk.w ? mon : tk); // первое задание выдаётся с сегодняшнего дня, дальше с понедельника
    if (S.wk.res && dkey(addDays(fromKey(S.wk.res), 7)) !== mon) S.wk.res = null; // итоги давно прошедшей недели не показываем
    save(); return true;
  }
  const wkOf = (n) => plural(+n, "дня", "дней", "дней"); // «из 1 дня», «из 3 дней»
  const wkDn = (n) => `${n}\u00a0${plural(n, "день", "дня", "дней")}`;
  // неразрывные пробелы в тексте (не в тегах): число со словом и короткие слова со следующим, чтобы не было висячих «в», «2 / дня»
  const wkNb = (h) => h.split(/(<[^>]*>)/).map((x) => (x[0] === "<" ? x : x.replace(/(\d) (?=[а-яё])/gi, "$1\u00a0").replace(/(^|[\s(«])(в|с|и|к|у|о|а|на|до|за|из|не|по|без|от|со|В|С|И|К|На|До|За|Не|По|Со)\s/g, "$1$2\u00a0"))).join("");
  // состояние пункта на сегодня
  function wkItem(x) {
    const w = S.wk, tk = todayKey(), fr = x.from || w.from || w.w, g = wkGot(w.w, fr, x.m, false, wkFatRule(x)), days = wkDays(w.w);
    const todayOk = days.includes(tk) && tk >= fr && wkPass(x.m, tk, wkFatRule(x)), cntToday = !WK[x.m].lim && todayOk; // 2.1.441: дополнительное может начаться завтра
    const leftDays = days.filter((k) => k >= tk && k >= fr).length - (cntToday ? 1 : 0);
    const done = g >= x.n, lost = !done && g + leftDays < x.n;
    const marks = days.map((k) => k < fr ? "pre" : k > tk ? "fut" : k === tk ? (cntToday ? "ok" : "now") : wkDayMark(x, k));
    return { g, done, lost, need: x.n - g, marks, todayOk };
  }
  // дополнительное задание, когда основное выполнено раньше воскресенья: другая слабая тема, на оставшиеся дни (с запасом в день)
  function wkBonus() {
    // 2.1.441 (владелец): дополнительное считается со следующего дня, день выполнения основного остаётся за основным; нужно 2+ дня после сегодня
    const w = S.wk, tk = todayKey(), nx = wkDays(w.w).filter((k) => k > tk), left = nx.length; if (w.bx || left < 2) return null;
    const used = w.it.map((x) => x.m), st = wkStats(w.w);
    const pool = (st ? wkPool(st, null) : []).concat(Object.keys(WK_W[wkGoal()])).filter((m) => !used.includes(m) && (m !== "fat" || normFor(todayKey()).f > 0));
    const m = pool[0]; if (!m) return null;
    return wkNewItem({ m, n: Math.max(1, Math.min(wkLevel(m, st, left), left - 1)), from: nx[0] });
  }
  function wkFatWords(rule) {
    const min = Math.round(wkFatMin(rule) * 100);
    return ({
      ru: { today: "Жиры сегодня", ok: rule === 3 ? "Условия на сегодня выполнены" : "Жиры пока в норме", above: "Сегодня жиров уже больше нормы.", unset: "Цель по жирам не задана.", unknown: "Не хватает данных по жирам.", of: "из", unit: "г", target: "Для зачёта: " + min + "–110% цели по жирам" },
      en: { today: "Fat today", ok: rule === 3 ? "Today’s conditions are met" : "Fat is in range so far", above: "Fat is already above the range today.", unset: "No fat target set.", unknown: "Not enough data on fat.", of: "of", unit: "g", target: "To count: " + min + "–110% of your fat target" },
      kk: { today: "Бүгінгі май мөлшері", ok: rule === 3 ? "Бүгінгі шарттар орындалды" : "Май мөлшері әзірге нормада", above: "Бүгінгі май мөлшері нормадан асып кетті.", unset: "Май мөлшерінің мақсаты қойылмаған.", unknown: "Май мөлшері туралы дерек жеткіліксіз.", of: "/", unit: "г", target: "Есептелуі үшін: май мақсатының " + min + "–110%-ы" },
      uz: { today: "Bugungi yog‘", ok: rule === 3 ? "Bugungi shartlar bajarildi" : "Yog‘ hozircha me’yorda", above: "Bugungi yog‘ miqdori me’yordan oshdi.", unset: "Yog‘ bo‘yicha maqsad belgilanmagan.", unknown: "Yog‘ miqdori haqida ma’lumot yetarli emas.", of: "/", unit: "g", target: "Hisoblanishi uchun: yog‘ maqsadining " + min + "–110%i" },
    })[I18N.LANG] || { today: "Жиры сегодня", ok: rule === 3 ? "Условия на сегодня выполнены" : "Жиры пока в норме", above: "Сегодня жиров уже больше нормы.", unset: "Цель по жирам не задана.", unknown: "Не хватает данных по жирам.", of: "из", unit: "г", target: "Для зачёта: " + min + "–110% цели по жирам" };
  }
  function wkTodayLine(x, s, short) {
    const tk = todayKey(), L = dayEntries(tk), t = totals(tk), nk = dayNorm(tk), nf = normFor(tk);
    if (x.from && tk < x.from) return short ? "Начнётся завтра." : "Задание начнётся завтра.";
    const more = s.need === 1 ? "Ещё один такой день, и задание выполнено." : `Ещё ${wkDn(s.need)}, и задание выполнено.`;
    let a = "";
    if (x.m === "log") a = s.todayOk ? "Сегодня уже засчитано." : L.length ? "Сегодня записан 1 приём пищи из 2." : "Сегодня пока ничего не записано.";
    else if (!L.length) a = "Сегодня пока ничего не записано.";
    else if (x.m === "fat") {
      const rule = wkFatRule(x), W = wkFatWords(rule), state = wkFatState(L, t, nf.f, nk, rule);
      a = '<span data-notr>' + (state === "unset" ? W.unset
        : state === "above" ? W.above
        : state === "unknown" && rule ? W.unknown
        : `${state === "ready" ? W.ok : W.today}: <b>${r0(t.f)} ${W.of} ${r0(nf.f)} ${W.unit}</b>.`) + '</span>';
    }
    else if (x.m === "kcal") a = t.k <= nk * 1.1 ? `Сегодня <b>${fmt(t.k)} из ${fmt(nk)} ккал</b>.` : "Сегодня калорий уже больше нормы.";
    else if (x.m === "sweet") { const sk = sweetK(L); a = sk > nk * 0.1 ? "Сладкого сегодня уже многовато." : t.k < nk * 0.6 && new Date().getHours() >= 19 ? "Голодать не нужно: полупустой день не засчитается" : `Сладкого сегодня <b>${fmt(sk)} ккал</b>, это в меру.`; }
    else if (x.m === "pro") a = proteinStatus(L, t.p, nf.p * .9) === "unknown" ? `<span data-notr>${esc(proteinDataText("unknown"))}</span>` : !s.todayOk ? `Сегодня <b>${r0(t.p)} из ${r0(nf.p)} г</b> белка.` : t.p < nf.p - 2 ? `День уже засчитан, до полной нормы белка осталось ${r0(nf.p - t.p)} г.` : "Сегодня белка уже хватает."; // 2.1.444: как у калорий, показываем саму норму, засчитывается с 90%
    else if (x.m === "enough") a = !s.todayOk ? `Сегодня <b>${fmt(t.k)} из ${fmt(nk)} ккал</b>.` : t.k < nk - 5 ? `День уже засчитан, до полной нормы осталось ${fmt(nk - t.k)} ккал.` : "Сегодня калорий уже хватает."; // 2.1.443 (владелец): показываем саму норму, засчитывается молча с 90%
    if (short) return s.done ? "" : a;
    return s.done ? "" : `${a} ${s.todayOk && !WK[x.m].lim && s.need <= 0 ? "" : more}`;
  }
  const wkCircles = (marks, cls = "") => `<div class="wk-cd ${cls}">${marks.map((s, i) => `<div class="${s}"><i>${s === "ok" ? icon("check") : ""}</i><em>${WD[(i + 1) % 7]}</em></div>`).join("")}</div>`;
  const wkLine = (marks) => `<div class="wk-tl">${marks.map((s, i) => `<div class="${s}"><i>${s === "ok" ? icon("check") : ""}</i><em>${WD[(i + 1) % 7]}</em></div>`).join("")}</div>`;
  // 2.1.673: плавная смена карточки задания (снятие паузы): карточка гаснет, высота плавно меняется, новая проявляется
  function wkSmooth(box, fn) {
    if (reduced || !box.firstElementChild) { fn(); return; }
    const h0 = box.offsetHeight; box.style.height = h0 + "px"; box.style.overflow = "hidden"; box.classList.add("wk-out");
    setTimeout(() => {
      fn(); box.classList.remove("wk-out"); box.style.height = "auto"; const h1 = box.offsetHeight; box.style.height = h0 + "px";
      box.classList.add("wk-in"); void box.offsetHeight;
      box.style.transition = "height .34s cubic-bezier(.4,0,.2,1)"; box.style.height = h1 + "px";
      requestAnimationFrame(() => box.classList.add("wk-on"));
      setTimeout(() => { box.style.transition = ""; box.style.height = ""; box.style.overflow = ""; box.classList.remove("wk-in", "wk-on"); }, 460);
    }, 200);
  }
  function renderWeekTask() {
    const box = $("#t-wk"); if (!box) return;
    const show = wkSync() && dkey(monday(fromKey(selDay))) === S.wk.w;
    if (!show) { if (box._h) { box._h = ""; box.innerHTML = ""; } return; }
    if (!S.wk.it.length) { // неделя без задания: все темы в норме
      const h0 = wkNb(`<div class="gap"></div><div class="card tip wkc c-carb"><div class="tip-h wk-h"><span class="tip-ic wk-ic">${icon("wk")}</span><span class="wk-lb">Задание недели</span></div><div class="wk-tt">На этой неделе без задания</div><div class="wk-f"><div>Слабых мест нет: всё в норме почти каждый день.</div><div class="wk-f2">Так держать! В понедельник проверим снова.</div></div></div>`);
      if (box._h !== h0) { box._h = h0; box.innerHTML = h0; }
      if (S.wk.res && S.wk.rs !== S.wk.res) wkResLater();
      return;
    }
    if (wkPz()) { // 2.1.669: задание на паузе до воскресенья
      const x = S.wk.it.find((y) => !wkItem(y).done) || S.wk.it[0], sx = wkItem(x), d = wkDays(S.wk.w);
      const hp = wkNb(`<div class="gap"></div><div class="card tip wkc wk-pzc c-${WK[x.m].c}"><div class="tip-h wk-h"><span class="tip-ic wk-ic pz">${PZ_IC}</span><span class="wk-lb">Задание недели</span></div><div class="wk-tt">Задание на паузе</div>${wkLinePz(sx.marks.map((v, i) => (d[i] >= S.wk.pz ? "pz" : v)))}<div class="wk-f"><div>Новое задание будет в понедельник.</div></div><button class="wk-pzgo" id="wk-pzgo">Продолжить задание</button></div>`);
      if (box._h !== hp) { box._h = hp; box.innerHTML = hp; const g = $("#wk-pzgo", box); if (g) g.onclick = () => { haptic("light"); g.disabled = true; wkSmooth(box, () => { S.wk.pz = null; S.wk.pzAt = Date.now(); save(); renderWeekTask(); }); }; }
      return;
    }
    const w = S.wk, its = w.it.map((x) => Object.assign({ x }, wkItem(x))), all = its.every((s) => s.done);
    // шапка как у советов: маленькая иконка и заголовок; ход задания и «сегодня» строкой под днями
    // шапка: иконка и подпись «Задание недели», ниже название задания, линия недели, внизу ход задания
    const head = (ic, lb, t) => `<div class="tip-h wk-h"><span class="tip-ic wk-ic${ic === "trophy" ? " dn" : ""}">${icon(ic === "trophy" ? "check" : "wk")}</span><span class="wk-lb">${lb}</span></div>${t ? `<div class="wk-tt">${t}</div>` : ""}`;
    const prog = (g, n, on) => `Выполнено ${on ? `<b class="wk-pg">${g} из ${n} ${wkOf(n)}</b>` : `${g} из ${n} ${wkOf(n)}`}`;
    // 2.1.405: выполнено — компактная плашка как у «Тренировок на неделе»: маленькая галочка, заголовок и строка
    const doneC = (c, t, b = "") => `<div class="card wkc wk-dn c-${c}"><div class="wk-dh"><span class="wk-ic dn">${icon("check")}</span><span class="wk-dl">Задание недели</span></div><div class="card-t">${t}</div><div class="card-s">Так держать! Новое задание будет в понедельник.</div>${b}</div>`; // 2.1.406: вариант 4 владельца
    const foot = (a, b) => `<div class="wk-f"><div>${a}</div>${b ? `<div class="wk-f2">${b}</div>` : ""}</div>`;
    let html, offer = null;
    // 2.1.249: основное выполнено раньше воскресенья (осталось 2+ дня) → дополнительное включается само, основное с карточки уходит
    if (all && !w.bx && !w.fx) { const b = wkBonus(); if (b) { w.bx = Object.assign(b, { nt: 0 }); save(); } }
    if (all && w.bx) { // взято дополнительное задание
      const s = Object.assign({ x: w.bx }, wkItem(w.bx)), T = WK[w.bx.m];
      html = s.done
        ? doneC(T.c, "Все задания выполнены")
        : `<div class="card tip wkc c-${T.c}${s.lost ? " lost" : ""}" id="wk-open" role="button">${head(T.ic, "Дополнительное задание", T.t(w.bx.n))}${wkLine(s.marks)}${foot(prog(s.g, w.bx.n, !s.lost), s.lost ? "Не страшно, оно по желанию." : wkTodayLine(w.bx, s, 1))}</div>`;
    } else if (its.length === 1) {
      const s = its[0], x = s.x, T = WK[x.m];
      if (all) offer = wkBonus();
      html = all
        ? doneC(T.c, "Задание выполнено", offer ? `<button class="wk-bx" id="wk-bx">Дополнительное задание</button>` : "")
        : `<div class="card tip wkc c-${T.c}${s.lost ? " lost" : ""}" id="wk-open" role="button">${head(T.ic, "Задание недели", T.t(x.n))}${wkLine(s.marks)}${foot(prog(s.g, x.n, !s.lost), s.lost ? "Неделя не задалась, так бывает. В понедельник будет задание полегче." : wkTodayLine(x, s, 1))}</div>`;
    } else {
      if (all) offer = wkBonus();
      const nd = its.filter((s) => s.done).length, rest = its.filter((s) => !s.done);
      const ft = all ? "Так держать! Новое задание будет в понедельник." : rest.length === 1 && !rest[0].lost ? (rest[0].need === 1 ? `Ещё один день ${WK[rest[0].x.m].ph}, и всё выполнено.` : `Ещё ${wkDn(rest[0].need)} ${WK[rest[0].x.m].ph}, и всё выполнено.`) : rest.every((s) => s.lost) ? "Неделя не задалась, так бывает. В понедельник будет задание полегче." : "";
      html = `<div class="card tip wkc c-${WK[its[0].x.m].c}">${head(all ? "trophy" : "target", "Задание недели", all ? "Задание выполнено" : "")}
        ${its.map((s, i) => `<div class="wk-ln c-${WK[s.x.m].c}${s.done ? " done" : ""}" data-i="${i}" role="button"><span class="tx">${WK[s.x.m].t(s.x.n)}</span>${s.done ? `<span class="ck">${icon("check")}</span>` : `<span class="wk-cnt"><b>${s.g}</b> из ${s.x.n}</span>`}</div>`).join("")}
        ${foot(`Выполнено ${nd} из ${its.length}`, ft)}${offer ? `<button class="wk-bx" id="wk-bx">Дополнительное задание</button>` : ""}</div>`;
    }
    html = `<div class="gap"></div>${html}`;
    html = wkNb(html);
    if (box._h !== html) {
      box._h = html; box.innerHTML = html;
      const op = $("#wk-open", box); if (op) op.onclick = () => { haptic("light"); wkSheet(); };
      // 2.1.260: два задания — нажимается строка, открывается окно только этого задания
      $$(".wk-ln[data-i]", box).forEach((l) => (l.onclick = () => { haptic("light"); const x = S.wk.it[+l.dataset.i]; if (x) wkSheet(x); }));
      const bb = $("#wk-bx", box); if (bb) bb.onclick = (e) => { e.stopPropagation(); const b = wkBonus(); if (!b) return; S.wk.bx = b; save(); haptic("medium"); renderWeekTask(); setTimeout(wkSheet, 250); };
    }
    if (w.res && w.rs !== w.res) wkResLater();
    if (w.bx && w.bx.nt === 0) wkBxLater();
  }
  // окно задания
  function wkWhy(m) {
    const st = wkStats(S.wk.w); if (!st || st.avg[m] == null) return "Пока записей мало. Начнём с привычки записывать еду";
    const x = Math.round(st.avg[m]), per = st.n === 1 ? "На прошлой неделе" : `Последние ${st.n} ${plural(st.n, "неделю", "недели", "недель")}`;
    const nd = (v) => `${v} ${plural(v, "день", "дня", "дней")}${st.n === 1 ? "" : " в неделю"}`;
    if (m === "log") return `${per} еда записана ${nd(x)}. Чем полнее дневник, тем точнее подсказки`;
    if (m === "fat") return x < 1 ? `${per} жиры почти всегда выше нормы, а из‑за них проще всего перебрать калории` : `${per} жиры были в норме только ${nd(x)}, а из‑за них проще всего перебрать калории`;
    if (m === "kcal") return `${per} калории попадали в норму только ${nd(x)}. Ровные дни дают самый понятный результат`;
    if (m === "enough") return `${per} калорий хватало только ${nd(x)}, а для набора массы важен каждый день`;
    if (m === "pro") return `${per} белка хватало только ${nd(x)}. Белок сохраняет мышцы и дольше держит сытость`;
    if (m === "sweet") return `${per} сладкое часто занимало больше десятой части калорий. Его проще всего сократить без голода`;
    return "";
  }
  function wkGoalTxt(m, fatRange = false) {
    const tk = todayKey(), nk = dayNorm(tk), nf = normFor(tk);
    return { log: ["Записать хотя бы 2 приёма пищи", ""], kcal: [`Около ${fmt(nk)} ккал, можно на 10% больше или меньше`, ""], enough: [`Около ${fmt(nk)} ккал`, ""],
      pro: [`Около ${r0(nf.p)} г белка`, ""], fat: [fatRange ? wkFatWords(fatRange).target : `Не больше ${r0(nf.f)} г жиров`, "Голодать не нужно: полупустой день не засчитается"],
      sweet: [`Сладкого не больше ${fmt(nk * 0.1)} ккал`, "Голодать не нужно: полупустой день не засчитается"] }[m];
  }
  const WK_TIP = { log: "Фотографируй блюдо сразу, пока ешь: так ничего не забудется", kcal: "Перед ужином загляни, сколько осталось до нормы", enough: "Добавь перекус: творог, кефир или банан",
    pro: "Добавь белок в завтрак: яйца, творог или йогурт", fat: "Меньше масла при жарке, соусов и сыра", sweet: "Сладкое лучше после еды, а не вместо неё" };
  function wkNext(x, bonus) {
    if (bonus) return "Это по желанию: не получится, ничего не изменится. Новое задание будет в понедельник";
    const w = S.wk, tk = todayKey(), days = wkDays(w.w);
    // Бонус можно выдать не позже пятницы: у лимитов результат дня известен только на следующее утро.
    const canUnlock = w.it.every((item) => {
      const s = wkItem(item), from = item.from || w.from || w.w, lim = WK[item.m].lim;
      const available = days.slice(0, lim ? 4 : 5).filter((k) => k >= tk && k >= from).length - (!lim && s.todayOk && tk <= days[4] ? 1 : 0);
      return s.done || s.need <= available;
    });
    if (wkItem(x).done || !canUnlock) return "Новое задание будет в понедельник";
    return "Выполнишь раньше воскресенья, и откроется дополнительное задание";
  }
  // 2.1.436: дополнительное задание действует, только пока основное выполнено (запись задним числом могла «отменить» выполненный день основного)
  function wkBxOn() { const w = S.wk; try { return !!(w && !wkPz() && w.bx && Array.isArray(w.it) && w.it.length && w.it.every((x) => wkItem(x).done)); } catch (e) { return false; } }
  // 2.1.669 (владелец, вариант p1–p3): пауза задания до воскресенья. w.pz — день, с которого пауза, w.pzAt — когда нажали (для двух телефонов)
  function wkPz() { const w = S.wk; return !!(w && w.pz && w.w && Array.isArray(w.it) && w.it.length && w.pz >= w.w && w.pz <= dkey(addDays(fromKey(w.w), 6)) && !wkAllDone()); }
  // 2.1.674: задание всё же выполнено (например, дописал еду задним числом): паузы больше нет, неделя считается как обычная удачная
  function wkAllDone() { try { return S.wk.it.every((x) => wkItem(x).done); } catch (e) { return false; } }
  const PZ_IC = '<svg class="pzi" viewBox="0 0 24 24" aria-hidden="true"><rect x="7" y="5.5" width="3.4" height="13" rx="1.7" fill="currentColor"/><rect x="13.6" y="5.5" width="3.4" height="13" rx="1.7" fill="currentColor"/></svg>';
  const wkPzMarks = (marks) => { const w = S.wk, d = wkDays(w.w); return marks.map((v, i) => (d[i] >= w.pz ? "pz" : v)); };
  const wkCirclesPz = (marks, cls = "") => `<div class="wk-cd ${cls}">${marks.map((s, i) => `<div class="${s}"><i>${s === "ok" ? icon("check") : ""}</i><em>${WD[(i + 1) % 7]}</em></div>`).join("")}</div>`;
  const wkLinePz = (marks) => `<div class="wk-tl">${marks.map((s, i) => `<div class="${s}"><i>${s === "ok" ? icon("check") : s === "pz" ? PZ_IC : ""}</i><em>${WD[(i + 1) % 7]}</em></div>`).join("")}</div>`;
  function wkPauseSheet() {
    stAdd("v_wkpz");
    const w = S.wk, tk = todayKey(), x = w.it.find((y) => !wkItem(y).done) || w.it[0], s = wkItem(x), sun = tk === dkey(addDays(fromKey(w.w), 6));
    const body = `<div class="wk-res"><div class="wk-badge soft pzb">${PZ_IC}</div><h4>Пауза до конца недели</h4><p>Пропуски до конца недели не испортят задание. Записывать еду можно как обычно.</p></div>
      <div class="wk-week pzw c-${WK[x.m].c}"><h6><b>Выполнено ${s.g} из ${x.n} ${wkOf(x.n)}</b><span>Эта неделя</span></h6>${wkCirclesPz(wkDays(w.w).map((k, i) => (k >= tk ? "pz" : s.marks[i])))}</div>
      <div class="pz-note">В понедельник будет новое задание.<br>Вернуться можно в любой момент.</div>`;
    setSheet("Пауза", wkNb(body), `<div class="btn-row" style="margin:0"><button class="btn ghost" id="pz-no">Отмена</button><button class="btn" id="pz-yes">На паузу</button></div>`, () => wkSheet());
    $("#pz-no").onclick = () => wkSheet();
    $("#pz-yes").onclick = () => { const W = S.wk; W.pz = todayKey(); W.pzAt = Date.now(); save(); haptic("medium"); closeSheet(); renderWeekTask(); };
  }
  const WK_MISS = {
    ru: {
      title: "Вчерашний день не засчитан", empty: "Вчера в дневнике не было записей о еде.",
      log: "Записан только один приём пищи. Для зачёта нужно хотя бы два.",
      kcalLow: (v, lo, hi) => `Записано ${v} ккал. Для зачёта нужно ${lo}–${hi} ккал.`,
      kcalHigh: (v, hi) => `Записано ${v} ккал. Для зачёта нужно не больше ${hi} ккал.`,
      enough: (v, lo) => `Записано ${v} ккал. Для зачёта нужно хотя бы ${lo} ккал.`,
      pro: (v, gap) => `В дневнике записано ${v} г белка. Для зачёта не хватило ${gap} г.`,
      proNear: (v) => `В дневнике записано ${v} г белка. Для зачёта не хватило меньше 1 г.`,
      sweetHigh: (v, hi) => `Из добавленного сахара набралось примерно ${v} ккал. Для зачёта нужно не больше ${hi} ккал.`,
      sweetNear: (hi) => `Добавленный сахар чуть выше лимита. Для зачёта нужно не больше ${hi} ккал из сахара.`,
      sweetLow: (p) => `Сладкое в пределах цели. Записано ${p}% цели по ккал, для зачёта нужно хотя бы 60%.`,
      pending: (p, min) => "Жиры в норме. Записано " + p + "% цели по ккал, для зачёта нужно хотя бы " + min + "%.",
      legacyPending: (p, min) => "Записано " + p + "% цели по ккал, для зачёта нужно хотя бы " + min + "%.",
      below: (f, min) => "Записано " + f + " г жиров. Для зачёта нужно хотя бы " + min + " г.",
      above: (f, max) => "Записано " + f + " г жиров. Для зачёта нужно не больше " + max + " г.",
      unknown: "В части блюд записаны только ккал. По ним нельзя проверить, уложились ли жиры в норму.",
      unset: "На вчера не была задана цель по жирам.",
    },
    en: {
      title: "Yesterday didn’t count", empty: "No food was logged yesterday.",
      log: "Only one meal was logged. Log at least two for the day to count.",
      kcalLow: (v, lo, hi) => `You logged ${v} kcal. The day counts at ${lo}–${hi} kcal.`,
      kcalHigh: (v, hi) => `You logged ${v} kcal. The limit is ${hi} kcal.`,
      enough: (v, lo) => `You logged ${v} kcal. At least ${lo} kcal is needed.`,
      pro: (v, gap) => `You logged ${v} g of protein, ${gap} g short of counting.`,
      proNear: (v) => `You logged ${v} g of protein, less than 1 g short of counting.`,
      sweetHigh: (v, hi) => `Added sugar contributed about ${v} kcal. The limit is ${hi} kcal.`,
      sweetNear: (hi) => `Added sugar was just over the limit of ${hi} kcal.`,
      sweetLow: (p) => `Added sugar was within the limit. You logged ${p}% of your calorie target; at least 60% is needed.`,
      pending: (p, min) => "Fat was in range. You logged " + p + "% of your calorie target; at least " + min + "% is needed.",
      legacyPending: (p, min) => "You logged " + p + "% of your calorie target; at least " + min + "% is needed.",
      below: (f, min) => "You logged " + f + " g of fat. At least " + min + " g is needed.",
      above: (f, max) => "You logged " + f + " g of fat. The limit is " + max + " g.",
      unknown: "Some foods have calories but no macros. There isn’t enough data to check your fat intake.",
      unset: "There was no fat target for yesterday.",
    },
    kk: {
      title: "Кешегі күн есептелмеді", empty: "Кеше күнделікке тағам жазылмаған.",
      log: "Бір ғана ас ішу жазылған. Күн есептелуі үшін кемінде екі рет ас ішкеніңді жазу керек.",
      kcalLow: (v, lo, hi) => `${v} ккал жазылған. Күннің есептелу аралығы: ${lo}–${hi} ккал.`,
      kcalHigh: (v, hi) => `${v} ккал жазылған. Күн есептелуі үшін ${hi} ккал-дан аспауы керек.`,
      enough: (v, lo) => `${v} ккал жазылған. Күн есептелуі үшін кемінде ${lo} ккал қажет.`,
      pro: (v, gap) => `${v} г ақуыз жазылған. Күн есептелуі үшін ${gap} г жетпеді.`,
      proNear: (v) => `${v} г ақуыз жазылған. Күн есептелуі үшін 1 г-нан аз мөлшер жетпеді.`,
      sweetHigh: (v, hi) => `Қосылған қанттан шамамен ${v} ккал жиналған. Шегі — ${hi} ккал.`,
      sweetNear: (hi) => `Қосылған қант ${hi} ккал шегінен сәл асты.`,
      sweetLow: (p) => `Қосылған қант шектен аспаған. Ккал мақсатының ${p}%-ы жазылған, күн есептелуі үшін кемінде 60% қажет.`,
      pending: (p, min) => "Май мөлшері нормада. Ккал мақсатының " + p + "%-ы тіркелген, есептелуі үшін кемінде " + min + "% қажет.",
      legacyPending: (p, min) => "Ккал мақсатының " + p + "%-ы тіркелген, есептелуі үшін кемінде " + min + "% қажет.",
      below: (f, min) => f + " г май тіркелген. Есептелуі үшін кемінде " + min + " г қажет.",
      above: (f, max) => f + " г май тіркелген. Есептелуі үшін " + max + " г-нан аспауы керек.",
      unknown: "Кей тағамдарда тек ккал көрсетілген. Май мөлшерінің нормаға сай болғанын тексеру мүмкін емес.",
      unset: "Кешегі күнге май мөлшерінің мақсаты қойылмаған.",
    },
    uz: {
      title: "Kechagi kun hisobga olinmadi", empty: "Kecha kundalikka ovqat yozilmagan.",
      log: "Faqat bir mahal ovqat yozilgan. Kun hisobga olinishi uchun kamida ikki mahal ovqat yozish kerak.",
      kcalLow: (v, lo, hi) => `${v} kkal yozilgan. Kun hisobga olinadigan oraliq: ${lo}–${hi} kkal.`,
      kcalHigh: (v, hi) => `${v} kkal yozilgan. Kun hisobga olinishi uchun ${hi} kkal dan oshmasligi kerak.`,
      enough: (v, lo) => `${v} kkal yozilgan. Kun hisobga olinishi uchun kamida ${lo} kkal kerak.`,
      pro: (v, gap) => `${v} g oqsil yozilgan. Kun hisobga olinishi uchun ${gap} g yetmadi.`,
      proNear: (v) => `${v} g oqsil yozilgan. Kun hisobga olinishi uchun 1 g dan kam oqsil yetmadi.`,
      sweetHigh: (v, hi) => `Qo‘shilgan shakardan taxminan ${v} kkal yig‘ilgan. Chegara — ${hi} kkal.`,
      sweetNear: (hi) => `Qo‘shilgan shakar ${hi} kkal chegarasidan biroz oshgan.`,
      sweetLow: (p) => `Qo‘shilgan shakar me’yorda. Kkal maqsadining ${p}%i yozilgan, kun hisobga olinishi uchun kamida 60% kerak.`,
      pending: (p, min) => "Yog‘ me’yorda. Kkal maqsadining " + p + "%i yozilgan, hisobga olinishi uchun kamida " + min + "% kerak.",
      legacyPending: (p, min) => "Kkal maqsadining " + p + "%i yozilgan, hisobga olinishi uchun kamida " + min + "% kerak.",
      below: (f, min) => f + " g yog‘ yozilgan. Hisobga olinishi uchun kamida " + min + " g kerak.",
      above: (f, max) => f + " g yog‘ yozilgan. Hisobga olinishi uchun " + max + " g dan oshmasligi kerak.",
      unknown: "Ba’zi taomlarda faqat kkal yozilgan. Yog‘ me’yorda bo‘lganini tekshirib bo‘lmaydi.",
      unset: "Kecha uchun yog‘ maqsadi belgilanmagan.",
    },
  };
  function wkYesterday(x, w, done) {
    const tk = todayKey();
    if (done || selDay !== tk || w.w !== dkey(monday(fromKey(tk)))) return null;
    const k = dkey(addDays(fromKey(tk), -1));
    if (k < w.w || k < (x.from || w.from || w.w)) return null;
    const range = wkFatRule(x);
    if (wkPass(x.m, k, range)) return null;
    const L = dayEntries(k), W = WK_MISS[I18N.LANG] || WK_MISS.ru;
    const note = (text) => ({ title: W.title, text });
    if (!L.length) return note(W.empty);
    const t = totals(k), nk = dayNorm(k), nf = normFor(k);
    const pctOf = (v, n) => n > 0 ? Math.floor(v * 100 / n) : 0;
    if (x.m === "log") return note(W.log);
    if (x.m === "kcal") {
      const spread = nk * 0.1, lo = fmt(Math.ceil(nk - spread)), hi = fmt(Math.floor(nk + spread));
      return note(t.k > nk ? W.kcalHigh(fmt(t.k), hi) : W.kcalLow(fmt(t.k), lo, hi));
    }
    if (x.m === "enough") return note(W.enough(fmt(t.k), fmt(Math.ceil(nk * 0.9))));
    if (x.m === "pro") {
      if (proteinStatus(L, t.p, nf.p * .9) === "unknown") return note(proteinDataText("unknown"));
      const gap = wkFatNum(nf.p * 0.9 - t.p, 1);
      const grams = (n) => Number.isInteger(n) ? fmt(n) : String(n);
      const logged = grams(wkFatNum(t.p, 1));
      return note(gap < 1 ? W.proNear(logged) : W.pro(logged, grams(Math.ceil(wkFatNum(gap, 10)) / 10)));
    }
    if (x.m === "sweet") {
      const sugar = sweetK(L), max = nk * 0.1;
      if (sugar <= max) return note(W.sweetLow(pctOf(t.k, nk)));
      const limit = Math.floor(max);
      return note(r0(sugar) <= limit ? W.sweetNear(fmt(limit)) : W.sweetHigh(fmt(sugar), fmt(limit)));
    }
    if (x.m !== "fat") return null;
    // Дневник хранит десятые грамма: показываем достижимые границы без ложных совпадений при округлении.
    const fat = wkFatNum(t.f, 1), lo = wkFatNum(nf.f, wkFatMin(range)), hi = wkFatNum(nf.f, WK_FAT_MAX);
    const floor = Math.ceil(wkFatNum(lo, 10)) / 10, limit = Math.floor(wkFatNum(hi, 10)) / 10;
    const pct = pctOf(t.k, nk), min = WK_FAT_KCAL * 100;
    const state = range ? wkFatState(L, t, nf.f, nk, range) : t.f > nf.f * WK_FAT_MAX ? "above" : "legacyPending";
    const reason = state === "pending" ? (range === 3 ? W.legacyPending(pct, min) : W.pending(pct, min)) : state === "legacyPending" ? W.legacyPending(pct, min)
      : state === "below" ? W.below(fat, floor) : state === "above" ? W.above(fat, limit)
      : state === "unknown" ? W.unknown : W.unset;
    return note(reason);
  }
  function wkSheet(only) {
    const w = S.wk, mon = dkey(monday(new Date()));
    const row = (ic, t, x, sub) => `<div class="wk-r"><span class="wk-ri">${icon(ic)}</span><div class="wk-rt"><b>${t}</b><span>${x}</span>${sub ? `<em>${sub}</em>` : ""}</div></div>`;
    const nmOf = (m) => ({ log: "записи", kcal: "калории", enough: "калории", pro: "белок", fat: "жиры", sweet: "сладкое" }[m]);
    const block = (x, bonus) => {
      const s = wkItem(x), T = WK[x.m], g = wkGoalTxt(x.m, wkFatRule(x)), nm = nmOf(x.m);
      const miss = wkYesterday(x, w, s.done);
      const missRow = miss ? `<div class="wk-r wk-yesterday"><span class="wk-ri">${icon("info")}</span><div class="wk-rt"><b data-notr>${esc(miss.title)}</b><span data-notr>${esc(miss.text)}</span></div></div>` : "";
      return `<div class="wk-hero c-${T.c}"><div class="wk-tp"><span class="ti">${icon(T.ic)}</span>${nm.charAt(0).toUpperCase() + nm.slice(1)}</div><h4 class="wk-h4">${T.t(x.n)}</h4>${wkCircles(s.marks, "on-grad")}<div class="wk-hs">${s.done ? "Выполнено" : `${bonus ? "Дополнительное" : "До воскресенья"} · выполнено ${s.g} из ${x.n} ${wkOf(x.n)}`}</div></div>
        <div class="wk-rows">${(() => { const why = bonus ? `Основное задание уже выполнено, а это следующее слабое место. ${wkWhy(x.m)}` : wkWhy(x.m); return nmOn() ? `<div class="wk-r">${nmSay(why)}</div>` : row("info", x.m === "log" ? "Почему именно записи" : `Почему именно ${nm}`, why); })()}${row("target", "Цель на день", g[0], g[1])}${missRow}${row("bulb", "Совет", WK_TIP[x.m])}${row("up-trend", "Что дальше", wkNext(x, bonus))}</div>`;
    };
    const blocks = only ? block(only, false) : wkBxOn() ? block(w.bx, true) : w.it.map((x) => block(x, false)).join('<div class="gap"></div>');
    // 2.1.669: пауза — тихая строка в самом низу, пока задание не выполнено
    const canPz = !wkPz() && !wkBxOn() && w.it.some((x) => !wkItem(x).done);
    const pzRow = canPz ? `<div class="wk-rows pz-rows"><div class="wk-r pz-row" id="wk-pz" role="button"><span class="wk-ri">${PZ_IC}</span><div class="wk-rt"><b>Нужна передышка?</b><span>Поставить задание на паузу</span></div>${icon("right")}</div></div>` : ""; // 2.1.352: основное уже выполнено, в окне только дополнительное, как на карточке
    // 2.1.252: «Поменять задание» убрано (владелец: менять будут все, задание теряет смысл)
    openSheet("Задание недели", wkNb(blocks + pzRow), `<button class="btn" id="wk-ok">Понятно</button>`);
    nmSayInit();
    $("#wk-ok").onclick = () => closeSheet();
    const pzb = $("#wk-pz"); if (pzb) pzb.onclick = () => { haptic("light"); wkPauseSheet(); };
  }
  // итоги прошлой недели: появляются сами, когда нет другого окна (этап цели, достижение, совет, приглашение)
  let wkResT = 0, wkResN = 0;
  // 2.1.249: окно «Задание недели выполнено» с дополнительным заданием, один раз (bx.nt), ждёт, пока нет других окон
  let wkBxT = 0, wkBxN = 0;
  function wkBxLater() { if (wkBxT) return; wkBxT = setTimeout(wkBxNote, 1200); }
  function wkBxNote() {
    wkBxT = 0; const w = S.wk; if (!w || !w.bx || w.bx.nt !== 0 || !wkBxOn() || wkPz()) return;
    if (sheetOpen || stageBusy || coachClose || wkResT || (w.res && w.rs !== w.res) || document.querySelector(".celeb.on, .cb-wrap") || cur !== "today") { if (++wkBxN < 60) wkBxT = setTimeout(wkBxNote, 1500); return; }
    w.bx.nt = 1; save();
    const p = w.it[0], T = WK[p.m], s = wkItem(p), B = WK[w.bx.m];
    const two = w.it.length > 1;
    const body = `<div class="wk-res"><div class="wk-badge c-${T.c}">${icon("trophy")}</div>
      <h4>${two ? "Задания недели выполнены!" : "Задание недели выполнено!"}</h4>
      <p>${two ? "Так держать!" : `${T.lbl} ${s.g} из ${p.n} ${wkOf(p.n)}. Так держать!`}</p></div>
      ${two ? "" : `<div class="wk-week c-${T.c}"><h6><span>${T.lbl}</span><b>${s.g} из ${p.n} ${wkOf(p.n)}</b></h6>${wkCircles(s.marks)}</div>`}
      <div class="wk-nh">Дополнительное задание</div>
      <div class="wk-nx c-${B.c}"><span class="wk-bd">${icon(B.ic)}</span><div><b>${B.t(w.bx.n)}</b><em>Можно успеть до воскресенья</em></div></div>`;
    openSheet("Задание недели", wkNb(body), `<button class="btn" id="wk-go">Начать</button>`);
    haptic("ok");
    $("#wk-go").onclick = () => closeSheet();
  }
  function wkResLater() { if (wkResT) return; wkResT = setTimeout(wkResult, 2800); }
  function wkResult() {
    wkResT = 0; const w = S.wk; if (!w || !w.res || w.rs === w.res) return;
    if (sheetOpen || stageBusy || coachClose || document.querySelector(".celeb.on, .cb-wrap") || cur !== "today") { if (++wkResN < 60) wkResT = setTimeout(wkResult, 1500); return; }
    const h = w.h.find((x) => x.w === w.res); w.rs = w.res; save(); if (!h) return;
    const p = (!h.ok && h.it.find((x) => x.g < x.n && !wkUncertain(x))) || (!h.ok && h.it.find(wkUncertain)) || h.it[0], T = WK[p.m], cur0 = w.it[0] || null;
    const from = p.from || h.from || h.w, days = wkDays(h.w), span = days.filter((k) => k >= from).length;
    const validMarks = (a) => Array.isArray(a) && a.length === 7
      && a.every((v, i) => days[i] < from ? v === "pre" : v === "ok" || v === "miss" || (p.m === "pro" && v === "unsure"))
      && a.filter((v) => v === "ok").length === p.g;
    const live = () => days.map((k) => k < from ? "pre" : wkDayMark(p, k));
    // У старых итогов нет снимка. Не рисуем противоречащие сохранённому числу галочки.
    const marks = validMarks(p.marks) ? p.marks : live();
    const uncertain = wkUncertain(p), L = w.lv[p.m], lowered = L && L.n < p.n;
    const bxOk = !!(h.ok && ((h.bx && h.bx.g >= h.bx.n) || h.it.length > 1)); // выполнены все задания: основное + дополнительное или два основных
    const g0 = cur0 ? wkGoalTxt(cur0.m, wkFatRule(cur0))[0].split(",")[0] : ""; let sub = cur0 ? "Цель на день: " + g0.charAt(0).toLowerCase() + g0.slice(1) : "";
    if (cur0 && cur0.m === p.m) sub = cur0.n > p.n ? "На день больше: получается всё лучше" : cur0.n < p.n ? "На день меньше, чтобы было проще" : "Попробуем ещё раз";
    const body = `<div class="wk-res"><div class="wk-badge${h.ok ? " c-" + T.c : " soft"}">${icon(h.ok ? "trophy" : "sprout")}</div>
      <h4>${h.ok ? (bxOk ? "Отличная неделя!" : "Задание выполнено!") : uncertain ? "Не хватило данных" : "Неделя не задалась"}</h4>
      <p>${h.ok ? (bxOk ? "Все задания выполнены. Так\u00a0держать!" : (p.g > p.n ? `${T.lbl} ${wkDn(p.g)}, а нужно было ${p.n}. Так держать!` : `${T.lbl} ${wkDn(p.g)}, как и нужно было. Так держать!`)) : uncertain ? `<span data-notr>${esc(proteinDataText("unknown"))}</span>` : `Так бывает. ${T.lbl} ${wkDn(p.g)} из ${p.n} нужных.${cur0 && cur0.m === p.m && cur0.n < p.n ? ` Снизим до ${cur0.n}\u00a0${plural(cur0.n, "дня", "дней", "дней")}, так будет проще.` : lowered ? ` Следующее задание ${T.po} будет полегче.` : " В следующий раз попробуем снова."}`}</p>
      ${h.ok && w.st >= 2 ? `<div class="wk-chip">${icon("bolt")}${w.st} ${plural(w.st, "неделя", "недели", "недель")} подряд</div>` : ""}</div>
      <div class="wk-week c-${T.c}"><h6><span>${T.lbl}</span><b>${p.g} из ${span} ${plural(span, "дня", "дней", "дней")}</b></h6>${validMarks(marks) ? wkCircles(marks) : ""}</div>
      <div class="wk-nh">Задание на новую неделю</div>
      ${cur0 ? `<div class="wk-nx c-${WK[cur0.m].c}"><span class="wk-bd">${icon(WK[cur0.m].ic)}</span><div><b>${WK[cur0.m].t(cur0.n)}</b><em>${sub}</em></div></div>` : `<div class="wk-nx c-carb"><span class="wk-bd">${icon("trophy")}</span><div><b>На этой неделе без задания</b><em>Слабых мест нет, так держать</em></div></div>`}`;
    openSheet("Итоги недели", wkNb(body), `<button class="btn" id="wk-go">${cur0 ? "Начать" : "Понятно"}</button>`);
    if (h.ok) haptic("ok");
    $("#wk-go").onclick = () => closeSheet();
  }
  function renderTrainWeek() {
    const box = $("#t-trw"); if (!box) return;
    if (!trainSet()) { if (box.innerHTML) { box.innerHTML = ""; box._h = ""; } return; }
    const mon = monday(weekAnchor || fromKey(selDay)), tk = todayKey();
    const days = Array.from({ length: 7 }, (_, i) => { const k = dkey(addDays(mon, i)); return { k, on: isTrainDay(k), plan: planTrain(k), today: k === tk }; });
    const n = days.filter((x) => x.on).length, up = trainRest().plus; // 2.1.346: на сколько день тренировки больше дня отдыха, как в профиле
    const moved = days.some((x) => x.on !== x.plan);
    const sub = `${n} ${plural(n, "тренировка", "тренировки", "тренировок")}${n ? ` · +${fmt(up)} ккал в эти дни` : ""}`;
    // 2.1.225: та же неделя уже на экране: меняем на месте, чтобы цвет кнопок менялся плавно, а кнопка сброса появлялась и исчезала мягко
    const card = $(".trw", box);
    if (card && box._wk === dkey(mon)) {
      const s2 = $(".card-s", card); if (s2.textContent !== sub) s2.textContent = sub;
      $$(".trw-b", card).forEach((b, i) => { b.classList.toggle("on", days[i].on); b.classList.toggle("now", days[i].today); });
      let r = $("#trw-r", card);
      if (moved && (!r || r.classList.contains("out"))) {
        if (r) r.remove();
        $(".trw-h", card).insertAdjacentHTML("beforeend", `<button class="trw-r in" id="trw-r" aria-label="Вернуть дни из плана">${icon("refresh")}</button>`);
        r = $("#trw-r", card); r.onclick = trwReset;
      } else if (!moved && r && !r.classList.contains("out")) { r.classList.remove("in"); r.classList.add("out"); r.disabled = true; setTimeout(() => { if (r.classList.contains("out")) r.remove(); }, 200); }
      box._h = "";
      return;
    }
    const html = `<div class="gap"></div><div class="card trw">
      <div class="trw-h"><div><div class="card-t">Тренировки на неделе</div><div class="card-s">${n} ${plural(n, "тренировка", "тренировки", "тренировок")}${n ? ` · +${fmt(up)} ккал в эти дни` : ""}</div></div>${moved ? `<button class="trw-r" id="trw-r" aria-label="Вернуть дни из плана">${icon("refresh")}</button>` : ""}</div>
      <div class="trw-d">${days.map((x, i) => `<button class="trw-b${x.on ? " on" : ""}${x.today ? " now" : ""}" data-tk="${x.k}"><span>${["Пн", "Вт", "Ср", "Чт", "Пт", "Сб", "Вс"][i]}</span>${icon("dumbbell")}</button>`).join("")}</div>
    </div>`;
    if (box._h === html) return; box._h = html; box._wk = dkey(mon); box.innerHTML = html;
    $$(".trw-b", box).forEach((b) => (b.onclick = () => {
      haptic("sel"); setTrainOv(b.dataset.tk, !isTrainDay(b.dataset.tk)); save(); renderWeek(); updateToday();
      if (!reduced) { const g = $("svg", b); if (g) { g.classList.remove("hop"); void g.getBoundingClientRect(); g.classList.add("hop"); } } // гантелька подпрыгивает
    }));
    const r = $("#trw-r", box); if (r) r.onclick = trwReset;
  }
  function trwReset() { haptic("light"); $$("#t-trw .trw-b").forEach((b) => S.trainOv && delete S.trainOv[b.dataset.tk]); save(); renderWeek(); updateToday(); }
  function setMonthLabel(d) { const el = $("#wk-mt"); if (el) { const m = addDays(monday(d), 3); el.textContent = cap(MONN[m.getMonth()]) + " " + m.getFullYear(); } }
  function selectDay(k) {
    if (k === selDay) return;
    bulkClear();
    selDay = k; weekAnchor = fromKey(k);
    const w = $("#week"); const inWeek = w && $(`.day[data-k="${k}"]`, w);
    if (inWeek) { $$(".day", w).forEach((x) => x.classList.toggle("sel", x.dataset.k === k)); placePill(true); } else renderWeek();
    updateToday();
  }
  function renderWeek() {
    const w = $("#week"); if (!w) return;
    const sd = fromKey(selDay); if (!weekAnchor) weekAnchor = sd;
    const base = monday(weekAnchor), tk = todayKey(), now = new Date();
    let html = `<span class="pill" id="wpill"></span>`;
    for (let i = 0; i < 7; i++) {
      const d = addDays(base, i), k = dkey(d), fut = d > now && k !== tk, st = status(k);
      const tr = trainSet() && isTrainDay(k);
      html += `<button class="day ${k === tk ? "today" : ""} ${k === selDay ? "sel" : ""} ${st ? "has st-" + st : ""} ${tr ? "trd" : ""}" data-k="${k}" ${fut ? "disabled" : ""}><span class="wd">${WD[d.getDay()]}</span><span class="dn">${d.getDate()}</span><span class="mark">${tr ? icon("dumbbell") : ""}</span></button>`;
    }
    w.innerHTML = html; placePill(false); renderTrainWeek();
    w.onclick = (e) => { const b = e.target.closest(".day"); if (!b || b.disabled) return; haptic("sel"); selectDay(b.dataset.k); };
    let x0 = null;
    w.ontouchstart = (e) => { x0 = e.touches[0].clientX; };
    w.ontouchend = (e) => {
      if (x0 == null) return; const dx = e.changedTouches[0].clientX - x0; x0 = null;
      if (Math.abs(dx) < 50) return;
      const nb = addDays(base, dx < 0 ? 7 : -7); if (nb > new Date()) return;
      weekAnchor = nb; haptic("light");
      w.style.transition = "none"; w.style.opacity = "0"; w.style.transform = `translateX(${dx < 0 ? 20 : -20}px)`;
      renderWeek();
      requestAnimationFrame(() => { w.style.transition = "opacity .35s var(--ease), transform .5s var(--ease-out)"; w.style.opacity = "1"; w.style.transform = "none"; });
      setMonthLabel(nb);
      $("#wk-today").classList.toggle("show", selDay !== todayKey() || !$(`.day[data-k="${todayKey()}"]`, w));
    };
  }
  function placePill(anim) {
    const w = $("#week"), p = $("#wpill"); if (!w || !p) return;
    const sel = $(".day.sel", w);
    if (!sel) { p.style.opacity = "0"; return; }
    p.style.opacity = "1";
    if (!anim) p.style.transition = "none";
    p.style.width = sel.offsetWidth + "px"; p.style.transform = `translateX(${sel.offsetLeft}px)`;
    if (!anim) { void p.offsetWidth; p.style.transition = ""; }
  }

  // ---------- insight ----------
  const PRO_FOODS = ["Куриная грудка варёная", "Творог 5%", "Греческий йогурт", "Протеиновый коктейль (молочный)", "Яйцо варёное", "Тунец консервированный"];
  // любимые источники белка пользователя: что он сам часто ест
  function myProteinFoods() {
    const agg = {}, end = new Date();
    for (let i = 1; i <= 30; i++) dayEntries(dkey(addDays(end, -i))).forEach((e) => { if (!e.k || e.p < 8) return; const n = e.n.trim(); (agg[n] = agg[n] || { n, list: [] }).list.push(e); });
    return Object.values(agg).filter((x) => x.list.length >= 2).map((x) => {
      const L = x.list, avg = (f) => L.reduce((a, e) => a + e[f], 0) / L.length;
      return { n: x.n, g: avg("g"), q: L[0].q, p: avg("p"), k: avg("k"), dens: avg("p") / Math.max(1, avg("k")), times: L.length };
    }).filter((x) => x.dens >= 0.07).sort((a, b) => b.dens - a.dens);
  }
  // наблюдения по истории (без нейросети)
  function patternInsight() {
    const end = new Date(), days = [];
    for (let i = 1; i <= 28; i++) {
      const k = dkey(addDays(end, -i)), list = dayEntries(k), t = totals(k), nk = dayNorm(k);
      if (reviewDay(list, t.k, nk)) days.push({ d: fromKey(k), t, list, nk, np: normFor(k).p });
    }
    if (days.length < 7) return null;
    const we = days.filter((x) => x.d.getDay() === 0 || x.d.getDay() === 6), wd = days.filter((x) => x.d.getDay() > 0 && x.d.getDay() < 6);
    const avg = (arr, f) => arr.reduce((a, x) => a + f(x), 0) / Math.max(1, arr.length);
    const ratio = (x) => x.t.k / x.nk, mean = avg(days, ratio);
    if (!brkOn() && we.length >= 2 && wd.length >= 4) {
      const wr = avg(we, ratio), diff = avg(we, (x) => x.t.k) - avg(wd, (x) => x.t.k);
      if (diff >= 250 && wr > 1.1 && wr - avg(wd, ratio) > 0.1 && mean >= 0.9)
        return { ic: "cal", col: "cal", t: `По выходным на ${fmt(diff)} ккал больше`, x: "В выходные калорий больше нормы. Старайся держаться своей нормы." };
    }
    const proDays = days.map((x) => ({ ...x, status: proteinStatus(x.list, x.t.p, x.np * .95) })).filter((x) => x.status !== "unknown" && x.status !== "unset");
    const pClosed = proDays.filter((x) => x.status === "ready").length;
    if (proDays.length >= 4 && pClosed / proDays.length < 0.5) {
      const complete = proDays.filter((x) => !unknownMacroKcal(x.list));
      const withBf = complete.filter((x) => x.list.some((e) => e.meal === "breakfast")), noBf = complete.filter((x) => !x.list.some((e) => e.meal === "breakfast"));
      const tail = withBf.length >= 3 && noBf.length >= 3 && avg(withBf, (x) => x.t.p) - avg(noBf, (x) => x.t.p) > 15 ? ` В дни с завтраком белка у тебя в среднем на ${r0(avg(withBf, (x) => x.t.p) - avg(noBf, (x) => x.t.p))} г больше.` : " Проще всего добирать его за завтраком и на перекусе.";
      return { ic: "protein", col: "pro", t: `Белок закрыт в ${pClosed} из ${proDays.length} дней`, x: mean > 1.1 ? "Белка часто не хватает. Замени часть гарнира белковым." : `Белок важнее всего для результата, а его чаще всего не хватает.${tail}` };
    }
    const din = avg(days, (x) => x.list.filter((e) => e.meal === "dinner").reduce((a, e) => a + e.k, 0) / Math.max(1, x.t.k));
    if (din > 0.45) return { ic: "dinner", col: "cal", t: `${Math.round(din * 100)}% калорий на ужин`, x: "Большая часть еды у тебя вечером. Если днём бывает тяжело и тянет переесть, попробуй перенести часть ужина на обед." };
    const inN = days.filter((x) => Math.abs(x.t.k - x.nk) <= x.nk * 0.1).length;
    // 2.1.287: похвала «в норме» не рядом с подсказкой «Норму можно уточнить» / «Вес стоит» (там норма как раз не подходит, вместе читается как противоречие)
    const st_ = S.settings, tk_ = todayKey(), smartOn = (() => { try { return (!(st_.adaptSkip && st_.adaptSkip > tk_) && !!adaptInfo()) || (!(st_.platSkip && st_.platSkip > tk_) && !!platCard()); } catch (e) { return false; } })();
    if (!smartOn && inN / days.length >= 0.6) return { ic: "calok", key: "checkcarb", col: "carb", t: `${inN} из ${days.length} дней в норме`, x: "Отличная стабильность. Именно регулярность, а не идеальные дни, даёт результат." };
    return null;
  }
  // что съесть на оставшиеся калории: продукты, которые по белкам/жирам/углеводам ближе всего к тому, чего не хватает,
  // и одной порцией не выходят за остаток. Сначала то, что человек сам часто ест, потом проверенные продукты из базы.
  // Стандартный список для третьей строки подсказки (утверждён владельцем 26.11): только обычная полезная еда.
  // Часть берётся из базы FOODS по названию, остальное описано здесь (SUGX: название, ккал, Б, Ж, У на 100 г, порция в граммах); в поиск еды SUGX не попадает.
  const SUGX = [["Овсянка", 88, 3, 1.7, 15, 250], ["Рис бурый", 112, 2.6, 0.9, 23, 180], ["Киноа варёная", 120, 4.4, 1.9, 21, 180], ["Перловка варёная", 109, 3.1, 0.4, 22, 200], ["Пшённая каша", 90, 3, 0.7, 17, 220], ["Кускус варёный", 112, 3.8, 0.2, 23, 180], ["Картофель запечённый", 93, 2.5, 0.1, 21, 200], ["Батат запечённый", 90, 2, 0.2, 21, 200], ["Кукуруза варёная", 96, 3.4, 1.5, 21, 150], ["Макароны из твёрдых сортов", 150, 5.5, 0.9, 30, 180], ["Чечевица варёная", 116, 9, 0.4, 20, 180], ["Фасоль варёная", 127, 8.7, 0.5, 22, 150], ["Нут варёный", 164, 8.9, 2.6, 27, 150], ["Гороховая каша", 118, 8, 0.4, 21, 180], ["Зелёный горошек", 73, 5, 0.2, 13, 100], ["Хлеб цельнозерновой", 247, 13, 3.4, 41, 40], ["Хлебцы цельнозерновые", 310, 11, 2.5, 60, 20], ["Куриная грудка запечённая", 165, 31, 3.6, 0, 150], ["Куриное бедро без кожи", 177, 24, 8.5, 0, 150], ["Говядина постная отварная", 180, 28, 7, 0, 130], ["Телятина отварная", 131, 30.7, 0.9, 0, 150], ["Говяжья печень тушёная", 125, 20, 4, 3, 130], ["Куриные котлеты на пару", 140, 18, 5, 6, 150], ["Тефтели из индейки", 150, 17, 6, 7, 150], ["Кролик тушёный", 170, 21, 9, 0, 150], ["Курица тушёная с овощами", 105, 13, 3, 6, 250], ["Форель запечённая", 150, 21, 7, 0, 150], ["Треска запечённая", 90, 20, 0.8, 0, 180], ["Минтай", 80, 17.6, 1, 0, 180], ["Хек", 95, 18.5, 2.3, 0, 180], ["Судак запечённый", 97, 21, 1.3, 0, 180], ["Скумбрия запечённая", 190, 19, 12.5, 0, 130], ["Креветки варёные", 95, 19, 2, 0, 150], ["Кальмар варёный", 110, 18, 2.2, 2, 150], ["Мидии", 80, 12, 2, 3.5, 150], ["Омлет с овощами", 110, 7.5, 7.5, 3, 200], ["Йогурт натуральный", 60, 4, 2.5, 5, 200], ["Айран", 40, 2.8, 1.5, 3.5, 250], ["Сыр адыгейский", 240, 18.5, 14, 0, 60], ["Моцарелла", 240, 18, 18, 1, 60], ["Мандарин", 40, 0.8, 0.2, 8.5, 150], ["Киви", 48, 1, 0.5, 10, 150], ["Грейпфрут", 35, 0.7, 0.2, 6.5, 200], ["Персик", 45, 0.9, 0.1, 9.5, 150], ["Абрикос", 44, 0.9, 0.1, 9, 150], ["Слива", 46, 0.8, 0.3, 9.6, 150], ["Клубника", 36, 0.8, 0.4, 7, 200], ["Черешня", 52, 1.1, 0.4, 10.6, 150], ["Малина", 46, 0.8, 0.5, 8.3, 150], ["Черника", 44, 1.1, 0.6, 7.6, 150], ["Ягоды", 45, 0.9, 0.4, 9, 150], ["Ананас", 52, 0.4, 0.2, 11.5, 150], ["Манго", 65, 0.5, 0.3, 15, 150], ["Инжир", 54, 0.7, 0.2, 12, 100], ["Чернослив", 231, 2.3, 0.7, 57, 40], ["Морковь", 35, 1.3, 0.1, 7, 100], ["Капуста тушёная", 75, 2, 3.3, 9.6, 200], ["Овощи на пару", 45, 2.5, 0.4, 8, 250], ["Тыква запечённая", 40, 1.2, 0.3, 8, 200], ["Свёкла варёная", 49, 1.8, 0, 10.8, 150], ["Цветная капуста", 30, 2.5, 0.3, 4.2, 200], ["Кабачки тушёные", 40, 1.2, 1.8, 5, 200], ["Баклажаны запечённые", 45, 1.2, 1.5, 6, 200], ["Стручковая фасоль", 35, 2, 0.2, 6, 150], ["Шпинат", 23, 2.9, 0.4, 2, 100], ["Перец болгарский", 27, 1.3, 0, 5.3, 150], ["Салат из капусты и моркови", 60, 1.5, 3, 7, 150], ["Овощное рагу", 70, 2, 3, 9, 250], ["Кешью", 600, 18.5, 48.5, 22.5, 30], ["Фундук", 650, 15, 61, 9.4, 30], ["Арахис", 570, 26, 46, 10, 30], ["Семена тыквы", 556, 24.5, 46, 4.7, 25], ["Чечевичный суп", 65, 4, 1.5, 9, 300], ["Овощной суп", 35, 1.2, 1, 5.5, 300], ["Уха", 46, 4, 1.5, 4, 300], ["Гороховый суп", 70, 4.5, 2, 9.5, 300], ["Суп с фрикадельками", 55, 4, 2.5, 4.5, 300], ["Рыба с овощами на пару", 95, 13, 2.5, 5, 250], ["Курица с рисом", 150, 11, 4, 18, 300], ["Гречка с курицей", 140, 11, 3.5, 16, 300], ["Творожная запеканка без сахара", 160, 15, 6, 11, 150], ["Салат с тунцом", 95, 9, 4, 5, 200], ["Салат с курицей", 110, 11, 5, 5, 200], ["Лобио", 100, 6, 3, 13, 200]];
  const SUG = ["Рис варёный", "Гречка варёная", "Булгур варёный", "Картофель варёный", "Макароны варёные", "Хлеб чёрный", "Лаваш", "Куриная грудка варёная", "Индейка", "Лосось", "Тунец консервированный", "Яйцо варёное", "Яичные белки", "Творог 5%", "Творог 0%", "Греческий йогурт", "Йогурт протеиновый", "Молоко 2,5%", "Кефир 1%", "Сыр твёрдый", "Ряженка", "Сыр брынза", "Банан", "Яблоко", "Апельсин", "Виноград", "Хурма", "Гранат", "Финики", "Изюм", "Огурцы и помидоры", "Груша", "Арбуз", "Дыня", "Курага", "Авокадо", "Брокколи", "Грецкие орехи", "Миндаль", "Фисташки", "Борщ", "Голубцы", "Куриный суп", "Овсянка", "Рис бурый", "Киноа варёная", "Перловка варёная", "Пшённая каша", "Кускус варёный", "Картофель запечённый", "Батат запечённый", "Кукуруза варёная", "Макароны из твёрдых сортов", "Чечевица варёная", "Фасоль варёная", "Нут варёный", "Гороховая каша", "Зелёный горошек", "Хлеб цельнозерновой", "Хлебцы цельнозерновые", "Куриная грудка запечённая", "Куриное бедро без кожи", "Говядина постная отварная", "Телятина отварная", "Говяжья печень тушёная", "Куриные котлеты на пару", "Тефтели из индейки", "Кролик тушёный", "Курица тушёная с овощами", "Форель запечённая", "Треска запечённая", "Минтай", "Хек", "Судак запечённый", "Скумбрия запечённая", "Креветки варёные", "Кальмар варёный", "Мидии", "Омлет с овощами", "Йогурт натуральный", "Айран", "Сыр адыгейский", "Моцарелла", "Мандарин", "Киви", "Грейпфрут", "Персик", "Абрикос", "Слива", "Клубника", "Черешня", "Малина", "Черника", "Ягоды", "Ананас", "Манго", "Инжир", "Чернослив", "Морковь", "Капуста тушёная", "Овощи на пару", "Тыква запечённая", "Свёкла варёная", "Цветная капуста", "Кабачки тушёные", "Баклажаны запечённые", "Стручковая фасоль", "Шпинат", "Перец болгарский", "Салат из капусты и моркови", "Овощное рагу", "Кешью", "Фундук", "Арахис", "Семена тыквы", "Чечевичный суп", "Овощной суп", "Уха", "Гороховый суп", "Суп с фрикадельками", "Рыба с овощами на пару", "Курица с рисом", "Гречка с курицей", "Творожная запеканка без сахара", "Салат с тунцом", "Салат с курицей"];
  const MEALY = ["Рис варёный", "Гречка варёная", "Булгур варёный", "Картофель варёный", "Макароны варёные", "Хлеб чёрный", "Лаваш", "Борщ", "Голубцы", "Куриный суп", "Овсянка", "Рис бурый", "Киноа варёная", "Перловка варёная", "Пшённая каша", "Кускус варёный", "Картофель запечённый", "Батат запечённый", "Кукуруза варёная", "Макароны из твёрдых сортов", "Чечевица варёная", "Фасоль варёная", "Нут варёный", "Гороховая каша", "Хлеб цельнозерновой", "Курица тушёная с овощами", "Овощное рагу", "Чечевичный суп", "Овощной суп", "Уха", "Гороховый суп", "Суп с фрикадельками", "Рыба с овощами на пару", "Курица с рисом", "Гречка с курицей"]; // гарниры, хлеб, супы и блюда: не для лёгкого вечернего перекуса
  const RARE = ["Кальмар варёный", "Мидии", "Креветки варёные", "Говяжья печень тушёная", "Кролик тушёный", "Телятина отварная", "Судак запечённый", "Хек", "Скумбрия запечённая", "Киноа варёная", "Кускус варёный", "Батат запечённый", "Нут варёный", "Гороховая каша", "Перловка варёная", "Инжир", "Манго", "Авокадо", "Шпинат", "Семена тыквы", "Айран", "Сыр адыгейский", "Рыба с овощами на пару", "Яичные белки"];
  const MEALY_RE = /гречк|гречнев|рис(?![а-яё])|рисов|макарон|спагетти|паст[аы](?![а-яё])|лапш|картоф|картошк|каш[аи](?![а-яё])|овсян|булгур|перлов|кускус|плов|суп(?![а-яё])|борщ|бульон|хлеб|лаваш|лепёшк|лепешк|манты|пельмен|голубц|рагу|buckwheat|\brice\b|pasta|noodle|potato|porridge|oat|bread|soup|pilaf|stew|guruch|grechka|palov|non\b|sho.rva/i; // то же для своей еды: «Гречка с курицей» это ужин, а не перекус
  const sugFood = (n) => { const f = (window.FOODS || []).find((x) => x.n === n); if (f) return f; const x = SUGX.find((y) => y[0] === n); return x ? { n, k: x[1], p: x[2], f: x[3], c: x[4], g: x[5] } : null; };
  // Что не советуем в подсказке «что съесть» (записывать можно, советовать сами не будем). Три проверки, чтобы не зависеть от названия:
  // 1) категория: её ставит Nomi AI при распознавании фото и текста («Наполеон» на фото придёт как сладкое), иначе слова в названии;
  // 2) слова в названии: чипсы, бургеры, газировка, «3 в 1» и т. п. на четырёх языках;
  // 3) цифры: напиток с калориями почти без белка (сахар) и плотная еда почти без белка (сахар и жир: торт, печенье, чипсы, масло).
  const JUNK_RE = /синнабон|сникерс|твикс|баунти|кит ?кат|орео|милки ?вей|чупа|киндер|принглс|лейс|doritos|pringles|oreo|snickers|twix|kit ?kat|cinnabon|bounty|kinder|haribo|skittles|m&m|колбас|сосиск|сардельк|салями|сервелат|бекон|ветчин|копч[её]н|sausage|salami|bacon|\bham\b|kolbasa|sosiska|шұжық|чипс|сухарик|кириешк|попкорн|снэк|снек|крекер|бургер|гамбургер|чизбургер|пицц|хот-?дог|шаурм|шаверм|донер|наггетс|фри(?![а-яё])|(?<![а-яё])кола(?![а-яё])|кока|пепси|фант[аы](?![а-яё])|спрайт|газиров|лимонад|энергетик|сладк(ий|ая|ое) (чай|кофе|напит)|3\s*в\s*1|три в одном|сироп|варень|джем|нутелл|круассан|пончик|булочк|слойк|эклер|наполеон|тирамису|чизкейк|пирог|кекс|маффин|пряник|сушк[аи](?![а-яё])|баранк|карамел|леденц|щербет|рахат|лукум|chips|crisps|popcorn|cracker|burger|pizza|hot ?dog|shawarma|doner|kebab wrap|nugget|fries|\bcola\b|coke|pepsi|fanta|sprite|soda|lemonade|energy drink|3 ?in ?1|syrup|\bjam\b|nutella|croissant|muffin|pastry|\bpie\b|\bbun\b|tiramisu|lollipop|chipsi|gazlangan|gazli|limonad|energetik|murabbo|somsa shirin|пирожок|чебурек|беляш|хворост/i;
  const DRINK_RE = /(?<![а-яё])чай|кофе|(?<![а-яё])сок(?![а-яё])|напит|компот|морс|кисель|какао|смузи|juice|tea\b|coffee|drink|sharbat|ichimlik|сусын|шырын/i;
  function junkFood(n, cats, x) {
    const cs = (cats || []).filter(Boolean), ct = catOf(n, cs[0]);
    if (cs.includes("sweet") || cs.includes("fast") || ct === "sweet" || ct === "fast" || JUNK_RE.test(n) || CAT_RULES.some(([c, re]) => (c === "sweet" || c === "fast") && re.test(n))) return true; // слова сладкого и фастфуда проверяем напрямую: «овсяное печенье» по общему правилу считалось крупой
    if (!(x && x.k > 0)) return false;
    const pShare = (x.p * 4) / x.k; // доля калорий из белка
    if ((ct === "drink" || cs.includes("drink") || DRINK_RE.test(n)) && x.k > 15 && pShare < 0.12) return true; // сладкий напиток (молочные и протеиновые проходят)
    if (ct !== "fruit" && ct !== "nut" && x.k >= 250 && pShare < 0.08) return true; // плотно и почти без белка: сахар и жир
    if (ct === "nut" && pShare < 0.04) return true; // «масло» в этой категории
    return false;
  }
  // Что МОЖНО советовать из своей еды. Правило «только проверенное»: неизвестное не советуем вовсе, поэтому случайная вредная еда пройти не может.
  // 1) явно вредное (junkFood) отсекается всегда, даже с отметкой «можно»;
  // 2) отметка Nomi AI при распознавании фото и текста (e.ok: 1 можно, 0 нельзя): нейросеть знает блюда любых кухонь;
  // 3) без отметки (ручной ввод, штрихкод, старые записи): только если название из списка обычной еды GOOD_RE.
  const GOOD_RE = /изюм|кичири|кукуруз|горош|миди[ия]|черешн|вишн|ананас|манго|инжир|фундук|лобио|нектарин|помело|смородин|ежевик|гречк|гречнев|рис(?![а-яё])|рисов|овсян|геркулес|каш[аи](?![а-яё])|булгур|киноа|перлов|пшён|пшен|кускус|полб|макарон|спагетти|паст[аы](?![а-яё])|лапш|картоф|картошк|батат|кури|цыпл|индейк|индюш|говядин|телятин|баранин|кролик|печень|мяс[оа](?![а-яё])|фарш|котлет|тефтел|фрикадел|гуляш|рыб[аы](?![а-яё])|лосос|сёмг|семг|форел|тунец|тунц|треск|минтай|хек|судак|скумбри|сельд|кревет|кальмар|морепродукт|яйц|яичн|омлет|глазунь|творог|творож|йогурт|кефир|ряженк|катык|сузьм|айран|молок|сыр(?![а-яё])|брынз|моцарелл|банан|яблок|груш|апельсин|мандарин|грейпфрут|киви|виноград|хурм|гранат|персик|абрикос|слив[аы](?![а-яё])|ягод|клубник|малин|черник|арбуз|дын[яи](?![а-яё])|финик|курага|чернослив|авокадо|овощ|салат|огур|помидор|томат|капуст|брокколи|морков|свёкл|свекл|перец|кабач|баклажан|тыкв|шпинат|зелень|ачичук|фасол|чечевиц|нут(?![а-яё])|горох|маш(?![а-яё])|бобы|соя|тофу|хумус|орех|миндал|фисташ|кешью|арахис|семечк|хлеб|лаваш|лепёшк|лепешк|хлебц|суп(?![а-яё])|бульон|борщ|шурп|мастав|щи(?![а-яё])|уха(?![а-яё])|плов|димлам|долм|голубц|нарын|лагман|манты|рагу|тушён|тушен|запеканк|протеин|buckwheat|\brice\b|oat|porridge|bulgur|quinoa|pasta|noodle|potato|chicken|turkey|beef|lamb|\bmeat|fish|salmon|tuna|cod\b|shrimp|\begg|omelet|cottage|yogurt|yoghurt|kefir|\bmilk|cheese|banana|apple|pear|orange|grape|berr|melon|peach|avocado|vegetable|salad|cucumber|tomato|cabbage|broccoli|carrot|bean|lentil|chickpea|\bpea|tofu|hummus|\bnut|almond|pistachio|bread|soup|broth|stew|pilaf|protein|guruch|grechka|suli|tovuq|go.sht|baliq|tuxum|tvorog|qatiq|\bsut\b|olma|banan|sabzavot|salat|non\b|sho.rva|palov|күріш|қарақұмық|сұлы|тауық|балық|жұмыртқа|сүзбе|айран|алма|көкөніс|нан(?![а-яё])|сорпа|палау/i;
  const BAD_EXTRA = /жарен(ая|ый|ое|ые|ой) карто|карто\S* жарен|оливье|майонез|под шубой|во фритюре|фритюр|в кляре|в панировке|в тесте|драник|оладь|блин|сырник|сырок|глазирован|творожн\S* масс|самс|чебурек|беляш|пирож|бутерброд|сэндвич|сендвич|молочн\S* коктейл|милкшейк|(?<![а-яё])сок(?![а-яё])|нектар|быстрого приготовления|доширак|роллтон|биг ?ланч|kfc|кфс|макдон|биг ?мак|крылышк|стрипс|банановый хлеб|пудинг|буррито|тако(?![а-яё])|начос|кесадиль|джерки|сладк|в шоколаде|в глазури|в сахаре|с сахаром|со сгущ|с вареньем|с мёдом|с медом|алкогол|пиво|вино(?![а-яё])|водк|коньяк|виски|deep.?fried|fried chicken|fried potato|\bwings\b|mayo|sandwich|milkshake|juice|nectar|instant|mcdonald|big mac|mc[a-z]{4,}|banana bread|pudding|burrito|\btaco|nachos|quesadilla|jerky|sweet(?!\s*(potato|corn))|sugar|glazed|frosted|beer|wine|vodka|whisk|somsa|shirin|qandli|тәтті/i;
  function goodFood(n, L, x) {
    if (junkFood(n, (L || []).map((e) => e.cat), x) || BAD_EXTRA.test(n)) return false;
    const oks = (L || []).map((e) => e.ok);
    if (oks.includes(0)) return false;
    if (oks.includes(1)) return true;
    return GOOD_RE.test(n);
  }
  // кандидаты для подсказки «что съесть»: свои частые продукты за 30 дней (проверенные goodFood) и стандартный список SUG; цифры на 100 г, g = обычная порция
  function sugCands(snack, ex) {
    const cand = [];
    const seen = new Set();
    // свои частые продукты за 30 дней (с граммами)
    const agg = {}, end = new Date();
    for (let i = 0; i <= 30; i++) dayEntries(dkey(addDays(end, -i))).forEach((e) => { if (!(e.g > 0) || !(e.k > 0)) return; const n = e.n.trim().replace(/\s+/g, " "), key = nameKey(n); (agg[key] = agg[key] || []).push(e); }); // «минтай»/«Минтай», «Грудка куриная отварная»/«Куриная грудка варёная» это один продукт
    Object.values(agg).forEach((L) => { const n = nameOf(L), ct = catOf(n, L[0].cat); if (L.length < 2 || (snack && (["grain", "bread", "dish", "soup", "dough"].includes(ct) || MEALY_RE.test(n)))) return; const g = L.reduce((a, e) => a + e.g, 0) / L.length, per = (f) => L.reduce((a, e) => a + (e[f] * 100) / e.g, 0) / L.length, x = { n, own: 1, g, k: per("k"), p: per("p"), f: per("f"), c: per("c") };
      if (ex && /банан|финик|курага|изюм|виноград|хурм|черносли|инжир|манго|сухофрукт|banana|dates?(?![a-z])|raisin|grape|mango|banan|xurmo|uzum|mayiz|qurma/i.test(n)) return; // после сладкого без сладких фруктов
      if (!goodFood(n, L, x)) return; // советуем только то, что точно знаем как обычную еду; вредное и непонятное не советуем, даже если человек ест это каждый день
      x.cat = ct; cand.push(x); seen.add(n.toLowerCase()); });
    SUG.forEach((n) => { if ((snack && MEALY.includes(n)) || (ex && ex.includes(n))) return; const f = sugFood(n); if (f && !seen.has(n.toLowerCase())) cand.push({ n, own: 0, g: f.g, k: f.k, p: f.p, f: f.f, c: f.c }); });
    return cand;
  }
  // 2.1.433 (владелец: «Хлеб пшеничный» и «Белый хлеб» рядом в подсказке): одинаковыми считаем и блюда с общим существительным в названии, а не только с общим первым словом;
  // прилагательные («варёный», «белый», boiled…) не считаются, иначе «Рис варёный» и «Картофель варёный» стали бы одним блюдом
  const SUG_ADJ = /(ый|ий|ой|ая|яя|ое|ее|ые|ие|ого|его|ен|ён|ан)$|^(boiled|baked|fried|grilled|fresh|white|whole|low|fat|lean|steamed|cooked|raw|plain|greek|wheat|brown|natural|skim|light|with|and)$/;
  const sugNouns = (n) => String(n).toLowerCase().replace(/ё/g, "е").replace(/[^a-zа-яәіңғүұқөһўқғҳ\s-]/g, " ").split(/[\s-]+/).filter((w) => w.length >= 3 && !SUG_ADJ.test(w)).map((w) => w.slice(0, 4));
  const sugNoun = (a, b) => { const B = new Set(sugNouns(b)); return sugNouns(a).some((w) => B.has(w)); };
  function suggestFoods(kL, pL, fL, cL, late, snack, ex, minK = 40, mp = 0) {
    pL = Math.max(0, pL); fL = Math.max(0, fL); cL = Math.max(0, cL);
    const tot = pL * 4 + fL * 9 + cL * 4; if (kL < 120 || tot < 60) return [];
    const want = [pL * 4 / tot, fL * 9 / tot, cL * 4 / tot];
    const cand = sugCands(snack, ex);
    const out = [];
    cand.forEach((x) => {
      if (!(x.k > 0)) return;
      let g = x.g; const cap = (kL * 0.9 * 100) / x.k; if (g > cap) g = cap;
      g = g >= 100 ? Math.round(g / 10) * 10 : Math.round(g / 5) * 5; if (g < Math.min(x.g * 0.5, 40) || g < 15) return;
      const P = (x.p * g) / 100, F = (x.f * g) / 100, C = (x.c * g) / 100, K = (x.k * g) / 100; if (K < minK) return;
      if (mp && (P * 4) / K < mp) return; // в подсказке «Добери белка» только то, где белка заметно много (не «овсянка с бананом» и не плов)
      // жирное не советуем (владелец: «жиры никто не любит перебирать»): порция не должна заметно выводить жиры за остаток дня,
      // а блюда, гарниры и супы, где больше 40% калорий из жира (плов, жареное, салат в масле), не советуем вовсе; рыба, яйца, орехи, молочное решаются остатком жиров
      if (F > fL + 6) return;
      if (["dish", "soup", "dough", "grain", "bread", "veg", "fast"].includes(catOf(x.n, x.cat)) && (x.f * 9) / x.k > 0.4) return;
      const e = P * 4 + F * 9 + C * 4 || 1, has = [P * 4 / e, F * 9 / e, C * 4 / e];
      const over = Math.max(0, P - pL - 5) * 4 + Math.max(0, F - fL - 3) * 9 + Math.max(0, C - cL - 8) * 4;
      const dist = Math.abs(has[0] - want[0]) + Math.abs(has[1] - want[1]) + Math.abs(has[2] - want[2]);
      // своё в приоритете, если подходит по составу; слишком маленькая порция относительно остатка чуть хуже
      let sc = dist + (over / K) * 2 - (x.own && dist < 0.6 ? 0.3 : 0) + 0.25 * Math.max(0, 1 - K / Math.min(kL, 450));
      if (late && K > 350) sc += 0.3;
      if (!x.own && RARE.includes(x.n)) sc += 0.15; // из стандартного списка сначала самая привычная еда
      out.push({ n: x.n, g, k: Math.round(K), sc, own: x.own, P, F, C });
    });
    out.sort((a, b) => a.sc - b.sc);
    // примеры только из своего: нужно хотя бы 2 своих подходящих продукта; третьим может быть продукт из базы
    const ok = out.filter((x) => x.sc < 0.9), mine = ok.filter((x) => x.own);
    if (mine.length < 2) return [];
    // одна и та же основа рядом выглядит как повтор: «Творог» и «Творог 5%», «Овсянка» и «Овсяная каша на молоке», «Гречка» и «Гречневая каша»
    const w1 = (n) => n.toLowerCase().replace(/ё/g, "е").split(/\s+/)[0], same = (a, b) => { const x = w1(a), y = w1(b), L = Math.min(4, x.length, y.length); return (L >= 3 ? x.slice(0, L) === y.slice(0, L) : x === y) || sugNoun(a, b); };
    const m2 = mine.find((x) => x !== mine[0] && !same(x.n, mine[0].n));
    if (!m2) return [];
    const top = [mine[0], m2], pool = ok.filter((x) => !top.includes(x) && !top.some((y) => same(y.n, x.n)));
    // третий продукт: среди почти одинаково подходящих берём разный в разные дни, иначе каждый вечер один и тот же
    let rest = pool[0];
    if (rest && !rest.own) { const near = pool.filter((x) => !x.own && x.sc <= rest.sc + 0.12).slice(0, 5), d = new Date(); rest = near[(d.getDate() + d.getMonth() * 31) % near.length]; }
    return (rest ? top.concat(rest) : top).sort((a, b) => a.sc - b.sc);
  }
  // набор на весь остаток (набор массы, вечер, владелец: «800 ккал, а мне советуют 100 г гречки»): 2–3 продукта, вместе примерно на остаток калорий.
  // Порции считаются под то, чего не хватает: белок (если нужен) + основной гарнир + третий продукт для разнообразия; жиры не выше остатка + 6 г.
  function suggestMeal(kL, pL, fL, cL, late, ex) {
    pL = Math.max(0, pL); cL = Math.max(0, cL); if (!(kL >= 250)) return [];
    let fB = Math.max(0, fL) + 6;
    const w1 = (n) => n.toLowerCase().replace(/ё/g, "е").split(/\s+/)[0], same = (a, b) => { const x = w1(a), y = w1(b), L = Math.min(4, x.length, y.length); return (L >= 3 ? x.slice(0, L) === y.slice(0, L) : x === y) || sugNoun(a, b); };
    const rd = (g) => (g >= 100 ? Math.round(g / 10) * 10 : Math.round(g / 5) * 5);
    const heavy = (x) => ["dish", "soup", "dough", "grain", "bread", "veg", "fast"].includes(x.ct) && (x.f * 9) / x.k > 0.4;
    const C = sugCands(false, ex).map((x) => ({ ...x, ct: catOf(x.n, x.cat) })).filter((x) => x.k > 20 && x.g > 0 && !heavy(x) && !["drink", "shaker", "sweet", "fast", "veg", "soup"].includes(x.ct));
    C.forEach((x) => { x.ps = (x.p * 4) / x.k; x.cs = (x.c * 4) / x.k; x.fs = (x.f * 9) / x.k; x.pr = (x.own ? 0 : 0.3) + (RARE.includes(x.n) ? 0.25 : 0); });
    const d = new Date(), day = d.getDate() + d.getMonth() * 31;
    // среди почти одинаково подходящих берём разное в разные дни
    const pick = (L, sc) => { const r = L.map((x) => ({ x, v: sc(x) })).filter((y) => isFinite(y.v)).sort((a, b) => a.v - b.v); if (!r.length) return null; const near = r.filter((y) => y.v <= r[0].v + 0.1).slice(0, 4); return near[day % near.length].x; };
    const out = [], used = (x) => out.some((y) => same(y.n, x.n));
    const pCap = (x) => (x.ps > 0.3 ? (Math.max(0, pL + 15 - out.reduce((a, y) => a + y.P, 0)) * 100) / Math.max(0.1, x.p) : Infinity); // белка не больше нужного + 15 г
    const put = (x, g) => { g = rd(g); const it = { n: x.n, g, k: Math.round((x.k * g) / 100), P: (x.p * g) / 100, F: (x.f * g) / 100, C: (x.c * g) / 100, own: x.own, x }; out.push(it); fB -= it.F; return it; };
    let R = kL * 0.97;
    // 1) белок, если его заметно не хватает: порция под недостающий белок
    if (pL >= 15) {
      const P = pick(C.filter((x) => x.ps >= 0.4 && ["meat", "fish", "egg", "milk"].includes(x.ct)), (x) => { const g = Math.min(Math.max((pL * 100) / x.p, x.g * 0.6), x.g * 2, 300); return (x.f * g) / 100 > fB * 0.6 ? Infinity : x.pr + x.fs + (x.ct === "milk" ? 0.4 : 0); }); // на ужин белок лучше из мяса, рыбы, яиц; творог и йогурт, если их нет
      if (P) { const g = Math.min(Math.max((pL * 100) / P.p, P.g * 0.5), P.g * 2, 300, (R * 0.55 * 100) / P.k, ((pL + 15) * 100) / Math.max(1, P.p)); if (g >= Math.min(P.g * 0.4, 60)) { put(P, g); R -= out[out.length - 1].k; } }
    }
    // 2) основной гарнир: углеводы почти без жира, на него приходится большая часть остатка
    const baseOk = (x) => x.cs >= 0.6 && ["grain", "bread"].includes(x.ct) && !used(x);
    const third = kL >= 500 || !out.length;
    const tight = fB < 20; // жиров почти не осталось: гарнир и третий продукт самые нежирные (рис, гречка, фрукты), иначе порция упрётся в жиры
    if (cL < 30 && pL < 15) return []; // добирать нечем, кроме жиров: обычный список
    // ужин: крупы «для завтрака» (овсянка, каша на молоке, мюсли) и сухофрукты в конце списка
    const MORN = /овсян|овсяная|геркулес|мюсли|гранол|хлопь|на молоке|oat|muesli|granola|cereal|suli|jo‘xori/i, DRY = /финик|изюм|курага|чернослив|инжир|сухофрукт|date|raisin|prune|mayiz|qurma|turshak/i;
    const B = cL >= 30 ? pick(C.filter(baseOk), (x) => x.pr + x.fs * (tight ? 4 : 1) + (x.ct === "bread" ? 0.15 : 0) + (MORN.test(x.n) ? 0.5 : 0)) : null; // углеводы закрыты: без гарнира
    // 3) третий продукт: фрукт, молочное или хлеб (другой основы), обычная порция, не больше трети остатка
    let X = null;
    if (third) X = pick(C.filter((x) => x !== B && !used(x) && !(B && same(B.n, x.n)) && (pL >= 15 || x.ps <= 0.3) && (cL >= 30 ? ["fruit", "milk", "bread", "grain", "nut", "egg"] : ["milk", "egg", "meat", "fish"]).includes(x.ct) && (x.ct !== "nut" || fB > 12) && (x.ct !== "grain" || !B)), (x) => x.pr + ({ milk: 0, bread: 0.05, egg: 0.1, fruit: 0.35, nut: 0.45, grain: 0.5 }[x.ct] || 0.3) + (pL < 15 && x.ps > 0.4 ? 0.3 : 0) + (tight ? x.fs * 2 : 0) + (DRY.test(x.n) || MORN.test(x.n) ? 0.4 : 0) + (out.some((y) => y.x.ct === x.ct) ? 0.6 : 0) + (x.ps >= 0.4 && out.some((y) => y.x.ps >= 0.4) ? 0.6 : 0));
    const fruitMax = (x) => (x.ct === "fruit" ? Math.min(x.g, 200) : x.fs > 0.5 ? x.g : Infinity); // фрукт и жирное (сыр, орехи) не больше одной обычной порции
    let gX = 0; if (X) { gX = Math.min(X.g, (R * 0.35 * 100) / X.k); if ((X.f * gX) / 100 > fB * 0.5) gX = (fB * 0.5 * 100) / Math.max(0.1, X.f); if (gX < Math.min(X.g * 0.5, 40)) X = null; }
    if (B) {
      const rB = R - (X ? (X.k * gX) / 100 : 0);
      let gB = Math.min(Math.max((rB * 100) / B.k, B.g * 0.5), B.g * (B.ct === "bread" ? 2.5 : 1.7), B.ct === "bread" ? 150 : 320); // 2.1.286: гарнир не больше обычной большой тарелки («рис 400 г» выглядел странно)
      const fX = X ? (X.f * gX) / 100 : 0; // жиры третьего продукта оставляем ему
      if ((B.f * gB) / 100 > fB - fX) gB = (Math.max(0, fB - fX) * 100) / Math.max(0.1, B.f);
      if (gB >= B.g * 0.5) { put(B, gB); R -= out[out.length - 1].k; }
    }
    if (X) { // если гарнир упёрся в разумную порцию, третий продукт можно чуть больше (до двух обычных порций)
      const g = Math.min(Math.max(gX, (R * 100) / X.k), X.g * 2, X.ct === "nut" ? 40 : X.ct === "milk" ? 300 : 400, (Math.max(0, fB) * 100) / Math.max(0.1, X.f), pCap(X), fruitMax(X));
      if (g >= (X.ct === "nut" ? 15 : X.g * 0.5)) put(X, g); // меньше половины обычной порции не советуем (выглядит странно: «творог 40 г»)
    }
    // всё ещё заметно меньше остатка и продуктов меньше трёх: добавляем ещё один нежирный (хлеб, фрукт, молочное другой основы)
    for (let yi = 0; yi < 2; yi++) if (out.length < 3 && R > 120) {
      const Y = pick(C.filter((x) => !used(x) && pCap(x) > x.g * 0.5 && (cL >= 30 ? ["bread", "fruit", "milk", "grain"] : ["milk", "egg", "meat", "fish"]).includes(x.ct) && x.fs < 0.35 && (pL >= 15 || x.ps < 0.4)), (x) => x.pr + x.fs * (tight ? 3 : 1) + ({ bread: 0, milk: 0.05, fruit: 0.35, grain: 0.3 }[x.ct] || 0.3) + (out.some((y) => y.x.ct === x.ct) ? 0.5 : 0) + (DRY.test(x.n) || MORN.test(x.n) ? 0.4 : 0));
      if (Y) { const g = Math.min((R * 100) / Y.k, Y.g * 2, Y.ct === "bread" ? 120 : Y.ct === "milk" ? 300 : 400, (Math.max(0, fB) * 100) / Math.max(0.1, Y.f), pCap(Y), fruitMax(Y)); if (g >= Y.g * 0.5) { put(Y, g); R -= out[out.length - 1].k; } }
    }
    // не больше остатка: если минимальные порции перебрали, уменьшаем самый калорийный продукт
    for (let i = 0; i < 3; i++) {
      const sum = out.reduce((a, x) => a + x.k, 0); if (sum <= kL * 1.03) break;
      const big = out.reduce((a, x) => (x.k > a.k ? x : a), out[0]), g = rd(Math.max(big.x.g * 0.4, big.g - ((sum - kL) * 100) / big.x.k));
      Object.assign(big, { g, k: Math.round((big.x.k * g) / 100), P: (big.x.p * g) / 100, F: (big.x.f * g) / 100, C: (big.x.c * g) / 100 });
    }
    // жиры после округления порций: не больше остатка + 6 г (уменьшаем самый жирный)
    const fMax = Math.max(0, fL) + 6;
    for (let i = 0; i < 3; i++) {
      const sf = out.reduce((a, x) => a + x.F, 0); if (sf <= fMax) break;
      const fat = out.reduce((a, x) => (x.F > a.F ? x : a), out[0]), g = Math.floor(Math.max(0, fat.g - ((sf - fMax) * 100) / Math.max(0.1, fat.x.f) - 5) / 5) * 5;
      Object.assign(fat, { g, k: Math.round((fat.x.k * g) / 100), P: (fat.x.p * g) / 100, F: (fat.x.f * g) / 100, C: (fat.x.c * g) / 100 });
    }
    // порядок как в обычном ужине: сначала мясо/рыба и гарнир, потом хлеб, молочное, фрукт
    const RK = { meat: 0, fish: 0, egg: 1, grain: 2, dish: 2, bread: 3, milk: 4, fruit: 5, nut: 6 };
    const rk = (x) => (x.x.ps >= 0.4 && x.x.ct !== "fruit" ? 0 : RK[x.x.ct] ?? 3); // белковое (мясо, рыба, творог) первым
    const ok = out.filter((x) => x.g >= 15 && x.k >= 30).sort((a, b) => rk(a) - rk(b));
    return ok.length >= 2 && ok.reduce((a, x) => a + x.k, 0) <= kL * 1.05 && ok.reduce((a, x) => a + x.F, 0) <= fMax + 0.01 ? ok : [];
  }
  // для тестов: что из стандартного списка подошло бы при таком остатке (те же правила порции и жиров, что в suggestFoods)
  function suggestBase(kL, pL, fL, cL) {
    return SUG.map(sugFood).filter(Boolean).map((x) => { let g = x.g; const cap = (kL * 0.9 * 100) / x.k; if (g > cap) g = cap; g = g >= 100 ? Math.round(g / 10) * 10 : Math.round(g / 5) * 5;
      const F = (x.f * g) / 100, K = (x.k * g) / 100; if (g < 15 || F > fL + 6 || (["dish", "soup", "dough", "grain", "bread", "veg", "fast"].includes(catOf(x.n, x.cat)) && (x.f * 9) / x.k > 0.4)) return null; return { n: x.n, g, F, K }; }).filter(Boolean);
  }
  const sugHTML = (L, meal) => L.length ? `<div class="sug">${L.map((x) => `<div class="sug-r"><span class="sug-n">${esc(x.n)}</span><span class="sug-v">${fmt(x.g)} г · ${fmt(x.k)} ккал</span></div>`).join("")}${meal ? `<div class="sug-r sug-t"><span class="sug-n">Вместе около ${fmt(Math.round(L.reduce((a, x) => a + x.k, 0) / 10) * 10)} ккал</span></div>` : ""}</div>` : "";
  let lastMeal = false, lastSug = []; // для тестов: что предложено в последней подсказке
  function insightHTML(t, nm, isToday) {
    lastSug = []; lastMeal = false;
    const h = demoEve() ? 20 : new Date().getHours(), kLeft = nm.k - t.k, pLeft = nm.p - t.p, fLeft = nm.f - t.f, cLeft = nm.c - t.c; // демо «ужин»: всегда как в 20:00
    let sug = [];
    const wb = weekBalance(selDay);
    let ic = "bulb", col = "cal", title = "", text = "";
    const pat = () => { const p = isToday ? patternInsight() : null; if (!p) return false;
      // наблюдение показываем только в тот день, когда оно появилось впервые
      const seen = (S.settings.patSeen = S.settings.patSeen || {}), tk = todayKey(), key = p.key || p.ic + p.col;
      if (seen[key] && seen[key] !== tk) return false; if (!seen[key]) { seen[key] = tk; save(); } ic = p.ic; col = p.col; title = p.t; text = p.x; return true; };
    const goal = manualOn() || brkOn() ? "keep" : S.profile.goal, tk = todayKey(); // при ручной норме или паузе режим не используется: без текстов и подбора «для набора»
    const list = dayEntries(selDay), sweetK = sugarK(list);
    const SWEETY = ["Финики", "Курага", "Изюм", "Виноград", "Хурма", "Чернослив", "Инжир", "Манго", "Банан"];
    const mlK = {}; dayEntries(tk).forEach((e) => { mlK[e.meal] = (mlK[e.meal] || 0) + (+e.k || 0); }); const mlT = new Set(Object.keys(mlK).filter((m) => mlK[m] >= Math.max(150, nm.k * 0.1))), noBf = isToday && !mlT.has("breakfast") && h < 12, noLunch = isToday && !mlT.has("lunch") && h < 16, noDin = isToday && !mlT.has("dinner") && h < 21; // 2.1.294: какие приёмы пищи ещё впереди; 2.1.301: приём пищи засчитан, только если в нём от 150 ккал и 10% нормы (банан в 11:21 считался обедом)
    const wkKf = () => !goal || goal === "gain" ? null : (() => { try { if (!wkOn() || !S.wk || S.wk.w !== dkey(monday(new Date())) || tk < (S.wk.from || S.wk.w) || wkPz()) return null; const it = (S.wk.it || []).concat(wkBxOn() ? [S.wk.bx] : []).find((x) => x && x.m === "kcal" && (!x.from || tk >= x.from)); return it && !wkPass("kcal", tk) ? Math.max(0, Math.round((dayNorm(tk) * 0.9 - t.k) / 10) * 10) : null; } catch (e) { return null; } })();
    let swTip = false, meal = false; // набор на весь остаток (только набор массы): продукты складываются, внизу «Вместе около N ккал»
    const sg = (k, p, f, c, late, snack, ex, minK, mp) => {
      meal = false; if (!(isToday && h >= 18 && k >= 150)) return (sug = []).length;
      // для набора берём настоящие остатки жиров и углеводов (ветки урезают их ради короткого списка), 0 означает «закрыто» и остаётся 0
      if (goal === "gain" && !snack && k >= 250 && (sug = suggestMeal(k, p, f > 0 ? Math.max(f, fLeft) : 0, c > 0 ? Math.max(c, cLeft) : 0, late, ex)).length) { meal = true; return sug.length; }
      return (sug = suggestFoods(k, p, f, c, late, snack, ex, minK, mp)).length;
    };
    if (!list.length) {
      if (pat()) {}
      else if (isToday && h >= 13) { ic = "cal"; col = "cal"; title = "Сегодня пока нет записей"; text = gx("Добавь то, что уже съел: так подсказки и итоги будут точнее.", "Добавь то, что уже съела: так подсказки и итоги будут точнее."); }
      else return "";
    }
    else if (t.k > nm.k * 1.1) {
      col = "pro"; ic = "flame"; title = "Сверх нормы на " + fmt(t.k - nm.k) + " ккал";
      text = !S.settings.carry && wb.days && wb.bal >= t.k - nm.k ? `С учётом недели всё в порядке: за прошлые дни недели недобор ${fmt(wb.bal)} ккал.` : "На результат влияет средний показатель за неделю." + (isToday ? " Завтра просто держись нормы." : "");
    } else if (isToday && nm.k > 0 && sweetK >= nm.k * 0.1 && kLeft > 150) { // 2.1.458 (владелец): сахар от нормы дня, порог ВОЗ 10% (было 12% съеденного: одна кола днём давала 17%)
      const sp = Math.round((sweetK / nm.k) * 100);
      // 2.1.276 (владелец: заголовок «Сладкое» над списком еды читался как «вот сладкое, которое ты съел»): если есть чем добрать, карточка про остаток, а сладкое одной фразой
      if (h >= 12 && sg(kLeft, Math.max(0, pLeft), Math.max(0, fLeft), Math.max(0, cLeft), h >= 21, false, SWEETY)) {
        col = "carb"; ic = "carbs"; title = "До нормы ещё " + fmt(kLeft) + " ккал";
        text = `Сладкого сегодня уже ${sp}% нормы дня, поэтому остаток лучше добрать без сахара, например:`; swTip = true; // 2.1.433 (владелец): было «…лучше без сахара. Отлично подойдёт:», звучало странно
      } else {
        col = "pro"; ic = "sweet"; title = "Сладкое: " + sp + "% нормы дня";
        text = "Сахара в день лучше не больше 10% нормы, поэтому остаток советую добрать без сахара.";
      }
    } else if (unknownMacroKcal(list) && pLeft > 0) {
      return `<div class="gap"></div><div class="card tip c-cal"><div class="tip-h"><span class="tip-ic">${icon("bulb")}</span><b data-notr>${esc(proteinDataText("missing"))}</b></div></div>`;
    } else if (isToday && h >= 22 && kLeft > nm.k * 0.25 && goal !== "gain") {
      col = "carb"; ic = "moon"; title = "До нормы ещё " + fmt(kLeft) + " ккал";
      text = "Ложиться голодным не нужно, но и доедать всё необязательно. Лучше что-то лёгкое и белковое.";
      if (sg(250, Math.max(20, pLeft), 0, Math.min(Math.max(0, cLeft), 20), true, true, SWEETY)) text += " Отлично подойдёт:";
    } else if (isToday && fLeft < -5 && kLeft > 150 && !(fLeft >= -15 && pLeft > 20 && h >= 12)) {
      // небольшой перебор жиров (до 15 г) не так важен, как большая нехватка белка: тогда главным идёт белок, нежирный (ветка ниже)
      // жиры уже перебраны, калории ещё есть: остаток без жира
      col = "fat"; ic = "fat"; title = "Жиры выше нормы на " + r0(-fLeft) + " г";
      const lowP = pLeft <= 10, lowC = cLeft <= 15; // если добирать уже нечем (углеводы тоже закрыты), не советуем «углеводами»
      text = lowP && lowC ? "Калории ещё остались, остаток лучше добрать чем-то лёгким и нежирным." : lowP ? "Калории ещё остались, их лучше добрать углеводами почти без жира." : lowC ? "Калории ещё остались, их лучше добрать нежирным белком." : "Калории ещё остались, их лучше добрать белком и углеводами почти без жира.";
      if (h >= 12 && !(lowP && lowC) && sg(kLeft, lowP ? 0 : Math.max(0, pLeft), 0, lowC ? 0 : Math.max(0, cLeft), h >= 21, false, null, 40, lowC && !lowP ? 0.3 : 0)) text += " Отлично подойдёт:";
    } else if (isToday && trainSet() && isTrainDay(tk) && trainRest().plus > 0 && kLeft > 300 && h >= 11 && h < 18) {
      col = "carb"; ic = "dumbbell"; title = "Сегодня тренировка";
      text = `Норма сегодня выше на ${fmt(Math.max(0, trainRest().plus))} ккал. Перед тренировкой съешь углеводы для энергии, а\u00a0после неё белок для восстановления.`;
      if (sg(kLeft, Math.max(0, pLeft), Math.max(0, fLeft), Math.max(0, cLeft), false)) text += " Отлично подойдёт:";
    } else if (isToday && pLeft > 20 && h >= 12 && !(noLunch && kLeft > nm.k * 0.5)) { // пока обед впереди и осталось больше половины нормы, «добери» рано: ниже общий совет про обед
      col = "pro"; ic = "protein"; title = "Добери " + r0(pLeft) + " г белка";
      const cDone = cLeft <= 10, noBudget = goal !== "gain" && kLeft <= 0;
      if (noBudget) { title = `Белка не хватает ${r0(pLeft)} г.`; text = "В следующий раз замени часть гарнира белковым."; }
      else if (kLeft < 200) { text = kLeft <= 0 ? "Калории уже закрыты, поэтому лучше что-то лёгкое и белковое." : "Калории почти закрыты, поэтому лучше что-то лёгкое и белковое."; sg(goal === "gain" ? 220 : kLeft, pLeft, 0, 0, h >= 21, true, null, 40, 0.3); }
      else { const fOver = fLeft < -5; // жиры немного выше нормы: белок советуем нежирный
        text = cDone && fOver ? "Углеводы уже закрыты, а жиры немного выше нормы, поэтому лучше нежирный белок почти без углеводов." : fOver ? "Жиры уже немного выше нормы, поэтому белок лучше нежирный." : cDone ? "Углеводы уже закрыты, поэтому белок лучше почти без углеводов." : `На оставшиеся ${fmt(kLeft)} ккал лучше что-то белковое.`; sg(kLeft, pLeft, Math.min(Math.max(0, fLeft), 5), cDone ? 0 : Math.min(Math.max(0, cLeft), pLeft * 0.3), h >= 21, false, null, kLeft > 600 && pLeft > 40 ? 150 : 40, 0.3); }
      if (!noBudget) text += sug.length ? " Отлично подойдёт:" : kLeft < 200 ? " Подойдут творог, йогурт или яйца." : fLeft < -5 ? " Подойдут курица, индейка, рыба или нежирный творог." : cDone ? " Подойдут мясо, рыба, яйца или творог." : " Подойдут мясо, рыба, яйца, творог или йогурт.";
    } else if (isToday && pLeft <= 10 && cLeft <= 15 && fLeft > 8 && kLeft > 100) {
      col = "fat"; ic = "fat"; title = "Не хватает " + r0(fLeft) + " г жиров";
      text = (pLeft <= 3 && cLeft <= 10 ? "Белок и углеводы уже закрыты." : "Белок и углеводы почти закрыты.") + " Остаток закроет немного орехов, сыра или авокадо.";
      sg(kLeft, 0, fLeft, 0, h >= 21);
    } else if (isToday && kLeft > nm.k * 0.35 && h >= 19 && (goal === "gain" || !noDin)) { // не на наборе: пока ужин не записан и ещё не поздно, «доедать не нужно» звучит странно, ниже «можно съесть на ужин»
      col = "carb"; ic = "carbs"; title = "До нормы ещё " + fmt(kLeft) + " ккал";
      // 2.1.285: если идёт задание недели «калории в норме» (±10%), не говорим «доедать не нужно»: иначе день задания не засчитается
      const wkK = wkKf();
      text = goal === "gain" ? "Для набора массы важно добирать калории каждый день, иначе вес стоит на месте." : wkK ? `Чтобы день засчитался в задание недели, добери ещё около ${fmt(wkK)} ккал.${pLeft > 10 ? " Лучше чем-то белковым." : ""}` : "Если голода нет, доедать через силу не нужно. Главное, чтобы был закрыт белок.";
      if (goal === "gain" ? sg(kLeft, pLeft, fLeft, cLeft, h >= 21) : sg(Math.min(kLeft, 250), pLeft, fLeft, cLeft, true, true)) text += " " + (goal === "gain" ? "Отлично подойдёт:" : wkK ? "Отлично подойдёт:" : "Если хочется перекусить, подойдёт:");
    } else if (Math.abs(kLeft) <= nm.k * 0.1 && fLeft < -Math.max(10, nm.f * 0.15)) { // 2.1.297 (владелец: жиры на 70 г выше нормы, а карточка «Отличный день»)
      col = "fat"; ic = "fat"; title = "Жиры выше нормы на " + r0(-fLeft) + " г";
      text = isToday && noDin ? "Калории почти в норме, а жиры уже выше. На ужин лучше что-то лёгкое и нежирное." : "Калории в норме, но жиры заметно выше нормы." + (isToday ? " Завтра выбирай менее жирные блюда." : "");
    } else if (Math.abs(kLeft) <= nm.k * 0.1 && pLeft <= 10 && !(isToday && noDin && h < 18) && (cLeft < -Math.max(15, nm.c * 0.15) || fLeft > Math.max(10, nm.f * (1 - tipFatMin())) || cLeft > Math.max(20, nm.c * 0.2))) {
      // 2.1.298 (владелец): «Отличный день» только когда в норме и калории, и белок, и жиры, и углеводы; иначе говорим, что не так
      col = "carb"; ic = "bulb"; title = "Калории в норме";
      const fLow = fLeft / nm.f, cLow = cLeft / nm.c;
      text = cLeft < -Math.max(15, nm.c * 0.15) ? `Но углеводов больше нормы на ${r0(-cLeft)} г.` + (isToday ? " Завтра часть гарнира и сладкого лучше заменить белком и овощами." : "")
        : fLeft > Math.max(10, nm.f * (1 - tipFatMin())) && (fLow >= cLow || !(cLeft > Math.max(20, nm.c * 0.2))) ? `Но жиров мало: ${r0(Math.max(0, t.f))} из ${r0(nm.f)} г. Жиры тоже нужны организму: подойдут орехи, рыба, яйца.`
        : `Но углеводов мало: ${r0(Math.max(0, t.c))} из ${r0(nm.c)} г. Углеводы дают энергию: подойдут крупы, хлеб, фрукты.`;
    } else if (Math.abs(kLeft) <= nm.k * 0.1 && pLeft <= 10) {
      col = "carb"; ic = "check";
      // 2.1.294: пока ужин впереди (не записан и ещё не вечер), «Отличный день» говорить рано: день не закончен
      if (isToday && noDin && h < 18) { title = "Норма почти закрыта"; text = "Калории и белок на сегодня уже почти закрыты. На ужин лучше что-то лёгкое."; }
      else { title = "Отличный день"; text = pLeft <= 3 ? "Калории в норме, белок закрыт." : "Калории в норме, белок почти закрыт."; }
    } else if (isToday && kLeft > 0) {
      if (h < 12 && pat()) {} else {
        ic = "bulb"; title = "Осталось " + fmt(kLeft) + " ккал";
        // 2.1.293 (скриншот владельца: в 11:17 после завтрака «на ужин и перекус», хотя обеда ещё не было): смотрим не только на часы, но и на то, что уже записано
        // 2.1.355 (владелец: перекус в час ночи, а подсказка пропускает завтрак): до 12:00 без записанного завтрака он тоже впереди
        const next = noBf && noLunch && noDin ? "завтрак, обед и ужин" : noLunch && noDin ? "обед и ужин" : noDin ? (h < 16 ? "ужин и перекус" : "ужин") : "вечер";
        const pDone = pLeft <= 3, fDone = fLeft <= 5; // «закрыт» пишем, только когда осталось не больше 3 г (при 10 г владелец справедливо счёл это ошибкой)
        text = `Примерно столько можно съесть на ${next}.`;
        if (pLeft > 20 && noLunch && (h < 12 || kLeft > nm.k * 0.5)) text += noBf ? " Чтобы закрыть белок, добавь в приёмы пищи что-то белковое: мясо, рыбу, яйца или творог." : " Чтобы закрыть белок, добавь в обед что-то белковое: мясо, рыбу, яйца или творог.";
        else {
          text += pDone && fDone && cLeft <= 10 ? " Белок, жиры и углеводы уже закрыты." : pDone && fDone ? " Белок и жиры уже закрыты, остаток лучше добрать углеводами почти без жира." : pDone ? " Белок уже закрыт." : ` Белка осталось ${r0(pLeft)} г.`;
          const wkK = h >= 18 ? wkKf() : null; if (wkK) text += ` Чтобы день засчитался в задание недели, добери ещё около ${fmt(wkK)} ккал.`; // 2.1.294: то же, что в вечерней карточке
          if (h >= 12 && !(pDone && fDone && cLeft <= 10) && (pDone && fDone ? sg(kLeft, 0, 0, cLeft, h >= 21) : sg(kLeft, pLeft, fLeft, cLeft, h >= 21))) text += " Отлично подойдёт:"; // 2.1.304 (владелец): вместо «Подойдёт, например:»; не просто «Например:»: после фразы про белок оно читалось как пример к белку (владелец)
        }
      }
    } else return "";
    if (meal) { // набор на остаток: подпись по тому, был ли ужин; если калорий много, а жиры почти закрыты, честно говорим, что немного выйти за жиры не страшно
      // 2.1.296 (владелец: «Добери 25 г белка», а ниже рис и хлеб): набор закрывает весь остаток, поэтому заголовок про остаток, а причина одной фразой
      if (!/^(До нормы ещё|Осталось) /.test(title)) {
        text = ic === "protein" ? `Белка не хватает ${r0(pLeft)} г` + (fLeft < -5 ? ", а жиры уже немного выше нормы." : cLeft <= 10 ? ", а углеводы уже закрыты." : ".")
          : ic === "fat" && fLeft < 0 ? `Жиры уже выше нормы на ${r0(-fLeft)} г, поэтому остаток лучше добрать почти без жира, например:`
          : ic === "fat" ? `Белок и углеводы уже закрыты, не хватает ${r0(fLeft)} г жиров.` : text;
        col = "carb"; ic = "carbs"; title = "До нормы ещё " + fmt(kLeft) + " ккал";
      }
      text = text.replace(/ (Отлично подойдёт|Подойдёт, например|Например|Если хочется перекусить, подойдёт):$/, "");
      // 2.1.440 (владелец: «огромные тексты»): под набором фраза «Примерно столько можно съесть на …» лишняя (набор и есть ответ), а «почти без жира» сразу переходит в список
      if (/^Осталось /.test(title)) text = text.replace(/^Примерно столько можно съесть на [^.]+\. ?/, "").replace(/ почти без жира\.$/, " почти без жира, например:");
      const own = /, например:$/.test(text); // 2.1.433: фраза уже кончается «…, например:», своя подпись не нужна // 2.1.306: «Отлично подойдёт» тоже (было «Отлично подойдёт: Чтобы добрать:»)
      // 2.1.440: фраза «Если тяжело съесть столько, немного выйти за норму жиров не страшно…» убрана (владелец: «огромные тексты»)
      if (!own) text += !noDin ? " Чтобы добрать:" : / на ужин\./.test(text) ? " Отлично подойдёт:" : " Для ужина отлично подойдёт:"; // 2.1.304 (владелец): было «Например, на ужин:» / «На ужин можно съесть:»; «на ужин» уже есть в тексте: не повторяем
    }
    lastSug = sug; lastMeal = meal;
    return `<div class="gap"></div><div class="card tip c-${col}"><div class="tip-h"><span class="tip-ic">${icon(ic, ic === "protein" ? "nudge" : "")}</span><b>${title}</b></div><p>${esc(text)}</p>${sugHTML(sug, meal)}</div>`;
  }

  // ---------- meals ----------
  const fresh = new Set();
  // Выбор записей относится только к открытому дню. Меню и высота строк не меняются.
  let bulkDay = "", bulkIds = new Set(), bulkHold = null, bulkSkip = null, bulkDockFrame = 0;
  const BULK_WORDS = {
    ru: {selected:"Выбрано", move:"Перенести", del:"Удалить", exit:"Снять выбор", cancel:"Отмена", undo:"Отменить",
      prev:"Предыдущий месяц", next:"Следующий месяц", moveTitle:"Перенести записи", keep:"Приёмы пищи и порции сохранятся", saved:"Сохранённые блюда останутся в «Моих блюдах».",
      deleted:"Удалено", moved:"Записи перенесены", changed:"Записи изменились. Выбери их ещё раз.",
      entry:n=>n+" "+plural(n,"запись","записи","записей"), deleteTitle:"Убрать из дневника?",
      mealKeep:"Не менять", mealMove:"Переместить", mealDone:"Приём пищи изменён", mealSame:"Записи уже в этом приёме пищи", go:d=>"Перенести на "+d},
    en: {selected:"Selected", move:"Move", del:"Delete", exit:"Clear selection", cancel:"Cancel", undo:"Undo",
      prev:"Previous month", next:"Next month", moveTitle:"Move entries", keep:"Meals and portions stay the same", saved:"Saved meals will stay in My Foods.",
      deleted:"Deleted", moved:"Entries moved", changed:"Entries changed. Select them again.",
      entry:n=>n+" "+(n===1?"entry":"entries"), deleteTitle:"Remove from diary?",
      mealKeep:"Keep as is", mealMove:"Move", mealDone:"Meal changed", mealSame:"Entries are already in this meal", go:d=>"Move to "+d},
    kk: {selected:"Таңдалды:", move:"Көшіру", del:"Жою", exit:"Таңдаудан бас тарту", cancel:"Бас тарту", undo:"Болдырмау",
      prev:"Алдыңғы ай", next:"Келесі ай", moveTitle:"Жазбаларды көшіру", keep:"Ас түрлері мен порциялар сақталады", saved:"Сақталған тағамдар «Менің тағамдарым» бөлімінде қалады.",
      deleted:"Жойылды:", moved:"Жазбалар көшірілді", changed:"Жазбалар өзгерді. Қайта таңда.",
      entry:n=>n+" жазба", deleteTitle:"Күнделіктен алып тастау керек пе?",
      mealKeep:"Өзгертпеу", mealMove:"Ауыстыру", mealDone:"Ас түрі өзгертілді", mealSame:"Жазбалар бұл асқа бұрыннан қосылған", go:d=>d+" күніне көшіру"},
    uz: {selected:"Tanlandi:", move:"Ko‘chirish", del:"O‘chirish", exit:"Tanlovni bekor qilish", cancel:"Bekor qilish", undo:"Bekor qilish",
      prev:"Oldingi oy", next:"Keyingi oy", moveTitle:"Yozuvlarni ko‘chirish", keep:"Ovqatlanish va porsiyalar o‘zgarmaydi", saved:"Saqlangan taomlar «Mening taomlarim» bo‘limida qoladi.",
      deleted:"O‘chirildi:", moved:"Yozuvlar ko‘chirildi", changed:"Yozuvlar o‘zgardi. Qayta tanla.",
      entry:n=>n+" ta yozuv", deleteTitle:"Kundalikdan olib tashlansinmi?",
      mealKeep:"O‘zgartirmaslik", mealMove:"Ko‘chirish", mealDone:"Ovqatlanish turi o‘zgartirildi", mealSame:"Yozuvlar shu ovqatlanishga kiritilgan", go:d=>d+" sanasiga ko‘chirish"}
  };
  const bulkWords = () => BULK_WORDS[I18N.LANG] || BULK_WORDS.ru;
  const bulkRuSingular = n => I18N.LANG === "ru" && n % 10 === 1 && n % 100 !== 11;
  const bulkSelected = (n, full = false) => {
    const w = bulkWords();
    return (full && bulkRuSingular(n) ? "Выбрана" : w.selected) + " " + (full ? w.entry(n) : n);
  };
  const bulkActive = () => bulkDay === selDay && bulkIds.size > 0;
  function bulkBarHTML() {
    const w = bulkWords();
    return `<div class="diary-pick-bar" id="diary-pick" data-notr inert aria-hidden="true" role="group" aria-label="${esc(w.selected)}">
      <span id="diary-pick-count" aria-live="polite"></span>
      <button type="button" id="diary-pick-move">${icon("cal")}${esc(w.move)}</button>
      <button type="button" id="diary-pick-del" aria-label="${esc(w.del)}">${icon("trash")}<span class="diary-pick-del-label">${esc(w.del)}</span></button>
      <button type="button" id="diary-pick-exit" aria-label="${esc(w.exit)}">${icon("x")}</button>
    </div>`;
  }
  function bulkDockSoft(head, docked) {
    if (head.classList.contains("pick-docked") === docked) return;
    const bar = $("#diary-pick", head);
    if (!bar || reduced || typeof bar.animate !== "function") { head.classList.toggle("pick-docked", docked); return; }
    const parts = ["#diary-pick-count", "#diary-pick-move", "#diary-pick-del svg", "#diary-pick-exit"].map(sel => $(sel, bar));
    const label = $(".diary-pick-del-label", bar), r = label.getBoundingClientRect(), origin = head.getBoundingClientRect();
    // Снимок фактических позиций до смены формы: обратный жест продолжает текущее движение.
    const old = parts.map(el => el.getBoundingClientRect());
    const visible = parseFloat(getComputedStyle(label).opacity);
    head.querySelector(".pick-soft-echo")?.remove();
    for (const el of [...parts,label]) el._pickMotion?.cancel();
    head.classList.toggle("pick-docked", docked);
    parts.forEach((el, i) => {
      const d = el.getBoundingClientRect();
      if (!old[i].width || !d.width) {
        // На узком экране корзина в строке скрыта: не тянем её из нулевой позиции.
        if (d.width) el._pickMotion = el.animate([{opacity:0},{opacity:1}],
          {duration:180,easing:"ease-out"});
        return;
      }
      const left = i === 0;
      const x = old[i].x + (left ? 0 : old[i].width / 2) - d.x - (left ? 0 : d.width / 2);
      const y = old[i].y + old[i].height / 2 - d.y - d.height / 2;
      if (Math.abs(x) + Math.abs(y) < .25) return;
      el._pickMotion = el.animate([{transform:`translate(${x}px,${y}px)`},{transform:"none"}],
        {duration:265,easing:"cubic-bezier(.23,.72,.26,1)"});
    });
    if (!docked) {
      label._pickMotion = label.animate([{opacity:0,transform:"translateX(-3px)"},{opacity:1,transform:"none"}],
        {duration:185,delay:49,fill:"backwards",easing:"cubic-bezier(.2,.65,.28,1)"});
    } else if (r.width && visible > .05) {
      const echo = document.createElement("span");
      echo.className = "pick-soft-echo"; echo.setAttribute("aria-hidden","true");
      echo.textContent = label.textContent;
      echo.style.left = (r.left - origin.left) + "px";
      echo.style.top = (r.top - origin.top) + "px";
      head.append(echo);
      echo.animate([{opacity:visible,transform:"none"},{opacity:0,transform:"translateX(-4px)"}],
        {duration:118,fill:"forwards",easing:"ease-out"}).onfinish=()=>echo.remove();
    }
  }
  function bulkQueueDock() {
    if (!bulkActive() || bulkDockFrame || sheetOpen) return;
    bulkDockFrame = requestAnimationFrame(() => {
      bulkDockFrame = 0;
      const head = $("#diary-pick")?.parentElement;
      if (!head || !bulkActive() || sheetOpen || cur !== "today") return;
      // Сравниваем с порогом sticky; оформление панели не меняет ни порог, ни высоту заголовка.
      const edge = parseFloat(getComputedStyle(head).top);
      bulkDockSoft(head, Number.isFinite(edge) && head.getBoundingClientRect().top <= edge + (head.classList.contains("pick-docked") ? 5 : .6));
    });
  }
  window.addEventListener("scroll", bulkQueueDock, {passive:true});
  window.addEventListener("resize", bulkQueueDock, {passive:true});
  function bulkPaint() {
    const bar = $("#diary-pick"), box = $("#meals"); if (!bar || !box) return;
    const on = bulkActive();
    bar.inert = !on;
    bar.setAttribute("aria-hidden", String(!on));
    $("#diary-pick-count").textContent = on ? bulkSelected(bulkIds.size) : "";
    bar.parentElement.classList.toggle("picking", on);
    if (on) bulkQueueDock(); else {
      bar.parentElement.classList.remove("pick-docked");
      bar.parentElement.querySelector(".pick-soft-echo")?.remove();
      if (bulkDockFrame) { cancelAnimationFrame(bulkDockFrame); bulkDockFrame = 0; }
    }
    box.classList.toggle("picking", on);
    for (const id of ["m-title","m-sum"]) $("#" + id).setAttribute("aria-hidden", String(on));
    $$(".item[data-id]", box).forEach(el => {
      const checked = on && bulkIds.has(el.dataset.id);
      el.toggleAttribute("data-picked", checked);
      if (on) el.setAttribute("aria-pressed", String(checked)); else el.removeAttribute("aria-pressed");
    });
  }
  function bulkCancelHold() { if (bulkHold) clearTimeout(bulkHold.timer); bulkHold = null; }
  function bulkClear() {
    bulkCancelHold(); bulkSkip = null;
    if (!bulkDay && !bulkIds.size) return;
    bulkDay = ""; bulkIds.clear(); bulkPaint(); updateBack();
  }
  function bulkToggle(id) {
    if (!canMoveEntryDate() || !foodDayOK(selDay) || cur !== "today" || sheetOpen || !dayEntries(selDay).some(e => e.id === id)) return;
    if (bulkDay !== selDay) { bulkIds.clear(); bulkDay = selDay; }
    if (bulkIds.has(id)) bulkIds.delete(id); else { bulkIds.add(id); if (bulkIds.size === 1) stAdd("v_pick"); }
    if (!bulkIds.size) bulkDay = "";
    haptic("sel"); bulkPaint(); updateBack();
  }
  function bindBulkHold(el) {
    el.addEventListener("pointerdown", ev => {
      bulkSkip = null;
      if (!ev.isPrimary) { bulkCancelHold(); return; }
      if (ev.button !== 0 || bulkActive() || swOpen || !canMoveEntryDate()) return;
      bulkCancelHold();
      const g = {id:ev.pointerId, x:ev.clientX, y:ev.clientY, yScroll:window.scrollY, day:selDay};
      g.timer = setTimeout(() => {
        if (bulkHold !== g) return;
        bulkHold = null;
        if (!el.isConnected || selDay !== g.day || Math.abs(window.scrollY - g.yScroll) > 2 || swOpen || sheetOpen) return;
        bulkToggle(el.dataset.id);
        if (bulkActive()) bulkSkip = el.dataset.id;
      }, 380);
      bulkHold = g;
    });
    el.addEventListener("contextmenu", ev => {
      if (ev.pointerType === "touch" || bulkHold || bulkActive()) ev.preventDefault();
    });
    el.addEventListener("keydown", ev => {
      if (ev.key !== "Enter" && ev.key !== " ") return;
      ev.preventDefault();
      if (ev.repeat) return;
      if (ev.shiftKey || bulkActive()) bulkToggle(el.dataset.id); else el.click();
    });
  }
  window.addEventListener("pointermove", ev => {
    const g = bulkHold;
    if (g && ev.pointerId === g.id && Math.hypot(ev.clientX - g.x, ev.clientY - g.y) > 8) bulkCancelHold();
  }, {passive:true, capture:true});
  for (const type of ["pointerup","pointercancel"]) window.addEventListener(type, ev => {
    if (bulkHold?.id === ev.pointerId) bulkCancelHold();
  }, true);
  window.addEventListener("scroll", bulkCancelHold, {passive:true});
  window.addEventListener("blur", bulkCancelHold);
  document.addEventListener("keydown", ev => {
    if (ev.key === "Escape" && cur === "today" && !sheetOpen && bulkActive()) bulkClear();
  });
  function bulkSnapshot() {
    if (!bulkActive() || !canMoveEntryDate() || !foodDayOK(selDay)) return null;
    const day = bulkDay, all = dayEntries(day), selected = all.filter(e=>bulkIds.has(e.id));
    if (selected.length !== bulkIds.size) return null;
    return {day, ep:+S.ep || 0, records:selected.map(e=>({id:e.id, data:JSON.stringify(e)}))};
  }
  function bulkStill(snap) {
    if (!canMoveEntryDate() || (+S.ep || 0) !== snap.ep || !foodDayOK(snap.day) || bulkDay !== snap.day || bulkIds.size !== snap.records.length) return false;
    const rows = new Map(dayEntries(snap.day).map(e=>[e.id,e]));
    return snap.records.every(r=>bulkIds.has(r.id) && JSON.stringify(rows.get(r.id)) === r.data);
  }
  function bulkChanged() {
    closeSheet(); bulkClear(); refreshAll(); toast(bulkWords().changed);
  }
  // В одной плашке можно отменить несколько удалений подряд. Переносы и другие действия не входят в эту отмену.
  let foodDeleteUndo = null, foodDeleteTimer = 0;
  function offerFoodDeleteUndo(day, entries, bulk = false) {
    const ep = +S.ep || 0, button = $("#t-undo");
    const group = foodDeleteUndo && foodDeleteUndo.ep === ep &&
      performance.now() < toastEnd && button?.dataset.foodDelete === "1"
      ? foodDeleteUndo : { ep, records: new Map() };
    foodDeleteUndo = group;
    for (const entry of entries) group.records.set(entry.id, { day, entry, animate: !bulk });
    const w = bulkWords(), n = group.records.size;
    const label = n === 1 && !bulk ? tr("Запись удалена") :
      (bulkRuSingular(n) ? "Удалена" : w.deleted) + " " + w.entry(n);
    clearTimeout(foodDeleteTimer);
    toast(label, () => {
      if (foodDeleteUndo !== group || performance.now() >= toastEnd) return;
      foodDeleteUndo = null; clearTimeout(foodDeleteTimer);
      if ((+S.ep || 0) !== group.ep || acctBad) return;
      const restored = new Set();
      for (const { day, entry, animate } of group.records.values()) {
        if (!foodDayOK(day) || findEntry(entry.id)) continue;
        (S.days[day] ||= []).push(entry); restored.add(day);
        if (animate) fresh.add(entry.id);
      }
      if (!restored.size) return;
      for (const k of restored) S.days[k].sort((a, b) => (a.t || 0) - (b.t || 0));
      save(); refreshAll();
    }, null, w.undo);
    const undo = $("#t-undo"); if (undo) undo.dataset.foodDelete = "1";
    foodDeleteTimer = setTimeout(() => {
      if (foodDeleteUndo === group) foodDeleteUndo = null;
    }, Math.max(0, toastEnd - performance.now()));
  }
  function bulkDeleteSheet() {
    const snap = bulkSnapshot(), w = bulkWords(); if (!snap) return;
    const n = snap.records.length, ids = new Set(snap.records.map(r=>r.id));
    openSheet(w.deleteTitle, `<div class="diary-pick-question" data-notr><p>${esc(bulkSelected(n, true))}</p><span>${esc(w.saved)}</span></div>`,
      `<div class="diary-pick-confirm" data-notr><button type="button" class="btn ghost" id="dp-cancel">${esc(w.cancel)}</button><button type="button" class="btn danger" id="dp-delete">${esc(w.del)}</button></div>`, {keepDiaryPick:true});
    $("#dp-cancel").onclick = closeSheet;
    $("#dp-delete").onclick = () => {
      if (!bulkStill(snap)) { bulkChanged(); return; }
      const left = dayEntries(snap.day).filter(e=>!ids.has(e.id));
      if (left.length) S.days[snap.day] = left; else delete S.days[snap.day];
      save(); closeSheet(); bulkClear(); refreshAll(); haptic("ok");
      offerFoodDeleteUndo(snap.day, snap.records.map(r => JSON.parse(r.data)), true);
    };
  }
  function bulkMoveSheet() {
    const snap = bulkSnapshot(), w = bulkWords(); if (!snap) return;
    const tk = todayKey(), n = snap.records.length, ids = new Set(snap.records.map(r=>r.id));
    const valid = to => foodDayOK(to);
    let targetMeal = "";
    const mealTargets = new Map(dayEntries(snap.day).filter(e=>ids.has(e.id)).map(e=>[e.id,e.meal]));
    const changesMeal = v => !!v && [...mealTargets.values()].some(m=>m !== v);
    const mealLabel = tr("Приём пищи");
    const mealChip = v => `${v ? icon(meal(v).i) : ""}<b>${esc(v ? tr(meal(v).n) : w.mealKeep)}</b>${icon("down", "mc-ch")}`;
    const info = `<p class="pe-move-intro bulk-meal-intro" data-notr>${esc(bulkSelected(n, true))}</p>
      <div class="mline bulk-meal-line" data-notr><span id="bulk-meal-label">${esc(mealLabel)}</span>
        <button type="button" class="mchip" id="bulk-meal" data-v="" aria-label="${esc(mealLabel + ": " + w.mealKeep)}" aria-expanded="false">${mealChip("")}</button></div>`;
    const footer = `<button type="button" class="btn" data-notr id="pe-move-go" disabled>${esc(w.move)}</button>`;
    const commit = to => {
      const button = $("#pe-move-go"); if (!button || button.disabled || to === snap.day || !valid(to)) return;
      if (!bulkStill(snap) || dayEntries(to).some(e=>ids.has(e.id))) { bulkChanged(); return; }
      button.disabled = true;
      const source = dayEntries(snap.day), picked = source.filter(e=>ids.has(e.id));
      const pick = targetMeal;
      const before = new Map(picked.map(e=>[e.id,{t:e.t,meal:e.meal}]));
      const moved = picked.map(e=>({...e, t:entryTimeAt(e.t,to), ...(pick ? {meal:pick} : {})}));
      const movedState = moved.map(e=>({id:e.id, t:e.t, meal:e.meal, changedMeal:!!pick && before.get(e.id).meal !== e.meal}));
      const left = source.filter(e=>!ids.has(e.id));
      if (left.length) S.days[snap.day] = left; else delete S.days[snap.day];
      (S.days[to] ||= []).push(...moved);
      save(); closeSheet(); bulkClear(); selectDay(to); haptic("ok");
      const anchor = moved[0]?.id;
      requestAnimationFrame(() => {
        if (cur !== "today" || sheetOpen || selDay !== to) return;
        const row = $$("#meals .item").find(el=>el.dataset.id === anchor);
        if (!row) return;
        const r = row.getBoundingClientRect();
        if (r.top < 24 || r.bottom > innerHeight - 100) row.scrollIntoView({block:"center",behavior:reduced ? "instant" : "smooth"});
      });
      toast(n === 1 && I18N.LANG === "ru" ? "Запись перенесена" : w.moved, () => {
        if (!canMoveEntryDate() || (+S.ep || 0) !== snap.ep || !foodDayOK(snap.day)) return;
        const now = new Map(dayEntries(to).map(e=>[e.id,e]));
        // Не перезаписываем более поздний перенос или изменение приёма пищи.
        if (!movedState.every(e=>now.get(e.id)?.t === e.t && findEntry(e.id)?.k === to &&
          (!e.changedMeal || now.get(e.id).meal === e.meal))) return;
        const kept = dayEntries(to).filter(e=>!ids.has(e.id));
        if (kept.length) S.days[to] = kept; else delete S.days[to];
        (S.days[snap.day] ||= []).push(...movedState.map(e=>{
          const original = before.get(e.id);
          return {...now.get(e.id), t:original.t, ...(e.changedMeal ? {meal:original.meal} : {})};
        }));
        save(); selectDay(snap.day); refreshAll();
      }, null, w.undo);
    };
    const yesterday = dkey(addDays(fromKey(tk), -1));
    const destination = (button,k) => {
      const newDay = !!k && k !== snap.day && valid(k);
      button.disabled = !newDay && !changesMeal(targetMeal);
      if (!newDay) {
        button.textContent = targetMeal ? (button.disabled ? w.mealSame : w.mealMove) : w.move;
        return;
      }
      const date = tr(entryDateLabel(k,tk));
      if (!targetMeal) button.textContent = w.go(date);
      else if (I18N.LANG === "ru") {
        const when = k === tk ? "сегодня" : k === yesterday ? "вчера" : date;
        const where = {breakfast:"на завтрак", lunch:"в обед", dinner:"на ужин", snack:"на перекус"}[targetMeal];
        button.textContent = w.go(when) + (where ? " " + where : " · " + tr(meal(targetMeal).n));
      } else button.textContent = w.go(date) + " · " + tr(meal(targetMeal).n);
    };
    const setMeal = v => {
      targetMeal = v;
      const chip = $("#bulk-meal");
      chip.dataset.v = v; chip.innerHTML = mealChip(v);
      chip.setAttribute("aria-label", mealLabel + ": " + (v ? tr(meal(v).n) : w.mealKeep));
    };
    const commitMeal = (button) => {
      const to = targetMeal;
      if (!changesMeal(to) || button.disabled) return;
      if (!bulkStill(snap)) { bulkChanged(); return; }
      const changed = dayEntries(snap.day).filter(e=>ids.has(e.id) && e.meal !== to);
      if (!changed.length) return;
      button.disabled = true;
      const before = changed.map(e=>({id:e.id,meal:e.meal,t:e.t}));
      changed.forEach(e=>{ e.meal = to; });
      save(); closeSheet(); bulkClear(); refreshAll(); haptic("ok");
      toast(w.mealDone, () => {
        if (!canMoveEntryDate() || (+S.ep || 0) !== snap.ep || !foodDayOK(snap.day)) return;
        const now = new Map(dayEntries(snap.day).map(e=>[e.id,e]));
        if (!before.every(e=>now.get(e.id)?.meal === to && now.get(e.id)?.t === e.t)) return;
        before.forEach(e=>{ now.get(e.id).meal = e.meal; });
        save(); refreshAll();
      }, null, w.undo);
    };
    entryDateCalendar({from:snap.day, info, footer, valid, destination,
      move:k=>k && k !== snap.day ? commit(k) : commitMeal($("#pe-move-go")), title:w.moveTitle, back:null, fromDiary:true,
      ready:({button,currentDate})=>{
        const chip = $("#bulk-meal");
        chip.onclick = ev => {
          ev.stopPropagation(); haptic("light");
          if (menuOpen?.anchor === chip) { menuOpen.close(); return; }
          mealMenu(chip, targetMeal, v=>{
            setMeal(v);
            destination(button, currentDate());
          }, {none:w.mealKeep});
        };
      }});

  }
  function renderMeals() {
    const box = $("#meals"), day = selDay, list = dayEntries(day);
    if (bulkActive() && !sheetOpen) {
      const present = new Set(list.map(e=>e.id));
      for (const id of bulkIds) if (!present.has(id)) bulkIds.delete(id);
      if (!bulkIds.size) bulkClear(); else bulkPaint();
    }
    const m = day === todayKey() ? mealByTime() : "", prev = dkey(addDays(fromKey(day), -1));
    const ys = m && !list.length ? dayEntries(prev).filter((e) => e.meal === m) : [];
    // если записи дня не менялись, список не перерисовываем: иначе он мигает при любом обновлении экрана
    const sig = day + "|" + diaryFrom() + "|" + JSON.stringify(list.map((e) => [e.id, e.n, e.k, e.p, e.f, e.c, e.g, e.meal, e.t, !!e.img])) + "|" + m + "|" + ys.length + "|" + fresh.size + "|" + savedSig(list);
    if (box._sig === sig && box.children.length) return;
    const dayChanged = box._day !== selDay; box._sig = sig; box._day = selDay;
    if (dayChanged) { box.classList.remove("fade-sw"); void box.offsetWidth; box.classList.add("fade-sw"); }
    if (!list.length) {
      if (!foodDayOK(day)) { box.innerHTML = `<div class="meal-group"><div class="empty"><div class="em">${icon("dish")}</div><b>В этот день записей нет</b><p>${esc(day > todayKey() ? tr("Нельзя добавить еду в будущий день") : diaryStartText())}</p></div></div>`; return; }
      const rep = ys.length ? `<button class="btn sm ghost" id="rep-btn">${icon("refresh")}Повторить вчерашний ${meal(m).n.toLowerCase()}</button>` : "";
      box.innerHTML = `<div class="meal-group"><div class="empty"><div class="em">${icon("dish")}</div><b>${selDay === todayKey() ? "Пока пусто" : "В этот день записей нет"}</b><p>Сфотографируй тарелку или добавь блюдо вручную.</p>${rep || `<button class="btn sm" id="empty-add">${icon("plus")}Добавить еду</button>`}</div></div>`;
      if ($("#empty-add")) $("#empty-add").onclick = () => { haptic("medium"); openAdd(); };
      if ($("#rep-btn")) $("#rep-btn").onclick = () => {
        const arr = dayEntries(prev).filter((e) => e.meal === m);
        if (!arr.length) { renderMeals(); return; }
        if (!addEntries(arr.map((e) => ({ n: e.n, cat: e.cat, ok: e.ok, sr: e.sr, g: e.g, q: e.q, k: e.k, p: e.p, f: e.f, c: e.c, img: e.img, src: e.src })), m, day)) return;
        afterAdd(arr.reduce((a, e) => a + e.k, 0), day);
      };
      return;
    }
    box.innerHTML = MEALS.map((m) => {
      const items = list.filter((e) => e.meal === m.id).sort((a, b) => a.t - b.t); if (!items.length) return "";
      const sum = items.reduce((a, e) => a + e.k, 0);
      const one = items.length === 1, on = one ? !!myOf(items[0]) : !!comboOf(items);
      const lbl = one ? (on ? "Убрать из «Моих блюд»" : "Сохранить в «Мои блюда»") : on ? "Удалить набор" : "Сохранить как набор";
      return `<div class="meal-group"><div class="mg-head"><span class="mg-t">${icon(m.i)}<span class="mg-n">${m.n}<em>${fmt(sum)} ккал</em></span></span><button class="mg-save ${on ? "on" : ""}" data-save="${m.id}" aria-label="${lbl}">${icon(on ? "starf" : "star")}</button></div>
        ${items.map((e) => itemHTML(e, fresh.has(e.id))).join("")}</div>`;
    }).join("");
    fresh.clear();
    $$("[data-save]", box).forEach((b) => (b.onclick = (ev) => { ev.stopPropagation(); const id = b.dataset.save, was = b.classList.contains("on"); mealStar(id); const nb = $(`[data-save="${id}"]`); if (nb && !was && nb.classList.contains("on")) starPop(nb); }));
    swOpen = null;
    $$(".item", box).forEach(el => {
      el.onclick = () => {
        if (bulkSkip === el.dataset.id) { bulkSkip = null; return; }
        if (el.dataset.sw) return;
        if (bulkActive()) { bulkToggle(el.dataset.id); return; }
        if (el.parentElement.classList.contains("open")) { swClose(el.parentElement); return; }
        editEntry(el.dataset.id);
      };
      bindSwipe(el); bindBulkHold(el);
    });
    bulkPaint();
  }
  const qTxt = (q) => `${dec(q)} ${q % 1 ? "порции" : plural(q, "порция", "порции", "порций")}`; // 0,5 и 1,5 порции (дробное всегда «порции»)
  const amtTxt = (e) => (e.g ? `${r0(e.g)} г` : qTxt(e.q || 1));
  let movedEntryHint = null;
  const MOVE_HINT_MS = 1550;
  function itemHTML(e, isFresh) {
    const tm = new Date(e.t);
    // При фоновой перерисовке продолжаем подсветку с того же момента.
    const elapsed = movedEntryHint?.id === e.id && movedEntryHint.day === selDay ? Math.floor(performance.now() - movedEntryHint.at) : MOVE_HINT_MS;
    const moved = elapsed < MOVE_HINT_MS ? ` data-moved style="--move-hint-delay:-${elapsed}ms"` : "";
    return `<div class="item-wrap"><div class="item-del" aria-label="Удалить"><span class="dc">${icon("trash")}</span></div><div class="item ${isFresh ? "fresh" : ""}" data-id="${e.id}" role="button" tabindex="0"${moved}>
      ${ficHTML(e)}<span class="it"><b>${esc(e.n)}</b><span>${amtTxt(e)} · Б ${fmtEntryMacro(e.p)} · Ж ${fmtEntryMacro(e.f)} · У ${fmtEntryMacro(e.c)}</span></span>
      <span class="kc">${fmt(e.k)}<span>${pad(tm.getHours())}:${pad(tm.getMinutes())}</span></span><span class="diary-pick-mark" aria-hidden="true">${icon("check")}</span></div></div>`;
  }
  // 2.1.275 (владелец: «очень легко смахнуть случайно»): смахивание влево не удаляет, а открывает красную кнопку с корзиной;
  // удаляется только нажатием на корзину (и после этого ещё можно «Отменить»). Нажатие на запись, смахивание вправо или касание в другом месте закрывают кнопку.
  const SW_OPEN = 88; let swOpen = null;
  function swClose(wrap, now) {
    if (!wrap) return; const el = $(".item", wrap); if (el) { el.style.transition = now ? "none" : ""; el.style.transform = ""; }
    wrap.style.removeProperty("--sp"); wrap.classList.remove("open"); setTimeout(() => wrap.classList.remove("swiping", "armed"), now ? 0 : 300); if (swOpen === wrap) swOpen = null;
  }
  document.addEventListener("touchstart", (e) => { if (swOpen && !swOpen.contains(e.target)) swClose(swOpen); }, { passive: true, capture: true });
  document.addEventListener("pointerdown", (e) => { if (swOpen && !swOpen.contains(e.target)) swClose(swOpen); }, true);
  function bindSwipe(el) {
    const wrap = el.parentElement, del = $(".item-del", wrap), dc = del && $(".dc", del); let x0, y0, dx = 0, base = 0, mode = null, fr = 0;
    if (del) del.onclick = (ev) => { ev.stopPropagation(); if (bulkActive() || !wrap.classList.contains("open")) return; swOpen = null; haptic("light"); collapseDel(el.dataset.id); };
    // 2.1.646: сдвиг рисуем только transform записи и кружка, без пересчёта стилей всей строки
    const paint = () => { fr = 0; el.style.transform = `translate3d(${dx < -SW_OPEN ? -SW_OPEN + (dx + SW_OPEN) * 0.3 : dx}px,0,0)`; if (dc) { const p = Math.min(1, -dx / SW_OPEN); dc.style.transform = `scale(${(0.4 + 0.6 * p).toFixed(3)})`; dc.style.opacity = p.toFixed(3); } };
    el.addEventListener("touchstart", (e) => { x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; dx = 0; mode = null; base = wrap.classList.contains("open") ? -SW_OPEN : 0; delete el.dataset.sw; }, { passive: true });
    el.addEventListener("touchmove", (e) => {
      if (bulkActive() || e.touches.length !== 1) return;
      const mx = e.touches[0].clientX - x0, my = e.touches[0].clientY - y0;
      if (!mode) { if (Math.abs(mx) > 8 && Math.abs(mx) > Math.abs(my)) { mode = "x"; NM.hold = true; el.dataset.sw = "1"; el.classList.add("dragging"); wrap.classList.add("swiping"); } else if (Math.abs(my) > 8) mode = "y"; }
      if (mode === "y") return;
      if (e.cancelable && Math.abs(mx) >= Math.abs(my)) e.preventDefault(); // 2.1.645: пока палец идёт вбок, страница вверх-вниз не прокручивается
      if (mode !== "x") return;
      dx = Math.min(0, base + mx);
      paint(); // 2.1.648: сразу в обработчике касания, как в 2.1.645: через rAF часть кадров пропускалась (замер на iPhone: 23 сдвига на 29 касаний), запись шла рывками
    }, { passive: false });
    el.addEventListener("touchcancel", () => { NM.hold = false; });
    el.addEventListener("touchend", () => {
      NM.hold = false;
      if (bulkActive() || mode !== "x") return; if (fr) { cancelAnimationFrame(fr); fr = 0; } el.classList.remove("dragging"); wrap.classList.remove("swiping"); el.style.transition = "";
      if (dc) { dc.style.transform = ""; dc.style.opacity = ""; }
      if (dx < -SW_OPEN * 0.45) { if (swOpen && swOpen !== wrap) swClose(swOpen); el.style.transform = `translateX(${-SW_OPEN}px)`; wrap.style.removeProperty("--sp"); wrap.classList.add("open"); swOpen = wrap; if (!base) haptic("light"); }
      else swClose(wrap);
      setTimeout(() => delete el.dataset.sw, 60);
    });
  }

  // ---------- entry ops ----------
  function mealHour(m) { return { breakfast: 8, lunch: 13, dinner: 19, snack: 16 }[m] || 12; }
  let streakBump = 0;
  function addEntries(arr, m, dayK = selDay) {
    if (!foodDayOK(dayK)) { foodDateNotice(dayK); return false; }
    if (dayK === todayKey() && !dayEntries(dayK).length && arr.length) {
      streakBump = 1;
      if (nmReturnActive(performance.now(), true)) nmReturnFood(dayK);
    }
    if (!S.days[dayK]) S.days[dayK] = [];
    const base = dayK === todayKey() ? Date.now() : fromKey(dayK).setHours(mealHour(m), 0, 0, 0);
    let bid = null; // 2.1.297: всё, что добавлено за один раз (одно фото, один текст, набор), одна запись в счётчике профиля
    arr.forEach((x, i) => {
      const id = uid(); fresh.add(id); if (!bid) bid = id;
      S.days[dayK].push({ id, b: arr.length > 1 ? bid : undefined, n: x.n, cat: catOf(x.n, x.cat), q: x.g ? undefined : (x.q || 1), g: r0(x.g), k: r0(x.k), p: r1(x.p), f: r1(x.f), c: r1(x.c), meal: m, t: base + i, img: x.img || undefined, src: x.src || "db", ok: x.ok === 1 || x.ok === 0 ? x.ok : undefined, sr: x.sr != null && isFinite(+x.sr) ? Math.round(Math.min(1, Math.max(0, +x.sr)) * 1000) / 1000 : undefined });
      if (x.src !== "photo" && x.src !== "combo") S.recent = [x.n].concat(S.recent.filter((r) => r !== x.n)).slice(0, 12);
    });
    if (dayK === todayKey() && arr.length) NM.fed = true;
    save(); return true;
  }
  // число записей для профиля: добавленное за один раз считается одной записью (поле b; у старых записей: тот же приём пищи и время подряд, base + i)
  function recCount(L) {
    const seen = new Set(); let n = 0;
    [...L].sort((a, b) => (a.t || 0) - (b.t || 0)).forEach((e, i, A) => {
      if (e.b) { if (!seen.has(e.b)) { seen.add(e.b); n++; } return; }
      const pv = A[i - 1];
      if (pv && !pv.b && pv.meal === e.meal && pv.src === e.src && (e.src === "photo" || e.src === "text" || e.src === "combo" || e.src === "label") && e.t - pv.t >= 1 && e.t - pv.t <= 3) return;
      n++;
    });
    return n;
  }
  function findEntry(id) { for (const k in S.days) { const i = S.days[k].findIndex((e) => e.id === id); if (i > -1) return { k, i, e: S.days[k][i] }; } return null; }
  // 2.1.226: удаление из карточки записи: строка плавно сворачивается, список ниже мягко подъезжает (как при смахивании)
  function collapseDel(id) {
    const it = $(`.item[data-id="${id}"]`), wrap = it && it.closest(".item-wrap");
    if (!wrap || reduced || cur !== "today") return deleteEntry(id);
    const grp = wrap.closest(".meal-group"), one = grp && $$(".item-wrap", grp).length === 1, el = one ? grp : wrap;
    const cs = getComputedStyle(el);
    el.style.overflow = "hidden"; el.style.height = el.offsetHeight + "px"; el.style.marginTop = cs.marginTop; el.style.marginBottom = cs.marginBottom;
    el.style.transition = "height .32s var(--ease), opacity .22s var(--ease), margin .32s var(--ease)";
    requestAnimationFrame(() => { el.style.height = "0px"; el.style.opacity = "0"; el.style.marginTop = "0px"; el.style.marginBottom = "0px"; });
    setTimeout(() => deleteEntry(id), 320);
  }
  function deleteEntry(id) {
    const f = findEntry(id); if (!f) return;
    const copy = JSON.parse(JSON.stringify(f.e));
    S.days[f.k].splice(f.i, 1); if (!S.days[f.k].length) delete S.days[f.k];
    save(); haptic("medium"); refreshAll();
    offerFoodDeleteUndo(f.k, [copy]);
  }
  function refreshAll() { if (cur === "today") { renderWeek(); updateToday(); } else if (cur === "history") renderHistory(); else if (cur === "calendar") renderCalendar(); }
  const foodNumber = (value) => {
    const n = parseFloat(String(value).replace(",", "."));
    return Number.isFinite(n) ? clamp(n, 0, 99999) : 0;
  };
  function editEntry(id, draft, fromDate = false, returnTo = null) {
    const f = findEntry(id); if (!f) return;
    const e = f.e;
    const byQ = !e.g, q0 = e.q || 1, g0 = byQ ? q0 * 100 : e.g;
    // Запоминаем исходную пищевую ценность для повторного пересчёта, иначе каждый «Сохранить» копит погрешность.
    // Игнорируем основу, если старый клиент или импорт изменил цифры независимо от неё.
    const oldBase = e.macBase, ks = ["k", "p", "f", "c"];
    const scaled = oldBase && ks.every((k) => Number.isFinite(oldBase[k]) && oldBase[k] >= 0) ? roundM(scaleFood(oldBase, g0)) : null;
    const per = scaled && ks.every((k) => scaled[k] === e[k]) ? Object.fromEntries(ks.map((k) => [k, oldBase[k]]))
      : Object.fromEntries(ks.map((k) => [k, (e[k] / g0) * 100]));
    const st = draft ? { ...draft.st } : { g: e.g || 100, q: q0, meal: e.meal };
    if (draft) Object.assign(per, draft.per);
    const past = f.k < todayKey(), moveOn = canMoveEntryDate() && (f.k !== todayKey() || diaryFrom() < todayKey());
    const body = `<div class="portion${past ? " pe-can-copy" : ""}">
      <div class="pn">${ficHTML(e)}<div style="min-width:0;flex:1"><label class="pe-wrap"><input class="pe-name" id="pe-n" value="${esc(draft ? draft.n : e.n)}" maxlength="60" aria-label="Название" enterkeyhint="done">${icon("edit", "pe-ed")}</label>${moveOn ? `<div class="pe-date-line"><button type="button" id="pe-date" aria-label="Изменить дату">${PE_DATE_ICON}${dayLabel(f.k)}${icon("down","pe-date-chevron")}</button><span>${meal(e.meal).n.toLowerCase()}</span></div>` : `<span>${dayLabel(f.k)}, ${meal(e.meal).n.toLowerCase()}</span>`}</div></div>
      <div class="kbig"><span class="num" id="pe-k">${fmt(e.k)}</span><span class="u">ккал</span></div>
      <div class="food-macro-summary">${foodMacroFields(k => `data-pv="${k}"`, { id: "pe-ed", noK: true })}
        <button class="food-macro-pen" type="button" id="pe-mb" aria-label="Изменить КБЖУ" aria-expanded="false">${icon("edit")}</button></div>
      <div class="food-macro-note" inert><div><p class="note">Значения для всей порции. Если поменять вес, они пересчитаются пропорционально.</p></div></div>
      ${byQ ? `<div class="prow-ln"><span>Количество</span>${stepperHTML("q", st.q, "порц.", 0.5)}</div>` : `<div class="prow-ln"><span>Порция</span>${stepperHTML("g", st.g, "г", 10)}</div><input type="range" id="pe-r" min="10" max="${Math.max(800, st.g * 2)}" step="5" value="${st.g}">`}
      ${past ? `<button type="button" class="btn pe-copy" id="pe-copy">${PE_ADD_DAY}<span class="pe-copy-label">Добавить на сегодня</span>${icon("right")}</button>` : ""}
    </div>
    ${mealLine("pe-meal", st.meal)}`;
    const foot = `<div class="btn-row" style="margin:0"><button class="btn ghost icon-btn" id="pe-del" aria-label="Удалить">${icon("trash")}</button><button class="btn ghost icon-btn" id="pe-fav"></button><button class="btn" id="pe-save">Сохранить</button></div>`;
    if (fromDate || returnTo) setSheet("Запись", body, foot, returnTo, fromDate ? -1 : 1);
    else openSheet("Запись", body, foot);
    const mult = () => (byQ ? st.q : st.g / 100);
    const upd = () => { const v = scaleFood(per, byQ ? st.q * 100 : st.g); $("#pe-k").textContent = fmt(v.k); syncFoodMacros($("#pe-ed"), v); const r = $("#pe-r"); if (r) { r.value = st.g; setRangeFill(r); } };
    upd();
    $("#pe-mb").onclick = () => {
      const fields = $("#pe-ed"), open = !fields.classList.contains("is-edit");
      haptic("sel"); toggleFoodMacros(fields, open);
      $("#pe-mb").classList.toggle("on", open); $("#pe-mb").setAttribute("aria-expanded", String(open));
      const note = $(".food-macro-note", $("#sh-body")); note.classList.toggle("shown", open); note.inert = !open;
    };
    $$("[data-pv]").forEach((inp) => (inp.oninput = () => { const v = foodNumber(inp.value); per[inp.dataset.pv] = v / (mult() || 1); upd(); }));
    bindSteppers($("#sh-body"), st, { g: [5, 3000], q: [0.5, 20] }, upd, { touchTapOnly: true });
    const r = $("#pe-r"); if (r) r.oninput = () => { st.g = +r.value; $('[data-step="g"] [data-v]').textContent = st.g; upd(); };
    bindMealLine("pe-meal", (v) => (st.meal = v));
    if (moveOn) $("#pe-date").onclick = () => moveEntryDateSheet(id, { n: $("#pe-n").value, st: { ...st }, per: { ...per } }, returnTo);
    if (past) $("#pe-copy").onclick = () => {
      const draft = { n: $("#pe-n").value, st: { ...st }, per: { ...per } };
      copyEntryToday(id, e, byQ, draft, returnTo);
    };
    $("#pe-save").onclick = () => {
      const v = roundM(scaleFood(per, byQ ? st.q * 100 : st.g));
      const nn = $("#pe-n").value.trim(), rename = !!nn && nn !== String(e.n).trim();
      const portionChanged = byQ ? Number(st.q) !== Number(q0) : Number(st.g) !== Number(g0);
      const original = roundM(e);
      // Повторное открытие и закрытие не перезаписывают запись, включая старые округления.
      if (!rename && !portionChanged && st.meal === e.meal && ks.every(k=>Object.is(v[k], original[k]))) { closeSheet(); return; }
      Object.assign(e, v, byQ ? { q: st.q } : { g: st.g }, { macBase: per });
      if (rename) { // 2.1.296: переименовали блюдо из «Моих блюд» или из сохранённого набора: название там меняется тоже, звёздочка не пропадает
        const f0 = favCur(), c0 = st.meal === e.meal ? comboOf(dayEntries(f.k).filter((x) => x.meal === e.meal)) : null;
        if (f0 && !S.my.some((x) => x !== f0 && x.n === nn)) { f0.n = nn; f0.cat = catOf(nn); }
        if (c0) { const ci = c0.items.find((x) => x.n === e.n); if (ci) { ci.n = nn; ci.cat = catOf(nn); } }
        e.n = nn; e.cat = catOf(nn); }
      e.meal = st.meal; save(); closeSheet(); refreshAll(); toast("Сохранено"); haptic("ok"); };
    $("#pe-del").onclick = () => { closeSheet(); setTimeout(() => collapseDel(id), 230); };
    const favE = () => { const n = $("#pe-n").value.trim() || e.n, v = scaleFood(per, byQ ? st.q * 100 : st.g); return Object.assign({ n, cat: catOf(n) }, byQ ? { g: 0, q: st.q } : { g: st.g }, v); };
    const fav0 = myOf(e), favCur = () => (fav0 && S.my.includes(fav0) ? fav0 : myOf(favE())); // пока правят название, звёздочка помнит исходное блюдо
    const favUpd = () => { const b = $("#pe-fav"); if (!b) return; const on = !!favCur(); b.classList.toggle("on", on); b.setAttribute("aria-label", on ? "Убрать из «Моих блюд»" : "Сохранить в «Мои блюда»"); b.innerHTML = icon(on ? "starf" : "star"); };
    favUpd(); $("#pe-n").addEventListener("input", favUpd);
    $("#pe-fav").onclick = () => { toggleMy(favCur() || favE()); favUpd(); const b = $("#pe-fav"); if (b && b.classList.contains("on")) starPop(b); };
  }
  // Перенос доступен всем, кроме демо и сессии с неудачной сменой аккаунта.
  const canMoveEntryDate = () => S.onboarded && !DEMO && !acctBad;
  const PE_DATE_ICON = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" aria-hidden="true"><rect x="4" y="5" width="16" height="15" rx="2"/><path d="M8 3v4m8-4v4M4 10h16"/></svg>`;
  function entryTimeAt(time, to) {
    const prev = new Date(time), dest = fromKey(to);
    return dest.setHours(prev.getHours(), prev.getMinutes(), prev.getSeconds(), prev.getMilliseconds());
  }
  function entryDateLabel(k, today) {
    const d = fromKey(k);
    return d.getDate() + " " + MON[d.getMonth()] + (d.getFullYear() !== fromKey(today).getFullYear() ? " " + d.getFullYear() : "");
  }
  function moveEntryDate(id, to, time) {
    if (!canMoveEntryDate() || !foodDayOK(to)) return false;
    const f = findEntry(id);
    if (!f || f.k === to) return false;
    stAdd("v_move");
    // Сохраняем id: сервер объединяет записи по id. Меняем и ключ дня, и время, чтобы перенос был виден при объединении.
    f.e.t = time ?? entryTimeAt(f.e.t, to);
    S.days[f.k].splice(f.i, 1);
    if (!S.days[f.k].length) delete S.days[f.k];
    (S.days[to] = S.days[to] || []).push(f.e);
    save();
    return true;
  }
  function moveEntryDateSheet(id, draft, returnTo = null) {
    if (!canMoveEntryDate()) return;
    const f = findEntry(id); if (!f) return;
    const today = todayKey();
    const date = k => entryDateLabel(k, today);
    const valid = (k) => k !== f.k && foodDayOK(k);
    const info = `<p class="pe-move-intro">${esc(f.e.n)} <span>${dayLabel(f.k)}, ${meal(f.e.meal).n.toLowerCase()}</span></p>`;
    const footer = '<button type="button" class="btn" id="pe-move-go" disabled>Перенести</button>';
    const destination = (button, k) => {
      button.disabled = !valid(k);
      button.textContent = button.disabled ? tr("Перенести") : tr(`Перенести на ${date(k)}`);
    };
    const move = (to) => {
      const button = $("#pe-move-go"); if (!button || button.disabled || !valid(to)) return;
      const from = f.k, before = f.e.t;
      button.disabled = true;
      if (!moveEntryDate(id, to)) return;
      const movedTime = f.e.t;
      closeSheet();
      const hint = movedEntryHint = { id, day: to, at: performance.now() };
      selectDay(to); refreshAll(); haptic("ok");
      requestAnimationFrame(() => {
        if (cur !== "today" || sheetOpen || selDay !== to || movedEntryHint !== hint) return;
        const row = $$("#meals .item[data-moved]").find(el => el.dataset.id === id);
        if (!row || !row.getClientRects().length) return;
        const rect = row.getBoundingClientRect();
        const bottom = Math.min(innerHeight, $("#tabbar").getBoundingClientRect().top || innerHeight) - 85;
        if (rect.top < 24 || rect.bottom > bottom) row.scrollIntoView({ block: "center", behavior: reduced ? "instant" : "smooth" });
      });
      toast(tr(`Перенесено на ${date(to)}`), () => {
        const at = findEntry(id);
        if (at?.k === to && at.e.t === movedTime && moveEntryDate(id, from, before)) {
          if (movedEntryHint === hint) movedEntryHint = null;
          selectDay(from); refreshAll();
        }
      });
    };
    entryDateCalendar({from:f.k, info, footer, valid, destination, move, title:"Перенести запись", back:() => editEntry(id, draft, true, returnTo)});
  }
  function entryDateCalendar({from, info, footer, valid, destination, move, title, back, fromDiary = false, ready = null}) {
    const tk = todayKey();
    const date = k => fromDiary ? tr(entryDateLabel(k, tk)) : entryDateLabel(k, tk);
    const ui = fromDiary ? bulkWords() : BULK_WORDS.ru;
    const localized = fromDiary && I18N.LANG !== "ru";
    const weekdays = ["Пн","Вт","Ср","Чт","Пт","Сб","Вс"];
    const wd = localized ? weekdays.map(w=>tr(w)) : weekdays;
    let target = "";
    let shown = fromKey(from); shown = new Date(shown.getFullYear(), shown.getMonth(), 1);
    const monthData = () => {
      const y = shown.getFullYear(), m = shown.getMonth();
      const start = monday(shown);
      const days = new Date(y, m + 1, 0).getDate();
      const cells = Math.ceil(((shown.getDay() + 6) % 7 + days) / 7) * 7;
      const cellsHTML = Array.from({ length: cells }, (_, i) => {
        const d = addDays(start, i), k = dkey(d);
        const out = d.getMonth() !== m, key = todayKey(), on = k === target, tooEarly = k < diaryFrom();
        if (out) return `<span class="cd out" aria-hidden="true">${d.getDate()}</span>`;
        return `<button type="button" class="cd${on ? " sel" : ""}${k === key ? " today" : ""}${k > key || tooEarly ? " fut" : ""}${k === from ? " pe-cal-source" : ""}" data-date="${k}" aria-label="${esc(date(k))}" aria-pressed="${on}"${valid(k) ? "" : " disabled"}>${d.getDate()}</button>`;
      }).join("");
      return { title: localized ? tr(`${cap(MONN[m])} ${y}`) : `${cap(MONN[m])} ${y}`, html: cellsHTML, canNext: dkey(new Date(y, m + 1, 1)) <= todayKey(), canPrev: dkey(shown) > diaryFrom().slice(0, 7) + "-01" };
    };
    const initial = monthData();
    const body = `${info}<div class="pe-move-calendar">
      <div class="cal-head"><b id="pe-move-month" aria-live="polite"${localized ? " data-notr" : ""}>${esc(initial.title)}</b><div class="cal-nav">
        <button type="button" id="pe-move-prev" aria-label="${esc(ui.prev)}"${initial.canPrev ? "" : " disabled"}>${icon("back")}</button>
        <button type="button" id="pe-move-next" aria-label="${esc(ui.next)}"${initial.canNext ? "" : " disabled"}>${icon("right")}</button>
      </div></div>
      <div class="cal-wd"${localized ? " data-notr" : ""}>${wd.map(w => `<span>${esc(w)}</span>`).join("")}</div>
      <div id="pe-move-grid" class="cal-grid">${initial.html}</div></div>`;
    if (fromDiary) openSheet(title, body, footer, {keepDiaryPick:true}); else setSheet(title, body, footer, back);
    pinSheet(true);
    const grid = $("#pe-move-grid"), label = $("#pe-move-month"), button = $("#pe-move-go");
    const prev = $("#pe-move-prev"), next = $("#pe-move-next");
    const paint = (dir) => {
      const month = monthData();
      label.textContent = month.title; grid.innerHTML = month.html;
      prev.disabled = !month.canPrev; next.disabled = !month.canNext;
      grid.classList.remove("anim", "back");
      if (dir && !reduced) { void grid.offsetWidth; grid.classList.add("anim"); if (dir < 0) grid.classList.add("back"); }
    };
    const flip = (dir) => {
      if ((dir < 0 ? prev : next).disabled) return;
      haptic("light");
      shown = new Date(shown.getFullYear(), shown.getMonth() + dir, 1);
      paint(dir);
    };
    prev.onclick = () => flip(-1);
    next.onclick = () => flip(1);
    // Как в календаре дневника: двигаем месяц только уверенным горизонтальным жестом.
    // Скролл внутри окна остаётся, а жест по календарю не передаём закрытию окна.
    const swipeArea = grid.closest(".pe-move-calendar");
    let finger = null;
    swipeArea.addEventListener("touchstart", (ev) => {
      const t = ev.touches[0];
      finger = ev.touches.length === 1 && !ev.target.closest(".cal-nav") ? { id: t.identifier, x: t.clientX, y: t.clientY, axis: "" } : null;
    }, { passive: true });
    swipeArea.addEventListener("touchmove", (ev) => {
      if (!finger) return;
      const t = Array.from(ev.touches).find(t => t.identifier === finger.id);
      if (!t || ev.touches.length !== 1) { finger = null; return; }
      const x = Math.abs(t.clientX - finger.x), y = Math.abs(t.clientY - finger.y);
      if (!finger.axis && Math.max(x, y) >= 12) finger.axis = x > y * 1.35 ? "x" : "y";
      if (finger.axis === "x" && ev.cancelable) ev.preventDefault();
    }, { passive: false });
    swipeArea.addEventListener("touchend", (ev) => {
      if (!finger) return;
      const t = Array.from(ev.changedTouches).find(t => t.identifier === finger.id);
      if (!t) return;
      const { x, y, axis } = finger; finger = null;
      const dx = t.clientX - x, dy = t.clientY - y;
      if (axis === "x" && ev.cancelable) ev.preventDefault();
      if (axis === "x" && Math.abs(dx) >= 58 && Math.abs(dx) > Math.abs(dy) * 1.35) flip(dx < 0 ? 1 : -1);
    }, { passive: false });
    swipeArea.addEventListener("touchcancel", () => { finger = null; }, { passive: true });
    grid.onclick = (ev) => {
      const day = ev.target.closest("button[data-date]");
      if (!day || !valid(day.dataset.date)) return;
      target = day.dataset.date;
      $$("button[data-date]", grid).forEach(el => { const on = el === day; el.classList.toggle("sel", on); el.setAttribute("aria-pressed", String(on)); });
      destination(button, target); haptic("sel");
    };
    button.onclick = () => move(target);
    if (ready) ready({button,currentDate:()=>target});
  }
  const PE_ADD_DAY = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 3v4m10-4v4M4 10h16m-3 3v6m-3-3h6"/><path d="M20 10V7a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v11a2 2 0 0 0 2 2h5"/></svg>`;
  function copyEntryToday(id, e, byQ, draft, returnTo = null) {
    const st = { ...draft.st }, n = draft.n.trim() || e.n;
    const value = () => scaleFood(draft.per, byQ ? st.q * 100 : st.g);
    const body = `<div class="portion">
      <div class="pn">${ficHTML(e)}<div class="pe-copy-name"><b>${esc(n)}</b><span>Сегодня</span></div></div>
      <div class="kbig"><span class="num" id="pct-k"></span><span class="u">ккал</span></div><div class="macros" id="pct-m"></div>
      ${byQ ? `<div class="prow-ln"><span>Количество</span>${stepperHTML("q", st.q, "порц.", 0.5)}</div>` : `<div class="prow-ln"><span>Порция</span>${stepperHTML("g", st.g, "г", 10)}</div>`}
    </div>${mealLine("pct-meal", st.meal)}`;
    setSheet("Добавить на сегодня", body, `<button class="btn" id="pct-add"></button>`, () => editEntry(id, draft, !!returnTo, returnTo));
    const btn = $("#pct-add");
    const upd = () => {
      const v = value();
      $("#pct-k").textContent = fmt(v.k); $("#pct-m").innerHTML = macroTags(v, true, true);
      btn.textContent = tr(`Добавить · ${fmt(v.k)} ккал`);
    };
    upd();
    bindSteppers($("#sh-body"), st, { g: [5, 3000], q: [0.5, 20] }, upd, { touchTapOnly: true });
    bindMealLine("pct-meal", (v) => (st.meal = v));
    btn.onclick = () => {
      if (btn.disabled) return;
      btn.disabled = true;
      const day = todayKey(), v = roundM(value());
      if (!addEntries([{ ...e, ...v, n, cat: n === e.n ? e.cat : catOf(n), g: byQ ? 0 : st.g, q: byQ ? st.q : undefined }], st.meal, day)) { btn.disabled = false; return; }
      afterAdd(v.k, day);
    };
  }
  const roundM = (v) => ({ k: r0(v.k), p: r1(v.p), f: r1(v.f), c: r1(v.c) });

  // ---------- мои блюда: звёздочка у приёма пищи и в записи ----------
  const myOf = (e) => S.my.find((x) => x.n === e.n);
  const asMy = (e) => { const q = e.g ? e.g / 100 : e.q || 1; return { n: e.n, cat: e.cat, ok: e.ok, sr: e.sr, g: e.g || 0, k: r1(e.k / q), p: r1(e.p / q), f: r1(e.f / q), c: r1(e.c / q), t: [] }; };
  const nameSet = (a) => a.map((x) => x.n).sort().join("\u0001");
  const comboOf = (items) => { const s = nameSet(items); return S.combos.find((c) => c.items.length === items.length && nameSet(c.items) === s); };
  const savedSig = (list) => list.map((e) => (myOf(e) ? 1 : 0)).join("") + S.combos.map((c) => c.id).join(",");
  // quiet: из карточки записи — звёздочка сама показывает состояние, тост закрыл бы кнопки внизу
  function toggleMy(e, quiet) {
    const ex = myOf(e);
    if (ex) {
      const i = S.my.indexOf(ex); S.my.splice(i, 1); save(); haptic("medium"); refreshAll();
      if (!quiet) toast("Убрано из «Моих блюд»", () => { if (!myOf(ex)) S.my.splice(i, 0, ex); save(); refreshAll(); });
      return false;
    }
    S.my.unshift(asMy(e)); save(); haptic("ok"); refreshAll();
    const a = checkAch(); if (a) celebrate(a); else if (!quiet) toast("Добавлено в «Мои блюда»");
    return true;
  }
  // звёздочка «Мои блюда» при сохранении подпрыгивает, от неё разлетаются точки
  function starPop(b) {
    if (reduced || !b) return;
    b.classList.remove("pop"); void b.offsetWidth; b.classList.add("pop");
    const old = $(".sburst", b); if (old) old.remove();
    const w = document.createElement("span"); w.className = "sburst";
    w.innerHTML = Array.from({ length: 6 }, (_, i) => `<i style="--a:${i * 60 + 30}deg"></i>`).join("");
    b.appendChild(w); setTimeout(() => w.remove(), 700);
  }
  function mealStar(mealId) {
    const items = dayEntries(selDay).filter((e) => e.meal === mealId); if (!items.length) return;
    if (items.length === 1) return toggleMy(items[0]);
    const c = comboOf(items); if (!c) return saveCombo(mealId);
    const i = S.combos.indexOf(c); S.combos.splice(i, 1); save(); haptic("medium"); refreshAll();
    toast("Набор удалён", () => { S.combos.splice(i, 0, c); save(); refreshAll(); });
  }

  // ---------- наборы ----------
  function saveCombo(mealId) {
    const items = dayEntries(selDay).filter((e) => e.meal === mealId), sum = items.reduce((a, e) => a + e.k, 0);
    const def = "Мой " + meal(mealId).n.toLowerCase();
    openSheet("Новый набор", `<label class="field"><span>Название</span><input id="cb-n" maxlength="40" value="${esc(def)}"></label>
      <p class="note">Набор появится в «Моих блюдах» и добавится в одно касание. Удобно для завтрака, который повторяется каждый день.</p>
      <div class="meal-group" style="margin-top:14px">${items.map((e) => `<div class="item" style="pointer-events:none">${ficHTML(e)}<span class="it"><b>${esc(e.n)}</b><span>${e.g ? r0(e.g) + " г" : qTxt(e.q || 1)}</span></span><span class="kc">${fmt(e.k)}</span></div>`).join("")}</div>`,
      `<button class="btn" id="cb-save">Сохранить · ${fmt(sum)} ккал</button>`);
    $("#cb-save").onclick = () => {
      const n = $("#cb-n").value.trim() || def;
      S.combos = S.combos.filter((c) => c.n !== n);
      S.combos.unshift({ id: uid(), n, items: items.map((e) => ({ n: e.n, cat: e.cat, ok: e.ok, sr: e.sr, g: e.g, q: e.g ? undefined : e.q || 1, k: e.k, p: e.p, f: e.f, c: e.c })) });
      save(); closeSheet(); haptic("ok"); refreshAll(); const a = checkAch(); if (a) celebrate(a); else toast("Набор сохранён");
      setTimeout(() => starPop($(`[data-save="${mealId}"]`)), 300); // звёздочка набора тоже подпрыгивает (2.1.229)
    };
  }
  function comboSheet(id) {
    const c = S.combos.find((x) => x.id === id); if (!c) return;
    const t = c.items.reduce((a, e) => { a.k += e.k; a.p += e.p; a.f += e.f; a.c += e.c; return a; }, { k: 0, p: 0, f: 0, c: 0 });
    // как у одного блюда: заголовок окна общий («Набор»), название набора в карточке, его можно исправить
    setSheet("Набор", `<div class="portion"><div class="pn"><div style="min-width:0;flex:1"><label class="pe-wrap"><input class="pe-name" id="cb-n" value="${esc(c.n)}" maxlength="40" aria-label="Название" enterkeyhint="done">${icon("edit", "pe-ed")}</label><span>${c.items.length} ${plural(c.items.length, "блюдо", "блюда", "блюд")}</span></div></div><div class="kbig"><span class="num">${fmt(t.k)}</span><span class="u">ккал</span></div><div class="macros">${macroTags(t, true)}</div></div>
      <div class="meal-group" style="margin-top:12px">${c.items.map((e) => `<div class="item" style="pointer-events:none">${ficHTML(e)}<span class="it"><b>${esc(e.n)}</b><span>${e.g ? r0(e.g) + " г" : qTxt(e.q || 1)}</span></span><span class="kc">${fmt(e.k)}</span></div>`).join("")}</div>
      ${mealLine("cb-meal", add.meal)}`,
      `<div class="btn-row" style="margin:0"><button class="btn ghost icon-btn" id="cb-del" aria-label="Удалить набор">${icon("trash")}</button><button class="btn" id="cb-add">Добавить · ${fmt(t.k)} ккал</button></div>`, () => renderAdd(-1));
    bindMealLine("cb-meal", (v) => (add.meal = v));
    { const cn = $("#cb-n"); cn.onkeydown = (e) => { if (e.key === "Enter") { e.preventDefault(); cn.blur(); } }; cn.onblur = () => { const v = cn.value.replace(/\s+/g, " ").trim(); if (!v) { cn.value = c.n; return; } if (v !== c.n) { c.n = v; save(); } }; }
    $("#cb-add").onclick = () => { if (addEntries(c.items.map((e) => Object.assign({}, e, { src: "combo" })), add.meal, add.day)) afterAdd(t.k, add.day); };
    $("#cb-del").onclick = () => { const i = S.combos.indexOf(c); S.combos = S.combos.filter((x) => x.id !== id); save(); haptic("medium"); renderAdd(-1);
      toast("Набор удалён", () => { if (!S.combos.some((x) => x.id === id)) S.combos.splice(Math.max(0, i), 0, c); save(); refreshAll(); if (sheetOpen && (add.tab === "home" || add.tab === "mine")) renderAdd(0); }); };
  }

  // ---------- выбор приёма пищи ----------
  const MEAL_HINT = { breakfast: "утром", lunch: "днём", dinner: "вечером", snack: "между приёмами" };
  const mealLine = (id, cur) => `<div class="mline"><span>Приём пищи</span><button class="mchip" id="${id}" data-v="${cur}">${icon(meal(cur).i)}<b>${meal(cur).n}</b>${icon("down", "mc-ch")}</button></div>`;
  function bindMealLine(id, set) {
    const btn = $("#" + id); if (!btn) return;
    btn.onclick = (e) => { e.stopPropagation(); haptic("light"); if (menuOpen && menuOpen.anchor === btn) { menuOpen.close(); return; } mealMenu(btn, btn.dataset.v, (v) => { btn.dataset.v = v; btn.innerHTML = `${icon(meal(v).i)}<b>${meal(v).n}</b>${icon("down", "mc-ch")}`; set(v); }); };
  }
  let menuOpen = null; // открытый выпадающий список: {anchor, close}
  function mealMenu(anchor, cur, cb, opts = null) {
    if (menuOpen) menuOpen.close(true);
    const old = $(".menu"); if (old) old.remove();
    const r = anchor.getBoundingClientRect();
    const m = document.createElement("div"); m.className = "menu";
    m.innerHTML = (opts?.none ? `<button type="button" data-m="" data-notr>${icon("minus")}<span><b>${esc(opts.none)}</b></span></button>` : "") + MEALS.map((x) => `<button data-m="${x.id}" class="${x.id === cur ? "on" : ""}">${icon(x.i)}<span><b>${x.n}</b><em>${MEAL_HINT[x.id]}</em></span>${x.id === cur ? icon("check", "mk") : ""}</button>`).join("");
    document.body.appendChild(m);
    const w = 220, left = Math.min(window.innerWidth - w - 12, Math.max(12, r.right - w));
    m.style.left = left + "px"; m.style.width = w + "px";
    // открываем туда, где помещается целиком, с отступом от краёв экрана
    const vh = window.visualViewport ? window.visualViewport.height : window.innerHeight, mh = m.offsetHeight, gap = 8, pad = 16;
    const fitsBelow = r.bottom + gap + mh <= vh - pad, fitsAbove = r.top - gap - mh >= pad;
    if (fitsBelow || !fitsAbove && vh - r.bottom > r.top) m.style.top = Math.min(r.bottom + gap, vh - pad - mh) + "px";
    else { m.style.top = Math.max(pad, r.top - gap - mh) + "px"; m.classList.add("up"); }
    raf2(() => m.classList.add("on"));
    anchor.classList.add("open");
    if (opts) anchor.setAttribute("aria-expanded","true");
    const close = (now) => {
      if (menuOpen && menuOpen.m === m) menuOpen = null;
      anchor.classList.remove("open"); document.removeEventListener("pointerdown", out, true);
      if (opts) anchor.setAttribute("aria-expanded","false");
      if (now) m.remove(); else { m.classList.remove("on"); setTimeout(() => m.remove(), 250); }
    };
    menuOpen = { anchor, m, close };
    // тап по самой кнопке списка не ловим здесь: его обработает кнопка и закроет список
    const out = (e) => { if (!m.contains(e.target) && !anchor.contains(e.target)) { e.stopPropagation(); close(); } };
    setTimeout(() => document.addEventListener("pointerdown", out, true), 0);
    $$("button", m).forEach((b) => (b.onclick = () => { haptic("sel"); cb(b.dataset.m); close(); }));
  }

  // =====================================================================
  // DETAIL SHEETS
  // =====================================================================
  const fmtD = (d) => d.getDate() + " " + MON[d.getMonth()];
  const fmtDY = (d) => fmtD(d) + (d.getFullYear() !== new Date().getFullYear() ? " " + d.getFullYear() : "");
  let planTop = false;
  function openGoal(after) {
    haptic("light"); openSheet("Цель по весу", "");
    const back = () => { closeSheet(); if (after) after(); };
    planTop = true; if (S.plan) planDetail(back); else planEdit(back);
  }
  const weighDue = () => { if (!S.plan || manualOn()) return false; const last = weightDates().pop(); return !last || dayIndex(todayKey()) - dayIndex(last) >= 7; };
  function goalCardHTML() {
    const pi = planInfo();
    if (!pi) return `<button class="card goal-cta" id="goal-open"><span class="gc-ic">${icon("flag")}</span><span class="gc-t"><b>Поставь цель по весу</b><span>Посчитаю норму под цель и разобью путь на месячные этапы</span></span>${icon("right", "chev")}</button>`;
    const pl = S.plan, st = pi.reached ? null : pi.stage, avg = !!(st && pi.trend && Math.abs(pi.tw - pi.cur) >= 0.05); // 2.1.467: процент этапа по тренду, поэтому и вес слева средний
    return `<button class="card goal-card" id="goal-open">
      <div class="gk-row"><span class="gk-ic">${icon(pl.type === "lose" ? "down-trend" : "muscle")}</span>
        <span class="gk-t"><b>${pl.type === "lose" ? "Похудение" : "Набор массы"}</b><span>${st ? (st.d < new Date() && pi.diff <= -0.1 ? `Этап ${st.n} · отстаёшь на ${dec(r1(-pi.diff))} кг` : `Этап ${st.n} · до ${fmtDY(st.d)}`) : pi.forecast ? `до ${fmtDY(pi.end)}` : "Срок не рассчитан"}</span></span>
        <span class="gk-p num">${Math.round((st ? st.frac : pi.done) * 100)}<small>%</small></span></div>
      <div class="gk-w"><span><em>${avg ? "В среднем" : "Сейчас"}</em><b class="num">${dec(avg ? pi.tw : pi.cur)} кг</b></span>${dotRow(14, "ink gc-dots")}<span style="text-align:right"><em>${st && !st.last ? "Этап" : "Цель"}</em><b class="num">${dec(st ? st.to : pl.target)} кг</b></span></div>
      ${pi.reached ? `<div class="gc-m gc-done">${icon("trophy")}<span>Цель достигнута</span><span class="gc-btn" data-next>Что дальше</span></div>` : weighDue() ? `<div class="gc-m gc-due">${icon("scale")}<span>Пора взвеситься</span><span class="gc-btn" data-weigh>Записать</span></div>` : pi.wrong ? `<div class="gc-m gc-due">${icon("info")}<span>Вес ${pi.sign < 0 ? "выше" : "ниже"} старта на ${dec(Math.abs(pi.tw - pl.start))} кг</span><span class="gc-btn" data-check>Что делать</span></div>` : `<div class="gc-m">${icon("flag")}<span>${!pi.forecast ? NO_GOAL_ETA : st && st.last ? `Последний этап, финиш к ${fmtDY(pi.end)}` : `Цель: ${dec(pl.target)} кг к ${fmtDY(pi.end)}`}</span></div>`}
    </button>`;
  }
  const NO_GOAL_ETA = "При текущей расчётной норме нельзя оценить срок этой цели.";
  function goalStatus(pi) {
    if (pi.reached) return { t: "Достигнута", cls: "ok" };
    if (!pi.forecast) return { t: "Срок не рассчитан", cls: "warn" };
    if (pi.diff <= -0.6) return { t: "Отстаёшь на " + dec(-pi.diff) + " кг", cls: "warn" };
    if (pi.diff >= 0.6) return { t: "Впереди на " + dec(pi.diff) + " кг", cls: "ok" };
    return { t: "По плану", cls: "ok" };
  }
  function bindGoalCard(back) {
    const b = document.querySelector(back ? "#sheet #goal-open" : "#goal-open:not([data-home])"); if (!b) return;
    if (S.plan) { const pi = planInfo(); setDots(b.querySelector(".gc-dots"), pi.stage && !pi.reached ? pi.stage.frac : pi.done, 1); }
    b.onclick = (e) => { if (e.target.closest("[data-weigh]")) { weightSheet(); return; } if (!back) { openGoal(); return; } haptic("light"); if (S.plan) planDetail(back); else planEdit(back); };
  }
  function planDetail(back) {
    if (!S.plan) { planEdit(back); return; } // 2.1.433: журнал ошибок «reading 'reached'» (Android): окно цели открывали, когда цели уже нет
    const pi = planInfo(), pl = S.plan, st = goalStatus(pi), nm = { k: norm().k + trainRest().rest }; // 2.1.357: как в профиле, норма обычного дня
    const body = `
      <div class="d-hero g-carb">
        <div class="c-head"><span class="c-title"><span class="ic">${aIcon(pi.reached ? "trophy" : pl.type === "lose" ? "down-trend" : "muscle")}</span>${pl.type === "lose" ? "Похудение" : "Набор массы"}</span><span class="chip">${st.t}</span></div>
        <div class="big"><span class="num" id="pd-p">0</span><span class="of">% всего пути</span></div>
        ${dotRow(24)}
        <div class="card-s" style="margin-top:14px;color:#fff;opacity:.9">Процент считается по среднему весу.</div>
        <div class="stats3"><div><span>Старт</span><b class="num">${dec(pl.start)} кг</b></div><div><span>Средний</span><b class="num">${dec(pi.tw)} кг</b></div><div><span>Цель</span><b class="num">${dec(pl.target)} кг</b></div></div>
      </div>
      <div class="gap"></div>
      <div class="card"><div class="card-t">План</div>
        <div class="card-s" style="margin-top:6px">${pi.forecast ? `Темп ${["спокойный", "умеренный", "быстрый"][pl.pace] || "умеренный"}: около ${dec(pi.km)} кг в месяц. Финиш примерно ${fmtD(pi.end)} ${pi.end.getFullYear()}. Норма по плану: ${fmt(nm.k)} ккал в день.` : NO_GOAL_ETA}</div>
        <div class="msl">${pi.ms.map((m, i) => `<div class="${m.ok ? "ok" : m.cur ? "cur" : m.past ? "miss" : ""}"><span class="mk">${m.ok ? icon("check") : i + 1}</span><span class="ml"><b>${cap(MONN[m.d.getMonth()])}</b><em>до ${fmtDY(m.d)}</em></span><span class="mv">${m.ok ? "пройден" : `${dec(m.exp)} кг`}</span></div>`).join("")}</div>
      </div>
      ${pi.forecast || pi.reached ? `<p class="note">${planNote(pi)}</p>` : ""}
      <div class="list">
        <button class="prow" id="pd-edit"><span class="pi">${icon("edit")}</span><span class="pl"><b>Изменить цель</b></span><span class="pv">${icon("right")}</span></button>
        <button class="prow" id="pd-re"${pi.forecast ? "" : " disabled"}><span class="pi">${icon("refresh")}</span><span class="pl"><b>Пересчитать от текущего веса</b><span>Старт сегодня, цель та же</span></span></button>
        <button class="prow danger" id="pd-del"><span class="pi t-pro">${icon("trash")}</span><span class="pl"><b>Удалить цель</b></span></button>
      </div>`;
    setSheet("Цель по весу", body, "", planTop ? null : back, planTop ? 0 : 1); planTop = false;
    countUp($("#pd-p"), Math.round(pi.done * 100), { from: 0, dur: 900, force: true });
    setDots($(".d-hero .drow"), pi.done, 1);
    $("#pd-edit").onclick = () => planEdit(() => planDetail(back));
    $("#pd-re").onclick = () => { // 2.1.395: сначала подтверждение (владелец: пересчёт сбрасывал прогресс от одного нажатия)
      setSheet("Пересчитать план?", `<div class="alert"><span class="ins-ic t-pro">${icon("refresh")}</span><div><b>Прогресс начнётся заново</b>Стартом станет текущий вес ${dec(r1(planInfo().tw))} кг и сегодняшний день, этапы рассчитаются заново. Цель ${dec(S.plan.target)} кг останется. Записи еды и история веса не изменятся.</div></div>`, `<div class="btn-row" style="margin:0"><button class="btn ghost" id="pr-no">Отмена</button><button class="btn" id="pr-yes">Пересчитать</button></div>`, () => planDetail(back), 1);
      $("#pr-no").onclick = () => planDetail(back);
      $("#pr-yes").onclick = () => { const was = { start: S.plan.start, startDate: S.plan.startDate, auto: S.plan.auto }; S.plan.start = r1(planInfo().tw); S.plan.startDate = todayKey(); S.plan.auto = todayKey(); save(); haptic("ok"); planDetail(back);
        toast("План пересчитан", () => { if (!S.plan) return; Object.assign(S.plan, was); save(); refreshAll(); if (sheetOpen && $("#pd-del")) planDetail(back); }); };
    };
    $("#pd-del").onclick = () => { // сначала подтверждение (решение владельца 26.11: цель не должна пропадать от одного нажатия)
      setSheet("Удалить цель?", goalWarnHTML(S.plan), `<div class="btn-row" style="margin:0"><button class="btn ghost" id="pd-no">Отмена</button><button class="btn danger" id="pd-yes">Удалить</button></div>`, () => planDetail(back), 1);
      $("#pd-no").onclick = () => planDetail(back);
      $("#pd-yes").onclick = () => { S.plan = null; save(); haptic("medium"); toast("Цель удалена"); back(); };
    };
  }
  function planEdit(back, fresh = false) {
    const cw = curWeight(), ex = fresh ? null : S.plan;
    const st = ex ? { type: ex.type, target: ex.target, pace: ex.pace } : { type: S.profile.goal === "lose" ? "lose" : "gain", target: 0, pace: 1 };
    if (!ex) st.target = r1(cw + (st.type === "lose" ? -4 : 3));
    const minW = r1(18.5 * Math.pow(S.profile.height / 100, 2));
    // A recorded current weight is not a prescribed target. Allow honest
    // logging, but don't generate an ordinary automatic goal for a minor
    // or an adult whose current BMI is below the adult reference range.
    const requiresCare = () => S.profile.age < 20
      ? "До 20 лет цель по весу лучше согласовать со специалистом: нормы зависят от возраста и пола."
      : cw / Math.pow(S.profile.height / 100, 2) < 18.5
        ? "При таком низком весе цель и питание лучше согласовать с врачом. Автоматический план не рассчитан."
        : "";
    const body = `
      ${segHTML("ptype", [["gain", "Набрать вес"], ["lose", "Сбросить вес"]], st.type)}
      <div class="portion" style="margin-top:8px;display:flex;flex-direction:column;align-items:center;padding:26px 22px">
        <div class="card-s">Сейчас ${dec(cw)} кг · целевой вес</div>
        <div style="margin-top:14px">${stepperHTML("target", st.target, "кг", 0.5, "big")}</div>
      </div>
      <div class="subh">Темп</div>
      ${segHTML("pace", PACE_N.map((n, i) => [String(i), n]), String(st.pace))}
      <div class="gap"></div>
      <div class="card" id="pe-sum"></div>`;
    setSheet(ex ? "Изменить цель" : "Новая цель", body, `<button class="btn" id="pe-save">${ex ? "Сохранить" : "Поставить цель"}</button>`, planTop ? null : back, planTop ? 0 : 1); planTop = false;
    const root = $("#sh-body");
    // Границы не переставляем, когда по этому направлению нельзя задать цель.
    // No arbitrary percent ceiling on a long-term goal; the existing
    // rate, energy-gap/floor checks and monthly milestones set its duration.
    const lim = () => st.type === "lose" ? [Math.max(30, minW), r1(cw - 0.5)] : [r1(cw + 0.5), 250];
    const upd = () => {
      const [lo, hi] = lim(), blocked = lo > hi;
      $("#pe-save").disabled = blocked;
      if (blocked) {
        st.target = cw;
        $('[data-step="target"] [data-v]').textContent = dec(cw);
        const warn = st.type === "lose" ? `Для цели снижения веса минимальный вес около ${dec(minW)} кг.` : "Нельзя задать цель набора выше 250 кг.";
        $("#pe-sum").innerHTML = `<div class="ps-warn">${icon("info")}<span>${warn}</span></div>`;
        return;
      }
      st.target = clamp(st.target, lo, hi);
      $('[data-step="target"] [data-v]').textContent = dec(st.target);
      const care = requiresCare();
      if (care) {
        $("#pe-save").disabled = true;
        $("#pe-sum").innerHTML = `<div class="ps-warn">${icon("info")}<span>${care}</span></div>`;
        return;
      }
      const pl = { type: st.type, start: cw, startDate: todayKey(), target: st.target, pace: st.pace };
      if (planEnergyGap(pl) <= 0) {
        $("#pe-save").disabled = true;
        $("#pe-sum").innerHTML = `<div class="ps-warn">${icon("info")}<span>При текущей расчётной норме нельзя оценить срок этой цели.</span></div>`;
        return;
      }
      const pi = planInfo(pl), k = calcNorm(S.profile, pl).k, months = Math.round(pi.weeks / 4.345 * 10) / 10;
      let warn = "";
      if (planKgWeekEff(pl) < planKgWeek(pl) - 0.01) warn = "Для твоих параметров быстрее нельзя: норма упёрлась в безопасный минимум калорий. Срок посчитан по реальному темпу.";
      else if (pi.total > cw * 0.2) warn = "Большая цель. Лучше разбить её на несколько этапов и начать с первого.";
      else if (st.type === "gain" && st.pace === 2) warn = "Быстрый набор чаще идёт в жир. Для мышц обычно хватает умеренного темпа.";
      $("#pe-sum").innerHTML = `<div class="ps-row"><span>В месяц</span><b>${st.type === "lose" ? "−" : "+"}${dec(pi.km)} кг</b></div><div class="ps-row"><span>Срок</span><b>${months < 1 ? "меньше месяца" : "≈ " + dec(months) + " " + plural(Math.ceil(months), "месяц", "месяца", "месяцев")}</b></div><div class="ps-row"><span>Финиш</span><b>${fmtD(pi.end)} ${pi.end.getFullYear()}</b></div><div class="ps-row"><span>Норма в день</span><b>${fmt(k)} ккал</b></div>${warn ? `<div class="ps-warn">${icon("info")}<span>${warn}</span></div>` : ""}`;
    };
    bindSeg(root, "ptype", (v) => { st.type = v; st.target = r1(cw + (v === "lose" ? -4 : 3)); upd(); });
    bindSeg(root, "pace", (v) => { st.pace = +v; upd(); });
    bindSteppers(root, st, { get target() { const [lo, hi] = lim(); return lo > hi ? [cw, cw] : [lo, hi]; } }, upd);
    upd();
    $("#pe-save").onclick = () => {
      const [lo, hi] = lim(), candidate = { type: st.type, start: cw, startDate: todayKey(), target: st.target, pace: st.pace, pref: st.pace, kadj: 0, botPace: false };
      if (requiresCare() || lo > hi || st.target < lo || st.target > hi || planEnergyGap(candidate) <= 0) return;
      S.plan = candidate;
      // После отката новая цель бывает правильной от текущего веса, но в обратную сторону от прежнего старта.
      if (ex && ex.type === st.type && (st.type === "lose" ? st.target < ex.start : st.target > ex.start)) {
        S.plan.start = ex.start; S.plan.startDate = ex.startDate; if (ex.since) S.plan.since = ex.since;
        if (ex.brk) S.plan.brk = ex.brk; if (ex.brks) S.plan.brks = ex.brks;
      }
      if (ex && ex.type === st.type) { S.plan.kadj = ex.kadj || 0; if (ex.auto) S.plan.auto = ex.auto; } // поправка бота это знание о расходе человека: при новой цели того же вида сохраняется
      S.profile.goal = st.type; S.profile.manual.on = false; save(); haptic("ok"); toast("Цель поставлена");
      const a = checkAch(); if (a) celebrate(a);
      if (S.plan) planDetail(back);
    };
  }
  // среднее съеденное за последние дни с записями (без сегодняшнего)
  function recentEat(n) {
    const ks = []; for (let d = addDays(new Date(), -1), i = 0; i < n; i++, d = addDays(d, -1)) { const k = dkey(d); if (isLogged(k)) ks.push(k); }
    if (ks.length < 4) return null;
    // Сравниваем еду с нормами тех же записанных дней, а не сегодняшней общей цифрой.
    return { n: ks.length, avg: ks.reduce((a, k) => a + totals(k).k, 0) / ks.length, norm: ks.reduce((a, k) => a + dayNorm(k), 0) / ks.length };
  }
  function planCheck() {
    const pi = planInfo(), pl = S.plan; if (!pi || manualOn()) return;
    const lose = pl.type === "lose", wr = wRate(), rapidLoss = !!(lose && wr && wr.pct <= -1);
    let ic = "check", tone = "ok", t = "", txt = "", acts = "";
    if (pi.reached) { ic = "trophy"; t = "Цель достигнута"; txt = `Можно поставить новую цель или перейти на поддержание: норма пересчитается без ${lose ? "дефицита" : "профицита"}.`; acts = `<button class="btn ghost" data-pc="keep">Поддерживать вес</button><button class="btn" data-pc="new">Новая цель</button>`; }
    else if (rapidLoss && (pi.diff < 0.6 || brkOn())) {
      // Недавний резкий спад важнее отставания за весь срок: не предлагаем менять план ради скорости.
      ic = "info"; tone = "warn"; t = "Вес уходит очень быстро";
      txt = `Недавний тренд: около ${dec(r1(Math.abs(wr.kgw)))} кг в неделю. Если быстрый спад продолжается или самочувствие ухудшается, стоит обсудить это с врачом.`;
      acts = `<button class="btn" data-pc="ok">Понятно</button>`;
    }
    else if (brkOn()) { ic = "sofa"; t = "Неделя на поддержании"; txt = "План сдвинут на эти дни."; acts = `<button class="btn" data-pc="ok">Понятно</button>`; }
    else if (!pi.forecast) { ic = "info"; tone = "warn"; t = "Срок не рассчитан"; txt = NO_GOAL_ETA; acts = `<button class="btn" data-pc="ok">Понятно</button>`; }
    else if (pi.wk < 2 && Math.abs(pi.diff) >= 0.6) { t = "Вес записан"; txt = `Сейчас ${dec(pi.cur)} кг. В первые две недели вес заметно колеблется из-за воды и соли, поэтому темп оцениваем позже. Держись нормы и взвешивайся утром натощак.`; acts = `<button class="btn" data-pc="ok">Понятно</button>`; }
    else if (pi.diff <= -0.6) {
      ic = "info"; tone = "warn";
      const wrong = pi.wrong, eat = recentEat(14), nk = eat?.norm || norm().k;
      const over = eat && (lose ? eat.avg > nk * 1.05 : eat.avg < nk * 0.95), lowLog = lose && eat && eat.avg < nk * 0.9;
      // 27.11: на похудении отставание объясняем спокойно и подстраиваемся, а не просим ускориться.
      // Небольшое отставание (до 1,2 кг) это обычные колебания воды; если норма уже на безопасном минимуме, предлагаем сдвинуть срок
      const small = !wrong && !over && !lowLog && pi.diff > -1.2, cn = calcNorm(), atFloor = lose && !manualOn() && cn.k <= Math.max(cn.bmr * 0.9, S.profile.sex === "f" ? 1200 : 1500) + 10;
      t = wrong ? "Вес идёт в другую сторону" : `Отстаёшь на ${dec(-pi.diff)} кг`;
      txt = (wrong ? `${lose ? "+" : "−"}${dec(Math.abs(pi.tw - pl.start))} кг от старта, по плану сейчас ${dec(pi.expected)} кг. ` : `По плану сейчас ${dec(pi.expected)} кг. `)
        + (over ? `За последние ${eat.n} ${plural(eat.n, "день", "дня", "дней")} в среднем ${fmt(eat.avg)} ккал при норме ${fmt(nk)}. ${lose ? "Поэтому вес и не снижается. Держись нормы, и он пойдёт вниз." : "Добирай норму каждый день, иначе массе не из чего расти."}`
          : small ? "Небольшое отставание нормально: вес колеблется день ото дня из-за воды и соли. Держись нормы, обычно через неделю-две всё выравнивается."
          : eat && lose && atFloor ? "Калории в норме, а вес идёт медленнее плана. Норма уже на безопасном минимуме, снижать её дальше не стоит. Лучше пересчитать план: срок сдвинется, но вес будет уходить без вреда для здоровья."
          : eat && lose ? `Калории в норме, а вес идёт медленнее плана. Так бывает: расход у всех разный. Проверь, что записываешь всё, включая масло, соусы и напитки. ${adaptInfo() ? "Nomi уже может уточнить норму по твоим данным: подсказка на главном экране." : "Если отставание сохранится, Nomi сам подстроит норму по твоим данным."}`
          : eat ? "Калории в норме, значит часть еды не попадает в дневник. Пересчитай план, чтобы этапы снова стали реальными."
          : "Записывай питание каждый день, тогда станет видно, в чём причина.");
      if (lowLog) txt = "В дневнике меньше калорий, чем по плану. Проверь, все ли приёмы пищи записаны. По неполным записям нельзя судить о питании.";
      acts = small || lowLog ? `<button class="btn" data-pc="ok">Понятно</button>`
        : `<button class="btn ghost" data-pc="shift">Пересчитать план</button>${!lose && !over && pl.pace < 2 && !wrong ? `<button class="btn" data-pc="faster">Ускорить темп</button>` : `<button class="btn" data-pc="ok">Понятно</button>`}`;
    }
    else if (pi.diff >= 0.6) {
      // 2.1.314 (владелец): если опережаем план безопасно и калории в норме, можно пересчитать план вперёд.
      // Безопасно = не быстрее 1% веса в неделю на похудении и 0,5% на наборе (те же пределы, что у совета fastw), 3+ недели с начала цели, тренд по 3+ взвешиваниям за 14+ дней (wRate)
      ic = "rocket"; t = `Впереди на ${dec(pi.diff)} кг`;
      const eat = recentEat(14), nk = eat?.norm || norm().k, man = manualOn();
      const offEat = !!eat && !man && (lose ? eat.avg < nk * 0.9 : eat.avg > nk * 1.1);
      const fast = !!wr && (lose ? wr.pct <= -1 : wr.pct >= 0.5);
      const kw = wr ? dec(r1(Math.abs(wr.kgw))) : "";
      const safe = !offEat && !fast && !!eat && !!wr && pi.wk >= 3 && Math.abs(eat.avg - nk) <= nk * 0.1 && (lose ? wr.kgw < 0 : wr.kgw > 0);
      const slow = pl.pace > 0 ? `<button class="btn ghost" data-pc="slower">Замедлить темп</button>` : "";
      if (offEat) {
        txt = lose ? `За последние 2 недели в среднем ${fmt(eat.avg)} ккал при норме ${fmt(nk)}, поэтому вес уходит быстрее плана. Слишком быстрое похудение вредно: вместе с жиром уходят мышцы, может упасть самочувствие, а вес потом легко возвращается. Лучше держаться нормы.`
          : `За последние 2 недели в среднем ${fmt(eat.avg)} ккал при норме ${fmt(nk)}, поэтому вес растёт быстрее плана. При таком наборе лишнее в основном уходит в жир, а не в мышцы. Лучше держаться нормы.`;
        acts = `<button class="btn" data-pc="ok">Понятно</button>`;
      } else if (safe) {
        txt = lose ? `Калории в норме, а вес уходит быстрее плана, около ${kw} кг в неделю. Это безопасный темп. Можно пересчитать план, и этапы сдвинутся раньше.`
          : `Калории в норме, а вес растёт быстрее плана, около ${kw} кг в неделю. Это безопасный темп. Можно пересчитать план, и этапы сдвинутся раньше.`;
        acts = `<button class="btn ghost" data-pc="shift">Пересчитать план</button><button class="btn" data-pc="ok">Оставить как есть</button>`;
      } else if (fast) {
        txt = lose ? `Вес уходит быстрее безопасного темпа, около ${kw} кг в неделю. Вместе с жиром уходят мышцы, а вес потом легко возвращается. Лучше немного замедлиться.`
          : `Вес растёт быстрее безопасного темпа, около ${kw} кг в неделю. Лишнее чаще уходит в жир, а не в мышцы. Лучше немного замедлиться.`;
        acts = slow + `<button class="btn" data-pc="ok">${slow ? "Оставить как есть" : "Понятно"}</button>`;
      } else {
        txt = `Темп выше плана. ${lose ? "Если чувствуешь сильный голод или упадок сил, лучше немного замедлиться." : "Если вместе с весом заметно растёт талия, лучше немного замедлиться, чтобы набирать в основном мышцы."}`;
        acts = slow + `<button class="btn" data-pc="ok">${slow ? "Оставить как есть" : "Понятно"}</button>`;
      }
    }
    else { t = "Всё по плану"; txt = `Сейчас ${dec(pi.cur)} кг, по плану ${dec(pi.expected)} кг. Норма остаётся прежней, продолжай в том же духе.`; acts = `<button class="btn" data-pc="ok">Отлично</button>`; }
    setSheet("Сверка с целью", `<div class="pc-hero"><span class="pc-ic ${tone}">${icon(ic)}</span><b>${t}</b><p>${txt}</p></div>
      <div class="card"><div class="ps-row"><span>Сейчас</span><b>${dec(pi.cur)} кг</b></div>${pi.trend ? `<div class="ps-row"><span>Тренд веса</span><b>${dec(r1(pi.tw))} кг</b></div>` : ""}${pi.forecast ? `<div class="ps-row"><span>По плану</span><b>${dec(pi.expected)} кг</b></div>` : ""}<div class="ps-row"><span>Цель</span><b>${dec(pl.target)} кг</b></div><div class="ps-row"><span>Пройдено</span><b>${Math.round(pi.done * 100)}%</b></div></div>`, `<div class="btn-row pc-acts" style="margin:0">${acts}</div>`, null, 1);
    $$("[data-pc]").forEach((b) => (b.onclick = () => {
      const a = b.dataset.pc; haptic("ok");
      if (a === "shift" || a === "faster" || a === "slower") S.plan.auto = todayKey(); // человек сам поменял план: бот оценивает его не раньше чем через 6 недель
      if (a === "shift") { planSlip(); toast("План пересчитан, прогресс сохранён"); }
      if (a === "faster") { S.plan.pace++; S.plan.pref = S.plan.pace; S.plan.botPace = false; planSlip(); toast("Темп ускорен, норма обновлена"); }
      if (a === "slower") { S.plan.pace--; S.plan.pref = S.plan.pace; S.plan.botPace = false; planSlip(); toast("Темп снижен, норма обновлена"); }
      if (a === "keep") { S.plan = null; S.profile.goal = "keep"; toast("Режим поддержания"); }
      if (a === "new") { planTop = false; planEdit(planCheck, true); return; }
      save();
      closeSheet(); if (cur === "today") updateToday(); if (cur === "history") drawWeight();
    }));
  }
  // ---------- пройден месячный этап цели: короткий праздник ----------
  function checkStage() {
    const pl = S.plan; if (!pl || !S.game || manualOn()) return;
    const pi = planInfo(); if (!pi.forecast) return;
    // 2.1.536, разово и только для аккаунта «А»: этап, засчитанный ночью из-за сдвига тренда, снимаем по строгому порогу (без запаса 0,5 кг)
    const fixK = "porsiya.v1.fix536";
    try { if (!localStorage.getItem(fixK) && String(tg && tg.initDataUnsafe && tg.initDataUnsafe.user && tg.initDataUnsafe.user.id) === "7522707503") { const tw0 = pi.tw, strict = pi.ms.filter((m) => pi.sign * (r1(tw0) - m.exp) >= 0).length; if (pl.ms && strict < (+pl.ms.c || 0)) { pl.ms.c = strict; pl.ms.finish = false; save(); } localStorage.setItem(fixK, "1"); } } catch (e) {}
    const ok = pi.ms.filter((m) => m.ok).length, sig = [pl.type, pl.start, pl.startDate, pl.target, pl.pace, pi.hid].join("|");
    // n не уменьшается: колебания веса вокруг границы этапа не дают повторных поздравлений
    if (!pl.ms || pl.ms.sig !== sig) { pl.ms = { sig, n: ok, c: ok, finish: pi.reached }; save(); return; }
    if (pl.ms.c !== ok || !!pl.ms.finish !== pi.reached) { pl.ms.c = ok; pl.ms.finish = pi.reached; save(); } // сейчас пройдено этапов (с учётом отката)
    if (ok <= pl.ms.n || pi.reached) { if (pi.reached && ok > pl.ms.n) { pl.ms.n = ok; save(); } return; }
    const passed = pi.ms[ok - 1], from = ok > 1 ? pi.ms[ok - 2].exp : pi.msFrom, dw = Math.abs(passed.exp - from);
    pl.ms.n = ok; save();
    stageCeleb(pi, ok);
  }
  // пройденный этап — отдельный экран, а не плашка: этап идёт около месяца
  let stageClose = null, stageBusy = false; const afterStage = [];
  function stageCeleb(pi, ok) {
    const pl = S.plan, lose = pl.type === "lose", sg = lose ? "−" : "+", total = pi.ms.length, nx = pi.stage;
    const done = Math.max(0, r1((lose ? -1 : 1) * (pi.cur - pl.start))), days = Math.max(1, Math.round((Date.now() - +fromKey(pi.since)) / 864e5));
    const seg = pi.ms.map((m, i) => `<i class="${i < ok - 1 ? "on" : i === ok - 1 ? "now" : ""}"></i>`).join("");
    const burst = Array.from({ length: 14 }, (_, i) => `<i style="--a:${i * 360 / 14}deg"></i>`).join("");
    if (stageBusy) return; stageBusy = true;
    setTimeout(() => {
      haptic("ok");
      const el = document.createElement("div"); el.className = `celeb stg ${lose ? "lose" : "gain"}`;
      el.innerHTML = `<div class="cb-card" role="dialog" aria-modal="true">
        <span class="cb-burst">${burst}</span>
        <span class="cb-ic">${icon("flag")}</span>
        <em>${lose ? "Похудение" : "Набор массы"} · этап ${ok} из ${total}</em>
        <b>Этап пройден</b>
        <p>${sg}${dec(r1(Math.abs(pi.ms[ok - 1].exp - (ok > 1 ? pi.ms[ok - 2].exp : pi.msFrom))))} кг за этап. ${nx ? `Следующий этап: ${dec(nx.to)} кг к\u00a0${fmtDY(nx.d)}.` : `Остался последний шаг до цели ${dec(pl.target)} кг.`}</p>
        <div class="stg-seg">${seg}</div>
        <div class="stg-st"><div><em>В пути</em><b>${days} ${plural(days, "день", "дня", "дней")}</b></div><div><em>${lose ? "Сброшено" : "Набрано"}</em><b>${dec(done)} кг</b></div><div><em>До цели</em><b>${dec(Math.max(0, r1(Math.abs(pl.target - pi.cur))))} кг</b></div></div>
        <button class="btn" id="stg-ok">Продолжить</button>
        <button class="lnk" id="stg-goal">Открыть цель</button>
      </div>`;
      document.body.appendChild(el); raf2(() => el.classList.add("on"));
      const close = (then) => { if (!stageClose) return; stageClose = null; el.classList.remove("on"); setTimeout(() => el.remove(), 400); updateBack(); if (then) setTimeout(then, 250);
        setTimeout(() => { stageBusy = false; afterStage.splice(0).forEach((f) => f()); }, then ? 900 : 450); };
      stageClose = () => close();
      el.onclick = (e) => { if (e.target === el) close(); };
      $("#stg-ok", el).onclick = () => close();
      $("#stg-goal", el).onclick = () => close(() => { if (sheetOpen) closeSheet(); setTimeout(openGoal, sheetOpen ? 300 : 0); });
      updateBack();
    }, 700);
  }
  // ---------- итоги месяца: сторис как Spotify Wrapped ----------
  const wrapOn = () => true; // итоги месяца для всех (нужно хотя бы 3 дня с записями за месяц, см. wrapData)
  const wrapKey = (y, m) => `${y}-${pad(m + 1)}`;
  function wrapData(y, m, beforeDay) {
    const dim = new Date(y, m + 1, 0).getDate(), keys = [];
    for (let i = 1; i <= dim; i++) keys.push(dkey(new Date(y, m, i)));
    if (beforeDay) while (keys.length && keys.at(-1) >= beforeDay) keys.pop();
    const logged = keys.filter(isLogged); if (logged.length < 3) return null;
    const firstEver = Object.keys(S.days).filter(isLogged).sort()[0] || keys[0];
    const base = keys.filter((k) => k >= firstEver).length;
    let best = 0, run = 0; keys.forEach((k) => { if (isLogged(k)) { run++; best = Math.max(best, run); } else if (!isFrozen(k)) run = 0; });
    let entries = 0, photos = 0, kSum = 0, pctSum = 0, pSum = 0, inNorm = 0, nkSum = 0, proDays = 0; const nmSum = { p: 0, f: 0, c: 0 }; const dish = {};
    logged.forEach((k) => {
      const arr = S.days[k], t = totals(k), nk = Object.assign({}, normFor(k), { k: dayNorm(k) });
      entries += arr.length; photos += arr.filter((e) => e.src === "photo").length; kSum += t.k; pctSum += t.k / (nk.k || 1); pSum += t.p / (nk.p || 1);
      if (Math.abs(t.k - nk.k) <= nk.k * 0.1) inNorm++; nkSum += nk.k || 0; if (t.p >= (nk.p || 0) * 0.9) proDays++; ["p", "f", "c"].forEach((x) => (nmSum[x] += nk[x] || 0));
      const wk = (n) => nameKey(n) || String(n || "").trim(); /* 2.1.563: названия только из эмодзи тоже считаются блюдом, иначе итоги падали */ const seen = new Set(); arr.forEach((e) => { const id = wk(e.n); if (!id || seen.has(id)) return; seen.add(id); const x = (dish[id] = dish[id] || { n: String(e.n || "").trim(), c: 0, k: 0, L: [] }); x.c++; }); arr.forEach((e) => { const x = dish[wk(e.n)]; if (x) { x.k += e.k; x.L.push(e); } }); // как в «Главных источниках»: порядок слов, регистр, отварная/варёная не важны
    });
    const top = Object.values(dish).sort((a, b) => b.c - a.c || b.k - a.k).slice(0, 5).map((x) => ({ n: nameOf(x.L) || x.n, c: x.c, k: x.k })); // показываем название, которое записывали чаще
    const ws = weightDates().filter(k => k >= keys[0] && k <= keys.at(-1)).map(k => [k, S.weights[k]]);
    const before = weightAt(dkey(new Date(y, m, 0)));
    const wPts = (before != null && ws.length ? [[dkey(new Date(y, m, 0)), before]] : []).concat(ws);
    const w = wPts.length >= 2 ? { from: wPts[0][1], to: wPts[wPts.length - 1][1], pts: wPts.map((x) => x[1]) } : null;
    const goal = S.plan && S.plan.startDate <= keys[keys.length - 1] ? S.plan.type : S.profile.goal, n = logged.length; // 2.1.563: цель, поставленная позже месяца, его итоги не меняет
    const half = Math.ceil(dim / 2), h1 = logged.filter((k) => +k.slice(8) <= half).length, h2 = n - h1;
    const d = { y, m, key: wrapKey(y, m), dim, base, keys, n, best, entries, photos, top, w, goal, avgK: kSum / n, pct: nkSum ? kSum / nkSum : pctSum / n, pro: pSum / n, proDays, nmAvg: { p: nmSum.p / n, f: nmSum.f / n, c: nmSum.c / n }, inNorm }; // 2.1.330: % нормы = средние ккал / средняя норма дня (как число на экране), БЖУ от нормы каждого дня
    // ритм дня, БЖУ, дни недели, будни и выходные
    let mealsN = 0; const lu = [];
    const hours = Array(24).fill(0), wdN = Array(7).fill(0), bf = [], dn = [], tot = { k: 0, p: 0, f: 0, c: 0 }; let late = 0, wkK = 0, wkN = 0, weK = 0, weN = 0;
    logged.forEach((k) => {
      const arr = S.days[k], t = totals(k), wd = fromKey(k).getDay(); wdN[wd]++;
      ["k", "p", "f", "c"].forEach((x) => (tot[x] += t[x]));
      if (wd === 0 || wd === 6) { weK += t.k; weN++; } else { wkK += t.k; wkN++; }
      arr.forEach((e) => { const h = new Date(e.t).getHours(); hours[h] += Math.max(0, +e.k || 0); }); // 2.1.328: по калориям, а не по числу блюд
      const mins = (m) => { const xs = arr.filter((e) => e.meal === m).map((e) => { const x = new Date(e.t); return x.getHours() * 60 + x.getMinutes(); }); return xs.length ? Math.min(...xs) : null; };
      const b = mins("breakfast"), dd = mins("dinner"), ln = mins("lunch"); if (b != null) bf.push(b); if (dd != null) dn.push(dd); if (ln != null) lu.push(ln);
      mealsN += new Set(arr.map((e) => e.meal)).size;
      if (arr.reduce((a, e) => a + (new Date(e.t).getHours() >= 22 ? +e.k || 0 : 0), 0) >= 150) late++; // 2.1.330: поздно = после 22:00 съедено 150+ ккал, а не любая мелочь
    });
    const avgT = (a) => (a.length ? Math.round(a.reduce((x, y) => x + y, 0) / a.length) : null);
    Object.assign(d, { lu: avgT(lu), meals: mealsN / n, topH: hours.indexOf(Math.max(...hours)), hours, late, bf: avgT(bf), dn: avgT(dn), tot, uniq: Object.keys(dish).length, topWd: wdN.indexOf(Math.max(...wdN)),
      weDiff: wkN && weN && wkK > 0 ? Math.round(((weK / weN) / (wkK / wkN) - 1) * 100) : null, wMin: ws.length ? Math.min(...ws.map((x) => x[1])) : null, wMax: ws.length ? Math.max(...ws.map((x) => x[1])) : null, wN: ws.length });
    const wd = w ? r1(w.to - w.from) : 0, toGoal = w && ((goal === "lose" && wd <= -1) || (goal === "gain" && wd >= 0.8));
    d.type = n / base >= 0.8 && inNorm / n >= 0.6 ? ["precise", "В точку", "Почти каждый день в пределах нормы. Так и выглядит стабильный результат.", "cal"]
      : d.proDays / n >= 0.7 ? ["protein", "Белок под контролем", "Белок закрыт почти каждый день. Это главное для мышц и сытости.", "pro"]
      : toGoal ? [goal === "lose" ? "minus" : "plus", "Курс на цель", "Вес уверенно идёт в нужную сторону. Темп стоит сохранить.", "carb"]
      : h2 >= h1 + 4 ? ["comeback", "Разгон", "Вторая половина месяца заметно сильнее первой.", "fat"]
      : n / base >= 0.8 ? ["diary", "Стабильность", "Дневник почти без пропусков. Привычка уже сложилась.", "carb"]
      : ["streak", "Начало пути", "Каждый записанный день делает картину точнее.", "cal"];
    // 2.1.321 (владелец): «характер месяца» для нового вида итогов: прозвище и иллюстрация в стиле достижений (ACH_ART по первому полю)
    d.nick = n / base >= 0.8 && inNorm / n >= 0.6 ? ["precise", "Мастер точности", "Почти каждый день в пределах нормы. Так и выглядит стабильный результат.", "cal"]
      : d.proDays / n >= 0.7 ? ["protein", "Белковый стратег", "Белок закрыт почти каждый день. Мышцы и сытость под контролем.", "pro"]
      : toGoal ? [goal === "lose" ? "minus" : "plus", "Охотник за целью", "Вес уверенно идёт в нужную сторону. Темп стоит сохранить.", "carb"]
      : photos >= 30 && photos / (entries || 1) >= 0.6 ? ["photo", "Фотограф еды", "Больше половины блюд записано по фото. Быстро и без лишних цифр.", "fat"]
      : d.uniq > 30 ? ["variety", "Гурман-исследователь", "За месяц больше 30 разных блюд. Разнообразие помогает получать всё нужное.", "pro"]
      : d.bf != null && d.bf < 8 * 60 ? ["early", "Ранняя пташка", "Завтрак обычно до 8 утра. Хорошее начало дня.", "carb"]
      : d.late >= 8 ? ["eve", "Ночной гурман", "Часто ешь после 22:00. Попробуй сдвигать последний приём пищи пораньше.", "fat"]
      : h2 >= h1 + 4 ? ["comeback", "Мастер разгона", "Вторая половина месяца заметно сильнее первой.", "fat"]
      : n / base >= 0.8 ? ["diary", "Хранитель дневника", "Дневник почти без пропусков. Привычка уже сложилась.", "carb"]
      : ["streak", "Начало пути", "Каждый записанный день делает картину точнее.", "cal"];
    d.daily = keys.map((k) => (isLogged(k) ? { k: totals(k).k, nk: dayNorm(k) } : null));
    return d;
  }
  // последний завершённый месяц с итогами
  function lastWrap() { const now = new Date(), y = now.getMonth() ? now.getFullYear() : now.getFullYear() - 1, m = (now.getMonth() + 11) % 12; return wrapData(y, m); }
  const MONG = ["января", "февраля", "марта", "апреля", "мая", "июня", "июля", "августа", "сентября", "октября", "ноября", "декабря"];
  const WDP = ["по воскресеньям", "по понедельникам", "по вторникам", "по средам", "по четвергам", "по пятницам", "по субботам"];
  const MONP2 = ["январе", "феврале", "марте", "апреле", "мае", "июне", "июле", "августе", "сентябре", "октябре", "ноябре", "декабре"];
  const hm = (m) => `${Math.floor(m / 60)}:${pad(m % 60)}`;
  const perDayN = (d) => (d.entries / d.n).toFixed(1).replace(".", ",");
  const gx = (m, f) => (S.profile.sex === "f" ? f : m); // род глагола по полу из профиля
  // Иллюстрации: координаты исходного фрейма Figma 725×1568. Двигается только внешний слой.
  const WR_ART = {
    cover: [["trophy",90,78,950,950,"right"]],
    diary: [["calendar",367,863.6,359,386.8,"right"]],
    dish: [["beam",-165.5,784.5,1067,783.5,"beam"],["cloche",770.9,355.5,792.8,792.8,"center",[-.9995,-.031,-.031,.9995]]],
    macros: [["protein-left",-306.4,382,726.3,726.3,"left",[-.3533,.9355,.9355,.3533]],["protein-right",344,580,583,583,"right"],["spark-gold",985.9,457.6,461,461,"right",[-.977,.211,-.211,-.977]]],
    rhythm: [["clock",404,569.4,723.8,723.8,"right",[.9376,.3476,-.3476,.9376]]],
    weight: [["scale",237,701,735,735,"right"]],
    calories: [["spark-lilac",-262,526.6,461,461,"left",[.977,.211,.211,-.977]]],
    character: [["medal",78,530.2,570,570.5,"center"]],
  };
  function wrapArt(slide) {
    return (WR_ART[slide] || []).map(([asset,x,y,w,h,m,mat],i) =>
      `<div class="wr-art wr-art-${m}" aria-hidden="true" style="left:${x/7.25}%;top:${y/15.68}%;width:${w/7.25}%;height:${h/15.68}%;--delay:${i*85}ms"><img alt="" decoding="async" data-wrap-src="assets/monthly-wrap/${asset}.webp?v=1" style="${mat ? "transform:matrix("+mat.join(",")+",0,0)" : ""}"></div>`).join("");
  }
  const wrapMascot = (k, cl = "") => `<span class="wr-story-mascot ${cl}" data-wrap-mood="${k}" aria-hidden="true"></span>`;
  function wrapLegacySlides(d) {
    const mn = MONN[d.m], my = `${cap(mn)} ${d.y}`, pm = d.m ? [d.y, d.m - 1] : [d.y - 1, 11], prev = wrapData(pm[0], pm[1]);
    const top = (l) => `<div class="wr-top wa"><span>${l}</span><span>${my}</span></div>`;
    const stats = (arr) => `<div class="wr-st wa">${arr.filter(Boolean).map(([v, l]) => `<div><b class="num">${v}</b><span>${l}</span></div>`).join("")}</div>`;
    const days = (n) => `${n} ${plural(n, "день", "дня", "дней")}`;
    const vs = (cur, was, unit = "") => { if (was == null) return ""; const df = r0(cur - was); return df > 0 ? `На ${days(df)} больше, чем в прошлом месяце` : df < 0 ? `На ${days(-df)} меньше, чем в прошлом месяце` : "Столько же, сколько в прошлом месяце"; };
    const name = "Твои итоги месяца";
    // 1. обложка
    const S1 = `<div class="wr-s g1"><div class="wr-in"><div class="wr-top wa"><span>Nomi Fit</span><span>Итоги месяца</span></div><div class="wr-body"><span class="wr-cup wa">${WB_CUP}</span><p class="wr-sub wa" style="margin:0 0 10px">${name}</p><div class="wr-cover wa">${cap(mn)}<em class="num">${d.y}</em></div>
      ${stats([[d.n, plural(d.n, "день", "дня", "дней") + " в дневнике"], [fmt(d.entries), plural(d.entries, "блюдо", "блюда", "блюд") + " записано"], [fmt(d.photos), "по фото"]])}</div></div></div>`;
    // 2. дневник: календарь, где яркость клетки = насколько полно записан день
    const wdOff = (new Date(d.y, d.m, 1).getDay() + 6) % 7;
    const heat = `<div class="wr-heat wa">${["пн", "вт", "ср", "чт", "пт", "сб", "вс"].map((x) => `<em>${x}</em>`).join("")}${"<i class='e'></i>".repeat(wdOff)}${d.daily.map((x, i) => { const v = x ? clamp(x.k / (x.nk || 1), 0.25, 1) : 0; return `<i class="${x ? "on" : ""}" style="--a:${v.toFixed(2)};--d:${(i * 0.02).toFixed(2)}s"><span>${i + 1}</span></i>`; }).join("")}</div>`;
    const miss = d.base - d.n;
    const S2 = `<div class="wr-s g2"><div class="wr-in">${top("Дневник")}<div class="wr-vis">${heat}</div><div class="wr-body"><div class="wr-num wa"><b class="num" data-cu="${d.n}">0</b><span class="num">из ${d.base}</span></div>
      <p class="wr-t wa">${miss === 0 ? `Ты ${gx("записывал", "записывала")} еду каждый день. Ни одного пропуска!` : `дней ты ${gx("записывал", "записывала")} еду. ${miss <= 3 ? "Пропущено всего" : "Пропущено"} ${days(miss)}.`}</p>${prev ? `<p class="wr-note wa">${vs(d.n, prev.n)}</p>` : ""}
</div></div></div>`;
    // 3. ритм дня (2.1.317, владелец: круг был непонятный): столбики по часам суток, чем выше, тем чаще в этот час записана еда
    const hmax = Math.max(1, ...d.hours), peak = d.hours.indexOf(Math.max(...d.hours));
    const hours = `<div class="wr-hours wa"><p class="cap">В какие часы ты ешь</p><div class="hb">${d.hours.map((v, h) => `<i style="--h:${((v / hmax) * 100).toFixed(0)}%;--o:${v ? (0.4 + 0.6 * (v / hmax)).toFixed(2) : 0.18};--d:${(h * 0.025).toFixed(3)}s"></i>`).join("")}</div><div class="ax"><span>0:00</span><span>6:00</span><span>12:00</span><span>18:00</span><span>24:00</span></div></div>`;
    const S3 = `<div class="wr-s g8"><div class="wr-in">${top("Ритм дня")}<div class="wr-vis">${hours}</div><div class="wr-body"><div class="wr-num wa"><b class="num">${dec(r1(d.meals))}</b></div>
      <p class="wr-t wa">${r1(d.meals) % 1 ? "приёма пищи в день." : r1(d.meals) === 1 ? "приём пищи в день." : r1(d.meals) < 5 ? "приёма пищи в день." : "приёмов пищи в день."}</p>
      ${stats([d.bf != null ? [hm(d.bf), "завтрак в среднем"] : null, d.lu != null ? [hm(d.lu), "обед в среднем"] : null, d.dn != null ? [hm(d.dn), "ужин в среднем"] : null])}
</div></div></div>`;
    // 4. блюдо месяца с рейтингом
    const t0 = d.top[0], tmax = t0.c, avgP = (x) => r0(x.k / x.c);
    const S4 = `<div class="wr-s g3"><div class="wr-in">${top("Блюдо месяца")}<div class="wr-head"><div class="wr-dish wa${t0.n.length > 26 ? " long" : ""}">${esc(t0.n)}</div>
      <p class="wr-t wa">Было в меню ${t0.c} ${plural(t0.c, "день", "дня", "дней")} из ${d.base}. Твоё главное блюдо месяца.</p>
</div>
      ${d.top.length > 1 ? `<div class="wr-body"><div class="wr-top5">${d.top.slice(0, 3).map((x, i) => `<div style="--d:${(0.45 + i * 0.08).toFixed(2)}s"><span class="num">${i + 1}</span><b>${esc(x.n)}<small>в среднем ${fmt(avgP(x))} ккал за день</small></b><em class="num">${days(x.c)}</em><s style="--w:${((x.c / tmax) * 100).toFixed(0)}%"></s></div>`).join("")}</div></div>` : ""}</div></div>`;
    // 5. БЖУ против нормы
    const nm = d.nmAvg, breasts = Math.round(d.tot.p / 46);
    const ring = (r, v, op, dl) => { const C = 2 * Math.PI * r, f = clamp(v, 0, 1.5); return `<circle r="${r}" fill="none" stroke="#fff" stroke-opacity=".16" stroke-width="16"/><circle class="rg" r="${r}" fill="none" stroke="#fff" stroke-opacity="${op}" stroke-width="16" stroke-linecap="round" transform="rotate(-90)" stroke-dasharray="${(C * f).toFixed(1)} ${(C * 2).toFixed(1)}" style="--c:${(C * f).toFixed(1)};--d:${dl}s"/>`; };
    const mv = { p: d.tot.p / d.n, f: d.tot.f / d.n, c: d.tot.c / d.n };
    const rings = `<div class="wr-rings"><svg class="wa" viewBox="-110 -110 220 220">${ring(94, mv.p / nm.p, 1, 0.3)}${ring(72, mv.f / nm.f, 0.75, 0.45)}${ring(50, mv.c / nm.c, 0.5, 0.6)}</svg>
      </div>`;
    const rleg = `<div class="wr-rleg wa">${[["p", "Белки", 1], ["f", "Жиры", 0.75], ["c", "Углеводы", 0.5]].map(([k, l, o]) => `<div style="--o:${o}"><span>${l}</span><b class="num">${r0(mv[k])} г</b><em>${r0((mv[k] / (nm[k] || 1)) * 100)}% нормы</em></div>`).join("")}</div>`;
    const S5 = `<div class="wr-s g9"><div class="wr-in">${top("БЖУ")}<div class="wr-vis">${rings}</div><div class="wr-body"><div class="wr-num wa"><b class="num">${dec(r1(d.tot.p / 1000))}</b><span>кг белка</span></div>
      <p class="wr-t wa">съедено за месяц. Это как ${breasts} ${plural(breasts, "куриная грудка", "куриные грудки", "куриных грудок")}.</p>${rleg}</div></div></div>`;
    // 6. вес
    let S6 = "";
    if (d.w) {
      const dw = r1(d.w.to - d.w.from), pts = d.w.pts, mn0 = Math.min(...pts), mx0 = Math.max(...pts), rg = mx0 - mn0 || 1;
      const flat = mx0 === mn0; // 2.1.329: вес не менялся — линия посередине и одна подпись
      const xy = pts.map((v, i) => [(i / (pts.length - 1)) * 300, flat ? 90 : 150 - ((v - mn0) / rg) * 120]);
      const path = "M" + xy.map((p) => p[0].toFixed(1) + " " + p[1].toFixed(1)).join(" L");
      // 2.1.563: цель, поставленная после этого месяца, в его итогах не упоминается; «достигнута» только по весу на конец месяца
      const mEnd = dkey(new Date(d.y, d.m + 1, 0)), wpl = S.plan && !manualOn() && S.plan.startDate <= mEnd ? S.plan : null;
      const pi = wpl ? { reached: wpl.type === "lose" ? d.w.to <= wpl.target : d.w.to >= wpl.target } : null, left = pi ? r1(Math.abs(wpl.target - d.w.to)) : null;
      const area = path + ` L300 160 L0 160 Z`;
      const chart = `<svg class="wr-wch wa" viewBox="-6 -24 312 200"><defs><linearGradient id="wrg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".35"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient></defs>
        ${flat ? `<text x="0" y="72">${dec(mx0)} кг</text>` : `<line x1="0" y1="30" x2="300" y2="30" stroke="#fff" stroke-opacity=".25" stroke-dasharray="3 5"/><line x1="0" y1="150" x2="300" y2="150" stroke="#fff" stroke-opacity=".25" stroke-dasharray="3 5"/>
        <text x="0" y="22">${dec(mx0)} кг</text><text x="0" y="172">${dec(mn0)} кг</text>`}
        <path class="ar" d="${area}" fill="url(#wrg)"/><path class="ln" pathLength="1" d="${path}" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>${xy.map((p, i) => `<circle cx="${p[0].toFixed(1)}" cy="${p[1].toFixed(1)}" r="${i === xy.length - 1 ? 7 : 3.5}" fill="#fff" style="--d:${(0.4 + (i / xy.length) * 1.4).toFixed(2)}s"/>`).join("")}</svg>`;
      const verb = dw > 0 ? gx("Ты набрал", "Ты набрала") : gx("Ты сбросил", "Ты сбросила");
      S6 = `<div class="wr-s g4"><div class="wr-in">${top("Вес")}<div class="wr-vis">${chart}</div><div class="wr-body"><div class="wr-num wa"><b class="num">${dw > 0 ? "+" : dw < 0 ? "−" : ""}${dec(Math.abs(dw))}</b><span>кг</span></div>
        <p class="wr-t wa">${dw === 0 ? "Вес за месяц не изменился." : `${verb} ${dec(Math.abs(dw))} кг за месяц.`}${pi && !pi.reached ? ` До цели ${dec(S.plan.target)} кг осталось ${dec(left)} кг.` : pi && pi.reached ? " Цель достигнута!" : ""}</p>
        </div></div></div>`;
    }
    // 7. норма: столбик на каждый день и линия нормы
    const ks = d.daily.filter(Boolean), under = ks.filter((x) => x.k < x.nk * 0.9).length, over = ks.filter((x) => x.k > x.nk * 1.1).length;
    // спидометр: зелёная зона нормы 90–110%, стрелка на среднем дне
    const G0 = 0.6, G1 = 1.4, ga = (v) => Math.PI + ((clamp(v, G0, G1) - G0) / (G1 - G0)) * Math.PI, gp = (v, r) => [Math.cos(ga(v)) * r, Math.sin(ga(v)) * r];
    const garc = (v0, v1, r) => { const [x0, y0] = gp(v0, r), [x1, y1] = gp(v1, r); return `M${x0.toFixed(1)} ${y0.toFixed(1)} A${r} ${r} 0 0 1 ${x1.toFixed(1)} ${y1.toFixed(1)}`; };
    const needle = ((clamp(d.pct, G0, G1) - G0) / (G1 - G0)) * 180 - 90;
    const dbars = `<svg class="wr-gauge wa" viewBox="-152 -166 304 210"><path d="${garc(G0, G1, 104)}" fill="none" stroke="#fff" stroke-opacity=".18" stroke-width="20" stroke-linecap="round"/><path class="gz" pathLength="1" d="${garc(0.9, 1.1, 104)}" fill="none" stroke="#fff" stroke-width="20"/>
      <text x="-104" y="38" text-anchor="middle">мало</text><text x="0" y="-142" text-anchor="middle">норма</text><text x="104" y="38" text-anchor="middle">много</text>
      <g class="gn" style="--r:${needle.toFixed(1)}deg"><path d="M-4 0 L0 -96 L4 0 Z" fill="#fff"/></g><circle r="9" fill="#fff"/></svg>`;
    const pctT = Math.abs(d.pct - 1) <= 0.05 ? "почти ровно по норме" : d.pct > 1 ? `на ${r0((d.pct - 1) * 100)}% больше нормы` : `на ${r0((1 - d.pct) * 100)}% меньше нормы`;
    const we = d.weDiff == null ? "" : Math.abs(d.weDiff) < 3 ? "В выходные и будни ты ешь одинаково." : d.weDiff > 0 ? `В выходные ты ешь на ${d.weDiff}% больше, чем в будни.` : `В выходные ты ешь на ${-d.weDiff}% меньше, чем в будни.`;
    const S7 = `<div class="wr-s g5"><div class="wr-in">${top("Калории")}<div class="wr-vis"><div class="wr-gw">${dbars}</div></div><div class="wr-body"><div class="wr-num sm wa${d.avgK >= 9999.5 ? " xs" : ""}"><b class="num">${fmt(r0(d.avgK))}</b><span>ккал</span></div>
      <p class="wr-t wa">Столько ты ${gx("съедал", "съедала")} в среднем за день. Это ${r0(d.pct * 100)}% твоей нормы${Math.abs(d.pct - 1) <= 0.05 ? ", почти идеально" : ""}.</p></div></div></div>`;
    const why = [[r0(d.pro * 100) + "%", "белка от нормы в среднем"], [`${d.n} из ${d.base}`, "дней с записями"], [days(d.inNorm), "калории точно в норме"]].concat(d.w ? [[(d.w.to - d.w.from > 0 ? "+" : d.w.to - d.w.from < 0 ? "−" : "") + dec(Math.abs(r1(d.w.to - d.w.from))) + " кг", "вес за месяц"]] : []);
    const S8 = `<div class="wr-s g6 wt-${d.type[3]}"><div class="wr-in">${top("Главное")}<div class="wr-head"><span class="wr-sub wa" style="margin:0 0 12px">Твой характер месяца</span><div class="wr-type wa">${d.type[1]}</div><p class="wr-p wa">${d.type[2]}</p></div>
      <div class="wr-body"><div class="wr-why">${why.slice(0, 3).map(([v, l], i) => `<div style="--d:${(0.45 + i * 0.1).toFixed(2)}s"><b class="num">${v}</b><span>${l}</span></div>`).join("")}</div></div></div></div>`;
    const S9 = `<div class="wr-s g7"><div class="wr-in">${top("Поделиться")}<div class="wr-body c">${wrapLegacyCardHTML(d)}<div class="wr-acts wa"><button class="btn white" id="wr-share">Поделиться</button><button class="lnk" id="wr-close2">Закрыть</button></div></div></div></div>`;
    return [S1, S2, S3, S4, S5, S6, S7, S8, S9].filter(Boolean);
  }
  function wrapLegacyCardHTML(d) {
    const dw = d.w ? r1(d.w.to - d.w.from) : null;
    return `<div class="wr-card wt-${d.type[3]} wa"><canvas class="wc-pat"></canvas><div class="wc-top"><span><img src="logo.png" alt="">Nomi Fit</span><span>${cap(MONN[d.m])} ${d.y}</span></div>
      <b class="wc-type">${d.type[1]}</b>
      <div class="wc-dots">${d.daily.map((x) => `<i class="${x ? "on" : ""}"></i>`).join("")}</div>
      <div class="wc-grid"><div><b class="num">${d.n}</b><span>${plural(d.n, "день", "дня", "дней")} в дневнике</span></div><div><b class="num">${d.best}</b><span>${plural(d.best, "день", "дня", "дней")} подряд без пропусков</span></div>
      <div><b class="num">${r0(d.pct * 100)}%</b><span>нормы калорий в среднем</span></div><div><b class="num">${dw != null ? (dw > 0 ? "+" : dw < 0 ? "−" : "") + dec(Math.abs(dw)) + " кг" : fmt(d.entries)}</b><span>${dw != null ? "вес за месяц" : plural(d.entries, "блюдо", "блюда", "блюд") + " записано"}</span></div></div>
      <div class="wc-dish"><span>Блюдо месяца</span><b>${esc(d.top[0].n)}</b></div><span class="wc-bot">@nomifit_bot</span></div>`;
  }
  // фон итогов: поле точек, по которому идёт мягкая волна (точки — мотив приложения)
  function openLegacyWrap(d, src) { // src = "ban": открыто с плашки на главной (подсказка про Профиль только тогда)
    stAdd("v_wrap");
    if (!d || stageBusy) return; stageBusy = true; haptic("medium");
    // 2.1.317 (владелец): после просмотра плашка «Итоги … готовы» висит ещё час (можно открыть снова), потом уходит; смахнуть можно сразу
    if (d.nick) d.type = d.nick;
    setTimeout(() => wrapSeenNow(d), 450); // итоги уже на экране и закрывают главную
    if (!DEMO && (!S.settings.wrapViewed || S.settings.wrapViewed.k !== d.key)) { S.settings.wrapViewed = { k: d.key, t: Date.now() }; save(); }
    const slides = wrapLegacySlides(d), N = slides.length, DUR = 6500;
    const el = document.createElement("div"); el.className = "wrap";
    el.innerHTML = `<div class="wr-frame"><div class="wr-bars-top">${slides.map(() => "<i><s></s></i>").join("")}</div><button class="wr-x" aria-label="Закрыть">${icon("x")}</button><div class="wr-stage">${slides.join("")}</div></div>`;
    document.body.appendChild(el);
    const ss = $$(".wr-s", el), bars = $$(".wr-bars-top i", el);
    const pat = document.createElement("canvas"), dpr = Math.min(2, window.devicePixelRatio || 1); pat.className = "wr-pat";
    const FOC = [[0.85, 0.08], [0.12, 0.12], [0.9, 0.22], [0.5, 0.02], [0.15, 0.06], [0.82, 0.16], [0.3, 0.1], [0.7, 0.05], [0.5, 0.04]];
    let praf = 0, PW = 0, PH = 0;
    const psize = () => { PW = innerWidth; PH = innerHeight; pat.width = PW * dpr; pat.height = PH * dpr; };
    const pdraw = (t) => { const c = pat.getContext("2d"); c.setTransform(dpr, 0, 0, dpr, 0, 0); const f = FOC[Math.max(0, i) % FOC.length], qv = i >= 0 && $(".wr-vis > *", ss[i]); let q = null; if (qv) { const r = qv.getBoundingClientRect(); q = [r.left - 14, r.top - 14, r.right + 14, r.bottom + 14]; } dotField(c, PW, PH, reduced ? 1 : t / 1000, f[0], f[1], PH * 0.68, 20, q); if (!reduced) praf = requestAnimationFrame(pdraw); };
    const fit = () => ss.forEach((sl) => { const inn = $(".wr-in", sl); sl.classList.remove("t1", "t2", "t3"); for (const c of ["t1", "t2", "t3"]) { if (inn.scrollHeight <= inn.clientHeight + 1) break; sl.classList.add(c); } });
    const onRs = () => { psize(); fit(); };
    psize(); window.addEventListener("resize", onRs);
    const wc = $(".wc-pat", el); if (wc) { const r = wc.getBoundingClientRect(), w = r.width || 270, h = 150; wc.width = w * dpr; wc.height = h * dpr; const c = wc.getContext("2d"); c.setTransform(dpr, 0, 0, dpr, 0, 0); dotField(c, w, h, 2.2, 0.9, 0.05, h, 14); }
    let i = -1, timer = null, t0 = 0, left = DUR, paused = false;
    const run = () => { clearTimeout(timer); if (i >= N - 1) return; t0 = Date.now(); timer = setTimeout(() => go(i + 1), left); };
    const go = (n) => {
      if (n < 0) n = 0; if (n >= N) return; i = n; left = DUR; haptic("sel");
      ss.forEach((s, j) => { s.classList.toggle("on", j === i); s.classList.toggle("past", j < i); }); el.classList.toggle("last", i === N - 1);
      bars.forEach((b, j) => { b.className = j < i ? "done" : ""; });
      const b = bars[i]; void b.offsetWidth; b.className = i === N - 1 ? "done" : "run"; b.style.setProperty("--dur", DUR + "ms");
      const s = ss[i]; s.classList.remove("in"); void s.offsetWidth; s.classList.add("in"); if (i < N - 1) s.insertBefore(pat, s.firstChild); else pat.remove();
      $$("[data-cu]", s).forEach((x) => countUp(x, +x.dataset.cu, { from: 0, dur: 1100, force: true }));
      el.classList.toggle("paused", false); paused = false; run();
    };
    const pause = () => { if (paused || i >= N - 1) return; paused = true; clearTimeout(timer); left = Math.max(300, left - (Date.now() - t0)); el.classList.add("paused"); };
    const resume = () => { if (!paused) return; paused = false; el.classList.remove("paused"); run(); };
    const close = () => { if (!stageClose) return; stageClose = null; wrapDone(d, src); clearTimeout(timer); cancelAnimationFrame(praf); window.removeEventListener("resize", onRs); el.classList.remove("on"); setTimeout(() => el.remove(), 450); updateBack(); setTimeout(() => { stageBusy = false; afterStage.splice(0).forEach((f) => f()); }, 500); };
    stageClose = close;
    let downT = 0, hold = null, sx = 0, sy = 0;
    const stage = $(".wr-stage", el);
    stage.addEventListener("pointerdown", (e) => { if (e.target.closest("button")) return; downT = Date.now(); sx = e.clientX; sy = e.clientY; hold = setTimeout(pause, 220); });
    // 2.1.321 (владелец): смахивание вниз как в Instagram: экран едет за пальцем и уменьшается, фон темнеет; отпустил ниже порога, улетает вниз
    let drg = false, lastY = 0, lastT = 0, vy = 0;
    const frame = $(".wr-frame", el); // шкалы, крестик и экраны едут вместе (2.1.322)
    const drgSet = (dy, anim) => { const p = Math.min(Math.max(dy, 0) / innerHeight, 1); frame.style.transition = anim ? "transform .3s cubic-bezier(.22,1,.36,1), border-radius .3s, opacity .3s" : "none"; frame.style.transform = dy > 0 ? `translateY(${dy}px) scale(${1 - p * 0.25})` : ""; frame.style.borderRadius = dy > 0 ? "24px" : "";  el.style.transition = anim ? "background-color .3s" : "none"; el.style.backgroundColor = dy > 0 ? `rgba(14,14,20,${1 - p * 1.6})` : ""; };
    stage.addEventListener("pointermove", (e) => {
      if (!downT) return; const dy = e.clientY - sy, dx = e.clientX - sx;
      if (!drg) { if (dy > 10 && dy > Math.abs(dx) * 1.2) { drg = true; clearTimeout(hold); pause(); try { stage.setPointerCapture(e.pointerId); } catch (er) {} } else return; }
      const t = performance.now(); if (lastT) vy = (e.clientY - lastY) / Math.max(t - lastT, 1); lastY = e.clientY; lastT = t; drgSet(dy, false);
    });
    stage.addEventListener("pointerup", (e) => {
      if (drg) { drg = false; downT = 0; const dy = e.clientY - sy; lastT = 0;
        if (dy > 110 || (vy > 0.6 && dy > 40)) { frame.style.transition = "transform .34s cubic-bezier(.4,0,1,1), opacity .3s"; frame.style.transform = `translateY(${innerHeight * 0.75}px) scale(.68)`; frame.style.opacity = "0"; el.style.transition = "background-color .32s"; el.style.backgroundColor = "rgba(14,14,20,0)"; setTimeout(close, 260); }
        else { drgSet(0, true); resume(); }
        return; }
      if (!downT || e.target.closest("button")) return; clearTimeout(hold); const long = Date.now() - downT > 220; downT = 0;
      if (e.clientY - sy > 90 && Math.abs(e.clientX - sx) < 80) { close(); return; }
      if (long) { resume(); return; }
      if (e.clientX < innerWidth * 0.3) go(i - 1); else go(i + 1);
    });
    stage.addEventListener("pointercancel", () => { clearTimeout(hold); downT = 0; if (drg) { drg = false; drgSet(0, true); } resume(); });
    $(".wr-x", el).onclick = close; $("#wr-close2", el).onclick = close;
    $("#wr-share", el).onclick = () => shareWrap(d, false);
    fit(); updateBack(); raf2(() => { if (stageClose !== close) return; el.classList.add("on"); go(0); praf = requestAnimationFrame(pdraw); });
  }
  async function drawLegacyWrapCard(d) {
    try { await Promise.all([document.fonts.load('400 120px "Inter"'), document.fonts.load('500 40px "Inter"')]); } catch (e) {}
    const W = 1080, H = 1920, c = document.createElement("canvas"); c.width = W; c.height = H; const x = c.getContext("2d");
    const TC = { cal: ["#4636C4", "#7C6EEA", "#CBCAFB"], pro: ["#D9405F", "#F07C7A", "#FDBE86"], carb: ["#2F8A52", "#4FAE6C", "#B9D766"], fat: ["#3A5ED6", "#6E95EF", "#BBD0FB"] }[d.type[3]] || ["#4636C4", "#7C6EEA", "#CBCAFB"];
    const g = x.createLinearGradient(0, 0, W * 0.55, H); g.addColorStop(0, TC[0]); g.addColorStop(0.5, TC[1]); g.addColorStop(1, TC[2]); x.fillStyle = g; x.fillRect(0, 0, W, H);
    { const dc = document.createElement("canvas"); dc.width = W; dc.height = 1000; dotField(dc.getContext("2d"), W, 1000, 2.2, 0.85, 0.06, 980, 54); x.drawImage(dc, 0, 0); }
    const F = (w, s) => `${w} ${s}px Inter, system-ui, sans-serif`, txt = (t, X, Y, f, a = 1, al = "left") => { x.globalAlpha = a; x.font = f; x.textAlign = al; x.fillStyle = "#fff"; x.fillText(t, X, Y); x.globalAlpha = 1; };
    const ls = (v) => { if ("letterSpacing" in x) x.letterSpacing = v; };
    const P = 84;
    const logo = await new Promise((res) => { const im = new Image(); im.onload = () => res(im); im.onerror = () => res(null); im.src = "logo.png"; });
    if (logo) { x.save(); x.beginPath(); x.roundRect ? x.roundRect(P, 120, 84, 84, 24) : x.rect(P, 120, 84, 84); x.clip(); x.drawImage(logo, P, 120, 84, 84); x.restore(); }
    txt("Nomi Fit", P + 108, 178, F(500, 44)); txt(tr(`${cap(MONN[d.m])} ${d.y}`), W - P, 178, F(500, 40), 0.8, "right");
    // заголовок: итог месяца, переносим по словам
    const words = tr(d.type[1]).split(" "), lines = []; x.font = F(400, 132); ls("-5px");
    words.forEach((w) => { const l = lines.length ? lines[lines.length - 1] + " " + w : w; if (lines.length && x.measureText(l).width <= W - P * 2) lines[lines.length - 1] = l; else lines.push(w); });
    let y = 950 - (lines.length - 1) * 128;
    ls("0px"); txt(tr("Главное за месяц"), P + 3, y - 162, F(500, 40), 0.85);
    ls("-5px"); lines.forEach((l, i) => txt(l, P, y + i * 128, F(400, 132))); ls("0px"); y += (lines.length - 1) * 128 + 80;
    { const n = d.daily.length, st = (W - P * 2 - 14) / (n - 1); d.daily.forEach((v, k) => { x.globalAlpha = v ? 1 : 0.3; x.fillStyle = "#fff"; x.beginPath(); x.arc(P + 7 + k * st, y, 7, 0, 6.2832); x.fill(); }); x.globalAlpha = 1; y += 60; }
    const dw = d.w ? r1(d.w.to - d.w.from) : null;
    const cells = [[String(d.n), tr(plural(d.n, "день", "дня", "дней") + " в дневнике")], [String(d.best), tr(plural(d.best, "день", "дня", "дней") + " подряд без пропусков")], [r0(d.pct * 100) + "%", tr("нормы калорий в среднем")], dw != null ? [(dw > 0 ? "+" : dw < 0 ? "−" : "") + dec(Math.abs(dw)) + " " + tr("кг"), tr("вес за месяц")] : [fmt(d.entries), tr(plural(d.entries, "блюдо", "блюда", "блюд") + " записано")]];
    const line = (x0, y0, x1, y1) => { x.globalAlpha = 0.28; x.strokeStyle = "#fff"; x.lineWidth = 2; x.beginPath(); x.moveTo(x0, y0); x.lineTo(x1, y1); x.stroke(); x.globalAlpha = 1; };
    const cw = (W - P * 2) / 2, ch = 212;
    line(P, y, W - P, y); line(P, y + ch, W - P, y + ch); line(P, y + ch * 2, W - P, y + ch * 2); line(P + cw, y, P + cw, y + ch * 2);
    cells.forEach(([v, l], i) => { const cx = P + (i % 2) * cw + (i % 2 ? 40 : 0), cy = y + Math.floor(i / 2) * ch; ls("-1px"); txt(v, cx, cy + 104, F(400, 76)); ls("0px"); let fs = 32; x.font = F(400, fs); while (x.measureText(l).width > cw - 56 && fs > 24) x.font = F(400, --fs); txt(l, cx, cy + 160, F(400, fs), 0.8); });
    y += ch * 2 + 96;
    txt(tr("Блюдо месяца"), P, y, F(400, 32), 0.8); x.font = F(500, 48); let dn = d.top[0].n; while (x.measureText(dn).width > W - P * 2 && dn.length > 4) dn = dn.slice(0, -2); if (dn !== d.top[0].n) dn = dn.trim() + "…"; txt(dn, P, y + 64, F(500, 48));
    txt("@nomifit_bot", P, H - 110, F(500, 38), 0.75); txt(tr("Трекер КБЖУ"), W - P, H - 110, F(400, 34), 0.75, "right");
    return c;
  }

  function wrapSlides(d) {
    const mn = MONN[d.m], my = `${cap(mn)} ${d.y}`, pm = d.m ? [d.y, d.m - 1] : [d.y - 1, 11], prev = d.partial ? null : wrapData(pm[0], pm[1]);
    const top = (l) => `<div class="wr-top wa"><span>${l}</span><span>${my}</span></div>`;
    const stats = (arr) => `<div class="wr-st wa">${arr.filter(Boolean).map(([v, l]) => `<div><b class="num">${v}</b><span>${l}</span></div>`).join("")}</div>`;
    const days = (n) => `${n} ${plural(n, "день", "дня", "дней")}`;
    const vs = (cur, was, unit = "") => { if (was == null) return ""; const df = r0(cur - was); return df > 0 ? `На ${days(df)} больше, чем в прошлом месяце` : df < 0 ? `На ${days(-df)} меньше, чем в прошлом месяце` : "Столько же, сколько в прошлом месяце"; };
    const name = "Твои итоги месяца";
    // 1. обложка
    const S1 = `<div class="wr-s g1 wr-v-cover">${wrapArt("cover")}${wrapMascot("wink","wr-m-cover")}<div class="wr-in"><div class="wr-top wa"><span>Nomi Fit</span><span>Итоги месяца</span></div><div class="wr-body"><p class="wr-sub wa" style="margin:0 0 10px">${name}</p><div class="wr-cover wa">${cap(mn)}<em class="num">${d.y}</em></div>
      ${stats([[d.n, plural(d.n, "день", "дня", "дней") + " в дневнике"], [fmt(d.entries), plural(d.entries, "блюдо", "блюда", "блюд") + " записано"], [fmt(d.photos), "по фото"]])}</div></div></div>`;
    // 2. дневник: календарь, где яркость клетки = насколько полно записан день
    const wdOff = (new Date(d.y, d.m, 1).getDay() + 6) % 7;
    const heat = `<div class="wr-heat wa">${["пн", "вт", "ср", "чт", "пт", "сб", "вс"].map((x) => `<em>${x}</em>`).join("")}${"<i class='e'></i>".repeat(wdOff)}${d.daily.map((x, i) => { const v = x ? clamp(x.k / (x.nk || 1), 0.25, 1) : 0; return `<i class="${x ? "on" : ""}" style="--a:${v.toFixed(2)};--d:${(i * 0.02).toFixed(2)}s"><span>${i + 1}</span></i>`; }).join("")}</div>`;
    const miss = d.base - d.n;
    const S2 = `<div class="wr-s g2 wr-v-diary">${wrapArt("diary")}<div class="wr-in">${top("Дневник")}<div class="wr-vis">${heat}</div><div class="wr-body"><div class="wr-num wa"><b class="num" data-cu="${d.n}">0</b><span class="num">из ${d.base}</span></div>
      <p class="wr-t wa">${miss === 0 ? `Ты ${gx("записывал", "записывала")} еду каждый день. Ни одного пропуска!` : `дней ты ${gx("записывал", "записывала")} еду. ${miss <= 3 ? "Пропущено всего" : "Пропущено"} ${days(miss)}.`}</p>${prev ? `<p class="wr-note wa">${vs(d.n, prev.n)}</p>` : ""}
</div></div></div>`;
    // 3. ритм дня (2.1.317, владелец: круг был непонятный): столбики по часам суток, чем выше, тем чаще в этот час записана еда
    const hmax = Math.max(1, ...d.hours), peak = d.hours.indexOf(Math.max(...d.hours));
    const hours = `<div class="wr-hours wa"><p class="cap">В какие часы ты ешь</p><div class="hb">${d.hours.map((v, h) => `<i style="--h:${((v / hmax) * 100).toFixed(0)}%;--o:${v ? (0.4 + 0.6 * (v / hmax)).toFixed(2) : 0.18};--d:${(h * 0.025).toFixed(3)}s"></i>`).join("")}</div><div class="ax"><span>0:00</span><span>6:00</span><span>12:00</span><span>18:00</span><span>24:00</span></div></div>`;
    const S3 = `<div class="wr-s g8 wr-v-rhythm">${wrapArt("rhythm")}<div class="wr-in">${top("Ритм дня")}<div class="wr-vis">${hours}</div><div class="wr-body"><div class="wr-num wa"><b class="num">${dec(r1(d.meals))}</b>${wrapMascot("smile","wr-m-rhythm")}</div>
      <p class="wr-t wa">${r1(d.meals) % 1 ? "приёма пищи в день." : r1(d.meals) === 1 ? "приём пищи в день." : r1(d.meals) < 5 ? "приёма пищи в день." : "приёмов пищи в день."}</p>
      ${stats([d.bf != null ? [hm(d.bf), "завтрак в среднем"] : null, d.lu != null ? [hm(d.lu), "обед в среднем"] : null, d.dn != null ? [hm(d.dn), "ужин в среднем"] : null])}
</div></div></div>`;
    // 4. блюдо месяца с рейтингом
    const t0 = d.top[0], tmax = t0?.c || 1, avgP = (x) => r0(x.k / x.c);
    const S4 = !t0 ? "" : `<div class="wr-s g3 wr-v-dish">${wrapArt("dish")}<div class="wr-in">${top("Блюдо месяца")}<div class="wr-head"><div class="wr-dish wa${t0.n.length > 26 ? " long" : ""}">${esc(t0.n)}</div>
      <p class="wr-t wa">Было в меню ${t0.c} ${plural(t0.c, "день", "дня", "дней")} из ${d.base}. Твоё главное блюдо месяца.</p>
</div>
      ${d.top.length ? `<div class="wr-body"><div class="wr-top5">${d.top.slice(0, 3).map((x, i) => `<div style="--d:${(0.45 + i * 0.08).toFixed(2)}s"><span class="num">${i + 1}</span><b>${esc(x.n)}<small>в среднем ${fmt(avgP(x))} ккал за день</small></b><em class="num">${days(x.c)}</em><s style="--w:${((x.c / tmax) * 100).toFixed(0)}%"></s></div>`).join("")}</div></div>` : ""}</div></div>`;
    // 5. БЖУ против нормы
    const nm = d.nmAvg, breasts = Math.round(d.tot.p / 46);
    const ring = (r, v, op, dl) => { const C = 2 * Math.PI * r, f = clamp(v, 0, 1.5); return `<circle r="${r}" fill="none" stroke="#fff" stroke-opacity=".16" stroke-width="16"/><circle class="rg" r="${r}" fill="none" stroke="#fff" stroke-opacity="${op}" stroke-width="16" stroke-linecap="round" transform="rotate(-90)" stroke-dasharray="${(C * f).toFixed(1)} ${(C * 2).toFixed(1)}" style="--c:${(C * f).toFixed(1)};--d:${dl}s"/>`; };
    const mv = { p: d.tot.p / d.n, f: d.tot.f / d.n, c: d.tot.c / d.n };
    const rings = `<div class="wr-rings"><svg class="wa" viewBox="-110 -110 220 220">${ring(94, mv.p / nm.p, 1, 0.3)}${ring(72, mv.f / nm.f, 0.75, 0.45)}${ring(50, mv.c / nm.c, 0.5, 0.6)}</svg>
      </div>`;
    const rleg = `<div class="wr-rleg wa">${[["p", "Белки", 1], ["f", "Жиры", 0.75], ["c", "Углеводы", 0.5]].map(([k, l, o]) => `<div style="--o:${o}"><span>${l}</span><b class="num">${r0(mv[k])} г</b><em>${r0((mv[k] / (nm[k] || 1)) * 100)}% нормы</em></div>`).join("")}</div>`;
    const S5 = `<div class="wr-s g9 wr-v-macros">${wrapArt("macros")}<div class="wr-in">${top("БЖУ")}<div class="wr-vis">${rings}</div><div class="wr-body"><div class="wr-num wa"><b class="num">${dec(r1(d.tot.p / 1000))}</b><span>кг белка</span></div>
      <p class="wr-t wa">съедено за месяц. Это как ${breasts} ${plural(breasts, "куриная грудка", "куриные грудки", "куриных грудок")}.</p>${rleg}</div></div></div>`;
    // 6. вес
    let S6 = "";
    if (d.w) {
      const dw = r1(d.w.to - d.w.from), pts = d.w.pts, mn0 = Math.min(...pts), mx0 = Math.max(...pts), rg = mx0 - mn0 || 1;
      const flat = mx0 === mn0; // 2.1.329: вес не менялся — линия посередине и одна подпись
      const xy = pts.map((v, i) => [(i / (pts.length - 1)) * 300, flat ? 90 : 150 - ((v - mn0) / rg) * 120]);
      const path = "M" + xy.map((p) => p[0].toFixed(1) + " " + p[1].toFixed(1)).join(" L");
      // 2.1.563: цель, поставленная после этого месяца, в его итогах не упоминается; «достигнута» только по весу на конец месяца
      const mEnd = dkey(new Date(d.y, d.m + 1, 0)), wpl = S.plan && !manualOn() && S.plan.startDate <= mEnd ? S.plan : null;
      const pi = wpl ? { reached: wpl.type === "lose" ? d.w.to <= wpl.target : d.w.to >= wpl.target } : null, left = pi ? r1(Math.abs(wpl.target - d.w.to)) : null;
      const area = path + ` L300 160 L0 160 Z`;
      const chart = `<svg class="wr-wch wa" viewBox="-6 -24 312 200"><defs><linearGradient id="wrg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".35"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient></defs>
        ${flat ? `<text x="0" y="72">${dec(mx0)} кг</text>` : `<line x1="0" y1="30" x2="300" y2="30" stroke="#fff" stroke-opacity=".25" stroke-dasharray="3 5"/><line x1="0" y1="150" x2="300" y2="150" stroke="#fff" stroke-opacity=".25" stroke-dasharray="3 5"/>
        <text x="0" y="22">${dec(mx0)} кг</text><text x="0" y="172">${dec(mn0)} кг</text>`}
        <path class="ar" d="${area}" fill="url(#wrg)"/><path class="ln" pathLength="1" d="${path}" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>${xy.map((p, i) => `<circle cx="${p[0].toFixed(1)}" cy="${p[1].toFixed(1)}" r="${i === xy.length - 1 ? 7 : 3.5}" fill="#fff" style="--d:${(0.4 + (i / xy.length) * 1.4).toFixed(2)}s"/>`).join("")}</svg>`;
      const verb = dw > 0 ? gx("Ты набрал", "Ты набрала") : gx("Ты сбросил", "Ты сбросила");
      S6 = `<div class="wr-s g4 wr-v-weight">${wrapArt("weight")}<div class="wr-in">${top("Вес")}<div class="wr-vis">${chart}</div><div class="wr-body"><div class="wr-num wa"><b class="num">${dw > 0 ? "+" : dw < 0 ? "−" : ""}${dec(Math.abs(dw))}</b><span>кг</span></div>
        <p class="wr-t wa">${dw === 0 ? "Вес за месяц не изменился." : `${verb} ${dec(Math.abs(dw))} кг за месяц.`}${pi && !pi.reached ? ` До цели ${dec(S.plan.target)} кг осталось ${dec(left)} кг.` : pi && pi.reached ? " Цель достигнута!" : ""}</p>
        </div></div></div>`;
    }
    // 7. норма: столбик на каждый день и линия нормы
    const ks = d.daily.filter(Boolean), under = ks.filter((x) => x.k < x.nk * 0.9).length, over = ks.filter((x) => x.k > x.nk * 1.1).length;
    // спидометр: зелёная зона нормы 90–110%, стрелка на среднем дне
    const G0 = 0.6, G1 = 1.4, ga = (v) => Math.PI + ((clamp(v, G0, G1) - G0) / (G1 - G0)) * Math.PI, gp = (v, r) => [Math.cos(ga(v)) * r, Math.sin(ga(v)) * r];
    const garc = (v0, v1, r) => { const [x0, y0] = gp(v0, r), [x1, y1] = gp(v1, r); return `M${x0.toFixed(1)} ${y0.toFixed(1)} A${r} ${r} 0 0 1 ${x1.toFixed(1)} ${y1.toFixed(1)}`; };
    const needle = ((clamp(d.pct, G0, G1) - G0) / (G1 - G0)) * 180 - 90;
    const dbars = `<svg class="wr-gauge wa" viewBox="-152 -166 304 210"><path d="${garc(G0, G1, 104)}" fill="none" stroke="#fff" stroke-opacity=".18" stroke-width="20" stroke-linecap="round"/><path class="gz" pathLength="1" d="${garc(0.9, 1.1, 104)}" fill="none" stroke="#fff" stroke-width="20"/>
      <text x="-104" y="38" text-anchor="middle">мало</text><text x="0" y="-142" text-anchor="middle">норма</text><text x="104" y="38" text-anchor="middle">много</text>
      <g class="gn" style="--r:${needle.toFixed(1)}deg"><path d="M-4 0 L0 -96 L4 0 Z" fill="#fff"/></g><circle r="9" fill="#fff"/></svg>`;
    const pctT = Math.abs(d.pct - 1) <= 0.05 ? "почти ровно по норме" : d.pct > 1 ? `на ${r0((d.pct - 1) * 100)}% больше нормы` : `на ${r0((1 - d.pct) * 100)}% меньше нормы`;
    const we = d.weDiff == null ? "" : Math.abs(d.weDiff) < 3 ? "В выходные и будни ты ешь одинаково." : d.weDiff > 0 ? `В выходные ты ешь на ${d.weDiff}% больше, чем в будни.` : `В выходные ты ешь на ${-d.weDiff}% меньше, чем в будни.`;
    const S7 = `<div class="wr-s g5 wr-v-calories">${wrapArt("calories")}${wrapMascot("wow","wr-m-calories")}<div class="wr-in">${top("Калории")}<div class="wr-vis"><div class="wr-gw">${dbars}</div></div><div class="wr-body"><div class="wr-num sm wa${d.avgK >= 9999.5 ? " xs" : ""}"><b class="num">${fmt(r0(d.avgK))}</b><span>ккал</span></div>
      <p class="wr-t wa">Столько ты ${gx("съедал", "съедала")} в среднем за день. Это ${r0(d.pct * 100)}% твоей нормы${Math.abs(d.pct - 1) <= 0.05 ? ", почти идеально" : ""}.</p></div></div></div>`;
    const why = [[r0(d.pro * 100) + "%", "белка от нормы в среднем"], [`${d.n} из ${d.base}`, "дней с записями"], [days(d.inNorm), "калории точно в норме"]].concat(d.w ? [[(d.w.to - d.w.from > 0 ? "+" : d.w.to - d.w.from < 0 ? "−" : "") + dec(Math.abs(r1(d.w.to - d.w.from))) + " кг", "вес за месяц"]] : []);
    const S8 = `<div class="wr-s g6 wr-v-character wt-${d.type[3]}">${wrapArt("character")}<div class="wr-in">${top("Главное")}<div class="wr-head"><span class="wr-sub wa" style="margin:0 0 12px">Твой характер месяца</span><div class="wr-type wa">${d.type[1]}</div><p class="wr-p wa">${d.type[2]}</p></div>
      <div class="wr-body"><div class="wr-why">${why.slice(0, 3).map(([v, l], i) => `<div style="--d:${(0.45 + i * 0.1).toFixed(2)}s"><b class="num">${v}</b><span>${l}</span></div>`).join("")}</div></div></div></div>`;
    const S9 = `<div class="wr-s g7 wr-v-share"><div class="wr-in">${top("Поделиться")}<div class="wr-body c">${wrapCardHTML(d)}<div class="wr-acts wa"><button class="btn white" id="wr-share">Поделиться</button><button class="lnk" id="wr-close2">Закрыть</button></div></div></div></div>`;
    return [S1, S2, S4, S5, S3, S6, S7, S8, S9].filter(Boolean);
  }
  const mn0 = (d) => MONN[d.m];
  function wrapCardHTML(d) {
    const dw = d.w ? r1(d.w.to - d.w.from) : null;
    return `<div class="wr-card wt-${d.type[3]} wa"><canvas class="wc-pat"></canvas><div class="wc-top"><span><img src="logo.png" alt="">Nomi Fit</span><span>${cap(MONN[d.m])} ${d.y}</span></div>
      <b class="wc-type">${d.type[1]}</b>
      <div class="wc-dots">${d.daily.map((x) => `<i class="${x ? "on" : ""}"></i>`).join("")}</div>
      <div class="wc-grid"><div><b class="num">${d.n}</b><span>${plural(d.n, "день", "дня", "дней")} в дневнике</span></div><div><b class="num">${d.best}</b><span>${plural(d.best, "день", "дня", "дней")} подряд без пропусков</span></div>
      <div><b class="num">${r0(d.pct * 100)}%</b><span>нормы калорий в среднем</span></div><div><b class="num">${dw != null ? (dw > 0 ? "+" : dw < 0 ? "−" : "") + dec(Math.abs(dw)) + " кг" : fmt(d.entries)}</b><span>${dw != null ? "вес за месяц" : plural(d.entries, "блюдо", "блюда", "блюд") + " записано"}</span></div></div>
      ${d.top[0] ? `<div class="wc-dish"><span>Блюдо месяца</span><b>${esc(d.top[0].n)}</b></div>` : ""}<span class="wc-bot">@nomifit_bot</span>${wrapMascot("wink","wr-m-share")}</div>`;
  }
  // фон итогов: поле точек, по которому идёт мягкая волна (точки — мотив приложения)
  function dotField(c, W, H, T, fx, fy, lim, sp = 20, q = null) {
    const cx = fx * W, cy = fy * H; c.clearRect(0, 0, W, H); c.fillStyle = "#fff";
    for (let y = sp / 2; y < lim; y += sp) for (let x = sp / 2; x < W; x += sp) {
      const w = 0.5 + 0.5 * Math.sin(T * 1.5 - Math.hypot(x - cx, y - cy) * 0.045), f = 1 - y / lim, a = (0.12 + 0.4 * w) * f * f;
      if (q && x > q[0] && x < q[2] && y > q[1] && y < q[3]) continue; if (a < 0.012) continue; c.globalAlpha = a; c.beginPath(); c.arc(x, y, 0.9 + 1.5 * w, 0, 6.2832); c.fill();
    }
    c.globalAlpha = 1;
  }
  // 2.1.333 (владелец): плашку убираем, пока открыты итоги (её не видно под ними), подсказку показываем сразу при закрытии
  function wrapSeenNow(d) {
    if (DEMO || !d) return;
    if (!S.settings.wrapSeen || S.settings.wrapSeen < d.key) { S.settings.wrapSeen = d.key; save(); }
    try { renderWrapBanner(); } catch (e) {}
  }
  function wrapDone(d, src) {
    if (DEMO || !d || src !== "ban" || S.settings.wrapHint || new Date().getDate() > 7) return;
    S.settings.wrapHint = 1; save(); toast("Итоги можно снова открыть в Профиле");
  }
  function wrapDecemberSnow() {
    const can=document.createElement("canvas"), g=can.getContext("2d");
    if(!g) return {show(){},pause(){},resize(){},dispose(){}};
    can.className="wr-snow";can.setAttribute("aria-hidden","true");
    const range=(a,b)=>a+(b-a)*Math.random();
    const N=64, sprites=[];
    for(let k=0;k<4;k++){
      const s=document.createElement("canvas");s.width=s.height=40;
      const c=s.getContext("2d");
      if(k===3){
        c.translate(20,20);c.lineCap="round";c.lineJoin="round";
        c.beginPath();
        for(let i=0;i<6;i++){
          c.moveTo(0,0);c.lineTo(0,-16);c.moveTo(-4,-12);c.lineTo(0,-8);c.lineTo(4,-12);c.rotate(Math.PI/3);
        }
        c.strokeStyle="#f5f9ff38";c.lineWidth=5.6;c.stroke();
        c.strokeStyle="#f8fbffe0";c.lineWidth=3.2;c.stroke();
      }else if(k===2){
        const b=c.createRadialGradient(20,20,0,20,20,20);
        [[0,"#fff"],[.24,"#ffffffd9"],[.55,"#ffffff64"],[1,"#ffffff00"]].forEach(([t,col])=>b.addColorStop(t,col));
        c.fillStyle=b;c.fillRect(0,0,40,40);
      }else{
        c.fillStyle=k===0?"#f1f8ff":"#fff";c.beginPath();
        c.ellipse(20,20,18,k===0?16:15,-.3,0,Math.PI*2);c.fill();
      }
      sprites.push(s);
    }
    let W=0,H=0,dpr=1,scale=1,flakes=[],raf=0,last=0,t=0,paused=false,dead=false;
    const spawn=(i,seed)=>{
      const k=i<35?0:i<52?1:i<59?2:3;
      return {k,x:range(-20,W+18),y:seed?range(-8,H+9):range(-42,-9),
        r:k===0?range(.64,1.34):k===1?range(1.25,2.48):k===2?range(3.65,6.8):range(3.45,4.45),
        fall:k===0?range(30,51):k===1?range(49,85):k===2?range(77,108):range(37,61),
        wind:k===0?range(5,12):k===1?range(7,19):k===2?range(14,27):range(10,19),
        sway:range(5,17),pace:range(.65,1.55),phase:range(0,Math.PI*2),
        alpha:k===0?range(.33,.68):k===1?range(.48,.88):k===2?range(.32,.61):range(.52,.76)};
    };
    const draw=(dt)=>{
      g.clearRect(0,0,W,H);t+=dt;
      const gust=1+.27*Math.sin(t*.75)+.15*Math.sin(t*1.32);
      for(let j=0;j<flakes.length;j++){
        let p=flakes[j];p.y+=p.fall*scale*dt;p.x+=(p.wind*gust+p.sway*Math.sin(t*p.pace+p.phase))*scale*dt;
        if(p.y>H+18) p=flakes[j]=spawn(j,false);
        if(p.x>W+18)p.x=-18;
        else if(p.x< -20)p.x=W+17;
        const s=p.r*scale,nearText=can.parentElement?.classList.contains("wr-v-share");
        g.globalAlpha=p.alpha*(nearText ? .76 : 1);
        g.drawImage(sprites[p.k],p.x-s,p.y-s,s*2,s*2);
      }
      g.globalAlpha=1;
    };
    const frame=(now)=>{
      raf=0;
      if(dead||paused||reduced||document.hidden||!can.isConnected){last=0;return;}
      if(!last)last=now;
      const elapsed=now-last;
      if(elapsed>=30){last=now;draw(Math.min(.06,elapsed/1000));}
      raf=requestAnimationFrame(frame);
    };
    const wake=()=>{if(!raf&&!dead&&!paused&&!reduced&&!document.hidden&&can.isConnected){last=0;raf=requestAnimationFrame(frame);}};
    const stop=()=>{if(raf)cancelAnimationFrame(raf);raf=0;last=0;};
    const resize=()=>{
      const box=can.getBoundingClientRect(), w=box.width,h=box.height;
      if(w<=0||h<=0||(Math.abs(w-W)<.5&&Math.abs(h-H)<.5))return;
      const ow=W,oh=H;W=w;H=h;scale=Math.max(.78,Math.min(1.2,W/390));dpr=Math.min(1.6,window.devicePixelRatio||1,720/W,1500/H);
      can.width=Math.round(W*dpr);can.height=Math.round(H*dpr);
      g.setTransform(can.width/W,0,0,can.height/H,0,0);
      if(!flakes.length)flakes=Array.from({length:N},(_,i)=>spawn(i,true));
      else for(const p of flakes){p.x*=W/ow;p.y*=H/oh;}
      draw(0);
    };
    const vis=()=>{if(document.hidden)stop();else wake();};
    document.addEventListener("visibilitychange",vis);
    return {
      show(slide){if(can.parentElement!==slide)slide.prepend(can);resize();draw(0);paused=false;wake();},
      pause(value){paused=value;if(value)stop();else wake();},
      resize,
      dispose(){dead=true;stop();can.remove();document.removeEventListener("visibilitychange",vis);}
    };
  }


  function openWrap(d, src) { // src = "ban": открыто с плашки на главной (подсказка про Профиль только тогда)
    if (!d?.preview) stAdd("v_wrap");
    if (!d || stageBusy) return; stageBusy = true; haptic("medium");
    // 2.1.317 (владелец): после просмотра плашка «Итоги … готовы» висит ещё час (можно открыть снова), потом уходит; смахнуть можно сразу
    if (d.nick) d.type = d.nick;
    if (!d.preview) setTimeout(() => wrapSeenNow(d), 450); // итоги уже на экране и закрывают главную
    if (!d.preview && !DEMO && (!S.settings.wrapViewed || S.settings.wrapViewed.k !== d.key)) { S.settings.wrapViewed = { k: d.key, t: Date.now() }; save(); }
    const slides = wrapSlides(d), N = slides.length, DUR = 6500;
    const el = document.createElement("div"); el.className = "wrap wr-redesign";
    el.innerHTML = `<div class="wr-frame"><div class="wr-bars-top">${slides.map(() => "<i><s></s></i>").join("")}</div><button class="wr-x" aria-label="Закрыть">${icon("x")}</button><div class="wr-stage">${slides.join("")}</div></div>`;
    const winter = d.m === 11; // месяц отчёта, а не месяц открытия
    const snow = winter ? wrapDecemberSnow() : null;
    if (winter) el.classList.add("wr-december");
    document.body.appendChild(el);
    const ss = $$(".wr-s", el), bars = $$(".wr-bars-top i", el);
    const pat = document.createElement("canvas"), dpr = Math.min(2, window.devicePixelRatio || 1); pat.className = "wr-pat";
    const FOC = [[0.85, 0.08], [0.12, 0.12], [0.9, 0.22], [0.5, 0.02], [0.15, 0.06], [0.82, 0.16], [0.3, 0.1], [0.7, 0.05], [0.5, 0.04]];
    let praf = 0, PW = 0, PH = 0;
    const psize = () => { const r = $(".wr-frame", el).getBoundingClientRect(); PW = r.width; PH = r.height; pat.width = PW * dpr; pat.height = PH * dpr; };
    const pdraw = () => {
      const c = pat.getContext("2d"), f = FOC[Math.max(0, i) % FOC.length];
      c.setTransform(dpr, 0, 0, dpr, 0, 0);
      dotField(c, PW, PH, 2.2, f[0], f[1], PH * (ss[i]?.classList.contains("wr-v-cover") ? .64 : .44), Math.max(14, PW / 19));
    };
    const fit = () => ss.forEach((sl) => { const inn = $(".wr-in", sl); sl.classList.remove("t1", "t2", "t3"); for (const c of ["t1", "t2", "t3"]) { if (inn.scrollHeight <= inn.clientHeight + 1) break; sl.classList.add(c); } });
    const onRs = () => { psize(); fit(); if (i >= 0) pdraw(); snow?.resize(); };
    psize(); window.addEventListener("resize", onRs);
    const wc = $(".wc-pat", el); if (wc) { const r = wc.getBoundingClientRect(), w = r.width || 270, h = 150; wc.width = w * dpr; wc.height = h * dpr; const c = wc.getContext("2d"); c.setTransform(dpr, 0, 0, dpr, 0, 0); dotField(c, w, h, 2.2, 0.9, 0.05, h, 14); }
    let i = -1, timer = null, t0 = 0, left = DUR, paused = false;
    const loadArt = (s) => { if (s) $$("[data-wrap-src]:not([src])", s).forEach((img) => { img.src = img.dataset.wrapSrc; }); };
    const fx = (s) => {
      const hosts = $$(".wr-story-mascot", s);
      NM.list = NM.list.filter((m) => !el.contains(m.el) || hosts.includes(m.el));
      for (const host of hosts) {
        const current = NM.list.find((x) => x.el === host);
        if (current) current.wrapEntered = performance.now();
        else nmMake(host, host.getBoundingClientRect().width || 44);
      }
    };
    loadArt(ss[0]); loadArt(ss[1]);
    const run = () => { clearTimeout(timer); if (i >= N - 1) return; t0 = Date.now(); timer = setTimeout(() => go(i + 1), left); };
    const go = (n) => {
      if (n < 0) n = 0; if (n >= N) return; i = n; left = DUR; haptic("sel");
      ss.forEach((s, j) => { s.classList.toggle("on", j === i); s.classList.toggle("past", j < i); }); el.classList.toggle("last", i === N - 1);
      bars.forEach((b, j) => { b.className = j < i ? "done" : ""; });
      const b = bars[i]; void b.offsetWidth; b.className = i === N - 1 ? "done" : "run"; b.style.setProperty("--dur", DUR + "ms");
      const s = ss[i]; s.classList.remove("in"); void s.offsetWidth; s.classList.add("in"); if (i < N - 1) { s.insertBefore(pat, s.firstChild); pdraw(); } else pat.remove();
      loadArt(s); loadArt(ss[i + 1]); fx(s); snow?.show(s);
      $$("[data-cu]", s).forEach((x) => countUp(x, +x.dataset.cu, { from: 0, dur: 1100, force: true }));
      el.classList.toggle("paused", false); paused = false; run();
    };
    const pause = () => { if (paused || i >= N - 1) return; paused = true; clearTimeout(timer); left = Math.max(300, left - (Date.now() - t0)); el.classList.add("paused"); snow?.pause(true); };
    const resume = () => { if (!paused) return; paused = false; el.classList.remove("paused"); snow?.pause(false); run(); };
    const close = () => { if (!stageClose) return; stageClose = null; snow?.dispose(); wrapDone(d, src); clearTimeout(timer); cancelAnimationFrame(praf); window.removeEventListener("resize", onRs); el.classList.remove("on"); setTimeout(() => el.remove(), 450); updateBack(); setTimeout(() => { stageBusy = false; afterStage.splice(0).forEach((f) => f()); }, 500); };
    stageClose = close;
    let pointer = null, axis = "", downT = 0, hold = null, sx = 0, sy = 0, lastY = 0, lastT = 0, vy = 0;
    const stage = $(".wr-stage", el), frame = $(".wr-frame", el);
    const finish = () => { clearTimeout(hold); pointer = null; axis = ""; lastT = 0; };
    const capture = (e) => { try { stage.setPointerCapture(e.pointerId); } catch (_) {} };
    const turn = (dir) => {
      const n = i + dir;
      if (n < 0 || n >= N) resume(); else go(n);
    };
    stage.addEventListener("pointerdown", (e) => {
      if (pointer != null || stageClose !== close || e.button !== 0 || e.target.closest("button")) return;
      pointer = e.pointerId; axis = ""; sx = e.clientX; sy = e.clientY; downT = Date.now(); lastT = 0; vy = 0;
      hold = setTimeout(pause, 220);
    });
    const drgSet = (dy, anim) => { const p = Math.min(Math.max(dy, 0) / innerHeight, 1); frame.style.transition = anim ? "transform .3s cubic-bezier(.22,1,.36,1), border-radius .3s, opacity .3s" : "none"; frame.style.transform = dy > 0 ? `translateY(${dy}px) scale(${1 - p * 0.25})` : ""; frame.style.borderRadius = dy > 0 ? "24px" : "";  el.style.transition = anim ? "background-color .3s" : "none"; el.style.backgroundColor = dy > 0 ? `rgba(14,14,20,${1 - p * 1.6})` : ""; };
    stage.addEventListener("pointermove", (e) => {
      if (e.pointerId !== pointer) return;
      const dy = e.clientY - sy, dx = e.clientX - sx, ax = Math.abs(dx), ay = Math.abs(dy);
      if (!axis && Math.max(ax, ay) > 12) {
        clearTimeout(hold);
        if (ax > ay * 1.2) { axis = "x"; capture(e); }
        else if (dy > ax * 1.2) { axis = "down"; pause(); capture(e); }
        else if (-dy > ax * 1.2) axis = "up";
      }
      if (axis !== "down") return;
      const t = performance.now();
      if (lastT) vy = (e.clientY - lastY) / Math.max(t - lastT, 1);
      lastY = e.clientY; lastT = t; drgSet(dy, false);
    });
    stage.addEventListener("pointerup", (e) => {
      if (e.pointerId !== pointer) return;
      const mode = axis, dy = e.clientY - sy, dx = e.clientX - sx, ax = Math.abs(dx), ay = Math.abs(dy);
      const long = Date.now() - downT > 220;
      finish();
      if (mode === "down") {
        if (dy > 110 || (vy > 0.6 && dy > 40)) { frame.style.transition = "transform .34s cubic-bezier(.4,0,1,1), opacity .3s"; frame.style.transform = `translateY(${innerHeight * 0.75}px) scale(.68)`; frame.style.opacity = "0"; el.style.transition = "background-color .32s"; el.style.backgroundColor = "rgba(14,14,20,0)"; setTimeout(close, 260); }
        else { drgSet(0, true); resume(); }
        return;
      }
      const bounds = stage.getBoundingClientRect(), minSwipe = Math.min(62, Math.max(36, bounds.width * .12));
      if ((!mode || mode === "x") && ax >= minSwipe && ax > ay * 1.2) { turn(dx < 0 ? 1 : -1); return; }
      if (!mode && dy > 90 && dy > ax * 1.2) { close(); return; }
      if (mode || long || Math.max(ax, ay) > 12 || e.target.closest("button")) { resume(); return; }
      const at = (sx - bounds.left) / bounds.width;
      if (at < .32) turn(-1); else if (at > .68) turn(1); else resume();
    });
    const cancel = (e) => {
      if (e.pointerId !== pointer) return;
      const wasDown = axis === "down"; finish(); if (wasDown) drgSet(0, true); resume();
    };
    stage.addEventListener("pointercancel", cancel);
    stage.addEventListener("lostpointercapture", (e) => { if (e.target === stage) cancel(e); });
    $(".wr-x", el).onclick = close; $("#wr-close2", el).onclick = close;
    $("#wr-share", el).onclick = () => shareWrap(d, true);
    fit(); updateBack(); raf2(() => { if (stageClose !== close) return; el.classList.add("on"); go(0); });
  }
  // картинка для сторис 1080×1920 в том же стиле, что последний экран
  async function drawWrapCard(d) {
    try { await Promise.all([document.fonts.load('400 38px "Inter"'), document.fonts.load('500 28px "Inter"')]); } catch (e) {}
    const img = (src) => new Promise((resolve) => { const im = new Image(); im.onload = () => resolve(im); im.onerror = () => resolve(null); im.src = src; });
    const host = document.createElement("span"); host.className = "wr-story-mascot"; host.dataset.wrapMood = "wink";
    const mascot = nmMake(host, 44);
    NM.list = NM.list.filter((m) => m !== mascot);
    const svg = host.querySelector("svg"); svg.setAttribute("xmlns", "http://www.w3.org/2000/svg");
    const [logo, nomi] = await Promise.all([img("logo.png"), img("data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg.outerHTML))]);
    const W=1080,H=1920,c=document.createElement("canvas"); c.width=W;c.height=H;
    const x=c.getContext("2d"), k=2.8, cw=318,ch=464,p=22,right=cw-p;
    x.fillStyle="#121217";x.fillRect(0,0,W,H);x.translate((W-cw*k)/2,(H-ch*k)/2);x.scale(k,k);
    const tc=({cal:["#4636C4","#7C6EEA","#CBCAFB"],pro:["#D9405F","#F07C7A","#FDBE86"],carb:["#2F8A52","#4FAE6C","#B9D766"],fat:["#3A5ED6","#6E95EF","#BBD0FB"]})[d.type[3]] || ["#D9405F","#F07C7A","#FDBE86"];
    const g=x.createLinearGradient(0,0,cw*.52,ch);tc.forEach((v,i)=>g.addColorStop(i/2,v));
    x.save();x.beginPath();x.roundRect ? x.roundRect(0,0,cw,ch,26) : x.rect(0,0,cw,ch);x.clip();x.fillStyle=g;x.fillRect(0,0,cw,ch);
    const dc=document.createElement("canvas");dc.width=318;dc.height=150;dotField(dc.getContext("2d"),318,150,2.2,.9,.05,150,14);x.drawImage(dc,0,0);
    const font=(size,weight=400)=>`${weight} ${size}px Inter, system-ui, sans-serif`;
    const txt=(t,u,v,sz,weight=400,col="#fff",al="left")=>{x.font=font(sz,weight);x.fillStyle=col;x.textAlign=al;x.fillText(t,u,v);};
    const dim="rgba(255,255,255,.78)", line=(a,b,u,v)=>{x.strokeStyle="rgba(255,255,255,.24)";x.lineWidth=.7;x.beginPath();x.moveTo(a,b);x.lineTo(u,v);x.stroke();};
    const fit=(s,sz,w,min=12)=>{x.font=font(sz);while(sz>min&&x.measureText(s).width>w)x.font=font(--sz);return sz;};
    const trim=(s,sz,w)=>{x.font=font(sz);if(x.measureText(s).width<=w)return s;const a=Array.from(s);while(a.length&&x.measureText(a.join("")+"…").width>w)a.pop();return a.join("").trim()+"…";};
    if(logo){x.save();x.beginPath();x.roundRect ? x.roundRect(p,20,22,22,7) : x.rect(p,20,22,22);x.clip();x.drawImage(logo,p,20,22,22);x.restore();}
    txt("Nomi Fit",52,36,12,500);txt(tr(`${cap(MONN[d.m])} ${d.y}`),right,36,12,400,dim,"right");
    const title=tr(d.type[1]);const words=title.split(" ");let lines=[title], ts=fit(title,32,cw-2*p,24);
    if(x.measureText(title).width>cw-2*p&&words.length>1){let cut=1;while(cut<words.length-1&&x.measureText(words.slice(0,cut+1).join(" ")).width<cw-2*p)cut++;lines=[words.slice(0,cut).join(" "),words.slice(cut).join(" ")];ts=Math.min(...lines.map(t=>fit(t,29,cw-2*p,16)));}
    lines.forEach((t,i)=>txt(trim(t,ts,cw-2*p),p,137-(lines.length-1-i)*31,ts));
    const step=(cw-2*p-4)/Math.max(1,d.daily.length-1);d.daily.forEach((v,i)=>{x.fillStyle=v?"#fff":"rgba(255,255,255,.33)";x.beginPath();x.arc(p+2+i*step,169,2.35,0,Math.PI*2);x.fill();});
    const dw = d.w ? r1(d.w.to-d.w.from) : null;
    const cells=[[String(d.n),tr(plural(d.n,"день","дня","дней")+" в дневнике")],[String(d.best),tr(plural(d.best,"день","дня","дней")+" подряд без пропусков")],[r0(d.pct*100)+"%",tr("нормы калорий в среднем")],[dw==null?fmt(d.entries):(dw>0?"+":dw<0?"−":"")+dec(Math.abs(dw))+" "+tr("кг"),dw==null?tr(plural(d.entries,"блюдо","блюда","блюд")+" записано"):tr("вес за месяц")]];
    const cw2=(cw-2*p)/2;
    const gridTop=190, rowH=85, gridEnd=gridTop+2*rowH;
    [gridTop,gridTop+rowH,gridEnd].forEach(y=>line(p,y,right,y));line(p+cw2,gridTop,p+cw2,gridEnd);
    cells.forEach(([v,l],i)=>{
      const u=p+(i%2?(cw2+16):0),y=gridTop+Math.floor(i/2)*rowH;
      txt(v,u,y+32,fit(v,24,cw2-18,16),500);
      let parts=[""];x.font=font(12);
      for(const word of l.split(" ")){const a=parts.at(-1),b=a?a+" "+word:word;if(a&&x.measureText(b).width>cw2-16)parts.push(word);else parts[parts.length-1]=b;}
      parts.slice(0,2).forEach((part,j)=>txt(trim(part,12,cw2-16),u,y+52+j*14.5,12,400,dim));
    });
    if(d.top[0]){txt(tr("Блюдо месяца"),p,383,12,400,dim);txt(trim(d.top[0].n,16,cw-2*p-54),p,406,16,500);}
    if(nomi)x.drawImage(nomi,right-42,393,42,42);txt("@nomifit_bot",p,438,12,400,dim);x.restore();
    return c;
  }
  async function shareWrap(d, redesign) {
    const b = $("#wr-share"); if (!b || b.disabled) return; b.disabled = true; const lbl = b.innerHTML; b.textContent = "Готовлю картинку…"; haptic("light");
    try {
      const c = await (redesign ? drawWrapCard(d) : drawLegacyWrapCard(d)), dataUrl = c.toDataURL("image/jpeg", 0.88);
      const story = inTg && API && tg.initData && tg.shareToStory && tg.isVersionAtLeast && tg.isVersionAtLeast("7.8");
      if (story) {
        const r = await fetch(API.replace(/\/$/, "") + "/story", { method: "POST", headers: { "Content-Type": "application/json", "X-Init-Data": tg.initData }, body: JSON.stringify({ img: dataUrl.split(",")[1] }) });
        const j = await r.json().catch(() => ({})); if (!r.ok || !j.url) throw new Error("story upload " + r.status);
        tg.shareToStory(j.url, { text: tr("Мои итоги месяца в Nomi Fit") + " @nomifit_bot" });
      } else {
        const blob = await (await fetch(dataUrl)).blob(), file = new File([blob], `nomi-${d.key}.jpg`, { type: "image/jpeg" });
        if (navigator.canShare && navigator.canShare({ files: [file] })) await navigator.share({ files: [file] });
        else { const a = document.createElement("a"); a.href = dataUrl; a.download = file.name; document.body.appendChild(a); a.click(); a.remove(); toast("Картинка сохранена"); }
      }
    } catch (e) { if (!(e && e.name === "AbortError")) { toast("Не получилось поделиться. Попробуй ещё раз"); reportErr(e, "wrap share"); } }
    b.disabled = false; b.innerHTML = lbl;
  }
  // кубок для плашки итогов месяца: белый с полупрозрачными слоями, как иллюстрации достижений
  const WB_CUP = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7.2 5.6H4.6c0 3.4 1.7 5.3 4 5.6" fill="none" stroke="currentColor" stroke-opacity=".6" stroke-width="1.6" stroke-linecap="round"/><path d="M16.8 5.6h2.6c0 3.4-1.7 5.3-4 5.6" fill="none" stroke="currentColor" stroke-opacity=".6" stroke-width="1.6" stroke-linecap="round"/><path d="M7 3.8h10v5.4a5 5 0 0 1-10 0z" fill="currentColor"/><path d="M9 5.2v3.6a3 3 0 0 0 1.4 2.5" fill="none" stroke="rgba(0,0,0,.25)" stroke-opacity=".6" stroke-width="1.3" stroke-linecap="round"/><rect x="10.9" y="14" width="2.2" height="3.4" rx=".6" fill="currentColor" fill-opacity=".75"/><rect x="8" y="17.4" width="8" height="2.8" rx="1.2" fill="currentColor" fill-opacity=".9"/></svg>`;
  function renderWrapBanner() {
    const box = $("#t-wrap"); if (!box) return;
    // 2.1.317 (владелец): плашка висит 3 дня с первого показа (не дольше 7-го числа), после просмотра итогов ещё час; смахивается пальцем
    const now = new Date(), d = wrapOn() && now.getDate() <= 7 ? lastWrap() : null;
    let show = d && (!S.settings.wrapSeen || S.settings.wrapSeen < d.key);
    if (show && !DEMO) {
      const f = S.settings.wrapFirst;
      if (!f || f.k !== d.key) { S.settings.wrapFirst = { k: d.key, day: todayKey() }; save(); }
      else if ((Date.parse(todayKey()) - Date.parse(f.day)) / 864e5 >= 3) show = false;
      const v = S.settings.wrapViewed; if (v && v.k === d.key && Date.now() - v.t > 36e5) show = false;
    }
    const html = show ? `<div class="wr-ban tap" id="wr-ban" role="button"><span class="wb-ic">${WB_CUP}</span><span class="wb-t"><b>Итоги ${MONG[d.m]} готовы</b><span>Твой месяц в цифрах</span></span>${icon("right", "wb-ch")}</div><div class="gap"></div>` : "";
    if (box._h === html) return; box._h = html; box.innerHTML = html;
    if (!show) return;
    // 2.1.336 (владелец): смахивание убрано, плашка уходит после просмотра итогов или через 3 дня
    $("#wr-ban").onclick = () => openWrap(lastWrap(), "ban");
  }
  // ---------- «Первые шаги» для новичков (2.1.215): цель по весу и первый приём пищи; при поддержании одна карточка ----------
  // одно и то же блюдо, записанное по-разному («Куриная грудка отварная» и «грудка куриная варёная»): без регистра, ё, знаков и порядка слов
  const NK_SYN = { "отварная": "вар", "отварной": "вар", "отварное": "вар", "отварные": "вар", "варёная": "вар", "варёный": "вар", "варёное": "вар", "варёные": "вар", "вареная": "вар", "вареный": "вар", "вареное": "вар", "вареные": "вар" };
  // одно название для группы одинаковых блюд: которое записывали чаще, при равенстве самое свежее (везде одинаково)
  const nameOf = (L) => { const c = {}, t = {}; L.forEach((e) => { const v = String(e.n || "").trim().replace(/\s+/g, " "); if (!v) return; c[v] = (c[v] || 0) + 1; t[v] = Math.max(t[v] || 0, +e.t || 0); }); return Object.keys(c).sort((p, q) => c[q] - c[p] || t[q] - t[p])[0] || ""; };
  const nameKey = (n) => String(n || "").toLowerCase().replace(/ё/g, "е").replace(/[^a-zа-я0-9%ʻ‘'әғқңөұүһі]+/gi, " ").trim().split(/\s+/).map((w) => NK_SYN[w] || NK_SYN[w.replace(/е/g, "ё")] || w).sort().join(" ");
  const hasFood = () => Object.values(S.days || {}).some((l) => l && l.length);
  const fsInfo = () => {
    const fs = S.settings && S.settings.fs; if (!fs || fs.done || !S.onboarded) return null;
    const food = hasFood(), one = S.profile.goal === "keep" || manualOn();
    if (one) { if (food) { fs.done = 1; save(); return null; } return { one: 1 }; }
    const goal = !!S.plan; return { goal, food, k: (goal ? 1 : 0) + (food ? 1 : 0), all: goal && food };
  };
  const stepsOn = () => !!fsInfo();
  let fsKind = null;
  // хлопушка неподвижная (Noto Emoji, Google, CC BY 4.0; без сети обычный 🎉), в момент выполнения за ней разлетаются частички (2.1.218)
  const POP_SVG = "https://fonts.gstatic.com/s/e/notoemoji/latest/1f389/emoji.svg";
  const CF_C = ["#6553E0", "#9A8EF2", "#EE6079", "#F6967B", "#43A469", "#C6DC6C", "#5B7FEC", "#FDBE86"];
  function playPop(box, animate) {
    const em = $(".stp-em", box), img = $(".stp-svg", box); if (!em) return;
    const ok = () => { if (img.naturalWidth) box.classList.add("fin"); };
    if (img) { if (img.complete) ok(); else img.onload = ok; }
    if (!animate || reduced || !em.animate) return;
    for (let i = 0; i < 16; i++) {
      const s = document.createElement("span"); s.className = "stp-cf"; s.style.background = CF_C[i % CF_C.length];
      if (i % 3 === 0) { s.style.width = s.style.height = "6px"; s.style.borderRadius = "50%"; }
      em.insertBefore(s, em.firstChild);
      const a = (-168 + (i / 15) * 156 + (Math.random() * 10 - 5)) * Math.PI / 180, d = 55 + Math.random() * 55;
      const x = Math.cos(a) * d, y = Math.sin(a) * d, r = Math.random() * 540 - 270;
      const an = s.animate([
        { transform: "translate(-50%,-50%) scale(.4)", opacity: 1 },
        { transform: `translate(calc(-50% + ${x}px), calc(-50% + ${y}px)) rotate(${r / 2}deg) scale(1)`, opacity: 1, offset: 0.45 },
        { transform: `translate(calc(-50% + ${x * 1.15}px), calc(-50% + ${y + 70}px)) rotate(${r}deg) scale(.9)`, opacity: 0 }
      ], { duration: 1000 + Math.random() * 250, easing: "cubic-bezier(.2,.7,.4,1)", delay: 250, fill: "both" });
      an.onfinish = () => s.remove();
    }
  }
  function renderSteps() {
    const box = $("#t-steps"); if (!box) return;
    const fi = fsInfo();
    const kind = !fi ? "" : fi.one ? "one" : fi.all ? "all" : "steps", prev = fsKind;
    // пока открыто окно (цель, добавление еды), карточку не трогаем: обновим после закрытия, чтобы человек увидел, как отмечается шаг
    if (sheetOpen && prev && kind !== "" && (kind !== prev || (kind === "steps" && box._k !== fi.k + "" + fi.goal))) { clearTimeout(box._w); box._w = setTimeout(renderSteps, 250); return; }
    const anim = !reduced && !!prev;
    if (kind === "steps" && prev === "steps" && $(".stp-bar", box)) { // тот же список: меняем на месте и плавно
      const key = fi.k + "" + fi.goal; if (box._k === key) return; box._k = key;
      $(".stp-h span", box).textContent = fi.k + " из 2";
      $(".stp-bar i", box).style.width = Math.max(4, fi.k * 50) + "%";
      [["#stp-goal", fi.goal], ["#stp-food", fi.food]].forEach(([id, ok], i) => {
        const r = $(id, box); if (!r || r.classList.contains("done") === ok) return;
        r.classList.toggle("done", ok); r.disabled = ok;
        $(".stp-c", r).innerHTML = ok ? CHK : String(i + 1);
        const ch = $(".chev", r); if (ok && ch) ch.remove(); else if (!ok && !ch) r.insertAdjacentHTML("beforeend", icon("right", "chev"));
        if (ok && anim) { r.classList.remove("tick"); void r.offsetWidth; r.classList.add("tick"); haptic("light"); }
      });
      return;
    }
    if (kind === prev && box._h) return;
    fsKind = kind;
    const st = (n, ok, t, x, id) => `<button class="stp-r${ok ? " done" : ""}" id="${id}"${ok ? " disabled" : ""}><span class="stp-c">${ok ? icon("check") : n}</span><span class="stp-t"><b>${t}</b><span>${x}</span></span>${ok ? "" : icon("right", "chev")}</button>`;
    const html = !fi ? "" : fi.one
      ? `<div class="stp"><div class="stp-one"><span class="stp-ic">${icon("dish")}</span><div class="stp-t"><b>Запиши первый приём пищи</b><span>Nomi AI посчитает калории и БЖУ</span></div></div><button class="btn stp-add" id="stp-add">${icon("plus")}Добавить еду</button></div><div class="gap"></div>`
      : fi.all
        ? `<div class="stp"><div class="stp-ok"><div class="stp-em"><span class="stp-emo">🎉</span><img class="stp-svg" src="${POP_SVG}" alt=""></div><b>Всё готово</b><p>Теперь записывай еду в течение дня, а Nomi подскажет, сколько осталось и что лучше съесть.</p><button class="btn stp-go" id="stp-go">Приступить</button></div></div><div class="gap"></div>`
        : `<div class="stp"><div class="stp-h"><b>Первые шаги</b><span>${fi.k} из 2</span></div><div class="stp-bar"><i style="width:${Math.max(4, fi.k * 50)}%"></i></div>${st(1, fi.goal, "Поставь цель по весу", "Рассчитаем норму и этапы до цели", "stp-goal")}${st(2, fi.food, "Запиши первый приём пищи", "Nomi AI посчитает калории и БЖУ", "stp-food")}</div><div class="gap"></div>`;
    box._h = html; box._k = fi && !fi.one && !fi.all ? fi.k + "" + fi.goal : ""; box.classList.remove("fin"); box.innerHTML = html;
    const card = $(".stp", box);
    if (card && fi.all) { const pop = prev === "steps" && anim; if (pop) { card.classList.add("pop"); haptic("ok"); } playPop(box, pop); }
    if ($("#stp-goal")) $("#stp-goal").onclick = () => openGoal();
    if ($("#stp-food")) $("#stp-food").onclick = () => { haptic("medium"); openAdd(); };
    if ($("#stp-add")) $("#stp-add").onclick = () => { haptic("medium"); openAdd(); };
    if ($("#stp-go")) $("#stp-go").onclick = () => { haptic("light"); S.settings.fs.done = 1; save(); card.classList.add("out"); setTimeout(() => {
      // 2.1.392: всё ниже карточки плавно поднимается сдвигом (transform), высота не анимируется: так не теряются кадры
      const sib = reduced ? [] : [...box.parentNode.children].filter((e) => e !== box && (box.compareDocumentPosition(e) & 4)), y0 = sib.map((e) => e.getBoundingClientRect().top);
      box._h = ""; box.innerHTML = ""; fsKind = ""; renderTodayGoal();
      sib.forEach((e, i) => { const d = y0[i] - e.getBoundingClientRect().top; if (!e.isConnected || d < 1) return; e.style.transition = "none"; e.style.transform = `translateY(${d}px)`; });
      void box.offsetHeight;
      sib.forEach((e) => { if (!e.style.transform) return; e.style.transition = "transform .45s cubic-bezier(.22,.8,.3,1)"; e.style.transform = ""; setTimeout(() => { e.style.transition = ""; }, 480); });
    }, 260); };
  }
  // ---------- автонастройка цели (2.1.554) ----------
  // Решения принимаются по темпу изменения веса (наклон за 28 дней), а не по отклонению от линии плана:
  // после сдвига срока отклонение становится нулём, и по нему не видно, помог ли прошлый шаг.
  // Набор: быстрый темп спрашиваем; умеренный → спокойный; спокойный → калории вниз. Отстаём → калории вверх (или темп обратно, если бот его снижал).
  // Похудение: быстрее 1% в неделю → темп спокойнее, потом калории вверх; отстаём или вес стоит → калории вниз, у минимума спрашиваем; опережаем → срок раньше.
  // Вес пошёл по плану после поправки: поправку оставляем (она верная). Бот снижал темп, а вес начал отставать: спрашивает, вернуть ли темп.
  // Пределы: шаг до 150 ккал, всего не больше 300 в любую сторону, не чаще раза в 6 недель, профицит набора не меньше 100 ккал, дефицит похудения не меньше 150.
  // Норму не трогаем, если записи еды объясняют расхождение (переедает или недоедает), и пока доступна подсказка «Норму можно уточнить».
  const KSTEP = 150, KMAX = 300, AUTO_GAP = 42, ASK_OFF = 30; // 42 дня: окно темпа 6 недель, следующее решение видит только результат прошлого шага
  const PACE_NOM = ["спокойный", "умеренный", "быстрый"], PACE_GEN = ["спокойного", "умеренного", "быстрого"];
  const daysBetween = (a, b) => dayIndex(b) - dayIndex(a);
  const daysAgoKey = (k, n) => dkey(addDays(fromKey(k), -n));
  // что видно по весу: темп за 6 недель сегодня и 14 дней назад (оба окна должны согласиться).
  // Отклонение должно быть и заметным (не меньше 0,15 кг в неделю и доли плана), и больше трёх ошибок оценки se:
  // вода даёт ошибку наклона 0,1–0,2 кг в неделю, а план спокойного набора у женщин около 0,06–0,17. Проверка идёт каждый день,
  // поэтому без этого бот ошибался примерно раз за 9 месяцев у каждого (Monte Carlo); так ошибается примерно у одного из 20
  const WIN = 42;
  function sustainedState(pl, pi) {
    const tk = todayKey(), a = wRateAt(tk, WIN), b = wRateAt(daysAgoKey(tk, 14), WIN);
    if (!a || !b || !(pi.kw > 0)) return null;
    const sign = pl.type === "lose" ? -1 : 1, kw = pi.kw;
    const dev = (w, rel) => Math.max(rel * kw, 0.15, 3 * w.se);
    const ahead = (w) => sign * w.kgw - kw >= dev(w, 0.25), behind = (w) => kw - sign * w.kgw >= dev(w, 0.4);
    // слишком быстро: дальше предела безопасного темпа (похудение 1% в неделю, набор 0,5%) хотя бы на одну ошибку оценки
    const lim = (w) => (pl.type === "gain" ? 0.005 : 0.01) * w.w;
    const fast = (w) => sign * w.kgw - lim(w) >= w.se;
    return { ahead: ahead(a) && ahead(b), behind: behind(a) && behind(b), fast: fast(a) && fast(b), kgw: a.kgw };
  }
  const askOpen = (pl, kind) => { const off = (pl.askOff || {})[kind]; return !off || off <= todayKey(); };
  const askFor = (pl, kind) => { pl.ask = { k: kind }; save(); };
  // вопросы, которые бот задаёт, когда сам менять нельзя или нужно согласие
  const ASK = {
    fastgain: () => ({ t: "Вес растёт быстро. Такой темп набора чаще уходит в жир. Снизить темп до умеренного?", yes: "Снизить", no: "Оставить" }),
    maxgain: (pl) => ({ t: `Вес растёт медленнее плана, а калории уже подняты до максимума. Повысить темп до ${PACE_GEN[pl.pace + 1]}?`, yes: "Повысить", no: "Оставить" }),
    limlose: () => ({ t: "Вес идёт медленнее плана, а норма уже на безопасном пределе. Пересчитать план от текущего веса? Прогресс сохранится, срок сдвинется.", yes: "Пересчитать", no: "Оставить" }),
    restorepace: () => ({ t: "Вес снова идёт по плану. Вернуть прежний темп?", yes: "Вернуть", no: "Оставить" }),
    fastlose: () => ({ t: "Вес уходит очень быстро, а темп и калории уже на минимуме. Сделать неделю на поддержании?", yes: "Да", no: "Нет" }),
  };
  // неделя на поддержании так же, как кнопка в подсказке (pl.brk, прошлые паузы в pl.brks)
  function startBreak(pl) {
    const tk = todayKey();
    if (pl.brk && pl.brk.from < pl.brk.to) pl.brks = breakWindows(pl);
    pl.brk = { from: tk, to: dkey(addDays(fromKey(tk), 7)) };
  }
  // ответ на вопрос: «нет» откладывает такой же вопрос на 30 дней
  function resolveAsk(pl, kind, yes) {
    pl.ask = null; pl.auto = todayKey(); // ответ тоже решение: следующий шаг не раньше чем через 6 недель
    if (!yes) { pl.askOff = Object.assign({}, pl.askOff, { [kind]: dkey(addDays(new Date(), kind === "limlose" ? 90 : ASK_OFF)) }); save(); return; } // «пересчитать план» после отказа не повторяем каждые 6 недель
    if (kind === "fastgain") { pl.pace = 1; pl.pref = 1; pl.botPace = false; planSlip(); }
    if (kind === "maxgain") { pl.pace = Math.min(2, pl.pace + 1); pl.pref = pl.pace; pl.botPace = false; planSlip(); }
    if (kind === "limlose") planSlip();
    if (kind === "restorepace") { pl.pace = Math.min(2, pl.pace + 1); if (pl.pace >= (pl.pref ?? pl.pace)) pl.botPace = false; planSlip(); }
    if (kind === "fastlose") startBreak(pl);
    save(); lastVals.clear(); refreshAll();
  }
  let askShown = false;
  function showAsk(pl) {
    const kind = pl.ask.k, a = ASK[kind] ? ASK[kind](pl) : null; if (!a) { pl.ask = null; save(); return; }
    const go = (yes) => { if (!S.plan) return; resolveAsk(S.plan, kind, yes); };
    showNote(a.t, [{ label: a.yes, fn: () => go(true) }, { label: a.no, ghost: true, fn: () => go(false) }]); // основная слева
  }
  // плашка снизу: текст и кнопки (по умолчанию «Хорошо»)
  function showNote(text, actions) {
    const old = document.getElementById("plan-note"); if (old) old.remove();
    const el = document.createElement("div"); el.id = "plan-note"; el.className = "pnote";
    el.innerHTML = `<p></p><div class="pnote-b"></div>`;
    el.querySelector("p").textContent = text;
    const box = el.querySelector(".pnote-b");
    (actions || [{ label: "Хорошо" }]).forEach((a) => {
      const b = document.createElement("button"); b.className = "btn" + (a.ghost ? " ghost" : ""); b.textContent = a.label;
      b.onclick = () => { el.remove(); if (a.fn) a.fn(); };
      box.appendChild(b);
    });
    document.body.appendChild(el);
    requestAnimationFrame(() => el.classList.add("in"));
  }
  // питание за 4 недели объясняет расхождение: тогда норму не трогаем, а подсказки «Калории часто выше/ниже нормы» и «Сверка с целью» просят держаться нормы
  function eatExplains(gain, why) {
    const e = recentEat(28); if (!e || e.n < 14 || !(e.norm > 0)) return false;
    const r = e.avg / e.norm;
    if (gain) return why === "behind" ? r < 0.93 : r > 1.1;
    return why === "behind" ? r > 1.07 : r < 0.9;
  }
  // решение бота: вызывается при показе главного экрана; менять что-то можно не чаще раза в 6 недель (столько длится окно темпа)
  function autoAdjust() {
    const pl = S.plan; if (DEMO || !pl || manualOn() || brkOn()) return;
    const pi = planInfo(); if (!pi || !pi.forecast || pi.reached || pl.ask) return;
    const tk = todayKey(), gain = pl.type === "gain", pref = pl.pref ?? pl.pace, kadj = pl.kadj || 0;
    if (pl.auto && daysBetween(pl.auto, tk) < AUTO_GAP) return;
    if (daysBetween(planSince(pl), tk) < AUTO_GAP) return; // первые 6 недель только смотрим: вес ещё колеблется
    const bw = breakWindows(pl), lastBrk = bw.length ? bw[bw.length - 1].to : null;
    if (lastBrk && daysBetween(lastBrk, tk) < AUTO_GAP) return; // после паузы окно темпа содержит неделю без дефицита: ждём чистые 6 недель
    if (adaptInfo()) return; // подсказка «Норму можно уточнить» точнее: она считает расход по записям и весу
    const st = sustainedState(pl, pi); if (!st) return;
    const act = (msg, kind) => { pl.auto = tk; const same = kind && pl.lastAct === kind; pl.lastAct = kind || null; save(); lastVals.clear(); if (!same) showNote(msg); }; // одно и то же «уже на пределе» не повторяем
    // норма с другой поправкой: шаг засчитывается, только если норма реально меняется (пределы 0,75–1,2 расхода и безопасный минимум)
    const kWith = (kd) => calcNorm(S.profile, Object.assign({}, pl, { kadj: kd, brk: null, brks: [] })).k;
    const gapWith = (kd) => planEnergyGap(Object.assign({}, pl, { kadj: kd }));
    const k0 = kWith(kadj);
    const tryStep = (dir, minGap) => { // dir +1 больше калорий, −1 меньше; minGap: дефицит (похудение) или профицит (набор) не меньше
      for (let s = Math.min(KSTEP, dir > 0 ? KMAX - kadj : KMAX + kadj); s >= 50; s -= 10) {
        const kd = kadj + dir * s; if (minGap != null && gapWith(kd) < minGap) continue;
        if (Math.abs(kWith(kd) - k0) >= 50) return kd;
      }
      return null;
    };
    if (gain) {
      if (st.ahead || st.fast) {
        if (!st.fast && eatExplains(true, "ahead")) return; // слишком быстрый набор (больше 0,5% в неделю) правим всегда: это жир
        if (pl.pace === 2) { if (askOpen(pl, "fastgain")) askFor(pl, "fastgain"); return; }
        if (pl.pace === 1) { pl.pace = 0; pl.botPace = true; planSlip(); return act("Вес растёт быстрее плана. Я снизил темп набора до спокойного, срок цели сдвинулся, прогресс сохранён."); }
        const kd = tryStep(-1, 100); // для набора мышц нужен профицит хотя бы около 100 ккал
        if (kd != null) { pl.kadj = kd; planSlip(); return act("Вес растёт быстрее плана. Я немного снизил калории, срок цели сдвинулся, прогресс сохранён."); }
        planSlip(); return act("Вес растёт быстрее плана, а калории уже снижены до минимума для набора. Срок цели сдвинул, прогресс сохранён.", "gainmin");
      }
      if (st.behind) { // застой веса тоже «отстаёт»: пороги behind уже учитывают шум воды
        if (eatExplains(true, "behind")) return;
        if (pl.botPace && pl.pace < pref && askOpen(pl, "restorepace")) { askFor(pl, "restorepace"); return; }
        const kd = tryStep(1);
        if (kd != null) { pl.kadj = kd; planSlip(); return act("Вес растёт медленнее плана. Я немного добавил калории и сдвинул срок цели."); }
        if (pl.pace < 2 && askOpen(pl, "maxgain")) { askFor(pl, "maxgain"); return; }
        planSlip(); return act("Вес растёт медленнее плана, а калории уже подняты до максимума. Я сдвинул срок цели, прогресс сохранён.", "gainmax");
      }
    } else {
      if (st.fast) {
        if (pl.pace > 0) { pl.pace--; pl.botPace = true; planSlip(); return act("Вес уходит очень быстро. Я снизил темп похудения, чтобы не уходили мышцы."); }
        const kd = tryStep(1, 150); // дефицит не меньше 150 ккал, иначе плана похудения уже нет
        if (kd != null) { pl.kadj = kd; planSlip(); return act("Вес уходит очень быстро. Я немного поднял калории, чтобы не уходили мышцы."); }
        if (askOpen(pl, "fastlose")) askFor(pl, "fastlose");
        return;
      }
      if (st.behind) {
        if (eatExplains(false, "behind")) return;
        if (pl.botPace && pl.pace < pref && askOpen(pl, "restorepace")) { askFor(pl, "restorepace"); return; }
        const kd = tryStep(-1); // безопасный минимум держит calcNorm
        if (kd != null) { pl.kadj = kd; planSlip(); return act("Вес идёт медленнее плана. Я немного снизил калории и сдвинул срок цели."); }
        if (askOpen(pl, "limlose")) askFor(pl, "limlose");
        return;
      }
      if (st.ahead) { if (eatExplains(false, "fast")) return; planSlip(); return act("Вес идёт быстрее плана. Срок цели стал раньше, прогресс сохранён."); }
    }
    // Вес идёт по плану: поправку бота не отменяем. Раз с ней вес идёт по плану, она верная, а отмена снова увела бы вес от плана (качели)
  }
  function renderTodayGoal() {
    const box = $("#t-goal"); if (!box) return;
    if (manualOn() || (!S.plan && (S.profile.goal === "keep" || stepsOn()))) { if (box._h !== "") { box._h = ""; box.innerHTML = ""; } return; } // при поддержании цель по весу не нужна; новичку цель предлагают «Первые шаги»
    if (freezePastNorms()) save(); autoAdjust(); if (S.plan && S.plan.ask && !askShown) { askShown = true; showAsk(S.plan); } // 2.1.554: сначала решение бота и вопрос, потом этап
    checkStage(); // до карточки: этап на карточке и в окне цели считается по уже обновлённому счёту
    const html = `${goalCardHTML().replace('id="goal-open"', 'id="goal-open" data-home')}<div class="gap"></div>`;
    if (box._h !== html) { box._h = html; box.innerHTML = html; if (S.plan) { const pi = planInfo(); setDots($(".gc-dots", box), pi.stage && !pi.reached ? pi.stage.frac : pi.done, 1); } }
    if (!box._bound) { box._bound = true; box.addEventListener("click", (e) => { const c = e.target.closest("#goal-open"); if (!c || sheetOpen) return; if (e.target.closest("[data-weigh]")) { weightSheet(); return; } if (S.plan && (planInfo().reached || e.target.closest("[data-check]"))) { openSheet("Цель по весу", ""); planCheck(); return; } openGoal(); }); }
  }
  function streakSheet() {
    haptic("light"); if (S.game && S.game.unread) { S.game.unread = 0; save(); updBadge(); }
    const scrollNew = !!(S.game && S.game.fresh && S.game.fresh.length);
    const st = streakInfo(), A = achList(), now = new Date(), LV = gameLevel(A);
    const days = Array.from({ length: 7 }, (_, i) => { const d = addDays(now, i - 6), k = dkey(d); return { d, k, on: isLogged(k), fz: false, today: i === 6 }; });
    const msg = st.today ? `Сегодня отмечено. Завтра будет ${st.n + 1}.` : st.risk ? "Добавь еду сегодня, иначе серия сгорит в полночь." : "Добавь еду сегодня, чтобы начать серию.";
    const fr = (S.game && S.game.fresh) || [];
    const card = (t, i) => `<div class="tr ${t.st ? "got" : ""} ${fr.includes(t.id) ? "fresh" : ""} c-${t.col}" style="animation-delay:${0.08 + i * 0.03}s">
        ${achArt(t.id, t.ic, t.col, t.st, "tr-aa")}
        <div class="tr-b"><div class="tr-h"><b>${t.t}</b>${fr.includes(t.id) ? `<span class="tr-new">Новое</span>` : ""}<span class="tr-st">${t.max ? "Получено" : t.st ? "Этап " + t.st : "Не начато"}</span></div>
          <div class="tr-d">${esc(t.d)}</div>
          <div class="tr-bar"><i style="--w:${(t.pct * 100).toFixed(1)}%"></i></div>
          ${t.max ? "" : `<div class="tr-n"><span>${t.unit === "%" ? dec(t.val) + "%" : fmt(t.val)} из ${t.unit === "%" ? dec(t.next) + "%" : fmt(t.next)}</span><span>этап ${t.st + 1}</span></div>`}</div></div>`;
    const modeT = A.mode === "lose" ? "Для похудения" : A.mode === "gain" ? "Для набора массы" : "Для формы";
    const body = `
      <div class="d-hero g-pro st-hero">
        <div class="c-head"><span class="st-ic">${icon("bolt")}</span></div>
        <div class="big"><span class="num" id="st-n">0</span><span class="of">${plural(st.n, "день", "дня", "дней")} подряд</span></div>
        <p class="st-msg">${msg}</p>
        <div class="st-week">${days.map((x, i) => `<div class="${x.on ? "on" : x.fz ? "fz" : ""} ${x.today ? "today" : ""}" style="animation-delay:${0.15 + i * 0.05}s"><span>${x.on ? icon("bolt") : x.fz ? icon("snow") : ""}</span><em>${WD[x.d.getDay()]}</em></div>`).join("")}</div>
      </div>
      <div class="gap"></div>${goalCardHTML()}
      <div class="gap"></div>
      <div class="card lvl">
        <div class="lv-ring" id="lv-ring">${Array.from({ length: 20 }, (_, i) => `<i class="${i < Math.round((LV.inLv / LV.need) * 20) ? "on" : ""}" style="--r:${i * 18}deg;transition-delay:${0.2 + i * 0.03}s"></i>`).join("")}<span class="num">${LV.lv}</span></div>
        <div class="lv-b"><em>Твой уровень</em><b>${LV.lv} уровень</b><span>Ещё ${LV.need - LV.inLv} ${plural(LV.need - LV.inLv, "достижение", "достижения", "достижений")} до ${LV.lv + 1} уровня</span></div>
      </div>
      <div class="subh">Достижения</div>
      <div class="trs">${A.common.filter((t) => !t.hide).map(card).join("")}</div>
      <div class="subh">${modeT}</div>
      <div class="trs">${A.goal.map((t, i) => card(t, i + A.common.length)).join("")}</div>
      <p class="note">Каждое достижение открывает следующую ступень, чуть сложнее. Каждые 3 достижения поднимают уровень.</p>`;
    openSheet("Прогресс и награды", body);
    if (scrollNew) { setTimeout(() => { const n = $("#sh-body .tr.fresh"); if (n) n.scrollIntoView({ behavior: "smooth", block: "center" }); }, 450); onSheetClose = () => { S.game.fresh = []; save(); }; }
    countUp($("#st-n"), st.n, { from: 0, dur: 900, force: true });
    bindGoalCard(streakSheet);
    raf2(() => { $(".st-hero").classList.add("go"); $$("#sh-body .tr-bar").forEach((b) => b.classList.add("go")); const lr = $("#lv-ring"); if (lr) lr.classList.add("go"); });
  }
  function openCalDetail() {
    haptic("light");
    const nm = Object.assign({}, normFor(selDay), { k: dayNorm(selDay) }), t = totals(selDay), list = dayEntries(selDay);
    const byMeal = MEALS.map((m) => ({ m, k: list.filter((e) => e.meal === m.id).reduce((a, e) => a + e.k, 0) }));
    const maxM = Math.max(nm.k / 2.5, ...byMeal.map((x) => x.k));
    const hours = new Array(18).fill(0);
    list.forEach((e) => { const h = new Date(e.t).getHours(); hours[clamp(h - 6, 0, 17)] += e.k; });
    const unit = Math.max(100, Math.round(nm.k / 10 / 50) * 50);
    const mon = monday(fromKey(selDay)), tk = todayKey();
    const wk = Array.from({ length: 7 }, (_, i) => { const d = addDays(mon, i), k = dkey(d); return { d, k, v: totals(k).k, nk: normFor(k).k, has: dayEntries(k).length > 0 }; });
    const logged = wk.filter((x) => x.has && x.k <= tk);
        const nb = Math.max(...wk.map((x) => x.nk)), rows = 10, wUnit = (nb * 1.3) / rows;
    const wb = weekBalance(selDay);
    const body = `
      <div class="d-hero g-cal">
        <div class="c-head"><span class="c-title"><span class="ic">${aIcon("flame")}</span>${dayLabel(selDay)}</span><span class="chip">${percentOf(t.k, nm.k)}% нормы</span></div>
        <div class="big"><span class="num">${fmt(t.k)}</span><span class="of">из ${fmt(nm.k)} ккал</span></div>
        ${dotRow(24)}
      </div>
      <div class="gap"></div>
      <div class="card"><div class="card-t">По приёмам пищи</div><div class="card-s" style="margin-top:2px">Сколько калорий в каждом приёме</div>
        ${byMeal.map((x) => `<div class="mbar"><span class="ml">${icon(x.m.i)}${x.m.n}</span>${dotRow(14, "ink")}<span class="mv">${x.k ? fmt(x.k) : "—"}</span></div>`).join("")}
      </div>
      <div class="gap"></div>
      <div class="card"><div class="card-t">По времени суток</div><div class="card-s">Одна точка ≈ ${fmt(unit)} ккал</div>
        <div class="hours" id="d-hours">${hours.map((k, i) => { const on = Math.min(6, Math.ceil(k / unit)); let c = ""; for (let r = 0; r < 6; r++) c += `<i class="${r < on ? "on" : ""}" style="transition-delay:${(i * 0.02 + r * 0.03).toFixed(3)}s"></i>`; return `<div class="hc">${c}</div>`; }).join("")}</div>
        <div class="axis"><span>06:00</span><span>12:00</span><span>18:00</span><span>24:00</span></div>
      </div>
      <div class="gap"></div>
      <div class="card"><div class="card-t">Баланс недели</div>
        <div class="card-s">${wb.days ? (wb.bal >= 0 ? `В прошлые дни этой недели недобор ${fmt(wb.bal)} ккал. Их можно добавить к сегодняшней норме, недельная сумма не изменится.` : `В прошлые дни этой недели ты ${gx("съел", "съела")} на ${fmt(-wb.bal)} ккал больше нормы. Можно немного уменьшить порции в оставшиеся дни.`) : logged.length ? "Это первый день недели с записями, баланс появится со следующего дня." : "На этой неделе пока нет записей."}</div>
        <div class="wbal" id="d-wbal">${wk.map((x, i) => { const on = Math.round(Math.min(x.v, nb * 1.3) / wUnit); const ovFrom = Math.round(x.nk / wUnit); let c = ""; for (let r = 0; r < rows; r++) c += `<i class="${r < on ? (r >= ovFrom ? "ov" : "on") : r < ovFrom ? "" : "x"}" style="transition-delay:${(i * 0.05 + r * 0.025).toFixed(3)}s"></i>`; return `<div class="wb ${x.k === selDay ? "today" : ""}"><div class="dcol">${c}</div><span>${WD[x.d.getDay()]}</span></div>`; }).join("")}</div>
        <div class="legend"><span><i style="background:var(--cal-b)"></i>съедено</span><span><i style="background:var(--g20)"></i>до нормы</span><span><i style="background:var(--pro-b)"></i>сверх нормы</span></div>
      </div>
      `;
    openSheet("Калории", body);
    setDots($(".d-hero .drow"), t.k, nm.k, { over: true });
    $$(".mbar .drow").forEach((r, i) => setDots(r, byMeal[i].k, maxM));
    raf2(() => { $("#d-hours").classList.add("go"); $("#d-wbal").classList.add("go"); });
  }
  // 2.1.222: иконка в шапке окна подробностей (калории, белки, углеводы, жиры, цель) один раз прорисовывается при открытии окна
  const AI_SVG = (b) => `<svg class="ia" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round">${b}</svg>`;
  const AI = {
    flame: '<path class="dw" pathLength="1" stroke-width="1.6" d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.072-2.143-.224-4.054 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.153.433-2.294 1-3a2.5 2.5 0 0 0 2.5 2.5z"/><path class="fl" style="--dl:0.50s" fill="currentColor" stroke-width="1.6" d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.072-2.143-.224-4.054 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.153.433-2.294 1-3a2.5 2.5 0 0 0 2.5 2.5z"/>',
    protein: '<path class="dw" pathLength="1" stroke-width="1.6" d="M10.4 13.6c-1.4-2.8-.6-6.9 2.1-9.6 2.6-2.6 6.4-2.9 8.3-1s1.6 5.7-1 8.3c-2.7 2.7-6.6 3.6-9.4 2.3z"/><path class="fl" style="--dl:0.50s" fill="currentColor" stroke-width="1.6" d="M10.4 13.6c-1.4-2.8-.6-6.9 2.1-9.6 2.6-2.6 6.4-2.9 8.3-1s1.6 5.7-1 8.3c-2.7 2.7-6.6 3.6-9.4 2.3z"/><path class="dw" pathLength="1" style="--dl:0.35s" stroke-width="2.2" d="M10.4 13.6 6.9 17.1"/><circle class="dt" style="--dl:0.55s" cx="4.6" cy="17.3" r="1.75" fill="currentColor" stroke="none"/><circle class="dt" style="--dl:0.62s" cx="6.7" cy="19.4" r="1.75" fill="currentColor" stroke="none"/>',
    carbs: '<path class="dw" pathLength="1" stroke-width="1.9" d="M2.5 21.5 16 8"/><path class="dt" style="--dl:0.30s" fill="currentColor" stroke="none" d="M3.47 12.53 5 11l1.53 1.53a3.5 3.5 0 0 1 0 4.94L5 19l-1.53-1.53a3.5 3.5 0 0 1 0-4.94Z"/><path class="dt" style="--dl:0.35s" fill="currentColor" stroke="none" d="M11.47 17.47 13 19l-1.53 1.53a3.5 3.5 0 0 1-4.94 0L5 19l1.53-1.53a3.5 3.5 0 0 1 4.94 0Z"/><path class="dt" style="--dl:0.42s" fill="currentColor" stroke="none" d="M7.47 8.53 9 7l1.53 1.53a3.5 3.5 0 0 1 0 4.94L9 15l-1.53-1.53a3.5 3.5 0 0 1 0-4.94Z"/><path class="dt" style="--dl:0.47s" fill="currentColor" stroke="none" d="M15.47 13.47 17 15l-1.53 1.53a3.5 3.5 0 0 1-4.94 0L9 15l1.53-1.53a3.5 3.5 0 0 1 4.94 0Z"/><path class="dt" style="--dl:0.54s" fill="currentColor" stroke="none" d="M11.47 4.53 13 3l1.53 1.53a3.5 3.5 0 0 1 0 4.94L13 11l-1.53-1.53a3.5 3.5 0 0 1 0-4.94Z"/><path class="dt" style="--dl:0.59s" fill="currentColor" stroke="none" d="M19.47 9.47 21 11l-1.53 1.53a3.5 3.5 0 0 1-4.94 0L13 11l1.53-1.53a3.5 3.5 0 0 1 4.94 0Z"/><path class="dt" style="--dl:.7s" fill="currentColor" stroke="none" d="M20 2h2v2a4 4 0 0 1-4 4h-2V6a4 4 0 0 1 4-4Z"/>',
    fat: '<path class="dw" pathLength="1" style="--dl:0.00s" stroke-width="2.2" d="M3 7.5c1.5-1.4 3-1.4 4.5 0s3 1.4 4.5 0 3-1.4 4.5 0 3 1.4 4.5 0"/><path class="dw" pathLength="1" style="--dl:0.12s" stroke-width="2.2" d="M3 12.5c1.5-1.4 3-1.4 4.5 0s3 1.4 4.5 0 3-1.4 4.5 0 3 1.4 4.5 0"/><path class="dw" pathLength="1" style="--dl:0.24s" stroke-width="2.2" d="M3 17.5c1.5-1.4 3-1.4 4.5 0s3 1.4 4.5 0 3-1.4 4.5 0 3 1.4 4.5 0"/>',
    muscle: '<path class="dw" pathLength="1" stroke-width="1.8" d="M12.409 13.017A5 5 0 0 1 22 15c0 3.866-4 7-9 7-4.077 0-8.153-.82-10.371-2.462-.426-.316-.631-.832-.62-1.362C2.118 12.723 2.627 2 10 2a3 3 0 0 1 3 3 2 2 0 0 1-2 2c-1.105 0-1.64-.444-2-1"/><path class="dw" pathLength="1" style="--dl:0.35s" stroke-width="1.8" d="M15 14a5 5 0 0 0-7.584 2"/><path class="dw" pathLength="1" style="--dl:0.42s" stroke-width="1.8" d="M9.964 6.825C8.019 7.977 9.5 13 8 15"/>',
    "down-trend": '<path class="dw" pathLength="1" stroke-width="1.8" d="m3.5 7.5 6 6 4-4 7 7"/><path class="dw" pathLength="1" style="--dl:0.45s" stroke-width="1.8" d="M15.5 16.5h5v-5"/>',
    trophy: '<path class="dw" pathLength="1" stroke-width="1.7" d="M7.5 4.5h9v5a4.5 4.5 0 0 1-9 0z"/><path class="dw" pathLength="1" style="--dl:0.30s" stroke-width="1.7" d="M7.5 6.5h-3c0 3 1.5 4.5 3.3 4.7"/><path class="dw" pathLength="1" style="--dl:0.30s" stroke-width="1.7" d="M16.5 6.5h3c0 3-1.5 4.5-3.3 4.7"/><path class="dw" pathLength="1" style="--dl:0.45s" stroke-width="1.7" d="M12 14v3.5M9.5 17.5h5M8.5 20.5h7"/>',
  };
  const aIcon = (id) => (reduced || !AI[id] ? icon(id) : AI_SVG(AI[id]));
  const MACRO = {
    p: { n: "Белки", g: "белка", i: "protein", kind: "pro", tip: (nm) => `Раздели белок на 3–4 приёма примерно по ${Math.round(nm.p / 4 / 5) * 5} г: так он лучше идёт в мышцы, чем одна большая порция вечером.` },
    c: { n: "Углеводы", g: "углеводов", i: "carbs", kind: "carb", tip: () => "Больше углеводов стоит оставлять на приёмы до и после тренировки: это энергия для подходов и восстановление." },
    f: { n: "Жиры", g: "жиров", i: "fat", kind: "fat", tip: (nm) => `Не опускай жиры ниже ${Math.round(S.profile.weight * 0.8)} г в день: они нужны для гормонов, в том числе для роста мышц.` },
  };
  // Номи в карточках БЖУ: короткий вывод по сопоставимым дням, а не повтор списка блюд.
  const MACRO_COACH = {
    pPerfect: [["Белка хватало каждый день. Мышцы скажут спасибо!", "You’re doing great with protein! You hit your target every day.", "Ақуыз бойынша бәрі тамаша! Күн сайын нормаға жеттің.", "Oqsil bo‘yicha hammasi a’lo! Har kuni me’yorga yetding."], ["Ни одного дня без нормы белка. Так держать!", "You got enough protein every day this week. Nice work!", "Осы аптада ақуыз күн сайын жеткілікті болды. Жарайсың!", "Bu hafta har kuni oqsil yetarli bo‘ldi. Barakalla!"], ["Белок закрыт всю неделю, без исключений. Отлично справляешься!", "That’s a steady week! You got enough protein every day.", "Тамаша нәтиже! Апта бойы ақуыз жеткілікті болды.", "Qanday barqaror natija! Hafta davomida oqsil yetarli bo‘ldi."]],
    pOk: [["С белком всё хорошо. Почти всегда его хватает.", "Protein is looking good. You got enough on most days.", "Ақуыз бойынша бәрі жақсы. Көп күндері ол жеткілікті болды.", "Oqsil bo‘yicha hammasi yaxshi. Ko‘p kunlarda u yetarli bo‘ldi."], ["Белка обычно хватает, и это заметно. Хороший результат!", "You got enough protein most days this week. That’s a good result.", "Осы аптада ақуыз көбіне жеткілікті болды. Бұл жақсы нәтиже.", "Bu hafta oqsil ko‘pincha yetarli bo‘ldi. Bu yaxshi natija."], ["Норма белка чаще всего закрыта. Продолжай в том же духе!", "Your protein intake is on track. You usually reach your target.", "Ақуыз бойынша бәрі жақсы. Көбіне өз нормаңа жетесің.", "Oqsil bo‘yicha ishlar yaxshi. Ko‘pincha o‘z me’yoringga yetyapsan."]],
    fPerfect: [["Жиры всю неделю точно в норме. Отличный баланс!", "Great balance with fat! You stayed in range all week.", "Май мөлшері жақсы теңгерілген! Апта бойы норма шегінен шықпадың.", "Yog‘ miqdorini yaxshi muvozanatda ushlading! Hafta bo‘yi me’yor doirasida bo‘lding."], ["Ни одного дня с перебором или недобором жиров. Здорово!", "Fat stayed in range every day this week. Keep it up!", "Май мөлшері апта бойы нормаға сай болды. Осылай жалғастыр!", "Yog‘ hafta davomida me’yorida bo‘ldi. Shunday davom et!"], ["Жиры под полным контролем. Неделя без единого промаха.", "Your fat intake stayed in range every day this week. Nicely done!", "Апта бойы май мөлшері норма шегінде болды. Май мөлшерін жақсы теңгердің!", "Hafta davomida yog‘ miqdori me’yor doirasida qoldi. Yog‘ miqdorini yaxshi muvozanatda ushlading!"]],
    fOk: [["С жирами всё спокойно. Почти всегда они в пределах нормы.", "Fat is looking good. It was in range for most of the week.", "Май мөлшері жақсы. Аптаның көп күнінде нормаға сай болды.", "Yog‘ bo‘yicha hammasi yaxshi. Haftaning ko‘p kunlarida u me’yorida bo‘ldi."], ["Жиров чаще всего ровно столько, сколько нужно. Хорошо получается!", "Fat looks fairly steady. It was usually in the range set by your plan.", "Май мөлшері бірқалыпты болды. Көбіне жоспарыңдағы нормаға сай келді.", "Yog‘ miqdori ancha barqaror. Odatda rejangdagi me’yorga mos kelgan."], ["По жирам неделя прошла ровно. Выбивались только отдельные дни.", "It was a good week for fat. You stayed in range on most days.", "Май мөлшері бойынша апта жақсы өтті. Көп күндері норма шегінде болдың.", "Yog‘ bo‘yicha hafta yaxshi o‘tdi. Ko‘p kunlarda me’yor doirasida bo‘lding."]],
    cPerfect: [["Углеводы в норме всю неделю. Ровная энергия на каждый день!", "Carbs are looking great! You hit your carb range day after day.", "Көмірсу бойынша бәрі тамаша! Апта бойы нормаға сай болды, жарайсың.", "Uglevod bo‘yicha hammasi a’lo! Hafta bo‘yi me’yorda bo‘lding, barakalla."], ["Ни одного дня мимо нормы по углеводам. Ты молодец!", "Carbs were steady this week. You stayed in range every day.", "Көмірсу мөлшері осы аптада бірқалыпты болды. Күн сайын нормаға сай, осы қарқынды сақта!", "Uglevod bo‘yicha hafta barqaror o‘tdi. Har kuni me’yorda, shunday davom et!"], ["По углеводам безупречная неделя. Так и продолжай!", "Carbs stayed in range the whole week. Great result!", "Апта бойы көмірсу мөлшері нормаға сай болды. Осы қарқынды сақта!", "Hafta bo‘yi uglevod me’yorida bo‘ldi. Ajoyib natija!"]],
    cOk: [["Углеводы почти всегда в норме. Ты держишь хороший ритм.", "Carbs are on track. You were in range most of the week.", "Көмірсу бойынша бәрі жақсы. Аптаның көп күнінде норма шегінде болдың.", "Uglevod bo‘yicha hammasi joyida. Haftaning ko‘p kunlarida me’yor doirasida bo‘lding."], ["Перебор или недобор углеводов бывает редко. Так и продолжай!", "Carbs were usually in range. Your logs show a fairly steady week.", "Көмірсу көбіне нормаға сай болды. Күнделікке қарасақ, апта бірқалыпты өткен.", "Uglevod ko‘pincha me’yorida bo‘ldi. Qaydlarga qaraganda, hafta ancha barqaror o‘tgan."], ["По углеводам хорошая неделя. Большинство дней в норме.", "Carbs are looking good. You stayed within your range on most days.", "Көмірсу мөлшері жақсы. Көп күндері өз нормаңның шегінде болдың.", "Uglevod bo‘yicha yaxshi natija. Ko‘p kunlarda o‘z me’yoring doirasida bo‘lding."]],
    pLow: [["В последние дни белка часто не хватало. По дневнику это повторялось несколько раз.", "Protein was often below target lately. That showed up on several days, not just at one meal.", "Соңғы күндері ақуыз жиі жетіспеді. Бұл бір ғана ас емес, бірнеше күннің жазбасынан көрінді.", "Oxirgi kunlarda oqsil ko‘pincha yetishmadi. Bu faqat bir martalik ovqatda emas, bir necha kunning qaydlarida ko‘rindi."], ["На этой неделе белка чаще было меньше нормы. Это видно по записям за разные дни.", "Protein was below target more often than not this week. It happened on several logged days.", "Осы аптада ақуыз көбіне нормадан аз болды. Күнделікте бұл бірнеше күн қайталанды.", "Bu hafta oqsil ko‘pincha me’yordan kam bo‘ldi. Bu qaydlarda bir necha kun takrorlandi."], ["Белка на этой неделе часто было меньше запланированного. По записям это не единичный случай.", "It hasn’t been easy to reach your protein target every day. Your diary shows several lower days this week.", "Ақуыз нормасына әзірге әр күні жете алмадың. Осы аптада ондай бірнеше күн болды.", "Har kuni oqsil me’yoriga yetish hozircha oson bo‘lmadi. Bu hafta shunday bir necha kun bo‘ldi."]],
    fLow: [["Жиров в последнее время часто не хватало. В дневнике таких дней несколько.", "Fat was often below target lately. It showed up more than once in your diary.", "Соңғы күндері май жиі нормадан аз болды. Күнделікте мұндай күн біреу емес.", "Oxirgi kunlarda yog‘ ko‘pincha me’yordan kam bo‘ldi. Kundalikda bu bir martadan ko‘proq uchradi."], ["На этой неделе жиров чаще было меньше нормы. Это повторялось в разные дни.", "Fat was below target more often than not this week. It showed up on several separate days.", "Осы аптада май көбіне нормадан аз болды. Бұл бірнеше күннің жазбасында көрінді.", "Bu hafta yog‘ ko‘pincha me’yordan kam bo‘ldi. Bu bir necha kunning qaydlarida ko‘rindi."], ["В большинстве дней жиров было меньше нормы. Так было несколько дней за неделю.", "Your fat intake was usually below target this week. It happened often enough to notice.", "Осы аптада май мөлшері көбіне нормадан аз болды. Бұл бірнеше рет қайталанды.", "Bu hafta yog‘ miqdori ko‘pincha me’yordan past bo‘ldi. Bu bir necha marta takrorlandi."]],
    fHigh: [["Жиров в последние дни было многовато. Это повторялось несколько раз за неделю.", "Fat was a little high lately. It happened several times this week.", "Соңғы күндері май мөлшері нормадан көп болды. Бұл аптада бірнеше рет қайталанды.", "Oxirgi kunlarda yog‘ biroz ko‘p bo‘ldi. Bu hafta bir necha marta takrorlandi."], ["На этой неделе жиров часто было больше нормы. Это видно по нескольким дням в дневнике.", "Fat was often above target this week. It wasn’t just one day in your logs.", "Осы аптада май жиі нормадан көп болды. Жазбаларда мұндай күн бірнешеу.", "Bu hafta yog‘ ko‘pincha me’yordan oshdi. Qaydlarda shunday bir necha kun bor."], ["Жиры за неделю чаще были выше нормы. По записям это случалось не один раз.", "Fat was above target more often than not this week. That conclusion comes from more than one day.", "Осы аптада май көбіне нормадан көп болды. Бұл бір күнге ғана қарап айтылған қорытынды емес.", "Bu hafta yog‘ ko‘pincha me’yordan ko‘p bo‘ldi. Bu xulosa faqat bir kunga asoslanmagan."]],
    cLow: [["В последние дни углеводов часто было меньше нормы. Так было не один день.", "Carbs were often below target lately. The diary shows several days below your carb target.", "Соңғы күндері көмірсу жиі нормадан аз болды. Күнделікте көмірсу аз болған бірнеше күн бар.", "Oxirgi kunlarda uglevod ko‘pincha me’yordan kam bo‘ldi. Kundalikda uglevod kam bo‘lgan bir necha kun bor."], ["На этой неделе углеводов чаще не хватало до нормы. Это видно по дневнику за несколько дней.", "Carbs fell short more often than not this week. Your diary shows it on several days.", "Осы аптада көмірсу көбіне нормаға жетпеді. Күнделікте бұл бірнеше күннен көрінді.", "Bu hafta uglevod ko‘pincha me’yorga yetmadi. Bu kundalikda bir necha kun ko‘rindi."], ["Углеводов за неделю чаще было меньше, чем запланировано. Это видно по записям разных дней.", "Carbs were usually below target this week. It showed up on more than one day.", "Осы аптада көмірсу мөлшері көбіне нормадан төмен болды. Мұндай күн біреу емес.", "Bu hafta uglevod miqdori ko‘pincha me’yordan past bo‘ldi. Bunday kun bir nechta bo‘ldi."]],
    cHigh: [["На этой неделе углеводов часто было больше нормы. По дневнику это повторялось в разные дни.", "Carbs were often above target this week. It showed up on several different days.", "Осы аптада көмірсу жиі нормадан көп болды. Бірнеше күннің жазбасында көмірсу нормадан жоғары болды.", "Bu hafta uglevod ko‘pincha me’yordan ko‘p bo‘ldi. Bu kundalikda turli kunlarda takrorlandi."], ["Углеводов в последние дни чаще было больше нормы. Это повторялось по ходу недели.", "Carbs have usually been above target lately. Several entries show the same pattern for carbs.", "Соңғы күндері көмірсу көбіне нормадан көп болды. Бұл бір ғана күнге қарап айтылған жоқ.", "Oxirgi kunlarda uglevod ko‘pincha me’yordan oshdi. Bu faqat bir kunga asoslanmagan."], ["На этой неделе углеводы часто выходили за верхнюю границу нормы. В дневнике таких дней оказалось несколько.", "Carbs were above target more often than not this week. Your logs show several higher days.", "Осы аптада көмірсу көбіне нормадан көп болды. Жазбада мұндай бірнеше күн бар.", "Bu hafta uglevod ko‘pincha me’yordan ko‘p bo‘ldi. Qaydlarda bunday kunlar bir nechta."]],
    pMixed: [["В одни дни белка хватало, в другие его было мало.", "You got enough protein on some days and fell short on others.", "Кей күндері ақуыз жеткілікті, кей күндері аз болды.", "Ba’zi kunlari oqsil yetarli, boshqa kunlari esa kam bo‘ldi."], ["В некоторые дни белка не хватало, хотя были и дни, когда ты набирал достаточно.", "Your protein intake varied, with some days below target.", "Ақуыз мөлшері күн сайын бірдей болмады: кейде ол жетіспеді.", "Oqsil miqdori har kuni bir xil bo‘lmadi: ba’zan u yetishmadi."], ["Белка хватало не каждый день: иногда его было меньше нормы.", "Your logs show both days with enough protein and days below target.", "Күнделікте ақуыз жеткілікті болған күндер де, нормадан аз болған күндер де бар.", "Kundalikda oqsil yetarli bo‘lgan kunlar ham, me’yordan kam bo‘lgan kunlar ham bor."]],
    fMixed: [["С жирами было по-разному, но пока не видно, чтобы их регулярно было слишком много или мало.", "There’s no clear pattern of getting too much or too little fat.", "Май мөлшерінің көбіне көп не аз болғаны әзірге анық емес.", "Yog‘ ko‘pincha ko‘p yoki kam bo‘lgani hozircha aniq emas."], ["Жиры не всегда были в норме, но по этим записям рано говорить о частом переборе.", "Fat wasn’t always in range this week, but it wasn’t consistently high either.", "Май осы аптада үнемі нормаға сай болмады, бірақ тұрақты түрде артық та болған жоқ.", "Bu hafta yog‘ har doim me’yorida bo‘lmadi, lekin doim ortiqcha ham bo‘lmadi."], ["Не каждый день жиры были в норме, но явного перебора по записям пока не видно.", "Fat wasn’t in range every day, but the logs don’t yet suggest cutting back.", "Май күн сайын нормаға сай болған жоқ, бірақ жазбаларға қарап азайту керек деуге ерте.", "Yog‘ har kuni me’yorida bo‘lmadi, lekin qaydlarga qarab uni kamaytirish kerak deyishga erta."]],
    cMixed: [["Количество углеводов менялось, и пока не видно, чтобы их часто было больше нормы или меньше.", "Your carb intake varied, without a clear pattern of being high or low.", "Көмірсу мөлшері күн сайын өзгерді: әзірге тұрақты ауытқу байқалмайды.", "Uglevod miqdori kunma-kun o‘zgardi: hozircha doimiy og‘ish ko‘rinmaydi."], ["Пока по дневнику не похоже, что углеводов постоянно не хватает или что их слишком много.", "Carbs haven’t consistently been above or below your target.", "Көмірсудың нормадан үнемі көп не аз болғаны әзірге байқалмайды.", "Uglevod doim me’yordan ko‘p yoki kam bo‘lgani hozircha ko‘rinmaydi."], ["С углеводами дни получились разными: пока не видно, что углеводов постоянно больше нормы или меньше.", "Carbs weren’t always in range this week, but these entries alone aren’t a reason to change portions.", "Осы аптада көмірсу үнемі нормаға сай болмады, бірақ осы күндерге ғана қарап порцияны өзгертуге ерте.", "Bu hafta uglevod doim me’yorida bo‘lmadi, lekin faqat shu kunlarga qarab porsiyani o‘zgartirishga erta."]],
    pNear: [["Белка хватало почти каждый день, мимо только один. Отлично!", "You’re doing great with protein! You got enough almost every day.", "Ақуыз бойынша бәрі тамаша! Күн сайын дерлік жеткілікті болды.", "Oqsil bo‘yicha hammasi a’lo! Deyarli har kuni yetarli bo‘ldi."], ["Почти вся неделя с белком в норме. Один день не в счёт.", "Protein was on track almost all week. You fell short on just one day.", "Ақуыз апта бойы дерлік жеткілікті болды. Тек бір күні жетпеді.", "Oqsil deyarli butun hafta yetarli bo‘ldi. Faqat bir kuni yetishmadi."], ["С белком почти идеально. Недобор был только один раз.", "Nice work with protein! You were below target on just one day this week.", "Ақуыз бойынша жақсы нәтиже! Апта ішінде бір күн ғана нормадан төмен болды.", "Oqsil bo‘yicha yaxshi natija! Hafta davomida faqat bir kun me’yordan past bo‘ldi."]],
    fNear: [["Жиры выбились из нормы лишь однажды. В остальном полный порядок.", "Fat is looking great! You were outside the range on just one day.", "Май мөлшері тамаша! Тек бір күні ғана норма шегінен шықтың.", "Yog‘ bo‘yicha hammasi a’lo! Faqat bir kuni me’yor doirasidan chiqding."], ["Почти идеально! Жиры вне нормы всего один день.", "Fat was in range almost all week. One day doesn’t change the overall picture.", "Май мөлшері апта бойы дерлік нормаға сай болды. Бір күн жалпы нәтижені өзгертпейді.", "Yog‘ deyarli butun hafta me’yorida bo‘ldi. Bir kun umumiy holatni o‘zgartirmaydi."], ["По жирам всего один неровный день. Хорошая неделя!", "Good balance with fat! It stayed in range every day but one.", "Май мөлшері жақсы теңгерілген! Бір күннен басқа күндері нормаға сай болды.", "Yog‘ miqdori yaxshi muvozanatda! Bir kundan tashqari barcha kunlari me’yorida bo‘ldi."]],
    cNear: [["Углеводы почти всю неделю в норме, кроме одного дня. Отличная работа!", "Carbs are looking great! You stayed within range almost every day.", "Көмірсу бойынша бәрі тамаша! Күн сайын дерлік нормаға сай болды.", "Uglevod bo‘yicha hammasi a’lo! Deyarli har kuni me’yorida bo‘ldi."], ["Один день с углеводами не по норме, остальные ровно. Отличный результат!", "Carbs were in range almost all week. There was just one exception.", "Көмірсу мөлшері апта бойы дерлік нормаға сай болды. Тек бір күн өзгеше өтті.", "Uglevod deyarli butun hafta me’yorida bo‘ldi. Faqat bir kun boshqacha o‘tdi."], ["С углеводами всё хорошо. Лишь один день мимо нормы.", "Great week for carbs! There was just one day outside the range.", "Көмірсу бойынша апта тамаша өтті! Тек бір күні нормаға сай болмады.", "Uglevod bo‘yicha hafta ajoyib o‘tdi! Faqat bir kuni me’yorda bo‘lmadi."]],
    pRecorded: [["Белка хватало в каждый записанный день. Отлично!", "You’re doing great with protein! You reached your target on every day with usable logs.", "Ақуыз бойынша бәрі тамаша! Жазбасы бар күндердің бәрінде нормаға жеттің.", "Oqsil bo‘yicha hammasi a’lo! Qayd bor kunlarning hammasida me’yorga yetding."], ["Во все дни с записями белок в норме. Хорошая работа!", "Your diary shows enough protein. You reached your target on all the days I could compare.", "Күнделікте ақуыз жеткілікті. Салыстыруға болатын күндердің бәрінде нормаға жеттің.", "Kundalikda oqsil yetarli. Solishtirish mumkin bo‘lgan kunlarning barchasida me’yorga yetding."], ["С белком всё отлично. Норма закрыта каждый раз.", "Protein is looking great! You met your target on every day with enough entries.", "Ақуыз бойынша бәрі жақсы! Жазбасы жеткілікті күндердің бәрінде нормаға жеттің.", "Oqsil bo‘yicha hammasi yaxshi! Qaydlari yetarli kunlarning barchasida me’yorga yetding."]],
  };
  const MACRO_COACH_ADVICE = {
    pLow: [["Если хочется добавить белка, можно взять на перекус йогурт или творог.", "If you’d like a little more protein, yogurt or cottage cheese could be a snack option.", "Ақуызды сәл көбейткің келсе, тіскебасарға йогурт немесе сүзбе алуға болады.", "Oqsilni ozgina ko‘paytirmoqchi bo‘lsang, tamaddi uchun yogurt yoki tvorog tanlashing mumkin."], ["Если хочется добавить немного белка, можно выбрать блюдо с яйцами или бобовыми.", "If you’d like a bit more protein, eggs or beans are two options.", "Ақуызды аздап көбейткің келсе, жұмыртқа не бұршақ дақылдарын қосып көр.", "Biroz ko‘proq oqsil xohlasang, tuxum yoki dukkaklilarni sinab ko‘r."]],
    fLow: [["Если хочется добавить немного жиров, можно посыпать кашу орехами.", "If you’d like a little more fat, you could add nuts to porridge.", "Майды аздап көбейткің келсе, ботқаға жаңғақ қосуға болады.", "Yog‘ni ozgina ko‘paytirmoqchi bo‘lsang, bo‘tqaga yong‘oq qo‘shishing mumkin."], ["Если хочется добавить немного жиров, можно заправить салат растительным маслом.", "If you’d like a little more fat, a splash of vegetable oil in a salad is one option.", "Майды аздап көбейткің келсе, салатқа өсімдік майын қосуға болады.", "Yog‘ni ozgina ko‘paytirmoqchi bo‘lsang, salatga o‘simlik yog‘i qo‘shish mumkin."]],
    fHigh: [["Если хочется снизить количество жиров, можно выбрать менее жирный вариант привычного блюда.", "If you’d like to get back in range, try a lower-fat version of one familiar dish.", "Нормаға қайтқың келсе, үйреншікті тағамның майы азырақ түрін таңдауға болады.", "Me’yorga qaytmoqchi bo‘lsang, odatiy taomlardan birining yog‘i kamroq turini tanlashing mumkin."], ["Не обязательно менять всё меню: можно начать с одного привычного блюда и выбрать вариант с меньшим количеством жира.", "If you’d like to have a little less fat, you don’t need to change your whole menu.", "Майды аздап азайтқың келсе, бүкіл мәзірді өзгерту міндетті емес.", "Yog‘ni biroz kamaytirmoqchi bo‘lsang, butun menyuni o‘zgartirishing shart emas."]],
    cLow: [["Если хочется добавить немного углеводов, можно взять фрукт или чуть больше гарнира.", "If you’d like a few more carbs, you could have some fruit or a slightly larger side.", "Көмірсуды аздап көбейткің келсе, жеміс не сәл көбірек гарнир қосуға болады.", "Uglevodni biroz ko‘paytirmoqchi bo‘lsang, meva yoki ozgina ko‘proq garnir olishing mumkin."], ["Если хочется добавить углеводов, к обеду подойдёт немного крупы или кусочек хлеба.", "If you’d like more carbs, adding a little grain or a piece of bread to lunch is one option.", "Көмірсуды көбейткің келсе, түскі асқа аздап жарма не бір тілім нан қосуға болады.", "Uglevod qo‘shmoqchi bo‘lsang, tushlikka ozgina yorma yoki bir bo‘lak non qo‘shish mumkin."]],
    cHigh: [["Если хочется немного снизить количество углеводов, можно взять порцию гарнира поменьше.", "If you’d like a little less carbohydrate, one option is a smaller side.", "Көмірсуды аздап азайтқың келсе, гарнирді сәл аз алуға болады.", "Uglevodni biroz kamaytirmoqchi bo‘lsang, garnirni sal kamroq olishing mumkin."], ["Если захочешь вернуться к норме, не обязательно отказываться от любимых блюд. Иногда достаточно взять порцию чуть поменьше.", "If you’d like to get back in range, you can keep the foods you enjoy. Try a slightly smaller portion.", "Нормаға қайтқың келсе, сүйікті тағамнан бас тарту міндетті емес. Порцияны сәл кішірейтуге болады.", "Me’yorga qaytmoqchi bo‘lsang, sevimli taomlardan voz kechishing shart emas. Porsiyani sal kichraytirish mumkin."]],
  };
  const MACRO_COACH_GUIDE = {
    pMixed: [["Попробуй чаще выбирать блюда, в которых побольше белка.", "Try choosing protein-rich dishes a little more often.", "Ақуызға бай тағамдарды жиірек таңдап көр.", "Oqsili ko‘proq taomlarni tez-tez tanlab ko‘r."], ["Чтобы чаще добирать белок, попробуй включать в меню яйца, рыбу или бобовые.", "To hit your protein target more often, try including eggs, fish or beans in your meals.", "Ақуыз нормасына жиірек жету үшін мәзірге жұмыртқа, балық не бұршақ қосып көр.", "Oqsil me’yoriga tez-tez yetish uchun menyuga tuxum, baliq yoki dukkakli mahsulotlarni kiritib ko‘r."], ["Попробуй чаще выбирать продукты с белком из тех, что тебе нравятся.", "Try choosing a protein-rich food you enjoy a little more often.", "Өзің ұнататын ақуызға бай тағамдарды жиірек таңдауға тырыс.", "O‘zing yoqtiradigan oqsilga boy mahsulotlarni tez-tez tanlashga harakat qil."]],
    fMixed: [["Не спеши урезать жиры: пока не похоже, что их постоянно слишком много.", "I wouldn’t cut fat just because it varied this week.", "Осы аптадағы ауытқулар үшін ғана май мөлшерін азайтудың қажеті жоқ.", "Faqat shu haftadagi o‘zgarishlar sabab yog‘ni kamaytirish shart emas."], ["Прежде чем уменьшать жиры, посмотри, повторится ли это в следующие дни.", "Before cutting fat, see whether the pattern repeats next week.", "Май мөлшерін азайтпас бұрын, бұл келесі аптада қайталана ма, соны байқа.", "Yog‘ni kamaytirishdan oldin, bu holat keyingi haftada takrorlanadimi, kuzatib ko‘r."], ["Пока можешь оставить всё как есть и посмотреть, как изменится количество жиров в следующих записях.", "For now, keep your fat intake as it is and see what your next entries show.", "Әзірше май мөлшерін өзгертпей, кейінгі жазбаларға қарап көр.", "Hozircha yog‘ miqdorini o‘zgartirmay, keyingi qaydlarda qanday bo‘lishini kuzat."]],
    cMixed: [["Порции пока можно оставить как есть и посмотреть, что покажут следующие дни.", "Keep your usual portions for now and see how carbs look over the next few days.", "Әзірше порцияны өзгертпе, келесі күндері көмірсу мөлшері қандай болатынын байқа.", "Hozircha porsiyalarni o‘zgartirma va keyingi kunlarda uglevod miqdori qanday bo‘lishini kuzat."], ["Оставь привычные порции и дай себе ещё несколько дней, чтобы увидеть, как часто углеводы выходят за норму.", "Keep your usual portions and see how your carb intake looks over the next few days.", "Үйреншікті порцияларды өзгертпей, келесі күндері көмірсу мөлшері қандай болатынын байқа.", "Odatiy porsiyalarni saqla va keyingi kunlarda uglevod miqdori qanday bo‘lishini kuzat."], ["Не спеши менять количество углеводов: подожди ещё несколько дней и посмотри на записи.", "Give it a few more days before deciding whether to change your carb intake.", "Көмірсу мөлшерін өзгертпес бұрын, тағы бірнеше күн бақылап көр.", "Uglevod miqdorini o‘zgartirishdan oldin yana bir necha kun kuzatib ko‘r."]],
  };
  const MACRO_COACH_PAST_MIXED = {
    pMixed: [["Чтобы понять, хватает ли белка сейчас, лучше посмотреть последние записи.", "To see how protein is going now, check your most recent logs.", "Қазіргі ақуыз мөлшерін бағалау үшін соңғы күндердің жазбасын қара.", "Hozirgi oqsil miqdorini baholash uchun oxirgi kunlarning qaydlarini ko‘r."]],
    fMixed: [["По старым записям рано решать, что жиров сейчас слишком много.", "A past week alone doesn’t show that your fat intake is too high now.", "Бір бұрынғы аптаға қарап қазір май көп деуге болмайды.", "Bitta o‘tgan haftaga qarab hozir yog‘ ko‘p deb bo‘lmaydi."]],
    cMixed: [["Прежде чем менять порции, посмотри, сколько углеводов было в последние дни.", "Use your latest carb logs when deciding whether to change portions.", "Порцияны өзгертерде көмірсу туралы соңғы жазбаларды қараған дұрыс.", "Porsiyani o‘zgartirishda uglevod bo‘yicha so‘nggi qaydlarga qaragan ma’qul."]],
  };
  const MACRO_COACH_LANG = ["ru", "en", "kk", "uz"];
  const macroCoachLang = () => Math.max(0, MACRO_COACH_LANG.indexOf(I18N.LANG));
  function macroCoachLine(variants, date, shift = 0) {
    // Один вариант на дату и ситуацию. Повторное открытие не меняет реплику.
    const day = Date.parse(date + "T00:00:00Z") / 864e5;
    const index = ((day + shift) % variants.length + variants.length) % variants.length;
    return variants[index][macroCoachLang()];
  }
  // Русские реплики используют тот же отбор дней, что и остальной разбор.
  // День около нормы и день с полностью закрытой нормой белка не одно и то же.
  // 2.1.653 (владелец: «сухо, как кривой перевод»): реплики Nomi в окнах БЖУ переписаны живым русским, без канцелярита
  const MACRO_RU_ACTION = {
    pLow: ["Если по калориям ещё есть запас, возьми на перекус творог.",
      "Если калории позволяют, добавь яйцо к обеду или фасоль к ужину."],
    fLow: ["Если калории позволяют, добавь горсть орехов к перекусу.",
      "Если по калориям есть запас, заправь салат ложкой растительного масла."],
    fHigh: ["Посмотри, какое блюдо чаще всего даёт жиры, и бери его порцию чуть меньше.",
      "Попробуй заменить одно жирное блюдо на менее жирный вариант."],
    cLow: ["Если калории позволяют, можно добавить к обеду немного крупы.",
      "Если по калориям есть запас, можно добавить фрукт на перекус."],
    cHigh: ["Если гарнир часто один и тот же, бери порцию чуть меньше.",
      "Начни с малого: порция привычного гарнира чуть меньше."],
  };
  const MACRO_RU_REVIEW = {
    pLow: ["Открой один из этих дней и посмотри, откуда берётся белок.",
      "Сравни пару таких дней, и станет понятно, где не хватало белка."],
    fLow: ["Открой эти дни в дневнике и посмотри, откуда берутся жиры.",
      "В «Источниках за день» видно, откуда берутся жиры."],
    fHigh: ["Загляни в один из этих дней: там видно, что дало больше всего жиров.",
      "Посмотри, не повторяется ли одно и то же блюдо среди главных источников жиров."],
    cLow: ["Открой эти дни в дневнике и посмотри, откуда берутся углеводы.",
      "Загляни в «Источники за день» в одном из этих дней."],
    cHigh: ["Посмотри главные источники углеводов в эти дни: возможно, одно блюдо повторяется.",
      "Загляни в один из этих дней: там видно, что дало больше всего углеводов."],
  };
  const macroRuDays = n => n + " " + (n === 1 ? "день" : n < 5 ? "дня" : "дней");
  function macroCoachRu(k, key, usable, groups, selected, shift, actionable = false) {
    const pick = list => list[(Number(selected.slice(-2)) + shift) % list.length];
    const n = usable.length, [ok, low, high] = groups.map(g => g.length);
    // «3 дня из 7», «1 день из 5»: так говорят, без «которые вошли в разбор»
    const R = x => x === n ? `все ${macroRuDays(n)}` : `${macroRuDays(x)} из ${n}`;
    const dd = x => x === 1 ? "один день" : macroRuDays(x);
    // 2.1.654 (владелец: «не хватает вывода»): у смешанной недели короткий мотивирующий вывод, у каждого окна свой
    const good = ok * 2 >= n;
    const tail = {
      p: good ? ["Посмотри, что помогло добрать белок в дни, когда получилось.", "Неплохо! Осталось подтянуть несколько дней."]
        : ["Начало есть, дальше будет получаться чаще.", "Шаг за шагом, и белка будет хватать чаще."],
      f: good ? ["В целом жиры под контролем.", "Хороший задел, осталось выровнять пару дней."]
        : ["Чуть ровнее по дням, и всё получится.", "Держи жиры ближе к норме, и неделя станет ровнее."],
      c: good ? ["В целом с углеводами неплохо.", "Ещё немного ровнее, и будет отлично."]
        : ["Если есть углеводы ровнее по дням, сил будет хватать стабильнее.", "Постепенно выровняется, главное продолжать записывать."],
    }[k];
    const T = () => " " + pick(tail);
    if (k === "p") {
      const met = groups[0].filter(d => d.atTarget).length, close = ok - met;
      if ((key === "pOk" || key === "pNear") && close && met < Math.ceil(n * .6)) {
        return low
          ? "Обычно белка хватает или почти хватает. Но иногда его заметно меньше нормы."
          : met ? "С белком всё хорошо. Норма закрыта или почти закрыта."
            : "Белка почти хватает. До нормы обычно остаётся совсем чуть-чуть.";
      }
      if (key === "pNear" && close) return "Чаще всего белка хватает. В остальные дни его немного меньше нормы.";
      if (key === "pMixed") {
        if (!close) {
          if (actionable) return `Белок в норме ${R(met)}. ` + pick(MACRO_RU_ACTION.pLow);
          return pick([
            `Белок в норме ${R(met)}, в остальные дни его не хватало.`,
            `Белка не хватало ${R(low)}, остальные дни в норме.`,
          ]) + T();
        }
        if (!met) return `Белка было почти достаточно ${R(close)}. До нормы совсем немного, у тебя получится.`;
        const near = close === 1 ? "Ещё один день" : `Ещё ${macroRuDays(close)}`;
        return `Белок в норме ${R(met)}. ${near} его было почти достаточно, а в остальные дни заметно меньше.` + T();
      }
    }
    const noun = k === "f" ? "жиров" : "углеводов";
    const subject = k === "f" ? "Жиры" : "Углеводы";
    if (key === "cMixed" || key === "fMixed") {
      const w = k === "f" ? "жирами" : "углеводами";
      if (k === "f") {
        if (ok && low && high) return `Жиры скачут: ${dd(high)} больше нормы, а иногда меньше. В норме ${R(ok)}.` + T();
        if (ok) return `Жиры ${high ? "выше" : "ниже"} нормы ${R(high || low)}, остальные дни в норме.` + T();
        return `Жиры скачут: ${R(high)} больше нормы, в другие дни меньше.` + T();
      }
      if (ok && low && high) {
        const over = high === 1 ? "в один день" : macroRuDays(high);
        const under = low === 1 ? "в один день" : low === 2 ? "два дня" : macroRuDays(low);
        return `С углеводами было по-разному: ${over} их было больше нормы, а ${under} не хватало. В норме ${R(ok)}.`;
      }
      if (ok) return `Углеводов было ${high ? "больше" : "меньше"} нормы ${R(high || low)}, в другие дни всё ровно.` + T();
      return `Углеводы то выше, то ниже нормы: ${R(high)} больше.` + T();
    }
    if (key.endsWith("Low") || key.endsWith("High")) {
      const below = key.endsWith("Low");
      const count = below ? low : high;
      const first = k === "p"
        ? pick([`Белка не хватало ${R(count)}.`, `Белка было заметно меньше нормы ${R(count)}.`])
        : pick([`${subject} ${below ? "ниже" : "выше"} нормы ${R(count)}.`,
          `${noun[0].toUpperCase() + noun.slice(1)} было ${below ? "меньше" : "больше"} нормы ${R(count)}.`]);
      return first + " " + pick(actionable ? MACRO_RU_ACTION[key] : MACRO_RU_REVIEW[key]);
    }
    return macroCoachLine(MACRO_COACH[key], selected, shift);
  }
  function macroQuietRu(k, nm) {
    if (k === "p") {
      const q = Math.round(nm.p / 4);
      return q > 0 ? `Лучше разделить белок на четыре приёма пищи, примерно по ${q} г.`
        : "Белок лучше распределить по приёмам пищи, не обязательно добирать всё за раз.";
    }
    if (k === "f") {
      const q = Math.round(S.profile.weight * .8);
      return q > 0 ? `Жиров лучше не меньше ${q} г в день: они нужны организму.`
        : "По жирам главное, сколько набралось за весь день.";
    }
    return trainSet() ? "Углеводы дают энергию для тренировки. Часть из них лучше оставить на еду до или после неё."
      : "Хорошие источники углеводов: крупы, цельнозерновой хлеб и фрукты.";
  }
  function macroStandardRu(k, historical, canAdd) {
    const training = !historical && trainSet();
    const goal = historical || manualOn() || brkOn() ? "keep" : (S.plan?.type || S.profile.goal);
    // 2.1.650 (владелец: «чтобы не повторялось»): у обычных реплик по 3 формулировки, меняются по дням (у каждого окна свой сдвиг)
    const day = Math.floor(fromKey(todayKey()) / 864e5), pick = (a) => a[(day + { p: 0, f: 1, c: 2 }[k]) % a.length];
    if (k === "p") {
      if (training) return pick(["Белок помогает мышцам восстановиться после тренировки. Его можно распределить между несколькими приёмами пищи.", "После тренировки мышцам нужен белок. Старайся, чтобы он был в каждом приёме пищи.", "В дни тренировок белок особенно важен. После занятия подойдут, например, творог или яйца."]);
      return pick(["Белок можно добирать в течение дня. Например, добавить яйца к завтраку или бобовые к обеду.", "Белок легче добрать, если он есть в каждом приёме пищи. Например, курица, рыба, творог или яйца.", "Белок дольше держит сытость. Хорошо, когда он есть и на завтрак, и на обед."]);
    }
    if (k === "f") {
      if (goal === "gain" && canAdd) return pick(["Если хочется добрать калории, можно добавить к привычной еде немного орехов или растительного масла.", "Жиры помогают добрать калории для набора. Например, горсть орехов или масло в салате.", "Для набора подойдут сытные источники жиров: орехи, сыр, рыба."]);
      return pick(["Хорошие жиры есть в рыбе, орехах и растительном масле. Одно жирное блюдо не страшно, важен итог за весь день.", "Лучше всего подойдут жиры из рыбы, орехов и растительного масла. Главное, чтобы за весь день они не выходили за норму.", "Жиры нужны организму, в том числе для гормонов. Главное, чтобы итог за день был в пределах нормы."]);
    }
    if (training) return macroQuietRu(k, normFor(todayKey()));
    if (goal === "gain" && canAdd) return pick(["Если нужен более сытный обед, можно добавить немного привычного гарнира. Например, крупу или макароны.", "Для набора подойдут крупы, хлеб и макароны. Можно добавить к обеду лишний кусочек хлеба.", "Углеводы дают энергию и помогают добрать калории. Можно добавить банан или кашу на перекус."]);
    return pick(["Углеводы можно добирать из привычных продуктов. Например, добавить крупу к обеду или взять фрукт на перекус.", "Из углеводов лучше всего подойдут крупы, цельнозерновой хлеб, овощи и фрукты. Они дольше насыщают.", "Углеводы дают энергию на день. Лучше, когда их понемногу в каждом приёме пищи."]);
  }
  function macroStandard(k, historical = false, canAdd = true) {
    const P = S.profile, g = historical || manualOn() || brkOn() ? "keep" : S.plan ? S.plan.type : P.goal;
    const trn = !historical && trainSet(), nm = normFor(todayKey()), W = P.weight;
    const q = Math.round(Math.max(nm.p || 0, W * 1.2) / 4 / 5) * 5;
    const fmin = Math.round(Math.min(W * 0.8, nm.f || W * 0.8));
    if (k === "p") {
      return g === "lose" ? (trn ? `На похудении с тренировками белок сохраняет мышцы. Лучше разделить его на 3–4 приёма по ${q} г.` : "На похудении белок сохраняет мышцы и дольше держит сытость. Добавляй его в каждый приём пищи.")
        : g === "gain" ? (trn ? `Для роста мышц белок лучше есть 3–4 раза в день по ${q} г, в том числе после тренировки.` : `Без силовых тренировок набор идёт в жир, а не в мышцы. Белка лучше есть около ${q} г в каждый приём пищи.`)
        : trn ? `Белок помогает мышцам восстановиться. Удобнее всего есть его 3–4 раза в день по ${q} г.` : "Белок сохраняет мышцы и дольше держит сытость. Добавляй его в каждый приём пищи.";
    }
    if (k === "c") return trn ? "Большую часть углеводов лучше есть до и после тренировки: они дают энергию и помогают восстановиться."
      : g === "lose" ? "Из углеводов лучше всего подойдут крупы, цельнозерновой хлеб, овощи и фрукты: они дольше насыщают."
      : g === "gain" && canAdd ? "Для набора советую есть больше круп, хлеба, макарон и фруктов."
      : "Из углеводов лучше всего подойдут крупы, цельнозерновой хлеб, овощи и фрукты: энергии хватает надолго.";
    return g === "lose" ? `Жиры лучше не урезать ниже ${fmin} г в день: они нужны для гормонов.`
      : g === "gain" && canAdd ? "Жиры помогут добрать калории. Лучше всего подойдут орехи, рыба и масло в салатах."
      : "Лучше всего подойдут жиры из рыбы, орехов и растительного масла. Жареного стоит есть поменьше.";
  }
  function macroCoach(k, selected = selDay) {
    const tk = todayKey(), historical = selected !== tk;
    const standard = () => {
      const canAdd = totals(tk).k < dayNorm(tk) * .9;
      return { key: "standard", text: I18N.LANG === "ru" ? macroStandardRu(k, historical, canAdd) : macroStandard(k, historical, canAdd) };
    };
    if (selected > tk) return standard();
    const days = [];
    for (let i = 0; i < 7; i++) {
      const d = dkey(addDays(fromKey(selected), -i - (historical ? 0 : 1)));
      const entries = dayEntries(d);
      if (!entries.length) continue;
      const saved = pastNorm(d);
      const norm = saved || normFor(d);
      if (![norm.k, norm[k]].every(x => Number.isFinite(x) && x > 0)) continue;
      const t = totals(d);
      if (!Number.isFinite(t[k]) || t[k] < 0 || !Number.isFinite(t.k) ||
          t.k < Math.max(norm.k, saved?.effective || norm.k) * .65) continue;
      let unknown = 0;
      const meals = new Set();
      for (const e of entries) {
        const energy = 4 * e.p + 9 * e.f + 4 * e.c;
        if (e.k > 0 && [e.p, e.f, e.c].every(x => Number.isFinite(x) && x >= 0) &&
            energy >= e.k * .6 && energy <= e.k * 1.45) {
          if (e.k >= 60) meals.add(e.meal);
        } else if (e.k > 0 && energy === 0) unknown += e.k;
        else if (e.k !== 0 || energy !== 0) { unknown = Infinity; break; }
      }
      if (k === "p") {
        const nMeals = new Set(entries.filter((e) => e.k >= 60).map((e) => e.meal)).size;
        if (nMeals < 2 || !Number.isFinite(unknown) || proteinStatus(entries, t.p, norm.p * .9, unknown) === "unknown") continue;
      } else if (meals.size < 2 || unknown > t.k * .05) continue;
      const v = t[k], n = norm[k];
      // Те же границы, что у графика. Для белка достаточное количество не считается перебором.
      const low = k === "f" ? n - v > n * .2 : v < n * (k === "p" ? .9 : .85);
      const high = k === "f" ? v - n > n * .2 : k === "c" && v > n * 1.12;
      // Если калории без БЖУ могли бы поменять вывод, день для этой карточки не подходит.
      if (unknown > 0 && !high) {
        const extra = unknown / (k === "f" ? 9 : 4);
        if ((low && (k === "f" ? n - v - extra <= n * .2 : v + extra >= n * (k === "p" ? .9 : .85))) ||
            (!low && (k === "f" ? v + extra - n > n * .2 : k === "c" && v + extra > n * 1.12))) continue;
      }
      const energyTarget = Math.max(norm.k, saved?.effective || norm.k);
      days.push({ saved: !!saved, state: low ? "Low" : high ? "High" : "Ok",
        kcalRatio: t.k / energyTarget, atTarget: v >= n, belowFat: k === "f" && v + unknown / 9 <= n * .65 });
    }
    const recorded = days.filter(d => d.saved);
    // Не выдаём расчётную норму старого дневника за сохранённую на ту дату.
    const usable = recorded.length >= 4 ? recorded : historical ? recorded : days;
    if (usable.length < 4) return standard();
    const groups = ["Ok", "Low", "High"].map(state => usable.filter(d => d.state === state));
    const winner = groups.findIndex(group => group.length >= Math.ceil(usable.length * .6));
    const perfect = usable.length === 7 && groups[0].length === 7 && (k !== "p" || usable.every(d => d.atTarget));
    const near = usable.length === 7 && groups[0].length === 6;
    const proteinRecorded = k === "p" && usable.length < 7 && usable.every(d => d.state === "Ok" && d.atTarget);
    const key = k + (perfect ? "Perfect" : near ? "Near" : proteinRecorded ? "Recorded" : winner < 0 ? "Mixed" : ["Ok", "Low", "High"][winner]);
    const shift = { p: 0, f: 1, c: 2 }[k];
    const text = macroCoachLine(MACRO_COACH[key], selected, shift);
    const russian = I18N.LANG === "ru";
    const ruText = () => macroCoachRu(k, key, usable, groups, selected, shift);
    if (winner < 0) {
      if (russian) {
        const canSuggestProtein = k === "p" && !historical && recorded.length >= 4 &&
          groups[1].filter(d => d.kcalRatio <= .92).length >= 3 && usable.every(d => d.kcalRatio < 1.1) &&
          dayNorm(tk) > 0 && totals(tk).k <= dayNorm(tk) * .85;
        return { key, text: macroCoachRu(k, key, usable, groups, selected, shift, canSuggestProtein) };
      }
      return { key, text: text + " " + macroCoachLine((historical ? MACRO_COACH_PAST_MIXED : MACRO_COACH_GUIDE)[key], selected, shift) };
    }
    const advice = MACRO_COACH_ADVICE[key];
    if (!advice || historical || recorded.length < 4) return { key, text: russian ? ruText() : text };
    const agreeing = groups[winner];
    const goal = S.plan?.type || S.profile.goal;
    const usedKcal = totals(tk).k, dailyKcal = dayNorm(tk);
    // Советы только по подтверждённой картине. Не предлагаем перекус при заполненной норме
    // и не просим уменьшать порции, если по дневнику калорий и так меньше нормы.
    const mayAdd = winner === 1 && dailyKcal > 0 && usedKcal <= dailyKcal * .85 &&
      agreeing.filter(d => d.kcalRatio <= .92 && (k !== "f" || goal !== "lose" || d.belowFat)).length >= Math.max(3, Math.ceil(usable.length * .6)) &&
      usable.every(d => d.kcalRatio < 1.1);
    const mayReduce = winner === 2 && agreeing.filter(d => d.kcalRatio >= 1.05).length >= Math.max(3, Math.ceil(usable.length * .6)) &&
      usable.every(d => d.kcalRatio >= .95);
    if (russian) return { key, text: macroCoachRu(k, key, usable, groups, selected, shift,
      mayAdd || (mayReduce && dailyKcal > 0 && usedKcal >= dailyKcal)) };
    const next = mayAdd || mayReduce ? advice : key === "pLow" ? MACRO_COACH_GUIDE.pMixed : null;
    return { key, text: next ? text.slice(0, text.indexOf(". ") + 1) + " " + macroCoachLine(next, selected, shift) : text };
  }
  function macroNomi(k) {
    const result = macroCoach(k);
    return result.key === "standard" && I18N.LANG !== "ru" ? result.text : `<span data-notr>${esc(result.text)}</span>`;
  }
  function openMacroDetail(k) {
    haptic("light");
    const M = MACRO[k], nm = normFor(selDay), t = totals(selDay), list = dayEntries(selDay);
    const srcs = list.filter((e) => e[k] > 0.5).sort((a, b) => b[k] - a[k]).slice(0, 5);
    const rest = Math.max(0, nm[k] - t[k]);
    // 7 дней
    const end = fromKey(selDay), days = Array.from({ length: 7 }, (_, i) => { const d = addDays(end, i - 6), kk = dkey(d); return { d, kk, v: totals(kk)[k], n: normFor(kk)[k], has: isLogged(kk), missing: k === "p" ? unknownMacroKcal(dayEntries(kk)) : 0 }; });
    // 20.12 (владелец): незаконченный сегодняшний день не тянет среднее вниз. На графике сегодня есть, а среднее по закрытым дням; если закрытых ещё нет (новичок), считаем как раньше
    const logged0 = days.filter((x) => x.has), done = logged0.filter((x) => x.kk !== todayKey());
    const logged = done.length ? done : logged0;
    const averaged = logged.filter((x) => !x.missing);
    const avg = (prop) => averaged.length ? r0(averaged.reduce((a, x) => a + x[prop], 0) / averaged.length) : 0;
    const partial = k === "p" && unknownMacroKcal(list) > 0;
    const rows = 10, unit = Math.max(1, ...days.map((x) => x.n * 1.3)) / rows;
    // главные источники за 30 дней
    const agg = {};
    for (let i = 0; i < 30; i++) { const kk = dkey(addDays(end, -i)); dayEntries(kk).forEach((e) => { const n = e.n.trim(), key = nameKey(n); if (!agg[key]) agg[key] = { n, v: 0, times: 0, img: e.img, L: [] }; const g = agg[key]; g.v += e[k]; g.times++; g.L.push(e); }); }
    Object.values(agg).forEach((g) => { g.n = nameOf(g.L) || g.n; delete g.L; }); // показываем название, которое записывали чаще (nameOf, как в итогах месяца и подсказке)
    const tot30 = Object.values(agg).reduce((a, x) => a + x.v, 0);
    const top = Object.values(agg).filter((x) => x.v > 1).sort((a, b) => b.v - a.v).slice(0, 5);
    const body = `
      <div class="d-hero g-${M.kind}">
        <div class="c-head"><span class="c-title"><span class="ic">${aIcon(M.i)}</span>${dayLabel(selDay)}</span><span class="chip">${percentOf(t[k], nm[k])}% нормы</span></div>
        <div class="big"><span class="num">${r0(t[k])}</span><span class="of">из ${nm[k]} г</span></div>
        ${dotRow(24)}
        ${partial ? `<div class="stats3"><div><span data-notr>${esc(proteinDataText("missing"))}</span></div></div>` : `<div class="stats3 two"><div><span>${rest >= 0.5 ? "Осталось" : t[k] - nm[k] >= 0.5 ? "Сверх нормы" : "Норма"}</span><b class="num">${rest >= 0.5 ? r0(rest) + " г" : t[k] - nm[k] >= 0.5 ? r0(t[k] - nm[k]) + " г" : "закрыта"}</b></div><div><span>На кг веса</span><b class="num">${dec(t[k] / (weightAt(selDay) || S.profile.weight))} г</b></div></div>`}
      </div>
      <div class="gap"></div>
      <div class="card"><div class="card-t">7 дней</div>
        <div class="card-s">${averaged.length ? `В среднем ${avg("v")} г в день, норма ${avg("n")} г${averaged.length < logged.length ? ` <span data-notr>${esc(proteinDataText("limited"))}</span>` : ""}` : logged.length ? `<span data-notr>${esc(proteinDataText("missing"))}</span>` : "Здесь появится неделя, когда начнёшь записывать еду"}</div>
        <div class="wbal mw k-${M.kind}" id="mw">${days.map((x, i) => { const on = Math.min(rows, Math.round(x.v / unit)), nRow = Math.round(x.n / unit); let c = ""; for (let r = 0; r < rows; r++) c += `<i class="${r < on ? (r >= nRow ? "ov" : "on") : r < nRow ? "" : "x"}" style="transition-delay:${(i * 0.05 + r * 0.02).toFixed(3)}s"></i>`; return `<div class="wb ${x.kk === selDay ? "today" : ""}"><div class="dcol">${c}</div><span>${WD[x.d.getDay()]}</span></div>`; }).join("")}</div>
      </div>
      <div class="gap"></div>
      ${srcs.length ? `<div class="card"><div class="card-t">${selDay === todayKey() ? "Источники сегодня" : "Источники за день"}</div><div class="card-s" style="margin-top:2px">По количеству ${M.g}, доля от съеденного</div>
        ${srcs.map((e) => `<div class="src"><span class="st">${esc(e.n)}</span><span class="sv">${r0(e[k])} г<span>${t[k] ? Math.round((e[k] / t[k]) * 100) : 0}%</span></span></div>`).join("")}
      </div><div class="gap"></div>` : ""}
      ${top.length >= 2 ? `<div class="card"><div class="card-t">Главные источники</div><div class="card-s" style="margin-top:2px">За 30 дней, по количеству ${M.g}</div>
        ${top.map((x) => `<div class="src"><span class="st">${esc(x.n)}<em>${x.times} ${plural(x.times, "раз", "раза", "раз")}</em></span><span class="sv">${fmt(x.v)} г<span>${Math.round((x.v / tot30) * 100)}%</span></span></div>`).join("")}
      </div>` : ""}
      ${nmOn() ? `<div class="nm-tip">${nmSay(macroNomi(k))}</div>` : `<div class="tip-line">${icon("bulb")}<span>${I18N.LANG === "ru" ? `<span data-notr>${esc(macroQuietRu(k, nm))}</span>` : M.tip(nm)}</span></div>`}`;
    openSheet(M.n, body, ""); nmSayInit();
    setDots($(".d-hero .drow"), t[k], nm[k]);
    raf2(() => { const w = $("#mw"); if (w) w.classList.add("go"); });
  }

  // =====================================================================
  // ADD FOOD
  // =====================================================================
  // 2.1.442 (владелец): с 11 до 12, если завтрак сегодня ещё не записан, по умолчанию «Завтрак»
  const addMeal = () => { const d = new Date(), m = mealByTime(d); return m === "lunch" && d.getHours() < 12 && !dayEntries(todayKey()).some((e) => e.meal === "breakfast") ? "breakfast" : m; };
  const newAdd = (tab) => ({ tab: tab || "home", day: selDay, meal: selDay === todayKey() ? addMeal() : "lunch", photo: null, thumb: null, items: [], hint: "", q: "", man: null, txt: "", lastTxt: "" });
  let add = newAdd();
  // Один готовый результат на этом устройстве и аккаунте. Без фотографий и без облачной копии.
  const ADD_DRAFT_TTL = 24 * 60 * 60 * 1000;
  const addDraftKey = () => {
    if (DEMO || acctBad) return "";
    if (!inTg) return KEY + ".food-draft.local";
    const id = String(tg.initDataUnsafe?.user?.id || "");
    return /^\d{1,15}$/.test(id) ? KEY + ".food-draft." + id : "";
  };
  const ADD_DRAFT_WORDS = {
    ru: { title: "Черновик", resume: "Продолжить черновик", remove: "Удалить черновик", photo: "Фото еды", text: "Описание словами", barcode: "Штрихкод", count: n => `${n} ${plural(n, "блюдо", "блюда", "блюд")}`, empty: "Добавь блюдо вручную или начни заново." },
    en: { title: "Draft", resume: "Continue draft", remove: "Delete draft", photo: "Food photo", text: "Food description", barcode: "Barcode", count: n => `${n} ${n === 1 ? "dish" : "dishes"}`, empty: "Add a dish manually or start over." },
    uz: { title: "Qoralama", resume: "Qoralamani davom ettirish", remove: "Qoralamani o‘chirish", photo: "Ovqat surati", text: "Ovqat tavsifi", barcode: "Shtrixkod", count: n => `${n} ta taom`, empty: "Taomni qo‘lda qo‘sh yoki yangidan boshla." },
    kk: { title: "Нобай", resume: "Нобайды жалғастыру", remove: "Нобайды жою", photo: "Тағам суреті", text: "Тағам сипаттамасы", barcode: "Штрихкод", count: n => `${n} тағам`, empty: "Тағамды қолмен қос немесе қайта баста." },
  };
  const addDraftWords = () => ADD_DRAFT_WORDS[I18N.LANG] || ADD_DRAFT_WORDS.ru;
  const addDraftMacrosOK = x => x && ["k", "p", "f", "c"].every(k => Number.isFinite(x[k]) && x[k] >= 0);
  const addDraftItemOK = x => addDraftMacrosOK(x) && typeof x.n === "string" && x.g > 0 && x.g <= 3000;
  function addDraftRead() {
    const key = addDraftKey(); if (!key) return null;
    try {
      const raw = localStorage.getItem(key); if (!raw) return null;
      const d = JSON.parse(raw);
      const base = d && typeof d.id === "string" && Number.isFinite(d.at) && d.at > 0 && d.at <= Date.now() && Date.now() - d.at < ADD_DRAFT_TTL &&
        foodDayOK(d.day) && MEALS.some(m => m.id === d.meal);
      const valid = base && (d.source === "barcode"
        ? addDraftItemOK(d.food) && /^\d{8}$|^\d{12,14}$/.test(d.food.bc) && d.grams > 0 && d.grams <= 3000
        : ["photo", "text"].includes(d.source) && Array.isArray(d.items) && d.items.length && d.items.every(x => addDraftItemOK(x) && addDraftMacrosOK(x.per)));
      if (valid) return d;
      localStorage.removeItem(key);
    } catch (e) { try { localStorage.removeItem(key); } catch (e2) {} }
    return null;
  }
  function addDraftForget(id) {
    const key = addDraftKey();
    if (!key) return;
    try {
      if (!id || addDraftRead()?.id === id) localStorage.removeItem(key);
    } catch (e) {}
  }
  function addDraftCloseResult(session) {
    if (session?.draftId) addDraftForget(session.draftId);
    if (session) session.draftId = null;
  }
  const addDraftItem = x => ({
    n: x.n, g: x.g, k: x.k, p: x.p, f: x.f, c: x.c, cat: x.cat, ok: x.ok, sr: x.sr,
    nameForCalc: x.nameForCalc, per: x.per, bc: x.bc, bcl: x.bcl, pk: x.pk, sv: x.sv,
  });
  function addDraftSave(session, fresh = false, barcode = null) {
    const key = addDraftKey();
    if (!key || session !== add || !sheetOpen || !foodDayOK(session.day)) return;
    const old = fresh ? null : addDraftRead();
    if (!fresh && (!session.draftId || old?.id !== session.draftId)) return;
    const source = barcode ? "barcode" : session.tab;
    if (!["photo", "text", "barcode"].includes(source)) return;
    const base = { id: old?.id || uid(), at: old?.at || Date.now(), source, day: session.day, meal: session.meal };
    let data;
    if (barcode && addDraftItemOK(barcode.food) && barcode.grams > 0 && barcode.grams <= 3000) {
      data = { ...base, food: addDraftItem(barcode.food), grams: barcode.grams };
    } else if (source === "text" || source === "photo") {
      const items = session.items.filter(x => (x.k > 0 || x.n.trim()) && addDraftItemOK(x) && addDraftMacrosOK(x.per)).map(addDraftItem);
      if (items.length) data = { ...base, items, ...(source === "text" ? { txt: session.lastTxt.slice(0, 3000), lastTxt: session.lastTxt.slice(0, 3000) } : {}) };
    }
    if (!data) { if (!fresh) addDraftCloseResult(session); return; }
    try {
      localStorage.setItem(key, JSON.stringify(data));
      session.draftId = data.id;
    } catch (e) {} // недостаток места не мешает добавить блюдо сейчас
  }
  let addDraftExpiry = 0;
  function closeAddWindow() {
    clearTimeout(addDraftExpiry); anReq++;
    addDraftCloseResult(add);
  }
  function openAdd(tab) {
    if (!foodDayOK(selDay)) { foodDateNotice(selDay); return false; }
    add = newAdd(tab); openSheet("Добавить еду", "", "", { onClose: closeAddWindow }); renderAdd(0); tfLoad(); return true;
  }
  function addDraftHTML() {
    const d = addDraftRead(); if (!d) return "";
    const w = addDraftWords(), n = d.source === "barcode" ? 1 : d.items.length;
    const date = d.day === add.day ? "" : ` · ${tr(dayLabel(d.day))}`;
    return `<div class="add-draft" id="add-draft" data-notr><div class="add-draft-inner"><button class="add-draft-open" id="add-draft-open" type="button"><span class="add-draft-icon">${icon("edit")}</span><span class="add-draft-copy"><b>${w.resume}</b><small>${w[d.source]} · ${w.count(n)}${date}</small></span></button><button class="add-draft-del" id="add-draft-del" type="button" aria-label="${w.remove}">${icon("trash")}</button></div></div>`;
  }
  function addDraftHome() {
    const { day, meal: m } = add;
    add = Object.assign(newAdd(), { day, meal: m });
    closeGuard(false); anReq++; renderAdd(-1);
  }
  function addDraftRestore() {
    const d = addDraftRead();
    if (!d) { $("#add-draft")?.remove(); return; }
    const homeDay = add.day, homeMeal = add.meal;
    add = Object.assign(newAdd(d.source), {
      day: d.day, meal: d.meal, draftId: d.id, restored: true, done: true,
      items: d.items || [], txt: typeof d.txt === "string" ? d.txt.slice(0, 3000) : "", lastTxt: typeof d.lastTxt === "string" ? d.lastTxt.slice(0, 3000) : "",
      draftGoBack: () => { add.day = homeDay; add.meal = homeMeal; addDraftHome(); },
    });
    if (d.source !== "barcode") closeGuard(true);
    if (d.source === "barcode") portion(d.food, add.draftGoBack, d.grams, add);
    else renderAdd(1);
  }
  function bindAddDraft() {
    const row = $("#add-draft"); if (!row) return;
    const d = addDraftRead();
    if (!d) { row.remove(); return; }
    const hide = () => {
      if (!row.isConnected || row.classList.contains("removing")) return;
      if (reduced) { row.remove(); return; }
      row.classList.add("removing"); row.inert = true;
      setTimeout(() => row.remove(), 235);
    };
    addDraftExpiry = setTimeout(() => { if (row.isConnected && !addDraftRead()) hide(); }, Math.max(0, d.at + ADD_DRAFT_TTL - Date.now()));
    $("#add-draft-open", row).onclick = addDraftRestore;
    $("#add-draft-del", row).onclick = () => { haptic("light"); addDraftForget(d.id); hide(); };
  }
  function addDraftDateHTML() {
    if (!add.restored || add.day === selDay) return "";
    return `<p class="add-draft-date">${esc(dayLabel(add.day))}</p>`;
  }
  const ADD_T = { home: "Добавить еду", photo: "Фото еды", search: "Найти блюдо", manual: "Ввести вручную", text: "Описать словами", barcode: "Штрихкод", mine: "Мои блюда" };
  function renderAdd(dir = 0) {
    clearTimeout(addDraftExpiry);
    if (sheetOpen) onSheetClose = closeAddWindow;
    const home = add.tab === "home";
    const body = home ? addHomeHTML() : `<div id="a-body"></div>`;
    if (home) bcStop();
    const back = home ? null : () => {
      bcStop();
      if (add.draftGoBack) { add.draftGoBack(); return; }
      addDraftCloseResult(add); closeGuard(false);
      if (add.label) { const code = add.label; add.label = null; add.photo = null; add.items = []; add.done = false; anReq++; add.tab = "barcode"; add.bc = { code, st: "nf" }; renderAdd(-1); return; }
      add.tab = "home"; add.photo = null; add.items = []; add.done = false; anReq++; renderAdd(-1);
    };
    const ttl = add.restored ? addDraftWords().title : add.label && add.tab === "photo" ? "Этикетка" : ADD_T[add.tab];
    if (dir) setSheet(ttl, body, "", back, dir);
    else { $("#sh-title").textContent = ttl; const b = $("#sh-body"); b.className = "sh-body"; b.innerHTML = body; setBack(back); }
    if (home) bindAddHome(); else renderAddBody(false);
  }
  // 2.1.746: в окне добавления 8 последних блюд и 3 набора, остальные по строке «Все мои блюда» (экран «Мои блюда»)
  const MINE_HOME = 8, COMBO_HOME = 3;
  const mineMore = () => S.my.length > MINE_HOME || S.combos.length > COMBO_HOME;
  function addMineHTML(full = false) {
    const mine = full ? S.my : S.my.slice(0, MINE_HOME);
    const combos = full ? S.combos : S.combos.slice(0, COMBO_HOME);
    return combos.length || mine.length ? `<div class="flist stagger">${combos.map((c) => { const k = c.items.reduce((a, e) => a + e.k, 0); return `<button class="fitem" data-combo="${c.id}"><span class="ft"><b>${esc(c.n)}</b><span>Набор · ${fmt(k)} ккал</span></span><span class="plus">${icon("right")}</span></button>`; }).join("")}${mine.map((f, i) => { const v = f.g ? scaleFood(f, f.g) : f; return `<button class="fitem" data-mi="${i}"><span class="ft"><b>${esc(f.n)}</b><span>${f.g ? r0(f.g) + " г" : "1 порция"} · ${fmt(v.k)} ккал</span></span><span class="plus">${icon("plus")}</span></button>`; }).join("")}</div>` : "";
  }
  function addHomeHTML() {
    const mine = addMineHTML();
    return `${mealLine("mp-btn", add.meal)}${addDraftHTML()}
      <div id="hs-box">${shotHTML()}</div>
      <button class="mrow" id="h-txt"><span class="at-ic">${icon("sparkles")}</span><span class="mr-t"><b>Описать словами</b><span>Например: гречка 200 г, 2 яйца, кофе с молоком</span></span>${icon("right", "chev")}</button>
      <button class="mrow" id="h-bar"><span class="at-ic">${icon("barcode")}</span><span class="mr-t"><b>Сканировать штрихкод</b><span>Калории и БЖУ упакованных продуктов из базы, без расхода фото</span></span>${icon("right", "chev")}</button>
      <button class="mrow" id="h-man"><span class="at-ic">${icon("edit")}</span><span class="mr-t"><b>Ввести вручную</b><span>Можно сохранить блюдо, чтобы добавлять в одно касание</span></span>${icon("right", "chev")}</button>
      ${mine ? `<div class="subh">Мои блюда</div>${mine}` : ""}${mineMore() ? `<button class="mrow h-all" id="h-all"><span class="at-ic">${icon("star")}</span><span class="mr-t"><b>Все мои блюда</b><span>${S.my.length} ${plural(S.my.length, "блюдо", "блюда", "блюд")}</span></span>${icon("right", "chev")}</button>` : ""}`;
  }
  // карточка съёмки: обычная или «фото на сегодня закончились»; под ней плашка, через какой доступ к Gemini идёт распознавание
  const premOut = () => !!(PREM && !PREM.premium && PREM.left <= 0);
  function shotHTML() {
    const P = PREM, top = `<span class="hs-ic">${icon("cam")}</span>`;
    const shot = premOut()
      ? `<div class="hshot g-cal">${top}<b>Лимит исчерпан</b><span class="hs-s">Бесплатно доступно ${P.free} фото в день. Завтра лимит обновится, а пока еду можно добавить вручную.</span>${P.ready ? `<div class="hs-acts"><button class="btn white" id="h-plus">Получить Plus</button></div>` : ""}</div>`
      : `<div class="hshot g-cal">${top}<b>Сфотографируй тарелку</b><span class="hs-s">Nomi AI узнает блюда и посчитает калории и БЖУ</span><div class="hs-acts"><button class="btn white" id="h-cam">${icon("cam")}Камера</button><button class="btn glass icon-btn" id="h-gal" aria-label="Из галереи">${icon("img")}</button></div></div>`;
    return shot + aiCardHTML("h", { noCta: premOut() });
  }
  // блок «Nomi AI»: карточка с нашим логотипом (экран съёмки и профиль); по логотипу медленно проходит блик
  const GEM = `<img src="gemini.png?v=1" alt="" draggable="false">`;
  const NL = `<span class="nl" aria-hidden="true"></span>`;
  const NL_SP = (c) => `<span class="nl-sp ${c}" aria-hidden="true"><svg viewBox="0 0 24 24"><path fill="currentColor" d="M12 0c.6 6.6 5.4 11.4 12 12-6.6.6-11.4 5.4-12 12-.6-6.6-5.4-11.4-12-12C6.6 11.4 11.4 6.6 12 0z"/></svg></span>`;
  function aiCardHTML(id, o = {}) {
    const P = PREM; if (!P) return "";
    const on = P.premium;
    const sub = on ? `Nomi Plus · до ${P.max} фото в день` : premOut() ? "Лимит исчерпан" : `Free · ${P.left} из ${P.limit} фото`;
    const right = on ? `<span class="ai-ok">${icon("check")}</span>` : P.ready && !o.noCta ? `<span class="ai-buy">Получить Plus</span>` : icon("right", "ai-chev");
    return `<div class="ai-card ${on ? "on" : ""}" id="${id}-ai" role="button" tabindex="0"><span class="ai-logo nlw">${NL}</span><span class="ai-name"><b>Nomi AI</b><span>${sub}</span></span>${right}</div>`;
  }
  function bindAi(id, open = premiumSheet) {
    const c = $("#" + id + "-ai"); if (c) c.onclick = () => open();
    const r = id === "pr" && $("#pr-ref"); if (r) r.onclick = refSheet;
  }
  // профиль: карточка Nomi AI и под ней «Пригласить друга»
  const refInfo = () => { const r = (PREM && PREM.ref) || {}; return { n: Math.max(0, +r.n || 0), cap: +r.cap || 5, days: +r.days || 3 }; };
  function prBoxHTML() {
    if (!PREM) return "";
    const R = refInfo(), full = R.n >= R.cap;
    return `<div class="ptitle">Нейросеть</div>${aiCardHTML("pr")}<div class="list ref-list"><button class="prow" id="pr-ref"><span class="pi">${icon("gift")}</span><span class="pl"><b>Пригласить друга</b><span>${full ? `${R.days} дня Nomi Plus другу` : `${R.days} дня Nomi Plus тебе и другу`}</span></span><span class="pv">${icon("right")}</span></button></div>`;
  }
  // Окно внутри приложения, один раз на событие (отметки на телефоне, `porsiya.v1.ref`): другу «подарок от друга», пригласившему «приглашение принято».
  // Сообщение в чате бота приходит тоже. Если сейчас открыто другое окно или анкета, покажем при следующей проверке.
  function refNote() {
    if (DEMO || !PREM || !PREM.ref || !S.onboarded) return;
    // открыто другое окно (например, только что добавляли еду): пробуем снова, пока оно не закроется (до ~1 минуты)
    if (sheetOpen) { clearTimeout(refNote.t); if ((refNote.tries = (refNote.tries || 0) + 1) < 40) refNote.t = setTimeout(refNote, 1500); return; }
    refNote.tries = 0;
    if (performance.now() < 2600) { clearTimeout(refNote.t); refNote.t = setTimeout(refNote, 2700 - performance.now()); return; } // не поверх заставки при запуске
    let seen = {}; try { seen = JSON.parse(localStorage.getItem("porsiya.v1.ref") || "{}") || {}; } catch (e) {}
    const R = refInfo(), P = PREM, put = () => { try { localStorage.setItem("porsiya.v1.ref", JSON.stringify(seen)); } catch (e) {} };
    const until = !P.owner && P.premium && P.until > Date.now() ? `<div class="pm-until ref-until"><span>Действует до</span><b>${fmtD(new Date(P.until))}</b></div>` : "";
    const show = (title, h, t, bars, btn, ic) => {
      haptic("ok");
      openSheet(title, `<div class="sup ref"><div class="sup-ic">${icon(ic || "gift")}</div><p class="ref-h">${h}</p><p>${t}</p>${bars ? `<div class="ref-box"><div class="ref-row"><span>Приглашено друзей</span><b>${R.n} из ${R.cap}</b></div><div class="ref-bars">${Array.from({ length: R.cap }, (_, i) => `<span class="${i < R.n ? "on" : ""}"></span>`).join("")}</div></div>` : ""}${until}</div>`,
        `<button class="btn" id="rn-ok" style="width:100%">${btn || "Отлично"}</button>`);
      $("#rn-ok").onclick = () => { closeSheet(); clearTimeout(refNote.t); refNote.t = setTimeout(refNote, 900); }; // если событий два (получил подарок и сам пригласил), второе окно следом
    };
    const live = !!P.owner || (!!P.premium && P.until > Date.now()); // Plus сейчас действует
    if (R.n < (+seen.n || 0)) { seen.n = R.n; put(); } // счётчик на сервере уменьшился (сброс теста): следующее приглашение покажем снова
    // «Подарок от друга» только пока подарок действует: на новом телефоне или после «Удалить всё» отметки нет,
    // и давно закончившийся подарок иначе показался бы как только что выданный
    if (P.ref.got && seen.got !== P.ref.got) { seen.got = P.ref.got; put(); if (live) { show("Подарок от друга", `${R.days} дня Nomi Plus в подарок`, `Фото распознаются без очереди, до ${P.max || 50} в день.`, false); return; } }
    // пришёл по приглашению, настройку прошёл, еду ещё не записал: объясняем, как получить подарок (один раз на приглашение)
    if (P.ref.wait && !P.ref.got && seen.wait !== P.ref.wait) { seen.wait = P.ref.wait; put(); show("Тебя пригласил друг", "Запиши первое блюдо", `После первой записи включатся ${R.days} дня Nomi Plus в подарок.`, false, "Понятно", "dish"); // владелец принял прежний текст «… ждут тебя» за уже выданный подарок
      return; }
    // «Приглашение принято» только о свежем событии (сервер отдаёт время последнего засчитанного друга): на новом телефоне старые приглашения не всплывают.
    // Если с прошлого раза засчитано несколько друзей, дни пишем за всех сразу.
    if (R.n > (+seen.n || 0)) { const k = R.n - (+seen.n || 0), d = k * R.days, fresh = !P.ref.last || Date.now() - P.ref.last < 14 * 864e5; seen.n = R.n; put();
      if (fresh) show("Приглашение принято", P.owner ? "Друг уже в Nomi Fit" : `+${d} ${plural(d, "день", "дня", "дней")} Nomi Plus`, "Друг начал пользоваться Nomi Fit. Спасибо за приглашение!", true); }
  }
  // «Пригласить друга»: ссылка на бота с кодом пригласившего, отправка через список чатов Telegram.
  // Другу и пригласившему по 3 дня Nomi Plus, когда друг пройдёт настройку и запишет первое блюдо (считает сервер). Пригласившему не больше 5 друзей.
  function refSheet() {
    stAdd("v_ref"); haptic("light");
    const R = refInfo(), full = R.n >= R.cap;
    const bars = Array.from({ length: R.cap }, (_, i) => `<span class="${i < R.n ? "on" : ""}"></span>`).join("");
    openSheet("Пригласить друга", `<div class="sup ref"><div class="sup-ic">${icon("gift")}</div>
      <p class="ref-h">${full ? `${R.days} дня Nomi Plus другу` : `${R.days} дня Nomi Plus тебе и другу`}</p>
      <p>Отправь приглашение. ${full ? `Когда друг пройдёт настройку и запишет первое блюдо, он получит ${R.days} дня Nomi Plus.` : `Когда друг пройдёт настройку и запишет первое блюдо, вы оба получите ${R.days} дня Nomi Plus.`}</p>
      <div class="ref-box"><div class="ref-row"><span>Приглашено друзей</span><b>${R.n} из ${R.cap}</b></div><div class="ref-bars">${bars}</div></div>
      <p class="ref-note">${full ? `Все ${R.cap} друзей засчитаны.` : `Засчитываются до ${R.cap} новых друзей.`}</p></div>`,
      `<button class="btn" id="rf-go" style="width:100%">Пригласить друга</button>`);
    $("#rf-go").onclick = async () => {
      if (DEMO) { toast("В демо приглашения недоступны"); return; }
      const uid = inTg && tg.initDataUnsafe && tg.initDataUnsafe.user && tg.initDataUnsafe.user.id;
      if (!uid) { toast("Приглашение работает в Telegram"); return; }
      const btn = $("#rf-go"); if (btn.disabled) return;
      stAdd("ref_share"); haptic("medium");
      // Основной способ (Telegram 8.0+): сервер готовит сообщение, tg.shareMessage показывает выбор чата и сообщает, отправлено ли.
      // Только тогда закрываем окно (о самой отправке Telegram сообщает своей плашкой). Нужен inline-режим бота; при любом отказе отправляем по-старому, ссылкой.
      if (API && tg.shareMessage && tg.isVersionAtLeast && tg.isVersionAtLeast("8.0")) {
        btn.disabled = true;
        let id = null;
        try { const r = await Promise.race([fetch(API.replace(/\/$/, "") + "/share", { method: "POST", headers: { "X-Init-Data": tg.initData }, body: JSON.stringify({ lang: I18N.LANG }) }), new Promise((_, no) => setTimeout(no, 6000))]); if (r.ok) id = (await r.json()).id; } catch (e) {}
        const b2 = $("#rf-go"); if (b2) b2.disabled = false;
        if (id) {
          try { tg.shareMessage(id, (ok) => { if (!ok) return; haptic("ok"); if ($("#rf-go")) closeSheet(); }); return; } catch (e) {} // свою плашку не показываем: Telegram сам пишет, что сообщение отправлено
        }
      }
      // Запасной способ: ссылка t.me/share. Telegram ставит url первым, а text под ним, поэтому всё сообщение (текст, пустая строка, ссылка) идёт в url.
      // Здесь Telegram не сообщает ни об отправке, ни о закрытии списка чатов, поэтому плашку не показываем, только закрываем окно.
      const link = "https://t.me/nomifit_bot?start=r" + uid;
      const text = I18N.t(`Рекомендую Nomi Fit: умный трекер калорий и БЖУ по фото еды, прямо в Telegram. По этой ссылке ты получишь ${R.days} дня Nomi Plus в подарок.`);
      const share = "https://t.me/share/url?url=" + encodeURIComponent(text + "\n\n" + link);
      try { if (tg.openTelegramLink) tg.openTelegramLink(share); else location.href = share; } catch (e) { toast("Не удалось открыть Telegram. Попробуй чуть позже."); return; }
      closeSheet();
    };
  }
  function bindShot() {
    if ($("#h-cam")) $("#h-cam").onclick = () => openCamera();
    if ($("#h-gal")) $("#h-gal").onclick = () => $("#f-gal").click();
    const openPlans = () => {
      const body = $("#sh-body"), scroll = body.scrollTop;
      premiumSheet(() => {
        renderAdd(-1); // не вызываем openAdd: сохраняем выбранный приём и черновик
        body.scrollTop = scroll;
      });
    };
    if ($("#h-plus")) $("#h-plus").onclick = openPlans;
    bindAi("h", openPlans);
  }
  function bindAddMine(full = false) {
    const root = $("#sh-body");
    $$(".stagger > *", root).forEach((el, i) => (el.style.animationDelay = (full ? Math.min(i, 12) : i) * 0.03 + "s"));
    $$(".fitem", root).forEach((el) => (el.onclick = () => {
      if (el.dataset.combo) { haptic("light"); comboSheet(el.dataset.combo); }
      else portion(S.my[+el.dataset.mi]);
    }));
  }
  function renderAddMine() {
    const mine = addMineHTML(true), empty = `<div class="empty"><div class="em">${icon("star")}</div><b>Пока нет сохранённых блюд</b><p>Сохрани блюдо из дневника или введи его вручную.</p><button class="btn sm" id="qm-new">Ввести вручную</button></div>`;
    $("#a-body").innerHTML = `${mealLine("mp-btn", add.meal)}${mine || empty}`;
    bindMealLine("mp-btn", (v) => (add.meal = v));
    bindAddMine(true);
    if (!mine) $("#qm-new").onclick = () => { haptic("light"); add.tab = "manual"; renderAdd(1); };
    footBtn("");
  }
  function bindAddHome() {
    const go = (t) => { haptic("light"); add.tab = t; renderAdd(1); };
    bindMealLine("mp-btn", (v) => (add.meal = v));
    bindAddDraft();
    bindShot();
    if (premOut() && Date.now() - premT > 60000) loadMe(); // вдруг уже новый день и лимит обновился
    $("#h-man").onclick = () => go("manual");
    $("#h-txt").onclick = () => go("text");
    $("#h-bar").onclick = () => go("barcode");
    const hAll = $("#h-all"); if (hAll) hAll.onclick = () => go("mine");
    bindAddMine();
    footBtn("");
  }
  function renderAddBody() {
    if (add.tab !== "barcode") bcStop();
    if (add.tab === "barcode") { renderBarcode(); pinSheet(true); return; }
    if (add.tab === "mine") { renderAddMine(); return; }
    if (add.tab === "photo") renderPhoto(); else if (add.tab === "text") renderText(); else if (add.tab === "search") renderSearch(); else renderManual();
    pinSheet(true); // во вкладках окна «Добавить еду» поля появляются позже (результаты фото), поэтому закрепляем сразу
  }
  function footBtn(label, id, disabled) { sheetFoot(label ? `<button class="btn" id="${id}" ${disabled ? "disabled" : ""}>${label}</button>` : ""); }

  // ----- photo -----
  // распознавание: через сервер Nomi (ключ хранится на сервере); для разработки можно указать свой ключ (?dev)
  const API = window.NOMI_API || "";
  // сводка дня для сервера: по ней бот шлёт напоминания (серия, белок, взвешивание, итоги недели)
  let lastSync = "";
  // итоги последних 7 дней (без сегодня) для недельной сводки бота
  function weeklyKcalBand(k, n) {
    const delta = k - n, edge = n * 0.1, eps = Math.max(1, Math.abs(k), Math.abs(n)) * Number.EPSILON * 4;
    return Math.abs(delta) <= edge + eps ? "inNorm" : delta > 0 ? "over" : "under";
  }
  function weekSum(mon, n = 7) { // 2.1.427: итоги за календарную неделю с понедельника (mon), n дней от него
    let days = 0, k = 0, p = 0, inN = 0, ov = 0, un = 0;
    for (let i = 0; i < n; i++) { const d = dkey(addDays(mon, i)); if (!isLogged(d)) continue; const t = totals(d), nk = dayNorm(d); days++; k += t.k; p += t.p; const band = weeklyKcalBand(t.k, nk); if (band === "inNorm") inN++; else if (band === "over") ov++; else un++; }
    // Десятые грамма при сложении не должны превращать ровно 137,5 в 137,49999999999997.
    const avg = (v) => days ? r0(Math.round(v / days * 1e8) / 1e8) : 0;
    return { w: dkey(mon), days, avgK: avg(k), avgP: avg(p), inNorm: inN, o: ov, u: un }; // o/u = дни выше/ниже нормы
  }
  // 2.1.427 (владелец): итоги недели бот шлёт в понедельник утром за прошлую неделю целиком (пн–вс). Приложение шлёт прошлую неделю (wkp) и текущую до сегодня (wkc):
  // если человек последний раз открывал приложение в воскресенье, на сервере лежит wkc той недели, если уже в понедельник — wkp
  function weekPair() {
    const cur = monday(new Date()), prev = addDays(cur, -7), cw = dkey(cur), pw = dkey(prev);
    const wkc = Object.assign(weekSum(cur, ((new Date().getDay() + 6) % 7) + 1), { t: S.wk && S.wk.w === cw ? (wkSum(true) || {}).it || [] : [] });
    let pt = [];
    try {
      if (S.wk && S.wk.w === pw) pt = (wkSum(true) || {}).it || [];
      else { const h = S.wk && Array.isArray(S.wk.h) ? S.wk.h.find((x) => x && x.w === pw) : null; if (h && !h.pz) pt = (h.it || []).map((x) => ({ m: x.m, n: x.n, g: Math.min(x.g, 7), ok: x.g >= x.n ? 1 : 0, bx: 0 })).concat(h.ok && h.bx ? [{ m: h.bx.m, n: h.bx.n, g: Math.min(h.bx.g, 7), ok: h.bx.g >= h.bx.n ? 1 : 0, bx: 1 }] : []); }
    } catch (e) { pt = []; }
    const wkp = Object.assign(weekSum(prev, 7), { t: wkOn() ? pt : [] });
    return { wkp, wkc };
  }
  // задание недели для итогов бота: неделя (понедельник), сколько заданий и сколько выполнено; без задания — пустой список
  function wkSum(final = false) {
    try {
      const w = S.wk; if (!wkOn() || !w || !w.w || !Array.isArray(w.it)) return null;
      if (wkPz()) return { w: w.w, it: [], pz: 1 }; // 2.1.669: на паузе бот не пишет про задание
      // В /sync отправляем и живой прогресс, и снимок для понедельника. В снимке
      // считаем воскресенье по последним данным, даже если приложение открывали до полуночи.
      const one = (x, bx) => { const g = Math.min(final ? wkGot(w.w, x.from || w.from || w.w, x.m, true, wkFatRule(x)) : wkItem(x).g, 7); return { m: x.m, n: x.n, g, ok: g >= x.n ? 1 : 0, bx }; };
      const it = w.it.map((x) => one(x, 0));
      if (w.bx && it.length && it.every((x) => x.ok)) it.push(one(w.bx, 1));
      return { w: w.w, it };
    } catch (e) { return null; }
  }
  // час вечернего напоминания: через час после того, как человек обычно делает последнюю запись (19…22)
  function remindHour() {
    const hs = Object.keys(S.days).filter(isLogged).sort().slice(-14).map((k) => { const d = new Date(Math.max(...S.days[k].map((e) => e.t))); return d.getHours() + d.getMinutes() / 60; }).filter((h) => h >= 12).sort((a, b) => a - b);
    if (hs.length < 5) return 21;
    const md = hs[Math.floor(hs.length / 2)]; return clamp(Math.round(md + 1), 19, md >= 22 ? 23 : 22); // 2.1.292: до 23 (было 22): кто записывает всё после 22:00, каждый вечер получал «серия сгорит»
  }
  // сколько дней с записями в месяце (0 — этот, -1 — прошлый): бот по этому решает, присылать ли итоги месяца 1-го числа
  function monLogged(off) {
    const now = new Date(), d = new Date(now.getFullYear(), now.getMonth() + off, 1), y = d.getFullYear(), m = d.getMonth(), dim = new Date(y, m + 1, 0).getDate();
    let n = 0; for (let i = 1; i <= dim; i++) if (isLogged(dkey(new Date(y, m, i)))) n++;
    const k = `${y}-${pad(m + 1)}`;
    return S.settings.wrapSeen && S.settings.wrapSeen >= k ? { k, n, seen: 1 } : { k, n }; // seen: итоги этого месяца уже открыты в приложении, бот 1-го числа не напоминает
  }
  function serverSync() {
    if (DEMO || !API || !inTg || !tg.initData || !S.onboarded) return;
    const tk = todayKey(), t = totals(tk), nm = normFor(tk), st = streakInfo(), wk = weightDates();
    const body = JSON.stringify({ tz: -new Date().getTimezoneOffset(), day: tk, logged: isLogged(tk), k: r0(t.k), p: r0(t.p), nk: dayNorm(tk), np: unknownMacroKcal(dayEntries(tk)) ? 0 : nm.p, streak: st.n, best: st.best,
      goal: S.profile.goal, plan: S.plan && !manualOn() ? { type: S.plan.type, start: S.plan.start, target: S.plan.target } : null, weight: curWeight(), lastWeigh: wk[wk.length - 1] || null, ...weekPair(), wk: wkSum(), ...(svCan() && !SM.dirty && SM.rev > 0 ? { weekRev: SM.rev } : {}), h17: (() => { try { return h17(); } catch (e) { return null; } })(), pat: (() => { try { const x = normPat(); return Object.assign({ g: x.g, n: x.n, o: x.o, u: x.u, overDays: x.overDays }, x.sw ? { sw: 1 } : {}); } catch (e) { return null; } })(),
      last: Object.keys(S.days).filter(isLogged).sort().pop() || null, name: S.profile.name || "", rh: remindHour(),
      nb: norm().k, tr: trainSet() ? Object.fromEntries(Array.from({ length: 8 }, (_, i) => dkey(addDays(new Date(), i))).filter(isTrainDay).map((k) => [k, trainDelta(k)])) : null,
      pace: (() => { const pi = S.plan && !manualOn() ? planInfo() : null; return pi && pi.wk >= 2 && !pi.reached ? { diff: r1(pi.diff), wk: Math.floor(pi.wk), pw: pi.trend ? r1(pi.trend.perWeek) : null, brk: brkOn() } : null; })(),
      st: ST, src7: (() => { const o = {}, cut = dkey(addDays(new Date(), -6)); for (const k in S.days) if (k >= cut) S.days[k].forEach((e) => { const s = e.src || "other"; o[s] = (o[s] || 0) + 1; }); return o; })(),
      first: Object.keys(S.days).filter(isLogged).sort()[0] || null, nEnt: Object.values(S.days).reduce((a, d) => a + d.length, 0),
      mon: monLogged(0), pmon: monLogged(-1), sex: S.profile.sex === "f" ? "f" : "m", plat: platCard() && !(S.settings.platSkip && S.settings.platSkip > todayKey()) ? 1 : 0, // бот пишет «в приложении есть подсказка», только если она правда показана (не скрыта человеком)
      pf: (() => { const f = myProteinFoods()[0]; return f ? { n: tr(f.n), g: f.g ? r0(f.g) : 0, p: r0(f.p) } : null; })(), lang: I18N.LANG,
      stage: (() => { const pi = S.plan && !manualOn() ? planInfo() : null; return pi && pi.stage && !pi.reached ? { n: pi.stage.n, to: pi.stage.to, d: dkey(pi.stage.d) } : null; })(),
      ...(nmOn() ? { nm: 1, g: nrGoalType(), ff: nrFreq() } : {}) }); // 2.1.366: частые блюда для ночной «простой замены» от Nomi AI
    if (body === lastSync) return;
    lastSync = body;
    fetch(API.replace(/\/$/, "") + "/sync", { method: "POST", headers: { "Content-Type": "application/json", "X-Init-Data": tg.initData }, body, keepalive: true }).then((r) => { if (!r.ok) throw new Error("sync"); return r.json(); }).then((j) => { if (j && j.ref) loadMe(); }).catch(() => { if (lastSync === body) lastSync = ""; }); // ref: только что начислен подарок за приглашение
  }
  // ----- доступ к Gemini: бесплатный или платный (подписка через Telegram Stars) -----
  // PREM = ответ /me: premium, owner, until, limit, left, stars, free, max. null — неизвестно (демо, браузер, нет связи)
  let PREM = null, premT = 0;
  const premUse = () => DEMO || (!!API && inTg && !!tg.initData);
  // 2.1.290: последний ответ /me запоминается на телефоне (только для этого аккаунта), чтобы карточка Nomi AI и «Пригласить друга»
  // в профиле были сразу, а не появлялись через секунду, когда ответит сервер. Свежие данные приходят следом и заменяют их.
  const ME_KEY = "porsiya.v1.me", meUid = () => { try { return String((tg && tg.initDataUnsafe && tg.initDataUnsafe.user && tg.initDataUnsafe.user.id) || ""); } catch (e) { return ""; } };
  try { if (!DEMO && premUse()) { const c = JSON.parse(localStorage.getItem(ME_KEY) || "null"); if (c && c.u && c.u === meUid() && c.p && typeof c.p === "object") {
    const p = c.p; if (new Date(c.t).toISOString().slice(0, 10) !== new Date().toISOString().slice(0, 10) && isFinite(+p.limit)) p.left = +p.limit; // лимит фото обновляется каждый день
    if (p.until && p.until < Date.now()) p.premium = !!p.owner;
    PREM = p; } } } catch (e) {}
  // демо: блок Gemini и тарифы видны с примерными данными; ?demo=plus или startapp=demo_plus показывает активный Nomi Plus
  const DEMO_PLUS = /[?&]demo=plus/.test(location.search) || /^demo_plus/.test(START);
  // демо исчерпанного лимита: ?demo=limit или startapp=demo_limit
  const DEMO_LIMIT = /[?&]demo=limit/.test(location.search) || /^demo_limit/.test(START);
  async function loadMe(open) {
    if (DEMO) { PREM = DEMO_PLUS ? { premium: true, owner: false, until: Date.now() + 27 * 864e5, sub: true, limit: 50, left: 46, stars: 100, free: 5, max: 50, ready: true } : { premium: false, owner: false, until: 0, limit: 5, left: DEMO_LIMIT ? 0 : 3, stars: 100, free: 5, max: 50, ready: true };
      PREM.ref = { n: 0, cap: 5, days: 3 }; premT = Date.now(); premRefresh(); return PREM; }
    if (!premUse()) return null;
    try { const r = await fetch(API.replace(/\/$/, "") + "/me" + (open ? "?open=1" : ""), { method: "POST", headers: { "X-Init-Data": tg.initData } }); if (r.ok) { PREM = await r.json(); premT = Date.now(); try { const u = meUid(); if (u) localStorage.setItem(ME_KEY, JSON.stringify({ u, t: Date.now(), p: PREM })); } catch (e) {} premRefresh(); refNote(); } } catch (e) {}
    if (nrLab()) setTimeout(ltLoad, 4000); // письмо от Nomi заранее, чтобы к открытию разбора было готово
    return PREM;
  }
  function premRefresh() {
    refreshVoicePlus();
    const w = $("#pr-prem-box"); if (w) { w.innerHTML = prBoxHTML(); bindAi("pr"); }
    const hb = $("#hs-box"); if (hb) { hb.innerHTML = shotHTML(); bindShot(); }
  }
  // цена в долларах рядом со звёздами: многие не знают, сколько стоят звёзды (100 ⭐ ≈ $2.29 при покупке в Telegram, по скриншоту владельца 29.11; было $1.99)
  // цена и хвост («в месяц») одним блоком: внутри кнопки иначе flex ставит между ними большой отступ
  const usd = (st, tail) => `<span class="pm"><span class="usd" data-notr>$${(st * 0.0229).toFixed(2)}</span>${tail ? `<span> ${tail}</span>` : ""}</span>`;
  const buyLbl = () => `Nomi Plus · ${PREM.stars}${icon("starf", "xtr")}${usd(PREM.stars, "в месяц")}`;
  // «до 50»: в казахском и узбекском «до» стоит после числа, поэтому не через общий перевод слова «до»
  const upTo = (n) => { const L = I18N.LANG, w = { ru: ["до ", ""], en: ["up to ", ""], kk: ["", " дейін"], uz: ["", " tagacha"] }[L] || ["до ", ""]; return `${w[0] ? `<small data-notr>${w[0]}</small>` : ""}${n}${w[1] ? `<small data-notr>${w[1]}</small>` : ""}`; };
  // Only the open comparison sheet owns this effect. The light ribbon uses distance
  // along the rounded edge, not the angle from the center, to keep its length at corners.
  function plusCardMotion(card) {
    if (!card || typeof MutationObserver !== "function") return { dispose() {}, setSelected() {} };
    const root = document.documentElement, sheet = $("#sheet"), body = $("#sh-body");
    const mq = matchMedia("(prefers-reduced-motion: reduce)"), layer = document.createElement("span");
    layer.className = "np-fx"; layer.setAttribute("aria-hidden", "true"); layer.setAttribute("data-notr", "");
    card.prepend(layer);
    let animations = [], tick = 0, pending = 0, ended = false, observer, size, visibility;
    let inView = true, selected = true, paintLight = null, layoutKey = "";
    let viewFrame = 0, outsideTimer = 0;
    const viewport = window.visualViewport;
    // The whole visit shares one playhead. Redraws and changing the selected card
    // may replace or hide the render layers, but must not zero the playhead.
    const duration = 6800;
    let elapsed = 0, resumedAt = null;
    const phase = (now = performance.now()) => elapsed + (resumedAt === null ? 0 : Math.max(0, now - resumedAt));
    const live = () => card.isConnected && sheet.classList.contains("open");
    const clearRender = () => {
      cancelAnimationFrame(tick); tick = 0; paintLight = null;
      animations.forEach((a) => a.cancel()); animations = [];
    };
    function syncPlayback() {
      if (ended) return;
      const now = performance.now(), time = phase(now);
      const run = selected && inView && !mq.matches && !document.hidden && live();
      if (run && resumedAt === null) resumedAt = now;
      else if (!run && resumedAt !== null) { elapsed = time; resumedAt = null; }
      if (!run && tick) { cancelAnimationFrame(tick); tick = 0; }
      if (run && paintLight && !tick) tick = requestAnimationFrame(paintLight);
      for (const animation of animations) {
        if (!run) {
          animation.pause(); animation.currentTime = time;
        } else if (animation.playState !== "running") {
          animation.currentTime = time; animation.play();
        }
      }
    }
    const dispose = () => {
      if (ended) return;
      ended = true; clearRender(); cancelAnimationFrame(pending);
      if (observer) observer.disconnect();
      if (size) size.disconnect();
      if (visibility) visibility.disconnect();
      cancelAnimationFrame(viewFrame); clearTimeout(outsideTimer);
      body.removeEventListener("scroll", checkView);
      viewport?.removeEventListener("resize", checkView);
      viewport?.removeEventListener("scroll", checkView);
      window.removeEventListener("pageshow", onVisibility);
      document.removeEventListener("visibilitychange", onVisibility);
      if (mq.removeEventListener) mq.removeEventListener("change", schedule);
      window.removeEventListener("resize", schedule); layer.remove(); card.classList.remove("np-painted");
    };
    function schedule() {
      if (ended || pending) return;
      pending = requestAnimationFrame(() => { pending = 0; if (live()) draw(); else dispose(); });
    }
    // A changing sheet can report a transient intersection while its footer reflows.
    // Confirm with the current visible bounds, and pause only after remaining outside.
    const actuallyVisible = () => {
      if (!live()) return false;
      const c = card.getBoundingClientRect(), clip = body.getBoundingClientRect();
      const top = viewport?.offsetTop || 0, bottom = top + (viewport?.height || innerHeight);
      return Math.min(c.bottom, clip.bottom, bottom) - Math.max(c.top, clip.top, top) > 1;
    };
    function checkView() {
      if (ended || viewFrame || document.hidden) return;
      viewFrame = requestAnimationFrame(() => {
        viewFrame = 0;
        if (actuallyVisible()) {
          clearTimeout(outsideTimer); outsideTimer = 0;
          if (!inView) { inView = true; syncPlayback(); }
        } else if (inView && !outsideTimer) {
          outsideTimer = setTimeout(() => {
            outsideTimer = 0;
            if (!actuallyVisible()) { inView = false; syncPlayback(); }
          }, 200);
        }
      });
    }
    const onVisibility = () => { syncPlayback(); checkView(); };
    observer = new MutationObserver((changes) => {
      if (!live()) return dispose();
      if (changes.some(({target}) => target !== sheet && target !== layer && !layer.contains(target))) schedule();
    });
    observer.observe(root, { attributes: true, attributeFilter: ["data-theme"] });
    observer.observe(body, { childList: true });
    observer.observe(card, { childList: true, subtree: true, characterData: true });
    observer.observe(sheet, { attributes: true, attributeFilter: ["class"] });
    if (typeof ResizeObserver === "function") { size = new ResizeObserver(() => { schedule(); checkView(); }); size.observe(card); }
    else window.addEventListener("resize", schedule);
    if (mq.addEventListener) mq.addEventListener("change", schedule);
    if (typeof IntersectionObserver === "function") {
      visibility = new IntersectionObserver(checkView, { threshold: [0, .03] });
      visibility.observe(card);
    }
    body.addEventListener("scroll", checkView, {passive:true});
    viewport?.addEventListener("resize", checkView);
    viewport?.addEventListener("scroll", checkView, {passive:true});
    window.addEventListener("pageshow", onVisibility);
    document.addEventListener("visibilitychange", onVisibility);
    checkView();
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(schedule, () => {});
    schedule();
    return { dispose, setSelected(on) {
      if (ended || selected === on) return;
      selected = on; layer.classList.toggle("np-faded", !on); syncPlayback(); if (on) checkView();
    } };

    function draw() {
      const rect = card.getBoundingClientRect(), w = card.offsetWidth, h = card.offsetHeight;
      const style = getComputedStyle(card), thick = parseFloat(style.getPropertyValue("--np-outline")) || 2.2;
      const r = Math.min(parseFloat(style.borderTopLeftRadius) || 20, w/2, h/2);
      if (w < 20 || h < 20) return;
      const dark = root.dataset.theme === "dark", moving = !mq.matches;
      const key = [w, h, r, thick, dark, moving, window.devicePixelRatio,
        dark && card.textContent, dark && document.fonts?.status].join("|");
      if (key === layoutKey) { syncPlayback(); return; }
      layoutKey = key;
      clearRender(); layer.replaceChildren(); card.classList.remove("np-painted");
      const animate = (el, frames) => {
        if (!moving || !el.animate) return;
        const a = el.animate(frames, {duration, iterations:Infinity, fill:"both"});
        a.pause(); a.currentTime = phase(); animations.push(a);
      };
      if (dark) {
        if ((CSS.supports("mask-composite", "exclude") || CSS.supports("-webkit-mask-composite", "xor"))) {
          const ring = document.createElement("span"), rotor = document.createElement("i");
          ring.className = "np-ring"; rotor.className = "np-rotor";
          const d = Math.ceil(Math.hypot(w,h)) + 6;
          rotor.style.cssText = "width:"+d+"px;height:"+d+"px;left:"+((w-d)/2)+"px;top:"+((h-d)/2)+"px";
          const path = document.createElementNS("http://www.w3.org/2000/svg", "path"), v = thick/2, x = w*.16;
          path.setAttribute("d", "M "+x+" "+(h-v)+" H "+r+" Q "+v+" "+(h-v)+" "+v+" "+(h-r)+" V "+r+" Q "+v+" "+v+" "+r+" "+v+" H "+(w-r)+" Q "+(w-v)+" "+v+" "+(w-v)+" "+r+" V "+(h-r)+" Q "+(w-v)+" "+(h-v)+" "+(w-r)+" "+(h-v)+" H "+x);
          const len = path.getTotalLength(), frames = [];
          let prev = -Infinity;
          for (let k = 0; k <= 96; k++) {
            const pt = path.getPointAtLength(len*k/96);
            let a = Math.atan2(pt.y-h/2, pt.x-w/2)*180/Math.PI+90;
            while (a+1e-5 < prev) a += 360;
            frames.push({transform:"rotate("+a+"deg)", offset:k/96}); prev = a;
          }
          rotor.style.transform = frames[0].transform; ring.append(rotor); layer.append(ring);
          card.classList.add("np-painted");
          animate(rotor,frames);
        }
        const rects = [], walk = document.createTreeWalker(card, NodeFilter.SHOW_TEXT);
        for (let n = walk.nextNode(); n; n = walk.nextNode()) {
          if (!n.textContent.trim()) continue;
          const range = document.createRange(); range.selectNodeContents(n);
          const sx = w/rect.width, sy = h/rect.height;
          for (const rr of range.getClientRects()) rects.push([(rr.left-rect.left)*sx,(rr.top-rect.top)*sy,(rr.right-rect.left)*sx,(rr.bottom-rect.top)*sy]);
        }
        const dots = [], spots = [[.81,.689,.94,0],[.94,.18,.91,.3],[.89,.94,.76,.6],[.53,.90,.71,.72],[.96,.54,.79,.9],[.85,.33,.78,.17],[.71,.47,.71,.48],[.16,.92,.72,.85]];
        for (const [x,y,rad,phase] of spots) {
          let best = null;
          for (let j = -24; j <= 24; j+=2) for (let k = -24; k <= 24; k+=2) {
            const X=w*x+k, Y=h*y+j, m=rad+5, d=k*k+j*j;
            if ((best && d>=best[0]) || X<7 || X>w-7 || Y<7 || Y>h-7) continue;
            if (rects.some(([l,t,rr,b]) => X+m>l && X-m<rr && Y+m>t && Y-m<b)) continue;
            if (dots.some(([U,V]) => Math.hypot(X-U,Y-V)<15)) continue;
            best = [d,X,Y];
          }
          if (!best) continue;
          const [,X,Y] = best, dot = document.createElement("i");
          dots.push([X,Y]); dot.className = "np-dot";
          dot.style.cssText = "left:"+(X-rad)+"px;top:"+(Y-rad)+"px;width:"+(2*rad)+"px;height:"+(2*rad)+"px";
          layer.append(dot);
          animate(dot,Array.from({length:21},(_,i) => {
            const a = (i/20+phase)*2*Math.PI;
            return {transform:"translate("+1.5*Math.cos(a)+"px,"+(-2*Math.sin(a))+"px)", opacity:.36+.09*Math.sin(a)};
          }));
        }
        syncPlayback(); return;
      }
      const scale = Math.min(2, window.devicePixelRatio || 1), cv = document.createElement("canvas");
      cv.className = "np-canvas"; cv.width = Math.ceil(w*scale); cv.height = Math.ceil(h*scale);
      const cx = cv.getContext("2d", { willReadFrequently: true });
      if (!cx || typeof Path2D === "undefined" || !Path2D.prototype.roundRect) return;
      const mask = new Path2D(); mask.roundRect(0,0,w,h,r); mask.roundRect(thick,thick,w-2*thick,h-2*thick,r-thick);
      cx.scale(cv.width/w,cv.height/h); cx.fillStyle = "#fff"; cx.fill(mask,"evenodd");
      const frame = cx.getImageData(0,0,cv.width,cv.height), rgba = frame.data;
      const offsets = [], positions = [], coverage = [], horiz = w-2*r, vert = h-2*r, mid = r-thick/2;
      const arc = mid*Math.PI/2, length = 2*horiz+2*vert+4*arc, K = 1024;
      for (let i=3;i<rgba.length;i+=4) {
        if (!rgba[i]) continue;
        const p=(i-3)/4, x=((p%cv.width)+.5)*w/cv.width, y=(Math.floor(p/cv.width)+.5)*h/cv.height;
        let s;
        if (y<r && x<r) s=length-arc+mid*(Math.atan2(y-r,x-r)+Math.PI);
        else if (y<r && x>w-r) s=horiz+mid*(Math.atan2(y-r,x-w+r)+Math.PI/2);
        else if (y>h-r && x>w-r) s=horiz+arc+vert+mid*Math.atan2(y-h+r,x-w+r);
        else if (y>h-r && x<r) s=2*horiz+vert+2*arc+mid*(Math.atan2(y-h+r,x-r)-Math.PI/2);
        else if (y<r) s=x-r;
        else if (y>h-r) s=horiz+vert+2*arc+w-r-x;
        else if (x>w-r) s=horiz+arc+y-r;
        else s=length-arc-(y-r);
        offsets.push((i-3)>>2); positions.push(Math.round((s/length+.5)*K)&(K-1)); coverage.push(rgba[i]/255);
      }
      const colors = Array.from({length:K},(_,i) => {
        const q=i/K-.5, dist=Math.abs(q)/.39, mix=(Math.tanh(q*5.4)+1)*.5;
        return [151+51*mix,138+20*mix,239+7*mix,dist>=1?0:255*Math.pow(.5+.5*Math.cos(Math.PI*dist),.85)];
      });
      const start = (length-arc-vert-arc-horiz*.85)/length;
      const frame32 = new Uint32Array(rgba.buffer), littleEndian = new Uint8Array(new Uint32Array([1]).buffer)[0] === 1;
      // Store only the ring pixels and pack their color once into the local canvas.
      const rgb = colors.map(([red,green,blue]) =>
        littleEndian ? (red | (green<<8) | (blue<<16)) : ((red<<24) | (green<<16) | (blue<<8)));
      const paintAt = (f) => {
        const shift=Math.round((f+start)*K), mask=K-1;
        for(let k=0;k<offsets.length;k++) {
          const i=offsets[k], sample=(positions[k]-shift)&mask, alpha=colors[sample][3]*coverage[k];
          frame32[i]=rgb[sample] | (littleEndian ? (alpha<<24) : (alpha|0));
        }
        cx.putImageData(frame,0,0);
      };
      let last=-100;
      paintLight = (now) => {
        tick=0;
        if (resumedAt===null || !selected || !live() || !inView || document.hidden || mq.matches) return;
        if (now-last>=10) {
          last=now; paintAt((phase(now)%duration)/duration);
        }
        tick=requestAnimationFrame(paintLight);
      };
      layer.append(cv); card.classList.add("np-painted");
      paintAt(mq.matches ? .22 : (phase()%duration)/duration); syncPlayback();
    }
  }
  function premiumSheet(back = null) {
    stAdd("v_plus");
    if (!PREM) return; haptic("light");
    const P = PREM, on = !!P.premium;
    const limits = {
      ru: `Лимит помогает справляться с нагрузкой. В бесплатном тарифе можно распознать ${P.free} фото в день, иногда с ожиданием. В Nomi Plus — до ${P.max} фото в день без очереди.`,
      en: `Limits help manage demand. The free plan includes ${P.free} photo scans a day, with occasional waits. Nomi Plus includes up to ${P.max} a day without the queue.`,
      uz: `Limit yuklamani boshqarishga yordam beradi. Bepul tarifda kuniga ${P.free} ta suratni tanish mumkin, ba’zan kutishga to‘g‘ri keladi. Nomi Plus’da kuniga ${P.max} tagacha surat navbatsiz taniladi.`,
      kk: `Лимит жүктемені реттеуге көмектеседі. Тегін тарифте күніне ${P.free} фотоны тануға болады, кейде күтуге тура келеді. Nomi Plus-та күніне ${P.max} фотоға дейін кезексіз танылады.`
    };
    const tier = (pro, name, n, q) => {
      const current = pro === on, tag = on ? "div" : "button";
      return `<${tag} class="tier${pro ? " pro np-pro np-selected" : ""}"${on ? "" : ` type="button" aria-pressed="${pro}"`}${current ? ' aria-current="true"' : ""}><span class="tr-h"><span class="tr-n">${name}</span>${current ? '<span class="t-now">Сейчас</span>' : ""}</span><b class="num">${pro ? upTo(n) : n}</b><span class="t-u">фото в день</span><span class="t-q">${q}</span></${tag}>`;
    };
    const body = `<div class="ai-hero"><div class="nl-hero">${NL}${NL_SP("a")}${NL_SP("b")}${NL_SP("c")}</div><b>Nomi AI</b><span>Распознаёт блюда на фото и сразу записывает их в дневник</span></div>
      <div class="tiers np-plans">${tier(false, "Free", P.free, "Общая очередь")}${tier(true, "Nomi Plus", P.max, "Без очереди")}</div>
      <div class="why"><span class="why-ic">${icon("info")}</span><div><b>Почему есть лимит</b><span data-notr>${esc(limits[I18N.LANG] || limits.ru)}</span></div></div>
      ${on && !P.owner && P.until > Date.now() ? `<div class="pm-until"><span>${P.gift || P.sub === false ? "Действует до" : "Оплачено до"}</span><b>${fmtD(new Date(P.until))}</b></div>` : ""}
      ${!on || P.sub !== false ? `<p class="note" style="margin-top:14px">Отменить подписку можно в любой момент в настройках Telegram, раздел «Звёзды».</p>` : ""}
      <div class="pw-by">${GEM}<span>Работает на Google Gemini</span></div>`;
    const foot = () => on ? "" : P.ready ? `<button class="btn pop" id="pm-buy">${buyLbl()}</button>` : '<button class="btn pop" disabled>Nomi Plus скоро появится</button>';
    const bindBuy = () => { const buy = $("#pm-buy"); if (buy) buy.onclick = buyPremium; };
    let motion;
    openSheet("Доступ к Nomi AI", body, foot(), { back, onClose: () => motion?.dispose() });
    const [free, plus] = $$("#sh-body .np-plans .tier");
    motion = plusCardMotion(plus);
    bindBuy();
    if (!on) {
      let chosePlus = true;
      const pick = (pro) => {
        if (pro === chosePlus || $("#pm-buy")?.disabled) return;
        chosePlus = pro; haptic("sel");
        free.classList.toggle("np-selected", !pro); plus.classList.toggle("np-selected", pro);
        free.setAttribute("aria-pressed", String(!pro)); plus.setAttribute("aria-pressed", String(pro));
        motion.setSelected(pro);
        sheetFoot(pro ? foot() : ""); bindBuy();
      };
      free.onclick = () => pick(false); plus.onclick = () => pick(true);
    }
  }

  async function buyPremium() {
    stAdd("buy");
    if (DEMO) { toast("В демо оплата недоступна"); return; }
    const b = $("#pm-buy"); if (!b || b.disabled) return;
    b.disabled = true; b.innerHTML = `<span class="spin"></span>Открываю оплату`;
    const reset = () => { const x = $("#pm-buy"); if (x) { x.disabled = false; x.innerHTML = buyLbl(); } };
    try {
      const r = await fetch(API.replace(/\/$/, "") + "/invoice", { method: "POST", headers: { "X-Init-Data": tg.initData }, body: JSON.stringify({ lang: I18N.LANG }) });
      const j = await r.json().catch(() => ({}));
      if (!r.ok || !j.link || !tg.openInvoice) throw 0;
      tg.openInvoice(j.link, async (st) => {
        reset();
        if (st !== "paid") return;
        closeSheet();
        const was = (PREM && PREM.until) || 0;
        for (let i = 0; i < 6 && !(PREM && PREM.premium && (PREM.until || 0) > was); i++) { await new Promise((ok) => setTimeout(ok, 1500)); await loadMe(); }
        setTimeout(plusWelcome, 200);
      });
    } catch (e) { reset(); toast("Не удалось открыть оплату. Попробуй чуть позже."); }
  }
  // 2.1.450 (вариант D владельца): окно после оплаты Nomi Plus, конфетти разлетаются один раз
  function plusWelcome() {
    const u = PREM && PREM.until > Date.now() ? new Date(PREM.until) : new Date(Date.now() + 30 * 864e5);
    const body = `<div class="pw"><div class="pw-cf">${NL}</div><b class="pw-t">Добро пожаловать в Plus</b><p>Теперь твои фото распознаются сразу, без общей очереди. Считай калории быстрее и без ожиданий.</p><div class="pw-ch"><span>${icon("cam")}${(PREM && PREM.max) || 50} фото в день</span><span>${icon("cal")}до ${fmtD(u)}</span></div></div>`;
    openSheet("", body, `<button class="btn" id="pw-ok">Отлично</button>`);
    $("#pw-ok").onclick = () => closeSheet();
    haptic("ok");
    // 2.1.453: те же конфетти, что в «Первых шагах» (playPop): веер вверх, падают и гаснут за ~1,1 с
    // 2.1.457 (владелец выбрал искорки): логотип выпрыгивает, по нему проходит блик, вокруг по очереди вспыхивают искорки и разлетаются, потом остаются 3 тихо мерцающие
    const box = $("#sh-body .pw-cf"); if (!box) return;
    const STAR = '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M12 0c.6 6.6 5.4 11.4 12 12-6.6.6-11.4 5.4-12 12-.6-6.6-5.4-11.4-12-12C6.6 11.4 11.4 6.6 12 0z"/></svg>';
    const TW = [[44, -26, 12, "#8b7bff", 0], [-50, 20, 10, "#5aa0ff", 1.8], [-40, -30, 7, "#d27bff", 3.4]];
    box.insertAdjacentHTML("afterbegin", '<span class="pw-gl"></span>' + TW.map(([x, y, w, c, d]) => `<span class="pw-tw" style="left:${100 + x - w / 2}px;top:${60 + y - w / 2}px;width:${w}px;height:${w}px;color:${c};--d:${2.4 + d}s">${STAR}</span>`).join(""));
    if (reduced) return;
    box.classList.add("pw-pop");
    const C = ["#8b7bff", "#5aa0ff", "#d27bff", "#f4b740", "#ff7a9c", "#4cc9a7", "#b39bff", "#7b5cf5", "#5aa0ff"];
    for (let i = 0; i < 9; i++) {
      const g = (-90 + i * 40 + (i % 2 ? 12 : -8)) * Math.PI / 180, r = 46 + (i % 3) * 8, w = [14, 9, 11, 8, 12, 7, 10, 8, 9][i];
      const x = Math.cos(g) * r * 1.25, y = Math.sin(g) * r * 0.8, s = document.createElement("span");
      s.className = "pw-sp";
      s.style.cssText = `left:${100 + x - w / 2}px;top:${60 + y - w / 2}px;width:${w}px;height:${w}px;color:${C[i]};--tx:${Math.round(Math.cos(g) * 10)}px;--ty:${Math.round(Math.sin(g) * 8)}px;--d:${(0.3 + i * 0.07).toFixed(2)}s`;
      s.innerHTML = STAR; box.appendChild(s);
    }
  }
  const canRecognize = () => !!(API || S.settings.key);
  // 2.1.480: белый флюидный свет при анализе еды (одобрен владельцем).
  // Два буфера всего 64×48; обновляются только пока идёт видимый анализ.
  function startFoodWave(pv, alive) {
    const layer = pv && pv.querySelector(".food-wave");
    if (!layer) return () => {};
    if (layer._fwStop) layer._fwStop(); // повторное «Распознать»: прежний цикл останавливаем, чтобы не было двух
    let raf = 0, ended = false, motion = null, sync = () => {};
    const pause = () => { if (raf) cancelAnimationFrame(raf); raf = 0; };
    const stop = () => {
      if (ended) return;
      ended = true; pause();
      document.removeEventListener("visibilitychange", sync);
      if (motion && motion.removeEventListener) motion.removeEventListener("change", sync);
      else if (motion && motion.removeListener) motion.removeListener(sync);
    };
    // 2.1.487: после конца распознавания ещё ~1,1 с рисуем, пока слой плавно гаснет (иначе картинка замирала и пропадала рывком)
    let grace = 0;
    const active = () => { if (ended || !pv.isConnected || !alive()) return false; if (pv.classList.contains("scanning")) { grace = 0; return true; } if (!grace) grace = performance.now() + 1100; return performance.now() < grace; };
    const fallback = () => { stop(); layer.classList.remove("food-wave"); layer.textContent = ""; };
    try {
      motion = matchMedia("(prefers-reduced-motion: reduce)");
      // 2.1.488, ПРОБА только у аккаунта «А» (window.NOMI_FW2 = 1/0 в тестах): мягкое свечение под точками, розово-голубой край точек, свет гаснет к краям фото
      let fx2 = false; try { fx2 = window.NOMI_FW2 != null ? !!window.NOMI_FW2 : String(tg && tg.initDataUnsafe && tg.initDataUnsafe.user && tg.initDataUnsafe.user.id) === "7522707503"; } catch (e) {}
      try { layer.classList.toggle("fx2", fx2); } catch (e) {}
      layer.innerHTML = '<canvas class="fw-shade" width="64" height="48" aria-hidden="true"></canvas>' + (fx2 ? '<canvas class="fw-glow" width="64" height="48" aria-hidden="true"></canvas>' : "") + '<canvas class="fw-light" width="64" height="48" aria-hidden="true"></canvas>';
      const glow = fx2 && layer.querySelector(".fw-glow"), glowCtx = glow && glow.getContext && glow.getContext("2d");
      const flow = layer.querySelector(".fw-light"), shade = layer.querySelector(".fw-shade");
      const ctx = flow.getContext("2d", { alpha: true, desynchronized: true }), shadeCtx = shade.getContext("2d", { alpha: true, desynchronized: true });
      if (!ctx) { fallback(); return stop; }
      const W = flow.width, H = flow.height, N = 2048, MASK = N - 1, K = N / (2 * Math.PI), SINE = new Float32Array(N);
      for (let i = 0; i < N; i++) SINE[i] = Math.sin(i / K);
      const sin = a => { const p = a * K, i = Math.floor(p), f = p - i; return SINE[i & MASK] + (SINE[(i + 1) & MASK] - SINE[i & MASK]) * f; };
      const image = ctx.createImageData(W, H), pix = image.data, shadeImage = shadeCtx && shadeCtx.createImageData(W, H), shadowPix = shadeImage && shadeImage.data;
      const xs = Array.from({ length: W }, (_, i) => -1.3 + 2.6 * i / (W - 1)), ys = Array.from({ length: H }, (_, i) => -1 + 2 * i / (H - 1));
      const unit = x => Math.max(0, Math.min(1, x));
      let lastFrame = -Infinity, origin = 0, frames = 0, avgMs = 0, fps = 60;
      function draw(t) {
        const started = performance.now();
        for (let j = 0, p = 0; j < H; j++) {
          const y = ys[j], yWarp = .42 * sin(y * 2.5 + t * .77) + .07 * sin(y * 5.1 - t * .4), yWarp2 = .19 * sin(y * 3.0 + t * .44);
          for (let i = 0; i < W; i++, p += 4) {
            const x = xs[i], wx = x + yWarp + .18 * sin((x + y) * 3.1 - t * .50);
            const wy = y + .32 * sin(x * 2.7 - t * .62) + yWarp2;
            const a = sin(wx * 2.8 + wy * 2.2 - t * .84), b = sin(wx * 2 - wy * 3.1 + t * .63), c = sin(wx * 4.1 + wy * 2 + t * .41);
            const q = unit((.64 * a + .29 * b + .17 * c + .19) / .99), body = q * q * (3 - 2 * q);
            const fold = unit((1 - Math.abs(sin(wx * 3.2 - wy * 2.1 + t * .52 + .62 * b)) - .20) / .80), silk = fold * fold * (3 - 2 * fold);
            let alpha = unit(body * (.88 + .22 * silk) + .20 * 4 * q * (1 - q) * silk);
            if (fx2) {
              // 2.1.489: вместо крупных пятен тонкие шёлковые ленты света, которые текут и гаснут по длине
              let r1 = 1 - Math.abs(sin(wx * 1.25 + wy * .8 - t * .55)); r1 = r1 * r1 * (3 - 2 * r1); r1 *= r1;
              let r2 = 1 - Math.abs(sin(wx * .9 - wy * 1.45 + t * .42 + .8 * a)); r2 = r2 * r2 * (3 - 2 * r2); r2 *= r2;
              const m = .5 + .5 * sin(wx * 1.3 + wy * .7 + t * .35), m2 = .5 + .5 * sin(wy * 1.6 - wx * .5 - t * .3);
              alpha = unit(r1 * (.2 + .9 * m) + .6 * r2 * (.15 + .85 * m2));
            }
            pix[p] = pix[p + 1] = pix[p + 2] = 255; pix[p + 3] = alpha * 255;
            if (shadowPix) shadowPix[p + 3] = (fx2 ? alpha * .9 : body) * 43;
          }
        }
        if (shadeCtx && shadeImage) shadeCtx.putImageData(shadeImage, 0, 0);
        ctx.putImageData(image, 0, 0);
        if (glowCtx) { glowCtx.clearRect(0, 0, W, H); glowCtx.drawImage(flow, 0, 0); }
        const elapsed = performance.now() - started; avgMs = avgMs ? avgMs * .95 + elapsed * .05 : elapsed;
        if (++frames > 60 && avgMs > 2.5) fps = 30;
      }
      function tick(ts) {
        raf = 0;
        if (!active()) { stop(); return; }
        if (document.hidden || motion.matches) return;
        if (!origin) origin = ts;
        try {
          if (ts - lastFrame >= 1000 / fps - 1) { draw((ts - origin) / 1000 * .88); lastFrame = ts; }
          raf = requestAnimationFrame(tick);
        } catch (e) { fallback(); }
      }
      sync = () => {
        if (!active()) { stop(); return; }
        if (document.hidden || motion.matches) { pause(); return; }
        if (!raf) { origin = 0; lastFrame = -Infinity; raf = requestAnimationFrame(tick); }
      };
      document.addEventListener("visibilitychange", sync);
      if (motion.addEventListener) motion.addEventListener("change", sync);
      else if (motion.addListener) motion.addListener(sync);
      if (!document.hidden && !motion.matches) draw(0);
      sync();
    } catch (e) { fallback(); }
    layer._fwStop = stop;
    return stop;
  }
  function renderPhoto() {
    const b = $("#a-body");
    if (add.restored && !add.photo) { b.innerHTML = `${addDraftDateHTML()}<div id="p-res"></div>`; renderResults(); return; }
    if (!add.photo) { add.tab = "home"; renderAdd(0); return; }
    const has = add.items.length > 0;
    b.innerHTML = `<div class="preview" id="pv"><img src="${add.photo}" alt=""><span class="scan food-wave"></span><span class="status" id="pv-st"><span class="spin"></span><span id="pv-tx">Смотрю на тарелку</span></span><button class="retake" id="p-retake">${icon("refresh")}Другое фото</button></div>
      <div class="hint-box">
        <label for="p-hint">${add.label ? "Подсказка" : has ? "Что-то распознано не так?" : "Что на тарелке"} <em>необязательно</em></label>
        <textarea id="p-hint" rows="2" placeholder="${add.label ? "Название с упаковки" : has ? "Например: это не грибы, а рис с курицей" : "Например: рис с курицей, салат с маслом"}">${esc(add.hint)}</textarea>
        <span class="hb-note">${add.label ? "Название продукта, если на фото его не видно" : has ? "Напиши, и Nomi пересчитает с учётом уточнения" : "Описание помогает точнее узнать блюда и порции"}</span>
      </div>
      <div id="p-res"></div>`;
    const img = $("#pv img"); const loaded = () => $("#pv").classList.add("loaded"); if (img.complete) raf2(loaded); else img.onload = loaded;
    const ta = $("#p-hint");
    const grow = () => { ta.style.height = "auto"; ta.style.height = Math.min(140, ta.scrollHeight) + "px"; };
    ta.oninput = () => { add.hint = ta.value; grow(); if (add.done) renderFoot(); };
    raf2(grow);
    $("#p-retake").onclick = () => { add.draftId = null; add.tab = "home"; add.photo = null; add.items = []; add.done = false; add.hint = ""; closeGuard(false); anReq++; haptic("light"); renderAdd(-1); };
    if (has || add.done) renderResults();
    else if (!canRecognize()) noService();
    else { sheetFoot(`<button class="btn" id="p-go">${icon("bolt")}Распознать</button>`); $("#p-go").onclick = analyze; if (add.label && add.auto !== add.photo) { add.auto = add.photo; analyze(); } }
  }
  function noService() {
    $("#p-res").innerHTML = `<div class="alert"><span class="ins-ic t-cal">${icon("cam")}</span><div><b>Распознавание фото скоро заработает</b>Пока можно добавить блюдо вручную: название и калории.<div class="btn-row"><button class="btn sm" id="nk-s">Ввести вручную</button></div></div></div>`;
    $("#nk-s").onclick = () => { add.tab = "manual"; add.photo = null; renderAdd(1); };
    sheetFoot("");
  }
  // своя камера: Telegram на iPhone вместо камеры открывает галерею, поэтому снимаем через getUserMedia
  let camClose = null;
  async function openCamera() {
    const md = navigator.mediaDevices;
    if (!md || !md.getUserMedia) { $("#f-cam").click(); return; }
    haptic("light");
    const el = document.createElement("div"); el.className = "cam";
    el.innerHTML = `<video playsinline autoplay muted></video><canvas class="cam-cv"></canvas><span class="cam-load"></span><div class="cam-top"><button class="cam-x" aria-label="Закрыть">${icon("x")}</button></div>
      <div class="cam-bot"><button class="cam-g" aria-label="Из галереи">${icon("img")}</button><button class="cam-s" aria-label="Снять"><i></i></button><span class="cam-sp"></span></div><div class="cam-msg"></div>`;
    document.body.appendChild(el);
    let stream = null;
    let drawing = false;
    const close = () => { drawing = false; if (stream) stream.getTracks().forEach((t) => t.stop()); el.classList.remove("on"); setTimeout(() => el.remove(), 300); camClose = null; updateBack(); };
    camClose = close; updateBack();
    raf2(() => el.classList.add("on"));
    $(".cam-x", el).onclick = () => { haptic("light"); close(); };
    $(".cam-g", el).onclick = () => { close(); setTimeout(() => $("#f-gal").click(), 50); };
    try {
      stream = await md.getUserMedia({ video: { facingMode: { ideal: "environment" }, width: { ideal: 1920 }, height: { ideal: 1440 } }, audio: false });
      if (!camClose) { stream.getTracks().forEach((t) => t.stop()); return; }
      const v = $("video", el); v.srcObject = stream;
      await v.play().catch(() => {});
      // Видео iPhone на экран не выводим: сами рисуем каждый кадр на холст и всегда растягиваем на весь экран.
      // Так первые кадры другого размера (полосы, «прыжок») не видны. Пока первого кадра нет, крутится индикатор.
      const cv = $(".cam-cv", el), cx = cv.getContext("2d");
      const fit = () => { const d = Math.min(2, window.devicePixelRatio || 1); cv.width = Math.round(el.clientWidth * d); cv.height = Math.round(el.clientHeight * d); };
      fit(); window.addEventListener("resize", fit);
      drawing = true;
      const frame = () => {
        if (!drawing) { window.removeEventListener("resize", fit); return; }
        const vw = v.videoWidth, vh = v.videoHeight;
        if (vw && vh && cv.width) {
          const s2 = Math.max(cv.width / vw, cv.height / vh), sw = cv.width / s2, sh = cv.height / s2;
          cx.drawImage(v, (vw - sw) / 2, (vh - sh) / 2, sw, sh, 0, 0, cv.width, cv.height);
          if (!el.classList.contains("live")) el.classList.add("live");
        }
        if (v.requestVideoFrameCallback) v.requestVideoFrameCallback(frame); else requestAnimationFrame(frame);
      };
      frame();
      // 2.1.316: кнопка вспышки (фонарик камеры) для всех, только если телефон её поддерживает (владелец проверил на iPhone и Android).
      // В тестах window.NOMI_TORCH = 1 показывает кнопку и без поддержки
      try {
        const trk = stream.getVideoTracks()[0], caps = (trk && trk.getCapabilities && trk.getCapabilities()) || {};
        if (trk && (caps.torch || window.NOMI_TORCH)) {
          const sp = $(".cam-sp", el), b = document.createElement("button");
          b.className = "cam-g cam-fl"; b.setAttribute("aria-label", "Вспышка"); b.innerHTML = icon("bolt");
          let on = false;
          b.onclick = async () => {
            haptic("light");
            if (!caps.torch) { toast("Вспышка на этом телефоне недоступна"); return; }
            try { await trk.applyConstraints({ advanced: [{ torch: !on }] }); on = !on; b.classList.toggle("on", on); }
            catch (x) { toast("Не удалось включить вспышку"); }
          };
          sp.replaceWith(b);
        }
      } catch (x) {}
      // страховка: если холст за 2,5 с не получил ни одного кадра, показываем видео как раньше
      setTimeout(() => { if (drawing && !el.classList.contains("live")) { drawing = false; el.classList.add("raw", "live"); } }, 2500);
    } catch (e) {
      // нет доступа к камере: открываем обычный выбор фото
      // 2.1.433 (владелец): если человек запретил камеру в Telegram, раньше «ничего не происходило»; теперь подсказка, где включить
      close(); if (e && e.name === "NotAllowedError") toast("Нет доступа к камере\nВключи её в профиле бота:\nРазрешения → Камера", null, "cam");
      setTimeout(() => $("#f-cam").click(), 50); return;
    }
    $(".cam-s", el).onclick = () => {
      const v = $("video", el); if (!v.videoWidth) return;
      haptic("medium"); el.classList.add("flash");
      const c = document.createElement("canvas"); c.width = v.videoWidth; c.height = v.videoHeight;
      c.getContext("2d").drawImage(v, 0, 0);
      c.toBlob((b) => { close(); if (b) onFile(new File([b], "camera.jpg", { type: "image/jpeg" })); }, "image/jpeg", 0.92);
    };
  }
  async function onFile(file) {
    if (!file) return;
    const start = add, request = anReq, hadSheet = sheetOpen;
    const stillHere = () => add === start && anReq === request && (!hadSheet || sheetOpen);
    try {
      // 2.1.476 (владелец, экономия): фото еды 768 px (меньше токенов у нейросети), этикетка из сканера штрихкода по-прежнему 1024
      const { full, thumb } = await compress(file, sheetOpen && add && add.label ? 1024 : 768, 120);
      if (!stillHere()) return;
      const wasOpen = sheetOpen;
      if (!sheetOpen) { add = newAdd("photo"); openSheet("Фото еды", "", "", { onClose: closeAddWindow }); }
      anReq++; // новое фото: ответ по прежнему фото, если он ещё идёт, уже не показываем
      add.draftId = null; add.restored = false; add.draftGoBack = null;
      add.photoFallback = false; add.photo = full; add.thumb = thumb; add.items = []; add.done = false; add.hint = ""; add.tab = "photo"; renderAdd(wasOpen ? 1 : 0);
    } catch (e) { if (stillHere()) toast("Не удалось открыть фото"); }
  }
  $("#f-cam").addEventListener("change", (e) => { onFile(e.target.files[0]); e.target.value = ""; });
  $("#f-gal").addEventListener("change", (e) => { onFile(e.target.files[0]); e.target.value = ""; });
  // iOS 17+ умеет открывать HEIC: если сказать галерее, что HEIC подходит, она не перегоняет фото в JPEG и отдаёт его сразу
  { const m = /(?:iPhone|iPad|CPU) OS (\d+)_/.exec(navigator.userAgent); if (m && +m[1] >= 17) $("#f-gal").accept = "image/heic,image/heif,image/jpeg,image/png,image/webp"; }
  function compress(file, max, tmax, square) {
    return new Promise((res, rej) => {
      const url = URL.createObjectURL(file), img = new Image();
      img.onload = () => {
        const mk = (m, q, sq) => {
          const c = document.createElement("canvas");
          if (sq) { const s = Math.min(img.width, img.height); c.width = c.height = Math.min(m, s); c.getContext("2d").drawImage(img, (img.width - s) / 2, (img.height - s) / 2, s, s, 0, 0, c.width, c.height); }
          else { const sc = Math.min(1, m / Math.max(img.width, img.height)); c.width = Math.round(img.width * sc); c.height = Math.round(img.height * sc); c.getContext("2d").drawImage(img, 0, 0, c.width, c.height); }
          return c.toDataURL("image/jpeg", q);
        };
        const out = { full: mk(max, 0.82, square), thumb: tmax ? mk(tmax, 0.72, true) : null };
        URL.revokeObjectURL(url); res(out);
      };
      img.onerror = rej; img.src = url;
    });
  }
  let anReq = 0;
  function photoToTextFoot() {
    sheetFoot(`<button class="btn" id="photo-to-text">${icon("sparkles")}Описать словами</button>`);
    $("#photo-to-text").onclick = () => {
      if (!sheetOpen || add.tab !== "photo" || add.label) return;
      stAdd("v_p2t");
      const txt = $("#p-hint").value;
      anReq++;
      closeGuard(false);
      haptic("light");
      // Сохраняем дату и приём пищи. Переход не вызывает распознавание.
      add = { ...newAdd("text"), day: add.day, meal: add.meal, txt };
      renderAdd(1);
    };
  }
  async function analyze() {
    if (!canRecognize()) return noService();
    const my = ++anReq, pv = $("#pv");
    add.draftId = null;
    add.photoFallback = false;
    const alive = () => my === anReq && sheetOpen && add.tab === "photo" && !!$("#p-res"); // окно могли закрыть, пока шло распознавание
    if (document.activeElement) document.activeElement.blur();
    pv.classList.add("scanning"); haptic("light");
    const stopFoodWave = startFoodWave(pv, () => my === anReq && sheetOpen && add.tab === "photo");
    { const a = document.activeElement; if (a && a.blur && a.matches && a.matches("input,textarea")) a.blur();  }
    // фразы идут по порядку и не повторяются: на последней ждём ответа
    const phrases = add.label ? ["Читаю этикетку", "Переношу цифры", "Почти готово"] : ["Смотрю на тарелку", "Узнаю блюда", "Оцениваю порции", "Считаю КБЖУ", "Почти готово"]; let pi = 0;
    $("#pv-tx").textContent = phrases[0];
    const pt = setInterval(() => { if (pi >= phrases.length - 1) return; pi++; const tx = $("#pv-tx"); if (tx) tx.textContent = phrases[pi]; }, 3500);
    $("#p-res").innerHTML = ""; sheetFoot(`<button class="btn" disabled><span class="spin"></span>Распознаю</button>`);
    try {
      const items = await recognize(add.photo, add.hint, add.label);
      if (!alive()) return;
      if (add.label) { labelDone(items); return; }
      add.photoFallback = !items.length;
      add.items = items; add.done = true; add.cleared = false; closeGuard(true); add.lastHint = add.hint; haptic(items.length ? "ok" : "err");
      if (items.length) addDraftSave(add, true);
      renderPhoto();
    } catch (err) {
      if (!alive()) return;
      haptic("err");
      // считаем неудачи подряд по этому фото: после второй предлагаем Nomi Plus
      if (add.failFor !== add.photo) { add.failFor = add.photo; add.fails = 0; }
      add.fails++;
      const free = !(PREM && PREM.premium);
      const day = err.day && free, dayPlus = day && premUse() && PREM && PREM.ready && !PREM.premium; // 2.1.445: квота на сегодня кончилась: без «Ещё раз», честно до какого времени
      const alternate = !add.label;
      add.photoFallback = alternate;
      const msg = day ? dayMsg() : err.busy && alternate ? "Можно описать блюдо словами. Если ты уже ввёл описание, оно сохранится." : err.busy ? (free ? "Бесплатное распознавание пока перегружено. Попробуй позже или введи блюдо вручную." : "Распознавание сейчас не ответило. Попробуй ещё раз через минуту или введи блюдо вручную.") : (err.message || String(err));
      const offer = !day && err.busy && free && add.fails >= 2 && premUse() && PREM && !premOut();
      $("#p-res").innerHTML = day ? dayCard(dayPlus) : `<div class="alert"><span class="ins-ic t-pro">${icon("info")}</span><div><b>${err.prem || (alternate && err.photoLimit) ? "Лимит исчерпан" : err.busy && alternate ? "Не получилось распознать фото" : "Не получилось распознать"}</b>${esc(msg)}<div class="btn-row al">${err.prem ? `<button class="btn sm" id="er-p">Подробнее</button>` : alternate && err.photoLimit ? "" : `<button class="btn sm" id="er-r">Ещё раз</button>`}<button class="btn sm ghost" id="er-s">Ввести вручную</button></div></div></div>${offer ? `<button class="plan-note" id="er-plus"><span class="pn-ic nlw">${NL}</span><span class="pn-t"><b>Nomi Plus</b><span>До ${PREM.max || 50} фото в день,<br>без очереди</span></span><span class="pn-a">Получить Plus</span></button>` : ""}`;
      if ($("#er-plus")) $("#er-plus").onclick = () => premiumSheet();
      if ($("#er-r")) $("#er-r").onclick = analyze; if ($("#er-p")) $("#er-p").onclick = () => premiumSheet(); $("#er-s").onclick = () => { add.tab = "manual"; add.photo = null; renderAdd(1); };
      if (alternate) photoToTextFoot(); else sheetFoot("");
    } finally { setTimeout(stopFoodWave, 1200); clearInterval(pt); if (my === anReq && pv) pv.classList.remove("scanning"); }
  }
  const PROMPT = (hint) => `Ты нутрициолог. На фото еда. Определи каждое отдельное блюдо или продукт, оцени вес порции в граммах по размеру тарелки и приборов, затем калорийность и БЖУ именно этой порции. Учитывай типичное количество масла при домашней готовке (особенно для узбекской и восточной кухни). Названия пиши по-русски, коротко, как в меню. Для каждого укажи категорию из списка: ${CATS.join(", ")}. Если на фото нет еды, верни пустой список.${hint ? "\nОписание от пользователя, оно важнее того, что видно на фото: " + hint : ""}`;
  // сбой нейросети: бесплатная модель перегружена. Текст подбирается в analyze по плану
  const busyErr = (day) => { const e = new Error("busy"); e.busy = 1; if (day) e.day = 1; return e; };
  // 2.1.445: бесплатная квота Google обновляется в полночь по Тихоокеанскому времени; показываем это время по часам человека
  const freeBackAt = () => { try { const now = Date.now(), p = new Intl.DateTimeFormat("en-US", { timeZone: "America/Los_Angeles", hour: "numeric", minute: "numeric", hourCycle: "h23" }).formatToParts(new Date(now)); const h = +p.find((x) => x.type === "hour").value % 24, m = +p.find((x) => x.type === "minute").value; const d = new Date(now - (now % 60000) + (1440 - h * 60 - m) * 60000); return String(d.getHours()).padStart(2, "0") + ":" + String(d.getMinutes()).padStart(2, "0"); } catch (e) { return ""; } };
  const dayMsg = () => { const at = freeBackAt(); return at ? `Бесплатное распознавание перегружено до\u00a0${at}. Пока можно ввести блюдо вручную.` : "Бесплатное распознавание на сегодня перегружено. Пока можно ввести блюдо вручную."; };
  // 2.1.446 (вариант 5 владельца): карточка сообщения + отдельная карточка Nomi Plus цвета логотипа
  const dayCard = (plus) => { const at = freeBackAt(); return `<div class="alert dq"><span class="ins-ic">${icon("clock")}</span><div><b>Бесплатное распознавание перегружено</b>${at ? `Снова заработает в\u00a0${at}. Пока можно ввести блюдо вручную.` : "Попробуй ещё раз позже. Пока можно ввести блюдо вручную."}<div class="btn-row al"><button class="btn sm ghost" id="er-s">Ввести вручную</button></div></div></div>${plus ? `<button class="dq-plus" id="er-plus"><span class="nl"></span><span class="dq-t"><b>Nomi Plus</b><span>Без очереди, до\u00a0${(PREM && PREM.max) || 50}\u00a0фото</span></span><span class="dq-b">Получить</span></button>` : ""}`; };
  async function recognize(dataUrl, hint, label) {
    // демо-сценарий ошибки распознавания: ?demo=err или startapp=demo_err
    if (DEMO_ERR) { await new Promise((r) => setTimeout(r, 2500)); throw busyErr(DEMO_DAY); }
    const b64 = dataUrl.split(",")[1];
    const ctrl = new AbortController(), to = setTimeout(() => ctrl.abort(), 70000);
    let r, j;
    try {
      if (API) {
        r = await recFetch("p", API.replace(/\/$/, "") + "/recognize", { method: "POST", headers: { "Content-Type": "application/json", "X-Init-Data": (inTg && tg.initData) || "" }, body: JSON.stringify({ image: b64, hint: hint || "", lang: I18N.LANG, label: label ? 1 : undefined }), signal: ctrl.signal });
      } else {
        const body = {
          contents: [{ parts: [{ text: PROMPT(hint) }, { inline_data: { mime_type: "image/jpeg", data: b64 } }] }],
          generationConfig: { temperature: 0.2, responseMimeType: "application/json", responseSchema: { type: "OBJECT", properties: { items: { type: "ARRAY", items: { type: "OBJECT", properties: { name: { type: "STRING" }, category: { type: "STRING", enum: CATS }, grams: { type: "NUMBER" }, kcal: { type: "NUMBER" }, protein: { type: "NUMBER" }, fat: { type: "NUMBER" }, carbs: { type: "NUMBER" } }, required: ["name", "grams", "kcal", "protein", "fat", "carbs"] } } }, required: ["items"] } },
        };
        r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(S.settings.model || "gemini-flash-latest")}:generateContent`, { method: "POST", headers: { "Content-Type": "application/json", "x-goog-api-key": S.settings.key.trim() }, body: JSON.stringify(body), signal: ctrl.signal });
      }
    } catch (e) { throw new Error(e.name === "AbortError" ? "Слишком долго нет ответа. Проверь интернет и попробуй ещё раз." : "Нет соединения. Проверь интернет и попробуй ещё раз."); }
    finally { clearTimeout(to); }
    j = await r.json().catch(() => ({}));
    if (!r.ok) {
      if (r.status === 429 && API && j.error === "free_limit") { if (PREM) PREM.left = 0, premRefresh(); const e = new Error(`Бесплатно доступно ${j.limit || 5} фото в день, завтра лимит обновится. С Nomi Plus можно до ${(PREM && PREM.max) || 50} фото в день.`); e.prem = 1; throw e; }
      if (r.status === 429) { if (API && j.error === "daily_limit") { const e = new Error("Лимит фото на сегодня исчерпан. Завтра он обновится, а сейчас можно добавить блюдо вручную."); e.photoLimit = 1; throw e; } throw busyErr(API && j.day); }
      if (API && r.status === 401) throw new Error(inTg && tg.initData ? "Не удалось подтвердить вход через Telegram. Закрой Nomi и открой снова из чата с ботом." : "Распознавание фото работает в Telegram. Открой Nomi через бота @nomifit_bot.");
      throw busyErr();
    }
    if (API && PREM && j.left != null) { PREM.left = j.left; PREM.limit = j.limit; premRefresh(); }
    let data = j;
    if (!API) { const parts = (((j.candidates || [])[0] || {}).content || {}).parts || []; try { data = JSON.parse(parts.map((p) => p.text || "").join("").replace(/^```json|```$/g, "").trim()); } catch (e) { throw new Error("Не удалось разобрать ответ. Попробуй ещё раз."); } }
    return mapItems(data);
  }
  function mapItems(data) {
    return (data.items || []).filter((x) => x && x.name).map((x) => {
      const it = { n: String(x.name).slice(0, 60), cat: catOf(String(x.name), x.category), g: clamp(Math.round(+x.grams || 100), 1, 3000), k: Math.max(0, +x.kcal || 0), p: Math.max(0, +x.protein || 0), f: Math.max(0, +x.fat || 0), c: Math.max(0, +x.carbs || 0) };
      if (+x.pack > 0) it.pack = +x.pack; if (+x.serving > 0) it.serving = +x.serving;
      if (x.ok === true) it.ok = 1; else if (x.ok === false) it.ok = 0; // отметка Nomi AI: уместно ли советовать эту еду в подсказке
      if (x.sugar != null && isFinite(+x.sugar) && +x.sugar >= 0) it.sr = it.k > 0 ? Math.min(1, (+x.sugar * 4) / it.k) : 0; // доля калорий из добавленного сахара (у этикетки сахар на 100 г, k тоже)
      it.per = { k: (it.k / it.g) * 100, p: (it.p / it.g) * 100, f: (it.f / it.g) * 100, c: (it.c / it.g) * 100 };
      return it;
    });
  }
  // ---------- еда словами ----------
  // 2.1.429: простые описания («банан», «гречка 200 г», «2 яйца») считаются по своей базе tfood.js без нейросети: мгновенно и без лимита.
  // Если хоть что-то в описании не понято уверенно, описание уходит нейросети как раньше. С 2.1.430 у всех.
  function tfOn() {
    if (window.NOMI_TF != null) return !!window.NOMI_TF;
    return true; // 2.1.430: для всех (решение владельца 06.12)
  }
  let tfLoading = false;
  function tfLoad() { // база грузится один раз, когда открыто окно «Добавить еду», чтобы к «Посчитать» уже была на телефоне
    if (window.TFOOD || tfLoading || !tfOn()) return; tfLoading = true;
    const sc = document.createElement("script"); sc.src = "tfood.js?v=" + (window.NOMI_V || 0); sc.async = true; sc.onerror = () => (tfLoading = false); document.head.appendChild(sc);
  }
  function tfMatch(text) {
    if (!tfOn() || !window.TFOOD) return null;
    try { const m = window.TFOOD.match(text, I18N.LANG); return m && m.items.length ? m : null; } catch (e) { return null; }
  }
  function singleFoodItems(data) {
    const list = data?.items, x = Array.isArray(list) && list.length === 1 && list[0];
    const number = (v) => (typeof v === "number" || typeof v === "string" && v.trim() !== "") && Number.isFinite(+v);
    if (!x || typeof x.name !== "string" || !x.name.trim() || !number(x.grams) || +x.grams < 1 || +x.grams > 3000 ||
        !["kcal", "protein", "fat", "carbs"].every(k => number(x[k]) && +x[k] >= 0)) return [];
    // Reject obviously invalid density instead of applying invented totals.
    const g = +x.grams;
    if (+x.kcal > g * 10 || ["protein", "fat", "carbs"].some(k => +x[k] > g * 1.05)) return [];
    return mapItems(data);
  }
  async function recognizeText(text, single = false) {
    const map = single ? singleFoodItems : mapItems;
    const loc = tfMatch(text);
    if (loc) { stAdd("rec_xl"); return map(loc); }
    if (DEMO_ERR) { await new Promise((r) => setTimeout(r, 2000)); throw busyErr(DEMO_DAY); }
    if (!API) throw new Error("Описание словами работает в Telegram. Открой Nomi через бота @nomifit_bot.");
    const ctrl = new AbortController(), to = setTimeout(() => ctrl.abort(), 70000);
    let r;
    try { r = await recFetch("x", API.replace(/\/$/, "") + "/recognize", { method: "POST", headers: { "Content-Type": "application/json", "X-Init-Data": (inTg && tg.initData) || "" }, body: JSON.stringify({ text, lang: I18N.LANG }), signal: ctrl.signal }); }
    catch (e) { throw new Error(e.name === "AbortError" ? "Слишком долго нет ответа. Проверь интернет и попробуй ещё раз." : "Нет соединения. Проверь интернет и попробуй ещё раз."); }
    finally { clearTimeout(to); }
    const j = await r.json().catch(() => ({}));
    if (!r.ok) {
      if (j.error === "text_too_long") throw new Error("Описание слишком длинное. Разбей его на части, чтобы ничего не потерялось.");
      if (r.status === 429 && j.error === "text_limit") { const e = new Error("Завтра снова можно описывать еду словами, а сейчас добавь блюдо вручную."); e.lim = 1; throw e; }
      if (r.status === 401) throw new Error(inTg && tg.initData ? "Не удалось подтвердить вход через Telegram. Закрой Nomi и открой снова из чата с ботом." : "Описание словами работает в Telegram. Открой Nomi через бота @nomifit_bot.");
      throw busyErr(r.status === 429 && j.day);
    }
    return map(j);
  }
  const voiceSession = () => !!API && inTg && !DEMO && !!tg.initData;
  const hasVoicePlus = () => voiceSession() && !!PREM?.premium && (!PREM.until || PREM.until > Date.now() || !!PREM.owner);
  // Русская диктовка. Модуль можно загрузить заранее, но микрофон включается только по тапу.
  const voiceSupported = () => voiceSession() && I18N.LANG === "ru"
    && !!(window.AudioContext || window.webkitAudioContext) && !!window.AudioWorkletNode
    && !!navigator.mediaDevices?.getUserMedia;
  let voiceModule;
  const prepareVoice = () => voiceModule ||= import("./voice.js?v=" + (window.NOMI_V || 0));
  function refreshVoicePlus() {
    const supported = voiceSupported(), plus = hasVoicePlus();
    if (supported && plus) prepareVoice().catch(() => {});
    const ta = $("#t-in"), box = ta?.closest(".tx-box");
    if (!box) return;
    const enabled = supported && plus, existing = box.querySelector(".nv-trial");
    ta.maxLength = plus ? 3000 : 500;
    if (!enabled) {
      if (existing) {
        existing.cancelVoice?.();
        existing.remove();
        if (box.nextElementSibling?.classList.contains("nv-note")) box.nextElementSibling.remove();
      }
      return;
    }
    if (existing) return;
    box.insertAdjacentHTML("beforeend", `<div class="nv-row nv-trial">
          <button type="button" class="nv-btn" disabled aria-label="Сказать голосом"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="3" width="6" height="12" rx="3"/><path d="M6 11a6 6 0 0 0 12 0m-6 6v4m-3 0h6"/></svg></button>
          <div class="nv-copy"><div class="nv-head"><span role="status">Сказать голосом</span></div></div>
        </div>`);
    const row = box.querySelector(".nv-trial");
    const stillHere = () => sheetOpen && add.tab === "text" && $("#t-in") === ta && row.isConnected;
    prepareVoice().then(({ mountVoice }) => {
      if (!stillHere()) return;
      row.cancelVoice = mountVoice(ta, {
        tr, sheet: $("#sheet"),
        onStop: () => haptic("light"),
        async transcribe(body, signal) {
          const send = (bytes, mime) => fetch(API.replace(/\/$/, "") + "/voice/transcribe", {
            method: "POST", signal, headers: { "Content-Type": mime, "X-Init-Data": tg.initData }, body: bytes,
          });
          let zip = null;
          if (body.byteLength >= 48000 && typeof CompressionStream === "function") {
            try {
              const packed = await new Response(new Blob([body]).stream().pipeThrough(new CompressionStream("gzip"))).arrayBuffer();
              if (packed.byteLength < body.byteLength * .92) zip = packed;
            } catch { /* Legacy WebView keeps the exact same raw WAV path. */ }
          }
          let r = zip ? await send(zip, "application/gzip") : await send(body, "audio/wav");
          // During a rolling deployment an old Worker rejects the MIME before saving quota or calling a provider.
          if (zip && r.status === 415) r = await send(body, "audio/wav");
          const data = await r.json().catch(() => ({}));
          if (data.error === "voice_plus") void loadMe();
          if (!r.ok || typeof data.text !== "string") throw new Error(data.error || "voice_unavailable");
          return data.text;
        },
        onLock(locked) {
          if (!stillHere()) return;
          if (locked) $$("#sh-foot #p-re, #sh-foot #r-add").forEach((x) => { x.disabled = true; });
          else renderFoot();
        },
        onText() { if (stillHere()) ta.dispatchEvent(new Event("input", { bubbles: true })); },
      });
    }).catch(() => {
      if (!stillHere()) return;
      const status = row.querySelector("[role=status]");
      if (status) status.textContent = tr("Диктовка временно недоступна. Можешь ввести текст вручную.");
    });
  }
  function renderText() {
    const b = $("#a-body");
    b.innerHTML = `${addDraftDateHTML()}<div class="hint-box tx-box">
        <label for="t-in">Что ты съел${gx("", "а")}</label>
        <textarea id="t-in" rows="3" enterkeyhint="enter" maxlength="${hasVoicePlus() ? 3000 : 500}" placeholder="Например: гречка 200 г, куриная грудка 150 г, 2 яйца, кофе с молоком">${esc(add.txt)}</textarea>
        <span class="hb-note">Пиши вес или количество, если знаешь: так точнее</span>
      </div>
      <div id="p-res"></div>`;
    const ta = $("#t-in"), grow = () => { ta.style.height = "auto"; ta.style.height = Math.min(180, ta.scrollHeight) + "px"; };
    ta.oninput = () => { add.txt = ta.value; grow(); renderFoot(); };
    refreshVoicePlus();
    if (!PREM && premUse()) loadMe();
    raf2(grow);
    if (add.done) renderResults(); else { renderFoot(); if (!add.txt && !(voiceSupported() && hasVoicePlus())) setTimeout(() => { if (add.tab === "text" && $("#t-in") === ta && !(voiceSupported() && hasVoicePlus()) && document.activeElement !== ta) ta.focus(); }, 380); }
  }
  async function analyzeText() {
    const text = add.txt.trim(); if (text.length < 2 || $(".nv-row[data-mode]:not([data-mode='idle'])")) return;
    if (text.replace(/\s+/g, " ").length > (hasVoicePlus() ? 3000 : 500)) {
      toast("Описание слишком длинное. Разбей его на части, чтобы ничего не потерялось.");
      return;
    }
    const my = ++anReq, ta = $("#t-in");
    add.draftId = null;
    if (document.activeElement && document.activeElement.blur) document.activeElement.blur(); 
    if (ta) ta.readOnly = true; haptic("light");
    // окно могли закрыть или уйти на другую вкладку, пока шёл расчёт: тогда ответ просто не показываем
    const alive = () => my === anReq && sheetOpen && add.tab === "text" && !!$("#p-res");
    const spin = `<button class="btn" disabled><span class="spin"></span>Считаю КБЖУ</button>`;
    $("#p-res").innerHTML = ""; sheetFoot(spin);
    try {
      const items = await recognizeText(text);
      if (!alive()) return;
      add.items = items; add.done = true; add.cleared = false; add.lastTxt = text; closeGuard(true); haptic(items.length ? "ok" : "err");
      if (items.length) addDraftSave(add, true);
      renderResults();
    } catch (err) {
      if (!alive()) return;
      haptic("err");
      const plusOffer = err.lim && premUse() && PREM && !PREM.premium && PREM.ready;
      const day = err.day && !(PREM && PREM.premium), dayPlus = day && premUse() && PREM && PREM.ready && !PREM.premium; // 2.1.445
      const msg = day ? dayMsg() : err.busy ? "Распознавание сейчас перегружено. Попробуй ещё раз через минуту или введи блюдо вручную." : plusOffer ? "Завтра снова можно описывать еду словами. С Nomi Plus лимиты намного больше, а сейчас можно добавить блюдо вручную." : err.message;
      $("#p-res").innerHTML = day ? dayCard(dayPlus) : `<div class="alert"><span class="ins-ic t-pro">${icon("info")}</span><div><b>${err.lim ? "Лимит на сегодня исчерпан" : "Не получилось посчитать"}</b>${esc(msg)}<div class="btn-row al">${err.lim ? (plusOffer ? `<button class="btn sm" id="er-plus">Получить Plus</button>` : "") : `<button class="btn sm" id="er-r">${icon("refresh")}Ещё раз</button>`}<button class="btn sm ghost" id="er-s">Ввести вручную</button></div></div></div>`;
      if ($("#er-r")) $("#er-r").onclick = analyzeText; if ($("#er-plus")) $("#er-plus").onclick = () => premiumSheet();
      $("#er-s").onclick = () => { add.tab = "manual"; add.items = []; add.done = false; renderAdd(1); };
      sheetFoot("");
    } finally { if (my === anReq && $("#t-in")) $("#t-in").readOnly = false; }
  }
  function renderFoot() {
    const tx = add.tab === "text", run = tx ? analyzeText : analyze;
    const restoredPhoto = !tx && add.restored && !add.photo;
    if (!tx && add.photoFallback) { photoToTextFoot(); return; }
    const changed = tx ? add.txt.trim() && add.txt.trim() !== add.lastTxt.trim() : !restoredPhoto && (add.hint || "").trim() && add.hint.trim() !== (add.lastHint || "").trim();
    const sum = add.items.reduce((a, x) => a + x.k, 0);
    if (restoredPhoto && !add.items.length) { sheetFoot(""); return; }
    if (tx && !add.done) { sheetFoot(`<button class="btn" id="p-re" ${add.txt.trim().length < 2 ? "disabled" : ""}>Посчитать</button>`); $("#p-re").onclick = run; return; }
    if (!add.items.length) { sheetFoot(`<button class="btn" id="p-re">${icon("refresh")}${changed || tx ? "Пересчитать" : "Распознать ещё раз"}</button>`); if ($("#p-re")) $("#p-re").onclick = run; return; }
    sheetFoot(changed ? `<div class="btn-row" style="margin:0"><button class="btn ghost" id="p-re">${icon("refresh")}Пересчитать</button><button class="btn" id="r-add">Добавить · ${fmt(sum)}</button></div>` : `<button class="btn" id="r-add">Добавить ${add.items.length} ${plural(add.items.length, "позицию", "позиции", "позиций")} · ${fmt(sum)} ккал</button>`);
    $("#r-add").onclick = commitPhoto; if ($("#p-re")) $("#p-re").onclick = () => { if (add.recT) { stAdd("rec_re"); add.recT = 0; } run(); };
  }
  function addBlank() {
    add.photoFallback = false;
    haptic("light");
    const i = add.items.length;
    add.items.push({ n: "", g: 100, k: 0, p: 0, f: 0, c: 0, per: { k: 0, p: 0, f: 0, c: 0 } });
    renderResults();
    const pen = $(`[data-edit="${i}"]`), n = $(`[data-name="${i}"]`);
    setTimeout(() => {
      if (!sheetOpen || !pen?.isConnected || !n?.isConnected) return;
      n.placeholder = tr("Название"); pen.click();
    }, 60);
  }
  // подпись результата нейросети: при «Добавить» сравниваем, правил ли человек граммы, КБЖУ или названия
  const recSig = (items) => JSON.stringify(items.map((x) => [x.n, Math.round(x.g || 0), Math.round(x.k || 0)]));
  function foodFixText() {
    const strings = {
      ru: { edit:"Поправить блюдо", loading:"Считаю…", grams:"г", failed:"Не удалось распознать блюдо. Уточни название или введи КБЖУ вручную.", manual:"Распознавание сейчас недоступно. Можно ввести КБЖУ вручную." },
      en: { edit:"Edit dish", loading:"Calculating…", grams:"g", failed:"Couldn’t recognize this dish. Try a clearer name or enter nutrition manually.", manual:"Recognition is unavailable right now. You can enter nutrition manually." },
      kk: { edit:"Тағамды түзету", loading:"Есептеліп жатыр…", grams:"г", failed:"Тағам танылмады. Атауын нақтыла немесе тағамдық мәнін қолмен енгіз.", manual:"Тану қазір қолжетімсіз. Тағамдық мәнін қолмен енгізуге болады." },
      uz: { edit:"Taomni tahrirlash", loading:"Hisoblanmoqda…", grams:"g", failed:"Taom aniqlanmadi. Nomini aniqlashtir yoki ozuqaviy qiymatni qo‘lda kirit.", manual:"Aniqlash hozir ishlamayapti. Ozuqaviy qiymatni qo‘lda kiritish mumkin." }
    };
    return strings[I18N.LANG] || strings.ru;
  }
  function foodEstimateNote(text) {
    const notes = {
      ru: ["Без указанного веса берём обычную порцию. Её можно уточнить.", "Порции оценены по фото. Если знаешь вес точнее, поправь граммы."],
      en: ["If no weight was given, we used a typical portion. You can adjust it.", "Portions are estimated from the photo. Adjust the grams if you know the weight."],
      kk: ["Салмағы көрсетілмесе, әдеттегі порция алынады. Оны нақтылауға болады.", "Порциялар сурет бойынша бағаланды. Салмағын білсең, грамын түзет."],
      uz: ["Vazn ko‘rsatilmasa, odatiy porsiya olinadi. Uni aniqlashtirish mumkin.", "Porsiyalar surat asosida baholandi. Vaznini bilsang, grammni tuzat."]
    };
    return (notes[I18N.LANG] || notes.ru)[text ? 0 : 1];
  }
  function renderResults() {
    const box = $("#p-res"); 
    if (add.items.length && !add.recT && !add.restored) { add.recT = add.tab === "text" ? "x" : "p"; add.recO = recSig(add.items); stAdd("rec_" + add.recT); }
    if (!add.items.length) {
      box.innerHTML = add.restored && add.tab === "photo" && !add.photo
        ? `<p class="note" data-notr>${addDraftWords().empty}</p><button class="res-addi" id="r-more">${icon("plus")}Добавить блюдо вручную</button>`
        : add.tab === "text" && !add.cleared ? `<div class="alert"><span class="ins-ic t-n">${icon("info")}</span><div><b>Не нашёл еды в описании</b>Напиши, что и сколько было, например: плов 300 г, чай с сахаром.<div class="btn-row al"><button class="btn sm ghost" id="r-more">${icon("plus")}Добавить вручную</button></div></div></div>` : `<div class="alert"><span class="ins-ic t-n">${icon("info")}</span><div><b>${add.cleared ? "Список пуст" : "Еды на фото не видно"}</b>${add.cleared ? (add.tab === "text" ? "Добавь блюдо вручную или посчитай описание ещё раз." : "Добавь блюдо вручную или распознай фото ещё раз.") : "Опиши блюдо в поле выше и распознай снова или сними ближе при хорошем свете."}</div></div><button class="res-addi" id="r-more">${icon("plus")}Добавить блюдо вручную</button>`;
      $("#r-more").onclick = addBlank;
      if (add.tab === "photo" && add.photoFallback && !add.cleared) {
        const manual = $("#r-more");
        manual.insertAdjacentHTML("beforebegin", `<button class="res-addi" id="p-re">${icon("refresh")}Распознать ещё раз</button>`);
        $("#p-re").onclick = analyze;
      }
      if (add.cleared) addDraftSave(add);
      renderFoot(); return;
    }
    box.innerHTML = `<div class="subh">${add.tab === "text" ? "Посчитано" : "Распознано"}</div>` + add.items.map((x, i) => `<div class="res-item" style="animation-delay:${i * 0.06}s">
        <div class="res-top"><textarea rows="1" data-name="${i}" aria-label="Название" enterkeyhint="done" readonly>${esc(x.n)}</textarea><button class="food-macro-pen" type="button" data-edit="${i}" aria-label="${foodFixText().edit}" aria-expanded="false">${icon("edit")}</button><button class="del" data-del="${i}" aria-label="Убрать">${icon("x")}</button></div>
        ${foodMacroFields(k => `data-mv="${i}:${k}"`, { id: "re-" + i, placeholders: add.tab === "text" })}
        <div class="food-fix-slot" data-fix="${i}" inert><div class="food-fix-motion"><div class="food-fix-body">
          <button type="button" data-fix-go>${icon("refresh")}<span>Пересчитать</span></button><p data-fix-error hidden role="status"></p>
        </div></div></div>
        <div class="res-bot"><span class="muted">Порция</span>${stepperHTML("g" + i, x.g, "г", 10)}</div>
      </div>`).join("") + `<button class="res-addi" id="r-more">${icon("plus")}Добавить то, чего нет в списке</button>
      <div class="res-meal">${mealLine("rs-meal", add.meal)}</div>
      <div class="res-sum"><span class="muted">Итого</span><b><span class="num" id="r-sum">0</span> <span class="muted" style="font-size:15px">ккал</span></b></div>
      <p class="note" data-notr style="padding-top:4px">${foodEstimateNote(add.tab === "text")}</p>`;
    const upd = () => {
      let sum = 0;
      add.items.forEach((x, i) => {
        const v = scaleFood(x.per, x.g);
        Object.assign(x, { k: v.k, p: v.p, f: v.f, c: v.c });
        const macros = $("#re-" + i, box);
        if (macros) syncFoodMacros(macros, v);
        sum += v.k;
      });
      $("#r-sum").textContent = fmt(sum);
      addDraftSave(add); renderFoot();
    };
    const lim = {}; add.items.forEach((x, i) => (lim["g" + i] = [5, 3000]));
    const proxy = new Proxy({}, { get: (_, k) => add.items[+String(k).slice(1)].g, set: (_, k, v) => { add.items[+String(k).slice(1)].g = v; return true; } });
    bindSteppers(box, proxy, lim, upd, { touchTapOnly: true });
    // Правка одной карточки не запускает сеть автоматически и не меняет остальные блюда.
    const session = add;
    const fitName = (inp) => { inp.style.height = "auto"; inp.style.height = inp.scrollHeight + "px"; };
    $$("[data-name]", box).forEach(name => {
      const i = +name.dataset.name, item = session.items[i], fields = $("#re-" + i, box);
      const pen = $(`[data-edit="${i}"]`, box), slot = $(`[data-fix="${i}"]`, box);
      const button = $("[data-fix-go]", slot), caption = $("span", button), error = $("[data-fix-error]", slot);
      if (item.nameForCalc == null) item.nameForCalc = item.n;
      const normalized = v => v.trim().replace(/\s+/g, " ").toLowerCase();
      let open = false, revision = 0, busy = false;
      const sync = () => {
        const q = normalized(name.value);
        const show = open && q.length >= 2 && q !== normalized(item.nameForCalc);
        slot.inert = !show; slot.classList.toggle("shown", show); button.disabled = !show || busy;
        caption.textContent = busy ? foodFixText().loading : tr("Пересчитать");
      };
      const invalidate = () => { revision++; error.hidden = true; sync(); };
      fitName(name); requestAnimationFrame(() => { if (name.isConnected) fitName(name); });
      name.oninput = () => {
        name.value = name.value.replace(/\n/g, " ").slice(0, 160);
        item.n = name.value.trim(); item.cat = undefined; item.ok = undefined;
        fitName(name); invalidate(); addDraftSave(session);
      };
      name.onkeydown = e => { if (e.key === "Enter") { e.preventDefault(); name.blur(); } };
      pen.onclick = () => {
        haptic("sel"); open = !open; toggleFoodMacros(fields, open);
        pen.classList.toggle("on", open); pen.setAttribute("aria-expanded", String(open));
        name.readOnly = !open;
        if (open) focusFoodNameAtEnd(name);
        else if (document.activeElement === name) name.blur();
        invalidate();
      };
      $$("input[data-mv]", fields).forEach(inp => {
        if (session.tab === "text") inp.onblur = () => { if (inp.value === "") inp.value = "0"; };
        inp.oninput = () => {
          const k = inp.dataset.foodMacro;
          item.per[k] = (foodNumber(inp.value) / item.g) * 100;
          invalidate(); upd();
        };
      });
      button.onclick = async () => {
        if (busy || !open || button.disabled) return;
        const request = revision, grams = item.g, title = item.n, snapshot = JSON.stringify(item.per);
        busy = true; error.hidden = true; name.blur(); sync(); haptic("light");
        const alive = () => sheetOpen && add === session && session.items.includes(item) && slot.isConnected;
        try {
          const [next] = await recognizeText(title + " " + grams + " " + foodFixText().grams, true);
          if (!alive() || request !== revision || item.g !== grams || item.n !== title || JSON.stringify(item.per) !== snapshot) return;
          if (!next) { error.textContent = foodFixText().failed; error.hidden = false; return; }
          ["cat","ok","sr","pack","serving"].forEach(k => delete item[k]);
          Object.assign(item, next, { g: grams, nameForCalc: next.n });
          name.value = item.n; fitName(name); haptic("ok"); upd();
        } catch (e) {
          if (alive() && request === revision && item.g === grams && item.n === title && JSON.stringify(item.per) === snapshot) {
            error.textContent = e?.lim || e?.day ? foodFixText().manual : foodFixText().failed; error.hidden = false;
          }
        } finally { busy = false; if (alive()) sync(); }
      };
    });
    $("#r-more").onclick = addBlank;
    bindMealLine("rs-meal", (v) => { add.meal = v; addDraftSave(add); renderFoot(); });
    $$("[data-del]", box).forEach((b) => (b.onclick = () => {
      const i = +b.dataset.del, card = b.closest(".res-item");
      card.style.transition = "opacity .25s, transform .35s var(--ease-out)"; card.style.opacity = "0"; card.style.transform = "scale(.96)"; haptic("light");
      b.disabled = true;
      const item = session.items[i];
      setTimeout(() => {
        if (!sheetOpen || add !== session || !box.isConnected) return;
        const j = session.items.indexOf(item); if (j < 0) return;
        session.items.splice(j, 1); if (!session.items.length) session.cleared = true; renderResults();
      }, 240);
    }));
    upd();
  }
  function commitPhoto() { if (add.recT) { stAdd(recSig(add.items) === add.recO ? "rec_ok" : "rec_edit"); add.recT = 0; } const arr = add.items.filter((x) => x.k > 0 || x.n.trim()).map((x) => ({ n: x.n.trim() || "Блюдо", cat: x.cat || catOf(x.n.trim()), ok: x.ok, sr: x.sr, g: x.g, k: x.k, p: x.p, f: x.f, c: x.c, img: add.tab === "text" ? undefined : add.thumb, src: add.tab === "text" ? "text" : "photo" })); if (addEntries(arr, add.meal, add.day)) { addDraftCloseResult(add); afterAdd(arr.reduce((a, x) => a + x.k, 0), add.day); } }
  function afterAdd(k, day = selDay) {
    // Если день сменился в открытом окне, покажем дату, в которую действительно сохранили запись.
    if (selDay !== day) { selDay = day; weekAnchor = fromKey(day); }
    closeSheet(); haptic("ok"); if (cur !== "today") show("today"); else { renderWeek(); updateToday(); }
    const bump = streakBump; streakBump = 0;
    const gotFz = bump ? awardFreeze() : false;
    const ach = checkAch(), st = streakInfo(), g = gameStats();
    if (ach) celebrate(ach);
    else if (bump) {
      setTimeout(() => { toast(gotFz ? `Серия ${st.n} ${plural(st.n, "день", "дня", "дней")}. Получена заморозка` : `Серия: ${st.n} ${plural(st.n, "день", "дня", "дней")} подряд`, null, "bolt"); bumpStreak(); haptic("ok"); }, 450);
    } else toast(`Добавлено · ${fmt(k)} ккал`);
  }
  function bumpStreak(draw = true) {
    const sp = $("#t-streak"); if (!sp) return;
    sp.classList.remove("bump"); void sp.offsetWidth; sp.classList.add("bump");
    const g = $("svg", sp); // молния прорисовывается контуром и заливается
    if (g && draw && !reduced && !g.classList.contains("sbolt")) g.outerHTML = `<svg class="ia sbolt" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path class="dw" pathLength="1" style="fill:none" d="M13 3 5.5 13.5h6L10.5 21 18 10.5h-6z"/><path class="fl" style="--dl:.4s" fill="currentColor" d="M13 3 5.5 13.5h6L10.5 21 18 10.5h-6z"/></svg>`;
  }
  function celebrate(a) {
    S.game.unread = (S.game.unread || 0) + 1; save(); updBadge();
    const later = (f) => setTimeout(() => (stageBusy ? afterStage.push(f) : f()), 500); // после экрана этапа
    later(() => {
      haptic("ok"); bumpStreak(false); // при достижении молния только подпрыгивает, без перерисовки (иначе на миг пропадала)
      const old = $(".ach-ban"); if (old) old.remove();
      const el = document.createElement("button"); el.className = "ach-ban";
      el.innerHTML = `${achArt(a.id, a.ic, a.col, a.st || 1, "ab-aa")}<span class="ab-t"><em>${a.n > 1 ? `Новых достижений: ${a.n}` : "Новое достижение"}</em><b>${esc(a.t)}</b></span>${icon("right", "chev")}`;
      document.body.appendChild(el); raf2(() => el.classList.add("on"));
      const close = () => { el.classList.remove("on"); setTimeout(() => el.remove(), 500); };
      const t = setTimeout(close, 4200);
      el.onclick = () => { clearTimeout(t); close(); if (sheetOpen) closeSheet(); setTimeout(streakSheet, sheetOpen ? 300 : 0); };
    });
  }
  function updBadge() { const sp = $("#t-streak"); if (!sp) return; let b = $(".sbadge", sp); const n = (S.game && S.game.unread) || 0; if (!n) { if (b) b.remove(); return; } if (!b) { b = document.createElement("i"); b.className = "sbadge"; sp.appendChild(b); } b.textContent = n; }


  // ----- search -----
  const allFoods = () => S.my.concat(window.FOODS);
  const normS = (s) => s.toLowerCase().replace(/ё/g, "е").trim();
  function renderSearch() {
    $("#a-body").innerHTML = `<label class="search">${icon("search")}<input id="q" placeholder="Плов, гречка, творог" value="${esc(add.q)}" autocomplete="off" enterkeyhint="search"><button class="clr ${add.q ? "show" : ""}" id="q-clr" aria-label="Очистить">${icon("x")}</button></label><div class="flist" id="fl"></div>`;
    const q = $("#q");
    q.oninput = () => { add.q = q.value; $("#q-clr").classList.toggle("show", !!q.value); listFoods(); };
    $("#q-clr").onclick = () => { q.value = ""; add.q = ""; $("#q-clr").classList.remove("show"); listFoods(); q.focus(); };
    listFoods(); footBtn("");
  }
  function foodRow(f) { const v = scaleFood(f, f.g); return `<button class="fitem" data-n="${esc(f.n)}">${ficHTML(f)}<span class="ft"><b>${esc(f.n)}</b><span>${f.g} г · ${fmt(v.k)} ккал · Б ${r0(v.p)} Ж ${r0(v.f)} У ${r0(v.c)}</span></span><span class="plus">${icon("plus")}</span></button>`; }
  function listFoods() {
    const fl = $("#fl"), q = normS(add.q || "");
    let html = "";
    if (!q) {
      if (S.combos.length) html += `<div class="subh">Мои наборы</div>` + S.combos.map((c) => { const k = c.items.reduce((a, e) => a + e.k, 0); return `<button class="fitem" data-combo="${c.id}"><span class="fic t-cal">${icon("star")}</span><span class="ft"><b>${esc(c.n)}</b><span>${c.items.length} ${plural(c.items.length, "продукт", "продукта", "продуктов")} · ${fmt(k)} ккал</span></span><span class="plus">${icon("right")}</span></button>`; }).join("");
      const rec = S.recent.map((n) => allFoods().find((f) => f.n === n)).filter(Boolean);
      if (rec.length) html += `<div class="subh">Недавние</div>` + rec.slice(0, 6).map(foodRow).join("");
      if (S.my.length) html += `<div class="subh">Мои блюда</div>` + S.my.slice(0, 8).map(foodRow).join("");
      html += `<div class="subh">Популярное</div>` + window.FOODS.slice(0, 16).map(foodRow).join("");
    } else {
      const nm = (f) => (I18N.LANG === "ru" ? normS(f.n) : normS(tr(f.n)));
      const res = allFoods().filter((f) => nm(f).includes(q) || normS(f.n).includes(q) || (f.t || []).some((t) => normS(t).includes(q)));
      res.sort((a, b) => { const ia = nm(a).indexOf(q), ib = nm(b).indexOf(q); return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib); });
      html = res.length ? res.slice(0, 40).map(foodRow).join("") : `<div class="empty"><div class="em">${icon("search")}</div><b>Ничего не нашлось</b><p>Добавь блюдо вручную, его можно сохранить в «Мои блюда».</p><button class="btn sm" id="to-man">Ввести вручную</button></div>`;
    }
    fl.innerHTML = `<div class="stagger">${html}</div>`;
    $$(".stagger > *", fl).forEach((el, i) => (el.style.animationDelay = Math.min(i, 12) * 0.022 + "s"));
    $$(".fitem", fl).forEach((el) => (el.onclick = () => (el.dataset.combo ? (haptic("light"), comboSheet(el.dataset.combo)) : portion(allFoods().find((f) => f.n === el.dataset.n)))));
    if ($("#to-man")) $("#to-man").onclick = () => { add.tab = "manual"; add.man = { n: add.q, k: "", g: "", p: "", f: "", c: "", save: false }; renderAdd(0); };
  }
  // свои блюда можно удалить прямо из окна порции (с возможностью отменить)
  const poFoot = (f) => (S.my.includes(f) ? `<div class="btn-row" style="margin:0"><button class="btn ghost icon-btn" id="po-del" aria-label="Удалить из «Мои блюда»">${icon("trash")}</button><button class="btn" id="po-add">Добавить</button></div>` : `<button class="btn" id="po-add">Добавить</button>`);
  function bindPoDel(f) {
    const b = $("#po-del"); if (!b) return;
    b.onclick = () => {
      const i = S.my.indexOf(f); if (i < 0) return;
      S.my.splice(i, 1); save(); haptic("medium");
      toast("Блюдо удалено", () => { S.my.splice(i, 0, f); save(); if (sheetOpen && (add.tab === "home" || add.tab === "mine")) renderAdd(0); });
      renderAdd(-1);
    };
  }
  // ---------- штрихкод: камера сама читает EAN-13 / EAN-8 / UPC-A, данные из открытой базы Open Food Facts ----------
  // Нейросеть не нужна, лимит фото не тратится. Найденные продукты запоминаются на телефоне (второй раз без интернета).
  // Если продукта нет в базе, можно снять этикетку: её цифры переписывает нейросеть (это 1 фото из лимита), результат тоже запоминается.
  const BCK = KEY + ".bc";
  const bcAll = () => { try { return JSON.parse(localStorage.getItem(BCK) || "{}") || {}; } catch (e) { return {}; } };
  function bcSave(code, o) {
    const all = bcAll(); all[code] = Object.assign(all[code] || {}, o, { t: Date.now() });
    const keys = Object.keys(all); if (keys.length > 300) keys.sort((a, b) => (all[a].t || 0) - (all[b].t || 0)).slice(0, keys.length - 300).forEach((k) => delete all[k]);
    try { localStorage.setItem(BCK, JSON.stringify(all)); } catch (e) {}
  }
  const bcRemember = (code, o) => { if (bcAll()[code]) bcSave(code, o); };
  // --- чтение штрихкода из строки яркости ---
  const BC_L = ["3211", "2221", "2122", "1411", "1132", "1231", "1114", "1312", "1213", "3112"].map((x) => x.split("").map(Number));
  const BC_G = BC_L.map((w) => w.slice().reverse());
  const BC_PAR = ["LLLLLL", "LLGLGG", "LLGGLG", "LLGGGL", "LGLLGG", "LGGLLG", "LGGGLL", "LGLGLG", "LGLGGL", "LGGLGL"];
  function bcDigit(r, i, tabs) {
    const sum = r[i] + r[i + 1] + r[i + 2] + r[i + 3]; let best = null, b1 = 9, b2 = 9;
    for (const [tn, tab] of tabs) for (let d = 0; d < 10; d++) {
      let e = 0; for (let k = 0; k < 4; k++) e += Math.abs((r[i + k] * 7) / sum - tab[d][k]);
      if (e < b1) { b2 = b1; b1 = e; best = [d, tn]; } else if (e < b2) b2 = e;
    }
    return b1 < 1.6 && b2 - b1 > 0.25 ? best : null;
  }
  const bcCheck = (ds) => { const n = ds.length; let s = 0; for (let i = 0; i < n - 1; i++) s += ds[n - 2 - i] * (i % 2 ? 1 : 3); return (10 - (s % 10)) % 10 === ds[n - 1]; };
  // r: ширины чередующихся полос начиная с тёмной; i: индекс тёмной полосы, с которой может начаться код
  function bcAt(r, i) {
    const guard = (j, n) => { const m = (r[j] + r[j + 1] + r[j + 2]) / 3; for (let k = 0; k < n; k++) if (Math.abs(r[j + k] - m) > m * 0.7 + 1) return 0; return m; };
    // по краям штрихкода должно быть пустое поле: иначе это кусок другого, более длинного кода
    const quiet = (m, e) => i > 0 && r[i - 1] >= m * 4 && e < r.length && r[e] >= m * 4;
    if (i + 59 <= r.length) { // EAN-13 / UPC-A
      const m = guard(i, 3), m2 = guard(i + 27, 5), m3 = guard(i + 56, 3);
      if (m && m2 && m3 && Math.abs(m - m3) < Math.max(m, m3) * 0.8 && quiet((m + m3) / 2, i + 59)) {
        const ds = [], par = []; let ok = true;
        for (let d = 0; d < 6 && ok; d++) { const x = bcDigit(r, i + 3 + d * 4, [["L", BC_L], ["G", BC_G]]); if (!x) ok = false; else { ds.push(x[0]); par.push(x[1]); } }
        for (let d = 0; d < 6 && ok; d++) { const x = bcDigit(r, i + 32 + d * 4, [["L", BC_L]]); if (!x) ok = false; else ds.push(x[0]); }
        if (ok) { const first = BC_PAR.indexOf(par.join("")); if (first >= 0) { const all = [first].concat(ds); if (bcCheck(all)) return all.join(""); } }
      }
    }
    if (i + 43 <= r.length) { // EAN-8
      const m = guard(i, 3), m2 = guard(i + 19, 5), m3 = guard(i + 40, 3);
      if (m && m2 && m3 && quiet((m + m3) / 2, i + 43)) {
        const ds = []; let ok = true;
        for (let d = 0; d < 4 && ok; d++) { const x = bcDigit(r, i + 3 + d * 4, [["L", BC_L]]); if (!x) ok = false; else ds.push(x[0]); }
        for (let d = 0; d < 4 && ok; d++) { const x = bcDigit(r, i + 24 + d * 4, [["L", BC_L]]); if (!x) ok = false; else ds.push(x[0]); }
        if (ok && bcCheck(ds)) return ds.join("");
      }
    }
    return null;
  }
  // размытый кадр (телефон близко или не успел сфокусироваться): повышаем резкость и пробуем ещё раз
  function bcRow(g) {
    const c = bcRow1(g); if (c) return c;
    const n = g.length, s = new Float32Array(n);
    for (let i = 0; i < n; i++) { const a = g[Math.max(0, i - 2)], b = g[Math.max(0, i - 1)], d = g[Math.min(n - 1, i + 1)], e = g[Math.min(n - 1, i + 2)]; s[i] = g[i] * 2.6 - (a + b + d + e) * 0.4; }
    return bcRow1(s);
  }
  function bcRow1(g) {
    // порог по скользящему среднему: штрихкод читается и при неровном свете
    const n = g.length, w = Math.max(8, n >> 4), pre = new Float64Array(n + 1);
    for (let i = 0; i < n; i++) pre[i + 1] = pre[i] + g[i];
    let mn = 1e9, mx = -1e9; for (let i = 0; i < n; i++) { if (g[i] < mn) mn = g[i]; if (g[i] > mx) mx = g[i]; }
    if (mx - mn < 40) return null;
    const runs = []; let cur = -1, len = 0;
    for (let i = 0; i < n; i++) {
      const a = Math.max(0, i - w), b = Math.min(n, i + w + 1), t = Math.min((pre[b] - pre[a]) / (b - a), (mn + mx) / 2 + (mx - mn) * 0.25);
      const dark = g[i] < t - 2 ? 1 : 0;
      if (dark === cur) len++; else { if (cur >= 0) runs.push([cur, len]); cur = dark; len = 1; }
    }
    runs.push([cur, len]);
    const tryRuns = (rr) => { const r = rr.map((x) => x[1]); for (let j = 1; j + 43 <= r.length; j++) if (rr[j][0] === 1) { const c = bcAt(r, j); if (c) return c; } return null; };
    return tryRuns(runs) || tryRuns(runs.slice().reverse());
  }
  // строки через середину кадра (и наклонённые), код засчитывается после двух одинаковых прочтений
  function bcScan(img) {
    const { width: W, height: H, data } = img, rows = 15, seen = {};
    for (let k = 0; k < rows; k++) {
      const y0 = Math.round(H * (0.2 + (0.6 * k) / (rows - 1)));
      for (const tilt of [0, -0.08, 0.08]) {
        const g = new Float32Array(W);
        for (let x = 0; x < W; x++) { const y = Math.min(H - 1, Math.max(0, Math.round(y0 + (x - W / 2) * tilt))), o = (y * W + x) * 4; g[x] = data[o] * 0.3 + data[o + 1] * 0.59 + data[o + 2] * 0.11; }
        const c = bcRow(g); if (c) { seen[c] = (seen[c] || 0) + 1; if (seen[c] >= 2) return c; }
      }
    }
    return null;
  }
  // --- камера во вкладке «Штрихкод» ---
  let bcCam = null;
  function bcStop() { if (!bcCam) return; bcCam.stop = true; if (bcCam.stream) bcCam.stream.getTracks().forEach((t) => t.stop()); bcCam = null; }
  async function bcStart() {
    bcStop();
    const box = $("#bc-cam"); if (!box) return;
    const md = navigator.mediaDevices, me = (bcCam = { stop: false, stream: null, hits: {} });
    const fail = () => { if (me.stop) return; box.classList.add("off"); box.innerHTML = `<div class="bc-off">${icon("cam")}<b>Камера недоступна</b><span>Введи цифры под штрихкодом вручную</span></div>`; if ($("#bc-mb")) $("#bc-mb").click(); };
    if (!md || !md.getUserMedia) return fail();
    try { me.stream = await md.getUserMedia({ video: { facingMode: { ideal: "environment" }, width: { ideal: 1280 }, height: { ideal: 720 } }, audio: false }); }
    catch (e) { if (e && e.name === "NotAllowedError" && !me.stop) toast("Нет доступа к камере\nВключи её в профиле бота:\nРазрешения → Камера", null, "cam"); return fail(); }
    if (me.stop) { me.stream.getTracks().forEach((t) => t.stop()); return; }
    const v = $("video", box); if (!v) { bcStop(); return; }
    v.srcObject = me.stream; await v.play().catch(() => {});
    // как в основной камере: видео iPhone не показываем, кадры рисуем на холст во весь квадрат (без полос и прыжков);
    // пока первого кадра нет, крутится индикатор; нет кадров 2,5 с → видео напрямую
    { const cv = $(".bc-cv", box), vx = cv.getContext("2d");
      const fit = () => { const d = Math.min(2, window.devicePixelRatio || 1); cv.width = Math.round(box.clientWidth * d); cv.height = Math.round(box.clientHeight * d); };
      fit(); const ro = window.ResizeObserver ? new ResizeObserver(fit) : null; if (ro) ro.observe(box);
      const frame = () => {
        if (me.stop || bcCam !== me || box.classList.contains("raw")) { if (ro) ro.disconnect(); return; }
        const vw = v.videoWidth, vh = v.videoHeight;
        if (vw && vh && cv.width && cv.height) {
          const k = Math.max(cv.width / vw, cv.height / vh), sw = cv.width / k, sh = cv.height / k;
          vx.drawImage(v, (vw - sw) / 2, (vh - sh) / 2, sw, sh, 0, 0, cv.width, cv.height);
          if (!box.classList.contains("live")) box.classList.add("live");
        }
        if (v.requestVideoFrameCallback) v.requestVideoFrameCallback(frame); else requestAnimationFrame(frame);
      };
      frame();
      setTimeout(() => { if (!me.stop && bcCam === me && !box.classList.contains("live")) box.classList.add("raw", "live"); }, 2500);
    }
    // 2.1.352 (владелец): вспышка и в сканере штрихкода, как в основной камере: только если телефон её поддерживает
    try {
      const trk = me.stream.getVideoTracks()[0], caps = (trk && trk.getCapabilities && trk.getCapabilities()) || {};
      if (trk && (caps.torch || window.NOMI_TORCH)) {
        const fb = document.createElement("button"); let on = false;
        fb.className = "cam-g cam-fl bc-fl"; fb.setAttribute("aria-label", "Вспышка"); fb.innerHTML = icon("bolt");
        fb.onclick = async (ev) => {
          ev.stopPropagation(); haptic("light");
          if (!caps.torch) { toast("Вспышка на этом телефоне недоступна"); return; }
          try { await trk.applyConstraints({ advanced: [{ torch: !on }] }); on = !on; fb.classList.toggle("on", on); }
          catch (x) { toast("Не удалось включить вспышку"); }
        };
        box.appendChild(fb);
      }
    } catch (x) {}
    // Android умеет читать штрихкоды сам (BarcodeDetector), iPhone нет: там работает наш разбор кадра
    let det = null; try { if ("BarcodeDetector" in window) det = new window.BarcodeDetector({ formats: ["ean_13", "ean_8", "upc_a"] }); } catch (e) {}
    const c = document.createElement("canvas"), cx = c.getContext("2d", { willReadFrequently: true });
    const tick = async () => {
      if (me.stop || bcCam !== me) return;
      if (v.videoWidth) {
        let code = null;
        try {
          if (det) { const r = await det.detect(v); const x = r.find((b) => /^\d{8}$|^\d{12,13}$/.test(b.rawValue)); if (x) code = x.rawValue.length === 12 ? "0" + x.rawValue : x.rawValue; }
          else {
            // середина кадра (там рамка), уменьшенная до 720 точек по ширине
            const sw = v.videoWidth * 0.84, sh = v.videoHeight * 0.5, W = Math.min(720, Math.round(sw)), H = Math.round((W * sh) / sw);
            c.width = W; c.height = H; cx.drawImage(v, v.videoWidth * 0.08, v.videoHeight * 0.25, sw, sh, 0, 0, W, H);
            code = bcScan(cx.getImageData(0, 0, W, H));
          }
        } catch (e) {}
        const sk = add.bc; if (code && sk && sk.skip === code && Date.now() < sk.until) code = null;
        if (code && !me.stop) { me.stop = true; haptic("ok"); bcStop(); bcLookup(code); return; }
      }
      setTimeout(tick, det ? 180 : 120);
    };
    tick();
  }
  function renderBarcode() {
    const b = $("#a-body"), st = add.bc || (add.bc = { st: "scan" });
    if (st.st === "scan") {
      b.innerHTML = `<div class="bc-cam" id="bc-cam"><video playsinline autoplay muted></video><canvas class="bc-cv"></canvas><div class="bc-frame"></div><div class="bc-line"></div><div class="bc-tip"><span>Наведи камеру на штрихкод</span></div></div>
        <div class="bc-man collapse" id="bc-man"><div><label class="field"><span>Цифры под штрихкодом</span><input id="bc-in" inputmode="numeric" maxlength="14" placeholder="4600000000000" autocomplete="off"></label></div></div>
        <div class="bc-info"><span class="at-ic">${icon("info")}</span><div><b>Как сканировать</b>Наведи камеру на штрихкод на упаковке, он считается сам. Калории и БЖУ подставятся автоматически, фото из лимита не тратятся.</div></div>`;
      sheetFoot(`<button class="btn ghost" id="bc-mb">Ввести код вручную</button>`);
      const inp = $("#bc-in");
      const go = () => { const v = inp.value.replace(/\D/g, ""); if (!/^\d{8}$|^\d{12,14}$/.test(v)) { toast("Проверь цифры: обычно их 13 или 8"); return; } const code = v.length === 12 ? "0" + v : v.length === 14 && v[0] === "0" ? v.slice(1) : v; if (!bcCheck(code.split("").map(Number))) { toast("Проверь цифры: похоже, одна введена неверно"); return; } bcStop(); bcLookup(code); };
      $("#bc-mb").onclick = () => {
        if (!$("#bc-man").classList.contains("open")) { $("#bc-man").classList.add("open"); $("#bc-cam").classList.add("mini"); sheetFoot(`<button class="btn" id="bc-go">Найти</button>`); $("#bc-go").onclick = go; setTimeout(() => inp.focus(), 250); }
      };
      inp.oninput = () => { inp.value = inp.value.replace(/\D/g, ""); };
      inp.onkeydown = (e) => { if (e.key === "Enter") { e.preventDefault(); go(); } };
      bcStart();
      return;
    }
    if (st.st === "load") {
      b.innerHTML = `<div class="bc-nf"><span class="at-ic"><span class="spin"></span></span><b>Ищу продукт</b><span class="bc-code">${esc(bcFmt(st.code))}</span></div>`;
      sheetFoot(""); return;
    }
    const nf = st.st === "nf" || st.st === "nonut", err = st.st === "err";
    const title = err ? "Не удалось открыть базу" : st.st === "nonut" ? "В базе нет пищевой ценности" : "Продукта нет в базе";
    const txt = err ? "Проверь интернет и попробуй ещё раз или сними этикетку." : "Сфотографируй таблицу «Пищевая ценность» на упаковке, и нейросеть перенесёт калории и БЖУ.";
    b.innerHTML = `<div class="bc-nf"><span class="at-ic">${icon(err ? "refresh" : "search")}</span><b>${title}</b>${st.name ? `<span class="bc-name">${esc(st.name)}</span>` : ""}<p>${txt}</p><span class="bc-code">${esc(bcFmt(st.code))}</span></div>
      ${err ? `<button class="mrow" id="bc-retry"><span class="at-ic">${icon("refresh")}</span><span class="mr-t"><b>Попробовать ещё раз</b></span></button>` : ""}
      <button class="mrow" id="bc-again"><span class="at-ic">${icon("barcode")}</span><span class="mr-t"><b>Сканировать другой</b></span>${icon("right", "chev")}</button>
      <p class="bc-note">Фото этикетки расходует 1 фото из лимита</p>`;
    sheetFoot(`<div class="btn-row" style="margin:0"><button class="btn ghost" id="bc-hand">Вручную</button><button class="btn" id="bc-lab">${icon("cam")}Снять этикетку</button></div>`);
    $("#bc-hand").onclick = () => { add.tab = "manual"; if (st.name) add.man = Object.assign({ n: "", k: "", g: "", p: "", f: "", c: "", save: false }, add.man || {}, { n: st.name }); renderAdd(1); };
    $("#bc-lab").onclick = () => { add.label = st.code; add.labelName = st.name || ""; openCamera(); };
    $("#bc-again").onclick = () => { add.bc = { st: "scan" }; renderBarcode(); };
    if ($("#bc-retry")) $("#bc-retry").onclick = () => bcLookup(st.code);
    nf && haptic("err");
  }
  const bcFmt = (c) => (c.length === 13 ? c[0] + " " + c.slice(1, 7) + " " + c.slice(7) : c.length === 8 ? c.slice(0, 4) + " " + c.slice(4) : c);
  const bcFood = (code, o) => ({ n: o.n, cat: o.cat || catOf(o.n), sr: o.sr, g: (o.gu && o.g) || (o.pk && o.pk <= 350 ? o.pk : 0) || o.sv || 100, k: o.k, p: o.p, f: o.f, c: o.c, sv: o.sv || 0, pk: o.pk || 0, bc: code, bcl: o.src === "label" });
  function bcShow(code, o) {
    const f = bcFood(code, o);
    addDraftSave(add, true, { food: f, grams: f.g });
    const back = () => {
      addDraftCloseResult(add); closeGuard(false);
      add.tab = "barcode"; add.bc = { st: "scan", skip: code, until: Date.now() + 2500 }; renderAdd(-1);
    };
    portion(f, back, undefined, add);
  }
  const num0 = (x) => { const v = typeof x === "string" ? parseFloat(x.replace(",", ".")) : +x; return isFinite(v) && v >= 0 ? v : null; };
  // вес из текста на упаковке: «270 g», «270г», «0,33 л», «2 x 135 g», «1 kg» → граммы (мл считаем как граммы)
  function qtyOf(t) {
    t = String(t || "").toLowerCase().replace(/,/g, ".");
    const U = { g: 1, gr: 1, "г": 1, "гр": 1, kg: 1000, "кг": 1000, ml: 1, "мл": 1, cl: 10, l: 1000, "л": 1000, litre: 1000, liter: 1000, "литр": 1000, "литра": 1000, "литров": 1000 };
    const u = "(kg|кг|gr|гр|g|г|ml|мл|cl|litre|liter|l|литров|литра|литр|л)(?![a-zа-я])";
    let m = t.match(new RegExp("(\\d+(?:\\.\\d+)?)\\s*[x×х*]\\s*(\\d+(?:\\.\\d+)?)\\s*" + u));
    if (m) return +m[1] * +m[2] * U[m[3]];
    m = t.match(new RegExp("(\\d+(?:\\.\\d+)?)\\s*" + u));
    return m ? +m[1] * U[m[2]] : null;
  }
  async function bcLookup(code) {
    const cached = bcAll()[code];
    if (cached && cached.k != null && (cached.src !== "off" || cached.v >= 3)) { if (sheetOpen && add.tab === "barcode") bcShow(code, cached); return; }
    add.bc = { st: "load", code }; if (add.tab !== "barcode") return; renderBarcode();
    const my = ++anReq, alive = () => my === anReq && sheetOpen && add.tab === "barcode";
    const L = I18N.LANG || "ru";
    let st = "err", name = "";
    try {
      const ctrl = new AbortController(), to = setTimeout(() => ctrl.abort(), 9000);
      const r = await fetch(`https://world.openfoodfacts.org/api/v2/product/${code}.json?fields=product_name,product_name_${L},product_name_en,product_name_ru,generic_name,brands,nutriments,product_quantity,quantity,serving_quantity,serving_size`, { signal: ctrl.signal });
      clearTimeout(to);
      if (r.ok || r.status === 404) {
        const j = await r.json().catch(() => null);
        const p = j && j.status === 1 && j.product;
        if (!p) st = "nf";
        else {
          name = String(p["product_name_" + L] || p.product_name || p.product_name_en || p.product_name_ru || p.generic_name || "").trim().slice(0, 60);
          const n = p.nutriments || {};
          const pk = num0(p.product_quantity) || qtyOf(p.quantity), sv = num0(p.serving_quantity) || qtyOf(p.serving_size);
          // обычно значения на 100 г; у части товаров (часто американских) только на порцию: пересчитываем на 100 г
          const per = n["energy-kcal_100g"] != null || n["energy-kj_100g"] != null || n.energy_100g != null || !(sv > 0) ? "_100g" : "_serving", m = per === "_100g" ? 1 : 100 / sv;
          const v0 = (key) => { const x = num0(n[key + per]); return x == null ? null : x * m; };
          let k = v0("energy-kcal"); if (k == null && v0("energy-kj") != null) k = v0("energy-kj") / 4.184; if (k == null && v0("energy") != null) k = v0("energy") / 4.184;
          const pr = v0("proteins"), f = v0("fat"), c = v0("carbohydrates"), sg = v0("sugars");
          if (k == null || k > 950 || (pr == null && f == null && c == null)) st = "nonut";
          else {
            const o = { n: name || "Продукт", k: Math.round(k), p: Math.round((pr || 0) * 10) / 10, f: Math.round((f || 0) * 10) / 10, c: Math.round((c || 0) * 10) / 10, pk: pk && pk >= 5 && pk <= 5000 ? Math.round(pk) : 0, sv: sv && sv >= 5 && sv <= 2000 ? Math.round(sv) : 0, src: "off", v: 3 };
            if (sg != null && k > 0) o.sr = Math.round(Math.min(1, (sg * 4) / k) * 1000) / 1000; // сахар из базы: сладкое по сахару, а не по названию
            bcSave(code, o);
            if (alive()) bcShow(code, o);
            return;
          }
        }
      }
    } catch (e) { st = "err"; }
    if (!alive()) return;
    if (st === "err" && cached && cached.k != null) { bcShow(code, cached); return; } // нет сети, но продукт уже есть в памяти
    add.bc = { st, code, name }; renderBarcode();
  }
  // этикетка распознана: цифры на 100 г запоминаем под этим штрихкодом и открываем порцию
  function labelDone(items) {
    const code = add.label, x = items && items[0];
    if (!x || !(x.k >= 0)) {
      $("#p-res").innerHTML = `<div class="alert"><span class="ins-ic t-pro">${icon("info")}</span><div><b>Не получилось прочитать этикетку</b>Сними таблицу «Пищевая ценность» ближе и ровнее, чтобы цифры были чёткими.<div class="btn-row al"><button class="btn sm" id="lb-re">${icon("cam")}Снять ещё раз</button><button class="btn sm ghost" id="lb-man">Вручную</button></div></div></div>`;
      $("#lb-re").onclick = () => openCamera();
      $("#lb-man").onclick = () => { add.label = null; add.photo = null; add.tab = "manual"; renderAdd(1); };
      sheetFoot(""); return;
    }
    const k100 = x.g > 0 && Math.abs(x.g - 100) > 1 ? 100 / x.g : 1; // на случай, если модель вернула не на 100 г
    const o = { n: (add.labelName || x.n || "Продукт").slice(0, 60), cat: x.cat, k: Math.round(x.k * k100), p: Math.round(x.p * k100 * 10) / 10, f: Math.round(x.f * k100 * 10) / 10, c: Math.round(x.c * k100 * 10) / 10,
      pk: x.pack >= 5 && x.pack <= 5000 ? Math.round(x.pack) : 0, sv: x.serving >= 5 && x.serving <= 2000 ? Math.round(x.serving) : 0, src: "label" };
    if (x.sr != null) o.sr = x.sr;
    bcSave(code, o);
    add.label = null; add.photo = null; add.items = []; add.done = false; add.tab = "barcode";
    bcShow(code, o);
  }

  function portion(f, backFn, g0, draftSession) {
    if (!f) return; haptic("light");
    if (!f.g) return portionQ(f, backFn);
    const st = { g: g0 || f.g };
    const body = `${draftSession ? addDraftDateHTML() : ""}<div class="portion">
      <div class="pn">${ficHTML(f)}<div style="min-width:0;flex:1">${f.bc || S.my.includes(f) ? `<label class="pe-wrap"><input class="pe-name" id="po-n" value="${esc(f.n)}" maxlength="60" aria-label="Название" enterkeyhint="done">${icon("edit", "pe-ed")}</label>` : `<b>${esc(f.n)}</b>`}${f.bc ? `<span class="bc-src">${icon("barcode")}<span class="bc-t">${f.bcl ? "Перенесено с этикетки" : "Найдено по штрихкоду"}</span></span>` : ""}<span>${fmt(f.k)} ккал на 100 г</span></div></div>
      <div class="kbig"><span class="num" id="po-k">0</span><span class="u">ккал</span></div>
      <div class="macros" id="po-m"></div>
      <div class="prow-ln"><span>Порция</span>${stepperHTML("g", st.g, "г", 10)}</div>
      <input type="range" id="po-r" min="5" max="${Math.min(3000, Math.max(600, f.g * 3, f.pk || 0))}" step="5" value="${st.g}">
      <div class="presets${f.bc ? " bc-pre" : " p3"}"${f.bc && bcPresets(f).length < 2 ? " hidden" : ""}>${(f.bc ? bcPresets(f) : [[`<span class="hf">½</span>порции`, 0.5], ["Порция", 1], [`${icon("x", "mx")}1,5`, 1.5]]).map(([l, m]) => `<button class="fchip" data-pm="${m}">${l}</button>`).join("")}</div>
    </div>
    ${mealLine("po-meal", add.meal)}`;
    const back = backFn || (() => renderAdd(-1));
    const title = draftSession?.restored ? addDraftWords().title : "Порция";
    if (sheetOpen) setSheet(title, body, poFoot(f), back, 1); else openSheet(title, body, poFoot(f), { back }); // название уже крупно в карточке, в заголовке не повторяем
    bindPoDel(f);
    const draftUpdate = () => { if (draftSession) addDraftSave(draftSession, false, { food: f, grams: st.g }); };
    let first = true;
    const upd = () => {
      const v = scaleFood(f, st.g);
      if (first) { countUp($("#po-k"), r0(v.k), { from: 0, dur: 600 }); first = false; } else { $("#po-k")._cu = null; $("#po-k").textContent = fmt(v.k); }
      $("#po-m").innerHTML = macroTags(v, true, true);
      const r = $("#po-r"); r.value = st.g; setRangeFill(r);
      $$("[data-pm]").forEach((b) => b.classList.toggle("on", Math.round(f.g * +b.dataset.pm) === st.g));
      $("#po-add").textContent = `Добавить · ${fmt(v.k)} ккал`; draftUpdate();
    };
    bindSteppers($("#sh-body"), st, { g: [5, 3000] }, upd, { touchTapOnly: true });
    $("#po-r").oninput = (e) => { st.g = +e.target.value; $('[data-step="g"] [data-v]').textContent = st.g; upd(); };
    $$("[data-pm]").forEach((b) => (b.onclick = () => { st.g = Math.round(f.g * +b.dataset.pm); $('[data-step="g"] [data-v]').textContent = st.g; haptic("sel"); upd(); }));
    bindMealLine("po-meal", (v) => { add.meal = v; draftUpdate(); });
    // название можно исправить: у продукта из базы оно запоминается под штрихкодом, у «Моих блюд» сохраняется сразу
    bindPoName(f, draftUpdate);
    $("#po-add").onclick = () => { const v = scaleFood(f, st.g); if (!addEntries([{ n: f.n, cat: f.cat, ok: f.ok, sr: f.sr, g: st.g, ...v, src: f.bc ? (f.bcl ? "label" : "barcode") : S.my.includes(f) ? "mine" : undefined }], add.meal, add.day)) return; if (f.bc) bcRemember(f.bc, { g: st.g, gu: 1, n: f.n }); if (draftSession) addDraftCloseResult(draftSession); afterAdd(v.k, add.day); };
    upd();
  }

  function bindPoName(f, onChange = null) {
    const pn = $("#po-n"); if (!pn) return;
    pn.oninput = () => { const t = pn.value.replace(/\s+/g, " ").trim(); if (t) { f.n = t; if (onChange) onChange(); } };
    pn.onkeydown = (e) => { if (e.key === "Enter") { e.preventDefault(); pn.blur(); } };
    pn.onblur = () => { if (!pn.value.trim()) pn.value = f.n; if (S.my.includes(f)) save(); };
  }
  function bcPresets(f) {
    const L = [["100 г", 100 / f.g]];
    if (f.sv && f.sv !== 100) L.push(["Порция", f.sv / f.g]);
    if (f.pk && f.pk !== 100 && f.pk !== f.sv && f.pk <= 3000) L.push(["Упаковка", f.pk / f.g]);
    return L;
  }
  function portionQ(f, backFn) {
    const st = { q: 1 }, per = { k: f.k, p: f.p, f: f.f, c: f.c };
    const body = `<div class="portion">
      <div class="pn"><div style="min-width:0;flex:1">${S.my.includes(f) ? `<label class="pe-wrap"><input class="pe-name" id="po-n" value="${esc(f.n)}" maxlength="60" aria-label="Название" enterkeyhint="done">${icon("edit", "pe-ed")}</label>` : `<b>${esc(f.n)}</b>`}<span>${fmt(f.k)} ккал за порцию</span></div></div>
      <div class="kbig"><span class="num" id="po-k">0</span><span class="u">ккал</span></div>
      <div class="macros" id="po-m"></div>
      <div class="prow-ln"><span>Количество</span>${stepperHTML("q", st.q, "порц.", 0.5)}</div>
    </div>
    ${mealLine("po-meal", add.meal)}`;
    const back = backFn || (() => renderAdd(-1));
    if (sheetOpen) setSheet("Порция", body, poFoot(f), back, 1); else openSheet("Порция", body, poFoot(f), { back }); // название уже крупно в карточке, в заголовке не повторяем
    bindPoDel(f);
    const upd = () => { const v = scaleFood(per, st.q * 100); $("#po-k").textContent = fmt(v.k); $("#po-m").innerHTML = macroTags(v, true, true); $("#po-add").textContent = `Добавить · ${fmt(v.k)} ккал`; };
    bindSteppers($("#sh-body"), st, { q: [0.5, 20] }, upd, { touchTapOnly: true });
    bindMealLine("po-meal", (v) => (add.meal = v));
    bindPoName(f);
    $("#po-add").onclick = () => { const v = scaleFood(per, st.q * 100); if (addEntries([{ n: f.n, cat: f.cat, ok: f.ok, sr: f.sr, g: 0, q: st.q, ...v, src: S.my.includes(f) ? "mine" : "manual" }], add.meal, add.day)) afterAdd(v.k, add.day); };
    upd();
  }
  // ----- manual -----
  function renderManual() {
    const b = $("#a-body");
    const m = add.man || (add.man = { n: "", k: "", g: "", p: "", f: "", c: "", save: false });
    b.innerHTML = `<label class="field"><span>Название</span><input id="m-n" placeholder="Например, домашний суп" value="${esc(m.n)}" maxlength="60"></label>
      <label class="field" style="margin-top:10px"><span>Вес порции, г</span><input id="m-g" inputmode="decimal" placeholder="не обязательно" value="${esc(m.g)}"></label>
      ${foodMacroFields(k => `id="m-${k}"`, { values: m, expanded: true, placeholders: true })}
      <div class="list" style="margin-top:12px"><button class="prow" id="m-save"><span class="pl"><b>Сохранить в «Мои блюда»</b><span>Чтобы потом добавлять в одно касание</span></span><span class="toggle ${m.save ? "on" : ""}"></span></button></div>
      <p class="note">Если знаешь только белки, жиры и углеводы, калории посчитаются сами. Данные можно взять с упаковки.</p>`;
    const num = foodNumber; // без минусов и нелепых чисел
    const upd = () => {
      ["n", "k", "g", "p", "f", "c"].forEach((k) => (m[k] = $("#m-" + k).value));
      let k = num(m.k); if (!k && (num(m.p) || num(m.f) || num(m.c))) k = num(m.p) * 4 + num(m.f) * 9 + num(m.c) * 4;
      footBtn(k ? `Добавить · ${fmt(k)} ккал` : "Добавить", "m-add", !(m.n.trim() && k));
      if ($("#m-add")) $("#m-add").onclick = () => {
        const g = num(m.g) >= 1 ? num(m.g) : 0, it = { n: m.n.trim(), g, q: g ? undefined : 1, k, p: num(m.p), f: num(m.f), c: num(m.c) }; // вес меньше 1 г считаем «без веса»
        it.cat = catOf(it.n);
        if (m.save) { // то же название уже в «Моих блюдах» → обновляем его цифры, а не молча оставляем старые
          const nw = g ? { n: it.n, cat: it.cat, g, k: (k / g) * 100, p: (it.p / g) * 100, f: (it.f / g) * 100, c: (it.c / g) * 100, t: [] } : { n: it.n, cat: it.cat, g: 0, k, p: it.p, f: it.f, c: it.c, t: [] };
          const i = S.my.findIndex((x) => x.n === it.n);
          if (i > -1) S.my.splice(i, 1, Object.assign({}, S.my[i], nw, { t: S.my[i].t || [] })); else S.my.unshift(nw);
        }
        it.src = "manual"; if (!addEntries([it], add.meal, add.day)) return; add.man = null; afterAdd(k, add.day);
      };
    };
    $$("input", b).forEach((i) => (i.oninput = upd));
    $("#m-save").onclick = () => { m.save = !m.save; $("#m-save .toggle").classList.toggle("on", m.save); haptic("sel"); };
    upd();
  }

  // =====================================================================
  // HISTORY
  // =====================================================================
  const DIARY_FIND_WORDS = {
    ru:{title:"Поиск по дневнику", placeholder:"Название блюда", clear:"Очистить поиск",
      hint:"Введи название блюда из дневника", empty:"Ничего не найдено", found:"Найдено:", more:"Показать ещё"},
    en:{title:"Search diary", placeholder:"Food name", clear:"Clear search",
      hint:"Enter a food you’ve logged", empty:"No entries found", found:"Found:", more:"Show more"},
    kk:{title:"Күнделіктен іздеу", placeholder:"Тағам атауы", clear:"Іздеуді тазалау",
      hint:"Күнделікке жазған тағамның атауын енгіз", empty:"Жазба табылмады", found:"Табылды:", more:"Тағы көрсету"},
    uz:{title:"Kundalikdan qidirish", placeholder:"Taom nomi", clear:"Qidiruvni tozalash",
      hint:"Kundalikka yozgan taom nomini kirit", empty:"Hech narsa topilmadi", found:"Topildi:", more:"Yana ko‘rsatish"},
  };
  const diaryFindWords = () => DIARY_FIND_WORDS[I18N.LANG] || DIARY_FIND_WORDS.ru;
  const DIARY_FIND_PAGE = 30;
  const diaryFindKey = name => String(name || "").normalize("NFKC").toLowerCase().replace(/ё/g,"е")
    .replace(/['’‘ʻʼ`´]/g,"").replace(/[^\p{L}\p{N}]+/gu," ").trim();

  function diaryFindIndex() {
    const entries = [], limit = todayKey(), seen = new Set();
    for (const k of Object.keys(S.days).sort().reverse()) {
      if (!dateKeyOK(k) || k > limit || !Array.isArray(S.days[k])) continue;
      for (const e of S.days[k].slice().sort((a,b)=>(b?.t || 0) - (a?.t || 0))) {
        if (!e?.id || typeof e.n !== "string" || seen.has(e.id)) continue;
        const key = diaryFindKey(e.n); if (!key) continue;
        seen.add(e.id); entries.push({ k, e, key });
      }
    }
    return entries;
  }
  // 2.1.675 (владелец): «Поделиться неделей» — итоги прошлой календарной недели (пн–вс), картинку можно отправить тренеру или в сторис
  function weekShareData() {
    const mon = addDays(monday(new Date()), -7), days = Array.from({ length: 7 }, (_, i) => dkey(addDays(mon, i)));
    const ws = weekSum(mon, 7); if (!ws.days) return null;
    const sums = { k: 0, p: 0, f: 0, c: 0 }, targets = { k: 0, p: 0, f: 0, c: 0 };
    let macDays = 0;
    days.filter(isLogged).forEach((k) => {
      const t = totals(k);
      sums.k += t.k; targets.k += dayNorm(k);
      // Не сравниваем неполную сумму БЖУ с полной нормой дня.
      if (unknownMacroKcal(dayEntries(k))) return;
      const n = normFor(k);
      macDays++;
      for (const m of ["p", "f", "c"]) { sums[m] += t[m]; targets[m] += n[m]; }
    });
    const av = (o) => {
      const macro = (m) => macDays ? r0(Math.round(o[m] / macDays * 1e8) / 1e8) : null;
      return { k: r0(o.k / ws.days), p: macro("p"), f: macro("f"), c: macro("c") };
    };
    // Показываем изменение только между фактическими взвешиваниями внутри этой недели.
    const inW = days.filter((k) => k !== S.profile.weightSeed)
      .map((k) => readWeight(S.weights[k]).n).filter(Number.isFinite);
    const dw = inW.length > 1 ? r1(inW[inW.length - 1] - inW[0]) : null;
    return { mon, sun: addDays(mon, 6), a: av(sums), n: av(targets), days: ws.days, macDays, inN: ws.inNorm, dw };
  }
  function weekRange(a, b) {
    const L = I18N.LANG, d1 = a.getDate(), d2 = b.getDate(), m1 = a.getMonth(), m2 = b.getMonth();
    const EN = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
    const KK = ["қаңтар", "ақпан", "наурыз", "сәуір", "мамыр", "маусым", "шілде", "тамыз", "қыркүйек", "қазан", "қараша", "желтоқсан"];
    const UZ = ["yanvar", "fevral", "mart", "aprel", "may", "iyun", "iyul", "avgust", "sentyabr", "oktyabr", "noyabr", "dekabr"];
    if (L === "en") return m1 === m2 ? `${EN[m1]} ${d1}–${d2}` : `${EN[m1]} ${d1} – ${EN[m2]} ${d2}`;
    if (L === "kk") return m1 === m2 ? `${d1}–${d2} ${KK[m1]}` : `${d1} ${KK[m1]} – ${d2} ${KK[m2]}`;
    if (L === "uz") return m1 === m2 ? `${d1}–${d2}-${UZ[m1]}` : `${d1}-${UZ[m1]} – ${d2}-${UZ[m2]}`;
    return m1 === m2 ? `${d1}–${d2} ${MONG[m1]}` : `${d1} ${MONG[m1]} – ${d2} ${MONG[m2]}`;
  }
  function weekShareRows(d) {
    const g = tr("г");
    const macro = (l, m) => d.macDays ? [l, fmt(d.a[m]), `/ ${fmt(d.n[m])} ${g}`] : [l, tr("Нет данных"), ""];
    return {
      avg: [["Калории", fmt(d.a.k), "/ " + fmt(d.n.k)], macro("Белки", "p"), macro("Жиры", "f"), macro("Углеводы", "c")],
      macNote: d.macDays > 0 && d.macDays < d.days ? tr(`Дни с полными БЖУ: ${d.macDays} из ${d.days}`) : "",
      wk: [["Записи", tr(`${d.days} из 7 ${plural(7, "дня", "дней", "дней")}`), ""]].concat(d.dw != null ? [["Вес", (d.dw > 0 ? "+" : d.dw < 0 ? "−" : "") + dec(Math.abs(d.dw)) + " " + tr("кг"), ""]] : []),
    };
  }
  const WS_ART = "wkshare.png?v=1", WS_ART_DARK = "wkshare-d.png?v=1";
  const wsImages = new Map();
  function weekShareImage(src) {
    if (!wsImages.has(src)) {
      wsImages.set(src, new Promise((resolve) => {
        const im = new Image();
        im.onload = () => { if (im.decode) im.decode().catch(() => {}).then(() => resolve(im)); else resolve(im); };
        im.onerror = () => { wsImages.delete(src); resolve(null); };
        im.src = src;
      }));
    }
    return wsImages.get(src);
  }
  function warmWeekShare() {
    const lastMonday = addDays(monday(new Date()), -7);
    if (!Array.from({ length: 7 }, (_, i) => dkey(addDays(lastMonday, i))).some(isLogged)) return;
    weekShareImage(document.documentElement.dataset.theme === "dark" ? WS_ART_DARK : WS_ART);
    weekShareImage("logo.png");
  }
  function weekShareSheet() {
    const d = weekShareData();
    if (!d) { toast("За прошлую неделю записей нет"); return; }
    const R = weekShareRows(d), row = ([l, v, m]) => `<div class="ws-rw" data-notr><span>${tr(l)}</span><u></u><b>${v}${m ? ` <small>${m}</small>` : ""}</b></div>`;
    const body = `<div class="ws-card"><img class="ws-art l" src="${WS_ART}" alt=""><img class="ws-art d" src="${WS_ART_DARK}" alt="">
      <div class="ws-lg"><img src="logo.png" alt="">Nomi Fit</div><h3 class="ws-h">${tr("Итоги недели")}</h3><div class="ws-dt" data-notr>${weekRange(d.mon, d.sun)}</div>
      <div class="ws-lb"><span>${tr("В среднем за день")}</span><span>${tr("факт / норма")}</span></div>${R.avg.map(row).join("")}${R.macNote ? `<p class="ws-mn" data-notr>${esc(R.macNote)}</p>` : ""}
      <div class="ws-lb"><span>${tr("За неделю")}</span></div>${R.wk.map(row).join("")}
      <div class="ws-sep"></div><div class="ws-tot"><span>${tr("Дней в норме")}</span><span>${tr(`${d.inN} из 7`)}</span></div>
      <div class="ws-ft">@nomifit_bot ${tr("в Telegram")}</div></div>
      <p class="ws-note">${tr("Картинку можно отправить тренеру или в сторис")}</p>`;
    openSheet("Прошлая неделя", body, `<button class="btn" id="ws-go">${icon("share")}<span>Поделиться</span></button>`);
    $("#ws-go").onclick = () => shareWeek(d);
    stAdd("v_wshare");
  }
  async function drawWeekCard(d) {
    const images = Promise.all([weekShareImage("logo.png"), weekShareImage(WS_ART)]);
    try { await Promise.all([document.fonts.load('400 40px "Inter"'), document.fonts.load('500 40px "Inter"'), document.fonts.load('600 60px "Inter"')]); } catch (e) {}
    const [logo, art] = await images;
    const W = 1080, H = 1920, K = 2.6, CX = 72, CW = W - CX * 2, P = 22 * K, c = document.createElement("canvas"); c.width = W; c.height = H; const x = c.getContext("2d");
    const F = (w, s) => `${w} ${s * K}px Inter, system-ui, sans-serif`;
    const R = weekShareRows(d), rows = R.avg.length + R.wk.length;
    const CH = K * (284 + rows * 33 + (R.macNote ? 22 : 0)); // отступы и строки как в окне: шапка 108, две подписи 72, итог 78, низ 26
    const CY = Math.round((H - CH) / 2);
    x.fillStyle = "#F2F2F5"; x.fillRect(0, 0, W, H);
    x.save(); x.beginPath(); x.roundRect ? x.roundRect(CX, CY, CW, CH, 28 * K) : x.rect(CX, CY, CW, CH); x.fillStyle = "#fff"; x.fill(); x.clip();
    if (art) { const aw = 170 * K, ah = aw * art.height / art.width; x.drawImage(art, CX + CW - aw + 22 * K, CY - 8 * K, aw, ah); }
    x.restore();
    const L = CX + P, Rr = CX + CW - P; let y = CY + 22 * K;
    const t = (s, X, Y, f, col, al = "left") => { x.font = f; x.fillStyle = col; x.textAlign = al; x.fillText(s, X, Y); };
    if (logo) { x.save(); x.beginPath(); x.roundRect ? x.roundRect(L, y, 24 * K, 24 * K, 7 * K) : x.rect(L, y, 24 * K, 24 * K); x.clip(); x.drawImage(logo, L, y, 24 * K, 24 * K); x.restore(); }
    t("Nomi Fit", L + 32 * K, y + 17 * K, F(500, 14), "#111");
    y += 24 * K + 18 * K + 22 * K; t(tr("Итоги недели"), L, y, F(600, 22), "#111");
    y += 22 * K; t(weekRange(d.mon, d.sun), L, y, F(400, 13.5), "#8A8A90");
    const lbl = (a, b) => { y += 30 * K; t(a, L, y, F(400, 12), "#8A8A90"); if (b) t(b, Rr, y, F(400, 12), "#8A8A90", "right"); y += 6 * K; };
    const row = ([l, v, m]) => {
      y += 27 * K; t(tr(l), L, y, F(400, 14.5), "#111");
      x.font = F(400, 12); const mw = m ? x.measureText(" " + m).width : 0; if (m) t(" " + m, Rr, y, F(400, 12), "#8A8A90", "right");
      x.font = F(500, 14.5); const vw = x.measureText(v).width; t(v, Rr - mw, y, F(500, 14.5), "#111", "right");
      x.font = F(400, 14.5); const lw = x.measureText(tr(l)).width; const a0 = L + lw + 8 * K, a1 = Rr - mw - vw - 8 * K;
      x.fillStyle = "#D7D7DC"; for (let px = a0; px < a1; px += 4 * K) { x.beginPath(); x.arc(px, y - 4 * K, 0.75 * K, 0, 6.2832); x.fill(); }
      y += 6 * K;
    };
    lbl(tr("В среднем за день"), tr("факт / норма")); R.avg.forEach(row);
    if (R.macNote) { y += 17 * K; t(R.macNote, L, y, F(400, 12), "#8A8A90"); y += 5 * K; }
    lbl(tr("За неделю")); R.wk.forEach(row);
    y += 18 * K; x.strokeStyle = "#D7D7DC"; x.lineWidth = 1.5 * K; x.setLineDash([4 * K, 3 * K]); x.beginPath(); x.moveTo(L, y); x.lineTo(Rr, y); x.stroke(); x.setLineDash([]);
    y += 30 * K; t(tr("Дней в норме"), L, y, F(600, 16), "#111"); t(tr(`${d.inN} из 7`), Rr, y, F(600, 16), "#111", "right");
    y += 30 * K; t("@nomifit_bot " + tr("в Telegram"), L, y, F(400, 11.5), "#ACACB2");
    return c;
  }
  async function shareWeek(d) {
    const b = $("#ws-go"); if (!b || b.disabled) return; b.disabled = true; const lbl = b.innerHTML; b.textContent = tr("Готовлю картинку…"); haptic("light");
    try {
      const c = await drawWeekCard(d), dataUrl = c.toDataURL("image/jpeg", 0.9);
      const blob = await (await fetch(dataUrl)).blob(), file = new File([blob], `nomi-week-${dkey(d.mon)}.jpg`, { type: "image/jpeg" });
      const story = inTg && API && tg.initData && tg.shareToStory && tg.isVersionAtLeast && tg.isVersionAtLeast("7.8");
      if (navigator.canShare && navigator.canShare({ files: [file] })) await navigator.share({ files: [file] });
      else if (story) {
        const r = await fetch(API.replace(/\/$/, "") + "/story", { method: "POST", headers: { "Content-Type": "application/json", "X-Init-Data": tg.initData }, body: JSON.stringify({ img: dataUrl.split(",")[1] }) });
        const j = await r.json().catch(() => ({})); if (!r.ok || !j.url) throw new Error("story upload " + r.status);
        tg.shareToStory(j.url, { text: tr("Моя неделя в Nomi Fit") + " @nomifit_bot" });
      } else { const a = document.createElement("a"); a.href = dataUrl; a.download = file.name; document.body.appendChild(a); a.click(); a.remove(); toast("Картинка сохранена"); }
      stAdd("wshare");
    } catch (e) { if (!(e && e.name === "AbortError")) { toast("Не получилось поделиться. Попробуй ещё раз"); reportErr(e, "week share"); } }
    if (b.isConnected) { b.disabled = false; b.innerHTML = lbl; }
  }
  function diaryFindSheet(state = { query:"", limit:DIARY_FIND_PAGE, scroll:0 }, fromEntry = false) {
    if (!fromEntry) stAdd("v_find");
    const W = diaryFindWords(), entries = diaryFindIndex();
    const body = `<div class="diary-find" data-notr>
      <div class="search">${icon("search")}<input type="search" id="diary-query" value="${esc(state.query)}" aria-label="${esc(W.placeholder)}" placeholder="${esc(W.placeholder)}" maxlength="100" autocomplete="off" enterkeyhint="search">
      <button type="button" class="clr" id="diary-query-clear" aria-label="${esc(W.clear)}">${icon("x")}</button></div>
      <p id="diary-find-status" class="diary-find-status" aria-live="polite"></p>
      <div id="diary-find-list" class="meal-group diary-find-list" hidden></div>
      <button type="button" class="btn ghost" id="diary-find-more" hidden>${esc(W.more)}</button>
    </div>`;
    if (fromEntry) setSheet(W.title, body, "", null, -1); else openSheet(W.title, body);
    const scroller = $("#sh-body"), q = $("#diary-query"), clear = $("#diary-query-clear");
    const list = $("#diary-find-list"), status = $("#diary-find-status"), more = $("#diary-find-more");
    let found = [];
    const filter = () => {
      const tokens = [...new Set(diaryFindKey(q.value).split(" ").filter(Boolean))];
      found = tokens.length ? entries.filter(r=>tokens.every(part=>r.key.includes(part))) : [];
      clear.classList.toggle("show", !!q.value); clear.disabled = !q.value;
      list.hidden = !found.length; more.hidden = found.length <= state.limit;
      status.textContent = !tokens.length ? W.hint : found.length ? W.found + " " + found.length : W.empty;
      const today = todayKey();
      list.innerHTML = found.slice(0,state.limit).map(({k,e},i)=>{
        const m = meal(e.meal), qty = tr(amtTxt(e));
        return `<button type="button" class="diary-find-row" data-diary-result="${i}">
          <span class="diary-result-icon">${icon(m.i)}</span>
          <span class="diary-result-info"><b>${esc(e.n)}</b><span>${esc(tr(entryDateLabel(k,today)))} · ${esc(tr(m.n))}</span></span>
          <span class="diary-result-weight">${esc(qty)}</span>${icon("right","diary-result-next")}
        </button>`;
      }).join("");
    };
    const change = () => { state.query = q.value; state.limit = DIARY_FIND_PAGE; state.scroll = 0; scroller.scrollTop = 0; filter(); };
    q.addEventListener("input", change);
    q.addEventListener("keydown",ev=>{ if (ev.key === "Enter" && !ev.isComposing) { ev.preventDefault(); q.blur(); } });
    clear.onclick = () => { q.value = ""; change(); q.focus({preventScroll:true}); };
    more.onclick = () => { state.limit += DIARY_FIND_PAGE; filter(); };
    list.onclick = ev => {
      const b = ev.target.closest("button[data-diary-result]"); if (!b) return;
      const hit = found[Number(b.dataset.diaryResult)], current = hit && findEntry(hit.e.id);
      if (!current) { diaryFindSheet(state,true); return; }
      state.scroll = scroller.scrollTop;
      q.blur();
      editEntry(current.e.id, undefined, false, () => diaryFindSheet(state,true));
    };
    filter();
    if (fromEntry && state.scroll) scroller.scrollTop = state.scroll;
  }
  let hist = { range: "week", sel: null };
  function renderHistory() {
    const s = $("#s-history");
    s.innerHTML = `<div class="top"><div><h1>История</h1><div class="date">Статистика и вес</div></div><div class="hist-acts"><button type="button" class="diary-find-launch" id="ws-open" aria-label="Поделиться неделей">${icon("share")}</button><button type="button" class="diary-find-launch" id="diary-find-open" data-notr aria-label="${esc(diaryFindWords().title)}">${icon("search")}</button></div></div>
      <div style="margin-top:24px">${segHTML("range", [["week", "7 дней"], ["month", "30 дней"]], hist.range)}</div>
      <div class="gap"></div>
      <div class="card" id="h-card"></div>
      <div class="msum" id="h-stats"></div>
      <div class="gap"></div>
      <div class="card" id="w-card"></div>
      <div class="section-h"><h2>По дням</h2></div>
      <div id="h-days"></div>`;
    $("#diary-find-open").onclick = () => diaryFindSheet();
    $("#ws-open").onclick = () => weekShareSheet();
    bindSeg(s, "range", (v) => { hist.range = v; hist.sel = null; drawHist(true); });
    drawHist(); requestAnimationFrame(drawWeight);
    warmWeekShare();
  }
  const histDays = () => { const n = hist.range === "week" ? 7 : 30, end = new Date(); return Array.from({ length: n }, (_, i) => dkey(addDays(end, i - n + 1))); };
  function drawHist(swap) {
    const days = histDays(), nm = norm(), vals = days.map((k) => totals(k)), dns = days.map((k) => dayNorm(k));
    const month = hist.range === "month";
    const maxV = Math.max(Math.max(...dns) * 1.25, ...vals.map((v) => v.k)), rows = month ? 16 : 14, unit = maxV / rows;
    const sel = hist.sel || days[days.length - 1], sv = totals(sel);
    const step = month ? 7 : 10, gapPx = month ? 3 : 4;
    const card = $("#h-card");
    if (swap) { card.classList.remove("fade-sw"); void card.offsetWidth; card.classList.add("fade-sw"); }
    card.innerHTML = `<div class="c-head"><span class="card-t" id="h-day">${dayLabel(sel)}</span></div>
      <div class="mid" style="margin-top:10px"><span class="num" id="h-val">${fmt(sv.k)}</span><span class="u muted">ккал</span></div>
      <div class="macros" id="h-mac">${macroTags(sv, true)}</div>
      <div class="hbars-wrap">
      <div class="hbars ${month ? "month" : ""}" id="hbars">${days.map((k, i) => {
        const v = vals[i].k, on = Math.round(v / unit), nrmRow = Math.round(dns[i] / unit); let dots = "";
        for (let r = 0; r < rows; r++) dots += `<i class="${r < on ? (r >= nrmRow ? "ov" : "on") : r < nrmRow ? "" : "x"}"></i>`;
        return `<button class="hb ${k === sel ? "sel" : ""}" data-k="${k}" aria-label="${dayLabel(k)}" style="transition-delay:${(i * (month ? 0.014 : 0.04)).toFixed(3)}s">${dots}</button>`;
      }).join("")}</div></div>
      <div class="hlabels ${month ? "month" : ""}">${days.map((k, i) => { const d = fromKey(k); const lab = month ? (i % 5 === 4 || i === 0 ? d.getDate() : "") : WD[d.getDay()]; return `<span class="${k === sel ? "sel" : ""}">${lab}</span>`; }).join("")}</div>
      <div class="legend"><span><i style="background:var(--cal-b)"></i>съедено</span><span><i style="background:var(--g20)"></i><span id="h-nk">до нормы ${fmt(dayNorm(sel))}</span></span><span><i style="background:var(--pro-b)"></i>сверх нормы</span></div>`;
    raf2(() => $("#hbars").classList.add("go"));
    lastVals.set("hv", r0(sv.k));
    $$("#hbars .hb").forEach((b, i) => (b.onclick = () => {
      hist.sel = b.dataset.k; haptic("sel"); if ($("#h-nk")) $("#h-nk").textContent = "до нормы " + fmt(dayNorm(hist.sel));
      $$("#hbars .hb").forEach((x) => x.classList.toggle("sel", x === b));
      $$(".hlabels span").forEach((x, j) => x.classList.toggle("sel", j === i));
      const v = totals(hist.sel);
      $("#h-day").textContent = dayLabel(hist.sel);
      countUp($("#h-val"), r0(v.k), { key: "hv", dur: 500 });
      $("#h-mac").innerHTML = macroTags(v, true);
    }));
    const filled = days.filter((k) => dayEntries(k).length);
    const avg = (f) => (filled.length ? filled.reduce((a, k) => a + totals(k)[f], 0) / filled.length : 0);
    const inNorm = filled.filter((k) => status(k) === "in").length;
    $("#h-stats").innerHTML = `<div class="stat"><span class="sl">В среднем</span><b class="num"><span id="st-a">${filled.length ? 0 : "—"}</span></b><span class="ss">ккал в день</span></div>
      <div class="stat"><span class="sl">Белок</span><b class="num"><span id="st-p">0</span><span class="u">г</span></b><span class="ss">норма ${nm.p}&nbsp;г</span></div>
      <div class="stat"><span class="sl">В норме</span>${filled.length ? `<b class="num">${inNorm}<span class="u">из ${filled.length}</span></b><span class="ss">${plural(filled.length, "дня", "дней", "дней")}</span>` : `<b class="num">—</b><span class="ss">нет записей</span>`}</div>`;
    if (filled.length) { countUp($("#st-a"), r0(avg("k")), { from: 0 }); countUp($("#st-p"), r0(avg("p")), { from: 0 }); }
    const list = days.slice().reverse().filter((k) => dayEntries(k).length);
    $("#h-days").innerHTML = list.length ? `<div class="list">${list.map((k) => {
      const v = totals(k), dn = dayNorm(k), pc = percentOf(v.k, dn), st = status(k), dl = dayLabel(k);
      return `<button class="prow" data-k="${k}"><span class="pi ${st === "ov" ? "t-pro" : st === "in" ? "t-cal" : "t-n"} pd">${fromKey(k).getDate()}</span><span class="pl"><b>${dl === "Сегодня" || dl === "Вчера" ? dl : cap(WDF[fromKey(k).getDay()])}</b><span>${dayEntries(k).length} ${plural(dayEntries(k).length, "запись", "записи", "записей")} · белок&nbsp;${r0(v.p)}&nbsp;г</span></span><span class="pv pv2"><b>${fmt(v.k)}</b><span>${pc}% нормы</span></span></button>`;
    }).join("")}</div>` : `<div class="card"><div class="empty"><div class="em">${icon("chart")}</div><b>Здесь появится статистика</b><p>Добавляй еду каждый день, и тут будет видно, сколько ты ешь в среднем.</p></div></div>`;
    $$("#h-days [data-k]").forEach((b) => (b.onclick = () => { selDay = b.dataset.k; weekAnchor = fromKey(selDay); show("today"); }));
  }
  const weightHistoryLabel = (k) => new Intl.DateTimeFormat(({ru:"ru-RU", en:"en-GB", kk:"kk-KZ", uz:"uz-UZ"})[I18N.LANG] || "ru-RU", {
    day: "numeric", month: "long", ...(k.slice(0, 4) === todayKey().slice(0, 4) ? {} : { year: "numeric" })
  }).format(fromKey(k));
  const weightHistoryDates = () => weightDates().filter(k => readWeight(S.weights[k]).why == null);
  let weightHistoryScroll = 0;
  function weightHistorySheet(back = false) {
    if (!back) weightHistoryScroll = 0;
    const dates = weightHistoryDates();
    const body = `<div class="wh-test">
      ${dates.length ? `<div class="list wh-list">${dates.slice().reverse().map(k => {
        const label = [k === todayKey() ? tr("Сегодня") : "", k === dates[0] ? tr("Первая запись") : ""].filter(Boolean).join(" · ");
        const row = `<span class="wh-name"><b data-notr>${weightHistoryLabel(k)}</b>${label ? `<span>${label}</span>` : ""}</span><span class="wh-val">${dec(S.weights[k])} ${weightWords().kg}</span>`;
        return `<button class="wh-row" data-wh-date="${k}">${row}<span class="wh-ico" aria-hidden="true">${icon("edit")}</span></button>`;
      }).join("")}</div>` : '<p class="note wh-note">Здесь появятся записи, когда ты добавишь вес.</p>'}</div>`;
    if (back) setSheet("Записи веса", body, "", null, -1); else openSheet("Записи веса", body);
    const root = $("#sh-body"); root.scrollTop = weightHistoryScroll;
    $$("[data-wh-date]", root).forEach(b => { b.onclick = () => { weightHistoryScroll = root.scrollTop; weightHistoryEdit(b.dataset.whDate); }; });
  }
  function weightHistoryEdit(k, resume) {
    const dates = weightHistoryDates(), original = S.weights[k];
    if (!dates.includes(k)) return;
    if (k === todayKey() && resume === undefined) { weightSheet(undefined, k); return; }
    const latest = k === dates.at(-1), st = { w: typeof resume === "number" ? resume : original };
    const note = latest ? (manualOn() ? "Это твой последний вес. Ручная норма не изменится."
      : "Это твой последний вес. Если его исправить, норма калорий может измениться.")
      : "Вес за сегодня и норма калорий останутся прежними.";
    setSheet("Изменить вес", `<div class="wh-edit">
      <p class="note wh-date" data-notr>${weightHistoryLabel(k)}${k === dates[0] ? " · " + tr("Первая запись") : ""}</p>
      ${weightInputHTML(st.w, weightWords().kg)}${weightErrorHTML}
      <p class="note wh-explain">${esc(tr(note))}</p></div>`,
      '<button class="btn" id="wh-save">Сохранить</button>', () => weightHistorySheet(true), resume === undefined ? 1 : -1);
    const root = $("#sh-body"), btn = $("#wh-save"), err = $("#wg-error");
    let invalid = false;
    const feedback = why => { invalid = !!why; err.hidden = !why; err.textContent = why ? weightWords()[why] : ""; btn.disabled = invalid; };
    bindSteppers(root, st, { w: WEIGHT_LIMITS }, () => feedback(""), { typed: { w: raw => {
      const {n, why} = readWeight(raw); feedback(why); return why ? null : r1(n);
    } } });
    const stillSame = () => {
      const keys = weightHistoryDates();
      return keys.includes(k) && S.weights[k] === original && (k === keys.at(-1)) === latest;
    };
    const conflict = () => { weightHistorySheet(true); toast("Открой записи веса ещё раз"); };
    const commit = w => {
      if (!stillSame()) { conflict(); return; }
      if (r1(w) !== original) {
        freezePastNorms();
        S.weights[k] = r1(w);
        if (latest) S.profile.weight = r1(w);
        save(); haptic("ok"); toast("Вес исправлен");
      }
      if (cur === "history") drawWeight();
      weightHistorySheet(true);
    };
    btn.onclick = () => {
      $(".val-in", root)?.blur();
      const {n, why} = readWeight(st.w); if (invalid || why) return;
      if (!stillSame()) { conflict(); return; }
      const w = r1(n);
      if (latest) reviewWeight(w, v => weightHistoryEdit(k, v ?? w), commit, { date: k, prev: original });
      else commit(w);
    };
  }
  function drawWeight() {
    const box = $("#w-card");
    const ent = weightDates().map(k => [k, S.weights[k]]);
    const last = ent.length ? ent[ent.length - 1][1] : S.profile.weight;
    const m30 = ent.filter(([k]) => fromKey(k) >= addDays(new Date(), -30));
    const delta = m30.length > 1 ? last - m30[0][1] : 0, wT = weightTrend();
    const pts = ent.slice(-14);
    let chart = "";
    if (pts.length > 1) {
      const W = 320, H = 150, PL = 40, PR = 12, PT = 16, PB = 16;
      const TS = trendSeries(), tv = pts.map((p) => TS[p[0]]), showT = !!wT && tv.every((v) => v != null);
      const vs = pts.map((p) => p[1]).concat(showT ? tv : []); let mn = Math.min(...vs), mx = Math.max(...vs);
      if (mx - mn < 1) { const c = (mx + mn) / 2; mn = c - 0.5; mx = c + 0.5; }
      const X = (i) => PL + (i / (pts.length - 1)) * (W - PL - PR), Y = (v) => PT + (1 - (v - mn) / (mx - mn)) * (H - PT - PB);
      const xy = pts.map((p, i) => [X(i), Y(p[1])]);
      let d = `M${xy[0][0].toFixed(1)} ${xy[0][1].toFixed(1)}`;
      for (let i = 0; i < xy.length - 1; i++) {
        const p0 = xy[i - 1] || xy[i], p1 = xy[i], p2 = xy[i + 1], p3 = xy[i + 2] || p2;
        const c1y = clamp(p1[1] + (p2[1] - p0[1]) / 6, PT, H - PB), c2y = clamp(p2[1] - (p3[1] - p1[1]) / 6, PT, H - PB);
        d += ` C${(p1[0] + (p2[0] - p0[0]) / 6).toFixed(1)} ${c1y.toFixed(1)} ${(p2[0] - (p3[0] - p1[0]) / 6).toFixed(1)} ${c2y.toFixed(1)} ${p2[0].toFixed(1)} ${p2[1].toFixed(1)}`;
      }
      chart = `<div class="wchart" id="wch"><svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none"><defs><linearGradient id="wgrad" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="var(--fat-b)" stop-opacity=".28"/><stop offset="1" stop-color="var(--fat-b)" stop-opacity="0"/></linearGradient></defs>
        <line class="wgrid" x1="${PL}" x2="${W - PR}" y1="${PT}" y2="${PT}"/><line class="wgrid" x1="${PL}" x2="${W - PR}" y1="${H - PB}" y2="${H - PB}"/>
        <path class="warea" fill="url(#wgrad)" d="${d} L${xy[xy.length - 1][0].toFixed(1)} ${H - PB} L${xy[0][0].toFixed(1)} ${H - PB} Z"/>
        <path class="wline" d="${d}" pathLength="100" stroke-dasharray="100" stroke-dashoffset="100" vector-effect="non-scaling-stroke"/>${showT ? `<path class="wtrend" d="${tv.map((v, i) => (i ? "L" : "M") + X(i).toFixed(1) + " " + Y(v).toFixed(1)).join(" ")}" vector-effect="non-scaling-stroke"/>` : ""}</svg>
        <span class="wlab" style="top:${(PT / H) * 100}%">${dec(mx)}</span><span class="wlab" style="top:${((H - PB) / H) * 100}%">${dec(mn)}</span>
        ${xy.map((p, i) => `<span class="wdot ${i === xy.length - 1 ? "last" : ""}" style="left:${(p[0] / W) * 100}%;top:${(p[1] / H) * 100}%;transition-delay:${0.5 + i * 0.05}s"></span>`).join("")}</div>
        <div class="axis" style="padding-left:${(PL / W) * 100}%;padding-right:${(PR / W) * 100}%"><span>${fromKey(pts[0][0]).getDate()} ${MONS[fromKey(pts[0][0]).getMonth()]}</span><span>${fromKey(pts[pts.length - 1][0]).getDate()} ${MONS[fromKey(pts[pts.length - 1][0]).getMonth()]}</span></div>${showT ? `<div class="legend w-leg"><span><i style="background:var(--fat-a)"></i>взвешивания</span><span><i class="lg-dash"></i>тренд без скачков воды</span></div>` : ""}`;
    } else chart = `<p class="card-s" style="margin-top:16px">Отмечай вес раз в несколько дней утром натощак, и здесь появится график. Смотри на тренд, а не на отдельные дни.</p>`;
    box.innerHTML = `<div class="c-head"><span class="c-title"><span class="ins-ic t-fat sm">${icon("scale")}</span>Вес</span><button class="btn sm ghost" id="w-add">${icon("plus")}Записать</button></div>
      <div class="mid" style="margin-top:14px"><span class="num">${dec(last)}</span><span class="u muted">кг</span></div>
      <div class="w-meta">${wT ? `<div><em>Тренд за неделю</em><b class="${Math.abs(wT.perWeek) < 0.05 || S.profile.goal === "keep" ? "" : (wT.perWeek > 0) === (S.profile.goal !== "lose") ? "good" : "bad"}">${Math.abs(wT.perWeek) < 0.05 ? "0 кг" : (wT.perWeek > 0 ? "+" : "−") + dec(Math.abs(r1(wT.perWeek))) + " кг"}</b></div>` : delta ? `<div><em>За 30 дней</em><b class="${(delta > 0) === (S.profile.goal !== "lose") ? "good" : "bad"}">${delta > 0 ? "+" : "−"}${dec(Math.abs(delta))} кг</b></div>` : ""}${S.plan ? `<div><em>Цель</em><b>${dec(S.plan.target)} кг</b></div><div><em>Пройдено</em><b>${Math.round(planInfo().done * 100)}%</b></div>` : ""}</div>${chart}<button class="wh-launch" id="wh-start"><span>Записи веса</span> ${icon("right")}</button>`;
    if ($("#wch")) raf2(() => { $("#wch").classList.add("go"); $("#wch .wline").style.strokeDashoffset = 0; });
    $("#w-add").onclick = weightSheet;
    $("#wh-start").onclick = () => weightHistorySheet();
  }
  // 2.1.313 (владелец выбрал место): индекс массы тела в окне «Вес сегодня», меняется вместе с весом; границы ВОЗ, без слова «норма»
  function bmiTxt(w) { const b = w / Math.pow(S.profile.height / 100, 2); return isFinite(b) && b > 0 ? `ИМТ ${dec(r1(b))} · ${b < 18.5 ? "низкий" : b < 25 ? "оптимальный" : b < 30 ? "повышенный" : "высокий"}` : ""; }
  const WEIGHT_LIMITS = [30, 250];
  const WEIGHT_WORDS = {
    ru: { kg: "кг", clarify: "Уточни ещё раз.", malformed: "Введи вес в килограммах.", min: "Проверь вес: минимум 30 кг.", max: "Проверь вес: максимум 250 кг.", first: "Первое взвешивание", check: "Подтверди вес", repeat: "Перепроверь вес", again: "Введи вес ещё раз", save: "Сохранить", confirm: "Подтвердить", previous: w => `Последний вес был ${w}.`, seed: w => `В анкете было ${w}.`, entered: w => `Сейчас ты ввёл ${w}.`, enteredF: w => `Сейчас ты ввела ${w}.`, question: w => `Сохранить ${w}?` },
    en: { kg: "kg", clarify: "Double-check it.", malformed: "Enter your weight in kilograms.", min: "Check your weight: the minimum is 30 kg.", max: "Check your weight: the maximum is 250 kg.", first: "First weigh-in", check: "Confirm your weight", repeat: "Double-check your weight", again: "Enter your weight again", save: "Save", confirm: "Confirm", previous: w => `Your last weight was ${w}.`, seed: w => `Your profile started at ${w}.`, entered: w => `You entered ${w}.`, question: w => `Save ${w}?` },
    uz: { kg: "kg", clarify: "Yana bir bor tekshir.", malformed: "Vazningni kilogrammda kirit.", min: "Vazningni tekshir: eng kami 30 kg.", max: "Vazningni tekshir: eng ko‘pi 250 kg.", first: "Birinchi o‘lchov", check: "Vazningni tasdiqla", repeat: "Vazningni qayta tekshir", again: "Vazningni yana bir bor kirit", save: "Saqlash", confirm: "Tasdiqlash", previous: w => `Oxirgi vazning ${w} edi.`, seed: w => `Anketada ${w} ko‘rsatilgan.`, entered: w => `Hozir ${w} kiritding.`, question: w => `${w} saqlansinmi?` },
    kk: { kg: "кг", clarify: "Тағы бір рет тексер.", malformed: "Салмағыңды килограммен енгіз.", min: "Салмағыңды тексер: ең азы 30 кг.", max: "Салмағыңды тексер: ең көбі 250 кг.", first: "Алғашқы өлшеу", check: "Салмағыңды раста", repeat: "Салмағыңды қайта тексер", again: "Салмағыңды қайта енгіз", save: "Сақтау", confirm: "Растау", previous: w => `Соңғы салмағың ${w} болған.`, seed: w => `Сауалнамада ${w} көрсетілген.`, entered: w => `Қазір ${w} енгіздің.`, question: w => `${w} сақталсын ба?` },
  };
  const weightWords = () => WEIGHT_WORDS[I18N.LANG] || WEIGHT_WORDS.ru;
  function readWeight(raw) {
    const s = String(raw).trim(), n = /^\d+(?:[.,]\d*)?$/.test(s) ? Number(s.replace(",", ".")) : NaN;
    if (!Number.isFinite(n)) return { why: "malformed" };
    if (n < WEIGHT_LIMITS[0]) return { why: "min" };
    if (n > WEIGHT_LIMITS[1]) return { why: "max" };
    return { n };
  }
  function weightGuardFor(w, today) {
    const keys = weightDates().filter(k => Number.isFinite(readWeight(S.weights[k]).n));
    // До этой версии анкета и первое взвешивание в ту же дату неотличимы.
    // В старом дневнике с одной записью на старте просим только мягкое подтверждение.
    const seed = S.profile.weightSeed === undefined && keys.length === 1 && keys[0] === S.diaryStart ? keys[0] : S.profile.weightSeed;
    const k = keys.filter(k => k !== seed).pop();
    if (k && dayIndex(today) - dayIndex(k) > 7) return null;
    const prev = k ? S.weights[k] : keys.includes(seed) ? S.weights[seed] : null;
    if (prev === null) return null;
    const change = Math.abs(w - prev) / prev + 1e-10;
    return change < 0.05 ? null : { mode: !k ? "first" : change >= 0.20 ? "repeat" : "check", prev };
  }
  const weightInputHTML = (w, unit = "кг") => stepperHTML("w", w, unit, 0.1, "big");
  const weightErrorHTML = '<p class="note weight-guard-error" id="wg-error" role="status" data-notr hidden></p>';
  function bindWeightGuard(st, key, saveId, onChanged, back, done) {
    const root = $("#sh-body"), err = $("#wg-error"), btn = $(saveId);
    const feedback = (why) => { err.textContent = why ? weightWords()[why] : ""; err.hidden = !why; btn.disabled = !!why; };
    bindSteppers(root, st, { [key]: WEIGHT_LIMITS }, () => { feedback(""); onChanged?.(); }, { typed: { [key]: raw => {
      const { n, why } = readWeight(raw); feedback(why); return why ? null : r1(n);
    } } });
    feedback(readWeight(st[key]).why);
    btn.onclick = () => {
      $(".val-in", root)?.blur();
      if (btn.disabled || readWeight(st[key]).why) return;
      reviewWeight(st[key], () => back(st[key]), done);
    };
  }
  function reviewWeight(w, back, done, historical) {
    const today = todayKey(), date = historical?.date || today;
    const change = historical ? Math.abs(w - historical.prev) / historical.prev + 1e-10 : 0;
    const review = historical ? (change < 0.05 ? null : { mode: change >= 0.20 ? "repeat" : "check", prev: historical.prev }) : weightGuardFor(w, today);
    if (!review) { done(w, date); return; }
    const tx = weightWords(), kg = v => `${dec(v)} ${tx.kg}`, next = kg(w), prev = kg(review.prev), repeated = review.mode === "repeat";
    const context = (historical ? weightHistoryLabel(date) + " · " : "") + (review.mode === "first" ? tx.seed : tx.previous)(prev);
    const entered = (tx.enteredF && S.profile.sex === "f" ? tx.enteredF : tx.entered)(next);
    const reentry = { w: review.prev };
    setSheet(tx[review.mode], `<div class="portion weight-review${repeated ? " weight-review-repeat" : ""}" data-notr>
      ${repeated ? "" : `<span class="ins-ic t-fat">${icon("scale")}</span>`}
      <h4>${repeated ? tx.again : tx.question(next)}</h4><p>${context}${repeated ? ` ${entered} ${tx.clarify}` : ""}</p>
      ${repeated ? weightInputHTML(reentry.w, tx.kg) : ""}
    </div>`, `<button class="btn" id="wg-save" data-notr ${repeated ? "disabled" : ""}>${repeated ? tx.save : tx.confirm}</button>`, () => back(w), 1);
    measureHead();
    const btn = $("#wg-save"), stepper = repeated ? $(".weight-review-repeat [data-step=w]") : null;
    if (stepper) {
      // 2.1.679: «Сохранить» включается, как только вес поправили (любой допустимый), а не только при вводе того же числа
      const update = n => { btn.disabled = !Number.isFinite(n); };
      bindSteppers(stepper.parentElement, reentry, { w: WEIGHT_LIMITS }, (_, n) => update(n), { typed: { w: raw => {
        const { n } = readWeight(raw); update(n); return n ?? null;
      } } });
      stepper.addEventListener("input", e => update(readWeight(e.target.value).n));
    }
    btn.onclick = () => {
      if (stepper) $(".val-in", stepper)?.blur();
      if (btn.disabled) return;
      if (stepper && reentry.w !== w) { reviewWeight(reentry.w, back, done, historical); return; } // ввели другое число: проверяем его как новый вес
      if (!historical && today !== todayKey()) { reviewWeight(w, back, done); return; }
      done(w, date);
    };
  }
  function recordWeight(w, day) {
    freezePastNorms();
    S.weights[day] = w;
    S.profile.weight = w;
    S.profile.weightSeed = null; // Сохраняется с профилем при синхронизации, даже если первая запись пришлась на день анкеты.
  }
  function weightSheet(resume, entryDay) {
    const back = typeof resume === "number", st = { w: back ? resume : curWeight() };
    const body = `<div class="portion" style="display:flex;flex-direction:column;align-items:center;padding:30px 22px">
        ${weightInputHTML(st.w)}
        <div class="ws-bmi" id="ws-bmi">${bmiTxt(st.w)}</div>${weightErrorHTML}
        <p class="note" style="text-align:center;padding:14px 0 0">Лучше взвешиваться утром натощак. ${S.profile.manual.on ? "" : "Норма калорий пересчитается под новый вес."}</p></div>`;
    const foot = '<button class="btn" id="ws-save">Сохранить</button>';
    const listBack = entryDay ? () => weightHistorySheet(true) : null;
    if ((entryDay || back) && sheetOpen) setSheet("Вес сегодня", body, foot, listBack, back ? -1 : 1); else openSheet("Вес сегодня", body, foot);
    bindWeightGuard(st, "w", "#ws-save", () => { const b = $("#ws-bmi"); if (b) b.textContent = bmiTxt(st.w); }, v => weightSheet(v, entryDay), (w, day) => {
      if (entryDay && day !== entryDay) { closeSheet(); toast("Открой записи веса ещё раз"); return; }
      recordWeight(w, day); save(); haptic("ok");
      if (cur === "history") drawWeight(); if (cur === "today") updateToday();
      const a = checkAch();
      if (S.plan && !manualOn()) { planCheck(); if (a) celebrate(a); return; }
      if (entryDay && cur === "history") weightHistorySheet(true); else closeSheet();
      toast("Вес записан"); if (a) celebrate(a);
    });
  }

  // =====================================================================
  // CALENDAR
  // =====================================================================
  let calMonth = null, calSel = null;
  function renderCalendar() {
    const s = $("#s-calendar");
    if (!calMonth) { const d = fromKey(selDay); calMonth = new Date(d.getFullYear(), d.getMonth(), 1); }
    if (!calSel) calSel = selDay;
    s.innerHTML = `<div class="top"><div><h1>Календарь</h1><div class="date">Общая картина по дням</div></div><button type="button" class="diary-find-launch" id="cal-today" aria-label="${esc(tr("Сегодня"))}" aria-hidden="true" disabled>${icon("calok")}</button></div>
      <div class="gap" style="height:24px"></div>
      <div class="card" id="cal-card"></div>
      <div class="msum" id="cal-sum"></div>
      <div class="gap"></div>
      <div id="cal-day"></div>`;
    $("#cal-today").onclick = (e) => {
      calSel = todayKey();
      const d = fromKey(calSel);
      calMonth = new Date(d.getFullYear(), d.getMonth(), 1);
      haptic("sel");
      drawCal(0);
      if (!e.detail) $(".cd.sel", $("#cal-grid"))?.focus({ preventScroll: true });
    };
    drawCal(0);
  }
  function drawCal(dir) {
    const card = $("#cal-card"), y = calMonth.getFullYear(), m = calMonth.getMonth();
    const first = new Date(y, m, 1), start = monday(first), now = new Date(), tk = todayKey();
    const canNext = new Date(y, m + 1, 1) <= now;
    let cells = "";
    for (let i = 0; i < 42; i++) {
      const d = addDays(start, i); if (i >= 35 && d.getMonth() !== m) break;
      const k = dkey(d), out = d.getMonth() !== m, fut = d > now && k !== tk, st = status(k);
      cells += `<button class="cd ${out ? "out" : ""} ${fut ? "fut" : ""} ${k === tk ? "today" : ""} ${k === calSel ? "sel" : ""} ${st}${trainSet() && isTrainDay(k) ? " trd" : ""}" data-k="${k}">${d.getDate()}<i>${trainSet() && isTrainDay(k) ? icon("dumbbell") : ""}</i></button>`;
    }
    card.innerHTML = `<div class="cal-head"><b>${cap(MONN[m])} ${y}</b><div class="cal-nav"><button id="cal-p" aria-label="Предыдущий месяц">${icon("back")}</button><button id="cal-n" aria-label="Следующий месяц" ${canNext ? "" : "disabled"}>${icon("right")}</button></div></div>
      <div class="cal-wd">${["Пн", "Вт", "Ср", "Чт", "Пт", "Сб", "Вс"].map((w) => `<span>${w}</span>`).join("")}</div>
      <div class="cal-grid ${dir > 0 ? "anim" : dir < 0 ? "anim back" : ""}" id="cal-grid">${cells}</div>
      <div class="legend"><span><i style="background:var(--ok)"></i>в норме</span><span><i style="background:var(--pro-b)"></i>сверх нормы</span><span><i style="background:var(--g40)"></i>меньше нормы</span></div>`;
    $("#cal-p").onclick = () => { calMonth = new Date(y, m - 1, 1); haptic("light"); drawCal(-1); };
    $("#cal-n").onclick = () => { calMonth = new Date(y, m + 1, 1); haptic("light"); drawCal(1); };
    $("#cal-grid").onclick = (e) => { const b = e.target.closest(".cd"); if (!b || b.classList.contains("fut")) return; calSel = b.dataset.k; haptic("sel"); if (b.classList.contains("out")) { const d = fromKey(calSel); calMonth = new Date(d.getFullYear(), d.getMonth(), 1); drawCal(d < first ? -1 : 1); return; } $$(".cd", card).forEach((x) => x.classList.toggle("sel", x === b)); drawCalDay(); };
    let x0 = null; const g = $("#cal-grid");
    g.ontouchstart = (e) => (x0 = e.touches[0].clientX);
    g.ontouchend = (e) => { if (x0 == null) return; const dx = e.changedTouches[0].clientX - x0; x0 = null; if (Math.abs(dx) < 60) return; if (dx < 0 && canNext) $("#cal-n").click(); if (dx > 0) $("#cal-p").click(); };
    // итоги месяца
    const tkC = todayKey(), keys = []; for (let d = new Date(first); d.getMonth() === m && dkey(d) < tkC; d = addDays(d, 1)) keys.push(dkey(d)); // 2.1.465 (владелец): только завершённые дни, сегодня не считаем
    const logged = keys.filter((k) => dayEntries(k).length);
    const avg = logged.length ? logged.reduce((a, k) => a + totals(k).k, 0) / logged.length : 0;
    const inN = logged.filter((k) => status(k) === "in").length;
    const nd = !keys.length; // 1-е число: завершённых дней ещё нет
    $("#cal-sum").innerHTML = nd ? `<div class="stat"><span class="sl">С записями</span><b class="num">—</b><span class="ss">дней</span></div>
      <div class="stat"><span class="sl">В среднем</span><b class="num">—</b><span class="ss">ккал в день</span></div>
      <div class="stat"><span class="sl">В норме</span><b class="num">—</b><span class="ss">дней</span></div>` : `<div class="stat"><span class="sl">С записями</span><b class="num">${logged.length}<span class="u">из ${keys.length}</span></b><span class="ss">${plural(keys.length, "дня", "дней", "дней")}</span></div>
      <div class="stat"><span class="sl">В среднем</span><b class="num">${fmt(avg)}</b><span class="ss">ккал в день</span></div>
      <div class="stat"><span class="sl">В норме</span><b class="num">${inN}</b><span class="ss">${plural(inN, "день", "дня", "дней")}</span></div>`;
    if (calSel && fromKey(calSel).getMonth() !== m) calSel = null;
    drawCalDay();
  }
  function drawCalDay() {
    const tk = todayKey(), today = fromKey(tk);
    const jump = $("#cal-today"), hideJump = calSel === tk && calMonth.getFullYear() === today.getFullYear() && calMonth.getMonth() === today.getMonth();
    jump.disabled = hideJump;
    jump.setAttribute("aria-hidden", String(hideJump));
    const box = $("#cal-day");
    if (!calSel) { box.innerHTML = ""; return; }
    const k = calSel, t = totals(k), dn = dayNorm(k), n = dayEntries(k).length, d = fromKey(k);
    box.classList.remove("fade-sw"); void box.offsetWidth; box.classList.add("fade-sw");
    box.innerHTML = `<div class="card"><div class="c-head cd-head"><div><div class="cd-date">${d.getDate()} ${MON[d.getMonth()]}</div><div class="card-s" style="margin-top:3px">${cap(WDF[d.getDay()])} · ${n ? n + " " + plural(n, "запись", "записи", "записей") : "записей нет"}</div></div>${n ? `<span class="mtag k">${percentOf(t.k, dn)}% нормы</span>` : ""}</div>
      ${n ? `<div class="mid"><span class="num">${fmt(t.k)}</span><span class="u muted">ккал</span></div><div class="macros">${macroTags(t, true)}</div>${dotRow(24, "ink")}` : ""}
      ${n || foodDayOK(k) ? `<div class="btn-row" style="margin-top:20px"><button class="btn ${n ? "" : "ghost"}" id="cal-open">${n ? "Открыть день" : "Добавить еду в этот день"}</button></div>` : `<p class="note">${esc(diaryStartText())}</p>`}</div>`;
    if (n) setDots($(".drow", box), t.k, dn);
    const action = $("#cal-open"); if (action) action.onclick = () => { selDay = k; weekAnchor = fromKey(k); show("today"); if (!n) setTimeout(() => openAdd(), 350); };
  }

  // =====================================================================
  // PROFILE
  // =====================================================================
  function renderProfile() {
    const s = $("#s-profile"), p = S.profile, nm = norm(), auto = calcNorm(), t = p.train;
    const u = inTg && tg.initDataUnsafe && tg.initDataUnsafe.user;
    const trainTxt = t.n ? (t.days && t.days.length ? t.days.map((i) => ["Пн", "Вт", "Ср", "Чт", "Пт", "Сб", "Вс"][i]).join(", ") : `${t.n} × ${t.min} мин`) : "Нет";
    const allDays = Object.keys(S.days).filter((k) => S.days[k].length);
    const nEntries = allDays.reduce((a, k) => a + recCount(S.days[k]), 0);
    const sti = streakInfo(), streak = sti.n, pw = wrapOn() && new Date().getDate() <= 7 ? lastWrap() : null; // 2.1.331 (владелец): строка итогов в профиле только первую неделю месяца
    s.innerHTML = `<div class="top"><div><h1>Профиль</h1><div class="date">Настройки и норма</div></div></div>
      <div class="gap" style="height:24px"></div>
      <div class="card p-card">
        <div class="p-row">
          <button class="p-ava" id="pr-ava" aria-label="Сменить фото">${avatarInner()}<span class="p-ava-edit">${icon("cam")}</span></button>
          <div class="p-id">
            <div class="p-name-line">
              <b ${p.name ? "data-notr" : ""}>${esc(p.name || "Без имени")}</b>
              <button class="p-edit" id="pr-name" aria-label="Изменить имя">${icon("edit")}</button>
            </div>
            <span>${p.age}&nbsp;${plural(p.age, "год", "года", "лет")} · ${p.height}&nbsp;см · ${dec(p.weight)}&nbsp;кг</span>
          </div>
        </div>
        <div class="p-stats">
          <div><span>Рекорд</span><b class="num">${sti.best}<span class="u">${plural(sti.best, "день", "дня", "дней")}</span></b></div>
          <div><span>Уровень</span><b class="num">${gameLevel(achList()).lv}</b></div>
          <div><span>Записей</span><b class="num">${fmt(nEntries)}</b></div>
        </div>
      </div>
      <div class="gap"></div>
      <div class="grad g-cal tap" id="pr-norm" role="button">
        <div class="c-head"><span class="c-title"><span class="ic">${icon("flame")}</span>Норма</span><span class="chip" id="pr-chip"></span></div>
        <div class="big"><span class="num" id="pr-k">0</span><span class="of">ккал</span></div>
        <div class="p-tr" id="pr-tr" hidden>${icon("dumbbell")}<span id="pr-trt"></span></div>
        <div class="stats3"><div><span>Белки</span><b class="num"><span id="pr-p">0</span> г</b></div><div><span>Жиры</span><b class="num"><span id="pr-f">0</span> г</b></div><div><span>Углеводы</span><b class="num"><span id="pr-c">0</span> г</b></div></div>
      </div>
      ${premUse() ? `<div id="pr-prem-box">${prBoxHTML()}</div>` : ""}
      <div class="ptitle">Цель</div>
      <div class="list" style="margin-bottom:8px"><button class="prow" id="pr-plan"><span class="pi">${icon("flag")}</span><span class="pl"><b>Цель по весу</b><span>${planRowTxt()}</span></span><span class="pv">${icon("right")}</span></button>${pw ? `<button class="prow" id="pr-wrap"><span class="pi">${icon("trophy")}</span><span class="pl"><b>${pw.preview ? "Итоги месяца" : "Итоги прошлого месяца"}</b><span>${cap(MONN[pw.m])} ${pw.y}</span></span><span class="pv">${icon("right")}</span></button>` : ""}</div>
      ${segHTML("goal", [["gain", "Набор массы"], ["lose", "Похудение"], ["keep", "Поддержание"]], p.goal)}
      <p class="seg-note" id="pr-gnote"${p.manual.on ? "" : " hidden"}>При ручной норме не используется. Чтобы выбрать режим, выключи «Задать вручную».</p>
      <div class="ptitle">Параметры</div>
      <div class="list">
        ${prow("pa", "user", "Пол и возраст", (p.sex === "f" ? "Жен." : "Муж.") + ", " + p.age)}
        ${prow("ph", "equal", "Рост", p.height + " см")}
        ${prow("pw", "scale", "Вес", dec(p.weight) + " кг")}
        ${prow("pt", "dumbbell", "Тренировки", trainTxt)}
        ${prow("ps", "steps", "Шаги в день", p.steps ? fmt(p.steps) : "Не указано")}
      </div>
      <div class="ptitle">Расчёт нормы</div>
      <div class="list">
        <button class="prow" id="pc-t"><span class="pl"><b>Учитывать баланс недели</b><span>Недобор прошлых дней переносится на сегодня</span></span><span class="toggle ${S.settings.carry ? "on" : ""}"></span></button>
        <button class="prow" id="pm-t"><span class="pl"><b>Задать вручную</b><span>Если тренер или врач дал свои цифры</span></span><span class="toggle ${p.manual.on ? "on" : ""}"></span></button>
        <div id="pm-f" class="collapse ${p.manual.on ? "open" : ""}"><div><div style="padding:2px 0 16px">
          ${foodMacroFields(k => `data-m="${k}"`, { values: p.manual, expanded: true, mode: "numeric" })}
        </div></div></div>
      </div>
      <div class="ptitle">Оформление</div>
      ${segHTML("theme", [["auto", "Авто"], ["light", "Светлая"], ["dark", "Тёмная"]], S.settings.theme)}
      <div class="ptitle">Приложение</div>
      <button class="home-card" id="pr-home"><img src="logo.png?v=3" alt="Nomi"><span class="hc-t"><b>На рабочий стол</b><span>Nomi в одно касание</span></span><span class="hc-btn">${icon("plus")}</span></button>
      <div class="list">
        ${S.settings.dev ? `<button class="prow" id="pr-key"><span class="pi">${icon("key")}</span><span class="pl"><b>Ключ для разработки</b><span>${S.settings.key ? "Добавлен" : "Не задан"}</span></span><span class="pv">${icon("right")}</span></button>` : ""}
        <button class="prow" id="pr-lang"><span class="pi">${icon("globe")}</span><span class="pl"><b>Язык</b></span><span class="pv"><span data-notr>${LANG_NAMES[I18N.LANG]}</span>${icon("right")}</span></button>
        <button class="prow" id="d-redo"><span class="pi">${icon("refresh")}</span><span class="pl"><b>Пройти анкету заново</b><span>Пересчитать норму с нуля</span></span><span class="pv">${icon("right")}</span></button>
        <button class="prow" id="pr-sup"><span class="pi">${icon("chat")}</span><span class="pl"><b>Поддержка</b><span>Связаться с нами</span></span><span class="pv">${icon("right")}</span></button>
        <button class="prow" id="pr-priv"><span class="pi">${icon("shield")}</span><span class="pl"><b>Конфиденциальность</b><span>Обработка и хранение данных</span></span><span class="pv">${icon("right")}</span></button>
        <button class="prow danger" id="d-reset"><span class="pi t-pro">${icon("trash")}</span><span class="pl"><b>Удалить все данные</b><span>Записи еды, вес и настройки</span></span></button>
      </div>
      <p class="note" style="text-align:center;margin-top:20px">Nomi Fit · версия ${APP_VER}</p>`;
    updNormCard();
    // при ручной норме переключатель режима бледный и не нажимается (решение владельца 26.11)
    const goalOff = () => { const g = $('[data-seg="goal"]', s); if (g) g.classList.toggle("off", !!p.manual.on); $("#pr-gnote").hidden = !p.manual.on; const ps = $("#pr-plan .pl span"); if (ps) ps.textContent = planRowTxt(); };
    goalOff();
    // смена режима при цели по весу другого типа: сначала предупреждение, цель сбрасывается только после подтверждения (решение владельца 26.11)
    bindSeg(s, "goal", (v) => {
      const seg = $('[data-seg="goal"]', s), prev = p.goal;
      const apply = () => { p.goal = v; if (p.manual.on) { p.manual.on = false; $("#pm-t .toggle").classList.remove("on"); $("#pm-f").classList.remove("open"); } save(); updNormCard(); };
      if (!(S.plan && S.plan.type !== v)) { apply(); return; }
      let done = false;
      openSheet("Сменить цель?", goalWarnHTML(S.plan),
        `<div class="btn-row" style="margin:0"><button class="btn ghost" id="gs-no">Отмена</button><button class="btn danger" id="gs-yes">Сменить</button></div>`,
        { onClose: () => { if (done) return; $$("button", seg).forEach((x) => x.classList.toggle("on", x.dataset.v === prev)); placeKnob(seg); } });
      $("#gs-no").onclick = closeSheet;
      $("#gs-yes").onclick = () => { done = true; S.plan = null; delete S.planOff; apply(); haptic("medium"); closeSheet(); toast("Цель по весу сброшена"); };
    });
    bindSeg(s, "theme", (v) => { S.settings.theme = v; save(); clearTimeout(themeT); themeT = setTimeout(() => applyTheme(true), 280); }); // сначала доезжает пилюля, потом мягко меняется тема
    $$(".prow[data-ed]", s).forEach((b) => (b.onclick = () => editParam(b.dataset.ed)));
    $("#pr-ava").onclick = () => $("#f-ava").click();
    $("#pr-name").onclick = nameSheet;
    $("#pr-lang").onclick = langSheet;
    bindAi("pr");
    if (premUse() && (!PREM || Date.now() - premT > 60000)) loadMe(); // данные о подписке освежаем при каждом заходе в профиль
    $("#pm-t").onclick = () => {
      p.manual.on = !p.manual.on;
      if (p.manual.on && !p.manual.k) { const a = calcNorm(); Object.assign(p.manual, { k: a.k, p: a.p, f: a.f, c: a.c }); $$("[data-m]", s).forEach((i) => (i.value = p.manual[i.dataset.m])); }
      save(); haptic("sel"); $("#pm-t .toggle").classList.toggle("on", p.manual.on); $("#pm-f").classList.toggle("open", p.manual.on); updNormCard(); goalOff();
    };
    $$("[data-m]", s).forEach((i) => (i.oninput = () => { p.manual[i.dataset.m] = Math.max(0, parseInt(i.value, 10) || 0); save(); updNormCard(); }));
    $("#pc-t").onclick = () => { S.settings.carry = !S.settings.carry; save(); haptic("sel"); $("#pc-t .toggle").classList.toggle("on", S.settings.carry); lastVals.delete("wk"); };
    if ($("#pr-key")) $("#pr-key").onclick = keySheet;
    $("#pr-home").onclick = addHome;
    $("#pr-plan").onclick = () => {
      if (!p.manual.on) { openGoal(renderProfile); return; }
      // при ручной норме цель по весу не работает: сначала спрашиваем, ручная норма выключится
      openSheet("Цель по весу", `<div class="alert"><span class="ins-ic t-pro">${icon("flag")}</span><div><b>Ручная норма выключится</b>С целью по весу Nomi сам считает норму и ведёт к нужному весу по этапам. Цифры ручной нормы сохранятся, их можно включить снова.</div></div>`,
        `<div class="btn-row" style="margin:0"><button class="btn ghost" id="mg-no">Отмена</button><button class="btn" id="mg-yes">Продолжить</button></div>`);
      $("#mg-no").onclick = closeSheet;
      $("#mg-yes").onclick = () => { p.manual.on = false; save(); haptic("sel"); lastVals.clear(); refreshAll(); renderProfile(); setTimeout(() => openGoal(renderProfile), 60); };
    };
    if ($("#pr-wrap")) $("#pr-wrap").onclick = () => openWrap(pw);
    $("#d-redo").onclick = () => { // сначала спрашиваем: анкета пересчитает норму с нуля
      openSheet("Пройти анкету заново?", `<div class="alert"><span class="ins-ic t-pro">${icon("refresh")}</span><div><b>Норма будет рассчитана заново</b>${p.manual.on ? "Ручная норма выключится, её цифры сохранятся. " : ""}Записи еды и история веса останутся. Цель по весу сохранится, если не менять режим.</div></div>`, `<div class="btn-row" style="margin:0"><button class="btn ghost" id="rd-no">Отмена</button><button class="btn" id="rd-yes">Начать</button></div>`);
      $("#rd-no").onclick = closeSheet;
      $("#rd-yes").onclick = () => { closeSheet(); setTimeout(startOnboarding, 260); };
    };
    $("#d-reset").onclick = confirmReset;
    $("#pr-priv").onclick = privSheet;
    $("#pr-sup").onclick = supSheet;
  }
  function updNormCard() {
    const p = S.profile, nm = norm(), auto = calcNorm(), adj = GOALS[p.goal].adj;
    if (!$("#pr-k")) return;
    $("#pr-chip").textContent = p.manual.on ? "Задана вручную" : { gain: "Набор массы", lose: "Похудение", keep: "Поддержание" }[p.goal];
    // 2.1.345 (владелец): в профиле постоянная норма обычного дня (без тренировки и без переноса недели); что меняется по дням, видно на главной
    const tr = trainRest(), nb = norm(), rk = nb.k + tr.rest;
    countUp($("#pr-k"), rk, { key: "prk" }); countUp($("#pr-p"), nb.p, { key: "prp" }); countUp($("#pr-f"), nb.f, { key: "prf" }); countUp($("#pr-c"), Math.max(0, Math.round(nb.c + tr.rest / 4)), { key: "prc" });
    $("#pr-tr").hidden = !tr.on;
    if (tr.on) $("#pr-trt").textContent = `В день тренировки +${fmt(tr.plus)}\u00a0ккал`;
    $("#pr-norm").onclick = () => { haptic("light"); normSheet(); };
  }
  // норма обычного дня и добавка в день тренировки (та же арифметика, что в trainDelta)
  function trainSpread(day) {
    const n = S.profile.train.n, base = calcNorm(S.profile, S.plan, day), avg = base.train;
    const r10 = (x) => Math.round(x / 10) * 10, usual = r10(-avg);
    const rest = Math.max(usual, calorieFloor(S.profile) - base.k);
    const train = rest === usual ? r10(avg * 7 / n - avg) : r10(Math.max(0, -rest * (7 - n) / n));
    return { rest, train };
  }
  function trainRest() {
    if (!trainSet()) return { on: false, rest: 0, plus: 0 };
    const { rest, train } = trainSpread(); return { on: true, rest, plus: train - rest };
  }
  // окно «Норма»: откуда цифра, простыми словами
  function normSheet() {
    const p = S.profile, auto = calcNorm(), tr = trainRest(), P = (t) => `<p class="qa-t">${t}</p>`;
    let body;
    if (p.manual.on) body = P("Норма задана вручную.") + P(`По анкете получилось бы ${fmt(auto.k)}\u00a0ккал.`);
    else {
      const burn = Math.round((auto.tdee + tr.rest) / 10) * 10, d = Math.round(Math.abs(auto.k - auto.tdee) / 10) * 10;
      body = P(`В обычный день тело тратит около ${fmt(burn)}\u00a0ккал.`);
      if (d < 10) body += P("Норма равна этому расходу, поэтому вес держится.");
      else if (auto.k > auto.tdee) body += P(`Для набора массы норма на ${fmt(d)}\u00a0ккал больше, поэтому вес понемногу растёт.`);
      else body += P(`Для похудения норма на ${fmt(d)}\u00a0ккал меньше, недостающее тело берёт из запасов.`);
      if (tr.on) body += P(`В день тренировки тело тратит больше, поэтому норма на ${fmt(tr.plus)}\u00a0ккал выше.`);
      if (p.adapt && p.adapt.r) body += P("Расход уточнён по твоим записям и весу.") + `<button class="lnk" id="pr-unadapt">Сбросить уточнение</button>`;
    }
    openSheet("Норма", body, `<button class="btn" id="qa-ok">Понятно</button>`);
    $("#qa-ok").onclick = closeSheet;
    const ua = $("#pr-unadapt"); if (ua) ua.onclick = () => { haptic("light"); delete p.adapt; save(); closeSheet(); renderProfile(); toast(`Норма по формуле: ${fmt(norm().k)} ккал`); };
  }
  const prow = (ed, ic, l, v) => `<button class="prow" data-ed="${ed}"><span class="pi">${icon(ic)}</span><span class="pl"><b>${l}</b></span><span class="pv">${esc(v)}${icon("right")}</span></button>`;
  $("#f-ava").addEventListener("change", async (e) => {
    const f = e.target.files[0]; e.target.value = ""; if (!f) return;
    try { const { full } = await compress(f, 320, 0, true); S.profile.avatar = full; save(); haptic("ok"); renderProfile(); toast("Фото обновлено"); } catch (err) { toast("Не удалось открыть фото"); }
  });
  function addHome() {
    haptic("light");
    if (inTg && tg.addToHomeScreen && tg.isVersionAtLeast && tg.isVersionAtLeast("8.0")) {
      // сначала спрашиваем Telegram, можно ли добавить: если иконка уже есть или Telegram не умеет, говорим об этом, а не молчим
      let done = false;
      const manual = () => { if (done) return; done = true; homeHow(); };
      // iPhone: Telegram открывает Safari со страницей добавления (на проверку статуса не отвечает).
      // Если за 1,5 с приложение не ушло в фон, значит Telegram ничего не открыл: показываем инструкцию
      if (/ios|macos/.test(String(tg.platform || ""))) {
        let gone = false; const off = () => (gone = true);
        document.addEventListener("visibilitychange", off, { once: true }); window.addEventListener("blur", off, { once: true });
        try { tg.addToHomeScreen(); } catch (e) {}
        setTimeout(() => { document.removeEventListener("visibilitychange", off); window.removeEventListener("blur", off); if (!gone && document.visibilityState === "visible") homeHow(); }, 1500);
        return;
      }
      if (!addHome.ev) { addHome.ev = 1; try { tg.onEvent("homeScreenAdded", () => toast("Nomi добавлен на рабочий стол")); } catch (e) {} }
      try {
        if (tg.checkHomeScreenStatus) {
          tg.checkHomeScreenStatus((st) => {
            if (done) return; done = true;
            if (st === "added") toast("Nomi уже есть на рабочем столе");
            else if (st === "unsupported") { done = false; manual(); }
            else tg.addToHomeScreen();
          });
          setTimeout(manual, 900); // Telegram не ответил
        } else { done = true; tg.addToHomeScreen(); }
        return;
      } catch (e) { manual(); return; }
    }
    homeHow();
  }
  function homeHow() {
    const ios = /iPhone|iPad/.test(navigator.userAgent);
    openSheet("На рабочий стол", `<div class="hs-big"><img src="logo.png?v=3" alt=""><b>Nomi</b></div>
      <div class="card"><div class="card-t">Как добавить</div><div class="card-s" style="margin-top:8px;line-height:1.6">${inTg && /ios|macos/.test(String(tg.platform || "")) ? "Открой меню (три точки справа сверху) и выбери «Добавить на экран Домой»." : inTg ? "Обнови Telegram до последней версии: тогда кнопка добавит иконку сама.<br><br>Или открой меню бота (три точки сверху) и выбери «Добавить на экран Домой»." : ios ? "1. Нажми «Поделиться» внизу Safari.<br>2. Выбери «На экран Домой».<br>3. Нажми «Добавить»." : "1. Открой меню браузера (три точки).<br>2. Выбери «Добавить на главный экран».<br>3. Подтверди."}</div></div>`, `<button class="btn" id="hs-ok">Понятно</button>`);
    $("#hs-ok").onclick = closeSheet;
  }
  // выбор языка: «как в Telegram» или один из четырёх; названия языков не переводятся
  const LANG_NAMES = { ru: "Русский", en: "English", kk: "Қазақша", uz: "O‘zbekcha" };
  // конфиденциальность прямо в приложении (privacy.html остаётся для BotFather)
  const PRIV = [["Где хранятся данные", "Дневник питания, вес, цели, настройки и фото профиля хранятся на устройстве пользователя и на сервере Nomi. Серверная копия обеспечивает доступ к дневнику с разных устройств и его сохранность при смене устройства. Резервная копия без фотографий хранится в облачном хранилище Telegram. Данные не продаются и не передаются третьим лицам."],["Фото и описание еды", "Фотографии и текстовые описания еды передаются на сервер исключительно для распознавания и направляются в нейросеть Google Gemini напрямую или через сервис OpenRouter. На сервере они не сохраняются. Уменьшенные копии фотографий блюд хранятся только на устройстве, на котором они сделаны. При сканировании штрихкода его номер отправляется в открытую базу Open Food Facts для получения пищевой ценности продукта, другие данные пользователя при этом не передаются."],["Голосовой ввод", "При диктовке голос передаётся в Cloudflare Workers AI для перевода в текст. Если исчерпан лимит Cloudflare, запись может быть обработана Google Gemini через OpenRouter. Nomi не сохраняет аудио. Текст можно проверить и отредактировать перед добавлением в дневник."],["Напоминания", "Для отправки напоминаний сервер хранит имя пользователя в Telegram и краткую сводку дня: язык, пол, часовой пояс, калории и белок за день, серию, цель, дату последнего взвешивания, дни тренировок и обычное время записей. Пользователь может отказаться от напоминаний командой /stop в чате с ботом."],["Оплата", "Оплата Nomi Plus производится звёздами Telegram. Платёж обрабатывает Telegram, платёжные данные пользователя Nomi недоступны. Сервер хранит только срок действия подписки и идентификатор платежа."],["Приглашения", "Если пользователь пришёл по приглашению, сервер хранит, кто его пригласил, чтобы начислить подарочные дни Nomi Plus."],["Итоги месяца", "При публикации итогов месяца в сторис изображение временно хранится на сервере не более 3 дней для загрузки в Telegram."],["Ошибки", "При сбоях в работе приложения сервер сохраняет текст ошибки, версию приложения и тип устройства. Имя пользователя и записи дневника при этом не сохраняются."],["Удаление", "Функция «Удалить все данные» в профиле удаляет дневник с устройства, сервера и облачного хранилища Telegram."], ["Материалы", "Анимированные эмодзи: Noto Emoji, Google, лицензия CC BY 4.0."]];
  // поддержка: окно с пояснением, «Написать» → бот присылает приветствие в чат, приложение открывает чат с ботом и сворачивается
  function supSheet() {
    stAdd("v_sup");
    haptic("light");
    openSheet("Поддержка", `<div class="sup"><div class="sup-ic">${icon("chat")}</div><p>Ответим на вопросы и поможем решить проблему.</p><p>Обращение откроется в чате с ботом Nomi Fit, ответ придёт туда же.</p></div>`,
      `<div class="btn-row" style="margin:0"><button class="btn ghost" id="sp-no">Отмена</button><button class="btn" id="sp-go">Написать</button></div>`);
    $("#sp-no").onclick = closeSheet;
    $("#sp-go").onclick = async () => {
      if (DEMO) { toast("В демо поддержка недоступна"); return; }
      const b = $("#sp-go"); b.disabled = true; haptic("medium");
      // бот сначала присылает «Напиши, что случилось…», потом открываем чат: человек сразу видит, что можно писать
      if (API && inTg && tg.initData) await Promise.race([fetch(API.replace(/\/$/, "") + "/support", { method: "POST", keepalive: true, headers: { "X-Init-Data": tg.initData }, body: JSON.stringify({ lang: I18N.LANG }) }).catch(() => {}), new Promise((ok) => setTimeout(ok, 2500))]);
      const link = "https://t.me/nomifit_bot";
      closeSheet();
      if (inTg && tg.openTelegramLink) { tg.openTelegramLink(link); setTimeout(() => { try { tg.close(); } catch (e) {} }, 400); }
      else window.open(link, "_blank", "noopener");
    };
  }
  function privSheet() {
    stAdd("v_priv");
    haptic("light");
    openSheet("Конфиденциальность", `<div class="priv">${PRIV.map(([t, x]) => `<div class="pv-b"><b>${t}</b><p>${x}</p></div>`).join("")}</div>`, "");
  }
  function langSheet() {
    haptic("light");
    const cur = I18N.pref && I18N.pref !== "auto" ? I18N.pref : "auto";
    const opt = (v, name, sub) => `<button class="prow" data-lang="${v}"><span class="pl"><b data-notr>${name}</b>${sub ? `<span>${sub}</span>` : ""}</span>${v === cur ? `<span class="pv">${icon("check")}</span>` : ""}</button>`;
    openSheet("Язык", `<div class="list">${opt("auto", "Как в Telegram", `<span data-notr>${LANG_NAMES[I18N.auto()]}</span>`).replace('<b data-notr>Как в Telegram</b>', "<b>Как в Telegram</b>")}${["ru", "en", "kk", "uz"].map((l) => opt(l, LANG_NAMES[l])).join("")}</div>`);
    $$("#sh-body [data-lang]").forEach((b) => (b.onclick = () => {
      const v = b.dataset.lang; if (v === cur) { closeSheet(); return; }
      const prev = cur; window.NOMI_RELANG_FAIL = () => { I18N.setLang(prev); S.settings.lang = prev; save(); renderProfile(); toast("Не удалось загрузить язык. Проверь интернет и попробуй ещё раз."); };
      haptic("sel"); I18N.setLang(v); S.settings.lang = v; save();
      // переводим всё, что уже на экране, и закрываем окно: без перезагрузки, прокрутка остаётся на месте
      // 2.1.289: название языка в строке профиля обновляем, когда язык уже применён (файл перевода мог догружаться)
      I18N.relang(v === "auto" ? I18N.auto() : v, () => { const e = $("#pr-lang .pv span"); if (e) e.textContent = LANG_NAMES[I18N.LANG]; });
      closeSheet(); renderProfile(); lastSync = ""; serverSync();
    }));
  }
  function nameSheet() {
    openSheet("Имя", `<label class="field"><span>Твоё имя</span><input id="nm-in" maxlength="20" value="${esc(S.profile.name)}" placeholder="Имя"></label>${S.profile.avatar ? `<div class="list" style="margin-top:12px"><button class="prow danger" id="nm-ava"><span class="pi t-pro">${icon("trash")}</span><span class="pl"><b>Удалить фото профиля</b></span></button></div>` : ""}`, `<button class="btn" id="nm-save">Сохранить</button>`);
    setTimeout(() => $("#nm-in") && $("#nm-in").focus(), 350);
    $("#nm-save").onclick = () => { S.profile.name = $("#nm-in").value.trim(); save(); closeSheet(); haptic("ok"); renderProfile(); };
    if ($("#nm-ava")) $("#nm-ava").onclick = () => { const old = S.profile.avatar; S.profile.avatar = ""; save(); closeSheet(); renderProfile(); toast("Фото удалено", () => { S.profile.avatar = old; save(); renderProfile(); }); };
  }
  function editWeightParam(resume) {
    const back = typeof resume === "number", st = { weight: back ? resume : S.profile.weight };
    const body = `<div class="nrow"><span><b>Вес</b></span>${stepperHTML("weight", st.weight, "кг", 0.5)}</div>${weightErrorHTML}` + (manualOn() ? '<p class="note">При ручной норме эти данные не меняют норму.</p>' : '');
    const foot = '<button class="btn" id="ep-save">Сохранить</button>';
    if (back && sheetOpen) setSheet("Вес", body, foot, null, -1); else openSheet("Вес", body, foot);
    bindWeightGuard(st, "weight", "#ep-save", null, editWeightParam, (w, day) => {
      if (w === S.profile.weight) { closeSheet(); return; }
      const k0 = norm().k;
      recordWeight(w, day); closeSheet(); save(); haptic("ok"); renderProfile(); renderWeek(); toast(norm().k !== k0 ? "Норма пересчитана" : "Сохранено");
    });
  }
  function editParam(which) {
    if (which === "pw") return editWeightParam();
    const p = S.profile;
    const st = { age: p.age, height: p.height, weight: p.weight, sex: p.sex, train: Object.assign({}, p.train, { days: (p.train.days || []).slice() }), steps: p.steps };
    let body = "";
    if (which === "pa") body = `<div class="nrow"><span><b>Пол</b></span>${segHTML("sx", [["m", "Мужской"], ["f", "Женский"]], st.sex)}</div><div class="nrow"><span><b>Возраст</b></span>${stepperHTML("age", st.age, "")}</div>`;
    if (which === "ph") body = `<div class="nrow"><span><b>Рост</b></span>${stepperHTML("height", st.height, "см")}</div>`;
    if (which === "pt" || which === "ps") body = trainFields(st) + `<p class="note">Тренировки и шаги добавляют к норме средний расход за день. Например, 3 силовые по часу дают около ${fmt((3 * 60 * 5 * 3.5 * p.weight) / 200 / 7)} ккал в день.</p>`;
    if (manualOn()) body += `<p class="note">При ручной норме эти данные не меняют норму.</p>`;
    openSheet({ pa: "Пол и возраст", ph: "Рост", pt: "Активность", ps: "Активность" }[which], body, `<button class="btn" id="ep-save">Сохранить</button>`);
    const root = $("#sh-body");
    bindSteppers(root, st, { age: [14, 90], height: [130, 220] });
    bindSeg(root, "sx", (v) => (st.sex = v));
    bindTrain(root, st);
    $("#ep-save").onclick = () => {
      const before = JSON.stringify([p.age, p.height, p.weight, p.sex, p.train, p.steps]), k0 = norm().k;
      Object.assign(p, { age: st.age, height: st.height, weight: st.weight, sex: st.sex, train: st.train, steps: st.steps });
      closeSheet();
      if (JSON.stringify([p.age, p.height, p.weight, p.sex, p.train, p.steps]) === before) return;
      save(); haptic("ok"); renderProfile(); renderWeek(); toast(norm().k !== k0 ? "Норма пересчитана" : "Сохранено");
    };
  }
  function keySheet() {
    const back = sheetOpen && cur !== "profile" ? () => renderAdd(-1) : null;
    const body = `<div class="card"><div class="card-t">Как получить ключ</div>
        <div class="card-s" style="margin-top:8px">1. Открой Google AI Studio и войди в Google-аккаунт.<br>2. Нажми «Create API key» и скопируй ключ.<br>3. Вставь его сюда и нажми «Проверить».</div>
        <div class="btn-row"><button class="btn sm ghost" id="k-link">Открыть AI Studio ${icon("right")}</button></div></div>
      <div class="gap"></div>
      <label class="field"><span>Ключ Gemini API</span><input id="k-in" type="password" placeholder="AIza…" value="${esc(S.settings.key)}" autocomplete="off" spellcheck="false"></label>
      <div class="gap" style="height:10px"></div>
      <label class="field"><span>Модель</span><input id="k-model" value="${esc(S.settings.model)}" spellcheck="false"></label>
      <p class="note">Ключ хранится только на этом устройстве и в твоём Telegram. Фото отправляются в Google для распознавания.</p>`;
    const foot = `<div class="btn-row" style="margin:0"><button class="btn ghost" id="k-test">Проверить</button><button class="btn" id="k-save">Сохранить</button></div>`;
    if (sheetOpen) setSheet("Распознавание фото", body, foot, back, 1); else openSheet("Распознавание фото", body, foot);
    $("#k-link").onclick = () => { const u = "https://aistudio.google.com/apikey"; if (inTg) tg.openLink(u); else window.open(u, "_blank", "noopener"); };
    $("#k-test").onclick = testKey;
    $("#k-save").onclick = () => {
      S.settings.key = $("#k-in").value.trim(); S.settings.model = $("#k-model").value.trim() || "gemini-flash-latest"; save(); haptic("ok");
      toast(S.settings.key ? "Ключ сохранён" : "Ключ удалён");
      if (back) back(); else { closeSheet(); if (cur === "profile") renderProfile(); }
    };
  }
  async function testKey() {
    const key = $("#k-in").value.trim(), model = $("#k-model").value.trim() || "gemini-flash-latest";
    if (!key) { toast("Сначала вставь ключ"); return; }
    const b = $("#k-test"); b.innerHTML = `<span class="spin dark"></span>`;
    try {
      const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`, { method: "POST", headers: { "Content-Type": "application/json", "x-goog-api-key": key }, body: JSON.stringify({ contents: [{ parts: [{ text: "Ответь одним словом: ок" }] }] }) });
      if (r.ok) { haptic("ok"); toast("Ключ работает"); S.settings.key = key; S.settings.model = model; save(); }
      else { haptic("err"); toast(r.status === 404 ? "Модель не найдена" : r.status === 429 ? "Лимит исчерпан" : "Ключ не подходит"); }
    } catch (e) { haptic("err"); toast("Нет соединения"); }
    b.textContent = "Проверить";
  }
  // предупреждение перед сбросом цели по весу (смена режима в профиле, анкета заново, «Удалить цель»)
  function planRowTxt() { return manualOn() ? "Не используется при ручной норме" : !S.plan && S.profile.goal === "keep" ? "При поддержании не нужна" : S.plan ? "До " + dec(S.plan.target) + " кг · " + Math.round(planInfo().done * 100) + "% пути" : "Не задана"; }
  function goalWarnHTML(pl) { const what = `${pl.type === "lose" ? "Похудение" : "Набор массы"} до ${dec(pl.target)} кг`; return `<div class="alert"><span class="ins-ic t-pro">${icon("flag")}</span><div><b>Текущая цель будет сброшена</b>${esc(what)} и этапы удалятся. Записи еды и история веса останутся. Новую цель можно поставить в любой момент.</div></div>`; }
  function confirmReset() {
    const base = SM.rev;
    openSheet("Удалить всё?", `<div class="alert"><span class="ins-ic t-pro">${icon("trash")}</span><div><b>Это нельзя отменить</b>Записи еды, история веса, «Мои блюда», наборы и настройки будут удалены.</div></div>`,
      `<div class="btn-row" style="margin:0"><button class="btn ghost" id="rs-no">Отмена</button><button class="btn danger" id="rs-yes">Удалить</button></div>`);
    $("#rs-no").onclick = closeSheet;
    $("#rs-yes").onclick = async (ev) => {
      const btn = ev.currentTarget; btn.disabled = true;
      const result = await svWipe(base);
      if (result !== true) {
        if (btn.isConnected) closeSheet();
        haptic("err");
        toast(result === "changed" ? "Дневник изменился. Проверь записи и подтверди удаление снова." : "Удаление не подтверждено. Попробуй ещё раз.");
        if (result === "changed" || SM.wipeUnclear) svPull(); // старый запрос мог пройти: сначала сверяем дневник, но не повторяем удаление
        return;
      }
      addDraftForget();
      const theme = S.settings.theme; S = defaults(); S.settings.theme = theme; S.ep = Date.now(); save();
      if (CS) { try { CS.getKeys((e, keys) => { if (keys && keys.length) CS.removeItems(keys); }); } catch (e) {} }
      closeSheet(); lastVals.clear(); haptic("medium"); selDay = todayKey(); weekAnchor = null; calMonth = null; calSel = null; startOnboarding();
    };
  }

  // ---------- быстрые действия «+»: одно касание, удержание и выбор одним движением ----------
  const QUICK_ADD = [
    { id: "text", text: "Описать словами", icon: "sparkles" },
    { id: "mine", text: "Мои блюда", icon: "star" },
    { id: "photo", text: "Снять фото", icon: "cam" },
    { id: "manual", text: "Ввести вручную", icon: "edit" },
    { id: "barcode", text: "Штрихкод", icon: "barcode" },
  ];
  function quickChoices() {
    // Сохранили еду, а не просто открыли окно. Набор и распознанная тарелка считаются одним выбором.
    const day = new Date(), history = [], seen = new Set();
    const pick = (e) => {
      switch (e.src) {
        case "text": case "photo": case "manual": case "barcode": case "mine": return e.src;
        case "label": return "barcode";
        case "combo": return "mine";
        // Старые порции из «Моих блюд» с весом сохранялись с меткой db.
        case "db": return S.my.some((f) => f.n === e.n) ? "mine" : "";
        default: return "";
      }
    };
    for (let i = 0; i < 14 && history.length < 24; i++) {
      const entries = [...dayEntries(dkey(addDays(day, -i)))].sort((a, b) => (b.t || 0) - (a.t || 0));
      for (const e of entries) {
        const id = pick(e);
        if (!id || (e.b && seen.has(e.b))) continue;
        if (e.b) seen.add(e.b);
        history.push(id);
        if (history.length === 24) break;
      }
    }
    const count = (id) => history.filter((x) => x === id).length;
    const recent = (id) => history.indexOf(id);
    return [...QUICK_ADD].sort((x, y) => count(y.id) - count(x.id) || recent(x.id) - recent(y.id)).slice(0, 3);
  }
  function quickLaunch(id) {
    stAdd("v_qplus");
    if (id === "photo") {
      if (!openAdd()) return;
      // Use the normal entry point, including the existing limit, camera, and fallback.
      const camera = $("#h-cam");
      if (camera) camera.click();
      return;
    }
    openAdd(id);
  }

  // ---------- nav ----------
  document.addEventListener("touchstart", () => {}, { passive: true }); // стили нажатия на iPhone
  {
    const fab = $("#fab"), HOLD = 300, SLOP = 12;
    let press = null, layer = null, fading = null, active = null, mute = 0;
    const selectable = (x, y) => layer && ($$(".qadd-slot", layer).find((slot) => {
      const r = slot.getBoundingClientRect();
      return x >= r.left && x <= r.right && y >= r.top && y <= r.bottom;
    }) || null);
    const highlight = (x, y) => {
      const next = selectable(x, y);
      if (next === active) return;
      if (active) active.classList.remove("on");
      active = next;
      if (active) { active.classList.add("on"); haptic("sel"); }
    };
    const reset = (swallow = false) => {
      const st = press;
      if (!st) return;
      clearTimeout(st.timer);
      if (swallow || layer) mute = performance.now() + 650;
      press = null;
      active = null;
      if (layer) {
        const old = layer;
        layer = null; // Выбор отключается сразу, даже пока меню ещё видно.
        if (!old.classList.contains("qadd-on") || matchMedia("(prefers-reduced-motion: reduce)").matches) old.remove();
        else {
          fading?.remove();
          fading = old;
          old.classList.remove("qadd-on");
          old.classList.add("qadd-out");
          setTimeout(() => {
            old.remove();
            if (fading !== old) return;
            fading = null;
            if (!layer) fab.classList.remove("qadd-held");
          }, 430);
        }
      }
      fab.classList.remove("prs");
      if (!fading) fab.classList.remove("qadd-held");
      if (fab.hasPointerCapture(st.id)) try { fab.releasePointerCapture(st.id); } catch (e) {}
    };
    const reveal = (st) => {
      if (press !== st) return;
      if (sheetOpen || camClose || $("#tabbar").classList.contains("hide") || document.hidden) { reset(true); return; }
      fab.classList.remove("prs");
      const r = fab.getBoundingClientRect();
      if (r.bottom > innerHeight + 1 || r.top < 120) { reset(true); return; }
      const options = quickChoices(), w = fab.offsetWidth;
      const right = innerWidth - (r.left + r.width / 2 + w / 2), top = r.top + r.height / 2 - w / 2;
      layer = document.createElement("div");
      layer.className = "qadd-layer";
      layer.style.setProperty("--q-right", Math.max(10, right) + "px");
      layer.style.setProperty("--q-bottom", (innerHeight - top) + "px");
      layer.style.setProperty("--q-fab", w + "px");
      layer.style.setProperty("--q-start-scale", (r.width / w).toFixed(3));
      layer.innerHTML = `<div class="qadd-dim"></div><div class="qadd-list" role="group" aria-label="Быстро добавить">${options.map((item, i) =>
        `<div class="qadd-slot" data-quick="${item.id}" style="--q-i:${options.length - 1 - i}"><div class="qadd-enter"><div class="qadd-row"><b>${item.text}</b><span class="qadd-ic">${icon(item.icon)}</span></div></div></div>`).join("")}</div><span class="qadd-x" aria-hidden="true">${icon("plus")}</span>`;
      fading?.remove();
      fading = null;
      const shown = layer;
      document.body.appendChild(shown);
      raf2(() => { if (layer === shown) shown.classList.add("qadd-on"); });
      fab.classList.add("qadd-held");
      haptic("light");
    };
    fab.onclick = (e) => {
      if ((e.detail !== 0 || e.pointerType) && performance.now() < mute) { e.preventDefault(); return; }
      if (press) return;
      haptic("medium"); openAdd();
    };
    fab.addEventListener("contextmenu", (e) => e.preventDefault());
    fab.addEventListener("pointerdown", (e) => {
      if (!e.isPrimary || e.button !== 0 || press || sheetOpen || camClose) return;
      mute = 0;
      const st = { id: e.pointerId, x: e.clientX, y: e.clientY, timer: 0 };
      press = st;
      fab.classList.add("prs");
      try { fab.setPointerCapture(st.id); } catch (err) {}
      st.timer = setTimeout(() => reveal(st), HOLD);
    });
    window.addEventListener("pointerdown", (e) => {
      if (press && e.pointerId !== press.id) reset(true);
    }, true);
    window.addEventListener("pointermove", (e) => {
      if (!press || e.pointerId !== press.id) return;
      if (layer) highlight(e.clientX, e.clientY);
      else if (Math.hypot(e.clientX - press.x, e.clientY - press.y) > SLOP) reset(true);
    }, true);
    window.addEventListener("pointerup", (e) => {
      if (!press || e.pointerId !== press.id) return;
      const id = selectable(e.clientX, e.clientY)?.dataset.quick;
      const wasHeld = !!layer;
      const st = press;
      reset(wasHeld || Math.hypot(e.clientX - st.x, e.clientY - st.y) > SLOP);
      if (!id || sheetOpen || camClose) return;
      if (e.cancelable) e.preventDefault();
      quickLaunch(id);
    }, true);
    for (const type of ["pointercancel", "lostpointercapture"]) fab.addEventListener(type, (e) => { if (press?.id === e.pointerId) reset(true); });
    window.addEventListener("blur", () => reset(true));
    window.addEventListener("resize", () => reset(true));
    window.visualViewport?.addEventListener("resize", () => reset(true));
    document.addEventListener("visibilitychange", () => { if (document.hidden) reset(true); });
    document.addEventListener("keydown", (e) => { if (e.key === "Escape" && press) reset(true); });
  }
  $$(".tab").forEach((b) => (b.onclick = () => {
    const id = b.dataset.tab; haptic("light");
    if (id === "today" && cur === "today") { window.scrollTo({ top: 0, behavior: "smooth" }); if (selDay !== todayKey()) selectDay(todayKey()); return; }
    // повторное нажатие на открытую вкладку: плавно наверх, в календаре ещё и к текущему месяцу
    if (id === cur) { window.scrollTo({ top: 0, behavior: "smooth" }); if (id === "calendar" && calMonth) { calMonth = null; calSel = null; renderCalendar(); } return; }
    if (id === "calendar") { calMonth = null; calSel = null; }
    if (!reduced) { b.classList.remove("draw"); void b.offsetWidth; b.classList.add("draw"); } // 2.1.221: иконка вкладки прорисовывается заново
    show(id);
  }));
  let hiddenAt = 0, lastToday = todayKey();
  setInterval(() => { if (document.visibilityState === "visible" && lastToday !== todayKey()) document.dispatchEvent(new Event("visibilitychange")); }, 60000);
  // 19.12 (владелец: в 00:01 цифры обнулились, а в полоске дней осталась пятница): ровно в полночь сразу переходим на новый день, не ждём минуту
  (function midnight() { const n = new Date(), m = new Date(n.getFullYear(), n.getMonth(), n.getDate() + 1, 0, 0, 1); setTimeout(() => { if (document.visibilityState === "visible" && lastToday !== todayKey()) document.dispatchEvent(new Event("visibilitychange")); midnight(); }, Math.min(m - n, 2 ** 31 - 1)); })();
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") { hiddenAt = Date.now(); if (SM.dirty) { clearTimeout(svT); svPush(true); } }
    else {
      if (svBooted && Date.now() - hiddenAt > 5000) svPull();
      const tk = todayKey(); coachLater(1500); trackDay();
      if (premUse() && !DEMO && Date.now() - premT > 20000) loadMe(); // в т. ч. окно «приглашение принято», если друг записал еду, пока нас не было
      if (lastToday !== tk) { rollDay(); if (cur === "today" && !sheetOpen) { buildToday(); return; } }
      if (cur === "today" && !sheetOpen && Date.now() - hiddenAt > 10 * 60 * 1000) buildToday();
    }
  });

  // ---------- init ----------
  // ---------- переезд на свой адрес ----------
  // У каждого адреса своё хранилище на телефоне, поэтому со старого адреса уходим только после того, как сервер подтвердил,
  // что дневник сохранён. Тема и язык едут в адресе. Пока MOVE_TO пустой, ничего не происходит.
  const MOVE = window.NOMI_MOVE || { from: "edennee-site.github.io", to: "https://nomi-fit.edennee.uz" };
  // веб-версия Telegram (в браузере) общается с приложением через iframe и может не принять чужой адрес: её не переводим
const willMove = () => !!MOVE.to && !DEMO && inTg && !!tg.initData && location.hostname === MOVE.from && !/^web/.test(String(tg.platform || ""));
  async function moveSite() {
    try {
      if (S.onboarded) {
        if (!svCan()) return false;
        // дневник уже на сервере и с тех пор не менялся: переходим сразу, без лишнего запроса
        if (SM.rev > 0 && !SM.dirty) { /* ничего отправлять не нужно */ } else {
        SM.dirty = true; smSave();
        await Promise.race([svPush(true), new Promise((ok) => setTimeout(ok, 6000))]); // одна попытка; при конфликте svPush сам объединяет и досылает
        if (SM.dirty || !(SM.rev > 0)) return false; // сервер не подтвердил: остаёмся на старом адресе, попробуем при следующем открытии
        }
      }
      const q = new URLSearchParams(location.search);
      q.delete("mvback"); q.set("mvdone", "1"); // новый адрес больше не отправит сюда же (иначе новичок без дневника ходил бы по кругу)
      q.set("mvt", S.settings.theme || "auto");
      let lp = "auto"; try { lp = localStorage.getItem("nomi-lang") || "auto"; } catch (e) {}
      q.set("mvl", lp);
      location.replace(MOVE.to.replace(/\/$/, "") + "/?" + q.toString() + location.hash);
      return true;
    } catch (e) { return false; }
  }
  // Обратный мост (после смены ссылки в BotFather на новый адрес): человек, который ещё ни разу не проходил через старый адрес,
  // открывает новый с пустым телефоном. Если и на сервере у него пусто, один раз заглядываем на старый адрес: там его дневник
  // уходит на сервер, и он возвращается сюда (moveSite). Если на старом адресе тоже пусто, сразу назад. Каждый телефон делает это не больше раза.
  const OLD_URL = window.NOMI_OLD || "https://edennee-site.github.io/nomi/";
  const MVCHK = KEY + ".mvchk";
  const onNew = () => { try { return !!MOVE.to && !DEMO && inTg && !!tg.initData && location.hostname === new URL(MOVE.to).hostname && !/^web/.test(String(tg.platform || "")); } catch (e) { return false; } };
  async function moveBack() {
    return false; // 28.11: старый адрес edennee-site.github.io отключён (аккаунт GitHub заблокирован), обратный мост выключен навсегда
    if (!onNew() || S.onboarded || SM.rev > 0) return false; // eslint-disable-line no-unreachable
    let done = false; try { done = !!localStorage.getItem(MVCHK); } catch (e) {}
    const mark = () => { try { localStorage.setItem(MVCHK, "1"); } catch (e) {} };
    if (done || MVDONE) { mark(); return false; }
    const { st, j } = await Promise.race([svCall({ op: "get" }, 4000), new Promise((ok) => setTimeout(() => ok({ st: 0, j: {} }), 4500))]);
    if (st !== 200) return false; // сервер не ответил: обычный запуск, проверим в следующий раз
    if (j.rev && j.data) { mark(); return false; } // дневник уже на сервере (или «Удалить всё»): обычный запуск, svBoot его заберёт
    // отметку ставим только по возвращении (?mvdone=1): если старый адрес не смог отправить дневник, он откроется сам, а в следующий раз попробуем снова
    location.replace(OLD_URL + "?mvback=1" + location.hash);
    return true;
  }
  // на новом адресе: тема и язык со старого
  let MVDONE = false;
  const MV = (() => { try { const q = new URLSearchParams(location.search); MVDONE = q.get("mvdone") === "1"; if (MVDONE) { q.delete("mvdone"); history.replaceState(null, "", location.pathname + (q.toString() ? "?" + q.toString() : "") + location.hash); } if (!q.has("mvt") && !q.has("mvl")) return null; const o = { t: q.get("mvt"), l: q.get("mvl") }; q.delete("mvt"); q.delete("mvl"); const qs = q.toString(); history.replaceState(null, "", location.pathname + (qs ? "?" + qs : "") + location.hash); return o; } catch (e) { return null; } })();
  if (MV && MV.l && /^(auto|ru|en|kk|uz)$/.test(MV.l)) { try { localStorage.setItem("nomi-lang", MV.l); I18N.setLang(MV.l); I18N.relang(MV.l === "auto" ? I18N.auto() : MV.l); } catch (e) {} }
  function init() {
    load(); trackDay();
    if (inTg) {
      try {
        tg.ready(); tg.expand(); if (tg.disableVerticalSwipes) tg.disableVerticalSwipes();
        // только вертикально (решение владельца 26.11): Telegram 8.0+ закрепляет текущее положение, поэтому закрепляем, когда экран вертикальный
        try { if (tg.lockOrientation && tg.isVersionAtLeast && tg.isVersionAtLeast("8.0")) { const lockV = () => { if (innerHeight >= innerWidth) { try { tg.lockOrientation(); } catch (e) {} window.removeEventListener("resize", lockV); } }; lockV(); window.addEventListener("resize", lockV); } } catch (e) {}
        tg.BackButton.onClick(goBack);
        tg.onEvent("themeChanged", () => { if (S.settings.theme === "auto") applyTheme(true); });
        const setTop = () => { const ci = tg.contentSafeAreaInset || {}; document.documentElement.style.setProperty("--tg-top", (ci.top || 0) + "px"); };
        setTop(); tg.onEvent("contentSafeAreaChanged", setTop);
        // кнопка «Настройки» в меню Telegram ведёт в профиль
        if (tg.SettingsButton && tg.isVersionAtLeast && tg.isVersionAtLeast("7.0")) { tg.SettingsButton.show(); tg.SettingsButton.onClick(() => { if (sheetOpen) closeSheet(); if (S.onboarded) show("profile"); }); }
      } catch (e) {}
    }
    applyTheme();
    const boot = () => svBoot(() => {
      load(); trackDay();
      if (MV && /^(auto|light|dark)$/.test(MV.t || "") && S.settings.theme !== MV.t) { S.settings.theme = MV.t; if (S.onboarded) save(); }
      // язык, выбранный в профиле, хранится и в дневнике: на новом телефоне или адресе берём его, если здесь язык ещё не выбирали
      { let lp = null; try { lp = localStorage.getItem("nomi-lang"); } catch (e) {} const sl = S.settings.lang; if (!lp && sl && sl !== "auto" && I18N.LANGS.includes(sl)) { I18N.setLang(sl); I18N.relang(sl); } }
      applyTheme(); loadMe(true); // open=1: сервер считает открытие приложения
      let fzUsed = 0;
      try { fzUsed = S.onboarded ? gameInit() : 0; if (!S.onboarded) startOnboarding(); else { show("today"); coachLater(2400); } }
      catch (e) { reportErr(e, "boot"); try { show("today"); } catch (e2) {} }
      if (fzUsed) setTimeout(() => toast(`Заморозка сохранила серию`, null, "snow"), 1400);
      // Итоги недели: сперва история, затем та же карточка, что открывается из истории.
      if (!DEMO && S.onboarded && (/[?&]week=1(?:&|$)/.test(location.search) || START === "week")) {
        show("history");
        setTimeout(() => { if (!sheetOpen) weekShareSheet(); }, 850);
      }
      // ссылка из сообщения бота 1-го числа («Открыть итоги»): ?wrap=1 или startapp=wrap
      // ссылка из сообщения бота «Пора взвеситься» («Записать вес»): ?weigh=1 или startapp=weigh, сразу окно веса
      if (!DEMO && S.onboarded && (/[?&]weigh=1/.test(location.search) || START === "weigh")) setTimeout(() => { if (!sheetOpen) weightSheet(); }, 900);
      if (DEMO_PLUSOK) setTimeout(() => { if (!sheetOpen) plusWelcome(); }, 1200); // 2.1.450: демо окна после оплаты
      // ссылка из сообщения бота «Подарочные дни закончились» («Продлить»): ?plus=1 или startapp=plus, окно Nomi AI
      if (S.onboarded && premUse() && (/[?&]plus=1/.test(location.search) || START === "plus")) { let tries = 0; const op = () => { if (sheetOpen) return; if (PREM) premiumSheet(); else if (++tries < 12) setTimeout(op, 500); }; setTimeout(op, 1000); }
      if (!DEMO && S.onboarded && (/[?&]wrap=1/.test(location.search) || START === "wrap")) setTimeout(() => { const w = lastWrap(); if (w) openWrap(w); else toast("Для итогов нужно хотя бы 3 дня с записями за прошлый месяц"); }, 1100);
      const fonts = document.fonts && document.fonts.ready ? Promise.race([document.fonts.ready, new Promise((r) => setTimeout(r, 1500))]) : Promise.resolve();
      fonts.then(() => {
        const wait = Math.max(0, 650 - performance.now());
        setTimeout(() => {
          setTimeout(() => { document.querySelectorAll(".screen").forEach((x) => (x.style.animation = "none")); document.documentElement.classList.remove("boot"); }, 480); // без повторной анимации появления экрана
        }, wait);
      });
    });
    if (willMove()) moveSite().then((moved) => { if (!moved) boot(); });
    else if (onNew()) moveBack().then((gone) => { if (!gone) boot(); }).catch(() => boot());
    else boot();
  }
  // сценарии для показа умных подсказок: ?demo=adapt | gain | plateau | stage | train | behind | pause | over (перебор БЖУ)
  const dsc = (location.search.match(/[?&]demo=(\w+)/) || START.match(/^demo_(\w+)/) || [])[1];
  try { if (dsc) { sessionStorage.setItem("nomi-eve", dsc === "dinner" ? "1" : ""); sessionStorage.setItem("nomi-sleep", dsc === "sleep" ? "1" : ""); } } catch (e) {}
  const FS_ON = true; // 2.1.219: включено для всех; отметка ставится только при первой анкете без записей, то есть только новичкам
  if (dsc === "steps") { try { sessionStorage.setItem("nomi-fs", "1"); localStorage.removeItem(KEY); history.replaceState(null, "", location.pathname); } catch (e) {} }
  const SCN = {
    adapt: { p: { sex: "m", age: 30, height: 178, goal: "lose", train: { n: 3, min: 60, type: "strength" }, steps: 6000 }, w0: 84, w1: 84, days: 50, plan: { type: "lose", target: 78, pace: 1 } }, // 50 дней: уточнению нормы нужны 4 недели данных + проверка неделей раньше
    gain: { p: { sex: "m", age: 24, height: 180, goal: "gain", train: { n: 4, min: 60, type: "strength" }, steps: 5000 }, w0: 66, w1: 69.6, days: 50, plan: { type: "gain", target: 74, pace: 1 } },
    plateau: { p: { sex: "f", age: 28, height: 165, goal: "lose", train: { n: 2, min: 45, type: "mixed" }, steps: 7000 }, w0: 70, w1: 70.1, days: 50, plan: { type: "lose", target: 64, pace: 1 }, skip: (i) => i % 5 === 2 || i % 5 === 4 },
    train: { p: { sex: "m", age: 27, height: 178, goal: "gain", train: { n: 3, min: 60, type: "strength" }, steps: 5000 }, w0: 70, w1: 71.3, plan: { type: "gain", target: 76, pace: 1 }, trainDays: true },
    behind: { p: { sex: "m", age: 34, height: 180, goal: "lose", train: { n: 0, min: 0, type: "strength" }, steps: 6000 }, w0: 90, w1: 89.7, plan: { type: "lose", target: 82, pace: 1 }, eat: 1.08 },
    pause: { p: { sex: "f", age: 31, height: 167, goal: "lose", train: { n: 2, min: 45, type: "mixed" }, steps: 8000 }, w0: 82, w1: 77.3, days: 90, plan: { type: "lose", target: 70, pace: 1 } },
    over: { p: { sex: "m", age: 26, height: 180, goal: "gain", train: { n: 3, min: 60, type: "strength" }, steps: 6000 }, w0: 70.6, w1: 72, plan: { type: "gain", target: 80, pace: 1 }, today: { p: 1.25, f: 1.4, c: 0.8 } },
    stage: { p: { sex: "m", age: 30, height: 180, goal: "lose", train: { n: 2, min: 45, type: "mixed" }, steps: 6000 }, w0: 80, w1: 77.8, last: 77.5, days: 40, plan: { type: "lose", target: 72, pace: 1 } },
    // набор на ужин (2.1.278): набор массы, обычная еда с граммами, сегодня записаны завтрак, обед и перекус, ужина нет (видно с 18:00)
    sleep: { p: { sex: "m", age: 28, height: 178, goal: "lose", train: { n: 3, min: 60, type: "strength" }, steps: 6000 }, w0: 84, w1: 82.6, days: 30, plan: { type: "lose", target: 78, pace: 1 }, skip: (i, n) => i === n }, // спящий Nomi: 30 дней записей, сегодня пусто
    shot: { p: { sex: "m", age: 28, height: 184, goal: "lose", train: { n: 3, min: 60, type: "strength" }, steps: 7220 }, w0: 84, w1: 71, last: 71, days: 243, pd: 168, plan: { type: "lose", target: 66.4, pace: 2, dfr: 0.76 } }, // 2.1.463: для скриншота владельца: серия 244 дня, похудение 84 → 71 кг, 74% цели
    dinner: { p: { sex: "m", age: 26, height: 180, goal: "gain", train: { n: 3, min: 60, type: "strength" }, steps: 6000 }, w0: 71, w1: 72, days: 30, plan: { type: "gain", target: 80, pace: 1 }, real: true },
  };
  if (dsc && SCN[dsc]) {
    try {
      const sc = SCN[dsc], days = sc.days || 35, d = defaults(), now = new Date(), sd = addDays(now, -days);
      d.onboarded = true; Object.assign(d.profile, sc.p, { name: "Эдем", weight: sc.w0 });
      d.plan = Object.assign({ start: sc.w0, startDate: dkey(sc.pd ? addDays(now, -sc.pd) : sd) }, sc.plan);
      if (sc.trainDays) { const wd = wdIdx(dkey(now)); d.profile.train.days = [wd, (wd + 2) % 7, (wd + 4) % 7]; d.profile.train.since = dkey(sd); }
      let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
      const meals = [["breakfast", 0.25, 8, "Овсянка с бананом"], ["lunch", 0.35, 13, "Плов"], ["snack", 0.1, 16, "Творог 5%"], ["dinner", 0.3, 19, "Курица с рисом"]];
      for (let i = 0; i <= days; i++) {
        const day = addDays(sd, i), k = dkey(day);
        if (i % 3 === 0 || i === days) { const w = i === days && sc.last ? sc.last : r1(sc.w0 + (sc.w1 - sc.w0) * (i / days) + (rnd() - 0.5) * 0.6); d.weights[k] = w; d.profile.weight = w; }
        if (sc.skip && sc.skip(i, days)) continue;
        const n = calcNorm(d.profile, d.plan), target = n.k * (sc.eat || 1) * (1 + (rnd() - 0.5) * 0.06);
        const mm = i === days && sc.today ? sc.today : { p: 1, f: 1, c: 1 }; // сценарий перебора БЖУ: сегодня все приёмы уже записаны
        const RF = [["breakfast", 8, "Овсянка", 88, 3, 1.7, 15, 300], ["breakfast", 8, "Яйцо варёное", 155, 12.6, 10.6, 1.1, 110], ["lunch", 13, "Гречка варёная", 110, 4.2, 1.1, 21.3, 250], ["lunch", 13, "Куриная грудка отварная", 137, 29.8, 1.8, 0.5, 200], ["snack", 16, "Творог 5%", 121, 17, 5, 1.8, 180], ["dinner", 19, "Рис варёный", 130, 2.7, 0.3, 28, 250], ["dinner", 19, "Говядина тушёная", 232, 16.8, 18.3, 0, 150]];
        const rsc = target / RF.reduce((a, m) => a + (m[3] * m[7]) / 100, 0); // порции под норму дня (сегодня без ужина остаётся около трети)
        const arr = sc.real ? RF.filter((m) => i < days || m[0] !== "dinner").map(([meal, h, nm, k1, p1, f1, c1, g]) => { const t = new Date(day); t.setHours(h, 5, 0, 0); g = Math.round(g * rsc * (i === days ? 1.15 : 0.92 + rnd() * 0.16) / 10) * 10;
          return { id: uid(), n: nm, cat: catOf(nm), g, k: r0(k1 * g / 100), p: r1(p1 * g / 100), f: r1(f1 * g / 100), c: r1(c1 * g / 100), meal, t: +t, ok: 1 }; })
          : meals.filter((m) => i < days || sc.today || now.getHours() > m[2]).map(([meal, f, h, nm]) => { const t = new Date(day); t.setHours(h, 5, 0, 0);
          return { id: uid(), n: nm, cat: "dish", g: 250, k: r0(target * f), p: r1(n.p * f * mm.p), f: r1(n.f * f * mm.f), c: r1(n.c * f * mm.c), meal, t: +t }; });
        if (arr.length) d.days[k] = arr;
      }
      if (dsc === "stage") { const pl = d.plan; pl.ms = { sig: [pl.type, pl.start, pl.startDate, pl.target, pl.pace, 0].join("|"), n: 0 }; }
      localStorage.setItem(KEY, JSON.stringify(d));
      history.replaceState(null, "", location.pathname);
    } catch (e) { console.error(e); }
  } else if (dsc !== "steps" && (/[?&]demo/.test(location.search) || /^demo/.test(START))) {
    const DLEN = dsc === "wrap" ? 75 : 40;
    try {
      const d = defaults(), u = inTg && tg.initDataUnsafe && tg.initDataUnsafe.user; d.onboarded = true; d.profile.name = (u && u.first_name) || "Эдем"; d.profile.steps = 7000;
      const sd0 = dkey(addDays(new Date(), -DLEN));
      Object.assign(d.profile, { goal: "gain", weight: 72, train: { n: 3, min: 60, type: "strength", days: [0, 2, 4], since: sd0 } });
      d.plan = { type: "gain", start: 70.6, startDate: sd0, target: 76, pace: 1 };
      d.my = [{ n: "Домашний суп мамы", g: 350, k: 52, p: 3.1, f: 2.2, c: 5, t: [] }, { n: "Сырники", g: 150, k: 220, p: 14, f: 9, c: 20, t: [] }, { n: "Протеиновый батончик", g: 0, k: 200, p: 20, f: 7, c: 18, t: [] }];
      // 2.1.747: startapp=demo_mine: 14 своих блюд, видна строка «Все мои блюда»
      if (dsc === "mine") [["Гречка с курицей", 300, 160, 13, 4, 18], ["Омлет из 2 яиц", 130, 154, 11, 12, 1], ["Творог 5% с ягодами", 200, 110, 14, 4, 6], ["Куриный суп", 350, 45, 4, 1.5, 4], ["Салат с тунцом", 220, 120, 12, 6, 4], ["Рис с овощами", 250, 115, 3, 2.5, 21], ["Котлета из индейки", 120, 170, 18, 9, 4], ["Гречка варёная", 200, 110, 4, 1, 21], ["Банан", 120, 89, 1.1, 0.3, 23], ["Кефир 1%", 250, 40, 3, 1, 4], ["Сырный омлет", 160, 190, 13, 15, 1]].forEach(([n, g, k, p, f, c]) => d.my.unshift({ n, g, k, p, f, c, t: [] }));
      // в демо видны все виды окна порции: блюдо в граммах, блюдо порцией и набор
      d.combos = [{ id: "demo-c1", n: "Завтрак", items: [{ n: "Овсянка на молоке", cat: "grain", g: 300, k: 300, p: 10, f: 8, c: 45 }, { n: "Банан", cat: "fruit", g: 120, k: 107, p: 1.3, f: 0.4, c: 27 }, { n: "Протеиновый батончик", cat: "sweet", g: 0, q: 1, k: 200, p: 20, f: 7, c: 18 }] }];
      const now = new Date(), pick = (n) => window.FOODS.find((f) => f.n === n);
      const mk = (n, g, h, m, off) => { const f = pick(n); if (!f) return null; const v = scaleFood(f, g), t = addDays(now, -off); t.setHours(h, 10, 0, 0); return { id: uid(), n: f.n, cat: catOf(f.n, f.cat), g, k: r0(v.k), p: r1(v.p), f: r1(v.f), c: r1(v.c), meal: m, t: +t, src: (off + h) % 3 ? "photo" : "manual" }; };
      for (let o = 0; o < DLEN; o++) {
        if (o > 3 && o % 7 === 5) continue;
        const k = dkey(addDays(now, -o)), h = now.getHours();
        const arr = [];
        if (o > 0 || h >= 8) arr.push(mk("Овсянка на молоке", 300, 8, "breakfast", o), mk("Банан", 120, 8, "breakfast", o), mk("Протеин (порошок)", 30, 9, "breakfast", o));
        if (o > 0 || h >= 13) arr.push(mk(o % 3 ? "Плов" : "Лагман", 300 + (o % 4) * 40, 13, "lunch", o), mk("Лепёшка (нон)", 60 + (o % 3) * 30, 13, "lunch", o));
        if (o > 0 || h >= 16) arr.push(mk("Творог 5%", 180, 16, "snack", o));
        if (o > 0 || h >= 19) arr.push(mk(o % 2 ? "Куриная грудка варёная" : "Манты", o % 2 ? 200 : 250 + (o % 5) * 40, 19, "dinner", o), mk("Рис варёный", 200, 19, "dinner", o));
        if (o % 6 === 2) arr.push(mk("Шоколад", 50, 21, "snack", o));
        const ok = arr.filter(Boolean);
        if (ok.length) d.days[k] = ok;
        if (o % 3 === 0) d.weights[k] = r1(70.6 + (DLEN - o) * 0.036 + (((o * 7) % 5) - 2) * 0.08);
      }
      localStorage.setItem(KEY, JSON.stringify(d));
      history.replaceState(null, "", location.pathname);
    } catch (e) { console.error(e); }
  }
  if (/[?&]dev\b/.test(location.search)) { try { const d = JSON.parse(localStorage.getItem(KEY) || "{}"); d.settings = Object.assign(d.settings || {}, { dev: true }); localStorage.setItem(KEY, JSON.stringify(d)); } catch (e) {} }
  if (voiceSupported() && hasVoicePlus()) prepareVoice().catch(() => {});
  init();
  if (dsc === "wrap") setTimeout(() => openWrap(lastWrap()), 900);
  window.__porsiya = { S: () => S, nmFed: () => { NM.fed = true; }, monLogged: (o) => monLogged(o), wrapData: (y, m) => wrapData(y, m), tipFor: (k) => { selDay = k; const nm = normFor(k), d = document.createElement("div"); d.innerHTML = insightHTML(totals(k), Object.assign({}, nm, { k: dayNorm(k) }), k === todayKey()); selDay = todayKey(); const tip = d.querySelector(".tip"); return { title: tip ? tip.querySelector("b").textContent : "", text: tip ? tip.querySelector("p").textContent : "" }; }, h17: () => h17(), rh: () => remindHour(), suggestMeal: (...a) => suggestMeal(...a), sugCands: (...a) => sugCands(...a).map((x) => ({ n: x.n, own: x.own, k: x.k, p: x.p, f: x.f, c: x.c, g: x.g, ct: catOf(x.n, x.cat) })), fx: { bumpStreak: () => bumpStreak(), celebrate: (a) => celebrate(a), toast: (...a) => toast(...a), achList: () => achList(), checkAch: () => checkAch() }, simTip: (obj) => { S = migrate(obj); selDay = todayKey(); const nm = normFor(selDay), t = totals(selDay), kN = dayNorm(selDay), d = document.createElement("div"); d.innerHTML = insightHTML(t, Object.assign({}, nm, { k: kN }), true); const tip = d.querySelector(".tip");
      return { nm, t, kN, wb: weekBalance(selDay), goal: S.profile.goal, title: tip ? tip.querySelector("b").textContent : null, text: tip ? tip.querySelector("p").textContent : null, shown: tip ? [...tip.querySelectorAll(".sug-r")].map((r) => r.textContent) : [], meal: lastMeal, rows: lastSug.map((x) => ({ n: x.n, g: x.g, k: x.k, own: x.own, P: x.P, F: x.F, C: x.C })), mealy: MEALY }; }, junkFood, goodFood, sugList: () => SUG.map((n) => { const f = sugFood(n) || { n }; return { n, k: f.k, p: f.p, f: f.f, c: f.c, g: f.g, junk: !!(f.k && junkFood(n, [], f)), good: !!(f.k && goodFood(n, [], f)) }; }), sugTry: (k, p, f, c) => suggestBase(k, p, f, c), coachList, openGoal, startOnboarding, comboSheet, bcScan, bcRow, bcLookup, openWrap, lastWrap, wrapData, drawWrapCard, get state() { return S; }, save, svPull, svMerge, svFp, get sm() { return SM; }, confirmReset, editEntry, nameSheet, show, weightSheet, openAdd, calcNorm, planInfo, achList, streakInfo, gameStats, adaptInfo, plateauInfo, weightTrend, remindHour, coachList, coachPick, coachPop, breakInfo, refreshAll, dayNorm, planCheck, closeSheet, toToday: () => { selDay = todayKey(); weekAnchor = null; } };
  window.__porsiya.nomi = { freeze: () => freezePastNorms(), greet: () => nrGreet(nomiReview()), ltFacts: () => ltFacts(), goal: () => nrGoal(), pinfo: () => planInfo(), swap: (x) => { PREM = Object.assign({}, PREM || {}, { swap: x }); }, review: () => nomiReview(), sim: (obj) => { S = migrate(obj); return nomiReview(); }, sheet: () => nomiSheet(), on: () => nmOn(), mac: (k) => macroNomi(k), macKey: (k) => macroCoach(k, todayKey()).key };
  window.__porsiya.ws = { data: () => weekShareData(), open: () => weekShareSheet(), draw: (d) => drawWeekCard(d || weekShareData()), range: (a, b) => weekRange(a, b) };
  window.__porsiya.wk = { nf: (k) => normFor(k), sync: () => wkSync(), state: () => S.wk, pass: (m, k) => wkPass(m, k), render: () => { window.__porsiya.toToday(); lastVals.clear(); show("today", { force: true }); }, sheet: () => wkSheet(), result: () => wkResult(), S: () => S, sugarK, mapItems, addEntries, bxNote: () => { const w = S.wk; if (w && w.bx) w.bx.nt = 0; wkBxNote(); }, pz: () => wkPz(), sum: () => wkSum(true), pair: () => weekPair() };
  window.__porsiya.auto = { run: () => autoAdjust(), state: () => (S.plan ? sustainedState(S.plan, planInfo()) : null), ask: () => (S.plan && S.plan.ask ? S.plan.ask.k : null), resolve: (y) => { if (S.plan && S.plan.ask) resolveAsk(S.plan, S.plan.ask.k, y); }, note: () => { const e = document.getElementById("plan-note"); return e ? e.querySelector("p").textContent : null; }, dismiss: () => { const e = document.getElementById("plan-note"); if (e) e.remove(); }, floor: () => calorieFloor(S.profile) };
  window.__porsiya.dayIndex = dayIndex; window.__porsiya.planKgWeek = (pl) => planKgWeek(pl);
  window.__porsiya.planSlip = () => planSlip(); window.__porsiya.checkStage = () => checkStage(); window.__porsiya.weekPair = () => weekPair(); window.__porsiya.pinfo = () => planInfo(); window.__porsiya.planCheck = () => planCheck();
})();
