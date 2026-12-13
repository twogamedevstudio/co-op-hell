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
  const staged = spell => Number.isInteger(spell?.vignette)&&spell.vignette>=0&&spell.vignette<5;

  function showPlayer(transform,index,live=transform?.live??false) {
    if(!transform)return true;
    if(!live&&staged(transform))return false;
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

  function portal(scene,witch,time,reduced,manifest,talk,live,wallTime,look,tint,story) {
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
    const beat=story&&time>=timeline.impact?witchGesture({kind:'fail',step:2},time,reduced)
      :talk?witchGesture(talk,time,reduced):null;
    const vocalClock=Number.isFinite(wallTime)?wallTime:talk&&talk.step<2
      ?.60+(talk.step??0)*1.27+(talk.progress??0)*1.27:time;
    const dialogue=window.HellWitchDialogue,models=window.HellDemoModels3D;
    const pose={...witch,y:witch.y-.25*(1-landed)+(beat?.lift??0),size:height*(.24+landed*.76),
      time:vocalClock,lowMotion:reduced,action:beat?.action??.88*pulse(time,.54,1.39),
      expression:talk?dialogue.expression(talk):undefined,speaking:!!talk,gaze:look??undefined,
      taunt:talk?.step===0?talk.progress:undefined,
      rx:beat?.rx??0,ry:beat?.ry??0,rz:beat?.rz??(reduced?0:.065*Math.sin(time*2.5)*(1-into))};
    pose.rx+=witch.rx??0;
    if(story){
      pose.taunt=undefined;
      if(!reduced){
        const laugh=interval(time,timeline.impact+.48,timeline.lock);
        pose.motion=laugh>0?'laugh':story.motion;
        pose.actionPhase=laugh>0?laugh:story.actionPhase;
      }
    }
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

  function failureCamera(spell,view,lowMotion=reduce(spell)){
    if(lowMotion||!spell||spell.time>=rejoinEnd)return view;
    const {time}=spell,side=spell.player?1:-1;
    const dolly=smooth(interval(time,timeline.roulette,timeline.bind))*(1-smooth(interval(time,timeline.bind,rejoinEnd)));
    const orbit=dolly*(1-2*smooth(interval(time,timeline.lock,rejoinStart)));
    const viewAt=(eye,aim,zoom)=>({...view,
      eye:view.eye.map((v,i)=>v+eye[i]+[side*.96*orbit,-.61*dolly,-.58*dolly][i]),
      target:view.target.map((v,i)=>v+aim[i]+[side*.21*dolly,.08*dolly,0][i]),fov:view.fov+zoom-1.65*dolly});
    if(!staged(spell)){
      const summon=smooth(interval(time,0,castTime))*(1-smooth(interval(time,timeline.impact,timeline.roulette+.6)));
      return viewAt([-side*.72*summon,-.49*summon,-.25*summon],[0,.12*summon,0],-summon);
    }
    const {ease,arc,gaze}=window.HellWitchFailure.stage(spell);
    const track=ease(.18,1.34),catchUp=ease(3.64,4.74),push=ease(4.78,5.84);
    let x,y,z,pan,tilt,zoom;
    switch(spell.vignette){
      case 0:{
        const chase=ease(.7,3.54),yank=ease(3.5,4.25);
        x=-1.24*arc(.45,3.95)+.8*yank;y=-.82*chase+.7*yank;z=1.6*chase-1.8*yank;
        pan=.65*yank;tilt=.18*chase;zoom=1.3*chase-3.8*yank;break;
      }
      case 1:{
        const rise=arc(1.35,3.8);
        x=-1.78*track+2.78*ease(1.95,4.16);y=-1.22*rise+.58*catchUp;z=-.69*track;
        pan=.6*gaze*side;tilt=.66*rise+.21*catchUp;zoom=-1.42*track;break;
      }
      case 2:{
        const pass=gaze*side;
        x=-.65*pass;y=1.21*track-.86*catchUp;z=-.42*track;
        pan=.72*pass;tilt=.2*track;zoom=-2.3*catchUp;break;
      }
      case 3:{
        const sweep=arc(.26,3.6),rebound=arc(2.72,4.67);
        x=2.42*sweep-1.74*rebound;y=-.66*sweep+.78*rebound;z=-.62*rebound;
        pan=.42*side*gaze;tilt=.32*rebound;zoom=-2.58*rebound;break;
      }
      case 4:{
        const lift=ease(3.68,4.8);
        x=.94*track-.74*lift;y=2.12*track-2.65*lift;z=.46*track-.96*lift;
        pan=.64*side*gaze;tilt=.15*track+.52*lift;zoom=-1.7*lift;break;
      }
    }
    const settle=smooth(interval(time,timeline.impact+.08,timeline.roulette+.91));
    const follow=1-smooth(interval(time,timeline.lock,timeline.bind));
    const hit=pulse(time,timeline.impact,timeline.impact+.22)*Math.sin((time-timeline.impact)*53);
    const offset=(a,b)=>between(a,b,settle)*follow;
    const eye=[side*offset(x,.63)+.035*hit,offset(y,.22)+.024*hit,offset(z-.42*push,-.18)];
    const aim=[side*offset(.77*pan+.08*push,.37),offset(tilt+.1*push,.25),0];
    return viewAt(eye,aim,offset(zoom-1.47*push,-1.5));
  }

  function storyPose(spell,actor,story,low){
    const {t,ease,arc,phase}=story,{player}=actor,side=player?1:-1,chosen=player===spell.player;
    const post=chosen?0:spell.time-timeline.impact;
    let x=0,y=0,z=0,lean=0,turn=0,pitch=0,squash=0,moving=0,mood='action',motion,actionPhase,caughtAt;
    function gesture(a,b,sword,wand){
      if(t<a||t>b)return;
      motion=player?wand:sword;actionPhase=phase(a,b);
    }
    switch(spell.vignette){
      case 0:{
        const run=ease(.44,.95)*(1-ease(3.31,3.54));
        const dash=ease(.58,3.65),snag=ease(3.58,4.18),tug=arc(3.57,4.44),stride=Math.sin(12*t+player*1.5)*run;
        x=.64*dash-(chosen?1.02:.21)*snag+.1*stride;
        z=1.75*dash-(chosen?1.22:.69)*snag;
        y=(chosen?.42:.17)*tug;
        lean=-.2*run+.1*stride+(chosen?-.36:.29)*tug+.12*snag;
        turn=.37*run-.63*arc(1.8,2.93)-.38*snag;
        pitch=.16*run-.21*tug;moving=run;squash=.08*snag-.09*tug;
        gesture(3.54,5.7,'brace','wave');
        caughtAt=3.58;
        mood=t<.44?'action':t<1.26?'shock':'lose';break;
      }
      case 1:{
        const bow=arc(.53,1.63),claim=chosen?ease(1.9,2.87):arc(1.32,2.81);
        const jump=arc(chosen?2.04:1.54,chosen?3.07:2.24),bonk=arc(3.47,4.02);
        x=-.41*claim;z=.51*claim;y=.47*jump+.12*arc(3.77,4.28);
        pitch=.35*bow-.19*claim+.25*bonk;lean=.18*claim+(chosen?-.27:.18)*bonk;
        squash=.14*bow+.21*bonk-.1*jump;turn=-.34*arc(2.9,4.92);
        gesture(.51,1.64,'bow','wave');gesture(1.65,3.49,'cheer','cheer');gesture(3.52,4.96,'brace','wave');
        caughtAt=3.51;
        mood=t>=1.65&&chosen?'cheer':'win';break;
      }
      case 2:{
        const receive=chosen?arc(2.27,2.91)+arc(3.85,4.39):arc(1.26,1.94)+arc(3.17,3.78);
        const toss=chosen?arc(2.6,3.17):arc(1.52,2.25)+arc(3.37,3.98);
        const startle=arc(4.25,4.98);
        x=.24*receive-.38*toss+.31*startle;turn=-.32*ease(.47,1.27)+.22*startle;
        lean=-.22*receive+.26*toss-.28*startle;pitch=.14*receive-.21*startle;
        y=.19*toss+.34*startle;squash=.13*receive-.09*toss;
        gesture(chosen?2.28:1.23,chosen?3.21:2.27,'rally','conjure');
        gesture(chosen?3.92:3.16,chosen?4.92:4.05,'brace','spell');
        caughtAt=4.24;
        mood=receive>.3?'shock':toss>.4?'win':'action';break;
      }
      case 3:{
        const fire=chosen?arc(1.97,2.92):arc(1,1.97),wind=chosen?arc(1.43,2.32):arc(.55,1.36);
        const bounce=arc(4.03,4.76),recoil=chosen?bounce:.4*bounce;
        x=.2*wind-.45*fire+.31*recoil;z=.33*fire+.59*recoil;
        y=.22*fire+.28*recoil;lean=-.21*wind+.34*fire-.38*recoil;
        turn=-.44*arc(.42,3.65);pitch=.22*fire-.31*recoil;squash=.12*wind-.09*fire;
        gesture(chosen?1.56:.58,chosen?2.99:2.03,'rally','spell');gesture(3.81,4.98,'brace','wave');
        caughtAt=4.11;
        mood=t<2.61?'action':t<3.56?chosen?'cheer':'win':'shock';break;
      }
      case 4:{
        const dodge=chosen?arc(2.07,3.63):arc(1.38,2.67),grip=ease(3.38,3.75);
        const lift=ease(3.68,4.63),kick=Math.sin((t-4)*15)*lift;
        x=.64*dodge-(chosen?.12:.59)*lift;z=.42*dodge;
        y=.14*dodge+(chosen?.92*lift+.07*kick:.57*arc(4.09,4.95));
        lean=-.24*dodge+(chosen?.17*kick:.27*lift);pitch=-.18*grip;
        squash=chosen?.15*arc(3.39,3.94)-.1*lift:0;
        gesture(1.28,2.61,'brace','wave');gesture(3.53,5.91,'rally','conjure');
        caughtAt=3.38;
        mood=dodge>.12?'shock':!chosen&&t>=2.67?'cheer':'lose';break;
      }
    }
    const brace=chosen?ease(4.89,5.59):0;
    if(t>=caughtAt)mood=t<caughtAt+.56?(chosen?'hurt':'shock'):(chosen?'lose':'action');
    if(!chosen&&spell.time>=timeline.impact){
      if(spell.time<timeline.bind)mood=post<.66?'shock':'action';
      else mood=spell.time<timeline.bind+.42?'shock':'cheer';
    }
    if(low)return {...actor,anchored:true,shadow:false,lowMotion:true,time:0,mood,winMix:0};
    const recover=chosen?0:smooth(interval(post,.02,.97));
    const recoil=chosen?0:pulse(post,0,.59),watch=chosen?0:pulse(post,.26,3.92);
    const greeting=chosen?0:interval(spell.time,timeline.bind,rejoinEnd);
    const weight=1-recover;
    const reset=chosen?0:ease(4.23,5.45);
    if(chosen)gesture(4.96,6.45,'brace','wave');
    if(!chosen&&post>0){
      motion=player?'wave':greeting?'rally':'brace';actionPhase=greeting||interval(post,0,1.46);
    }
    const action=actionPhase==null?0:Math.sin(Math.PI*actionPhase);
    return {...actor,anchored:!moving,shadow:false,lowMotion:false,time:t+Math.max(0,post),
      x:actor.x+side*(x*weight*(1-reset)+.09*recoil-.25*watch),z:actor.z+z*weight*(1-reset),
      y:actor.y+y*weight+.16*recoil+.1*Math.sin(Math.PI*greeting),rx:(pitch*(1-brace)-.06*brace)*weight,
      ry:side*(turn*weight*(1-brace)-.33*watch),rz:side*((lean-.09*brace)*weight-.13*recoil+.15*watch),
      squash:(squash+.07*brace)*weight,moving:moving*weight,jump:y*weight,
      motion,actionPhase,action:.31*action,mood,winMix:Number(t<caughtAt&&
        (spell.vignette===1||spell.vignette===3&&t>2.61))};
  }

  function storyProps(scene,spell,story,poses,faces,hands,low){
    const {t,side,ease,arc,phase}=story,d=scene.ink,p=spell.player,other=1-p;
    const hand=hands[other],quiet=low?0:1,fade=low?Number(t<5.72):1-ease(5.19,5.72);
    if(!fade)return;
    const at=(point,s,draw,rz=0,ry=0)=>{
      if(s>0)d.group({x:point[0],y:point[1],z:point[2],sx:s,sy:s,sz:s,rz,ry},draw);
    };
    // Starter expressions tilt their sockets; static props must not follow that tilt.
    const socket=i=>low?window.HellDemoModels3D.facePoint(scene,spell.forms[i],{...poses[i],mood:'idle'}):faces[i];
    const beside=i=>{
      const [x,y,z]=socket(i);
      return [x+(i?-1:1)*.55,y-.33,z+.33];
    };
    const toss=(from,to,a,b,h,clock=t)=>{
      const u=interval(clock,a,b),pos=lerp(from,to,u);
      pos[1]+=Math.sin(Math.PI*u)*h;
      return pos;
    };
    const top=i=>{
      const [x,y]=socket(i);
      return [x,Math.max(poses[i].y+poses[i].size*.94,y+.45),poses[i].z];
    };
    const brass='#ffbc54',ruby='#ea456f',shine=glow('#ffedac'),silk=glow('#ff7cb5',.55);
    switch(spell.vignette){
      case 0:{
        if(!low)poses.forEach((a,i)=>{
          if(!a.moving)return;
          for(let k=0;k<4;k++){
            const u=(t*2.4+k/4)%1;
            const point=[a.x+(i?1:-1)*(.19-.47*u),.2+.14*u,a.z-1.26*u];
            ray(scene,point,[point[0],point[1]+.04,point[2]+.45],.042*a.moving*(1-u),gold);
          }
        });
        const throwLine=low?Number(t>=2.67):ease(2.67,3.62),pull=low?1:ease(3.59,3.96);
        if(!throwLine)return;
        const target=poses[p],end=lerp(hand,[target.x,target.y+.46,target.z],throwLine);
        const radius=(.96-.48*pull)*throwLine*fade;
        const points=Array.from({length:19},(_,i)=>{
          const u=i/18,v=Math.sin(u*Math.PI);
          const point=lerp(hand,end,u);
          point[0]+=side*.53*v*(1-pull);
          point[1]+=.77*v*(1-pull)+.08*v*quiet*Math.sin(t*17-u*8);
          return point;
        });
        d.line(points,.038*fade,silk);
        for(let i=0;i<2;i++)d.ring(end[0],end[1]+.13*i,end[2],radius,.028*fade,i?shine:silk,'xz',26);
        spark(scene,[end[0],end[1],end[2]+radius],.31*fade,gold);break;
      }
      case 1:{
        const award=low?Number(t>=.98):ease(.98,1.85),drop=low?1:ease(3.18,3.55);
        const to=low?top(p):lerp(top(other),top(p),ease(2.08,3.11));
        if(!low)to[1]+=.51*(1-drop)+.29*arc(2.08,3.11)+.19*arc(3.55,3.89);
        at(lerp(hand,to,award),fade*award,()=>{
          d.ring(0,0,0,.38,.072,brass,'xz',18);
          d.ring(0,.12,0,.39,.045,shine,'xz',18);
          for(let i=0;i<7;i++){
            const a=tau*i/7,x=.38*Math.sin(a),z=.38*Math.cos(a);
            d.tube([x,.09,z],[x*1.22,.41,z*1.22],.15,.013,brass,6);
            d.ball(x*1.22,.41,z*1.22,.065,.065,.065,ruby,0);
          }
          d.ball(0,.08,.4,.09,.13,.07,silk);
        },-.23*side*drop,quiet*(1-drop)*t*1.82);
        if(!low&&drop>0)scatter(scene,to,{time:t,ratio:phase(3.5,4.67),width:.16*(1-ease(3.77,4.67)),tint:gold});
        break;
      }
      case 2:{
        const a=beside(other),b=beside(p),pop=low?Number(t>=4.19):ease(4.19,4.43);
        const point=low?b:t<1.61?toss(hand,a,.77,1.61,.5):t<2.57?toss(a,b,1.78,2.57,.87):
          t<3.43?toss(b,a,2.78,3.43,.7):toss(a,b,3.52,4.07,.51);
        const spin=arc(1.78,2.57)-arc(2.78,3.43)+arc(3.52,4.07);
        at(point,fade*(low?Number(t>=.63):ease(.63,1.05)),()=>{
          d.box(0,0,0,.57,.46,.54,ruby);
          d.box(0,0,0,.095,.47,.55,brass);
          d.group({x:-side*.68*pop,y:.22+.81*pop,rz:side*pop*1.7},()=>{
            d.box(0,0,0,.63,.12,.59,silk);
            for(const k of [-1,1])d.ring(.11*k,.15,0,.107,.033,shine,'xy',12);
          });
          if(pop){
            d.line(Array.from({length:32},(_,i)=>[.11*Math.sin(i),.16+pop*i*.023,.11*Math.cos(i)]),.025,brass);
            spark(scene,[0,.2+.7*pop,0],.44*pop,gold);
          }
        },side*quiet*(-.62*spin+.1*arc(4.15,4.48)),.26*side);break;
      }
      case 3:{
        const a=beside(other),b=beside(p),mirror=low?[0,1.65,0]:[hand[0],hand[1]+.16,hand[2]+.27];
        const hit=low?Number(t>=4):ease(4,4.19);
        const reflect=low?Number(t>=2.53&&t<4.49):ease(2.53,3.17)*(1-ease(3.88,4.49));
        if(low&&reflect)d.line([a,mirror,b],.018,glow(gold));
        at(mirror,reflect,()=>{
          d.tube([0,-.86,0],[0,-.33,0],.085,.065,brass);
          d.ball(0,0,0,.48,.48,.08,glow('#66dbe2',.58));
          d.ring(0,0,0,.49,.071,brass,'xy',22);
          for(const x of [-.12,.06])ray(scene,[x-.17,-.22,.09],[x+.17,.22,.09],.035,pale);
        },side*(.36-.72*quiet*arc(3.25,3.84)),quiet*side*.67*arc(3.36,3.94));
        const path=u=>u<2.46?toss(a,b,1.38,2.24,.34,u):u<3.56?toss(b,mirror,2.46,3.31,.42,u):toss(mirror,b,3.56,4.13,.39,u);
        const ball=low?b:path(t),charge=(low?Number(t>=.85):ease(.85,1.38))*(1-hit);
        if(charge){
          d.ball(...ball,.18*charge,.18*charge,.18*charge,shine);
          d.ring(...ball,.21*charge,.034*charge,glow(mint),'xy',14);
          if(!low)d.line(Array.from({length:7},(_,i)=>path(t-.032*i)),.05*charge,glow(gold));
        }
        if(hit)for(let i=0;i<3;i++){
          const a=tau*i/3+t*4*quiet,[x,y,z]=top(p);
          spark(scene,[x+.54*Math.cos(a),y+.1+.11*Math.sin(a),z+.5*Math.sin(a)],.27*fade*hit,gold);
        }
        break;
      }
      case 4:{
        if(low&&t<.7)return;
        const clamp=low?Number(t>=3.27):ease(3.27,3.68),miss=quiet*arc(1.61,2.18);
        const point=low?top(p):lerp(top(other),top(p),ease(1.93,3.03));
        point[1]+=.45;
        if(!low){
          point[0]+=side*(.67*arc(1.38,2.67)-.64*arc(2.07,3.63));
          point[1]+=2.8*(1-ease(.7,1.78))+.49*arc(2.01,3.17)+3*(1-fade);
        }
        at(point,1,()=>{
          d.tube([0,0,0],[0,5,0],.046,.046,brass);
          d.tube([0,-.08,0],[0,.25,0],.27,.14,'#493353',9);
          d.ring(0,.03,0,.25,.043,shine,'xz',12);
          d.ball(0,.02,.24,.083,.083,.054,silk);
          for(const k of [-1,1]){
            const spread=.84-.44*(clamp+miss);
            const elbow=[k*spread,-.33,0],toe=[k*(spread-.13),-.89,.06];
            d.line([[0,0,0],elbow,toe],.069,brass);
            d.tube(toe,[toe[0]-k*.22,-.84,.06],.084,.008,shine);
            d.ball(...elbow,.096,.096,.096,ruby);
          }
        });break;
      }
    }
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

  function hoveringFace(scene,player,origin,landing,time,reduced,scale,mood,fromSize,toSize,story) {
    const isTravel=time>=timeline.lock;
    if(story)mood=time<timeline.impact+.42?'hurt':isTravel?'lose':'shock';
    if(story&&reduced){
      const [x,y,z]=isTravel?landing:origin;
      if(isTravel)ray(scene,origin,landing,.015,lavender);
      window.HellDemoModels3D.face(scene,{x,y,z,player,size:isTravel?toSize:fromSize,mood});
      return;
    }
    const hoverT=smooth(interval(time,timeline.impact,timeline.impact+.43));
    const camera=eyeProgress(scene), yaw=Math.atan2(camera[0]-origin[0],camera[2]-origin[2]);
    const drift=.29*hoverT;
    const hover=[
      origin[0]+Math.sin(yaw)*drift,
      origin[1]+scale*.47*hoverT,
      origin[2]+Math.cos(yaw)*drift
    ];
    if(story){
      const float=smooth(interval(time,timeline.impact+.08,timeline.roulette+.92));
      hover[0]=between(hover[0],story.side*1.86,float);
      hover[1]=between(origin[1]+.41*hoverT,2.43,float);
      hover[2]=between(hover[2],.46,float);
    }
    const flight=interval(time,timeline.lock,timeline.bind), blend=smooth(flight);
    const point=isTravel?lerp(hover,landing,blend):hover.slice();
    if(isTravel) point[1]+=(reduced?.24:.73)*Math.sin(Math.PI*flight);
    else if(!reduced && time>timeline.impact+.32) point[1]+=.064*Math.sin((time-timeline.impact)*5.3)*hoverT*
      (story?pulse(time,timeline.impact+.32,timeline.lock):1);
    if(isTravel&&!reduced&&flight>.04&&flight<.97){
      for(let n=1;n<=6;n++){
        const behind=clamp(flight-n*.058);
        const echo=lerp(hover,landing,smooth(behind));
        echo[1]+=.73*Math.sin(Math.PI*behind);
        spark(scene,echo,.105-n*.010,n%2?lavender:plum);
      }
    }
    const size=between(between(fromSize,Math.max(story?.52:0,fromSize*1.31),hoverT),toSize,blend);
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

  function summoningSeal(scene,anchor,time,tint,reduced,live){
    const {impact,lock,bind}=timeline;
    if(time<=impact||time>=bind+.28)return;
    const power=smooth(interval(time,impact,impact+.3))*(1-smooth(interval(time,bind,bind+.28)));
    const spin=reduced?0:time*1.35,reach=smooth(interval(time,impact,lock));
    const {x,z,size}=anchor,y=anchor.y+.018,r=size*(.64+.11*reach);
    const goldEdge=time>=lock?tint:lavender;
    const point=(a,k,h=0)=>[x+Math.cos(a)*r*k,y+h*size,z+Math.sin(a)*r*k];
    for(const k of [.75,1])scene.ring(x,y,z,r*k,.009*size*power,glow(k===1?goldEdge:plum),'xz',32);
    for(let i=0;i<8;i++){
      const a=spin+i*tau/8;
      scene.ink.line([point(a-.12,.82),point(a,1.06),point(a+.12,.82)],.009*size*power,glow(i%2?plum:goldEdge),4);
      if(!reduced)spark(scene,point(-a,.85,((time*.68+i*.375)%1)*1.14),.068*size*power,i%2?tint:pale);
    }
    if(!reduced)for(const side of [-1,1]){
      const trail=Array.from({length:19},(_,i)=>{
        const u=i/18;
        return point(spin*2+side*Math.PI/2-u*5.8,.96-.31*u,.04+u*(.44+.74*reach));
      });
      scene.ink.line(trail,.008*size*power,glow(side>0?goldEdge:plum),4);
    }
    const p=scene.project(x,y,z);
    if(!p.visible)return;
    const width=r*scene.lens*scene.viewHeight/(2*p.depth);
    scene.overlay(ctx=>{
      const top=p.y-width*3.9;
      ctx.save();ctx.globalCompositeOperation='screen';ctx.globalAlpha=power*(live?.55:1);
      const wash=ctx.createLinearGradient(0,top,0,p.y);
      wash.addColorStop(0,goldEdge+'00');wash.addColorStop(.6,goldEdge+'22');wash.addColorStop(1,goldEdge+'54');
      ctx.fillStyle=wash;ctx.beginPath();
      ctx.moveTo(p.x-width*.23,top);ctx.lineTo(p.x+width*.23,top);
      ctx.lineTo(p.x+width,p.y);ctx.lineTo(p.x-width,p.y);ctx.fill();ctx.restore();
    });
  }

  function bindBurst(scene,center,radius,tint,age,live){
    const u=age/.62,power=(1-u)**2,spread=radius*(1.82-1.27*power);
    const point=(a,r)=>center.map((v,j)=>v+r*(scene.r[j]*Math.cos(a)+scene.up[j]*Math.sin(a))+scene.f[j]*.12);
    scene.ink.line(Array.from({length:33},(_,i)=>point(i*tau/32,spread)),radius*.048*power,glow('#fff8d6',1),4);
    for(let i=0;i<14;i++){
      const a=tau*i/14+.17,r=spread*(.76+.16*(i%4));
      const p=point(a,r);p[1]+=radius*(.74*u-1.56*u*u);
      const size=radius*(1-u)*.092;
      if(i%2)spark(scene,p,size*1.9,tint);
      else scene.box(...p,size,size*1.68,size*.24,glow(i%4?gold:lavender),u*6,a,u*8+a);
    }
    if(age<.16)scene.overlay(ctx=>{
      const p=scene.project(center),r=scene.viewHeight*(live?.29:.64);
      const flash=ctx.createRadialGradient(p.x,p.y,0,p.x,p.y,r);
      flash.addColorStop(0,'#fffef5');flash.addColorStop(.38,'#ffedab99');flash.addColorStop(1,'#ffc97800');
      ctx.save();ctx.globalAlpha=.84*(1-age/.16)**2;ctx.fillStyle=flash;ctx.fillRect(p.x-r,p.y-r,2*r,2*r);ctx.restore();
    });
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
    const still=staged(transform)&&reduced&&!live;
    const [x,y,z]=still?from:live?front:lerp(lerp(from,front,into),to,rejoin);
    const yaw=(px,pz)=>Math.atan2(scene.eye[0]-px,scene.eye[2]-pz);
    const turn=(a,b,t)=>a+Math.atan2(Math.sin(b-a),Math.cos(b-a))*t;
    const age=time-timeline.bind,pop=reduced||live?0:.16*Math.sin(age*23)*Math.exp(-age*6)*(1-rejoin);
    const size=still?anchor.size:live?viewSize:between(between(anchor.size,viewSize,into),destination.size,rejoin)*(1+pop);
    const pitch=Math.asin(clamp(f[1],-1,1));
    const reaction=staged(transform)&&!reduced?pulse(time,timeline.bind,rejoinStart):0;
    const mood=staged(transform)?(time<timeline.bind+.3?'hurt':time<rejoinStart?'shock':'lose')
      :transform.victory?'win':'action';
    if(!live)models.hero(scene,result,{
      x,y,z,size,player,time,mood,anchored:true,billboard:false,shadow:false,
      ry:still?anchor.ry??0:turn(turn(anchor.ry??0,yaw(front[0],front[2]),into),yaw(destination.x,destination.z)+(destination.ry??0),rejoin),
      rx:still?anchor.rx??0:between(between(anchor.rx??0,pitch,into),destination.rx??0,rejoin),
      rz:between(between(anchor.rz??0,0,into),destination.rz??0,rejoin)+reaction*.13*Math.sin((time-timeline.bind)*11)
    });
    const center=[x,y,z].map((c,i)=>c+midY*size*up[i]),radius=size*span*(.58+.12*into);
    if(!reduced&&age<.62)bindBurst(scene,center,radius,tint,age,live);
    if(emphasis>.10){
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
    const story=!live&&staged(transform)?window.HellWitchFailure.stage(transform):null;
    const clock=story?transform.storyTime??transform.elapsed:transform.elapsed??time;
    const choosing=!story&&!live&&time<castTime&&witchTalk?.kind==='fail'&&witchTalk.step===1;
    const failCommand=witchTalk?.kind==='fail'&&witchTalk.step===2;
    const command=!live&&(failCommand||witchTalk?.kind!=='fail'&&time>=.58||time>=castTime);
    const lock=story?story.lock:choosing?smooth(witchTalk.gaze?.lock??0):command?(failCommand?1:smooth(interval(time,.58,castTime))):0;
    const chosen=player?1:-1;
    const look=story?lowMotion?chosen*lock:story.gaze:choosing?between(lowMotion?0:witchTalk.gaze?.scan??-1,chosen,lock):command?chosen*lock:null;
    const flinch=i=>look===null?0:Math.max(0,(i?1:-1)*look);
    let faces,poses,oldPose={...old,player};
    if(!live){
      const settle=1-smooth(interval(time,timeline.impact-.07,timeline.impact));
      poses=forms.map((form,i)=>story?storyPose(transform,actors[i],story,lowMotion):foregroundPose(scene,form,i,clock,flinch(i),settle,lowMotion));
      oldPose=poses[player];
      if(time<timeline.impact){
        faces=poses.map((pose,i)=>models.facePoint(scene,forms[i],pose));
        poses.forEach((pose,i)=>{
          models.hero(scene,forms[i],pose);
          if(!story||pose.mood==='lose'&&!lowMotion)sweat(scene,pose,faces[i],clock,flinch(i),lowMotion);
        });
      }else if(story)models.hero(scene,forms[1-player],poses[1-player]);
      const still=story&&lowMotion;
      const retreat=still?0:smooth(interval(time,timeline.impact+.12,timeline.roulette+.84));
      const depth=story?scene.eye[2]+1.65:6.40,height=depth/scene.lens;
      const center=cameraPoint(scene,depth,story?-chosen*(still?1:lock)*.74:0,-height*.21);
      const reveal=smooth(interval(time,timeline.lock,timeline.bind+.22));
      const separate=transform.mutationId||transform.entrance ? .74+.26*reveal : reveal;
      const lead=[witch.x,witch.y,witch.z].map((v,i)=>v-scene.r[i]*chosen*2.32*separate);
      const position=lerp(center,lead,retreat),size=between(height*1.18,witch.size,retreat);
      const hat=scene.project(position.map((v,i)=>v+(i===1?size*1.03:0)));
      const top=(scene.viewHeight-(scene.fieldHeight??scene.viewHeight))*.5+20;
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
      transform.victory?gold:lock>.8?tint:lavender,story);
    const {hands,eyes}=rig;
    if(!live&&witchTalk&&rig.head){
      const keep=time<timeline.impact||story?poses.map((pose,i)=>actorFaceBounds(scene,forms[i],pose,faces?.[i])):[];
      scene.overlay(ctx=>window.HellWitchDialogue.anchor(ctx,rig.head,[rig.face,...keep]));
    }
    const casting=witchTalk?.kind!=='fail'||witchTalk.step===2;
    if(story&&faces)storyProps(scene,transform,story,poses,faces,hands,lowMotion);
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
    summoningSeal(scene,anchor,time,tint,lowMotion,live);
    shelfMarks(scene,transform,anchors,time,lowMotion);
    if(time>=timeline.impact&&time<timeline.bind){
      hoveringFace(scene,player,face,landing,time,lowMotion,oldPose.size,mood,
        models.faceSize(forms[player],oldPose.size),models.faceSize(result,anchor.size),story);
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
    failureCamera,draw
  });
})();
