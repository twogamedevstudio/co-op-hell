(() => {
  'use strict';
  const lines={
    shatter:['홈에 맞춰, 철컥!','검이 손잡이를 홈에 맞추면 지팡이가 핀을 꽂아요.'],
    rail:['깨고, 띄우고, 쏴!','지팡이가 봉인을 풀고 검이 광석을 깨요. 검이 띄운 해골은 지팡이가 쏴요.'],
    forge:['금빛이 되면, 탕!','지팡이가 칼날을 달구고 검이 양쪽을 펴요. 마지막은 담금질!'],
    mirrors:['거울 너머로 한 방!','지팡이가 읽은 문양에 검이 거울을 맞춰요. 그다음 지팡이가 발사!'],
    volley:['마지막 공은 내 거야!','검이 올린 공을 지팡이가 돌려줘요. 검이 마지막 공을 내리꽂아요.'],
    bridge:['폭탄으로 반격!','검이 폭탄을 막으면 지팡이가 뒤쪽 원에서 징으로 되쏴요.'],
    hunt:['열쇠 도둑, 거기 서!','지팡이가 열쇠를 비춰요. 검이 열쇠를 찾아내면 지팡이가 도둑을 잡아요.'],
    brew:['호박 하나 들어갑니다!','지팡이가 금빛 받침 위에서 놓으면 검이 냄비로 받아요.'],
    bells:['내가 도 하면, 너도 도!','한 명이 빛나는 종을 치면 짝이 같은 음을 쳐요.'],
    aegis:['하나, 둘, 같이 당겨!','핵 양쪽에 줄을 걸고 함께 빛나는 홈으로 끌어요.'],
    siege:['성벽에 한 방!','검이 쏜 탄을 지팡이가 과녁 높이에 맞춰 터뜨려요.'],
    portrait:['유령 씨, 여기 보세요!','검이 포즈를 잡으면 지팡이가 유령 얼굴에 틀을 맞춰 찍어요.'],
    glass:['돌리고 불고, 금빛에서 멈춰!','검이 관을 돌리고 지팡이가 불어요. 금빛 크기가 되면 검이 틀을 닫아요.'],
    post:['달 편지는 달 우체통에!','검이 봉투와 같은 도장을 찍으면 지팡이가 맞는 우편함에 넣어요.'],
    floe:['얼음배에 올라타!','검이 유령을 빙판에 태우면 지팡이가 금빛 정박지에서 줄을 감아요.'],
    tram:['유령 손님, 타세요!','지팡이가 유령 쪽 선로를 고정하면 검이 금빛 정차선에서 세워요.'],
    loom:['틈 열렸어, 실 보내!','검이 틈을 열어 두면 지팡이가 맞는 실을 보내요.'],
    drill:['빛나는 틈을 뚫어!','지팡이가 단면을 비추면 검이 빛나는 균열을 뚫어요.'],
    lanterns:['그림자를 겹쳐!','검은 좌우, 지팡이는 높이. 맞추면 둘 다 행동 키를 꾹!'],
    resonance:['깃발 꽂고, 박자 타고!','지팡이가 빛나는 건반에 깃발을 꽂으면 검이 금빛 박자에 뛰어요.'],
    fusion:['마녀탄을 돌려줘!','장치를 차례로 거쳐 탄을 강화해요. 금빛 틈이 열리면 둘 다 반격!']
  };

  function mount(field,room,advance,ready){
    const [headline,action]=room.intro||lines[room.id];
    const section=document.createElement('section');
    section.className='gate-intro';
    section.setAttribute('aria-labelledby','gate-intro-title');
    section.setAttribute('aria-describedby','gate-intro-rule');
    section.innerHTML='<div class="gate-intro-copy"><span></span><h2 id="gate-intro-title"></h2><p id="gate-intro-rule"></p><button type="button">예시 보기 ▸</button></div>';
    section.querySelector('span').textContent=room.name;
    section.querySelector('h2').textContent=headline;
    section.querySelector('p').textContent=action;
    const sample=section.querySelector('button');
    sample.onclick=advance;
    if(ready){
      const actions=document.createElement('div');
      actions.className='hr-ready-actions';
      const play=document.createElement('button');
      play.type='button';
      play.setAttribute('aria-label','시작');
      play.setAttribute('aria-keyshortcuts','Space Enter');
      play.innerHTML='시작 <kbd>SPACE</kbd> <kbd>ENTER</kbd>';
      play.onclick=ready;
      sample.textContent='예시 보기';
      sample.before(actions);
      actions.append(play,sample);
      section.querySelector('h2').textContent=room.name;
      section.querySelector('span').textContent=window.HellGoals[room.id]?.[0]||headline;
    }
    field.append(section);
  }
  const motion=.62, lead=.08, reveal=.14;
  let ceremony=null;

  function draw(c,t){
    const {screen,canvas,direction}=c;
    const opening=direction==='open';
    const p=Math.min(1,Math.max(0,(t-(opening?lead:0))/motion));
    const eased=p*p*(3-2*p), open=opening?eased:1-eased;
    const opacity=opening?1:1-Math.min(1,Math.max(0,(t-motion)/reveal));
    screen.style.opacity=String(opacity);
    screen.style.setProperty('--gate-fill',Math.max(0,1-open*1.15));
    if(window.Hell3D.fit(canvas,1120,{fullscreen:true}))still(canvas,open);
  }

  function still(canvas,open=0){
    window.Hell3D.poster(canvas,'portal',0,{open});
  }

  function cover(c){
    const covered=c.covered;
    c.covered=null;
    try{covered?.();}
    catch(error){finish(c);throw error;}
  }

  function finish(c){
    ceremony=null;
    c.screen.hidden=true;
    c.done();
  }

  function skip(){
    if(!ceremony)return;
    const c=ceremony;
    cover(c);
    finish(c);
  }

  function play(screen,direction,covered,done){
    if(ceremony)return;
    const quiet=(window.HellDisplay?.lowMotion??window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);
    if(quiet&&!window.HellApp?.online){
      try{covered?.();}finally{done();}
      return;
    }
    const canvas=screen.querySelector('canvas'), button=screen.querySelector('button');
    ceremony={screen,canvas,direction,covered,done,time:0,lastPaint:0,quiet};
    button.hidden=!!window.HellApp?.online;
    if(direction==='open')cover(ceremony);
    screen.hidden=!!quiet;
    if(!quiet)draw(ceremony,0);
    button.onclick=skip;
    screen.focus({preventScroll:true});
  }

  function update(dt,render=true){
    const c=ceremony;
    c.time+=dt;
    if(c.time>=(c.direction==='open'?lead+motion:motion+reveal)){skip();return;}
    if(c.direction==='close'&&c.time>=motion)cover(c);
    if(render&&!c.quiet&&c.time-c.lastPaint>=1/30){
      c.lastPaint=c.time;draw(c,c.time);
    }
  }

  function cancel(){if(ceremony)ceremony.screen.hidden=true;ceremony=null;}
  window.HellGateIntro={mount,play,update,skip,cancel,still,get active(){return !!ceremony;}};
})();
