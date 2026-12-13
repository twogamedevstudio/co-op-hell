const assert=require('node:assert/strict');
const test=require('node:test');
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const campaignFixture=require('./campaign-fixture.cjs');
const expand=require('./rotation-fixture.cjs');

function boot(storage=new Map()){
  const w={},ctx=vm.createContext({window:w,localStorage:{getItem:k=>storage.get(k)??null,setItem:(k,v)=>storage.set(k,v)}});
  for(const name of ['body-parts','demo-transform-3d','demo-form-tools','cart-crossfire','runaway-cart','branch-minigames','endless','demo-b','demo-campaign']){
    const file=path.join(__dirname,'hellsite','src',name+'.js');
    vm.runInContext(fs.readFileSync(file,'utf8'),ctx,{filename:file});
  }
  let seed=17;
  const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  return {w,body:w.HellBodyParts,games:w.HellBranchGames,start:(registry=w.HellBranchGames)=>w.HellEndless.create(registry,w.HellBodyParts,random)};
}

for(const expanded of [false,true])test(`${expanded?'expanded':'classic'} bag draws every game with legal pairs, no repeats and recent boss boards`,()=>{
  const {start,games,body,w}=boot();
  if(expanded)expand(w);
  const session=start(),parts=body.createState();
  const expected=[...Array.from(games.LIST,m=>m.id),'classic0','classic1','classic2'].sort();
  const seen=[],pairs=new Map(),branches=[];
  let previous,cycles=0;
  while(cycles<4){
    const r=session.next(),n=session.state.round;
    if(n%5===0){
      assert.equal(r.stage,3);
      assert.equal(r.duration,100);
      const recent=[...new Set(branches.slice().reverse())].slice(0,3).reverse();
      const first=recent.at(-3);
      assert.deepEqual(Array.from(r.bossBranches),[games.get(first)?.success?first:null,...recent.slice(-2)]);
    }else{
      const id=r.branch??'classic'+r.stage;
      assert.notEqual(id,previous);previous=id;seen.push(id);
      if(r.branch){
        assert.equal(games.matchForms(id,r.forms),null);
        if(!pairs.has(id))pairs.set(id,new Set());
        pairs.get(id).add(r.forms.join('/'));
        branches.push(id);
      }
      if(seen.length===expected.length){assert.deepEqual(seen.splice(0).sort(),expected);cycles++;}
    }
    if(!r.bossBranches){
      const base=r.branch?games.create(r.branch,r.forms,17).duration:[28,37,33][r.stage];
      assert.ok(r.duration>=base*2/3&&r.duration<=base);
      assert.ok(r.needed===2||r.needed===3);
      if(n===1)assert.deepEqual([r.duration,r.needed],[Math.round(base*7.6)/10,2]);
      if(n>=30)assert.deepEqual([r.duration,r.needed],[Math.round(base*9.3)/10,3]);
    }
    session.finish(true,parts);
  }
  for(const [id,forms] of pairs){
    const [a,b]=games.requiredForms(id);
    assert.deepEqual([...forms].sort(),Array.from(a,x=>Array.from(b,y=>x+'/'+y)).flat().sort());
  }
});

test('a new registry entry and new accepted object enter the draw without a campaign edit',()=>{
  const {games,body,start}=boot(),entry={stage:1,id:'newGame'};
  const registry={LIST:[...games.LIST,entry],requiredForms:id=>id===entry.id?[['newObject'],['wand']]:games.requiredForms(id)};
  const session=start(registry);
  for(let n=0;n<=registry.LIST.length+6;n++){
    const r=session.next();
    if(r.branch===entry.id){assert.deepEqual(Array.from(r.forms),['newObject','wand']);return;}
    session.finish(true,body.createState());
  }
  assert.fail('new registry entry was not drawn');
});

test('loss removes one part from the fuller seat; fifth-round boss restores a life; empty lives end the run',()=>{
  const {body,start,games}=boot(),s=start(),parts=body.createState();
  body.grant(parts,0,'leftLeg');body.grant(parts,1,'leftArm');body.grant(parts,1,'rightArm');
  s.next();const loss=s.finish(false,parts);
  assert.equal(s.state.lives,2);
  assert.equal(loss[0],null);assert.ok(['leftArm','rightArm'].includes(loss[1]));
  assert.ok(!parts.parts[1].includes(loss[1]));assert.deepEqual(Array.from(parts.parts[0]),['leftLeg']);
  for(let i=2;i<=10;i++){const r=s.next();assert.equal(r.stage===3,i%5===0);s.finish(i!==10,parts);assert.equal(s.state.lives,i<5||i===10?2:3);}
  for(let i=0;i<2;i++){s.next();s.finish(false,parts);}
  assert.equal(s.state.over,true);assert.equal(s.state.cleared,8);assert.equal(s.next(),null);
  const retry=start();assert.equal(retry.state.lives,3);
  const first=retry.next(),base=first.branch?games.create(first.branch,first.forms,17).duration:[28,37,33][first.stage];
  assert.equal(first.duration,Math.round(base*7.6)/10);
});

