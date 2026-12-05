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
const allowed=[['pickaxe','rope','shield','barrel'],['torch','bucket']];
const available = starter.map((native,i)=>[native,...forms.filter(form=>allowed[i].includes(form.id))]);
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
      if(near[i]){direction(inputs[i],work.brake?0:work.direction);inputs[i].held=true;}
      else moveToPad(inputs[i],state.actors[i],pads[i],.10);
    }else if(i===work.striker){
      if(!near[i])moveToPad(inputs[i],state.actors[i],pads[i],.10);
      else {
        const request=tools[i].request;
        inputs[i].held=request==='hold';
        inputs[i].tap=request==='tap'||request==='release';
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
    const catcher=sample%2, prison={opener:catcher,catcher};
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
    const turn={x:start.direction,held:true,action:true}, other={...turn,x:-turn.x};
    for(const input of [{p1:turn},{p2:turn},{p1:turn,p2:other}]){
      holdFor(forge,1,input);
      assert.deepEqual(forge.view().work.hot,start.hot,'one grip or opposite grips must not rotate the plate');
    }
    assert(Math.abs(start.hot[0])<.1,'the glowing section should start on the unreachable midline');
    assert(forge.view().prompts.every(p=>!p.ready),'an unaligned section cannot be struck from a wheel');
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
    assert(Math.abs(aligned.work.hot[0])>.59,'the heated section must physically move into a wing');
    assert(!aligned.prompts[start.striker].ready,'the striker must leave the wheel and approach the strike mark');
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
          const [x,y]=view.work.hot, [tx,ty]=view.work.station;
          const delta=Math.atan2(ty,tx)-Math.atan2(y,x);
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
  holdFor(plinth,1,{p1:{x:-1}});
  holdFor(plinth,1.5,{p1:{y:-1}});
  const left=plinth.view().state.actors[0];
  assert(left.x<-4.40&&left.y>-1.87&&left.y<-1.45,'1P must stop at the anvil fixture plinth outside the bench');
}

function testForgeArriveHolding(){
  for(const [seat,pool] of available.entries())for(const form of pool){
    const pair=starter.map((base,i)=>i===seat?form:base);
    const forge=[1,...seeds].map(seed=>world.HellDemoB.create(1,pair,seed)).find(game=>game.view().work.striker===seat);
    assert(forge,'the test needs an opening turn for '+form.id);
    const held=[false,false], key=gameKeys[seat];
    for(let n=0;n<420&&forge.view().state.phase==='turn';n++)forge.tick(dt,forgeInputs(forge.view(),held));
    assert(forge.view().state.phase==='strike'&&held[seat],'the striker must start walking with the key still held');
    for(let n=0;n<120&&!forge.view().near[seat];n++){
      const view=forge.view(),input={held:true};
      moveToPad(input,view.state.actors[seat],view.pads[seat],.10);
      forge.tick(dt,{[key]:input});
    }
    assert(forge.view().near[seat],form.id+' never reached the ring');
    for(let n=0;n<120&&!forge.progress();n++){
      const view=forge.view(), request=view.tools[seat].request;
      if(form.id==='bucket'&&view.work.filled&&held[seat]){
        assert.match(view.prompts[seat].key,/놓고 다시/);
        forge.tick(dt);
        held[seat]=false;
      }else if(form.id==='bucket'&&view.work.filled&&!held[seat]){
        forge.tick(dt,{[key]:{held:true,action:true}});
        held[seat]=true;
      }else{
        const hold=request!=='letGo'&&held[seat];
        forge.tick(dt,{[key]:{held:hold}});
        held[seat]=hold;
      }
    }
    assert.equal(forge.progress(),1/3,form.id+' must strike after arriving with the rotation key held');
  }
}

function testForgeShape(){
  const forge=world.HellDemoB.create(1,starter,0x83a17), held=[false,false];
  const shape=()=>forge.view().work.shape;
  const step=()=>forge.tick(dt,forgeInputs(forge.view(),held));
  for(let n=0;n<420&&forge.view().state.phase==='turn';n++)step();
  const striker=forge.view().work.striker, key=gameKeys[striker], partner=gameKeys[1-striker];
  const before=shape();
  forge.tick(dt,{[partner]:{action:true}});
  assert.equal(forge.view().state.swing,null,'the wrong player may not strike a marked segment');
  forge.tick(dt,{[key]:{action:true}});
  assert(!forge.view().state.swing.impact,'even a missed swing must wind up before impact');
  holdFor(forge,.32,{});
  assert(shape().warp>before.warp&&shape().drawn===before.drawn,'a miss must visibly warp the stock without drawing the blade');
  const afterMiss=shape();
  const angle=forge.view().work.plateAngle;
  holdFor(forge,5.6,{});
  assert.equal(forge.view().work.plateAngle,angle,'reheating must not rotate the plate');
  assert(shape().warp>afterMiss.warp&&shape().drawn===before.drawn,'cooling must add distortion without erasing progress');
  const strikers=new Set();
  let result;
  for(let n=0;n<60/dt&&!result;n++){
    const view=forge.view(), before=shape(), flash=view.state.flash;
    result=step();
    if(shape().drawn>before.drawn){
      assert(forge.view().state.swing.impact&&forge.view().state.swing.hit,'a hit must land before the blade takes shape');
      assert.equal(shape().warp,before.warp,'a good strike must not add warp');
      strikers.add(view.work.striker);
    }
    if(flash&&!forge.view().state.flash)
      assert.equal(forge.view().work.plateAngle,view.work.plateAngle,'heating the next segment must preserve plate orientation');
  }
  assert.equal(result,'win','the forge must be winnable even after a miss and cooldown');
  assert.equal(shape().drawn,1,'three strikes must draw a finished sword');
  assert.equal(strikers.size,2,'both players must land a strike');
}

testForgeCooperation();
const brakeReactionSeconds=testForgeBrakeReaction();
testForgeBlockedZones();
testForgeArriveHolding();
testForgeShape();
for(const stage of stages){
  assert.deepEqual([...modes[stage]].sort(),stage===1?[0]:[0,1,2],'room rule coverage '+stage);
  available.forEach((pool,i)=>pool.forEach(form=>assert(covered.has(stage+':'+i+':'+form.id),'Missing form activation: '+form.id)));
}
available.flat().forEach(form=>assert(ghostWinners.has(form.id),form.id+' must catch the key ghost'));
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
  forgeCooperation:true,brakeReactionSeconds,forgeBlockedZones:true,forgeArriveHolding:true,forgeShape:true,longestSeconds:longest}));
}
