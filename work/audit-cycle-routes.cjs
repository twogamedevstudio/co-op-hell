const assert=require('node:assert/strict');
const test=require('node:test');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const campaignFixture=require('./campaign-fixture.cjs');
const expand=require('./rotation-fixture.cjs');

function world(modules=[],storage=new Map()){
  const window={};
  const context=vm.createContext({window,localStorage:{getItem:k=>storage.get(k)??null,setItem:(k,v)=>storage.set(k,v)}});
  for(const name of ['body-parts',...modules]){
    const file=path.join(__dirname,'hellsite','src',name+'.js');
    vm.runInContext(fs.readFileSync(file,'utf8'),context,{filename:file});
  }
  return window;
}

test('story samples all five seeds across reloads, including repeats, with the right starting mutation',()=>{
  const storage=new Map();
  for(const [cycle,mutations] of [[0,['barrel',null]],[1,[null,'lantern']],[2,['shield',null]],[3,['magnet',null]],[4,[null,'umbrella']],[4,[null,'umbrella']],[0,['barrel',null]]]){
    const body=world([],storage).HellBodyParts;
    assert.equal(body.nextCycle(Math.floor((cycle+.5)*4294967296/5)),cycle);
    const state=body.clone(body.preset('oneFail'));
    assert.equal(state.cycle,cycle);
    assert.equal(state.failures,1);
    assert.deepEqual(Array.from(state.mutations),mutations);
  }
});

test('every three-gate result sequence curses the intended seat in order',()=>{
  const body=world().HellBodyParts;
  const scripts={SSS:'',SSF:'a',SFS:'b',SFF:'ba',FSS:'a',FSF:'ab',FFS:'ab',FFF:'aba'};
  for(const [cycle,forms] of [['barrel','rope'],['lantern','bucket'],['shield','bellows'],['magnet','drum'],['umbrella','pan']].entries()){
    for(const [route,legacy] of Object.entries(scripts)){
      const expected=cycle>=2?'abb'.slice(0,legacy.length):legacy;
      const state=body.createState(cycle),worn=[null,null];
      let failures=0;
      [...route].forEach((result,stage)=>{
        if(result==='F'){
          const second=Number(expected[failures++]==='b');
          const seat=cycle===4?1-second:cycle>=2?second:cycle;
          const choice=body.pickFailureMutation(state,stage);
          assert.deepEqual([choice.player,choice.mutation.id],[seat,forms[second]],`${cycle}:${route}:${stage}`);
          body.applyMutation(state,choice.player,choice.mutation.id);
          worn[seat]=forms[second];
        }else for(const seat of [0,1])body.grant(state,seat,body.missing(state,seat)[0]);
        assert.deepEqual(Array.from(body.clone(state).mutations),worn);
        assert.equal(state.failures,failures);
      });
    }
  }
});

const modules=['demo-transform-3d','witch-dialogue','demo-campaign','demo-form-tools','cart-crossfire','runaway-cart','branch-minigames','success-minigames','demo-b'];
function successCampaign(){
  const fixture=campaignFixture();
  const file=path.join(__dirname,'hellsite','src','success-minigames.js');
  vm.runInNewContext(fs.readFileSync(file,'utf8'),{window:fixture.w},{filename:file});
  return fixture;
}

test('winning both draws uses the expedition seed and keeps the played boards on boss retry',()=>{
  const {campaign,body,until,card,w}=successCampaign();
  for(let cycle=0;cycle<5;cycle++){
    const seed=Math.floor((cycle+.125)*4294967296/5);
    const history=[null];
    campaign.start(0,false,null,undefined,body.createState(cycle),{seed});
    for(const stage of [0,1,2]){
      until(s=>s.phase==='play');
      if(stage){
        const id=campaign.inspect().board.id;
        assert.equal(id,w.HellBranchGames.pickSuccess(stage,seed));
        assert.ok(!history.includes(id));
        history.push(id);
      }
      assert.ok(campaign.forceOutcome('win'));
      campaign.update(1/60,{p1:{action:true},p2:{action:true}},1/60,false);
      until(s=>s.stage>stage);
    }
    until(s=>s.battle?.phase==='active');
    assert.deepEqual(Array.from(campaign.inspect().battle.boards),history);
    assert.ok(campaign.forceOutcome('lose'));
    assert.ok(w.HellRecords.visible);
    w.HellRecords.close();
    card().find(el=>el.textContent==='결계 재도전').click();
    assert.deepEqual(Array.from(campaign.inspect().battle.boards),history);
    campaign.start(3,false,null,undefined,body.createState(cycle),{seed});
    assert.deepEqual(Array.from(campaign.inspect().boards),history);
  }
});

