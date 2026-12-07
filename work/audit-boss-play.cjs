const fs=require('node:fs'),vm=require('node:vm');
const base='work/hellsite/src/', read=n=>fs.readFileSync(base+n+'.js','utf8').replaceAll('\r\n','\n');
const w={structuredClone,Math:Object.create(Math)};w.window=w;w.HellMiniStage={register(){}};
const ctx=vm.createContext(w);
for(const id of ['minis','arcade-sun','arcade-moon','arcade-carnival','arcade-oddities','arcade-vault','fusion-fair','lessons'])vm.runInContext(read(id),ctx);
const src=read('fusion-boss').replace('    wave(s);\n    function react(result)','    wave(s);window.obs=s;\n    function react(result)').replace('  window.HellFusionBoss=', '  window.qa={dock,counter,step,opening,setup,wave,help};window.HellFusionBoss=');
vm.runInContext(src,ctx);
const ids=w.HellMinis.games.map(g=>g.id),q=w.qa;
const none=()=>({p1:{},p2:{}});
function station(id){const s=q.setup([id,'post','hatch']);q.wave(s);q.dock(s);return s;}
function exact(){
  let s=station('forge');
  for(let i=0;i<75;i++)q.step(s,.02,{p2:{held:true}});
  q.step(s,.02,{p1:{action:true},p2:{held:true}});
  let assistedHammer=!!s.work.phase;
  s=station('floe');s.work.phase=0;s.work.x[0]=s.work.goal;s.work.y[0]=-s.work.goal*.52;
  let dockInstruction=q.help(s)[0];
  s=station('post');q.counter(s);
  for(let i=0;i<67;i++)q.step(s,.02,none());
  q.step(s,.02,{p1:{action:true}});
  for(let i=0;i<9;i++)q.step(s,.02,none());
  q.step(s,.02,{p2:{action:true}});
  let staggered=s.phase;
  s=station('buoy');let k=s.work;k.y[0]=k.goal;q.step(s,.02,{p2:{action:true}});q.step(s,.02,none());
  let prematureNet=q.help(s)[1];
  return {assistedHammer,dockInstruction,staggered,prematureNet};
}
const rows=[], fail={};let short=999,long=0;
for(let j=0;j<120;j++){
  const route=[ids[j%30],ids[(j+7+Math.floor(j/30))%30],ids[(j+19+Math.floor(j/30)*2)%30]];
  w.Math.random=()=>((j*37)%99)/99;
  const game=w.HellFusionBoss.create(route),queue=[],s=w.obs,down=[false,false],lastTap=[-40,-40];
  let status;const wait=[5+j%3,7+(j%2)],decision=[2,3],last=[{},{}];const stuck={};
  for(let f=0;f<1300&&!status;f++){
    const intents=none();
    for(let n=0;n<6;n++){const sample=w.HellBossLessonInput(s,n);
      for(const name of ['p1','p2']){const p=sample[name];intents[name]={...p,action:!!(p.action||intents[name].action)};}}
    queue.push(intents);const out=none();
    for(const j of [0,1]){
      const name=j?'p2':'p1';
      if(f%decision[j]===0)last[j]=queue[f-wait[j]]?.[name]||{};
      const p=last[j],tap=!!p.action&&(f-lastTap[j])>7;
      let held=!!p.held||tap;
      if(tap&&down[j])held=false;
      if(tap&&held)lastTap[j]=f;
      out[name]={x:p.x||0,y:p.y||0,held,action:held&&!down[j]};
      down[j]=held;
    }
    if(s.phase==='work')stuck[s.work.id]=(stuck[s.work.id]||0)+.04;
    status=game.tick(.04,out);
  }
  if(status!=='win'){const culprit=Object.entries(stuck).sort((a,b)=>b[1]-a[1])[0]?.[0];fail[culprit]=(fail[culprit]||0)+1;}
  else{short=Math.min(short,s.clock);long=Math.max(long,s.clock);}
  rows.push(status);
}
console.log(JSON.stringify({checks:exact(),wins:rows.filter(r=>r==='win').length,runs:rows.length,fail,winningTime:[short,long].map(x=>+x.toFixed(1))}));

const assert=require('node:assert/strict');
const witch={};
const witchContext=vm.createContext({window:witch});
for(const id of ['demo-transform-3d','witch-dialogue','demo-campaign','demo-form-tools','cart-crossfire','runaway-cart',
  'demo-b','demo-mine-forge-3d','demo-prison-3d','demo-witch-3d'])
  vm.runInContext(read(id),witchContext,{filename:id+'.js'});

