(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const svg = id => '<svg aria-hidden="true"><use href="#ic-' + id + '"/></svg>';
  const menuItems = ['startBtn','minigameBtn','helpBtn'];
  const phases = {title:'입장 대기',gateIntro:'관문 소개',demo:'튜토리얼',demoEnd:'튜토리얼 종료',doorClosing:'문 닫는 중',countdown:'시작 준비',startCue:'시작',opening:'문 열림',play:'전투 중',reaction:'관문 결과',closing:'전투 결산',payout:'돌파 보상',shop:'지옥 상점',event:'우연한 조우',receipt:'정산',finisher:'협동 필살기',finalblow:'마지막 일격',victory:'챕터 클리어',defeat:'원정 종료'};
  let mode = 'title', modal = '', selected = 0, returnFocus = null, currentHUD;
  let audio = null, master = null, muted = false, menuFocus = false, passMode=false;
  try {passMode=localStorage.getItem('hell.test.pass')==='on';} catch {}
  function optionButton(){
    $('optionsBtn').classList.toggle('test-on',passMode);
    $('optionsBtn').textContent=passMode?'옵션 · 통과 ON':'옵션';
  }
  function options(){
    pop('options','게임 옵션','<label class="pass-option"><input type="checkbox" id="passCheck"'+(passMode?' checked':'')+'><span><b>통과모드</b><small>테스트용</small></span></label><p>실패한 관문과 보스를 체력 소모 없이 통과합니다. 일반 관문을 건너뛰면 거래용 금화 4개를 받습니다. 통과를 사용한 원정은 최고 점수에서 제외됩니다.</p>',okay());
    $('passCheck').onchange=e=>{passMode=e.target.checked;try{localStorage.setItem('hell.test.pass',passMode?'on':'off');}catch{}optionButton();};
  }
  try {muted = localStorage.getItem('hell.audio.v1') === 'off'} catch {}
  const keys = new Set(), edges = new Set();
  const controls = new Set(['KeyW','KeyA','KeyS','KeyD','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Space','Digit1','Digit2','Numpad1','Numpad2']);
  const clearInput = () => {keys.clear();edges.clear()};
  const playing = () => mode==='run'||mode==='minigame';
  const musicMode = () => mode==='minigame'?'run':mode==='run'&&currentHUD?.boss?'boss':mode;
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
  function tone(freq, delay, duration, wave = 'triangle', level = .12, end = freq) {
    if (!audio || muted || audio.state !== 'running') return;
    const start = audio.currentTime + delay, osc = audio.createOscillator(), g = audio.createGain();
    osc.type = wave; osc.frequency.setValueAtTime(freq,start); osc.frequency.exponentialRampToValueAtTime(Math.max(28,end),start+duration);
    g.gain.setValueAtTime(.0001,start);g.gain.exponentialRampToValueAtTime(level,start+.008);g.gain.exponentialRampToValueAtTime(.0001,start+duration);
    osc.connect(g);g.connect(master);osc.start(start);osc.stop(start+duration+.02);osc.onended=()=>{osc.disconnect();g.disconnect()};
  }
  function sound(name) {
    if (name.startsWith('note')) {tone([261.63,329.63,392][Number(name.slice(-1))] || 392,0,.38,'triangle',.34);return}
    switch (name) {
      case 'count':tone(330,0,.12,'triangle',.19);break;
      case 'go':tone(523,0,.13,'triangle',.21);tone(784,.075,.20,'triangle',.18);break;
      case 'door':tone(95,0,.42,'sawtooth',.12,36);tone(158,.28,.13,'triangle',.13,66);break;
      case 'coin':tone(790,0,.10,'square',.055);tone(1184,.09,.26,'square',.045);break;
      case 'win':[392,494,587,784].forEach((n,i)=>tone(n,i*.065,.22,'triangle',.21));break;
      case 'lose':[294,233,175].forEach((n,i)=>tone(n,i*.12,.28,'triangle',.16));break;
      case 'spell':tone(390,0,.18,'triangle',.12,960);break;
      case 'hit':tone(190,0,.10,'sawtooth',.10,48);break;
      case 'boss':tone(155,0,.55,'sawtooth',.11,58);break;
      case 'flip':tone(310,0,.065,'square',.038,425);break;
      default:tone(480,0,.08,'triangle',.15,700);break;
    }
  }
  function setMusic() {window.HellMusic?.mute(muted);window.HellMusic?.play(musicMode());window.HellMusic?.pause(document.hidden || !!modal)}
  function soundUI() {
    $('soundBtn').innerHTML=svg(muted?'mute':'sound');
    $('soundBtn').title=muted?'소리 켜기':'소리 끄기';$('soundBtn').setAttribute('aria-label',$('soundBtn').title);$('soundBtn').setAttribute('aria-pressed',String(!muted));
  }
  function toggleSound() {
    muted=!muted;try {localStorage.setItem('hell.audio.v1',muted?'off':'on')} catch {}
    if(master)master.gain.value=muted?0:.55;
    window.HellMusic?.mute(muted);if(!muted){activateAudio();sound('menu')}soundUI();
  }
  function hud(state) {
    currentHUD=state;
    $('hearts').innerHTML=Array.from({length:state.maxHp},(_,i)=>'<svg aria-hidden="true" class="'+(i<state.hp?'':'empty')+'"><use href="#ic-heart"/></svg>').join('');
    $('hearts').setAttribute('aria-label','체력 '+state.hp+' / '+state.maxHp);$('coins').textContent=state.coins;
    const relicCount=state.relics.length;
    const supplies=(state.boosters?.length||0)+(state.activeBoosters?.length||0);
    $('bagCount').textContent=(relicCount||supplies)?[relicCount?'유물 '+relicCount:'',supplies?'소모품 '+supplies:''].filter(Boolean).join(' / '):'비어 있음';
    $('multValue').textContent='×'+Number(state.mult??1).toLocaleString('ko-KR',{maximumFractionDigits:2});
    const atStop=state.phase==='event'||state.phase==='shop';
    $('wayLabel').textContent=mode==='run'?(atStop?'다음 관문':state.boss?'현재 위치':'돌파 뒤'):'일반 관문 3회';
    $('wayValue').textContent=mode==='run'?(atStop?(window.HellMinis.games.find(g=>g.id===state.route?.[state.stage])?.name||'왕좌'):state.nextStop):'보스 1회';
    const done=state.phase==='victory'?4:state.cleared;
    $('routeCount').textContent=done+' / 4';
    [...$('routeStops').querySelectorAll('b')].forEach((el,i)=>{el.classList.toggle('done',i<done);el.classList.toggle('active',i>=done && i===state.stage-1)});
    $('sideState').textContent=mode==='intro'?'서막 상영 중':state.phase==='practice'?'거울 극장 연습':(phases[state.phase] || '입장 대기');
    $('scoreLabel').textContent=mode==='run'?'런 점수':'최고 점수';$('scoreValue').textContent=(mode==='run'?state.score:state.best).toLocaleString('ko-KR');
    $('activeContract').hidden=!state.contract;
    $('activeContract').textContent=state.contract||'';
    $('bestRecord').hidden=mode!=='title'||!state.best;
    $('bestRecord').textContent=state.best?'최고 기록 '+state.best.toLocaleString('ko-KR'):'';
    if(mode==='run')window.HellMusic?.play(musicMode());
  }
  function view(next) {
    mode=next;document.body.dataset.view=next;clearInput();$('titleView').hidden=next!=='title';$('runView').hidden=!playing();$('introView').hidden=next!=='intro';
    $('runView').setAttribute('aria-label',next==='minigame'?'미니게임':'챕터 진행');
    $('pauseBtn').disabled=next==='title';$('surface').dataset.view=next;
    document.activeElement?.blur?.();setMusic();
  }
  function title() {
    window.HellIntro?.stop();closePopup();view('title');selected=0;menuFocus=false;selectMenu(0);$('runView').replaceChildren();
    hud(window.HellRun.preview());
  }
  function start() {
    if(mode!=='title'||modal)return;
    activateAudio();sound('confirm');view('intro');$('sideState').textContent='서막 상영 중';
    window.HellIntro.start(()=>{if(mode==='intro'){view('run');window.HellRun.start()}});
  }
  function selectMenu(i) {
    selected=i;
    menuItems.forEach((id,n)=>$(id).classList.toggle('key-selected',menuFocus&&i===n));
    $(menuItems[i]).append($('menuKey'));
  }
  function pop(name,heading,body,buttons) {
    if(!modal) returnFocus=document.activeElement; modal=name;clearInput();window.HellRun.suspend(true);window.HellIntro?.suspend(true);window.HellMusic?.pause(true);
    $('popTitle').textContent=heading;$('popBody').innerHTML=body;$('popBody').hidden=!body;$('popBody').scrollTop=0;
    $('popFoot').replaceChildren();buttons.forEach(({name:label,fn,secondary})=>{const el=document.createElement('button');el.className='pop-action'+(secondary?' secondary':'');el.textContent=label;el.onclick=fn;$('popFoot').append(el)});
    $('popup').dataset.dialog=name;$('popup').hidden=false;$('popup').querySelector('.popup-card').scrollTop=0;$('popClose').focus({preventScroll:true});
  }
  function closePopup() {
    if(!modal)return;modal='';clearInput();$('popup').hidden=true;window.HellRun.suspend(false);window.HellIntro?.suspend(false);window.HellMusic?.pause(document.hidden);
    if(returnFocus?.isConnected && returnFocus!==document.body)returnFocus.focus({preventScroll:true});returnFocus=null;
  }
  const okay = () => [{name:'돌아가기',fn:closePopup}];
  function showMinigames(previousId) {
    if(mode==='minigame'){
      window.HellRun.menu();
      $('minigameBtn').focus({preventScroll:true});
    }
    if(mode!=='title'||modal)return;
    sound('menu');
    pop('minigames','미니게임 선택','<div class="minigame-list"></div>',[]);
    const list=$('popBody').firstElementChild;
    let initialButton;
    window.HellMinis.games.forEach(game=>{
      const button=document.createElement('button'),name=document.createElement('strong'),time=document.createElement('small');
      button.type='button';name.textContent=game.name;time.textContent=game.duration+'초';
      button.append(name,time);
      button.onclick=()=>{
        closePopup();activateAudio();sound('confirm');view('minigame');
        window.HellRun.startMinigame(game.id);
      };
      list.append(button);
      if(game.id===previousId)initialButton=button;
    });
    (initialButton||list.firstElementChild)?.focus();
  }
  function help() {
    sound('menu');pop('help','둘이서 조작하기',
      '<div class="help-player"><b>1P　검</b><span>W A S D로 이동 · 스페이스로 행동</span></div>'+
      '<div class="help-player wand"><b>2P　지팡이</b><span>방향키로 이동 · 좌클릭으로 마법</span></div>'+
      '<p>관문 셋을 돌파하고 왕좌에서 세 장치를 차례로 작동시키세요.</p>'+
      '<p><kbd>1</kbd> 돋보기는 3초간 멈춰 공략을 보여 줍니다. <kbd>2</kbd> 모래시계는 4초간 시간을 늦춥니다. 왕좌에서 모래시계가 떨어지면 금화 7개로 한 번 더 쓸 수 있습니다.</p>',okay());
  }
  function bag() {
    const s=mode==='run'?window.HellRun.inspect():window.HellRun.preview();
    const items=[...s.relics.map(item=>({...item,type:'유물'})),...(s.boosters||[]).map(item=>({...item,type:'준비물'})),...(s.activeBoosters||[]).map(item=>({...item,type:'사용 중'}))];
    const contents=new Map();
    for(const item of items){
      const owned=contents.get(item.id);if(owned)owned.count++;else contents.set(item.id,{...item,count:1});
    }
    const content=items.length?'<div class="gear-list">'+[...contents.values()].map(item=>'<div class="gear-entry"><img data-art="'+item.icon+'" alt=""><b>'+item.name+(item.count>1?' ×'+item.count:'')+'</b><small>'+item.type+'</small><span>'+item.desc+'</span></div>').join('')+'</div>':
      '<div class="empty-pouch"><img data-art="satchel" alt="상인의 유물 가방"><p>상점과 길목에서 얻은 물건을 여기에 보관합니다.</p></div>';
    pop('bag','공동 주머니',content,okay());
    mountPaintings($('popBody'));
  }
  function pauseMenu() {
    if(mode==='title')return;
    if(mode==='minigame'){
      pop('pause','일시정지','',[
        {name:'타이틀로',secondary:true,fn:()=>window.HellRun.menu()},
        {name:'관문 선택',secondary:true,fn:()=>{closePopup();showMinigames(window.HellRun.inspect().route[0]);}},
        {name:'계속하기',fn:closePopup}]);
      return;
    }
    pop('pause','일시정지','',[
      {name:'타이틀로',secondary:true,fn:()=>pop('abandon','원정을 끝낼까요?','<p>현재 챕터의 진행이 종료됩니다.</p>',[{name:'계속하기',fn:closePopup},{name:'타이틀로',secondary:true,fn:()=>{closePopup();window.HellRun.menu()}}])},
      {name:'계속하기',fn:closePopup}]);
  }
  function credits() {
    pop('credits','음악과 글꼴',$('creditTemplate').innerHTML+$('designNotes').innerHTML,okay());
  }
  function player(n) {
    const c=n===1?['KeyA','KeyD','KeyW','KeyS','Space']:['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Mouse0'];
    let x=Number(keys.has(c[1]))-Number(keys.has(c[0])),y=Number(keys.has(c[3]))-Number(keys.has(c[2]));
    if(x&&y){x*=Math.SQRT1_2;y*=Math.SQRT1_2}
    return {x,y,lens:n===1&&(edges.has('Digit1')||edges.has('Numpad1')),frost:n===1&&(edges.has('Digit2')||edges.has('Numpad2')),left:edges.has(c[0]),right:edges.has(c[1]),up:edges.has(c[2]),down:edges.has(c[3]),action:edges.has(c[4]),held:keys.has(c[4])};
  }
  function press(code) {
    if(keys.has(code))return;keys.add(code);
    if(modal) {
      if(code==='Space'){closePopup();return}
      return;
    }
    if(mode==='intro'){if(code==='Space'||code==='Mouse0'){sound('flip');window.HellIntro.advance()}return}
    if(mode==='title'){
      if(['KeyA','KeyD','ArrowLeft','ArrowRight'].includes(code)){
        const offset=code==='KeyA'||code==='ArrowLeft'?-1:1;
        menuFocus=true;selectMenu((selected+offset+menuItems.length)%menuItems.length);
        $(menuItems[selected]).focus({preventScroll:true});sound('flip');
      }
      if(code==='Space'||code==='Mouse0')$(menuItems[selected]).click();
      return;
    }
    edges.add(code);
  }
  window.addEventListener('keydown',e=>{
    if(e.altKey||e.ctrlKey||e.metaKey)return;
    if(e.code==='Escape'){e.preventDefault();if(!e.repeat){if(modal)closePopup();else pauseMenu()}return}
    if(e.code==='Space'){
      if((modal||mode==='intro')&&e.target.closest?.('button,a,summary,input,label'))return;
      if(mode==='title'&&e.target.closest?.('.start-row button'))return;
      if(mode==='minigame'&&e.target.closest?.('#runView button'))return;
    }
    if(controls.has(e.code)){e.preventDefault();if(!e.repeat){activateAudio();press(e.code)}}
  });
  window.addEventListener('keyup',e=>keys.delete(e.code));
  window.addEventListener('pointerdown',e=>{
    if(e.button!==0)return;activateAudio();
    if(e.target.closest('button,a,summary,details,[data-intro-control]'))return;
    if(modal){if(e.target===$('popup'))closePopup();return}
    if(mode!=='title'||e.target.closest('#titleView')){e.preventDefault();press('Mouse0')}
  });
  window.addEventListener('pointerup',e=>{if(e.button===0)keys.delete('Mouse0')});
  window.addEventListener('pointercancel',()=>keys.delete('Mouse0'));
  window.addEventListener('blur',()=>{clearInput();if(playing()&&!modal)pauseMenu()});
  document.addEventListener('visibilitychange',()=>{clearInput();if(document.hidden&&playing()&&!modal)pauseMenu();window.HellMusic?.pause(document.hidden||!!modal)});
  $('surface').addEventListener('contextmenu',e=>e.preventDefault());
  menuItems.forEach((id,i)=>$(id).addEventListener('focus',()=>selectMenu(i)));
  $('minigameBtn').onclick=()=>showMinigames();
  $('startBtn').onclick=start;$('helpBtn').onclick=help;$('bagBtn').onclick=bag;$('popClose').onclick=closePopup;$('pauseBtn').onclick=pauseMenu;
  $('creditsBtn').onclick=credits;$('soundBtn').onclick=toggleSound;$('optionsBtn').onclick=options;optionButton();
  $('fullBtn').onclick=async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen()}catch{pop('screen','전체 화면','<p>이 브라우저에서는 F11 키로 전체 화면을 전환할 수 있습니다.</p>',okay())}};
  document.addEventListener('fullscreenchange',()=>{const t=document.fullscreenElement?'전체 화면 해제':'전체 화면';$('fullBtn').title=t;$('fullBtn').setAttribute('aria-label',t)});
  const wind=document.querySelector('.embers');
  for(let i=0;i<17;i++){const el=document.createElement('i');el.style.cssText='--x:'+((i*61+7)%100)+'%;--dur:'+(7+i%6)+'s;--delay:-'+(i*1.21)+'s';wind.append(el)}
  let last=performance.now(),titleTime=0,lastTitleFrame=-100;
  function frame(now) {
    const dt=Math.min(.05,Math.max(0,(now-last)/1000));last=now;
    if(mode==='title'&&!modal&&!document.hidden && now-lastTitleFrame>=40){
      lastTitleFrame=now;titleTime+=.04;const canvas=$('titleModels');
      if(Hell3D.fit(canvas,1150))Hell3D.poster(canvas,'title',titleTime);
    }
    if(playing()&&!modal&&!document.hidden)window.HellRun.update(dt,{p1:player(1),p2:player(2)});
    edges.clear();requestAnimationFrame(frame);
  }
  function mountPaintings(root) {
    root.querySelectorAll('img[data-art]').forEach(el=>{
      const id=el.dataset.art;
      el.src=id==='cover'?window.HellArt.url(id):window.Hell3D.icon(id);
    });
  }
  mountPaintings(document);
  window.HellApp={hud,sound,title,showMinigames,showBag:bag,showHelp:help,passMode:()=>passMode};soundUI();title();requestAnimationFrame(frame);
  window.HellArt.preload().then(()=>mountPaintings(document)).catch(e=>console.error('원화 로딩 오류',e));
})();
