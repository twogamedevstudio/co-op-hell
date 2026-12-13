(() => {
  'use strict';

  const tau = 2*Math.PI, angleStep = tau/3;
  const inner = 2.06, rim = 7.43, floor = .40;
  const gold = '#ffd396', amber = '#ffab7d', mint = '#8bfadc', pink = '#ff8fbe', cream = '#fff2de', violet = '#cb96ff';
  const basalt = '#231b34', brass = '#bb8a69', darkBrass = '#664551', lilac = '#917aad';
  const rooms = [
    {name:'광차',accent:'#a9a7ff',deep:'#372f56',top:'#5b507b',edge:'#7364a0',inlay:['#514971','#625680'],forms:['pickaxe','cart','lantern','crystal','rope']},
    {name:'대장간',accent:'#ffab72',deep:'#57343f',top:'#765262',edge:'#a86a57',inlay:['#6d4b5d','#815b68'],forms:['hammer','anvil','bellows','torch','bucket']},
    {name:'지하 감옥',accent:'#8cd7e7',deep:'#2c4055',top:'#425570',edge:'#59748b',inlay:['#394862','#4e627b'],forms:['key','shield','tongs','chain','barrel']}
  ];
  const playerColors = [gold,mint];
  const prisonScale=.62;
  const overviewFrame={eye:[.38,12.4,16.8],target:[0,1.67,2.15],fov:46};
  const boardFrames=[
    {eye:[0,8.60,10.90],target:[0,.50,4.35],fov:27},
    {eye:[0,9.80,13.37],target:[0,.85,5.24],fov:33},
    {eye:[0,10.22,13.48],target:[0,.92,5.07],fov:34}
  ];
  const stone = ['#343048','#3c314c','#4e3b5c'];
  const clamp = (number,min=0,max=1)=>Math.max(min,Math.min(max,number));
  const smooth = value => value*value*(3-2*value);
  const ease = (t,start,end)=>smooth(clamp((t-start)/(end-start)));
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
    scene.box(0,-1.53,-1,48,.25,49,'#231e2f');
    for(let i=0;i<3;i++)scene.ring(0,-1.38,0,9.18+i*.52,.021,['#564658','#46394d','#3a3044'][i],'xz',64);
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

  function arcaneSeal(scene,battle,low,ward) {
    const power=battle.spell||battle.turn||battle.closing?1:battle.phase==='active'?.60:.28;
    const turn=low?0:battle.elapsed*.19;
    const y=.328,r=1.85;
    const lit=glow(ward.tint,.42+.43*power), edge=glow(ward.tint,.33+.41*power);
    for(let i=0;i<32;i++){
      const u=(i*.618+turn*(.51+i%4*.06))%1;
      const p=polar(8.02+.62*(i%4)+.24*Math.sin(i+turn*3),-1.21+u*4.4,i*2.4+.08*Math.sin(turn+i));
      spark(scene,...p,(.068+.042*(i%3))*Math.sin(Math.PI*u),i%3?violet:ward.tint);
    }
    for(let i=0;i<3;i++){
      const center=(i-battle.rotation)*angleStep;
      const accent=i===battle.stage?rooms[i].accent:'#8852ba';
      section(scene,7.92,7.97,-.48,-.48,center-.98,center+.98,glow(accent,.65),undefined,28);
      section(scene,8.12,8.14,-.57,-.57,center-.89,center+.89,glow(accent,.49),undefined,28);
    }
    scene.ring(0,y,0,r+.17,.023,lit,'xz',40);
    scene.ring(0,y,0,r-.15,.017,edge,'xz',36);
    for(let i=0;i<9;i++){
      const a=i*tau/9;
      const rune=[[r-.09,a],[r,a+.040],[r+.10,a],[r,a-.040],[r-.09,a]];
      scene.ink.line(rune.map(([radius,angle])=>polar(radius,y+.010,angle)),.016,i%3?edge:lit,4);
    }
    for(let i=0;i<(low?3:6);i++){
      const a=i*tau/(low?3:6)+turn;
      const [x,h,z]=polar(r+.13,.68+(low?0:.24*Math.sin(turn*5+i)),a);
      spark(scene,x,h,z,.06+power*.075,i%2?ward.tint:cream);
    }
  }

  function wedge(scene,data,active,incoming,time) {
    const room=rooms[data.stage],angle=angleStep*.5-.041;
    const trim=data.cleared?gold:active||incoming?room.accent:room.edge;
    if(active||incoming){
      const pulse=.51+.16*Math.sin(time*2.8);
      for(const r of [2.24,7.14])section(scene,r,r+.027,floor+.023,floor+.023,-.95,.95,glow(trim,pulse),undefined,24);
      for(let i=-4;i<=4;i++){
        const a=i*.21;
        scene.ink.line([[2.23,a-.031],[2.36,a],[2.23,a+.031]].map(([r,b])=>polar(r,floor+.035,b)),.019,glow(trim,pulse),4);
      }
    }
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

  function crystal(scene,x,z,y,size,tint,time=0) {
    const c=[x,y,z],tip=[x+.09*size,y+size,z-.06*size];
    scene.ink.tube(c,[x,y+size*.28,z],size*.09,size*.32,tint,6);
    scene.ink.tube([x,y+size*.28,z],tip,size*.32,0,tint,6);
    if(time)spark(scene,tip[0],tip[1]+.21+.048*Math.sin(time*4),tip[2],.11,violet);
  }

  // The cart board is laid out in rail space (the cart heads +x, rails side by side in z) and turned so
  // the rails run from the rim toward the witch: the board is seen from behind the cart.
  const tracks=[4.10,4.96,5.82];
  const cartX=-1.30, cartDepth=6.00, railScale=.12, cartScale=.45, riderSize=.84;
  const railStart=cartX-.70, railEnd=cartX+cartDepth-2.30;
  const railFrame={x:-tracks[1],z:cartDepth+cartX,ry:Math.PI/2};
  const offRails=point=>{
    const [x,y,z]=orient(point,railFrame.ry);
    return [x+railFrame.x,y,z+railFrame.z];
  };
  const hazardAsset={rock:'runaway_boulder',monster:'runaway_monster',ward:'runaway_ward'};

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
    // Both stand at the back of the cart, so its nose and the rail just ahead stay in view from behind.
    const deck=.32, lateral=player?-.23:.23, length=-.28;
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
      const wheelZ=pose.z+side*.41;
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

  function bladeSweep(scene,pose,state,motion,form){
    const swing=state.combat?.[0];
    const tail=motion.tail, low=motion.lowMotion;
    const fallback=clamp(state.attack?.[0]??0);
    if((!swing&&!fallback)||swing?.phase==='jump')return;
    const age=(swing?.age??(1-fallback)*.29)+tail;
    const duration=swing?.duration??.32;
    const id=swing?.form??form?.id??'sword', hammer=id==='hammer';
    const struck=hammer&&recentEvent(state,'formHammer',.36,tail);
    const fade=1-clamp(struck?struck.age/.36:age/duration);
    if(fade<=0)return;
    const rider={...riderPose(pose,0),size:riderSize};
    const lane=clamp(swing?.targetLane??state.lane??1,0,2);
    const ahead=swing?.connected&&Number.isFinite(swing.targetAt)?swing.targetAt-(state.distance??0):swing?.ahead??3.6;
    const target=[Math.max(rider.x+.33,pose.x+clamp(ahead*railScale,.53,1.62)),floor+.70,interpolate(tracks[0],tracks[2],lane/2)];
    const charging=swing?.phase==='windup'&&tail===0;
    const windup=hammer?window.HellCartCrossfire?.hammerWindup??.16:.13;
    window.HellToolEffects3D?.draw(scene,[{id,engaged:charging,
      progress:charging?clamp(age/windup):0,fired:charging?0:fade}],[rider],target,state.elapsed,{scale:.70,lowMotion:low});
  }

  function wandProjectile(scene,pose,state,motion,form){
    const bullet=state.combat?.[1], tail=motion.tail, low=motion.lowMotion;
    const fallback=clamp(state.attack?.[1]??0);
    if(!bullet&&!fallback)return;
    const rider={...riderPose(pose,1),size:riderSize};
    const origin=[rider.x+.16,rider.y+.57,rider.z];
    const alpha=1-clamp(tail/.27);
    if(alpha<=0||bullet?.phase==='miss')return;
    const system=window.HellToolEffects3D,id=bullet?.form??form?.id??'wand',time=state.elapsed;
    if(!system)return;
    const track=lane=>interpolate(tracks[0],tracks[2],clamp(lane??state.lane??1,0,2)/2);
    const endX=at=>clamp(pose.x+(at-(state.distance??0))*railScale,origin[0]+.25,railEnd);
    if(id==='lantern'&&bullet?.phase==='beam'){
      const tip=[endX(bullet.toAt??(state.distance??0)+(state.wandRange??15)),floor+.71,track(bullet.fromLane)];
      system.lanternCone(scene.ink,origin,tip,{time,low,strength:alpha,width:.74,scale:.83});
      return;
    }
    const impact=bullet?.phase==='impact',fired=impact?1-clamp(((bullet.impactAge??0)+tail)/.27):0;
    if(id==='crystal'&&impact&&bullet.chain?.length>1){
      const points=bullet.chain.map(({lane,at})=>[endX(at),floor+.76,track(lane)]);
      system.prismPath(scene.ink,[origin,...points],{time,low,strength:fired,scale:.72});
      return;
    }
    const travel=clamp(bullet?.travel??1-fallback);
    const xAhead=bullet?.ahead??travel*8;
    const goal=[pose.x+xAhead*railScale,floor+.76+.22*Math.sin(Math.PI*travel),track(bullet?.lane)];
    const head=blend(origin,goal,smooth(clamp(travel*4)));
    const delta=Math.hypot(...head.map((value,i)=>value-origin[i]));
    const from=delta<.04?origin:blend(head,origin,Math.min(.83,(.37+.45*travel)/delta));
    system.draw(scene,[{id,engaged:!impact,progress:alpha,fired}],[rider],head,time,
      {from,mode:impact?undefined:'flight',scale:.57,lowMotion:low});
  }

  function drawRailHazard(scene,hazard,x,z,time,active,low,formIds) {
    const cart=window.HellRunawayCart3D;
    const ghost=hazard.type==='ward';
    const tint=hazard.status==='windup'?pink:ghost?mint:hazard.dual?gold:'#bd99d1';
    const breaking=hazard.status==='broken', recoil=breaking?1-clamp(hazard.hit??0):0;
    const pose=cart.threatPose(hazard,time,low);
    const y=floor+.13+(ghost||hazard.dual?.19:0)+recoil*.24+pose.lift*.49;
    const size=.68*(1-recoil*.47);
    const movedX=x+recoil*.47-pose.lunge*.38;
    if(hazard.type==='pit')return;
    if(hazard.type==='rock'){
      if(!cart.drawAsset(scene,hazardAsset.rock,{x,y:floor+.13,z,scale:.49,ry:.56})){
        scene.box(x,y+.18,z,.53,.37,.55,'#827398',.31,.56,-.18);
      }
    }else{
      const rz=pose.lean-recoil*.42;
      if(hazard.dual)cart.drawSpectralSkeleton(scene,{x:movedX,y,z,scale:size,ry:-Math.PI*.49,rz,rx:pose.roll,dim:!active});
      else if(!cart.drawAsset(scene,hazardAsset[hazard.type],{x:movedX,y,z,scale:size,ry:-Math.PI*.49,rz,rx:pose.roll})){
        window.HellDemoModels3D.prop(scene,ghost?'crystal':'barrel',{x:movedX,y,z,size,ry:-Math.PI*.49,rz});
      }
      if(active&&!breaking&&!hazard.attackMotion)cart.threatMarks(scene,hazard,movedX,y+size*.88,z,.82,time,low,formIds);
    }
    if(active&&(hazard.warning||hazard.armed))scene.ring(x,floor+.08,z,.39,.027,glow(hazard.armed?tint:pink),'xz',16);
    if(hazard.hit>.05&&(active||breaking))spark(scene,movedX,y+.52,z,.13+.16*hazard.hit,tint);
  }

  function mine(scene,data,active,time,add,motion) {
    for(const [x,z,s] of [[-2.30,3.60,.87],[2.35,3.50,.60],[-3.20,4.90,.73],[3.30,4.80,.91],[3.95,5.50,.67],[-3.90,5.40,.85]]){
      disk(scene,x,floor,z,s*.43,s*.29,s*.23,'#413454',7);
      crystal(scene,x,z,floor+.11,s,glow('#8e75df',active?.46:.29),active?time:0);
    }
    for(const z of tracks)tunnel(scene,z-tracks[1],floor,cartDepth-(railEnd-cartX));
    let target;
    scene.ink.group(railFrame,()=>{target=railBoard(scene,data,active,time,add,motion);});
    return target.map(offRails);
  }

  function railBoard(scene,data,active,time,add,motion) {
    const state=data.state??{},pose=cartPose(state,motion);
    const tail=motion?.tail??0;
    const visible=(state.hazards??[]).filter(hazard=>hazard.ahead> -4&&hazard.ahead<28&&hazard.status!=='hidden'&&
      (!['passed','hit'].includes(hazard.status)||hazard.type==='pit'||hazard.attackMotion>0)&&
      (hazard.status!=='broken'||motion&&hazard.hit-tail*2.2>.23));
    const xAt=hazard=>pose.x+hazard.ahead*railScale;
    const gap=visible.find(hazard=>hazard.type==='pit');
    const slot=gap?xAt(gap):100;
    const pace=((state.distance||0)*railScale)%.39;
    for(let i=0;i<3;i++){
      const z=tracks[i], chosen=active&&i===state.targetLane;
      const gaps=gap?.lanes.includes(i);
      for(let x=railStart+.39-pace;x<railEnd;x+=.39){
        if(gaps&&Math.abs(x-slot)<.46)continue;
        scene.box(x,floor+.039,z,.103,.06,.65,'#72516b');
      }
      const rail=chosen?glow(mint,.65):'#9483a4';
      const segment=(left,right,side)=>{
        const end=clamp(right,railStart,railEnd),start=clamp(left,railStart,railEnd);
        if(end>start)scene.box((start+end)/2,floor+.103,z+side*.245,end-start,.065,.049,rail);
      };
      for(const side of [-1,1]){
        if(gaps){segment(railStart,slot-.39,side);segment(slot+.39,railEnd,side);}
        else segment(railStart,railEnd,side);
      }
      if(gaps&&slot>railStart&&slot<railEnd){
        scene.box(slot,floor+.010,z,.79,.023,.75,'#1d172c');
        const tint=data.jumpCue?.ready?gold:pink;
        for(const side of [-1,1])scene.box(slot+side*.38,floor+.065,z,.072,.074,.69,glow(tint,.82));
        if(chosen&&data.jumpCue?.ready)spark(scene,slot,floor+.31,z,.21,gold);
      }
      if(state.phase==='braking'&&i===state.brake.targetLane){
        for(let n=0;n<5;n++){
          const x=1.56-n*.44-pace;
          scene.ink.line([[x-.13,floor+.145,z-.19],[x+.13,floor+.145,z],[x-.13,floor+.145,z+.19]],.038,glow(mint),5);
        }
        const stop=Math.min(railEnd-.2,pose.x+state.brake.distance*railScale);
        scene.box(stop,floor+.145,z,.078,.05,.58,glow(mint));
      }
    }
    for(const hazard of visible){
      const x=xAt(hazard);
      if(x>railEnd)continue;
      const occupied=hazard.type==='rock'?hazard.lanes:[hazard.lane];
      const painted=tail?{...hazard,hit:Math.max(0,(hazard.hit??0)-tail*2.2)}:hazard;
      occupied.forEach(lane=>drawRailHazard(scene,painted,x,interpolate(tracks[0],tracks[2],lane/2),time,active,motion?.lowMotion??true,data.formIds));
    }
    if(window.HellRunawayCart3D?.drawCart){
      window.HellRunawayCart3D.drawCart(scene,{...pose,scale:cartScale,wheelAngle:(state.distance||0)*1.66,reveal:active?1:.82});
    }else{
      window.HellDemoModels3D.prop(scene,'cart',{...pose,size:.83,ry:pose.yaw,rz:pose.roll,reveal:active?1:.73});
    }
    railWake(scene,pose,state,motion,time);
    if(motion){
      bladeSweep(scene,pose,state,motion,data.forms?.[0]);
      wandProjectile(scene,pose,state,motion,data.forms?.[1]);
    }
    if(active){
      if(state.flash>0)add('통과!',[pose.x,pose.y+1.19,pose.z],gold,16);
      else if(state.reset>0)add('다시!',[pose.x,pose.y+1.19,pose.z],pink,16);
      else if(gap?.warning&&data.jumpCue?.ready)add(window.HellTouchControls?.cue('SPACE + ENTER')??'SPACE + ENTER',[slot,floor+.92,tracks[state.targetLane]],gold,18);
      // Speed and hearts ride above the tailgate, facing the camera behind the cart.
      const speed=clamp((state.speed||0)/(state.maxSpeed||10)),hearts=state.maxHp||3,back=pose.x-.66;
      for(let i=0;i<5;i++)scene.box(back,pose.y+.62,pose.z+(i-2)*.141,.05,.051,.102,i<speed*5?glow(gold):darkBrass);
      for(let i=0;i<hearts;i++)
        scene.box(back,pose.y+.75,pose.z+(i-(hearts-1)/2)*.16,.05,.058,.105,i<(state.hp??3)?glow(pink,.71):darkBrass);
    }
    return [0,1].map(i=>{
      const enemy=visible.find(item=>item.role===i&&item.armed&&Math.abs(item.lane-(state.lane??1))<=.49);
      return enemy?[xAt(enemy),floor+.60,tracks[enemy.lane]]:[pose.x,pose.y+.53,pose.z];
    });
  }

  function forge(scene,data,active,time,add,motion) {
    const {boardScale:scale,boardDepth:depth}=window.HellDemoB.forgeLayout;
    return window.HellDemoMineForge3D.forgeDetail(scene,data,active,
      {scale,floor,depth,guides:!data.cleared,tail:motion?.tail??0});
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

  function prison(scene,data,active,time,add) {
    cell(scene,0,3.48,data.cleared);
    cell(scene,-2.06,3.84,false);
    cell(scene,2.06,3.84,false);
    for(const side of [-1,1]){
      disk(scene,side*2.87,floor,4.82,.23,.17,.52,'#4b4d67',8);
      spark(scene,side*2.87,floor+.72,4.82,.32,side===1?gold:mint);
    }
    const hole=(slot,count)=>[(slot-(count-1)/2)*.38,floor+1.30,3.75];
    for(let i=0;i<3;i++){
      const [x,y,z]=hole(i,3);
      const earned=i<data.state.keys.length;
      scene.ring(x,y,z,.105,.025,glow(earned?gold:lilac),'xy',13);
      if(earned)scene.ball(x,y,z+.03,.061,.074,.035,glow(gold),0);
    }
    return window.HellDemoPrison3D.puzzle(scene,data,active,add,{point:prisonPoint,scale:prisonScale,hole});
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
  function buildSector(scene,data,{active=false,incoming=false,elapsed=0,closing=0,motion=null,shrink=1,twist=0,add=()=>{}}={}) {
    wedge(scene,data,active,incoming,elapsed);
    const poseMotion=data.stage===1&&closing>0?{tail:closing*.90}:motion;
    const branch=data.branchId&&window.HellBranchGames3D?.drawSector;
    let target;
    const build=()=>{target=data.sealed?[0,floor+1.14,5.10]:branch?branch(scene,data.branchId,data,active,elapsed,add):
      hardware[data.stage](scene,data,active,elapsed,add,poseMotion);};
    if(shrink<1)scene.ink.group({y:floor+.56*(1-shrink),z:4.8,ry:twist,sx:shrink,sy:shrink,sz:shrink},
      ()=>scene.ink.group({y:-floor,z:-4.8},build));
    else build();
    if(data.sealed||closing>0)sealShutter(scene,data,data.sealed?1:closing);
    return target;
  }

  function actorPose(data,player,time,mood='idle',motion=null) {
    const actor=data.actors?.[player]??{x:player?.77:.23,y:.84};
    const raw=data.state?.actors?.[player];
    const cart=data.stage===0&&!data.branchId?cartPose(data.state??{},motion):null;
    const rider=cart?riderPose(cart,player):null;
    const seat=rider&&offRails([rider.x,rider.y,rider.z]);
    const open=data.stage===2||!!data.branchId;
    const x=seat?.[0]??(actor.x-.50)*(open?654/87:6.8);
    const z=seat?.[2]??(open?4.29+actor.y*2.10:4.66+actor.y*2.05);
    const action=Number(actor.action)||0, reported=actor.motion??raw?.motion, gesture=reported==='walk'?'move':reported;
    const pose={
      x,y:rider?.y??floor+.043,z,rz:rider?.rz??0,size:cart?riderSize:data.branchId?1.35:data.stage===1?1.08:1.49,player,time,action,
      mood:mood==='idle'&&(action>0||gesture&&gesture!=='move'&&gesture!=='idle')?'action':mood,
      moving:actor.moving,motion:gesture,facing:actor.facing??raw?.facing??(cart?Math.PI/2+railFrame.ry:undefined),
      velocity:actor.velocity??raw?.velocity,ry:player===0?.10:-.10,ground:!cart
    };
    if(data.branchId==='magnetCrane'&&player===1&&raw){
      const distance=Math.abs(raw.x-data.state.goal);
      const weight=smooth(clamp(1-distance/110));
      pose.x+=Math.sign(data.state.goal-480)*.87*weight;
      pose.rz=Math.sign(data.state.goal-480)*.14*weight;
      pose.motion='charge';pose.action=.25;pose.facing=[0,1];
    }
    const combat=cart&&motion?data.state.combat?.[player]:null;
    if(combat&&combat.phase!=='jump'){
      const age=combat.age+motion.tail;
      if(combat.form==='lantern'&&combat.phase==='beam')
        return {...pose,motion:'charge',mood:'action',action:1,lowMotion:motion.lowMotion};
      if(combat.form==='hammer'){
        const windup=window.HellCartCrossfire?.hammerWindup??.16;
        const strike=recentEvent(data.state,'formHammer',.35,motion.tail);
        const actionPhase=combat.phase==='windup'?.32*clamp(age/windup):.38+.62*clamp((strike?.age??age-windup)/.29);
        return {...pose,motion:'strike',mood:'action',actionPhase,lowMotion:motion.lowMotion};
      }
      const actionPhase=player===0?(age<.08?.35*age/.08:.35+.65*(age-.08)/(combat.duration-.08)):age/.39;
      return {...pose,actionPhase:clamp(actionPhase),lowMotion:motion.lowMotion};
    }
    if(data.stage!==1||data.sealed||data.branchId)return pose;
    return window.HellDemoMineForge3D.forgePlayer(data,pose,player,motion?.lowMotion,motion?.tail);
  }

  const exitSpot=index=>[index?.57:-.57,floor+1.10,7.31];

  function exitPose(data,index,time,mood) {
    const pose=actorPose(data,index,time,mood);
    const [x,y,z]=exitSpot(index);
    return {...pose,x,y,z,ground:false};
  }

  function putActor(pose,angle) {
    const [x,y,z]=orient([pose.x,pose.y,pose.z],angle);
    const heading=direction=>{
      if(Number.isFinite(direction))return direction+angle;
      if(!direction)return;
      const dx=direction.x??direction[0],dz=direction.z??direction.y??direction[2]??direction[1];
      if(Number.isFinite(dx)&&Number.isFinite(dz))return orient([dx,0,dz],angle);
    };
    return {...pose,x,y,z,facing:heading(pose.facing),velocity:heading(pose.velocity)};
  }

  function mineMotion(battle,stage,lowMotion){
    if(stage!==0||battle.sectors[stage].branchId||battle.interference?.parked===stage)return null;
    if(battle.stage===0&&battle.phase==='active')return {tail:0,lowMotion};
    let tail=Infinity;
    if(battle.turn?.from===0)tail=battle.turn.progress*1.34;
    else if(battle.closing?.stage===0)tail=battle.closing.progress*.90;
    else if(battle.stage===0&&battle.spell)tail=battle.spell.time;
    return tail<.40?{tail,lowMotion}:null;
  }

  function reaction(battle,index){
    const {phase,stage,turn,spell,sectors,impact}=battle;
    if(phase==='lost')return 'lose';
    if(phase==='finishing'||phase==='won'){
      const cue=battle.trueEnding?.timeline??window.HellDemoTransform3D.victoryTimeline;
      return battle.endTime>=cue.impact?'cheer':null;
    }
    if(turn?.forced||battle.interference?.warning)return 'shock';
    if(turn?.resuming)return 'win';
    if(spell){
      const {impact,lock,bind}=window.HellDemoTransform3D.timeline;
      const target=spell.changes?.some(change=>change.player===index)??spell.player===index;
      if(spell.time<impact)return 'shock';
      if(spell.time<bind)return target&&spell.time<lock?'hurt':'shock';
      if(spell.fix)return target?'shock':'win';
    }
    if(battle.closing||impact?.stage===stage)return 'cheer';
    if(phase!=='active')return null;
    const board=sectors[stage];
    if(board.actors?.[index]?.motion==='hurt'||stage===0&&!board.branchId&&board.state.hit>0)return 'hurt';
    if(stage===0&&!board.branchId&&board.state.shieldGuard?.pulse>0)return 'win';
    return null;
  }

  function actorStage(battle,index,lowMotion) {
    const {sectors,turn,stage,elapsed,phase,rotation,spell}=battle;
    const terminal=phase==='lost'?'lose':phase==='finishing'||phase==='won'?'win':'idle';
    const pausedSpell=spell&&phase!=='active';
    const actorTime=pausedSpell?(spell.reducedMotion?0:elapsed-spell.time):elapsed;
    if(!turn){
      const data={...sectors[stage],forms:battle.forms,...(pausedSpell&&spell.actors?{actors:spell.actors}:{})};
      const motion=stage===1&&battle.closing?{tail:battle.closing.progress*.90}:mineMotion(battle,stage,lowMotion);
      const pose=data.sealed?exitPose(data,index,actorTime,terminal):actorPose(data,index,actorTime,terminal,motion);
      return putActor(pose,(stage-rotation)*angleStep);
    }

    const fromData=sectors[turn.from];
    const from=fromData.sealed?exitPose(fromData,index,elapsed,terminal):actorPose(fromData,index,elapsed,terminal,mineMotion(battle,turn.from,lowMotion));
    const to=actorPose(sectors[turn.to],index,elapsed,terminal);
    const t=turn.progress, ease=smooth(t);
    const a=(turn.from-rotation)*angleStep,b=(turn.to-rotation)*angleStep;
    const movingFrom=putActor(from,a),movingTo=putActor(to,b);
    const [x,,z]=blend([movingFrom.x,movingFrom.y,movingFrom.z],[movingTo.x,movingTo.y,movingTo.z],ease);
    const sway=lowMotion?0:(turn.forced?.84:turn.resuming?.62:.26)*Math.sin(t*Math.PI);
    const descent=fromData.sealed?smooth(clamp((t-.45)/.55)):ease;
    return {
      ...movingFrom,x:interpolate(x,interpolate(from.x,to.x,ease),.87*Math.sin(t*Math.PI)),
      y:interpolate(from.y,to.y,descent)+sway,z:interpolate(z,interpolate(from.z,to.z,ease),.83*Math.sin(t*Math.PI)),
      moving:t>.02&&t<.98,action:0,actionPhase:undefined,motion:'move'
    };
  }

  function drawActor(scene,pose,form,visible,markGround) {
    if(!visible)return;
    const tint=playerColors[pose.player],padY=floor+.044;
    if(pose.ground&&markGround){
      scene.ring(pose.x,padY,pose.z,.38,.026,glow(tint,.7),'xz',15);
      const feet=[pose.x,padY+.035,pose.z+.394];
      scene.ink.tube(feet,[feet[0],feet[1],feet[2]+.096],.062,.004,glow(tint),4);
    }
    window.HellDemoModels3D.hero(scene,form,pose);
  }

  // The paused clock stays on its own rotating wedge, even after the camera changes sides.
  function wardClock(scene,battle,quiet){
    const tint='#96eeff',y=floor+.19,z=4.88;
    const resume=battle.turn?.resuming?ease(battle.turn.progress,.54,.98):0;
    const s=quiet?1:battle.interference.warning==='turn'?ease(battle.witchTalk.progress,0,.39):1-resume;
    if(s<.04)return;
    const radius=1.88*s;
    scene.ring(0,y,z,radius,.049,glow(tint,.88),'xz',32);
    for(let i=0;i<12;i++){
      const a=i*tau/12,w=i%3?.12:.27;
      scene.ink.line([0,w].map(d=>[Math.sin(a)*(radius-d*s),y,Math.cos(a)*(radius-d*s)+z]),.032*s,glow(cream),4);
    }
    for(const side of [-1,1]){
      const a=.94*side;
      scene.line(polar(inner+.16,y,a),polar(rim-.16,y,a),.046*s,glow(tint));
      for(let i=0;i<4;i++){
        const [x,,depth]=polar(3.15+i*1.18,0,a);
        crystal(scene,x,depth,floor+.06,(i%2?.49:.8)*s,glow(i%2?cream:tint));
      }
    }
    const paused=battle.sectors[battle.interference.parked];
    const cart=!paused.branchId&&cartPose(paused.state);
    const [x,,depth]=cart?offRails([cart.x,cart.y,cart.z]):[0,floor,z];
    const lift=2.61;
    scene.ring(x,lift,depth,.44*s,.068*s,glow(tint,.82),'xy',16);
    for(const dx of [-.12,.12])scene.box(x+dx*s,lift,depth,.114*s,.47*s,.108*s,glow(cream,.98));
    if(resume&&!quiet)for(let i=0;i<3;i++){
      const head=depth-resume*2.5+i*.45;
      scene.ink.line([[x-.32,y,head+.23],[x,y,head],[x+.32,y,head+.23]],.06*Math.sin(resume*Math.PI),glow(mint),5);
    }
  }

  function runeWave(scene,battle,quiet){
    const t=battle.spell?.fixAge??0,bind=window.HellDemoB.fixTiming.bind;
    const warning=battle.phase==='omen',rise=warning?smooth(clamp(battle.witchTalk.progress*1.6)):1;
    const release=1-smooth(clamp((t-bind)/.6)),power=rise*release;
    if(power<.05)return;
    const swell=quiet?0:Math.sin(battle.elapsed*5)*.05;
    const pivot=quiet?0:warning?.65*battle.witchTalk.progress:.65-1.35*t, deck=4.8;
    const bright=1-smooth(clamp(Math.abs(t-bind)/.44)),radius=1.86+swell+bright*.63;
    const spot=(a,r,y)=>[Math.sin(a)*r,y+floor+.1,Math.cos(a)*r+deck];
    const d=scene.ink;
    for(const side of [-1,1]){
      const points=Array.from({length:9},(_,i)=>spot(side*pivot+i*tau/8,radius+(side>0?.25:0),side>0?.11:0));
      d.line(points,.035*power,glow(side>0?pink:violet),5);
    }
    for(let i=0;i<8;i++){
      const a=pivot+i*tau/8;
      const h=(.1+power*.34+bright*.51)*(i%2?.66:1);
      const mark=[spot(a-.063,radius,.12+h*.5),spot(a,radius,h+.12),spot(a+.063,radius,.12+h*.5),spot(a,radius,.12)];
      d.line([...mark,mark[0]],.026*power,glow(i%2?cream:violet),4);
    }
    if(bright>.05&&!quiet){
      for(let i=0;i<12;i++){
        const a=i*tau/12,r=radius*clamp(1+(t-bind)*2);
        const p=spot(a,r,.4+bright*(i%2?1.12:.76));
        d.line([spot(a,r*.53,.36),p],.04*bright,glow(i%3?pink:cream),4);
      }
    }
  }

  function curseBind(scene,pose,spell,low){
    const {bind,duration}=window.HellDemoTransform3D.timeline;
    const age=spell.time-bind;
    if(age<0||spell.time>=duration)return;
    const power=(1-smooth(clamp(age/(duration-bind))))*Math.max(.35,smooth(clamp(age/.12)));
    const d=scene.ink,{x,y,z,size}=pose,turn=low?Math.PI/6:age*2.65;
    const seal=(a,r,h)=>[x+Math.cos(a)*size*r,y+h*size,z+Math.sin(a)*size*r];
    const rim=(tint,r,h,angle)=>d.line(Array.from({length:7},(_,i)=>seal(angle+i*tau/6,r,h)),.025*size*power,glow(tint),5);
    rim(violet,.54,.05,turn);
    rim(pink,.41,low?.17:.17+.62*smooth(clamp(age/.82)),-turn);
    if(power>.18)for(let i=0;i<6;i++){
      const a=turn+i*tau/6,r=.54;
      const h=.25+(i%2)*.16+(low?0:.28*smooth(clamp(age/.58)));
      d.line([seal(a-.16,r,.08),seal(a,r,h),seal(a+.16,r,.08),seal(a,r,h*.48),seal(a-.16,r,.08)],
        .014*size*power,glow(i%2?cream:violet,.68+.31*power),4);
    }
  }

  function shelves(scene,data,angle,spell) {
    const props=spell?.props?.length?spell.props:rooms[data.stage].forms;
    const system=window.HellDemoTransform3D, anchors={};
    const forgeOffsets=[-.68,-.59,.58,.67,.76];
    for(let i=0;i<props.length;i++){
      const item=props[i],form=typeof item==='string'?item:item.id;
      const offset=spell?.changes?(props.length>1?(i?.47:-.47):spell.player?.32:-.32):data.stage===1?forgeOffsets[i]:(i-(props.length-1)*.5)*.169;
      const [x,y,z]=polar(6.90,floor,angle+offset);
      const size=.58;
      const stance={x,y:y+.155,z,size,ry:angle+offset};
      anchors[form]=stance;
      disk(scene,x,y+.027,z,.245,.24,.111,darkBrass,8);
      scene.ring(x,y+.144,z,.212,.013,spell?glow(violet,.54):brass,'xz',10);
      const active=spell?.changes?{...spell,result:item,focusId:form,eligibleIds:[form]}:spell;
      if(system.showProp(active,form))window.HellDemoModels3D.prop(scene,form,{
        ...stance,...(active?system.propLook(active,form):{reveal:.44})
      });
    }
    return anchors;
  }

  function wardState(battle){
    const {sectors,impact,closing,phase}=battle;
    const open=sectors.reduce((sum,data)=>sum+data.complete,0);
    const sealed=sectors.filter(data=>data.cleared).length;
    const anger=clamp((open-1)/4);
    const finished=phase==='finishing'||phase==='won';
    const title=finished?'결계 붕괴':phraseForWard(sealed);
    const tint=finished?gold:sealed===2?'#ff8388':sealed===1?'#ffc087':mint;
    return {open,anger,title,tint,hit:impact?.fade??0,
      seal:closing?1-smooth(clamp((closing.progress-.18)/.72)):0};
  }

  function phraseForWard(sealed){
    return ['마녀의 결계','마녀의 반격','마녀의 격노'][sealed]??'결계 붕괴';
  }

  function coronation(scene,witch,shot){
    const {t,light,charge,quiet}=shot;
    if(light<.01)return;
    const {x,y,z,size,hands}=witch;
    const center=[x,y+size*.56,z].map((v,i)=>v+scene.f[i]*size*.4);
    const point=(a,r)=>center.map((v,i)=>v+r*(scene.r[i]*Math.sin(a)+scene.up[i]*Math.cos(a)));
    const span=quiet?1:ease(t,0,.34);
    for(let i=0;i<24;i++){
      const a=tau*i/24+(quiet?0:.22*(1-span));
      const tip=2.14+(.26+(i%3?0:.52)+.48*charge)*span*light;
      const color=i%3?violet:gold;
      scene.line(point(a,2.04),point(a,tip),light*(i%3?.013:.029),glow(color));
      if(i%3===0)spark(scene,...point(a,tip+.14),.2*light,cream);
    }
    if(quiet)return;
    for(let i=0;i<30;i++){
      const p=(i*.37+t*1.26)%1,a=tau*i/30+2.1*p;
      const r=1.7+.73*p+.11*(i%4),h=.84+p*4.94;
      const k=Math.sin(Math.PI*p)*light;
      const end=polar(r,h,a),color=i%3===0?gold:i%2?violet:mint;
      spark(scene,...end,.16*k,color);
      scene.line(polar(r,h-k*(.18+.6*charge),a-.04*k),end,.011*k,glow(color));
    }
    window.HellDemoTransform3D.handGlints(scene,hands,size,charge,t*2.7,false,true);
    for(let i=0;i<3;i++){
      const p=ease(t,.54+i*.046,.84+i*.046);
      if(!p||p===1)continue;
      const power=Math.sin(p*Math.PI),angle=i*angleStep,r=inner+p*(rim-inner);
      const tint=rooms[i].accent;
      section(scene,r-.17,r,floor+.12,floor+.12,angle-.96,angle+.96,glow(tint));
      for(const side of [-1,1]){
        const end=polar(r,floor+.25,angle+side*.79);
        beam(scene,hands[side===1?0:1],end,tint,t*2.7,.036*power);
        spark(scene,...end,.31*power,cream);
      }
    }
  }

  function panicMarks(scene,eyes,size,power,quiet){
    const point=(x,y)=>eyes.map((v,k)=>v+size*(scene.r[k]*x+scene.up[k]*y-scene.f[k]*.07));
    const side=.103,drop=quiet?0:(1-power)*.032;
    const bead=point(side,-.017-drop),ice=glow('#74ddff');
    scene.ink.tube(point(side-.005,.014-drop),bead,0,.012*size*power,ice,8);
    scene.ball(...bead,.012*size*power,.013*size*power,.012*size*power,ice);
    scene.ball(...point(side-.004,-.014-drop).map((v,k)=>v-.012*size*scene.f[k]),
      .004*size*power,.005*size*power,.004*size*power,glow(cream));
    for(let i=-1;i<=1;i++){
      const ray=(r,bend)=>point(-.138-r*power,.056+(i*.59+.35)*r*power+bend);
      scene.ink.line([ray(0,0),ray(.028,.007),ray(.036,-.004),ray(i?.064:.088,.007)],
        .004*size*power,glow(i?gold:cream),5);
    }
  }

  function centralWitch(scene,battle,recoil,ward,lowMotion,fall,shot) {
    const {elapsed,phase,turn,spell,visitTime,witchTalk}=battle;
    const system=window.HellDemoTransform3D;
    const talk=witchTalk??(turn?{kind:'turn',step:1,progress:turn.progress,direction:turn.direction}:spell?{kind:'curse',step:1}:null);
    const beat=system.witchGesture(talk,spell?.time??0,lowMotion);
    const arrival=turn ? smooth(clamp((turn.progress-.20)/.73)) : visitTime===undefined||phase!=='active'?0:(1-smooth(clamp(visitTime/.53)));
    const defeat=phase==='lost';
    const hurt=Math.max(ward.hit,ward.seal*.74);
    const flinch=lowMotion?hurt*.32:hurt;
    const cast=Math.max(talk?beat.action:arrival*.29,defeat?.65:ward.anger*.42)*(1-recoil);
    const dialogue=window.HellWitchDialogue;
    const pose={
      x:-recoil*.68-flinch*.40,y:.84-recoil*.39+beat.lift+ward.anger*.10-fall*1.05,z:-.22-recoil*.48-flinch*.26,size:(4.50-recoil*.63)*(1-.18*fall),
      action:cast,rx:-recoil*.07+beat.rx-flinch*.08-fall*.35,ry:beat.ry-flinch*.17+fall*(lowMotion?.6:tau),rz:-recoil*.41+beat.rz-flinch*.20-fall*.75,
      time:elapsed,lowMotion,
      hit:hurt,recoil,taunt:talk?.step===0?talk.progress:undefined,
      strain:ward.anger,expression:recoil>.23?'hurt':recoil>.04?'shock':
        talk?dialogue.expression(talk):ward.anger>.59?'rage':undefined,
      speaking:!!witchTalk
    };
    if(phase==='finishing'||phase==='won'){
      const {endTime:t,trueEnding}=battle;
      const {attack,impact}=trueEnding?.timeline??system.victoryTimeline;
      const start=trueEnding?attack+.82:attack-.18;
      const shock=lowMotion?Number(t>=start):ease(t,start,start+.22);
      pose.panic=shock;
      pose.pain=lowMotion?Number(t>=impact):ease(t,impact+.04,impact+.18);
      pose.action*=1-shock;
      if(t<impact&&shock){
        pose.expression='shock';
        pose.ry+=.24*shock;
        pose.gaze=-shock;
        pose.y+=.16*shock;
        pose.z-=.22*shock;
      }else if(t>=impact&&!lowMotion){
        pose.motion='stagger';
        pose.actionPhase=clamp((t-impact)/.92);
        pose.recoil=recoil*ease(t,impact+.52,impact+.91);
        pose.expression='hurt';
        pose.gaze=-(1-ease(t,impact,impact+.31));
        pose.ry+=.24*(1-recoil);
        pose.y+=.16*(1-recoil);
        pose.z-=.22*(1-recoil);
      }
      if(trueEnding)pose.y-=2.38*fall*fall;
    }else if(shot&&!lowMotion){
      const {t,charge}=shot, laugh=t<.39;
      pose.motion=laugh?'laugh':'summon';
      pose.actionPhase=laugh?t/.39:clamp((t-.39)/.54);
      pose.y+=-.49*(1-ease(t,0,.26))+.29*ease(t,.04,.31)*(1-ease(t,.58,.92))+.33*charge;
      pose.ry+=-.63*(1-ease(t,0,.36))+.18*charge;
      pose.rz+=.1*charge;
      pose.gaze=.68*(1-ease(t,0,.29));
    }else if(!lowMotion){
      if(talk?.step===0&&(talk.kind==='turn'||talk.kind==='curse')){
        if(talk.forced||talk.rewrite)pose.action=0;
        pose.castProgress=.2*ease(talk.progress,.65,1);
        if(talk.kind==='turn')pose.gaze=(talk.direction??0)*ease(talk.progress,.58,1);
      }else if(turn){
        pose.castProgress=.2+.8*ease(turn.progress,0,.66);
        pose.gaze=turn.direction*(1-ease(turn.progress,.18,.75));
        pose.bank=turn.direction*(ease(turn.progress,0,.34)-ease(turn.progress,.42,.95));
      }else if(spell){
        // A correction remaps the same spell clock to a shorter wind-up and recovery.
        const {cast,impact,roulette,lock}=system.timeline;
        const start=spell.fix&&!spell.rewrite?0:.2;
        pose.castProgress=start+(.54-start)*ease(spell.time,cast-.32,cast)
          +.09*ease(spell.time,cast,impact)+.37*ease(spell.time,impact,spell.fix?lock:roulette+.32);
      }
    }
    const models=window.HellDemoModels3D;
    if(recoil<.59)models.witchHalo(scene,pose,ward.tint,Math.max(ward.anger,cast,shot?.light??0),lowMotion?0:elapsed*(1+ward.anger),ward.open);
    models.witch(scene,pose);
    const {hands,head,face,eyes}=models.witchAnchors(scene,pose);
    if(pose.panic>.42&&pose.pain<1)panicMarks(scene,eyes,pose.size,pose.panic*(1-pose.pain),lowMotion);
    if(talk&&!spell)system.handGlints(scene,hands,pose.size,beat.charge,elapsed,lowMotion,talk.kind==='curse');
    return {...pose,hands,head,face};
  }

  function breakEffect(scene,witch,battle,ward,angles,lowMotion) {
    if(!ward.hit&&!ward.seal)return;
    const i=battle.impact?.stage??battle.closing.stage;
    const origin=polar(5.3,floor+.26,angles[i]),target=[witch.x,witch.y+witch.size*.52,witch.z+.42];
    const power=Math.max(ward.hit,ward.seal*.78),age=1-power;
    if(power>.28){
      const end=blend(origin,target,smooth(clamp(.48+age*2.8)));
      beam(scene,origin,end,cream,lowMotion?0:battle.elapsed,.075*power);
    }
    scene.ring(...origin,.33+age*1.32,.048*power,glow(rooms[i].accent),'xz',22);
    const n=lowMotion?4:10;
    for(let j=0;j<n;j++){
      const a=j*tau/n,r=.28+age*(1.08+j%3*.17);
      const p=target.map((v,k)=>v+r*(Math.cos(a)*scene.r[k]+Math.sin(a)*scene.up[k]));
      spark(scene,...p,(.15+.07*(j%3))*power,j%2?gold:cream);
    }
  }

  function deckWave(scene,witch,battle,angles,quiet){
    const {turn,spell,witchTalk}=battle;
    const {cast,impact,roulette}=window.HellDemoTransform3D.timeline;
    const surge=turn?ease(turn.progress,0,.7):spell?ease(spell.time,cast,roulette+.22):0;
    const charge=quiet?.38:turn?1-ease(turn.progress,.48,.76):
      spell?ease(spell.time,cast-.36,cast)*(1-ease(spell.time,impact,roulette+.28)):
      Math.sin(Math.PI*clamp(witchTalk.progress));
    if(!charge)return;
    const tint=turn?rooms[turn.to].accent:violet;
    scene.roomLight.origins.set([witch.x,witch.y+2.6,witch.z-.98,12],8);
    scene.roomLight.colors.set([.79,.38,1,1.25+charge*1.67],8);
    if(quiet||!surge)return;
    const angle=turn?angles[turn.to]-turn.direction*.82*(1-surge):angles[battle.stage];
    const r=inner+(rim-inner)*surge,y=floor+.13;
    const palm=witch.hands[turn?.direction>0?0:1];
    const end=polar(r,y,angle);
    const mid=blend(palm,end,.44);mid[1]+=.8;
    const path=Array.from({length:13},(_,k)=>bezier(palm,mid,end,k/12));
    scene.ink.line(path,.042*charge,glow(tint),5);
    for(const k of [0,1]){
      const front=Array.from({length:23},(_,j)=>{
        const a=(j-11)/11;
        return polar(r-.16*k-.33*a*a,y+.25*k*(1-a*a),angle+a*(.19+.73*surge));
      });
      scene.ink.line(front,(k?.022:.049)*charge,glow(k?cream:tint),4);
      if(k)for(let j=1;j<22;j+=3)spark(scene,...front[j],.26*charge,cream);
    }
  }

  function turnEffect(scene,witch,battle,angles,lowMotion) {
    const {turn,witchTalk,elapsed}=battle;
    const cue=turn??witchTalk;
    if(cue.forced||cue.resuming){
      const {direction,to}=cue,t=cue.progress;
      const power=turn?1-ease(t,.72,1):ease(t,.08,.48);
      if(!power)return;
      const color=cue.resuming?mint:rooms[to].accent;
      const a=angles[to],r=6.54,head=a-direction*.82;
      const path=Array.from({length:17},(_,i)=>polar(r,floor+.32,head+direction*i*.09));
      scene.ink.line(path,.033*power,glow(color),5);
      for(let i=0;i<4;i++){
        const tip=head+direction*(i*.29+(lowMotion?0:.22*(1-t)));
        const tail=tip+direction*.064;
        scene.ink.line([polar(r-.34,floor+.34,tail),polar(r,floor+.34,tip),polar(r+.34,floor+.34,tail)],
          .073*power,glow(i?color:cream),5);
      }
      return;
    }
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

  function victoryActor(pose,player,time,lowMotion){
    const {bind,attack,impact}=window.HellDemoTransform3D.victoryTimeline;
    const gather=lowMotion?Number(time>=.30):smooth(clamp(time/.48));
    const strike=lowMotion?Number(time>=impact):smooth(clamp((time-attack)/(impact-attack)));
    const recovery=lowMotion?Number(time>=impact+.44):smooth(clamp((time-impact)/.44));
    const leap=strike*(1-recovery),sign=player?1:-1;
    const aim=clamp((time-bind-.13)/(impact-bind-.13));
    const active=time>=bind+.13&&time<impact+.44;
    const actionPhase=lowMotion?(time<impact?.27:.58):time<impact?.58*aim:.58+.42*clamp((time-impact)/.44);
    return {...pose,x:interpolate(pose.x,sign*1.32,gather)-sign*(.51*leap+.42*recovery),
      y:interpolate(pose.y,deckY,gather)+.42*leap+(lowMotion?0:(player?.23:.59)*Math.sin(Math.PI*leap)),
      z:interpolate(pose.z,3.64,gather)-(player?1.16:1.96)*leap,size:interpolate(pose.size,1.36,gather),
      rz:sign*.14*leap,ry:0,billboard:false,velocity:null,
      facing:-sign*(.36+.71*leap-.24*recovery),moving:false,ground:gather===0,time:lowMotion?0:pose.time,lowMotion,
      action:active?.84:0,actionPhase:active?actionPhase:undefined,motion:active?'strike':'idle',
      mood:time>=impact?'cheer':active?'action':'win',winMix:active?0:1};
  }

  function starLight(scene,point,color,radius,opacity){
    const p=scene.project(point);
    if(!p.visible||opacity<=0)return;
    const r=radius*scene.viewHeight*scene.lens/(2*p.depth);
    scene.overlay(ctx=>{
      const light=ctx.createRadialGradient(p.x,p.y,0,p.x,p.y,r);
      light.addColorStop(0,'#fffdf0');light.addColorStop(.18,color+'b8');light.addColorStop(1,color+'00');
      ctx.save();ctx.globalCompositeOperation='screen';ctx.globalAlpha=opacity;
      ctx.fillStyle=light;ctx.fillRect(p.x-r,p.y-r,2*r,2*r);ctx.restore();
    });
  }

  function victoryAttack(scene,witch,actors,time,lowMotion,T){
    const {attack,impact}=T;
    const start=T.grab?attack:attack-.46,leap=T.grab?impact-.84:attack;
    if(time<start||time>=impact+.63)return;
    const target=[witch.x,witch.y+witch.size*.43,witch.z+.48];
    const arc=(from,via,to,progress,r,color)=>{
      const path=Array.from({length:17},(_,k)=>bezier(from,via,to,k/16*progress));
      scene.ink.line(path,r,glow(color),6);
      scene.ink.line(path.map(([x,y,z])=>[x,y+.54*r,z+.44*r]),r*.48,glow(cream),5);
      return path.at(-1);
    };
    if(time<impact){
      const [edge,gem]=actors.map((pose,i)=>pose.partAnchors?.rightArm.tip??window.HellDemoModels3D.clinkPoint(scene,finaleWeapons[i],pose));
      const link=lowMotion?1:ease(time,start,interpolate(start,leap,.48));
      const shoot=lowMotion?1:ease(time,leap,impact);
      const bend=blend(gem,edge,.5);bend[1]+=.66;
      const pulse=lowMotion?1:.9+.1*Math.sin(time*22);
      spark(scene,...gem,.28*pulse,mint);
      if(link>0&&shoot<1){
        const head=arc(gem,bend,edge,link,.059*pulse*(1-shoot),mint);
        spark(scene,...head,.34,cream);
        if(!lowMotion)for(let i=0;i<6;i++)
          spark(scene,...bezier(gem,bend,edge,((time*1.35+i/6)%1)*link),.14,i%2?mint:gold);
      }
      if(link===1){
        scene.ring(...edge,.31*pulse,.031,glow(mint),'xy',12);
        spark(scene,...edge,.43*pulse,gold);
      }
      if(T.grab&&!lowMotion){
        const charge=ease(time,start,leap);
        for(const [i,tip] of [edge,gem].entries()){
          starLight(scene,tip,playerColors[i],.8,.58*charge);
          if(charge>0&&shoot<1)scene.ring(...tip,.13+.29*charge,.024*charge,glow(playerColors[i]),'xy',28);
        }
      }
      if(shoot>0)for(const [i,tip] of [edge,gem].entries()){
        const via=i?[1.72,3.86,1.85]:[-.63,4.06,.91],tint=playerColors[i];
        const hit=arc(tip,via,target,shoot,i?.075:.12,tint);
        if(!T.grab||lowMotion)continue;
        const helix=Array.from({length:25},(_,j)=>{
          const u=j/24,a=u*tau*1.75+time*8+i*Math.PI;
          const radius=.26*Math.sin(Math.PI*u)*shoot;
          return bezier(tip,via,target,u*shoot).map((v,k)=>v+radius*(scene.r[k]*Math.cos(a)+scene.up[k]*Math.sin(a)));
        });
        scene.ink.line(helix,.032*shoot,glow(tint,1),5);
        for(let j=3;j<24;j+=5)spark(scene,...helix[j],.21*shoot,cream);
        starLight(scene,hit,tint,1.27,.78*shoot);
      }
    }else{
      const age=clamp((time-impact)/.63),power=1-age;
      const flash=lowMotion?.52:ease(age,0,.58);
      spark(scene,...target,.62*power,cream);
      if(T.grab&&!lowMotion){
        starLight(scene,target,gold,3.28,.93*power);
        const radius=.23+3.18*(1-power**3);
        scene.ring(...target,radius,.074*power,glow(cream,1),'xz',48);
        for(let i=0;i<12;i++){
          const a=i*tau/12+.24;
          const at=r=>target.map((v,k)=>v+r*(scene.r[k]*Math.cos(a)+scene.up[k]*Math.sin(a)));
          scene.ink.tube(at(radius*.24),at(radius*(i%3?.78:1.36)),.115*power,0,glow(i%3?cream:gold,1),4);
        }
      }
      for(const sign of [-1,1]){
        const r=.53+flash*1.5;
        const tint=sign>0?gold:mint;
        arc([target[0]-r,target[1]-sign*r*.68,target[2]+.23],target,
          [target[0]+r,target[1]+sign*r*.68,target[2]+.23],1,.13*power,tint);
        scene.ring(...target,.4+flash*(sign>0?1.58:1.1),.055*power,glow(tint),'xy',28);
      }
      const count=lowMotion?4:14;
      for(let i=0;i<count;i++){
        const a=i*tau/count,r=.38+(lowMotion?.38:age)*(i%2?3.16:2.3);
        const end=[target[0]+Math.cos(a)*r,target[1]+Math.sin(a)*r,target[2]+.1];
        const color=i%2?gold:mint;
        scene.line(blend(target,end,.63),end,.037*power,glow(color));
        spark(scene,...end,.27*power,color);
      }
      window.HellRunawayCart3D?.shockRing(scene,[witch.x,floor+.06,witch.z+.6],age,lowMotion,1.4,gold);
    }
  }

  function text(ctx,value,x,y,{size=16,align='center',tint=cream,weight=750,width}={}) {
    ctx.font=weight+' '+size+'px "Noto Sans KR", "Malgun Gothic", sans-serif';
    ctx.textAlign=align;ctx.textBaseline='middle';ctx.lineJoin='round';
    ctx.strokeStyle='#21182d';ctx.lineWidth=3;
    const args=width===undefined?[value,x,y]:[value,x,y,width];
    ctx.strokeText(...args);ctx.fillStyle=tint;ctx.fillText(...args);
  }

  function card(ctx,x,y,width,height,tint,fill='#21182ce8') {
    ctx.beginPath();ctx.roundRect(x,y,width,height,9);ctx.fillStyle=fill;ctx.fill();
    ctx.strokeStyle=tint;ctx.lineWidth=1.2;ctx.stroke();
  }

  // How hard the facing board's latest success impact kicks the camera right now, 0..1.
  function synergyKick(battle) {
    const hit=battle.impact;
    return hit&&hit.stage===battle.stage?hit.fade**2:0;
  }

  const finaleWeapons=['sword','wand'];
  const deckY=floor+1.12;
  const bezier=(a,b,c,t)=>a.map((v,i)=>(1-t)*(1-t)*v+2*(1-t)*t*b[i]+t*t*c[i]);
  const headPoint=pose=>[pose.x,pose.y+pose.size*.81,pose.z];

  function trueActor(pose,player,t,T,lowMotion){
    const sign=player?1:-1, step=(a,b)=>lowMotion?Number(t>=b):smooth(clamp((t-a)/(b-a)));
    const gather=step(0,.53),look=step(T.swap+.09,T.swap+.46)*(1-step(T.grab-.27,T.grab+.12));
    const lift=step(T.grab,T.attack+.33), jump=step(T.impact-.84,T.impact),land=step(T.impact,T.pose-.08);
    const reach=step(T.grab-.42,T.grab-.07)*(1-step(T.grab,T.grab+.28));
    const crouch=lowMotion?0:ease(t,T.impact-1.15,T.impact-.85)*(1-ease(t,T.impact-.85,T.impact-.61));
    const settle=lowMotion?0:Math.sin(Math.PI*ease(t,T.pose-.26,T.pose+.08));
    const flight=jump*(1-land),arc=lowMotion?0:Math.sin(Math.PI*(.62*jump+.38*land));
    const ready=lift*(1-jump),joy=step(T.pose-.14,T.pose+.39);
    const cheer=lowMotion?0:clamp((t-T.pose-.11*player)/1.28);
    const nod=lowMotion?0:Math.sin(Math.PI*clamp((t-T.swap)/.53));
    const x=interpolate(pose.x,sign*(1.08+.18*ready+.24*arc-.22*flight-.38*land),gather);
    const y=interpolate(pose.y,deckY,gather)+.13*nod+.1*flight+arc*(player?.38:.78)-.09*crouch-.08*settle
      +.23*Math.sin(Math.PI*smooth(clamp(cheer*2.4)));
    const z=interpolate(pose.z,3.75,gather)-(player?1.51:2.37)*flight;
    const active=t>=T.grab&&t<T.pose;
    const prepare=.25*step(T.grab,T.attack-.23)+(player?.3:.24)*step(T.attack-.23,T.attack+.39);
    const actionPhase=active?interpolate(interpolate(prepare,.63,jump),1,land):cheer;
    const facing=-sign*(.13+.57*look+(player?.16:.19)*ready+(player?.49:.8)*flight-.09*joy);
    const pickup=t>=T.swap&&t<T.grab?{
      origin:player?[.17,deckY+.16,4.1]:[-1.74,deckY+.16,3.63],yaw:.33,
      progress:step(T.swap+.23,T.grab),close:step(T.grab-.16,T.grab)
    }:null;
    return {...pose,x,y,z,size:interpolate(pose.size,1.73,gather),anchored:true,
      rx:-.14*nod+.17*reach+.15*flight+.19*crouch+.11*settle,ry:0,rz:sign*(.08*look+.06*ready+.12*arc-.055*joy),
      billboard:false,velocity:null,boarded:false,jump:arc,facing,moving:false,ground:gather===0,time:lowMotion?0:pose.time,lowMotion,
      heldWeapon:t>=T.swap?finaleWeapons[player]:undefined,pickup,humanHead:t>=T.swap,partAnchors:{},
      expression:t>=T.swap&&t<T.swap+.31?'shock':undefined,gaze:-sign*look,
      action:active?.84:0,actionPhase,motion:active?'strike':'cheer',mood:active?'action':'win'};
  }

  function victoryCamera(T,t,quiet){
    const frame={eye:[0,4.55,11.58],target:[0,2.67,1.82],fov:35};
    const pair={eye:[0,2.78,7.94],target:[0,2.39,3.75],fov:34};
    if(quiet)return T.pose&&t>=T.pose?pair:frame;
    const pan=(a,b,p)=>({eye:blend(a.eye,b.eye,p),target:blend(a.target,b.target,p),fov:interpolate(a.fov,b.fov,p)});
    const opening=pan(overviewFrame,frame,ease(t,0,.77));
    if(!T.swap){
      const swing=ease(t,T.bind,T.impact)*(1-ease(t,T.impact,T.duration));
      opening.eye[0]-=2.2*swing;
      opening.eye[2]-=1.3*swing;
      return pan(opening,{eye:[0,3.69,9],target:[0,2.4,3.6],fov:36},ease(t,T.impact+.25,T.duration));
    }
    const orbit=ease(t,T.swap,T.attack+.98);
    const close={eye:[-1.08+2.52*orbit,3.08-.65*orbit,8.32+.43*orbit],target:[0,2.51,3.74],fov:34};
    const restore=pan(opening,close,ease(t,T.launch+.43,T.swap+.21));
    const lift=ease(t,T.swap+.23,T.grab);
    const grasp=pan(restore,{eye:[.92,2.16,8.64],target:[.04,2.46,3.68],fov:32},lift);
    const chase=ease(t,T.grab,T.impact-.84);
    const wide=pan(grasp,{eye:[-2.22,3.66,10.52],target:[0,2.97,1.66],fov:36},chase);
    const strike=pan(wide,{eye:[1.26,3.27,8.85],target:[0,3.09,1.36],fov:33},ease(t,T.impact-.84,T.impact+.09));
    const pose=pan(pair,{eye:[-.61,2.08,7.66],target:[0,2.45,3.75],fov:33},ease(t,T.pose-.27,T.duration));
    return pan(strike,pose,ease(t,T.impact+.18,T.pose));
  }

  function finaleFlash(scene,t,T,lowMotion){
    const hit=t>=T.impact?clamp((t-T.impact)/.38):1, land=t>=T.swap?clamp((t-T.swap)/.5):1;
    const fade=lowMotion?0:ease(t,T.duration-.23,T.duration);
    const white=lowMotion?0:.49*(1-hit)**2, warm=lowMotion?0:.38*(1-land)**2;
    if(white<=0&&warm<=0&&fade<=0)return;
    scene.overlay(ctx=>{
      const {left,right,top,bottom}=window.Hell3D.playfieldBounds(ctx);
      ctx.save();
      if(white>0){ctx.fillStyle=`rgba(255,250,236,${white})`;ctx.fillRect(left,top,right-left,bottom-top);}
      if(warm>0){
        const cx=(left+right)/2,cy=top+(bottom-top)*.45,g=ctx.createRadialGradient(cx,cy,0,cx,cy,(right-left)*.6);
        g.addColorStop(0,`rgba(255,226,150,${warm})`);g.addColorStop(1,'rgba(255,226,150,0)');
        ctx.fillStyle=g;ctx.fillRect(left,top,right-left,bottom-top);
      }
      if(fade>0){ctx.fillStyle=`rgba(255,247,228,${.92*fade})`;ctx.fillRect(left,top,right-left,bottom-top);}
      ctx.restore();
    });
  }

  // 10/10 roll call: every restored part flashes once along the body, under a rising light column.
  function bodyRollCall(scene,pose,player,t,lowMotion){
    const tint=playerColors[player],{x,y,z,size}=pose;
    [[-.26,.64],[.26,.64],[0,.47],[-.11,.2],[.11,.2]].forEach(([dx,dy],k)=>{
      const age=lowMotion?.4:(t-.08-k*.11)/.35;
      if(age<0||age>1)return;
      const p=[x+dx*size,y+dy*size,z+.18];
      scene.ring(...p,.07+.26*age,.026*(1-age),glow(k===2?gold:tint,1),'xy',16);
      spark(scene,...p,.24*(1-age),cream);
    });
    const u=lowMotion?1:clamp(t/.95);
    if(u<1)scene.ink.tube([x,deckY+.03,z-.35],[x,deckY+.03+size*2.6*smooth(clamp(u*2.2)),z-.35],.09*(1-u)+.015,.01,glow(gold,.9),10);
    scene.ring(x,deckY+.05,z,.35+.9*u,.05*(1-u),glow(tint,1),'xz',28);
  }

  function recoverWeapon(scene,pose,i,t,T,quiet){
    const {hand,approach,tip}=pose.partAnchors.rightArm,tint=playerColors[i];
    if(t<T.grab){
      const [x,y,z]=approach;
      scene.ring(x,deckY+.04,z,.44,.032*(1-pose.pickup.progress),glow(tint),'xz',18);
      spark(scene,x,y,z,.16,tint);
      const {progress,origin}=pose.pickup;
      if(!quiet&&progress>0){
        const power=Math.sin(Math.PI*progress);
        const crest=blend(origin,approach,.46);crest[1]+=.23*progress;
        for(let strand=0;strand<2;strand++){
          let prev=origin;
          for(let j=1;j<=12;j++){
            const u=j/12;
            const p=bezier(origin,crest,approach,u);
            p[0]+=(strand?1:-1)*.085*Math.sin(Math.PI*u)*power;
            scene.ink.tube(prev,p,.041*power*(j-1)/12,.041*power*u,glow(strand?cream:tint,1),5);
            prev=p;
          }
        }
        starLight(scene,approach,tint,.72,.63*power);
        starLight(scene,tip,tint,.43,.54*power);
      }
    }else if(t<T.grab+.4){
      const age=quiet?.5:(t-T.grab)/.4;
      scene.ring(...hand,.1+.45*age,.035*(1-age),glow(tint),'xy',18);
      for(let k=0;k<6;k++){
        const a=k*tau/6+i;
        spark(scene,hand[0]+Math.cos(a)*.35*age,hand[1]+Math.sin(a)*.35*age,hand[2],.16*(1-age),k%2?cream:tint);
      }
    }
  }

  function trueFinale(scene,witch,actors,t,{timeline:T,heads},lowMotion){
    const models=window.HellDemoModels3D;
    const burst=[witch.x,witch.y+witch.size*.45,witch.z+.3];
    finaleFlash(scene,t,T,lowMotion);
    if(t<1)actors.forEach((pose,i)=>bodyRollCall(scene,pose,i,t,lowMotion));
    if(t>=T.swap&&t<T.grab+.4)actors.forEach((pose,i)=>recoverWeapon(scene,pose,i,t,T,lowMotion));
    if(t>=T.launch&&t<T.launch+.5){
      const age=clamp((t-T.launch)/.5);
      scene.ring(...burst,.4+age*1.6,.05*(1-age),glow(gold,1),'xy',24);
      scene.ring(...burst,.3+age*1.2,.04*(1-age),glow(mint,1),'xy',24);
    }
    if(t>=T.launch&&t<T.swap){
      const travel=lowMotion?Number(t>=T.swap-.35):smooth(clamp((t-T.launch)/(T.swap-T.launch)));
      actors.forEach((pose,i)=>{
        const home=headPoint(pose), peak=[(i?1:-1)*2.3,5.09,1.4];
        const [x,y,z]=bezier(burst,peak,home,travel);
        models.humanHead(scene,i,{x,y,z,size:pose.size,ry:lowMotion?0:(i?1:-1)*(1-travel)*tau,
          billboard:false,mood:'win',time:pose.time,lowMotion});
        scene.ring(x,y,z,pose.size*.32,.03,glow(playerColors[i]),'xy',16);
        if(!lowMotion)for(let k=1;k<=5;k++)
          spark(scene,...bezier(burst,peak,home,Math.max(0,travel-k*.05)),.16*(1-k*.15),i?mint:gold);
      });
    }
    if(t>=T.swap){
      const age=t-T.swap;
      actors.forEach((pose,i)=>{
        const head=headPoint(pose), sign=i?1:-1, tint=i?mint:gold;
        if(age<.4){
          const a=age/.4;
          scene.ring(...head,.25+a*.8,.05*(1-a),glow(tint,1),'xy',20);
          for(let k=0;k<(lowMotion?4:8);k++){
            const angle=k*tau/(lowMotion?4:8), r=.2+a*.7;
            spark(scene,head[0]+Math.cos(angle)*r,head[1]+Math.sin(angle)*r,head[2]+.1,.2*(1-a),k%2?cream:tint);
          }
        }
        if(age<.85&&heads?.[i]&&!lowMotion){
          const k=clamp(age/.85);
          const y=Math.max(deckY+.15,head[1]+1.4*k-2.6*k*k);
          // Same scale the object had as a head, so squat or wide forms do not balloon when knocked off.
          const fit=models.bounds(heads[i]),scale=Math.min(fit.sx,fit.sy)/.94;
          models.prop(scene,heads[i],{x:head[0]+sign*2.6*k,y,z:head[2]+.4*k,size:.42*pose.size*scale*(1-ease(k,.63,1)),
            rx:k*5,rz:sign*k*8});
        }
      });
    }
    if(t>=T.swap&&t<T.swap+.8)actors.forEach((pose,i)=>{
      const age=lowMotion?.5:(t-T.swap)/.8,head=headPoint(pose),tint=playerColors[i];
      scene.ink.tube([pose.x,deckY+.03,pose.z-.3],[pose.x,head[1]+2.2,pose.z-.3],.16*(1-age)+.02,.03*(1-age),glow(tint,.95),12);
      scene.ring(pose.x,deckY+.05,pose.z,.4+1.4*smooth(age),.06*(1-age),glow(cream,1),'xz',28);
    });
    if((t>=T.swap&&t<T.grab||t>=T.pose)&&!lowMotion)for(let k=0;k<18;k++){
      const fall=((t-T.swap)*.55+k*.137)%1,x=-2.6+5.2*((k*.618)%1),sway=.12*Math.sin(t*3+k);
      spark(scene,x+sway,deckY+3.4-3.2*fall,2.4+.9*((k*.37)%1),.10*(1-fall*.6),[gold,mint,cream,violet][k%4]);
    }
    if(t>=T.pose)actors.forEach((pose,i)=>{
      const tint=i?mint:gold, glowUp=lowMotion?1:smooth(clamp((t-T.pose)/.4));
      scene.roomLight.origins.set([pose.x+(i?.61:-.61),pose.y+1.46,pose.z-.71,4.8],i*4);
      scene.roomLight.colors.set(i?[.32,.91,1,1.92*glowUp]:[1,.63,.21,1.92*glowUp],i*4);
      starLight(scene,[pose.x+(i?.64:-.64),pose.y+.91,pose.z-.8],tint,1.12,.41*glowUp);
      scene.ring(pose.x,deckY+.04,pose.z,.55*glowUp,.04,glow(tint,1),'xz',22);
      if(!lowMotion)for(let k=0;k<4;k++){
        const rise=((t-T.pose)*.8+k*.25)%1, angle=k*tau/4+t;
        spark(scene,pose.x+Math.cos(angle)*.5,pose.y+rise*pose.size*1.2,pose.z+Math.sin(angle)*.5,.14*(1-rise),k%2?cream:tint);
      }
    });
  }

  function wardHUD(ctx,battle,ward,header){
    const {sectors,stage}=battle;
    const {left,right,top:y,bottom}=header;
    card(ctx,left,y,right-left,bottom-y,ward.tint,'#171425f4');
    const current=battle.turn?.to??stage;
    text(ctx,(battle.turn?(battle.turn.direction===1?'←  ':'→  '):'')+roomName(sectors,current),322,y+22,
      {size:20,align:'left',tint:cream,width:140});
    sectors.forEach((sector,i)=>{
      const x=515+53*i, color=rooms[i].accent;
      const paused=battle.interference?.parked===i;
      if(paused){
        ctx.fillStyle='#98edff';
        for(const dx of [-18,-13])ctx.fillRect(x+dx,y+8,3,10);
      }
      text(ctx,sector.shortName||rooms[i].name,x+(paused?5:0),y+13,{size:11,tint:paused?'#98edff':i===stage?cream:color});
      for(let j=0;j<sector.needed;j++){
        const px=x+(j-(sector.needed-1)/2)*15,py=y+33,gone=j<sector.complete;
        ctx.beginPath();
        ctx.moveTo(px,py-6);ctx.lineTo(px+5,py);ctx.lineTo(px,py+6);ctx.lineTo(px-5,py);ctx.closePath();
        ctx.fillStyle=gone?'#292335':color;ctx.fill();
        ctx.strokeStyle=gone?'#a78582':cream;ctx.lineWidth=1;ctx.stroke();
        if(gone){
          ctx.beginPath();ctx.moveTo(px+1,py-5);ctx.lineTo(px-2,py);ctx.lineTo(px+2,py+2);ctx.lineTo(px,py+6);
          ctx.strokeStyle=ward.tint;ctx.stroke();
        }
      }
    });
  }

  function dialogueBounds(ctx,{left,right,top,bottom}){
    const bubble=ctx.canvas.closest('.demo-room')?.querySelector('.witch-dialogue[data-anchored]:not([hidden])');
    if(!bubble)return null;
    const rect=bubble.getBoundingClientRect(), field=ctx.canvas.getBoundingClientRect();
    const x=p=>left+(p-field.left)*(right-left)/field.width;
    const y=p=>top+(p-field.top)*(bottom-top)/field.height;
    return {left:x(rect.left),right:x(rect.right),top:y(rect.top),bottom:y(rect.bottom)};
  }

  function leader(ctx,anchor,x,y,tint){
    if(Math.hypot(anchor.x-x,anchor.y-y)<=4)return;
    ctx.beginPath();
    ctx.moveTo(anchor.x,anchor.y);
    ctx.lineTo(x,y);
    ctx.strokeStyle=tint;ctx.lineWidth=1;
    ctx.stroke();
  }

  function boardLabels(ctx,scene,labels,{left,right},top,bottom) {
    const placed=[];
    for(const {value,point,tint,size,alpha=1,pop=false} of labels){
      const anchor=scene.project(point);
      if(!anchor.visible||alpha<=.02)continue;
      ctx.font='750 '+size+'px "Noto Sans KR", "Malgun Gothic", sans-serif';
      const width=Math.min(ctx.measureText(value).width,right-left-20),height=size/2+3;
      const x=clamp(anchor.x,left+width/2+10,right-width/2-10);
      const row=clamp(anchor.y,top,bottom);
      const blocked=placed.filter(p=>Math.abs(x-p.x)<(width+p.width)/2+6)
        .map(p=>[p.y-p.height-height,p.y+p.height+height]);
      const y=[row,...blocked.flat()].sort((a,b)=>Math.abs(a-row)-Math.abs(b-row))
        .find(candidate=>candidate>=top&&candidate<=bottom&&blocked.every(([lo,hi])=>candidate<=lo||candidate>=hi));
      if(y!==undefined)placed.push({value,tint,size,alpha,pop,width,height,anchor,x,y});
    }
    for(const {anchor,x,y,tint,alpha,pop} of placed){
      if(pop)continue;
      ctx.save();if(alpha<1)ctx.globalAlpha*=alpha;leader(ctx,anchor,x,y,tint);ctx.restore();
    }
    for(const {value,x,y,size,tint,width,alpha} of placed){
      ctx.save();if(alpha<1)ctx.globalAlpha*=alpha;text(ctx,value,x,y,{size,tint,width});ctx.restore();
    }
    return placed.map(p=>({left:p.x-p.width/2-3,right:p.x+p.width/2+3,top:p.y-p.height,bottom:p.y+p.height}));
  }

  const roomName=(sectors,i)=>sectors[i].branchId?sectors[i].shortName:rooms[i].name;

  function overlay(ctx,scene,battle,ward,labels,bounds,header,actors) {
    const {phase,stage,turn,sectors,spell,visitTime,visitLimit}=battle;
    const target=sectors[stage],finished=phase==='won'||phase==='finishing',lost=phase==='lost';
    const tint=finished?gold:lost?pink:turn?rooms[turn.to].accent:rooms[stage].accent;
    let heading;
    if(finished&&battle.trueEnding)return;
    if(finished){
      const {attack,impact}=window.HellDemoTransform3D.victoryTimeline;
      if(battle.endTime>=attack&&battle.endTime<impact)heading='합동 공격!';
    }
    else if(battle.interference?.warning==='turn'){
      const {direction,to}=battle.witchTalk,room=roomName(sectors,to);
      const paused=roomName(sectors,stage)+' 일시 정지';
      heading=direction===1?room+'  ←  '+paused:paused+'  →  '+room;
    }
    else if(turn?.forced)heading=roomName(sectors,turn.to)+'부터 도전!';
    else if(battle.interference?.target){
      const info=window.HellBranchGames.get(battle.interference.target);
      heading=phase==='omen'||spell?.fixAge<window.HellDemoB.fixTiming.bind?roomName(sectors,stage)+'  →  '+info.routeName:info.title;
    }
    else if(phase==='refit')heading=window.HellBranchGames.get(target.branchId).title;
    else if(phase==='countdown'&&battle.interference){
      heading=target.branchId?window.HellBranchGames.get(target.branchId).objective:
        stage===0&&battle.interference.rotations?'광차 이어 타기!':null;
    }
    else if(turn?.resuming)heading=roomName(sectors,turn.to)+' · 복귀!';
    else if(turn&&!battle.interference)heading=(turn.direction===1?'← ':'→ ')+roomName(sectors,turn.to);
    else if(phase==='closing')heading=roomName(sectors,stage)+' · 봉인 파괴!';
    else if(phase==='reward')heading='봉인 보상!';
    else if(ward.hit&&!spell)heading='봉인 균열';
    const {bottom}=bounds;
    const bubble=dialogueBounds(ctx,bounds);
    const y=header.top;
    const ground=Math.min(bottom-40,516);
    const strip=ground-28;
    const labelTop=y+57,labelBottom=strip-22;
    const playing=phase==='active'&&!target.cleared;
    const previewing=phase==='refit'||phase==='rewrite';
    if(previewing)swapCues(ctx,spell,ground,battle.reducedMotion??window.HellDisplay?.lowMotion);
    if(heading){
      const width=Math.min(previewing?198:388,Math.max(188,heading.length*16+30));
      card(ctx,480-width/2,ground,width,31,tint,'#161222ee');
      text(ctx,heading,480,ground+14,{size:16,width:width-20,tint:ward.hit||finished?gold:cream});
    }
    if(finished){
      if(sectors.every(sector=>sector.cleared)){
        card(ctx,302,y,356,37,gold,'#171425f4');
        text(ctx,'결계 돌파!',480,y+18,{size:21,tint:gold});
      }
      return;
    }
    wardHUD(ctx,battle,ward,header);
    if(!battle.interference&&phase==='active'&&visitLimit&&visitTime!==undefined){
      ctx.fillStyle='#593b62';ctx.fillRect(396,ground+26,168,3);
      ctx.fillStyle=tint;ctx.fillRect(396,ground+26,168*(1-clamp(visitTime/visitLimit)),3);
    }

    const avoid=boardLabels(ctx,scene,labels,bounds,labelTop,labelBottom);
    if(playing){
      const binding=spell?.fix&&(spell.holding??(spell.time<window.HellDemoTransform3D.timeline.bind));
      const guides=window.HellBranchGames3D;
      const cart=stage===0&&!target.branchId?window.HellCartHUD.trialGuide(target):null;
      avoid.push(header,{left:316,right:644,top:ground-33,bottom:ground+33});
      if(bubble)avoid.push(bubble);
      if(target.branchId||cart){
        const state=target.state;
        const hint=cart?cart.label:
          guides.teamLine(target.branchId,state);
        const title=binding?(spell.player+1)+'P  →  '+spell.result.name:hint;
        if(title&&!heading){
          card(ctx,386,ground-7,188,31,tint,'#161222ee');
          text(ctx,title,480,ground+8,{size:16,tint:cream,width:172});
        }
      }else if(stage===1){
        const x=bubble&&bubble.left+bubble.right<960?828:132;
        const y=Math.max(22,window.Hell3D.hudFloor(ctx,x-107,x+107)+19);
        window.HellDemoMineForge3D.forgeHUD(ctx,target,{x,y});
        avoid.push({left:x-107,right:x+107,top:y-19,bottom:y+19});
      }else if(stage===2){
        window.HellDemoPrison3D.status(ctx,target,ground+5,false);
      }
      if(binding)return;
      const prompts=cart?cart.prompts:
        target.branchId?guides.boardKeys(target):stage===2?window.HellDemoPrison3D.guidePrompts(target):
        stage===1?window.HellDemoMineForge3D.guidePrompts(target):target.prompts;
      const system=window.HellDemoTransform3D;
      const keys=prompts.map((prompt,i)=>!system.showPlayer(spell,i,true)?null:
        battle.waiting[i]?{key:(i?'ENTER':'SPACE'),release:true}:prompt);
      guides.guide(ctx,scene,actors,keys,avoid);
    }
  }

  // Preview both changes in one beat. The side and rim match the controls.
  // Use the actual low-poly loadout, so no extra instruction line is needed.
  const previewArt=new Map();
  function preview(ctx,form,i,x,y,size){
    const key=[window.Hell3D.faceArt?.(),i,form.id,form.level??0].join('/');
    let icon=previewArt.get(key);
    if(!icon){
      icon=document.createElement('canvas');
      icon.width=icon.height=120;
      window.HellDemoArt.portrait(icon.getContext('2d'),form,i);
      if(previewArt.size>=48)previewArt.delete(previewArt.keys().next().value);
      previewArt.set(key,icon);
    }
    ctx.drawImage(icon,x-size/2,y-size/2,size,size);
  }
  function swapCues(ctx,spell,ground,quiet){
    const t=spell.fixAge,{duration,bind}=window.HellDemoB.fixTiming;
    const enter=quiet?1:smooth(clamp(t/.28));
    const alpha=enter*(quiet?1:1-smooth(clamp((t-duration+.18)/.18)));
    if(alpha<.01)return;
    const pop=quiet?0:1-smooth(clamp(Math.abs(t-bind-.07)/.25));
    for(const {player:i,result} of spell.changes){
      const tint=playerColors[i],side=i?1:-1;
      const x=480+side*(182+18*(1-enter)),y=ground+4;
      ctx.save();ctx.globalAlpha*=alpha;ctx.translate(x,y);
      card(ctx,-75,-28,150,56,tint,'#161222f2');
      const from=spell.forms[i],before=side*30,after=side*-41;
      text(ctx,(i+1)+'P',side*59,0,{size:15,tint});
      ctx.save();ctx.globalAlpha*=.88-.55*ease(t,bind-.19,bind+.1);
      preview(ctx,from,i,before,0,34);ctx.restore();
      for(let j=0;j<2;j++){
        const lead=quiet?0:((t*2)%1)*4;
        const cx=side*(5-7*j-lead);
        ctx.strokeStyle=j?tint:cream+'9c';ctx.lineWidth=2.7;ctx.lineCap='round';
        ctx.beginPath();ctx.moveTo(cx+side*4,-6);ctx.lineTo(cx,0);ctx.lineTo(cx+side*4,6);ctx.stroke();
      }
      ctx.beginPath();ctx.arc(after,0,23+3*pop,0,tau);
      ctx.fillStyle=tint+'22';ctx.fill();
      if(pop>.08){ctx.strokeStyle=tint;ctx.lineWidth=2*pop;ctx.stroke();}
      const bound=t>=bind;
      preview(ctx,result,i,after,(bound?-7:0)-2*pop,(bound?36:44)+8*pop);
      if(bound)text(ctx,result.name,after,17,{size:12,tint,width:62});
      ctx.restore();
    }
  }

  function camera(stage,focus) {
    const board=boardFrames[stage];
    return {eye:blend(overviewFrame.eye,board.eye,focus),target:blend(overviewFrame.target,board.target,focus),
      fov:interpolate(overviewFrame.fov,board.fov,focus)};
  }

  function openingShot(t,quiet){
    const light=1-ease(t,.67,.96);
    const charge=quiet?0:ease(t,.42,.65)*(1-ease(t,.72,.92));
    const pull=ease(t,.36,1),arc=ease(t,0,.73);
    const eye=[-2.9+7.8*arc,2.52+1.44*arc,6.94+.64*arc];
    const target=[-1.16,3.23+.53*ease(t,0,.28)+.32*charge,0];
    return {t,quiet,light,charge,frame:quiet?overviewFrame:{
      eye:blend(eye,overviewFrame.eye,pull),target:blend(target,overviewFrame.target,pull),
      fov:interpolate(37,overviewFrame.fov,pull)
    }};
  }

  function openingTitle(ctx,{left,right,top,bottom},{t,light,quiet}){
    const reveal=ease(t,.07,.24),alpha=reveal*(1-ease(t,.61,.79));
    const veil=ctx.createRadialGradient(512,244,198,512,244,588);
    veil.addColorStop(0,'#240f4100');veil.addColorStop(1,'#140721db');
    ctx.save();ctx.globalAlpha*=light;ctx.fillStyle=veil;
    ctx.fillRect(left,top,right-left,bottom-top);ctx.restore();
    if(!alpha)return;
    ctx.save();ctx.globalAlpha*=alpha;
    ctx.translate(211,414+(quiet?0:(1-reveal)*19));
    const shade=ctx.createLinearGradient(-212,0,196,0);
    shade.addColorStop(0,'#150b25ac');shade.addColorStop(.55,'#231138db');shade.addColorStop(1,'#28133200');
    ctx.fillStyle=shade;ctx.fillRect(left-211,-49,430-left,97);
    for(const side of [-1,1]){
      const length=quiet?147:147*reveal;
      ctx.strokeStyle=gold;ctx.lineWidth=1.5;
      ctx.beginPath();ctx.moveTo(side*27,-44);ctx.lineTo(side*length,-44);
      ctx.lineTo(side*(length+13),-33);ctx.lineTo(side*(length+34),-33);
      ctx.moveTo(side*29,39);ctx.lineTo(side*(length+7),39);ctx.stroke();
    }
    ctx.fillStyle=gold;ctx.beginPath();
    ctx.arc(0,-49,18,-.23,Math.PI+.23);ctx.arc(0,-57,21,Math.PI-.63,.63,true);ctx.fill();
    ctx.save();ctx.translate(0,-55);ctx.scale(.53,1);ctx.rotate(Math.PI/4);ctx.fillRect(-6,-6,12,12);ctx.restore();
    for(let i=0;i<3;i++){
      ctx.save();ctx.translate((i-1)*15,39);ctx.rotate(Math.PI/4);
      ctx.fillStyle=rooms[i].accent;ctx.fillRect(-4,-4,8,8);ctx.restore();
    }
    const foil=ctx.createLinearGradient(0,-24,0,29);
    foil.addColorStop(0,cream);foil.addColorStop(.49,'#fff8cd');foil.addColorStop(1,'#ffad67');
    ctx.textAlign='center';ctx.textBaseline='middle';ctx.lineJoin='round';
    ctx.font='900 43px "Noto Serif KR", "Batang", serif';
    ctx.strokeStyle='#1d0a28';ctx.lineWidth=5;ctx.fillStyle=foil;
    ctx.strokeText('초승달의 마녀',0,3,294);ctx.fillText('초승달의 마녀',0,3,294);
    ctx.restore();
  }

  function draw(ctx,battle) {
    if((battle.phase==='won'||battle.phase==='lost')&&(battle.turn||battle.spell)){
      battle={...battle,rotation:Math.round(battle.rotation),turn:null,spell:null};
    }
    const lowMotion=battle.reducedMotion??battle.spell?.reducedMotion??(window.HellDisplay?.lowMotion??window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)??false;
    const {elapsed,rotation,sectors,phase,stage,turn,spell,closing,forms,impact,witchTalk,endTime=0}=battle;
    const {canvas,scene}=window.Hell3D.stage();
    const cinematic=phase==='won'||phase==='finishing';
    const system=window.HellDemoTransform3D, victory=system.victoryTimeline;
    const ward=wardState(battle);
    const focus=lowMotion?Number(phase!=='countdown'&&!battle.framing.overview):smooth(battle.framing.boardFocus);
    const casting=!lowMotion&&spell?.changes&&spell.rewrite;
    const surge=casting?smooth(clamp((spell.fixAge-.2)/1.27))*(1-smooth(clamp((spell.fixAge-1.48)/.56))):0;
    const shot=battle.entrance!=null?openingShot(battle.entrance,lowMotion):null;
    const wide=shot?.frame??camera(sectors[stage].branchId?2:stage,focus+.22*surge);
    if(!lowMotion&&(turn?.forced||turn?.resuming)){
      const follow=Math.sin(Math.PI*turn.progress)**2;
      wide.eye[0]+=turn.direction*2.76*follow;
      wide.eye[1]-=1.37*follow;
      wide.target[0]+=turn.direction*.52*follow;
    }
    if(!lowMotion&&spell&&phase==='spell'){
      const {cast,impact,lock,bind,duration}=system.timeline;
      const windup=ease(spell.time,0,cast)*(1-ease(spell.time,impact,lock));
      const lockOn=ease(spell.time,impact,bind)*(1-ease(spell.time,bind,duration));
      wide.eye[0]+=(spell.player?1:-1)*(1.57*windup-1.19*lockOn);
      wide.eye[1]-=1.84*windup+.64*lockOn;
      wide.target[2]+=1.12*lockOn;
      wide.fov-=2.65*windup+2.1*lockOn;
    }
    const finale=cinematic?battle.trueEnding:null, T=finale?.timeline;
    const impactAt=T?.impact??victory.impact;
    const kick=lowMotion?0:cinematic?(endTime>=impactAt?(1-clamp((endTime-impactAt)/.35))**2:0):
      phase==='active'||phase==='closing'?synergyKick(battle):0;
    const frame=cinematic?victoryCamera(T??victory,endTime,lowMotion):wide;
    if(kick){frame.eye[1]-=.22*kick;frame.eye[2]-=.42*kick;}
    scene.begin('witch-rotor',frame,elapsed);
    scene.lightCampaign?.('witch',[0,3.3,1.9],.70+.48*ward.anger+.41*ward.hit+(shot?.charge??0)*.48);
    machinery(scene,lowMotion?0:elapsed,rotation);
    arcaneSeal(scene,battle,lowMotion,ward);

    const angles=sectors.map(data=>(data.stage-rotation)*angleStep),labels=[];
    let toolTarget;
    const lingering = impact&&(phase==='turn'||phase==='spell'||phase==='closing');
    for(let i=0;i<sectors.length;i++){
      const data=sectors[i],active=i===stage&&phase==='active';
      const incoming=(turn?.to===i&&turn.progress>.28)||(i===stage&&phase==='active'&&battle.visitTime<.38);
      scene.ink.group({ry:angles[i]},()=>{
        const changing=i===stage&&spell?.rewrite,marked=i===stage&&battle.interference?.target;
        const age=changing?spell.fixAge-window.HellDemoB.fixTiming.bind:0;
        const shrink=changing&&!lowMotion?.09+.91*ease(Math.abs(age),0,.46):1;
        const parked=battle.interference?.parked===i;
        const target=buildSector(scene,{...data,forms},{
          active,shrink,twist:-Math.sign(age)*(1-shrink)*1.36,incoming:incoming||!!marked,closing:closing?.stage===i?closing.progress:0,
          elapsed:lowMotion||parked?0:elapsed,motion:mineMotion(battle,i,lowMotion),
          add:(value,point,tint,size,opts)=>labels.push({value,point:scene.ink.point(point),tint,size,alpha:opts?.alpha??1,pop:!!opts?.pop})
        });
        if(!cinematic&&phase!=='lost'){
          if(parked)wardClock(scene,battle,lowMotion);
          if(marked)runeWave(scene,battle,lowMotion);
        }
        if(active||closing?.stage===1&&i===1||lingering&&i===impact.stage){
          toolTarget=Array.isArray(target[0])?target.map(point=>scene.ink.point(point)):scene.ink.point(target);
        }
      });
    }
    let anchors;
    for(let i=0;i<sectors.length;i++){
      if(spell&&i===stage)anchors=shelves(scene,sectors[i],angles[i],spell);
      else shelves(scene,sectors[i],angles[i],null);
    }

    const recoil=cinematic?(lowMotion?Number(endTime>=impactAt):smooth(clamp((endTime-impactAt)/.43))):0;
    const fall=finale?(lowMotion?Number(endTime>=impactAt+.3):smooth(clamp((endTime-impactAt-.1)/.9))):0;
    const witch=centralWitch(scene,battle,recoil,ward,lowMotion,fall,shot);
    if(shot){
      scene.spotlight?.(witch,.39*shot.light);
      coronation(scene,witch,shot);
    }else if(finale&&!lowMotion){
      const glow=ease(endTime,T.launch,T.swap)*(1-ease(endTime,T.attack+.68,T.attack+1))+ease(endTime,T.impact+.32,T.pose);
      scene.spotlight?.({x:0,y:deckY,z:3.75,size:2.64},.31*glow);
    }
    if(!cinematic)breakEffect(scene,witch,battle,ward,angles,lowMotion);
    if(!cinematic&&(turn||spell||witchTalk?.kind==='turn'||witchTalk?.kind==='curse'))deckWave(scene,witch,battle,angles,lowMotion);
    if((turn||witchTalk?.kind==='turn')&&!spell&&!cinematic)turnEffect(scene,witch,battle,angles,lowMotion);

    const actors=[0,1].map(index=>{
      const pose=actorStage(battle,index,lowMotion);
      pose.mood=reaction(battle,index)??pose.mood;
      pose.size=window.HellDemoModels3D.chamberSize(forms[index],pose.size);
      if(closing){
        const exit=smooth(clamp(closing.progress*2.1)), angle=angles[closing.stage];
        const lift=lowMotion?Number(closing.progress>0):smooth(clamp(closing.progress*4.4));
        const [x,y,z]=orient(exitSpot(index),angle);
        return {...pose,x:interpolate(pose.x,x,exit),y:interpolate(pose.y,y,lift),
          z:interpolate(pose.z,z,exit),moving:exit>0&&exit<1,ground:!lift};
      }
      return finale?trueActor(pose,index,endTime,T,lowMotion):cinematic?victoryActor(pose,index,endTime,lowMotion):pose;
    });
    const markGround=stage!==1||phase!=='active'||sectors[stage].state.phase!=='strike';
    actors.forEach((pose,index)=>drawActor(scene,pose,forms[index],system.showPlayer(spell,index,true),markGround));
    if(cinematic){
      if(finale)trueFinale(scene,witch,actors,endTime,finale,lowMotion);
      else actors.forEach(pose=>system.victoryShift(scene,pose,endTime,lowMotion));
      victoryAttack(scene,witch,actors,endTime,lowMotion,T??victory);
    }
    const fx=window.HellRunawayCart3D;
    if(!cinematic)fx?.freezeAura(scene,[0,floor+.06,0],inner+.3,battle.timeFreeze,elapsed,lowMotion);
    const branchBoard=!!sectors[stage].branchId;
    if(stage===1&&!branchBoard&&toolTarget&&(phase==='active'||phase==='closing'))
      window.HellDemoMineForge3D.forgeEffects(scene,sectors[stage],actors,toolTarget,elapsed,closing?closing.progress*.90:0,
        {scale:window.HellDemoB.forgeLayout.boardScale,lowMotion});
    if(phase==='active'&&stage===2&&!branchBoard)
      window.HellDemoPrison3D.effects(scene,sectors[stage],forms,actors,toolTarget,elapsed,{scale:prisonScale,lowMotion});
    if(lingering&&toolTarget&&impact.stage===2&&!sectors[2].branchId){
      const data={...sectors[impact.stage],actors:impact.actors};
      const anchors=impact.actors.map((_,i)=>putActor(actorPose(data,i,impact.at),angles[impact.stage]));
      const faded=impact.tools.map((tool,i)=>({...tool,id:forms[i]?.id??tool.id,engaged:false,progress:0,fired:tool.fired*impact.fade}));
      window.HellToolEffects3D?.draw(scene,faded,anchors,toolTarget,elapsed,{mode:data.soul?'soul':undefined,scale:prisonScale,lowMotion});
    }
    if(spell){
      if(phase==='active'&&!system.showPlayer(spell,spell.player,true)){
        const pose=actors[spell.player],height=pose.ground?floor+.044:pose.y+.015;
        scene.ring(pose.x,height,pose.z,pose.size*.27,.018,glow(playerColors[spell.player],.64),'xz',14);
      }
      for(const target of spell.changes??[spell]){
        const effect=spell.changes?{...spell,...target,focusId:target.result.id}:spell;
        system.draw(scene,effect,{actors,anchors,witch,manifest:false,live:true,witchTalk});
        curseBind(scene,actors[effect.player],effect,lowMotion);
      }
    }

    scene.end();
    ctx.save();
    window.Hell3D.present(ctx,canvas);
    const bounds=window.Hell3D.playfieldBounds(ctx),left=302,right=658;
    if(shot){
      openingTitle(ctx,bounds,shot);
      ctx.restore();
      return;
    }
    const top=Math.max(bounds.top+10,window.Hell3D.hudFloor(ctx,left,right)+6);
    const header={left,right,top,bottom:top+43};
    const head=scene.project(witch.head);
    if(witchTalk){
      const dialogue=window.HellWitchDialogue;
      const faces=actors.flatMap((pose,i)=>system.showPlayer(spell,i,true)?
        [system.actorFaceBounds(scene,forms[i],pose)]:[]);
      dialogue.anchor(ctx,head,[dialogue.faceBounds(scene,witch.face),...faces],header);
    }
    const board=sectors[stage];
    if(phase==='active'&&fx&&board.branchId==='lanternLabyrinth'&&!board.cleared&&window.HellBranchGames3D?.sectorLights){
      // A lighter veil than the standalone room: the lantern's pools stay readable while the witch stays lit.
      const lights=window.HellBranchGames3D.sectorLights(scene,{...board,forms},angles[stage]);
      if(head.visible)lights.push({x:head.x,y:head.y+40,r:120});
      fx.darkVeil(ctx,lights,.5);
    }else if(phase==='active'&&fx&&!board.branchId&&(board.parts?.[1]?.mutation??board.state?.mutations?.[1])==='lantern'){
      const lights=[...actors.map((pose,i)=>[pose.x,pose.y+.5,pose.z,i?95:70]),[...orient([0,floor+.4,5.0],angles[stage]),110]]
        .map(([x,y,z,r])=>({...scene.project(x,y,z),r})).filter(p=>p.visible);
      fx.darkVeil(ctx,lights,.35);
    }
    overlay(ctx,scene,battle,ward,labels,bounds,header,actors);
    if(!cinematic)fx?.timeFreezeOverlay(ctx,battle.timeFreeze,elapsed,lowMotion);
    ctx.restore();
  }

  window.HellDemoWitch3D=Object.freeze({draw,buildEnvironment,buildSector,buildShelves:shelves,reaction});
})();
