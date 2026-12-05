const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const keys=['p1','p2'], dt=1/60;

function steer(input,actor,[x,y],distance=0){
  const dx=x-actor.x,dy=y-actor.y,d=Math.hypot(dx,dy);
  if(d<=distance)return true;
  input.x=dx/d;input.y=dy/d;
  return false;
}

function prisonIntents(view,memory) {
  const {mode,state,ghosts,pads,near,prompts}=view, inputs={p1:{},p2:{}};
  if(state.flash||state.lost)return inputs;
  if(mode===0){
    if(state.phase==='reveal'){
      memory.keeper=ghosts.find(g=>g.key)?.id;
      return inputs;
    }
    if(state.phase==='shuffle')return inputs;
    let target,player;
    if(state.phase==='roam'){
      player=memory.opener??0;
      target=pads[player];
    }else{
      const ghost=ghosts.find(g=>memory.missFirst?g.id!==memory.keeper:g.id===memory.keeper);
      if(!ghost)return inputs;
      target=[ghost.x,ghost.y];
      player=memory.catcher??state.actors.reduce((best,a,i)=>{
        const distance=p=>Math.hypot(p.x-target[0],p.y-target[1]);
        return distance(a)<distance(state.actors[best])?i:best;
      },0);
    }
    const input=inputs[keys[player]];
    if(steer(input,state.actors[player],target,21))input.tap=true;
    return inputs;
  }
  keys.forEach((key,i)=>{if(!near[i])steer(inputs[key],state.actors[i],pads[i]);});
  keys.forEach((key,i)=>{
    if(!near[i])return;
    const {id,request}=view.tools[i];
    if(request==='hold'&&prompts[i]?.key!=='SPACE 놓기')inputs[key].held=true;
    if(request!=='tap'&&request!=='release')return;
    const notchDistance=Math.abs(Math.atan2(Math.sin(state.dial-state.notch),Math.cos(state.dial-state.notch)));
    if(i===0&&mode===1&&id==='shield'&&state.turning&&notchDistance>.24)return;
    inputs[key].tap=true;
  });
  if(mode===2&&state.phase==='flight'&&near[1]&&Math.abs(state.aim-state.goal)>.075)
    inputs.p2.y=Math.sign(state.aim-state.goal);
  return inputs;
}

function prisonInputs(view,memory) {
  const desired=prisonIntents(view,memory);
  memory.held??=[false,false];
  keys.forEach((key,i)=>{
    const input=desired[key], before=memory.held[i];
    input.held=!!(input.held||input.tap&&!before);
    input.action=input.held&&!before;
    memory.held[i]=input.held;
  });
  return desired;
}

module.exports={prisonIntents,prisonInputs};

