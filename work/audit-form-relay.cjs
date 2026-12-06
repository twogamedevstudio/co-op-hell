const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const {prisonInputs}=require('./audit-prison-keys.cjs');

const world = {};
const sandbox = vm.createContext({window:world});
for (const module of ['demo-transform-3d','witch-dialogue','demo-campaign','demo-form-tools','cart-crossfire','runaway-cart','demo-b']) {
  const source = path.join(__dirname,'hellsite','src',module+'.js');
  vm.runInContext(fs.readFileSync(source,'utf8'),sandbox,{filename:source});
}

const {props} = world.HellDemoCampaign;
const gameKeys = ['p1','p2'];
const starter = [{id:'sword',role:'1P'},{id:'wand',role:'2P'}];
const forms = props.flat();
const allowed=[['pickaxe','rope','hammer','shield','barrel'],['lantern','crystal','torch','bucket','key']];
const available=starter.map((native,i)=>[native,...allowed[i].map(id=>forms.find(f=>f.id===id))]);
const dt = 1/60;

function direction(input, x=0, y=0) {
  const divisor = x&&y ? Math.SQRT2 : 1;
  input.x = x/divisor;
  input.y = y/divisor;
  input.left = x<0;
  input.right = x>0;
  input.up = y<0;
  input.down = y>0;
}

function moveToPad(input, actor, pad, deadZone) {
  const [, [tx,ty]]=world.HellDemoB.forgePath([actor.x,actor.y],pad);
  const dx = tx-actor.x, dy = ty-actor.y;
  direction(input,Math.abs(dx)>deadZone?Math.sign(dx):0,Math.abs(dy)>deadZone?Math.sign(dy):0);
}

function forgeIntents(view) {
  const {state,tools,pads,near} = view;
  const inputs = [{},{}];
  for(let i=0;i<2;i++){
    if(state.flash||state.complete>=view.needed)continue;
    if(!near[i]&&view.prompts[i]?.key)moveToPad(inputs[i],state.actors[i],pads[i],.10);
    if(near[i]){
      const request=tools[i].request;
      inputs[i].held=request==='hold';
      inputs[i].tap=request==='tap';
    }
  }
  return Object.fromEntries(inputs.map((input,i)=>[gameKeys[i],input]));
}

function forgeInputs(view,held,desired=forgeIntents(view)){
  for(const [i,key] of gameKeys.entries()){
    const input=desired[key], before=held[i];
    input.held=!!(input.held||input.tap&&!before);
    input.action=input.held&&!before;
    held[i]=input.held;
  }
  return desired;
}

