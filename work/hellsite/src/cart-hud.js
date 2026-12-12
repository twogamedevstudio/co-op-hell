(() => {
  'use strict';

  const shapes={
    timer:'<circle cx="12" cy="13" r="7.5"/><path d="M12 13V8m-3-6h6m-3 0v3m6 2 2-2"/>',
    lane:'<path d="M3 19h5c4 0 5-5 8-5h5M3 5h5c4 0 5 5 8 5h5M3 12h6m7-5 3 3-3 3"/>',
    gap:'<path d="M2 19h6m8 0h6M3 15q8-16 16-3m-4-1 5 2 1-5"/>',
    speed:'<path d="M3 17a9 9 0 0 1 18 0M12 16l5-7"/><circle cx="12" cy="16" r="1.2"/>',
    ghost:'<path d="M4 18c0-8 1-14 8-14 6 0 8 6 8 13l-3-2-2 4-3-2-4 3-1-3-3 1Z"/><path d="M9 10v2m6-2v2"/>',
    skeleton:'<path d="M5 12a7 7 0 1 1 14 0c0 5-7 7-12 9l2-4-3 1 1-4Z"/><path d="M8 11a4 4 0 0 1 8 0l-1 2v2H9v-2Zm2 0h.1m3.8 0h.1"/>',
    brake:'<path d="M3 19h17M7 17l8-11m-1-2 4 3m-9 5 3 2M4 21v-2m13 2v-2"/>',
    cart:'<path d="m3 5 2 11h13l3-11-4 2H7L3 5Z"/><circle cx="8" cy="19" r="1.5"/><circle cx="17" cy="19" r="1.5"/>',
    sword:'<path d="m5 20 4-5m-4-2 7 5m-4-6L18 3l3-1-1 5L10 16"/>',
    wand:'<path d="m4 21 11-12m-3-5 5-3 5 4-3 5-5-1Z"/>',
    pickaxe:'<path d="m4 21 12-13M3 7q6-6 12-3 6 3 7 11-5-6-10-7-4-2-9-1Z"/>',
    hammer:'<path d="m3 19 9-9 3 3-9 9Zm5-13 4-4 9 9-4 4Zm2-2 9 9M3 10h3m-1-1v2"/>',
    rope:'<path d="M4 21c0-6 16-4 16-12 0-7-14-8-14 0 0 5 9 6 9 1"/>',
    barrel:'<path d="M6 3h12c4 5 4 13 0 18H6C2 16 2 8 6 3Zm3 0c-2 5-2 13 0 18m6-18c2 5 2 13 0 18M4 8h16M4 16h16"/>',
    torch:'<path d="M12 2c2.5 2.5 5 4.8 5 8a5 5 0 0 1-10 0c0-2.6 1.7-4.5 3-6 .2 1.6 1 2.4 2 2.4V2Z"/><path d="M10 15h4l-1 7h-2Z"/>',
    bucket:'<path d="m4 9 3 12h10l3-12Zm2 0a6 6 0 1 1 12 0m-9 5h6"/>',
    lantern:'<path d="M9 6V5a3 3 0 0 1 6 0v1M7 6h10l2 3-2 10H7L5 9Zm-2 3h14m-9 10 1-10m3 10-1-10M7 22h10"/>',
    crystal:'<path d="m12 2 7 5 2 8-9 7-9-7 2-8Zm0 0 4 8-4 12-4-12Zm-7 5 3 3h8l3-3M3 15l5-5m8 0 5 5"/>',
    key:'<path d="M12 8a5 5 0 1 0-5 5l-4 4v4h4v-3h3v-3l3-3a5 5 0 0 0-1-4Z"/><circle cx="8" cy="8" r="1.4"/><path d="M17 3h4v4m-1 7v4m-2-2h4"/>',
    bolt:'<path d="m14 2-9 12h6l-1 8 9-12h-6Z"/>',
    shield:'<path d="m12 3 8 3v5c0 5-4 8-8 11-4-3-8-6-8-11V6Z"/>',
    bellows:'<path d="m3 5 3 1 9 4 4 1v3l-5 1-8 4-3 1m3-14-2 4 2 2-2 3 2 4m1-9 7 2-7 3m12-3h4"/>',
    hourglass:'<path d="M6 3h12M6 21h12M7 3c0 5 10 5 10 9s-10 4-10 9M17 3c0 5-10 5-10 9s10 4 10 9"/>'
  };
  const picture=id=>'<svg aria-hidden="true" viewBox="0 0 24 24" class="cart-glyph" fill="none" stroke="currentColor" stroke-width="1.6">'+shapes[id]+'</svg>';
  const cap=key=>'<kbd>'+key+'</kbd>';
  const combos={sequence:'연속 격파',shatter:'유령 해골 분쇄',tether:'올가미 당기기',ignition:'점화 폭발',quenchSteam:'증기 폭발',critical:'조명 치명타'};
  const boosts={defeat:'격파 · 가속!',dodge:'회피 · 가속!',jump:'도약 성공 · 가속!',
    rock:'바위 분쇄 · 가속!',ram:'통 돌진 · 가속!',shockwave:'망치 충격파 · 가속!',unlock:'봉인 해제 · 가속!'};
  const impacts={rock:'바위 충돌',pit:'끊어진 선로에 추락',monster:'고블린 공격에 맞음',
    ward:'유령 공격에 맞음',skeleton:'유령 해골 공격에 맞음',bolt:'마법탄 피격'};
  const guardText=guard=>guard?.pulse>.08?'이지스 · 방어 성공!':guard?.ready?'이지스 · 준비':guard?'이지스 · '+Math.ceil(guard.cooldown)+'초':'';
  const freezeText=freeze=>freeze?.active?'시간 정지 · '+Math.ceil(freeze.remaining)+'초':'';
  function bodyBadges(state){
    const parts=state.parts, freeze=state.timeFreeze;
    const charges=freeze?.charges.reduce((sum,n)=>sum+n,0)??0;
    if(!parts?.some(p=>p.parts.length||p.mutation)&&!charges&&!freeze?.active)return null;
    const clock=freeze?.active?'active':charges?'ready':null;
    const seconds=clock==='active'?Math.ceil(freeze.remaining):charges;
    const signature=[clock,seconds,...(parts??[]).map(p=>p.parts.join(',')+':'+p.mutation)].join('|');
    const total=window.HellBodyParts?.ORDER.length??5;
    const seats=[0,1].map(i=>{
      const p=parts?.[i]??{parts:[],mutation:null};
      return '<span class="cart-body-seat cart-p'+(i+1)+'" aria-label="'+(i+1)+'P 신체 '+p.parts.length+'/'+total+'">'+
        Array.from({length:total},(_,n)=>'<i'+(n<p.parts.length?' class="on"':'')+'></i>').join('')+
        (p.mutation?'<b class="cart-mutation">'+picture(p.mutation)+(window.HellBodyParts?.MUTATIONS[p.mutation]?.badge??'')+'</b>':'')+'</span>';
    });
    const badge=clock?'<span class="cart-freeze '+clock+'" aria-label="'+(clock==='active'?'시간 정지 '+seconds+'초 남음':'시간 정지 '+seconds+'회 준비')+'">'+
      picture('hourglass')+(clock==='active'?seconds+'s':'×'+seconds)+'</span>':'';
    return {signature,html:seats[0]+badge+seats[1]};
  }
  const comboText=cue=>cue?'협동 콤보 · '+combos[cue.kind]+'!':'';
  const profiles={
    rock:{icon:'lane',label:'함께 피하기'},
    pit:{icon:'gap',label:'함께 도약',keys:['SPACE','ENTER']},
    monster:{player:0},
    ward:{player:1},
    skeleton:{},
    bolt:{icon:'bolt',label:'마법탄 요격'},
  };
  const rideKeys=[['WASD','A','D','W','S','SPACE'],['방향키','←','→','↑','↓','ENTER']];
  const driveKeys=({x,y},i)=>[x&&rideKeys[i][x<0?1:2],y&&rideKeys[i][y<0?3:4]].filter(Boolean).join(' + ');
  function instructions(state){
    const [a,b]=state.cooperation?.directions??[{x:0,y:0},{x:0,y:0}];
    if(state.jumpCue?.ready)return {keys:rideKeys.map(keys=>keys[5]),held:[a.jump,b.jump],mode:'jump',
      label:!a.jump!==!b.jump?'짝 기다리는 중 · 함께 도약!':'지금 함께 도약!'};
    if(state.jumpTarget)return {keys:rideKeys.map(keys=>keys[5]),held:[true,true],mode:'linked',label:'함께 도약!'};
    const wait=a.x!==b.x||a.y!==b.y, aligned=!!((a.x&&a.x===b.x)||(a.y&&a.y===b.y));
    const braking=state.phase==='braking', alignedBrake=braking&&state.targetLane===state.brake.targetLane;
    if(braking&&state.brake.hold>=state.brake.required)return {keys:['S','↓'],mode:'linked',label:'정차 중 · 키를 놓아도 돼요'};
    if(!wait&&!braking&&state.jumpCue?.reserved)return {keys:rideKeys.map(keys=>keys[5]),held:[a.jump,b.jump],mode:'jump',
      label:a.jump!==b.jump?'짝 기다리는 중 · 도약 준비':'틈 접근 · 함께 도약 준비'};
    if(!wait&&!braking&&(state.team||state.enemyWindup||state.toolRequests?.some(Boolean))){
      const keys=state.tools.map((tool,i)=>state.team?(state.team.player===i?actionKey(tool,i):null):tool.request?tool.key:null);
      const label=state.team?.label??(state.enemyWindup?'공격 예고 · 표식에 맞춰 공격':'마법탄 요격');
      return {keys,label,mode:state.enemyWindup?'danger':'ride'};
    }
    const keys=[a,b].map((dir,i)=>driveKeys(dir,i)||
      (alignedBrake?rideKeys[i][4]:braking?i?'←/→':'A/D':rideKeys[i][0]));
    const held=[a,b].map(({x,y})=>!!(x||y));
    return {keys,held,mode:wait?'wait':aligned?'linked':'ride',
      label:wait?(held.every(Boolean)?'방향 맞추기':'짝 기다리는 중'):braking?
        alignedBrake?'둘 다 감속 키 유지':'같은 방향으로 화살표 선로에 맞추기':
        aligned?'함께 조작 중':'같은 방향 키를 함께 누르세요'};
  }
  // In the witch's short run the cart is already moving. Give the two
  // riders the same, specific lane instead of echoing their previous input.
  function trialGuide(v){
    const dirs=v.cooperation?.directions??[];
    const steering=(x,y=0)=>[0,1].map(i=>({key:driveKeys({x,y},i)}));
    const actions=(wait=false)=>[0,1].map(i=>({key:rideKeys[i][5],hold:!wait,wait,held:dirs[i]?.jump}));
    if(v.reset>0)return {label:v.flash>0?'다음 선로':'다시 출발!',prompts:actions(true)};
    if(v.jumpTarget)return {label:'도약!',prompts:actions(true)};
    if(v.jumpCue?.ready||v.jumpCue?.reserved)return {label:'함께 도약!',prompts:actions()};
    const next=v.next;
    if(next?.type==='rock'&&next.lanes.includes(v.targetLane)){
      const direction=v.targetLane===0?1:v.targetLane===2?-1:v.brake.targetLane===2?1:-1;
      return {label:'함께 피하기',prompts:steering(direction)};
    }
    if(v.phase==='braking'){
      if(v.brake.hold>=v.brake.required)return {label:'정차 중',prompts:[]};
      const side=Math.sign(v.brake.targetLane-v.targetLane);
      return {label:side?'화살표 선로로':'함께 감속',prompts:steering(side,1)};
    }
    if(v.tools?.some(t=>t.request)){
      return {label:v.team?.label??'앞을 뚫어!',prompts:v.tools.map((tool,i)=>{
        const idle=!tool.request;
        return {key:idle?rideKeys[i][5]:tool.key,wait:idle,hold:tool.request==='hold',
          release:tool.request==='letGo',mash:tool.request==='tap'};
      })};
    }
    return {label:'함께 가속',prompts:steering(0,-1)};
  }
  const rideLabels={boarding:'탑승',rails:'폭주',ambush:'몬스터 습격',braking:'정차',
    resolving:'도착',won:'도착',lost:'운행 종료'};
  const finished=h=>['hit','broken','passed'].includes(h.status);
  const actionKey=(tool,i)=>window.HellFormTools.key(i,tool.request==='letGo'?'letGo':tool.input);
  function guideStyle([x,y],player,width,lesson){
    const size=lesson?Math.max(20,Math.min(30,width*.025)):Math.max(17,Math.min(23,width*.021));
    return {left:player?x*100+'%':'auto',right:player?'auto':(1-x)*100+'%',top:y*100+'%',fontSize:size+'px'};
  }
  function guide(){
    const seen=new Set();
    let cue=null;
    return {
      get current(){return cue;},
      // First-half first encounters slow time briefly as a lesson; every later hazard gets a compact badge at full speed.
      advance(state,wall){
        if(state.result||!['rails','ambush'].includes(state.phase)){cue=null;return 1;}
        const eligible=h=>h.warning&&!finished(h)&&(h.type==='rock'?h.ahead<=21&&h.lanes.includes(state.targetLane):
          h.type==='pit'?state.jumpCue?.id===h.id&&state.jumpCue.edge<=12&&!state.jumpTarget:
          h.dual?h.armed&&!state.jumpCue?.reserved&&!state.jumpTarget:
          h.armed&&state.toolRequests[profiles[h.type]?.player??1]);
        if(cue&&!state.hazards.some(h=>h.id===cue.hazardId&&eligible(h)))cue=null;
        if(!cue){
          const teaching=state.distance<state.length/2;
          const candidates=state.hazards.filter(h=>profiles[h.type]&&eligible(h));
          const hazard=(teaching&&candidates.find(h=>!seen.has(h.type)))||candidates[0];
          if(!hazard)return 1;
          const kind=hazard.type, profile=profiles[kind], lesson=teaching&&!seen.has(kind);
          const direction=kind==='rock'?window.HellRunawayCart.laneAroundRock(hazard,state.targetLane)-state.targetLane:0;
          const keys=kind==='rock'?rideKeys.map(set=>set[direction<0?1:2]):profile.keys;
          cue={...profile,kind,keys,elapsed:0,hazardId:hazard.id,lesson};
          if(lesson)seen.add(kind);
        }
        if(cue.kind==='rock'&&window.HellCartCrossfire.breaksRock(state.formIds[0]))cue.breakKey=actionKey(state.tools[0],0);
        else if(cue.kind!=='rock'&&cue.kind!=='pit'){
          const h=state.hazards.find(h=>h.id===cue.hazardId);
          const player=h.dual?h.sequence[h.seqIndex]:cue.player??1;
          cue.keys=state.tools.map((tool,i)=>i===player?actionKey(tool,i):null);
          cue.icon=state.formIds[player];
          cue.label=(h.dual?`${h.seqIndex+1}/${h.sequence.length} · `:'')+state.actionLabels[player];
        }
        cue.elapsed+=wall;
        if(state.distance>=state.length/2)cue.lesson=false;
        if(!cue.lesson)return 1;
        const duration=cue.kind==='pit'?2.5:1.85;
        const ease=t=>{const x=Math.max(0,Math.min(1,t));return x*x*(3-2*x);};
        const ramp=ease(cue.elapsed/.20)*ease((duration-cue.elapsed)/.36);
        return 1-ramp*.34;
      }
    };
  }
  function mount(room){
    const dash=document.createElement('div');
    dash.className='cart-dashboard';
    dash.innerHTML='<div class="cart-vitals"><b class="cart-ride"></b><span class="cart-clock" role="timer">'+picture('timer')+
      '<span>남은 시간</span><b>0:00</b></span><span class="cart-hull" role="img"></span></div>'+
      '<div class="cart-journey" role="progressbar" aria-label="출발역에서 도착역까지 주행 거리" aria-valuemin="0" aria-valuemax="100"><i></i></div>'+
      '<div class="cart-body" hidden></div><div class="cart-feedback" role="status"></div>';
    const hints=rideKeys.map((_,i)=>{
      const hint=document.createElement('div');
      hint.className='cart-lesson cart-p'+(i+1);
      hint.hidden=true;
      hint.setAttribute('role','status');
      return hint;
    });
    const stage=room.querySelector('.demo-stage');
    stage.append(...hints);
    room.append(dash);
    const clock=dash.querySelector('.cart-clock b'), rideLabel=dash.querySelector('.cart-ride');
    const hull=dash.querySelector('.cart-hull'),meter=dash.querySelector('.cart-journey'),route=meter.firstElementChild;
    const feedback=dash.querySelector('.cart-feedback'), bodyRow=dash.querySelector('.cart-body');
    let previousHp=null;
    return {
      clear(){dash.hidden=true;hints.forEach(hint=>{hint.hidden=true;});},
      draw(state,lesson,phase,positions){
        const live=phase==='play',ride=state.phase;
        dash.hidden=!live&&phase!=='upgrade';
        if(room.dataset.ride!==ride)room.dataset.ride=ride;
        const lap=state.needed>1?Math.min(state.complete+1,state.needed)+'/'+state.needed+' ':'';
        const label=state.result==='lose'?'운행 종료':lap+(rideLabels[ride]??'');
        if(rideLabel.textContent!==label)rideLabel.textContent=label;
        const sec=Math.max(0,Math.ceil(state.timeLeft));
        const time=Math.floor(sec/60)+':'+String(sec%60).padStart(2,'0');
        if(clock.textContent!==time)clock.textContent=time;
        dash.classList.toggle('low',sec<=10);
        if(previousHp!==state.hp){
          const loss=previousHp===null?0:Math.max(0,previousHp-state.hp);
          hull.classList.toggle('critical',state.hp<=1);
          hull.innerHTML=picture('cart')+Array.from({length:state.maxHp},(_,i)=>
            '<i'+(i>=state.hp?(i<state.hp+loss?' class="empty lost"':' class="empty"'):'')+'></i>').join('')+
            '<b class="cart-hp-loss" aria-hidden="true">'+(loss?'−'+loss:'')+'</b>';
          hull.setAttribute('aria-label','광차 체력 '+state.hp+' / '+state.maxHp);
          previousHp=state.hp;
        }
        const hit=live&&state.events.findLast(event=>event.type==='hit'&&state.elapsed-event.at<1.25);
        const cue=live&&state.boostCue?.kind;
        const guardMessage=live&&state.shieldGuard?.pulse>.08?guardText(state.shieldGuard):'';
        const bodyMessage=live?freezeText(state.timeFreeze):'';
        dash.classList.toggle('frozen',live&&!!state.timeFreeze?.active);
        const badges=bodyBadges(state);
        bodyRow.hidden=!badges;
        if(badges&&bodyRow.dataset.signature!==badges.signature){
          bodyRow.dataset.signature=badges.signature;
          bodyRow.innerHTML=badges.html;
        }
        const message=hit?(impacts[hit.hazard]??'정차 실패')+' · 체력 −1':
          bodyMessage||guardMessage||comboText(live&&state.comboCue)||(cue&&boosts[cue])||'';
        if(feedback.textContent!==message)feedback.textContent=message;
        dash.classList.toggle('damaged',live&&state.hit>.03);
        feedback.classList.toggle('danger',Boolean(hit));
        const fraction=Math.min(1,state.distance/state.length),percent=Math.floor(fraction*100);
        route.style.transform='scaleX('+fraction+')';
        if(meter.getAttribute('aria-valuenow')!==String(percent))meter.setAttribute('aria-valuenow',String(percent));
        if(live&&ride==='braking'&&state.brake.hold<state.brake.required){
          const dir=Math.sign(state.brake.targetLane-state.targetLane);
          lesson={icon:'brake',label:dir?'화살표 선로로':'함께 눌러 정차',keys:rideKeys.map(keys=>keys[dir<0?1:dir>0?2:4])};
        }
        hints.forEach((hint,i)=>{
          const keyboard=lesson?.keys[i], position=positions?.[i];
          hint.hidden=!live||!position||!keyboard;
          if(hint.hidden)return;
          hint.classList.toggle('cart-cue',!lesson.lesson);
          const cue=window.HellTouchControls?.cue, key=cue?.(keyboard)??keyboard;
          const breakCode=i===0?lesson?.breakKey:null, breakKey=breakCode&&(cue?.(breakCode)??breakCode);
          Object.assign(hint.style,guideStyle(position,i,stage.clientWidth,lesson.lesson));
          const signature=[lesson.icon,lesson.label,key,breakKey].join('|');
          if(hint.dataset.cue!==signature){
            hint.dataset.cue=signature;
            hint.setAttribute('aria-label',(i+1)+'P '+key+' · '+lesson.label+(breakKey?' / '+breakKey+' · 가까이서 혼자 분쇄':''));
            hint.innerHTML=picture(lesson.icon)+cap(key)+(breakKey?'<small>또는 '+cap(breakKey)+'</small>':'');
          }
        });
      }
    };
  }
  const formSounds={sword:'formSword',wand:'formWand',pickaxe:'formPickaxe',rope:'formRope',torch:'formTorch',bucket:'formBucket',
    shield:'formShield',barrel:'formBarrel',bellows:'formBellows',magnet:'formMagnet',drum:'formDrum',pan:'formPan',umbrella:'formUmbrella'};
  function sound(view,last,play){
    const events=view.events??[];
    const newest=events.at(-1)?.serial??0;
    if(last===null)return newest;
    const names={switch:'cartSwitch',land:'cartLand',jump:'cartJump',shot:'cartBolt',teamHit:'cartShield',break:'cartBreak',hit:'cartHit',
      intercept:'cartParry',dodge:'cartParry',hostileShot:'cartHostileShot',windup:'cartHostileShot',
      ambush:'cartAmbush',braking:'cartBrake',rails:'cartDepart',
      rockBreak:'rockBreak',shieldBlock:'shieldBlock',coopCombo:'coopCombo',quenchSteam:'quenchSteam',grapple:'formRope',
      timeFreeze:'spell',snare:'formRope',shockwave:'rockBreak',
      formHammer:'formHammer',formLantern:'formLantern',formCrystal:'formCrystal',formKey:'formKey',prismBounce:'prismBounce',lanternBeam:'lanternBeam'};
    for(const e of events){
      if(e.serial<=last)continue;
      const action=e.type==='swing'||e.type==='shot';
      if(action&&window.HellCartCrossfire.formEvents[e.form])continue;
      const effect=(action&&formSounds[e.form])||(e.type==='swing'?(e.player===0?'cartSwing':'cartBolt'):names[e.type]);
      if(effect)play?.(effect);
    }
    return newest;
  }
  window.HellCartHUD=Object.freeze({mount,guide,guideStyle,sound,shapes,guardText,comboText,instructions,trialGuide,bodyBadges});
})();
