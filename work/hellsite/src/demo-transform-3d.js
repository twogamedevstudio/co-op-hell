(() => {
  'use strict';

  const timeline = Object.freeze({cast:1.04, impact:1.34, roulette:1.48, lock:3.36, bind:4.05, duration:5.4});
  const victoryTimeline = Object.freeze({bind:.88, attack:1.60, impact:2.05, duration:3.12});
  const manifestTime = .60, castTime = timeline.cast, rejoinStart = 4.82, rejoinEnd = 5.36;
  const plum = '#b974fb', lavender = '#e0b3ff', pale = '#f8ddff';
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
  const reduce = transform => transform.reducedMotion ?? (window.HellDisplay?.lowMotion??window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) ?? false;
  const eyeProgress = scene => scene.eye ?? [0,3,10];

  function showPlayer(transform,index,live=transform?.live??false) {
    if(!transform)return true;
    if(index!==transform.player&&!transform.changes?.some(c=>c.player===index))return live||transform.time>=timeline.impact;
    return live&&(transform.time<timeline.impact||transform.time>=timeline.bind);
  }

  // slots: a room's [id,pose] pairs. A spell with its own shelf puts its candidates on those poses in order.
  function restock(transform,slots) {
    return transform?.restock?slots.map(([,pose],i)=>[id(transform.restock[i]),pose]):slots;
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

  function witchHands(scene,pose) {
    return window.HellDemoModels3D.witchAnchors(scene,pose).hands;
  }

  function witchGesture(talk,time,reduced=false) {
    if(!talk)return {rx:0,ry:0,rz:0,lift:0,charge:0,action:0};
    const p=clamp(talk.progress??0),step=talk.step??0,lean=reduced?.55:1;
    if(talk.kind==='turn'){
      const direction=talk.direction===-1?-1:1;
      const twist=step===0?-.79*Math.sin(p*Math.PI*.5):between(-.79,.64,smooth(interval(p,.02,.34)))*(1-smooth(interval(p,.50,1)));
      const snap=step===0?0:pulse(p,.09,.66);
      return {rx:-.13*snap*lean,ry:twist*direction*.51*lean,rz:twist*direction*.16*lean,
        lift:.09*snap*lean,charge:step===0?smooth(p)*.49:.49+.42*snap,action:.18+.67*snap};
    }
    if(talk.kind==='curse'&&step===0){
      const gather=smooth(p);
      return {rx:.12*gather*lean,ry:-.17*gather*lean,rz:.10*gather*lean,lift:0,charge:.29+.71*gather,action:.23+.39*gather};
    }
    if(talk.kind==='fail'&&step<2){
      const nod=Math.sin(p*Math.PI);
      if(step===0)return {rx:-.122*nod*lean,ry:.13*nod*lean,rz:-.14*nod*lean,lift:.03*nod,charge:0,action:.13*nod};
      return {rx:.09*nod*lean,ry:-.29*nod*lean,rz:.13*nod*lean,lift:.05*nod,charge:.13+.44*nod,action:.24+.38*nod};
    }
    const gather=smooth(interval(time,.58,castTime)),snap=pulse(time,castTime-.10,timeline.impact+.21);
    const sustain=1-smooth(interval(time,timeline.impact,timeline.impact+.24));
    return {rx:(.13*gather-.25*snap)*sustain*lean,ry:(-.15*gather+.24*snap)*sustain*lean,
      rz:(.11*gather-.25*snap)*sustain*lean,lift:.12*snap*lean,
      charge:(.28+.72*gather)*sustain,action:(.19+.54*gather+.27*snap)*sustain};
  }

  function handGlints(scene,hands,scale,strength,time,reduced,twoHands=false) {
    if(strength<.016)return;
    for(let i=0;i<(twoHands?2:1);i++){
      const hand=hands[i],size=scale*(.019+.045*strength)*(i===0?1:.78);
      spark(scene,hand,size*1.65,i===0?pale:lavender);
      scene.ring(...hand,size*1.49,.014,glow(i===0?lavender:plum,.59+strength*.28),'xy',12);
      if(!reduced&&strength>.27)scatter(scene,hand,{time:time*(i===0?1:-1),ratio:.62+strength*.21,
        radius:size*1.84,count:i===0?5:3,width:size*.52});
    }
  }

  function portal(scene,witch,time,reduced,manifest,talk,live,wallTime,look,tint) {
    const into=smooth(interval(time,.02,manifestTime));
    const out=smooth(interval(time,4.72,5.33));
    const landed=into*(1-out),height=witch.size;
    if(!manifest&&live){
      const charge=smooth(interval(time,.08,castTime))*(1-smooth(interval(time,castTime,timeline.impact+.06)));
      const hands=witch.hands??witchHands(scene,witch);
      if(time>0)handGlints(scene,hands,height,charge,time,reduced,true);
      return {hands};
    }
    if(landed<=0)return {hands:witch.hands??witchHands(scene,witch)};
    const radius=height*(.17+.43*landed);
    const center=[witch.x,witch.y+.025,witch.z];
    const beat=talk?witchGesture(talk,time,reduced):null;
    const vocalClock=Number.isFinite(wallTime)?wallTime:talk&&talk.step<2
      ?.60+(talk.step??0)*1.27+(talk.progress??0)*1.27:time;
    const dialogue=window.HellWitchDialogue,models=window.HellDemoModels3D;
    const pose={...witch,y:witch.y-.25*(1-landed)+(beat?.lift??0),size:height*(.24+landed*.76),
      time:vocalClock,lowMotion:reduced,action:beat?.action??.88*pulse(time,.54,1.39),
      expression:talk?dialogue.expression(talk):undefined,speaking:!!talk,gaze:look??undefined,
      rx:beat?.rx??0,ry:beat?.ry??0,rz:beat?.rz??(reduced?0:.065*Math.sin(time*2.5)*(1-into))};
    pose.rx+=witch.rx??0;
    if(look!==null){
      pose.ry+=look*(reduced?.18:.35);
      pose.rz-=look*(reduced?.04:.11);
    }
    scene.ring(...center,radius,.026,glow(tint,.72),'xz',24);
    scene.ring(witch.x,witch.y+.055,witch.z,radius*.82,.016,glow(pale,.72),'xz',20);
    if(!reduced&&time<manifestTime+.19)scatter(scene,center,{time:vocalClock||time,ratio:into,radius,count:6,width:.095});
    const rig=models.witchAnchors(scene,pose);
    if(manifest){
      models.witchHalo(scene,pose,tint,landed,reduced?0:vocalClock);
      models.witch(scene,pose);
    }
    const hands=witch.hands??rig.hands;
    const strength=beat?.charge??(time>=.58&&time<timeline.impact+.15?smooth(interval(time,.58,castTime)):0);
    handGlints(scene,hands,pose.size,strength,vocalClock||time,reduced,talk?.step===2||!talk);
    return {hands,eyes:rig.eyes,head:scene.project(rig.head),face:dialogue.faceBounds(scene,rig.face)};
  }

  function cameraPoint(scene,depth,side,lift) {
    return scene.eye.map((c,i)=>c+scene.f[i]*depth+scene.r[i]*side+scene.up[i]*lift);
  }

  function foregroundPose(scene,form,player,clock,flinch,weight,reduced) {
    const models=window.HellDemoModels3D;
    const {midY,span}=faceBodyBounds(models,form);
    const side=player?1:-1,depth=3.05;
    const height=depth/scene.lens;
    const size=height*.76/span;
    const tremor=reduced?0:weight*(.016+.031*flinch);
    const shiver=Math.sin(clock*78+player*2.4), bounce=Math.sin(clock*101+player*.9);
    const [x,y,z]=cameraPoint(scene,depth,side*height*scene.aspect*.46+tremor*shiver,
      -height*.28-midY*size+tremor*bounce*.75);
    const yaw=Math.atan2(-scene.f[0],-scene.f[2]);
    return {x,y,z,size,player,mood:'lose',anchored:true,billboard:false,shadow:false,time:0,
      rx:Math.asin(clamp(scene.f[1],-1,1))+tremor*bounce,
      ry:yaw-side*.12+tremor*shiver,rz:side*(.055+.05*flinch*weight)+tremor*shiver*2.4};
  }

  function faceBodyBounds(models,form) {
    return ['sword','wand'].includes(id(form))?{midY:.50,span:1}:models.bounds(form);
  }

  function actorFaceBounds(scene,form,pose,center){
    const models=window.HellDemoModels3D;
    const face=center??models.facePoint(scene,form,pose),half=models.faceSize(form,pose.size)*.53;
    return window.HellWitchDialogue.faceBounds(scene,[-1,1].flatMap(x=>[-1,1].map(y=>
      face.map((value,i)=>value+half*(x*scene.r[i]+y*scene.up[i])))));
  }

  function sweat(scene,pose,face,clock,flinch,reduced) {
    const sign=pose.player?1:-1;
    const w=pose.size;
    for(let i=0;i<(reduced?2:3);i++){
      const age=reduced?.21+i*.27:(clock*(1.8+.9*flinch)+i/3+pose.player*.19)%1;
      const arc=t=>face.map((c,j)=>c+w*(scene.r[j]*sign*(.17+.36*t)+scene.up[j]*(.03+.75*t-.96*t*t)));
      const start=Math.max(0,age-.19);
      scene.ink.line([arc(start),arc(between(start,age,.5)),arc(age)],w*.010,glow('#80dbff',.70),4);
      scene.ink.tube(arc(Math.max(0,age-.11)),arc(age),0,w*.027,glow('#d3f6ff'),6);
    }
  }

  function scanSpell(scene,eyes,palm,target,spot,reduced) {
    const radius=.15+.11*spot;
    scene.spotlight?.({x:target[0],y:target[1]-.25,z:target[2],size:.62},.22*spot);
    for(const sign of [-1,1]){
      const rim=target.map((c,i)=>c+sign*scene.r[i]*radius+scene.up[i]*radius*.35);
      ray(scene,eyes,rim,(reduced?.008:.012)*spot,lavender);
    }
    ray(scene,palm,target,.015*spot,plum);
    const center=target.map((c,i)=>c-scene.f[i]*.045);
    const rim=Array.from({length:21},(_,i)=>center.map((c,j)=>
      c+radius*(scene.r[j]*Math.cos(i*tau/20)+scene.up[j]*Math.sin(i*tau/20))));
    scene.ink.line(rim,.014*spot,glow(plum,.69+.28*spot),4);
  }

  function secondaryBeam(scene,from,join,width,wind,impact,reduced) {
    if(!from||wind<=.02||impact>=1)return;
    const launch=lerp(from,join,smooth(impact));
    const center=lerp(launch,join,.46);
    center[1]-=.13*(1-impact);
    ray(scene,launch,center,width*(reduced?.23:.36),lavender);
    ray(scene,center,join,width*(reduced?.24:.40),lavender);
    if(!reduced&&wind<.79){
      spark(scene,join,width*1.34,pale);
    }
  }

  function reverseBeam(scene,hands,point,time,reduced,live) {
    if(time<castTime || time>=timeline.impact+.20)return;
    const wind=interval(time,castTime,timeline.impact);
    const impact=interval(time,timeline.impact,timeline.impact+.20);
    const from=hands[0];
    const pathEnd=lerp(from,point,smooth(wind));
    const head=lerp(from,pathEnd,smooth(impact));
    const thickness=between(.034,live?.112:.136,Math.sin(wind*Math.PI*.5))*(1-impact);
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
    const junction=lerp(head,pathEnd,.46);
    secondaryBeam(scene,hands[1],junction,thickness,wind,impact,reduced);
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
    if(time>=timeline.bind)return;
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

  function resultText({player,result}) {
    const name=result.name;
    const last=name.charCodeAt(name.length-1);
    const particle=last>=0xac00&&last<=0xd7a3&&(last-0xac00)%28!==0?'이':'가';
    return `${player+1}P는 '${name}'${particle} 돼 버렸다!`;
  }

  function resultCaption(ctx,scene,transform,tint,opacity) {
    const {left,right,top,bottom}=window.Hell3D.playfieldBounds(ctx);
    const x=(left+right)/2,y=(top+bottom)/2+scene.viewHeight*.255;
    ctx.save();
    ctx.globalAlpha*=opacity;
    ctx.font='900 29px Noto Sans KR, sans-serif';
    const name=transform.result.name,width=ctx.measureText(name).width+44;
    ctx.beginPath();
    ctx.roundRect(x-width/2,y,width,40,8);
    ctx.fillStyle='#171622';
    ctx.fill();
    ctx.strokeStyle=tint;
    ctx.lineWidth=1.5;
    ctx.stroke();
    ctx.fillStyle='#fff2e6';
    ctx.textBaseline='middle';
    ctx.textAlign='center';
    ctx.fillText(name,x,y+20);
    ctx.restore();
  }

  function transformedBody(scene,transform,anchor,destination,reduced,live) {
    const {time,result,player}=transform;
    const models=window.HellDemoModels3D,tint=player===0?gold:mint;
    const {midY,span}=models.bounds(result);
    const into=smooth(interval(time,timeline.bind,timeline.bind+(reduced?.26:.43)));
    const rejoin=smooth(interval(time,rejoinStart,rejoinEnd));
    const emphasis=into*(1-rejoin),depth=2.78;
    const viewSize=live?destination.size:depth*.96/(span*scene.lens);
    const front=live?[destination.x,destination.y,destination.z]:cameraPoint(scene,depth,0,.11-midY*viewSize);
    const {r,up,f}=scene;
    const from=[anchor.x,anchor.y,anchor.z], to=[destination.x,destination.y,destination.z];
    const [x,y,z]=live?front:lerp(lerp(from,front,into),to,rejoin);
    const yaw=(px,pz)=>Math.atan2(scene.eye[0]-px,scene.eye[2]-pz);
    const turn=(a,b,t)=>a+Math.atan2(Math.sin(b-a),Math.cos(b-a))*t;
    const size=live?viewSize:between(between(anchor.size,viewSize,into),destination.size,rejoin);
    const pitch=Math.asin(clamp(f[1],-1,1));
    if(!live)models.hero(scene,result,{
      x,y,z,size,player,time,mood:transform.victory?'win':'action',anchored:true,billboard:false,shadow:false,
      ry:turn(turn(anchor.ry??0,yaw(front[0],front[2]),into),yaw(destination.x,destination.z)+(destination.ry??0),rejoin),
      rx:between(between(anchor.rx??0,pitch,into),destination.rx??0,rejoin),
      rz:between(between(anchor.rz??0,0,into),destination.rz??0,rejoin)
    });
    if(emphasis>.10){
      const center=[x,y,z].map((c,i)=>c+midY*size*up[i]),radius=size*span*(.58+.12*into);
      const burst=1-smooth(interval(time,timeline.bind+.28,timeline.bind+.80));
      const points=Array.from({length:25},(_,i)=>{
        const angle=i*tau/24;
        return center.map((c,j)=>c+f[j]*(live?.12:.52)+radius*(r[j]*Math.cos(angle)+up[j]*Math.sin(angle)));
      });
      scene.ink.line(points,.023*emphasis,glow(tint,.55+.28*into),5);
      if(burst>0)for(let i=0;i<(reduced?4:10);i++){
        const a=i*tau/(reduced?4:10),spread=radius*(1.20+(.36+.12*(i%3))*(1-burst));
        const p=center.map((c,j)=>c+f[j]*.28+spread*(r[j]*Math.cos(a)+up[j]*Math.sin(a)));
        spark(scene,p,size*emphasis*burst*(i%2?.13:.20),i%2?tint:pale);
      }
      if(!live)scene.overlay(ctx=>resultCaption(ctx,scene,transform,tint,emphasis));
    }
  }

  function draw(scene,transform,{actors,anchors,witch={x:0,y:.26,z:-2.6,size:2.55},manifest=true,live=transform?.live??false,witchTalk=transform?.witchTalk}) {
    if(!transform) return;
    const {time,player,forms,result}=transform;
    const old=actors[player], partner=actors[1-player], anchor=anchors[id(result)];
    const models=window.HellDemoModels3D;
    const tint=player===0?gold:mint;
    const lowMotion=reduce(transform);
    const clock=transform.elapsed??time, choosing=!live&&time<castTime&&witchTalk?.kind==='fail'&&witchTalk.step===1;
    const failCommand=witchTalk?.kind==='fail'&&witchTalk.step===2;
    const command=!live&&(failCommand||witchTalk?.kind!=='fail'&&time>=.58||time>=castTime);
    const lock=choosing?smooth(witchTalk.gaze?.lock??0):command?(failCommand?1:smooth(interval(time,.58,castTime))):0;
    const chosen=player?1:-1;
    const look=choosing?between(lowMotion?0:witchTalk.gaze?.scan??-1,chosen,lock):command?chosen*lock:null;
    const flinch=i=>look===null?0:Math.max(0,(i?1:-1)*look);
    let faces,poses,oldPose={...old,player};
    if(!live){
      const settle=1-smooth(interval(time,timeline.impact-.07,timeline.impact));
      poses=forms.map((form,i)=>foregroundPose(scene,form,i,clock,flinch(i),settle,lowMotion));
      oldPose=poses[player];
      if(time<timeline.impact){
        faces=poses.map((pose,i)=>models.facePoint(scene,forms[i],pose));
        poses.forEach((pose,i)=>{
          models.hero(scene,forms[i],pose);
          sweat(scene,pose,faces[i],clock,flinch(i),lowMotion);
        });
      }
      const retreat=smooth(interval(time,timeline.impact+.12,timeline.roulette+.84));
      const depth=6.40,height=depth/scene.lens;
      const center=cameraPoint(scene,depth,0,-height*.21);
      const reveal=smooth(interval(time,timeline.lock,timeline.bind+.22));
      const separate=transform.mutationId||transform.entrance ? .74+.26*reveal : reveal;
      const lead=[witch.x,witch.y,witch.z].map((v,i)=>v-scene.r[i]*chosen*2.32*separate);
      const position=lerp(center,lead,retreat),size=between(height*1.18,witch.size,retreat);
      const hat=scene.project(position.map((v,i)=>v+(i===1?size*1.03:0)));
      const top=(scene.viewHeight-scene.fieldHeight)*.5+20;
      const drop=Math.max(0,top-hat.y)*2*hat.depth/(scene.viewHeight*scene.lens);
      const [x,y,z]=position.map((v,i)=>v-scene.up[i]*drop);
      witch={...witch,x,y,z,size,
        rx:Math.asin(clamp(scene.f[1],-1,1))*.72*(1-retreat)};
    }
    const mood=oldPose.mood??'idle';
    const face=faces?.[player]??models.facePoint(scene,forms[player],oldPose);
    const landing=models.facePoint(scene,result,{...anchor,player,anchored:true,billboard:false});
    const focus=anchors[transform.focusId];
    if(focus){
      const light=smooth(interval(time,timeline.roulette,timeline.roulette+.20))*(1-smooth(interval(time,timeline.lock,timeline.bind)));
      scene.spotlight?.(focus,light*(live?.34:1));
    }
    const lookFade=1-smooth(interval(time,timeline.impact+.08,timeline.roulette+.78));
    const activeLook=look===null||lookFade<=0?null:look*lookFade;
    const rig=portal(scene,witch,time,lowMotion,manifest,witchTalk,live,clock,activeLook,
      transform.victory?gold:lock>.8?tint:lavender);
    const {hands,eyes}=rig;
    if(!live&&witchTalk&&rig.head){
      const keep=time<timeline.impact?poses.map((pose,i)=>actorFaceBounds(scene,forms[i],pose,faces[i])):[];
      scene.overlay(ctx=>window.HellWitchDialogue.anchor(ctx,rig.head,[rig.face,...keep]));
    }
    const casting=witchTalk?.kind!=='fail'||witchTalk.step===2;
    if(eyes&&choosing)scanSpell(scene,eyes,hands[0],lerp(faces[0],faces[1],(look+1)/2),.31+.30*Math.abs(look),lowMotion);
    if(!live&&lock>.1&&time<timeline.impact){
      scene.spotlight?.(oldPose,.47*lock);
      const size=models.faceSize(forms[player],oldPose.size);
      const center=face.map((v,i)=>v+scene.f[i]*.09-scene.up[i]*size*.04);
      for(const side of [-1,1])for(const vertical of [-1,1]){
        const point=(x,y)=>center.map((v,i)=>v+size*(side*x*scene.r[i]+vertical*y*scene.up[i]));
        scene.ink.line([point(.48,.68),point(.74,.68),point(.74,.43)],.020*lock,glow(tint),4);
      }
    }
    if(casting)reverseBeam(scene,hands,face,time,lowMotion,live);
    clearImpact(scene,face,time,lowMotion);
    shelfMarks(scene,transform,anchors,time,lowMotion);
    if(time>=timeline.impact&&time<timeline.bind){
      hoveringFace(scene,player,face,landing,time,lowMotion,oldPose.size,mood,
        models.faceSize(forms[player],oldPose.size),models.faceSize(result,anchor.size));
    }
    if(!live&&!lowMotion&&time>=timeline.impact&&time<timeline.bind+.38){
      const u=interval(time,timeline.impact,timeline.bind+.38),r=anchor.size*(.44+.12*Math.sin(u*Math.PI));
      for(let k=0;k<9;k++){
        const a=k*tau/9+4.9*u;
        const pos=[anchor.x+r*Math.cos(a),anchor.y+anchor.size*(.49+.39*Math.sin(a+u*5)),anchor.z+r*.71*Math.sin(a)];
        spark(scene,pos,.123*Math.sin(Math.PI*u),k%3?lavender:tint);
      }
    }
    if(time>=timeline.bind)transformedBody(scene,transform,anchor,live?old:beside(scene,old,partner),lowMotion,live);
  }

  function victoryShift(scene,pose,time,lowMotion) {
    const {bind}=victoryTimeline;
    const power=smooth(interval(time,.30,bind))*(1-smooth(interval(time,bind,1.30)));
    if(!power)return;
    const {x,y,z,size,player}=pose,tint=player?mint:gold;
    const center=[x,y+size*.57,z], spread=interval(time,bind,1.30);
    for(const side of [-1,1]){
      const path=[];
      for(let i=0;i<=20;i++){
        const t=i/20,a=t*tau*1.25+(lowMotion?0:time*3)+side*Math.PI*.5;
        const r=size*(.39+.15*Math.sin(t*Math.PI)+.46*spread);
        path.push([x+r*Math.cos(a),y+size*(.04+.99*t),z+r*Math.sin(a)]);
      }
      scene.ink.line(path,.041*power,glow(tint,.72),5);
    }
    if(!lowMotion)scatter(scene,center,{time,ratio:.48+spread,radius:size*.78,width:.16*power,tint});
  }

  window.HellDemoTransform3D=Object.freeze({
    timeline,victoryTimeline,victoryShift,showPlayer,showProp,propLook,restock,witchHands,witchGesture,handGlints,resultText,actorFaceBounds,
    propReveal:(transform,form)=>propLook(transform,form).reveal,
    propOutline:(transform,form)=>propLook(transform,form).outline,
    draw
  });
})();
