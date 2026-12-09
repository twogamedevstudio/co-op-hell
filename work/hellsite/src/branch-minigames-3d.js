(() => {
  'use strict';

  const TAU=2*Math.PI;
  const c={ink:'#181e2b',slate:'#424c60',bevel:'#687785',iron:'#374357',silver:'#9caec2',brass:'#b79070',
    gold:'#ffd28e',amber:'#ffb04a',mint:'#85f4d6',rose:'#ff9c8d',ice:'#bff4ff',lilac:'#c698ec',lava:'#ff6a2a',
    obsidian:'#2a2338',cream:'#fff2db',oak:'#745141'};
  const roles=[c.gold,c.mint];
  const clamp=(n,lo=0,hi=1)=>Math.max(lo,Math.min(hi,n));
  const unit=n=>clamp(Number(n)||0);
  const glow=(color,emissive=.8)=>({color,emissive});
  const smooth=t=>{const k=unit(t);return k*k*(3-2*k);};
  // Logical 960×540 playfield pixels onto the floor plane, one world unit per 50 px.
  const W=([x,y],h=0)=>[(x-480)/50,h,(y-315)/50];
  const lerp=(a,b,t)=>a+(b-a)*t;
  const reduced=()=>window.matchMedia?.('(prefers-reduced-motion: reduce)').matches??false;
  const settings={
    barrelBlast:{theme:'vault',room:'forge',accent:c.gold},
    lanternLabyrinth:{theme:'crypt',room:'prison',accent:c.gold},
    bellPulley:{theme:'tower',room:'witch',accent:c.mint},
    steamSluice:{theme:'forge',room:'forge',accent:c.ice},
  };
  const formOf=form=>typeof form==='string'?{id:form}:form;

  function chevrons(d,path,color,time,h=.12,scale=1){
    const gap=.52*scale, s=1.35*scale;
    let step=.18*scale+(time*1.1*scale)%gap;
    for(let k=1;k<path.length;k++){
      const [x,,z]=path[k-1], dx=path[k][0]-x, dz=path[k][2]-z, length=Math.hypot(dx,dz);
      if(length<1e-6)continue;
      const ux=dx/length, uz=dz/length;
      while(step<length-(k===path.length-1?.15*scale:0)){
        const px=x+ux*step, pz=z+uz*step;
        d.line([[px-.12*s*ux-.11*s*uz,h,pz-.12*s*uz+.11*s*ux],[px+.12*s*ux,h,pz+.12*s*uz],
          [px-.12*s*ux+.11*s*uz,h,pz-.12*s*uz-.11*s*ux]],.03*scale,glow(color,.92),4);
        step+=gap;
      }
      step-=length;
    }
  }
  const guide=(d,pathPx,color,time,h=.12)=>chevrons(d,pathPx.map(p=>W(p)),color,time,h);
  const floorRing=(d,p,r,w,color,h=.1)=>{const [x,,z]=W(p);d.ring(x,h,z,r,w,glow(color),'xz',24);};
  function disc(d,p,r,color,h=.06){
    const [x,,z]=W(p);
    d.tube([x,0,z],[x,h,z],r,r,color,18);
  }
  function arc(d,center,r,from,to,w,color,plane='xz'){
    const [x,y,z]=center, n=Math.max(2,Math.ceil(Math.abs(to-from)/(TAU/28)));
    const points=Array.from({length:n+1},(_,i)=>{
      const a=from+(to-from)*i/n;
      return plane==='xy'?[x+Math.cos(a)*r,y+Math.sin(a)*r,z]:[x+Math.cos(a)*r,y,z+Math.sin(a)*r];
    });
    d.line(points,w,color,4);
  }
  function spark(d,p,r,color){d.ball(p[0],p[1],p[2],r,r,r,glow(color,1),0);}
  const octa=[[0,1,2],[0,2,3],[0,3,4],[0,4,1],[5,2,1],[5,3,2],[5,4,3],[5,1,4]];
  function gem(d,[x,y,z],r,tint){
    d.mesh([[x,y+r*1.7,z],[x+r,y,z],[x,y,z+r],[x-r,y,z],[x,y,z-r],[x,y-r*1.7,z]],octa,tint);
  }
  function shards(d,p,f,color,n=6,reach=.9,r=.06){
    for(let k=0;k<n;k++){
      const a=k*TAU/n+.4, s=.15+f*reach;
      spark(d,[p[0]+Math.cos(a)*s,p[1]+Math.sin(a)*s*.7+.2*f,p[2]+.2],r*(1-f)+.01,color);
    }
  }
  // Static floor labels give way once their player is standing on the spot, so they never cover the hero.
  const away=(state,i,p,r)=>Math.hypot(state.actors[i].x-p[0],state.actors[i].y-p[1])>r;
  const burst=(d,p,pulse,opts)=>window.HellToolEffects3D?.impactBurst?.(d,p,pulse,opts);

  function walls(d,accent){
    d.box(0,1.15,-3.62,14.6,2.3,.46,'#2e2a3d');
    d.box(0,2.36,-3.58,14.9,.16,.6,c.bevel);
    d.box(0,.08,-3.32,14.6,.14,.12,accent);
    for(const x of [-7.35,7.35]){
      d.box(x,.24,0,.42,.34,6.9,'#3b3449');
      d.box(x,.44,0,.58,.08,7.0,c.bevel);
    }
    d.box(0,.12,3.36,14.9,.2,.3,'#3b3449');
  }

  function heroes(scene,data,poses){
    const {upgrade,transform}=data, effect=transform&&window.HellDemoTransform3D;
    poses.forEach((pose,i)=>{
      if(upgrade)window.HellDemoUpgrade3D?.drawHero(scene,upgrade,pose);
      else if(!effect||effect.showPlayer(transform,i))window.HellDemoModels3D.hero(scene,data.forms[i],pose);
    });
    if(effect)effect.draw(scene,transform,{actors:poses,anchors:{},witch:{x:0,y:1.23,z:-2.62,size:2.55}});
  }

  function poseFor(data,i,extra={}){
    const a=data.state.actors[i], [x,,z]=W([a.x,a.y]);
    const size=window.HellDemoModels3D.chamberSize?.(data.forms[i],1.9)??1.9;
    return {...a,player:i,x,y:.06,z,size,time:data.state.elapsed,ry:i?-.18:.18,...extra};
  }

  const noticeLife=1.15;
  function notices(state,add,low){
    for(const event of state.feedback){
      const age=event?state.elapsed-event.at:noticeLife;
      if(age>=noticeLife)continue;
      const big=event.label==='PERFECT!', pop=low?1:1+.3*(1-smooth(age/.16));
      add(event.label,W(event.point,1.3+(low?.4:1.2)*smooth(age/noticeLife)),event.good?c.gold:'#ffafa5',(big?22:16)*pop,
        {pop:true,alpha:1-smooth((age-.55)/(noticeLife-.55))});
    }
  }

  // ───────────── 화약통 볼링 공방 ─────────────
  function barrelScene(scene,data,live,add){
    const d=scene.ink, {state}=data, t=state.elapsed, low=reduced(), {lane,barrel,mirror}=state;
    const target=state.gates[lane.gate];
    for(const gate of state.gates){
      const [x,,z]=W([gate.x,gate.y]), active=gate===target&&!gate.broken;
      d.box(x-1.02,1.05,z-.32,.34,2.1,.52,c.slate);d.box(x+1.02,1.05,z-.32,.34,2.1,.52,c.slate);
      d.box(x,2.16,z-.32,2.4,.3,.56,c.bevel);
      if(!gate.broken){
        d.box(x,1.0,z-.24,1.66,1.9,.18,active?glow('#d9a650',.42):'#6b5a45');
        for(const y of [.45,1.0,1.55])d.box(x,y,z-.13,1.7,.09,.08,c.brass);
        d.ring(x,1.05,z-.12,.32,.05,active?glow(c.gold,.95):c.brass,'xy',18);
        d.box(x,1.05,z-.1,.12,.24,.05,c.ink);
        if(active&&live){
          const pulse=low?1:.75+.25*Math.sin(t*5);
          d.ring(x,1.05,z-.06,.62*pulse,.035,glow(c.gold),'xy',24);
          floorRing(d,[gate.x,gate.y+22],1.1,.04,c.gold,.08);
        }
      }else{
        const age=t-gate.brokenAt;
        for(let k=0;k<6;k++){
          const a=k*1.7, r=.4+(k%3)*.25;
          d.box(x+Math.cos(a)*r,.12,z+.25+Math.sin(a)*.3,.32,.18,.22,'#5b4a3a',0,a,0);
        }
        d.ring(x,1.0,z-.2,.86,.04,glow(c.amber,.6),'xy',20);
        const big=!!state.blast?.perfect&&state.blast.at===gate.brokenAt;
        if(age<1.4){
          burst(d,[x,1.0,z],1-age/1.4,{tint:c.gold,accent:c.amber,heavy:true,low,scale:big?2.4:1.6,plane:'xy'});
          window.HellRunawayCart3D?.shockRing(scene,[x,.14,z+.4],age/1.1,low,big?2.1:1.3,c.amber);
          if(big){
            window.HellRunawayCart3D?.shockRing(scene,[x,.16,z+.4],age/1.3,low,1.4,c.cream);
            shards(d,[x,1.0,z],age/1.4,c.gold,10,2.2,.11);
          }
        }
      }
    }
    const launch=W(lane.launch), path=lane.mirror?[lane.launch,lane.mirror,[target.x,target.y+30]]:[lane.launch,[target.x,target.y+30]];
    const world=path.map(p=>W(p));
    for(let k=1;k<world.length;k++){
      const [x0,,z0]=world[k-1],[x1,,z1]=world[k], len=Math.hypot(x1-x0,z1-z0), yaw=Math.atan2(x1-x0,z1-z0);
      d.box((x0+x1)/2,.03,(z0+z1)/2,1.0,.05,len,'#5c4334',0,yaw,0);
      for(const side of [-1,1]){
        const ox=Math.cos(yaw)*.5*side, oz=-Math.sin(yaw)*.5*side;
        d.line([[x0+ox,.07,z0+oz],[x1+ox,.07,z1+oz]],.025,glow(c.brass,.5),4);
      }
    }
    if(live&&lane.mirror&&!mirror.active&&!barrel.rolling){
      // Mirror down: the straight line dies at the pillar with a red X.
      const [px,py]=lane.pillar, dx=px-lane.launch[0], dy=py-lane.launch[1], stop=58/(Math.hypot(dx,dy)||1);
      guide(d,[lane.launch,[px-dx*stop,py-dy*stop]],c.cream,low?0:t);
      const [qx,,qz]=W(lane.pillar), pulse=low?1:.8+.2*Math.sin(t*8);
      for(const s of [-1,1])d.line([[qx-.42*pulse,2.35+.42*pulse*s,qz+.3],[qx+.42*pulse,2.35-.42*pulse*s,qz+.3]],.08,glow('#ff4d5e',.95),4);
    }else if(live)chevrons(d,world,!barrel.rolling&&barrel.lit?c.amber:c.gold,low?0:t,.1);
    disc(d,lane.launch,.62,'#3a2a24',.07);
    d.ring(launch[0],.09,launch[2],.66,.05,glow(c.gold),'xz',24);
    if(lane.pillar){
      const [px,,pz]=W(lane.pillar);
      d.tube([px,0,pz],[px,1.7,pz],.62,.55,c.slate,12);
      d.ring(px,.5,pz,.64,.06,c.bevel,'xz',16);d.ring(px,1.2,pz,.6,.06,c.bevel,'xz',16);
      d.ball(px,1.78,pz,.5,.18,.5,c.bevel,1);
    }
    if(lane.mirror){
      const [mx,,mz]=W(lane.mirror), [gx,,gz]=W([target.x,target.y]);
      // The panel faces halfway between the returning lane (+z) and the gate, like a real bank shot.
      const out=Math.hypot(gx-mx,gz-mz)||1, normal=Math.atan2((gx-mx)/out,(gz-mz)/out+1), raise=smooth(mirror.raise);
      d.ring(mx,.08,mz,.62,.04,glow(c.mint,.5+.4*raise),'xz',22);
      d.tube([mx,0,mz],[mx,.16,mz],.42,.42,c.iron,14);
      if(raise>0){
        const h=1.5*raise;
        d.box(mx,.16+h/2,mz,1.25,h,.12,glow(mirror.active?'#bdf9ff':'#7fb9c9',.55+.4*raise),0,normal,0);
        d.box(mx,.2+h,mz,1.35,.07,.16,glow(c.mint),0,normal,0);
        window.HellToolEffects3D?.aegis?.(d,[mx,.1,mz],.75,1.2*raise,c.mint,raise,low?0:t);
      }
      const flash=mirror.flashAt!=null?t-mirror.flashAt:9;
      if(flash<.6)burst(d,[mx,.8,mz],1-flash/.6,{tint:'#bdf9ff',accent:c.mint,low,scale:1.1});
      if(mirror.active&&!target.broken){
        // Raised mirror: the bank line to the gate lights up as 1P's GO cue.
        const shine=low?.9:.75+.25*Math.sin(t*9), raised=mirror.raisedAt!=null?t-mirror.raisedAt:9;
        d.line([[mx,.9,mz],[gx,1.0,gz+.2]],.05+(raised<.4?.06*(1-raised/.4):0),glow(c.gold,shine),5);
        d.line([[mx,.12,mz],[gx,.12,gz+.6]],.035,glow(c.gold,.8),4);
        if(raised<.5)burst(d,[mx,1.2,mz],1-raised/.5,{tint:c.gold,accent:c.cream,low,scale:1.2});
      }
      const pad=W(lane.pad);
      disc(d,lane.pad,.5,'#22394a',.06);
      d.ring(pad[0],.08,pad[2],.55+(low?0:.05*Math.sin(t*6)),.045,glow(c.mint),'xz',20);
      if(live&&!mirror.active&&barrel.lit){
        const w=state.actors[1];
        if(Math.hypot(w.x-lane.pad[0],w.y-lane.pad[1])>52)guide(d,[[w.x,w.y],lane.pad],c.mint,low?0:t);
        if(away(state,1,lane.pad,64))add('반사 발판',W(lane.pad,.7),c.mint,13);
      }
    }
    const a=state.actors[0], [bx,,bz]=W([a.x,a.y]), left=barrel.litUntil-t;
    if(barrel.lit&&left>0){
      // The fuse on the barrel burns down with the timer and turns rose in its last 3 seconds.
      const fuse=unit(left/state.fuse), hot=left<=3, tint=hot?c.rose:c.amber, n=6;
      const rope=Array.from({length:n+1},(_,k)=>{const s=k/n*fuse;return [bx+.14*Math.sin(s*5.5),1.12+s*.72,bz+.06*s];});
      d.line(rope,.035,'#6e5238',5);
      const tip=rope[n], flick=low?1:.75+.25*Math.sin(t*(hot?38:22));
      spark(d,tip,(hot?.11:.08)*flick,hot?'#ffd6cf':c.cream);
      for(let k=0;k<(low?3:7);k++){
        const age=low?.4:(t*(hot?3.4:2.3)+k/7)%1, ang=k*2.4+t*3;
        spark(d,[tip[0]+Math.cos(ang)*.25*age,tip[1]+age*.45,tip[2]+Math.sin(ang)*.25*age],.05*(1-age)+.02,k%2?'#8fd8ff':tint);
      }
      d.ring(bx,1.15,bz,.32,.035,glow(tint,.95),'xz',16);
      if(!barrel.rolling&&live){
        const reach=.9+1.4*barrel.charge;
        d.line([[bx,.2,bz-.5],[bx,.2,bz-.5-reach]],.07,glow(c.amber,.9),5);
        d.tube([bx,.2,bz-.5-reach],[bx,.2,bz-.85-reach],.2,0,glow(c.gold,.95),6);
      }
    }
    const fizzle=barrel.fizzleAt!=null?t-barrel.fizzleAt:9;
    if(fizzle<.7)window.HellRunawayCart3D?.steamBurst(scene,[bx,1.3,bz],fizzle/.7,low,.5);
    if(barrel.charge>0&&!barrel.rolling){
      const sweet=barrel.charge>=state.perfect, beat=low?1:.85+.15*Math.sin(t*16);
      d.ring(bx,.1,bz,.6+.5*barrel.charge,.05,glow(sweet?c.cream:c.gold,sweet?beat:.8),'xz',24);
      arc(d,[bx,1.6,bz],.38,-Math.PI/2,-Math.PI/2+TAU,.02,'#4a3a30','xy');
      arc(d,[bx,1.6,bz],.38,-Math.PI/2+TAU*state.perfect,-Math.PI/2+TAU,.07,glow(c.gold,sweet?1:.6),'xy');
      arc(d,[bx,1.6,bz],.38,-Math.PI/2,-Math.PI/2+TAU*barrel.charge,.045,glow(sweet?c.cream:c.amber),'xy');
    }
    const perfectAge=barrel.perfectAt!=null?t-barrel.perfectAt:9;
    if(perfectAge<.4)burst(d,W(lane.launch,.6),1-perfectAge/.4,{tint:c.gold,accent:c.cream,low,scale:1.1});
    if(barrel.rolling&&!low)for(let k=1;k<5;k++){
      const s=Math.hypot(barrel.vx,barrel.vy)||1, back=[a.x-barrel.vx/s*k*18,a.y-barrel.vy/s*k*18];
      floorRing(d,back,.2-.03*k,.03,barrel.lit?c.amber:c.cream,.1);
    }
    const ignite=state.ignitedAt!=null?t-state.ignitedAt:9;
    if(ignite<.45){
      const w=state.actors[1], [wx,,wz]=W([w.x,w.y]);
      d.line([[wx,1.3,wz],[(wx+bx)/2,1.7,(wz+bz)/2],[bx,1.2,bz]],.04,glow('#8fd8ff'),5);
      burst(d,[bx,1.2,bz],1-ignite/.45,{tint:c.amber,accent:'#8fd8ff',low,scale:.8});
    }
    if(barrel.bonkAt!=null&&t-barrel.bonkAt<.7)
      window.HellRunawayCart3D?.shockRing(scene,W([target.x,target.y+30],.15),(t-barrel.bonkAt)/.7,low,.7,c.rose);
    if(live&&!barrel.rolling){
      const onPad=Math.hypot(a.x-lane.launch[0],a.y-lane.launch[1])<=40;
      if(!onPad)guide(d,[[a.x,a.y],lane.launch],c.gold,low?0:t);
      if(away(state,0,lane.launch,64))add(barrel.lit?'발사대':'발사대 · 점화 필요',W(lane.launch,.55),barrel.lit?c.amber:c.gold,13);
      if(!barrel.lit){
        const w=state.actors[1];
        if(Math.hypot(w.x-a.x,w.y-a.y)>95)guide(d,[[w.x,w.y],[a.x+(w.x<a.x?-50:50),a.y]],c.mint,low?0:t);
      }
    }
    const pose=poseFor(data,0,{motion:barrel.rolling?'roll':a.motion,action:barrel.rolling?1:a.action});
    if(!low&&barrel.lit&&!barrel.rolling&&barrel.charge>0){
      const k=barrel.charge*(barrel.charge>=state.perfect?1.4:1);
      pose.x+=(Math.sin(t*53)*.026+Math.sin(t*71)*.014)*k;pose.z+=Math.cos(t*61)*.018*k;
    }
    return [pose,poseFor(data,1)];
  }

  // ───────────── 암흑 거울 미궁 ─────────────
  function lanternScene(scene,data,live,add){
    const d=scene.ink, {state}=data, t=state.elapsed, low=reduced(), beam=state.beam;
    for(let i=-6;i<=6;i++)for(let j=-3;j<=2;j++){
      const tone=(i*7+j*3+70)%3;
      d.box(i*1.08,.02,j*1.08+.3,1.02,.03,1.02,['#2c2a3c','#343046','#28253a'][tone]);
    }
    const [mx0,mx1,mz0,mz1]=[-6.5*1.08,6.5*1.08,-3.5*1.08+.3,2.5*1.08+.3];
    for(let i=-6;i<=7;i++)d.box((i-.5)*1.08,.037,(mz0+mz1)/2,.04,.012,mz1-mz0,'#4c4662');
    for(let j=-3;j<=3;j++)d.box(0,.037,(j-.5)*1.08+.3,mx1-mx0,.012,.04,'#4c4662');
    if(state.sense>0&&live){
      const s=state.actors[0], [sx,,sz]=W([s.x,s.y]), beat=low?1:.85+.15*Math.sin(t*14);
      d.ring(sx,.09,sz,.62*beat,.03+.03*state.sense,glow('#ff3d5e',.3+.55*state.sense),'xz',24);
    }
    for(const trap of state.traps){
      const [x,,z]=W([trap.x,trap.y]), seen=t-trap.seen<state.seenFor, sprung=trap.sprungAt!=null?t-trap.sprungAt:9;
      if(!seen&&sprung>1)continue;
      const fade=seen?1-unit((t-trap.seen-state.seenFor+.8)/.8):0, rise=sprung<.6?Math.sin(Math.PI*sprung/.6):.25;
      d.ring(x,.06,z,.5,.035,glow('#ff6a7f',.5+.4*fade),'xz',18);
      for(let k=0;k<6;k++){
        const a=k*TAU/6, px=x+Math.cos(a)*.24, pz=z+Math.sin(a)*.24;
        d.tube([px,.03,pz],[px,.12+.55*rise,pz],.07,0,glow('#9a3a63',.4+.4*fade),5);
      }
    }
    if(beam.on){
      const [fx,,fz]=W(beam.from), len=beam.length/50, half=beam.half;
      const tip=[fx+beam.dir[0]*len,.15,fz+beam.dir[1]*len];
      window.HellToolEffects3D?.lanternCone?.(d,[fx,1.15,fz],tip,{time:t,low,strength:1,width:Math.tan(half)*len*.82});
      const base=Math.atan2(beam.dir[1],beam.dir[0]);
      for(const side of [-1,1]){
        const a=base+side*half;
        d.line([[fx,.05,fz],[fx+Math.cos(a)*len,.05,fz+Math.sin(a)*len]],.03,glow(c.gold,.7),4);
      }
      arc(d,[fx,.05,fz],len,base-half,base+half,.03,glow(c.gold,.7));
    }
    const [lx,,lz]=W(beam.from);
    d.ring(lx,.05,lz,beam.aura/50,.025,glow('#ffd98a',.5),'xz',20);
    for(const core of state.cores){
      const [x,,z]=W([core.x,core.y]), gone=core.vanished!=null?t-core.vanished:-1;
      const hover=low?0:Math.sin(t*2.4+core.id)*.08;
      if(gone>=0){
        if(gone<.7){
          const f=gone/.7;
          for(let k=0;k<8;k++){
            const a=k*TAU/8, r=.2+f*1.1;
            spark(d,[x+Math.cos(a)*r,1+f*.8+hover,z+Math.sin(a)*r],.09*(1-f),core.real?c.gold:c.lilac);
          }
          if(core.real)burst(d,[x,1,z],1-f,{tint:c.gold,accent:c.cream,heavy:true,low,scale:1.4});
        }
        continue;
      }
      const real=core.real&&core.lit, flicker=!core.real&&core.lit&&!low?.5+.5*Math.sin(t*40):1;
      const tint=real?glow(c.gold,.95):glow(core.lit?'#c48df5':'#4d3a6e',core.lit?.6*flicker:.3);
      const y=1+hover;
      gem(d,[x,y,z],.32,tint);
      d.ring(x,.06,z,.55,.03,glow(real?c.gold:'#6b4f98',.5),'xz',18);
      if(core.real&&core.hits>0){
        // Each hit opens another glowing fracture across the camera-facing faces.
        for(let k=0;k<core.hits;k++){
          const s=k%2?-1:1, top=y+.32-k*.2;
          d.line([[x+.02*s,top,z+.2],[x+.13*s,top-.12,z+.21],[x+.04*s,top-.26,z+.22],[x+.16*s,top-.38,z+.17]],.02,glow(c.cream,.95),4);
        }
      }
      if(real){
        d.ring(x,y,z,.62+(low?0:.06*Math.sin(t*7)),.035,glow(c.cream),'xz',20);
        for(let k=0;k<core.hp;k++){
          const a=k*TAU/core.hp+(low?0:t*1.6), gone=k<core.hits;
          gem(d,[x+Math.cos(a)*.66,y+.2,z+Math.sin(a)*.66],gone?.06:.1,gone?'#5b4a3a':glow(c.gold,.95));
        }
        const hit=core.hitAt!=null?t-core.hitAt:9;
        if(hit<.35){
          burst(d,[x,y,z],1-hit/.35,{tint:c.gold,accent:c.cream,low,scale:.9+.2*core.hits});
          shards(d,[x,y,z],hit/.35,c.cream,8,1.1,.07);
        }
        if(live)add('금빛 핵',[x,y+1.15,z],c.gold,13);
      }
    }
    for(const s of state.slashes){
      const f=(t-s.at)/.4;
      if(f<1&&!s.hit)burst(d,W(s.point,.8),1-f,{tint:'#b9bee7',accent:c.lilac,low,scale:.6});
    }
    if(live&&state.route)guide(d,state.route,c.gold,low?0:t,.1);
    return [poseFor(data,0),poseFor(data,1,{held:beam.on})];
  }

  function lanternLights(scene,data,poses,place=p=>p){
    const {state}=data, beam=state.beam, lights=[];
    const circle=(p,r)=>{
      const a=scene.project(place(p)), b=scene.project(place([p[0]+r,p[1],p[2]]));
      if(a.visible)lights.push({x:a.x,y:a.y,r:Math.max(14,Math.abs(b.x-a.x))});
    };
    const [fx,,fz]=W(beam.from);
    circle([fx,.6,fz],beam.aura/50*1.05);
    if(beam.on){
      const len=beam.length/50;
      for(let k=1;k<=6;k++){
        const s=k/6*len;
        circle([fx+beam.dir[0]*s,.4,fz+beam.dir[1]*s],Math.max(.5,Math.tan(beam.half)*s*.95));
      }
    }
    circle([poses[0].x,.9,poses[0].z],.75);
    for(const core of state.cores)if(core.real&&core.lit&&core.vanished==null){const [x,,z]=W([core.x,core.y]);circle([x,1,z],.9);}
    for(const trap of state.traps)if(trap.sprungAt!=null&&state.elapsed-trap.sprungAt<.8){const [x,,z]=W([trap.x,trap.y]);circle([x,.3,z],.6);}
    return lights;
  }

  // ───────────── 종탑 도르래 협주 ─────────────
  const bellY=h=>lerp(2.7,1.15,h);
  function bellScene(scene,data,live,add){
    const d=scene.ink, {state}=data, t=state.elapsed, low=reduced(), {bell,pulley,ghost}=state;
    const [bx,,bz]=W([bell.x,bell.y]), sway=low?0:Math.sin(t*5)*.12*bell.swing;
    for(const side of [-1,1]){
      d.box(bx+side*1.75,2.05,bz,.3,4.1,.34,c.oak);
      d.box(bx+side*1.75,.12,bz,.6,.24,.6,c.slate);
    }
    d.box(bx,4.12,bz,3.9,.26,.42,'#5d4232');
    d.tube([bx,4.12,bz-.25],[bx,4.12,bz+.25],.32,.32,c.brass,16);
    d.ring(bx,4.12,bz+.26,.32,.04,c.iron,'xy',16);
    const top=bellY(bell.h), cx=bx+sway, ringing=bell.ringAt!=null?t-bell.ringAt:9;
    d.line([[bx,3.86,bz],[cx,top+1.05,bz]],.035,'#d9b27a',5);
    const shell=ringing<.5?glow(c.gold,.75):bell.inZone?glow('#e8c278',.35):'#b88d4f';
    d.tube([cx,top+1.05,bz],[cx,top+.2,bz],.38,.82,shell,18);
    d.tube([cx,top+.2,bz],[cx,top+.02,bz],.82,.96,shell,18);
    d.ring(cx,top+.05,bz,.94,.05,c.brass,'xz',22);
    d.ball(cx,top+1.1,bz,.22,.16,.22,c.brass,1);
    d.ball(cx+sway*.6,top-.12,bz,.14,.14,.14,c.iron,1);
    d.ring(cx,top+.6,bz,.62,.03,glow(c.lilac,.6),'xz',18);
    const zoneTop=bellY(state.zone[0]), zoneLow=bellY(state.zone[1]), rail=bx+1.25;
    // Twin golden hoops on the frame: the bell lip must sit between them.
    for(const y of [zoneTop+.05,zoneLow+.05]){
      d.ring(bx,y,bz,1.14,.04,glow(c.gold,bell.inZone?.95:.55),'xz',32);
      for(const side of [-1,1])d.box(bx+side*1.5,y,bz,.5,.05,.06,glow(c.gold,bell.inZone?.9:.5));
    }
    d.box(rail,1.95,bz+.35,.1,1.9,.08,c.ink);
    d.box(rail,(zoneTop+zoneLow)/2,bz+.38,.16,zoneTop-zoneLow,.1,glow(c.gold,bell.inZone?.95:.45));
    d.box(rail,top+.02,bz+.42,.38,.07,.12,glow(bell.inZone?c.cream:c.rose,.9));
    if(bell.inZone)d.ring(bx,.07,bz,1.35+(low?0:.06*Math.sin(t*6)),.06,glow(c.gold),'xz',28);
    if(ringing<1.6)for(let k=0;k<3;k++){
      const f=(ringing-k*.18)/1.2;
      if(f>0&&f<1)d.ring(cx,top+.5,bz,.9+f*3.2,.07*(1-f),glow(k%2?c.mint:c.gold),'xz',32);
    }
    if(state.chime&&t-state.chime.at<.45){
      const f=(t-state.chime.at)/.45, [rx,,rz]=W(state.chime.from), sweet=state.chime.perfect;
      d.line([[rx,1.2,rz],[lerp(rx,cx,.5),2.4,lerp(rz,bz,.5)],[cx,top+.5,bz]],.06*(1-f)+.02,glow(state.chime.miss?c.rose:sweet?c.gold:c.mint),5);
      if(!state.chime.miss)burst(d,[cx,top+.5,bz],1-f,{tint:c.gold,accent:sweet?c.cream:c.mint,heavy:true,low,scale:sweet?2.4:1.4});
    }
    if(state.chime?.perfect&&t-state.chime.at<1.1){
      const f=(t-state.chime.at)/1.1;
      for(let k=0;k<4;k++){
        const g=f-k*.1;
        if(g>0&&g<1)d.ring(cx,top+.5+k*.25,bz,1.1+g*4.2,.09*(1-g),glow(k%2?c.cream:c.gold),'xz',36);
      }
      window.HellRunawayCart3D?.shockRing(scene,[bx,.12,bz],f,low,2.2,c.gold);
      shards(d,[cx,top+.5,bz],f,c.gold,12,2.4,.1);
    }
    state.stations.forEach(([x,y])=>{
      const [sx,,sz]=W([x,y]), active=x===pulley.x&&y===pulley.y;
      d.box(sx,.55,sz-.35,.18,1.1,.18,active?c.oak:'#3f3343');
      d.tube([sx-.25,1.05,sz-.35],[sx+.25,1.05,sz-.35],.32,.32,active?c.brass:'#57506a',14);
      d.ring(sx,.07,sz,.58,.04,glow(active?c.gold:'#4c4560',active?.85:.3),'xz',20);
      if(active){
        const heavy=data.forms[0].id==='barrel', press=bell.h*.18, haunt=ghost.active&&ghost.near;
        if(heavy){d.box(sx,.06-press*.3,sz,.9,.08,.9,c.iron);d.box(sx,.04,sz,1.02,.03,1.02,c.ink);}
        const taut=pulley.pulling?0:.25, jitter=haunt&&!low?Math.sin(t*47)*.14:0;
        d.line([[sx,1.05,sz-.35],[lerp(sx,bx,.5)+jitter,lerp(1.05,3.9,.5)+taut+jitter*.5,lerp(sz,bz,.5)],[bx,4.0,bz]],.03,
          haunt?glow(c.lilac,.7):'#d9b27a',5);
        if(haunt){
          d.ring(sx,.09,sz,.78+(low?0:.08*Math.sin(t*12)),.06,glow('#b07cff',.95),'xz',24);
          d.ring(sx,1.05,sz-.35,.45,.04,glow(c.lilac,.9),'xy',18);
        }
        if(live&&!pulley.pulling&&away(state,0,[x,y],64))add('도르래',[sx,1.7,sz],c.gold,13);
      }
    });
    state.runes.forEach(r=>{
      const [x,,z]=W(r), active=r===state.rune;
      disc(d,r,.55,active?'#21323f':'#1f1d2b',.05);
      d.ring(x,.07,z,.58,.04,glow(active?(state.runeLit?c.gold:c.mint):'#3f4a5a',active?.9:.3),'xz',20);
      if(active){
        arc(d,[x,.1,z],.72,-Math.PI/2,-Math.PI/2+TAU*state.resonance,.05,glow(state.runeLit?c.gold:c.mint));
        if(state.runeLit)for(let k=0;k<4;k++){
          const a=k*TAU/4+(low?0:t*2);
          spark(d,[x+Math.cos(a)*.45,.5+(low?0:.15*Math.sin(t*4+k)),z+Math.sin(a)*.45],.07,c.gold);
        }
        if(live&&away(state,1,r,64))add(state.runeLit?'공명!':'공명 룬',[x,.85,z],state.runeLit?c.gold:c.mint,13);
      }
    });
    if(ghost.active){
      const hit=ghost.hitAt!=null?t-ghost.hitAt:9, flash=hit<.2, shake=hit<.3&&!low?Math.sin(hit*90)*.14*(1-hit/.3):0;
      const [gx0,,gz]=W([ghost.x,ghost.y]), gx=gx0+shake, rise=low?1:smooth((t-ghost.bornAt)/.5), s=.4+.6*rise;
      const y=1.1-.8*(1-rise)+(low?0:.12*Math.sin(t*5));
      const hue=flash?glow(c.cream,.98):ghost.near?glow('#d9b8ff',.85):glow('#cdb8ff',.55);
      d.ball(gx,y,gz,.36*s,.44*s,.32*s,hue,1);
      d.tube([gx,y-.3*s,gz],[gx+.15,y-.75*s,gz-.1],.3*s,.02,glow(flash?c.cream:'#9f86e0',.45),8);
      for(const side of [-1,1])d.ball(gx+side*.12*s,y+.06*s,gz+.29*s,.05,.07,.03,ghost.near?glow(c.rose,.9):c.ink,0);
      d.ring(gx,.06,gz,.45+(1-rise)*.6,.03+(1-rise)*.04,glow(c.lilac,.6+.3*(1-rise)),'xz',16);
      // One pip per remaining hit: three ENTER bolts banish the ghost.
      for(let k=0;k<ghost.maxHp;k++){
        const lit=k<ghost.hp, px=gx+(k-(ghost.maxHp-1)/2)*.32, pop=!low&&k===ghost.hp&&hit<.3?1-hit/.3:0;
        gem(d,[px,y+.78*s+.2*pop,gz+.1],lit?.11:.06+.05*pop,lit?glow(c.mint,.95):glow(c.rose,.3+.6*pop));
      }
      if(flash)burst(d,[gx,y,gz],1-hit/.2,{tint:c.mint,accent:c.cream,low,scale:.6});
      if(live)add('ENTER 연타!',[gx,y+1.35*s,gz],c.mint,13);
    }
    const bolt=ghost.bolt, boltAge=bolt?t-bolt.at:9;
    if(boltAge<.3){
      const f=boltAge/.3, [fx,,fz]=W(bolt.from), [gx,,gz]=W(ghost.active?[ghost.x,ghost.y]:bolt.to);
      const mid=[lerp(fx,gx,.5),1.65+(low?0:.12*Math.sin(t*40)),lerp(fz,gz,.5)];
      d.line([[fx,1.3,fz],mid,[gx,1.1,gz]],.07*(1-f)+.02,glow(c.mint),5);
      d.line([[fx,1.3,fz],mid,[gx,1.1,gz]],.025*(1-f)+.008,glow(c.cream),4);
      spark(d,[fx,1.3,fz],.12*(1-f)+.03,c.cream);
    }
    if(ghost.zapAt!=null&&t-ghost.zapAt<.6&&ghost.zapFrom){
      const f=(t-ghost.zapAt)/.6, [gx,,gz]=W([ghost.x,ghost.y]);
      burst(d,[gx,1.1,gz],1-f,{tint:c.lilac,accent:c.mint,heavy:true,low,scale:1.5});
      shards(d,[gx,1.1,gz],f,c.mint,8,1.4,.08);
    }
    if(ghost.bumpAt!=null&&t-ghost.bumpAt<.7)
      window.HellRunawayCart3D?.shockRing(scene,W([pulley.x,pulley.y],.12),(t-ghost.bumpAt)/.7,low,.8,c.lilac);
    if(live){
      const [r,w]=state.actors;
      if(Math.hypot(r.x-pulley.x,r.y-pulley.y)>46)guide(d,[[r.x,r.y],[pulley.x,pulley.y]],c.gold,low?0:t);
      if(Math.hypot(w.x-state.rune[0],w.y-state.rune[1])>48)guide(d,[[w.x,w.y],state.rune],c.mint,low?0:t);
    }
    const rope=pulley.pulling&&data.forms[0].id==='rope';
    return [poseFor(data,0,{motion:pulley.pulling?(rope?'whip':'charge'):state.actors[0].motion,held:pulley.pulling}),poseFor(data,1)];
  }

  // ───────────── 용암 증기 수문 ─────────────
  function sluiceScene(scene,data,live,add){
    const d=scene.ink, {state}=data, t=state.elapsed, low=reduced(), {band,bridge,pads,well}=state;
    const z0=W([0,band[0]])[2], z1=W([0,band[1]])[2], depth=z1-z0, mid=(z0+z1)/2;
    d.box(0,-.05,mid,14.6,.08,depth,glow('#ff5a1f',.9));
    for(let k=0;k<11;k++){
      const x=-6.6+((k*1.31+(low?0:t*.35))%13.2), z=z0+.2+((k*.37)%1)*(depth-.4);
      d.box(x,.0,z,.9,.04,.12,glow('#ffb347',.95),0,.3*k,0);
    }
    if(!low)for(let k=0;k<8;k++){
      const life=(t*.7+k*.37)%1, x=-6.2+k*1.75+Math.sin(k*3)*.4, z=z0+.3+((k*.53)%1)*(depth-.6);
      spark(d,[x,.05+life*.4,z],.12*(1-life),k%2?'#ffd06a':c.lava);
    }
    for(const z of [z0,z1])d.box(0,.06,z,14.6,.12,.14,'#3b2a2c');
    const back=W([0,170])[2];
    d.box(0,.03,(back+z0)/2,14.6,.05,z0-back,'#3c3540');
    const bolt=state.bolts[state.current];
    state.bolts.forEach(b=>{
      const [x,,z]=W([b.x,b.y]), cool=b.coolUntil>t, active=b===bolt&&!b.cut;
      d.box(x-.95,1.0,z-.5,.32,2.0,.4,c.slate);d.box(x+.95,1.0,z-.5,.32,2.0,.4,c.slate);
      d.box(x,2.05,z-.5,2.3,.25,.45,c.bevel);
      if(!b.cut){
        d.box(x,1.0,z-.55,1.6,1.7,.14,'#3a3036');
        const tint=cool?glow('#9be8ff',.8):glow('#ff4a2a',active?.95:.55);
        d.box(x,.95,z-.38,1.9,.26,.26,tint);
        for(const side of [-1,1])d.box(x+side*.7,.95,z-.33,.22,.42,.3,c.iron);
        if(!cool&&active)window.HellRunawayCart3D?.heatGlow(scene,[x,.98,z-.3],.55,t,low);
        if(cool){
          // The frost ring shrinks with the remaining cool time and flickers near the end.
          const left=unit((b.coolUntil-t)/Math.max(.01,b.coolUntil-b.cooledAt)), blink=left<.25&&!low?.5+.5*Math.sin(t*24):1;
          d.ring(x,.95,z-.2,.28+.62*left,.04,glow(c.ice,.95*blink),'xy',24);
          d.ring(x,.08,z+.1,.4+.7*left,.03,glow(c.ice,.6*blink),'xz',24);
        }
        if(b.hits>0)d.line([[x-.15,.8,z-.22],[x+.15,1.1,z-.22]],.03,glow(c.cream),4);
        const hit=b.hitAt!=null?t-b.hitAt:9;
        if(hit<.45){
          burst(d,[x,.95,z-.2],1-hit/.45,{tint:c.ice,accent:c.cream,low,scale:.9});
          shards(d,[x,.95,z-.2],hit/.45,c.ice,8,1.2,.08);
        }
        if(b.hotAt!=null&&t-b.hotAt<.4)burst(d,[x,.95,z-.2],1-(t-b.hotAt)/.4,{tint:c.lava,accent:c.amber,low,scale:.7});
      }else{
        const age=t-b.cutAt, drop=Math.min(.7,age*2);
        d.box(x-.55,.95-drop,z-.38,.8,.24,.24,'#5d7a88',0,0,.4*unit(age*2));
        d.box(x+.55,.95-drop,z-.38,.8,.24,.24,'#5d7a88',0,0,-.4*unit(age*2));
        d.box(x,.4,z-.5,1.5,.6,.1,glow('#7fd8ff',.6));
        if(age<1.2)burst(d,[x,.95,z-.2],1-age/1.2,{tint:c.ice,accent:c.cream,heavy:true,low,scale:1.3});
      }
    });
    if(!bolt.cut){
      const conduit=W(pads.conduit), [bx,,bz]=W([bolt.x,bolt.y]), cool=bolt.coolUntil>t;
      d.tube([conduit[0],0,conduit[2]],[conduit[0],.7,conduit[2]],.16,.36,c.iron,12);
      d.ring(conduit[0],.72,conduit[2],.36,.04,glow(cool?c.ice:c.mint,.7),'xz',16);
      const pipe=[[conduit[0],.5,conduit[2]],[conduit[0],.5,mid],[bx,.5,mid],[bx,.5,bz-.1],[bx,.82,bz-.2]];
      d.line(pipe,.07,cool?glow(c.ice,.7):'#5e5466',6);
      disc(d,pads.conduit,.5,'#1d3340',.04);
      d.ring(conduit[0],.07,conduit[2],.6,.04,glow(c.mint,.5+(low?0:.3*Math.sin(t*5))),'xz',20);
      const crossing=W(pads.crossing);
      d.ring(crossing[0],.07,crossing[2],.6,.04,glow(bridge.until>t?c.ice:c.mint,.8),'xz',20);
      if(live){
        if(away(state,1,pads.conduit,85))add('냉각관',[conduit[0],1.1,conduit[2]],c.mint,13);
        if(bridge.until<=t&&away(state,1,pads.crossing,85))add('건널목',[crossing[0],.6,crossing[2]],c.mint,13);
      }
    }
    const remaining=bridge.until-t;
    if(remaining>0){
      // Magma cracks creep in from both edges as the bridge timer runs out; the slabs sag in the last 2 seconds.
      const [x]=W([bridge.x,0]), melting=remaining<2, flick=melting&&!low?.5+.5*Math.sin(t*22):0;
      const rise=smooth((t-bridge.builtAt)/.35), worn=1-unit(remaining/Math.max(.01,bridge.until-bridge.builtAt));
      const sag=melting?.1*(1-remaining/2):0;
      for(let k=0;k<5;k++){
        const z=z0+(k+.5)*depth/5, top=.05+.1*rise-sag*(k%2?1.2:.8)+.09*rise;
        d.box(x,.05+.1*rise-sag*(k%2?1.2:.8),z,1.42,.18*rise,depth/5-.04,melting?glow('#5a2a2a',.2+.5*flick):'#2c2a3a');
        d.box(x+((k%2)-.5)*.3,top+.005,z,.5,.02,.06,glow(melting?c.lava:'#6fd6ff',.6));
        if(worn>.05)for(const side of [-1,1]){
          const reach=.68*worn, e=x+side*.71, j=(k%2?.06:-.06);
          d.line([[e,top+.01,z+j],[e-side*reach*.45,top+.01,z-j],[e-side*reach,top+.01,z+j*.5]],.022+.02*worn,glow(c.lava,.55+.4*worn),4);
        }
      }
      for(const side of [-1,1])d.line([[x+side*.72,.3-sag,z0],[x+side*.72,.3-sag,z1]],.03,glow(melting?c.lava:c.ice,.7),4);
      if(live&&melting)add('다리 녹는 중!',[x,.9,mid],c.rose,13);
    }else if(bridge.meltAt!=null&&bridge.meltX!=null&&t-bridge.meltAt<.9){
      const age=(t-bridge.meltAt)/.9, [x]=W([bridge.meltX,0]);
      for(let k=0;k<5;k++){
        const z=z0+(k+.5)*depth/5, sink=smooth(age*1.3-k*.06);
        if(sink<1)d.box(x+(k%2?.04:-.04)*sink,.15-.4*sink,z,1.42*(1-.3*sink),.18,depth/5-.04,glow('#6a2a1a',.4+.5*sink),0,0,(k%2?.25:-.25)*sink);
      }
      if(age<.8)window.HellRunawayCart3D?.steamBurst(scene,[x,.2,mid],age/.8,low,1);
    }
    const [wx,,wz]=W(well);
    d.tube([wx,0,wz],[wx,.45,wz],.62,.62,c.slate,16);
    d.tube([wx,.45,wz],[wx,.5,wz],.5,.5,glow('#5fc8ff',.75),16);
    d.ring(wx,.5,wz,.64,.06,c.bevel,'xz',18);
    if(data.forms[1].id!=='lantern'&&state.water<1&&live&&away(state,1,well,64))add('우물',[wx,1.05,wz],'#8fd8ff',13);
    const splash=state.splash, poured=splash?t-splash.at:9;
    if(splash&&!splash.frost&&splash.from&&poured<.45){
      // Water arcs out of the bucket onto the target before the steam bursts.
      const [fx,,fz]=W(splash.from), [px,,pz]=W(splash.point), head=poured/.45;
      for(let k=0;k<8;k++){
        const s=head-k*.06;
        if(s<=0||s>1)continue;
        spark(d,[lerp(fx,px,s),lerp(2.0,.25,s)+1.3*s*(1-s),lerp(fz,pz,s)],.11-.008*k,k%2?'#bfeeff':'#6fd6ff');
      }
    }
    if(splash&&poured<.9)
      window.HellRunawayCart3D?.steamBurst(scene,W(splash.point,.3),poured/.9,low,splash.kind==='waste'?.6:1.2);
    if(state.hop&&t-state.hop.at<.5)
      window.HellRunawayCart3D?.shockRing(scene,W(state.hop.to,.1),(t-state.hop.at)/.5,low,.6,c.ice);
    const w=state.actors[1];
    if(data.forms[1].id==='lantern'&&state.charge>0){
      const target=Math.hypot(w.x-pads.crossing[0],w.y-pads.crossing[1])<75?pads.crossing:pads.conduit;
      const [px,,pz]=W([w.x,w.y]), [tx,,tz]=W(target);
      d.line([[px,1.1,pz],[tx,.2,tz]],.05+.05*state.charge,glow(c.ice),5);
      d.ring(tx,.1,tz,.3+.5*state.charge,.05,glow(c.ice),'xz',20);
    }
    if(live){
      const s=state.actors[0], north=s.y<=band[0];
      const p1Path=north?[[s.x,s.y],[bolt.x,bolt.y+32]]:bridge.until>t?[[s.x,s.y],[bolt.x,pads.crossing[1]-8],[bolt.x,bolt.y+32]]:null;
      if(p1Path&&!bolt.cut)guide(d,p1Path,c.gold,low?0:t,.32);
      const empty=data.forms[1].id!=='lantern'&&state.water<1;
      const want=!north&&bridge.until<=t?pads.crossing:bolt.coolUntil<=t?pads.conduit:null;
      const goal=empty?well:want;
      if(goal&&Math.hypot(w.x-goal[0],w.y-goal[1])>40)guide(d,[[w.x,w.y],goal],c.mint,low?0:t);
    }
    if(data.forms[1].id!=='lantern'){
      const [px,,pz]=W([w.x,w.y]), slosh=low?0:Math.sin(t*9)*(w.moving?.07:.025), tilt=low?0:Math.cos(t*9)*(w.moving?.04:.015);
      d.ring(px,2.15,pz,.2,.04,glow(state.water?'#6fd6ff':'#4a4a5a',.9),'xz',14);
      if(state.water)d.ball(px+slosh,2.15+Math.abs(slosh)*.4,pz+tilt,.15,.12-Math.abs(slosh)*.3,.15,glow('#8fdcff',.85),0);
    }
    const s=state.actors[0], onBridge=s.y>band[0]&&s.y<band[1];
    return [poseFor(data,0,{y:onBridge?.26:.06}),poseFor(data,1)];
  }

  const scenes={barrelBlast:barrelScene,lanternLabyrinth:lanternScene,bellPulley:bellScene,steamSluice:sluiceScene};

  function draw(ctx,data){
    const {state,prompts=[],transform,upgrade,result,showPrompts=true,branchId}=data;
    const look=settings[branchId];
    if(!look||!window.Hell3D)return false;
    const t=state.elapsed, low=reduced();
    const {canvas,scene}=window.Hell3D.stage();
    const bounds=window.Hell3D.playfieldBounds(ctx), tall=unit(-bounds.top/67.5);
    // Damped two-axis kick plus a brief zoom punch on every score.
    const age=state.scoredAt!=null?t-state.scoredAt:9, kick=low||age>.7?0:Math.exp(-age*6.5);
    const sx=kick*.24*Math.sin(age*58), sy=kick*.17*Math.cos(age*43), punch=low||age>.7?0:1.5*Math.exp(-age*9);
    scene.begin(look.theme,{eye:[sx,12.8+sy,18.4],target:[sx*.5,.4+.25*tall+sy*.5,-.05-.8*tall],fov:32-punch},t);
    const focus=branchId==='bellPulley'?[0,2.2,-1.6]:branchId==='steamSluice'?[0,.4,-.2]:[0,1,-2.6];
    scene.lightCampaign(look.room,focus,.6+.6*unit(state.flash));
    const d=scene.ink;
    walls(d,look.accent);
    const playing=!transform&&!upgrade&&!result&&state.done==null;
    const labels=[], add=(text,point,tint,size=14,opts)=>labels.push({text,point,tint,size,...opts});
    const poses=scenes[branchId](scene,data,playing,add);
    if(playing)poses.forEach((pose,i)=>d.ring(pose.x,.1,pose.z,.42,.03,glow(roles[i]),'xz',18));
    heroes(scene,data,poses);
    if(playing&&data.tools){
      const targets=poses.map((pose,i)=>{
        const f=state.actors[i].facing||[0,-1], l=Math.hypot(f[0],f[1])||1;
        return [pose.x+f[0]/l*1.1,.8,pose.z+f[1]/l*1.1];
      });
      const tools=data.tools.map(tool=>({...tool,engaged:tool.engaged&&tool.input==='hold'}));
      window.HellToolEffects3D?.draw(scene,tools,poses,targets,t,{lowMotion:low,chamber:true});
    }
    if(state.done!=null&&state.scorePoint){
      const age=t-state.done;
      if(age<1.25)burst(d,W(state.scorePoint,1.2),1-age/1.25,{tint:c.gold,accent:c.mint,heavy:true,low,scale:2});
    }
    const fx=window.HellRunawayCart3D;
    if(playing)fx?.freezeAura(scene,[0,.13,0],3.4,data.timeFreeze,t,low);
    scene.end();
    window.Hell3D.present(ctx,canvas);
    const glowLights=[];
    if(branchId==='steamSluice')for(const x of [-5,0,5])glowLights.push([[x,.2,-.24],2.6,'#ff6a2a',.5]);
    if(branchId==='bellPulley'){
      glowLights.push([[0,bellY(state.bell.h)+.5,-1.58],1.8,state.bell.inZone?'#ffd28e':'#c698ec',.45+.4*unit(state.flash)]);
      if(state.ghost.near)glowLights.push([W([state.pulley.x,state.pulley.y],.8),1.4,'#b07cff',low?.5:.45+.2*Math.sin(t*12)]);
    }
    if(branchId==='barrelBlast'&&state.barrel.lit){
      const a=state.actors[0], hot=state.barrel.litUntil-t<=3;
      glowLights.push([W([a.x,a.y],1.1),1.1,hot?'#ff7d6b':'#ffb04a',.55]);
    }
    if(state.flash>0&&state.scorePoint)glowLights.push([W(state.scorePoint,1),2.6,'#ffd28e',unit(state.flash)]);
    window.HellDemoScenes?.chamberGlow(ctx,scene,glowLights);
    if(branchId==='lanternLabyrinth'&&fx)fx.darkVeil(ctx,lanternLights(scene,data,poses),playing?.82:.55);
    if(playing)fx?.timeFreezeOverlay(ctx,data.timeFreeze,t,low);
    if(!playing&&!(state.done!=null&&!result&&!transform&&!upgrade))return true;
    if(playing)notices(state,add,low);
    ctx.save();ctx.textBaseline='middle';ctx.textAlign='center';ctx.lineJoin='round';
    for(const {text,point,tint,size,pop,alpha=1} of labels){
      const p=scene.project(point);
      if(!p.visible||alpha<=0)continue;
      ctx.globalAlpha=alpha;
      if(pop){
        ctx.font=`italic 900 ${size}px "Malgun Gothic", sans-serif`;
        ctx.lineWidth=Math.max(3,size*.26);ctx.strokeStyle='#120c1ce6';ctx.strokeText(text,p.x,p.y);
        ctx.fillStyle=tint;ctx.fillText(text,p.x,p.y);
        continue;
      }
      ctx.font=`900 ${size}px "Malgun Gothic", sans-serif`;
      const width=ctx.measureText(text).width+14;
      ctx.beginPath();ctx.roundRect(p.x-width/2,p.y-size*.62,width,size*1.24,6);
      ctx.fillStyle='#101525ee';ctx.fill();ctx.fillStyle=tint;ctx.fillText(text,p.x,p.y);
    }
    ctx.restore();
    const hud=window.HellDemoMineForge3D, scenesHUD=window.HellDemoScenes;
    if(showPrompts&&playing){
      hud?.statusPill(ctx,data.mission?.rule??'',480,bounds.top+53,look.accent);
      hud?.actionBadges(ctx,scene,poses,prompts);
    }
    scenesHUD?.chamberHUD(ctx,{complete:state.complete,needed:state.needed??3,flash:state.flash>0},showPrompts&&playing?prompts:[],look.accent);
    return true;
  }

  // ───────────── 3초 브리핑 미리보기 ─────────────
  function drawDemo(scene,branchId,forms,t,low){
    const look=settings[branchId]??settings.barrelBlast, d=scene.ink;
    const list=(forms??[]).map(formOf);
    const fallback=window.HellBranchGames?.get?.(branchId)?.forms??['sword','wand'];
    const pair=[0,1].map(i=>list[i]??{id:fallback[i]});
    scene.begin('transparent',{eye:[0,2.7,5.7],target:[0,.85,-.2],fov:34},t);
    scene.lightCampaign(look.room);
    d.box(0,-.1,0,12,.2,9,'#2c2638');
    const hit=clamp((t-1.8)/.5);
    const poses=[{x:-1.5,z:.5},{x:1.5,z:.5}];
    const tool=[{engaged:false,progress:0,fired:0},{engaged:false,progress:0,fired:0}];
    if(branchId==='barrelBlast'){
      d.box(0,.9,-1.6,2.2,1.8,.2,hit>0&&hit<1?glow(c.gold,.9-.6*hit):hit>=1?'#3a2f28':glow('#d9a650',.4));
      d.box(-1.3,1,-1.6,.3,2,.4,c.slate);d.box(1.3,1,-1.6,.3,2,.4,c.slate);
      // 2P ignites the barrel, 1P charges while 2P raises the mirror, then the barrel banks into the gate.
      const [mx,mz]=[1.3,.1], raise=clamp((t-.45)/.35), ignite=t<.45, charge=clamp((t-.45)/.45);
      if(raise>0)d.box(mx,.7*raise,mz,.9,1.3*raise,.1,glow('#bdf9ff',.7),0,-.75,0);
      const roll=clamp((t-.9)/.9), leg=roll<.5?roll*2:1, back=roll<.5?0:(roll-.5)*2;
      poses[0]=roll<.5?{x:lerp(-1.4,mx,leg),z:lerp(1.2,mz,leg)}:{x:lerp(mx,0,back),z:lerp(mz,-1.3,back)};
      const slide=smooth((t-.45)/.3);
      poses[1]={x:lerp(-.3,2.1,slide),z:lerp(1.5,.9,slide)};
      if(ignite){
        const f=t/.45;
        d.line([[poses[1].x,1.3,poses[1].z],[-.85,1.75,1.35],[-1.4,1.25,1.2]],.035+.03*Math.sin(f*Math.PI),glow('#8fd8ff'),5);
        burst(d,[-1.4,1.25,1.2],1-f,{tint:c.amber,accent:'#8fd8ff',low,scale:.6});
      }
      if(t<.9){
        const shake=low?0:Math.sin(t*53)*.03*charge;
        poses[0].x+=shake;
        for(let k2=0;k2<5;k2++)spark(d,[-1.4+Math.cos(k2*2+t*6)*.2,1.25+((t*2+k2/5)%1)*.5,1.2],.05,k2%2?'#8fd8ff':c.amber);
        if(charge>0){
          d.ring(-1.4,.06,1.2,.45+.35*charge,.04,glow(charge>=.85?c.cream:c.gold),'xz',22);
          arc(d,[-1.4,1.55,1.2],.3,-Math.PI/2+TAU*.85,-Math.PI/2+TAU,.06,glow(c.gold,.9),'xy');
          arc(d,[-1.4,1.55,1.2],.3,-Math.PI/2,-Math.PI/2+TAU*charge,.04,glow(c.amber),'xy');
        }
      }
      if(raise>=1&&hit<=0)d.line([[mx,.9,mz],[0,1,-1.5]],.05,glow(c.gold,.85),5);
      if(hit>0&&hit<1)burst(d,[0,1,-1.4],1-hit,{tint:c.gold,accent:c.amber,heavy:true,low,scale:1.3,plane:'xy'});
      tool[0]={engaged:!ignite&&t<.9,progress:charge,fired:0};
      tool[1]={engaged:!ignite&&t<.9,progress:1,fired:ignite?1-t/.45:0};
    }else if(branchId==='lanternLabyrinth'){
      d.box(0,-.08,0,12,.2,9,'#16141f');
      const sweep=lerp(.9,0,smooth(t/1.3)), from=[1.6,1.1,.8], to=[Math.sin(sweep)*2.2,.1,-1.2];
      window.HellToolEffects3D?.lanternCone?.(d,from,to,{time:t,low,strength:1,width:1});
      const lit=sweep<.25, shards=hit>0;
      if(!shards)d.mesh([[0,1.55,-1.2],[.28,1.05,-1.2],[0,1.05,-.92],[-.28,1.05,-1.2],[0,1.05,-1.48],[0,.55,-1.2]],
        [[0,1,2],[0,2,3],[0,3,4],[0,4,1],[5,2,1],[5,3,2],[5,4,3],[5,1,4]],lit?glow(c.gold,.95):glow('#4d3a6e',.3));
      else burst(d,[0,1.05,-1.2],1-hit,{tint:c.gold,accent:c.cream,heavy:true,low,scale:1.2});
      d.mesh([[-1.6,1.4,-1.3],[-1.4,1.0,-1.3],[-1.6,1.0,-1.1],[-1.8,1.0,-1.3],[-1.6,.6,-1.3]],[[0,1,2],[0,2,3],[4,2,1],[4,3,2]],
        glow('#6b4f98',lit?.2:.5));
      poses[0]={x:lerp(-1.6,-.55,smooth((t-.9)/.8)),z:lerp(1.0,-.6,smooth((t-.9)/.8))};
      poses[1]={x:1.6,z:.8};
      tool[1]={engaged:true,progress:1,fired:0};
      tool[0]={engaged:false,progress:0,fired:t>1.7&&t<2.3?1-(t-1.7)/.6:0};
    }else if(branchId==='bellPulley'){
      const h=smooth(t/1.2)*.7, y=bellY(h)*.55;
      d.box(-1,1.6,-1.2,.16,3.2,.2,c.oak);d.box(1,1.6,-1.2,.16,3.2,.2,c.oak);d.box(0,3.2,-1.2,2.3,.18,.25,'#5d4232');
      const shell=hit>0&&hit<1?glow(c.gold,.8):'#b88d4f';
      d.line([[0,3.1,-1.2],[0,y+.9,-1.2]],.03,'#d9b27a',5);
      d.tube([0,y+.9,-1.2],[0,y+.15,-1.2],.3,.62,shell,16);
      d.ring(0,y+.12,-1.2,.66,.04,c.brass,'xz',20);
      d.box(1.25,1.35,-1.1,.1,.6,.06,glow(c.gold,h>.5?.95:.4));
      d.line([[-1.6,.9,.6],[-.8,2.6,-.4],[0,3.1,-1.2]],.03,'#d9b27a',5);
      d.ring(1.7,.06,.7,.45,.04,glow(h>.5?c.gold:c.mint),'xz',18);
      if(hit>0&&hit<1){
        for(let k2=0;k2<3;k2++)d.ring(0,y+.4,-1.2,.7+hit*2.4-k2*.3,.05*(1-hit),glow(k2%2?c.mint:c.gold),'xz',28);
        d.line([[1.7,1.0,.7],[0,y+.5,-1.2]],.05*(1-hit),glow(c.mint),5);
      }
      poses[0]={x:-1.6,z:.6};poses[1]={x:1.7,z:.7};
      tool[0]={engaged:t<1.8,progress:h,fired:0};
      tool[1]={engaged:false,progress:0,fired:hit>0&&hit<1?1-hit:0};
    }else{
      d.box(0,-.02,-.35,12,.06,1.1,glow('#ff5a1f',.9));
      for(let k2=0;k2<6;k2++)d.box(-5+((k2*1.9+(low?0:t*.4))%10),.02,-.35+((k2*.37)%1-.5)*.8,.7,.03,.1,glow('#ffb347',.95));
      const built=clamp((t-.5)/.3);
      if(built>0)d.box(0,.08*built,-.35,1.1,.16*built,1.1,'#2c2638');
      if(t>.4&&t<1.3)window.HellRunawayCart3D?.steamBurst(scene,[0,.3,-.35],(t-.4)/.9,low,1);
      const cool=t>1.4;
      if(hit<1){
        d.box(0,.9,-1.6,1.6,.24,.24,cool?glow('#9be8ff',.8):glow('#ff4a2a',.95));
      }else{
        d.box(-.5,.6,-1.6,.7,.2,.2,'#5d7a88',0,0,.4);d.box(.5,.6,-1.6,.7,.2,.2,'#5d7a88',0,0,-.4);
      }
      d.box(-.9,.9,-1.75,.25,1.8,.3,c.slate);d.box(.9,.9,-1.75,.25,1.8,.3,c.slate);
      if(hit>0&&hit<1)burst(d,[0,.9,-1.4],1-hit,{tint:c.ice,accent:c.cream,heavy:true,low,scale:1});
      const walk=smooth((t-.8)/.9);
      poses[0]={x:lerp(-.6,0,walk),z:lerp(1.1,-.95,walk)};
      poses[1]={x:1.6,z:.9};
      tool[1]={engaged:pair[1].id==='lantern'&&t<1.4,progress:1,fired:pair[1].id!=='lantern'&&t>.3&&t<.8?1:0};
      tool[0]={engaged:false,progress:0,fired:t>1.7&&t<2.3?1-(t-1.7)/.6:0};
    }
    const heroes=pair.map((form,i)=>{
      const p=poses[i], strike=i===0?clamp((t-1.6)/.5):clamp((t-.2)/.6);
      const pose={player:i,x:p.x,z:p.z,y:p.y??(branchId==='steamSluice'&&i===0&&p.z<.3&&p.z>-1?.16:0),size:1.28,time:t,lowMotion:low,
        facing:[i===0?-p.x*.3:-1,-1],held:tool[i].engaged,parts:window.HellBodyParts?.activeState.get().parts[i]};
      if(strike>0&&strike<1)Object.assign(pose,{motion:form.id==='barrel'?'roll':'strike',actionPhase:strike});
      if(form.id==='barrel'&&branchId==='barrelBlast'&&t>.9&&t<1.9)Object.assign(pose,{motion:'roll',action:1});
      if(branchId==='barrelBlast'&&i===0&&t>.45&&t<.9)Object.assign(pose,{motion:'charge',action:.62});
      if(branchId==='barrelBlast'&&i===1&&t<.45)Object.assign(pose,{motion:'cast'});
      window.HellDemoModels3D.hero(scene,form,pose);
      return pose;
    });
    const targets=heroes.map(p=>[p.x*.4,.9,-1.2]);
    window.HellToolEffects3D?.draw(scene,pair.map((form,i)=>({id:form.id,input:window.HellFormTools?.inputFor?.(form)??'tap',...tool[i]})),
      heroes,targets,t,{chamber:true,lowMotion:low});
    scene.end();
  }

  // ───────────── 마녀 결계 쐐기판 ─────────────
  // The witch maps a branch arena's walkable span (165..795 × 180..455 px) onto its wedge floor (x ±3.76, z 4.29..6.39);
  // this frame scales a whole room scene onto that same floor so props line up with the heroes.
  const wedgeFloor=.40;
  const wedgeFrame=Object.freeze({x:0,y:wedgeFloor+.01,z:4.29+(315-180)*2.10/275,sx:50*654/87/630,sy:.5,sz:50*2.10/275});
  const toWedge=([x,y,z])=>[x*wedgeFrame.sx,wedgeFrame.y+y*wedgeFrame.sy,wedgeFrame.z+z*wedgeFrame.sz];
  const focusPoint={
    barrelBlast:s=>{const g=s.gates[s.lane.gate];return W([g.x,g.y],1);},
    lanternLabyrinth:s=>{const core=s.cores.find(k=>k.real&&k.vanished==null)??s.cores[0];return W([core.x,core.y],1);},
    bellPulley:s=>W([s.bell.x,s.bell.y],bellY(s.bell.h)+.5),
    steamSluice:s=>{const b=s.bolts[s.current];return W([b.x,b.y],.95);},
  };
  function drawSector(scene,branchId,data,active,time,add=()=>{}){
    const room=scenes[branchId], live=!!active&&!data.cleared&&data.state.done==null;
    scene.ink.group(wedgeFrame,()=>{
      room(scene,data,live,add);
      if(live)notices(data.state,add,reduced());
    });
    return toWedge(focusPoint[branchId](data.state));
  }
  // Screen-space light pools for the labyrinth veil, for a sector turned by `angle` on the witch's rotor.
  function sectorLights(scene,data,angle){
    let lights=[];
    scene.ink.group({ry:angle},()=>scene.ink.group(wedgeFrame,()=>{
      const a=data.state.actors[0], [x,,z]=W([a.x,a.y]);
      lights=lanternLights(scene,data,[{x,z}],p=>scene.ink.point(p));
    }));
    return lights;
  }

  window.HellBranchGames3D=Object.freeze({draw,drawDemo,drawSector,sectorLights});
})();
