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
