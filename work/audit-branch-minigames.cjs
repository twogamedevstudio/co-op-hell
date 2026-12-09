const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');

const dt=1/60, src=path.join(__dirname,'hellsite','src');
const window={matchMedia:()=>({matches:false})};
const context=vm.createContext({window,console});
for(const name of ['body-parts','demo-form-tools','cart-crossfire','runaway-cart','branch-minigames','branch-minigames-3d']){
  vm.runInContext(fs.readFileSync(path.join(src,name+'.js'),'utf8'),context,{filename:name+'.js'});
}
const {HellBranchGames:games,HellBranchGames3D:renderer,HellBodyParts:body}=window;
const checks=[];
function check(label,fn){
  try{fn();checks.push({label,ok:true});}
  catch(error){checks.push({label,ok:false,error:error.message});}
}

// Values copied from the integration contract in the brief.
const contract=[
  {id:'barrelBlast',stage:1,cycle:0,forms:['barrel','wand'],title:'화약통 볼링 공방',routeName:'공방',objective:'점화 후 반사벽으로 돌진 폭파',icon:'barrel',
    briefRoles:['나무통 · 점화 후 SPACE 꾹 돌진','지팡이 · 점화 및 반사벽 세우기']},
  {id:'lanternLabyrinth',stage:1,cycle:1,forms:['sword','lantern'],title:'암흑 거울 미궁',routeName:'미궁',objective:'빛으로 핵을 비추고 검으로 절단',icon:'lantern',
    briefRoles:['검 · 빛 속 안전길로 핵 절단','랜턴 · ENTER 꾹 빛 원뿔 조명']},
  {id:'bellPulley',stage:2,cycle:0,forms:['rope','wand'],title:'종탑 도르래 협주',routeName:'종탑',objective:'줄로 종 높이를 맞추고 마법 공명',icon:'rope',
    briefRoles:['밧줄/통 · 도르래 SPACE 꾹 높이 유지','지팡이 · 공명 룬에서 종 타격·유령 차단']},
  {id:'steamSluice',stage:2,cycle:1,forms:['sword','bucket'],title:'용암 증기 수문',routeName:'수문',objective:'물로 다리·빗장을 식히고 검으로 절단',icon:'bucket',
    briefRoles:['검 · 흑요석 다리 건너 식힌 빗장 절단','양동이/랜턴 · 용암 다리·빗장 냉각']},
];
const variants={
  barrelBlast:[['barrel','wand']],
  lanternLabyrinth:[['sword','lantern']],
  bellPulley:[['rope','wand'],['barrel','wand']],
  steamSluice:[['sword','bucket'],['sword','lantern']],
};
const seeds=[1,7,42,1337,90210,0xdeadbeef];
const arena=()=>games.create('barrelBlast',['barrel','wand'],1).view().arena;

check('LIST matches the shared contract',()=>{
  assert.equal(games.LIST.length,4);
  assert.deepEqual(JSON.parse(JSON.stringify(games.LIST)),contract);
  assert.ok(Object.isFrozen(games)&&Object.isFrozen(games.LIST));
});
check('get() returns metadata or null',()=>{
  for(const item of contract)assert.equal(games.get(item.id).title,item.title);
  assert.equal(games.get('nope'),null);
  assert.equal(games.get(undefined),null);
});
check('pick() routes stage + mutated seat',()=>{
  const state=(a,b)=>({mutations:[a,b]});
  assert.equal(games.pick(1,state('barrel',null)),'barrelBlast');
  assert.equal(games.pick(1,state('rope','bucket')),'barrelBlast');
  assert.equal(games.pick(1,state(null,'lantern')),'lanternLabyrinth');
  assert.equal(games.pick(2,state('rope',null)),'bellPulley');
  assert.equal(games.pick(2,state(null,'bucket')),'steamSluice');
  assert.equal(games.pick(1,state(null,null)),null);
  assert.equal(games.pick(0,state('barrel',null)),null);
  assert.equal(games.pick(3,state('barrel',null)),null);
  assert.equal(games.pick(1,null),null);
  assert.equal(games.pick(2,{}),null);
  assert.equal(games.create('nope',[],1),null);
});

function finite(game,label){
  const {state}=game.view();
  for(const [i,a] of state.actors.entries())
    assert.ok(Number.isFinite(a.x)&&Number.isFinite(a.y),`${label}: actor ${i} position is ${a.x},${a.y}`);
  assert.ok(Number.isFinite(game.progress()),`${label}: progress`);
  assert.ok(Number.isFinite(state.timeLeft)&&Number.isFinite(state.elapsed),`${label}: clock`);
}
function contractShape(game,label){
  for(const key of ['branchId','name','rule','verb','duration','briefRoles','sword','wand'])
    assert.ok(game[key]!==undefined,`${label}: missing ${key}`);
  assert.equal(game.duration,75);
  for(const key of ['progress','view','setForms','releaseInputs','cues','tick','draw','autoInput'])
    assert.equal(typeof game[key],'function',`${label}: ${key}()`);
  const view=game.view();
  for(const key of ['timeLeft','elapsed','complete','actors'])assert.ok(key in view.state,`${label}: state.${key}`);
  assert.ok('timeFreeze' in view.state,`${label}: state.timeFreeze`);
  assert.ok(Array.isArray(view.sfxEvents),`${label}: sfxEvents`);
  const cues=game.cues();
  assert.ok(Array.isArray(cues)&&cues.length===2&&cues.every(c=>typeof c==='string'),`${label}: cues`);
  assert.ok(cues.some(c=>c.length),`${label}: at least one cue at start`);
}

