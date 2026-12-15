"""Owner-only, simulated microphone/ASR to test UI, timing and cleanup without recording anyone."""
import json
import os
from playwright.sync_api import sync_playwright
import meal_rhythm as fixtures
import quick_plus as q

A = 7522707503
REMOTE = []
MOCK_ASR = """self.onmessage=({data})=>{
 const {id, pcm, rate, lang}=data; if (rate!==16000 || lang!=='ru' || pcm.length<1000)
  return self.postMessage({id,type:'error'});
 self.postMessage({id,type:'loading'});
 self.postMessage({id,type:'working',index:0,total:pcm.length>16000*60?6:1});
 const text='Курица с рисом, 280 граммов, и чай без сахара.';
 const long=pcm.length>16000*120;
 setTimeout(()=>self.postMessage({id,type:'done',text:long?text.repeat(24)+' Последнее блюдо: яблоко.':text}),75);
};"""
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


def fixture(br, uid, auth=True, width=390, *, enable_trial=False):
    c = br.new_context(viewport={"width":width,"height":844},is_mobile=True,has_touch=True)
    pg = c.new_page()
    tg = fixtures.TG.replace("initData:''", "initData:'voice-fixture'" if auth else "initData:''")
    tg = tg.replace("user:{first_name:", f"user:{{id:{uid},first_name:")
    requests, errors = [], []
    pg.on("pageerror",lambda e:errors.append(str(e)))
    pg.clock.set_fixed_time(fixtures.NOW)
    def route(r):
        u=r.request.url;requests.append((r.request.method,u))
        if "telegram.org" in u: r.fulfill(content_type="application/javascript",body=tg)
        elif "/voice-worker.js?" in u: r.fulfill(content_type="application/javascript",body=MOCK_ASR)
        elif enable_trial and u.startswith(fixtures.URL) and "/app.js?" in u:
            original = r.fetch()
            body = original.text()
            paused = "const VOICE_TRIAL_ENABLED = false;"
            assert body.count(paused) == 1
            r.fulfill(response=original, body=body.replace(paused, "const VOICE_TRIAL_ENABLED = true;"))
        elif u.startswith(fixtures.URL): r.continue_()
        else: r.abort()
    pg.route("**/*",route)
    data=fixtures.fixture([(420,550,550,210)]*7)
    data["profile"]["name"]="А"
    pg.add_init_script("localStorage.setItem('porsiya.v1',"+json.dumps(json.dumps(data))+");")
    pg.add_init_script("("+MOCK_MIC+")();")
    pg.goto(fixtures.URL+"?lang=ru")
    pg.locator("#s-today.active #fab, #s-today.active #t-ava").first.wait_for()
    pg.locator("#fab").tap()
    pg.locator("#h-txt").tap()
    pg.locator("#t-in").wait_for()
    return c,pg,requests,errors


def owner_record(pg):
    pg.locator(".nv-row[data-mode=idle] .nv-btn").tap()
    pg.locator(".nv-row[data-mode=record]").wait_for()
    assert pg.locator(".nv-wave i").count()==26
    assert pg.locator("#t-in").evaluate("e=>e.readOnly")
    assert pg.locator("#p-re").is_disabled()


