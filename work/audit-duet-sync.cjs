'use strict';
// Play each board from the rendered key instructions. Two independent copies of
// the rules consume one seat apiece through the real sync codec. No hosted server.
const assert=require('node:assert/strict');
const {window:w}=require('./export-unity.cjs');
const vm=require('node:vm'),path=require('node:path'),fs=require('node:fs');
vm.runInNewContext(fs.readFileSync(path.join(__dirname,'hellsite/src/duet-sync.js'),'utf8'),{window:w});
const {create,pack,unpack,hz}=w.HellDuetSync;
const games=w.HellBranchGames,branch=w.HellBranchGames3D,dt=1/hz;
function follow(v,i,prior){
  return followPrompt(branch.boardKeys(v)[i],i,prior);
}
function followPrompt(prompt,i,prior){
  const cue=branch.guideKey(prompt,i);
  if(!cue||cue.wait||cue.release||cue.verb==='떼기')return 0;
  const keys=cue.text.split('+');
  const x=+(keys.includes('D')||keys.includes('→'))-+(keys.includes('A')||keys.includes('←'));
  const y=+(keys.includes('S')||keys.includes('↓'))-+(keys.includes('W')||keys.includes('↑'));
  const act=keys.includes(i?'ENTER':'SPACE');
  return pack({x,y,held:act&&['제동','꾹','유지','멈춤'].includes(cue.verb),action:act&&!(prior&16)});
}
function record(build){
  const g=build(),tape=[];
  let input=[0,0],result;
  while(!result&&tape.length<hz*82){
    input=tape.length%7===0?input.map((m,i)=>follow(g.view(),i,m)):input.map(m=>m&31);
    tape.push(input);
    result=g.tick(dt,{p1:unpack(input[0],0),p2:unpack(input[1],1)});
  }
  assert.equal(result,'win',g.name+' digital controls');
  return tape;
}
function fingerprint(game){
  const s=game.view().state;
  return JSON.stringify([s.branchId,s.elapsed,s.complete,s.actors.map(a=>[a.x,a.y]),s.timeLeft,s.flash]);
}
function run(meta,relay,forms){
  const build=()=>w.HellDemoB.create(meta.stage,forms,137,null,{branchId:meta.id});
  const tape=record(build),copies=[build(),build()],outcomes=[],queue=[[],[]],seen=[0,0];
  let time=0;
  const pair=[0,1].map(seat=>create({
    epoch:17,seat,relay,
    send(packet){
      const latency=relay?14+seat*3:2+seat;
      queue[1-seat].push({packet,when:time+latency+time%3});
      return true;
    },
    apply(d,p){
      if(outcomes[seat])return;
      const n=seen[seat]++;
      assert.deepEqual([pack(p.p1),pack(p.p2)],tape[n],meta.id+' input pair '+n);
      outcomes[seat]=copies[seat].tick(d,p);
    },
    digest:()=>fingerprint(copies[seat]),
    fault:why=>assert.fail(meta.id+' seat '+seat+' '+why)
  }));
  for(const sim of pair){sim.ping(relay?560:80);sim.resume(0);}
  const target=Math.floor(tape.length/hz)*hz;
  for(;time<tape.length*3+170;time++){
    if(outcomes.every(Boolean)&&outcomes.length===2&&pair.every(s=>s.state.verified>=target&&s.state.played>=tape.length))break;
    pair.forEach((sim,i)=>{
      while(queue[i][0]?.when<=time)sim.receive(queue[i].shift().packet);
      sim.advance(dt,tape[sim.state.own]?.[i]??0);
    });
  }
  for(const [i,sim] of pair.entries()){
    assert.equal(outcomes[i],'win');assert.equal(copies[i].view().state.complete,3);
    assert(sim.state.verified>=Math.floor(tape.length/hz)*hz);
  }
  assert.equal(fingerprint(copies[0]),fingerprint(copies[1]));
  return tape.length;
}

