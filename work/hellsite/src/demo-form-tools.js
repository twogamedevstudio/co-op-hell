(() => {
  'use strict';

  const actions={
    pickaxe:{cart:'곡괭이 걸기',ore:'광석 떼기',dock:'광석 털기',prep:'곡괭이 걸기',strike:'놓아 펴기',
      ghost:'유령 걸기',dial:'한 톱니 돌리기',load:'곡괭이 걸어 장전',launch:'걸쇠 풀기'},
    rope:{cart:'밧줄 던지기',ore:'밧줄로 집기',dock:'고리 풀기',prep:'밧줄 걸기',strike:'당겨 펴기',
      ghost:'밧줄 던지기',dial:'줄 당겨 돌리기',load:'줄 감아 장전',launch:'줄 풀어 쏘기'},
    bellows:{cart:'짧은 바람 쏘기',ore:'광석 빨아들이기',dock:'광석 불어 넣기',heat:'한 번 풀무질',
      quench:'바람으로 담그기',ghost:'유령에 바람 불기',prime:'바람 모으기',pin:'핀 불어 넣기',burst:'바람으로 폭발'},
    bucket:{cart:'물 튀기기',ore:'광석 퍼 담기',dock:'광석 쏟기',heat:'한 바가지 붓기',quench:'물 부어 담그기',
      ghost:'유령에 물 뿌리기',prime:'물 채우기',pin:'물추 기울이기',burst:'물로 폭발'},
    shield:{cart:'방패로 밀기',ore:'받쳐 들기',dock:'기울여 넣기',strike:'눌러 펴기',
      ghost:'방패로 멈추기',dial:'방패로 천천히 돌리기',wedge:'방패로 고정',load:'포탄 밀어 쏘기'},
    barrel:{cart:'굴러 들이받기',ore:'나무통에 담기',dock:'굴려 꺼내기',strike:'굴려 펴기',
      ghost:'굴러 밀기',dial:'통 굴려 돌리기',load:'나무통 굴려 쏘기'},
  };
  const keys=['SPACE','ENTER'];
  const label=(form,verb,fallback)=>actions[form.id]?.[verb]??fallback;
  const key=(i,request)=>keys[i]+(request==='hold'?' 꾹':request==='release'?' 눌렀다 떼기':request==='letGo'?' 놓기':'');
  const cue=p=>p?(p.key?p.key+' · ':'')+p.label:'';

  function wrap(stage,mode,forms,raw) {
    const motors=forms.map(()=>({held:false,age:0,fired:0}));
    function tools(view){
      return forms.map((form,i)=>{
        const request=view.toolRequests?.[i]??null, motor=motors[i];
        return {id:form.id,name:form.name,owner:i,request,key:key(i,request),
          label:label(form,view.contexts?.[i]??(stage===0?'cart':null),view.prompts?.[i]?.label),
          engaged:!!request&&motor.held,progress:Math.min(1,motor.age/.25),fired:motor.fired};
      });
    }
    function promptFor(p,items){
      if(!p||!p.ready||!Number.isInteger(p.player)||p.key!==keys[p.player]||p.stopHeat)return p;
      const tool=items[p.player];
      return tool.request?{...p,key:tool.key,hold:false,label:tool.label??p.label}:p;
    }
    function brief(form,i){
      const verbs=stage===0?['cart']:stage===1?i?['ore','heat','quench']:['ore','prep','strike']:
        i?['ghost','pin','burst']:['ghost','dial','load'];
      const names=verbs.map(v=>label(form,v,null)).filter(Boolean);
      if(names.length)return keys[i]+' · '+names.join(' / ');
      if(stage===1){
        const m=raw.view().mission;
        return key(i,m.holds[i]?'hold':'tap')+' · '+m.actions[i]+(i&&m.followUp?' / ENTER · '+m.followUp:'');
      }
      return (i?'방향키':'WASD')+' · 이동 / '+keys[i]+' · 도구 사용';
    }
    function view(){
      const v=raw.view(), items=tools(v);
      return {...v,tools:items,prompt:v.jumpCue?v.prompt:promptFor(v.prompt,items),
        ...(v.prompts&&{prompts:v.prompts.map(p=>promptFor(p,items))})};
    }
    return {...raw,relayOrder:mode===0?[1,0]:[0,1],briefRoles:forms.map(brief),view,
      cues(){
        const v=view();
        return v.prompts?v.prompts.map(cue):raw.cues().map((text,i)=>
          v.tools[i].request&&!(i===0&&v.jumpCue)&&label(forms[i],'cart',null)?cue(v.tools[i]):text);
      },
      tick(dt,input={}){
        const v=raw.view();
        const [p1,p2]=['p1','p2'].map((name,i)=>{
          const p=input[name]??{}, m=motors[i], held=!!p.held, release=m.held&&!held;
          m.fired=Math.max(0,m.fired-dt*2.45);
          if(v.toolRequests?.[i]&&(p.action||release||held&&!m.held))m.fired=1;
          m.age=held?m.age+dt:0;
          m.held=held;
          return {...p,release};
        });
        return raw.tick(dt,{p1,p2});
      },
    };
  }
  window.HellFormTools=Object.freeze({wrap,label,key});
})();
