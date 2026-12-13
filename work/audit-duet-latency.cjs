'use strict';
// Feed each client exclusively from its own last drawn prompt. Capture input
// reaction and transport delay, instead of supplying a precomputed replay.
const {follow}=require('./audit-duet-sync.cjs');
const {window:w}=require('./export-unity.cjs');
require('./rotation-fixture.cjs')(w,true);
const {LIST}=w.HellBranchGames;
const assert=require('node:assert/strict');
const {create,hz}=w.HellDuetSync;
// Simulated clocks. This test makes no connections to external services.
function run(meta,relay,latency,rate=60,humanDelay=0,cadence=6,seed=137) {
 const queues=[[],[]],clocks=[0,0],rates=[60,rate];
 let now=0,peak=0,wait=0,samples=0;
 const games=[0,1].map(()=>w.HellDemoB.create(meta.stage,meta.forms,seed,null,{branchId:meta.id}));
 const held=[0,0],actions=[[],[]],result=[],counts=[0,0];
 const pair=[0,1].map(seat=>create({
   seat,epoch:44,relay,send(packet){queues[1-seat].push({packet,t:now+latency*.03+Math.floor(1.7*Math.abs(Math.sin(now*.09)))});return true;},
   apply(dt,p){if(!result[seat])result[seat]=games[seat].tick(dt,p);},
   digest(){const s=games[seat].view().state;return JSON.stringify([s.complete,s.elapsed,s.actors.map(a=>[a.x,a.y])]);},
   fault(why){throw Error(meta.id+' '+why);}
 }));
 pair.forEach(s=>{s.ping(latency);s.resume(0);});
 for(now=1;(!result[0]||!result[1])&&now<60*280;now++){
   for(const i of [0,1]){
     const s=pair[i],q=queues[i];
     while(q[0]?.t<=now)s.receive(q.shift().packet);
     if(rates[i]*(now-clocks[i])<hz)continue;
     if(now>=counts[i]){
       const a=actions[i];
       const mask=follow(games[i].view(),i,a.length?a[a.length-1].mask:held[i]);
       a.push({t:now+humanDelay,mask});counts[i]=now+cadence;
     }
     const a=actions[i];
     while(a[0]?.t<=now)held[i]=a.shift().mask;
     s.advance((now-clocks[i])/hz,held[i]);clocks[i]=now;
     held[i]&=31;
     const b=s.state.own-s.state.played;peak=Math.max(peak,b);wait+=b;samples++;
   }
 }
 assert.equal(result[0],result[1],meta.id+' different outcomes');
 assert.equal(result[0],'win',meta.id+' '+[seed,relay,latency,rate,humanDelay,cadence].join('/'));
 assert(peak<=(relay?16:14),meta.id+' stale input backlog '+peak);
 assert(pair.every(s=>s.state.verified>hz&&!s.state.failed));
 return {ok:result[0]==='win',n:games[0].view().state.complete,peak,avg:wait/samples,seconds:Math.round(now/hz)};
}
// direct and relay, round-trip ms, guest fps, reaction in ticks, reading interval.
const cases=[
 [false,18,60,5,6],[false,120,30,6,6],[false,240,20,7,6],
 [false,40,6,6,12],[true,450,30,5,6],[true,590,60,6,7],[true,710,20,3,6]];
// Run the same HUD with less frequent decisions and 200–317 ms reactions.
const slower=[
  [false,20,60,13,7],[false,105,60,16,7],[false,20,30,19,8],[false,180,30,13,6],
  [true,410,60,12,6],[true,560,60,13,7],[true,650,30,16,7],[true,780,24,19,8]];
for(const seed of [137,1])for(const settings of slower)cases.push([...settings,seed]);
const failures=[];
for(const c of cases){
 const a=[];
 for(const m of LIST){
   try{a.push(run(m,...c));}
   catch(error){
     if(!(error instanceof assert.AssertionError))throw error;
     failures.push(error.message.split('\n')[0]);
   }
 }
 console.log(a.length===LIST.length?'PASS':'FAIL',c.join('/').padEnd(18,' '),a.length+'/'+LIST.length,'q',Math.max(...a.map(v=>v.peak)),(a.reduce((n,v)=>n+v.avg,0)/a.length).toFixed(1));
}
assert.deepEqual(failures,[]);
console.log('PASS',LIST.length*cases.length,'live-feedback pairs, all earned three stars');