test('a late failure keeps the first success board but sends the second draw to its original mutation route',()=>{
  const {campaign,body,until,step,get}=successCampaign();
  for(const [cycle,id] of ['ghostTether','steamSluice','sledGale','ghostDrum','cakeFlight'].entries()){
    const seed=Math.floor((cycle+.8)*4294967296/5);
    campaign.start(1,false,null,undefined,body.createState(cycle),{seed});
    until(s=>s.phase==='play');
    const first=campaign.inspect().board.id;
    assert.ok(campaign.forceOutcome('lose'));
    step(1);get('.spell-skip').click();
    until(s=>s.stage===2&&s.phase==='play');
    assert.equal(campaign.inspect().board.id,id);
    assert.ok(campaign.forceOutcome('win'));
    campaign.update(1/60,{p1:{action:true},p2:{action:true}},1/60,false);
    until(s=>s.stage===3);
    assert.deepEqual(Array.from(campaign.inspect().boards),[null,first,id]);
  }
});

test('explicit classic QA gates stay playable; each single-board pick opens its own game',()=>{
  const {campaign,body,w}=successCampaign();
  for(const stage of [0,1,2]){
    campaign.startQA({stage,branch:null,state:body.createState(),seed:13});
    assert.equal(campaign.inspect().branches[stage],null);
  }
  for(const game of w.HellBranchGames.SUCCESS_LIST){
    campaign.single(game.id,13);
    const run=campaign.inspect();
    assert.equal(run.branches[run.stage].id,game.id);
    assert.deepEqual(Array.from(run.forms,f=>f.id),['sword','wand']);
  }
});

test('expanded seeds reach every duel board and all ten openings as well as the full cart',()=>{
  const {campaign,body,w}=campaignFixture();
  expand(w);
  const games=w.HellBranchGames,openings=new Set(),duels=new Set();
  for(let i=0;i<200;i++){
    const seed=Math.floor((i+.5)*4294967296/200);
    campaign.duel(seed);
    const boards=Array.from(campaign.inspect().battle.boards);
    for(const id of boards)duels.add(id);
    const successes=boards.filter(id=>games.get(id)?.success);
    assert.equal(new Set(successes).size,successes.length);
    campaign.exit();
    campaign.start(0,false,null,undefined,body.createState(body.cycleForSeed(seed)),{seed});
    const info=campaign.inspect(),opening=info.branches[0]?.id??null;
    assert.equal(opening,boards[0]);
    if(!opening){
      assert.equal(info.cart.phase,'boarding');
      assert.equal(info.cart.maxHp,5);
    }
    openings.add(opening);
  }
  assert.deepEqual(openings,new Set([null,...games.SUCCESS_LIST.map(meta=>meta.id)]));
  assert.deepEqual(duels,new Set([null,...games.LIST.map(meta=>meta.id)]));
});

test('a seeded opening and mutation pair replay in order after a curse, defeat and QA restart',()=>{
  const {campaign,body,w,until,get,card}=campaignFixture();
  expand(w);
  const games=w.HellBranchGames;
  for(let cycle=0;cycle<body.CYCLES.length;cycle++){
    const variants=[new Set(),new Set()];
    for(let i=0;i<12&&variants.some(pair=>pair.size<2);i++){
      const seed=Math.floor((cycle+(i+.5)/12)*4294967296/5);
      const history=[];
      campaign.start(0,false,null,undefined,body.createState(cycle),{seed});
      for(const stage of [0,1,2]){
        until(s=>s.phase==='play');
        const {board,forms}=campaign.inspect(),id=board?.id??null;
        history.push(id);
        if(stage){
          variants[stage-1].add(id);
          assert.equal(games.get(id).cycle,cycle);
          assert.equal(games.get(id).stage,stage);
          assert.equal(games.matchForms(id,forms),null);
        }
        assert.ok(campaign.forceOutcome('lose'));
        if(campaign.inspect().phase==='transform')get('.spell-skip').click();
        until(s=>s.stage>stage);
      }
      const state=body.clone(body.activeState.get());
      assert.deepEqual(Array.from(campaign.inspect().battle.boards),history);
      assert.ok(campaign.forceOutcome('lose'));
      w.HellRecords.close();
      card().find(el=>el.textContent==='결계 재도전').click();
      assert.deepEqual(Array.from(campaign.inspect().battle.boards),history);
      campaign.startQA({stage:3,state,seed,bossBranches:history});
      assert.deepEqual(Array.from(campaign.inspect().battle.boards),history);
      campaign.exit();
    }
    assert.deepEqual(variants.map(pair=>pair.size),[2,2]);
  }
});

