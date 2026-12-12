const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const {prisonIntents}=require('./audit-prison-keys.cjs');
const {forgeIntents}=require('./audit-form-relay.cjs');

const window = {};
const context = vm.createContext({window});
for (const module of ['demo-transform-3d','demo-tool-effects-3d','witch-dialogue','witch-failure','touch-controls','demo-campaign','demo-form-tools','cart-crossfire','runaway-cart','demo-b']) {
  const file = path.join(__dirname,'hellsite','src',module+'.js');
  vm.runInContext(fs.readFileSync(file,'utf8'),context,{filename:file});
}

const dt = .045, wall = .053;
const keys = ['p1','p2'];
const neutral = () => ({p1:{},p2:{}});
const snapshot = battle => battle.sectors.map(sector=>({
  clock:sector.state.elapsed, completed:sector.complete, mode:sector.mode,
  lane:sector.state.targetLane??sector.state.lane, target:sector.state.target, progress:sector.progress,
  forgeWork:sector.work&&{phase:sector.state.phase,angle:sector.state.angle,stations:sector.work.stations,shape:sector.work.shape,
    progress:[...sector.work.progress],handles:sector.work.handles,
    beat:sector.work.beat,swing:sector.state.swing&&{...sector.state.swing}},
  prisonPuzzle:sector.stage===2?{keys:Array.from(sector.state.keys,k=>k.id),active:sector.mission.active?.id,
    runes:{pairs:Array.from(sector.state.seal.pairs,pair=>[...pair]),armed:[...sector.state.seal.armed],retryAt:sector.state.seal.retryAt},
    paths:Array.from(sector.state.trails,({next,off})=>[next,off]),warden:{...sector.state.warden},
    ghosts:Array.from(sector.state.ghosts,({x,y,lit})=>[x,y,lit])}:null,
  position:sector.actors.map(({x,y})=>[x,y]),
}));
const {timeline} = window.HellDemoTransform3D;
const {props} = window.HellDemoCampaign;
const witchLines=Object.fromEntries(Object.entries({fail:3,turn:2,curse:2}).map(([kind,count])=>
  [kind,Array.from({length:count},(_,step)=>window.HellWitchDialogue.line({kind,step}))]));
const whileSpeaking={turn:0,curse:0,beam:0};
const curseBoards=['cart','forge','prison'];
const curseSteeringChecks=Object.fromEntries(curseBoards.map(board=>[board,0]));
const rebound={cart:0,forge:0,prison:0}, heard=new Set();
const families={anvil:'shield',cart:'barrel',tongs:'rope',chain:'rope'};
const family=id=>families[id]??id;
const forgeModes={sword:'mash',wand:'mash',rope:'mash',torch:'hold',bucket:'rim',barrel:'roll',
  hammer:'beat',key:'beat',crystal:'charge',pickaxe:'charge',shield:'hold',lantern:'hold',bellows:'hold'};
const practice=[['sword','pickaxe','rope','hammer','shield','barrel'],['wand','lantern','crystal','torch','bucket','key','bellows']];
const pairs=new Set(),boundProps=new Set();
let dialogues=0,repeatedDialogues=0,heldSeals=0,closingSpellFrames=0;

function solveArea(sector,memory) {
  const input = neutral(), {stage,state} = sector;
  if (state.flash||state.reset) return input;
  if(stage===2)return prisonIntents(sector,memory);
  if(stage===1)return forgeIntents(sector);
  if(state.phase==='braking'){
    const x=Math.sign(state.brake.targetLane-state.targetLane);
    return {p1:{x,y:1},p2:{x,y:1}};
  }
  if(sector.jumpCue?.ready)return {p1:{y:-1,held:true},p2:{y:-1,held:true}};
  const requests=sector.tools?.map(tool=>tool.request)??sector.toolRequests;
  function requestTools(){
    keys.forEach((key,i)=>{
      input[key].held=requests[i]==='hold';
      input[key].tap=requests[i]==='tap';
    });
    return input;
  }
  const hazard=sector.next;
  if(hazard?.type==='rock'&&hazard.lanes.includes(state.targetLane))input.p1.x=input.p2.x=state.targetLane===0?1:-1;
  input.p1.y=input.p2.y=-1;
  return requestTools();
}

