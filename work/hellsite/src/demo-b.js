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

  const moveKeys = ['WASD','방향키'], actionKeys = ['SPACE','ENTER'];
  const forgeLayout = Object.freeze({
    handles:[[-3.25,0],[3.25,0]], handleReach:.62, centerRadius:1.46, plateRadius:1.24,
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
  const anvilMargin=.14;
  const aroundAnvil=(x,y,dx,dy)=>Math.sign(x*dy-y*dx)||1;

  function anvilEntry(x,y,dx,dy,radius){
    const inward=x*dx+y*dy;
    if(inward>=0)return null;
    const distance=dx*dx+dy*dy, cross=x*dy-y*dx;
    const disc=radius*radius*distance-cross*cross;
    if(disc<=0)return null;
    const entry=(-inward-Math.sqrt(disc))/distance;
    return entry<1?Math.max(0,entry):null;
  }

  function forgePath(from,to,side=0){
    const radius=forgeLayout.centerRadius, [x,y]=from, dx=to[0]-x,dy=to[1]-y;
    if(anvilEntry(x,y,dx,dy,radius+anvilMargin)===null)return [from,to];
    const start=Math.atan2(y,x), end=Math.atan2(to[1],to[0]), gap=Math.atan2(Math.sin(end-start),Math.cos(end-start));
    side||=aroundAnvil(x,y,dx,dy);
    const sweep=gap*side<0?gap+side*2*Math.PI:gap;
    const angleStep=.35, orbit=radius+.50;
    const count=Math.max(1,Math.ceil(Math.abs(sweep)/angleStep));
    return [from,...Array.from({length:count},(_,i)=>pointAt(start+sweep*(i+1)/count,orbit)),to];
  }

  function buildForge(mode, forms, random, needed, boss, audio) {
    const mission={rule:'펄펄 대장간',description:'양쪽 손잡이를 같은 방향으로 돌리고 표식에서 함께 놓아요. 맞춰진 내 색 원에서 각자 두드려 검을 빚어요.'};
    const {handles,handleReach,centerRadius,edge,swingTime,service}=forgeLayout;
    const duration=60, heatGrace=1.8;
    const tolerance=boss?.27:.25, turnSpeed=boss?1:.88, brakeRate=4.2;
    const state={phase:'turn',angle:0,spin:0,turn:[0,0],complete:0,elapsed:0,flash:0,
      actors:handles.map(actor),swings:[null,null],swing:null};
    let levels=forms.map(strength), ids=forms.map(family);
    const modeFor=id=>({hammer:'beat',key:'beat',barrel:'roll',bucket:'pour'}[id]??(gesture(id)==='tap'?'mash':gesture(id)));
    const fresh=()=>({pressed:false,at:null,charge:0,hitAt:-Infinity,next:0});
    const spots=[17,50,130,163,197,230,310,343].map(a=>a*Math.PI/180);
    const reach=i=>.57+levels[i]*.027+({rope:.68,pickaxe:.10,barrel:.29,wand:.21}[ids[i]]??0);
    const inRange=(i,[x,y],r)=>Math.hypot(state.actors[i].x-x,state.actors[i].y-y)<=r;
    const beat=()=>state.elapsed/.92%1, beatReady=()=>beat()<.38;
    const choose=list=>list[Math.floor(random()*list.length)];
    const combo={kind:'sync',pulse:0}, reserve=[0,0];
    const firstJob=Number(random()<.5);
    const jobs=service.map((job,i)=>({...job,batch:i===firstJob?1:2,at:Infinity,active:false,served:0,pulse:0}));
    const wrap=angle=>Math.atan2(Math.sin(angle),Math.cos(angle));
    let marks=[],stations,tools,progress,goal,recovering;
    const gap=()=>wrap(goal-state.angle);
    const stopGap=()=>gap()-state.spin*Math.abs(state.spin)/(2*brakeRate);
    const wheelsNear=()=>atPads(state.actors,handles,handleReach);

    function newStock(){
      const previous=marks;
      const first=choose(spots.filter(a=>a!==previous[0]));
      marks=[first,choose(spots.filter(a=>a!==previous[1]&&Math.cos(a-first)<.70))];
      stations=marks.map(a=>pointAt(a,2.28));
      goal=wrap(state.angle+(random()<.5?-1:1)*((boss?1.32:2.30)+random()*.40));
      recovering=false;
      progress=reserve.splice(0,2,0,0);
      tools=[fresh(),fresh()];
      Object.assign(state,{phase:'turn',spin:0,turn:[0,0]});
      jobs.forEach(job=>{job.active=false;job.at=Infinity;});
    }
    newStock();

    const overdue=job=>job.active&&state.elapsed-job.at>=heatGrace;
    const servicing=i=>jobs[i].active&&inRange(i,jobs[i].pad,jobs[i].reach);

    function turn(dt,inputs){
      const [left,right]=state.turn, drive=left===right?left:0;
      const before=gap(), returning=recovering&&drive*before>0;
      const wanted=drive*(returning?.64:turnSpeed);
      const rate=drive&&drive*state.spin>=0?3.1:brakeRate;
      const next=state.spin+bounds(wanted-state.spin,-rate*dt,rate*dt);
      const step=(state.spin+next)*dt*.5;
      const crosses=step*before>0&&Math.abs(step)>=Math.abs(before);
      const caught=returning&&crosses||recovering&&!before&&!state.spin;
      state.angle=caught?goal:wrap(state.angle+step);
      state.spin=caught?0:next;
      recovering||=crosses;
      if(state.spin||Math.abs(gap())>tolerance||inputs.some(input=>input.x||input.y)||!wheelsNear().every(Boolean))return;
      state.phase='strike';
      jobs.forEach(job=>{if(job.batch===state.complete)job.at=state.elapsed+1.10+random()*.65;});
      audio.emit('forgeClang');
    }

    function view(){
      const playing=state.complete<needed&&!state.flash;
      const turning=state.phase==='turn', brake=Math.abs(stopGap())<=tolerance;
      const direction=Math.sign(stopGap()), wheels=wheelsNear();
      const conflict=state.turn[0]&&state.turn[1]&&state.turn[0]!==state.turn[1];
      const tasks=jobs.map(job=>job.active?job:null);
      const pads=turning?handles:stations.map((pad,i)=>tasks[i]?.pad??pad);
      const near=turning?wheels:pads.map((pad,i)=>inRange(i,pad,tasks[i]?.reach??reach(i)));
      const contexts=[null,null], toolRequests=[null,null];
      const prompts=near.map((on,i)=>{
        if(!playing)return null;
        if(turning){
          if(!on)return {player:i,key:moveKeys[i],label:'내 색 손잡이로'};
          const key=i?(direction<0?'←':'→'):(direction<0?'A':'D');
          if(brake)return {player:i,key:i?'←/→ 놓기':'A/D 놓기',label:'표식 도착 · 함께 놓기',ready:true};
          return {player:i,key,label:conflict?'서로 반대예요 · 방향 맞추기':recovering?'표식 쪽으로 천천히 되돌리기':'둘이 같은 방향으로 돌리기',ready:true};
        }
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
        work:{stations,marks,brake,direction,tolerance,conflict,recovering,
          plateMarks:marks.map(mark=>mark-gap()),reach:forms.map((_,i)=>reach(i)),jobs:jobs.map(job=>({...job,overdue:overdue(job)})),
          simultaneous:true,progress:progress.slice(),beat:beat(),beatReady:beatReady(),modes:ids.map(modeFor),
          charge:tools.map(t=>t.charge),
          shape:{drawn:state.complete/needed}}};
    }

    function assist(i,amount){
      if(progress[i]<.88)progress[i]=Math.min(.88,progress[i]+amount);
    }

    function give(i,amount){
      if(progress[i]<1)progress[i]=Math.min(1,progress[i]+amount);
      else if(progress[1-i]<.88)assist(1-i,amount*.53);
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
        job.active=false;job.served++;job.pulse=1;job.at=Infinity;
        assist(i,.29);
        assist(1-i,.19);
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
      t.next=clock+(kind==='mash'?.29:.40);
      const strong=kind==='beat'&&beatReady(), motion=kind==='roll'?'roll':kind==='pour'?'pour':id==='rope'?'whip':'strike';
      state.swing=state.swings[i]={player:i,motion,hit:true,age:swingTime};
      give(i,efficiency*(strong?.30:kind==='mash'?.115:.225)*(1+levels[i]*.065)*(focus&&i===0?1.5:1));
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
        const turning=state.phase==='turn', wheels=wheelsNear();
        state.turn=inputs.map((input,i)=>turning&&wheels[i]&&!input.y?Math.sign(input.x||0):0);
        inputs.forEach((input,i)=>{
          const a=state.actors[i], [x,y]=[a.x,a.y];
          const gripping=state.turn[i];
          walk(a,gripping?empty:input,dt*(4.85+levels[i]*.14),dt,[-4.55,4.55],[-edge,edge]);
          if(gripping){
            const [hx,hz]=handles[i];
            a.facing=[hx+(i?.72:-.72)-x,hz-y];a.motion='crank';
          }
          const dx=a.x-x,dy=a.y-y, hit=anvilEntry(x,y,dx,dy,centerRadius);
          if(hit!==null){
            a.anvilSide||=aroundAnvil(x,y,dx,dy);
            const angle=Math.atan2(y+dy*hit,x+dx*hit);
            const slide=(1-hit)*Math.hypot(dx,dy)/centerRadius;
            [a.x,a.y]=pointAt(angle+a.anvilSide*slide,centerRadius);
            a.facing=[a.x-x,a.y-y];
          }else if(a.anvilSide&&Math.hypot(a.x,a.y)>=centerRadius+anvilMargin)a.anvilSide=0;
        });
        if(state.flash){
          state.flash=Math.max(0,state.flash-dt);
          if(!state.flash)newStock();
          return;
        }
        if(turning){turn(dt,inputs);return;}
        const clock=state.elapsed;
        jobs.forEach(job=>{job.active=clock>=job.at;});
        const efficiency=jobs.some(overdue)?.76:1;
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
        if(progress.every(p=>p===1)){
          jobs.forEach(job=>{job.active=false;job.at=Infinity;});
          state.complete++;state.flash=.46;
          return state.complete===needed&&boss?'win':undefined;
        }
      }
    };
  }

  function buildPrison(mode,forms,random,needed,boss,audio){
    const duration=60, rule='간수 야바위 · 룬 사다리 · 쇠사슬 길';
    const verb='간수 교대를 따라가고, 안개 힌트로 룬을 짝짓고, 문 앞 두 색 길을 걸어요.';
    const [shuffleSeed,hiddenCount,firstRow,leftPattern,rightPattern]=Array.from({length:5},()=>random());
    const shuffleRandom=seeded(Math.floor(shuffleSeed*0x100000000));
    const pickGhost=list=>list[Math.floor(shuffleRandom()*list.length)];
    const rows=[294,334,374], signs=[['1','2','3'],['A','B','C']];
    const plates=[181,779].map(x=>rows.map(y=>[x,y]));
    const mist={left:386,right:574,first:Number(firstRow>=.5),count:(boss?1:2)+Number(hiddenCount>=.5)};
    const sideRungs=(positions,pattern)=>{
      const code=Math.floor(pattern*8);
      return positions.slice(0,boss?1:1+(code>>2)).map((x,i)=>({x,row:(code>>i)&1}));
    };
    const left=sideRungs([296,344],leftPattern), right=sideRungs([616,664],rightPattern);
    const rungs=[...left,...right];
    const crossings=[...left,...Array.from({length:mist.count},(_,i)=>({row:mist.first^(i%2)})),...right];
    const links=[0,1,2].map(row=>{
      for(const rung of crossings)if(row===rung.row||row===rung.row+1)row=2*rung.row+1-row;
      return row;
    });
    const seal={armed:[null,null],pairs:[],goal:boss?2:3,retryAt:0};
    const route=boss?[[448,222],[448,282],[370,282],[370,369],[283,369]]:
      [[448,222],[448,282],[370,282],[370,351],[298,351],[298,397],[225,397]];
    const trails=[false,true].map(mirror=>({points:route.map(([x,y])=>[mirror?960-x:x,y]),next:0,off:false}));
    const ghostCount=boss?4:5;
    const ghosts=Array.from({length:ghostCount},(_,id)=>({id,x:248+id*464/(ghostCount-1),y:252,lit:false}));
    const keeper=ghosts[Math.floor(random()*ghostCount)], watch=boss?.55:.78, swapTime=boss?.56:.63;
    const warden={phase:'reveal',age:0,round:0};
    let swap=null, swapsLeft=0;
    const state={complete:0,elapsed:0,timeLeft:duration,lost:false,keys:[],ghosts,trails,seal,warden,
      opening:null,feedback:[null,null],strikes:[null,null],
      actors:[actor([250,374],0),actor([710,374],1)]};
    const used=[false,false], clear=id=>state.keys.some(key=>key.id===id);
    const depthScale=1.75, pathRadius=23, turnRadius=54;
    const distance=(a,x,y)=>Math.hypot(a.x-x,(a.y-y)*depthScale);
    const reach=i=>52+strength(forms[i])*2+({rope:15,pickaxe:8,crystal:8,wand:8,lantern:8}[family(forms[i])]??0);
    const done=()=>state.opening!==null;
    const runeLocked=()=>state.elapsed<seal.retryAt;
    const matched=(i,id)=>seal.pairs.some(pair=>pair[i]===id);
    const phase=next=>{warden.phase=next;warden.age=0;};
    const ghostCue=()=>({
      reveal:'2P · 간수 밝히기',catch:'1P · 빛난 간수 포획',
      watch:'금빛 간수를 기억해요',shuffle:'간수 교대 중 · 눈으로 따라가요',
      guess:'2P · 진짜 간수 선택',done:'간수 ✓'
    })[warden.phase];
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
      const a=state.actors[i];
      let best=null;
      const offer=(kind,x,y,id,label,radius)=>{
        const gap=distance(a,x,y);
        if(gap<=radius&&(!best||gap<best.gap))best={kind,point:[x,y],id,label,gap};
      };
      if(i&&(warden.phase==='reveal'||warden.phase==='guess')||!i&&warden.phase==='catch'){
        for(const g of i?ghosts:[keeper])offer('warden',g.x,g.y,g.id,ghostCue().slice(5),reach(i));
      }
      if(!clear('seal')&&!runeLocked())
        plates[i].forEach(([x,y],id)=>{
          if(!matched(i,id)&&seal.armed[i]!==id)offer('seal',x,y,id,signs[i][id]+' 룬 누르기',34);
        });
      return best;
    }
    function view(){
      const selected=state.actors.map((_,i)=>target(i));
      const toolRequests=selected.map((t,i)=>t&&!used[i]&&!done()&&!state.lost?gesture(forms[i]):null);
      const prompts=selected.map((t,player)=>{
        if(done()||state.lost)return null;
        if(toolRequests[player])return {player,key:actionKeys[player],label:t.label,ready:true};
        if(t&&used[player])return {player,key:actionKeys[player],label:'키를 놓고 다시 사용'};
        const trail=trails[player], a=state.actors[player];
        const walking=trail.next>0&&trail.next<trail.points.length&&distance(a,...trail.points[trail.next-1])<151;
        const label=runeLocked()&&plates[player].some(p=>distance(a,...p)<=34)?'룬 잠김 · 잠시 뒤 재시도':
          walking?(trail.off?'마지막 마디로 돌아가기':'내 색 선을 따라 걷기'):
          seal.armed[player]!==null?'룬 선택 완료 · 짝이 누를 차례':
          warden.phase==='catch'&&player===0?'금빛 간수에게 접근':
          warden.phase==='guess'&&player===1?'따라간 간수에게 접근':
          [!clear('seal')?'바깥쪽 룬':null,trail.next<trail.points.length?'문 앞 내 색 길':null,
            warden.phase!=='done'?'위쪽 간수':null].filter(Boolean).join(' · ')||'짝을 도와주세요';
        return {player,key:moveKeys[player],label};
      });
      return {mode,state,needed,mission:{rule,tip:verb},ghostCue:ghostCue(),signs,plates,rungs,mist,selected,prompts,toolRequests};
    }
    function startSwap(first){
      const p=first?keeper:pickGhost(ghosts);
      const q=pickGhost(ghosts.filter(g=>g!==p&&(!swap||!swap.pair.includes(p)||!swap.pair.includes(g))));
      swap={pair:[p,q],from:[[p.x,p.y],[q.x,q.y]]};
    }
    function shuffle(dt){
      if(warden.phase!=='watch'&&warden.phase!=='shuffle')return;
      warden.age+=dt;
      if(warden.phase==='watch'){
        if(warden.age<watch)return;
        keeper.lit=false;
        phase('shuffle');
        swapsLeft=boss?2:4;
        startSwap(true);
      }else{
        const t=Math.min(1,warden.age/swapTime), arc=19*Math.sin(Math.PI*t);
        swap.pair.forEach((g,i)=>{
          const [x,y]=swap.from[i], [tx,ty]=swap.from[1-i];
          g.x=x+(tx-x)*t;g.y=y+(ty-y)*t+(i?arc:-arc);
        });
        if(t===1){
          if(--swapsLeft===0){phase('guess');swap=null;}
          else{warden.age=0;startSwap(false);}
        }
      }
    }
    function use(i,{kind,id,point}){
      audio.tool(forms[i]);
      state.strikes[i]={point,at:state.elapsed};
      if(kind==='warden'){
        audio.emit('ghostTag');
        if(warden.phase==='reveal'){keeper.lit=true;phase('catch');}
        else if(warden.phase==='guess'&&ghosts[id]===keeper){
          phase('done');award(kind,point);
        }else{
          if(i)notice(i,'가짜! 진짜를 보고 다시 따라가요',point,false);
          warden.round++;
          keeper.lit=true;phase('watch');
        }
        return;
      }
      seal.armed[i]=id;
      audio.emit('soulLatch');
      const [left,right]=seal.armed;
      if(left===null||right===null)return;
      seal.armed.fill(null);
      if(links[left]!==right){
        seal.retryAt=state.elapsed+(boss?.75:1.35);
        plates.forEach((bank,j)=>notice(j,'짝 불일치 · 룬 잠김',bank[j?right:left],false));
        return;
      }
      seal.pairs.push([left,right]);
      audio.emit('pinLock');
      if(seal.pairs.length===seal.goal)award(kind,point);
      else plates.forEach((bank,j)=>notice(j,'룬 연결!',bank[j?right:left]));
    }
    function followPaths(){
      if(clear('chain'))return;
      trails.forEach((trail,i)=>{
        const {points,next,off}=trail, a=state.actors[i];
        if(next===points.length)return;
        const goal=points[next], anchor=points[Math.max(0,next-1)];
        if(off){
          if(distance(a,...anchor)<=pathRadius)trail.off=false;
          return;
        }
        if(distance(a,...goal)<=pathRadius){
          trail.next++;
          audio.emit('soulLatch');
          return;
        }
        if(!next)return;
        const [x,y]=goal,[px,py]=anchor;
        const nearest=x===px?[x,bounds(a.y,Math.min(y,py),Math.max(y,py))]:
          [bounds(a.x,Math.min(x,px),Math.max(x,px)),y];
        const turning=next>1&&distance(a,...anchor)<=turnRadius;
        if(!turning&&distance(a,...nearest)>pathRadius)trail.off=true;
      });
      if(trails.every(t=>t.next===t.points.length))award('chain',trails[1].points.at(-1));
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
        if(!done()){
          inputs.forEach((input,i)=>{
            const x=input.x||0, y=input.y||0, norm=Math.max(1,Math.hypot(x,y));
            walk(state.actors[i],{...input,x:x/norm,y:y/(norm*depthScale)},
              dt*((boss?263:224)+strength(forms[i])*8),dt,[153,807],[218,405]);
          });
          followPaths();
          shuffle(dt);
        }
        if(done()&&boss)return 'win';
        if(!done()&&!boss&&!state.timeLeft){state.lost=true;return 'lose';}
      }
    };
  }

  function buildMineTrial(mode,forms,random,needed,boss,audio){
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
        else sector.challenge.tick(step,input,sector.index===0?wall:step);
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

  function create(stage, incoming, seed, playedModes) {
    const forms = weapons.map((weapon,i)=>{
      const item=incoming?.[i]??weapon,form=typeof item==='string'?{id:item}:{id:weapon.id,...item};
      return {...form,name:window.HellFormTools.nameOf(form)};
    });
    if(stage===0)return window.HellRunawayCart.create(forms,seed);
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
