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
    barrel:{id:'barrel',seat:0,name:'나무통',penalty:'관성 미끄러짐',twist:'돌진 박치기 · 대장간 불똥 기믹',badge:'돌진',
      keyCue:'SPACE 꾹 → 돌진 박치기',demoLine:'관성으로 굴러 돌진 · 파트너 점화로 폭발'},
    rope:{id:'rope',seat:0,name:'밧줄',penalty:'연속 베기 불가',twist:'목표 포박 고정 · 협동 마무리',badge:'포박',
      keyCue:'SPACE 꾹 → 올가미 당기기',demoLine:'줄로 끌어당겨 고정 · 파트너 공명 타격'},
    lantern:{id:'lantern',seat:1,name:'랜턴',penalty:'원거리 마법 약화 · 암전',twist:'어둠 속 빛 원뿔로 길·목표 밝히기',badge:'조명',
      keyCue:'ENTER 꾹 → 빛 원뿔 조명',demoLine:'어둠 속 길과 약점 조명 · 파트너가 베기'},
    bucket:{id:'bucket',seat:1,name:'양동이',penalty:'짧은 물벼락 · 재충전',twist:'과열 장애물·모루 냉각 해제',badge:'냉각',
      keyCue:'ENTER → 물벼락 냉각',demoLine:'용암 다리·과열 장치 냉각 · 파트너가 절단'},
  });
  const ORDER=Object.freeze(Object.keys(PARTS));
  const TOTAL=ORDER.length*2;
  const seat=player=>player===0||player===1;

  // Run 1 mutates 1P (left), run 2 mutates 2P (right); the stored value is the cycle of the last started run.
  const CYCLE_KEY='hell.run.cycle';
  const cycleOf=value=>Number(value)===1?1:0;
  let cycle=null;
  try{
    const stored=globalThis.localStorage?.getItem(CYCLE_KEY);
    if(stored==='0'||stored==='1')cycle=Number(stored);
  }catch{}
  const getCycle=()=>cycle??0;
  function setCycle(value){
    cycle=cycleOf(value);
    try{globalThis.localStorage?.setItem(CYCLE_KEY,String(cycle));}catch{}
    return cycle;
  }
  const nextCycle=()=>setCycle(cycle===null?0:1-cycle);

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

  const stageForms=[['barrel','rope'],['lantern','bucket']];
  function pickFailureMutation(state,stage){
    const {mutations,cycle:runCycle}=resolve(state);
    const player=runCycle===1?1:0;
    const [first,second]=stageForms[player];
    const id=stage===0?first:stage===1?second:mutations[player]===first?second:first;
    return {player,mutation:MUTATIONS[id]};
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
    const state={...createState(runCycle),parts:[ORDER.slice(0,each),ORDER.slice(0,each)],failures};
    if(failures){
      const player=state.cycle;
      state.mutations[player]=stageForms[player][0];
    }
    return state;
  }

  (typeof window==='undefined'?globalThis:window).HellBodyParts={
    PARTS,MUTATIONS,ORDER,createState,clone,reset,has,grant,missing,count,playerCount,isComplete,
    activeState,buffs,pickFailureMutation,applyMutation,preset,getCycle,setCycle,nextCycle,
  };
})();
