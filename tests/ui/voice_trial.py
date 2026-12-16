"""Plus-only, simulated microphone/ASR to test UI, timing and cleanup without recording anyone."""
import json
import os
from playwright.sync_api import sync_playwright
import meal_rhythm as fixtures
import struct
import gzip
from urllib.parse import urlparse
from pathlib import Path

A = 7522707503
MOCK_MIC = """()=>{
 window.voiceProbe={calls:0,stops:0,deny:false,contextCloses:0, sent:[], streamPending:false};
 Object.defineProperty(navigator.mediaDevices,'getUserMedia',{value:async (opts)=>{
   const s=voiceProbe; s.calls++;
   if(!opts.audio||opts.video)throw new Error('expected audio only');
   if(s.deny)throw new DOMException('denied','NotAllowedError');
   if(s.streamPending)await new Promise(resolve=>s.allow=resolve);
   const t=new EventTarget();t.stop=()=>s.stops++;
   return {getTracks:()=>[t],getAudioTracks:()=>[t]};
 }});
 window.AudioContext=class {
  sampleRate=16000; state='running'; destination={};
  audioWorklet={addModule:async()=>{}};
  resume(){return Promise.resolve()}
  close(){this.state='closed';voiceProbe.contextCloses++;return Promise.resolve()}
  createMediaStreamSource(){return {connect(){},disconnect(){}}}
 };
 window.AudioWorkletNode=class {
   constructor(){this.port={};voiceProbe.mic=this;}
   connect(){}
   disconnect(){}
 };
 window.feedVoice=(chunks,volume)=>{
   for(let k=0;k<chunks;k++) {
     const a=new Float32Array(1600);
     for(let i=0;i<a.length;i++) a[i]=Math.sin(i/7)*volume;
     voiceProbe.mic.port.onmessage?.({data:a});
   }
 };
}"""