// Every emitted cue must be a sound the app's synth switch actually plays.
const knownSounds=new Set([...fs.readFileSync(path.join(src,'app.js'),'utf8').matchAll(/case '([A-Za-z0-9]+)'/g)].map(m=>m[1]));
function run(id,forms,seed,mode,limit=90){
  const game=games.create(id,forms,seed), label=`${id}[${forms}] seed ${seed} ${mode}`;
  contractShape(game,label);
  let result, frames=0, sounds=new Set(), scores=[];
  while(!result&&frames<limit/dt){
    const input=game.autoInput(mode);
    for(const p of [input.p1,input.p2])
      for(const k of ['x','y'])assert.ok(Number.isFinite(p[k]),`${label}: autoInput ${k}`);
    const before=game.view().state.complete;
    result=game.tick(dt,input);
    frames++;
    finite(game,label);
    const {state,sfxEvents}=game.view();
    for(const e of sfxEvents){
      sounds.add(e.sound);
      assert.ok(knownSounds.has(e.sound),`${label}: unknown sound ${e.sound}`);
    }
    if(state.complete>before){
      scores.push(+state.elapsed.toFixed(2));
      assert.ok(sfxEvents.length<=2,`${label}: ${sfxEvents.length} sounds stacked on a score (${sfxEvents.map(e=>e.sound)})`);
    }
    if(frames%30===0){
      const cues=game.cues();
      assert.ok(cues.length===2&&cues.every(c=>typeof c==='string'),`${label}: cues mid-run`);
    }
  }
  const {state}=game.view();
  return {game,result,time:state.elapsed,state,sounds,scores,label};
}

const summary=[];
for(const [id,list] of Object.entries(variants))for(const forms of list){
  const row={branch:id,forms:forms.join('+'),win:[],lose:[]};
  for(const seed of seeds){
    check(`${id} ${forms} seed ${seed} autoInput('win') wins`,()=>{
      const {result,time,state,game,label,scores}=run(id,forms,seed,'win');
      assert.equal(result,'win',`${label}: result ${result} after ${time.toFixed(1)}s (complete ${state.complete})`);
      assert.equal(game.progress(),1);
      assert.equal(state.complete,3);
      assert.ok(time>=10&&time<=30,`${label}: finished in ${time.toFixed(1)}s`);
      assert.ok(state.timeLeft>0);
      assert.equal(scores.length,3,`${label}: three distinct scoring beats`);
      assert.equal(game.tick(dt,game.autoInput('win')),'win','win is sticky');
      row.win.push(+time.toFixed(1));
    });
    check(`${id} ${forms} seed ${seed} autoInput('lose') loses on expiry`,()=>{
      const {result,time,state,game,label,scores}=run(id,forms,seed,'lose');
      assert.equal(result,'lose',`${label}: result ${result}`);
      assert.ok(game.progress()<1,`${label}: progress ${game.progress()}`);
      assert.equal(state.timeLeft,0);
      assert.ok(time>=74.9&&time<=75.1,`${label}: lost at ${time.toFixed(2)}s`);
      assert.equal(scores.length,0,`${label}: lose autopilot scored ${scores}`);
      assert.equal(game.tick(dt,game.autoInput('lose')),'lose','lose is sticky');
      row.lose.push(+time.toFixed(1));
    });
  }
  summary.push(row);
}

check('idle players lose cleanly on the 75s clock',()=>{
  for(const {id,forms} of contract){
    const game=games.create(id,forms,5);
    let result,frames=0;
    for(;frames<76/dt&&!result;frames++)result=game.tick(dt,{});
    assert.equal(result,'lose',id);
    assert.ok(Math.abs(frames*dt-75)<.05,`${id}: lost at ${(frames*dt).toFixed(2)}s`);
    assert.equal(game.progress(),0,id);
  }
});

function withParts(parts,fn){
  const saved=body.activeState.get();
  body.activeState.set({parts,mutations:[null,null],failures:0});
  try{return fn();}finally{body.activeState.set(saved);}
}

check('torso grants a 5s time freeze on request',()=>{
  for(const {id,forms} of contract)withParts([['torso'],[]],()=>{
    const game=games.create(id,forms,3);
    for(let f=0;f<30;f++)game.tick(dt,{});
    const before=game.view().state.timeLeft;
    game.tick(dt,{p1:{freeze:true}});
    const frozen=game.view().state.timeFreeze;
    assert.ok(frozen?.active,`${id}: freeze active`);
    assert.equal(frozen.owner,0);
    for(let f=0;f<4/dt;f++)game.tick(dt,{});
    assert.ok(Math.abs(game.view().state.timeLeft-before)<1e-9,`${id}: clock held (${before} → ${game.view().state.timeLeft})`);
    for(let f=0;f<2/dt;f++)game.tick(dt,{});
    const after=game.view().state;
    assert.ok(!after.timeFreeze.active,`${id}: freeze ends`);
    assert.ok(after.timeLeft<before-.5,`${id}: clock resumes`);
    game.tick(dt,{p1:{freeze:true}});
    assert.ok(!game.view().state.timeFreeze.active,`${id}: one charge per torso`);
  });
});
check('torso auto-freezes in the last 15s and extends a losing run by 5s',()=>{
  for(const {id,forms} of contract)withParts([[],['torso']],()=>{
    const game=games.create(id,forms,9);
    let result,frames=0;
    for(;frames<85/dt&&!result;frames++)result=game.tick(dt,game.autoInput('lose'));
    assert.equal(result,'lose',id);
    const t=game.view().state.elapsed;
    assert.ok(t>79.9&&t<80.1,`${id}: lost at ${t.toFixed(2)}s with torso`);
  });
});
check('no torso means no freeze',()=>{
  const game=games.create('bellPulley',['rope','wand'],2);
  game.tick(dt,{p1:{freeze:true},p2:{freeze:true}});
  assert.ok(!game.view().state.timeFreeze?.active);
});
check('leg parts speed up movement',()=>{
  const travel=parts=>withParts(parts,()=>{
    const game=games.create('lanternLabyrinth',['sword','lantern'],4);
    const start=game.view().state.actors[1].x;
    for(let f=0;f<20;f++)game.tick(dt,{p2:{x:-1,y:0}});
    return start-game.view().state.actors[1].x;
  });
  const slow=travel([[],[]]), fast=travel([[],['leftLeg','rightLeg']]);
  assert.ok(fast>slow*1.25,`legs ${fast.toFixed(1)} vs ${slow.toFixed(1)}`);
});
check('arm parts shorten the barrel charge and release preserves launch speed',()=>{
  const probe=(parts,frames)=>withParts(parts,()=>{
    const game=games.create('barrelBlast',['barrel','wand'],8);
    const pad=game.view().state.lane.launch;
    const actor=game.view().state.actors[0];
    Object.assign(actor,{x:pad[0],y:pad[1]});
    for(let f=0;f<frames;f++)game.tick(dt,{p1:{held:true}});
    const charged=game.view().state.barrel.charge;
    game.tick(dt,{});
    const speed=Math.hypot(game.view().state.barrel.vx,game.view().state.barrel.vy);
    return {charged,speed};
  });
  const base=probe([[],[]],12), armed=probe([['leftArm','rightArm'],[]],12);
  const full=probe([[],[]],45);
  assert.ok(armed.charged>base.charged*1.2,`charge ${armed.charged} vs ${base.charged}`);
  assert.ok(full.speed>base.speed+120,`launch speed ${full.speed.toFixed(1)} vs ${base.speed.toFixed(1)}`);
});

