'use strict';
const assert=require('node:assert/strict');
const {test}=require('node:test');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');

function registry(...modules){
  const window={addEventListener(){}};
  const context=vm.createContext({window,document:{querySelectorAll:()=>[]}});
  for(const file of ['render3d','models3d','world3d','body-parts','demo-models-3d','demo-form-tools',
    'branch-minigames','success-minigames','branch-minigames-3d','success-minigames-3d',...modules]){
    const filename=path.join(__dirname,'hellsite','src',file+'.js');
    vm.runInContext(fs.readFileSync(filename,'utf8'),context,{filename});
  }
  return window;
}

const native=['sword','wand'];
function install(boards){
  return ({act,tool,arena})=>boards.map(board=>({
    ...board,title:'Trial',routeName:'Test',briefRoles:['{form}','{form}'],duration:24,bossDuration:12,
    build(g){
      g.state.actors=[g.actor(arena.left,arena.top,0),g.actor(arena.right,arena.bottom,1)];
      return {detail:()=>'',prompts:()=>[act(0,'톡'),act(1,'톡')],tools:()=>[tool('tap'),tool('tap')],
        auto:()=>[{tap:true},{tap:true}],step(dt,inputs,paused){if(!paused)g.score([480,315]);}};
    },
  }));
}

test('a seeded opening can be the cart or any native board without repeating on gates two and three',()=>{
  const games=registry().HellBranchGames;
  assert.equal(games.pickSuccess(0,7),null);
  const original=Array.from(games.SUCCESS_LIST,b=>b.id);
  const added=original.map((id,cycle)=>({id:'new'+id,stage:1,cycle,success:true}));
  games.registerExpansion(install(added));
  const all=new Set([...original,...added.map(b=>b.id)]);
  const openings=new Set();
  for(let seed=0;seed<256;seed++){
    const draw=[0,1,2].map(stage=>games.pickSuccess(stage,seed));
    assert.deepEqual(draw,[0,1,2].map(stage=>games.pickSuccess(stage,seed)));
    assert.equal(new Set(draw).size,3);
    assert.ok(all.has(draw[1])&&all.has(draw[2]));
    openings.add(draw[0]);
  }
  assert.deepEqual(openings,new Set([null,...all]));
});

test('alternate draws retain the original seat matrix, first curse and boss credit',()=>{
  const games=registry().HellBranchGames;
  const originals=games.LIST.filter(b=>!b.success);
  games.registerExpansion(install(games.SUCCESS_LIST.map(({id,stage,cycle})=>({id:'new'+id,stage,cycle,success:true}))));
  for(const stage of [1,2]){
    games.registerExpansion(install(originals.filter(b=>b.stage===stage).map(b=>({id:'alt'+b.id,base:b.id}))));
  }
  assert.equal(new Set(games.LIST.map(b=>b.id)).size,30);
  assert.equal(new Set(games.SUCCESS_LIST.map(b=>b.id)).size,10);
  for(const board of originals){
    const id='alt'+board.id,alt=games.get(id);
    const state={mutations:board.forms.map((form,i)=>form===native[i]?null:form)};
    assert.equal(games.pick(board.stage,state),board.id);
    const draws=new Set(Array.from({length:32},(_,seed)=>games.pick(board.stage,state,seed)));
    assert.deepEqual(draws,new Set([board.id,id]));
    assert.equal(alt.base,board.id);
    assert.equal(alt.cycle,board.cycle);
    assert.deepEqual(games.matchForms(id,['x','y']),games.matchForms(board.id,['x','y']));
    for(const left of board.seats[0])for(const right of board.seats[1]){
      assert.equal(games.matchForms(id,[left,right]),null);
      const game=games.create(id,[left,right],1,{boss:true,initialComplete:1});
      assert.equal(game.duration,13);
      game.tick(1/30,game.autoInput());
      assert.equal(game.progress(),1);
    }
  }
});

