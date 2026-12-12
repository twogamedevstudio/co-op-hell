'use strict';
// Exercise native translations with the inputs actually sent to the web rooms.
// Keep the fixture out of source control. A sparse sample also checks flat triangle and
// physics changes independently of the render speed on the workstation.
const assert=require('node:assert/strict');
const {window:w}=require('./export-unity.cjs');
const body=w.HellBodyParts;
function controls(data){
  return ['p1','p2'].flatMap(k=>{const p=data[k]||{};return [p.x||0,p.y||0,+!!p.held,+!!p.action,+!!p.freeze];});
}
function recordRoom(view,stage){
  const {state:s}=view;
  const common=[s.elapsed,s.timeLeft,s.complete,...s.actors.flatMap(a=>[a.x,a.y]),s.timeFreeze?.remaining??0];
  if(stage===1)return [...common,s.flash,+(s.phase==='turn'),s.angle,s.spin,view.work.direction,
    ...view.work.handles.flat(),...view.work.stations.flat(),...view.work.progress,s.cinders.length,s.overheat];
  const m=['waiting','reveal','catch','watch','shuffle','guess','done'].indexOf(s.warden.phase);
  return [...common,s.keys.length,s.seal.pairs.length,...s.seal.armed.map(x=>x??-1),s.seal.retryAt,s.seal.hot?.id??-1,
    ...s.trails.flatMap(x=>[x.next,+x.active,+x.done]),m,s.warden.age,s.warden.round,
    ...s.ghosts.flatMap(g=>[g.slot,g.x,g.y,+g.lit])];
}
function room(stage,pair,seed,hz,mode){
  const parts=body.createState(0);
  const limited=mode==='fail',buffs=mode==='buffs';
  parts.mutations=pair.map((id,i)=>body.MUTATIONS[id]?.seat===i?id:null);
  parts.parts=buffs?[body.ORDER.slice(),['leftArm','torso']]:limited?[['torso'],['torso']]:[[],[]];
  body.activeState.set(parts);
  const needed=mode==='short'?2:3,duration=limited?3:60;
  const g=w.HellDemoB.create(stage,pair,seed,null,{duration,needed});
  const input=[],events=[],frames=[];
  let outcome=null;
  for(let j=0;j<hz*75&&!outcome;j++){
    let data=g.autoInput(limited?'lose':'win');
    if(mode==='recover'&&j<hz*3)data={p1:{x:-1,y:-.33,held:j%9<3,action:j%9===0},p2:{x:1,y:-.83,held:j%25<16,action:j%25===0}};
    if(buffs&&j===3)data.p1.freeze=true;
    input.push(controls(data));
    outcome=g.tick(1/hz,data);
    const view=g.view();
    events.push(view.sfxEvents.map(x=>x.sound).join(','));
    frames.push(recordRoom(view,stage));
  }
  assert.ok(outcome,'timeout '+stage+' '+pair.join('/'));
  if(mode!=='recover')assert.equal(outcome,limited?'lose':'win',stage+' '+pair.join('/')+' '+mode);
  return {id:stage===1?'forge':'prison',stage,pair,parts:parts.parts,mutations:parts.mutations,seed,hz,mode,duration,needed,input,events,frames,outcome};
}
function rooms(){
  const sessions=[];
  for(const stage of [1,2])for(const [pair,seed,hz,mode] of [
    [['sword','wand'],0,30,'standard'],[['sword','wand'],0xffffffff,60,'buffs'],
    [['sword','wand'],25261,24,'short'],[['sword','wand'],11,30,'fail'],
    [['shield','bellows'],41,30,'short'],[['rope','lantern'],76,30,'buffs'],
    [['sword','bucket'],289,30,'standard'],[['magnet','drum'],181,30,'standard'],
    [['pan','umbrella'],44,40,'standard'],[['barrel','bucket'],94,30,'recover'],
    [['pickaxe','crystal'],0xa5a5,30,'standard'],[['hammer','key'],141,30,'standard'],
  ])sessions.push(room(stage,pair,seed,hz,mode));
  return sessions;
}
function cartFrame(v){
  const s=v.state;
  let flags=0,at=0,lane=0,start=0,seq=0;
  s.hazards.forEach((h,j)=>{
    const weight=j+1;
    at+=h.at*weight;lane+=h.lane*weight;
    flags+=weight*(['hidden','ahead','windup','broken','passed','hit'].indexOf(h.status)+6*(+h.armed)+12*(+!!h.pending));
    start+=h.windup*weight;seq+=(h.seqIndex||0)*weight;
  });
  return [s.elapsed,s.timeLeft,s.complete,s.distance,s.speed,s.hp,s.lane,s.targetLane,s.brake.targetLane,s.brake.hold,s.jump,s.boost,
    s.reset,s.flash,s.shieldGuard.cooldown,+s.shieldGuard.ready,s.ram,+s.trialJump,v.timeFreeze?.remaining??0,
    ['boarding','rails','ambush','braking','resolving','won','lost'].indexOf(s.phase),s.phaseTime,
    ...s.actors.flatMap(x=>[x.x,x.z,x.boarding]),flags,at,lane,start,seq];
}
function cart(pair,seed,hz,mode){
  const parts=body.createState(0);
  const endless=mode==='short'||mode==='timeout';
  parts.mutations=pair.map((id,i)=>body.MUTATIONS[id]?.seat===i?id:null);
  parts.parts=mode==='buffs'||endless?[body.ORDER.slice(),['rightArm','torso']]:[[],[]];
  body.activeState.set(parts);
  const needed=endless?3:1,duration=endless?mode==='timeout'?4:45:108;
  const g=w.HellRunawayCart.create(pair,seed,{duration,needed,endless});
  const input=[],events=[],frames=[],signals=[];
  let outcome=null,last=0;
  g.setAutopilot(mode==='fail'||mode==='timeout'?'lose':'win');
  for(let j=0;j<hz*125&&!outcome;j++){
    const dt=1/hz;
    outcome=g.tick(dt,{});
    const v=g.view(),[p1,p2]=v.controls;
    input.push(controls({p1,p2}));frames.push(cartFrame(v));
    signals.push(v.events.filter(e=>e.serial>last).map(e=>e.type).join(','));
    const sounds=[];
    last=w.HellCartHUD.sound(v,last,name=>sounds.push(name));
    events.push(sounds.join(','));
  }
  assert.ok(outcome,'timed out on cart '+pair.join('/'));
  if(mode==='standard'||mode==='short')assert.equal(outcome,'win');
  if(mode==='fail'||mode==='timeout')assert.equal(outcome,'lose');
  return {pair,parts:parts.parts,mutations:parts.mutations,seed,hz,mode,duration,needed,input,events,signals,frames,outcome,endless};
}
function carts(){
  return [
    [['sword','wand'],0,30,'standard'],[['sword','wand'],0xffffffff,60,'buffs'],
    [['sword','wand'],172,24,'fail'],[['sword','wand'],0,30,'timeout'],
    [['shield','bellows'],71,40,'short'],[['magnet','drum'],67,30,'short'],
    [['rope','lantern'],802,24,'buffs'],[['barrel','bucket'],32,30,'buffs'],
    [['hammer','crystal'],869,30,'buffs'],[['pan','umbrella'],46,30,'buffs'],
    [['pickaxe','key'],210,24,'buffs'],[['shield','torch'],0xfafb11,30,'buffs'],
  ].map(entry=>cart(...entry));
}
const allForms=['sword','wand',...Object.keys(body.MUTATIONS)];
const phases=['countdown','active','closing','reward','turn','finishing','won','lost','omen','rewrite','refit'];
function bossFrame(v){
  return [phases.indexOf(v.phase),v.elapsed,v.timeLeft,v.stage,v.rotation,v.visitTime,v.visitLimit,
    v.totalDone,v.timeFreeze.remaining,...v.timeFreeze.charges,v.timeFreeze.owner??-1,
    ...v.forms.map(f=>allForms.indexOf(f.id)),v.spell?.player??-1,v.spell?.time??0,v.spell?.fixAge??0,
    +!!v.spell?.holding,v.endTime,+!!v.trueEnding,v.turn?.progress??v.closing?.progress??0,
    ...v.sectors.flatMap(s=>[s.mode,s.complete,s.visits,+s.sealed,s.state.elapsed]),
    v.interference.parked??-1,v.interference.rotations,v.interference.rewrites,v.interference.played,
    ...v.sectors.map(s=>w.HellBranchGames.LIST.findIndex(b=>b.id===s.branchId))];
}
function boss(pair,a,b,seed,hz,mode='standard',n=0){
  const endless=mode==='endless',limited=mode==='fail',duration=limited?22:endless?110:90;
  const parts=body.createState(0);
  parts.mutations=pair.map((id,i)=>body.MUTATIONS[id]?.seat===i?id:null);
  parts.parts=[body.ORDER.slice(0,n),body.ORDER.slice(0,n)];
  const active=body.activeState.set(parts),branches=[null,a,b];
  const g=w.HellDemoB.create(3,pair,seed,null,{boardRewards:!endless,endless,interference:true,bossBranches:branches,duration});
  const input=[],events=[],frames=[];
  let outcome=null,grants=0;
  for(let j=0;j<hz*180&&!outcome;j++){
    if(g.pendingReward){
      let bonusTime=0;
      for(let i=0;i<2;i++){
        const part=body.missing(active,i)[0];
        if(part)body.grant(active,i,part);
        else bonusTime+=5;
      }
      assert.ok(g.resumeAfterReward({bonusTime}));grants++;
    }
    const data=g.autoInput(limited||mode==='recover'&&j<hz*13?'lose':'win');
    if(n===5&&j===hz*2)data.p1.freeze=true;
    input.push(controls(data));
    outcome=g.tick(1/hz,data);
    const v=g.view();
    frames.push(bossFrame(v));
    events.push(v.sfxEvents.map(x=>x.sound).join(','));
  }
  const label=[mode,seed,...pair,a,b].join(' ');
  assert.equal(outcome,limited?'lose':'win',label);
  assert.equal(grants,limited||endless?0:3,label);
  assert.equal(!!g.view().trueEnding,!limited&&!endless&&n>=2,label);
  return {pair,mutations:parts.mutations,parts:parts.parts,allForms,branches,seed,hz,mode,duration,events,input,frames,outcome,endless};
}
function bosses(){
  return [
    [['sword','wand'],null,null,0,30,'standard',3],
    [['sword','wand'],null,null,0xffffffff,60,'recover',0],
    [['sword','wand'],null,null,51,24,'fail',0],
    [['rope','wand'],'barrelBlast','ghostTether',104,30,'standard',1],
    [['sword','bucket'],'lanternLabyrinth','steamSluice',19,30,'standard',2],
    [['shield','bellows'],'shieldVolley','sledGale',56,30,'standard',1],
    [['magnet','drum'],'magnetCrane','ghostDrum',146,40,'standard',1],
    [['pan','umbrella'],'duckParade','cakeFlight',147,30,'standard',2],
    [['sword','wand'],'lanternLabyrinth','sledGale',92,60,'standard',0],
    [['magnet','drum'],'ghostTether','steamSluice',53,30,'endless',5],
    [['pan','umbrella'],'barrelBlast','magnetCrane',2468,24,'endless',4],
    [['shield','wand'],'cakeFlight','ghostDrum',8237,30,'endless',2],
    [['sword','wand'],null,'sledGale',813,30,'standard',5],
    [['sword','wand'],'ghostDrum',null,1212,30,'standard',2],
    [['sword','wand'],null,null,242,30,'endless',5]
  ].map(args=>boss(...args));
}
// Entire sessions also verify which room receives the next input, including the
// forced loss -> checkpoint -> retry path and the post-boss endless draw.
function expedition(seed,lossMask,mode='story'){
  const endless=mode==='endless',retry=mode==='retry';
  const active=body.activeState.set(body.createState(body.cycleForSeed(seed)));
  const stream=[],rounds=[],played=[];
  let x=seed;
  const roll=()=>{x=(Math.imul(x,1664525)+1013904223)>>>0;stream.push(x/4294967296);return stream.at(-1);};
  const loop=endless&&w.HellEndless.create(w.HellBranchGames,body,roll);
  const hz=30;
  let entry;
  for(let n=0;n<(endless?13:retry?5:4);n++){
    const round=loop&&loop.next();
    if(endless&&!round)break;
    const stage=endless?round.stage:Math.min(3,n);
    if(!endless&&n===3)entry=body.clone(active);
    if(!endless&&n===4)Object.assign(active,body.clone(entry));
    const branch=endless?round.branch:w.HellBranchGames.pick(stage,active);
    if(stage<3)played[stage]=branch;
    if(round)active.mutations=round.forms.map(id=>body.MUTATIONS[id]?id:null);
    const pair=active.mutations.map((id,i)=>id??(i?'wand':'sword'));
    const roomSeed=endless?(roll()*4294967296)>>>0:body.stageSeed(seed,stage);
    const lose=endless?n>=6:n===3?retry:!!(lossMask&(1<<n));
    const g=w.HellDemoB.create(stage,pair,roomSeed,null,{endless,boardRewards:!endless,interference:true,branchId:branch,
      bossBranches:endless?round.bossBranches:played,duration:round.duration,needed:round.needed});
    const cart=stage===0&&!branch;
    if(cart)g.setAutopilot(lose?'lose':'win');
    const input=[],checkpoints=[],awards=[];
    function reward(){
      const choice=[body.missing(active,0).at(-1)??null,body.missing(active,1)[0]??null];
      const bonusTime=choice.filter(e=>!e).length*5;
      if(!body.isComplete(active))awards.push({at:input.length,choice});
      choice.forEach((id,i)=>body.grant(active,i,id));
      return bonusTime;
    }
    let outcome;
    for(let j=0;j<hz*175&&!outcome;j++){
      if(g.pendingReward)assert.ok(g.resumeAfterReward({bonusTime:reward()}));
      const target=(lose&&(stage!==3||!retry||g.view().totalDone>=2))?'lose':'win';
      const data=cart?{}:g.autoInput(target);
      outcome=g.tick(1/hz,data);
      const view=g.view();
      input.push(controls(cart?{p1:view.controls[0],p2:view.controls[1]}:data));
      if(j%15===0||outcome)checkpoints.push([j,stage===3?view.totalDone:view.state.complete,stage===3?view.timeLeft:view.state.timeLeft]);
    }
    const won=outcome==='win';
    assert.equal(outcome,lose?'lose':'win','expedition '+seed+' '+n+' '+stage+' '+branch);
    if(endless)loop.finish(won,active);
    if(endless||stage<3){
      if(won&&!body.isComplete(active))reward();
      if(!won&&!endless){
        const {player,mutation}=body.pickFailureMutation(active,stage);body.applyMutation(active,player,mutation.id);
      }
    }
    const state=loop.state;
    rounds.push({stage,branch,roomSeed,input,won,checkpoints,awards,parts:active.parts.map(p=>p.slice()),mutations:active.mutations.slice(),
      life:endless?[state.lives,state.cleared,state.score,state.bestWins,state.best]:null});
  }
  if(endless)assert.ok(loop.state.over&&loop.state.cleared===6);
  return {seed,mode,stream,hz,rounds};
}
function expeditions(){
  return [expedition(4157,0),expedition(0x23112245,3),expedition(0x4823753a,1),expedition(0x88bb0050,3,'retry'),
    expedition(0xabbcd432,3),expedition(0xfe101012,1),expedition(82431,0,'endless')];
}
module.exports={rooms,carts,bosses,expeditions,controls,recordRoom,cartFrame,bossFrame};
