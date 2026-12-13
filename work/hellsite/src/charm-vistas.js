(() => {
  'use strict';
  const root=typeof window==='undefined'?globalThis:window;
  root.HellBranchGames.registerExpansion(({walk,clamp,act,wait,tool,actionKeys})=>{
    function game(g,info,make){
      const {state:s,random,audio,notice,score}=g;
      const actors=s.actors=[g.actor(0,0,0),g.actor(0,0,1)];
      const first=random()<.5?-1:1;
      const place=(i,x,y)=>Object.assign(actors[i],g.actor(x,y,i));
      const close=(i,x)=>Math.abs(actors[i].x-x)<=34;
      const move=(i,x,label)=>({player:i,key:actors[i].x<x?(i?'→':'D'):(i?'←':'A'),label,spot:[x,actors[i].y]});
      const pause=(i,label)=>wait(i,actionKeys[i],label);
      const release=(i,label)=>({...act(i,label),release:true});
      function slide(i,input,x,lo,hi,dt){
        const a=actors[i],speed=190*g.parts()[i].speedScale*clamp(Math.abs(x-a.x)/125,.43,1);
        walk(a,{...input,y:0},speed,dt,[lo,hi,a.y,a.y],false);
      }
      function use(i,on){
        if(!on)return;
        Object.assign(actors[i],{motion:'charge',action:.75,moving:false});
      }
      const board=make({g,s,actors,place,close,slide,move,pause,release,use,random,audio,score,notice});
      function nextRound(){
        Object.assign(s,{side:first*(s.round%2?-1:1),level:s.round,age:0,charge:0,ready:false});
        board.layout();
      }
      nextRound();
      function step(dt,[p,q],paused){
        if(paused)return;
        s.age+=dt;
        actors.forEach((a,i)=>{
          const hit=(i?q:p).action;
          Object.assign(a,{action:hit?1:Math.max(0,a.action-4*dt),motion:hit?'strike':'idle',moving:false});
        });
        board.step(dt,p,q);
      }
      function auto(mode,mem,after){
        if(mode==='lose'||s.flash)return [{},{}];
        return board.prompts().map((p,i)=>{
          const tap=after(i,!p.wait&&!p.spot&&!p.release&&!p.hold,.18);
          if(p.wait||p.release)return {};
          if(p.spot)return {x:Math.sign(p.spot[0]-actors[i].x)};
          return p.hold?{hold:true}:{tap};
        });
      }
      return {rule:info.title,verb:info.objective,step,nextRound,auto,prompts:board.prompts,
        tools:board.tools,detail:()=>`${s.complete}/${s.needed} · ${board.detail()}`};
    }

    function timedCast(s,tap,aligned,notice,label,point){
      const resting=s.age<s.wandRest;
      s.ready=aligned&&!resting;
      if(!tap)return false;
      if(s.ready)return true;
      if(!resting)notice(1,label,point,false);
      s.wandRest=s.age+.34;
      return false;
    }

    function barrelBalance({s,actors,place,close,slide,move,pause,release,use,random,audio,score,notice}){
      function layout(){
        place(0,310,307);place(1,650,392);
        const lever=168+s.side*73+random()*14;
        Object.assign(s,{hops:0,lever,landing:480+340-lever,brake:false,jump:0,wandRest:0,aimed:false});
      }
      function step(dt,p,q){
        s.jump=Math.max(0,s.jump-dt);
        s.brake=p.held;
        const reach=Math.abs(s.lever-170);
        if(!s.brake)slide(0,p,480-s.lever,310-reach,310+reach,dt);
        slide(1,q,s.landing,650-reach,650+reach,dt);
        s.aimed=close(1,s.landing);
        use(0,s.brake);
        const level=s.brake&&close(0,480-s.lever)&&!s.jump;
        s.charge=clamp(s.charge+dt*(level&&s.age>=s.wandRest?2.4:-5),0,1);
        if(!timedCast(s,q.action&&!s.jump,s.aimed&&level&&s.charge===1,notice,
          s.aimed?'다시 수평을 맞춰요!':'민트 고리 아래로!',[actors[1].x,325])){
          if(q.action)s.charge=0;
          return;
        }
        if(++s.hops===2){score([s.landing,307]);return;}
        audio.emit('chick');
        s.jump=.94;s.charge=0;s.ready=false;s.aimed=false;
        s.landing=480+s.lever;
        s.lever=340-s.lever;
      }
      function prompts(){
        const goal=480-s.lever;
        return [close(0,goal)?act(0,'통 고정',true):s.brake?release(0,'고정 풀기'):move(0,goal,'수평 맞추기'),
          !s.aimed?move(1,s.landing,'민트 고리 아래로'):s.ready?act(1,'병아리 띄우기'):pause(1,s.age<s.wandRest?'연타 말고 잠깐 쉬기':'수평 대기')];
      }
      return {layout,step,prompts,detail:()=>`점프 ${s.hops}/2`,
        tools:()=>[tool('hold',s.brake,s.charge),tool('tap',s.ready)]};
    }

    function shadowStage({s,actors,place,close,slide,move,pause,use,random,audio,score}){
      function pattern(){
        s.lamp=613+s.side*(85+random()*20);
        s.outline=(s.ears+1+Math.floor(random()*2))%3;
        s.ready=false;s.charge=0;
      }
      function layout(){
        place(0,224,371);place(1,613,371);
        Object.assign(s,{ears:Math.floor(random()*3),prints:0,lit:false});
        pattern();
      }
      function step(dt,p,q){
        slide(1,q,s.lamp,484,742,dt);
        if(p.action&&s.ears!==s.outline){s.ears=(s.ears+1)%3;audio.emit('spell');}
        s.lit=q.held;
        use(1,s.lit);
        s.ready=s.ears===s.outline&&close(1,s.lamp);
        s.charge=clamp(s.charge+dt*(s.lit&&s.ready?.81:-1.3),0,1);
        if(s.charge<1)return;
        if(++s.prints===2){score([480+s.lamp-613,215]);return;}
        audio.emit('soulLatch');s.side*=-1;pattern();
      }
      function prompts(){
        return [s.ears===s.outline?pause(0,'귀 완성'):act(0,'검으로 귀 돌리기'),
          close(1,s.lamp)?act(1,'그림자 찍기',true):move(1,s.lamp,'토끼 맞추기')];
      }
      return {layout,step,prompts,detail:()=>`그림자 ${s.prints}/2`,
        tools:()=>[tool('tap',s.ears===s.outline),tool('hold',s.lit,s.charge)]};
    }

    function shieldSpring({s,place,close,slide,move,pause,use,random,audio,score,notice}){
      function layout(){
        place(0,429,324);place(1,742,345);
        const pad=429+s.side*(134+random()*29);
        Object.assign(s,{pad,from:pad,air:0,lift:false,stars:0,braced:false,snag:false,missed:false,wandRest:0});
      }
      function step(dt,p,q){
        slide(0,p,s.pad,213,639,dt);
        s.braced=p.held&&close(0,s.pad);
        use(0,s.braced);
        s.air+=dt/(s.lift?1.97-s.level*.09:1.85);
        if(s.air>=1){
          s.air=0;s.from=s.pad;s.missed=false;
          if(s.snag){
            s.snag=false;
            s.pad=858-s.pad;
            s.lift=false;
          }else{
            s.lift=s.braced;
            if(s.lift)audio.emit('chick');
            else notice(0,'방패로 받기!',[s.pad,324],false);
          }
        }
        s.charge=4*s.air*(1-s.air);
        if(timedCast(s,q.action&&!s.snag,s.lift&&!s.snag&&!s.missed&&s.charge>=.79,notice,'다음 점프에 한 번만!',[s.pad,324])){
          s.snag=true;s.ready=false;
          if(++s.stars===2){score([s.pad,324]);return;}
          audio.emit('soulLatch');
        }else if(q.action&&s.lift&&!s.snag)s.missed=true;
      }
      function prompts(){
        const goal=s.snag?858-s.pad:s.pad;
        return [close(0,goal)?act(0,'방패 튕기기',true):move(0,goal,'착지점으로'),
          s.ready?act(1,'별 줍기'):pause(1,s.missed?'다음 점프 대기':'높이 뜨면')];
      }
      return {layout,step,prompts,detail:()=>`별 ${s.stars}/2`,
        tools:()=>[tool('hold',s.braced),tool('tap',s.ready,s.charge)]};
    }

    function ropeRescue({s,place,close,slide,move,release,use,random,audio,score,notice}){
      function layout(){
        place(0,223,328);place(1,634,384);
        Object.assign(s,{goal:634+s.side*(79+random()*23),depth:.62+random()*.27,
          lowering:false,casting:false,caught:false});
      }
      function step(dt,p,q){
        slide(1,q,s.goal,502,766,dt);
        s.lowering=p.held;s.casting=q.held;
        use(0,p.held);use(1,q.held);
        if(s.caught&&!q.held){
          s.caught=false;
          notice(1,'끝까지 꾹!',[s.goal,320],false);
        }
        if(!s.caught||!p.held)s.charge=clamp(s.charge+dt*(p.held?.38+s.level*.034:-.49),0,1);
        s.ready=close(1,s.goal)&&Math.abs(s.charge-s.depth)<.16;
        if(!s.caught&&q.held&&s.ready){s.caught=true;audio.emit('soulLatch');}
        if(s.caught&&s.charge===0)score([480,264]);
      }
      function prompts(){
        return [s.caught||s.charge>s.depth+.15?release(0,'줄 감기'):act(0,'줄 내리기',true),
          !s.caught&&!close(1,s.goal)?move(1,s.goal,'고리 조준'):act(1,s.caught?'끝까지 잡기':'유령 붙잡기',true)];
      }
      return {layout,step,prompts,detail:()=>s.caught?'구조 중':'고리 내리기',
        tools:()=>[tool('hold',s.lowering,s.charge),tool('hold',s.casting)]};
    }

    function steamGarden({g,s,place,close,slide,move,pause,release,use,random,audio,score,notice}){
      const heat=()=>g.forms[1].id==='lantern';
      function layout(){
        place(0,430,365);place(1,743,360);
        Object.assign(s,{pot:430+s.side*(135+random()*30),bloom:null,open:false,pouring:false});
      }
      function step(dt,p,q){
        slide(0,p,s.pot,208,648,dt);
        if(!s.open&&close(0,s.pot)&&p.action){s.open=true;audio.emit('spell');}
        s.pouring=s.open&&q.held;
        use(1,s.pouring);
        if(!s.open)return;
        if(s.pouring)s.charge+=dt*(.43+s.level*.028);
        s.ready=s.charge>=.62;
        if(s.charge>=1){
          s.open=s.ready=s.pouring=false;s.charge=0;
          notice(1,heat()?'너무 뜨거워!':'넘쳤어!',[s.pot,300],false);
          audio.emit('forgeMiss');
        }else if(s.ready&&q.release){
          if(s.bloom!==null){score([s.pot,285]);return;}
          s.bloom=s.pot;s.pot=860-s.pot;
          s.open=s.ready=false;s.charge=0;
          audio.emit('soulLatch');
        }
      }
      function prompts(){
        const goal=s.open&&s.bloom===null?860-s.pot:s.pot;
        return [!close(0,goal)?move(0,goal,'꽃밭으로'):s.open?pause(0,'물길 열림'):act(0,'덩굴 자르기'),
          !s.open?pause(1,'덩굴이 끊기면'):s.ready?release(1,'꽃 피우기'):act(1,heat()?'데우기':'물 붓기',true)];
      }
      return {layout,step,prompts,detail:()=>`꽃 ${s.complete===s.needed?2:s.bloom===null?0:1}/2`,
        tools:()=>[tool('tap',s.open),tool('hold',s.pouring,s.charge)]};
    }

    return [
      ['barrelBalance',barrelBalance,'barrelBlast','병아리 시소','저울 다리','barrel','시소를 수평으로 맞추고 병아리를 민트 고리로 띄워요',
        '나무통 · A/D 이동, SPACE 꾹 고정','지팡이 · ←/→ 민트 고리 아래로, 수평에 ENTER'],
      ['shadowStage',shadowStage,'lanternLabyrinth','달토끼 그림자','그림자 극장','lantern','귀와 위치를 맞춰 토끼 그림자를 찍어요',
        '검 · SPACE로 귀 돌리기','랜턴 · ←/→ 맞추고 ENTER 꾹'],
      ['shieldSpring',shieldSpring,'shieldVolley','방패 통통별','별 놀이터','shield','방패로 튕겨 높이 뜬 별을 모아요',
        '방패 · A/D 이동, SPACE 꾹 받기','지팡이 · 높이 뜰 때 ENTER'],
      ['ropeRescue',ropeRescue,'ghostTether','유령 낚시','구름 부두','rope','고리로 유령을 잡아 끌어올려요',
        '{form} · SPACE 꾹 내리고 잡히면 놓기','지팡이 · ←/→ 조준, 끝까지 ENTER 꾹'],
      ['steamGarden',steamGarden,'steamSluice','온천 꽃밭','꽃 온실','bucket','덩굴을 자르고 금빛에서 멈춰 꽃을 피워요',
        '검 · A/D 이동, SPACE로 자르기','{form} · ENTER 꾹, 금빛에 놓기'],
    ].map(([id,make,base,title,routeName,icon,objective,one,two])=>{
      const info={id,base,title,routeName,icon,objective,briefRoles:[one,two],duration:28,bossDuration:22};
      return {...info,build:g=>game(g,info,make)};
    });
  });
})();
