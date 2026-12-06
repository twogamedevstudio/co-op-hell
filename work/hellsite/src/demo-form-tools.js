(() => {
  'use strict';

  const names={sword:'검',wand:'지팡이',pickaxe:'곡괭이',rope:'밧줄',torch:'횃불',bucket:'양동이',shield:'방패',barrel:'나무통',
    hammer:'망치',anvil:'모루',cart:'광차',lantern:'랜턴',crystal:'광석 결정',key:'감옥 열쇠',tongs:'집게',chain:'쇠사슬'};
  const aliases={anvil:'shield',cart:'barrel',tongs:'rope',chain:'rope'};
  const idOf=form=>typeof form==='string'?form:form.id;
  const family=form=>aliases[idOf(form)]??idOf(form);
  const nameOf=form=>form.name??names[idOf(form)];
  const actions={
    sword:{cart:'베기',forgeHit:'칼등으로 연타',ghost:'간수 망령 베기',soulGrip:'쇠사슬 고리 걸기',evade:'감시 광선 회피 추진'},
    wand:{cart:'마력탄 발사',forgeHit:'마력탄 연타',ghost:'마력탄으로 간수 지목',soulGrip:'마력 사슬 걸기',slowBolt:'감시 광선 감속 파동'},
    pickaxe:{cart:'걸어 내리치기',forgeHit:'모아 내리쳐 휨 펴기',
      ghost:'충격파로 주위 간수 멈추기',dial:'한 톱니씩 30° 돌리기',soulGrip:'닻 걸어 경직 줄이기'},
    rope:{cart:'올가미 던지기',forgeHit:'멀리서 채찍 연타 · 다음 회전 가속',
      ghost:'먼 간수 걸어 당기기',dial:'22.5°씩 당기기',taut:'쇠사슬 팽팽하게 · 바늘 감속',soulGrip:'먼 고리 묶어 빠르게 수송'},
    hammer:{cart:'망치 충격파',forgeHit:'금빛 박자 강타 · 2배',
      ghost:'바닥 강타 · 열쇠 흔들기',dial:'60° 강타 · 핀 홈 넓히기',soulGrip:'고리 걸기 · 경직 회복',deflect:'감시 광선 쳐내기'},
    torch:{cart:'불꽃 파동 쏘기',forgeHit:'불꽃 유지 · 재가열',
      ghost:'열쇠 간수 비추기',scout:'불빛으로 열쇠 간수 찾기',pin:'불꽃으로 핀 가열',soulGrip:'불꽃 고리 · 광선 예고'},
    lantern:{cart:'탐조광으로 약점 비추기',forgeHit:'빛 집중 · 짝 타격 1.5배',
      ghost:'탐조광으로 열쇠 투시',scout:'탐조광으로 열쇠 투시',pin:'빛을 비춰 핀 꽂기',soulGrip:'탐조 고리 · 광선 예고'},
    crystal:{cart:'굴절탄 튕기기',forgeHit:'공명 모아 두 번 방출',
      ghost:'간수 둘 동시 공명',scout:'공명으로 간수 둘 수색',pin:'민트에서 방출 · 핀 둘 해제',soulGrip:'결정 고리 걸기',dash:'제단으로 공명 돌진'},
    bucket:{cart:'물보라 쏘기',forgeHit:'한 번 뿌려 담금질',
      ghost:'물 뿌려 젖은 발자국 남기기',scout:'물을 뿌려 간수 표시',pin:'물 뿌려 핀 꽂기',soulGrip:'물추 고리 · 감시 광선 늦추기'},
    shield:{cart:'넓게 밀기',forgeHit:'계속 눌러 펴기 · 열 유지',
      ghost:'간수 하나 붙들기',dial:'금빛 홈까지 밀어 고정',soulGrip:'철벽 고리 · 감시 광선 1회 방어'},
    barrel:{cart:'굴러 들이받기',forgeHit:'굴러 들어가 두 번 들이받기',
      ghost:'굴러 간수 들이받기',dial:'굴려서 한 칸 전진',soulGrip:'굴러 끼워 직선 가속'},
    key:{cart:'봉인 해제탄 발사',forgeHit:'금빛 박자에 홈 잠그기',
      ghost:'가까워지는 울림 따라 간수 잡기',pin:'느려진 바늘에 맞춰 핀 꽂기',soulGrip:'열쇠 고리 · 제단 즉시 해제'},
  };
  const common={dial:'금빛 홈까지 돌리기',pin:'민트 칸에서 핀 꽂기',scout:'간수를 흔들어 열쇠 찾기'};
  const keys=['SPACE','ENTER'];
  function label(form,verb,fallback){
    const action=actions[family(form)]?.[verb]??common[verb];
    return action?nameOf(form)+' · '+action:fallback;
  }
  const chargeTime=.25;
  function inputFor(form){
    const id=family(form);
    return id==='pickaxe'||id==='crystal'?'charge':['shield','lantern','torch'].includes(id)?'hold':'tap';
  }
  const charged=m=>m.age+Number.EPSILON>=chargeTime;
  const key=(i,request)=>keys[i]+({hold:' 꾹',letGo:' 놓기',charge:' 0.25초 모아 놓기'}[request]??'');
  const cue=p=>p?(p.key?p.key+' · ':'')+p.label:'';

  function brief(stage,form,i){
    const use=key(i,inputFor(form));
    if(stage===0)return (i?'←→ 선로':'W/S 속도 · SPACE 도약')+'　'+use+' · '+label(form,'cart');
    if(stage===1)return (i?'←→':'A/D')+' 같은 방향 · 흰 표식에서 놓기　'+use+' · '+label(form,'forgeHit');
    return use+' · '+nameOf(form)+'　'+(i?'간수 표시 · 민트 핀 누르기':'간수 포획 · 금빛 홈 고정')+' · 함께 수송';
  }

  function wrap(stage,mode,forms,raw,audio,cartGestures=false) {
    const motors=forms.map(()=>({held:false,age:0,fired:0}));
    function requestFor(view,i){
      const request=view.toolRequests?.[i];
      if(!request)return null;
      const gesture=cartGestures?inputFor(forms[i]):request;
      return gesture==='charge'?charged(motors[i])?'letGo':'hold':gesture;
    }
    function tools(view){
      return forms.map((form,i)=>{
        const request=requestFor(view,i), motor=motors[i];
        const context=view.contexts?.[i]??(stage===0?'cart':null);
        return {id:form.id,name:nameOf(form),family:family(form),owner:i,context,input:inputFor(form),request,key:key(i,request),
          label:label(form,context,view.prompts?.[i]?.label),
          engaged:!!request&&motor.held,progress:Math.min(1,motor.age/chargeTime),fired:motor.fired};
      });
    }
    function promptFor(p,items){
      if(!p||!p.ready||!Number.isInteger(p.player)||p.key!==keys[p.player]||p.stopHeat)return p;
      const tool=items[p.player];
      return tool.request?{...p,key:tool.key,hold:false,label:tool.label??p.label}:p;
    }
    function view(){
      const v=raw.view(), items=tools(v);
      return {...v,tools:items,...(v.toolRequests&&{toolRequests:items.map(t=>t.request)}),
        ...(audio&&{sfxEvents:audio.events}),prompt:v.jumpCue?v.prompt:promptFor(v.prompt,items),
        ...(v.prompts&&{prompts:v.prompts.map(p=>promptFor(p,items))})};
    }
    return {...raw,relayOrder:mode===0?[1,0]:[0,1],get briefRoles(){return forms.map((f,i)=>brief(stage,f,i));},view,
      useCartGestures(){cartGestures=true;},
      releaseInputs(){for(const m of motors){m.held=false;m.age=0;}},
      setForms(next){
        const changed=forms.map((form,i)=>form.id!==next[i].id);
        changed.forEach((change,i)=>{if(change)motors[i]={held:false,age:0,fired:0};});
        forms.splice(0,2,...next);
        raw.setForms?.(forms,changed);
      },
      cues(){
        const v=view();
        return v.prompts?v.prompts.map(cue):raw.cues().map((text,i)=>
          v.tools[i].request&&!(i===0&&v.jumpCue)&&label(forms[i],'cart',null)?cue(v.tools[i]):text);
      },
      tick(dt,input={}){
        audio?.begin();
        const v=raw.view();
        const [p1,p2]=['p1','p2'].map((name,i)=>{
          const p=input[name]??{}, m=motors[i], held=!!p.held, release=m.held&&!held;
          const gesture=inputFor(forms[i]), toolAction=gesture==='charge'?release&&charged(m):gesture==='hold'?held:!!p.action;
          m.fired=Math.max(0,m.fired-dt*2.45);
          if(v.toolRequests?.[i]&&toolAction)m.fired=1;
          m.age=held?m.age+dt:0;
          m.held=held;
          return {...p,...(cartGestures&&{action:i===0&&v.jumpCue?!!p.action:toolAction}),release,toolAction,toolCharge:Math.min(1,m.age/chargeTime)};
        });
        return raw.tick(dt,{p1,p2});
      },
    };
  }
  window.HellFormTools=Object.freeze({wrap,label,key,nameOf,family,brief,inputFor});
})();
