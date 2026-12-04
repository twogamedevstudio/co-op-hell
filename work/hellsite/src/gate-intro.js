(() => {
  'use strict';
  const lines={
    shatter:['철컥, 지금 꽂아!','검이 손잡이를 금빛 홈에 멈추면 지팡이가 핀을 꽂는다.'],
    rail:['깨고, 띄우고, 쏴!','지팡이가 푼 광석을 검이 깨고, 검이 띄운 해골은 지팡이가 쏜다.'],
    forge:['금빛이 되면, 탕!','지팡이가 달군 칼날을 검이 양쪽 다 펴면 지팡이가 담금질한다.'],
    mirrors:['거울 너머로 한 방!','지팡이가 문양을 알려 주면 검이 거울을 맞추고 지팡이가 쏜다.'],
    volley:['마지막 공은 내 거야!','검이 올리고 지팡이가 돌려준 공을 검이 내리꽂는다.'],
    bridge:['폭탄 반송이요!','검이 방패로 폭탄을 막으면 지팡이가 검 뒤의 원에서 징으로 되쏜다.'],
    hunt:['열쇠 도둑, 거기 서!','지팡이가 비춘 혼을 검이 따라가 들추면 지팡이가 도둑을 빨아들인다.'],
    brew:['호박 하나 떨어집니다!','지팡이가 금빛 받침 위에서 호박을 놓으면 검이 냄비로 받는다.'],
    bells:['내가 도 하면, 너도 도!','먼저 칠 사람이 빛난 두 종 중 하나를 울리면 짝이 같은 음으로 답한다.'],
    aegis:['하나, 둘, 같이 당겨!','검과 지팡이가 핵 양쪽에 줄을 걸고 같은 방향으로 움직여 빛나는 홈에 넣는다.'],
    siege:['성벽에 구멍 한 방!','검이 투석기를 당겼다 놓으면 지팡이가 탄의 높이를 맞춰 과녁에서 터뜨린다.'],
    portrait:['유령 씨, 여기 보세요!','검이 주문받은 포즈를 잡으면 지팡이가 유령 얼굴에 틀을 맞춰 찍는다.'],
    glass:['한 바퀴 돌리고, 후!','검이 관을 돌리는 동안 지팡이가 금빛 크기까지 불면 검이 틀을 닫는다.'],
    post:['달 편지는 달 우체통에!','검이 봉투와 같은 도장을 찍으면 지팡이가 같은 문장의 우편함으로 보낸다.'],
    floe:['우리 얼음배에 타!','검이 유빙을 몰아 유령을 태우면 지팡이가 금빛 계류장에서 줄을 감는다.'],
    tram:['유령 손님, 타세요!','지팡이가 유령 쪽으로 선로를 잠그면 검이 금빛 정차선에서 광차를 세운다.'],
    loom:['틈 열렸어, 실 보내!','검이 위나 아래 틈을 벌려 두면 지팡이가 주문 무늬에 맞는 실을 보낸다.'],
    drill:['거기야, 광맥을 뚫어!','지팡이가 맞는 단면을 비추는 동안 검이 빛나는 균열에 드릴을 댄다.'],
    lanterns:['그림자야, 딱 붙어라!','검은 좌우를, 지팡이는 높이를 맞추고 둘이 행동 키를 꾹 눌러 그림자를 고정한다.'],
    resonance:['깃발 꽂고, 박자 타고!','지팡이가 빛난 건반에 깃발을 꽂으면 검이 금빛 박자에 그쪽으로 뛴다.'],
    fusion:['마녀탄, 주인에게 돌려줘!','마녀탄을 방금 익힌 장치에 차례로 통과시키고 금빛 틈이 열리면 둘이 함께 쳐낸다.']
  };

  function mount(field,room,advance,ready){
    const [headline,action]=room.intro||lines[room.id];
    const section=document.createElement('section');
    section.className='gate-intro';
    section.setAttribute('aria-labelledby','gate-intro-title');
    section.setAttribute('aria-describedby','gate-intro-rule');
    section.innerHTML='<div class="gate-intro-copy"><span></span><h2 id="gate-intro-title"></h2><p id="gate-intro-rule"></p><button type="button">튜토리얼 보기 ▸</button></div>';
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
  window.HellGateIntro={mount};
})();
