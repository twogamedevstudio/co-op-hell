const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');

function stage(lowMotion=false){
  const moods=[],noop=()=>{};
  const surface=props=>new Proxy(props,{get:(o,k)=>o[k]??noop});
  const scene=surface({
    ink:surface({group:(_,paint)=>paint(),point:p=>p}),
    viewHeight:540,viewWidth:960,lens:1.6,eye:[0,13,18],f:[0,0,-1],r:[1,0,0],up:[0,1,0],
    project:()=>({x:480,y:270,depth:14,visible:true})
  });
  const ctx=surface({canvas:{width:960,height:540,getBoundingClientRect:()=>({width:960,height:540})},
    measureText:text=>({width:String(text).length*8}),createRadialGradient:()=>({addColorStop:noop})});
  const window={HellDisplay:{lowMotion},Hell3D:{stage:()=>({scene,canvas:ctx.canvas}),present:noop,
    playfieldBounds:()=>({left:0,top:0,right:960,bottom:540}),hudFloor:()=>0},
    HellDemoScenes:{chamberGlow:noop,chamberHUD:noop},HellDemoTransform3D:{showPlayer:()=>true,showProp:()=>true},
    HellDemoModels3D:{hero:(_,form,pose)=>{moods[pose.player]=pose.mood;},chamberSize:(_,size)=>size,prop:noop}};
  const context=vm.createContext({window});
  for(const file of ['demo-form-tools','cart-crossfire','runaway-cart','branch-minigames','demo-b','demo-tool-effects-3d',
    'runaway-cart-3d','branch-minigames-3d','demo-mine-forge-3d','demo-prison-3d']){
    vm.runInContext(fs.readFileSync(path.join(__dirname,'hellsite','src',file+'.js'),'utf8'),context,{filename:file});
  }
  const faces=(game,result,upgrade)=>{
    moods.length=0;
    game.draw(ctx,result,null,{showPrompts:false,upgrade});
    return moods.slice();
  };
  const core=n=>window.HellDemoB.create(n,['sword','wand'],7);
  const branch=id=>window.HellBranchGames.create(id,window.HellBranchGames.get(id).forms,7);
  return {core,branch,faces,upgrade:window.HellDemoUpgrade3D};
}

test('a mistimed drum hit disappoints the drummer, surprises the partner and clears on recovery',()=>{
  const {branch,faces}=stage(true),game=branch('ghostDrum');
  game.tick(1/60,{p2:{action:true}});
  assert.deepEqual(faces(game),['shock','lose']);
  game.tick(.5,{p1:{held:true}});
  assert.deepEqual(faces(game),['action',undefined]);
});

test('a turret hit hurts only the stunned player; defeat takes precedence',()=>{
  const {branch,faces}=stage(),game=branch('shieldVolley'),s=game.view().state;
  s.hits[1]=s.elapsed;s.stun[1]=s.elapsed+1;
  s.feedback[1]={at:s.elapsed,point:[400,300],good:false,label:'!'};
  assert.deepEqual(faces(game),['shock','hurt']);
  assert.deepEqual(faces(game,'lose'),['lose','lose']);
});

test('every branch celebrates a shared score even with both tools active',()=>{
  const {branch,faces}=stage();
  for(const id of ['barrelBlast','lanternLabyrinth','shieldVolley','ghostTether','steamSluice','sledGale',
    'magnetCrane','ghostDrum','duckParade','cakeFlight']){
    const game=branch(id),s=game.view().state;
    game.tick(1/60,{p1:{held:true},p2:{held:true}});
    Object.assign(s,{flash:1,scoredAt:s.elapsed});
    assert.deepEqual(faces(game),['cheer','cheer'],id);
  }
});

test('cart impacts outrank attacks, and a successful crossing rewards both riders',()=>{
  const {core,faces}=stage(),game=core(0),s=game.view().state;
  s.hit=1;s.attack[0]=1;
  assert.deepEqual(faces(game),['hurt','hurt']);
  s.hit=0;s.events.push({type:'land',kind:'pit',at:s.elapsed});
  assert.deepEqual(faces(game),['cheer','cheer']);
});

test('a missed forge strike and a successful synchronized strike have different reactions',()=>{
  const {core,faces}=stage(),game=core(1),s=game.view().state;
  s.phase='strike';
  game.tick(1/60,{p1:{action:true}});
  assert.deepEqual(faces(game),['lose','shock']);
  s.flash=.4;
  assert.deepEqual(faces(game),['cheer','cheer']);
});

test('a bridge fall hurts the fallen player; the pair celebrates earning a key',()=>{
  const {core,faces}=stage(),game=core(2),s=game.view().state;
  s.elapsed=2;
  s.keys.push({id:'seal',point:[400,300],at:0});
  Object.assign(s.trails[1],{fallenAt:2,fallPoint:[600,300]});
  s.feedback[1]={at:2,point:[600,300],good:false,label:'!'};
  assert.deepEqual(faces(game),['shock','hurt']);
  s.keys.push({id:'chain',point:[600,300],at:2});
  assert.deepEqual(faces(game),['cheer','cheer']);
});

test('an upgrade moves from anticipation through celebration to a steady smile',()=>{
  const {core,faces,upgrade}=stage(true),game=core(1),effect=upgrade.create([{id:'sword'},{id:'wand'}]);
  assert.deepEqual(faces(game,null,effect),['action','action']);
  upgrade.advance(effect,effect.bind);
  assert.deepEqual(faces(game,null,effect),['cheer','cheer']);
  upgrade.advance(effect,effect.duration-effect.bind);
  assert.deepEqual(faces(game,null,effect),['win','win']);
});