test('all playable limits match the catalog, without extending custom rounds or timing out shared boss sectors',()=>{
  const games=registry('duo-vistas','charm-vistas','carnival-vistas').HellBranchGames;
  const limits=[
    [29,29,'barrelBlast lanternLabyrinth ghostTether steamSluice sledGale ghostDrum duckParade cakeFlight'],
    [31,31,'shieldVolley magnetCrane'],
    [46,35,'bladePrism'],[44,35,'runeAnvil'],[45,35,'blinkSlash'],[48,35,'meteorParry'],[47,35,'twinSeal'],
    [37,27,'bellSwing'],[44,29,'melodyRelay'],[38,28,'shadowPuppet'],[44,31,'candySpan'],[50,36,'breezeKite'],
    [31,24,'barrelBalance shadowStage shieldSpring ropeRescue steamGarden'],
    [31,22,'starLift poleRail booEcho duckDive cakeRally'],
  ];
  assert.deepEqual(new Set(games.LIST.map(b=>b.id)),new Set(limits.flatMap(([, ,ids])=>ids.split(' '))));
  for(const [normal,solo,ids] of limits)for(const id of ids.split(' ')){
    const {forms,duration}=games.get(id);
    assert.equal(duration,normal,id);
    assert.equal(games.durationFor(id),normal,id);
    for(const boss of [false,true]){
      const game=games.create(id,forms,7,{boss});
      const seconds=boss?solo:normal;
      assert.equal(game.duration,seconds,id);
      for(let i=1;i<seconds*16;i++)assert.equal(game.tick(1/16),undefined,id);
      assert.equal(game.tick(1/16),'lose',id);
      const custom=games.create(id,forms,7,{boss,duration:7.5});
      assert.equal(custom.view().state.timeLeft,7.5,id);
    }
    const sector=games.create(id,forms,7,{boss:true,audio:{events:[],emit(){}}});
    sector.tick(1/16);
    assert.equal(sector.view().state.timeLeft,sector.duration,id);
  }
});

test('an oblique camera fits opposite seats and their guides live and in the wide preview',()=>{
  const w=registry(),games=w.HellBranchGames,renderer=w.HellBranchGames3D,id='sideTrial';
  games.registerExpansion(install([{id,base:'cakeFlight'}]));
  renderer.registerSuccess(({poseFor,c})=>({[id]:{
    theme:'hall',room:'mine',accent:c.gold,colors:[c.ink,c.slate,c.gold,c.mint],
    camera:()=>({eye:[7,5,14],target:[0,1,0],fov:12}),
    line:()=>'Test',focus:()=>[0,1,0],scene:(scene,data)=>[poseFor(data,0),poseFor(data,1)],
  }}));
  const text=[],game=games.create(id,games.get(id).forms,1);
  const canvas={width:960,height:540,getBoundingClientRect:()=>({width:960,height:540,top:0,left:0})};
  const ctx=new Proxy({canvas,measureText:t=>({width:t.length*8}),fillText:t=>text.push(t)},{get:(o,k)=>o[k]??(()=>{})});
  for(const demo of [false,true]){
    const {vertices}=w.Hell3D.capture(scene=>{
      scene.end=()=>{};
      if(demo){
        scene.canvas={width:440,height:176};
        renderer.drawDemo(scene,id,game.view().forms,1,false);
      }else{
        w.Hell3D.stage=()=>({scene,canvas});
        assert.equal(game.draw(ctx),true);
        assert.ok(text.includes('1P')&&text.includes('2P'));
      }
      assert.ok(scene.f[0]<0&&Math.abs(scene.f[1])<Math.abs(scene.f[2]));
      for(const actor of game.view().state.actors)for(const h of [0,2]){
        const p=scene.project((actor.x-480)/50,h,(actor.y-315)/50);
        assert.ok(p.visible&&p.x>0&&p.x<scene.viewWidth&&p.y>0&&p.y<scene.viewHeight);
      }
    });
    assert.ok(vertices.length&&vertices.every(Number.isFinite));
  }
  w.Hell3D.capture(scene=>assert.ok(renderer.drawSector(scene,id,game.view(),true,0).every(Number.isFinite)));
});