if(require.main===module){
  const window={},context=vm.createContext({window});
  for(const name of ['demo-campaign','demo-form-tools','demo-b']){
    const file=path.join(__dirname,'hellsite','src',name+'.js');
    vm.runInContext(fs.readFileSync(file,'utf8'),context,{filename:file});
  }
  const create=(seed,party=[])=>window.HellDemoB.create(2,party,seed);
  const seeds=[1,91,9313,539159,20261204,118700525];
  const opening=(mode,party)=>seeds.map(seed=>create(seed,party)).find(game=>game.view().mode===mode);
  const orders=new Set(), successful=[0,0,0];
  let longest=0, revealed=0, missCaught=false;
  for(const [index,seed] of seeds.entries()){
    const game=create(seed),memory={opener:index%2,missFirst:index===0}, rounds=[];
    let missed=false, reshuffled=false;
    let result,frames=0,beforeReveal;
    for(;!result&&frames<Math.ceil(game.duration/dt)+1;frames++){
      const view=game.view(),done=game.progress(),{phase}=view.state;
      const positions=Array.from(view.state.actors,({x,y})=>({x,y}));
      if(view.mode===0&&phase==='reveal'){
        assert.equal(view.ghosts.length,5,'the search must show five ghosts');
        assert.equal(view.ghosts.filter(g=>g.key).length,1,'only one ghost can show a key');
        const spots=Array.from(view.ghosts,g=>[g.x,g.y]);
        if(beforeReveal)assert.deepEqual(spots,beforeReveal,'ghosts moved during the peek');
        else {beforeReveal=spots;revealed++;}
      }else beforeReveal=null;
      if(view.mode===0&&phase==='choose')assert(!view.ghosts.some(g=>g.key),'the key was exposed during the guess');
      if(missed&&view.mode===0&&phase==='shuffle')reshuffled=true;
      result=game.tick(dt,prisonInputs(view,memory));
      game.view().state.actors.forEach(({x,y},i)=>{
        const before=positions[i];
        assert(Math.hypot(x-before.x,y-before.y)<=224*dt+1e-6,'a round switch moved a player more than one walking step');
      });
      if(memory.missFirst&&view.mode===0&&phase==='choose'&&game.view().state.phase==='reveal'){
        assert.equal(game.progress(),done,'hitting the wrong ghost must not award a key');
        memory.missFirst=false;
        missed=true;
      }
      if(game.progress()>done){
        if(view.mode===0&&index===0){
          assert(missed&&reshuffled,'the first ghost win must come after a wrong guess and a new shuffle');
          missCaught=true;
        }
        rounds.push(view.mission.rule);
        successful[view.mode]++;
        assert.equal(game.progress(),rounds.length/3,'a win must fill exactly one keyhole');
      }
    }
    assert.equal(result,'win',`Prison seed ${seed} did not finish`);
    assert.equal(new Set(rounds).size,3,'the gate must play each game exactly once');
    orders.add(rounds.join('/'));
    longest=Math.max(longest,frames*dt);
  }
  assert(orders.size>1,'the gate must shuffle the three rounds');
  assert(missCaught,'the tracked ghost must still be catchable after a miss');
  function until(game,test,input){
    for(let frames=0;frames<360;frames++){
      const view=game.view();
      if(test(view))return view;
      game.tick(dt,input(view));
    }
    assert.fail('Prison rig did not reach its expected cue');
  }
  const gap=view=>Math.hypot(view.pads[0][0]-view.state.actors[0].x,view.pads[0][1]-view.state.actors[0].y);
  function approach(view, away=false){
    const input={};
    steer(input,view.state.actors[0],view.pads[0]);
    if(away){input.x*=-1;input.y*=-1;}
    return {p1:input};
  }
  const shield=opening(0,[{id:'shield'}]);
  until(shield,view=>gap(view)<45,approach);
  shield.tick(dt,{p1:{action:true,held:true}});
  const pinned=shield.view().ghosts;
  for(let frame=0;frame<6;frame++)shield.tick(dt);
  assert.equal(shield.view().state.phase,'roam','the shield should stop one ghost before the shared reveal');
  const still=shield.view().ghosts.filter(g=>pinned.some(before=>g.id===before.id&&g.x===before.x&&g.y===before.y));
  assert.equal(still.length,1,'the other ghosts should keep moving during the shield stop');
  until(shield,view=>view.state.phase==='reveal',()=>({}));

  const barrel=opening(0,[{id:'barrel'}]);
  until(barrel,view=>gap(view)>=38&&gap(view)<=65,view=>approach(view,gap(view)<38));
  barrel.tick(dt,{p1:{action:true,held:true}});
  assert.equal(barrel.view().state.phase,'roam','a distant roll cannot tag a ghost before contact');
  const rolling=barrel.view().state.actors[0], start=[rolling.x,rolling.y];
  barrel.tick(dt);
  assert(Math.hypot(rolling.x-start[0],rolling.y-start[1])>0,'the tap should keep rolling without a direction key');
  until(barrel,view=>view.state.phase==='reveal',()=>({}));

  const customVault=opening(1,[{id:'pickaxe'},{id:'bellows'}]);
  assert.match(customVault.view().mission.tip,/톱니/);
  assert.match(customVault.view().mission.tip,/바람 모으기/);
  const customSiege=opening(2,[{id:'barrel'},{id:'bucket'}]);
  assert.match(customSiege.view().mission.tip,/굴려 쏘기/);
  assert.match(customSiege.view().mission.tip,/물로 폭발/);

  const vault=opening(1), vaultMemory={};
  until(vault,view=>view.vault&&view.near[1],view=>prisonInputs(view,vaultMemory));
  vault.tick(dt,{p2:{action:true}});
  assert(vault.view().state.notice>0&&!vault.view().prompts[1]?.ready,'an early pin must jam the vault and show miss feedback');
  assert.equal(vault.view().state.pins,0,'an early pin must not count');
  until(vault,view=>view.prompts[1]?.ready,view=>prisonInputs(view,vaultMemory));
  vault.tick(dt,{p2:{action:true}});
  assert.equal(vault.view().state.pins,1,'a pin on the mint timing cue must count');

  const siege=opening(2);
  until(siege,view=>view.near.every(Boolean),view=>prisonIntents(view,{}));
  const aimPadY=siege.view().state.actors[1].y;
  for(let frame=0;frame<12;frame++)siege.tick(dt,{p1:{held:true},p2:{y:-1}});
  siege.tick(dt,{p2:{y:1}});
  assert.equal(siege.view().state.actors[1].y,aimPadY,'early aim arrows must not move 2P off the aiming position');
  assert(siege.view().state.notice>0&&siege.view().state.phase==='load','releasing a partial charge must explain why it did not launch');

  const idle=create(91);
  for(let elapsed=0;elapsed<59;elapsed++)assert.equal(idle.tick(1,{}),undefined);
  assert.equal(idle.tick(1,{}),'lose','a team without three keys must lose at 60 seconds');
  assert.equal(idle.tick(dt,{}),'lose','input cannot reopen a timed-out gate');
  assert.equal(idle.progress(),0);
  console.log(JSON.stringify({successful,orders:orders.size,revealed,missCaught,shieldStop:true,barrelRoll:true,formTips:true,
    pinTiming:true,earlyAim:true,timeout:true,longestSeconds:+longest.toFixed(2)}));
}