test('full seats get points, best survives reload, and ending an Endless session restores Story exactly',()=>{
  const storage=new Map([['hell.run.cycle','1']]),{body,start}=boot(storage);
  const story=body.activeState.set(body.preset('oneFail',1)),saved=JSON.stringify(story);
  const restore=body.activeState.isolate(),s=start(),parts=body.activeState.get();
  for(const id of body.ORDER)body.grant(parts,0,id);
  s.next();s.finish(true,parts);assert.equal(s.state.score,2);
  for(const id of body.ORDER)body.grant(parts,1,id);
  s.next();s.finish(true,parts);assert.equal(s.state.score,5);
  for(let i=0;i<3;i++){s.next();s.finish(false,parts);}
  restore();assert.equal(body.activeState.get(),story);assert.equal(JSON.stringify(story),saved);
  assert.equal(storage.get('hell.run.cycle'),'1');assert.equal(boot(storage).start().state.best,5);
  assert.equal(s.state.cleared,2);assert.equal(s.state.bestWins,2);assert.equal(s.state.record,true);
  assert.equal(boot(storage).w.HellEndless.bestWins(),2);
  assert.equal(body.getCycle(),1);assert.equal(body.nextCycle(0x80000000),2);
});

test('wins are independent of legacy points, stale sessions, assists and unavailable storage',()=>{
  const key='hell.endless.bestWins',legacy='hell.endless.best',storage=new Map([[legacy,'30']]);
  const {body,start,w}=boot(storage);
  const finish=(s,n,assist=-1)=>{
    const state=body.createState();
    for(let i=0;i<n+3;i++){
      assert.ok(s.next());s.finish(i<n,state,i===assist);
    }
    assert.equal(s.state.over,true);assert.equal(s.next(),null);
    return s.state;
  };
  assert.equal(w.HellEndless.bestWins(),0);
  const slow=start(),a=finish(start(),4);
  assert.equal(a.bestWins,4);assert.equal(a.best,30);assert.equal(a.record,true);
  assert.equal(w.HellEndless.bestWins(),4);
  assert.equal(finish(slow,2).bestWins,4);
  assert.equal(finish(start(),4).record,false);
  assert.equal(finish(start(),7,1).record,false);
  assert.equal(storage.get(key),'4');assert.equal(storage.get(legacy),'30');
  for(const raw of ['-2','4.7','oops','9007199254740992','Infinity']){
    storage.set(key,raw);assert.equal(w.HellEndless.bestWins(),0);
  }
  const blocked=boot({get(){throw Error('no storage');},set(){throw Error('no storage');}});
  assert.equal(finish(blocked.start(),2).bestWins,2);
});

test('actual compact classic courses and registry games honor both Endless rule tiers and can clear',()=>{
  const {w,games}=boot();
  expand(w);
  for(const needed of [2,3]){
    const duration=needed===2?75:45;
    for(const {stage,id,forms} of [...games.LIST,...[0,1,2].map(stage=>({stage,forms:['sword','wand']}))]){
      const game=w.HellDemoB.create(stage,forms,3,null,{endless:true,branchId:id,needed,duration});
      assert.equal(game.duration,duration);assert.equal(game.view().needed,needed);
      if(stage===0)game.setAutopilot('win');
      let result;
      for(let f=0;!result&&f<(duration+3)*30;f++)result=game.tick(1/30,stage===0?{}:game.autoInput('win'));
      assert.equal(result,'win',`${id??stage} × ${needed}`);
    }
  }
});

test('each fifth-round boss leaves time after every ordered recent-board combination',()=>{
  const {w,games,body,start}=boot(),session=start(),parts=body.createState();
  const ids=Array.from(games.LIST,g=>g.id);
  let smallest=Infinity,count=0;
  for(let round=1;round<=20;round++){
    const r=session.next();
    if(r.bossBranches){
      const histories=[[],...ids.flatMap(a=>[[a],...ids.filter(b=>a!==b).map(b=>[a,b])])];
      for(const recent of histories)for(const seed of [round,round+701]){
        const game=w.HellDemoB.create(3,r.forms,seed,null,{endless:true,duration:r.duration,needed:r.needed,bossBranches:[null,...recent]});
        assert.deepEqual(Array.from(game.view().sectors,s=>s.branchId).filter(Boolean),recent);
        let result;
        for(let f=0;!result&&f<300/.05;f++)result=game.tick(.05,game.autoInput('win'));
        const left=game.view().timeLeft,label=`round ${round} ${recent} seed ${seed}`;
        assert.equal(result,'win',label);
        assert.ok(left>=5,`${label}: only ${left.toFixed(1)} seconds left`);
        smallest=Math.min(smallest,left);count++;
      }
    }
    session.finish(true,parts);
  }
  console.log(`${count} boss clears; minimum active time remaining ${smallest.toFixed(1)} s`);
});

