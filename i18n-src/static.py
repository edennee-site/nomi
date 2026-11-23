import re, json
src=open('/home/claude/nomi/app.js').read()
# убрать комментарии
src=re.sub(r'(?m)^\s*//.*$','',src); src=re.sub(r'/\*.*?\*/','',src,flags=re.S)
src=re.sub(r'(?<![:"\'`\\])//[^\n"`]*$','',src,flags=re.M)
CY=re.compile(r'[А-Яа-яЁё]')
out=set()
def add(s):
    s=re.sub(r'\s+',' ',s).strip()
    if CY.search(s): out.add(s)
# template literals (наивно: без вложенных шаблонов)
i=0
def segs_of_template(t):
    # заменить ${...} (с учётом вложенности скобок) на \x00
    res=[];depth=0;buf='';j=0
    while j<len(t):
        if t[j:j+2]=='${':
            d=1;k=j+2
            while k<len(t) and d: 
                if t[k]=='{': d+=1
                elif t[k]=='}': d-=1
                k+=1
            inner=t[j+2:k-1]
            for lit in re.findall(r'"([^"\n]*)"',inner): add(lit)
            for lit in re.findall(r'`([^`]*)`',inner):
                for s in segs_of_template(lit): pass
            buf+='\x00'; j=k; continue
        buf+=t[j]; j+=1
    for part in re.split(r'<[^>]*>',buf):
        part=part.replace('\x00','{n}')
        add(part)
    return []
for m in re.finditer(r'`((?:[^`\\]|\\.)*)`',src,flags=re.S):
    segs_of_template(m.group(1))
for m in re.finditer(r'"((?:[^"\\\n]|\\.)*)"',src):
    for part in re.split(r'<[^>]*>',m.group(1)): add(part)
for m in re.finditer(r"'((?:[^'\\\n]|\\.)*)'",src):
    for part in re.split(r'<[^>]*>',m.group(1)): add(part)
h=open('/home/claude/nomi/index.html').read()
h=re.sub(r'<script.*?</script>','',h,flags=re.S)
for part in re.split(r'<[^>]*>',h): add(part)
for a in re.findall(r'(?:placeholder|aria-label|title|alt)="([^"]*)"',h): add(a)
json.dump(sorted(out),open('static.json','w'),ensure_ascii=False,indent=0)
print(len(out))
