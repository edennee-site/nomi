# тесты в другом языке: записываем всё, что осталось по-русски
import playwright.async_api as pa, os
LANG = os.environ.get("NOMI_LANG", "en")
OUT = os.environ.get("MISS_OUT", f"/home/claude/i18n/miss_{LANG}.txt")
JS = r"""(()=>{try{localStorage.setItem('nomi-lang','%s')}catch(e){}
const CY=/[А-Яа-яЁё]/,seen=new Set();
const rep=t=>{t=t.replace(/\s+/g,' ').trim();if(!t||seen.has(t))return;seen.add(t);console.log('__MISS__'+t)};
setInterval(()=>{if(!document.body)return;const w=document.createTreeWalker(document.body,4);let x;while(x=w.nextNode()){const p=x.parentElement;if(!p||p.closest('[data-notr],textarea,script,style'))continue;if(CY.test(x.nodeValue)&&p.getClientRects().length)rep(x.nodeValue)}
document.querySelectorAll('[placeholder],[aria-label]').forEach(e=>['placeholder','aria-label'].forEach(a=>{const v=e.getAttribute(a);if(v&&CY.test(v))rep('@'+v)}));
if(window.NOMI_I18N)NOMI_I18N.miss.forEach(k=>rep('#'+k));},400);})()""" % LANG
def hook(page):
    page.on("console", lambda m: m.text.startswith("__MISS__") and open(OUT, "a").write(m.text[8:] + "\n"))
_cnp = pa.BrowserContext.new_page
async def cnp(self, *a, **k):
    p = await _cnp(self, *a, **k); hook(p); return p
pa.BrowserContext.new_page = cnp
_bnc = pa.Browser.new_context
async def bnc(self, *a, **k):
    c = await _bnc(self, *a, **k); await c.add_init_script(JS); return c
pa.Browser.new_context = bnc
_bnp = pa.Browser.new_page
async def bnp(self, *a, **k):
    c = await _bnc(self, *a, **k); await c.add_init_script(JS); p = await _cnp(c); hook(p); return p
pa.Browser.new_page = bnp
