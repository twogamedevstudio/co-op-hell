(() => {
  'use strict';

  const tau = 2*Math.PI, angleStep = tau/3;
  const inner = 2.06, rim = 7.43, floor = .40;
  const gold = '#ffd396', mint = '#8bfadc', pink = '#ff8fbe', cream = '#fff2de', violet = '#cb96ff';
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

  function cue(prompt,fallback) {
    if(!prompt)return fallback;
    if(!prompt.key)return prompt.label;
    return prompt.key+(prompt.hold?' 유지':'')+' · '+prompt.label;
  }

  function crystal(scene,x,z,y,size,tint,time=0) {
    const c=[x,y,z],tip=[x+.09*size,y+size,z-.06*size];
    scene.ink.tube(c,[x,y+size*.28,z],size*.09,size*.32,tint,6);
    scene.ink.tube([x,y+size*.28,z],tip,size*.32,0,tint,6);
    if(time)spark(scene,tip[0],tip[1]+.21+.048*Math.sin(time*4),tip[2],.11,violet);
  }

  const tracks=[4.13,4.91,5.70];
  function tunnel(scene,x,y,z) {
    scene.box(x,y+.32,z,.79,.64,.31,'#292239');
    scene.box(x,y+.34,z+.17,.54,.58,.05,'#181827');
    for(let j=0;j<7;j++){
      const a=j*Math.PI/6;
      scene.box(x+Math.cos(a)*.41,y+.56+Math.sin(a)*.36,z,.23,.25,.32,'#675776',0,0,-a);
    }
  }

  function mine(scene,data,active,time,add) {
    const {mode=0,state={}}=data;
    const target=(state.flash ? state.served : state.target)??1, lane=state.lane??1;
    for(const [x,z,s] of [[-.85,3.35,1.28],[.76,3.28,.72],[-1.62,3.66,.78],[2.42,4.75,1.20],[2.89,5.40,.64],[-3.50,5.98,1.32],[3.70,5.85,.77]]){
      disk(scene,x,floor,z,s*.43,s*.29,s*.27,'#413454',7);
      crystal(scene,x,z,floor+.13,s,glow('#8e75df',active?.54:.31),active?time:0);
      crystal(scene,x+.24,z+.12,floor+.10,s*.52,'#b4a9e5');
    }
    tunnel(scene,.18,floor,3.24);
    for(let i=0;i<3;i++){
      const z=tracks[i],chosen=active&&i===lane,goal=active&&i===target;
      const width=3.10+i*.43, rail=chosen?glow(mint,.70):'#9382a6';
      for(let j=0;j<7;j++){
        const x=(j-3)*width/7;
        scene.box(x,floor+.044,z,.13,.075,.64,'#6e4e67');
      }
      for(const side of [-1,1])scene.box(0,floor+.108,z+side*.21,width,.064,.045,rail);
      if(i===target){
        marker(scene,width*.39,z,.37,goal?gold:lilac,goal,time);
        window.HellDemoModels3D.prop(scene,['crystal','key','barrel'][mode],{
          x:width*.40,y:floor+.12,z,size:.43,ry:goal?time*.65:0,reveal:active?1:.61
        });
        if(goal&&data.prompt?.anchor!=='target')add(mode===0?'수정':mode===1?'봉인함':'광석 통',[width*.40,floor+.81,z],gold,15);
      }
    }
    const load=state.phase==='load' ? clamp(state.lockAge/(state.travel??.62)) : state.phase==='catch'?1:mode===1?clamp(state.charge??0):0;
    const cartX=-1.57+2.12*(state.flash?1:load)+Math.max(0,state.drift??0)*.71;
    const railZ=tracks[state.flash?target:lane];
    window.HellDemoModels3D.prop(scene,'cart',{x:cartX,y:floor+.113,z:railZ,size:.76,ry:Math.PI*.5,reveal:active?1:.68});
    if(active){
      const prompt=data.prompt;
      const cueX=prompt?.anchor==='target'?1.64:cartX;
      if(state.miss>0)add(state.notice||'정차선을 지났어요',[cueX,floor+1.15,railZ],pink,16);
      else if(state.flash>0)add('화물 적재 완료',[cartX,floor+1.07,railZ],gold,16);
      else if(prompt)add(cue(prompt),[cueX,floor+1.17,railZ],playerColors[prompt.player]??cream,16);
      const gain=state.meter??state.charge??load;
      if(gain>.02)meter(scene,cartX,floor+.73,railZ,gain,state.window&&gain<.30?pink:gold);
    }
    return [cartX,floor+.56,railZ];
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
    const names=['달','별','왕관'],tool=['anvil','bucket','crystal'][mode];
    for(let i=0;i<3;i++){
      const x=stations[i],z=4.89+Math.abs(x)*.08,selected=active&&i===state.lane,goal=active&&i===target;
      const heat=goal?clamp(state.heat??0):.10;
      furnace(scene,x,3.84+Math.abs(x)*.28,heat,goal);
      marker(scene,x,z,.58,goal?gold:mint,selected||goal,time);
      window.HellDemoModels3D.prop(scene,tool,{x,y:floor+.12,z,size:.52,ry:mode===1?-.20:0,reveal:active?1:.65});
      if(active)add(names[i],[x,floor+.27,z+.72],goal?gold:selected?mint:cream,14);
      if(goal){
        const prompt=data.prompt,value=state.meter??heat;
        if(state.miss>0)add(state.notice,[x,floor+1.15,z],pink,16);
        else if(state.flash>0)add('세공 완료',[x,floor+1.07,z],gold,16);
        else if(prompt)add(cue(prompt),[x,floor+1.24,z],playerColors[prompt.player]??gold,16);
        if(value>.02)meter(scene,x,floor+.71,z,value,state.window&&value<.30?pink:gold);
      }
    }
    for(const side of [-1,1]){
      disk(scene,side*3.20,floor,5.5,.35,.30,.23,'#343044',8);
      window.HellDemoModels3D.prop(scene,side===1?'bellows':'tongs',{x:side*3.20,y:floor+.23,z:5.5,size:.57,ry:side*.43,reveal:active?1:.59});
    }
    const station=stations[target];
    return [station,floor+.60,4.89+Math.abs(station)*.08];
  }

  function prisonPoint(point) {
    return [(point[0]-480)/87,floor+.034,4.29+(point[1]-220)/185*2.10];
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
    const {mode=0,state={},pads=[[296,253],[664,358]],near=[false,false]}=data;
    const bars=state.flash>0,goals=bars&&state.released?state.released:pads;
    cell(scene,0,3.65,bars);
    cell(scene,-1.54,4.08,false);
    cell(scene,1.54,4.08,false);
    for(const side of [-1,1]){
      disk(scene,side*2.62,floor,4.88,.23,.17,.52,'#4b4d67',8);
      spark(scene,side*2.62,floor+.72,4.88,.39,side===1?gold:mint);
      window.HellDemoModels3D.prop(scene,'chain',{x:side*2.29,y:floor+.32,z:4.06,size:.59,rz:side*.29,reveal:active?.84:.55});
    }
    const names=state.labels??data.mission?.targets??['쇠가로대','빗장'];
    const actions=state.actions??data.mission?.actions??names;
    const progress=mode===2?(state.latch?.[0]??0)/2.5:state.hold??0;
    const tools=[];
    for(let i=0;i<2;i++){
      const point=prisonPoint(goals[i]),[x,y,z]=point,tint=playerColors[i],ready=state.ready?.[i]||state.latch?.[i]>0;
      const bright=state.error>0&&state.errorPlayer===i?pink:tint;
      marker(scene,x,z,.48,bright,active,time,y);
      tools.push(prisonMechanism(scene,point,i,mode,mode===2?Number(progress>0||bars):progress,bars,bright));
      if(!active)continue;
      const key=i?'ENTER':'SPACE',prompt=data.prompt?.player===i?data.prompt:null;
      const instruction=prompt?cue(prompt):near[i]&&ready?key+' · '+actions[i]:names[i];
      add(bars&&i===0?'철문 해제':instruction,[x,y+.23,z+.51],bright,15);
      if(ready||bars)beam(scene,tools[i],[0,floor+.70,3.96],tint,time,.029);
    }
    if(mode===2&&(progress>0||bars)){
      const travel=bars?1:smooth(clamp((1-progress)*4.8));
      const [x,y,z]=blend(tools[0],tools[1],travel);
      const arc=.13+.49*Math.sin(travel*Math.PI);
      window.HellDemoModels3D.prop(scene,'key',{x,y:y+arc,z,size:.37,rz:-.8+travel*.92});
    }
    if(active&&progress>.02)meter(scene,0,floor+1.36,3.98,progress,mode===2?gold:mint);
    return tools;
  }

  const hardware=[mine,forge,prison];
  function buildSector(scene,data,{active=false,incoming=false,elapsed=0,add=()=>{}}={}) {
    wedge(scene,data,active,incoming,elapsed);
    return hardware[data.stage](scene,data,active,elapsed,add);
  }

  function actorPose(data,player,time,mood='idle') {
    const actor=data.actors?.[player]??{x:player?.77:.23,y:.84};
    const x=(actor.x-.50)*(data.stage===2?654/87:6.8);
    const z=data.stage===2?4.29+(actor.y*187-2)/185*2.10:4.66+actor.y*2.05;
    const action=Number(actor.action)||0;
    return {
      x,y:floor+.043,z,size:1.49,player,time,action,
      mood:mood==='idle'&&action>0?'action':mood,
      moving:actor.moving,ry:player===0?.10:-.10
    };
  }

  function putActor(pose,angle) {
    const [x,y,z]=orient([pose.x,pose.y,pose.z],angle);
    return {...pose,x,y,z};
  }

  function actorStage(battle,index,lowMotion) {
    const {sectors,turn,stage,elapsed,phase,rotation,spell}=battle;
    const terminal=phase==='lost'?'lose':phase==='finishing'||phase==='won'?'win':'idle';
    const actorTime=spell?(spell.reducedMotion?0:elapsed-spell.time):elapsed;
    if(!turn){
      const data=spell?.actors?{...sectors[stage],actors:spell.actors}:sectors[stage];
      return putActor(actorPose(data,index,actorTime,terminal),(stage-rotation)*angleStep);
    }

    const from=actorPose(sectors[turn.from],index,elapsed,terminal);
    const to=actorPose(sectors[turn.to],index,elapsed,terminal);
    const t=turn.progress, ease=smooth(t);
    const a=(turn.from-rotation)*angleStep,b=(turn.to-rotation)*angleStep;
    const movingFrom=putActor(from,a),movingTo=putActor(to,b);
    const [x,,z]=blend([movingFrom.x,movingFrom.y,movingFrom.z],[movingTo.x,movingTo.y,movingTo.z],ease);
    const sway=lowMotion?0:.26*Math.sin(t*Math.PI);
    return {
      ...from,x:interpolate(x,interpolate(from.x,to.x,ease),.87*Math.sin(t*Math.PI)),
      y:from.y+sway,z:interpolate(z,interpolate(from.z,to.z,ease),.83*Math.sin(t*Math.PI)),
      moving:t>.02&&t<.98,action:0
    };
  }

  function drawActor(scene,pose,form,visible) {
    if(!visible)return;
    const tint=playerColors[pose.player],padY=floor+.044;
    scene.ring(pose.x,padY,pose.z,.38,.026,glow(tint,.7),'xz',15);
    const feet=[pose.x,padY+.035,pose.z+.394];
    scene.ink.tube(feet,[feet[0],feet[1],feet[2]+.096],.062,.004,glow(tint),4);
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

  function centralWitch(scene,battle,finale) {
    const {elapsed,phase,turn,spell,visitTime}=battle;
    const arrival=turn ? smooth(clamp((turn.progress-.20)/.73)) : visitTime===undefined||phase!=='active'?0:(1-clamp(visitTime/.53));
    const defeat=phase==='lost';
    const recoil=smooth(clamp((finale-.33)/.62));
    const cast=spell?Math.sin(Math.PI*clamp((spell.time-.20)/1.23)):Math.max(arrival*.95,defeat?.65:0);
    const pose={
      x:-recoil*.27,y:.84+recoil*.26,z:-.22-recoil*.44,size:3.98-recoil*.62,
      action:cast,rx:recoil*.10,ry:turn?Math.sin(turn.progress*Math.PI)*.23*(turn.direction===-1?-1:1):0,
      rz:-recoil*.47,time:spell?.reducedMotion?.9:elapsed
    };
    const radius=1.67+.21*cast;
    scene.ring(0,3.00,-.83,radius,.033,glow(violet,.71),'xy',32);
    scene.ring(0,3.00,-.87,radius*.86,.019,glow('#b573d4',.57),'xy',26);
    for(let i=0;i<8;i++){
      const a=i*tau/8+elapsed*.22;
      spark(scene,Math.cos(a)*radius,3.00+Math.sin(a)*radius,-.72,.10+.024*(i%2),i%2?gold:violet);
    }
    window.HellDemoModels3D.witch(scene,pose);

    // Normalized position of the hovering crystal above the Blender model's raised hand.
    const pulse=Math.sin(pose.time*3.8),yaw=pose.ry+Math.atan2(scene.eye[0]-pose.x,scene.eye[2]-pose.z)+.09*Math.sin(pose.time*2.6)+.10*cast;
    let hand;
    scene.ink.group({
      x:pose.x,y:pose.y+pose.size*(.023+.018*pulse+.034*cast),z:pose.z,
      rx:pose.rx-.06*cast,ry:yaw,rz:pose.rz+.035*pulse-.10*cast,
      sx:pose.size,sy:pose.size,sz:pose.size
    },()=>{hand=scene.ink.point([.252,.646,.10]);});
    return {...pose,hand};
  }

  function turnEffect(scene,witch,battle,angle,lowMotion) {
    const {turn,phase,stage,elapsed,visitTime=.43}=battle;
    if(phase!=='turn'&&(phase!=='active'||visitTime>.43))return;
    const t=turn?.progress??1,cast=turn?clamp((t-.34)/.43):1;
    const tint=rooms[turn?.to??stage].accent;
    const charge=(turn?.progress??0)<.78?cast:turn?1-clamp((t-.78)/.22)*.45:1-clamp(visitTime/.43);
    const {hand}=witch,target=polar(5.28,floor+.08,angle);
    const [x,y,z]=target;
    if(charge>.02){
      spark(scene,...hand,.30+.13*charge,cream);
      scene.ring(...hand,.149+.135*charge,.024,glow(tint,.63),'xy',14);
    }
    if(t>=.73) {
      const reach=turn?smooth(clamp((t-.73)/.17)):1;
      beam(scene,hand,blend(hand,target,reach),tint,lowMotion?0:elapsed,.059*charge);
      scene.ring(x,y+.036,z,.34+reach*.49,.032*charge,glow(tint),'xz',22);
      if(!lowMotion)scene.ring(x,y+.085,z,.52+reach*.62,.017*charge,glow(cream),'xz',20);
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

  function overlay(ctx,scene,battle,labels,angles) {
    const {phase,stage,turn,sectors,spell,totalDone,totalNeeded,visitTime,visitLimit}=battle;
    const target=sectors[stage],finished=phase==='won'||phase==='finishing',lost=phase==='lost';
    const tint=finished?gold:lost?pink:turn?rooms[turn.to].accent:rooms[stage].accent;
    let heading=rooms[stage].name+' · '+target.rule;
    if(finished)heading='세 결계 해제 · 마녀의 주문 반격';
    else if(lost)heading='마녀의 결계가 닫혔어요';
    else if(turn)heading=(turn.direction===1?'왼쪽':'오른쪽')+'으로 회전 · '+rooms[turn.to].name;
    else if(spell)heading=spell.time>=window.HellDemoTransform3D.timeline.bind?'새 규칙 · '+target.rule:'마녀의 리버스 인외 빔';
    const total=totalDone??sectors.reduce((sum,data)=>sum+(data.complete??data.state.complete??0),0);
    const need=totalNeeded??sectors.reduce((sum,data)=>sum+data.needed,0);
    card(ctx,278,10,404,41,tint);
    ctx.beginPath();ctx.moveTo(296,31);ctx.lineTo(306,27);ctx.lineTo(306,35);ctx.closePath();
    ctx.fillStyle=tint;ctx.fill();
    text(ctx,heading,315,31,{size:18,align:'left'});
    ctx.fillStyle='#72557e';ctx.fillRect(606,18,1,24);
    text(ctx,total+' / '+need,642,31,{size:15,tint});
    if(!turn&&!spell&&!finished&&!lost&&visitLimit&&visitTime!==undefined){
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
      plaque(ctx,point,sectors[i],front);
    }
    if(spell&&spell.time>=window.HellDemoTransform3D.timeline.bind){
      text(ctx,(spell.player+1)+'P · '+spell.result.name,480,512,{size:18,tint:playerColors[spell.player]});
    }
  }

  function camera(battle,lowMotion,finale) {
    if(lowMotion)return {eye:[1.41,11.38,15.57],target:[.12,.46,1.42],fov:39.2};
    const {turn,spell,visitTime=0,stage,sectors}=battle;
    const wideEye=[.79,12.29,16.37],wideTarget=[.03,.52,.91];
    const progress=smooth(clamp((visitTime-.13)/1.43));
    let zoom=progress, arc=0;
    if(turn){
      zoom*=1-smooth(clamp(turn.progress/.58));
      arc=turn.direction*Math.sin(turn.progress*Math.PI)*.66;
    }else if(spell){
      const unfold=smooth(clamp(spell.time/.85)),exit=smooth(clamp((spell.time-4.49)/.91));
      zoom=interpolate(zoom,.60,unfold)*(1-exit);
    }
    const players=spell?.actors??sectors[stage].actors;
    const lead=players?.length===2?clamp((players[0].x+players[1].x-1)*1.55,-.62,.62):0;
    const depth=players?.length===2?(players[0].y+players[1].y-1)*.31:0;
    const release=smooth(finale);
    const focus=blend(wideTarget,[.24+lead,.69,1.62+depth],zoom);
    const eye=blend(wideEye,[2.36+lead*.9,10.76,14.33],zoom);
    eye[0]+=arc;
    eye[1]+=.37*Math.abs(arc)-release*.19;
    eye[2]+=.30*Math.abs(arc)-release*.62;
    focus[0]+=arc*.20;
    focus[2]-=release*.36;
    return {eye,target:focus,fov:interpolate(39.9,38.0,zoom)};
  }

  function draw(ctx,battle) {
    if((battle.phase==='won'||battle.phase==='lost')&&(battle.turn||battle.spell)){
      battle={...battle,rotation:Math.round(battle.rotation),turn:null,spell:null};
    }
    const lowMotion=battle.reducedMotion??battle.spell?.reducedMotion??window.matchMedia?.('(prefers-reduced-motion: reduce)').matches??false;
    const {elapsed,rotation,sectors,phase,stage,turn,spell,forms,impact,endTime=0,finaleDuration=1.45}=battle;
    const {canvas,scene}=window.Hell3D.stage();
    const cinematic=phase==='won'||phase==='finishing',finale=cinematic?clamp(endTime/finaleDuration):0;
    scene.begin('witch-rotor',camera(battle,lowMotion,finale),elapsed);
    scene.lightCampaign?.('witch');
    machinery(scene,lowMotion?0:elapsed,rotation);

    const angles=sectors.map(data=>(data.stage-rotation)*angleStep),labels=[];
    let toolTarget;
    const lingering = impact&&(phase==='turn'||phase==='spell'||phase==='finishing');
    for(let i=0;i<sectors.length;i++){
      const data=sectors[i],active=i===stage&&phase==='active';
      const incoming=(turn?.to===i&&turn.progress>.28)||(i===stage&&phase==='active'&&battle.visitTime<.38);
      scene.ink.group({ry:angles[i]},()=>{
        const target=buildSector(scene,data,{
          active,incoming,elapsed:lowMotion?0:elapsed,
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

    const witch=centralWitch(scene,battle,finale);
    if(!spell&&!cinematic)turnEffect(scene,witch,battle,angles[turn?.to??stage],lowMotion);
    if(cinematic)ending(scene,finale,elapsed,lowMotion,angles);

    const system=window.HellDemoTransform3D;
    const actors=[0,1].map(index=>{
      const pose=actorStage(battle,index,lowMotion);
      if(!cinematic)return pose;
      const walk=smooth(clamp(finale/.61));
      return {...pose,x:interpolate(pose.x,index===0?-1.90:1.90,walk),z:interpolate(pose.z,6.0,walk),
        moving:walk>0&&walk<1,y:pose.y+(lowMotion?0:.21*Math.sin(walk*Math.PI))};
    });
    actors.forEach((pose,index)=>drawActor(scene,pose,(spell?.forms??forms)[index],system.showPlayer(spell,index)));
    const tools=sectors[stage].tools??battle.tools;
    if(phase==='active'&&tools)window.HellToolEffects3D?.draw(scene,tools,actors,toolTarget,elapsed);
    if(lingering&&toolTarget){
      const data={...sectors[impact.stage],actors:impact.actors};
      const anchors=impact.actors.map((_,i)=>putActor(actorPose(data,i,impact.at),angles[impact.stage]));
      const faded=impact.tools.map(tool=>({...tool,engaged:false,progress:0,fired:tool.fired*impact.fade}));
      window.HellToolEffects3D?.draw(scene,faded,anchors,toolTarget,elapsed);
      const points=Array.isArray(toolTarget[0])?toolTarget:[toolTarget];
      for(const [x,y,z] of points)spark(scene,x,y+.13,z,(lowMotion?.17:.28)*impact.fade,rooms[impact.stage].accent);
    }
    if(spell)system.draw(scene,spell,{actors,anchors,witch,manifest:false});

    scene.end();
    ctx.save();
    window.Hell3D.present(ctx,canvas);
    overlay(ctx,scene,battle,labels,angles);
    ctx.restore();
  }

  window.HellDemoWitch3D=Object.freeze({draw,buildEnvironment,buildSector,buildShelves:shelves});
})();
