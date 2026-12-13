'use strict';
const assert=require('node:assert/strict');
const test=require('node:test');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const {record,follow}=require('./audit-duet-sync.cjs');
const ids=['bladePrism','runeAnvil','blinkSlash','meteorParry','twinSeal'];
const seeds=[0,1,7,42,137,0x40000013,0x87352613,0xdeadbeef,0xffffffff];
const dt=1/60,native=['sword','wand'];
const w={matchMedia:()=>({matches:false}),addEventListener(){},HellMinis:{games:[]}};
const document={querySelectorAll:()=>[]};
const context=vm.createContext({window:w,document,localStorage:{getItem:()=>null}});
function load(file){
  const filename=path.join(__dirname,'hellsite','src',file+'.js');
  vm.runInContext(fs.readFileSync(filename,'utf8'),context,{filename});
}
for(const file of ['render3d','models3d','world3d','body-parts','demo-models-3d','demo-transform-3d','demo-form-tools',
  'cart-crossfire','runaway-cart','witch-dialogue','branch-minigames-3d','success-minigames-3d','branch-minigames',
  'success-minigames','demo-b','demo-campaign','endless','duet-sync','qa-lab'])load(file);
const {HellBranchGames:games,HellBranchGames3D:render,HellBodyParts:body,HellDemoB:demo}=w;
const make=(id,seed=7,boss=false)=>demo.create(games.get(id).stage,native,seed,null,{branchId:id,boss});
function play(game,mode){
  let result;
  for(let i=0;!result&&i<(game.duration+2)*60;i++)result=game.tick(dt,game.autoInput(mode));
  return {result,...game.view().state};
}
function until(game,ready,controls=()=>game.autoInput('win')){
  for(let i=0;i<game.duration*60;i++){
    const v=game.view();
    if(ready(v))return v;
    if(game.tick(dt,controls()))break;
  }
  assert.fail(game.name+' did not reach '+ready);
}

test('every cycle draws all ordered success pairs uniformly without a collision',()=>{
  assert.deepEqual(Array.from(games.SUCCESS_LIST,m=>m.id).sort(),ids.slice().sort());
  for(const id of ids){
    assert.equal(games.matchForms(id,native),null);
    for(const pair of [['shield','wand'],['sword','umbrella']])assert.ok(games.matchForms(id,pair));
  }
  for(let cycle=0;cycle<5;cycle++){
    const n=4096,counts=[new Map(),new Map()],pairs=new Set();
    for(let j=0;j<n;j++){
      const seed=Math.floor((cycle+(j+.5)/n)*4294967296/5);
      assert.equal(body.cycleForSeed(seed),cycle);
      const pair=[1,2].map(stage=>games.pickSuccess(stage,seed));
      assert.notEqual(pair[0],pair[1]);
      pairs.add(pair.join('/'));
      pair.forEach((id,index)=>{
        assert.ok(ids.includes(id));assert.equal(games.pickSuccess(index+1,seed|0),id);
        counts[index].set(id,1+(counts[index].get(id)??0));
      });
    }
    assert.equal(pairs.size,20);
    for(const draw of counts)for(const id of ids){
      const share=draw.get(id)/n;
      assert.ok(share>.16&&share<.24,`${cycle} ${id}: ${share}`);
    }
  }
});

for(const id of ids){
  test(`${id}: three shatters normally and two in a boss, with a tight clock`,()=>{
    for(const boss of [false,true]){
      const runs=seeds.map(seed=>{
        const s=play(make(id,seed,boss),'win');
        assert.equal(s.result,'win',`${id} ${seed} ${boss}`);
        assert.equal(s.complete,boss?2:3);
        return s;
      });
      const mean=key=>runs.reduce((sum,s)=>sum+s[key],0)/runs.length;
      assert.ok(mean('timeLeft')>=7&&mean('timeLeft')<=18);
      console.log(`${id} ${boss?'boss':'normal'} n=${runs.length} clear=${mean('done').toFixed(2)}s left=${mean('timeLeft').toFixed(2)}s`);
    }
  });
  test(`${id}: fumbled inputs lose by timeout, never by a spurious score`,()=>{
    for(const boss of [false,true])for(const seed of [0,0xffffffff]){
      const s=play(make(id,seed,boss),'lose');
      assert.equal(s.result,'lose');assert.equal(s.timeLeft,0);assert.equal(s.complete,0);
    }
  });
  test(`${id}: following billboard keys wins and replays on both 60 Hz input timelines`,()=>{
    const build=()=>make(id,137);
    const tape=record(build),copies=[build(),build()];
    const results=copies.map(game=>{
      const checkpoints=[];
      let outcome;
      for(const [n,[a,b]] of tape.entries()){
        outcome=game.tick(dt,{p1:w.HellDuetSync.unpack(a,0),p2:w.HellDuetSync.unpack(b,1)});
        if(n%60===0||outcome)checkpoints.push(JSON.stringify(game.view()));
      }
      assert.equal(outcome,'win');
      return checkpoints;
    });
    assert.deepEqual(results[0],results[1]);
  });
}