test('only an unassisted campaign records its score, and returning to title restores Story',()=>{
  for(const tool of ['none','pass','titleForce','titleAuto','force','auto','toggle']){
    const {w,body,campaign,get,storage,writes,until,card}=campaignFixture();
    const calls=[];
    w.HellRecords={begin:mode=>calls.push(mode),tick(){},round:(win,assisted)=>calls.push([win,assisted]),
      result:()=>calls.push(card().some(el=>el.textContent==='타이틀로')?'end':'early')};
    const story=body.activeState.set(body.preset('oneFail',1)),saved=JSON.stringify(story);
    const create=w.HellDemoB.create;
    let room=0;
    w.HellDemoB.create=(...args)=>{
      const game=create(...args),outcome=++room===1?'win':'lose';
      game.tick=()=>outcome;
      return game;
    };
    get('endlessMode').click();
    function pass(checked){get('optionsBtn').click();get('passCheck').onchange({target:{checked}});get('popClose').click();}
    if(tool==='pass')pass(true);
    if(tool.startsWith('title')){
      get('optionsBtn').click();get(tool==='titleForce'?'debugForceWin':'debugAutoWin').click();
    }else get('startBtn').click();
    assert.notEqual(body.activeState.get(),story);
    body.activeState.set(body.preset('full'));
    if(tool==='pass'){
      until(s=>s.phase==='result');
      assert.ok(card().some(n=>n.textContent==='실제 결과 · 성공'));
      card().find(n=>n.textContent==='성공 처리').click();
      pass(false);
    }
    until(s=>s.endless.state.round===2&&s.phase==='brief');
    assert.equal(campaign.inspect().endless.state.score,3);
    if(tool==='force')campaign.forceOutcome('lose');
    if(tool==='auto')campaign.startAutoplay('lose');
    if(tool==='toggle'){pass(true);pass(false);}
    until(s=>s.phase==='summary');
    assert.deepEqual(calls.map(v=>Array.isArray(v)?v[0]:v),['endless',true,false,false,false,'end']);
    assert.equal(calls.at(-2)[1],tool!=='none');
    assert.equal(storage.get('hell.endless.best'),tool==='none'?'3':'1',tool);
    assert.equal(writes.filter(k=>k==='hell.endless.best').length,Number(tool==='none'),tool);
    assert.equal(storage.get('hell.endless.bestWins'),tool==='none'?'1':undefined,tool);
    assert.equal(writes.filter(k=>k==='hell.endless.bestWins').length,Number(tool==='none'),tool);
    assert.equal(card().some(n=>n.textContent?.includes('테스트 기록 제외')),tool!=='none',tool);
    card().find(n=>n.textContent==='타이틀로').click();
    assert.equal(campaign.inspect(),null);assert.equal(get('titleView').hidden,false);
    assert.equal(body.activeState.get(),story);assert.equal(JSON.stringify(story),saved);
    assert.equal(storage.get('hell.run.cycle'),'1');
  }
});

test('a drawn registry room runs its own game even at cart, boss and future stage numbers',()=>{
  for(const stage of [0,3,7]){
    const {w,campaign,get,until}=campaignFixture(),games=w.HellBranchGames,original=games.LIST[0];
    const meta={...original,id:'future',stage};
    let ticks=0;
    w.HellBranchGames={...games,LIST:[meta],get:id=>id===meta.id?meta:games.get(id),
      requiredForms:()=>games.requiredForms(original.id),
      create(id,...args){
        assert.equal(id,meta.id);
        const game=games.create(original.id,...args),tick=game.tick;
        game.tick=(...input)=>{ticks++;return tick(...input);};return game;
      }};
    get('endlessMode').click();get('startBtn').click();
    until(()=>ticks>0);
    assert.equal(campaign.inspect().round.branch,meta.id);
    assert.equal(campaign.isBoss,false);
    assert.ok(campaign.inspect().remaining<campaign.inspect().round.duration);
    campaign.exit();
  }
});
