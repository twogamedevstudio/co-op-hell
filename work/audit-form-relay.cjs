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
const moveKeys = ['left','right','up','down'];
const starter = [{id:'sword',role:'1P'},{id:'wand',role:'2P'}];
const forms = props.flat();
const allowed=[['pickaxe','rope','shield','barrel'],['bellows','bucket']];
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

function pressTool(tool,control,time) {
  return tool.request==='hold'||(tool.request==='tap'||tool.request==='release')&&!control.held&&time-control.lastPress>=.20;
}

function plan(view, stage, controls) {
  const {state,prompts,tools,pads,near} = view;
  const inputs = [{},{}];
  const deadZone=stage===1?.17:9;
  for(let i=0;i<2;i++){
    if(!near[i]&&prompts[i]?.key)moveToPad(inputs[i],state.actors[i],pads[i],deadZone);
  }
  return Object.fromEntries(inputs.map((input,i)=>{
    const tool=tools[i], control=controls[i];
    const navigate=!!(input.x||input.y);
    const needsTool=!!tool.request&&prompts[i]?.ready&&!(i===1&&view.work?.stopHeat);
    const held=!state.flash&&!navigate&&needsTool&&pressTool(tool,control,state.elapsed);
    const action=held&&!control.held;
    if(action)control.lastPress=state.elapsed;
    control.held=held;
    const moves=moveKeys.map(key=>!!input[key]);
    moveKeys.forEach((key,j)=>{input[key]=moves[j]&&!control.moves[j];});
    control.moves=moves;
    return [gameKeys[i],{...input,movementHeld:moves.some(Boolean),action,held}];
  }));
}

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
    const controls=pair.map(()=>({held:false,lastPress:-Infinity,moves:[false,false,false,false]}));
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
      result=game.tick(dt,stage===2?prisonInputs(view,prison):plan(view,stage,controls));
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
function onPads(game,players=[0,1],extra={}){
  for(let step=0;step<160;step++){
    const {state,pads,near}=game.view();
    if(players.every(i=>near[i]))return;
    const inputs=[{...extra.p1},{...extra.p2}];
    for(const i of players)if(!near[i])moveToPad(inputs[i],state.actors[i],pads[i],.15);
    game.tick(dt,{p1:inputs[0],p2:inputs[1]});
  }
  assert.fail('Could not reach the lit pads');
}

function holdFor(game,seconds,inputs){
  for(let i=0;i<Math.ceil(seconds/dt);i++)game.tick(dt,inputs);
}

function clearOre(game){
  const controls=[0,1].map(()=>({held:false,lastPress:-Infinity,moves:[false,false,false,false]}));
  for(let i=0;i<900;i++){
    const view=game.view();
    if(!view.ore)return;
    game.tick(dt,plan(view,1,controls));
  }
  assert.fail('The shown ore order did not unlock the forge');
}

function testOreHandoffs(){
  const game=world.HellDemoB.create(1,starter,0x83a17);
  const {order,bins,docks}=game.view().ore, first=bins[order[0]], next=bins[order[1]];
  assert.notEqual(first.owner,next.owner,'the first handoff must involve both players');
  function interact(i,pad){
    const key=gameKeys[i];
    for(let step=0;step<200;step++){
      const {x,y}=game.view().state.actors[i];
      const dx=pad[0]-x,dy=pad[1]-y,d=Math.hypot(dx,dy);
      if(d<.12){
        game.tick(dt,{[key]:{action:true,held:true}});
        game.tick(dt);
        return;
      }
      game.tick(dt,{[key]:{x:dx/d,y:dy/d}});
    }
    assert.fail('Could not reach the ore interaction spot');
  }
  interact(next.owner,first.pad);
  assert.equal(game.view().ore.carry[next.owner],null,'a player must not be able to take the other side’s ore');
  assert(game.view().state.miss>0,'foreign ore pickup should explain why it did not work');
  const spare=bins.findIndex(({owner},i)=>owner===next.owner&&!order.includes(i));
  interact(next.owner,bins[spare].pad);
  interact(next.owner,docks[next.owner]);
  const wrongOreNotice=game.view().state.notice;
  assert.equal(game.view().ore.filled,0,'an ore not on the order card must not fill a slot');
  assert.equal(game.view().ore.carry[next.owner],spare,'rejecting a wrong ore must leave it in hand');
  assert(game.view().state.miss>0,'an ore not on the order card should give visible feedback');
  interact(next.owner,next.pad);
  assert.equal(game.view().ore.carry[next.owner],order[1],'the same action must carry a matching owned ore');
  interact(next.owner,docks[next.owner]);
  assert.equal(game.view().ore.filled,0,'the second slot must not be accepted before the first');
  assert.equal(game.view().ore.carry[next.owner],order[1],'a wrong-order delivery must not consume the carried ore');
  assert(game.view().state.miss>0,'an out-of-order ore should give visible feedback');
  assert.notEqual(game.view().state.notice,wrongOreNotice,'the feedback must distinguish a wrong ore from a wrong turn');
  clearOre(game);
  assert.equal(game.progress(),0,'the order unlocks forging, not a completed piece');
  assert(game.view().work.band,'the base forge must flow from the order directly into heating');
}

