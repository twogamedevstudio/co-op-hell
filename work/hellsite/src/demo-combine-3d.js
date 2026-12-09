(() => {
  'use strict';

  const timeline=Object.freeze({approach:.45,align:.92,dock:1.18,recoil:1.38,pose:1.50,duration:2.6});
  const names={torso:'몸통',leftArm:'왼팔',rightArm:'오른팔',leftLeg:'왼다리',rightLeg:'오른다리'};
  const seats=[0,1],colors=['#ffcc69','#72ede9'],edges=['#fff0bd','#c49cff'];
  const tau=2*Math.PI,glow=color=>({color,emissive:.95});
  const clamp=t=>Math.min(1,Math.max(0,t)),phase=(t,a,b)=>clamp((t-a)/(b-a));
  const ease=t=>t*t*(3-2*t),mix=(a,b,t)=>a+(b-a)*t,lerp=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t);
  const backOut=t=>1+2.70158*Math.pow(t-1,3)+1.70158*Math.pow(t-1,2);
  const brake=u=>1-Math.pow(1-clamp(u/.8),3);
  // Socket-local insertion direction, hover distance, seam radius and the plane across the seam.
  const sockets={
    leftArm:{axis:[1,0,0],reach:.40,r:.083,plane:'yz'},rightArm:{axis:[-1,0,0],reach:.40,r:.083,plane:'yz'},
    leftLeg:{axis:[0,-1,0],reach:.38,r:.085,plane:'xz'},rightLeg:{axis:[0,-1,0],reach:.38,r:.085,plane:'xz'},
    torso:{axis:[0,-.5,.87],reach:.46,r:.214,plane:'xz'},
  };
  const snapshot=parts=>seats.map(i=>Object.keys(names).filter(id=>parts?.[i]?.includes(id)));

  function create(forms,picks,beforeParts,afterParts){
    const after=snapshot(afterParts);
    return {forms:forms.slice(0,2),picks:seats.map(i=>Object.hasOwn(names,picks?.[i])?picks[i]:null),
      beforeParts:snapshot(beforeParts),afterParts:after,time:0,duration:timeline.duration,docked:false,
      totalAfter:after[0].length+after[1].length};
  }

  function advance(combine,dt){
    combine.time=Math.min(combine.duration,combine.time+Math.max(0,dt));
    const dockedNow=!combine.docked&&combine.time>=timeline.dock;
    if(dockedNow)combine.docked=true;
    return {dockedNow,done:combine.time>=combine.duration};
  }

  function offset(scene,p,x,y,z=0){
    return p.map((v,i)=>v+x*scene.r[i]+y*scene.up[i]+z*scene.f[i]);
  }

  function platform(scene,pose,time,color,edge,pulse){
    const {x,y,z,size}=pose,d=scene.ink;
    d.group({x,y,z,sx:size,sy:size,sz:size,ry:time*1.7},()=>{
      d.ring(0,.008,0,.48,.013,glow(color),'xz',24);
      d.ring(0,.012,0,.38,.007,glow(edge),'xz',24);
      if(pulse>.01)d.ring(0,.016,0,.48+.32*(1-pulse),.022*pulse,glow('#fff5ce'),'xz',28);
      for(let i=0;i<6;i++)d.group({ry:i*tau/6},()=>{
        d.line([[-.055,.024,.42],[0,.024,.50],[.055,.024,.42]],.012,glow(edge),4);
      });
    });
  }

  function reticle(scene,p,r,color){
    for(const x of [-1,1])for(const y of [-1,1]){
      const at=(a,b)=>offset(scene,p,x*r*a,y*r*b,-r*.65);
      scene.ink.line([at(.47,1),at(1,1),at(1,.47)],r*.085,glow(color),4);
    }
  }

  // Per-seat hero motion for the four beats; every term settles to zero by the end so lowMotion matches the last frame.
  function rhythm(t,pick,low){
    const T=timeline,out={hop:0,squash:0,tilt:0,recoil:0,flex:0,pulse:0,blend:1};
    if(low)return out;
    const bounce=(u,n)=>Math.abs(Math.sin(Math.PI*u*n));
    if(pick)out.blend=ease(phase(t,mix(T.align,T.dock,.35),T.dock));
    if(t<T.approach){
      const s=bounce(t/T.approach,2);
      out.hop=.40*Math.pow(s,.72);out.squash=.12*Math.pow(1-s,3)-.05*s*s;
    }else if(t<T.align){
      const u=phase(t,T.approach,T.align),s=bounce(Math.min(1,u/.7),2);
      out.hop=.22*Math.pow(s,.72)*(1-.5*u);out.squash=.12*Math.pow(1-s,3)-.04*s*s;
    }else if(t<T.dock){
      const u=phase(t,T.align,T.dock),arc=Math.sin(Math.PI*u);
      out.hop=.46*Math.pow(arc,.8);out.squash=.12*(1-ease(u/.2))-.10*arc;
    }else{
      const s=t-T.dock,decay=Math.exp(-s*8),k=pick?1:.45;
      out.recoil=decay*k;out.pulse=decay;
      out.squash=.26*k*decay*Math.cos(s*26);out.tilt=.17*k*decay*Math.sin(s*21);
      if(pick)out.flex=ease(phase(t,T.dock+.04,T.recoil))*(1-ease(phase(t,T.duration-.6,T.duration-.1)));
      const u=phase(t,T.recoil,T.duration-.12),hs=bounce(u,2);
      const env=ease(phase(t,T.recoil,T.recoil+.12))*(1-ease(phase(u,.88,1)));
      out.hop=.50*Math.pow(hs,.72)*(1-.35*u)*env;
      out.squash+=(.12*Math.pow(1-hs,3)-.06*hs*hs)*env;
      out.tilt+=.07*Math.sin(Math.PI*u*2)*env;
    }
    return out;
  }

  function seamPoint(plane,r,a){
    const u=Math.cos(a)*r,v=Math.sin(a)*r;
    return plane==='yz'?[0,u,v]:[u,0,v];
  }

  function clamps(d,id,close,fade,color,edge){
    const {r,plane}=sockets[id],R=r*(1+.6*(1-close)),spin=(1-close)*1.6;
    for(let k=0;k<3;k++){
      const mid=k*tau/3+spin,half=tau/6*(.32+.64*close);
      d.line(Array.from({length:9},(_,j)=>seamPoint(plane,R,mid-half+2*half*j/8)),.015*fade,glow(k?edge:color),4);
      d.tube(seamPoint(plane,R*1.55,mid),seamPoint(plane,R*1.04,mid),.022*fade,.008*fade,glow('#fffbe7'),4);
    }
  }

  // Fly-in along a braking spiral to the hover point, then a thrust down the insertion axis with overshoot.
  function track(scene,t,start,hover,socket,height,side){
    const T=timeline;
    if(t<T.align){
      const u=phase(t,T.approach,T.align),e=brake(u);
      const bend=offset(scene,hover,side*height*.55,height*1.25,-height*.3);
      const a=lerp(lerp(start,bend,e),lerp(bend,hover,e),e);
      const r=height*.24*(1-e),spin=e*tau*1.5,drift=u>.8?Math.sin((u-.8)*tau*2.5)*(1-u)*height*.06:0;
      return offset(scene,a,side*Math.cos(spin)*r,Math.sin(spin)*r+drift);
    }
    const v=phase(t,T.align,T.dock);
    let k;
    if(v<.18)k=-.08*ease(v/.18);
    else if(v<.7)k=-.08+1.16*Math.pow((v-.18)/.52,2.2);
    else{const s=(v-.7)/.3;k=1+.08*Math.cos(s*Math.PI*2.5)*(1-s)*(1-s);}
    return lerp(hover,socket,k);
  }

  function ribbons(scene,t,at,height,color,edge){
    const T=timeline,fade=1-phase(t,T.align,T.align+.14);
    if(fade<=0)return;
    for(let i=0;i<3;i++){
      const ribbon=[];
      for(let j=0;j<=7;j++){
        const age=j/7,a=age*5+t*11+i*tau/3,r=height*(.03+.10*age);
        ribbon.push(offset(scene,at(Math.max(T.approach,t-age*.24)),Math.cos(a)*r,Math.sin(a)*r));
      }
      scene.ink.line(ribbon,height*(i?.007:.014)*fade,glow(i?edge:color),5);
    }
  }

  function approach(scene,models,form,fit,id,t,height,player){
    const T=timeline,d=scene.ink,side=player?1:-1,color=colors[player],edge=edges[player],{axis,reach,r,plane}=sockets[id];
    let socket,hover;
    models.withPartSocket(scene,form,fit,id,()=>{
      socket=d.point([0,0,0]);hover=d.point(axis.map(v=>v*reach));
      const ping=t*2.4%1;
      d.ring(0,0,0,r*(1.15+.15*Math.sin(t*16)),.010,glow(color),plane,16);
      d.ring(0,0,0,r*(1.2+1.3*ping),.012*(1-ping),glow(edge),plane,16);
      const close=ease(phase(t,mix(T.align,T.dock,.45),T.dock));
      if(close>0)clamps(d,id,close,1,color,edge);
    });
    const lock=backOut(phase(t,0,T.approach*.8));
    reticle(scene,socket,fit.size*(.09+.30*(1-lock))*(1+.05*Math.sin(t*22)),color);
    if(t<T.approach)return;
    const start=offset(scene,hover,side*height*1.45,height*2.3,-height*.25);
    const at=s=>track(scene,s,start,hover,socket,height,side);
    const now=at(t),delta=now.map((v,j)=>v-socket[j]),outward=hover.map((v,j)=>v-socket[j]);
    ribbons(scene,t,at,height,color,edge);
    const guide=phase(t,mix(T.approach,T.align,.6),T.align)*(1-phase(t,T.align+.05,T.align+.15));
    if(guide>0)for(let k=0;k<4;k++){
      d.line([lerp(hover,socket,k/4+.04),lerp(hover,socket,k/4+.16)],height*.006*guide,glow(edge),4);
    }
    const streak=Math.sin(Math.PI*phase(phase(t,T.align,T.dock),.18,.85));
    if(streak>0)for(let k=-1;k<=1;k++){
      const base=offset(scene,now,k*height*.025,-k*height*.018);
      d.line([base,base.map((v,j)=>v+outward[j]*(.45+.15*Math.abs(k)))],height*.005*streak,glow(k?edge:color),4);
    }
    const e=brake(phase(t,T.approach,T.align)),aligned=phase(t,mix(T.approach,T.align,.7),T.align);
    d.group({x:delta[0],y:delta[1],z:delta[2]},()=>{
      models.withPartSocket(scene,form,fit,id,()=>d.group({ry:side*tau*(1-e),rz:side*.74*(1-e)},()=>{
        models.bodyPart(d,id,player);
        if(t<T.align)d.ring(0,0,0,r*(2.6-1.0*aligned),.011,glow(aligned>.5?color:edge),plane,16);
      }));
    });
  }

  function impact(scene,p,size,h,color){
    const d=scene.ink,w=1-h,front=offset(scene,p,0,0,-size*.13);
    const flash=1-phase(h,0,.45);
    if(flash>0){const glare=size*(.04+.08*flash)*flash;d.ball(...front,glare,glare,glare,glow('#fffbe7'),1);}
    const r=size*(.09+.55*ease(h));
    d.line(Array.from({length:25},(_,i)=>offset(scene,front,r*Math.cos(i*tau/24),r*Math.sin(i*tau/24))),size*.016*w,glow(color),5);
    d.ring(...p,r*1.16,size*.012*w,glow('#fff5ce'),'xz',20);
    for(let k=0;k<12;k++){
      const a=k*tau/12+.37*Math.sin(k*5.1),dist=size*(.30+.045*(k*7%5))*ease(Math.min(1,h*1.6)),drop=size*.20*h*h;
      const tip=offset(scene,front,Math.cos(a)*dist,Math.sin(a)*dist-drop);
      const tail=offset(scene,front,Math.cos(a)*dist*.55,Math.sin(a)*dist*.55-drop*.6);
      d.tube(tail,tip,size*.016*w,0,glow(k%3?'#fffbe7':color),4);
    }
  }

  function seated(scene,models,form,pose,id,t,low,player){
    const T=timeline,d=scene.ink,{r,plane}=sockets[id],color=colors[player],edge=edges[player];
    const flex=pose.dockFlex?.power??0,beat=Math.abs(Math.sin(t*15)),hold=low?0:1-ease(phase(t,T.recoil,T.pose+.3));
    let socket;
    models.withPartSocket(scene,form,pose,id,()=>{
      socket=d.point([0,0,0]);
      d.ring(0,0,0,r*(1+.25*flex*beat),.009*(1+flex),glow(color),plane,16);
      if(hold>0)clamps(d,id,1,hold,color,edge);
    });
    const h=phase(t,T.dock,T.dock+.42);
    if(!low&&h<1)impact(scene,socket,pose.size,h,color);
  }

  function banner(ctx,b,c){
    const labels=seats.filter(i=>c.picks[i]).map(i=>[`${i+1}P ${names[c.picks[i]]} 합체!`,colors[i]]);
    const center=(b.left+b.right)/2,y=b.top+(b.bottom-b.top)*.80;
    ctx.textAlign='center';ctx.textBaseline='middle';
    ctx.font='900 22px system-ui, sans-serif';
    const cell=Math.max(135,...labels.map(([text])=>ctx.measureText(text).width+32));
    const width=Math.max(218,cell*labels.length);
    ctx.fillStyle='#171622';ctx.strokeStyle=c.totalAfter===10?'#ffce6c':'#917c9d';ctx.lineWidth=1.5;
    ctx.beginPath();ctx.roundRect(center-width/2,y-26,width,58,8);ctx.fill();ctx.stroke();
    labels.forEach(([text,color],n)=>{
      ctx.fillStyle=color;ctx.fillText(text,center+(n-(labels.length-1)/2)*cell,y-7);
    });
    ctx.fillStyle=c.totalAfter===10?'#ffdc80':'#fff3e1';ctx.font='bold 16px system-ui, sans-serif';
    ctx.fillText(`신체 복원 ${c.totalAfter} / 10${c.totalAfter===10?'  ·  완전체 달성!':''}`,center,y+18);
  }

  function draw(scene,c,{actors=[],lowMotion=false}={}){
    if(!c)return;
    const T=timeline,models=window.HellDemoModels3D,t=lowMotion?T.duration:c.time,locked=t>=T.dock;
    const enter=ease(phase(t,0,T.approach)),hit=phase(t,T.dock,T.pose),poseUp=ease(phase(t,T.pose,T.pose+.4));
    const depth=3.1,height=depth/scene.lens,clock=lowMotion?0:t;
    const yaw=Math.atan2(-scene.f[0],-scene.f[2]),pitch=Math.asin(scene.f[1]);
    const torsoScale=parts=>parts.includes('torso')?.89:1;
    const centers=[],poses=[];
    for(const i of seats){
      const side=i?1:-1,form=c.forms[i],actor=actors[i],pick=c.picks[i];
      const before=c.beforeParts[i],after=c.afterParts[i],beat=rhythm(t,pick,lowMotion);
      const target=offset(scene,scene.eye,side*height*Math.min(scene.aspect,1.8)*.43,-height*.55,depth);
      const [x,y,z]=target.map((v,j)=>mix(actor?.[['x','y','z'][j]]??v,v,enter));
      const bodyScale=mix(torsoScale(before),torsoScale(after),beat.blend);
      const size=mix(actor?.size??height,height*(.96+.075*poseUp)*bodyScale,enter);
      const base={x,y,z,size,player:i,time:clock,anchored:true,shadow:false,billboard:false,lowMotion,
        rx:pitch*.74-.18*beat.recoil,ry:yaw-side*(.10+.20*poseUp),rz:side*(.025+beat.tilt),
        mood:locked?'win':'action',action:poseUp*.68,hop:beat.hop,squash:beat.squash};
      // Stay in the old stance until the part slides in, then settle onto the new frame by the dock frame.
      const pose={...base,parts:locked?after:before,stanceParts:after,stanceFrom:before,stanceMix:beat.blend,
        dockFlex:pick&&beat.flex>0?{id:pick,power:beat.flex}:undefined};
      platform(scene,pose,clock*side,colors[i],edges[i],beat.pulse);
      models.hero(scene,form,pose);
      poses.push(pose);
      centers.push(scene.project([x,y+size*.54,z]));
      if(!pick||!sockets[pick])continue;
      if(locked)seated(scene,models,form,pose,pick,t,lowMotion,i);
      else approach(scene,models,form,{...base,parts:after,stanceParts:after},pick,t,height,i);
    }
    const [a,b]=poses;
    scene.spotlight?.({x:(a.x+b.x)/2,y:(a.y+b.y)/2,z:(a.z+b.z)/2,
      size:a.size+Math.hypot(b.x-a.x,b.z-a.z)*.5},.43*enter);
    scene.overlay(ctx=>{
      const b=window.Hell3D.playfieldBounds(ctx),cx=(b.left+b.right)/2,cy=(centers[0].y+centers[1].y)/2;
      const r=Math.max((b.bottom-b.top)*.46,Math.abs(centers[1].x-centers[0].x)*.64);
      ctx.save();
      const shade=ctx.createRadialGradient(cx,cy,r*.48,cx,cy,r*1.5);
      shade.addColorStop(0,'rgba(18,10,36,0)');shade.addColorStop(1,'rgba(18,10,36,.63)');
      ctx.fillStyle=shade;ctx.fillRect(b.left,b.top,b.right-b.left,b.bottom-b.top);
      if(locked&&!lowMotion&&hit<.38){
        ctx.fillStyle=`rgba(255,241,201,${.25*(1-hit/.38)})`;ctx.fillRect(b.left,b.top,b.right-b.left,b.bottom-b.top);
      }
      if(t>=timeline.pose)banner(ctx,b,c);
      ctx.restore();
    });
  }

  window.HellDemoCombine3D=Object.freeze({timeline,create,advance,draw});
})();
