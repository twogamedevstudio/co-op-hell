(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const svg = id => '<svg aria-hidden="true"><use href="#ic-' + id + '"/></svg>';
  const menuBackground = document.querySelectorAll('.header-tools, #runStatus, #surface > :not(#popup,#campaignGate,#touchControls)');
  let mode = 'title', modal = '', returnFocus = null, onPopupBack, currentHUD, branchOverlay;
  let pauseAfterGate = false;
  let titleMode='story', album=null, duet=null;
  const lab=window.HellQALab;
  let qa=null;
  function chooseMode(value){
    titleMode=value;
    $('singleMode').setAttribute('aria-pressed',String(value==='single'));
    $('startLabel').textContent=value==='single'?'미니게임 선택':'게임 시작';
    const description=$('modeDescription');
    if(description)description.textContent=value==='story'?'랜덤 루트 · 실패하면 변신':value==='single'?'변신 미니게임 10종':
      '♥ 3 · 5판마다 마녀 · 최고 '+window.HellEndless.bestWins()+'승';
    $('storyMode').setAttribute('aria-pressed',String(value==='story'));
    $('endlessMode').setAttribute('aria-pressed',String(value==='endless'));
  }
  const mix=window.HellSoundMix;
  let audio = null, master = null, speechBus = null, muted = false, passMode=false;
  try {passMode=localStorage.getItem('hell.test.pass')==='on';} catch {}
  function optionButton(){
    const button=$('optionsBtn');
    button.classList.toggle('test-on',passMode);
    button.title=passMode?'옵션 · 결과 디버그 켜짐':'옵션';
    button.setAttribute('aria-label',button.title);
  }
  function faceSample(button){
    const atlas=window.HellArt.get(button.dataset.faceArt);
    const pair=document.createElement('canvas');
    pair.width=160;pair.height=80;pair.setAttribute('aria-hidden','true');
    button.prepend(pair);
    function paint(){
      const c=pair.getContext('2d'),tile=atlas.naturalHeight/2;
      for(let i=0;i<2;i++){
        c.fillStyle=i?'#b3f4e6':'#ffe3a8';
        c.beginPath();c.arc(40+i*80,40,38,0,Math.PI*2);c.fill();
        c.drawImage(atlas,0,i*tile,tile,tile,80*i,0,80,80);
      }
    }
    if(atlas.naturalWidth)paint();
    else atlas.addEventListener('load',paint,{once:true});
  }
  function options(focusId,mapSelection){
    const endless=mode==='title'?titleMode==='endless':window.HellDemoCampaign?.endless;
    const buttons = [
      {id:'helpBtn',name:'조작법',fn:()=>help(()=>options('helpBtn')),secondary:true},
      {id:'mixBtn',name:'소리 설정',fn:soundSettings,secondary:true},
      {id:'creditsBtn',name:'제작 정보',fn:()=>credits(()=>options('creditsBtn')),secondary:true},
      ...okay(),
    ];
    if(mode!=='title')buttons.unshift({name:'일시정지',fn:pauseMenu,secondary:true});
    const presenterButtons=[
      {id:'minigameBtn',name:'미니게임 선택 · QA',fn:()=>minigamePicker(qa?.target.key,()=>options('minigameBtn'))},
      ...(!endless?[{id:'branchMapBtn',name:'분기 마인드맵',fn:openBranchMap}]:[]),
    ];
    if(mode==='demo'&&window.HellDemoCampaign.canSealBossBoard()){
      presenterButtons.unshift({name:'현재 판 봉인 (테스트)',fn:()=>{
        if(window.HellDemoCampaign.sealBossBoard())closePopup();
      }});
    }
    const wins=window.HellEndless?.bestWins()??0;
    const best=mode==='title'&&wins?'<p class="option-record">무한 최고 '+wins+'승</p>':'';
    pop('options','옵션',best,buttons);
    const presenterTools=document.createElement('details'),toolBox=document.createElement('div');
    presenterTools.className='presenter-tools';
    presenterTools.innerHTML='<summary>시연자 도구</summary>';
    toolBox.innerHTML='<label class="pass-option"><input type="checkbox" id="passCheck"'+(passMode?' checked':'')+'><span><b>결과 테스트</b><small>성공·실패 선택 · 무한 기록 제외</small></span></label>';
    const toolNav=document.createElement('div');toolNav.className='presenter-nav';
    for(const {id,name:label,fn} of presenterButtons){
      const el=document.createElement('button');
      if(id)el.id=id;
      el.type='button';el.className='pop-action secondary';el.textContent=label;el.onclick=fn;toolNav.append(el);
    }
    toolBox.append(toolNav);presenterTools.append(toolBox);
    $('popBody').prepend(presenterTools);$('popBody').hidden=false;
    window.HellDisplay?.mount($('popBody'),id=>{
      sound('flip');
      if(id==='face'){
        mountPaintings(document);
        if(mode==='demo')window.HellDemoCampaign.redraw();
      }
    });
    $('popBody').querySelectorAll('[data-face-art]').forEach(faceSample);
    const campaign=window.HellDemoCampaign;
    const launchDemo=(stage,state,extra)=>{
      const fromMap=modal==='branchmap';
      selectMinigame(()=>{
        activateAudio();sound('confirm');view('demo');campaign.start(stage,false,null,undefined,state,extra);
      },fromMap?openBranchMap:()=>options(),fromMap);
    };
    function openBranchMap(){
      const back=()=>options('branchMapBtn');
      branchOverlay=campaign.branchMap(launchDemo,back,closePopup,target=>{
        selectMinigame(()=>launchQA(target),()=>options('branchMapBtn',target),true);
      },mapSelection);
      modal='branchmap';onPopupBack=back;
      $('popup').hidden=true;
      document.body.append(branchOverlay);
      branchOverlay.showModal();
    }
    const setup=!endless&&campaign.presenter?.(launchDemo);
    if(setup)toolBox.prepend(setup);
    const tests=document.createElement('section');
    tests.className='minigame-tests';
    tests.innerHTML='<strong>현재 미니게임 테스트</strong><div>'+
      '<button id="debugForceWin" type="button" data-outcome="win">성공 처리</button>'+
      '<button id="debugForceLose" type="button" data-outcome="lose">실패 처리</button>'+
      '<button id="debugAutoWin" type="button" data-outcome="win">성공 자동 플레이</button>'+
      '<button id="debugAutoLose" type="button" data-outcome="lose">실패 자동 플레이</button>'+
      (mode==='demo'&&campaign.autoplay?'<button id="debugAutoStop" type="button" class="wide">자동 플레이 끄기</button>':'')+'</div>';
    toolBox.prepend(tests);
    const live=mode==='demo'&&!!campaign.canControlCurrent?.();
    for(const [id,auto,outcome] of [['debugForceWin',false,'win'],['debugForceLose',false,'lose'],['debugAutoWin',true,'win'],['debugAutoLose',true,'lose']]){
      const control=$(id);
      control.disabled=mode!=='title'&&!live;
      control.onclick=()=>{
        if(mode==='demo'){
          closePopup();
          if(auto)campaign.startAutoplay(outcome);else campaign.forceOutcome(outcome);
          return;
        }
        const extra=auto?{autoplay:outcome}:{outcome};
        if(endless){closePopup();start('endless',extra);return;}
        if(setup)setup.launchWith(extra);else launchDemo(0,undefined,extra);
      };
    }
    const stop=$('debugAutoStop');
    if(stop)stop.onclick=()=>{closePopup();campaign.stopAutoplay();};
    $('passCheck').onchange=e=>{passMode=e.target.checked;if(passMode)campaign.markAssisted();try{localStorage.setItem('hell.test.pass',passMode?'on':'off');}catch{}optionButton();};
    if(focusId){
      const target=$(focusId);
      if(presenterTools.contains(target))presenterTools.open=true;
      target?.focus();
    }
    if(mapSelection)openBranchMap();
  }
  try {muted = localStorage.getItem('hell.audio.v1') === 'off'} catch {}
  const keys = new Set(), touchKeys = new Set(), padKeys = new Set(), edges = new Set();
  const swordKeys = ['KeyA','KeyD','KeyW','KeyS','Space'];
  const wandKeys = ['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Enter','NumpadEnter'];
  const freezeKeys=[['KeyQ','ShiftLeft'],['ShiftRight','Slash']];
  const controls = new Set([...swordKeys,...wandKeys,...freezeKeys.flat(),'Digit1','Digit2','Numpad1','Numpad2']);
  const isActionKey = code => code==='Space'||code==='Enter'||code==='NumpadEnter';
  const keycaps = new Map([...document.querySelectorAll('.player-hud kbd')].map(cap=>[cap.dataset.key,cap]));
  const inputCode = code => code==='NumpadEnter'?'Enter':code;
  const held = code => keys.has(code)||touchKeys.has(code)||padKeys.has(code)||(code==='Enter'&&keys.has('NumpadEnter'));
  // In-world keycaps use the same merged state as actual gameplay.
  const cueCodes={W:'KeyW',A:'KeyA',S:'KeyS',D:'KeyD','←':'ArrowLeft','↑':'ArrowUp','↓':'ArrowDown','→':'ArrowRight',
    SPACE:'Space',ENTER:'Enter',Q:'KeyQ','/':'Slash'};
  const cuePair=[['A','D','W','S','SPACE','Q'],['←','→','↑','↓','ENTER','/']];
  let peerInput=null;
  function cueDown(key){
    if(!duet?.playing)return !!cueCodes[key]&&held(cueCodes[key]);
    const side=cuePair[1].includes(key)?1:0,k=cuePair[side].indexOf(key);
    if(k<0)return false;
    if(side===duet.seat)return held(cueCodes[cuePair[0][k]])||held(cueCodes[cuePair[1][k]]);
    const p=peerInput;
    return !!p&&[p.x<0,p.x>0,p.y<0,p.y>0,p.held||p.action,p.freeze][k];
  }
  function updateKeycap(code){
    const key=inputCode(code);
    keycaps.get(key)?.classList.toggle('key-held',held(key));
  }
  const clearInput = () => {
    peerInput=null;touch.clear();pad?.clear();keys.clear();touchKeys.clear();padKeys.clear();edges.clear();
    keycaps.forEach(cap=>cap.classList.remove('key-held'));
  };
  const playing = () => ['run','minigame','demo'].includes(mode);
  const musicMode = () => mode==='demo'?(window.HellDemoCampaign.isBoss?'boss':'run'):mode==='minigame'?'run':mode==='run'&&currentHUD?.boss?'boss':mode;
  function activateAudio() {
    if (muted) return;
    if (!audio) {
      const AudioClass = window.AudioContext || window.webkitAudioContext;
      if (AudioClass) {
        audio = new AudioClass(); master = audio.createGain(); master.gain.value = .55*mix.effects; master.connect(audio.destination);
        speechBus=audio.createGain();speechBus.gain.value=.55;speechBus.connect(audio.destination);
      }
    }
    if (audio?.state === 'suspended') audio.resume().catch(()=>{});
    window.HellMusic?.play(musicMode());
  }
  function tone(freq, delay, duration, wave = 'triangle', level = .12, end = freq, pan = 0, output = master) {
    if (!audio || muted || audio.state !== 'running') return;
    const start = audio.currentTime + delay, osc = audio.createOscillator(), g = audio.createGain();
    osc.type = wave; osc.frequency.setValueAtTime(freq,start); osc.frequency.exponentialRampToValueAtTime(Math.max(28,end),start+duration);
    g.gain.setValueAtTime(.0001,start);g.gain.exponentialRampToValueAtTime(level,start+.008);g.gain.exponentialRampToValueAtTime(.0001,start+duration);
    const panner=pan&&audio.createStereoPanner?audio.createStereoPanner():null;
    osc.connect(g);
    if(panner){panner.pan.value=pan;g.connect(panner);panner.connect(output);}
    else g.connect(output);
    osc.start(start);osc.stop(start+duration+.02);
    osc.onended=()=>{osc.disconnect();g.disconnect();panner?.disconnect();};
  }
  // All four speakers use one dialogue channel. A short beat track is the default.
  const voiceAllowed=()=>!muted&&!document.hidden&&mix.voice!==0;
  const vocal=(hz,delay,length,wave,gain,end,pan)=>tone(hz,delay,length,wave,gain,end,pan,speechBus);
  let reading=false,lastWitchLine=null;
  function stopWitchLine(){
    lastWitchLine=null;reading=false;mix.stop();
  }
  function dialogueTone(role,beat){
    if(mode==='intro'&&voiceAllowed()&&!reading&&!modal&&audio?.state==='running')window.HellScore.word(role,beat,vocal);
  }
  function readLine(shot){
    if(mode!=='intro'||modal||!voiceAllowed())return;
    // Let an installed reader finish a sentence before the automatic cut.
    // Interactive battle cues keep their exact time and cannot stall the match.
    reading=mix.speak(shot.line,shot.role,shot.dwell-(shot.beats?.[0]?.at??0),()=>{reading=false;},1550);
  }
  function witchLine(text,kind='taunt',step,duration){
    if(!text||modal||!voiceAllowed()||mode!=='demo')return;
    const marker=kind+'/'+step+'/'+text;
    if(lastWitchLine===marker)return;
    stopWitchLine();lastWitchLine=marker;
    const cast=kind==='cast'||kind==='fail'&&step===2||(kind==='turn'||kind==='curse')&&step===1;
    if(kind==='fail'&&step===1)sound('witchLook');
    const answer=()=>{
      if(lastWitchLine!==marker||modal||!voiceAllowed())return;
      window.HellScore.word('witch',{accent:true,pitch:cast?1.17:.94,hold:210},vocal);
    };
    if(!mix.speak(text,'witch',(duration??(cast?1.18:2.12))*1000,answer))answer();
  }
  function soundSettings(){
    const back=()=>options('mixBtn');
    pop('sound','소리 설정','<div></div>',okay(back),back);
    mix.settings($('popBody'),id=>{
      if(master)master.gain.setTargetAtTime(muted?0:.55*mix.effects,audio.currentTime,.019);
      if(speechBus)speechBus.gain.setTargetAtTime(voiceAllowed()?.55:0,audio.currentTime,.019);
      mix.stop();window.HellMusic?.refresh();
      if(muted)return;
      activateAudio();
      if(id!=='voice')sound('confirm');
      else if(voiceAllowed()){
        const preview=()=>{if(modal==='sound'&&voiceAllowed())window.HellScore.word('wand',{pitch:1.04,accent:true,hold:156},vocal);};
        if(!mix.speak('셋에 같이 뛰어!','wand',1700,preview))preview();
      }
    });
  }
  let scrapeSample=null;
  function scrape(startHz,endHz,duration,volume){
    if(!audio||muted||audio.state!=='running')return;
    if(!scrapeSample){
      const rate=22050;
      scrapeSample=audio.createBuffer(1,rate,rate);
      const samples=scrapeSample.getChannelData(0);
      let word=0x2fa7;
      for(let i=0;i<samples.length;i++){
        word=(Math.imul(word,1664525)+1013904223)>>>0;
        samples[i]=word/2147483648-1;
      }
    }
    const source=audio.createBufferSource(),filter=audio.createBiquadFilter(),gain=audio.createGain(),t=audio.currentTime;
    source.buffer=scrapeSample;filter.type='bandpass';filter.Q.value=.85;
    filter.frequency.setValueAtTime(startHz,t);filter.frequency.exponentialRampToValueAtTime(endHz,t+duration);
    gain.gain.setValueAtTime(.0001,t);gain.gain.exponentialRampToValueAtTime(volume,t+.018);
    gain.gain.exponentialRampToValueAtTime(.0001,t+duration);
    source.connect(filter);filter.connect(gain);gain.connect(master);source.start(t);source.stop(t+duration+.01);
    source.onended=()=>{source.disconnect();filter.disconnect();gain.disconnect();};
  }
  function sound(name){
    if(audio&&!muted&&audio.state==='running')window.HellScore.play(name,tone,scrape);
  }
  let railSample=null,railLoop=null;
  function cartWheels(speed=0){
    if(!audio||!master)return;
    const running=speed>.01&&!muted&&audio.state==='running'&&!modal&&!document.hidden;
    if(!running){
      if(railLoop){
        const loop=railLoop;railLoop=null;
        loop.gain.gain.setTargetAtTime(0,audio.currentTime,.05);
        loop.source.stop(audio.currentTime+.24);
      }
      return;
    }
    if(!railLoop){
      if(!railSample){
        const rate=22050,duration=2;
        railSample=audio.createBuffer(1,rate*duration,rate);
        const samples=railSample.getChannelData(0);
        let rand=131,roll=0;
        for(let i=0;i<samples.length;i++){
          rand=(Math.imul(rand,1664525)+1013904223)>>>0;
          roll=.91*roll+.09*(2*rand/4294967296-1);
          const t=i/rate,beat=t%.5,second=Math.max(0,beat-.122);
          const knock=Math.exp(-beat*61)+(beat>.122?.62*Math.exp(-second*74):0);
          const metal=Math.sin(2*Math.PI*t*162)+.38*Math.sin(2*Math.PI*t*369);
          const fade=Math.min(1,t*100,(duration-t)*100);
          samples[i]=fade*(roll*.47+(metal*.18+roll*.6)*knock);
        }
      }
      const source=audio.createBufferSource(),gain=audio.createGain();
      source.buffer=railSample;source.loop=true;gain.gain.value=0;
      source.connect(gain);gain.connect(master);
      source.onended=()=>{source.disconnect();gain.disconnect();};
      source.start();railLoop={source,gain,speed:-1};
    }
    if(Math.abs(railLoop.speed-speed)<.025)return;
    railLoop.speed=speed;
    railLoop.source.playbackRate.setTargetAtTime(.50+1.13*speed,audio.currentTime,.16);
    railLoop.gain.gain.setTargetAtTime(.16+.29*speed,audio.currentTime,.19);
  }
  function setMusic() {window.HellMusic?.mute(muted);window.HellMusic?.play(musicMode());window.HellMusic?.pause(document.hidden || !!modal)}
  function soundUI() {
    $('soundBtn').innerHTML=svg(muted?'mute':'sound');
    $('soundBtn').title=muted?'소리 켜기':'소리 끄기';$('soundBtn').setAttribute('aria-label',$('soundBtn').title);$('soundBtn').setAttribute('aria-pressed',String(!muted));
  }
  function toggleSound() {
    muted=!muted;try {localStorage.setItem('hell.audio.v1',muted?'off':'on')} catch {}
    if(muted)stopWitchLine();
    if(master)master.gain.value=muted?0:.55*mix.effects;
    if(speechBus)speechBus.gain.value=muted?0:.55;
    window.HellMusic?.mute(muted);if(!muted){activateAudio();sound('menu')}soundUI();
  }
  function hud(state) {
    currentHUD=state;
    if(mode==='run'){
      $('hearts').innerHTML=Array.from({length:state.maxHp},(_,i)=>'<svg aria-hidden="true" class="'+(i<state.hp?'':'empty')+'"><use href="#ic-heart"/></svg>').join('');
      $('hearts').setAttribute('aria-label','공유 체력 '+state.hp+' / '+state.maxHp);
      $('coins').textContent=state.coins;
      $('routeCount').textContent=state.cleared+' / 4';
      $('activeContract').hidden=!state.contract;
      $('activeContract').textContent=state.contract||'';
    }
    if(mode==='run')window.HellMusic?.play(musicMode());
  }
  function view(next) {
    stopWitchLine();
    mode=next;document.body.dataset.view=next;clearInput();$('titleView').hidden=next!=='title';$('runView').hidden=!playing();$('introView').hidden=next!=='intro';
    $('runView').setAttribute('aria-label',next==='minigame'?'미니게임':next==='demo'?'마녀 원정':'챕터 진행');
    $('runStatus').hidden=next!=='run';
    $('surface').dataset.view=next;
    document.activeElement?.blur?.();setMusic();
  }
  function title() {
    qa=null;qaButton.textContent='QA';qaButton.title='미니게임 QA · F2';
    delete document.body.dataset.qa;
    chooseMode('story');
    window.HellIntro?.stop();window.HellDemoCampaign?.exit();closePopup();view('title');$('runView').replaceChildren();
    hud(window.HellRun.preview());
  }
  function gate(direction,covered,done) {
    if(window.HellGateIntro.active)return;
    closePopup();
    const carryHolds=direction==='open'&&playing();
    if(carryHolds)edges.clear();else clearInput();
    stopWitchLine();cartWheels(0);
    menuBackground.forEach(item=>{item.inert=true;});
    window.HellGateIntro.play($('campaignGate'),direction,covered,()=>{
      menuBackground.forEach(item=>{item.inert=false;});
      if(playing())edges.clear();else clearInput();
      const pause=pauseAfterGate;pauseAfterGate=false;
      done?.();
      if(pause&&playing()&&!modal)pauseMenu();
    });
    if(window.HellGateIntro.active)sound('door');
  }
  function startCampaign(losses,seed=window.HellBodyParts?.randomSeed()) {
    const body=window.HellBodyParts;
    body?.nextCycle(seed);
    window.HellDemoCampaign.start(0,false,null,losses,body?.createState(),{seed});
  }
  function startOutro(options={}) {
    view('intro');
    const trueEnding=window.HellBodyParts?.isComplete?.()??false,collected=window.HellBodyParts?.count?.()??0;
    const campaign=window.HellDemoCampaign?.inspect?.();
    const pieces=window.HellBodyParts?.activeState.get().parts.map(list=>list.slice());
    if(campaign&&!campaign.assisted&&!campaign.practice&&(!passMode||duet?.playing)){
      try{
        localStorage.setItem('hell.story.'+(trueEnding?'true':'normal'),String(collected));
        if(!trueEnding)localStorage.setItem('hell.story.normal.parts',JSON.stringify(pieces));
      }catch{}
    }
    window.HellIntro.startOutro(duet?.playing?()=>duet.ended():title,{...options,trueEnding,collected,total:10,pieces});
  }
  function openGate(done) {
    gate('open',null,done);
  }
  function closeGate(covered,done) {
    gate('close',covered,done);
  }
  function leaveDemo(done) {
    const phase=window.HellDemoCampaign.inspect()?.phase;
    if(['play','result','parts','combine','transform'].includes(phase))gate('close',title,done);
    else{title();done?.();}
  }
  function returnToTitle() {
    leaveDemo();
  }
  function start(variant,extra) {
    if(mode!=='title')return;
    activateAudio();sound('confirm');
    if(variant==='single'){chooseBoard();return;}
    if(variant==='endless'){view('demo');window.HellDemoCampaign.startEndless(extra);return;}
    const intro=()=>{
      view('intro');
      window.HellIntro.start(()=>{
        if(mode!=='intro')return;
        if(variant==='legacy'){view('run');window.HellRun.start();}
        else{view('demo');startCampaign();}
      },variant==='story');
    };
    if(variant==='legacy')gate('open',()=>{
      intro();
      window.HellIntro.suspend(true);
    },()=>window.HellIntro.suspend(false));
    else intro();
  }
  function dismissBranchMap(){
    if(!branchOverlay)return;
    branchOverlay.close();branchOverlay.remove();branchOverlay=null;
  }
  function pop(name,heading,body,buttons,back=closePopup) {
    dismissBranchMap();
    stopWitchLine();
    if(!modal){
      returnFocus=document.activeElement;
      menuBackground.forEach(item=>{item.inert=true;});
    }
    modal=name;onPopupBack=back;clearInput();window.HellRun.suspend(true);window.HellDemoCampaign?.suspend(true);window.HellIntro?.suspend(true);window.HellMusic?.pause(true);
    $('popTitle').textContent=heading;$('popBody').innerHTML=body;$('popBody').hidden=!body;$('popBody').scrollTop=0;
    $('popFoot').replaceChildren();buttons.forEach(({id,name:label,fn,secondary})=>{
      const el=document.createElement('button');
      if(id)el.id=id;
      el.type='button';el.className='pop-action'+(secondary?' secondary':'');el.textContent=label;el.onclick=fn;$('popFoot').append(el);
    });
    const backButton=$('popClose');
    backButton.setAttribute('aria-label',back===closePopup?'닫기':'뒤로');
    backButton.innerHTML=svg(back===closePopup?'close':'back');
    $('popup').dataset.dialog=name;$('popup').hidden=false;$('popup').querySelector('.popup-card').scrollTop=0;backButton.focus({preventScroll:true});
  }
  function closePopup() {
    if(!modal)return;
    if(modal==='sound')mix.stop();
    dismissBranchMap();
    album?.close();album=null;
    modal='';onPopupBack=null;clearInput();$('popup').hidden=true;
    $('popBody').replaceChildren();$('popFoot').replaceChildren();
    menuBackground.forEach(item=>{item.inert=false;});
    window.HellRun.suspend(false);window.HellDemoCampaign?.suspend(false);window.HellIntro?.suspend(false);window.HellMusic?.pause(document.hidden);
    if(returnFocus?.isConnected&&returnFocus!==document.body&&!(playing()&&returnFocus.closest('.header-tools')))
      returnFocus.focus({preventScroll:true});
    returnFocus=null;
  }
  const okay = (fn=closePopup) => [{name:'돌아가기',fn}];
  // A single board for a pair who want to try a particular transformation.
  // This screen has no debug outcomes and does not write story or endless progress.
  function launchSingle(id){
    closePopup();activateAudio();sound('confirm');view('demo');
    if(id==='witch')window.HellDemoCampaign.duel();else window.HellDemoCampaign.single(id);
  }
  function openAlbum(){
    if(mode!=='title')return;
    activateAudio();sound('flip');
    pop('album','변신 도감','<div></div>',[],closePopup);
    const memories=[];
    for(const [key,label] of [['normal','일반 엔딩'],['true','진 엔딩']]){
      try{
        const count=localStorage.getItem('hell.story.'+key);
        if(count!=null&&/^(10|[0-9])$/.test(count)){
          let pieces;
          if(key==='normal')try{pieces=JSON.parse(localStorage.getItem('hell.story.normal.parts'));}catch{}
          memories.push({label,trueEnding:key==='true',collected:+count,pieces});
        }
      }catch{}
    }
    album=window.HellAlbum.mount($('popBody'),{svg,sound,play:launchSingle,memories,replay:clip=>{
      closePopup();view('intro');
      if(clip)window.HellIntro.startOutro(title,clip);else window.HellIntro.start(title,false);
    }});
    $('popBody').querySelector('[data-entry]').focus({preventScroll:true});
  }
  function chooseBoard(previous){
    if(mode!=='title')title();
    chooseMode('single');
    const games=window.HellBranchGames.LIST;
    const order=[3,4,0,1,2].flatMap(cycle=>games.filter(g=>g.cycle===cycle));
    pop('single','둘이서 한 판','<button type="button" class="quick-duel">'+
      '<img alt="" src="'+window.HellArt.url('intro-witch-taunt')+'"><b>마녀전</b><span>회전 결계</span>'+svg('ward')+'</button>'+
      '<div class="quick-grid"></div>',[],closePopup);
    const grid=$('popBody').querySelector('.quick-grid'),duel=$('popBody').querySelector('.quick-duel');
    duel.onclick=()=>launchSingle('witch');
    duel.onkeydown=e=>{
      if(!['ArrowDown','KeyS','ArrowUp','KeyW'].includes(e.code))return;
      e.preventDefault();(e.code==='KeyW'||e.code==='ArrowUp'?grid.lastElementChild:grid.firstElementChild).focus();
      sound('flip');
    };
    for(const game of order){
      const button=document.createElement('button');
      button.type='button';button.dataset.board=game.id;
      const names=game.forms.map(form=>window.HellFormTools.nameOf(form));
      button.innerHTML='<span class="quick-icon">'+svg(game.icon)+'</span><span><small>'+names[0]+
        ' <i>×</i> <em>'+names[1]+'</em></small><strong>'+game.title+'</strong></span>';
      button.onclick=()=>launchSingle(game.id);
      grid.append(button);
    }
    const buttons=[...grid.children];
    grid.onkeydown=e=>{
      const d={ArrowLeft:-1,ArrowRight:1,ArrowDown:2,ArrowUp:-2,KeyA:-1,KeyD:1,KeyS:2,KeyW:-2}[e.code];
      if(!d)return;
      e.preventDefault();const i=buttons.indexOf(document.activeElement);
      const next=Math.abs(d)===2&&!buttons[i+d]?duel:buttons[(i+d+buttons.length)%buttons.length];
      next.focus();sound('flip');
    };
    (previous==='witch'?duel:buttons.find(b=>b.dataset.board===previous)||buttons[0]).focus({preventScroll:true});
  }
  function showMinigames(previousId) {
    if(mode==='demo')title();
    else if(mode==='minigame')window.HellRun.menu();
    if(mode!=='title'||modal)return;
    $('optionsBtn').focus({preventScroll:true});
    minigamePicker(previousId);
  }
  function selectMinigame(launch,back,direct=false){
    const begin=()=>{
      if(mode==='demo'&&!direct){leaveDemo(launch);return;}
      if(mode==='run'||mode==='minigame')window.HellRun.menu();
      else if(mode!=='title')title();
      closePopup();launch();
    };
    if(mode==='run'||(mode==='demo'&&!window.HellDemoCampaign.inspect()?.practice)){
      pop('switch-minigame','미니게임으로 이동할까요?','<p>현재 원정이 종료됩니다.</p>',[
        {name:'돌아가기',fn:back,secondary:true},{name:'이동하기',fn:begin},
      ],back);
      return;
    }
    begin();
  }
  function minigamePicker(previousId,back=closePopup) {
    sound('menu');
    pop('minigames','미니게임 QA','<div class="qa-lab"></div>',[],back);
    const go=(target,launch)=>selectMinigame(launch,()=>minigamePicker(target,back),true);
    lab.picker($('popBody').firstElementChild,previousId,{
      play:target=>go(target.key,()=>launchQA(target)),
      legacy:()=>go('legacy',()=>start('legacy')),
      lesson:id=>go(id,()=>{
        activateAudio();sound('confirm');view('minigame');window.HellRun.startMinigame(id);
      }),
    });
  }
  function launchQA(target){
    closePopup();activateAudio();sound('confirm');
    qa={target,outcome:null};
    document.body.dataset.qa='';
    qaButton.textContent='메모 F2';qaButton.title='일시정지 · 피드백 남기기';
    view(target.legacy?'minigame':'demo');
    if(target.legacy)window.HellRun.startMinigame(target.id,{qa:true,seed:target.seed});
    else window.HellDemoCampaign.startQA(target);
  }
  function leaveQA(){
    if(qa.target.legacy)window.HellRun.menu();else title();
  }
  function qaPicker(){
    const {target}=qa;
    leaveQA();
    if(target.node)options('branchMapBtn',target);
    else minigamePicker(target.review?'feedback':target.key);
  }
  function qaResult(outcome){
    qa.outcome=outcome;
    qaFeedback();
  }
  function qaFeedback(){
    const {target,outcome}=qa;
    const state=target.legacy?window.HellRun.inspect():window.HellDemoCampaign.inspect();
    const back=outcome?qaPicker:closePopup;
    const replay=next=>{leaveQA();launchQA(next);};
    const actions=[
      {name:target.node?'마인드맵':'목록',fn:qaPicker,secondary:true},
      {name:'다음 판',fn:()=>replay(lab.next(target)),secondary:true},
      {name:'같은 조건 재시작',fn:()=>replay(target),secondary:!outcome},
    ];
    if(!outcome)actions.push({name:'계속하기',fn:back});
    const heading=outcome?(outcome==='win'?'성공':'실패'):'일시정지';
    pop('qa-feedback',heading+' · '+target.name,'<div class="qa-lab"></div>',actions,back);
    lab.feedback($('popBody').firstElementChild,target,state,outcome,passMode);
    if(outcome)$('popFoot').lastElementChild.focus({preventScroll:true});
  }
  function help(back=closePopup) {
    const seat=(i,icon,keys,action,freeze)=>`<section class="manual-seat" aria-label="${i}P">
        <b>${svg(icon)} ${i}P</b>
        <div class="manual-move"><div class="manual-cross">${keys.map(key=>'<kbd>'+key+'</kbd>').join('')}</div><strong>✥</strong><small>이동</small></div>
        <div><kbd class="manual-act" data-input-cue="${action}">${window.HellTouchControls.cue(action)}</kbd><small>행동</small></div>
        <div class="manual-freeze"><kbd data-input-cue="${freeze}">${window.HellTouchControls.cue(freeze)}</kbd><small>몸통 · 시간 정지</small></div>
      </section>`;
    const old=mode==='run'||mode==='minigame';
    const hints=old?[['clock','1','공략'],['ward','2','감속']]:[
      ['rail','광차','같이 점프'],['anvil','대장간','돌려서 놓기'],['key','감옥','짝 잇기'],['ward','결계','세 판 돌파']
    ];
    const tiles=hints.map(([icon,name,action])=>'<li>'+svg(icon)+'<span>'+name+'</span><b>'+action+'</b></li>').join('');
    sound('menu');pop('help','조작법',
      '<div class="manual'+(old?' legacy':'')+'">'+
      seat(1,'sword',['W','A','S','D'],'SPACE','Q')+
      seat(2,'wand',['↑','←','↓','→'],'ENTER','⇧ 우측')+
      '<div class="manual-keys"><span><i></i>톡</span><span><i></i>꾹</span><span><i></i>떼기</span><span><i></i>연타</span></div>'+
      '<ul>'+tiles+'</ul>'+(window.navigator?.getGamepads?'<p class="pad-instructions">패드 참가　Ⓐ 1P　Ⓧ 2P　 ·　 Ⓛ 이동　Ⓐ 행동　Ⓧ 시간 정지</p>':'')+'</div>',okay(back),back);
  }
  function bag() {
    const s=mode==='run'?window.HellRun.inspect():window.HellRun.preview();
    const items=[...s.relics.map(item=>({...item,type:'유물'})),...(s.boosters||[]).map(item=>({...item,type:'준비물'})),...(s.activeBoosters||[]).map(item=>({...item,type:'사용 중'}))];
    const contents=new Map();
    for(const item of items){
      const owned=contents.get(item.id);if(owned)owned.count++;else contents.set(item.id,{...item,count:1});
    }
    const content=items.length?'<div class="gear-list">'+[...contents.values()].map(item=>'<div class="gear-entry"><img data-art="'+item.icon+'" alt=""><b>'+item.name+(item.count>1?' ×'+item.count:'')+'</b><small>'+item.type+'</small><span>'+item.desc+'</span></div>').join('')+'</div>':
      '<div class="empty-pouch"><img data-art="satchel" alt=""><p>주머니가 비었어요.</p></div>';
    pop('bag','공동 주머니',content,okay());
    mountPaintings($('popBody'));
  }
  function pauseMenu() {
    if(duet?.playing){duet.pause();return;}
    if(mode==='title')return;
    if(qa){
      pop('pause','QA 일시정지','',[
        {name:'피드백 · F2',fn:qaFeedback},
        {name:qa.target.node?'마인드맵':'목록',fn:qaPicker,secondary:true},
        {name:'타이틀로',fn:leaveQA,secondary:true},
        {name:'계속하기',fn:closePopup},
      ]);
      return;
    }
    if(mode==='demo'&&window.HellDemoCampaign.inspect()?.practice){
      const state=window.HellDemoCampaign.inspect(),single=state.duel?'witch':state.single;
      pop('pause','일시정지','',[
        single?{name:'다른 게임',fn:()=>leaveDemo(()=>chooseBoard(single))}:
          {name:'관문 선택',fn:()=>minigamePicker(undefined,pauseMenu)},
        {name:'타이틀로',secondary:true,fn:returnToTitle},
        {name:'계속하기',fn:closePopup},
      ]);
      return;
    }
    if(mode==='demo'||mode==='intro'){
      const toTitle=mode==='intro'&&window.HellIntro.isOutro?returnToTitle:()=>pop('abandon','원정을 끝낼까요?','<p>현재 원정의 진행이 종료됩니다.</p>',[
        {name:'계속하기',fn:closePopup},{name:'타이틀로',secondary:true,fn:returnToTitle},
      ]);
      pop('pause','일시정지','',[
        {name:'타이틀로',secondary:true,fn:toTitle},
        {name:'계속하기',fn:closePopup},
      ]);
      return;
    }
    if(mode==='minigame'){
      pop('pause','일시정지','',[
        {name:'타이틀로',secondary:true,fn:()=>window.HellRun.menu()},
        {name:'관문 선택',secondary:true,fn:()=>minigamePicker(window.HellRun.inspect().route[0],pauseMenu)},
        {name:'계속하기',fn:closePopup}]);
      return;
    }
    pop('pause','일시정지','',[
      {name:'타이틀로',secondary:true,fn:()=>pop('abandon','원정을 끝낼까요?','<p>현재 챕터의 진행이 종료됩니다.</p>',[{name:'계속하기',fn:closePopup},{name:'타이틀로',secondary:true,fn:()=>{closePopup();window.HellRun.menu()}}])},
      {name:'계속하기',fn:closePopup}]);
  }
  function credits(back=closePopup) {
    pop('credits','음악과 글꼴',$('creditTemplate').innerHTML+$('designNotes').innerHTML,okay(back),back);
  }
  function player(n) {
    const [left,right,up,down,...actions]=n===1?swordKeys:wandKeys;
    let x=Number(held(right))-Number(held(left)),y=Number(held(down))-Number(held(up));
    if(x&&y){x*=Math.SQRT1_2;y*=Math.SQRT1_2}
    return {x,y,jump:n===1&&edges.has('Space'),movementHeld:[left,right,up,down].some(held),lens:n===1&&(edges.has('Digit1')||edges.has('Numpad1')),frost:n===1&&(edges.has('Digit2')||edges.has('Numpad2')),
      left:edges.has(left),right:edges.has(right),up:edges.has(up),down:edges.has(down),
      freeze:freezeKeys[n-1].some(code=>edges.has(code)),action:actions.some(code=>edges.has(code)),held:actions.some(held)};
  }
  function hold(code, source=keys) {
    const fresh=!held(inputCode(code));
    source.add(code);
    if(playing())updateKeycap(code);
    return fresh;
  }
  function release(code, source=keys, cancelled=false) {
    source.delete(code);
    if(cancelled&&!held(inputCode(code)))edges.delete(inputCode(code));
    updateKeycap(code);
  }
  function press(code, source=keys) {
    if(!hold(code,source))return;
    if(mode==='intro'&&duet?.playing){if(isActionKey(code))duet.choice('next');return;}
    if(mode==='intro'){if(isActionKey(code)){sound('flip');window.HellIntro.advance()}return}
    if(mode==='title'){
      if(['KeyA','KeyD','ArrowLeft','ArrowRight'].includes(code)){
        const choices=['story','endless','single'];
        chooseMode(choices[(choices.indexOf(titleMode)+(code==='KeyA'||code==='ArrowLeft'?2:1))%3]);$('startBtn').focus({preventScroll:true});
      }
      if(isActionKey(code))$('startBtn').click();
      return;
    }
    edges.add(inputCode(code));
  }
  window.addEventListener('keydown',e=>{
    if(e.altKey||e.ctrlKey||e.metaKey)return;
    if(modal==='qa-feedback'&&(e.isComposing||e.keyCode===229))return;
    if(e.code==='F2'&&!duet?.visible&&!duet?.playing&&(qa||mode==='title')&&(!modal||modal==='qa-feedback')){
      e.preventDefault();
      if(!e.repeat){
        if(modal==='qa-feedback'){if(!qa.outcome)closePopup();else $('qaNote').focus();}
        else qaButton.click();
      }
      return;
    }
    if(!e.repeat){pad?.keyboard(e.code);resetPadFocus();}
    if(duet?.visible){
      if(e.code==='Escape'){e.preventDefault();if(!e.repeat)duet.back();}
      else if(!e.target.closest?.('input')&&padDirection[e.code]){
        e.preventDefault();if(!e.repeat)menuStep($('duet'),padDirection[e.code]);
      }else if(e.repeat&&isActionKey(e.code))e.preventDefault();
      return;
    }
    if(duet?.playing&&e.code==='Escape'){
      e.preventDefault();if(!e.repeat)duet.pause();return;
    }
    if(duet?.playing&&mode==='demo'&&isActionKey(e.code)&&
      !e.target.closest?.('.header-tools')&&document.querySelector('.demo-card[data-layout=result]:not([hidden])')){
      e.preventDefault();
      if(!e.repeat&&window.HellDemoCampaign.cardReadable&&!duet.seat){
        const chosen=e.target.closest?.('.demo-actions button')??document.querySelector('.demo-actions [data-demo-next]');
        chosen?.click();
      }
      return;
    }
    if(e.code==='Escape'){
      e.preventDefault();
      if(!e.repeat){
        if(modal)onPopupBack();
        else if(window.HellGateIntro.active)window.HellGateIntro.skip();
        else if(mode==='intro')window.HellIntro.skip();
        else pauseMenu();
      }
      return;
    }
    if(modal){
      if(e.target.closest?.('.qa-lab input,.qa-lab select,.qa-lab textarea'))return;
      if(e.repeat&&isActionKey(e.code))e.preventDefault();
      if(['sound','options','pause','abandon','minigames','qa-feedback'].includes(modal)&&padDirection[e.code]&&!e.target.closest?.('input,select,textarea')){
        e.preventDefault();if(!e.repeat)menuStep($('popup'),padDirection[e.code]);
      }
      return;
    }
    if(window.HellGateIntro.active){
      if(!controls.has(e.code))return;
      if(!isActionKey(e.code)||e.repeat||held(inputCode(e.code))||!e.target.closest?.('#campaignGate button'))e.preventDefault();
      if(!e.repeat&&playing())hold(e.code);
      return;
    }
    if(e.code==='Tab'&&!e.shiftKey&&playing()&&document.activeElement===document.body){
      e.preventDefault();$('optionsBtn').focus();return;
    }
    if(e.target.closest?.('select'))return;
    if(mode==='demo'&&!e.target.closest?.('.header-tools')&&window.HellDemoCampaign.cardReadable){
      const move={KeyA:-1,ArrowLeft:-1,KeyD:1,ArrowRight:1}[e.code];
      const row=move&&document.querySelector('.demo-card[data-layout=result]:not([hidden]) .demo-actions');
      if(row){
        e.preventDefault();if(e.repeat)return;
        const list=[...row.querySelectorAll('button:not([disabled])')],i=list.indexOf(document.activeElement);
        if(list.length){list[((i<0?0:i)+move+list.length)%list.length].focus({preventScroll:true});sound('flip');}
        return;
      }
    }
    if(isActionKey(e.code)){
      if(mode==='intro'&&e.repeat){e.preventDefault();return;}
      const control=e.target.closest?.('.part-choice')?null:e.target.closest?.('button,a,summary,input,label');
      if(control?.closest('.header-tools')){
        if(e.repeat)e.preventDefault();
        return;
      }
      if(mode==='demo'&&control?.closest('.demo-card')&&(!window.HellDemoCampaign.cardReadable||e.repeat)){
        e.preventDefault();return;
      }
      if(control&&(!playing()||control.matches('#bagBtn,.gate-intro button,.hr-rehearse,.minigame-result-actions button,.hr-example-tools button,.demo-card button:not([data-demo-next]),.demo-cutscene button,.spell-skip')))return;
    }
    if(controls.has(e.code)){e.preventDefault();if(!e.repeat){activateAudio();press(e.code)}}
  });
  window.addEventListener('keyup',e=>release(e.code));
  window.addEventListener('resize',()=>{if(mode==='demo')window.HellDemoCampaign.redraw()});
  window.addEventListener('pointerdown',e=>{
    if(e.button!==0)return;activateAudio();
    if(duet?.visible)return;
    if(modal){if(e.target===$('popup'))onPopupBack();return}
    if(window.HellGateIntro.active||playing()||e.target.closest('button,a,summary,details,[data-intro-control]'))return;
    if(mode==='intro'){e.preventDefault();sound('flip');if(duet?.playing)duet.choice('next');else window.HellIntro.advance();}
  });
  window.addEventListener('pointerup',e=>{if(e.pointerType==='touch')activateAudio();},true);
  function loseFocus(){
    stopWitchLine();clearInput();
    if(duet?.playing){duet.focusLost();return;}
    if(window.HellGateIntro.active)pauseAfterGate=true;
    else if(playing()&&!modal)pauseMenu();
  }
  const touch=window.HellTouchControls.connect((code,down,cancelled)=>{
    if(!down)release(code,touchKeys,cancelled);
    else if(playing()&&!modal&&!duet?.visible){
      pad?.keyboard(code);
      if(window.HellGateIntro.active)hold(code,touchKeys);
      else press(code,touchKeys);
    }
  },loseFocus);
  window.addEventListener('blur',loseFocus);
  window.addEventListener('pagehide',stopWitchLine);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)loseFocus();window.HellMusic?.pause(document.hidden||!!modal)});
  $('optionsBtn').closest('.header-tools').addEventListener('click',e=>{
    if(playing()&&e.detail)e.target.closest('button')?.blur();
  },true);
  document.addEventListener('play',event=>{if(event.target.tagName==='VIDEO')stopWitchLine();},true);
  $('surface').addEventListener('contextmenu',e=>e.preventDefault());
  $('albumBtn').onclick=openAlbum;
  const qaButton=document.createElement('button');
  qaButton.id='qaBtn';qaButton.type='button';qaButton.className='iconbtn';
  qaButton.setAttribute('aria-keyshortcuts','F2');qaButton.setAttribute('aria-haspopup','dialog');
  qaButton.onclick=()=>qa?qaFeedback():minigamePicker();
  document.querySelector('.header-tools').prepend(qaButton);
  $('singleMode').onclick=()=>chooseMode('single');
  $('storyMode').onclick=()=>chooseMode('story');$('endlessMode').onclick=()=>chooseMode('endless');
  $('startBtn').onclick=()=>start(titleMode);$('bagBtn').onclick=bag;$('popClose').onclick=()=>onPopupBack();
  $('soundBtn').onclick=toggleSound;$('optionsBtn').onclick=()=>duet?.playing?duet.pause():options();optionButton();
  document.querySelector('.header-tools').addEventListener('click',e=>{
    if(e.detail&&playing()&&e.currentTarget.contains(document.activeElement))document.activeElement.blur();
  });
  $('fullBtn').onclick=async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen()}catch{pop('screen','전체 화면','<p>이 브라우저에서는 F11 키로 전체 화면을 전환할 수 있습니다.</p>',okay())}};
  document.addEventListener('fullscreenchange',()=>{const t=document.fullscreenElement?'전체 화면 해제':'전체 화면';$('fullBtn').title=t;$('fullBtn').setAttribute('aria-label',t)});
  const coopBadge=document.createElement('p');
  coopBadge.className='title-coop';
  coopBadge.innerHTML='<b>2인 협동</b><span class="title-coop-dot"> · </span><span><kbd>1P WASD + SPACE</kbd> / <kbd>2P 방향키 + ENTER</kbd></span>';
  $('titleView').querySelector('.title-actions').append(coopBadge);
  const wind=document.querySelector('.embers');
  for(let i=0;i<17;i++){const el=document.createElement('i');el.style.cssText='--x:'+((i*61+7)%100)+'%;--dur:'+(7+i%6)+'s;--delay:-'+(i*1.21)+'s';wind.append(el)}
  const padDirection={KeyA:[-1,0],KeyD:[1,0],KeyW:[0,-1],KeyS:[0,1],
    ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]};
  function menuStep(container,[dx,dy]){
    const buttons=Array.from(container.querySelectorAll('button:not(:disabled),summary,input:not(:disabled)'))
      .filter(el=>el.getClientRects().length&&el.closest('[hidden],[inert]')===null);
    if(!buttons.length)return;
    const here=document.activeElement,at=buttons.indexOf(here);
    let next=buttons[0];
    if(at>=0){
      const ar=here.getBoundingClientRect();
      let best=Infinity;
      for(const el of buttons){
        if(el===here)continue;
        const r=el.getBoundingClientRect(),x=r.x-ar.x+(r.width-ar.width)/2,y=r.y-ar.y+(r.height-ar.height)/2;
        const forward=x*dx+y*dy,offset=Math.abs(x*dy-y*dx);
        if(forward<4)continue;
        const score=forward+offset*2.8;
        if(score<best){best=score;next=el;}
      }
      if(!Number.isFinite(best)){
        // Prefer a wrap in the same row or column over leaving the panel.
        const same=buttons.filter(el=>{
          const r=el.getBoundingClientRect();
          return dx?Math.abs((r.top+r.bottom-ar.top-ar.bottom)/2)<ar.height*.63:
            Math.abs((r.left+r.right-ar.left-ar.right)/2)<ar.width*.63;
        });
        next=(dx+dy>0?same[0]:same.at(-1))??here;
      }
    }
    if(next!==here){next.focus();sound('flip');}
  }
  function padChange(i,code,down,cancelled,joined){
    if(!down){release(code,padKeys,cancelled);return;}
    activateAudio();
    document.documentElement.classList.add('pad-focus');
    const act=isActionKey(code),dir=padDirection[code];
    if(duet?.visible){
      if(code==='Back'||code==='Menu')duet.back();
      else if(dir)menuStep($('duet'),dir);
      else if(act&&$('duet').contains(document.activeElement))document.activeElement.click();
      return;
    }
    if(duet?.playing&&(code==='Back'||code==='Menu')){duet.pause();return;}
    if(code==='Back'||code==='Menu'){
      if(modal)onPopupBack();
      else if(window.HellGateIntro.active)window.HellGateIntro.skip();
      else if(mode==='intro'&&code==='Back')window.HellIntro.skip();
      else if(mode==='title'){
        if(code==='Menu')options();else $('startBtn').focus();
      }else pauseMenu();
      return;
    }
    if(modal){
      const area=$('popup');
      if(modal==='qa-feedback'&&document.activeElement?.matches('input[type=text],textarea'))return;
      if(dir)menuStep(area,dir);
      else if(act&&area.contains(document.activeElement))document.activeElement.click();
      return;
    }
    if(window.HellGateIntro.active){if(playing())hold(code,padKeys);return;}
    if(mode==='title'){
      if(joined&&act){$('startBtn').focus();sound('confirm');return;}
      if(dir?.[1]){(dir[1]<0?$('albumBtn'):$('startBtn')).focus();sound('flip');return;}
      if(dir?.[0]&&document.activeElement?.closest('.title-tools')){(dir[0]<0?$('onlineBtn'):$('albumBtn')).focus();sound('flip');return;}
      if(act&&document.activeElement===$('onlineBtn')){$('onlineBtn').click();return;}
      if(act&&document.activeElement===$('albumBtn')){$('albumBtn').click();return;}
    }
    if(mode==='demo'&&window.HellDemoCampaign.cardReadable){
      const panel=document.querySelector('.demo-card[data-layout=result]:not([hidden]) .demo-actions');
      if(panel&&dir){menuStep(panel,dir);return;}
      if(panel&&act&&panel.contains(document.activeElement)){document.activeElement.click();return;}
      if(duet?.playing&&panel&&act){panel.querySelector('[data-demo-next]')?.click();return;}
    }
    press(code,padKeys);
  }
  const pad=window.HellPads?.connect({
    change:padChange,
    display(i,on){
      window.HellTouchControls.setPad(i,on);
      const left=pad.active(0)?'Ⓛ + Ⓐ':'WASD + SPACE',right=pad.active(1)?'Ⓛ + Ⓐ':'방향키 + ENTER';
      coopBadge.innerHTML='<b>2인 협동</b><span class="title-coop-dot"> · </span><span><kbd>1P '+left+'</kbd> / <kbd>2P '+right+'</kbd></span>';
    },
    disconnect(i){
      if(!playing()||modal)return;
      loseFocus();
      if(modal==='pause')$('popTitle').textContent=(i+1)+'P 패드 연결 끊김';
    }
  });
  function startPair(id,seed){
    window.HellTouchControls.onlineSeat(duet.seat);
    closePopup();clearInput();stopWitchLine();cartWheels(0);
    const c=window.HellDemoCampaign;
    window.HellGateIntro.cancel();window.HellIntro.stop();c.exit();
    menuBackground.forEach(el=>{el.inert=false;});
    if(id==='story'){
      view('intro');
      // A saved solo intro preference must not select a different scene on one device.
      window.HellIntro.start(()=>{view('demo');startCampaign(undefined,seed);},false);
      return;
    }
    view('demo');
    if(id==='endless')c.startEndless({seed});
    else if(id==='witch')c.duel(seed);
    else c.single(id,seed);
  }
  function resetPair(){
    window.HellTouchControls.onlineSeat(-1);
    window.HellGateIntro.cancel();pauseAfterGate=false;
    menuBackground.forEach(el=>{el.inert=false;});
    title();optionButton();
  }
  function readPair(){
    const c=window.HellDemoCampaign,one=player(duet.seat+1),alt=player(duet.seat?1:2);
    // Either keyboard layout or the first paired controller drives only this device's seat.
    const current={x:one.x||alt.x,y:one.y||alt.y};
    for(const key of ['left','right','up','down','action','held','freeze'])current[key]=one[key]||alt[key];
    current.held||=c.gateHeld(duet.seat);
    return window.HellDuetSync.pack(current);
  }
  function playPair(dt,input,render){
    peerInput=duet.seat?input.p1:input.p2;
    if(mode==='intro')window.HellIntro.drive(dt,input,render);
    else if(window.HellGateIntro.active)window.HellGateIntro.update(dt,render);
    else window.HellDemoCampaign.playLinked(dt,input,render);
  }
  function pausePair(value){
    clearInput();window.HellDemoCampaign.suspend(value);
    window.HellIntro.suspend(value);window.HellMusic?.pause(value||document.hidden);
    if(!value){last=performance.now();document.activeElement?.blur?.();}
  }
  function pairDigest(){
    return mode==='intro'?window.HellIntro.frameId:
      (window.HellGateIntro.active?'gate/':'')+window.HellDemoCampaign.fingerprint();
  }

  function resetPadFocus(){document.documentElement.classList.remove('pad-focus');}
  window.addEventListener('pointerdown',resetPadFocus,true);
  let last=performance.now(),titleTime=0,drawnTitle='';
  function frame(now) {
    const elapsed=Math.max(0,(now-last)/1000),dt=Math.min(.05,elapsed);last=now;
    try{
      pad?.scan();
      window.HellDisplay?.observe(elapsed,!document.hidden&&!modal&&!window.HellGateIntro.active&&
        (playing()||mode==='title'&&!window.HellDisplay.lowMotion));
      if(duet?.playing){if(!document.hidden)duet.frame(elapsed);return;}
      if(duet?.visible)return;
      if(modal==='album'&&!document.hidden)album?.tick(dt);
      if(mode==='title'&&!modal&&!document.hidden){
        const canvas=$('titleModels'),low=window.HellDisplay?.lowMotion;
        titleTime+=dt;
        if(Hell3D.fit(canvas,1150)){
          const art=window.HellDisplay?.faceArt;
          const identity=low?canvas.width+'/'+canvas.height+'/'+art+'/'+window.HellArt.get(art).naturalWidth:'';
          if(!low||drawnTitle!==identity)Hell3D.poster(canvas,'title',low? .24:titleTime);
          drawnTitle=low?identity:'';
        }
      }
      if(window.HellGateIntro.active){
        if(!document.hidden)window.HellGateIntro.update(dt);
      }else if(playing()&&!modal&&!document.hidden){
        const input={p1:player(1),p2:player(2)};
        if(mode==='demo')window.HellDemoCampaign.advanceFrame(Math.min(.25,elapsed),input);
        else window.HellRun.update(dt,input);
      }
    }finally{
      edges.clear();requestAnimationFrame(frame);
    }
  }
  function mountPaintings(root) {
    root.querySelectorAll('img[data-art]').forEach(el=>{
      const id=el.dataset.art;
      if(mode==='demo'&&el.matches('.player-portrait'))return;
      el.src=window.HellArt.ids.includes(id)?window.HellArt.url(id):window.Hell3D.icon(id);
    });
  }
  mountPaintings(document);
  // The reaction face also appears in canvas text. Ask the document for it before the first event.
  document.fonts?.load?.('400 24px "Coop Hell Reactions"','쿵! 성공!').catch(()=>{});
  document.querySelectorAll('.header-tools,.mode-select,#albumBtn,#onlineBtn').forEach(el=>{el.inert=false;});
  delete document.body.dataset.loading;
  duet=window.HellDuet?.mount({activateAudio,sound,svg,read:readPair,apply:playPair,digest:pairDigest,
    pause:pausePair,launch:startPair,reset:resetPair,clearInput,optionButton});
  window.HellApp={get online(){return duet?.playing?duet:null;},get network(){return duet?.info??null;},chooseBoard,cueDown,hud,sound,dialogueTone,readLine,witchLine,stopWitchLine,cartWheels,title,startCampaign,startOutro,openGate,closeGate,returnToTitle,showMinigames,qaResult,showBag:bag,showHelp:help,passMode:()=>!duet?.playing&&passMode,refreshMusic:setMusic,clearInput};soundUI();title();duet?.invite();requestAnimationFrame(frame);
  window.HellArt.preload().then(()=>mountPaintings(document)).catch(e=>console.error('원화 로딩 오류',e));
})();
