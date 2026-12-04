(() => {
  'use strict';

  const empty = Object.freeze({});
  const weapons = [{id:'sword', name:'검'}, {id:'wand', name:'지팡이'}];
  const rooms = ['광산', '대장간', '지하 감옥'];
  const requirements = [3, 3, 2];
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
  const forgeStations = [-3.28,0,3.28];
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

  function buildForge(mode, forms, random, needed) {
    const mission = [
      {rule:'불꽃 두드리기',description:'달구면 두 번! 같은 작업대에서 빛나는 금속을 두드리세요.',actions:['두 번 치기','달구기'],holds:[false,true]},
      {rule:'함께 담금질',description:'한쪽은 고정하고, 한쪽은 식혀요. 둘이 함께 꾹!',actions:['고정','식히기'],holds:[true,true]},
      {rule:'공명 세 박자',description:'금빛 → 민트 → 금빛. 도면을 번갈아 세 번 새기세요.',actions:['각인','응답'],holds:[false,false]}
    ][mode];
    const target=Math.floor(random()*3);
    const pads=()=>[[-.92,1.73],[.92,1.73]].map(([x,y])=>[forgeStations[state.target]+x,y]);
    const state={random,target,complete:0,elapsed:0,flash:0,heat:0,meter:0,window:false,
      beats:0,clamped:false,actors:[actor([forgeStations[target]-1.43,2.80]),actor([forgeStations[target]+1.43,2.80])]};
    const tone=[0,1,0],hotWindow=3.15+strength(forms[0])*.18;

    function view() {
      const spots=pads(), near=atPads(state.actors,spots,.80);
      const lead=mode===0?(state.window?0:1):mode===1?Number(state.clamped):tone[state.beats];
      const requests=near.map((close,i)=>{
        if(!close)return null;
        if(mode===0)return i===1?(state.window?null:'hold'):(state.window?'tap':null);
        if(mode===1)return 'hold';
        return i===lead?'tap':null;
      });
      const labels=mission.actions.slice();
      if(mode===0&&state.beats===1)labels[0]='마지막 타격';
      const waiting=mode===0&&state.window?[null,'대기']:[];
      return {mode,state,needed,mission,...boardCues(state,needed,spots,near,requests,lead,labels,{waiting})};
    }

    function finish() {
      state.served=state.target;
      state.complete++;
      Object.assign(state,{heat:0,meter:0,window:false,beats:0,clamped:false,flash:.38});
      if(state.complete<needed)nextTarget(state);
    }

    return {
      rule:mission.rule,verb:mission.description,duration:32,progress:()=>state.complete/needed,view,
      tick(dt,{p1=empty,p2=empty}={}) {
        if(state.complete>=needed)return 'win';
        state.elapsed+=dt;
        state.flash=Math.max(0,state.flash-dt);
        [p1,p2].forEach((input,i)=>walk(state.actors[i],input,dt*(4.75+strength(forms[i])*.19),dt,[-5.48,5.48],[.93,4.11]));
        if(state.flash)return;
        const close=atPads(state.actors,pads(),.80);
        if(mode===0){
          if(!state.window){
            if(close[1]&&p2.held)state.heat=Math.min(1,state.heat+dt*(1.65+strength(forms[1])*.19));
            state.meter=state.heat;
            if(state.heat>=1)state.window=true;
          }else{
            state.meter=Math.max(0,state.meter-dt/hotWindow);
            if(state.meter>0&&close[0]&&p1.action&&++state.beats===2)finish();
            else if(!state.meter)Object.assign(state,{heat:0,window:false,beats:0});
          }
        }else if(mode===1){
          state.clamped=close[0]&&!!p1.held;
          const cooling=state.clamped&&close[1]&&p2.held;
          state.meter=bounds(state.meter+dt*(cooling?1.48:-1.04),0,1);
          if(state.meter>=1)finish();
        }else{
          const next=tone[state.beats];
          if(close[next]&&[p1,p2][next].action){
            if(++state.beats===tone.length)finish();
            else state.meter=state.beats/tone.length;
          }
        }
        return state.complete>=needed?'win':undefined;
      }
    };
  }

  function buildPrison(mode, forms, random, needed, boss) {
    const mission=[
      {rule:'빗장 들고 돌파',description:'2P가 빗장을 들면 1P가 자르고, 열린 길을 달려요.',actions:['자르기','빗장 들기'],holds:[false,true]},
      {rule:'사슬과 감옥 핀',description:'1P가 사슬을 감아 올리고, 2P가 드러난 핀을 뽑아요.',actions:['사슬 감기','핀 뽑기'],holds:[true,false]},
      {rule:'열쇠 던져 받기',description:'1P가 열쇠를 보내면 2P가 빛나는 착지점에서 받아요.',actions:['열쇠 던지기','열쇠 받기'],holds:[false,false]}
    ][mode];
    const shift=boss?19:0,flightTime=.72,catchTime=3.8;
    const state={random,target:Math.floor(random()*3),complete:0,elapsed:0,flash:0,hold:0,
      phase:'ready',flight:0,catchLeft:0,released:null,actors:[actor([206,354+shift]),actor([751,309+shift])]};
    const hardware=()=>[[[315,259,319][state.target],(mode===0?355:[272,338,315][state.target])+shift],
      [[647,700,646][state.target],[278,317,291][state.target]+shift]];
    const exit=()=>[hardware()[0][0],228+shift];
    const receiver=()=>[hardware()[1][0],(state.target===1?225:371)+shift];
    const pads=()=>{
      const spots=hardware();
      if(mode===0&&state.phase==='escape')spots[0]=exit();
      if(mode===2&&state.phase!=='ready')spots[1]=receiver();
      return spots;
    };
    function view() {
      const spots=pads(), near=atPads(state.actors,spots,30), destinations=[], waiting=[];
      let lead, requests;
      if(mode===0){
        const open=state.hold>=1;
        lead=open?0:1;
        requests=[open&&state.phase==='ready'?'tap':null,'hold'];
        if(state.phase==='escape')destinations[0]='출구로!';
      }else if(mode===1){
        lead=state.hold>=1?1:0;
        requests=lead===0?['hold',null]:[null,'tap'];
        if(lead===1)waiting[0]='대기';
      }else{
        lead=state.phase==='ready'?0:1;
        requests=lead===0?['tap',null]:[null,state.phase==='catch'?'tap':null];
        destinations[1]='착지점으로';
        if(lead===0)waiting[1]='열쇠 대기';
        else waiting[0]='대기';
        if(state.phase==='flight'&&near[1])waiting[1]='열쇠가 온다!';
      }
      requests=requests.map((request,i)=>near[i]?request:null);
      const board=boardCues(state,needed,spots,near,requests,lead,mission.actions,{destinations,waiting});
      if(!state.flash&&state.complete<needed&&mode===0&&state.phase==='escape'&&near[0]){
        board.prompts[0]={player:0,label:state.hold>=1?'출구':'빗장 대기'};
        if(lead===0)board.prompt=board.prompts[0];
      }
      return {mode,state,needed,mission,hardware:hardware(),exit:exit(),receiver:receiver(),...board};
    }

    function finish() {
      state.released=pads();
      state.complete++;
      Object.assign(state,{flash:.66,hold:0,flight:0,catchLeft:0,phase:'ready'});
      if(state.complete<needed)nextTarget(state);
    }

    return {
      rule:mission.rule,verb:mission.description,duration:37,progress:()=>state.complete/needed,view,
      tick(dt,{p1=empty,p2=empty}={}) {
        if(state.complete>=needed)return 'win';
        state.elapsed+=dt;
        state.flash=Math.max(0,state.flash-dt);
        const inputs=[p1,p2];
        inputs.forEach((input,i)=>walk(state.actors[i],input,(224+strength(forms[i])*10)*dt,dt,
          i?[549,807]:[153,411],boss?[218,405]:[199,390]));
        if(state.flash)return;
        const close=atPads(state.actors,pads(),30);
        if(mode===0){
          state.hold=close[1]&&p2.held?Math.min(1,state.hold+dt/.41):Math.max(0,state.hold-dt/.25);
          if(state.hold>=1&&close[0]){
            if(state.phase==='escape')finish();
            else if(p1.action)state.phase='escape';
          }
        }else if(mode===1){
          if(state.hold>=1){
            if(close[1]&&p2.action)finish();
          }else if(close[0]&&p1.held)state.hold=Math.min(1,state.hold+dt/.60);
        }else if(state.phase==='ready'){
          if(close[0]&&p1.action)state.phase='flight';
        }else if(state.phase==='flight'){
          state.flight=Math.min(1,state.flight+dt/flightTime);
          if(state.flight>=1){state.phase='catch';state.catchLeft=catchTime;}
        }else if(close[1]&&p2.action){
          finish();
        }else{
          state.catchLeft=Math.max(0,state.catchLeft-dt);
          if(!state.catchLeft){state.phase='ready';state.flight=0;}
        }
        return state.complete>=needed?'win':undefined;
      }
    };
  }

  const buildMineTrial = (mode,forms,random,needed)=>window.HellRunawayCart?.createTrial
    ? window.HellRunawayCart.createTrial(mode,forms,random,needed)
    : buildMine(mode,forms,random,needed);
  const builders = [buildMineTrial,buildForge,buildPrison].map((build,stage)=>
    (mode,forms,...args)=>window.HellFormTools.wrap(stage,mode,forms,build(mode,forms,...args)));

  function formRules(forms, stage, salt = 0) {
    if(forms.every((form,i)=>form.id===weapons[i].id))return salt%3;
    return window.HellFormTools.modeFor(forms,stage);
  }

  function seeded(seed) {
    let word = (Number(seed) >>> 0) || 0x83a17;
    return () => {
      word ^= word << 13;
      word ^= word >>> 17;
      word ^= word << 5;
      return (word >>> 0) / 4294967296;
    };
  }

  function bossBattle(forms, random, playedModes) {
    const duration=90, visitLimit=11.5, turnDuration=1.34, finaleDuration=1.45, impactDuration=.28;
    const countDuration=3, closeDuration=.90, turnWarning=1.82, curseWarning=1.76;
    const needed = 2, totalNeeded = builders.length * needed;
    const tasks = [
      ['mine-run','mine-wards','mine-skeletons'],
      ['forge-heat','forge-quench','forge-echo'],
      ['prison-lock','prison-chain','prison-runes'],
    ];
    // If the new form normally uses the apparatus already in play, choose
    // another that still accommodates its gesture instead of repeating the rule.
    const spellRules = {
      pickaxe:[0,2], cart:[2,1], lantern:[1,0], crystal:[1,2], rope:[2,0],
      hammer:[0,2], anvil:[1,0], bellows:[0,1], tongs:[2,1], bucket:[1,2],
      key:[0,2], shield:[0,1], torch:[1,2], chain:[1,0], barrel:[2,0],
    };
    const players = ['p1','p2'];
    let timeLeft=duration, elapsed=0, stage=0, rotation=0, phase='countdown';
    let turn=null, spell=null, impact=null, closing=null, spellCount=0, endTime=0;
    let countdownLeft=countDuration, talk=null, talkSerial=0;
    let lastSpellAt = 0, nextSpellAt = 27;
    let visitTime = 0, visitUnits = 0, waiting = [false,false];
    const sectors = builders.map((_,index)=>{
      const recorded = playedModes?.[index];
      const mode = Number.isInteger(recorded)&&recorded>=0&&recorded<tasks[index].length
        ? recorded
        : formRules(forms,index,index);
      const challenge = builders[index](mode,forms,random,needed,true);
      const state = challenge.view().state;
      return {index,mode,challenge,state,visits:Number(index===stage),actors:actorTargets(index,state),sealed:false,changed:false};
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
        x:bounds(.50+x*.482/6.8,0,1),y:bounds((4.06+y*.58-4.66)/2.05,0,1),moving,action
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
        const action = Math.max(want.action||0,sector.state.pulse?.[i]??0,tool?.fired??0,windup,
          (!tool||tool.gesture==='native')&&input[players[i]]?.held ? .25 : 0);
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
      // The physical shelves use the same candidates and role eligibility
      // as ordinary gate transformations. This runs on the active board.
      spell=window.HellDemoCampaign.createSpell(stage,forms,random);
      const chargeStart=Math.max(0,(window.HellDemoTransform3D.timeline.cast??1.04)-.32);
      window.HellDemoCampaign.seekSpell(spell,chargeStart);
      spell.actors=sectors[stage].actors.map(actor=>({...actor}));
      visitUnits=sectors[stage].state.complete;
      visitTime=Math.min(visitTime,visitLimit-4.5);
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

    function continueRailRun(state,previous,player) {
      if(!state.hazards||!previous.hazards){
        state.lane=previous.lane;
        return;
      }
      // Retain driving progress and the previous jump. A new mandatory
      // obstacle that would spawn behind the cart is placed ahead of it.
      const fields=['lane','targetLane','laneWait','hp','invulnerable','hit','jump','jumpAge','turn',
        'laneHop','hopProgress','hopTime','landing','throttle','acceleration','drive','braking','trialJump','reset'];
      for(const field of fields)if(previous[field]!==undefined)state[field]=previous[field];
      state.speed=Math.min(previous.speed,state.maxSpeed);
      state.distance=Math.min(previous.distance,state.length-2.25);
      const pit=state.hazards.find(hazard=>hazard.type==='pit');
      if(previous.jumpTarget&&state.jumpAge>0)state.jumpTarget=pit.id;
      if(pit&&!state.trialJump&&state.distance>=pit.at)state.distance=pit.at-1.30;
      for(const hazard of state.hazards){
        if(hazard.type==='pit'&&state.trialJump)hazard.status='passed';
        else if(hazard.at<=state.distance){
          if(hazard.mandatory)hazard.at=state.distance+Math.min(5,(state.length-state.distance)*.65);
          else hazard.status='passed';
        }
        hazard.ahead=hazard.at-state.distance;
      }
      // A partner's launched effect may finish visually. Its old target is
      // unavailable after changing the route, so it cannot hit the new one.
      if(previous.combat)state.combat=previous.combat.map((effect,i)=>!effect||i===player?null:{...effect,targetId:null});
    }

    function bindSpell(){
      const {player,result}=spell;
      forms[player]={...result,level:0};
      const sector=sectors[stage];
      const {index,mode,state:previous}=sector;
      const affinity=window.HellFormTools.modeFor([result],index);
      const nextMode=affinity===mode?spellRules[result.id].find(preference=>preference!==mode):affinity;
      const challenge=builders[index](nextMode,forms,random,needed,true);
      const {state}=challenge.view();
      state.complete=previous.complete;
      state.elapsed=previous.elapsed;
      state.target=previous.target;
      state.flash=previous.flash;
      state.served=previous.served;
      if(index>0)state.actors.forEach((actor,i)=>{
        actor.x=previous.actors[i].x;
        actor.y=previous.actors[i].y;
      });
      if(index===0)continueRailRun(state,previous,player);
      Object.assign(sector,{mode:nextMode,challenge,state,changed:true});
    }

    function advanceSpell(wall,input){
      if(!spell)return;
      const {bind,duration:spellDuration}=window.HellDemoTransform3D.timeline;
      const before=spell.time, next=Math.min(spellDuration,before+wall);
      window.HellDemoCampaign.seekSpell(spell,next);
      spell.actors=sectors[stage].actors.map(actor=>({...actor}));
      if(before<bind&&next>=bind){
        bindSpell();
        waiting[spell.player]=hasInput(input[players[spell.player]]);
      }
      if(next>=spellDuration)spell=null;
    }

    function view(result) {
      const terminal=result==='win'||result==='lose'||phase==='won'||phase==='lost';
      return {
        forms:forms.slice(),elapsed,timeLeft,stage,active:stage,totalDone:totalDone(),totalNeeded,
        phase:result==='win'?'won':result==='lose'?'lost':phase,
        rotation:rotation+(turn?turn.direction*turn.progress:0),turn:turn&&{...turn},
        spell:terminal?null:spell&&{...spell},witchTalk:terminal?null:viewTalk(),visitTime,visitLimit,waiting:waiting.slice(),
        holdingSeal:phase==='active'&&isCleared(sectors[stage]),
        countdown:phase==='countdown'?Math.max(1,Math.ceil(countdownLeft-1e-8)):null,
        countdownProgress:phase==='countdown'?1-countdownLeft/countDuration:0,
        closing:closing&&{...closing},
        impact:impact&&elapsed-impact.at<impactDuration?{...impact,fade:1-(elapsed-impact.at)/impactDuration}:null,
        endTime:result==='win'?finaleDuration:endTime,finaleDuration,
        result:result??(phase==='won'?'win':phase==='lost'?'lose':undefined),
        sectors:sectors.map(sector=>({
          ...sector.challenge.view(),stage:sector.index,name:rooms[sector.index],
          taskId:tasks[sector.index][sector.mode],rule:sector.challenge.rule,
          complete:sector.state.complete,cleared:isCleared(sector),progress:sector.challenge.progress(),
          visits:sector.visits,changed:sector.changed,sealed:sector.sealed,
          actors:sector.actors.map(actor=>phase==='active'&&stage===sector.index?actor:{...actor,moving:false,action:0}),
        })),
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
          advanceSpell(wall,input);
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
        if(earned)sector.state.elapsed+=step;
        else sector.challenge.tick(step,accepted);
        placeActors(sector,step,accepted);
        if(sector.state.complete>completed){
          const {tools}=sector.challenge.view();
          impact={stage,at:elapsed,tools,actors:sector.actors.map(actor=>({...actor}))};
        }

        advanceSpell(wall,input);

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
        const dueForTurn=canTurn&&visitTime>=visitLimit-turnWarning;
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
    if (stage===3) return bossBattle(forms,random,playedModes);
    const mode = formRules(forms,stage);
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
          window.HellDemoMineForge3D.draw(ctx, stage, {...view, forms, transform, upgrade});
        } else {
          window.HellDemoPrison3D.draw(ctx,{...view,forms,transform,upgrade});
        }
      }
    };
  }

  window.HellDemoB = {create};
})();
