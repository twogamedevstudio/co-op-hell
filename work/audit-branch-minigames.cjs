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
  {id:'barrelBlast',stage:1,cycle:0,forms:['barrel','wand'],seats:[['barrel'],['wand']],title:'화약통 볼링',routeName:'공방',
    objective:'불붙인 나무통을 굴려 금고문 폭파',icon:'barrel',briefRoles:['나무통 · SPACE 꾹 모았다 놓아 굴리기','지팡이 · ENTER로 불붙이기']},
  {id:'lanternLabyrinth',stage:1,cycle:1,forms:['sword','lantern'],seats:[['sword'],['lantern']],title:'반짝 보석 베기',routeName:'보석방',
    objective:'랜턴으로 멈추고, 금빛 핵을 베세요',icon:'lantern',briefRoles:['검 · SPACE로 빛 속 핵 베기','랜턴 · ENTER 꾹 비추기']},
  {id:'shieldVolley',stage:1,cycle:2,forms:['shield','wand'],seats:[['shield'],['wand']],title:'방패 뒤에서 쏘기',routeName:'포대',
    objective:'초록 원 안에서 열린 눈을 맞히세요',icon:'shield',briefRoles:['방패 · SPACE 꾹, 포탑 자동 조준','지팡이 · 초록 원에 서서 ENTER 연타']},
  {id:'ghostTether',stage:2,cycle:0,forms:['rope','wand'],seats:[['rope','barrel'],['wand']],title:'한 줄에 유령 꿰기',routeName:'묘지',
    objective:'줄을 당겨 유령을 꿰고 번개로 소멸',icon:'rope',briefRoles:['밧줄/통 · SPACE 꾹 줄 당겨 유령 꿰기','지팡이 · ENTER로 줄 따라 번개']},
  {id:'steamSluice',stage:2,cycle:1,forms:['sword','bucket'],seats:[['sword'],['bucket','lantern']],title:'용암 빗장 풀기',routeName:'수문',
    objective:'같은 줄에 서서 식히고 베세요',icon:'bucket',briefRoles:['A/D 이동 · 파래지면 SPACE','양동이 · 빗장 아래 ENTER 톡']},
  {id:'sledGale',stage:2,cycle:2,forms:['shield','bellows'],seats:[['shield'],['bellows','wand']],title:'방패 썰매',routeName:'빙판',
    objective:'1P 조종 · 2P 추진으로 고리 통과',icon:'bellows',briefRoles:['WASD 고리 쪽으로 · SPACE 꾹 제동','풀무 · ENTER 꾹 밀기']},
  {"id":"magnetCrane","stage":1,"cycle":3,"seats":[["magnet"],["wand"]],"title":"병아리 뽑기","routeName":"뽑기방","objective":"병아리를 별 위의 마법 둥지에 쏙!","icon":"magnet","briefRoles":["자석 · A/D 이동, SPACE 꾹 붙여서 별에 놓기","지팡이 · ←/→ 별로 이동, ENTER 꾹 둥지 펴기"],"forms":["magnet","wand"]},
  {"id":"ghostDrum","stage":2,"cycle":3,"seats":[["magnet"],["drum","wand"]],"title":"쿵! 유령 깨우기","routeName":"북탑","objective":"북채가 닿을 때 쿵! 유령 깨우기","icon":"drum","briefRoles":["자석 · SPACE 꾹 당겼다 놓기","큰북 · 북채가 초록 원에 오면 ENTER"],"forms":["magnet","drum"]},
  {"id":"duckParade","stage":1,"cycle":4,"seats":[["sword"],["umbrella"]],"title":"우산 속 오리 행진","routeName":"빗길","objective":"둘이 나란히 비를 피해 아기 오리 구하기","icon":"umbrella","briefRoles":["검 · A/D 우산 따라가기, 오리 앞에서 SPACE","우산 · ENTER 꾹 펴고 ←/→ 함께 이동"],"forms":["sword","umbrella"]},
  {"id":"cakeFlight","stage":2,"cycle":4,"seats":[["pan","sword"],["umbrella"]],"title":"날아라 팬케이크","routeName":"주방","objective":"팬케이크를 띄워 별 접시에 착지!","icon":"pan","briefRoles":["프라이팬 · 금빛에 SPACE로 뒤집기","우산 · ←/→ 접시로 조종, ENTER 꾹 천천히"],"forms":["pan","umbrella"]},
];
// Every accepted seat pairing from the cycle contract.
const variants={
  magnetCrane:[["magnet","wand"]],
  ghostDrum:[["magnet","drum"],["magnet","wand"]],
  duckParade:[["sword","umbrella"]],
  cakeFlight:[["pan","umbrella"],["sword","umbrella"]],
  barrelBlast:[['barrel','wand']],
  lanternLabyrinth:[['sword','lantern']],
  shieldVolley:[['shield','wand']],
  ghostTether:[['rope','wand'],['barrel','wand']],
  steamSluice:[['sword','bucket'],['sword','lantern']],
  sledGale:[['shield','bellows'],['shield','wand']],
};
const seeds=[1,7,42,1337,90210,0xdeadbeef];
const arena=()=>games.create('barrelBlast',['barrel','wand'],1).view().arena;

check('LIST matches the shared contract',()=>{
  assert.equal(games.LIST.length,10);
  const advertised=JSON.parse(JSON.stringify(games.LIST));
  assert.deepEqual(advertised.map(({duration,...item})=>item),contract);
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
  assert.equal(games.pick(2,state('rope',null)),'ghostTether');
  assert.equal(games.pick(2,state('barrel','lantern')),'ghostTether');
  assert.equal(games.pick(2,state(null,'bucket')),'steamSluice');
  assert.equal(games.pick(1,state('shield',null)),'shieldVolley');
  assert.equal(games.pick(2,state('shield',null)),'sledGale');
  assert.equal(games.pick(2,state('shield','bellows')),'sledGale');
  assert.equal(games.pick(1,state(null,'bellows')),'lanternLabyrinth','a 2P-only curse still routes to cycle 1');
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
  assert.ok(game.duration>=27&&game.duration<=36,`${label}: clock ${game.duration}`);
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
const knownSounds=new Set([...fs.readFileSync(path.join(src,'moon-score.js'),'utf8').matchAll(/case '([A-Za-z0-9]+)'/g)].map(m=>m[1]));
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
      assert.ok(Math.abs(time-game.duration)<=.1,`${label}: lost at ${time.toFixed(2)}s`);
      assert.equal(scores.length,0,`${label}: lose autopilot scored ${scores}`);
      assert.equal(game.tick(dt,game.autoInput('lose')),'lose','lose is sticky');
      row.lose.push(+time.toFixed(1));
    });
  }
  summary.push(row);
}

