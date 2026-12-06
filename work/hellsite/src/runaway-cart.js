(() => {
  'use strict';

  const lanes = Object.freeze([0,1,2]);
  const base = [{id:'sword',name:'검'},{id:'wand',name:'지팡이'}];
  const {formId,profile,mark,combo,breaksRock,formEvents,hammerWindup,lightDuration,illuminated,illuminate,approachScale,
    rangedSpecial,prismChain}=window.HellCartCrossfire;
  const rosterFor=incoming=>base.map((fallback,i)=>{
    const form=incoming?.[i];
    return typeof form==='string'?{id:form}:form?{...form}:{...fallback};
  });
  const classicLength = {rails:119,ambush:224,climax:305,finish:350};
  const configurations = [
    {cruise:6.35,max:10.3,acceleration:4.7,steering:3.7,reach:19,melee:6.35},
    {cruise:5.90,max:9.65,acceleration:4.3,steering:3.5,reach:20,melee:6.10},
    {cruise:6.77,max:10.8,acceleration:5.15,steering:4.3,reach:19.5,melee:6.80},
  ];
  const trials = [
    {rule:'광차 제동과 도약', description:'같은 방향으로 선로를 바꾸고, 표지가 밝아지면 SPACE와 ENTER를 함께 눌러 도약하세요.'},
    {rule:'유령 선로', description:'광차로 틈을 뛰어넘고, 2P가 유령을 물리치세요.'},
    {rule:'해골 수문장', description:'광차로 틈을 뛰어넘고, 방패와 해골을 차례로 무너뜨리세요.'},
  ];
  const clamp = (value,low,high)=>Math.max(low,Math.min(high,value));
  const moveToward = (value,target,step)=>value+clamp(target-value,-step,step);
  const randomLane = random=>Math.floor(random()*3);
  const adjacent = (lane,random)=>lane===1?(random()<.5?0:2):1;
  const resolved = hazard=>hazard.status==='broken'||hazard.status==='passing'||hazard.status==='passed'||hazard.status==='hit';
  const attackable = hazard=>Number.isInteger(hazard.role)&&!resolved(hazard);
  const key = ['SPACE','ENTER'];
  const gapRadius=2.07,jumpLanding=.55,jumpGrace=.36;
  const riderSpeed=2.55, cartContact=1.35, rockContact=2.65;
  const boardingLabels=['D → 탑승','← 탑승'];
  const boltSpeed=6.8, boltLaunchRange=31;
  const boostGain=1.35, boostMax=2, comboMax=2.6, boostDecay=.28;
  const exteriorFar=61, exteriorPast=-5;
  const handoffReaction=1;
  const axis = (input,k)=>Number(input?.[k])||0;
  const slot = (x,z)=>({x,z,boarded:false,boarding:0,hop:0,moving:false,action:0});
  const seatX = i=>i?.55:-.55;
  const seatZ = .13;
  const ease = t=>t*t*(3-2*t);
  const blank = Object.freeze({});
  const direction=(input,axisName)=>Math.sign(input[axisName]??(axisName==='x'?
    Number(!!input.right)-Number(!!input.left):Number(!!input.down)-Number(!!input.up)));
  const heldAction=input=>!!(input.held??(input.action||input.jump));
  const agree=(a,b)=>a===b?a:0;
  const sample = input=>({
    x:clamp(axis(input,'x'),-1,1),y:clamp(axis(input,'y'),-1,1),
    action:!!input?.action,held:!!input?.held,
    left:!!input?.left,right:!!input?.right,up:!!input?.up,down:!!input?.down,
  });

  function seeded(seed) {
    let word=(Number(seed)>>>0)||0xf33893a1;
    return ()=>{
      word^=word<<13;word^=word>>>17;word^=word<<5;
      return (word>>>0)/4294967296;
    };
  }

  function route(random,mode,trial,round,aimed=false) {
    const hazards=[];
    function add(type,at,lane=randomLane(random),options={}){
      const {mandatory=false,lanes: footprint,chained=type==='skeleton'}=options;
      const role=type==='monster'?0:['ward','skeleton','bolt'].includes(type)?1:null;
      const cart=role!==null&&type!=='bolt';
      if(cart)at+=17;
      hazards.push({
        id:`${round}-${hazards.length}-${type}`,type,at,ahead:at,lane,lanes:footprint??(mandatory?lanes:[lane]),cart,rolled:0,crash:0,
        role,mandatory,chained,shielded:chained,secondLane:chained?adjacent(lane,random):null,
        status:'ahead',armed:false,inRange:false,pending:false,warning:false,hit:0,
      });
    }
    if(trial){
      add('rock',9,randomLane(random));
      add('pit',23,1,{lanes});
      if(mode===1)add('ward',40,randomLane(random),{mandatory:true});
      else if(mode===2)add('skeleton',43,randomLane(random),{mandatory:true});
      else add('monster',38,randomLane(random));
      return hazards;
    }
    add('rock',23+Math.floor(random()*3),1);
    const shelf=randomLane(random);
    const remainingLanes=lanes.filter(lane=>lane!==shelf);
    if(random()<.5)remainingLanes.reverse();
    add('rock',44,shelf);
    add('pit',68,1,{lanes});
    add('rock',93,remainingLanes[0]);
    add('pit',113+Math.floor(random()*3),remainingLanes[1]);

    const first=random()<.5?'monster':'ward',second=first==='monster'?'ward':'monster';
    add(first,126+Math.floor(random()*8));
    add(second,151+Math.floor(random()*6));
    add('rock',173+Math.floor(random()*7));
    add('bolt',198,(shelf+1)%3);
    add(random()<.5?'monster':'ward',198+Math.floor(random()*6));
    add(random()<.5?'monster':'ward',214+Math.floor(random()*5));
    if(aimed)return hazards;

    add(random()<.5?'monster':'ward',242);
    add('skeleton',272+Math.floor(random()*5),randomLane(random),{mandatory:true});
    add(random()<.5?'monster':'ward',295);
    return hazards;
  }

  function makeSimulation(forms,mode,random,{trial=false,needed=1,start}={}) {
    const armedView=trial?null:window.HellCartCrossfire;
    const practice=!!armedView&&start==='climax';
    const lengths=armedView?{...classicLength,ambush:armedView.start,climax:armedView.end,finish:armedView.finish}:classicLength;
    const duration=armedView?(practice?60:92):84;
    const warningRange=trial?boltLaunchRange:39;
    const tune=configurations[mode],length=trial?(mode===2?62:55):lengths.finish;
    const cockpitCruise=tune.cruise-.65;
    const melee=form=>tune.melee+1.5+(profile(form).reach??0);
    const reach=form=>tune.reach+(trial?1:0)+(profile(form,1).range??0)*.5;
    const laneHit=form=>profile(form).lane??.49;
    const ids=forms.map(formId);
    const actionLabels=()=>ids.map(id=>profile(id).label);
    const minimum=3.15, hopDuration=.30;
    const maxHp=trial?3:4, cooldown=[0,0];
    const brake={targetLane:trial?1:randomLane(random),distance:length,hold:0,required:.65,speed:4.10,hit:false};
    const state={
      phase:practice?'climax':trial?'rails':'boarding',phaseTime:0,elapsed:0,timeLeft:duration,complete:0,flash:0,reset:0,
      hp:maxHp,maxHp,distance:practice?lengths.ambush:0,length,speed:practice?cockpitCruise:trial?tune.cruise:0,startSpeed:tune.cruise,
      maxSpeed:tune.max,boostedMaxSpeed:tune.max+comboMax,
      attackRange:reach(ids[1]),wandRange:reach(ids[1]),meleeRange:melee(ids[0]),hit:0,jump:0,turn:0,firstPerson:practice?1:0,
      boost:0,boostCue:null,shieldGuard:{ready:ids.includes('shield'),cooldown:0,pulse:0},comboCue:null,ram:0,
      throttle:0,acceleration:0,drive:0,braking:0,laneHop:0,hopProgress:0,hopTime:0,landing:0,
      jumpAge:0,jumpTarget:null,targetLane:1,lane:1,target:1,laneWait:0,result:null,reason:null,trialJump:false,cooperation:null,
      actors:trial||practice?base.map((_,i)=>({...slot(seatX(i),seatZ),boarded:true,boarding:1})):[slot(-1.64,1.16),slot(1.64,1.16)],
      attack:[0,0],pulse:[0,0],combat:[null,null],hazards:route(random,mode,trial,0,!!armedView),brake,events:[],controls:[sample(),sample()],
    };
    if(practice)for(const hazard of state.hazards)hazard.status='passed';
    let originalInput=null, originalElapsed=null, serial=0, courseDistance=state.distance;
    const jumpInputs=base.map(()=>({held:false,spent:false,until:-Infinity}));
    const crossfire=armedView?.create(random,{meleeRange:tune.melee+1.5,blade:ids[0],wand:ids[1],emit:aimEvent,damage});
    if(practice)crossfire.step(0,state.distance,state.speed,blank,blank,state.lane);

    function setForms(roster) {
      for(const [i,form] of rosterFor(roster).entries()){
        forms[i]=form;
        ids[i]=formId(forms[i],i);
      }
      state.attackRange=state.wandRange=reach(ids[1]);
      state.meleeRange=melee(ids[0]);
      state.shieldGuard.ready=ids.includes('shield')&&!state.shieldGuard.cooldown;
      crossfire?.setForms(ids);
      updateHazards();
    }

    function aimEvent(type,target,player,detail) {
      if(type==='aimSwing'||type==='aimShot')state.attack[player]=state.pulse[player]=1;
      event(type,target,player,detail);
      if(type==='aimBreak')boost('defeat');
      if(type==='dodge')boost('dodge');
      if(type==='barrelRam')ram();
      if(type==='rockBreak')boost('rock');
      if(type==='formHammer'&&detail.hits)boost('shockwave',1.85,comboMax);
      if(type==='keyUnlock')boost('unlock',1.65,comboMax);
      if(type==='coopCombo'||type==='quenchSteam')rewardCombo(detail.combo);
    }
    const aiming=()=>!!crossfire&&state.phase==='climax';

    function boost(kind,gain=boostGain,max=boostMax) {
      if(!state.hp||state.phase==='braking')return;
      state.boost=Math.max(state.boost,Math.min(max,state.boost+gain));
      state.boostCue={kind,until:state.elapsed+1.35};
    }

    function rewardCombo(kind) {
      boost(kind,kind==='critical'?1.35:kind==='shatter'?1.15:.95,comboMax);
      state.comboCue={kind,until:state.elapsed+1.35};
    }

    function ram() {
      state.ram=.55;
      state.boostCue={kind:'ram',until:state.elapsed+.7};
    }

    function dodge(hazard) {
      if(!trial&&hazard.dodge)event('dodge',hazard,0);
      boost('dodge');
    }

    function event(type,hazard,player,detail={}){
      state.events.push({serial:++serial,type,id:hazard?.id??null,hazard:hazard?.type??null,player,at:state.elapsed,
        lane:hazard?.lane??state.targetLane,targetAt:hazard?.at??null,ahead:hazard?hazard.at-state.distance:null,...detail});
      if(state.events.length>12)state.events.shift();
    }

    function phase(next) {
      state.phase=next;
      state.phaseTime=0;
      event(next);
    }

    function updateHazards() {
      courseDistance=state.distance;
      for(const hazard of state.hazards){
        hazard.ahead=hazard.at-state.distance;
        if(hazard.status==='passing'&&hazard.ahead<exteriorPast){
          hazard.status='passed';
          if(trial)boost('dodge');
        }
        hazard.warning=!resolved(hazard)&&hazard.ahead<=warningRange&&hazard.ahead>=-.65;
        const rock=hazard.type==='rock'&&breaksRock(ids[0])&&!resolved(hazard);
        const valid=(attackable(hazard)||rock)&&hazard.ahead>=-.12;
        const closing=state.speed+(hazard.status==='ahead'?riderSpeed:0);
        hazard.burning=hazard.burnUntil>state.elapsed;
        hazard.doused=hazard.douseUntil>state.elapsed;
        hazard.tagged=hazard.tagUntil>state.elapsed;
        hazard.exposed=illuminated(hazard,state.elapsed);
        const close=rock||hazard.role===0;
        const range=close?state.meleeRange+(hazard.doused?2.4:0):state.wandRange;
        hazard.inRange=valid&&hazard.ahead<=range;
        hazard.armed=valid&&!hazard.pending&&hazard.ahead<=range+(close?closing*.18:0);
      }
      if(state.combat[0]?.targetAt!=null)state.combat[0].ahead=state.combat[0].targetAt-state.distance;
      if(state.combat[1])state.combat[1].ahead=state.combat[1].at-state.distance;
      const upcoming=state.hazards.find(hazard=>!resolved(hazard)&&hazard.ahead>=-.12);
      state.target=state.phase==='braking'?brake.targetLane:upcoming?.lane??state.targetLane;
      brake.distance=Math.max(0,state.length-state.distance);
    }
    updateHazards();

    function syncTrialRoute() {
      if(!trial||state.distance===courseDistance||state.complete>=needed)return;
      const minimumAhead=cartContact+(state.boostedMaxSpeed+riderSpeed)*handoffReaction;
      for(const hazard of state.hazards){
        if(!hazard.cart||hazard.status!=='ahead')continue;
        hazard.at=Math.max(hazard.at,state.distance+minimumAhead);
        if(hazard.mandatory)state.length=Math.max(state.length,hazard.at);
      }
      updateHazards();
    }

    function finish(result,reason) {
      state.result=result;
      state.reason=reason;
      state.combat=[null,null];
      phase('resolving');
    }

    function boarding(dt,{p1=blank,p2=blank}) {
      for(const [i,input] of [p1,p2].entries()){
        const actor=state.actors[i];
        if(actor.boarded)continue;
        const x=seatX(i),z=seatZ;
        if(!actor.boarding){
          let dx=axis(input,'x'),dz=axis(input,'y');
          if(!dx&&!dz&&input.held){dx=x-actor.x;dz=z-actor.z;}
          const step=4.8*dt/Math.max(1,Math.hypot(dx,dz));
          actor.moving=!!(dx||dz);
          const side=i?1:-1,inward=side*dx<0;
          const nextX=clamp(actor.x+dx*step,-3.6,3.6),nextZ=clamp(actor.z+dz*step,-2.9,2.6);
          const door=1.22;
          const captured=inward&&Math.abs(nextZ-z)<=1.30&&side*actor.x>=side*x&&side*nextX<=door;
          actor.x=captured?side*door:nextX;
          actor.z=nextZ;
          if(!captured&&Math.hypot(actor.x-x,actor.z-z)>.76)continue;
          actor.entryX=actor.x;actor.entryZ=actor.z;
        }
        actor.boarding=Math.min(1,actor.boarding+dt/.18);
        const t=ease(actor.boarding);
        actor.x=actor.entryX+(x-actor.entryX)*t;
        actor.z=actor.entryZ+(z-actor.entryZ)*t;
        actor.hop=Math.sin(Math.PI*actor.boarding);
        actor.moving=true;
        if(actor.boarding===1){
          Object.assign(actor,{x,z,boarded:true,moving:false,hop:0});
          event('board',null,i);
        }
      }
      if(state.actors.every(actor=>actor.boarded)){
        phase('rails');
      }
    }

    function targets() {
      const [blade,wand]=ids;
      const rangedProfile=profile(wand,1),supportMark=rangedProfile.mark;
      const spread=rangedProfile.lane??(supportMark?.84:.44);
      const close=state.hazards.find(h=>h.armed&&(h.role===0||h.type==='rock'&&breaksRock(blade))&&aligned(h,blade));
      if(wand==='lantern')return [close??null,state.hazards.find(h=>inLight(h,state.lane))??null];
      const ranged=state.hazards.find(h=>h.armed&&(h.role===1||rangedSpecial(h,wand))&&Math.abs(h.lane-state.lane)<=spread);
      const support=supportMark&&state.hazards.find(h=>attackable(h)&&h.role===0&&h.ahead>=0&&h.ahead<=state.wandRange&&
        Math.abs(h.lane-state.lane)<=spread&&!(h.tagged&&h.tagForm===wand));
      return [close??null,ranged??support??null];
    }

    const aligned=(hazard,form)=> (hazard.type==='rock'?hazard.lanes:[hazard.lane]).some(lane=>Math.abs(lane-state.lane)<=laneHit(form));
    const inLight=(hazard,lane)=>attackable(hazard)&&(hazard.type!=='bolt'||hazard.launched)&&hazard.ahead>=-.12&&
      hazard.ahead<=reach('lantern')&&Math.abs(hazard.lane-lane)<=.40+Math.max(0,hazard.ahead)*.095;

    function impact(enemy,player,form) {
      enemy.hit=1;
      enemy.pending=false;
      event('impact',enemy,player);
      if(enemy.type==='rock'){
        enemy.status='broken';
        enemy.armed=false;
        event('rockBreak',enemy,player);
        boost('rock');
        return;
      }
      if(enemy.type==='bolt'){
        enemy.status='broken';
        enemy.armed=false;
        enemy.frozen=form==='key';
        event('intercept',enemy,player);
        if(form==='key'){boost('unlock',1.65,comboMax);event('keyUnlock',enemy,player);}
        return;
      }
      if(player===1&&form!=='lantern'&&(enemy.shielded||enemy.role===0))mark(enemy,form,state.elapsed);
      if(player===1&&enemy.role===0&&!rangedSpecial(enemy,form)){
        event(profile(form,1).mark,enemy,player);
        return;
      }
      if(enemy.shielded){
        enemy.shielded=false;
        enemy.role=0;
        const oldLane=enemy.lane;
        enemy.lane=enemy.secondLane;
        event('shield',enemy,player,{impactLane:oldLane});
        if(form==='key'){boost('unlock',1.65,comboMax);event('keyUnlock',enemy,player);}
      }else{
        const team=player===0&&combo(enemy,form,state.elapsed);
        enemy.status='broken';
        enemy.armed=false;
        if(form==='barrel'){
          enemy.knockback=1;
          enemy.at+=1.25;
        }
        event('break',enemy,player);
        boost('defeat');
        if(team){
          rewardCombo(team);
          event(team==='quenchSteam'?'quenchSteam':'coopCombo',enemy,player,{combo:team});
        }
      }
    }

    function beginAttack(inputs) {
      const wanted=targets();
      const [blade,wand]=ids;
      for(const [i,input] of inputs.entries()){
        if(!input.action||cooldown[i]>0||(i===0&&state.jumpTarget))continue;
        const active=state.combat[i]?.phase;
        if(active==='windup'||active==='flight'||active==='beam')continue;
        cooldown[i]=profile(ids[i]).cooldown??(ids[i]==='barrel'?.85:.21);
        state.attack[i]=state.pulse[i]=1;
        const enemy=wanted[i];
        const fromLane=state.lane,targetLane=enemy?.lane??fromLane;
        const common={age:0,targetId:enemy?.id??null,targetAt:enemy?.at??null,targetLane,fromLane,connected:false};
        if(enemy&&ids[i]!=='lantern'&&(i===0||enemy.role===1))enemy.pending=true;
        if(i===0){
          state.combat[i]={...common,ahead:enemy?.ahead??tune.melee*.56,duration:.51,phase:'windup',form:blade};
          event('swing',enemy,i,{fromLane,form:blade});
          if(blade==='barrel'){ram();event('barrelRam',enemy,i);}
        }else if(wand==='lantern'){
          const fromAt=state.distance+.66,toAt=state.distance+state.wandRange;
          state.combat[i]={...common,fromAt,toAt,at:fromAt,lane:fromLane,ahead:.66,duration:lightDuration,travel:0,phase:'beam',form:wand};
          event('shot',enemy,i,{fromAt,fromLane,toAt,duration:lightDuration,form:wand});
          event('formLantern',enemy,i);
          event('lanternBeam',enemy,i,{fromLane,duration:lightDuration});
        }else{
          const fromAhead=enemy?Math.min(.66,enemy.ahead*.40):.66;
          const fromAt=state.distance+fromAhead,toAt=enemy?.at??state.distance+state.wandRange;
          const closing=enemy?.type==='bolt'?boltSpeed:enemy?.status==='ahead'?riderSpeed:0;
          const duration=Math.max(wand==='key'?.018:.10,(toAt-fromAt)/(34*(profile(wand,1).speed??1)+closing));
          state.combat[i]={...common,fromAt,toAt,at:fromAt,lane:fromLane,ahead:fromAhead,fromAhead,duration,
            travel:0,impactAge:null,phase:'flight',form:wand};
          event('shot',enemy,i,{fromAt,fromLane,toAt,duration,form:wand});
          if(formEvents[wand])event(formEvents[wand],enemy,i);
          if(wand==='barrel'){ram();event('barrelRam',enemy,i);}
        }
      }
    }

    function advanceAttacks(dt) {
      const swipe=state.combat[0],bolt=state.combat[1];
      if(swipe){
        swipe.age+=dt;
        if(swipe.phase==='windup'&&swipe.age>=(swipe.form==='hammer'?hammerWindup:.080)){
          const enemy=state.hazards.find(hazard=>hazard.id===swipe.targetId);
          const {form}=swipe;
          const rock=enemy?.type==='rock'&&breaksRock(form);
          const valid=enemy&&!resolved(enemy)&&(enemy.role===0||rock);
          const reachable=h=>!resolved(h)&&aligned(h,form)&&h.ahead<=melee(form)+(h.doused?2.4:0)&&h.ahead>=-.12;
          const clearsBolts=form==='barrel'||form==='bucket';
          const bolts=clearsBolts?state.hazards.filter(h=>h.type==='bolt'&&reachable(h)):[];
          if(form==='hammer'){
            const rock=state.hazards.find(h=>h.type==='rock'&&reachable(h));
            const enemies=state.hazards.filter(h=>h.role===0&&reachable(h)).slice(0,2);
            const hits=[rock,...enemies].filter(Boolean);
            if(hits.length||!valid||swipe.age>=.44){
              if(enemy)enemy.pending=false;
              const first=hits[0];
              if(first)Object.assign(swipe,{targetId:first.id,targetAt:first.at,targetLane:first.lane,ahead:first.ahead,connected:true});
              swipe.phase=first?'strike':'miss';
              event('formHammer',first,0,{hits:hits.length});
              for(const target of hits)impact(target,0,form);
              if(first)boost('shockwave',1.85,comboMax);
            }
          }else if(valid&&reachable(enemy)){
            swipe.phase='strike';swipe.connected=true;swipe.strikeAge=swipe.age;
            const second=state.hazards.find(h=>h!==enemy&&attackable(h)&&h.role===0&&h.ahead>=-.12&&(
              form==='barrel'?h.lane===enemy.lane&&h.ahead>=enemy.ahead-2&&h.ahead-enemy.ahead<=7:
                (form==='torch'||form==='bucket')&&h.ahead<=melee(form)&&Math.abs(h.lane-state.lane)<=laneHit(form)));
            impact(enemy,0,form);
            if(second)impact(second,0,form);
            for(const target of bolts)impact(target,0,form);
          }else if(bolts.length){
            swipe.phase='strike';
            if(enemy)enemy.pending=false;
            for(const target of bolts)impact(target,0,form);
          }else if(!valid||swipe.age>=.44){
            if(enemy)enemy.pending=false;
            swipe.phase='miss';
          }
        }
        if(swipe.age>=swipe.duration&&!(swipe.phase==='jump'&&state.jumpTarget===swipe.targetId))state.combat[0]=null;
      }
      if(!bolt)return;
      bolt.age+=dt;
      if(bolt.phase==='beam'){
        const lightStep=Math.min(dt,Math.max(0,bolt.duration-bolt.age+dt));
        bolt.travel=clamp(bolt.age/bolt.duration,0,1);
        for(const hazard of state.hazards){
          if(!inLight(hazard,bolt.fromLane))continue;
          if(illuminate(hazard,state.elapsed,lightStep))impact(hazard,1,'lantern');
        }
        if(bolt.travel===1)state.combat[1]=null;
        return;
      }
      if(bolt.phase==='flight'){
        const enemy=state.hazards.find(hazard=>hazard.id===bolt.targetId);
        if(enemy)bolt.toAt=enemy.at;
        bolt.travel=Math.min(1,bolt.age/bolt.duration);
        bolt.at=bolt.fromAt+(bolt.toAt-bolt.fromAt)*bolt.travel;
        bolt.lane=bolt.fromLane+(bolt.targetLane-bolt.fromLane)*bolt.travel;
        if(bolt.travel===1){
          if(enemy?.role===1)enemy.pending=false;
          const wide=bolt.form==='torch'||bolt.form==='bucket';
          const hit=enemy&&attackable(enemy)&&(enemy.role===1||wide||bolt.form==='rope'||rangedSpecial(enemy,bolt.form))?enemy:null;
          const others=wide?state.hazards.filter(h=>h!==enemy&&attackable(h)&&
            h.at>=bolt.fromAt-.12&&h.at<=bolt.fromAt+reach(bolt.form)&&Math.abs(h.lane-bolt.targetLane)<=1&&Math.abs(h.at-bolt.toAt)<=7):[];
          const hits=bolt.form==='crystal'?prismChain(hit,state.hazards.filter(h=>attackable(h)&&rangedSpecial(h,bolt.form)&&
            h.ahead>=-.12&&h.at<=bolt.fromAt+reach(bolt.form)),(a,b)=>Math.hypot((a.lane-b.lane)*3,a.at-b.at)):
            [hit,...others].filter(h=>h&&(bolt.form!=='bucket'||h.type!=='bolt')).slice(0,2);
          if(bolt.form==='bucket')hits.push(...[hit,...others].filter(h=>h?.type==='bolt'));
          if(bolt.form==='crystal'&&hits.length){
            bolt.chain=hits.map(h=>({lane:h.lane,at:h.at}));
            for(const bounce of hits.slice(1))event('prismBounce',bounce,1);
          }
          if(bolt.form==='key'&&hit?.type==='bolt'){
            bolt.at=hit.at;bolt.lane=hit.lane;
          }
          bolt.connected=hits.length>0;
          bolt.phase=bolt.connected?'impact':'miss';
          for(const target of hits)impact(target,1,bolt.form);
        }
      }
      if(bolt.phase!=='flight'){
        bolt.impactAge=Math.max(0,bolt.age-bolt.duration);
        if(bolt.impactAge>=.24)state.combat[1]=null;
      }
    }

    function damage(hazard,detail) {
      if(!state.hp)return;
      const guard=state.shieldGuard;
      if(hazard&&guard.ready){
        Object.assign(guard,{ready:false,cooldown:7,pulse:1});
        event('shieldBlock',hazard,ids.indexOf('shield'),detail);
        if(!aiming())for(const enemy of state.hazards){
          if(!enemy.cart||enemy===hazard||enemy.status!=='ahead'||enemy.at-hazard.at<0||enemy.at-hazard.at>4)continue;
          enemy.at+=2;enemy.knockback=1;
        }
        return true;
      }
      state.hp--;
      state.hit=1;
      state.ram=0;
      if(!trial)state.speed=Math.max(0,state.speed-1.65);
      if(state.boost>0){
        state.speed=Math.max(0,state.speed-state.boost);
        state.boost=0;
        state.boostCue={kind:'loss',until:state.elapsed+1.35};
      }
      event('hit',hazard);
    }

    function steer(dt,intent) {
      if(!intent)state.laneWait=0;
      else if(state.laneWait===0){
        const next=clamp(state.targetLane+intent,0,2);
        if(next!==state.targetLane){
          const fromLane=state.lane;
          state.targetLane=next;
          state.hopTime=hopDuration;
          state.hopProgress=0;
          event('switch',null,trial?1:0,{fromLane});
        }
        state.laneWait=.48;
      }
      const difference=state.targetLane-state.lane;
      state.turn=moveToward(state.turn,clamp(difference*1.2,-1,1),dt*6);
      state.lane=moveToward(state.lane,state.targetLane,tune.steering*dt);
    }

    function occupies(hazard,atLane=state.lane) {
      return hazard.lanes.some(lane=>Math.abs(lane-atLane)<.53);
    }

    function gap() {
      return state.hazards.find(hazard=>hazard.type==='pit'&&hazard.warning&&
        hazard.ahead>=gapRadius&&(hazard.lanes.includes(state.targetLane)||occupies(hazard)));
    }

    function jumpCue() {
      const pit=gap(),grapple=ids[0]==='rope';
      if(!pit)return null;
      const edge=pit.ahead-gapRadius;
      const lane=pit.lanes.includes(state.targetLane)?state.targetLane:
        pit.lanes.reduce((a,b)=>Math.abs(b-state.lane)<Math.abs(a-state.lane)?b:a);
      const time=trial?(grapple?1.15:.68):pit.lanes.length===3?1.15:grapple?1.15:.86;
      return {id:pit.id,lane,edge,grapple,ready:!state.jumpTarget&&edge<=Math.max(state.speed,minimum)*time};
    }

    function beginJump() {
      const cue=jumpCue();
      if(!cue?.ready)return false;
      const pit=state.hazards.find(hazard=>hazard.id===cue.id);
      const swing=state.combat[0];
      if(swing?.phase==='windup'&&swing.targetId){
        const enemy=state.hazards.find(hazard=>hazard.id===swing.targetId);
        enemy.pending=false;
      }
      state.jumpTarget=cue.id;
      state.attack[0]=state.pulse[0]=1;
      state.combat[0]={age:0,duration:.36,phase:'jump',targetId:pit.id,targetLane:cue.lane,form:ids[0],fromAt:state.distance};
      event('jump',pit,0);
      if(cue.grapple)event('grapple',pit,0,{form:'rope'});
      return true;
    }

    function rideInput(p1,p2) {
      const physical=originalInput??{p1,p2};
      const directions=['p1','p2'].map((player,i)=>{
        const input=physical[player]??blank;
        const jump=jumpInputs[i],held=heldAction(input);
        const tap=!held&&(input.jump||input.action&&!input.release);
        if((held&&!jump.held)||tap){
          jump.until=state.elapsed+jumpGrace;
          jump.spent=false;
        }
        jump.held=held;
        return {x:direction(input,'x'),y:direction(input,'y'),jump:!jump.spent&&(held||jump.until>=state.elapsed)};
      });
      const [a,b]=directions;
      const jumping=a.jump&&b.jump&&beginJump();
      if(jumping)for(const jump of jumpInputs)jump.spent=true;
      state.cooperation={directions};
      return {steering:agree(a.x,b.x),accelerate:-agree(a.y,b.y),jumping};
    }

    function advanceJump(dt) {
      if(!state.jumpTarget)return;
      state.jumpAge+=dt;
      const pit=state.hazards.find(hazard=>hazard.id===state.jumpTarget);
      const across=clamp((state.distance-pit.at+gapRadius)/(2*gapRadius),0,1);
      const landing=clamp((state.distance-pit.at-gapRadius)/jumpLanding,0,1);
      const grapple=state.combat[0]?.form==='rope'&&state.combat[0].phase==='jump';
      const rise=state.distance<pit.at-gapRadius?ease(clamp(state.jumpAge/(grapple?.29:.15),0,1)):1;
      state.jump=((grapple?.55:.70)+(grapple?.55:.30)*Math.sin(across*Math.PI))*rise*(1-ease(landing));
      if(landing===1){
        state.jumpTarget=null;
        state.jumpAge=0;
        state.landing=1;
        event('land',pit,0,{kind:'pit'});
      }
    }

    function travel(dt,fromLane) {
      const previous=state.distance;
      let next=previous+state.speed*dt;
      for(const hazard of state.hazards){
        const passing=hazard.status==='passing';
        if(resolved(hazard)&&!passing)continue;
        if(hazard.type==='pit'){
          const near=hazard.at-gapRadius,far=hazard.at+gapRadius;
          if(next<near)continue;
          if(previous<near)hazard.dodge=!occupies(hazard,fromLane)&&Math.abs(state.lane-hazard.lane)<1.2;
          const jumped=state.jumpTarget===hazard.id;
          if(previous<far&&occupies(hazard)&&!jumped){
            hazard.status='hit';
            hazard.hit=1;
            damage(hazard);
          }else if(next>=far){
            hazard.status='passed';
            if(jumped)boost('jump');
            else dodge(hazard);
          }
          if(jumped&&hazard.lanes.length===lanes.length)state.trialJump=true;
          continue;
        }
        if(hazard.mandatory&&next>=hazard.at-cartContact){
          next=Math.max(previous,hazard.at-cartContact);
          if(hazard.status!=='engaged'){
            hazard.status='engaged';
            if(!damage(hazard))hazard.crash=1;
            event('block',hazard);
          }
          state.speed=Math.min(state.speed,minimum*.55);
          break;
        }
        const contact=hazard.cart?cartContact:!trial&&hazard.type==='rock'?rockContact:0;
        if(next<hazard.at-contact)continue;
        let lane=state.lane;
        const past=next-hazard.at-contact;
        if(passing&&past>0){
          const overlapTime=dt-past/(state.speed+riderSpeed);
          if(overlapTime<=0)continue;
          lane=moveToward(fromLane,lane,tune.steering*overlapTime);
        }
        if(!occupies(hazard,lane)){
          if(passing)continue;
          hazard.dodge=Math.abs(lane-hazard.lane)<1.2;
          hazard.status=hazard.cart?'passing':'passed';
          if(!trial||!hazard.cart)dodge(hazard);
        }else{
          hazard.status='broken';
          hazard.hit=1;
          if(!damage(hazard)&&hazard.cart)hazard.crash=1;
        }
      }
      state.distance=next;
    }

    function resetTrial(success) {
      if(success)state.complete++;
      state.flash=success?.55:0;
      if(state.complete>=needed)return 'win';
      const complete=state.complete;
      for(const jump of jumpInputs)jump.until=-Infinity;
      Object.assign(state,{distance:0,length,speed:tune.cruise,hp:maxHp,hit:0,jump:0,jumpAge:0,jumpTarget:null,trialJump:false,boost:0,boostCue:null,
        laneHop:0,hopProgress:0,hopTime:0,landing:0,combat:[null,null],ram:0,comboCue:null,
        shieldGuard:{ready:ids.includes('shield'),cooldown:0,pulse:0},
        reset:success?.52:.76,hazards:route(random,mode,true,complete),phase:'rails',phaseTime:0});
      updateHazards();
    }

    function braking(dt,accelerate) {
      const close=length-state.distance<=18;
      const aligned=Math.abs(state.lane-brake.targetLane)<.42;
      brake.hold=close&&aligned&&accelerate<0&&state.speed<=brake.speed?Math.min(brake.required,brake.hold+dt):0;
      if(state.distance<length)return;
      state.distance=length;
      if(brake.hold>=brake.required){
        finish('win','stopped');
      }else if(!brake.hit){
        brake.hit=true;
        damage(null);
        event('overrun');
      }
      state.speed=Math.min(state.speed,minimum*.43);
    }

    function driving(dt,{p1=blank,p2=blank}) {
      const beforeSpeed=state.speed;
      const cockpit=aiming();
      const {steering,accelerate,jumping}=cockpit?{steering:0,accelerate:0,jumping:false}:rideInput(p1,p2);
      const settling=state.phase==='braking'&&brake.hold>=brake.required;
      const brakeSpeed=settling?clamp((length-state.distance)*.58,1.25,minimum):minimum;
      const bonus=state.phase==='braking'?0:Math.max(state.boost,state.ram>0?1.25:0);
      const cruise=cockpit?cockpitCruise:tune.cruise;
      const target=accelerate<0?brakeSpeed:(accelerate>0?tune.max:cruise)+bonus;
      const engaged=state.hazards.some(hazard=>hazard.status==='engaged');
      const rolling=!trial&&state.phase==='rails'&&state.phaseTime<=.62;
      const motor=rolling?tune.cruise*ease(state.phaseTime/.62):target;
      state.speed=moveToward(state.speed,Math.min(target,motor),dt*(rolling?9.5:accelerate||bonus&&state.speed<target?tune.acceleration:1.95));
      const fromLane=state.lane;
      if(!cockpit)steer(dt,steering);
      for(const hazard of state.hazards){
        if(hazard.type==='bolt'&&hazard.status==='ahead'&&hazard.ahead<=boltLaunchRange){
          if(!hazard.launched){
            hazard.launched=true;
            event('hostileShot',hazard,1);
          }
          hazard.at-=boltSpeed*dt*approachScale(hazard,state.elapsed);
        }
        if(!hazard.cart||hazard.status!=='ahead'&&hazard.status!=='passing')continue;
        if(hazard.at-state.distance>exteriorFar+state.speed*dt)continue;
        const roll=riderSpeed*dt*approachScale(hazard,state.elapsed);
        hazard.at-=roll;
        hazard.rolled+=roll;
      }
      const swipe=state.combat[0];
      if(swipe?.targetId){
        const enemy=state.hazards.find(hazard=>hazard.id===swipe.targetId);
        if(enemy)swipe.targetAt=enemy.at;
      }
      updateHazards();
      if(!cockpit){
        advanceAttacks(dt);
        if(!jumping)beginAttack([p1,p2]);
      }
      travel(dt,fromLane);
      advanceJump(dt);
      if(cockpit){
        const allowed=crossfire.limit(state.distance);
        if(allowed<state.distance){state.distance=allowed;state.speed=Math.min(state.speed,minimum*.54);}
        crossfire.step(dt,state.distance,state.speed,p1,p2,state.lane);
      }
      if(trial){
        if(state.hp===0)return resetTrial(false);
        if(state.distance>=state.length)return resetTrial(state.trialJump);
      }else{
        if(state.hp===0){finish('lose','crash');return;}
        if(state.phase==='rails'&&state.distance>=lengths.rails)phase('ambush');
        if(state.phase==='ambush'&&state.distance>=lengths.ambush){
          if(crossfire){
            state.combat=[null,null];
            for(const hazard of state.hazards)if(!resolved(hazard))hazard.status='passed';
            state.lane=state.targetLane;
            state.turn=0;
            state.cooperation=null;
            for(const jump of jumpInputs)Object.assign(jump,{held:false,spent:false,until:-Infinity});
          }
          phase('climax');
          crossfire?.step(0,state.distance,state.speed,blank,blank,state.lane);
        }
        if(state.phase==='climax'&&state.distance>=lengths.climax)phase('braking');
        if(state.phase==='braking')braking(dt,accelerate);
        if(state.hp===0&&!state.result)finish('lose','crash');
      }
      state.firstPerson=moveToward(state.firstPerson,state.phase==='climax'?1:0,dt*1.65);
      state.throttle=moveToward(state.throttle,accelerate,dt*4.5);
      state.acceleration=dt>0?(state.speed-beforeSpeed)/dt:0;
      state.drive=moveToward(state.drive,clamp(Math.max(state.throttle,state.acceleration/8),0,1),dt*4.8);
      state.braking=moveToward(state.braking,clamp(Math.max(-state.throttle,-state.acceleration/8),0,1),dt*5.2);
      state.actors.forEach((actor,i)=>{
        actor.action=state.attack[i];
        actor.moving=!engaged&&(!!accelerate||Math.abs(state.turn)>.11);
      });
      updateHazards();
    }

    function tick(dt,input={}) {
      if(trial&&state.complete>=needed)return 'win';
      if(state.phase==='won'||state.phase==='lost')return state.result;
      syncTrialRoute();
      const wall=originalElapsed??dt,physical=originalInput??input;
      state.controls=state.phase==='resolving'?[sample(),sample()]:[sample(physical.p1),sample(physical.p2)];
      state.elapsed+=wall;
      state.phaseTime+=wall;
      state.flash=Math.max(0,state.flash-dt);
      state.hit=Math.max(0,state.hit-dt*2.05);
      state.boost=Math.max(0,state.boost-dt*boostDecay);
      if(state.boostCue?.until<=state.elapsed)state.boostCue=null;
      if(state.comboCue?.until<=state.elapsed)state.comboCue=null;
      state.ram=Math.max(0,state.ram-dt);
      const guard=state.shieldGuard;
      guard.cooldown=Math.max(0,guard.cooldown-dt);
      guard.pulse=Math.max(0,guard.pulse-dt*2.25);
      guard.ready=ids.includes('shield')&&!guard.cooldown;
      const previousHop=state.hopTime;
      state.hopTime=Math.max(0,state.hopTime-dt);
      state.landing=Math.max(0,state.landing-dt*4.4);
      state.hopProgress=previousHop>0?1-state.hopTime/hopDuration:0;
      state.laneHop=state.hopTime>0?Math.sin(Math.PI*state.hopProgress):0;
      if(previousHop>0&&!state.hopTime){
        state.landing=1;
        event('land',null,trial?1:0,{kind:'lane'});
      }
      state.laneWait=Math.max(0,state.laneWait-dt);
      for(let i=0;i<2;i++){
        cooldown[i]=Math.max(0,cooldown[i]-dt);
        state.attack[i]=state.pulse[i]=Math.max(0,state.attack[i]-dt*3.25);
      }
      for(const hazard of state.hazards){
        hazard.hit=Math.max(0,hazard.hit-dt*2.2);
        hazard.crash=Math.max(0,hazard.crash-dt*2.2);
        hazard.knockback=Math.max(0,(hazard.knockback??0)-dt*2.8);
      }

      if(state.phase==='resolving'){
        state.speed=moveToward(state.speed,0,wall*8);
        state.firstPerson=moveToward(state.firstPerson,0,wall*1.55);
        state.turn=moveToward(state.turn,0,wall*3);
        state.throttle=moveToward(state.throttle,0,wall*3);
        state.drive=moveToward(state.drive,0,wall*3);
        state.braking=moveToward(state.braking,0,wall*3);
        state.acceleration=0;
        state.jump=moveToward(state.jump,0,wall*2.2);
        state.actors.forEach(actor=>{actor.action=0;actor.moving=false;});
        if(state.phaseTime>=1.65){
          phase(state.result==='win'?'won':'lost');
          return state.result;
        }
        return;
      }
      if(trial&&state.reset>0){state.reset=Math.max(0,state.reset-dt);return;}
      if(!trial&&state.phase!=='boarding')state.timeLeft=Math.max(0,state.timeLeft-wall);
      if(state.phase==='boarding')boarding(dt,physical);
      else {
        const result=driving(dt,input);
        if(result)return result;
      }
      if(!trial&&state.timeLeft===0&&!state.result)finish('lose','timeout');
    }

    const boardingCues=()=>state.actors.map((actor,i)=>actor.boarded?null:boardingLabels[i]);

    function cues() {
      if(state.phase==='boarding')return boardingCues().map(label=>label??'탑승 완료');
      if(state.result)return ['',''];
      if(state.phase==='braking')return ['A/D + ←/→ · 정차선','S + ↓ 유지 · 정차'];
      const actions=actionLabels();
      if(aiming())return ['WASD · 조준 / SPACE · '+actions[0],'방향키 · 조준 / ENTER · '+actions[1]];
      const cue=jumpCue();
      const requested=targets();
      return [
        cue?.ready?'SPACE + ENTER · 함께 도약':requested[0]?'SPACE · '+actions[0]:'WASD · 같은 방향 함께',
        cue?.ready?'SPACE + ENTER · 함께 도약':requested[1]?'ENTER · '+(requested[1].shielded?'방패 파괴':actions[1]):'방향키 · 같은 방향 함께',
      ];
    }

    function view() {
      syncTrialRoute();
      const cockpit=aiming();
      const actionable=!state.result&&state.phase!=='boarding'&&!state.reset?targets():[null,null];
      const toolRequests=cockpit?crossfire.requests():actionable.map(enemy=>enemy?'tap':null);
      const player=actionable[1]?1:actionable[0]?0:null;
      const enemy=player===null?null:actionable[player];
      const cue=jumpCue();
      const actions=actionLabels();
      const prompt=cue?{player:0,key:'SPACE + ENTER',label:cue.grapple?'함께 밧줄 도약':'함께 도약',anchor:'cart',ready:cue.ready}
        :enemy?{player,key:key[player],label:enemy.shielded?'방패 파괴':actions[player],anchor:'target',ready:true}:null;
      const next=state.hazards.find(hazard=>!resolved(hazard)&&hazard.ahead>=-.12)??null;
      const firstDistance=practice?lengths.ambush:0;
      return {...state,state,mode,forms:forms.slice(),formIds:ids.slice(),duration,needed,mission:trials[mode],prompt,jumpCue:cue,toolRequests,next,practice,actionLabels:actions,
        boardingCues:state.phase==='boarding'?boardingCues():null,
        shieldGuard:{...state.shieldGuard},
        crossfire:crossfire?.view(cockpit)??null,
        progress:trial?state.complete/needed:state.result==='win'?1:Math.min(.99,(state.distance-firstDistance)/(length-firstDistance)),
      };
    }

    return {
      name:'미친 폭주 광차',rule:trials[mode].rule,verb:'같은 광차를 몰아 틈을 건너고, 힘을 합쳐 해골 수문장을 뚫으세요.',
      get sword(){return 'WASD · 2P와 같은 방향 / SPACE · '+actionLabels()[0]+' / 함께 도약';},
      get wand(){return '방향키 · 1P와 같은 방향 / ENTER · '+actionLabels()[1]+' / 함께 도약';},
      duration,view,tick,cues,setForms,progress:()=>view().progress,
      fitAim(aspect){crossfire?.setAspect(aspect);},
      finishAs(outcome){
        if(trial||outcome!=='win'&&outcome!=='lose')return;
        Object.assign(state,{result:outcome,reason:'debug',speed:0,jump:0,jumpAge:0,jumpTarget:null,turn:0,firstPerson:0,
          boost:0,boostCue:null,
          throttle:0,acceleration:0,drive:0,braking:0,laneHop:0,hopProgress:0,hopTime:0,landing:0,combat:[null,null],
          controls:[sample(),sample()]});
        if(outcome==='win'){
          state.distance=length;
          state.lane=state.targetLane=brake.targetLane;
          brake.hold=brake.required;
        }
        state.actors.forEach((actor,i)=>Object.assign(actor,{...slot(seatX(i),seatZ),boarded:true,boarding:1}));
        phase(outcome==='win'?'won':'lost');
        updateHazards();
      },
      frame(input,wall,run){
        originalInput=input;originalElapsed=wall;
        try{return run();}finally{originalInput=originalElapsed=null;}
      },
    };
  }

  // The autoplay builds the same held and pressed controls as the keyboard.
  // It never moves the cart or changes a hazard itself.
  function pressAction(view,i,input,ready,wrong,pressed) {
    const down=(ready&&!!view.toolRequests[i]||wrong)&&!pressed[i];
    input.action=down&&!pressed[i];
    input.held=down;
    pressed[i]=down;
  }

  function aimPilot(view,outcome,pressed,attempts) {
    const p1={},p2={},combat=view.crossfire;
    const threats=combat.targets.filter(target=>!['defeated','hit','passing'].includes(target.status));
    for(const [i,input] of [p1,p2].entries()){
      const from=combat.aim[i];
      const target=threats.filter(enemy=>enemy.role===i&&!enemy.pending).sort((a,b)=>a.ahead-b.ahead)[0];
      const to=outcome==='win'?target?.weak:{x:.88,y:i?.84:.59};
      if(to){
        const x=to.x-from.x,y=to.y-from.y;
        input.x=Math.abs(x)>.016?Math.sign(x):0;
        input.y=Math.abs(y)>.016?Math.sign(y):0;
      }
      const close=target&&Math.hypot((target.weak.x-from.x)/(i?target.weak.radiusX:from.radiusX),
        (target.weak.y-from.y)/(i?target.weak.radiusY:from.radiusY))<.60;
      const ready=outcome==='win'&&!!(target?.armed&&close);
      const wrongId=threats.find(enemy=>enemy.vulnerable)?.id;
      const wrong=outcome==='lose'&&wrongId&&!view.toolRequests[i]&&!attempts.has(`${wrongId}-${i}`);
      if(wrong)attempts.add(`${wrongId}-${i}`);
      pressAction(view,i,input,ready,wrong,pressed);
    }
    return {p1,p2};
  }

  function pilot(view,outcome,pressed,attempts) {
    const p1={},p2={};
    if(view.phase==='boarding'){
      view.actors.forEach((actor,i)=>{
        if(actor.boarded||actor.boarding)return;
        const x=seatX(i)-actor.x,y=seatZ-actor.z,scale=1/Math.max(.01,Math.hypot(x,y));
        Object.assign(i?p2:p1,{x:x*scale,y:y*scale});
      });
      return {p1,p2};
    }
    if(view.result)return {p1,p2};
    if(view.crossfire?.active)return aimPilot(view,outcome,pressed,attempts);
    const hazard=view.hazards.find(item=>!resolved(item)&&item.ahead>=-.12);
    let desired=view.targetLane;
    const collect=[];
    let wrongAttack=-1;
    if(view.phase==='braking'){
      desired=outcome==='lose'?(view.brake.targetLane===1?0:1):view.brake.targetLane;
      p1.y=outcome==='lose'?-1:1;
    }else if(hazard&&hazard.ahead<=34){
      if(outcome==='lose'){
        desired=hazard.lane;
        if(hazard.ahead<8&&!attempts.has(hazard.id)){
          attempts.add(hazard.id);
          wrongAttack=Number.isInteger(hazard.role)?1-hazard.role:hazard.type==='pit'?0:1;
          if(view.toolRequests[wrongAttack])wrongAttack=-1;
        }
      }else if(hazard.type!=='pit'&&(hazard.mandatory||hazard.type==='monster'||hazard.type==='ward')){
        desired=hazard.lane;
        const approach=hazard.role===0?view.meleeRange+6:hazard.mandatory?view.wandRange+2:0;
        if(hazard.ahead<approach)p1.y=1;
        collect.push(hazard.role);
      }else if(hazard.type!=='pit'){
        desired=lanes.filter(lane=>!hazard.lanes.includes(lane))
          .sort((a,b)=>Math.abs(a-view.targetLane)-Math.abs(b-view.targetLane))[0]??desired;
      }
    }
    if(desired!==view.targetLane)p1.x=p2.x=Math.sign(desired-view.targetLane);
    p2.y=p1.y;
    for(const [i,input] of [p1,p2].entries()){
      pressAction(view,i,input,collect.includes(i),wrongAttack===i,pressed);
    }
    if(outcome==='win'&&view.jumpCue?.ready&&(!pressed[0]||!pressed[1])){
      for(const [i,input] of [p1,p2].entries())input.action=input.held=pressed[i]=true;
    }
    return {p1,p2};
  }

  function create(incoming,seed,options={}) {
    const forms=rosterFor(incoming);
    const mode=0;
    const raw=makeSimulation(forms,mode,seeded(seed),options);
    const game=window.HellFormTools?.wrap(0,mode,forms,raw)??raw;
    let autoplay=null,pressed=[false,false];
    const attempts=new Set();
    return {
      ...game,
      cues:raw.cues,
      view:()=>({...game.view(),prompt:raw.view().prompt,autopilot:autoplay}),
      setForms(roster){game.setForms(rosterFor(roster));},
      setAutopilot(outcome){
        autoplay=outcome==='win'||outcome==='lose'?outcome:null;
        pressed=[false,false];
        attempts.clear();
      },
      tick(dt,input={},wall=dt){
        const controls=autoplay?pilot(game.view(),autoplay,pressed,attempts):input;
        return raw.frame(controls,wall,()=>game.tick(dt,controls));
      },
      draw(ctx,result,transform,{upgrade}={}){
        const {left,right,top,bottom}=window.Hell3D.playfieldBounds(ctx);
        raw.fitAim((right-left)/(bottom-top));
        const current={...raw.view(),autopilot:autoplay};
        window.HellRunawayCart3D.draw(ctx,result?{...current,result}:current,transform,upgrade);
      },
    };
  }

  function createTrial(mode,forms,random,needed) {
    return makeSimulation(rosterFor(forms),mode,random,{trial:true,needed});
  }

  window.HellRunawayCart=Object.freeze({create,createTrial,gapRadius,exteriorFar,exteriorPast});
})();
