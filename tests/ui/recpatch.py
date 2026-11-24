# подключает к любым тестам запись всех русских текстов, которые появляются на странице
import playwright.async_api as pa, os
REC_JS = r"""(()=>{const CY=/[А-Яа-яЁё]/;const seen=new Set();
const num=s=>s.replace(/\d+(?:[\s  ]\d{3})*(?:[.,]\d+)?/g,'{n}');
const rec=t=>{if(!t||!CY.test(t))return;t=t.replace(/\s+/g,' ').trim();if(!t)return;const k=num(t);if(!seen.has(k)){seen.add(k);console.log('__REC__'+k);}};
const AT=['placeholder','aria-label','title','alt','data-label'];
const scan=n=>{if(!n)return;if(n.nodeType===3){rec(n.nodeValue);return}if(n.nodeType!==1)return;AT.forEach(a=>n.hasAttribute&&n.hasAttribute(a)&&rec(n.getAttribute(a)));if(n.tagName==='SCRIPT'||n.tagName==='STYLE')return;
 const w=document.createTreeWalker(n,5);let x;while(x=w.nextNode()){if(x.nodeType===3)rec(x.nodeValue);else AT.forEach(a=>x.hasAttribute(a)&&rec(x.getAttribute(a)))}};
new MutationObserver(ms=>{for(const m of ms){if(m.type==='characterData')rec(m.target.nodeValue);else if(m.type==='attributes')rec(m.target.getAttribute(m.attributeName));else m.addedNodes.forEach(scan)}}).observe(document,{subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:AT});
addEventListener('DOMContentLoaded',()=>{scan(document.body);document.title&&rec(document.title);
 const T=window.Telegram&&Telegram.WebApp;if(T){['showAlert','showConfirm','showPopup'].forEach(f=>{const o=T[f];if(o)T[f]=function(a,...r){rec(typeof a==='string'?a:(a&&(a.message+' '+(a.title||''))));return o.call(this,a,...r)}})}});
})()"""
OUT = os.environ.get("REC_OUT", "/home/claude/i18n/rec.txt")
def hook(page):
    page.on("console", lambda m: m.text.startswith("__REC__") and open(OUT, "a").write(m.text[7:] + "\n"))
_cnp = pa.BrowserContext.new_page
async def cnp(self, *a, **k):
    p = await _cnp(self, *a, **k); hook(p); return p
pa.BrowserContext.new_page = cnp
_bnc = pa.Browser.new_context
async def bnc(self, *a, **k):
    c = await _bnc(self, *a, **k); await c.add_init_script(REC_JS); return c
pa.Browser.new_context = bnc
_bnp = pa.Browser.new_page
async def bnp(self, *a, **k):
    c = await _bnc(self, *a, **k); await c.add_init_script(REC_JS); p = await _cnp(c); hook(p); return p
pa.Browser.new_page = bnp
