import re, json, glob, sys, canon
L = ["en", "kk", "uz"]
D = {l: {} for l in L}
warn = []
def conv(key, t):
    n = len(re.findall(r"\{[ndf]\}", key))
    if re.search(r"\{\d", t):
        out = t
    else:
        i = [-1]
        def f(m):
            if m.group(0) in ("{n}", "{d}", "{f}"):
                i[0] += 1; return "{%d}" % i[0]
            return "{%d|%s}" % (max(i[0], 0), m.group(1))
        out = re.sub(r"\{n\}|\{d\}|\{f\}|\{([^{}0-9][^{}]*\|[^{}]*)\}", f, t)
    used = set(int(x) for x in re.findall(r"\{(\d+)", out))
    if any(u >= n for u in used): warn.append(("index>count", key, t))
    if len(set(i for i in used)) < n: warn.append(("unused", key, t))
    if re.search(r"\{[ndf]\}", out): warn.append(("leftover", key, t))
    return out
files = sorted(glob.glob("tr/*.tsv")) + ["foods.tsv"]
for fn in files:
    for ln, line in enumerate(open(fn, encoding="utf-8"), 1):
        line = line.rstrip("\n")
        if not line.strip() or line.startswith("#"): continue
        p = line.split("\t")
        if len(p) != 4: warn.append(("cols", fn, ln, line[:60])); continue
        key = canon.canon_text(p[0]) if "{" not in p[0] else __import__("re").sub(r"\s+", " ", p[0])
        for l, t in zip(L, p[1:]):
            D[l][key] = conv(key, t)
js = "/* Переводы интерфейса Nomi: ключ — русский текст, {0}… — числа и даты. Генерируется из i18n/tr */\nwindow.NOMI_DICT = " + json.dumps(D, ensure_ascii=False, separators=(",", ":")) + ";\n"
open(__import__("os").path.join(__import__("os").path.dirname(__file__), "..", "dict.js"), "w", encoding="utf-8").write(js)
# 2.1.288: по файлу на язык (dict-en.js, dict-kk.js, dict-uz.js): русскоязычным переводы не грузятся, остальным только свой язык.
# dict.js со всеми языками остаётся для тех, у кого в памяти старая страница
for l in L:
    open(__import__("os").path.join(__import__("os").path.dirname(__file__), "..", "dict-" + l + ".js"), "w", encoding="utf-8").write(
        "/* Переводы интерфейса Nomi (" + l + "). Генерируется из i18n/tr */\n(window.NOMI_DICT = window.NOMI_DICT || {})." + l + " = " + json.dumps(D[l], ensure_ascii=False, separators=(",", ":")) + ";\n")
keys = json.load(open("keys.json"))
missing = [k for k in keys if k not in D["en"]]
print("entries", len(D["en"]), "dict.js", len(js.encode()) // 1024, "KB; keys not translated", len(missing))
for w in warn: print("WARN", w)
json.dump(missing, open("missing.json", "w"), ensure_ascii=False, indent=0)
