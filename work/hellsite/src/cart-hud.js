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
    shield:'<path d="m12 3 8 3v5c0 5-4 8-8 11-4-3-8-6-8-11V6Z"/>'
  };
  const picture=id=>'<svg aria-hidden="true" viewBox="0 0 24 24" class="cart-glyph" fill="none" stroke="currentColor" stroke-width="1.6">'+shapes[id]+'</svg>';
  const heart='<svg viewBox="0 0 24 24" aria-hidden="true"><use href="#ic-heart"/></svg>';
  const cap=key=>'<kbd>'+key+'</kbd>';
  const combos={shatter:'유령 해골 분쇄',tether:'올가미 당기기',ignition:'점화 폭발',quenchSteam:'증기 폭발',critical:'조명 치명타'};
  const boosts={defeat:'격파 · 가속!',dodge:'회피 · 가속!',jump:'도약 성공 · 가속!',
    rock:'바위 분쇄 · 가속!',ram:'통 돌진 · 가속!',shockwave:'망치 충격파 · 가속!',unlock:'봉인 해제 · 가속!'};
  const impacts={rock:'바위 충돌',pit:'끊어진 선로에 추락',monster:'고블린 공격에 맞음',
    ward:'유령 공격에 맞음',skeleton:'유령 해골 공격에 맞음',bolt:'마법탄 피격'};
  const guardText=guard=>guard?.pulse>.08?'이지스 · 방어 성공!':guard?.ready?'이지스 · 준비':guard?'이지스 · '+Math.ceil(guard.cooldown)+'초':'';
  const comboText=cue=>cue?'협동 콤보 · '+combos[cue.kind]+'!':'';
  const profiles={
    rock:{icon:'lane',label:'함께 피하기'},
    pit:{icon:'gap',label:'함께 도약',keys:['SPACE','ENTER']},
    monster:{icon:'sword',label:'어느 쪽이든 공격'},
    ward:{icon:'ghost',label:'어느 쪽이든 공격'},
    skeleton:{icon:'skeleton',label:'유령 해골 · 두 사람 모두 공격'},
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
      const keys=state.tools.map((tool,i)=>tool.request?tool.key:rideKeys[i][5]);
      const label=state.team?state.team.label.replace('SPACE + ENTER · ',''):state.enemyWindup?'공격 예고 · 공격하거나 피하기':'각자 공격 · 어느 쪽이든 격파';
      return {keys,held:state.team?.strikes,label,mode:state.enemyWindup?'danger':'ride'};
    }
    const keys=[a,b].map((dir,i)=>driveKeys(dir,i)||
      (alignedBrake?rideKeys[i][4]:braking?i?'←/→':'A/D':rideKeys[i][0]));
    const held=[a,b].map(({x,y})=>!!(x||y));
    return {keys,held,mode:wait?'wait':aligned?'linked':'ride',
      label:wait?(held.every(Boolean)?'방향 맞추기':'짝 기다리는 중'):braking?
        alignedBrake?(state.brake.buffered?'둘 다 감속 키를 눌러 정차 마무리':'둘 다 감속 키 유지'):'같은 방향으로 화살표 선로에 맞추기':
        aligned?'함께 조작 중':'같은 방향 키를 함께 누르세요'};
  }
  const rideLabels={boarding:'탑승',rails:'폭주',ambush:'몬스터 습격',braking:'정차',
    resolving:'도착',won:'도착',lost:'운행 종료'};
  const finished=h=>['hit','broken','passed'].includes(h.status);
  const actionKey=(tool,i)=>window.HellFormTools.key(i,tool.request==='letGo'?'letGo':tool.input);
  function guide(){
    const seen=new Set();
    let cue=null;
    return {
      get current(){return cue;},
      advance(state,wall){
        if(state.result||state.distance>=state.length/2||!['rails','ambush'].includes(state.phase)){cue=null;return 1;}
        const eligible=h=>h.warning&&!finished(h)&&(h.type==='rock'?h.ahead<=21&&h.lanes.includes(state.targetLane):
          h.type==='pit'?state.jumpCue?.id===h.id&&state.jumpCue.edge<=12&&!state.jumpTarget:
          h.dual?h.armed&&!state.jumpCue?.reserved&&!state.jumpTarget:
          h.armed&&state.toolRequests.some(Boolean));
        if(cue&&!state.hazards.some(h=>h.id===cue.hazardId&&eligible(h)))cue=null;
        if(!cue){
          const hazard=state.hazards.find(h=>profiles[h.type]&&!seen.has(h.type)&&eligible(h));
          if(!hazard)return 1;
          const kind=hazard.type, profile=profiles[kind];
          const direction=kind==='rock'?window.HellRunawayCart.laneAroundRock(hazard,state.targetLane)-state.targetLane:0;
          const keys=kind==='rock'?rideKeys.map(set=>set[direction<0?1:2]):profile.keys;
          cue={...profile,kind,keys,elapsed:0,hazardId:hazard.id};
          seen.add(kind);
        }
        if(cue.kind==='rock'&&window.HellCartCrossfire.breaksRock(state.formIds[0]))cue.breakKey=actionKey(state.tools[0],0);
        else if(cue.kind==='skeleton')cue.keys=state.tools.map(actionKey);
        else if(cue.kind!=='rock'&&cue.kind!=='pit')cue.keys=state.tools.map(tool=>tool.request?tool.key:null);
        cue.elapsed+=wall;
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
      '<span>남은 시간</span><b>0:00</b></span><span class="cart-hearts" role="img"></span></div>'+
      '<div class="cart-journey" role="progressbar" aria-label="출발역에서 도착역까지 주행 거리" aria-valuemin="0" aria-valuemax="100"><i></i></div>'+
      '<div class="cart-feedback" role="status"></div>';
    const hints=rideKeys.map((_,i)=>{
      const hint=document.createElement('div');
      hint.className='cart-lesson cart-p'+(i+1);
      hint.hidden=true;
      hint.setAttribute('role','status');
      return hint;
    });
    room.querySelector('.demo-stage').append(...hints);
    room.append(dash);
    const clock=dash.querySelector('.cart-clock b'), rideLabel=dash.querySelector('.cart-ride');
    const hearts=dash.querySelector('.cart-hearts'),meter=dash.querySelector('.cart-journey'),route=meter.firstElementChild;
    const feedback=dash.querySelector('.cart-feedback');
    let previousHp=null,previousRide='';
    return {
      clear(){dash.hidden=true;hints.forEach(hint=>{hint.hidden=true;});},
      draw(state,lesson,phase,positions){
        const live=phase==='play',ride=state.phase;
        dash.hidden=!live&&phase!=='upgrade';
        if(ride!==previousRide){
          room.dataset.ride=ride;previousRide=ride;
          rideLabel.textContent=state.result==='lose'?'운행 종료':rideLabels[ride]??'';
        }
        const sec=Math.max(0,Math.ceil(state.timeLeft));
        const time=Math.floor(sec/60)+':'+String(sec%60).padStart(2,'0');
        if(clock.textContent!==time)clock.textContent=time;
        dash.classList.toggle('low',sec<=10);
        if(previousHp!==state.hp){
          const loss=previousHp===null?0:Math.max(0,previousHp-state.hp);
          hearts.innerHTML=Array.from({length:state.maxHp},(_,i)=>
            '<i'+(i>=state.hp?(i<state.hp+loss?' class="empty lost"':' class="empty"'):'')+'>'+heart+'</i>').join('')+
            '<b class="cart-hp-loss" aria-hidden="true">'+(loss?'−'+loss:'')+'</b>';
          hearts.setAttribute('aria-label','공유 체력 '+state.hp+' / '+state.maxHp);
          previousHp=state.hp;
        }
        const hit=live&&state.events.findLast(event=>event.type==='hit'&&state.elapsed-event.at<1.25);
        const cue=live&&state.boostCue?.kind;
        const guardMessage=live&&state.shieldGuard?.pulse>.08?guardText(state.shieldGuard):'';
        const message=hit?(impacts[hit.hazard]??'정차 실패')+' · 체력 −1':
          guardMessage||comboText(live&&state.comboCue)||(cue&&boosts[cue])||
          (live&&state.reason==='overrun'?'정차 실패':'');
        if(feedback.textContent!==message)feedback.textContent=message;
        dash.classList.toggle('damaged',live&&state.hit>.03);
        feedback.classList.toggle('danger',Boolean(hit));
        const fraction=state.progress,percent=Math.floor(fraction*100);
        route.style.transform='scaleX('+fraction+')';
        if(meter.getAttribute('aria-valuenow')!==String(percent))meter.setAttribute('aria-valuenow',String(percent));
        hints.forEach((hint,i)=>{
          const keyboard=lesson?.keys[i], position=positions?.[i];
          hint.hidden=!live||state.distance>=state.length/2||!position||!keyboard||Boolean(hit);
          if(hint.hidden)return;
          const cue=window.HellTouchControls?.cue, key=cue?.(keyboard)??keyboard;
          const breakCode=i===0?lesson?.breakKey:null, breakKey=breakCode&&(cue?.(breakCode)??breakCode);
          const [x,y]=position;
          hint.style.left=x*100+'%';hint.style.top=y*100+'%';
          const signature=[lesson.kind,key,breakKey].join('|');
          if(hint.dataset.cue!==signature){
            hint.dataset.cue=signature;
            hint.setAttribute('aria-label',(i+1)+'P '+key+' · '+lesson.label+(breakKey?' / '+breakKey+' · 가까이서 혼자 분쇄':''));
            hint.innerHTML=picture(lesson.icon)+cap(key)+(breakKey?' / '+cap(breakKey):'');
          }
        });
      }
    };
  }
  const formSounds={sword:'formSword',wand:'formWand',pickaxe:'formPickaxe',rope:'formRope',torch:'formTorch',bucket:'formBucket',
    shield:'formShield',barrel:'formBarrel'};
  function sound(view,last,play){
    const events=view.events??[];
    const newest=events.at(-1)?.serial??0;
    if(last===null)return newest;
    const names={switch:'cartSwitch',land:'cartLand',jump:'cartJump',shot:'cartBolt',teamHit:'cartShield',break:'cartBreak',hit:'cartHit',
      intercept:'cartParry',dodge:'cartParry',hostileShot:'cartHostileShot',windup:'cartHostileShot',
      ambush:'cartAmbush',braking:'cartBrake',rails:'cartDepart',
      rockBreak:'rockBreak',shieldBlock:'shieldBlock',coopCombo:'coopCombo',quenchSteam:'quenchSteam',grapple:'formRope',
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
  window.HellCartHUD=Object.freeze({mount,guide,sound,shapes,guardText,comboText,instructions});
})();