// Dissimilar rendering rates, a radio stall, tab suspension, a ticketed
// reconnect, and a mid-flight joint pause. A lost uplink cannot run the clock.
function jitter(relay,rate1,rate2){
  const frames=[[],[]],pending=[[],[]],rates=[rate1,rate2],next=[0,0],last=[0,0];
  let t=0;
  const pair=[0,1].map(seat=>create({
    seat,epoch:8,relay,
    send(packet){
      if(t<8||t>=10)pending[1-seat].push({packet,at:t+(relay?.21:.037)+Math.abs(Math.sin(t*31))*.044});
      return true;
    },
    apply(d,input){frames[seat].push(pack(input.p1)*65536+pack(input.p2));},
    digest:()=>frames[seat].slice(-hz).join(','),fault:why=>assert.fail(why+' at '+t)
  }));
  pair.forEach(s=>{s.ping(relay?560:112);s.resume(0);});
  const flush=()=>pair.forEach((s,i)=>{while(pending[i].length)s.receive(pending[i].shift().packet);});
  function align(){
    const latest=Math.max(...pair.map(s=>s.seal()));
    flush();pair.forEach(s=>s.align(latest));
    assert.deepEqual(...frames);
    pair.forEach(s=>s.resume(latest));
  }
  let frozen;
  for(let clock=1;clock<=34000;clock++){
    t=clock*.001;
    if(clock===6000)align();
    if(clock===8000)flush();
    if(clock===9500)frozen=frames.map(f=>f.length);
    if(clock===10000){
      assert.deepEqual(frames.map(f=>f.length),frozen,'clocks run without the other seat');
      pair.forEach(s=>s.stop());
      pair.forEach((s,i)=>s.resend(pair[1-i].ack));
      flush();align();
    }
    for(const [i,sim] of pair.entries()){
      while(pending[i][0]?.at<=t)sim.receive(pending[i].shift().packet);
      if(t<next[i])continue;
      const p=pack({x:Math.sign(Math.sin(3*t)),y:i,held:clock%7<3,action:clock%13===0,freeze:clock%307===0});
      sim.advance(t-last[i],p);last[i]=t;next[i]+=1/rates[i];
    }
  }
  align();
  for(const s of pair){assert(s.state.verified>700&&s.state.played-s.state.verified<=120,JSON.stringify(s.state));assert.equal(s.state.failed,false);}
  return frames[0].length;
}
// A phone can reconnect before the other browser sees the old link close.
// Also lose the link between the two halves of the "play" handshake. The
// paused peer can still have ACKs for input that its partner discarded.
function recovery(relay,first){
  const frames=[[],[]],queue=[[],[]];
  const pair=[0,1].map(seat=>create({
    seat,epoch:12,relay,
    send(packet){queue[1-seat].push(packet);return true;},
    apply(d,input){frames[seat].push(pack(input.p1)*65536+pack(input.p2));},
    digest:()=>frames[seat].slice(-hz).join(','),fault:reason=>assert.fail(reason+' on '+seat)
  }));
  const drain=i=>{while(queue[i].length)pair[i].receive(queue[i].shift());};
  function play(n,lag=0){
    for(let tick=0;tick<n;tick++){
      for(const [i,s] of pair.entries()){
        if(tick<n-lag)drain(i);
        s.advance(dt,pack({x:i?-1:1,y:tick%5===0?1:0,held:(tick+2*i)%9>5,action:(tick+i)%7===0}));
      }
    }
  }
  function reconnect(){
    queue.forEach(q=>q.splice(0)); // Drop all packets in the old channel.
    const checkpoint=pair.map(s=>s.recover());
    for(const s of pair){
      assert.equal(s.ack,s.played);
      s.advance(1,512);
    }
    assert.deepEqual(queue,[[],[]]);
    pair[1].resend(checkpoint[0]);drain(0);
    pair[0].resend(checkpoint[1]);drain(1);
    const latest=Math.max(...checkpoint);
    pair.forEach(s=>s.align(latest));
    assert.deepEqual(frames[0],frames[1]);
    return latest;
  }
  pair.forEach(s=>s.resume(0));
  play(159,12);
  // Only the slower seat detected a failure. The faster side may still
  // consume the last batch while the remote tab is suspended.
  pair[1-first].stop();
  drain(first);
  for(let k=0;k<3;k++)pair[first].advance(4*dt,512);
  assert(pair[first].played>pair[1-first].played);
  let at=reconnect();
  pair[first].resume(at);
  pair[first].advance(4*dt,2); // rewritten input after the first resume
  assert(pair[1-first].state.other>at,'stale ACK must cover speculative inputs');
  at=reconnect();
  pair.forEach(s=>s.resume(at));
  play(190);
  reconnect();
  for(const s of pair)assert(s.state.verified>=300&&!s.state.failed);
}
function boundary(){
  const sample=pack({x:-1,y:1,action:true,freeze:true,held:true,up:true,left:true});
  const inputs=[],rejected=[];
  const sim=create({seat:1,epoch:7,relay:false,apply:(dt,p)=>inputs.push(p),
    send:()=>true,digest:()=>'',fault:reason=>rejected.push(reason)});
  sim.resume(0);sim.choice('skip');sim.choice('part',3);
  sim.receive(['f',6,0,0,[65536],0,0]); // stale round
  sim.receive(['f',7,0,0,[0,0,0,0],0,0]);
  sim.advance(.005,sample);sim.advance(4*dt,16);
  assert.equal(inputs[0].p2.part,3);
  assert(!inputs.some(p=>p.p2.skip||p.p1.action));
  assert.equal(inputs.filter(p=>p.p2.action).length,1);
  assert.equal(inputs.filter(p=>p.p2.freeze).length,1);
  sim.receive(['f',7,4,0,[1.23],0,0]);assert.deepEqual(rejected,['invalid']);
  for(const bad of [[16384],[-1],[0xffff],Array(128).fill(1),[null]]){
    const faults=[];
    const target=create({seat:0,epoch:1,fault:reason=>faults.push(reason)});
    target.receive(['f',1,0,0,bad,0,0]);assert.deepEqual(faults,['invalid']);
  }
  const fail=[];
  const sync=create({seat:0,epoch:3,relay:false,apply(){},send:()=>true,digest:()=>'left',fault:x=>fail.push(x)});
  sync.resume(0);
  for(let i=0;i<hz;i++){
    sync.receive(['f',3,i,i,[0],0,0]);sync.advance(dt,0);
  }
  sync.receive(['f',3,hz,hz,[0],hz,1]);
  assert.deepEqual(fail,['desync']);assert.equal(sync.state.ready,false);
}
function main(){
  boundary();
  for(const relay of [false,true])for(const first of [0,1])recovery(relay,first);
  let ticks=0,plays=0;
  for(const m of games.LIST)for(const a of m.seats[0])for(const b of m.seats[1]){
    for(const relay of [false,true]){ticks+=run(m,relay,[a,b]);plays++;}
  }
  let varied=0;
  for(const relay of [false,true])for(const rates of [[20,144],[60,30],[24,90],[60,60]])varied+=jitter(relay,...rates);
  console.log('PASS',plays,'duets,',ticks,'verified input pairs,',varied,'frames across 8 mixed-rate sessions');
}
if(require.main===module)main();
module.exports={record,follow,followPrompt};