check('barrelBlast: unlit barrel bonks the vault and rolls back for a retry',()=>{
  const game=games.create('barrelBlast',['barrel','wand'],11);
  const {state}=game.view();
  Object.assign(state.actors[0],{x:state.lane.launch[0],y:state.lane.launch[1]});
  for(let f=0;f<30;f++)game.tick(dt,{p1:{held:true}});
  game.tick(dt,{});
  assert.ok(state.barrel.rolling,'launched');
  let bonk=false;
  for(let f=0;f<4/dt;f++){game.tick(dt,{});bonk||=state.barrel.bonkAt!==null;}
  assert.ok(bonk,'hit the gate unlit');
  assert.equal(state.complete,0);
  assert.ok(!state.barrel.rolling,'came to rest');
  assert.ok(state.actors[0].y>arena().top+40,'rolled back south');
});
check('lanternLabyrinth: slashing the core in darkness never damages it',()=>{
  const game=games.create('lanternLabyrinth',['sword','lantern'],12);
  const {state}=game.view();
  const core=state.cores.find(c=>c.real);
  state.traps.length=0;
  Object.assign(state.actors[0],{x:core.x,y:core.y+40});
  Object.assign(state.actors[1],{x:core.x,y:arena().bottom,facing:[0,1]});
  for(let f=0;f<60;f++)game.tick(dt,{p1:{action:f%10===0,held:f%10===0}});
  assert.equal(core.hits,0);
});
check('bellPulley: holding the pulley settles the bell inside the golden zone',()=>{
  const game=games.create('bellPulley',['rope','wand'],13);
  const {state}=game.view();
  Object.assign(state.actors[0],{x:state.pulley.x,y:state.pulley.y});
  let peak=0;
  for(let f=0;f<3/dt;f++){game.tick(dt,{p1:{held:true}});peak=Math.max(peak,state.bell.h);}
  assert.ok(state.bell.inZone,`h=${state.bell.h}`);
  assert.ok(peak<=.86,`overshoot ${peak}`);
  for(let f=0;f<3/dt;f++)game.tick(dt,{});
  assert.ok(state.bell.h<.1,'bell drifts back up when released');
});
check('steamSluice: raw lava blocks the sword until a bridge is cooled',()=>{
  const game=games.create('steamSluice',['sword','bucket'],14);
  const {state}=game.view();
  Object.assign(state.actors[0],{x:state.pads.crossing[0],y:state.pads.crossing[1]});
  for(let f=0;f<60;f++)game.tick(dt,{p1:{y:-1}});
  assert.ok(state.actors[0].y>=state.band[1],`blocked at ${state.actors[0].y}`);
  Object.assign(state.actors[1],{x:state.pads.crossing[0],y:state.pads.crossing[1]});
  game.tick(dt,{p2:{action:true,held:true}});
  game.tick(dt,{});
  assert.ok(state.bridge.until>state.elapsed,'bridge built');
  for(let f=0;f<90;f++)game.tick(dt,{p1:{y:-1}});
  assert.ok(state.actors[0].y<=state.band[0],`crossed to ${state.actors[0].y}`);
});
check('steamSluice: a melting bridge drops the sword safely back south',()=>{
  const game=games.create('steamSluice',['sword','bucket'],15);
  const {state}=game.view();
  Object.assign(state.actors[1],{x:state.pads.crossing[0],y:state.pads.crossing[1]});
  game.tick(dt,{p2:{action:true,held:true}});
  Object.assign(state.actors[0],{x:state.bridge.x,y:300});
  for(let f=0;f<11/dt;f++)game.tick(dt,{});
  assert.ok(state.actors[0].y>state.band[1],`landed at ${state.actors[0].y}`);
});
function sluiceWithMiddleBolt(){
  for(let seed=1;seed<200;seed++){
    const game=games.create('steamSluice',['sword','bucket'],seed);
    if(game.view().state.bolts[game.view().state.current].x===480)return game;
  }
  throw new Error('no seed opens on the middle bolt');
}
check('steamSluice: a full bucket at the middle crossing pours a bridge instead of refilling at the well',()=>{
  const game=sluiceWithMiddleBolt(), {state}=game.view();
  const spot=[state.pads.crossing[0],state.pads.crossing[1]+33];
  assert.ok(Math.hypot(spot[0]-state.well[0],spot[1]-state.well[1])<=68,'spot overlaps the well refill reach');
  Object.assign(state.actors[1],{x:spot[0],y:spot[1]});
  assert.equal(state.water,1);
  game.tick(dt,{p2:{action:true,held:true}});
  assert.ok(state.bridge.until>state.elapsed,'bridge poured from a full bucket');
  assert.equal(state.splash?.kind,'bridge');
  for(let f=0;f<.4/dt;f++)game.tick(dt,{});
  Object.assign(state.actors[1],{x:state.well[0]-state.pads.side*60,y:state.well[1]});
  state.water=0;
  game.tick(dt,{p2:{action:true,held:true}});
  assert.equal(state.water,1,'an empty bucket still refills at the well');
});
check('steamSluice: bridge melt warns, sizzles out and the cooled bolt hisses when it reheats',()=>{
  const game=games.create('steamSluice',['sword','bucket'],17), {state}=game.view(), heard=[];
  Object.assign(state.actors[1],{x:state.pads.crossing[0],y:state.pads.crossing[1]});
  game.tick(dt,{p2:{action:true,held:true}});
  const built=state.elapsed;
  for(let f=0;f<11/dt;f++){game.tick(dt,{});heard.push(...game.view().sfxEvents.map(e=>[e.sound,state.elapsed]));}
  const warn=heard.find(([s])=>s==='cartSwitch'), melt=heard.find(([s])=>s==='cartLand');
  assert.ok(warn&&Math.abs(warn[1]-(built+7.5))<.05,`melt warning at ${warn?.[1]}`);
  assert.ok(melt&&Math.abs(melt[1]-(built+9.5))<.05,`melt splash at ${melt?.[1]}`);
  assert.ok(Math.abs(state.bridge.meltAt-(built+9.5))<.05);
  state.water=1;
  Object.assign(state.actors[1],{x:state.pads.conduit[0],y:state.pads.conduit[1]});
  game.tick(dt,{p2:{action:true,held:true}});
  const cooled=state.elapsed, hiss=[];
  assert.ok(state.bolts[state.current].coolUntil>state.elapsed,'bolt cooled');
  for(let f=0;f<9/dt;f++){game.tick(dt,{});hiss.push(...game.view().sfxEvents.filter(e=>e.sound==='quenchSteam').map(()=>state.elapsed));}
  assert.equal(hiss.length,1,'one reheat hiss');
  assert.ok(Math.abs(hiss[0]-(cooled+8.5))<.05,`hiss at ${hiss[0]}`);
});
check('barrelBlast: fuse lasts 11s, ticks in the last 3s and fizzles out',()=>{
  const game=games.create('barrelBlast',['barrel','wand'],18), {state}=game.view();
  Object.assign(state.actors[1],{x:state.actors[0].x+40,y:state.actors[0].y});
  game.tick(dt,{p2:{action:true,held:true}});
  const lit=state.elapsed, heard=[];
  assert.ok(state.barrel.lit);
  for(let f=0;f<12/dt;f++){game.tick(dt,{});heard.push(...game.view().sfxEvents.map(e=>[e.sound,state.elapsed-lit]));}
  const ticks=heard.filter(([s])=>s==='dialTick').map(([,t])=>t);
  assert.equal(ticks.length,3,`ticks ${ticks}`);
  assert.ok(ticks[0]>=7.95&&ticks[2]<11,`ticks at ${ticks}`);
  const fizzle=heard.find(([s])=>s==='quenchSteam');
  assert.ok(fizzle&&Math.abs(fizzle[1]-11)<.05,`fizzle at ${fizzle?.[1]}`);
  assert.ok(!state.barrel.lit);
});
check('barrelBlast: a full charge release is PERFECT',()=>{
  const game=games.create('barrelBlast',['barrel','wand'],19), {state}=game.view();
  Object.assign(state.actors[0],{x:state.lane.launch[0],y:state.lane.launch[1]});
  for(let f=0;f<10;f++)game.tick(dt,{p1:{held:true}});
  game.tick(dt,{});
  assert.ok(state.barrel.rolling&&!state.barrel.perfect,'short tap is not perfect');
  for(let f=0;f<5/dt&&state.barrel.rolling;f++)game.tick(dt,{});
  Object.assign(state.actors[0],{x:state.lane.launch[0],y:state.lane.launch[1]});
  for(let f=0;f<45;f++)game.tick(dt,{p1:{held:true}});
  game.tick(dt,{});
  assert.ok(state.barrel.perfect,'held into the gold notch');
  assert.equal(state.feedback[0]?.label,'PERFECT!');
});
check('held prompts light up their key chip',()=>{
  const game=games.create('lanternLabyrinth',['sword','lantern'],20);
  game.tick(dt,{p2:{held:true}});
  assert.equal(game.view().prompts[1].held,true);
  game.tick(dt,{});
  assert.equal(game.view().prompts[1].held,false);
});
function bellRound(seed){
  const game=games.create('bellPulley',['rope','wand'],seed), {state}=game.view();
  state.ghost.respawnAt=state.elapsed;
  game.tick(dt,{});
  return {game,state};
}
check('bellPulley: the ghost rises on the far west side, out of zap reach from the rune',()=>{
  const spawned=(state,label)=>{
    const g=state.ghost, pulley=[state.pulley.x,state.pulley.y];
    assert.ok(g.x<480,`${label}: spawned at x=${g.x}`);
    assert.ok(Math.abs(Math.hypot(g.x-pulley[0],g.y-pulley[1])-190)<2,`${label}: spawn distance`);
    assert.ok(Math.hypot(g.x-state.rune[0],g.y-state.rune[1])>220,`${label}: rune within zap reach`);
  };
  for(const seed of seeds){
    const {state}=bellRound(seed);
    assert.ok(state.ghost.active,'spawned');
    spawned(state,`seed ${seed} round 0`);
    const game=games.create('bellPulley',['rope','wand'],seed), live=game.view().state;
    let count=0;
    for(let f=0;f<40/dt&&!game.tick(dt,game.autoInput('win'));f++)
      if(live.ghost.active&&live.ghost.bornAt===live.elapsed){count++;spawned(live,`seed ${seed} round ${live.complete}`);}
    assert.ok(count>=2,`seed ${seed}: ${count} ghosts in a full win`);
  }
});
check('bellPulley: an ignored ghost warns within 160px, then jams the pulley and resets resonance',()=>{
  const {game,state}=bellRound(31), heard=[];
  Object.assign(state.actors[0],{x:state.pulley.x,y:state.pulley.y});
  Object.assign(state.actors[1],{x:state.rune[0],y:state.rune[1]});
  const start=[state.ghost.x,state.ghost.y];
  let warnDistance=null;
  for(let f=0;f<6/dt&&state.ghost.bumpAt===null;f++){
    game.tick(dt,{p1:{held:true}});
    heard.push(...game.view().sfxEvents.map(e=>e.sound));
    if(state.ghost.near&&warnDistance===null)warnDistance=Math.hypot(state.ghost.x-state.pulley.x,state.ghost.y-state.pulley.y);
  }
  assert.ok(warnDistance!==null&&warnDistance<=160&&warnDistance>150,`warned at ${warnDistance}`);
  assert.ok(heard.includes('boltWarn'),'warning sound');
  assert.ok(state.ghost.bumpAt!==null,'ghost reached the pulley while 2P stayed on the rune');
  assert.ok(state.ghost.bumpAt>2,'ghost gives at least 2s to react');
  assert.equal(state.ghost.zapAt,null,'an untouched ghost is never banished');
  assert.equal(state.resonance,0);
  assert.ok(state.pulley.jamUntil>state.elapsed);
  assert.ok(Math.hypot(start[0]-state.pulley.x,start[1]-state.pulley.y)>150);
});
check('bellPulley: 2P banishes the ghost from the rune with three ENTER taps',()=>{
  const {game,state}=bellRound(32), ghost=state.ghost;
  Object.assign(state.actors[1],{x:state.rune[0],y:state.rune[1]});
  for(let f=0;f<.6/dt;f++)game.tick(dt,{});
  assert.ok(ghost.active&&ghost.hp===3&&ghost.maxHp===3,'ghost spawns with 3 hp');
  const far=Math.hypot(ghost.x-state.actors[1].x,ghost.y-state.actors[1].y);
  assert.ok(far>220,`ghost starts out of the old zap reach (${far.toFixed(0)}px)`);
  assert.equal(game.cues()[1],'ENTER 연타 · 유령 격퇴');
  assert.equal(game.view().prompts[1].ready,true);
  const pulley=[state.pulley.x,state.pulley.y];
  for(const left of [2,1]){
    const before=Math.hypot(ghost.x-pulley[0],ghost.y-pulley[1]);
    game.tick(dt,{p2:{action:true,held:true}});
    const sounds=game.view().sfxEvents.map(e=>e.sound);
    for(let f=0;f<.3/dt;f++)game.tick(dt,{});
    assert.equal(ghost.hp,left,'each tap chips one hp');
    assert.ok(ghost.active,'still haunting before the third hit');
    const after=Math.hypot(ghost.x-pulley[0],ghost.y-pulley[1]);
    assert.ok(after>=before,`bolt staggers the ghost away from the pulley (${before.toFixed(1)} → ${after.toFixed(1)})`);
    assert.deepEqual([...ghost.bolt.from],[state.actors[1].x,state.actors[1].y],'bolt fires from 2P');
    assert.ok(sounds.includes('cartBolt'),`hit sound (${sounds})`);
  }
  assert.ok(Math.hypot(state.actors[1].x-state.rune[0],state.actors[1].y-state.rune[1])<1,'2P never left the rune');
  game.tick(dt,{p2:{action:true,held:true}});
  assert.ok(!ghost.active&&ghost.zapAt===state.elapsed,'third tap banishes');
  assert.ok(game.view().sfxEvents.some(e=>e.sound==='ghostTag'));
  assert.equal(ghost.bumpAt,null);
  assert.ok(ghost.respawnAt>state.elapsed+4);
});
check('bellPulley: a lit rune chimes before any ghost bolt',()=>{
  const game=games.create('bellPulley',['rope','wand'],34), {state}=game.view();
  Object.assign(state.actors[0],{x:state.pulley.x,y:state.pulley.y});
  Object.assign(state.actors[1],{x:state.rune[0],y:state.rune[1]});
  for(let f=0;f<6/dt&&!state.runeLit;f++)game.tick(dt,{p1:{held:true}});
  Object.assign(state.ghost,{active:true,x:arena().left+20,y:arena().top+20,bornAt:state.elapsed,hp:3});
  game.tick(dt,{p1:{held:true},p2:{action:true,held:true}});
  assert.equal(state.complete,1,'chime scored');
  assert.equal(state.ghost.hp,3,'ghost untouched by the chime tap');
});
check('bellPulley: resonance ticks at each quarter and a chime right after lighting is perfect',()=>{
  const game=games.create('bellPulley',['rope','wand'],33), {state}=game.view(), heard=[];
  Object.assign(state.actors[0],{x:state.pulley.x,y:state.pulley.y});
  Object.assign(state.actors[1],{x:state.rune[0],y:state.rune[1]});
  for(let f=0;f<6/dt&&!state.runeLit;f++){game.tick(dt,{p1:{held:true}});heard.push(...game.view().sfxEvents.map(e=>e.sound));}
  assert.ok(state.runeLit);
  assert.equal(heard.filter(s=>s==='dialTick').length,3);
  assert.equal(heard.filter(s=>s==='soulLatch').length,1);
  game.tick(dt,{p1:{held:true},p2:{action:true,held:true}});
  assert.equal(state.complete,1);
  assert.equal(state.chime.perfect,true);
});

