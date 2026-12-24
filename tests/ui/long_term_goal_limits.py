"""Actual goal editor on isolated synthetic profiles; no external requests."""
import os
from pathlib import Path
from urllib.parse import urlsplit,unquote
from playwright.sync_api import sync_playwright
repo=Path(__file__).resolve().parents[2];base='http://nomi-goals.test'
def run(p,case):
 age,sex,height,weight,target,direction=case
 def route(r):
  u=urlsplit(r.request.url);f=(repo/(unquote(u.path).lstrip('/') or 'index.html')).resolve()
  if r.request.url.startswith(base+'/') and f.is_relative_to(repo) and f.is_file():
   return r.fulfill(path=f)
  r.abort()
 p.route('**/*',route);errors=[];p.on('pageerror',lambda e:errors.append(str(e)))
 p.goto(base+'/?demo=1&lang=ru',wait_until='domcontentloaded')
 p.wait_for_function("()=>window.__porsiya?.S?.()?.onboarded===true",timeout=12000)
 p.evaluate("""([age,sex,height,w,direction])=>{const s=window.__porsiya.S();s.plan=null;Object.assign(s.profile,{age,sex,height,weight:w,goal:direction,steps:0,train:{n:0,min:60,type:'strength',days:[]},manual:{on:false,k:0,p:0,f:0,c:0}});const last=Object.keys(s.weights).sort().at(-1)||new Date().toISOString().slice(0,10);s.weights={[last]:w}}""",[age,sex,height,weight,direction])
 p.locator('[data-tab="profile"]').click();p.locator('#pr-plan').click()
 value=p.locator('[data-step="target"] .val');value.wait_for();value.click()
 inp=value.locator('input');inp.fill(str(target));inp.press('Enter')
 actual=float(value.locator('[data-v]').inner_text().replace(',','.'))
 enabled=p.locator('#pe-save').is_enabled()
 warning=p.locator('#pe-sum .ps-warn').all_text_contents()
 if age>=20 and weight/(height/100)**2>=18.5:
  assert actual==target and enabled,(case,actual,enabled,warning)
  p.locator('#pe-save').click()
  p.wait_for_function("(goal)=>window.__porsiya.S().plan?.target===goal",arg=target)
  assert p.evaluate("window.__porsiya.pinfo().forecast"),case
  # Forecast and milestones exist; not actual personalized treatment.
  result=p.evaluate("()=>{const x=window.__porsiya.pinfo();return {weeks:x.weeks,stages:x.ms.length}}")
  assert result['weeks']>0 and result['stages']>=1
  print('PATCHED adult',weight,'→',target,sex,'saved; valid forecast, milestones',result['stages'],flush=True)
 else:
  assert actual==target and not enabled and warning and not p.locator('#pe-sum .ps-row').count(),(case,actual,enabled,warning)
  assert p.evaluate("window.__porsiya.S().plan")==None
  print('PATCHED clinical guard',weight,'→',actual,'entered, automatic plan blocked',flush=True)
 assert not errors,errors
 p.close()
with sync_playwright() as pw,pw.chromium.launch(executable_path=os.environ.get('NOMI_CHROMIUM'),args=['--no-sandbox','--no-zygote']) as b:
 for case in [(30,'f',175,120,70,'lose'),(30,'f',175,160,70,'lose'),(30,'m',180,40,45,'gain'),(30,'m',180,40,80,'gain'),(30,'m',180,40,90,'gain'),(30,'m',180,65,80,'gain'),(17,'f',175,100,70,'lose')]:
  p=b.new_page(viewport={'width':402,'height':874},has_touch=True,is_mobile=True,reduced_motion='reduce')
  run(p,case)
