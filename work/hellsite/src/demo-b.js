(() => {
  'use strict';

  const empty = Object.freeze({});
  const weapons = [{id:'sword', name:'검'}, {id:'wand', name:'지팡이'}];
  const rooms = ['광산', '대장간', '지하 감옥'];
  const requirements = [3, 3, 3];
  const bounds = (value, lower, upper) => Math.max(lower, Math.min(upper, value));
  const strength = form => bounds(Number(form.level) || 0, 0, 3);

  function laneMove(input) {
    return input.up || input.left ? -1 : input.down || input.right ? 1 : 0;
  }

  function track(state, input) {
    state.lane = bounds(state.lane + laneMove(input), 0, 2);
    return state.lane === state.target;
  }

  function nextTarget(state) {
    const previous = state.target;
    state.target = (previous + (state.random() < .50 ? 1 : 2)) % 3;
  }

  function buildMine(mode, forms, random, needed) {
    const missions = [
      {rule:'정차 채굴', target:'수정', description:'2P가 선로를 잠그고, 광차가 도착하면 1P가 수정을 쳐서 실으세요.'},
      {rule:'제동 봉인', target:'봉인함', description:'1P가 광차를 멈춘 동안 2P가 봉인함을 실으세요.'},
      {rule:'화물 견인', target:'광석 통', description:'2P가 광차를 부르면 1P가 화물을 끌고, 2P가 받아주세요.'}
    ];
    const mission = missions[mode];
    const state = {
      random,target:Math.floor(random()*3),lane:1,complete:0,phase:'aim',travel:.62,
      strikeWindow:1.32+strength(forms[0])*.14,charge:0,meter:0,window:false,lockAge:0,
      miss:0,drift:0,notice:'',pulse:[0,0],flash:0,elapsed:0
    };
    let buffered = 0, releaseGrace = 0;
    const ready = () => state.lockAge>=state.travel;
    const aligned = () => state.lane===state.target;

    function prompt() {
      if(state.flash) return null;
      if(state.phase==='aim'&&!aligned()) return {player:1,key:'↑ ↓',label:'선로 맞추기',anchor:'target'};
      if(mode===1) return state.charge>=1
        ? {player:1,key:'ENTER',label:'봉인',anchor:'cart',ready:true}
        : {player:0,key:'SPACE',hold:true,label:'광차 제동',anchor:'cart'};
      if(state.phase==='aim') return {player:1,key:'ENTER',label:mode===2?'광차 부르기':'선로 고정',anchor:'cart',ready:true};
      if(state.phase==='catch') return {player:1,key:'ENTER',label:'화물 받기',anchor:'cart',ready:true};
      if(!ready()) return {label:'광차 접근 중',anchor:'cart'};
      if(mode===2) return {player:0,key:'SPACE',hold:true,label:'화물 견인',anchor:'cart',ready:true};
      return {player:0,key:'SPACE',label:'지금 채굴',anchor:'cart',ready:true};
    }

    function feedback(message) {
      state.miss = .72;
      state.notice = message;
    }

    function finishLoad() {
      state.served = state.target;
      state.complete++;
      state.phase = 'aim';
      state.lockAge = 0;
      state.charge = 0;
      state.meter = 0;
      state.window = false;
      state.miss = 0;
      state.drift = 0;
      state.flash = .38;
      buffered = 0;
      releaseGrace = 0;
      nextTarget(state);
    }

    return {
      rule:mission.rule,
      verb:mission.description,
      duration:29,
      progress:() => state.complete / needed,
      cues() {
        if(state.flash) return ['화물 적재 완료', '다음 화물 준비'];
        const navigate = aligned() ? null : '↑↓ · 금빛 선로 맞추기';
        if(mode===1) return [state.charge>=1?'SPACE 유지 · 광차 정차':'SPACE 유지 · 광차 제동',
          navigate||(state.charge>=1?'ENTER · 봉인':'제동 완료까지 대기')];
        if(state.phase==='aim') return ['광차가 올 때까지 대기',navigate||(mode===2?'ENTER · 광차 부르기':'ENTER · 선로 고정')];
        if(state.phase==='catch') return ['견인 완료', 'ENTER · 화물 받기'];
        if(!ready()) return ['광차 접근 중', '선로 고정 완료'];
        return [mode===2?'SPACE 유지 · 화물 견인':'지금 SPACE · 채굴', '선로 고정 완료'];
      },
      tick(dt, {p1=empty,p2=empty} = {}) {
        if(state.complete>=needed) return 'win';
        state.elapsed += dt;
        state.flash = Math.max(0,state.flash-dt);
        state.miss = Math.max(0,state.miss-dt);
        state.drift = Math.max(0,state.drift-dt);
        state.pulse[0] = p1.action?1:Math.max(0,state.pulse[0]-dt*4);
        state.pulse[1] = p2.action?1:Math.max(0,state.pulse[1]-dt*4);
        buffered = Math.max(0,buffered-dt);
        if(state.flash) return;
        if(state.phase==='aim') track(state,p2);

        if(mode===1) {
          if(p1.held) {
            releaseGrace = .28;
            state.charge = Math.min(1,state.charge+dt*(2.1+strength(forms[0])*.25));
          } else {
            releaseGrace = Math.max(0,releaseGrace-dt);
            if(!releaseGrace) state.charge = Math.max(0,state.charge-dt*1.65);
          }
          state.meter = state.charge;
          if(p2.action) {
            if(!aligned()) feedback('금빛 선로를 맞추세요');
            else if(state.charge>=.46) buffered = .23;
            else feedback('먼저 SPACE로 제동');
          }
          if(aligned()&&state.charge>=1&&buffered) finishLoad();
        } else if(state.phase==='aim') {
          if(p2.action&&aligned()) {
            state.phase = 'load';
            state.miss = 0;
            state.drift = 0;
          } else if(p2.action) {
            feedback('금빛 선로를 맞추세요');
          }
        } else if(state.phase==='catch') {
          if(p2.action) finishLoad();
        } else {
          state.lockAge += dt;
          state.meter = Math.min(1,state.lockAge/state.travel);
          if(!ready()) {
            if(mode===0&&p1.action) {
              if(state.lockAge>=state.travel-.23) buffered = .24;
              else feedback('광차가 도착하면 SPACE');
            }
            return;
          }
          if(mode===2) {
            state.charge = p1.held ? Math.min(1,state.charge+dt*(1.65+strength(forms[0])*.22)) : Math.max(0,state.charge-dt*1.32);
            state.meter = state.charge;
            if(state.charge>=1) state.phase = 'catch';
          } else {
            state.window = true;
            state.meter = bounds(1-(state.lockAge-state.travel)/state.strikeWindow,0,1);
            if(p1.action||buffered) {
              finishLoad();
            } else if(!state.meter) {
              state.phase = 'aim';
              state.lockAge = 0;
              state.window = false;
              state.drift = .72;
              feedback('광차가 지나갔어요 · ENTER로 다시');
            }
          }
        }
        return state.complete===needed ? 'win' : undefined;
      },
      view:() => ({mode,state,needed,mission,prompt:prompt()})
    };
  }

  const moveKeys = ['WASD','방향키'], actionKeys = ['SPACE','ENTER'];
  const forgeLayout = Object.freeze({
    wheels:[[-3.45,0],[3.45,0]], centerRadius:1.86, plateRadius:1.66,
    divider:.59, edge:3.08, boardScale:.43, boardDepth:5.60, swingTime:.26,
    bench:{x:0,z:-2.92,width:8.52,depth:1.26}, plinth:{x:-4.52,z:-2.29,width:.91,depth:.82}
  });
  const actor = ([x,y])=>({x,y,moving:false,action:0});
  const atPads = (actors,pads,radius)=>pads.map(([x,y],i)=>Math.hypot(actors[i].x-x,actors[i].y-y)<=radius);

  function walk(actor,input,step,dt,xBounds,yBounds) {
    const x=input.x||0,y=input.y||0,scale=step/Math.max(1,Math.hypot(x,y));
    actor.x=bounds(actor.x+x*scale,...xBounds);
    actor.y=bounds(actor.y+y*scale,...yBounds);
    actor.moving=!!(x||y);
    actor.action=input.action?1:Math.max(input.held?.62:0,actor.action-dt*4);
  }

  function boardCues(state,needed,pads,near,requests,lead,labels,{destinations=[],waiting=[]}={}) {
    const playing=state.complete<needed&&!state.flash;
    const prompts=near.map((close,player)=>{
      if(!playing)return null;
      if(waiting[player])return {player,label:waiting[player]};
      if(!close)return {player,key:moveKeys[player],label:destinations[player]??'내 자리로',ready:false};
      if(requests[player])return {player,key:actionKeys[player],label:labels[player],hold:requests[player]==='hold',ready:true};
      return {player,label:'대기'};
    });
    return {pads,near,prompts,prompt:prompts[lead],toolRequests:playing?requests:[null,null]};
  }

  const pointAt=(angle,r)=>[Math.cos(angle)*r,Math.sin(angle)*r];
  const resetWork=()=>({age:0,pressed:false,filled:false});
  const chargeTime={pickaxe:.30,shield:.26,torch:.23};

  function workRequest(id,work){
    if(id==='rope')return 'release';
    if(id==='shield')return 'hold';
    if(id==='pickaxe'||id==='torch')return work.age>=chargeTime[id]?'letGo':'hold';
    return 'tap';
  }

  function workAction(id,work,input,dt){
    if(id==='bucket'){
      if(!input.action)return false;
      work.filled=!work.filled;
      return !work.filled;
    }
    if(input.action)work.pressed=true;
    if(work.pressed&&input.held)work.age+=dt;
    const done=id==='shield'?work.age>=chargeTime[id]:
      id==='pickaxe'||id==='torch'||id==='rope'?input.release&&work.pressed&&work.age>=(chargeTime[id]??0):!!input.action;
    if(!input.held)Object.assign(work,resetWork());
    return done;
  }

  function buildForge(mode, forms, random, needed, boss) {
    const mission={rule:'펄펄 대장간',description:'손잡이를 잡고 어느 쪽으로 돌릴지 정해요. 뜨거운 곳이 색 표식에 들어오면 둘 다 방향키를 놓아요. 그 색 플레이어가 달려가서 쳐요.'};
    const {wheels,centerRadius,plateRadius,divider,edge,swingTime,bench,plinth}=forgeLayout;
    const state={complete:0,elapsed:0,flash:0,miss:0,errors:0,turn:[0,0],spin:0,precision:false,actors:wheels.map(actor),swing:null};
    const levels=forms.map(strength), ids=forms.map(form=>form.id);
    const first=Number(random()<.5), brakeRate=3.5, tolerance=.36, brakeCue=.31;
    const offsets=[0,Math.PI*.89,-Math.PI*.17];
    let goal, striker, station, section, timer, tool, passedMark;
    const wrapAngle=angle=>Math.atan2(Math.sin(angle),Math.cos(angle));
    const hotAngle=()=>state.angle+offsets[section];
    const angleGap=()=>wrapAngle(goal-hotAngle());
    const stopGap=()=>wrapAngle(angleGap()-state.spin*Math.abs(state.spin)/(2*brakeRate));
    const hotWindow=()=>5.4+levels[striker]*.20;
    const onWheels=()=>atPads(state.actors,wheels,.56);
    const reach=()=>.53+levels[striker]*.038+({rope:.28,pickaxe:.11,shield:-.07,barrel:.22}[ids[striker]]??0);
    const ready=()=>Math.hypot(state.actors[striker].x-station[0],state.actors[striker].y-station[1])<=reach();
    const solid=(x,z)=>!boss&&[bench,plinth].some(b=>Math.abs(x-b.x)<b.width/2+.18&&Math.abs(z-b.z)<b.depth/2+.18);

    function heat(next){
      if(next){
        striker=(first+state.complete)%2;
        const front=random()<.5?1:-1;
        goal=front*(striker===0?Math.PI-.73:.73);
        section=state.complete;
        const orientation=random()<.5?1:-1;
        if(!section)state.angle=orientation*Math.PI/2;
        else if(Math.abs(angleGap())<.82)goal=-goal;
      }else goal=-goal;
      station=pointAt(goal,2.49);
      Object.assign(state,{phase:'turn',turn:[0,0],spin:0,precision:false,swing:null});
      passedMark=false;
      timer=0;
      tool=resetWork();
    }
    heat(true);

    function warp(notice){
      state.errors++;
      state.miss=1.55;
      state.notice=notice;
    }

    function view(){
      const turning=state.phase==='turn', wheelsNear=onWheels(), alignment=Math.abs(angleGap())<=tolerance;
      const brake=Math.abs(stopGap())<=brakeCue;
      const pads=wheels.map((wheel,i)=>!turning&&i===striker?station:wheel);
      const near=wheelsNear.map((on,i)=>!turning&&i===striker?ready():on);
      const contexts=[null,null], toolRequests=[null,null];
      const prompts=near.map((on,i)=>{
        if(state.complete>=needed||state.flash)return null;
        if(turning){
          if(!on)return {player:i,key:moveKeys[i],label:'내 손잡이로'};
          const dirs=i?'←/→':'A/D';
          return brake?{player:i,key:dirs+' 놓기',label:'둘이 같이 멈추기'}:
            {player:i,key:actionKeys[i]+' 꾹 + '+dirs,label:'같은 방향으로 돌리기'};
        }
        if(i!==striker)return {player:i,label:(striker+1)+'P 타격 차례'};
        if(state.swing&&!state.swing.impact)return {player:i,label:'내리치는 중'};
        if(!on)return {player:i,key:moveKeys[i],label:'빛나는 타격 자리로'};
        const id=ids[i];
        contexts[i]=id==='bucket'&&!tool.filled?'forgeFill':'forgeHit';
        if(id==='bucket'&&tool.filled&&tool.pressed)return {player:i,key:'ENTER 놓고 다시',label:'물 망치 내리치기'};
        toolRequests[i]=id==='rope'&&tool.pressed?'letGo':workRequest(id,tool);
        return {player:i,key:actionKeys[i],label:'달궈진 곳 치기',ready:true};
      });
      return {mode,state,needed,mission,pads,near,contexts,toolRequests,prompts,prompt:prompts[striker],
        work:{striker,direction:Math.sign(stopGap()),goal,station,wheelsNear,reach:reach(),alignment,brake,tolerance,
          hot:pointAt(hotAngle(),plateRadius*[.80,.70,.49][section]),plateAngle:state.angle,meter:timer/hotWindow(),
          charge:tool.pressed?tool.age/(chargeTime[ids[striker]]??.25):0,armed:tool.pressed,filled:tool.filled,
          shape:{drawn:state.complete/needed,warp:1-Math.exp(-state.errors*.29)}}};
    }

    return {
      rule:mission.rule,verb:mission.description,duration:60,progress:()=>state.complete/needed,view,
      tick(dt,{p1=empty,p2=empty}={}) {
        state.elapsed+=dt;
        state.miss=Math.max(0,state.miss-dt);
        if(state.swing)state.swing.age+=dt;
        if(state.swing?.impact&&state.swing.age>swingTime+.35)state.swing=null;
        if(state.complete>=needed){
          state.flash=Math.max(0,state.flash-dt);
          return 'win';
        }
        if(state.flash){
          state.flash=Math.max(0,state.flash-dt);
          if(!state.flash)heat(true);
          return;
        }
        const inputs=[p1,p2], near=onWheels(), turning=state.phase==='turn';
        const pending=state.swing&&!state.swing.impact;
        inputs.forEach((input,i)=>{
          const gripping=turning&&near[i]&&input.held;
          const rolling=pending&&state.swing.hit&&i===striker&&ids[i]==='barrel';
          const move=gripping||pending&&i===striker?
            {...input,x:rolling?-Math.cos(goal):0,y:rolling?-Math.sin(goal):0}:input;
          const a=state.actors[i];
          const x=a.x,z=a.y;
          walk(a,move,dt*(4.65+levels[i]*.18),dt,i?[divider,4.55]:[-4.55,-divider],[-edge,edge]);
          if(solid(a.x,z))a.x=x;
          if(solid(a.x,a.y))a.y=z;
          const radius=Math.hypot(a.x,a.y);
          if(radius<centerRadius){a.x*=centerRadius/radius;a.y*=centerRadius/radius;}
        });
        if(turning){
          state.turn=inputs.map((input,i)=>near[i]&&input.held&&Math.abs(input.x??0)>.5?Math.sign(input.x):0);
          const [left,right]=state.turn;
          const drive=left===right?left:0, wanted=drive*(state.precision?.46:1.04);
          const rate=!drive||state.spin*drive<0?brakeRate:1.95;
          const next=state.spin+bounds(wanted-state.spin,-rate*dt,rate*dt);
          const before=angleGap();
          state.angle=wrapAngle(state.angle+(state.spin+next)*dt*.5);
          state.spin=next;
          const gap=angleGap();
          passedMark||=before*gap<0&&Math.abs(before-gap)<Math.PI;
          if(left||right||next)return;
          if(Math.abs(gap)>tolerance){
            if(passedMark)state.precision=true;
            return;
          }
          state.phase='strike';
          timer=hotWindow();
          return;
        }
        timer=Math.max(0,timer-dt);
        if(pending&&state.swing.age>=swingTime){
          const swing=state.swing;
          swing.impact=true;
          swing.hit&&=timer>0;
          window.HellApp?.sound?.(swing.hit?'forgeClang':'forgeMiss');
          if(swing.hit){
            state.complete++;
            state.miss=0;
            state.flash=.52;
            return state.complete===needed?'win':undefined;
          }
          if(timer)warp('헛쳤어요 · 쇠가 휘었어요');
        }
        if(!timer){
          warp('식었어요 · 다시 돌려요');
          heat(false);
        }else if(!pending){
          const input=inputs[striker], close=ready();
          if(!close)tool=resetWork();
          const action=input.action||input.held&&!tool.pressed, id=ids[striker];
          if(close&&id==='bucket')tool.pressed=!!input.held;
          if(close?workAction(id,tool,{...input,action},dt):input.action)
            state.swing={player:striker,age:0,hit:close,impact:false};
        }
      }
    };
  }

  function buildPrison(mode, forms, random, needed, boss) {
    const missions=[
      {rule:'도깨비 야바위',tip:'유령을 쳐서 열쇠를 보고, 바뀐 자리를 따라가요.'},
      {rule:'맞물림 금고'},
      {rule:'영혼 올가미',tip:'핵 양쪽 고리를 잡고, 주황색 탄 길을 피해 빛나는 홈으로 같이 움직여요.'}
    ];
    const duration=60, tau=2*Math.PI, fixedPads=[[310,357],[650,357]];
    const pinSweep=1.4, pinBand=[.42,.78];
    const order=[0,1,2].filter(id=>!boss||id!==mode);
    for(let i=order.length-1;i>0;i--){
      const j=Math.floor(random()*(i+1));
      [order[i],order[j]]=[order[j],order[i]];
    }
    if(boss)order.unshift(mode);
    const state={complete:0,elapsed:0,timeLeft:duration,flash:0,notice:0,keyFrom:null,lost:false,
      actors:[actor([222,370]),actor([738,370])]};
    const levels=forms.map(strength), [blade,wand]=forms.map(form=>form.id);
    const reach=[65+levels[0]*3+({pickaxe:14,rope:39,shield:-9,barrel:17}[blade]??0),
      86+levels[1]*3+({torch:8,bucket:14}[wand]??0)];
    const detent=blade==='rope'?Math.PI/8:blade==='pickaxe'||blade==='barrel'?Math.PI/6:0;
    const torch=wand==='torch', bucket=wand==='bucket', flameTime=.22;
    const shieldTime=.28, rollSpeed=355, bumpRadius=24;
    let keeper, swap;

    function nextPin() {
      state.notch=(state.dial+1.40+random()*1.32)%tau;
    }

    function begin(target) {
      Object.assign(state,{target,age:0,phase:['roam','dial','lariat'][target],notice:0,message:'',ghosts:[],
        pins:0,dial:0,notch:0,turning:false,primed:0,soul:null,ghostTag:null,ghostStop:null,ghostRoll:null,carrier:null});
      if(target===0){
        keeper=Math.floor(random()*5);
        state.ghosts=Array.from({length:5},(_,id)=>{
          const angle=(id+.35+random()*.32)*tau/5;
          return {id,x:200+id*140,y:246+random()*126,vx:Math.cos(angle)*94,vy:Math.sin(angle)*65};
        });
      }
      if(target===1)nextPin();
      if(target===2){
        const x=random()<.5?350:610,y=random()<.5?250:362;
        state.soul={core:[480,306],sockets:[[x,y],[960-x,612-y]],slot:0,seat:0,grips:[false,false],
          efforts:[[0,0],[0,0]],moving:false,work:[resetWork(),resetWork()],bolt:null,stun:0};
      }
    }
    begin(order[0]);

    const aligned=()=>Math.abs(Math.atan2(Math.sin(state.dial-state.notch),Math.cos(state.dial-state.notch)))<=.30;
    const pinReady=()=>state.phase==='pin'&&state.age>=pinBand[0]*pinSweep&&state.age<=pinBand[1]*pinSweep;
    const ghostNearest=a=>state.ghosts.reduce((best,g)=>
      !best||Math.hypot(g.x-a.x,g.y-a.y)<Math.hypot(best.x-a.x,best.y-a.y)?g:best,null);

    function vaultTip(contexts){
      const {label,key}=window.HellFormTools;
      const left=label(forms[0],contexts[0],'금빛 홈에 맞춰 놓기');
      const leftKey=key(0,blade==='sword'?'hold':'tap');
      const right=label(forms[1],contexts[1],'민트 칸에서 핀 꽂기');
      const rightKey=key(1,torch?(state.primed<1?'hold':'letGo'):'tap');
      return '1P '+leftKey+' · '+left+' / 2P '+rightKey+' · '+right;
    }

    const lid=(s)=>s.sockets[Math.min(s.slot,1)];
    const holdLink=id=>!['pickaxe','rope','barrel','torch','bucket'].includes(id);
    const soulPads=([x,y])=>[[x-105,y],[x+105,y]];
    const soulReach=(i)=>30+levels[i]*2+({rope:21,pickaxe:9,barrel:14,shield:-3}[forms[i].id]??0);
    const soulNear=(pads)=>pads.map(([x,y],i)=>Math.hypot(state.actors[i].x-x,state.actors[i].y-y)<=soulReach(i));
    const matching=(a,b)=>Math.sign(a)===Math.sign(b)?Math.sign(a):0;

    function soulBolt(dt,s,linked){
      s.stun=Math.max(0,s.stun-dt);
      const socket=lid(s);
      if(linked&&s.bolt?.slot!==s.slot){
        const direction=socket[0]>s.core[0]?-1:1;
        s.bolt={slot:s.slot,y:socket[1],x:direction<0?807:153,direction,radius:24,warning:.78,spent:false};
      }
      const bolt=s.bolt;
      if(!bolt||bolt.spent)return;
      if(bolt.warning>0){
        bolt.warning=Math.max(0,bolt.warning-dt);
        return;
      }
      const from=bolt.x;
      bolt.x=bounds(from+bolt.direction*510*dt,153,807);
      const minX=Math.min(from,bolt.x)-17, maxX=Math.max(from,bolt.x)+17;
      if([s.core,...state.actors.map(a=>[a.x,a.y])].some(([x,y])=>x>=minX&&x<=maxX&&Math.abs(y-bolt.y)<=bolt.radius)){
        s.stun=2.1;
        bolt.spent=true;
        feedback('영혼탄에 맞았어요 · 줄은 그대로!',s.stun);
        window.HellApp?.sound?.('hit');
      }else if(bolt.x===(bolt.direction<0?153:807))bolt.spent=true;
    }

    function soulTick(dt,inputs){
      const s=state.soul, pads=soulPads(s.core);
      const near=soulNear(pads), before=s.grips.slice();
      s.moving=false;
      inputs.forEach((input,i)=>{
        const a=state.actors[i], id=forms[i].id, work=s.work[i];
        const maintain=holdLink(id);
        if(s.grips[i]&&maintain&&!input.held)s.grips[i]=false;
        else if(!s.grips[i]&&near[i]){
          const grab=input.held&&(input.action||!(input.x||input.y));
          if(id==='shield'&&grab)work.pressed=true;
          s.grips[i]=maintain&&id!=='shield'?!!grab:workAction(id,work,input,dt);
          if(s.grips[i])Object.assign(work,resetWork());
        }else if(!s.grips[i])Object.assign(work,resetWork());
        const rolling=id==='barrel'&&s.grips[i]&&Math.hypot(a.x-pads[i][0],a.y-pads[i][1])>12;
        const move=rolling?{...input,x:Math.sign(pads[i][0]-a.x),y:Math.sign(pads[i][1]-a.y)}:
          s.grips[i]?{...input,x:0,y:0}:input;
        walk(a,move,dt*(rolling?300:224+levels[i]*10),dt,[153,807],[218,392]);
      });
      const linked=s.grips.every(Boolean);
      s.efforts=inputs.map(({x=0,y=0},i)=>s.grips[i]&&before[i]?[Math.sign(x),Math.sign(y)]:[0,0]);
      soulBolt(dt,s,linked);
      if(!linked||s.stun){
        s.seat=0;
        return;
      }
      const target=lid(s);
      if(Math.hypot(s.core[0]-target[0],s.core[1]-target[1])<=16){
        s.seat+=dt;
        if(s.seat>=.24){
          s.slot++;
          s.seat=0;
          window.HellApp?.sound?.('note'+s.slot);
          if(s.slot===2)finish(1,s.core.slice());
        }
        return;
      }
      const [p1,p2]=s.efforts;
      const dx=matching(p1[0],p2[0]),dy=matching(p1[1],p2[1]);
      const step=dt*(129+3*(levels[0]+levels[1]))/(dx&&dy?Math.SQRT2:1);
      const x=bounds(s.core[0]+dx*step,290,670)-s.core[0], y=bounds(s.core[1]+dy*step,244,368)-s.core[1];
      s.core[0]+=x;s.core[1]+=y;
      s.moving=!!(x||y);
      for(const a of state.actors){
        a.x=bounds(a.x+x,153,807);a.y=bounds(a.y+y,218,392);a.moving||=s.moving;
      }
    }

    function view() {
      const {target,phase,flash,complete}=state, mission=missions[target];
      if(target===0){
        const ghosts=state.ghosts.map(({id,x,y})=>({id,x,y,key:phase==='reveal'&&id===keeper}));
        const nearby=state.actors.map(ghostNearest);
        const near=nearby.map((g,i)=>Math.hypot(g.x-state.actors[i].x,g.y-state.actors[i].y)<=reach[i]);
        const open=phase==='roam'||phase==='choose', playing=!flash&&complete<needed&&!state.lost;
        const acting=i=>!!state.ghostStop||i===0&&!!state.ghostRoll;
        const toolRequests=near.map((close,i)=>playing&&open&&close&&!acting(i)?(i===0&&blade==='rope'?'release':'tap'):null);
        const prompts=near.map((close,player)=>!playing?null:!open?
          {player,label:phase==='reveal'?'열쇠를 기억해요':'유령을 따라봐요'}:
          acting(player)?{player,label:state.ghostStop?'유령을 붙잡는 중':'굴러가는 중'}:
          {player,key:close?actionKeys[player]:moveKeys[player],label:close?'유령 치기':'유령에게 가까이',ready:close});
        return {mode:target,state,needed,mission,ghosts,contexts:['ghost','ghost'],pads:nearby.map(g=>[g.x,g.y]),near,prompts,
          prompt:prompts.find(p=>p?.ready)??prompts[0],toolRequests};
      }
      if(target===2){
        const s=state.soul,pads=soulPads(s.core),near=soulNear(pads),socket=lid(s);
        const both=s.grips.every(Boolean);
        const playing=!flash&&complete<needed&&!state.lost;
        const requests=[null,null],contexts=[null,null];
        const prompts=near.map((on,player)=>{
          if(!playing)return null;
          const id=forms[player].id, hold=holdLink(id), tool=s.work[player];
          if(s.grips[player]){
            const holdKey=hold?actionKeys[player]+' 꾹':null;
            return {player,key:both?[holdKey,moveKeys[player]].filter(Boolean).join(' + '):holdKey,
              label:both?'같이 홈으로!':hold?'짝이 잡을 때까지 유지':'잡았어요 · 짝 기다리기'};
          }
          if(!on)return {player,key:moveKeys[player],label:'내 색 고리로'};
          requests[player]=hold?'hold':workRequest(id,tool);
          contexts[player]=id==='bucket'&&!tool.filled?'soulFill':'soulGrip';
          return {player,key:actionKeys[player],label:'올가미 잡기',ready:true};
        });
        return {mode:target,state,needed,mission,contexts,pads,near,prompts,toolRequests:requests,
          prompt:prompts.find(p=>p?.ready)??prompts[0],soul:{core:s.core,socket,grips:s.grips,slot:s.slot,
            sockets:s.sockets,efforts:s.efforts,moving:s.moving,seating:s.seat>0,stun:s.stun,
            bolt:s.bolt&&!s.bolt.spent&&s.bolt.slot===s.slot?{...s.bolt}:null}};
      }
      const near=atPads(state.actors,fixedPads,31);
      const pinning=phase==='pin', ready=pinReady();
      const requests=[phase==='dial'?(detent||blade==='shield'?'tap':'hold'):null,
        torch?ready&&state.primed>=1?'letGo':'hold':bucket?!state.primed||ready?'tap':null:ready?'tap':null];
      const contexts=[blade==='shield'&&state.turning?'wedge':'dial',
        (torch||bucket)&&(!ready||state.primed<1)?'prime':'pin'];
      const waiting=[pinning?'고정 완료':'다시 맞출 준비',pinning?'민트 칸 기다리기':'금빛 홈 대기'];
      const cues=boardCues(state,needed,fixedPads,near,requests.map((intent,i)=>near[i]?intent:null),Number(pinning),
        ['손잡이 돌리기','지금 핀 꽂기'],{destinations:['손잡이 자리','핀 자리'],
          waiting:waiting.map((label,i)=>near[i]&&!requests[i]?label:null)});
      if(!flash&&complete<needed&&near[0]&&!detent&&blade!=='shield'&&phase==='dial'&&aligned()&&state.turning)
        Object.assign(cues.prompts[0],{key:'SPACE 놓기',hold:false,label:'여기서 멈추기'});
      const vault=pinning?{progress:bounds(state.age/pinSweep,0,1),band:pinBand,ready}:null;
      return {mode:target,state,needed,mission:{...mission,tip:vaultTip(contexts)},vault,contexts,...cues};
    }

    function feedback(message,duration=.86){
      state.message=message;
      state.notice=duration;
    }

    function missPin(message){
      Object.assign(state,{phase:'jam',age:0,dial:(state.notch-.71+tau)%tau,turning:false});
      feedback(message);
    }

    function finish(i,from) {
      state.carrier=i;
      state.keyFrom=from;
      state.complete++;
      state.flash=.66;
    }

    function startSwap(first) {
      const a=first?keeper:Math.floor(random()*5), b=(a+1+Math.floor(random()*4))%5;
      const p=state.ghosts[a], q=state.ghosts[b];
      swap={p,q,px:p.x,py:p.y,qx:q.x,qy:q.y};
    }

    function tagGhost(player,ghost){
      const {x,y}=state.actors[player];
      state.ghostTag={id:ghost.id,player,at:state.elapsed,from:[x,y]};
    }

    function resolveGhost(player,ghost,phase){
      state.ghostRoll=null;
      tagGhost(player,ghost);
      if(phase==='choose'&&ghost.id===keeper)finish(player,[ghost.x,ghost.y]);
      else Object.assign(state,{phase:'reveal',age:0});
    }

    function barrelContact(dt,action,nearest){
      const mover=state.actors[0];
      if(action&&!state.ghostRoll){
        const dx=nearest.x-mover.x, dy=nearest.y-mover.y, distance=Math.hypot(dx,dy);
        if(distance<=bumpRadius)return nearest;
        if(distance<=reach[0])state.ghostRoll={dx:dx/distance,dy:dy/distance,left:reach[0],from:[mover.x,mover.y]};
      }
      const roll=state.ghostRoll;
      if(!roll)return null;
      const step=Math.min(roll.left,rollSpeed*dt);
      const x=bounds(mover.x+roll.dx*step,153,807),y=bounds(mover.y+roll.dy*step,218,392);
      const length=Math.hypot(x-mover.x,y-mover.y);
      if(!length){state.ghostRoll=null;return null;}
      const ux=(x-mover.x)/length,uy=(y-mover.y)/length;
      let hit=null, travel=length;
      for(const ghost of state.ghosts){
        const dx=ghost.x-mover.x,dy=ghost.y-mover.y,along=dx*ux+dy*uy, side=dx*uy-dy*ux;
        if(Math.abs(side)>bumpRadius)continue;
        const radius=Math.sqrt(bumpRadius*bumpRadius-side*side);
        const contact=Math.max(0,along-radius);
        if(along+radius>=0&&contact<=travel){hit=ghost;travel=contact;}
      }
      mover.x+=ux*travel;mover.y+=uy*travel;mover.moving=true;mover.action=.74;
      roll.left-=step;
      if(hit||roll.left<=0)state.ghostRoll=null;
      return hit;
    }

    function ghostTick(dt,inputs) {
      const {phase,ghosts}=state;
      if(phase==='reveal'){
        if(state.age>=.68){
          Object.assign(state,{phase:'shuffle',age:0,swaps:0,ghostTag:null});
          startSwap(true);
        }
        return;
      }
      if(phase==='shuffle'){
        const {p,q,px,py,qx,qy}=swap, t=bounds(state.age/.36,0,1), bow=27*Math.sin(Math.PI*t);
        p.x=px+(qx-px)*t;p.y=py+(qy-py)*t-bow;
        q.x=qx+(px-qx)*t;q.y=qy+(py-qy)*t+bow;
        if(t===1){
          state.age=0;
          if(++state.swaps===3)state.phase='choose';
          else startSwap(false);
        }
        return;
      }
      const slow=phase==='choose'?.38:1;
      const stop=state.ghostStop;
      for(const g of ghosts){
        if(g.id===stop?.id)continue;
        g.x+=g.vx*dt*slow;g.y+=g.vy*dt*slow;
        if(g.x<177||g.x>783){g.vx*=-1;g.x=bounds(g.x,177,783);}
        if(g.y<241||g.y>383){g.vy*=-1;g.y=bounds(g.y,241,383);}
      }
      for(let i=0;i<ghosts.length;i++)for(let j=i+1;j<ghosts.length;j++){
        const a=ghosts[i],b=ghosts[j],dx=b.x-a.x,dy=b.y-a.y,d=Math.hypot(dx,dy);
        if(d>=43)continue;
        const push=(43-d)*.5, ux=d?dx/d:1, uy=d?dy/d:0;
        if(a.id!==stop?.id){a.x=bounds(a.x-push*ux,177,783);a.y=bounds(a.y-push*uy,241,383);}
        if(b.id!==stop?.id){b.x=bounds(b.x+push*ux,177,783);b.y=bounds(b.y+push*uy,241,383);}
      }
      if(stop){
        if(state.elapsed-stop.at>=shieldTime){
          state.ghostStop=null;
          resolveGhost(0,ghosts[stop.id],phase);
        }
        return;
      }
      const hits=state.actors.map((a,i)=>{
        const g=ghostNearest(a);
        if(i===0&&blade==='barrel')return barrelContact(dt,inputs[0].action,g);
        return (i===0&&blade==='rope'?inputs[i].release:inputs[i].action)&&Math.hypot(g.x-a.x,g.y-a.y)<=reach[i]?g:null;
      });
      const scorer=phase==='choose'?hits.findIndex(g=>g?.id===keeper):-1;
      const player=scorer>=0?scorer:hits.findIndex(Boolean);
      if(player<0)return;
      if(player===0&&blade==='shield'){
        state.ghostStop={id:hits[0].id,at:state.elapsed};
        tagGhost(0,hits[0]);
      }else{
        resolveGhost(player,hits[player],phase);
      }
    }

    return {
      rule:'열쇠 세 개',verb:'유령, 금고, 영혼 올가미에서 열쇠를 하나씩 찾아요.',duration,progress:()=>state.complete/needed,view,
      tick(dt,{p1=empty,p2=empty}={}) {
        if(state.complete>=needed){
          if(!boss&&state.flash){
            state.flash=Math.max(0,state.flash-dt);
            state.elapsed+=dt;
            if(state.flash)return;
          }
          return 'win';
        }
        if(state.lost)return 'lose';
        if(!boss){
          dt=Math.min(dt,state.timeLeft);
          state.timeLeft=Math.max(0,state.timeLeft-dt);
        }
        state.elapsed+=dt;
        state.age+=dt;
        state.notice=Math.max(0,state.notice-dt);
        const inputs=[p1,p2];
        const {target,phase}=state;
        if(state.flash){
          state.flash=Math.max(0,state.flash-dt);
          if(!state.flash)begin(order[state.complete]);
        }else if(target===2){
          soulTick(dt,inputs);
        }else{
          inputs.forEach((input,i)=>{
            if(i===0&&state.ghostRoll)return;
            const mover=state.actors[i], step=(224+levels[i]*10)*dt;
            const area=target===0?[153,807]:i?[530,807]:[153,430];
            const home=bounds(mover.x,...area)-mover.x;
            if(home)walk(mover,{...input,x:Math.sign(home),y:0},Math.min(step,Math.abs(home)),dt,[153,807],[218,392]);
            else walk(mover,input,step,dt,area,[218,392]);
          });
          if(target===0)ghostTick(dt,inputs);
          else{
            const close=atPads(state.actors,fixedPads,31);
            const charge=state.primed;
            if(torch)state.primed=close[1]&&p2.held?Math.min(1,charge+dt/flameTime):0;
            if(bucket&&close[1]&&p2.action&&!charge)state.primed=1;
            const pin=close[1]&&(torch?p2.release&&charge>=1:bucket?p2.action&&charge>=1:p2.action);
            if(phase==='dial'){
              const turning=close[0]&&(blade==='shield'?(p1.action?!state.turning:state.turning):!detent&&!!p1.held);
              if(turning)state.dial=(state.dial+dt*(blade==='shield'?1.32:2.04))%tau;
              if(detent&&close[0]&&p1.action)state.dial=(state.dial+detent)%tau;
              if(close[0]&&!turning&&(detent?p1.action:state.turning)&&aligned())
                Object.assign(state,{phase:'pin',age:0,notice:0});
              state.turning=turning;
            }else if(phase==='jam'){
              if(state.age>=.38)state.phase='dial';
            }else if(state.age>=pinSweep){
              missPin('핀을 놓쳤어요');
            }else if(pin){
              if(bucket)state.primed=0;
              if(!pinReady())missPin(state.age<pinBand[0]*pinSweep?'아직 일러요':'핀을 놓쳤어요');
              else if(++state.pins===2)finish(1,[480,257]);
              else {
                state.phase='dial';
                nextPin();
              }
            }
          }
        }
        if(state.complete>=needed)return boss?'win':undefined;
        if(!boss&&!state.timeLeft){state.lost=true;return 'lose';}
      }
    };
  }

  const buildMineTrial = (mode,forms,random,needed)=>window.HellRunawayCart?.createTrial
    ? window.HellRunawayCart.createTrial(mode,forms,random,needed)
    : buildMine(mode,forms,random,needed);
  const builders = [buildMineTrial,buildForge,buildPrison].map((build,stage)=>
    (mode,forms,...args)=>window.HellFormTools.wrap(stage,mode,forms,build(mode,forms,...args)));

  function seeded(seed) {
    let word = (Number(seed) >>> 0) || 0x83a17;
    return () => {
      word ^= word << 13;
      word ^= word >>> 17;
      word ^= word << 5;
      return (word >>> 0) / 4294967296;
    };
  }

  function bossBattle(forms, seed, recipes) {
    const random=seeded(seed), costumeRandom=seeded((Number(seed)>>>0)^0x64afd21b);
    const boardForms=weapons.map((weapon,i)=>({...weapon,level:forms[i].level??0}));
    const duration=90, turnDuration=1.34, finaleDuration=1.45, impactDuration=.28;
    const countDuration=3, closeDuration=.90, turnWarning=1.82, curseWarning=1.76;
    const needed = 2, totalNeeded = builders.length * needed;
    const tasks = [
      ['mine-run','mine-wards','mine-skeletons'],
      ['forge-anvil'],
      ['prison-ghost','prison-vault','prison-aegis'],
    ];
    const players = ['p1','p2'];
    let timeLeft=duration, elapsed=0, stage=0, rotation=0, phase='countdown';
    const visitLimit=()=>stage===1?17:11.5;
    let turn=null, spell=null, impact=null, closing=null, spellCount=0, endTime=0;
    let countdownLeft=countDuration, talk=null, talkSerial=0;
    let lastSpellAt = 0, nextSpellAt = 27;
    let visitTime = 0, visitUnits = 0, waiting = [false,false];
    const sectors = builders.map((_,index)=>{
      const recorded = recipes?.[index];
      const chosen=Math.floor(random()*tasks[index].length);
      const mode = Number.isInteger(recorded)&&recorded>=0&&recorded<tasks[index].length
        ? recorded
        : chosen;
      const challenge = builders[index](mode,boardForms,random,needed,true);
      const state = challenge.view().state;
      return {index,mode,challenge,state,visits:Number(index===stage),actors:actorTargets(index,state),sealed:false};
    });
    const spellAt = 1 + Math.floor(random()*3);

    const isCleared = sector => sector.state.complete >= needed;
    const totalDone = () => sectors.reduce((sum,sector)=>sum+sector.state.complete,0);
    const hasInput = input => !!(input?.held || input?.action || input?.jump || input?.movementHeld || input?.x || input?.y ||
      input?.left || input?.right || input?.up || input?.down);

    function actorTargets(index,state) {
      if(index===2)return state.actors.map(({x,y,moving,action})=>({
        x:bounds((x-153)/654,0,1),y:bounds((y-218)/187,0,1),moving,action
      }));
      if(index===1)return state.actors.map(({x,y,moving,action})=>({
        x:.50+x*forgeLayout.boardScale/6.8,y:(forgeLayout.boardDepth+y*forgeLayout.boardScale-4.66)/2.05,moving,action
      }));
      const lane=bounds(Number(state.lane)||0,0,2);
      return [{x:.37+.09*(lane-1),y:.83},{x:.63+.09*(lane-1),y:.83}];
    }

    function placeActors(sector,dt,input) {
      const targets = actorTargets(sector.index,sector.state);
      const tools = sector.challenge.view().tools;
      sector.actors = targets.map((want,i)=>{
        const tool = tools?.[i];
        const windup = tool?.engaged ? .15+.5*tool.progress : 0;
        const action = Math.max(want.action||0,sector.state.pulse?.[i]??0,tool?.fired??0,windup,input[players[i]]?.held?.25:0);
        if(sector.index!==0)return {...want,action};
        const {x,y} = sector.actors[i];
        const shiftX = want.x-x, shiftY = want.y-y, distance = Math.hypot(shiftX,shiftY);
        const step = distance ? Math.min(1,2.4*dt/distance) : 0;
        return {x:x+shiftX*step,y:y+shiftY*step,moving:distance>.01,action};
      });
    }

    function turnDestination(){
      const neighbours=[-1,1].map(direction=>({direction,to:(stage+direction+3)%3}))
        .filter(({to})=>!isCleared(sectors[to]));
      if(!neighbours.length)return null;
      const fewest=Math.min(...neighbours.map(({to})=>sectors[to].visits));
      const choices=neighbours.filter(({to})=>sectors[to].visits===fewest);
      return {...choices[Math.floor(random()*choices.length)],from:stage};
    }

    function announce(kind,seconds,destination){
      talk={...destination,kind,step:0,serial:++talkSerial,start:elapsed,duration:seconds};
    }

    function announceTurn(seconds=turnWarning){
      const destination=turnDestination();
      if(!destination)return;
      announce('turn',seconds,destination);
    }

    function command(){
      talk={...talk,step:1,start:elapsed,duration:1.22};
    }

    function viewTalk(){
      if(!talk)return null;
      const {start,...line}=talk;
      const age=Math.max(0,elapsed-start);
      return {...line,age,progress:Math.min(1,age/line.duration),text:window.HellWitchDialogue?.line(line)};
    }

    function startTurn(){
      const {direction,from,to}=talk;
      command();
      turn={direction,from,to,progress:0};
      phase='turn';
    }

    function enterActive(input){
      phase='active';
      visitTime=0;
      visitUnits=sectors[stage].state.complete;
      waiting=players.map(key=>hasInput(input[key]));
    }

    function startClosing(){
      if(sectors.some(other=>other.index!==stage&&!isCleared(other))){
        const closeTime=spell?Math.max(closeDuration,window.HellDemoTransform3D.timeline.duration-spell.time):closeDuration;
        if(!talk)announceTurn(closeTime);
        else talk.duration=Math.min(talk.duration,elapsed-talk.start+closeTime);
      }
      phase='closing';
      closing={stage,progress:0};
    }

    function startSpell(){
      command();
      spell=window.HellDemoCampaign.createSpell(stage,forms,costumeRandom);
      const chargeStart=Math.max(0,(window.HellDemoTransform3D.timeline.cast??1.04)-.32);
      window.HellDemoCampaign.seekSpell(spell,chargeStart);
      spell.actors=sectors[stage].actors.map(actor=>({...actor}));
      visitUnits=sectors[stage].state.complete;
      visitTime=Math.min(visitTime,visitLimit()-4.5);
      spellCount++;
      lastSpellAt=duration-timeLeft;
      nextSpellAt=lastSpellAt+18+random()*5;
    }

    function spellReady(done){
      if(spellCount>=3||isCleared(sectors[stage])||timeLeft<=curseWarning+window.HellDemoTransform3D.timeline.duration)return false;
      const activeTime=duration-timeLeft;
      if(!spellCount)return done>=spellAt||activeTime>=nextSpellAt;
      const finalSealReady=spellCount===1&&done===totalNeeded-1&&activeTime-lastSpellAt>=14;
      return finalSealReady||activeTime>=nextSpellAt;
    }

    function advanceSpell(wall){
      if(!spell)return;
      const {bind,duration:spellDuration}=window.HellDemoTransform3D.timeline;
      const before=spell.time, next=Math.min(spellDuration,before+wall);
      window.HellDemoCampaign.seekSpell(spell,next);
      spell.actors=sectors[stage].actors.map(actor=>({...actor}));
      if(before<bind&&next>=bind){
        forms[spell.player]={...spell.result,level:forms[spell.player].level??0};
      }
      if(next>=spellDuration)spell=null;
    }

    function view(result) {
      const terminal=result==='win'||result==='lose'||phase==='won'||phase==='lost';
      return {
        forms:forms.slice(),elapsed,timeLeft,stage,active:stage,totalDone:totalDone(),totalNeeded,
        phase:result==='win'?'won':result==='lose'?'lost':phase,
        rotation:rotation+(turn?turn.direction*turn.progress:0),turn:turn&&{...turn},
        spell:terminal?null:spell&&{...spell},witchTalk:terminal?null:viewTalk(),visitTime,visitLimit:visitLimit(),waiting:waiting.slice(),
        holdingSeal:phase==='active'&&isCleared(sectors[stage]),
        countdown:phase==='countdown'?Math.max(1,Math.ceil(countdownLeft-1e-8)):null,
        countdownProgress:phase==='countdown'?1-countdownLeft/countDuration:0,
        closing:closing&&{...closing},
        impact:impact&&elapsed-impact.at<impactDuration?{...impact,fade:1-(elapsed-impact.at)/impactDuration}:null,
        endTime:result==='win'?finaleDuration:endTime,finaleDuration,
        result:result??(phase==='won'?'win':phase==='lost'?'lose':undefined),
        sectors:sectors.map(sector=>{
          const frame=sector.challenge.view(), prison=sector.index===2;
          return {...frame,stage:sector.index,name:rooms[sector.index],
            taskId:tasks[sector.index][frame.mode],rule:prison?frame.mission.rule:sector.challenge.rule,
            complete:sector.state.complete,cleared:isCleared(sector),progress:sector.challenge.progress(),
            visits:sector.visits,sealed:sector.sealed,
            actors:sector.actors.map(actor=>phase==='active'&&stage===sector.index?actor:{...actor,moving:false,action:0}),
          };
        }),
      };
    }

    return {
      name:'마녀의 회전 결계',
      verb:'정면의 판마다 두 번 성공하세요.',
      duration,
      sword:'WASD · 이동 / SPACE · 도구 사용',
      wand:'방향키 · 이동 / ENTER · 도구 사용',
      cues(){
        if(phase==='turn'||phase==='countdown')return ['키 놓기','키 놓기'];
        if(phase!=='active')return ['',''];
        const {challenge}=sectors[stage];
        const hint=stage===0?challenge.view().jumpCue:null;
        return challenge.cues().map((cue,i)=>waiting[i]?'키 놓기':
          i===0&&hint&&!hint.ready?'W / S · 속도 조절':cue);
      },
      progress:()=>totalDone()/totalNeeded,
      view,
      tick(dt,input={},wallElapsed=dt){
        if(phase==='won')return 'win';
        if(phase==='lost')return 'lose';
        const wall=Math.max(0,wallElapsed);
        elapsed+=wall;
        if(talk?.step===1&&elapsed-talk.start>=talk.duration)talk=null;

        if(phase==='finishing'){
          endTime=Math.min(finaleDuration,endTime+wall);
          if(endTime<finaleDuration)return;
          phase='won';
          return 'win';
        }
        if(phase==='turn'){
          turn.progress=Math.min(1,turn.progress+wall/turnDuration);
          if(turn.progress<1)return;
          stage=turn.to;
          rotation+=turn.direction;
          turn=null;
          sectors[stage].visits++;
          phase='countdown';
          countdownLeft=countDuration;
          return;
        }
        if(phase==='countdown'){
          countdownLeft=Math.max(0,countdownLeft-Math.min(wall,.5));
          if(countdownLeft<=0)enterActive(input);
          return;
        }
        if(phase==='closing'){
          advanceSpell(wall);
          closing.progress=Math.min(1,closing.progress+wall/closeDuration);
          if(closing.progress<1||spell)return;
          sectors[closing.stage].sealed=true;
          closing=null;
          if(totalDone()===totalNeeded)phase='finishing';
          else startTurn();
          return;
        }

        const sector=sectors[stage], accepted={};
        for(const [i,key] of players.entries()){
          if(waiting[i])waiting[i]=hasInput(input[key]);
          else accepted[key]=input[key];
        }
        const earned=isCleared(sector);
        const step=Math.max(0,earned?dt:Math.min(dt,timeLeft));
        if(!earned){
          timeLeft=Math.max(0,timeLeft-wall);
          visitTime+=wall;
        }

        // Keep natural results earned while a warning or a spell is visible.
        // The challenges accept the old form's inputs through the binding tick.
        const completed=sector.state.complete;
        if(earned&&sector.index!==1)sector.state.elapsed+=step;
        else sector.challenge.tick(step,accepted);
        placeActors(sector,step,accepted);
        if(sector.state.complete>completed){
          const {tools}=sector.challenge.view();
          impact={stage,at:elapsed,tools,actors:sector.actors.map(actor=>({...actor}))};
        }

        advanceSpell(wall);

        if(timeLeft===0&&totalDone()<totalNeeded){
          phase='lost';
          talk=null;
          spell=null;
          return 'lose';
        }
        if(spell){
          if(isCleared(sector)&&spell.time>=window.HellDemoTransform3D.timeline.bind)startClosing();
          return;
        }
        if(talk?.kind==='curse'&&talk.step===0){
          if(elapsed-talk.start>=talk.duration)startSpell();
          return;
        }
        if(isCleared(sector)){
          startClosing();
          return;
        }
        if(talk?.kind==='turn'&&talk.step===0){
          if(elapsed-talk.start>=talk.duration)startTurn();
          return;
        }
        const canTurn=sectors.some(other=>other!==sector&&!isCleared(other));
        const dueForTurn=canTurn&&visitTime>=visitLimit()-turnWarning;
        if(spellReady(totalDone())&&(!spellCount||!dueForTurn))announce('curse',curseWarning);
        else if(dueForTurn||canTurn&&sector.state.complete>visitUnits)announceTurn();
      },
      draw(ctx, result) {
        return window.HellDemoWitch3D.draw(ctx,view(result));
      }
    };
  }

  function create(stage, incoming, seed, playedModes, cartPractice) {
    const forms = weapons.map((weapon,i)=>({...weapon,...incoming?.[i]}));
    if(stage===0)return window.HellRunawayCart.create(forms,seed,cartPractice);
    const random = seeded(seed);
    if (stage===3) return bossBattle(forms,seed,playedModes);
    const mode = 0;
    const challenge = builders[stage](mode,forms,random,requirements[stage],false);
    const initialCues=challenge.cues();
    const [sword,wand]=challenge.briefRoles.map((role,i)=>role||initialCues[i]);
    return {
      ...challenge,
      name: rooms[stage] + ' · ' + challenge.rule,
      sword,wand,
      draw(ctx, result, transform, {upgrade}={}) {
        const view = challenge.view();
        if (stage < 2) {
          window.HellDemoMineForge3D.draw(ctx, stage, {...view, forms, transform, upgrade, result});
        } else {
          window.HellDemoPrison3D.draw(ctx,{...view,forms,transform,upgrade});
        }
      }
    };
  }

  window.HellDemoB = {create,forgeLayout};
})();