def main():
    exe=os.environ.get("NOMI_TEST_CHROMIUM")
    with sync_playwright() as p:
        br=p.chromium.launch(**({"executable_path":exe,"args":["--no-sandbox","--no-zygote","--disable-gpu"]} if exe else {}))
        c,g,net,err=fixture(br,A)
        g.wait_for_timeout(560)
        field=g.locator("#t-in")
        assert field.evaluate("e=>document.activeElement===e")
        field.fill("150 граммов гречки")
        assert field.input_value()=="150 граммов гречки"
        assert not g.locator("#p-re").is_disabled()
        assert g.locator(".nv-row").count()==0 and not any("/voice" in u and fixtures.URL in u for _,u in net)
        assert g.evaluate("voiceProbe.calls")==0 and not err,err
        c.close()
        print("Production pause: signed owner A can type and no voice module or microphone starts")
        for uid,auth in [(130085913,True),(123456789,True),(A,False)]:
            c,g,net,err=fixture(br,uid,auth,enable_trial=True)
            g.wait_for_timeout(560)
            assert g.locator(".nv-row").count()==0 and not any("/voice" in u and fixtures.URL in u for _,u in net)
            assert g.locator("#t-in").evaluate("e=>document.activeElement===e")
            assert not err,err
            c.close()
        print("Guest, other owner and unsigned A: no voice control/module; keyboard flow unchanged")
        c,g,net,err=fixture(br,A,width=320,enable_trial=True)
        g.locator(".nv-row").wait_for(state="visible",timeout=6000)
        assert g.locator(".nv-row").evaluate("e=>e.scrollWidth<=e.clientWidth")
        assert g.evaluate("voiceProbe.calls")==0
        g.locator("#t-in").fill("Завтрак.")
        owner_record(g)
        g.evaluate("feedVoice(18,.12)")
        g.get_by_role("button",name="Остановить запись").tap()
        g.wait_for_function("document.querySelector('#t-in').value.includes('280 граммов')")
        assert g.locator("#t-in").input_value().startswith("Завтрак. Курица")
        assert not g.locator("#p-re").is_disabled()
        assert g.evaluate("voiceProbe.stops===1 && voiceProbe.calls===1")
        assert not any("/recognize" in u for _,u in net)
        g.locator("#t-in").fill("")
        owner_record(g)
        g.evaluate("feedVoice(16,.12);feedVoice(99,0)")
        assert g.locator(".nv-row[data-mode=record]").count()==1
        g.evaluate("feedVoice(1,0)")
        g.wait_for_function("document.querySelector('#t-in').value.includes('без сахара')")
        assert g.evaluate("voiceProbe.stops===2")
        assert not any("/recognize" in u for _,u in net)
        g.locator("#t-in").fill("")
        owner_record(g)
        for _ in range(13):
            g.evaluate("feedVoice(100,.10)")
            assert g.locator(".nv-row[data-mode=record]").count()==1
        g.get_by_role("button",name="Остановить запись").tap()
        g.wait_for_function("document.querySelector('#t-in').value.endsWith('яблоко.')")
        assert len(g.locator("#t-in").input_value())>500
        assert g.locator("#t-in").get_attribute("maxlength")=="3000"
        assert g.evaluate("voiceProbe.stops===3")
        print("130 seconds kept before Stop; text past the old 500-char cap and its ending remain editable.")
        g.locator("#t-in").fill("")
        owner_record(g)
        g.evaluate("feedVoice(100,0)")
        g.locator(".nv-row[data-mode=idle]").wait_for()
        assert g.locator("#t-in").input_value()==""
        assert "Не расслышал речь" in g.locator(".nv-note").inner_text()
        assert g.evaluate("voiceProbe.stops===4")
        g.evaluate("voiceProbe.deny=true")
        g.locator(".nv-row .nv-btn").tap()
        g.get_by_text("Нет доступа к микрофону.",exact=False).wait_for()
        assert not g.locator("#t-in").evaluate("e=>e.readOnly")
        g.evaluate("voiceProbe.deny=false;voiceProbe.streamPending=true")
        g.locator(".nv-row .nv-btn").tap()
        g.locator(".nv-row[data-mode=permission]").wait_for()
        g.locator("#sh-close").tap()
        g.locator("#sheet.open").wait_for(state="detached")
        g.evaluate("voiceProbe.allow()")
        g.wait_for_function("voiceProbe.stops===5")
        assert not err,err
        print("A: actual UI routes, 10s silence, manual stop, blank recording, denied permission and late stream cleanup; never auto-counts")
        c.close()
        br.close()
    print("ISSUES none")


if __name__=="__main__":
    main()
