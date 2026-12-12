const assert=require('node:assert/strict');
const test=require('node:test');
const campaignFixture=require('./campaign-fixture.cjs');

test('the first witch arrival holds the countdown, skips locally and over the link, and is not replayed on retry',()=>{
  for(const mode of ['watch','skip','linked']){
    const {campaign,body,get,step,until,card}=campaignFixture();
    campaign.start(3,false,null,undefined,body.preset('mid'),{quickStart:true,seed:0});
    const initial=campaign.inspect().remaining;
    step(1.5);
    assert.equal(campaign.inspect().battle.phase,'countdown');
    assert.equal(get('.spell-skip').hidden,false);
    assert.equal(get('.demo-beat').hidden,true);
    if(mode==='linked')campaign.playLinked(.02,{p1:{skip:true},p2:{}},false);
    else if(mode==='skip')get('.spell-skip').click();
    else until(()=>get('.spell-skip').hidden);
    assert.equal(get('.demo-beat-mark').firstElementChild.textContent,'3');
    assert.equal(campaign.inspect().remaining,initial);
    until(s=>s.battle.phase==='active');
    campaign.forceOutcome('lose');
    card().find(el=>el.textContent==='결계 재도전').click();
    assert.equal(get('.spell-skip').hidden,true);
    step(1.5);
    assert.equal(campaign.inspect().battle.phase,'active');
  }
});

test('only a complete party recovers before equipping and attacking the witch',()=>{
  for(const full of [true,false]){
    const {w,body}=campaignFixture();
    body.activeState.set(body.preset(full?'full':'mid',0));
    const game=w.HellDemoB.create(3,['barrel','bucket'],12,null,{boardRewards:true});
    const cues=[];
    let result;
    for(let i=0;i<2400&&!result;i++){
      if(game.canSealBoard())game.sealBoard();
      if(game.pendingReward)game.resumeAfterReward();
      const finishing=game.view().phase==='finishing';
      result=game.tick(.05,{p1:{},p2:{}});
      if(!finishing)continue;
      const frame=game.view();
      assert.equal(!!frame.trueEnding,full);
      for(const {sound} of frame.sfxEvents){
        if(sound==='coopCombo')assert.deepEqual(Array.from(frame.forms,f=>f.id),['sword','wand']);
        cues.push(sound);
      }
    }
    assert.equal(result,'win');
    assert.deepEqual(cues,full?
      ['spell','cartUpgrade','note2','coopCombo','spell','hit','forgeClang','wardBreak']:
      ['note2','spell','hit']);
  }
});

test('a skipped failure keeps its one mutation; the same seed reproduces the story while the next failure varies',()=>{
  function play(seed){
    const {campaign,body,get,step,until}=campaignFixture();
    campaign.start(0,false,null,undefined,body.createState(0),{seed,quickStart:true});
    const scenes=[];
    for(const stage of [0,1]){
      until(s=>s.phase==='play');
      campaign.forceOutcome('lose');
      step(1);
      const cue=campaign.inspect().witchTalk;
      assert.equal(cue.kind,'fail');
      assert.equal(cue.player,0);
      scenes.push(cue.vignette);
      get('.spell-skip').click();
      assert.equal(campaign.inspect().stage,stage+1);
      assert.equal(body.activeState.get().failures,stage+1);
      assert.deepEqual(Array.from(campaign.inspect().forms,f=>f.id),[stage?'rope':'barrel','wand']);
    }
    assert.notEqual(...scenes);
    return scenes;
  }
  assert.deepEqual(play(0),play(0));
  assert.equal(new Set([0,1,2,3,4].map(seed=>play(seed)[0])).size,5);
});

test('only missing parts are offered, and stale online choices cannot replace a recovered limb',()=>{
  const {campaign,card,body,get,until}=campaignFixture();
  const state=body.preset('full',0);
  state.parts[0]=state.parts[0].filter(id=>!['leftLeg','rightArm'].includes(id));
  campaign.start(1,false,null,undefined,state,{quickStart:true,seed:0});
  campaign.forceOutcome('win');
  const choices=()=>card().filter(el=>el.dataset.part);
  assert.deepEqual(choices().map(el=>el.dataset.part).sort(),['leftLeg','rightArm']);
  campaign.playLinked(.02,{p1:{part:body.ORDER.indexOf('torso')+1},p2:{}},false);
  assert.equal(campaign.inspect().phase,'parts');
  campaign.update(.02,{p1:{down:true,action:true},p2:{}});
  assert.equal(campaign.inspect().phase,'combine');
  get('.spell-skip').click();
  until(s=>s.phase==='play');
  campaign.forceOutcome('win');
  assert.deepEqual(choices().map(el=>el.dataset.part),['rightArm']);
  choices()[0].click();
  get('.spell-skip').click();
  assert.equal(body.isComplete(),true);
});
