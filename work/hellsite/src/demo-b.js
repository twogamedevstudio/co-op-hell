(() => {
  'use strict';

  const empty = Object.freeze({});
  const weapons = [{id:'sword', name:'검'}, {id:'wand', name:'지팡이'}];
  const rooms = ['광산', '대장간', '지하 감옥'];
  const requirements = [3, 3, 3];
  const bounds = (value, lower, upper) => Math.max(lower, Math.min(upper, value));
  const strength = form => bounds(Number(form.level) || 0, 0, 3);
  const family = form => window.HellFormTools.family(form);
  const gesture = form => window.HellFormTools.inputFor(form);
  function soundFeed(){
    let serial=0;
    const quiet=Object.freeze([]);
    return {events:quiet,begin(){this.events=quiet;},emit(sound){
      if(this.events===quiet)this.events=[];
      this.events.push({serial:++serial,sound});
    },
      tool(form){const id=family(form);this.emit('form'+id[0].toUpperCase()+id.slice(1));}};
  }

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
  const actor = ([x,y],i)=>({x,y,moving:false,action:0,motion:'idle',facing:[i?-1:1,0]});
  const atPads = (actors,pads,radius)=>pads.map(([x,y],i)=>Math.hypot(actors[i].x-x,actors[i].y-y)<=radius);

  function walk(actor,input,step,dt,xBounds,yBounds) {
    const x=input.x||0,y=input.y||0,scale=step/Math.max(1,Math.hypot(x,y));
    actor.x=bounds(actor.x+x*scale,...xBounds);
    actor.y=bounds(actor.y+y*scale,...yBounds);
    actor.moving=!!(x||y);
    actor.motion=actor.moving?'walk':'idle';
    if(actor.moving)actor.facing=[x,y];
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

  function buildForge(mode, forms, random, needed, boss, audio) {
    const mission={rule:'펄펄 대장간',description:'손잡이에서 같은 방향으로 돌리고 표식에 멈춰요. 각자 타격 자리에서 박자를 맞추면 합동 강타!'};
    const {wheels,centerRadius,plateRadius,divider,edge,swingTime,bench,plinth}=forgeLayout;
    const state={complete:0,elapsed:0,flash:0,miss:0,errors:0,turn:[0,0],spin:0,precision:false,actors:wheels.map(actor),swings:[null,null],swing:null};
    let levels=forms.map(strength), ids=forms.map(family);
    const modeFor=id=>({rope:'mash',hammer:'beat',key:'beat',barrel:'roll',bucket:'pour'}[id]??(gesture(id)==='tap'?'mash':gesture(id)));
    const fresh=()=>({pressed:false,charge:0,lastBeat:-1,hitAt:-Infinity});
    const first=Number(random()<.5),brakeRate=3.5,tolerance=.36,brakeCue=.31,beatTime=.78;
    const offsets=[0,Math.PI*.89,-Math.PI*.17];
    let goal,stations,section,timer,heatLimit,tools,progress,strikes,clock,passedMark;
    let dents=0,whipNext=false,geared=false,combo={kind:null,pulse:0};
    const wrapAngle=angle=>Math.atan2(Math.sin(angle),Math.cos(angle));
    const hotAngle=()=>state.angle+offsets[section];
    const angleGap=()=>wrapAngle(goal-hotAngle());
    const stopGap=()=>wrapAngle(angleGap()-state.spin*Math.abs(state.spin)/(2*brakeRate));
    const onWheels=()=>atPads(state.actors,wheels,.56);
    const reach=i=>.53+levels[i]*.038+({rope:1.62,pickaxe:.14,shield:-.12,barrel:.67,wand:.19,key:.10}[ids[i]]??0);
    const ready=i=>Math.hypot(state.actors[i].x-stations[i][0],state.actors[i].y-stations[i][1])<=reach(i);
    const beat=()=>clock/beatTime%1, beatReady=()=>beat()<.30;
    const solid=(x,z)=>!boss&&[bench,plinth].some(b=>Math.abs(x-b.x)<b.width/2+.18&&Math.abs(z-b.z)<b.depth/2+.18);

    function heat(next){
      if(next){
        geared=whipNext;
        whipNext=false;
        section=state.complete;
        goal=(random()<.5?1:-1)*Math.PI/2;
        if(!section)state.angle=first?0:Math.PI;
        else if(Math.abs(angleGap())<.82)goal=-goal;
      }else goal=-goal;
      stations=[[-1.58,Math.sign(goal)*1.56],[1.58,Math.sign(goal)*1.56]];
      Object.assign(state,{phase:'turn',turn:[0,0],spin:0,precision:false,swings:[null,null],swing:null});
      passedMark=false;
      heatLimit=5.4+.20*(levels[0]+levels[1])/2;
      timer=clock=0;
      progress=[0,0];strikes=[0,0];tools=[fresh(),fresh()];
    }
    heat(true);

    function warp(notice){
      state.errors++;
      dents++;
      state.miss=1.55;
      state.notice=notice;
    }

    function view(){
      const turning=state.phase==='turn', wheelsNear=onWheels(), alignment=Math.abs(angleGap())<=tolerance;
      const brake=Math.abs(stopGap())<=brakeCue;
      const pads=turning?wheels:stations, near=turning?wheelsNear:stations.map((_,i)=>ready(i));
      const striker=state.swing?.player??(first+section)%2;
      const contexts=[null,null], toolRequests=[null,null];
      const prompts=near.map((on,i)=>{
        if(state.complete>=needed||state.flash)return null;
        if(turning){
          if(!on)return {player:i,key:moveKeys[i],label:'내 손잡이로'};
          const dirs=i?'←/→':'A/D';
          return brake?{player:i,key:dirs+' 놓기',label:'둘이 같이 멈추기'}:
            {player:i,key:dirs,label:'같은 방향으로 돌리기'};
        }
        if(!on)return {player:i,key:moveKeys[i],label:i?'오른쪽 타격 자리로':'왼쪽 타격 자리로'};
        contexts[i]='forgeHit';
        toolRequests[i]=gesture(forms[i]);
        return {player:i,key:actionKeys[i],label:'함께 단조하기',ready:true};
      });
      return {mode,state,needed,mission,pads,near,contexts,toolRequests,prompts,prompt:prompts[striker],
        crank:state.turn.slice(),combo:{...combo},
        work:{striker,direction:Math.sign(stopGap()),goal,station:stations[striker],stations,wheelsNear,reach:[reach(0),reach(1)],alignment,brake,tolerance,
          simultaneous:true,progress:progress.slice(),total:(progress[0]+progress[1])/2,beat:beat(),beatReady:beatReady(),
          modes:ids.map(modeFor),strikes:strikes.slice(),needed,hotLeft:timer,
          hot:pointAt(hotAngle(),plateRadius*[.80,.70,.49][section]),plateAngle:state.angle,meter:timer/heatLimit,heatLeft:timer,
          charge:tools.map(t=>t.charge),armed:tools.map(t=>t.pressed),filled:[false,false],
          shape:{drawn:state.complete/needed,warp:1-Math.exp(-dents*.29)}}};
    }

    function give(i,amount,focus){
      const sum=progress[i]+amount*(i===0&&focus?1.5:1);
      progress[i]=Math.min(1,sum);
      if(sum>1)progress[1-i]=Math.min(strikes[1-i]?1:.80,progress[1-i]+(sum-1));
    }

    function swing(i,hit,impact,motion){
      state.swing=state.swings[i]={player:i,family:ids[i],motion,hit,impact,age:impact?swingTime:0};
      const a=state.actors[i];
      a.motion=motion;a.facing=[-a.x,-a.y];
      audio.tool(forms[i]);
    }

    function forge(i,input,dt,focus){
      const tool=tools[i],id=ids[i],kind=modeFor(id),a=state.actors[i],pending=state.swings[i];
      if(pending&&!pending.impact){
        tool.pressed=!!input.held;
        if(pending.age<swingTime)return;
        pending.impact=true;
        if(pending.hit){give(i,.5,focus);strikes[i]++;audio.emit('forgeClang');}
        else{warp('헛쳤어요 · 쇠가 휘었어요');audio.emit('forgeMiss');}
        return pending.hit;
      }
      if(!ready(i)){
        tool.charge=0;tool.pressed=false;
        if(input.action)swing(i,false,false,'strike');
        return;
      }
      const carried=input.held&&!tool.pressed&&!input.action;
      const tap=input.toolAction||carried;
      if(carried&&kind==='beat'&&!beatReady())return;
      const wasHeld=tool.pressed;
      tool.pressed=!!input.held;
      tool.charge=input.toolCharge;
      if(kind==='hold'){
        if(!input.held)return;
        a.motion=id==='shield'?'guard':'charge';a.facing=[-a.x,-a.y];
        if(!wasHeld){strikes[i]++;audio.tool(forms[i]);if(id==='lantern')audio.emit('lanternBeam');}
        give(i,dt/1.05,focus);
        if(id==='shield')dents=Math.max(0,dents-dt/1.05);
        if(id==='torch')timer=Math.min(heatLimit,timer+dt*.7);
        return true;
      }
      if(kind==='charge'){
        if(tool.pressed){a.motion='charge';a.facing=[-a.x,-a.y];}
        if(!input.toolAction)return;
      }else if(!tap)return;
      let amount=.5,motion='strike';
      if(kind==='beat'){
        if(beatReady()){
          const cycle=Math.floor(clock/beatTime);
          if(tool.lastBeat===cycle)return;
          tool.lastBeat=cycle;audio.emit('rhythmHit');
        }else if(id==='key'){
          swing(i,false,true,motion);warp('박자가 빗나갔어요 · 금빛 고리를 기다려요');audio.emit('forgeMiss');return;
        }else amount=.25;
      }else if(kind==='pour'){
        motion='pour';dents=0;audio.emit('quenchSteam');
      }else if(kind==='roll'){
        swing(i,true,false,'roll');return;
      }else if(kind==='mash'){
        amount=.20;
        if(id==='rope'){motion='whip';whipNext=true;}
      }else if(id==='pickaxe'){dents=Math.max(0,dents-1);audio.emit('rockBreak');}
      swing(i,true,true,motion);strikes[i]++;give(i,amount,focus);audio.emit('forgeClang');
      return true;
    }

    return {
      rule:mission.rule,verb:mission.description,duration:60,progress:()=>state.complete/needed,view,
      setForms(next,changed){
        ids=next.map(family);levels=next.map(strength);
        changed.forEach((change,i)=>{if(change)tools[i]=fresh();});
      },
      tick(dt,{p1=empty,p2=empty}={}) {
        state.elapsed+=dt;
        combo.pulse=Math.max(0,combo.pulse-2*dt);
        state.miss=Math.max(0,state.miss-dt);
        state.swings.forEach((s,i)=>{if(s){
          s.age+=dt;
          if(s.impact&&s.age>swingTime+.35){
            state.swings[i]=null;if(state.swing===s)state.swing=state.swings[1-i];
          }
        }});
        if(state.complete>=needed){
          state.flash=Math.max(0,state.flash-dt);
          if(!state.flash||boss)return 'win';
          return;
        }
        if(state.flash){
          state.flash=Math.max(0,state.flash-dt);
          if(!state.flash)heat(true);
          return;
        }
        const inputs=[p1,p2], near=onWheels(), turning=state.phase==='turn';
        if(turning)state.turn=inputs.map((p,i)=>near[i]&&!p.y&&Math.abs(p.x??0)>.5?Math.sign(p.x):0);
        inputs.forEach((input,i)=>{
          const gripping=turning&&state.turn[i]!==0;
          const s=state.swings[i], pending=s&&!s.impact, rolling=pending&&s.hit&&s.motion==='roll',station=stations[i];
          const a=state.actors[i], dx=station[0]-a.x,dy=station[1]-a.y,d=Math.hypot(dx,dy);
          const move=gripping||pending?
            {...input,x:rolling&&d?dx/d:0,y:rolling&&d?dy/d:0}:input;
          const x=a.x,z=a.y;
          walk(a,move,rolling?Math.min(d,dt*6):dt*(4.65+levels[i]*.18),dt,i?[divider,4.55]:[-4.55,-divider],[-edge,edge]);
          if(solid(a.x,z))a.x=x;
          if(solid(a.x,a.y))a.y=z;
          const radius=Math.hypot(a.x,a.y);
          if(radius<centerRadius){a.x*=centerRadius/radius;a.y*=centerRadius/radius;}
          if(gripping||pending){
            a.facing=[-a.x,-a.y];
            a.motion=gripping?(Math.abs(input.x??0)>.5?'crank':'idle'):s.motion;
          }
        });
        if(turning){
          const [left,right]=state.turn;
          const drive=left===right?left:0, wanted=drive*(state.precision?.46:geared?1.26:1.04);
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
          timer=heatLimit;
          return;
        }
        const focus=ids[1]==='lantern'&&ready(1)&&p2.held;
        const worked=inputs.map((p,i)=>forge(i,p,dt,focus));
        const channels=ids.map(id=>gesture(id)==='hold');
        worked.forEach((hit,i)=>{if(hit&&!channels[i])tools[i].hitAt=state.elapsed;});
        if(worked.some(Boolean)&&tools.every((t,i)=>channels[i]?worked[i]:state.elapsed-t.hitAt<=.15)){
          const bonus=channels.every(Boolean)?dt*.40:.10;
          for(let i=0;i<2;i++){give(i,bonus,false);tools[i].hitAt=-Infinity;}
          if(!combo.pulse)audio.emit('coopCombo');
          combo={kind:'sync',pulse:1};
        }
        clock+=dt;
        if(progress.every(p=>p===1)){
          state.complete++;state.miss=0;state.flash=.52;
          return state.complete===needed&&boss?'win':undefined;
        }
        if(!ids.some((id,i)=>(id==='shield'||id==='torch')&&worked[i]))timer=Math.max(0,timer-dt);
        if(!timer){warp('식었어요 · 다시 돌려요');heat(false);}
      }
    };
  }

  function buildPrison(mode, forms, random, needed, boss, audio) {
    const missions=[
      {rule:'간수 망령 수색',tip:'2P가 열쇠 간수를 밝히고 1P가 포획해요. 교대 순찰 뒤에는 1P가 먼저 붙잡을 수도 있어요.'},
      {rule:'철창 이중 자물쇠'},
      {rule:'쇠사슬 열쇠 수송',tip:'고리를 걸고 두 제단까지 옮겨요. 둘의 이동 방향이 꼭 같으면 수송 가속!'}
    ];
    const duration=60, tau=2*Math.PI, fixedPads=[[310,357],[650,357]];
    const pinSweep=1.05, pinBand=[.30,.83];
    const order=[0,1,2].filter(id=>!boss||id!==mode);
    for(let i=order.length-1;i>0;i--){
      const j=Math.floor(random()*(i+1));
      [order[i],order[j]]=[order[j],order[i]];
    }
    if(boss)order.unshift(mode);
    const state={complete:0,elapsed:0,timeLeft:duration,flash:0,notice:0,keyFrom:null,lost:false,
      actors:[actor([222,370]),actor([738,370])]};
    let levels=forms.map(strength), ids=forms.map(family);
    const reach=i=>(i?86:65)+levels[i]*3+({pickaxe:18,rope:55,shield:-9,barrel:24,torch:8,bucket:14,key:10}[ids[i]]??0);
    const detent=()=>({rope:Math.PI/8,pickaxe:Math.PI/6,barrel:Math.PI/6,hammer:Math.PI/3}[ids[0]]??0);
    const shieldTime=.38, rollSpeed=355, bumpRadius=24;
    let keeper, swap, pendingTags, rolls, glint;

    function nextPin() {
      state.notch=(state.dial+1.40+random()*1.32)%tau;
    }

    function begin(target) {
      Object.assign(state,{target,age:0,phase:['roam','dial','lariat'][target],notice:0,message:'',ghosts:[],
        pins:0,dial:0,notch:0,turning:false,primed:0,cushion:false,lock:null,rollLeft:0,bounce:null,taut:false,
        soul:null,ghostTag:null,ghostStop:null,ghostRoll:null,ghostClaim:null,ghostReject:null,
        splashed:null,carrier:null,lit:false,arc:null,pinSeated:null});
      if(target===0){
        pendingTags=[null,null];rolls=[null,null];glint={ghostIndex:-1,pulse:0,cooldown:0};
        keeper=Math.floor(random()*5);
        state.ghosts=Array.from({length:5},(_,id)=>{
          const angle=(id+.35+random()*.32)*tau/5;
          return {id,x:200+id*140,y:246+random()*126,vx:Math.cos(angle)*94,vy:Math.sin(angle)*65,
            wet:0,wetTrail:[],stasis:0,shock:0,rattle:0,scouted:0,resonance:0,reeledBy:null};
        });
      }
      if(target===1)nextPin();
      if(target===2){
        const x=random()<.5?350:610,y=random()<.5?250:362;
        state.soul={core:[480,306],sockets:[[x,y],[960-x,612-y]],slot:0,seat:0,grips:[false,false],
          efforts:[[0,0],[0,0]],moving:false,synced:false,bolt:null,stun:0,
          guardCooldown:0,guardPulse:0,dashCooldown:0,evadeCooldown:0,evadePulse:0,evade:null,
          slowCooldown:0,boltSlowPulse:0,runDir:null,momentum:0};
      }
    }
    begin(order[0]);

    const notchGap=()=>Math.atan2(Math.sin(state.notch-state.dial),Math.cos(state.notch-state.dial));
    const aligned=()=>Math.abs(notchGap())<=.30;
    function beam(active){
      if(active&&!state.lit){audio.tool(forms[1]);audio.emit('lanternBeam');}
      state.lit=active;
    }
    function band(charge=state.primed,lit=state.lit){
      const extra=(pinBand[1]-pinBand[0])*.5*((state.lock==='heavy'?.30:state.lock==='wedge'?.20:state.lock==='clean'?.16:0)+
        (lit?.20:ids[1]==='torch'&&charge>=1?.12:0));
      return [pinBand[0]-extra,pinBand[1]+extra];
    }
    const pinNear=()=>atPads(state.actors,fixedPads,31);
    const pinReady=(charge,lit)=>state.phase==='pin'&&pinNear().every(Boolean)&&
      band(charge,lit).every((v,i)=>i?state.age<=v*pinSweep:state.age>=v*pinSweep);
    const ghostNearest=a=>state.ghosts.reduce((best,g)=>
      !best||Math.hypot(g.x-a.x,g.y-a.y)<Math.hypot(best.x-a.x,best.y-a.y)?g:best,null);
    const inBeam=g=>state.lit&&Math.hypot(g.x-state.actors[1].x,g.y-state.actors[1].y)<=165;
    const exposed=g=>g.scouted>0||inBeam(g)||g.id===keeper&&glint.pulse>0;

    function vaultTip(){
      const {label,key}=window.HellFormTools;
      return forms.map((f,i)=>(i+1)+'P '+key(i,gesture(f))+' · '+label(f,i?'pin':'dial')).join('　');
    }

    const lid=(s)=>s.sockets[Math.min(s.slot,1)];
    const soulPads=([x,y])=>[[x-105,y],[x+105,y]];
    const soulReach=(i)=>32+levels[i]*2+({rope:28,pickaxe:9,barrel:20,shield:-2}[ids[i]]??0);
    const soulNear=(pads)=>pads.map(([x,y],i)=>Math.hypot(state.actors[i].x-x,state.actors[i].y-y)<=soulReach(i));
    const matching=(a,b)=>Math.sign(a)===Math.sign(b)?Math.sign(a):0;
    const latched=id=>ids.some((form,i)=>form===id&&state.soul.grips[i]);
    const warningBonus=()=>ids.includes('lantern')?.55:ids.includes('torch')?.38:0;
    const soulEffects=s=>({earlyWarn:warningBonus()>0,boltSlow:latched('bucket')||s.boltSlowPulse>0,
      guardPulse:s.guardPulse,dashCooldown:s.dashCooldown,evadePulse:s.evadePulse,
      boltSlowPulse:s.boltSlowPulse});
    const approaching=(s,b)=>b&&!b.spent&&!b.deflected&&!b.warning&&b.direction*(s.core[0]-b.x)>=0;

    function soulBolt(dt,s,linked,slam){
      s.stun=Math.max(0,s.stun-dt*(latched('hammer')?1.6:1));
      s.guardCooldown=Math.max(0,s.guardCooldown-dt);
      s.guardPulse=Math.max(0,s.guardPulse-dt*2);
      s.evadeCooldown=Math.max(0,s.evadeCooldown-dt);
      s.evadePulse=Math.max(0,s.evadePulse-dt*2.4);
      s.slowCooldown=Math.max(0,s.slowCooldown-dt);
      s.boltSlowPulse=Math.max(0,s.boltSlowPulse-dt);
      const socket=lid(s);
      if(linked&&s.bolt?.slot!==s.slot){
        const direction=socket[0]>s.core[0]?-1:1;
        s.bolt={slot:s.slot,y:socket[1],x:direction<0?807:153,direction,radius:24,warning:.78,bonus:0,spent:false,deflected:false};
        audio.emit('boltWarn');
      }
      const bolt=s.bolt;
      if(!bolt||bolt.spent)return;
      if(bolt.warning>0){
        const bonus=warningBonus();
        if(bonus>bolt.bonus){bolt.warning+=bonus-bolt.bonus;bolt.bonus=bonus;}
        bolt.warning=Math.max(0,bolt.warning-dt);
        return;
      }
      if(slam&&approaching(s,bolt)){
        bolt.deflected=true;bolt.direction*=-1;
        audio.tool(forms[0]);feedback('망치로 감시 광선을 쳐냈어요!');
      }
      const from=bolt.x;
      const slowFactor=(latched('bucket')?.75:1)*(s.boltSlowPulse>0?.65:1);
      bolt.x=bounds(from+bolt.direction*510*slowFactor*dt,153,807);
      const minX=Math.min(from,bolt.x)-17, maxX=Math.max(from,bolt.x)+17;
      if(!bolt.deflected&&[s.core,...state.actors.map(a=>[a.x,a.y])].some(([x,y])=>x>=minX&&x<=maxX&&Math.abs(y-bolt.y)<=bolt.radius)){
        bolt.spent=true;
        if(latched('shield')&&!s.guardCooldown){
          s.guardCooldown=3;s.guardPulse=1;
          feedback('방패가 감시 광선을 막았어요!');
          audio.emit('shieldBlock');return;
        }
        s.stun=latched('pickaxe')?1.2:2.1;
        feedback('감시 광선에 걸렸어요 · 쇠사슬은 그대로!',s.stun);
        window.HellApp?.sound?.('hit');
      }else if(bolt.x===(bolt.direction<0?153:807))bolt.spent=true;
    }

    function shiftCore(s,dx,dy){
      const x=bounds(s.core[0]+dx,290,670)-s.core[0],y=bounds(s.core[1]+dy,244,368)-s.core[1];
      s.core[0]+=x;s.core[1]+=y;s.moving||=!!(x||y);
      for(const a of state.actors){
        a.x=bounds(a.x+x,153,807);a.y=bounds(a.y+y,218,392);a.moving||=s.moving;
      }
    }

    function soulTick(dt,inputs){
      const s=state.soul, pads=soulPads(s.core);
      const near=soulNear(pads), before=s.grips.slice();
      s.moving=false;s.synced=false;
      inputs.forEach((input,i)=>{
        const a=state.actors[i], id=ids[i];
        if(!s.grips[i]&&near[i]&&input.toolAction){
          s.grips[i]=true;
          audio.tool(forms[i]);audio.emit('soulLatch');
        }
        const rolling=id==='barrel'&&s.grips[i]&&Math.hypot(a.x-pads[i][0],a.y-pads[i][1])>12;
        const move=rolling?{...input,x:Math.sign(pads[i][0]-a.x),y:Math.sign(pads[i][1]-a.y)}:
          s.grips[i]?{...input,x:0,y:0}:input;
        walk(a,move,dt*(rolling?300:224+levels[i]*10),dt,[153,807],[218,392]);
        if(rolling)a.motion='roll';
      });
      const linked=s.grips.every(Boolean);
      s.efforts=inputs.map(({x=0,y=0},i)=>s.grips[i]&&before[i]?[Math.sign(x),Math.sign(y)]:[0,0]);
      s.dashCooldown=Math.max(0,s.dashCooldown-dt);
      soulBolt(dt,s,linked,ids[0]==='hammer'&&before[0]&&inputs[0].action);
      if(!linked||s.stun){
        s.seat=0;s.momentum=0;s.runDir=null;
        return;
      }
      if(ids[1]==='wand'&&before[1]&&inputs[1].action&&!s.slowCooldown&&approaching(s,s.bolt)){
        s.boltSlowPulse=1.1;s.slowCooldown=2.2;
        audio.tool(forms[1]);feedback('마력 파동 · 감시 광선 감속!',.75);
      }
      if(ids[0]==='sword'&&before[0]&&inputs[0].action&&!s.evadeCooldown){
        const b=s.bolt&&!s.bolt.spent&&!s.bolt.deflected?s.bolt:null;
        const dirY=inputs[0].y?Math.sign(inputs[0].y):b?(s.core[1]>=b.y?1:-1):(lid(s)[1]>=s.core[1]?1:-1);
        const dirX=inputs[0].x?Math.sign(inputs[0].x):0;
        const len=Math.hypot(dirX,dirY)||1;
        s.evade={vx:(dirX/len)*216,vy:(dirY/len)*216,left:.14};
        s.evadeCooldown=2.0;s.evadePulse=1;
        audio.tool(forms[0]);feedback('검 회피 추진!',.62);
      }
      if(s.evade){
        const stepDt=Math.min(dt,s.evade.left);
        shiftCore(s,s.evade.vx*stepDt,s.evade.vy*stepDt);
        s.evade.left-=stepDt;
        if(s.evade.left<=0)s.evade=null;
        return;
      }
      const target=lid(s);
      if(ids[1]==='crystal'&&before[1]&&inputs[1].toolAction&&!s.dashCooldown){
        const dx=target[0]-s.core[0],dy=target[1]-s.core[1],d=Math.hypot(dx,dy);
        if(d>16){
          const scale=Math.min(32/d,1);
          shiftCore(s,dx*scale,dy*scale);s.dashCooldown=2.4;
          audio.tool(forms[1]);audio.emit('prismBounce');
        }
      }
      const seatGoal=latched('key')?.04:.24;
      if(Math.hypot(s.core[0]-target[0],s.core[1]-target[1])<=16){
        s.seat+=dt;
        if(s.seat>=seatGoal){
          s.slot++;
          s.seat=0;
          window.HellApp?.sound?.('note'+s.slot);
          if(s.slot===2)finish(1,s.core.slice());
        }
        return;
      }
      const [p1,p2]=s.efforts;
      const dx=matching(p1[0],p2[0]),dy=matching(p1[1],p2[1]);
      s.synced=!!(dx||dy)&&p1[0]===p2[0]&&p1[1]===p2[1];
      const straight=ids.includes('barrel')&&(!!dx!==!!dy)?dx+2*dy:null;
      s.momentum=straight!==null&&straight===s.runDir?Math.min(.30,s.momentum+dt*.55):0;
      s.runDir=straight;
      const step=dt*(132+3*(levels[0]+levels[1]))*(s.synced?1.4:1)*(ids.includes('rope')?1.14:1)*(1+s.momentum)/(dx&&dy?Math.SQRT2:1);
      shiftCore(s,dx*step,dy*step);
    }

    function view() {
      const {target,phase,flash,complete}=state, mission=missions[target];
      if(target===0){
        const a=state.actors[1],k=state.ghosts[keeper],distance=Math.hypot(k.x-a.x,k.y-a.y);
        const illuminated=inBeam(k);
        const lanternCone=ids[1]==='lantern'?{x:a.x,y:a.y,radius:165,range:165,active:state.lit,pulse:Number(state.lit),
          to:illuminated?[k.x,k.y]:null}:null;
        const strength=bounds(1-distance/165,0,1);
        const keySense=ids[1]==='key'?{active:strength>0,strength,pulse:strength}:null;
        const ghosts=state.ghosts.map(g=>({...g,stasis:Math.max(g.stasis,g.shock),claimed:g.id===state.ghostClaim,
          shrouded:phase!=='reveal'&&!exposed(g),
          key:g.id===keeper&&(phase==='reveal'||exposed(g)||g.id===state.ghostClaim)}));
        const nearby=state.actors.map(ghostNearest);
        const near=nearby.map((g,i)=>Math.hypot(g.x-state.actors[i].x,g.y-state.actors[i].y)<=reach(i));
        const open=phase==='roam'||phase==='choose', playing=!flash&&complete<needed&&!state.lost;
        const toolRequests=near.map((close,i)=>playing&&(i||state.ghostClaim===null)&&(open||canHelpShuffle(i))&&(close||['torch','lantern','hammer','crystal'].includes(ids[i]))&&
          !pendingTags[i]&&!rolls[i]?gesture(forms[i]):null);
        const prompts=near.map((close,player)=>!playing?null:toolRequests[player]?
          {player,key:actionKeys[player],label:player?'간수 수색':'간수 잡기',ready:true}:pendingTags[player]||rolls[player]?
          {player,label:rolls[player]?'굴러가는 중':'간수를 붙잡는 중'}:!player&&state.ghostClaim!==null?
          {player,label:'포획 완료 · 2P가 봉인을 풀어요'}:open||canHelpShuffle(player)?
          {player,key:moveKeys[player],label:'간수에게 가까이'}:{player,label:phase==='reveal'?'열쇠 간수를 기억해요':'교대 순찰을 따라봐요'});
        return {mode:target,state,needed,mission,ghosts,revealGlint:{...glint},contexts:['ghost','scout'],pads:nearby.map(g=>[g.x,g.y]),near,prompts,
          prompt:prompts.find(p=>p?.ready)??prompts[0],toolRequests,lanternCone,keySense,crystalArc:state.arc&&[...state.arc.points,state.arc.pulse]};
      }
      if(target===2){
        const s=state.soul,pads=soulPads(s.core),near=soulNear(pads),socket=lid(s);
        const both=s.grips.every(Boolean);
        const playing=!flash&&complete<needed&&!state.lost;
        const requests=[null,null],contexts=[null,null];
        const seatGoal=latched('key')?.04:.24;
        const prompts=near.map((on,player)=>{
          if(!playing)return null;
          const id=ids[player];
          if(s.grips[player]){
            if(id==='hammer'&&approaching(s,s.bolt)){
              contexts[player]='deflect';requests[player]='tap';
              return {player,key:actionKeys[player],label:'감시 광선 쳐내기',ready:true};
            }
            if(id==='wand'&&approaching(s,s.bolt)&&!s.slowCooldown){
              contexts[player]='slowBolt';requests[player]='tap';
              return {player,key:actionKeys[player],label:'감시 광선 감속',ready:true};
            }
            if(id==='sword'&&both&&!s.evadeCooldown&&!s.stun&&!s.seat&&s.bolt&&!s.bolt.spent&&!s.bolt.deflected){
              contexts[player]='evade';requests[player]='tap';
              return {player,key:actionKeys[player],label:'회피 추진',ready:true};
            }
            if(id==='crystal'&&both&&!s.dashCooldown&&!s.stun&&!s.seat){
              contexts[player]='dash';requests[player]=gesture(forms[player]);
              return {player,key:actionKeys[player],label:'공명 돌진',ready:true};
            }
            return {player,key:both?moveKeys[player]:null,
              label:both?s.synced?'호흡 일치 · 수송 가속!':'같은 방향으로 제단까지!':'결속 완료 · 짝 기다리기'};
          }
          if(!on)return {player,key:moveKeys[player],label:'내 색 쇠사슬 고리로'};
          requests[player]=gesture(forms[player]);
          contexts[player]='soulGrip';
          return {player,key:actionKeys[player],label:'쇠사슬 고리 걸기',ready:true};
        });
        const player=ids.indexOf('shield');
        return {mode:target,state,needed,mission,contexts,pads,near,prompts,toolRequests:requests,soulEffects:soulEffects(s),
          shieldGuard:{player,ready:player!==-1&&!s.guardCooldown,pulse:s.guardPulse},
          prompt:prompts.find(p=>p?.ready)??prompts[0],soul:{core:s.core,socket,grips:s.grips,slot:s.slot,
            sockets:s.sockets,efforts:s.efforts,moving:s.moving,synced:s.synced,seating:s.seat>0,
            seatProgress:bounds(s.seat/seatGoal,0,1),stun:s.stun,
            bolt:s.bolt&&!s.bolt.spent&&s.bolt.slot===s.slot?{...s.bolt}:null}};
      }
      const near=pinNear();
      const [left,right]=forms.map(gesture);
      const pinning=phase==='pin', paused=pinning&&!near.every(Boolean), ready=pinReady();
      const requests=[phase==='dial'&&!state.rollLeft?left:null,
        right==='hold'||right==='charge'&&!ready?'hold':ready?right:null];
      const contexts=['dial','pin'];
      const waiting=[pinning?'자리에서 자물쇠 고정':'다시 맞출 준비',
        paused?'두 자리에서 함께 시작':pinning?'민트 칸 기다리기':'금빛 홈 대기'];
      const cues=boardCues(state,needed,fixedPads,near,requests.map((intent,i)=>near[i]?intent:null),Number(pinning),
        ['자물쇠 돌리기','지금 핀 꽂기'],{destinations:['톱니 자리','핀 자리'],
          waiting:waiting.map((label,i)=>near[i]&&!requests[i]?label:null)});
      const vault=pinning?{progress:bounds(state.age/pinSweep,0,1),band:band(),ready,paused,illuminated:state.lit,taut:state.taut,
        cushion:state.cushion,lock:state.lock,charged:state.primed,pinSweep,doublePin:ids[1]==='crystal'}:null;
      return {mode:target,state,needed,mission:{...mission,tip:vaultTip()},vault,contexts,...cues};
    }

    function feedback(message,duration=.86){
      state.message=message;
      state.notice=duration;
    }

    function missPin(message){
      if(ids[1]==='bucket'&&state.cushion){
        state.cushion=false;
        if(state.age>=pinSweep)state.age=0;
        audio.emit('quenchSteam');feedback('물이 충격을 흡수했어요 · 다시 꽂아요');
        return;
      }
      Object.assign(state,{phase:'jam',age:0,dial:(state.notch-.71+tau)%tau,turning:false});
      state.primed=0;
      feedback(message);
    }

    function lockDial(kind){
      Object.assign(state,{phase:'pin',age:0,turning:false,notice:0,lock:kind,taut:ids[0]==='rope',cushion:ids[1]==='bucket'});
      audio.emit('dialTick');
    }

    function vaultTick(dt,p1,p2){
      const [blade,wand]=ids, close=pinNear();
      const channel=gesture(wand)==='hold';
      beam(wand==='lantern'&&close[1]&&!!p2.held);
      state.primed=close[1]?(channel?Number(!!p2.held):p2.toolCharge):0;
      if(state.phase==='bounce'){
        const t=Math.min(1,state.age/.12);
        state.dial=(state.bounce-Math.PI/6*t+tau)%tau;
        if(t===1)lockDial('catch');
      }else if(state.phase==='dial'){
        const gap=notchGap(), notch=detent(), turn=close[0]&&p1.toolAction;
        if(turn&&!state.turning){audio.tool(forms[0]);audio.emit('dialTick');}
        if(gesture(blade)==='hold'){
          state.turning=turn;
          if(turn){
            state.dial=(state.dial+dt*3.6)%tau;
            if(aligned())lockDial(blade==='shield'?'wedge':'plain');
          }
          return;
        }
        if(blade==='barrel'||state.rollLeft){
          if(turn&&!state.rollLeft)state.rollLeft=notch;
          if(!state.rollLeft)return;
          const step=Math.min(state.rollLeft,dt*(3.6+state.rollLeft*7));
          state.rollLeft-=step;state.dial=(state.dial+step)%tau;
          if(!state.rollLeft&&aligned())lockDial('roll');
        }else if(turn){
          state.dial=(state.dial+(notch||Math.PI/4))%tau;
          if(blade==='pickaxe'&&gap>=0&&gap<notch&&notch-gap>.16){
            state.bounce=state.dial;state.phase='bounce';state.age=0;
            feedback('지나쳤어요 · 한 톱니 되감기',.3);
          }else if(Math.abs(notchGap())<=(blade==='hammer'?notch/2:blade==='pickaxe'?.16:notch?.30:Math.PI/8))
            lockDial(blade==='hammer'?'heavy':blade==='pickaxe'?'clean':notch?'pull':'plain');
        }
      }else if(state.phase==='jam'){
        if(state.age>=.22)state.phase='dial';
      }else{
        if(!close.every(Boolean))return;
        state.age+=dt;
        state.taut=blade==='rope'&&close[0];
        state.age-=dt*(1-(state.taut?.80:1)*(wand==='key'?.65:1));
        if(state.age>=pinSweep)missPin('핀을 놓쳤어요');
        else if(close[1]&&p2.toolAction&&(!channel||pinReady())){
          audio.tool(forms[1]);
          if(!pinReady())missPin(state.age<band()[0]*pinSweep?'아직 일러요':'핀을 놓쳤어요');
          else{
            audio.emit('pinLock');
            if(wand==='bucket')audio.emit('quenchSteam');
            if(state.taut||['clean','heavy','wedge'].includes(state.lock))audio.emit('coopCombo');
            state.primed=0;state.cushion=false;
            state.pins=wand==='crystal'?2:state.pins+1;
            state.pinSeated=state.elapsed;
            if(state.pins===2)finish(1,[480,257]);
            else{state.phase='dial';nextPin();}
          }
        }
      }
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
      swap={pair:[p,q],from:[[p.x,p.y],[q.x,q.y]],travel:[0,0]};
    }

    function tagGhost(player,ghost){
      const {x,y}=state.actors[player];
      state.ghostTag={id:ghost.id,player,at:state.elapsed,from:[x,y]};
    }

    function scout(ghost){
      ghost.scouted=1.8;ghost.rattle=1;
    }

    function resolveGhost(player,ghost,phase){
      state.ghostRoll=null;state.ghostStop=null;rolls.fill(null);pendingTags.fill(null);
      state.ghosts.forEach(g=>{g.reeledBy=null;});
      tagGhost(player,ghost);
      audio.emit('ghostTag');
      if(ghost.id===keeper&&exposed(ghost)){
        audio.emit('coopCombo');finish(player,[ghost.x,ghost.y]);
      }else if(ghost.id===keeper&&phase==='choose'){
        state.ghostClaim=ghost.id;
        feedback('간수 포획 · 2P가 봉인을 풀어요');
      }else{
        state.ghostReject={id:ghost.id,at:state.elapsed};
        Object.assign(state,{phase:'reveal',age:0});
      }
    }

    function barrelContact(i,dt,action,nearest){
      const mover=state.actors[i];
      if(action&&!rolls[i]){
        const dx=nearest.x-mover.x, dy=nearest.y-mover.y, distance=Math.hypot(dx,dy);
        if(distance>reach(i))return null;
        audio.tool(forms[i]);
        if(distance<=bumpRadius)return nearest;
        rolls[i]={player:i,dx:dx/distance,dy:dy/distance,left:reach(i),from:[mover.x,mover.y]};
      }
      const roll=rolls[i];
      if(!roll)return null;
      const step=Math.min(roll.left,rollSpeed*dt);
      const x=bounds(mover.x+roll.dx*step,153,807),y=bounds(mover.y+roll.dy*step,218,392);
      const length=Math.hypot(x-mover.x,y-mover.y);
      if(!length){rolls[i]=null;return null;}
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
      mover.motion='roll';mover.facing=[ux,uy];
      roll.left-=step;
      if(hit||roll.left<=0)rolls[i]=null;
      return hit;
    }

    const canHelpShuffle=i=>state.phase==='shuffle'&&(i===1||['torch','bucket','lantern','crystal','hammer'].includes(ids[i]));
    const ghostLane=x=>1+bounds(Math.round((x-200)/140),0,4);
    function wetFootprint(g){
      if(!g.wet)return;
      const last=g.wetTrail.at(-1);
      if(last&&Math.hypot(g.x-last[0],g.y-last[1])<bumpRadius)return;
      g.wetTrail=[...g.wetTrail,[g.x,g.y]];
      if(last&&g.id===state.splashed&&ghostLane(last[0])!==ghostLane(g.x))
        feedback('물자국 · '+ghostLane(last[0])+'번 자리 → '+ghostLane(g.x)+'번 자리',.68);
    }
    function ghostTick(dt,inputs) {
      const {phase,ghosts}=state;
      beam(ids[1]==='lantern'&&!!inputs[1].held);
      if(state.arc){state.arc.pulse-=dt*2;if(state.arc.pulse<=0)state.arc=null;}
      glint.pulse=Math.max(0,glint.pulse-dt);
      glint.cooldown=Math.max(0,glint.cooldown-dt);
      for(const g of ghosts){
        g.wet=Math.max(0,g.wet-dt);g.stasis=Math.max(0,g.stasis-dt);g.shock=Math.max(0,g.shock-dt);
        g.rattle=Math.max(0,g.rattle-dt);g.scouted=Math.max(0,g.scouted-dt);g.resonance=Math.max(0,g.resonance-dt*2);
        if(!g.wet&&g.wetTrail.length)g.wetTrail=[];
      }
      if(phase==='reveal'){
        if(state.age>=1.02){
          Object.assign(state,{phase:'shuffle',age:0,swaps:0,ghostTag:null});
          startSwap(true);
        }
        return;
      }
      if(phase==='shuffle'){
        const {pair,from,travel}=swap;
        pair.forEach((g,i)=>{
          const t=travel[i]=Math.min(1,travel[i]+dt/.46*(g.wet?.55:1));
          const [x,y]=from[i],[tx,ty]=from[1-i];
          g.x=x+(tx-x)*t;g.y=y+(ty-y)*t+(i?1:-1)*27*Math.sin(Math.PI*t);
          wetFootprint(g);
        });
        if(travel.every(t=>t===1)){
          state.age=0;
          if(++state.swaps===3)state.phase='choose';
          else startSwap(false);
        }
        if(state.phase!==phase)return;
      }else{
        const free=g=>!g.stasis&&!g.shock&&g.reeledBy===null&&g.id!==state.ghostClaim;
        for(const g of ghosts){
          if(g.reeledBy!==null){
            const a=state.actors[g.reeledBy],dx=a.x-g.x,dy=a.y-g.y;
            const step=Math.min(1,dt*255/(Math.hypot(dx,dy)||1));
            g.x+=dx*step;g.y+=dy*step;
          }else if(free(g)){
            const step=dt*(phase==='choose'?.38:1)*(g.wet?.55:1);
            g.x+=g.vx*step;g.y+=g.vy*step;
            if(g.x<177||g.x>783){g.vx*=-1;g.x=bounds(g.x,177,783);}
            if(g.y<241||g.y>383){g.vy*=-1;g.y=bounds(g.y,241,383);}
          }
        }
        for(let i=0;i<ghosts.length;i++)for(let j=i+1;j<ghosts.length;j++){
          const a=ghosts[i],b=ghosts[j],dx=b.x-a.x,dy=b.y-a.y,d=Math.hypot(dx,dy);
          if(d>=43)continue;
          const push=(43-d)*.5, ux=d?dx/d:1, uy=d?dy/d:0;
          if(free(a)){a.x=bounds(a.x-push*ux,177,783);a.y=bounds(a.y-push*uy,241,383);}
          if(free(b)){b.x=bounds(b.x+push*ux,177,783);b.y=bounds(b.y+push*uy,241,383);}
        }
        ghosts.forEach(wetFootprint);
      }
      const hits=state.actors.map((a,i)=>{
        const pending=pendingTags[i], input=inputs[i], id=ids[i];
        if(!i&&state.ghostClaim!==null)return null;
        if(pending&&id==='shield'&&!input.held){
          ghosts[pending.id].stasis=0;state.ghostStop=null;pendingTags[i]=null;
          return null;
        }
        if(pending)return state.elapsed>=pending.until?ghosts[pending.id]:null;
        if(phase==='shuffle'&&!canHelpShuffle(i))return null;
        const g=ghostNearest(a);
        if(rolls[i]||id==='barrel'){
          const hit=barrelContact(i,dt,input.toolAction,g);
          if(!i)return hit;
          if(hit){scout(hit);tagGhost(i,hit);}
          return null;
        }
        if(!input.toolAction)return null;
        if(id==='lantern'&&i)return null;
        if(id==='crystal'){
          const dist=g=>Math.hypot(g.x-a.x,g.y-a.y);
          const pair=ghosts.slice().sort((l,r)=>dist(l)-dist(r)).slice(0,2);
          for(const target of pair)target.resonance=1;
          state.arc={points:[[a.x,a.y],...pair.map(g=>[g.x,g.y])],pulse:1};
          audio.tool(forms[i]);audio.emit('prismBounce');
          if(i){pair.forEach(scout);return null;}
          return phase==='shuffle'?null:pair.find(g=>g.id===keeper)??pair[0];
        }
        if(id==='hammer'){
          const k=ghosts[keeper];
          if(Math.hypot(k.x-a.x,k.y-a.y)<=215){
            k.rattle=1;
            if(i)scout(k);
            feedback('망치 충격파 · 열쇠 간수가 덜컹거려요!',.75);
          }
          audio.tool(forms[i]);
        }
        const close=Math.hypot(g.x-a.x,g.y-a.y)<=reach(i);
        if(id==='torch'){
          if(glint.cooldown<=0){glint={ghostIndex:keeper,pulse:.85,cooldown:2.4};audio.tool(forms[i]);}
          if(i||phase==='choose'&&g.id!==keeper)return null;
        }
        if(!close)return null;
        if(id!=='hammer'&&id!=='lantern'&&id!=='torch')audio.tool(forms[i]);
        if((id==='lantern'||id==='hammer')&&phase==='choose'&&g.id!==keeper)return null;
        tagGhost(i,g);
        if(id==='bucket'){
          state.splashed=g.id;
          for(const target of ghosts)if(Math.hypot(target.x-g.x,target.y-g.y)<112){
            target.wet=3.4;target.wetTrail=[[target.x,target.y]];
            if(i)scout(target);
          }
        }
        if(i){scout(g);return null;}
        if(phase==='shuffle')return null;
        if(id==='shield'||id==='rope'||id==='pickaxe'){
          const duration=id==='shield'?shieldTime:id==='rope'?.42:.34;
          pendingTags[i]={id:g.id,until:state.elapsed+duration};
          if(id==='shield'){
            g.stasis=duration;
            state.ghostStop={id:g.id,at:state.elapsed,player:i};
          }
          if(id==='rope')g.reeledBy=i;
          if(id==='pickaxe'){
            for(const target of ghosts)if(Math.hypot(target.x-a.x,target.y-a.y)<=165)target.shock=duration;
            audio.emit('rockBreak');
          }
          return null;
        }
        return g;
      });
      state.ghostRoll=rolls[0]??rolls[1];
      if(hits[0])resolveGhost(0,hits[0],phase);
      if(state.ghostClaim!==null&&exposed(ghosts[state.ghostClaim])){
        const claimed=ghosts[state.ghostClaim];
        state.ghostClaim=null;
        audio.emit('coopCombo');finish(0,[claimed.x,claimed.y]);
      }
    }

    return {
      rule:'열쇠 세 개',verb:'간수 수색, 철창 자물쇠, 쇠사슬 수송으로 열쇠 3개를 모아 탈출해요.',duration,progress:()=>state.complete/needed,view,
      setForms(next,changed){
        ids=next.map(family);levels=next.map(strength);
        if(changed[0])state.turning=false;
        if(changed[1]){state.primed=0;state.cushion=false;state.lit=false;}
        if(state.target===0)changed.forEach((change,i)=>{
          if(!change)return;
          pendingTags[i]=rolls[i]=null;
          for(const g of state.ghosts)if(g.reeledBy===i)g.reeledBy=null;
          if(state.ghostStop?.player===i)state.ghostStop=null;
          state.ghostRoll=rolls[0]??rolls[1];
        });
      },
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
        if(state.phase!=='pin')state.age+=dt;
        state.notice=Math.max(0,state.notice-dt);
        const inputs=[p1,p2];
        const {target}=state;
        if(state.flash){
          state.flash=Math.max(0,state.flash-dt);
          if(!state.flash)begin(order[state.complete]);
        }else if(target===2){
          soulTick(dt,inputs);
        }else{
          inputs.forEach((input,i)=>{
            if(target===0&&rolls[i])return;
            const mover=state.actors[i], step=(224+levels[i]*10)*dt;
            const area=target===0?[153,807]:i?[530,807]:[153,430];
            const home=bounds(mover.x,...area)-mover.x;
            if(home)walk(mover,{...input,x:Math.sign(home),y:0},Math.min(step,Math.abs(home)),dt,[153,807],[218,392]);
            else walk(mover,input,step,dt,area,[218,392]);
          });
          if(target===0)ghostTick(dt,inputs);
          else vaultTick(dt,p1,p2);
        }
        if(state.complete>=needed)return boss?'win':undefined;
        if(!boss&&!state.timeLeft){state.lost=true;return 'lose';}
      }
    };
  }

  function prisonRenderFrame(frame){
    return {...frame,crystalArc:frame.state.arc};
  }

  function buildMineTrial(mode,forms,random,needed,boss,audio){
    if(!window.HellRunawayCart?.createTrial)return buildMine(mode,forms,random,needed);
    const raw=window.HellRunawayCart.createTrial(mode,forms,random,needed);
    const state=raw.view().state;
    let last=0;
    return {...raw,tick(dt,input){
      const outcome=raw.tick(dt,input);
      if(state.events.at(-1)?.serial>last)for(const event of state.events){
        if(event.serial<=last)continue;
        last=event.serial;
        if(event.type==='swing'||event.type==='shot')audio.tool(forms[event.player]);
        else if(event.type==='grapple')audio.emit('formRope');
        else if(['rockBreak','shieldBlock','coopCombo','quenchSteam','prismBounce','lanternBeam','rhythmHit'].includes(event.type))audio.emit(event.type);
      }
      return outcome;
    }};
  }
  const builders = [buildMineTrial,buildForge,buildPrison].map((build,stage)=>
    (mode,forms,random,needed,boss,audio=soundFeed())=>window.HellFormTools.wrap(stage,mode,forms,
      build(mode,forms,random,needed,boss,audio),audio,stage===0));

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
    const spotlightRandom=seeded((Number(seed)>>>0)^0xa9d840c7);
    const audio=soundFeed();
    const duration=90, turnDuration=1.34, finaleDuration=1.45, impactDuration=.28;
    const countDuration=1.2, closeDuration=.90, turnWarning=1.82, curseWarning=1.76;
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
    let visitTime = 0, visitUnits = 0;
    const sectors = builders.map((_,index)=>{
      const recorded = recipes?.[index];
      const chosen=Math.floor(random()*tasks[index].length);
      const mode = Number.isInteger(recorded)&&recorded>=0&&recorded<tasks[index].length
        ? recorded
        : chosen;
      const challenge = builders[index](mode,forms.slice(),random,needed,true,audio);
      const state = challenge.view().state;
      return {index,mode,challenge,state,visits:Number(index===stage),actors:actorTargets(index,state),sealed:false};
    });
    const spellAt = 1 + Math.floor(random()*3);

    const isCleared = sector => sector.state.complete >= needed;
    const totalDone = () => sectors.reduce((sum,sector)=>sum+sector.state.complete,0);

    function actorTargets(index,state) {
      if(index===2)return state.actors.map(({x,y,moving,action,motion,facing})=>({
        x:bounds((x-153)/654,0,1),y:bounds((y-218)/187,0,1),moving,action,motion,facing
      }));
      if(index===1)return state.actors.map(({x,y,moving,action,motion,facing})=>({
        x:.50+x*forgeLayout.boardScale/6.8,y:(forgeLayout.boardDepth+y*forgeLayout.boardScale-4.66)/2.05,moving,action,motion,facing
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

    function enterActive(){
      phase='active';
      visitTime=0;
      visitUnits=sectors[stage].state.complete;
      sectors[stage].challenge.releaseInputs();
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
      spell=window.HellDemoCampaign.createSpell(stage,forms,costumeRandom,null,spotlightRandom);
      talk.form=spell.result;
      talk.player=spell.player;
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
        for(const sector of sectors)sector.challenge.setForms(forms);
      }
      if(next>=spellDuration)spell=null;
    }

    function view(result) {
      const terminal=result==='win'||result==='lose'||phase==='won'||phase==='lost';
      return {
        forms:forms.slice(),sfxEvents:audio.events,elapsed,timeLeft,stage,active:stage,totalDone:totalDone(),totalNeeded,
        phase:result==='win'?'won':result==='lose'?'lost':phase,
        rotation:rotation+(turn?turn.direction*turn.progress:0),turn:turn&&{...turn},
        spell:terminal?null:spell&&{...spell},witchTalk:terminal?null:viewTalk(),visitTime,visitLimit:visitLimit(),waiting:[false,false],
        holdingSeal:phase==='active'&&isCleared(sectors[stage]),
        countdown:phase==='countdown'?Math.max(1,Math.ceil(3*countdownLeft/countDuration-1e-8)):null,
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
      verb:'정면의 판마다 두 번 성공하세요. 판이 돌아도 바로 움직이고, 변신하면 새 도구로 이어가요.',
      duration,
      get sword(){return sectors[stage].challenge.briefRoles[0];},
      get wand(){return sectors[stage].challenge.briefRoles[1];},
      cues(){
        if(phase!=='active')return ['',''];
        const {challenge}=sectors[stage];
        const hint=stage===0?challenge.view().jumpCue:null;
        return challenge.cues().map((cue,i)=>i===0&&hint&&!hint.ready?'W / S · 속도 조절':cue);
      },
      progress:()=>totalDone()/totalNeeded,
      view,
      tick(dt,input={},wallElapsed=dt){
        audio.begin();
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
          countdownLeft=Math.max(0,countdownLeft-wall);
          if(countdownLeft<=0)enterActive();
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

        const sector=sectors[stage];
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
        else sector.challenge.tick(step,input);
        placeActors(sector,step,input);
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
        const battle=view(result);
        battle.sectors[2]=prisonRenderFrame(battle.sectors[2]);
        return window.HellDemoWitch3D.draw(ctx,battle);
      }
    };
  }

  function create(stage, incoming, seed, playedModes, cartPractice) {
    const forms = weapons.map((weapon,i)=>{
      const item=incoming?.[i]??weapon,form=typeof item==='string'?{id:item}:{id:weapon.id,...item};
      return {...form,name:window.HellFormTools.nameOf(form)};
    });
    if(stage===0){
      const cart=window.HellRunawayCart.create(forms,seed,cartPractice);
      cart.useCartGestures();
      return cart;
    }
    const random = seeded(seed);
    if (stage===3) return bossBattle(forms,seed,playedModes);
    const mode = 0;
    const challenge = builders[stage](mode,forms,random,requirements[stage],false);
    return {
      ...challenge,
      name: rooms[stage] + ' · ' + challenge.rule,
      get briefRoles(){return challenge.briefRoles;},
      get sword(){return challenge.briefRoles[0];},get wand(){return challenge.briefRoles[1];},
      draw(ctx, result, transform, {upgrade}={}) {
        const view = challenge.view();
        if (stage < 2) {
          window.HellDemoMineForge3D.draw(ctx, stage, {...view, forms, transform, upgrade, result});
        } else {
          window.HellDemoPrison3D.draw(ctx,{...prisonRenderFrame(view),forms,transform,upgrade,result});
        }
      }
    };
  }

  window.HellDemoB = {create,forgeLayout};
})();
