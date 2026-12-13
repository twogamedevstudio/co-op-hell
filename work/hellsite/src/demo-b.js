(() => {
  'use strict';

  const empty = Object.freeze({});
  const weapons = [{id:'sword', name:'검'}, {id:'wand', name:'지팡이'}];
  const rooms = ['광산', '대장간', '지하 감옥'];
  const routeNames = ['광차', '대장간', '감옥'];
  const requirements = [3, 3, 3];
  const clocks=Object.freeze({forge:37,prison:33,witch:83,endlessWitch:100});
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

  const plainParts = Object.freeze([0,1].map(()=>Object.freeze({arms:0,legs:0,actionSpeed:1,cooldownScale:1,speedScale:1,
    dodgeScale:1,timeFreeze:false,timeFreezeDuration:0,mutation:null,parts:Object.freeze([])})));
  const partsFor = forms => window.HellRunawayCart?.loadout?.(forms) ?? plainParts;
  const stageClock = (forms,auto) => window.HellRunawayCart?.timeFreeze?.(partsFor(forms).map(p=>p.timeFreeze),{auto}) ?? null;
  // Heavy barrels keep a little momentum after the stick is released.
  function drift(velocity,input,dt){
    const k=Math.min(1,dt*4);
    velocity.x+=((input.x||0)-velocity.x)*k;
    velocity.y+=((input.y||0)-velocity.y)*k;
    if(Math.hypot(velocity.x,velocity.y)<.03)velocity.x=velocity.y=0;
    return {...input,x:velocity.x,y:velocity.y};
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

  // Reduce overshoot only as a held key crosses a small interaction zone.
  // No motion without input, no changes to held/tap decisions and no snapping past a missed turn.
  function approachScale(actor,stick,target,radius,depth=1){
    if(!target||Math.hypot(stick.x||0,stick.y||0)<.72)return 1;
    const d=Math.hypot(actor.x-target[0],(actor.y-target[1])*depth)/radius;
    if(d>=1.2)return 1;
    return .36+.64*bounds((d-.76)/.44,0,1);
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

  function buildForge(mode, forms, random, needed, boss, audio, duration=clocks.forge) {
    const mission={rule:'펄펄 대장간',description:'매번 새 손잡이로 가서 함께 돌리고 표식에서 놓아요. 내 색 원에서 타격하고 원이 옮겨지면 따라가요.'};
    const {handleReach,centerRadius,edge,swingTime}=forgeLayout;
    const shiftAt=.50, power=boss?1.32:1.12;
    const tolerance=boss?.27:.25, turnSpeed=boss?1:.97, brakeRate=4.2;
    let parts=partsFor(forms);
    const freeze=boss?null:stageClock(forms,15);
    const mutated=(i,id)=>parts[i].mutation===id;
    const state={phase:'turn',angle:0,spin:0,turn:[0,0],complete:0,elapsed:0,flash:0,
      actors:[],swings:[null,null],swing:null,timeLeft:duration,frozen:0,timeFreeze:freeze?.view()??null,
      mutations:parts.map(p=>p.mutation),drift:[{x:0,y:0},{x:0,y:0}],dash:[null,null],cinders:[],cinderSerial:0,
      overheat:0,heatClock:0,steam:null,shockwave:null,snare:null};
    let levels=forms.map(strength), ids=forms.map(family);
    const modeFor=id=>({hammer:'beat',key:'beat',barrel:'roll',bucket:'rim'}[id]??(gesture(id)==='tap'?'mash':gesture(id)));
    const fresh=()=>({pressed:false,at:false,settle:0,charge:0,hitAt:-Infinity,next:0});
    const bothSides=sites=>[-1,1].map(side=>sites.map(([x,y])=>[side*x,y]));
    const spots=bothSides([[2.42,-1.62],[2.57,-1.57],[2.43,1.57],[2.55,1.53]]);
    const handleSites=bothSides([[.68,-2.56],[.70,2.55],[3.91,-.02],[4.15,.18]]);
    const unusedHandles=handleSites.map(list=>list.slice());
    const reach=i=>(.57+levels[i]*.027+({rope:.68,pickaxe:.10,barrel:.29,wand:.21}[ids[i]]??0))*(mutated(i,'bucket')||mutated(i,'bellows')?.9:1);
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
      Object.assign(state,{phase:'turn',spin:0,turn:[0,0],dash:[null,null],cinders:[],overheat:0,heatClock:0,snare:null});
    }
    newStock();
    state.actors=handles.map(actor);

    function turn(dt,inputs){
      const [left,right]=state.turn, drive=left===right?left:0;
      const before=gap(), returning=recovering&&drive*before>0;
      const wanted=drive*(returning?.64:turnSpeed+(boss?0:.055*state.complete));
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
        if(!on&&mutated(i,'barrel')&&progress[i]<1)return {player:i,key:actionKeys[i],label:'굴러 돌진 · 내 원으로'};
        if(!on&&i===1&&state.cinders.length)return {player:i,key:actionKeys[i],label:'불똥 가까이서 끄기'};
        if(!on)return {player:i,key:moveKeys[i],label:shifted[i]?'옮겨진 내 색 원으로':'내 색 타격 원으로'};
        const twist=mutated(i,'bucket')&&state.overheat>0?'달군 모루 식히기!':twin(i)>1?'묶인 칼날 · 2배 타격!':null;
        contexts[i]=helping||twist?null:'forgeHit';
        toolRequests[i]=gesture(forms[i]);
        return {player:i,key:actionKeys[i],label:twist??(helping?'짝 단조 돕기':'단조하기'),ready:true};
      });
      return {mode,state,needed,mission,pads,near,contexts,toolRequests,prompts,prompt:prompts.find(p=>p?.ready),
        timeFreeze:state.timeFreeze,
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
      if(i===1&&input.action)clearCinder(a);
      if(!at){
        t.hitAt=-Infinity;
        if(mutated(i,'barrel')&&input.action&&!state.dash[i]&&progress[i]<1){
          state.dash[i]={age:0};
          audio.emit('formBarrel');
          return false;
        }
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
        give(i,power*dt*(.23+levels[i]*.018)*parts[i].actionSpeed*(mutated(i,'lantern')?.85:1)*twin(i));
        return true;
      }
      if(clock<t.next)return false;
      const recoil={rope:.70,bucket:.62}[parts[i].mutation]??0;
      t.next=clock+Math.max(kind==='mash'?.29:.40,recoil)*parts[i].cooldownScale;
      const strong=kind==='beat'&&beatReady(), motion=kind==='roll'?'roll':id==='rope'?'whip':'strike';
      state.swing=state.swings[i]={player:i,motion,mark,hit:true,age:swingTime};
      give(i,power*(strong?.30:kind==='mash'?.115:.225)*(1+levels[i]*.065)*(focus&&i===0?1.5:1)*twin(i));
      audio.tool(forms[i]);
      audio.emit(strong?'rhythmHit':id==='pickaxe'?'rockBreak':'forgeClang');
      if(mutated(i,'rope')){
        state.snare={at:clock,until:clock+2.2,player:i};
        audio.emit('formRope');
      }
      if(mutated(i,'bucket')&&state.overheat>0)quench(clock);
      return true;
    }

    // While the rope holds the blade, the partner's strikes count double.
    const twin=i=>state.snare&&state.snare.player!==i&&state.snare.until>state.elapsed?2:1;

    function quench(clock){
      state.overheat=0;
      state.steam={at:clock};
      give(0,power*.12);give(1,power*.12);
      audio.emit('quenchSteam');
    }

    function clearCinder(a){
      const near=state.cinders.find(c=>Math.hypot(c.x-a.x,c.y-a.y)<=1.45);
      if(!near)return false;
      state.cinders=state.cinders.filter(c=>c!==near);
      state.steam={at:state.elapsed,point:[near.x,near.y]};
      audio.emit('quenchSteam');
      return true;
    }

    function ram(i){
      const [x,y]=stations[i];
      give(i,power*.32);
      state.shockwave={at:state.elapsed,point:[x,y],player:i};
      state.swing=state.swings[i]={player:i,motion:'roll',mark:angleAt(stations[i]),hit:true,age:swingTime};
      audio.emit('rockBreak');
      if(state.cinders.length<3){
        const angle=random()*Math.PI*2, r=.9+random()*.6;
        state.cinders.push({id:++state.cinderSerial,x:bounds(x+Math.cos(angle)*r,-4.2,4.2),y:bounds(y+Math.sin(angle)*r,-edge+.3,edge-.3),at:state.elapsed});
      }
    }

    function twists(dt){
      state.cinders=state.cinders.filter(c=>state.elapsed-c.at<6);
      state.dash.forEach((dash,i)=>{
        if(!dash)return;
        dash.age+=dt;
        if(state.phase==='strike'&&onRing(i)){state.dash[i]=null;ram(i);}
        else if(dash.age>1.1||state.phase!=='strike')state.dash[i]=null;
      });
      if(parts.some(p=>p.mutation==='bucket')&&state.phase==='strike'){
        if(state.overheat>0)state.overheat=Math.max(0,state.overheat-dt);
        else if((state.heatClock+=dt)>=4-.35*state.complete){state.heatClock=0;state.overheat=4;}
      }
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
        parts=partsFor(forms);
        state.mutations=parts.map(p=>p.mutation);
        if(freeze){
          freeze.grant(parts.map(p=>p.timeFreeze));
          const {started,held}=freeze.step(dt,{requests:[p1.freeze,p2.freeze],timeLeft:state.timeLeft});
          if(started!==null)audio.emit('spell');
          state.frozen+=held;
          state.timeFreeze=freeze.view();
        }
        state.timeLeft=Math.max(0,duration-(state.elapsed-state.frozen));
        if(!boss&&state.elapsed-state.frozen>duration)return 'lose';
        const inputs=[p1,p2];
        const turning=state.phase==='turn', wheels=wheelsNear();
        state.turn=inputs.map((input,i)=>turning&&wheels[i]&&!input.y?Math.sign(input.x||0):0);
        inputs.forEach((input,i)=>{
          const a=state.actors[i], [x,y]=[a.x,a.y];
          const gripping=state.turn[i], dash=state.dash[i];
          const target=dash&&stations[i], gap=target&&Math.hypot(target[0]-x,target[1]-y);
          const steer=dash?{...input,x:(target[0]-x)/(gap||1),y:(target[1]-y)/(gap||1)}:
            mutated(i,'barrel')?drift(state.drift[i],input,dt):input;
          const cinder=i===0&&state.cinders.some(c=>Math.hypot(c.x-x,c.y-y)<=.55)?.72:1;
          const zone=turning?handles[i]:stations[i];
          const control=dash||gripping||mutated(i,'barrel')?1:approachScale(a,steer,zone,turning?handleReach:reach(i));
          walk(a,gripping?empty:steer,dt*(4.85+levels[i]*.14)*parts[i].speedScale*(dash?2.2:cinder)*control,dt,[-4.55,4.55],[-edge,edge]);
          if(dash)a.motion='roll';
          if(gripping){
            const [hx,hz]=handles[i];
            a.facing=[hx+(i?.72:-.72)-x,hz-y];a.motion='crank';
          }
          const dx=a.x-x,dy=a.y-y, hit=anvilEntry(x,y,dx,dy,centerRadius);
          if(dash&&!gap)state.dash[i]=null;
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
        twists(dt);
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

  function buildPrison(mode,forms,random,needed,boss,audio,duration=clocks.prison){
    const verb='이어진 룬을 누르고, 출발점에서 문까지 다리를 건넌 뒤, 섞이는 간수를 따라가요.';
    const steps=[{id:'seal',name:'룬 사다리'},{id:'chain',name:'쇠사슬 길'},{id:'warden',name:'간수 야바위'}].slice(0,boss?3:needed);
    const rule=steps.map(s=>s.name).join(' → ');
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
    const route=boss?[[283,369],[370,369],[370,282],[448,282],[448,222]]:
      [[225,397],[298,397],[298,351],[370,351],[370,282],[448,282],[448,222]];
    const trails=[false,true].map(mirror=>({points:route.map(([x,y])=>[mirror?960-x:x,y]),next:0,off:false,
      active:false,done:false,startedAt:0,fallenAt:0,fallPoint:null}));
    const ghostCount=boss?5:7;
    const keeperId=Math.floor(random()*ghostCount), watch=boss?.65:.8;
    const tempo=boss?[.56,.30,.28,.50,.30,.32]:[.56,.3,.27,.25,.29,.49,.27,.24,.25,.26];
    const slots=Array.from({length:ghostCount},(_,k)=>[190+k*580/(ghostCount-1),k%2?302:248]);
    const ghosts=[], warden={phase:'waiting',age:0,round:0,sway:0,beats:[],beat:0};
    let parts=partsFor(forms);
    const freeze=boss?null:stageClock(forms,15);
    const mutated=(i,id)=>parts[i].mutation===id;
    const state={complete:0,elapsed:0,timeLeft:duration,lost:false,keys:[],ghosts,trails,seal,warden,
      opening:null,feedback:[null,null],strikes:[null,null],
      actors:[actor([250,374],0),actor([710,374],1)],
      timeFreeze:freeze?.view()??null,mutations:parts.map(p=>p.mutation),drift:[{x:0,y:0},{x:0,y:0}],
      lantern:null,recoil:[0,0],heatClock:0,steam:null,shockwave:null};
    const used=[false,false], current=()=>steps[state.keys.length]?.id;
    const depthScale=1.75, pathRadius=26, cornerRadius=38, padRadius=30, lanternRadius=95;
    const distance=(a,x,y)=>Math.hypot(a.x-x,(a.y-y)*depthScale);
    const reach=i=>(52+strength(forms[i])*2+({rope:15,pickaxe:8,crystal:8,wand:8,lantern:8}[family(forms[i])]??0))*
      (mutated(i,'lantern')||mutated(i,'bellows')?.85:1);
    // The lantern beam runs from 2P to just past 1P, so whatever 1P works on stays lit.
    function lit(x,y){
      const beam=state.lantern;
      if(!beam)return false;
      const [fx,fy]=beam.from,[tx,ty]=beam.to, dx=tx-fx, dy=(ty-fy)*depthScale;
      const t=bounds(((x-fx)*dx+(y-fy)*depthScale*dy)/Math.max(1,dx*dx+dy*dy),0,1.15);
      return Math.hypot(x-(fx+dx*t),(y-fy)*depthScale-dy*t)<=lanternRadius;
    }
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
      state.complete=Math.floor(state.keys.length*needed/steps.length);
      audio.emit('coopCombo');
      if(current()==='warden'){
        for(let id=0;id<ghostCount;id++)ghosts.push({id,slot:id,x:slots[id][0],y:slots[id][1],lit:false,swap:null});
        phase('reveal');
      }
      if(state.keys.length===steps.length){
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
      if(current()==='warden'&&!i&&mutated(0,'rope')&&['watch','shuffle','guess'].includes(warden.phase)){
        for(const g of ghosts)if(!(g.snaredUntil>state.elapsed))offer('snare',g.x,g.y,g.id,'올가미로 묶기',reach(0)+20);
      }
      const trail=trails[i];
      if(current()==='chain'&&!trail.active&&!trail.done)
        offer('chainStart',...trail.points[0],i,'출발 · 낭떠러지 열기',padRadius);
      if(current()==='seal'&&!runeLocked())
        plates[i].forEach(([x,y],id)=>{
          if(matched(i,id)||seal.armed[i]===id)return;
          const hot=i===1&&seal.hot?.id===id;
          offer('seal',x,y,id,hot?'달군 룬 식히기!':signs[i][id]+' 룬 누르기',hot||!i&&lit(x,y)?42:32);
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
          task==='chain'?(trail.done?'문 도착 · 짝을 기다리기':
            trail.active?'다리를 따라 문까지':'아래 내 색 출발점으로'):
          warden.phase==='catch'?'금빛 간수에게 접근':warden.phase==='guess'?'따라간 간수에게 접근':'아무 간수에게 접근';
        return {player,key:moveKeys[player],label};
      });
      const detail=task==='seal'?`${seal.pairs.length}/${seal.goal}`:
        task==='chain'?`${trails.filter(t=>t.done).length}/2`:ghostCue();
      const lantern=state.lantern&&{...state.lantern,radius:lanternRadius,
        plates:plates.map(bank=>bank.map(([x,y])=>lit(x,y))),ghosts:ghosts.map(g=>lit(g.x,g.y))};
      return {mode,state,needed,keyCount:steps.length,mission:{rule,tip:verb,active,next,detail},signs,plates,rungs,selected,prompts,toolRequests,
        timeFreeze:state.timeFreeze,lantern};
    }
    // Slow opener, fast bursts, one slow feint, fast finish; the keeper swaps on every other beat and never ends where it began.
    function shuffleBeats(){
      const start=ghosts[keeperId].slot, pick=list=>list[Math.floor(wander()*list.length)];
      const near=(slot,span)=>slots.map((_,k)=>k).filter(k=>k!==slot&&Math.abs(k-slot)<=span);
      let keeper=start, at=0;
      return tempo.map((duration,b)=>{
        const slow=duration>.45, last=b===tempo.length-1;
        const focus=b%2===0||last?keeper:Math.floor(wander()*ghostCount);
        const swaps=[[focus,pick(last?near(focus,2).filter(k=>k!==start):near(focus,slow?2:1))]];
        if(!slow&&wander()<.65){
          const lo=Math.min(...swaps[0]), hi=Math.max(...swaps[0]);
          const pairs=slots.slice(1).map((_,k)=>[k,k+1]).filter(([p,q])=>q<lo||p>hi);
          if(pairs.length)swaps.push(pick(pairs));
        }
        for(const [p,q] of swaps)if(keeper===p||keeper===q)keeper=p+q-keeper;
        const beat={start:at,end:at+duration,swaps};
        at+=duration;
        return beat;
      });
    }
    const ease=t=>t*t*(3-2*t);
    // Swapping partners bow to opposite sides of their shared line, so they never meet mid-swap.
    function glide(g){
      const {from:[x0,y0],to:[x1,y1],start,end}=g.swap;
      const s=ease(bounds((warden.age-start)/(end-start),0,1));
      const dx=x1-x0, dy=(y1-y0)*depthScale, length=Math.max(1,Math.hypot(dx,dy));
      const bow=bounds(length*.32,22,46)*Math.sin(Math.PI*s);
      g.x=x0+dx*s-dy/length*bow;
      g.y=y0+(dy*s+dx/length*bow)/depthScale;
      if(warden.age>=end)g.swap=null;
    }
    function moveGhosts(dt){
      warden.age+=dt;
      const roam=warden.phase==='reveal'||warden.phase==='catch';
      warden.sway=bounds(warden.sway+(roam?dt:-dt)*2,0,1);
      if(warden.phase==='shuffle'){
        const {beats}=warden;
        while(warden.beat<beats.length&&warden.age>=beats[warden.beat].start){
          const {start,end,swaps}=beats[warden.beat++];
          for(const pair of swaps){
            const pairGhosts=pair.map(slot=>ghosts.find(g=>g.slot===slot));
            if(pairGhosts.some(g=>g.snaredUntil>state.elapsed))continue;
            pairGhosts.forEach((g,k)=>{g.swap={from:slots[g.slot],to:slots[pair[1-k]],start,end};g.slot=pair[1-k];});
          }
        }
      }
      for(const g of ghosts){
        if(g.swap){glide(g);continue;}
        const [x,y]=slots[g.slot], t=state.elapsed;
        g.x=x+Math.cos(t*1.7+g.id*1.3)*16*warden.sway;
        g.y=y+Math.sin(t*1.3+g.id*2.1)*9*warden.sway;
      }
      if(warden.phase==='watch'&&warden.age>=watch){
        ghosts[keeperId].lit=false;
        phase('shuffle');
        Object.assign(warden,{sway:0,beats:shuffleBeats(),beat:0});
      }else if(warden.phase==='shuffle'&&warden.age>=warden.beats.at(-1).end)phase('guess');
    }
    function use(i,{kind,id,point}){
      audio.tool(forms[i]);
      state.strikes[i]={point,at:state.elapsed};
      const recoil={rope:.8,bucket:.6}[parts[i].mutation];
      if(recoil)state.recoil[i]=state.elapsed+recoil;
      if(mutated(i,'barrel'))state.shockwave={at:state.elapsed,point};
      if(kind==='snare'){
        ghosts[id].snaredUntil=state.elapsed+2.4;
        audio.emit('formRope');
        return;
      }
      if(kind==='chainStart'){
        Object.assign(trails[i],{active:true,next:1,off:false,fallenAt:0,startedAt:state.elapsed});
        audio.emit('boltWarn');
        notice(i,'낭떠러지! 다리만 밟아요',point);
        return;
      }
      if(kind==='seal'&&i===1&&seal.hot?.id===id){
        const left=links.indexOf(id);
        seal.hot=null;
        state.steam={at:state.elapsed,point};
        audio.emit('quenchSteam');
        if(!matched(0,left)){
          seal.armed.fill(null);
          seal.pairs.push([left,id]);
          audio.emit('pinLock');
          if(seal.pairs.length===seal.goal)award(kind,point);
          else plates.forEach((bank,j)=>notice(j,'냉각 · 룬 자동 연결!',bank[j?id:left]));
          return;
        }
      }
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
        seal.retryAt=state.elapsed+(boss?.75:1.35)*(parts[0].cooldownScale+parts[1].cooldownScale)/2;
        plates.forEach((bank,j)=>notice(j,'짝 불일치 · 룬 잠김',bank[j?right:left],false));
        return;
      }
      seal.pairs.push([left,right]);
      audio.emit('pinLock');
      if(seal.pairs.length===seal.goal)award(kind,point);
      else plates.forEach((bank,j)=>notice(j,'룬 연결!',bank[j?right:left]));
    }
    // A bucket-carrying 2P sees one of their runes glow red-hot now and then; quenching it links the pair for free.
    function heatRunes(dt){
      if(seal.hot&&(seal.hot.until<=state.elapsed||current()!=='seal'))seal.hot=null;
      if(!mutated(1,'bucket')||current()!=='seal'||seal.hot)return;
      state.heatClock+=dt;
      if(state.heatClock<4)return;
      state.heatClock=0;
      const open=plates[1].map((_,id)=>id).filter(id=>!matched(1,id));
      if(open.length)seal.hot={id:open[Math.floor(wander()*open.length)],until:state.elapsed+5};
    }
    function pathGap(a,points){
      let gap=Infinity;
      for(let k=1;k<points.length;k++){
        const [x0,y0]=points[k-1],[x1,y1]=points[k];
        const dx=x1-x0, dy=(y1-y0)*depthScale, px=a.x-x0, py=(a.y-y0)*depthScale;
        const t=bounds((px*dx+py*dy)/Math.max(1,dx*dx+dy*dy),0,1);
        gap=Math.min(gap,Math.hypot(px-dx*t,py-dy*t));
      }
      return gap;
    }
    function footwork(a,input,i,offer){
      if(mutated(i,'barrel'))return 1;
      let goal=offer?.point,radius=offer?.kind==='warden'?reach(i):32;
      if(current()==='chain'){
        const trail=trails[i];
        if(trail.done)return 1;
        const first=trail.points[trail.next],previous=trail.points[trail.next-1];
        goal=previous&&distance(a,...previous)<distance(a,...first)?previous:first;
        radius=trail.active?pathRadius:padRadius;
      }else if(current()==='seal'&&seal.armed[i]===null){
        const peer=seal.armed[1-i];
        if(peer!==null)goal=plates[i][i?links[peer]:links.indexOf(peer)];
        else if(!goal){
          let d=Infinity;
          plates[i].forEach((p,id)=>{const gap=distance(a,...p);if(!matched(i,id)&&gap<d){d=gap;goal=p;}});
        }
      }
      return approachScale(a,input,goal,radius,depthScale);
    }
    function followPaths(){
      trails.forEach((trail,i)=>{
        const {points}=trail, a=state.actors[i];
        if(!trail.active)return;
        let reach=trail.next;
        for(let k=trail.next;k<points.length;k++){
          if(distance(a,...points[k])<=pathRadius)reach=k+1;
        }
        if(reach>trail.next){
          trail.next=reach;
          audio.emit('soulLatch');
        }
        if(trail.next===points.length){
          Object.assign(trail,{active:false,done:true});
          audio.emit('pinLock');
          notice(i,`${i+1}P 도착!`,points.at(-1));
          return;
        }
        if(pathGap(a,points)<=pathRadius||points.some(p=>distance(a,...p)<=cornerRadius))return;
        const [x,y]=points[0];
        Object.assign(trail,{active:false,next:0,off:false,fallenAt:state.elapsed,fallPoint:[a.x,a.y]});
        Object.assign(a,{x:x+(i?14:-14),y,moving:false,motion:'idle'});
        Object.assign(state.drift[i],{x:0,y:0});
        audio.emit('cartHit');
        notice(i,'추락! 바닥 복구 · 재도전',[x,y],false);
      });
      if(trails.every(t=>t.done)){
        state.feedback.fill(null);
        award('chain',trails[1].points.at(-1));
      }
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
        parts=partsFor(forms);
        state.mutations=parts.map(p=>p.mutation);
        if(!boss){
          dt=Math.min(dt,state.timeLeft);
          let held=0;
          if(freeze){
            freeze.grant(parts.map(p=>p.timeFreeze));
            const step=freeze.step(dt,{requests:[p1.freeze,p2.freeze],timeLeft:state.timeLeft});
            if(step.started!==null)audio.emit('spell');
            held=step.held;
            state.timeFreeze=freeze.view();
          }
          state.timeLeft=Math.max(0,state.timeLeft-(dt-held));
        }
        const inputs=[p1,p2];
        for(const [i,input] of inputs.entries())if(!input.held)used[i]=false;
        const [a0,a1]=state.actors;
        state.lantern=mutated(1,'lantern')?{from:[a1.x,a1.y],to:[a0.x,a0.y]}:null;
        heatRunes(dt);
        const selection=inputs.map((_,i)=>target(i));
        state.elapsed+=dt;
        inputs.forEach((input,i)=>{
          if(!selection[i]||!input.toolAction||used[i]||state.elapsed<state.recoil[i])return;
          if(gesture(forms[i])==='hold')used[i]=true;
          use(i,selection[i]);
        });
        if(!done()){
          inputs.forEach((input,i)=>{
            const raw=mutated(i,'barrel')?drift(state.drift[i],input,dt):input;
            const x=raw.x||0, y=raw.y||0, norm=Math.max(1,Math.hypot(x,y));
            walk(state.actors[i],{...raw,x:x/norm,y:y/(norm*depthScale)},
              dt*((boss?263:224)+strength(forms[i])*8)*parts[i].speedScale*footwork(state.actors[i],raw,i,selection[i]),dt,[153,807],[218,405]);
          });
          if(current()==='chain')followPaths();
          else if(current()==='warden')moveGhosts(dt);
        }
        if(done()&&boss)return 'win';
        if(!done()&&!boss&&!state.timeLeft){state.lost=true;return 'lose';}
      }
    };
  }

  function buildMineTrial(mode,forms,random,needed,boss,audio,duration,crossings){
    const raw=window.HellRunawayCart.createTrial(mode,forms,random,needed,crossings,duration);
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
    (mode,forms,random,needed,boss,audio=soundFeed(),duration,crossings)=>window.HellFormTools.wrap(stage,mode,forms,
      build(mode,forms,random,needed,boss,audio,duration,crossings),audio,stage===0,!boss));

  function seeded(seed) {
    let word = (Number(seed) >>> 0) || 0x83a17;
    return () => {
      word ^= word << 13;
      word ^= word >>> 17;
      word ^= word << 5;
      return (word >>> 0) / 4294967296;
    };
  }

  const trueFinale = Object.freeze({launch:.38, swap:1.34, grab:2.28, attack:2.88, impact:5.28, pose:6.40, duration:7.95});

  // A correction has a known outcome. Keep the anticipation, hit and landing,
  // and spend only a short beat on the single-object reveal. Times in seconds.
  const fixTiming=Object.freeze({impact:.52,lock:1.02,bind:1.42,duration:2.04});
  function fixPose(age){
    const t=window.HellDemoTransform3D.timeline,f=fixTiming;
    const segment=(a,b,v,w)=>v+(w-v)*bounds((age-a)/(b-a),0,1);
    if(age<f.impact)return segment(0,f.impact,t.cast-.32,t.impact);
    if(age<f.lock)return segment(f.impact,f.lock,t.impact,t.lock);
    if(age<f.bind)return segment(f.lock,f.bind,t.lock,t.bind);
    return segment(f.bind,f.duration,t.bind,t.duration);
  }

  const intrusion=Object.freeze({turn:1.48,curse:1.58,reserve:16,gap:8,stall:15,salt:0x4b19af33,boardSalt:0x12d63e27});

  function bossBattle(forms, seed, recipes, options) {
    // The legacy standalone rules embed has no branch catalogue to switch into.
    const interference=!!options?.interference&&!!window.HellBranchGames?.LIST?.length;
    let parked=null,rewrite=null,rotations=0,rewrites=0,lastIntrusion=-Infinity,played=0;
    const rewards=!!options?.boardRewards;
    const branchIds=[0,1,2].map(index=>{
      const id=options?.bossBranches?.[index];
      return id&&window.HellBranchGames?.get(id)?id:null;
    });
    const freeze=stageClock(forms,20);
    let pendingReward=null;
    const random=seeded(seed), costumeRandom=seeded((Number(seed)>>>0)^0x64afd21b);
    const spotlightRandom=seeded((Number(seed)>>>0)^0xa9d840c7);
    const audio=soundFeed();
    const victory=window.HellDemoTransform3D.victoryTimeline;
    const duration=options?.duration??(options?.endless?clocks.endlessWitch:clocks.witch), turnDuration=1.34, impactDuration=.28;
    let finaleDuration=victory.duration, trueEnding=null;
    const countDuration=1.2, closeDuration=.90, turnWarning=1.82, curseWarning=1.76;
    const closePlayBeforeCurse=1, pullbackDuration=.96;
    const needed = options?.needed??2, totalNeeded = builders.length * needed;
    const tasks = [
      ['mine-run','mine-wards','mine-skeletons'],
      ['forge-anvil'],
      ['prison-ghost','prison-vault','prison-aegis'],
    ];
    const players = ['p1','p2'];
    let timeLeft=duration, timeLimit=duration, elapsed=0, stage=0, rotation=0, phase='countdown';
    const visitLimit=()=>{
      if(sectors[stage].branchId)return 20;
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
    const overview = () => !!(turn||closing||spell||talk?.step===0||phase==='finishing'||phase==='reward'||phase==='won'||phase==='lost');
    const sectors = builders.map((_,index)=>{
      const branchId=branchIds[index];
      const branchGame=branchId&&window.HellBranchGames.create(branchId,forms.slice(),seed+index*97,{boss:true,needed,audio,endless:options?.endless});
      if(branchGame){
        const challenge=branchGame;
        const state=challenge.view().state;
        return {index,mode:0,branchId,shortName:window.HellBranchGames.get(branchId).routeName,challenge,state,
          visits:Number(index===stage),actors:actorTargets(index,state,branchId),sealed:false};
      }
      const recorded = recipes?.[index];
      const chosen=Math.floor(random()*tasks[index].length);
      const mode = Number.isInteger(recorded)&&recorded>=0&&recorded<tasks[index].length
        ? recorded
        : chosen;
      const crossings=index===0&&interference&&needed===2?
        2+branchIds.slice(1).filter(id=>!id).length+(options?.endless?2:0):0;
      const challenge = builders[index](mode,forms.slice(),random,needed,true,audio,index===0?duration:undefined,crossings);
      const state = challenge.view().state;
      return {index,mode,challenge,state,visits:Number(index===stage),actors:actorTargets(index,state),sealed:false};
    });
    const spellAt = 1 + Math.floor(random()*3);

    const isCleared = sector => sector.state.complete >= needed;
    const totalDone = () => sectors.reduce((sum,sector)=>sum+sector.state.complete,0);
    const canSealBoard = () => phase==='active'&&!testSeal&&!isCleared(sectors[stage]);

    function actorTargets(index,state,branchId) {
      // Branch boards keep their 960×540 arena; its walkable span fills the open wedge floor.
      if(branchId)return state.actors.map(({x,y,moving,action,motion,facing})=>({
        x:bounds((x-165)/630,0,1),y:bounds((y-180)/275,0,1),moving,action,motion,facing
      }));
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
      const targets = actorTargets(sector.index,sector.state,sector.branchId);
      sector.actors = targets.map((want,i)=>{
        const tool = tools?.[i];
        const windup = tool?.engaged ? .15+.5*tool.progress : 0;
        const action = Math.max(want.action||0,sector.state.pulse?.[i]??0,tool?.fired??0,windup,input[players[i]]?.held?.25:0);
        if(sector.index!==0||sector.branchId)return {...want,action};
        const {x,y} = sector.actors[i];
        const shiftX = want.x-x, shiftY = want.y-y, distance = Math.hypot(shiftX,shiftY);
        const step = distance ? Math.min(1,2.4*dt/distance) : 0;
        return {x:x+shiftX*step,y:y+shiftY*step,moving:distance>.01,action};
      });
    }

    function turnDestination(){
      if(parked&&stage!==parked.stage)return {from:stage,to:parked.stage,
        direction:(stage+1)%3===parked.stage?1:-1,resuming:true};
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
      turn={direction,from,to,progress:0,...(talk.forced&&{forced:true}),...(talk.resuming&&{resuming:true})};
      phase='turn';
    }

    function enterActive(){
      phase='active';
      visitTime=0;
      visitUnits=sectors[stage].state.complete;
      sectors[stage].challenge.releaseInputs();
      fixForms();
    }

    // A branch board only plays with its own pair of forms, so the witch curses a mismatched seat into the one it needs.
    function fixForms(){
      const sector=sectors[stage];
      if(!sector.branchId||isCleared(sector)||spell||turn||closing)return false;
      const fix=window.HellBranchGames.matchForms(sector.branchId,forms);
      if(fix)startFormFixSpell(fix.player,fix.targetId);
      return !!fix;
    }

    const formRoles={sword:['1P','cut'],wand:['2P','cast']};
    function formResult(targetId){
      const prop=window.HellDemoCampaign?.findProp?.(targetId)??window.HellDemoCampaign?.props?.flat().find(item=>item.id===targetId);
      const [role,ability]=prop?[prop.role,prop.ability]:formRoles[targetId]??[];
      return {id:targetId,name:prop?.name??window.HellFormTools.nameOf(targetId),role,ability};
    }
    function startFormFixSpell(player,targetId){
      const result=formResult(targetId);
      talk={kind:'curse',step:1,serial:++talkSerial,start:elapsed,duration:1.22,player,form:result,adjust:interference};
      spell=correction(player,result);
      if(interference){
        // Arrive in costume before the countdown. Two incompatible seats share
        // one cue, one spell, and the same bind tick rather than waiting twice.
        const seats=window.HellBranchGames.requiredForms(sectors[stage].branchId);
        spell.changes=seats.flatMap((list,i)=>list.includes(forms[i].id)?[]:
          [{player:i,result:formResult(list[0])}]);
        spell.props=spell.changes.map(c=>c.result);
        talk.both=spell.changes.length===2;
        phase='refit';
      }
    }
    function correction(player,result){
      const targetId=result.id;
      const effect={player,forms:forms.map(form=>({...form})),props:[result],result,eligibleIds:[targetId],
        reducedMotion:!!(window.HellDisplay?.lowMotion??window.matchMedia?.('(prefers-reduced-motion: reduce)').matches),
        order:[targetId],focusId:null,time:0,fix:true,fixAge:0,holding:true};
      seekSpell(effect,Math.max(0,(window.HellDemoTransform3D.timeline.cast??1.04)-.32));
      effect.actors=sectors[stage].actors.map(actor=>({...actor}));
      return effect;
    }

    // Only interrupt at a checkpoint. We keep the parked board itself, including its PRNG,
    // cooldowns, hazards and elapsed time. No replay or re-roll when returning.
    function intervene(sector,advanced){
      if(!interference||needed<2||timeLeft<intrusion.reserve||freeze?.view().active||testSeal)return;
      if(!rotations&&stage===0&&(advanced||!sector.branchId&&visitTime>=intrusion.stall&&sector.state.reset>0)){
        const target=turnDestination();
        if(!target)return;
        parked={stage,forms:forms.map(form=>({...form}))};
        rotations++;
        lastIntrusion=played;
        phase='omen';
        announce('turn',intrusion.turn,{...target,forced:true});
        return;
      }
      if(!advanced||rewrites||!stage||parked||played-lastIntrusion<intrusion.gap||
         sector.state.complete!==needed-1||sectors.some(b=>b!==sector&&!b.sealed))return;
      // Pick a different game AND change at least one form. This stream never advances a
      // suspended board's random generator. A retry with the same seed has the same curse.
      const pool=window.HellBranchGames.LIST.filter(meta=>!branchIds.includes(meta.id)&&
        meta.forms.some((id,i)=>id!==forms[i].id&&(meta.success||id!==weapons[i].id)));
      if(!pool.length)return;
      rewrite=pool[((seed^intrusion.salt)>>>0)%pool.length];
      rewrites++;
      lastIntrusion=played;
      phase='omen';
      announce('curse',intrusion.curse,{rewrite:true,target:rewrite.id});
    }

    function startRewrite(){
      const changes=rewrite.forms.flatMap((id,i)=>forms[i].id===id?[]:[{player:i,result:formResult(id)}]);
      const first=changes.find(c=>c.result.id!==weapons[c.player].id)??changes[0];
      command();
      talk.player=first.player;talk.form=first.result;
      spell=correction(first.player,first.result);
      spell.rewrite=true;
      spell.changes=changes;
      spell.props=changes.map(c=>c.result);
      phase='rewrite';
    }

    function bindRewrite(){
      const previous=sectors[stage];
      for(const {player,result} of spell.changes)forms[player]={...result,level:forms[player].level??0};
      const challenge=window.HellBranchGames.create(rewrite.id,forms.slice(),(seed^intrusion.boardSalt)>>>0,
        {boss:true,needed,audio,initialComplete:previous.state.complete});
      const state=challenge.view().state;
      sectors[stage]={index:stage,mode:0,branchId:rewrite.id,shortName:rewrite.routeName,challenge,state,
        visits:previous.visits,actors:actorTargets(stage,state,rewrite.id),sealed:false};
      impact=null;
      spell.actors=sectors[stage].actors.map(actor=>({...actor}));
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
      nextSpellAt=lastSpellAt+14+random()*2;
    }

    function spellReady(done){
      if(rewards||options?.endless||sectors[stage].branchId||!window.HellDemoCampaign?.createSpell)return false;
      if(visitTime<closePlayBeforeCurse||spellCount>=3||isCleared(sectors[stage])||
        timeLeft<=curseWarning+window.HellDemoTransform3D.timeline.duration)return false;
      const activeTime=duration-timeLeft;
      if(!spellCount)return done>=spellAt||activeTime>=nextSpellAt;
      const finalSealReady=spellCount===1&&done===totalNeeded-1&&activeTime-lastSpellAt>=14;
      return finalSealReady||activeTime>=nextSpellAt;
    }

    function seekSpell(effect,time){
      if(window.HellDemoCampaign?.seekSpell)window.HellDemoCampaign.seekSpell(effect,time);
      else effect.time=time;
    }
    function advanceSpell(wall){
      if(!spell)return;
      const {bind,duration:spellDuration}=window.HellDemoTransform3D.timeline;
      const before=spell.time, next=spell.fix?fixPose(spell.fixAge+=wall):Math.min(spellDuration,before+wall);
      seekSpell(spell,next);
      spell.actors=sectors[stage].actors.map(actor=>({...actor}));
      if(before<bind&&next>=bind){
        if(spell.rewrite)bindRewrite();
        else{
          for(const {player,result} of spell.changes??[spell])forms[player]={...result,level:forms[player].level??0};
          for(const sector of sectors)if(sector.index!==parked?.stage)sector.challenge.setForms(forms);
        }
      }
      if(spell.fix)spell.holding=!!spell.changes||next<bind||!!window.HellBranchGames.matchForms(sectors[stage].branchId,forms);
      if(next>=spellDuration)spell=null;
    }

    function view(result) {
      const terminal=result==='win'||result==='lose'||phase==='won'||phase==='lost';
      return {
        forms:forms.slice(),sfxEvents:audio.events,elapsed,timeLeft,timeLimit,stage,active:stage,totalDone:totalDone(),totalNeeded,
        phase:result==='win'?'won':result==='lose'?'lost':phase,
        framing:{boardFocus:result==='lose'?0:Math.min(boardFocus,timeLeft/pullbackDuration),overview:terminal||overview()},
        rotation:rotation+(turn?turn.direction*turn.progress:0),turn:turn&&{...turn},
        spell:terminal?null:spell&&{...spell},witchTalk:terminal?null:viewTalk(),visitTime,visitLimit:visitLimit(),waiting:[false,false],
        interference:interference?{parked:parked?.stage??null,rotations,rewrites,played,target:rewrite?.id??null,
          resume:!!turn?.resuming,warning:!terminal&&phase==='omen'?(rewrite?'rewrite':'turn'):null}:null,
        timeFreeze:freeze?.view()??null,pendingReward:pendingReward&&{...pendingReward},
        holdingSeal:phase==='active'&&isCleared(sectors[stage]),
        countdown:phase==='countdown'?Math.max(1,Math.ceil(3*countdownLeft/countDuration-1e-8)):null,
        countdownProgress:phase==='countdown'?1-countdownLeft/countDuration:0,
        closing:closing&&{...closing},
        impact:impact&&elapsed-impact.at<impactDuration?{...impact,fade:1-(elapsed-impact.at)/impactDuration}:null,
        endTime:result==='win'?finaleDuration:endTime,finaleDuration,trueEnding:trueEnding&&{...trueEnding},
        result:result??(phase==='won'?'win':phase==='lost'?'lose':undefined),
        sectors:sectors.map(sector=>{
          const frame=sector.challenge.view(), prison=sector.index===2&&!sector.branchId;
          const branch=sector.branchId&&{autoInput:sector.challenge.autoInput};
          return {...frame,...branch,stage:sector.index,name:sector.branchId?sector.challenge.name:rooms[sector.index],
            shortName:sector.shortName??routeNames[sector.index],
            taskId:sector.branchId??tasks[sector.index][frame.mode],rule:prison?frame.mission.rule:sector.challenge.rule,
            complete:sector.state.complete,cleared:isCleared(sector),progress:sector.challenge.progress(),
            visits:sector.visits,sealed:sector.sealed,
            actors:sector.actors.map(actor=>phase==='active'&&stage===sector.index?actor:{...actor,moving:false,action:0}),
          };
        }),
      };
    }

    if(interference)fixForms();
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
      get pendingReward(){return pendingReward&&{...pendingReward};},
      resumeAfterReward({bonusTime=0}={}){
        if(phase!=='reward')return false;
        const bonus=Math.max(0,Number(bonusTime)||0);
        timeLimit+=bonus;
        timeLeft+=bonus;
        freeze?.grant(partsFor(forms).map(p=>p.timeFreeze));
        for(const sector of sectors)sector.challenge.refreshParts?.();
        pendingReward=null;
        if(sectors.every(sector=>sector.sealed)){
          if(window.HellBodyParts?.isComplete?.()){
            trueEnding={timeline:trueFinale,heads:forms.map(form=>form.id)};
            finaleDuration=trueFinale.duration;
          }
          phase='finishing';
          return true;
        }
        announceTurn(closeDuration);
        if(talk?.kind==='turn'&&talk.step===0)startTurn();
        else{phase='countdown';countdownLeft=countDuration;}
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
        if(phase==='reward')return;

        if(phase==='finishing'){
          const previous=endTime;
          endTime=Math.min(finaleDuration,endTime+wall);
          const cue=trueEnding?.timeline??victory, reached=at=>previous<at&&endTime>=at;
          if(trueEnding&&reached(cue.launch))audio.emit('spell');
          if(reached(trueEnding?cue.swap:cue.bind)){
            forms.forEach((form,i)=>{forms[i]={...weapons[i],level:form.level??0};});
            for(const sector of sectors)sector.challenge.setForms(forms);
            if(trueEnding)audio.emit('cartUpgrade');
            audio.emit('note2');
          }
          if(trueEnding&&reached(cue.grab))audio.emit('coopCombo');
          if(reached(cue.attack))audio.emit('spell');
          if(reached(cue.impact)){
            audio.emit('hit');
            if(trueEnding)audio.emit('forgeClang');
          }
          if(trueEnding&&reached(cue.pose))audio.emit('wardBreak');
          if(endTime<finaleDuration)return;
          phase='won';
          return 'win';
        }
        if(phase==='omen'){
          if(elapsed-talk.start>=talk.duration){
            if(rewrite)startRewrite();
            else startTurn();
          }
          return;
        }
        if(phase==='rewrite'||phase==='refit'){
          advanceSpell(wall);
          if(!spell){
            phase='countdown';countdownLeft=countDuration;
            rewrite=null;
          }
          return;
        }
        if(phase==='turn'){
          turn.progress=Math.min(1,turn.progress+wall/turnDuration);
          if(turn.progress<1)return;
          stage=turn.to;
          rotation+=turn.direction;
          if(turn.resuming&&parked){
            forms.splice(0,2,...parked.forms);
            for(const sector of sectors)if(sector.index!==parked.stage)sector.challenge.setForms(forms);
            parked=null;
          }
          turn=null;
          sectors[stage].visits++;
          if(interference&&fixForms())return;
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
          if(rewards){
            pendingReward={stage:closing.stage,sealedCount:sectors.filter(sector=>sector.sealed).length,totalBoards:sectors.length};
            closing=null;
            talk=null;
            phase='reward';
            return;
          }
          closing=null;
          if(sectors.every(sector=>sector.sealed)){
            talk=null;
            phase='finishing';
          }else startTurn();
          return;
        }

        const sector=sectors[stage];
        const earned=testSeal||isCleared(sector);
        // The board and the clock hold while the witch reshapes a seat for this branch board.
        // When both partners must change, neither loses clock time between transformations.
        const holding=!!spell?.holding;
        const step=holding?0:Math.max(0,earned?dt:Math.min(dt,timeLeft));
        if(!earned&&!holding){
          let held=0;
          if(freeze){
            const freezing=freeze.step(wall,{requests:[input.p1?.freeze,input.p2?.freeze],timeLeft});
            if(freezing.started!==null)audio.emit('spell');
            held=freezing.held;
          }
          timeLeft=Math.max(0,timeLeft-(wall-held));
          visitTime+=wall;played+=wall;
        }

        // Keep natural results earned while a warning or a spell is visible.
        // The challenges accept the old form's inputs through the binding tick.
        const completed=sector.state.complete;
        if(testSeal){
          sector.state.complete=needed;
          testSeal=false;
        }else if(holding){
          sector.challenge.releaseInputs();
        }else if(earned&&(sector.index!==1||sector.branchId))sector.state.elapsed+=step;
        else sector.challenge.tick(step,input,sector.index===0&&!sector.branchId?wall:step);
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
        if(fixForms())return;
        if(talk?.kind==='curse'&&talk.step===0){
          if(elapsed-talk.start>=talk.duration)startSpell();
          return;
        }
        if(isCleared(sector)){
          startClosing();
          return;
        }
        if(interference){
          intervene(sector,sector.state.complete>completed);
          return;
        }
        if(talk?.kind==='turn'&&talk.step===0){
          if(elapsed-talk.start>=talk.duration)startTurn();
          return;
        }
        // Keep the close camera while both players are on the bridge. Announcing
        // a turn here cut the witch off mid-sentence when the warden appeared.
        const crossing=mission?.active?.id==='chain'&&sector.state.trails?.every(t=>t.active||t.done);
        const canTurn=!wardenRound&&!crossing&&sectors.some(other=>other!==sector&&!isCleared(other));
        const dueForTurn=canTurn&&visitTime>=visitLimit()-turnWarning;
        if(spellReady(totalDone())&&(!spellCount||!dueForTurn))announce('curse',curseWarning);
        else if(dueForTurn||canTurn&&(stage!==0||sector.branchId)&&sector.state.complete>visitUnits)announceTurn();
      },
      draw(ctx, result, transform, {snapshot}={}) {
        return window.HellDemoWitch3D.draw(ctx,snapshot??view(result));
      }
    };
  }

  // Presenter autoplay: 'win' follows the room's public prompts, 'lose' fumbles without ever earning progress.
  const seats=['p1','p2'];
  function forgeIntents(view){
    const {state,tools,pads,near}=view, inputs=[{},{}];
    for(let i=0;i<2;i++){
      if(state.flash||state.complete>=view.needed)continue;
      if(!near[i]&&view.prompts[i]?.key){
        const a=state.actors[i], [,[tx,ty]]=forgePath([a.x,a.y],pads[i],a.anvilSide);
        const dx=tx-a.x, dy=ty-a.y, x=Math.abs(dx)>.1?Math.sign(dx):0, y=Math.abs(dy)>.1?Math.sign(dy):0;
        const divisor=x&&y?Math.SQRT2:1;
        Object.assign(inputs[i],{x:x/divisor,y:y/divisor});
      }
      if(near[i]){
        if(state.phase==='turn'&&!view.work.brake&&near.every(Boolean))inputs[i].x=view.work.direction;
        const request=tools[i].request;
        Object.assign(inputs[i],{held:request==='hold',tap:request==='tap'});
      }
    }
    return inputs;
  }
  // The two handles are always cranked in opposite directions, so the turntable never reaches its mark.
  function forgeFumble(view){
    const t=view.state.elapsed;
    return [1,-1].map((sign,i)=>({x:sign*Math.sin(t*1.4+.6),y:.7*Math.cos(t*(1+.3*i)),tap:Math.sin(t*3+i*1.7)>.85}));
  }
  function runePairs(view){
    const rows=Array.from(view.rungs).sort((a,b)=>b.x-a.x).map(r=>r.row);
    return view.plates[1].map((_,right)=>{
      let left=right;
      for(const row of rows){
        if(left===row)left++;
        else if(left===row+1)left--;
      }
      return [left,right];
    });
  }
  function approach(input,actor,[x,y],selection,kind,id,tool){
    const dx=x-actor.x, dy=(y-actor.y)*1.75, d=Math.hypot(dx,dy);
    if(kind&&selection?.kind===kind&&selection.id===id)Object.assign(input,{held:tool.request==='hold',tap:tool.request==='tap'});
    else if(d>.001)Object.assign(input,{x:dx/Math.max(d,3),y:dy/Math.max(d,3)});
  }
  function prisonIntents(view,memory){
    const {state,mission,plates,selected,tools}=view, {actors,trails,seal,ghosts,warden}=state;
    const task=mission.active?.id, inputs=[{},{}];
    const tell=ghosts.find(g=>g.lit);
    if(tell)memory.keeper=tell.id;
    const correct=ghosts.find(g=>g.id===memory.keeper);
    const pair=task==='seal'&&runePairs(view).find(([left,right])=>
      !seal.pairs.some(([l,r])=>l===left||r===right)&&
      (seal.armed[0]===null||seal.armed[0]===left)&&(seal.armed[1]===null||seal.armed[1]===right));
    if(state.lost||state.opening!==null)return inputs;
    inputs.forEach((input,i)=>{
      const trail=trails[i];
      let target, kind, id;
      if(task==='warden'){
        const g=warden.phase==='reveal'&&i?(ghosts[selected[i]?.id]??ghosts.at(-1)):
          warden.phase==='catch'&&!i?correct:warden.phase==='guess'&&i?correct:null;
        if(g){target=[g.x,g.y];kind=task;id=g.id;}
      }else if(task==='seal'&&seal.armed[i]===null&&pair){
        id=pair[i];target=plates[i][id];kind=task;
      }else if(task==='chain'&&trail.active){
        target=trail.points[trail.next];
      }else if(task==='chain'&&trail.next<trail.points.length){
        target=trail.points[0];kind='chainStart';id=i;
      }
      if(target)approach(input,actors[i],target,selected[i],kind,id,tools[i]);
    });
    return inputs;
  }
  // Both seats keep pressing runes that are never ladder partners, so the seal only ever locks.
  function prisonFumble(view){
    const {state,mission,plates,selected,tools}=view, {actors,seal}=state, inputs=[{},{}];
    if(state.lost||state.opening!==null)return inputs;
    if(mission.active?.id!=='seal'){
      const t=state.elapsed;
      return inputs.map((_,i)=>({x:Math.sin(t*1.2+i*2),y:Math.cos(t*.9+i)}));
    }
    const pairs=runePairs(view), k=Math.floor(state.elapsed/4)%pairs.length;
    let right=pairs[(k+1)%pairs.length][1];
    if(seal.hot?.id===right)right=pairs[(k+2)%pairs.length][1];
    const ids=[pairs[k][0],right];
    inputs.forEach((input,i)=>{
      if(seal.armed[i]===null)approach(input,actors[i],plates[i][ids[i]],selected[i],'seal',ids[i],tools[i]);
    });
    return inputs;
  }
  function cartIntents(sector){
    const {state}=sector;
    if(state.phase==='braking'){
      const x=Math.sign(state.brake.targetLane-state.targetLane);
      return [{x,y:1},{x,y:1}];
    }
    if(sector.jumpCue?.ready)return [{y:-1,held:true},{y:-1,held:true}];
    const requests=sector.tools?.map(tool=>tool.request)??sector.toolRequests;
    const inputs=[0,1].map(i=>({y:-1,held:requests[i]==='hold',tap:requests[i]==='tap'}));
    const hazard=sector.next;
    if(hazard?.type==='rock'&&hazard.lanes.includes(state.targetLane))for(const input of inputs)input.x=state.targetLane===0?1:-1;
    return inputs;
  }
  function roomIntents(stage,view,lose,memory){
    if(view.branchId){
      const {p1,p2}=view.autoInput(lose?'lose':'win');
      return [p1,p2];
    }
    if(stage===1)return lose?forgeFumble(view):forgeIntents(view);
    if(stage===2)return lose?prisonFumble(view):prisonIntents(view,memory);
    return lose?[{},{}]:cartIntents(view);
  }
  function autopilot(stage,read){
    const held=[false,false], memory={};
    return mode=>{
      const view=read(), lose=mode!=='win';
      let intents=[{},{}];
      if(stage!==3)intents=roomIntents(stage,view,lose,memory);
      else if(view.phase==='active'){
        const sector=view.sectors[view.stage];
        if(!sector.state.flash&&!sector.state.reset)intents=roomIntents(sector.stage,sector,lose,memory);
      }
      return Object.fromEntries(intents.map(({tap,...controls},i)=>{
        const active=!!(controls.held||tap&&!held[i]), input={...controls,held:active,action:active&&!held[i]};
        held[i]=active;
        return [seats[i],input];
      }));
    };
  }

  function create(stage, incoming, seed, playedModes, options) {
    const forms = weapons.map((weapon,i)=>{
      const item=incoming?.[i]??weapon,form=typeof item==='string'?{id:item}:{id:weapon.id,...item};
      return {...form,name:window.HellFormTools.nameOf(form)};
    });
    if(options?.branchId&&window.HellBranchGames?.get(options.branchId)){
      const game=window.HellBranchGames.create(options.branchId,forms,seed,options);
      if(game)return game;
    }
    if(stage===0)return window.HellRunawayCart.create(forms,seed,options);
    const random = seeded(seed);
    if (stage===3) {
      const battle=bossBattle(forms,seed,playedModes,options);
      battle.autoInput=autopilot(3,()=>battle.view());
      return battle;
    }
    const mode = 0;
    const challenge = builders[stage](mode,forms,random,options?.needed??requirements[stage],false,undefined,options?.duration);
    return {
      ...challenge,
      autoInput:autopilot(stage,()=>challenge.view()),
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

  window.HellDemoB = {create,clocks,forgeLayout,forgePath,trueFinale,fixTiming,fixPose,intrusion};
})();
