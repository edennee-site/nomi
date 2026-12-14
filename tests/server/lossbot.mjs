// Deterministic adult weight-loss profiles. Tests recommendation decisions and localized wording;
// all data is synthetic, no I/O. Existing cron tests cover actual delivery/deduplication.
import assert from "node:assert/strict";
import worker, { _pick as pick } from "./wk.mjs";
const verify = await worker.fetch(new Request("https://a.test/sync", {method:"OPTIONS"}), {});
assert.equal(verify.headers.get("X-Nomi-Advice-Revision"), "2");
const RealDate = Date;
let now;
globalThis.Date = class extends RealDate {
  constructor(...a) { if (a.length) super(...a); else super(now); }
  static now() { return now; }
};
const LANGS = ["ru", "en", "kk", "uz"], TZ = [-720, -570, -300, 0, 300, 345, 540, 840], D = 864e5;
const TYPES = ["consistent", "single_high", "repeated_high", "swings", "low_trend", "high_trend", "partial", "quiet", "late_protein", "plateau_flat", "plateau_rising", "maintenance"];
const bad = new Map(), seen = new Set();
const expect = (p, name, got, ok) => {
  if (!(ok instanceof RegExp ? ok.test(got || "") : ok(got))) {
    const id = p.kind + "/" + p.lang + "/" + name;
    if (!bad.has(id)) bad.set(id, got);
  }
};
const at = (p, d, h) => {
  const local = RealDate.UTC(2026, 9, 1) + d * D + h * 36e5 + p.minute * 6e4;
  now = local - p.tz * 6e4;
  const l = new RealDate(now + p.tz * 6e4);
  return { day:l.toISOString().slice(0,10), h:l.getUTCHours(), dow:l.getUTCDay() };
};
const from = (k,d) => new RealDate(RealDate.parse(k) + d * D).toISOString().slice(0,10);
const probe = (p, s, L, more = {}, since = 3) => pick({...s, ...more}, L, 0, p.tz, {updated:now - since * 36e5});
const daily = ["За сегодня", "Today so far", "Бүгін", "Bugun"];
const by = (arr,p) => arr[LANGS.indexOf(p.lang)];
const isDay = (msg,p) => typeof msg === "string" && msg.startsWith("📊 " + by(daily,p));
const over = (msg) => typeof msg === "string" && msg.startsWith("🤍");
const weight = (msg) => typeof msg === "string" && msg.startsWith("📉");
const isPattern = (msg,p) => typeof msg === "string" && msg.startsWith("📊 ") && !isDay(msg,p);
const lowCopy = [/Проверь записи/, /Check your diary/, /Күнделікті тексеріңіз/, /Kundalikni tekshiring/];
const highCopy = [/Не урезай еду резко/, /No need to cut back sharply/, /Тамақты күрт азайтпаңыз/, /Ovqatni keskin kamaytirmang/];
const plateauCopy = [/почти не приблизился к цели/, /barely moved toward your goal/, /мақсатқа айтарлықтай жақындамады/, /maqsadga deyarli yaqinlashmadi/];
const tomorrow = [/завтра/, /tomorrow/, /ертең/, /ertaga/];
const weeklyLog = [/Проверь, всё ли внесено/, /Check whether anything’s missing/, /Бәрі жазылғанын тексеріңіз/, /Hammasi yozilganini tekshiring/];

