(() => {
  'use strict';

  const lanes = Object.freeze([0,1,2]);
  const base = [{id:'sword',name:'검'},{id:'wand',name:'지팡이'}];
  const classicLength = {rails:104,ambush:224,climax:305,finish:350};
  const configurations = [
    {cruise:6.35,max:10.3,acceleration:4.7,steering:3.7,reach:19,melee:6.35},
    {cruise:5.90,max:9.65,acceleration:4.3,steering:3.5,reach:20,melee:6.10},
    {cruise:6.77,max:10.8,acceleration:5.15,steering:4.3,reach:19.5,melee:6.80},
  ];
  const trials = [
    {rule:'광차 제동과 도약', description:'끊어진 선로 앞에서 SPACE 표지가 밝아질 때 도약하세요.'},
    {rule:'유령 선로', description:'광차로 틈을 뛰어넘고, 2P가 유령을 물리치세요.'},
    {rule:'해골 수문장', description:'광차로 틈을 뛰어넘고, 방패와 해골을 차례로 무너뜨리세요.'},
  ];
  const labels = {rock:'바위',pit:'틈',monster:'고블린',ward:'유령',skeleton:'해골 수문장'};
  const clamp = (value,low,high)=>Math.max(low,Math.min(high,value));
  const moveToward = (value,target,step)=>value+clamp(target-value,-step,step);
  const randomLane = random=>Math.floor(random()*3);
  const adjacent = (lane,random)=>lane===1?(random()<.5?0:2):1;
  const resolved = hazard=>hazard.status==='broken'||hazard.status==='passing'||hazard.status==='passed'||hazard.status==='hit';
  const attackable = hazard=>Number.isInteger(hazard.role)&&!resolved(hazard);
  const key = ['SPACE','ENTER'];
  const gapRadius=2.07,jumpLanding=.55;
  const riderSpeed=2.55, cartContact=1.35, warningRange=31;
  const boostGain=1.35, boostMax=2, boostDecay=.28;
  const exteriorFar=61, exteriorPast=-5;
  const handoffReaction=1;
  const axis = (input,k)=>Number(input?.[k])||0;
  const slot = (x,z)=>({x,z,boarded:false,boarding:0,hop:0,moving:false,action:0});
  const seatX = i=>i?.55:-.55;
  const seatZ = .13;
  const ease = t=>t*t*(3-2*t);
  const blank = Object.freeze({});
  const sample = input=>({
    x:clamp(axis(input,'x'),-1,1),y:clamp(axis(input,'y'),-1,1),
    action:!!input?.action,held:!!input?.held,
    left:!!input?.left,right:!!input?.right,up:!!input?.up,down:!!input?.down,
    throttle:clamp(axis(input,'throttle'),-1,1),rail:clamp(axis(input,'rail'),-1,1),
    railUp:!!input?.railUp,railDown:!!input?.railDown,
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
      const role=type==='monster'?0:type==='ward'||type==='skeleton'?1:null;
      const cart=role!==null;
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
    add('rock',21,randomLane(random));
    const shelf=randomLane(random);
    add('rock',39,shelf,{lanes:mode===1?[shelf,adjacent(shelf,random)]:[shelf]});
    add('pit',58,1,{lanes});
    add('rock',82,randomLane(random));
    const fracture=mode!==2?randomLane(random):1;
    add('pit',102,fracture,{lanes:mode===2?[0,1]:[fracture]});

    const first=random()<.5?'monster':'ward',second=first==='monster'?'ward':'monster';
    add(first,126+Math.floor(random()*8));
    add(second,151+Math.floor(random()*6));
    add('rock',173+Math.floor(random()*7));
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
    const duration=armedView?(practice?78:116):84;
    const tune=configurations[mode],length=trial?(mode===2?62:55):lengths.finish;
    const [blade,wand]=forms.map(form=>form.id);
    const melee=tune.melee+1.5+({pickaxe:1.6,rope:3,shield:-.95,barrel:2.4}[blade]??0);
    const reach=tune.reach+(trial?1:0)+({torch:-5,bucket:1}[wand]??0);
    const laneHit=blade==='shield'?.55:blade==='barrel'?.35:.49;
    const shotSpeed=wand==='torch'?48:wand==='bucket'?25:34;
    const defaultActions=['베기',wand==='torch'?'불꽃 쏘기':'마법 발사'];
    const actionLabels=forms.map((form,i)=>window.HellFormTools?.label(form,'cart',defaultActions[i])??defaultActions[i]);
    const minimum=3.15, hopDuration=.30;
    const maxHp=trial?3:4, cooldown=[0,0];
    const brake={targetLane:trial?1:randomLane(random),distance:length,hold:0,required:.65,speed:4.10,hit:false};
    const state={
      phase:practice?'climax':trial?'rails':'boarding',phaseTime:0,elapsed:0,timeLeft:duration,complete:0,flash:0,reset:0,
      hp:maxHp,maxHp,distance:practice?lengths.ambush:0,length,speed:trial||practice?tune.cruise:0,startSpeed:tune.cruise,
      maxSpeed:tune.max,boostedMaxSpeed:tune.max+boostMax,
      attackRange:reach,wandRange:reach,meleeRange:melee,hit:0,jump:0,turn:0,firstPerson:practice?1:0,
      boost:0,boostCue:null,
      throttle:0,acceleration:0,drive:0,braking:0,laneHop:0,hopProgress:0,hopTime:0,landing:0,
      jumpAge:0,jumpTarget:null,targetLane:1,lane:1,target:1,laneWait:0,result:null,reason:null,trialJump:false,
      actors:trial||practice?base.map((_,i)=>({...slot(seatX(i),seatZ),boarded:true,boarding:1})):[slot(-1.64,1.16),slot(1.64,1.16)],
      attack:[0,0],pulse:[0,0],combat:[null,null],hazards:route(random,mode,trial,0,!!armedView),brake,events:[],controls:[sample(),sample()],
    };
    if(practice)for(const hazard of state.hazards)hazard.status='passed';
    let originalInput=null, originalElapsed=null, serial=0, courseDistance=state.distance;
    const crossfire=armedView?.create(random,{meleeRange:melee,blade,wand,emit:aimEvent,damage});
    if(practice)crossfire.step(0,state.distance,state.speed,blank,blank);

    function aimEvent(type,target,player,detail) {
      if(type==='aimSwing'||type==='aimShot')state.attack[player]=state.pulse[player]=1;
      event(type,target,player,detail);
      if(type==='aimBreak')boost('defeat');
    }
    const aiming=()=>!!crossfire&&state.phase==='climax';

    function boost(kind) {
      if(!state.hp||state.phase==='braking')return;
      state.boost=Math.min(boostMax,state.boost+boostGain);
      state.boostCue={kind,until:state.elapsed+1.35};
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
          boost('dodge');
        }
        hazard.warning=!resolved(hazard)&&hazard.ahead<=warningRange&&hazard.ahead>=-.65;
        const valid=attackable(hazard)&&hazard.ahead>=-.12;
        const closing=state.speed+(hazard.status==='ahead'?riderSpeed:0);
        hazard.inRange=valid&&hazard.ahead<=(hazard.role===0?melee:reach);
        hazard.armed=valid&&!hazard.pending&&hazard.ahead<=(hazard.role===0?melee+closing*.18:reach);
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
          const step=3.6*dt/Math.max(1,Math.hypot(dx,dz));
          actor.moving=!!(dx||dz);
          actor.x=clamp(actor.x+dx*step,-3.6,3.6);
          actor.z=clamp(actor.z+dz*step,-2.9,2.6);
          if(Math.hypot(actor.x-x,actor.z-z)>.65)continue;
        }
        actor.boarding=Math.min(1,actor.boarding+dt/.26);
        actor.x=moveToward(actor.x,x,dt*3.6);
        actor.z=moveToward(actor.z,z,dt*3.6);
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
      const wanted=[null,null];
      for(const hazard of state.hazards){
        const tolerance=hazard.role===0&&blade==='shield'?.53:hazard.role===0&&blade==='barrel'?.35:hazard.role===1&&wand==='torch'?.76:.44;
        if(!hazard.armed||Math.abs(hazard.lane-state.lane)>tolerance||wanted[hazard.role])continue;
        wanted[hazard.role]=hazard;
      }
      return wanted;
    }

    function impact(enemy,player) {
      enemy.hit=1;
      enemy.pending=false;
      event('impact',enemy,player);
      if(enemy.shielded){
        enemy.shielded=false;
        enemy.role=0;
        const oldLane=enemy.lane;
        enemy.lane=enemy.secondLane;
        event('shield',enemy,player,{impactLane:oldLane});
      }else{
        enemy.status='broken';
        enemy.armed=false;
        event('break',enemy,player);
        boost('defeat');
      }
    }

    function beginAttack(inputs, jumping) {
      const wanted=targets();
      for(const [i,input] of inputs.entries()){
        if(!input.action||cooldown[i]>0||(i===0&&jumping))continue;
        const active=state.combat[i]?.phase;
        if(active==='windup'||active==='flight')continue;
        cooldown[i]=.21;
        state.attack[i]=state.pulse[i]=1;
        const enemy=wanted[i];
        const fromLane=state.lane,targetLane=enemy?.lane??fromLane;
        const common={age:0,targetId:enemy?.id??null,targetAt:enemy?.at??null,targetLane,fromLane,connected:false};
        if(enemy)enemy.pending=true;
        if(i===0){
          state.combat[i]={...common,ahead:enemy?.ahead??tune.melee*.56,duration:.51,phase:'windup',form:blade};
          event('swing',enemy,i,{fromLane});
        }else{
          const fromAhead=enemy?Math.min(.66,enemy.ahead*.40):.66;
          const fromAt=state.distance+fromAhead,toAt=enemy?.at??state.distance+reach;
          const duration=Math.max(.10,(toAt-fromAt)/(shotSpeed+(enemy?.status==='ahead'?riderSpeed:0)));
          state.combat[i]={...common,fromAt,toAt,at:fromAt,lane:fromLane,ahead:fromAhead,fromAhead,duration,
            travel:0,impactAge:null,phase:'flight',form:wand};
          event('shot',enemy,i,{fromAt,fromLane,toAt,duration});
        }
      }
    }

    function advanceAttacks(dt) {
      const swipe=state.combat[0],bolt=state.combat[1];
      if(swipe){
        swipe.age+=dt;
        if(swipe.phase==='windup'&&swipe.age>=.080){
          const enemy=state.hazards.find(hazard=>hazard.id===swipe.targetId);
          const valid=enemy&&attackable(enemy)&&enemy.role===0;
          if(valid&&enemy.ahead<=melee&&enemy.ahead>=-.12&&Math.abs(enemy.lane-state.lane)<=laneHit){
            swipe.phase='strike';swipe.connected=true;swipe.strikeAge=swipe.age;
            impact(enemy,0);
          }else if(!valid||swipe.age>=.44){
            if(enemy)enemy.pending=false;
            swipe.phase='miss';
          }
        }
        if(swipe.age>=swipe.duration)state.combat[0]=null;
      }
      if(!bolt)return;
      bolt.age+=dt;
      if(bolt.phase==='flight'){
        const enemy=state.hazards.find(hazard=>hazard.id===bolt.targetId);
        if(enemy)bolt.toAt=enemy.at;
        bolt.travel=Math.min(1,bolt.age/bolt.duration);
        bolt.at=bolt.fromAt+(bolt.toAt-bolt.fromAt)*bolt.travel;
        bolt.lane=bolt.fromLane+(bolt.targetLane-bolt.fromLane)*bolt.travel;
        if(bolt.travel===1){
          if(enemy)enemy.pending=false;
          bolt.connected=!!(enemy&&attackable(enemy)&&enemy.role===1);
          bolt.phase=bolt.connected?'impact':'miss';
          if(bolt.connected)impact(enemy,1);
        }
      }
      if(bolt.phase!=='flight'){
        bolt.impactAge=Math.max(0,bolt.age-bolt.duration);
        if(bolt.impactAge>=.24)state.combat[1]=null;
      }
    }

    function damage(hazard) {
      if(!state.hp)return;
      state.hp--;
      state.hit=1;
      if(state.boost>0){
        state.speed=Math.max(0,state.speed-state.boost);
        state.boost=0;
        state.boostCue={kind:'loss',until:state.elapsed+1.35};
      }
      event('hit',hazard);
    }

    function steer(dt,axis,previous,nextEdge) {
      const intent=previous?-1:nextEdge?1:Math.sign(axis);
      if(intent&&(previous||nextEdge||state.laneWait===0)){
        const next=clamp(state.targetLane+intent,0,2);
        if(next!==state.targetLane){
          const fromLane=state.lane;
          state.targetLane=next;
          state.hopTime=hopDuration;
          state.hopProgress=0;
          event('switch',null,1,{fromLane});
        }
        state.laneWait=.31;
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
      const pit=gap();
      if(!pit)return null;
      const edge=pit.ahead-gapRadius;
      const lane=pit.lanes.includes(state.targetLane)?state.targetLane:
        pit.lanes.reduce((a,b)=>Math.abs(b-state.lane)<Math.abs(a-state.lane)?b:a);
      return {id:pit.id,lane,edge,ready:!state.jumpTarget&&edge<=state.speed*.68};
    }

    function beginJump(input) {
      if(!input.jump&&!input.action)return false;
      const cue=jumpCue();
      if(!cue?.ready)return false;
      const pit=state.hazards.find(hazard=>hazard.id===cue.id);
      state.jumpTarget=cue.id;
      state.attack[0]=state.pulse[0]=1;
      state.combat[0]={age:0,duration:.36,phase:'jump',targetId:pit.id};
      event('jump',pit,0);
      return true;
    }

    function advanceJump(dt) {
      if(!state.jumpTarget)return;
      state.jumpAge+=dt;
      const pit=state.hazards.find(hazard=>hazard.id===state.jumpTarget);
      const across=clamp((state.distance-pit.at+gapRadius)/(2*gapRadius),0,1);
      const landing=clamp((state.distance-pit.at-gapRadius)/jumpLanding,0,1);
      const rise=state.distance<pit.at-gapRadius?ease(clamp(state.jumpAge/.15,0,1)):1;
      state.jump=(.70+.30*Math.sin(across*Math.PI))*rise*(1-ease(landing));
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
          const jumped=state.jumpTarget===hazard.id;
          if(previous<far&&occupies(hazard)&&!jumped){
            hazard.status='hit';
            hazard.hit=1;
            damage(hazard);
          }else if(next>=far){
            hazard.status='passed';
            boost(jumped?'jump':'dodge');
          }
          if(jumped&&hazard.lanes.length===lanes.length)state.trialJump=true;
          continue;
        }
        if(hazard.mandatory&&next>=hazard.at-cartContact){
          next=Math.max(previous,hazard.at-cartContact);
          if(hazard.status!=='engaged'){
            hazard.status='engaged';
            hazard.crash=1;
            damage(hazard);
            event('block',hazard);
          }
          state.speed=Math.min(state.speed,minimum*.55);
          break;
        }
        const contact=hazard.cart?cartContact:0;
        if(next<hazard.at-contact)continue;
        let lane=state.lane;
        const past=next-hazard.at-contact;
        if(passing&&past>0){
          const overlapTime=dt-past/(state.speed+riderSpeed);
          if(overlapTime<=0)continue;
          lane=moveToward(fromLane,lane,tune.steering*overlapTime);
        }
        if(!occupies(hazard,lane)){
          hazard.status=hazard.cart?'passing':'passed';
          if(!hazard.cart)boost('dodge');
        }else{
          hazard.status='broken';
          hazard.hit=1;
          if(hazard.cart)hazard.crash=1;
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
      Object.assign(state,{distance:0,length,speed:tune.cruise,hp:maxHp,hit:0,jump:0,jumpAge:0,jumpTarget:null,trialJump:false,boost:0,boostCue:null,
        laneHop:0,hopProgress:0,hopTime:0,landing:0,combat:[null,null],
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
      const jumping=!cockpit&&beginJump(originalInput?.p1??p1);
      const accelerate=cockpit?Math.sign(axis(p1,'throttle')):p1.up?1:p1.down?-1:-Math.sign(axis(p1,'y'));
      const settling=state.phase==='braking'&&brake.hold>=brake.required;
      const brakeSpeed=settling?clamp((length-state.distance)*.58,1.25,minimum):minimum;
      const bonus=state.phase==='braking'?0:state.boost;
      const target=accelerate<0?brakeSpeed:(accelerate>0?tune.max:tune.cruise)+bonus;
      const engaged=state.hazards.some(hazard=>hazard.status==='engaged');
      const rolling=!trial&&state.phase==='rails'&&state.phaseTime<=1.08;
      const motor=rolling?tune.cruise*ease(state.phaseTime/1.08):target;
      state.speed=moveToward(state.speed,Math.min(target,motor),dt*(rolling?9.5:accelerate||bonus&&state.speed<target?tune.acceleration:1.95));
      const fromLane=state.lane;
      if(cockpit)steer(dt,axis(p2,'rail'),p2.railUp,p2.railDown);
      else steer(dt,axis(p2,'x'),p2.left,p2.right);
      for(const hazard of state.hazards){
        if(!hazard.cart||hazard.status!=='ahead'&&hazard.status!=='passing')continue;
        if(hazard.at-state.distance>exteriorFar+state.speed*dt)continue;
        const roll=riderSpeed*dt;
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
        beginAttack([p1,p2],jumping);
      }
      travel(dt,fromLane);
      advanceJump(dt);
      if(cockpit){
        const allowed=crossfire.limit(state.distance);
        if(allowed<state.distance){state.distance=allowed;state.speed=Math.min(state.speed,minimum*.54);}
        crossfire.step(dt,state.distance,state.speed,p1,p2);
      }
      if(trial){
        if(state.hp===0)return resetTrial(false);
        if(state.distance>=state.length)return resetTrial(state.trialJump);
      }else{
        if(state.hp===0){finish('lose','crash');return;}
        if(state.phase==='rails'&&state.distance>=lengths.rails)phase('ambush');
        if(state.phase==='ambush'&&state.distance>=lengths.ambush){
          if(crossfire)state.combat=[null,null];
          phase('climax');
          crossfire?.step(0,state.distance,state.speed,blank,blank);
        }
        if(state.phase==='climax'&&state.distance>=lengths.climax)phase('braking');
        if(state.phase==='braking')braking(dt,accelerate);
        if(state.hp===0&&!state.result)finish('lose','crash');
      }
      state.firstPerson=moveToward(state.firstPerson,state.phase==='climax'?1:0,dt*1.13);
      state.throttle=moveToward(state.throttle,accelerate,dt*4.5);
      state.acceleration=dt>0?(state.speed-beforeSpeed)/dt:0;
      state.drive=moveToward(state.drive,clamp(Math.max(state.throttle,state.acceleration/8),0,1),dt*4.8);
      state.braking=moveToward(state.braking,clamp(Math.max(-state.throttle,-state.acceleration/8),0,1),dt*5.2);
      state.actors.forEach((actor,i)=>{
        actor.action=state.attack[i];
        actor.moving=!engaged&&(i===0?!!accelerate:Math.abs(state.turn)>.11);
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
      const previousHop=state.hopTime;
      state.hopTime=Math.max(0,state.hopTime-dt);
      state.landing=Math.max(0,state.landing-dt*4.4);
      state.hopProgress=previousHop>0?1-state.hopTime/hopDuration:0;
      state.laneHop=state.hopTime>0?Math.sin(Math.PI*state.hopProgress):0;
      if(previousHop>0&&!state.hopTime){
        state.landing=1;
        event('land',null,1,{kind:'lane'});
      }
      state.laneWait=Math.max(0,state.laneWait-dt);
      for(let i=0;i<2;i++){
        cooldown[i]=Math.max(0,cooldown[i]-dt);
        state.attack[i]=state.pulse[i]=Math.max(0,state.attack[i]-dt*3.25);
      }
      for(const hazard of state.hazards){
        hazard.hit=Math.max(0,hazard.hit-dt*2.2);
        hazard.crash=Math.max(0,hazard.crash-dt*2.2);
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
      if(!trial)state.timeLeft=Math.max(0,state.timeLeft-wall);
      if(state.phase==='boarding')boarding(dt,physical);
      else {
        const result=driving(dt,input);
        if(result)return result;
      }
      if(!trial&&state.timeLeft===0&&!state.result)finish('lose','timeout');
    }

    function cues() {
      if(state.phase==='boarding')return ['WASD · 광차 탑승','방향키 · 광차 탑승'];
      if(state.result)return ['',''];
      if(state.phase==='braking')return ['S 유지 · 광차 정차','← → · 정차선으로 이동'];
      if(aiming())return ['W/S · 공격 높이 / SPACE · '+actionLabels[0],'방향키 · 조준 / ENTER · '+actionLabels[1]];
      const cue=jumpCue();
      const requested=targets();
      return [
        cue?'SPACE · '+(cue.ready?'지금 도약!':'도약 준비'):requested[0]?'SPACE · '+labels[requested[0].type]:'W / S · 속도 조절',
        requested[1]?'ENTER · '+(requested[1].shielded?'방패 파괴':labels[requested[1].type]):'← → · 선로 전환',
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
      const prompt=cue?{player:0,key:'SPACE',label:'도약',anchor:'cart',ready:cue.ready}
        :enemy?{player,key:key[player],label:enemy.shielded?'방패 파괴':labels[enemy.type],anchor:'target',ready:true}:null;
      const next=state.hazards.find(hazard=>!resolved(hazard)&&hazard.ahead>=-.12)??null;
      const firstDistance=practice?lengths.ambush:0;
      return {...state,state,mode,forms,duration,needed,mission:trials[mode],prompt,jumpCue:cue,toolRequests,next,practice,actionLabels,
        crossfire:crossfire?.view(cockpit)??null,
        progress:trial?state.complete/needed:state.result==='win'?1:Math.min(.99,(state.distance-firstDistance)/(length-firstDistance)),
      };
    }

    return {
      name:'미친 폭주 광차',rule:trials[mode].rule,verb:'같은 광차를 몰아 틈을 건너고, 힘을 합쳐 해골 수문장을 뚫으세요.',
      sword:'W / S · 속도 / SPACE · 베기와 도약',wand:'← → · 선로 / ENTER · 방패와 유령',
      duration,view,tick,cues,progress:()=>view().progress,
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
    const threats=combat.targets.filter(target=>target.status!=='defeated'&&target.status!=='hit');
    for(const [i,input] of [p1,p2].entries()){
      const from=combat.aim[i];
      const target=threats.filter(enemy=>enemy.role===i&&!enemy.pending).sort((a,b)=>a.ahead-b.ahead)[0];
      const to=outcome==='win'?target?.weak:{x:.88,y:i?.84:.59};
      if(to){
        const x=to.x-from.x,y=to.y-from.y;
        input.x=i&&Math.abs(x)>.016?Math.sign(x):0;
        input.y=Math.abs(y)>.016?Math.sign(y):0;
      }
      const close=target&&(i?Math.hypot((target.weak.x-from.x)/target.weak.radiusX,(target.weak.y-from.y)/target.weak.radiusY)<.49
        :Math.abs(target.weak.y-from.y)<(from.band.bottom-from.band.top)*.38);
      const ready=outcome==='win'&&!!(target?.armed&&close);
      const wrongId=threats.find(enemy=>enemy.vulnerable)?.id;
      const wrong=outcome==='lose'&&wrongId&&!view.toolRequests[i]&&!attempts.has(`${wrongId}-${i}`);
      if(wrong)attempts.add(`${wrongId}-${i}`);
      if(i===0&&outcome==='win'&&target&&target.ahead<10.5)p1.throttle=-1;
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
    if(desired!==view.targetLane)p2.x=Math.sign(desired-view.targetLane);
    for(const [i,input] of [p1,p2].entries()){
      pressAction(view,i,input,collect.includes(i),wrongAttack===i,pressed);
    }
    if(outcome==='win'&&view.jumpCue?.ready&&!pressed[0]){
      p1.jump=p1.action=p1.held=pressed[0]=true;
    }
    return {p1,p2};
  }

  function create(incoming,seed,options={}) {
    const forms=base.map((weapon,i)=>({...weapon,...incoming?.[i]}));
    const mode=0;
    const raw=makeSimulation(forms,mode,seeded(seed),options);
    const game=window.HellFormTools?.wrap(0,mode,forms,raw)??raw;
    let autoplay=null,pressed=[false,false];
    const attempts=new Set();
    return {
      ...game,
      view:()=>({...game.view(),autopilot:autoplay}),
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
        const current={...game.view(),autopilot:autoplay};
        window.HellRunawayCart3D.draw(ctx,result?{...current,result}:current,transform,upgrade);
      },
    };
  }

  function createTrial(mode,forms,random,needed) {
    return makeSimulation(forms,mode,random,{trial:true,needed});
  }

  window.HellRunawayCart=Object.freeze({create,createTrial,gapRadius,exteriorFar,exteriorPast});
})();
