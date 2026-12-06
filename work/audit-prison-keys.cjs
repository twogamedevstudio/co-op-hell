const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');

const players=['p1','p2'], dt=1/60;
function prisonIntents(view,memory={}){
  const {state,plates,runes,selected,tools}=view, {actors,chains,seal,ghosts,keys}=state;
  const plan=memory.order??['warden','seal','chain'];
  const tell=ghosts.find(g=>g.trail.length);
  if(tell)memory.keeper=tell.id;
  const correct=ghosts[memory.keeper], restrained=ghosts.find(g=>g.held), missing=id=>!keys.some(k=>k.id===id);
  const inputs={p1:{},p2:{}};
  players.forEach((key,i)=>{
    const p=inputs[key], a=actors[i], c=chains[i];
    let target, kind, id;
    for(const task of plan){
      if(!missing(task))continue;
      if(task==='warden'){
        if(!i&&!restrained||i&&(state.elapsed<state.snareUntil||!correct))continue;
        if(i&&restrained)return;
        const g=restrained??(memory.wrong?ghosts.find(g=>g!==correct):correct);
        target=[g.x,g.y];kind=task;id=g.id;
      }else if(task==='seal'){
        if(seal.armed[i]!==null)return;
        id=runes[i][seal.step];target=plates[i][id];kind=task;
      }else if(task==='chain'){
        if(c.braced)return;
        target=[c.latched?c.end:c.x,c.y];kind=task;id=i;
      }
      if(target)break;
    }
    if(!target||state.lost||state.opening!==null)return;
    const dx=target[0]-a.x,dy=target[1]-a.y,d=Math.hypot(dx,dy);
    if(selected[i]?.kind===kind&&selected[i].id===id){
      p.held=tools[i].request==='hold';
      p.tap=tools[i].request==='tap';
    }else if(d>.001){
      p.x=dx/Math.max(d,3);p.y=dy/Math.max(d,3);
    }
  });
  return inputs;
}
function prisonInputs(view,memory){
  const input=prisonIntents(view,memory);
  memory.held??=[false,false];
  players.forEach((key,i)=>{
    const p=input[key], prior=memory.held[i];
    p.held=!!(p.held||p.tap&&!prior);
    p.action=p.held&&!prior;
    memory.held[i]=p.held;
  });
  return input;
}
module.exports={prisonIntents,prisonInputs};

