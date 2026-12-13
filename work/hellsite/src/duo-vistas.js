(() => {
  'use strict';
  const root=typeof window==='undefined'?globalThis:window;
  root.HellBranchGames.registerExpansion(({act,wait,tool,clamp,actionKeys})=>{
    const rest=(i,label)=>wait(i,actionKeys[i],label);
    const release=(i,label)=>({...act(i,label),release:true});
    const move=(i,delta,label,vertical=false)=>({player:i,label,
      key:(vertical?['↓','↑']:i?['←','→']:['A','D'])[Number(delta>0)]});
    const within=(x,target,r)=>Math.abs(x-target)<=r;

    function game(g,info,build){
      const {state:s,random,audio,score,notice}=g;
      const actors=s.actors=[g.actor(215,375,0),g.actor(745,375,1)];
      const firstSide=random()<.5?-1:1;
      function slide(i,input,speed,dt,min,max){
        const a=actors[i],x=clamp(a.x+input.x*speed*dt,min,max);
        if(a.x!==x){
          a.facing=[Math.sign(x-a.x),.38];a.moving=true;a.motion='walk';a.x=x;
        }
      }
      function miss(i,label){
        const a=actors[i];
        notice(i,label,[a.x,a.y],false);audio.emit('hit');
        s.retry=.54;
      }
      function collect(point){
        if(++s.count===s.total){score(point);return;}
        audio.emit('soulLatch');s.sparkle=.48;
      }
      const board=build({s,actors,audio,slide,miss,collect});
      function start(){
        s.clock=0;s.ready=false;s.side=firstSide*((s.round+s.count)%2?-1:1);
        board.start();
      }
      function nextRound(){
        s.count=0;s.total=board.totals[s.round];s.level=s.round;
        s.retry=0;s.sparkle=0;
        actors.forEach((a,i)=>Object.assign(a,g.actor(i?745:215,375,i),{held:false}));
        board.layout();start();
      }
      nextRound();
      function step(dt,inputs,paused){
        if(paused)return;
        actors.forEach((a,i)=>{
          const p=inputs[i];
          a.moving=false;a.held=p.held;
          a.action=p.action?1:Math.max(p.held?.68:0,a.action-dt*3);
          a.motion=p.action?'strike':p.held?'charge':'idle';
        });
        if(s.retry||s.sparkle){
          s.retry=Math.max(0,s.retry-dt);s.sparkle=Math.max(0,s.sparkle-dt);
          if(!s.retry&&!s.sparkle)start();
          return;
        }
        s.clock+=dt;
        board.step(dt,...inputs);
      }
      function prompts(){
        if(s.retry||s.sparkle)return [0,1].map(i=>rest(i,s.retry?'다시 준비':'다음 준비'));
        return board.prompts();
      }
      function auto(mode){
        if(mode==='lose'||s.flash)return [{},{}];
        return prompts().map(p=>{
          if(p.wait||p.release)return {};
          if(p.ready)return p.hold?{hold:true}:{tap:true};
          return {x:({A:-1,D:1,'←':-1,'→':1})[p.key]||0,y:({'↑':-1,'↓':1})[p.key]||0};
        });
      }
      return {rule:info.title,verb:info.objective,nextRound,step,prompts,auto,
        detail:()=>`${s.complete}/${s.needed} · ${s.count}/${s.total}`,
        tools:()=>actors.map((a,i)=>tool(board.hold.includes(i)?'hold':'tap',a.held,s.count/s.total))};
    }

    function swing({s,actors:[,wand],slide,miss,collect,audio}){
      const aligned=()=>within(wand.x,s.goal,44);
      const over=()=>within(s.bob,s.goal,38);
      function layout(){wand.x=480;wand.y=310;}
      function start(){
        s.reach=153+s.level*14;
        s.goal=480+s.side*s.reach;s.bob=480-s.side*s.reach;
        s.swing=0;s.air=0;s.falling=false;s.casting=false;
      }
      function step(dt,p,q){
        slide(1,q,163,dt,266,694);
        s.casting=q.held&&aligned();
        if(s.falling){
          s.air=Math.min(1,s.air+dt/.72);
          if(s.air===1){
            if(s.casting&&over())collect([wand.x,wand.y]);
            else miss(over()?1:0,over()?'그물 유지!':'금빛에 놓기');
          }
          return;
        }
        if(p.held){
          s.swing+=dt;
          s.bob=480-s.side*s.reach*Math.cos(s.swing*Math.PI/(3.45-.21*s.level));
        }else if(p.release&&s.swing>0){
          s.falling=true;audio.emit('spell');
        }
        s.ready=over()&&s.casting;
      }
      function prompts(){
        return [s.falling?rest(0,'착지 중'):s.ready?release(0,'그물에 놓기'):act(0,'그네 밀기',true),
          !aligned()?move(1,s.goal-wand.x,'별 아래로'):act(1,'그물 펴기',true)];
      }
      return {totals:[2,2,2],hold:[0,1],layout,start,step,prompts};
    }

    function melody({s,actors,audio,miss,collect}){
      function layout(){actors[0].x=310;actors[1].x=650;}
      function start(){
        s.beat=0;s.struck=false;s.sustain=0;s.casting=false;
        s.tempo=2.74-.21*s.level+.12*s.side;
      }
      function step(dt,p,q){
        s.beat=Math.min(1,s.clock/s.tempo);
        s.ready=s.beat>=.28&&s.beat<=.58&&!s.struck;
        if(p.action&&!s.struck){
          if(!s.ready){miss(0,'원 안에서!');return;}
          s.struck=true;audio.emit('note'+s.count%3);
        }
        if(s.beat>.58&&!s.struck){miss(0,'박자 놓침');return;}
        if(q.action&&s.beat>=.48)s.casting=true;
        if(!q.held){s.casting=false;s.sustain=0;}
        if(s.casting)s.sustain+=dt;
        if(s.beat===1){
          if(s.sustain<.53)miss(1,'끝까지 꾹!');
          else{audio.emit('note'+(s.count+1)%3);collect([480,315]);}
        }
      }
      function prompts(){
        const early=actors[1].held&&!s.casting;
        return [s.ready?act(0,'음표 베기'):rest(0,s.struck?'다음 박자':'금빛 기다려'),
          early?release(1,'다시 떼기'):s.beat<.48?rest(1,'꼬리 기다려'):act(1,'긴 음 이어줘',true)];
      }
      return {totals:[3,3,4],hold:[1],layout,start,step,prompts};
    }

    function shadow({s,audio,miss,collect}){
      const matchX=()=>within(s.shadowX,s.goal,33);
      const matchY=()=>within(s.shadowH,s.height,20);
      function layout(){s.shadowX=480;s.shadowH=145;}
      function start(){
        s.goal=480+s.side*(122+9*s.level);
        s.height=145+s.side*(49+6*s.level);
        s.shape=(s.count+s.level)%3;s.cut=false;
      }
      function step(dt,p,q){
        if(!s.cut){
          s.shadowX=clamp(s.shadowX+p.x*119*dt,280,680);
          if(p.action){
            if(!matchX()){miss(0,'가로 맞추기');return;}
            s.shadowX=s.goal;s.cut=true;audio.emit('note1');
          }
        }
        s.shadowH=clamp(s.shadowH-q.y*72*dt,62,224);
        s.ready=s.cut&&matchY();
        if(q.action){
          if(!s.ready){miss(1,s.cut?'높이 맞추기':'먼저 잘라요');return;}
          s.shadowH=s.height;collect([s.goal,300]);
        }
      }
      function prompts(){
        return [s.cut?rest(0,'도장 기다려'):matchX()?act(0,'윤곽 자르기'):move(0,s.goal-s.shadowX,'가로 맞추기'),
          !matchY()?move(1,s.height-s.shadowH,'높이 맞추기',true):s.cut?act(1,'도장 찍기'):rest(1,'검 기다려')];
      }
      return {totals:[3,3,3],hold:[],layout,start,step,prompts};
    }

    function bridge({s,actors:[sword,wand],slide,audio,miss,collect}){
      const aligned=()=>within(wand.x,s.goal,43);
      const atEdge=()=>sword.x>=s.edge;
      function layout(){
        sword.x=199;sword.y=350;wand.x=720;wand.y=207;
        s.stones=[210,390,570,750];
      }
      function start(){
        s.edge=s.stones[s.count]+32;s.goal=s.edge+58;
        sword.x=s.stones[s.count]-11;
        s.jumping=false;s.jump=0;s.casting=false;
      }
      function step(dt,p,q){
        slide(1,q,155,dt,216,745);
        s.casting=aligned()&&q.held;
        if(!s.jumping){
          slide(0,p,138,dt,s.stones[s.count]-34,s.edge);
          s.ready=atEdge()&&s.casting;
          if(!p.action)return;
          if(!s.ready){miss(0,atEdge()?'다리 기다려':'끝에서 점프');return;}
          s.jumping=true;audio.emit('spell');
        }
        if(!s.casting){miss(1,'착지까지 꾹!');return;}
        s.jump=Math.min(1,s.jump+dt/(1.22-.09*s.level));
        sword.x=s.edge+137*s.jump;sword.facing=[1,.25];
        if(s.jump===1)collect([sword.x,sword.y]);
      }
      function prompts(){
        return [s.jumping?rest(0,'건너는 중'):!atEdge()?move(0,1,'발판 끝으로'):s.ready?act(0,'가시 넘기'):rest(0,'다리 기다려'),
          aligned()?act(1,'다리 들기',true):move(1,s.goal-wand.x,'틈 위로')];
      }
      return {totals:[3,3,3],hold:[1],layout,start,step,prompts};
    }

    function wind({s,miss,collect,audio}){
      const lined=()=>within(s.kiteX,s.goal,43);
      const level=()=>within(s.lift,s.height,45);
      function layout(){s.kiteX=480;s.lift=117;}
      function start(){
        s.goal=480+s.side*(112+10*s.level);
        s.height=s.count===1?170:221;
        s.cut=false;s.approach=0;s.casting=false;
      }
      function step(dt,p,q){
        s.approach=Math.min(1,s.clock/(3.52-.18*s.level));
        s.kiteX=clamp(s.kiteX+p.x*153*dt,272,688);
        s.casting=q.held;
        s.lift=clamp(s.lift+(s.casting?64:-46)*dt,92,271);
        s.ready=!s.cut&&lined()&&s.approach>=.66;
        if(p.action&&!s.cut){
          if(!s.ready){miss(0,'가까이서 베기');return;}
          s.cut=true;audio.emit('wardBreak');
        }
        if(s.approach===1){
          if(!s.cut||!lined())miss(0,s.cut?'고리 가운데로':'덩굴 베기!');
          else if(!level())miss(1,s.lift<s.height?'더 높이!':'더 낮게!');
          else collect([s.goal,315]);
        }
      }
      function prompts(){
        return [!lined()?move(0,s.goal-s.kiteX,'고리 조준'):s.ready?act(0,'덩굴 베기'):rest(0,s.cut?'통과 대기':'고리 기다려'),
          s.lift<s.height+(s.casting?13:-13)?act(1,'바람 올리기',true):release(1,'바람 낮추기')];
      }
      return {totals:[3,3,3],hold:[1],layout,start,step,prompts};
    }

    return [
      ['bellSwing',swing,1,34,25,'종탑 그네 구출','시계탑','ward','금빛 그네에서 병아리를 그물로!',
        '검 · SPACE 꾹, 금빛에 놓기','지팡이 · ←/→ 별 아래 ENTER 꾹'],
      ['melodyRelay',melody,2,40,27,'꼬리 음표 합주','음악당','wand','짧은 음표를 베고 긴 음을 이어 주세요',
        '검 · 금빛 원에 SPACE 톡','지팡이 · 초록 꼬리 끝까지 ENTER 꾹'],
      ['shadowPuppet',shadow,1,35,26,'달빛 그림자극','인형극장','crystal','동물 그림자를 겹쳐 도장을 찍어요',
        '검 · A/D 가로 맞추고 SPACE','지팡이 · ↑/↓ 높이 맞추고 ENTER'],
      ['candySpan',bridge,2,40,28,'별사탕 징검다리','구름다리','sword','다리를 들어 가시밭을 건너세요',
        '검 · D 끝까지, SPACE 점프','지팡이 · ←/→ 틈 위에서 ENTER 꾹'],
      ['breezeKite',wind,1,46,33,'바람개비 비행','하늘길','flame','높이를 맞추고 덩굴 고리 통과!',
        '검 · A/D 조종, SPACE 덩굴 베기','지팡이 · ENTER 꾹 상승, 놓으면 하강'],
    ].map(([id,build,stage,duration,bossDuration,title,routeName,icon,objective,sword,wand],cycle)=>{
      const info={id,stage,cycle,success:true,title,routeName,icon,objective,briefRoles:[sword,wand],duration,bossDuration};
      return {...info,build:g=>game(g,info,build)};
    });
  });
})();