def fixture(br, uid, auth=True, width=390, *, premium=False, lang="ru", hold_module=False, cached=False, hold_me=False, mobile=True):
    c = br.new_context(viewport={"width":width,"height":844},is_mobile=mobile,has_touch=mobile)
    pg = c.new_page()
    tg = fixtures.TG.replace("initData:''", "initData:'voice-fixture'" if auth else "initData:''")
    tg = tg.replace("user:{first_name:", f"user:{{id:{uid},first_name:")
    tg = tg.replace("impactOccurred(){}", "impactOccurred(kind){(window.__impacts ||= []).push(kind)}")
    requests, errors = [], []
    me_routes=[]
    me_data={"premium":premium,"owner":uid==A,"stars":100,"limit":50 if premium else 5, "left":5,"free":5,"max":50,"ready":True, "until": 0}
    pg.on("pageerror",lambda e:errors.append(str(e)))
    pg.clock.set_fixed_time(fixtures.NOW)
    def route(r):
        u=r.request.url;requests.append((r.request.method,u))
        if "telegram.org" in u: r.fulfill(content_type="application/javascript",body=tg)
        elif urlparse(u).path.rstrip("/") == "/me":
            if hold_me: me_routes.append(r)
            else: r.fulfill(json=me_data)
        elif urlparse(u).path == "/voice/transcribe":
            if pg.evaluate("voiceProbe.checkStop || false"):
                assert pg.locator(".nv-row[data-mode=decode].nv-stop-feedback").count()==1
                assert "Преобразую в текст" in pg.locator(".nv-row[data-mode=decode] [role=status]").inner_text()
                assert pg.locator(".nv-row[data-mode=decode] .nv-btn").evaluate("e=>getComputedStyle(e).animationName")=="nv-stop-tap"
            raw=r.request.post_data_buffer
            mime=r.request.headers["content-type"]
            assert r.request.method=="POST" and mime in ("audio/wav","application/gzip")
            if mime=="application/gzip":
                if pg.evaluate("voiceProbe.legacyFormat || false"):
                    r.fulfill(status=415,json={"error":"voice_audio"})
                    return
                size=len(raw)
                raw=gzip.decompress(raw)
                assert size<len(raw)
            assert raw[:4]==b"RIFF" and raw[8:16]==b"WAVEfmt " and raw[36:40]==b"data"
            assert struct.unpack_from("<I",raw,24)[0]==16000
            assert struct.unpack_from("<I",raw,40)[0]==len(raw)-44
            assert len(raw)<=44+120*32000
            if pg.evaluate("voiceProbe.reject || false"):
                r.fulfill(status=429,json={"error":"voice_quota"})
            else:
                text=pg.evaluate("voiceProbe.nextText || null") or "Курица с рисом, 280 граммов, и чай без сахара."
                r.fulfill(json={"text":text*24+" Последнее блюдо: яблоко." if len(raw)==44+120*32000 else text})
        elif urlparse(u).path.endswith("/voice.js") and hold_module:
            src=(Path(__file__).resolve().parents[2]/"voice.js").read_text()
            r.fulfill(content_type="application/javascript",body="await new Promise(r=>window.releaseVoiceModule=r);\n"+src)
        elif u.startswith(fixtures.URL): r.continue_()
        else: r.abort()
    pg.route("**/*",route)
    data=fixtures.fixture([(420,550,550,210)]*7)
    data["profile"]["name"]="А"
    pg.add_init_script("localStorage.setItem('porsiya.v1',"+json.dumps(json.dumps(data))+");")
    pg.add_init_script("("+MOCK_MIC+")();")
    if cached:
        snap=json.dumps({"u":str(uid),"t":None,"p":me_data})
        pg.add_init_script("(()=>{const c="+snap+"; c.t=Date.now();localStorage.setItem('porsiya.v1.me',JSON.stringify(c));})();")
    pg.goto(fixtures.URL+"?lang="+lang)
    pg.locator("#s-today.active #fab, #s-today.active #t-ava").first.wait_for()
    for selector in ("#fab","#h-txt"):
        (pg.locator(selector).tap if mobile else pg.locator(selector).click)()
    pg.locator("#t-in").wait_for()
    if hold_me: return c,pg,requests,errors,me_routes,me_data
    return c,pg,requests,errors


def owner_record(pg):
    pg.locator(".nv-row[data-mode=idle] .nv-btn").tap()
    pg.locator(".nv-row[data-mode=record]").wait_for()
    assert pg.locator(".tx-box .nv-wave i").count()==32
    assert pg.locator(".nv-btn .nv-stop").count()==1
    assert not pg.locator(".nv-note[role=status]").is_visible()
    assert pg.locator("#t-in").evaluate("e=>e.readOnly")
    assert pg.locator("#p-re").is_disabled()


