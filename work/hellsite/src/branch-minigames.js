(() => {
  'use strict';

  const root=typeof window==='undefined'?globalThis:window;
  // Seconds and arena pixels. Triples are indexed by round; waves are consecutive plays per point.
  const TUNING={
    barrelBlast:{duration:27,waves:[1,1,2],bossWaves:[2,2],ward:[0,136,173],sway:[0,1.5,2.2],charge:.52,launch:475,kick:345,miss:.38},
    lanternLabyrinth:{duration:27,bossWaves:[3,1],cores:[1,2,2],speed:[82,113,145],freeze:[2.6,2.1,1.65],escape:.55,miss:.46},
    shieldVolley:{duration:28,bossWaves:[1,2],shut:[1.7,1.65,2.38],warn:[1,.94,.88],fire:[1.48,1.34,1.2],
      volley:[.4,.34,.29],sweep:[0,1.4,2.3],boltCool:.22,stun:.85,knock:62,miss:.42},
    ghostTether:{duration:27,waves:[1,1,4],bossWaves:[3,3],weave:[.74,1.05,1.34],curse:.68,gripTime:3.2,refill:1.1,
      recover:1.1,scatterLock:1.4,respawn:1.6,sparkCool:.45},
    steamSluice:{duration:27,waves:[1,1,2],bossWaves:[3,2],cool:[5,2.25,1.55],splashCool:.45,frostTime:.51,knock:34,burn:.55},
    sledGale:{duration:27,bossWaves:[2,2],turnRate:3.65,thrust:310,pulse:88,pulseCool:.2,drag:[.7,.63,.55],brake:5.5,
      grip:[3.2,3,2.8],top:310,ringRadius:38,boulder:172,daze:.6,hard:55},
    magnetCrane:{duration:28,waves:[1,2,3],bossWaves:[2,3],pickup:64,receive:58,drop:.53,carry:213,walk:270,nest:260,
      roam:[0,40,60],shift:[0,32,54],swing:[2,2.25,2.6],miss:.48},
    ghostDrum:{duration:27,waves:[1,2,3],bossWaves:[3,3],pull:.78,windup:.68,window:.28,tempo:[1,1.04,1.07],flight:[1.52,1.35,1.22],miss:.42},
    duckParade:{duration:27,waves:[1,2,2],bossWaves:[2,3],radius:107,reach:58,walk:213,shade:217,dry:.42,soak:.52,
      wind:[22,55,88],gust:[2.52,3.18,3.9],slip:.48},
    cakeFlight:{duration:27,waves:[1,1,2],bossWaves:[2,2],ready:.68,bake:2.75,heat:[1.08,1.27,1.48],flight:1.75,glide:.58,
      wind:240,drift:[0,38,68],radius:72,cushion:.16,lift:.48,rescue:.53},
  };
  const carnival={magnetCrane:TUNING.magnetCrane,ghostDrum:TUNING.ghostDrum,
    duckParade:TUNING.duckParade,cakeFlight:TUNING.cakeFlight};
  // `seats` lists every form each seat accepts (first entry = what the witch curses a mismatched seat into);
  // `forms` is the default pair. Every (seats[0] × seats[1]) combination is a playable board.
  const inputCue=text=>root.HellTouchControls?.cue?.(text)??text;
  const playableSeconds=seconds=>Math.round(seconds*1.09);
  const meta=(item)=>Object.freeze({...item,
    duration:playableSeconds(item.duration??TUNING[item.id].duration),
    ...(item.bossDuration&&{bossDuration:playableSeconds(item.bossDuration)}),
    forms:Object.freeze(item.seats.map(list=>list[0])),
    seats:Object.freeze(item.seats.map(list=>Object.freeze(list.slice()))),
    rolesFor(forms){return item.briefRoles.map((role,i)=>{
      const form=forms[i];
      const id=form.id??form;
      const specific=item.id==='steamSluice'&&i===1?(id==='lantern'?'랜턴 · 빗장 아래 ENTER 꾹':'양동이 · 빗장 아래 ENTER 톡'):
        item.id==='sledGale'&&i===1?(id==='bellows'?'풀무 · ENTER 꾹 밀기':'지팡이 · ENTER 연타로 밀기'):role;
      return specific.replace('{form}',form.name??names[id]);
    });},
    get briefRoles(){return Object.freeze(this.rolesFor(this.forms).map(inputCue));}});
  const mutations=Object.freeze([
    meta({id:'barrelBlast',stage:1,cycle:0,seats:[['barrel'],['wand']],title:'화약통 볼링',routeName:'공방',
      objective:'불붙인 나무통을 굴려 금고문 폭파',icon:'barrel',
      briefRoles:['{form} · SPACE 꾹 모았다 놓아 굴리기','{form} · ENTER로 불붙이기']}),
    meta({id:'lanternLabyrinth',stage:1,cycle:1,seats:[['sword'],['lantern']],title:'반짝 보석 베기',routeName:'보석방',
      objective:'랜턴으로 멈추고, 금빛 핵을 베세요',icon:'lantern',
      briefRoles:['{form} · SPACE로 빛 속 핵 베기','{form} · ENTER 꾹 비추기']}),
    meta({id:'shieldVolley',stage:1,cycle:2,seats:[['shield'],['wand']],title:'방패 뒤에서 쏘기',routeName:'포대',
      objective:'초록 원 안에서 열린 눈을 맞히세요',icon:'shield',
      briefRoles:['{form} · SPACE 꾹, 포탑 자동 조준','{form} · 초록 원에 서서 ENTER 연타']}),
    meta({id:'ghostTether',stage:2,cycle:0,seats:[['rope','barrel'],['wand']],title:'한 줄에 유령 꿰기',routeName:'묘지',
      objective:'줄을 당겨 유령을 꿰고 번개로 소멸',icon:'rope',
      briefRoles:['밧줄/통 · SPACE 꾹 줄 당겨 유령 꿰기','지팡이 · ENTER로 줄 따라 번개']}),
    meta({id:'steamSluice',stage:2,cycle:1,seats:[['sword'],['bucket','lantern']],title:'용암 빗장 풀기',routeName:'수문',
      objective:'같은 줄에 서서 식히고 베세요',icon:'bucket',
      briefRoles:['A/D 이동 · 파래지면 SPACE','빗장 아래 ENTER · 양동이는 톡, 랜턴은 꾹']}),
    meta({id:'sledGale',stage:2,cycle:2,seats:[['shield'],['bellows','wand']],title:'방패 썰매',routeName:'빙판',
      objective:'1P 조종 · 2P 추진으로 고리 통과',icon:'bellows',
      briefRoles:['WASD 고리 쪽으로 · SPACE 꾹 제동','ENTER로 추진 · 풀무는 꾹, 지팡이는 연타']}),
    meta({"id":"magnetCrane","stage":1,"cycle":3,"seats":[["magnet"],["wand"]],"title":"병아리 뽑기","routeName":"뽑기방","objective":"병아리를 별 위의 마법 둥지에 쏙!","icon":"magnet","briefRoles":["자석 · A/D 이동, SPACE 꾹 붙여서 별에 놓기","지팡이 · ←/→ 별로 이동, ENTER 꾹 둥지 펴기"]}),
    meta({"id":"ghostDrum","stage":2,"cycle":3,"seats":[["magnet"],["drum","wand"]],"title":"쿵! 유령 깨우기","routeName":"북탑","objective":"북채가 닿을 때 쿵! 유령 깨우기","icon":"drum","briefRoles":["자석 · SPACE 꾹 당겼다 놓기","{form} · 북채가 초록 원에 오면 ENTER"]}),
    meta({"id":"duckParade","stage":1,"cycle":4,"seats":[["sword"],["umbrella"]],"title":"우산 속 오리 행진","routeName":"빗길","objective":"둘이 나란히 비를 피해 아기 오리 구하기","icon":"umbrella","briefRoles":["검 · A/D 우산 따라가기, 오리 앞에서 SPACE","우산 · ENTER 꾹 펴고 ←/→ 함께 이동"]}),
    meta({"id":"cakeFlight","stage":2,"cycle":4,"seats":[["pan","sword"],["umbrella"]],"title":"날아라 팬케이크","routeName":"주방","objective":"팬케이크를 띄워 별 접시에 착지!","icon":"pan","briefRoles":["{form} · 금빛에 SPACE로 뒤집기","우산 · ←/→ 접시로 조종, ENTER 꾹 천천히"]}),
  ]);
  let LIST=mutations,SUCCESS_LIST=Object.freeze([]);
  const byId=Object.fromEntries(LIST.map(item=>[item.id,item]));

  let expanded=false;
  function register(install,expansion){
    const entries=install({arena,walk,steer,at,gap,unit,segmentGap,clamp,wait,act,tool,moveKeys,actionKeys});
    const additions=entries.map(({build,...item})=>{
      const base=byId[item.base];
      const board=!expansion||item.success?meta({...item,success:true,seats:[['sword'],['wand']]}):
        meta({...item,seats:base.seats,stage:base.stage,cycle:base.cycle});
      byId[board.id]=board;
      factories[board.id]=build;
      return board;
    });
    LIST=Object.freeze([...LIST,...additions]);
    SUCCESS_LIST=Object.freeze(LIST.filter(item=>item.success));
    expanded||=expansion;
  }
  const registerSuccess=install=>register(install,false);
  const registerExpansion=install=>register(install,true);
  function pickSuccess(stage,seed){
    if(stage!==1&&stage!==2&&!(expanded&&stage===0))return null;
    const random=seeded(seed);
    const cart=!expanded||random()<1/(SUCCESS_LIST.length+1);
    return shuffle(SUCCESS_LIST,random)[cart?stage-1:stage]?.id??null;
  }

  // A surviving first mutation also selects the third gate when the second gate was won.
  function pick(stage,bodyState,seed){
    const mutations=bodyState?.mutations;
    if(stage!==1&&stage!==2||!mutations||!(mutations[0]||mutations[1]))return null;
    const cycle=mutations[0]==='magnet'||mutations[1]==='drum'?3:
      mutations[1]==='umbrella'||mutations[0]==='pan'?4:mutations[0]==='shield'?2:mutations[0]?0:1;
    const pool=LIST.filter(item=>!item.success&&item.stage===stage&&item.cycle===cycle);
    return pool[seed===undefined?0:Math.floor(seeded(seed^stage)()*pool.length)]?.id??null;
  }
  const get=branchId=>byId[branchId]??null;

  const empty=Object.freeze({});
  const durationFor=(id,boss=false)=>boss&&get(id)?.bossDuration||get(id)?.duration;
  const celebrate=1.1, finale=1.25;
  const primarySeat={barrelBlast:0,lanternLabyrinth:1,shieldVolley:0,ghostTether:0,steamSluice:1,sledGale:0,magnetCrane:0,ghostDrum:0,duckParade:1,cakeFlight:1};
  const requiredForms=branchId=>byId[branchId]?.seats.map(list=>list.slice())??null;
  function matchForms(branchId,forms){
    const seats=byId[branchId]?.seats;
    if(!seats)return null;
    const first=primarySeat[byId[branchId].base??branchId]??0;
    for(const player of [first,1-first]){
      const item=forms?.[player], id=typeof item==='string'?item:item?.id;
      if(!seats[player].includes(id))return {player,targetId:seats[player][0]};
    }
    return null;
  }
  const moveKeys=['WASD','방향키'], actionKeys=['SPACE','ENTER'];
  const names={magnet:'자석',drum:'큰북',umbrella:'우산',pan:'프라이팬',sword:'검',wand:'지팡이',rope:'밧줄',barrel:'나무통',lantern:'랜턴',bucket:'양동이',shield:'방패',bellows:'풀무'};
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
    const k=1-Math.exp(-dt*4);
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
  // A seat waiting on its partner still sees its next key, and `spot` marks where to stand for it.
  const wait=(player,key,label,spot,hold=false)=>({player,key,hold,label,wait:true,...(spot&&{spot:spot.map(Math.round)})});

  // ───────────────────────── 화약통 볼링 ─────────────────────────
  function barrelBlast(g){
    const {state,random,audio}=g;
    const tune=TUNING.barrelBlast;
    const radius=20, hitWidth=62, igniteReach=95, snap=Math.cos(Math.PI/8+.006); // cover every octant of an eight-way keyboard
    const bounds=[arena.left,arena.right,arena.top+radius+10,arena.bottom];
    const gates=[250,480,710].map((x,id)=>({id,x,y:arena.north,broken:false,brokenAt:null}));
    const order=shuffle([0,1,2],random);
    Object.assign(state,{gates,order,target:order[0],guard:null,
      barrel:{vx:0,vy:0,rolling:false,charge:0,lit:false,litAt:null,launchedAt:null,bonkAt:null,snuffAt:null,aim:[0,-1]},
      ignitedAt:null,blast:null,velocity:{x:0,y:0},cool:0,igniteReach});
    state.actors=[g.actor(480,420,0),g.actor(590,430,1)];
    function layout(){
      const round=Math.min(state.complete,2), gate=gates[order[(round+state.wave)%3]];
      Object.assign(gate,{broken:false,brokenAt:null,x:250+230*gate.id});
      state.target=gate.id;
      // From round 2 an iron ward slides across the lane in front of the glowing door.
      state.guard=round?{x:gate.x,y:265,half:44,x0:Math.max(arena.left+60,gate.x-170),x1:Math.min(arena.right-60,gate.x+170),
        speed:tune.ward[round],dir:random()<.5?-1:1,hitAt:null}:null;
    }
    layout();
    const gateOf=()=>gates[state.target];
    const aimPoint=()=>[gateOf().x,arena.top+radius];
    const near=()=>gap(at(state.actors[1]),at(state.actors[0]))<=igniteReach;
    const toDoor=()=>{const a=state.actors[0], [x,y]=aimPoint();return unit(x-a.x,y-a.y);};
    const aimed=()=>{const b=state.barrel, [x,y]=toDoor();return b.aim[0]*x+b.aim[1]*y>=snap;};
    // The barrel is only aimed and walked south of the ward, so every lit roll has to get past it.
    const line=()=>state.guard?state.guard.y+radius+12:null;
    const north=()=>line()!==null&&state.actors[0].y<line()-.5;
    function snuff(label){
      const b=state.barrel;
      if(!b.lit)return;
      Object.assign(b,{lit:false,snuffAt:state.elapsed});
      g.notice(0,label,at(state.actors[0]),false);
    }
    function bounce(nx,ny,keep){
      const b=state.barrel, dot=b.vx*nx+b.vy*ny;
      if(dot>=0)return;
      b.vx=(b.vx-2*dot*nx)*keep;b.vy=(b.vy-2*dot*ny)*keep;
    }
    const launchSpeed=()=>(tune.launch+tune.kick*state.barrel.charge)*(.92+.08*g.parts()[0].actionSpeed);
    function launch(){
      const b=state.barrel, a=state.actors[0], speed=launchSpeed();
      Object.assign(b,{vx:b.aim[0]*speed,vy:b.aim[1]*speed,rolling:true,charge:0,launchedAt:state.elapsed});
      Object.assign(state.velocity,{x:0,y:0});
      Object.assign(a,{motion:'roll',facing:b.aim.slice()});
      audio.emit('cartDepart');
    }
    // Any impact except the glowing door snuffs the flame, so a miss only costs the walk back and a relight.
    // The ward and a rolling barrel advance together on a fixed grid, so a release from the same spot ends the same
    // at any frame rate and the release badge can replay it exactly.
    const grid=1/240;
    let lag=0;
    function slide(h){
      const guard=state.guard;
      guard.x+=guard.dir*guard.speed*h;
      if(guard.x<guard.x0){guard.x=guard.x0;guard.dir=1;}
      if(guard.x>guard.x1){guard.x=guard.x1;guard.dir=-1;}
    }
    function roll(dt){
      const b=state.barrel, a=state.actors[0], speed=Math.hypot(b.vx,b.vy), next=Math.max(0,speed-150*dt);
      if(next<24){Object.assign(b,{vx:0,vy:0,rolling:false});a.motion='idle';return;}
      b.vx*=next/speed;b.vy*=next/speed;
      a.x+=b.vx*dt;a.y+=b.vy*dt;
      Object.assign(a,{facing:[b.vx,b.vy],motion:'roll',moving:true});
      const w=state.guard;
      // A bounce rewinds to the moment of contact and replays the rest of the frame at the rebound velocity,
      // so where the barrel ends up does not depend on frame length.
      const rebound=(nx,ny,over,keep)=>{
        const into=-(b.vx*nx+b.vy*ny), back=into>0?Math.min(dt,Math.max(0,over)/into):0;
        a.x-=b.vx*back;a.y-=b.vy*back;
        bounce(nx,ny,keep);
        a.x+=b.vx*back;a.y+=b.vy*back;
      };
      if(w&&!state.flash&&Math.abs(a.x-w.x)<w.half+radius&&Math.abs(a.y-w.y)<radius+12){
        const side=b.vy<0?1:-1;
        rebound(0,side,side*(w.y+side*(radius+12)-a.y),.45);
        w.hitAt=state.elapsed;
        if(b.lit)snuff('철벽에 막혀 불씨 꺼짐');else g.notice(0,'철벽에 막혔어요',[a.x,a.y],false);
        audio.emit('shieldBlock');
      }
      const wall=(nx,ny,over)=>{rebound(nx,ny,over,.55);if(b.lit){snuff('벽에 부딪혀 불씨 꺼짐');audio.emit('quenchSteam');}};
      if(a.x<arena.left)wall(1,0,arena.left-a.x);
      if(a.x>arena.right)wall(-1,0,a.x-arena.right);
      if(a.y>arena.bottom)wall(0,-1,a.y-arena.bottom);
      a.x=clamp(a.x,arena.left,arena.right);a.y=Math.min(a.y,arena.bottom);
      if(a.y-radius>arena.top)return;
      const gate=gateOf(), onDoor=!gate.broken&&Math.abs(a.x-gate.x)<=hitWidth;
      if(onDoor&&b.lit&&state.flash===0&&state.done===null){
        a.y=arena.top+radius;
        Object.assign(gate,{broken:true,brokenAt:state.elapsed});
        state.blast={at:state.elapsed,point:[gate.x,arena.top]};
        Object.assign(b,{lit:false,vx:(a.x-gate.x)*2,vy:300});
        g.score([gate.x,arena.top]);
        return;
      }
      if(onDoor){b.bonkAt=state.elapsed;g.notice(0,'불발! 2P가 불붙여야 해요',[gate.x,arena.top+30],false);audio.emit('forgeMiss');}
      else if(b.lit){snuff('빗나감! 불씨 꺼짐');audio.emit('quenchSteam');}
      else audio.emit('cartHit');
      rebound(0,1,arena.top+radius-a.y,.42);
      a.y=Math.max(a.y,arena.top+radius);
    }
    function step(dt,[p1,p2],celebrating){
      const [a,w]=state.actors, b=state.barrel, parts=g.parts();
      const gate=gateOf();
      if(!celebrating&&!b.rolling)gate.x=250+230*gate.id+17*Math.sin(state.elapsed*tune.sway[state.round]);
      if(b.rolling){
        // The grid loop below moves it.
      }else if(!celebrating&&p1.held&&!north()){
        // Planted while charging: the stick only turns the aim, with a nudge onto the glowing door.
        if(b.charge===0)b.aim=unit(...a.facing);
        if(Math.hypot(p1.x,p1.y)>.05)b.aim=unit(p1.x,p1.y);
        if(aimed())b.aim=toDoor();
        b.charge=Math.min(1,b.charge+dt/tune.charge*parts[0].actionSpeed);
        Object.assign(state.velocity,{x:0,y:0});
        Object.assign(a,{motion:'charge',facing:b.aim.slice(),action:.62,moving:false});
      }else if(p1.release&&!celebrating&&b.charge>0)launch();
      else{
        b.charge=0;
        const south=!north();
        walk(a,drift(state.velocity,celebrating?empty:p1,dt),210*parts[0].speedScale,dt,bounds,false);
        if(south&&line()!==null&&a.y<line()){a.y=line();state.velocity.y=Math.max(0,state.velocity.y);}
        b.aim=unit(...a.facing);
      }
      walk(w,celebrating?empty:p2,232*parts[1].speedScale,dt,[arena.left,arena.right,arena.top+30,arena.bottom]);
      // 2P's spark is judged where the barrel stood when the frame began, before a release on the same frame rolls it away.
      if(p2.action&&!celebrating&&state.elapsed>=state.cool){
        state.cool=state.elapsed+tune.miss*parts[1].cooldownScale;
        w.motion='strike';
        if(!b.lit&&!near()){g.notice(1,'나무통 곁에서 ENTER',at(a),false);audio.emit('forgeMiss');}
        else if(!b.lit){
          Object.assign(b,{lit:true,litAt:state.elapsed});
          state.ignitedAt=state.elapsed;
          w.facing=[a.x-w.x,a.y-w.y];
          audio.emit('spell');audio.emit('cartBolt');
        }
      }
      for(lag+=dt;lag>=grid-1e-9;lag-=grid){
        if(state.guard&&!celebrating)slide(grid);
        if(b.rolling)roll(grid);
      }
    }
    // Would a release now roll into the ward? Replays the roll and the sliding ward on the grid `step` uses.
    function blocked(){
      const w=state.guard, a=state.actors[0], b=state.barrel;
      if(!w)return false;
      const h=grid;
      let speed=launchSpeed(), x=a.x, y=a.y, wx=w.x, dir=w.dir;
      for(let t=0;t<4&&y>w.y-radius-12;t+=h){
        wx+=dir*w.speed*h;
        if(wx<w.x0){wx=w.x0;dir=1;}
        if(wx>w.x1){wx=w.x1;dir=-1;}
        speed=Math.max(0,speed-150*h);
        if(speed<24)return false;
        x+=b.aim[0]*speed*h;y+=b.aim[1]*speed*h;
        if(Math.abs(x-wx)<w.half+radius&&Math.abs(y-w.y)<radius+12)return true;
      }
      return false;
    }
    const lane=()=>[gateOf().x,415];
    const aside=()=>{const x=gateOf().x;return [clamp(x+(x<600?150:-150),arena.left+20,arena.right-20),440];};
    function prompts(){
      const b=state.barrel, [a,w]=state.actors;
      const [dx,dy]=toDoor(),direction=Math.round(Math.atan2(dy,dx)*4/Math.PI);
      const aim=['D','S+D','S','S+A','A','W+A','W','W+D'][(direction+8)%8];
      const holdForWall=b.lit&&!b.rolling&&b.charge>0&&aimed()&&blocked();
      const p1=b.rolling?wait(0,actionKeys[0],'굴러가는 중!',lane(),true):
        !b.lit?wait(0,actionKeys[0],'불붙으면 문 겨누기',lane(),true):
        north()?{player:0,key:moveKeys[0],label:'철벽 아래로',spot:lane()}:
        b.charge>0&&aimed()?{player:0,key:actionKeys[0],hold:true,release:!holdForWall,label:holdForWall?'철벽이 비키면 놓기':'놓아서 굴리기!',ready:true}:
        {player:0,key:aim+'+SPACE',hold:true,label:'빛나는 문 겨누기',ready:true};
      const p2=b.lit?wait(1,actionKeys[1],'비켜서 다음 불 준비',aside()):
        state.elapsed<state.cool?wait(1,actionKeys[1],'불씨 다시 준비',at(a)):
        near()?{player:1,key:actionKeys[1],label:'나무통에 불붙이기',ready:true}:
        {player:1,key:moveKeys[1],label:'나무통 곁으로',spot:[clamp(a.x+(w.x<a.x?-50:50),arena.left,arena.right),clamp(a.y+8,arena.top+30,arena.bottom)]};
      return [p1,p2];
    }
    function auto(mode,mem,after){
      const [a,w]=state.actors, b=state.barrel, gate=gateOf(), out=[{x:0,y:0},{x:0,y:0}];
      const spot=lane(), d=gap(at(a),spot);
      if(mode!=='win'){
        Object.assign(out[1],steer(w,[gate.x<480?arena.right-30:arena.left+30,arena.bottom-10],6,40));
        if(b.rolling)return out;
        if(d>14&&b.charge===0)Object.assign(out[0],steer(a,spot,6,60));
        else Object.assign(out[0],{x:0,y:-1,hold:b.charge<.5});
        return out;
      }
      if(!b.lit){
        Object.assign(out[1],steer(w,[a.x+(w.x<a.x?-50:50),a.y+8],4,40));
        if(after('ignite'+state.complete,near()&&!b.rolling,.35))out[1].tap=true;
      }else Object.assign(out[1],steer(w,aside(),6,40));
      if(b.rolling)return out;
      if(d>14&&b.charge===0){Object.assign(out[0],steer(a,spot,6,60));return out;}
      if(!b.lit)return out;
      const [x,y]=toDoor();
      Object.assign(out[0],{x,y,hold:!after('release'+state.complete,b.charge>=.9&&aimed()&&!blocked(),.2)});
      return out;
    }
    return {rule:'화약통 볼링',verb:'2P가 나무통 곁에서 ENTER로 불을 붙이면, 1P가 SPACE를 꾹 모았다 놓아 불붙은 통을 빛나는 금고문으로 굴려요.',
      step,prompts,auto,nextRound:layout,
      detail:()=>`금고문 ${state.complete}/${state.needed}`,
      tools:()=>[{input:'hold',engaged:state.barrel.charge>0,progress:state.barrel.charge},
        {input:'tap',engaged:false,progress:0}]};
  }

  // ───────────────────────── 반짝 보석 베기 ─────────────────────────
  function lanternLabyrinth(g){
    const {state,random,audio}=g;
    const tune=TUNING.lanternLabyrinth;
    const coneLength=300, coneHalf=.5, aura=70, strikeReach=72;
    const floor={left:arena.left+20,right:arena.right-20,top:arena.top+30,bottom:arena.bottom-10};
    const bounds=[arena.left,arena.right,arena.top+20,arena.bottom];
    Object.assign(state,{cores:[],beam:{on:false,from:[0,0],dir:[0,-1],length:coneLength,half:coneHalf,aura},slashes:[],cool:0});
    state.actors=[g.actor(330,430,0),g.actor(630,430,1)];
    const roam=side=>[480+side*(148+random()*130),floor.top+20+random()*(floor.bottom-floor.top-140)];
    function layout(){
      const first=state.actors[0].x<480?1:-1;
      state.cores=Array.from({length:tune.cores[state.round]},(_,id)=>{
        const side=id?-first:first, [x,y]=roam(side), [tx,ty]=roam(side);
        return {id,x,y,tx,ty,side,speed:tune.speed[state.round],lit:false,litAt:null,escapeUntil:0,cutAt:null,missAt:null};
      });
    }
    layout();
    const open=()=>state.cores.filter(c=>c.cutAt===null);
    // Only a held beam lights anything: its cone plus a small pool around the lantern.
    function inLight(x,y){
      const b=state.beam, [fx,fy]=b.from;
      if(!b.on)return false;
      const dx=x-fx,dy=y-fy,d=Math.hypot(dx,dy);
      if(d<=aura)return true;
      if(d>b.length)return false;
      return Math.acos(clamp((dx*b.dir[0]+dy*b.dir[1])/d,-1,1))<=b.half;
    }
    function aim(w,dt){
      const b=state.beam, [fx,fy]=w.facing.length?unit(...w.facing):[0,-1];
      let best=null,score=1.3;
      for(const c of open()){
        const [cx,cy]=unit(c.x-w.x,c.y-w.y), d=Math.hypot(c.x-w.x,c.y-w.y);
        const angle=Math.acos(clamp(cx*fx+cy*fy,-1,1));
        if(d<=coneLength&&angle<score){score=angle;best=[cx,cy];}
      }
      // A stationary lantern can find a core behind it. Walking still provides direct aim.
      if(!best&&!w.moving&&!w.facing.every(x=>Math.abs(x)<=.2)){
        const core=nearest(open(),w);
        if(core&&gap(at(w),at(core))<=coneLength)best=unit(core.x-w.x,core.y-w.y);
      }
      const [tx,ty]=w.moving||!best?[fx,fy]:best;
      // Swings by angle at a rate, so a reversed beam turns around at every frame rate.
      const from=Math.atan2(b.dir[1],b.dir[0]), turn=Math.atan2(ty,tx)-from;
      const angle=from+Math.atan2(Math.sin(turn),Math.cos(turn))*(1-Math.exp(-dt*(w.moving?20:5)));
      b.dir=[Math.cos(angle),Math.sin(angle)];
    }
    // The core the prompt points at is the core SPACE strikes: the nearest lit one, else the nearest.
    function focus(){
      const list=open(), lit=list.filter(c=>c.lit);
      return list.length?nearest(lit.length?lit:list,state.actors[0]):null;
    }
    function step(dt,[p1,p2],celebrating){
      const [s,w]=state.actors, parts=g.parts(), now=state.elapsed;
      walk(w,celebrating?empty:p2,228*parts[1].speedScale,dt,bounds);
      if(p2.held&&!state.beam.on)state.beam.dir=unit(...w.facing);
      state.beam.on=!celebrating&&!!p2.held;
      state.beam.from=at(w);
      if(state.beam.on){aim(w,dt);w.motion='cast';}
      else state.beam.dir=w.facing.length?unit(...w.facing):[0,-1];
      if(p2.action&&!celebrating)audio.emit('lanternBeam');
      const coreNear=focus();
      const pace=coreNear?.lit&&gap(at(s),at(coreNear))<=strikeReach?.5:1;
      walk(s,celebrating?empty:p1,240*parts[0].speedScale*pace,dt,bounds);
      // A shadow core drifts through the dark and freezes the moment the beam touches it.
      for(const c of open()){
        const was=c.lit;
        if(was&&now-c.litAt>=tune.freeze[state.round]){
          c.escapeUntil=now+tune.escape;
          g.notice(0,'풀렸어요! 다시 비춰요',at(c),false);
        }
        c.lit=now>=c.escapeUntil&&inLight(c.x,c.y);
        if(c.lit&&!was){c.litAt=now;audio.emit('prismBounce');}
        if(c.lit||celebrating)continue;
        const dx=c.tx-c.x, dy=c.ty-c.y, d=Math.hypot(dx,dy);
        if(d<8){[c.tx,c.ty]=roam(c.side);continue;}
        const k=Math.min(d,c.speed*dt);
        c.x+=dx/d*k;c.y+=dy/d*k;
      }
      state.slashes=state.slashes.filter(x=>now-x.at<.4);
      if(!p1.action||celebrating||now<state.cool)return;
      state.cool=now+.22*parts[0].cooldownScale;
      s.motion='strike';
      const core=focus(), target=core&&Math.hypot(core.x-s.x,core.y-s.y)<=strikeReach?core:null;
      if(!target?.lit)state.cool=now+tune.miss*parts[0].cooldownScale;
      state.slashes.push({at:now,point:target?[target.x,target.y]:[s.x+s.facing[0]*40,s.y+s.facing[1]*40],hit:!!target?.lit});
      if(!target){audio.emit('forgeMiss');return;}
      s.facing=[target.x-s.x,target.y-s.y];
      if(!target.lit){target.missAt=now;g.notice(0,'어둠 속엔 안 베여요 · 빛 필요',[target.x,target.y],false);audio.emit('forgeMiss');return;}
      target.cutAt=now;
      if(!open().length){g.score([target.x,target.y]);return;}
      audio.emit('rockBreak');
      g.notice(0,'하나 남았어요!',[target.x,target.y]);
    }
    const nearest=(list,a)=>list.slice().sort((p,q)=>Math.hypot(p.x-a.x,p.y-a.y)-Math.hypot(q.x-a.x,q.y-a.y))[0];
    function prompts(){
      const [s]=state.actors, lit=open().filter(c=>c.lit), core=focus();
      if(!core)return [null,null];
      const close=Math.hypot(core.x-s.x,core.y-s.y)<=strikeReach;
      // Aim near the centre of the 72 px hit zone. A low camera offset
      // previously sent fast riders from one side of the lit core to the other.
      const spot=[Math.round(clamp(core.x,floor.left,floor.right)),Math.round(clamp(core.y+12,floor.top,floor.bottom))];
      const p1=!core.lit&&gap(at(s),at(core))<=coneLength?wait(0,actionKeys[0],'금빛에 바로 베기',spot):
        !core.lit?{player:0,key:moveKeys[0],label:'보라 핵 가까이',spot}:
        !close?{player:0,key:moveKeys[0],label:'빛나는 핵으로',spot}:
        state.elapsed<state.cool?wait(0,actionKeys[0],'빛 속 핵 베기',spot):{player:0,key:actionKeys[0],label:'빛 속 핵 베기!',ready:true};
      const lamp=state.actors[1],far=gap(at(core),at(lamp))>coneLength;
      const p2=far&&!lit.length?{player:1,key:moveKeys[1],label:'보라 핵 가까이',spot:[core.x,core.y+85]}:
        {player:1,key:actionKeys[1],hold:true,label:lit.length?'빛 유지':'멈춰서 비추기',ready:true};
      return [p1,p2];
    }
    function auto(mode,mem,after){
      const [s,w]=state.actors, list=open(), out=[{x:0,y:0},{x:0,y:0}];
      if(!list.length)return out;
      if(mode!=='win'){
        const spot=[floor.right-30,floor.bottom-10];
        if(gap(at(w),spot)>8)Object.assign(out[1],steer(w,spot,6,40));
        else Object.assign(out[1],{x:0,y:.1,hold:true});
        const core=nearest(list,s);
        Object.assign(out[0],steer(s,[core.x,core.y+40],10,30));
        if(Math.hypot(core.x-s.x,core.y-s.y)<=strikeReach&&state.elapsed*2.4%1<.5)out[0].tap=true;
        return out;
      }
      const core=list[0];
      const spot=[clamp(core.x+(core.x<480?-50:50),floor.left+10,floor.right-10),clamp(core.y+150,floor.top,floor.bottom-5)];
      // Close enough is enough: a 2P that keeps chasing the drifting core keeps the beam pointed along its walk.
      if(gap(at(w),spot)>40)Object.assign(out[1],steer(w,spot,6,40));
      else Object.assign(out[1],aimAt(w,[core.x,core.y]));
      out[1].hold=gap(at(w),spot)<90;
      const lit=after('lit'+state.complete+core.id,core.lit,.6);
      Object.assign(out[0],steer(s,lit?[core.x,core.y+40]:[core.x,clamp(core.y+110,floor.top,floor.bottom)],4,30));
      if(lit&&Math.hypot(core.x-s.x,core.y-s.y)<=strikeReach-6&&state.elapsed-(mem.tap??-1)>=.3){mem.tap=state.elapsed;out[0].tap=true;}
      return out;
    }
    return {rule:'반짝 보석 베기',verb:'2P가 ENTER를 꾹 눌러 랜턴으로 비추면 떠도는 그림자 핵이 멈춰 빛나요. 1P가 빛 속의 핵을 SPACE로 베어요.',
      step,prompts,auto,nextRound:layout,detail:()=>`금빛 ${tune.freeze[state.round]}초 · 남은 핵 ${open().length}`,
      tools:()=>[{input:'tap',engaged:false,progress:0},{input:'hold',engaged:state.beam.on,progress:state.beam.on?1:0}]};
  }

  // ───────────────────────── 방패 뒤에서 쏘기 ─────────────────────────
  function shieldVolley(g){
    const {state,random,audio}=g;
    const tune=TUNING.shieldVolley,{stun,knock,boltCool}=tune;
    const cover=Math.cos(.7), snap=Math.cos(.62), reach=125, pocket=48, apart=80, body=60, depth=110;
    const bounds=[arena.left,arena.right,arena.top+10,arena.bottom];
    const side=random()<.5?'east':'west', other=side==='east'?'west':'east';
    // Turrets sit on the side walls so the shield's shadow runs sideways and both heroes stay readable from the camera.
    const mounts={east:[arena.right+18,305],west:[arena.left-18,305]};
    const rounds=[[[side,3]],[[other,4]],[[side,3],[other,3]]];
    Object.assign(state,{turrets:[],active:0,shield:{raise:0,up:false,covering:false,hidden:false,raisedAt:null,mount:null,turn:false,perfect:false,turnedAt:null},stun:[0,0],hits:[null,null],
      volleys:[],bolt:null,cool:0,shelter:null,timing:{}});
    state.actors=[g.actor(440,400,0),g.actor(530,425,1)];
    state.actors[0].facing=[0,-1];
    function layout(){
      // Crossing around a partner takes longer than a lateral step. The paired
      // eyes leave a full crossing beat before alternating the safe side.
      const round=state.round,shut=tune.shut[round];
      Object.assign(state.timing,{shut,warn:tune.warn[round],fire:tune.fire[round]});
      state.turrets=rounds[Math.min(state.complete,2)].map(([mount,hp],id)=>({id,mount,x:mounts[mount][0],y:mounts[mount][1],hp,maxHp:hp,
        phase:'shut',phaseAt:state.elapsed-(id||state.complete>=2?0:shut*.35),hitAt:null,downAt:null,shotAt:0}));
      state.active=0;
      state.shelter=shelter();
    }
    const turret=()=>state.turrets[state.active];
    layout();
    const toward=(p,t)=>unit(t.x-p[0],t.y-p[1]);
    function covers(t){
      const s=state.actors[0];
      if(!state.shield.up||state.shield.turn||!t)return false;
      const [dx,dy]=toward(at(s),t), [fx,fy]=unit(...s.facing);
      return fx*dx+fy*dy>=cover;
    }
    // One marked shelter level with 1P on the side away from the turret, so the camera always sees both heroes side by side.
    function shelter(){
      const s=state.actors[0], t=turret(), dir=t?Math.sign(t.x-s.x)||1:1, x=clamp(s.x-dir*reach,bounds[0],bounds[1]);
      return {x,y:s.y,r:pocket,ok:Math.abs(x-s.x)>=apart};
    }
    function sheltered(p){
      const h=shelter();
      return h.ok&&gap(p,[h.x,h.y])<=h.r&&Math.abs(p[0]-state.actors[0].x)>=apart;
    }
    const safe=i=>covers(turret())&&(i===0||sheltered(at(state.actors[1])));
    // Where 1P braces: 200 px in from the active turret, leaving room for the shelter beside it.
    function post(){
      const t=turret()??state.turrets[0], [cx,cy]=unit(480-t.x,330-t.y);
      return [clamp(t.x+cx*200,bounds[0]+20,bounds[1]-20),clamp(t.y+cy*200,bounds[2]+20,bounds[3]-20)];
    }
    function struck(i,t){
      const a=state.actors[i];
      if(state.elapsed<state.stun[i]){state.stun[i]=state.elapsed+stun;return;}
      const [dx,dy]=toward(at(a),t);
      a.x=clamp(a.x-dx*knock,bounds[0],bounds[1]);a.y=clamp(a.y-dy*knock,bounds[2],bounds[3]);
      state.stun[i]=state.elapsed+stun;state.hits[i]=state.elapsed;
      if(i===0)Object.assign(state.shield,{raise:0,up:false,covering:false,hidden:false});
      g.notice(i,i?'맞았어요! 방패 그늘로':'방패를 포탑 쪽으로!',at(a),false);
    }
    function volley(t){
      const blocked=covers(t), hurt=[0,1].filter(i=>!safe(i));
      // A late brace protects both seats and mirrors the next shot. Passive guarding is always safe.
      const sh=state.shield;
      if(t.shotAt===0){
        sh.perfect=blocked&&!hurt.length&&Math.max(sh.raisedAt??-9,sh.turnedAt??-9)>=state.elapsed-.67;
        if(sh.perfect)audio.emit('prismBounce');
      }
      state.volleys.push({at:state.elapsed,turret:t.id,blocked,from:[t.x,t.y],shield:at(state.actors[0]),facing:unit(...state.actors[0].facing)});
      if(state.volleys.length>6)state.volleys.shift();
      hurt.forEach(i=>struck(i,t));
      audio.emit(hurt.length?'cartHit':blocked?'shieldBlock':'cartHostileShot');
    }
    function advance(){
      const n=state.turrets.length;
      for(let k=1;k<=n;k++){
        const j=(state.active+k)%n, t=state.turrets[j];
        if(t.downAt===null){state.active=j;Object.assign(t,{phase:'shut',phaseAt:state.elapsed});return;}
      }
    }
    function cycle(){
      const t=turret();
      if(!t||t.downAt!==null)return;
      const {warn,fire}=state.timing,tick=tune.volley[state.round];
      if(t.phase!=='fire')t.y=mounts[t.mount][1]+48*Math.sin(state.elapsed*tune.sweep[state.round]);
      const age=state.elapsed-t.phaseAt;
      if(t.phase==='shut'&&age>=state.timing.shut){Object.assign(t,{phase:'warn',phaseAt:state.elapsed});audio.emit('boltWarn');}
      else if(t.phase==='warn'&&age>=warn)Object.assign(t,{phase:'fire',phaseAt:state.elapsed,shotAt:-tick});
      if(t.phase!=='fire')return;
      const live=state.elapsed-t.phaseAt;
      if(live>=fire){Object.assign(t,{phase:'shut',phaseAt:state.elapsed});advance();return;}
      if(live-t.shotAt>=tick-1e-9){t.shotAt=Math.floor(live/tick+1e-9)*tick;volley(t);}
    }
    function step(dt,[p1,p2],celebrating){
      const [s,w]=state.actors, parts=g.parts(), now=state.elapsed, sh=state.shield;
      if(!celebrating)cycle();
      const dazed=[0,1].map(i=>now<state.stun[i]);
      const raising=!celebrating&&!dazed[0]&&p1.held, was=sh.up;
      // A new press always finds the active wall. If 1P keeps holding through a switch,
      // they can pivot the guard with a single left/right nudge without moving the pocket.
      if(!p1.held)sh.mount=null;
      if(celebrating||turret()?.phase!=='fire')sh.perfect=false;
      sh.turn=false;
      sh.raise=clamp(sh.raise+(raising?dt/.14*parts[0].actionSpeed:-dt/.22),0,1);
      sh.up=sh.raise>.6;
      if(sh.up&&!was){sh.raisedAt=now;audio.emit('formShield');}
      if(raising){
        const t=turret(),stick=Math.hypot(p1.x,p1.y);
        if(stick>.05)s.facing=unit(p1.x,p1.y);
        if(t&&t.downAt===null){
          const d=toward(at(s),t), f=unit(...s.facing),pivot=sh.mount&&sh.mount!==t.mount;
          if(pivot&&p1.x*Math.sign(d[0])>.32){
            sh.turnedAt=now;sh.mount=t.mount;audio.emit('formShield');
          }
          sh.mount??=t.mount;sh.turn=sh.mount!==t.mount;
          if(!sh.turn&&(stick<=.05||sh.turnedAt===now||f[0]*d[0]+f[1]*d[1]>=snap))s.facing=d;
        }
        Object.assign(s,{moving:false,motion:'guard',action:.62});
      }
      // Heroes cannot overlap: 2P is pushed out of an ellipse around 1P that is deeper front-to-back,
      // because the tilted camera stacks a hero standing in front over the one behind.
      // A hair inside the edge so rounding never counts a hero placed on the edge as inside and flips it across 1P.
      const within=(x,y)=>((x-s.x)/body)**2+((y-s.y)/depth)**2<1-1e-9;
      function apart(){
        if(!within(w.x,w.y))return;
        const ex=(w.x-s.x)/body, ey=(w.y-s.y)/depth, e=Math.hypot(ex,ey);
        const [ux,uy]=e>.01?[ex/e,ey/e]:[-(Math.sign((turret()?.x??480)-s.x)||1),0];
        const x=clamp(s.x+ux*body,bounds[0],bounds[1]), y=clamp(s.y+uy*depth,bounds[2],bounds[3]);
        // A wall that cuts the push short slides 2P along it on its own side of 1P; it never crosses to the far side.
        const edge=[[x,y],
          [clamp(s.x+(Math.sign(ux)||1)*body*Math.sqrt(Math.max(0,1-((y-s.y)/depth)**2)),bounds[0],bounds[1]),y],
          [x,clamp(s.y+(Math.sign(uy)||1)*depth*Math.sqrt(Math.max(0,1-((x-s.x)/body)**2)),bounds[2],bounds[3])],
        ].find(([px,py])=>!within(px,py));
        if(edge){[w.x,w.y]=edge;return;}
        // Cornered against two walls: 1P gives way instead.
        s.x=clamp(w.x-ux*body,bounds[0],bounds[1]);s.y=clamp(w.y-uy*depth,bounds[2],bounds[3]);
      }
      // Both walk in short sub-steps against the push-out, so sliding around 1P ends in the same place at any frame rate.
      const n=Math.max(1,Math.ceil(dt*240-1e-9));
      // Is there open floor on 2P's side to push it straight away from 1P?
      const room=()=>{
        const ex=(w.x-s.x)/body, ey=(w.y-s.y)/depth, e=Math.hypot(ex,ey)||1, x=s.x+ex/e*body, y=s.y+ey/e*depth;
        return x>=bounds[0]&&x<=bounds[1]&&y>=bounds[2]&&y<=bounds[3];
      };
      for(let k=0;k<n;k++){
        if(!raising){
          const from=[s.x,s.y];
          walk(s,celebrating||dazed[0]?empty:p1,225*parts[0].speedScale,dt/n,bounds);
          // 1P stops at a 2P that is backed against a wall instead of squeezing it along the wall.
          if(within(w.x,w.y)&&!room())[s.x,s.y]=from;
        }
        // Ease only the approach. Late input should land in the shade, while
        // a deliberate turn away still leaves between two volleys at full speed.
        let shelteredSpeed=1;
        if(covers(turret())&&sheltered(at(w))){
          const h=shelter();
          if((h.x-w.x)*(p2.x||0)+(h.y-w.y)*(p2.y||0)>8)shelteredSpeed=.38;
        }
        walk(w,celebrating||dazed[1]?empty:p2,236*parts[1].speedScale*shelteredSpeed,dt/n,bounds);
        apart();
      }
      sh.covering=covers(turret());
      state.shelter=shelter();
      sh.hidden=sh.covering&&sheltered(at(w));
      if(dazed[0])s.motion='hurt';
      if(dazed[1])w.motion='hurt';
      if(!p2.action||celebrating||dazed[1]||now<state.cool)return;
      state.cool=now+boltCool*parts[1].cooldownScale;
      const t=turret();
      w.motion='strike';
      if(!t||t.downAt!==null)return;
      w.facing=[t.x-w.x,t.y-w.y];
      if(!sh.hidden||t.phase!=='fire')state.cool=now+tune.miss*parts[1].cooldownScale;
      if(!sh.hidden){
        state.bolt={at:now,from:at(w),to:[t.x,t.y],hit:false};
        g.notice(1,'그늘 표시 안에서만 맞아요',at(w),false);audio.emit('forgeMiss');return;
      }
      const open=t.phase==='fire';
      state.bolt={at:now,from:at(w),to:[t.x,t.y],hit:open};
      if(!open){g.notice(1,'눈이 감겼어요 · 쏠 때만',[t.x,clamp(t.y+40,arena.top,arena.bottom)],false);audio.emit('forgeMiss');return;}
      state.bolt.perfect=sh.perfect;
      t.hp=Math.max(0,t.hp-(sh.perfect?2:1));t.hitAt=now;
      if(sh.perfect){sh.perfect=false;audio.emit('rhythmHit');g.notice(1,'반사 ×2',[t.x,t.y+30]);}
      if(t.hp>0){audio.emit('cartBolt');return;}
      Object.assign(t,{downAt:now,phase:'down'});
      if(state.turrets.every(x=>x.downAt!==null)){g.score([t.x,t.y]);return;}
      audio.emit('rockBreak');
      g.notice(1,'포탑 파괴! 다음 포탑',[t.x,clamp(t.y+40,arena.top,arena.bottom)]);
      advance();
    }
    function prompts(){
      const [,w]=state.actors, t=turret(), now=state.elapsed, sh=state.shield;
      if(!t||t.downAt!==null)return [null,null];
      const h=shelter(), spot=[h.x,h.y], danger=t.phase!=='shut', wedge=sh.up&&sh.covering, hidden=wedge&&sheltered(at(w));
      const p1=now<state.stun[0]?wait(0,actionKeys[0],'휘청! 곧 방패',null,true):
        sh.turn?{player:0,key:(t.x>state.actors[0].x?'D':'A')+' + SPACE',hold:true,label:'방패 돌리기',ready:true}:
        !sh.up?{player:0,key:actionKeys[0],hold:true,label:danger?'방패 들기!':'방패 준비',ready:true}:
        !sh.covering?{player:0,key:actionKeys[0],hold:true,label:'이동 키 놓기 · 자동 조준',ready:true}:
        !h.ok?{player:0,key:moveKeys[0],label:'놓고 포탑 쪽으로 걷기',spot:post().map(Math.round)}:
        {player:0,key:actionKeys[0],hold:true,label:hidden?'유지 · 2P 엄호':'유지 · 2P를 그늘에',ready:true};
      const sx=state.actors[0].x,opposite=h.ok&&(w.x-sx)*(h.x-sx)<0;
      // Give one visible next step around the wide shield instead of aiming into its collision.
      const around=opposite&&Math.abs(w.y-h.y)<111;
      const steer=around?(h.y>318?'↑':'↓'):opposite?(w.x<h.x?'→':'←'):moveKeys[1];
      const p2=now<state.stun[1]?wait(1,actionKeys[1],'휘청! · 그늘에서 쏘기',spot):
        !hidden?{player:1,key:steer,label:around?'방패 돌아가기':wedge?'초록 원으로':'방패 뒤로',spot:spot.map(Math.round)}:
        t.phase==='fire'?{player:1,key:actionKeys[1],mash:true,label:'눈 맞히기!',ready:true}:
        wait(1,actionKeys[1],'눈 열리면 쏘기',spot);
      return [p1,p2];
    }
    function auto(mode,mem,after){
      const [s,w]=state.actors, t=turret(), out=[{x:0,y:0},{x:0,y:0}], sh=state.shield;
      if(!t||t.downAt!==null)return out;
      if(mode!=='win'){
        Object.assign(out[1],steer(w,[480,440],6,40));
        if((state.elapsed*.8%1)<.04)out[1].tap=true;
        return out;
      }
      const spot=post(), age=state.elapsed-t.phaseAt, brace=gap(at(s),spot)<=12||t.phase==='fire'||t.phase==='warn'&&age>.6;
      const aim=toward(at(s),t);
      if(brace)Object.assign(out[0],{x:aim[0],y:aim[1],hold:true});
      else Object.assign(out[0],steer(s,spot,4,40));
      const h=shelter();
      Object.assign(out[1],steer(w,[h.x,h.y],4,40));
      if(after('aim',t.phase==='fire'&&sh.covering&&sheltered(at(w)),.15)&&state.elapsed-(mem.tap??-1)>=.26){mem.tap=state.elapsed;out[1].tap=true;}
      return out;
    }
    return {rule:'방패 뒤에서 쏘기',verb:'1P가 가만히 SPACE를 꾹 누르면 방패가 포탑 쪽을 막아요. 2P는 초록 그늘 안에서 눈이 열릴 때 ENTER를 연타해요.',
      step,prompts,auto,nextRound:layout,detail:()=>`포탑 ${state.complete}/${state.needed}`,
      tools:()=>[{input:'hold',engaged:state.shield.up,progress:state.shield.raise},{input:'tap',engaged:false,progress:0}]};
  }

  // ───────────────────────── 한 줄에 유령 꿰기 ─────────────────────────
  function ghostTether(g){
    const {state,random,audio}=g;
    const tune=TUNING.ghostTether,{gripTime,refill,recover,scatterLock,respawn,sparkCool}=tune;
    const snareWidth=26, ext=100;
    const field={left:255,right:705,top:215,bottom:385};
    const loop={x:480,y:300,r:58,speed:tune.curse};
    const needs=[1,2,2];
    const bounds=[arena.left,arena.right,arena.top+10,arena.bottom];
    Object.assign(state,{ghosts:[],need:1,line:{taut:false,grip:1,recoverUntil:0,tautAt:null,slackAt:null,snapAt:null},
      spark:null,scatter:null,cool:0,velocity:{x:0,y:0},field,loop,snareWidth});
    state.actors=[g.actor(250,435,0),g.actor(710,435,1)];
    const fuse=()=>g.forms[0].id==='barrel';
    const row=()=>(state.wave+Number(state.round===2))%2?-1:1;
    const ends=()=>[at(state.actors[0]),at(state.actors[1])];
    const alive=()=>state.ghosts.filter(o=>o.deadAt===null);
    const caught=()=>alive().filter(o=>o.snared);
    const roam=()=>[field.left+random()*(field.right-field.left),field.top+random()*(field.bottom-field.top)];
    function spot(others){
      const [a,b]=ends();
      let best=null,score=-Infinity;
      for(let k=0;k<24;k++){
        const p=roam(), room=Math.min(segmentGap(p,a,b)-snareWidth-30,...others.map(o=>gap(p,[o.x,o.y])-80));
        if(room>=0)return p;
        if(room>score){score=room;best=p;}
      }
      return best;
    }
    function ghost(cursed){
      const o={id:state.ghosts.length,x:0,y:0,tx:0,ty:0,cursed,snared:false,t:.5,snaredAt:null,deadAt:null,respawnAt:null,
        bornAt:state.elapsed,angle:random()*Math.PI*2,spin:random()<.5?-1:1};
      if(cursed){o.x=loop.x+Math.cos(o.angle)*loop.r;o.y=loop.y+Math.sin(o.angle)*loop.r;}
      else{
        const side=row();
        o.x=480+(o.id-1)*side*165+(random()-.5)*40;
        o.y=300+(o.id===1?-1:1)*side*(74+random()*3);
        [o.tx,o.ty]=at(o);
      }
      return o;
    }
    function slack(lock){
      const line=state.line;
      if(line.taut)Object.assign(line,{taut:false,slackAt:state.elapsed});
      for(const o of state.ghosts)if(o.snared){o.snared=false;[o.tx,o.ty]=roam();}
      if(lock)Object.assign(line,{recoverUntil:state.elapsed+lock,snapAt:state.elapsed});
    }
    function layout(){
      const round=state.complete;
      state.need=needs[Math.min(round,2)];
      loop.y=300-row()*62;
      slack(0);
      state.ghosts=[];
      for(let k=0;k<=state.need;k++)state.ghosts.push(ghost(false));
      if(round>=2)state.ghosts.push(ghost(true));
    }
    layout();
    function move(o,a,b,dt,celebrating){
      if(o.snared){o.x=a[0]+(b[0]-a[0])*o.t;o.y=a[1]+(b[1]-a[1])*o.t;return;}
      if(o.cursed){
        o.angle+=o.spin*loop.speed*dt;
        const k=1-Math.exp(-dt*2.5);
        o.x+=(loop.x+Math.cos(o.angle)*loop.r-o.x)*k;o.y+=(loop.y+Math.sin(o.angle)*loop.r-o.y)*k;
        return;
      }
      const speed=tune.weave[state.round];
      o.angle+=o.spin*speed*dt;
      o.x=clamp(o.x+32*speed*Math.cos(o.angle)*dt,field.left,field.right);
      o.y=clamp(o.y+5*speed*Math.sin(o.angle)*dt,field.top,field.bottom);
    }
    function step(dt,[p1,p2],celebrating){
      const [r,w]=state.actors, parts=g.parts(), line=state.line, now=state.elapsed;
      const pulling=!celebrating&&p1.held&&now>=line.recoverUntil&&line.grip>0;
      if(pulling&&!line.taut){Object.assign(line,{taut:true,tautAt:now});audio.emit(fuse()?'formBarrel':'formRope');}
      else if(!pulling&&line.taut)slack(0);
      if(line.taut){
        line.grip=Math.max(0,line.grip-dt/(gripTime*parts[0].actionSpeed));
        if(!line.grip){slack(recover);g.notice(0,fuse()?'도화선이 풀렸어요':'줄이 풀렸어요',at(r),false);audio.emit('cartSwitch');}
      }else line.grip=Math.min(1,line.grip+dt/refill);
      // A taut line still sweeps: 1P keeps walking slowly and the snared ghosts ride along.
      const slow=line.taut?.55:1, input=celebrating?empty:p1;
      const pace=i=>{
        const goal=line.markers?.[i];
        return goal&&!line.taut?clamp(gap(at(state.actors[i]),goal)/100,.13,1):1;
      };
      if(fuse())walk(r,drift(state.velocity,input,dt),205*slow*parts[0].speedScale*pace(0),dt,bounds,false);
      else walk(r,input,226*slow*parts[0].speedScale*pace(0),dt,bounds);
      if(line.taut){r.motion=fuse()?'charge':'whip';r.action=.62;if(!r.moving)r.facing=[w.x-r.x,w.y-r.y];}
      walk(w,celebrating?empty:p2,232*parts[1].speedScale*pace(1),dt,bounds);
      const [a,b]=ends();
      for(const o of state.ghosts){
        if(o.deadAt!==null){
          if(o.respawnAt!==null&&now>=o.respawnAt){
            [o.x,o.y]=spot(alive());[o.tx,o.ty]=roam();
            Object.assign(o,{deadAt:null,respawnAt:null,bornAt:now,snared:false});
          }
          continue;
        }
        move(o,a,b,dt,celebrating);
        o.near=segmentGap([o.x,o.y],a,b)<=snareWidth;
        if(o.snared||!line.taut||celebrating||!o.near)continue;
        const dx=b[0]-a[0], dy=b[1]-a[1];
        o.t=clamp(((o.x-a[0])*dx+(o.y-a[1])*dy)/(dx*dx+dy*dy||1),0,1);
        Object.assign(o,{snared:true,snaredAt:now});
        if(o.cursed){g.notice(0,'저주 유령! SPACE 놓기',[o.x,o.y],false);audio.emit('boltWarn');}
        else audio.emit('pinLock');
      }
      line.markers=!celebrating&&!line.taut?plan()?.ends:null;
      if(!p2.action||celebrating||now<state.cool)return;
      state.cool=now+sparkCool*parts[1].cooldownScale;
      w.motion='strike';w.facing=[r.x-w.x,r.y-w.y];
      const mid=[(a[0]+b[0])/2,(a[1]+b[1])/2];
      if(!line.taut){
        state.spark={at:now,from:b,to:a,fizzle:true,points:[]};
        g.notice(1,fuse()?'1P가 도화선을 당겨야 해요':'1P가 줄을 당겨야 해요',mid,false);
        audio.emit('forgeMiss');return;
      }
      const hooked=caught(), red=hooked.find(o=>o.cursed), plain=hooked.filter(o=>!o.cursed);
      state.spark={at:now,from:b,to:a,fizzle:!hooked.length,cursed:!!red,points:plain.map(o=>[o.x,o.y])};
      if(red){
        // Zapping the cursed ghost costs the attempt: the line snaps and every plain ghost flees to a fresh spot.
        const moves=[];
        slack(scatterLock);
        for(const o of alive())if(!o.cursed){const from=[o.x,o.y];[o.x,o.y]=spot(alive().filter(x=>x!==o));[o.tx,o.ty]=roam();moves.push([from,[o.x,o.y]]);}
        state.scatter={at:now,point:[red.x,red.y],moves};
        g.notice(1,'저주 유령! 유령이 흩어졌어요',[red.x,red.y],false);
        audio.emit('wardBreak');return;
      }
      if(!plain.length){g.notice(1,'빈 줄 · 유령을 먼저 꿰요',mid,false);audio.emit('forgeMiss');return;}
      for(const o of plain)Object.assign(o,{snared:false,deadAt:now,respawnAt:now+respawn});
      const point=[plain.reduce((s,o)=>s+o.x,0)/plain.length,plain.reduce((s,o)=>s+o.y,0)/plain.length];
      slack(0);
      if(plain.length>=state.need){g.score(point);return;}
      g.notice(1,`${plain.length}/${state.need} · 한 줄에 ${state.need}마리!`,point,false);
      audio.emit('ghostTag');
    }
    function prompts(){
      const line=state.line, hooked=caught(), red=hooked.some(o=>o.cursed), n=hooked.length-(red?1:0), need=state.need;
      const word=fuse()?'도화선':'줄', best=!line.taut&&plan(), spot=stand(best);
      // 1P gets its own marker whenever no line from where it stands catches the ghosts.
      const go=best&&gap(at(state.actors[0]),best.ends[0])>snareWidth*.5?{player:0,key:moveKeys[0],label:'표시 자리로',spot:best.ends[0].map(Math.round)}:null;
      // No line clears the cursed ghost right now: both wait for the ghosts to drift instead of being sent somewhere that catches nothing.
      if(!line.taut&&!best)return [wait(0,actionKeys[0],'유령이 비키면 당기기',null,true),wait(1,moveKeys[1],'유령이 비키면 이동',at(state.actors[1]))];
      if(state.elapsed<line.recoverUntil)return [wait(0,actionKeys[0],word+' 회복 중 · 곧 당기기',go?.spot,true),wait(1,moveKeys[1],word+' 회복 중 · 유령 사이로',spot)];
      const p1=!line.taut?go??{player:0,key:actionKeys[0],hold:true,label:'꾹 '+word+' 당기기',ready:true}:
        red?{player:0,key:actionKeys[0],label:'놓아서 저주 유령 털기',ready:true}:
        {player:0,key:actionKeys[0],hold:true,label:line.grip<.3?'끊어지기 직전!':n>=need?'꾹 유지 · 2P 발사 대기':`꾹 유지 · 유령 ${n}/${need}`,ready:true};
      const p2=!line.taut?{player:1,key:moveKeys[1],label:'유령을 둘 사이에 두기',spot}:
        red?wait(1,actionKeys[1],'저주 유령 · 1P가 털면 쏘기'):
        n>=need?{player:1,key:actionKeys[1],label:fuse()?'도화선 점화!':'줄 따라 번개!',ready:true}:
        {player:1,key:moveKeys[1],label:`유령 ${n}/${need} · 줄로 더 꿰기`,spot};
      return [p1,p2];
    }
    // Where 2P stands next: the planned line-up while slack, else past the free ghost nearest the line from 1P.
    function stand(planned){
      const [r,w]=state.actors;
      if(planned)return planned.ends[1].map(Math.round);
      const [a,b]=ends(), free=alive().filter(o=>!o.cursed&&!o.snared);
      if(!free.length)return at(w).map(Math.round);
      const o=free.reduce((p,q)=>segmentGap([q.x,q.y],a,b)<segmentGap([p.x,p.y],a,b)?q:p), [ux,uy]=unit(o.x-r.x,o.y-r.y);
      const reach=Math.max(gap(a,b),gap(a,[o.x,o.y])+ext);
      return [Math.round(clamp(r.x+ux*reach,bounds[0],bounds[1])),Math.round(clamp(r.y+uy*reach,bounds[2],bounds[3]))];
    }
    // Autopilot: line both seats up through the target ghost(s), keeping the cursed ghost off the segment.
    function plan(){
      const [r,w]=state.actors, free=alive().filter(o=>!o.cursed&&!o.snared), red=alive().find(o=>o.cursed);
      const box=[arena.left+4,arena.right-4,arena.top+14,arena.bottom-4];
      const fit=p=>[clamp(p[0],box[0],box[1]),clamp(p[1],box[2],box[3])];
      let best=null;
      const lined=(targets,e)=>!targets.some(o=>segmentGap([o.x,o.y],e[0],e[1])>snareWidth*.5)&&
        !(red&&segmentGap([red.x,red.y],e[0],e[1])<snareWidth+45);
      const take=(ends,cost,targets)=>{if(!best||cost<best.cost)best={ends,cost,targets};};
      if(state.need===2&&free.length===3){
        const outer=[free[0],free[2]].sort((a,b)=>a.x-b.x);
        const y=300+row()*75;
        const ends=[[arena.left+30,y],[arena.right-30,y]];
        if(lined(outer,ends))return {ends,targets:outer};
      }
      const consider=(targets,u)=>{
        const first=targets[0], last=targets[targets.length-1];
        const e=[fit([first.x-u[0]*ext,first.y-u[1]*ext]),fit([last.x+u[0]*ext,last.y+u[1]*ext])];
        if(!lined(targets,e))return;
        const swap=gap(at(r),e[1])+gap(at(w),e[0])<gap(at(r),e[0])+gap(at(w),e[1]);
        const pair=swap?[e[1],e[0]]:e;
        take(pair,Math.max(gap(at(r),pair[0]),gap(at(w),pair[1])),targets);
      };
      // A line from where 1P already stands through the farthest target, so 1P only walks when none exists.
      const anchored=targets=>{
        const far=targets.reduce((p,q)=>gap(at(r),[q.x,q.y])>gap(at(r),[p.x,p.y])?q:p), [ux,uy]=unit(far.x-r.x,far.y-r.y);
        const e=[at(r),fit([far.x+ux*ext,far.y+uy*ext])];
        if(lined(targets,e))take(e,gap(at(w),e[1]),targets);
      };
      if(state.need===1){for(const o of free){anchored([o]);for(const a of [0,.6,-.6,1.2,-1.2,Math.PI/2])consider([o],[Math.cos(a),Math.sin(a)]);}}
      else for(const o of free)for(const q of free)if(o!==q){anchored([o,q]);consider([o,q],unit(q.x-o.x,q.y-o.y));}
      return best;
    }
    function auto(mode,mem,after){
      const [r,w]=state.actors, line=state.line, out=[{x:0,y:0},{x:0,y:0}], hooked=caught();
      const red=hooked.some(o=>o.cursed), n=hooked.length-(red?1:0);
      if(mode!=='win'){
        Object.assign(out[0],steer(r,[arena.left+30,arena.bottom-8],6,40));
        Object.assign(out[1],steer(w,[arena.right-30,arena.bottom-8],6,40));
        out[0].hold=state.elapsed%3<1.4;
        if(line.taut&&state.elapsed*.6%1<.04)out[1].tap=true;
        return out;
      }
      if(line.taut){
        if(red)return out;
        out[0].hold=!after('stall'+state.complete,n<state.need,1);
        if(after('zap'+state.complete,n>=state.need,.48))out[1].tap=true;
        return out;
      }
      const best=plan();
      if(!best)return out;
      Object.assign(out[0],steer(r,best.ends[0],4,40));
      Object.assign(out[1],steer(w,best.ends[1],4,40));
      const cursed=alive().find(o=>o.cursed);
      const placed=gap(at(r),best.ends[0])<26&&gap(at(w),best.ends[1])<26;
      const lined=best.targets.every(o=>segmentGap([o.x,o.y],at(r),at(w))<snareWidth*.75);
      const clear=!cursed||segmentGap([cursed.x,cursed.y],at(r),at(w))>snareWidth+20;
      if(after('pull'+state.complete,placed&&lined&&clear&&line.grip>.9&&state.elapsed>=line.recoverUntil,.38))out[0].hold=true;
      return out;
    }
    return {rule:'한 줄에 유령 꿰기',get verb(){return fuse()?
        '1P 나무통이 SPACE를 꾹 눌러 둘 사이 도화선을 팽팽하게 당기면 닿은 유령이 꿰여 멈춰요. 2P가 ENTER로 도화선에 불을 붙여 꿰인 유령을 터뜨려요. 빨간 저주 유령이 걸리면 쏘지 마요.':
        '1P가 SPACE를 꾹 눌러 둘 사이 밧줄을 팽팽하게 당기면 닿은 유령이 꿰여 멈춰요. 2P가 ENTER로 줄을 따라 번개를 보내 꿰인 유령을 없애요. 빨간 저주 유령이 걸리면 쏘지 마요.';},
      step,prompts,auto,nextRound:layout,detail:()=>`한 줄에 ${state.need}마리 · 장력 ${Math.ceil(state.line.grip*100)}%`,
      tools:()=>[{input:'hold',engaged:state.line.taut,progress:state.line.grip},{input:'tap',engaged:false,progress:0}]};
  }

  // ───────────────────────── 방패 썰매 ─────────────────────────
  function sledGale(g){
    const {state,random,audio}=g;
    const tune=TUNING.sledGale,{turnRate,thrust,pulse,pulseCool,brake,top,ringRadius,daze,hard}=tune,radius=22;
    const flip=random()<.5, fx=x=>flip?960-x:x;
    const bounds=[arena.left+8,arena.right-8,arena.top+16,arena.bottom-6];
    // Round 1 starts facing north with the ring off to the side, so thrust alone (no steering) never reaches it.
    const courses=[
      {rings:[[650,270]],pillars:[],hazard:null},
      {rings:[[300,250],[640,415]],pillars:[[478,262],[470,348]],hazard:null},
      {rings:[[320,250],[720,255],[680,403],[245,405]],pillars:[],hazard:{x:480,y0:278,y1:362,speed:tune.boulder,r:30}},
    ];
    Object.assign(state,{sled:{x:fx(250),y:420,heading:-Math.PI/2,vx:0,vy:0,dazedUntil:0,bumpAt:null,bumpPoint:null,
      braking:false,thrusting:false,gustAt:null,brakeAt:null},rings:[],next:0,pillars:[],hazard:null,route:null,routeAt:-1,cool:0,
      flip,ringRadius,radius});
    state.actors=[g.actor(0,0,0),g.actor(0,0,1)];
    const blow=()=>g.forms[1].id!=='wand';
    const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
    const ring=()=>state.rings[state.next];
    function seat(){
      const s=state.sled, d=[Math.cos(s.heading),Math.sin(s.heading)], [a,b]=state.actors;
      const gust=clamp(1-(state.elapsed-(s.gustAt??-9))/.3,0,1);
      Object.assign(a,{x:s.x+d[0]*12,y:s.y+d[1]*12,facing:d.slice(),moving:false,motion:s.braking?'guard':'idle',action:s.braking?.62:0});
      Object.assign(b,{x:s.x-d[0]*14,y:s.y-d[1]*14,facing:d.slice(),moving:false,
        motion:s.thrusting?'charge':gust>0?'strike':'idle',action:s.thrusting?.62:gust});
    }
    function layout(){
      const course=courses[Math.min(state.complete,2)], h=course.hazard;
      state.rings=course.rings.slice(0,h?1:course.rings.length).map(([x,y],id)=>({id,x:fx(x),y,passedAt:null}));
      state.pillars=course.pillars.map(([x,y])=>({x:fx(x),y,r:32}));
      state.hazard=h&&{...h,x:fx(h.x),y:h.y0+random()*(h.y1-h.y0),dir:random()<.5?-1:1,hitAt:null};
      Object.assign(state,{next:0,route:null,routeAt:-1});
      // Every round restarts at rest facing north from the start corner, where straight thrust passes beside every first ring,
      // so no heading or speed carried over from the last round reaches a ring unsteered.
      Object.assign(state.sled,{x:fx(250),y:420,heading:-Math.PI/2,vx:0,vy:0,dazedUntil:0,braking:false,thrusting:false});
      seat();refreshRoute();
    }
    layout();
    // Only the simulation may refresh the steering path. Rendering a preview or querying a prompt
    // must not change the trajectory on the next frame.
    function refreshRoute(){
      const r=ring(),s=state.sled;
      if(r&&(!state.route||state.elapsed-state.routeAt>.2)){
        // Route around the whole sweep so the returning boulder cannot pin a recovering sled.
        const h=state.hazard;
        const blockers=h?[h.y0,(h.y0+h.y1)/2,h.y1].map(y=>({x:h.x,y})):state.pillars;
        state.route=safeRoute([s.x,s.y],[r.x,r.y],blockers,32+radius+14)??[[s.x,s.y],[r.x,r.y]];
        state.routeAt=state.elapsed;
      }
    }
    function waypoint(){
      const r=ring(),s=state.sled;
      if(!r)return null;
      return state.route.slice(1).find(p=>gap([s.x,s.y],p)>26)??[r.x,r.y];
    }
    function wish(){
      const p=waypoint(), s=state.sled;
      return p?Math.atan2(p[1]-s.y,p[0]-s.x):s.heading;
    }
    const aimError=()=>wrap(wish()-state.sled.heading);
    const keyFor=a=>['D','S+D','S','S+A','A','W+A','W','W+D'][(Math.round(wrap(a)/(Math.PI/4))+8)%8];
    function danger(){
      const s=state.sled, p=[s.x+s.vx*.5,s.y+s.vy*.5], h=state.hazard;
      return p[0]<bounds[0]||p[0]>bounds[1]||p[1]<bounds[2]||p[1]>bounds[3]||
        state.pillars.some(o=>gap(p,[o.x,o.y])<o.r+radius)||!!h&&gap(p,[h.x,h.y])<h.r+radius+20;
    }
    function dazeAt(point,label){
      const s=state.sled;
      Object.assign(s,{dazedUntil:state.elapsed+daze,bumpAt:state.elapsed,bumpPoint:point.slice()});
      g.notice(0,label,point,false);
      audio.emit('shieldBlock');
    }
    function bump(nx,ny,point){
      const s=state.sled, into=s.vx*nx+s.vy*ny;
      if(into>=0)return;
      s.vx-=1.5*into*nx;s.vy-=1.5*into*ny;
      if(-into>hard)dazeAt(point,'쾅! 튕겼어요');
    }
    function passRing(){
      const r=ring(), s=state.sled;
      if(!r||gap([s.x,s.y],[r.x,r.y])>ringRadius)return false;
      r.passedAt=state.elapsed;state.next++;state.route=null;
      const next=state.hazard&&courses[2].rings[state.next];
      if(next)state.rings.push({id:state.next,x:fx(next[0]),y:next[1],passedAt:null});
      if(state.next>=state.rings.length){g.score([r.x,r.y]);return true;}
      s.vx*=.42;s.vy*=.42;
      g.notice(0,'통과! 다음 고리',[r.x,r.y]);
      audio.emit('soulLatch');
      return false;
    }
    function step(dt,[p1,p2],celebrating){
      const s=state.sled, parts=g.parts(), now=state.elapsed;
      const live=!celebrating&&now>=s.dazedUntil;
      if(!celebrating)refreshRoute();
      // Screen-relative steering: the stick names the direction to face and the heading swings toward it.
      if(live&&Math.hypot(p1.x,p1.y)>.3){
        const requested=Math.atan2(p1.y,p1.x), target=wish();
        // Eight-way keys cannot name an arbitrary angle. Only assist a correctly steered moving sled.
        const assisted=Math.hypot(s.vx,s.vy)>20&&Math.abs(wrap(target-requested))<=Math.PI/8+.001;
        const turn=wrap((assisted?target:requested)-s.heading), most=turnRate*dt;
        s.heading=wrap(s.heading+clamp(turn,-most,most));
      }
      const braking=!celebrating&&!!p1.held;
      if(braking&&!s.braking){s.brakeAt=now;audio.emit('cartBrake');}
      s.braking=braking;
      const d=[Math.cos(s.heading),Math.sin(s.heading)];
      let push=0;
      if(blow()){
        const on=live&&!!p2.held;
        if(on&&!s.thrusting)audio.emit('formBellows');
        s.thrusting=on;
        if(on)push=thrust*parts[1].actionSpeed*dt;
      }else{
        s.thrusting=false;
        if(live&&p2.action&&now>=state.cool){
          state.cool=now+pulseCool*parts[1].cooldownScale;push=pulse*parts[1].actionSpeed;s.gustAt=now;
          audio.emit('formWand');
        }
      }
      s.vx+=d[0]*push;s.vy+=d[1]*push;
      // Runners grip sideways: velocity bleeds toward the heading, so the sled carves instead of skating.
      const along=s.vx*d[0]+s.vy*d[1], keep=Math.exp(-tune.grip[state.round]*dt);
      s.vx=d[0]*along+(s.vx-d[0]*along)*keep;s.vy=d[1]*along+(s.vy-d[1]*along)*keep;
      const fade=Math.exp(-(tune.drag[state.round]+(braking?brake:0))*dt);
      s.vx*=fade;s.vy*=fade;
      const speed=Math.hypot(s.vx,s.vy);
      if(speed>top){s.vx*=top/speed;s.vy*=top/speed;}
      s.x+=s.vx*dt;s.y+=s.vy*dt;
      // A bump rewinds to the moment of contact and replays the rest of the frame at the rebound velocity,
      // so where the sled ends up does not depend on frame length.
      const rebound=(nx,ny,over,point)=>{
        const into=-(s.vx*nx+s.vy*ny), back=into>0?Math.min(dt,Math.max(0,over)/into):0;
        s.x-=s.vx*back;s.y-=s.vy*back;
        bump(nx,ny,point);
        s.x+=s.vx*back;s.y+=s.vy*back;
      };
      const [x0,x1,y0,y1]=bounds;
      if(s.x<x0)rebound(1,0,x0-s.x,[x0,s.y]);
      if(s.x>x1)rebound(-1,0,s.x-x1,[x1,s.y]);
      if(s.y<y0)rebound(0,1,y0-s.y,[s.x,y0]);
      if(s.y>y1)rebound(0,-1,s.y-y1,[s.x,y1]);
      s.x=clamp(s.x,x0,x1);s.y=clamp(s.y,y0,y1);
      for(const p of state.pillars){
        const reach=p.r+radius, d=gap([s.x,s.y],[p.x,p.y]);
        if(d>=reach)continue;
        const [nx,ny]=unit(s.x-p.x||.01,s.y-p.y);
        rebound(nx,ny,reach-d,[p.x+nx*p.r,p.y+ny*p.r]);
        if(gap([s.x,s.y],[p.x,p.y])<reach){const [mx,my]=unit(s.x-p.x||.01,s.y-p.y);s.x=p.x+mx*reach;s.y=p.y+my*reach;}
      }
      const h=state.hazard;
      if(h){
        if(!celebrating){
          h.y+=h.dir*h.speed*dt;
          if(h.y<h.y0){h.y=h.y0;h.dir=1;}
          if(h.y>h.y1){h.y=h.y1;h.dir=-1;}
        }
        if(gap([s.x,s.y],[h.x,h.y])<h.r+radius&&now>=s.dazedUntil){
          const [nx,ny]=unit(s.x-h.x||.01,s.y-h.y);
          s.x=h.x+nx*(h.r+radius);s.y=h.y+ny*(h.r+radius);
          s.vx=nx*170;s.vy=ny*170;h.hitAt=now;
          dazeAt([h.x,h.y],'굴러온 바위! 튕겼어요');
        }
      }
      // After the move, so a ring reached on the clock's last tick still counts.
      if(!celebrating){passRing();refreshRoute();}
      seat();
    }
    function prompts(){
      const s=state.sled;
      if(!ring())return [null,null];
      const key=keyFor(wish());
      if(state.elapsed<s.dazedUntil)return [wait(0,key,'휘청! 방향 준비'),wait(1,actionKeys[1],'휘청! 곧 추진',null,blow())];
      const err=aimError(), aligned=Math.abs(err)<.4, speed=Math.hypot(s.vx,s.vy);
      const p1=speed>hard&&danger()?{player:0,key:actionKeys[0],hold:true,label:'꾹 브레이크!',ready:true}:
        {player:0,key,label:aligned?'고리 방향 유지':'고리 쪽으로 돌리기',ready:true};
      const p2=aligned?{player:1,key:actionKeys[1],hold:blow(),mash:!blow(),label:blow()?'꾹 바람 뿜기':'연타 · 반동 추진',ready:true}:
        wait(1,actionKeys[1],'방향 잡히면 추진',null,blow());
      return [p1,p2];
    }
    function auto(mode,mem){
      const s=state.sled, out=[{x:0,y:0},{x:0,y:0}], speed=Math.hypot(s.vx,s.vy);
      if(mode!=='win'){
        out[0].hold=true;
        if(blow())out[1].hold=true;
        else if(state.elapsed*2%1<.04)out[1].tap=true;
        return out;
      }
      const r=ring();
      if(!r)return out;
      const err=aimError(), want=wish();
      Object.assign(out[0],{x:Math.cos(want),y:Math.sin(want)});
      const go=Math.abs(err)<.35&&speed<200;
      out[0].hold=speed>60&&Math.abs(err)>1.1;
      if(blow())out[1].hold=go;
      else if(go&&state.elapsed-(mem.tap??-1)>=.24){mem.tap=state.elapsed;out[1].tap=true;}
      return out;
    }
    return {rule:'방패 썰매',get verb(){return blow()?
        '1P가 WASD로 썰매가 향할 쪽을 누르고, 2P가 ENTER를 꾹 눌러 풀무 바람으로 밀어 빛나는 고리를 차례로 통과해요.':
        '1P가 WASD로 썰매가 향할 쪽을 누르고, 2P가 ENTER를 연타해 지팡이 반동으로 밀어 빛나는 고리를 차례로 통과해요.';},
      step,prompts,auto,nextRound:layout,detail:()=>`고리 ${state.next}/${courses[state.round].rings.length}`,
      reform(i){if(i===1){state.sled.thrusting=false;seat();}},
      tools:()=>[{input:'hold',engaged:state.sled.braking,progress:state.sled.braking?1:0},
        {input:blow()?'hold':'tap',engaged:state.sled.thrusting,progress:state.sled.thrusting?1:0}]};
  }

  // ───────────────────────── 용암 빗장 풀기 ─────────────────────────
  function steamSluice(g){
    const {state,random,audio}=g;
    const tune=TUNING.steamSluice,{splashCool,frostTime,knock}=tune;
    const band=[262,346], slashReach=72, column=60;
    const north=[arena.left,arena.right,205,band[0]-12], south=[arena.left,arena.right,band[1]+14,arena.bottom];
    const slots=shuffle([200,480,760],random);
    Object.assign(state,{bolts:[],band,coolTime:tune.cool[0],column,charge:0,splash:null,cool:[0,0],focus:[null,null]});
    state.actors=[g.actor(330,225,0),g.actor(560,420,1)];
    const frost=()=>g.forms[1].id==='lantern';
    function layout(){
      state.coolTime=tune.cool[state.round];
      state.bolts=slots.slice(0,Math.min(state.complete,2)+1).map((_,id)=>({id,x:slots[(id+state.wave)%3],y:182,cut:false,cutAt:null,coolUntil:0,cooledAt:null,
        hissed:true,hotAt:null}));
    }
    layout();
    const open=()=>state.bolts.filter(b=>!b.cut);
    const cooled=b=>b.coolUntil>state.elapsed;
    const byX=(list,a)=>list.slice().sort((p,q)=>Math.abs(p.x-a.x)-Math.abs(q.x-a.x));
    // 2P throws straight north across the lava, so the bolt in its column is the one it cools.
    const above=()=>byX(open().filter(b=>Math.abs(b.x-state.actors[1].x)<=column),state.actors[1])[0]??null;
    function targets(){
      const [s]=state.actors, list=open(), ready=list.filter(cooled), hot=list.filter(b=>!cooled(b));
      return [byX(ready.length?ready:list,s)[0]??null,byX(hot,s)[0]??null];
    }
    function chill(b){
      Object.assign(b,{coolUntil:state.elapsed+state.coolTime,cooledAt:state.elapsed,hissed:false});
      state.splash={at:state.elapsed,from:at(state.actors[1]),point:[b.x,b.y+20],frost:frost()};
      g.notice(1,'빗장 냉각!',[b.x,b.y+40]);
      audio.emit('quenchSteam');
    }
    function step(dt,[p1,p2],celebrating){
      const [s,w]=state.actors, parts=g.parts(), now=state.elapsed;
      for(const b of open())if(!b.hissed&&!cooled(b)){b.hissed=true;audio.emit('quenchSteam');}
      const [blade,water]=targets();
      const approach=(a,target)=>target&&Math.abs(a.x-target.x)<=column?.5:1;
      walk(s,celebrating?empty:{...p1,y:0},238*parts[0].speedScale*approach(s,blade),dt,north);
      s.y=Math.max(215,s.y-150*dt);
      walk(w,celebrating?empty:{...p2,y:0},232*parts[1].speedScale*approach(w,water),dt,south);
      const b=above();
      if(!celebrating&&frost()){
        // A held beam charges whenever the bolt above is hot, so holding through a thaw chills it again.
        if(p2.held&&b&&!cooled(b)){
          Object.assign(w,{motion:'cast',facing:[0,-1]});
          state.charge=Math.min(1,state.charge+dt/frostTime*parts[1].actionSpeed);
          if(state.charge>=1){chill(b);state.charge=0;}
        }else state.charge=Math.max(0,state.charge-dt*2);
        if(p2.action&&!b){g.notice(1,'빗장 바로 아래에서',[w.x,band[1]],false);audio.emit('forgeMiss');}
      }else if(!celebrating&&p2.action&&now>=state.cool[1]){
        state.cool[1]=now+splashCool*parts[1].cooldownScale;
        Object.assign(w,{motion:'strike',facing:[0,-1]});
        if(b)chill(b);
        else{
          state.splash={at:now,from:at(w),point:[w.x,(band[0]+band[1])/2],waste:true};
          g.notice(1,'빗장 바로 아래에서',[w.x,band[1]],false);
          audio.emit('quenchSteam');
        }
      }
      state.focus=targets().map(x=>x?.id??null);
      if(!p1.action||celebrating||now<state.cool[0])return;
      state.cool[0]=now+.24*parts[0].cooldownScale;
      s.motion='strike';
      const hit=open().filter(x=>Math.hypot(x.x-s.x,x.y-s.y)<=slashReach).sort((p,q)=>Math.hypot(p.x-s.x,p.y-s.y)-Math.hypot(q.x-s.x,q.y-s.y))[0];
      if(!hit){audio.emit('forgeMiss');return;}
      s.facing=[hit.x-s.x,hit.y-s.y];
      if(!cooled(hit)){
        state.cool[0]=now+tune.burn*parts[0].cooldownScale;
        hit.hotAt=now;s.y=Math.min(north[3],s.y+knock);
        g.notice(0,'앗 뜨거워! 2P가 식혀야 해요',[hit.x,hit.y+40],false);
        audio.emit('cartHit');return;
      }
      Object.assign(hit,{cut:true,cutAt:now});
      if(!open().length){g.score([hit.x,hit.y]);return;}
      audio.emit('rockBreak');
    }
    function prompts(){
      const [s,w]=state.actors, [mine,hot]=targets();
      if(!mine)return [null,null];
      const close=Math.hypot(mine.x-s.x,mine.y-s.y)<=slashReach, aim=above();
      const p1=!close?horizontal(0,s.x,mine.x,cooled(mine)?'파란 빗장으로':'빗장 앞으로',215):
        !cooled(mine)||state.elapsed<state.cool[0]?wait(0,actionKeys[0],'파래지면 바로 베기',[mine.x,215]):
        {player:0,key:actionKeys[0],label:'파란 빗장 베기!',ready:true};
      const p2=!hot?wait(1,actionKeys[1],'다시 달궈지면 식히기',[mine.x,arena.bottom-25],frost()):
        aim&&!cooled(aim)?{player:1,key:actionKeys[1],hold:frost(),label:'빗장 식히기',ready:true}:
        horizontal(1,w.x,hot.x,'빨간 빗장 아래로',arena.bottom-25);
      return [p1,p2];
    }
    function auto(mode,mem,after){
      const [s,w]=state.actors, list=open(), out=[{x:0,y:0},{x:0,y:0}];
      if(!list.length)return out;
      const b=byX(list,s)[0];
      if(mode!=='win'){
        Object.assign(out[1],steer(w,[b.x<480?arena.right-30:arena.left+30,arena.bottom-10],6,40));
        Object.assign(out[0],steer(s,[b.x,215],4,30));
        if(Math.abs(s.x-b.x)<12&&state.elapsed*1.1%1<.06)out[0].tap=true;
        return out;
      }
      const stand=[b.x,215];
      Object.assign(out[0],steer(s,stand,4,30));
      Object.assign(out[1],steer(w,[b.x,arena.bottom-25],4,40));
      const ready=Math.abs(w.x-b.x)<column*.5&&!cooled(b)&&gap(at(s),stand)<160;
      if(after('cool'+state.complete+b.id,ready,frost()?.15:.42)){
        if(frost())out[1].hold=true;
        else if(state.elapsed-(mem.splash??-1)>=.5){mem.splash=state.elapsed;out[1].tap=true;}
      }
      if(after('slash'+state.complete+b.id,cooled(b)&&gap(at(s),stand)<20,.3)&&state.elapsed-(mem.slash??-1)>=.4){mem.slash=state.elapsed;out[0].tap=true;}
      return out;
    }
    return {rule:'용암 빗장 풀기',get verb(){return frost()?
        '2P가 용암 건너편 빗장 바로 아래에서 ENTER를 꾹 눌러 서리 빛으로 식히면, 1P가 파랗게 식은 빗장을 SPACE로 베어요.':
        '2P가 용암 건너편 빗장 바로 아래에서 ENTER로 물을 부어 식히면, 1P가 파랗게 식은 빗장을 SPACE로 베어요.';},
      step,prompts,auto,nextRound:layout,detail:()=>`냉각 ${state.coolTime}초 · 남은 빗장 ${open().length}`,
      reform(i){if(i===1)state.charge=0;},
      tools:()=>[{input:'tap',engaged:false,progress:0},{input:frost()?'hold':'tap',engaged:frost()&&state.charge>0,progress:state.charge}]};
  }

  // The four carnival boards share one input surface with story, the witch and endless.
  // Coordinates and seconds are mirrored by the portable C# simulation.
  const axis=(a,x,v,dt)=>{
    const old=a.x;
    a.x=clamp(a.x+x*v*dt,172,788);a.moving=Math.abs(a.x-old)>.001;
    if(a.moving)a.facing=[x,.48];
    a.motion=a.moving?'walk':'idle';a.action=Math.max(0,a.action-dt*3.6);
  };
  const aimX=(x,target,tol=8)=>Math.abs(x-target)<tol?0:clamp((target-x)/26,-1,1);
  const horizontal=(i,x,target,label,y)=>({player:i,key:i?(x<target?'→':'←'):(x<target?'D':'A'),label,ready:true,
    ...(y&&{spot:[Math.round(target),y]})});
  const act=(i,label,hold=false)=>({player:i,key:actionKeys[i],hold,label,ready:true});
  const tool=(input,engaged=false,progress=engaged?1:0)=>({input,engaged,progress});
  function magnetCrane(g){
    const {state:s,random,audio}=g, r=carnival.magnetCrane;
    const [a,b]=s.actors=[g.actor(380,212,0),g.actor(515,444,1)];
    let side=random()<.5?1:-1;
    function layout(){
      side*=-1;
      Object.assign(s,{home:480+side*(175+random()*65),goal:480-side*(133+random()*92),
        carry:false,drop:null,nest:false,chickY:316,failUntil:0,landed:false});
      s.anchor=s.goal;
      s.chickX=s.home;s.inRange=false;s.accept=false;s.roamAt=s.elapsed;s.wander=true;s.tries=0;
    }
    layout();
    function step(dt,[p,q],paused){
      if(paused)return;
      const [m,w]=g.parts();
      const swing=(s.elapsed-s.roamAt)*r.swing[s.round];
      if(!s.nest)s.goal=s.anchor+r.shift[s.round]*Math.sin(swing);
      const approach=actor=>clamp(Math.abs(actor.x-s.goal)/r.receive,.42,1);
      axis(a,p.x,(s.carry?r.carry*approach(a):r.walk)*m.speedScale,dt);
      axis(b,q.x,r.nest*w.speedScale*approach(b),dt);
      s.inRange=Math.abs(b.x-s.goal)<=r.receive;
      s.nest=!!q.held&&s.inRange;
      if(q.held){b.motion='cast';b.action=.65;}
      if(s.wander&&!s.nest)s.chickX=s.home+r.roam[s.round]*Math.sin(swing);
      if(s.drop===null&&s.elapsed>=s.failUntil&&!s.carry&&p.held&&Math.abs(a.x-s.chickX)<=r.pickup){
        s.carry=true;s.wander=false;audio.emit('formMagnet');
      }
      if(s.carry){
        a.motion='charge';a.action=.63;
        s.chickX=a.x;s.chickY=278;
        if(!p.held){s.carry=false;s.drop=s.elapsed;audio.emit('magnetRelease');}
      }
      s.accept=s.nest&&Math.abs(s.chickX-s.goal)<=r.receive;
      if(s.drop!==null){
        const f=clamp((s.elapsed-s.drop)/r.drop,0,1);
        s.chickY=278+94*f*f;
        if(f>=1){
          if(s.accept){s.landed=true;audio.emit('chick');g.score([s.goal,372]);return;}
          s.tries++;g.notice(0,!s.nest?'2P가 둥지를 펴야 해요!':'별 위에서 놓기!',[s.chickX,336],false);
          Object.assign(s,{drop:null,chickY:316,failUntil:s.elapsed+r.miss,chickX:clamp(s.chickX,184,776)});
          audio.emit('forgeMiss');
        }
      }
    }
    function prompts(){
      // The magnet works in motion. Hold on the approach so crossing the
      // pickup ring during the other screen's round trip still grabs the chick.
      const grab=()=>{
        const move=horizontal(0,a.x,s.chickX,'병아리 붙이기',212);
        return {...move,key:move.key+' + SPACE',hold:true};
      };
      const first=s.drop!==null?wait(0,'SPACE','착지 중'):
        s.carry?s.accept?{...act(0,'둥지에 똑!'),release:true}:Math.abs(a.x-s.goal)<=r.receive?act(0,'둥지가 열릴 때까지',true):
          {...horizontal(0,a.x,s.goal,'별까지 운반',212),key:(a.x<s.goal?'D':'A')+' + SPACE',hold:true}:
        Math.abs(a.x-s.chickX)<=r.pickup?act(0,'병아리 붙이기',true):grab();
      return [first,!s.inRange?horizontal(1,b.x,s.goal,'별 아래로',444):act(1,s.nest?'둥지 유지!':'둥지 펴기',true)];
    }
    function auto(mode,mem,after){
      if(mode!=='win')return [{},{hold:true}];
      return [{x:aimX(a.x,s.carry?s.goal:s.chickX),hold:s.drop===null&&!after('nest',s.carry&&s.accept,.42)},
        {x:aimX(b.x,s.goal),hold:s.inRange}];
    }
    return {rule:'병아리 뽑기',verb:'1P가 병아리를 붙여 옮겨요. 2P가 별 아래에서 둥지를 펼치면 그 위에서 놓아요!',
      step,prompts,auto,nextRound:layout,detail:()=>'구출 '+s.complete+'/'+s.needed,
      tools:()=>[tool('hold',s.carry),tool('hold',s.nest)]};
  }

  function ghostDrum(g){
    const {state:s,audio,random}=g,r=carnival.ghostDrum;
    const [a,b]=s.actors=[g.actor(253,343,0),g.actor(708,343,1)];
    function layout(){
      Object.assign(s,{power:0,beatPhase:'pull',swing:0,travel:r.flight[Math.min(s.complete,2)]+random()*.14,
        hit:0,wrong:0,mallet:462,echo:false,onBeat:false,stamp:s.elapsed});
    }
    layout();
    const ready=()=>s.beatPhase==='fly'&&Math.abs(s.swing-s.travel)<=r.window;
    function step(dt,[p,q],paused){
      if(paused)return;
      s.hit=Math.max(0,s.hit-dt*3.7);s.wrong=Math.max(0,s.wrong-dt);
      a.motion='idle';b.motion='idle';a.action=0;b.action=s.hit;
      if(s.beatPhase==='pull'){
        if(p.held){
          const old=s.power;
          s.power=Math.min(1,s.power+dt*g.parts()[0].actionSpeed/r.pull);
          if(old<r.windup&&s.power>=r.windup)audio.emit('soulLatch');
          a.action=.68;a.motion='charge';
        }else if(s.power>=r.windup){
          s.beatPhase='fly';s.swing=dt;s.stamp=s.elapsed-dt;audio.emit('drumPull');
        }else if(s.power>0){
          s.power=0;g.notice(0,'금빛까지 꾹!',[a.x,280],false);
        }
        s.mallet=462-134*s.power;
      }else{
        s.swing=(s.elapsed-s.stamp)*r.tempo[s.round];
        const f=Math.min(1,s.swing/s.travel);
        s.mallet=462-134*s.power+(156+134*s.power)*f;
        if(s.swing>=s.travel-.49&&s.swing-dt*r.tempo[s.round]<s.travel-.49)audio.emit('beatCue');
        if(s.swing>s.travel+r.window){
          s.beatPhase='pull';s.power=0;s.mallet=462;s.swing=0;
          g.notice(1,'초록 원에서 쿵!',[618,316],false);audio.emit('forgeMiss');
        }
      }
      if(q.action&&s.hit<=0&&!s.wrong){
        b.motion='strike';s.hit=1;
        if(ready()){
          s.echo=true;s.onBeat=Math.abs(s.swing-s.travel)<.105;audio.emit('drumBeat');g.score([618,305]);
        }else{audio.emit('forgeMiss');s.wrong=r.miss;if(s.beatPhase==='fly')g.notice(1,'조금만 더 기다려요!',[664,316],false);}
      }
    }
    function prompts(){
      return [s.beatPhase==='fly'?wait(0,'SPACE','북채 날아간다!'):s.power>=r.windup?{...act(0,'지금 놓기!'),release:true}:act(0,'북채 당기기',true),
        ready()&&!s.wrong?act(1,'지금 쿵!'):wait(1,'ENTER',s.beatPhase==='fly'?'초록 원에서 쿵':'북채 기다리기')];
    }
    function auto(mode,mem,after){
      return [{hold:s.beatPhase==='pull'&&!after('take',s.power>=1,.34)},{tap:mode==='win'&&after('beat',ready(),.23)}];
    }
    return {rule:'쿵! 유령 깨우기',verb:'자석으로 북채를 당겼다 놓아요. 초록 원에 닿을 때 2P가 쿵!',
      step,prompts,auto,nextRound:layout,detail:()=>'기상 '+s.complete+'/'+s.needed,
      tools:()=>[tool('hold',s.power>0,s.power),tool('tap',s.hit>0,s.hit)]};
  }

  function duckParade(g){
    const {state:s,random,audio}=g,r=carnival.duckParade;
    const [a,b]=s.actors=[g.actor(226,395,0),g.actor(226,225,1)];
    const start=random()<.5?1:-1;
    function layout(){
      const dir=s.dir?-s.dir:start;
      const from=480-dir*245;
      a.x=b.x=from;
      Object.assign(s,{goal:480+dir*(200+random()*48),home:from,open:false,dry:false,soaked:0,
        checkpoint:from,slip:0,whistle:0,safeTime:0,dir,unfurl:0,wind:0,started:s.elapsed});
    }
    layout();
    const close=()=>Math.abs(s.goal-a.x)<=r.reach;
    function step(dt,[p,q],paused){
      if(paused)return;
      const [m,w]=g.parts();
      s.slip=Math.max(0,s.slip-dt);
      s.whistle=Math.max(0,s.whistle-dt*3);
      s.wind=q.held?r.wind[s.round]*Math.sin((s.elapsed-s.started)*r.gust[s.round]):0;
      axis(b,q.x,r.shade*w.speedScale,dt);
      b.x=clamp(b.x+s.wind*dt,172,788);
      s.unfurl=clamp(s.unfurl+dt*(q.held?5:-6),0,1);
      if(!s.slip)axis(a,p.x,r.walk*m.speedScale,dt);
      if(q.held&&!s.open)audio.emit('formUmbrella');
      s.open=!!q.held;
      if(s.open){b.motion='guard';b.action=.68;}
      s.dry=s.open&&Math.abs(a.x-b.x)<=r.radius;
      if(s.dry){
        s.soaked=0;s.safeTime+=dt;s.checkpoint=a.x;
      }else{
        s.safeTime=0;
        if(Math.abs(a.x-s.home)>50&&!s.slip)s.soaked+=dt;
        if(s.soaked>=r.soak){
          a.x=s.checkpoint;s.soaked=0;s.slip=r.slip;a.motion='hurt';
          g.notice(0,'비 온다! 우산 안으로',[a.x,384],false);audio.emit('cartHit');
        }
      }
      if(p.action||p.held&&close()&&s.dry){
        a.motion='strike';a.action=1;s.whistle=1;
        if(close()&&s.dry&&s.safeTime>=r.dry){
          audio.emit('duck');g.score([s.goal,365]);
        }else if(p.action)g.notice(0,!close()?'오리에게 더 가까이!':'같이 우산 아래로',[a.x,408],false);
      }
    }
    function prompts(){
      const delta=b.x-a.x;
      return [!s.dry?Math.abs(delta)>r.radius?horizontal(0,a.x,b.x,'우산 안으로',395):wait(0,'SPACE','우산 기다리기',[a.x,395]):
          !close()?horizontal(0,a.x,s.goal,'오리 앞으로',395):act(0,'오리 부르기!',true),
        !s.open?act(1,'우산 펴기',true):
          Math.abs(delta)>r.radius*.8?{...horizontal(1,b.x,a.x,'짝을 덮어요',225),key:(delta>0?'←':'→')+' + ENTER',hold:true}:
          close()?act(1,'비 막아 주기',true):
          {...horizontal(1,b.x,s.goal,'나란히 이동',225),key:(s.goal>b.x?'→':'←')+' + ENTER',hold:true}];
    }
    function auto(mode,mem,after){
      const go=after('open',s.open,.58)&&mode==='win';
      return [{x:go&&s.dir*(a.x-b.x)<40?aimX(a.x,s.goal):0,hold:go&&after('whistle',close(),.28)},
        {hold:mode==='win',x:go&&s.dir*(b.x-a.x)<40?aimX(b.x,s.goal):0}];
    }
    return {rule:'우산 속 오리 행진',verb:'2P가 우산을 펼치고 둘이 같은 방향으로 가요. 오리 옆에서 1P가 불러요!',
      step,prompts,auto,nextRound:layout,detail:()=>'오리 '+s.complete+'/'+s.needed,
      tools:()=>[tool('hold',s.whistle>0,s.whistle),tool('hold',s.open)]};
  }

  function cakeFlight(g){
    const {state:s,random,audio}=g,r=carnival.cakeFlight;
    const [a,b]=s.actors=[g.actor(240,392,0),g.actor(240,209,1)];
    const start=random()<.5?1:-1;
    function reset(){
      Object.assign(s,{bake:0,air:0,fly:false,glide:false,cakeX:a.x,cakeY:329,landed:false,flipped:0,lift:0,reflipped:false,openTime:0});
      b.x=a.x;
    }
    function layout(){
      const dir=s.dir?-s.dir:start;
      a.x=480-dir*215;s.goal=480+dir*(148+random()*94);s.dir=dir;reset();
    }
    layout();
    const lined=()=>Math.abs(s.cakeX-s.goal)<=r.radius;
    function step(dt,[p,q],paused){
      if(paused)return;
      s.flipped=Math.max(0,s.flipped-dt*2.6);a.action=s.flipped;a.motion=s.flipped?'strike':'idle';
      if(!s.fly){
        const prev=s.bake;
        s.bake+=dt*g.parts()[0].actionSpeed*r.heat[s.round];
        if(prev<r.ready&&s.bake>=r.ready)audio.emit('soulLatch');
        if(s.bake>r.bake){
          g.notice(0,'타 버렸어! 다시 한 장',[a.x,320],false);audio.emit('forgeMiss');reset();return;
        }
        if(!p.action)return;
        if(s.bake<r.ready){s.bake=0;g.notice(0,'금빛에 뒤집기',[a.x,335],false);return;}
        s.fly=true;s.flipped=1;audio.emit('flipCake');
      }
      // A late flip is an optional rescue. The pan adds hang time, but cannot steer the cake.
      if(p.action&&s.air>=r.rescue&&!s.reflipped&&!lined()){
        s.lift=r.lift;s.flipped=1;s.reflipped=true;audio.emit('flipCake');
      }
      if(q.held&&!s.glide)audio.emit('formUmbrella');
      s.glide=!!q.held;
      if(s.glide)s.openTime+=dt;
      const flight=r.flight+(s.bake>=1.2&&s.bake<=2.1?.25:0);
      if(s.lift>0)s.lift=Math.max(0,s.lift-dt);
      else s.air=Math.min(1,s.air+dt*(s.glide?r.glide:1)/flight);
      axis(b,q.x,r.wind*g.parts()[1].speedScale,dt);
      if(s.glide&&!lined())b.x=clamp(b.x+r.drift[s.round]*Math.sin(s.air*10)*dt,172,788);
      if(s.glide){b.motion='guard';b.action=.68;}
      s.cakeX=b.x;s.cakeY=329+35*s.air;
      if(s.air>=1){
        if(lined()&&s.openTime>=r.cushion){s.landed=true;audio.emit('rhythmHit');g.score([s.goal,364]);}
        else{g.notice(1,s.openTime<r.cushion?'우산을 펴야 안 깨져요!':'접시 위에서 멈춰요!',[s.cakeX,364],false);audio.emit('forgeMiss');reset();}
      }
    }
    function prompts(){
      return [s.fly?s.air>=r.rescue&&!s.reflipped&&!lined()?act(0,'한 번 더 띄우기!'):wait(0,'SPACE',s.lift>0?'한 번 더!':'착지 응원!'):
          s.bake<r.ready?wait(0,'SPACE','금빛을 기다려요'):act(0,'뒤집기!'),
        !s.fly?wait(1,'ENTER','뜨면 우산 펴기',null,true):lined()?s.openTime<r.cushion?act(1,'우산 펴기!',true):{...act(1,'멈추고 착지'),release:true}:
          {...horizontal(1,b.x,s.goal,'접시로 이동',227),key:(s.goal>b.x?'→':'←')+' + ENTER',hold:true}];
    }
    function auto(mode){
      return [{tap:!s.fly&&s.bake>=1.23},{hold:s.fly&&!lined(),x:s.fly&&mode==='win'?aimX(b.x,s.goal):0}];
    }
    return {rule:'날아라 팬케이크',verb:'1P가 금빛 팬케이크를 띄우면 2P가 우산으로 천천히 날아가 접시에 내려요.',
      step,prompts,auto,nextRound:layout,detail:()=>'한 접시 '+s.complete+'/'+s.needed,
      tools:()=>[tool('tap',s.flipped>0,s.flipped),tool('hold',s.glide)]};
  }

  const factories={magnetCrane,ghostDrum,duckParade,cakeFlight,barrelBlast,lanternLabyrinth,shieldVolley,ghostTether,steamSluice,sledGale};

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
    const duration=Number(options?.duration)>0?Number(options.duration):durationFor(branchId,boss);
    const ownClock=!boss||ownAudio;
    const random=seeded(seed), audio=options?.audio??soundFeed();
    let parts=partsFor(forms);
    const freeze=boss?null:root.HellRunawayCart?.timeFreeze?.(parts.map(p=>p.timeFreeze),{auto:15})??null;
    const credit=boss&&Number.isInteger(options?.initialComplete)?clamp(options.initialComplete,0,needed-1):0;
    const state={branchId,complete:credit,needed,round:credit,wave:0,elapsed:0,frozen:0,timeLeft:duration,flash:0,done:null,lost:false,
      scoredAt:null,scorePoint:null,timeFreeze:freeze?.view()??null,mutations:parts.map(p=>p.mutation),
      feedback:[null,null],actors:[]};
    const tuning=TUNING[branchId], sequence=boss&&needed===2?tuning?.bossWaves:tuning?.waves;
    const waves=()=>sequence?sequence[state.round]+Number(boss&&!!options.endless):1;
    const g={state,forms,random,audio,parts:()=>parts,
      actor:(x,y,i)=>({x,y,moving:false,action:0,motion:'idle',facing:[i?-1:1,-.6]}),
      notice(i,label,point,good=true){state.feedback[i]={label,point:point.slice(),good,at:state.elapsed};},
      score(point){
        if(state.done!==null||state.flash>0)return;
        state.scoredAt=state.elapsed;state.scorePoint=point.slice();
        pilot.since={};
        if(++state.wave<waves()){
          state.flash=.38;
          g.notice(0,`${state.wave}/${waves()} · 한 번 더!`,point);
          audio.emit('soulLatch');
          return;
        }
        state.wave=0;
        state.complete++;state.round=Math.min(2,needed-1,state.complete);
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
      const detail=game.detail()+(waves()>1&&state.done===null?` · 연속 ${state.wave}/${waves()}`:'');
      return {branchId,mode:0,needed,state,forms:forms.slice(),mission:{rule:game.rule,tip:game.verb,detail},
        prompts:list,prompt:list.find(p=>p?.ready)??list.find(Boolean)??null,
        toolRequests:list.map(p=>p?.ready?(p.hold?'hold':'tap'):null),tools:tools(),
        timeFreeze:state.timeFreeze,sfxEvents:audio.events,arena};
    }
    const cue=p=>p?(p.key?p.key+(p.hold?' 꾹 · ':p.mash?' ':' · '):'')+p.label:'';

    return {
      branchId,name:info.routeName+' · '+info.title,rule:game.rule,get verb(){return game.verb;},duration,
      get briefRoles(){return info.rolesFor(forms).map(inputCue);},
      get sword(){return this.briefRoles[0];},
      get wand(){return this.briefRoles[1];},
      progress:()=>clamp(state.complete/needed,0,1),
      view,
      setForms(next){
        if(!Array.isArray(next))return;
        const before=forms.map(f=>f.id);
        forms.splice(0,2,...normalize(next,before));
        parts=partsFor(forms);
        forms.forEach((f,i)=>{if(f.id!==before[i]){game.reform?.(i);delete state.actors[i].firedAt;}});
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
        if(ownClock)dt=Math.min(dt,state.timeLeft);
        let held=0;
        if(freeze){
          freeze.grant(parts.map(p=>p.timeFreeze));
          const step=freeze.step(dt,{requests:inputs.map(p=>p.freeze),timeLeft:state.timeLeft});
          if(step.started!==null)audio.emit('spell');
          held=step.held;
          state.frozen+=held;
          state.timeFreeze=freeze.view();
        }
        if(ownClock)state.timeLeft=Math.max(0,state.timeLeft-(dt-held));
        state.elapsed+=dt;
        inputs.forEach((p,i)=>{if(p.action)state.actors[i].firedAt=state.elapsed;});
        if(state.flash>0){
          state.flash=Math.max(0,state.flash-dt);
          game.step(dt,inputs,true);
          if(!state.flash&&state.done===null)game.nextRound();
        }else game.step(dt,inputs,false);
        if(state.done!==null)return state.elapsed-state.done>=finale?'win':undefined;
        if(ownClock&&!state.timeLeft){state.lost=true;audio.emit('lose');return 'lose';}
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

  root.HellBranchGames=Object.freeze({get LIST(){return LIST;},get SUCCESS_LIST(){return SUCCESS_LIST;},
    registerSuccess,registerExpansion,pickSuccess,carnival,durationFor,pick,get,create,requiredForms,matchForms});
})();
