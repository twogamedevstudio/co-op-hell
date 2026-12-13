const assert=require('node:assert/strict');
const test=require('node:test');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const campaignFixture=require('./campaign-fixture.cjs');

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
  for(const stage of [1,2]){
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