check('idle players lose cleanly on the advertised clock',()=>{
  for(const {id,forms,duration} of games.LIST){
    const game=games.create(id,forms,5);
    let result,frames=0;
    for(;frames<76/dt&&!result;frames++)result=game.tick(dt,{});
    assert.equal(result,'lose',id);
    assert.ok(Math.abs(frames*dt-duration)<.05,`${id}: lost at ${(frames*dt).toFixed(2)}s`);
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
    assert.ok(Math.abs(t-game.duration-5)<.1,`${id}: lost at ${t.toFixed(2)}s with torso`);
  });
});
check('no torso means no freeze',()=>{
  const game=games.create('ghostTether',['rope','wand'],2);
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

check('held prompts light up their key chip',()=>{
  const game=games.create('lanternLabyrinth',['sword','lantern'],20);
  game.tick(dt,{p2:{held:true}});
  assert.equal(game.view().prompts[1].held,true);
  game.tick(dt,{});
  assert.equal(game.view().prompts[1].held,false);
});
// Plays the autopilot until the board opens round `round` (0-based), past the score celebration.
function toRound(id,forms,seed,round,options){
  const game=games.create(id,forms,seed,options), {state}=game.view();
  for(let f=0;f<60/dt&&!(state.complete===round&&state.flash===0);f++)game.tick(dt,game.autoInput('win'));
  assert.equal(state.complete,round,`${id} reached round ${round+1}`);
  return {game,state};
}
const sounds=game=>game.view().sfxEvents.map(e=>e.sound);
const tap={action:true,held:true};
function wait(game,seconds,input={}){for(let f=0;f<seconds/dt;f++)game.tick(dt,input);}
// Lays the line horizontally through `ghost`, parking every other live ghost far from it.
function stringThrough(state,targets,span=130){
  const ys=targets.map(o=>o.y), y=ys[0], xs=targets.map(o=>o.x);
  targets.forEach(o=>{o.y=y;});
  for(const o of state.ghosts)if(!targets.includes(o)&&o.deadAt===null&&!o.cursed)Object.assign(o,{x:o.x<480?state.field.left:state.field.right,y:y>300?state.field.top:state.field.bottom});
  Object.assign(state.actors[0],{x:Math.min(...xs)-span,y});
  Object.assign(state.actors[1],{x:Math.max(...xs)+span,y});
}
function rollFrom(game,state,input,frames=40){
  for(let f=0;f<frames;f++)game.tick(dt,{p1:{held:true,...input}});
  game.tick(dt,{});
  assert.ok(state.barrel.rolling,'launched');
}
check('barrelBlast: an unlit barrel bonks the door and rolls back; only 2P beside the barrel can light it',()=>{
  const game=games.create('barrelBlast',['barrel','wand'],11), {state}=game.view(), gate=state.gates[state.target];
  Object.assign(state.actors[0],{x:gate.x,y:415});
  Object.assign(state.actors[1],{x:gate.x<480?780:180,y:440});
  rollFrom(game,state,{x:0,y:-1});
  let bonk=false;
  for(let f=0;f<4/dt;f++){game.tick(dt,{});bonk||=state.barrel.bonkAt!==null;}
  assert.ok(bonk,'hit the door unlit');
  assert.equal(state.complete,0);
  assert.ok(!state.barrel.rolling&&state.actors[0].y>arena().top+40,'rolled back south and stopped');
  wait(game,.4);
  game.tick(dt,{p2:tap});
  assert.ok(!state.barrel.lit,'2P cannot light from across the room');
  assert.ok(sounds(game).includes('forgeMiss'));
  Object.assign(state.actors[1],{x:state.actors[0].x+50,y:state.actors[0].y});
  wait(game,.4);
  game.tick(dt,{p2:tap});
  assert.ok(state.barrel.lit,'lit from beside the barrel');
  wait(game,20);
  assert.ok(state.barrel.lit,'the flame has no timer while the barrel rests');
});
check('barrelBlast: a lit barrel breaks the glowing door; the iron ward or a wall snuffs the flame instead',()=>{
  const one=games.create('barrelBlast',['barrel','wand'],12), s1=one.view().state, gate=s1.gates[s1.target];
  Object.assign(s1.actors[0],{x:gate.x,y:415});
  Object.assign(s1.actors[1],{x:gate.x+50,y:415});
  one.tick(dt,{p2:tap});
  rollFrom(one,s1,{x:.2,y:-1});
  for(let f=0;f<3/dt&&!s1.complete;f++)one.tick(dt,{});
  assert.equal(s1.complete,1,'the snap-aimed lit barrel breaks the door');
  const {game,state}=toRound('barrelBlast',['barrel','wand'],12,1), door=state.gates[state.target], ward=state.guard;
  assert.ok(ward,'round 2 adds a sliding iron ward');
  Object.assign(ward,{x:door.x,speed:0});
  Object.assign(state.actors[0],{x:door.x,y:415});
  Object.assign(state.actors[1],{x:door.x+50,y:415});
  wait(game,.4);
  game.tick(dt,{p2:tap});
  rollFrom(game,state,{x:0,y:-1});
  wait(game,2);
  assert.ok(ward.hitAt!==null&&!state.barrel.lit&&state.barrel.snuffAt!==null,'the ward snuffs the flame');
  assert.equal(state.complete,1);
  Object.assign(state.actors[0],{x:480,y:400});
  Object.assign(state.actors[1],{x:530,y:400});
  wait(game,.4);
  game.tick(dt,{p2:tap});
  rollFrom(game,state,{x:1,y:0});
  wait(game,2);
  assert.ok(!state.barrel.lit,'a wall hit snuffs the flame too');
});
check('lanternLabyrinth: a dark core drifts and cannot be cut; the held beam freezes it and one slash in light cuts it',()=>{
  const game=games.create('lanternLabyrinth',['sword','lantern'],12), {state}=game.view(), core=state.cores[0];
  Object.assign(state.actors[1],{x:core.x,y:core.y});
  game.tick(dt,{});
  assert.ok(!core.lit,'standing on the core without the beam lights nothing');
  Object.assign(state.actors[0],{x:core.x,y:core.y+40});
  game.tick(dt,{p1:tap});
  assert.ok(core.cutAt===null&&core.missAt!==null,'a dark slash misses');
  const from=[core.x,core.y];
  wait(game,.6);
  assert.ok(Math.hypot(core.x-from[0],core.y-from[1])>10,'the dark core drifts');
  Object.assign(state.actors[1],{x:core.x,y:Math.min(core.y+150,arena().bottom)});
  for(let f=0;f<20;f++)game.tick(dt,{p2:{held:true,x:0,y:-.1}});
  assert.ok(core.lit,'the beam lights the core');
  const held=[core.x,core.y];
  wait(game,.5,{p2:{held:true}});
  assert.ok(core.x===held[0]&&core.y===held[1],'a lit core stays frozen');
  Object.assign(state.actors[0],{x:core.x,y:core.y+40});
  game.tick(dt,{p1:tap,p2:{held:true}});
  assert.equal(state.complete,1,'one slash in light clears round 1');
  const {state:third}=toRound('lanternLabyrinth',['sword','lantern'],12,2);
  assert.equal(third.cores.length,2,'round 3 floats two cores');
});
check('steamSluice: a hot bolt burns the sword back; 2P cools it from straight below across the lava',()=>{
  for(const forms of variants.steamSluice){
    const game=games.create('steamSluice',forms,14), {state}=game.view(), b=state.bolts[0], [s,w]=state.actors;
    const cool=forms[1]==='lantern'?()=>wait(game,.7,{p2:{held:true}}):()=>game.tick(dt,{p2:tap});
    Object.assign(s,{x:b.x,y:215});
    game.tick(dt,{p1:tap});
    assert.ok(!b.cut&&b.hotAt!==null&&s.y>215,'the sword is knocked back from a hot bolt');
    assert.equal(state.feedback[0].label,'앗 뜨거워! 2P가 식혀야 해요');
    Object.assign(w,{x:b.x+150,y:420});
    cool();
    assert.ok(b.coolUntil<=state.elapsed,'cooling misses outside the bolt column');
    wait(game,.5);
    Object.assign(w,{x:b.x+20,y:420});
    cool();
    assert.ok(b.coolUntil>state.elapsed,'cooled from straight below');
    assert.ok(Math.abs(b.coolUntil-b.cooledAt-5)<1e-9,'cool lasts 5s');
    Object.assign(s,{x:b.x,y:215});
    wait(game,.3);
    game.tick(dt,{p1:tap});
    assert.equal(state.complete,1);
  }
});
check('steamSluice: lava keeps each seat on its bank, and a cooled bolt reheats with one hiss',()=>{
  const game=games.create('steamSluice',['sword','bucket'],15), {state}=game.view(), [s,w]=state.actors, b=state.bolts[0];
  wait(game,2,{p1:{x:0,y:1},p2:{x:0,y:-1}});
  assert.ok(s.y<state.band[0]&&w.y>state.band[1],`banks hold (${s.y.toFixed(0)}, ${w.y.toFixed(0)})`);
  Object.assign(w,{x:b.x,y:420});
  game.tick(dt,{p2:tap});
  const cooled=state.elapsed, hiss=[];
  for(let f=0;f<6/dt;f++){game.tick(dt,{});hiss.push(...game.view().sfxEvents.filter(e=>e.sound==='quenchSteam').map(()=>state.elapsed));}
  assert.equal(hiss.length,1,'one reheat hiss');
  assert.ok(Math.abs(hiss[0]-(cooled+5))<.05,`hiss at ${hiss[0]}`);
  const {state:third}=toRound('steamSluice',['sword','bucket'],15,2);
  assert.equal(third.bolts.length,3,'round 3 bars the sluice with three bolts');
});
check('ghostTether: only a taut line snares ghosts, and the spark alone does nothing',()=>{
  const game=games.create('ghostTether',['rope','wand'],41), {state}=game.view();
  const ghost=state.ghosts[0];
  stringThrough(state,[ghost]);
  game.tick(dt,{});
  assert.ok(!ghost.snared,'a slack line catches nothing');
  assert.equal(game.cues()[0],'SPACE 꾹 · 꾹 줄 당기기');
  game.tick(dt,{p2:tap});
  assert.equal(state.complete,0);
  assert.ok(state.spark.fizzle&&sounds(game).includes('forgeMiss'),'spark without a taut line fizzles');
  wait(game,.5);
  game.tick(dt,{p1:{held:true}});
  assert.ok(state.line.taut&&ghost.snared,'holding SPACE pulls taut and snares the crossed ghost');
  assert.ok(sounds(game).includes('pinLock'),'snare sound');
  assert.equal(game.view().prompts[1].label,'줄 따라 번개!');
  const t=ghost.t;
  game.tick(dt,{p1:{held:true,x:0,y:-1}});
  const [a,b]=[state.actors[0],state.actors[1]];
  assert.ok(Math.abs(ghost.x-(a.x+(b.x-a.x)*t))<1e-6&&Math.abs(ghost.y-(a.y+(b.y-a.y)*t))<1e-6,'a snared ghost rides the line');
  game.tick(dt,{p1:{held:true},p2:tap});
  assert.equal(state.complete,1,'one ghost clears round 1');
  assert.ok(ghost.deadAt!==null);
});
check('ghostTether: round 2 needs two ghosts on one line; one is not enough',()=>{
  const {game,state}=toRound('ghostTether',['rope','wand'],42,1);
  assert.equal(state.need,2);
  const [g0,g1]=state.ghosts.filter(o=>o.deadAt===null);
  stringThrough(state,[g0]);
  Object.assign(g1,{x:state.field.right,y:state.field.top});
  game.tick(dt,{p1:{held:true}});
  assert.ok(g0.snared&&!g1.snared);
  game.tick(dt,{p1:{held:true},p2:tap});
  assert.equal(state.complete,1,'a single ghost does not score round 2');
  assert.ok(g0.deadAt!==null&&g0.respawnAt>state.elapsed,'it is destroyed and respawns');
  assert.equal(state.feedback[1].label,'1/2 · 한 줄에 2마리!');
  wait(game,2);
  assert.equal(g0.deadAt,null,'the ghost respawned');
  const pair=state.ghosts.filter(o=>o.deadAt===null).slice(0,2);
  pair[1].x=pair[0].x+120;
  stringThrough(state,pair,70);
  game.tick(dt,{p1:{held:true}});
  assert.ok(pair.every(o=>o.snared),'both ghosts on the same line');
  game.tick(dt,{p1:{held:true},p2:tap});
  assert.equal(state.complete,2);
});
check('ghostTether: zapping with the red cursed ghost on the line fails the attempt and scatters the ghosts',()=>{
  for(const forms of variants.ghostTether){
    const {game,state}=toRound('ghostTether',forms,43,2);
    const red=state.ghosts.find(o=>o.cursed), plain=state.ghosts.filter(o=>!o.cursed);
    assert.ok(red&&plain.length===3,'round 3 adds one cursed ghost');
    assert.equal(state.need,2);
    plain[0].x=red.x+70;plain[0].y=red.y;
    stringThrough(state,[red,plain[0]],100);
    game.tick(dt,{p1:{held:true}});
    assert.ok(red.snared,'the cursed ghost is caught like any other');
    assert.ok(sounds(game).includes('boltWarn'),'warning sound');
    const held=game.view().prompts[1];
    assert.ok(held.wait&&!held.ready&&held.key==='ENTER',`2P waits on its ENTER: ${JSON.stringify(held)}`);
    assert.equal(game.view().prompts[0].label,'놓아서 저주 유령 털기');
    const before=plain.map(o=>[o.x,o.y]);
    game.tick(dt,{p1:{held:true},p2:tap});
    assert.equal(state.complete,2,'no score');
    assert.ok(sounds(game).includes('wardBreak'));
    assert.ok(!state.line.taut&&state.line.recoverUntil>state.elapsed+1,'the line snaps and locks briefly');
    assert.ok(plain.every((o,i)=>o.deadAt===null&&Math.hypot(o.x-before[i][0],o.y-before[i][1])>1),'every plain ghost scatters, none is destroyed');
    assert.ok(state.ghosts.every(o=>!o.snared));
    game.tick(dt,{p1:{held:true}});
    assert.ok(!state.line.taut,'holding during the lock does not re-tension');
    wait(game,1.5,{p1:{held:true}});
    assert.ok(state.line.taut,'the line can be pulled again after the lock');
  }
});
check('ghostTether: a taut hold lasts about 3.2s, then the line snaps for a 1.1s recovery',()=>{
  const game=games.create('ghostTether',['rope','wand'],44), {state}=game.view();
  let snapped=null;
  for(let f=0;f<5/dt&&snapped===null;f++){game.tick(dt,{p1:{held:true}});if(!state.line.taut&&f>0)snapped=state.elapsed;}
  assert.ok(Math.abs(snapped-3.2)<.05,`snapped at ${snapped}`);
  assert.ok(Math.abs(state.line.recoverUntil-snapped-1.1)<1e-6);
  wait(game,1,{p1:{held:true}});
  assert.ok(!state.line.taut);
  wait(game,.2,{p1:{held:true}});
  assert.ok(state.line.taut);
});
check('ghostTether: the barrel keeps its inertial drift',()=>{
  const game=games.create('ghostTether',['barrel','wand'],45), {state}=game.view(), a=state.actors[0];
  wait(game,.5,{p1:{x:1,y:0}});
  const x=a.x;
  game.tick(dt,{});
  assert.ok(a.x>x+1,'still rolling after the stick is released');
});
check('shieldVolley: outside the shield 2P is knocked back and stunned, and a closed eye takes no damage',()=>{
  const game=games.create('shieldVolley',['shield','wand'],51), {state}=game.view(), tur=state.turrets[0];
  assert.ok(tur.mount==='east'||tur.mount==='west','turrets fire from the side walls');
  game.tick(dt,{p2:tap});
  assert.equal(tur.hp,3,'closed eye ignores the bolt');
  assert.ok(sounds(game).includes('forgeMiss'));
  let from=null;
  for(let f=0;f<5/dt&&tur.phase!=='fire';f++){from=[state.actors[1].x,state.actors[1].y];game.tick(dt,{});}
  assert.ok(state.stun[1]>state.elapsed,'the opening volley stuns an exposed 2P');
  assert.ok(state.stun[0]>state.elapsed,'and an unshielded 1P');
  assert.ok(Math.hypot(state.actors[1].x-from[0],state.actors[1].y-from[1])>20,'2P is knocked back');
  assert.ok(sounds(game).includes('cartHit'));
  assert.equal(state.feedback[1].label,'맞았어요! 방패 그늘로');
  wait(game,.2,{p2:tap});
  assert.equal(tur.hp,3,'a stunned 2P cannot shoot');
});
check('shieldVolley: a raised shield facing the turret shelters 2P in its wedge, and the open eye takes hits',()=>{
  const game=games.create('shieldVolley',['shield','wand'],52), {state}=game.view(), tur=state.turrets[0];
  const side=Math.sign(tur.x-480), post=[480+side*120,tur.y];
  Object.assign(state.actors[0],{x:post[0],y:post[1]});
  Object.assign(state.actors[1],{x:post[0]-side*125,y:post[1]});
  const brace={held:true,x:side,y:-.3};
  game.tick(dt,{p1:brace});
  wait(game,.2,{p1:brace});
  assert.ok(state.shield.up&&state.shield.covering,'facing snaps onto the turret');
  const [fx,fy]=state.actors[0].facing;
  assert.ok(Math.abs(fx-side)<1e-6&&Math.abs(fy)<1e-6,`facing ${fx},${fy}`);
  assert.ok(state.shield.hidden,'2P stands in the wedge');
  for(let f=0;f<5/dt&&tur.phase!=='fire';f++)game.tick(dt,{p1:brace});
  game.tick(dt,{p1:brace});
  assert.ok(state.stun.every(t=>t<=state.elapsed),'nobody is hit behind the shield');
  game.tick(dt,{p1:brace,p2:tap});
  assert.equal(tur.hp,2,'the open eye takes a hit');
  Object.assign(state.actors[1],{x:post[0],y:post[1]+130});
  wait(game,.45,{p1:brace});
  assert.ok(state.stun[1]>state.elapsed,'stepping out of the wedge gets 2P hit');
  assert.ok(state.stun[0]<=state.elapsed,'the shield bearer stays safe');
});
check('shieldVolley: sheltering puts 2P beside 1P on screen, never stacked in front of or behind it',()=>{
  for(const seed of seeds){
    const game=games.create('shieldVolley',['shield','wand'],seed), {state}=game.view();
    let checked=0,result;
    for(let f=0;f<40/dt&&!result;f++){
      result=game.tick(dt,game.autoInput('win'));
      if(!state.shield.hidden)continue;
      const [s,w]=state.actors;
      // The shade is a 48 px pocket level with 1P, so a sheltered 2P is at most 48 px above or below it.
      assert.ok(Math.abs(w.x-s.x)>=100&&Math.abs(w.y-s.y)<=48,`seed ${seed}: 2P at ${(w.x-s.x).toFixed(0)},${(w.y-s.y).toFixed(0)} from 1P`);
      checked++;
    }
    assert.ok(checked>60,`seed ${seed}: sheltered ${checked} frames`);
  }
});
check('shieldVolley: a human 2P walking onto 1P is blocked beside it, is not sheltered there, and the marked spot beside 1P shelters',()=>{
  const game=games.create('shieldVolley',['shield','wand'],54), {state}=game.view(), tur=state.turrets[0];
  const side=Math.sign(tur.x-480), [s,w]=state.actors;
  Object.assign(s,{x:480+side*100,y:330});Object.assign(w,{x:s.x-side*60,y:330});
  const brace={held:true,x:side,y:0};
  for(let f=0;f<1/dt;f++){
    game.tick(dt,{p1:brace,p2:{x:side,y:0}});
    assert.ok(Math.hypot(w.x-s.x,w.y-s.y)>=55,`2P overlaps 1P at ${(w.x-s.x).toFixed(0)},${(w.y-s.y).toFixed(0)}`);
    assert.ok(!state.shield.hidden,'pressed against 1P is not shelter');
  }
  for(const dy of [-56,56]){
    Object.assign(w,{x:s.x,y:s.y+dy});game.tick(dt,{p1:brace});
    assert.ok(!state.shield.hidden,`directly ${dy<0?'behind':'in front of'} 1P is not shelter`);
  }
  // The camera looks from the south, so a hero in front hides the one behind unless they stand well apart in depth.
  for(const from of [1,-1]){
    Object.assign(w,{x:s.x+4,y:s.y+from*160});
    for(let f=0;f<1/dt;f++){
      game.tick(dt,{p1:brace,p2:{x:0,y:-from}});
      if(Math.abs(w.x-s.x)<20)assert.ok(Math.abs(w.y-s.y)>=100,`2P walking ${from>0?'up to the front of':'down behind'} 1P stops ${(w.y-s.y).toFixed(0)} px away`);
    }
  }
  const p2=game.view().prompts[1];
  assert.ok(p2.key&&p2.spot,`2P is told where to go: ${JSON.stringify(p2)}`);
  assert.ok(Math.abs(p2.spot[0]-s.x)>=80&&Math.abs(p2.spot[1]-s.y)<=1&&Math.sign(p2.spot[0]-s.x)===-side,`spot ${p2.spot} beside 1P away from the turret`);
  for(let f=0;f<3/dt&&!state.shield.hidden;f++){
    const d=[p2.spot[0]-w.x,p2.spot[1]-w.y], n=Math.hypot(...d)||1;
    game.tick(dt,{p1:brace,p2:{x:d[0]/n,y:d[1]/n}});
  }
  assert.ok(state.shield.hidden,'walking to the marked spot shelters 2P');
  const [a,b]=game.view().prompts;
  assert.ok(a.key&&b.key&&Math.abs(w.x-s.x)>=80,'both heroes stand apart with keyed badges while sheltered');
});
check('waiting seats: every branch game shows the waiting seat a dimmed keyed badge, and a floor spot wherever it must walk',()=>{
  const walkers={magnetCrane:[],duckParade:[0],ghostDrum:[],cakeFlight:[],barrelBlast:[0,1],lanternLabyrinth:[0],steamSluice:[0,1],shieldVolley:[1],ghostTether:[],sledGale:[]};
  for(const {id,forms} of games.LIST){
    const seen=[0,0];
    for(const mode of ['win','lose']){
    const game=games.create(id,forms,71), {state}=game.view();
    let result;
    for(let f=0;f<75/dt&&!result;f++){
      result=game.tick(dt,game.autoInput(mode));
      for(const p of game.view().prompts){
        if(!p)continue;
        assert.ok(p.key,`${id}: ${p.player+1}P "${p.label}" has no key`);
        if(!p.wait)continue;
        assert.ok(!p.ready,`${id}: a waiting badge never triggers its tool`);
        seen[p.player]++;
        if(walkers[id].includes(p.player)&&!(state.stun?.[p.player]>state.elapsed))
          assert.ok(p.spot||p.label.startsWith('휘청'),`${id}: waiting ${p.player+1}P "${p.label}" has no floor spot`);
      }
    }
    }
    if(id==='ghostTether'){
      // Both seats are active through a clean run; they wait only while a snapped line recovers.
      const game=games.create(id,forms,71), {state}=game.view();
      state.line.recoverUntil=state.elapsed+1;
      for(const p of game.view().prompts)if(p?.wait&&p.key&&!p.ready)seen[p.player]++;
      assert.deepEqual(seen.map(Boolean),[true,true],'both seats wait with keys while the line recovers');
    }
    assert.ok(seen.some(n=>n>0),`${id}: a waiting badge appears (${seen})`);
  }
});
for(const [id,forms,cut] of [['lanternLabyrinth',['sword','lantern'],'빛 속 핵 베기!'],['steamSluice',['sword','bucket'],'파란 빗장 베기!']])
  check(`${id}: 1P waits dimmed while 2P prepares, then gets the "${cut}" badge`,()=>{
    const game=games.create(id,forms,72);
    let waited=false,cutNow=0,result;
    for(let f=0;f<75/dt&&!result;f++){
      result=game.tick(dt,game.autoInput('win'));
      const p=game.view().prompts[0];
      if(p?.wait&&p.key==='SPACE')waited=true;
      if(waited&&p?.ready&&p.label===cut&&p.key==='SPACE')cutNow++;
    }
    assert.ok(waited&&cutNow>0,`waited ${waited}, cut-now frames ${cutNow}`);
  });
check('shieldVolley: a held guard has to pivot for the other wall and a well timed cover reflects the next shot',()=>{
  const game=games.create('shieldVolley',['shield','wand'],52),{state}=game.view();
  const tur=state.turrets[0], [s,w]=state.actors,brace={held:true};
  const target=state.shelter;
  Object.assign(w,{x:target.x,y:target.y});
  for(let f=0;f<3/dt&&tur.phase!=='warn';f++)game.tick(dt,{});
  wait(game,.55,{});
  for(let f=0;f<2/dt&&tur.phase!=='fire';f++)game.tick(dt,{p1:brace});
  assert.ok(state.shield.perfect&&state.shield.hidden);
  game.tick(dt,{p1:brace,p2:tap});
  assert.equal(tur.hp,1);assert.ok(!state.shield.perfect&&state.bolt.perfect);
  wait(game,.3,{p1:brace});game.tick(dt,{p1:brace,p2:tap});
  assert.equal(state.complete,1);
  wait(game,1.3,{p1:brace});
  assert.ok(!state.shield.covering&&state.shield.turn);
  const dir=Math.sign(state.turrets[0].x-s.x);
  assert.equal(game.view().prompts[0].key,(dir>0?'D':'A')+' + SPACE');
  game.tick(dt,{p1:{...brace,x:dir}});assert.ok(state.shield.covering);
  wait(game,.2,{p1:brace});assert.ok(state.shield.covering);
});

check('shieldVolley: round 2 fires from the opposite wall and round 3 alternates two turrets on opposite walls',()=>{
  const first=games.create('shieldVolley',['shield','wand'],53).view().state.turrets[0].mount;
  const two=toRound('shieldVolley',['shield','wand'],53,1);
  const side=two.state.turrets.map(t=>t.mount).join();
  assert.ok((side==='east'||side==='west')&&side!==first,`round 1 ${first}, round 2 ${side}`);
  const {game,state}=toRound('shieldVolley',['shield','wand'],53,2);
  assert.equal(state.turrets.map(t=>t.mount).sort().join(),'east,west');
  const seen=new Set();
  for(let f=0;f<10/dt;f++){game.tick(dt,{});if(state.turrets[state.active].phase==='fire')seen.add(state.active);}
  assert.deepEqual([...seen].sort(),[0,1],'both turrets take turns firing');
});
check('sledGale: steering alone never moves the sled; thrust drives along the heading; SPACE brakes',()=>{
  const game=games.create('sledGale',['shield','bellows'],61), {state}=game.view(), s=state.sled;
  const start=[s.x,s.y], heading=s.heading;
  wait(game,.6,{p1:{x:1,y:0}});
  assert.ok(Math.abs(s.heading)<1e-6,`D turns the sled to face east (${s.heading})`);
  assert.ok(s.x===start[0]&&s.y===start[1],'1P cannot move the sled');
  Object.assign(s,{x:480,y:330});
  wait(game,1,{p2:{held:true}});
  const speed=Math.hypot(s.vx,s.vy);
  assert.ok(speed>150,`bellows thrust ${speed}`);
  assert.ok((s.vx*Math.cos(s.heading)+s.vy*Math.sin(s.heading))/speed>.99,'velocity follows the heading');
  wait(game,.6,{p1:{held:true}});
  assert.ok(Math.hypot(s.vx,s.vy)<speed*.1,'the shield digs in');
});
check('sledGale: steering is screen-relative; every direction key turns the sled to face that way from any heading',()=>{
  const names={D:[1,0],'S+D':[1,1],S:[0,1],'S+A':[-1,1],A:[-1,0],'W+A':[-1,-1],W:[0,-1],'W+D':[1,-1]};
  for(const start of [-Math.PI/2,0,Math.PI/2,Math.PI,2.4])for(const [key,[x,y]] of Object.entries(names)){
    const game=games.create('sledGale',['shield','bellows'],65), s=game.view().state.sled;
    s.heading=start;
    wait(game,1.1,{p1:{x:x/Math.hypot(x,y),y:y/Math.hypot(x,y)}});
    const want=Math.atan2(y,x), off=Math.abs(Math.atan2(Math.sin(s.heading-want),Math.cos(s.heading-want)));
    assert.ok(off<1e-6,`${key} from ${start.toFixed(2)} ends ${off.toFixed(3)} rad off`);
  }
});
check('sledGale: 1P always shows a key, and it names the direction toward the next ring',()=>{
  const keys={D:0,'S+D':Math.PI/4,S:Math.PI/2,'S+A':3*Math.PI/4,A:Math.PI,'W+A':-3*Math.PI/4,W:-Math.PI/2,'W+D':-Math.PI/4};
  for(const forms of variants.sledGale)for(const seed of seeds){
    const game=games.create('sledGale',forms,seed), {state}=game.view();
    let result;
    for(let f=0;f<40/dt&&!result;f++){
      result=game.tick(dt,game.autoInput('win'));
      const p=game.view().prompts[0];
      if(state.flash>0||state.done!==null)continue;
      assert.ok(p?.key,`seed ${seed}: 1P prompt without a key at ${state.elapsed.toFixed(2)}s (${p?.label})`);
      if(p.key==='SPACE')continue;
      const ring=state.rings[state.next], s=state.sled;
      const dir=state.route?.slice(1).find(q=>Math.hypot(q[0]-s.x,q[1]-s.y)>26)??[ring.x,ring.y];
      const want=Math.atan2(dir[1]-state.sled.y,dir[0]-state.sled.x), k=keys[p.key];
      assert.ok(k!==undefined,`unknown key ${p.key}`);
      assert.ok(Math.abs(Math.atan2(Math.sin(want-k),Math.cos(want-k)))<=Math.PI/8+1e-6,`seed ${seed}: key ${p.key} for heading ${want.toFixed(2)}`);
    }
    assert.equal(result,'win');
  }
});
check('sledGale wand: each ENTER tap is one recoil pulse; holding adds nothing',()=>{
  const game=games.create('sledGale',['shield','wand'],62), {state}=game.view(), s=state.sled;
  game.tick(dt,{p2:tap});
  const kick=Math.hypot(s.vx,s.vy);
  assert.ok(kick>80&&kick<90,`pulse ${kick}`);
  assert.ok(sounds(game).includes('formWand'));
  wait(game,.5,{p2:{held:true}});
  assert.ok(Math.hypot(s.vx,s.vy)<kick,'a held ENTER does not keep pushing');
});
check('sledGale: a hard wall hit bounces and dazes the sled; thrust is dead while dazed',()=>{
  const game=games.create('sledGale',['shield','bellows'],63), {state}=game.view(), s=state.sled;
  Object.assign(s,{x:600,y:200,heading:-Math.PI/2,vx:0,vy:-250});
  const heard=[];
  for(let f=0;f<.15/dt;f++){game.tick(dt,{});heard.push(...sounds(game));}
  assert.ok(s.bumpAt!==null&&s.vy>0&&s.dazedUntil>state.elapsed,'bounced and dazed');
  assert.ok(heard.includes('shieldBlock'));
  const v=Math.hypot(s.vx,s.vy);
  game.tick(dt,{p2:{held:true}});
  assert.ok(Math.hypot(s.vx,s.vy)<=v,'no thrust while dazed');
  assert.ok(game.view().prompts[0].label.startsWith('휘청!'));
});
check('sledGale: rings count only in order, and round 3 rolls a boulder across the lane',()=>{
  const {game,state}=toRound('sledGale',['shield','bellows'],64,1), s=state.sled;
  const [first,second]=state.rings;
  assert.ok(first&&second&&state.pillars.length===2);
  Object.assign(s,{x:second.x,y:second.y,vx:0,vy:0});
  game.tick(dt,{});
  assert.equal(state.next,0,'the second ring is dark until the first is passed');
  Object.assign(s,{x:first.x,y:first.y});
  game.tick(dt,{});
  assert.equal(state.next,1);
  Object.assign(s,{x:second.x,y:second.y});
  game.tick(dt,{});
  assert.equal(state.complete,2);
  wait(game,1.3);
  const h=state.hazard, y=h.y;
  assert.ok(h&&state.rings.length===1);
  game.tick(dt,{});
  assert.notEqual(h.y,y,'the boulder moves');
  Object.assign(s,{x:h.x+h.r+state.radius-2,y:h.y,vx:0,vy:0});
  game.tick(dt,{});
  assert.ok(h.hitAt!==null&&s.dazedUntil>state.elapsed,'the boulder knocks the sled away');
});
// Neither seat can clear even one round alone, whether it plays the autopilot's moves or mashes its button.
for(const [id,list] of Object.entries(variants))for(const forms of list)for(const seat of [0,1])for(const style of ['autopilot','mash']){
  check(`${id} [${forms}] ${seat+1}P alone (${style}) cannot clear a round`,()=>{
    const game=games.create(id,forms,71+seat), {state}=game.view(), key=seat?'p2':'p1';
    let result;
    for(let f=0;f<76/dt&&!result;f++){
      const own=game.autoInput('win')[key];
      const input=style==='mash'?{...own,held:f%40<30,action:f%20===0}:own;
      result=game.tick(dt,{[key]:input});
    }
    assert.equal(result,'lose');
    assert.equal(state.complete,0);
  });
}
for(const [id,list] of Object.entries(variants))for(const forms of list){
  check(`${id} [${forms}] boss mode clears in two rounds`,()=>{
    const feed={events:[],begin(){this.events=[];},emit(sound){this.events.push({sound});}};
    const game=games.create(id,forms,81,{boss:true,audio:feed});
    assert.equal(game.view().needed,2);
    let result,f=0;
    for(;f<60/dt&&!result;f++){feed.begin();result=game.tick(dt,game.autoInput('win'));}
    assert.equal(result,'win');
    assert.equal(game.view().state.complete,2);
    assert.equal(game.view().state.timeLeft,game.duration,'the boss owns the clock');
  });
}

// Endless mode: a caller enumerates every (branch, form pair) from LIST alone and picks duration 45-75 s and 2-3 rounds.
const combos=()=>games.LIST.flatMap(item=>item.seats[0].flatMap(a=>item.seats[1].map(b=>[item.id,[a,b]])));
check('LIST seats enumerate exactly the accepted form pairs',()=>{
  const listed=combos().map(([id,forms])=>id+':'+forms.join('+')).sort();
  const expected=Object.entries(variants).flatMap(([id,list])=>list.map(forms=>id+':'+forms.join('+'))).sort();
  assert.equal(listed.join(' '),expected.join(' '));
  for(const item of games.LIST){
    assert.deepEqual(JSON.parse(JSON.stringify(item.seats)),JSON.parse(JSON.stringify(games.requiredForms(item.id))));
    assert.equal(item.forms.join(),item.seats.map(list=>list[0]).join(),'forms is the default pair');
    assert.ok(Object.isFrozen(item.seats)&&item.seats.every(Object.isFrozen));
  }
  for(const [id,forms] of combos())assert.equal(games.matchForms(id,forms),null,`${id} accepts ${forms}`);
});
for(const [id,forms] of combos())for(const duration of [45,60,75])for(const needed of [2,3]){
  check(`endless ${id} [${forms}] ${duration}s × ${needed} rounds: autopilot wins, idle loses on time`,()=>{
    const game=games.create(id,forms,91+needed,{duration,needed});
    assert.equal(game.duration,duration);
    assert.equal(game.view().needed,needed);
    assert.equal(game.view().state.timeLeft,duration);
    let result,f=0;
    for(;f<(duration+1)/dt&&!result;f++)result=game.tick(dt,game.autoInput('win'));
    assert.equal(result,'win',`${id}: ${result} with ${game.view().state.complete}/${needed}`);
    assert.equal(game.view().state.complete,needed);
    assert.ok(game.view().state.timeLeft>0);
    if(needed!==2)return;
    const idle=games.create(id,forms,93,{duration,needed});
    let lost;
    for(f=0;f<(duration+1)/dt&&!lost;f++)lost=idle.tick(dt,{});
    assert.equal(lost,'lose');
    assert.ok(Math.abs(f*dt-duration)<.05,`${id}: lost at ${(f*dt).toFixed(2)}s`);
  });
}

check('setForms / releaseInputs / draw delegate cleanly',()=>{
  const game=games.create('ghostTether',['rope','wand'],16);
  game.setForms([{id:'barrel'},{id:'wand'}]);
  assert.equal(game.view().forms[0].id,'barrel');
  game.releaseInputs();
  let delegated=null;
  const original=renderer.draw;
  window.HellBranchGames3D={...renderer,draw:(ctx,data)=>{delegated=data;return true;}};
  try{assert.equal(game.draw({}, undefined, null, {showPrompts:false}),true);}
  finally{window.HellBranchGames3D=renderer;}
  assert.equal(delegated.branchId,'ghostTether');
  assert.equal(delegated.showPrompts,false);
  assert.equal(original,renderer.draw);
});

// Renderer smoke test against recording stubs: every frame of a full win must draw without throwing or emitting NaN geometry.
function numbers(value,label){
  if(typeof value==='number'){if(!Number.isFinite(value))throw new Error('non-finite geometry in '+label);return;}
  if(ArrayBuffer.isView(value)&&!value.every(Number.isFinite))throw new Error('non-finite geometry in '+label);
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
  const gradient={addColorStop(){}}, texts=[];
  const ctx=new Proxy({canvas:{width:960,height:540,getBoundingClientRect:()=>({width:960,height:540,left:0,top:0})}},{
    get(target,key){
      if(key in target)return target[key];
      if(key==='measureText')return text=>({width:String(text).length*8});
      if(key==='fillText')return (text,...args)=>{texts.push(String(text));args.forEach(a=>numbers(a,'ctx.fillText'));};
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
  return {scene,ctx,texts,calls:()=>calls};
}
const drawn={};
check('steamSluice: seat badges leave the cooled bolt marker readable until the cut',()=>{
  const {ctx}=stubs(), game=games.create('steamSluice',['sword','bucket'],2);
  let marker,cooled=false;
  ctx.fillText=text=>{if(text==='베기!'){marker=box;cooled=true;}};
  let box;
  ctx.roundRect=(x,y,w,h)=>{
    box={x,y,w,h};
    if(marker)assert.ok(x+w<=marker.x||x>=marker.x+marker.w||y+h<=marker.y||y>=marker.y+marker.h,
      'a later overlay covers the cooled bolt marker');
  };
  while(!game.view().state.complete&&!game.tick(dt,game.autoInput('win'))){
    marker=null;
    game.draw(ctx,undefined,null,{showPrompts:true});
  }
  assert.ok(cooled,'the cooled marker was drawn');
});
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

// ───── Independent review regressions: each replays the reviewer's sequence or the behaviour it broke. ─────
const clamp=(v,lo,hi)=>Math.max(lo,Math.min(hi,v));
const toward=(from,to)=>{const dx=to[0]-from.x, dy=to[1]-from.y, n=Math.hypot(dx,dy)||1;return {x:dx/n,y:dy/n};};

for(const [id,list] of Object.entries(variants))for(const forms of list)for(const seat of [0,1]){
  check(`${id} [${forms}] ${seat+1}P left alone after round 1 cannot clear another round`,()=>{
    for(const style of ['autopilot','mash']){
      const {game,state}=toRound(id,forms,71+seat,1), key=seat?'p2':'p1';
      let result;
      for(let f=0;f<75/dt&&!result;f++){
        const own=game.autoInput('win')[key];
        result=game.tick(dt,{[key]:style==='mash'?{...own,held:f%40<30,action:f%20===0}:own});
      }
      assert.equal(result,'lose',`${style}: ${result}`);
      assert.equal(state.complete,1,`${style}: ${seat+1}P alone cleared ${state.complete-1} more round(s)`);
    }
  });
}
check('sledGale: from any pose carried out of a round, 2P thrust alone never reaches the next round\'s ring',()=>{
  for(const forms of variants.sledGale)for(const round of [1,2]){
    const [rx,ry]=(({state})=>[state.rings[0].x,state.rings[0].y])(toRound('sledGale',forms,1,round));
    for(let k=0;k<8;k++)for(const far of [90,180])for(const speed of [0,150]){
      const game=games.create('sledGale',forms,1), {state}=game.view(), s=state.sled;
      for(let f=0;f<60/dt&&state.complete<round;f++)game.tick(dt,game.autoInput('win'));
      assert.equal(state.complete,round);
      // During the celebration the sled is left pointing straight at the next round's first ring.
      const heading=k*Math.PI/4, [cx,cy]=[Math.cos(heading),Math.sin(heading)];
      Object.assign(s,{x:clamp(rx-cx*far,150,810),y:clamp(ry-cy*far,190,455),heading,vx:cx*speed,vy:cy*speed});
      for(let f=0;f<10/dt;f++)game.tick(dt,{p2:forms[1]==='wand'?{held:f%12<2,action:f%12===0}:{held:true}});
      assert.ok(state.complete===round&&state.next===0,
        `${forms[1]} round ${round+1}: thrust alone from heading ${k*45}°, ${far}px, speed ${speed} passed ring ${state.next} (complete ${state.complete})`);
    }
  }
});
check('sledGale: reviewer seed-1 run — 1P lets go after steering at round 2\'s last ring, and ENTER alone clears nothing in round 3',()=>{
  const {game,state}=toRound('sledGale',['shield','bellows'],1,1), s=state.sled;
  for(let f=0;f<20/dt&&state.next<1;f++)game.tick(dt,game.autoInput('win'));
  assert.equal(state.next,1,'first ring of round 2 passed');
  // Braked to rest near (748,449) facing left, southeast of the last ring; seven frames of up-left steering, then hands off.
  Object.assign(s,{x:748,y:449,heading:Math.PI,vx:0,vy:0});
  for(let f=0;f<7;f++)game.tick(dt,{p1:{x:-Math.SQRT1_2,y:-Math.SQRT1_2},p2:{held:true}});
  let result;
  for(let f=0;f<60/dt&&!result;f++)result=game.tick(dt,{p2:{held:true}});
  assert.ok(state.complete<3&&result!=='win',`ENTER alone: complete ${state.complete}, result ${result}`);
});
check('every game: a score on the clock\'s last tick wins, and a sled run never loses inside its ring',()=>{
  const h=1/64;
  for(const [id,list] of Object.entries(variants))for(const forms of list){
    const probe=games.create(id,forms,31);
    let n=0;
    for(;n<60/h&&probe.view().state.done===null;n++)probe.tick(h,probe.autoInput('win'));
    assert.notEqual(probe.view().state.done,null,`${id}: probe won`);
    for(const ticks of [n,n-1]){
      const game=games.create(id,forms,31,{duration:ticks*h}), {state}=game.view();
      let result;
      for(let f=0;f<ticks+200&&!result;f++)result=game.tick(h,game.autoInput('win'));
      if(ticks===n)assert.equal(result,'win',`${id} [${forms}]: final score on the last tick returned ${result}`);
      const ring=state.rings?.[state.next];
      if(id==='sledGale'&&result==='lose'&&ring){
        const d=Math.hypot(state.sled.x-ring.x,state.sled.y-ring.y);
        assert.ok(d>state.ringRadius,`${forms}: lost ${d.toFixed(2)}px from the centre of a ${state.ringRadius}px ring`);
      }
    }
  }
});
check('shieldVolley: 2P who steps out of the marked shade between bolts cannot hit the open eye',()=>{
  for(const seed of [1,7,42]){
    const game=games.create('shieldVolley',['shield','wand'],seed), {state}=game.view(), w=state.actors[1];
    let seen=state.volleys.length, ready=false;
    for(let f=0;f<30/dt&&!ready;f++){
      game.tick(dt,game.autoInput('win'));
      const t=state.turrets[state.active];
      ready=state.volleys.length>seen&&state.shield.hidden&&t.phase==='fire'&&state.elapsed-t.phaseAt<.9&&state.elapsed>=state.stun[1];
      seen=state.volleys.length;
    }
    assert.ok(ready,`seed ${seed}: 2P sheltered through a volley`);
    const t=state.turrets[state.active], hp=t.hp, volleys=state.volleys.length;
    for(let f=0;f<60&&Math.hypot(w.x-state.shelter.x,w.y-state.shelter.y)<=60;f++)game.tick(dt,{p1:game.autoInput('win').p1,p2:{x:0,y:-1}});
    const off=Math.hypot(w.x-state.shelter.x,w.y-state.shelter.y);
    assert.ok(off>state.shelter.r&&state.volleys.length===volleys&&t.phase==='fire'&&state.elapsed>=state.cool,
      `seed ${seed}: set-up ${off.toFixed(1)}px out, volleys ${state.volleys.length-volleys}, ${t.phase}`);
    game.tick(dt,{p1:game.autoInput('win').p1,p2:tap});
    assert.ok(state.elapsed>=state.stun[1],'2P was not stunned');
    assert.equal(t.hp,hp,`seed ${seed}: the eye took a hit from ${off.toFixed(1)}px off the shade centre`);
  }
});
check('barrelBlast: the barrel cannot be walked past the ward, and the release badge tells the truth about the ward',()=>{
  for(const seed of [1,7,42])for(const want of ['철벽이 비키면 놓기','놓아서 굴리기!']){
    const {game,state}=toRound('barrelBlast',['barrel','wand'],seed,1), [a,w]=state.actors, gate=state.gates[state.target], ward=state.guard;
    // 1P first tries to walk the unlit barrel straight up beside the glowing door.
    if(want!=='놓아서 굴리기!')for(let f=0;f<3/dt;f++)game.tick(dt,{p1:{x:clamp((gate.x+70-a.x)/40,-1,1),y:-1}});
    else for(let f=0;f<3/dt;f++)game.tick(dt,{p1:toward(a,[gate.x,415])});
    for(let f=0;f<6/dt&&!state.barrel.lit;f++){
      const spot=[a.x+(w.x<a.x?-50:50),a.y+8], far=Math.hypot(spot[0]-w.x,spot[1]-w.y)>6;
      game.tick(dt,{p2:far?toward(w,spot):{action:f%2===0,held:f%2===0}});
    }
    assert.ok(state.barrel.lit,`seed ${seed}: 2P lit the barrel`);
    let released=false;
    const hitBefore=ward.hitAt;
    for(let f=0;f<10/dt&&!released;f++){
      const p=game.view().prompts[0];
      if(state.barrel.charge>.3&&p?.label===want){game.tick(dt,{});released=true;break;}
      // A badge that says to walk somewhere first is followed, as a player would.
      game.tick(dt,{p1:p?.key==='WASD'&&p.spot?toward(a,p.spot):{held:true,...toward(a,[gate.x,190])}});
    }
    assert.ok(released,`seed ${seed}: the badge said "${want}" while aiming`);
    for(let f=0;f<2/dt;f++)game.tick(dt,{});
    if(want==='철벽이 비키면 놓기'){
      assert.ok(!gate.broken,`seed ${seed}: the door broke on a release the badge said to hold`);
      assert.notEqual(ward.hitAt,hitBefore,`seed ${seed}: the release under "${want}" did not meet the ward`);
    }else assert.equal(ward.hitAt,hitBefore,`seed ${seed}: the release under "${want}" hit the ward`);
  }
});
check('lanternLabyrinth: SPACE cuts the lit core the badge points at, not a nearer dark one',()=>{
  for(const seed of [1,7]){
    const {game,state}=toRound('lanternLabyrinth',['sword','lantern'],seed,2), [s,w]=state.actors, [dark,lit]=state.cores;
    // Round 3: a dark core 2.2 px from 1P and a lit one 70.2 px away, inside the 72 px reach.
    Object.assign(s,{x:480,y:330});
    Object.assign(dark,{x:480,y:332.2,tx:480,ty:332.2});
    Object.assign(lit,{x:550.2,y:330,tx:550.2,ty:330});
    Object.assign(w,{x:530,y:450,facing:[20,-120]});
    game.tick(dt,{p2:{held:true}});
    assert.ok(lit.lit&&!dark.lit,`set-up: lit ${lit.lit}, dark ${dark.lit}`);
    assert.equal(game.view().prompts[0].label,'빛 속 핵 베기!');
    game.tick(dt,{p1:tap,p2:{held:true}});
    assert.ok(lit.cutAt!==null&&dark.cutAt===null,`seed ${seed}: SPACE cut ${dark.cutAt!==null?'the dark core':'nothing'} (dark miss ${dark.missAt!==null})`);
  }
});
check('steamSluice lantern: ENTER held without a break chills the bolt again after every thaw',()=>{
  for(const seed of [1,7]){
    const game=games.create('steamSluice',['sword','lantern'],seed), {state}=game.view(), w=state.actors[1], b=state.bolts[0];
    for(let f=0;f<4/dt&&Math.abs(w.x-b.x)>8;f++)game.tick(dt,{p2:{x:Math.sign(b.x-w.x),y:0}});
    const chills=new Set();
    for(let f=0;f<12/dt;f++){
      game.tick(dt,{p2:{held:true}});
      if(b.cooledAt!==null)chills.add(b.cooledAt);
    }
    assert.ok(chills.size>=2,`seed ${seed}: one unbroken 12s hold chilled ${chills.size} time(s)`);
  }
});
check('every prompt that tells a seat to walk names a floor spot, including a snapped ghost line',()=>{
  const walking=p=>p&&(p.key==='WASD'||p.key==='방향키');
  for(const [id,list] of Object.entries(variants))for(const forms of list){
    const runs=[game=>game.autoInput('win'),game=>game.autoInput('lose'),()=>({p1:{held:true}})];
    for(const play of runs){
      const game=games.create(id,forms,71);
      let result;
      for(let f=0;f<40/dt&&!result;f++){
        result=game.tick(dt,play(game));
        for(const p of game.view().prompts)if(walking(p))assert.ok(p.spot,`${id} [${forms}]: ${p.player+1}P "${p.label}" names no spot`);
      }
    }
  }
});
check('floor spots are drawn wherever a seat is told to walk, on the standalone board and on the witch board',()=>{
  for(const [id,list] of Object.entries(variants))for(const forms of list){
    const game=games.create(id,forms,71), {state}=game.view();
    let result, checked=0;
    for(let f=0;f<40/dt&&!result;f++){
      result=game.tick(dt,f%600<300?game.autoInput('win'):{p1:{held:true}});
      if(f%5)continue;
      const view=game.view();
      const want=view.prompts.map((p,i)=>p?.spot&&Math.hypot(state.actors[i].x-p.spot[0],state.actors[i].y-p.spot[1])>50?
        `${i+1}P`:null).filter(Boolean);
      if(!want.length)continue;
      const {scene,ctx,texts}=stubs(), sector=[];
      renderer.drawSector(scene,id,{...view,cleared:false},true,state.elapsed,text=>sector.push(text));
      game.draw(ctx,undefined,null,{showPrompts:true});
      for(const mark of want){
        assert.ok(sector.includes(mark),`${id} witch board at ${state.elapsed.toFixed(2)}s: no "${mark}" floor marker`);
        assert.ok(texts.includes(mark),`${id} standalone at ${state.elapsed.toFixed(2)}s: no "${mark}" floor marker`);
      }
      checked++;
    }
    // Nobody walks on the sled; its seats steer and push from their places.
    if(!['sledGale','ghostDrum'].includes(id))assert.ok(checked>0,`${id}: a walk destination appeared`);
  }
});
check('after setForms every instruction matches a board created with the new forms',()=>{
  const say=game=>{const v=game.view();return JSON.stringify({verb:game.verb,tip:v.mission.tip,rule:v.mission.rule,
    tools:v.tools.map(t=>[t.id,t.input]),cues:game.cues(),requests:v.toolRequests});};
  for(const [id,list] of Object.entries(variants))for(const from of list)for(const to of list){
    const game=games.create(id,from,5);
    game.setForms(to);
    assert.equal(say(game),say(games.create(id,to,5)),`${id} ${from} → ${to}`);
  }
});
// Timed seat actions under two arm parts per seat. Exempt on purpose: stun, daze, knockback, line recovery and refill,
// bolt thaw, ghost respawn, turret phases and lowering a released shield are penalties or world timers, not a seat's action.
check('arm parts speed up every timed seat action in all six games',()=>{
  const arms=[['leftArm','rightArm'],['leftArm','rightArm']];
  const mash=key=>f=>({[key]:{action:f%2===0,held:f%2===0}});
  const until=(id,forms,input,done,setup,limit=10)=>()=>{
    const game=games.create(id,forms,8), {state}=game.view();
    setup?.(state);
    let f=0;
    for(;f<limit/dt&&!done(state);f++)game.tick(dt,input(f));
    return f*dt;
  };
  const rate=(id,forms,input,probe,span=3)=>()=>{
    const game=games.create(id,forms,8), {state}=game.view();
    let last=probe(state),n=0;
    for(let f=0;f<span/dt;f++){game.tick(dt,input(f));const v=probe(state);if(v!==last){n++;last=v;}}
    return n/span;
  };
  const speedAfter=(seconds)=>()=>{
    const game=games.create('sledGale',['shield','bellows'],8), {state}=game.view();
    for(let f=0;f<seconds/dt;f++)game.tick(dt,{p2:{held:true}});
    return Math.hypot(state.sled.vx,state.sled.vy);
  };
  const hold=key=>()=>({[key]:{held:true}});
  const actions=[
    ['barrel charge time','less',until('barrelBlast',['barrel','wand'],hold('p1'),s=>s.barrel.charge>=1)],
    ['barrel ignition attempts per second','more',rate('barrelBlast',['barrel','wand'],mash('p2'),s=>s.feedback[1]?.at)],
    ['lantern sword strikes per second','more',rate('lanternLabyrinth',['sword','lantern'],mash('p1'),s=>s.cool)],
    ['shield raise time','less',until('shieldVolley',['shield','wand'],hold('p1'),s=>s.shield.up)],
    ['shield-board bolts per second','more',rate('shieldVolley',['shield','wand'],mash('p2'),s=>s.bolt?.at,1.8)],
    ['ghost line hold before it slips','more',until('ghostTether',['rope','wand'],hold('p1'),s=>s.line.snapAt!==null)],
    ['ghost sparks per second','more',rate('ghostTether',['rope','wand'],mash('p2'),s=>s.spark?.at)],
    ['sluice frost charge time','less',until('steamSluice',['sword','lantern'],hold('p2'),s=>s.bolts[0].cooledAt!==null,s=>{s.actors[1].x=s.bolts[0].x;})],
    ['sluice bucket throws per second','more',rate('steamSluice',['sword','bucket'],mash('p2'),s=>s.splash?.at)],
    ['sluice sword strikes per second','more',rate('steamSluice',['sword','bucket'],mash('p1'),s=>s.cool[0])],
    ['sled wand pulses per second','more',rate('sledGale',['shield','wand'],f=>({p1:{held:true},...mash('p2')(f)}),s=>s.sled.gustAt,2)],
    ['sled bellows speed after 0.5s','more',speedAfter(.5)],
  ];
  const slow=[];
  for(const [label,better,measure] of actions){
    const plain=withParts([[],[]],measure), armed=withParts(arms,measure);
    const ok=better==='less'?armed<plain/1.15:armed>plain*1.15;
    if(!ok)slow.push(`${label}: plain ${plain.toFixed(3)}, armed ${armed.toFixed(3)}`);
  }
  assert.deepEqual(slow,[],slow.join('; '));
});
// One input script per board, switching only on 1/6 s boundaries that 30, 60 and 144 Hz all land on exactly.
function scripted(id,forms,hz,script,seconds){
  const game=games.create(id,forms,3), {state}=game.view(), h=1/hz;
  for(let i=0;i<Math.round(seconds*hz);i++)game.tick(h,script(Math.floor(i*6/hz+1e-9),(i*6)%hz===0));
  return state;
}
const tapOn=(first,on)=>on&&first?{action:true,held:true}:{};
const frameScripts={
  magnetCrane:{seconds:1,script:s=>({p1:{x:s<3?1:-1},p2:{x:-1,held:true}}),extra:st=>[st.chickX,st.goal]},
  ghostDrum:{seconds:2,script:s=>({p1:{held:s<6}}),extra:st=>[st.mallet,st.power]},
  duckParade:{seconds:1,script:s=>({p1:{x:1},p2:{x:1,held:true}}),extra:st=>[st.checkpoint,+st.dry]},
  cakeFlight:{seconds:2,script:(s,f)=>({p1:tapOn(f,s===6),p2:{x:s<9?1:0,held:true}}),extra:st=>[st.cakeX,st.air*100]},
  barrelBlast:{seconds:5,script:(s,first)=>({p1:s<6?{x:-1,y:-1}:s<9?{x:1,y:0}:s>=12&&s<15?{held:true,x:0,y:-1}:{},
    p2:s<6?{x:-1,y:0}:{x:0,y:1}}),extra:st=>[st.actors[0].x,st.actors[0].y]},
  lanternLabyrinth:{seconds:2,script:s=>({p1:s<6?{x:1,y:0}:{},p2:{held:true,...(s<3?{x:0,y:-1}:s<6?{x:0,y:1}:{})}}),
    extra:st=>[st.beam.dir[0]*100,st.beam.dir[1]*100,...st.cores.flatMap(c=>[c.x,c.y])]},
  shieldVolley:{seconds:3,script:(s,first)=>({p1:s<3?{x:1,y:0}:{held:true,x:1,y:0},p2:s<6?{x:-1,y:-.5}:tapOn(first,s%2===0)}),
    extra:st=>[st.shield.raise*100,st.turrets[0].hp]},
  ghostTether:{seconds:2.5,script:(s,first)=>({p1:s<4?{x:1,y:-.5}:s<10?{held:true,x:.5,y:0}:{},p2:s<6?{x:-1,y:-1}:tapOn(first,s===9||s===11)}),
    extra:st=>[st.line.grip*100,...st.ghosts.flatMap(o=>[o.x,o.y])]},
  steamSluice:{seconds:2.5,script:(s,first)=>({p1:s<6?{x:1,y:0}:{},p2:s<6?{x:-1,y:0}:{held:true,...tapOn(first,true)}}),
    extra:st=>[st.charge*100,...st.bolts.map(b=>b.coolUntil*10)]},
  sledGale:{seconds:3,script:(s,first)=>({p1:s<4?{x:1,y:0}:s<9?{x:0,y:-1}:{},p2:s<6?{}:{held:true,...tapOn(first,true)}}),
    extra:st=>[st.sled.x,st.sled.y,st.sled.heading*100,st.sled.vx,st.sled.vy]},
};
check('frame rate: the same input script ends the same at 30, 60 and 144 Hz in every game',()=>{
  const off=[];
  for(const [id,list] of Object.entries(variants))for(const forms of list){
    const {seconds,script,extra}=frameScripts[id];
    const read=st=>[...st.actors.flatMap(a=>[a.x,a.y]),...extra(st),st.complete];
    const base=read(scripted(id,forms,60,script,seconds));
    for(const hz of [30,144]){
      const got=read(scripted(id,forms,hz,script,seconds)), worst=Math.max(...got.map((v,i)=>Math.abs(v-base[i])));
      if(!(worst<=4))off.push(`${id} [${forms}] ${hz} Hz differs by ${worst.toFixed(2)} (${got.map(v=>+v.toFixed(1))} vs ${base.map(v=>+v.toFixed(1))})`);
    }
  }
  assert.deepEqual(off,[],off.join('\n'));
});
check('lanternLabyrinth: a held beam swung Up then Down points south at 30, 60 and 144 Hz',()=>{
  for(const hz of [30,60,144]){
    const st=scripted('lanternLabyrinth',['sword','lantern'],hz,s=>({p2:{held:true,...(s<3?{x:0,y:-1}:{x:0,y:1})}}),1);
    assert.ok(st.beam.dir[1]>.9,`${hz} Hz: beam points ${st.beam.dir.map(v=>v.toFixed(2))}`);
  }
});

// Walks onto a floor marker, easing off near it as a player would.
const onto=(a,spot)=>{const dx=spot[0]-a.x, dy=spot[1]-a.y, d=Math.hypot(dx,dy), k=Math.min(1,d/12)/(d||1);return d<.5?{x:0,y:0}:{x:dx*k,y:dy*k};};
check('barrelBlast: the ward badge says what the release does at 30, 60 and 144 Hz, and when the frame rate changes on release',()=>{
  const wrong=[];
  for(const seed of [1,7])for(const [aim,hz] of [[30,30],[60,60],[144,144],[30,60],[60,30],[60,144],[144,30]]){
    const h=1/aim, r=1/hz;
    for(let k=0;k<=24;k++)for(const dir of [-1,1]){
      const {game,state}=toRound('barrelBlast',['barrel','wand'],seed,1), [a]=state.actors, gate=state.gates[state.target], ward=state.guard, b=state.barrel;
      // Lit, fully charged and planted just south of the ward's line, as in the reviewer's (236,297) run beside the door at x=250.
      Object.assign(a,{x:gate.x-14,y:297});
      Object.assign(b,{lit:true,litAt:state.elapsed,charge:1,rolling:false,vx:0,vy:0});
      Object.assign(ward,{x:ward.x0+(ward.x1-ward.x0)*k/24,dir});
      game.tick(h,{p1:{held:true,x:0,y:-1}});
      const label=game.view().prompts[0]?.label, from=ward.x, hitBefore=ward.hitAt;
      // Only a ward hit on the way to the door counts; a broken door throws the barrel back south through the ward's lane.
      let hit=false;
      for(let f=0;f<3*hz&&(f===0||b.rolling)&&!gate.broken;f++){game.tick(r,{});hit||=ward.hitAt!==hitBefore&&!gate.broken;}
      const said=label==='철벽이 비키면 놓기';
      if(label!=='놓아서 굴리기!'&&!said)wrong.push(`seed ${seed} ${aim}->${hz} Hz: no release badge ("${label}")`);
      else if(said!==hit)wrong.push(`seed ${seed} ${aim}->${hz} Hz ward x=${from.toFixed(0)} moving ${dir<0?'left':'right'}: badge "${label}", ward ${hit?'hit':'missed'}, door ${gate.broken?'broke':'held'}`);
    }
  }
  assert.deepEqual(wrong,[],wrong.slice(0,6).join('\n')+(wrong.length>6?`\n… ${wrong.length} cases`:''));
});
check('barrelBlast: releasing SPACE and tapping a ready ENTER on the same frame lights and scores at 30, 60 and 144 Hz',()=>{
  for(const hz of [30,60,144]){
    const game=games.create('barrelBlast',['barrel','wand'],1), {state}=game.view(), h=1/hz;
    for(let f=0;f<Math.round(.75*hz);f++)game.tick(h,{p1:{x:0,y:-1,held:true},p2:f<Math.round(.2*hz)?{x:-1,y:1}:{}});
    assert.ok(game.view().prompts[1]?.ready,`${hz} Hz: 2P's ENTER is shown ready`);
    game.tick(h,{p1:{held:false},p2:{action:true}});
    assert.ok(state.barrel.lit,`${hz} Hz: the ready spark lights the barrel on the release frame`);
    for(let f=0;f<3*hz&&state.complete===0;f++)game.tick(h,{});
    assert.equal(state.complete,1,`${hz} Hz: the lit barrel breaks the door`);
  }
});
check('ghostTether: seats that walk onto their floor markers and then pull catch the ghosts the round needs',()=>{
  for(const forms of variants.ghostTether)for(const seed of [1,7,42,1337]){
    const game=games.create('ghostTether',forms,seed), {state}=game.view(), [r,w]=state.actors;
    let result, pulls=0;
    for(let f=0;f<75/dt&&!result;f++){
      const [p1,p2]=game.view().prompts, line=state.line, in1={}, in2={};
      if(p1?.spot&&p1.key==='WASD')Object.assign(in1,onto(r,p1.spot));
      if(p2?.spot&&p2.key==='방향키')Object.assign(in2,onto(w,p2.spot));
      const placed=p2?.spot&&Math.hypot(w.x-p2.spot[0],w.y-p2.spot[1])<3;
      const pull=!line.taut&&p1?.ready&&p1.hold&&placed;
      if(line.taut)in1.held=p1?.hold===true;
      else if(pull)in1.held=true;
      if(p2?.ready&&p2.key==='ENTER'&&f%2===0)Object.assign(in2,tap);
      result=game.tick(dt,{p1:in1,p2:in2});
      if(pull&&line.taut){
        pulls++;
        const caught=state.ghosts.filter(o=>o.snared&&!o.cursed).length;
        const gaps=state.ghosts.filter(o=>o.deadAt===null&&!o.cursed).map(o=>{
          const [ax,ay,bx,by]=[r.x,r.y,w.x,w.y], t=Math.max(0,Math.min(1,((o.x-ax)*(bx-ax)+(o.y-ay)*(by-ay))/((bx-ax)**2+(by-ay)**2||1)));
          return Math.hypot(o.x-ax-(bx-ax)*t,o.y-ay-(by-ay)*t).toFixed(1);});
        assert.ok(caught>=state.need,`${forms} seed ${seed} round ${state.complete+1} at ${state.elapsed.toFixed(1)}s: pulled with 1P (${r.x.toFixed(0)},${r.y.toFixed(0)}) and 2P on its marker (${w.x.toFixed(0)},${w.y.toFixed(0)}), caught ${caught}/${state.need}; ghosts ${gaps} px off the line`);
      }
    }
    assert.equal(result,'win',`${forms} seed ${seed}: following the markers ended ${result} at round ${state.complete+1} after ${pulls} pulls`);
  }
});
check('lanternLabyrinth: right after a cut, SPACE is only shown ready once a tap cuts again',()=>{
  for(const seed of [1,7]){
    const {game,state}=toRound('lanternLabyrinth',['sword','lantern'],seed,2), [s,w]=state.actors, [one,two]=state.cores;
    Object.assign(s,{x:480,y:330});
    Object.assign(one,{x:510,y:330,tx:510,ty:330});
    Object.assign(two,{x:450,y:330,tx:450,ty:330});
    Object.assign(w,{x:480,y:390,facing:[0,-1]});
    game.tick(dt,{p2:{held:true}});
    assert.ok(one.lit&&two.lit,'both cores lit');
    game.tick(dt,{p1:tap,p2:{held:true}});
    assert.equal([one,two].filter(c=>c.cutAt!==null).length,1,'the first tap cuts one core');
    const first=state.elapsed;
    let cut=false;
    for(let f=0;f<.6/dt&&!cut;f++){
      const p=game.view().prompts[0];
      game.tick(dt,{p1:p?.ready&&p.key==='SPACE'?tap:{},p2:{held:true}});
      cut=state.done!==null||state.complete===3;
      assert.ok(cut||!(p?.ready&&p.key==='SPACE'),`seed ${seed}: "${p?.label}" was shown ready ${Math.max(0,state.elapsed-first-dt).toFixed(2)}s after the cut, but SPACE cut nothing`);
    }
    assert.ok(cut,`seed ${seed}: following the badge cut the second core within 0.6s`);
  }
});
check('after setForms the switched seat reports the new form\'s tool, then and after 1.5s idle',()=>{
  // The ghost line is exempt: rope and barrel pull the same line with the same hold, so its tension is not per-form tool state.
  const tool=(game,i)=>{const t=game.view().tools[i];return JSON.stringify({id:t.id,input:t.input,engaged:t.engaged,progress:+t.progress.toFixed(3)});};
  const cases=[
    ['sledGale',['shield','bellows'],['shield','wand'],1,(game,state)=>{for(let f=0;f<30;f++)game.tick(dt,{p2:{held:true}});}],
    ['sledGale',['shield','wand'],['shield','bellows'],1,(game,state)=>{for(let f=0;f<30;f++)game.tick(dt,{p2:f%4===0?tap:{}});}],
    ['steamSluice',['sword','lantern'],['sword','bucket'],1,(game,state)=>{
      state.actors[1].x=state.bolts[0].x;
      for(let f=0;f<60&&state.charge<.5;f++)game.tick(dt,{p2:{held:true}});
      assert.ok(state.charge>=.4,`lantern half-charged (${state.charge})`);}],
    ['steamSluice',['sword','bucket'],['sword','lantern'],1,(game,state)=>{state.actors[1].x=state.bolts[0].x;game.tick(dt,{p2:tap});}],
  ];
  for(const [id,from,to,i,setup] of cases){
    const game=games.create(id,from,3), fresh=games.create(id,to,3);
    setup(game,game.view().state);
    game.setForms(to);
    assert.equal(tool(game,i),tool(fresh,i),`${id} ${from[i]} → ${to[i]}: right after the switch`);
    for(let f=0;f<1.5/dt;f++){game.tick(dt,{});fresh.tick(dt,{});}
    assert.equal(tool(game,i),tool(fresh,i),`${id} ${from[i]} → ${to[i]}: after 1.5s idle`);
  }
});
check('shieldVolley: 2P pressing past a planted 1P slides on its own side, never faster than it walks, and rests the same at 30, 60 and 144 Hz',()=>{
  const body=60, depth=110;
  // 1P planted holding SPACE; 2P walks in from the spawn, and along every wall and into every corner beside 1P.
  // `along` names the axis 2P slides on against that wall: it must end on the side of 1P it started from.
  const cases=[
    ['spawn, 2P holds Left',null,{x:-1,y:0},0],
    ['bottom wall from the left',[[480,435],[380,465]],{x:1,y:0},0],
    ['bottom wall from the right',[[480,435],[580,465]],{x:-1,y:0},0],
    ['top wall from the left',[[480,215],[380,180]],{x:1,y:0},0],
    ['top wall from the right',[[480,215],[580,180]],{x:-1,y:0},0],
    ['left wall from above',[[175,320],[140,190]],{x:0,y:1},1],
    ['left wall from below',[[175,320],[140,455]],{x:0,y:-1},1],
    ['right wall from above',[[785,320],[820,190]],{x:0,y:1},1],
    ['right wall from below',[[785,320],[820,455]],{x:0,y:-1},1],
    ['bottom-left corner',[[185,430],[260,300]],{x:-1,y:1},null],
    ['bottom-right corner',[[775,430],[700,300]],{x:1,y:1},null],
    ['top-left corner',[[185,215],[260,330]],{x:-1,y:-1},null],
    ['top-right corner',[[775,215],[700,330]],{x:1,y:-1},null],
  ];
  const wrong=[];
  for(const [label,place,p2,along] of cases){
    const rest=[];
    for(const hz of [30,60,144]){
      const game=games.create('shieldVolley',['shield','wand'],1), {state}=game.view(), [s,w]=state.actors, h=1/hz;
      if(place){[s.x,s.y]=place[0];[w.x,w.y]=place[1];}
      const home=[s.x,s.y], start=[w.x-s.x,w.y-s.y];
      for(let f=0;f<1.5*hz;f++){
        const before=[w.x,w.y], side=[(w.x-s.x)/body,(w.y-s.y)/depth];
        game.tick(h,{p1:{held:true},p2});
        assert.ok(state.hits[1]===null&&state.hits[0]===null,`${label}: a volley landed before the hero came to rest`);
        const step=Math.hypot(w.x-before[0],w.y-before[1]), e=[(w.x-s.x)/body,(w.y-s.y)/depth];
        if(step>236*h+1e-6)wrong.push(`${label} ${hz} Hz: 2P moved ${step.toFixed(2)}px in one frame (walk ${(236*h).toFixed(2)})`);
        if(e[0]*side[0]+e[1]*side[1]<0)wrong.push(`${label} ${hz} Hz: 2P crossed to the far side of 1P at (${w.x.toFixed(1)},${w.y.toFixed(1)})`);
        if(Math.hypot(...e)<1-1e-6)wrong.push(`${label} ${hz} Hz: 2P overlaps 1P at (${w.x.toFixed(1)},${w.y.toFixed(1)})`);
        if(Math.hypot(s.x-home[0],s.y-home[1])>1e-9)wrong.push(`${label} ${hz} Hz: planted 1P moved to (${s.x.toFixed(1)},${s.y.toFixed(1)})`);
        if(wrong.length)break;
      }
      if(along!==null&&Math.sign([w.x-s.x,w.y-s.y][along])!==Math.sign(start[along]))wrong.push(`  Hz: 2P ended on the far side of 1P at (${w.x.toFixed(1)},${w.y.toFixed(1)})`);
      rest.push([w.x,w.y]);
    }
    if(rest.some(p=>Math.hypot(p[0]-rest[1][0],p[1]-rest[1][1])>.5))wrong.push(`${label}: rests at ${rest.map(p=>p.map(v=>v.toFixed(1)).join(',')).join(' / ')} at 30/60/144 Hz`);
    if(!place&&rest.some(p=>Math.round(p[0])!==488||Math.round(p[1])!==465))wrong.push(`spawn: rests at ${rest.map(p=>p.map(v=>v.toFixed(1)).join(',')).join(' / ')}, Lead measured (488,465)`);
    if(wrong.length)break;
  }
  assert.deepEqual(wrong,[],wrong.join('\n'));
});
check('requiredForms / matchForms name the seat the witch must reshape',()=>{
  const list=id=>JSON.parse(JSON.stringify(games.requiredForms(id)));
  assert.deepEqual(list('barrelBlast'),[['barrel'],['wand']]);
  assert.deepEqual(list('lanternLabyrinth'),[['sword'],['lantern']]);
  assert.deepEqual(list('ghostTether'),[['rope','barrel'],['wand']]);
  assert.deepEqual(list('steamSluice'),[['sword'],['bucket','lantern']]);
  assert.deepEqual(list('shieldVolley'),[['shield'],['wand']]);
  assert.deepEqual(list('sledGale'),[['shield'],['bellows','wand']]);
  const fix=(id,forms)=>JSON.parse(JSON.stringify(games.matchForms(id,forms)));
  assert.deepEqual(fix('barrelBlast',['rope','wand']),{player:0,targetId:'barrel'});
  assert.deepEqual(fix('barrelBlast',['rope','lantern']),{player:0,targetId:'barrel'},'primary seat first');
  assert.deepEqual(fix('barrelBlast',['barrel','lantern']),{player:1,targetId:'wand'});
  assert.deepEqual(fix('lanternLabyrinth',['rope','bucket']),{player:1,targetId:'lantern'},'primary seat first');
  assert.deepEqual(fix('ghostTether',['sword','wand']),{player:0,targetId:'rope'});
  assert.deepEqual(fix('steamSluice',['sword','wand']),{player:1,targetId:'bucket'});
  assert.deepEqual(fix('shieldVolley',['rope','bellows']),{player:0,targetId:'shield'},'primary seat first');
  assert.deepEqual(fix('shieldVolley',['shield','bellows']),{player:1,targetId:'wand'});
  assert.deepEqual(fix('sledGale',['shield','lantern']),{player:1,targetId:'bellows'});
  for(const [id,forms] of [['ghostTether',['barrel','wand']],['steamSluice',[{id:'sword'},{id:'lantern'}]],['lanternLabyrinth',['sword','lantern']],
    ['sledGale',['shield','wand']],['sledGale',['shield','bellows']],['shieldVolley',['shield','wand']]])
    assert.equal(games.matchForms(id,forms),null,`${id} accepts ${JSON.stringify(forms)}`);
});
check('boss sectors share the boss audio feed and never time out on their own',()=>{
  const feed={events:[],begin(){this.events=[];},emit(sound){this.events.push({sound});}};
  const game=games.create('ghostTether',['rope','wand'],3,{boss:true,audio:feed});
  assert.equal(game.view().needed,2);
  feed.events.push({sound:'spell'});
  let result;
  for(let f=0;f<100/dt&&!result;f++)result=game.tick(dt,{});
  assert.equal(result,undefined,'no solo defeat while the boss owns the clock');
  assert.equal(feed.events[0].sound,'spell','the boss clears its own feed');
  const solo=games.create('ghostTether',['rope','wand'],3,{boss:true,needed:1});
  for(let f=0;f<30/dt&&!result;f++)result=solo.tick(dt,solo.autoInput('win'));
  assert.equal(result,'win');
  assert.equal(solo.view().state.complete,1);
});

// Witch boss with played branch boards, drawn through the real witch renderer against recording stubs.
const bossWindow={matchMedia:()=>({matches:false}),HellWitchSkin:require('./witch-skin-fixture.cjs')};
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
    worldMesh:record('worldMesh'),decal:record('decal'),textured:record('textured')};
  const base={ink,viewHeight:540,viewWidth:960,fieldHeight:540,lens:1.6,eye:[0,13,18],r:[1,0,0],up:[0,1,0],f:[0,0,-1],time:0,
    begin:record('begin'),end(){},overlay(){},
    lightCampaign(...args){
      record('scene.lightCampaign')(...args);
      this.roomLight={origins:new Float32Array(16),colors:new Float32Array(16)};
    },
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
check('boss [cart, barrelBlast, ghostTether] curses 1P into the barrel and clears every board',()=>{
  const {view,result,fixes,drawn,sounds,calls}=playBoss([null,'barrelBlast','ghostTether'],['rope','wand'],7);
  assert.equal(result,'win');
  assert.ok(sounds.has('cartDepart')&&sounds.has('pinLock'),`branch sounds reach the boss feed (${[...sounds]})`);
  assert.deepEqual(Array.from(view.sectors,s=>s.branchId??null),[null,'barrelBlast','ghostTether']);
  assert.deepEqual(Array.from(view.sectors,s=>s.shortName),['광차','공방','묘지']);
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
  assert.ok(drawn.barrelBlast>20&&drawn.ghostTether>20,`branch sectors drawn ${JSON.stringify(drawn)}`);
  assert.ok(calls>10000,`only ${calls} draw calls`);
});
check('boss [cart, shieldVolley, sledGale] curses 1P into the shield and clears every board',()=>{
  const {view,result,fixes,drawn,sounds}=playBoss([null,'shieldVolley','sledGale'],['rope','wand'],9);
  assert.equal(result,'win');
  assert.ok(sounds.has('shieldBlock')&&sounds.has('formWand'),`branch sounds reach the boss feed (${[...sounds]})`);
  assert.deepEqual(Array.from(view.sectors,s=>s.shortName),['광차','포대','빙판']);
  assert.ok(view.sectors.every(s=>s.complete===2&&s.sealed),'all three boards sealed');
  assert.equal(fixes.length,1,`fixes ${JSON.stringify(fixes)}`);
  const [fix]=fixes;
  assert.deepEqual([fix.branch,fix.player,fix.before,fix.target,fix.text],['shieldVolley',0,'rope','shield','리버스 인외!']);
  assert.ok(fix.bound&&fix.synced);
  assert.equal(fix.result.name,'방패');
  assert.ok(drawn.shieldVolley>20&&drawn.sledGale>20,`branch sectors drawn ${JSON.stringify(drawn)}`);
});
check('boss [cart, lanternLabyrinth, steamSluice] curses 2P into the lantern and clears every board',()=>{
  const {view,result,fixes,drawn}=playBoss([null,'lanternLabyrinth','steamSluice'],['sword','bucket'],11);
  assert.equal(result,'win');
  assert.deepEqual(Array.from(view.sectors,s=>s.shortName),['광차','보석방','수문']);
  assert.ok(view.sectors.every(s=>s.complete===2&&s.sealed),'all three boards sealed');
  assert.equal(fixes.length,1,`fixes ${JSON.stringify(fixes)}`);
  const [fix]=fixes;
  assert.deepEqual([fix.branch,fix.player,fix.before,fix.target,fix.text],['lanternLabyrinth',1,'bucket','lantern','리버스 인외!']);
  assert.ok(fix.bound&&fix.synced);
  assert.ok(drawn.lanternLabyrinth>20&&drawn.steamSluice>20,`branch sectors drawn ${JSON.stringify(drawn)}`);
});
check('boss fixes both seats one after the other',()=>{
  const {result,fixes}=playBoss([null,'barrelBlast','ghostTether'],['sword','lantern'],5);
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
