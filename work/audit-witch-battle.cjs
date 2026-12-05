const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const {prisonIntents}=require('./audit-prison-keys.cjs');

const window = {};
const context = vm.createContext({window});
for (const module of ['demo-transform-3d','witch-dialogue','witch-failure','demo-campaign','demo-form-tools','runaway-cart','demo-b']) {
  const file = path.join(__dirname,'hellsite','src',module+'.js');
  vm.runInContext(fs.readFileSync(file,'utf8'),context,{filename:file});
}

const dt = .045, wall = .053;
const keys = ['p1','p2'];
const neutral = () => ({p1:{},p2:{}});
const snapshot = battle => battle.sectors.map(sector=>({
  clock:sector.state.elapsed, completed:sector.complete, mode:sector.mode,
  lane:sector.state.targetLane??sector.state.lane, target:sector.state.target, progress:sector.progress,
  forgeWork:sector.work&&{phase:sector.state.phase,meter:sector.work.meter,side:sector.work.side},
  prisonPuzzle:sector.stage===2?{phase:sector.state.phase,dial:sector.state.dial,
    bells:sector.bells&&{choices:[...sector.bells.choice],hits:sector.bells.hits,echo:sector.bells.echo},
    pinSweep:sector.vault?.progress,ghosts:sector.ghosts?.map(({x,y})=>[x,y])}:null,
  position:sector.actors.map(({x,y})=>[x,y]),
}));
const {timeline} = window.HellDemoTransform3D;
const {props} = window.HellDemoCampaign;
const witchLines=Object.fromEntries(Object.entries({fail:3,turn:2,curse:2}).map(([kind,count])=>
  [kind,Array.from({length:count},(_,step)=>window.HellWitchDialogue.line({kind,step}))]));
const whileSpeaking={turn:0,curse:0,beam:0};
let dialogues=0,repeatedDialogues=0,heldSeals=0,closingSpellFrames=0;

function solveArea(sector,memory) {
  const input = neutral(), {stage,state,pads,near} = sector;
  if (state.flash||state.reset) return input;
  if(stage===2)return prisonIntents(sector,memory);
  const requests=sector.tools?.map(tool=>tool.request)??sector.toolRequests;
  function requestTools(){
    keys.forEach((key,i)=>{
      input[key].held=requests[i]==='hold'&&!(i===1&&sector.work?.stopHeat);
      input[key].tap=requests[i]==='tap';
    });
    return input;
  }
  if (stage===0) {
    const hazard=sector.next;
    if(hazard&&hazard.ahead<29){
      let lane=state.targetLane;
      if(hazard.type==='pit'){
        input.p1.y=-1;
        input.p1.jump=!!sector.jumpCue?.ready;
      }
      else if(hazard.mandatory){
        lane=hazard.lane;
        if(hazard.ahead<state.attackRange+1)input.p1.y=1;
      }else if(hazard.lanes.includes(lane))lane=lane===1?0:1;
      if(lane!==state.targetLane)input.p2.x=Math.sign(lane-state.targetLane);
    }else input.p1.y=-1;
    return requestTools();
  }
  keys.forEach((key,i)=>{
    if (near[i]) return;
    const [x,y] = pads[i], actor = state.actors[i];
    const dx=x-actor.x,dy=y-actor.y,length=Math.hypot(dx,dy);
    if(!sector.prompts[i]?.key)return;
    input[key].x=dx/length;input[key].y=dy/length;
  });
  return requestTools();
}

function planInputs(battle, previous) {
  const sector=battle.sectors[battle.stage];
  const desired = battle.phase==='active' ? solveArea(sector,previous.prison??={}) : neutral();
  return Object.fromEntries(keys.map((key,i)=>{
    const {tap,held,...controls}=battle.waiting[i]?{}:desired[key];
    const active=!!(held||tap&&!previous[i]);
    const action=active&&!previous[i];
    previous[i]=active;
    return [key,{...controls,held:active,action}];
  }));
}

