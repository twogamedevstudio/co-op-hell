// Shared 60 Hz input timeline. Neither endpoint runs the other seat's clock.
// A slow peer can delay presentation, never spend its partner's timer by itself.
(() => {
  'use strict';
  const hz=60,interval=1/hz,history=512,maskMax=0xffff,once=0xffe0;
  const skip=1<<14,next=1<<15;
  const inRange=(n,max)=>Number.isSafeInteger(n)&&n>=0&&n<=max;
  function pack(p){
    return (p.x<0?1:p.x>0?2:0)|(p.y<0?4:p.y>0?8:0)|(p.held?16:0)|
      (p.left?32:0)|(p.right?64:0)|(p.up?128:0)|(p.down?256:0)|(p.action?512:0)|(p.freeze?1024:0);
  }
  function unpack(n,seat){
    let x=Number(!!(n&2))-Number(!!(n&1)),y=Number(!!(n&8))-Number(!!(n&4));
    if(x&&y){x*=Math.SQRT1_2;y*=Math.SQRT1_2;}
    return {x,y,movementHeld:!!(n&15),held:!!(n&16),action:!!(n&512),jump:!seat&&!!(n&512),
      left:!!(n&32),right:!!(n&64),up:!!(n&128),down:!!(n&256),freeze:!!(n&1024),
      part:(n>>11)&7,skip:!seat&&!!(n&skip),next:!!(n&next)};
  }
  function checksum(value){
    let n=2166136261;
    for(let i=0;i<value.length;i++)n=Math.imul(n^value.charCodeAt(i),16777619);
    return n>>>0;
  }
  function create({seat,epoch,relay,send,apply,digest,fault}){
    const local=new Uint16Array(history),remote=new Uint16Array(history);
    const hashes=new Map(),claims=new Map();
    const relayBatch=6,relayInterval=relayBatch/hz;
    let own=0,other=0,played=0,sent=0,received=0,queued=0,carry=0,budget=0;
    const spareSince=[];
    let pace=1,previousOther=0,clock=0;
    let lastGap=0,recurrence=0,starved=false;
    let lastCheck=0,verified=0,failed=false,ready=false,latency=0,idle=0;
    const bad=reason=>{if(!failed){failed=true;ready=false;fault(reason);}};
    const ring=(n)=>n%history;
    const choice=(name,value=0)=>{
      if(!ready)return;
      if(name==='part'&&value>=1&&value<=5)queued=(queued&~0x3800)|(value<<11);
      if(name==='skip'&&!seat)queued|=skip;
      if(name==='next')queued|=next;
    };
    function compare(n){
      if(!hashes.has(n)||!claims.has(n))return;
      if(hashes.get(n)!==claims.get(n)){bad('desync');return;}
      verified=Math.max(verified,n);claims.delete(n);
    }
    function receive(msg){
      if(failed||msg[0]!=='f'||msg[1]!==epoch)return;
      const [, ,from,ack,data,at,hash]=msg;
      if(!Array.isArray(data)||data.length>96||!inRange(from,other)||!inRange(ack,own)||
         from+data.length>played+128||!inRange(at,played+128)||at%hz||!inRange(hash,0xffffffff)||
         data.some(n=>!inRange(n,maskMax)||((n>>11)&7)>5||(!seat&&(n&skip)))){
        bad('invalid');return;
      }
      received=Math.max(received,ack);
      for(let i=0;i<data.length;i++){
        const tick=from+i;
        if(tick<other){
          if(tick>other-history&&remote[ring(tick)]!==data[i]){bad('desync');return;}
        }else{remote[ring(tick)]=data[i];other++;}
      }
      if(at>verified&&at>=played-history){
        claims.set(at,hash);compare(at);
      }
    }
    function flush(){
      if(failed||own===sent)return;
      if(own-sent>96||own-received>=history-1){bad('behind');return;}
      const data=[];
      for(let i=sent;i<own;i++)data.push(local[ring(i)]);
      if(send(['f',epoch,sent,other,data,lastCheck,hashes.get(lastCheck)??0]))sent=own;
    }
    function advance(seconds,buttons){
      if(!ready||failed)return;
      // Bound how far a phone can move on one old direction. When radio
      // round trips exceed the reaction window, both copies pace themselves
      // against the slower seat. No game rules or clock ticks are skipped.
      const wall=Math.min(1/12,Math.max(0,seconds));
      const lead=relay?14:Math.max(7,Math.min(14,Math.ceil(latency*.03)+5));
      // Reserve time for a human response too. At 200–300 ms a quick
      // direction correction can otherwise cross the entire landing zone.
      const target=Math.min(1,Math.max(.55,relay?400/(400+latency*.65):425/(325+latency)));
      pace+=Math.max(-wall*.7,Math.min(wall*.55,target-pace));
      const dt=wall*pace;
      queued|=buttons&once;
      carry+=dt*hz;
      let count=Math.floor(carry+1e-7);
      carry=Math.max(0,carry-count);
      // A staggered launch and occasional slow frames must not build up extra input latency.
      if(count&&other-own>2)count+=Math.min(3,other-own-1);
      count=Math.min(count,other+lead-own,played+(relay?16:14)-own);
      for(let i=0;i<count;i++){
        local[ring(own++)]=(buttons&~once)|queued;
        queued=0;
      }
      // Keep the broker's ten sends/second budget even when the game clock slows.
      idle+=wall;
      if(own>sent&&(!relay||idle+1e-9>=relayInterval)){flush();idle=0;}
      budget+=dt*hz;
      const due=Math.floor(budget+1e-7),available=Math.min(own,other)-played;
      budget=Math.max(0,budget-due);
      // After repeated underruns a surplus must survive another observed
      // jitter cycle. Consecutive empty renders count as one gap.
      clock+=wall;
      if(due){
        if(available<due&&!starved&&played){
          recurrence=lastGap&&clock-lastGap<history/hz?clock-lastGap:0;
          lastGap=clock;
        }
        starved=available<due;
        const surplus=Math.max(0,available-due);
        while(spareSince.length<surplus)spareSince.push(clock);
        spareSince.length=surplus;
        const burst=surplus>(relay?relayBatch:1)+2;
        const sustained=surplus&&clock-spareSince[0]>=.5+recurrence&&other>previousOther&&previousOther>played;
        const extra=burst?2:sustained?1:0;
        if(extra)spareSince.splice(0,extra);
        previousOther=other;
        simulate(Math.min(available,due+extra));
      }
    }
    function simulate(steps){
      const running=ready;
      for(let i=0;i<steps&&!failed&&(!running||ready);i++){
        const a=local[ring(played)],b=remote[ring(played)];
        apply(interval,{p1:unpack(seat?b:a,0),p2:unpack(seat?a:b,1)},i===steps-1);
        played++;
        if(played%hz===0){
          lastCheck=played;
          hashes.set(played,checksum(digest()));
          hashes.delete(played-9*hz);claims.delete(played-9*hz);
          compare(played);
        }
      }
    }
    function stop(){
      ready=false;queued=carry=budget=idle=0;
    }
    // Flush before acknowledging a pause. Both sides settle at the later already
    // presented frame, then discard ONLY input scheduled beyond that boundary.
    function seal(){if(ready)flush();stop();return played;}
    function align(frame){
      if(ready||!inRange(frame,Math.min(own,other))||frame<played){bad('behind');return;}
      simulate(frame-played);
    }
    // A replacement channel can arrive while the old one still appears
    // connected, or after just one seat has accepted a resume. An ACK from
    // that old channel may cover speculative inputs the sender has discarded.
    // Re-request from the last applied tick, preserving our own input history
    // so that the slower screen can catch up to the other player's pose.
    function recover(){
      stop();
      other=played;
      return played;
    }
    function resend(ack){
      if(!inRange(ack,own)||own-ack>96){bad('behind');return;}
      sent=received=ack;
      flush();
    }
    function resume(frame){
      if(failed)return;
      if(frame!==played){bad('desync');return;}
      previousOther=sent=received=other=own=played;
      clock=spareSince.length=lastGap=recurrence=0;
      starved=false;
      pace=1;ready=true;
    }
    return Object.freeze({advance,receive,choice,stop,resume,seal,align,recover,resend,
      setRelay(enabled){relay=enabled;},
      ping(ms){if(inRange(ms,10000))latency=ms;},
      get ack(){return other;},
      get played(){return played;},
      get state(){return {seat,epoch,played,received,own,other,verified,ready,failed,checksum:hashes.get(lastCheck)??0};}
    });
  }
  window.HellDuetSync=Object.freeze({create,pack,unpack,hz});
})();
