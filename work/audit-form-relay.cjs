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
const allowed=[['pickaxe','rope','hammer','shield','barrel'],['lantern','crystal','torch','bucket','key','bellows']];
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
  const [, [tx,ty]]=world.HellDemoB.forgePath([actor.x,actor.y],pad,actor.anvilSide);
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
      if(state.phase==='turn'&&!view.work.brake&&near.every(Boolean))direction(inputs[i],view.work.direction);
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
const handleColumns=[new Set(),new Set()];
let cleared = 0;
for(const [index,left] of available[0].entries())for(const right of available[1]){
  if(left.id===right.id)continue;
  for(const seed of seeds)for(const stage of stages){
    const pair=[left,right].map((form,i)=>({...form,level:(index+i)%4}));
    const game=world.HellDemoB.create(stage,pair,seed);
    assert.equal(game.progress(),0);
    const controls=[false,false];
    const fires=[false,false];
    let result, oldProgress=0, strikeStock=-1, lastRings;
    const prison={};
    let frame=0;
    for(;frame<game.duration/dt&&!result;frame++){
      const view=game.view();
      modes[stage].add(view.mode);
      assert.equal(view.tools.length,2);
      assert.equal(view.tools[0].id,left.id);
      assert.equal(view.tools[1].id,right.id);
      view.tools.forEach((tool,i)=>{fires[i]||=tool.fired>0;});
      if(stage===1&&!view.state.flash){
        if(view.state.phase==='turn')view.pads.forEach(([x],i)=>handleColumns[i].add(x));
        else{
          if(lastRings&&strikeStock!==view.state.complete){
            view.pads.forEach((ring,i)=>assert.notDeepEqual(ring,lastRings[i],
              'a new stock must not direct a player back to the previous final circle'));
          }
          strikeStock=view.state.complete;
          lastRings=view.pads;
        }
      }
      result=game.tick(dt,stage===2?prisonInputs(view,prison):forgeInputs(view,controls));
      const progress=game.progress();
      assert(progress>=oldProgress&&progress<=1);
      oldProgress=progress;
    }
    const caseName=['광산','대장간','지하 감옥'][stage]+' '+left.id+' + '+right.id+' seed '+seed;
    assert.equal(result,'win',caseName+' did not clear using its public tool prompts');
    assert.equal(game.progress(),1,caseName);
    const final=game.view();
    if(stage===2)assert.deepEqual(Array.from(final.state.keys,k=>k.id),['seal','chain','warden'],caseName);
    final.tools.forEach((tool,i)=>{
      if(fires[i]||tool.fired>0)covered.add(stage+':'+i+':'+tool.id);
      assert(fires[i]||tool.fired>0,caseName+' never activated '+tool.id);
    });
    longest[stage-1]=Math.max(longest[stage-1],frame*dt);
    cleared++;
  }
}
assert(handleColumns.every(columns=>columns.size>1),'both handle guides must lead to more than one room column');
function testForgeBlockedZones(){
  const rig=forgeRig('sword');
  rig.align();
  const {forge}=rig;
  forge.view().state.actors.forEach((a,i)=>{[a.x,a.y]=[i?3:-3,0];});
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

function testForgeReturnToHandle(){
  const forge=world.HellDemoB.create(1,['sword','rope'],seeds[0]);
  const view=forge.view(), actor=view.state.actors[1], handle=view.pads[1];
  [actor.x,actor.y]=[-2.18,-.67];
  const radius=world.HellDemoB.forgeLayout.centerRadius;
  assert(world.HellDemoB.forgePath([actor.x,actor.y],handle).length>2,
    'the arrow to the opposite handle must show a detour');
  for(let n=0;n<Math.ceil(1.8/dt)&&!forge.view().near[1];n++){
    const path=world.HellDemoB.forgePath([actor.x,actor.y],handle,actor.anvilSide);
    for(let i=1;i<path.length;i++){
      const [x,y]=path[i-1], [u,v]=path[i], dx=u-x,dy=v-y;
      const t=Math.min(1,Math.max(0,-(x*dx+y*dy)/(dx*dx+dy*dy)));
      assert(Math.hypot(x+dx*t,y+dy*t)>=radius-1e-8,'the floor guide must never cross the anvil');
    }
    const p2={};
    const targetY=actor.x>1.5?handle[1]:0, dy=targetY-actor.y;
    direction(p2,1,Math.abs(dy)>.20?Math.sign(dy):0);
    forge.tick(dt,{p2});
  }
  assert(forge.view().near[1],'2P must reach the handle promptly despite steering back toward its center line');
}

function testForgeArriveHolding(){
  for(const [seat,pool] of available.entries())for(const form of pool){
    const pair=starter.map((base,i)=>i===seat?form:base);
    const rig=forgeRig(...pair);
    rig.align();
    const {forge}=rig;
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
  const solve=(v,desired)=>forgeInputs(v,held,desired);
  const align=()=>until(v=>v.state.phase==='strike'&&!v.state.flash,solve);
  function move(){
    align();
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
  return {forge,step,solve,until,align,move,wait,tap,sounds};
}

function testJointAlignment(){
  const r=forgeRig('sword');
  const start=r.forge.view(), dir=start.work.direction;
  const p1={x:dir}, p2={x:dir};
  assert.equal(r.wait(36,{p1}).state.angle,start.state.angle,'one handle cannot rotate the plate');
  assert.equal(r.wait(36,{p1,p2:{x:-dir}}).state.angle,start.state.angle,'opposite inputs cannot rotate the plate');
  const aimed=r.until(v=>v.work.brake,()=>({p1,p2}));
  assert.notEqual(aimed.state.angle,0,'matched keys must turn the stock toward the new station');
  assert.equal(r.wait(24,{p1}).state.phase,'turn','one held handle must prevent alignment from locking');
  const aligned=r.until(v=>v.state.phase==='strike',()=>({}));
  assert(aligned.work.plateMarks.every((a,i)=>Math.abs(a-aligned.work.marks[i])<=aligned.work.tolerance),
    'releasing both handles must unlock the aligned strike spots');
  r.until(v=>v.state.complete===1,r.solve);
  r.until(v=>v.state.phase==='turn',()=>({}));
  const next=r.forge.view();
  next.pads.forEach((pad,i)=>assert.notDeepEqual(pad,start.pads[i],'every alignment must guide each player to a new handle'));
  r.align();
}

function testForgeLateRelease(){
  const r=forgeRig('sword'), direction=r.forge.view().work.direction;
  const forward={p1:{x:direction},p2:{x:direction}};
  r.until(v=>v.work.brake,()=>forward);
  r.wait(Math.ceil(.95/dt),forward);
  const missed=r.wait(Math.ceil(.5/dt));
  assert.equal(missed.state.phase,'turn','a late first release must miss the mark');
  assert.equal(missed.work.direction,-direction,'the prompts must point back to the missed mark');
  const back={p1:{x:-direction},p2:{x:-direction}};
  r.until(v=>v.work.brake,()=>back);
  const retry=r.wait(Math.ceil(1.10/dt),back);
  assert(retry.work.brake&&retry.state.phase==='turn','a slow correction must catch the mark without auto-locking');
  r.until(v=>v.state.phase==='strike',()=>({}));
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
  rhythm.until(v=>!v.work.beatReady&&v.work.beat<.75,()=>({}));
  const weak=rhythm.tap(0,1).work.progress;
  rhythm.wait(26);
  rhythm.until(v=>v.work.beatReady,()=>({}));
  const strong=rhythm.tap(0,1).work.progress;
  assert(strong.every((p,i)=>p-weak[i]>weak[i]),'hammer and key must earn more for on-beat hits');
  assert(rhythm.sounds.includes('rhythmHit'));

  for(const [tool,shouldHit] of [['sword',false],['rope',true]]){
    const reach=forgeRig(tool);
    reach.align();
    reach.until(v=>{
      const a=v.state.actors[0],[x,y]=v.work.stations[0],gap=Math.hypot(a.x-x,a.y-y);
      return gap>.76&&gap<1.08;
    },v=>{const p={};moveToPad(p,v.state.actors[0],v.work.stations[0],.06);return {p1:p};});
    assert.equal(reach.tap(0).work.progress[0]>0,shouldHit,'rope must reach a target outside sword range');
  }
}

function testStrikeRingRelocation(){
  const r=forgeRig('sword');
  r.move();
  for(const [i,key] of gameKeys.entries()){
    let held=false;
    const strike=()=>{held=!held;return {[key]:{held,action:held}};};
    const shifted=r.until(v=>!v.near[i],strike);
    const earned=shifted.work.progress[i];
    assert(earned>0&&earned<1,'a player must get a new target before finishing their share');
    assert(shifted.near[1-i],'the other player should not have to move yet');
    for(let n=0;n<42;n++)r.step(strike());
    assert.equal(r.forge.view().work.progress[i],earned,'striking at the former ring must not contribute');
    r.move();
    assert(r.tap(i).work.progress[i]>earned,'striking on the new ring must pick up where the player left off');
    if(i===0){
      r.until(v=>v.work.progress[0]===1,strike);
      assert.equal(r.forge.view().work.progress[1],0,'one player cannot do their partner’s first ring');
      assert.equal(r.forge.progress(),0,'one player cannot complete a batch, even while supporting');
    }
  }
  r.until(v=>v.state.complete===1,r.solve);
}

function testForgeTimeout(){
  const game=world.HellDemoB.create(1,starter,seeds[0]);
  for(let second=1;second<60;second++)assert.equal(game.tick(1,{}),undefined);
  assert.equal(game.tick(1.01,{}),'lose','neglected forge must finish through a natural timeout');
}

function testBossForge(){
  const game=world.HellDemoB.create(3,starter,seeds[0]), held=[false,false];
  const striking=new Set();
  for(let frame=0;frame<90/dt;frame++){
    const battle=game.view(),forge=battle.sectors[1];
    if(forge.cleared){
      assert.equal(striking.size,2,'boss forge must seal with two aligned strike rounds');
      return;
    }
    if(forge.state.phase==='strike')striking.add(forge.state.complete-Number(!!forge.state.flash));
    game.tick(dt,battle.stage===1&&battle.phase==='active'?forgeInputs(forge,held):{});
    if(battle.stage!==1||battle.phase!=='active')held.fill(false);
  }
  assert.fail('forge did not seal during a real rotating boss trial');
}

testForgeBlockedZones();
testForgeReturnToHandle();
testJointAlignment();
testForgeLateRelease();
testForgeArriveHolding();
testStrikeRingRelocation();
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
  pairs:available[0].length*available[1].length,simultaneousForge:true,forgeMovingRings:true,forgeOpenFloor:true,forgeArriveHolding:true,longestSeconds:longest}));
}
