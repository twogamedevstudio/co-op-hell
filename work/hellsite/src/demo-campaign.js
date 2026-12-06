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
  const chapterTitles=['미친 폭주 광차','펄펄 대장간','지하 감옥','마녀의 회전 결계'];
  const chapterIcons=['rail','anvil','key','ward'];
  const routeNames=['광차','대장간','감옥','결계'];
  const actionKeys=['SPACE','ENTER'];
  const openingTime=1.2;
  const briefReadTime=.36;
  const trailingConfirmFrames=10;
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
  let run, phase='idle', game, remaining=0, frameAge=0, briefFrames=0, ctx, route, opening=0, beatTime=0, lastBeat='';
  let timer, progress, panel, debugButton, skipButton, spellStatus, spell, bossFrame, activePlayer, lastCues=[];
  let room, track, beat, beatLabel, beatMark, drawnResult, lastTransform;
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
      const name=row.querySelector('.player-name b'), level=row.querySelector('.player-level');
      name.textContent=i===soulPlayer?'영혼':form.name;
      level.hidden=!form.level;
      level.textContent=form.level?'+'+form.level:'';
      if(i===soulPlayer)row.dataset.soul='';
      else delete row.dataset.soul;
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
    phase=next;frameAge=0;briefFrames=0;
    document.body.classList.toggle('in-room',['play','transform','upgrade'].includes(next));
    if(host().firstElementChild)host().firstElementChild.dataset.campaignPhase=next;
  }

  function hideBeat(){
    beat.hidden=true;beatTime=0;lastBeat='';
  }

  function showBeat(kind,label,title,time=0){
    const key=kind+'/'+title;
    if(lastBeat!==key){
      lastBeat=key;beat.dataset.kind=kind;
      beatLabel.textContent=label;beatMark.replaceChildren(part('strong',title));
    }
    beat.hidden=false;beatTime=time;
  }

  function updateBeat(elapsed){
    if(beatTime>0){
      beatTime-=elapsed;
      if(beatTime<=0)hideBeat();
    }
  }

  function updatePlayers(tasks=[]){
    profileRows().forEach((row,i)=>{
      if(tasks[i])row.dataset.task=tasks[i];
      else delete row.dataset.task;
    });
  }

  function tickOpening(elapsed){
    opening=Math.max(0,opening-elapsed);
    if(!opening){
      delete room.dataset.opening;
      showBeat('go',chapterTitles[run.stage],run.stage===0?'탑승!':'시작!',.58);
      app()?.sound('go');paint();return;
    }
    const title=String(Math.ceil(3*opening/openingTime));
    if(lastBeat!=='count/'+title){
      showBeat('count',chapterTitles[run.stage],title);app()?.sound('count');
    }
  }

  function clearScene(){
    spell=null;bossFrame=null;activePlayer=null;
    witchDialogue?.clear();witchDialogue=null;lastWitchLine='';
    app()?.stopWitchLine?.();
    cartHUD?.clear();aimHUD?.clear();app()?.cartWheels?.(0);
    cartHUD=null;cartGuide=null;cartAudio=null;aimHUD=null;upgrade=null;lastSfx=0;
    opening=0;beatTime=0;lastBeat='';drawnResult=undefined;updatePlayers();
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
    route=Array(stages.length).fill('');
    lastCues=[];lastTransform=null;mount();
  }

  function button(label,onClick,{secondary=false,next=false}={}){
    const el=document.createElement('button');
    el.type='button';el.className='pop-action'+(secondary?' secondary':'');
    if(next)el.dataset.demoNext='';
    el.textContent=label;el.onclick=onClick;
    return el;
  }

  const icon=name=>'<svg aria-hidden="true"><use href="#ic-'+name+'"/></svg>';
  const part=(tag,text)=>Object.assign(document.createElement(tag),{textContent:text});

  function card(heading,body,actions,{layout='result',tone='neutral',kicker='원정 기록'}={}){
    const brief=layout==='brief';
    panel.hidden=false;panel.replaceChildren();
    panel.dataset.tone=tone;
    panel.dataset.layout=layout;
    const head=document.createElement('div');
    head.className='demo-card-head';
    const crest=document.createElement('span');
    crest.className='demo-crest';crest.innerHTML=icon(brief?chapterIcons[run.stage]:tone==='win'?'check':tone==='lose'?'close':'ward');
    const copy=document.createElement('div');
    copy.append(part('small',kicker),part('h2',heading));
    if(body)copy.append(part('p',body));
    if(brief&&lastTransform){
      const tag=part('span',(lastTransform.player+1)+'P → '+lastTransform.name+' 변신');
      tag.className='demo-transformation';copy.append(tag);
    }
    head.append(crest,copy);panel.append(head);
    if(brief)panel.append(briefRoles());
    const footer=document.createElement('div');
    footer.className='demo-actions';footer.append(...actions);panel.append(footer);
    if(actions.some(action=>'demoNext' in action.dataset)){
      const shortcuts=document.createElement('span');
      shortcuts.className='demo-shortcuts';
      shortcuts.append(part('kbd','SPACE'),part('span','/'),part('kbd','ENTER'));
      footer.append(shortcuts);
    }
  }

  function briefRoles(){
    const state=game.view();
    const tools=window.HellFormTools;
    const forms=run.forms;
    const action=(i,label)=>[actionKeys[i],label,tools.key(i,tools.inputFor(forms[i])).slice(actionKeys[i].length).trim()];
    const context=(i,verb,fallback)=>{
      const form=forms[i],name=tools.nameOf(form)+' · ';
      const label=tools.label(form,verb,fallback);
      return label.startsWith(name)?label.slice(name.length):label;
    };
    const relay=[0,1];
    let movement,abilities;
    if(run.stage===0){
      movement=[['W/S · A/D','속도 · 선로'],['방향키','1인칭 조준']];
      abilities=state.actionLabels.map((label,i)=>i?label:label+' · 도약');
    }else if(run.stage===1){
      movement=[['A/D','함께 돌리기'],['← →','함께 돌리기']];
      abilities=relay.map(i=>context(i,'forgeHit','동시 단조'));
    }else if(run.stage===2){
      const labels=[['간수 제압','간수 수색'],['금빛 홈 정렬','민트 핀 해제'],['고리 걸기','고리 걸기']][state.mode];
      const verbs=[['ghost','scout'],['dial','pin'],['soulGrip','soulGrip']][state.mode];
      const move=state.mode===2?'함께 수송':'이동';
      movement=[['WASD',move],['방향키',move]];
      abilities=relay.map(i=>context(i,verbs[i],labels[i]));
      if(state.mode===0)relay.reverse();
    }else{
      movement=[['W/S','속도'],['← →','선로 전환']];
      abilities=[context(0,'cart','돌파')+' · 도약',context(1,'cart','지원 사격')];
    }
    const group=document.createElement('div');group.className='demo-roles';
    for(const i of relay){
      const row=document.createElement('div'),identity=part('b',(i+1)+'P');
      row.dataset.player=String(i+1);
      row.append(identity);
      for(const [key,label,gesture] of [movement[i],action(i,abilities[i])]){
        const task=document.createElement('span');task.className='demo-task';
        const copy=part('span',label);
        if(gesture){
          const instruction=part('small',gesture);
          instruction.className='demo-gesture';copy.append(instruction);
        }
        task.append(part('kbd',key),copy);row.append(task);
      }
      group.append(row);
    }
    return group;
  }

  function updateRoute(){
    track.innerHTML=stages.map((stage,i)=>{
      const status=route[i];
      return '<span class="demo-stop" data-state="'+status+'"'+(i===run.stage?' aria-current="step"':'')+
        ' aria-label="'+(i+1)+'관문 '+stage+(status==='win'?' 성공':status==='lose'?' 실패':'')+'">'+
        icon(status==='win'?'check':status==='lose'?'close':chapterIcons[i])+'<small>0'+(i+1)+'</small><b>'+routeNames[i]+'</b></span>';
    }).join('');
  }

  function mount(){
    clearScene();
    const seed=Math.floor(Math.random()*0x100000000)>>>0;
    game=window.HellDemoB.create(run.stage,run.forms.map(form=>({...form})),seed,undefined,
      run.practice&&run.section?{start:run.section}:undefined);
    updateProfiles(run.forms);
    remaining=game.duration;setPhase('brief');
    host().innerHTML='<section class="demo-room" aria-label="'+stages[run.stage]+'"><div class="demo-room-header">'+
      '<div class="demo-track" role="group" aria-label="원정 진행"></div><div class="demo-room-tools">'+
      '<span class="demo-time" role="timer" aria-label="남은 시간">'+icon('clock')+'<b></b></span><button class="demo-debug" type="button" hidden>디버그 결과 선택</button>'+
      '<button class="spell-skip" type="button" hidden>연출 건너뛰기</button></div></div><div class="demo-stage"><canvas class="demo-canvas" width="960" height="540" aria-label="미니게임 화면"></canvas>'+
      '<span class="spell-status" role="status"></span><div class="demo-beat" hidden><small></small><div class="demo-beat-mark"></div></div><div class="demo-card"></div></div>'+
      '<div class="demo-progress" role="progressbar" aria-label="관문 진행률" aria-valuemin="0" aria-valuemax="100"><i></i></div></section>';
    room=host().querySelector('.demo-room');
    room.dataset.campaignPhase=phase;
    room.dataset.chapter=run.stage;
    track=host().querySelector('.demo-track');
    updateRoute();
    beat=host().querySelector('.demo-beat');
    beatLabel=host().querySelector('.demo-beat small');
    beatMark=host().querySelector('.demo-beat-mark');
    ctx=host().querySelector('canvas').getContext('2d');
    timer=host().querySelector('.demo-time b');
    progress=host().querySelector('.demo-progress');
    panel=host().querySelector('.demo-card');
    debugButton=host().querySelector('.demo-debug');
    debugButton.onclick=()=>result(null);
    spellStatus=host().querySelector('.spell-status');
    skipButton=host().querySelector('.spell-skip');
    witchDialogue=window.HellWitchDialogue.mount(room);
    if(run.stage===0){
      room.classList.add('cart-room');
      progress.setAttribute('aria-hidden','true');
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
    const objective=['탑승 · 해골 수문장 돌파','회전판 정렬 · 합동 강타','열쇠 3개 · '+(run.stage===2?game.view().mission.rule:''),'정면의 결계마다 2회 성공'][run.stage];
    const kicker=(run.practice?'연습':'원정')+'  /  0'+(run.stage+1);
    card(chapterTitles[run.stage],objective,[button('시작',begin,{next:true})],{layout:'brief',kicker});
    if(run.practice) practiceForms();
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
        if(lastTransform?.player===i)lastTransform=null;
        mount();
        panel.querySelectorAll('select')[i].focus();
      };
      label.append(select);choices.append(label);
    }
    panel.append(choices);
  }

  function begin(){
    if(phase!=='brief')return;
    lastTransform=null;
    setPhase('play');panel.hidden=true;app()?.clearInput();
    if(run.stage===3){
      app()?.sound('boss');
      showBeat('count','최종 관문','3');
    }else if(!run.scenario){
      opening=openingTime;room.dataset.opening='';
      showBeat('count',chapterTitles[run.stage],'3');app()?.sound('count');
    }else app()?.sound('go');
    paint();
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
    drawnResult=result;
    if(run.stage===3&&!snapshot)snapshot=game.view();
    const cue=phase==='transform'?spell.witchTalk:phase==='play'&&run.stage===3?snapshot.witchTalk:null;
    presentWitchLine(cue);
    window.Hell3D.withPlayfield(ctx,()=>{
      if(run.stage===3&&snapshot.phase==='countdown'&&result===undefined)window.HellDemoWitch3D.draw(ctx,{...snapshot,countdown:null});
      else game.draw(ctx,result,spell,{upgrade});
    },{wide:true});
    const value=Math.round(100*Math.min(1,Math.max(0,game.progress())));
    timer.textContent=Math.max(0,remaining).toFixed(1)+'초';
    timer.parentElement.classList.toggle('low',remaining<5);
    progress.setAttribute('aria-valuenow',String(value));
    progress.firstElementChild.style.transform='scaleX('+value/100+')';
    debugButton.hidden=phase!=='play'||!!opening||!app()?.passMode()||!!run.scenario;
    if(cartHUD){
      const state=snapshot??game.view();
      const visualPhase=opening?'brief':phase;
      cartHUD.draw(state,cartGuide.current,visualPhase);
      aimHUD.draw(state,visualPhase);
      if(visualPhase==='play')updatePlayers(state.phase==='boarding'
        ? [0,1].map(i=>state.boardingCues?.[i]?'board':'aboard')
        : ['live','live']);
      return;
    }
    if(phase==='play'&&!opening){
      setCues(game.cues());
      const view=snapshot??game.view(),front=run.stage===3?view.sectors[view.stage]:view;
      updatePlayers(run.stage===3&&view.phase!=='active'?[]:[0,1].map(i=>{
        const prompt=front.prompts?.[i]??(front.prompt?.player===i?front.prompt:null);
        return prompt?.ready?'ready':'live';
      }));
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
    opening=0;delete room.dataset.opening;hideBeat();setCues(['','']);updatePlayers();
    setPhase('result');debugButton.hidden=true;app()?.clearInput();
    if(app()?.passMode()&&!run.scenario){
      const status=outcome==='win'?'실제 결과 · 성공':outcome==='lose'?'실제 결과 · 실패':null;
      card('디버그 결과 선택',status,[
        button('성공 처리',()=>settle('win',true),{next:true}),
        button('실패 처리',()=>settle('lose',true),{secondary:true}),
      ],{layout:'debug'});
      return;
    }
    settle(outcome);
  }

  function settle(outcome,assisted=false){
    if(phase!=='result')return;
    run.assisted||=assisted;
    const win=outcome==='win';
    route[run.stage]=outcome;updateRoute();
    timer.parentElement.hidden=true;
    if(run.stage===0&&assisted)game.finishAs(outcome);
    if(run.stage===0)app()?.cartWheels?.(0);
    app()?.sound(win?'win':'lose');
    if(run.stage<3){
      if(!win){
        beginSpell();
        showBeat('lose','마녀의 저주','관문 실패',1.15);
        return;
      }
      upgrade=window.HellDemoUpgrade3D.create(run.forms);
      setPhase('upgrade');panel.hidden=true;skipButton.hidden=true;setCues(['','']);
      showBeat('win',chapterTitles[run.stage],'관문 돌파');
      paint();
      return;
    }
    setPhase('summary');
    paint(outcome);
    if(!win){
      run.forms=game.view().forms;
      setPhase('defeat');
      const actions=[
        button('결계 재도전',()=>{route[run.stage]='';mount();begin();},{next:true}),
        button('처음부터 다시',()=>start(0,false,null,null,run.losses),{secondary:true}),
      ];
      if(run.practice)actions.push(button('관문 선택',()=>app()?.showMinigames(),{secondary:true}));
      card('결계 봉쇄','현재 형태와 강화를 유지합니다.',actions,{tone:'lose',kicker:'최종 관문  /  실패'});
      return;
    }
    if(run.practice){
      card('연습 성공',game.name,[
        button('다시 연습',mount,{next:true}),
        button('관문 선택',()=>app()?.showMinigames(),{secondary:true}),
      ],{tone:'win',kicker:'최종 관문  /  성공'});
      return;
    }
    const names=game.view().forms.map(form=>form.name+(form.level?' +'+form.level:'')).join(' · ');
    card('결계 돌파!',names+(run.assisted?' · 디버그 사용':''),[
      button('다시 플레이',()=>start(),{next:true}),
      button('타이틀로',()=>app()?.title(),{secondary:true}),
    ],{tone:'win',kicker:'원정 완료  /  04'});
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
      showBeat('upgrade','쌍둥이의 무기 강화',run.forms.map((form,i)=>(i+1)+'P  +'+form.level).join('    /    '));
    }
    paint();
    if(!done)return;
    upgrade=null;hideBeat();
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
      lastTransform={player:spell.player,name:spell.result.name};
      updateProfiles(run.forms);app()?.sound('note2');
      spellStatus.textContent=(spell.player+1)+'P → '+spell.result.name;
    }
    paint();
    if(t<duration)return;
    app()?.clearInput();
    if(run.practice){
      setPhase('summary');skipButton.hidden=true;
      hideBeat();
      card(spell.victory?'강화와 변신 완료!':'변신 완료',(!spell.victory&&run.stage===1?'뒤틀린 미완성 칼날 · ':'')+(spell.player+1)+'P · '+spell.result.name,run.scenario?practiceActions():[
        button('이 형태로 다시 연습',mount,{next:true}),
        button('관문 선택',()=>app()?.showMinigames(),{secondary:true}),
      ],{tone:spell.victory?'win':'lose',kicker:spell.victory?'관문 돌파':'관문 실패'});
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
      if(battle.phase==='active'&&prior?.phase==='countdown'){
        showBeat('go',chapterTitles[3],'시작!',.58);
        app()?.sound('go');
      }
    }
    if(battle.phase==='countdown'&&battle.countdown!==prior?.countdown){
      showBeat('count','최종 관문',String(battle.countdown));
      app()?.sound('count');
    }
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
    updateBeat(elapsed);
    if(phase==='transform'){updateSpell(elapsed);return;}
    if(phase==='upgrade'){updateUpgrade(elapsed);return;}
    if(opening){tickOpening(elapsed);return;}
    frameAge+=elapsed;
    if(phase==='brief')briefFrames++;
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
        const previous=game.progress();
        const step=run.stage===2||previous>=1?dt:Math.min(dt,remaining);
        outcome=game.tick(step,input);
        snapshot=game.view();
        remaining=run.stage===2?snapshot.state.timeLeft:Math.max(0,remaining-step);
        if(!outcome&&run.stage===2&&game.progress()>previous)app()?.sound('door');
        if(run.stage!==2&&!outcome&&remaining<=0&&game.progress()<1)outcome='lose';
      }
      for(const event of snapshot.sfxEvents??[]){
        if(event.serial<=lastSfx)continue;
        lastSfx=event.serial;
        app()?.sound?.(event.sound);
      }
      if(render||outcome)paint(undefined,snapshot);
      if(outcome)result(outcome);
    }else if((input.p1.action||input.p2.action)&&
      (phase==='brief'?briefFrames>trailingConfirmFrames&&frameAge>=briefReadTime:frameAge>=.18)){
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

  function redraw(){
    if(run&&(phase!=='play'||opening||host().hasAttribute('data-demo-paused')))paint(drawnResult);
  }

  window.HellDemoCampaign=Object.freeze({
    props,stages,start,update,advanceFrame,exit,suspend,redraw,eligibleForms,createSpell,createFailureSpell,seekSpell,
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
