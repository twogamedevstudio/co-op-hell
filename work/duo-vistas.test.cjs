'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const window={matchMedia:()=>({matches:false}),addEventListener(){}};
const context=vm.createContext({window,document:{querySelectorAll:()=>[]},localStorage:{getItem:()=>null}});
for(const file of ['render3d','models3d','world3d','body-parts','demo-models-3d','demo-form-tools',
  'cart-crossfire','runaway-cart','branch-minigames','branch-minigames-3d','success-minigames','success-minigames-3d',
  'duo-vistas','duo-vistas-3d']){
  const filename=path.join(__dirname,'hellsite','src',file+'.js');
  vm.runInContext(fs.readFileSync(filename,'utf8'),context,{filename});
}
const games=window.HellBranchGames,render=window.HellBranchGames3D,forms=['sword','wand'];
const make=(id,boss=false,initialComplete=0,seed=137)=>games.create(id,forms,seed,{boss,initialComplete});
function play(game,controls,hz=60){
  for(let n=0;n<(game.duration+2)*hz;n++){
    const outcome=game.tick(1/hz,controls(n));
    if(outcome)return outcome;
  }
  assert.fail(game.name+' did not finish');
}
function billboard(game,hz,delays){
  const next=[.49,.39],inputs=[{},{}],held=[false,false];
  return frame=>{
    for(const i of [0,1]){
      if(frame/hz>=next[i]){
        next[i]+=delays[i];
        const cue=render.guideKey(render.boardKeys(game.view())[i],i);
        const keys=cue&&!cue.wait&&!cue.release?cue.text.split('+'):[];
        const press=keys.includes(i?'ENTER':'SPACE');
        inputs[i]={x:+keys.includes(i?'→':'D')-keys.includes(i?'←':'A'),
          y:+keys.includes('↓')-keys.includes('↑'),held:press,action:press&&!held[i]};
        held[i]=press&&cue.verb==='꾹';
      }else inputs[i]={...inputs[i],action:false,held:held[i]};
    }
    return {p1:inputs[0],p2:inputs[1]};
  };
}
test('breezeKite: an idle wand cannot coast through the middle ring',()=>{
  const game=make('breezeKite'),{state}=game.view();
  const result=play(game,()=>{
    const input=game.autoInput();
    if(state.count===1)delete input.p2;
    return input;
  });
  assert.equal(result,'lose');
  assert.equal(state.complete,0);
  assert.equal(state.count,1);
});
test('breezeKite: delayed wand cues clear endless and boss rings',()=>{
  for(const options of [{endless:true},{boss:true},{boss:true,endless:true}]){
    const game=games.create('breezeKite',forms,137,options);
    assert.equal(play(game,billboard(game,30,[.46,.4186]),30),'win',JSON.stringify(options));
  }
});
for(const id of ['bellSwing','melodyRelay','shadowPuppet','candySpan','breezeKite']){
  test(`${id}: paired inputs earn three points or two in a boss`,()=>{
    for(const boss of [false,true]){
      const game=make(id,boss);
      assert.equal(play(game,()=>game.autoInput('win')),'win');
      assert.equal(game.view().state.complete,boss?2:3);
    }
  });
  test(`${id}: neither seat can score alone, idle and losing pilots time out`,()=>{
    for(const boss of [false,true])for(const absent of ['p1','p2','idle','lose']){
      const game=make(id,boss);
      const controls=()=>{
        if(absent==='idle')return {};
        const input=game.autoInput(absent==='lose'?'lose':'win');
        if(absent!=='lose')delete input[absent];
        return input;
      };
      assert.equal(play(game,controls,30),'lose',absent);
      assert.equal(game.view().state.complete,0,absent);
    }
  });
  test(`${id}: partial sector credit survives leaving and restoring each form`,()=>{
    const game=make(id,true,1);
    for(const alternate of [['shield','wand'],['sword','lantern']]){
      for(let i=0;i<45;i++)game.tick(1/60,game.autoInput());
      game.setForms(alternate);game.releaseInputs();game.setForms(forms);
      assert.equal(game.view().state.complete,1);
    }
    assert.equal(play(game,()=>game.autoInput()),'win');
    assert.equal(game.view().state.complete,2);
  });
  test(`${id}: delayed visible keys win and replay deterministically`,()=>{
    for(const [hz,a,b] of [[60,.117,.117],[20,.32,.29],[30,.46,.4186],[60,.17,.41],[144,.42,.16]]){
      const game=make(id,false,0,hz),copy=make(id,false,0,hz),read=billboard(game,hz,[a,b]);
      const outcome=play(game,n=>{
        const input=read(n);
        copy.tick(1/hz,input);
        return input;
      },hz);
      assert.equal(outcome,'win',`${hz} Hz ${a}/${b}`);
      assert.equal(JSON.stringify(copy.view()),JSON.stringify(game.view()));
    }
  });
  test(`${id}: room and sector draw finite geometry without changing play`,t=>{
    const game=make(id),canvas={width:960,height:540,getBoundingClientRect:()=>({width:960,height:540,top:0,left:0})},labels=[];
    const {HellDisplay, Hell3D:{stage}}=window;
    t.after(()=>{window.HellDisplay=HellDisplay;window.Hell3D.stage=stage;});
    const ctx=new Proxy({canvas,measureText:t=>({width:t.length*8}),fillText:t=>labels.push(t)},
      {get:(o,k)=>o[k]??(()=>{})});
    for(let n=0;n<63;n++)game.tick(1/60,game.autoInput());
    const before=JSON.stringify(game.view());
    for(const lowMotion of [false,true]){
      window.HellDisplay={lowMotion};
      labels.length=0;
      const {vertices}=window.Hell3D.capture(scene=>{
        window.Hell3D.stage=()=>({scene,canvas});scene.end=()=>{};
        assert.equal(game.draw(ctx),true);
        assert.ok(render.drawSector(scene,id,game.view(),true,0).every(Number.isFinite));
      });
      assert.ok(labels.includes('1P')&&labels.includes('2P'));
      assert.ok(vertices.length>0&&vertices.every(Number.isFinite));
      assert.equal(JSON.stringify(game.view()),before);
    }
  });
}
