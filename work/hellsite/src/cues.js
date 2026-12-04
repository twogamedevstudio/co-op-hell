/* Committed objective steps for the shared goal and the live control strip. */
window.HellGoals=Object.freeze({
  shatter:['핀 2개 꽂기',['핀 고정','금고 개방']],
  rail:['광석을 깨고 해골 받아치기',['광석 격파','해골 격파']],
  forge:['양쪽을 펴고 담금질하기',['첫 타격','양쪽 펴기','담금질 완료'],s=>s.n+Number(s.phase==='steam')],
  mirrors:['반사광으로 문양 2개 맞히기',['문양 해제','반사 성공']],
  volley:['토스 → 세트 → 스매시',['토스 연결','세트 연결','스매시'],s=>['rally','return','shot'].indexOf(s.phase)+1],
  bridge:['폭탄을 되쏴 징 2번 울리기',['첫 반격','두 번째 반격']],
  hunt:['열쇠를 든 혼 찾아 포획하기',['열쇠 도둑 발견','포획 성공'],s=>Number(s.phase==='chase')],
  brew:['호박 수프 2그릇 받기',['호박 받기','두 그릇 완성']],
  bells:['같은 음으로 3번 화답하기',['첫 화답','두 번째 화답','세 번째 화답']],
  aegis:['함께 핵을 끌어 홈 2개 밝히기',['첫 홈 점화','핵 봉인'],s=>s.stops],
  siege:['성벽 과녁 2곳 터뜨리기',['과녁 명중','성벽 격파']],
  portrait:['유령의 주문 포즈 2장 찍기',['첫 촬영','두 번째 촬영']],
  glass:['금빛 크기의 유리 2개 만들기',['유리 성형','두 번째 성형']],
  post:['같은 문장으로 편지 3통 보내기',['첫 편지 발송','두 번째 편지 발송','세 번째 편지 발송']],
  floe:['유령을 태워 계류장에 도착하기',['유령 탑승','무사 귀환'],s=>s.phase==='safe'?2:Number(s.phase==='tow')],
  tram:['광차를 세워 유령 2명 태우기',['첫 손님 승차','두 번째 승차']],
  loom:['주문 무늬대로 실 3줄 짜기',['첫 무늬 완성','두 번째 무늬 완성','세 번째 무늬 완성']],
  drill:['빛나는 균열 2곳 뚫기',['첫 광맥 채굴','두 번째 채굴']],
  lanterns:['그림자 2개 겹쳐 고정하기',['첫 그림자 고정','두 번째 그림자 고정']],
  resonance:['박자에 맞춰 발판 3개 건너기',['첫 발판 착지','두 번째 발판 착지','세 번째 발판 착지']],
  parachute:['부두 고리 2곳에 닻 내리기',['첫 부두 정박','두 번째 정박']],
  marionette:['번갈아 4걸음 건너기',['첫 걸음','두 번째 걸음','세 번째 걸음','건너기 성공']],
  skewer:['재료 2개를 꿰어 양면 굽기',['첫 재료','꼬치 완성','한 면 굽기','양면 완성'],s=>s.n+s.faces],
  magnet:['철구 2개를 금빛 홈에서 집기',['첫 철구 분류','두 번째 분류']],
  sneeze:['용을 두 번 재채기시키기',['첫 재채기','두 번째 재채기']],
  buoy:['해파리 2마리를 뜰채로 구조하기',['첫 해파리 구조','두 번째 구조']],
  peel:['매듭을 잘라 껍질 끝까지 벗기기',['매듭 제거','껍질 완성'],s=>s.phase==='finish'?2:Number(s.knotCut)],
  safe:['빛나는 눈금에 숨은 음 2개 맞히기',['첫 음 고정','두 번째 음 고정']],
  suture:['깃발의 찢어진 곳 3개 잇기',['첫 땀','두 번째 꿰매기','깃발 수선']],
  hatch:['금빛 틈 2곳에 온기 보내기',['첫 틈 가열','불사조 부화']],
  fusion:['마녀탄을 가공해 3번 되돌리기',[]]
});
window.HellCue=(id,s,g)=>{
  const k=s.phase, side=n=>n<0?'왼쪽':'오른쪽', keys=['A','W','D'], arrows=['←','↑','→'];
  switch(id){
    case 'shatter':return k==='pin'?['손잡이 고정','핀 장착 중']:[s.meshed?'손 떼고 홈 유지':'SPACE 꾹 · 손잡이 돌리기',s.meshed?'ENTER · 지금 핀 꽂기':'홈이 겹칠 때까지 대기'];
    case 'rail':{
      const c=g.railContact(s),operator=c.wand?1:0,pair=[k==='sealed'?'W/S · 광석 선로로':'검 준비',s.n?'↑↓ · 착지 선로로':'지팡이 준비'];
      pair[operator]=!c.aligned?(c.wand?'↑↓':'W/S')+' · 빛난 선로로':!c.inRange?'선로 유지 · 표적 기다리기':c.wand?'지금 ENTER · 사격':'지금 SPACE · 베기';
      return pair;
    }
    case 'forge':return [k==='quench'?'지팡이가 담금질할 차례':side(s.bend)+'으로 이동 · 금빛에 SPACE',k==='quench'?'손 뗀 뒤 다시 ENTER':'ENTER 꾹 · 칼날 가열'];
    case 'mirrors':return ['W 위 · S 아래 문양 선택 + SPACE 꾹','주문 문양 알려주기 · ↑↓ 조준 후 ENTER'];
    case 'volley':{
      const c=g.volleyContact(s),timed=c.open&&c.reach;
      return [k==='rally'?'검에게 돌아올 공 기다리기':k==='shot'?'스매시 완료':timed?'지금 SPACE · 타격':'A/D · 주황 원에 서기',
        k==='rally'?(timed?'지금 ENTER · 검에게 토스':'방향키 · 민트 고리로'):'검이 공을 칠 차례'];
    }
    case 'bridge':return [k==='caught'?'SPACE 꾹 · 방패 유지':(s.side<0?'A':'D')+'로 대포 보기 · W/S + SPACE 꾹',k==='caught'&&s.aim?'지금 ENTER · 되쏘기':'방향키로 방패 뒤 원에 서기'];
    case 'hunt':return [k==='choose'?'A/D로 열쇠 혼 골라 SPACE':k==='chase'?'지팡이에게 혼의 방향 알리기':'열쇠 든 혼의 자리 기억',k==='chase'?'혼 따라가며 ENTER 꾹 · 흡입':'방향키로 훑으며 ENTER 꾹'];
    case 'brew':return [(s.bay<480?'A':'D')+'로 받침에 냄비 · SPACE 꾹',k==='carry'?'받침 위까지 옮기고 ENTER 떼기':'빛나는 호박 곁에서 ENTER 꾹'];
    case 'bells':{
      const caller=(s.first+s.n)%2,turn=k==='answer'?1-caller:caller;
      return [0,1].map(p=>k==='listen'?'빛나는 두 종을 봐요':p!==turn?'동료의 종을 보고 기다려요':k==='answer'?(p?arrows:keys)[s.echo]+' 선택 → '+(p?'ENTER':'SPACE'):'빛난 종 하나 선택 → '+(p?'ENTER':'SPACE'));
    }
    case 'aegis':{
      if(!s.onCore){
        const grip=g.aegisGrips(s);
        return grip.targets.map((target,i)=>{
          const p=i?s.b:s.a,dx=target.x-p.x,dy=target.y-p.y,ready=i?'ENTER 꾹':'SPACE 꾹';
          if(grip.ready||Math.hypot(dx,dy)<24)return ready+' · 줄 걸기';
          const move=Math.abs(dx)>Math.abs(dy)?(i?(dx<0?'←':'→'):(dx<0?'A':'D')):(i?(dy<0?'↑':'↓'):(dy<0?'W':'S'));
          return move+' · '+(i?'민트':'주황')+' 매듭으로';
        });
      }
      if(s.onCore&&Math.hypot(s.core.x-s.socket.x,s.core.y-s.socket.y)<39+s.magic*3)return ['이동 멈추고 SPACE 유지','이동 멈추고 ENTER 유지'];
      return ['SPACE 유지 · 금빛 홈으로','ENTER 유지 · 검과 같은 쪽으로'];
    }
    case 'siege':return [k==='load'?(s.coil>=.48?'SPACE 떼기 · 발사':'SPACE 꾹 · 줄 당기기'):'발사 완료',k==='flight'?(s.aligned?'금빛! ENTER · 폭발':'↑↓로 탄 높이 맞추기'):'발사 뒤 ↑↓로 조종'];
    case 'portrait':return [keys[s.wanted]+' 포즈 · SPACE 꾹',s.framed&&s.steady>.1?'금빛 틀 · ENTER 촬영':'←→로 얼굴에 틀 맞추기'];
    case 'glass':{const target=s.n===0?.74:.43,tolerance=.135+s.magic*.014;
      return [k==='press'?'SPACE · 틀 닫기':k==='mold'?'성형 중':(s.spin<0?'A':'D')+' 꾹 · 유리관 돌리기',k!=='blow'?'불기 완료':s.size>target+tolerance?'ENTER 떼고 다시 불기':Math.abs(s.size-target)<tolerance?'지금 ENTER 떼기':'ENTER 꾹 · 금빛 크기까지'];}
    case 'post':return [k==='stamp'?'A·W·D로 도장 골라 SPACE':'다음 봉투 기다리기',k==='route'?'←↑→로 우편함 골라 ENTER':'봉투 문장 확인하기'];
    case 'floe':return [k==='sail'?'WASD로 유령 곁에서 SPACE':'구조 완료 · 견인 대기',Math.abs(s.b.y-s.dock)<46+s.magic*4?(k==='sail'?'계류장 도착 · 유령을 기다려':'ENTER 꾹 · 줄 감기'):'↑↓로 금빛 계류장 맞추기'];
    case 'tram':return [k==='boarding'?'승차 중':s.canBrake?'SPACE · 지금 제동':s.u>1.04?'다음 광차 기다리기':'금빛 정차선 기다리기',s.switch===s.want?'선로 고정됨':s.u>=.54?'다음 광차 준비':(s.want<0?'←':'→')+' 선택 후 ENTER · 선로 고정'];
    case 'loom':return [(s.first*(s.n%2?-1:1)<0?'W':'S')+'로 틈 열고 SPACE 꾹','주문 무늬를 고른 뒤 ENTER'];
    case 'drill':return [s.onSeam?'SPACE 꾹 · 천공':s.lit?'A/D · 빛나는 선에 맞추기':'비추면 A/D로 균열 찾기',arrows[s.slice]+' 선택 · ENTER 꾹 비추기'];
    case 'lanterns':return [s.onX?'좌우 일치 · SPACE 꾹':'A/D · 그림자의 좌우 맞추기',s.onY?'높이 일치 · ENTER 꾹':'↑↓ · 그림자의 높이 맞추기'];
    case 'resonance':return [k==='jump'||k==='exit'?'건너는 중':s.flag>=0&&s.aimed?(s.ready?'금빛 박자! SPACE':'조준 완료 · 박자 기다리기'):'A/D로 깃발에 링 맞추기',s.flag>=0?'깃발 고정됨':'빛난 건반 ←↑→ 선택 후 ENTER'];
    default:return ['SPACE · 가까이에서 행동','ENTER · 마법 사용'];
  }
};
window.HellCue.read=cue=>{
  const key=/SPACE|ENTER|WASD|방향키|[←↑→↓]|\b[WASD]\b/g;
  const keys=[...new Set(cue.match(key)||[])];
  const waiting=/기다리|기다려|기다렸|대기|준비 완료/.test(cue);
  const label=cue.replace(key,'§').replace(/§(?:\s*[\/·+]\s*§)*\s*(?:으로|로|을|를)?/g,'')
    .replace(/^[\s·+\/]+|[\s·+\/]+$/g,'').replace(/\s*[·+](?:\s*[·+])*\s*/g,' · ')
    .replace(/꾹/g,'길게 누르기');
  return {keys,label:label||(keys.length?'지금 입력':cue),active:keys.length>0&&!waiting};
};
window.HellHint=(id,s,g)=>{
  const positions=['왼쪽','가운데','오른쪽'],lanes=['위','중간','아래'],tones=['도','미','솔'];
  const nearLane=y=>lanes[Math.max(0,Math.min(2,Math.round((y-173)/103)))],lr=v=>v<0?'왼쪽':'오른쪽';
  switch(id){
    case 'shatter':return s.meshed?'지금 두 홈이 겹쳤다. 검은 손을 떼고 지팡이가 핀을 꽂을 차례다.':'검은 금빛 홈 안에 들어오면 손을 떼도 된다. 지팡이가 ENTER를 누를 때까지 손잡이가 서 있다.';
    case 'rail':return '현재 목표는 '+nearLane(s.phase==='air'?s.catchY:s.e.y)+' 선로. '+(s.phase==='sealed'?'지팡이가 먼저 봉인을 쏜다.':s.phase==='air'?'지팡이가 날아오는 해골을 받는다.':'검 앞으로 다가왔을 때 벤다.');
    case 'forge':return s.phase==='quench'?'불을 끈 다음 새로 ENTER를 누르면 담금질이 끝난다.':'이번에 휜 곳은 '+lr(s.bend)+'. 지팡이가 금빛까지 달구면 검이 그쪽을 두드린다.';
    case 'mirrors':return '검은 '+(g.optics(s).wanted?'S로 아래':'W로 위')+' 문양을 고르고 스페이스를 유지한다. 지팡이는 포신을 거울 높이에 맞춰 발사한다.';
    case 'volley':return s.phase==='rally'?'지팡이를 민트 고리로 옮기고, 공이 고리에 들어올 때 ENTER를 누른다.':'검이 공을 올리고 지팡이가 검에게 돌려준다. 마지막 공은 검이 친다.';
    case 'bridge':return '대포는 '+lr(s.side)+'에 있다. 검이 대포를 바라보고 막으면 지팡이가 검 등 뒤의 원에서 반격한다.';
    case 'hunt':return s.phase==='chase'?'지팡이가 혼 위에 겹쳐도 흡입된다. ENTER를 유지하고 혼을 따라간다.':'열쇠는 지금 '+positions[s.order.indexOf(s.key)]+' 혼에 있다. 섞기가 끝날 때까지 이 혼을 따라간다.';
    case 'brew':return '냄비 받침은 '+lr(s.bay-480)+'. 지팡이가 받침 바로 위에서 ENTER를 떼면 검이 받는다.';
    case 'bells':return s.phase==='answer'?'방금 울린 음은 '+tones[s.echo]+'. 상대편이 같은 음을 친다.':'이번에는 '+((s.first+s.n)%2+1)+'P가 먼저 '+tones[s.songs[s.n][0]]+' 종을 쳐도 된다.';
    case 'aegis':return '핵을 가운데 두고 둘이 줄을 건다. 이번 홈은 핵에서 '+(Math.abs(s.socket.x-s.core.x)>Math.abs(s.socket.y-s.core.y)?lr(s.socket.x-s.core.x):s.socket.y<s.core.y?'위':'아래')+'쪽이다.';
    case 'siege':return '이번 과녁은 '+((s.n===0?s.high:!s.high)?'위쪽':'아래쪽')+'. 검이 발사하면 지팡이는 탄 높이를 맞춘 뒤 벽 바로 앞에서 터뜨린다.';
    case 'portrait':return '이번 포즈는 '+['A','W','D'][s.wanted]+'. 검이 자세를 유지한 동안 지팡이가 얼굴에 틀을 겹쳐 촬영한다.';
    case 'glass':return '이번 회전 방향은 '+lr(s.spin)+'. 금빛 범위에서 지팡이가 ENTER를 먼저 떼면 검이 틀을 닫을 수 있다.';
    case 'post':{const mark=s.addr[Math.min(2,s.n)];return '봉투에는 '+['달','별','왕관'][mark]+' 문장. 도장을 찍은 뒤 '+positions[s.slots.indexOf(mark)]+' 우편함으로 보낸다.';}
    case 'floe':return '검이 먼저 유령을 태운다. 지팡이는 해안가의 금빛 원에 높이를 맞춰 ENTER를 유지한다.';
    case 'tram':return '유령은 '+lr(s.want)+' 승강장에 있다. 지팡이가 먼저 선로를 잠그고 검이 금빛 정차선에서 제동한다.';
    case 'loom':return '지금 필요한 실은 '+['해','달','별'][s.pattern[Math.min(2,s.n)]]+'. 검은 북이 베틀을 통과할 때까지 틈을 열어 둔다.';
    case 'drill':return '지팡이는 '+positions[s.slice]+' 단면을 비춘다. 검이 뚫을 광맥은 '+positions[s.node]+' 균열이다.';
    case 'lanterns':return '이번 윤곽은 '+lr(s.goal.x)+' '+(s.goal.y>1.79?'위':'아래')+'쪽. 각자 맞춘 축에서 방향키를 떼고 행동 키를 유지한다.';
    case 'resonance':return '다음 발판은 '+positions[s.path[Math.min(s.n,2)]]+'. 지팡이가 깃발을 꽂은 후 검이 금빛 박자에 점프한다.';
  }
};
