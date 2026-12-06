(() => {
  'use strict';

  const start=224,end=422,finish=454;
  const clamp=(value,min=0,max=1)=>Math.max(min,Math.min(max,value));
  const mix=(a,b,t)=>a+(b-a)*t;
  const smooth=t=>t*t*(3-2*t);
  const active=target=>target.visible&&target.fade>0&&!['defeated','hit','passing'].includes(target.status);
  const urgent=target=>target?.eta<.85;
  const metric=(x,y,shape)=>Math.hypot((x-shape.x)/shape.radiusX,(y-shape.y)/shape.radiusY);
  const eye=(x,y)=>({x,y,targetId:null,state:'idle',feedback:0});
  const cartSpeed=2.4, cartContact=.96, passDistance=3.4, warningRange=50, boltSpeed=7.1, boltFlight=25, chargeTime=1.35;
  const attackLead=2.4, wandTolerance=1.56, cursorAspect=1.5;
  const aliases={anvil:'shield',cart:'barrel',tongs:'rope',chain:'rope'};
  const lightDuration=.82, lightThreshold=.36, hammerWindup=.16;
  // Screen offset of one rail at depth 1 for the cockpit camera in
  // runaway-cart-3d.js (rail spacing 2.98, fov 68.6, 16:9 field).
  const railScreen=2.98/Math.tan(68.6*Math.PI/360)/(2*16/9);
  const formEvents={hammer:'formHammer',lantern:'formLantern',crystal:'formCrystal',key:'formKey'};
  const forms={
    sword:{label:'베기'},
    wand:{label:'마법 발사'},
    pickaxe:{label:'곡괭이 내려치기',reach:1.6},
    hammer:{label:'망치 충격파',reach:.8,lane:1.08,cursor:.112,cooldown:.65},
    rope:{label:'밧줄 올가미',reach:3,range:3,spread:1.32,lane:1.13,mark:'tether',cursor:.110},
    shield:{label:'이지스 방패 밀기',reach:.7,lane:.78,cursor:.105},
    barrel:{label:'통 굴려 들이받기',reach:2.4,lane:.49,cursor:.108},
    torch:{label:'불꽃 파동',range:-10,spread:1.48,speed:1.34,mark:'burn'},
    bucket:{label:'물보라 파동',lane:.84,range:1,spread:1.53,speed:.78,mark:'douse',cursor:.108},
    lantern:{label:'랜턴 탐조광',range:1,spread:2.3,mark:'expose',cooldown:1.12},
    crystal:{label:'결정 연쇄 굴절',range:2,spread:1.08,cooldown:.46},
    key:{label:'봉인 해제탄',range:3,lane:.28,spread:.8,speed:5},
  };
  const formId=(form,player=0)=>{
    const id=typeof form==='string'?form:form?.id;
    return Object.hasOwn(aliases,id)?aliases[id]:Object.hasOwn(forms,id)?id:player?'wand':'sword';
  };
  const profile=(form,player)=>forms[formId(form,player)];
  const breaksRock=form=>form==='pickaxe'||form==='hammer';
  const mark=(target,form,time)=>Object.assign(target,{tagUntil:time+5,tagForm:form,
    burnUntil:form==='torch'?time+5:0,douseUntil:form==='bucket'?time+5:0});
  const illuminated=(target,time)=>target.exposedUntil>time;
  const approachScale=(target,time)=>illuminated(target,time)?.46:target.douseUntil>time?.40:1;
  function illuminate(target,time,dt){
    if(!illuminated(target,time))target.light=0;
    target.exposed=true;
    target.exposedUntil=time+2.6;
    if(!target.shielded&&target.type!=='ghost'&&target.type!=='ward'&&target.type!=='bolt')return false;
    target.light=(target.light??0)+dt;
    return target.light>=lightThreshold;
  }
  const combo=(target,form,time)=>target.douseUntil>time?'quenchSteam':target.burnUntil>time?'ignition':
    illuminated(target,time)?'critical':
    target.tagUntil>time?(form==='rope'||target.tagForm==='rope'?'tether':form==='pickaxe'?'shatter':null):null;
  const rangedSpecial=(target,form)=>target.type==='bolt'&&form==='key'||form==='crystal'&&
    (target.role===1||target.type==='goblin'||target.type==='monster');

  function prismChain(first,candidates,metric){
    if(!first)return [];
    const hits=[first];
    while(hits.length<3){
      const source=hits.at(-1);
      const next=candidates.filter(target=>!hits.includes(target)).sort((a,b)=>metric(source,a)-metric(source,b))[0];
      if(!next)break;
      hits.push(next);
    }
    return hits;
  }


  function course(random) {
    const mirror=random()<.5?-1:1;
    const jitter=()=>.93+random()*.14;
    const pattern=[
      ['goblin',258,0,.58,.11,.028],
      ['goblin',264,1,.70,.10,.035],
      ['ghost',283,2,.33,.10,.050],
      ['bolt',291,1,.34,.17,.072],
      ['goblin',309,0,.64,.12,.038],
      ['ghost',320,2,.30,.14,.062],
      ['goblin',329,1,.59,.16,.025],
      ['ghost',353,1,.32,.11,.057],
      ['bolt',364,0,.34,.19,.053],
      ['goblin',377,2,.73,.13,.026],
      ['ghost',387,0,.36,.093,.056],
      ['goblin',391,1,.65,.11,.043],
      ['skeleton',407,null,.57,.022,.012],
    ];
    const targets=pattern.map(([type,at,rail,y,dx,dy],i)=>{
      const shielded=type==='skeleton',sourceAt=type==='bolt'?at:null;
      const sign=i===3||i===4?-1:1;
      const cart=!sourceAt;
      const lane=rail===null?null:1+(rail-1)*mirror;
      const variation=jitter();
      return {id:`aim-${i}-${type}`,type,at:at+(cart?6:0),lane,sourceAt,cart,rolled:0,crash:0,baseX:.5+.09*mirror*variation,baseY:y,
        motionX:dx*mirror*sign*variation,motionY:dy,phaseOffset:random()*Math.PI*2,shielded,
        role:type==='goblin'?0:1,visible:false,vulnerable:false,armed:false,launched:false,pending:0,
        status:'warning',fade:1,progress:0,charge:0,hit:false,blocked:false};
    });
    // Tunnel-side debris is destructible, but does not block the running rails.
    const first=targets[0];
    targets.unshift({...first,id:'aim-rock',type:'rock',lane:null,at:first.at+.6,baseX:first.lane===0?.09:.91,
      baseY:.675,motionX:0,motionY:0,cart:false});
    return targets;
  }

  function create(random,{meleeRange=6.35,blade='sword',wand='wand',emit=()=>{},damage=()=>{}}={}) {
    const targets=course(random),goal=targets.at(-1);
    const aim=[eye(.50,.68),eye(.63,.39)], cooldown=[0,0];
    const windup=.075;
    const windupFor=form=>form==='hammer'?hammerWindup:windup;
    const slashRange=form=>meleeRange+7+(profile(form).reach??0);
    const wandRange=form=>25+(profile(form,1).range??0);
    const cursor=form=>{
      const radiusX=profile(form).cursor??.102;
      return {radiusX,radiusY:radiusX*aspect/cursorAspect,aspect:cursorAspect};
    };
    const slashMetric=(x,y,shape,form)=>metric(shape.x,shape.y,{x,y,...cursor(form)});
    const rangedMetric=(x,y,target,form)=>metric(x,y,target.core)/(wandTolerance*(profile(form,1).spread??1));
    const shots=[],strikes=[],bursts=[];
    let time=0,serial=0,distance=start,speed=0,lane=1,aspect=16/9;

    function setForms(roster){
      [blade,wand]=[formId(roster[0]),formId(roster[1],1)];
      updateTargets(0,speed);
      updateAim();
    }
    [blade,wand]=[formId(blade),formId(wand,1)];

    function position(target) {
      const {type,role,shielded}=target;
      const exposed=illuminated(target,time);
      let ahead=target.at-distance;
      if(type==='bolt')ahead=target.launched?ahead:boltFlight;
      const range=type==='bolt'?boltFlight:warningRange, approach=z=>1-clamp(z/range);
      const ratio=approach(ahead);
      const depthAt=z=>Math.max(target.status==='passing'?.92:1.55,z+1.65);
      const railOffset=z=>(target.lane-lane)*railScreen/depthAt(z)+
        (target.passSide??0)*.64*smooth(clamp((cartContact-z)/passDistance));
      const amplitude=target.motionX*(target.lane===null?.54:.14*clamp(railScreen/depthAt(ahead)/.12));
      let swayX;
      target.ahead=ahead;
      target.depth=depthAt(ahead);
      target.progress=ratio;
      if(type==='ghost'){
        const sway=exposed?.30:.77;
        swayX=amplitude*sway*Math.sin(time*1.24+target.phaseOffset);
        target.y=target.baseY+target.motionY*sway*Math.sin(time*1.78+target.phaseOffset);
      }else if(type==='bolt'){
        swayX=amplitude*(1-smooth(ratio));
        target.y=target.baseY+target.motionY*smooth(ratio)+.11*ratio;
      }else{
        swayX=amplitude*smooth(ratio);
        target.y=target.baseY+target.motionY*Math.sin(ratio*Math.PI*.84);
      }
      target.x=(target.lane===null?target.baseX:.5+railOffset(ahead))+swayX;
      if(type==='bolt')target.trailX=.5+railOffset(ahead+.52)+swayX;
      const radii=type==='bolt'?[.082,.105]:type==='ghost'?[.081,.103]:shielded?[.084,.109]:[.075,.100];
      target.radiusX=radii[0];target.radiusY=radii[1];
      const label=type==='bolt'?'bolt':type==='ghost'?'core':shielded?'shield':'torso';
      const twist=target.baseX<.5?1:-1;
      const x=target.x+(shielded?.070:-.026*Number(role===0))*twist;
      const y=target.y+(shielded?.018:role===0&&type!=='rock'?.050:0);
      const tolerance=role===1?wandTolerance*(profile(wand,1).spread??1):1;
      target.core={x,y,radiusX:target.radiusX,radiusY:target.radiusY,label};
      target.weak={...target.core,radiusX:target.radiusX*tolerance,radiusY:target.radiusY*tolerance};
      target.burning=target.burnUntil>time;
      target.doused=target.douseUntil>time;
      target.tagged=target.tagUntil>time;
      target.exposed=exposed;
    }

    function inReach(target,player,form){
      return player?target.ahead<=wandRange(form)&&(target.type!=='bolt'||target.launched):
        target.ahead<=slashRange(form)+(target.doused?2.4:0);
    }

    function updateTargets(dt,speed) {
      for(const target of targets){
        if(target.type==='rock')target.role=breaksRock(blade)?0:null;
        target.crash=Math.max(0,target.crash-dt*2.45);
        target.knockback=Math.max(0,(target.knockback??0)-dt*2.8);
        if(target.status==='passed')continue;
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
            if(target.charge>=chargeTime){
              target.launched=true;
              target.at=distance+boltFlight;
              position(target);
              emit('hostileShot',target,1,geometry(target));
            }
          }else target.at-=dt*boltSpeed*approachScale(target,time);
        }else if(target.at-distance<=warningRange){
          target.visible=true;
        }
        if(!target.visible)continue;
        if(target.cart&&!target.blocked){
          const step=dt*cartSpeed*approachScale(target,time);
          const roll=target.status==='passing'?step:Math.min(step,Math.max(0,target.at-distance-(target===goal?.91:0)));
          target.at-=roll;
          target.rolled+=roll;
        }
        position(target);
        if(target.status==='passing'){
          if(target.ahead<=cartContact-passDistance){target.status='passed';target.fade=0;}
          continue;
        }
        const {role,type,ahead,launched,shielded}=target;
        const closing=speed+(type==='bolt'?boltSpeed:cartSpeed);
        const inRange=inReach(target,role,role?wand:blade);
        target.eta=(type==='bolt'&&!launched?chargeTime-target.charge:0)+Math.max(0,(ahead-cartContact)/closing);
        target.chargeProgress=type==='bolt'?clamp(target.charge/chargeTime):0;
        target.windup=type==='bolt'||type==='rock'||target.blocked||
          (target.lane!==null&&Math.abs(target.lane-lane)>=.53)?0:clamp(1-target.eta/attackLead);
        const toolReady=type!=='rock'||breaksRock(blade);
        target.vulnerable=toolReady&&inRange;
        target.armed=toolReady&&!target.pending&&(inRange||role===0&&ahead<=slashRange(blade)+(target.doused?2.4:0)+closing*windupFor(blade));
        target.status=shielded?'shielded':inRange?'vulnerable':type==='bolt'&&!launched||ahead>wandRange(wand)?'warning':'incoming';
      }
    }

    function pick(player,x,y,test,assist=false) {
      let nearest=null,best=Infinity;
      for(const target of targets){
        if(!active(target)||!test(target))continue;
        const eligible=target.type==='rock'?player===0&&breaksRock(blade):assist?
          (player===1?target.role===0&&(profile(wand,1).mark||rangedSpecial(target,wand)):
            (blade==='barrel'||blade==='bucket')&&target.type==='bolt'&&target.launched):target.role===player;
        if(!eligible)continue;
        const score=player?rangedMetric(x,y,target,wand):slashMetric(x,y,target.weak,blade);
        if(score>=best||score>1)continue;
        nearest=target;best=score;
      }
      return nearest;
    }

    const targetById=id=>id&&targets.find(target=>target.id===id);
    const geometry=target=>({x:target.weak.x,y:target.weak.y,depth:target.depth,ahead:target.ahead});
    const rangedReady=target=>!target.pending&&inReach(target,1,wand);
    const closeReady=target=>!target.pending&&(target.role===0?target.armed:inReach(target,0,blade));
    const ready=(player,x,y)=>pick(player,x,y,player?rangedReady:closeReady)??pick(player,x,y,player?rangedReady:closeReady,true);
    const burstType=form=>form==='torch'?'flame':form==='bucket'?'water':form;

    function swingTargets(primary,x,y){
      if(!primary)return [];
      const targetsHit=[primary];
      const nearby=targets.filter(other=>other!==primary&&active(other)&&closeReady(other)&&
        slashMetric(x,y,other.weak,blade)<=1);
      if(blade==='hammer'){
        const rock=primary.type!=='rock'&&nearby.find(other=>other.type==='rock');
        if(rock)targetsHit.push(rock);
        targetsHit.push(...nearby.filter(other=>other.role===0&&other.type!=='rock').slice(0,primary.type==='rock'?2:1));
      }else if(['barrel','torch','bucket'].includes(blade)){
        const second=nearby.find(other=>other.role===0&&(blade!=='barrel'||
          other.ahead>=primary.ahead-2&&other.ahead-primary.ahead<=7&&Math.abs(other.weak.x-primary.weak.x)<=.23));
        if(second)targetsHit.push(second);
        if(blade!=='torch')targetsHit.push(...nearby.filter(other=>other.type==='bolt'&&other.launched));
      }
      return targetsHit.map(target=>target.id);
    }

    function feedback(player,hit) {
      aim[player].state=hit?'hit':'miss';
      aim[player].feedback=hit?.32:.19;
    }

    function battleBurst(target,player,type,hit) {
      const {x,y,depth}=geometry(target);
      bursts.push({id:++serial,targetId:target.id,x,y,depth,type,progress:0,role:player,hit});
    }

    function impact(target,player,form) {
      feedback(player,true);
      battleBurst(target,player,burstType(form),true);
      emit('aimImpact',target,player,geometry(target));
      if(player===1&&form!=='lantern'&&target.type!=='bolt'&&(target.shielded||target.role===0))mark(target,form,time);
      if(player===1&&target.role===0&&!rangedSpecial(target,form)){
        position(target);
        emit(profile(form,1).mark,target,player,geometry(target));
        return;
      }
      if(target.shielded){
        const oldPoint=geometry(target);
        target.shielded=false;
        target.role=0;
        position(target);
        target.vulnerable=inReach(target,0,blade);
        target.armed=target.vulnerable;
        target.status=target.vulnerable?'vulnerable':'incoming';
        emit('aimShield',target,player,oldPoint);
        if(form==='key')emit('keyUnlock',target,player,oldPoint);
      }else{
        const team=player===0&&target.type!=='bolt'&&combo(target,form,time);
        target.hit=true;target.status='defeated';target.fade=1;
        if(form==='key'&&target.type==='bolt')target.frozen=true;
        target.vulnerable=target.armed=false;
        if(form==='barrel'&&target.cart){
          target.knockback=1;
          target.at+=1.25;
        }
        emit(target.type==='bolt'?'intercept':target.type==='rock'?'rockBreak':'aimBreak',target,player,geometry(target));
        if(form==='key'&&target.type==='bolt')emit('keyUnlock',target,player,geometry(target));
        if(team){
          battleBurst(target,0,team,true);
          emit(team==='quenchSteam'?'quenchSteam':'coopCombo',target,0,{...geometry(target),combo:team});
        }
      }
    }

    function advanceAttacks(dt) {
      for(const strike of strikes){
        strike.age+=dt;
        if(strike.phase!=='windup'||strike.age<windupFor(strike.form))continue;
        const target=targetById(strike.targetId),{form,y}=strike;
        const hits=strike.targetIds.map(targetById).filter(other=>{
          other.pending--;
          return active(other);
        });
        if(hits.length){
          strike.hit=true;strike.phase='strike';strike.x=hits[0].weak.x;strike.depth=hits[0].depth;
          for(const hit of hits)impact(hit,0,form);
        }else{
          strike.phase='miss';feedback(0,false);
          emit('aimMiss',target,0,{x:strike.x,y:strike.y,depth:strike.depth});
        }
        if(form==='hammer')emit('formHammer',hits[0],0,{x:strike.x,y,depth:strike.depth,hits:hits.length});
      }
      for(const shot of shots){
        shot.age+=dt;
        if(shot.form==='lantern'){
          if(shot.phase!=='beam')continue;
          const lightStep=Math.min(dt,Math.max(0,shot.duration-shot.age+dt));
          shot.progress=clamp(shot.age/shot.duration);
          for(const target of targets){
            if(!active(target)||target.type==='rock'||!inReach(target,1,'lantern')||
              rangedMetric(shot.to.x,shot.to.y,target,'lantern')>1)continue;
            if(illuminate(target,time,lightStep))impact(target,1,'lantern');
            shot.hit=true;
            feedback(1,true);
          }
          if(shot.progress===1)shot.phase=shot.hit?'impact':'miss';
          continue;
        }
        if(shot.phase!=='flight')continue;
        const target=targetById(shot.targetId);
        if(target&&active(target))Object.assign(shot.to,geometry(target));
        shot.progress=clamp(shot.age/shot.duration);
        shot.x=mix(shot.from.x,shot.to.x,shot.progress);
        shot.y=mix(shot.from.y,shot.to.y,shot.progress);
        shot.depth=mix(shot.from.depth,shot.to.depth,shot.progress);
        if(shot.progress<1)continue;
        if(target)target.pending--;
        const {form,to}=shot, wave=form==='torch'||form==='bucket';
        const eligible=other=>active(other)&&inReach(other,1,form)&&rangedMetric(to.x,to.y,other,form)<=1.08;
        const splash=wave?targets.filter(eligible):[];
        const first=target&&active(target)?target:null;
        const hits=form==='crystal'?prismChain(first,targets.filter(other=>active(other)&&inReach(other,1,form)&&rangedSpecial(other,form)),
          (a,b)=>Math.hypot((a.x-b.x)*16,(a.y-b.y)*16,a.ahead-b.ahead)):
          wave?[...new Set([first,...splash])].filter(other=>other&&(form!=='bucket'||other.type!=='bolt'))
          .slice(0,2):first?[first]:[];
        if(form==='crystal'&&hits.length){
          shot.chain=hits.map(geometry);
          for(const bounce of hits.slice(1))emit('prismBounce',bounce,1,geometry(bounce));
        }
        if(form==='bucket')hits.push(...new Set([first,...splash].filter(other=>other?.type==='bolt')));
        shot.hit=hits.length>0;
        shot.phase=shot.hit?'impact':'miss';
        if(shot.hit)for(const hit of hits)impact(hit,1,form);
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

    function shoot(player,speed,locked) {
      if(cooldown[player]>0)return;
      const {x,y}=aim[player],target=locked?.target??ready(player,x,y),targetId=target?.id??null;
      const form=player?wand:blade;
      cooldown[player]=profile(form).cooldown??(player?.23:.25);
      if(player===0){
        const depth=target?.depth??5.4;
        const targetIds=swingTargets(target,locked?.x??x,locked?.y??y);
        for(const id of targetIds)targetById(id).pending++;
        strikes.push({id:++serial,x,y,depth,age:0,duration:.51,hit:false,phase:'windup',targetId,targetIds,form:blade});
        emit('aimSwing',target,0,{x,y,depth,form:blade});
        if(blade==='barrel'){cooldown[0]=.85;emit('barrelRam',target,0,{x,y,depth});}
      }else{
        if(target&&form!=='lantern')target.pending++;
        const depth=target?.depth??wandRange(wand);
        const from={x:.68,y:.89,depth:1.6};
        const duration=wand==='lantern'?lightDuration:
          clamp((depth-from.depth)/(65*(profile(wand,1).speed??1)),wand==='key'?.018:.11,wand==='bucket'?.51:.38);
        const to={x,y,depth:Math.max(1.55,depth-(speed+(target?.type==='bolt'?boltSpeed:cartSpeed))*duration)};
        if(wand==='lantern')to.depth=wandRange(wand);
        shots.push({id:++serial,x:from.x,y:from.y,depth:from.depth,from,to,age:0,duration,progress:0,hit:false,
          phase:wand==='lantern'?'beam':'flight',targetId,form:wand});
        emit('aimShot',target,1,{x,y,depth,duration,form:wand});
        if(formEvents[wand])emit(formEvents[wand],target,1,{x,y,depth,duration});
        if(wand==='lantern')emit('lanternBeam',target,1,{x,y,depth:to.depth,duration});
        if(wand==='barrel'){cooldown[1]=.85;emit('barrelRam',target,1,{x,y,depth});}
      }
    }

    function collisions() {
      for(const target of targets){
        if(!active(target)||target.pending||target.ahead>cartContact||target.type==='bolt'&&!target.launched)continue;
        if(target.type==='rock'){
          target.status='hit';target.vulnerable=target.armed=false;target.fade=0;
          continue;
        }
        if(target.lane!==null&&Math.abs(lane-target.lane)>=.53){
          target.status='passing';target.vulnerable=target.armed=false;
          target.passSide=Math.sign(target.lane-lane);
          emit('dodge',target,0,geometry(target));
          continue;
        }
        if(target===goal){
          if(target.blocked)continue;
          target.blocked=true;
          emit('aimBlock',target,null,geometry(target));
        }else{
          target.status='hit';target.vulnerable=target.armed=false;target.fade=1;
        }
        if(damage(target,geometry(target))===true){
          battleBurst(target,0,'shield',true);
          for(const enemy of targets){
            if(enemy===target||!active(enemy)||enemy.blocked||enemy.ahead>4)continue;
            if(enemy.type==='bolt'&&enemy.launched)impact(enemy,0,'shield');
            else if(enemy.cart){enemy.at+=2;enemy.knockback=1;position(enemy);}
          }
        }else if(target.cart)target.crash=1;
        else battleBurst(target,target.role,'danger',false);
      }
    }

    function updateAim(){
      for(const [player,reticle] of aim.entries()){
        const {x,y}=reticle, armed=ready(player,x,y);
        const target=armed??pick(player,x,y,()=>true);
        reticle.targetId=target?.id??null;
        if(armed&&!cooldown[player])reticle.state='ready';
        else if(!reticle.feedback||reticle.state==='ready')reticle.state=target?'acquired':'idle';
      }
    }

    function step(dt,travel,velocity,p1,p2,cartLane=1) {
      const lock=aim.map(({state,targetId,x,y})=>state==='ready'?{target:targetById(targetId),x,y}:null);
      time+=dt;distance=travel;speed=velocity;lane=cartLane;
      updateTargets(dt,speed);
      advanceAttacks(dt);
      for(const [player,input] of [p1,p2].entries()){
        const reticle=aim[player];
        cooldown[player]=Math.max(0,cooldown[player]-dt);
        reticle.feedback=Math.max(0,reticle.feedback-dt);
        const x=clamp(Number(input?.x)||0,-1,1),y=clamp(Number(input?.y)||0,-1,1);
        const step=dt/Math.max(1,Math.hypot(x,y));
        reticle.x=clamp(reticle.x+x*step*.72,.045,.955);
        reticle.y=clamp(reticle.y+y*step*.75,.072,.928);
        const committed=lock[player]&&active(lock[player].target)&&!lock[player].target.pending?lock[player]:null;
        if(input?.action)shoot(player,speed,committed);
      }
      collisions();
      updateAim();
    }

    return {
      step,setForms,
      setAspect(next){if(next!==aspect){aspect=next;updateAim();}},
      limit(travel){return goal.status==='defeated'?travel:Math.min(travel,goal.at-.91);},
      requests(){return aim.map(({x,y},i)=>ready(i,x,y)?'tap':null);},
      view(on){
        const laneWarnings=[null,null,null];
        if(on)for(const target of targets){
          const {lane,eta,ahead,id,role}=target;
          if(lane!==null&&active(target)&&eta<(laneWarnings[lane]?.eta??Infinity))laneWarnings[lane]={lane,eta,ahead,id,role};
        }
        return {active:on,aim:aim.map((reticle,i)=>i?{...reticle,spread:profile(wand,1).spread??1,reach:wandRange(wand)}:
          {...reticle,reach:slashRange(blade),...cursor(blade)}),
          laneWarnings,
          targets:targets.filter(target=>target.visible&&target.fade>0).map(target=>({...target})),
          shots:shots.map(shot=>({...shot})),strikes:strikes.map(strike=>({...strike})),bursts:bursts.map(burst=>({...burst})),
          progress:targets.filter(target=>target.status==='defeated'&&target.type!=='rock').length/(targets.length-1),
          finalCleared:goal.status==='defeated'};
      },
    };
  }

  window.HellCartCrossfire=Object.freeze({create,start,end,finish,formId,profile,mark,combo,breaksRock,formEvents,hammerWindup,
    lightDuration,illuminated,illuminate,approachScale,rangedSpecial,prismChain,urgent});
})();
