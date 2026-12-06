(() => {
  'use strict';

  const prop = (id,name,role,ability) => Object.freeze({id,name,role,ability});
  const props = Object.freeze([
    Object.freeze([
      prop('pickaxe','곡괭이','1P','break'),prop('cart','광차','1P','carry'),
      prop('lantern','랜턴','2P','light'),prop('crystal','광석 결정','2P','charge'),prop('rope','밧줄','공용','pull'),
    ]),
    Object.freeze([
      prop('hammer','대장간 망치','1P','break'),prop('anvil','모루','1P','guard'),
      prop('bellows','풀무','2P','wind'),prop('torch','횃불','2P','light'),prop('bucket','담금질 양동이','공용','carry'),
    ]),
    Object.freeze([
      prop('key','감옥 열쇠','2P','unlock'),prop('shield','방패','1P','guard'),
      prop('tongs','집게','공용','grab'),prop('chain','쇠사슬','공용','pull'),prop('barrel','나무통','공용','carry'),
    ]),
  ]);
  const stages = ['미친 폭주 광차','대장간','지하 감옥','마녀의 회전 결계'];
  const baseForms = [prop('sword','검','1P','cut'),prop('wand','지팡이','2P','cast')];
  const failures=[
    [[0,'pickaxe'],[0,'rope'],[1,'lantern'],[1,'crystal']],
    [[1,'torch'],[1,'bucket'],[0,'hammer']],
    [[0,'shield'],[0,'barrel'],[1,'key']],
  ];
  const practiceOptions=baseForms.map((base,i)=>[base,...failures.flat().filter(([seat])=>seat===i)
    .map(([,id])=>props.flat().find(item=>item.id===id))]);
  const host = () => document.getElementById('runView');
  const app = () => window.HellApp;
  const profileRows = () => [...document.querySelectorAll('.player-ctl')];
  const shownPortraits=new WeakMap();
  let run, phase='idle', game, remaining=0, frameAge=0, ctx;
  let timer, progress, panel, debugButton, skipButton, spellStatus, spell, bossFrame, activePlayer, lastCues=[];
  let upgrade,cartHUD,cartGuide,cartAudio,aimHUD;
  let witchDialogue, lastWitchLine='', spellSerial=0, lastSfx=0;

  function eligibleForms(stage,player,forms){
    const rule=stage===0&&window.HellCartCrossfire?window.HellCartCrossfire.formId:window.HellFormTools.family;
    const current=rule(forms[player],player);
    return props[stage].filter(item=>
      item.id!=='bellows'&&(item.role==='공용'||item.role===(player+1)+'P')&&!forms.some(form=>form.id===item.id)&&
      rule(item,player)!==current);
  }

  function spotlightOrder(ids,winner,reducedMotion,random){
    const picks=[];
    const count=reducedMotion ? ids.length : Math.max(8,ids.length*2);
    while(picks.length<count){
      const pool=ids.slice();
      while(pool.length&&picks.length<count){
        let candidates=pool.filter(id=>id!==picks.at(-1));
        if(!candidates.length)candidates=pool;
        const picked=candidates[Math.floor(random()*candidates.length)];
        picks.push(picked);
        pool.splice(pool.indexOf(picked),1);
      }
    }
    // Keep the final change of outline visible even when the random order
    // would otherwise already be resting on the winner.
    if(ids.length>1&&picks.at(-1)===winner)picks.pop();
    return picks;
  }

  function createSpell(stage,currentForms,random=Math.random,preset=null,spotlightRandom=random){
    let player=preset?.player??Math.floor(random()*2);
    const forms=currentForms.map(form=>({...form}));
    let eligible=eligibleForms(stage,player,forms);
    if(!preset?.result&&!eligible.length){
      player=1-player;
      eligible=eligibleForms(stage,player,forms);
    }
    const result=preset?.result??eligible[Math.floor(random()*eligible.length)];
    const eligibleIds=eligible.map(form=>form.id);
    const reducedMotion=!!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    return {
      player,forms,props:props[stage],result,eligibleIds,reducedMotion,
      order:spotlightOrder(eligibleIds,result.id,reducedMotion,spotlightRandom),focusId:null,time:0
    };
  }

  function createFailureSpell(stage,forms,loss,random=Math.random){
    const schedule=failures[stage],start=loss%schedule.length;
    for(const [player,id] of [...schedule.slice(start),...schedule.slice(0,start)]){
      const result=eligibleForms(stage,player,forms).find(item=>item.id===id);
      if(result)return createSpell(stage,forms,random,{player,result});
    }
  }

  function seekSpell(effect,time){
    const {roulette,lock,duration}=window.HellDemoTransform3D.timeline;
    effect.time=Math.max(0,Math.min(duration,time));
    if(effect.time>=lock){
      effect.focusId=effect.result.id;
    }else if(effect.time>=roulette){
      const fraction=(effect.time-roulette)/(lock-roulette);
      const index=Math.floor((1-(1-fraction)**1.55)*effect.order.length);
      effect.focusId=effect.order[Math.min(effect.order.length-1,index)];
    }else{
      effect.focusId=null;
    }
    return effect;
  }

  function updateProfiles(forms,soulPlayer=-1){
    profileRows().forEach((row,i)=>{
      const form=forms[i], portrait=row.querySelector('.player-portrait');
      const name=row.querySelector('.player-name b'), label=row.querySelector('.player-name span');
      name.textContent=i===soulPlayer?'영혼':form.name;
      label.textContent=(i+1)+'P'+(form.level?' · 강화 +'+form.level:'');
      const id=i===soulPlayer?'soul':form.id+'/'+(form.level||0);
      const shown=shownPortraits.get(portrait);
      if(shown?.id===id&&shown.url===portrait.src)return;
      if(i===soulPlayer){
        const canvas=document.createElement('canvas');
        canvas.width=canvas.height=180;
        window.HellDemoArt.face(canvas.getContext('2d'),i,90,90,134,'lose');
        portrait.src=canvas.toDataURL('image/png');
      }else{
        const canvas=document.createElement('canvas');
        canvas.width=canvas.height=180;
        window.HellDemoArt.portrait(canvas.getContext('2d'),form,i);
        portrait.src=canvas.toDataURL('image/png');
      }
      shownPortraits.set(portrait,{id,url:portrait.src});
    });
  }

  function setCues(cues){
    if(cues[0]===lastCues[0]&&cues[1]===lastCues[1])return;
    lastCues=cues;
    profileRows().forEach((row,i)=>{
      let cue=row.querySelector('.live-cue');
      if(!cue){cue=document.createElement('span');cue.className='live-cue';row.append(cue);}
      const read=window.HellCue.read(cues[i]);
      if(read.active)cue.dataset.keys=read.keys.join(' ');
      else delete cue.dataset.keys;
      cue.textContent='';
    });
  }

  function setPhase(next){
    phase=next;frameAge=0;
    document.body.classList.toggle('in-room',['play','transform','upgrade'].includes(next));
    if(host().firstElementChild)host().firstElementChild.dataset.campaignPhase=next;
  }

  function clearScene(){
    spell=null;bossFrame=null;activePlayer=null;
    witchDialogue?.clear();witchDialogue=null;lastWitchLine='';
    app()?.stopWitchLine?.();
    cartHUD?.clear();aimHUD?.clear();app()?.cartWheels?.(0);
    cartHUD=null;cartGuide=null;cartAudio=null;aimHUD=null;upgrade=null;lastSfx=0;
    delete host().dataset.demoPaused;
  }

  function exit(){
    if(!run)return;
    clearScene();run=null;game=null;setPhase('idle');lastCues=[];
    updateProfiles(baseForms);
  }

  function start(stage=0,practice=false,scenario=null,section=null,losses=[0,0,0]){
    clearScene();
    run={variant:'b',stage,practice,scenario,section,forms:baseForms.map(form=>({...form,level:0})),losses,assisted:!!scenario};
    lastCues=[];mount();
  }

  function button(label,onClick,{secondary=false,next=false}={}){
    const el=document.createElement('button');
    el.type='button';el.className='pop-action'+(secondary?' secondary':'');
    if(next)el.dataset.demoNext='';
    el.textContent=label;el.onclick=onClick;
    return el;
  }

  function card(heading,body,actions,{roles=false}={}){
    panel.hidden=false;panel.replaceChildren();
    const title=document.createElement('h2');
    title.textContent=heading;panel.append(title);
    if(body){const line=document.createElement('p');line.textContent=body;panel.append(line);}
    if(roles){
      const conf=document.createElement('div');conf.className='demo-roles';
      const order=game.relayOrder??[0,1];
      if(game.relayOrder)conf.classList.add('demo-relay');
      for(const i of order){
        const instruction=i===0?game.sword:game.wand;
        const row=document.createElement('div'),tag=document.createElement('b');
        row.dataset.player=String(i+1);
        tag.textContent=(i+1)+'P '+run.forms[i].name;
        row.append(tag,document.createTextNode(instruction));conf.append(row);
      }
      panel.append(conf);
    }
    const footer=document.createElement('div');footer.className='demo-actions';footer.append(...actions);panel.append(footer);
  }

  function mount(){
    clearScene();
    const seed=Math.floor(Math.random()*0x100000000)>>>0;
    game=window.HellDemoB.create(run.stage,run.forms.map(form=>({...form})),seed,undefined,
      run.practice&&run.section?{start:run.section}:undefined);
    updateProfiles(run.forms);
    remaining=game.duration;setPhase('brief');
    const labels=stages.map((stage,index)=>'<span'+(index===run.stage?' aria-current="step"':'')+'>'+stage+'</span>').join('');
    host().innerHTML='<section class="demo-room" aria-label="'+stages[run.stage]+'"><div class="demo-room-header">'+
      '<div class="demo-track" aria-label="원정 진행">'+labels+'</div><div class="demo-room-tools">'+
      '<span class="demo-time"><span>남은 시간</span><b></b></span><button class="demo-debug" type="button" hidden>디버그 결과 선택</button>'+
      '<button class="spell-skip" type="button" hidden>연출 건너뛰기</button></div></div><div class="demo-stage"><canvas class="demo-canvas" width="960" height="540" aria-label="미니게임 화면"></canvas>'+
      '<span class="spell-status" role="status"></span><div class="demo-card"></div></div><div class="demo-progress" role="progressbar" aria-label="관문 진행률" aria-valuemin="0" aria-valuemax="100"><i></i></div></section>';
    ctx=host().querySelector('canvas').getContext('2d');
    timer=host().querySelector('.demo-time b');
    progress=host().querySelector('.demo-progress');
    panel=host().querySelector('.demo-card');
    debugButton=host().querySelector('.demo-debug');
    debugButton.onclick=()=>result(null);
    spellStatus=host().querySelector('.spell-status');
    skipButton=host().querySelector('.spell-skip');
    witchDialogue=window.HellWitchDialogue.mount(host().querySelector('.demo-room'));
    if(run.stage===0){
      const room=host().querySelector('.demo-room');
      room.classList.add('cart-room');
      progress.setAttribute('aria-hidden','true');
      room.dataset.campaignPhase=phase;
      cartHUD=window.HellCartHUD.mount(room);
      aimHUD=window.HellCartAimHUD.mount(room);
      cartGuide=window.HellCartHUD.guide();
      game.setAutopilot(run.scenario);
      setCues(['','']);
    }
    skipButton.onclick=()=>{
      if(phase==='transform'&&spell.elapsed>.2){
        const end=spell.victory?window.HellDemoTransform3D.timeline.duration-.5:window.HellWitchFailure.skipElapsed();
        updateSpell(Math.max(0,end-spell.elapsed));
      }
    };
    const heading=game.name||stages[run.stage];
    if(run.stage===0){
      card(heading,null,[button('시작',begin,{next:true})]);
      cartHUD.brief(panel,game.view().actionLabels);
    }else card(heading,game.verb,[button('시작',begin,{next:true})],{roles:true});
    if(run.practice) practiceForms();
    else if(run.forms.some((form,i)=>form.id!==baseForms[i].id)){
      const cause=document.createElement('p');
      cause.className='form-rule';
      cause.textContent='변신 · '+run.forms.filter((form,i)=>form.id!==baseForms[i].id).map(form=>form.name).join(' · ');
      panel.prepend(cause);
    }
    if(run.scenario||run.section)begin();else paint();
    app()?.refreshMusic();
  }

  function practiceForms(){
    const choices=document.createElement('div');
    choices.className='practice-forms';
    for(const [i,current] of run.forms.entries()){
      const select=document.createElement('select'),label=document.createElement('label');
      label.textContent=(i+1)+'P 형태';
      const forms=practiceOptions[i].some(f=>f.id===current.id)?practiceOptions[i]:[...practiceOptions[i],current];
      for(const form of forms) select.add(new Option(form.name,form.id,false,form.id===current.id));
      select.onchange=()=>{
        run.forms[i]={...forms.find(form=>form.id===select.value),level:0};
        mount();
        panel.querySelectorAll('select')[i].focus();
      };
      label.append(select);choices.append(label);
    }
    panel.querySelector('.demo-roles,.cart-brief').before(choices);
  }

  function begin(){
    if(phase!=='brief')return;
    setPhase('play');panel.hidden=true;app()?.clearInput();
    app()?.sound(run.stage===3?'boss':'go');paint();
  }

  function presentWitchLine(cue){
    witchDialogue?.draw(cue);
    const line=cue?window.HellWitchDialogue.line(cue):'';
    const key=line?cue.kind+'/'+cue.serial+'/'+cue.step:'';
    if(key===lastWitchLine)return;
    lastWitchLine=key;
    if(line)app()?.witchLine?.(line,cue.kind,cue.step);
    else app()?.stopWitchLine?.();
  }

  function paint(result,snapshot){
    if(run.stage===3&&!snapshot)snapshot=game.view();
    const cue=phase==='transform'?spell.witchTalk:phase==='play'&&run.stage===3?snapshot.witchTalk:null;
    presentWitchLine(cue);
    window.Hell3D.withPlayfield(ctx,()=>game.draw(ctx,result,spell,{upgrade}),{wide:true});
    const value=Math.round(100*Math.min(1,Math.max(0,game.progress())));
    timer.textContent=Math.max(0,remaining).toFixed(1)+'초';
    timer.parentElement.classList.toggle('low',remaining<5);
    progress.setAttribute('aria-valuenow',String(value));
    progress.firstElementChild.style.transform='scaleX('+value/100+')';
    debugButton.hidden=phase!=='play'||!app()?.passMode()||!!run.scenario;
    if(cartHUD){
      const state=snapshot??game.view();
      cartHUD.draw(state,cartGuide.current,phase);
      aimHUD.draw(state,phase);
      return;
    }
    if(phase==='play'){
      setCues(game.cues());
      const view=snapshot??game.view(),front=run.stage===3?view.sectors[view.stage]:view;
      if(run.stage===3&&view.phase!=='active'||front.work?.simultaneous||(run.stage===2||front.stage===2)&&front.mode===0)activePlayer=null;
      else if(front.prompt?.player!==undefined&&front.prompt.key&&(!front.work||front.prompt.ready)){
        const next=front.prompt.player;
        if(activePlayer!==null&&next!==activePlayer)app()?.sound(next===0?'relaySword':'relayWand');
        activePlayer=next;
      }
    }
  }

  function result(outcome){
    if(phase!=='play')return;
    app()?.cartWheels?.(0);
    presentWitchLine(null);
    setPhase('result');debugButton.hidden=true;app()?.clearInput();
    if(app()?.passMode()&&!run.scenario){
      const status=outcome==='win'?'실제 결과 · 성공':outcome==='lose'?'실제 결과 · 실패':null;
      card('디버그 결과 선택',status,[
        button('성공 처리',()=>settle('win',true),{next:true}),
        button('실패 처리',()=>settle('lose',true),{secondary:true}),
      ]);
      return;
    }
    settle(outcome);
  }

  function settle(outcome,assisted=false){
    if(phase!=='result')return;
    run.assisted||=assisted;
    const win=outcome==='win';
    if(run.stage===0&&assisted)game.finishAs(outcome);
    if(run.stage===0)app()?.cartWheels?.(0);
    app()?.sound(win?'win':'lose');
    if(run.stage<3){
      if(!win){beginSpell();return;}
      upgrade=window.HellDemoUpgrade3D.create(run.forms);
      setPhase('upgrade');panel.hidden=true;skipButton.hidden=true;setCues(['','']);paint();
      return;
    }
    setPhase('summary');
    paint(outcome);
    if(!win){
      run.forms=game.view().forms;
      setPhase('defeat');
      const actions=[
        button('결계 재도전',()=>{mount();begin();},{next:true}),
        button('처음부터 다시',()=>start(0,false,null,null,run.losses),{secondary:true}),
      ];
      if(run.practice)actions.push(button('관문 선택',()=>app()?.showMinigames(),{secondary:true}));
      card('결계가 다시 닫혔어요','지금 모습과 강화로 다시 도전할 수 있어요.',actions);
      return;
    }
    if(run.practice){
      card('연습 성공',game.name,[
        button('다시 연습',mount,{next:true}),
        button('관문 선택',()=>app()?.showMinigames(),{secondary:true}),
      ]);
      return;
    }
    const names=game.view().forms.map(form=>form.name+(form.level?' +'+form.level:'')).join(' · ');
    card('결계 돌파!',names+(run.assisted?' · 디버그 사용':''),[
      button('다시 플레이',()=>start(),{next:true}),
      button('타이틀로',()=>app()?.title(),{secondary:true}),
    ]);
  }

  function practiceActions(){
    const repeat=button(run.scenario?'시나리오 다시 보기':'다시 연습',run.scenario?()=>start(0,true,run.scenario):mount,{next:true});
    const actions=[repeat];
    if(run.scenario)actions.push(button('직접 플레이',()=>start(0,true),{secondary:true}));
    actions.push(button('관문 선택',()=>app()?.showMinigames(),{secondary:true}));
    return actions;
  }

  function updateUpgrade(elapsed){
    const {bound,done}=window.HellDemoUpgrade3D.advance(upgrade,elapsed);
    if(bound){
      run.forms=upgrade.next;
      updateProfiles(run.forms);app()?.sound('cartUpgrade');
    }
    paint();
    if(!done)return;
    upgrade=null;
    beginSpell(true);
  }

  function beginSpell(victory=false){
    spell=victory?createSpell(run.stage,run.forms):createFailureSpell(run.stage,run.forms,run.losses[run.stage]++);
    spell.victory=victory;
    spell.serial=++spellSerial;
    spell.elapsed=0;
    spell.witchTalk=null;
    setPhase('transform');app()?.clearInput();setCues(['','']);
    panel.hidden=true;debugButton.hidden=true;skipButton.hidden=false;
    timer.parentElement.hidden=true;
    spellStatus.textContent='';
    paint();
  }

  function updateSpell(dt){
    const {cast,impact,bind,duration}=window.HellDemoTransform3D.timeline;
    const previous=spell.time;
    spell.elapsed+=dt;
    const sample=spell.victory?null:window.HellWitchFailure.sample(spell.elapsed,spell.serial);
    const t=seekSpell(spell,sample?sample.spellTime:spell.elapsed).time;
    const line=spell.victory?t<cast?{kind:'curse',step:0,serial:spell.serial,age:t,duration:cast,progress:t/cast}:
      t<bind?{kind:'curse',step:1,serial:spell.serial,age:t-cast,duration:bind-cast,progress:(t-cast)/(bind-cast)}:null:sample.witchTalk;
    spell.witchTalk=line&&{...line,form:spell.result,player:spell.player};
    if(previous<cast&&t>=cast)app()?.sound('spell');
    if(previous<impact&&t>=impact){
      app()?.sound('hit');updateProfiles(run.forms,spell.player);
      spellStatus.textContent='';
    }
    if(previous<bind&&t>=bind){
      run.forms[spell.player]={...spell.result,level:spell.victory?run.forms[spell.player].level:0};
      updateProfiles(run.forms);app()?.sound('note2');
      spellStatus.textContent=(spell.player+1)+'P → '+spell.result.name;
    }
    paint();
    if(t<duration)return;
    app()?.clearInput();
    if(run.practice){
      setPhase('summary');skipButton.hidden=true;
      card(spell.victory?'강화와 변신 완료!':'변신 완료',(!spell.victory&&run.stage===1?'뒤틀린 미완성 칼날 · ':'')+(spell.player+1)+'P · '+spell.result.name,run.scenario?practiceActions():[
        button('이 형태로 다시 연습',mount,{next:true}),
        button('관문 선택',()=>app()?.showMinigames(),{secondary:true}),
      ]);
    }else{
      advance();
    }
  }

  function advance(){
    run.stage++;app()?.clearInput();mount();
  }

  function syncBoss(battle){
    const prior=bossFrame;
    const effect=battle.spell;
    const time=effect?.time??0;
    const soul=effect&&time>=window.HellDemoTransform3D.timeline.impact&&time<window.HellDemoTransform3D.timeline.bind ? effect.player : -1;
    const changed=battle.forms.some((f,i)=>prior?.appearance[i]?.id!==f.id);
    if(changed||soul!==(prior?.soul??-1))updateProfiles(battle.forms,soul);
    if(battle.phase!==prior?.phase){
      if(battle.phase==='turn')app()?.sound(battle.turn?.direction===1?'turnLeft':'turnRight');
      if(battle.phase==='finishing')app()?.sound('wardBreak');
      if(battle.phase==='closing')app()?.sound('cartShut');
      if(battle.phase==='active'&&prior?.phase==='countdown')app()?.sound('go');
    }
    if(battle.phase==='countdown'&&battle.countdown!==prior?.countdown)app()?.sound('count');
    if(effect){
      if(!prior?.hasSpell)app()?.sound('witchCurse');
      const before=prior?.hasSpell?prior.spellTime:0;
      const {cast,impact,bind}=window.HellDemoTransform3D.timeline;
      if(before<cast&&time>=cast)app()?.sound('spell');
      if(before<impact&&time>=impact)app()?.sound('hit');
      if(before<bind&&time>=bind)app()?.sound('note2');
    }
    if(prior&&battle.totalDone>prior.done&&battle.stage!==1)app()?.sound('coin');
    const mine=battle.sectors[0];
    if(battle.stage===0&&battle.phase==='active'){
      cartAudio=window.HellCartHUD.sound(mine,cartAudio,sound=>{
        if(!sound.startsWith('form')&&!battle.sfxEvents.some(event=>event.sound===sound))app()?.sound?.(sound);
      });
      app()?.cartWheels?.(.78*mine.speed/mine.maxSpeed);
    }else{
      cartAudio=mine.events?.at(-1)?.serial??0;
      app()?.cartWheels?.(0);
    }
    bossFrame={phase:battle.phase,hasSpell:!!effect,spellTime:time,done:battle.totalDone,soul,
      countdown:battle.countdown,appearance:battle.forms};
    remaining=battle.timeLeft;
  }

  function update(dt,input,elapsed=dt,render=true){
    if(!run||host().hasAttribute('data-demo-paused'))return;
    if(phase==='transform'){updateSpell(elapsed);return;}
    if(phase==='upgrade'){updateUpgrade(elapsed);return;}
    frameAge+=dt;
    if(phase==='play'){
      let outcome,snapshot;
      if(run.stage===0){
        const before=game.view();
        const scale=cartGuide.advance(before,input,elapsed);
        outcome=game.tick(dt*scale,input,elapsed*scale);
        snapshot=game.view();
        remaining=snapshot.timeLeft;
        cartAudio=window.HellCartHUD.sound(snapshot,cartAudio,app()?.sound);
        app()?.cartWheels?.(snapshot.result?0:scale*snapshot.speed/snapshot.maxSpeed);
      }else if(run.stage===3){
        outcome=game.tick(dt,input,elapsed);
        snapshot=game.view();
        syncBoss(snapshot);
      }else{
        const step=run.stage===2?dt:Math.min(dt,remaining);
        const previous=game.progress();
        outcome=game.tick(step,input);
        snapshot=game.view();
        remaining=run.stage===2?snapshot.state.timeLeft:Math.max(0,remaining-step);
        if(!outcome&&run.stage===2&&game.progress()>previous)app()?.sound('door');
        if(run.stage!==2&&!outcome&&remaining<=0)outcome='lose';
      }
      for(const event of snapshot.sfxEvents??[]){
        if(event.serial<=lastSfx)continue;
        lastSfx=event.serial;
        app()?.sound?.(event.sound);
      }
      if(render||outcome)paint(undefined,snapshot);
      if(outcome)result(outcome);
    }else if(frameAge>.18&&(input.p1.action||input.p2.action)){
      const next=host().querySelector('[data-demo-next]:not([hidden]):not(:disabled)');
      next?.click();
    }
  }

  function advanceFrame(elapsed,input){
    const count=Math.max(1,Math.ceil(elapsed/.05));
    if(count===1||phase!=='play'){update(Math.min(.05,elapsed),input,elapsed);return;}
    const held=player=>({...player,action:false,jump:false,up:false,down:false,left:false,right:false,railUp:false,railDown:false});
    const continuous={p1:held(input.p1),p2:held(input.p2)};
    const step=elapsed/count;
    // Slower GPUs may present fewer frames. Consume a key edge once while
    // moving the mechanisms and timing the players' holds in real seconds.
    for(let i=0;i<count&&phase==='play';i++)update(step,i===0?input:continuous,step,i===count-1);
  }

  function suspend(paused){
    if(!run)return;
    if(paused){app()?.cartWheels?.(0);app()?.stopWitchLine?.();}
    host().toggleAttribute('data-demo-paused',paused);
  }

  window.HellDemoCampaign=Object.freeze({
    props,stages,start,update,advanceFrame,exit,suspend,eligibleForms,createSpell,createFailureSpell,seekSpell,
    get stage(){return run?.stage??0;},
    get aiming(){return run?.stage===0&&phase==='play'&&!!game.view().crossfire?.active;},
    inspect(){
      if(!run)return null;
      const info={...run,phase,remaining,losses:run.losses.slice(),forms:run.forms.map(form=>({...form}))};
      const talk=phase==='transform'?spell.witchTalk:run.stage===3&&phase==='play'?game.view().witchTalk:null;
      info.witchTalk=talk?{...talk}:null;
      if(run.stage===3&&game)info.appearance=game.view().forms.map(form=>({...form}));
      if(phase==='transform')info.spellTime=spell.time;
      if(run.stage===0&&game){
        const s=game.view();
        info.cart={phase:s.phase,hp:s.hp,maxHp:s.maxHp,timeLeft:s.timeLeft,distance:s.distance,speed:s.speed,
          lane:s.lane,targetLane:s.targetLane,firstPerson:s.firstPerson,result:s.result,reason:s.reason};
        if(s.crossfire?.active)info.cart.crossfire=structuredClone(s.crossfire);
        info.guide=cartGuide?.current?{...cartGuide.current}:null;
      }
      return info;
    },
  });
})();