const rotations = new Set(), targets = new Set(), taskModes = new Set(), players = new Set();
let longest = 0, revisits = 0;

function testFailureDialogue(){
  const {sample,bounds}=window.HellWitchFailure;
  const {lines,cast,impact,duration}=bounds();
  const spoken=new Map();
  let previousTime=0,heardBeforeImpact=false;
  assert.equal(sample(0,31).witchTalk,null);
  for(let frame=0;frame<Math.ceil(duration*60);frame++){
    const age=frame/60,shot=sample(age,31),cue=shot.witchTalk;
    assert.ok(shot.spellTime>=previousTime);
    if(cue&&!spoken.has(cue.serial))spoken.set(cue.serial,window.HellWitchDialogue.line(cue));
    if(age<cast)assert.ok(shot.spellTime<timeline.cast,'failure fired before the final command');
    if(age>=impact&&!heardBeforeImpact){
      assert.deepEqual([...spoken.values()],witchLines.fail,'failure beam hit before all dialogue');
      heardBeforeImpact=true;
    }
    previousTime=shot.spellTime;
  }
  assert.ok(heardBeforeImpact);
  assert.equal(sample(duration,31).witchTalk,null);
  assert.ok(sample(duration,31).done);
  assert.notEqual(sample(lines[0],31).witchTalk.serial,sample(lines[0],32).witchTalk.serial);
  assert.equal(window.HellWitchDialogue.line(sample(lines[0],32).witchTalk),witchLines.fail[0]);
}

function checkTalk(before,after,talks){
  const talk=after.witchTalk;
  if(!talk)return;
  assert.equal(talk.text,witchLines[talk.kind]?.[talk.step]);
  assert.ok(Number.isInteger(talk.serial)&&talk.duration>0&&talk.age>=0);
  const heard=talks.get(talk.serial);
  if(!heard){
    assert.equal(talk.step,0,'speech skipped the opening line');
    assert.ok(!talks.size||talk.serial>Array.from(talks.keys()).at(-1),'speech serial went backwards');
    talks.set(talk.serial,{kind:talk.kind,step:0});
  }else{
    assert.equal(talk.kind,heard.kind,'speech reused a serial for another event');
    assert.ok(talk.step>=heard.step,'speech returned to a previous line');
    heard.step=talk.step;
  }
  if(talk.step===0){
    if(talk.kind==='turn')assert.equal(after.turn,null,'board rotated before the warning ended');
    if(talk.kind==='curse')assert.equal(after.spell,null,'beam started before the command');
  }
  const prior=before.witchTalk;
  if(prior?.serial===talk.serial&&prior.step===talk.step)assert.ok(talk.age>=prior.age,'dialogue elapsed time reversed');
  if(prior?.serial===talk.serial&&prior.step===0&&talk.step===1){
    if(talk.kind==='turn')assert.equal(after.phase,'turn');
    if(talk.kind==='curse'){
      assert.equal(after.phase,'active');
      assert.equal(after.spell.time,timeline.cast-.32,'curse windup must start on the command line');
    }
  }
}