let n = 0, checks = 0;
for (const kind of TYPES) for (let i=0; i<TZ.length; i++) {
  const p = {kind, tz:TZ[i], minute:(i*19)%60, lang:LANGS[i%4], age:18+(i*7)%57, nk:1500+i*127, np:81+i*8, rh:[19,20,21,22,23][i%5]};
  n++;
  for (let d=0; d<182; d++) {
    seen.add(at(p,d,12).day.slice(0,7));
    const L = at(p,d,p.rh), kday = L.day;
    const defaults = {lang:p.lang, day:kday, last:kday, logged:true, nk:p.nk, np:p.np, k:p.nk, p:p.np, goal:"lose", rh:p.rh, streak:3, pat:{g:"lose",n:12,o:0,u:0,overDays:0}};
    const trend = defaults.pat;
    if (kind === "repeated_high") trend.overDays = 3;
    if (kind === "swings") trend.sw = 1;
    if (kind === "low_trend") trend.u = 6;
    if (kind === "high_trend") { trend.o = 6; trend.overDays = 6; }
    if (kind === "maintenance") trend.g = "man";
    const s = {...defaults};
    if (["single_high","repeated_high","swings","high_trend"].includes(kind)) s.k = Math.round(s.nk * (1.32 + (d%13)/100));
    if (kind === "partial") { trend.n = 3; s.k = Math.round(s.nk*.27); s.p = Math.round(s.np*.2); }
    if (kind === "quiet") { s.logged=false; s.last=from(kday,-7); s.k=0; s.p=0; }
    if (kind === "late_protein") { s.k=s.nk-(1+d%17); s.p=Math.round(s.np*.52); }
    if (kind === "low_trend") s.k=Math.round(s.nk*(.63+(d%5)/100));
    if (kind.startsWith("plateau_")) { s.plat=1; s.syntheticWeightDelta=kind.endsWith("flat")?0:1.1; }
    const msg = probe(p,s,L);
    if (kind === "single_high") {
      expect(p,"isolated overage",msg,over);
      expect(p,"4-day rest after overage",probe(p,s,L,{_ol:from(kday,-3)}),(x)=>!over(x));
      checks += 2;
    }
    if (kind === "repeated_high" || kind === "swings") {
      expect(p,"repeated not one-off",msg,(x)=>isDay(x,p));
      checks++;
    }
    if (kind === "low_trend" || kind === "high_trend") {
      expect(p,"calorie pattern selected",msg,(x)=>isPattern(x,p));
      expect(p,"body does not predict future weight",msg,by(kind==="low_trend"?lowCopy:highCopy,p));
      expect(p,"7-day rest after pattern",probe(p,s,L,{_pt:from(kday,-6)}),(x)=>!isPattern(x,p));
      checks += 3;
    }
    if (kind === "partial") {
      expect(p,"incomplete day asks to log, not estimate real intake",msg,/^📝/u);
      expect(p,"no day intake-target pressure on weight loss",probe(p,s,at(p,d,17)),(x)=>!/^⏰/u.test(x||""));
      checks += 2;
    }
    if (kind === "quiet") {
      expect(p,"inactive no calorie/protein recommendation",msg,(x)=>!/^📊|^🥩|^🤍/u.test(x||""));
      checks++;
    }
    if (kind === "late_protein") {
      expect(p,"late protein advice does not ask to catch up with no calorie headroom",msg,by(tomorrow,p));
      expect(p,"no extra food push after calorie target",probe(p,s,L,{k:s.nk}),(x)=>!/^🥩/u.test(x||""));
      checks += 2;
    }
    if (kind.startsWith("plateau_")) {
      const noon = at(p,d,12);
      expect(p,"plateau reports progress toward goal, not steady actual weight",probe(p,s,noon),by(plateauCopy,p));
      expect(p,"stale plateau not sent",probe(p,s,noon,{day:from(kday,-3)}),(x)=>!weight(x));
      expect(p,"plateau cool-down",probe(p,s,noon,{_pl:from(kday,-13)}),(x)=>!weight(x));
      checks += 3;
    }
    if (kind === "consistent" || kind === "maintenance") {
      expect(p,"routine day",msg,/^✅/u);
      checks++;
    }
    if (s.logged) {
      expect(p,"no food coaching right after app use",probe(p,s,L,{},.3),(x)=>x===null);
      checks++;
    }
    const Mo = at(p,d,10);
    if (Mo.dow === 1 && kind === "partial") {
      const w = {w:from(Mo.day,-7),days:3,avgK:450,avgP:20,inNorm:0,o:0,u:3,t:[]};
      expect(p,"weekly incomplete logs only prove logged calories",probe(p,s,Mo,{wkp:w}),by(weeklyLog,p));
      checks++;
    }
  }
}
console.log(`${n} adult profiles, ${n*182} profile-days, ${checks} checks, ${seen.size} months represented`);
for (const [k,v] of bad) console.log("FAIL",k,JSON.stringify(v));
assert.equal(bad.size,0);
console.log("ISSUES none");
