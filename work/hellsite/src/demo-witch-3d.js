(() => {
  'use strict';

  const tau = 2*Math.PI, angleStep = tau/3;
  const inner = 2.06, rim = 7.43, floor = .40;
  const gold = '#ffd396', amber = '#ffab7d', mint = '#8bfadc', pink = '#ff8fbe', cream = '#fff2de', violet = '#cb96ff';
  const basalt = '#231b34', brass = '#bb8a69', darkBrass = '#664551', lilac = '#917aad';
  const rooms = [
    {name:'광산',accent:'#a9a7ff',deep:'#372f56',top:'#5b507b',edge:'#7364a0',inlay:['#514971','#625680'],forms:['pickaxe','cart','lantern','crystal','rope']},
    {name:'대장간',accent:'#ffab72',deep:'#57343f',top:'#765262',edge:'#a86a57',inlay:['#6d4b5d','#815b68'],forms:['hammer','anvil','bellows','tongs','bucket']},
    {name:'지하 감옥',accent:'#8cd7e7',deep:'#2c4055',top:'#425570',edge:'#59748b',inlay:['#394862','#4e627b'],forms:['key','shield','torch','chain','barrel']}
  ];
  const playerColors = [gold,mint];
  const stone = ['#343048','#3c314c','#4e3b5c'];
  const clamp = (number,min=0,max=1)=>Math.max(min,Math.min(max,number));
  const smooth = value => value*value*(3-2*value);
  const interpolate = (a,b,mix) => a+(b-a)*mix;
  const blend = (from,to,mix)=>from.map((number,index)=>interpolate(number,to[index],mix));
  const glow = (color,emissive=.86)=>({color,emissive});
  const polar = (r,y,a)=>[r*Math.sin(a),y,r*Math.cos(a)];
  const orient = ([x,y,z],angle)=>[x*Math.cos(angle)+z*Math.sin(angle),y,z*Math.cos(angle)-x*Math.sin(angle)];
  const disk = (scene,x,y,z,r0,r1,h,c,n=16)=>scene.ink.tube([x,y,z],[x,y+h,z],r0,r1,c,n);

  function section(scene,r0,r1,bottom,top,start,end,material,side=material,detail=16) {
    const points=[],faces=[],flanks=[];
    for(let i=0;i<=detail;i++){
      const angle=interpolate(start,end,i/detail);
      points.push(polar(r0,top,angle),polar(r1,top,angle),polar(r0,bottom,angle),polar(r1,bottom,angle));
      if(i===0)continue;
      const a=(i-1)*4,b=i*4;
      faces.push([a,b,b+1,a+1]);
      flanks.push([a+1,b+1,b+3,a+3],[a+2,b+2,b,a]);
    }
    flanks.push([0,1,3,2],[detail*4,detail*4+2,detail*4+3,detail*4+1]);
    scene.ink.mesh(points,faces,material);
    if(top!==bottom)scene.ink.mesh(points,flanks,side);
  }

  function spark(scene,x,y,z,size,tint) {
    scene.ink.tube([x,y-size*.65,z],[x,y,z],0,size*.37,glow(tint),4);
    scene.ink.tube([x,y,z],[x+.027*size,y+size*.7,z],size*.37,0,glow(tint),4);
  }

  function beam(scene,from,to,color,time,thickness=.055) {
    const middle=blend(from,to,.52);
    middle[1]+=.13+Math.sin(time*19)*.075;
    scene.ink.tube(from,middle,thickness*.72,thickness,glow(color),6);
    scene.ink.tube(middle,to,thickness,thickness*.68,glow(color),6);
    scene.line([from[0],from[1]+.02,from[2]+.025],[to[0],to[1]+.02,to[2]+.025],thickness*.29,glow(cream));
  }

  function emblem(scene,x,y,z,id,color,size=.24) {
    const m=glow(color,.7);
    const line=(a,b)=>scene.line([x+a[0]*size,y+a[1]*size,z],[x+b[0]*size,y+b[1]*size,z],size*.092,m);
    if(id===0){
      line([0,1],[.70,0]);line([.7,0],[0,-1.12]);line([0,-1.12],[-.7,0]);line([-.7,0],[0,1]);line([0,1],[0,-1.12]);
    }else if(id===1){
      line([0,1],[-.69,.04]);line([-.69,.04],[-.34,-.73]);line([-.34,-.73],[.43,-.73]);line([.43,-.73],[.75,.04]);line([.75,.04],[0,1]);line([-.34,-.73],[.14,.30]);
    }else{
      line([-1,.64],[1,.64]);line([-1,-.74],[1,-.74]);
      for(const dx of [-.56,0,.56])line([dx,-.74],[dx,.66]);
    }
  }

  function backdrop(scene) {
    scene.box(0,-1.53,-1,48,.25,49,'#2b2039');
    for(let i=0;i<3;i++)scene.ring(0,-1.38,0,9.18+i*.52,.021,['#534362','#483754','#3d304e'][i],'xz',64);
    for(const side of [-1,1]){
      for(let i=0;i<4;i++){
        const z=-12.7+i*4, x=side*(11.1+(i%2)*.82);
        disk(scene,x,-1.34,z,.65,.55,.30,stone[0],8);
        disk(scene,x,-1.04,z,.39,.34,7.7,stone[1],8);
        disk(scene,x,6.66,z,.58,.42,.32,stone[0],8);
        scene.box(x-side*.20,2.90,z,.21,7.6,.38,'#4a3654');
        disk(scene,x-side*.66,.40,z,.23,.33,.24,darkBrass,8);
        spark(scene,x-side*.66,.99,z,.65,i%2?gold:violet);
      }
      for(let i=0;i<4;i++){
        const x=side*(1.55+i*2.80),z=-10.95,baseY=.10,height=6.7-i*.11;
        scene.box(x-1.16,height*.43,z,.29,height*.88,.43,'#45324f');
        scene.box(x+1.16,height*.43,z,.29,height*.88,.43,'#45324f');
        for(let j=0;j<9;j++){
          const a=j*Math.PI/8;
          const nx=x+Math.cos(a)*1.15,ny=baseY+height*.84+Math.sin(a)*1.61;
          scene.box(nx,ny,z,.41,.48,.43,'#493753',0,0,-a);
        }
        scene.box(x,height*.44,z-.19,2.05,height*.82,.09,i%2?'#393057':'#342744');
        scene.box(x,height*.44,z-.095,.036,height*.82,.035,'#6e5881');
        for(const dx of [-.47,.47])scene.box(x+dx,height*.49,z-.085,.12,height*.54,.024,i%2?'#594d82':'#59426f');
      }
    }
  }

  function base(scene) {
    disk(scene,0,-1.31,0,6.90,7.26,.35,'#211a31',54);
    disk(scene,0,-.96,0,7.76,7.76,.44,'#3f2d4d',60);
    disk(scene,0,-.54,0,7.82,7.79,.17,darkBrass,60);
    disk(scene,0,-.38,0,7.69,7.69,.43,'#3c2948',60);
    scene.ring(0,-.38,0,7.74,.028,brass,'xz',64);
    scene.ring(0,.052,0,7.71,.037,brass,'xz',64);
    scene.ring(0,-.78,0,7.75,.027,glow('#986eb1',.35),'xz',64);
    disk(scene,0,.048,0,2.23,2.05,.26,'#241a33',36);
    scene.ring(0,.28,0,2.19,.039,brass,'xz',36);
    scene.ring(0,.286,0,1.94,.027,glow(violet,.55),'xz',32);
    disk(scene,0,.23,0,1.42,1.60,.31,'#604368',24);
    disk(scene,0,.54,0,1.57,1.49,.15,brass,24);
    disk(scene,0,.68,0,1.48,1.40,.12,'#40304f',24);
    scene.ring(0,.81,0,1.22,.028,glow(violet,.74),'xz',28);
  }

  function buildEnvironment(ink) {
    const scene={ink,box:(...args)=>ink.box(...args),ring:(...args)=>ink.ring(...args)};
    backdrop(scene);
    base(scene);
  }

  function machinery(scene,time,rotation) {
    for(let i=0;i<48;i++){
      const theta=i*tau/48-rotation*angleStep;
      const [x,,z]=polar(7.77,0,theta);
      scene.box(x,-.64,z,i%4===0?.20:.089,i%4===0?.26:.13,.075,i%4===0?brass:'#7e5881',0,theta);
    }
    for(let i=0;i<6;i++){
      const [x,y,z]=polar(1.84,.34,i*tau/6+time*.21);
      spark(scene,x,y,z,.14+.023*(i%2),i%2?gold:violet);
    }
  }

  function wedge(scene,data,active,incoming,time) {
    const room=rooms[data.stage],angle=angleStep*.5-.041;
    const trim=data.cleared?gold:active||incoming?room.accent:room.edge;
    section(scene,inner,rim,.055,floor,-angle,angle,room.top,room.deep);
    const span=angle-.075;
    for(let row=0;row<4;row++){
      const r=2.39+row*1.19, width=2*span/(row+4);
      for(let column=0;column<row+4;column++){
        const a=-span+column*width;
        const pigment=room.inlay[(row+column)%2];
        section(scene,r,r+1.13,floor+.003,floor+.003,a+.014,a+width-.014,pigment,undefined,5);
      }
    }
    for(let i=-5;i<=5;i++){
      const a=i*.177,[x,,z]=polar(rim-.43,0,a);
      scene.box(x,floor+.031,z,.094,.018,.094,i%2?brass:room.edge,0,a+Math.PI/4);
    }
    section(scene,inner,inner+.12,floor+.004,floor+.028,-angle,angle,brass);
    section(scene,rim-.14,rim+.027,floor-.015,floor+.069,-angle,angle,active||incoming?glow(trim,.63):brass);
    section(scene,rim+.004,rim+.025,.21,.27,-angle,angle,data.cleared?glow(gold,.49):room.edge);
    for(const side of [-1,1]){
      const a=side*(angle-.023);
      scene.ink.tube(polar(inner+.16,floor+.035,a),polar(rim-.16,floor+.035,a),.029,.046,active||incoming?glow(trim,.52):darkBrass,4);
      const [x,,z]=polar(rim-.21,floor,a);
      disk(scene,x,floor,z,.26,.16,.155,darkBrass,6);
      spark(scene,x,floor+.26,z,.16,trim);
    }
    for(let i=-3;i<=3;i++){
      if(i===0)continue;
      const a=i*.216;
      const [x,,z]=polar(7.30,0,a);
      scene.box(x,.169,z,.47,.165,.20,data.cleared?glow(gold,.45):darkBrass,0,a);
      scene.box(x,.172,z+.083,.12,.065,.12,active||incoming?glow(trim,.59):room.edge,0,a);
    }
    scene.box(0,.209,7.34,1.37,.48,.236,darkBrass);
    scene.box(0,.212,7.476,1.19,.38,.036,basalt);
    emblem(scene,0,.207,7.509,data.stage,trim,.141);
    for(let i=-1;i<=1;i++)if(i)scene.box(i*.411,.212,7.503,.043,.04,.03,glow(trim,.55));
    if(data.cleared){
      section(scene,6.94,7.14,floor+.013,floor+.013,-.86,.86,glow(gold,.47),undefined,14);
      for(const side of [-1,1]){
        const a=side*.67,[x,,z]=polar(6.92,0,a);
        disk(scene,x,floor,z,.26,.21,.17,darkBrass,6);
        scene.ring(x,floor+.27,z,.205,.043,glow(gold,.55),'xy',12);
        scene.box(x,floor+.14,z,.27,.23,.13,'#c09170');
      }
    }
    if(incoming){
      const wave=4.1+2.6*(.5-.5*Math.cos(Math.PI*2*time));
      section(scene,wave-.06,wave,floor+.016,floor+.016,-angle,angle,glow(trim,.71),undefined,16);
    }
  }

  function marker(scene,x,z,r,tint,active,time,y=floor+.02) {
    disk(scene,x,y,z,r,r*.97,.078,'#302538',10);
    scene.ring(x,y+.087,z,r*.87,active?.023:.013,active?glow(tint):darkBrass,'xz',12);
    if(active) {
      scene.ring(x,y+.089,z,r*.70,.014,glow(tint,.46),'xz',12);
      spark(scene,x,y+.14+Math.sin(time*5)*.034,z,r*.206,tint);
    }
  }

  function meter(scene,x,y,z,value,tint) {
    for(let i=0;i<5;i++)scene.box(x+(i-2)*.141,y,z,.102,.051,.087,i<value*5?glow(tint):darkBrass);
  }

  function crystal(scene,x,z,y,size,tint,time=0) {
    const c=[x,y,z],tip=[x+.09*size,y+size,z-.06*size];
    scene.ink.tube(c,[x,y+size*.28,z],size*.09,size*.32,tint,6);
    scene.ink.tube([x,y+size*.28,z],tip,size*.32,0,tint,6);
    if(time)spark(scene,tip[0],tip[1]+.21+.048*Math.sin(time*4),tip[2],.11,violet);
  }

  const tracks=[4.10,4.96,5.82];
  const cartX=-1.30;
  const hazardAsset={rock:'runaway_boulder',monster:'runaway_monster',ward:'runaway_ward',skeleton:'runaway_skeleton'};

  function tunnel(scene,x,y,z) {
    scene.box(x,y+.32,z,.79,.64,.31,'#292239');
    scene.box(x,y+.34,z+.17,.54,.58,.05,'#181827');
    for(let j=0;j<7;j++){
      const a=j*Math.PI/6;
      scene.box(x+Math.cos(a)*.41,y+.56+Math.sin(a)*.36,z,.23,.25,.32,'#675776',0,0,-a);
    }
  }

  function recentEvent(state,type,maxAge,tail=0) {
    const events=state.events??[];
    for(let index=events.length-1;index>=0;index--){
      const event=events[index],age=(state.elapsed??0)-event.at+tail;
      if(age>maxAge)break;
      if(age>=0&&event.type===type)return {...event,age};
    }
    return null;
  }

  function cartPose(state,motion=null) {
    const lane=clamp(Number(state.lane)||0,0,2);
    const low=motion?.lowMotion, tail=motion?.tail??0, running=!!motion;
    const speed=clamp((state.speed??0)/(state.maxSpeed||10));
    const decay=running?1-clamp(tail/.39):0;
    const turn=clamp(state.turn??0,-1,1)*decay;
    const shift=running?recentEvent(state,'switch',.46,tail):null;
    const lift=(state.laneHop??(shift?Math.sin(Math.PI*clamp(shift.age/.35)):0))*decay;
    const landing=(state.landing??(shift?Math.max(0,1-Math.abs(shift.age-.36)/.09):0))*decay;
    const braking=clamp(state.braking??((state.controls?.[0]?.y??0)>.20?1:0))*decay;
    const rumble=running&&!low?Math.sin((state.distance??0)*8.4)*speed*speed*.028:0;
    const knock=running&&!low?Math.sin((state.elapsed??0)*39)*(state.hit??0)*decay*.060:0;
    const jump=(state.jump??0)*decay;
    const bank=turn*(low?.11:.24)+(shift&&!low?Math.sign(turn||shift.direction||0)*lift*.055:0);
    return {
      x:cartX-.085*braking+knock,y:floor+.106+jump*.50+lift*(low?.10:.28)+rumble,
      z:interpolate(tracks[0],tracks[2],lane/2),roll:bank-jump*.11,
      yaw:Math.PI*.50+turn*(low?.025:.091),speed,drive:clamp(state.drive??0),braking,turn,landing,lift,jump
    };
  }

  function riderPose(cart,player) {
    const deck=.37, lateral=player?-.10:.10, length=player?.31:-.31;
    const displaced=lateral*Math.cos(cart.roll)-deck*Math.sin(cart.roll);
    return {
      x:cart.x+Math.cos(cart.yaw)*displaced+Math.sin(cart.yaw)*length,
      y:cart.y+lateral*Math.sin(cart.roll)+deck*Math.cos(cart.roll),
      z:cart.z-Math.sin(cart.yaw)*displaced+Math.cos(cart.yaw)*length,
      rz:cart.roll*.73
    };
  }

  function railWake(scene,pose,state,motion,time){
    if(!motion)return;
    const fade=1-clamp(motion.tail/.40), low=motion.lowMotion;
    if(fade<=0||pose.speed<.08)return;
    const speed=pose.speed,turn=Math.abs(pose.turn),skid=Math.max(pose.braking,pose.landing*.88,turn*.54);
    const contact=1-clamp(pose.lift*.88+pose.jump*.94);
    const skidColor=pose.braking>.35?'#ffb488':pose.landing>.35?cream:'#c1a9ff';
    for(const side of [-1,1]){
      const wheelZ=pose.z+side*.48;
      if(!low&&(speed>.48||pose.drive>.24)){
        for(let i=0;i<4;i++){
          const phase=(((state.distance??0)*.31+i*.27)%1), trailing=phase*(.90+speed*.49);
          const x=pose.x-.59-trailing,z=wheelZ+side*trailing*.13,y=floor+.15+(i%2)*.07;
          scene.line([x,y,z],[x-.25-speed*.32,y+.015,z+side*.046],.009+.010*speed*fade,glow(side===1?gold:violet,.24+.43*speed*fade));
          if(contact>.52&&i<3){
            const puff=(.031+.079*speed)*(1-phase*.66)*fade;
            scene.ball(x+.13,floor+.16+phase*.16,z,puff*1.41,puff*.69,puff,glow('#9d7c99',.22),0);
          }
        }
      }
      if(skid*contact<.13)continue;
      const count=low?2:6;
      for(let i=0;i<count;i++){
        const life=(time*(2.18+speed*2.6)+i*.197)%1;
        const x=pose.x-.40-life*(.30+skid*.53);
        const y=floor+.164+Math.sin(life*Math.PI)*(.07+.16*skid);
        const z=wheelZ+side*life*(.092+.19*turn);
        const size=fade*contact*(.046+.075*skid)*(1-life*.69);
        scene.ink.line([[x,y,z],[x-.11-life*.20,y-.035,z+side*.041]],size*.27,glow(i%3?skidColor:gold,.66+.27*skid),4);
        if(!low&&i%2===0)spark(scene,x,y,z,size,skidColor);
      }
      if(!low&&pose.braking>.28){
        const end=pose.x-.56;
        scene.line([end-.25-.45*pose.braking,floor+.106,wheelZ],[end,floor+.112,wheelZ-side*.042],.021+pose.braking*.013,glow(amber,.61),4);
      }
    }
  }

  function bladeSweep(scene,pose,state,motion){
    const swing=state.combat?.[0];
    const tail=motion.tail, low=motion.lowMotion;
    const fallback=clamp(state.attack?.[0]??0);
    if(!swing&&!fallback)return;
    const age=(swing?.age??(1-fallback)*.29)+tail;
    const duration=swing?.duration??.32;
    const time=clamp(age/duration), fade=1-time;
    if(fade<=0)return;
    const from=riderPose(pose,0);
    const origin=[from.x+.18,from.y+.48,from.z];
    if(swing?.phase==='windup'&&tail===0){
      const x=origin[0]-.13,y=origin[1]+time*.14,z=origin[2]-.13;
      spark(scene,x,y,z,.075+time*.16,gold);
      return;
    }
    const sweep=smooth(clamp((time-.16)/.84));
    const leading=interpolate(-1.12,1.06,sweep);
    const extent=low?1.55:1.12+(1-fade)*.59;
    const radius=.72+(swing?.connected?.18:.06)+sweep*.15;
    const vertices=[],faces=[],rim=[];
    for(let i=0;i<=8;i++){
      const fraction=i/8, angle=leading-(1-fraction)*extent;
      const bevel=Math.sin(Math.PI*fraction)*.14*fade;
      const x=origin[0]+Math.cos(angle)*radius, z=origin[2]+Math.sin(angle)*radius;
      const y=origin[1]+Math.sin(angle)*.22+.04;
      vertices.push([x,y,z],[x-Math.cos(angle)*bevel,y-.052*fade,z-Math.sin(angle)*bevel]);
      rim.push([x,y+.012,z]);
      if(i>0){
        const n=i*2;
        faces.push([n-2,n,n+1,n-1]);
      }
    }
    scene.ink.mesh(vertices,faces,glow('#df935e',.62+.30*fade));
    scene.ink.line(rim,.020+.023*fade,glow(gold,.71+.20*fade),5);
    if(swing?.connected&&swing.phase==='strike'&&fade>.14){
      const lane=clamp(swing.targetLane??state.lane,0,2);
      const reach=Number.isFinite(swing.targetAt)?swing.targetAt-(state.distance??0):swing.ahead??0;
      const x=pose.x+reach*.18,z=interpolate(tracks[0],tracks[2],lane/2);
      if(Math.abs(x-origin[0])<1.35)spark(scene,x,floor+.72,z,.13+.19*fade,gold);
    }
  }

  function wandProjectile(scene,pose,state,motion){
    const bullet=state.combat?.[1], tail=motion.tail, low=motion.lowMotion;
    const fallback=clamp(state.attack?.[1]??0);
    if(!bullet&&!fallback)return;
    const fromPose=riderPose(pose,1);
    const origin=[fromPose.x+.16,fromPose.y+.57,fromPose.z];
    const alpha=1-clamp(tail/.27);
    if(alpha<=0)return;
    const travel=clamp(bullet?.travel??1-fallback);
    const lane=clamp(bullet?.lane??state.lane??1,0,2);
    const xAhead=bullet?.ahead??travel*8;
    const goal=[pose.x+xAhead*.18,floor+.76+.22*Math.sin(Math.PI*travel),interpolate(tracks[0],tracks[2],lane/2)];
    const head=blend(origin,goal,smooth(clamp(travel*4)));
    const charge=1-clamp(travel*4);
    if(charge>.035)scene.ring(...origin,.13+charge*.15,.026*alpha,glow(mint,.72),'yz',14);

    if(bullet?.phase==='impact'){
      const impact=1-clamp(((bullet.impactAge??0)+tail)/.27);
      if(!impact)return;
      const radius=.24+.33*(1-impact);
      scene.ring(...head,radius,.031*impact,glow(mint,.93),'yz',18);
      if(!low)scene.ring(head[0]-.07,head[1]+.025,head[2],radius*.78,.014*impact,glow(violet),'xy',15);
      for(let i=0;i<(low?3:6);i++){
        const a=i*tau/6;
        spark(scene,head[0]+Math.cos(a)*radius,head[1]+.17,head[2]+Math.sin(a)*radius,.078+.15*impact,i%2?mint:cream);
      }
      return;
    }

    if(bullet?.phase==='miss'&&travel>=1)return;
    const delta=Math.hypot(...head.map((value,i)=>value-origin[i]));
    if(delta<.04)return;
    const fromTrail=blend(head,origin,Math.min(.83,(.37+.45*travel)/delta));
    const stream=[fromTrail], time=state.elapsed??0;
    for(let i=1;i<=6;i++){
      const fraction=i/6, wave=low?0:Math.sin(fraction*Math.PI);
      const point=blend(fromTrail,head,fraction);
      point[1]+=wave*.075*Math.sin(time*13+i*.91);
      point[2]+=wave*.073*Math.cos(time*12+i);
      stream.push(point);
    }
    scene.ink.line(stream,.037*alpha,glow(mint,.92),6);
    scene.ink.line(stream.map(([x,y,z])=>[x,y+.015,z]),.017*alpha,glow(cream,.96),5);
    const radius=(.073+.022*charge)*alpha;
    scene.ball(...head,radius*1.41,radius,radius,glow('#e4fffa',.94),0);
    if(!low)scene.ring(...head,radius*1.72,.016*alpha,glow(violet,.74),'yz',12);
  }

  function drawRailHazard(scene,hazard,x,z,time,active) {
    const ghost=hazard.type==='ward';
    const tint=ghost?mint:hazard.type==='skeleton'?gold:'#bd99d1';
    const breaking=hazard.status==='broken', recoil=breaking?1-clamp(hazard.hit??0):0;
    const y=floor+.13+(ghost?.19+.06*Math.sin(time*5):0)+recoil*.24;
    const size=.68*(1-recoil*.47);
    const movedX=x+recoil*.47;
    if(hazard.type==='rock'||hazard.type==='pit'){
      if(hazard.type==='pit')return;
      if(!window.HellRunawayCart3D?.drawAsset(scene,hazardAsset.rock,{x,y,z,scale:.49,ry:.56})){
        scene.box(x,y+.18,z,.53,.37,.55,'#827398',.31,.56,-.18);
      }
    }else if(!window.HellRunawayCart3D?.drawAsset(scene,hazardAsset[hazard.type],{x:movedX,y,z,scale:size,ry:-Math.PI*.49,rz:-recoil*.42})){
      window.HellDemoModels3D.prop(scene,ghost?'crystal':'barrel',{x:movedX,y,z,size,ry:time*.39,rz:-recoil*.42});
    }
    if(hazard.shielded){
      const shieldX=x-.24;
      if(!window.HellRunawayCart3D?.drawAsset(scene,'runaway_monster_shield',{x:shieldX,y:y+.27,z,scale:.57,ry:-Math.PI*.46})){
        window.HellDemoModels3D.prop(scene,'shield',{x:shieldX,y:y+.27,z,size:.61,ry:-Math.PI*.42});
      }
      scene.ring(x,y+.45,z,.39,.029,glow(mint),'yz',18);
    }
    if(active&&(hazard.warning||hazard.armed))scene.ring(x,floor+.08,z,.39,.027,glow(hazard.armed?tint:pink),'xz',16);
    if(hazard.hit>.05&&(active||breaking))spark(scene,movedX,y+.52,z,.13+.16*hazard.hit,tint);
  }

  function mine(scene,data,active,time,add,motion) {
    const state=data.state??{},pose=cartPose(state,motion);
    const tail=motion?.tail??0;
    const visible=(state.hazards??[]).filter(hazard=>hazard.ahead> -4&&hazard.ahead<28&&
      (hazard.status!=='passed'||hazard.type==='pit')&&(hazard.status!=='broken'||motion&&hazard.hit-tail*2.2>.23));
    const xAt=hazard=>pose.x+hazard.ahead*.18;
    const gap=visible.find(hazard=>hazard.type==='pit');
    const slot=gap?xAt(gap):100;
    const pace=((state.distance||0)*.18)%.39;
    for(const [x,z,s] of [[-.85,3.30,.87],[.76,3.25,.60],[-1.62,3.36,.73],[3.45,4.50,.91],[3.74,5.25,.67],[-3.50,6.33,.85]]){
      disk(scene,x,floor,z,s*.43,s*.29,s*.23,'#413454',7);
      crystal(scene,x,z,floor+.11,s,glow('#8e75df',active?.46:.29),active?time:0);
    }
    tunnel(scene,2.96,floor,3.34);
    for(let i=0;i<3;i++){
      const z=tracks[i], chosen=active&&i===state.targetLane;
      const gaps=gap?.lanes.includes(i);
      for(let n=0;n<=17;n++){
        const x=-3.56+n*.39-pace;
        if(gaps&&Math.abs(x-slot)<.46)continue;
        scene.box(x,floor+.039,z,.103,.06,.65,'#72516b');
      }
      const rail=chosen?glow(mint,.65):'#9483a4';
      const segment=(left,right,side)=>{
        const end=clamp(right,-3.48,3.41),start=clamp(left,-3.48,3.41);
        if(end>start)scene.box((start+end)/2,floor+.103,z+side*.245,end-start,.065,.049,rail);
      };
      for(const side of [-1,1]){
        if(gaps){segment(-3.48,slot-.39,side);segment(slot+.39,3.41,side);}
        else segment(-3.48,3.41,side);
      }
      if(gaps&&slot>-3.70&&slot<3.70){
        scene.box(slot,floor+.010,z,.79,.023,.75,'#1d172c');
        const tint=data.jumpCue?.ready?gold:pink;
        for(const side of [-1,1])scene.box(slot+side*.38,floor+.065,z,.072,.074,.69,glow(tint,.82));
        if(chosen&&data.jumpCue?.ready)spark(scene,slot,floor+.31,z,.21,gold);
      }
    }
    for(const hazard of visible){
      const x=xAt(hazard);
      if(x>3.66)continue;
      const occupied=hazard.type==='rock'?hazard.lanes:[hazard.lane];
      const painted=tail?{...hazard,hit:Math.max(0,(hazard.hit??0)-tail*2.2)}:hazard;
      occupied.forEach(lane=>drawRailHazard(scene,painted,x,tracks[lane],time,active));
    }
    if(window.HellRunawayCart3D?.drawCart){
      window.HellRunawayCart3D.drawCart(scene,{...pose,scale:.53,wheelAngle:(state.distance||0)*1.66,reveal:active?1:.82});
    }else{
      window.HellDemoModels3D.prop(scene,'cart',{...pose,size:.83,ry:pose.yaw,rz:pose.roll,reveal:active?1:.73});
    }
    railWake(scene,pose,state,motion,time);
    if(motion){
      bladeSweep(scene,pose,state,motion);
      wandProjectile(scene,pose,state,motion);
    }
    if(active){
      if(state.flash>0)add('통과!',[pose.x,pose.y+1.19,pose.z],gold,16);
      else if(state.reset>0)add('다시!',[pose.x,pose.y+1.19,pose.z],pink,16);
      else if(gap?.warning&&data.jumpCue?.ready)add('SPACE!',[slot,floor+.92,tracks[state.targetLane]],gold,21);
      const max=state.maxSpeed||10;
      meter(scene,pose.x,pose.y+.40,pose.z+.70,clamp((state.speed||0)/max),gold);
      for(let i=0;i<(state.maxHp||3);i++){
        const lit=i<(state.hp??3);
        scene.box(pose.x-.24+i*.16,pose.y+.32,pose.z+.75,.105,.058,.052,lit?glow(pink,.71):darkBrass);
      }
    }
    return [0,1].map(i=>{
      const enemy=visible.find(item=>item.role===i&&item.armed&&Math.abs(item.lane-(state.lane??1))<=.49);
      return enemy?[xAt(enemy),floor+.60,tracks[enemy.lane]]:[pose.x,pose.y+.53,pose.z];
    });
  }

  const stations=[-1.58,0,1.58];
  function furnace(scene,x,z,heat,selected) {
    const c=heat>=1?gold:heat>.07?'#f89663':'#9d5664';
    scene.box(x,floor+.56,z,.89,1.12,.66,'#6f4e59');
    scene.box(x,floor+.98,z-.09,.77,.44,.62,'#76515b');
    scene.box(x,floor+1.20,z-.24,.42,.44,.46,'#5c444e');
    scene.box(x,floor+.56,z+.338,.71,.52,.063,'#3e2839');
    scene.box(x,floor+.54,z+.379,.55,.34,.029,glow(c,.39+.52*heat));
    scene.box(x,floor+.55,z-.335,.51,.18,.025,glow(c,.47+.35*heat));
    for(const step of [-.18,0,.18])scene.box(x+step,floor+.55,z+.39,.037,.38,.036,'#583442');
    for(const step of [-.16,0,.16])scene.box(x+step,floor+.55,z-.356,.037,.27,.036,'#583442');
    if(selected)scene.box(x,floor+.863,z+.37,.56,.046,.065,glow(gold));
  }

  function forge(scene,data,active,time,add) {
    const {mode=0,state={}}=data,target=(state.flash?state.served:state.target)??1;
    const tool=['anvil','bucket','crystal'][mode];
    const {beatMarks,pathMarks}=window.HellDemoMineForge3D;
    for(let i=0;i<3;i++){
      const x=stations[i],z=4.89+Math.abs(x)*.08,goal=active&&i===target,selected=goal&&data.near?.some(Boolean);
      const heat=goal?clamp(state.heat??0):.10;
      furnace(scene,x,3.84+Math.abs(x)*.28,heat,goal);
      marker(scene,x,z,.58,goal?gold:mint,selected||goal,time);
      window.HellDemoModels3D.prop(scene,tool,{x,y:floor+.12,z,size:.52,ry:mode===1?-.20:0,reveal:active?1:.65});
      if(goal){
        if(state.flash>0)add('완성!',[x,floor+1.07,z],gold,17);
        else{
          if(mode!==2)meter(scene,x,floor+.23,z+.40,state.meter,state.window&&state.meter<.30?pink:mode===1?mint:gold);
          if(mode!==1)beatMarks(scene.ink,x,floor+.79,z+.22,mode===0?[0,0]:[0,1,0],state.beats,mode===2||state.window,.80);
          if(mode===1&&state.clamped){
            const y=floor+.75-.26*state.meter;
            scene.ink.box(x,y,z,.24,.064,.16,glow(state.meter>.6?mint:amber),0,.24);
            if(state.meter>.1)spark(scene,x,y+.18,z,.12+.09*Math.sin(time*11),cream);
          }
        }
      }
    }
    for(const side of [-1,1]){
      disk(scene,side*3.20,floor,5.5,.35,.30,.23,'#343044',8);
      window.HellDemoModels3D.prop(scene,side===1?'bellows':'tongs',{x:side*3.20,y:floor+.23,z:5.5,size:.57,ry:side*.43,reveal:active?1:.59});
    }
    if(active&&!state.flash)data.pads?.forEach(([x,y],i)=>{
      const bx=x*.482,bz=4.06+y*.58,color=playerColors[i];
      scene.ring(bx,floor+.026,bz,.34,.024,glow(color,data.near?.[i]?.88:.51),'xz',i?17:4);
      scene.box(bx,floor+.04,bz+.31,.129,.021,.047,glow(color,.84));
      add((i+1)+'P',[bx,floor+.13,bz+.50],color,15);
      const mover=data.state.actors[i];
      if(!data.near[i])pathMarks(scene.ink,[mover.x*.482,4.06+mover.y*.58],[bx,bz],color,time,floor+.055);
    });
    if(active&&mode===1&&state.clamped){
      const [bracer,quench]=data.state.actors;
      const y=floor+.75-.26*state.meter,z=4.89+Math.abs(stations[target])*.08;
      scene.line([bracer.x*.482,floor+.70,4.06+bracer.y*.58],[stations[target],y,z],.026,glow(gold));
      if(state.meter>.04)scene.line([quench.x*.482,floor+.70,4.06+quench.y*.58],[stations[target],y,z],.032,glow(mint));
    }
    const station=stations[target];
    return [station,floor+.60,4.89+Math.abs(station)*.08];
  }

  function prisonPoint(point) {
    return [(point[0]-480)/87,floor+.034,4.29+(point[1]-218)/187*2.10];
  }

  function cell(scene,x,z,opened) {
    scene.box(x,floor+.104,z,1.31,.21,.40,'#4a526c');
    for(const direction of [-1,1])scene.box(x+direction*.53,floor+.64,z,.26,1.27,.34,'#4a526c');
    for(let i=0;i<7;i++){
      const a=i*Math.PI/6;
      scene.box(x+Math.cos(a)*.59,floor+1.12+Math.sin(a)*.36,z,.27,.29,.30,'#65728e',0,0,-a);
    }
    for(let i=-2;i<=2;i++){
      const slide=i*(opened ? .286:.159);
      scene.box(x+slide,floor+.68,z,.044,1.10,.085,i%2?'#ad889a':'#79849e');
    }
    if(!opened){
      scene.box(x,floor+.60,z,.90,.071,.15,'#77849c');
      scene.box(x,floor+.60,z+.082,.19,.23,.074,brass);
    }
  }

  function prisonMechanism(scene,point,index,mode,charge,open,tint) {
    const [x,y,z]=point,by=y+.10;
    const metal='#5a586f',bearing='#383044',lit=glow(tint,.58);
    if(mode===0){
      for(const side of [-1,1]){
        scene.box(x+side*.34,by+.19,z,.14,.38,.22,bearing);
        scene.box(x+side*.34,by+.33,z,.17,.073,.24,metal);
      }
      const lifted=index===1?charge*.48:0;
      const height=by+.22+lifted;
      const bar=index===0&&charge<.91?metal:lit;
      if(!open||index===1)scene.box(x,height,z,.81,.106,.14,bar,0,0,index===1?charge*.43:0);
      else for(const side of [-1,1])scene.box(x+side*.22,height-.03,z,.32,.10,.13,metal,0,0,side*.18);
      return [x,height,z];
    }
    if(mode===1&&index===0){
      const height=by+.40;
      disk(scene,x,by,z,.25,.19,.29,bearing,8);
      scene.ring(x,height,z,.32,.068,metal,'xy',16);
      scene.ring(x,height,z+.028,.28,.023,lit,'xy',16);
      for(let i=0;i<4;i++){
        const angle=i*Math.PI*.5+charge*3.4;
        scene.line([x,height,z],[x+.265*Math.cos(angle),height+.265*Math.sin(angle),z],.032,brass);
      }
      return [x,height,z];
    }
    if(mode===1){
      disk(scene,x,by,z,.24,.19,.18,bearing,8);
      const height=by+.23+charge*.42+(open?.12:0);
      scene.ink.tube([x,by+.16,z],[x,height,z],.062,.060,metal,8);
      scene.ring(x,height,z,.121,.035,lit,'xy',14);
      return [x,height,z];
    }
    disk(scene,x,by,z,.24,.203,.16,bearing,8);
    if(index===0){
      const grip=[x-.22+charge*.42,by+.53-charge*.12,z];
      scene.line([x,by+.14,z],grip,.054,metal);
      spark(scene,...grip,.16,tint);
      return grip;
    }
    const height=by+.31;
    for(const side of [-1,1])scene.line([x+side*.07,by+.13,z],[x+side*.22,height,z],.052,metal);
    scene.ring(x,height,z,.179,.029,lit,'xz',12);
    return [x,height,z];
  }

  function prison(scene,data,active,time,add) {
    const {mode,state,pads,near,hardware,exit,receiver,prompts}=data;
    const {pathMarks}=window.HellDemoMineForge3D;
    const bars=state.flash>0,goals=bars&&state.released?state.released:pads;
    cell(scene,0,3.65,bars);
    cell(scene,-1.54,4.08,false);
    cell(scene,1.54,4.08,false);
    for(const side of [-1,1]){
      disk(scene,side*2.62,floor,4.88,.23,.17,.52,'#4b4d67',8);
      spark(scene,side*2.62,floor+.72,4.88,.39,side===1?gold:mint);
      window.HellDemoModels3D.prop(scene,'chain',{x:side*2.29,y:floor+.32,z:4.06,size:.59,rz:side*.29,reveal:active?.84:.55});
    }
    const progress=mode===2?state.flight:state.hold;
    const tools=[];
    for(let i=0;i<2;i++){
      const [x,y,z]=prisonPoint(goals[i]),tint=playerColors[i];
      const waiting=mode===2&&i===1&&state.phase==='ready';
      const device=prisonPoint(bars||mode===2&&i===1?goals[i]:hardware[i]);
      if(!waiting)marker(scene,x,z,.38,tint,active&&(near[i]||prompts[i]?.key),time,y);
      tools.push(prisonMechanism(scene,device,i,mode,progress,bars||state.phase==='escape',tint));
      if(!active)continue;
      if(!bars&&!waiting)add((i+1)+'P',[x,y+.14,z+.42],tint,15);
      if(!bars&&!near[i]&&prompts[i]?.key){
        const mover=state.actors[i],[ax,,az]=prisonPoint([mover.x,mover.y]);
        pathMarks(scene.ink,[ax,az],[x,z],tint,time,y+.02);
      }
      if(mode!==2&&(state.hold>.03||bars))beam(scene,tools[i],[0,floor+.70,3.96],tint,time,.029);
    }
    if(active&&bars)add('열렸다!',[0,floor+1.35,3.98],gold,17);
    if(mode===0&&!bars){
      const [x,y,z]=prisonPoint(exit),open=state.phase==='escape'&&state.hold>=1;
      cell(scene,x,(z+prisonPoint(hardware[0])[2])/2,open);
      if(open)scene.ring(x,y+.02,z,.47,.035,glow(gold),'xz',4);
    }
    if(mode===2&&(progress>0||bars)){
      const travel=bars?1:progress;
      const [x,y,z]=blend(tools[0],prisonPoint(bars?goals[1]:receiver),travel);
      const arc=.40+.85*Math.sin(travel*Math.PI);
      window.HellDemoModels3D.prop(scene,'key',{x,y:y+arc,z,size:.42,rz:-travel*6});
    }
    if(active&&mode===1)meter(scene,0,floor+1.36,3.98,progress,gold);
    return tools;
  }

  function sealShutter(scene,data,progress) {
    const angle=angleStep*.5-.085;
    const count=7, stripe='#845966', hull='#46344f';
    for(let index=0;index<count;index++){
      const reach=smooth(clamp(progress*1.26-Math.abs(index-3)*.080));
      if(reach<.014)continue;
      const begin=interpolate(-angle,angle,index/count)+.011;
      const end=interpolate(-angle,angle,(index+1)/count)-.011;
      const front=interpolate(rim-.23,inner+.26,reach);
      const height=floor+.51+.48*reach;
      section(scene,front,rim-.20,height-.16,height,begin,end,index%2===0?hull:'#503850','#302637',4);
      section(scene,front,front+.072,height+.008,height+.042,begin,end,glow(gold,.56),stripe,3);
      section(scene,rim-.39,rim-.32,height+.007,height+.035,begin,end,stripe,darkBrass,3);
      const [x,y,z]=polar((front+rim-.20)*.5,height+.03,(begin+end)*.5);
      scene.box(x,y,z,.083,.058,Math.max(.06,(rim-.20-front)*.74),index%2===0?'#ac7474':'#956471',0,(begin+end)*.5);
    }
    if(progress>.78){
      const grow=smooth(clamp((progress-.78)/.22));
      disk(scene,0,floor+1.02,5.10,.41*grow,.37*grow,.094,'#563d58',18);
      scene.ring(0,floor+1.13,5.10,.43*grow,.024,glow(gold,.70),'xz',20);
      for(const dx of [-.13,0,.13])scene.box(dx*grow,floor+1.15,5.10,.039*grow,.033,.28*grow,glow(gold,.83));
    }
  }

  const hardware=[mine,forge,prison];
  function buildSector(scene,data,{active=false,incoming=false,elapsed=0,closing=0,motion=null,add=()=>{}}={}) {
    wedge(scene,data,active,incoming,elapsed);
    const target=data.sealed?[0,floor+1.14,5.10]:hardware[data.stage](scene,data,active,elapsed,add,motion);
    if(data.sealed||closing>0)sealShutter(scene,data,data.sealed?1:closing);
    return target;
  }

  function actorPose(data,player,time,mood='idle',motion=null) {
    const actor=data.actors?.[player]??{x:player?.77:.23,y:.84};
    const cart=data.stage===0?cartPose(data.state??{},motion):null;
    const rider=cart?riderPose(cart,player):null;
    const x=rider?.x??(actor.x-.50)*(data.stage===2?654/87:6.8);
    const z=rider?.z??(data.stage===2?4.29+actor.y*2.10:4.66+actor.y*2.05);
    const action=Number(actor.action)||0;
    return {
      x,y:rider?.y??floor+.043,z,rz:rider?.rz??0,size:cart?.99:1.49,player,time,action,
      mood:mood==='idle'&&action>0?'action':mood,
      moving:actor.moving,ry:player===0?.10:-.10,ground:!cart
    };
  }

  function exitPose(data,index,time,mood) {
    const pose=actorPose(data,index,time,mood);
    return {...pose,x:index?.57:-.57,y:floor+.050,z:7.31,ground:true};
  }

  function putActor(pose,angle) {
    const [x,y,z]=orient([pose.x,pose.y,pose.z],angle);
    return {...pose,x,y,z};
  }

  function mineMotion(battle,stage,lowMotion){
    if(stage!==0)return null;
    if(battle.stage===0&&battle.phase==='active')return {tail:0,lowMotion};
    let tail=Infinity;
    if(battle.turn?.from===0)tail=battle.turn.progress*1.34;
    else if(battle.closing?.stage===0)tail=battle.closing.progress*.90;
    else if(battle.stage===0&&battle.spell)tail=battle.spell.time;
    return tail<.40?{tail,lowMotion}:null;
  }

  function actorStage(battle,index,lowMotion) {
    const {sectors,turn,stage,elapsed,phase,rotation,spell}=battle;
    const terminal=phase==='lost'?'lose':phase==='finishing'||phase==='won'?'win':'idle';
    const pausedSpell=spell&&phase!=='active';
    const actorTime=pausedSpell?(spell.reducedMotion?0:elapsed-spell.time):elapsed;
    if(!turn){
      const data=pausedSpell&&spell.actors?{...sectors[stage],actors:spell.actors}:sectors[stage];
      const pose=data.sealed?exitPose(data,index,actorTime,terminal):actorPose(data,index,actorTime,terminal,mineMotion(battle,stage,lowMotion));
      return putActor(pose,(stage-rotation)*angleStep);
    }

    const fromData=sectors[turn.from];
    const from=fromData.sealed?exitPose(fromData,index,elapsed,terminal):actorPose(fromData,index,elapsed,terminal,mineMotion(battle,turn.from,lowMotion));
    const to=actorPose(sectors[turn.to],index,elapsed,terminal);
    const t=turn.progress, ease=smooth(t);
    const a=(turn.from-rotation)*angleStep,b=(turn.to-rotation)*angleStep;
    const movingFrom=putActor(from,a),movingTo=putActor(to,b);
    const [x,,z]=blend([movingFrom.x,movingFrom.y,movingFrom.z],[movingTo.x,movingTo.y,movingTo.z],ease);
    const sway=lowMotion?0:.26*Math.sin(t*Math.PI);
    return {
      ...from,x:interpolate(x,interpolate(from.x,to.x,ease),.87*Math.sin(t*Math.PI)),
      y:interpolate(from.y,to.y,ease)+sway,z:interpolate(z,interpolate(from.z,to.z,ease),.83*Math.sin(t*Math.PI)),
      moving:t>.02&&t<.98,action:0
    };
  }

  function drawActor(scene,pose,form,visible) {
    if(!visible)return;
    const tint=playerColors[pose.player],padY=floor+.044;
    if(pose.ground){
      scene.ring(pose.x,padY,pose.z,.38,.026,glow(tint,.7),'xz',15);
      const feet=[pose.x,padY+.035,pose.z+.394];
      scene.ink.tube(feet,[feet[0],feet[1],feet[2]+.096],.062,.004,glow(tint),4);
    }
    window.HellDemoModels3D.hero(scene,form,pose);
  }

  function shelves(scene,data,angle,spell) {
    const props=spell?.props?.length?spell.props:rooms[data.stage].forms;
    const system=window.HellDemoTransform3D, anchors={};
    for(let i=0;i<props.length;i++){
      const item=props[i],form=typeof item==='string'?item:item.id;
      const offset=(i-(props.length-1)*.5)*.169;
      const [x,y,z]=polar(6.90,floor,angle+offset);
      const size=.58;
      const stance={x,y:y+.155,z,size,ry:angle+offset};
      anchors[form]=stance;
      disk(scene,x,y+.027,z,.245,.24,.111,darkBrass,8);
      scene.ring(x,y+.144,z,.212,.013,spell?glow(violet,.54):brass,'xz',10);
      if(system.showProp(spell,form))window.HellDemoModels3D.prop(scene,form,{
        ...stance,...(spell?system.propLook(spell,form):{reveal:.44})
      });
    }
    return anchors;
  }

  function centralWitch(scene,battle,finale,lowMotion=false) {
    const {elapsed,phase,turn,spell,visitTime,witchTalk}=battle;
    const system=window.HellDemoTransform3D;
    const talk=witchTalk??(turn?{kind:'turn',step:1,progress:turn.progress,direction:turn.direction}:spell?{kind:'curse',step:1}:null);
    const beat=system.witchGesture(talk,spell?.time??0,lowMotion);
    const arrival=turn ? smooth(clamp((turn.progress-.20)/.73)) : visitTime===undefined||phase!=='active'?0:(1-clamp(visitTime/.53));
    const defeat=phase==='lost';
    const recoil=smooth(clamp((finale-.33)/.62));
    const cast=talk?beat.action:Math.max(arrival*.35,defeat?.65:0);
    const pose={
      x:-recoil*.27,y:.84+recoil*.26+beat.lift,z:-.22-recoil*.44,size:3.98-recoil*.62,
      action:cast,rx:recoil*.10+beat.rx,ry:beat.ry,rz:-recoil*.47+beat.rz,time:lowMotion?.9:elapsed
    };
    const radius=1.67+.16*cast;
    scene.ring(0,3.00,-.83,radius,.028,glow(violet,.66),'xy',32);
    scene.ring(0,3.00,-.87,radius*.86,.016,glow('#b573d4',.53),'xy',26);
    for(let i=0;i<(lowMotion?4:8);i++){
      const a=i*tau/(lowMotion?4:8)+(lowMotion?0:elapsed*.22);
      spark(scene,Math.cos(a)*radius,3.00+Math.sin(a)*radius,-.72,.10+.024*(i%2),i%2?gold:violet);
    }
    window.HellDemoModels3D.witch(scene,pose);
    const hands=system.witchHands(scene,pose);
    if(talk&&!spell)system.handGlints(scene,hands,pose.size,beat.charge,elapsed,lowMotion,talk.kind==='curse');
    return {...pose,hands};
  }

  function turnEffect(scene,witch,battle,angles,lowMotion) {
    const {turn,witchTalk,elapsed}=battle;
    if(!turn){
      if(witchTalk?.kind==='turn'&&witchTalk.step===0){
        const direction=witchTalk.direction??1,p=clamp(witchTalk.progress??0),y=floor+.054;
        const path=[];
        for(let i=0;i<8;i++)path.push(polar(1.99,y,(i/7)*direction*(.36+.50*p)));
        scene.ink.line(path,.019,glow(violet,.32+.39*p),5);
      }
      return;
    }
    const t=clamp(turn.progress),snap=smooth(clamp((t-.055)/.30));
    const decay=1-smooth(clamp((t-.45)/.48)), power=snap*decay;
    if(power<.012)return;
    const direction=turn.direction??1,tint=rooms[turn.to].accent;
    const base=angles[turn.from],headAngle=base+direction*angleStep*snap;
    const startAngle=headAngle-direction*(.25+.72*power);
    const lead=polar(1.79+.69*snap,floor+.10,headAngle);
    const hand=witch.hands[0];
    if(t<.48)beam(scene,hand,lead,tint,lowMotion?0:elapsed,.028*power);
    for(const radius of lowMotion?[5.92]:[3.00,4.43,5.94]){
      const stripe=[];
      for(let i=0;i<13;i++)stripe.push(polar(radius,floor+.060,interpolate(startAngle,headAngle,i/12)));
      scene.ink.line(stripe,.019+.022*power,glow(tint,.55+power*.39),5);
      spark(scene,...polar(radius,floor+.20,headAngle),.11+.14*power,cream);
      if(!lowMotion&&radius>5)for(let i=1;i<5;i++){
        const at=headAngle-direction*i*.137;
        spark(scene,...polar(radius+.13*(i%2),floor+.18+i*.029,at),.099*(1-i*.13)*power,tint);
      }
    }
  }

  function ending(scene,finale,elapsed,lowMotion,angles) {
    const time=clamp(finale),gather=smooth(clamp(time/.44)),burst=smooth(clamp((time-.31)/.57));
    if(!gather)return;
    const center=[0,1.14,-.04];
    for(let i=0;i<3;i++){
      const tint=rooms[i].accent,from=polar(5.11,floor+.18,angles[i]);
      const head=blend(from,center,gather);
      if(gather<1)beam(scene,from,head,tint,lowMotion?0:elapsed,.069);
      scene.ring(...from,.40+gather*.63,.022,glow(tint,.64),'xz',18);
    }
    if(time>.29){
      const height=.92+.76*Math.sin(Math.PI*burst);
      const halo=.37+burst*4.57;
      scene.ring(0,height,0,halo,.058*(1-.53*burst),glow(cream),'xz',36);
      scene.ring(0,height-.19,0,halo*.72,.033*(1-.46*burst),glow(gold,.63),'xz',32);
      if(!lowMotion)for(let i=0;i<14;i++){
        const [x,y,z]=polar(halo*.92,1.04+Math.sin(i*1.4+burst*3)*.51,i*tau/14+burst*.46);
        spark(scene,x,y,z,.15+(i%3)*.044,i%2?gold:mint);
      }
    }
  }

  function text(ctx,value,x,y,{size=16,align='center',tint=cream,weight=750}={}) {
    ctx.font=weight+' '+size+'px "Malgun Gothic", "Noto Sans KR", sans-serif';
    ctx.textAlign=align;ctx.textBaseline='middle';ctx.lineJoin='round';
    ctx.strokeStyle='#21182d';ctx.lineWidth=3;
    ctx.strokeText(value,x,y);ctx.fillStyle=tint;ctx.fillText(value,x,y);
  }

  function card(ctx,x,y,width,height,tint,fill='#21182ce8') {
    ctx.beginPath();ctx.roundRect(x,y,width,height,9);ctx.fillStyle=fill;ctx.fill();
    ctx.strokeStyle=tint;ctx.lineWidth=1.2;ctx.stroke();
  }

  function plaque(ctx,proj,data,front) {
    if(!proj.visible||proj.x<109||proj.x>851||proj.y<103||proj.y>484)return;
    const {x,y}=proj,name=rooms[data.stage].name,tint=data.cleared?gold:rooms[data.stage].accent;
    const complete=data.complete??data.state?.complete??0,needed=data.needed??2;
    const value=data.cleared?name+' · 봉인됨':name+'  '+complete+'/'+needed;
    const w=data.stage===2?137:118;
    card(ctx,x-w/2,y-13,w,26,tint,front?'#20182bee':'#221a30e9');
    text(ctx,value,x,y,{tint,size:front?14:13});
  }

  function overlay(ctx,scene,battle,labels,angles,face) {
    const {phase,stage,turn,sectors,spell,witchTalk,totalDone,totalNeeded,visitTime,visitLimit}=battle;
    const target=sectors[stage],finished=phase==='won'||phase==='finishing',lost=phase==='lost';
    const tint=finished?gold:lost?pink:turn?rooms[turn.to].accent:rooms[stage].accent;
    let heading=rooms[stage].name+' · '+target.rule;
    if(finished)heading='결계 돌파!';
    else if(lost)heading='시간 초과';
    else if(turn)heading=(turn.direction===1?'왼쪽':'오른쪽')+'으로 회전 · '+rooms[turn.to].name;
    else if(phase==='closing')heading=rooms[stage].name+' · 구역 봉인';
    else if(spell)heading=spell.time>=window.HellDemoTransform3D.timeline.bind?'새 규칙 · '+target.rule:'리버스 인외!';
    const total=totalDone??sectors.reduce((sum,data)=>sum+(data.complete??data.state.complete??0),0);
    const need=totalNeeded??sectors.reduce((sum,data)=>sum+data.needed,0);
    card(ctx,278,10,404,41,tint);
    ctx.beginPath();ctx.moveTo(296,31);ctx.lineTo(306,27);ctx.lineTo(306,35);ctx.closePath();
    ctx.fillStyle=tint;ctx.fill();
    text(ctx,heading,315,31,{size:18,align:'left'});
    ctx.fillStyle='#72557e';ctx.fillRect(606,18,1,24);
    text(ctx,total+' / '+need,642,31,{size:15,tint});
    if(phase==='active'&&visitLimit&&visitTime!==undefined){
      ctx.fillStyle='#593b62';ctx.fillRect(289,47,382,2);
      ctx.fillStyle=tint;ctx.fillRect(289,47,382*(1-clamp(visitTime/visitLimit)),2);
    }

    for(const {value,point,tint,size} of labels){
      const projection=scene.project(point);
      if(projection.visible&&projection.y>109&&projection.y<455)text(ctx,value,projection.x,projection.y,{size,tint});
    }
    for(let i=0;i<sectors.length;i++){
      const front=stage===i&&!turn;
      const pos=polar(front?7.06:6.71,front?.38:.63,angles[i]);
      const point=scene.project(pos);
      if(front&&point.y>370)point.y=Math.min(480,point.y);
      if(!front&&Math.abs(point.x-480)<104&&point.y<229)point.y=104;
      const width=i===2?137:118;
      if(!front&&face?.visible&&Math.abs(point.x-face.x)<width/2+67&&Math.abs(point.y-face.y)<51)continue;
      plaque(ctx,point,sectors[i],front);
    }
    if(phase==='countdown'&&battle.countdown)text(ctx,String(battle.countdown),480,222,{size:68,weight:900,tint});
    if(phase==='active'&&!target.cleared){
      const prompts=stage===0?[
        {key:'W / S',label:'가속 / 감속'},
        {key:'← →',label:'선로 변경'}
      ]:target.prompts.slice();
      if(stage===0){
        if(target.jumpCue?.ready)prompts[0]={key:'SPACE',label:'지금!'};
        else if(!target.jumpCue&&target.prompt)prompts[target.prompt.player]=target.prompt;
      }
      window.HellDemoMineForge3D.relayHUD(ctx,prompts.map((prompt,i)=>battle.waiting[i]?{label:'키 놓기'}:prompt),487);
    }
  }

  function camera(battle,lowMotion,finale) {
    const {turn,spell,closing,stage,sectors,phase,witchTalk}=battle;
    const wideEye=[.74,12.08,16.29], wideTarget=[.02,.57,.89];
    const players=sectors[stage].actors;
    const lead=players?.length===2?clamp((players[0].x+players[1].x-1)*1.1,-.42,.42):0;
    const depth=players?.length===2?(players[0].y+players[1].y-1)*.18:0;
    const nearEye=[.84+lead*.36,7.02,10.15],nearTarget=[.06+lead,.52,5.18+depth];
    const warning=witchTalk?.step===0?.72+.28*smooth(clamp(witchTalk.progress/.38)):Number(!!witchTalk);
    let zoom=0, arc=0, lookUp=0;
    if(phase==='active'){
      const magic=spell?1-smooth(clamp((spell.time-1.76)/2.40)):0;
      const reveal=Math.max(warning,magic);
      zoom=1-.66*reveal;
      lookUp=1.18*reveal;
    }
    else if(phase==='countdown')zoom=lowMotion?1:smooth(clamp(((battle.countdownProgress??0)-.40)/.60));
    else if(turn){
      const talking=witchTalk?.kind==='turn';
      const startZoom=sectors[turn.from].sealed?.22:talking?.34:1;
      zoom=startZoom*(1-smooth(clamp(turn.progress/.46)));
      if(talking)lookUp=1.18*(1-smooth(clamp((turn.progress-.17)/.53)));
      if(!lowMotion)arc=turn.direction*Math.sin(turn.progress*Math.PI)*.61;
    }else if(closing){
      const warned=witchTalk?.kind==='turn'?warning:0;
      zoom=1-Math.max(.66*warned,.78*smooth(closing.progress));
      lookUp=1.18*warned;
    }
    else if(spell)zoom=lowMotion?.18:.19+.24*Math.sin(Math.PI*clamp(spell.time/5.4));
    const release=smooth(finale);
    const focus=blend(wideTarget,nearTarget,zoom);
    const eye=blend(wideEye,nearEye,zoom);
    eye[0]+=arc;
    eye[1]+=.31*Math.abs(arc)-release*.15;
    eye[2]+=.25*Math.abs(arc)-release*.49;
    focus[0]+=arc*.19;
    focus[1]+=lookUp;
    return {eye,target:focus,fov:interpolate(39.5,42.0,zoom)};
  }

  function draw(ctx,battle) {
    if((battle.phase==='won'||battle.phase==='lost')&&(battle.turn||battle.spell)){
      battle={...battle,rotation:Math.round(battle.rotation),turn:null,spell:null};
    }
    const lowMotion=battle.reducedMotion??battle.spell?.reducedMotion??window.matchMedia?.('(prefers-reduced-motion: reduce)').matches??false;
    const {elapsed,rotation,sectors,phase,stage,turn,spell,closing,forms,impact,witchTalk,endTime=0,finaleDuration=1.45}=battle;
    const {canvas,scene}=window.Hell3D.stage();
    const cinematic=phase==='won'||phase==='finishing',finale=cinematic?clamp(endTime/finaleDuration):0;
    scene.begin('witch-rotor',camera(battle,lowMotion,finale),elapsed);
    scene.lightCampaign?.('witch');
    machinery(scene,lowMotion?0:elapsed,rotation);

    const angles=sectors.map(data=>(data.stage-rotation)*angleStep),labels=[];
    let toolTarget;
    const lingering = impact&&(phase==='turn'||phase==='spell'||phase==='closing'||phase==='finishing');
    for(let i=0;i<sectors.length;i++){
      const data=sectors[i],active=i===stage&&phase==='active';
      const incoming=(turn?.to===i&&turn.progress>.28)||(i===stage&&phase==='active'&&battle.visitTime<.38);
      scene.ink.group({ry:angles[i]},()=>{
        const target=buildSector(scene,data,{
          active,incoming,closing:closing?.stage===i?closing.progress:0,elapsed:lowMotion?0:elapsed,motion:mineMotion(battle,i,lowMotion),
          add:(value,point,tint,size)=>labels.push({value,point:scene.ink.point(point),tint,size})
        });
        if(active||lingering&&i===impact.stage){
          toolTarget=Array.isArray(target[0])?target.map(point=>scene.ink.point(point)):scene.ink.point(target);
        }
      });
    }
    let anchors;
    for(let i=0;i<sectors.length;i++){
      if(spell&&i===stage)anchors=shelves(scene,sectors[i],angles[i],spell);
      else shelves(scene,sectors[i],angles[i],null);
    }

    const witch=centralWitch(scene,battle,finale,lowMotion);
    if((turn||witchTalk?.kind==='turn')&&!spell&&!cinematic)turnEffect(scene,witch,battle,angles,lowMotion);
    if(cinematic)ending(scene,finale,elapsed,lowMotion,angles);

    const system=window.HellDemoTransform3D;
    const actors=[0,1].map(index=>{
      const pose=actorStage(battle,index,lowMotion);
      if(closing){
        const exit=smooth(clamp(closing.progress*2.1)), angle=angles[closing.stage];
        const [x,y,z]=orient([index?.57:-.57,floor+.048,7.31],angle);
        return {...pose,x:interpolate(pose.x,x,exit),y:interpolate(pose.y,y,exit),
          z:interpolate(pose.z,z,exit),moving:exit>0&&exit<1,ground:true};
      }
      if(!cinematic)return pose;
      const walk=smooth(clamp(finale/.61));
      return {...pose,x:interpolate(pose.x,index===0?-1.90:1.90,walk),z:interpolate(pose.z,6.0,walk),
        moving:walk>0&&walk<1,y:interpolate(pose.y,floor+1.04,walk)+(lowMotion?0:.21*Math.sin(walk*Math.PI)),ground:false};
    });
    actors.forEach((pose,index)=>drawActor(scene,pose,(spell?.forms??forms)[index],system.showPlayer(spell,index)));
    const tools=sectors[stage].tools??battle.tools;
    if(phase==='active'&&tools){
      const roomTools=stage===0?tools.map((tool,i)=>tool.id===(i===0?'sword':'wand')?null:tool):tools;
      window.HellToolEffects3D?.draw(scene,roomTools,actors,toolTarget,elapsed);
    }
    if(lingering&&toolTarget){
      const data={...sectors[impact.stage],actors:impact.actors};
      const anchors=impact.actors.map((_,i)=>putActor(actorPose(data,i,impact.at),angles[impact.stage]));
      const faded=impact.tools.map((tool,i)=>impact.stage===0&&tool.id===(i===0?'sword':'wand')
        ?null:{...tool,engaged:false,progress:0,fired:tool.fired*impact.fade});
      window.HellToolEffects3D?.draw(scene,faded,anchors,toolTarget,elapsed);
      const points=Array.isArray(toolTarget[0])?toolTarget:[toolTarget];
      for(const [x,y,z] of points)spark(scene,x,y+.13,z,(lowMotion?.17:.28)*impact.fade,rooms[impact.stage].accent);
    }
    if(spell){
      const live=phase==='active';
      if(live&&!system.showPlayer(spell,spell.player)){
        const pose=actors[spell.player],height=pose.ground?floor+.044:pose.y+.015;
        scene.ring(pose.x,height,pose.z,pose.size*.27,.018,glow(playerColors[spell.player],.64),'xz',14);
      }
      system.draw(scene,spell,{actors,anchors,witch,manifest:false,live,witchTalk});
    }

    scene.end();
    ctx.save();
    window.Hell3D.present(ctx,canvas);
    const head=witchTalk||turn||spell?scene.project([witch.x,witch.y+witch.size*.69,witch.z+witch.size*.13]):null;
    overlay(ctx,scene,battle,labels,angles,head);
    if(witchTalk)window.HellWitchDialogue.anchor(ctx,head);
    ctx.restore();
  }

  window.HellDemoWitch3D=Object.freeze({draw,buildEnvironment,buildSector,buildShelves:shelves});
})();
