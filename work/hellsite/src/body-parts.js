(() => {
  'use strict';

  const freeze=table=>Object.freeze(Object.fromEntries(Object.entries(table).map(([id,item])=>[id,Object.freeze(item)])));
  const PARTS=freeze({
    leftArm:{id:'leftArm',name:'왼팔',short:'왼팔',icon:'armL',summary:'행동 속도 +18% (쿨다운·작업 가속)'},
    rightArm:{id:'rightArm',name:'오른팔',short:'오른팔',icon:'armR',summary:'행동 속도 +18% (연타·타격 가속)'},
    leftLeg:{id:'leftLeg',name:'왼다리',short:'왼다리',icon:'legL',summary:'이동 속도 +15% (전환·걸음 가속)'},
    rightLeg:{id:'rightLeg',name:'오른다리',short:'오른다리',icon:'legR',summary:'이동 속도 +15% (회피·점프 가속)'},
    torso:{id:'torso',name:'몸통',short:'몸통',icon:'torso',summary:'제한 시간 5초 정지 (위기 자동·수동 발동)'},
  });
  const MUTATIONS=freeze({
    magnet:{id:'magnet',seat:0,name:'자석',penalty:'떼면 떨어져요',twist:'철제 물건을 번쩍 들어 옮겨요',badge:'흡착',
      keyCue:'SPACE 꾹',action:'끌어당기기',demoLine:'꾹 눌러 붙이고, 원하는 곳에서 놓아요'},
    drum:{id:'drum',seat:1,name:'큰북',penalty:'한 박자씩',twist:'북채에 맞춰 울리는 큰북',badge:'공명',
      keyCue:'ENTER',action:'북 울리기',demoLine:'북채가 닿는 순간 쿵! 잠든 유령이 깨요'},
    umbrella:{id:'umbrella',seat:1,name:'우산',penalty:'한정된 그늘',twist:'비를 막고 바람을 타요',badge:'펼치기',
      keyCue:'ENTER 꾹',action:'우산 펴기',demoLine:'우산을 펼쳐 짝을 비에서 지켜요'},
    pan:{id:'pan',seat:0,name:'프라이팬',penalty:'한 장씩',twist:'팬케이크를 하늘 높이 뒤집어요',badge:'뒤집기',
      keyCue:'SPACE',action:'뒤집기',demoLine:'노릇해지면 톡! 짝에게 날려 보내요'},
    barrel:{id:'barrel',seat:0,name:'나무통',penalty:'관성 미끄러짐',twist:'돌진 박치기 · 대장간 불똥 기믹',badge:'돌진',
      keyCue:'SPACE 꾹',action:'돌진 박치기',demoLine:'관성으로 굴러 돌진 · 파트너 점화로 폭발'},
    rope:{id:'rope',seat:0,name:'밧줄',penalty:'연속 베기 불가',twist:'목표 포박 고정 · 협동 마무리',badge:'포박',
      keyCue:'SPACE 꾹',action:'올가미 당기기',demoLine:'줄로 끌어당겨 고정 · 파트너 공명 타격'},
    lantern:{id:'lantern',seat:1,name:'랜턴',penalty:'원거리 마법 약화 · 암전',twist:'어둠 속 빛 원뿔로 길·목표 밝히기',badge:'조명',
      keyCue:'ENTER 꾹',action:'빛 원뿔 조명',demoLine:'어둠 속 길과 약점 조명 · 파트너가 베기'},
    bucket:{id:'bucket',seat:1,name:'양동이',penalty:'짧은 물벼락 · 재충전',twist:'과열 장애물·모루 냉각 해제',badge:'냉각',
      keyCue:'ENTER',action:'물벼락 냉각',demoLine:'용암 다리·과열 장치 냉각 · 파트너가 절단'},
    shield:{id:'shield',seat:0,name:'방패',penalty:'무거운 방패 · 이동 둔화',twist:'앞을 막아 파트너 보호',badge:'방어',
      keyCue:'SPACE 꾹',action:'방패 들기',demoLine:'짝 앞에서 막아요 · 짝은 뒤에서 반격'},
    bellows:{id:'bellows',seat:1,name:'풀무',penalty:'바람 사거리 감소',twist:'바람을 뿜어 목표 밀기',badge:'바람',
      keyCue:'ENTER 꾹',action:'바람 밀기',demoLine:'바람으로 밀어요 · 짝이 앞에서 받아요'},
  });
  const ORDER=Object.freeze(Object.keys(PARTS));
  const TOTAL=ORDER.length*2;
  const seat=player=>player===0||player===1;

  const CYCLE_KEY='hell.run.cycle';
  const CYCLES=Object.freeze(['1회차 · 1P 변이','2회차 · 2P 변이','3회차 · 방패와 풀무','4회차 · 자석과 큰북','5회차 · 우산과 팬']);
  const cycleOf=value=>Object.hasOwn(CYCLES,Number(value))?Number(value):0;
  let cycle=null;
  try{
    const stored=globalThis.localStorage?.getItem(CYCLE_KEY);
    if(stored!=null&&String(cycleOf(stored))===stored)cycle=cycleOf(stored);
  }catch{}
  const getCycle=()=>cycle??0;
  function setCycle(value){
    cycle=cycleOf(value);
    try{globalThis.localStorage?.setItem(CYCLE_KEY,String(cycle));}catch{}
    return cycle;
  }
  // The high bits draw a route uniformly. Keep one seed for the whole expedition, including boss retries.
  const randomSeed=()=>globalThis.crypto?.getRandomValues?.(new Uint32Array(1))[0]??(Math.random()*4294967296>>>0);
  const cycleForSeed=seed=>Math.floor((seed>>>0)*CYCLES.length/4294967296);
  function stageSeed(seed,stage){
    let x=((seed>>>0)+Math.imul(stage+1,0x9e3779b9))>>>0;
    x=Math.imul(x^(x>>>16),0x85ebca6b);x=Math.imul(x^(x>>>13),0xc2b2ae35);
    return (x^(x>>>16))>>>0;
  }
  const nextCycle=(seed=randomSeed())=>setCycle(cycleForSeed(seed));

  const createState=(runCycle=getCycle())=>({parts:[[],[]],mutations:[null,null],failures:0,cycle:cycleOf(runCycle)});
  function clone(state){
    return {
      parts:[0,1].map(player=>ORDER.filter(id=>state?.parts?.[player]?.includes(id))),
      mutations:[0,1].map(player=>MUTATIONS[state?.mutations?.[player]]?.seat===player?state.mutations[player]:null),
      failures:Math.max(0,Math.floor(Number(state?.failures)||0)),
      cycle:cycleOf(state?.cycle),
    };
  }
  function reset(state){
    return Object.assign(state,createState());
  }

  let active=createState();
  const activeState={
    get:()=>active,
    isolate(){const saved=active;active=createState();return ()=>{active=saved;};},
    set(next){active=clone(next);return active;},
    reset(){active=createState();return active;},
  };
  const resolve=state=>state??active;

  const has=(state,player,partId)=>!!resolve(state).parts[player]?.includes(partId);
  function grant(state,player,partId){
    const target=resolve(state);
    if(!seat(player)||!PARTS[partId]||has(target,player,partId))return false;
    target.parts[player]=ORDER.filter(id=>id===partId||target.parts[player].includes(id));
    return true;
  }
  const missing=(state,player)=>ORDER.filter(id=>!has(state,player,id));
  const playerCount=(state,player)=>ORDER.length-missing(state,player).length;
  const count=state=>playerCount(state,0)+playerCount(state,1);
  const isComplete=state=>count(state)===TOTAL;

  function buffs(state,player){
    const own=id=>has(state,player,id);
    const arms=(own('leftArm')?1:0)+(own('rightArm')?1:0);
    const legs=(own('leftLeg')?1:0)+(own('rightLeg')?1:0);
    return {
      arms,
      legs,
      actionSpeed:1+arms*.18,
      cooldownScale:1/(1+arms*.18),
      speedScale:1+legs*.15,
      dodgeScale:1+legs*.12,
      timeFreeze:own('torso'),
      timeFreezeDuration:own('torso')?5:0,
    };
  }

  const stageForms=[['barrel','rope'],['lantern','bucket'],['shield','bellows'],['magnet','drum'],['umbrella','pan']];
  function pickFailureMutation(state,stage){
    const {mutations,cycle:runCycle,failures}=resolve(state);
    const [first,second]=stageForms[runCycle];
    const id=runCycle>=2?(failures?second:first):
      stage===0?first:stage===1?second:mutations.includes(first)?second:first;
    return {player:MUTATIONS[id].seat,mutation:MUTATIONS[id]};
  }
  function applyMutation(state,player,mutationId){
    const target=resolve(state);
    if(MUTATIONS[mutationId]?.seat!==player)return false;
    target.mutations[player]=mutationId;
    target.failures++;
    return true;
  }

  const presets={
    fresh:{each:0},
    mid:{each:3},
    oneFail:{each:2,failures:1},
    nearTrue:{each:4},
    full:{each:5},
  };
  function preset(mode,runCycle=getCycle()){
    const {each,failures=0}=presets[mode]??presets.fresh;
    const state={...createState(runCycle),parts:[ORDER.slice(0,each),ORDER.slice(0,each)]};
    if(failures){
      const {player,mutation}=pickFailureMutation(state,0);
      applyMutation(state,player,mutation.id);
    }
    return state;
  }

  (typeof window==='undefined'?globalThis:window).HellBodyParts={
    PARTS,MUTATIONS,CYCLES,ORDER,createState,clone,reset,has,grant,missing,count,playerCount,isComplete,
    activeState,buffs,pickFailureMutation,applyMutation,preset,getCycle,setCycle,nextCycle,randomSeed,cycleForSeed,stageSeed,stageForms,
  };
})();
