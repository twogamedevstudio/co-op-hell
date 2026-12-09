(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const svg = id => '<svg aria-hidden="true"><use href="#ic-' + id + '"/></svg>';
  const menuBackground = document.querySelectorAll('.header-tools, #runStatus, #surface > :not(#popup,#campaignGate,#touchControls)');
  let mode = 'title', modal = '', returnFocus = null, onPopupBack, currentHUD, branchOverlay;
  let pauseAfterGate = false;
  let audio = null, master = null, muted = false, passMode=false;
  try {passMode=localStorage.getItem('hell.test.pass')==='on';} catch {}
  function optionButton(){
    const button=$('optionsBtn');
    button.classList.toggle('test-on',passMode);
    button.title=passMode?'옵션 · 결과 디버그 켜짐':'옵션';
    button.setAttribute('aria-label',button.title);
  }
  function options(focusId){
    const buttons = [
      {id:'minigameBtn',name:'미니게임 선택',fn:()=>minigamePicker(undefined,()=>options('minigameBtn')),secondary:true},
      {id:'branchMapBtn',name:'분기 마인드맵',fn:openBranchMap,secondary:true},
      {id:'helpBtn',name:'조작법',fn:()=>help(()=>options('helpBtn')),secondary:true},
      {id:'creditsBtn',name:'음악 · 글꼴',fn:()=>credits(()=>options('creditsBtn')),secondary:true},
      ...okay(),
    ];
    if(mode!=='title')buttons.unshift({name:'일시정지',fn:pauseMenu,secondary:true});
    if(mode==='demo'&&window.HellDemoCampaign.canSealBossBoard()){
      buttons.unshift({name:'현재 판 봉인 (테스트)',secondary:true,fn:()=>{
        if(window.HellDemoCampaign.sealBossBoard())closePopup();
      }});
    }
    const best=mode==='title'&&currentHUD?.best?'<p class="option-record">최고 기록 '+currentHUD.best.toLocaleString('ko-KR')+'</p>':'';
    pop('options','옵션','<label class="pass-option"><input type="checkbox" id="passCheck"'+(passMode?' checked':'')+'><span><b>결과 테스트</b><small>마녀 원정: 성공·실패 선택 / 기존 원정: 실패해도 통과</small></span></label>'+best,buttons);
    const campaign=window.HellDemoCampaign;
    const launchDemo=(stage,state,extra)=>selectMinigame(()=>{
      activateAudio();sound('confirm');view('demo');campaign.start(stage,false,null,undefined,state,extra);
    },()=>options(),modal==='branchmap');
    function openBranchMap(){
      const back=()=>options('branchMapBtn');
      branchOverlay=campaign.branchMap(launchDemo,back,closePopup);
      modal='branchmap';onPopupBack=back;
      $('popup').hidden=true;
      document.body.append(branchOverlay);
      branchOverlay.showModal();
    }
    const setup=campaign.presenter?.(launchDemo);
    if(setup)$('popBody').prepend(setup);
    const tests=document.createElement('section');
    tests.className='minigame-tests';
    tests.innerHTML='<strong>현재 미니게임 테스트</strong><div>'+
      '<button id="debugForceWin" type="button" data-outcome="win">성공 처리</button>'+
      '<button id="debugForceLose" type="button" data-outcome="lose">실패 처리</button>'+
      '<button id="debugAutoWin" type="button" data-outcome="win">성공 자동 플레이</button>'+
      '<button id="debugAutoLose" type="button" data-outcome="lose">실패 자동 플레이</button>'+
      (mode==='demo'&&campaign.autoplay?'<button id="debugAutoStop" type="button" class="wide">자동 플레이 끄기</button>':'')+'</div>';
    $('popBody').prepend(tests);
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
        if(setup)setup.launchWith(extra);else launchDemo(0,undefined,extra);
      };
    }
    const stop=$('debugAutoStop');
    if(stop)stop.onclick=()=>{closePopup();campaign.stopAutoplay();};
    $('passCheck').onchange=e=>{passMode=e.target.checked;try{localStorage.setItem('hell.test.pass',passMode?'on':'off');}catch{}optionButton();};
    if(focusId)$(focusId)?.focus({preventScroll:true});
  }
  try {muted = localStorage.getItem('hell.audio.v1') === 'off'} catch {}
  const keys = new Set(), touchKeys = new Set(), edges = new Set();
  const swordKeys = ['KeyA','KeyD','KeyW','KeyS','Space'];
  const wandKeys = ['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Enter','NumpadEnter'];
  const freezeKeys=[['KeyQ','ShiftLeft'],['ShiftRight','Slash']];
  const controls = new Set([...swordKeys,...wandKeys,...freezeKeys.flat(),'Digit1','Digit2','Numpad1','Numpad2']);
  const isActionKey = code => code==='Space'||code==='Enter'||code==='NumpadEnter';
  const keycaps = new Map([...document.querySelectorAll('.player-hud kbd')].map(cap=>[cap.dataset.key,cap]));
  const inputCode = code => code==='NumpadEnter'?'Enter':code;
  const held = code => keys.has(code)||touchKeys.has(code)||(code==='Enter'&&keys.has('NumpadEnter'));
  function updateKeycap(code){
    const key=inputCode(code);
    keycaps.get(key)?.classList.toggle('key-held',held(key));
  }
  const clearInput = () => {
    touch.clear();keys.clear();touchKeys.clear();edges.clear();
    keycaps.forEach(cap=>cap.classList.remove('key-held'));
  };
  const playing = () => ['run','minigame','demo'].includes(mode);
  const musicMode = () => mode==='demo'?(window.HellDemoCampaign.stage===3?'boss':'run'):mode==='minigame'?'run':mode==='run'&&currentHUD?.boss?'boss':mode;
  function activateAudio() {
    if (muted) return;
    if (!audio) {
      const AudioClass = window.AudioContext || window.webkitAudioContext;
      if (AudioClass) {
        audio = new AudioClass(); master = audio.createGain(); master.gain.value = .55; master.connect(audio.destination);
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
  let witchAudio=null, lastWitchLine=null;
  const witchAudioAllowed=()=>!muted&&!modal&&!document.hidden&&(mode==='demo'||mode==='intro')&&
    ![...document.querySelectorAll('video')].some(video=>!video.paused&&!video.ended);

  function releaseWitchAudio(record) {
    if(witchAudio!==record)return false;
    witchAudio=null;clearTimeout(record.timer);
    return true;
  }

  function stopWitchAudio() {
    const record=witchAudio;
    if(record&&releaseWitchAudio(record))record.stop();
  }

  function stopWitchLine() {
    lastWitchLine=null;
    stopWitchAudio();
  }

  function witchChime(cast) {
    if(!witchAudioAllowed()||audio?.state!=='running'||!master)return;
    const bus=audio.createGain();
    bus.connect(master);
    const record={stop:()=>bus.disconnect()};
    witchAudio=record;
    record.timer=setTimeout(()=>{if(witchAudio===record)stopWitchAudio();},300);
    const notes=cast
      ? [[273,0,.11,'sine',.13,420],[410,.078,.155,'triangle',.105,296],[618,.102,.106,'sine',.035,456]]
      : [[374,0,.096,'triangle',.10,333],[337,.072,.166,'sine',.114,208],[531,.098,.115,'sine',.035,350]];
    for(const note of notes)tone(...note,0,bus);
  }

  function witchLine(text,kind='taunt',step) {
    if(typeof text!=='string'||!witchAudioAllowed())return;
    const line=Array.from(text.trim().replace(/\s+/g,' ')).slice(0,96).join('');
    const marker=`${kind}:${step??''}:${line}`;
    if(!line||marker===lastWitchLine)return;
    stopWitchAudio();lastWitchLine=marker;
    const cast=kind==='cast'||kind==='fail'&&step===2||(kind==='turn'||kind==='curse')&&step===1;
    if(kind==='fail'&&step===1)sound('witchLook');
    const synth=window.speechSynthesis, Utterance=window.SpeechSynthesisUtterance;
    let voice;
    try{
      if(Utterance&&!synth?.speaking&&!synth?.pending&&!synth?.paused){
        const localKorean=synth?.getVoices().filter(v=>v.localService===true&&/^ko(?:[-_]|$)/i.test(v.lang))??[];
        voice=localKorean.find(v=>/^ko[-_]kr$/i.test(v.lang))??localKorean[0];
      }
    }catch{ /* Voice discovery can be unavailable in an embedded browser. */ }
    if(!voice){witchChime(cast);return;}

    const deadline=performance.now()+(cast?1100:2140);
    let utterance;
    try{utterance=new Utterance(line);}catch{witchChime(cast);return;}
    utterance.voice=voice;
    utterance.lang=voice.lang.replace('_','-');
    utterance.rate=cast?1.14:Math.min(1.36,1.10+line.length*.006);
    utterance.pitch=cast?1.02:1.11;
    utterance.volume=.82;
    const record={started:false,stop(){
      utterance.onstart=utterance.onerror=utterance.onend=null;
      try{if(synth.speaking||synth.pending)synth.cancel?.();}catch{}
    }};
    const fail=()=>{
      if(releaseWitchAudio(record)&&!record.started)witchChime(cast);
    };
    utterance.onerror=fail;
    utterance.onend=()=>releaseWitchAudio(record);
    utterance.onstart=()=>{
      if(witchAudio!==record)return;
      if(!witchAudioAllowed()){stopWitchAudio();return;}
      record.started=true;
      clearTimeout(record.timer);
      record.timer=setTimeout(()=>{if(witchAudio===record)stopWitchAudio();},Math.max(0,deadline-performance.now()));
    };
    witchAudio=record;
    // Some browsers accept speak() before their native voice is ready. Do not
    // let delayed audio interrupt the next board or build up a speech queue.
    record.timer=setTimeout(()=>{
      if(witchAudio!==record)return;
      stopWitchAudio();witchChime(cast);
    },440);
    try{synth.speak(utterance);}catch{fail();}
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
  function sound(name) {
    if (name.startsWith('note')) {tone([261.63,329.63,392][Number(name.slice(-1))] || 392,0,.38,'triangle',.34);return}
    switch (name) {
      case 'formSword':scrape(4400,1050,.13,.15);tone(890,.037,.13,'triangle',.061,520);break;
      case 'formWand':tone(392,0,.16,'sine',.093,880);tone(1175,.087,.23,'sine',.059,1568);break;
      case 'formPickaxe':tone(213,0,.095,'triangle',.14,74);scrape(1500,640,.13,.17);tone(1420,.017,.072,'sine',.05,1160);break;
      case 'formRope':scrape(1500,4300,.105,.12);tone(336,.068,.070,'triangle',.074,108);break;
      case 'formTorch':scrape(390,1660,.23,.14);tone(98,0,.17,'triangle',.11,153);tone(520,.081,.095,'sine',.043,263);break;
      case 'formBucket':scrape(980,530,.20,.11);tone(212,0,.15,'sine',.12,82);
        [306,391,553].forEach((n,i)=>tone(n,.064+i*.045,.071,'sine',.053,n*1.23,(i-1)*.22));break;
      case 'formShield':tone(145,0,.13,'triangle',.13,81);tone(604,.026,.27,'sine',.08,535);tone(909,.047,.17,'sine',.047,872);break;
      case 'formBarrel':[112,95,79].forEach((n,i)=>tone(n,i*.063,.11,'triangle',.12,n*.61));scrape(690,290,.20,.10);break;
      case 'formKey':tone(1350,0,.078,'sine',.071,1000);tone(835,.060,.085,'triangle',.069,1047);
        tone(1568,.101,.17,'sine',.051);break;
      case 'formHammer':tone(112,0,.17,'triangle',.22,43);scrape(1620,530,.18,.20);
        tone(691,.012,.22,'sine',.095,553);break;
      case 'formLantern':tone(391,0,.21,'sine',.093,585);tone(784,.082,.24,'triangle',.048,1050);break;
      case 'formCrystal':[523,784,1319].forEach((n,i)=>tone(n,i*.036,.20,'sine',.081,n*1.26,(i-1)*.30));break;
      case 'rhythmHit':tone(205,0,.073,'triangle',.14,107);tone(1047,.014,.125,'sine',.087,1175);break;
      case 'prismBounce':[698,932,1245,1661].forEach((n,i)=>tone(n,i*.046,.125,'sine',.070,n*.94,i%2?.48:-.48));break;
      case 'lanternBeam':scrape(550,2820,.29,.064);tone(262,0,.27,'sine',.079,523);
        tone(1047,.111,.23,'sine',.052,880);break;
      case 'witchLook':tone(437,0,.16,'sine',.065,347,-.65);
        tone(462,.148,.18,'triangle',.056,554,.65);break;
      case 'ghostTag':tone(655,0,.087,'triangle',.11,378);tone(520,.052,.17,'sine',.084,218);break;
      case 'dialTick':tone(950,0,.034,'triangle',.087,480);break;
      case 'pinLock':tone(148,0,.079,'triangle',.14,76);tone(725,.047,.066,'triangle',.070,612);tone(1047,.070,.17,'sine',.071);break;
      case 'soulLatch':tone(261,0,.16,'sine',.12,520);tone(523,.085,.26,'triangle',.075,784);tone(784,.115,.23,'sine',.064);break;
      case 'boltWarn':tone(370,0,.13,'triangle',.111,492);tone(493,.161,.144,'triangle',.107,690);break;
      case 'coopCombo':[330,440,554,660].forEach((n,i)=>tone(n,i*.047,.23,'triangle',.087,n,i%2?.24:-.24));break;
      case 'shieldBlock':scrape(2260,780,.086,.14);tone(115,0,.14,'triangle',.16,56);tone(760,.025,.28,'sine',.074,590);break;
      case 'rockBreak':scrape(880,280,.19,.21);tone(105,0,.18,'triangle',.15,48);tone(198,.069,.12,'triangle',.076,71);break;
      case 'quenchSteam':scrape(3200,990,.38,.17);tone(200,0,.17,'sine',.090,72);tone(650,.066,.22,'sine',.043,258);break;
      case 'relaySword':tone(392,0,.09,'triangle',.075,430,-.55);tone(587,.065,.17,'sine',.08,587,-.4);break;
      case 'relayWand':tone(494,0,.09,'sine',.08,530,.55);tone(740,.065,.17,'triangle',.07,740,.4);break;
      case 'cartDepart':tone(146,0,.35,'triangle',.14,294);tone(440,.14,.32,'sine',.13,660);break;
      case 'cartSwitch':scrape(2800,720,.14,.22);tone(185,0,.052,'triangle',.12,115);break;
      case 'cartLand':tone(115,0,.105,'triangle',.13,47);scrape(920,310,.10,.15);break;
      case 'cartSwing':scrape(4400,610,.19,.30);tone(145,.08,.07,'triangle',.04,66,-.45);break;
      case 'cartBolt':tone(460,0,.13,'sine',.13,990,.40);tone(920,.065,.18,'triangle',.07,760,.50);break;
      case 'cartParry':tone(740,0,.11,'sine',.105,1047,.30);tone(1320,.055,.18,'triangle',.075,1650,.42);break;
      case 'cartHostileShot':tone(330,0,.21,'triangle',.072,146,-.16);break;
      case 'cartJump':tone(230,0,.24,'triangle',.13,680);break;
      case 'cartShield':tone(735,0,.21,'sine',.14,390,.44);tone(980,.06,.29,'triangle',.07,550);break;
      case 'cartBreak':tone(160,0,.095,'sawtooth',.09,72,-.4);tone(530,.05,.16,'triangle',.11,680);break;
      case 'cartHit':tone(104,0,.20,'sawtooth',.14,41);tone(144,.08,.10,'triangle',.1,58);break;
      case 'cartAmbush':tone(196,0,.23,'triangle',.11);tone(261,.17,.24,'triangle',.11);break;
      case 'cartBrake':tone(620,0,.32,'sine',.10,330);tone(440,.26,.26,'triangle',.10,220);break;
      case 'cartShut':tone(82,0,.38,'triangle',.16,42);tone(370,.20,.24,'sine',.10,554);break;
      case 'cartUpgrade':[392,494,587,784,988].forEach((v,i)=>tone(v,i*.07,.46,'sine',.13));break;
      case 'count':tone(330,0,.12,'triangle',.19);break;
      case 'go':tone(523,0,.13,'triangle',.21);tone(784,.075,.20,'triangle',.18);break;
      case 'door':tone(95,0,.42,'sawtooth',.12,36);tone(158,.28,.13,'triangle',.13,66);break;
      case 'coin':tone(790,0,.10,'square',.055);tone(1184,.09,.26,'square',.045);break;
      case 'win':[392,494,587,784].forEach((n,i)=>tone(n,i*.065,.22,'triangle',.21));break;
      case 'lose':[294,233,175].forEach((n,i)=>tone(n,i*.12,.28,'triangle',.16));break;
      case 'spell':tone(390,0,.18,'triangle',.12,960);break;
      case 'hit':tone(190,0,.10,'sawtooth',.10,48);break;
      case 'forgeClang':scrape(3100,1150,.14,.24);tone(176,0,.10,'triangle',.21,65);
        tone(797,0,.31,'sine',.16);tone(1319,.013,.22,'sine',.10);break;
      case 'forgeMiss':tone(135,0,.10,'triangle',.15,58);scrape(900,310,.09,.10);break;
      case 'boss':tone(155,0,.55,'sawtooth',.11,58);break;
      case 'turnLeft':
      case 'turnRight': {
        const side=name==='turnLeft'?-1:1;
        tone(84,0,.50,'triangle',.17,47,side*-.45);
        [0,.13,.28].forEach((delay,i)=>tone(190+i*58,delay,.12,'triangle',.082,94+i*20,(i-1)*side*.65));
        break;
      }
      case 'witchCurse':tone(262,0,.49,'sine',.18,466);tone(311,.15,.46,'triangle',.12,698);break;
      case 'wardBreak':[196,294,392,494,587].forEach((n,i)=>tone(n,i*.1,.74,'triangle',.18,n*1.12));break;
      case 'flip':tone(310,0,.065,'square',.038,425);break;
      default:tone(480,0,.08,'triangle',.15,700);break;
    }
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
    if(master)master.gain.value=muted?0:.55;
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
  function startCampaign(losses) {
    window.HellBodyParts?.nextCycle();
    window.HellDemoCampaign.start(0,false,null,losses);
  }
  function startOutro(options={}) {
    view('intro');
    window.HellIntro.startOutro(title,{...options,trueEnding:window.HellBodyParts?.isComplete?.()??false,collected:window.HellBodyParts?.count?.()??0,total:10});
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
  function start(variant) {
    if(mode!=='title')return;
    activateAudio();sound('confirm');
    const intro=()=>{
      view('intro');
      window.HellIntro.start(()=>{
        if(mode!=='intro')return;
        if(variant==='legacy'){view('run');window.HellRun.start();}
        else{view('demo');startCampaign();}
      });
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
    dismissBranchMap();
    modal='';onPopupBack=null;clearInput();$('popup').hidden=true;
    $('popBody').replaceChildren();$('popFoot').replaceChildren();
    menuBackground.forEach(item=>{item.inert=false;});
    window.HellRun.suspend(false);window.HellDemoCampaign?.suspend(false);window.HellIntro?.suspend(false);window.HellMusic?.pause(document.hidden);
    if(returnFocus?.isConnected&&returnFocus!==document.body&&!(playing()&&returnFocus.closest('.header-tools')))
      returnFocus.focus({preventScroll:true});
    returnFocus=null;
  }
  const okay = (fn=closePopup) => [{name:'돌아가기',fn}];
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
    if(!direct&&(mode==='run'||(mode==='demo'&&!window.HellDemoCampaign.inspect()?.practice))){
      pop('switch-minigame','미니게임으로 이동할까요?','<p>현재 원정이 종료됩니다.</p>',[
        {name:'돌아가기',fn:back,secondary:true},{name:'이동하기',fn:begin},
      ],back);
      return;
    }
    begin();
  }
  function minigamePicker(previousId,back=closePopup) {
    sound('menu');
    pop('minigames','미니게임 선택',
      '<h3 class="game-set-heading">마녀 원정 · 변신 연습</h3><div class="practice-list minigame-list"></div>'+
      '<div class="classic-heading"><h3 class="game-set-heading">기존 미니게임</h3><button type="button" class="legacy-start">기존 관문 원정</button></div>'+
      '<div class="classic-list minigame-list"></div>',okay(back),back);
    const returnToPicker=()=>minigamePicker(previousId,back);
    const practice=$('popBody').querySelector('.practice-list');
    window.HellDemoCampaign.stages.forEach((name,stage)=>{
      const button=document.createElement('button');
      button.type='button';button.textContent=name;button.dataset.stage=stage;
      button.onclick=()=>selectMinigame(()=>{
        activateAudio();sound('confirm');view('demo');
        window.HellDemoCampaign.start(stage,true);
      },returnToPicker);
      practice.append(button);
    });
    $('popBody').querySelector('.legacy-start').onclick=()=>selectMinigame(()=>start('legacy'),returnToPicker);
    const list=$('popBody').querySelector('.classic-list');
    let initialButton;
    window.HellMinis.games.forEach(game=>{
      const button=document.createElement('button'),name=document.createElement('strong'),time=document.createElement('small');
      button.type='button';name.textContent=game.name;time.textContent=game.duration+'초';
      button.append(name,time);
      button.onclick=()=>selectMinigame(()=>{
        activateAudio();sound('confirm');view('minigame');
        window.HellRun.startMinigame(game.id);
      },returnToPicker);
      list.append(button);
      if(game.id===previousId)initialButton=button;
    });
    (initialButton||practice.firstElementChild)?.focus();
  }
  function help(back=closePopup) {
    const cue=window.HellTouchControls.cue, cap=key=>'<kbd>'+cue(key)+'</kbd>';
    sound('menu');pop('help','조작법',
      '<div class="help-player"><b>1P · 검</b><span>'+cap('WASD')+' 이동 + '+cap('SPACE')+' 행동</span></div>'+
      '<div class="help-player wand"><b>2P · 지팡이</b><span>'+cap('방향키')+' 이동 + '+cap('ENTER')+' 행동</span></div>'+
      '<p class="touch-help">기기를 가로로 두고 왼쪽 1P, 오른쪽 2P 조이스틱으로 이동하세요. 행동 버튼은 필요에 따라 누르거나 길게 누른 뒤 놓으세요.</p>'+
      '<p><b>광차</b> · 같은 방향을 함께 눌러 속도와 선로를 바꾸세요. 틈에 금빛 도약 표식이 켜지면 '+cue('SPACE + ENTER')+'를 함께 누르고, 그 외에는 각자 공격합니다. 유령 해골은 두 사람 모두 맞혀야 쓰러집니다. 화살표 선로에서 '+cue('S + ↓')+'를 유지하세요.</p>'+
      '<p><b>대장간</b> · 바닥 안내를 따라 각자 색 손잡이로 가세요. 1P '+cap('A/D')+', 2P '+cap('←/→')+'를 같은 방향으로 누르고 표식에 두 입력을 함께 놓으세요. 내 색 원에서 타격하고, 원이 옮겨지면 따라가세요. 다음 단조는 새 손잡이에서 시작합니다.</p>'+
      '<p><b>감옥</b> · 이어진 룬 짝을 누르고 각자 색 길을 걸으세요. 2P가 열쇠를 밝히고 1P가 금빛 간수를 잡습니다. 2P는 뒤섞인 간수 중 진짜를 잡으세요.</p>'+
      '<p><kbd>1</kbd> 돋보기: 3초 멈춤·공략 보기. <kbd>2</kbd> 모래시계: 4초 감속. 왕좌에서는 금화 7개로 모래시계를 한 번 더 쓸 수 있어요.</p>',okay(back),back);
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
    if(mode==='title')return;
    if(mode==='demo'&&window.HellDemoCampaign.inspect()?.practice){
      pop('pause','일시정지','',[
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
    if(mode==='intro'){if(isActionKey(code)){sound('flip');window.HellIntro.advance()}return}
    if(mode==='title'){
      if(['KeyA','KeyD','ArrowLeft','ArrowRight'].includes(code))$('startBtn').focus({preventScroll:true});
      if(isActionKey(code))$('startBtn').click();
      return;
    }
    edges.add(inputCode(code));
  }
  window.addEventListener('keydown',e=>{
    if(e.altKey||e.ctrlKey||e.metaKey)return;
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
      if(e.repeat&&isActionKey(e.code))e.preventDefault();
      return;
    }
    if(window.HellGateIntro.active){
      if(!controls.has(e.code))return;
      if(!isActionKey(e.code)||e.repeat||held(inputCode(e.code))||!e.target.closest?.('#campaignGate button'))e.preventDefault();
      if(!e.repeat&&playing())hold(e.code);
      return;
    }
    if(e.target.closest?.('select'))return;
    if(isActionKey(e.code)){
      if(mode==='intro'&&e.repeat){e.preventDefault();return;}
      const control=e.target.closest?.('.part-choice')?null:e.target.closest?.('button,a,summary,input,label');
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
    if(modal){if(e.target===$('popup'))onPopupBack();return}
    if(window.HellGateIntro.active||playing()||e.target.closest('button,a,summary,details,[data-intro-control]'))return;
    if(mode==='intro'){e.preventDefault();sound('flip');window.HellIntro.advance();}
  });
  window.addEventListener('pointerup',e=>{if(e.pointerType==='touch')activateAudio();},true);
  function loseFocus(){
    stopWitchLine();clearInput();
    if(window.HellGateIntro.active)pauseAfterGate=true;
    else if(playing()&&!modal)pauseMenu();
  }
  const touch=window.HellTouchControls.connect((code,down,cancelled)=>{
    if(!down)release(code,touchKeys,cancelled);
    else if(playing()&&!modal){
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
  $('startBtn').onclick=()=>start('b');$('bagBtn').onclick=bag;$('popClose').onclick=()=>onPopupBack();
  $('soundBtn').onclick=toggleSound;$('optionsBtn').onclick=()=>options();optionButton();
  $('fullBtn').onclick=async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen()}catch{pop('screen','전체 화면','<p>이 브라우저에서는 F11 키로 전체 화면을 전환할 수 있습니다.</p>',okay())}};
  document.addEventListener('fullscreenchange',()=>{const t=document.fullscreenElement?'전체 화면 해제':'전체 화면';$('fullBtn').title=t;$('fullBtn').setAttribute('aria-label',t)});
  const coopBadge=document.createElement('p');
  coopBadge.className='title-coop';
  coopBadge.innerHTML='<b>1 키보드 2인 협동</b><span class="title-coop-dot"> · </span><span><kbd>1P WASD+SPACE</kbd> / <kbd>2P 방향키+ENTER</kbd></span>';
  $('titleView').querySelector('.title-actions').append(coopBadge);
  const wind=document.querySelector('.embers');
  for(let i=0;i<17;i++){const el=document.createElement('i');el.style.cssText='--x:'+((i*61+7)%100)+'%;--dur:'+(7+i%6)+'s;--delay:-'+(i*1.21)+'s';wind.append(el)}
  let last=performance.now(),titleTime=0;
  function frame(now) {
    const elapsed=Math.max(0,(now-last)/1000),dt=Math.min(.05,elapsed);last=now;
    try{
      if(mode==='title'&&!modal&&!document.hidden){
        titleTime+=dt;const canvas=$('titleModels');
        if(Hell3D.fit(canvas,1150))Hell3D.poster(canvas,'title',titleTime);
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
  window.HellApp={hud,sound,witchLine,stopWitchLine,cartWheels,title,startCampaign,startOutro,openGate,closeGate,returnToTitle,showMinigames,showBag:bag,showHelp:help,passMode:()=>passMode,refreshMusic:setMusic,clearInput};soundUI();title();requestAnimationFrame(frame);
  window.HellArt.preload().then(()=>mountPaintings(document)).catch(e=>console.error('원화 로딩 오류',e));
})();
