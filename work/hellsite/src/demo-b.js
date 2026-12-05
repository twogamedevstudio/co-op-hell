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
  const forgeStarts=['heat','brace','echo'];
  const oreBins=Object.freeze([
    {owner:0,shape:'point',pad:[-4.75,1.30]}, {owner:0,shape:'diamond',pad:[-4.75,3.24]},
    {owner:1,shape:'square',pad:[4.75,1.30]}, {owner:1,shape:'round',pad:[4.75,3.24]}
  ]);
  const forgeLayout = Object.freeze({
    stations:Object.freeze([-3.28,0,3.28]), padRadius:.54, hitOffset:.81,
    hearth:Object.freeze({x:1.72,z:.12,padZ:1.12}),
    bath:Object.freeze({x:2.92,z:3.24,padX:1.72,padZ:3.94}),
    boardScale:.482, boardDepth:4.20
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

  function buildForge(mode, forms, random, needed) {
    const mission = [
      {rule:'펄펄 대장간',description:'광석을 순서대로 넣고, 금빛 온도에 맞춰 양끝을 펴요.',actions:['금빛에 치기','달구기'],holds:[false,true],followUp:'다시 눌러 담그기'},
      {rule:'함께 담금질',description:'광석을 순서대로 넣고, 쇠를 잡아 신호에 맞춰 담가요.',actions:['쇠 고정하기','신호에 담그기'],holds:[true,false]},
      {rule:'공명 세 박자',description:'광석을 순서대로 넣고 왼쪽 → 가운데 → 오른쪽을 새겨요.',actions:['양끝 새기기','가운데 새기기'],holds:[false,false]}
    ][mode];
    const {stations,padRadius,hitOffset,hearth,bath}=forgeLayout;
    const pattern=[[0,0,1],[0,1],[0,1,0]][mode];
    const target=Math.floor(random()*3);
    const firstBend=()=>random()<.5?-1:1;
    const state={random,target,complete:0,elapsed:0,flash:0,heat:0,settle:0,pressure:0,
      firstSide:mode===0?firstBend():-1,
      windowLeft:0,windowLength:0,beats:0,flip:0,miss:0,notice:'',spark:null,
      actors:[actor([stations[target]-1.43,2.94]),actor([stations[target]+1.43,3.02])]};
    const levels=forms.map(strength);
    const [blade,wand]=forms.map(form=>form.id), measured=wand==='bellows'||wand==='bucket';
    const levering=blade==='pickaxe', hitching=blade==='rope';
    const hotWindow=3+levels[0]*.18, waterWindow=3.2+levels[1]*.16;
    const clampWindow=2.6+levels[1]*.16, echoWindow=2.35+Math.max(...levels)*.15;
    const strikeSide=()=>state.beats===0?state.firstSide:-state.firstSide;
    const heatBand=()=>{
      const center=state.beats===0?.57:.72, half=.12+levels[1]*.012;
      return [center-half,center+half];
    };
    const inBand=([lo,hi])=>state.heat>=lo&&state.heat<=hi;
    const docks=()=>[-.79,.79].map(dx=>[stations[state.target]+dx,2.21]);

    function pads() {
      const x=stations[state.target];
      if(mode===0){
        const station=state.phase==='quench'?bath:hearth;
        return [[x+strikeSide()*hitOffset,2],[x+(station.padX??station.x),station.padZ]];
      }
      if(mode===1)return [[x-.90,1.93],[x+.90,1.93]];
      return [[x+strikeSide()*hitOffset,2],[x+1.57,.70]];
    }

    function view() {
      const {phase,beats,flash,target,served,windowLeft,windowLength}=state;
      if(phase==='gather'&&!flash){
        const dock=docks(), {order,filled,carry}=state.ore;
        const lead=oreBins[order[filled]].owner, supply=order.slice(filled);
        const neededOre=carry.map((_,i)=>supply.find(id=>oreBins[id].owner===i));
        const taking=neededOre.map((id,i)=>id!==undefined&&carry[i]!==id);
        const spots=taking.map((take,i)=>take?oreBins[neededOre[i]].pad:dock[i]);
        const near=spots.map((spot,i)=>oreNear(i,spot,taking[i]));
        const requests=near.map((close,i)=>!close||!taking[i]&&i!==lead?null:
          i===1&&wand==='bucket'?'release':taking[i]&&i===0&&blade==='shield'?'hold':'tap');
        const waiting=near.map((close,i)=>neededOre[i]===undefined?'차례 끝':close&&!requests[i]?'짝 기다리기':null);
        const labels=taking.map(take=>take?'광석 집기':'지금 넣기');
        const destinations=taking.map(take=>take?'광석으로':'작업대로');
        return {mode,state,needed,mission,contexts:taking.map(take=>take?'ore':'dock'),work:{x:stations[target],mark:0},ore:{bins:oreBins,docks:dock,order,filled,carry},
          ...boardCues(state,needed,spots,near,requests,lead,labels,{destinations,waiting})};
      }
      const spots=pads(), near=workNear(spots);
      const side=strikeSide()<0?'왼쪽':'오른쪽';
      const band=mode===0&&(phase==='heat'||phase==='overheat')?heatBand():null;
      const stopHeat=phase==='heat'&&inBand(band);
      let lead, requests, labels, waiting, destinations, optional, contexts;
      if(mode===0){
        lead=phase==='strike'||phase==='flip'?0:1;
        const strike=levering?(state.prepared?'letGo':'hold'):blade==='shield'?'hold':'tap';
        const prepare=phase==='heat'&&(levering||hitching&&!state.prepared);
        requests=[phase==='strike'?strike:prepare?(levering?'hold':'tap'):null,
          phase==='heat'?measured?stopHeat?null:wand==='bucket'?'release':'tap':'hold':
            phase==='quench'?wand==='bucket'?'release':'tap':null];
        contexts=[prepare||phase==='strike'&&levering&&!state.prepared?'prep':'strike',phase==='quench'?'quench':'heat'];
        labels=['지금 치기',phase==='quench'?'지금 담그기':'달구기'];
        waiting=phase==='overheat'?['식는 중','식는 중']:phase==='heat'?['금빛 대기',stopHeat&&measured?'온도 맞춤':null]:phase==='quench'?['담금질 대기',null]:
          phase==='flip'?['칼날 뒤집기','달구기 대기']:[null,'타격 대기'];
        destinations=[side+' 타격 자리',phase==='quench'?'물통 자리':'화로 자리'];
        optional=phase==='strike'?1:phase==='quench'?0:-1;
      }else if(mode===1){
        lead=phase==='dip'?1:0;
        requests=['hold',phase==='dip'?'tap':null];
        labels=['고정 유지','지금 담그기'];
        waiting=[null,'민트빛 대기'];
        destinations=['고정 자리','물통 자리'];
      }else{
        lead=pattern[beats];
        requests=lead===0?['tap',null]:[null,'tap'];
        labels=[side+' 새기기','가운데 새기기'];
        waiting=['내 차례 대기','내 차례 대기'];
        destinations=[side+' 각인 자리','가운데 각인 자리'];
      }
      const x=stations[flash?served:target];
      const mark=mode===0?(phase==='quench'?0:strikeSide()*hitOffset):
        mode===2?(beats-1)*hitOffset:0;
      const work={x,mark,pattern,lead,padRadius,band,stopHeat,meter:windowLeft?windowLeft/windowLength:
        mode===0?state.heat:mode===1?state.pressure:0};
      const cues=boardCues(state,needed,spots,near,
        requests.map((intent,i)=>near[i]?intent:null),lead,labels,
        {destinations,waiting:waiting.map((label,i)=>i===optional||near[i]&&!requests[i]?label:null)});
      if(stopHeat&&!measured&&cues.prompts[1]?.ready)
        Object.assign(cues.prompts[1],{stopHeat:true,key:'ENTER 놓기',hold:false,label:'불 끄기'});
      return {mode,state,needed,mission,work,contexts,...cues};
    }

    function windowFor(phase,length) {
      Object.assign(state,{phase,windowLeft:length,windowLength:length});
    }

    function reset(phase,notice='') {
      windowFor(phase,0);
      state.heat=state.settle=state.pressure=state.flip=0;
      state.prepared=false;state.press=0;state.quenchPrimed=false;
      if(notice){
        state.miss=.90;
        state.notice=notice;
      }
    }

    function spark(player,x,z) {
      state.spark={player,x:stations[state.target]+x,z,life:.24};
    }

    function gather() {
      const first=2*Number(random()>=.5)+Number(random()>=.5);
      const partner=(first<2?2:0)+Number(random()>=.5);
      state.ore={order:[first,partner,first^1],filled:0,carry:[null,null],brace:0};
      state.phase='gather';
    }
    gather();

    function oreNear(i,[x,y],pickup){
      const {x:ax,y:ay}=state.actors[i];
      const tool=i?wand:blade;
      const bonus=pickup&&tool==='rope'?.31:!pickup&&['bucket','barrel'].includes(tool)?.22:0;
      return Math.hypot(ax-x,ay-y)<=padRadius+bonus;
    }

    function workNear(spots){
      return spots.map(([x,y],i)=>{
        const a=state.actors[i];
        return i===0&&blade==='barrel'&&state.phase==='strike'?
          Math.hypot((a.x-x)*.72,a.y-y)<=padRadius:Math.hypot(a.x-x,a.y-y)<=padRadius;
      });
    }

    function gatherTick(inputs,dt) {
      const {order,carry}=state.ore, filled=state.ore.filled, expected=order[filled];
      const dock=docks();
      function reject(notice){
        state.miss=.90;
        state.notice=notice;
      }
      inputs.forEach((input,i)=>{
        const fire=i===1&&wand==='bucket'?input.release:input.action, load=carry[i];
        if(load!==null&&oreNear(i,dock[i],false)){
          if(!fire)return;
          if(!order.includes(load)){reject('필요한 광석이 아니에요');return;}
          if(load!==expected){reject('순서가 달라요');return;}
          carry[i]=null;
          state.ore.filled++;
          return;
        }
        const bin=oreBins.findIndex(({pad})=>oreNear(i,pad,true));
        if(i===0&&blade==='shield'){
          state.ore.brace=bin>=0&&input.held&&bin!==load?state.ore.brace+dt:0;
          if(state.ore.brace<.24)return;
          state.ore.brace=0;
        }else if(!fire)return;
        if(bin<0)return;
        if(oreBins[bin].owner!==i){reject('내 광석만 집어요');return;}
        if(!order.slice(0,filled).includes(bin))carry[i]=load===bin?null:bin;
      });
      if(state.ore.filled===order.length){
        state.miss=0;
        state.phase=forgeStarts[mode];
      }
    }

    function finish() {
      state.served=state.target;
      state.complete++;
      state.flash=.38;
      state.beats=state.miss=0;
      reset(forgeStarts[mode]);
      if(state.complete<needed){
        nextTarget(state);
        if(mode===0)state.firstSide=firstBend();
        gather();
      }
    }

    return {
      rule:mission.rule,verb:mission.description,duration:60,progress:()=>state.complete/needed,view,
      tick(dt,{p1=empty,p2=empty}={}) {
        if(state.complete>=needed)return 'win';
        state.elapsed+=dt;
        state.flash=Math.max(0,state.flash-dt);
        state.miss=Math.max(0,state.miss-dt);
        if(state.spark){
          state.spark.life-=dt;
          if(state.spark.life<=0)state.spark=null;
        }
        [p1,p2].forEach((input,i)=>walk(state.actors[i],input,dt*(4.75+levels[i]*.19),dt,[-5.48,5.48],[.55,4.48]));
        if(state.flash)return;
        if(state.phase==='gather'){gatherTick([p1,p2],dt);return;}
        const close=workNear(pads());
        const {phase}=state;
        const timed=state.windowLeft>0;
        if(timed)state.windowLeft=Math.max(0,state.windowLeft-dt);
        if(mode===0){
          const seated=state.prepared;
          if(phase==='heat'||phase==='strike'){
            if(!close[0]||levering&&!p1.held)state.prepared=false;
            if(close[0]&&(levering&&(p1.action||p1.held)||hitching&&phase==='heat'&&p1.action))state.prepared=true;
          }
          if(phase==='heat'){
            const band=heatBand(), adding=close[1]&&(measured?(wand==='bucket'?p2.release:p2.action):p2.held);
            if(adding){
              state.settle=0;
              state.heat=Math.min(1,state.heat+(measured?.25:dt*(.66+levels[1]*.05)));
              if(state.heat>band[1]){
                state.phase='overheat';
                state.miss=.90;
                state.notice='너무 뜨거워요';
              }
            }else if(inBand(band)){
              state.settle+=dt;
              if(state.settle>=.17&&(!hitching||state.prepared))windowFor('strike',hotWindow);
            }else{
              state.settle=0;
              if(!measured)state.heat=Math.max(0,state.heat-dt*.13);
            }
          }else if(phase==='overheat'){
            state.heat=Math.max(0,state.heat-dt*.52);
            if(state.heat<heatBand()[0]){
              if(measured)state.heat=0;
              state.phase='heat';
            }
          }else if(phase==='strike'){
            state.press=close[0]&&p1.held?(state.press??0)+dt:0;
            const strike=levering?seated&&p1.release:hitching?seated&&p1.action:blade==='shield'?state.press>=.25:p1.action;
            if(!state.windowLeft)reset('heat','식었어요');
            else if(close[0]&&strike){
              spark(0,strikeSide()*hitOffset,.20);
              state.beats++;
              reset('flip');
              if(state.beats===2)windowFor('quench',waterWindow);
              else state.flip=.43;
            }
          }else if(phase==='flip'){
            state.flip=Math.max(0,state.flip-dt);
            if(!state.flip)reset('heat');
          }else if(!state.windowLeft){
            state.beats=0;
            reset('heat','담금질을 놓쳤어요');
          }else{
            if(!close[1])state.quenchPrimed=false;
            if(close[1]&&p2.action)state.quenchPrimed=true;
            if(close[1]&&(wand==='bucket'?state.quenchPrimed&&p2.release:p2.action)){
              spark(1,bath.x,bath.z);
              finish();
            }
          }
        }else if(mode===1){
          if(!close[0]||!p1.held)reset('brace');
          else if(phase==='brace'){
            state.pressure=Math.min(1,state.pressure+dt*(1.72+levels[0]*.16));
            if(state.pressure===1)windowFor('dip',clampWindow);
          }else if(!state.windowLeft)reset('brace','담금질을 놓쳤어요');
          else if(close[1]&&p2.action){
            spark(1,0,.20);
            finish();
          }
        }else{
          const next=pattern[state.beats];
          if(timed&&!state.windowLeft){
            state.beats=0;
            reset('echo','박자를 놓쳤어요');
          }else if(close[next]&&[p1,p2][next].action){
            spark(next,(state.beats-1)*hitOffset,.20);
            if(++state.beats===pattern.length)finish();
            else windowFor('echo',echoWindow);
          }
        }
        return state.complete>=needed?'win':undefined;
      }
    };
  }

  const prisonWallRows=Object.freeze([.24,.63,1.02,1.41]);

  function buildPrison(mode, forms, random, needed, boss) {
    const missions=[
      {rule:'도깨비 야바위',tip:'유령을 쳐서 열쇠를 보고, 바뀐 자리를 따라가요.'},
      {rule:'맞물림 금고'},
      {rule:'통통 성벽 격파단'}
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
      86+levels[1]*3+({bellows:8,bucket:14}[wand]??0)];
    const detent=blade==='rope'?Math.PI/8:blade==='pickaxe'||blade==='barrel'?Math.PI/6:0;
    const latch=blade==='pickaxe'||blade==='rope', ram=blade==='shield'?.31:blade==='barrel'?.44:0;
    const bellows=wand==='bellows', bucket=wand==='bucket';
    const shieldTime=.28, rollSpeed=355, bumpRadius=24;
    let keeper, swap;

    function nextPin() {
      state.notch=(state.dial+1.40+random()*1.32)%tau;
    }

    function begin(target) {
      Object.assign(state,{target,age:0,phase:['roam','dial','load'][target],notice:0,message:'',ghosts:[],
        pins:0,dial:0,notch:0,turning:false,charge:0,primed:0,windup:0,brokenRows:[],travel:0,aim:.5,
        ghostTag:null,ghostStop:null,ghostRoll:null,
        goalRow:random()<.5?1:3,carrier:null});
      state.goal=aimForRow(state.goalRow);
      if(target===0){
        keeper=Math.floor(random()*5);
        state.ghosts=Array.from({length:5},(_,id)=>{
          const angle=(id+.35+random()*.32)*tau/5;
          return {id,x:200+id*140,y:246+random()*126,vx:Math.cos(angle)*94,vy:Math.sin(angle)*65};
        });
      }
      if(target===1)nextPin();
    }
    function aimForRow(row){return (prisonWallRows[row]-.28)/1.51;}
    begin(order[0]);

    const aligned=()=>Math.abs(Math.atan2(Math.sin(state.dial-state.notch),Math.cos(state.dial-state.notch)))<=.30;
    const aimed=()=>state.travel>=.66&&Math.abs(state.aim-state.goal)<=(bucket?.17:.13);
    const pinReady=()=>state.phase==='pin'&&state.age>=pinBand[0]*pinSweep&&state.age<=pinBand[1]*pinSweep;
    const ghostNearest=a=>state.ghosts.reduce((best,g)=>
      !best||Math.hypot(g.x-a.x,g.y-a.y)<Math.hypot(best.x-a.x,best.y-a.y)?g:best,null);

    function stationTip(target,contexts){
      const {label,key}=window.HellFormTools, vault=target===1;
      const left=label(forms[0],contexts[0],vault?'금빛 홈에 맞춰 놓기':'모았다 놓아 발사');
      const leftKey=key(0,blade==='sword'?'hold':'tap');
      const priming=state.primed<1;
      const rightContext=vault?bellows||bucket?priming?'prime':'pin':'pin':
        bellows&&priming?'prime':'burst';
      const right=label(forms[1],rightContext,vault?'민트 칸에서 핀 꽂기':'과녁에 맞춰 폭발');
      const rightKey=key(1,bellows?(priming?'hold':'letGo'):'tap');
      return '1P '+leftKey+' · '+left+' / 2P '+(vault?'':'↑↓ 조준, ')+rightKey+' · '+right;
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
      const near=atPads(state.actors,fixedPads,31);
      let lead, requests, labels, waiting, vault, contexts;
      if(target===1){
        const pinning=phase==='pin', ready=pinReady();
        lead=Number(pinning);
        requests=[phase==='dial'?(detent||blade==='shield'?'tap':'hold'):null,
          bellows?ready&&state.primed>=1?'letGo':'hold':bucket?!state.primed||ready?'tap':null:ready?'tap':null];
        contexts=[blade==='shield'&&state.turning?'wedge':'dial',
          (bellows||bucket)&&(!ready||state.primed<1)?'prime':'pin'];
        labels=['손잡이 돌리기','지금 핀 꽂기'];
        waiting=[pinning?'고정 완료':'다시 맞출 준비',pinning?'민트 칸 기다리기':'금빛 홈 대기'];
        if(pinning)vault={progress:bounds(state.age/pinSweep,0,1),band:pinBand,ready};
      }else{
        lead=phase==='flight'?1:0;
        const ready=lead===1&&aimed();
        requests=[lead===0&&!state.windup?latch||ram?'tap':'hold':null,
          bellows?ready&&state.primed>=1?'letGo':'hold':ready?'tap':null];
        contexts=[latch&&state.charge>=.64?'launch':'load',ready&&(!bellows||state.primed>=1)?'burst':'prime'];
        labels=['발사 준비','지금 폭발'];
        waiting=['폭발 대기','포탄 대기'];
      }
      const cues=boardCues(state,needed,fixedPads,near,requests.map((intent,i)=>near[i]?intent:null),lead,labels,
        {destinations:target===1?['손잡이 자리','핀 자리']:['발사대 자리','조준대 자리'],
          waiting:waiting.map((label,i)=>near[i]&&!requests[i]?label:null)});
      if(!flash&&complete<needed){
        if(near[0]&&(target===1&&!detent&&blade!=='shield'&&phase==='dial'&&aligned()&&state.turning||
            target===2&&!latch&&!ram&&phase==='load'&&state.charge>=.64))
          Object.assign(cues.prompts[0],{key:'SPACE 놓기',hold:false,label:target===1?'여기서 멈추기':'지금 발사'});
        if(target===2&&near[1]&&phase==='flight'&&!aimed())
          Object.assign(cues.prompts[1],{key:'↑ ↓',label:'과녁 높이에 맞추기'});
      }
      return {mode:target,state,needed,mission:{...mission,tip:stationTip(target,contexts)},vault,contexts,...cues};
    }

    function feedback(message){
      state.message=message;
      state.notice=.86;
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
      rule:'열쇠 세 개',verb:'유령, 금고, 성벽에서 열쇠를 하나씩 찾아요.',duration,progress:()=>state.complete/needed,view,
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
        const aimControls=target===2&&atPads(state.actors,fixedPads,31)[1];
        if(state.flash){
          state.flash=Math.max(0,state.flash-dt);
          if(!state.flash)begin(order[state.complete]);
        }else{
          inputs.forEach((input,i)=>{
            if(i===0&&state.ghostRoll)return;
            const mover=state.actors[i], step=(224+levels[i]*10)*dt;
            const area=target===0?[153,807]:i?[530,807]:[153,430];
            const home=bounds(mover.x,...area)-mover.x;
            if(home)walk(mover,{...input,x:Math.sign(home),y:0},Math.min(step,Math.abs(home)),dt,[153,807],[218,392]);
            else walk(mover,aimControls&&i===1?{...input,y:0}:input,step,dt,area,[218,392]);
          });
          const close=atPads(state.actors,fixedPads,31);
          const charge=state.primed;
          if(target!==0&&bellows)state.primed=close[1]&&p2.held?Math.min(1,charge+dt/.22):0;
          if(target===1&&bucket&&close[1]&&p2.action&&!charge)state.primed=1;
          const pin=close[1]&&(bellows?p2.release&&charge>=1:bucket?p2.action&&charge>=1:p2.action);
          const launch=()=>Object.assign(state,{phase:'flight',age:0,travel:0,aim:.5,notice:0,windup:0});
          if(target===0)ghostTick(dt,inputs);
          else if(target===1){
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
          }else if(phase==='load'){
            if(latch){
              if(close[0]&&p1.action){if(state.charge>=.64)launch();else state.charge=1;}
            }else if(ram){
              if(close[0]&&p1.action&&!state.windup)state.windup=dt;
              else if(state.windup)state.windup+=dt;
              state.charge=Math.min(1,state.windup/ram);
              if(state.charge===1)launch();
            }else if(close[0]&&p1.held)state.charge=Math.min(1,state.charge+dt*1.60);
            else if(close[0]&&state.charge>=.64)launch();
            else if(state.charge>0){
              state.charge=0;
              feedback('조금 더 당겨요');
            }
          }else{
            state.travel=bounds(state.age/1.05,0,1);
            if(aimControls)state.aim=bounds(state.aim-(p2.y||0)*dt*.95,0,1);
            if(state.age>=2.12){
              Object.assign(state,{phase:'load',age:0,charge:0});
              feedback('과녁을 놓쳤어요');
            }else if(close[1]&&(bellows?p2.release&&charge>=1:p2.action)&&aimed()){
              state.brokenRows.push(state.goalRow);
              if(state.brokenRows.length===2)finish(1,[665,270]);
              else {
                const goalRow=4-state.goalRow;
                Object.assign(state,{phase:'load',age:0,charge:0,goalRow,goal:aimForRow(goalRow)});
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
      ['forge-heat','forge-quench','forge-echo'],
      ['prison-ghost','prison-vault','prison-siege'],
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
        if(earned)sector.state.elapsed+=step;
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
          window.HellDemoMineForge3D.draw(ctx, stage, {...view, forms, transform, upgrade});
        } else {
          window.HellDemoPrison3D.draw(ctx,{...view,forms,transform,upgrade});
        }
      }
    };
  }

  window.HellDemoB = {create,forgeLayout,prisonWallRows};
})();
