import asyncio, sys
from playwright.async_api import async_playwright
TG="""window.Telegram={WebApp:{initData:'',initDataUnsafe:{user:{id:1,first_name:'Эдем'}},version:'8.0',platform:'ios',colorScheme:'light',themeParams:{},ready(){},expand(){},onEvent(){},offEvent(){},setHeaderColor(){},setBackgroundColor(){},setBottomBarColor(){},disableVerticalSwipes(){},isVersionAtLeast(){return true},BackButton:{show(){},hide(){},onClick(){},offClick(){}},HapticFeedback:{impactOccurred(){},notificationOccurred(){},selectionChanged(){}},CloudStorage:{getItem(k,c){c(null,'')},setItem(k,v,c){c&&c(null,true)},getKeys(c){c(null,[])},removeItems(k,c){c&&c(null,true)}},lockOrientation(){},checkHomeScreenStatus(c){c('unsupported')}}};"""
async def page(b, theme="light", url="?demo=1&wk=fat&lang=ru", *, timezone="UTC"):
  ctx=await b.new_context(viewport={"width":390,"height":844},device_scale_factor=2,color_scheme=theme,timezone_id=timezone)
  pg=await ctx.new_page()
  async def h(r):
    u=r.request.url
    if "telegram.org" in u: await r.fulfill(status=200,content_type="application/javascript",body=TG.replace("colorScheme:'light'","colorScheme:'%s'"%theme)); return
    if "workers.dev" in u or "gstatic" in u or "jsdelivr" in u: await r.abort(); return
    await r.continue_()
  await pg.route("**/*",h); await pg.goto("http://127.0.0.1:8765/"+url); await pg.wait_for_timeout(2500)
  await pg.add_style_tag(content='.coach,.coach-wrap,.celeb{display:none!important}')
  return pg
