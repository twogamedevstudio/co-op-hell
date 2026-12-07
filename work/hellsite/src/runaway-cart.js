(() => {
  'use strict';

  const lanes = Object.freeze([0,1,2]);
  const base = [{id:'sword',name:'검'},{id:'wand',name:'지팡이'}];
  const {formId,profile,mark,combo,breaksRock,formEvents,hammerWindup,lightDuration,illuminated,illuminate,approachScale,
    prismChain}=window.HellCartCrossfire;
  const rosterFor=incoming=>base.map((fallback,i)=>{
    const form=incoming?.[i];
    return typeof form==='string'?{id:form}:form?{...form}:{...fallback};
  });
  const configurations = [
    {cruise:6.35,max:10.3,acceleration:4.7,steering:3.7,reach:19,melee:6.35},
    {cruise:5.90,max:9.65,acceleration:4.3,steering:3.5,reach:20,melee:6.10},
    {cruise:6.77,max:10.8,acceleration:5.15,steering:4.3,reach:19.5,melee:6.80},
  ];
  const trials = [
    {rule:'광차 제동과 도약', description:'같은 방향으로 조종하고 틈에서 함께 도약하세요. 화살표 선로에서 S와 ↓를 유지해 정차하세요.'},
    {rule:'유령 선로', description:'SPACE와 ENTER로 함께 도약하세요. 유령은 어느 쪽이든 공격할 수 있어요. 화살표에서 함께 정차하세요.'},
    {rule:'유령 해골 수문장', description:'SPACE와 ENTER로 함께 도약하고, 유령 해골은 두 사람 모두 공격하세요. 화살표에서 함께 정차하세요.'},
  ];
  const clamp = (value,low,high)=>Math.max(low,Math.min(high,value));
  const moveToward = (value,target,step)=>value+clamp(target-value,-step,step);
  const randomLane = random=>Math.floor(random()*3);
  const resolved = hazard=>hazard.status==='broken'||hazard.status==='passed'||hazard.status==='hit';
  const creature=hazard=>['monster','ward','skeleton'].includes(hazard.type);
  const attackable = hazard=>hazard.status==='windup'||hazard.type==='bolt'&&hazard.launched&&!resolved(hazard);
  const key = ['SPACE','ENTER'];
  const gapRadius=2.07,jumpLanding=.55,jumpGrace=.36;
  const chaseSpeed=2.55, windupTime=1.35, strikeReach=3.3, rockContact=2.65;
  const boardingLabels=['D','←'];
  const boltSpeed=6.8, boltLaunchRange=31;
  const boostGain=1.35, boostMax=2, comboMax=2.6, boostDecay=.28;
  const exteriorFar=61, exteriorPast=-5;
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

  function route(random,mode,trial,round) {
    const hazards=[];
    function add(type,at,lane=randomLane(random),options={}){
      const {lanes:footprint}=options;
      const enemy=creature({type}),dual=type==='skeleton';
      hazards.push({
        id:`${round}-${hazards.length}-${type}`,type,at,ahead:at,lane,lanes:footprint??[lane],dual,
        ...(dual&&{strikes:[false,false]}),
        status:enemy?'hidden':'ahead',windup:0,attackMotion:0,armed:false,inRange:false,pending:false,warning:false,hit:0,
      });
    }
    if(trial){
      add('rock',6);
      add('pit',14,1,{lanes});
      add(['monster','ward','skeleton'][mode],36);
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

    add('rock',139+Math.floor(random()*5));
    const first=random()<.5?'monster':'ward';
    const second=first==='monster'?'ward':'monster';
    add(first,166+Math.floor(random()*5));
    add(second,193+Math.floor(random()*5));
    add('skeleton',211+Math.floor(random()*4));
    add('bolt',237,(shelf+1)%3);

    add('rock',254,remainingLanes[1]);
    add('pit',269,1,{lanes});
    const firstPass=shelf===0?2:0, lastPass=2-firstPass;
    add('rock',296,1,{lanes:lanes.filter(lane=>lane!==firstPass)});
    add('pit',309,1,{lanes});
    add(second,334+Math.floor(random()*4));
    add('bolt',342,firstPass);
    add('rock',351,1,{lanes:lanes.filter(lane=>lane!==lastPass)});
    add('skeleton',373+Math.floor(random()*4));
    add('pit',385,lastPass);
    add('rock',393,1);
    add('pit',402,1,{lanes});
    add(first,416+Math.floor(random()*4));
    return hazards;
  }

  function makeSimulation(forms,mode,random,{trial=false,needed=1}={}) {
    const duration=trial?92:88;
    const warningRange=trial?boltLaunchRange:39;
    const tune=configurations[mode],length=trial?43:432,stopZone=trial?14:18;
    const melee=form=>tune.melee+1.5+(profile(form).reach??0);
    const reach=form=>tune.reach+(trial?1:0)+(profile(form,1).range??0)*.5;
    const laneHit=form=>profile(form).lane??.49;
    const ids=forms.map(formId);
    const actionLabels=()=>ids.map(id=>profile(id).label);
    const minimum=3.15, hopDuration=.30;
    const maxHp=trial?3:5, cooldown=[0,0];
    const stopRoll=random(), retryRandom=trial?seeded(stopRoll*0x100000000):null;
    const brake={targetLane:Math.floor(stopRoll*3),distance:length,hold:0,required:.65,speed:4.10,buffered:false};
    const brakeConfirmed=()=>brake.hold>=brake.required;
    const state={
      phase:trial?'rails':'boarding',phaseTime:0,elapsed:0,timeLeft:duration,complete:0,flash:0,reset:0,
      hp:maxHp,maxHp,distance:0,length,speed:trial?tune.cruise:0,startSpeed:tune.cruise,
      maxSpeed:tune.max,boostedMaxSpeed:tune.max+comboMax,
      attackRange:reach(ids[1]),wandRange:reach(ids[1]),meleeRange:melee(ids[0]),hit:0,jump:0,turn:0,
      boost:0,boostCue:null,shieldGuard:{ready:ids.includes('shield'),cooldown:0,pulse:0},comboCue:null,ram:0,
      throttle:0,acceleration:0,drive:0,braking:0,laneHop:0,hopProgress:0,hopTime:0,landing:0,
      jumpAge:0,jumpTarget:null,targetLane:1,lane:1,target:1,laneWait:0,result:null,reason:null,trialJump:false,cooperation:null,
      actors:trial?base.map((_,i)=>({...slot(seatX(i),seatZ),boarded:true,boarding:1})):[slot(-1.64,1.16),slot(1.64,1.16)],
      attack:[0,0],pulse:[0,0],combat:[null,null],hazards:route(random,mode,trial,0),brake,events:[],controls:[sample(),sample()],
    };
    let originalInput=null, originalElapsed=null, serial=0;
    const jumpInputs=base.map(()=>({held:false,spent:false,blocked:false,until:-Infinity}));

    function setForms(roster) {
      for(const [i,form] of rosterFor(roster).entries()){
        forms[i]=form;
        ids[i]=formId(forms[i],i);
      }
      state.attackRange=state.wandRange=reach(ids[1]);
      state.meleeRange=melee(ids[0]);
      state.shieldGuard.ready=ids.includes('shield')&&!state.shieldGuard.cooldown;
      updateHazards();
    }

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
      for(const hazard of state.hazards){
        hazard.ahead=hazard.at-state.distance;
        hazard.warning=hazard.status!=='hidden'&&!resolved(hazard)&&hazard.ahead<=warningRange&&hazard.ahead>=-.65;
        const rock=hazard.type==='rock'&&breaksRock(ids[0])&&!resolved(hazard);
        const valid=(attackable(hazard)||rock)&&hazard.ahead>=-.12;
        const closing=state.speed+(creature(hazard)?chaseSpeed:0);
        hazard.burning=hazard.burnUntil>state.elapsed;
        hazard.doused=hazard.douseUntil>state.elapsed;
        hazard.tagged=hazard.tagUntil>state.elapsed;
        hazard.exposed=illuminated(hazard,state.elapsed);
        hazard.inRange=valid&&hazard.ahead<=state.wandRange;
        hazard.armed=valid&&!hazard.pending&&hazard.ahead<=(rock?state.meleeRange+closing*.18:state.wandRange);
      }
      if(state.combat[0]?.targetAt!=null)state.combat[0].ahead=state.combat[0].targetAt-state.distance;
      if(state.combat[1])state.combat[1].ahead=state.combat[1].at-state.distance;
      const upcoming=state.hazards.find(hazard=>hazard.warning&&hazard.ahead>=-.12);
      state.target=state.phase==='braking'?brake.targetLane:upcoming?.lane??state.targetLane;
      brake.distance=Math.max(0,state.length-state.distance);
    }
    updateHazards();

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
      const pool=state.hazards.filter(h=>h.armed).sort((a,b)=>a.ahead-b.ahead);
      const close=pool.find(h=>(creature(h)&&!h.strikes?.[0]||h.type==='rock'&&breaksRock(blade))&&
        h.ahead<=melee(blade)+(h.doused?2.4:0)+(state.speed+chaseSpeed)*.18&&aligned(h,blade));
      if(wand==='lantern')return [close??null,pool.find(h=>!h.strikes?.[1]&&inLight(h,state.lane))??null];
      const spread=Math.max(.60,profile(wand,1).lane??0);
      const ranged=pool.find(h=>h.type==='bolt'&&Math.abs(h.lane-state.lane)<=spread)
        ??pool.find(h=>attackable(h)&&!h.strikes?.[1]&&Math.abs(h.lane-state.lane)<=spread);
      return [close??null,ranged??null];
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
      if(enemy.dual){
        if(enemy.strikes[player])return;
        if(player===1&&form!=='lantern')mark(enemy,form,state.elapsed);
        enemy.strikes[player]=true;
        event('teamHit',enemy,player);
        if(!enemy.strikes.every(Boolean))return;
      }
      const team=enemy.dual&&combo(enemy,form,state.elapsed);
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

    function beginAttack(inputs) {
      const wanted=targets();
      const [blade,wand]=ids;
      for(const [i,input] of inputs.entries()){
        if(!input.action||cooldown[i]>0||jumpInputs[i].blocked)continue;
        const active=state.combat[i]?.phase;
        if(active==='windup'||active==='flight'||active==='beam')continue;
        const enemy=wanted[i];
        if(!enemy&&jumpCue())continue;
        cooldown[i]=profile(ids[i]).cooldown??(ids[i]==='barrel'?.85:.21);
        state.attack[i]=state.pulse[i]=1;
        const fromLane=state.lane,targetLane=enemy?.lane??fromLane;
        const common={age:0,targetId:enemy?.id??null,targetAt:enemy?.at??null,targetLane,fromLane,connected:false};
        if(enemy&&!creature(enemy))enemy.pending=true;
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
          const closing=enemy?.type==='bolt'?boltSpeed:enemy&&creature(enemy)?chaseSpeed:0;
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
          const valid=enemy&&(attackable(enemy)||rock&&!resolved(enemy));
          const reachable=h=>!resolved(h)&&aligned(h,form)&&h.ahead<=melee(form)+(h.doused?2.4:0)&&h.ahead>=-.12;
          const clearsBolts=form==='barrel'||form==='bucket';
          const bolts=clearsBolts?state.hazards.filter(h=>h.type==='bolt'&&reachable(h)):[];
          if(form==='hammer'){
            const rock=state.hazards.find(h=>h.type==='rock'&&reachable(h));
            const enemies=state.hazards.filter(h=>creature(h)&&attackable(h)&&reachable(h)).slice(0,2);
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
            const second=state.hazards.find(h=>h!==enemy&&creature(h)&&attackable(h)&&h.ahead>=-.12&&(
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
          if(hazard.strikes?.[1]||!inLight(hazard,bolt.fromLane))continue;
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
          if(enemy)enemy.pending=false;
          const wide=bolt.form==='torch'||bolt.form==='bucket';
          const hit=enemy&&attackable(enemy)?enemy:null;
          const others=wide?state.hazards.filter(h=>h!==enemy&&attackable(h)&&
            h.at>=bolt.fromAt-.12&&h.at<=bolt.fromAt+reach(bolt.form)&&Math.abs(h.lane-bolt.targetLane)<=1&&Math.abs(h.at-bolt.toAt)<=7):[];
          const hits=bolt.form==='crystal'?prismChain(hit,state.hazards.filter(h=>attackable(h)&&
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
        return true;
      }
      state.hp--;
      state.hit=1;
      state.ram=0;
      state.speed=Math.max(0,state.speed-1.65);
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
      const time=pit.lanes.length===3||grapple?1.15:.86;
      const eta=edge/Math.max(state.speed,minimum);
      return {id:pit.id,lane,edge,grapple,ready:!state.jumpTarget&&eta<=time,reserved:eta<=time+jumpGrace};
    }

    const jumpReserved=()=>!!(state.jumpTarget||jumpCue()?.reserved);

    function beginJump() {
      const cue=jumpCue();
      if(!cue?.ready)return false;
      const pit=state.hazards.find(hazard=>hazard.id===cue.id);
      const swing=state.combat[0];
      if(swing?.phase==='windup'&&swing.targetId){
        const enemy=state.hazards.find(hazard=>hazard.id===swing.targetId);
        if(enemy)enemy.pending=false;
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
      const reserved=jumpReserved();
      const directions=['p1','p2'].map((player,i)=>{
        const input=physical[player]??blank;
        const jump=jumpInputs[i],held=heldAction(input);
        const tap=!held&&(input.jump||input.action&&!input.release);
        if((held&&!jump.held)||tap){
          jump.until=state.elapsed+jumpGrace;
          jump.spent=false;
          jump.blocked=false;
        }
        if(reserved&&(held||tap))jump.blocked=true;
        jump.held=held;
        return {x:direction(input,'x'),y:direction(input,'y'),jump:!jump.spent&&(held||jump.until>=state.elapsed)};
      });
      const [a,b]=directions;
      if(a.jump&&b.jump&&beginJump())for(const jump of jumpInputs)jump.spent=true;
      state.cooperation={directions};
      return {steering:agree(a.x,b.x),accelerate:-agree(a.y,b.y)};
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
      const next=previous+state.speed*dt;
      for(const hazard of state.hazards){
        if(resolved(hazard)||creature(hazard))continue;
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
        const contact=hazard.type==='rock'?rockContact:0;
        if(next<hazard.at-contact)continue;
        if(!occupies(hazard)){
          hazard.dodge=Math.abs(state.lane-hazard.lane)<1.2;
          hazard.status='passed';
          dodge(hazard);
        }else{
          hazard.status='broken';
          hazard.hit=1;
          damage(hazard);
        }
      }
      state.distance=next;
    }

    function resetTrial(success) {
      if(success)state.complete++;
      state.flash=success?.55:0;
      if(state.complete>=needed)return 'win';
      const complete=state.complete;
      for(const jump of jumpInputs)Object.assign(jump,{until:-Infinity,spent:true,blocked:true});
      Object.assign(brake,{targetLane:randomLane(retryRandom),hold:0,distance:length,buffered:false});
      Object.assign(state,{distance:0,length,speed:tune.cruise,hp:maxHp,hit:0,jump:0,jumpAge:0,jumpTarget:null,trialJump:false,boost:0,boostCue:null,
        laneHop:0,hopProgress:0,hopTime:0,landing:0,combat:[null,null],ram:0,comboCue:null,
        shieldGuard:{ready:ids.includes('shield'),cooldown:0,pulse:0},
        reset:success?.52:.76,hazards:route(retryRandom,mode,true,complete),phase:'rails',phaseTime:0});
      updateHazards();
    }

    function braking(dt,accelerate) {
      const aligned=Math.abs(state.lane-brake.targetLane)<.42;
      if(!brakeConfirmed()){
        brake.hold=aligned&&accelerate<0&&state.speed<=brake.speed?Math.min(brake.required,brake.hold+dt):0;
      }
      if(state.distance<length)return;
      state.distance=length;
      brake.distance=0;
      if(trial&&!state.trialJump)return resetTrial(false);
      if(brakeConfirmed()){
        if(trial)return resetTrial(true);
        finish('win','stopped');
      }else if(!brake.buffered){
        brake.buffered=true;
        state.speed=0;
        damage(null);
        event('overrun');
        if(state.hp===0){
          if(trial)return resetTrial(false);
          finish('lose','overrun');
        }
      }
    }

    function moveThreats(dt) {
      for(const hazard of state.hazards){
        if(resolved(hazard))continue;
        if(hazard.type==='bolt'&&hazard.ahead<=boltLaunchRange){
          if(!hazard.launched){
            hazard.launched=true;
            event('hostileShot',hazard,1);
          }
          hazard.at-=boltSpeed*dt*approachScale(hazard,state.elapsed);
        }
        if(!creature(hazard))continue;
        if(hazard.status==='hidden'){
          if(hazard.ahead>(trial?22:35))continue;
          hazard.status='ahead';
          event('approach',hazard);
        }
        if(hazard.status==='ahead'){
          const speed=chaseSpeed*approachScale(hazard,state.elapsed);
          hazard.at-=speed*dt;
          if(hazard.ahead<=22)hazard.lane=moveToward(hazard.lane,state.lane,dt*speed*.56);
          if(hazard.at-state.distance>strikeReach+(state.speed+chaseSpeed)*.95)continue;
          hazard.status='windup';
          hazard.strikeLane=Math.round(state.lane);
          event('windup',hazard);
        }
        if(hazard.status==='windup'){
          hazard.windup=Math.min(1,hazard.windup+dt/windupTime);
          hazard.lane=moveToward(hazard.lane,hazard.strikeLane,dt*3);
          hazard.at=Math.max(state.distance+state.speed*dt+1.65,hazard.at-chaseSpeed*dt);
        }
      }
    }

    function strikeThreats() {
      for(const hazard of state.hazards){
        if(hazard.status!=='windup'||hazard.windup<1)continue;
        hazard.attackMotion=1;
        event('enemyStrike',hazard);
        if(hazard.at-state.distance<=strikeReach&&Math.abs(state.lane-hazard.strikeLane)<.54&&!state.jumpTarget){
          hazard.status='hit';
          damage(hazard);
        }else{
          hazard.status='passed';
          hazard.dodge=true;
          dodge(hazard);
        }
      }
    }

    function driving(dt,{p1=blank,p2=blank}) {
      const beforeSpeed=state.speed;
      const {steering,accelerate}=rideInput(p1,p2);
      const settling=state.phase==='braking'&&brakeConfirmed();
      const bonus=state.phase==='braking'?0:Math.max(state.boost,state.ram>0?1.25:0);
      const target=settling||accelerate<0?minimum:(accelerate>0?tune.max:tune.cruise)+bonus;
      const rolling=!trial&&state.phase==='rails'&&state.phaseTime<=.62;
      const motor=rolling?tune.cruise*ease(state.phaseTime/.62):target;
      const stationBrake=state.phase==='braking'&&(settling||accelerate<0);
      const rate=rolling?9.5:stationBrake?tune.acceleration*1.6:accelerate||bonus&&state.speed<target?tune.acceleration:1.95;
      state.speed=brake.buffered?0:moveToward(state.speed,Math.min(target,motor),dt*rate);
      const fromLane=state.lane;
      steer(dt,settling?0:steering);
      moveThreats(dt);
      const swipe=state.combat[0];
      if(swipe?.targetId){
        const enemy=state.hazards.find(hazard=>hazard.id===swipe.targetId);
        if(enemy)swipe.targetAt=enemy.at;
      }
      updateHazards();
      advanceAttacks(dt);
      if(!jumpReserved())beginAttack([p1,p2]);
      travel(dt,fromLane);
      advanceJump(dt);
      strikeThreats();
      if(state.hp===0){
        if(trial)return resetTrial(false);
        finish('lose','crash');
        return;
      }
      if(state.phase==='rails'&&state.hazards.some(h=>creature(h)&&!['hidden','passed','hit','broken'].includes(h.status)))phase('ambush');
      if(state.distance>=length-stopZone&&state.phase!=='braking')phase('braking');
      if(state.phase==='braking'){
        const result=braking(dt,accelerate);
        if(result||state.reset||state.result)return result;
      }
      state.throttle=moveToward(state.throttle,accelerate,dt*4.5);
      state.acceleration=dt>0?(state.speed-beforeSpeed)/dt:0;
      state.drive=moveToward(state.drive,clamp(Math.max(state.throttle,state.acceleration/8),0,1),dt*4.8);
      state.braking=moveToward(state.braking,clamp(Math.max(-state.throttle,-state.acceleration/8),0,1),dt*5.2);
      state.actors.forEach((actor,i)=>{
        actor.action=state.attack[i];
        actor.moving=!!accelerate||Math.abs(state.turn)>.11;
      });
      updateHazards();
    }

    function tick(dt,input={}) {
      if(trial&&state.complete>=needed)return 'win';
      if(state.phase==='won'||state.phase==='lost')return state.result;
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
        hazard.attackMotion=Math.max(0,hazard.attackMotion-dt*3.3);
        hazard.knockback=Math.max(0,(hazard.knockback??0)-dt*2.8);
      }

      if(state.phase==='resolving'){
        state.speed=moveToward(state.speed,0,wall*8);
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
      if(!trial)state.timeLeft=Math.max(0,state.timeLeft-wall);
      if(state.phase==='boarding')boarding(dt,physical);
      else {
        const result=driving(dt,input);
        if(result)return result;
      }
      if(!trial&&state.timeLeft===0&&!state.result&&!brakeConfirmed())finish('lose','timeout');
    }

    const boardingCues=()=>state.actors.map((actor,i)=>actor.boarded?null:boardingLabels[i]);

    function cues() {
      if(state.phase==='boarding')return boardingCues().map(label=>label??'탑승 완료');
      if(state.result)return ['',''];
      if(state.phase==='braking')return brakeConfirmed()?['정차 중','정차 중']:['A/D + ←/→ · 화살표 선로','S + ↓ 유지 · 정차'];
      const actions=actionLabels();
      const cue=jumpCue();
      const requested=targets();
      const team=teamThreat();
      return actions.map((action,i)=>cue?.reserved||state.jumpTarget?'SPACE + ENTER · 함께 도약':
        team?teamLabel(team):requested[i]?key[i]+' · '+action:(i?'방향키':'WASD')+' · 같은 방향 함께');
    }

    const teamThreat=()=>state.hazards.find(h=>h.dual&&attackable(h)&&h.ahead<=state.wandRange);
    const teamLabel=enemy=>enemy.strikes.some(Boolean)?
      `${enemy.strikes[0]?2:1}P 남음 · 유령 해골 협동 공격`:'SPACE + ENTER · 유령 해골 협동 공격';

    function view() {
      const actionable=!state.result&&state.phase!=='boarding'&&!state.reset&&!jumpReserved()?targets():[null,null];
      const toolRequests=actionable.map(enemy=>enemy?'tap':null);
      const player=actionable[1]?1:actionable[0]?0:null;
      const enemy=player===null?null:actionable[player];
      const cue=jumpCue();
      const actions=actionLabels();
      const team=teamThreat(), alert=state.hazards.find(h=>h.status==='windup');
      const prompt=cue?.reserved?{player:0,key:'SPACE + ENTER',label:cue.grapple?'함께 밧줄 도약':'함께 도약',anchor:'cart',ready:cue.ready}
        :enemy?{player,key:key[player],label:enemy.dual?teamLabel(enemy):actions[player],anchor:'target',ready:true}:null;
      const next=state.hazards.find(hazard=>hazard.warning&&!resolved(hazard)&&hazard.ahead>=-.12)??null;
      return {...state,state,mode,forms:forms.slice(),formIds:ids.slice(),duration,needed,mission:trials[mode],prompt,jumpCue:cue,toolRequests,next,actionLabels:actions,
        team:team?{label:teamLabel(team),strikes:team.strikes}:null,enemyWindup:!!alert,
        boardingCues:state.phase==='boarding'?boardingCues():null,
        shieldGuard:{...state.shieldGuard},
        progress:trial?state.complete/needed:state.result==='win'?1:Math.min(.99,state.distance/length),
      };
    }

    return {
      name:'미친 폭주 광차',rule:trials[mode].rule,verb:'같은 방향으로 광차를 몰고, 틈을 함께 뛰어넘고, 화살표 선로에서 정차하세요.',
      get sword(){return 'WASD · 2P와 같은 방향 / SPACE · '+actionLabels()[0]+' / 함께 도약';},
      get wand(){return '방향키 · 1P와 같은 방향 / ENTER · '+actionLabels()[1]+' / 함께 도약';},
      duration,view,tick,cues,setForms,progress:()=>view().progress,
      finishAs(outcome){
        if(trial||outcome!=='win'&&outcome!=='lose')return;
        Object.assign(state,{result:outcome,reason:'debug',speed:0,jump:0,jumpAge:0,jumpTarget:null,turn:0,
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

  function pilot(view,outcome,pressed) {
    const p1={},p2={};
    if(view.phase==='boarding'){
      view.actors.forEach((actor,i)=>{
        if(actor.boarded||actor.boarding)return;
        const x=seatX(i)-actor.x,y=seatZ-actor.z,scale=1/Math.max(.01,Math.hypot(x,y));
        Object.assign(i?p2:p1,{x:x*scale,y:y*scale});
      });
      return {p1,p2};
    }
    if(view.result||outcome==='lose')return {p1,p2};
    const hazard=view.next;
    let desired=view.targetLane;
    if(view.phase==='braking'){
      desired=view.brake.targetLane;
      p1.y=1;
    }else if(hazard?.type==='rock'&&hazard.ahead<=21&&hazard.lanes.includes(desired)){
      desired=laneAroundRock(hazard,desired);
    }
    if(desired!==view.targetLane)p1.x=p2.x=Math.sign(desired-view.targetLane);
    p2.y=p1.y;
    for(const [i,input] of [p1,p2].entries()){
      const request=view.toolRequests[i];
      const held=view.jumpCue?.reserved||request==='hold'||request==='tap'&&!pressed[i]||false;
      input.action=held&&!pressed[i];
      input.held=pressed[i]=held;
    }
    return {p1,p2};
  }

  function create(incoming,seed) {
    const forms=rosterFor(incoming);
    const mode=0;
    const raw=makeSimulation(forms,mode,seeded(seed));
    const game=window.HellFormTools.wrap(0,mode,forms,raw,undefined,true);
    let autoplay=null,pressed=[false,false];
    return {
      ...game,
      cues:raw.cues,
      view:()=>({...game.view(),autopilot:autoplay}),
      setForms(roster){game.setForms(rosterFor(roster));},
      setAutopilot(outcome){
        autoplay=outcome==='win'||outcome==='lose'?outcome:null;
        pressed=[false,false];
      },
      tick(dt,input={},wall=dt){
        const controls=autoplay?pilot(game.view(),autoplay,pressed):input;
        return game.tick(dt,controls,wall);
      },
      draw(ctx,result,transform,{upgrade,cartLesson}={}){
        const current={...raw.view(),autopilot:autoplay};
        return window.HellRunawayCart3D.draw(ctx,result?{...current,result}:current,transform,upgrade,cartLesson);
      },
    };
  }

  function createTrial(mode,forms,random,needed) {
    return makeSimulation(rosterFor(forms),mode,random,{trial:true,needed});
  }

  const laneAroundRock=(rock,lane)=>lanes.find(other=>Math.abs(other-lane)===1&&!rock.lanes.includes(other))??
    lanes.find(other=>!rock.lanes.includes(other))??lane;
  window.HellRunawayCart=Object.freeze({create,createTrial,laneAroundRock,gapRadius,exteriorFar,exteriorPast});
})();
