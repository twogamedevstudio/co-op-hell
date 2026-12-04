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

  function buildForge(mode, forms, random, needed) {
    const missions = [
      {rule:'열기 단조', description:'2P가 금빛 화로를 달구면 1P가 뜨거운 금속을 치세요.'},
      {rule:'담금질', description:'1P가 금속을 잡고 있는 동안 2P가 금빛 물통에 담그세요.'},
      {rule:'공명 세공', description:'1P가 도면을 각인하면 2P가 이어서 새기세요.'}
    ];
    const mission = missions[mode];
    const strikeWindow = 1.38+strength(forms[0])*.17;
    const resonanceWindow = 1.95+strength(forms[1])*.18;
    const state = {
      random,target:Math.floor(random()*3),lane:1,heat:0,hot:0,complete:0,phase:'ready',
      meter:0,window:false,miss:0,notice:'',pulse:[0,0],flash:0,elapsed:0
    };
    let buffered = 0, releaseGrace = 0;
    const aligned = () => state.lane===state.target;

    function prompt() {
      if(state.flash) return null;
      if(state.phase==='ready'&&!aligned()) return {player:1,key:'← →',label:'작업대 맞추기',anchor:'target'};
      if(mode===0) return state.heat>=1
        ? {player:0,key:'SPACE',label:'지금 단조',anchor:'target',ready:true}
        : {player:1,key:'ENTER',hold:true,label:'화로 가열',anchor:'target'};
      if(mode===1) return state.heat>=1
        ? {player:1,key:'ENTER',label:'지금 담금질',anchor:'target',ready:true}
        : {player:0,key:'SPACE',hold:true,label:'금속 고정',anchor:'target'};
      return state.phase==='resonate'
        ? {player:1,key:'ENTER',label:'이어 각인',anchor:'target',ready:true}
        : {player:0,key:'SPACE',label:'첫 각인',anchor:'target',ready:true};
    }

    function feedback(message) {
      state.miss = .72;
      state.notice = message;
    }

    function finishCraft() {
      state.served = state.target;
      state.complete++;
      state.heat = 0;
      state.hot = 0;
      state.phase = 'ready';
      state.meter = 0;
      state.window = false;
      state.miss = 0;
      state.flash = .38;
      buffered = 0;
      releaseGrace = 0;
      nextTarget(state);
    }

    return {
      rule:mission.rule,
      verb:mission.description,
      duration:32,
      progress:() => state.complete / needed,
      cues() {
        if(state.flash) return ['세공 완료', '다음 작업대 준비'];
        const navigate = aligned()?null:'←→ · 금빛 작업대 맞추기';
        if(mode===1) return ['SPACE 유지 · 금속 고정', navigate||(state.heat>=1?'ENTER · 담금질':'금속 고정까지 대기')];
        if(mode===2) return state.phase==='resonate'
          ? ['첫 각인 완료','지금 ENTER · 이어 각인']
          : [aligned()?'SPACE · 첫 각인':'작업대 맞출 때까지 대기',navigate||'1P 첫 각인 대기'];
        return [state.heat>=1?'지금 SPACE · 단조':'열기가 찰 때까지 대기',navigate||'ENTER 유지 · 화로 가열'];
      },
      tick(dt, {p1=empty,p2=empty} = {}) {
        if(state.complete>=needed) return 'win';
        state.elapsed += dt;
        state.flash = Math.max(0,state.flash-dt);
        state.miss = Math.max(0,state.miss-dt);
        state.pulse[0] = p1.action?1:Math.max(0,state.pulse[0]-dt*4);
        state.pulse[1] = p2.action?1:Math.max(0,state.pulse[1]-dt*4);
        buffered = Math.max(0,buffered-dt);
        if(state.flash) return;
        const chosen = state.phase==='ready' ? track(state,p2) : true;

        if(mode===0) {
          if(!chosen) state.heat = Math.max(0,state.heat-dt*2.8);
          else if(state.heat<1) state.heat = p2.held
            ? Math.min(1,state.heat+dt*(1.78+strength(forms[1])*.25))
            : Math.max(0,state.heat-dt*.9);
          state.hot = state.heat>=1 ? state.hot+dt : 0;
          state.window = state.heat>=1;
          state.meter = state.window ? bounds(1-state.hot/strikeWindow,0,1) : state.heat;
          if(p1.action) {
            if(!chosen) feedback('금빛 작업대를 맞추세요');
            else if(state.heat>=.52) buffered = .24;
            else feedback('먼저 ENTER로 가열');
          }
          if(chosen&&state.heat>=1&&buffered) {
            finishCraft();
          } else if(state.window&&!state.meter) {
            state.heat = .49;
            state.hot = 0;
            state.window = false;
            state.meter = state.heat;
            feedback('열기가 식었어요 · 다시 가열');
          }
        } else if(mode===1) {
          if(p1.held) {
            releaseGrace = .32;
            state.heat = Math.min(1,state.heat+dt*(2.25+strength(forms[0])*.24));
          } else {
            releaseGrace = Math.max(0,releaseGrace-dt);
            if(!releaseGrace) state.heat = Math.max(0,state.heat-dt*1.45);
          }
          state.meter = state.heat;
          if(p2.action) {
            if(!chosen) feedback('금빛 물통을 맞추세요');
            else if(state.heat>=.49) buffered = .24;
            else feedback('먼저 SPACE로 금속 고정');
          }
          if(chosen&&state.heat>=1&&buffered) finishCraft();
        } else if(state.phase==='ready') {
          if(chosen&&p1.action) {
            state.phase = 'resonate';
            state.hot = 0;
            state.meter = 1;
            state.window = true;
            state.miss = 0;
          } else if(p1.action) {
            feedback('금빛 도면을 맞추세요');
          }
        } else {
          state.hot += dt;
          state.meter = bounds(1-state.hot/resonanceWindow,0,1);
          if(p2.action) {
            finishCraft();
          } else if(!state.meter) {
            state.phase = 'ready';
            state.hot = 0;
            state.window = false;
            feedback('공명이 끊겼어요 · SPACE로 다시');
          }
        }
        return state.complete===needed ? 'win' : undefined;
      },
      view:() => ({mode,state,needed,mission,prompt:prompt()})
    };
  }

  function buildPrison(mode, forms, random, needed, boss) {
    const missions = [
      {rule:'부양 빗장과 쇠가로대', description:'2P가 ENTER를 길게 눌러 빗장을 띄우세요. 가로대가 드러나면 1P가 SPACE로 잘라 철문을 여세요.', targets:['쇠가로대','부양 빗장'], actions:['가로대 자르기','빗장 띄우기']},
      {rule:'권양기와 사슬핀', description:'1P가 SPACE를 길게 눌러 권양기에 사슬을 감으세요. 사슬핀이 올라오면 2P가 ENTER로 빼세요.', targets:['권양기','사슬핀'],actions:['사슬 감기','사슬핀 뽑기']},
      {rule:'걸쇠 이송', description:'1P가 SPACE로 걸쇠를 밀어 보내세요. 손잡이 곁에서 기다리는 동안 2P가 ENTER로 걸쇠를 받아 잠그세요.', targets:['이송 손잡이','받침 걸쇠'],actions:['걸쇠 밀기','걸쇠 받기']}
    ];
    const mission = missions[mode];
    const holder=mode===0?1:0;
    const finisher=1-holder;
    const state = {
      random, target:Math.floor(random()*3), complete:0, flash:0, elapsed:0,
      actors:[{x:202,y:303,moving:false,action:false},{x:756,y:303,moving:false,action:false}],
      latch:[0,0], hold:0, pending:0, ready:[false,false], error:0, errorPlayer:-1, released:null,
      holder,finisher,labels:mission.targets,actions:mission.actions
    };
    const holdTime = mode===1 ? .40 : .30;
    const keys = ['SPACE','ENTER'];
    const move = ['WASD','방향키'];
    const positions = [[312,254,309],[648,705,653]];
    const rows = [225,302,372].map(y=>boss ? y+21 : y);
    const pads = () => positions.map((xs,i)=>[xs[state.target],rows[(state.target+i)%3]]);
    const near = () => pads().map(([x,y],i)=>Math.hypot(state.actors[i].x-x,state.actors[i].y-y)<=35);

    function prompt(close) {
      if(state.complete>=needed)return null;
      const action=(player,hold=false)=>({player,key:keys[player],hold,label:mission.actions[player],anchor:'target',ready:true});
      const movement=player=>({player,key:move[player],hold:false,label:mission.targets[player]+' 쪽으로 이동',anchor:'target',ready:false});
      if(mode===2){
        const player=state.latch[0]>0?1:0;
        return close[player]?action(player):movement(player);
      }
      if(!close[holder])return movement(holder);
      if(state.hold<1)return action(holder,true);
      return close[finisher]?action(finisher):movement(finisher);
    }

    function toolRequests(close) {
      if(state.complete>=needed)return [null,null];
      return close.map((inside,i)=>inside?(mode!==2&&i===holder?'hold':'tap'):null);
    }

    function feedback(player) {
      state.errorPlayer=player;
      state.error=.48;
    }

    function openDoor() {
      state.released=pads();
      state.complete++;
      state.flash = .66;
      state.latch = [0,0];
      state.ready = [false,false];
      state.hold = 0;
      state.pending = 0;
      state.error = 0;
      nextTarget(state);
    }

    function sequence(dt,inputs,close) {
      const previous=state.latch[0];
      if(previous>dt&&close.every(Boolean)&&inputs[1].action){
        openDoor();
        return;
      }
      if(close[1]&&inputs[1].action)feedback(1);
      state.latch[0]=close[0] ? Math.max(0,previous-dt) : 0;
      if(close[0]&&inputs[0].action&&!state.latch[0])state.latch[0]=2.5;
      if(previous>0&&!state.latch[0])feedback(0);
      state.ready=[state.latch[0]>0,state.latch[0]>0&&close[1]];
    }

    function heldMechanism(dt,inputs,close) {
      const pressed=close[holder]&&inputs[holder].held;
      state.hold=pressed ? Math.min(1,state.hold+dt/holdTime) : 0;
      state.ready[holder]=pressed;
      state.ready[finisher]=close[finisher]&&state.hold>=1;
      state.pending=close[finisher]&&close[holder] ? Math.max(0,state.pending-dt) : 0;
      if(close[finisher]&&inputs[finisher].action){
        if(close[holder])state.pending=.43;
        else feedback(finisher);
      }
      if(state.ready[finisher]&&state.pending>0)openDoor();
    }

    return {
      rule:mission.rule,
      verb:mission.description,
      duration:37,
      progress:() => state.complete / needed,
      cues() {
        return near().map((close,i)=>{
          if(!close)return move[i]+' · '+mission.targets[i]+' 쪽으로 이동';
          if(mode===2){
            if(i===0)return state.latch[0]?'손잡이 곁에 머물기':keys[i]+' · '+mission.actions[i];
            return state.ready[i]?'지금 ENTER · '+mission.actions[i]:'1P가 걸쇠를 밀 때까지 대기';
          }
          if(i===holder)return state.hold>=1?'그대로 유지':keys[i]+' 유지 · '+mission.actions[i];
          if(state.ready[i])return keys[i]+' · '+mission.actions[i];
          if(state.pending)return '입력 대기 중';
          return (holder+1)+'P가 장치를 작동하면 '+keys[i];
        });
      },
      tick(dt, {p1=empty,p2=empty} = {}) {
        if (state.complete >= needed) return 'win';
        state.elapsed += dt;
        state.flash = Math.max(0,state.flash-dt);
        state.error = Math.max(0,state.error-dt);
        const inputs = [p1,p2];
        const speed = forms.map(form=>227+strength(form)*10);
        state.actors.forEach((actor,i)=>{
          const input=inputs[i];
          const x=input.x||0,y=input.y||0;
          const stride=speed[i]*dt/Math.max(1,Math.hypot(x,y));
          actor.x = bounds(actor.x + x*stride, i ? 549 : 153, i ? 807 : 411);
          actor.y = bounds(actor.y + y*stride, boss ? 218 : 199, boss ? 405 : 390);
          actor.moving = !!(x||y);
          actor.action = input.action ? 1 : input.held ? .78 : Math.max(0,actor.action-dt*4);
        });
        const close=near();
        if(mode===2)sequence(dt,inputs,close);
        else heldMechanism(dt,inputs,close);
        return state.complete === needed ? 'win' : undefined;
      },
      view() {
        const close=near();
        return {mode,state,needed,mission,holder:mode===2?null:holder,finisher:mode===2?null:finisher,
          pads:pads(),near:close,prompt:prompt(close),toolRequests:toolRequests(close)};
      }
    };
  }

  const builders = [buildMine,buildForge,buildPrison].map((build,stage)=>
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
    const duration = 90, visitLimit = 11.5, turnDuration = 1.23, finaleDuration = 1.45, impactDuration = .28;
    const needed = 2, totalNeeded = builders.length * needed;
    const tasks = [
      ['mine-strike','mine-seal','mine-haul'],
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
    let timeLeft = duration, elapsed = 0, stage = 0, rotation = 0, phase = 'active';
    let turn = null, spell = null, impact = null, spellCount = 0, endTime = 0;
    let lastSpellAt = 0, nextSpellAt = 27;
    let visitTime = 0, visitUnits = 0, waiting = [false,false];
    const sectors = builders.map((_,index)=>{
      const recorded = playedModes?.[index];
      const mode = Number.isInteger(recorded)&&recorded>=0&&recorded<tasks[index].length
        ? recorded
        : formRules(forms,index,index);
      const challenge = builders[index](mode,forms,random,needed,true);
      const state = challenge.view().state;
      return {index,mode,challenge,state,visits:Number(index===stage),actors:actorTargets(index,state),changed:false};
    });
    const spellAt = 2 + Math.floor(random()*3);

    const isCleared = sector => sector.state.complete >= needed;
    const totalDone = () => sectors.reduce((sum,sector)=>sum+sector.state.complete,0);
    const hasInput = input => !!(input?.held || input?.action || input?.movementHeld || input?.x || input?.y ||
      input?.left || input?.right || input?.up || input?.down);

    function actorTargets(index,state) {
      if(index===2) return state.actors.map(({x,y,moving,action})=>({
        x:bounds((x-153)/654,0,1),y:bounds((y-218)/187,0,1),moving,action,
      }));
      const lane = state.lane / 2, target = state.target / 2;
      if(index===0) return [
        {x:.22,y:.24+(.70*target+.30*lane)*.53},
        {x:.78,y:.24+lane*.53},
      ];
      return [{x:.24+lane*.30,y:.55},{x:.49+lane*.30,y:.77}];
    }

    function placeActors(sector,dt,input) {
      const targets = actorTargets(sector.index,sector.state);
      const tools = sector.challenge.view().tools;
      sector.actors = targets.map((want,i)=>{
        const tool = tools?.[i];
        const windup = tool?.engaged ? .15+.5*tool.progress : 0;
        const action = Math.max(want.action||0,sector.state.pulse?.[i]??0,tool?.fired??0,windup,
          (!tool||tool.gesture==='native')&&input[players[i]]?.held ? .25 : 0);
        if(sector.index===2) return {...want,action};
        const {x,y} = sector.actors[i];
        const shiftX = want.x-x, shiftY = want.y-y, distance = Math.hypot(shiftX,shiftY);
        const step = distance ? Math.min(1,2.4*dt/distance) : 0;
        return {x:x+shiftX*step,y:y+shiftY*step,moving:distance>.01,action};
      });
    }

    function startTurn() {
      const neighbours = [-1,1].map(direction=>({direction,to:(stage+direction+3)%3}))
        .filter(({to})=>!isCleared(sectors[to]));
      if(!neighbours.length) return;
      const fewestVisits = Math.min(...neighbours.map(({to})=>sectors[to].visits));
      const choices = neighbours.filter(({to})=>sectors[to].visits===fewestVisits);
      turn = {...choices[Math.floor(random()*choices.length)],from:stage,progress:0};
      phase = 'turn';
    }

    function enterActive(input) {
      phase = 'active';
      visitTime = 0;
      visitUnits = sectors[stage].state.complete;
      waiting = players.map(key=>hasInput(input[key]));
    }

    function startSpell() {
      // The physical shelves use the same candidates and role eligibility
      // as ordinary gate transformations.
      spell = window.HellDemoCampaign.createSpell(stage,forms,random);
      spell.actors = sectors[stage].actors.map(actor=>({...actor,moving:false,action:0}));
      spellCount++;
      lastSpellAt = duration-timeLeft;
      nextSpellAt = lastSpellAt+18+random()*5;
      phase = 'spell';
    }

    function spellReady(done) {
      if(spellCount>=3||isCleared(sectors[stage]))return false;
      const activeTime = duration-timeLeft;
      if(!spellCount)return done>=spellAt||activeTime>=nextSpellAt;
      const finalSealReady = spellCount===1&&done===totalNeeded-1&&activeTime-lastSpellAt>=14;
      return finalSealReady||activeTime>=nextSpellAt;
    }

    function bindSpell() {
      const {player,result} = spell;
      forms[player] = {...result,level:0};
      for(const sector of sectors){
        if(isCleared(sector))continue;
        const {index,mode,state:previous} = sector;
        const affinity = index===stage ? window.HellFormTools.modeFor([result],index) : formRules(forms,index,index);
        const nextMode = index===stage&&affinity===mode
          ? spellRules[result.id].find(preference=>preference!==mode)
          : affinity;
        if(nextMode===mode)continue;
        const challenge = builders[index](nextMode,forms,random,needed,true);
        const {state} = challenge.view();
        // Keep completed devices and player locations. A half-entered
        // action cannot carry over to a task with different input rules.
        state.complete = previous.complete;
        state.elapsed = previous.elapsed;
        state.target = previous.target;
        if(index===2)state.actors.forEach((actor,i)=>{
          actor.x=previous.actors[i].x;actor.y=previous.actors[i].y;
        });
        else state.lane=previous.lane;
        Object.assign(sector,{mode:nextMode,challenge,state,changed:true});
      }
    }

    function view(result) {
      return {
        forms:forms.slice(),elapsed,timeLeft,stage,active:stage,totalDone:totalDone(),totalNeeded,
        phase:result==='win'?'won':result==='lose'?'lost':phase,
        rotation:rotation+(turn?turn.direction*turn.progress:0),turn:turn&&{...turn},
        spell:spell&&{...spell},visitTime,visitLimit,waiting:waiting.slice(),
        impact:impact&&elapsed-impact.at<impactDuration?{...impact,fade:1-(elapsed-impact.at)/impactDuration}:null,
        endTime:result==='win'?finaleDuration:endTime,finaleDuration,
        result:result??(phase==='won'?'win':phase==='lost'?'lose':undefined),
        sectors:sectors.map(sector=>({
          ...sector.challenge.view(),stage:sector.index,name:rooms[sector.index],
          taskId:tasks[sector.index][sector.mode],rule:sector.challenge.rule,
          complete:sector.state.complete,cleared:isCleared(sector),progress:sector.challenge.progress(),
          visits:sector.visits,changed:sector.changed,
          actors:sector.actors.map(actor=>phase==='active'&&stage===sector.index?actor:{...actor,moving:false,action:0}),
        })),
      };
    }

    return {
      name:'마녀의 회전 결계',
      verb:'정면에 열린 구역에서 협동하세요. 세 구역의 결계를 모두 깨면 마녀의 주문이 무너집니다.',
      duration,
      sword:'WASD · 이동 / SPACE · 도구 사용',
      wand:'방향키 · 이동 / ENTER · 도구 사용',
      cues(){
        if(phase==='turn')return ['전장 회전 중 · 키를 놓으세요','전장 회전 중 · 키를 놓으세요'];
        if(phase==='spell')return ['마녀의 리버스 인외 빔','변신 후 구역의 규칙이 바뀝니다'];
        if(phase!=='active')return ['세 결계의 힘이 모이고 있어요','세 결계의 힘이 모이고 있어요'];
        return sectors[stage].challenge.cues().map((cue,i)=>waiting[i]?'키를 놓으면 조작할 수 있어요':cue);
      },
      progress:()=>totalDone()/totalNeeded,
      view,
      tick(dt,input={},wallElapsed=dt){
        if(phase==='won')return 'win';
        if(phase==='lost')return 'lose';
        const wall = Math.max(0,wallElapsed);
        elapsed += wall;
        if(phase==='finishing'){
          endTime = Math.min(finaleDuration,endTime+wall);
          if(endTime<finaleDuration)return;
          phase = 'won';return 'win';
        }
        if(phase==='turn'){
          turn.progress = Math.min(1,turn.progress+wall/turnDuration);
          if(turn.progress<1)return;
          stage=turn.to;rotation+=turn.direction;turn=null;sectors[stage].visits++;
          enterActive(input);
          if(spellReady(totalDone()))startSpell();
          return;
        }
        if(phase==='spell'){
          const {bind,duration:spellDuration} = window.HellDemoTransform3D.timeline;
          const before=spell.time, next=Math.min(spellDuration,before+wall);
          window.HellDemoCampaign.seekSpell(spell,next);
          if(before<bind&&next>=bind)bindSpell();
          if(next>=spellDuration){spell=null;enterActive(input);}
          return;
        }

        const sector = sectors[stage], accepted = {};
        for(const [i,key] of players.entries()){
          if(waiting[i])waiting[i]=hasInput(input[key]);
          else accepted[key]=input[key];
        }
        const step = Math.max(0,Math.min(dt,timeLeft));
        timeLeft = Math.max(0,timeLeft-wall);
        visitTime += wall;
        const completed = sector.state.complete;
        sector.challenge.tick(step,accepted);
        placeActors(sector,step,accepted);
        if(sector.state.complete>completed){
          const {tools} = sector.challenge.view();
          impact = {stage,at:elapsed,tools,actors:sector.actors.map(actor=>({...actor}))};
        }
        const done = totalDone();
        if(done===totalNeeded){phase='finishing';return;}
        if(timeLeft===0){phase='lost';return 'lose';}
        if(spellReady(done)){
          startSpell();return;
        }
        if(isCleared(sector)||sector.state.complete>visitUnits||visitTime>=visitLimit){
          if(sectors.some(other=>other!==sector&&!isCleared(other)))startTurn();
        }
      },
      draw(ctx, result) {
        window.HellDemoWitch3D.draw(ctx,view(result));
      }
    };
  }

  function create(stage, incoming, seed, playedModes) {
    const forms = weapons.map((weapon,i)=>({...weapon,...incoming?.[i]}));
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
      draw(ctx, result, transform) {
        const view = challenge.view();
        if (stage < 2) {
          window.HellDemoMineForge3D.draw(ctx, stage, {...view, forms, transform});
        } else {
          const {state, mode, pads, near, needed} = view;
          window.HellDemoPrison3D.draw(ctx, {
            ...state, mode, forms, needed, tools:view.tools, prompt:view.prompt,
            holder:view.holder, finisher:view.finisher, spots:pads, close:near, boss:false, transform
          });
        }
      }
    };
  }

  window.HellDemoB = {create};
})();