function untilReady(game,player,inputs){
  for(let step=0;step<120;step++){
    if(game.view().prompts[player]?.ready)return;
    game.tick(dt,inputs);
  }
  assert.fail(`${player+1}P never received the forge action cue`);
}

function heatToStrike(game,heat){
  for(let step=0;step<120&&!game.view().work.stopHeat;step++)game.tick(dt,heat);
  assert(game.view().work.stopHeat,'the heater must be shown when to stop in the target band');
  assert(!game.view().prompts[0]?.ready,'holding through the band must not authorize a strike');
  holdFor(game,.2,{});
}

function testForgeCooperation(){
  const forge=world.HellDemoB.create(1,starter,0x83a17);
  clearOre(forge);
  onPads(forge);
  const heat={p2:{held:true}},strike={p1:{held:true,action:true}};
  forge.tick(dt,strike);
  assert(!forge.view().prompts[0]?.ready,'swinging at a cold blade must not flatten the bend');
  holdFor(forge,1.15,heat);
  forge.tick(dt,strike);
  assert(!forge.view().prompts[0]?.ready,'overshooting the band must not authorize a strike');
  assert(!forge.view().prompts[1]?.ready,'overheat must lock the furnace while it cools');
  untilReady(forge,1,{});
  heatToStrike(forge,heat);
  assert(forge.view().prompts[0]?.ready,'releasing inside the band must authorize a strike');
  holdFor(forge,3.5,{});
  assert(!forge.view().prompts[0]?.ready,'a cooled blade must be reheated');
  forge.tick(dt,strike);
  heatToStrike(forge,heat);
  holdFor(forge,.3,{p2:{y:1}});
  assert(!forge.view().prompts[1]?.key,'the heater must not be sent back during the strike window');
  const sides=new Set([1,0x83a17].map(seed=>{
    const game=world.HellDemoB.create(1,starter,seed);
    clearOre(game);
    const view=game.view();
    return Math.sign(view.pads[0][0]-view.work.x);
  }));
  assert.deepEqual([...sides].sort(),[-1,1],'the first bend must vary across billets');
}

function testForgeHandoffs(){
  const tap={held:true,action:true},heat={p2:{held:true}},strike={p1:tap},dip={p2:tap};
  const forge=world.HellDemoB.create(1,starter,0x83a17);
  clearOre(forge);
  onPads(forge);
  heatToStrike(forge,heat);
  forge.tick(dt,strike);
  holdFor(forge,.55,{});
  untilReady(forge,1,{});
  heatToStrike(forge,heat);
  forge.tick(dt,strike);
  onPads(forge,[0]);
  assert(forge.view().prompts[0]?.ready,'a strike from the previous spot must leave the second bend ready to strike');
  forge.tick(dt,strike);
  assert.equal(forge.progress(),0,'two strikes without quenching must not finish a blade');
  forge.tick(dt,dip);
  onPads(forge,[1],heat);
  holdFor(forge,.3,heat);
  assert.equal(forge.progress(),0,'a press at the hearth must not be carried over to the water');
  forge.tick(dt);
  forge.tick(dt,dip);
  assert.equal(forge.progress(),1/3,'the fresh quench at the water must finish the blade');

}

testForgeCooperation();
testForgeHandoffs();
testOreHandoffs();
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
  for(let step=0;step<12;step++)native.tick(dt,{p1:{x:1},p2:{y:1}});
  const movedFirst=position(native,0), movedSecond=position(native,1);
  assert(movedFirst[0]>first[0]&&movedFirst[1]===first[1]);
  assert(movedSecond[0]===second[0]&&movedSecond[1]>second[1]);

}
console.log(JSON.stringify({cleared,formUses:covered.size,roomModes:stages.map(stage=>[...modes[stage]].sort()),longestSeconds:longest}));
