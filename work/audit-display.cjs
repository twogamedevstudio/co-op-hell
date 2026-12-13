'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const assert=require('node:assert/strict');
const test=require('node:test');
function boot({saved={},noStorage=false,device=false,dpr=1,touch=false}={}){
  const controls=[],events={},timers=new Map(),settings={...saved};
  const gl=new Proxy({getShaderParameter:()=>true,getProgramParameter:()=>true},{get:(obj,key)=>obj[key]??(()=>{})});
  const element=()=>({
    dataset:{},children:[],attributes:{},
    getContext:()=>gl,
    toggleAttribute(name,value){this.attributes[name]=value;},
    setAttribute(name,value){this.attributes[name]=value;},
    addEventListener(type,fn){this[type]=fn;},
    append(el){this.children.push(el);if(el.type==='button')controls.push(el);},
    prepend(el){this.children.unshift(el);},
  });
  let id=0,clock=0;
  const document={documentElement:element(),createElement:element,addEventListener(){}};
  const system={matches:device,addEventListener(event,handler){this[event]=handler;}};
  const window={devicePixelRatio:dpr,matchMedia:q=>q==='(pointer: coarse)'?{matches:touch}:system,addEventListener(type,fn){events[type]=fn;}};
  const ctx=vm.createContext({window,document,performance:{now:()=>clock},
    setTimeout(fn,ms){timers.set(++id,{fn,deadline:clock+ms});return id;},
    clearTimeout(i){timers.delete(i);},
    localStorage:{getItem(key){if(noStorage)throw Error();return settings[key]??null;},
      setItem(key,value){if(noStorage)throw Error();settings[key]=value;}}});
  for(const script of ['display','render3d','sound-mix']){
    const file=path.join(__dirname,'hellsite','src',script+'.js');
    vm.runInContext(fs.readFileSync(file,'utf8'),ctx,{filename:file});
  }
  const display=window.HellDisplay;display.mount(element(),()=>{});
  function choose(key,i){controls.find(b=>b.dataset.display===key&&+b.dataset.value===i).click();}
  function advance(ms){
    clock+=ms;
    for(const [n,job] of timers)if(clock>=job.deadline){timers.delete(n);job.fn();}
  }
  return {display,choose,window,system,settings,advance,events,document};
}
function playfield({Hell3D},clientWidth,clientHeight){
  const canvas={clientWidth,clientHeight},ctx={canvas,save(){},restore(){},setTransform(){}};
  return Hell3D.withPlayfield(ctx,()=>{
    const buffer=Hell3D.stage().canvas;
    return {hud:[canvas.width,canvas.height],scene:[buffer.width,buffer.height],bounds:Hell3D.playfieldBounds(ctx)};
  },{wide:true});
}
test('desktop backing covers native pixels without raising the phone or economy workload',()=>{
  const {display,choose}=boot({dpr:2});
  assert.equal(display.density(1536,864),2);
  choose('quality',1);
  assert.equal(display.density(1920,1080),2);
  choose('quality',2);
  assert.ok(display.density(1920,1080)<=1);
  const phone=boot({dpr:3,touch:true}).display;
  assert.ok(phone.density(844,390)<3);
});
test('portrait phone and economy buffers respect the HD bound without cropping the playfield',()=>{
  for(const touch of [true,false]){
    const {window,choose}=boot({touch,dpr:3});
    if(!touch)choose('quality',2);
    const {hud,scene,bounds}=playfield(window,390,844);
    assert.equal(hud[1],1080);
    assert.ok(scene[1]<=1080);
    assert.equal(bounds.right-bounds.left,960);
    assert.equal(bounds.top+bounds.bottom,540);
    assert.ok(Math.abs((bounds.bottom-bounds.top)/960-844/390)<.001);
  }
});
test('stable 30 Hz preserves detail and shadows and lets auto recover after a slowdown',()=>{
  const {display}=boot();
  const capped=()=>{for(let i=0;i<660;i++)display.observe(i%2?.033:.034,true);};
  capped();
  assert.equal(display.scale(1280,720),1);
  assert.equal(display.economy,false);
  for(let i=0;i<33;i++)display.observe(.05,true);
  assert.equal(display.economy,true);
  capped();
  assert.equal(display.scale(1280,720),1);
  assert.equal(display.economy,false);
});
test('sustained 4K load can fall back to HD while preserving the native HUD and crisp override',()=>{
  const {window,display,choose}=boot({dpr:2});
  const frame=()=>playfield(window,1920,1080);
  const start=frame();
  assert.deepEqual(start.hud,[3840,2160]);
  assert.deepEqual(start.scene,start.hud);
  for(let i=0;i<90;i++)display.observe(.05,true);
  const loaded=frame();
  assert.deepEqual(loaded.hud,start.hud);
  assert.ok(loaded.scene[0]<=1920&&loaded.scene[1]<=1080);
  choose('quality',1);
  assert.deepEqual(frame().scene,start.hud);
});
test('auto recovers frame budget when slow frames alternate with missed refreshes',()=>{
  const {display}=boot();
  for(let i=0;i<60;i++)display.observe(i%2?1/30:1/60,true);
  assert.ok(display.scale(1280,720)<1);
});
test('a 60 Hz session still missing every other refresh does not repeatedly raise the workload',()=>{
  const {display}=boot();
  for(let i=0;i<60;i++)display.observe(1/60,true);
  for(let i=0;i<33;i++)display.observe(1/20,true);
  const settled=display.scale(1920,1080);
  for(let i=0;i<420;i++)display.observe(1/30,true);
  assert.equal(display.scale(1920,1080),settled);
});
test('adaptive scale ignores a hitch, backs off under load and recovers slowly without changing the native UI',()=>{
  const {display,choose,settings}=boot();
  const frame=()=>display.scale(1280,720);
  display.observe(.25,true);for(let i=0;i<7;i++)display.observe(.01,true);
  assert.equal(frame(),1);
  for(let i=0;i<200;i++)display.observe(.16,false);
  assert.equal(frame(),1);
  for(let i=0;i<33;i++)display.observe(.05,true);
  assert.equal(frame(),.68);
  assert.equal(display.scale(800,450),.8);
  assert.equal(display.scale(330,194),1);
  for(let i=0;i<209;i++)display.observe(.016,true);
  assert.equal(frame(),.68);
  for(let i=0;i<421;i++)display.observe(.016,true);
  assert.equal(frame(),1);
  choose('quality',1);
  for(let i=0;i<100;i++)display.observe(.5,true);
  assert.equal(frame(),1);
  choose('quality',2);assert.equal(boot({saved:settings}).display.scale(1280,720),.62);
});
test('motion preference respects system changes and works without storage',()=>{
  const {display,choose,system,document}=boot({noStorage:true});
  assert.equal(display.lowMotion,false);choose('motion',1);assert.equal(display.lowMotion,true);
  choose('motion',0);system.matches=true;system.change();assert.equal(display.lowMotion,true);
  assert.equal(document.documentElement.attributes['data-low-motion'],true);
  system.matches=false;system.change();assert.equal(display.lowMotion,false);
});
test('older face preferences keep the saved resolution and reduced motion',()=>{
  for(const face of [0,1]){
    const {display,choose,settings}=boot({saved:{'hell.display':JSON.stringify({quality:2,motion:1,face})}});
    assert.equal(display.scale(1280,720),.62);
    assert.equal(display.lowMotion,true);
    choose('quality',1);
    const restored=boot({saved:settings}).display;
    assert.equal(restored.scale(1280,720),1);
    assert.equal(restored.lowMotion,true);
  }
});
test('reading waits for an installed Korean voice, respects the extra time for a story line and cancels on blur',()=>{
  const {advance,window,events}=boot({saved:{'hell.sound.mix':'{"voice":2}'}});
  const mix=window.HellSoundMix;
  const voices=[{lang:'ko-KR',localService:false},{lang:'en',localService:true},{lang:'ko-KR',localService:true}];
  let cancelled=0,failed=0,refresh=0,u;
  window.HellMusic={refresh(){refresh++;}};
  window.speechSynthesis={getVoices:()=>voices,
    speak(next){u=next;this.pending=true;},cancel(){this.pending=this.speaking=false;cancelled++;}};
  window.SpeechSynthesisUtterance=class{constructor(text){this.text=text;}};
  const say=()=>mix.speak('셋에 뛰어!','wand',1800,()=>{failed++;},1550);
  assert.ok(say());assert.equal(u.voice,voices[2]);u.onstart();
  advance(1875);assert.equal(mix.reading,true);events.blur();
  assert.equal(mix.reading,false);assert.equal(cancelled,1);assert.equal(refresh,2);
  assert.ok(say());const late=u.onstart;advance(501);late();
  assert.equal(failed,1);assert.equal(mix.reading,false);assert.equal(cancelled,2);
  assert.ok(say());u.onstart();advance(3352);assert.equal(mix.reading,false);assert.equal(cancelled,3);
  voices.pop();assert.equal(say(),false);
});
