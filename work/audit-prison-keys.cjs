const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');

const players=['p1','p2'], dt=1/60;
function pairsFor(view){
  const rows=Array.from(view.rungs).sort((a,b)=>b.x-a.x).map(r=>r.row);
  return view.plates[1].map((_,right)=>{
    let left=right;
    for(const row of rows){
      if(left===row)left++;
      else if(left===row+1)left--;
    }
    return [left,right];
  });
}
function prisonIntents(view,memory={}){
  const {state,mission,plates,selected,tools}=view, {actors,trails,seal,ghosts,warden}=state;
  const task=mission.active?.id;
  const tell=ghosts.find(g=>g.lit);
  if(tell)memory.keeper=tell.id;
  const correct=ghosts.find(g=>g.id===memory.keeper);
  const pair=task==='seal'&&pairsFor(view).find(([left,right])=>
    !seal.pairs.some(([l,r])=>l===left||r===right)&&
    (seal.armed[0]===null||seal.armed[0]===left)&&(seal.armed[1]===null||seal.armed[1]===right));
  const inputs={p1:{},p2:{}};
  players.forEach((key,i)=>{
    const p=inputs[key], a=actors[i], trail=trails[i];
    let target, kind, id;
    if(task==='warden'){
      const g=warden.phase==='reveal'&&i?(ghosts[selected[i]?.id]??ghosts.at(-1)):
        warden.phase==='catch'&&!i?correct:
        warden.phase==='guess'&&i?(memory.wrong?ghosts.find(g=>g!==correct):correct):null;
      if(g){target=[g.x,g.y];kind=task;id=g.id;}
    }else if(task==='seal'&&seal.armed[i]===null&&pair){
      id=pair[i];target=plates[i][id];kind=task;
    }else if(task==='chain'&&trail.active){
      target=trail.points[trail.next];
    }else if(task==='chain'&&trail.next<trail.points.length){
      target=trail.points[0];kind='chainStart';id=i;
    }
    if(!target||state.lost||state.opening!==null)return;
    const dx=target[0]-a.x,dy=(target[1]-a.y)*1.75,d=Math.hypot(dx,dy);
    if(kind&&selected[i]?.kind===kind&&selected[i].id===id){
      p.held=tools[i].request==='hold';
      p.tap=tools[i].request==='tap';
    }else if(d>.001){
      p.x=dx/Math.max(d,3);p.y=dy/Math.max(d,3);
    }
  });
  return inputs;
}
function prisonInputs(view,memory){
  const input=prisonIntents(view,memory);
  memory.held??=[false,false];
  players.forEach((key,i)=>{
    const p=input[key], prior=memory.held[i];
    p.held=!!(p.held||p.tap&&!prior);
    p.action=p.held&&!prior;
    memory.held[i]=p.held;
  });
  return input;
}
module.exports={prisonIntents,prisonInputs};

