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
  // Story-only forms are separate from the classic 3×5 random spell pool.
  const seasonForms=[prop('magnet','자석','1P','pull'),prop('drum','큰북','2P','echo'),
    prop('umbrella','우산','2P','guard'),prop('pan','프라이팬','1P','flip')];
  const findProp=id=>seasonForms.find(f=>f.id===id)??props.flat().find(f=>f.id===id);
  const stages = ['미친 폭주 광차','대장간','지하 감옥','마녀의 회전 결계'];
  const objectives=['같은 방향 · 함께 점프!','돌리기 → 놓기 → 두드리기','사다리 짝 잇기','결계 3개 깨기'];
  const chapterTitles=['미친 폭주 광차','펄펄 대장간','지하 감옥','마녀의 회전 결계'];
  const chapterIcons=['rail','anvil','key','ward'];
  // The key opens the door. The short action beside the portrait describes what happens inside.
  const gateRoles=[
    ['A D · 이동','← → · 이동'],
    ['왼쪽 손잡이','오른쪽 손잡이'],
    ['숫자 발판','글자 발판'],
    ['금빛 신호','민트 신호'],
  ];
  const quickRoles={
    barrelBlast:['조준 후 떼기','통에 불붙이기'],
    ghostTether:['줄 당기기','번개 쏘기'],
    lanternLabyrinth:['금빛에 베기','보석 비추기'],
    steamSluice:['파랄 때 베기','빗장 식히기'],
    shieldVolley:['방패로 막기','방패 뒤에서 쏘기'],
    sledGale:['고리로 조종','뒤에서 밀기'],
    magnetCrane:['붙여 옮기기','둥지 펴기'],
    ghostDrum:['당겼다 놓기','초록 원에 쿵!'],
    duckParade:['오리 부르기','우산 씌우기'],
    cakeFlight:['금빛에 뒤집기','접시에 착지'],
    bladePrism:['금빛에 베기','빛 이어 주기'],
    runeAnvil:['고리에 베기','룬 띄우기'],
    blinkSlash:['포탈로 도약','등 뒤에 포탈'],
    meteorParry:['유성 반사','유성 받기'],
    twinSeal:['검 문양 꾹','마법 문양 꾹'],
    bellSwing:['금빛에 놓기','별 아래 그물'],
    melodyRelay:['짧은 음 베기','긴 음 끝까지 꾹'],
    shadowPuppet:['가로 맞추기','높이 맞추기'],
    candySpan:['달려서 점프','다리 들어 주기'],
    breezeKite:['조준하고 베기','높이 맞추기'],
    barrelBalance:['시소 고정','수평일 때 톡'],
    shadowStage:['귀 돌리기','그림자 맞추기'],
    shieldSpring:['방패로 받기','높이 뜨면 톡'],
    ropeRescue:['잡히면 놓기','조준하고 꾹'],
    steamGarden:['덩굴 자르기','금빛에 놓기'],
    starLift:['별에 고정','꾹 눌러 상승'],
    poleRail:['같은 기호 꾹','자석 극 바꾸기'],
    booEcho:['금빛 박자','민트 박자'],
    duckDive:['별에 맞춰 베기','우산으로 멈추기'],
    cakeRally:['서브와 마무리','받아서 놓기'],
  };
  const routeNames=['광차','대장간','감옥','결계'];
  const body=window.HellBodyParts;
  const openingTime=1.2,bossOpening=2.7;
  const briefReadTime=.32, resultReadTime=.9;
  const unlockFill=.85, unlockDrain=.45, unlockRelease=.32;
  // A losing autoplay shows a few seconds of real fumbling, then drains the rest of the clock in about loseFinish seconds.
  const loseGrace=7, loseFinish=6;
  const exodia=['rightArm','torso','leftArm','rightLeg','leftLeg'];
  const exodiaSpot={rightArm:[0,0],torso:[1,0],leftArm:[2,0],rightLeg:[.5,1],leftLeg:[1.5,1]};
  const partEffect=id=>id==='torso'?'5초 정지':id.endsWith('Arm')?'행동 +18%':'이동 +15%';
  const baseForms = [prop('sword','검','1P','cut'),prop('wand','지팡이','2P','cast')];
  const formsFor=mutations=>mutations.map((id,i)=>({...(
    id?findProp(id):baseForms[i]),level:0}));
  const activeForms=()=>formsFor(body?.activeState.get().mutations??[null,null]);
  const host = () => document.getElementById('runView');
  const app = () => window.HellApp;
  const profileRows = () => [...document.querySelectorAll('.player-ctl')];
  const shownPortraits=new WeakMap();
  const faceArt=()=>window.Hell3D?.faceArt?.()??'';
  let profileState;
  let run, phase='idle', game, remaining=0, ctx, route, opening=0, beatTime=0, lastBeat='';
  let played=[],playSeconds=0;
  let timer, timeGauge, progress, panel, skipButton, spellStatus, spell, bossFrame, activePlayer, lastCues=[];
  let room, track, beat, beatLabel, beatMark, drawnResult;
  let cardReadRemaining=0, cardPaintPending=false;
  let preview, reward, combine, upgrade, cartHUD,cartGuide,cartAudio, unlock;
  let witchDialogue, lastWitchLine='', spellSerial=0, lastSfx=0;
  let drawing=true;
  let hitStop=0,impactOutcome=null,hitStopInput=null;
  const edgeKeys=['action','press','release','freeze','left','right','up','down'];
  function bufferEdges(acc,src){
    if(!src)return acc;
    const out=acc||{p1:{},p2:{}};
    for(const seat of ['p1','p2']){
      const s=src[seat];if(!s)continue;
      for(const k of edgeKeys)if(s[k])out[seat][k]=true;
    }
    return out;
  }
  function applyEdges(src,buf){
    if(!buf)return src;
    const out={...src};
    for(const seat of ['p1','p2'])out[seat]={...(src?.[seat]||{}),...buf[seat]};
    return out;
  }

  function eligibleForms(stage,player,forms){
    const rule=stage===0&&window.HellCartCrossfire?window.HellCartCrossfire.formId:window.HellFormTools.family;
    const current=rule(forms[player],player);
    return props[stage].filter(item=>
      (item.role==='공용'||item.role===(player+1)+'P')&&!forms.some(form=>form.id===item.id)&&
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
    const reducedMotion=!!(window.HellDisplay?.lowMotion??window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);
    return {
      player,forms,props:props[stage],result,eligibleIds,reducedMotion,
      order:spotlightOrder(eligibleIds,result.id,reducedMotion,spotlightRandom),focusId:null,time:0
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

  const legacyFailures=[
    [[0,'pickaxe'],[0,'rope'],[1,'lantern'],[1,'crystal']],
    [[1,'torch'],[1,'bucket'],[0,'hammer']],
    [[0,'shield'],[0,'barrel'],[1,'key']],
  ];
  function createFailureSpell(stage,forms,loss,random=Math.random){
    const schedule=legacyFailures[stage],start=loss%schedule.length;
    for(const [player,id] of [...schedule.slice(start),...schedule.slice(0,start)]){
      const result=eligibleForms(stage,player,forms).find(item=>item.id===id);
      if(result)return createSpell(stage,forms,random,{player,result});
    }
  }

  function updateProfiles(forms,soulPlayer=-1,moods=[]){
    const art=faceArt();
    profileState={forms,soulPlayer,moods,art};
    profileRows().forEach((row,i)=>{
      const form=forms[i], portrait=row.querySelector('.player-portrait');
      const name=row.querySelector('.player-name b'), level=row.querySelector('.player-level');
      const bare=soulPlayer===2||i===soulPlayer;
      name.textContent=bare?'영혼':form.name;
      level.hidden=!form.level;
      level.textContent=form.level?'+'+form.level:'';
      if(bare)row.dataset.soul='';
      else delete row.dataset.soul;
      const mood=moods[i]||(bare?'lose':'idle');
      const id=[art,mood,bare?'soul':form.id,form.level||0,body?.activeState.get().parts[i].join(',')??''].join('/');
      const shown=shownPortraits.get(portrait);
      if(shown?.id===id&&shown.url===portrait.src)return;
      const canvas=document.createElement('canvas');
      canvas.width=canvas.height=180;
      if(bare)window.HellDemoArt.face(canvas.getContext('2d'),i,90,90,134,mood);
      else window.HellDemoArt.portrait(canvas.getContext('2d'),form,i,mood);
      portrait.src=canvas.toDataURL('image/png');
      const buddy=unlock?.labels[i].querySelector('.unlock-buddy');
      if(buddy)buddy.src=portrait.src;
      shownPortraits.set(portrait,{id,url:portrait.src});
    });
  }

  function refreshProfiles(){
    if(profileState&&profileState.art!==faceArt())
      updateProfiles(profileState.forms,profileState.soulPlayer,profileState.moods);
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

  // Keep the departing frame for a few beats. Only the canvas fades, so the next controls respond immediately.
  function dissolve(next){
    const c=ctx?.canvas;
    if(!c?.isConnected||!c.animate||(window.HellDisplay?.lowMotion??window.matchMedia('(prefers-reduced-motion: reduce)').matches))return;
    if(!(['combine','partLoss','transform'].includes(next)&&['result','parts','upgrade'].includes(phase))&&
       !(phase==='combine'&&next==='play'))return;
    const copy=document.createElement('canvas');
    copy.className='demo-canvas last-scene';copy.setAttribute('aria-hidden','true');
    copy.width=c.width;copy.height=c.height;
    copy.getContext('2d').drawImage(c,0,0);
    c.after(copy);
    const fade=copy.animate([{opacity:1},{opacity:0}],{duration:255,easing:'ease-in-out',fill:'both'});
    fade.onfinish=fade.oncancel=()=>copy.remove();
  }

  function setPhase(next){
    dissolve(next);
    phase=next;
    hitStop=0;impactOutcome=null;hitStopInput=null;
    document.body.classList.toggle('in-room',['play','transform','combine','partLoss'].includes(next));
    if(next!=='play')freezeControls();
    if(host().firstElementChild)host().firstElementChild.dataset.campaignPhase=next;
  }

  function hideBeat(){
    beat.hidden=true;beatTime=0;lastBeat='';
  }

  function showBeat(kind,label,title,time=0){
    if(run?.endless&&phase==='combine'&&kind==='win')title='완전체!';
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

  const branchOf=stage=>run?.branches?.[stage]??null;
  const classicStage=()=>branchOf(run?.stage)?null:run?.stage;
  const chapterTitle=()=>branchOf(run.stage)?.title??chapterTitles[run.stage];
  function chapterIcon(stage,branch=branchOf(stage)){
    const id=branch?.icon;
    return id&&document.getElementById('ic-'+id)?id:chapterIcons[stage];
  }

  function tickOpening(elapsed,render=true){
    opening=Math.max(0,opening-elapsed);
    if(classicStage()===3){
      if(!opening){
        skipButton.hidden=true;
        syncBoss(game.view());
      }
      if(render)paint();
      return;
    }
    if(!opening){
      delete room.dataset.opening;
      const go=classicStage()===0?(run.endless?'출발!':'탑승!'):'시작!';
      showBeat('go',chapterTitle(),go,.58);
      app()?.sound('go');paint();return;
    }
    const title=String(Math.ceil(3*opening/openingTime));
    if(lastBeat!=='count/'+title){
      showBeat('count',chapterTitle(),title);app()?.sound('count');
    }
  }

  function clearScene(){
    spell=null;bossFrame=null;activePlayer=null;
    witchDialogue?.clear();witchDialogue=null;lastWitchLine='';
    app()?.stopWitchLine?.();
    cartHUD?.clear();app()?.cartWheels?.(0);
    cartHUD=null;cartGuide=null;cartAudio=null;reward=null;combine=null;upgrade=null;preview=null;unlock=null;lastSfx=0;
    opening=0;beatTime=0;lastBeat='';drawnResult=undefined;updatePlayers();
    delete host().dataset.demoPaused;
  }

  function exit(){
    if(!run)return;
    if(window.HellPlayerFeedback?.visible)window.HellPlayerFeedback.close();
    played=[];
    const restore=run.restoreBody;
    clearScene();run=null;game=null;setPhase('idle');lastCues=[];
    if(restore)restore();else body?.activeState.reset();
    const strip=document.getElementById('partsStrip');if(strip)strip.hidden=true;
    updateProfiles(baseForms);
  }

  const records=()=>run.practice||run.qa||run.single||run.duel?null:window.HellRecords;

  function playTime(dt){
    playSeconds+=dt;
    records()?.tick(dt);
  }

  function remember(outcome){
    if(!window.HellPlayerFeedback||run.assisted||run.qa||run.practice&&!run.single&&!run.duel)return;
    const {stage,stageSeed}=run,view=game.view();
    const gameId=game.branchId??(stage===3?'witch':'gate-'+(stage+1));
    const forms=(view.forms??run.forms).map(form=>form.id);
    const state=body.clone(body.activeState.get());
    const settings=roomSettings(branchOf(stage),view.sectors?.map(s=>s.branchId??null));
    let image;
    const item={gameId,mode:run.endless?'endless':run.single||run.duel?'single':'story',
      outcome,online:!!app()?.online,seconds:Math.round(playSeconds),forms,needed:view.sectors?.length??view.needed,
      preview:()=>image||=boardShot(stage,forms,stageSeed,state,settings)};
    played=[item,...played.filter(other=>other.gameId!==gameId)];
  }

  function openFeedback(){
    if(!feedbackAction())return;
    unlock?.pointers.forEach(set=>set.clear());
    window.HellPlayerFeedback.open(played.slice());
    app()?.online?.feedback();
  }

  const feedbackAction=()=>played.length&&!run.assisted&&window.HellPlayerFeedback?openFeedback:null;

  function start(stage=0,practice=false,scenario=null,losses=[0,0,0],state=body?.createState(),{branch,successPath,mutationPath,autoplay=null,outcome=null,quickStart=false,duel=false,bossBranches=null,seed=body?.randomSeed()??0,qa=false}={}){
    clearScene();
    played=[];
    body?.activeState.set(state);
    const forced=!practice&&(stage!==0||branch!==undefined||successPath||mutationPath||bossBranches||quickStart);
    run={variant:'b',seed:seed>>>0,cycle:state?.cycle??0,stage,practice,qa,duel,scenario,forms:activeForms(),losses,
      assisted:!!(scenario||autoplay||outcome||forced||app()?.passMode()),branches:[],
      bossBranches:bossBranches?bossBranches.slice(0,3):null,
      forcedBranch:branch,successPath,mutationPath,autoplay,autoplayTime:0,autoplayRush:null,pendingOutcome:outcome};
    if(body&&window.HellBranchGames&&!practice){
      run.successPath=successDraw(run.seed);
      for(const i of [0,1,2]){
        chooseSuccess(run.successPath,i,successPath?.[i]);
        chooseSuccess(run.successPath,i,bossBranches?.[i]);
      }
      if(stage<3)chooseSuccess(run.successPath,stage,branch);
    }
    records()?.begin('story');
    route=Array(stages.length).fill('');
    lastCues=[];mount();if(quickStart)begin();else autoBegin();
  }

  function startQA({stage,state,seed,branch=null,bossBranches}){
    if(run)exit();
    const restore=body.activeState.isolate();
    start(stage,true,null,undefined,state,{qa:true,seed,branch,bossBranches});
    run.restoreBody=restore;
  }

  function duel(seed=body.randomSeed()){
    if(run)exit();
    const restore=body.activeState.isolate(),cycle=body.cycleForSeed(seed);
    const games=window.HellBranchGames,state=body.preset('oneFail',cycle);
    const bossBranches=successDraw(seed);
    for(const stage of [1,2])if(!(seed&1<<(stage-1))||!bossBranches[stage])
      bossBranches[stage]=games.pick(stage,state,seed);
    start(3,true,null,[0,0,0],body.preset('mid',cycle),{duel:true,bossBranches,seed});
    run.restoreBody=restore;
  }

  function single(id,seed=body.randomSeed()){
    const meta=window.HellBranchGames.get(id);
    if(!meta)return;
    if(run)exit();
    const restore=body.activeState.isolate();
    const parts=body.createState(meta.cycle);
    parts.mutations=meta.forms.map((form,i)=>body.MUTATIONS[form]?.seat===i?form:null);
    start(meta.stage,true,null,[0,0,0],parts,{branch:id,seed});
    run.single=id;run.restoreBody=restore;updateRoute();
    const strip=document.getElementById('partsStrip');if(strip)strip.hidden=true;
  }

  function startEndless({autoplay=null,outcome=null,seed}={}){
    if(run)exit();
    const restoreBody=body.activeState.isolate();
    let word=seed>>>0;
    if(seed!==undefined)body.activeState.set(body.createState(body.cycleForSeed(seed)));
    const draw=seed===undefined?Math.random:()=>{
      word=(Math.imul(word,1664525)+1013904223)>>>0;
      return word/4294967296;
    };
    run={variant:'b',seed,endless:window.HellEndless.create(window.HellBranchGames,body,draw),restoreBody,
      assisted:!!(autoplay||outcome||app()?.passMode()),
      forms:baseForms.slice(),branches:[],losses:[],autoplay,pendingOutcome:outcome,autoplayTime:0};
    records()?.begin('endless');
    route=[];lastCues=[];nextEndless();
  }

  function nextEndless(){
    const round=run.endless.next();
    run.curseFrom=run.forms.slice();
    run.round=round;run.stage=round.stage;run.forcedBranch=round.branch;run.branches=[];
    run.bossBranches=round.bossBranches;
    run.forms=round.forms.map((id,i)=>({...baseForms[i],id,name:window.HellFormTools.nameOf(id)??body.MUTATIONS[id]?.name??id,level:0}));
    body.activeState.get().mutations=round.forms.map((id,i)=>body.MUTATIONS[id]?.seat===i?id:null);
    mount();
  }

  function button(label,onClick,{secondary=false,next=false}={}){
    const el=document.createElement('button');
    el.type='button';el.className='pop-action'+(secondary?' secondary':'');
    if(next){el.dataset.demoNext='';el.setAttribute('aria-keyshortcuts','Space Enter');}
    el.textContent=label;el.onclick=onClick;
    return el;
  }

  const icon=name=>'<svg aria-hidden="true"><use href="#ic-'+name+'"/></svg>';
  const part=(tag,text)=>Object.assign(document.createElement(tag),{textContent:text});
  function inputPart(tag,text){
    const el=part(tag,window.HellTouchControls?.cue?.(text)??text);
    el.dataset.inputCue=text;
    return el;
  }

  function card(heading,description,actions,{layout='result',tone='neutral',kicker='원정 기록',crest:mark,media=[]}={}){
    const brief=layout==='brief',online=app()?.online,feedback=feedbackAction();
    if(online&&layout==='result')actions=online.results(phase,button);
    if(layout==='result'&&feedback)actions.push(button('피드백',feedback,{secondary:true}));
    cardReadRemaining=brief&&body?0:layout==='result'?resultReadTime:briefReadTime;
    cardPaintPending=!brief||!body;
    panel.hidden=false;panel.replaceChildren();
    delete panel.dataset.finish;
    panel.dataset.tone=tone;
    panel.dataset.layout=layout;
    const head=document.createElement('div');
    head.className='demo-card-head';
    const crest=document.createElement('span');
    crest.className='demo-crest';crest.innerHTML=icon(mark??(brief?chapterIcon(run.stage):tone==='win'?'check':tone==='lose'?'close':'ward'));
    const copy=document.createElement('div');
    if(!brief)copy.append(part('small',kicker));
    copy.append(part('h2',heading));
    if(description)copy.append(part('p',description));
    head.append(crest,copy);
    if(brief){
      const stamp=part('strong',run.endless?run.endless.state.round+'R':run.practice?'한 판':(run.stage+1)+' / 4');
      stamp.className='gate-index';head.append(stamp);
      if(feedback&&played[0].outcome==='lose'){
        const previous=button('피드백',feedback,{secondary:true});
        previous.title='이전 판 피드백';
        head.append(previous);
      }
    }
    panel.append(head);
    if(brief){
      preview=window.HellStageDemo?.mount(run.stage,run.forms,branchOf(run.stage)?.id);
      if(preview)panel.append(preview.element);
    }
    panel.append(...media);
    if(layout==='parts')return;
    const footer=document.createElement('div');
    footer.className='demo-actions';footer.append(...actions);panel.append(footer);
    if(!brief&&actions.some(action=>'demoNext' in action.dataset)){
      const shortcuts=document.createElement('span');
      shortcuts.className='demo-shortcuts';
      shortcuts.append(inputPart('kbd','SPACE'));
      if(!online)shortcuts.append(part('span','/'),inputPart('kbd','ENTER'));
      footer.append(shortcuts);
    }
  }

  function finishStamp(kind,earned,total,timing){
    panel.dataset.finish=kind;
    const head=panel.firstElementChild;
    const badge=part('div','');badge.className='finish-stamp';
    badge.setAttribute('role','img');
    if(kind==='single'){
      badge.setAttribute('aria-label',total+'개 중 '+earned+'개 획득');
      for(let i=0;i<total;i++){
        const spark=vector('svg',{viewBox:'0 0 40 40','aria-hidden':'true'});
        spark.append(vector('path',{d:'M20 2 25.45 13 38.1 15 29 24 31 37 20 31 9 37 11 24 1.9 15 14.55 13Z'}));
        if(i<earned)spark.classList.add('earned');
        spark.style.setProperty('--delay',(.08*i+.14)+'s');badge.append(spark);
      }
      if(timing){
        const clock=part('b','');clock.innerHTML=icon('clock')+timing;badge.append(clock);
        badge.setAttribute('aria-label',badge.getAttribute('aria-label')+' · '+timing);
      }
    }else{
      badge.setAttribute('aria-label',earned+'승 · 최고 '+total+'승');
      badge.append(part('b',earned+'승'),part('em','최고 '+total+'승'));
    }
    head.append(badge);
    const footer=panel.querySelector('.demo-actions'), first=footer.querySelector('[data-demo-next]');
    first?.focus?.({preventScroll:true});
    return badge;
  }

  function vector(tag,attributes){
    const el=document.createElementNS('http://www.w3.org/2000/svg',tag);
    for(const [name,value] of Object.entries(attributes))el.setAttribute(name,value);
    return el;
  }

  function gateUnlock(){
    const root=part('div','');root.className='gate-unlock';
    root.setAttribute('role','group');
    root.setAttribute('aria-label','두 사람이 함께 꾹 눌러 성문 열기');
    const ring=vector('svg',{viewBox:'0 0 120 120','aria-hidden':'true',class:'unlock-ring'});
    const arcs=[1,0].map((sweep,i)=>{
      const d='M60 112A52 52 0 0 '+sweep+' 60 8';
      const fill=vector('path',{d,class:'unlock-fill','data-player':String(i+1),pathLength:'1','stroke-dasharray':'1 1','stroke-dashoffset':'1'});
      ring.append(vector('path',{d,class:'unlock-track',pathLength:'1'}),fill);
      return fill;
    });
    const seal=vector('g',{class:'unlock-seal'});
    seal.append(
      vector('rect',{class:'unlock-bolt',x:'27',y:'67',width:'16',height:'6',rx:'2'}),
      vector('rect',{class:'unlock-bolt',x:'77',y:'67',width:'16',height:'6',rx:'2'}),
      vector('path',{class:'unlock-shackle',d:'M49 58V48a11 11 0 0 1 22 0v10'}),
      vector('rect',{class:'unlock-body',x:'42',y:'56',width:'36',height:'28',rx:'5'}),
      vector('path',{class:'unlock-hole',d:'M60 63a4.2 4.2 0 0 1 2.1 7.8V77h-4.2v-6.2A4.2 4.2 0 0 1 60 63Z'}));
    ring.append(seal);
    const branch=branchOf(run.stage);
    const roles=branch?(quickRoles[branch.id]??branch.rolesFor(run.forms)):gateRoles[run.stage];
    const portraits=profileRows();
    const labels=['SPACE','ENTER'].map((key,i)=>{
      const label=part('span','');label.className='unlock-label';label.dataset.player=String(i+1);
      const seat=part('b',(i+1)+'P');seat.append(part('small',run.forms[i]?.name??baseForms[i].name));
      const role=inputPart('span',roles[i]);
      role.className='unlock-role';
      const keyCue=inputPart('kbd',key+' 꾹'),touchCue=part('kbd','여기 꾹');
      keyCue.className='unlock-key-cue';touchCue.className='unlock-touch-cue';
      const portrait=portraits[i]?.querySelector('.player-portrait');
      if(portrait?.src){
        const buddy=document.createElement('img');buddy.className='unlock-buddy';buddy.alt='';buddy.src=portrait.src;
        label.append(buddy);
      }
      if(app()?.online&&app().online.seat!==i){
        keyCue.textContent=touchCue.textContent='파트너';
        delete keyCue.dataset.inputCue;
      }
      if(i===run.justChanged)label.dataset.changed='';
      label.append(seat,role,keyCue,touchCue);
      const other=app()?.online&&app().online.seat!==i;
      label.setAttribute('aria-label',(i+1)+'P '+(other?'파트너':key+' 길게 눌러 준비')+' · '+(branch?branch.rolesFor(run.forms)[i]:roles[i]));
      return label;
    });
    delete run.justChanged;
    root.append(labels[0],ring,labels[1]);
    const state={fill:[0,0],pointers:[new Set(),new Set()],release:-1,root,arcs,seal,labels};
    root.onpointerdown=e=>{
      if(e.pointerType==='mouse'&&e.button!==0)return;
      const box=root.getBoundingClientRect(),seat=e.clientX<box.left+box.width/2?0:1;
      if(app()?.online&&app().online.seat!==seat)return;
      state.pointers[seat].add(e.pointerId);try{root.setPointerCapture(e.pointerId);}catch{}e.preventDefault();
    };
    root.onpointerup=root.onpointercancel=root.onlostpointercapture=e=>{
      for(const pointers of state.pointers)pointers.delete(e.pointerId);
    };
    unlock=state;
    return root;
  }

  function updateUnlock(dt,input){
    const state=unlock;
    if(state.release>=0){
      state.release-=dt;
      if(state.release<0)begin();
      return;
    }
    [input.p1,input.p2].forEach((p,i)=>{
      const holding=!!(p.held||p.action)||!app()?.online&&state.pointers[i].size>0,before=state.fill[i];
      state.fill[i]=holding?Math.min(1,before+dt/unlockFill):Math.max(0,before-dt/unlockDrain);
      state.arcs[i].setAttribute('stroke-dashoffset',String(1-state.fill[i]));
      state.labels[i].classList.toggle('holding',holding);
      state.labels[i].classList.toggle('full',state.fill[i]>=1);
      if(before<1&&state.fill[i]>=1)app()?.sound('confirm');
    });
    const charge=(state.fill[0]+state.fill[1])/2;
    state.seal.style.opacity=String(.55+.45*charge);
    state.seal.style.filter='drop-shadow(0 0 '+(1+9*charge).toFixed(1)+'px #ffe6a6)';
    if(state.fill[0]<1||state.fill[1]<1)return;
    state.root.dataset.state='open';
    app()?.sound('pinLock');
    if(!app()?.online&&(window.HellDisplay?.lowMotion??window.matchMedia?.('(prefers-reduced-motion: reduce)').matches))begin();
    else state.release=unlockRelease;
  }

  function updatePartsStrip(){
    const strip=document.getElementById('partsStrip');
    if(!body||!strip)return;
    if(run?.single||run?.duel){strip.hidden=true;return;}
    const state=body.activeState.get();
    strip.hidden=false;strip.replaceChildren();
    for(const [i,list] of state.parts.entries()){
      if(i===1)strip.append(part('b','부위 '+body.count()+'/10'));
      const seat=part('span',(i+1)+'P'), mutation=body.MUTATIONS[state.mutations[i]];
      const found=list.map(id=>body.PARTS[id].name).join(', ');
      seat.setAttribute('role','img');
      seat.setAttribute('aria-label',(i+1)+'P · '+(found||'회수한 부위 없음')+(mutation?' · '+mutation.name:''));
      if(mutation)seat.title=mutation.name+' · '+mutation.badge;
      for(const id of body.ORDER){
        const pip=part('i','');
        pip.classList.toggle('lit',list.includes(id));
        pip.title=body.PARTS[id].name+' · '+(list.includes(id)?'회수':'미회수');
        pip.innerHTML=icon(body.PARTS[id].icon);
        seat.append(pip);
      }
      strip.append(seat);
    }
    strip.classList.toggle('complete',body.isComplete());
    strip.title=body.isComplete()?(run?.endless?'완전체':'진엔딩 조건 완성!'):'신체 부위 회수';
  }

  function freezeControls(freeze){
    for(const i of [0,1]){
      const control=document.getElementById('touchFreeze'+(i+1));if(control)control.hidden=!(freeze?.charges?.[i]>0);
    }
  }

  function updateRoute(previousLives){
    if(run.qa){
      track.textContent='QA · '+chapterTitle();track.title='SEED '+run.seed;
      return;
    }
    if(run.duel){
      track.innerHTML='<span class="demo-stop" aria-current="step">'+icon('ward')+'<b>마녀전</b></span>';
      return;
    }
    if(run.single){
      const info=window.HellBranchGames.get(run.single);
      track.innerHTML='<span class="demo-stop" aria-current="step">'+icon(info.icon)+'<b>한 판 · '+info.title+'</b></span>';
      return;
    }
    if(run.endless){
      const {round,lives,cleared,score,bestWins}=run.endless.state;
      track.setAttribute('aria-label',round+'라운드, 목숨 '+lives+'개, '+cleared+'승, 최고 '+bestWins+'승');
      const hearts=Array.from({length:3},(_,n)=>{
        const shift=n===lives&&previousLives>lives?'lost':n===lives-1&&previousLives<lives?'gained':'';
        return '<i class="'+(n<lives?'full':'empty')+'"'+(shift?' data-life="'+shift+'"':'')+'>'+icon('heart')+'</i>';
      }).join('');
      track.innerHTML='<span class="marathon"><strong>'+round+'R</strong><b>'+hearts+'</b><strong>'+cleared+'승</strong><em>최고 '+bestWins+'승</em></span>';
      track.title=score+'점';
      return;
    }
    track.title=`${body?.CYCLES[run.cycle]} · SEED ${run.seed}`;
    const boards=body&&bossBoardBranches();
    track.innerHTML=`<b class="seed-chip">${run.cycle+1}회차</b>`+stages.map((stage,i)=>{
      const status=route[i], branch=boards?window.HellBranchGames.get(boards[i]):branchOf(i);
      return '<span class="demo-stop" data-state="'+status+'"'+(i===run.stage?' aria-current="step"':'')+(branch?' data-branch="'+branch.id+'"':'')+
        ' aria-label="'+(i+1)+'관문 '+(branch?.title??stage)+(status==='win'?' 성공':status==='lose'?' 실패':'')+'">'+
        icon(status==='win'?'check':status==='lose'?'close':chapterIcon(i,branch))+'<small>0'+(i+1)+'</small><b>'+(branch?.routeName??routeNames[i])+'</b></span>';
    }).join('');
  }

  const successDraw=seed=>[0,1,2].map(stage=>window.HellBranchGames.pickSuccess(stage,seed));
  function chooseSuccess(path,stage,id){
    if(id!==null&&!window.HellBranchGames.get(id)?.success)return;
    const other=id?path.indexOf(id):-1;
    if(other>=0)path[other]=path[stage];
    path[stage]=id;
  }

  function routeBranch(stage,state,seed,successPath,mutationPath){
    const games=window.HellBranchGames;
    if(!games||stage>2)return null;
    if(stage===0||!state.mutations.some(Boolean))return successPath?successPath[stage]:games.pickSuccess(stage,seed);
    return mutationPath?.[stage]??games.pick(stage,state,seed);
  }

  function pickBranch(){
    const games=window.HellBranchGames;
    if(!body||!games||!run.endless&&run.stage>2)return null;
    if(run.endless||run.forcedBranch!==undefined)return games.get(run.forcedBranch);
    return games.get(routeBranch(run.stage,body.activeState.get(),run.seed,run.successPath,run.mutationPath));
  }

  function bossBoardBranches(state=body?.activeState.get(),recorded=run?.branches,explicit=run?.bossBranches,seed=run?.seed){
    const games=window.HellBranchGames;
    if(!games)return null;
    return [0,1,2].map(i=>{
      if(explicit&&explicit[i]!==undefined)return explicit[i]||null;
      if(recorded&&recorded[i]!==undefined)return recorded[i]?.id??null;
      return state?routeBranch(i,state,seed,run?.successPath,run?.mutationPath):null;
    });
  }

  function roomSettings(branch,bossBranches){
    return {interference:run.stage===3,boardRewards:!!body&&!run.endless&&!run.duel,
      ...(run.endless&&{endless:true,duration:run.round.duration,needed:run.round.needed}),
      ...(branch&&{branchId:branch.id}),...(bossBranches&&{bossBranches})};
  }

  function mount(){
    clearScene();
    playSeconds=0;
    if(run.stage===3&&!run.endless&&body&&!run.bossEntryBody){
      run.bossEntryBody=body.clone(body.activeState.get());
      run.bossEntryForms=run.forms.map(form=>({...form}));
    }
    const seed=!body||run.seed===undefined?Math.floor(Math.random()*0x100000000)>>>0:
      body.stageSeed(run.seed,run.endless?run.endless.state.round:run.stage);
    run.stageSeed=seed;
    const branch=pickBranch();
    run.branches[run.stage]=branch;
    const bossBranches=classicStage()===3?(run.endless?run.bossBranches:bossBoardBranches()):null;
    game=window.HellDemoB.create(run.stage,run.forms.map(form=>({...form})),seed,undefined,roomSettings(branch,bossBranches));
    updateProfiles(run.forms);
    updatePartsStrip();
    remaining=game.duration;setPhase('brief');
    host().innerHTML='<section class="demo-room" aria-label="'+(branch?.title??stages[run.stage])+'"><div class="demo-room-header">'+
      '<div class="demo-track" role="group" aria-label="원정 진행"></div><div class="demo-room-tools">'+
      '<span class="demo-time" role="timer" aria-label="남은 시간">'+icon('clock')+'<b></b></span>'+
      '<button class="spell-skip" type="button" hidden>연출 건너뛰기</button></div></div>'+
      '<div class="demo-time-gauge" role="meter" aria-label="남은 시간" aria-valuemin="0"><i></i></div>'+
      '<div class="demo-stage"><canvas class="demo-canvas" width="960" height="540" aria-label="미니게임 화면"></canvas>'+
      '<span class="spell-status" role="status"></span><div class="demo-beat" hidden><small></small><div class="demo-beat-mark"></div></div><div class="demo-card"></div></div>'+
      '<div class="demo-progress" role="progressbar" aria-label="관문 진행률" aria-valuemin="0" aria-valuemax="100"><i></i></div></section>';
    room=host().querySelector('.demo-room');
    room.dataset.campaignPhase=phase;
    room.dataset.chapter=run.stage;
    if(branch)room.dataset.branch=branch.id;
    track=host().querySelector('.demo-track');
    updateRoute();
    beat=host().querySelector('.demo-beat');
    beatLabel=host().querySelector('.demo-beat small');
    beatMark=host().querySelector('.demo-beat-mark');
    ctx=host().querySelector('canvas').getContext('2d');
    timer=host().querySelector('.demo-time b');
    timeGauge=host().querySelector('.demo-time-gauge');
    progress=host().querySelector('.demo-progress');
    panel=host().querySelector('.demo-card');
    spellStatus=host().querySelector('.spell-status');
    skipButton=host().querySelector('.spell-skip');
    witchDialogue=window.HellWitchDialogue.mount(room);
    if(classicStage()===0){
      room.classList.add('cart-room');
      progress.setAttribute('aria-hidden','true');
      cartHUD=window.HellCartHUD.mount(room);
      cartGuide=window.HellCartHUD.guide();
      game.setAutopilot(run.scenario??run.autoplay);
      setCues(['','']);
    }
    skipButton.onclick=()=>app()?.online?app().online.choice('skip'):skipScene();
    if(run.endless){beginEntranceCurse(0);app()?.refreshMusic();return;}
    if(run.qa){panel.hidden=true;beginPlay();}
    else showBriefing();
    app()?.refreshMusic();
  }

  function skipScene(){
      if(phase==='play'&&opening&&classicStage()===3)tickOpening(opening);
      else if(phase==='partLoss')updateLoss(combine.duration-combine.time);
      else if(phase==='combine')updateCombine(combine.duration-combine.time);
      else if(phase==='upgrade')updateUpgrade(upgrade.duration-upgrade.time);
      else if(phase==='transform'){
        const end=spell.victory?window.HellDemoTransform3D.timeline.duration:window.HellWitchFailure.duration();
        updateSpell(Math.max(0,end-spell.elapsed));
      }
  }

  function beginEntranceCurse(player){
    // Only changed seats need a transformation. Avoid replaying the same form or enchanting an empty stage.
    while(player<2&&run.forms[player].id===run.curseFrom[player]?.id)player++;
    if(player===2){
      run.curseFrom=null;spell=null;presentWitchLine(null);updateProfiles(run.forms);
      spellStatus.textContent='';timer.parentElement.hidden=false;setPhase('brief');showBriefing();
      autoBegin();return;
    }
    run.justChanged=player;
    const result=run.forms[player];
    updateProfiles(run.curseFrom);
    beginSpell({entrance:true,victory:true,player,forms:run.curseFrom.slice(),props:[result],result,
      eligibleIds:[result.id],order:[result.id],focusId:null,time:0,
      reducedMotion:(window.HellDisplay?.lowMotion??window.matchMedia('(prefers-reduced-motion: reduce)').matches)});
  }

  function showBriefing(){
    const branch=branchOf(run.stage);
    const objective=branch?'':objectives[run.stage];
    card(chapterTitle(),objective,[gateUnlock()],{layout:'brief'});
    if(run.scenario)begin();else paint();
  }

  // A room launched with autoplay or a forced outcome opens its gate on its own once no other gate is running.
  function autoBegin(){
    if(phase==='brief'&&(run.autoplay||run.pendingOutcome))begin();
  }

  function presenter(launch){
    if(!body||run?.endless)return null;
    const section=part('fieldset','');section.className='presenter-setup';
    section.append(part('legend','시연 빠른 설정'));
    function field(name,items){
      const label=part('label',name),select=part('select','');
      for(const [id,text] of items)select.add(new Option(text,id));
      label.append(select);section.append(label);return select;
    }
    const cycle=field('회차',body.CYCLES.map((label,i)=>[String(i),label]));
    const live=run&&body.clone(body.activeState.get());
    cycle.value=String(live?.cycle??body.getCycle());
    const preset=field('부위',[['fresh','초기 0/10'],['oneFail','1실패·변이 4/10'],['mid','중반 6/10'],['nearTrue','진엔딩 직전 8/10'],['full','완전체 10/10']]);
    const mutations=baseForms.map((form,i)=>field((i+1)+'P',[['',form.name],
      ...Object.values(body.MUTATIONS).filter(m=>m.seat===i).map(m=>[m.id,m.name])]));
    let livePreset;
    if(live){
      livePreset=Array.from(preset.options).find(({value})=>body.count(body.preset(value))===body.count(live))?.value;
      if(!livePreset){
        livePreset='current';preset.add(new Option('현재 부위 '+body.count(live)+'/10',livePreset));
      }
      preset.value=livePreset;
    }
    const selectedBody=()=>{
      const state=live&&preset.value===livePreset&&(live.cycle===Number(cycle.value)||livePreset==='current')?body.clone(live):body.preset(preset.value,Number(cycle.value));
      state.cycle=Number(cycle.value);return state;
    };
    const syncMutations=()=>selectedBody().mutations.forEach((id,i)=>{mutations[i].value=id??'';});
    const games=window.HellBranchGames;
    const branches=(games?.LIST??[]).map(item=>typeof item==='string'?item:item?.id).filter(id=>games.get(id))
      .map(id=>({...games.get(id),id}));
    const stage=field('관문',[...stages.map((name,i)=>[String(i),name]),
      ...branches.map(meta=>['branch:'+meta.id,(meta.stage+1)+'관문 분기 · '+meta.title])]);
    const currentBranch=branchOf(run?.stage)?.id;
    stage.value=currentBranch?'branch:'+currentBranch:String(run?.stage??0);
    syncMutations();
    const branchFor=value=>branches.find(meta=>'branch:'+meta.id===value)??null;
    preset.onchange=()=>{if(!branchFor(stage.value))syncMutations();};
    cycle.onchange=()=>{
      const meta=branchFor(stage.value);
      if(!meta){syncMutations();return;}
      if(meta.success)return;
      const next=branches.find(b=>!b.success&&b.stage===meta.stage&&b.cycle===Number(cycle.value));
      stage.value=next?'branch:'+next.id:String(meta.stage);
      stage.onchange();
    };
    stage.onchange=()=>{
      const meta=branchFor(stage.value);
      if(!meta){syncMutations();return;}
      if(!meta.success)cycle.value=String(meta.cycle);
      games.requiredForms(meta.id).forEach(([id],i)=>{mutations[i].value=id===baseForms[i].id?'':id;});
    };
    function selection(){
      const runCycle=Number(cycle.value), state=selectedBody(), meta=branchFor(stage.value);
      state.mutations=mutations.map(select=>select.value||null);
      state.failures=Math.max(state.failures,state.mutations.filter(Boolean).length);
      return {stage:meta?meta.stage:Number(stage.value),state,branch:meta?.id??null,cycle:runCycle};
    }
    section.launchWith=(extra={})=>{
      const choice=selection();
      body.setCycle(choice.cycle);
      launch(choice.stage,choice.state,{branch:choice.branch,...extra});
    };
    section.append(button('관문 이동',()=>section.launchWith()));
    return section;
  }

  let shotCanvas,thumbCanvas;
  function mapShot(mapShots,seed,stage,branch,state,boards=null){
    const bossBoards=stage===3?bossBoardBranches(state,null,boards,seed):null;
    const partKey=(state.parts??[]).map(list=>list.join(',')).join('|');
    const forms=formsFor(state.mutations),key=[faceArt(),stage,branch,...(bossBoards??[]),...forms.map(f=>f.id),partKey].join('/');
    if(mapShots.has(key))return mapShots.get(key);
    const url=boardShot(stage,forms,body.stageSeed(seed,stage),state,
      {interference:stage===3,boardRewards:true,...(branch&&{branchId:branch}),...(bossBoards&&{bossBranches:bossBoards})});
    if(url)mapShots.set(key,url);
    return url;
  }

  function boardShot(stage,forms,seed,state,settings){
    const restore=body.activeState.isolate();
    try{
      body.activeState.set(state);
      shotCanvas??=Object.assign(document.createElement('canvas'),{width:960,height:540});
      thumbCanvas??=Object.assign(document.createElement('canvas'),{width:320,height:180});
      const ctx=shotCanvas.getContext('2d'),thumb=thumbCanvas.getContext('2d');
      const demo=window.HellDemoB.create(stage,forms,seed,undefined,settings);
      for(let i=0;i<6;i++)demo.tick(.05,{p1:{},p2:{}},.05);
      ctx.clearRect(0,0,960,540);
      if(demo.draw(ctx,undefined,null,{showPrompts:false})===false)return '';
      thumb.clearRect(0,0,320,180);thumb.drawImage(shotCanvas,0,0,320,180);
      return thumbCanvas.toDataURL('image/png');
    }catch{return '';}
    finally{restore();}
  }

  function branchMap(launch,back,close,test,restore){
    const games=window.HellBranchGames,live=run&&body.clone(body.activeState.get());
    const root=part('dialog',''),tabs=part('div',''),grid=part('div','');
    const header=part('header',''),tools=part('nav',''),viewport=part('div',''),dock=part('footer','');
    root.className='branch-map';tabs.className='bm-tabs';grid.className='bm-grid';
    root.setAttribute('aria-label','분기 · 조합 마인드맵');
    root.oncancel=e=>{e.preventDefault();back();};
    tabs.setAttribute('role','group');tabs.setAttribute('aria-label','변이 회차');
    tools.className='bm-tools';viewport.className='bm-viewport';dock.className='bm-dock';
    const zoomOut=button('−',()=>zoomAt(scale/1.25)),zoomIn=button('+',()=>zoomAt(scale*1.25));
    zoomOut.setAttribute('aria-label','축소');zoomIn.setAttribute('aria-label','확대');
    tools.append(zoomOut,zoomIn,button('화면 맞춤',fit),button('돌아가기',back),button('닫기',close));
    header.append(part('h2','분기 · 조합 마인드맵'),tabs,tools,
      part('p','QA 한 판 · 선택한 조합 그대로 테스트하고 F2로 메모하세요.'),
      part('small','드래그로 이동 · + / − 버튼으로 확대/축소'));
    const dockShot=part('div',''),copy=part('div',''),dockTag=part('small',''),dockName=part('strong',''),dockCue=part('span','');
    const history=new WeakMap(),shots=new Map();
    const seed=restore?.seed??run?.seed??body.randomSeed();
    const successPath=!restore&&run?.successPath?run.successPath.slice():successDraw(seed);
    const mutationPaths=body.CYCLES.map(()=>[]);
    if(!restore&&run?.mutationPath)mutationPaths[run.cycle]=run.mutationPath.slice();
    for(const i of [0,1,2]){
      const id=restore?.stage===i?restore.branch:restore?restore.bossBranches?.[i]:
        run?.bossBranches?.[i]!==undefined?run.bossBranches[i]:run?.branches[i]?.id??run?.branches[i];
      const meta=games.get(id);
      if(meta&&!meta.success)mutationPaths[meta.cycle][i]=id;
      else chooseSuccess(successPath,i,id);
    }
    if(live)history.set(live,bossBoardBranches(live,run.branches,run.bossBranches).slice(0,run.stage));
    const boardsFor=state=>history.get(state)??null;
    const choices=part('div',''),startButton=button('게임 시작',()=>{
      body.setCycle(cycle);
      launch(selected.stage,body.clone(selection),{branch:selected.branch,quickStart:true,bossBranches:boardsFor(selection),
        seed,successPath:successPath.slice(),mutationPath:mutationPaths[cycle].slice()});
    });
    dockShot.className='bm-shot';copy.className='bm-copy';choices.className='bm-choices';startButton.className='bm-start';
    const actions=part('div','');actions.className='bm-launch';
    actions.append(startButton);
    if(test){
      const qa=button('QA 한 판',()=>test(window.HellQALab.fromMap(selected.card.dataset.node,selected.stage,selected.branch,
        selection,boardsFor(selection),seed)));
      qa.className='bm-qa';actions.append(qa);
    }
    copy.append(dockTag,dockName,dockCue);dock.append(dockShot,copy,choices,actions);
    viewport.append(grid);root.append(header,viewport,dock);
    let cycle=restore?.state.cycle??body.activeState.get().cycle,edges=[],selected,selection,scale=1,fitScale=1,x=0,y=0,drag,dragged=false,fitted=false;
    const clamp=(n,min,max)=>Math.max(min,Math.min(max,n));
    function position(){
      const w=grid.offsetWidth*scale,h=grid.offsetHeight*scale,vw=viewport.clientWidth,vh=viewport.clientHeight;
      const padX=Math.min(w,vw)*.2,padY=Math.min(h,vh)*.2;
      x=clamp(x,padX-w,vw-padX);y=clamp(y,padY-h,vh-padY);
      grid.style.transform=`translate(${x}px,${y}px) scale(${scale})`;
      viewport.style.backgroundPosition=`${x}px ${y}px`;
    }
    function fit(){
      const w=viewport.clientWidth,h=viewport.clientHeight;
      if(!w||!h||!grid.offsetWidth||!grid.offsetHeight)return;
      fitScale=scale=Math.min((w-20)/grid.offsetWidth,(h-16)/grid.offsetHeight);
      x=(w-grid.offsetWidth*scale)/2;y=(h-grid.offsetHeight*scale)/2;fitted=true;position();
    }
    function zoomAt(next,cx=viewport.clientWidth/2,cy=viewport.clientHeight/2){
      next=clamp(next,fitScale*.7,Math.max(2,fitScale*2));
      x=cx-(cx-x)*next/scale;y=cy-(cy-y)*next/scale;scale=next;position();
    }
    viewport.addEventListener('wheel',e=>{
      e.preventDefault();
      const r=viewport.getBoundingClientRect(),unit=e.deltaMode===1?16:e.deltaMode===2?r.height:1;
      zoomAt(scale*Math.exp(-e.deltaY*unit*.0015),e.clientX-r.left,e.clientY-r.top);
    },{passive:false});
    viewport.onpointerdown=e=>{
      if(!e.isPrimary||e.button!==0)return;
      dragged=false;drag={id:e.pointerId,x:e.clientX,y:e.clientY,left:x,top:y};
      if(!e.target.closest('.bm-node'))viewport.setPointerCapture(e.pointerId);
    };
    viewport.onpointermove=e=>{
      if(e.pointerId!==drag?.id)return;
      const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
      if(!dragged&&Math.hypot(dx,dy)<6)return;
      dragged=true;viewport.setPointerCapture(e.pointerId);viewport.classList.add('dragging');
      x=drag.left+dx;y=drag.top+dy;position();
    };
    viewport.onpointercancel=viewport.onpointerup=e=>{
      if(e.pointerId===drag?.id){drag=null;viewport.classList.remove('dragging');}
    };
    viewport.onlostpointercapture=e=>{if(e.target===viewport)viewport.onpointercancel(e);};
    viewport.addEventListener('click',e=>{if(dragged&&e.detail){e.preventDefault();e.stopPropagation();}},true);
    const svg=vector('svg',{class:'bm-lines','aria-hidden':'true'});
    const portraits=new Map();
    function formIcon(form,i){
      const key=[faceArt(),i,form.id,form.level??0].join('/');
      if(!portraits.has(key)){
        try{
          if(form.id===baseForms[i].id)portraits.set(key,window.Hell3D.icon(form.id));
          else{
            const canvas=document.createElement('canvas');canvas.width=canvas.height=72;
            window.HellDemoArt.portrait(canvas.getContext('2d'),form,i);
            portraits.set(key,canvas.toDataURL());
          }
        }catch{portraits.set(key,'');}
      }
      return portraits.get(key);
    }
    function pairButton(state,choose){
      const pair=button('',choose);pair.className='bm-pair';
      formsFor(state.mutations).forEach((form,i)=>{
        const seat=part('span',''),url=formIcon(form,i);
        if(url){const img=new Image();img.src=url;img.alt='';img.draggable=false;seat.append(img);}
        if(i)pair.append(part('i','+'));
        seat.append(form.name);pair.append(seat);
      });
      return pair;
    }
    function showShot(target,url){
      if(!url){target.textContent='미리보기 없음';return;}
      const img=new Image();img.src=url;img.alt='';img.draggable=false;target.replaceChildren(img);
    }
    const samePair=(a,b)=>a.mutations.every((id,i)=>id===b.mutations[i]);
    function select(node,state){
      const changed=selected!==node;
      if(changed&&selected){
        delete selected.card.dataset.selected;selected.main.setAttribute('aria-pressed','false');
        selected.pairs.forEach(pair=>pair.setAttribute('aria-pressed','false'));
      }
      selected=node;selection=state;node.card.dataset.selected='';node.main.setAttribute('aria-pressed','true');
      const url=node.art||mapShot(shots,seed,node.stage,node.branch,state,boardsFor(state));
      showShot(node.shot,url);showShot(dockShot,url);
      dockTag.textContent=node.tag+' · 부위 '+body.count(state)+'/10';dockName.textContent=node.name;dockCue.textContent=node.cue;
      const newPair=!node.states.some(s=>samePair(s,state));
      if(newPair){
        const pair=pairButton(state,()=>select(node,state));
        node.states.push(state);node.pairs.push(pair);node.ports.before(pair);
      }
      if(changed||newPair){
        choices.replaceChildren(...node.states.map(s=>pairButton(s,()=>select(node,samePair(selection,s)?selection:s))));
      }
      node.states.forEach((s,i)=>{
        const active=String(samePair(s,state));
        choices.children[i].setAttribute('aria-pressed',active);node.pairs[i].setAttribute('aria-pressed',active);
      });
    }
    function draw(){
      const box=grid.getBoundingClientRect();
      if(!box.width)return;
      svg.setAttribute('viewBox',`0 0 ${box.width/scale} ${box.height/scale}`);
      svg.replaceChildren();
      for(const {from,to,port,tone,ending,slot} of edges){
        const a=from.getBoundingClientRect(),b=to.getBoundingClientRect(),p=port.getBoundingClientRect();
        const down=ending;
        const x1=((down?p.left+p.width/2:a.right)-box.left)/scale,y1=((down?a.bottom:p.top+p.height/2)-box.top)/scale;
        const x2=((down?b.left+b.width*slot:b.left)-box.left)/scale,y2=((down?b.top:b.top+b.height*slot)-box.top)/scale;
        const mx=(x1+x2)/2,my=(y1+y2)/2;
        const d=`M${x1} ${y1} C${down?x1:mx} ${down?my:y1} ${down?x2:mx} ${down?my:y2} ${x2} ${y2}`;
        svg.append(vector('path',{d,class:tone}),vector('path',{class:tone,d:down?
          `M${x2-4} ${y2-5}l4 5 4 -5`:`M${x2-5} ${y2-4}l5 4 -5 4`}));
      }
    }
    function render(focusKey){
      [...tabs.children].forEach((tab,i)=>tab.setAttribute('aria-pressed',String(i===cycle)));
      edges=[];grid.replaceChildren(svg);
      const fresh=body.createState(cycle);
      const preview=(stage,state)=>routeBranch(stage,state,seed,successPath,mutationPaths[cycle]);
      function advance(before,stage,win){
        const next=body.clone(before);
        history.set(next,[...(boardsFor(before)??[]),preview(stage,before)]);
        if(win){
          for(const seat of [0,1])body.grant(next,seat,body.missing(next,seat)[0]);
        }else{
          const {player,mutation}=body.pickFailureMutation(next,stage);
          body.applyMutation(next,player,mutation.id);
        }
        return next;
      }
      const forge=advance(fresh,0,true),first=advance(fresh,0,false),prison=advance(forge,1,true);
      const kept=advance(first,1,true),second=advance(first,1,false),late=advance(forge,1,false);
      const boss=live?.cycle===cycle&&run.stage===3?live:advance(prison,2,true);
      const final=part('div',''),ends=part('div','');
      final.className='bm-final';ends.className='bm-ends';
      let current;
      function node(key,stage,states,tag,title,cue){
        const state=states[0],branch=preview(stage,state),meta=games.get(branch);
        const name=title??meta?.title??stages[stage];
        const card=part('article',''),ports=part('div',''),shot=part('span','');
        const main=button('',()=>select(info,selected===info?selection:info.state));
        card.className='bm-node';card.dataset.node=key;main.className='bm-main';ports.className='bm-ports';
        const art=title?window.HellArt.url(key==='true'?'true-ending-victory':'outro-witch-shock'):'';
        const info={stage,branch,states:states.slice(),tag,name,cue:cue??meta?.objective??objectives[stage],art,card,main,ports,shot,state,pairs:[]};
        const label=part('small',tag);
        if(!title&&live?.cycle===cycle&&run.stage===stage&&(branchOf(stage)?.id??null)===branch){
          const index=info.states.findIndex(s=>samePair(s,live));
          if(index<0)info.states.push(live);else info.states[index]=live;
          info.state=live;current=info;
          card.setAttribute('aria-current','step');label.append(part('em','현재 위치'));
        }
        main.setAttribute('aria-pressed','false');shot.className='bm-shot';
        showShot(shot,art||mapShot(shots,seed,stage,branch,info.state,boardsFor(info.state)));
        main.append(label,shot,part('strong',name),part('span',info.cue));
        card.append(main);
        for(const choice of info.states){
          const pair=pairButton(choice,()=>select(info,choice));info.pairs.push(pair);card.append(pair);
        }
        const mutation=stage<3&&state.mutations.some(Boolean);
        const pool=mutation?games.LIST.filter(game=>!game.success&&game.cycle===cycle&&game.stage===stage):games.SUCCESS_LIST;
        if(stage<3&&pool.length>(mutation?1:0)){
          const picker=part('select','');
          picker.className='bm-pair';picker.setAttribute('aria-label',`${stage+1}관문 ${mutation?'변이':'검 × 지팡이'}`);
          for(const game of pool)picker.add(new Option(game.title,game.id));
          if(!mutation)picker.add(new Option('클래식 · '+stages[stage],''));
          picker.value=branch??'';
          picker.onchange=()=>{
            if(mutation)mutationPaths[cycle][stage]=picker.value;
            else chooseSuccess(successPath,stage,picker.value||null);
            render(key);
          };
          card.append(picker);
        }
        card.onclick=e=>{if(!e.target.closest('button,select'))main.click();};
        card.append(ports);
        (title?ends:stage===3?final:grid).append(card);
        return info;
      }
      const cartNode=node('cart',0,[fresh],'01 관문');
      const forgeNode=node('forge',1,[forge],successPath[1]?'02 성공 · 검 × 지팡이':'02 클래식'),firstNode=node('first',1,[first],'02 분기');
      const prisonNode=node('prison',2,[prison],successPath[2]?'03 성공 · 검 × 지팡이':'03 클래식'),secondNode=node('second',2,[kept,second],'03 분기');
      const outcomes=[prison,kept,late,second].flatMap(s=>[advance(s,2,true),advance(s,2,false)]);
      const pairs=[boss];
      for(const s of outcomes)if(!pairs.some(p=>samePair(p,s)))pairs.push(s);
      const bossNode=node('boss',3,pairs,'04 최종 관문',null,'지나온 세 판을 다시 봉인하세요');
      function ending(key,preset,title,cue){
        const state=body.clone(boss);state.parts=body.preset(preset,cycle).parts;
        history.set(state,boardsFor(boss));
        return node(key,3,[state],body.count(state)+'/10 보스 진입',title,cue);
      }
      const good=ending('true','full','진엔딩','원래 모습으로 돌아와 합동 공격');
      const normal=ending('normal','mid','일반 엔딩','마녀의 도주');
      final.append(ends);grid.append(final);
      function connect(source,target,tone,label,choice,slot=.5,ending=false){
        const port=button(label,()=>select(target,typeof choice==='function'?choice(selected===source?selection:source.state):choice));port.className='bm-port '+tone;
        source.ports.append(port);edges.push({from:source.card,to:target.card,port,tone,slot,ending});
      }
      const mutation=(state,stage)=>{
        const {player,mutation}=body.pickFailureMutation(state,stage);
        return (player+1)+'P '+mutation.name;
      };
      connect(cartNode,forgeNode,'win','성공 → 부위 +2',forge);
      connect(cartNode,firstNode,'loss','실패 → '+mutation(fresh,0),first);
      connect(forgeNode,prisonNode,'win','성공 · 무변이',prison);
      connect(forgeNode,secondNode,'loss','실패 → '+mutation(forge,1),late,.22);
      connect(firstNode,secondNode,'win','성공 · 1차 변이 유지',kept,.55);
      connect(firstNode,secondNode,'loss','실패 → '+mutation(first,1),second,.84);
      for(const source of [prisonNode,secondNode]){
        connect(source,bossNode,'win','성공 → 결계',s=>advance(s,2,true),source===prisonNode?.2:.65);
        connect(source,bossNode,'loss','실패 → 저주 후 결계',s=>advance(s,2,false),source===prisonNode?.35:.8);
      }
      for(const [target,tone,label] of [[good,'win','부위 10/10'],[normal,'loss','부위 0~9/10']]){
        connect(bossNode,target,tone,label,s=>{
          const state=body.clone(s);state.parts=target.state.parts;history.set(state,boardsFor(s));return state;
        },.5,true);
      }
      const initial=[cartNode,forgeNode,firstNode,prisonNode,secondNode,bossNode,good,normal].find(node=>node.card.dataset.node===(focusKey??restore?.node))??current??cartNode;
      if(restore){
        initial.state=body.clone(restore.state);history.set(initial.state,restore.bossBranches);
        restore=null;
      }
      fitted=false;select(initial,initial.state);fit();draw();
    }
    body.CYCLES.forEach((name,i)=>{
      const tab=button((i+1)+'회차',()=>{cycle=i;render();});tab.title=name;tab.className='bm-tab';tabs.append(tab);
    });
    render();
    const observer=new ResizeObserver(()=>{
      if(!root.isConnected){observer.disconnect();return;}
      if(!fitted){fit();draw();return;}
      const w=viewport.clientWidth,h=viewport.clientHeight;
      if(w&&h&&grid.offsetWidth&&grid.offsetHeight)fitScale=Math.min((w-20)/grid.offsetWidth,(h-16)/grid.offsetHeight);
      position();draw();
    });
    observer.observe(viewport);observer.observe(grid);
    return root;
  }

  function begin(){
    if(phase!=='brief'||window.HellGateIntro?.active)return;
    setPhase('opening');panel.hidden=true;
    paint();
    app().openGate(beginPlay);
  }

  function beginPlay(){
    setPhase('play');
    if(run.pendingOutcome){
      const outcome=run.pendingOutcome;
      run.pendingOutcome=null;
      result(outcome,true);
      return;
    }
    if(classicStage()===3){
      app()?.sound('boss');
      if(!run.qa&&!run.bossPresented){
        run.bossPresented=true;
        opening=bossOpening;skipButton.hidden=false;
        hideBeat();
      }else syncBoss(game.view());
    }else if(!run.scenario&&!run.qa){
      opening=openingTime;room.dataset.opening='';
      showBeat('count',chapterTitle(),'3');app()?.sound('count');
    }else app()?.sound('go');
    paint();
  }

  function presentWitchLine(cue){
    witchDialogue?.draw(cue);
    const line=cue?window.HellWitchDialogue.line(cue):'';
    const key=line?cue.kind+'/'+cue.serial+'/'+cue.step:'';
    if(key===lastWitchLine)return;
    lastWitchLine=key;
    if(line)app()?.witchLine?.(line,cue.kind,cue.step,cue.duration);
    else app()?.stopWitchLine?.();
  }

  function glimmers(scene,time,low,merging){
    const d=scene.ink,t=low?0:time, tau=2*Math.PI;
    const colors=merging?['#ffca82','#a4ffde','#ffe9aa']:['#dc97ff','#b8a1ff','#ffc0c0'];
    for(let i=0;i<39;i++){
      const x=(i%2?-1:1)*(1.6+(i*3.117)%4.4+.19*Math.sin(i*1.31+t*1.64));
      const y=.51+(i*3.73+t*(.4+.06*(i%4)))%3.82,z=-3.62+1.81*Math.cos(i*16.773);
      const r=.017+.012*Math.sin(i+t*4);
      d.box(x,y,z,r,r*2.7,r,{color:colors[i%3],emissive:.83},0,t+i,.24);
    }
    for(const sign of [-1,1])for(let i=0;i<3;i++){
      const x=sign*(3.31+i*.46), y=3.85-.33*i+.11*Math.sin(t*1.88+i), z=-2.23-i*.28;
      d.tube([x,y+.12,z],[x,6,z],.007,.01,'#b69263',4);
      const tint={color:colors[sign<0?0:1],emissive:.52};
      d.tube([x,y-.15,z],[x,y,z],0,.078,tint,5);
      d.tube([x,y,z],[x,y+.15,z],.078,0,tint,5);
    }
    if(!merging||low||!combine.picks.every(Boolean))return;
    const dock=combine.at??window.HellDemoCombine3D.timeline.dock;
    const f=(time-dock+.14)/.97;
    if(f<0||f>1)return;
    for(const sign of [-1,1]){
      const path=u=>[sign*1.95*u,.22+Math.sin(u*Math.PI)*.44,-.1+Math.cos(u*Math.PI)*.26];
      const pts=Array.from({length:13},(_,i)=>path(Math.max(0,f-(12-i)*.025)));
      const energy=Math.sin(Math.PI*f);
      const color={color:colors[sign<0?0:1],emissive:.92};
      d.line(pts,.035*energy,color,4);
      const [x,y,z]=path(f);
      d.ring(x,y,z,.16*energy,.028*energy,color,'xy',10);
      d.box(x,y,z,.14*energy,.14*energy,.11*energy,color,0,t*5,t*9);
    }
  }

  function ceremony(){
    const {canvas,scene}=window.Hell3D.stage(), combining=phase==='combine'||phase==='partLoss';
    const forms=combining?reward.forms:spell.forms, time=combining?combine.time:spell.time;
    const lowMotion=(window.HellDisplay?.lowMotion??window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    const actors=forms.map((form,i)=>({player:i,x:i?1.65:-1.65,y:.12,z:.2,
      size:window.HellDemoModels3D.chamberSize(form,2.15),time,lowMotion}));
    const view={eye:[0,2.35,8.1],target:[0,1.32,0],fov:34};
    const camera=combining?window.HellDemoCombine3D.camera(combine,view,lowMotion):
      window.HellDemoTransform3D.failureCamera(spell,view,lowMotion);
    scene.begin('moon-chapel',camera,time);
    scene.lightCampaign('witch',[0,1,0]);
    glimmers(scene,combining?time:spell.elapsed,lowMotion,combining);
    if(!combining)for(const a of actors)scene.ink.ring(a.x,.056,a.z,1.02,.024,{color:a.player?'#95eada':'#ffd197',emissive:.42},'xz',48);
    if(combining){
      window.HellDemoCombine3D.draw(scene,combine,{actors,lowMotion});
    }else{
      const fx=window.HellDemoTransform3D,appear=Math.max(0,Math.min(1,(time-fx.timeline.impact)/.44));
      const anchor={x:(spell.player?1:-1)*.48,y:.18+(lowMotion?0:.18*Math.sin(appear*Math.PI)),z:.04,
        size:1.57*(lowMotion?1:Math.max(.01,1-(1-appear)**3+.065*Math.sin(appear*Math.PI)))};
      if(appear>0&&fx.showProp(spell,spell.result))window.HellDemoModels3D.prop(scene,spell.result.id,{...anchor,...fx.propLook(spell,spell.result)});
      actors.forEach((pose,i)=>{
        if(fx.showPlayer(spell,i))window.HellDemoModels3D.hero(scene,forms[i],{...pose,
          mood:time<fx.timeline.bind?'shock':spell.victory?'cheer':'win'});
      });
      fx.draw(scene,spell,{actors,anchors:{[spell.result.id]:anchor}});
    }
    scene.end();
    const {left,top,right,bottom}=window.Hell3D.playfieldBounds(ctx);
    ctx.fillStyle='#211a32';ctx.fillRect(left,top,right-left,bottom-top);
    window.Hell3D.present(ctx,canvas);
  }

  function paintClock(snapshot){
    const freeze=phase==='play'&&snapshot.timeFreeze;
    const limit=snapshot.timeLimit??game.duration;
    const left=Math.max(0,remaining),seconds=left.toFixed(1);
    const low=!freeze?.active&&left<=(cartHUD?10:5);
    timer.textContent=freeze?.active?'시간 정지 '+freeze.remaining.toFixed(1)+'초':seconds+'초';
    for(const el of [timer.parentElement,timeGauge]){
      el.classList.toggle('frozen',!!freeze?.active);
      el.classList.toggle('low',low);
    }
    timeGauge.setAttribute('aria-valuemax',String(limit));
    timeGauge.setAttribute('aria-valuenow',seconds);
    timeGauge.setAttribute('aria-valuetext',seconds+'초'+(freeze?.active?' · 시간 정지':''));
    timeGauge.firstElementChild.style.transform='scaleX('+Math.min(1,left/limit)+')';
    freezeControls(freeze);
  }

  function paint(result,snapshot){
    drawnResult=result;
    if(!drawing&&['play','combine','partLoss','transform'].includes(phase)&&!result)return;
    snapshot??=game.view(result);
    const entering=phase==='play'&&classicStage()===3&&opening>0;
    if(entering)snapshot={...snapshot,entrance:1-opening/bossOpening,elapsed:bossOpening-opening,spell:null,witchTalk:null};
    const cinematic=entering||phase==='play'&&snapshot.phase==='finishing';
    if(cinematic)room.dataset.cinematic='';
    else delete room.dataset.cinematic;
    const cue=phase==='transform'?spell.witchTalk:phase==='play'&&classicStage()===3?snapshot.witchTalk:null;
    presentWitchLine(cue);
    const cartLesson=cartGuide?.current;
    const showPrompts=phase==='play'&&!opening;
    const cartPositions=window.Hell3D.withPlayfield(ctx,()=>phase==='combine'||phase==='partLoss'||phase==='transform'&&body
      ?ceremony():game.draw(ctx,result,spell,{upgrade,cartLesson,snapshot,showPrompts}),{wide:true});
    if(phase==='brief'&&window.HellGateIntro)window.HellGateIntro.still(ctx.canvas,0);
    const value=Math.round(100*Math.min(1,Math.max(0,game.progress())));
    paintClock(snapshot);
    progress.setAttribute('aria-valuenow',String(value));
    progress.firstElementChild.style.transform='scaleX('+value/100+')';
    if(cartHUD){
      const state=snapshot;
      const visualPhase=opening?'brief':phase;
      cartHUD.draw(state,cartLesson,visualPhase,cartPositions);
      if(visualPhase==='play')updatePlayers(state.phase==='boarding'
        ? [0,1].map(i=>state.boardingCues?.[i]?'board':'aboard')
        : ['live','live']);
      return;
    }
    if(phase==='play'&&!opening){
      setCues(game.cues());
      const boss=classicStage()===3,view=snapshot??game.view(),front=boss?view.sectors[view.stage]:view;
      updatePlayers(boss&&view.phase!=='active'?[]:[0,1].map(i=>{
        const prompt=front.prompts?.[i]??(front.prompt?.player===i?front.prompt:null);
        return prompt?.ready?'ready':'live';
      }));
      if(run.branches[run.stage]||front.branchId||boss&&view.phase!=='active'||front.work?.simultaneous||(run.stage===2||front.stage===2)&&front.mode===0)activePlayer=null;
      else if(front.prompt?.player!==undefined&&front.prompt.key&&(!front.work||front.prompt.ready)){
        const next=front.prompt.player;
        if(activePlayer!==null&&next!==activePlayer)app()?.sound(next===0?'relaySword':'relayWand');
        activePlayer=next;
      }
    }
  }

  function result(outcome,forced=false){
    if(phase!=='play')return;
    const autoplayed=!!run.autoplay;
    Object.assign(run,{autoplay:null,autoplayTime:0,autoplayRush:null});
    app()?.cartWheels?.(0);
    presentWitchLine(null);
    opening=0;skipButton.hidden=true;delete room.dataset.opening;delete room.dataset.cinematic;hideBeat();setCues(['','']);updatePlayers();
    setPhase('result');app()?.clearInput();
    if(forced){settle(outcome,true);return;}
    if(app()?.passMode()&&!run.scenario&&!autoplayed&&!run.qa){
      const status=outcome==='win'?'실제 결과 · 성공':'실제 결과 · 실패';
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
    remember(outcome);
    records()?.round(win,run.assisted);
    updateProfiles(bossFrame?.appearance??run.forms,-1,win?['cheer','cheer']:['lose','lose']);
    route[run.stage]=outcome;updateRoute();
    timer.parentElement.hidden=true;
    if(classicStage()===0&&assisted)game.finishAs(outcome);
    if(classicStage()===0)app()?.cartWheels?.(0);
    app()?.sound(win?'win':'lose');
    if(run.qa){
      setPhase('summary');panel.hidden=true;paint(outcome);app().qaResult(outcome);
      return;
    }
    if(run.duel){
      const s=game.view();
      setPhase('summary');paint(outcome);
      card(win?'결계 돌파!':'시간 초과',null,[
          button(win?'새 결계':'다시 도전',()=>duel(win?undefined:run.seed),{next:true}),
          button('다른 게임',()=>app().chooseBoard('witch'),{secondary:true}),
          button('타이틀',()=>app().title(),{secondary:true})],{tone:win?'win':'lose',kicker:'마녀전'});
      finishStamp('single',s.sectors.filter(b=>b.sealed).length,3,win?Math.ceil(s.timeLeft)+'초 남음':'');
      return;
    }
    if(run.single){
      const id=run.single,info=window.HellBranchGames.get(id),s=game.view().state;
      setPhase('summary');paint(outcome);
      card(win?'둘이서 해냈다!':'한 번 더!',null,[
          button('다시 하기',()=>single(id),{next:true}),
          button('다른 게임',()=>app().chooseBoard(id),{secondary:true}),
          button('타이틀',()=>app().title(),{secondary:true})],{tone:win?'win':'lose',kicker:info.title});
      finishStamp('single',s.complete,s.needed,win?Math.ceil(s.timeLeft)+'초 남음':'');
      return;
    }
    if(run.endless){
      const before=body.activeState.get(),after=body.clone(before);
      const previousLives=run.endless.state.lives;
      const losses=run.endless.finish(win,after,run.assisted);updateRoute(previousLives);
      if(losses.some(Boolean)){
        const forms=classicStage()===3?game.view().forms:run.forms;
        reward={forms,after};
        combine=window.HellDemoCombine3D.createLoss(forms,losses,before.parts,after.parts);
        setPhase('partLoss');panel.hidden=true;skipButton.hidden=false;paint();
        return;
      }
      if(win&&!body.isComplete()){chooseParts();endlessRewardLabels();return;}
      setPhase('transition');panel.hidden=true;
      app().closeGate(run.endless.state.over?endlessResult:nextEndless);
      return;
    }
    if(run.stage<3){
      if(!win){
        run.losses[run.stage]++;
        if(body){
          const {player,mutation}=body.pickFailureMutation(null,run.stage);
          body.applyMutation(null,player,mutation.id);
          if(run.forms[player].id===mutation.id){
            setPhase('failure');panel.hidden=true;showBeat('lose',chapterTitle(),'실패!',1.15);paint('lose');return;
          }
          const result=activeForms()[player];
          beginSpell({player,result,forms:run.forms.slice(),props:[result],eligibleIds:[result.id],order:[result.id],
            focusId:null,time:0,reducedMotion:(window.HellDisplay?.lowMotion??window.matchMedia('(prefers-reduced-motion: reduce)').matches),mutationId:mutation.id});
          run.forms=activeForms();
        }else beginSpell(createFailureSpell(run.stage,run.forms,run.losses[run.stage]-1));
        showBeat('lose','','실패!',.78);
        return;
      }
      if(body?.isComplete()){
        setPhase('victory');panel.hidden=true;
        showBeat('win',chapterTitle(),'관문 돌파',.58);paint('win');
      }else if(body)chooseParts();
      else{
        upgrade=window.HellDemoUpgrade3D.create(run.forms);
        setPhase('upgrade');panel.hidden=true;skipButton.hidden=false;paint();
      }
      return;
    }
    setPhase('summary');
    panel.hidden=true;
    if(win&&!run.practice){
      app().startOutro();
      return;
    }
    paint(outcome);
    app().closeGate(()=>showBossResult(win));
  }

  function retryBoss(){
    if(run.bossEntryBody){
      body.activeState.set(run.bossEntryBody);
      run.forms=run.bossEntryForms.map(form=>({...form}));
    }
    route[run.stage]='';mount();begin();
  }

  function showBossResult(win){
    if(!win){
      run.forms=body?activeForms():game.view().forms;
      setPhase('defeat');
      const actions=[
        button('결계 재도전',retryBoss,{next:true}),
        button('처음부터 다시',()=>app().restartStory(),{secondary:true}),
      ];
      if(run.practice)actions.push(button('관문 선택',()=>app()?.showMinigames(),{secondary:true}));
      card('결계 봉쇄',body?'시간 초과 · 재도전은 결계 진입 시점부터':'시간 초과 · 형태와 강화 유지',actions,{tone:'lose',kicker:'최종 관문  /  실패'});
      records()?.result(undefined,feedbackAction());
      return;
    }
    card('연습 성공',game.name,[
      button('다시 연습',mount,{next:true}),
      button('관문 선택',()=>app()?.showMinigames(),{secondary:true}),
    ],{tone:'win',kicker:'최종 관문  /  성공'});
  }

  function endlessRewardLabels(){
    for(const [i,seat] of reward.seats.entries())if(!reward.missing[i].length)seat.status.textContent='완전체 · 보너스 +1점';
  }

  function updateLoss(dt){
    const {dockedNow,done}=window.HellDemoCombine3D.advance(combine,dt);
    if(dockedNow){body.activeState.set(reward.after);updateProfiles(reward.forms);updatePartsStrip();app().sound('hit');}
    paint();
    if(done){
      skipButton.hidden=true;setPhase('transition');
      app().closeGate(run.endless.state.over?endlessResult:nextEndless);
    }
  }

  function endlessResult(){
    setPhase('summary');paint('lose');
    const {cleared,score,best,bestWins,record}=run.endless.state;
    card(record?'신기록!':'도전 종료',run.assisted?'테스트 기록 제외':'',[
      button('다시 도전',startEndless,{next:true}),button('타이틀로',()=>app().title(),{secondary:true}),
    ],{kicker:'무한 모드',tone:record?'win':'neutral',crest:record?'coin':'ward'});
    finishStamp('endless',cleared,bestWins).title=score+'점 · 최고 '+best+'점';
    records()?.result(undefined,feedbackAction());
  }

  function chooseParts(snapshot){
    const before=body.clone(body.activeState.get()), missing=[0,1].map(i=>exodia.filter(id=>!body.has(before,i,id)));
    for(const list of missing)if(list.length===2)list.sort((a,b)=>exodiaSpot[a][0]-exodiaSpot[b][0]);
    reward={before,after:body.clone(before),forms:snapshot?.forms??run.forms,missing,picks:[null,null],
      locked:missing.map(list=>!list.length),cursor:missing.map(list=>list[0]??null),
      bonusTime:5*missing.filter(list=>!list.length).length};
    app().clearInput();app().cartWheels?.(0);hideBeat();updatePlayers();setCues(['','']);setPhase('parts');
    timer.parentElement.hidden=true;
    card('신체 부위 회수','',[],{layout:'parts',kicker:snapshot?'봉인 '+snapshot.pendingReward.sealedCount+' / '+snapshot.pendingReward.totalBoards:'관문 돌파'});
    const badge=part('strong',body.count()+' / 10'+(body.isComplete()?' · 진엔딩 조건 완성!':''));
    badge.className='parts-count';badge.classList.toggle('complete',body.isComplete());panel.firstElementChild.append(badge);
    const grid=part('div','');grid.className='part-seats';
    reward.seats=missing.map((list,i)=>{
      const seat=part('section',''), head=part('header',''),status=part('small','');
      seat.dataset.player=i+1;head.append(part('b',(i+1)+'P'),part('em',(5-list.length)+'/5'),status);seat.append(head);
      const choices=part('div','');choices.className='part-choices';seat.append(choices);
      if(!list.length){
        choices.classList.add('complete');
        choices.innerHTML=icon('check');
      }
      const buttons=list.map(id=>{
        const item=body.PARTS[id],choice=button('',()=>{
          const online=app()?.online;
          if(!online)lockPart(i,id);
          else if(i===online.seat)online.choice('part',body.ORDER.indexOf(id)+1);
        });
        choice.className='part-choice';choice.dataset.part=id;
        choice.title=item.summary;
        choice.setAttribute('aria-label',(i+1)+'P '+item.name+' · '+item.summary);
        choice.onpointerenter=e=>{
          if(app()?.online||e.pointerType!=='mouse'||reward?.locked[i]||!reward.missing[i].includes(id))return;
          reward.cursor[i]=id;showChoices();
        };
        const float=part('span','');float.className='part-float';
        const thumb=window.HellDemoModels3D?.partThumb(i,id);
        if(thumb){
          const art=part('img','');art.className='part-art';art.src=thumb;art.alt='';art.draggable=false;
          float.append(art);
        }else float.innerHTML=icon(item.icon);
        const caption=part('span','');caption.className='part-caption';
        caption.append(part('b',item.name),part('small',partEffect(id)));
        choice.append(float,caption);
        choices.append(choice);return choice;
      });
      if(list.length){
        if(app()?.online&&app().online.seat!==i)seat.append(part('footer','파트너'));
        else{
          const keys=part('footer','');
          if(list.length>1)keys.append(inputPart('kbd',i?'↑ ← ↓ →':'WASD'),part('span','이동'));
          keys.append(inputPart('kbd',i?'ENTER':'SPACE'),part('span','확정'));
          seat.append(keys);
        }
      }
      grid.append(seat);return {status,buttons};
    });
    panel.append(grid);showChoices();paint(undefined,snapshot);
  }

  function showChoices(){
    reward.seats.forEach(({status,buttons},i)=>{
      const list=reward.missing[i],pick=reward.picks[i]??reward.cursor[i];
      status.textContent=!list.length?(run.stage===3?'완성 · +5초':'완성'):reward.locked[i]?body.PARTS[pick].name+' · 확정':'부위 선택';
      buttons.forEach(button=>{
        const id=button.dataset.part;
        button.classList.toggle('selected',pick===id);
        button.setAttribute('aria-pressed',String(reward.locked[i]&&pick===id));
        button.classList.toggle('chosen',reward.locked[i]&&pick===id);
        button.disabled=reward.locked[i]||!!app()?.online&&app().online.seat!==i;
      });
    });
  }

  function lockPart(i,id){
    if(phase!=='parts'||reward.locked[i]||!reward.missing[i].includes(id))return;
    reward.picks[i]=id;reward.locked[i]=true;
    body.grant(reward.after,i,id);app().sound('confirm');showChoices();
    if(reward.locked.every(Boolean))beginCombine();
  }

  function selectParts(dt,input){
    if(reward.locked.every(Boolean)){
      cardReadRemaining-=dt;if(cardReadRemaining<=0)beginCombine();return;
    }
    for(const [i,p] of [input.p1,input.p2].entries()){
      if(reward.locked[i])continue;
      const list=reward.missing[i],before=reward.cursor[i];
      const dx=Number(!!p.right)-Number(!!p.left),dy=Number(!!p.down)-Number(!!p.up);
      if(dx)reward.cursor[i]=nearestPart(list,reward.cursor[i],dx,0);
      if(dy)reward.cursor[i]=nearestPart(list,reward.cursor[i],0,dy);
      if(reward.cursor[i]!==before){app().sound('dialTick');showChoices();}
      if(p.part)lockPart(i,body.ORDER[p.part-1]);
      else if(p.action)lockPart(i,reward.cursor[i]);
    }
  }

  // Walk the Exodia layout: the closest missing part in the pressed direction,
  // preferring ones on the same row or column.
  function nearestPart(list,from,dx,dy){
    const [x0,y0]=exodiaSpot[from];
    let best=from,score=Infinity;
    for(const id of list){
      const [x,y]=exodiaSpot[id],along=(x-x0)*dx+(y-y0)*dy;
      if(along<=0)continue;
      const value=along+2*(Math.abs((x-x0)*dy)+Math.abs((y-y0)*dx));
      if(value<score){score=value;best=id;}
    }
    return best;
  }

  function beginCombine(){
    if(!window.HellDemoCombine3D){
      body.activeState.set(reward.after);updatePartsStrip();updateProfiles(reward.forms);
      panel.hidden=true;finishCombine();return;
    }
    combine=window.HellDemoCombine3D.create(reward.forms,reward.picks,reward.before.parts,reward.after.parts);
    setPhase('combine');panel.hidden=true;skipButton.hidden=false;
    app().clearInput();app().sound('spell');paint();
  }

  function updateCombine(dt){
    const {dockedNow,done}=window.HellDemoCombine3D.advance(combine,dt);
    if(dockedNow){
      body.activeState.set(reward.after);updatePartsStrip();updateProfiles(reward.forms);
      app().sound('hit');app().sound('cartUpgrade');
      if(body.isComplete())showBeat('win','10 / 10','진엔딩 조건 완성!');
    }
    paint();
    if(done)finishCombine();
  }

  function finishCombine(){
    skipButton.hidden=true;hideBeat();app().clearInput();
    if(run.endless){
      setPhase('transition');app().closeGate(nextEndless);
    }else if(run.stage===3){
      game.resumeAfterReward({bonusTime:reward.bonusTime});
      reward=null;combine=null;setPhase('play');timer.parentElement.hidden=false;
      remaining=game.view().timeLeft;paint();
    }else{
      setPhase('transition');app().closeGate(advance,autoBegin);
    }
  }

  function updateUpgrade(dt){
    const {bound,done}=window.HellDemoUpgrade3D.advance(upgrade,dt);
    if(bound){run.forms=upgrade.next;updateProfiles(run.forms);app().sound('cartUpgrade');}
    if(!done){paint();return;}
    upgrade=null;beginSpell({...createSpell(run.stage,run.forms),victory:true});
  }

  function beginSpell(effect){
    spell=effect;
    spell.serial=++spellSerial;
    spell.elapsed=0;
    if(spell.mutationId){
      const failures=body.activeState.get().failures;
      spell.vignette=(run.seed+failures-1)%5;
      spell.short=failures>1;
      spell.storyTime=0;
    }
    spell.witchTalk=null;
    setPhase('transform');app()?.clearInput();setCues(['','']);
    panel.hidden=true;skipButton.hidden=false;
    timer.parentElement.hidden=true;
    spellStatus.textContent='';
    paint();
  }

  function updateSpell(dt){
    const {cast,impact,bind,duration}=window.HellDemoTransform3D.timeline;
    const previous=spell.time;
    spell.elapsed+=spell.entrance?dt*4:dt;
    spell.storyTime=spell.elapsed;
    if(spell.short){
      const [intro,,command]=window.HellWitchFailure.bounds().lines;
      spell.storyTime+=Math.min(Math.max(0,spell.elapsed-intro)*.5,(command-intro)/3);
    }
    const sample=spell.victory?null:window.HellWitchFailure.sample(spell.storyTime,spell.serial);
    const t=seekSpell(spell,sample?.spellTime??spell.elapsed).time;
    const line=spell.entrance?null:spell.victory?t<bind?{kind:'curse',step:t<cast?0:1,serial:spell.serial,age:t<cast?t:t-cast,
      duration:t<cast?cast:bind-cast,progress:t<cast?t/cast:(t-cast)/(bind-cast)}:null:sample.witchTalk;
    spell.witchTalk=line&&{...line,player:spell.player,mutationId:spell.mutationId,vignette:spell.vignette,
      duration:spell.short&&line.step<2?line.duration/1.5:line.duration};
    if(previous<cast&&t>=cast){
      app()?.sound('spell');updateProfiles(spell.forms,-1,['shock','shock']);
    }
    if(previous<impact&&t>=impact){
      app()?.sound('hit');updateProfiles(spell.forms,spell.player,spell.forms.map((_,i)=>i===spell.player?'hurt':'shock'));
      spellStatus.textContent='';
    }
    if(previous<bind&&t>=bind){
      run.forms[spell.player]={...spell.result,level:spell.victory?run.forms[spell.player].level:0};
      updatePartsStrip();updateProfiles(run.forms,-1,spell.victory?['cheer','cheer']:
        run.forms.map((_,i)=>i===spell.player?'shock':'win'));app()?.sound('note2');
      spellStatus.textContent=(spell.player+1)+'P → '+spell.result.name;
    }
    paint();
    if(t<duration)return;
    skipButton.hidden=true;hideBeat();
    if(spell.entrance){
      run.curseFrom[spell.player]=spell.result;
      beginEntranceCurse(spell.player+1);return;
    }
    // Keep the new partner and the actual next challenge in one briefing.
    if(spell.mutationId)run.justChanged=spell.player;
    setPhase('transition');app().closeGate(advance,autoBegin);
  }

  function advance(){
    run.stage++;run.scenario=null;run.forcedBranch=undefined;mount();
  }

  function playSound(sound){
    if(sound==='coopCombo'||sound==='wardBreak')hitStop=.075;
    app()?.sound?.(sound);
  }

  function syncBoss(battle){
    const prior=bossFrame;
    const effect=battle.spell;
    const time=effect?.time??0;
    const soul=effect&&time>=window.HellDemoTransform3D.timeline.impact&&time<window.HellDemoTransform3D.timeline.bind ? effect.changes?.length===2?2:effect.player : -1;
    const changed=battle.forms.some((f,i)=>prior?.appearance[i]?.id!==f.id);
    const moods=battle.forms.map((_,i)=>window.HellDemoWitch3D?.reaction?.(battle,i));
    if(changed||soul!==(prior?.soul??-1)||moods.some((m,i)=>m!==profileState?.moods[i]))updateProfiles(battle.forms,soul,moods);
    if(battle.phase!==prior?.phase){
      if(battle.phase==='omen'){hideBeat();app()?.sound('boss');}
      if(battle.phase==='turn')app()?.sound(battle.turn?.direction===1?'turnLeft':'turnRight');
      if(battle.phase==='finishing')playSound('wardBreak');
      if(battle.phase==='closing')app()?.sound('cartShut');
      if(battle.phase==='active'&&prior?.phase==='countdown'){
        if(effect?.fix)hideBeat();
        else{
          showBeat('go',chapterTitles[3],'시작!',.58);
          app()?.sound('go');
        }
      }
    }
    if(battle.phase==='countdown'&&battle.countdown!==prior?.countdown){
      showBeat('count','최종 관문',String(battle.countdown));
      app()?.sound('count');
    }
    if(effect){
      const same=prior?.hasSpell&&prior.spellPlayer===effect.player&&prior.spellTime<=time;
      if(!same)app()?.sound('witchCurse');
      const before=same?prior.spellTime:0;
      const {cast,impact,bind}=window.HellDemoTransform3D.timeline;
      if(before<cast&&time>=cast)app()?.sound('spell');
      if(before<impact&&time>=impact)app()?.sound('hit');
      if(before<bind&&time>=bind)app()?.sound('note2');
    }
    if(prior&&battle.totalDone>prior.done&&battle.stage!==1)app()?.sound('coin');
    const mine=battle.sectors[0];
    if(!mine.branchId&&battle.stage===0&&battle.phase==='active'){
      cartAudio=window.HellCartHUD.sound(mine,cartAudio,sound=>{
        if(!sound.startsWith('form')&&!battle.sfxEvents.some(event=>event.sound===sound))playSound(sound);
      });
      app()?.cartWheels?.(.78*mine.speed/mine.maxSpeed);
    }else{
      cartAudio=mine.events?.at(-1)?.serial??0;
      app()?.cartWheels?.(0);
    }
    bossFrame={phase:battle.phase,hasSpell:!!effect,spellPlayer:effect?.player,spellTime:time,done:battle.totalDone,soul,
      countdown:battle.countdown,appearance:battle.forms};
    remaining=battle.timeLeft;
  }

  // Autoplay feeds the room's own solver; a losing run speeds the clock up after its grace period.
  function tickRoom(step,input){
    const mode=typeof game.autoInput==='function'?run.autoplay:null;
    if(!mode)return step(input);
    if(mode==='lose'&&run.autoplayTime>=loseGrace)run.autoplayRush??=Math.round(Math.min(16,Math.max(4,remaining/loseFinish)));
    const count=mode==='lose'?run.autoplayRush??1:1;
    let outcome;
    for(let i=0;i<count&&!outcome;i++)outcome=step(game.autoInput(mode));
    return outcome;
  }

  function update(dt,input,elapsed=dt,render=true){
    if(!run||host().hasAttribute('data-demo-paused'))return;
    refreshProfiles();
    updateBeat(elapsed);
    if(phase==='failure'){
      if(!beatTime){setPhase('transition');app().closeGate(advance,autoBegin);}
      return;
    }
    if(phase==='partLoss'){updateLoss(elapsed);return;}
    if(phase==='victory'){if(!beatTime)finishCombine();return;}
    if(phase==='transform'){updateSpell(elapsed);return;}
    if(phase==='upgrade'){updateUpgrade(elapsed);return;}
    if(phase==='combine'){updateCombine(elapsed);return;}
    if(phase==='parts'){selectParts(elapsed,input);if(run.endless&&phase==='parts')endlessRewardLabels();return;}
    if(opening){tickOpening(elapsed,render);return;}
    if(phase==='play'){
      if(hitStop>0){
        const held=Math.min(elapsed,hitStop);
        hitStop-=held;
        if(impactOutcome&&!hitStop){hitStopInput=null;result(impactOutcome);return;}
        if(held===elapsed){hitStopInput=bufferEdges(hitStopInput,input);if(render)paint();return;}
        dt*=1-held/elapsed;elapsed-=held;
      }
      if(hitStopInput){input=applyEdges(input,hitStopInput);hitStopInput=null;}
      const priorSecond=Math.ceil(remaining);
      let outcome,snapshot;
      if(run.autoplay)run.autoplayTime+=elapsed;
      if(classicStage()===0){
        const before=game.view();
        const scale=run.endless?1:cartGuide.advance(before,elapsed);
        if(!before.result&&!before.reset&&dt>0)playTime(dt*scale);
        outcome=game.tick(dt*scale,input,elapsed*scale);
        snapshot=game.view();
        remaining=snapshot.timeLeft;
        const mood=snapshot.hit>0?'hurt':snapshot.shieldGuard?.pulse>0?'win':'idle';
        if(mood!==profileState?.moods[0])updateProfiles(run.forms,-1,[mood,mood]);
        cartAudio=window.HellCartHUD.sound(snapshot,cartAudio,playSound);
        app()?.cartWheels?.(snapshot.result?0:scale*snapshot.speed/snapshot.maxSpeed);
      }else if(classicStage()===3){
        outcome=tickRoom(feed=>{
          if(game.canSealBoard()&&dt>0)playTime(dt);
          return game.tick(dt,feed,elapsed);
        },input);
        snapshot=game.view();
        syncBoss(snapshot);
        if(snapshot.phase==='reward'&&snapshot.pendingReward){
          if(body.isComplete()){game.resumeAfterReward({bonusTime:10});snapshot=game.view();syncBoss(snapshot);}
          else{chooseParts(snapshot);return;}
        }
      }else{
        const previous=game.progress();
        outcome=tickRoom(feed=>{
          if(game.progress()<1&&dt>0)playTime(dt);
          return game.tick(dt,feed);
        },input);
        snapshot=game.view();
        remaining=snapshot.state.timeLeft;
        if(!outcome&&run.stage===2&&!branchOf(2)&&game.progress()>previous)app()?.sound('door');
      }
      for(const event of snapshot.sfxEvents??[]){
        if(event.serial<=lastSfx)continue;
        lastSfx=event.serial;
        playSound(event.sound);
      }
      if(!snapshot.timeFreeze?.active&&remaining>0&&remaining<=5&&Math.ceil(remaining)<priorSecond)app()?.sound('dialTick');
      if(render||outcome)paint(undefined,snapshot);
      if(outcome&&hitStop)impactOutcome=outcome;
      else if(outcome)result(outcome);
    }else if(!panel.hidden){
      if(cardPaintPending){
        // The first frame can include time spent drawing the previous scene.
        cardPaintPending=false;return;
      }
      if(phase==='brief'){updateUnlock(elapsed,input);preview?.tick(elapsed,drawing);return;}
      const readable=cardReadRemaining<=0;
      cardReadRemaining=Math.max(0,cardReadRemaining-elapsed);
      if(!app()?.online&&readable&&(input.p1.action||input.p2.action)){
        host().querySelector('[data-demo-next]:not([hidden]):not(:disabled)')?.click();
      }
    }
  }

  function advanceFrame(elapsed,input){
    const count=Math.max(1,Math.ceil(elapsed/.05));
    if(count===1||phase!=='play'){update(Math.min(.05,elapsed),input,elapsed);return;}
    const held=player=>({...player,action:false,freeze:false,jump:false,up:false,down:false,left:false,right:false,railUp:false,railDown:false});
    const continuous={p1:held(input.p1),p2:held(input.p2)};
    const step=elapsed/count;
    // Slower GPUs may present fewer frames. Consume a key edge once while
    // moving the mechanisms and timing the players' holds in real seconds.
    for(let i=0;i<count&&phase==='play';i++)update(step,i===0?input:continuous,step,i===count-1);
  }

  // Online uses exactly the same rules and game instances. Only a seat's inputs
  // and the initial seed cross the link. The diagnostic hash excludes preferences,
  // record books, audio, touch prompts and purely visual animation.
  function fingerprint(){
    if(!run)return 'idle';
    const v=game.view(),s=v.state??v;
    const round=n=>Math.round((n??0)*1000);
    const clock=run.endless?.state;
    const parts=body.activeState.get();
    const unit=x=>[x.complete,x.branchId,x.mode,round(x.state?.elapsed),x.state?.phase,
      x.state?.actors?.map(a=>[round(a.x),round(a.y)])];
    return JSON.stringify([phase,run.stage,run.stageSeed,round(remaining),round(opening),round(hitStop),
      parts.parts,parts.mutations,parts.failures,run.forms.map(f=>f.id),game.branchId??null,
      clock&&[clock.round,clock.lives,clock.cleared,clock.score],
      v.sectors?[v.stage,v.phase,v.forms.map(f=>f.id),v.sectors.map(unit),v.interference?.target]:
        [s.complete,s.hp,s.phase,round(s.distance),round(s.elapsed),unit(v)],
      phase==='brief'&&unlock?.fill.map(round),phase==='parts'&&[reward.picks,reward.cursor],
      phase==='transform'&&[spell.vignette,round(spell.storyTime),round(spell.time)],phase==='combine'&&round(combine?.time)]);
  }

  function playLinked(dt,input,render){
    if(input.p1.skip&&!skipButton.hidden)skipScene();
    else if(input.p1.skip&&phase==='defeat'){retryBoss();return;}
    drawing=render;
    try{update(dt,input,dt,render);}finally{drawing=true;}
  }

  function suspend(paused){
    if(!run)return;
    if(paused){unlock?.pointers.forEach(set=>set.clear());app()?.cartWheels?.(0);app()?.stopWitchLine?.();}
    host().toggleAttribute('data-demo-paused',paused);
  }

  function redraw(){
    if(run)refreshProfiles();
    if(run&&(phase!=='play'||opening||host().hasAttribute('data-demo-paused')))paint(drawnResult);
  }

  const canSealBossBoard=()=>phase==='play'&&classicStage()===3&&game.canSealBoard();
  const canControlCurrent=()=>!!run&&['brief','play','opening'].includes(phase);
  const outcomes=['win','lose'];

  // 'brief' and 'opening' carry the request into the next room's first play frame.
  function forceOutcome(outcome){
    if(!canControlCurrent()||!outcomes.includes(outcome))return false;
    run.assisted=true;
    if(phase==='play'){result(outcome,true);return true;}
    run.pendingOutcome=outcome;
    if(phase==='brief')begin();
    return true;
  }

  function startAutoplay(outcome){
    if(!canControlCurrent()||!outcomes.includes(outcome))return false;
    Object.assign(run,{autoplay:outcome,autoplayTime:0,autoplayRush:null,assisted:true});
    if(classicStage()===0)game.setAutopilot(outcome);
    if(phase==='brief')begin();
    return true;
  }

  function stopAutoplay(){
    if(!run?.autoplay)return false;
    Object.assign(run,{autoplay:null,autoplayTime:0,autoplayRush:null});
    if(classicStage()===0)game.setAutopilot(run.scenario);
    return true;
  }

  window.HellDemoCampaign=Object.freeze({
    gateTiming:Object.freeze({fill:unlockFill,drain:unlockDrain,release:unlockRelease}),
    props,findProp,stages,start,startQA,single,duel,startEndless,update,advanceFrame,exit,suspend,redraw,eligibleForms,createSpell,createFailureSpell,seekSpell,
    fingerprint,playLinked,
    gateHeld(seat){return phase==='brief'&&!!unlock?.pointers[seat]?.size;},
    get feedback(){return feedbackAction();},
    get endless(){return !!run?.endless;},
    presenter,branchMap,canSealBossBoard,sealBossBoard(){
      if(!canSealBossBoard()||!game.sealBoard())return false;
      run.assisted=true;return true;
    },
    markAssisted(){if(run)run.assisted=true;},
    get isBoss(){return classicStage()===3;},
    canControlCurrent,forceOutcome,startAutoplay,stopAutoplay,
    get autoplay(){return run?.autoplay??null;},
    get stage(){return run?.stage??0;},
    get cardReadable(){return !!run&&!panel.hidden&&cardReadRemaining<=0;},
    inspect(){
      if(!run)return null;
      const info={...run,phase,remaining,losses:run.losses.slice(),forms:run.forms.map(form=>({...form}))};
      if(run.qa){
        const v=game.view(),s=v.state??v;
        info.stats={duration:game.duration,elapsed:s.elapsed,progress:game.progress(),
          complete:s.complete??v.totalDone,needed:v.needed??v.totalNeeded,score:s.score};
      }
      const talk=phase==='transform'?spell.witchTalk:classicStage()===3&&phase==='play'?game.view().witchTalk:null;
      info.witchTalk=talk?{...talk}:null;
      if(classicStage()===3&&game){
        const view=game.view();
        info.appearance=view.forms.map(form=>({...form}));
        // Keep the recorded route stable while the witch replaces a live sector.
        info.boards=run.endless?[0,1,2].map(i=>run.bossBranches?.[i]??null):bossBoardBranches()??[null,null,null];
        info.battle={phase:view.phase,stage:view.stage,interference:view.interference,clock:view.timeLeft,
          boards:view.sectors.map(s=>s.branchId??null),
          complete:view.sectors.map(s=>s.complete),visits:view.sectors.map(s=>s.visits)};
      }
      if(phase==='transform')info.spellTime=spell.time;
      // Expose the same cues players see, without returning mutable simulation state.
      if(game?.branchId&&phase==='play'){
        const snap=game.view();
        info.board={id:game.branchId,complete:snap.state.complete,needed:snap.needed,
          prompts:snap.prompts.map(p=>p&&{key:p.key,hold:!!p.hold,release:!!p.release,ready:!!p.ready})};
      }
      if(classicStage()===0&&game){
        const s=game.view();
        info.cart={phase:s.phase,hp:s.hp,maxHp:s.maxHp,timeLeft:s.timeLeft,distance:s.distance,speed:s.speed,
          lane:s.lane,targetLane:s.targetLane,result:s.result,reason:s.reason};
        info.guide=cartGuide?.current?{...cartGuide.current}:null;
      }
      return info;
    },
  });
})();
