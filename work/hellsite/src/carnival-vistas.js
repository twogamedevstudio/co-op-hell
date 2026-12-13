(() => {
  'use strict';
  const root=typeof window==='undefined'?globalThis:window;
  root.HellBranchGames.registerExpansion(({walk,at,clamp,wait,act,tool,actionKeys})=>{
    const rest=(i,label)=>wait(i,actionKeys[i],label);
    const release=i=>({...act(i,'지금 놓기'),release:true});
    const toward=(i,a,x)=>({player:i,key:i?(a.x<x?'→':'←'):(a.x<x?'D':'A'),label:'별로 이동',ready:true});

    function singleTap(s,player,miss){
      let rearmAt=0,warned=false;
      const rested=()=>s.elapsed>=rearmAt;
      function attempt(valid,label){
        const fresh=rested();
        // Leave one slow keycap reaction between swings; repeated misses extend the same recovery.
        rearmAt=s.elapsed+.5;
        if(valid&&fresh){warned=false;return true;}
        if(fresh||!warned)miss(player,fresh?label:'연타 말고 한 번만!');
        warned=true;
        return false;
      }
      return {rested,attempt};
    }

    function game(g,info,make){
      const {state:s,audio}=g;
      const actors=s.actors=[g.actor(300,350,0),g.actor(660,350,1)];
      const first=g.random()<.5?1:-1;
      function miss(i,label){
        g.notice(i,label,at(actors[i]),false);
        audio.emit('forgeMiss');
      }
      function slide(i,p,dt,left,right){
        const a=actors[i];
        walk(a,{...p,y:0},158*g.parts()[i].speedScale,dt,[left,right,a.y,a.y]);
      }
      const board=make({g,s,a:actors[0],b:actors[1],slide,miss,audio});
      function nextRound(){
        Object.assign(s,{age:0,side:s.round%2?-first:first,charge:0,ready:false});
        actors.forEach((a,i)=>Object.assign(a,g.actor(i?660:300,350,i),{firedAt:null}));
        board.layout();
      }
      nextRound();
      function step(dt,inputs,paused){
        if(paused)return;
        s.age+=dt;
        actors.forEach((a,i)=>{
          const p=inputs[i];
          a.moving=false;
          a.action=p.action?1:Math.max(p.held?.62:0,a.action-4*dt);
          a.motion=p.action?'strike':p.held?'charge':'idle';
        });
        board.step(dt,...inputs);
      }
      function auto(mode){
        if(mode==='lose'||s.flash)return [{},{}];
        return board.prompts().map(p=>{
          if(p.wait||p.release)return {};
          if(p.key==='A'||p.key==='←')return {x:-1,hold:p.hold};
          if(p.key==='D'||p.key==='→')return {x:1,hold:p.hold};
          return p.hold?{hold:true}:{tap:true};
        });
      }
      return {rule:info.title,verb:info.objective,nextRound,step,auto,prompts:board.prompts,tools:board.tools,
        detail:()=>`${s.complete}/${s.needed} · ${board.detail()}`};
    }

    function starLift({g,s,a,b,slide,audio}){
      function layout(){
        a.x=410-s.side*119;b.x=698;
        s.starX=410+s.side*(83+g.random()*51);
        s.starH=1.43+.29*s.round+g.random()*.36;
        s.height=0;s.wind=false;s.locked=false;
      }
      const aligned=()=>Math.abs(a.x-s.starX)<=54;
      const wand=()=>g.forms[1].id==='wand';
      const inBand=()=>Math.abs(s.height-s.starH)<=.49;
      function step(dt,p,q){
        if(!s.locked)slide(0,p,dt,212,577);
        if(q.held&&!s.wind)audio.emit(g.forms[1].id==='bellows'?'formBellows':'formWand');
        s.wind=q.held;
        if(!s.locked)s.height=clamp(s.height+dt*(s.wind?.97:-.71),0,3.05);
        s.ready=aligned()&&inBand()&&(!wand()||!s.wind);
        if(wand()&&q.release&&inBand())audio.emit('soulLatch');
        if(!s.locked&&p.held&&s.ready)audio.emit('shieldBlock');
        s.locked=p.held&&s.ready;
        if(s.locked){
          a.motion='charge';
          s.charge=Math.min(1,s.charge+dt*g.parts()[0].actionSpeed/.92);
          if(s.charge===1)g.score([s.starX,a.y]);
        }else s.charge=0;
      }
      function prompts(){
        const shield=!aligned()?toward(0,a,s.starX):s.ready?act(0,'높이 고정',true):rest(0,'별 높이에 고정');
        const wind=s.locked?rest(1,'고정 중'):wand()&&!s.wind&&inBand()?rest(1,'방패 고정 대기'):
          s.height<s.starH?act(1,'위로 띄우기',true):release(1);
        return [shield,wind];
      }
      return {layout,step,prompts,detail:()=>`고정 ${Math.floor(s.charge*100)}%`,
        tools:()=>[tool('hold',s.locked,s.charge),tool('hold',s.wind,s.height/3.05)]};
    }

    function poleRail({g,s,a,b,audio}){
      function layout(){
        a.x=350;b.x=625;a.y=b.y=401;
        s.pole=s.side;
        s.gates=Array.from({length:2+s.round},(_,j)=>j%2?s.side:-s.side);
        s.index=0;s.pull=false;s.wandHeld=false;s.travel=0;s.switchedAt=null;
      }
      function step(dt,p,q){
        if(!s.ready&&!s.pull&&!s.wandHeld&&!p.held&&q.action){
          s.pole=s.gates[s.index];s.ready=true;s.switchedAt=s.elapsed;
          audio.emit('spell');
        }
        if(s.ready&&p.held&&!s.pull)audio.emit('formMagnet');
        if(s.ready&&p.held&&q.held){
          const [magnet,wand]=g.parts();
          s.travel+=dt*Math.min(magnet.actionSpeed,wand.actionSpeed)/.65;
        }else s.travel=0;
        s.pull=p.held;s.wandHeld=q.held;
        if(s.travel>=1){
          s.index++;s.travel=0;s.ready=false;
          audio.emit('chick');
          if(s.index===s.gates.length)g.score([480,405]);
        }
        s.charge=(s.index+s.travel)/s.gates.length;
      }
      function prompts(){
        if(s.ready)return [act(0,'레일 당기기',true),act(1,'전력 유지',true)];
        if(s.pull||s.wandHeld)return [s.pull?release(0):rest(0,'전환 대기'),s.wandHeld?release(1):rest(1,'자석 놓으면 전환')];
        return [rest(0,'같은 극에 당겨요'),act(1,'극 바꾸고 유지',true)];
      }
      return {layout,step,prompts,detail:()=>`통과 ${s.index}/${s.gates.length}`,
        tools:()=>[tool('hold',s.ready&&s.pull,s.travel),tool('hold',s.ready&&s.wandHeld,s.travel)]};
    }

    function booEcho({g,s,a,b,audio,miss}){
      function listen(){
        s.note=0;s.clock=0;s.ready=false;s.charge=0;s.preview=-1;
        s.beatAt=s.notes.length*.38+.47;
      }
      function layout(){
        a.x=317;b.x=643;
        const start=s.side===1?1:0;
        s.notes=[start,1-start,...Array.from({length:s.round+1},()=>g.random()<.5?0:1)];
        listen();
      }
      const sound=i=>audio.emit(i?(g.forms[1].id==='drum'?'drumBeat':'formWand'):'formMagnet');
      function step(dt,p,q){
        s.clock+=dt;
        const preview=Math.min(s.notes.length,Math.floor(s.clock/.38));
        if(preview!==s.preview&&preview<s.notes.length)sound(s.notes[preview]);
        s.preview=preview;
        if(s.clock<s.beatAt)return;
        if(!s.ready)audio.emit('beatCue');
        s.ready=true;
        const turn=s.notes[s.note];
        if(s.clock>s.beatAt+.67||(turn?p:q).action){
          miss(s.clock>s.beatAt+.67?turn:1-turn,'다시 들어요!');
          listen();
        }else if((turn?q:p).action){
          sound(turn);s.note++;s.ready=false;s.beatAt+=.91;
          s.charge=s.note/s.notes.length;
          if(s.note===s.notes.length)g.score([480,302]);
        }
      }
      const prompts=()=>[0,1].map(i=>s.ready&&s.notes[s.note]===i?act(i,'지금 쿵!'):rest(i,'내 색에 쿵!'));
      return {layout,step,prompts,detail:()=>`메아리 ${s.note}/${s.notes.length}`,
        tools:()=>[0,1].map(i=>tool('tap',s.ready&&s.notes[s.note]===i,s.charge))};
    }

    function duckDive({g,s,a,b,slide,audio,miss}){
      const swing=singleTap(s,0,miss);
      function layout(){
        a.x=270;b.x=554;a.y=375;b.y=315;
        const offset=s.side*(82+g.random()*28);
        s.vines=[554+offset,554-offset];
        s.cuts=0;s.open=false;s.descent=0;
      }
      const zone=()=>.25+.45*s.cuts;
      const aligned=()=>Math.abs(b.x-s.vines[s.cuts])<=50;
      function step(dt,p,q){
        if(!s.open&&q.held)audio.emit('formUmbrella');
        s.open=q.held;
        if(s.open){
          slide(1,q,dt,401,707);
          b.motion='charge';
        }else s.descent+=dt*(.23+.024*s.round);
        if(s.descent>zone()+.22){
          miss(1,'덩굴 앞에서 펴요!');
          s.descent=zone()-.25;
        }
        const linedUp=s.open&&s.descent>=zone()&&aligned();
        if(p.action&&!linedUp&&swing.rested())s.descent=Math.min(s.descent,zone()-.25);
        if(p.action&&swing.attempt(linedUp,'다시 하강! 별에서 한 번!')){
          audio.emit('rockBreak');s.cuts++;
          if(s.cuts===2){audio.emit('duck');g.score(at(b));}
        }
        s.ready=linedUp&&swing.rested();
        s.charge=s.cuts/2;
      }
      function prompts(){
        let umbrella;
        if(s.descent<zone())umbrella=s.open?release(1):rest(1,'덩굴까지 하강');
        else umbrella=aligned()?act(1,'공중 정지',true):
          {...toward(1,b,s.vines[s.cuts]),hold:true,carryKey:actionKeys[1]};
        return [s.ready?act(0,'덩굴 자르기'):rest(0,swing.rested()?'별에 닿으면 베기':'잠깐 쉬고 베기'),umbrella];
      }
      return {layout,step,prompts,detail:()=>`덩굴 ${s.cuts}/2`,
        tools:()=>[tool('tap',s.ready,s.charge),tool('hold',s.open)]};
    }

    function cakeRally({g,s,a,b,slide,audio,miss}){
      const aligned=i=>Math.abs((i?b:a).x-s.lanes[i])<=53;
      function serve(){
        s.pass='serve';s.air=0;s.catchTime=0;s.charge=0;s.ready=true;
      }
      function layout(){
        s.lanes=[300+s.side*(71+g.random()*28),660-s.side*(71+g.random()*28)];
        a.x=300-s.side*87;b.x=660+s.side*87;
        serve();
      }
      function step(dt,p,q){
        if(s.pass==='serve'){
          if(p.action){
            s.start=a.x;s.pass='out';s.ready=false;audio.emit('rhythmHit');
          }
          return;
        }
        if(s.pass==='catch'){
          if(q.held){
            s.catchTime=Math.min(1,s.catchTime+dt/.63);
            s.ready=s.catchTime===1;
          }else if(s.ready){
            s.air=0;s.ready=false;s.pass='back';audio.emit('prismBounce');
          }else{miss(1,'조금 더 꾹!');serve();}
          return;
        }
        const out=s.pass==='out';
        if(out)slide(1,q,dt,548,775);
        else slide(0,p,dt,185,412);
        s.air+=dt/(1.94-s.round*.12);
        s.ready=s.air>=.86&&aligned(out?1:0);
        if(s.ready&&(out?q.held:p.action)){
          if(out){
            s.pass='catch';s.air=1;s.ready=false;s.charge=.5;audio.emit('formUmbrella');
          }else{
            s.air=1;s.charge=1;audio.emit('rhythmHit');g.score(at(a));
          }
        }else if(s.air>1.27){
          miss(out?1:0,'앗! 다시 랠리');serve();
        }
      }
      function prompts(){
        const first=rest(0,'돌아오면 쳐요'),second=rest(1,'날아오면 받아요');
        if(s.pass==='serve')return [act(0,'톡! 서브'),second];
        if(s.pass==='catch')return [first,s.ready?release(1):act(1,'반동 모으기',true)];
        if(s.pass==='out')return [first,aligned(1)?act(1,'받기',true):toward(1,b,s.lanes[1])];
        return [!aligned(0)?toward(0,a,s.lanes[0]):s.ready?act(0,'톡! 마무리'):first,second];
      }
      return {layout,step,prompts,detail:()=>s.pass==='back'?'마무리!':s.pass==='catch'?'반동 모으기':'받아 넘기기',
        tools:()=>[tool('tap',s.pass==='serve'||s.pass==='back'&&s.ready),tool('hold',s.pass==='catch',s.catchTime)]};
    }

    return [
      ['starLift','sledGale',starLift,'둥실! 방패 승강기','구름탑','shield','방패를 띄워 별 높이에서 고정!',
        '방패 · A/D 이동, 별에 SPACE 꾹','{form} · ENTER 꾹 상승, 별에서 놓기'],
      ['poleRail','magnetCrane',poleRail,'칙칙폭폭 자석 레일','자석역','magnet','극을 바꾸고 함께 꾹! 통과하면 둘 다 놓기',
        '자석 · 같은 극에 SPACE 꾹, 통과 후 놓기','지팡이 · ENTER 꾹 극 전환·유지, 통과 후 놓기'],
      ['booEcho','ghostDrum',booEcho,'유령 메아리 합창단','합창석','drum','유령이 부른 순서대로 한 박자씩!',
        '자석 · 금빛 박자에 SPACE','{form} · 민트 박자에 ENTER'],
      ['duckDive','duckParade',duckDive,'오리 낙하산 구조대','폭포','umbrella','덩굴 앞에서 멈추고 별에 맞춰 베기',
        '검 · 별에 닿으면 SPACE 한 번','우산 · ENTER 꾹 정지, ←/→ 이동'],
      ['cakeRally','cakeFlight',cakeRally,'통통! 팬케이크 랠리','디저트 코트','pan','우산으로 받아 넘기면 한 번 더 톡!',
        '{form} · SPACE 서브, A/D 이동 후 SPACE','우산 · ←/→ 이동, ENTER 꾹 모아 놓기'],
    ].map(([id,base,make,title,routeName,icon,objective,...briefRoles])=>{
      const info={id,base,title,routeName,icon,objective,briefRoles,duration:28,bossDuration:20};
      return {...info,build:g=>game(g,info,make)};
    });
  });
})();
