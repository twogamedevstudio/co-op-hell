/* Four miniature mechanical theatres. World distances are in stage units. */
(() => {
  'use strict';
  const PI=Math.PI,TAU=PI*2;
  const gold='#ffd776',ivory='#fff0ca',brass='#be945c',wood='#905447',darkWood='#533a46',steel='#748494',iron='#434553';
  const orange='#ffa36c',mint='#8be6cf',wine='#b74f62',deep='#39445e',teal='#508d90';
  const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
  const mix=(a,b,t)=>a+(b-a)*t;
  const pair=()=>({p1:{},p2:{}});
  const on=i=>i.held||i.action;
  const sign=s=>s<0?-1:1;
  const side=s=>s<0?'왼쪽':'오른쪽';
  function players(s,h){s.a=h.actor(265,335);s.b=h.actor(695,335);}
  function quad(f,p,c){f.v.ink.mesh(p,[[0,1,2,3]],c);}
  function flag(f,x,y,z,color,w=.48){
    f.line([x,y-.5,z],[x,y+.31,z],.027,brass);
    const flap=.1*Math.sin(f.s.clock*3.7+x);
    f.v.ink.mesh([[x,y+.28,z],[x+w,y+.20,z+flap],[x+w*.69,y+.08,z+flap*.75],[x+w,y-.03,z+flap],[x,y,z]],[[0,1,2],[0,2,4],[2,3,4]],color);
  }
  function light(f,p,r,color){f.v.ball(...p,r,r*.49,r,color);}
  function anchor(f,x,y,z,size){
    f.ring([x,y+.32*size,z],.085*size,brass,'xy',.028*size);
    f.line([x,y+.26*size,z],[x,y-.17*size,z],.047*size,steel);
    f.line([x-.16*size,y+.15*size,z],[x+.16*size,y+.15*size,z],.039*size,brass);
    for(const side of [-1,1]){
      f.line([x,y-.20*size,z],[x+side*.23*size,y-.06*size,z],.056*size,steel);
      f.v.ink.mesh([[x+side*.13*size,y-.08*size,z+.01],[x+side*.27*size,y+.13*size,z+.01],[x+side*.28*size,y-.10*size,z+.01]],[[0,1,2]],ivory);
    }
  }
  function dockX(s){return s.first*(s.n?-1:1)*(1.93+.25*Math.sin(s.clock*1.65+s.offset));}
  function shore(s){return Math.abs(s.x-dockX(s))<.68+s.magic*.05;}
  function chuteDeck(f,x,active){
    const s=f.s,z=-.02;
    f.v.ink.tube([x,.03,z],[x,.41,z],.59,.91,darkWood,8);
    f.v.ink.tube([x,.41,z],[x,.53,z],.94,.94,brass,8);
    for(let j=0;j<6;j++){const xx=(j-2.5)*.27;
      f.box([x+xx,.57,z],.257,.09,1.76-.16*Math.abs(j-2.5),j%2?'#936c58':'#a77b5c');}
    f.ring([x,.68,z],.43,active?gold:'#866b58','xz',active?.067:.034);
    const h=active?.18+.08*Math.sin(s.clock*4):.07;
    for(const dir of [-1,1]){f.line([x+dir*.70,.57,-.47],[x+dir*.70,.87,-.47],.043,brass);light(f,[x+dir*.70,.91,-.47],h,active?gold:wood);}
    flag(f,x+.62,1.12,-.62,active?gold:teal,.35);
  }
  function canopy(f,x,y,tilt){
    const ribs=12;
    for(let k=0;k<ribs;k++){
      const point=(n,t)=>{const a=TAU*(n%ribs)/ribs,r=Math.sin(t*PI*.49);
        return [x+Math.cos(a)*r*1.37,y+.75*Math.cos(t*PI*.5)+tilt*Math.cos(a)*r,.15+Math.sin(a)*r*.68];};
      for(let j=0;j<3;j++)quad(f,[point(k,j/3),point(k+1,j/3),point(k+1,(j+1)/3),point(k,(j+1)/3)],k%2?'#e6b277':'#b94761');
      const a=point(k,1),b=point(k+1,1);f.line(a,b,.026,ivory);
      if(k%2===0)f.line(a,[x+.37*Math.sign(a[0]-x),y-1,.16+.16*Math.sign(a[2]-.15)],.015,'#e5cea3');
    }
    f.v.ink.tube([x,y-1.26,.16],[x,y-.97,.16],.48,.64,wood,8);
    f.v.ink.tube([x,y-1.02,.16],[x,y-.97,.16],.65,.65,brass,8);
    f.orb([x,y+.77,.15],.075,brass);
  }
  const parachute={
    id:'parachute',name:'구름 부두',view:'부두 횡단면',layout:'side',verb:'고리에 닻을 내려!',
    sword:'낙하산이 금빛 고리 위에 오면 스페이스',wand:'← →로 바람을 불어 낙하산 조종',duration:8.5,
    theme:'bridge',camera:{eye:[.28,3.45,11.4],target:[0,1.96,.05],fov:36},poses:['guard','channel'],trophy:'satchel',
    intro:['구름 부두에 닻을!','지팡이가 낙하산을 금빛 부두로 밀면 검이 닻을 내린다.'],
    fusion:{family:'brew',label:'구름 닻'},variant:s=>s.first,
    hint:s=>side(dockX(s))+' 부두의 고리 위로 바람을 불자. 고리가 금빛으로 겹치면 검이 닻을 내린다.',
    cues:s=>[s.phase==='land'?'정박!':shore(s)?'SPACE · 닻 내리기':'금빛 부두 위에서 SPACE',s.phase==='land'?'다음 부두 확인':shore(s)?'방향키 떼기':(s.x<dockX(s)?'→':'←')+' 꾹 · 바람 불기'],
    init(s,h){players(s,h);s.first=h.rand(0,1)<.5?-1:1;s.offset=h.rand(0,TAU);s.phase='fly';s.n=0;s.x=0;s.vx=0;s.age=0;s.slip=0;s.lock=0;},
    tick(s,i,dt,h){
      s.age+=dt;s.slip=Math.max(0,s.slip-dt);
      if(s.phase==='land'){
        if(s.age<.62)return;
        if(++s.n===2)return 'win';
        s.phase='fly';s.age=0;s.vx=0;return;
      }
      const gap=Math.abs(dockX(s)-s.x),wind=i.p2.x||0;
      // Shelter near the dock gives the crew time to see the two rings overlap.
      const approach=1.75+2.8*clamp((gap-.58)/1.35,0,1);
      s.vx+=(wind*(approach+.12*s.magic)-s.vx)*(1-Math.exp(-dt*(wind?9:17)));
      s.x=clamp(s.x+s.vx*dt,-3.32,3.32);
      if(i.p1.action&&s.slip<=0){
        if(shore(s)){s.phase='land';s.age=0;s.lock=dockX(s);h.note(s.n?2:1);}
        else{s.slip=.30;h.note(0);}
      }
    },
    progress:s=>(s.n+(s.phase==='land'?.9:shore(s)?.3:0))/2,
    settled:s=>s.phase==='land'&&s.n===1,
    tutorial(s){const i=pair();if(s.phase==='fly'){const e=dockX(s)-s.x;i.p2.x=Math.abs(e)>.17?sign(e):0;i.p1.action=shore(s)&&Math.abs(e)<.32&&s.age>.56;}return i;},
    draw(f){
      const s=f.s,land=s.phase==='land',lock=s.lock,d=land?lock:dockX(s);
      const x=land?mix(s.x,lock,clamp(s.age*4,0,1)):s.x;
      const top=3.37+.085*Math.sin(s.clock*2.2)-.22*(land?Math.sin(PI*clamp(s.age/.65,0,1)):0);
      for(let k=0;k<8;k++){
        const cx=((k*2.17+s.clock*.24)%14)-7,cy=.48+(k%3)*.55;
        f.v.ball(cx,cy,-2.65,.55+(k%2)*.19,.13,.29,'#9eb8b9');
        f.v.ball(cx+.29,cy+.04,-2.64,.28,.17,.20,'#c6d2c6');
      }
      chuteDeck(f,d,true);chuteDeck(f,-d,false);
      const near=shore(s)||land,drop=land?clamp(s.age*3,0,1):s.slip>0?Math.sin(PI*s.slip/.30)*.42:0;
      const tipY=mix(top-1.53,.76,drop),sway=land?0:.10*Math.sin(s.clock*3);
      f.dashes([x,.69,.18],[x,top-1.5,.18],7,near?gold:steel,.025);
      f.ring([x,.695,.18],.27,near?gold:mint,'xz',.029);
      if(drop>.02)f.line([x,top-1.22,.2],[x+sway,tipY+.26,.2],.028,ivory);
      anchor(f,x+sway,tipY,.2,.86);canopy(f,x,top,-s.vx*.025);
      f.hero(0,[x-.35,top-1.12,.38],1.27,{rz:.12});f.hero(1,[x+.37,top-1.12,.36],1.23,{rz:-.10-s.vx*.025});
      if(Math.abs(s.vx)>.4){
        for(let j=0;j<4;j++){const q=(s.clock*1.72+j*.26)%1,bx=x-sign(s.vx)*(1.45-.60*q),by=top-.5+j*.13;
          f.line([bx-sign(s.vx)*.32,by-.06,.34],[bx,by,.34],.019,mint);}
      }
    }
  };

  function stepX(s,n){return s.direction*(-2.55+n*1.12+(n>=2?s.gap:0));}
  function plank(f,x,y,goal,lit){
    f.v.ink.tube([x,.05,-.02],[x,y-.07,-.02],.29,.41,'#523e56',7);
    f.box([x,y-.08,-.02],.84,.18,.91,wood);f.box([x,y+.025,-.02],.90,.06,.95,lit?brass:'#a98878');
    if(goal){f.ring([x,y+.075,-.02],.26,goal,'xz',.049);light(f,[x,y+.078,-.02],.107,goal);}
  }
  function stepY(s,n){return .44+(n===2||n===3?s.hump:n===4?.10:0);}
  function boot(f,p,direction,color){
    f.v.ball(p[0]+direction*.065,p[1]+.072,p[2],.23,.108,.14,color);
    f.box([p[0]+direction*.06,p[1]-.009,p[2]],.415,.05,.26,brass);
  }
  const marionette={
    id:'marionette',name:'꼭두각시 외줄극장',view:'인형극 횡단면',layout:'side',verb:'한 발씩 건너!',
    sword:'주황 발은 스페이스로 딛고 버티기',wand:'민트 발은 ENTER로 딛고 버티기',duration:8,
    theme:'stage',camera:{eye:[.1,3.18,11.6],target:[0,1.51,.0],fov:34},poses:['guard','channel'],trophy:'ghost',
    intro:['왼발, 오른발, 놓치지 마!','한 명이 발을 꾹 고정하면 다른 한 명이 빛나는 발판으로 내딛는다.'],
    fusion:{family:'bells',label:'인형 발판'},variant:s=>s.first*2+Number(s.direction>0),
    hint:s=>s.turn?'검은 스페이스를 꾹 누른다. 지팡이는 잡고 있던 ENTER를 뗐다 눌러 민트 발을 옮긴다.':'지팡이는 ENTER를 꾹 누른다. 검은 잡고 있던 스페이스를 뗐다 눌러 주황 발을 옮긴다.',
    cues:s=>[0,1].map(j=>{
      const button=j?'ENTER':'SPACE';
      if(j!==s.turn)return button+' 꾹 · 발 고정';
      if(s.phase==='step')return '발판으로 이동 중';
      if(s.pendingStep>0)return '반대 발이 받치면 출발';
      return button+(s.held[j]?' 뗐다 누르기':' · 한 발 내딛기');
    }),
    init(s,h){players(s,h);s.first=h.rand(0,1)<.5?0:1;s.direction=h.rand(0,1)<.5?-1:1;s.gap=h.rand(.02,.38);s.hump=h.rand(.19,.42);
      s.n=0;s.turn=s.first;s.phase='stance';s.age=0;s.feet=[-1,-1];s.feet[1-s.first]=0;s.held=[false,false];s.from=0;s.to=0;s.pendingStep=0;},
    tick(s,i,dt,h){
      s.age+=dt;s.held=[!!on(i.p1),!!on(i.p2)];
      if(s.phase==='step'){
        if(s.age>=.43){s.feet[s.turn]=s.to;s.n++;s.turn=1-s.turn;s.phase='stance';s.age=0;if(s.n===4)return 'win';}
        return;
      }
      const active=s.turn?i.p2:i.p1;
      s.pendingStep=active.action?.32:Math.max(0,s.pendingStep-dt);
      if(s.pendingStep>0&&s.held[1-s.turn]){s.from=s.feet[s.turn];s.to=s.n+1;s.phase='step';s.age=0;s.pendingStep=0;h.note((s.n+1)%3);}
    },
    progress:s=>(s.n+(s.phase==='step'?Math.min(1,s.age/.43):0))/4,
    settled:s=>s.phase==='step'&&s.n===3,
    tutorial(s){const i=pair(),a=s.turn?i.p2:i.p1,b=s.turn?i.p1:i.p2;
      b.held=true;if(s.phase==='stance'&&s.age>.33){a.action=true;a.held=true;}return i;},
    draw(f){
      const s=f.s,feet=[],colors=[orange,mint],dir=s.direction;
      const legPos=n=>{const j=Math.max(0,n);return [stepX(s,j)+(n<0?-.35*dir:0),stepY(s,j)+.13];};
      for(const x of [-3.92,3.92]){
        f.line([x,.06,-.78],[x,3.52,-.78],.12,wood);
        for(let j=0;j<4;j++)f.v.ball(x+(j-1.5)*.13,2.45,-.83+.05*Math.cos(j),.13,1.05,.20,j%2?'#994958':'#6b374c');
        f.v.ink.tube([x,3.44,-.73],[x,3.62,-.73],.22,.12,brass,8);
      }
      f.line([-3.95,3.51,-.77],[3.95,3.51,-.77],.078,brass);
      for(let j=0;j<9;j++){const cx=(j-4)*.82;f.v.ink.mesh([[cx-.28,3.49,-.71],[cx+.27,3.49,-.71],[cx,3.15,-.69]],[[0,1,2]],j%2?wine:brass);}
      f.box([0,.12,.00],7.64,.21,1.14,'#373346');
      for(let n=0;n<=4;n++)plank(f,stepX(s,n),stepY(s,n),n===s.n+1?colors[s.turn]:null,n<=s.n);
      for(let j=0;j<2;j++){
        const p=legPos(s.feet[j]);
        if(s.phase==='step'&&s.turn===j){const a=legPos(s.from),b=legPos(s.to),t=clamp(s.age/.43,0,1);p[0]=mix(a[0],b[0],t);p[1]=mix(a[1],b[1],t)+.62*Math.sin(PI*t);}
        feet.push([p[0],p[1],j===0?.12:-.13]);
      }
      const mid=(feet[0][0]+feet[1][0])/2,base=(feet[0][1]+feet[1][1])/2+1.03;
      const shoulder=[mid,base+.21,0];
      f.v.ink.tube([mid,base-.18,0],[mid,base+.29,0],.19,.28,'#a84955',9);
      f.v.ink.tube([mid,base-.19,0],[mid,base-.10,0],.205,.215,brass,9);
      f.v.ball(mid,base+.56,0,.26,.27,.25,'#b99469');
      f.v.ink.tube([mid,base+.69,0],[mid,base+.97,0],.29,.018,wine,9);
      f.orb([mid,base+.98,0],.066,gold);
      for(const sign of [-1,1]){f.orb([mid+.093*sign,base+.58,.216],.029,deep);}
      f.line([mid-.055,base+.46,.223],[mid+.055,base+.46,.221],.015,wood);
      for(let j=0;j<2;j++){
        const p=feet[j],hip=[mid+(j?.105:-.105),base-.14,j?-.10:.11];
        const knee=[mix(hip[0],p[0],.55)+dir*.14,mix(hip[1],p[1],.55)+.11,p[2]];
        f.line(hip,knee,.096,colors[j]);f.orb(knee,.10,brass);f.line(knee,p,.073,wood);
        boot(f,p,dir,colors[j]);
        const hand=[mid+(j?.41:-.41),base+.03+.10*Math.sin(s.clock*3+j),.10];
        f.line(shoulder,hand,.066,wood);f.orb(hand,.084,colors[j]);
        const hx=j?3.24:-3.24,hy=2.22+(s.held[j]?.14:0),plug=[hx+(j?-.21:.21),hy,.11];
        const attach=[p[0],p[1]+.17,p[2]];
        if(s.held[j])f.line(plug,attach,.019,colors[j]);else{
          const kink=[(plug[0]+attach[0])/2,(plug[1]+attach[1])/2-.14,j?.12:.20];f.line(plug,kink,.014,brass);f.line(kink,attach,.014,brass);
        }
        f.hero(j,[hx,.29,.61],1.69,{rz:j?-.13:.13});
      }
      if(s.phase==='stance'){
        const end=legPos(s.n+1),p=feet[s.turn];for(let j=1;j<8;j++){
          const t=j/8;f.orb([mix(p[0],end[0],t),mix(p[1],end[1],t)+.58*Math.sin(PI*t),.28],.041,colors[s.turn]);}
      }
    }
  };

  const foodNames=['버섯','파프리카'];
  function ingredient(f,kind,x,y,z,size,cooked=false){
    f.v.ink.group({x,y,z,sx:size,sy:size,sz:size},()=>{
      if(kind===0){
        f.v.ink.tube([0,-.23,0],[0,.07,0],.12,.09,cooked?'#bc9167':'#f2d5a3',8);
        f.v.ink.tube([0,.07,0],[0,.14,0],.28,.27,cooked?'#aa6951':wine,11);
        f.v.ball(0,.15,0,.275,.137,.26,cooked?'#bf774f':'#d75f65');
        for(const [x,z] of [[.10,.15],[-.13,.08],[.04,-.13]])f.v.ball(x,.259,z,.048,.020,.045,ivory);
      }else{
        for(let j=0;j<5;j++){const a=TAU*j/5;f.v.ball(Math.cos(a)*.109,-.03,Math.sin(a)*.10,.146,.211,.145,cooked?'#c98747':'#d5a141');}
        f.line([0,.14,0],[.06,.28,0],.038,'#65936a');
      }
    });
  }
  const needle=-1.58;
  function beltPieces(s){
    const advance=s.belt*1.95,spacing=1.29;
    return Array.from({length:5},(_,i)=>{
      const step=Math.floor(advance/spacing);
      return {token:i-step,kind:(i+step+s.feed)%2,x:needle+.29+((advance%spacing)+(i-2)*spacing)};
    });
  }
  function inNeedle(s){return beltPieces(s).find(b=>!s.picked.includes(b.token)&&b.kind===s.order[s.n]&&Math.abs(b.x-needle)<.48+s.power*.035);}
  const skewer={
    id:'skewer',name:'도깨비 숯불집',view:'석쇠 앞 작업대',layout:'quarter',verb:'꿰고 뒤집어!',
    sword:'주문 재료가 꼬챙이 홈에 오면 스페이스',wand:'한 면이 금빛으로 익을 때마다 ENTER',duration:9,
    theme:'banquet',camera:{eye:[-1.8,5.85,10.45],target:[0,1.18,.05],fov:35},poses:['slash','cast'],trophy:'pumpkin',
    intro:['꼬치 하나, 앞뒤로 노릇!','검이 주문대로 꿰면 지팡이가 꼬치를 돌려 양면을 굽는다.'],
    fusion:{family:'forge',label:'꼬치 석쇠'},variant:s=>s.order[0],
    hint:s=>s.phase==='thread'?'주문판에 나온 '+foodNames[s.order[s.n]]+'이 금빛 홈을 지날 때 스페이스를 누른다.':'재료 아래의 불꽃이 금빛으로 바뀐 뒤 ENTER를 누른다. 앞뒤 한 번씩 굽는다.',
    cues:s=>[s.phase==='thread'?foodNames[s.order[s.n]]+' · 금빛 홈에서 SPACE':'주문 완성 기다리기',s.phase==='thread'?'꼬치가 올라오면 굽기':s.heat>=.5?'ENTER · 반 바퀴 뒤집기':'금빛이 될 때까지 굽기'],
    init(s,h){players(s,h);const first=h.rand(0,1)<.5?0:1;s.order=[first,1-first];s.feed=h.rand(0,1)<.5?0:1;s.belt=h.rand(0,.45);s.n=0;s.picked=[];s.faces=0;s.phase='thread';s.heat=0;s.cool=0;s.turn=0;s.age=0;},
    tick(s,i,dt,h){
      s.age+=dt;s.cool=Math.max(0,s.cool-dt);s.turn=Math.max(0,s.turn-dt);
      if(s.phase==='serve'){if(s.age>.42)return 'win';return;}
      if(s.phase==='thread'){
        s.belt+=dt;
        if(i.p1.action&&!s.cool){
          const piece=inNeedle(s);
          if(piece){
            s.picked.push(piece.token);h.note(s.n);s.n++;s.cool=.33;
            if(s.n===2){s.phase='roast';s.age=0;}
          }else{s.cool=.20;}
        }
        return;
      }
      if(s.turn===0)s.heat=Math.min(.85,s.heat+dt*(.81+s.magic*.05));
      if(i.p2.action&&s.heat>=.50){s.faces++;s.turn=.30;s.heat=0;h.note(s.faces);
        if(s.faces===2){s.phase='serve';s.age=0;}
      }
    },
    progress:s=>(s.n+s.faces)/4,
    settled:s=>s.phase==='serve',
    tutorial(s){const i=pair();if(s.phase==='thread')i.p1.action=s.age>.38&&!s.cool&&!!inNeedle(s);else i.p2.action=s.heat>=.59;return i;},
    draw(f){
      const s=f.s,roast=s.phase!=='thread',raise=roast?clamp(s.age*2.7,0,1):0;
      for(const x of [-3.54,.32])for(const z of [-.21,.85]){f.line([x,.05,z],[x,.88,z],.086,wood);f.orb([x,.19,z],.10,brass);}
      f.box([-1.64,.79,.31],4.19,.23,1.21,iron);
      for(const z of [-.30,.92])f.line([-3.75,.95,z],[.44,.95,z],.037,brass);
      for(let j=0;j<16;j++){const x=-3.69+((j*.27+s.belt*1.95)%4.08);f.box([x,.935,.30],.234,.06,1.05,j%2?'#806660':'#8c7063');}
      for(const b of beltPieces(s))if(b.x>-3.70&&b.x<.38&&!s.picked.includes(b.token))ingredient(f,b.kind,b.x,1.23,.32,.96);
      const waiting=!roast&&inNeedle(s);
      if(waiting)f.ring([waiting.x,1.00,.32],.31,gold,'xz',.032);
      for(const off of [-.48,.48])f.box([needle+off,.99,.30],.065,.095,1.18,gold);
      const grill=1.89;
      for(const x of [grill-.91,grill+.91])for(const z of [-.37,.64])f.line([x,.06,z],[x,.70,z],.081,steel);
      f.v.ink.tube([grill,.40,.12],[grill,.92,.12],.67,1.1,iron,12);
      for(let j=0;j<10;j++){let a=j*2.4,r=.26+.15*(j%3);f.v.ball(grill+r*Math.cos(a),.91,r*Math.sin(a)+.12,.17,.084,.133,j%3?'#bd5941':'#ffad64');}
      for(let j=-4;j<=4;j++)f.line([grill+j*.2,.965,-.55],[grill+j*.2,.965,.79],.026,steel);
      for(const x of [grill-1.04,grill+1.04]){f.line([x,.70,.12],[x,1.49,.12],.05,brass);f.ring([x,1.47,.12],.10,brass,'yz',.037);}
      const rodX=roast?mix(needle,grill,raise):needle;
      const rodY=roast?1.48+Math.sin(PI*raise)*.8:1.735;
      f.line([rodX-1.31,rodY,.12],[rodX+1.13,rodY,.12],.031,ivory);
      f.line([rodX-1.38,rodY,.12],[rodX-.98,rodY,.12],.084,darkWood);
      for(let j=0;j<s.n;j++)ingredient(f,s.order[j],rodX-.29+.54*j,rodY+.03,.13,1.12,s.faces>0);
      const crank=roast?PI*(s.faces-(s.turn/.30)):0;
      f.line([rodX+1.13,rodY,.12],[rodX+1.13,rodY+.27*Math.cos(crank),.12+.27*Math.sin(crank)],.04,brass);
      if(roast){
        for(let j=0;j<7;j++){
          const u=(s.clock*1.17+j*.193)%1;
          f.v.ball(grill-.63+j*.21+.04*Math.sin(u*7+j),.98+.33*u,.1,.07*(1-u)+.019,(1-u)*.18+.03,.06,s.heat>=.50?gold:orange);
        }
        if(s.heat>=.50)f.ring([grill,1.48,.13],.43,gold,'yz',.035);
      }
      // The raised order slip uses the same actual ingredient models as the belt.
      f.box([-2.19,2.31,-.49],1.50,1.03,.09,darkWood);
      f.box([-2.19,2.31,-.42],1.38,.91,.04,'#d0b98a');
      for(let j=0;j<2;j++){
        const x=-2.55+j*.69;ingredient(f,s.order[j],x,2.34,-.29,.96);
        f.box([x,1.99,-.29],.43,.035,.06,j<s.n?mint:j===s.n?gold:wood);
      }
      f.hero(0,[-3.54,.08,1.10],1.62,{rz:.24});f.hero(1,[3.48,.08,1.03],1.68,{rz:-.17});
    }
  };

  const socket=s=>(s.n?-s.first:s.first)*2.17;
  const clawReady=s=>Math.abs(s.claw-socket(s))<.55+s.power*.05;
  const oreReady=s=>Math.abs(s.ore-socket(s))<.48+s.magic*.04;
  const canGrab=s=>clawReady(s)&&oreReady(s)&&Math.abs(s.ore-s.claw)<.67;
  function pole(f,x,dir,lit){
    const y=1.31,z=-.12,r=.37;
    for(let j=0;j<8;j++){const a=PI*.50+j*PI/8,b=a+PI/8;
      f.line([x+dir*Math.cos(a)*r,y+Math.sin(a)*r,z],[x+dir*Math.cos(b)*r,y+Math.sin(b)*r,z],.122,lit?mint:steel);}
    for(const up of [-1,1]){
      f.line([x,y+up*r,z],[x+.41*dir,y+up*r,z],.123,up>0?'#bd5969':'#6698ad');
      f.line([x+.35*dir,y+up*r,z],[x+.48*dir,y+up*r,z],.128,ivory);
    }
    f.box([x,.54,z],.59,.68,.46,iron);f.ring([x,.70,z+.25],.15,brass,'xy');
    light(f,[x,.80,z+.27],.07,lit?mint:wood);
  }
  const magnet={
    id:'magnet',name:'극성 분류소',view:'자기 선로 정면',layout:'front',verb:'철구를 집어!',
    sword:'A·D로 금빛 홈에 집게를 옮기고 스페이스',wand:'ENTER로 극성을 바꿔 철구를 금빛 홈으로',duration:9,
    theme:'vault',camera:{eye:[.08,3.75,11.64],target:[0,1.38,-.12],fov:34},poses:['guard','cast'],trophy:'boulder',
    intro:['철구야, 이리 붙어!','지팡이가 극성을 바꿔 철구를 보내면 검이 금빛 홈에서 집는다.'],
    fusion:{family:'tram',label:'극성 집게'},variant:s=>s.first,
    hint:s=>side(socket(s))+' 홈이 목표다. 철구가 반대로 가면 지팡이가 다시 ENTER를 눌러 극성을 뒤집는다.',
    cues:s=>s.phase==='lift'?['철구 운반 중','다음 홈 확인']:[
      canGrab(s)?'SPACE · 철구 잡기':!clawReady(s)?(s.claw<socket(s)?'D':'A')+' · 금빛 홈으로':oreReady(s)?(s.claw<s.ore?'D':'A')+' · 철구 바로 위로':'집게 멈추고 철구 기다리기',
      s.pole===0?'ENTER · 자석 켜기':s.pole!==sign(socket(s))?'ENTER · 극성 뒤집기':'철구 도착 기다리기'],
    init(s,h){players(s,h);s.first=h.rand(0,1)<.5?-1:1;s.initial=h.rand(0,1)<.5?-1:1;s.ore=h.rand(-.22,.22);s.claw=0;s.pole=0;s.speed=0;s.age=0;s.n=0;s.phase='sort';s.drop=0;s.release=0;},
    tick(s,i,dt,h){
      s.age+=dt;s.drop=Math.max(0,s.drop-dt);s.release=Math.max(0,s.release-dt);
      if(s.phase==='lift'){
        if(s.age<.54)return;
        if(++s.n===2)return 'win';
        s.ore=0;s.speed=0;s.phase='sort';s.age=0;return;
      }
      if(i.p2.action&&!s.release){s.pole=s.pole?-s.pole:s.initial;s.release=.17;h.note(s.pole>0?1:0);}
      const destination=2.17*s.pole;
      if(s.pole){
        s.speed+=(destination-s.ore)*(18+s.magic)*dt;s.speed*=Math.exp(-7.1*dt);
        s.ore=clamp(s.ore+s.speed*dt,-2.34,2.34);
      }
      s.claw=clamp(s.claw+(i.p1.x||0)*(4.5+s.power*.12)*dt,-2.57,2.57);
      if(i.p1.action&&!s.drop){
        if(canGrab(s)){
          s.phase='lift';s.age=0;h.note(2);
        }else{s.drop=.29;h.note(0);}
      }
    },
    progress:s=>(s.n+(s.phase==='lift'?.9:(clawReady(s)?.18:0)+(oreReady(s)?.25:0)))/2,
    settled:s=>s.phase==='lift'&&s.n===1,
    tutorial(s){const i=pair(),err=socket(s)-s.claw;if(s.phase==='sort'){
      i.p2.action=s.age>.27&&!s.release&&s.pole!==sign(socket(s));
      i.p1.x=Math.abs(err)>.12?sign(err):0;i.p1.action=!s.drop&&Math.abs(err)<.23&&oreReady(s);
    }return i;},
    draw(f){
      const s=f.s,target=socket(s),lift=s.phase==='lift',cycle=clamp(s.age/.54,0,1);
      f.box([0,.57,-.07],6.26,.38,.98,iron);
      for(const z of [-.41,.30])f.line([-3.04,.81,z],[3.04,.81,z],.062,steel);
      for(let j=0;j<18;j++)f.box([-2.92+j*.345,.77,-.06],.083,.12,.72,j%2?'#8a745f':'#917861');
      for(const end of [-1,1]){
        const x=2.17*end,active=sign(target)===end;
        f.ring([x,.84,0],.39,active?gold:'#6f686b','xz',active?.052:.028);
        for(const z of [-.36,.33])f.box([x,.86,z],.70,.03,.075,active?gold:steel);
        pole(f,3.48*end,-end,s.pole===end);
        f.box([end*2.97,1.31,-.62],.16,1.08,.24,wood);
        f.orb([end*2.97,2.00,-.62],.14,brass);
      }
      f.line([-3.05,2.24,-.56],[3.05,2.24,-.56],.065,brass);
      if(s.pole){for(let j=0;j<5;j++){
        const x=s.pole*(((s.clock*1.55+j*1.05)%5.25)-2.625),y=.815,z=.44;
        f.line([x-.11*s.pole,y,z-.07],[x,y,z],.016,mint);
        f.line([x,y,z],[x-.13*s.pole,y,z+.067],.016,mint);
      }}
      const lowered=lift?1-clamp(cycle*2.6-.75,0,1):s.drop>0?Math.sin(PI*s.drop/.29):0;
      const cy=1.85-.49*lowered,grip=lift?.16:.31,oreY=1.13+(lift?.53*(1-lowered):0);
      f.box([s.claw,2.24,-.54],.45,.24,.33,wood);
      f.line([s.claw,2.22,-.54],[s.claw,2.22,0],.053,brass);
      f.line([s.claw,2.2,0],[s.claw,cy,0],.037,ivory);f.orb([s.claw,cy,0],.104,brass);
      for(const d of [-1,1]){
        f.line([s.claw,cy,0],[s.claw+grip*d,cy-.18,0],.061,steel);
        f.line([s.claw+grip*d,cy-.18,0],[s.claw+(grip-.04)*d,cy-.37,.05],.053,ivory);
      }
      f.v.ball(s.ore,oreY,.015,.27,.27,.28,'#9c9ca4');f.ring([s.ore,oreY,.015],.27,brass,'yz',.028);
      f.v.ball(s.ore-.088,oreY+.086,.25,.058,.038,.031,ivory);
      if(canGrab(s))f.ring([s.ore,1.12,.018],.385,gold,'xy',.041);
      f.hero(0,[s.claw*.4-1.4,.01,.97],1.52,{rz:.15});f.hero(1,[2.96,.02,1.00],1.67,{rz:-.14});
    }
  };

  for(const game of [parachute,skewer,marionette,magnet])window.HellMinis.register(game);
})();
