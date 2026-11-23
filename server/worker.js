// Nomi server: Cloudflare Worker (бесплатный тариф).
// POST /recognize  — распознавание фото через Gemini с ключом владельца, дневной лимит на пользователя
// POST /sync       — сводка дня из приложения (для напоминаний)
// POST /bot        — webhook Telegram: /start, кнопка «Открыть Nomi», отписка от напоминаний
// cron (каждый час) — напоминания: серия в 21:00, белок в 21:00, взвешивание в понедельник 9:00, итоги недели в воскресенье 20:00
//
// Секреты (wrangler secret put): BOT_TOKEN, GEMINI_KEY
// Переменные (wrangler.toml [vars]): APP_URL, ALLOW_ORIGIN, DAILY_LIMIT, MODEL
// База: D1, привязка DB (схема в schema.sql)

const CATS = ["dish", "soup", "dough", "meat", "fish", "egg", "milk", "bread", "grain", "fruit", "veg", "nut", "sweet", "drink", "fast", "shaker"];
const PROMPT = (hint) => `Ты нутрициолог. На фото еда. Определи каждое отдельное блюдо или продукт, оцени вес порции в граммах по размеру тарелки и приборов, затем калорийность и БЖУ именно этой порции. Учитывай типичное количество масла при домашней готовке (особенно для узбекской и восточной кухни). Названия пиши по-русски, коротко, как в меню. Для каждого укажи категорию из списка: ${CATS.join(", ")}. Если на фото нет еды, верни пустой список.${hint ? "\nОписание от пользователя, оно важнее того, что видно на фото: " + hint : ""}`;
const SCHEMA = { type: "OBJECT", properties: { items: { type: "ARRAY", items: { type: "OBJECT", properties: { name: { type: "STRING" }, category: { type: "STRING", enum: CATS }, grams: { type: "NUMBER" }, kcal: { type: "NUMBER" }, protein: { type: "NUMBER" }, fat: { type: "NUMBER" }, carbs: { type: "NUMBER" } }, required: ["name", "grams", "kcal", "protein", "fat", "carbs"] } } }, required: ["items"] };

const json = (env, data, status = 200) => new Response(JSON.stringify(data), { status, headers: { "Content-Type": "application/json", ...cors(env) } });
const cors = (env) => ({ "Access-Control-Allow-Origin": env.ALLOW_ORIGIN || "*", "Access-Control-Allow-Headers": "Content-Type, X-Init-Data", "Access-Control-Allow-Methods": "POST, OPTIONS" });
const fmt = (n) => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, " ");

