'use strict';
// Play the standalone witch fight as a pair reading only what the heads-up
// display recommends. Delayed inputs travel through two independent timelines.
const {followPrompt}=require('./audit-duet-sync.cjs');
const {window:w}=require('./export-unity.cjs');
const assert=require('node:assert/strict');
require('./rotation-fixture.cjs')(w,true);
const {HellDuetSync:sync,HellBodyParts:body,HellBranchGames:games}=w;
function play(seed,rtt,relay,delay,period){
 const cycle=body.cycleForSeed(seed),stageSeed=body.stageSeed(seed,3);
 const state=body.preset('oneFail',cycle);
 const path=[games.pickSuccess(0,seed),...[1,2].map(n=>games.pick(n,state,seed))];
 body.activeState.set(body.preset('mid',cycle));
 const make=()=>w.HellDemoB.create(3,[{id:'sword',level:0},{id:'wand',level:0}],stageSeed,null,
   {interference:true,bossBranches:path.slice()});
 const rooms=[make(),make()],flight=[[],[]],buffer=[[],[]],events=new Set();
 const seats=[0,1],outcome=[],level=[0,0],prior=[0,0],used=[0,0];
 const report=(v)=>[v.phase,v.stage,v.sectors.map(s=>s.complete),v.forms.map(f=>f.id),v.timeLeft,v.interference.target];
 let time=0;
 const pair=seats.map(i=>sync.create({seat:i,epoch:1,relay,
   send(m){flight[1-i].push({due:time+Math.ceil(rtt*.03),m});return true;},
   apply(dt,input){
     if(!outcome[i])outcome[i]=rooms[i].tick(dt,input);
   },
   digest:()=>JSON.stringify(report(rooms[i].view())),
   fault:why=>{throw Error('seat '+i+': '+why);}
 }));
 pair.forEach(p=>{p.ping(rtt);p.resume(0);});
 for(;time<60*300&&(!outcome[0]||!outcome[1]);time++)for(const i of seats){
   const net=pair[i],q=flight[i],inbox=buffer[i];
   while(q[0]?.due<=time)net.receive(q.shift().m);
   if((time+i*2)%period===0){
     const v=rooms[i].view(),sector=v.sectors[v.stage];
     let next=0;
     if(v.phase==='active'){
       const prompts=sector.branchId?w.HellBranchGames3D.boardKeys(sector):w.HellCartHUD.trialGuide(sector).prompts;
       next=followPrompt(prompts[i],i,prior[i]);
       if(next)used[i]++;
       events.add(sector.branchId||'cart');
     }
     prior[i]=next;inbox.push({t:time+delay,mask:next});
   }
   while(inbox[0]?.t<=time)level[i]=inbox.shift().mask;
   net.advance(1/60,level[i]);level[i]&=31;
 }
 const snap=rooms[0].view(),intrusion=snap.interference;
 const debug=JSON.stringify([seed,rtt,cycle,path,outcome,report(snap),used,[...events]]);
 assert.equal(outcome[0],outcome[1],debug);
 assert.equal(outcome[0],'win',debug);
 assert.deepEqual([intrusion.rotations,intrusion.rewrites],[1,1],debug);
 assert.equal(events.size,4,debug);
 assert(used.every(n=>n>20)&&pair.every(s=>s.state.verified>60),debug);
 return {cycle,spent:rooms[0].duration-snap.timeLeft,frames:pair[0].state.verified};
}

// Stratify the high bits across all five decks. Keep the six trial seeds
// in each deck stable so future UI or physics changes replay the same rooms.
const cases=[
  [40,false,12,6],[170,false,14,7],[197,false,15,7],[258,false,16,10],
  [210,true,14,7],[325,true,15,7],[410,true,17,7],[485,true,18,9],
  [565,true,14,7],[750,true,19,8]
];
const samples=[];
for(let i=0;i<30;i++){
  const seed=Math.floor((i+.7)*0x100000000/30);
  for(const args of cases)samples.push(play(seed,...args));
}
assert.equal(new Set(samples.map(s=>s.cycle)).size,5);
console.log('PASS',samples.length,'witch duels,',
  samples.reduce((sum,s)=>sum+s.frames,0),'verified pairs,',
  Math.max(...samples.map(s=>s.spent)).toFixed(1),'seconds max active time');
