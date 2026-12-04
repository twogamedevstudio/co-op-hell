/* Input, collisions and stage timing for the two-player chambers. */
(() => {
  'use strict';
  const TAU=Math.PI*2, PI=Math.PI;
  const ink='#19131e',paper='#fff1d5',orange='#ff9b57',mint='#79f5d8',gold='#ffdc70',pink='#ff697d';
  const games=[
    {id:'shatter',name:'맞물림 금고',view:'금고 정면',layout:'bench',verb:'금고를 열어!',sword:'스페이스로 손잡이를 돌려 금빛 홈에서 멈추기',wand:'손잡이와 홈이 포개지면 ENTER를 눌러 핀 꽂기',duration:8},
    {id:'rail',name:'광산 특급',view:'횡스크롤',layout:'side',verb:'광석을 깨고 해골을 넘겨!',sword:'W·S로 선로를 맞춰 풀린 광석과 해골 베기',wand:'↑·↓로 선로를 맞춰 광석 봉인과 솟은 해골 쏘기',duration:9},
    {id:'forge',name:'펄펄 대장간',view:'모루 근접',layout:'bench',verb:'달궈서 펴!',sword:'A·D로 휜 곳에 맞춰 금빛이 되면 스페이스',wand:'ENTER를 꾹 눌러 가열하고, 양면이 펴지면 다시 ENTER를 눌러 담금질',duration:9},
    {id:'mirrors',name:'반사 광선포',view:'분할 1인칭',layout:'first',verb:'문양을 교신해!',sword:'W로 위 문양, S로 아래 문양을 골라 스페이스 유지',wand:'주문 문양을 알려주고 ↑·↓로 포신을 맞춰 ENTER 발사',duration:9},
    {id:'volley',name:'해골 스매시',view:'코트 추적',layout:'court',verb:'셋 만에 꽂아!',sword:'A·D로 공을 받아 스페이스. 돌아오는 공은 한 번 더 스매시!',wand:'방향키로 민트 고리에 날아가 ENTER로 검에게 토스',duration:8},
    {id:'bridge',name:'반격의 도개교',view:'쿼터뷰',layout:'quarter',verb:'폭탄으로 징을 울려!',sword:'W·S로 길을 맞춘 뒤 A·D로 대포를 보고 방패 유지',wand:'검 뒤 민트 원에 서서 방패가 빛날 때 ENTER',duration:9},
    {id:'hunt',name:'도깨비 야바위',view:'테이블 추적',layout:'table',verb:'열쇠 도둑을 잡아!',sword:'2P가 비춘 열쇠를 따라가 A·D와 스페이스로 들추기',wand:'방향키와 ENTER 유지로 열쇠를 비추고 도망친 혼을 흡입',duration:9},
    {id:'brew',name:'폭탄 호박 수프',view:'수직 스크롤',layout:'lift',verb:'호박을 건네!',sword:'A·D로 냄비를 금빛 받침에 옮기고 스페이스로 받아 내기',wand:'방향키로 호박에 다가가 ENTER를 꾹 누른 뒤 받침 위에서 떼기',duration:9},
    {id:'bells',name:'메아리 종탑',view:'종탑 정면',layout:'bench',verb:'같은 음을 울려!',sword:'A·W·D로 종 선택, 스페이스로 선창하거나 같은 음으로 화답',wand:'←·↑·→로 종 선택, ENTER로 선창하거나 같은 음으로 화답',duration:10},
    {id:'aegis',name:'영혼 올가미',view:'탑다운',layout:'top',verb:'두 홈을 밝혀!',sword:'핵 한쪽에서 스페이스 유지. 함께 움직여 빛난 홈 두 곳에 넣기',wand:'핵 반대쪽에서 ENTER 유지. 탄을 피하며 검과 같은 방향으로 끌기',duration:8}
  ];
  const at=(x,y)=>({x,y}), clamp=(v,l,h)=>Math.max(l,Math.min(h,v)),rand=(l,h)=>l+Math.random()*(h-l);
  const dist=(p,q)=>Math.hypot(p.x-q.x,p.y-q.y),lerp=(a,b,t)=>a+(b-a)*t;
  function roll(s){
    if(s.rng==null)return Math.random();
    s.rng=(Math.imul(1664525,s.rng)+1013904223)>>>0;return s.rng/4294967296;
  }
  const between=(s,lo,hi)=>lo+roll(s)*(hi-lo);
  const lane=(k)=>173+k*103, randomLane=s=>Math.floor(roll(s)*3);
  const actor=(x,y)=>({x,y,face:1,lean:0,pop:0,held:false,charge:0,dx:0,dy:0});
  const neutral={x:0,y:0,action:false,held:false};
  function move(p,i,dt,speed,bounds=[55,905,128,437]){
    const x=i.x||0,y=i.y||0,d=Math.max(1,Math.hypot(x,y));
    p.x=clamp(p.x+x/d*speed*dt,bounds[0],bounds[1]);p.y=clamp(p.y+y/d*speed*dt,bounds[2],bounds[3]);
    if(x)p.face=Math.sign(x);p.lean+=(x*.09-p.lean)*Math.min(1,dt*15);
  }
  function hit(s,p,col,text='',count=13){
    s.impacts.push({p:{...p},col,text,count,age:0,phase:between(s,0,TAU)});
    s.jolt=Math.max(s.jolt,.11);
  }
  function trail(s,a,b,col){s.traces.push({a:{x:a.x,y:a.y},b:{x:b.x,y:b.y},col,life:.18});}
  function note(s,n){if(!s.silent)window.HellApp?.sound?.('note'+n);}
  const scenes={};
  const shortest=(a,b)=>Math.atan2(Math.sin(a-b),Math.cos(a-b));
  scenes.shatter={
    settled:s=>s.phase==='pin'&&s.n===1,
    init(s){
      s.a=actor(182,339);s.b=actor(776,339);s.b.face=-1;s.n=0;s.phase='crank';s.elapsed=0;
      s.spin=between(s,0,TAU);s.gate=s.spin+between(s,1.25,2.45);s.travel=0;s.meshed=false;s.pins=[0,0];s.flash=0;
    },tick(s,i,dt){
      s.flash=Math.max(0,s.flash-dt);s.elapsed+=dt;
      if(s.phase==='crank'){
        if(i.p1.held||i.p1.action){const step=dt*(2.46+s.power*.10);s.spin+=step;s.travel+=step;}
        s.meshed=s.travel>.52&&Math.abs(shortest(s.spin,s.gate))<.52+(s.magic+s.power)*.045;
        if(i.p2.action){
          s.flash=.24;
          if(s.meshed){s.phase='pin';s.elapsed=0;note(s,2);}
          else{hit(s,s.b,pink,'홈을 맞춰!',3);}
        }
      }else{
        s.pins[s.n]=clamp(s.elapsed/.42,0,1);
        if(s.elapsed>=.42){
          hit(s,s.a,gold,'철컥!',7);note(s,0);s.n++;
          if(s.n===2)return 'win';
          s.gate=s.spin+between(s,1.85,3.1);s.phase='crank';s.travel=0;s.meshed=false;s.elapsed=0;
        }
      }
    },progress:s=>(s.n+(s.phase==='pin'&&s.n<2?.7:s.meshed&&s.n<2?.3:0))/2
  };
  function railWave(s){
    const track=randomLane(s);s.e={x:798,y:lane(track)};s.catchY=lane((track+1+Math.floor(roll(s)*2))%3);
    s.phase=s.n===0?'sealed':'skull';s.wait=0;s.fly=0;s.lift=0;
  }
  function railContact(s){
    const wand=s.phase==='sealed'||s.phase==='air',air=s.phase==='air',actor=wand?s.b:s.a;
    const target=air?s.catchY:s.e.y;
    const tolerance=air?62+s.magic*7:wand?54+s.magic*6:53+s.power*5;
    const aligned=Math.abs(actor.y-target)<tolerance;
    const inRange=air?s.fly>=.54:s.e.x<actor.x+(wand?554+s.magic*25:160+s.power*12);
    return {wand,aligned,inRange,ready:aligned&&inRange,target};
  }
  scenes.rail={
    init(s){s.a=actor(275,lane(1));s.b=actor(143,lane(1));s.n=0;railWave(s);},
    tick(s,i,dt){
      move(s.a,{y:i.p1.y},dt,s.speed*1.24,[275,275,lane(0),lane(2)]);move(s.b,{y:i.p2.y},dt,s.speed*1.24,[143,143,lane(0),lane(2)]);
      const e=s.e;
      if(s.phase==='air'){
        s.fly+=dt;const k=clamp(s.fly/.87,0,1);
        e.x=lerp(s.from.x,221,k);e.y=lerp(s.from.y,s.catchY,k);s.lift=.14+1.62*4*k*(1-k)+.68*k;
        if(i.p2.action&&railContact(s).ready){
          s.n=2;trail(s,s.b,e,mint);hit(s,e,gold,'합격타!');note(s,2);return 'win';
        }
        if(s.fly>1.85){hit(s,e,pink,'다시 받아!',4);railWave(s);}
        return;
      }
      e.x=Math.max(319,e.x-dt*(s.phase==='open'?283:325));
      if(e.x===319){s.wait+=dt;if(s.wait>1.57+s.shield*.20){e.x=638;s.wait=0;hit(s,e,pink,'다시!',4);}}
      const reach=railContact(s);
      if(s.phase==='sealed'&&i.p2.action&&reach.ready){
        s.phase='open';s.wait=0;hit(s,e,mint,'봉인 해제!');trail(s,s.b,e,mint);note(s,2);
      }else if(s.phase!=='sealed'&&i.p1.action&&reach.ready){
        trail(s,s.a,e,orange);hit(s,e,orange,s.n?'토스!':'격파!');note(s,0);
        if(!s.n){s.n=1;railWave(s);}else{s.phase='air';s.from={...e};s.fly=0;}
      }
    },progress:s=>s.n===2?1:s.n*.5+(['open','air'].includes(s.phase)?.25:0)
  };
  function heatMid(s){return s.n===0?.45:.76;}
  scenes.forge={
    settled:s=>s.phase==='steam',
    init(s){
      s.a=actor(480,309);s.b=actor(659,310);s.b.face=-1;
      s.heat=.12;s.n=0;s.phase='heat';s.wait=0;s.firstSide=roll(s)<.5?-1:1;
      s.bend=s.firstSide;s.hotTime=0;s.quenchArmed=false;
    },
    tick(s,i,dt){
      move(s.a,{x:i.p1.x},dt,s.speed*1.38,[352,608,309,309]);
      const fire=!!(i.p2.held||i.p2.action), target=heatMid(s), band=.105+s.magic*.018;
      if(s.phase==='heat'){
        s.heat=clamp(s.heat+dt*(fire?.73:-.36),.06,1);
        s.hotTime=Math.abs(s.heat-target)<=band?s.hotTime+dt:0;
        if(s.hotTime>=.17){s.phase='strike';s.heat=target;note(s,1);}
      }else if(s.phase==='strike'&&i.p1.action){
        if(Math.abs(s.a.x-(480+s.bend*96))>45+s.power*10){hit(s,s.a,orange,'휜 곳으로!',4);return;}
        s.n++;s.wait=0;hit(s,at(480+s.bend*96,290),gold,'쨍!');note(s,s.n);
        s.phase=s.n===1?'flip':'quench';s.quenchArmed=!fire;
      }else if(s.phase==='flip'){
        s.wait+=dt;
        if(s.wait>=.43){s.bend=-s.firstSide;s.phase='heat';s.heat=.25;s.hotTime=0;}
      }else if(s.phase==='quench'){
        s.wait+=dt;if(!fire)s.quenchArmed=true;
        if(s.quenchArmed&&i.p2.action){s.phase='steam';s.wait=0;hit(s,at(480,300),mint,'치이익!');note(s,2);}
      }else if(s.phase==='steam'){
        s.wait+=dt;if(s.wait>.30)return 'win';
      }
    },progress:s=>(s.n+(s.phase==='strike'?.42:s.phase==='steam'?1:0))/3
  };
  function optics(s){
    const mirror=at(475,281+22*Math.sin(s.t*1.07+s.offset)),mid=273+8*Math.sin(s.t*1.25+s.offset);
    const receivers=[{x:799,y:mid-83,rune:s.topRune},{x:799,y:mid+83,rune:1-s.topRune}];
    const wanted=s.n===0?s.firstReceiver:1-s.firstReceiver,mark=receivers[wanted];
    const end=at(799,mirror.y+Math.tan(s.angle)*324);
    const aligned=receivers.findIndex(p=>Math.abs(p.y-end.y)<34+s.power*6);
    return {mirror,receivers,mark,wanted,aligned,end};
  }
  scenes.mirrors={
    init(s){s.n=0;s.angle=0;s.receiver=null;s.offset=between(s,0,TAU);s.firstReceiver=roll(s)<.5?0:1;s.topRune=roll(s)<.5?0:1;
      s.a=actor(443,330);s.b=actor(167,between(s,177,386));s.braced=false;s.ping=0;s.wrongRune=0;},
    tick(s,i,dt){
      move(s.b,{y:i.p2.y},dt,s.speed,[167,167,137,422]);
      if(i.p1.y)s.receiver=i.p1.y<0?0:1;
      if(s.receiver!=null){
        const ray=optics(s),dest=ray.receivers[s.receiver];
        const tilt=Math.atan2(dest.y-ray.mirror.y,dest.x-ray.mirror.x);
        s.angle=lerp(s.angle,tilt,1-Math.exp(-dt*15));
      }
      const {mirror,mark,end,wanted,aligned}=optics(s);s.a.y=mirror.y+66;s.braced=i.p1.held||i.p1.action;
      s.ping=Math.max(0,s.ping-dt);s.wrongRune=Math.max(0,s.wrongRune-dt);
      if(i.p2.action){
        const lower=s.b.y,arrived=Math.abs(lower-mirror.y)<=38+s.magic*6;
        if(!s.braced||aligned!==wanted||!arrived){s.ping=1.2;note(s,1);}
        trail(s,s.b,at(arrived?mirror.x:805,lower),mint);
        if(arrived&&s.braced){trail(s,mirror,end,gold);
          if(aligned===wanted){s.n++;s.ping=0;s.wrongRune=0;hit(s,mark,gold,'문양 해제!');note(s,2);if(s.n===2)return 'win';}
          else if(aligned>=0){s.wrongRune=.70;hit(s,end,pink,'다른 문양!',5);}
          else hit(s,end,pink,'반사각!',5);
        }else if(arrived)hit(s,mirror,orange,'거울 고정!',5);
      }
    },progress:s=>s.n/2
  };
  function serve(s){
    s.phase='drop';s.leftBuffer=0;s.rightBuffer=0;s.elapsed=0;s.drop=between(s,196,372);s.drift=between(s,47,79)*(s.drop>284?-1:1);
    s.destination=between(s,677,784);s.feedDepth=between(s,-.7,.45);s.ball={x:s.drop,y:90,z:s.feedDepth};
  }
  function flightAt(s,f){
    // Constant gravity in height, constant lateral and fore/aft velocities.
    return {x:lerp(s.takeoff.x,s.destination,f),y:lerp(s.takeoff.y,273,f)-535*f*(1-f),z:lerp(s.takeoff.z,-1.55,f)};
  }
  // The ball compresses or hangs at the marked contact point, then continues
  // along its original trajectory. Its visible position is also its hitbox.
  function contactTime(elapsed,contact,pause){return elapsed-clamp(elapsed-contact,0,pause);}
  function volleyContact(s){
    if(s.phase==='drop')return {open:Math.abs(s.ball.z-1.35)<.52&&s.ball.y>310&&s.ball.y<424,
      reach:Math.abs(s.a.x-s.ball.x)<70+s.power*11};
    if(s.phase==='rally'){
      const ring=flightAt(s,.84);
      return {open:Math.hypot(dist(s.ball,ring),(s.ball.z-ring.z)*60)<65+s.magic*8,
        reach:Math.hypot(dist(s.b,s.ball),(s.ball.z+.95)*60)<174+s.magic*18};
    }
    const fraction=contactTime(s.elapsed,1.00,.24)/1.05;
    return {open:s.phase==='return'&&fraction>.78&&fraction<1.19,reach:Math.abs(s.a.x-s.ball.x)<80+s.power*12};
  }
  scenes.volley={
    settled:s=>s.phase==='shot',
    init(s){s.a=actor(265,377);s.b=actor(734,347);s.scored=false;serve(s);},
    tick(s,i,dt){
      move(s.a,{x:i.p1.x},dt,s.speed,[90,455,377,377]);move(s.b,i.p2,dt,s.speed,[485,879,136,415]);
      s.elapsed+=dt;
      s.leftBuffer=i.p1.action?.18:Math.max(0,s.leftBuffer-dt);
      s.rightBuffer=i.p2.action?.18:Math.max(0,s.rightBuffer-dt);
      if(s.phase==='drop'){
        const t=contactTime(s.elapsed,1.35,.30);
        s.ball.x=s.drop+s.drift*t;s.ball.y=90+157*t*t;s.ball.z=lerp(s.feedDepth,1.35,t/1.35);
        const contact=volleyContact(s);
        if(s.leftBuffer>0&&contact.open&&contact.reach){
          s.takeoff={...s.ball};s.rightBuffer=0;s.phase='rally';s.elapsed=0;hit(s,s.ball,orange,'토스!');note(s,0);
        }else if(s.ball.y>489){hit(s,s.ball,pink,'다시!',5);serve(s);}
      }else if(s.phase==='rally'){
        const f=contactTime(s.elapsed,1.19*.84,.37)/1.19;s.ball=flightAt(s,f);
        const contact=volleyContact(s);
        if(s.rightBuffer>0&&contact.open&&contact.reach){
          s.leftBuffer=0;s.phase='return';s.elapsed=0;s.setFrom={...s.ball};
          s.returnX=clamp(281+(s.b.x-668)*.49,175,395);
          hit(s,s.ball,mint,'세트!');trail(s,s.b,s.ball,mint);note(s,1);
        }else if(f>1.27){hit(s,s.ball,pink,'다시!',4);serve(s);}
      }else if(s.phase==='return'){
        const f=contactTime(s.elapsed,1.00,.24)/1.05;
        s.ball={x:lerp(s.setFrom.x,s.returnX,Math.min(1,f)),y:lerp(s.setFrom.y,358,f)-366*f*(1-f),z:lerp(s.setFrom.z,1.35,Math.min(1,f))};
        const contact=volleyContact(s);
        if(s.leftBuffer>0&&contact.open&&contact.reach){
          s.phase='shot';s.elapsed=0;s.shot={...s.ball};hit(s,s.ball,gold,'스매시!');note(s,2);
        }else if(f>=1.2){hit(s,s.ball,pink,'다시 토스!',6);serve(s);}
      }else{const f=Math.min(1,s.elapsed/.36);s.ball={x:lerp(s.shot.x,865,f),y:lerp(s.shot.y,179,f)-97*f*(1-f),z:lerp(s.shot.z,-3.45,f)};if(f>=1){s.scored=true;return 'win';}}
    },progress:s=>s.scored?1:s.phase==='shot'?.93:s.phase==='return'?.66:s.phase==='rally'?.33:0
  };
  function throwBomb(s,sign){
    s.side=sign;s.height=lane(roll(s)<.5?0:2)+18;s.goalY=s.height+(s.height<280?90:-90);
    s.pad={x:s.a.x-sign*118,y:s.height-(s.goalY-s.height)*.42};
    s.bomb={x:sign<0?57:900,y:s.height,lift:1.05};s.phase='incoming';s.frozen=0;s.elapsed=0;
  }
  scenes.bridge={
    settled:s=>s.n===1&&(s.phase==='return'||s.phase==='gong'),
    init(s){
      const side=roll(s)<.5?-1:1;s.n=0;s.a=actor(470,282);s.a.face=side;s.b=actor(470-side*118,286);throwBomb(s,side);s.ward=false;
    },tick(s,i,dt){
      move(s.a,{y:i.p1.y},dt,s.speed,[470,470,153,415]);if(i.p1.x)s.a.face=Math.sign(i.p1.x);
      move(s.b,i.p2,dt,s.speed*1.05,[185,775,137,431]);s.ward=!!(i.p1.held||i.p1.action);
      const shieldX=s.a.x+s.side*54;
      const aim=dist(s.b,s.pad)<58+s.magic*8&&(s.b.x-s.a.x)*s.side<-28;
      s.aim=aim;s.elapsed+=dt;
      if(s.phase==='incoming'){
        s.bomb.x-=s.side*dt*297;
        const muzzle=s.side<0?48:911,k=clamp((s.bomb.x-muzzle)/(shieldX-muzzle),0,1);s.bomb.lift=1.05+3.8*k*(1-k);
        if(s.bomb.lift<1.62&&Math.abs(s.bomb.x-shieldX)<29+s.power*6&&Math.abs(s.a.y-s.height)<61+s.power*7&&s.a.face===s.side&&s.ward){
          s.phase='caught';s.elapsed=0;s.frozen=1.76+s.shield*.18;s.bomb.x=shieldX;hit(s,s.bomb,gold,'막았다!');note(s,0);
        }else if((s.bomb.x-s.a.x)*s.side< -43){hit(s,s.a,pink,'방패 방향!');throwBomb(s,s.side);}
      }
      if(s.phase==='caught'){
        s.frozen-=dt;
        if(s.ward&&i.p2.action&&aim){
          s.phase='return';s.elapsed=0;s.launch={...s.bomb};
          hit(s,s.bomb,mint,'반격!');trail(s,s.b,s.bomb,mint);note(s,2);
        }else if(s.frozen<=0||!s.ward){hit(s,s.bomb,pink,'한 번 더!',4);throwBomb(s,s.side);}
      }else if(s.phase==='return'){
        const k=clamp(s.elapsed/.44,0,1);
        s.bomb.x=lerp(s.launch.x,s.side<0?83:870,k);s.bomb.y=lerp(s.launch.y,s.goalY,k);s.bomb.lift=lerp(s.launch.lift,1.52,k)+2.1*k*(1-k);
        if(k===1){s.phase='gong';s.elapsed=0;hit(s,s.bomb,gold,'댕!',18);note(s,2);}
      }else if(s.phase==='gong'&&s.elapsed>.32){
        s.n++;if(s.n===2)return 'win';throwBomb(s,-s.side);
      }
    },progress:s=>Math.min(1,(s.n+(s.phase==='gong'?.95:s.phase==='return'?.76:s.phase==='caught'?.4:0))/2)
  };
  const cups=[250,480,710];
  function startShuffle(s){
    s.phase='peek';s.elapsed=0;s.key=Math.floor(between(s,0,3));s.order=[0,1,2];s.step=0;
    s.revealed=false;s.seenFor=0;s.focus=-1;s.inspectFor=0;s.empty=[];s.capture=0;s.tethered=false;
    s.swaps=Array.from({length:3},()=>{const a=Math.floor(between(s,0,3));return [a,(a+1+Math.floor(between(s,0,2)))%3];});
  }
  function cupPos(s,slot){
    const p=at(cups[slot],261);
    if(s.phase==='shuffle'){
      const [a,b]=s.swaps[s.step];if(slot!==a&&slot!==b)return p;
      const k=clamp(s.elapsed/.48,0,1),ease=k*k*(3-2*k),dest=slot===a?b:a;
      p.x=lerp(p.x,cups[dest],ease);p.y+=Math.sin(PI*k)*(slot===a?-48:48);
    }
    return p;
  }
  function wisp(s){
    const left=clamp(s.origin-104,124,594),u=s.wispTime;
    return at(left+100+94*Math.sin(u*2.13+s.offset),254+62*Math.sin(u*2.51));
  }
  scenes.hunt={
    init(s){s.a=actor(479,372);s.b=actor(480,306);s.offset=between(s,-.4,.4);startShuffle(s);},
    tick(s,i,dt){
      move(s.a,{x:i.p1.x},dt,s.speed*1.11,[170,790,372,372]);move(s.b,i.p2,dt,s.speed*1.12,[89,873,123,427]);s.elapsed+=dt;
      if(s.phase==='peek'||s.phase==='shuffle'){
        s.lens=!!(i.p2.held||i.p2.action);
        let nearest=-1,best=160+s.magic*12;
        if(s.lens)for(let k=0;k<3;k++){
          const d=dist(s.b,cupPos(s,k));if(d<best){best=d;nearest=k;}
        }
        s.inspectFor=nearest===s.focus?s.inspectFor+dt:0;s.focus=nearest;
        if(nearest>=0&&s.order[nearest]===s.key&&s.inspectFor>=.075&&!s.revealed){
          s.revealed=true;hit(s,cupPos(s,nearest),mint,'열쇠 발견!');note(s,1);
        }
      }
      if(s.phase==='peek'){
        if(s.revealed)s.seenFor+=dt;
        if(s.seenFor>=.61){s.phase='shuffle';s.elapsed=0;}
      }else if(s.phase==='shuffle'){
        if(s.elapsed>=.48){const [a,b]=s.swaps[s.step];[s.order[a],s.order[b]]=[s.order[b],s.order[a]];
          s.step++;s.elapsed=0;if(s.step===s.swaps.length){s.phase='choose';s.focus=-1;s.lens=false;}}
      }else if(s.phase==='choose'){
        if(i.p1.action){
          const choice=cups.reduce((best,x,k)=>Math.abs(x-s.a.x)<Math.abs(cups[best]-s.a.x)?k:best,0);
          if(Math.abs(cups[choice]-s.a.x)<85+s.power*11){
            if(s.order[choice]===s.key){
              s.phase='chase';s.elapsed=0;s.wispTime=0;s.origin=cups[choice];hit(s,at(s.origin,252),orange,'나왔다!');note(s,0);
            }else if(!s.empty.includes(choice)){s.empty.push(choice);hit(s,at(cups[choice],257),pink,'텅!');}
          }
        }
      }else{
        s.wispTime+=dt*(s.tethered?.70:1);const q=wisp(s);
        s.lens=!!(i.p2.held||i.p2.action);const reach=dist(s.b,q);
        s.tethered=s.lens&&reach<140+s.magic*13;
        s.capture=clamp(s.capture+dt*(s.tethered?1.43:-.49),0,1);
        if(s.capture>=1){hit(s,q,mint,'포획!');note(s,2);return 'win';}
      }
    },progress:s=>s.phase==='chase'?.52+s.capture*.47:s.phase==='choose'?.32:s.revealed?.16:0
  };
  function ingredients(s){
    s.bay=480+(s.n===0?s.firstBay:-s.firstBay)*136;
    const side=s.bay<480?1:-1;
    s.pump=at(480+side*between(s,100,205),86);s.explosive=at(s.pump.x+side*between(s,78,104),120);
    s.drift=between(s,-17,17);s.phase='fall';s.elapsed=0;s.wasHolding=false;
  }
  scenes.brew={
    settled:s=>s.n===1&&s.phase==='serve',
    init(s){s.a=actor(464,374);s.b=actor(500,217);s.n=0;s.lid=false;s.firstBay=roll(s)<.5?1:-1;ingredients(s);},
    tick(s,i,dt){
      const potSpeed=Math.abs(s.a.x-s.bay)<108?.87:1.26;
      const magicSpeed=s.phase==='carry'&&Math.abs(s.b.x-s.bay)<118?.86:1.30;
      move(s.a,{x:i.p1.x},dt,s.speed*potSpeed,[124,836,374,374]);move(s.b,i.p2,dt,s.speed*magicSpeed,[120,840,110,305]);
      s.lid=!!(i.p1.held||i.p1.action);const holding=!!(i.p2.held||i.p2.action);
      s.elapsed+=dt;s.explosive.y+=dt*167;s.explosive.x-=dt*s.drift*.45;
      if(s.phase==='fall'){
        s.pump.y+=dt*(108+27*s.elapsed);s.pump.x+=dt*s.drift;
        if(holding&&dist(s.b,s.pump)<136+s.magic*15){
          s.phase='carry';s.elapsed=0;trail(s,s.b,s.pump,mint);hit(s,s.pump,mint,'쏙!');note(s,2);
        }else if(i.p2.action&&dist(s.b,s.explosive)<91){hit(s,s.explosive,pink,'호박만!',4);}
        if(s.pump.y>398){hit(s,s.pump,pink,'다시!');ingredients(s);}
      }else if(s.phase==='carry'){
        const pull=Math.min(1,dt*15);
        s.pump.x=lerp(s.pump.x,s.b.x,pull);s.pump.y=lerp(s.pump.y,s.b.y+28,pull);
        if(!holding&&s.wasHolding){
          if(Math.abs(s.b.x-s.bay)<65+s.magic*8){
            s.phase='drop';s.elapsed=0;s.release={...s.pump};note(s,1);
          }else{
            s.phase='fall';s.elapsed=0;s.drift*=.5;hit(s,s.pump,pink,'다시 잡아!',4);
          }
        }
      }else if(s.phase==='drop'){
        const u=clamp(s.elapsed/.52,0,1);
        s.pump.x=lerp(s.release.x,s.bay,u);s.pump.y=lerp(s.release.y,350,u*u);
        if(u>.68 && Math.abs(s.a.x-s.bay)<61+s.power*10 && s.lid){
          s.phase='serve';s.elapsed=0;hit(s,at(s.bay,354),orange,'한 그릇!');note(s,0);
        }else if(s.elapsed>1.67){hit(s,s.pump,pink,'놓쳤다!',5);ingredients(s);}
      }else if(s.phase==='serve'&&s.elapsed>.35){
        s.n++;if(s.n===2)return 'win';ingredients(s);
      }
      s.wasHolding=holding;
    },progress:s=>(s.n+(s.phase==='carry'?.28:s.phase==='drop'?.59:s.phase==='serve'?1:0))/2
  };
  const names=['도','미','솔'], bellRows=[[153,280,407],[553,680,807]], controls=[['A','W','D'],['←','↑','→']];
  function selection(i,fallback){if(i.x<-.25)return 0;if(i.x>.25)return 2;if(Math.abs(i.y||0)>.25)return 1;return fallback;}
  scenes.bells={
    init(s){
      s.a=actor(279,368);s.b=actor(681,368);s.choice=[1,1];s.n=0;s.first=roll(s)<.5?0:1;
      s.songs=Array.from({length:3},()=>{const n=randomLane(s);return [n,(n+1+Math.floor(roll(s)*2))%3];});
      s.heard=[];s.echo=null;s.phase='listen';s.elapsed=0;s.last=-1;
      s.clappers=Array.from({length:6},()=>({angle:0,velocity:0}));
    },tick(s,i,dt){
      for(const bell of s.clappers){bell.velocity+=(-36*bell.angle-3.6*bell.velocity)*dt;bell.angle+=bell.velocity*dt;}
      s.choice[0]=selection(i.p1,s.choice[0]);s.choice[1]=selection(i.p2,s.choice[1]);
      s.a.x=lerp(s.a.x,bellRows[0][s.choice[0]],Math.min(1,dt*16));s.b.x=lerp(s.b.x,bellRows[1][s.choice[1]],Math.min(1,dt*16));
      s.elapsed+=dt;const caller=(s.first+s.n)%2, pair=s.songs[s.n];
      if(s.phase==='listen'){
        const beat=Math.min(1,Math.floor(s.elapsed/.26));
        if(beat!==s.last){s.last=beat;note(s,pair[beat]);s.clappers[caller*3+pair[beat]].velocity+=3.0;}
        if(s.elapsed>=.57){s.phase='call';s.elapsed=0;}
        return;
      }
      const w=s.phase==='call'?caller:1-caller,inp=w?i.p2:i.p1,tone=s.choice[w];
      if(!inp.action)return;
      note(s,tone);s.clappers[w*3+tone].velocity+=4.65;
      const p=at(bellRows[w][tone],241);
      if(s.phase==='call'){
        if(!pair.includes(tone)){hit(s,p,pink,'빛난 종!',5);return;}
        s.echo=tone;s.phase='answer';s.elapsed=0;hit(s,p,w?mint:orange,names[tone]+'♪');
      }else if(tone===s.echo){
        hit(s,p,gold,'메아리!');s.heard.push(tone);s.n++;s.elapsed=0;
        if(s.n===3)return 'win';s.phase='listen';s.last=-1;s.echo=null;
      }else{
        hit(s,p,pink,names[s.echo]+'를 따라!');note(s,s.echo);
      }
    },progress:s=>(s.n+(s.phase==='answer'?.5:0))/3
  };
  function coreAt(s){return s.core;}
  function threadDistance(a,b,p){
    const dx=b.x-a.x,dy=b.y-a.y,len=dx*dx+dy*dy;if(len<1)return Infinity;
    const u=((p.x-a.x)*dx+(p.y-a.y)*dy)/len;
    if(u<.16||u>.84)return Infinity;return Math.hypot(p.x-a.x-dx*u,p.y-a.y-dy*u);
  }
  function aegisGrips(s){
    const gap=dist(s.a,s.b);
    const ready=gap>=89&&gap<=371+12*(s.power+s.magic)&&threadDistance(s.a,s.b,s.core)<43+(s.power+s.magic)*4;
    return {ready,targets:[at(clamp(s.core.x-108,55,905),s.core.y),at(clamp(s.core.x+108,55,905),s.core.y)]};
  }
  scenes.aegis={
    init(s){
      s.core=at(between(s,428,526),between(s,248,312));s.core.vx=0;s.core.vy=0;
      s.a=actor(s.core.x-132,s.core.y+29);s.b=actor(s.core.x+132,s.core.y+36);
      const side=Math.floor(roll(s)*4);
      s.socket=at(s.core.x+[140,-140,37,-38][side],s.core.y+[28,-28,-110,103][side]);
      s.nextSocket=at(s.core.x-[125,-125,99,-99][side],s.core.y-[73,-73,-83,87][side]);
      s.stops=0;s.startDistance=dist(s.core,s.socket);s.pulse=.70;s.turn=between(s,0,TAU);s.bolts=[];
      s.linked=false;s.onCore=false;s.energy=0;s.seated=0;s.stun=0;s.invincible=0;s.strain=false;
    },tick(s,i,dt){
      move(s.a,i.p1,dt,s.speed);move(s.b,i.p2,dt,s.speed);
      const p=coreAt(s);s.pulse-=dt;s.stun=Math.max(0,s.stun-dt);s.invincible=Math.max(0,s.invincible-dt);
      if(s.pulse<=0){
        s.pulse=1.13;s.turn+=.37;
        for(let k=0;k<8;k++){const ang=s.turn+k*TAU/8;s.bolts.push({x:p.x,y:p.y,vx:Math.cos(ang)*187,vy:Math.sin(ang)*187});}
      }
      s.bolts=s.bolts.filter(o=>o.x>0&&o.x<960&&o.y>50&&o.y<513&&!o.spent);
      for(const o of s.bolts){
        o.x+=o.vx*dt;o.y+=o.vy*dt;
        if(!s.invincible&&(dist(o,s.a)<18||dist(o,s.b)<18)){
          o.spent=true;s.stun=.24;s.invincible=1.05+s.shield*.25;hit(s,o,pink,s.onCore?'줄 유지!':'다시 잡아!',6);
        }
      }
      const separation=dist(s.a,s.b);s.strain=separation>371+12*(s.power+s.magic)||separation<89;
      s.linked=!!((i.p1.held||i.p1.action)&&(i.p2.held||i.p2.action)&&(!s.stun||s.onCore)&&!s.strain);
      if(!s.linked)s.onCore=false;
      if(s.linked&&!s.onCore&&threadDistance(s.a,s.b,p)<43+(s.power+s.magic)*4){
        const dx=s.b.x-s.a.x,dy=s.b.y-s.a.y;
        s.attach=clamp(((p.x-s.a.x)*dx+(p.y-s.a.y)*dy)/(separation*separation),.20,.80);
        s.onCore=true;hit(s,p,mint,'잡았다!',5);note(s,0);
      }
      if(s.onCore&&!s.stun){
        const x=lerp(s.a.x,s.b.x,s.attach),y=lerp(s.a.y,s.b.y,s.attach);
        p.vx+=(x-p.x)*71*dt;p.vy+=(y-p.y)*71*dt;
        if(dist(p,s.socket)<45+s.magic*3){
          p.vx+=(s.socket.x-p.x)*58*dt;p.vy+=(s.socket.y-p.y)*58*dt;
        }
      }
      const drag=Math.exp(-(s.onCore?12:7)*dt);p.vx*=drag;p.vy*=drag;
      p.x=clamp(p.x+p.vx*dt,125,835);p.y=clamp(p.y+p.vy*dt,134,425);
      const gap=dist(p,s.socket);
      s.seated=s.onCore&&gap<39+s.magic*3 ? Math.min(.26,s.seated+dt) : Math.max(0,s.seated-dt*2.5);
      s.energy=(s.stops+clamp(.86*(1-gap/s.startDistance)+.14*s.seated/.26,0,1))*.5;
      if(s.seated>=.26){
        s.stops++;
        if(s.stops===2){s.energy=1;hit(s,p,gold,'봉인!');note(s,2);return 'win';}
        hit(s,p,mint,'점화!',7);note(s,1);s.lastSocket=s.socket;s.socket=s.nextSocket;
        s.startDistance=dist(p,s.socket);s.seated=0;s.energy=.5;
      }
    },progress:s=>s.energy
  };
  const geometry={heatMid,optics,railContact,flightAt,volleyContact,cupPos,wisp,coreAt,aegisGrips};
  const helpers=Object.freeze({actor,at,move,rand,clamp,dist,lerp,hit,trail,note:n=>window.HellApp?.sound?.('note'+n)});
  function register(config){
    if(scenes[config.id])throw new Error('중복된 관문 '+config.id);
    const {id,name,view,layout,verb,sword,wand,duration,intro,variant}=config;
    games.push({id,name,view,layout,verb,sword,wand,duration,intro,variant});
    scenes[id]=config;window.HellMiniStage.register(config,helpers);
  }
  function create(id,{mods={},boss=false,seed,silent=false}={}){
    const scene=scenes[id];if(!scene)throw new Error('알 수 없는 미니게임 '+id);
    const s={t:0,clock:0,impacts:[],traces:[],jolt:0,result:null,resultAge:0,boss,power:mods.power||0,magic:mods.magic||0,shield:mods.shield||0,speed:373+38*(mods.speed||0)};
    if(seed!=null)s.rng=seed>>>0;
    if(silent)s.silent=true;
    const roomHelpers={...helpers,rand:(lo,hi)=>between(s,lo,hi),note:n=>note(s,n)};
    scene.init(s,roomHelpers);
    let outcome,owner=-1,relay;
    const cues=()=>scene.cues?scene.cues(s):window.HellCue(id,s,geometry);
    function react(result){
      if(result!=='win'&&result!=='lose'||s.result===result)return;
      outcome=result;s.result=result;s.resultAge=0;
    }
    function draw(ctx,options){
      const team=options?.showHud===false||s.result?[]:cues().map(window.HellCue.read);
      const next=team[0]?.active===team[1]?.active?-1:team.findIndex(player=>player.active);
      if(next>=0){
        if(owner>=0&&next!==owner)relay={from:owner,to:next,since:s.clock};
        owner=next;
      }
      const handoff=relay&&!s.result&&s.clock-relay.since<.66?{...relay,progress:(s.clock-relay.since)/.66}:null;
      window.HellMiniStage.draw(ctx,id,s,geometry,{...options,team,handoff});
    }
    return {
      tick(dt,input={}){
        if(outcome)return outcome;
        dt=clamp(Number(dt)||0,0,.1);s.t+=dt;s.clock+=dt;
        const i={p1:input.p1||neutral,p2:input.p2||neutral};
        for(const [p,k] of [[s.a,i.p1],[s.b,i.p2]]){
          const recovery=p===s.a?3.4:2.9;
          p.pop=k.action?1:Math.max(0,p.pop-dt*recovery);p.held=!!k.held;
          p.charge=p.held?Math.min(1,p.charge+dt*5):Math.max(0,p.charge-dt*7);
          p.dx+=((k.x||0)-p.dx)*Math.min(1,dt*14);p.dy+=((k.y||0)-p.dy)*Math.min(1,dt*14);
        }
        s.impacts=s.impacts.filter(e=>(e.age+=dt)<.56);
        s.traces=s.traces.filter(f=>(f.life-=dt)>0);s.jolt=Math.max(0,s.jolt-dt);
        const result=scene.tick(s,i,dt,roomHelpers);if(result)react(result);return outcome;
      },
      progress(){return outcome==='win'?1:clamp(scene.progress(s),0,1);},
      milestone(){
        const goal=window.HellGoals[id];
        if(!goal)return 0;
        return outcome==='win'?goal[1].length:goal[2]?.(s)??s.n??0;
      },
      settled(){return !!scene.settled?.(s);},
      draw,react,
      hint:()=>typeof scene.hint==='function'?scene.hint(s):scene.hint??window.HellHint(id,s,geometry),
      cues,
      checkpoint(){return structuredClone(s);},
      restore(snapshot){
        for(const key of Object.keys(s))if(!(key in snapshot))delete s[key];
        Object.assign(s,structuredClone(snapshot));outcome=undefined;s.result=null;s.resultAge=0;owner=-1;relay=null;
      },
      celebrate(dt,ctx){
        const elapsed=clamp(Number(dt)||0,0,.1);
        s.clock+=elapsed;s.resultAge+=elapsed;
        if(ctx)draw(ctx);
      }
    };
  }
  window.HellMinis={games,create,register};
})();