test('manual openings keep the success route distinct, with explicit cart and single-board choices intact',()=>{
  const {campaign,body,w,until,get}=campaignFixture();
  expand(w);
  const games=w.HellBranchGames,seed=37;
  const branch=games.pickSuccess(2,seed);
  campaign.start(0,false,null,undefined,body.createState(),{seed,branch});
  const history=[];
  for(const stage of [0,1,2]){
    until(s=>s.phase==='play');
    history.push(campaign.inspect().board.id);
    campaign.forceOutcome('win');
    campaign.update(.05,{p1:{action:true},p2:{action:true}});
    get('.spell-skip').click();
  }
  assert.equal(history[0],branch);
  assert.equal(new Set(history).size,3);
  assert.deepEqual(Array.from(campaign.inspect().battle.boards),history);
  campaign.startQA({stage:0,state:body.createState(),branch,seed});
  assert.equal(campaign.inspect().board.id,branch);
  campaign.startQA({stage:0,state:body.createState(),branch:null,seed});
  assert.equal(campaign.inspect().cart.phase,'boarding');
  for(const meta of games.LIST){
    campaign.single(meta.id,seed);
    const info=campaign.inspect();
    assert.equal(info.branches[info.stage].id,meta.id);
    assert.equal(games.matchForms(meta.id,info.forms),null);
  }
});

test('the witch restores the opening pair and credit after a live interruption, without rewriting history',()=>{
  const {w,campaign,body,get,until}=campaignFixture();
  expand(w);
  const boards=['bellSwing','shieldSpring','starLift'],state=body.preset('mid',2);
  body.applyMutation(state,0,'shield');
  body.applyMutation(state,1,'bellows');
  let finished=false;
  w.HellApp.startOutro=()=>{finished=true;};
  campaign.start(3,false,null,undefined,state,{bossBranches:boards,seed:37,autoplay:'win'});
  const entry=campaign.inspect().remaining;
  until(s=>s.battle.phase==='active');
  const pair=()=>Array.from(campaign.inspect().appearance,form=>form.id);
  assert.equal(campaign.inspect().remaining,entry);
  assert.deepEqual(pair(),['sword','wand']);
  until(s=>s.battle.interference.parked===0);
  assert.equal(campaign.inspect().battle.complete[0],1);
  const collect=()=>{
    until(s=>s.phase==='parts');
    campaign.update(.05,{p1:{action:true},p2:{action:true}});
    get('.spell-skip').click();
  };
  collect();
  until(s=>s.battle.stage===0&&s.battle.phase==='active');
  assert.equal(campaign.inspect().battle.complete[0],1);
  assert.deepEqual(pair(),['sword','wand']);
  collect();
  until(()=>finished);
  const final=campaign.inspect();
  assert.deepEqual(Array.from(final.boards),boards);
  assert.equal(final.battle.interference.rewrites,1);
  assert.deepEqual(Array.from(final.battle.complete),[2,2,2]);
  assert.equal(w.HellRecords.visible,false);
});

test('record time follows playable steps, not briefings, countdowns, rewards or boss retries',()=>{
  const {w,campaign,body,step,until,get,card}=campaignFixture();
  expand(w);
  const events=[],ticks=[];
  w.HellRecords={begin:mode=>events.push(mode),tick:dt=>ticks.push(dt),
    round:(win,assisted)=>events.push([win,assisted]),result:()=>events.push(card().some(el=>el.textContent==='결계 재도전')?'defeat':'early')};
  w.HellApp.startOutro=()=>events.push('outro');
  const seed=37;
  campaign.start(0,false,null,undefined,body.createState(0),{seed});
  until(s=>s.phase==='play');
  step(1.2);
  assert.deepEqual(ticks,[]);
  campaign.advanceFrame(.1,{p1:{},p2:{}});
  assert.deepEqual(ticks,[.05,.05]);
  campaign.suspend(true);step(.25);campaign.suspend(false);
  for(const stage of [0,1,2]){
    if(stage)until(s=>s.phase==='play');
    assert.ok(campaign.forceOutcome('win'));
    step(.5);
    campaign.update(.05,{p1:{action:true},p2:{action:true}});
    get('.spell-skip').click();
  }
  until(s=>s.battle?.phase==='active');
  assert.deepEqual(ticks,[.05,.05]);
  step(.04);
  assert.deepEqual(ticks,[.05,.05,.04]);
  assert.ok(campaign.sealBossBoard());
  until(s=>s.phase==='parts');
  assert.deepEqual(ticks,[.05,.05,.04]);
  campaign.update(.05,{p1:{action:true},p2:{action:true}});
  get('.spell-skip').click();
  until(s=>s.battle?.phase==='active');
  campaign.forceOutcome('lose');
  assert.deepEqual(events,['story',[true,true],[true,true],[true,true],[false,true],'defeat']);
  card().find(el=>el.textContent==='결계 재도전').click();
  until(s=>s.battle?.phase==='active');
  assert.deepEqual(ticks,[.05,.05,.04]);
  step(.03);
  campaign.forceOutcome('win');
  assert.deepEqual(events,['story',[true,true],[true,true],[true,true],[false,true],'defeat',[true,true],'outro']);
  assert.deepEqual(ticks,[.05,.05,.04,.03]);
});

