const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const window = {};
const context = vm.createContext({window});
for (const module of ['demo-transform-3d','demo-campaign','demo-form-tools','runaway-cart','demo-b']) {
  const file = path.join(__dirname,'hellsite','src',module+'.js');
  vm.runInContext(fs.readFileSync(file,'utf8'),context,{filename:file});
}

const dt = .045, wall = .053;
const keys = ['p1','p2'];
const neutral = () => ({p1:{},p2:{}});
const snapshot = battle => battle.sectors.map(sector=>({
  clock:sector.state.elapsed, completed:sector.complete, mode:sector.mode,
  lane:sector.state.targetLane??sector.state.lane, target:sector.state.target, progress:sector.progress,
  position:sector.actors.map(({x,y})=>[x,y]),
}));
const {timeline} = window.HellDemoTransform3D;
const {props} = window.HellDemoCampaign;

function solveArea(sector) {
  const input = neutral(), {stage,state,mode,pads,near} = sector;
  if (state.flash||state.reset) return input;
  const requests=sector.tools?.map(tool=>tool.request)??sector.toolRequests;
  function requestTools(){
    keys.forEach((key,i)=>{
      input[key].held=requests[i]==='hold';
      input[key].tap=requests[i]==='tap';
    });
    return input;
  }
  if (stage===0) {
    const hazard=sector.next;
    if(hazard&&hazard.ahead<29){
      let lane=state.targetLane;
      if(hazard.type==='pit')input.p1.x=1;
      else if(hazard.mandatory){
        lane=hazard.lane;
        if(hazard.ahead<state.attackRange+1)input.p1.x=-1;
      }else if(hazard.lanes.includes(lane))lane=lane===1?0:1;
      if(lane!==state.targetLane)input.p2.y=Math.sign(lane-state.targetLane);
    }else input.p1.x=1;
    return requestTools();
  }
  keys.forEach((key,i)=>{
    if (near[i]) return;
    const [x,y] = pads[i], actor = state.actors[i];
    const dx=x-actor.x,dy=y-actor.y,length=Math.hypot(dx,dy);
    input[key].x=dx/length;input[key].y=dy/length;
  });
  if (stage===1) return requestTools();
  if (!near.every(Boolean)) return input;
  if (mode===2) input[state.latch[0]?'p2':'p1'].tap=true;
  else {
    const holder = sector.holder??(mode===1?1:0);
    input[keys[holder]].held=true;
    input[keys[1-holder]].tap=state.hold>=1;
  }
  return input;
}

function useTool(tool,held,tap,wasHeld,controls){
  if(!held&&!tap)return false;
  if(!tool||tool.gesture==='native')return !!(held||(tap&&!wasHeld));
  if(tool.gesture==='double')return !wasHeld;
  if(tool.gesture==='release')return tool.step!=='release'&&tool.progress<1;
  if(tool.direction&&(tool.step==='move'||held&&tool.step==='work')){
    if(tool.direction==='down') {controls.y=1;controls.down=true;}
    else {
      const right=tool.direction==='right';
      controls.x=right?1:-1;
      controls[right?'right':'left']=true;
    }
  }
  return held||tool.step!=='work'||!wasHeld;
}

function planInputs(battle, previous) {
  const sector=battle.sectors[battle.stage];
  const desired = battle.phase==='active' ? solveArea(sector) : neutral();
  return Object.fromEntries(keys.map((key,i)=>{
    const {tap,held,...controls}=battle.waiting[i]?{}:desired[key];
    const active=useTool(sector.tools?.[i],held,tap,previous[i],controls);
    const action=active&&!previous[i];
    previous[i]=active;
    return [key,{...controls,held:active,action}];
  }));
}

const rotations = new Set(), targets = new Set(), taskModes = new Set(), players = new Set(), firedGestures = new Set();
let longest = 0, revisits = 0;

