'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fixture=require('./campaign-fixture.cjs');
const expand=require('./rotation-fixture.cjs');

function session(){
  const game=fixture(),{w,card}=game;
  let shown;
  w.HellPlayerFeedback={
    open(items){shown=items;},
    close(){shown=null;},
    get visible(){return !!shown;}
  };
  const contents=node=>[node,...node.children.flatMap(contents)];
  function feedback(){
    const choices=w.HellRecords.visible?contents(w.HellRecords.root):card();
    const entry=choices.find(el=>el.textContent==='피드백');
    assert.ok(entry,'no feedback action on the active screen');
    entry.click();
    return Array.from(shown);
  }
  return {...game,feedback,close:w.HellPlayerFeedback.close};
}

test('one-board feedback uses playable seconds and the witch starts a fresh history',()=>{
  const {campaign,w,feedback,until,step}=session();
  campaign.single('steamSluice',37);
  assert.equal(campaign.feedback,null);
  until(s=>s.phase==='play');
  campaign.suspend(true);step(10);campaign.suspend(false);
  until(s=>s.phase==='summary');
  const [item]=feedback();
  assert.deepEqual([item.gameId,item.mode,item.outcome,item.online,item.seconds,item.needed,...item.forms],
    ['steamSluice','single','lose',false,w.HellBranchGames.get('steamSluice').duration,3,'sword','bucket']);
  campaign.duel(37);
  assert.equal(w.HellPlayerFeedback.visible,false);
  assert.equal(campaign.feedback,null);
  until(s=>s.phase==='summary');
  assert.deepEqual(feedback().map(i=>[i.gameId,i.mode,i.needed]),[['witch','single',3]]);
});

test('a failed gate records its pre-curse pair; retry replaces the defeat before returning to title',()=>{
  const {campaign,w,body,until,card,get,feedback,close}=session();
  campaign.start(0,false,null,undefined,body.createState(0),{seed:37});
  until(s=>s.stage===1&&s.phase==='brief');
  assert.deepEqual(feedback().map(i=>[i.gameId,...i.forms]),[['gate-1','sword','wand']]);
  close();
  for(const stage of [2,3])until(s=>s.stage===stage&&s.phase==='brief');
  until(s=>s.phase==='defeat');
  assert.equal(w.HellRecords.visible,true);
  const route=feedback();
  assert.equal(route[0].outcome,'lose');
  assert.deepEqual(route.map(i=>i.gameId),['witch','ghostTether','barrelBlast','gate-1']);
  close();w.HellRecords.close();
  let boss,finishOutro;
  const create=w.HellDemoB.create;
  w.HellDemoB.create=(...args)=>boss=create(...args);
  w.HellIntro={startOutro(done){finishOutro=done;},stop(){}};
  card().find(el=>el.textContent==='결계 재도전').click();
  until(s=>s.battle.phase==='active');
  for(let frame=0;!finishOutro;frame++){
    assert.ok(frame<3000&&!w.HellRecords.visible,'retry did not reach the ending');
    const {phase}=campaign.inspect();
    if(phase==='combine'){get('.spell-skip').click();continue;}
    campaign.update(.05,phase==='parts'?{p1:{action:true},p2:{action:true}}:boss.autoInput('win'),.05,false);
  }
  finishOutro();
  const final=feedback();
  assert.deepEqual(final.map(i=>i.gameId),route.map(i=>i.gameId));
  assert.deepEqual([final[0].mode,final[0].outcome],['story','win']);
  w.HellRecords.close();
  assert.equal(w.HellRecords.visible,true);
  close();w.HellRecords.close();
  assert.equal(campaign.inspect(),null);
  assert.equal(campaign.feedback,null);
});

test('winless endless keeps the played alternate forms on both the record and result screens',()=>{
  const {campaign,w,until,feedback,close}=session();
  expand(w);
  campaign.startEndless({seed:37});
  const expected=[];
  for(const round of [1,2,3]){
    until(s=>s.endless.state.round===round&&s.phase==='brief');
    if(round>1){
      assert.deepEqual(feedback().map(i=>i.gameId),expected.map(([id])=>id));
      close();
    }
    const {branch,stage,forms,needed,duration}=campaign.inspect().round;
    expected.unshift([branch??'gate-'+(stage+1),'endless','lose',needed,Math.round(duration),...forms]);
    until(s=>s.phase==='play');
  }
  until(s=>s.phase==='summary');
  assert.equal(w.HellRecords.visible,true);
  const entries=()=>feedback().map(i=>[i.gameId,i.mode,i.outcome,i.needed,i.seconds,...i.forms]);
  assert.deepEqual(entries(),expected);
  close();w.HellRecords.close();
  assert.deepEqual(entries(),expected);
});

test('QA and forced results do not become player feedback',()=>{
  const {campaign,w,body,until}=session();
  let qa;
  w.HellApp.qaResult=result=>{qa=result;};
  campaign.startQA({stage:1,branch:'barrelBlast',seed:37,state:body.preset('oneFail',0)});
  until(()=>qa);
  assert.equal(campaign.feedback,null);
  campaign.single('barrelBlast',37);
  campaign.forceOutcome('win');
  assert.equal(campaign.feedback,null);
});
