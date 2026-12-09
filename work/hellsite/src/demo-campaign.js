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
  const objectives=['같은 방향 · 함께 도약','돌리고 놓기 → 타격','열쇠 3개로 철문 열기','세 방의 봉인 파괴'];
  const chapterTitles=['미친 폭주 광차','펄펄 대장간','지하 감옥','마녀의 회전 결계'];
  const chapterIcons=['rail','anvil','key','ward'];
  const gateRoles=[
    ['검 베기 · 함께 이동/점프','지팡이 사격 · 함께 이동/점프'],
    ['왼쪽 작업 · 함께 레버','오른쪽 작업 · 함께 레버'],
    ['왼쪽 길 · 유령 포획','오른쪽 길 · 유령 조명'],
    ['1P 봉인 공략','2P 봉인 공략'],
  ];
  const routeNames=['광차','대장간','감옥','결계'];
  const body=window.HellBodyParts;
  const openingTime=1.2;
  const briefReadTime=.32, resultReadTime=.9;
  const unlockFill=.85, unlockDrain=.45, unlockRelease=.32;
  // A losing autoplay shows a few seconds of real fumbling, then drains the rest of the clock in about loseFinish seconds.
  const loseGrace=7, loseFinish=6;
  const exodia=['rightArm','torso','leftArm','rightLeg','leftLeg'];
  const exodiaSpot={rightArm:[0,0],torso:[1,0],leftArm:[2,0],rightLeg:[.5,1],leftLeg:[1.5,1]};
  const partEffect=id=>id==='torso'?'5초 정지':id.endsWith('Arm')?'행동 +18%':'이동 +15%';
  const baseForms = [prop('sword','검','1P','cut'),prop('wand','지팡이','2P','cast')];
  const formsFor=mutations=>mutations.map((id,i)=>({...(
    id?props.flat().find(form=>form.id===id):baseForms[i]),level:0}));
  const activeForms=()=>formsFor(body?.activeState.get().mutations??[null,null]);
  const host = () => document.getElementById('runView');
  const app = () => window.HellApp;
  const profileRows = () => [...document.querySelectorAll('.player-ctl')];
  const shownPortraits=new WeakMap();
  let run, phase='idle', game, remaining=0, ctx, route, opening=0, beatTime=0, lastBeat='';
  let timer, progress, panel, debugButton, skipButton, spellStatus, spell, bossFrame, activePlayer, lastCues=[];
  let room, track, beat, beatLabel, beatMark, drawnResult;
  let cardReadRemaining=0, cardPaintPending=false;
  let preview, reward, combine, upgrade, cartHUD,cartGuide,cartAudio, unlock;
  let witchDialogue, lastWitchLine='', spellSerial=0, lastSfx=0;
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

  function updateProfiles(forms,soulPlayer=-1){
    profileRows().forEach((row,i)=>{
      const form=forms[i], portrait=row.querySelector('.player-portrait');
      const name=row.querySelector('.player-name b'), level=row.querySelector('.player-level');
      name.textContent=i===soulPlayer?'영혼':form.name;
      level.hidden=!form.level;
      level.textContent=form.level?'+'+form.level:'';
      if(i===soulPlayer)row.dataset.soul='';
      else delete row.dataset.soul;
      const id=i===soulPlayer?'soul':form.id+'/'+(form.level||0)+'/'+(body?.activeState.get().parts[i].join(',')??'');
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
    phase=next;
    hitStop=0;impactOutcome=null;hitStopInput=null;
    document.body.classList.toggle('in-room',['play','transform','combine'].includes(next));
    if(next!=='play')freezeControls();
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

  const branchOf=stage=>run?.branches?.[stage]??null;
  const chapterTitle=()=>branchOf(run.stage)?.title??chapterTitles[run.stage];
  function chapterIcon(stage){
    const id=branchOf(stage)?.icon;
    return id&&document.getElementById('ic-'+id)?id:chapterIcons[stage];
  }

  function tickOpening(elapsed){
    opening=Math.max(0,opening-elapsed);
    if(!opening){
      delete room.dataset.opening;
      showBeat('go',chapterTitle(),run.stage===0?'탑승!':'시작!',.58);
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
    clearScene();run=null;game=null;setPhase('idle');lastCues=[];
    body?.activeState.reset();
    const strip=document.getElementById('partsStrip');if(strip)strip.hidden=true;
    updateProfiles(baseForms);
  }

  function start(stage=0,practice=false,scenario=null,losses=[0,0,0],state=body?.createState(),{branch=null,autoplay=null,outcome=null,quickStart=false,bossBranches=null}={}){
    clearScene();
    body?.activeState.set(state);
    run={variant:'b',stage,practice,scenario,forms:activeForms(),losses,assisted:!!(scenario||autoplay||outcome),branches:[],
      bossBranches:bossBranches?bossBranches.slice(0,3):null,
      forcedBranch:branch,autoplay,autoplayTime:0,autoplayRush:null,pendingOutcome:outcome};
    route=Array(stages.length).fill('');
    lastCues=[];mount();if(quickStart)begin();else autoBegin();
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

  function card(heading,description,actions,{layout='result',tone='neutral',kicker='원정 기록',crest:mark,media=[]}={}){
    const brief=layout==='brief';
    cardReadRemaining=brief&&body?0:layout==='result'?resultReadTime:briefReadTime;
    cardPaintPending=!brief||!body;
    panel.hidden=false;panel.replaceChildren();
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
    head.append(crest,copy);panel.append(head);
    if(brief){
      preview=window.HellStageDemo?.mount(run.stage,run.forms,branchOf(run.stage)?.id);
      if(preview)panel.append(preview.element);
    }
    panel.append(...media);
    const footer=document.createElement('div');
    footer.className='demo-actions';footer.append(...actions);panel.append(footer);
    if(!brief&&actions.some(action=>'demoNext' in action.dataset)){
      const shortcuts=document.createElement('span');
      shortcuts.className='demo-shortcuts';
      shortcuts.append(part('kbd','SPACE'),part('span','/'),part('kbd','ENTER'));
      footer.append(shortcuts);
    }
  }

  function vector(tag,attributes){
    const el=document.createElementNS('http://www.w3.org/2000/svg',tag);
    for(const [name,value] of Object.entries(attributes))el.setAttribute(name,value);
    return el;
  }

  function gateUnlock(){
    const root=part('div','');root.className='gate-unlock';
    root.setAttribute('role','group');
    root.setAttribute('aria-label','1P는 SPACE, 2P는 ENTER를 함께 꾹 눌러 성문 열기');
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
    const labels=['SPACE','ENTER'].map((key,i)=>{
      const label=part('span','');label.className='unlock-label';label.dataset.player=String(i+1);
      const seat=part('b',(i+1)+'P');seat.append(part('small',run.forms[i]?.name??baseForms[i].name));
      const role=part('span',branch?.briefRoles[i]?.replace(/^[^·]+ · /,'')??gateRoles[run.stage][i]);
      role.className='unlock-role';
      const keyCue=part('kbd',key+' 꾹'),touchCue=part('kbd','여기 꾹');
      keyCue.className='unlock-key-cue';touchCue.className='unlock-touch-cue';
      label.append(seat,role,keyCue,touchCue);return label;
    });
    root.append(labels[0],ring,labels[1]);
    const state={fill:[0,0],pointers:[new Set(),new Set()],release:-1,root,arcs,seal,labels};
    root.onpointerdown=e=>{
      if(e.pointerType==='mouse'&&e.button!==0)return;
      const box=root.getBoundingClientRect(),seat=e.clientX<box.left+box.width/2?0:1;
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
      const holding=!!(p.held||p.action)||state.pointers[i].size>0,before=state.fill[i];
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
    if(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)begin();
    else state.release=unlockRelease;
  }

  function updatePartsStrip(){
    const strip=document.getElementById('partsStrip');
    if(!body||!strip)return;
    const state=body.activeState.get();
    strip.hidden=false;strip.replaceChildren(part('b','부위 '+body.count()+'/10'));
    for(const [i,list] of state.parts.entries()){
      const seat=part('span',(i+1)+'P'), mutation=body.MUTATIONS[state.mutations[i]];
      for(const id of body.ORDER){
        const pip=part('i','');
        pip.classList.toggle('lit',list.includes(id));
        pip.title=body.PARTS[id].name+' · '+(list.includes(id)?'회수':'미회수');
        seat.append(pip);
      }
      if(mutation)seat.append(part('em',mutation.name+' · '+mutation.badge));
      strip.append(seat);
    }
    strip.classList.toggle('complete',body.isComplete());
    strip.title=body.isComplete()?'진엔딩 조건 완성!':'신체 부위 회수';
  }

  function freezeControls(freeze){
    for(const i of [0,1]){
      const control=document.getElementById('touchFreeze'+(i+1));if(control)control.hidden=!(freeze?.charges?.[i]>0);
    }
  }

  function updateRoute(){
    track.innerHTML=stages.map((stage,i)=>{
      const status=route[i], branch=branchOf(i);
      return '<span class="demo-stop" data-state="'+status+'"'+(i===run.stage?' aria-current="step"':'')+(branch?' data-branch="'+branch.id+'"':'')+
        ' aria-label="'+(i+1)+'관문 '+(branch?.title??stage)+(status==='win'?' 성공':status==='lose'?' 실패':'')+'">'+
        icon(status==='win'?'check':status==='lose'?'close':chapterIcon(i))+'<small>0'+(i+1)+'</small><b>'+(branch?.routeName??routeNames[i])+'</b></span>';
    }).join('');
  }

  function pickBranch(){
    const games=window.HellBranchGames;
    if(!body||!games||(run.stage!==1&&run.stage!==2))return null;
    const id=run.forcedBranch??games.pick(run.stage,body.activeState.get());
    return id&&games.get(id)?{...games.get(id),id}:null;
  }

  function bossBoardBranches(state=body?.activeState.get(),recorded=run?.branches,explicit=run?.bossBranches){
    const games=window.HellBranchGames;
    if(!games)return null;
    return [0,1,2].map(i=>{
      if(!i)return null;
      if(explicit&&explicit[i]!==undefined)return explicit[i]||null;
      if(recorded&&recorded[i]!==undefined)return recorded[i]?.id??null;
      return state?games.pick(i,state):null;
    });
  }

  function mount(){
    clearScene();
    if(run.stage===3&&body&&!run.bossEntryBody){
      run.bossEntryBody=body.clone(body.activeState.get());
      run.bossEntryForms=run.forms.map(form=>({...form}));
    }
    const seed=Math.floor(Math.random()*0x100000000)>>>0;
    const branch=pickBranch();
    run.branches[run.stage]=branch;
    const bossBranches=run.stage===3?bossBoardBranches():null;
    game=window.HellDemoB.create(run.stage,run.forms.map(form=>({...form})),seed,undefined,
      {boardRewards:!!body,...(branch&&{branchId:branch.id}),...(bossBranches&&{bossBranches})});
    updateProfiles(run.forms);
    updatePartsStrip();
    remaining=game.duration;setPhase('brief');
    host().innerHTML='<section class="demo-room" aria-label="'+(branch?.title??stages[run.stage])+'"><div class="demo-room-header">'+
      '<div class="demo-track" role="group" aria-label="원정 진행"></div><div class="demo-room-tools">'+
      '<span class="demo-time" role="timer" aria-label="남은 시간">'+icon('clock')+'<b></b></span><button class="demo-debug" type="button" hidden>디버그 결과 선택</button>'+
      '<button class="spell-skip" type="button" hidden>연출 건너뛰기</button></div></div><div class="demo-stage"><canvas class="demo-canvas" width="960" height="540" aria-label="미니게임 화면"></canvas>'+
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
      cartGuide=window.HellCartHUD.guide();
      game.setAutopilot(run.scenario??run.autoplay);
      setCues(['','']);
    }
    skipButton.onclick=()=>{
      if(phase==='combine')updateCombine(combine.duration-combine.time);
      else if(phase==='upgrade')updateUpgrade(upgrade.duration-upgrade.time);
      else if(phase==='transform'){
        const end=spell.victory?window.HellDemoTransform3D.timeline.duration:window.HellWitchFailure.duration();
        updateSpell(Math.max(0,end-spell.elapsed));
      }
    };
    const objective=branch?.objective??objectives[run.stage];
    card(chapterTitle(),objective,[gateUnlock()],{layout:'brief'});
    if(run.scenario)begin();else paint();
    app()?.refreshMusic();
  }

  // A room launched with autoplay or a forced outcome opens its gate on its own once no other gate is running.
  function autoBegin(){
    if(phase==='brief'&&(run.autoplay||run.pendingOutcome))begin();
  }

  function presenter(launch){
    if(!body)return null;
    const section=part('fieldset','');section.className='presenter-setup';
    section.append(part('legend','시연 빠른 설정'));
    function field(name,items){
      const label=part('label',name),select=part('select','');
      for(const [id,text] of items)select.add(new Option(text,id));
      label.append(select);section.append(label);return select;
    }
    const cycle=field('회차',[['0','1회차 · 1P 변이'],['1','2회차 · 2P 변이']]);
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
      const state=live&&preset.value===livePreset?body.clone(live):body.preset(preset.value,Number(cycle.value));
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
    preset.onchange=cycle.onchange=()=>{if(!branchFor(stage.value))syncMutations();};
    stage.onchange=()=>{
      const meta=branchFor(stage.value);
      if(!meta){syncMutations();return;}
      cycle.value=String(meta.cycle);
      meta.forms.forEach((id,i)=>{mutations[i].value=id===baseForms[i].id?'':id;});
    };
    function selection(){
      const runCycle=Number(cycle.value), state=selectedBody(), meta=branchFor(stage.value);
      if(meta&&!(live&&preset.value===livePreset&&meta.id===currentBranch)){
        const {player,mutation}=body.pickFailureMutation(state,meta.stage-1);
        body.applyMutation(state,player,mutation.id);
      }
      state.mutations=mutations.map(select=>select.value||null);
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

  const mapShots=new Map();
  let shotCanvas,thumbCanvas;
  function mapShot(stage,branch,state,boards=null){
    const bossBoards=stage===3?bossBoardBranches(state,null,boards):null;
    const partKey=(state.parts??[]).map(list=>list.join(',')).join('|');
    const forms=formsFor(state.mutations),key=[stage,branch,...(bossBoards??[]),...forms.map(f=>f.id),partKey].join('/');
    if(mapShots.has(key))return mapShots.get(key);
    const saved=body.activeState.get();
    try{
      body.activeState.set(state);
      shotCanvas??=Object.assign(document.createElement('canvas'),{width:960,height:540});
      thumbCanvas??=Object.assign(document.createElement('canvas'),{width:320,height:180});
      const ctx=shotCanvas.getContext('2d'),thumb=thumbCanvas.getContext('2d');
      const demo=window.HellDemoB.create(stage,forms,1977,undefined,
        {boardRewards:true,...(branch&&{branchId:branch}),...(bossBoards&&{bossBranches:bossBoards})});
      for(let i=0;i<6;i++)demo.tick(.05,{p1:{},p2:{}},.05);
      ctx.clearRect(0,0,960,540);
      if(demo.draw(ctx,undefined,null,{showPrompts:false})===false)return '';
      thumb.clearRect(0,0,320,180);thumb.drawImage(shotCanvas,0,0,320,180);
      const url=thumbCanvas.toDataURL('image/png');
      mapShots.set(key,url);return url;
    }catch{return '';}
    finally{body.activeState.set(saved);}
  }

  function branchMap(launch,back,close){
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
      part('p','게임 시작은 두 회차를 번갈아 엽니다. 같은 회차의 실패는 같은 변이로 이어집니다.'),
      part('small','드래그로 이동 · 휠로 확대/축소'));
    const dockShot=part('div',''),copy=part('div',''),dockTag=part('small',''),dockName=part('strong',''),dockCue=part('span','');
    const liveBoards=(stage,state)=>stage===3&&live?.cycle===cycle&&samePair(state,live)?bossBoardBranches(state,run.branches,run.bossBranches):null;
    const choices=part('div',''),startButton=button('게임 시작',()=>{
      const bossBranches=liveBoards(selected.stage,selection);
      launch(selected.stage,body.clone(selection),{branch:selected.branch,quickStart:true,...(bossBranches&&{bossBranches})});
    });
    dockShot.className='bm-shot';copy.className='bm-copy';choices.className='bm-choices';startButton.className='bm-start';
    copy.append(dockTag,dockName,dockCue);dock.append(dockShot,copy,choices,startButton);
    viewport.append(grid);root.append(header,viewport,dock);
    let cycle=body.activeState.get().cycle,edges=[],selected,selection,scale=1,fitScale=1,x=0,y=0,drag,dragged=false,fitted=false;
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
      if(!portraits.has(form.id)){
        try{
          if(form.id===baseForms[i].id)portraits.set(form.id,window.Hell3D.icon(form.id));
          else{
            const canvas=document.createElement('canvas');canvas.width=canvas.height=72;
            window.HellDemoArt.portrait(canvas.getContext('2d'),form,i);
            portraits.set(form.id,canvas.toDataURL());
          }
        }catch{portraits.set(form.id,'');}
      }
      return portraits.get(form.id);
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
      const url=node.art||mapShot(node.stage,node.branch,state,liveBoards(node.stage,state));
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
    function render(){
      [...tabs.children].forEach((tab,i)=>tab.setAttribute('aria-pressed',String(i===cycle)));
      edges=[];grid.replaceChildren(svg);
      const fresh=body.createState(cycle);
      function advance(before,stage,win){
        const next=body.clone(before);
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
      const boss=live?.cycle===cycle?live:advance(prison,2,true);
      const final=part('div',''),ends=part('div','');
      final.className='bm-final';ends.className='bm-ends';
      let current;
      function node(key,stage,states,tag,title,cue){
        const state=states[0],branch=games.pick(stage,state),meta=games.LIST.find(m=>m.id===branch);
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
        showShot(shot,art||mapShot(stage,branch,info.state,liveBoards(stage,info.state)));
        main.append(label,shot,part('strong',name),part('span',info.cue));
        card.append(main);
        for(const choice of info.states){
          const pair=pairButton(choice,()=>select(info,choice));info.pairs.push(pair);card.append(pair);
        }
        card.onclick=e=>{if(!e.target.closest('button'))main.click();};
        card.append(ports);
        (title?ends:stage===3?final:grid).append(card);
        return info;
      }
      const cartNode=node('cart',0,[fresh],'01 관문');
      const forgeNode=node('forge',1,[forge],'02 기본'),firstNode=node('first',1,[first],'02 분기');
      const prisonNode=node('prison',2,[prison],'03 기본'),secondNode=node('second',2,[kept,second],'03 분기');
      const bossNode=node('boss',3,[boss],'04 최종 관문',null,'현재 조합과 수집 부위로 도전 · 세 판의 부위 보상으로 한 번에 10/10 가능');
      function ending(key,preset,title,cue){
        const state=body.clone(boss);state.parts=body.preset(preset,cycle).parts;
        return node(key,3,[state],body.count(state)+'/10 보스 진입',title,cue);
      }
      const good=ending('true','full','진엔딩','무기 회수 · 협동 격파 · 헤드 교체 · 매복 END');
      const normal=ending('normal','mid','일반 엔딩','마녀 도망 · TO BE CONTINUED...');
      final.append(ends);grid.append(final);
      function connect(source,target,tone,label,choice,slot=.5,ending=false){
        const port=button(label,()=>select(target,choice));port.className='bm-port '+tone;
        source.ports.append(port);edges.push({from:source.card,to:target.card,port,tone,slot,ending});
      }
      const mutation=state=>(cycle+1)+'P '+body.MUTATIONS[state.mutations[cycle]].name;
      connect(cartNode,forgeNode,'win','성공 → 부위 +2',forge);
      connect(cartNode,firstNode,'loss','실패 → '+mutation(first)+' 변이',first);
      connect(forgeNode,prisonNode,'win','성공 · 무변이',prison);
      connect(forgeNode,secondNode,'loss','실패 → '+mutation(late)+' 변이',late,.22);
      connect(firstNode,secondNode,'win','성공 · 1차 변이 유지',kept,.55);
      connect(firstNode,secondNode,'loss','실패 → 2차 변이',second,.84);
      connect(prisonNode,bossNode,'next','최종 관문 →',advance(prison,2,true),.3);
      connect(secondNode,bossNode,'next','변이 유지 →',advance(kept,2,true),.7);
      connect(bossNode,good,'win','부위 10/10',good.state,.5,true);
      connect(bossNode,normal,'loss','부위 0~9/10',normal.state,.5,true);
      const initial=current??cartNode;fitted=false;select(initial,initial.state);fit();draw();
    }
    ['1회차 · 1P(좌) 변이 루트','2회차 · 2P(우) 변이 루트'].forEach((name,i)=>{
      const tab=button(name,()=>{cycle=i;render();});tab.className='bm-tab';tabs.append(tab);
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

  function ceremony(){
    const {canvas,scene}=window.Hell3D.stage(), combining=phase==='combine';
    const forms=combining?reward.forms:spell.forms, time=combining?combine.time:spell.time;
    const lowMotion=window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const actors=forms.map((form,i)=>({player:i,x:i?1.65:-1.65,y:.12,z:.2,
      size:window.HellDemoModels3D.chamberSize(form,2.15),time,lowMotion}));
    scene.begin('transparent',{eye:[0,2.35,8.1],target:[0,1.32,0],fov:34},time);
    scene.lightCampaign('witch',[0,1,0]);
    scene.ink.box(0,-.1,0,26,.2,18,'#352c46');
    for(const a of actors)scene.ink.ring(a.x,.025,a.z,1.12,.035,{color:a.player?'#95eada':'#ffd197',emissive:.7},'xz',48);
    if(combining){
      window.HellDemoCombine3D.draw(scene,combine,{actors,lowMotion});
    }else{
      const fx=window.HellDemoTransform3D, anchor={x:0,y:.2,z:-.55,size:1.35};
      if(fx.showProp(spell,spell.result))window.HellDemoModels3D.prop(scene,spell.result.id,{...anchor,...fx.propLook(spell,spell.result)});
      actors.forEach((pose,i)=>{if(fx.showPlayer(spell,i))window.HellDemoModels3D.hero(scene,forms[i],pose);});
      fx.draw(scene,spell,{actors,anchors:{[spell.result.id]:anchor}});
    }
    scene.end();
    const {left,top,right,bottom}=window.Hell3D.playfieldBounds(ctx);
    ctx.fillStyle='#211a32';ctx.fillRect(left,top,right-left,bottom-top);
    window.Hell3D.present(ctx,canvas);
  }

  function paint(result,snapshot){
    drawnResult=result;
    snapshot??=game.view(result);
    const cue=phase==='transform'?spell.witchTalk:phase==='play'&&run.stage===3?snapshot.witchTalk:null;
    presentWitchLine(cue);
    const cartLesson=cartGuide?.current;
    const showPrompts=phase==='play'&&!opening;
    const cartPositions=window.Hell3D.withPlayfield(ctx,()=>phase==='combine'||(phase==='transform'||phase==='mutationDemo')&&body
      ?ceremony():game.draw(ctx,result,spell,{upgrade,cartLesson,snapshot,showPrompts}),{wide:true});
    if(phase==='brief'&&window.HellGateIntro)window.HellGateIntro.still(ctx.canvas,0);
    const value=Math.round(100*Math.min(1,Math.max(0,game.progress())));
    const freeze=phase==='play'&&snapshot.timeFreeze;
    freezeControls(freeze);
    timer.textContent=freeze?.active?'시간 정지 '+freeze.remaining.toFixed(1)+'초':Math.max(0,remaining).toFixed(1)+'초';
    timer.parentElement.classList.toggle('frozen',!!freeze?.active);
    timer.parentElement.classList.toggle('low',!freeze?.active&&remaining<=5);
    progress.setAttribute('aria-valuenow',String(value));
    progress.firstElementChild.style.transform='scaleX('+value/100+')';
    debugButton.hidden=phase!=='play'||!!opening||!app()?.passMode()||!!run.scenario;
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
      const view=snapshot??game.view(),front=run.stage===3?view.sectors[view.stage]:view;
      updatePlayers(run.stage===3&&view.phase!=='active'?[]:[0,1].map(i=>{
        const prompt=front.prompts?.[i]??(front.prompt?.player===i?front.prompt:null);
        return prompt?.ready?'ready':'live';
      }));
      if(run.branches[run.stage]||front.branchId||run.stage===3&&view.phase!=='active'||front.work?.simultaneous||(run.stage===2||front.stage===2)&&front.mode===0)activePlayer=null;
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
    opening=0;delete room.dataset.opening;hideBeat();setCues(['','']);updatePlayers();
    setPhase('result');debugButton.hidden=true;app()?.clearInput();
    if(forced){settle(outcome,true);return;}
    if(app()?.passMode()&&!run.scenario&&!(autoplayed&&outcome)){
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
        if(body){
          const {player,mutation}=body.pickFailureMutation(null,run.stage);
          body.applyMutation(null,player,mutation.id);
          const result=activeForms()[player];
          beginSpell({player,result,forms:run.forms.slice(),props:[result],eligibleIds:[result.id],order:[result.id],
            focusId:null,time:0,reducedMotion:window.matchMedia('(prefers-reduced-motion: reduce)').matches,mutationId:mutation.id});
          run.forms=activeForms();
        }else beginSpell(createFailureSpell(run.stage,run.forms,run.losses[run.stage]));
        run.losses[run.stage]++;
        showBeat('lose','마녀의 저주','관문 실패',1.15);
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

  function showBossResult(win){
    if(!win){
      run.forms=body?activeForms():game.view().forms;
      setPhase('defeat');
      const actions=[
        button('결계 재도전',()=>{
          if(run.bossEntryBody){
            body.activeState.set(run.bossEntryBody);
            run.forms=run.bossEntryForms.map(form=>({...form}));
          }
          route[run.stage]='';mount();begin();
        },{next:true}),
        button('처음부터 다시',()=>app().startCampaign(run.losses),{secondary:true}),
      ];
      if(run.practice)actions.push(button('관문 선택',()=>app()?.showMinigames(),{secondary:true}));
      card('결계 봉쇄',body?'시간 초과 · 재도전은 결계 진입 시점부터':'시간 초과 · 형태와 강화 유지',actions,{tone:'lose',kicker:'최종 관문  /  실패'});
      return;
    }
    card('연습 성공',game.name,[
      button('다시 연습',mount,{next:true}),
      button('관문 선택',()=>app()?.showMinigames(),{secondary:true}),
    ],{tone:'win',kicker:'최종 관문  /  성공'});
  }

  function chooseParts(snapshot){
    const before=body.clone(body.activeState.get()), missing=[0,1].map(i=>body.missing(before,i));
    reward={before,after:body.clone(before),forms:snapshot?.forms??run.forms,missing,picks:[null,null],
      locked:missing.map(list=>!list.length),cursor:missing.map(list=>exodia.find(id=>list.includes(id))??null),
      bonusTime:5*missing.filter(list=>!list.length).length};
    app().clearInput();app().cartWheels?.(0);hideBeat();updatePlayers();setCues(['','']);setPhase('parts');
    timer.parentElement.hidden=true;
    card('신체 부위 회수','',[],{layout:'parts',kicker:snapshot?'봉인 '+snapshot.pendingReward.sealedCount+' / '+snapshot.pendingReward.totalBoards:'관문 돌파'});
    panel.lastElementChild.remove();
    const badge=part('strong',body.count()+' / 10'+(body.isComplete()?' · 진엔딩 조건 완성!':''));
    badge.className='parts-count';badge.classList.toggle('complete',body.isComplete());panel.firstElementChild.append(badge);
    const grid=part('div','');grid.className='part-seats';
    reward.seats=missing.map((list,i)=>{
      const seat=part('section',''), head=part('header',''),status=part('small','');
      seat.dataset.player=i+1;head.append(part('b',(i+1)+'P'),status);seat.append(head);
      const choices=part('div','');choices.className='part-choices';seat.append(choices);
      const buttons=exodia.map(id=>{
        const item=body.PARTS[id],have=!list.includes(id),choice=button('',()=>lockPart(i,id));
        choice.className='part-choice';choice.disabled=have;choice.dataset.part=id;
        choice.title=item.summary;
        choice.setAttribute('aria-label',(i+1)+'P '+item.name+' · '+(have?'회수 완료':item.summary));
        choice.onpointerenter=e=>{
          if(e.pointerType!=='mouse'||reward?.locked[i]||!reward.missing[i].includes(id))return;
          reward.cursor[i]=id;showChoices();
        };
        const float=part('span','');float.className='part-float';
        const thumb=window.HellDemoModels3D?.partThumb(i,id);
        if(thumb){
          const art=part('img','');art.className='part-art';art.src=thumb;art.alt='';art.draggable=false;
          float.append(art);
        }else float.innerHTML=icon(item.icon);
        const caption=part('span','');caption.className='part-caption';
        caption.append(part('b',item.name),part('small',have?'회수 완료':partEffect(id)));
        choice.append(float,caption);
        choices.append(choice);return choice;
      });
      seat.append(part('footer',i?'방향키 · ENTER':'WASD · SPACE'));
      grid.append(seat);return {status,buttons};
    });
    panel.append(grid);showChoices();paint(undefined,snapshot);
  }

  function showChoices(){
    reward.seats.forEach(({status,buttons},i)=>{
      const list=reward.missing[i],pick=reward.picks[i]??reward.cursor[i];
      status.textContent=!list.length?'5/5 완성 · 보너스 +5초':reward.locked[i]?body.PARTS[pick].name+' · 확정':'부위 선택';
      buttons.forEach(button=>{
        const id=button.dataset.part,have=!list.includes(id);
        button.classList.toggle('selected',pick===id);
        button.classList.toggle('chosen',reward.locked[i]&&pick===id);
        button.classList.toggle('collected',have);
        button.disabled=reward.locked[i]||have;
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
      if(reward.cursor[i]!==before)showChoices();
      if(p.action)lockPart(i,reward.cursor[i]);
    }
  }

  // Walk the Exodia layout: the closest missing part in the pressed direction,
  // preferring ones on the same row or column.
  function nearestPart(list,from,dx,dy){
    const [x0,y0]=exodiaSpot[from];
    let best=from,score=Infinity;
    for(const id of exodia){
      if(!list.includes(id))continue;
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
    if(run.stage===3){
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
    const t=seekSpell(spell,sample?.spellTime??spell.elapsed).time;
    const line=spell.victory?t<bind?{kind:'curse',step:t<cast?0:1,serial:spell.serial,age:t<cast?t:t-cast,
      duration:t<cast?cast:bind-cast,progress:t<cast?t/cast:(t-cast)/(bind-cast)}:null:sample.witchTalk;
    spell.witchTalk=line&&{...line,player:spell.player};
    if(previous<cast&&t>=cast)app()?.sound('spell');
    if(previous<impact&&t>=impact){
      app()?.sound('hit');updateProfiles(run.forms,spell.player);
      spellStatus.textContent='';
    }
    if(previous<bind&&t>=bind){
      run.forms[spell.player]={...spell.result,level:spell.victory?run.forms[spell.player].level:0};
      updatePartsStrip();updateProfiles(run.forms);app()?.sound('note2');
      spellStatus.textContent=(spell.player+1)+'P → '+spell.result.name;
    }
    paint();
    if(t<duration)return;
    skipButton.hidden=true;hideBeat();
    if(spell.mutationId&&!run.scenario&&window.HellStageDemo?.mountMutation){showMutation();return;}
    setPhase('transition');app().closeGate(advance,autoBegin);
  }

  const withParticle=name=>{
    const code=name.charCodeAt(name.length-1)-0xac00, final=code>=0&&code<11172?code%28:0;
    return name+(final&&final!==8?'으로':'로');
  };

  function showMutation(){
    const {mutationId:id,player}=spell, meta=body.MUTATIONS[id];
    setPhase('mutationDemo');
    preview=window.HellStageDemo.mountMutation(id,player,run.forms);
    const cue=part('div','');cue.className='mutation-cue';cue.dataset.player=player+1;
    const key=part('strong',meta.keyCue);key.className='mutation-key';
    cue.append(key,part('span',meta.demoLine));
    card(withParticle(meta.name)+' 변이!','',[button('다음 관문으로',finishMutation,{next:true})],
      {layout:'mutation',tone:'lose',crest:'ward',kicker:'리버스 인외 변이 · '+(player+1)+'P',media:[preview.element,cue]});
  }

  function finishMutation(){
    if(phase!=='mutationDemo')return;
    preview=null;panel.hidden=true;
    setPhase('transition');app().closeGate(advance,autoBegin);
  }

  function advance(){
    run.stage++;run.scenario=null;run.forcedBranch=null;mount();
  }

  function playSound(sound){
    if(sound==='coopCombo'||sound==='wardBreak')hitStop=.075;
    app()?.sound?.(sound);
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
      if(battle.phase==='finishing')playSound('wardBreak');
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
        if(!sound.startsWith('form')&&!battle.sfxEvents.some(event=>event.sound===sound))playSound(sound);
      });
      app()?.cartWheels?.(.78*mine.speed/mine.maxSpeed);
    }else{
      cartAudio=mine.events?.at(-1)?.serial??0;
      app()?.cartWheels?.(0);
    }
    bossFrame={phase:battle.phase,hasSpell:!!effect,spellTime:time,done:battle.totalDone,soul,
      countdown:battle.countdown,appearance:battle.forms};
    if(!battle.timeFreeze?.active)remaining=battle.timeLeft;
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
    updateBeat(elapsed);
    if(phase==='victory'){if(!beatTime)finishCombine();return;}
    if(phase==='transform'){updateSpell(elapsed);return;}
    if(phase==='upgrade'){updateUpgrade(elapsed);return;}
    if(phase==='combine'){updateCombine(elapsed);return;}
    if(phase==='parts'){selectParts(elapsed,input);return;}
    if(opening){tickOpening(elapsed);return;}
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
      if(run.stage===0){
        const before=game.view();
        const scale=cartGuide.advance(before,elapsed);
        outcome=game.tick(dt*scale,input,elapsed*scale);
        snapshot=game.view();
        if(!snapshot.timeFreeze?.active)remaining=snapshot.timeLeft;
        cartAudio=window.HellCartHUD.sound(snapshot,cartAudio,playSound);
        app()?.cartWheels?.(snapshot.result?0:scale*snapshot.speed/snapshot.maxSpeed);
      }else if(run.stage===3){
        outcome=tickRoom(feed=>game.tick(dt,feed,elapsed),input);
        snapshot=game.view();
        syncBoss(snapshot);
        if(snapshot.phase==='reward'&&snapshot.pendingReward){
          if(body.isComplete()){game.resumeAfterReward({bonusTime:10});snapshot=game.view();syncBoss(snapshot);}
          else{chooseParts(snapshot);return;}
        }
      }else{
        const previous=game.progress();
        outcome=tickRoom(feed=>game.tick(dt,feed),input);
        snapshot=game.view();
        if(!snapshot.timeFreeze?.active)remaining=snapshot.state.timeLeft;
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
      if(phase==='brief'){updateUnlock(elapsed,input);preview?.tick(elapsed);return;}
      if(phase==='mutationDemo')preview?.tick(elapsed);
      const readable=cardReadRemaining<=0;
      cardReadRemaining=Math.max(0,cardReadRemaining-elapsed);
      if(readable&&(input.p1.action||input.p2.action)){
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

  function suspend(paused){
    if(!run)return;
    if(paused){app()?.cartWheels?.(0);app()?.stopWitchLine?.();}
    host().toggleAttribute('data-demo-paused',paused);
  }

  function redraw(){
    if(run&&(phase!=='play'||opening||host().hasAttribute('data-demo-paused')))paint(drawnResult);
  }

  const canSealBossBoard=()=>phase==='play'&&run?.stage===3&&game.canSealBoard();
  const canControlCurrent=()=>!!run&&['brief','play','opening','mutationDemo'].includes(phase);
  const outcomes=['win','lose'];

  // 'brief', 'opening' and 'mutationDemo' carry the request into the next room's first play frame.
  function forceOutcome(outcome){
    if(!canControlCurrent()||!outcomes.includes(outcome))return false;
    run.assisted=true;
    if(phase==='play'){result(outcome,true);return true;}
    run.pendingOutcome=outcome;
    if(phase==='brief')begin();
    else if(phase==='mutationDemo')finishMutation();
    return true;
  }

  function startAutoplay(outcome){
    if(!canControlCurrent()||!outcomes.includes(outcome))return false;
    Object.assign(run,{autoplay:outcome,autoplayTime:0,autoplayRush:null,assisted:true});
    if(phase==='mutationDemo'){finishMutation();return true;}
    if(run.stage===0)game.setAutopilot(outcome);
    if(phase==='brief')begin();
    return true;
  }

  function stopAutoplay(){
    if(!run?.autoplay)return false;
    Object.assign(run,{autoplay:null,autoplayTime:0,autoplayRush:null});
    if(run.stage===0&&phase!=='mutationDemo')game.setAutopilot(run.scenario);
    return true;
  }

  window.HellDemoCampaign=Object.freeze({
    props,stages,start,update,advanceFrame,exit,suspend,redraw,eligibleForms,createSpell,createFailureSpell,seekSpell,
    presenter,branchMap,canSealBossBoard,sealBossBoard:()=>canSealBossBoard()&&game.sealBoard(),
    canControlCurrent,forceOutcome,startAutoplay,stopAutoplay,
    get autoplay(){return run?.autoplay??null;},
    get stage(){return run?.stage??0;},
    get cardReadable(){return !!run&&!panel.hidden&&cardReadRemaining<=0;},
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
          lane:s.lane,targetLane:s.targetLane,result:s.result,reason:s.reason};
        info.guide=cartGuide?.current?{...cartGuide.current}:null;
      }
      return info;
    },
  });
})();
