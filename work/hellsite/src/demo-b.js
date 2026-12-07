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
    handleReach:.62, centerRadius:1.46, plateRadius:1.24,
    edge:2.96, boardScale:.55, boardDepth:5.24, swingTime:.18,
    bench:{z:-3.65,width:2.57,depth:1.18}, plinth:{x:-5.13,z:-2.29,width:.91,depth:.82}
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
    const mission={rule:'펄펄 대장간',description:'매번 새 손잡이로 가서 함께 돌리고 표식에서 놓아요. 내 색 원에서 타격하고 원이 옮겨지면 따라가요.'};
    const {handleReach,centerRadius,edge,swingTime}=forgeLayout;
    const duration=60, shiftAt=.50, power=boss?1.32:1.12;
    const tolerance=boss?.27:.25, turnSpeed=boss?1:.88, brakeRate=4.2;
    const state={phase:'turn',angle:0,spin:0,turn:[0,0],complete:0,elapsed:0,flash:0,
      actors:[],swings:[null,null],swing:null};
    let levels=forms.map(strength), ids=forms.map(family);
    const modeFor=id=>({hammer:'beat',key:'beat',barrel:'roll',bucket:'rim'}[id]??(gesture(id)==='tap'?'mash':gesture(id)));
    const fresh=()=>({pressed:false,at:false,settle:0,charge:0,hitAt:-Infinity,next:0});
    const bothSides=sites=>[-1,1].map(side=>sites.map(([x,y])=>[side*x,y]));
    const spots=bothSides([[2.42,-1.62],[2.57,-1.57],[2.43,1.57],[2.55,1.53]]);
    const handleSites=bothSides([[.68,-2.56],[.70,2.55],[3.91,-.02],[4.15,.18]]);
    const unusedHandles=handleSites.map(list=>list.slice());
    const reach=i=>.57+levels[i]*.027+({rope:.68,pickaxe:.10,barrel:.29,wand:.21}[ids[i]]??0);
    const inRange=(i,[x,y],r)=>Math.hypot(state.actors[i].x-x,state.actors[i].y-y)<=r;
    const beat=()=>state.elapsed/.92%1, beatReady=()=>beat()<.38;
    const choose=list=>list[Math.floor(random()*list.length)];
    const combo={kind:'sync',pulse:0};
    const wrap=angle=>Math.atan2(Math.sin(angle),Math.cos(angle));
    const angleAt=([x,y])=>Math.atan2(y,x);
    let marks,handles,openingStations,stations,shifted,tools,progress,goal,recovering;
    const gap=()=>wrap(goal-state.angle);
    const stopGap=()=>gap()-state.spin*Math.abs(state.spin)/(2*brakeRate);
    const wheelsNear=()=>atPads(state.actors,handles,handleReach);
    const onRing=i=>inRange(i,stations[i],reach(i));
    const canAssist=i=>shifted[i]&&progress[i]<.88&&onRing(i);

    function newStock(){
      handles=unusedHandles.map((pool,i)=>{
        if(!pool.length)pool.push(...handleSites[i]);
        const handle=choose(pool.filter(p=>p!==handles?.[i]));
        pool.splice(pool.indexOf(handle),1);
        return handle;
      });
      stations=spots.map((list,i)=>choose(list.filter(p=>p!==stations?.[i]&&p!==openingStations?.[i])));
      openingStations=stations;
      marks=stations.map(angleAt);
      goal=wrap(state.angle+(random()<.5?-1:1)*((boss?1.32:2.30)+random()*.40));
      recovering=false;
      progress=[0,0];
      shifted=[false,false];
      tools=[fresh(),fresh()];
      Object.assign(state,{phase:'turn',spin:0,turn:[0,0]});
    }
    newStock();
    state.actors=handles.map(actor);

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
      audio.emit('forgeClang');
    }

    function view(){
      const playing=state.complete<needed&&!state.flash;
      const turning=state.phase==='turn', brake=Math.abs(stopGap())<=tolerance;
      const direction=Math.sign(stopGap());
      const conflict=state.turn[0]&&state.turn[1]&&state.turn[0]!==state.turn[1];
      const pads=turning?handles:stations;
      const near=turning?wheelsNear():stations.map((_,i)=>onRing(i));
      const contexts=[null,null], toolRequests=[null,null];
      const prompts=near.map((on,i)=>{
        if(!playing)return null;
        if(turning){
          if(!on)return {player:i,key:moveKeys[i],label:'내 색 손잡이로'};
          const key=i?(direction<0?'←':'→'):(direction<0?'A':'D');
          if(brake)return {player:i,key:i?'←/→ 놓기':'A/D 놓기',label:'표식 도착 · 함께 놓기',ready:true};
          return {player:i,key,label:conflict?'서로 반대예요 · 방향 맞추기':recovering?'표식 쪽으로 천천히 되돌리기':'둘이 같은 방향으로 돌리기',ready:true};
        }
        const helping=progress[i]===1;
        if(helping&&!canAssist(1-i))return {player:i,label:'짝 타격 대기'};
        if(!on)return {player:i,key:moveKeys[i],label:shifted[i]?'옮겨진 내 색 원으로':'내 색 타격 원으로'};
        contexts[i]=helping?null:'forgeHit';
        toolRequests[i]=gesture(forms[i]);
        return {player:i,key:actionKeys[i],label:helping?'짝 단조 돕기':'단조하기',ready:true};
      });
      return {mode,state,needed,mission,pads,near,contexts,toolRequests,prompts,prompt:prompts.find(p=>p?.ready),
        combo:{...combo},
        work:{handles,stations,strikeMarks:stations.map(angleAt),marks,brake,direction,tolerance,conflict,recovering,
          plateMarks:marks.map(mark=>mark-gap()),reach:forms.map((_,i)=>reach(i)),settle:tools.map(t=>t.settle),
          simultaneous:true,progress:progress.slice(),beat:beat(),beatReady:beatReady(),modes:ids.map(modeFor),
          charge:tools.map(t=>t.charge),
          shape:{drawn:state.complete/needed}}};
    }

    function give(i,amount){
      if(progress[i]<1)progress[i]=Math.min(1,progress[i]+amount);
      else if(canAssist(1-i))progress[1-i]=Math.min(.88,progress[1-i]+amount*.53);
    }

    function face(i,[x,y]){
      const a=state.actors[i];
      a.facing=[x-a.x,y-a.y];
    }

    function work(i,input,dt,focus){
      const t=tools[i], id=ids[i], kind=modeFor(id), inputKind=gesture(id);
      const clock=state.elapsed, at=onRing(i), atBefore=t.at, wasHeld=t.pressed;
      t.at=at;
      t.settle=at?(atBefore?Math.max(0,t.settle-3.5*dt):1):0;
      t.pressed=!!input.held;
      t.charge=input.toolCharge;
      const tap=input.toolAction||inputKind==='tap'&&input.held&&(!wasHeld||at!==atBefore);
      const a=state.actors[i];
      if(!at){
        t.hitAt=-Infinity;
        if(input.action&&clock>=t.next&&!a.moving){
          state.swings[i]={player:i,motion:'strike',hit:false,age:swingTime};
          t.next=clock+.18;
          audio.emit('forgeMiss');
        }
        return false;
      }
      if(progress[i]===1&&!canAssist(1-i))return false;
      const mark=angleAt(stations[i]);
      if(input.held||tap)face(i,pointAt(mark,.65));
      if(input.held&&inputKind!=='tap')a.motion=id==='shield'?'guard':'charge';
      if(!tap)return false;
      if(inputKind==='hold'){
        if(!wasHeld||at!==atBefore){
          audio.tool(forms[i]);
          if(id==='lantern')audio.emit('lanternBeam');
        }
        give(i,power*dt*(.23+levels[i]*.018));
        return true;
      }
      if(clock<t.next)return false;
      t.next=clock+(kind==='mash'?.29:.40);
      const strong=kind==='beat'&&beatReady(), motion=kind==='roll'?'roll':id==='rope'?'whip':'strike';
      state.swing=state.swings[i]={player:i,motion,mark,hit:true,age:swingTime};
      give(i,power*(strong?.30:kind==='mash'?.115:.225)*(1+levels[i]*.065)*(focus&&i===0?1.5:1));
      audio.tool(forms[i]);
      audio.emit(strong?'rhythmHit':id==='pickaxe'?'rockBreak':'forgeClang');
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
        const focus=ids[1]==='lantern'&&p2.held&&onRing(1);
        const worked=inputs.map((p,i)=>work(i,p,dt,focus));
        const channels=ids.map(id=>gesture(id)==='hold');
        worked.forEach((hit,i)=>{if(hit)tools[i].hitAt=clock;});
        if(worked.some(Boolean)&&tools.every(t=>clock-t.hitAt<=.22)){
          const bonus=power*(channels.every(Boolean)?dt*.095:.032);
          for(let i=0;i<2;i++){give(i,bonus);if(!channels[i])tools[i].hitAt=-Infinity;}
          if(!combo.pulse)audio.emit('coopCombo');
          combo.pulse=1;
        }
        shifted.forEach((moved,i)=>{
          if(moved||progress[i]<shiftAt)return;
          const next=choose(spots[i].filter(([,y])=>y*stations[i][1]<0));
          stations=stations.map((p,j)=>j===i?next:p);
          shifted[i]=true;
          Object.assign(tools[i],{at:false,settle:0,hitAt:-Infinity});
        });
        if(progress.every(p=>p===1)){
          state.complete++;state.flash=.46;
          return state.complete===needed&&boss?'win':undefined;
        }
      }
    };
  }

  function buildPrison(mode,forms,random,needed,boss,audio){
    const duration=60, rule='룬 사다리 → 쇠사슬 길 → 간수 야바위';
    const verb='이어진 룬을 누르고, 문 앞 색 선을 걸은 뒤, 떠도는 간수를 따라가요.';
    const steps=[{id:'seal',name:'룬 사다리'},{id:'chain',name:'쇠사슬 길'},{id:'warden',name:'간수 야바위'}];
    const [wanderSeed,...rungRolls]=Array.from({length:5},()=>random());
    const wander=seeded(Math.floor(wanderSeed*0x100000000));
    const ladder=seeded(Math.floor(rungRolls.at(-1)*0x100000000));
    const rows=boss?[254,311,368]:[232,269,306,343,380];
    const signs=['12345','ABCDE'].map(bank=>[...bank.slice(0,rows.length)]);
    const plates=[181,779].map(x=>rows.map(y=>[x,y]));
    const columns=boss?[303,421,539,657]:[269,322,374,427,480,533,586,638,691];
    const rungs=columns.map((x,i)=>({x,row:Math.floor((rungRolls[i]??ladder())*(rows.length-1))}));
    const links=rows.map((_,row)=>{
      for(const rung of rungs)if(row===rung.row||row===rung.row+1)row=2*rung.row+1-row;
      return row;
    });
    const seal={armed:[null,null],pairs:[],goal:boss?2:rows.length,retryAt:0};
    const route=boss?[[448,222],[448,282],[370,282],[370,369],[283,369]]:
      [[448,222],[448,282],[370,282],[370,351],[298,351],[298,397],[225,397]];
    const trails=[false,true].map(mirror=>({points:route.map(([x,y])=>[mirror?960-x:x,y]),next:0,off:false}));
    const ghostCount=boss?4:5;
    const keeperId=Math.floor(random()*ghostCount), watch=boss?.65:.85, mix=boss?1.48:2.45;
    const ghosts=[], destinations=[], warden={phase:'waiting',age:0,round:0};
    const state={complete:0,elapsed:0,timeLeft:duration,lost:false,keys:[],ghosts,trails,seal,warden,
      opening:null,feedback:[null,null],strikes:[null,null],
      actors:[actor([250,374],0),actor([710,374],1)]};
    const used=[false,false], current=()=>steps[state.keys.length]?.id;
    const depthScale=1.75, pathRadius=23, turnRadius=54;
    const distance=(a,x,y)=>Math.hypot(a.x-x,(a.y-y)*depthScale);
    const reach=i=>52+strength(forms[i])*2+({rope:15,pickaxe:8,crystal:8,wand:8,lantern:8}[family(forms[i])]??0);
    const done=()=>state.opening!==null;
    const runeLocked=()=>state.elapsed<seal.retryAt;
    const matched=(i,id)=>seal.pairs.some(pair=>pair[i]===id);
    const phase=next=>{warden.phase=next;warden.age=0;};
    const ghostCue=()=>({
      reveal:'2P · 밝히기',catch:'1P · 금빛 간수',
      watch:'금빛 간수 기억',shuffle:'눈으로 따라가기',
      guess:'2P · 간수 잡기'
    })[warden.phase];
    function notice(i,label,point,good=true){state.feedback[i]={label,point,good,at:state.elapsed};}
    function award(id,point){
      state.keys.push({id,point,at:state.elapsed});
      state.complete=Math.floor(state.keys.length*needed/3);
      audio.emit('coopCombo');
      if(current()==='warden'){
        for(let id=0;id<ghostCount;id++){
          ghosts.push({id,x:244+id*472/(ghostCount-1),y:257+(id%2)*39+wander()*16,lit:false});
          destinations.push(wanderPoint());
        }
        phase('reveal');
      }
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
      if(current()==='warden'&&(i?(warden.phase==='reveal'||warden.phase==='guess'):warden.phase==='catch')){
        for(const g of i?ghosts:[ghosts[keeperId]])offer('warden',g.x,g.y,g.id,ghostCue().slice(5),reach(i));
      }
      if(current()==='seal'&&!runeLocked())
        plates[i].forEach(([x,y],id)=>{
          if(!matched(i,id)&&seal.armed[i]!==id)offer('seal',x,y,id,signs[i][id]+' 룬 누르기',32);
        });
      return best;
    }
    function view(){
      const task=current(), active=steps[state.keys.length], next=steps[state.keys.length+1];
      const selected=state.actors.map((_,i)=>target(i));
      const toolRequests=selected.map((t,i)=>t&&!used[i]&&!done()&&!state.lost?gesture(forms[i]):null);
      const prompts=selected.map((t,player)=>{
        if(done()||state.lost)return null;
        if(toolRequests[player])return {player,key:actionKeys[player],label:t.label,ready:true};
        if(t&&used[player])return {player,key:actionKeys[player]+' 놓기',label:'키를 놓고 다시 사용'};
        const trail=trails[player];
        if(task==='warden'&&(['watch','shuffle'].includes(warden.phase)||(warden.phase==='catch')===!!player))
          return {player,label:ghostCue()};
        const label=task==='seal'?(runeLocked()?'룬 잠김 · 잠시 뒤 재시도':
          seal.armed[player]!==null?'룬 선택 완료 · 짝이 누를 차례':'사다리로 이어진 내 쪽 룬으로'):
          task==='chain'?(trail.next===trail.points.length?'내 길 완료 · 짝을 기다리기':
            !trail.next?'문 앞 내 색 출발점으로':trail.off?'마지막 마디로 돌아가기':'내 색 선을 따라 걷기'):
          warden.phase==='catch'?'금빛 간수에게 접근':warden.phase==='guess'?'따라간 간수에게 접근':'아무 간수에게 접근';
        return {player,key:moveKeys[player],label};
      });
      const detail=task==='seal'?`${seal.pairs.length}/${seal.goal}`:
        task==='chain'?`${trails.filter(t=>t.next===t.points.length).length}/2`:ghostCue();
      return {mode,state,needed,mission:{rule,tip:verb,active,next,detail},signs,plates,rungs,selected,prompts,toolRequests};
    }
    function wanderPoint(){
      return [214+wander()*532,237+wander()*146];
    }
    function wanderGhosts(dt){
      const speed=warden.phase==='shuffle'?113:67;
      for(const g of ghosts){
        const [tx,ty]=destinations[g.id], gap=distance(g,tx,ty);
        const step=(speed+g.id*4)*dt;
        if(gap<=step){destinations[g.id]=wanderPoint();continue;}
        const x=g.x+(tx-g.x)*step/gap, y=g.y+(ty-g.y)*step/gap;
        if(ghosts.some(other=>other!==g&&distance(other,x,y)<64&&distance(other,x,y)<distance(other,g.x,g.y))){
          destinations[g.id]=wanderPoint();
          continue;
        }
        g.x=x;g.y=y;
      }
      warden.age+=dt;
      if(warden.phase==='watch'&&warden.age>=watch){
        ghosts[keeperId].lit=false;
        phase('shuffle');
      }else if(warden.phase==='shuffle'&&warden.age>=mix)phase('guess');
    }
    function use(i,{kind,id,point}){
      audio.tool(forms[i]);
      state.strikes[i]={point,at:state.elapsed};
      if(kind==='warden'){
        const keeper=ghosts[keeperId];
        audio.emit('ghostTag');
        if(warden.phase==='reveal'){keeper.lit=true;phase('catch');}
        else if(warden.phase==='guess'&&id===keeperId){
          phase('done');award(kind,point);
        }else{
          if(i)notice(i,'가짜! 금빛 간수를 다시 따라가요',point,false);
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
    return {rule,verb,duration,progress:()=>state.complete/needed,view,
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
          if(current()==='chain')followPaths();
          else if(current()==='warden')wanderGhosts(dt);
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
    const victory=window.HellDemoTransform3D.victoryTimeline;
    const duration=90, turnDuration=1.34, finaleDuration=victory.duration, impactDuration=.28;
    const countDuration=1.2, closeDuration=.90, turnWarning=1.82, curseWarning=1.76;
    const closePlayBeforeCurse=1, pullbackDuration=.96;
    const needed = 2, totalNeeded = builders.length * needed;
    const tasks = [
      ['mine-run','mine-wards','mine-skeletons'],
      ['forge-anvil'],
      ['prison-ghost','prison-vault','prison-aegis'],
    ];
    const players = ['p1','p2'];
    let timeLeft=duration, elapsed=0, stage=0, rotation=0, phase='countdown';
    const visitLimit=()=>{
      if(stage===0){
        const {complete,brake,trialJump}=sectors[0].state;
        if(complete===1||trialJump&&brake.hold>=brake.required)return 22;
      }
      return stage===1?17:11.5;
    };
    let turn=null, spell=null, impact=null, closing=null, spellCount=0, endTime=0, testSeal=false;
    let countdownLeft=countDuration, talk=null, talkSerial=0;
    let lastSpellAt = 0, nextSpellAt = 27;
    let visitTime = 0, visitUnits = 0;
    let boardFocus = 0;
    const overview = () => !!(turn||closing||spell||talk?.step===0||phase==='finishing'||phase==='won'||phase==='lost');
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
    const canSealBoard = () => phase==='active'&&!testSeal&&!isCleared(sectors[stage]);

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

    function placeActors(sector,dt,input,tools) {
      const targets = actorTargets(sector.index,sector.state);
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
      if(visitTime<closePlayBeforeCurse||spellCount>=3||isCleared(sectors[stage])||
        timeLeft<=curseWarning+window.HellDemoTransform3D.timeline.duration)return false;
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
        framing:{boardFocus:result==='lose'?0:Math.min(boardFocus,timeLeft/pullbackDuration),overview:terminal||overview()},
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
      canSealBoard,
      sealBoard(){
        if(!canSealBoard())return false;
        testSeal=true;
        return true;
      },
      tick(dt,input={},wallElapsed=dt){
        audio.begin();
        if(phase==='won')return 'win';
        if(phase==='lost')return 'lose';
        const wall=Math.max(0,wallElapsed);
        boardFocus=bounds(boardFocus+(overview()?-wall/pullbackDuration:wall/countDuration),0,1);
        elapsed+=wall;
        if(talk?.step===1&&elapsed-talk.start>=talk.duration)talk=null;

        if(phase==='finishing'){
          const previous=endTime;
          endTime=Math.min(finaleDuration,endTime+wall);
          if(previous<victory.bind&&endTime>=victory.bind){
            forms.forEach((form,i)=>{forms[i]={...weapons[i],level:form.level??0};});
            for(const sector of sectors)sector.challenge.setForms(forms);
            audio.emit('note2');
          }
          if(previous<victory.attack&&endTime>=victory.attack)audio.emit('spell');
          if(previous<victory.impact&&endTime>=victory.impact)audio.emit('hit');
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
          if(sectors.every(sector=>sector.sealed)){
            talk=null;
            phase='finishing';
          }else startTurn();
          return;
        }

        const sector=sectors[stage];
        const earned=testSeal||isCleared(sector);
        const step=Math.max(0,earned?dt:Math.min(dt,timeLeft));
        if(!earned){
          timeLeft=Math.max(0,timeLeft-wall);
          visitTime+=wall;
        }

        // Keep natural results earned while a warning or a spell is visible.
        // The challenges accept the old form's inputs through the binding tick.
        const completed=sector.state.complete;
        if(testSeal){
          sector.state.complete=needed;
          testSeal=false;
        }else if(earned&&sector.index!==1)sector.state.elapsed+=step;
        else sector.challenge.tick(step,input,sector.index===0?wall:step);
        const {tools,mission}=sector.challenge.view();
        placeActors(sector,step,input,tools);
        if(sector.state.complete>completed){
          impact={stage,at:elapsed,tools,actors:sector.actors.map(actor=>({...actor}))};
        }

        advanceSpell(wall);

        if(timeLeft===0&&totalDone()<totalNeeded){
          phase='lost';
          talk=null;
          spell=null;
          return 'lose';
        }
        const wardenRound=mission?.active?.id==='warden';
        if(wardenRound&&talk?.kind==='turn'&&talk.step===0)talk=null;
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
        const canTurn=!wardenRound&&sectors.some(other=>other!==sector&&!isCleared(other));
        const dueForTurn=canTurn&&visitTime>=visitLimit()-turnWarning;
        if(spellReady(totalDone())&&(!spellCount||!dueForTurn))announce('curse',curseWarning);
        else if(dueForTurn||canTurn&&stage!==0&&sector.state.complete>visitUnits)announceTurn();
      },
      draw(ctx, result, transform, {snapshot}={}) {
        return window.HellDemoWitch3D.draw(ctx,snapshot??view(result));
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
      draw(ctx, result, transform, {upgrade,showPrompts}={}) {
        const view = challenge.view();
        if (stage < 2) {
          window.HellDemoMineForge3D.draw(ctx, stage, {...view, forms, transform, upgrade, result, showPrompts});
        } else {
          window.HellDemoPrison3D.draw(ctx,{...view,forms,transform,upgrade,result,showPrompts});
        }
      }
    };
  }

  window.HellDemoB = {create,forgeLayout,forgePath};
})();
