// Run through the public simulation, including real inputs, checkpoints and reward pauses.
'use strict';
const assert=require('node:assert/strict');
const {window:w}=require('./export-unity.cjs');
const {HellDemoB:boss,HellBodyParts:body,HellBranchGames:branches}=w;
const {reserve,gap}=boss.intrusion;
const ids=branches.LIST.map(b=>b.id),targets=new Set();
const runs=[],status={both:0,single:0,park:0,resume:0,timeout:0,rewrites:0};
const snapshot=v=>JSON.stringify(v.branchId?[v.state,v.forms]:[v.state.elapsed,v.state.complete,v.state.distance,v.state.hp,v.state.lane,
  v.state.hazards,v.state.brake,v.state.reset,v.state.phase,v.state.jump,v.state.boost]);
const forms=v=>v.forms.map(f=>f.id);
function check(seed,hz,{boards=[null,null,null],pair=['sword','wand'],endless=false,duration,lose=false,freeze=false,needed=2}={}){
  const state=body.preset(freeze?'full':'fresh',0);
  state.mutations=pair.map((id,i)=>body.MUTATIONS[id]?.seat===i?id:null);
  body.activeState.set(state);
  const game=boss.create(3,pair.map(id=>({id,level:2})),seed,null,
    {interference:true,boardRewards:!endless,endless,bossBranches:boards.slice(),duration,needed});
  duration=game.duration;
  let v=game.view(),result,previous=-1,lastPlay=-Infinity,away,parked,parkForms,events=[],transform=null,bonus=0;
  const visited=new Set(),rewards=new Set();
  for(let i=0;!result&&i<(duration+100)*hz;i++){
    const a=v.interference;
    const oldClock=v.timeLeft,oldPhase=v.phase,oldProgress=v.totalDone;
    const frozen=['countdown','closing','turn','omen','rewrite','refit','finishing'].includes(oldPhase);
    if(oldPhase==='active')visited.add(v.stage);
    if(oldPhase==='reward'){
      assert(!rewards.has(v.stage));rewards.add(v.stage);
      assert(game.resumeAfterReward({bonusTime:1}));bonus++;v=game.view();
      assert.equal(v.timeLeft,oldClock+1);assert(!game.resumeAfterReward());continue;
    }
    const input=game.autoInput(lose?'lose':'win');
    if(freeze&&a.played<.65)input.p1.freeze=true;
    result=game.tick(1/hz,input);v=game.view();
    const b=v.interference;
    if(frozen){assert.equal(v.timeLeft,oldClock);assert.equal(v.totalDone,oldProgress);}
    assert(v.totalDone>=previous&&v.totalDone<=3*needed);previous=v.totalDone;
    assert(b.rewrites<=1&&b.rotations<=1);
    if(v.phase==='refit'){
      assert(v.spell?.holding&&v.spell.changes.length>=1&&!v.spell.rewrite);
      assert.equal(b.target,null);
    }
    if(oldPhase==='refit'&&v.phase!=='refit')assert.equal(v.phase,'countdown');
    if(v.phase==='countdown'&&v.sectors[v.stage].branchId){
      assert(!branches.matchForms(v.sectors[v.stage].branchId,v.forms),'countdown before ready');
    }
    if(b.warning&&!a.warning){
      assert(v.timeLeft>=reserve&&b.played-lastPlay>=gap);
      assert(!v.timeFreeze?.active);
      lastPlay=b.played;
      events.push([b.warning,b.played,b.target]);
      if(b.warning==='turn'){
        assert.equal(v.stage,0);assert.equal(b.parked,0);assert(!v.sectors[0].cleared);
        parked=snapshot(v.sectors[0]);parkForms=forms(v);status.park++;
      }else{
        assert.equal(b.parked,null);assert(!boards.includes(b.target));
        assert.equal(v.sectors[v.stage].complete,needed-1);
        assert(v.sectors.filter(s=>s.sealed).length===2);
        transform={stage:v.stage,forms:forms(v),task:v.sectors[v.stage].taskId,id:b.target};
      }
    }
    if(b.parked===0){
      assert.equal(parked,snapshot(v.sectors[0]));
      if(v.stage!==0&&v.phase==='active')away=v.stage;
    }
    if(a.parked===0&&b.parked===null){
      assert(away&&v.sectors[away].sealed);assert.equal(v.stage,0);
      assert.equal(parked,snapshot(v.sectors[0]));assert.deepEqual(forms(v),parkForms);
      status.resume++;
    }
    if(transform&&v.sectors[v.stage].taskId!==transform.task){
      assert.equal(transform.stage,v.stage);assert.equal(v.sectors[v.stage].taskId,transform.id);
      assert.equal(v.sectors[v.stage].complete,needed-1);assert.equal(v.sectors[v.stage].state.round,needed-1);
      assert(!branches.matchForms(transform.id,v.forms));
      assert(forms(v).some((id,i)=>id!==transform.forms[i]&&(branches.get(transform.id).success||body.MUTATIONS[id])));
      assert(v.forms.every(f=>f.level===2));
      assert(v.spell.rewrite&&v.spell.holding);
      if(v.spell.changes.length===2)status.both++;else status.single++;
      targets.add(transform.id);status.rewrites++;
      transform=null;
    }
  }
  const who=JSON.stringify({seed,hz,boards,pair,needed,events,stage:v.stage,phase:v.phase,forms:forms(v),task:v.sectors[v.stage].taskId});
  if(lose){
    assert.equal(result,'lose',who);assert.equal(v.timeLeft,0);
    if(duration<reserve+4)assert(!events.length);status.timeout++;
    return;
  }
  assert.equal(result,'win',who);assert.equal(visited.size,3);assert.equal(rewards.size,endless?0:3);
  assert.equal(v.totalDone,3*needed);assert.equal(v.phase,'won');
  if(!freeze&&needed>1&&duration>=83){
    assert.deepEqual(events.map(e=>e[0]),['turn','rewrite'],who);
    runs.push({gap:events[1][1]-events[0][1],cost:duration+bonus-v.timeLeft});
  }
  return events;
}
for(let i=0;i<10;i++){
  const left=ids[i],right=ids[(i+3)%10];
  for(const hz of [20,30,60,144])check(193*i+hz,hz,{endless:true,boards:[null,left,right]});
}
for(let i=0;i<5;i++){
  const route=branches.LIST.filter(m=>m.cycle===i).sort((a,b)=>a.stage-b.stage);
  for(const mask of [0,1,2,3]){
    const pair=route[mask>1?1:0].forms,boards=[null,...route.map((m,j)=>mask&(1<<j)?m.id:null)];
    check(0x10203*(i+1)+mask,30,{boards,pair});
  }
}
for(let i=1;i<=12;i++)check(i,30);
assert.deepEqual(check(116,30),check(116,30));
check(34,30,{freeze:true});
check(809,60,{needed:3});
for(const duration of [2,18,40,90])check(125,30,{lose:true,duration});
assert(status.resume>=runs.length&&status.park-status.resume<=status.timeout); // losing runs may time out away from home
assert.equal(targets.size,ids.length,JSON.stringify([...targets]));assert(status.single&&status.both);
require('./rotation-fixture.cjs')(w);
for(const [i,opening] of branches.SUCCESS_LIST.entries()){
  const cycle=i%body.CYCLES.length;
  const state=body.preset('oneFail',cycle);
  const {player,mutation}=body.pickFailureMutation(state,1);
  body.applyMutation(state,player,mutation.id);
  const pair=state.mutations.map((id,i)=>id??(i?'wand':'sword'));
  const boards=[opening.id,...[1,2].map(stage=>branches.LIST.find(meta=>meta.base&&meta.cycle===cycle&&meta.stage===stage).id)];
  check(827+i,30,{boards,pair});
}
console.log('boss interference OK',JSON.stringify({runs:runs.length,targets:targets.size,...status,
  gapMin:Math.min(...runs.map(r=>r.gap)),costMax:Math.max(...runs.map(r=>r.cost))}));
