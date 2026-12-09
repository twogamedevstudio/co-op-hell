(() => {
  'use strict';

  const timeline=Object.freeze({approach:.45,dock:1.22,pose:1.48,duration:2.45});
  const names={torso:'몸통',leftArm:'왼팔',rightArm:'오른팔',leftLeg:'왼다리',rightLeg:'오른다리'};
  const seats=[0,1],colors=['#ffcc69','#72ede9'],edges=['#fff0bd','#c49cff'];
  const tau=2*Math.PI,glow=color=>({color,emissive:.95});
  const clamp=t=>Math.min(1,Math.max(0,t)),phase=(t,a,b)=>clamp((t-a)/(b-a));
  const ease=t=>t*t*(3-2*t),mix=(a,b,t)=>a+(b-a)*t;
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

  function platform(scene,pose,time,color,edge){
    const {x,y,z,size}=pose,d=scene.ink;
    d.group({x,y,z,sx:size,sy:size,sz:size,ry:time*1.7},()=>{
      d.ring(0,.008,0,.48,.013,glow(color),'xz',24);
      d.ring(0,.012,0,.38,.007,glow(edge),'xz',24);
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

  function flight(scene,models,form,pose,id,socket,q,color,edge,height){
    const d=scene.ink,side=pose.player?1:-1;
    const path=u=>{
      const k=1-u*u,arc=Math.sin(Math.PI*u);
      return offset(scene,socket,side*height*(1.45*k+.28*arc),height*(2.35*k+.57*arc),height*(-.22*k+.32*arc));
    };
    const head=path(q),delta=head.map((v,i)=>v-socket[i]);
    for(let i=0;i<3;i++){
      const ribbon=[];
      for(let j=0;j<=6;j++){
        const age=j/6,u=Math.max(0,q-age*.27);
        const a=age*4+q*9+i*tau/3;
        ribbon.push(offset(scene,path(u),Math.cos(a)*age*height*.11,Math.sin(a)*age*height*.11));
      }
      d.line(ribbon,height*(i?.008:.017),glow(i?edge:color),5);
    }
    d.group({x:delta[0],y:delta[1],z:delta[2]},()=>{
      models.withPartSocket(scene,form,pose,id,()=>d.group({ry:side*tau*(1-q),rz:side*(1-q)*.74},()=>{
        models.bodyPart(d,id,pose.player);
        d.ring(0,0,0,.24,.011,glow(edge),'xy',12);
      }));
    });
  }

  function impact(scene,p,size,q,color){
    const r=size*(.09+.48*q),w=size*(1-q);
    const front=offset(scene,p,0,0,-size*.13);
    const rim=Array.from({length:25},(_,i)=>offset(scene,front,r*Math.cos(i*tau/24),r*Math.sin(i*tau/24)));
    scene.ink.line(rim,.016*w,glow(color),5);
    scene.ring(...p,r*1.16,w*.012,glow('#fff5ce'),'xz',20);
    for(let i=0;i<4;i++){
      const a=i*tau/4+.17,tip=offset(scene,front,Math.cos(a)*w*.46,Math.sin(a)*w*.46);
      scene.ink.tube(front,tip,w*.041,0,glow('#fffbe7'),4);
    }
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
    const models=window.HellDemoModels3D,t=lowMotion?timeline.duration:c.time,locked=t>=timeline.dock;
    const enter=ease(phase(t,0,timeline.approach)),q=phase(t,timeline.approach,timeline.dock);
    const hit=phase(t,timeline.dock,timeline.pose),poseUp=ease(phase(t,timeline.pose,1.88));
    const depth=3.1,height=depth/scene.lens,clock=lowMotion?0:t;
    const yaw=Math.atan2(-scene.f[0],-scene.f[2]),pitch=Math.asin(scene.f[1]);
    const centers=[],poses=[];
    for(const i of seats){
      const side=i?1:-1,form=c.forms[i],actor=actors[i],pick=c.picks[i];
      const kick=lowMotion||!pick?0:Math.sin(hit*Math.PI)*(1-hit);
      const target=offset(scene,scene.eye,side*height*Math.min(scene.aspect,1.8)*.43,
        height*(-.55+.08*kick),depth+.075*kick);
      const [x,y,z]=target.map((v,j)=>mix(actor?.[['x','y','z'][j]]??v,v,enter));
      const bodyScale=c.afterParts[i].includes('torso')?.89:1;
      const size=mix(actor?.size??height,height*(.96+.075*poseUp)*bodyScale,enter);
      const pose={x,y,z,size,player:i,time:clock,anchored:true,shadow:false,billboard:false,lowMotion,
        rx:pitch*.74-.18*kick,ry:yaw-side*(.10+.20*poseUp),rz:side*(.025+.14*kick),
        mood:locked?'win':'action',action:poseUp*.68,
        parts:(locked?c.afterParts:c.beforeParts)[i],stanceParts:c.afterParts[i]};
      platform(scene,pose,clock*side,colors[i],edges[i]);
      models.hero(scene,form,pose);
      poses.push(pose);
      centers.push(scene.project([x,y+size*.54,z]));
      if(!pick)continue;
      let socket;
      models.withPartSocket(scene,form,pose,pick,()=>{
        socket=scene.ink.point([0,0,0]);
        if(locked)scene.ink.ring(0,.008,0,pick==='torso'?.214:.083,.009,glow(colors[i]),'xz',16);
      });
      if(!locked)reticle(scene,socket,size*(.12+.22*(1-enter)),colors[i]);
      if(!locked&&t>=timeline.approach)flight(scene,models,form,pose,pick,socket,q,colors[i],edges[i],height);
      if(locked&&hit<1&&!lowMotion)impact(scene,socket,size,hit,colors[i]);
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
