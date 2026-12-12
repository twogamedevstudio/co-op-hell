'use strict';
// Feed the C# timeline actual operation sequences and packet boundaries recorded
// by two web timelines. No broker or clocks are needed for the parity check.
const path=require('node:path'),fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const window={};
vm.runInNewContext(fs.readFileSync(path.join(__dirname,'hellsite/src/duet-sync.js'),'utf8'),{window});
const sync=window.HellDuetSync;
function sample(relay){
  const epoch=0xf835ac17,ops=[],packets=[],frames=[],queue=[[],[]],state=[0,0];
  let time=0,seed=71;
  const rand=n=>((seed=Math.imul(1664525,seed)+1013904223>>>0)%n);
  const seats=[0,1].map(seat=>sync.create({
    seat,epoch,relay,
    apply(dt,{p1:a,p2:b},draw){
      assert.equal(dt,1/60);
      const word=p=>sync.pack(p)|(p.part<<11)|(p.skip<<14)|(p.next<<15);
      const raw=[word(a),word(b)];
      state[seat]=(Math.imul(state[seat]^raw[0],29)+raw[1])>>>0;
      frames.push([seat,...raw,+draw]);
    },
    send(m){
      const [, ,start,ack,words,check,hash]=m;
      packets.push([seat,start,ack,check,hash,...words]);
      queue[1-seat].push({due:time+(relay?9:1)+rand(4),m});
      return true;
    },
    digest:()=>`결계/${state[seat]}`,fault:m=>assert.fail(m)
  }));
  function step(s,what,...args){
    ops.push([s,what,...args]);
    return seats[s][what](...args);
  }
  function deliver(s,all=false){
    const q=queue[s];
    while(q.length&&(all||q[0].due<=time)){
      const {m}=q.shift();step(s,'receive',m);
      if(rand(35)===2)step(s,'receive',m);
    }
  }
  for(let s=0;s<2;s++){
    step(s,'resume',0);
    step(s,'receive',['f',epoch-1,0,0,[111],0,0]);
  }
  for(;time<1340;time++){
    for(let s=0;s<2;s++){
      deliver(s);
      if(time%180===0)step(s,'ping',(relay?350:11)+rand(320));
      if(time%57===2){step(s,'choice','part',rand(5)+1);step(s,'choice','next');}
      if(time%81===3)step(s,'choice','skip');
      if(s&&time%55===41)continue;
      const frame={x:rand(3)-1,y:rand(3)-1,held:!!rand(2),action:rand(32)===7,freeze:rand(47)===4,
        left:rand(45)===5,up:rand(34)===6,right:rand(27)===5,down:rand(25)===7};
      step(s,'advance',time%73===0?.19:1/[60,90,40,72,37,144][rand(6)],sync.pack(frame));
    }
    if(time===395||time===912||time===1339){
      if(time===912){
        for(let s=0;s<2;s++){queue[s].length=0;step(s,'recover');}
        for(let s=0;s<2;s++)step(s,'resend',seats[1-s].ack);
      }
      const frame=Math.max(step(0,'seal'),step(1,'seal'));
      for(let s=0;s<2;s++){deliver(s,true);step(s,'align',frame);}
      assert.equal(state[0],state[1]);
      if(time<1339)for(let s=0;s<2;s++)step(s,'resume',frame);
    }
  }
  const final=seats.map(({state:s})=>[s.played,s.received,s.own,s.other,s.verified,s.checksum]);
  assert(final.every(f=>f[4]>500));
  return {relay,epoch,ops,packets,frames,final};
}
module.exports=()=>[sample(false),sample(true)];