function play(seed,incoming=[],{injectHolds=false,curses}={}) {
  const game = window.HellDemoB.create(3,incoming,seed), held=[false,false];
  let result, spells=0, binds=0, armingChecks=0, checkFinishing=false;
  let testTurn=false, testSpell=false, priorSpellAt;
  const countdown=[];
  for (let frame=0;frame<3400&&!result;frame++) {
    const before = game.view(), old = snapshot(before);
    let input = planInputs(before,held);
    if (before.phase==='active'&&spells>0&&spells<curses) {
      input=neutral();held.fill(false);
    }
    if (injectHolds&&before.phase==='turn'&&!armingChecks) {
      testTurn=true;
      input={p1:{held:true,movementHeld:true,x:1,action:true},p2:{held:true,right:true,down:true,action:true}};
    }
    if (injectHolds&&before.phase==='spell'&&armingChecks<8) {
      testSpell=true;
      input={p1:{x:1,y:-1,movementHeld:true},p2:{held:true,action:true,up:true}};
    }
    if (before.phase==='countdown'&&(testTurn||testSpell)) {
      input={p1:{movementHeld:true,x:1},p2:{held:true,up:true}};
    }
    if (injectHolds&&before.phase==='active'&&(testTurn||testSpell)&&before.waiting.every(Boolean)) {
      if (armingChecks%4<3) input={p1:{movementHeld:true,x:armingChecks%4===0?0:1},p2:{held:true,action:true,right:true}};
      else input=neutral();
      armingChecks++;
      if (armingChecks%4===0) {testTurn=false;testSpell=false;}
    }
    result=game.tick(dt,input,wall);
    const after = game.view(), next = snapshot(after);
    assert.equal(after.timeLeft,Math.max(0,before.timeLeft-(before.phase==='active'?wall:0)));
    assert.ok(after.totalDone>=before.totalDone);
    assert.equal(game.progress(),after.totalDone/after.totalNeeded);
    if(after.totalDone>before.totalDone){
      assert.equal(after.impact.stage,before.stage);
      assert.equal(after.impact.fade,1);
      assert.equal(after.impact.tools.length,2);
    }
    if(after.impact)assert.ok(after.elapsed-after.impact.at<.28);

    for (const [index,sector] of next.entries()) {
      if(before.phase!=='active'||before.stage!==index){
        assert.equal(sector.clock,old[index].clock,'inactive trial clock');
        assert.equal(sector.completed,old[index].completed,'inactive completed tasks');
      }
      if(old[index].completed===before.sectors[index].needed)assert.ok(after.sectors[index].cleared);
      if(before.sectors[index].sealed)assert.ok(after.sectors[index].sealed);
    }

    if(before.phase==='countdown'){
      if(countdown.at(-1)!==before.countdown)countdown.push(before.countdown);
      if(after.phase!=='countdown')assert.deepEqual(countdown.splice(0),[3,2,1]);
    }
    if(before.phase==='closing'){
      const closed=after.sectors[before.closing.stage];
      assert.ok(closed.cleared);
      assert.equal(closed.sealed,after.phase!=='closing');
    }

    if (before.phase!=='turn'&&after.phase==='turn') {
      const {direction,from,to}=after.turn;
      rotations.add(direction);
      assert.equal(to,(from+direction+3)%3);
      assert.equal(after.sectors[to].cleared,false);
      const candidates=after.sectors.filter(sector=>sector.stage!==from&&!sector.cleared);
      assert.equal(after.sectors[to].visits,Math.min(...candidates.map(sector=>sector.visits)));
    }
    if (before.phase==='active'&&before.waiting.every(Boolean)) {
      assert.equal(next[before.stage].completed,old[before.stage].completed,'held edge cannot complete a task');
      assert.equal(next[before.stage].lane,old[before.stage].lane,'held directions cannot change the lane');
      if(before.stage!==0)assert.deepEqual(next[before.stage].position,old[before.stage].position,'held directions cannot move characters');
    }
    if (before.phase==='active'){
      taskModes.add(before.sectors[before.stage].taskId);
      for(const tool of after.sectors[before.stage].tools)if(tool.fired>0)firedGestures.add(tool.gesture);
    }

    if (before.phase!=='spell'&&after.phase==='spell') {
      const {player,result,eligibleIds,time}=after.spell;
      spells++;
      const activeTime=game.duration-after.timeLeft;
      if(priorSpellAt!==undefined)assert.ok(activeTime-priorSpellAt>=14,'active-time cooldown between spells');
      priorSpellAt=activeTime;
      assert.equal(time,0);
      assert.ok(props[after.stage].some(prop=>prop.id===result.id));
      assert.ok(result.role==='공용'||result.role===`${player+1}P`);
      assert.ok(eligibleIds.includes(result.id));
      assert.ok(!before.forms.some(form=>form.id===result.id));
      players.add(player);targets.add(result.id);
    }
    if (before.phase==='spell'&&before.spell.time<timeline.bind&&after.spell?.time>=timeline.bind) {
      const {player,result}=after.spell;
      binds++;
      assert.equal(after.forms[player].id,result.id);
      assert.equal(after.forms[1-player].id,before.forms[1-player].id);
      assert.equal(after.totalDone,before.totalDone);
      assert.notEqual(next[after.stage].mode,old[after.stage].mode);
      const affinity=window.HellFormTools.modeFor([result],after.stage);
      if(affinity!==old[after.stage].mode)assert.equal(next[after.stage].mode,affinity);
      if(after.sectors[after.stage].tools){
        assert.notEqual(after.sectors[after.stage].tools[player].id,before.sectors[before.stage].tools[player].id);
        assert.equal(after.sectors[after.stage].tools[player].id,result.id);
      }
      assert.ok(next.every((sector,i)=>sector.target===old[i].target));
    }
    if (before.phase==='finishing') {
      checkFinishing=true;
      assert.ok(before.sectors.every(sector=>sector.cleared&&sector.sealed));
      assert.ok(after.endTime>=before.endTime);
    }
  }
  const battle = game.view();
  assert.equal(result,'win',`Seed ${seed} failed to clear each task`);
  assert.equal(battle.phase,'won');
  assert.equal(battle.totalDone,6);
  assert.equal(battle.endTime,battle.finaleDuration);
  assert.ok(checkFinishing);
  if(curses)assert.equal(spells,curses);
  assert.ok(spells>=1&&spells<=3);
  assert.equal(binds,spells);
  if (injectHolds) assert.equal(armingChecks,8);
  longest=Math.max(longest,battle.elapsed);
  revisits+=battle.sectors.filter(sector=>sector.visits>1).length;
  return spells;
}

