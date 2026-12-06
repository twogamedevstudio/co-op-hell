const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const {prisonInputs}=require('./audit-prison-keys.cjs');

const world = {};
const sandbox = vm.createContext({window:world});
for (const module of ['demo-campaign','demo-form-tools','demo-b']) {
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
  const dx = pad[0]-actor.x, dy = pad[1]-actor.y;
  direction(input,Math.abs(dx)>deadZone?Math.sign(dx):0,Math.abs(dy)>deadZone?Math.sign(dy):0);
}

function forgeIntents(view) {
  const {state,tools,pads,near,work} = view;
  const inputs = [{},{}];
  for(let i=0;i<2;i++){
    if(state.flash||state.complete>=view.needed)continue;
    if(state.phase==='turn'){
      if(near[i])direction(inputs[i],work.brake?0:work.direction);
      else moveToPad(inputs[i],state.actors[i],pads[i],.10);
    }else{
      if(!near[i])moveToPad(inputs[i],state.actors[i],pads[i],.10);
      else if(work.progress[i]<1){
        const request=tools[i].request;
        inputs[i].held=request==='hold';
        inputs[i].tap=request==='tap'&&(work.modes[i]!=='beat'||work.beatReady);
      }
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
const covered = new Set(), ghostWinners=new Set(), modes = [new Set(),new Set(),new Set()];
const seeds = [0x83a17,20261204,0x71359ed];
const stages=[1,2], longest=[0,0];
let cleared = 0;
for(const [index,left] of available[0].entries())for(const right of available[1]){
  if(left.id===right.id)continue;
  for(const [sample,seed] of seeds.entries())for(const stage of stages){
    const pair=[left,right].map((form,i)=>({...form,level:(index+i)%4}));
    const game=world.HellDemoB.create(stage,pair,seed);
    assert.equal(game.progress(),0);
    const controls=[false,false];
    const fires=[false,false];
    let result, oldProgress=0;
    const prison={solo:sample===0};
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
      if(stage===2&&view.mode===0&&progress>oldProgress)
        ghostWinners.add(pair[game.view().state.carrier].id);
      assert(progress>=oldProgress&&progress<=1);
      oldProgress=progress;
    }
    const caseName=['광산','대장간','지하 감옥'][stage]+' '+left.id+' + '+right.id+' seed '+seed;
    assert.equal(result,'win',caseName+' did not clear using its public tool prompts');
    assert.equal(game.progress(),1,caseName);
    const final=game.view();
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

function testForgeCooperation(){
  for(const seed of seeds){
    const forge=world.HellDemoB.create(1,starter,seed), start=forge.view().work;
    const turn={x:start.direction}, other={x:-turn.x};
    for(const input of [{p1:turn},{p2:turn},{p1:turn,p2:other}]){
      holdFor(forge,1,input);
      assert.deepEqual(forge.view().work.hot,start.hot,'one grip or opposite grips must not rotate the plate');
    }
    assert(!start.alignment,'a fresh plate must need a cooperative turn');
    assert(forge.view().prompts.every(p=>!p.ready),'an unaligned section cannot be struck from a wheel');
    forge.tick(dt,{p1:turn,p2:turn});
    assert.notEqual(forge.view().work.plateAngle,start.plateAngle,'matching directions alone must rotate the forge');
    let passedMark=false;
    for(let step=0;step<240;step++){
      forge.tick(dt,{p1:turn,p2:turn});
      passedMark||=forge.view().work.alignment;
    }
    assert(passedMark&&forge.view().state.phase==='turn','holding both directions must carry the plate past the mark, not auto-stop');
    if(forge.view().work.alignment)holdFor(forge,.45,{p1:turn,p2:turn});
    const held=[true,true];
    for(let step=0;step<420&&forge.view().state.phase==='turn';step++)
      forge.tick(dt,forgeInputs(forge.view(),held));
    const aligned=forge.view();
    assert.equal(aligned.state.phase,'strike','two matching grips must bring the section within reach');
    assert(Math.abs(aligned.work.hot[0])<.59,'both wings must be able to strike the same heated segment');
    assert(aligned.pads[0][0]<0&&aligned.pads[1][0]===-aligned.pads[0][0]&&aligned.pads[1][1]===aligned.pads[0][1]);
    assert(aligned.prompts.every(p=>!p.ready),'both starter tools must approach their own strike pads');
  }
}

function testForgeBrakeReaction(){
  let longest=0;
  for(let sample=0;sample<=60;sample++){
    const forge=world.HellDemoB.create(1,starter,Math.imul(sample+1,0x9e3779b1)>>>0);
    const held=[false,false], deliberateOvershoot=sample===60;
    let result, directionChosen=0, releaseAt=null, missedStops=0, frame=0;
    for(;frame<forge.duration/dt&&!result;frame++){
      const view=forge.view(), desired=forgeIntents(view);
      if(view.state.phase==='turn'&&!view.state.flash&&view.near.every(Boolean)){
        if(releaseAt!==null&&frame>=releaseAt&&view.state.turn.every(x=>!x)&&!view.state.spin){
          missedStops++;
          directionChosen=0;
          releaseAt=null;
        }
        if(!directionChosen){
          const [x,y]=view.work.hot,delta=view.work.goal-Math.atan2(y,x);
          directionChosen=Math.sign(Math.sin(delta))||1;
        }
        if(releaseAt===null&&view.prompts.every(p=>p.key.endsWith('놓기')))
          releaseAt=frame+Math.ceil((deliberateOvershoot&&!missedStops?1.40:.50)/dt);
        for(const [i,key] of gameKeys.entries()){
          const partnerLead=i&&sample%2&&releaseAt!==null?4:0;
          direction(desired[key],releaseAt!==null&&frame>=releaseAt-partnerLead?0:directionChosen);
        }
      }else{
        directionChosen=0;
        releaseAt=null;
      }
      result=forge.tick(dt,forgeInputs(view,held,desired));
    }
    assert.equal(result,'win',`pair ${sample+1} did not clear when reacting to the brake HUD after 0.5s`);
    if(deliberateOvershoot)assert(missedStops>0,'the recovery run must actually overshoot');
    else assert.equal(missedStops,0,`pair ${sample+1} overshot despite releasing within 0.5s`);
    longest=Math.max(longest,frame*dt);
  }
  return +longest.toFixed(2);
}

function testForgeBlockedZones(){
  const forge=world.HellDemoB.create(1,starter,0x83a17);
  const inward={p1:{x:1},p2:{x:-1}};
  holdFor(forge,.16,{p1:{y:1},p2:{y:1}});
  holdFor(forge,1,inward);
  forge.view().state.actors.forEach(({x,y},i)=>{
    assert(Math.hypot(x,y)>1.80&&Math.abs(x)<2,'player '+(i+1)+' must walk up to but not into the anvil');
  });
  for(const y of [1,-1]){
    holdFor(forge,2,{p1:{y},p2:{y}});
    holdFor(forge,2,inward);
    const [left,right]=forge.view().state.actors;
    assert(left.x<-.5&&right.x>.5,'neither player may cross to the other wing around either end');
  }
  const props=world.HellDemoB.create(1,starter,0x83a17);
  holdFor(props,1.5,{p1:{y:-1},p2:{y:-1}});
  assert(props.view().state.actors.every(a=>a.y>-2.25&&a.y<-1.97),'both players must reach, but not enter, the back workbench');
  const plinth=world.HellDemoB.create(1,starter,0x83a17);
  holdFor(plinth,.16,{p1:{y:1}});
  holdFor(plinth,1,{p1:{x:-1}});
  holdFor(plinth,1.5,{p1:{y:-1}});
  const left=plinth.view().state.actors[0];
  assert(left.x<-4.40&&left.y>-1.87&&left.y<-1.45,'1P must stop at the anvil fixture plinth outside the bench');
}

function testForgeArriveHolding(){
  for(const [seat,pool] of available.entries())for(const form of pool){
    const pair=starter.map((base,i)=>i===seat?form:base);
    const forge=world.HellDemoB.create(1,pair,seeds[0]);
    const held=[false,false], key=gameKeys[seat];
    for(let n=0;n<420&&forge.view().state.phase==='turn';n++){
      const v=forge.view(),desired=forgeIntents(v);
      desired[key].held=true;
      forge.tick(dt,forgeInputs(v,held,desired));
    }
    assert(forge.view().state.phase==='strike'&&held[seat],'the striker must start walking with the key still held');
    for(let n=0;n<120&&!forge.view().near[seat];n++){
      const view=forge.view(),input={held:true};
      moveToPad(input,view.state.actors[seat],view.pads[seat],.10);
      forge.tick(dt,{[key]:input});
    }
    assert(forge.view().near[seat],form.id+' never reached the ring');
    for(let n=0;n<120&&!forge.view().work.progress[seat];n++){
      const view=forge.view(), request=view.tools[seat].request;
      const hold=request!=='letGo'&&held[seat];
      forge.tick(dt,{[key]:{held:hold}});
      held[seat]=hold;
    }
    assert(forge.view().work.progress[seat]>0,form.id+' must contribute after arriving with the rotation key held');
  }
}

function testForgeShape(){
  const forge=world.HellDemoB.create(1,starter,0x83a17), held=[false,false];
  const shape=()=>forge.view().work.shape;
  const step=()=>forge.tick(dt,forgeInputs(forge.view(),held));
  for(let n=0;n<420&&forge.view().state.phase==='turn';n++)step();
  const before=shape();
  forge.tick(dt,{p1:{action:true},p2:{action:true}});
  assert(forge.view().state.swings.every(s=>s&&!s.impact),'each missed swing must wind up independently');
  holdFor(forge,.32,{});
  assert(shape().warp>before.warp&&shape().drawn===before.drawn,'a miss must visibly warp the stock without drawing the blade');
  const afterMiss=shape();
  const angle=forge.view().work.plateAngle;
  holdFor(forge,5.6,{});
  assert.equal(forge.view().work.plateAngle,angle,'reheating must not rotate the plate');
  assert(shape().warp>afterMiss.warp&&shape().drawn===before.drawn,'cooling must add distortion without erasing progress');
  let result;
  for(let n=0;n<60/dt&&!result;n++){
    const view=forge.view(), before=shape(), flash=view.state.flash;
    result=step();
    if(shape().drawn>before.drawn){
      assert(forge.view().state.swing.impact&&forge.view().state.swing.hit,'a hit must land before the blade takes shape');
      assert.equal(shape().warp,before.warp,'a good strike must not add warp');
    }
    if(flash&&!forge.view().state.flash)
      assert.equal(forge.view().work.plateAngle,view.work.plateAngle,'heating the next segment must preserve plate orientation');
  }
  assert.equal(result,'win','the forge must be winnable even after a miss and cooldown');
  assert.equal(shape().drawn,1,'three strikes must draw a finished sword');
}

function forgeRig(left,right='wand'){
  const forge=world.HellDemoB.create(1,[left,right],seeds[0]),held=[false,false],sounds=[];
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
  until(v=>v.state.phase==='strike',solve);
  function move(distances=[.35,.35]){
    const inRange=(v,i)=>Math.hypot(v.state.actors[i].x-v.pads[i][0],v.state.actors[i].y-v.pads[i][1])<=distances[i];
    return until(v=>gameKeys.every((_,i)=>inRange(v,i)),v=>Object.fromEntries(gameKeys.map((k,i)=>{
      const p={};if(!inRange(v,i))moveToPad(p,v.state.actors[i],v.pads[i],.08);return [k,p];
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
  function miss(i){
    tap(i);
    return until(v=>v.state.swings[i]?.impact,()=>({}));
  }
  return {forge,step,solve,until,move,wait,tap,miss,sounds};
}

function testSimultaneousMash(){
  const r=forgeRig('sword'),v=r.move();
  assert(v.work.simultaneous&&v.prompts.every(p=>p.ready));
  for(const [i,role] of r.forge.briefRoles.entries()){
    assert(role.includes(v.tools[i].name)&&r.forge.cues()[i].includes(v.tools[i].name));
  }
  const separate=forgeRig('sword');separate.move();separate.tap(0);separate.wait(18);separate.tap(1);
  const soloist=forgeRig('sword');soloist.move();
  for(let n=0;n<14;n++)soloist.tap(0);
  assert.equal(soloist.forge.progress(),0,'repeated strikes by one player must not forge a section alone');
  soloist.tap(1);
  assert.equal(soloist.forge.progress(),1/3,'a real partner strike must finish the assisted section');
  const first=r.step({p1:{action:true,held:true},p2:{action:true,held:true}});
  assert.deepEqual({...first.combo},{kind:'sync',pulse:1});
  assert(first.work.progress.every((amount,i)=>amount>separate.forge.view().work.progress[i]),
    'striking in unison must fill both shares faster than the same strikes apart');
  assert(r.sounds.includes('coopCombo'));
  r.step({});
  for(let i=0;i<4;i++)r.tap(0);
  const beforeHelp=r.forge.view().work.progress;
  assert.equal(beforeHelp[0],1);
  const help=r.tap(0).work;
  assert.equal(help.progress[0],1);assert(help.progress[1]>beforeHelp[1]);
  assert.equal(r.forge.progress(),0,'one full share cannot finish the segment');
  for(let i=0;i<5&&!r.forge.progress();i++)r.tap(1);
  assert.equal(r.forge.progress(),1/3);assert.equal(r.forge.view().work.total,1);
}

function testFormStrikes(){
  const both={p1:{held:true},p2:{held:true}};
  const charge=forgeRig('pickaxe','crystal');
  charge.miss(0);charge.move();
  charge.wait(12,both);assert.equal(charge.step({}).work.total,0,'short chops and resonance must both fizzle');
  charge.wait(15,both);
  const chop=charge.step({}).work;
  assert(chop.progress.every(p=>p>=.5),'a quarter-second release must work for both charged forms');assert.equal(chop.shape.warp,0);
  charge.wait(15,both);assert.equal(charge.step({}).state.complete,1);
  assert(charge.sounds.includes('rockBreak')&&charge.sounds.includes('formCrystal'));

  const rhythm=forgeRig('hammer','key');rhythm.move();
  rhythm.until(v=>!v.work.beatReady,()=>({}));
  const weak=rhythm.tap(0,1).work;
  assert.deepEqual([...weak.progress],[.25,0]);assert(weak.shape.warp>0,'a mistimed lock must dent the plate');
  rhythm.until(v=>v.work.beatReady,()=>({}));
  const gold=rhythm.tap(0,1).work.progress;
  assert(gold[0]>=weak.progress[0]+.5&&gold[1]>=.5,'gold doubles a hammer slam and locks the key share');
  rhythm.until(v=>!v.work.beatReady,()=>({}));rhythm.until(v=>v.work.beatReady,()=>({}));
  assert.equal(rhythm.tap(0,1).state.complete,1);
  for(const sound of ['rhythmHit','formHammer','formKey'])assert(rhythm.sounds.includes(sound));

  const roll=forgeRig('cart','bucket');roll.miss(1);roll.miss(1);
  const mid=roll.move([1.13,.35]),a=mid.state.actors[0],start=[a.x,a.y];
  assert(mid.near.every(Boolean));
  const quench=roll.tap(0,1).work;
  assert.equal(quench.progress[0],0,'a roll cannot count before impact');
  assert.equal(quench.shape.warp,0);assert.equal(quench.progress[1],.5,'one splash must quench and score');assert(roll.sounds.includes('quenchSteam'));
  roll.wait(6);assert(Math.hypot(a.x-start[0],a.y-start[1])>.35&&a.motion==='roll','the roll must close the gap without steering');
  assert.equal(roll.until(v=>v.work.progress[0]>0,()=>({})).work.progress[0],.5);
  roll.tap(0,1);
  roll.until(v=>v.state.complete===1,()=>({}));

  const whip=forgeRig('chain'),plain=forgeRig('sword');
  assert(!plain.move([1.75,Infinity]).near[0]&&whip.move([1.75,Infinity]).near[0]);
  assert.equal(whip.tap(0).work.progress[0],.2,'a distant whip must score on a mash, without charging');
  for(const r of [whip,plain]){
    r.until(v=>v.state.complete===1,r.solve);
    r.until(v=>!v.state.flash&&v.work.wheelsNear.every(Boolean),r.solve);
    r.wait(60,{p1:{x:1,held:true},p2:{x:1,held:true}});
    assert.deepEqual([...r.forge.view().crank],[1,1]);
  }
  assert(whip.forge.view().state.spin>plain.forge.view().state.spin,'a whip must gear up the next turn');

  const torch=forgeRig('sword','torch');torch.move();
  const cooling=torch.wait(30).work.hotLeft,heated=torch.wait(12,{p2:both.p2}).work;
  assert(heated.hotLeft>cooling&&heated.progress[1]>0);
  const sustained=torch.wait(8,{p2:both.p2}).work;
  assert(sustained.hotLeft>heated.hotLeft&&sustained.progress[1]>heated.progress[1],'keeping the flame lit must reheat and forge without more presses');

  const shield=forgeRig('anvil');shield.miss(0);shield.move();
  const hot=shield.until(v=>v.work.hotLeft<.11,()=>({})).work.hotLeft;
  const pressing=shield.wait(30,{p1:both.p1}).work;
  assert(pressing.progress[0]>.45&&pressing.progress[0]<.5,'shield pressure must fill the gauge continuously');
  const flat=shield.wait(34,{p1:both.p1}).work;
  assert.equal(flat.hotLeft,hot);assert.equal(flat.shape.warp,0);assert.equal(flat.progress[0],1);

  const beam=forgeRig('sword','lantern');beam.move();
  const solo=beam.tap(0).work.progress[0];
  const focused=beam.step({p1:{action:true,held:true},p2:both.p2}).work;
  assert(focused.progress[0]-solo>solo*1.5,'a beam and strike together must earn focus and a sync bonus');
  assert(focused.progress[1]>0&&beam.sounds.includes('lanternBeam'));
  assert.equal(beam.wait(63,{p2:both.p2}).work.progress[1],1);
  const channels=forgeRig('shield','torch');channels.move();
  const alone=channels.wait(12,{p1:both.p1}).work.progress[0];
  const joined=channels.wait(12,both);
  assert.equal(joined.combo.kind,'sync');
  assert(joined.work.progress[0]-alone>alone,'overlapping channels must sustain the shared bonus');
}

testForgeCooperation();
const brakeReactionSeconds=testForgeBrakeReaction();
testForgeBlockedZones();
testForgeArriveHolding();
testForgeShape();
testFormStrikes();
testSimultaneousMash();
for(const stage of stages){
  assert.deepEqual([...modes[stage]].sort(),stage===1?[0]:[0,1,2],'room rule coverage '+stage);
  available.forEach((pool,i)=>pool.forEach(form=>assert(covered.has(stage+':'+i+':'+form.id),'Missing form activation: '+form.id)));
}
available[0].forEach(form=>assert(ghostWinners.has(form.id),form.id+' must catch the key ghost'));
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
  pairs:available[0].length*available[1].length,simultaneousForge:true,brakeReactionSeconds,forgeBlockedZones:true,forgeArriveHolding:true,forgeShape:true,longestSeconds:longest}));
}
