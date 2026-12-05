(() => {
  'use strict';

  const start=224,end=432,finish=477;
  const clamp=(value,min=0,max=1)=>Math.max(min,Math.min(max,value));
  const mix=(a,b,t)=>a+(b-a)*t;
  const smooth=t=>t*t*(3-2*t);
  const active=target=>target.visible&&target.status!=='defeated'&&target.status!=='hit';
  const metric=(x,y,shape)=>Math.hypot((x-shape.x)/shape.radiusX,(y-shape.y)/shape.radiusY);
  const eye=(x,y)=>({x,y,targetId:null,state:'idle',feedback:0});
  const strip={left:.04,right:.96,minY:.57,maxY:.83,halfHeight:.047};
  const cartSpeed=2.4, cartContact=.96;
  const slashTolerance=1;

  function course(random) {
    const mirror=random()<.5?-1:1;
    const jitter=()=>.93+random()*.14;
    const pattern=[
      ['goblin',258,.24,.58,.11,.028],
      ['goblin',273,.65,.70,.10,.035],
      ['ghost',283,.72,.33,.10,.050],
      ['bolt',291,.72,.34,.17,.072],
      ['goblin',309,.31,.64,.12,.038],
      ['ghost',320,.55,.30,.14,.062],
      ['goblin',329,.77,.59,.16,.025],
      ['ghost',353,.26,.32,.11,.057],
      ['bolt',364,.26,.34,.19,.053],
      ['goblin',377,.63,.73,.13,.026],
      ['ghost',387,.73,.36,.093,.056],
      ['goblin',391,.37,.65,.11,.043],
      ['skeleton',407,.59,.57,.022,.012],
    ];
    return pattern.map(([type,at,x,y,dx,dy],i)=>{
      const shielded=type==='skeleton',sourceAt=type==='bolt'?at:null;
      const sign=i===3||i===4?-1:1;
      const cart=!sourceAt;
      return {id:`aim-${i}-${type}`,type,at:at+(cart?6:0),sourceAt,cart,rolled:0,crash:0,baseX:.5+(x-.5)*mirror*jitter(),baseY:y,
        motionX:dx*mirror*sign,motionY:dy,phaseOffset:random()*Math.PI*2,shielded,
        role:type==='goblin'?0:1,visible:false,vulnerable:false,armed:false,launched:false,pending:0,
        status:'warning',fade:1,progress:0,charge:0,hit:false,blocked:false};
    });
  }

  function create(random,{meleeRange=6.35,blade='sword',wand='wand',emit=()=>{},damage=()=>{}}={}) {
    const targets=course(random),goal=targets.at(-1);
    const aim=[eye(.50,.68),eye(.63,.39)], cooldown=[0,0];
    const slashRange=meleeRange*.63,windup=.075;
    const band={...strip,...(blade==='shield'?{left:.025,right:.975,halfHeight:.062}:blade==='barrel'?
      {left:.064,right:.936,halfHeight:.039}:null)};
    const slashMetric=(y,shape)=>shape.x>=band.left&&shape.x<=band.right?Math.abs(y-shape.y)/band.halfHeight:Infinity;
    const wandRange=wand==='bellows'?20:wand==='bucket'?24:23, spread=wand==='bellows'?1.30:wand==='bucket'?1.53:1;
    const velocity=wand==='bellows'?90:wand==='bucket'?51:65;
    const shots=[],strikes=[],bursts=[];
    let time=0,serial=0,distance=start;

    function position(target) {
      const {type,role,shielded}=target;
      let ahead=target.at-distance;
      if(type==='bolt')ahead=target.launched?ahead:25;
      const ratio=type==='bolt'?1-clamp(ahead/25):1-clamp(ahead/(type==='ghost'?29:32));
      target.ahead=ahead;
      target.depth=Math.max(1.55,ahead+1.65);
      target.progress=ratio;
      if(type==='ghost'){
        target.x=target.baseX+target.motionX*Math.sin(time*1.52+target.phaseOffset);
        target.y=target.baseY+target.motionY*Math.sin(time*2.32+target.phaseOffset);
      }else if(type==='bolt'){
        target.x=mix(target.baseX,mix(.50,target.baseX,.34),smooth(ratio));
        target.y=target.baseY+target.motionY*smooth(ratio)+.11*ratio;
      }else{
        target.x=target.baseX+target.motionX*smooth(ratio)*.54;
        target.y=target.baseY+target.motionY*Math.sin(ratio*Math.PI*.84);
      }
      const radii=type==='bolt'?[.082,.105]:type==='ghost'?[.081,.103]:shielded?[.084,.109]:[.075,.100];
      target.radiusX=radii[0];target.radiusY=radii[1];
      const label=type==='bolt'?'bolt':type==='ghost'?'core':shielded?'shield':'torso';
      const twist=target.baseX<.5?1:-1;
      const x=target.x+(shielded?.070:-.026*Number(role===0))*twist;
      const y=target.y+(shielded?.018:role===0?.050:0);
      target.weak={x,y,radiusX:target.radiusX,radiusY:target.radiusY,label};
    }

    function updateTargets(dt,speed) {
      for(const target of targets){
        target.crash=Math.max(0,target.crash-dt*2.45);
        if(target.status==='defeated'||target.status==='hit'){
          target.fade=Math.max(0,target.fade-dt*2.45);
          if(target.fade>0)position(target);
          continue;
        }
        if(target.type==='bolt'){
          if(distance<target.sourceAt)continue;
          target.visible=true;
          if(!target.launched){
            target.charge+=dt;
            if(target.charge>=.86){
              target.launched=true;
              target.at=distance+25;
              position(target);
              emit('hostileShot',target,1,geometry(target));
            }
          }else target.at-=dt*7.1;
        }else if(distance>=start+10&&target.at-distance<=30){
          target.visible=true;
        }
        if(!target.visible)continue;
        if(target.cart&&!target.blocked){
          const roll=Math.min(dt*cartSpeed,Math.max(0,target.at-distance-(target===goal?.91:0)));
          target.at-=roll;
          target.rolled+=roll;
        }
        position(target);
        const {role,type,ahead,launched,shielded}=target;
        const inRange=role===0?ahead<=slashRange:type==='bolt'?launched&&(wand==='wand'||ahead<=wandRange):ahead<=wandRange;
        target.vulnerable=inRange;
        target.armed=inRange||role===0&&ahead<=slashRange+(speed+cartSpeed)*windup;
        target.status=shielded?'shielded':inRange?'vulnerable':type==='bolt'&&!launched||ahead>23?'warning':'incoming';
      }
    }

    function pick(player,x,y,test=()=>true) {
      let nearest=null,best=Infinity;
      for(const target of targets){
        if(!active(target)||target.role!==player||!test(target))continue;
        const score=player?metric(x,y,target.weak):slashMetric(y,target.weak);
        if(score>=best||(player?score>=1.15*spread:score>slashTolerance))continue;
        nearest=target;best=score;
      }
      return nearest;
    }

    const targetById=id=>id&&targets.find(target=>target.id===id);
    const geometry=target=>({x:target.weak.x,y:target.weak.y,depth:target.depth,ahead:target.ahead});

    function feedback(player,hit) {
      aim[player].state=hit?'hit':'miss';
      aim[player].feedback=.23;
    }

    function battleBurst(target,player,type,hit) {
      const {x,y,depth}=geometry(target);
      bursts.push({id:++serial,x,y,depth,type,progress:0,role:player,hit});
    }

    function impact(target,player) {
      feedback(player,true);
      battleBurst(target,player,target.shielded?'shield':target.type,true);
      emit('aimImpact',target,player,geometry(target));
      if(target.shielded){
        const oldPoint=geometry(target);
        target.shielded=false;
        target.role=0;
        target.vulnerable=target.ahead<=slashRange;
        target.armed=target.vulnerable;
        target.status=target.vulnerable?'vulnerable':'incoming';
        position(target);
        emit('aimShield',target,player,oldPoint);
      }else{
        target.hit=true;target.status='defeated';target.fade=1;
        target.vulnerable=target.armed=false;
        emit(target.type==='bolt'?'intercept':'aimBreak',target,player,geometry(target));
      }
    }

    function advanceAttacks(dt) {
      for(const strike of strikes){
        strike.age+=dt;
        if(strike.phase!=='windup'||strike.age<windup)continue;
        const target=targetById(strike.targetId);
        if(target)target.pending--;
        if(target&&active(target)&&target.role===0&&target.vulnerable&&slashMetric(strike.y,target.weak)<=slashTolerance){
          strike.hit=true;strike.phase='strike';strike.x=target.weak.x;strike.depth=target.depth;
          impact(target,0);
        }else{
          strike.phase='miss';feedback(0,false);
          emit('aimMiss',target,0,{x:strike.x,y:strike.y,depth:strike.depth});
        }
      }
      for(const shot of shots){
        shot.age+=dt;
        if(shot.phase!=='flight')continue;
        const target=targetById(shot.targetId);
        shot.progress=clamp(shot.age/shot.duration);
        shot.x=mix(shot.from.x,shot.to.x,shot.progress);
        shot.y=mix(shot.from.y,shot.to.y,shot.progress);
        shot.depth=mix(shot.from.depth,shot.to.depth,shot.progress);
        if(shot.progress<1)continue;
        if(target)target.pending--;
        shot.hit=!!(target&&active(target)&&target.role===1&&target.vulnerable&&metric(shot.to.x,shot.to.y,target.weak)<=1.24*spread);
        shot.phase=shot.hit?'impact':'miss';
        if(shot.hit)impact(target,1);
        else {feedback(1,false);emit('aimMiss',target,1,{x:shot.to.x,y:shot.to.y,depth:shot.depth});}
      }
      for(const [list,life] of [[strikes,strike=>strike.duration],[shots,shot=>shot.duration+.24]]){
        for(let i=list.length-1;i>=0;i--)if(list[i].age>=life(list[i]))list.splice(i,1);
      }
      for(let i=bursts.length-1;i>=0;i--){
        bursts[i].progress+=dt*3.4;
        if(bursts[i].progress>=1)bursts.splice(i,1);
      }
    }

    function shoot(player,speed) {
      if(cooldown[player]>0)return;
      const {x,y}=aim[player],target=pick(player,x,y,target=>target.armed&&!target.pending),targetId=target?.id??null;
      if(target)target.pending++;
      cooldown[player]=player?.23:.25;
      if(player===0){
        const depth=target?.depth??5.4;
        strikes.push({id:++serial,x,y,depth,age:0,duration:.51,hit:false,phase:'windup',targetId,form:blade});
        emit('aimSwing',target,0,{x,y,depth});
      }else{
        const depth=target?.depth??23;
        const from={x:.68,y:.89,depth:1.6};
        const duration=clamp((depth-from.depth)/velocity,.11,wand==='bucket'?.51:.38);
        const to={x,y,depth:Math.max(1.55,depth-(speed+(target?.type==='bolt'?7.1:cartSpeed))*duration)};
        shots.push({id:++serial,x:from.x,y:from.y,depth:from.depth,from,to,age:0,duration,progress:0,hit:false,phase:'flight',targetId,form:wand});
        emit('aimShot',target,1,{x,y,depth,duration});
      }
    }

    function collisions() {
      for(const target of targets){
        if(!active(target)||target.ahead>cartContact||target.type==='bolt'&&!target.launched)continue;
        if(target===goal){
          if(target.blocked)continue;
          target.blocked=true;
          emit('aimBlock',target,null,geometry(target));
        }else{
          target.status='hit';target.vulnerable=target.armed=false;target.fade=1;
        }
        if(target.cart)target.crash=1;
        else battleBurst(target,target.role,'danger',false);
        damage(target);
      }
    }

    function step(dt,travel,speed,p1,p2) {
      time+=dt;distance=travel;
      updateTargets(dt,speed);
      advanceAttacks(dt);
      for(const [player,input] of [p1,p2].entries()){
        const reticle=aim[player];
        cooldown[player]=Math.max(0,cooldown[player]-dt);
        reticle.feedback=Math.max(0,reticle.feedback-dt);
        const x=player?clamp(Number(input?.x)||0,-1,1):0,y=clamp(Number(input?.y)||0,-1,1);
        const step=dt/Math.max(1,Math.hypot(x,y));
        if(player)reticle.x=clamp(reticle.x+x*step*.57,.045,.955);
        reticle.y=clamp(reticle.y+y*step*.64,player?.072:band.minY,player?.928:band.maxY);
        if(input?.action)shoot(player,speed);
        const target=pick(player,reticle.x,reticle.y,target=>target.armed&&!target.pending)??pick(player,reticle.x,reticle.y);
        reticle.targetId=target?.id??null;
        if(!reticle.feedback)reticle.state=target?(target.armed?'ready':'acquired'):'idle';
      }
      collisions();
    }

    return {
      step,
      limit(travel){return goal.status==='defeated'?travel:Math.min(travel,goal.at-.91);},
      requests(){return aim.map(({x,y},i)=>pick(i,x,y,target=>!target.pending&&target.armed)?'tap':null);},
      view(on){
        return {active:on,aim:aim.map((reticle,i)=>i?{...reticle,spread}:{...reticle,reach:slashRange,
          band:{left:band.left,right:band.right,top:reticle.y-band.halfHeight,bottom:reticle.y+band.halfHeight}}),
          targets:targets.filter(target=>target.visible&&target.fade>0).map(target=>({...target})),
          shots:shots.map(shot=>({...shot})),strikes:strikes.map(strike=>({...strike})),bursts:bursts.map(burst=>({...burst})),
          progress:targets.filter(target=>target.status==='defeated').length/targets.length,finalCleared:goal.status==='defeated'};
      },
    };
  }

  window.HellCartCrossfire=Object.freeze({create,start,end,finish});
})();
