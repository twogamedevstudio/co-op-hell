(() => {
  'use strict';

  const actions={
    pickaxe:{cart:'곡괭이 걸기',prep:'곡괭이 걸기',strike:'놓아 펴기',
      ghost:'유령 걸기',dial:'한 톱니 돌리기',bell:'갈고리로 종 치기'},
    rope:{cart:'밧줄 던지기',prep:'밧줄 걸기',strike:'당겨 펴기',
      ghost:'밧줄 던지기',dial:'줄 당겨 돌리기',bell:'종줄 당기기'},
    torch:{cart:'불꽃 쏘기',heat:'불꽃 한 번 +¼',quench:'불꽃으로 물통 작동',
      ghost:'불꽃으로 유령 비추기',prime:'불꽃 모으기',pin:'불꽃으로 핀 꽂기',
      bellPrime:'불꽃 모으기',bell:'불꽃으로 종 울리기'},
    bucket:{cart:'물 튀기기',heat:'한 바가지 +¼',quench:'물 부어 담그기',
      ghost:'유령에 물 뿌리기',prime:'물 채우기',pin:'물추 기울이기',
      bellPrime:'물 채우기',bell:'물추로 종 울리기'},
    shield:{cart:'방패로 밀기',strike:'눌러 펴기',
      ghost:'방패로 멈추기',dial:'방패로 천천히 돌리기',wedge:'방패로 고정',bell:'방패로 종 밀기'},
    barrel:{cart:'굴러 들이받기',strike:'굴려 펴기',
      ghost:'굴러 밀기',dial:'통 굴려 돌리기',bell:'통 굴려 종 치기'},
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
      if(stage===2&&form.id==='torch')
        return key(i,'tap')+' · '+label(form,'ghost')+' / '+key(i,'hold')+' 눌렀다 놓기 · '+label(form,'pin')+' / '+label(form,'bell');
      const verbs=stage===0?['cart']:stage===1?i?['heat','quench']:['prep','strike']:
        i?['ghost','pin','bell']:['ghost','dial','bell'];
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
        if(v.bells&&!v.state.flash&&!v.state.lost&&v.state.complete<v.needed)
          return v.prompts.map((p,i)=>window.HellDemoB.prisonBellKeys[i].join('/')+' · '+cue(p));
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
