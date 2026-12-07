(() => {
  'use strict';

  const names={sword:'검',wand:'지팡이',pickaxe:'곡괭이',rope:'밧줄',torch:'횃불',bucket:'양동이',shield:'방패',barrel:'나무통',
    hammer:'망치',anvil:'모루',cart:'광차',lantern:'랜턴',crystal:'광석 결정',key:'감옥 열쇠',tongs:'집게',chain:'쇠사슬'};
  const aliases={anvil:'shield',cart:'barrel',tongs:'rope',chain:'rope'};
  const idOf=form=>typeof form==='string'?form:form.id;
  const family=form=>aliases[idOf(form)]??idOf(form);
  const nameOf=form=>form.name??names[idOf(form)];
  const actions={
    sword:{cart:'베기',forgeHit:'칼등으로 연타'},
    wand:{cart:'마력탄 발사',forgeHit:'마력탄 연타'},
    pickaxe:{cart:'걸어 내리치기',forgeHit:'힘을 모아 내리치기'},
    rope:{cart:'올가미 던지기',forgeHit:'멀리서 채찍 연타'},
    hammer:{cart:'망치 충격파',forgeHit:'금빛 박자에 더 강하게'},
    torch:{cart:'불꽃 파동 쏘기',forgeHit:'불꽃을 유지해 단조'},
    lantern:{cart:'탐조광으로 약점 비추기',forgeHit:'빛 집중 · 짝 타격 1.5배'},
    crystal:{cart:'굴절탄 튕기기',forgeHit:'공명을 모아 방출'},
    bucket:{cart:'물보라 쏘기',forgeHit:'한 번 뿌려 담금질'},
    shield:{cart:'넓게 밀기',forgeHit:'계속 눌러 쇠 펴기'},
    barrel:{cart:'굴러 들이받기',forgeHit:'몸통을 굴려 타격'},
    key:{cart:'봉인 해제탄 발사',forgeHit:'금빛 박자에 더 강하게'},
  };
  const common={ghost:'빛난 간수 포획 · 왼쪽 룬 누르기',scout:'간수 밝히기 · 교대 후 선택 · 오른쪽 룬 누르기'};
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
    if(stage===0)return (i?'방향키':'WASD')+' 같은 방향 함께 · 틈에서 SPACE + ENTER · '+use+' · '+label(form,'cart')+' · 화살표에서 '+(i?'↓':'S')+' 유지';
    if(stage===1)return (i?'←/→':'A/D')+' · 손잡이에서 같은 방향 · 표식에서 함께 놓기　'+use+' · '+label(form,'forgeHit')+
      (i?' · 경고 시 위 물통 냉각':' · 경고 시 아래 화덕 부채질');
    return use+' · '+label(form,i?'scout':'ghost');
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
          cartGestures&&v.tools[i].request&&!v.team&&v.phase!=='braking'?cue(v.tools[i]):text);
      },
      tick(dt,input={},wall=dt){
        audio?.begin();
        const v=raw.view();
        const [p1,p2]=['p1','p2'].map((name,i)=>{
          const p=input[name]??{}, m=motors[i], held=!!p.held, release=m.held&&!held;
          const gesture=inputFor(forms[i]), toolAction=gesture==='charge'?release&&charged(m):gesture==='hold'?held:!!p.action;
          m.fired=Math.max(0,m.fired-dt*2.45);
          if(v.toolRequests?.[i]&&toolAction)m.fired=1;
          m.age=held?m.age+dt:0;
          m.held=held;
          return {...p,...(cartGestures&&{action:toolAction}),release,toolAction,toolCharge:Math.min(1,m.age/chargeTime)};
        });
        return cartGestures?raw.frame(input,wall,()=>raw.tick(dt,{p1,p2})):raw.tick(dt,{p1,p2});
      },
    };
  }
  window.HellFormTools=Object.freeze({wrap,label,key,nameOf,family,brief,inputFor});
})();