check('setForms / releaseInputs / draw delegate cleanly',()=>{
  const game=games.create('bellPulley',['rope','wand'],16);
  game.setForms([{id:'barrel'},{id:'wand'}]);
  assert.equal(game.view().forms[0].id,'barrel');
  game.releaseInputs();
  let delegated=null;
  const original=renderer.draw;
  window.HellBranchGames3D={...renderer,draw:(ctx,data)=>{delegated=data;return true;}};
  try{assert.equal(game.draw({}, undefined, null, {showPrompts:false}),true);}
  finally{window.HellBranchGames3D=renderer;}
  assert.equal(delegated.branchId,'bellPulley');
  assert.equal(delegated.showPrompts,false);
  assert.equal(original,renderer.draw);
});

// Renderer smoke test against recording stubs: every frame of a full win must draw without throwing or emitting NaN geometry.
function numbers(value,label){
  if(typeof value==='number'){if(!Number.isFinite(value))throw new Error('non-finite geometry in '+label);return;}
  if(Array.isArray(value))for(const v of value)numbers(v,label);
}
function stubs(){
  let calls=0;
  const record=name=>(...args)=>{calls++;args.forEach(a=>numbers(a,name));};
  const ink={point:p=>p,group:(o,fn)=>{numbers(Object.values(o).filter(v=>typeof v==='number'),'group');fn();},
    box:record('box'),ball:record('ball'),tube:record('tube'),line:record('line'),ring:record('ring'),mesh:record('mesh'),worldMesh:record('worldMesh')};
  const scene={ink,viewHeight:540,viewWidth:960,lens:1.6,eye:[0,13,18],time:0,
    begin:record('begin'),end(){},lightCampaign(){},overlay(){},model:record('model'),hero:record('hero'),
    box:ink.box,ball:ink.ball,ring:ink.ring,line:(a,b,r,c)=>ink.line([a,b],r,c),
    project(x,y,z){const p=Array.isArray(x)?x:[x,y,z];numbers(p,'project');return {x:480+p[0]*40,y:300+p[2]*30-p[1]*30,visible:true,depth:14};}};
  const gradient={addColorStop(){}};
  const ctx=new Proxy({canvas:{width:960,height:540,getBoundingClientRect:()=>({width:960,height:540,left:0,top:0})}},{
    get(target,key){
      if(key in target)return target[key];
      if(key==='measureText')return text=>({width:String(text).length*8});
      if(/Gradient$/.test(String(key)))return ()=>gradient;
      return (...args)=>{args.forEach(a=>numbers(a,'ctx.'+String(key)));};
    },
    set(target,key,value){target[key]=value;return true;}
  });
  const noop=()=>{};
  Object.assign(window,{
    Hell3D:{stage:()=>({canvas:{},scene}),present:noop,playfieldBounds:()=>({left:0,right:960,top:0,bottom:540}),hudFloor:()=>0},
    HellDemoModels3D:{hero:record('hero'),prop:(...a)=>{record('prop')(...a);return true;},chamberSize:(f,b)=>b},
    HellToolEffects3D:{draw:record('tools'),impactBurst:record('impactBurst'),lanternCone:record('lanternCone'),aegis:record('aegis')},
    HellRunawayCart3D:{freezeAura:noop,steamBurst:record('steam'),shockRing:record('shock'),ropeSnare:record('snare'),heatGlow:record('heat'),
      timeFreezeOverlay:noop,darkVeil:(c,lights)=>lights.forEach(l=>numbers([l.x,l.y,l.r],'darkVeil'))},
    HellDemoScenes:{chamberGlow:noop,chamberHUD:noop},
    HellDemoMineForge3D:{statusPill:noop,actionBadges:noop},
  });
  return {scene,ctx,calls:()=>calls};
}
const drawn={};
check('3D renderer exports draw + drawDemo',()=>{
  assert.equal(typeof renderer.draw,'function');
  assert.equal(typeof renderer.drawDemo,'function');
  assert.ok(Object.isFrozen(renderer));
});
for(const [id,list] of Object.entries(variants))for(const forms of list){
  check(`3D draw ${id} [${forms}] through a full win, idle, result and freeze frames`,()=>{
    const {ctx,calls}=stubs();
    const game=games.create(id,forms,21);
    let result,frames=0;
    while(!result&&frames<40/dt){
      result=game.tick(dt,game.autoInput('win'));
      if(frames%7===0)assert.notEqual(game.draw(ctx,undefined,null,{showPrompts:true}),undefined);
      frames++;
    }
    game.draw(ctx,'win',null,{});
    const lose=games.create(id,forms,22);
    for(let f=0;f<120;f++)lose.tick(dt,lose.autoInput('lose'));
    lose.draw(ctx,undefined,null,{showPrompts:false});
    lose.draw(ctx,'lose',null,{});
    withParts([['torso'],[]],()=>{
      const frozen=games.create(id,forms,23);
      frozen.tick(dt,{p1:{freeze:true}});
      frozen.draw(ctx,undefined,null,{});
    });
    drawn[id+'+'+forms.join('+')]=calls();
    assert.ok(calls()>500,`only ${calls()} draw calls`);
  });
  check(`3D drawDemo ${id} [${forms}] loops 3 seconds`,()=>{
    const {scene,calls}=stubs();
    for(let t=0;t<3;t+=1/30)renderer.drawDemo(scene,id,forms.map(f=>({id:f})),t,false);
    renderer.drawDemo(scene,id,forms,1.83,true);
    assert.ok(calls()>200,`only ${calls()} draw calls`);
  });
}