if(require.main===module){
  const window={}, context=vm.createContext({window});
  for(const name of ['demo-transform-3d','witch-dialogue','demo-campaign','demo-form-tools','demo-b']){
    vm.runInContext(fs.readFileSync(path.join(__dirname,'hellsite','src',name+'.js'),'utf8'),context,{filename:name});
  }
  const create=(...args)=>window.HellDemoB.create(2,...args);
  function play(game,predicate,inputs,limit=800){
    for(let frame=0;frame<limit;frame++){
      const v=game.view();
      if(predicate(v))return v;
      game.tick(dt,inputs(v));
    }
    assert.fail('Target not reached in the input simulation');
  }
  const act=(game,i,[x,y])=>{
    const key=players[i];
    play(game,v=>Math.hypot(v.state.actors[i].x-x,v.state.actors[i].y-y)<4,v=>{
      const a=v.state.actors[i],dx=x-a.x,dy=y-a.y,d=Math.hypot(dx,dy);
      return {[key]:{x:dx/d,y:dy/d}};
    });
    game.tick(dt,{[key]:{action:true,held:true}});
    game.tick(dt,{});
  };
  const hunt=create([],92), s=hunt.view().state, g=s.ghosts.find(g=>g.trail.length);
  act(hunt,0,[g.x,g.y]);
  assert.equal(hunt.progress(),0,'1P cannot catch an unrestrained warden');
  const wrong={wrong:true,order:['warden']}, correct={order:['warden']};
  play(hunt,v=>v.state.feedback[1]?.good===false,v=>prisonInputs(v,wrong));
  assert(!s.ghosts.some(g=>g.held),'a decoy does not become an eligible catch');
  assert(s.snareUntil>s.elapsed,'a decoy briefly disables the grab');
  assert.notEqual(hunt.view().selected[1]?.kind,'warden','the dock cannot offer a grab during snare recovery');
  play(hunt,v=>v.state.ghosts.some(g=>g.held),v=>prisonInputs(v,correct));
  assert.equal(hunt.progress(),0,'2P must hold without awarding a key');
  play(hunt,v=>!v.state.ghosts.some(g=>g.held),()=>({p2:{x:g.x<480?1:-1,y:1}}));
  assert.equal(hunt.progress(),0,'a released tether awards nothing');
  play(hunt,v=>v.state.keys.length===1,v=>prisonInputs(v,correct));
  assert.equal(s.keys[0].id,'warden','1P can finish after 2P restrains the right target');
  assert(hunt.view().prompts.every(p=>!p.label.includes('간수 추적')),'completed ghost task must disappear from the docks');

  const inputCue=create([],325), seen={};
  const ready=play(inputCue,v=>{
    const options=v.selected[1], ghost=v.state.ghosts[seen.keeper];
    return ghost&&options?.kind==='warden'&&options.id===ghost.id&&options.gap>64;
  },v=>{
    const tell=v.state.ghosts.find(g=>g.trail.length);
    if(tell)seen.keeper=tell.id;
    const ghost=v.state.ghosts[seen.keeper], a=v.state.actors[1];
    if(!ghost)return {};
    const dx=ghost.x-a.x,dy=ghost.y-a.y,gap=Math.hypot(dx,dy*1.42), speed=(gap-65)/10;
    return {p2:{x:dx/Math.hypot(dx,dy)*Math.max(-1,Math.min(1,speed)),y:dy/Math.hypot(dx,dy)*Math.max(-1,Math.min(1,speed))}};
  });
  const [tx,ty]=ready.selected[1].point, a=ready.state.actors[1],
    dx=a.x-tx,dy=a.y-ty,n=Math.hypot(dx,dy);
  assert.equal(ready.prompts[1].key,'ENTER');
  inputCue.tick(.05,{p2:{x:dx/n,y:dy/n,action:true,held:true}});
  assert(inputCue.view().state.ghosts[seen.keeper].held,'Enter on the displayed edge-of-range target must land even while moving away');

  const split=create([],507), init=split.view(), [[first,second]]=init.runes;
  act(split,0,init.plates[0][second]);
  assert.equal(split.view().state.seal.armed[0],null,'out-of-order runes do not light');
  act(split,0,init.plates[0][first]);
  assert(split.view().state.seal.armed[0]!==null,'the first player can arm their half');
  for(let frame=0;frame<4/dt;frame++)split.tick(dt,{});
  assert.equal(split.view().state.seal.step,0,'one player cannot finish a rune pair alone');
  assert.equal(split.view().state.seal.armed[0],null,'an unpaired rune can be rearmed');
  const c=init.state.chains[1];
  act(split,1,[c.x,c.y]);
  play(split,v=>v.state.actors[1].x>=c.end-6,({state})=>({p2:{x:Math.min(1,(c.end-6-state.actors[1].x)/(224*dt))}}));
  assert(split.view().state.chains[1].braced,'entering the endpoint marker should brace the chain without an exact coordinate');
  for(let frame=0;frame<3/dt;frame++)split.tick(dt,{});
  assert.equal(split.view().state.tension,0,'a single pulled chain cannot build tension');
  const chainPlan={order:['chain']};
  play(split,v=>v.state.tension>0,v=>prisonInputs(v,chainPlan));
  play(split,v=>v.state.tension===0,()=>({p2:{y:-1}}));
  assert.equal(split.progress(),0,'letting go before the pair finishes releases tension, not the key');
  play(split,v=>v.state.keys.length===1,v=>prisonInputs(v,chainPlan));
  const sealPlan={order:['seal']};
  play(split,v=>v.state.seal.step===1,v=>prisonInputs(v,sealPlan));
  assert(!split.view().selected.some(t=>t?.kind==='seal'),'a completed rune underfoot must not remain selectable');
  for(const [index,id] of ['seal','warden'].entries()){
    const memory={order:[id]};
    play(split,v=>v.state.keys.length===index+2,v=>prisonInputs(v,memory));
  }
  assert.deepEqual(Array.from(split.view().state.keys,k=>k.id),['chain','seal','warden']);
  assert.equal(split.progress(),1,'three objectives fill all three keyholes');

  const forms=[['sword','pickaxe','rope','hammer','shield','barrel'],['wand','lantern','crystal','torch','bucket','key']];
  let count=0,slowest=0;
  for(const a of forms[0])for(const b of forms[1]){
    const game=create([a,b],118700525+count*701),memory={order:count%2?['seal','chain','warden']:undefined};
    let result,steps=0;
    for(;!result&&steps<game.duration/dt+90;steps++)result=game.tick(dt,prisonInputs(game.view(),memory));
    assert.equal(result,'win',`${a} and ${b} cannot finish the concurrent board`);
    assert.equal(new Set(game.view().state.keys.map(k=>k.id)).size,3,'each task awards exactly one key');
    slowest=Math.max(slowest,steps*dt);
    count++;
  }
  const loss=create([],1);
  assert.equal(loss.tick(loss.duration-.01,{}),undefined,'the prison cannot time out before its limit');
  assert.equal(loss.tick(.02,{}),'lose','expiry does not wait on actions or animation');
  assert.equal(loss.tick(dt,{}),'lose','expiry remains a loss');

  let bossTrials=0;
  for(const seed of [2,19,85,420]){
    const game=window.HellDemoB.create(3,[],seed), memory={};
    for(let frame=0;frame<game.duration/dt+1600;frame++){
      const battle=game.view(), prison=battle.sectors[2];
      if(prison.state.keys.length===3){
        assert(prison.cleared,'all three keys must clear the boss board on the same tick, even during a turn warning');
        assert(!(battle.turn?.from===2&&!prison.sealed),'the boss rotated away before sealing the completed prison');
        if(prison.sealed){bossTrials++;break;}
      }
      const active=battle.stage===2&&battle.phase==='active';
      game.tick(dt,active?prisonInputs(prison,memory):{});
      if(!active)memory.held=[false,false];
    }
  }
  assert.equal(bossTrials,4,'each boss trial must allow the prison board to clear and seal');
  console.log(JSON.stringify({formPairs:count,slowestSeconds:+slowest.toFixed(2),goalOrders:3,recapture:true,timeout:true,bossTrials}));
}
