const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const test=require('node:test');
const vm=require('node:vm');
const {webcrypto:crypto}=require('node:crypto');

function fixture({mobile=false,portrait=false,points=mobile?5:0}={}){
  const noop=()=>{};
  function element(){
    const listeners=new Map(), captured=new Set();
    return {hidden:true,dataset:{},children:[],style:{setProperty:noop,removeProperty:noop},
      classList:{toggle:noop,remove:noop},setAttribute:noop,toggleAttribute:noop,
      addEventListener:(type,fn)=>listeners.set(type,fn),emit:(type,event)=>listeners.get(type)(event),
      click(){this.onclick?.();},
      setPointerCapture:id=>captured.add(id),hasPointerCapture:id=>captured.has(id),releasePointerCapture:id=>captured.delete(id),
      getBoundingClientRect:()=>({left:0,top:0,width:80,height:80}),
      prepend:noop,append(node){this.children.push(node);},
      replaceChildren(){this.children=[];},focus:noop,blur:noop,
      closest:()=>null,querySelector:()=>element(),querySelectorAll:()=>[]};
  }
  const elements=new Map(), callbacks=new Map(), pageCallbacks=new Map(), inputs=[];
  let hit;
  const get=id=>{
    if(!elements.has(id))elements.set(id,element());
    return elements.get(id);
  };
  const document={body:element(),documentElement:element(),activeElement:element(),hidden:false,createElement:element,
    getElementById:get,querySelector:()=>element(),querySelectorAll:()=>[],elementFromPoint:()=>hit,
    addEventListener:(type,fn)=>pageCallbacks.set(type,fn)};
  const window={navigator:{maxTouchPoints:points},addEventListener:(type,fn)=>callbacks.set(type,fn),
    matchMedia:query=>({matches:query.includes('pointer')?mobile:query.includes('portrait')&&portrait,addEventListener:noop}),screen:{},
    Hell3D:{fit:()=>false},HellArt:{preload:()=>Promise.resolve()},
    HellRun:{preview:()=>({}),suspend:noop},
    HellIntro:{start:done=>done(),startOutro(){this.isOutro=true;},stop(){this.isOutro=false;},suspend:noop},
    HellDemoCampaign:{start:noop,exit:noop,suspend:noop,inspect:()=>({practice:true}),canSealBossBoard:()=>false,practiceForms:()=>null,
      advanceFrame:(_,input)=>inputs.push(input)}};
  const options=get('optionsBtn');
  options.closest=selector=>selector.startsWith('#optionsBtn')?options:element();
  options.contains=target=>target===options;
  let frame,now=0;
  const sandbox=vm.createContext({window,document,crypto,performance:{now:()=>now},
    localStorage:{getItem:()=>null},requestAnimationFrame:fn=>{frame=fn;}});
  for(const name of ['display','gate-intro','touch-controls','sound-mix','duo-records','app']){
    const file=path.join(__dirname,'hellsite','src',name+'.js');
    vm.runInContext(fs.readFileSync(file,'utf8'),sandbox,{filename:file});
  }
  get('startBtn').onclick();
  return {get,inputs,cue:window.HellTouchControls.cue,open:()=>window.HellApp.openGate(noop),
    startOutro:()=>window.HellApp.startOutro(),
    clickMenu(label){get('popFoot').children.find(button=>button.textContent===label).onclick();},
    key(type,code,repeat=false){
      let prevented=false;
      callbacks.get(type)({code,repeat,target:element(),preventDefault:()=>{prevented=true;}});
      return prevented;
    },
    touch(type,pad,pointerId,clientX=40,clientY=40){
      get(pad).emit(type,{pointerType:'touch',pointerId,clientX,clientY,preventDefault:noop});
    },
    tapOptions({sameTarget=true,cancel=false}={}){
      const event={target:options,button:0,pointerType:'touch',isPrimary:false,pointerId:2,clientX:10,clientY:10};
      hit=sameTarget?options:document.body;
      callbacks.get('pointerdown')(event);
      pageCallbacks.get('pointerdown')?.(event);
      if(cancel)pageCallbacks.get('pointercancel')?.(event);
      pageCallbacks.get('pointerup')?.(event);
    },
    blur:()=>callbacks.get('blur')(),
    advance(ms){for(const end=now+ms;now<end;)frame(now+=25);},
  };
}

