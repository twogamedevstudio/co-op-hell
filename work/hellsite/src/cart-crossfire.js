(() => {
  'use strict';

  const aliases={anvil:'shield',cart:'barrel',tongs:'rope',chain:'rope'};
  const lightDuration=.82, lightThreshold=.36, hammerWindup=.16;
  const formEvents={hammer:'formHammer',lantern:'formLantern',crystal:'formCrystal',key:'formKey'};
  const forms={
    magnet:{label:'자력 당기기',reach:1.9,lane:.74},
    drum:{label:'큰북 울리기',lane:.83,speed:1.23},
    pan:{label:'팬으로 튕기기',reach:.85,lane:.77},
    umbrella:{label:'우산 돌풍',lane:.73,speed:1.1},
    sword:{label:'베기'},
    wand:{label:'마법 발사'},
    pickaxe:{label:'곡괭이 내려치기',reach:1.6},
    hammer:{label:'망치 충격파',reach:.8,lane:1.08,cooldown:.65},
    rope:{label:'밧줄 올가미',reach:3,range:3,lane:1.13},
    shield:{label:'이지스 방패 밀기',reach:.7,lane:.78},
    bellows:{label:'풀무 바람 밀기',lane:.78,speed:1.1},
    barrel:{label:'통 굴려 들이받기',reach:2.4,lane:.49},
    torch:{label:'불꽃 파동',range:-10,speed:1.34},
    bucket:{label:'물보라 파동',lane:.84,range:1,speed:.78},
    lantern:{label:'랜턴 탐조광',range:1,cooldown:1.12},
    crystal:{label:'결정 연쇄 굴절',range:2,cooldown:.46},
    key:{label:'봉인 해제탄',range:3,lane:.28,speed:5},
  };
  const formId=(form,player=0)=>{
    const id=typeof form==='string'?form:form?.id;
    return Object.hasOwn(aliases,id)?aliases[id]:Object.hasOwn(forms,id)?id:player?'wand':'sword';
  };
  const profile=(form,player)=>forms[formId(form,player)];
  const breaksRock=form=>form==='pickaxe'||form==='hammer';
  const mark=(target,form,time)=>Object.assign(target,{tagUntil:time+5,tagForm:form,
    burnUntil:form==='torch'?time+5:0,douseUntil:form==='bucket'?time+5:0});
  const illuminated=(target,time)=>target.exposedUntil>time;
  const approachScale=(target,time)=>illuminated(target,time)?.46:target.douseUntil>time?.40:1;
  function illuminate(target,time,dt){
    if(!illuminated(target,time))target.light=0;
    target.exposed=true;
    target.exposedUntil=time+2.6;
    target.light=(target.light??0)+dt;
    return target.light>=lightThreshold;
  }
  const combo=(target,form,time)=>target.douseUntil>time?'quenchSteam':target.burnUntil>time?'ignition':
    illuminated(target,time)?'critical':
    target.tagUntil>time?(form==='rope'||target.tagForm==='rope'?'tether':form==='pickaxe'?'shatter':null):null;

  function prismChain(first,candidates,metric){
    if(!first)return [];
    const hits=[first];
    while(hits.length<3){
      const source=hits.at(-1);
      const next=candidates.filter(target=>!hits.includes(target)).sort((a,b)=>metric(source,a)-metric(source,b))[0];
      if(!next)break;
      hits.push(next);
    }
    return hits;
  }

  window.HellCartCrossfire=Object.freeze({formId,profile,mark,combo,breaksRock,formEvents,hammerWindup,
    lightDuration,illuminated,illuminate,approachScale,prismChain});
})();
