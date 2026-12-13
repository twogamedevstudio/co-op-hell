'use strict';
// A pair of approximate keyboard players. Poll the visible badges with human-scale delays.
// They know their own position and the highlighted ground location. No autoInput or outcome overrides.
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const src=path.join(__dirname,'hellsite','src');
const window={},context=vm.createContext({window});
for(const file of ['body-parts','demo-form-tools','cart-crossfire','runaway-cart','branch-minigames','branch-minigames-3d']){
  vm.runInContext(fs.readFileSync(path.join(src,file+'.js'),'utf8'),context,{filename:file+'.js'});
}
require('./rotation-fixture.cjs')(window,true);
const games=window.HellBranchGames,body=window.HellBodyParts;
const sign=(value,margin=13)=>Math.abs(value)>margin?Math.sign(value):0;
function react(view,i){
  const {state:s,branchId:id}=view,p=window.HellBranchGames3D.boardKeys(view)[i];
  if(!p)return {};
  const here=s.actors[i],x=here.x,y=here.y;
  let goal=p.spot,hold=!!(p.hold&&!p.wait),tap=false,dx=0,dy=0;
  const key=p.key||'';
  if((key==='WASD'||key==='방향키')&&goal){
    dx=sign(goal[0]-x);dy=sign(goal[1]-y);
    if(id==='steamSluice')dy=0;
  }else{
    const keys=key.split('+').map(x=>x.trim());
    dx=+keys.some(k=>k==='D'||k==='→')-keys.some(k=>k==='A'||k==='←');
    dy=+keys.some(k=>k==='S'||k==='↓')-keys.some(k=>k==='W'||k==='↑');
    tap=keys.includes(i?'ENTER':'SPACE')&&!p.wait&&!p.hold;
  }
  if(p.release)tap=hold=false;
  if(p.wait&&p.hold&&p.label.includes('둥지'))hold=true;
  return {x:dx,y:dy,held:hold||tap,tap};
}
function run(meta,forms,seed,hz,delay,boost,log=false){
  const dt=1/hz;
  const parts=body.createState(meta.cycle);
  parts.mutations=forms.map(f=>body.MUTATIONS[f]?f:null);
  parts.parts=[boost?['rightLeg','leftLeg','leftArm']:[],boost===2?['rightArm','leftArm']:[]];body.activeState.set(parts);
  const game=games.create(meta.id,forms,seed);
  let elapsed=0,next=[.49,.39],last=[false,false],control=[{},{}],v=game.view();
  let outcome,history='',lastLog=0;
  for(let frame=0;frame<Math.ceil(hz*80)&&!outcome;frame++){
    elapsed=frame*dt;
    const input={};
    if(elapsed+1e-7>=Math.min(...next)){
      v=game.view();
      if(log&&elapsed-lastLog>.22){
        const txt=v.state.complete+' '+v.prompts.map((p,i)=>[p?.key,p?.label,Math.round(v.state.actors[i].x),Math.round(v.state.actors[i].y),p?.spot].join(' ')).join(' | ');
        if(txt!==history){console.log(elapsed.toFixed(1),txt);history=txt;lastLog=elapsed;}
      }
    }
    for(let i=0;i<2;i++){
      if(elapsed+1e-7>=next[i]){
        control[i]=react(v,i);next[i]+=delay*(i?.91:1);
      }
      const p=control[i],held=!!p.held;
      input[i?'p2':'p1']={x:p.x||0,y:p.y||0,action:held&&!last[i],held};last[i]=held;
      if(p.tap)p.held=false;
    }
    outcome=game.tick(dt,input);
  }
  return {outcome,time:elapsed,done:game.view().state.complete};
}
const ids=process.argv.slice(2);
const samples=process.env.QUICK?[[71,60,.16,0],[5,30,.18,1],[45,60,.141,2]]:[[13,30,.19,0],[71,60,.16,0],[5,30,.18,1],[45,60,.141,2],[12891,144,.17,0],[3063,60,.21,2],[19284,60,.14,1],
  [828,60,.25,0],[3,30,.29,0],[912,20,.32,0],[31,30,.34,0],[71,60,.36,0],[5,30,.42,1],[91,60,.46,2]];
let total=0,fails=0;
for(const m of games.LIST){
  if(ids.length&&!ids.includes(m.id))continue;
  for(const a of m.seats[0])for(const b of m.seats[1]){
    const row=[];
    for(const sample of samples){
      const r=run(m,[a,b],...sample,process.env.TRACE&&sample[0]===Number(process.env.TRACE));
      total++;if(r.outcome!=='win')fails++;
      row.push(r.outcome==='win'?r.time.toFixed(1):'FAIL'+r.done);
    }
    console.log(m.id,a,b,row.join(', '));
  }
}
console.log(total,'rooms,',fails,'failed');
assert.equal(fails,0);