function timeout() {
  const game=window.HellDemoB.create(3,[],915);
  let result;
  for (let frame=0;frame<4000&&!result;frame++)result=game.tick(dt,neutral(),wall);
  const battle=game.view();
  assert.equal(result,'lose');
  assert.equal(battle.phase,'lost');
  assert.equal(battle.timeLeft,0);
  assert.equal(battle.totalDone,0);
  assert.ok(battle.elapsed>game.duration,'scheduled animations pause the countdown');
  assert.ok(battle.sectors.every(sector=>sector.visits>1),'unfinished sectors all receive time');
}

function enterMineAction(id) {
  const form=props.flat().find(candidate=>candidate.id===id);
  const game=window.HellDemoB.create(3,[form],9301,[2,0,0]), previous=[false,false];
  for(let i=0;i<450;i++){
    const battle=game.view(),sector=battle.sectors[0],tool=sector.tools[0];
    if(battle.phase==='active'&&battle.stage===0&&tool.request==='tap'&&sector.next?.role===0)return game;
    game.tick(dt,planInputs(battle,previous),wall);
  }
  throw Error('Mine never reached '+id+' action window');
}

function testPhysicalTools() {
  const p1=(game,input)=>game.tick(dt,{p1:input,p2:{}},wall);
  const skeleton=game=>game.view().sectors[0].state.hazards.find(hazard=>hazard.type==='skeleton');
  const letStrike=game=>{
    for(let i=0;i<12&&skeleton(game).status!=='broken';i++)p1(game,{});
  };

  const rope=enterMineAction('rope');
  for(let i=0;i<12;i++)p1(rope,{held:true,x:1,action:i===0});
  assert.notEqual(skeleton(rope).status,'broken','rope cannot pull in the wrong direction');
  for(let i=0;i<12&&skeleton(rope).status!=='broken';i++)p1(rope,{held:true,x:-1});
  assert.equal(skeleton(rope).status,'broken','holding and pulling left disarms the real enemy');

  const hammer=enterMineAction('hammer');
  const charge=hammer.view().sectors[0].tools[0].threshold;
  for(let i=0;i<2;i++)p1(hammer,{held:true,action:i===0});
  p1(hammer,{});
  assert.notEqual(skeleton(hammer).status,'broken','short hammer press does not strike');
  for(let i=0;i<=Math.ceil(charge/dt);i++)p1(hammer,{held:true,action:i===0});
  assert.notEqual(skeleton(hammer).status,'broken','charged hammer strikes when released');
  p1(hammer,{});
  letStrike(hammer);
  assert.equal(skeleton(hammer).status,'broken','charged release lands a strike');

  const pickaxe=enterMineAction('pickaxe');
  p1(pickaxe,{held:true,action:true});
  assert.notEqual(skeleton(pickaxe).status,'broken','one pickaxe tap does not strike');
  p1(pickaxe,{});
  p1(pickaxe,{held:true,action:true});
  letStrike(pickaxe);
  assert.equal(skeleton(pickaxe).status,'broken','two distinct taps land a strike');
}

const count=512;
for (let seed=1;seed<=count;seed++) {
  const available = props.flat();
  const base = seed%3===0 ? [] : keys.map((_,i)=>{
    const allowed=available.filter(({role})=>role===`${i+1}P`);
    return {...allowed[(seed*(i+1)+Math.floor(seed/6))%allowed.length],level:seed%4};
  });
  play(Math.imul(seed,0x9e3779b1)>>>0,base,{injectHolds:seed===1});
}
const repeatedSpells=play(455021937,[],{curses:3});
timeout();
testPhysicalTools();
const expedition=window.HellDemoB.create(3,[],272,[1,0,2]);
assert.deepEqual(Array.from(expedition.view().sectors,sector=>sector.mode),[1,0,2]);
const incompleteHistory=window.HellDemoB.create(3,[],272,[null,3,0]);
assert.deepEqual(Array.from(incompleteHistory.view().sectors,sector=>sector.mode),[0,1,0]);
assert.deepEqual([...rotations].sort(),[-1,1]);
assert.deepEqual([...players].sort(),[0,1]);
assert.deepEqual([...targets].sort(),Array.from(props.flat(),prop=>prop.id).sort());
assert.equal(taskModes.size,9);
assert.deepEqual([...firedGestures].sort(),['double','native','pull','release','roll','steady','tip','turn']);
assert.ok(revisits>=count);
console.log(JSON.stringify({wins:count+1,rotations:[...rotations].sort(),taskModes:taskModes.size,
  transformedPlayers:players.size,uniqueTransformations:targets.size,repeatedSpells,activatedGestures:firedGestures.size,
  focusedGestureChecks:3,revisits,longestSeconds:+longest.toFixed(2)}));