function auditFraming(reducedMotion){
  witch.matchMedia=()=>({matches:reducedMotion});
  let shot;
  const ready=Symbol();
  witch.Hell3D={stage:()=>({scene:{begin(theme,view){shot=view;throw ready;}}})};
  const game=witch.HellDemoB.create(3,[],1);
  const frame=()=>game.tick(.05,none());
  function reach(phase){
    for(let i=0;i<1800;i++){
      const battle=game.view();
      if(phase(battle))return;
      frame();
    }
    assert.fail('Boss did not reach the framing checkpoint');
  }
  function width(){
    assert.throws(()=>game.draw(),error=>error===ready);
    const {eye,target,fov}=shot;
    const axis=target.map((value,i)=>value-eye[i]),length=Math.hypot(...axis);
    const depth=[0,.4,5.15].reduce((sum,value,i)=>sum+(value-eye[i])*axis[i]/length,0);
    return 4/(depth*Math.tan(fov*Math.PI/360));
  }

  reach(battle=>battle.phase==='active');
  const play=width();
  reach(battle=>battle.witchTalk?.kind==='turn'&&battle.witchTalk.step===0);
  const warning=width();
  reach(battle=>battle.witchTalk?.age>=.45);
  const pullback=width();
  reach(battle=>battle.phase==='turn');
  const turn=width();
  reach(battle=>battle.phase==='countdown');
  const arrival=width();
  reach(battle=>battle.phase==='active');
  const resumed=width();
  assert.ok(turn<play*.85&&resumed>arrival*1.15,'the active board must fill more of the view than the turning platform');
  if(reducedMotion){
    assert.equal(warning,turn,'reduced motion must cut to the overview instead of travelling');
    assert.equal(pullback,turn);
  }else{
    assert.ok(play>=warning&&warning>pullback&&pullback>turn,'the warning must ease towards the overview before rotation');
    assert.ok(Math.abs(arrival-turn)<.02,'changing boards must not cut from overview to close framing');
  }
  reach(battle=>battle.witchTalk?.kind==='curse'&&battle.witchTalk.step===0);
  assert.ok(game.view().visitTime>=.75,'a queued curse must leave time to play the incoming board in close view');
  reach(battle=>!!battle.spell);
  assert.ok(width()<resumed*.85,'the curse must use the overview even while the board still accepts input');
  reach(battle=>battle.result==='lose');
  assert.equal(width(),turn,'defeat must show the whole arena in either motion setting');
}

function auditPrisonStatus(){
  const labels=[];
  const ctx={save(){},restore(){},beginPath(){},fill(){},stroke(){},fillText:label=>labels.push(label),
    measureText:()=>({width:190}),roundRect(){}};
  const state={keys:['seal','chain']},mission={active:{id:'warden',name:'간수 야바위'},detail:'눈으로 따라가기'};
  witch.HellDemoPrison3D.status(ctx,{state,mission},488,true);
  assert.ok(labels.some(label=>label.includes('2/3')&&label.includes(mission.detail)),
    'warden status must show the earned keys and the current instruction together');
}

function auditUninterruptedWarden(){
  const {prisonInputs}=require('./audit-prison-keys.cjs');
  const game=witch.HellDemoB.create(3,[],1),memory={};
  let started;
  for(let i=0;i<2600;i++){
    const battle=game.view(), prison=battle.sectors[2];
    if(prison.mission.active?.id==='warden'){
      started??=battle.elapsed;
      assert.equal(battle.stage,2,'rotation must not move players away from the warden');
      assert.equal(battle.phase,'active','the warden round must stay playable until its key is awarded');
      assert.notEqual(battle.witchTalk?.kind,'turn','a turn warning must not overlap the warden round');
    }
    if(started!==undefined&&prison.state.keys.length===3)return;
    const playing=battle.stage===2&&battle.phase==='active';
    const input=playing&&(started===undefined||battle.elapsed-started>2.2)?prisonInputs(prison,memory):none();
    if(game.tick(.05,input)==='lose')break;
  }
  assert.fail('Players did not finish the warden round and earn its key');
}

auditFraming(false);
auditFraming(true);
auditPrisonStatus();
auditUninterruptedWarden();
console.log('Witch boss framing, prison status and uninterrupted warden round passed');
