'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const assert=require('node:assert/strict');
const test=require('node:test');
function boot({saved={},noStorage=false,device=false}={}){
  const controls=[],events={},timers=new Map(),settings={...saved};
  const element=()=>({
    dataset:{},children:[],attributes:{},
    toggleAttribute(name,value){this.attributes[name]=value;},
    setAttribute(name,value){this.attributes[name]=value;},
    addEventListener(type,fn){this[type]=fn;},
    append(el){this.children.push(el);if(el.type==='button')controls.push(el);},
    prepend(el){this.children.unshift(el);},
  });
  let id=0,clock=0;
  const document={documentElement:element(),createElement:element,addEventListener(){}};
  const system={matches:device,addEventListener(event,handler){this[event]=handler;}};
  const window={matchMedia:()=>system,addEventListener(type,fn){events[type]=fn;}};
  const ctx=vm.createContext({window,document,performance:{now:()=>clock},
    setTimeout(fn,ms){timers.set(++id,{fn,deadline:clock+ms});return id;},
    clearTimeout(i){timers.delete(i);},
    localStorage:{getItem(key){if(noStorage)throw Error();return settings[key]??null;},
      setItem(key,value){if(noStorage)throw Error();settings[key]=value;}}});
  for(const script of ['display','sound-mix']){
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
test('object faces start with hair, remember a switch without resetting motion, and work offline without storage',()=>{
  const {display,choose,settings}=boot({saved:{'hell.display':'{"motion":1}'}});
  assert.equal(display.faceArt,'faces');
  choose('face',1);choose('quality',2);
  const restored=boot({saved:settings}).display;
  assert.equal(restored.faceArt,'reactions');assert.equal(restored.lowMotion,true);
  const guest=boot({noStorage:true});
  guest.choose('face',1);assert.equal(guest.display.faceArt,'reactions');
  guest.choose('face',0);assert.equal(guest.display.faceArt,'faces');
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