test('gate carries physical holds without replaying action or direction presses',()=>{
  const {open,key,inputs,advance,get}=fixture();
  open();
  assert.equal(key('keydown','KeyD'),true);
  assert.equal(key('keydown','ArrowLeft'),true);
  assert.equal(key('keydown','Space'),true);
  assert.equal(key('keydown','Enter'),true);
  key('keydown','KeyW');
  key('keyup','KeyW');
  advance(1000);
  assert.equal(get('campaignGate').hidden,true);
  const {p1,p2}=inputs[0];
  assert.deepEqual([p1.x,p1.y,p2.x],[1,0,-1]);
  assert.deepEqual([p1.held,p2.held],[true,true]);
  assert.deepEqual([p1.action,p1.jump,p1.right,p2.action,p2.left],[false,false,false,false,false]);
  key('keydown','Space',true);
  key('keyup','Enter');
  advance(25);
  assert.deepEqual([inputs.at(-1).p1.action,inputs.at(-1).p2.held],[false,false]);
  key('keyup','Space');
  key('keydown','Space');
  advance(25);
  assert.equal(inputs.at(-1).p1.jump,true);
});

test('leaving the completed expedition from the outro pause menu returns straight to title',()=>{
  const {get,startOutro,clickMenu}=fixture();
  startOutro();
  get('optionsBtn').onclick();
  clickMenu('일시정지');
  clickMenu('타이틀로');
  assert.equal(get('titleView').hidden,false,'the first press must return to the title');
  assert.equal(get('popup').hidden,true);
});

test('a blur during a gate pauses before the room consumes input',()=>{
  const {open,key,blur,inputs,advance,get}=fixture();
  open();
  key('keydown','KeyD');
  key('keydown','Space');
  blur();
  advance(1000);
  assert.equal(key('keydown','Space',true),true);
  assert.equal(get('campaignGate').hidden,true);
  assert.equal(get('popup').hidden,false);
  assert.equal(get('popTitle').textContent,'일시정지');
  assert.equal(inputs.length,0);
});

test('four touch holds reach both players, merging with keyboard until both sources release',()=>{
  const {touch,key,inputs,advance}=fixture({mobile:true});
  touch('pointerdown','touchStick1',1,62,40);
  touch('pointerdown','touchStick2',2,62,40);
  touch('pointerdown','touchAction1',3);
  touch('pointerdown','touchAction2',4);
  advance(25);
  let {p1,p2}=inputs.at(-1);
  assert.deepEqual([p1.x,p2.x,p1.held,p2.held,p1.action,p2.action],[1,1,true,true,true,true]);

  key('keydown','Space');
  key('keydown','NumpadEnter');
  touch('pointerup','touchAction1',3);
  key('keyup','NumpadEnter');
  advance(25);
  ({p1,p2}=inputs.at(-1));
  assert.deepEqual([p1.held,p2.held,p1.action,p2.action],[true,true,false,false]);

  touch('pointercancel','touchAction2',4);
  touch('pointercancel','touchStick1',1);
  touch('lostpointercapture','touchStick2',2);
  key('keyup','Space');
  advance(25);
  ({p1,p2}=inputs.at(-1));
  assert.deepEqual([p1.x,p2.x,p1.held,p2.held],[0,0,false,false]);
});

test('coarse Firefox pointer without touch points still shows the PC buttons',()=>{
  const {cue}=fixture({mobile:true,points:0});
  assert.equal(cue('SPACE+ENTER'),'SPACE+ENTER');
  assert.equal(fixture({mobile:true}).cue('SPACE+ENTER'),'①+②');
});

test('touch on a portrait PC leaves the keyboard in control',()=>{
  const {get,key,inputs,tapOptions,advance}=fixture({portrait:true});
  tapOptions();
  assert.equal(get('popup').hidden,true);
  key('keydown','KeyD');
  advance(25);
  assert.equal(inputs.at(-1).p1.x,1);
});

test('a second finger can open options while a joystick is held',()=>{
  const {get,touch,tapOptions,inputs,advance}=fixture({mobile:true});
  touch('pointerdown','touchStick1',1,62,40);
  tapOptions({sameTarget:false});
  tapOptions({cancel:true});
  advance(25);
  assert.equal(inputs.at(-1).p1.x,1);
  tapOptions();
  assert.equal(get('popTitle').textContent,'옵션');
  get('popClose').onclick();
  advance(25);
  assert.equal(inputs.at(-1).p1.x,0);
});
