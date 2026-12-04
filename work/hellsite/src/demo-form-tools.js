(() => {
  'use strict';

  // Each body has a physical verb in every room. Affinity determines which
  // apparatus is used, while its gesture determines how the player operates it.
  const profiles = {};
  function form(id, name, gesture, threshold, modes, verbs) {
    profiles[id] = {id,name,gesture,threshold,modes,verbs};
  }
  form('sword','검','native',0,[0,0,0],['수정 가르기','달군 금속 단조','철창 베기']);
  form('wand','지팡이','native',0,[0,0,0],['선로에 마법 걸기','화로에 불꽃 보내기','빗장 들어올리기']);
  form('pickaxe','곡괭이','double',.84,[0,2,0],['광맥 두드려 쪼개기','도면에 홈 파기','철창 이음매 깨기']);
  form('hammer','망치','release',.32,[0,0,0],['광맥 내려치기','달군 금속 두드리기','철창 두들겨 펴기']);
  form('cart','광차','roll',.25,[2,1,1],['화물 밀어 나르기','쇳덩이 밀어 고정','도르래 밀어 당기기']);
  form('anvil','모루','steady',.34,[1,1,1],['무게로 광차 제동','쇳덩이 눌러 고정','추를 눌러 고정']);
  form('shield','방패','steady',.24,[1,1,1],['방패로 바퀴 받치기','금속 단단히 받치기','도르래 톱니 막기']);
  form('lantern','랜턴','steady',.29,[0,2,2],['선로 등불 밝히기','각인 홈 비추기','걸쇠 문양 비추기']);
  form('crystal','광석 결정','release',.38,[0,2,2],['선로에 빛 방출','각인에 공명 보내기','걸쇠에 공명 보내기']);
  form('rope','밧줄','pull',.18,[2,1,1],['화물 걸어 끌기','쇳덩이 묶어 당기기','도르래 줄 당기기']);
  form('bellows','풀무','double',.92,[2,0,1],['바람으로 화물 밀기','풀무질로 화로 달구기','바람으로 핀 밀기']);
  form('tongs','집게','release',.20,[1,1,1],['광차 걸쇠 집기','쇳덩이 집어 담그기','핀 집어 빼기']);
  form('bucket','양동이','tip',.18,[2,1,1],['광석 쏟아 싣기','냉각수 붓기','물추에 물 붓기']);
  form('key','열쇠','turn',.18,[1,2,2],['화물 자물쇠 돌리기','각인 틀 돌리기','철문 자물쇠 돌리기']);
  form('torch','횃불','steady',.25,[0,0,0],['선로 신호 밝히기','화로에 불 옮기기','철창 고리 달구기']);
  form('chain','쇠사슬','double',.86,[2,1,1],['사슬 걸어 견인','쇠고리 걸어 고정','도르래에 사슬 걸기']);
  form('barrel','나무통','roll',.31,[2,1,2],['굴러서 화물 밀기','굴러서 금속 누르기','굴러서 걸쇠 밀기']);

  const actionKeys = ['SPACE','ENTER'];
  const direction = {pull:'left',roll:'any',turn:'right',tip:'down'};
  const moved = (input,dir) => dir==='left'?input.x<0:dir==='right'?input.x>0:
    dir==='down'?input.y>0:!!(input.x||input.y);
  const clamp = x=>Math.max(0,Math.min(1,x));
  const profileFor = (form,i)=>profiles[form?.id]??profiles[i?'wand':'sword'];

  function modeFor(forms,stage) {
    const special=forms.map((item,i)=>profileFor(item,i)).filter(p=>p.gesture!=='native');
    if(!special.length)return 0;
    // A stationary brace or a hooked cargo body needs its matching station.
    // With two special bodies, prefer the tool whose apparatus enables the pair.
    const priority={pull:4,tip:4,turn:4,roll:3,release:2,double:2,steady:1};
    const lead=special.reduce((first,next)=>priority[next.gesture]>priority[first.gesture]?next:first);
    return lead.modes[stage];
  }

  function requests(stage,raw) {
    if(raw.state.complete>=raw.needed)return [null,null];
    if(raw.toolRequests)return raw.toolRequests;
    if(raw.state.flash)return [null,null];
    const {mode,state}=raw,aligned=state.lane===state.target;
    if(state.flash)return [null,null];
    if(stage===0){
      if(mode===1)return ['hold',aligned&&state.charge>=.46?'tap':null];
      if(state.phase==='aim')return [null,aligned?'tap':null];
      if(state.phase==='catch')return [null,'tap'];
      return [state.lockAge>=state.travel-.22?(mode===2?'hold':'tap'):null,null];
    }
    return [null,null];
  }

  function keyHint(tool,i) {
    const key=actionKeys[i], move=i?{left:'←',right:'→',down:'↓',any:'방향키'}:{left:'A',right:'D',down:'S',any:'WASD'};
    if(tool.gesture==='double')return key+' ×2';
    if(tool.gesture==='release')return tool.step==='release'?key+' 떼기':key+' 꾹 → 떼기';
    if(tool.gesture==='steady'||tool.gesture==='native'&&tool.request==='hold')return key+' 꾹';
    if(tool.direction)return key+' + '+move[tool.direction];
    return key;
  }

  function makeState() {
    return {id:null,request:null,age:0,first:0,bridge:0,spent:false,pulse:0,work:false};
  }

  function wrap(stage,mode,forms,raw) {
    const motors=[makeState(),makeState()];
    function describe(i,intent) {
      const p=profileFor(forms[i],i),m=motors[i],gesture=p.gesture,dir=direction[gesture]??null;
      const progress=m.id!==p.id?0:gesture==='double'?(m.first>0?.5:0):clamp(m.age/(p.threshold||1));
      let step='ready';
      if(!intent)step='waiting';
      else if(m.spent||m.bridge>0)step='work';
      else if(gesture==='double'&&m.first>0)step='again';
      else if(gesture==='release'&&progress>=1)step='release';
      else if(dir&&m.work)step='move';
      else if(m.work)step='windup';
      const tool={id:p.id,name:p.name,gesture,threshold:p.threshold,direction:dir,request:intent,step,progress,
        owner:i,engaged:m.id===p.id&&m.work,fired:m.id===p.id?m.pulse:0,label:p.verbs[stage]};
      tool.key=keyHint(tool,i);
      return tool;
    }

    function operate(i,intent,input,dt) {
      const p=profileFor(forms[i],i),m=motors[i];
      if(m.id!==p.id)Object.assign(m,makeState(),{id:p.id});
      m.pulse=Math.max(0,m.pulse-dt*2.45);
      if(m.request!==intent){
        Object.assign(m,{request:intent,age:0,first:0,bridge:0,spent:false,work:false});
      }
      const held=!!input.held,edge=!!input.action;
      if(p.gesture==='native'){
        m.work=!!intent&&(held||edge);
        if(intent&&(edge||held&&!m.spent))m.pulse=1;
        m.spent=held;
        return input;
      }
      const out={...input,action:false,held:false};
      if(!intent)return out;
      m.first=Math.max(0,m.first-dt);
      m.bridge=Math.max(0,m.bridge-dt);
      let fire=false;
      m.work=held||edge;
      if(p.gesture==='double'){
        if(edge){
          if(m.first>0){fire=true;m.first=0;}
          else m.first=p.threshold;
        }
        m.work||=m.first>0;
      }else if(p.gesture==='release'){
        if(held)m.age+=dt;
        else {fire=m.age>=p.threshold;m.age=0;}
      }else{
        const dir=direction[p.gesture];
        const applying=held&&(!dir||moved(input,dir));
        if(dir&&held){
          out.x=out.y=0;out.left=out.right=out.up=out.down=false;
        }
        if(applying){
          m.age+=dt;
          if(m.age>=p.threshold&&!m.spent){fire=true;m.spent=true;}
        }else{m.age=0;m.spent=false;}
        if(intent==='hold'&&m.spent)out.held=true;
      }
      if(fire){
        m.pulse=1;
        if(intent==='hold')m.bridge=(direction[p.gesture]||p.gesture==='steady')?.48:2.60;
        out.action=true;
      }
      out.held||=fire||m.bridge>0;
      return out;
    }

    function current(view) {
      return requests(stage,view).map((intent,i)=>describe(i,intent));
    }
    function promptFor(prompt,tools) {
      if(!prompt||!Number.isInteger(prompt.player))return prompt;
      const t=tools[prompt.player];
      if(!t.request||!['SPACE','ENTER'].includes(prompt.key))return prompt;
      // Native forms can perform the room's base handoff directly. A new
      // physical body supplies both the action and the input shown at the device.
      const label=stage===0&&t.gesture!=='native'?t.label:prompt.label;
      return {...prompt,key:t.key,hold:false,label};
    }
    const first=stage===0?(mode===1?0:1):stage===1?(mode===0?1:0):(mode===0?1:0);
    const startingIntents=['tap','tap'];
    if(stage===0&&mode!==0)startingIntents[0]='hold';
    const cue=prompt=>prompt?(prompt.key?prompt.key+' · ':'')+prompt.label:'';
    return {
      ...raw,
      relayOrder:[first,1-first],
      briefRoles:forms.map((_,i)=>{
        const p=profileFor(forms[i],i);
        if(stage>0){
          const {actions,holds}=raw.view().mission;
          return describe(i,holds[i]?'hold':'tap').key+' · '+actions[i];
        }
        if(p.gesture==='native'&&mode!==0){
          const roles=stage===0?(mode===1?['바퀴 제동','화물 봉인']:['화물 견인','광차 부르고 화물 받기'])
            :stage===1?(mode===1?['쇳덩이 고정','담금질']:['첫 각인 새기기','금속에 공명 보내기'])
            :raw.view().mission.actions;
          return roles[i]+' · '+describe(i,startingIntents[i]).key;
        }
        return p.verbs[stage]+' · '+describe(i,startingIntents[i]).key;
      }),
      cues(){
        const view=raw.view(),tools=current(view);
        if(view.prompts)return view.prompts.map(prompt=>cue(promptFor(prompt,tools)));
        const cues=raw.cues();
        return cues.map((cue,i)=>{
          const t=tools[i];
          if(!t.request||t.gesture==='native'&&mode!==0||/(기다|대기)/.test(cue)&&view.prompt?.player!==i)return cue;
          return t.key+' · '+t.label;
        });
      },
      tick(dt,input={}){
        const intents=requests(stage,raw.view());
        return raw.tick(dt,{p1:operate(0,intents[0],input.p1||{},dt),p2:operate(1,intents[1],input.p2||{},dt)});
      },
      view(){
        const view=raw.view(),tools=current(view);
        return {...view,tools,prompt:promptFor(view.prompt,tools),
          ...(view.prompts&&{prompts:view.prompts.map(prompt=>promptFor(prompt,tools))})};
      }
    };
  }
  window.HellFormTools=Object.freeze({wrap,modeFor});
})();