def main():
    exe=os.environ.get("NOMI_TEST_CHROMIUM")
    with sync_playwright() as p:
        br=p.chromium.launch(**({"executable_path":exe,"args":["--no-sandbox","--no-zygote","--disable-gpu"]} if exe else {}))
        for uid,auth,prem,lang in [(130085913,True,False,"ru"),(123456789,True,False,"ru"),
                                  (A,False,False,"ru"),(A,True,True,"en")]:
            c,g,net,err=fixture(br,uid,auth,premium=prem,lang=lang)
            g.wait_for_timeout(560)
            assert g.locator(".nv-row, #voice-plus-note").count()==0
            assert not any("/voice" in u for _,u in net)
            assert g.locator("#t-in").evaluate("e=>document.activeElement===e")
            if not prem and lang=="ru":
                field=g.locator("#t-in")
                field.fill("150 граммов гречки")
                field.press("Enter")
                field.press_sequentially("и чай")
                assert field.input_value()=="150 граммов гречки\nи чай"
                assert not any("/recognize" in u for _,u in net)
                assert g.locator("#p-res").inner_text()==""
                assert g.evaluate("voiceProbe.calls")==0
            assert not err,err
            c.close()
        print("Free has no built-in voice UI; typing and Enter work normally.")
        for tier in (False,True):
            c,g,net,err=fixture(br,424242,premium=tier,cached=True)
            g.locator("#f-gal").set_input_files(Path(__file__).with_name("plate.jpg"))
            g.locator("#p-hint").wait_for()
            assert g.locator(".nv-row, #voice-plus-note").count()==0
            g.locator("#p-hint").fill("Фото: рис")
            assert g.locator("#p-hint").input_value()=="Фото: рис"
            assert g.evaluate("voiceProbe.calls")==0 and not any("/voice/transcribe" in u for _,u in net)
            assert not err,err
            c.close()
        print("Food photo hint has neither a voice button nor a locked label on Free and Plus.")
        c,g,net,err,pending,data=fixture(br,424242,premium=True,hold_me=True)
        field=g.locator("#t-in")
        field.fill("Мой черновик")
        g.wait_for_timeout(150)
        assert pending and g.locator(".nv-trial").count()==0
        for r in pending[:]:
            r.fulfill(json=data)
            pending.remove(r)
        g.locator(".nv-trial[data-mode=idle]").wait_for()
        assert field.input_value()=="Мой черновик" and field.get_attribute("maxlength")=="3000"
        assert g.evaluate("voiceProbe.calls")==0
        assert not err,err
        for r in pending: r.fulfill(json=data)
        c.close()
        print("On a cold start, active Plus arriving while editing enables the mic without replacing the draft.")
        c,g,net,err=fixture(br,424242,width=320,premium=True,hold_module=True,cached=True)
        row=g.locator(".nv-trial")
        mic=row.get_by_role("button",name="Сказать голосом")
        assert row.is_visible() and mic.is_disabled()
        assert g.evaluate("voiceProbe.calls")==0
        assert g.locator(".nv-wave").count()==0
        g.wait_for_function("typeof window.releaseVoiceModule==='function'")
        assert any(urlparse(u).path.endswith("/voice.js") for _,u in net)
        width=row.evaluate("e=>e.clientWidth")
        height=row.evaluate("e=>e.clientHeight")
        g.evaluate("window.releaseVoiceModule()")
        g.wait_for_function("!document.querySelector('.nv-trial button').disabled")
        assert row.evaluate("e=>[e.clientWidth,e.clientHeight]")==[width,height]
        assert g.evaluate("voiceProbe.calls")==0
        assert not err,err
        c.close()
        print("Cached Plus mic appears with the text field even while voice.js is pending, without layout shift or mic prompt.")
        c,g,net,err=fixture(br,424242,width=320,premium=True,cached=True)
        g.locator(".nv-row[data-mode]").wait_for(state="visible",timeout=6000)
        assert g.locator(".nv-row[data-mode]").evaluate("e=>e.scrollWidth<=e.clientWidth")
        assert g.evaluate("voiceProbe.calls")==0
        assert not g.locator(".nv-note[role=status]").is_visible()
        g.locator("#t-in").fill("Завтрак.")
        icon=g.locator(".nv-row[data-mode] .nv-btn")
        center="e=>{const a=e.getBoundingClientRect(), p=e.parentElement.getBoundingClientRect();return [a.x+a.width/2-p.x,a.y+a.height/2-p.y]}"
        a=icon.evaluate(center)
        owner_record(g)
        b2=icon.evaluate(center)
        assert max(abs(x-y) for x,y in zip(a,b2)) < 0.75,(a,b2)
        g.evaluate("feedVoice(18,.12)")
        assert g.locator(".nv-wave i").last.evaluate("e=>Number(e.style.getPropertyValue('--nv-level'))")>.40
        g.evaluate("voiceProbe.checkStop=true; window.__impacts=[]")
        g.get_by_role("button",name="Остановить запись").tap()
        g.wait_for_function("document.querySelector('#t-in').value.includes('280 граммов')")
        assert g.evaluate("window.__impacts.join(',')")=="light"
        g.evaluate("voiceProbe.checkStop=false; window.__impacts=[]")
        print("Manual Stop visibly responds before the upload and sends one light haptic.")
        assert g.locator("#t-in").input_value().startswith("Завтрак. Курица")
        assert not g.locator("#p-re").is_disabled()
        assert g.evaluate("voiceProbe.stops===1 && voiceProbe.calls===1")
        assert not any("/recognize" in u for _,u in net)
        first = g.locator("#t-in").input_value()
        typed = first + "\nИ ещё сырники, 2 штуки."
        g.locator("#t-in").fill(typed)
        g.evaluate("voiceProbe.nextText='Айран, 250 мл.'; voiceProbe.legacyFormat=true")
        owner_record(g)
        g.evaluate("feedVoice(16,.12);feedVoice(99,0)")
        assert g.locator(".nv-row[data-mode=record]").count()==1
        g.evaluate("feedVoice(1,0)")
        g.wait_for_function("document.querySelector('#t-in').value.endsWith('Айран, 250 мл.')")
        assert g.locator("#t-in").input_value() == typed + " Айран, 250 мл."
        g.evaluate("voiceProbe.nextText=null; voiceProbe.legacyFormat=false")
        print("First dictation, manual edit and second dictation all kept in the same field")
        assert g.evaluate("voiceProbe.stops===2 && window.__impacts.length===0")
        assert not g.locator(".nv-row.nv-stop-feedback").count()
        assert not any("/recognize" in u for _,u in net)
        g.locator("#t-in").fill("")
        owner_record(g)
        for _ in range(11):
            g.evaluate("feedVoice(100,.10)")
            assert g.locator(".nv-row[data-mode=record]").count()==1
        g.evaluate("feedVoice(100,.10)")
        g.wait_for_function("document.querySelector('#t-in').value.endsWith('яблоко.')")
        assert len(g.locator("#t-in").input_value())>500
        assert g.locator("#t-in").get_attribute("maxlength")=="3000"
        assert g.evaluate("voiceProbe.stops===3")
        print("120 seconds auto-stop; text past the old 500-char cap and its ending remain editable.")
        g.locator("#t-in").fill("")
        owner_record(g)
        g.evaluate("feedVoice(100,0)")
        g.locator(".nv-row[data-mode=idle]").wait_for()
        assert g.locator("#t-in").input_value()==""
        assert "Не расслышал речь" in g.locator(".nv-note[role=status]").inner_text()
        assert g.evaluate("voiceProbe.stops===4")
        g.locator("#t-in").fill("Ручной текст")
        g.evaluate("voiceProbe.reject=true")
        owner_record(g)
        g.evaluate("feedVoice(18,.12)")
        g.get_by_role("button",name="Остановить запись").tap()
        g.get_by_text("Диктовка временно недоступна.",exact=False).wait_for()
        assert g.locator("#t-in").input_value()=="Ручной текст" and not g.locator("#p-re").is_disabled()
        g.evaluate("voiceProbe.deny=true")
        g.locator(".nv-row[data-mode] .nv-btn").tap()
        g.get_by_text("Нет доступа к микрофону.",exact=False).wait_for()
        assert not g.locator("#t-in").evaluate("e=>e.readOnly")
        g.evaluate("voiceProbe.deny=false;voiceProbe.streamPending=true")
        g.locator(".nv-row[data-mode] .nv-btn").tap()
        g.locator(".nv-row[data-mode=permission]").wait_for()
        g.locator("#sh-close").tap()
        g.locator("#sheet.open").wait_for(state="detached")
        g.evaluate("voiceProbe.allow()")
        g.wait_for_function("voiceProbe.stops===6")
        assert not err,err
        assert len([u for _,u in net if "/voice/transcribe" in u])==5
        assert not any("voice-worker" in u or "huggingface" in u or "cdn.jsdelivr" in u or "/recognize" in u for _,u in net)
        print("A: actual UI routes, 10s silence, manual stop, blank recording, denied permission and late stream cleanup; never auto-counts")
        c.close()
        br.close()
    print("ISSUES none")


if __name__=="__main__":
    main()
