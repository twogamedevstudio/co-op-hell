(() => {
  'use strict';

  const timeline = Object.freeze({cast:1.04, impact:1.34, roulette:1.48, lock:3.36, bind:4.05, duration:5.4});
  const manifestTime = .60, castTime = timeline.cast, rejoinStart = 4.36, rejoinEnd = 5.18;
  const plum = '#b974fb', deepPlum = '#6c398a', lavender = '#e0b3ff', pale = '#f8ddff';
  const gold = '#ffcd87', mint = '#9aefd6';
  const tau = Math.PI*2;
  const clamp = (value,low=0,high=1) => Math.max(low,Math.min(high,value));
  const interval = (time,start,end) => clamp((time-start)/(end-start));
  const smooth = t => t*t*(3-2*t);
  const between = (a,b,t) => a+(b-a)*t;
  const lerp = (a,b,t) => a.map((v,i)=>between(v,b[i],t));
  const pulse = (time,start,end) => Math.sin(interval(time,start,end)*Math.PI);
  const glow = (color,emissive=.88) => ({color,emissive});
  const id = form => typeof form==='string'?form:form?.id;
  const reduce = transform => transform.reducedMotion ?? window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
  const eyeProgress = scene => scene.eye ?? [0,3,10];

  function showPlayer(transform,index) {
    return !transform || index!==transform.player || transform.time<timeline.impact;
  }

  function showProp(transform,form) {
    return !transform || id(form)!==id(transform.result) || transform.time<timeline.bind;
  }

  function propLook(transform,form) {
    if (!transform) return {reveal:1,outline:0};
    const key=id(form), {time,eligibleIds,focusId,result} = transform;
    const eligible=eligibleIds.includes(key);
    const kicking = time>=timeline.roulette;
    if(!kicking) return {reveal:.26,outline:0};
    if(time>=timeline.lock&&key===id(result)) return {reveal:1,outline:.82};
    if(time<timeline.lock&&key===focusId&&eligible) return {reveal:.98,outline:.88};
    return {reveal:eligible?.31:.15,outline:0};
  }

  function spark(scene, point, height, color) {
    const [x,y,z]=point,r=height*.38;
    scene.ink.tube([x,y-height*.46,z],[x,y,z],0,r,glow(color),4);
    scene.ink.tube([x,y,z],[x,y+height*.55,z],r,0,glow(color),4);
  }

  function ray(scene,start,end,width,color) {
    if(width>0&&Math.hypot(...end.map((value,i)=>value-start[i]))>.002)
      scene.ink.tube(start,end,width,width*.76,glow(color),6);
  }

  function scatter(scene,center,{time,ratio=1,count=7,radius=1,width=.11,tint=plum}) {
    for(let i=0;i<count;i++){
      const angle = i*tau/count+time*.9;
      const offset = radius * (.7 + .15*(i%3)) * ratio;
      spark(scene,[
        center[0]+Math.cos(angle)*offset,
        center[1]+(.12+(i%4)*.13)*ratio+.07*Math.sin(angle),
        center[2]+Math.sin(angle)*offset
      ],width*(1-.32*ratio),i%3===0?pale:tint);
    }
  }

  function castingHand(witch) {
    return witch.hand??[witch.x+witch.size*.25,witch.y+witch.size*.59,witch.z+witch.size*.13];
  }

  function portal(scene,witch,time,reduced,manifest) {
    const into=smooth(interval(time,.02,manifestTime));
    const out=smooth(interval(time,4.72,5.33));
    const open=into*(1-out), height=witch.size;
    if(open<=0) return;
    const radius=height*(.17+.47*open);
    const center=[witch.x,witch.y+.025,witch.z];
    const charge=pulse(time,.54,1.39);
    scene.ring(...center,radius,.028,glow(plum),'xz',24);
    scene.ring(witch.x,witch.y+.055,witch.z,radius*.82,.018,glow(lavender),'xz',20);
    const back = [witch.x,witch.y+height*.49,witch.z-height*.24];
    scene.ring(...back,radius*.84,.028,glow(deepPlum,.64),'xy',24);
    if(!reduced) {
      scene.ring(...back,radius*.92,.014,glow(lavender,.49),'xy',20);
      scatter(scene,center,{time,ratio:into,radius,count:9,width:.105});
    }
    if(manifest)window.HellDemoModels3D.witch(scene,{
      ...witch,y:witch.y-.27*(1-open),size:height*(.23+open*.77),
      time:reduced?.9:time,action:.88*charge,rz:reduced?0:.065*Math.sin(time*2.5)*(1-into)
    });

    const hand=castingHand(witch);
    if(time>=.58&&time<timeline.impact+.15){
      const strength=smooth(interval(time,.58,castTime));
      const size=height*(.015+strength*.065);
      spark(scene,hand,size*2.14,pale);
      scene.ring(...hand,size*1.38,.014,glow(plum),'xy',12);
      if(!reduced&&time<castTime) scatter(scene,hand,{time,ratio:.52+strength*.25,radius:size*1.70,count:5,width:size*.65});
    }
  }

  function reverseBeam(scene,witch,point,time,reduced) {
    if(time<castTime || time>=timeline.impact+.20)return;
    const wind=interval(time,castTime,timeline.impact);
    const impact=interval(time,timeline.impact,timeline.impact+.20);
    const from=castingHand(witch);
    const pathEnd=lerp(from,point,smooth(wind));
    const head=lerp(from,pathEnd,smooth(impact));
    const thickness=between(.035,.136,Math.sin(wind*Math.PI*.5))*(1-impact);
    if(!reduced){
      for(let i=0;i<2;i++){
        const mid=lerp(head,pathEnd,.53);
        mid[1]+=(i?1:-1)*(.11+.09*Math.sin(time*17))*(1-impact);
        mid[2]+=(i?1:-1)*.08;
        ray(scene,head,mid,thickness*.25,i?lavender:plum);
        ray(scene,mid,pathEnd,thickness*.25,i?lavender:plum);
      }
    }
    ray(scene,head,pathEnd,thickness*.61,plum);
    ray(scene,[head[0],head[1]+.010,head[2]+.035],[pathEnd[0],pathEnd[1]+.010,pathEnd[2]+.035],thickness*.34,pale);
    if(time<timeline.impact) spark(scene,pathEnd,thickness*1.95,lavender);
  }

  function clearImpact(scene,origin,time,reduced) {
    if(time<timeline.impact || time>=timeline.impact+.42)return;
    const moment=interval(time,timeline.impact,timeline.impact+.42);
    const ringWidth=(1-moment)*(reduced?.016:.035);
    scene.ring(...origin,.18+moment*.74,ringWidth,glow(plum),'xy',19);
    if(!reduced) scatter(scene,origin,{time,ratio:moment,count:9,radius:.88,width:.125});
  }

  function shelfMarks(scene,transform,anchors,time,reduced) {
    const marked = time>=timeline.lock ? id(transform.result) : transform.focusId;
    if(time<timeline.roulette || !marked || !anchors[marked]) return;
    const spot=anchors[marked], locked = time>=timeline.lock;
    if(time>=rejoinStart+.26)return;
    const radius=spot.size*.59;
    const above=[spot.x,spot.y+spot.size*.94,spot.z];
    scene.ring(spot.x,spot.y+.046,spot.z,radius,.025,glow(locked?gold:lavender),'xz',16);
    spark(scene,[above[0],above[1]+.19,above[2]],locked?.24:.16,locked?gold:pale);
    if(locked&&!reduced){
      const blink = 1 + .12*Math.sin(time*7);
      scene.ring(spot.x,spot.y+.075,spot.z,radius*blink*1.28,.014,glow(gold,.53),'xz',16);
      scatter(scene,[spot.x,spot.y+.18,spot.z],{time,ratio:1,count:6,radius:radius*1.1,width:.10,tint:gold});
    }
  }

  function hoveringFace(scene,player,origin,landing,time,reduced,scale,mood,fromSize,toSize) {
    const isTravel=time>=timeline.lock;
    const hoverT=smooth(interval(time,timeline.impact,timeline.impact+.43));
    const camera=eyeProgress(scene), yaw=Math.atan2(camera[0]-origin[0],camera[2]-origin[2]);
    const drift=.29*hoverT;
    const hover=[
      origin[0]+Math.sin(yaw)*drift,
      origin[1]+scale*.47*hoverT,
      origin[2]+Math.cos(yaw)*drift
    ];
    const flight=interval(time,timeline.lock,timeline.bind), blend=smooth(flight);
    const point=isTravel?lerp(hover,landing,blend):hover.slice();
    if(isTravel) point[1]+=(reduced?.24:.73)*Math.sin(Math.PI*flight);
    else if(!reduced && time>timeline.impact+.32) point[1]+=.064*Math.sin((time-timeline.impact)*5.3)*hoverT;
    if(isTravel&&!reduced&&flight>.04&&flight<.97){
      for(let n=1;n<=6;n++){
        const behind=clamp(flight-n*.058);
        const echo=lerp(hover,landing,smooth(behind));
        echo[1]+=.73*Math.sin(Math.PI*behind);
        spark(scene,echo,.105-n*.010,n%2?lavender:plum);
      }
    }
    const size=between(fromSize*(1+.31*hoverT),toSize,blend);
    window.HellDemoModels3D.face(scene,{x:point[0],y:point[1],z:point[2],player,size,mood});
  }

  function joinedBody(scene,transform,anchor,destination,player,elapsed,reduced,mood) {
    const winner=transform.result, travel=interval(elapsed,rejoinStart,rejoinEnd), movement=smooth(travel);
    const from=[anchor.x,anchor.y,anchor.z], to=[destination.x,destination.y,destination.z];
    const [x, pathY, z]=lerp(from,to,movement);
    const extraHeight=Math.sin(Math.PI*travel)*(reduced?.18:.68);
    const bounce = !reduced && travel>0 && travel<1 ? .13*Math.abs(Math.sin(travel*Math.PI*3))*Math.sin(Math.PI*travel) : 0;
    const camera=eyeProgress(scene), ambientTurn=Math.atan2(camera[0]-destination.x,camera[2]-destination.z);
    const size=between(anchor.size,destination.size,movement);
    window.HellDemoModels3D.hero(scene,winner,{
      x,y:pathY+extraHeight+bounce,z,size,player,anchored:true,billboard:false,time:elapsed,mood,
      rx:between(anchor.rx??0,destination.rx??0,movement),
      ry:between(anchor.ry??0,ambientTurn+(destination.ry??0),movement),
      rz:between(anchor.rz??0,destination.rz??0,movement)+(reduced?0:.12*Math.sin(travel*tau))
    });
    if(elapsed<timeline.bind+.40){
      const settling=interval(elapsed,timeline.bind,timeline.bind+.40);
      const color=player===0?gold:mint;
      scene.ring(x,pathY+.08,z,size*(.38+settling*.49),.029*(1-settling),glow(color),'xz',18);
      if(!reduced) scatter(scene,[x,pathY+.14,z],{time:elapsed,ratio:settling,radius:size*.52,count:8,width:.115,tint:color});
    }
  }

  function beside(scene,actor,partner) {
    const dx=actor.x-partner.x,dz=actor.z-partner.z;
    const distance=Math.hypot(dx,dz),gap=clamp(partner.size*.73,1,1.58);
    const camera=eyeProgress(scene);
    const xBias=camera[0]-partner.x,zBias=camera[2]-partner.z;
    const cameraDist=Math.hypot(xBias,zBias)||1;
    const side=distance>.10?dx/distance:zBias/cameraDist;
    const depth=distance>.10?dz/distance:-xBias/cameraDist;
    return {...actor,x:partner.x+side*gap,y:partner.y,z:partner.z+depth*gap};
  }

  function draw(scene,transform,{actors,anchors,witch={x:0,y:.26,z:-2.6,size:2.55},manifest=true}) {
    if(!transform) return;
    const {time,player,forms,result}=transform;
    const old=actors[player], partner=actors[1-player], anchor=anchors[id(result)];
    const models=window.HellDemoModels3D;
    const lowMotion=reduce(transform);
    const oldPose={...old,player};
    const mood=oldPose.mood??'idle';
    const face=models.facePoint(scene,forms[player],oldPose);
    const landing=models.facePoint(scene,result,{...anchor,player,anchored:true,billboard:false});
    const focus=anchors[transform.focusId];
    if(focus){
      const light=smooth(interval(time,timeline.roulette,timeline.roulette+.20))*(1-smooth(interval(time,timeline.bind,rejoinEnd)));
      scene.spotlight?.(focus,light);
    }
    portal(scene,witch,time,lowMotion,manifest);
    reverseBeam(scene,witch,face,time,lowMotion);
    clearImpact(scene,face,time,lowMotion);
    shelfMarks(scene,transform,anchors,time,lowMotion);
    if(time>=timeline.impact&&time<timeline.bind){
      hoveringFace(scene,player,face,landing,time,lowMotion,old.size,mood,
        models.faceSize(forms[player],old.size),models.faceSize(result,anchor.size));
    }
    if(time>=timeline.bind) joinedBody(scene,transform,anchor,beside(scene,old,partner),player,time,lowMotion,mood);
  }

  window.HellDemoTransform3D=Object.freeze({
    timeline,showPlayer,showProp,propLook,
    propReveal:(transform,form)=>propLook(transform,form).reveal,
    propOutline:(transform,form)=>propLook(transform,form).outline,
    draw
  });
})();
