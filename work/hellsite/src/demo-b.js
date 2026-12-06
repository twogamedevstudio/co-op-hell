(() => {
  'use strict';

  const empty = Object.freeze({});
  const weapons = [{id:'sword', name:'검'}, {id:'wand', name:'지팡이'}];
  const rooms = ['광산', '대장간', '지하 감옥'];
  const requirements = [3, 3, 3];
  const bounds = (value, lower, upper) => Math.max(lower, Math.min(upper, value));
  const strength = form => bounds(Number(form.level) || 0, 0, 3);
  const family = form => window.HellFormTools.family(form);
  const gesture = form => window.HellFormTools.inputFor(form);
  function soundFeed(){
    let serial=0;
    const quiet=Object.freeze([]);
    return {events:quiet,begin(){this.events=quiet;},emit(sound){
      if(this.events===quiet)this.events=[];
      this.events.push({serial:++serial,sound});
    },
      tool(form){const id=family(form);this.emit('form'+id[0].toUpperCase()+id.slice(1));}};
  }

  function laneMove(input) {
    return input.up || input.left ? -1 : input.down || input.right ? 1 : 0;
  }

  function track(state, input) {
    state.lane = bounds(state.lane + laneMove(input), 0, 2);
    return state.lane === state.target;
  }

  function nextTarget(state) {
    const previous = state.target;
    state.target = (previous + (state.random() < .50 ? 1 : 2)) % 3;
  }

  function buildMine(mode, forms, random, needed) {
    const missions = [
      {rule:'정차 채굴', target:'수정', description:'2P가 선로를 잠그고, 광차가 도착하면 1P가 수정을 쳐서 실으세요.'},
      {rule:'제동 봉인', target:'봉인함', description:'1P가 광차를 멈춘 동안 2P가 봉인함을 실으세요.'},
      {rule:'화물 견인', target:'광석 통', description:'2P가 광차를 부르면 1P가 화물을 끌고, 2P가 받아주세요.'}
    ];
    const mission = missions[mode];
    const state = {
      random,target:Math.floor(random()*3),lane:1,complete:0,phase:'aim',travel:.62,
      strikeWindow:1.32+strength(forms[0])*.14,charge:0,meter:0,window:false,lockAge:0,
      miss:0,drift:0,notice:'',pulse:[0,0],flash:0,elapsed:0
    };
    let buffered = 0, releaseGrace = 0;
    const ready = () => state.lockAge>=state.travel;
    const aligned = () => state.lane===state.target;

    function prompt() {
      if(state.flash) return null;
      if(state.phase==='aim'&&!aligned()) return {player:1,key:'↑ ↓',label:'선로 맞추기',anchor:'target'};
      if(mode===1) return state.charge>=1
        ? {player:1,key:'ENTER',label:'봉인',anchor:'cart',ready:true}
        : {player:0,key:'SPACE',hold:true,label:'광차 제동',anchor:'cart'};
      if(state.phase==='aim') return {player:1,key:'ENTER',label:mode===2?'광차 부르기':'선로 고정',anchor:'cart',ready:true};
      if(state.phase==='catch') return {player:1,key:'ENTER',label:'화물 받기',anchor:'cart',ready:true};
      if(!ready()) return {label:'광차 접근 중',anchor:'cart'};
      if(mode===2) return {player:0,key:'SPACE',hold:true,label:'화물 견인',anchor:'cart',ready:true};
      return {player:0,key:'SPACE',label:'지금 채굴',anchor:'cart',ready:true};
    }

    function feedback(message) {
      state.miss = .72;
      state.notice = message;
    }

    function finishLoad() {
      state.served = state.target;
      state.complete++;
      state.phase = 'aim';
      state.lockAge = 0;
      state.charge = 0;
      state.meter = 0;
      state.window = false;
      state.miss = 0;
      state.drift = 0;
      state.flash = .38;
      buffered = 0;
      releaseGrace = 0;
      nextTarget(state);
    }

    return {
      rule:mission.rule,
      verb:mission.description,
      duration:29,
      progress:() => state.complete / needed,
      cues() {
        if(state.flash) return ['화물 적재 완료', '다음 화물 준비'];
        const navigate = aligned() ? null : '↑↓ · 금빛 선로 맞추기';
        if(mode===1) return [state.charge>=1?'SPACE 유지 · 광차 정차':'SPACE 유지 · 광차 제동',
          navigate||(state.charge>=1?'ENTER · 봉인':'제동 완료까지 대기')];
        if(state.phase==='aim') return ['광차가 올 때까지 대기',navigate||(mode===2?'ENTER · 광차 부르기':'ENTER · 선로 고정')];
        if(state.phase==='catch') return ['견인 완료', 'ENTER · 화물 받기'];
        if(!ready()) return ['광차 접근 중', '선로 고정 완료'];
        return [mode===2?'SPACE 유지 · 화물 견인':'지금 SPACE · 채굴', '선로 고정 완료'];
      },
      tick(dt, {p1=empty,p2=empty} = {}) {
        if(state.complete>=needed) return 'win';
        state.elapsed += dt;
        state.flash = Math.max(0,state.flash-dt);
        state.miss = Math.max(0,state.miss-dt);
        state.drift = Math.max(0,state.drift-dt);
        state.pulse[0] = p1.action?1:Math.max(0,state.pulse[0]-dt*4);
        state.pulse[1] = p2.action?1:Math.max(0,state.pulse[1]-dt*4);
        buffered = Math.max(0,buffered-dt);
        if(state.flash) return;
        if(state.phase==='aim') track(state,p2);

        if(mode===1) {
          if(p1.held) {
            releaseGrace = .28;
            state.charge = Math.min(1,state.charge+dt*(2.1+strength(forms[0])*.25));
          } else {
            releaseGrace = Math.max(0,releaseGrace-dt);
            if(!releaseGrace) state.charge = Math.max(0,state.charge-dt*1.65);
          }
          state.meter = state.charge;
          if(p2.action) {
            if(!aligned()) feedback('금빛 선로를 맞추세요');
            else if(state.charge>=.46) buffered = .23;
            else feedback('먼저 SPACE로 제동');
          }
          if(aligned()&&state.charge>=1&&buffered) finishLoad();
        } else if(state.phase==='aim') {
          if(p2.action&&aligned()) {
            state.phase = 'load';
            state.miss = 0;
            state.drift = 0;
          } else if(p2.action) {
            feedback('금빛 선로를 맞추세요');
          }
        } else if(state.phase==='catch') {
          if(p2.action) finishLoad();
        } else {
          state.lockAge += dt;
          state.meter = Math.min(1,state.lockAge/state.travel);
          if(!ready()) {
            if(mode===0&&p1.action) {
              if(state.lockAge>=state.travel-.23) buffered = .24;
              else feedback('광차가 도착하면 SPACE');
            }
            return;
          }
          if(mode===2) {
            state.charge = p1.held ? Math.min(1,state.charge+dt*(1.65+strength(forms[0])*.22)) : Math.max(0,state.charge-dt*1.32);
            state.meter = state.charge;
            if(state.charge>=1) state.phase = 'catch';
          } else {
            state.window = true;
            state.meter = bounds(1-(state.lockAge-state.travel)/state.strikeWindow,0,1);
            if(p1.action||buffered) {
              finishLoad();
            } else if(!state.meter) {
              state.phase = 'aim';
              state.lockAge = 0;
              state.window = false;
              state.drift = .72;
              feedback('광차가 지나갔어요 · ENTER로 다시');
            }
          }
        }
        return state.complete===needed ? 'win' : undefined;
      },
      view:() => ({mode,state,needed,mission,prompt:prompt()})
    };
  }

  const moveKeys = ['WASD','방향키'], actionKeys = ['SPACE','ENTER'];
  const forgeLayout = Object.freeze({
    spawn:[[-3.25,0],[3.25,0]], centerRadius:1.46, plateRadius:1.24,
    edge:2.96, boardScale:.43, boardDepth:5.60, swingTime:.18,
    bench:{z:-3.65,width:2.57,depth:1.18}, plinth:{x:-5.13,z:-2.29,width:.91,depth:.82},
    service:[
      {id:'stoke',pad:[-2.54,2.54],target:[-2.67,.58,3.30],reach:.77,move:'아래 화덕으로',act:'바람 넣기',alert:'화덕이 식어요',resolved:'불길 회복'},
      {id:'quench',pad:[2.65,-2.69],target:[2.62,1.15,-3.48],reach:.87,move:'위 물통 사거리로',act:'물통 기울이기',alert:'쇠가 과열돼요',resolved:'과열 진정'},
    ]
  });
  const actor = ([x,y],i)=>({x,y,moving:false,action:0,motion:'idle',facing:[i?-1:1,0]});
  const atPads = (actors,pads,radius)=>pads.map(([x,y],i)=>Math.hypot(actors[i].x-x,actors[i].y-y)<=radius);

  function walk(actor,input,step,dt,xBounds,yBounds) {
    const x=input.x||0,y=input.y||0,scale=step/Math.max(1,Math.hypot(x,y));
    actor.x=bounds(actor.x+x*scale,...xBounds);
    actor.y=bounds(actor.y+y*scale,...yBounds);
    actor.moving=!!(x||y);
    actor.motion=actor.moving?'walk':'idle';
    if(actor.moving)actor.facing=[x,y];
    actor.action=input.action?1:Math.max(input.held?.62:0,actor.action-dt*4);
  }

  function boardCues(state,needed,pads,near,requests,lead,labels,{destinations=[],waiting=[]}={}) {
    const playing=state.complete<needed&&!state.flash;
    const prompts=near.map((close,player)=>{
      if(!playing)return null;
      if(waiting[player])return {player,label:waiting[player]};
      if(!close)return {player,key:moveKeys[player],label:destinations[player]??'내 자리로',ready:false};
      if(requests[player])return {player,key:actionKeys[player],label:labels[player],hold:requests[player]==='hold',ready:true};
      return {player,label:'대기'};
    });
    return {pads,near,prompts,prompt:prompts[lead],toolRequests:playing?requests:[null,null]};
  }

  const pointAt=(angle,r)=>[Math.cos(angle)*r,Math.sin(angle)*r];

  function forgePath(from,to){
    const radius=forgeLayout.centerRadius, [x,y]=from, dx=to[0]-x,dy=to[1]-y;
    const distance=dx*dx+dy*dy;
    if(!distance)return [from,to];
    const t=bounds(-(x*dx+y*dy)/distance,0,1);
    if(t===0||Math.hypot(x+dx*t,y+dy*t)>=radius+.14)return [from,to];
    const start=Math.atan2(y,x), end=Math.atan2(to[1],to[0]), gap=Math.atan2(Math.sin(end-start),Math.cos(end-start));
    const angleStep=.35, orbit=radius+.50;
    const count=Math.max(1,Math.ceil(Math.abs(gap)/angleStep));
    return [from,...Array.from({length:count},(_,i)=>pointAt(start+gap*(i+1)/count,orbit)),to];
  }

  function buildForge(mode, forms, random, needed, boss, audio) {
    const mission={rule:'펄펄 대장간',description:'내 색 원에서 단조해요. 열 경고를 오래 두면 타격이 약해져요. 1P는 아래 화덕에 바람을, 2P는 위 물통을 원거리에서 작동시켜요.'};
    const {spawn,centerRadius,edge,swingTime,service}=forgeLayout;
    const duration=60, heatGrace=1.8;
    const state={phase:'strike',complete:0,elapsed:0,flash:0,actors:spawn.map(actor),swings:[null,null],swing:null};
    let levels=forms.map(strength), ids=forms.map(family);
    const modeFor=id=>({hammer:'beat',key:'beat',barrel:'roll',bucket:'pour'}[id]??(gesture(id)==='tap'?'mash':gesture(id)));
    const fresh=()=>({pressed:false,at:null,charge:0,hitAt:-Infinity,next:0});
    const spots=[17,50,130,163,197,230,310,343].map(a=>a*Math.PI/180);
    const reach=i=>.57+levels[i]*.027+({rope:.68,pickaxe:.10,barrel:.29,wand:.21}[ids[i]]??0);
    const inRange=(i,[x,y],r)=>Math.hypot(state.actors[i].x-x,state.actors[i].y-y)<=r;
    const beat=()=>state.elapsed/.92%1, beatReady=()=>beat()<.38;
    const choose=list=>list[Math.floor(random()*list.length)];
    const combo={kind:'sync',pulse:0}, reserve=[0,0];
    let marks=[],stations,tools,progress;

    function newStock(){
      const previous=marks;
      const first=choose(spots.filter(a=>a!==previous[0]));
      marks=[first,choose(spots.filter(a=>a!==previous[1]&&Math.cos(a-first)<.70))];
      stations=marks.map(a=>pointAt(a,2.20));
      progress=reserve.splice(0,2,0,0);
      tools=[fresh(),fresh()];
    }
    newStock();
    const early=Number(random()>.5);
    const jobs=service.map((job,i)=>({...job,at:(i===early?.85:1.25)+random()*1.65,
      active:false,served:0,pulse:0}));

    const owesHeat=job=>state.complete===needed-1&&job.served<needed;
    const overdue=job=>job.active&&state.elapsed-job.at>=heatGrace;
    const servicing=i=>jobs[i].active&&inRange(i,jobs[i].pad,jobs[i].reach);
    function heatUpdate(){
      jobs.forEach((job,i)=>{
        if(!job.active&&(state.elapsed>=job.at||progress[i]===1&&owesHeat(job)&&job.pulse<.35)){
          job.at=state.elapsed;
          job.active=true;
        }
      });
    }

    function view(){
      const playing=state.complete<needed&&!state.flash;
      const tasks=jobs.map((job,i)=>job.active&&(progress[i]===1||servicing(i)||overdue(job))?job:null);
      const pads=stations.map((pad,i)=>tasks[i]?.pad??pad);
      const near=pads.map((pad,i)=>inRange(i,pad,tasks[i]?.reach??reach(i)));
      const contexts=[null,null], toolRequests=[null,null];
      const prompts=near.map((on,i)=>{
        if(!playing)return null;
        const task=tasks[i];
        if(!on)return {player:i,key:moveKeys[i],label:task?.move??'내 색 타격 원으로'};
        const helping=progress[i]===1;
        contexts[i]=task?.id??(helping?null:'forgeHit');
        toolRequests[i]=gesture(forms[i]);
        return {player:i,key:actionKeys[i],
          label:task?.act??(helping?(progress[1-i]<.88?'짝 단조 돕기':'다음 소재 예열'):'단조하기'),ready:true};
      });
      return {mode,state,needed,mission,pads,near,contexts,toolRequests,prompts,prompt:prompts.find(p=>p?.ready),
        combo:{...combo},
        work:{stations,marks,reach:forms.map((_,i)=>reach(i)),jobs:jobs.map(job=>({...job,overdue:overdue(job)})),
          simultaneous:true,progress:progress.slice(),beat:beat(),beatReady:beatReady(),modes:ids.map(modeFor),
          charge:tools.map(t=>t.charge),
          shape:{drawn:state.complete/needed}}};
    }

    function give(i,amount){
      if(progress[i]<1)progress[i]=Math.min(1,progress[i]+amount);
      else if(progress[1-i]<.88)progress[1-i]=Math.min(.88,progress[1-i]+amount*.53);
      else reserve[i]=Math.min(.18,reserve[i]+amount*.53);
    }

    function face(i,[x,y]){
      const a=state.actors[i];
      a.facing=[x-a.x,y-a.y];
    }

    function work(i,input,dt,focus,efficiency){
      const t=tools[i], id=ids[i], kind=modeFor(id), inputKind=gesture(id),job=jobs[i];
      const clock=state.elapsed, helping=servicing(i), striking=inRange(i,stations[i],reach(i));
      const at=helping?job.id:striking?'strike':null, atBefore=t.at, wasHeld=t.pressed;
      t.at=at;
      t.pressed=!!input.held;
      t.charge=input.toolCharge;
      const tap=input.toolAction||inputKind==='tap'&&input.held&&(!wasHeld||at!==atBefore);
      const a=state.actors[i];
      if(!at){
        if(input.action&&clock>=t.next&&!a.moving){
          state.swings[i]={player:i,motion:'strike',hit:false,age:swingTime};
          t.next=clock+.18;
          audio.emit('forgeMiss');
        }
        return false;
      }
      if(input.held||tap)face(i,helping?[job.target[0],job.target[2]]:pointAt(marks[i],.65));
      if(input.held&&inputKind!=='tap')a.motion=id==='shield'?'guard':'charge';
      if(!tap)return false;
      if(helping){
        job.active=false;job.served++;job.pulse=1;
        job.at=clock+1.3+random()*2.5;
        state.swings[i]={player:i,motion:i?'pour':'charge',hit:true,job:job.id,age:swingTime};
        audio.tool(forms[i]);
        audio.emit(i?'quenchSteam':'formTorch');
        return false;
      }
      if(inputKind==='hold'){
        if(!wasHeld||at!==atBefore){
          audio.tool(forms[i]);
          if(id==='lantern')audio.emit('lanternBeam');
        }
        give(i,efficiency*dt*(.23+levels[i]*.018));
        return true;
      }
      if(clock<t.next)return false;
      t.next=clock+.40;
      const strong=kind==='beat'&&beatReady(), motion=kind==='roll'?'roll':kind==='pour'?'pour':id==='rope'?'whip':'strike';
      state.swing=state.swings[i]={player:i,motion,hit:true,age:swingTime};
      give(i,efficiency*(strong?.30:kind==='mash'?.09:.225)*(1+levels[i]*.065)*(focus&&i===0?1.5:1));
      audio.tool(forms[i]);
      audio.emit(strong?'rhythmHit':id==='pickaxe'?'rockBreak':kind==='pour'?'quenchSteam':'forgeClang');
      return true;
    }

    return {
      rule:mission.rule,verb:mission.description,duration,progress:()=>state.complete/needed,view,
      setForms(next,changed){
        ids=next.map(family);levels=next.map(strength);
        changed.forEach((change,i)=>{if(change)tools[i]=fresh();});
      },
      tick(dt,{p1=empty,p2=empty}={}) {
        state.elapsed+=dt;
        combo.pulse=Math.max(0,combo.pulse-2.8*dt);
        jobs.forEach(job=>{job.pulse=Math.max(0,job.pulse-dt/1.1);});
        state.swings.forEach((s,i)=>{if(s){
          s.age+=dt;
          if(s.age>swingTime+.35){
            state.swings[i]=null;if(state.swing===s)state.swing=state.swings[1-i];
          }
        }});
        if(state.complete>=needed){
          state.flash=Math.max(0,state.flash-dt);
          if(!state.flash||boss)return 'win';
          return;
        }
        if(!boss&&state.elapsed>duration)return 'lose';
        const inputs=[p1,p2];
        inputs.forEach((input,i)=>{
          const a=state.actors[i], [x,y]=[a.x,a.y];
          walk(a,input,dt*(4.85+levels[i]*.14),dt,[-4.55,4.55],[-edge,edge]);
          const radius=Math.hypot(a.x,a.y);
          if(radius<centerRadius){
            const angle=Math.atan2(y,x), dx=a.x-x,dy=a.y-y;
            const tangent=(-Math.sin(angle)*dx+Math.cos(angle)*dy)/centerRadius;
            const slide=(centerRadius-radius)*.65/centerRadius;
            const turn=tangent+(Math.sign(tangent)||1)*slide;
            [a.x,a.y]=pointAt(angle+turn,centerRadius);
          }
        });
        if(state.flash){
          state.flash=Math.max(0,state.flash-dt);
          if(!state.flash)newStock();
          return;
        }
        const clock=state.elapsed;
        heatUpdate();
        const efficiency=1-.16*jobs.filter(overdue).length;
        const focus=ids[1]==='lantern'&&p2.held&&inRange(1,stations[1],reach(1))&&!servicing(1);
        const worked=inputs.map((p,i)=>work(i,p,dt,focus,efficiency));
        const channels=ids.map(id=>gesture(id)==='hold');
        worked.forEach((hit,i)=>{if(hit)tools[i].hitAt=clock;});
        if(worked.some(Boolean)&&tools.every(t=>clock-t.hitAt<=.22)){
          const bonus=efficiency*(channels.every(Boolean)?dt*.095:.032);
          for(let i=0;i<2;i++){give(i,bonus);if(!channels[i])tools[i].hitAt=-Infinity;}
          if(!combo.pulse)audio.emit('coopCombo');
          combo.pulse=1;
        }
        heatUpdate();
        if(progress.every(p=>p===1)&&!jobs.some(owesHeat)){
          state.complete++;state.flash=.46;
          return state.complete===needed&&boss?'win':undefined;
        }
      }
    };
  }

  function buildPrison(mode,forms,random,needed,boss,audio){
    const duration=60, rule='간수 추적 · 쌍둥이 룬 · 쇠사슬 줄다리기';
    const verb='금빛 흔적을 남기는 간수를 쫓아 2P가 붙들고 1P가 포획해요. 서로의 룬을 연결하고 양쪽 사슬 끝에서 함께 버티세요.';
    const signs=['◆','▲','✚'], keeper=Math.floor(random()*3), first=Math.floor(random()*3);
    const second=(first+1+Math.floor(random()*2))%3, third=3-first-second;
    const runes=[[first,second,third],[second,third,first]];
    const plates=[0,1].map(i=>signs.map((_,id)=>[i?784-id*65:176+id*65,324]));
    const chains=[-1,1].map(dir=>({x:480+dir*77,y:381,end:480+dir*195,latched:false,braced:false,pull:0}));
    const offset=random()*2*Math.PI, pace=.54+random()*.08, depth=27+random()*8;
    const ghosts=signs.map((_,id)=>({id,x:0,y:0,phase:offset+id*2*Math.PI/3,held:false,trail:[]}));
    const seal={step:0,armed:[null,null],link:0};
    const state={complete:0,elapsed:0,timeLeft:duration,lost:false,keys:[],ghosts,chains,seal,tension:0,
      caught:false,gripUntil:0,snareUntil:0,opening:null,feedback:[null,null],strikes:[null,null],
      actors:[actor([250,374],0),actor([710,374],1)]};
    const used=[false,false], clear=id=>state.keys.some(key=>key.id===id);
    const held=()=>ghosts.find(g=>g.held), distance=(a,x,y)=>Math.hypot(a.x-x,(a.y-y)*1.42);
    const reach=i=>58+strength(forms[i])*3+({rope:30,pickaxe:14,crystal:13,wand:10,lantern:10}[family(forms[i])]??0);
    const runeGoal=i=>plates[i][runes[i][seal.step]];
    const done=()=>state.opening!==null;
    function patrol(){
      const route=(g,time)=>{
        const angle=time*pace+g.phase;
        return [480+Math.sin(angle)*225,254+Math.cos(angle)*depth+Math.sin(angle*2)*6];
      };
      const clue=state.elapsed%3.4<1.22;
      for(const g of ghosts){
        if(g.held)continue;
        [g.x,g.y]=route(g,state.elapsed);
        g.trail=clue&&g.id===keeper?[.19,.37,.55].map(back=>route(g,state.elapsed-back)):[];
      }
    }
    patrol();
    function notice(i,label,point,good=true){state.feedback[i]={label,point,good,at:state.elapsed};}
    function award(id,point){
      state.keys.push({id,point,at:state.elapsed});
      state.complete=Math.floor(state.keys.length*needed/3);
      audio.emit('coopCombo');
      if(state.keys.length===3){
        state.opening=state.elapsed;
        for(const actor of state.actors){actor.moving=false;actor.motion='idle';}
      }
    }
    function target(i){
      const a=state.actors[i], c=chains[i], restrained=held();
      let best=null;
      const offer=(kind,x,y,id,label,radius)=>{
        const gap=distance(a,x,y);
        if(gap<=radius&&(!best||gap<best.gap))best={kind,point:[x,y],id,label,gap};
      };
      if(!state.caught){
        const choices=i?(restrained||state.elapsed<state.snareUntil?[]:ghosts):(restrained?[restrained]:[]);
        for(const g of choices)offer('warden',g.x,g.y,g.id,i?'간수 붙들기':'붙든 간수 포획',reach(i));
      }
      if(seal.step<signs.length&&seal.armed[i]===null)
        plates[i].forEach(([x,y],id)=>{
          if(!runes[i].slice(0,seal.step).includes(id))offer('seal',x,y,id,signs[id]+' 룬 누르기',42);
        });
      if(!c.latched)offer('chain',c.x,c.y,i,'쇠사슬 걸기',42);
      return best;
    }
    function view(){
      const selected=state.actors.map((_,i)=>target(i));
      const left=[['warden','간수 추적'],['seal','쌍둥이 룬'],['chain','쇠사슬']].filter(([id])=>!clear(id)).map(([,name])=>name);
      const toolRequests=selected.map((t,i)=>t&&!used[i]&&!done()&&!state.lost?gesture(forms[i]):null);
      const prompts=selected.map((t,player)=>{
        const c=chains[player];
        if(done()||state.lost)return null;
        if(toolRequests[player])return {player,key:actionKeys[player],label:t.label,ready:true};
        if(t&&used[player])return {player,label:'키를 놓고 다시 사용'};
        if(held())return {player,key:player?null:moveKeys[player],label:player?'가까이서 유지 · 1P 포획 대기':'2P가 붙든 간수에게'};
        if(player&&state.elapsed<state.snareUntil)return {player,label:'올가미 풀리는 중 · 금빛 흔적을 찾아요'};
        if(seal.armed[player]!==null)return {player,label:seal.link?'룬 연결 중 · 자리를 지켜요':'짝이 룬을 누를 때까지 원 안에'};
        if(!clear('chain')&&c.latched&&Math.abs(state.actors[player].y-c.y)<=29)
          return {player,key:c.braced?null:player?'→':'A',label:c.braced?'사슬 끝에서 둘이 버티기':'바깥쪽 원으로 사슬 당기기'};
        return {player,key:moveKeys[player],label:'남은 과제: '+left.join(' · ')};
      });
      return {mode,state,needed,mission:{rule,tip:verb},signs,runes,plates,selected,prompts,toolRequests};
    }
    function use(i,{kind,id,point}){
      audio.tool(forms[i]);
      state.strikes[i]={point,at:state.elapsed};
      if(kind==='warden'){
        if(i&&id!==keeper){
          state.snareUntil=state.elapsed+1.35;
          notice(i,'가짜 간수! 올가미 다시 준비',point,false);
          return;
        }
        audio.emit('ghostTag');
        ghosts[id].held=!!i;
        ghosts[id].trail=[];
        if(i)state.gripUntil=state.elapsed+5.4;
        else{state.caught=true;notice(i,'간수 포획!',point);award(kind,point);}
      }else if(kind==='seal'){
        const goal=runes[i][seal.step];
        if(goal!==id){notice(i,'이번 룬: '+signs[goal],point,false);return;}
        seal.armed[i]=state.elapsed+3.8;
        audio.emit('soulLatch');
      }else{
        chains[i].latched=true;
        audio.emit('soulLatch');
        notice(i,(i?'→':'←')+' 바깥으로 당겨요!',point);
      }
    }
    function linkRunes(dt){
      if(seal.step===signs.length)return;
      const lit=seal.armed.every(at=>at!==null);
      seal.armed.forEach((until,i)=>{
        if(until===null)return;
        if(distance(state.actors[i],...runeGoal(i))>44||!lit&&state.elapsed>=until)seal.armed[i]=null;
      });
      if(!seal.armed.every(at=>at!==null)){seal.link=0;return;}
      seal.link=bounds(seal.link+dt/.80,0,1);
      if(seal.link<1)return;
      const point=runeGoal(1);
      seal.step++;seal.link=0;seal.armed.fill(null);
      audio.emit('pinLock');
      if(seal.step===signs.length)award('seal',point);
      else plates.forEach((_,i)=>notice(i,`룬 연결 ${seal.step}/${signs.length}`,plates[i][runes[i][seal.step-1]]));
    }
    function pullChains(dt){
      if(clear('chain'))return;
      chains.forEach((c,i)=>{
        const a=state.actors[i], track=c.end-c.x;
        c.pull=c.latched&&Math.abs(a.y-c.y)<=29?bounds((a.x-c.x)/(track-Math.sign(track)*14),0,1):0;
        c.braced=c.pull===1&&Math.abs(a.x-c.end)<=30;
      });
      if(chains.every(c=>c.braced))state.tension=bounds(state.tension+dt/2.35,0,1);
      else state.tension=Math.max(0,state.tension-dt/.9);
      if(state.tension===1){audio.emit('pinLock');award('chain',[480,381]);}
    }
    return {rule:'열쇠 세 개',verb,duration,progress:()=>state.complete/needed,view,
      setForms(next,changed){changed.forEach((change,i)=>{if(change)used[i]=false;});},
      tick(dt,{p1=empty,p2=empty}={}){
        if(state.lost)return 'lose';
        if(done()){
          state.elapsed+=dt;
          if(boss||state.elapsed-state.opening>=1.10)return 'win';
          return;
        }
        if(!boss){
          dt=Math.min(dt,state.timeLeft);
          state.timeLeft=Math.max(0,state.timeLeft-dt);
        }
        const inputs=[p1,p2];
        for(const [i,input] of inputs.entries())if(!input.held)used[i]=false;
        const selection=inputs.map((_,i)=>target(i));
        state.elapsed+=dt;
        inputs.forEach((input,i)=>{
          if(!selection[i]||!input.toolAction||used[i])return;
          if(gesture(forms[i])==='hold')used[i]=true;
          use(i,selection[i]);
        });
        if(!done())inputs.forEach((input,i)=>walk(state.actors[i],input,dt*(224+strength(forms[i])*10),dt,[153,807],[218,405]));
        const restrained=held();
        if(restrained&&(state.elapsed>=state.gripUntil||distance(state.actors[1],restrained.x,restrained.y)>reach(1)+56)){
          restrained.held=false;
          notice(1,'놓쳤어요 · 다시 붙들어요',[restrained.x,restrained.y],false);
        }
        if(!state.caught)patrol();
        linkRunes(dt);
        pullChains(dt);
        if(done()&&boss)return 'win';
        if(!done()&&!boss&&!state.timeLeft){state.lost=true;return 'lose';}
      }
    };
  }

  function buildMineTrial(mode,forms,random,needed,boss,audio){
    if(!window.HellRunawayCart?.createTrial)return buildMine(mode,forms,random,needed);
    const raw=window.HellRunawayCart.createTrial(mode,forms,random,needed);
    const state=raw.view().state;
    let last=0;
    return {...raw,tick(dt,input){
      const outcome=raw.tick(dt,input);
      if(state.events.at(-1)?.serial>last)for(const event of state.events){
        if(event.serial<=last)continue;
        last=event.serial;
        if(event.type==='swing'||event.type==='shot')audio.tool(forms[event.player]);
        else if(event.type==='grapple')audio.emit('formRope');
        else if(['rockBreak','shieldBlock','coopCombo','quenchSteam','prismBounce','lanternBeam','rhythmHit'].includes(event.type))audio.emit(event.type);
      }
      return outcome;
    }};
  }
  const builders = [buildMineTrial,buildForge,buildPrison].map((build,stage)=>
    (mode,forms,random,needed,boss,audio=soundFeed())=>window.HellFormTools.wrap(stage,mode,forms,
      build(mode,forms,random,needed,boss,audio),audio,stage===0));

  function seeded(seed) {
    let word = (Number(seed) >>> 0) || 0x83a17;
    return () => {
      word ^= word << 13;
      word ^= word >>> 17;
      word ^= word << 5;
      return (word >>> 0) / 4294967296;
    };
  }

  function bossBattle(forms, seed, recipes) {
    const random=seeded(seed), costumeRandom=seeded((Number(seed)>>>0)^0x64afd21b);
    const spotlightRandom=seeded((Number(seed)>>>0)^0xa9d840c7);
    const audio=soundFeed();
    const duration=90, turnDuration=1.34, finaleDuration=1.45, impactDuration=.28;
    const countDuration=1.2, closeDuration=.90, turnWarning=1.82, curseWarning=1.76;
    const needed = 2, totalNeeded = builders.length * needed;
    const tasks = [
      ['mine-run','mine-wards','mine-skeletons'],
      ['forge-anvil'],
      ['prison-ghost','prison-vault','prison-aegis'],
    ];
    const players = ['p1','p2'];
    let timeLeft=duration, elapsed=0, stage=0, rotation=0, phase='countdown';
    const visitLimit=()=>stage===1?17:11.5;
    let turn=null, spell=null, impact=null, closing=null, spellCount=0, endTime=0;
    let countdownLeft=countDuration, talk=null, talkSerial=0;
    let lastSpellAt = 0, nextSpellAt = 27;
    let visitTime = 0, visitUnits = 0;
    const sectors = builders.map((_,index)=>{
      const recorded = recipes?.[index];
      const chosen=Math.floor(random()*tasks[index].length);
      const mode = Number.isInteger(recorded)&&recorded>=0&&recorded<tasks[index].length
        ? recorded
        : chosen;
      const challenge = builders[index](mode,forms.slice(),random,needed,true,audio);
      const state = challenge.view().state;
      return {index,mode,challenge,state,visits:Number(index===stage),actors:actorTargets(index,state),sealed:false};
    });
    const spellAt = 1 + Math.floor(random()*3);

    const isCleared = sector => sector.state.complete >= needed;
    const totalDone = () => sectors.reduce((sum,sector)=>sum+sector.state.complete,0);

    function actorTargets(index,state) {
      if(index===2)return state.actors.map(({x,y,moving,action,motion,facing})=>({
        x:bounds((x-153)/654,0,1),y:bounds((y-218)/187,0,1),moving,action,motion,facing
      }));
      if(index===1)return state.actors.map(({x,y,moving,action,motion,facing})=>({
        x:.50+x*forgeLayout.boardScale/6.8,y:(forgeLayout.boardDepth+y*forgeLayout.boardScale-4.66)/2.05,moving,action,motion,facing
      }));
      const lane=bounds(Number(state.lane)||0,0,2);
      return [{x:.37+.09*(lane-1),y:.83},{x:.63+.09*(lane-1),y:.83}];
    }

    function placeActors(sector,dt,input) {
      const targets = actorTargets(sector.index,sector.state);
      const tools = sector.challenge.view().tools;
      sector.actors = targets.map((want,i)=>{
        const tool = tools?.[i];
        const windup = tool?.engaged ? .15+.5*tool.progress : 0;
        const action = Math.max(want.action||0,sector.state.pulse?.[i]??0,tool?.fired??0,windup,input[players[i]]?.held?.25:0);
        if(sector.index!==0)return {...want,action};
        const {x,y} = sector.actors[i];
        const shiftX = want.x-x, shiftY = want.y-y, distance = Math.hypot(shiftX,shiftY);
        const step = distance ? Math.min(1,2.4*dt/distance) : 0;
        return {x:x+shiftX*step,y:y+shiftY*step,moving:distance>.01,action};
      });
    }

    function turnDestination(){
      const neighbours=[-1,1].map(direction=>({direction,to:(stage+direction+3)%3}))
        .filter(({to})=>!isCleared(sectors[to]));
      if(!neighbours.length)return null;
      const fewest=Math.min(...neighbours.map(({to})=>sectors[to].visits));
      const choices=neighbours.filter(({to})=>sectors[to].visits===fewest);
      return {...choices[Math.floor(random()*choices.length)],from:stage};
    }

    function announce(kind,seconds,destination){
      talk={...destination,kind,step:0,serial:++talkSerial,start:elapsed,duration:seconds};
    }

    function announceTurn(seconds=turnWarning){
      const destination=turnDestination();
      if(!destination)return;
      announce('turn',seconds,destination);
    }

    function command(){
      talk={...talk,step:1,start:elapsed,duration:1.22};
    }

    function viewTalk(){
      if(!talk)return null;
      const {start,...line}=talk;
      const age=Math.max(0,elapsed-start);
      return {...line,age,progress:Math.min(1,age/line.duration),text:window.HellWitchDialogue?.line(line)};
    }

    function startTurn(){
      const {direction,from,to}=talk;
      command();
      turn={direction,from,to,progress:0};
      phase='turn';
    }

    function enterActive(){
      phase='active';
      visitTime=0;
      visitUnits=sectors[stage].state.complete;
      sectors[stage].challenge.releaseInputs();
    }

    function startClosing(){
      if(sectors.some(other=>other.index!==stage&&!isCleared(other))){
        const closeTime=spell?Math.max(closeDuration,window.HellDemoTransform3D.timeline.duration-spell.time):closeDuration;
        if(talk?.kind!=='turn'||talk.step!==0)announceTurn(closeTime);
        else talk.duration=Math.min(talk.duration,elapsed-talk.start+closeTime);
      }
      phase='closing';
      closing={stage,progress:0};
    }

    function startSpell(){
      command();
      spell=window.HellDemoCampaign.createSpell(stage,forms,costumeRandom,null,spotlightRandom);
      talk.form=spell.result;
      talk.player=spell.player;
      const chargeStart=Math.max(0,(window.HellDemoTransform3D.timeline.cast??1.04)-.32);
      window.HellDemoCampaign.seekSpell(spell,chargeStart);
      spell.actors=sectors[stage].actors.map(actor=>({...actor}));
      visitUnits=sectors[stage].state.complete;
      visitTime=Math.min(visitTime,visitLimit()-4.5);
      spellCount++;
      lastSpellAt=duration-timeLeft;
      nextSpellAt=lastSpellAt+18+random()*5;
    }

    function spellReady(done){
      if(spellCount>=3||isCleared(sectors[stage])||timeLeft<=curseWarning+window.HellDemoTransform3D.timeline.duration)return false;
      const activeTime=duration-timeLeft;
      if(!spellCount)return done>=spellAt||activeTime>=nextSpellAt;
      const finalSealReady=spellCount===1&&done===totalNeeded-1&&activeTime-lastSpellAt>=14;
      return finalSealReady||activeTime>=nextSpellAt;
    }

    function advanceSpell(wall){
      if(!spell)return;
      const {bind,duration:spellDuration}=window.HellDemoTransform3D.timeline;
      const before=spell.time, next=Math.min(spellDuration,before+wall);
      window.HellDemoCampaign.seekSpell(spell,next);
      spell.actors=sectors[stage].actors.map(actor=>({...actor}));
      if(before<bind&&next>=bind){
        forms[spell.player]={...spell.result,level:forms[spell.player].level??0};
        for(const sector of sectors)sector.challenge.setForms(forms);
      }
      if(next>=spellDuration)spell=null;
    }

    function view(result) {
      const terminal=result==='win'||result==='lose'||phase==='won'||phase==='lost';
      return {
        forms:forms.slice(),sfxEvents:audio.events,elapsed,timeLeft,stage,active:stage,totalDone:totalDone(),totalNeeded,
        phase:result==='win'?'won':result==='lose'?'lost':phase,
        rotation:rotation+(turn?turn.direction*turn.progress:0),turn:turn&&{...turn},
        spell:terminal?null:spell&&{...spell},witchTalk:terminal?null:viewTalk(),visitTime,visitLimit:visitLimit(),waiting:[false,false],
        holdingSeal:phase==='active'&&isCleared(sectors[stage]),
        countdown:phase==='countdown'?Math.max(1,Math.ceil(3*countdownLeft/countDuration-1e-8)):null,
        countdownProgress:phase==='countdown'?1-countdownLeft/countDuration:0,
        closing:closing&&{...closing},
        impact:impact&&elapsed-impact.at<impactDuration?{...impact,fade:1-(elapsed-impact.at)/impactDuration}:null,
        endTime:result==='win'?finaleDuration:endTime,finaleDuration,
        result:result??(phase==='won'?'win':phase==='lost'?'lose':undefined),
        sectors:sectors.map(sector=>{
          const frame=sector.challenge.view(), prison=sector.index===2;
          return {...frame,stage:sector.index,name:rooms[sector.index],
            taskId:tasks[sector.index][frame.mode],rule:prison?frame.mission.rule:sector.challenge.rule,
            complete:sector.state.complete,cleared:isCleared(sector),progress:sector.challenge.progress(),
            visits:sector.visits,sealed:sector.sealed,
            actors:sector.actors.map(actor=>phase==='active'&&stage===sector.index?actor:{...actor,moving:false,action:0}),
          };
        }),
      };
    }

    return {
      name:'마녀의 회전 결계',
      verb:'정면의 판마다 두 번 성공하세요. 판이 돌아도 바로 움직이고, 변신하면 새 도구로 이어가요.',
      duration,
      get sword(){return sectors[stage].challenge.briefRoles[0];},
      get wand(){return sectors[stage].challenge.briefRoles[1];},
      cues(){
        if(phase!=='active')return ['',''];
        return sectors[stage].challenge.cues();
      },
      progress:()=>totalDone()/totalNeeded,
      view,
      tick(dt,input={},wallElapsed=dt){
        audio.begin();
        if(phase==='won')return 'win';
        if(phase==='lost')return 'lose';
        const wall=Math.max(0,wallElapsed);
        elapsed+=wall;
        if(talk?.step===1&&elapsed-talk.start>=talk.duration)talk=null;

        if(phase==='finishing'){
          endTime=Math.min(finaleDuration,endTime+wall);
          if(endTime<finaleDuration)return;
          phase='won';
          return 'win';
        }
        if(phase==='turn'){
          turn.progress=Math.min(1,turn.progress+wall/turnDuration);
          if(turn.progress<1)return;
          stage=turn.to;
          rotation+=turn.direction;
          turn=null;
          sectors[stage].visits++;
          phase='countdown';
          countdownLeft=countDuration;
          return;
        }
        if(phase==='countdown'){
          countdownLeft=Math.max(0,countdownLeft-wall);
          if(countdownLeft<=0)enterActive();
          return;
        }
        if(phase==='closing'){
          advanceSpell(wall);
          closing.progress=Math.min(1,closing.progress+wall/closeDuration);
          if(closing.progress<1||spell)return;
          sectors[closing.stage].sealed=true;
          closing=null;
          if(totalDone()===totalNeeded)phase='finishing';
          else startTurn();
          return;
        }

        const sector=sectors[stage];
        const earned=isCleared(sector);
        const step=Math.max(0,earned?dt:Math.min(dt,timeLeft));
        if(!earned){
          timeLeft=Math.max(0,timeLeft-wall);
          visitTime+=wall;
        }

        // Keep natural results earned while a warning or a spell is visible.
        // The challenges accept the old form's inputs through the binding tick.
        const completed=sector.state.complete;
        if(earned&&sector.index!==1)sector.state.elapsed+=step;
        else sector.challenge.tick(step,input);
        placeActors(sector,step,input);
        if(sector.state.complete>completed){
          const {tools}=sector.challenge.view();
          impact={stage,at:elapsed,tools,actors:sector.actors.map(actor=>({...actor}))};
        }

        advanceSpell(wall);

        if(timeLeft===0&&totalDone()<totalNeeded){
          phase='lost';
          talk=null;
          spell=null;
          return 'lose';
        }
        if(spell){
          if(isCleared(sector)&&spell.time>=window.HellDemoTransform3D.timeline.bind)startClosing();
          return;
        }
        if(talk?.kind==='curse'&&talk.step===0){
          if(elapsed-talk.start>=talk.duration)startSpell();
          return;
        }
        if(isCleared(sector)){
          startClosing();
          return;
        }
        if(talk?.kind==='turn'&&talk.step===0){
          if(elapsed-talk.start>=talk.duration)startTurn();
          return;
        }
        const canTurn=sectors.some(other=>other!==sector&&!isCleared(other));
        const dueForTurn=canTurn&&visitTime>=visitLimit()-turnWarning;
        if(spellReady(totalDone())&&(!spellCount||!dueForTurn))announce('curse',curseWarning);
        else if(dueForTurn||canTurn&&sector.state.complete>visitUnits)announceTurn();
      },
      draw(ctx, result) {
        return window.HellDemoWitch3D.draw(ctx,view(result));
      }
    };
  }

  function create(stage, incoming, seed, playedModes, cartPractice) {
    const forms = weapons.map((weapon,i)=>{
      const item=incoming?.[i]??weapon,form=typeof item==='string'?{id:item}:{id:weapon.id,...item};
      return {...form,name:window.HellFormTools.nameOf(form)};
    });
    if(stage===0){
      const cart=window.HellRunawayCart.create(forms,seed,cartPractice);
      cart.useCartGestures();
      return cart;
    }
    const random = seeded(seed);
    if (stage===3) return bossBattle(forms,seed,playedModes);
    const mode = 0;
    const challenge = builders[stage](mode,forms,random,requirements[stage],false);
    return {
      ...challenge,
      name: rooms[stage] + ' · ' + challenge.rule,
      get briefRoles(){return challenge.briefRoles;},
      get sword(){return challenge.briefRoles[0];},get wand(){return challenge.briefRoles[1];},
      draw(ctx, result, transform, {upgrade}={}) {
        const view = challenge.view();
        if (stage < 2) {
          window.HellDemoMineForge3D.draw(ctx, stage, {...view, forms, transform, upgrade, result});
        } else {
          window.HellDemoPrison3D.draw(ctx,{...view,forms,transform,upgrade,result});
        }
      }
    };
  }

  window.HellDemoB = {create,forgeLayout,forgePath};
})();
