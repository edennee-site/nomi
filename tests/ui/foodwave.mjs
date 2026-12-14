// Локальная проверка белого флюида и его жизненного цикла без сервера.
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
const source = fs.readFileSync(new URL("../../app.js", import.meta.url), "utf8");
const render = source.slice(source.indexOf("  function startFoodWave("), source.indexOf("  function noService()"));
const analyze = source.slice(source.indexOf("  let anReq = 0;"), source.indexOf("  const PROMPT ="));
assert(render.includes("function renderPhoto"));
const listeners = new Set(), motionListeners = new Set(), queue = new Map();
const motion = {matches:false, addEventListener:(_,f)=>motionListeners.add(f), removeEventListener:(_,f)=>motionListeners.delete(f)};
let id = 0, time = 0, slow = false;
const tick = (dt=17) => { time += dt; const jobs = [...queue.values()]; queue.clear(); jobs.forEach(f=>f(time)); };
const emit = set => [...set].forEach(f=>f());
const document = {activeElement:null, hidden:false, addEventListener:(_,f)=>listeners.add(f), removeEventListener:(_,f)=>listeners.delete(f)};
const classes = new Set(), layerClasses = new Set(["food-wave"]);
const classList = set => ({add:k=>set.add(k), remove:k=>set.delete(k), contains:k=>set.has(k)});
let writes=0, shadeWrites=0, last, lastShade, noContext=false, throwDraw=false;
const canvasCtx = (shadow=false) => ({
  createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)}),
  putImageData:image=>{
    if(throwDraw) throw Error("context lost");
    if(shadow){shadeWrites++; lastShade=Uint8ClampedArray.from(image.data)}
    else {writes++;last=Uint8ClampedArray.from(image.data)}
    if(slow) time+=3;
  }
});
const canvas = shadow => ({width:64,height:48,getContext:()=>!shadow&&noContext?null:canvasCtx(shadow)});
const layer={classList:classList(layerClasses),innerHTML:"",textContent:"",querySelector:s=>canvas(s===".fw-shade")};
const pv={isConnected:true,classList:classList(classes),querySelector:()=>layerClasses.has("food-wave")?layer:null};
const nodes={};
const add={photo:"image",items:[],done:false,label:null,hint:"",tab:"photo"};
let resolve,reject,rendered=0;
const c={document,matchMedia:()=>motion,requestAnimationFrame:f=>{queue.set(++id,f);return id},cancelAnimationFrame:i=>queue.delete(i),performance:{now:()=>time},add,$:k=>nodes[k]||null,icon:()=>"",esc:s=>s,raf2:f=>f(),sheetFoot:()=>{},haptic:()=>{},canRecognize:()=>true,closeGuard:()=>{},renderResults:()=>{rendered++},labelDone:()=>{rendered++},renderAdd:()=>{},sheetOpen:true,setInterval:()=>1,clearInterval:()=>{},PREM:null,premUse:()=>false,recognize:()=>new Promise((a,b)=>{resolve=a;reject=b})};
c.setTimeout = (f) => f(); // 2.1.487: analyze откладывает остановку анимации, в тесте выполняем сразу
vm.createContext(c);
vm.runInContext(render+"\n"+analyze,c);
const reset=()=>{
  assert.equal(queue.size,0);assert.equal(listeners.size,0);assert.equal(motionListeners.size,0);
  classes.clear();layerClasses.add("food-wave");pv.isConnected=true;document.hidden=false;motion.matches=false;noContext=false;throwDraw=false;slow=false;c.sheetOpen=true;
  Object.assign(add,{photo:"image",items:[],done:false,label:null,hint:"",tab:"photo"});
  for(const k of ["#a-body","#pv","#pv img","#p-hint","#p-retake","#p-go","#pv-tx","#p-res","#er-r","#er-s"])nodes[k]=k==="#pv"?pv:{style:{},classList:classList(classes),innerHTML:"",complete:true,scrollHeight:50};
};
function begin(){classes.add("scanning");return c.startFoodWave(pv,()=>c.sheetOpen&&add.tab==="photo")}
function clean(){assert.equal(queue.size,0);assert.equal(listeners.size,0);assert.equal(motionListeners.size,0)}
reset();
for(const label of [null,"123456"]){
  add.label=label;add.auto=label?"image":null;c.renderPhoto();
  assert.equal(nodes["#a-body"].innerHTML.includes('class="scan food-wave"'),true); // 2.1.487: этикетки тоже с новой анимацией
}
console.log("PASS: food photos and labels receive the new effect");
reset();
let stop=begin();assert(writes>0&&shadeWrites>0);const first=last;
for(let i=0;i<20;i++)tick();
assert.notDeepEqual(last,first);
assert(last.some((v,i)=>i%4===3&&v>200));assert(last.every((v,i)=>i%4===3||v===255));
assert(lastShade.every((v,i)=>i%4===3?v<=43:v===0));
document.hidden=true;emit(listeners);assert.equal(queue.size,0);const hiddenWrites=writes;tick(100);assert.equal(writes,hiddenWrites);
document.hidden=false;emit(listeners);tick();assert(writes>hiddenWrites);
motion.matches=true;emit(motionListeners);assert.equal(queue.size,0);const reducedWrites=writes;tick(100);assert.equal(writes,reducedWrites);
motion.matches=false;emit(motionListeners);tick();assert(writes>reducedWrites);
stop();stop();clean();
reset();motion.matches=true;const before=writes;stop=begin();assert.equal(writes,before);assert.equal(queue.size,0);stop();clean();
reset();stop=begin();c.sheetOpen=false;tick();clean();stop();
reset();stop=begin();pv.isConnected=false;tick();clean();stop();
reset();stop=begin();add.tab="home";tick();clean();stop();
reset();noContext=true;stop=begin();assert(!layerClasses.has("food-wave"));clean();stop();
reset();stop=begin();throwDraw=true;tick();assert(!layerClasses.has("food-wave"));clean();stop();
reset();slow=true;stop=begin();for(let i=0;i<70;i++)tick(17);const slowWrites=writes;for(let i=0;i<10;i++)tick(17);assert(writes-slowWrites<10,"slow rendering falls back to 30fps");stop();clean();
console.log("PASS: white moving field, local contrast, hidden/reduced motion, stop/close/retake, fallback and adaptive frame rate");
reset();c.renderPhoto();let p=c.analyze();assert(classes.has("scanning"));tick();resolve([{name:"test"}]);await p;assert(add.done);assert(rendered>0);assert(!classes.has("scanning"));clean();
reset();c.renderPhoto();p=c.analyze();tick();reject(new Error("test"));await p;assert.match(nodes["#p-res"].innerHTML,/Не получилось распознать/);assert(!classes.has("scanning"));clean();
reset();c.renderPhoto();p=c.analyze();tick();c.sheetOpen=false;tick();clean();resolve([{name:"test"}]);await p;assert.equal(add.items.length,0);clean();
reset();c.renderPhoto();p=c.analyze();tick();add.tab="home";tick();clean();resolve([{name:"test"}]);await p;assert.equal(add.items.length,0);clean();
reset();add.label="123456";add.auto="image";layerClasses.delete("food-wave");c.renderPhoto();const labelWrites=writes;p=c.analyze();assert.equal(writes,labelWrites);assert.equal(queue.size,0);resolve([{name:"test"}]);await p;clean();
console.log("PASS: actual analyze() success, error, close, back and label paths");
