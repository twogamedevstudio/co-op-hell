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
  if(mode===2){
    const {grips,core,socket,bolt}=view.soul, both=grips.every(Boolean);
    const destination=bolt&&!memory.ignoreBolt?[socket[0],306]:socket;
    keys.forEach((key,i)=>{
      const input=inputs[key], {id,request}=view.tools[i];
      if(grips[i]){
        input.held=['sword','wand','shield'].includes(id);
        if(both){
          const [dx,dy]=destination.map((v,axis)=>v-core[axis]);
          input.x=Math.abs(dx)>7?Math.sign(dx):0;
          input.y=Math.abs(dy)>7?Math.sign(dy):0;
        }
      }else if(!near[i])steer(input,state.actors[i],pads[i]);
      else {
        input.held=request==='hold';
        input.tap=request==='tap'||request==='release';
      }
    });
    return inputs;
  }
  keys.forEach((key,i)=>{if(!near[i])steer(inputs[key],state.actors[i],pads[i]);});
  keys.forEach((key,i)=>{
    if(!near[i])return;
    const {id,request}=view.tools[i];
    if(request==='hold'&&prompts[i]?.key!=='SPACE 놓기')inputs[key].held=true;
    if(request!=='tap'&&request!=='release')return;
    if(i===0&&mode===1&&id==='shield'&&state.turning){
      const notchDistance=Math.abs(Math.atan2(Math.sin(state.dial-state.notch),Math.cos(state.dial-state.notch)));
      if(notchDistance>.24)return;
    }
    inputs[key].tap=true;
  });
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
  for(const name of ['cues','demo-campaign','demo-form-tools','demo-b']){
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
  function until(game,test,input,maxFrames=360){
    for(let frames=0;frames<maxFrames;frames++){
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

  const customVault=opening(1,[{id:'pickaxe'},{id:'torch'}]);
  assert.match(customVault.view().mission.tip,/톱니/);
  assert.match(customVault.view().mission.tip,/불꽃 모으기/);
  assert.match(customVault.wand,/ENTER 꾹 눌렀다 놓기.*핀.*불꽃 고리/,'the torch intro must teach the charged release');

  const vault=opening(1), vaultMemory={};
  until(vault,view=>view.vault&&view.near[1],view=>prisonInputs(view,vaultMemory));
  vault.tick(dt,{p2:{action:true}});
  assert(vault.view().state.notice>0&&!vault.view().prompts[1]?.ready,'an early pin must jam the vault and show miss feedback');
  assert.equal(vault.view().state.pins,0,'an early pin must not count');
  until(vault,view=>view.prompts[1]?.ready,view=>prisonInputs(view,vaultMemory));
  vault.tick(dt,{p2:{action:true}});
  assert.equal(vault.view().state.pins,1,'a pin on the mint timing cue must count');

  const approachSoul=(game,extra={})=>until(game,view=>view.near.every(Boolean),view=>{
    const input={p1:{},p2:{}};
    keys.forEach((key,i)=>{
      if(!view.near[i])steer(input[key],view.state.actors[i],view.pads[i]);
      else if(extra[key]?.held)input[key].x=i?-1:1;
      Object.assign(input[key],extra[key]);
    });
    return input;
  });
  const hold={held:true}, press={...hold,action:true}, linked={p1:hold,p2:hold};
  for(const party of [[],[{id:'shield'}]]){
    for(const [i,key] of keys.entries()){
      const game=opening(2,party);
      approachSoul(game,{[key]:hold});
      const walking={...hold,x:i?-1:1};
      for(let frame=0;frame<6;frame++)game.tick(dt,{[key]:walking});
      assert(!game.view().soul.grips[i],'walking with a held action must not grab the core');
      assert(game.view().near[i],'the stale-input check must end within grip range');
      until(game,view=>view.soul.grips[i],()=>({[key]:hold}));
      const cue=game.view().prompts[i];
      assert.equal(cue.key,i?'ENTER 꾹':'SPACE 꾹','a lone player must see which key to keep holding');
      assert.match(cue.label,/짝이 잡을 때까지 유지/);
      assert(window.HellCue.read(game.cues()[i]).active,'the waiting cue must keep the held key highlighted');
      game.tick(dt);
      assert(!game.view().soul.grips[i],'releasing must drop a hold-grip');
    }
  }
  const aegis=opening(2);
  const soulStart=approachSoul(aegis).soul;
  const core=[...soulStart.core], direction=Math.sign(soulStart.socket[0]-core[0]);
  const pull={x:direction,held:true}, against={x:-direction,held:true};
  aegis.tick(dt,{p1:{...pull,action:true}});
  assert(aegis.view().soul.grips[0],'a fresh press at the ring may grab even with direction held');
  for(let frame=0;frame<30;frame++)aegis.tick(dt,{p1:pull});
  assert.deepEqual([...aegis.view().soul.core],core,'a single grip cannot pull the core');
  aegis.tick(dt,{p1:pull,p2:{...against,action:true}});
  for(let frame=0;frame<30;frame++)aegis.tick(dt,{p1:pull,p2:against});
  assert(aegis.view().soul.grips.every(Boolean));
  assert.deepEqual([...aegis.view().soul.core],core,'opposite pulls cannot move the core');
  aegis.tick(dt,{p1:pull,p2:pull});
  const moved=[...aegis.view().soul.core];
  assert(Math.sign(moved[0]-core[0])===direction,'matching pulls must move the core toward the socket');
  aegis.tick(dt,{p2:pull});
  assert.deepEqual([...aegis.view().soul.core],moved,'releasing a grip must stop the core');
  const gripMemory={};
  const first=until(aegis,view=>view.soul.slot===1,view=>prisonInputs(view,gripMemory));
  assert.equal(aegis.progress(),0,'lighting the first socket must not fill a keyhole');
  assert(Math.hypot(first.soul.core[0]-soulStart.socket[0],first.soul.core[1]-soulStart.socket[1])<20,
    'the core must actually reach the socket to light it');
  until(aegis,view=>view.soul.slot===2,view=>prisonInputs(view,gripMemory));
  assert.equal(aegis.progress(),1/3,'lighting both sockets must award exactly one key');

  const danger=opening(2);
  approachSoul(danger);
  danger.tick(dt,{p1:press,p2:press});
  const warning=danger.view().soul.bolt;
  assert(warning?.warning>0&&!danger.view().soul.stun,'the bolt must warn before it can stun');
  const towardLane={...hold,y:Math.sign(warning.y-danger.view().soul.core[1])};
  until(danger,view=>Math.abs(view.soul.core[1]-warning.y)<4,()=>({p1:towardLane,p2:towardLane}));
  const hit=until(danger,view=>view.soul.stun>0,()=>linked);
  const frozen=[...hit.soul.core];
  assert(hit.soul.grips.every(Boolean)&&danger.progress()===0,'the bolt must preserve both grips without giving a key');
  danger.tick(dt,{p1:pull,p2:pull});
  assert.deepEqual([...danger.view().soul.core],frozen,'a hit must interrupt shared movement');
  until(danger,view=>!view.soul.stun,()=>linked);
  danger.tick(dt,{p1:pull,p2:pull});
  assert.notDeepEqual([...danger.view().soul.core],frozen,'pulling must resume without having to re-grab');

  function soulRoute(seed,ignoreBolt){
    const game=create(seed), memory={ignoreBolt}, input=view=>prisonInputs(view,memory);
    const frames=Math.ceil(game.duration/dt);
    const start=until(game,view=>view.soul,input,frames).state.elapsed;
    let hit=false, pulledDuringBolt=false;
    const end=until(game,view=>view.soul.slot===2,view=>{
      hit||=view.soul.stun>0;
      pulledDuringBolt||=view.soul.bolt?.warning===0&&view.soul.moving;
      return input(view);
    },frames);
    return {seconds:end.state.elapsed-start,hit,pulledDuringBolt};
  }

  const routes=seeds.map(seed=>{
    const dodge=soulRoute(seed,false), ignore=soulRoute(seed,true);
    assert(!dodge.hit&&dodge.pulledDuringBolt,'the pair must be able to pull along the safe lane while a bolt flies');
    assert(ignore.hit,`the direct route in seed ${seed} must actually take a hit`);
    assert(dodge.seconds<ignore.seconds,
      `seed ${seed}: detouring (${dodge.seconds.toFixed(2)}s) must beat ignoring the bolt (${ignore.seconds.toFixed(2)}s)`);
    return {dodge:+dodge.seconds.toFixed(2),ignore:+ignore.seconds.toFixed(2)};
  });

  const idle=create(91);
  for(let elapsed=0;elapsed<59;elapsed++)assert.equal(idle.tick(1,{}),undefined);
  assert.equal(idle.tick(1,{}),'lose','a team without three keys must lose at 60 seconds');
  assert.equal(idle.tick(dt,{}),'lose','input cannot reopen a timed-out gate');
  assert.equal(idle.progress(),0);
  console.log(JSON.stringify({successful,orders:orders.size,revealed,missCaught,shieldStop:true,barrelRoll:true,formTips:true,
    pinTiming:true,pairedSoulPull:true,holdCue:true,staleGripBlocked:true,boltDodge:true,boltRecovery:true,routes,
    timeout:true,longestSeconds:+longest.toFixed(2)}));
}
