/* A take is a short sequence of real controller inputs at 60 Hz. Choose an
   example with a different first objective from the room waiting behind the door. */
(() => {
  'use strict';
  const variants={
    shatter:s=>Math.cos(s.gate)>0,rail:s=>s.e.y,forge:s=>s.firstSide,mirrors:s=>s.firstReceiver,
    volley:s=>s.drift>0,bridge:s=>s.side,hunt:s=>s.key,brew:s=>s.firstBay,bells:s=>s.first,
    aegis:s=>Math.abs(s.socket.x-s.core.x)>100?Math.sign(s.socket.x-s.core.x):2*Math.sign(s.socket.y-s.core.y),
    siege:s=>s.high,portrait:s=>s.wanted,glass:s=>s.spin,post:s=>s.addr[0],floe:s=>s.dock,
    tram:s=>s.want,loom:s=>s.pattern[0],drill:s=>s.slice,lanterns:s=>s.sign,resonance:s=>s.path[0]
  };
  function unpack(mask){
    return {x:Number(!!(mask&2))-Number(!!(mask&1)),y:Number(!!(mask&8))-Number(!!(mask&4)),held:!!(mask&16),action:!!(mask&32)};
  }
  function variant(id,state){
    const read=variants[id]||window.HellMinis.games.find(game=>game.id===id).variant;
    return read(state);
  }
  function create(id,live){
    const key=variant(id,live.checkpoint());
    const tape=window.HellLessonTakes[id].find(t=>t.variant!==key);
    const example=()=>window.HellMinis.create(id,{seed:tape.seed,silent:true});
    const duration=tape.frames/60,rate=duration/Math.max(3.25,Math.min(5.6,duration*1.04));
    const actor=example();
    let index=0,remaining=tape.keys[0][0],carry=0,lead=.39,finished=false,masks=[0,0],flashes=[0,0];
    return {
      get done(){return finished;},
      practice:()=>window.HellMinis.create(id,{seed:tape.seed}),
      tick(dt){
        flashes=flashes.map(v=>Math.max(0,v-dt));
        if(lead>0){lead-=dt;return;}
        if(finished)return;
        carry+=dt*rate;
        while(carry>=1/60&&!finished){
          carry-=1/60;const row=tape.keys[index];masks=[row[1],row[2]];
          masks.forEach((mask,i)=>{if(mask&32)flashes[i]=.28;});
          actor.tick(1/60,{p1:unpack(masks[0]),p2:unpack(masks[1])});
          if(--remaining===0){index++;if(index===tape.keys.length)finished=true;else remaining=tape.keys[index][0];}
        }
      },
      draw:(ctx,options)=>actor.draw(ctx,options),
      cues:()=>finished?['함께 돌파!','함께 돌파!']:actor.cues(),
      keys(){return masks.map((mask,i)=>{
        if(finished)return '✓';
        const names=i?['←','→','↑','↓']:['A','D','W','S'];
        const out=names.filter((_,j)=>mask&(1<<j));if((mask&16)||flashes[i]>0)out.push(i?'ENTER':'SPACE');
        return out.join(' + ');
      });}
    };
  }
  window.HellLessons={variant,create};
})();
/* Two performers use the normal boss controls in the door's final-relay preview. */
window.HellBossLessonInput=(s,frame)=>{
  const sword={},wand={},pair={p1:sword,p2:wand},k=s.work;
  if(s.phase==='counter'&&s.elapsed>.52){sword.action=true;wand.action=true;return pair;}
  if(s.phase!=='work'||k.t<.18)return pair;
  const steer=(p,actor,axis,target)=>{
    const delta=target-k[axis][actor];p[axis]=Math.abs(delta)>.12?Math.sign(delta):0;
  };
  const choose=(p,index)=>{if(index===1)p.y=-1;else p.x=index-1;};
  // A tap has a release between beats. The two performers play on alternate beats.
  const swordBeat=frame%6===0,wandBeat=frame%6===3;
  const device=window.HellFairDevices?.[k.id];
  if(device){device.pilot(k,sword,wand,frame);return pair;}
  switch(k.id){
    case 'shatter':sword.held=k.value<.53;wand.action=!sword.held&&wandBeat;break;
    case 'rail':steer(sword,0,'y',k.goal);steer(wand,1,'y',k.goal);
      wand.action=!k.phase&&k.flags[1]&&wandBeat;sword.action=k.phase&&k.flags[0]&&swordBeat;break;
    case 'forge':wand.held=!k.phase&&k.value<.65;sword.action=!k.phase&&k.flags[1]&&swordBeat;wand.action=k.phase&&wandBeat;break;
    case 'mirrors':steer(sword,0,'y',k.goal);sword.held=true;steer(wand,1,'y',-k.goal*.67);
      wand.action=k.flags[0]&&k.flags[1]&&wandBeat;break;
    case 'volley':steer(wand,1,'x',k.goal);sword.action=k.phase!==1&&swordBeat;wand.action=k.phase===1&&wandBeat;break;
    case 'bridge':sword.x=k.side;sword.held=true;steer(wand,1,'x',-k.goal);wand.action=k.value>.62&&wandBeat;break;
    case 'hunt':wand.held=true;choose(sword,k.note);sword.action=k.phase===1&&swordBeat;steer(wand,1,'x',k.goal+.12*Math.sin(k.t*2.6));break;
    case 'brew':steer(sword,0,'x',k.goal);steer(wand,1,'x',k.goal);sword.held=true;wand.held=!k.armed||!k.flags[0];break;
    case 'bells':case 'post':choose(sword,k.note);choose(wand,k.note);sword.action=!k.phase&&swordBeat;wand.action=k.phase&&wandBeat;break;
    case 'aegis':sword.held=wand.held=true;sword.x=k.phase?k.side:-1;wand.x=k.phase?k.side:1;break;
    case 'siege':sword.held=!k.phase&&k.value<.60;steer(wand,1,'y',k.goal);wand.action=k.phase&&wandBeat;break;
    case 'portrait':choose(sword,k.note);sword.held=true;steer(wand,1,'x',k.goal);wand.action=k.flags[0]&&wandBeat;break;
    case 'glass':sword.x=k.side;wand.held=k.value<.62;sword.action=!wand.held;break;
    case 'floe':steer(sword,0,'x',k.goal);steer(sword,0,'y',-k.goal*.52);sword.action=!k.phase&&swordBeat;
      steer(wand,1,'y',k.goal);wand.held=!!k.phase;break;
    case 'tram':wand.x=k.side;wand.action=!k.phase&&wandBeat;sword.action=k.phase&&swordBeat;break;
    case 'loom':steer(sword,0,'y',(k.phase?-k.side:k.side)*.55);sword.held=true;choose(wand,k.phase?2-k.note:k.note);wand.action=wandBeat;break;
    case 'drill':choose(wand,k.note);wand.held=true;steer(sword,0,'x',k.goal);sword.held=k.flags[1];break;
    case 'lanterns':sword.held=wand.held=true;steer(sword,0,'x',k.goal);steer(wand,1,'y',-k.goal);break;
    case 'resonance':choose(wand,k.note);wand.action=!k.phase&&wandBeat;steer(sword,0,'x',k.goal);sword.action=k.phase&&swordBeat;break;
  }
  return pair;
};