module.exports={forgeIntents};
if(require.main===module){
const covered = new Set(), modes = [new Set(),new Set(),new Set()];
const seeds = [0x83a17,20261204,0x71359ed];
const stages=[1,2], longest=[0,0];
let cleared = 0;
for(const [index,left] of available[0].entries())for(const right of available[1]){
  if(left.id===right.id)continue;
  for(const seed of seeds)for(const stage of stages){
    const pair=[left,right].map((form,i)=>({...form,level:(index+i)%4}));
    const game=world.HellDemoB.create(stage,pair,seed);
    assert.equal(game.progress(),0);
    const controls=[false,false];
    const fires=[false,false];
    let result, oldProgress=0;
    const prison={};
    let frame=0;
    for(;frame<game.duration/dt&&!result;frame++){
      const view=game.view();
      modes[stage].add(view.mode);
      assert.equal(view.tools.length,2);
      assert.equal(view.tools[0].id,left.id);
      assert.equal(view.tools[1].id,right.id);
      view.tools.forEach((tool,i)=>{fires[i]||=tool.fired>0;});
      result=game.tick(dt,stage===2?prisonInputs(view,prison):forgeInputs(view,controls));
      const progress=game.progress();
      assert(progress>=oldProgress&&progress<=1);
      oldProgress=progress;
    }
    const caseName=['광산','대장간','지하 감옥'][stage]+' '+left.id+' + '+right.id+' seed '+seed;
    assert.equal(result,'win',caseName+' did not clear using its public tool prompts');
    assert.equal(game.progress(),1,caseName);
    const final=game.view();
    if(stage===2)assert.deepEqual(Array.from(final.state.keys,k=>k.id).sort(),['chain','seal','warden'],caseName);
    final.tools.forEach((tool,i)=>{
      if(fires[i]||tool.fired>0)covered.add(stage+':'+i+':'+tool.id);
      assert(fires[i]||tool.fired>0,caseName+' never activated '+tool.id);
    });
    longest[stage-1]=Math.max(longest[stage-1],frame*dt);
    cleared++;
  }
}
function holdFor(game,seconds,inputs){
  for(let i=0;i<Math.ceil(seconds/dt);i++)game.tick(dt,inputs);
}

function testForgeBlockedZones(){
  const forge=world.HellDemoB.create(1,starter,0x83a17);
  const inward={p1:{x:1},p2:{x:-1}};
  const radius=world.HellDemoB.forgeLayout.centerRadius;
  let straight=true;
  for(let n=0;n<145;n++){
    forge.tick(dt,inward);
    for(const {x,y} of forge.view().state.actors){
      assert(Math.hypot(x,y)>=radius-1e-8,'a sliding actor cannot enter the anvil');
      straight&&=Math.abs(y)<.10;
    }
  }
  const [one,two]=forge.view().state.actors;
  assert(!straight&&one.x>1&&two.x<-1,'holding straight movement should slide both players around the anvil');
}

function testForgeArriveHolding(){
  for(const [seat,pool] of available.entries())for(const form of pool){
    const pair=starter.map((base,i)=>i===seat?form:base);
    const forge=world.HellDemoB.create(1,pair,seeds[0]);
    const held=[false,false], key=gameKeys[seat];
    forge.tick(dt,{[key]:{held:true,action:true}});
    held[seat]=true;
    for(let n=0;n<120&&forge.view().contexts[seat]!=='forgeHit';n++){
      const view=forge.view(),input={held:true};
      moveToPad(input,view.state.actors[seat],view.work.stations[seat],.10);
      forge.tick(dt,{[key]:input});
    }
    assert.equal(forge.view().contexts[seat],'forgeHit',form.id+' never reached the strike ring');
    for(let n=0;n<120&&!forge.view().work.progress[seat];n++){
      const view=forge.view(), request=view.tools[seat].request;
      const hold=request!=='letGo'&&held[seat];
      forge.tick(dt,{[key]:{held:hold}});
      held[seat]=hold;
    }
    assert(forge.view().work.progress[seat]>0,form.id+' must contribute after arriving with the action key held');
  }
}

function forgeRig(left,right='wand',seed=seeds[0]){
  const forge=world.HellDemoB.create(1,[left,right],seed),held=[false,false],sounds=[];
  let serial=0;
  function step(input){
    forge.tick(dt,input);
    const view=forge.view();
    for(const e of view.sfxEvents){assert(e.serial>serial);serial=e.serial;sounds.push(e.sound);}
    return view;
  }
  function until(test,drive,max=420){
    for(let n=0;n<max;n++){
      const v=forge.view();
      if(test(v))return v;
      step(drive(v));
    }
    assert.fail(left+'/'+right+' never reached the requested forge cue');
  }
  const solve=v=>forgeInputs(v,held);
  function move(){
    const inRange=(v,i)=>Math.hypot(v.state.actors[i].x-v.work.stations[i][0],v.state.actors[i].y-v.work.stations[i][1])<=.12;
    return until(v=>gameKeys.every((_,i)=>inRange(v,i)),v=>Object.fromEntries(gameKeys.map((k,i)=>{
      const p={};if(!inRange(v,i))moveToPad(p,v.state.actors[i],v.work.stations[i],.06);return [k,p];
    })));
  }
  function wait(n,input={}){
    for(let i=0;i<n;i++)step(input);
    return forge.view();
  }
  function tap(...seats){
    step(Object.fromEntries(seats.map(i=>[gameKeys[i],{held:true,action:true}])));
    return step({});
  }
  return {forge,step,solve,until,move,wait,tap,sounds};
}

function testSimultaneousMash(){
  const r=forgeRig('sword'),v=r.move();
  assert(v.work.simultaneous&&v.prompts.every(p=>p.ready));
  for(const [i,role] of r.forge.briefRoles.entries()){
    assert(role.includes(v.tools[i].name)&&r.forge.cues()[i].includes(v.tools[i].name));
  }
  const separate=forgeRig('sword');separate.move();separate.tap(0);separate.wait(18);separate.tap(1);
  const first=r.step({p1:{action:true,held:true},p2:{action:true,held:true}});
  assert.deepEqual({...first.combo},{kind:'sync',pulse:1});
  assert(first.work.progress.every((amount,i)=>amount>separate.forge.view().work.progress[i]),
    'striking in unison must fill both shares faster than the same strikes apart');
  assert(r.sounds.includes('coopCombo'));
}

function testFormStrikes(){
  const both={p1:{held:true},p2:{held:true}};
  const charge=forgeRig('pickaxe','crystal');
  charge.move();
  charge.wait(12,both);assert(charge.step({}).work.progress.every(p=>p===0),'short chops and resonance must both fizzle');
  charge.wait(16,both);
  const chop=charge.step({}).work;
  assert(chop.progress.every(p=>p>=.20),'a full charge must contribute a substantial strike for both forms');
  assert(charge.sounds.includes('rockBreak')&&charge.sounds.includes('formCrystal'));

  const channels=forgeRig('shield','torch');channels.move();
  const alone=channels.wait(12,{p1:both.p1}).work.progress[0];
  const joined=channels.wait(12,both);
  assert.equal(joined.combo.kind,'sync');
  assert(joined.work.progress[0]-alone>alone,'overlapping channels must sustain the shared bonus');

  const lamp=forgeRig('sword','lantern'), plain=forgeRig('sword','lantern');
  lamp.move();plain.move();
  const unlit=plain.tap(0).work.progress[0];
  const lit=lamp.step({p1:{held:true,action:true},p2:{held:true}}).work.progress[0];
  assert(lit>=1.5*unlit&&lamp.sounds.includes('lanternBeam'),'a lantern aimed from its ring must amplify the partner strike');

  const rhythm=forgeRig('hammer','key');
  rhythm.move();
  rhythm.until(v=>!v.work.beatReady,()=>({}));
  const weak=rhythm.tap(0,1).work.progress;
  rhythm.wait(26);
  rhythm.until(v=>v.work.beatReady,()=>({}));
  const strong=rhythm.tap(0,1).work.progress;
  assert(strong.every((p,i)=>p-weak[i]>weak[i]),'hammer and key must earn more for on-beat hits');
  assert(rhythm.sounds.includes('rhythmHit'));

  for(const [tool,shouldHit] of [['sword',false],['rope',true]]){
    const reach=forgeRig(tool);
    reach.until(v=>{
      const a=v.state.actors[0],[x,y]=v.work.stations[0],gap=Math.hypot(a.x-x,a.y-y);
      return gap>.76&&gap<1.08;
    },v=>{const p={};moveToPad(p,v.state.actors[0],v.work.stations[0],.06);return {p1:p};});
    assert.equal(reach.tap(0).work.progress[0]>0,shouldHit,'rope must reach a target outside sword range');
  }
}

function testForgeHeat(){
  const r=forgeRig('sword');
  const initial=r.forge.view().work.stations;
  assert.notDeepEqual(initial[0],initial[1],'each player must have a different strike target');
  r.move();
  const clean=r.tap(0).work.progress[0];
  r.until(v=>v.work.jobs.every(job=>job.overdue),()=>({}));
  const weak=r.tap(0).work.progress[0]-clean;
  assert(weak>0&&weak<clean,'neglect must weaken hits without locking them');
  r.wait(6/dt);
  assert.equal(r.forge.view().work.progress[0],clean+weak,'heat alerts cannot erase strike progress');
  r.until(v=>v.state.actors[0].y<-2.30,v=>{
    const p={};moveToPad(p,v.state.actors[0],v.work.jobs[1].pad,.08);return {p1:p};
  });
  r.tap(0);
  assert(r.forge.view().work.jobs[1].active,'Space cannot trigger the top water bucket');
  r.until(v=>v.work.jobs[1].served>0,r.solve);
  const water=r.forge.view(), p2=water.state.actors[1];
  assert(p2.y>water.work.jobs[1].target[2]+.40,'the bucket must be usable from range');
  r.until(v=>v.state.complete===1,r.solve,1200);
  assert(r.sounds.includes('quenchSteam')&&r.sounds.includes('formTorch'),'both heat jobs must have their own feedback');
  const moved=r.until(v=>!v.state.flash,()=>({})).work.stations;
  moved.forEach((pad,i)=>assert.notDeepEqual(pad,initial[i],'each player must get a new strike position after a batch'));

  const arrival=new Set(), orders=new Set(), responses=new Set();
  for(const seed of seeds){
    const run=forgeRig('sword','wand',seed);
    const first=run.until(v=>v.work.jobs.some(j=>j.active),()=>({}));
    arrival.add(first.state.elapsed.toFixed(2));
    orders.add(first.work.jobs.findIndex(j=>j.active));
    const served=run.until(v=>v.state.complete===v.needed,run.solve,60/dt).work.jobs;
    assert(served.every(j=>j.served>=3),'both seats should handle recurring heat while forging');
    responses.add(served.map(j=>j.served).join('/'));
  }
  assert(arrival.size===seeds.length&&orders.size===2,'different seeds must vary the timing and order of jobs');
  assert(responses.size>1,'batches must not force an identical number of heat responses');

  const solo=forgeRig('sword');
  solo.move();
  for(let n=0;n<48;n++){solo.tap(0);solo.wait(24);}
  const [one,two]=solo.forge.view().work.progress;
  assert(one===1&&two>.40&&two<1,'one player can support but cannot finish their partner’s strikes');
  assert.equal(solo.forge.progress(),0,'one player cannot complete a batch, even while supporting');
}

function testForgeTimeout(){
  const game=world.HellDemoB.create(1,starter,seeds[0]);
  for(let second=1;second<60;second++)assert.equal(game.tick(1,{}),undefined);
  assert.equal(game.tick(1.01,{}),'lose','neglected forge must finish through a natural timeout');
}

function testBossForge(){
  const game=world.HellDemoB.create(3,starter,seeds[0]), held=[false,false];
  for(let frame=0;frame<90/dt;frame++){
    const battle=game.view(),forge=battle.sectors[1];
    if(forge.cleared){
      assert(forge.work.jobs.every(j=>j.served>=2),'boss forge must run recurring heat through both batches');
      return;
    }
    game.tick(dt,battle.stage===1&&battle.phase==='active'?forgeInputs(forge,held):{});
    if(battle.stage!==1||battle.phase!=='active')held.fill(false);
  }
  assert.fail('forge did not seal during a real rotating boss trial');
}

testForgeBlockedZones();
testForgeArriveHolding();
testForgeHeat();
testFormStrikes();
testSimultaneousMash();
testForgeTimeout();
testBossForge();
for(const stage of stages){
  available.forEach((pool,i)=>pool.forEach(form=>assert(covered.has(stage+':'+i+':'+form.id),'Missing form activation: '+form.id)));
}
assert.deepEqual([...modes[1]],[0],'forge rule coverage');
for(const stage of stages){
  const native=world.HellDemoB.create(stage,starter,0x83a17);
  const position=(run,i)=>{
    const {x,y}=run.view().state.actors[i];
    return [x,y];
  };
  const first=position(native,0), second=position(native,1);
  for(let step=0;step<12;step++)native.tick(dt,{p1:{y:1},p2:{y:1}});
  const movedFirst=position(native,0), movedSecond=position(native,1);
  assert(movedFirst[0]===first[0]&&movedFirst[1]>first[1]);
  assert(movedSecond[0]===second[0]&&movedSecond[1]>second[1]);

}
console.log(JSON.stringify({cleared,formUses:covered.size,roomModes:stages.map(stage=>[...modes[stage]].sort()),
  pairs:available[0].length*available[1].length,simultaneousForge:true,forgeHeat:true,forgeOpenFloor:true,forgeArriveHolding:true,longestSeconds:longest}));
}