if(require.main===module){
  const window={}, context=vm.createContext({window});
  for(const name of ['demo-transform-3d','witch-dialogue','demo-campaign','demo-form-tools','cart-crossfire','runaway-cart','demo-b']){
    vm.runInContext(fs.readFileSync(path.join(__dirname,'hellsite','src',name+'.js'),'utf8'),context,{filename:name});
  }
  const create=(...args)=>window.HellDemoB.create(2,...args);
  function play(game,predicate,inputs,limit=800){
    for(let frame=0;frame<limit;frame++){
      const v=game.view();
      if(predicate(v))return v;
      game.tick(dt,inputs(v));
    }
    const {state,selected}=game.view();
    assert.fail('Target not reached: '+JSON.stringify({keys:state.keys,warden:state.warden,
      trails:state.trails,seal:state.seal,actors:state.actors,selected}));
  }
  function move(game,i,[x,y]){
    play(game,v=>Math.hypot(v.state.actors[i].x-x,v.state.actors[i].y-y)<4,({state})=>{
      const a=state.actors[i],dx=x-a.x,dy=(y-a.y)*1.75,d=Math.hypot(dx,dy);
      return {[players[i]]:{x:dx/d,y:dy/d}};
    });
  }
  function act(game,i,point){
    move(game,i,point);
    game.tick(dt,{[players[i]]:{action:true,held:true}});
    game.tick(dt,{});
  }
  const split=create([],507), init=split.view(), [[left,right]]=pairsFor(init);
  const [a,b]=init.state.trails;
  assert.deepEqual(Array.from(init.plates,bank=>bank.length),[5,5],'both players have five runes');
  assert.equal(init.mission.active.id,'seal');
  assert.equal(init.mission.next.id,'chain');
  assert.equal(init.state.ghosts.length,0,'wardens do not spawn with the ladder');
  move(split,0,a.points[0]);
  move(split,0,a.points[1]);
  assert.equal(a.next,0,'walking the path before the ladder clears cannot start it');
  act(split,0,init.plates[0][left]);
  assert.equal(init.state.seal.pairs.length,0,'one player cannot match a pair alone');
  act(split,1,init.plates[1][(right+1)%5]);
  assert.equal(init.state.seal.pairs.length,0,'wrong partners cannot match a pair');
  act(split,0,init.plates[0][left]);
  assert.equal(init.state.seal.armed[0],null,'a mismatch briefly blocks immediate re-entry');
  play(split,v=>v.selected[0]?.kind==='seal',()=>({}));
  act(split,0,init.plates[0][left]);
  act(split,1,init.plates[1][right]);
  assert.equal(init.state.seal.pairs.length,1,'connected partners need not press simultaneously');
  const correct={};
  const chainView=play(split,v=>v.mission.active?.id==='chain',v=>prisonInputs(v,correct));
  assert.equal(chainView.state.seal.pairs.length,5,'all five pairs must earn the first key');
  assert.equal(chainView.mission.next.id,'warden');
  assert.equal(chainView.state.ghosts.length,0,'wardens do not spawn while paths are active');
  for(const {points} of [a,b]){
    assert(points.at(-1)[1]<points[0][1],'each route starts away from the door');
    assert.equal(points.at(-1)[1],Math.min(...points.map(p=>p[1])),'each route ends at the door');
  }
  assert(a.points[0][0]<480&&b.points[0][0]>=480,'each start pad sits in its own half');
  move(split,1,b.points.at(-1));
  assert.equal(b.next,0,'going straight to the door does not start or finish the route');
  assert(!b.active&&!b.done,'reaching the door without crossing drops no cliff and earns nothing');
  move(split,0,a.points[0]);
  move(split,0,a.points[1]);
  assert.equal(a.next,0,'walking the path without pressing at the start pad does not advance it');
  assert(!a.active,'the floor stays solid until the start pad is used');
  move(split,0,a.points[0]);
  assert.equal(split.view().selected[0]?.kind,'chainStart','standing on the start pad offers the start');
  split.tick(dt,{p1:{action:true,held:true}});
  split.tick(dt,{});
  assert(a.active,'Space on the start pad drops the cliff');
  assert.equal(a.next,1,'the attempt starts at the first marker');
  assert(!b.active,'the partner half stays solid until they start');
  const [cornerX,cornerY]=a.points[1];
  move(split,0,[cornerX+(a.points[1][0]-a.points[0][0]>0?16:-16),cornerY]);
  assert(a.active,'a late turn just past a corner stays on the bridge');
  move(split,0,a.points[2]);
  assert(a.active&&a.next>2,'a late turn can continue around the corner');
  const [nx,ny]=a.points[2], [fx]=a.points[3];
  play(split,()=>!a.active,({state})=>{
    const actor=state.actors[0], x=(nx+fx)/2-actor.x, y=(ny+30-actor.y)*1.75, d=Math.hypot(x,y);
    return {p1:{x:x/d,y:y/d}};
  });
  assert(a.fallenAt>0,'stepping off the bridge is a fall');
  assert.equal(a.next,0,'a fall resets the attempt for a retry');
  assert(!a.done,'a fall cannot complete the route');
  const actor0=split.view().state.actors[0];
  assert(Math.hypot(actor0.x-a.points[0][0],(actor0.y-a.points[0][1])*1.75)<30,'a fall returns the player to the start pad');
  assert.equal(split.view().selected[0]?.kind,'chainStart','the restored start pad can be used again at once');
  play(split,()=>a.done,v=>({...prisonInputs(v,correct),p2:{}}));
  assert(!a.active&&a.next===a.points.length,'finishing at the door restores the floor');
  assert.equal(split.progress(),1/3,'one completed route cannot earn the second key');
  const {state:s}=play(split,v=>v.mission.active?.id==='warden',v=>prisonInputs(v,correct));
  assert.equal(s.ghosts.length,7,'seven wardens spawn when paths clear');
  const spawn=s.ghosts.map(g=>[g.x,g.y]);
  const gap=(p,q)=>Math.hypot(p.x-q.x,(p.y-q.y)*1.75);
  const tightest=()=>Math.min(...s.ghosts.flatMap((g,i)=>s.ghosts.slice(i+1).map(o=>gap(g,o))));
  assert(tightest()>=80,'the seven wardens spawn clearly apart');
  const approach=(v,i,g)=>{
    const actor=v.state.actors[i], x=g.x-actor.x, y=(g.y-actor.y)*1.75, d=Math.hypot(x,y);
    return {[players[i]]:{x:x/Math.max(3,d),y:y/Math.max(3,d)}};
  };
  const close=(v,i,g)=>Math.hypot(v.state.actors[i].x-g.x,(v.state.actors[i].y-g.y)*1.75)<8;
  const press=i=>split.tick(dt,{[players[i]]:{action:true,held:true}});
  play(split,v=>close(v,0,s.ghosts[0]),v=>approach(v,0,s.ghosts[0]));
  press(0);
  assert(!s.ghosts.some(g=>g.lit),'Space cannot reveal the warden');
  const nearest=play(split,v=>v.selected[1]?.kind==='warden',v=>prisonInputs(v,correct));
  assert.equal(nearest.prompts[1].key,'ENTER');
  assert(spawn.every(([x,y],i)=>s.ghosts[i].x!==x||s.ghosts[i].y!==y),'wardens roam before any reveal or catch');
  split.tick(.05,{p2:{y:1,action:true,held:true}});
  const keeper=s.ghosts.find(g=>g.lit);
  assert(keeper,'Enter must reveal the key even when stepping away from the displayed target');
  assert.equal(s.keys.length,2,'revealing alone awards nothing');
  play(split,v=>close(v,1,keeper),v=>approach(v,1,keeper));
  press(1);
  assert.equal(s.warden.phase,'catch','2P cannot start the shuffle');
  const decoy=s.ghosts.find(g=>g!==keeper);
  play(split,v=>close(v,0,decoy)&&!v.selected[0],v=>approach(v,0,decoy));
  press(0);
  assert.equal(s.warden.phase,'catch','1P must catch the lit ghost, not a decoy');
  play(split,v=>v.state.warden.phase==='shuffle',v=>prisonInputs(v,correct));
  assert.equal(s.keys.length,2,'the catch starts the shuffle instead of awarding a key');
  assert(!s.ghosts.some(g=>g.lit),'the shuffle conceals the answer');
  const location=[keeper.x,keeper.y];
  let last=s.ghosts.map(({x,y})=>({x,y})), jump=0, closest=Infinity, arrivals=[];
  const speeds=[];
  play(split,v=>v.state.warden.phase==='guess',()=>{
    const step=Math.max(...s.ghosts.map((g,i)=>gap(g,last[i])));
    speeds.push(step/dt);
    jump=Math.max(jump,step);
    closest=Math.min(closest,tightest());
    const slot=spawn.findIndex(([x,y])=>gap(keeper,{x,y})<3);
    if(slot>=0&&slot!==arrivals.at(-1))arrivals.push(slot);
    last=s.ghosts.map(({x,y})=>({x,y}));
    return {};
  },600);
  assert(jump<30,'shuffling wardens glide instead of teleporting');
  assert(closest>40,'swapping wardens never pass through each other');
  assert(arrivals.length>=4,'the hidden keeper swaps places several times');
  const peak=(from,to)=>Math.max(...speeds.slice(Math.round(from/dt),Math.round(to/dt)));
  assert(peak(.66,1.8)>peak(0,.6)*1.2,'the shuffle speeds up after a slow opening swap');
  assert.notDeepEqual([keeper.x,keeper.y],location,'the hidden keeper roams during the shuffle');
  play(split,v=>close(v,0,keeper),v=>approach(v,0,keeper));
  press(0);
  assert.equal(s.keys.length,2,'only 2P may make the final grab');
  const wrong={keeper:keeper.id,wrong:true};
  play(split,v=>v.state.warden.phase==='watch',v=>prisonInputs(v,wrong));
  assert.equal(s.keys.length,2,'a wrong guess cannot award the key');
  assert(keeper.lit,'a wrong guess reveals the keeper again without needing another catch');
  play(split,v=>v.state.warden.phase==='shuffle',v=>prisonInputs(v,correct));
  play(split,v=>v.state.keys.length===3,v=>prisonInputs(v,correct));
  assert.deepEqual(Array.from(s.keys,k=>k.id),['seal','chain','warden']);
  assert.equal(split.progress(),1,'three objectives fill all three keyholes');

  const forms=[['sword','pickaxe','rope','hammer','shield','barrel'],['wand','lantern','crystal','torch','bucket','key','bellows']];
  let count=0,slowest=0;
  const runeSolutions=new Set();
  for(const a of forms[0])for(const b of forms[1]){
    const game=create([a,b],118700525+count*701),memory={};
    let result,steps=0;
    for(;!result&&steps<game.duration/dt+90;steps++)result=game.tick(dt,prisonInputs(game.view(),memory));
    assert.equal(result,'win',`${a} and ${b} cannot finish the prison board`);
    const {state}=game.view();
    assert.equal(new Set(state.keys.map(k=>k.id)).size,3,'each task awards exactly one key');
    runeSolutions.add(Array.from(state.seal.pairs).sort(([l],[r])=>l-r).map(([,r])=>r).join(''));
    slowest=Math.max(slowest,steps*dt);
    count++;
  }
  assert(runeSolutions.size>1,'the visible ladder changes the solution across seeds');
  const loss=create([],1);
  assert.equal(loss.tick(loss.duration-.01,{}),undefined,'the prison cannot time out before its limit');
  assert.equal(loss.tick(.02,{}),'lose','expiry does not wait on actions or animation');
  assert.equal(loss.tick(dt,{}),'lose','expiry remains a loss');

  let bossTrials=0;
  for(const seed of [2,19,85,420]){
    const game=window.HellDemoB.create(3,[],seed), memory={};
    for(let frame=0;frame<game.duration/dt+1600;frame++){
      const battle=game.view(), prison=battle.sectors[2];
      if(prison.mission.active?.id==='warden')assert.equal(prison.state.ghosts.length,5,'the boss prison spawns five wardens');
      if(prison.state.keys.length===3){
        assert.deepEqual(Array.from(prison.state.keys,k=>k.id),['seal','chain','warden']);
        assert(prison.cleared,'all three keys must clear the boss board on the same tick, even during a turn warning');
        assert(!(battle.turn?.from===2&&!prison.sealed),'the boss rotated away before sealing the completed prison');
        if(prison.sealed){bossTrials++;break;}
      }
      const active=battle.stage===2&&battle.phase==='active';
      game.tick(dt,active?prisonInputs(prison,memory):{});
      if(!active)memory.held=[false,false];
    }
  }
  assert.equal(bossTrials,4,'each boss trial must allow the prison board to clear and seal');

  const cut=create(['sword','wand'],507), cutMem={};
  play(cut,v=>v.mission.active?.id==='chain',v=>prisonInputs(v,cutMem));
  play(cut,v=>v.state.trails[0].active,v=>prisonInputs(v,cutMem));
  const cPts=cut.view().state.trails[0].points;
  const c1=cPts[1], c0=cPts[0], c2=cPts[2];
  const sx=Math.sign(c0[0]-c1[0]||c2[0]-c1[0]), sy=Math.sign(c0[1]-c1[1]||c2[1]-c1[1]);
  const cutStart=[c1[0]+sx*20, c1[1]], inside=[c1[0]+sx*20, c1[1]+sy*12];
  const cutWaypoints=[cutStart,inside,...cPts.slice(2)];
  let cutIdx=0;
  play(cut,v=>v.state.trails[0].done,v=>{
    const a=v.state.actors[0], t=cutWaypoints[cutIdx]??cPts.at(-1);
    const dx=t[0]-a.x, dy=(t[1]-a.y)*1.75, d=Math.hypot(dx,dy);
    if(d<=10&&cutIdx<cutWaypoints.length-1)cutIdx++;
    return {p1:{x:dx/Math.max(d,3),y:dy/Math.max(d,3)},p2:{}};
  });
  assert.equal(cut.view().state.trails[0].fallenAt,0,'cutting inside a corner within cornerRadius must not trigger a fall');
  assert.equal(cut.view().state.trails[0].done,true,'cutting a bridge corner diagonally must still complete the route at the door');
  console.log(JSON.stringify({formPairs:count,slowestSeconds:+slowest.toFixed(2),runeSolutions:runeSolutions.size,shuffleRetry:true,timeout:true,bossTrials,cornerCut:true}));
}
