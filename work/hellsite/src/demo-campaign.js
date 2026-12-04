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
      prop('bellows','풀무','2P','wind'),prop('tongs','집게','공용','grab'),prop('bucket','담금질 양동이','공용','carry'),
    ]),
    Object.freeze([
      prop('key','감옥 열쇠','2P','unlock'),prop('shield','방패','1P','guard'),
      prop('torch','횃불','2P','light'),prop('chain','쇠사슬','공용','pull'),prop('barrel','나무통','공용','carry'),
    ]),
  ]);
  const stages = ['광산','대장간','지하 감옥','마녀의 전장'];
  const baseForms = [prop('sword','검','1P','cut'),prop('wand','지팡이','2P','cast')];
  const host = () => document.getElementById('runView');
  const app = () => window.HellApp;
  const profileRows = () => [...document.querySelectorAll('.player-ctl')];
  const shownPortraits=new WeakMap();
  let run, phase='idle', game, remaining=0, frameAge=0, ctx, cleanupScene;
  let timer, progress, panel, debugButton, skipButton, spellStatus, spell, bossFrame, activePlayer, lastCues=[];

  function eligibleForms(stage,player,forms){
    return props[stage].filter(item=>
      (item.role==='공용'||item.role===(player+1)+'P')&&!forms.some(form=>form.id===item.id));
  }

  function selectForm(stage,player,forms,random=Math.random){
    const eligible=eligibleForms(stage,player,forms);
    return eligible[Math.floor(random()*eligible.length)];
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

  function createSpell(stage,currentForms,random=Math.random){
    const player=Math.floor(random()*2);
    const forms=currentForms.map(form=>({...form}));
    const result=selectForm(stage,player,forms,random);
    const eligibleIds=eligibleForms(stage,player,forms).map(form=>form.id);
    const reducedMotion=!!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    return {
      player,forms,props:props[stage],result,eligibleIds,reducedMotion,
      order:spotlightOrder(eligibleIds,result.id,reducedMotion,random),focusId:null,time:0
    };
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
      const id=i===soulPlayer?'soul':form.id;
      const shown=shownPortraits.get(portrait);
      if(shown?.id===id&&shown.url===portrait.src)return;
      if(i===soulPlayer){
        const canvas=document.createElement('canvas');
        canvas.width=canvas.height=180;
        window.HellDemoArt.face(canvas.getContext('2d'),i,90,90,134,'lose');
        portrait.src=canvas.toDataURL('image/png');
      }else if(form.id===baseForms[i].id){
        portrait.src=window.Hell3D.icon(form.id);
      }else{
        const canvas=document.createElement('canvas');
        canvas.width=canvas.height=180;
        window.HellDemoArt.draw(canvas.getContext('2d'),form.id,90,154,130,{time:0,player:i,maxWidth:158});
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
      cue.textContent=read.label;
    });
  }

  function setPhase(next){
    phase=next;frameAge=0;
    document.body.classList.toggle('in-room',next==='play'||next==='transform');
  }

  function clearScene(){
    cleanupScene?.();cleanupScene=null;spell=null;bossFrame=null;activePlayer=null;
    delete host().dataset.demoPaused;
  }

  function exit(){
    if(!run)return;
    clearScene();run=null;game=null;setPhase('idle');lastCues=[];
    updateProfiles(baseForms);
  }

  function start(stage=0,practice=false){
    clearScene();
    run={variant:'b',stage,practice,forms:baseForms.map(form=>({...form,level:0})),playedModes:[],assisted:false};
    lastCues=[];updateProfiles(run.forms);mount();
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
    game=window.HellDemoB.create(run.stage,run.forms.map(form=>({...form})),seed,run.playedModes);
    if(run.stage<3)run.playedModes[run.stage]=game.view().mode;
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
    skipButton.onclick=()=>{
      if(phase==='transform'&&spell.time>0.2){
        const finalPose=window.HellDemoTransform3D.timeline.duration-.50;
        updateSpell(Math.max(0,finalPose-spell.time));
      }
    };
    const heading=game.name||stages[run.stage];
    card(heading,game.verb,[button('시작',begin,{next:true})],{roles:true});
    if(run.practice) practiceForms();
    else if(run.forms.some((form,i)=>form.id!==baseForms[i].id)){
      const cause=document.createElement('p');
      cause.className='form-rule';
      cause.textContent=run.forms.filter((form,i)=>form.id!==baseForms[i].id).map(form=>form.name).join(' · ')+
        (run.stage===3?'의 힘이 마녀의 세 주문을 바꿉니다.':'의 힘으로 규칙이 바뀌었습니다.');
      panel.prepend(cause);
    }
    paint();app()?.refreshMusic();
  }

  function practiceForms(){
    const choices=document.createElement('div');
    choices.className='practice-forms';
    for(const [i,current] of run.forms.entries()){
      const select=document.createElement('select'),label=document.createElement('label');
      label.textContent=(i+1)+'P 형태';
      const forms=[baseForms[i],...props.flat().filter(item=>
        (item.role==='공용'||item.role===(i+1)+'P')&&item.id!==run.forms[1-i].id)];
      for(const form of forms) select.add(new Option(form.name,form.id,false,form.id===current.id));
      select.onchange=()=>{
        run.forms[i]={...forms.find(form=>form.id===select.value),level:0};
        updateProfiles(run.forms);mount();
        panel.querySelectorAll('select')[i].focus();
      };
      label.append(select);choices.append(label);
    }
    panel.querySelector('.demo-roles').before(choices);
  }

  function begin(){
    if(phase!=='brief')return;
    setPhase('play');panel.hidden=true;app()?.clearInput();
    app()?.sound(run.stage===3?'boss':'go');paint();
  }

  function paint(result,snapshot){
    window.Hell3D.withPlayfield(ctx,()=>game.draw(ctx,result,spell),{wide:true});
    const value=Math.round(100*Math.min(1,Math.max(0,game.progress())));
    timer.textContent=Math.max(0,remaining).toFixed(1)+'초';
    timer.parentElement.classList.toggle('low',remaining<5);
    progress.setAttribute('aria-valuenow',String(value));
    progress.firstElementChild.style.transform='scaleX('+value/100+')';
    debugButton.hidden=phase!=='play'||!app()?.passMode();
    if(phase==='play'){
      setCues(game.cues());
      const view=snapshot??game.view(),front=run.stage===3?view.sectors[view.stage]:view;
      if(run.stage===3&&view.phase!=='active')activePlayer=null;
      else if(front.prompt?.player!==undefined&&front.prompt.key){
        const next=front.prompt.player;
        if(activePlayer!==null&&next!==activePlayer)app()?.sound(next===0?'relaySword':'relayWand');
        activePlayer=next;
      }
    }
  }

  function result(outcome){
    if(phase!=='play')return;
    setPhase('result');debugButton.hidden=true;app()?.clearInput();
    if(app()?.passMode()){
      const status=outcome==='win'?'실제 결과 · 성공':outcome==='lose'?'실제 결과 · 실패':'시뮬레이션 결과를 선택하세요.';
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
    setPhase('summary');
    const win=outcome==='win';
    app()?.sound(win?'win':'lose');
    if(run.stage<3&&!win){
      beginSpell();
      return;
    }
    if(run.stage===3)paint(outcome);
    if(run.practice){
      card(win?'연습 성공':'연습 종료',game.name,[
        button('다시 연습',mount,{next:true}),
        button('관문 선택',()=>app()?.showMinigames(),{secondary:true}),
      ]);
      return;
    }
    if(run.stage===3){
      if(win){
        const names=run.forms.map(form=>form.name+(form.level?' +'+form.level:'')).join(' · ');
        card('마녀의 결계 돌파!',names+(run.assisted?' · 디버그 사용':''),[
          button('다시 플레이',()=>start(),{next:true}),
          button('타이틀로',()=>app()?.title(),{secondary:true}),
        ]);
      }else{
        setPhase('defeat');
        cleanupScene=window.HellDemoScenes.defeat(host(),()=>start());
      }
      return;
    }
    run.forms=run.forms.map(form=>({...form,level:form.level+1}));
    updateProfiles(run.forms);
    card('관문 돌파', '두 물건의 형태를 유지하고 강화 +1을 얻었습니다.', [
      button(run.stage===2?'마녀에게 도전':'다음 관문',advance,{next:true}),
    ]);
  }

  function beginSpell(){
    spell=createSpell(run.stage,run.forms);
    setPhase('transform');app()?.clearInput();setCues(['','']);
    panel.hidden=true;debugButton.hidden=true;skipButton.hidden=false;
    timer.parentElement.hidden=true;
    spellStatus.textContent='마녀가 나타나 '+(spell.player+1)+'P에게 리버스 인외 빔을 겨눕니다.';
    paint();
  }

  function updateSpell(dt){
    const {cast,impact,bind,duration}=window.HellDemoTransform3D.timeline;
    const previous=spell.time;
    const t=seekSpell(spell,previous+dt).time;
    if(previous<cast&&t>=cast)app()?.sound('spell');
    if(previous<impact&&t>=impact){
      app()?.sound('hit');updateProfiles(run.forms,spell.player);
      spellStatus.textContent=(spell.player+1)+'P의 영혼이 몸에서 빠져나왔습니다.';
    }
    if(previous<bind&&t>=bind){
      run.forms[spell.player]={...spell.result,level:0};
      updateProfiles(run.forms);app()?.sound('note2');
      spellStatus.textContent=(spell.player+1)+'P의 영혼이 '+spell.result.name+'에 깃들었습니다.';
    }
    paint();
    if(t<duration)return;
    app()?.clearInput();
    if(run.practice){
      setPhase('summary');skipButton.hidden=true;
      card('변신 완료',(spell.player+1)+'P · '+spell.result.name,[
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
    const changed=battle.forms.some((f,i)=>run.forms[i].id!==f.id||run.forms[i].level!==f.level);
    if(changed)run.forms=battle.forms.map(form=>({...form}));
    if(changed||soul!==(prior?.soul??-1))updateProfiles(run.forms,soul);
    if(battle.phase!==prior?.phase){
      if(battle.phase==='turn')app()?.sound(battle.turn?.direction===1?'turnLeft':'turnRight');
      if(battle.phase==='spell')app()?.sound('witchCurse');
      if(battle.phase==='finishing')app()?.sound('wardBreak');
    }
    if(effect){
      const before=prior?.phase==='spell'?prior.spellTime:0;
      const {cast,impact,bind}=window.HellDemoTransform3D.timeline;
      if(before<cast&&time>=cast)app()?.sound('spell');
      if(before<impact&&time>=impact)app()?.sound('hit');
      if(before<bind&&time>=bind)app()?.sound('note2');
    }
    if(prior&&battle.totalDone>prior.done)app()?.sound('coin');
    bossFrame={phase:battle.phase,spellTime:time,done:battle.totalDone,soul};
    remaining=battle.timeLeft;
  }

  function update(dt,input,elapsed=dt,render=true){
    if(!run||host().hasAttribute('data-demo-paused'))return;
    if(phase==='transform'){updateSpell(elapsed);return;}
    frameAge+=dt;
    if(phase==='play'){
      let outcome,snapshot;
      if(run.stage===3){
        outcome=game.tick(dt,input,elapsed);
        snapshot=game.view();
        syncBoss(snapshot);
      }else{
        const step=Math.min(dt,remaining);
        remaining=Math.max(0,remaining-step);
        const previous=game.progress();
        outcome=game.tick(step,input);
        if(!outcome&&game.progress()>previous)app()?.sound(['coin','hit','door'][run.stage]);
        if(!outcome&&remaining<=0)outcome='lose';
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
    const held=player=>({...player,action:false,up:false,down:false,left:false,right:false});
    const continuous={p1:held(input.p1),p2:held(input.p2)};
    const step=elapsed/count;
    // Slower GPUs may present fewer frames. Consume a key edge once while
    // moving the mechanisms and timing the players' holds in real seconds.
    for(let i=0;i<count&&phase==='play';i++)update(step,i===0?input:continuous,step,i===count-1);
  }

  function suspend(paused){
    if(!run)return;
    host().toggleAttribute('data-demo-paused',paused);
    cleanupScene?.suspend?.(paused);
  }

  window.HellDemoCampaign=Object.freeze({
    props,stages,start,update,advanceFrame,exit,suspend,selectForm,eligibleForms,createSpell,seekSpell,
    get stage(){return run?.stage??0;},
    inspect(){return run?{...run,phase,remaining,playedModes:run.playedModes.slice(),forms:run.forms.map(form=>({...form}))}:null;},
  });
})();
