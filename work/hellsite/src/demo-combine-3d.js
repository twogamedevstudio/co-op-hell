(() => {
  'use strict';

  // touch: the part first meets its socket. The stance only starts to change after that, while the part rides the socket.
  const timeline=Object.freeze({approach:.45,align:.92,touch:1.06,dock:1.18,recoil:1.38,pose:1.50,duration:2.6});
  const names={torso:'몸통',leftArm:'왼팔',rightArm:'오른팔',leftLeg:'왼다리',rightLeg:'오른다리'};
  const seats=[0,1],colors=['#ffcc69','#72ede9'],edges=['#fff0bd','#c49cff'],gold='#ffd36b',cream='#fffbe7',violet='#b07cff',hex='#ff5f8a';
  const values={arm:'+18%',leg:'+15%',torso:'5초'};
  const tau=2*Math.PI,stageDepth=3.1,glow=(color,emissive=.95)=>({color,emissive});
  const clamp=t=>Math.min(1,Math.max(0,t)),phase=(t,a,b)=>clamp((t-a)/(b-a));
  const ease=t=>t*t*(3-2*t),mix=(a,b,t)=>a+(b-a)*t,lerp=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t);
  const backOut=t=>1+2.70158*Math.pow(t-1,3)+1.70158*Math.pow(t-1,2);
  const kindOf=id=>id==='torso'?'torso':id.endsWith('Leg')?'leg':'arm';
  const sideOf=id=>id.startsWith('left')?1:id.startsWith('right')?-1:0;
  const tintOf=id=>window.HellDemoModels3D?.buffTints?.[kindOf(id)]??cream;
  const sub=(a,b)=>a.map((v,i)=>v-b[i]),unit=a=>{const n=Math.hypot(...a)||1;return a.map(v=>v/n);};
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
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
    const dockedNow=!combine.docked&&combine.time>=(combine.at??timeline.dock);
    if(dockedNow)combine.docked=true;
    return {dockedNow,done:combine.time>=combine.duration};
  }

  // The heroes are placed from the unmoved view, so the push-in and impact kicks below read as camera motion.
  function camera(combine,view,lowMotion){
    if(!combine)return view;
    combine.view=view;
    if(lowMotion)return view;
    const T=timeline,t=combine.time,s=t-(combine.at??T.dock),kinds=combine.picks.filter(Boolean).map(kindOf);
    const r=unit(cross(unit(sub(view.target,view.eye)),[0,1,0]));
    const hit=s>=0?Math.exp(-s*9):0;
    if(combine.kind==='loss'){
      const grip=1.2*ease(phase(t,.1,loss.tear))*(1-ease(phase(t,loss.tear,combine.duration-.1)));
      const dx=.03*hit*Math.sin(s*41),dy=.065*grip-.025*hit*Math.sin(s*29),move=p=>p.map((v,i)=>v+r[i]*dx+(i===1?dy:0));
      return {eye:move(view.eye),target:move(view.target),fov:view.fov-grip};
    }
    const solo=Number(!!combine.picks[1])-Number(!!combine.picks[0]);
    const push=ease(phase(t,.08,T.touch))*(1-ease(phase(t,T.recoil,T.duration-.1)));
    const arc=Math.sin(Math.PI*phase(t,0,T.pose))**2;
    const lock=ease(phase(t,T.approach,T.dock))*(1-ease(phase(t,T.pose,T.duration)));
    const sweep=(solo||1)*(.14*arc+.32*lock*(1-2*ease(phase(t,T.align,T.pose+.32))));
    const crane=.16*arc-.24*lock;
    const dx=solo*.074*push+(kinds.includes('arm')?.022*hit*Math.sin(s*37):0);
    const dy=-.036*push-(kinds.includes('leg')?.044*hit*Math.sin(s*33):0);
    const zoom=1.35*push+.72*lock+(kinds.includes('torso')?1.7*hit*Math.sin(s*23):0);
    // Orbit the foreground pair, not the chapel's distant vanishing point.
    const move=(p,k)=>p.map((v,i)=>v+r[i]*(dx+sweep*k)+(i===1?dy+crane*k:0));
    return {eye:move(view.eye,1),target:move(view.target,1-Math.hypot(...sub(view.target,view.eye))/stageDepth),fov:view.fov-zoom};
  }

  function frameOf(view,scene){
    if(!view)return scene;
    const f=unit(sub(view.target,view.eye)),r=unit(cross(f,[0,1,0]));
    return {eye:view.eye,f,r,up:cross(r,f),lens:1/Math.tan((view.fov||42)*Math.PI/360),aspect:scene.aspect};
  }

  function offset(frame,p,x,y,z=0){
    return p.map((v,i)=>v+x*frame.r[i]+y*frame.up[i]+z*frame.f[i]);
  }

  function screenRing(scene,p,r,width,color,n=24){
    scene.ink.line(Array.from({length:n+1},(_,i)=>offset(scene,p,r*Math.cos(i*tau/n),r*Math.sin(i*tau/n))),width,glow(color),5);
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

  function star(scene,p,r,color){
    const at=(x,y)=>offset(scene,p,r*x,r*y);
    const points=[p,at(0,1),at(.18,.2),at(.76,0),at(.18,-.2),at(0,-1),at(-.18,-.2),at(-.76,0),at(-.18,.2)];
    scene.ink.mesh(points,Array.from({length:8},(_,i)=>[0,1+(i+1)%8,i+1]),glow(color,.8),false);
  }

  function rhythm(t,pick,low,player){
    const T=timeline,out={hop:0,squash:0,tilt:0,lean:0,turn:0,counter:0,recoil:0,flex:0,pulse:0,blend:1};
    if(low)return out;
    const kind=pick&&kindOf(pick),arm=kind==='arm',leg=kind==='leg',torso=kind==='torso';
    const side=pick?sideOf(pick):0,reach=arm?-side:0,lift=(leg||torso)?.58:0;
    out.counter=.18*reach*(1-ease(phase(t,T.align,T.dock)));
    if(pick)out.blend=ease(phase(t,T.touch,T.dock));
    if(t<T.approach){
      const u=t/T.approach,s=Math.sin(Math.PI*Math.min(1,u/.78));
      out.hop=.38*Math.pow(s,.72);out.squash=-.05*s*s+.10*ease(phase(u,.78,1));
    }else if(t<T.align){
      const u=phase(t,T.approach,T.align),coil=ease(u);
      out.hop=lift*ease(phase(u,.25,.95));
      out.squash=.10+(.015-.23*lift)*coil;
      out.lean=.12*reach*coil;
      out.turn=-.34*side*coil;
    }else if(t<T.dock){
      const release=ease(phase(t,T.touch,T.dock)),arc=Math.sin(Math.PI*phase(t,T.align,T.dock));
      out.hop=lift*(1-release)+.19*arc;
      out.squash=(.115-.23*lift)*(1-ease(phase(t,T.align,T.touch)))-.055*arc;
      out.lean=reach*(.12+.07*arc)*(1-release);
      out.turn=-.34*side*(1-release);
    }else{
      const s=t-T.dock,decay=Math.exp(-s*9),kick=(pick?1:.4)*decay*Math.sin(s*27);
      out.recoil=1.34*kick;out.pulse=decay;
      out.squash=(leg?.38:torso?.31:.24)*kick;
      out.lean=-.23*reach*kick;
      const u=phase(t,T.recoil,T.duration-.1),liftOff=ease(phase(u,0,.24)),land=ease(phase(u,.67,1));
      const hold=liftOff*(1-land),bounce=Math.sin(Math.PI*u);
      if(leg){
        out.hop=.68*Math.abs(Math.sin(tau*u))*(1-.35*u);
        out.tilt=.13*Math.sin(tau*u);
        out.flex=hold;
      }else if(torso){
        out.hop=.48*hold;out.tilt=.07*hold;
        out.flex=.58*hold;
      }else{
        out.hop=(arm?.4:.24)*bounce;out.tilt=.09*bounce;
        out.turn=-.24*side*hold;
        out.flex=(pick==='leftArm'?.22:.72)*hold;
      }
      out.squash+=.09*Math.sin(4*Math.PI*u)*bounce-.09*out.hop;
      out.motion=arm?(pick==='leftArm'?(player?'wave':'salute'):(player?'conjure':'brace')):'cheer';
      out.actionPhase=torso?(liftOff+land)*.5:u;
    }
    return out;
  }

  function seamPoint(plane,r,a){
    const u=Math.cos(a)*r,v=Math.sin(a)*r;
    return plane==='yz'?[0,u,v]:[u,0,v];
  }

  // Arms close like a twist-lock bayonet, legs like a piston clamp, the torso like a collar ring.
  function clamps(d,id,close,fade,color,edge){
    const {r,plane}=sockets[id],kind=kindOf(id),R=r*(1+.6*(1-close)),spin=(1-close)*(kind==='arm'?3.2:1.6);
    const count=kind==='torso'?4:3;
    for(let k=0;k<count;k++){
      const mid=k*tau/count+spin,half=tau/(count*2)*(.32+.64*close);
      d.line(Array.from({length:9},(_,j)=>seamPoint(plane,R,mid-half+2*half*j/8)),.015*fade,glow(k?edge:color),4);
      d.tube(seamPoint(plane,R*(kind==='torso'?1.22:1.55),mid),seamPoint(plane,R*1.04,mid),.022*fade,.008*fade,glow(cream),4);
    }
    if(kind==='leg'&&close>0)for(const k of [-1,1])
      d.tube(seamPoint(plane,R*1.02,k*tau/4).map((v,i)=>i===1?v+.07*(1-close):v),seamPoint(plane,R*1.02,k*tau/4),.012*fade,.012*fade,glow(edge),4);
  }

  function twistOf(kind,side,t){
    const T=timeline,u=ease(phase(t,T.approach,T.align)),swing=Math.sin(Math.PI*u);
    const loose=1-ease(phase(t,T.align,T.touch));
    if(kind==='arm')return {rx:-side*(.34+.49*u)*(1-backOut(phase(t,T.touch,T.dock))),
      ry:-side*(.52*(1-u)+.58*swing),rz:side*(.07+.47*swing)*loose};
    if(kind==='leg')return {rx:-.58*swing,ry:side*(.6+.56*u)*loose,rz:side*(.28*(1-u)-.51*swing)};
    return {ry:side*(.54*(1-u)-.41*swing),rz:side*.14*swing,rx:.14*loose};
  }

  // The final pull is along the live joint axis. After contact only the twist and stance can change.
  function track(scene,t,start,hover,socket,height,side,kind){
    const T=timeline;
    if(t<T.approach)return offset(scene,start,0,height*.034*Math.sin(tau*t/T.approach));
    if(t<T.align){
      const u=ease(phase(t,T.approach,T.align)),bow=height*Math.sin(Math.PI*u);
      const [dx,dy,dz]=kind==='leg'?[.23,-.15,-.12]:kind==='arm'?[.05,.11,-.12]:[.16,-.03,-.09];
      return offset(scene,lerp(start,hover,u),side*dx*bow,dy*bow,dz*bow);
    }
    if(t<T.touch){
      const v=phase(t,T.align,T.touch);
      return lerp(hover,socket,v<.25?-.10*ease(v/.25):-.10+1.10*Math.pow((v-.25)/.75,2.2));
    }
    return socket;
  }

  function materialize(scene,p,t,height,color,edge){
    const u=phase(t,0,timeline.approach),fade=1-ease(phase(u,.75,1));
    if(fade<=0)return;
    for(let k=0;k<6;k++){
      const a=k*tau/6+t*3,r=height*(.18+.16*(1-ease(u))),s=height*(k%2?.026:.047)*fade;
      star(scene,offset(scene,p,Math.cos(a)*r,Math.sin(a)*r),s,k%2?edge:color);
    }
    screenRing(scene,offset(scene,p,0,0,.18*height),height*(.23+.10*(1-u)),height*.005*fade,color);
  }

  function magnet(scene,t,now,socket,height,color,tint){
    const T=timeline,u=phase(t,T.approach,T.touch),power=ease(phase(u,0,.29))*(1-ease(phase(u,.9,1)));
    if(!power)return;
    const dir=unit(sub(now,socket)),bow=unit(cross(scene.f,dir));
    for(const side of [-1,1]){
      const at=v=>lerp(now,socket,v).map((x,i)=>x+side*bow[i]*height*.089*power*Math.sin(v*Math.PI));
      const nodes=Array.from({length:7},(_,i)=>at(i/6));
      scene.ink.line(nodes,height*.005*power,glow(side>0?color:tint),4);
      for(let i=1;i<6;i+=2)star(scene,nodes[i],height*.025*power,i===3?cream:color);
      star(scene,at((u*2+side*.25+1)%1),height*.047*power,cream);
    }
  }

  // The part is aimed at the socket of the hero actually drawn this frame, so the ring sits on it and the part
  // never hangs beside a body that is still settling into its new stance.
  function approach(scene,models,form,pose,id,t,height,player){
    const T=timeline,d=scene.ink,kind=kindOf(id),color=colors[player],edge=edges[player],{axis,reach,r,plane}=sockets[id];
    let socket,hover;
    models.withPartSocket(scene,form,pose,id,()=>{
      socket=d.point([0,0,0]);hover=d.point(axis.map(v=>v*reach*(kind==='arm'?.65:1)));
      const close=ease(phase(t,T.touch,T.dock)),ready=ease(phase(t,T.approach,T.align));
      d.ring(0,0,0,r*(1+.3*(1-ready)),.009,glow(color),plane,16);
      if(ready>0)clamps(d,id,close,ready,color,edge);
    });
    const torso=kind==='torso',side=sideOf(id)||(player?-1:1),tint=tintOf(id);
    const start=offset(scene,[pose.x,pose.y,pose.z],side*height*(torso?.30:kind==='arm'?.47:.41),height*(torso?1.03:1.10),-.04*height);
    const now=track(scene,t,start,hover,socket,height,side,kind),delta=sub(now,socket);
    if(t<T.approach)materialize(scene,offset(scene,now,0,torso?0:-height*.13),t,height,color,tint);
    else magnet(scene,t,now,socket,height,color,tint);
    const loose=1-ease(phase(t,T.approach,T.align));
    const grow=backOut(phase(t,.04,.36))*(1+loose*(torso?.08:.38))||.001;
    d.group({x:delta[0],y:delta[1],z:delta[2]},()=>{
      models.withPartSocket(scene,form,pose,id,()=>d.group({...twistOf(kind,side,t),sx:grow,sy:grow,sz:grow},()=>{
        models.bodyPart(d,id,player,pose);
        if(t>T.approach&&t<T.touch)d.ring(0,0,0,r*1.15,.008,glow(tint),plane,16);
      }));
    });
  }

  function impact(scene,p,pad,size,h,color,id,lost=false){
    const d=scene.ink,w=1-h,kind=kindOf(id);
    const front=offset(scene,p,0,0,-size*.13),halo=lost?front:offset(scene,p,0,0,size*.21);
    const flash=1-phase(h,0,.42),heavy=kind==='torso'?1.5:1;
    if(flash>0){
      if(lost){const glare=size*(.05+.09*flash)*flash*heavy;d.ball(...front,glare,glare,glare,glow(cream),1);}
      else star(scene,front,size*.125*flash,cream);
    }
    const r=size*(.09+.55*ease(h));
    if(lost){
      for(let i=0;i<5;i++){
        const a=i*tau/5+.35;
        const jag=Array.from({length:6},(_,k)=>{
          const b=a+(k%2?.18:-.12),len=size*k*.105*(.55+.45*h);
          return offset(scene,front,len*Math.cos(b),len*Math.sin(b));
        });
        d.line(jag,size*.011*w*w,glow(i%2?violet:hex),4);
      }
    }else{
      const back=offset(scene,pad,0,.53*size,.28*size);
      const radius=size*(.47+.23*ease(h));
      screenRing(scene,back,radius,size*.009*w,color,36);
      for(let i=0;i<12;i++){
        const a=i*tau/12+h*.58,x=Math.cos(a),y=Math.sin(a);
        const ray=k=>offset(scene,back,radius*k*x,radius*k*y);
        d.tube(ray(.85),ray(i%3?1.12:1.38),size*.017*w,0,glow(i%3?color:gold),4);
        star(scene,ray(1),size*.046*w,cream);
      }
    }
    screenRing(scene,halo,r,size*(lost?.016:.008)*w,color);
    d.ring(...p,r*1.16,size*(lost?.012:.006)*w,glow('#fff5ce'),'xz',20);
    const out=kind==='arm'?(lost?-1:1)*sideOf(id):0;
    for(let k=0;k<12;k++){
      const a=k*tau/12+.37*Math.sin(k*5.1),dist=size*(.30+.045*(k*7%5))*ease(Math.min(1,h*1.6)),drop=size*.20*h*h;
      const fan=out?Math.cos(a)*.5+out*.7:Math.cos(a);
      const tip=offset(scene,halo,fan*dist,Math.sin(a)*dist-drop);
      const tail=offset(scene,halo,fan*dist*.55,Math.sin(a)*dist*.55-drop*.6);
      if(!lost&&k%2)star(scene,tip,size*.061*Math.sin(h*Math.PI),k%3?cream:tintOf(id));
      else d.tube(tail,tip,size*(lost?.016:.01)*w,0,glow(k%3?cream:color),4);
    }
    if(kind==='leg'){
      const R=size*(.25+.95*ease(h));
      d.ring(pad[0],pad[1]+.02,pad[2],R,size*.022*w,glow(color),'xz',36);
      d.ring(pad[0],pad[1]+.02,pad[2],R*.72,size*.012*w,glow('#fff5ce'),'xz',28);
      for(let k=0;k<8;k++){
        const a=k*tau/8+.3,dist=size*(.24+.42*ease(h)),puff=size*.04*(.6+h)*w;
        d.ball(pad[0]+Math.cos(a)*dist,pad[1]+size*(.03+.12*h),pad[2]+Math.sin(a)*dist*.6,puff,puff*.8,puff,{color:'#cfc2e2',emissive:.3},0);
      }
    }else if(kind==='torso'){
      for(let k=0;k<10;k++){
        const a=k*tau/10+h*.6,len=size*(.25+.95*ease(h));
        d.line([offset(scene,halo,Math.cos(a)*len*.35,Math.sin(a)*len*.35),offset(scene,halo,Math.cos(a)*len,Math.sin(a)*len)],
          size*(lost?.014:.007)*w,glow(k%2?cream:color),4);
      }
      const back=offset(scene,pad,0,0,size*.35);
      d.tube(back,offset(scene,back,0,size*2.3),size*.05*w,size*.01*w,glow(lost?violet:gold,.9),10);
    }else{
      for(let k=0;k<3;k++){
        const a0=k*tau/3+out*h*5,rr=size*(.12+.22*ease(h));
        d.line(Array.from({length:7},(_,j)=>offset(scene,p,rr*Math.cos(a0+j*.15),rr*Math.sin(a0+j*.15))),size*.012*w,glow(k?cream:color),4);
      }
    }
  }

  // Right after the lock the gain plays out on the body: wind at the feet, a whirl at the hand, a clock that stops.
  function buffFx(scene,models,form,pose,id,t,low){
    const T=timeline,d=scene.ink,kind=kindOf(id),tint=tintOf(id);
    const life=low?1:phase(t,T.pose-.05,T.pose+.25)*(1-phase(t,T.duration-.35,T.duration));
    if(life<=0)return;
    const clock=low?0:t;
    if(kind==='leg'){
      let ankle;
      models.withPartSocket(scene,form,pose,id,()=>{ankle=d.point(pose.partAnchors[id].ankle);});
      const [x,y,z]=ankle,R=pose.size*.16;
      for(let k=0;k<3;k++){
        const a0=clock*(9+k)+k*2.1,grow=1+.14*k;
        d.line(Array.from({length:7},(_,j)=>{const a=a0+j*.17;
          return [x+Math.cos(a)*R*grow,y+pose.size*.04*k,z+Math.sin(a)*R*.65*grow];}),pose.size*.008*life,glow(tint),4);
      }
    }else if(kind==='arm'){
      const [x,y,z]=pose.partAnchors[id]?.grip??[sideOf(id)*.14,-.27,.07];
      models.withPartSocket(scene,form,pose,id,()=>d.group({x,y,z},()=>{
        for(let k=0;k<2;k++)d.group({rx:clock*14+k*1.6,rz:k*1.1},()=>d.ring(0,0,0,.09,.008*life,glow(tint),'xz',18));
        for(let k=0;k<4;k++){const a=clock*16+k*tau/4,s=.013*life;d.ball(Math.cos(a)*.115,Math.sin(a)*.115,0,s,s,s,glow(cream),0);}
      }));
    }else{
      let core;
      models.withPartSocket(scene,form,pose,id,()=>{core=d.point(pose.partAnchors[id].gem);});
      const R=pose.size*.30,sweep=low?1:ease(phase(t,T.pose,T.pose+.55)),hand=Math.PI/2-tau*sweep;
      screenRing(scene,core,R,pose.size*.008*life,tint,32);
      for(let k=0;k<12;k++){
        const a=k*tau/12,inner=k%3?.90:.82;
        d.line([offset(scene,core,Math.cos(a)*R*inner,Math.sin(a)*R*inner),offset(scene,core,Math.cos(a)*R*.97,Math.sin(a)*R*.97)],
          pose.size*.006*life,glow(tint),4);
      }
      d.line([core,offset(scene,core,Math.cos(hand)*R*.78,Math.sin(hand)*R*.78)],pose.size*.011*life,glow(cream),4);
      if(sweep>=1)for(let k=0;k<6;k++){
        const a=k*tau/6+.4,s=pose.size*.013*life;
        d.ball(...offset(scene,core,Math.cos(a)*R*1.18,Math.sin(a)*R*1.18),s,s,s,glow(tint),0);
      }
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
    const h=phase(t,T.dock,T.dock+.45);
    if(!low&&h<1)impact(scene,socket,[pose.x,pose.y,pose.z],pose.size,h,color,id);
    buffFx(scene,models,form,pose,id,t,low);
  }

  function icon(ctx,kind,r,color){
    ctx.strokeStyle=color;ctx.fillStyle=color;ctx.lineWidth=r*.17;ctx.lineJoin='round';ctx.lineCap='round';
    ctx.beginPath();
    if(kind==='leg'){
      for(const x of [-.42,.08]){ctx.moveTo(x*r,-.42*r);ctx.lineTo((x+.36)*r,0);ctx.lineTo(x*r,.42*r);}
      ctx.stroke();
    }else if(kind==='arm'){
      for(const [x,y] of [[.12,-.62],[-.34,.06],[-.02,.06],[-.14,.62],[.36,-.10],[.04,-.10]])ctx.lineTo(x*r,y*r);
      ctx.closePath();ctx.fill();
    }else{
      ctx.moveTo(-.34*r,-.5*r);ctx.lineTo(.34*r,-.5*r);ctx.lineTo(-.34*r,.5*r);ctx.lineTo(.34*r,.5*r);ctx.closePath();ctx.stroke();
      ctx.beginPath();ctx.moveTo(-.18*r,.36*r);ctx.lineTo(.18*r,.36*r);ctx.lineTo(0,.12*r);ctx.closePath();ctx.fill();
    }
  }

  // A lost part shows the same icon greyed out under a slash, with the gain negated.
  function badge(ctx,x,y,id,pop,ui,lost){
    if(pop<=0)return;
    const kind=kindOf(id),color=lost?'#a796b3':tintOf(id),r=21,value=lost?'−'+values[kind].replace('+',''):values[kind];
    ctx.save();ctx.translate(x,y);ctx.scale(pop*ui,pop*ui);
    ctx.shadowColor=lost?hex:color;ctx.shadowBlur=12;
    ctx.beginPath();ctx.arc(0,0,r,0,tau);ctx.fillStyle='#1a1428f0';ctx.fill();
    ctx.lineWidth=2.5;ctx.strokeStyle=lost?hex:color;ctx.stroke();ctx.shadowBlur=0;
    icon(ctx,kind,r*.95,color);
    if(lost){
      ctx.beginPath();ctx.moveTo(-r*.68,r*.68);ctx.lineTo(r*.68,-r*.68);
      ctx.lineWidth=r*.2;ctx.strokeStyle='#1a1428';ctx.stroke();ctx.lineWidth=r*.11;ctx.strokeStyle=hex;ctx.stroke();
    }
    ctx.font='900 17px Noto Sans KR, sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';
    ctx.lineWidth=3.5;ctx.strokeStyle='#160f22';ctx.strokeText(value,0,r+13);
    ctx.fillStyle=lost?hex:color;ctx.fillText(value,0,r+13);
    ctx.restore();
  }

  // Wordless n/5 body gauge: the parts each hero has back light up in the seat colour; the head stays an outline
  // until the finale gives it back. `fresh` fills in with a flash, `lost` flashes red and empties.
  const shapes={
    torso:[-8,-18,16,22],rightArm:[-15,-17,5,20],leftArm:[10,-17,5,20],rightLeg:[-7.5,6,6,22],leftLeg:[1.5,6,6,22],
  };
  function figure(ctx,x,y,s,parts,fresh,lost,color,fill,complete,time){
    ctx.save();ctx.translate(x,y);ctx.scale(s,s);
    ctx.lineWidth=1.4;ctx.setLineDash([3,2.5]);ctx.strokeStyle=complete?gold:'#8d7c9b';
    ctx.beginPath();ctx.arc(0,-27,7.5,0,tau);ctx.stroke();ctx.setLineDash([]);
    if(complete){ctx.globalAlpha=.35+.35*Math.abs(Math.sin(time*4));ctx.fillStyle=gold;ctx.fill();ctx.globalAlpha=1;}
    for(const [id,[px,py,w,h]] of Object.entries(shapes)){
      const have=parts.includes(id),isNew=id===fresh,shown=have&&(!isNew||fill>0);
      ctx.beginPath();ctx.roundRect(px,py,w,h,2.5);
      if(shown){
        ctx.globalAlpha=isNew?fill:1;ctx.fillStyle=complete?gold:color;ctx.fill();ctx.globalAlpha=1;
        if(isNew&&fill<1){ctx.fillStyle=`rgba(255,251,231,${1-fill})`;ctx.fill();}
      }else{
        if(id===lost&&fill<1){ctx.fillStyle=`rgba(255,95,138,${1-fill})`;ctx.fill();}
        ctx.strokeStyle=id===lost?hex:'#6d5f7a';ctx.stroke();
      }
      if((isNew||id===lost)&&fill>0&&fill<1){
        ctx.beginPath();ctx.arc(px+w/2,py+h/2,6+16*fill,0,tau);
        ctx.strokeStyle=isNew?`rgba(255,251,231,${1-fill})`:`rgba(255,95,138,${1-fill})`;ctx.lineWidth=2;ctx.stroke();ctx.lineWidth=1.4;
      }
    }
    ctx.restore();
  }

  // Phones get the reward read-out scaled up so badge numbers and gauge labels stay around 14-17 CSS px.
  function uiScale(ctx,bounds){
    const css=(ctx.canvas.clientHeight||bounds.bottom-bounds.top)/(bounds.bottom-bounds.top);
    return Math.min(1.6,Math.max(1,1/css));
  }

  // Each hero's card stands on its outer side, clear of the body; the pair total sits low between them.
  function readout(ctx,bounds,c,centers,halfs,{show,pop,fill,rise,time,lost}){
    if(show<=0&&pop<=0)return;
    const ui=uiScale(ctx,bounds),w=118,h=118;
    ctx.textAlign='center';ctx.textBaseline='middle';
    for(const i of seats){
      const s=i?1:-1,half=w*ui/2,parts=c.afterParts[i],mark=c.picks[i];
      const x=Math.min(bounds.right-half-6,Math.max(bounds.left+half+6,centers[i].x+s*(halfs[i]+half+10)));
      const y=Math.min(bounds.bottom-h*ui/2-10,centers[i].y+30*ui);
      if(show>0){
        ctx.save();ctx.translate(x,y);ctx.scale(ui*show,ui*show);
        ctx.fillStyle='#171622e6';ctx.strokeStyle=colors[i];ctx.lineWidth=1.5;
        ctx.beginPath();ctx.roundRect(-w/2,-h/2,w,h,10);ctx.fill();ctx.stroke();
        ctx.fillStyle=colors[i];ctx.font='800 14px Noto Sans KR, sans-serif';
        ctx.fillText(`${i+1}P${mark?' '+names[mark]:''}`,0,-h/2+15);
        figure(ctx,-24,10,1.25,parts,lost?null:mark,lost?mark:null,colors[i],fill,parts.length===5,time);
        ctx.fillStyle=lost&&mark?hex:colors[i];ctx.font='900 24px Noto Sans KR, sans-serif';ctx.fillText(parts.length+'/5',29,10);
        ctx.restore();
      }
      if(mark)badge(ctx,x,y-h*ui/2-52*ui-rise,mark,pop,ui,lost);
    }
    if(show<=0)return;
    const total=c.totalAfter,complete=total===10,label=complete?'10/10 완전체!':total+'/10',pw=complete?150:92;
    ctx.save();ctx.translate((bounds.left+bounds.right)/2,bounds.top+(bounds.bottom-bounds.top)*.9);ctx.scale(ui*show,ui*show);
    ctx.fillStyle='#171622e6';ctx.strokeStyle=complete?'#ffce6c':'#917c9d';ctx.lineWidth=1.5;
    ctx.beginPath();ctx.roundRect(-pw/2,-18,pw,36,18);ctx.fill();ctx.stroke();
    ctx.fillStyle=complete?'#ffdc80':'#fff3e1';ctx.font='900 21px Noto Sans KR, sans-serif';ctx.fillText(label,0,1);
    ctx.restore();
  }

  function vignette(ctx,bounds,centers){
    const cx=(bounds.left+bounds.right)/2,cy=(centers[0].y+centers[1].y)/2;
    const r=Math.max((bounds.bottom-bounds.top)*.46,Math.abs(centers[1].x-centers[0].x)*.64);
    const shade=ctx.createRadialGradient(cx,cy,r*.48,cx,cy,r*1.5);
    shade.addColorStop(0,'rgba(18,10,36,0)');shade.addColorStop(1,'rgba(18,10,36,.63)');
    ctx.fillStyle=shade;ctx.fillRect(bounds.left,bounds.top,bounds.right-bounds.left,bounds.bottom-bounds.top);
    return {cx,cy,r};
  }

  function flare(ctx,bounds,{cx,cy,r},power,rgb){
    if(power<=.25)return;
    const glare=ctx.createRadialGradient(cx,cy,0,cx,cy,r*1.4);
    glare.addColorStop(0,`rgba(${rgb},${.32*(power-.25)/.75})`);glare.addColorStop(1,`rgba(${rgb},0)`);
    ctx.fillStyle=glare;ctx.fillRect(bounds.left,bounds.top,bounds.right-bounds.left,bounds.bottom-bounds.top);
  }

  // Where each hero stands for a ceremony, measured from the unmoved view.
  function placement(frame,actor,i,enter,scale){
    const depth=stageDepth,height=depth/frame.lens,side=i?1:-1;
    const target=offset(frame,frame.eye,side*height*Math.min(frame.aspect,1.8)*.43,-height*.55,depth);
    const [x,y,z]=target.map((v,j)=>mix(actor?.[['x','y','z'][j]]??v,v,enter));
    return {x,y,z,height,size:mix(actor?.size??height,height*scale,enter)};
  }

  function screenFit(scene,frame,pose){
    const middle=[pose.x,pose.y+pose.size*.54,pose.z],center=scene.project(middle);
    return {center,half:Math.abs(scene.project(offset(frame,middle,pose.size*.42,0)).x-center.x)};
  }

  function draw(scene,c,options={}){
    if(!c)return;
    if(c.kind==='loss'){drawLoss(scene,c,options);return;}
    const {actors=[],lowMotion=false}=options;
    const T=timeline,models=window.HellDemoModels3D,t=lowMotion?T.duration:c.time,locked=t>=T.dock,d=scene.ink;
    const frame=frameOf(c.view,scene);
    const enter=ease(phase(t,0,T.approach)),poseUp=ease(phase(t,T.pose,T.pose+.4));
    const flash=locked&&!lowMotion?1-phase(t,T.dock,T.dock+.5):0;
    const clock=lowMotion?0:t,winMix=lowMotion?1:ease(phase(t,T.dock,T.dock+.35));
    const yaw=Math.atan2(-frame.f[0],-frame.f[2]),pitch=Math.asin(frame.f[1]);
    const torsoScale=parts=>parts.includes('torso')?.89:1;
    const poses=[];
    for(const i of seats){
      const side=i?1:-1,form=c.forms[i],pick=c.picks[i];
      const before=c.beforeParts[i],after=c.afterParts[i],beat=rhythm(t,pick,lowMotion,i);
      const bodyScale=mix(torsoScale(before),torsoScale(after),beat.blend);
      const placed=placement(frame,actors[i],i,enter,(.96+.075*poseUp)*bodyScale);
      const {size,height}=placed;
      const [x,y,z]=offset(frame,[placed.x,placed.y,placed.z],beat.counter*height*enter,0);
      const mood=lowMotion?'cheer':pick&&t>=T.touch&&t<T.recoil?'shock':
        !locked?'action':t<T.duration-.35?'cheer':'win';
      const base={x,y,z,size,player:i,time:clock,anchored:true,shadow:false,billboard:false,lowMotion,winMix,
        rx:pitch*.74-.18*beat.recoil,ry:yaw-side*(.10+.15*poseUp)+beat.turn,rz:side*(.025+beat.tilt)+beat.lean,
        mood,motion:beat.motion,actionPhase:beat.actionPhase,
        action:lowMotion?.68:Math.sin(Math.PI*(beat.actionPhase??0))*.68,hop:beat.hop,squash:beat.squash};
      // Old stance until the part touches; then the body settles onto the new frame while the part rides its socket.
      const pose={...base,parts:locked?after:before,partAnchors:{},stanceParts:after,stanceFrom:before,stanceMix:beat.blend,
        dockFlex:pick&&beat.flex>0?{id:pick,power:beat.flex}:undefined};
      platform(scene,pose,clock*side,colors[i],edges[i],beat.pulse);
      models.hero(scene,form,pose);
      poses.push(pose);
      if(!pick||!sockets[pick])continue;
      if(locked)seated(scene,models,form,pose,pick,t,lowMotion,i);
      else approach(scene,models,form,pose,pick,t,height,i);
    }
    const [a,b]=poses;
    if(flash>0)scene.lightCampaign?.('witch',[0,1,0],1+.75*flash*flash);
    scene.spotlight?.({x:(a.x+b.x)/2,y:(a.y+b.y)/2,z:(a.z+b.z)/2,
      size:a.size+Math.hypot(b.x-a.x,b.z-a.z)*.5},.43*enter+.16*flash);
    const fits=poses.map(p=>screenFit(scene,frame,p)),centers=fits.map(f=>f.center),halfs=fits.map(f=>f.half);
    scene.overlay(ctx=>{
      const bounds=window.Hell3D.playfieldBounds(ctx);
      ctx.save();
      flare(ctx,bounds,vignette(ctx,bounds,centers),.60*flash,'255,239,203');
      readout(ctx,bounds,c,centers,halfs,{
        show:lowMotion?1:backOut(phase(t,T.recoil,T.pose+.1)),
        pop:lowMotion?1:backOut(phase(t,T.pose-.05,T.pose+.25))*(1-ease(phase(t,T.duration-.25,T.duration))),
        fill:lowMotion?1:ease(phase(t,T.pose,T.pose+.35)),rise:lowMotion?0:8*phase(t,T.pose,T.duration),time:clock});
      ctx.restore();
    });
  }

  // ---- Part torn off: the docking staging in reverse. ----
  // grip: the witch's hook bites and the part strains outward; tear: it rips free (state changes on this frame);
  // fly: it is dragged up and away; the rest lets the gauge empty the slot and the lost gain read out.
  const loss=Object.freeze({grip:.45,tear:.72,fly:1.3,duration:1.9});

  function createLoss(forms,losses,beforeParts,afterParts){
    const after=snapshot(afterParts);
    return {kind:'loss',forms:forms.slice(0,2),picks:seats.map(i=>Object.hasOwn(names,losses?.[i])?losses[i]:null),
      beforeParts:snapshot(beforeParts),afterParts:after,time:0,duration:loss.duration,at:loss.tear,docked:false,
      totalAfter:after[0].length+after[1].length};
  }

  function strain(t,pick,low){
    const L=loss,out={hop:0,squash:0,tilt:0,lean:0,blend:1,recoil:0,pulse:0};
    if(low)return out;
    const kind=pick&&kindOf(pick),away=kind==='arm'?sideOf(pick):0,lift=kind==='leg'?.22:kind==='torso'?.14:0;
    if(pick)out.blend=ease(phase(t,L.tear,L.tear+.18));
    if(t<L.tear){
      const pull=ease(phase(t,.1,L.tear)),shake=pick?Math.sin(t*47)*pull:0;
      out.squash=-.05*pull+.03*shake;out.tilt=.05*shake;out.lean=.14*away*pull;out.hop=lift*pull;
    }else{
      const s=t-L.tear,decay=Math.exp(-s*7),k=pick?1:.4;
      out.recoil=decay*k;out.pulse=decay;
      out.squash=.24*k*decay*Math.cos(s*24);out.tilt=.22*k*decay*Math.sin(s*17);
      out.lean=.14*away*decay*Math.cos(s*12);out.hop=lift*Math.max(0,1-s/.12);
    }
    return out;
  }

  function hook(scene,socket,height,t,power){
    if(power<=0)return;
    const top=offset(scene,socket,-height*.15,height*1.6,0),pts=[];
    for(let k=0;k<=10;k++){
      const u=k/10,w=Math.sin(u*Math.PI)*height*.05*Math.sin(t*19+u*7);
      pts.push(offset(scene,lerp(top,socket,u),w,0));
    }
    scene.ink.line(pts,height*.012*power,glow(violet),5);
    scene.ink.line(pts,height*.005*power,glow(cream),4);
    const claw=height*.028*power;
    scene.ink.ball(...socket,claw,claw,claw,glow(hex),1);
    screenRing(scene,socket,height*.06*power,height*.006*power,violet,16);
  }

  // The part is drawn from the stance it had while attached, so it leaves exactly from where it was seated.
  function torn(scene,models,form,ghost,id,t,height,player,low){
    const L=loss,d=scene.ink,{axis,reach,r,plane}=sockets[id],s=t-L.tear;
    let socket,hover;
    models.withPartSocket(scene,form,ghost,id,()=>{socket=d.point([0,0,0]);hover=d.point(axis.map(v=>v*reach));});
    const outward=hover.map((v,j)=>v-socket[j]);
    if(t<L.tear){
      const pull=low?0:ease(phase(t,.1,L.tear)),open=ease(phase(t,L.grip,L.tear)),k=.22*pull+(low?0:Math.sin(t*53)*.05*pull);
      models.withPartSocket(scene,form,ghost,id,()=>{
        d.ring(0,0,0,r*(1.2+.2*Math.sin(t*20)),.011,glow(violet),plane,16);
        clamps(d,id,1-open,1,violet,hex);
      });
      hook(scene,socket,height,t,ease(phase(t,0,.25)));
      d.group({x:outward[0]*k,y:outward[1]*k,z:outward[2]*k},()=>models.withPartSocket(scene,form,ghost,id,()=>models.bodyPart(d,id,player)));
      return socket;
    }
    if(t>=L.fly||low)return socket;
    const u=phase(s,0,L.fly-L.tear),yank=ease(phase(s,0,.12)),lift=Math.pow(ease(phase(s,.06,L.fly-L.tear)),1.4);
    const toward=player?-1:1,shrink=Math.max(.001,1-ease(phase(u,.55,1)));
    const delta=outward.map((v,j)=>v*(.22+1.3*yank)+scene.up[j]*height*2.4*lift+scene.r[j]*toward*height*.5*lift);
    hook(scene,socket.map((v,j)=>v+delta[j]),height,t,1-u);
    for(let k=0;k<14;k++){
      const a=k*2.4+u,sz=height*(.013+k%4*.006)*Math.sin(Math.PI*u);
      const p=socket.map((v,j)=>v+delta[j]*(.09+.06*k));
      const shard=offset(scene,p,height*.32*u*Math.cos(a),height*.28*u*Math.sin(a));
      d.group({x:shard[0],y:shard[1],z:shard[2],rz:a+u*3},()=>{
        d.tube([0,-sz,0],[0,0,0],0,sz*.6,glow(k%3?violet:hex),4);
        d.tube([0,0,0],[0,sz*1.7,0],sz*.6,0,glow(k%3?'#dfbdff':violet),4);
      });
    }
    d.group({x:delta[0],y:delta[1],z:delta[2]},()=>models.withPartSocket(scene,form,ghost,id,()=>
      d.group({rx:s*9,rz:s*12,sx:shrink,sy:shrink,sz:shrink},()=>models.bodyPart(d,id,player))));
    return socket;
  }

  function drawLoss(scene,c,{actors=[],lowMotion=false}={}){
    const L=loss,models=window.HellDemoModels3D,t=lowMotion?L.duration:c.time,ripped=t>=L.tear;
    const frame=frameOf(c.view,scene),enter=ease(phase(t,0,.35)),clock=lowMotion?0:t;
    const flash=ripped&&!lowMotion?1-phase(t,L.tear,L.tear+.45):0;
    const yaw=Math.atan2(-frame.f[0],-frame.f[2]),pitch=Math.asin(frame.f[1]);
    const torsoScale=parts=>parts.includes('torso')?.89:1;
    const poses=[];
    for(const i of seats){
      const side=i?1:-1,form=c.forms[i],pick=c.picks[i],before=c.beforeParts[i],after=c.afterParts[i];
      const beat=strain(t,pick,lowMotion);
      const {x,y,z,size,height}=placement(frame,actors[i],i,enter,.96*mix(torsoScale(before),torsoScale(after),beat.blend));
      const mood=!ripped?(pick&&t>=L.grip?'shock':'action'):
        t<L.fly?(pick?'hurt':'shock'):(pick?'lose':'action');
      const base={x,y,z,size,player:i,time:clock,anchored:true,shadow:false,billboard:false,lowMotion,winMix:0,
        rx:pitch*.74+.16*beat.recoil,ry:yaw-side*.10,rz:side*(.025+beat.tilt)+beat.lean,
        mood,action:0,hop:beat.hop,squash:beat.squash};
      const pose={...base,parts:ripped?after:before.filter(id=>id!==pick),stanceParts:after,stanceFrom:before,stanceMix:beat.blend};
      platform(scene,pose,clock*side,pick?violet:colors[i],edges[i],beat.pulse);
      models.hero(scene,form,pose);
      poses.push(pose);
      if(!pick||!sockets[pick])continue;
      const socket=torn(scene,models,form,{...base,parts:before,stanceParts:before},pick,t,height,i,lowMotion);
      const h=phase(t,L.tear,L.tear+.42);
      if(ripped&&!lowMotion&&h<1)impact(scene,socket,[x,y,z],size,h,violet,pick,true);
    }
    const [a,b]=poses;
    if(flash>0)scene.lightCampaign?.('witch',[0,1,0],1+1.2*flash*flash);
    scene.spotlight?.({x:(a.x+b.x)/2,y:(a.y+b.y)/2,z:(a.z+b.z)/2,
      size:a.size+Math.hypot(b.x-a.x,b.z-a.z)*.5},.43*enter);
    const fits=poses.map(p=>screenFit(scene,frame,p)),centers=fits.map(f=>f.center),halfs=fits.map(f=>f.half);
    scene.overlay(ctx=>{
      const bounds=window.Hell3D.playfieldBounds(ctx);
      ctx.save();
      flare(ctx,bounds,vignette(ctx,bounds,centers),flash,'176,124,255');
      readout(ctx,bounds,c,centers,halfs,{lost:true,
        show:lowMotion?1:backOut(phase(t,L.tear,L.tear+.3)),
        pop:lowMotion?1:backOut(phase(t,L.tear+.1,L.tear+.35))*(1-ease(phase(t,L.duration-.2,L.duration))),
        fill:lowMotion?1:ease(phase(t,L.tear+.15,L.tear+.6)),rise:0,time:clock});
      ctx.restore();
    });
  }

  window.HellDemoCombine3D=Object.freeze({timeline,loss,create,createLoss,advance,camera,draw});
})();