test('single games, practice, QA and duels neither start nor settle a record',()=>{
  const {w,campaign,body,step,until,card}=campaignFixture();
  expand(w);
  const invalid=()=>assert.fail('non-campaign play wrote to the record');
  w.HellRecords={begin:invalid,tick:invalid,round:invalid,result:invalid};
  campaign.startQA({stage:0,branch:'bellSwing',seed:0,state:body.createState()});
  step();
  campaign.single('bellSwing',0);until(s=>s.phase==='play');
  step(1.2);step();campaign.forceOutcome('lose');
  campaign.duel(0);until(s=>s.battle.phase==='active');
  step();campaign.forceOutcome('lose');
  campaign.start(3,true);until(s=>s.battle.phase==='active');
  step();campaign.forceOutcome('lose');
  let restarted=false;
  w.HellApp.restartStory=()=>{restarted=true;};
  card().find(el=>el.textContent==='처음부터 다시').click();
  assert.ok(restarted);
});

test('classic, cart and witch clocks respect both playable defaults and explicit overrides',()=>{
  const {HellDemoB:demo}=world(modules);
  for(const [stage,endless,seconds] of [[0,false,101],[0,true,28],[1,false,37],[2,false,33],[3,false,83],[3,true,100]]){
    for(const duration of [undefined,12.5]){
      const game=demo.create(stage,['sword','wand'],37,undefined,{duration,endless});
      const expected=duration??seconds;
      assert.equal(game.duration,expected);
      if(stage===3)game.tick(1.2);
      game.tick(.25,{});
      const frame=game.view();
      assert.equal(frame.timeLeft??frame.state.timeLeft,expected-.25);
    }
  }
});

test('remaining time is independent of objective progress in every room and the cart dashboard',()=>{
  const {campaign,body,w,get}=campaignFixture();
  expand(w);
  const gauge=get('.demo-time-gauge'),objective=get('.demo-progress');
  const native=[0,1,2].map(stage=>({stage,id:null,forms:['sword','wand']}));
  for(const {stage,id,forms,cycle} of [...native,...w.HellBranchGames.LIST]){
    const state=body.createState(cycle);
    state.mutations=forms.map((form,i)=>body.MUTATIONS[form]?.seat===i?form:null);
    campaign.startQA({stage,branch:id,state,seed:37});
    const start=campaign.inspect().remaining;
    assert.equal(Number(gauge.getAttribute('aria-valuemax')),start);
    campaign.playLinked(.5,{p1:{},p2:{}},true);
    assert.equal(Number(gauge.getAttribute('aria-valuenow')),start-.5,id);
    assert.equal(Number(objective.getAttribute('aria-valuenow')),0,id);
    if(id===null&&stage===0)assert.equal(get('.cart-clock b').textContent,'1:41');
    else assert.equal(get('.demo-time b').textContent,(start-.5).toFixed(1)+'초');
  }
});

test('the shared boss meter holds on freeze and pause, gains bonus seconds, and resets on retry',()=>{
  const {campaign,body,get,until,card,w}=campaignFixture();
  const gauge=get('.demo-time-gauge');
  const read=()=>['aria-valuenow','aria-valuemax'].map(key=>Number(gauge.getAttribute(key)));
  const advance=(seconds,freeze=false)=>campaign.update(seconds,{p1:{freeze},p2:{}});
  campaign.start(3,false,null,undefined,body.preset('full',0),{quickStart:true,seed:37});
  until(s=>s.battle.phase==='active');
  advance(.5);
  assert.deepEqual(read(),[82.5,83]);
  advance(1,true);
  assert.match(gauge.getAttribute('aria-valuetext'),/시간 정지/);
  campaign.suspend(true);advance(1);campaign.suspend(false);advance(4);
  assert.deepEqual(read(),[82.5,83]);
  advance(.5);
  assert.deepEqual(read(),[82,83]);
  assert.ok(campaign.sealBossBoard());
  until(s=>s.battle.phase==='turn');
  advance(.05);
  assert.deepEqual(read(),[92,93]);
  campaign.forceOutcome('lose');
  w.HellRecords.close();
  card().find(el=>el.textContent==='결계 재도전').click();
  assert.deepEqual(read(),[83,83]);
});

