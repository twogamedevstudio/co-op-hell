const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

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
const available = starter.map(native=>[native,...forms.filter(form=>form.role===native.role||form.role==='공용')]);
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

function pressTool(input, tool, control, time) {
  const gap = time-control.lastPress;
  const request = tool.request;
  if(tool.gesture==='native')return request==='hold'||!control.held&&gap>=.25;
  if(tool.gesture==='double') {
    if(request==='hold'&&tool.step==='work')return false;
    return !control.held&&gap>=(tool.step==='again'?.14:.27);
  }
  if(tool.gesture==='release'){
    if(tool.step==='work'||tool.step==='release')return false;
    return control.held||gap>=.36;
  }
  if(tool.direction){
    if(tool.direction==='down')direction(input,0,1);
    else direction(input,tool.direction==='right'?1:-1);
  }
  return request==='hold'||tool.step!=='work'&&(control.held||gap>=.32);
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
    const needsTool=!!tool.request&&prompts[i]?.ready;
    const held=!state.flash&&!navigate&&needsTool&&pressTool(input,tool,control,state.elapsed);
    const action=held&&!control.held;
    if(action)control.lastPress=state.elapsed;
    control.held=held;
    const moves=moveKeys.map(key=>!!input[key]);
    moveKeys.forEach((key,j)=>{input[key]=moves[j]&&!control.moves[j];});
    control.moves=moves;
    return [gameKeys[i],{...input,movementHeld:moves.some(Boolean),action,held}];
  }));
}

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
    const controls=pair.map(()=>({held:false,lastPress:-Infinity,moves:[false,false,false,false]}));
    const fires=[false,false];
    let result, oldProgress=0;
    let frame=0;
    for(;frame<game.duration/dt&&!result;frame++){
      const view=game.view();
      modes[stage].add(view.mode);
      assert.equal(view.tools.length,2);
      assert.equal(view.tools[0].id,left.id);
      assert.equal(view.tools[1].id,right.id);
      view.tools.forEach((tool,i)=>{fires[i]||=tool.fired>0;});
      result=game.tick(dt,plan(view,stage,controls));
      const progress=game.progress();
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
function onPads(game,players=[0,1]){
  for(let step=0;step<160;step++){
    const {state,pads,near}=game.view();
    if(players.every(i=>near[i]))return;
    const inputs=[{},{}];
    for(const i of players)if(!near[i])moveToPad(inputs[i],state.actors[i],pads[i],.15);
    game.tick(dt,{p1:inputs[0],p2:inputs[1]});
  }
  assert.fail('Could not reach the lit pads');
}

function holdFor(game,seconds,inputs){
  for(let i=0;i<Math.ceil(seconds/dt);i++)game.tick(dt,inputs);
}

function testForgeCooperation(){
  const forge=world.HellDemoB.create(1,starter,0x83a17);
  onPads(forge);
  const tap={held:true,action:true};
  forge.tick(dt,{p1:tap});
  holdFor(forge,1,{p2:{held:true}});
  holdFor(forge,.3,{p2:{y:1}});
  assert(!forge.view().prompts[1]?.key,'the heater must not be sent back during the strike window');
  forge.tick(dt,{p1:tap});
  assert.equal(forge.progress(),0,'one hit must not finish a hot billet');
  forge.tick(dt);
  forge.tick(dt,{p1:tap});
  assert.equal(forge.progress(),1/3,'two hits on one hot billet must count as one piece');

  const clamp=world.HellDemoB.create(1,[forms.find(({id})=>id==='shield'),starter[1]],0x83a17);
  onPads(clamp);
  holdFor(clamp,1.2,{p2:{held:true}});
  assert.equal(clamp.progress(),0,'cooling without a clamp must not finish');
  holdFor(clamp,1.2,{p1:{held:true},p2:{held:true}});
  assert.equal(clamp.progress(),1/3,'overlapping clamp and cooling must finish');

  const echo=world.HellDemoB.create(1,[forms.find(({id})=>id==='pickaxe'),starter[1]],0x83a17);
  onPads(echo);
  const carve=()=>{
    echo.tick(dt,{p1:tap});
    echo.tick(dt);
    echo.tick(dt,{p1:tap});
    echo.tick(dt);
  };
  carve();
  carve();
  assert.equal(echo.progress(),0,'the first player cannot skip the reply');
  echo.tick(dt,{p2:tap});
  assert.equal(echo.progress(),0,'the reply must not skip the last beat');
  carve();
  assert.equal(echo.progress(),1/3);
}

function testPrisonCooperation(){
  const prison=world.HellDemoB.create(2,starter,0x83a17);
  onPads(prison);
  const lift={p2:{held:true}},cut={...lift,p1:{held:true,action:true}};
  prison.tick(dt,cut);
  holdFor(prison,.6,lift);
  assert.equal(prison.progress(),0,'lifting alone or cutting early must not break the gate');
  prison.tick(dt,cut);
  assert.equal(prison.progress(),0,'cutting is not yet an escape');
  onPads(prison,[0]);
  assert.equal(prison.progress(),0,'reaching the exit after the gate drops must not count');
  holdFor(prison,.6,lift);
  assert.equal(prison.progress(),1/2,'the lifted gate must let the runner escape');

  const winch=world.HellDemoB.create(2,[forms.find(({id})=>id==='shield'),starter[1]],0x83a17);
  onPads(winch);
  holdFor(winch,1.2,{p1:{held:true}});
  holdFor(winch,.3,{p1:{x:-1}});
  assert(!winch.view().prompts[0]?.key,'the winch player must not be sent back after winding');
  assert.equal(winch.view().prompts[1]?.key,'ENTER','the pin puller should have the action cue');

  const thrower=world.HellDemoB.create(2,[starter[0],forms.find(({id})=>id==='lantern')],0x83a17);
  onPads(thrower);
  const press={held:true,action:true};
  thrower.tick(dt,{p1:press,p2:press});
  assert.equal(thrower.progress(),0,'catching before the key arrives must not count');
  holdFor(thrower,.3,{p1:{x:-1}});
  assert(!thrower.view().prompts[0]?.key,'the thrower must not be sent back after throwing the key');
  onPads(thrower,[1]);
  holdFor(thrower,.8,{});
  thrower.tick(dt,{p2:press});
  holdFor(thrower,.4,{p2:{held:true}});
  assert.equal(thrower.progress(),1/2,'a catch at the landing pad must release the lock');
}

testForgeCooperation();
testPrisonCooperation();
for(const stage of stages){
  assert.equal(modes[stage].size,3,'room rule coverage '+stage);
  available.forEach((pool,i)=>pool.forEach(form=>assert(covered.has(stage+':'+i+':'+form.id),'Missing form activation: '+form.id)));
}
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

  const rope=forms.find(form=>form.id==='rope');
  const relay=world.HellDemoB.create(stage,[rope,starter[1]],20261204);
  for(let step=0;step<100&&!relay.view().near[0];step++){
    const input={};
    const view=relay.view();
    moveToPad(input,view.state.actors[0],view.pads[0],stage===1?.17:9);
    relay.tick(dt,{p1:input});
  }
  assert(relay.view().near[0]);
  const anchored=position(relay,0);
  for(let step=0;step<18;step++)relay.tick(dt,{p1:{x:-1,held:true,action:step===0}});
  assert.deepEqual(position(relay,0),anchored,'Directional tool gesture moved its player off the work pad');
}
console.log(JSON.stringify({cleared,formUses:covered.size,roomModes:stages.map(stage=>[...modes[stage]].sort()),longestSeconds:longest}));
