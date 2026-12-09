(() => {
  'use strict';

  const root=typeof window==='undefined'?globalThis:window;
  const meta=(item)=>Object.freeze({...item,forms:Object.freeze(item.forms.slice()),briefRoles:Object.freeze(item.briefRoles.slice())});
  const LIST=Object.freeze([
    meta({id:'barrelBlast',stage:1,cycle:0,forms:['barrel','wand'],title:'화약통 볼링 공방',routeName:'공방',
      objective:'점화 후 반사벽으로 돌진 폭파',icon:'barrel',
      briefRoles:['나무통 · 점화 후 SPACE 꾹 돌진','지팡이 · 점화 및 반사벽 세우기']}),
    meta({id:'lanternLabyrinth',stage:1,cycle:1,forms:['sword','lantern'],title:'암흑 거울 미궁',routeName:'미궁',
      objective:'빛으로 핵을 비추고 검으로 절단',icon:'lantern',
      briefRoles:['검 · 빛 속 안전길로 핵 절단','랜턴 · ENTER 꾹 빛 원뿔 조명']}),
    meta({id:'bellPulley',stage:2,cycle:0,forms:['rope','wand'],title:'종탑 도르래 협주',routeName:'종탑',
      objective:'줄로 종 높이를 맞추고 마법 공명',icon:'rope',
      briefRoles:['밧줄/통 · 도르래 SPACE 꾹 높이 유지','지팡이 · 공명 룬에서 종 타격·유령 차단']}),
    meta({id:'steamSluice',stage:2,cycle:1,forms:['sword','bucket'],title:'용암 증기 수문',routeName:'수문',
      objective:'물로 다리·빗장을 식히고 검으로 절단',icon:'bucket',
      briefRoles:['검 · 흑요석 다리 건너 식힌 빗장 절단','양동이/랜턴 · 용암 다리·빗장 냉각']}),
  ]);
  const byId=Object.fromEntries(LIST.map(item=>[item.id,item]));

  function pick(stage,bodyState){
    const mutations=bodyState?.mutations;
    if(stage!==1&&stage!==2||!mutations||!(mutations[0]||mutations[1]))return null;
    if(stage===1)return mutations[0]?'barrelBlast':mutations[1]?'lanternLabyrinth':null;
    return mutations[0]?'bellPulley':mutations[1]?'steamSluice':null;
  }
  const get=branchId=>byId[branchId]??null;

  const empty=Object.freeze({});
  const duration=75, celebrate=1.1, finale=1.25;
  // Seat-by-seat forms each board accepts; the first entry is the one the witch curses a mismatched seat into.
  const required=Object.freeze({
    barrelBlast:[['barrel'],['wand']],
    lanternLabyrinth:[['sword'],['lantern']],
    bellPulley:[['rope','barrel'],['wand']],
    steamSluice:[['sword'],['bucket','lantern']],
  });
  const primarySeat={barrelBlast:0,lanternLabyrinth:1,bellPulley:0,steamSluice:1};
  const requiredForms=branchId=>required[branchId]?.map(list=>list.slice())??null;
  function matchForms(branchId,forms){
    const seats=required[branchId];
    if(!seats)return null;
    const first=primarySeat[branchId];
    for(const player of [first,1-first]){
      const item=forms?.[player], id=typeof item==='string'?item:item?.id;
      if(!seats[player].includes(id))return {player,targetId:seats[player][0]};
    }
    return null;
  }
  const moveKeys=['WASD','방향키'], actionKeys=['SPACE','ENTER'];
  const names={sword:'검',wand:'지팡이',rope:'밧줄',barrel:'나무통',lantern:'랜턴',bucket:'양동이'};
  const clamp=(v,lo,hi)=>Math.max(lo,Math.min(hi,v));
  const num=v=>Number.isFinite(Number(v))?clamp(Number(v),-1,1):0;
  const gap=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
  const at=a=>[a.x,a.y];
  const unit=(x,y)=>{const l=Math.hypot(x,y)||1;return [x/l,y/l];};
  // Logical playfield in 960×540 pixels; the 3D renderer maps x,y onto the floor plane.
  const arena=Object.freeze({left:140,right:820,top:170,bottom:465,north:155});

  function seeded(seed){
    let word=(Number(seed)>>>0)^0x9e3779b9;
    word=Math.imul(word^word>>>16,0x85ebca6b);word=Math.imul(word^word>>>13,0xc2b2ae35);
    word=((word^word>>>16)>>>0)||0x5eed1;
    return ()=>{word^=word<<13;word^=word>>>17;word^=word<<5;return (word>>>0)/4294967296;};
  }
  function shuffle(list,random){
    const out=list.slice();
    for(let i=out.length-1;i>0;i--){const j=Math.floor(random()*(i+1));[out[i],out[j]]=[out[j],out[i]];}
    return out;
  }
  function soundFeed(){
    let serial=0;
    const quiet=Object.freeze([]);
    return {events:quiet,begin(){this.events=quiet;},emit(sound){
      if(this.events===quiet)this.events=[];
      this.events.push({serial:++serial,sound});
    }};
  }
  const plainParts=Object.freeze([0,1].map(()=>Object.freeze({arms:0,legs:0,actionSpeed:1,cooldownScale:1,speedScale:1,
    dodgeScale:1,timeFreeze:false,timeFreezeDuration:0,mutation:null,parts:Object.freeze([])})));
  const partsFor=forms=>root.HellRunawayCart?.loadout?.(forms)??plainParts;

  function walk(a,input,speed,dt,[x0,x1,y0,y1],aim=true){
    const x=input.x||0,y=input.y||0,m=Math.hypot(x,y);
    a.action=input.action?1:Math.max(input.held?.62:0,a.action-dt*4);
    // A barely tilted stick turns in place; keyboard input is always full strength.
    if(aim&&m>0&&m<.2){a.facing=[x,y];a.moving=false;a.motion='idle';return;}
    const s=speed*dt/Math.max(1,m);
    a.x=clamp(a.x+x*s,x0,x1);a.y=clamp(a.y+y*s,y0,y1);
    a.moving=m>=.03;a.motion=a.moving?'walk':'idle';
    if(a.moving)a.facing=[x,y];
  }
  function drift(velocity,input,dt){
    const k=Math.min(1,dt*4);
    velocity.x+=((input.x||0)-velocity.x)*k;
    velocity.y+=((input.y||0)-velocity.y)*k;
    if(!input.x&&!input.y&&Math.hypot(velocity.x,velocity.y)<.03)velocity.x=velocity.y=0;
    return {...input,x:velocity.x,y:velocity.y};
  }
  function segmentGap(p,a,b){
    const dx=b[0]-a[0],dy=b[1]-a[1],l=dx*dx+dy*dy;
    const t=l?clamp(((p[0]-a[0])*dx+(p[1]-a[1])*dy)/l,0,1):0;
    return Math.hypot(p[0]-a[0]-dx*t,p[1]-a[1]-dy*t);
  }
  // Grid search around circular blockers, then pulled straight wherever the line stays clear; null when walled off.
  function safeRoute(from,to,blockers,clearance,box=arena){
    const open=(a,b)=>blockers.every(c=>segmentGap([c.x,c.y],a,b)>=clearance);
    if(open(from,to))return [from,to];
    const cell=20, cols=Math.floor((box.right-box.left)/cell)+1, rows=Math.floor((box.bottom-box.top)/cell)+1;
    const center=k=>[box.left+(k%cols)*cell,box.top+Math.floor(k/cols)*cell];
    const free=k=>blockers.every(c=>Math.hypot(center(k)[0]-c.x,center(k)[1]-c.y)>=clearance);
    const nearest=p=>{
      let best=-1,score=Infinity;
      for(let k=0;k<cols*rows;k++){if(!free(k))continue;const d=gap(center(k),p);if(d<score){score=d;best=k;}}
      return best;
    };
    const start=nearest(from), goal=nearest(to);
    if(start<0||goal<0)return null;
    const prev=new Int32Array(cols*rows).fill(-2);
    prev[start]=-1;
    const queue=[start];
    for(let q=0;q<queue.length&&prev[goal]===-2;q++){
      const k=queue[q],cx=k%cols,cy=Math.floor(k/cols);
      for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){
        const nx=cx+dx,ny=cy+dy;
        if((!dx&&!dy)||nx<0||ny<0||nx>=cols||ny>=rows)continue;
        const n=ny*cols+nx;
        if(prev[n]!==-2||!free(n))continue;
        prev[n]=k;queue.push(n);
      }
    }
    if(prev[goal]===-2)return null;
    const cells=[];
    for(let k=goal;k>=0;k=prev[k])cells.unshift(center(k));
    const points=[from,...cells,to], path=[from];
    let i=0;
    while(i<points.length-1){
      let j=points.length-1;
      while(j>i+1&&!open(points[i],points[j]))j--;
      path.push(points[j]);i=j;
    }
    return path;
  }
  function steer(a,target,tol=4,slow=36){
    const dx=target[0]-a.x,dy=target[1]-a.y,d=Math.hypot(dx,dy);
    if(d<=tol)return {x:0,y:0};
    const m=clamp(d/slow,.3,1);
    return {x:dx/d*m,y:dy/d*m};
  }
  const aimAt=(a,target)=>{const [x,y]=unit(target[0]-a.x,target[1]-a.y);return {x:x*.1,y:y*.1};};

  // ───────────────────────── 화약통 볼링 공방 ─────────────────────────
  function barrelBlast(g){
    const {state,random,audio,forms}=g;
    const gates=[250,480,710].map((x,id)=>({id,x,y:arena.north,broken:false,brokenAt:null}));
    const order=shuffle([0,1,2],random);
    const radius=20, hitWidth=58, padReach=40, igniteReach=95, mirrorReach=52, fuse=11, perfect=.85;
    Object.assign(state,{gates,order,lane:null,fuse,perfect,barrel:{vx:0,vy:0,rolling:false,charge:0,lit:false,litUntil:0,
      deflected:false,launchedAt:null,bonkAt:null,perfect:false,perfectAt:null,fizzleAt:null,tick:4},
      mirror:{raise:0,active:false,flashAt:null,raisedAt:null},ignitedAt:null,
      blast:null,velocity:{x:0,y:0}});
    state.actors=[g.actor(480,420,0),g.actor(560,430,1)];
    function layout(){
      const gate=gates[order[state.complete]??order[2]], straight=state.complete===0;
      if(straight){
        state.lane={gate:gate.id,launch:[gate.x,425],pillar:null,mirror:null,pad:null,side:0};
        return;
      }
      const side=gate.x<480?1:gate.x>480?-1:(random()<.5?-1:1), mx=gate.x+side*200;
      state.lane={gate:gate.id,launch:[mx,425],pillar:[gate.x,262],mirror:[mx,262],pad:[mx+side*72,300],side};
    }
    layout();
    const gateOf=()=>gates[state.lane.gate];
    const onPad=()=>gap(at(state.actors[0]),state.lane.launch)<=padReach;
    const mirrorPad=()=>state.lane.pad&&gap(at(state.actors[1]),state.lane.pad)<=mirrorReach;
    const lit=()=>state.barrel.lit&&state.barrel.litUntil>state.elapsed;
    function launch(){
      const b=state.barrel, a=state.actors[0];
      const speed=(430+330*b.charge)*(.92+.08*g.parts()[0].actionSpeed);
      const sweet=b.charge>=perfect;
      [a.x,a.y]=state.lane.launch;
      Object.assign(b,{vx:0,vy:-speed,rolling:true,charge:0,deflected:false,launchedAt:state.elapsed,perfect:sweet});
      Object.assign(state.velocity,{x:0,y:0});
      a.motion='roll';a.facing=[0,-1];
      if(sweet){b.perfectAt=state.elapsed;g.notice(0,'PERFECT!',state.lane.launch);}
      audio.emit('cartDepart');audio.emit(sweet?'cartParry':'formBarrel');
    }
    function bounce(nx,ny,keep){
      const b=state.barrel, dot=b.vx*nx+b.vy*ny;
      if(dot>=0)return;
      b.vx=(b.vx-2*dot*nx)*keep;b.vy=(b.vy-2*dot*ny)*keep;
    }
    function roll(dt){
      const b=state.barrel, a=state.actors[0];
      const speed=Math.hypot(b.vx,b.vy);
      const next=Math.max(0,speed-150*dt);
      if(next<24){Object.assign(b,{vx:0,vy:0,rolling:false});a.motion='idle';return;}
      b.vx*=next/speed;b.vy*=next/speed;
      a.x+=b.vx*dt;a.y+=b.vy*dt;
      a.facing=[b.vx,b.vy];a.motion='roll';a.moving=true;
      const {mirror,pillar}=state.lane;
      if(mirror&&!b.deflected&&state.mirror.active&&gap(at(a),mirror)<34){
        const gate=gateOf(), [ux,uy]=unit(gate.x-mirror[0],arena.top+radius+2-mirror[1]), v=Math.max(next,470);
        Object.assign(b,{vx:ux*v,vy:uy*v,deflected:true});
        [a.x,a.y]=mirror;
        state.mirror.flashAt=state.elapsed;
        audio.emit('prismBounce');
      }
      if(pillar&&gap(at(a),pillar)<34+radius){
        const [nx,ny]=unit(a.x-pillar[0],a.y-pillar[1]);
        a.x=pillar[0]+nx*(34+radius);a.y=pillar[1]+ny*(34+radius);
        bounce(nx,ny,.5);
        g.notice(0,'돌기둥에 튕김',pillar,false);
        audio.emit('shieldBlock');
      }
      if(a.x<arena.left){a.x=arena.left;bounce(1,0,.55);}
      if(a.x>arena.right){a.x=arena.right;bounce(-1,0,.55);}
      if(a.y>arena.bottom){a.y=arena.bottom;bounce(0,-1,.55);}
      if(a.y-radius<=arena.top){
        a.y=arena.top+radius;
        const gate=gateOf();
        if(!gate.broken&&Math.abs(a.x-gate.x)<=hitWidth&&state.flash===0&&state.done===null){
          if(lit()){
            gate.broken=true;gate.brokenAt=state.elapsed;
            state.blast={at:state.elapsed,point:[gate.x,arena.top],perfect:b.perfect};
            b.lit=false;
            Object.assign(b,{vx:(a.x-gate.x)*2,vy:300});
            audio.emit('rockBreak');
            g.score([gate.x,arena.top]);
            return;
          }
          b.bonkAt=state.elapsed;
          g.notice(0,'불발! 2P 점화 필요',[gate.x,arena.top+30],false);
          audio.emit('forgeMiss');
        }else audio.emit('cartHit');
        bounce(0,1,.42);
      }
    }
    function step(dt,[p1,p2],celebrating){
      const [a,w]=state.actors, b=state.barrel, parts=g.parts();
      if(b.lit){
        const left=b.litUntil-state.elapsed;
        if(left<=0){
          b.lit=false;b.fizzleAt=state.elapsed;
          g.notice(1,'불씨 꺼짐',at(a),false);
          audio.emit('quenchSteam');
        }else if(left<=3&&Math.ceil(left)<b.tick){b.tick=Math.ceil(left);audio.emit('dialTick');}
      }
      if(b.rolling)roll(dt);
      else{
        const locked=onPad()&&p1.held&&!celebrating;
        if(locked){
          const [lx,ly]=state.lane.launch;
          a.x+=(lx-a.x)*Math.min(1,dt*14);a.y+=(ly-a.y)*Math.min(1,dt*14);
          Object.assign(state.velocity,{x:0,y:0});
          b.charge=Math.min(1,b.charge+dt/.6*parts[0].actionSpeed);
          a.motion='charge';a.facing=[0,-1];a.action=.62;
        }else{
          if(p1.release&&!celebrating){
            if(onPad())launch();
            else g.notice(0,'발사대 위에서 놓기',state.lane.launch,false);
          }
          if(!b.rolling){
            walk(a,drift(state.velocity,celebrating?empty:p1,dt),210*parts[0].speedScale,dt,
              [arena.left,arena.right,arena.top+radius+10,arena.bottom],false);
            if(!p1.held)b.charge=0;
          }
        }
      }
      walk(w,celebrating?empty:p2,232*parts[1].speedScale,dt,[arena.left,arena.right,arena.top+30,arena.bottom]);
      const raising=!celebrating&&p2.held&&mirrorPad();
      const wasUp=state.mirror.active;
      state.mirror.raise=clamp(state.mirror.raise+(raising?dt/.25:-dt/.35),0,1);
      state.mirror.active=state.mirror.raise>.6;
      if(state.mirror.active&&!wasUp){state.mirror.raisedAt=state.elapsed;audio.emit(lit()?'go':'cartShield');}
      if(raising){w.motion='cast';w.facing=[state.lane.mirror[0]-w.x,state.lane.mirror[1]-w.y];}
      if(p2.action&&!celebrating){
        if(gap(at(w),at(a))<=igniteReach){
          Object.assign(b,{lit:true,litUntil:state.elapsed+fuse,tick:4});
          state.ignitedAt=state.elapsed;
          w.facing=[a.x-w.x,a.y-w.y];
          audio.emit('spell');audio.emit('cartBolt');
        }else if(!mirrorPad()){
          g.notice(1,'나무통 곁에서 점화',at(a),false);
          audio.emit('forgeMiss');
        }
      }
    }
    function prompts(){
      const b=state.barrel, mirrorRound=!!state.lane.mirror, ready=lit()&&(!mirrorRound||state.mirror.active);
      const p1=b.rolling?{player:0,label:'돌진 중!'}:
        !onPad()?{player:0,key:moveKeys[0],label:'화살표 발사대로'}:
        !lit()?{player:0,label:'2P 점화 대기'}:
        !ready?{player:0,label:'반사벽 대기'}:
        {player:0,key:actionKeys[0],hold:true,label:'꾹 모았다 놓아 돌진',ready:true};
      const near=gap(at(state.actors[1]),at(state.actors[0]))<=igniteReach;
      const p2=!lit()?(near?{player:1,key:actionKeys[1],label:'나무통에 점화',ready:true}:{player:1,key:moveKeys[1],label:'나무통 곁으로'}):
        mirrorRound?(mirrorPad()?{player:1,key:actionKeys[1],hold:true,label:'반사벽 세우기',ready:true}:
          {player:1,key:moveKeys[1],label:'반사 발판으로'}):{player:1,label:'돌진 응원'};
      return [p1,p2];
    }
    function auto(mode,mem,after){
      const [a,w]=state.actors, b=state.barrel, lane=state.lane, win=mode==='win';
      const out=[{x:0,y:0},{x:0,y:0}];
      if(!b.rolling){
        const d=gap(at(a),lane.launch);
        if(d>12&&!(mem.charging&&d<padReach))Object.assign(out[0],steer(a,lane.launch,6,60));
        const ready=win?lit()&&b.litUntil-state.elapsed>2&&(!lane.mirror||state.mirror.active):!lit();
        if(mem.charging||after('aim'+state.complete,d<=14&&ready,win?1.1:.3)){
          mem.charging=ready;
          out[0].hold=ready&&b.charge<(win?.9:.3);
          if(!out[0].hold)mem.charging=false;
        }
      }
      if(win){
        if(!lit()||b.litUntil-state.elapsed<2.5){
          const [sx]=unit(w.x-a.x||1,0);
          Object.assign(out[1],steer(w,[a.x+sx*44,a.y+10],4,40));
          if(after('ignite',gap(at(w),at(a))<80,.5))out[1].tap=true;
        }else if(lane.pad){
          Object.assign(out[1],steer(w,lane.pad,5,40));
          out[1].hold=gap(at(w),lane.pad)<mirrorReach-8;
        }else Object.assign(out[1],steer(w,[lane.launch[0]+80,lane.launch[1]+10],6,40));
      }else{
        const side=a.x<480?1:-1, spot=[clamp(a.x+side*190,arena.left+10,arena.right-10),clamp(a.y+20,arena.top+40,arena.bottom-10)];
        Object.assign(out[1],steer(w,spot,10,40));
        if(gap(at(w),at(a))>150&&(state.elapsed*1.3%1)<.05)out[1].tap=true;
      }
      return out;
    }
    return {rule:'화약통 볼링 공방',verb:'2P가 지팡이로 나무통에 불을 붙이고, 기둥이 막으면 반사 발판에서 ENTER를 꾹 눌러 반사벽을 세워요. 1P는 화살표 발사대에서 SPACE를 꾹 모았다 놓아 금빛 금고문으로 돌진해요.',
      step,prompts,auto,nextRound:layout,
      detail:()=>`금고문 ${state.complete}/${state.needed}`,
      tools:()=>[{input:'hold',engaged:state.barrel.charge>0,progress:state.barrel.charge},
        {input:'tap',engaged:state.mirror.raise>0,progress:state.mirror.raise}]};
  }

  // ───────────────────────── 암흑 거울 미궁 ─────────────────────────
  function lanternLabyrinth(g){
    const {state,random,audio}=g;
    const coneLength=300, coneHalf=.5, aura=62, strikeReach=70, trapRadius=24, clearance=52, senseReach=75, seenFor=2.4;
    const floor={left:arena.left,right:arena.right,top:arena.top+20,bottom:arena.bottom};
    const bounds=[floor.left,floor.right,floor.top,floor.bottom];
    const columns=shuffle([230,390,570,730],random);
    Object.assign(state,{cores:[],traps:[],beam:{on:false,from:[0,0],dir:[0,-1],length:coneLength,half:coneHalf,aura},
      route:null,routeAt:-1,shatter:null,stun:[0,0],slashes:[],sense:0,seenFor});
    state.actors=[g.actor(330,430,0),g.actor(630,430,1)];
    function layout(){
      const round=state.complete, slots=shuffle(columns,random);
      state.cores=slots.slice(0,1+round).map((x,k)=>({id:k,x:x+(random()-.5)*40,y:200+random()*72,real:k===0,
        hp:3,hits:0,lit:false,litFor:0,vanished:null,hitAt:null,spotted:false}));
      const traps=[], one=state.actors[0];
      for(let tries=0;traps.length<5+round&&tries<400;tries++){
        const x=floor.left+50+random()*(floor.right-floor.left-100), y=floor.top+50+random()*(floor.bottom-floor.top-100);
        if(state.cores.some(c=>Math.hypot(c.x-x,c.y-y)<100))continue;
        if(Math.hypot(one.x-x,one.y-y)<95||traps.some(t=>Math.hypot(t.x-x,t.y-y)<78))continue;
        traps.push({x,y,seen:0,sprungAt:null,sensed:false});
      }
      // Every round keeps a walkable gap: drop traps until the sword can reach the core from its spot and from the south bank.
      const stand=[state.cores[0].x,state.cores[0].y+42];
      while(traps.length&&[at(one),[480,floor.bottom-20]].some(p=>!safeRoute(p,stand,traps,clearance,floor)))traps.pop();
      state.traps=traps;
      state.route=null;state.routeAt=-1;
    }
    layout();
    const realCore=()=>state.cores.find(c=>c.real&&c.vanished===null);
    function inLight(x,y){
      const b=state.beam, [fx,fy]=b.from;
      const dx=x-fx,dy=y-fy,d=Math.hypot(dx,dy);
      if(d<=aura)return true;
      if(!b.on||d>b.length)return false;
      return Math.acos(clamp((dx*b.dir[0]+dy*b.dir[1])/d,-1,1))<=b.half;
    }
    function aim(w,dt){
      const b=state.beam, [fx,fy]=w.facing.length?unit(...w.facing):[0,-1];
      let best=null,score=1.3;
      for(const c of state.cores){
        if(c.vanished!==null)continue;
        const [cx,cy]=unit(c.x-w.x,c.y-w.y), d=Math.hypot(c.x-w.x,c.y-w.y);
        const angle=Math.acos(clamp(cx*fx+cy*fy,-1,1));
        if(d<=coneLength&&angle<score){score=angle;best=[cx,cy];}
      }
      const [tx,ty]=w.moving||!best?[fx,fy]:best;
      const k=Math.min(1,dt*(w.moving?20:5));
      b.dir=unit(b.dir[0]+(tx-b.dir[0])*k,b.dir[1]+(ty-b.dir[1])*k);
    }
    function step(dt,[p1,p2],celebrating){
      const [s,w]=state.actors, parts=g.parts();
      walk(w,celebrating?empty:p2,228*parts[1].speedScale,dt,bounds);
      state.beam.on=!celebrating&&!!p2.held;
      state.beam.from=at(w);
      if(state.beam.on){aim(w,dt);w.motion='cast';}
      else state.beam.dir=w.facing.length?unit(...w.facing):[0,-1];
      if(p2.action&&!celebrating)audio.emit('lanternBeam');
      const stunned=state.elapsed<state.stun[0];
      const prev=at(s);
      walk(s,celebrating||stunned?empty:p1,240*parts[0].speedScale,dt,bounds);
      for(const t of state.traps){
        if(inLight(t.x,t.y))t.seen=state.elapsed;
        if(stunned||celebrating||Math.hypot(s.x-t.x,s.y-t.y)>trapRadius+14)continue;
        const [nx,ny]=unit(prev[0]-t.x||.01,prev[1]-t.y||1);
        s.x=clamp(t.x+nx*(trapRadius+70),floor.left,floor.right);s.y=clamp(t.y+ny*(trapRadius+70),floor.top,floor.bottom);
        t.sprungAt=t.seen=state.elapsed;
        state.stun[0]=state.elapsed+.55;
        s.motion='hurt';
        g.notice(0,'가시 함정! 빛을 따라가요',[t.x,t.y],false);
        audio.emit('cartHit');
        break;
      }
      state.sense=0;
      for(const t of state.traps){
        const d=Math.hypot(s.x-t.x,s.y-t.y), close=!celebrating&&state.elapsed-t.seen>=seenFor&&d<=senseReach;
        if(close){state.sense=Math.max(state.sense,1-d/senseReach);if(!t.sensed)audio.emit('flip');}
        t.sensed=close;
      }
      for(const c of state.cores){
        if(c.vanished!==null)continue;
        c.lit=inLight(c.x,c.y);
        c.litFor=c.lit?c.litFor+dt:0;
        if(c.real&&c.lit&&!c.spotted){c.spotted=true;audio.emit('prismBounce');}
        if(!c.real&&c.litFor>.45){c.vanished=state.elapsed;audio.emit('ghostTag');g.notice(1,'가짜 그림자 소멸',[c.x,c.y]);}
      }
      const core=realCore();
      if(core&&core.lit&&state.elapsed-state.routeAt>.2){
        const stand=[core.x,core.y+42];
        state.route=safeRoute(at(s),stand,state.traps,clearance,floor)??[at(s),stand];
        state.routeAt=state.elapsed;
      }else if(!core||!core.lit)state.route=null;
      state.slashes=state.slashes.filter(x=>state.elapsed-x.at<.4);
      if(p1.action&&!celebrating&&!stunned&&state.elapsed>=state.stun[1]){
        state.stun[1]=state.elapsed+.2*parts[0].cooldownScale;
        s.motion='strike';
        const target=state.cores.filter(c=>c.vanished===null&&Math.hypot(c.x-s.x,c.y-s.y)<=strikeReach)
          .sort((a,b)=>Math.hypot(a.x-s.x,a.y-s.y)-Math.hypot(b.x-s.x,b.y-s.y))[0];
        state.slashes.push({at:state.elapsed,point:target?[target.x,target.y]:[s.x+s.facing[0]*40,s.y+s.facing[1]*40],hit:!!target&&target.lit&&target.real});
        if(target)s.facing=[target.x-s.x,target.y-s.y];
        if(!target){audio.emit('forgeMiss');return;}
        if(!target.real){
          target.vanished=state.elapsed;
          s.x=clamp(s.x+(s.x-target.x)*.6,floor.left,floor.right);s.y=clamp(s.y+(s.y-target.y)*.6+10,floor.top,floor.bottom);
          g.notice(0,'가짜 그림자! 금빛 핵을 찾아요',[target.x,target.y],false);
          audio.emit('ghostTag');return;
        }
        if(!target.lit){g.notice(0,'어둠 속 헛손질 · 빛 필요',[target.x,target.y],false);audio.emit('forgeMiss');return;}
        target.hits++;target.hitAt=state.elapsed;
        if(target.hits>=target.hp){
          target.vanished=state.elapsed;
          state.shatter={at:state.elapsed,point:[target.x,target.y]};
          audio.emit('rockBreak');
          g.score([target.x,target.y]);
        }else audio.emit('forgeClang');
      }
    }
    function prompts(){
      const [s,w]=state.actors, core=realCore();
      const lit=core?.lit, close=core&&Math.hypot(core.x-s.x,core.y-s.y)<=strikeReach;
      const p1=!core?null:!lit?{player:0,label:'빛이 비출 때까지 대기'}:
        close?{player:0,key:actionKeys[0],label:'금빛 핵 베기',ready:true}:{player:0,key:moveKeys[0],label:'금빛 화살표 따라가기'};
      const p2=!core?null:lit?{player:1,key:actionKeys[1],hold:true,label:'핵을 계속 비추기',ready:true}:
        {player:1,key:actionKeys[1],hold:true,label:w.moving?'빛 원뿔로 핵 찾기':'ENTER 꾹 · 빛 비추기',ready:true};
      return [p1,p2];
    }
    function auto(mode,mem,after){
      const [s,w]=state.actors, core=realCore(), out=[{x:0,y:0},{x:0,y:0}];
      if(!core)return out;
      if(mode==='win'){
        // The lantern first sweeps a decoy (when one exists), then settles on the real core.
        const decoy=state.cores.find(c=>!c.real&&c.vanished===null);
        const focus=decoy&&!after('sweep'+state.complete,true,1.6)?decoy:core;
        const spot=[clamp(focus.x+(focus.x<480?-40:40),floor.left+10,floor.right-10),clamp(focus.y+150,floor.top,floor.bottom-5)];
        if(gap(at(w),spot)>8)Object.assign(out[1],steer(w,spot,6,40));
        else Object.assign(out[1],aimAt(w,[focus.x,focus.y]));
        out[1].hold=gap(at(w),spot)<70;
        const spotted=after('spotted',core.lit,.45);
        const wait=[clamp(core.x,floor.left+60,floor.right-60),floor.bottom-30];
        const goal=spotted?[core.x,core.y+42]:state.traps.some(t=>Math.hypot(t.x-wait[0],t.y-wait[1])<clearance)?at(s):wait;
        if(!mem.route||state.elapsed-mem.routeAt>.3||mem.goal!==spotted){
          mem.route=safeRoute(at(s),goal,state.traps,clearance,floor)??[at(s),spotted?goal:at(s)];
          mem.routeAt=state.elapsed;mem.goal=spotted;
        }
        const next=mem.route.slice(1).find(p=>gap(at(s),p)>12);
        if(next&&gap(at(s),goal)>14)Object.assign(out[0],steer(s,next,3,30));
        if(spotted&&after('reach',Math.hypot(core.x-s.x,core.y-s.y)<=strikeReach-6,.25)&&(state.elapsed*2.6%1)<.5)out[0].tap=true;
      }else{
        const spot=[core.x<480?floor.right-30:floor.left+30,floor.bottom-20];
        if(gap(at(w),spot)>8)Object.assign(out[1],steer(w,spot,6,40));
        else Object.assign(out[1],{x:0,y:.1});
        out[1].hold=gap(at(w),spot)<40;
        const stand=[core.x,core.y+40];
        Object.assign(out[0],steer(s,stand,10,30));
        if(Math.hypot(core.x-s.x,core.y-s.y)<=strikeReach&&(state.elapsed*2.4%1)<.5)out[0].tap=true;
      }
      return out;
    }
    return {rule:'암흑 거울 미궁',verb:'2P가 ENTER를 꾹 눌러 랜턴 빛 원뿔로 어둠을 비추면 함정과 진짜 금빛 핵이 드러나요. 1P는 빛 속 금빛 화살표를 따라가 SPACE로 핵을 세 번 베어요.',
      step,prompts,auto,nextRound:layout,detail:()=>`그림자 핵 ${state.complete}/${state.needed}`,
      tools:()=>[{input:'tap',engaged:false,progress:0},{input:'hold',engaged:state.beam.on,progress:state.beam.on?1:0}]};
  }

  // ───────────────────────── 종탑 도르래 협주 ─────────────────────────
  function bellPulley(g){
    const {state,random,audio}=g;
    const zone=[.52,.86], stationReach=46, runeReach=48, swell=1.6, perfect=.35;
    const ghostRange=190, ghostSpeed=72, ghostRise=.5, ghostWarn=160, ghostBump=38, ghostHp=3, knockback=28, ghostStagger=.35;
    const stations=shuffle([[205,262],[180,390],[318,446]],random);
    const runes=shuffle([[690,300],[765,415],[600,430]],random);
    Object.assign(state,{bell:{x:480,y:236,h:0,v:0,ringAt:null,inZone:false,swing:0},stations,zone,ghostWarn,
      pulley:{x:stations[0][0],y:stations[0][1],jamUntil:0,pulling:false},runes,rune:runes[0],resonance:0,runeLit:false,runeLitAt:null,
      ghost:{x:arena.left,y:arena.top,active:false,respawnAt:Infinity,bornAt:null,warnAt:null,near:false,zapAt:null,zapFrom:null,bumpAt:null,
        hp:ghostHp,maxHp:ghostHp,hitAt:null,banishedAt:-99,bolt:null},
      chime:null,cool:0,velocity:{x:0,y:0}});
    // The ghost rises on the pulley's far (west) side, giving 2P clear room to banish it from range with repeated wand bolts.
    function spawnPoint(){
      const p=[state.pulley.x,state.pulley.y];
      let best=[arena.left+10,arena.top+10],score=-1;
      for(let k=0;k<72;k++){
        const a=k*Math.PI/36, x=p[0]+Math.cos(a)*ghostRange, y=p[1]+Math.sin(a)*ghostRange;
        if(x<arena.left+10||x>Math.min(arena.right-10,p[0]+80)||y<arena.top+10||y>arena.bottom-10)continue;
        const d=gap([x,y],state.rune);
        if(d>score){score=d;best=[x,y];}
      }
      return best;
    }
    state.actors=[g.actor(330,420,0),g.actor(640,420,1)];
    function layout(){
      const round=state.complete;
      [state.pulley.x,state.pulley.y]=stations[round%stations.length];
      state.rune=runes[round%runes.length];
      state.resonance=0;
      Object.assign(state.ghost,{active:false,near:false,respawnAt:round>0?state.elapsed+.4:Infinity});
    }
    const onStation=()=>gap(at(state.actors[0]),[state.pulley.x,state.pulley.y])<=stationReach;
    const onRune=()=>gap(at(state.actors[1]),state.rune)<=runeReach;
    function step(dt,[p1,p2],celebrating){
      const [r,w]=state.actors, parts=g.parts(), bell=state.bell, pulley=state.pulley, ghost=state.ghost;
      pulley.pulling=!celebrating&&onStation()&&p1.held&&state.elapsed>=pulley.jamUntil;
      if(pulley.pulling){
        r.x+=(pulley.x-r.x)*Math.min(1,dt*10);r.y+=(pulley.y-r.y)*Math.min(1,dt*10);
        r.motion='crank';r.facing=[bell.x-r.x,bell.y-r.y];r.moving=false;r.action=.62;
        Object.assign(state.velocity,{x:0,y:0});
      }else{
        const heavy=g.forms[0].id==='barrel', move=celebrating?empty:p1;
        walk(r,heavy?drift(state.velocity,move,dt):move,(heavy?210:232)*parts[0].speedScale,dt,
          [arena.left,arena.right,arena.top+60,arena.bottom],!heavy);
      }
      walk(w,celebrating?empty:p2,232*parts[1].speedScale,dt,[arena.left,arena.right,arena.top+40,arena.bottom]);
      // Holding settles the bell just inside the golden band; letting go floats it back up.
      const [k,c,target]=pulley.pulling?[16,5.2,.7]:[5,3.6,0];
      bell.v+=(k*(target-bell.h)-c*bell.v)*dt;
      bell.h=clamp(bell.h+bell.v*dt,0,1);
      if((bell.h===0&&bell.v<0)||(bell.h===1&&bell.v>0))bell.v=0;
      bell.swing*=Math.exp(-dt*1.6);
      bell.inZone=bell.h>=zone[0]&&bell.h<=zone[1];
      const was=state.runeLit, quarter=Math.floor(state.resonance*4);
      state.resonance=celebrating?state.resonance:bell.inZone?Math.min(1,state.resonance+dt/swell*parts[0].actionSpeed):
        Math.max(0,state.resonance-dt*1.5);
      const rose=Math.floor(state.resonance*4);
      if(rose>quarter&&rose<4)audio.emit('dialTick');
      state.runeLit=!celebrating&&bell.inZone&&state.resonance>=1;
      if(state.runeLit&&!was){state.runeLitAt=state.elapsed;audio.emit('soulLatch');}
      if(!ghost.active&&state.elapsed>=ghost.respawnAt){
        const [x,y]=spawnPoint();
        Object.assign(ghost,{active:true,x,y,respawnAt:Infinity,bornAt:state.elapsed,warnAt:null,near:false,hp:ghostHp,hitAt:null});
        audio.emit('ghostTag');
      }
      if(!ghost.active)ghost.near=false;
      else if(!celebrating){
        if(state.elapsed-ghost.bornAt>=ghostRise&&state.elapsed-(ghost.hitAt??-Infinity)>=ghostStagger){
          const [ux,uy]=unit(pulley.x-ghost.x,pulley.y-ghost.y);
          ghost.x+=ux*ghostSpeed*dt;ghost.y+=uy*ghostSpeed*dt+Math.sin(state.elapsed*4)*14*dt;
        }
        const reach=Math.hypot(pulley.x-ghost.x,pulley.y-ghost.y);
        ghost.near=reach<=ghostWarn;
        if(ghost.near&&ghost.warnAt===null){ghost.warnAt=state.elapsed;audio.emit('boltWarn');}
        if(reach<ghostBump){
          Object.assign(ghost,{active:false,near:false,bumpAt:state.elapsed,respawnAt:state.elapsed+3.5});
          bell.h=Math.max(0,bell.h-.5);bell.v=-1.6;bell.swing=1;
          state.resonance=0;
          pulley.jamUntil=state.elapsed+1.2;
          g.notice(0,'유령이 도르래를 흔들었어요',[pulley.x,pulley.y],false);
          audio.emit('cartHit');
        }
      }
      if(p2.action&&!celebrating&&state.elapsed>=state.cool){
        w.motion='strike';
        if(onRune()&&state.runeLit){
          w.facing=[bell.x-w.x,bell.y-w.y];
          const sweet=state.elapsed-state.runeLitAt<=perfect;
          state.chime={at:state.elapsed,from:state.rune.slice(),perfect:sweet};
          bell.ringAt=state.elapsed;bell.swing=1;bell.v=-1.8;
          if(sweet)g.notice(1,'완벽한 공명!',[bell.x,bell.y]);
          audio.emit('rhythmHit');
          g.score([bell.x,bell.y]);
          return;
        }
        if(ghost.active){
          // A wand bolt reaches the ghost from anywhere in the room; three hits banish it.
          w.facing=[ghost.x-w.x,ghost.y-w.y];
          ghost.bolt={at:state.elapsed,from:at(w),to:[ghost.x,ghost.y]};
          ghost.hp--;ghost.hitAt=state.elapsed;
          if(ghost.hp<=0){
            Object.assign(ghost,{active:false,near:false,zapAt:state.elapsed,zapFrom:at(w),banishedAt:state.elapsed,respawnAt:state.elapsed+5});
            audio.emit('ghostTag');
            g.notice(1,'유령 퇴치!',[ghost.x,ghost.y]);
            return;
          }
          const [ux,uy]=unit(ghost.x-pulley.x||.01,ghost.y-pulley.y);
          ghost.x=clamp(ghost.x+ux*knockback,arena.left+10,arena.right-10);
          ghost.y=clamp(ghost.y+uy*knockback,arena.top+10,arena.bottom-10);
          ghost.near=Math.hypot(pulley.x-ghost.x,pulley.y-ghost.y)<=ghostWarn;
          audio.emit('cartBolt');
          return;
        }
        // Absorb an extra mash tap right after banishing the ghost so players aren't locked out of chiming.
        if(state.elapsed-(ghost.banishedAt??-99)<.45)return;
        state.cool=state.elapsed+.6*parts[1].cooldownScale;
        if(onRune()){
          state.chime={at:state.elapsed,from:state.rune.slice(),miss:true};
          g.notice(1,bell.inZone?'공명이 차오르는 중':'불협화음 · 종을 금빛 띠에',[bell.x,bell.y],false);
        }else g.notice(1,'빛나는 공명 룬으로',state.rune,false);
        audio.emit('forgeMiss');
      }
    }
    function prompts(){
      const bell=state.bell, ghost=state.ghost;
      const jammed=state.elapsed<state.pulley.jamUntil;
      const ringNow=onRune()&&state.runeLit;
      const p1=!onStation()?{player:0,key:moveKeys[0],label:'빛나는 도르래로'}:jammed?{player:0,label:'도르래 흔들림'}:
        {player:0,key:actionKeys[0],hold:true,label:ghost.near?'유령 접근!':bell.inZone?'금빛 띠 유지!':'꾹 당겨 종 내리기',ready:true};
      const p2=ghost.active&&!ringNow?{player:1,key:actionKeys[1],mash:true,label:'연타 · 유령 격퇴',ready:true}:
        !onRune()?{player:1,key:moveKeys[1],label:'공명 룬으로'}:
        state.runeLit?{player:1,key:actionKeys[1],label:'종 울리기!',ready:true}:
        {player:1,label:bell.inZone?'공명 차오르는 중':'종이 금빛 띠에 올 때까지'};
      return [p1,p2];
    }
    function auto(mode,mem,after){
      const [r,w]=state.actors, bell=state.bell, ghost=state.ghost, pulley=[state.pulley.x,state.pulley.y];
      const out=[{x:0,y:0},{x:0,y:0}];
      const d=gap(at(r),pulley);
      if(d>10)Object.assign(out[0],steer(r,pulley,6,40));
      const throttle=()=>{if(state.elapsed-(mem.tapAt??-1)<.25)return false;mem.tapAt=state.elapsed;return true;};
      if(mode==='win'){
        out[0].hold=after('station'+state.complete,d<=stationReach-6,.6);
        // 2P never leaves the rune: a lit rune is chimed first, otherwise a ghost is shot down from range.
        Object.assign(out[1],steer(w,state.rune,6,40));
        const ring=after('lit',onRune()&&state.runeLit,.25), shoot=after('ghost',ghost.active,.3);
        if((ring||shoot)&&throttle())out[1].tap=true;
      }else{
        if(d<=stationReach){
          mem.pulse??=0;
          if(bell.h<.12&&state.elapsed-mem.pulse>1)mem.pulse=state.elapsed;
          out[0].hold=state.elapsed-mem.pulse<.1;
        }
        Object.assign(out[1],steer(w,state.rune,6,40));
        if(onRune()&&!state.runeLit&&(state.elapsed*.9%1)<.05&&throttle())out[1].tap=true;
      }
      return out;
    }
    return {rule:'종탑 도르래 협주',verb:'1P가 빛나는 도르래에서 SPACE를 꾹 눌러 봉인 종을 금빛 띠에 붙잡아 두면 공명이 차올라 2P 쪽 룬이 빛나요. 2P는 그 룬 위에서 ENTER로 종을 울리고, 유령이 도르래로 오면 ENTER로 먼저 쫓아내요.',
      step,prompts,auto,nextRound:layout,detail:()=>`공명 ${state.complete}/${state.needed}`,
      tools:()=>[{input:'hold',engaged:state.pulley.pulling,progress:state.bell.h},{input:'tap',engaged:false,progress:state.resonance}]};
  }

  // ───────────────────────── 용암 증기 수문 ─────────────────────────
  function steamSluice(g){
    const {state,random,audio}=g;
    const band=[258,348], bridgeTime=9.5, coolTime=8.5, padReach=75, wellReach=48, slashReach=66, bridgeHalf=36;
    const order=shuffle([0,1,2],random);
    const well=[480,452];
    const bolts=[250,480,710].map((x,id)=>({id,x,y:200,cut:false,cutAt:null,coolUntil:0,cooledAt:null,hissed:true,
      hits:0,hitAt:null,hotAt:null}));
    Object.assign(state,{bolts,order,current:order[0],well,band,water:1,charge:0,chargeUsed:false,
      bridge:{x:bolts[order[0]].x,until:0,builtAt:null,meltAt:null,meltX:null,warned:false},
      pads:null,splash:null,hop:null,cool:[0,0],lavaBump:0});
    state.actors=[g.actor(330,410,0),g.actor(560,420,1)];
    const frost=()=>g.forms[1].id==='lantern';
    function layout(){
      state.current=order[state.complete]??order[2];
      const bolt=bolts[state.current], side=bolt.x<480?1:bolt.x>480?-1:(random()<.5?-1:1);
      state.pads={crossing:[bolt.x,372],conduit:[bolt.x+side*105,405],side};
      state.bridge.x=bolt.x;
    }
    layout();
    const bolt=()=>bolts[state.current];
    const bridgeUp=()=>state.bridge.until>state.elapsed;
    const cooled=()=>bolt().coolUntil>state.elapsed;
    const north=a=>a.y<=band[0];
    function hop(a,y,label,quiet=false){
      state.hop={at:state.elapsed,from:at(a),to:[a.x,y]};
      a.y=y;
      if(label)g.notice(0,label,[a.x,y]);
      if(!quiet)audio.emit('cartJump');
    }
    function apply(i,kind){
      const point=kind==='bridge'?state.pads.crossing:state.pads.conduit;
      state.splash={at:state.elapsed,point:point.slice(),from:at(state.actors[i]),kind,frost:frost()};
      if(kind==='bridge'){
        Object.assign(state.bridge,{until:state.elapsed+bridgeTime,builtAt:state.elapsed,meltAt:null,warned:false});
        g.notice(1,'흑요석 다리 완성!',point);
      }else{
        Object.assign(bolt(),{coolUntil:state.elapsed+coolTime,cooledAt:state.elapsed,hissed:false});
        g.notice(1,'빗장 냉각!',[bolt().x,bolt().y]);
      }
      audio.emit('quenchSteam');
    }
    function targetPad(w){
      const {crossing,conduit}=state.pads;
      if(gap(at(w),crossing)<=padReach)return 'bridge';
      if(gap(at(w),conduit)<=padReach&&!bolt().cut)return 'cool';
      return null;
    }
    function step(dt,[p1,p2],celebrating){
      const [s,w]=state.actors, parts=g.parts(), b=bolt();
      const was=at(s), wasBridge=bridgeUp(), bridge=state.bridge;
      if(bridge.meltAt===null&&bridge.builtAt!==null&&!wasBridge){
        Object.assign(bridge,{meltAt:state.elapsed,meltX:bridge.x});
        audio.emit('cartLand');
      }
      if(wasBridge&&!bridge.warned&&bridge.until-state.elapsed<=2){bridge.warned=true;audio.emit('cartSwitch');}
      if(!b.cut&&!b.hissed&&!cooled()){b.hissed=true;audio.emit('quenchSteam');}
      walk(s,celebrating?empty:p1,238*parts[0].speedScale,dt,[arena.left,arena.right,arena.top+8,arena.bottom]);
      const inBand=s.y>band[0]&&s.y<band[1], fromBand=was[1]>band[0]&&was[1]<band[1];
      if(inBand){
        if(fromBand&&!wasBridge){
          hop(s,band[1]+22,'다리가 녹았어요 · 남쪽으로 착지');
        }else if(wasBridge&&(fromBand||Math.abs(s.x-state.bridge.x)<=bridgeHalf)){
          s.x=clamp(s.x,state.bridge.x-bridgeHalf+6,state.bridge.x+bridgeHalf-6);
        }else{
          s.y=was[1]>=band[1]?band[1]:band[0];
          if(state.elapsed>=state.lavaBump){
            state.lavaBump=state.elapsed+.9;
            g.notice(0,wasBridge?'다리 위로 건너요':'용암! 2P가 다리를 식혀야 해요',[s.x,s.y],false);
            audio.emit('cartHit');
          }
        }
      }
      walk(w,celebrating?empty:p2,232*parts[1].speedScale,dt,[arena.left,arena.right,band[1]+12,arena.bottom]);
      if(!frost()&&state.water<1&&gap(at(w),well)<=wellReach){state.water=1;audio.emit('soulLatch');g.notice(1,'물 가득!',well);}
      if(!celebrating&&frost()){
        const kind=targetPad(w);
        if(p2.held&&kind&&!state.chargeUsed){
          w.motion='cast';
          state.charge=Math.min(1,state.charge+dt/.8*parts[1].actionSpeed);
          if(state.charge>=1){apply(1,kind);state.charge=0;state.chargeUsed=true;}
        }else state.charge=Math.max(0,state.charge-dt*2);
        if(!p2.held)state.chargeUsed=false;
        if(p2.action&&!kind)audio.emit('lanternBeam');
      }else if(!celebrating&&p2.action&&state.elapsed>=state.cool[1]){
        state.cool[1]=state.elapsed+.3*parts[1].cooldownScale;
        w.motion='strike';
        if(state.water<1&&gap(at(w),well)<=wellReach+20){state.water=1;audio.emit('soulLatch');}
        else if(state.water<1){g.notice(1,'빈 양동이 · 우물로',well,false);audio.emit('forgeMiss');}
        else{
          state.water=0;
          const kind=targetPad(w);
          if(kind)apply(1,kind);
          else{
            state.splash={at:state.elapsed,point:[w.x+w.facing[0]*40,w.y-30],kind:'waste'};
            g.notice(1,'헛물 · 빛나는 냉각 자리에',state.pads.crossing,false);
            audio.emit('quenchSteam');
          }
        }
      }
      if(p1.action&&!celebrating&&state.elapsed>=state.cool[0]){
        state.cool[0]=state.elapsed+.24*parts[0].cooldownScale;
        s.motion='strike';
        const close=north(s)&&Math.hypot(b.x-s.x,b.y-s.y)<=slashReach;
        if(!close){audio.emit('forgeMiss');return;}
        s.facing=[b.x-s.x,b.y-s.y];
        if(!cooled()){
          b.hotAt=state.elapsed;
          g.notice(0,'달궈진 빗장! 2P 냉각 필요',[b.x,b.y],false);
          audio.emit('cartHit');return;
        }
        b.hits++;b.hitAt=state.elapsed;
        if(b.hits>=2){
          Object.assign(b,{cut:true,cutAt:state.elapsed});
          audio.emit('rockBreak');
          g.score([b.x,b.y]);
          if(bridgeUp())Object.assign(bridge,{until:state.elapsed,meltAt:state.elapsed,meltX:bridge.x});
          hop(s,band[1]+40,null,true);
        }else audio.emit('forgeClang');
      }
    }
    function prompts(){
      const [s,w]=state.actors, b=bolt(), kind=targetPad(w);
      const needBridge=!north(s)&&!bridgeUp(), needCool=!cooled();
      const p1=north(s)?(Math.hypot(b.x-s.x,b.y-s.y)<=slashReach?(needCool?{player:0,label:'2P 냉각 대기'}:
          {player:0,key:actionKeys[0],label:'식은 빗장 베기',ready:true}):{player:0,key:moveKeys[0],label:'빛나는 빗장으로'}):
        bridgeUp()?{player:0,key:moveKeys[0],label:'흑요석 다리 건너기'}:{player:0,label:'2P 다리 냉각 대기'};
      const want=needBridge?'bridge':needCool?'cool':null;
      const p2=!want?{player:1,label:'1P 절단 응원'}:
        !frost()&&state.water<1?{player:1,key:moveKeys[1],label:'우물에서 물 채우기'}:
        kind===want?{player:1,key:actionKeys[1],hold:frost(),label:want==='bridge'?'용암 다리 식히기':'냉각관에 붓기',ready:true}:
        {player:1,key:moveKeys[1],label:want==='bridge'?'용암 건널목으로':'냉각관으로'};
      return [p1,p2];
    }
    function auto(mode,mem,after){
      const [s,w]=state.actors, b=bolt(), out=[{x:0,y:0},{x:0,y:0}], {crossing,conduit}=state.pads;
      const tapOnce=(key,gapTime=.35)=>{if(state.elapsed-(mem[key]??-1)<gapTime)return false;mem[key]=state.elapsed;return true;};
      if(mode==='win'){
        const remaining=state.bridge.until-state.elapsed;
        const needBridge=!north(s)&&!(s.y<band[1])&&remaining<3;
        const want=needBridge?'bridge':!cooled()||b.coolUntil-state.elapsed<2.5?'cool':null;
        const pad=want==='bridge'?crossing:want==='cool'?conduit:conduit;
        if(!frost()&&state.water<1)Object.assign(out[1],steer(w,well,4,40));
        else{
          Object.assign(out[1],steer(w,pad,4,40));
          if(after('pour'+want,want&&gap(at(w),pad)<24,.5)){
            if(frost())out[1].hold=true;
            else if(tapOnce('splash'))out[1].tap=true;
          }
        }
        if(north(s)){
          const stand=[b.x,b.y+32];
          Object.assign(out[0],steer(s,stand,4,30));
          if(after('slash',gap(at(s),stand)<24&&cooled(),.5)&&tapOnce('slash',.45))out[0].tap=true;
        }else if(s.y<band[1]||after('cross',bridgeUp()&&remaining>1.6&&Math.abs(s.x-b.x)<10,.6)){
          Object.assign(out[0],steer(s,[b.x,b.y+32],2,30));
        }else Object.assign(out[0],steer(s,[b.x,crossing[1]-8],3,30));
      }else{
        const wrong=[clamp(b.x+(b.x<600?175:-175),arena.left+20,arena.right-20),band[1]+18];
        if(!frost()&&state.water<1&&(state.elapsed%9)<4)Object.assign(out[1],steer(w,well,4,40));
        else{
          Object.assign(out[1],steer(w,wrong,4,40));
          if(gap(at(w),wrong)<20){if(frost())out[1].hold=true;else if(tapOnce('splash'))out[1].tap=true;}
        }
        const edge=[b.x+Math.sin(state.elapsed*1.3)*30,crossing[1]];
        Object.assign(out[0],steer(s,edge,4,30));
        if(gap(at(s),edge)<12){out[0].y=-1;if((state.elapsed*1.1%1)<.06)out[0].tap=true;}
      }
      return out;
    }
    return {rule:'용암 증기 수문',verb:frost()?
        '2P가 랜턴 서리 빛을 용암 건널목과 냉각관에 ENTER 꾹 비춰 흑요석 다리와 빗장을 식혀요. 1P는 다리를 건너 식은 빗장을 SPACE로 두 번 베어요.':
        '2P가 우물에서 물을 채워 용암 건널목과 냉각관에 ENTER로 부어 흑요석 다리와 빗장을 식혀요. 1P는 다리를 건너 식은 빗장을 SPACE로 두 번 베어요.',
      step,prompts,auto,nextRound:layout,detail:()=>`빗장 ${state.complete}/${state.needed}`,
      tools:()=>[{input:'tap',engaged:false,progress:0},{input:frost()?'hold':'tap',engaged:frost()&&state.charge>0,progress:state.charge}]};
  }

  const factories={barrelBlast,lanternLabyrinth,bellPulley,steamSluice};

  function normalize(incoming,fallback){
    return fallback.map((base,i)=>{
      const item=incoming?.[i]??base, form=typeof item==='string'?{id:item}:{...item};
      form.id??=base;
      form.name??=root.HellFormTools?.nameOf?.(form)??names[form.id]??form.id;
      return form;
    });
  }

  function create(branchId,incomingForms,seed,options){
    const info=get(branchId);
    if(!info)return null;
    const forms=normalize(incomingForms,info.forms);
    // A boss sector shares the boss's sound feed and clock: the boss clears the feed each frame and owns time-outs.
    const boss=!!options?.boss, needed=options?.needed??(boss?2:3), ownAudio=!options?.audio;
    const random=seeded(seed), audio=options?.audio??soundFeed();
    let parts=partsFor(forms);
    const freeze=boss?null:root.HellRunawayCart?.timeFreeze?.(parts.map(p=>p.timeFreeze),{auto:15})??null;
    const state={branchId,complete:0,needed,round:0,elapsed:0,frozen:0,timeLeft:duration,flash:0,done:null,lost:false,
      scoredAt:null,scorePoint:null,timeFreeze:freeze?.view()??null,mutations:parts.map(p=>p.mutation),
      feedback:[null,null],actors:[]};
    const g={state,forms,random,audio,parts:()=>parts,
      actor:(x,y,i)=>({x,y,moving:false,action:0,motion:'idle',facing:[i?-1:1,-.6]}),
      notice(i,label,point,good=true){state.feedback[i]={label,point:point.slice(),good,at:state.elapsed};},
      score(point){
        if(state.done!==null||state.flash>0)return;
        state.complete++;state.round=Math.min(needed-1,state.complete);
        state.scoredAt=state.elapsed;state.scorePoint=point.slice();
        state.flash=celebrate;
        audio.emit('coopCombo');
        if(state.complete>=needed)state.done=state.elapsed;
      }};
    const game=factories[branchId](g);
    const heldBefore=[false,false];
    const pilot={held:[false,false],mem:{},since:{}};
    // Autopilot reaction time: true once `ready` has held for `delay` seconds without a break.
    function after(key,ready,delay){
      if(!ready){delete pilot.since[key];return false;}
      pilot.since[key]??=state.elapsed;
      return state.elapsed-pilot.since[key]>=delay;
    }

    function prompts(){
      if(state.done!==null||state.lost||state.flash>0)return [null,null];
      return game.prompts().map((p,i)=>p?.key?{...p,held:heldBefore[i]}:p);
    }
    function tools(){
      const t=game.tools();
      return forms.map((form,i)=>({id:form.id,name:form.name,owner:i,input:t[i].input,engaged:!!t[i].engaged,
        progress:clamp(t[i].progress||0,0,1),fired:clamp(1-(state.elapsed-(state.actors[i].firedAt??-9))/.4,0,1)}));
    }
    function view(){
      const list=prompts();
      return {branchId,mode:0,needed,state,forms:forms.slice(),mission:{rule:game.rule,tip:game.verb,detail:game.detail()},
        prompts:list,prompt:list.find(p=>p?.ready)??list.find(Boolean)??null,
        toolRequests:list.map(p=>p?.ready?(p.hold?'hold':'tap'):null),tools:tools(),
        timeFreeze:state.timeFreeze,sfxEvents:audio.events,arena};
    }
    const cue=p=>p?(p.key?p.key+(p.hold?' 꾹 · ':p.mash?' ':' · '):'')+p.label:'';

    return {
      branchId,name:info.routeName+' · '+info.title,rule:game.rule,verb:game.verb,duration,
      get briefRoles(){return info.briefRoles.slice();},
      get sword(){return info.briefRoles[0];},
      get wand(){return info.briefRoles[1];},
      progress:()=>clamp(state.complete/needed,0,1),
      view,
      setForms(next){
        if(!Array.isArray(next))return;
        forms.splice(0,2,...normalize(next,forms.map(f=>f.id)));
        parts=partsFor(forms);
      },
      releaseInputs(){heldBefore.fill(false);pilot.held.fill(false);},
      cues(){return prompts().map(cue);},
      tick(dt,input={}){
        if(ownAudio)audio.begin();
        dt=Math.max(0,Number(dt)||0);
        if(state.lost)return 'lose';
        const inputs=['p1','p2'].map((key,i)=>{
          const p=input?.[key]??empty, held=!!p.held, release=heldBefore[i]&&!held;
          heldBefore[i]=held;
          return {x:num(p.x),y:num(p.y),action:!!p.action,held,release,freeze:!!p.freeze};
        });
        if(state.done!==null){
          state.elapsed+=dt;
          state.flash=Math.max(0,state.flash-dt);
          game.step(dt,[empty,empty],true);
          return state.elapsed-state.done>=finale?'win':undefined;
        }
        parts=partsFor(forms);
        state.mutations=parts.map(p=>p.mutation);
        if(!boss)dt=Math.min(dt,state.timeLeft);
        let held=0;
        if(freeze){
          freeze.grant(parts.map(p=>p.timeFreeze));
          const step=freeze.step(dt,{requests:inputs.map(p=>p.freeze),timeLeft:state.timeLeft});
          if(step.started!==null)audio.emit('spell');
          held=step.held;
          state.frozen+=held;
          state.timeFreeze=freeze.view();
        }
        if(!boss)state.timeLeft=Math.max(0,state.timeLeft-(dt-held));
        state.elapsed+=dt;
        inputs.forEach((p,i)=>{if(p.action)state.actors[i].firedAt=state.elapsed;});
        if(state.flash>0){
          state.flash=Math.max(0,state.flash-dt);
          game.step(dt,inputs,true);
          if(!state.flash&&state.done===null)game.nextRound();
        }else game.step(dt,inputs,false);
        if(state.done!==null)return state.elapsed-state.done>=finale?'win':undefined;
        if(!boss&&!state.timeLeft){state.lost=true;audio.emit('lose');return 'lose';}
      },
      autoInput(mode='win'){
        const intents=state.done!==null||state.lost?[{},{}]:game.auto(mode==='lose'?'lose':'win',pilot.mem,after);
        const out={};
        intents.forEach((intent,i)=>{
          const prior=pilot.held[i];
          const held=!!(intent.hold||intent.tap&&!prior);
          out[i?'p2':'p1']={x:num(intent.x),y:num(intent.y),action:held&&!prior,held,freeze:false};
          pilot.held[i]=held;
        });
        return out;
      },
      draw(ctx,result,transform,opts={}){
        const renderer=root.HellBranchGames3D;
        if(!renderer)return false;
        return renderer.draw(ctx,{...view(),transform,upgrade:opts.upgrade,result,showPrompts:opts.showPrompts??true,snapshot:opts.snapshot});
      },
    };
  }

  root.HellBranchGames=Object.freeze({LIST,pick,get,create,requiredForms,matchForms});
})();
