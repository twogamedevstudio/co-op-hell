(() => {
  'use strict';

  const actions={
    pickaxe:{cart:'곡괭이 걸기',forgeHit:'곡괭이 걸어 내리치기',
      ghost:'유령 걸기',dial:'한 톱니 돌리기',soulGrip:'곡괭이로 걸어 잠그기'},
    rope:{cart:'밧줄 던지기',forgeHit:'밧줄 채찍질',
      ghost:'밧줄 던지기',dial:'줄 당겨 돌리기',soulGrip:'밧줄 던져 묶기'},
    torch:{cart:'불꽃 쏘기',forgeHit:'불꽃 망치',
      ghost:'불꽃으로 유령 비추기',prime:'불꽃 모으기',pin:'불꽃으로 핀 꽂기',
      soulGrip:'불꽃 고리 만들기'},
    bucket:{cart:'물 튀기기',forgeFill:'물 채우기',forgeHit:'물 망치 내리치기',
      ghost:'유령에 물 뿌리기',prime:'물 채우기',pin:'물추 기울이기',
      soulFill:'물 채우기',soulGrip:'물추로 고리 잠그기'},
    shield:{cart:'방패로 밀기',forgeHit:'방패로 눌러 치기',
      ghost:'방패로 멈추기',dial:'방패로 천천히 돌리기',wedge:'방패로 고정',soulGrip:'방패로 고리 누르기'},
    barrel:{cart:'굴러 들이받기',forgeHit:'굴러서 내리치기',
      ghost:'굴러 밀기',dial:'통 굴려 돌리기',soulGrip:'굴러서 고리 끼우기'},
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
      if(stage===1){
        const turn=keys[i]+' 꾹 + '+(i?'←/→':'A/D')+' · 손잡이 돌리기';
        const strike={pickaxe:'꾹 눌러 걸고 놓기',rope:'눌렀다 떼어 채찍질',shield:'꾹 눌러 밀기',
          barrel:'눌러 굴려 치기',torch:'꾹 눌러 불꽃 모아 놓기',bucket:'한 번 채우고 다시 부어 치기'};
        return turn+' / '+keys[i]+' · '+(strike[form.id]??'타격');
      }
      if(stage===2&&form.id==='torch')
        return key(i,'tap')+' · '+label(form,'ghost')+' / '+keys[i]+' 꾹 눌렀다 놓기 · '+label(form,'pin')+' / '+label(form,'soulGrip');
      const verbs=stage===0?['cart']:i?['ghost','pin']:['ghost','dial'];
      const names=verbs.map(v=>label(form,v,null)).filter(Boolean);
      if(names.length){
        const soul={pickaxe:'꾹 눌러 걸고 놓기',rope:'눌렀다 떼어 묶기',shield:'꾹 눌러 고리 유지',
          barrel:'눌러 굴러 끼우기',bucket:'한 번 채우고 다시 눌러 고정'};
        return keys[i]+' · '+names.join(' / ')+(stage===2?' / 올가미: '+soul[form.id]:'');
      }
      if(stage===2)return keys[i]+' · 유령/금고 도구 / 올가미: 꾹 누른 채 함께 이동';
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