function planInputs(battle, previous) {
  const sector=battle.sectors[battle.stage];
  const desired = battle.phase==='active' ? solveArea(sector,previous.prison??={}) : neutral();
  return Object.fromEntries(keys.map((key,i)=>{
    const {tap,held,...controls}=desired[key];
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

function testDialogueKeepsFacesClear(){
  const make=()=>({
    children:[],dataset:{},style:{},offsetWidth:306,offsetHeight:80,
    append(...children){this.children.push(...children);},
    setAttribute(){},removeAttribute(){},toggleAttribute(){},
  });
  const field={left:0,top:0,right:1280,bottom:720,width:1280,height:720};
  const room={...make(),getBoundingClientRect:()=>field};
  const canvas={closest:()=>room,getBoundingClientRect:()=>field};
  Object.assign(context,{document:{createElement:make,createElementNS:make}});
  Object.assign(window,{innerWidth:1280,innerHeight:720,Hell3D:{
    playfieldBounds:()=>({left:0,top:0,right:1280,bottom:720}),hudFloor:()=>0,
  }});
  const dialogue=window.HellWitchDialogue.mount(room),bubble=room.children[1];
  dialogue.draw({kind:'fail',step:1,serial:1});
  const head={visible:true,x:620,y:224};
  const faces=[{left:520,top:119,right:720,bottom:248},{left:754,top:175,right:843,bottom:280}];
  window.HellWitchDialogue.anchor({canvas},head,faces);
  const [x,y]=bubble.style.transform.match(/-?\d+(?:\.\d+)?/g).map(Number);
  for(const f of faces)
    assert.ok(x+bubble.offsetWidth<=f.left||x>=f.right||y+bubble.offsetHeight<=f.top||y>=f.bottom,
      'Dialogue panel covered a face');
  assert.ok(x>=0&&x+bubble.offsetWidth<=field.right&&y>=0&&y+bubble.offsetHeight<=field.bottom,
    'Dialogue must remain readable in the playfield');
}
testDialogueKeepsFacesClear();

function checkTalk(before,after,talks){
  const talk=after.witchTalk;
  if(!talk)return;
  const expected=talk.kind==='curse'&&talk.step===1?'리버스 인외!':witchLines[talk.kind]?.[talk.step];
  assert.equal(talk.text,expected);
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

function play(seed,incoming=[],{injectHolds=false,curseStage=-1,curses}={}) {
  const game = window.HellDemoB.create(3,incoming,seed), held=[false,false];
  const shadow=injectHolds?window.HellDemoB.create(3,incoming,seed):null;
  const curseBoard=curseBoards[curseStage];
  let result, spells=0, binds=0, turnHoldChecks=0, curseChecks=0, checkFinishing=false;
  let testTurn=false, heldPlayer=null, priorSpellAt, lastSfx=0,countdownTime=0;
  const countdown=[],talks=new Map();
  let before=game.view(), old=snapshot(before);
  const entered=keys.map((_,i)=>incoming[i]?.id??(i?'wand':'sword'));
  for(const sector of before.sectors)assert.deepEqual(Array.from(sector.tools,t=>t.id),entered,'lost campaign form at entry');
  assert(game.sword.includes(before.forms[0].name)&&game.wand.includes(before.forms[1].name),'entry card must teach the current forms');
  for (let frame=0;frame<3400&&!result;frame++) {
    let input = planInputs(before,held);
    if(curseStage===2&&before.phase==='active'&&before.stage===2&&before.sectors[2].visits===1&&!curseChecks){
      input=neutral();held.fill(false);
    }
    if (before.phase==='active'&&spells>0&&spells<curses) {
      input=neutral();held.fill(false);
    }
    if(injectHolds&&before.phase==='turn'&&!turnHoldChecks)testTurn=true;
    if(testTurn){
      input={p1:{held:true,movementHeld:true,y:1},p2:{held:true,movementHeld:true,y:1}};
      held.fill(true);
    }
    const playable=before.phase==='active'&&!before.holdingSeal;
    const binding=before.spell?.time<timeline.bind&&before.spell.time+wall>=timeline.bind;
    if(curseStage===before.stage&&playable&&binding&&!curseChecks)
      heldPlayer=before.spell.player;
    if(heldPlayer!==null){
      input[keys[heldPlayer]]={held:true,movementHeld:true,y:-1,action:binding};
      held[heldPlayer]=true;
    }
    result=game.tick(dt,input,wall);
    const after = game.view(), next = snapshot(after);
    if(heldPlayer!==null&&!binding){
      assert(playable&&before.spell?.time>=timeline.bind,`${curseBoard} fixture must remain playable just after the bind`);
      assert(next[curseStage].position[heldPlayer][1]<old[curseStage].position[heldPlayer][1],
        `up held through a live curse bind must keep moving the ${curseBoard} player without release`);
      curseChecks++;
      heldPlayer=null;
    }
    if(testTurn&&before.phase==='active'){
      assert.notDeepEqual(next[before.stage].position,old[before.stage].position,'steering held through rotation must move immediately');
      testTurn=false;turnHoldChecks++;
    }
    for(const event of after.sfxEvents){
      assert(event.serial>lastSfx,'replayed or reversed a sound when a sector rotated');
      lastSfx=event.serial;heard.add(event.sound);
    }
    if(shadow){
      window.matchMedia=()=>({matches:true});
      shadow.tick(dt,input,wall);
      delete window.matchMedia;
      const twin=shadow.view();
      assert.deepEqual({boards:next,time:after.timeLeft},
        {boards:snapshot(twin),time:twin.timeLeft},
        'reduced-motion spotlight RNG changed the board replay');
    }
    checkTalk(before,after,talks);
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
      countdownTime+=wall;
      if(countdown.at(-1)!==before.countdown)countdown.push(before.countdown);
      if(after.phase!=='countdown'){
        assert.deepEqual(countdown.splice(0),[3,2,1]);
        assert(countdownTime>=1.2&&countdownTime<1.2+wall,'the board must reopen after 1.2 seconds');
        countdownTime=0;
      }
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
      assert.ok(!before.forms.some(form=>form.id===result.id));
      assert.notEqual(family(result.id),family(before.forms[player].id),'curse must change the bound tool’s gameplay family');
      players.add(player);targets.add(result.id);
    }
    if (before.spell?.time<timeline.bind&&after.spell?.time>=timeline.bind) {
      const {player,result}=after.spell;
      binds++;
      assert.equal(after.forms[player].id,result.id);
      assert.equal(after.forms[1-player].id,before.forms[1-player].id);
      assert.ok(after.totalDone>=before.totalDone);
      assert.equal(after.forms[player].level,before.forms[player].level??0);
      for(const sector of after.sectors)assert.deepEqual(Array.from(sector.tools,t=>t.id),Array.from(after.forms,f=>f.id));
      const [mine,forge,prison]=after.sectors;
      const [lastMine,lastForge,lastPrison]=before.sectors;
      const id=family(result.id), prior=family(before.forms[player].id);
      assert(forge.work.simultaneous&&forge.work.modes[player]===forgeModes[id],'binding must install the new strike rule without restarting the forge');
      assert.equal(prison.tools[player].family,id);
      boundProps.add(result.id);
      if(player===0&&['rope','pickaxe','barrel','shield','hammer'].includes(id)&&prior==='sword'){
        assert(mine.meleeRange>lastMine.meleeRange,'new cart tool must actually extend the native blade reach');
        rebound.cart++;
      }
      if(player===1&&id==='torch'&&prior==='wand'){
        assert(mine.wandRange<lastMine.wandRange,'flame must change the firing range on the live cart');
        rebound.cart++;
      }
      if(id==='rope'&&prior!=='rope'){
        assert(forge.work.reach[player]>lastForge.work.reach[player],'a live whip must reach stock that the previous striker could not');
        rebound.forge++;
      }
      if(prison.tools[player].input!==lastPrison.tools[player].input){
        const expected=['pickaxe','crystal'].includes(id)?'charge':['shield','lantern','torch','bellows'].includes(id)?'hold':'tap';
        assert.equal(prison.tools[player].input,expected,'the curse must install its new prison action gesture');
        assert.deepEqual(prison.state.keys.slice(0,lastPrison.state.keys.length),lastPrison.state.keys,'the curse cannot remove a prison key');
        rebound.prison++;
      }
    }
    if (before.phase==='finishing') {
      checkFinishing=true;
      assert.ok(before.sectors.every(sector=>sector.cleared&&sector.sealed));
      assert.ok(after.endTime>=before.endTime);
    }
    before=after;
    old=next;
  }
  const battle = before;
  assert.equal(result,'win',`Seed ${seed} failed to clear each task`);
  assert.equal(battle.phase,'won');
  assert.deepEqual(Array.from(battle.sectors[2].state.keys,k=>k.id),['seal','chain','warden']);
  assert.equal(battle.totalDone,6);
  assert.deepEqual(Array.from(battle.forms,form=>form.id),['sword','wand'],'the winning duo must return to the original weapons');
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
  if(injectHolds)assert.equal(turnHoldChecks,1);
  if(curseBoard)curseSteeringChecks[curseBoard]+=curseChecks;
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
  const rotations=[[[0,'pickaxe'],[0,'rope'],[1,'lantern'],[1,'crystal']],
    [[1,'torch'],[1,'bucket'],[0,'hammer']],[[0,'shield'],[0,'barrel'],[1,'key']]];
  rotations.forEach((round,stage)=>{
    for(const [loss,[player,expected]] of [...round,...round].entries()){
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
        assert(spell.eligibleIds.every(id=>props[stage].some(f=>f.id===id&&[`${player+1}P`,'공용'].includes(f.role))));
      }
      const worn=initial.map((f,i)=>i===player?{id:expected}:f),sub=createFailureSpell(stage,worn,loss,()=>.2);
      const [nextPlayer,nextId]=round[(loss+1)%round.length];
      assert.deepEqual([sub.player,sub.result.id],[nextPlayer,nextId]);
      assert(sub.eligibleIds.includes(nextId),'an already-worn scheduled form must advance to a valid target');
    }
  });
}

function testCurseTargets(){
  const {createSpell}=window.HellDemoCampaign;
  const forms=[{id:'sword'},{id:'wand'},...props.flat()];
  let cases=0;
  for(const left of forms)for(const right of forms)for(const [stage,room] of props.entries()){
    const held=[left,right], worn=new Set(held.map(form=>form.id));
    const available=room.filter(form=>!worn.has(form.id));
    for(const target of [0,1]){
      const context=`room ${stage}, ${left.id}/${right.id}, target ${target+1}P`;
      const spell=createSpell(stage,held,()=>target===0?.25:.75);
      const canTarget=available.some(form=>[`${target+1}P`,'공용'].includes(form.role)&&family(form.id)!==family(held[target].id));
      assert.equal(spell.player,canTarget?target:1-target,context);
      assert(available.includes(spell.result)&&family(spell.result.id)!==family(held[spell.player].id),`curse must bind a different tool family: ${context}`);
      assert([`${spell.player+1}P`,'공용'].includes(spell.result.role),`wrong seat: ${context}`);
      assert(spell.eligibleIds.every(id=>family(id)!==family(held[spell.player].id)),`offered a cosmetic-only curse: ${context}`);
      assert(spell.eligibleIds.includes(spell.result.id),`bound form must be in the spotlight pool: ${context}`);
      cases++;
    }
  }
  return cases;
}

function testCampaignRewards(){
  const noop=()=>{}, nodes=new Map();
  const element=()=>({children:[],dataset:{},style:{},classList:{add:noop,toggle:noop},
    click(){this.onclick?.();},
    add(item){this.children.push(item);},
    append(...items){this.children.push(...items);},prepend(...items){this.children.unshift(...items);},replaceChildren(){this.children=[];},
    getContext:noop,setAttribute:noop,removeAttribute:noop,hasAttribute:()=>false});
  const host=element();
  const find=(el,predicate)=>predicate(el)?el:el.children?.map(child=>find(child,predicate)).find(Boolean);
  host.querySelector=selector=>{
    if(selector.startsWith('[data-demo-next]'))return find(nodes.get('.demo-card'),el=>'demoNext' in el.dataset&&!el.hidden&&!el.disabled);
    if(!nodes.has(selector))nodes.set(selector,Object.assign(element(),{parentElement:element(),firstElementChild:element()}));
    return nodes.get(selector);
  };
  const doc={getElementById:()=>host,querySelectorAll:()=>[],createElement:element,createElementNS:element,
    createTextNode:text=>({textContent:text}),body:element()};
  const hud=()=>({draw:noop,brief:noop,clear:noop});
  let passMode=true,outros=0;
  const assets={HellApp:{passMode:()=>passMode,clearInput:noop,sound:noop,refreshMusic:noop,startOutro:()=>{outros++;}},
    Hell3D:{withPlayfield:noop},HellCartHUD:{mount:hud,guide:()=>({}),sound:noop}};
  Object.assign(window,assets);
  context.document=doc;context.Math=Object.assign(Object.create(Math),{random:()=>.38});
  context.Option=function(text,value,defaultSelected,selected){Object.assign(this,{text,value,defaultSelected,selected});};
  const campaign=window.HellDemoCampaign;
  assets.HellApp.startCampaign=losses=>campaign.start(0,false,null,losses);
  let gate;
  for(const direction of ['open','close'])assets.HellApp[direction+'Gate']=done=>{
    assert.equal(gate,undefined,'ceremonies must not overlap');
    gate={direction,done};
  };
  const finishGate=direction=>{
    assert.equal(gate?.direction,direction,'each room must open to play and close before moving on');
    const {done}=gate;gate=undefined;done();
  };
  const click=text=>{
    const action=find(host.querySelector('.demo-card'),el=>el.textContent===text&&el.onclick);
    assert(action,'missing campaign action: '+text);action.onclick();
  };
  const outcome=text=>{host.querySelector('.demo-debug').onclick();click(text);};
  const advance=elapsed=>campaign.update(dt,neutral(),elapsed,false);
  const confirm=(elapsed=.025)=>campaign.update(dt,{p1:{action:true},p2:{action:true}},elapsed);
  const holdOpen=()=>{
    for(let n=0;n<120&&!gate;n++)campaign.update(dt,{p1:{held:true,action:n===0},p2:{held:true,action:n===0}},dt);
  };
  const mash=presses=>{for(let i=0;i<presses;i++)confirm();};
  const roster=forms=>Array.from(forms,f=>[f.id,f.level]);
  try{
    campaign.start();
    for(let stage=0;stage<3;stage++){
      const before=roster(campaign.inspect().forms);
      confirm(.25);
      mash(8);
      assert.equal(campaign.inspect().phase,'brief','mashing across a transition must leave the briefing visible');
      advance(.2);holdOpen();
      finishGate('open');
      assert.equal(campaign.inspect().phase,'play','holding both interaction keys on the briefing must unlock and open the gate');
      outcome('성공 처리');
      if(stage===1)host.querySelector('.spell-skip').onclick();
      else advance(2.2);
      const upgraded=campaign.inspect();
      assert.equal(upgraded.phase,'transform','skipping an upgrade must leave the transformation playing');
      assert.deepEqual(roster(upgraded.forms),before.map(([id,level])=>[id,level+1]));
      advance(.3);
      assert.equal(campaign.inspect().witchTalk.kind,'curse','victory should not play the failure taunt');
      if(stage===1)host.querySelector('.spell-skip').onclick();
      else advance(timeline.bind);
      const bound=roster(campaign.inspect().forms),changes=bound.filter(([id],i)=>id!==before[i][0]);
      assert.equal(changes.length,1);
      assert(props[stage].some(f=>f.id===changes[0][0]),'victory must bind a prop from the cleared room');
      assert(bound.every(([,level])=>level===stage+1),'binding must keep both upgrades');
      if(stage!==1)advance(timeline.duration);
      finishGate('close');
      assert.equal(campaign.stage,stage+1);
      assert.deepEqual(roster(campaign.inspect().forms),bound);
      assert.deepEqual([...campaign.inspect().losses],[0,0,0]);
    }
    holdOpen();finishGate('open');
    const entry=roster(campaign.inspect().appearance);
    let current=entry;
    for(let n=0;n<90/dt&&current.every(([id],i)=>id===entry[i][0]);n++){
      advance(dt);current=roster(campaign.inspect().appearance);
    }
    assert.notDeepEqual(current,entry,'the retry fixture needs a live boss curse');
    outcome('실패 처리');finishGate('close');mash(24);
    assert.equal(campaign.inspect().phase,'defeat','a flurry of presses must leave both loss choices visible');
    advance(.4);confirm();
    finishGate('open');
    const retry=campaign.inspect();
    assert.equal(retry.stage,3);assert.equal(retry.phase,'play');assert.equal(retry.remaining,90);
    assert.deepEqual(roster(retry.appearance),current,'retry must keep the latest curse as well as both levels');
    outcome('실패 처리');finishGate('close');click('처음부터 다시');
    assert.equal(campaign.stage,0);assert.deepEqual(roster(campaign.inspect().forms),[['sword',0],['wand',0]]);
    passMode=false;
    function playBoss(practice){
      campaign.start(3,practice);holdOpen();finishGate('open');
      for(let board=0;board<3;board++){
        for(let n=0;n<600&&!campaign.canSealBossBoard();n++)advance(dt);
        assert.ok(campaign.sealBossBoard(),'the next board must be available to test');
      }
      for(let n=0;n<600&&campaign.inspect().phase==='play';n++)advance(dt);
    }
    playBoss(false);
    assert.equal(outros,1,'campaign victory must start the outro');
    assert.equal(gate,undefined,'campaign victory must not close another gate');
    playBoss(true);
    finishGate('close');
    click('다시 연습');
    assert.equal(campaign.inspect().phase,'brief');
    assert.equal(outros,1,'practice victory must keep the practice result');
  }finally{
    campaign.exit();
    for(const key of Object.keys(assets))delete window[key];
    delete context.document;delete context.Math;delete context.Option;
  }
}

function testGateCallbackRecovery(){
  const gateWindow={matchMedia:()=>({matches:false}),Hell3D:{fit:()=>false}};
  const file=path.join(__dirname,'hellsite','src','gate-intro.js');
  vm.runInNewContext(fs.readFileSync(file,'utf8'),{window:gateWindow},{filename:file});
  const canvas={}, button={focus(){}}, screen={hidden:true,style:{setProperty(){}},focus(){},
    querySelector:selector=>selector==='canvas'?canvas:button};
  const gate=gateWindow.HellGateIntro, failure=new Error('Gate transition failed');
  let unlocked=0;
  gate.play(screen,'close',()=>{throw failure;},()=>unlocked++);
  assert.throws(()=>gate.update(1.1),err=>err===failure);
  assert.equal(screen.hidden,true,'a failed transition must not leave the gate covering the game');
  assert.equal(unlocked,1,'a failed transition must release background input');
  gate.play(screen,'open',()=>{},()=>unlocked++);
  gate.skip();
  assert.equal(unlocked,2,'the next ceremony must run after the failure');
}

function testForgeCurseSteering(){
  const game=window.HellDemoB.create(3,[],2);
  let battle=game.view();
  for(let frame=0;frame<game.duration/wall&&!battle.spell;frame++){
    game.tick(dt,neutral(),wall);
    battle=game.view();
  }
  assert(battle.spell&&battle.stage===1&&battle.phase==='active','idle route must bring the first curse to the forge');
  const {player,result,time}=battle.spell, prior=battle.forms[player].id;
  const windupFrames=Math.ceil((timeline.bind-time)/wall)-2;
  for(let frame=0;frame<windupFrames;frame++)game.tick(dt,neutral(),wall);
  const forge=game.view().sectors[1];
  assert(forge.state.phase==='turn'&&forge.near.every(Boolean)&&!forge.work.brake,'both players must be at the handles before the bind');
  const direction=forge.work.direction, start=forge.state.angle;
  const hold={x:direction,movementHeld:true}, input={p1:hold,p2:hold};
  function crank(){
    game.tick(dt,input,wall);
    battle=game.view();
    return battle.sectors[1].state.angle;
  }
  const beforeBind=crank();
  assert.equal(battle.forms[player].id,prior,'both direction keys must already be held before the bind');
  assert(direction*(beforeBind-start)>0,'both handles must start turning before the bind');
  const atBind=crank();
  assert.equal(battle.forms[player].id,result.id,'the curse must change the form with neither direction released');
  const afterBind=crank();
  const bindingAdvance=direction*(atBind-beforeBind);
  assert(bindingAdvance>0&&direction*(afterBind-atBind)>bindingAdvance,
    'the turntable must keep accelerating under the same held inputs, not coast after the bind');
  curseSteeringChecks.forge++;
}

testForgeCurseSteering();
testCampaignRewards();
testGateCallbackRecovery();
const curseTargetCases=testCurseTargets();
const count=512;
const prisonCurseSeed=3;
for (let seed=1;seed<=count;seed++) {
  const base=practice.map((pool,i)=>({id:pool[Math.floor((seed-1)/(i?practice[0].length:1))%pool.length],level:seed%4}));
  pairs.add(base.map(f=>f.id).join('/'));
  play(Math.imul(seed,0x9e3779b1)>>>0,base,{injectHolds:seed===1,curseStage:seed===prisonCurseSeed?2:-1});
}
const repeatedSpells=play(455021939,[],{curses:3});
timeout();
testFailureSchedule();
function testBossMineControls(){
  const game=window.HellDemoB.create(3,[],9301,[0,0,0]);
  const carried={p1:{x:1,y:-1},p2:{x:1,y:-1}};
  while(game.view().phase==='countdown')game.tick(dt,carried,wall);
  const mine=()=>game.view().sectors[0];
  const {speed:cruise,targetLane:initialLane}=mine();
  for(const input of [{p1:{y:-1},p2:{x:1}},{p1:{x:-1,y:-1},p2:{x:1,y:1}}]){
    game.tick(dt,input,wall);
    assert.equal(mine().speed,cruise,'solo or opposed inputs must not change the boss cart speed');
    assert.equal(mine().targetLane,initialLane,'solo or opposed inputs must not steer the boss cart');
  }
  game.tick(dt,carried,wall);
  assert(mine().speed>cruise,'W + ↑ must speed up the boss cart');
  assert(mine().targetLane>initialLane,'D + → must change lanes');
  const faster=mine().speed,lane=mine().targetLane;
  game.tick(dt,{p1:{y:1},p2:{y:1}},wall);
  assert(mine().speed<faster,'S + ↓ must slow down the boss cart');
  assert.equal(mine().targetLane,lane,'braking must not change lanes');
  game.tick(dt,{p1:{held:true,action:true},p2:{held:true,action:true}},wall);
  assert(!mine().events.some(event=>event.type==='jump'),'an early chord must not jump');
  for(let i=0;i<160;i++){
    const view=mine();
    if(view.jumpCue?.ready){
      assert.match(game.cues()[0],/\bSPACE\b.*\bENTER\b/,'the ready gap must show both jump keys');
      game.tick(dt,{p1:{held:true,action:true}},wall);
      assert(!mine().events.some(event=>event.type==='jump'),'a solo press at the gap must not jump');
      for(let i=0;i<4;i++)game.tick(dt,neutral(),wall);
      game.tick(dt,{p2:{held:true,action:true}},wall);
      assert(mine().events.some(event=>event.type==='jump'),'close non-overlapping presses did not jump on the boss board');
      return;
    }
    if(view.jumpCue?.reserved)assert.match(game.cues()[0],/\bSPACE\b.*\bENTER\b/,'the approach must reserve both keys for the upcoming gap');
    game.tick(dt,{p1:{y:-1},p2:{y:-1}},wall);
    assert(!mine().events.some(event=>event.type==='jump'),'acceleration alone must not jump');
  }
  assert.fail('No leap cue before the first gap');
}
testBossMineControls();
function testBossCartSingleVisit(){
  for(const mode of [0,1,2]){
    const game=window.HellDemoB.create(3,[],9301,[mode,0,0]), held=[false,false];
    let battle;
    do {
      battle=game.view();
      const input=planInputs(battle,held);
      if(input.p1.y===-1)input.p1.y=input.p2.y=0;
      if(battle.sectors[0].cleared||battle.stage!==0||battle.phase==='turn')break;
      assert.notEqual(game.tick(dt,input,wall),'lose');
    }while(true);
    assert.ok(battle.sectors[0].cleared,`Cart course ${mode}: both laps should fit in one visit without boosting`);
  }
}
testBossCartSingleVisit();
function driveUntil(game,done,input,limit,travel=dt){
  for(let frame=0;frame<limit;frame++){
    const battle=game.view();
    if(done(battle,battle.sectors[0]))return battle.sectors[0];
    assert.notEqual(game.tick(travel,input(battle),wall),'lose');
  }
  assert.fail('The cart did not reach the expected waypoint');
}
const cartActive=b=>b.stage===0&&b.phase==='active';
function testBossCartCurseSteering(){
  const game=window.HellDemoB.create(3,[],2), held=[false,false];
  driveUntil(game,b=>cartActive(b)&&b.spell,b=>planInputs(b,held),260);
  const down={p1:{y:1},p2:{y:1}};
  driveUntil(game,(b,v)=>v.speed<v.maxSpeed-1,()=>down,25);
  driveUntil(game,b=>b.spell.time+2*wall>=timeline.bind,neutral,Math.ceil(timeline.bind/wall),0);
  const {player,result}=game.view().spell;
  const original=game.view().forms[player].id, up={p1:{y:-1},p2:{y:-1}};
  const initial=game.view().sectors[0].speed;
  game.tick(dt,up,wall);
  assert.equal(game.view().forms[player].id,original,'Both players must already be holding up before the bind');
  assert(game.view().sectors[0].speed>initial);
  game.tick(dt,up,wall);
  const bound=game.view();
  assert.equal(bound.forms[player].id,result.id);
  game.tick(dt,up,wall);
  assert(game.view().sectors[0].speed>bound.sectors[0].speed,'Holding up through a live curse must keep accelerating');
  curseSteeringChecks.cart++;
}
testBossCartCurseSteering();
function testBossCartStopAfterRotation(){
  const game=window.HellDemoB.create(3,[],3,[0,0,0]), held=[false,false];
  driveUntil(game,cartActive,neutral,30);
  const before=driveUntil(game,(b,v)=>cartActive(b)&&v.phase==='braking'&&v.brake.distance<1.25,
    b=>b.sectors[0].phase==='braking'?neutral():planInputs(b,held),210);
  const {distance,hp,complete}=before;
  const away=driveUntil(game,b=>!cartActive(b),neutral,Math.ceil(game.view().visitLimit/wall)+1,0);
  assert.equal(away.distance,distance,'Turning away must not advance the cart');
  const returned=driveUntil(game,cartActive,neutral,850,0);
  assert.equal(returned.distance,distance);
  assert.equal(returned.hp,hp);
  const serial=returned.events.at(-1)?.serial??0;
  const arrived=driveUntil(game,(b,v)=>v.complete===complete+1,neutral,28);
  assert.ok(!arrived.events.some(e=>e.serial>serial&&e.type==='hit'),'Arriving on return without braking must clear the round, not cost a heart');
}
testBossCartStopAfterRotation();
function testBossCartRefractionSound(){
  const game=window.HellDemoB.create(3,[{id:'sword'},{id:'crystal'}],9301,[1,0,0]);
  while(game.view().phase==='countdown')game.tick(dt,neutral(),wall);
  const {state}=game.view().sectors[0];
  const ward=state.hazards.find(hazard=>hazard.type==='ward');
  Object.assign(ward,{at:12,lane:1,lanes:[1],status:'windup',strikeLane:1});
  state.hazards=[ward,{...ward,id:'second-ward',at:14}];
  for(let i=0;i<8;i++)game.tick(dt,{p2:{held:true}},wall);
  for(let i=0;i<24;i++){
    game.tick(dt,neutral(),wall);
    if(game.view().sfxEvents.some(event=>event.sound==='prismBounce'))return;
  }
  assert.fail('a crystal ricochet on the boss cart must play its bounce sound');
}
testBossCartRefractionSound();
function testSealBoardsOneAtATime(){
  const game=window.HellDemoB.create(3,[{id:'hammer',level:2},{id:'torch',level:3}],272,[0,0,0]);
  assert.equal(game.sealBoard(),false,'a countdown must not accept a seal');
  const sealed=new Set();
  for(let i=0;i<3;i++){
    driveUntil(game,b=>b.phase==='active',neutral,200);
    const board=game.view().stage;
    assert.ok(game.sealBoard());
    assert.equal(game.sealBoard(),false,'a pending seal must not accept another request');
    driveUntil(game,b=>b.phase==='closing',neutral,200);
    const closing=game.view();
    assert.equal(closing.closing.stage,board);
    assert.equal(closing.sectors[board].sealed,false,'the board must finish closing before it is sealed');
    sealed.add(board);
    driveUntil(game,b=>b.sectors[board].sealed,neutral,200);
    const closed=game.view();
    assert.deepEqual(Array.from(closed.sectors,sector=>sector.sealed),[0,1,2].map(stage=>sealed.has(stage)));
  }
  assert.equal(game.view().phase,'finishing');
  assert.equal(game.sealBoard(),false);
  assert.deepEqual(Array.from(game.view().forms,form=>form.id),['hammer','torch']);
  driveUntil(game,b=>b.phase==='won',neutral,200);
  const won=game.view();
  assert.deepEqual(Array.from(won.forms,form=>[form.id,form.level]),[['sword',2],['wand',3]]);
}
testSealBoardsOneAtATime();
testFailureDialogue();
for(const [kind,step] of [['curse',1],['fail',2]]){
  const text=id=>window.HellWitchDialogue.line({kind,step,player:0,form:props.flat().find(f=>f.id===id)});
  assert.equal(text('bucket'),'리버스 인외!');assert.equal(text('hammer'),'리버스 인외!');
}
assert.equal(window.HellWitchDialogue.line({kind:'fail',step:1,player:0,form:props.flat().find(f=>f.id==='rope')}),witchLines.fail[1]);
for(const mutationId of ['barrel','rope','lantern','bucket','shield','bellows','magnet','drum','umbrella','pan']){
  const read=step=>window.HellWitchDialogue.line({kind:'fail',step,mutationId});
  assert.notEqual(read(1),witchLines.fail[1]);
  assert.ok(read(1).length<=18);
  assert.equal(read(2),'리버스 인외!');
}
const expedition=window.HellDemoB.create(3,[],272,[1,0,2]);
assert.deepEqual(Array.from(expedition.view().sectors,sector=>sector.mode),[1,0,2]);
assert.equal(expedition.view().witchTalk,null,'new fight inherited old dialogue');
const incompleteHistory=window.HellDemoB.create(3,[],272,[null,3,0]);
const drawn=window.HellDemoB.create(3,[],272);
assert.deepEqual(Array.from(incompleteHistory.view().sectors,sector=>sector.mode),[drawn.view().sectors[0].mode,drawn.view().sectors[1].mode,0]);
assert.deepEqual([...rotations].sort(),[-1,1]);
assert.deepEqual([...players].sort(),[0,1]);
assert.deepEqual([...targets].sort(),Array.from(props.flat(),prop=>prop.id).sort());
assert.deepEqual([...boundProps].sort(),[...targets].sort(),'every wearable prop must actually bind in a playing battle');
assert.equal(pairs.size,practice[0].length*practice[1].length,'every practice pair must enter and solve the boss');
assert.equal(taskModes.size,7);
assert.ok(revisits>0,'board resumption lost coverage');
assert.ok(repeatedDialogues>=count,'repeated board dialogue lost coverage');
assert.ok(heldSeals>0&&closingSpellFrames>0,'cleared board/curse overlap lost coverage');
for(const [kind,movement] of Object.entries(whileSpeaking))assert.ok(movement>0,'no accepted player progress during '+kind);
for(const [board,checks] of Object.entries(curseSteeringChecks))assert(checks>0,board+' never checked steering held through a live curse bind');
for(const [sector,count] of Object.entries(rebound))assert(count>0,sector+' never applied a live mechanical curse');
for(const sound of ['ghostTag','pinLock','soulLatch','formHammer','formLantern','formCrystal','formKey',
  'rhythmHit','lanternBeam'])assert(heard.has(sound),'boss never emitted '+sound);
console.log(JSON.stringify({wins:count+1,rotations:[...rotations].sort(),taskModes:taskModes.size,
  transformedPlayers:players.size,uniqueTransformations:targets.size,curseTargetCases,repeatedSpells,deterministicSchedule:true,
  revisits,longestSeconds:+longest.toFixed(2),dialogues,repeatedDialogues,
  failureDialogue:witchLines.fail.length,whileSpeaking,heldSeals,closingSpellFrames,rebound,curseSteeringChecks}));