function play(seed,incoming=[],{injectHolds=false,curses}={}) {
  const game = window.HellDemoB.create(3,incoming,seed), held=[false,false];
  const shadow=injectHolds?window.HellDemoB.create(3,incoming.map((f,i)=>({...f,id:i?'wand':'sword'})),seed):null;
  let result, spells=0, binds=0, turnReleaseChecks=0, curseReleaseChecks=0, checkFinishing=false;
  let testTurn=false, curseReleasePlayer=null, priorSpellAt;
  const countdown=[],talks=new Map();
  const physicalHold={held:true,movementHeld:true,x:1,action:true};
  for (let frame=0;frame<3400&&!result;frame++) {
    const before = game.view(), old = snapshot(before);
    let input = planInputs(before,held);
    if (before.phase==='active'&&spells>0&&spells<curses) {
      input=neutral();held.fill(false);
    }
    if (injectHolds&&before.phase==='turn'&&!turnReleaseChecks) {
      testTurn=true;
      input={p1:{held:true,movementHeld:true,x:1,action:true},p2:{held:true,right:true,down:true,action:true}};
    }
    if (before.phase==='countdown'&&testTurn) {
      input={p1:{movementHeld:true,x:1},p2:{held:true,up:true}};
    }
    if (testTurn&&before.phase==='active'&&before.waiting.every(Boolean)) {
      if (turnReleaseChecks<3) input={p1:{movementHeld:true,x:turnReleaseChecks===0?0:1},p2:{held:true,action:true,right:true}};
      else input=neutral();
      if(++turnReleaseChecks===4)testTurn=false;
    }
    if(injectHolds&&!curseReleaseChecks&&before.spell?.time<timeline.bind&&before.spell.time+wall>=timeline.bind)
      curseReleasePlayer=before.spell.player;
    if(curseReleasePlayer!==null){
      input[keys[curseReleasePlayer]]={...physicalHold,action:curseReleaseChecks===0};
      held[curseReleasePlayer]=true;
      curseReleaseChecks++;
    }
    result=game.tick(dt,input,wall);
    const after = game.view(), next = snapshot(after);
    if(shadow){
      window.matchMedia=()=>({matches:true});
      shadow.tick(dt,input,wall);
      delete window.matchMedia;
      const twin=shadow.view();
      assert.deepEqual({boards:next,waiting:after.waiting,time:after.timeLeft},
        {boards:snapshot(twin),waiting:twin.waiting,time:twin.timeLeft},
        'appearance or spotlight RNG changed the board replay');
    }
    checkTalk(before,after,talks);
    const playable=before.phase==='active'&&!before.holdingSeal;
    assert.equal(after.timeLeft,Math.max(0,before.timeLeft-(playable?wall:0)));
    if(before.holdingSeal){
      assert.equal(before.phase,'active');
      assert.ok(before.sectors[before.stage].cleared,'unsolved board cannot freeze during a curse');
      assert.ok(before.spell||before.witchTalk?.kind==='curse');
      assert.equal(after.totalDone,before.totalDone);
      heldSeals++;
    }
    if(playable&&(before.witchTalk?.step===0||before.spell)){
      assert.ok(next[before.stage].clock>old[before.stage].clock,'active speech paused the playable device');
      const kind=before.spell?'beam':before.witchTalk.kind;
      if(after.totalDone>before.totalDone||next[before.stage].lane!==old[before.stage].lane||
        next[before.stage].position.some(([x,y],i)=>x!==old[before.stage].position[i][0]||y!==old[before.stage].position[i][1])){
        whileSpeaking[kind]++;
      }
    }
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
        assert.deepEqual(sector.forgeWork,old[index].forgeWork,'forge work advanced while the board was paused');
        assert.deepEqual(sector.prisonPuzzle,old[index].prisonPuzzle,'prison puzzle advanced while the board was paused');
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
      if(before.spell){
        assert.ok(before.spell.time>=timeline.bind,'closure began before the curse bound');
        if(after.spell)assert.ok(after.spell.time>before.spell.time);
        closingSpellFrames++;
      }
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
    if (before.phase==='active')taskModes.add(before.sectors[before.stage].taskId);

    if (!before.spell&&after.spell) {
      const {player,result,eligibleIds,time}=after.spell;
      spells++;
      const activeTime=game.duration-after.timeLeft;
      if(priorSpellAt!==undefined)assert.ok(activeTime-priorSpellAt>=14,'active-time cooldown between spells');
      priorSpellAt=activeTime;
      assert.equal(time,timeline.cast-.32);
      assert.ok(props[after.stage].some(prop=>prop.id===result.id));
      assert.ok(result.role==='공용'||result.role===`${player+1}P`);
      assert.ok(eligibleIds.includes(result.id));
      assert.ok(!eligibleIds.includes('bellows'),'the witch must never spotlight or bind the shelf-only bellows');
      assert.ok(!before.forms.some(form=>form.id===result.id));
      players.add(player);targets.add(result.id);
    }
    if (before.spell?.time<timeline.bind&&after.spell?.time>=timeline.bind) {
      const {player,result}=after.spell;
      binds++;
      assert.equal(after.forms[player].id,result.id);
      assert.equal(after.forms[1-player].id,before.forms[1-player].id);
      assert.ok(after.totalDone>=before.totalDone);
      assert.equal(after.forms[player].level,before.forms[player].level??0);
      assert.deepEqual(Array.from(after.sectors[after.stage].tools,t=>t.id),['sword','wand']);
      if(curseReleasePlayer!==null)assert.equal(after.waiting[curseReleasePlayer],false,'curse bind swallowed held input');
    }
    if(curseReleaseChecks===4)curseReleasePlayer=null;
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
  assert.equal(battle.witchTalk,null,'stale dialogue after clearing');
  assert.equal(battle.spell,null,'stale spell after clearing');
  for(const [serial,talk] of talks)assert.equal(talk.step,1,'dialogue '+serial+' did not reach its command');
  dialogues+=talks.size;
  if(Array.from(talks.values()).filter(talk=>talk.kind==='turn').length>1)repeatedDialogues++;
  if(curses)assert.equal(spells,curses);
  assert.ok(spells>=1&&spells<=3,'seed '+seed+' completed '+spells+' curses');
  assert.equal(binds,spells);
  if (injectHolds){assert.equal(turnReleaseChecks,4);assert.equal(curseReleaseChecks,4);}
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
  assert.equal(battle.witchTalk,null,'stale dialogue after defeat');
  assert.equal(battle.spell,null,'stale spell after defeat');
  assert.ok(battle.elapsed>game.duration,'scheduled animations pause the countdown');
  assert.ok(battle.sectors.every(sector=>sector.visits>1),'unfinished sectors all receive time');
}

function testFailureSchedule(){
  const {createFailureSpell,seekSpell}=window.HellDemoCampaign;
  const initial=[{id:'sword'},{id:'wand'}];
  [[0,'pickaxe','rope'],[1,'torch','bucket'],[0,'shield','barrel']].forEach(([player,a,b],stage)=>{
    for(const [loss,expected] of [a,b,a,b].entries()){
      const normal=createFailureSpell(stage,initial,loss,()=>.19);
      for(let t=0;t<=timeline.bind;t+=dt)seekSpell(normal,t);
      seekSpell(normal,timeline.bind);
      window.matchMedia=()=>({matches:true});
      const skipped=createFailureSpell(stage,initial,loss,()=>.85);
      delete window.matchMedia;
      seekSpell(skipped,timeline.duration);
      for(const spell of [normal,skipped]){
        assert.equal(spell.player,player);
        assert.equal(spell.result.id,expected);
        assert.equal(spell.focusId,expected);
        assert.ok(spell.eligibleIds.includes(expected),'the scheduled body must be eligible for its seat');
      }
    }
    const worn=initial.map((f,i)=>i===player?{id:a}:f);
    assert.equal(createFailureSpell(stage,worn,0,()=>.2).result.id,b);
  });
}

function testCosmeticCurseTargets(){
  const {createSpell}=window.HellDemoCampaign;
  const forms=[{id:'sword'},{id:'wand'},...props.flat()];
  let cases=0;
  for(const left of forms)for(const right of forms)for(const [stage,room] of props.entries()){
    const held=[left,right], worn=new Set(held.map(form=>form.id));
    const available=room.filter(form=>form.id!=='bellows'&&!worn.has(form.id));
    for(const target of [0,1]){
      const context=`room ${stage}, ${left.id}/${right.id}, target ${target+1}P`;
      const spell=createSpell(stage,held,()=>target===0?.25:.75);
      const canTarget=available.some(form=>[`${target+1}P`,'공용'].includes(form.role));
      assert.equal(spell.player,canTarget?target:1-target,context);
      assert(available.includes(spell.result),`curse must bind an unworn cosmetic: ${context}`);
      assert([`${spell.player+1}P`,'공용'].includes(spell.result.role),`wrong seat: ${context}`);
      assert(spell.eligibleIds.includes(spell.result.id),`bound form must be in the spotlight pool: ${context}`);
      assert(!spell.order.includes('bellows'),`bellows must stay on the shelf: ${context}`);
      cases++;
    }
  }
  return cases;
}

const curseTargetCases=testCosmeticCurseTargets();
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
testFailureSchedule();
function testBossMineControls(){
  const game=window.HellDemoB.create(3,[],9301,[0,0,0]);
  while(game.view().phase==='countdown')game.tick(dt,neutral(),wall);
  const mine=()=>game.view().sectors[0];
  const before=mine();
  game.tick(dt,{p1:{y:-1,up:true},p2:{x:1,right:true}},wall);
  assert(mine().speed>before.speed,'W must speed up the boss cart');
  assert(mine().targetLane>before.targetLane,'right arrow must change lanes');
  const faster=mine().speed,lane=mine().targetLane;
  game.tick(dt,{p1:{y:1,down:true},p2:{y:-1,up:true}},wall);
  assert(mine().speed<faster,'S must slow down the boss cart');
  assert.equal(mine().targetLane,lane,'up arrow must not change lanes');
  game.tick(dt,{p1:{jump:true,action:true}},wall);
  assert(!mine().events.some(event=>event.type==='jump'),'an early Space press must not jump');
  for(let i=0;i<160;i++){
    const view=mine();
    if(view.jumpCue?.ready){
      assert.match(game.cues()[0],/\bSPACE\b/,'the ready gap must show the jump key');
      game.tick(dt,{p1:{jump:true,action:true}},wall);
      assert(mine().events.some(event=>event.type==='jump'),'timed Space did not jump');
      return;
    }
    if(view.jumpCue)assert.doesNotMatch(game.cues()[0],/\bSPACE\b/,'the gap must not show Space before it is ready');
    game.tick(dt,{p1:{y:-1}},wall);
    assert(!mine().events.some(event=>event.type==='jump'),'acceleration alone must not jump');
  }
  assert.fail('No leap cue before the first gap');
}
testBossMineControls();
testFailureDialogue();
const expedition=window.HellDemoB.create(3,[],272,[1,0,2]);
assert.deepEqual(Array.from(expedition.view().sectors,sector=>sector.mode),[1,0,2]);
assert.equal(expedition.view().witchTalk,null,'new fight inherited old dialogue');
const incompleteHistory=window.HellDemoB.create(3,[],272,[null,3,0]);
const drawn=window.HellDemoB.create(3,[],272);
assert.deepEqual(Array.from(incompleteHistory.view().sectors,sector=>sector.mode),[drawn.view().sectors[0].mode,drawn.view().sectors[1].mode,0]);
assert.deepEqual([...rotations].sort(),[-1,1]);
assert.deepEqual([...players].sort(),[0,1]);
assert.deepEqual([...targets].sort(),Array.from(props.flat(),prop=>prop.id).filter(id=>id!=='bellows').sort());
assert.equal(taskModes.size,9);
assert.ok(revisits>=count);
assert.ok(repeatedDialogues>=count,'repeated board dialogue lost coverage');
assert.ok(heldSeals>0&&closingSpellFrames>0,'cleared board/curse overlap lost coverage');
for(const [kind,movement] of Object.entries(whileSpeaking))assert.ok(movement>0,'no accepted player progress during '+kind);
console.log(JSON.stringify({wins:count+1,rotations:[...rotations].sort(),taskModes:taskModes.size,
  transformedPlayers:players.size,uniqueTransformations:targets.size,curseTargetCases,repeatedSpells,deterministicSchedule:true,
  revisits,longestSeconds:+longest.toFixed(2),dialogues,repeatedDialogues,
  failureDialogue:witchLines.fail.length,whileSpeaking,heldSeals,closingSpellFrames}));