check('requiredForms / matchForms name the seat the witch must reshape',()=>{
  const list=id=>JSON.parse(JSON.stringify(games.requiredForms(id)));
  assert.deepEqual(list('barrelBlast'),[['barrel'],['wand']]);
  assert.deepEqual(list('lanternLabyrinth'),[['sword'],['lantern']]);
  assert.deepEqual(list('bellPulley'),[['rope','barrel'],['wand']]);
  assert.deepEqual(list('steamSluice'),[['sword'],['bucket','lantern']]);
  const fix=(id,forms)=>JSON.parse(JSON.stringify(games.matchForms(id,forms)));
  assert.deepEqual(fix('barrelBlast',['rope','wand']),{player:0,targetId:'barrel'});
  assert.deepEqual(fix('barrelBlast',['rope','lantern']),{player:0,targetId:'barrel'},'primary seat first');
  assert.deepEqual(fix('barrelBlast',['barrel','lantern']),{player:1,targetId:'wand'});
  assert.deepEqual(fix('lanternLabyrinth',['rope','bucket']),{player:1,targetId:'lantern'},'primary seat first');
  assert.deepEqual(fix('bellPulley',['sword','wand']),{player:0,targetId:'rope'});
  assert.deepEqual(fix('steamSluice',['sword','wand']),{player:1,targetId:'bucket'});
  for(const [id,forms] of [['bellPulley',['barrel','wand']],['steamSluice',[{id:'sword'},{id:'lantern'}]],['lanternLabyrinth',['sword','lantern']]])
    assert.equal(games.matchForms(id,forms),null,`${id} accepts ${JSON.stringify(forms)}`);
});
check('boss sectors share the boss audio feed and never time out on their own',()=>{
  const feed={events:[],begin(){this.events=[];},emit(sound){this.events.push({sound});}};
  const game=games.create('bellPulley',['rope','wand'],3,{boss:true,audio:feed});
  assert.equal(game.view().needed,2);
  feed.events.push({sound:'spell'});
  let result;
  for(let f=0;f<100/dt&&!result;f++)result=game.tick(dt,{});
  assert.equal(result,undefined,'no solo defeat while the boss owns the clock');
  assert.equal(feed.events[0].sound,'spell','the boss clears its own feed');
  const solo=games.create('bellPulley',['rope','wand'],3,{boss:true,needed:1});
  for(let f=0;f<30/dt&&!result;f++)result=solo.tick(dt,solo.autoInput('win'));
  assert.equal(result,'win');
  assert.equal(solo.view().state.complete,1);
});

