(() => {
  'use strict';

  const TUNING={
    shared:{speed:[168,174],bossDuration:32,guideMargin:20,stagger:.55,push:62,grace:.64},
    bladePrism:{duration:42,reach:84,beam:[71,252],focus:8.65,drain:.11,recoil:.86,
      orbit:106,shadowOrbit:80,shadowRadius:19,shadowSpeed:.7,acceleration:.16,sway:[27,14]},
    runeAnvil:{duration:40,pad:54,drift:[20,25,30],raise:4.95,decay:.42,converge:2.95,acceleration:.46,
      sweet:[1.05,.89,.74],resummon:1.35,reset:.55},
    blinkSlash:{duration:41,speed:[96,150],launch:53,launchOffset:276,back:50,standOff:136,clearance:105,
      portal:[8,7.6,7.2],dash:.56,patrol:.79,acceleration:.24,swing:[52,68],trailInterval:[1.58,1.36,1.18],trailLife:2.25,curse:33,front:80,block:.7},
    meteorParry:{duration:44,fall:10.5,acceleration:.62,catchWindow:[2.45,2.2,1.95],catchRadius:63,parry:38,offset:124,
      suspend:2.28,grip:[3.6,3,2.4],flight:.68,blast:162,reset:.88,sweep:.73,sweepGain:.21,drift:[177,53]},
    twinSeal:{duration:43,pad:50,resonate:5.8,release:.14,hit:.065,knockback:38,stun:.32,
      ray:238,width:17,sweep:.53,acceleration:.16,doubleAt:2},
  };
  const TAU=2*Math.PI,center=[480,315],bounds=[165,795,180,455];
  const {shared}=TUNING;
  const root=typeof window==='undefined'?globalThis:window;
  root.HellBranchGames.registerSuccess(({walk,steer,at,gap,unit,segmentGap,clamp,wait,act,tool,moveKeys,actionKeys})=>{
    const radial=([x,y],a,r)=>[x+Math.cos(a)*r,y+Math.sin(a)*r];
    const mix=(a,b,k)=>a.map((v,i)=>v+(b[i]-v)*k);
    const limit=([x,y])=>[clamp(x,bounds[0],bounds[1]),clamp(y,bounds[2],bounds[3])];
    const place=(a,[x,y])=>{a.x=x;a.y=y;};

    function game(g,info,make){
      const {state:s,random,audio,notice,score}=g,r=TUNING[info.id];
      const start=random()<.5?-1:1;
      const actors=s.actors=[g.actor(240,415,0),g.actor(720,415,1)];
      const near=(i,p,radius)=>!actors[i].stun&&gap(at(actors[i]),p)<=radius;
      const face=(i,p)=>{const a=actors[i];a.facing=unit(p[0]-a.x,p[1]-a.y);};
      function hurt(i,from,label,duration=shared.stagger,push=shared.push){
        const a=actors[i],dx=a.x-from[0],dy=a.y-from[1];
        const [x,y]=unit(dx||(!dy?(i?1:-1):0),dy);
        place(a,limit([a.x+x*push,a.y+y*push]));
        Object.assign(a,{stun:duration,grace:duration+shared.grace,motion:'recoil',action:1,moving:false});
        notice(i,label,at(a),false);audio.emit('hit');
      }
      function guide(i,goal,arrived,label,ready=true,hold=false,carry=false){
        if(actors[i].stun)return carry?act(i,'계속 꾹!',true):wait(i,actionKeys[i],'잠깐!');
        if(!arrived)return {player:i,key:moveKeys[i],spot:goal,label,hold:carry,carryKey:carry?actionKeys[i]:null};
        return ready?act(i,label,hold):wait(i,actionKeys[i],label,null,hold);
      }
      function engage(i,on,target){
        if(!on||actors[i].stun)return;
        face(i,target);
        actors[i].motion='charge';actors[i].action=.82;
      }
      function strike(target){
        face(0,target);actors[0].motion='strike';actors[0].action=1;
        s.slash={at:s.elapsed,from:at(actors[0]),to:target};
      }
      const board=make({g,s,r,actors,near,face,hurt,guide,engage,strike,random,audio,notice,score});
      function nextRound(){
        Object.assign(s,{age:0,side:start*(s.round%2?-1:1),level:s.round,charge:0,ready:false,slash:null,casting:false});
        for(const a of actors)Object.assign(a,{stun:0,grace:0,action:0,motion:'idle',moving:false});
        board.layout();
      }
      nextRound();
      function step(dt,inputs,paused){
        if(paused)return;
        s.age+=dt;
        actors.forEach((a,i)=>{
          a.grace=Math.max(0,a.grace-dt);
          a.stun=Math.max(0,a.stun-dt);
          if(a.stun)return;
          walk(a,inputs[i],(r.speed??shared.speed)[i]*g.parts()[i].speedScale,dt,bounds,false);
          if(inputs[i].action)a.motion='strike';
        });
        board.step(dt,inputs[0],inputs[1]);
      }
      function auto(mode){
        if(s.flash||mode==='lose')return [{},{}];
        return board.prompts().map((p,i)=>p.wait?{}:p.spot?{...steer(actors[i],p.spot),hold:p.hold}:
          p.hold?{hold:true}:{tap:true});
      }
      return {rule:info.title,verb:info.objective,nextRound,step,auto,prompts:board.prompts,
        detail:()=>`${s.complete}/${s.needed} · ${Math.floor(s.charge*100)}%`,
        tools:()=>[tool(board.together?'hold':'tap',board.together?s.casting:s.ready,s.charge),
          tool(board.blink?'tap':'hold',s.casting,s.charge)]};
    }

    function bladePrism({g,s,r,actors,near,hurt,guide,engage,strike,random,audio,score}){
      const point=()=>{
        const a=s.phase+s.age*(r.shadowSpeed+s.level*r.acceleration);
        s.target=[480+s.side*157+r.sway[0]*Math.sin(a),315+r.sway[1]*Math.cos(a)];
        s.shadows=Array.from({length:s.level+1},(_,j)=>radial(s.target,a+j*TAU/(s.level+1),r.shadowOrbit));
        s.goals=[[s.target[0]+s.side*53,s.target[1]+16],radial(s.target,a+Math.PI/(s.level+1),r.orbit)];
      };
      const close=()=>near(0,s.target,r.reach);
      function layout(){
        s.phase=random()*TAU;s.blocked=false;s.shadowRadius=r.shadowRadius;
        point();
      }
      function step(dt,p,q){
        point();
        const source=at(actors[1]),distance=gap(source,s.target);
        s.casting=!s.ready&&q.held&&distance>=r.beam[0]&&distance<=r.beam[1];
        s.blocked=s.casting&&s.shadows.some(o=>segmentGap(o,source,s.target)<r.shadowRadius);
        engage(1,s.casting,s.target);
        if(!s.ready){
          s.charge=clamp(s.charge+dt*(s.casting&&!s.blocked?g.parts()[1].actionSpeed/r.focus:-r.drain),0,1);
          if(s.charge===1){s.ready=true;audio.emit('spell');}
        }
        if(p.action&&close()){
          strike(s.target);
          if(s.ready){audio.emit('wardBreak');score(s.target);}
          else hurt(0,s.target,'튕김!',r.recoil);
        }
      }
      function prompts(){
        return [guide(0,s.goals[0],close(),'금빛에 베기',s.ready),
          guide(1,s.goals[1],s.ready||near(1,s.goals[1],shared.guideMargin),s.blocked?'그림자 피해!':'빛 쏘기',!s.ready,true,true)];
      }
      return {layout,step,prompts};
    }

    function runeAnvil({g,s,r,actors,near,guide,engage,strike,random,audio,notice,score}){
      function layout(){
        const y=52+random()*32;
        s.target=center;s.goals=[[480+s.side*184,315+y],[480-s.side*184,315-y]];
        s.pad=r.pad;s.delay=0;s.timing=0;s.raised=false;s.lift=r.raise;
        s.converge=r.converge-r.acceleration*s.level;
      }
      const on=i=>near(i,s.goals[i],r.pad);
      function shatter(){
        s.delay=r.reset;s.ready=false;s.timing=0;s.raised=false;s.charge=0;s.lift=r.resummon;
        notice(0,'다시!',center,false);audio.emit('hit');
      }
      function step(dt,p,q){
        s.delay=Math.max(0,s.delay-dt);
        s.casting=!s.delay&&q.held&&on(1);
        if(s.casting){
          const a=actors[1], drift=dt*r.drift[s.level];
          const x=q.x||0,y=q.y||0;
          // Slow steering on the rune without pulling the caster toward its center.
          const brake=dt*shared.speed[1]*g.parts()[1].speedScale*(1-shared.guideMargin/r.pad)/Math.max(1,Math.hypot(x,y));
          place(a,limit([a.x-x*brake+drift*s.side,a.y-y*brake+drift*Math.cos(s.age)]));
          engage(1,true,center);
        }
        if(!s.raised){
          s.charge=clamp(s.charge+dt*(s.casting?g.parts()[1].actionSpeed/s.lift:-r.decay),0,1);
          if(s.charge===1){s.raised=true;audio.emit('spell');}
        }else if(s.casting){
          s.charge=1;
          s.timing+=dt/s.converge;
          if(s.timing>=1&&!s.ready){s.ready=true;audio.emit('forgeClang');}
          if(s.timing>1+r.sweet[s.level]/s.converge)shatter();
        }else{
          s.charge=Math.max(0,s.charge-dt*r.decay);
          if(s.charge<1-r.decay*r.reset)shatter();
        }
        if(p.action&&on(0)&&!s.delay){
          strike(center);
          if(s.ready&&s.casting){audio.emit('wardBreak');score(center);}
          else if(s.charge>0)shatter();
        }
      }
      return {layout,step,prompts:()=>[
        guide(0,s.goals[0],on(0),'고리 맞춰!',s.ready&&s.casting),
        guide(1,s.goals[1],near(1,s.goals[1],shared.guideMargin),'룬 띄우기',!s.delay,true,true)]};
    }

    function blinkSlash({s,r,actors,near,hurt,guide,engage,strike,random,audio,score}){
      function patrol(){
        const a=s.phase+s.age*(r.patrol+r.acceleration*s.level);
        s.target=[480+s.side*121+r.swing[0]*Math.cos(a),315+r.swing[1]*Math.sin(a)];
        s.goals=[s.launch,[s.target[0]+s.side*r.standOff,s.target[1]]];
      }
      function layout(){
        s.portal=0;s.flight=null;s.phase=random()*TAU;s.trails=[];s.drop=r.trailInterval[s.level];
        s.launch=[480-s.side*r.launchOffset,225+random()*175];s.pad=r.launch;s.back=r.back;s.curse=r.curse;
        if(!s.elapsed){
          place(actors[0],[480+s.side*r.launchOffset,415]);place(actors[1],[480-s.side*r.launchOffset,415]);
        }
        patrol();
      }
      const behind=()=>near(1,s.goals[1],r.back)&&(actors[1].x-s.target[0])*s.side>=r.clearance;
      const aligned=()=>near(0,s.launch,r.launch);
      function clearKnight(){
        const wand=actors[1],[x,y]=s.target;
        const dx=(wand.x-x)*s.side;
        if(Math.abs(dx)>=r.clearance||Math.abs(wand.y-y)>=r.front)return;
        if(dx>=0)wand.x=x+s.side*r.clearance;
        else wand.y=clamp(y+(wand.y<y?-1:1)*r.front,bounds[2],bounds[3]);
      }
      function step(dt,p,q){
        if(s.flight){
          clearKnight();
          const f=s.flight;
          f.k=Math.min(1,f.k+dt/r.dash);
          place(actors[0],f.k<.4?mix(f.start,f.via,f.k/.4):mix(f.via,f.end,(f.k-.4)/.6));
          actors[0].motion='strike';actors[0].action=1-f.k*.65;
          if(f.k===1){audio.emit('wardBreak');score(s.target);}
          return;
        }
        s.portal=Math.max(0,s.portal-dt);
        s.trails=s.trails.filter(o=>s.age-o.at<r.trailLife);
        if(!s.portal)patrol();
        clearKnight();
        if(!s.portal){
          if(s.age>=s.drop){
            s.trails.push({point:s.target,at:s.age});
            s.drop=s.age+r.trailInterval[s.level];
          }
          if(q.action&&behind()){
            s.portal=r.portal[s.level];audio.emit('spell');
          }
        }
        actors.forEach((a,i)=>{
          const hit=s.trails.find(o=>near(i,o.point,r.curse));
          if(hit&&!a.grace)hurt(i,hit.point,'저주!');
        });
        s.casting=s.ready=!!s.portal;s.charge=s.portal/r.portal[s.level];
        engage(1,s.casting,s.goals[1]);
        if(p.action&&!actors[0].stun){
          strike(s.target);
          if(s.portal&&aligned()){
            s.flight={start:at(actors[0]),via:s.goals[1],end:[s.launch[0],s.target[1]],k:0};
            audio.emit('forgeClang');
          }else if(near(0,s.target,r.front))hurt(0,s.target,'방패!',r.block);
        }
      }
      function prompts(){
        return [guide(0,s.launch,!s.portal||aligned(),'도약 참격',!!s.portal&&!s.flight),
          guide(1,s.goals[1],!!s.portal||behind(),'등 뒤 포탈',!s.portal)];
      }
      return {layout,step,prompts,blink:true};
    }

    function meteorParry({s,r,actors,near,hurt,guide,engage,strike,random,audio,score}){
      function layout(){
        s.pad=r.catchRadius;s.blast=r.blast;s.fallTime=r.fall-r.acceleration*s.level;
        s.fall=0;s.delay=0;s.grip=0;s.flight=null;s.ready=false;s.charge=0;s.casting=false;
        s.phase=random()*TAU;sigil();shadow();
      }
      function sigil(){s.sigil=[480+230*Math.sin(s.phase+s.age*(r.sweep+s.level*r.sweepGain)),193];}
      function shadow(){
        const k=Math.min(1,s.fall/(1-r.catchWindow[s.level]/s.fallTime)),a=s.phase+k*TAU;
        s.target=[480+s.side*r.drift[0]*Math.cos(a),345+r.drift[1]*Math.sin(a)];
        s.goals=[[s.target[0]-s.side*r.offset,s.target[1]],s.target];
      }
      const catching=()=>near(1,s.target,r.catchRadius),close=()=>near(0,s.goals[0],r.parry);
      function step(dt,p,q){
        sigil();
        if(s.flight){
          s.flight.k=Math.min(1,s.flight.k+dt/r.flight);
          s.flight.point=mix(s.target,s.sigil,s.flight.k);
          if(s.flight.k===1){audio.emit('wardBreak');score(s.sigil);}
          return;
        }
        if(s.delay){
          s.delay=Math.max(0,s.delay-dt);
          if(!s.delay){s.side*=-1;layout();}
          return;
        }
        s.casting=q.held&&catching();
        engage(1,s.casting,s.target);
        if(s.casting&&s.fall>=1-r.catchWindow[s.level]/s.fallTime){
          place(actors[1],mix(at(actors[1]),s.target,1-Math.exp(-dt*4)));
          if(close())place(actors[0],mix(at(actors[0]),s.goals[0],1-Math.exp(-dt*4)));
          s.charge=Math.min(1,s.charge+dt/r.suspend);
          if(s.charge===1&&!s.ready){s.ready=true;audio.emit('spell');}
          if(s.ready)s.grip+=dt;
        }else{
          s.fall=Math.min(1,s.fall+dt/s.fallTime);
          shadow();
          s.ready=false;s.charge=0;s.grip=0;
        }
        if(s.fall===1||s.grip>=r.grip[s.level]){
          s.delay=r.reset;s.ready=false;s.casting=false;
          audio.emit('hit');
          actors.forEach((a,i)=>{if(near(i,s.target,r.blast))hurt(i,s.target,'펑!');});
        }else if(p.action&&close()&&s.ready){
          strike(s.target);s.flight={k:0,point:s.target};audio.emit('forgeClang');
        }
      }
      return {layout,step,prompts:()=>[
        guide(0,s.goals[0],close(),'옆에서 유성 반사',s.ready&&!s.flight),
        guide(1,s.target,catching(),'유성 받기',!s.delay&&!s.flight,true)]};
    }

    function twinSeal({g,s,r,actors,near,hurt,guide,engage,random,audio,score}){
      function rays(){
        const a=s.phase+s.age*(r.sweep+s.level*r.acceleration);
        const end=angle=>radial(center,angle,Math.min(r.ray,(center[1]-bounds[2])/Math.abs(Math.sin(angle))));
        s.rays=[end(a)];
        if(s.level>=r.doubleAt)s.rays.push(end(a+Math.PI));
      }
      function layout(){
        const a=(s.side>0?0:Math.PI)+(random()-.5)*.82;
        s.target=center;s.goals=[radial(center,a,216),radial(center,a+Math.PI,216)];
        s.phase=a-.83;s.pad=r.pad;s.width=r.width;rays();
      }
      const on=i=>near(i,s.goals[i],r.pad);
      function step(dt,p,q){
        rays();
        for(const [i,key] of [p,q].entries()){
          if(on(i)&&key.held)place(actors[i],mix(at(actors[i]),s.goals[i],1-Math.exp(-dt*3)));
        }
        actors.forEach((a,i)=>{
          if(a.grace||!s.rays.some(end=>segmentGap(at(a),center,end)<r.width))return;
          hurt(i,center,'찌릿!',r.stun,r.knockback);s.charge=Math.max(0,s.charge-r.hit);
        });
        const left=on(0)&&p.held,right=on(1)&&q.held;
        engage(0,left,center);engage(1,right,center);
        s.casting=left&&right;
        const rate=Math.min(...g.parts().map(part=>part.actionSpeed))/r.resonate;
        s.charge=clamp(s.charge+dt*(s.casting?rate:-r.release),0,1);
        if(s.charge===1){s.ready=true;audio.emit('wardBreak');score(center);}
      }
      return {layout,step,together:true,prompts:()=>s.goals.map((p,i)=>guide(i,p,on(i),'함께 꾹!',true,true,true))};
    }

    return [
      ['bladePrism',bladePrism,1,'마력 거울 베기','유리 회랑','crystal','그림자 피해 금빛 결정 깨기','금빛에 SPACE','ENTER 꾹 · 빛 쏘기'],
      ['runeAnvil',runeAnvil,2,'룬 검기 단조','별빛 제단','sword','고리가 겹칠 때 베기','고리에 SPACE','룬 위에서 ENTER 꾹'],
      ['blinkSlash',blinkSlash,1,'공간 도약 참격','시공 회랑','wand','등 뒤에 포탈 열고 도약!','금빛 원에서 SPACE','등 뒤에서 ENTER'],
      ['meteorParry',meteorParry,2,'유성 반사 협공','달빛 옥상','ward','유성을 잡아 마녀에게 반사!','금빛에 SPACE','유성 아래 ENTER 꾹'],
      ['twinSeal',twinSeal,1,'검·마 쌍인 결계','성소 중앙','flame','빛줄기 피해 함께 꾹!','검 문양 SPACE 꾹','마법 문양 ENTER 꾹'],
    ].map(([id,make,stage,title,routeName,icon,objective,sword,wand],cycle)=>{
      const info={id,stage,cycle,title,routeName,icon,objective,briefRoles:[sword,wand],
        duration:TUNING[id].duration,bossDuration:shared.bossDuration};
      return {...info,build:g=>game(g,info,make)};
    });
  });
})();