for(const cycle of [2,3,4])test('unchanged curse on route '+(cycle+1)+' counts once and advances without a mutation',()=>{
  const {campaign,body,get,until,step}=campaignFixture(),state=body.createState(cycle);
  const forms=Array.from(body.stageForms[cycle]);
  for(const id of forms)body.applyMutation(state,body.MUTATIONS[id].seat,id);
  campaign.start(2,false,null,[1,1,0],state);
  until(s=>s.phase==='play');
  assert.ok(campaign.forceOutcome('lose'));
  assert.equal(get('.demo-beat-mark').firstElementChild.textContent,'실패!');
  assert.equal(get('.demo-beat').hidden,false);
  assert.equal(body.activeState.get().failures,3);
  assert.deepEqual(Array.from(campaign.inspect().losses),[1,1,1]);
  assert.equal(campaign.inspect().phase,'failure');step(.6);
  assert.equal(campaign.inspect().phase,'failure');step(.6);
  assert.equal(campaign.inspect().stage,3);
  assert.equal(campaign.inspect().phase,'brief');
  assert.deepEqual(Array.from(campaign.inspect().forms,f=>f.id),[0,1].map(i=>forms.find(id=>body.MUTATIONS[id].seat===i)));
});
test('the shield and bellows clear each classic gate and all six classic boss seals',()=>{
  const {HellBodyParts:body,HellDemoB:demo}=world(modules);
  const state=body.createState(2);
  body.applyMutation(state,0,'shield');
  body.applyMutation(state,1,'bellows');
  body.activeState.set(state);
  const dt=.05;
  for(const stage of [0,1,2,3]){
    const game=demo.create(stage,state.mutations,701,null,{boardRewards:true});
    if(stage===0)game.setAutopilot('win');
    const frame=stage===3?game.view().sectors[0]:game.view();
    assert.deepEqual(Array.from(frame.parts??frame.state.mutations,p=>p?.mutation??p),['shield','bellows']);
    assert.deepEqual(Array.from(frame.tools,t=>t.input),['hold','hold']);
    let result;
    for(let f=0;f<240/dt&&!result;f++){
      result=game.tick(dt,stage===0?{}:game.autoInput('win'));
      if(game.pendingReward)game.resumeAfterReward();
    }
    assert.equal(result,'win','classic stage '+stage);
    if(stage===3)assert.ok(game.view().sectors.every(s=>s.sealed&&s.complete===2));
  }
});

test('the witch binds both mismatched seats to the third-cycle final branch',()=>{
  const {HellBranchGames:games,HellDemoB:demo}=world(modules);
  const board=games.LIST.find(b=>!b.success&&b.cycle===2&&b.stage===2);
  assert.ok(board,'no third-cycle gate 3 in the loaded branch registry');
  const battle=demo.create(3,['sword','torch'],7,null,{boardRewards:true,bossBranches:[null,null,board.id]});
  const bindings=new Map();
  let firstClock=null,firstFix=null;
  for(let f=0;f<2400;f++){
    const v=battle.view(),s=v.spell;
    if(s?.fix&&s.holding){
      firstClock??=v.timeLeft;firstFix??=v.elapsed;
      assert.equal(v.timeLeft,firstClock,'the second seat cannot consume time between two changes');
      assert.equal(v.sectors[2].state.elapsed,0,'board moved before both partners were ready');
    }
    if(s?.fix&&v.witchTalk){
      assert.equal(v.witchTalk.text,'리버스 인외!');
      assert.equal(v.witchTalk.form.id,s.result.id);
      bindings.set(s.player,s.result.name);
    }
    if(v.stage===2&&v.forms[0].id==='shield'&&v.forms[1].id==='bellows'){
      assert.deepEqual([bindings.get(0),bindings.get(1)],['방패','풀무']);
      assert.ok(v.elapsed-firstFix<3.7,'two changes should release both players in under four seconds');
      assert.deepEqual(Array.from(v.sectors[2].forms,f=>f.id),['shield','bellows']);
      return;
    }
    if(v.stage!==2&&battle.canSealBoard())battle.sealBoard();
    if(battle.pendingReward)battle.resumeAfterReward();
    battle.tick(.05,{});
  }
  assert.fail('the cycle-2 branch never received the required pair');
});
