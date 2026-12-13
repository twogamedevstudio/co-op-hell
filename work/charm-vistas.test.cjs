'use strict';
const assert=require('node:assert/strict'),test=require('node:test');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const window={},context=vm.createContext({window});
for(const name of ['branch-minigames','branch-minigames-3d','charm-vistas','charm-vistas-3d']){
  const file=path.join(__dirname,'hellsite','src',name+'.js');
  vm.runInContext(fs.readFileSync(file,'utf8'),context,{filename:file});
}
const games=window.HellBranchGames,renderer=window.HellBranchGames3D;
const boards=[
  ['barrelBalance','barrelBlast'],['shadowStage','lanternLabyrinth'],['shieldSpring','shieldVolley'],
  ['ropeRescue','ghostTether'],['steamGarden','steamSluice'],
];

function followKeys(delays){
  const next=[.49,.39],last=[false,false],controls=[{},{}];
  return game=>{
    const view=game.view(),keys=renderer.boardKeys(view);
    const input={};
    for(let i=0;i<2;i++){
      if(view.state.elapsed>=next[i]){
        next[i]+=delays[i];
        const p=keys[i],caps=renderer.guideCaps(p,i);
        const active=caps&&!caps.wait&&!caps.release;
        const labels=active?caps.caps.map(cap=>cap.text):[];
        const x=Number(labels.includes(i?'→':'D'))-Number(labels.includes(i?'←':'A'));
        controls[i]={x,held:labels.includes(i?'ENTER':'SPACE'),tap:!p?.hold};
      }
      const {x,held,tap}=controls[i];
      input[i?'p2':'p1']={x,held,action:held&&!last[i]};
      last[i]=held;
      if(tap)controls[i].held=false;
    }
    return input;
  };
}

function play(game,controls=g=>g.autoInput('win')){
  for(let frame=0;frame<(game.duration+2)*30;frame++){
    const result=game.tick(1/30,controls(game));
    if(result)return result;
  }
}

test('barrelBalance prompts brake release before steering after the first hop',()=>{
  const game=games.create('barrelBalance',null,137);
  for(let frame=0;frame<game.duration*30;frame++){
    const input=game.autoInput();
    game.tick(1/30,input);
    if(input.p2.action)break;
  }
  const brake=()=>renderer.guideKey(renderer.boardKeys(game.view())[0],0);
  assert.equal(brake().release,true);
  game.tick(1/30,{p1:{held:true}});
  assert.equal(brake().release,true);
  game.tick(1/30,{});
  const key=brake().text;
  assert.ok(key==='A'||key==='D');
  const x=key==='A'?-1:1,before=game.view().state.actors[0].x;
  game.tick(1/30,{p1:{x}});
  assert.ok((game.view().state.actors[0].x-before)*x>0);
});

test('barrelBalance wand reaches both landing positions with 750 ms of input delay',()=>{
  const game=games.create('barrelBalance',null,137);
  const read=followKeys([.1,.1]),queue=Array(45).fill({});
  const directions=new Set();
  let result;
  for(let frame=0;!result&&frame<(game.duration+2)*60;frame++){
    queue.push(read(game));
    const input=queue.shift();
    if(input.p2?.x)directions.add(input.p2.x);
    result=game.tick(1/60,input);
  }
  assert.equal(result,'win');
  assert.deepEqual(directions,new Set([-1,1]));
});

for(const id of ['barrelBalance','shieldSpring']){
  for(const ticks of id==='barrelBalance'?[6,21,45,180]:[6,21])test(`${id} cannot score with a blind ENTER tap every ${ticks} ticks`,()=>{
    const game=games.create(id,null,137);
    let result;
    for(let frame=0;!result&&frame<(game.duration+2)*60;frame++){
      const tap=frame%ticks===0;
      result=game.tick(1/60,{p1:game.autoInput().p1,p2:{action:tap,held:tap}});
    }
    assert.equal(result,'lose');
    assert.equal(game.progress(),0);
  });
  test(id+' gives early-tap feedback and recovers with delayed cues',()=>{
    const game=games.create(id,null,137);
    game.tick(1/30,{p2:{action:true,held:true}});
    assert.equal(game.view().state.feedback[1]?.good,false);
    assert.equal(play(game,followKeys([.34,.42])),'win');
  });
}

test('shadowStage keeps matched ears through queued SPACE taps until the lantern prints',()=>{
  const game=games.create('shadowStage',['sword','lantern'],137);
  const read=followKeys([.1,.14]),queue=[{},{},{}];
  const result=play(game,g=>{
    queue.push(read(g));
    return queue.shift();
  });
  assert.equal(result,'win');
  assert.equal(game.view().state.complete,3);
});

for(const [id,base] of boards){
  const [left,right]=games.requiredForms(base);
  for(const one of left)for(const two of right){
    const forms=[one,two],name=[id,...forms].join(' ');
    test(name+' clears three points using only delayed billboard keycaps',()=>{
      assert.equal(games.matchForms(id,forms),null);
      for(const delays of [[.46,.14],[.16,.42]]){
        const game=games.create(id,forms,71);
        assert.equal(play(game,followKeys(delays)),'win',delays.join('/'));
        assert.equal(game.view().state.complete,3);
      }
    });
    test(name+' clears two points in endless and boss sectors',()=>{
      for(const options of [{needed:2,endless:true},{boss:true}]){
        const game=games.create(id,forms,3063,options);
        assert.equal(play(game),'win');
        assert.equal(game.view().state.complete,2);
      }
    });
    test(name+' keeps boss credit through a form change',()=>{
      const game=games.create(id,[left.at(-1),right.at(-1)],45,{boss:true,endless:true,initialComplete:1});
      game.setForms(forms);
      assert.equal(game.progress(),.5);
      assert.equal(play(game,followKeys([.32,.21])),'win');
      assert.equal(game.view().state.complete,2);
    });
    test(name+' times out without scoring if either player is absent',()=>{
      for(const missing of ['p1','p2','both']){
        const game=games.create(id,forms,5);
        const outcome=play(game,g=>{
          if(missing==='both')return g.autoInput('lose');
          const input=g.autoInput('win');
          delete input[missing];
          return input;
        });
        assert.equal(outcome,'lose',missing);
        assert.equal(game.progress(),0,missing);
      }
    });
  }
}
