(() => {
  'use strict';
  const spellTiming = Object.freeze({charge:200,fire:700,impact:995,split:1160,vanish:2220,spawn:3120,flight:3730,awaken:4520,settled:4800});
  const clearedThrone = 'intro-witch-cast-cleared';
  // One speaker per beat. Consecutive beats with the same set keep a continuous camera clock.
  const introShots = [
    {id:'swordsman',dwell:2520,scene:'성문 앞',who:'검사',role:'sword',art:'intro-swordsman',set:'gate',
      line:'문은 내가 열게. 넌 뒤에서…',alt:'붉은 망토를 두른 검사가 한발 앞서 검을 들어 보인다.'},
    {id:'mage',dwell:2870,scene:'성문 앞',who:'마법사',role:'wand',art:'intro-mage',set:'gate',
      line:'또 혼자 가려고? 셋에 같이 뛰어!',alt:'금발을 양갈래로 땋은 마법사가 청록색 보석 지팡이를 들고 검사를 향해 웃는다.'},
    {id:'throne',dwell:2470,scene:'왕좌의 방',who:'마녀',role:'witch',art:'intro-witch-throne',
      line:'어머, 그럼 내가 세어 줄까?',alt:'달빛 아래 초승달 왕좌 위로 연보라색 머리의 마녀가 떠오른다.'},
    {id:'charge',dwell:1560,scene:'왕좌의 방',who:'검사',role:'sword',art:'intro-witch-charge',
      line:'간다! 하나, 둘…',alt:'검사와 마법사가 마녀를 향해 계단을 뛰어오른다.'},
    {id:'cast',dwell:5670,scene:'왕좌의 방',who:'마녀',role:'witch',art:'intro-witch-cast',
      line:'셋! 리버스 인외!',alt:'마녀가 양손에서 두 사람에게 마법을 쏜다.'},
    {id:'witch-taunt',dwell:3420,scene:'왕좌의 방',who:'마녀',role:'witch',art:'intro-witch-taunt',
      line:'둘이 한 판 이길 때마다 한 조각씩 돌려줄게.',alt:'마녀가 고개를 기울이며 두 용사를 놀린다.'},
    {id:'reveal',dwell:2960,scene:'왕좌 아래',who:'검사',role:'sword',art:'intro-landing',set:'reveal',delay:510,
      line:'잠깐. 나 지금 칼자루로 서 있어?',alt:'눈과 입이 달린 검과 지팡이가 바닥에 툭 떨어진다.'},
    {id:'reveal-reply',dwell:3100,scene:'왕좌 아래',who:'마법사',role:'wand',art:'intro-landing',set:'reveal',
      line:'손부터 찾자. 이기면 하이파이브해야지!',alt:'지팡이가 검을 향해 까딱 고개를 기울인다.'}
  ];
  const encore={...introShots.at(-2),who:'검사',line:'이번엔 진짜 셋에 뛰는 거다!',dwell:2540};
  const outroShots = [
    {id:'outro-witch-shock',dwell:2880,scene:'왕좌의 방',who:'마녀',role:'witch',art:'outro-witch-shock',
      line:'아직 조각도 다 못 모았잖아?!',alt:'마녀가 당황한 얼굴로 두 용사를 바라본다.'},
    {id:'outro-witch-flee',dwell:2800,scene:'왕좌의 방',who:'마녀',role:'witch',art:'outro-witch-flee',
      line:'나머지는… 다음에 줄게! 안녕!',alt:'마녀가 빗자루를 타고 달빛 속으로 달아난다.'},
    {id:'outro-duet',dwell:2270,scene:'달빛 예배당',who:'검사',role:'sword',art:'intro-landing',set:'clink',
      line:'야, 약속한 하이파이브는?',alt:'검이 지팡이를 바라본다.'},
    {id:'outro-clink',dwell:3160,scene:'달빛 예배당',who:'마법사',role:'wand',art:'intro-landing',set:'clink',hit:1190,
      line:'이렇게 하면 되지. 짠!',alt:'검과 지팡이가 톡 부딪히며 별을 뿌린다.'},
    {id:'outro-title',title:'다음엔 얼굴까지!',dwell:0}
  ];
  const restoredShots=[
    {id:'outro-true-victory',art:'true-ending-victory',scene:'왕좌의 방',who:'검사',role:'sword',dwell:2840,
      line:'됐다! 두 손 다 돌아왔어!',alt:'쓰러진 마녀 앞에서 원래 모습을 되찾은 검사와 마법사가 승리의 포즈를 취한다.'},
    {id:'outro-fives',art:'intro-landing',scene:'달빛 예배당',who:'마법사',role:'wand',set:'five',dwell:2450,
      line:'그럼 약속 지켜야지. 하나, 둘…',alt:'두 용사가 한 손씩 들어 서로 마주 본다.'},
    {id:'outro-five',art:'intro-landing',scene:'달빛 예배당',who:'검사와 마법사',role:'both',set:'five',dwell:2660,delay:250,hit:570,
      line:'셋!',alt:'두 용사가 신나게 뛰어올라 하이파이브를 한다.'},
    {id:'outro-true-ambush',art:'true-ending-ambush',scene:'그들의 뒤편',who:'???',role:'narrator',dwell:4600,delay:1610,fadeOut:950,
      line:'이번엔… 우리 차례군.',alt:'기뻐하는 두 용사의 등 뒤에서 사물 머리를 한 두 보스가 조용히 그들을 노려본다.'},
    {id:'outro-true-end',title:'둘이서 해냈다!',dwell:0,subtitle:'진 엔딩',collected:10}
  ];
  // Each word owns its reveal, a short tonal accent and one mouth beat. Times in ms.
  function phrasing(shot){
    const signals=shot.signals=[];
    const cue=(at,sound)=>signals.push({at,sound});
    if(shot.id==='cast'){cue(spellTiming.fire,'spell');cue(spellTiming.impact,'hit');cue(spellTiming.awaken,'twinkle');}
    if(shot.id==='reveal'){cue(468,'formSword');cue(610,'formWand');}
    if(shot.id==='outro-true-ambush')cue(1460,'whisper');
    if(shot.id==='charge')cue(240,'formSword');
    if(shot.id==='witch-taunt')cue(130,'witchLook');
    if(shot.hit)cue(shot.hit,shot.set);
    if(!shot.line)return;
    const words=shot.line.split(' '),tempo=shot.role==='sword'?52:shot.role==='witch'?63:48;
    let at=shot.delay??72;
    shot.beats=words.map((word,i)=>{
      if(shot.set==='clink'&&shot.hit&&i===words.length-1)at=shot.hit-96;
      const hold=Math.min(295,65+word.length*tempo);
      const isQuestion=/[?？]$/.test(word),strong=/[!！]$/.test(word);
      const pitch=isQuestion?1.17:strong?1.12:i===words.length-1?.88:1+[0,.06,-.042,.104][i%4];
      const beat={at,word,hold,pitch,accent:strong||isQuestion||i===0};
      at+=hold;
      if(/[.!?,…]$/.test(word))at+=shot.id==='cast'?246:word.endsWith('…')?214:119;
      return beat;
    });
  }
  for(const group of [introShots,restoredShots,outroShots,[encore]])for(const shot of group)phrasing(shot);
  const titleFade=280;
  // The WebGL director and the exported Unity timeline consume the same millisecond marks.
  window.HellMoonStory=Object.freeze({introShots,outroShots,restoredShots,encore,spellTiming,clearedThrone,titleFade});
})();