// Witch boss with played branch boards, drawn through the real witch renderer against recording stubs.
const bossWindow={matchMedia:()=>({matches:false})};
const bossContext=vm.createContext({window:bossWindow,console});
for(const name of ['body-parts','models3d','demo-models-3d','demo-transform-3d','witch-dialogue','demo-campaign','demo-form-tools',
  'cart-crossfire','runaway-cart','runaway-cart-3d','demo-tool-effects-3d','demo-scenes','cart-hud','demo-mine-forge-3d','demo-prison-3d',
  'branch-minigames','branch-minigames-3d','demo-b','demo-witch-3d']){
  vm.runInContext(fs.readFileSync(path.join(src,name+'.js'),'utf8'),bossContext,{filename:name+'.js'});
}
function bossStage(){
  let calls=0;
  const record=name=>(...args)=>{calls++;args.forEach(a=>numbers(a,name));};
  const ink={point:p=>p,group:(o,fn)=>{numbers(Object.values(o).filter(v=>typeof v==='number'),'group');fn();},
    box:record('box'),ball:record('ball'),tube:record('tube'),line:record('line'),ring:record('ring'),mesh:record('mesh'),
    worldMesh:record('worldMesh'),decal:record('decal')};
  const base={ink,viewHeight:540,viewWidth:960,fieldHeight:540,lens:1.6,eye:[0,13,18],r:[1,0,0],up:[0,1,0],f:[0,0,-1],time:0,
    begin:record('begin'),end(){},overlay(){},
    box:ink.box,ball:ink.ball,ring:ink.ring,line:(a,b,r,c)=>ink.line([a,b],r,c),
    project(x,y,z){const p=Array.isArray(x)?x:[x,y,z];numbers(p,'project');return {x:480+p[0]*40,y:300+p[2]*30-p[1]*30,visible:true,depth:14};}};
  const scene=new Proxy(base,{get:(target,key)=>key in target?target[key]:record('scene.'+String(key))});
  const gradient={addColorStop(){}};
  const ctx=new Proxy({canvas:{width:960,height:540,closest:()=>null,getBoundingClientRect:()=>({width:960,height:540,left:0,top:0})}},{
    get(target,key){
      if(key in target)return target[key];
      if(key==='measureText')return text=>({width:String(text).length*8});
      if(/Gradient$/.test(String(key)))return ()=>gradient;
      return (...args)=>{args.forEach(a=>numbers(a,'ctx.'+String(key)));};
    },
    set(target,key,value){target[key]=value;return true;}
  });
  bossWindow.Hell3D={stage:()=>({canvas:{},scene}),present(){},playfieldBounds:()=>({left:0,right:960,top:0,bottom:540}),hudFloor:()=>0};
  return {ctx,calls:()=>calls};
}
function playBoss(bossBranches,start,seed){
  const {ctx,calls}=bossStage();
  const battle=bossWindow.HellDemoB.create(3,start,seed,null,{bossBranches,boardRewards:true});
  const fixes=[], drawn={}, sounds=new Set();
  let result;
  for(let f=0;f<240/dt&&!result;f++){
    result=battle.tick(dt,battle.autoInput('win'));
    const view=battle.view();
    if(view.sectors[view.stage].branchId&&view.phase==='active')
      for(const e of view.sfxEvents)assert.ok(knownSounds.has(e.sound),`boss branch board: unknown sound ${e.sound}`),sounds.add(e.sound);
    if(view.spell?.fix&&view.witchTalk&&!fixes.some(x=>x.serial===view.witchTalk.serial)){
      fixes.push({serial:view.witchTalk.serial,player:view.spell.player,target:view.spell.result.id,stage:view.stage,
        branch:view.sectors[view.stage].branchId,talk:view.witchTalk.kind,text:view.witchTalk.text,form:view.witchTalk.form?.id,
        before:view.forms[view.spell.player].id});
    }
    const fix=fixes.at(-1);
    if(fix&&!fix.bound&&view.forms[fix.player].id===fix.target){
      fix.bound=true;
      fix.synced=view.sectors.filter(s=>s.branchId).every(s=>s.forms[fix.player].id===fix.target);
      fix.result=view.forms[fix.player];
    }
    const sector=view.sectors[view.stage];
    if(f%9===0||view.spell){
      bossWindow.HellDemoWitch3D.draw(ctx,view);
      if(sector.branchId&&view.phase==='active')drawn[sector.branchId]=(drawn[sector.branchId]??0)+1;
    }
    if(view.phase==='reward')battle.resumeAfterReward();
  }
  return {battle,view:battle.view(),result,fixes,drawn,sounds,calls:calls()};
}
check('boss [cart, barrelBlast, bellPulley] curses 1P into the barrel and clears every board',()=>{
  const {view,result,fixes,drawn,sounds,calls}=playBoss([null,'barrelBlast','bellPulley'],['rope','wand'],7);
  assert.equal(result,'win');
  assert.ok(sounds.has('rockBreak')&&sounds.has('rhythmHit'),`branch sounds reach the boss feed (${[...sounds]})`);
  assert.deepEqual(Array.from(view.sectors,s=>s.branchId??null),[null,'barrelBlast','bellPulley']);
  assert.deepEqual(Array.from(view.sectors,s=>s.shortName),['광차','공방','종탑']);
  assert.ok(view.sectors.every(s=>s.complete===2&&s.sealed),'all three boards sealed');
  assert.equal(fixes.length,1,`fixes ${JSON.stringify(fixes)}`);
  const [fix]=fixes;
  assert.equal(fix.branch,'barrelBlast');
  assert.equal(fix.player,0);
  assert.equal(fix.before,'rope');
  assert.equal(fix.target,'barrel');
  assert.equal(fix.talk,'curse');
  assert.equal(fix.text,'리버스 인외!');
  assert.equal(fix.form,'barrel');
  assert.ok(fix.bound&&fix.synced,'bound form reaches every branch board');
  assert.equal(fix.result.name,'나무통');
  assert.ok(fix.result.role&&fix.result.ability,'bound form carries role and ability');
  assert.ok(drawn.barrelBlast>20&&drawn.bellPulley>20,`branch sectors drawn ${JSON.stringify(drawn)}`);
  assert.ok(calls>10000,`only ${calls} draw calls`);
});
check('boss [cart, lanternLabyrinth, steamSluice] curses 2P into the lantern and clears every board',()=>{
  const {view,result,fixes,drawn}=playBoss([null,'lanternLabyrinth','steamSluice'],['sword','bucket'],11);
  assert.equal(result,'win');
  assert.deepEqual(Array.from(view.sectors,s=>s.shortName),['광차','미궁','수문']);
  assert.ok(view.sectors.every(s=>s.complete===2&&s.sealed),'all three boards sealed');
  assert.equal(fixes.length,1,`fixes ${JSON.stringify(fixes)}`);
  const [fix]=fixes;
  assert.deepEqual([fix.branch,fix.player,fix.before,fix.target,fix.text],['lanternLabyrinth',1,'bucket','lantern','리버스 인외!']);
  assert.ok(fix.bound&&fix.synced);
  assert.ok(drawn.lanternLabyrinth>20&&drawn.steamSluice>20,`branch sectors drawn ${JSON.stringify(drawn)}`);
});
check('boss fixes both seats one after the other',()=>{
  const {result,fixes}=playBoss([null,'barrelBlast','bellPulley'],['sword','lantern'],5);
  assert.equal(result,'win');
  const [first,second]=fixes, need=id=>games.requiredForms(id).map(list=>list[0]);
  assert.ok(second,`fixes ${JSON.stringify(fixes)}`);
  assert.equal(first.branch,second.branch,'the second seat is fixed on the same board');
  assert.deepEqual([first.player,second.player].sort(),[0,1]);
  for(const fix of [first,second]){
    assert.equal(fix.target,need(fix.branch)[fix.player]);
    assert.ok(fix.bound&&fix.synced);
  }
});
check('boss without bossBranches keeps the classic cart, forge and prison boards',()=>{
  for(const options of [undefined,{},{bossBranches:[null,null,null]},{bossBranches:[]}]){
    const battle=bossWindow.HellDemoB.create(3,[],1,null,options);
    const view=battle.view();
    assert.deepEqual(Array.from(view.sectors,s=>s.branchId??null),[null,null,null]);
    assert.equal(view.sectors[1].taskId,'forge-anvil');
    assert.equal(view.visitLimit,11.5);
  }
});

const failed=checks.filter(c=>!c.ok);
console.log('Branch minigame audit');
console.table(summary.map(r=>({branch:r.branch,forms:r.forms,
  'win (s)':r.win.join(' '),'lose (s)':r.lose.join(' ')})));
console.log(JSON.stringify({checks:checks.length,passed:checks.length-failed.length,failed:failed.length,
  drawCalls:drawn},null,1));
for(const f of failed)console.log('FAIL',f.label,'—',f.error);
if(failed.length){process.exitCode=1;}else console.log('PASS · all branch minigame checks');
