const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const test=require('node:test');
const vm=require('node:vm');

function fixture(){
  const noop=()=>{};
  function element(){
    return {hidden:true,dataset:{},children:[],style:{setProperty:noop},
      classList:{toggle:noop,remove:noop},setAttribute:noop,
      addEventListener:noop,prepend:noop,append(node){this.children.push(node);},
      replaceChildren(){this.children=[];},focus:noop,blur:noop,
      closest:()=>null,querySelector:()=>element(),querySelectorAll:()=>[]};
  }
  const elements=new Map(), callbacks=new Map(), inputs=[];
  const get=id=>{
    if(!elements.has(id))elements.set(id,element());
    return elements.get(id);
  };
  const document={body:element(),activeElement:element(),hidden:false,createElement:element,
    getElementById:get,querySelector:()=>element(),querySelectorAll:()=>[],addEventListener:noop};
  const window={addEventListener:(type,fn)=>callbacks.set(type,fn),matchMedia:()=>({matches:false}),
    Hell3D:{fit:()=>false},HellArt:{preload:()=>Promise.resolve()},
    HellRun:{preview:()=>({}),suspend:noop},
    HellIntro:{start:done=>done(),startOutro(){this.isOutro=true;},stop(){this.isOutro=false;},suspend:noop},
    HellDemoCampaign:{start:noop,exit:noop,suspend:noop,inspect:()=>({practice:true}),
      advanceFrame:(_,input)=>inputs.push(input)}};
  get('optionsBtn').closest=()=>element();
  let frame,now=0;
  const sandbox=vm.createContext({window,document,performance:{now:()=>now},
    localStorage:{getItem:()=>null},requestAnimationFrame:fn=>{frame=fn;}});
  for(const name of ['gate-intro','app']){
    const file=path.join(__dirname,'hellsite','src',name+'.js');
    vm.runInContext(fs.readFileSync(file,'utf8'),sandbox,{filename:file});
  }
  get('startBtn').onclick();
  return {get,inputs,open:()=>window.HellApp.openGate(noop),
    startOutro:()=>window.HellApp.startOutro(),
    clickMenu(label){get('popFoot').children.find(button=>button.textContent===label).onclick();},
    key(type,code,repeat=false){
      let prevented=false;
      callbacks.get(type)({code,repeat,target:element(),preventDefault:()=>{prevented=true;}});
      return prevented;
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
