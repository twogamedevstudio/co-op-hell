'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');

const window={},context=vm.createContext({window});
for(const file of ['body-parts','demo-form-tools','cart-crossfire','runaway-cart','world3d','render3d',
  'models3d','demo-models-3d','branch-minigames','branch-minigames-3d','carnival-vistas','carnival-vistas-3d']){
  const filename=path.join(__dirname,'hellsite','src',file+'.js');
  vm.runInContext(fs.readFileSync(filename,'utf8'),context,{filename});
}
const {HellBranchGames:games,HellBranchGames3D:rooms,HellBodyParts:body}=window;
const alternatives={starLift:'sledGale',poleRail:'magnetCrane',booEcho:'ghostDrum',duckDive:'duckParade',cakeRally:'cakeFlight'};
const win=game=>game.autoInput('win');
function play(game,control=win,hz=30){
  for(let i=0;i<(game.duration+2)*hz;i++){
    const outcome=game.tick(1/hz,control(game,i/hz));
    if(outcome)return outcome;
  }
  return 'unfinished';
}

function billboard(delay){
  const next=[.49,.39],buttons=[{},{}],last=[false,false];
  return (game,t)=>{
    if(t>=Math.min(...next)){
      const keys=rooms.boardKeys(game.view());
      keys.forEach((prompt,i)=>{
        if(t<next[i])return;
        next[i]+=delay*(i?.91:1);
        const caps=rooms.guideCaps(prompt,i);
        if(!caps||caps.wait||caps.release){buttons[i]={};return;}
        const keys=caps.caps.map(item=>item.text);
        buttons[i]={x:Number(keys.includes(i?'→':'D'))-Number(keys.includes(i?'←':'A')),
          held:keys.includes(i?'ENTER':'SPACE'),tap:caps.verb!=='꾹'};
      });
    }
    const input={};
    buttons.forEach((button,i)=>{
      const held=!!button.held;
      input[i?'p2':'p1']={x:button.x,held,action:held&&!last[i]};
      last[i]=held;
      if(button.tap)button.held=false;
    });
    return input;
  };
}

for(const [id,seat] of [['poleRail','p2'],['duckDive','p1']]){
  for(const ticks of [6,33])test(`${id}: tapping every ${ticks} ticks cannot substitute for waiting for the cue`,()=>{
    const game=games.create(id,null,71);
    let tick=0;
    assert.equal(play(game,g=>{
      const tap=tick++%ticks===0;
      return {...win(g),[seat]:{action:tap,held:tap}};
    },60),'lose');
    assert.equal(game.progress(),0);
  });
}

test('poleRail: short pulses from either partner cannot accumulate a shared hold',()=>{
  for(const seat of ['p1','p2'])for(const ticks of [12,66,180]){
    const game=games.create('poleRail',null,71);
    let tick=0;
    assert.equal(play(game,g=>{
      const offset=tick++%ticks;
      return {...win(g),[seat]:{action:offset===0,held:offset<6}};
    },60),'lose',`${seat} every ${ticks} ticks`);
    assert.equal(game.progress(),0);
  }
});

test('poleRail: both partners must release after each gate',()=>{
  for(const seat of ['p1','p2']){
    const game=games.create('poleRail',null,71);
    let holding=false;
    assert.equal(play(game,g=>{
      const input=win(g);
      if(holding)input[seat]={held:true};
      holding||=input[seat].held;
      return input;
    },60),'lose');
    assert.equal(game.progress(),0);
  }
});

test('poleRail: delayed keycaps still power every gate with 750ms input latency',()=>{
  for(const options of [{},{boss:true,needed:2},{endless:true,needed:2}]){
    const game=games.create('poleRail',null,71,options);
    const read=billboard(1/60),queue=[];
    assert.equal(play(game,(g,t)=>{
      queue.push(read(g,t));
      return queue.length>45?queue.shift():{};
    },60),'win');
  }
});

test('poleRail: dropping the wand restarts only the unfinished pull in low motion',()=>{
  const previous=window.HellDisplay;
  window.HellDisplay={lowMotion:true};
  try{
    const game=games.create('poleRail',null,71,{boss:true,initialComplete:1});
    for(let i=0;i<12;i++)game.tick(1/60,win(game));
    const powered=game.view(),progress=powered.tools[0].progress;
    assert.ok(progress>0&&powered.tools[1].engaged);
    const before=JSON.stringify(powered);
    const {vertices}=window.Hell3D.capture(scene=>rooms.drawSector(scene,'poleRail',powered,true,powered.state.elapsed));
    assert.ok(vertices.length>0&&vertices.every(Number.isFinite));
    assert.equal(JSON.stringify(game.view()),before);
    for(let i=0;i<45;i++)game.tick(1/60,{p1:{held:true}});
    const paused=game.view();
    assert.equal(paused.tools[0].progress,0);
    assert.equal(game.view().state.complete,1);
    assert.equal(paused.tools[1].engaged,false);
    assert.equal(paused.toolRequests[1],'hold');
    assert.equal(play(game,billboard(.75),60),'win');
  }finally{
    if(previous===undefined)delete window.HellDisplay;
    else window.HellDisplay=previous;
  }
});