// ---------- проверка подписи Telegram initData ----------
async function hmac(key, data) {
  const k = await crypto.subtle.importKey("raw", typeof key === "string" ? new TextEncoder().encode(key) : key, { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return new Uint8Array(await crypto.subtle.sign("HMAC", k, new TextEncoder().encode(data)));
}
const hex = (b) => [...b].map((x) => x.toString(16).padStart(2, "0")).join("");
async function verify(initData, token) {
  if (!initData) return null;
  const p = new URLSearchParams(initData), hash = p.get("hash");
  if (!hash) return null;
  p.delete("hash");
  const dcs = [...p.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([k, v]) => `${k}=${v}`).join("\n");
  const secret = await hmac("WebAppData", token);
  if (hex(await hmac(secret, dcs)) !== hash) return null;
  if (Date.now() / 1000 - +p.get("auth_date") > 86400 * 7) return null; // initData старше недели не принимаем
  try { return JSON.parse(p.get("user")); } catch (e) { return null; }
}

// ---------- распознавание ----------
// Gemini: несколько моделей «внахлёст». Первая стартует сразу, следующая через 3 с или сразу после отказа первой.
// Берём первый успешный ответ, остальные запросы отменяем. Так перегрузка одной модели не тормозит распознавание.
const MODELS = (env) => [...new Set([env.MODEL || "gemini-flash-lite-latest", "gemini-flash-lite-latest", "gemini-3.5-flash-lite", "gemini-flash-latest", "gemini-3.5-flash"])];
function gemini(env, payload, total = 30000, step = 3000) {
  const list = MODELS(env), ctrls = [], fails = [];
  return new Promise((resolve) => {
    let done = false, next = 0, timer = null;
    const finish = (r) => { if (done) return; done = true; clearTimeout(timer); clearTimeout(killer); ctrls.forEach((c) => c.abort()); resolve(r); };
    const killer = setTimeout(() => finish({ ok: false, status: 0, err: "timeout: " + fails.join("; ") }), total);
    const launch = () => {
      clearTimeout(timer);
      if (done || next >= list.length) { if (!done && fails.length >= list.length) finish({ ok: false, status: fails.some((f) => f.includes(" 429")) ? 429 : 503, err: fails.join("; ") }); return; }
      const m = list[next++], c = new AbortController(), t0 = Date.now(); ctrls.push(c);
      fetch(`https://generativelanguage.googleapis.com/v1beta/models/${m}:generateContent`, { method: "POST", headers: { "Content-Type": "application/json", "x-goog-api-key": env.GEMINI_KEY || "" }, body: JSON.stringify(payload), signal: c.signal })
        .then(async (r) => {
          console.log("gemini try", m, r.status, Date.now() - t0 + "ms");
          if (r.ok) { const j = await r.json().catch(() => null); if (j && (j.candidates || [])[0]) return finish({ ok: true, status: 200, model: m, data: j }); }
          const txt = r.ok ? "empty" : (await r.text().catch(() => "")).slice(0, 160);
          fails.push(`${m} ${r.status} ${txt}`); console.log("gemini fail", m, r.status, txt);
          if (fails.length >= list.length) finish({ ok: false, status: fails.some((f) => f.includes(" 429")) ? 429 : 503, err: fails.join("; ") }); else launch();
        })
        .catch((e) => { if (done) return; fails.push(`${m} 0 ${e}`); if (fails.length >= list.length) finish({ ok: false, status: 0, err: fails.join("; ") }); else launch(); });
      timer = setTimeout(launch, step);
    };
    launch();
  });
}
// ---------- Premium ----------
// бесплатно: распознавание через бесплатный Gemini и FREE_LIMIT фото в день.
// Premium (оплата Telegram Stars, подписка на 30 дней): быстрый OpenRouter и DAILY_LIMIT фото. Владельцы из OWNER_IDS всегда Premium.
let premReady = false;
async function premTable(env) { if (premReady) return; await env.DB.prepare("CREATE TABLE IF NOT EXISTS premium (uid INTEGER PRIMARY KEY, until INTEGER, charge TEXT)").run(); premReady = true; }
const owners = (env) => String(env.OWNER_IDS || "").split(",").map((x) => x.trim()).filter(Boolean);
async function premiumOf(env, uid) {
  if (owners(env).includes(String(uid))) return { on: true, owner: true, until: 0 };
  await premTable(env);
  const r = await env.DB.prepare("SELECT until FROM premium WHERE uid = ?").bind(uid).first();
  return { on: !!(r && r.until > Date.now()), owner: false, until: r ? r.until : 0 };
}
const limits = (env, prem) => (prem.on ? +(env.DAILY_LIMIT || 50) : +(env.FREE_LIMIT || 5));
async function usedToday(env, uid) { const r = await env.DB.prepare("SELECT n FROM usage WHERE uid = ? AND day = ?").bind(uid, new Date().toISOString().slice(0, 10)).first(); return r ? r.n : 0; }
async function me(req, env, user) {
  const prem = await premiumOf(env, user.id), lim = limits(env, prem), used = await usedToday(env, user.id);
  return json(env, { premium: prem.on, owner: prem.owner, until: prem.until, limit: lim, left: Math.max(0, lim - used), stars: +(env.PREMIUM_STARS || 100), free: +(env.FREE_LIMIT || 5), max: +(env.DAILY_LIMIT || 50), ready: !!env.OPENROUTER_KEY || String(env.PREVIEW_IDS || "").split(",").includes(String(user.id)) }); // PREVIEW_IDS: кнопка оплаты видна до подключения OpenRouter, для проверки вида
}
async function invoice(req, env, user) {
  const stars = +(env.PREMIUM_STARS || 100);
  const r = await tg(env, "createInvoiceLink", { title: "Nomi Plus", description: `Распознавание фото Gemini без общей очереди бесплатного тарифа, до ${env.DAILY_LIMIT || 50} фото в день. Подписка на 30 дней, продлевается сама, отменить можно в любой момент.`, payload: "premium_30d", currency: "XTR", prices: [{ label: "Nomi Plus на 30 дней", amount: stars }], subscription_period: 2592000 }).then((x) => x.json()).catch(() => ({}));
  if (!r.ok) { console.log("invoice fail", JSON.stringify(r).slice(0, 200)); return json(env, { error: "invoice" }, 502); }
  return json(env, { link: r.result });
}
async function paid(env, m) {
  const sp = m.successful_payment, uid = m.from.id; await premTable(env);
  const cur = await env.DB.prepare("SELECT until FROM premium WHERE uid = ?").bind(uid).first();
  const base = Math.max(Date.now(), cur && cur.until ? cur.until : 0);
  const until = sp.subscription_expiration_date ? sp.subscription_expiration_date * 1000 : base + 30 * 864e5;
  await env.DB.prepare("INSERT INTO premium (uid, until, charge) VALUES (?, ?, ?) ON CONFLICT(uid) DO UPDATE SET until = excluded.until, charge = excluded.charge").bind(uid, until, sp.telegram_payment_charge_id || "").run();
  const d = new Date(until), dd = `${d.getUTCDate()} ${MON[d.getUTCMonth()]}`;
  await tg(env, "sendMessage", { chat_id: uid, text: sp.is_recurring && !sp.is_first_recurring ? `Nomi Plus продлён до ${dd}.` : `Nomi Plus подключён до ${dd}.\n\nФото распознаются без общей очереди, до ${env.DAILY_LIMIT || 50} в день. Подписка продлевается сама, отменить можно в настройках Telegram, раздел «Звёзды».`, reply_markup: openBtn(env) });
}
// схема Google (STRING, OBJECT) в обычный JSON Schema для OpenRouter
const jsonSchema = (x) => { if (Array.isArray(x)) return x.map(jsonSchema); if (!x || typeof x !== "object") return x; const o = {}; for (const [k, v] of Object.entries(x)) o[k] = k === "type" ? String(v).toLowerCase() : jsonSchema(v); if (o.type === "object") o.additionalProperties = false; return o; };
// платный путь: OpenRouter без очередей бесплатного тарифа. Модель и запасная задаются переменными
async function openrouter(env, hint, image) {
  if (!env.OPENROUTER_KEY) return { ok: false, status: 0, err: "no_key" };
  const models = [env.OR_MODEL || "google/gemini-3.1-flash-lite", env.OR_MODEL2 || "google/gemini-3.5-flash-lite"];
  const t0 = Date.now();
  const r = await fetch("https://openrouter.ai/api/v1/chat/completions", {
    method: "POST", signal: AbortSignal.timeout(30000),
    headers: { "Content-Type": "application/json", Authorization: "Bearer " + env.OPENROUTER_KEY, "HTTP-Referer": env.APP_URL || "", "X-Title": "Nomi Fit" },
    body: JSON.stringify({ model: models[0], models, temperature: 0, messages: [{ role: "user", content: [{ type: "text", text: PROMPT(hint) }, { type: "image_url", image_url: { url: "data:image/jpeg;base64," + image } }] }],
      response_format: { type: "json_schema", json_schema: { name: "food", strict: false, schema: jsonSchema(SCHEMA) } } }),
  }).catch((e) => ({ ok: false, status: 0, text: async () => String(e) }));
  const t = await r.text().catch(() => "");
  console.log("openrouter", r.status, Date.now() - t0 + "ms");
  if (!r.ok) { console.log("openrouter fail", t.slice(0, 300)); return { ok: false, status: r.status, err: t.slice(0, 300) }; }
  try { const j = JSON.parse(t), c = j.choices[0].message.content; return { ok: true, model: j.model, data: JSON.parse(String(c).replace(/^```json|```$/g, "").trim()) }; }
  catch (e) { console.log("openrouter parse", t.slice(0, 300)); return { ok: false, status: 502, err: "parse" }; }
}
async function recognize(req, env, user) {
  const body = await req.json().catch(() => ({}));
  if (!body.image || body.image.length > 2_000_000) return json(env, { error: "bad_image" }, 400);
  const day = new Date().toISOString().slice(0, 10), prem = await premiumOf(env, user.id), limit = limits(env, prem);
  // место в лимите занимаем сразу одним запросом: параллельные фото одного человека не проскочат лимит
  const row = await env.DB.prepare("INSERT INTO usage (uid, day, n) VALUES (?, ?, 1) ON CONFLICT(uid, day) DO UPDATE SET n = n + 1 RETURNING n").bind(user.id, day).first();
  const used = (row ? row.n : 1) - 1;
  const refund = () => env.DB.prepare("UPDATE usage SET n = n - 1 WHERE uid = ? AND day = ? AND n > 0").bind(user.id, day).run(); // при ошибке фото не списывается
  if (used >= limit) { await refund(); return json(env, { error: prem.on ? "daily_limit" : "free_limit", limit, premium: prem.on }, 429); }
  const hint = String(body.hint || "").slice(0, 300);
  // сначала платный OpenRouter (если ключ добавлен), при сбое бесплатный Gemini
  const or = prem.on ? await openrouter(env, hint, body.image) : { ok: false }; // платный путь только для Premium
  if (or.ok) {
    console.log("recognized", or.model, (or.data.items || []).length, "items");
    return json(env, { items: or.data.items || [], left: Math.max(0, limit - used - 1), limit, premium: true });
  }
  const payload = { contents: [{ parts: [{ text: PROMPT(hint) }, { inline_data: { mime_type: "image/jpeg", data: body.image } }] }], generationConfig: { temperature: 0, responseMimeType: "application/json", responseSchema: SCHEMA } };
  let r = await gemini(env, payload);
  if (!r.ok && r.status !== 429) { await new Promise((ok) => setTimeout(ok, 1500)); r = await gemini(env, payload, 25000); } // короткий всплеск перегрузки: ещё один круг
  if (!r.ok) { console.log("recognize failed", r.err); await refund(); return json(env, { error: r.status === 429 ? "busy" : "upstream" }, r.status === 429 ? 429 : 502); }
  const j = r.data;
  let data;
  try { data = JSON.parse(((j.candidates || [])[0] || {}).content.parts.map((p) => p.text || "").join("")); } catch (e) { console.log("parse fail", r.model, JSON.stringify(j).slice(0, 400)); await refund(); return json(env, { error: "parse" }, 502); }
  console.log("recognized", r.model, (data.items || []).length, "items");
  return json(env, { items: data.items || [], left: Math.max(0, limit - used - 1), limit, premium: prem.on });
}

// ---------- сводка дня ----------
async function sync(req, env, user) {
  const s = await req.json().catch(() => null);
  if (!s || typeof s.tz !== "number") return json(env, { error: "bad" }, 400);
  await env.DB.prepare(`INSERT INTO users (uid, name, tz, summary, updated) VALUES (?, ?, ?, ?, ?)
    ON CONFLICT(uid) DO UPDATE SET name = excluded.name, tz = excluded.tz, summary = excluded.summary, updated = excluded.updated`)
    .bind(user.id, user.first_name || "", s.tz, JSON.stringify(s), Date.now()).run();
  return json(env, { ok: true });
}

// ---------- Telegram ----------
const tg = (env, method, payload) => fetch(`https://api.telegram.org/bot${env.BOT_TOKEN}/${method}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
const openBtn = (env, text = "Открыть Nomi") => ({ inline_keyboard: [[{ text, web_app: { url: env.APP_URL } }]] });

async function bot(req, env) {
  if (req.headers.get("X-Telegram-Bot-Api-Secret-Token") !== env.WEBHOOK_SECRET) return new Response("forbidden", { status: 403 });
  const u = await req.json().catch(() => ({}));
  if (u.pre_checkout_query) { await tg(env, "answerPreCheckoutQuery", { pre_checkout_query_id: u.pre_checkout_query.id, ok: true }); return new Response("ok"); }
  const m = u.message;
  if (m && m.successful_payment) { await paid(env, m); return new Response("ok"); }
  if (!m || !m.text) return new Response("ok");
  const id = m.from.id;
  if (m.text.startsWith("/start")) {
    await env.DB.prepare("INSERT INTO users (uid, name, tz, summary, updated, muted) VALUES (?, ?, 300, '{}', ?, 0) ON CONFLICT(uid) DO UPDATE SET muted = 0").bind(id, m.from.first_name || "", Date.now()).run();
    const name = (m.from.first_name || "").trim().split(" ")[0];
    const caption = `Добро пожаловать в Nomi Fit${name ? ", " + name : ""}!\n\nNomi помогает набрать массу или похудеть без сложных подсчётов. Фотографируй, что ешь, и Nomi посчитает калории и БЖУ. Укажи желаемый вес, чтобы получить норму на каждый день и дойти до цели шаг за шагом.\n\nОткрой приложение кнопкой ниже, настройка займёт минуту.`;
    const r = await tg(env, "sendPhoto", { chat_id: id, photo: env.APP_URL + "welcome.jpg?v=1", caption, reply_markup: openBtn(env, "Открыть Nomi") });
    if (!r.ok) await tg(env, "sendMessage", { chat_id: id, text: caption, reply_markup: openBtn(env) }); // если картинка не загрузилась
  } else if (m.text.startsWith("/paysupport")) {
    await tg(env, "sendMessage", { chat_id: id, text: "Вопросы по оплате Nomi Plus: напиши сюда, что случилось, и мы ответим. Отменить подписку можно в Telegram: Настройки → Мои звёзды → Подписки." });
  } else if (m.text.startsWith("/stop")) {
    await env.DB.prepare("UPDATE users SET muted = 1 WHERE uid = ?").bind(id).run();
    await tg(env, "sendMessage", { chat_id: id, text: "Напоминания отключены. Включить снова: /start." });
  }
  return new Response("ok");
}

// ---------- напоминания ----------
function localNow(tz) { const d = new Date(Date.now() + tz * 60000); return { h: d.getUTCHours(), dow: d.getUTCDay(), day: d.toISOString().slice(0, 10) }; }
function pick(s, L, name) {
  const today = s.day === L.day, logged = today && s.logged, hi = name ? name + ", " : "";
  const cap = (t) => t.charAt(0).toUpperCase() + t.slice(1), P = (t) => cap(hi + t);
  const RH = s.rh >= 19 && s.rh <= 22 ? s.rh : 21;
  const daysSince = s.last ? Math.round((Date.parse(L.day) - Date.parse(s.last)) / 864e5) : 99;
  // воскресенье 20:00: итоги недели
  if (L.dow === 0 && L.h === 20 && s.week && s.week.days >= 3) {
    const w = s.week, st = s.stage;
    let t = `Итоги недели\n\nДней с записями: ${w.days} из 7\nВ норме калорий: ${w.inNorm}\nВ среднем ${fmt(w.avgK)} ккал и ${fmt(w.avgP)} г белка в день`;
    const pc = s.pace;
    if (pc && !pc.brk) t += `\n\nТемп: ${Math.abs(pc.diff) <= 0.5 ? "по плану" : pc.diff > 0 ? `впереди плана на ${dec(pc.diff)} кг` : `отставание от плана ${dec(-pc.diff)} кг`}${pc.pw != null ? `, вес за неделю ${pc.pw > 0 ? "+" : pc.pw < 0 ? "−" : ""}${dec(Math.abs(pc.pw))} кг` : ""}.`;
    if (st) t += `\n\nТекущий этап цели: ${String(st.to).replace(".", ",")} кг к ${new Date(st.d).getDate()} ${MON[new Date(st.d).getMonth()]}.`;
    t += `\n\n${w.inNorm >= 5 ? "Сильная неделя. Так и держать." : w.inNorm >= 3 ? "Неплохо. На следующей неделе добавь ещё пару дней в норме." : "Результат даёт регулярность: попробуй держать норму хотя бы 4 дня из 7."}`;
    return t;
  }
  // 21:00: серия под угрозой
  if (L.h === RH && !logged && s.streak > 0) return P(`серия ${s.streak} ${plural(s.streak, "день", "дня", "дней")} сгорит в полночь. Добавь хотя бы один приём пищи, это займёт полминуты.`);
  // 21:00: белок не добран
  // белок: не чаще раза в неделю, чтобы не надоедать
  if (L.h === RH && logged && s.np && s.p < s.np * 0.8 && (!s._lp || (Date.parse(L.day) - Date.parse(s._lp)) / 864e5 >= 7)) {
    s._kind = "prot";
    const left = Math.round(s.np - s.p);
    const tip = s.pf ? ` Из того, что ты обычно ешь, подойдёт ${s.pf.n.toLowerCase()}${s.pf.g ? `: ${s.pf.g} г дают ${s.pf.p} г белка` : ""}.` : "";
    return P(`до нормы белка сегодня ${left} г.${tip}`);
  }
  // 20:00: набор массы, калории сильно не добраны
  if (L.h === RH - 1 && logged && s.goal === "gain" && s.nk && s.k < s.nk * 0.65) return P(`до нормы ещё ${fmt(s.nk - s.k)} ккал. Для набора массы важно добирать калории каждый день, иначе вес стоит на месте.`);
  // понедельник 9:00: взвешивание
  if (L.dow === 1 && L.h === 9 && s.plan && (!s.lastWeigh || (Date.parse(L.day) - Date.parse(s.lastWeigh)) / 864e5 >= 6)) return P(`пора взвеситься: утром натощак, после туалета. Так прогресс к цели будет точным.`);
  // 19:00: не заходил 3 дня, напоминаем один раз за перерыв
  if (L.h === 19 && daysSince === 3) return P(`три дня без записей. Ничего страшного, просто начни с сегодняшнего ужина. За возвращение есть отдельное достижение.`);
  return null;
}
const dec = (x) => String(Math.round(x * 10) / 10).replace(".", ",");
const MON = ["января", "февраля", "марта", "апреля", "мая", "июня", "июля", "августа", "сентября", "октября", "ноября", "декабря"];
const plural = (n, a, b, c) => { n = Math.abs(n) % 100; const n1 = n % 10; if (n > 10 && n < 20) return c; if (n1 > 1 && n1 < 5) return b; if (n1 === 1) return a; return c; };

async function remind(env) {
  const { results } = await env.DB.prepare("SELECT uid, name, tz, summary, sent FROM users WHERE muted = 0 AND updated > ?").bind(Date.now() - 14 * 864e5).all();
  for (const r of results) {
    let s; try { s = JSON.parse(r.summary); } catch (e) { continue; }
    if (!s.day) continue;
    const L = localNow(r.tz), key = L.day + ":" + L.h, [last, lp] = String(r.sent || "").split("|");
    if (last === key) continue;
    s._lp = lp || null;
    const text = pick(s, L, ""); // без обращения по имени: напоминание звучит спокойнее
    if (!text) continue;
    const res = await tg(env, "sendMessage", { chat_id: r.uid, text, reply_markup: openBtn(env) });
    if (res.status === 403) await env.DB.prepare("UPDATE users SET muted = 1 WHERE uid = ?").bind(r.uid).run(); // бот заблокирован
    else await env.DB.prepare("UPDATE users SET sent = ? WHERE uid = ?").bind(key + "|" + (s._kind === "prot" ? L.day : lp || ""), r.uid).run();
  }
}

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    if (req.method === "OPTIONS") return new Response(null, { headers: cors(env) });
    if (url.pathname === "/bot" && req.method === "POST") return bot(req, env);
    // настройка бота без ручных ссылок: сервер сам привязывает webhook своим токеном и секретом
    // проверка без секретов в ответе: доступен ли Gemini с ключом сервера
    if (url.pathname === "/models") {
      // каждая модель по отдельности: статус и время ответа
      const list = ["gemini-flash-latest", "gemini-flash-lite-latest", "gemini-3.8-flash", "gemini-3.5-flash-lite", "gemini-3.5-flash", "gemini-3.8-flash-lite"];
      const out = await Promise.all(list.map(async (m) => { const t0 = Date.now(); const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${m}:generateContent`, { method: "POST", headers: { "Content-Type": "application/json", "x-goog-api-key": env.GEMINI_KEY || "" }, body: JSON.stringify({ contents: [{ parts: [{ text: "ok?" }] }] }), signal: AbortSignal.timeout(20000) }).catch((e) => ({ status: 0, text: async () => String(e) })); const t = await r.text(); let e = ""; try { const j = JSON.parse(t); e = j.error ? j.error.status + " " + String(j.error.message).slice(0, 90) : "ok"; } catch (x) { e = t.slice(0, 90); } return { m, status: r.status, ms: Date.now() - t0, e }; }));
      return new Response(JSON.stringify(out, null, 2), { headers: { "Content-Type": "application/json; charset=utf-8" } });
    }
    if (url.pathname === "/health") {
      const r = await gemini(env, { contents: [{ parts: [{ text: "Ответь одним словом: ok" }] }] });
      const msg = r.ok ? "ok" : r.err;
      // OpenRouter: только наличие ключа, лимит и расход (сам ключ в ответ не попадает)
      const ork = env.OPENROUTER_KEY ? await fetch("https://openrouter.ai/api/v1/key", { headers: { Authorization: "Bearer " + env.OPENROUTER_KEY } }).then((x) => x.json()).then((j) => ({ ok: true, limit: j.data && j.data.limit, usage: j.data && j.data.usage })).catch((e) => ({ ok: false, err: String(e).slice(0, 80) })) : { ok: false, err: "no key" };
      return new Response(JSON.stringify({ openrouter: ork, model: r.model || "", gemini_key: !!env.GEMINI_KEY, bot_token: !!env.BOT_TOKEN, db: !!env.DB, gemini_status: r.status, gemini: String(msg).slice(0, 300) }, null, 2), { headers: { "Content-Type": "application/json; charset=utf-8" } });
    }
    if (url.pathname === "/setup") {
      const set = await tg(env, "setWebhook", { url: url.origin + "/bot", secret_token: env.WEBHOOK_SECRET, allowed_updates: ["message", "pre_checkout_query"] }).then((r) => r.json()).catch((e) => ({ ok: false, description: String(e) }));
      await tg(env, "setMyCommands", { commands: [{ command: "start", description: "Открыть Nomi" }, { command: "stop", description: "Отключить напоминания" }, { command: "paysupport", description: "Помощь с оплатой" }] }).catch(() => {});
      const info = await tg(env, "getWebhookInfo", {}).then((r) => r.json()).catch(() => ({}));
      const R = info.result || {};
      return new Response(JSON.stringify({ webhook: set.ok ? "ok" : set.description, url: R.url || "", pending: R.pending_update_count || 0, last_error: R.last_error_message || "" }, null, 2), { headers: { "Content-Type": "application/json; charset=utf-8" } });
    }
    if (req.method !== "POST") return new Response("Nomi", { status: 200 });
    const user = await verify(req.headers.get("X-Init-Data"), env.BOT_TOKEN);
    if (!user) return json(env, { error: "unauthorized" }, 401);
    if (url.pathname === "/recognize") return recognize(req, env, user);
    if (url.pathname === "/me") return me(req, env, user);
    if (url.pathname === "/invoice") return invoice(req, env, user);
    if (url.pathname === "/sync") return sync(req, env, user);
    return json(env, { error: "not_found" }, 404);
  },
  async scheduled(event, env, ctx) { ctx.waitUntil(remind(env)); },
};