test('premature prism slashes recoil; a stationary beam loses charge to shadows',()=>{
  const game=make('bladePrism');
  until(game,v=>v.prompts[0]?.wait);
  game.tick(dt,{p1:{action:true}});
  const {state:s}=game.view();
  assert.ok(s.actors[0].stun>0);assert.equal(s.complete,0);
  until(game,v=>v.state.charge>.15);
  const hold=()=>({p2:{held:true}});
  until(game,v=>v.state.blocked,hold);
  const charge=s.charge;
  game.tick(dt,hold());
  assert.ok(s.charge<charge);
});
test('runeAnvil: delayed billboard corrections keep the rune in reach through the strike',()=>{
  for(const boss of [false,true]){
    const game=make('runeAnvil',137,boss),queue=[];
    let prior=[0,0],result;
    for(let frame=0;!result&&frame<(game.duration+2)*60;frame++){
      if(frame%8===0)prior=prior.map((mask,i)=>follow(game.view(),i,mask));
      queue.push(prior);
      prior=prior.map(mask=>mask&31);
      const [a,b]=frame<25?[0,0]:queue.shift();
      result=game.tick(dt,{p1:w.HellDuetSync.unpack(a,0),p2:w.HellDuetSync.unpack(b,1)});
    }
    assert.equal(result,'win',boss?'boss':'normal');
  }
});
test('runeAnvil: holding away from the rune breaks the cast and drains charge',()=>{
  const game=make('runeAnvil');
  const {state:s}=until(game,v=>v.state.charge>.5);
  const away={held:true,x:Math.sign(s.actors[1].x-s.goals[1][0])||1};
  until(game,v=>!v.state.casting||v.state.ready,()=>({p2:away}));
  assert.equal(s.ready,false);
  until(game,v=>v.state.charge===0,()=>({p2:away}));
});
test('early and missed rune strikes cost the orb but allow a new summon',()=>{
  const game=make('runeAnvil');
  until(game,v=>v.state.charge>.5&&v.prompts[0].wait);
  game.tick(dt,{p1:{action:true},p2:{held:true}});
  assert.equal(game.view().state.charge,0);
  until(game,v=>v.state.ready);
  until(game,v=>v.state.charge===0,()=>({p2:game.autoInput().p2}));
  assert.equal(game.view().state.complete,0);
  assert.equal(play(game,'win').result,'win');
});
test('a sword without a back portal cannot bypass the knight shield',()=>{
  const game=make('blinkSlash');
  until(game,v=>v.prompts[1].ready);
  const {state:s}=game.view();
  until(game,v=>v.state.actors[0].stun>0,()=>({
    p1:{x:Math.sign(s.target[0]-s.actors[0].x),y:Math.sign(s.target[1]-s.actors[0].y),action:true},
  }));
  assert.equal(s.complete,0);
  assert.equal(s.portal,0);
});
test('an uncaught meteor staggers the nearby swordsman instead of awarding a hit',()=>{
  const game=make('meteorParry');
  const {state:s}=until(game,v=>v.state.delay>0,()=>({p1:game.autoInput().p1}));
  assert.ok(s.actors[0].stun>0);assert.equal(s.complete,0);
});
test('releasing either crest breaks resonance; a laser pushes the channeler away',()=>{
  for(const key of ['p1','p2']){
    const game=make('twinSeal');
    const {state:s}=until(game,v=>v.state.charge>.25);
    const charge=s.charge;
    game.tick(dt,{[key]:{held:true}});
    assert.ok(s.charge<charge);
    const before=s.actors.map(a=>[a.x,a.y]);
    until(game,v=>v.state.actors.some(a=>a.stun>0),()=>({}));
    assert.notDeepEqual(s.actors.map(a=>[a.x,a.y]),before);
    assert.equal(s.complete,0);
  }
});