test('poleRail: a delayed second tap before the magnet starts cannot undo the switch',()=>{
  const game=games.create('poleRail',null,71);
  const tap={p2:{action:true,held:true}};
  game.tick(1/60,tap);
  for(let i=0;i<20;i++)game.tick(1/60);
  game.tick(1/60,tap);
  assert.equal(game.view().toolRequests[0],'hold');
  assert.equal(play(game,billboard(.46),60),'win');
});

test('duckDive: an early swing gives feedback and still allows the next guided cut',()=>{
  const game=games.create('duckDive',null,71);
  game.tick(1/60,{p1:{action:true,held:true}});
  assert.equal(game.view().state.feedback[0].good,false);
  assert.equal(play(game,billboard(.46),60),'win');
});

test('starLift: the wand must release its lift before the shield can lock',()=>{
  const game=games.create('starLift',['shield','wand'],71);
  assert.equal(play(game,(g,t)=>({...win(g),p2:{action:t===0,held:true}}),60),'lose');
  assert.equal(game.progress(),0);
});

for(const [id,forms] of [['starLift',['shield','wand']],['poleRail'],['duckDive']]){
  test(`${id}: slow keycap reactions still clear endless and boss gates`,()=>{
    for(const options of [{needed:2,endless:true},{boss:true,needed:2}]){
      const game=games.create(id,forms,91,options);
      assert.equal(play(game,billboard(.46),60),'win');
    }
  });
}

for(const [id,base] of Object.entries(alternatives)){
  const [left,right]=games.requiredForms(base);
  const pairs=left.flatMap(a=>right.map(b=>[a,b]));
  test(`${id}: every original pair can clear three points, endless and the two-point boss`,()=>{
    for(const forms of pairs){
      assert.equal(games.matchForms(id,forms),null);
      for(const options of [{},{needed:2,endless:true},{boss:true,needed:2}]){
        const game=games.create(id,forms,71,options);
        assert.equal(play(game),'win',forms.join('/'));
        assert.equal(game.view().state.complete,options.needed??3);
      }
      const retry=games.create(id,pairs[0],5,{boss:true,needed:2,initialComplete:1});
      retry.setForms(forms);
      assert.equal(retry.progress(),.5);
      assert.equal(play(retry),'win');
    }
  });

  test(`${id}: neither player alone, idle nor lose pilot can score`,()=>{
    for(const forms of pairs){
      for(const seat of ['p1','p2']){
        const game=games.create(id,forms,45);
        assert.equal(play(game,g=>({[seat]:win(g)[seat]})),'lose');
        assert.equal(game.progress(),0);
      }
    }
    for(const control of [()=>({}),g=>g.autoInput('lose')]){
      const game=games.create(id,pairs[0],13);
      assert.equal(play(game,control),'lose');
      assert.equal(game.progress(),0);
    }
  });

  test(`${id}: staggered keyboard players can win from the visible keycaps alone`,()=>{
    const before=body.activeState.get();
    try{
      for(const forms of pairs){
        for(const [seed,hz,delay,boost] of [[71,60,.16,false],[912,20,.32,false],[91,60,.46,true]]){
          const state=body.createState(games.get(base).cycle);
          state.mutations=forms.map(name=>body.MUTATIONS[name]?name:null);
          if(boost)state.parts=[['rightLeg','leftLeg','leftArm'],['rightArm','leftArm']];
          body.activeState.set(state);
          const game=games.create(id,forms,seed);
          assert.equal(play(game,billboard(delay),hz),'win',`${forms} ${delay}s`);
        }
      }
    }finally{body.activeState.set(before);}
  });

  test(`${id}: drawing a live boss sector emits finite geometry without advancing play`,()=>{
    const game=games.create(id,pairs[0],5,{boss:true,initialComplete:1});
    for(let j=0;j<30;j++)game.tick(1/30,win(game));
    const view=game.view(),before=JSON.stringify(view);
    const {vertices}=window.Hell3D.capture(scene=>{
      const point=rooms.drawSector(scene,id,view,true,view.state.elapsed);
      assert.ok(point.every(Number.isFinite));
    });
    assert.ok(vertices.length>0&&vertices.every(Number.isFinite));
    assert.equal(JSON.stringify(game.view()),before);
  });
}
