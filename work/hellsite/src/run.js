(() => {
  'use strict';
  const plate = (id,alt='') => '<canvas class="hr-theatre" data-stage="'+id+'" aria-label="'+alt+'"></canvas>';
  const scenes={merchant:'merchant',oracle:'oracle',gambler:'gambler',doors:'gate',throne:'throne',dawn:'victory'};
  const image = (id, cls='', alt='') => scenes[id]?plate(scenes[id],alt):'<img class="' + cls + '" alt="' + alt + '" src="' + window.Hell3D.icon(id) + '" draggable="false">';
  const host = () => document.getElementById('runView');
  const app = () => window.HellApp || {};
  const snd = id => app().sound?.(id);
  const bestKey = 'hell-duet.arcade1.best.v2';
  const inventory = {
    lens:{id:'lens',name:'도깨비 돋보기',icon:'lens',desc:'[1] 3초간 시간을 멈추고 표적과 힌트를 보여 줘요. 보스전에서도 쓸 수 있어요.',consumable:true,price:3},
    frost:{id:'frost',name:'서리 모래시계',icon:'frost',desc:'[2] 4초간 적, 장치, 타이머가 느려져요. 보스전에서도 쓸 수 있어요.',consumable:true,price:4},
    spool:{id:'spool',name:'기억 태엽',icon:'gear',desc:'일반 관문에서 시간이 다 되면 마지막 체크포인트로 한 번 돌아가요.',consumable:true,price:6},
    wick:{id:'wick',name:'서리 심지',icon:'wick',desc:'모래시계 1개를 받아요. 사용한 판에서 일반 관문을 깨면 1개를 되찾아요.',price:8},
    echo:{id:'echo',name:'잔향 손잡이',icon:'sword',desc:'SPACE를 짧게 누르면 검이 한 번 더 행동해요.',price:7},
    ticket:{id:'ticket',name:'거울 극장 입장권',icon:'mirror',desc:'예시를 본 뒤 한 번 직접 연습해요. 실전에서는 표적이 바뀌어요.',consumable:true,price:3},
    ward:{id:'ward',name:'부엉이 깃털',icon:'feather',desc:'보스전에서 반격을 놓치면 부엉이가 탄을 한 번 되찾아 줘요.',price:5}
  };
  let run, phase='idle', age=0, paused=false, random=Math.random, mini, current, ctx, clock=0;
  let shop, incident, choice, messageNext, cleared, payout, testPass=false;
  let bookmark=null,practiceStart=null,echoWait=0,swordHold=0,echoArmed=false,effectTime=0;
  let lesson,paintIn=0,signal,openingPress=[false,false];
  let cursorResize=null, freezeTime=0, frostTime=0, cueNodes=[];
  let milestone=0, beatUntil=0;
  const getCues=()=>mini.cues?.()||[current.sword,current.wand];
  function updateCues(cues=getCues(),keys){
    if(!cueNodes.length)cueNodes=[...document.querySelectorAll('.player-ctl .live-cue')];
    cueNodes.forEach((el,i)=>{
      const cue=window.HellCue.read(cues[i]||'');
      const shown=keys?.[i]??(cue.active?cue.keys.join(' '):'');
      if(el.textContent!==cue.label)el.textContent=cue.label;
      if(shown && el.dataset.keys!==shown)el.dataset.keys=shown;
      else if(!shown && el.dataset.keys)delete el.dataset.keys;
    });
  }
  function announceMilestone(outcome){
    const step=mini.milestone?.();
    const goal=host().querySelector('.hr-objective');
    if(!goal || step===undefined)return;
    const beat=goal.querySelector('.hr-goal-beat');
    if(step>milestone){
      milestone=step;
      const label=window.HellGoals[current.id][1][step-1];
      goal.querySelectorAll('.hr-goal-steps i').forEach((mark,index)=>mark.classList.toggle('done',index<step));
      beat.textContent=label||'';
      beatUntil=age+.86;
      goal.classList.remove('hr-new-step');
      void goal.offsetWidth;
      goal.classList.add('hr-new-step');
      if(!outcome)snd('go');
    }else if(beat.textContent && age>=beatUntil)beat.textContent='';
  }
  function quickMarkup(){
    return '<div class="quick-items" aria-label="공동 소모품">'+[['lens','1','돋보기'],['frost','2','모래시계']].map(([id,key,label])=>'<button type="button" data-quick="'+id+'" title="'+inventory[id].desc+'"><kbd>'+key+'</kbd> '+label+' <b></b></button>').join('')+'</div><div class="lens-reading" role="status" hidden><small>도깨비 돋보기 · 시간 정지</small><p></p></div>';
  }
  function offersEmergencyFrost(){
    return boss()&&!run.emergencyUsed&&!run.boosters.some(item=>item.id==='frost');
  }
  function refreshQuick(){
    host().querySelectorAll('[data-quick]').forEach(b=>{
      const id=b.dataset.quick,count=run.boosters.filter(item=>item.id===id).length;
      const offer=id==='frost'&&offersEmergencyFrost();
      b.hidden=!count&&!offer;
      b.querySelector('b').textContent=offer?(run.emergencyArmed>0?'다시 눌러 결제 · 7G':'7G'):'×'+count;
      b.title=offer?'2초 안에 두 번 누르면 7G로 발동. 원정당 한 번.':inventory[id].desc+(!boss()&&run.cleanEligible?' 쓰면 도구 없이 돌파할 때 받는 2G 보너스는 없어요.':'');
      b.disabled=(offer?run.coins<7:!count)||freezeTime>0||frostTime>0||phase!=='play'||!!mini.settled?.();
    });
  }
  function useItem(id){
    if(phase!=='play'||paused||freezeTime>0||frostTime>0||mini.settled?.()||!['lens','frost'].includes(id))return;
    if(id==='frost'&&offersEmergencyFrost()){
      if(run.coins<7)return;
      if(!run.emergencyArmed){run.emergencyArmed=2;refreshQuick();return;}
      run.emergencyArmed=0;run.emergencyUsed=true;run.coins-=7;publish();
    }else if(!consume(id))return;
    run.emergencyArmed=0;
    if(id==='lens'){
      freezeTime=3;const note=host().querySelector('.lens-reading');note.hidden=false;
      note.querySelector('p').textContent=mini.hint();
    }else{if(!boss())run.spentFrost=true;frostTime=4;host().querySelector('.hr-field').classList.add('frost-active');pulse('모래시계 발동!',1.6);}
    snd('flip');refreshQuick();
  }
  function best() { try{return Number(localStorage.getItem(bestKey))||0;}catch{return 0;} }
  function remember() { if(!run.assisted)try{localStorage.setItem(bestKey,String(Math.max(best(),run.score)));}catch{} }
  function preview(){
    return {stage:1,phase:'title',boss:false,hp:3,maxHp:3,coins:4,cleared:0,score:0,
      mult:1,combo:0,best:best(),relics:[],boosters:[],seed:'',lastGain:null};
  }
  function inspect() {
    if(!run)return {...preview(),phase};
    if(run.minigame)return {...preview(),phase,route:[run.route[0].id],qa:run.qa,seed:run.roomSeed,
      remaining:clock,stats:{duration:current.duration,elapsed:current.duration-clock,progress:mini.progress()}};
    return {stage:run.stage,phase,boss:run.stage===4,hp:run.hp,maxHp:run.maxHp,coins:run.coins,cleared:run.cleared,
      score:run.score,mult:run.mult,combo:run.combo,best:best(),relics:[...run.relics],boosters:[...run.boosters],
      activeBoosters:[...run.activeBoosters],seed:run.seed,lastGain:run.lastGain,assisted:run.assisted,
      nextStop:run.stage<=2?(run.visits[run.stage-1]==='shop'?'상점':'길목 이벤트'):run.stage===3?'마녀의 달빛 왕좌':'최종전',route:run.route.map(g=>g.id),contract:run.wagerStage?'샛문 판돈 3G':'',cleanBonusEligible:!boss()&&run.cleanEligible};
  }
  function publish(){app().hud?.(inspect());}
  function enter(p){
    cursorResize?.disconnect();phase=p;age=0;
    const field=host().querySelector('.hr-field');if(field)field.dataset.phase=p;
    const active=p==='play'||p==='practice';
    document.body.classList.toggle('in-room',active||p==='demo');
    if(active){updateCues();refreshQuick();}
  }
  function shuffle(items) {
    const a=[...items];
    for(let i=a.length-1;i>0;i--){const j=Math.floor(random()*(i+1));[a[i],a[j]]=[a[j],a[i]];}
    return a;
  }
  function chapterRoute(){
    const rooms=shuffle(window.HellMinis.games);
    const route=[],used=new Set();
    for(const room of rooms){
      if(used.has(room.layout))continue;
      route.push(room);used.add(room.layout);
      if(route.length===3)break;
    }
    return route;
  }
  function start(){
    const seed=Math.floor(Math.random()*0xffffffff)>>>0;
    let word=seed||1;
    random=()=>{word^=word<<13;word^=word>>>17;word^=word<<5;return (word>>>0)/4294967296;};
    run={stage:1,hp:3,maxHp:3,cleared:0,coins:4,score:0,combo:0,mult:1,relics:[],boosters:[inventory.lens],activeBoosters:[],
      seed:seed.toString(16).slice(-5).padStart(5,'0').toUpperCase(),route:chapterRoute(),
      visits:shuffle(['shop','event']),cleanEligible:true,spentFrost:false,wagerStage:0,emergencyArmed:0,emergencyUsed:false,lastGain:null,strikes:[false,false],fails:0,assisted:false};
    paused=false;begin();
  }
  function startMinigame(id,{qa=false,seed=Math.floor(Math.random()*0x100000000)>>>0}={}){
    const game=window.HellMinis.games.find(room=>room.id===id);
    if(!game)return;
    run={minigame:true,qa,stage:1,route:[game],roomSeed:seed,mods:{},boosters:[],relics:[]};
    paused=false;room();
  }
  function acquire(item){
    if(item.consumable)run.boosters.push(item);
    else if(!run.relics.some(r=>r.id===item.id)){
      run.relics.push(item);
      if(item.id==='wick')run.boosters.push(inventory.frost);
    }
  }
  function begin(){
    run.cleanEligible=true;run.spentFrost=false;
    run.roomSeed=Math.floor(random()*0x100000000)>>>0;
    run.mods={ward:run.relics.some(item=>item.id==='ward'),onWardUsed(){
      run.mods.ward=false;run.relics=run.relics.filter(item=>item.id!=='ward');publish();
    }};
    if(boss())snd('boss');
    room();
  }
  const boss=()=>run.stage===4;
  const digits=n=>String(n).padStart(2,'0');
  function paintLesson(dt=0){
    lesson.tick(dt);
    if(lesson.done){if(run.minigame)room();else finishDemo('튜토리얼 종료');return;}
    paintIn-=dt;if(dt&&paintIn>0)return;
    paintIn=1/30;lesson.draw(ctx);updateCues(lesson.cues(),lesson.keys());
  }
  function announce(text,tone){
    if(signal.textContent===text)return;
    signal.textContent=text;signal.hidden=!text;if(tone)snd(tone);
  }
  function finishDemo(message){
    enter('demoEnd');announce(message);publish();
  }
  function startLesson(){
    if(phase!=='gateIntro'||paused)return;
    host().querySelector('.gate-intro').remove();
    enter('demo');paintLesson();
    if(run.minigame){
      host().querySelector('.hr-example-tools').hidden=false;
      host().querySelector('.hr-roomtag b').textContent='예시';
      snd('flip');
    }else announce('튜토리얼','flip');
    publish();
  }
  function startSelected(){
    if(phase!=='gateIntro'||paused)return;
    host().querySelector('.gate-intro').remove();
    countdown();
  }
  function room(){
    if(boss()){mini=window.HellFusionBoss.create(run.route,{...run.mods,seed:run.roomSeed});current=mini;}
    else{current=run.route[run.stage-1];mini=window.HellMinis.create(current.id,{mods:run.mods,seed:run.roomSeed});}
    freezeTime=0;frostTime=0;clock=current.duration;testPass=false;bookmark=null;practiceStart=null;effectTime=0;
    openingPress=[false,false];milestone=0;beatUntil=0;
    echoWait=0;echoArmed=false;swordHold=0;enter('gateIntro');
    lesson=run.qa?null:boss()?window.HellFusionBoss.preview(run.route):window.HellLessons.create(current.id,mini);
    paintIn=0;
    const gates='<div class="hr-gates">'+plate('portal','관문의 양쪽 문짝')+'</div>';
    const canPractice=!boss()&&run.boosters.some(item=>item.id==='ticket');
    const goal=window.HellGoals[current.id];
    const objective=goal?'<div class="hr-objective"><span class="hr-goal-copy">'+goal[0]+'</span><span class="hr-goal-steps" aria-hidden="true">'+goal[1].map(()=>'<i></i>').join('')+'</span><span class="hr-goal-beat" role="status"></span></div>':'';
    host().innerHTML='<section class="hr-room '+(boss()?'hr-boss':run.minigame?'hr-standalone':'')+'"><div class="hr-field" data-phase="gateIntro"><canvas class="hr-gamecanvas" width="960" height="540" aria-label="'+current.name+'"></canvas>'+
      '<div class="hr-tophud"><div class="hr-roomtag"><b>튜토리얼</b><strong>'+current.name+'</strong></div>'+objective+'<div class="hr-timer"><small>남은 시간</small><b></b></div></div>'+
      (run.minigame?'<div class="hr-example-tools" hidden><button type="button">준비로 돌아가기</button></div>':'')+
      (canPractice?'<button type="button" class="hr-rehearse">W / ↑　직접 연습</button>':'')+
      '<div class="hr-meter"><i></i></div>'+gates+'<div class="gate-signal" role="status" aria-live="polite" aria-atomic="true" hidden></div>'+
      (run.minigame?'':quickMarkup())+'<div class="hr-feedback"></div><div class="hr-effect" role="status" hidden></div></div></section>';
    signal=host().querySelector('.gate-signal');
    const endExample=host().querySelector('.hr-example-tools button');
    if(endExample)endExample.onclick=()=>{if(phase==='demo'&&!paused)room();};
    const practiceButton=host().querySelector('.hr-rehearse');
    if(practiceButton)practiceButton.onclick=()=>{if(phase==='demo'&&!paused)rehearsal();};
    host().querySelectorAll('[data-quick]').forEach(b=>b.onclick=()=>useItem(b.dataset.quick));refreshQuick();
    ctx=host().querySelector('.hr-gamecanvas').getContext('2d');
    if(run.qa){
      host().querySelector('.hr-roomtag b').textContent='QA';
      enter('play');mini.draw(ctx);showClock();publish();
      return;
    }
    lesson.draw(ctx,{showHud:false});
    window.HellGateIntro.mount(host().querySelector('.hr-field'),current,startLesson,run.minigame?startSelected:null);
    showClock();publish();
  }
  function showClock(){
    const timer=host().querySelector('.hr-timer');
    timer.lastElementChild.textContent=Math.max(0,clock).toFixed(1);
    timer.classList.toggle('low',clock<=5);
    host().querySelector('.hr-meter i').style.transform='scaleX('+Math.max(0,Math.min(1,mini.progress()||0))+')';
  }
  function countdown(){
    enter('countdown');
    // The real layout replaces the example while the opaque doors cover the arena.
    mini.draw(ctx);showClock();
    host().querySelector('.hr-roomtag b').textContent=run.minigame?'미니게임':boss()?'보스':'관문 '+digits(run.stage);
    announce('3','count');publish();
  }
  function close(win){
    cleared=win;run.emergencyArmed=0;
    if(run.qa){
      enter('minigameResult');snd(win?'win':'lose');publish();app().qaResult(win?'win':'lose');
      return;
    }
    testPass=!run.minigame&&!win&&!!app().passMode?.();
    if(testPass)run.assisted=true;
    const f=host().querySelector('.hr-field');f.classList.remove('hr-opening');f.classList.add('hr-reaction');
    f.querySelector('.hr-feedback').textContent=win?(boss()?'마녀의 결계 돌파!':'돌파!'):testPass?'테스트 통과':'관문 실패';
    mini.react(win?'win':'lose');enter('reaction');snd(win?'win':'lose');publish();
  }
  function pulse(text,seconds){
    effectTime=seconds;const el=host().querySelector('.hr-effect');
    if(el){el.hidden=false;el.textContent=text;}
  }
  function consume(id){
    const i=run.boosters.findIndex(item=>item.id===id);if(i<0)return false;
    run.boosters.splice(i,1);if(!boss())run.cleanEligible=false;publish();return true;
  }
  function rehearsal(){
    if(boss()||!consume('ticket'))return;
    announce('');practiceStart=mini;mini=lesson.practice();enter('practice');
    const field=host().querySelector('.hr-field');field.classList.add('hr-practice');
    field.querySelector('.hr-rehearse')?.remove();
    field.querySelector('.hr-roomtag b').textContent='연습';field.querySelector('.hr-timer small').textContent='연습 시간';
    mini.draw(ctx);showClock();pulse('연습 시작!',1.1);snd('flip');publish();
  }
  function endRehearsal(){
    mini=practiceStart;practiceStart=null;clock=current.duration;echoArmed=false;echoWait=0;swordHold=0;effectTime=0;
    const field=host().querySelector('.hr-field');field.classList.remove('hr-practice');
    field.querySelector('.hr-timer small').textContent='남은 시간';field.querySelector('.hr-effect').hidden=true;
    finishDemo('연습 종료');
  }
  function swordEcho(dt,input){
    if(!run.relics.some(item=>item.id==='echo'))return input;
    const p=input.p1;
    if(p.action){echoWait=0;echoArmed=true;swordHold=0;}
    if(echoArmed){
      if(p.held)swordHold+=dt;
      else{if(swordHold<.23)echoWait=.24;echoArmed=false;}
    }
    if(echoWait>0){echoWait-=dt;if(echoWait<=0&&!p.held){pulse('잔향 베기',.43);snd('flip');return {...input,p1:{...p,action:true}};}}
    return input;
  }
  function play(dt,input){
    const practicing=phase==='practice';
    if(openingPress.some(Boolean)){
      input={p1:{...input.p1,action:input.p1.action||openingPress[0]},p2:{...input.p2,action:input.p2.action||openingPress[1]}};
      openingPress=[false,false];
    }
    if(!practicing&&!run.minigame){
      if(run.emergencyArmed>0){run.emergencyArmed=Math.max(0,run.emergencyArmed-dt);if(!run.emergencyArmed)refreshQuick();}
      if(input.p1.lens)useItem('lens');else if(input.p1.frost)useItem('frost');
      if(freezeTime>0){
        freezeTime-=dt;const readout=host().querySelector('.lens-reading');
        if(freezeTime<=0){readout.hidden=true;refreshQuick();}
        else readout.querySelector('small').textContent='도깨비 돋보기 · '+Math.ceil(freezeTime)+'초 뒤 재개';
        return;
      }
      if(frostTime>0){frostTime-=dt;dt*=.40;if(frostTime<=0){host().querySelector('.hr-field').classList.remove('frost-active');refreshQuick();}}
    }
    if(effectTime>0){effectTime-=dt;if(effectTime<=0)host().querySelector('.hr-effect').hidden=true;}
    input=swordEcho(dt,input);
    if(input.p1.action&&current.id!=='bells')snd('hit');
    if(input.p2.action&&current.id!=='bells')snd('spell');
    const settled=mini.settled?.();
    const playableStep=settled?dt:Math.min(dt,clock);
    if(!settled)clock=Math.max(0,clock-playableStep);
    const outcome=mini.tick(playableStep,input),committed=mini.settled?.();
    if(committed&&!settled)refreshQuick();
    const expired=clock<=0&&!committed;
    if(!run.minigame&&!boss()&&!practicing&&!outcome&&run.boosters.some(item=>item.id==='spool')){
      const knot=Math.floor(mini.progress()*4);
      if(knot>0&&knot>(bookmark?.knot||0))bookmark={knot,snapshot:mini.checkpoint(),time:clock};
    }
    mini.draw(ctx);showClock();updateCues();if(!practicing)announceMilestone(outcome);
    if(practicing){if(outcome||expired)endRehearsal();return;}
    if(outcome==='win')close(true);
    else if(outcome==='lose'||expired){
      if(run.minigame){close(false);return;}
      if(!boss()&&!app().passMode?.()&&consume('spool')){
        if(bookmark){mini.restore(bookmark.snapshot);clock=Math.max(bookmark.time,current.duration*.55);}
        else{mini=window.HellMinis.create(current.id,{mods:run.mods,seed:run.roomSeed});clock=current.duration;}
        const lost=run.wagerStage===run.stage;run.wagerStage=0;run.spentFrost=false;publish();
        bookmark=null;echoWait=0;echoArmed=false;pulse(lost?'시간을 되감았어요. 판돈은 잃었어요.':'시간을 되감았어요!',1.6);snd('flip');mini.draw(ctx);showClock();updateCues();
      }else close(false);
    }
  }
  function stampScore(isCrown){
    run.combo++;
    run.mult=Math.min(4,1+(run.combo-1)*.5);
    const chips=(isCrown?240:100)+Math.ceil(Math.max(0,clock))*(isCrown?2:3);
    const points=Math.round(chips*run.mult);
    const baseGold=(isCrown?10:4)+Math.min(4,Math.floor(Math.max(0,clock)/4))+Math.min(run.combo-1,3);
    const clean=!isCrown&&run.cleanEligible,wager=!isCrown&&run.wagerStage===run.stage;
    const refill=!isCrown&&run.spentFrost&&run.relics.some(r=>r.id==='wick');
    const gold=baseGold+(clean?2:0)+(wager?6:0);
    if(wager){run.wagerStage=0;acquire(inventory.frost);}
    if(refill)acquire(inventory.frost);
    run.score+=points;run.coins+=gold;run.lastGain={chips,mult:run.mult,points,gold,baseGold,clean,wager,refill};
  }
  function minigameResult(){
    enter('minigameResult');
    host().innerHTML='<section class="hr-scene hr-message"><div class="hr-storyart">'+image('doors')+
      '</div><div class="hr-textblock"><div class="hr-kicker">'+current.name+'</div><h2>'+
      (cleared?'관문 돌파!':'관문 실패')+'</h2>'+(cleared?'':'<p class="hr-retry-hint"></p>')+'<div class="minigame-result-actions">'+
      '<button type="button" class="pop-action">다시 하기</button>'+
      '<button type="button" class="pop-action secondary">관문 선택</button></div></div></section>';
    const [retry,choose]=host().querySelectorAll('.minigame-result-actions button');
    if(!cleared)host().querySelector('.hr-retry-hint').textContent=mini.hint()||window.HellGoals[current.id][0];
    retry.onclick=()=>room();
    choose.onclick=()=>app().showMinigames(current.id);
    retry.focus({preventScroll:true});publish();
  }
  function closeResult(){
    if(run.minigame){minigameResult();return;}
    const lostWager=!cleared&&run.wagerStage===run.stage;
    if(!cleared){run.cleanEligible=false;run.spentFrost=false;run.wagerStage=0;}
    if(testPass){
      run.combo=0;run.mult=1;
      if(boss()){finish(true);return;}
      run.cleared++;run.coins+=4;
      return sceneReceipt('통과 모드','테스트 통과','체력 유지 · 금화 +4G'+(lostWager?' · 판돈을 잃었어요.':''),'doors',afterGold,'계속');
    }
    if(!cleared){
      run.hp--;run.fails++;run.combo=0;run.mult=1;
      if(run.hp<=0)return finish(false);
      return sceneReceipt('관문 실패','다시 도전!','공용 체력 −1 · 연속 배율 ×1'+(lostWager?' · 판돈을 잃었어요.':''),'doors',room,'재도전');
    }
    if(boss()){finisher();return;}
    stampScore(false);run.cleared++;enter('payout');payout=run.lastGain;
    const lines=[];
    if(payout.clean)lines.push('도구 없이 첫 돌파 +2G');
    if(payout.wager)lines.push('내기 성공 +6G');
    if(payout.refill)lines.push('심지로 모래시계 +1');
    if(payout.wager)lines.push('모래시계 +1');
    host().innerHTML='<section class="hr-scene hr-payout"><div class="hr-bleed">'+plate('prize','관문 돌파 금화')+'</div><div class="hr-payoutcopy">'+
      '<div class="hr-kicker">'+run.combo+'연속 돌파</div><h2>관문 '+digits(run.stage)+' 돌파!</h2><div class="hr-equation"><span>'+payout.chips+'</span><i>×</i><b>'+payout.mult.toFixed(1)+'</b><i>=</i><strong>'+payout.points+'</strong></div>'+
      '<div class="hr-paygold">+'+payout.gold+' 금화</div>'+(lines.length?'<p class="hr-breakdown">'+lines.join(' · ')+'</p>':'')+'<div class="hr-autobar"><i></i></div></div></section>';
    snd('coin');publish();
  }
  function nextRoom(){run.stage++;begin();}
  function afterGold(){if(run.stage===3)return nextRoom();if(run.visits[run.stage-1]==='shop')return openShop();openEvent();}
  function sceneReceipt(kicker,title,body,picture,next,prompt){
    enter('receipt');messageNext=next;
    host().innerHTML='<section class="hr-scene hr-message"><div class="hr-storyart">'+image(picture)+'</div><div class="hr-textblock"><div class="hr-kicker">'+kicker+'</div><h2>'+title+'</h2><p>'+body+'</p>'+
      '<div class="hr-prompt"><kbd>SPACE</kbd> 또는 <kbd>ENTER</kbd> '+prompt+'</div></div></section>';publish();
  }
  function alternateRooms(){
    const other=run.route.filter((_,i)=>i!==run.stage);
    const choices=shuffle(HellMinis.games).filter(g=>!run.route.some(r=>r.id===g.id));
    return choices.filter(g=>other.every(r=>r.layout!==g.layout));
  }
  function mountCursors(group,rows,vote,onPoint){
    for(const [i,kind] of ['sword','wand'].entries()){
      const badge=document.createElement('div');badge.className='hr-character-cursor cursor-'+kind;
      badge.innerHTML='<img alt=""><small>'+(i+1)+'P</small><b aria-hidden="true">✓</b>';group.append(badge);
    }
    const paint=()=>{
      const cursors=group.querySelectorAll('.hr-character-cursor');
      cursors.forEach((el,i)=>{
        const idx=vote.cursor[i],row=rows[idx],ready=vote.locked[i],kind=i?'wand':'sword';
        el.style.left=(row.offsetLeft+row.offsetWidth*.50+(i?1:-1)*el.offsetWidth*.56)+'px';
        el.style.top=(row.offsetTop+row.offsetHeight*.55)+'px';el.classList.toggle('is-locked',ready);
        el.setAttribute('aria-label',(i+1)+'P '+(i?'지팡이':'검')+' · '+row.dataset.label+(ready?' · 확정':' · 선택 중'));
        const art='token-'+kind+'-'+(ready?'ready':'idle'),icon=el.querySelector('img');
        if(icon.dataset.art!==art){icon.src=Hell3D.icon(art);icon.dataset.art=art;}
      });
      rows.forEach((el,i)=>{el.classList.toggle('focus',vote.cursor.includes(i));el.classList.toggle('both',vote.cursor.every(x=>x===i));});
    };
    group.addEventListener('pointermove',event=>{
      if(event.pointerType!=='mouse'||(!event.movementX&&!event.movementY)||vote.delay||vote.locked[1]||paused)return;
      const index=rows.indexOf(event.target.closest('[data-label]'));
      if(index<0||index===vote.cursor[1])return;
      vote.cursor[1]=index;vote.notice='';onPoint();
    });
    cursorResize?.disconnect();cursorResize=new ResizeObserver(paint);cursorResize.observe(group);for(const row of rows)cursorResize.observe(row);paint();
    return paint;
  }
  function openEvent(){
    const owl=random()<.5;
    const [alternate,other]=alternateRooms();
    const sendTo=g=>{run.route[run.stage]=g;};
    incident=owl?{
      name:'눈먼 별점술사',tag:'별의 샛길',portrait:'oracle',text:'“다음은 '+run.route[run.stage].name+'이야. 길을 바꿔 줄까, 부엉이를 빌려줄까?”',
      branches:[
        {name:'길 바꾸기',detail:alternate.name+' 열기 · 돋보기 +1',result(){
          sendTo(alternate);acquire(inventory.lens);return ['새 길이 열렸어요',alternate.name+' · 돋보기 +1'];
        }},
        {name:'부엉이 부르기',detail:'보스전에서 놓친 마녀탄을 한 번 되찾기',result(){acquire(inventory.ward);
          return ['부엉이 깃털 획득','보스전에서 놓친 탄을 한 번 되찾아요.'];}}
      ]}:{
      name:'해골 도박사의 내기',tag:'주사위 골목',portrait:'gambler',text:'“거울은 공짜야. 주사위는 세 닢 걸고 굴려.”',
      branches:[
        {name:'거울 극장 입장권 받기',detail:'다음 관문을 체력 소모 없이 연습',result(){acquire(inventory.ticket);
          return ['입장권 획득','예시를 본 뒤 W 또는 ↑를 눌러 연습해요.'];}},
        {name:'샛문에 3G 걸기',cost:3,detail:'한 번에 돌파하면 6G와 모래시계. 실패하거나 되감으면 판돈을 잃어요.',result(){
          const target=random()<.5?alternate:other;sendTo(target);run.coins-=3;run.wagerStage=run.stage+1;
          return ['판돈 3G',target.name+' · 첫 시도에 깨면 6G와 모래시계를 받아요.'];
        }}
      ]};
    if(owl&&run.relics.some(item=>item.id==='ward')){
      incident.text='“깃털은 이미 있네. 길을 바꿔 줄까, 태엽을 줄까?”';
      incident.branches[1]={name:'기억 태엽 받기',detail:'일반 관문에서 시간이 다 되면 한 번 되감기',result(){acquire(inventory.spool);return ['기억 태엽 획득','시간이 다 되면 마지막 체크포인트로 돌아가요.'];}};
    }
    const icons=owl?['crystal',run.relics.some(item=>item.id==='ward')?'gear':'feather']:['mirror','die'];
    enter('event');choice={cursor:[0,0],locked:[false,false],delay:0,notice:'',time:16};
    host().innerHTML='<section class="hr-scene hr-incident"><div class="hr-storyart">'+image(incident.portrait)+'</div><div class="hr-textblock"><div class="hr-kicker">'+incident.tag+
      '</div><h2>'+incident.name+'</h2><p>'+incident.text+'</p><div class="hr-branches">'+incident.branches.map((b,i)=>'<div class="hr-branch" data-label="'+b.name+'">'+image(icons[i])+'<b>'+b.name+'</b></div>').join('')+
      '</div><div class="hr-focus-copy"></div><div class="hr-control"><strong class="decision-clock">16초</strong> A·D / ←·→ 선택　 SPACE / ENTER 확정</div><div class="hr-notice" aria-live="polite"></div></div></section>';
    choice.paint=mountCursors(host().querySelector('.hr-branches'),[...host().querySelectorAll('.hr-branch')],choice,eventUI);eventUI();publish();
  }
  function describe(vote,lines){
    const el=host().querySelector('.hr-focus-copy'),[a,b]=vote.cursor;
    el.textContent=a===b?'함께　'+lines[a]:'검　'+lines[a]+'\n지팡이　'+lines[b];
  }
  function eventUI(){
    choice.paint();describe(choice,incident.branches.map(b=>b.detail));
    host().querySelector('.hr-notice').textContent=choice.notice||(choice.locked.some(Boolean)?'동료를 기다리는 중. 다시 누르면 취소해요.':'한 명만 고르면 그대로, 다르게 고르면 추첨. 안 고르면 원래 길로 가요.');
  }
  function direction(p){return Number(!!(p.right||p.down))-Number(!!(p.left||p.up));}
  function eventInput(dt,input){
    if(choice.delay){
      choice.delay-=dt;if(choice.delay>0)return;
      const [a,b]=choice.cursor,pick=a===b?a:random()<.5?a:b,branch=incident.branches[pick];
      const [title,body]=branch.result();snd('confirm');
      return sceneReceipt((a===b?'함께 결정':'의견 불일치 · 추첨')+'　/　'+branch.name,title,body,incident.portrait,nextRoom,'다음 관문');
    }
    let changed=false;
    [input.p1,input.p2].forEach((p,i)=>{
      const directionKey=direction(p),target=directionKey>0?1:0;
      if(directionKey&&!choice.locked[i]&&target!==choice.cursor[i]){choice.cursor[i]=target;choice.notice='';changed=true;snd('flip');}
      if(p.action){
        const b=incident.branches[choice.cursor[i]];
        if(b.cost>run.coins){choice.notice='금화가 부족해요.';snd('menu');}
        else{choice.locked[i]=!choice.locked[i];choice.notice='';snd('confirm');}
        changed=true;
      }
    });
    if(choice.locked.every(Boolean))choice.delay=.31;
    else {
      choice.time=Math.max(0,choice.time-dt);host().querySelector('.decision-clock').textContent=Math.ceil(choice.time)+'초';
      if(!choice.time){
        const who=choice.locked.findIndex(Boolean);
        if(who<0)return sceneReceipt('선택 안 함','원래 길로','다음 관문: '+run.route[run.stage].name,incident.portrait,nextRoom,'다음 관문');
        const pick=incident.branches[choice.cursor[who]],[title,body]=pick.result();snd('confirm');
        return sceneReceipt((who+1)+'P의 결정　/　'+pick.name,title,body,incident.portrait,nextRoom,'다음 관문');
      }
    }
    if(changed)eventUI();
  }
  function openShop(){
    const stock=shuffle([inventory.lens,inventory.ticket,inventory.spool,inventory.echo,inventory.ward].filter(item=>!run.relics.some(r=>r.id===item.id)));
    shop={rows:shuffle([inventory.frost,inventory.wick,stock[0]]),
      sold:new Set(),cursor:[0,0],locked:[false,false],notice:'',delay:0};
    renderShop();
  }
  function shopClosed(i){return shop.sold.has(i)?'매진':shop.rows[i]?.price>run.coins?'금화 부족':'';}
  function renderShop(){
    enter('shop');
    host().innerHTML='<section class="hr-scene hr-market"><div class="hr-storyart">'+image('merchant')+'</div><div class="hr-textblock"><div class="hr-kicker">지옥성 지하</div>'+
      '<div class="hr-markethead"><h2>뿔난 상인의 가게</h2><b>'+run.coins+' G</b></div><div class="hr-shelf">'+shop.rows.map((item,i)=>
        '<div class="hr-stock '+(shopClosed(i)?'sold':'')+'" data-label="'+item.name+'">'+image(item.icon)+'<b>'+item.name+'</b><strong>'+(shop.sold.has(i)?'매진':item.price+' G'+(item.price>run.coins?' · 부족':''))+'</strong></div>').join('')+
      '<div class="hr-leave" data-label="나가기"><i aria-hidden="true">➜</i><b>나가기</b></div></div><div class="hr-focus-copy"></div><div class="hr-control">A·D / ←·→ 선택　　SPACE / ENTER 확정</div><div class="hr-notice" aria-live="polite"></div></div></section>';
    shop.paint=mountCursors(host().querySelector('.hr-shelf'),[...host().querySelectorAll('.hr-stock,.hr-leave')],shop,shopUI);shopUI();publish();
  }
  function shopUI(){
    shop.paint();describe(shop,[...shop.rows.map(item=>item.desc),'다음 관문으로 가요.']);
    host().querySelector('.hr-notice').textContent=shop.notice||(shop.locked.some(Boolean)?'다시 누르면 취소해요.':'둘이 같은 물건을 고르면 공동 금화로 사요.');
  }
  function shopInput(dt,input){
    if(shop.delay){
      shop.delay-=dt;if(shop.delay>0)return;
      const index=shop.cursor[0];
      if(index===shop.rows.length){snd('door');return nextRoom();}
      const item=shop.rows[index];run.coins-=item.price;shop.sold.add(index);acquire(item);snd('coin');
      shop.locked=[false,false];shop.delay=0;shop.notice=item.name+' 획득　·　−'+item.price+' 금화'+(item.id==='wick'?' · 모래시계 +1':'');
      const next=shop.rows.findIndex((_,i)=>!shopClosed(i));shop.cursor.fill(next<0?shop.rows.length:next);
      return renderShop();
    }
    let changed=false;
    [input.p1,input.p2].forEach((p,i)=>{
      const d=direction(p),count=shop.rows.length+1;
      if(d&&!shop.locked[i]){shop.cursor[i]=(shop.cursor[i]+d+count)%count;shop.notice='';changed=true;snd('flip');}
      if(!p.action)return;
      const reason=shopClosed(shop.cursor[i]);
      if(reason){shop.notice=reason;snd('menu');}
      else{shop.locked[i]=!shop.locked[i];shop.notice='';snd('confirm');}
      changed=true;
    });
    if(shop.locked.every(Boolean)){
      if(shop.cursor[0]===shop.cursor[1])shop.delay=.25;
      else{shop.locked.fill(false);shop.notice='같은 물건을 골라야 살 수 있어요.';snd('menu');changed=true;}
    }
    if(changed)shopUI();
  }
  function finisher(){
    enter('finisher');host().innerHTML='<section class="hr-scene hr-end hr-finisher"><div class="hr-endart">'+image('throne')+'</div><div class="hr-endcopy">'+
      '<h2>함께, 마지막 일격!</h2><div class="hr-strikes"><span>1P 검　<kbd>SPACE</kbd></span><span>2P 지팡이　<kbd>ENTER</kbd></span></div></div></section>';publish();
  }
  function finish(win){
    if(win){if(!testPass)stampScore(true);run.cleared=4;}
    const previousBest=best(),path=run.route.slice(0,run.stage).map(g=>g.name);
    if(boss())path.push('마녀의 달빛 왕좌');
    enter(win?'victory':'defeat');remember();
    const bestNow=best(),bestLabel=bestNow>previousBest?'최고 기록 갱신':'최고 점수';
    host().innerHTML='<section class="hr-scene hr-end"><div class="hr-endart">'+plate(win?'victory':'defeat',win?'마녀의 결계를 돌파한 두 무기':'다시 닫힌 성문')+'</div><div class="hr-endcopy">'+
      '<h2>'+(win?'지옥성 함락!':'원정 종료')+'</h2><p>'+path.join(' › ')+'</p>'+
      '<div class="hr-stats"><div>돌파<b>'+run.cleared+' / 4</b></div><div>이번 점수<b>'+run.score.toLocaleString()+'</b></div><div>'+bestLabel+'<b>'+bestNow.toLocaleString()+'</b></div></div>'+
      (run.assisted?'<small>통과 모드 사용 · 기록에 남지 않아요.</small>':'')+
      '<div class="hr-prompt"><kbd>SPACE</kbd> 새 원정　　<kbd>ENTER</kbd> 타이틀</div></div></section>';snd(win?'win':'lose');publish();
  }
  function update(dt,input){
    if(!run||paused||!input?.p1||!input?.p2)return;
    dt=Math.max(0,Math.min(.1,dt));age+=dt;const action=input.p1.action||input.p2.action;
    if(phase==='startCue'||phase==='opening'){
      if(input.p1.action)openingPress[0]=true;
      if(input.p2.action)openingPress[1]=true;
    }
    switch(phase){
      case 'gateIntro':
        if(run.minigame){if(action)startSelected();}
        else if(age>=4.4||(age>.25&&action))startLesson();
        break;
      case 'demo':
        if(run.minigame){
          if(action&&age>.25)room();else paintLesson(dt);
          break;
        }
        if(age<.72)break;
        announce('');
        if(age>.12&&(input.p1.up||input.p2.up)&&!boss()&&run.boosters.some(i=>i.id==='ticket'))rehearsal();
        else paintLesson(dt);
        break;
      case 'demoEnd':
        if(age>=.85){announce('');enter('doorClosing');snd('door');publish();}
        break;
      case 'doorClosing':
        if(age>=.69)countdown();
        break;
      case 'countdown':
        if(age>=3){enter('startCue');announce('시작!','go');publish();}
        else announce(String(3-Math.floor(age)),'count');
        break;
      case 'startCue':
        if(age>=.32){enter('opening');snd('door');publish();}
        break;
      case 'opening':
        if(age>=.45)announce('');
        if(age>=.67){lesson=null;enter('play');publish();}
        break;
      case 'practice':case 'play':play(dt,input);break;
      case 'reaction':
        mini.celebrate(dt,ctx);
        if(age>=1.46){host().querySelector('.hr-field').classList.replace('hr-reaction','hr-closing');enter('closing');publish();}
        break;
      case 'closing':if(age>.67)closeResult();break;
      case 'payout':if(age>1.95||(age>.4&&action))afterGold();break;
      case 'event':eventInput(dt,input);break;
      case 'shop':shopInput(dt,input);break;
      case 'receipt':if(age>.24&&action)messageNext();break;
      case 'finisher':
        [input.p1,input.p2].forEach((p,i)=>{if(age>.16&&p.action&&!run.strikes[i]){
          run.strikes[i]=true;host().querySelectorAll('.hr-strikes span')[i].classList.add('hit');snd(i?'spell':'hit');
        }});
        if(run.strikes.every(Boolean)){enter('finalblow');host().querySelector('.hr-finisher').classList.add('hr-flash');snd('boss');}break;
      case 'finalblow':if(age>1.05)finish(true);break;
      case 'victory':case 'defeat':if(age>.35&&action){if(input.p1.action)start();else menu();}break;
    }
    paintScenes();
  }
  function paintScenes(){
    if(phase==='play'||phase==='practice'||phase==='reaction')return;
    const now=performance.now();
    for(const el of host().querySelectorAll('canvas.hr-theatre')){
      const type=el.dataset.stage,portal=type==='portal';
      const closing=phase==='doorClosing'||phase==='closing';
      const shut=phase==='countdown'||phase==='startCue';
      if(portal&&!closing&&!shut&&phase!=='opening')continue;
      const stable=portal&&shut;
      if(stable&&el._shut&&el.clientWidth===el._lastCssW&&el.clientHeight===el._lastCssH)continue;
      if(el._lastPhase===phase){
        if(portal&&!stable&&age-el._portalAge<1/40)continue;
        if(!portal&&now-el._paintedAt<65)continue;
      }
      if(!Hell3D.fit(el,portal?840:820))continue;
      el._paintedAt=now;el._portalAge=age;el._lastPhase=phase;el._shut=stable;el._lastCssW=el.clientWidth;el._lastCssH=el.clientHeight;
      const fraction=phase==='opening'?Math.min(1,age/.6):closing?Math.max(0,1-age/.6):0;
      const open=fraction*fraction*(3-2*fraction);
      const votes=phase==='shop'?shop:phase==='event'?choice:null;
      if(votes){
        const last=phase==='shop'?shop.rows.length:incident.branches.length-1;
        const target=(votes.cursor[0]+votes.cursor[1])/Math.max(1,last)-1;
        const previous=el._look??0;
        el._look=previous+(target-previous)*(1-Math.exp(-8*Math.max(0,age-(el._lookTime??0))));
        el._lookTime=age;
      }
      Hell3D.poster(el,type,age,{open,look:el._look,gold:type==='prize'?payout.gold:0,
        ready:phase==='finisher'?run.strikes:null,impact:phase==='finalblow'?Math.min(1,age/1.05):null});
      if(portal)el.parentElement.style.setProperty('--door-fill',Math.max(0,1-open*1.15));
    }
  }
  function menu(){run=null;enter('idle');paused=false;app().title?.();}
  window.HellRun={start,startMinigame,update,preview,inspect,menu,suspend(flag){paused=!!flag;if(paused)openingPress=[false,false];},get state(){return phase;}};
})();