test('real room, preview and rotor geometry are finite and the guide draws both seats',()=>{
  const text=[],canvas={width:960,height:540,getBoundingClientRect:()=>({width:960,height:540,top:0,left:0})};
  const ctx=new Proxy({canvas,measureText:t=>({width:t.length*8}),fillText:t=>text.push(t)},{get:(o,k)=>o[k]??(()=>{})});
  let stage;
  w.Hell3D.stage=()=>stage;
  const capture=draw=>{
    const {vertices}=w.Hell3D.capture(scene=>{
      stage={scene,canvas};scene.end=()=>{};
      draw(scene);
    });
    assert.ok(vertices.length>0&&vertices.every(Number.isFinite));
  };
  for(const id of ids){
    const game=make(id);
    text.length=0;
    capture(()=>assert.equal(game.draw(ctx),true));
    assert.ok(text.includes('1P')&&text.includes('2P'),id);
    capture(scene=>render.drawDemo(scene,id,native,1.6,false));
    until(game,v=>v.state.casting);
    capture(scene=>assert.ok(render.drawSector(scene,id,game.view(),true,0).every(Number.isFinite)));
    until(game,v=>v.state.complete===1);
    capture(scene=>render.drawSector(scene,id,game.view(),true,0));
  }
});

test('the rotating witch seals mixed boards, retains credit, and rewrites only into a different pair',()=>{
  const kinds=new Set(),played=new Set();
  for(let i=0;i<ids.length*2;i++){
    const success=i<ids.length;
    const boards=success?[null,ids[i],ids[(i+1)%ids.length]]:[null,'barrelBlast','ghostTether'];
    const battle=demo.create(3,success?['shield','bellows']:native,110+i,null,
      {bossBranches:boards,interference:true,boardRewards:true});
    let result,original,changed=false;
    for(let f=0;!result&&f<180*60;f++){
      const v=battle.view(),sector=v.sectors[v.stage];
      if(v.phase==='active'&&sector.branchId){
        played.add(sector.branchId);
        assert.equal(games.matchForms(sector.branchId,v.forms),null);
      }
      if(v.interference.warning==='rewrite')original=Array.from(v.forms,f=>f.id);
      if(v.spell?.rewrite&&sector.branchId===v.interference.target){
        assert.ok(!boards.includes(sector.branchId));
        assert.equal(sector.complete,1);
        assert.notDeepEqual(Array.from(v.forms,f=>f.id),original);
        assert.equal(games.matchForms(sector.branchId,v.forms),null);
        kinds.add(!!games.get(sector.branchId).success);changed=true;
      }
      if(battle.pendingReward)battle.resumeAfterReward();
      result=battle.tick(dt,battle.autoInput('win'));
    }
    assert.equal(result,'win',boards.join('/'));
    assert.ok(changed);assert.equal(battle.view().interference.rotations,1);
    assert.ok(battle.view().sectors.every(s=>s.sealed&&s.complete===2));
  }
  assert.ok(ids.every(id=>played.has(id)));assert.equal(kinds.size,2);
});

test('the Endless bag and QA catalog offer each success board once alongside the classics',()=>{
  const qa=w.HellQALab.catalog().current;
  const session=w.HellEndless.create(games,body,()=>.31),state=body.createState(),bag=[];
  for(let i=0;i<22;i++){
    const room=session.next();
    if(room.stage!==3)bag.push(room.branch??'gate-'+(room.stage+1));
    if(ids.includes(room.branch))assert.deepEqual(Array.from(room.forms),native);
    session.finish(true,state);
  }
  for(const id of [...ids,'gate-1','gate-2','gate-3']){
    assert.equal(bag.filter(key=>key===id).length,1,id);
    assert.equal(qa.filter(item=>item.id===id).length,1,id);
  }
});
