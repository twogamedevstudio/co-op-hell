(() => {
  'use strict';

  const ink = '#242033', iron = '#554960', steel = '#adb3bf', brass = '#bd8a59';
  const oak = '#745141', cream = '#fff2db', mint = '#81efcf', gold = '#ffd08a';
  const lilac = '#d7a1fa', rose = '#ffaf99';
  const rails = [-2.35, 0, 2.35];
  const laneNames = ['상', '중', '하'];
  const limit = (n, lo, hi) => Math.min(hi, Math.max(lo, n));
  const mix = (from, to, fraction) => from + (to-from)*fraction;
  const glow = (color, emissive = .75) => ({color, emissive});
  const memory = new WeakMap();

  function smoothed(state, target) {
    let step = memory.get(state);
    if (!step || state.elapsed < step.time) step = {position:target,time:state.elapsed};
    const dt = limit(state.elapsed-step.time,0,.15);
    const next = mix(step.position,target,1-Math.exp(-dt*16));
    memory.set(state,{position:next,time:state.elapsed});
    return next;
  }

  function heroes(scene, forms, actors, transform, upgrade) {
    const models = window.HellDemoModels3D, effects = window.HellDemoTransform3D;
    actors.forEach((actor,player)=>{
      if (transform && effects && !effects.showPlayer(transform,player)) return;
      if (upgrade) window.HellDemoUpgrade3D.drawHero(scene,upgrade,{...actor,player});
      else if (models) models.hero(scene,forms[player],{player,...actor});
      else scene.hero(player?'wand':'sword',actor);
    });
  }

  function prop(scene, id, x, y, z, size, options = {}) {
    const shared = window.HellDemoModels3D;
    if (shared && window.HellDemoMeshes?.[id]) {
      shared.prop(scene,id,{x,y,z,size,...options});
    } else if (window.HellModels?.kinds.includes(id)) {
      scene.model(id,{x,y:y+size*.42,z,scale:size,...options});
    }
  }

  function shelf(scene, items, transform) {
    const effects = window.HellDemoTransform3D;
    const anchors = {};
    for (const {id,x,y,z,size,ry,rz} of items) {
      anchors[id] = {x,y,z,size,ry,rz};
      if (transform && effects && !effects.showProp(transform,id)) continue;
      const options = {ry,rz};
      if (transform && effects) {
        options.reveal = effects.propReveal(transform,id);
        options.outline = effects.propOutline(transform,id);
      }
      prop(scene,id,x,y,z,size,options);
    }
    return anchors;
  }

  function tags(ctx, points) {
    ctx.save();
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'center';
    for (const {x,y,label,color,size = 16,strong = false} of points) {
      if (!Number.isFinite(x) || !Number.isFinite(y)) continue;
      ctx.font = '800 '+size+'px "Noto Sans KR", "Malgun Gothic", sans-serif';
      const w = ctx.measureText(label).width + 24, h = size+13;
      const edge = limit(x,w/2+4,956-w/2), height = limit(y,20,513);
      ctx.beginPath();
      ctx.roundRect(edge-w/2,height-h/2,w,h,7);
      ctx.fillStyle = strong ? '#372249f5' : '#261c34eb';
      ctx.strokeStyle = strong ? color : '#c0a2d27d';
      ctx.lineWidth = strong ? 1.6 : 1;
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = color;
      ctx.fillText(label,edge,height+1);
    }
    ctx.restore();
  }

  function marker(scene, point, label, color, strong = false) {
    const {x,y} = scene.project(...point);
    return {x,y,label,color,strong};
  }

  function turnTag(ctx,scene,point,prompt) {
    if(!prompt) return;
    const {x,y} = scene.project(...point);
    if(!Number.isFinite(x)||!Number.isFinite(y)) return;
    if(!prompt.key) {
      tags(ctx,[{x,y,label:prompt.label,color:cream,size:15}]);
      return;
    }
    const color = prompt.player===0 ? gold : mint;
    const button = (window.HellTouchControls?.cue(prompt.key)??prompt.key) + (prompt.hold?' 유지':'');
    const player = (prompt.player+1)+'P';
    ctx.save();
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';
    ctx.font = '800 14px "Noto Sans KR", "Malgun Gothic", sans-serif';
    const labelWidth = ctx.measureText(prompt.label).width;
    const keyWidth = ctx.measureText(button).width+16;
    const width = 62+keyWidth+labelWidth;
    const cx = limit(x,width/2+6,954-width/2), cy = limit(y,48,461);
    const left = cx-width/2;
    ctx.beginPath();
    ctx.moveTo(cx-6,cy+15);
    ctx.lineTo(cx,cy+24);
    ctx.lineTo(cx+6,cy+15);
    ctx.fillStyle = color;
    ctx.fill();
    ctx.beginPath();
    ctx.roundRect(left,cy-17,width,34,10);
    ctx.fillStyle = '#21182e';
    ctx.fill();
    ctx.strokeStyle = color;
    ctx.lineWidth = prompt.ready ? 2 : 1.25;
    ctx.stroke();
    ctx.fillStyle = color;
    ctx.fillText(player,left+10,cy);
    ctx.beginPath();
    ctx.roundRect(left+35,cy-11,keyWidth,22,5);
    ctx.fillStyle = prompt.ready ? color : '#4b3c5a';
    ctx.fill();
    ctx.fillStyle = prompt.ready ? ink : cream;
    ctx.fillText(button,left+43,cy);
    ctx.fillStyle = cream;
    ctx.fillText(prompt.label,left+43+keyWidth,cy);
    ctx.restore();
  }

  function gauge(scene,x,y,z,value,countdown,color=gold) {
    const d = scene.ink;
    const segments = 8;
    d.box(x,y-.022,z,1.57,.084,.155,ink);
    for(let i=0;i<segments;i++){
      const fill = limit(value*segments-i,0,1);
      const dx = x-.673+i*.193;
      d.box(dx,y,z,.149,.056,.099,'#5a4769');
      if(fill>.035)d.box(dx-(1-fill)*.067,y+.017,z,.144*fill,.046,.103,glow(countdown&&value<.28?rose:color,.88));
    }
  }

  function statusPill(ctx,heading,x,y,tint,bars=[]) {
    ctx.save();
    ctx.textAlign='center';ctx.textBaseline='middle';
    ctx.font='800 14px "Noto Sans KR", "Malgun Gothic", sans-serif';
    const width=Math.min(214,Math.max(bars.length?112:0,ctx.measureText(heading).width+24));
    ctx.beginPath();ctx.roundRect(x-width/2,y-13,width,bars.length?34:26,8);
    ctx.fillStyle='#20172cf5';ctx.fill();
    ctx.lineWidth=1;ctx.strokeStyle=tint+'a0';ctx.stroke();
    ctx.fillStyle=tint;ctx.fillText(heading,x,y,width-18);
    const barWidth=(width-20-5*(bars.length-1))/bars.length;
    bars.forEach(([start,end,color],i)=>{
      const left=x-width/2+10+i*(barWidth+5);
      ctx.fillStyle='#574563';ctx.fillRect(left,y+11,barWidth,4);
      ctx.fillStyle=color;ctx.fillRect(left+start*barWidth,y+11,(end-start)*barWidth,4);
    });
    ctx.restore();
  }

  function actionBadges(ctx,scene,actors,prompts,blocked=[]) {
    if(!prompts.some(prompt=>prompt?.key))return;
    const {left,right,top,bottom}=window.Hell3D.playfieldBounds(ctx);
    const font=' "Noto Sans KR", "Malgun Gothic", sans-serif', placed=[];
    ctx.save();
    ctx.textAlign='center';ctx.textBaseline='middle';
    for(const [i,prompt] of prompts.entries()){
      if(!prompt?.key)continue;
      const {x,y,z,size}=actors[i], p=scene.project(x,y+size*.98,z);
      if(!p.visible||p.x<left||p.x>right||p.y<top||p.y>bottom)continue;
      const key=(window.HellTouchControls?.cue(prompt.key)??prompt.key)+(prompt.hold?' 꾹':''), tint=i?mint:gold;
      ctx.font='850 13px'+font;
      const keyWidth=ctx.measureText(key).width+16;
      ctx.font='750 13px'+font;
      const label=prompt.label, width=Math.min(226,Math.max(keyWidth+42,ctx.measureText(label).width+18));
      const center=limit(p.x,left+width/2+6,right-width/2-6);
      const span=[center-width/2,center+width/2];
      const floor=blocked.reduce((y,box)=>box.right>span[0]&&box.left<span[1]?Math.max(y,box.bottom+6):y,
        Math.max(top+8,window.Hell3D.hudFloor(ctx,...span)+6));
      let row=limit(p.y-45,floor,bottom-46);
      if(placed.some(a=>Math.abs(a.x-center)<(a.width+width)/2+6&&Math.abs(a.y-row)<42))
        row=placed[0].y-42>=floor?placed[0].y-42:limit(placed[0].y+42,floor,bottom-46);
      placed.push({x:center,y:row,width});
      ctx.fillStyle='#1c1429f5';ctx.strokeStyle=tint;ctx.lineWidth=1.25;
      const stem=limit(p.x,center-width/2+12,center+width/2-12);
      if(p.y>row+37){
        ctx.beginPath();ctx.moveTo(stem-5,row+37);ctx.lineTo(p.x,Math.min(p.y,row+54));ctx.lineTo(stem+5,row+37);
        ctx.fill();ctx.stroke();
      }
      ctx.beginPath();ctx.roundRect(center-width/2,row,width,38,8);ctx.fill();ctx.stroke();
      ctx.fillStyle=tint;ctx.font='850 13px'+font;
      const keyLeft=center-(keyWidth-23)/2;
      ctx.fillText((i+1)+'P',keyLeft-13,row+11);
      ctx.beginPath();ctx.roundRect(keyLeft,row+3,keyWidth,16,4);ctx.fill();
      ctx.fillStyle=ink;ctx.fillText(key,keyLeft+keyWidth/2,row+11,keyWidth-8);
      ctx.fillStyle=cream;ctx.font='750 13px'+font;
      ctx.fillText(label,center,row+28,width-14);
    }
    ctx.restore();
  }

  function pathMarks(d,path,color,time,point,scale) {
    let step=Math.min(.28+(time*.80)%.39,Math.hypot(path[1][0]-path[0][0],path[1][1]-path[0][1])*.5);
    for(let i=1;i<path.length;i++){
      const [x,z]=path[i-1], dx=path[i][0]-x,dz=path[i][1]-z,length=Math.hypot(dx,dz);
      while(step<length-(i===path.length-1?.14:0)){
        const ux=dx/length,uz=dz/length, px=x+ux*step,pz=z+uz*step;
        d.line([point(px-.12*ux-.11*uz,.12,pz-.12*uz+.11*ux),point(px+.12*ux,.12,pz+.12*uz),
          point(px-.12*ux+.11*uz,.12,pz-.12*uz-.11*ux)],.023*scale,glow(color,.78),4);
        step+=.39;
      }
      step-=length;
    }
  }

  function burst(scene, origin, flash, color, scale=1) {
    if (!flash) return;
    const step = limit(1-flash/.38,0,1), [x,y,z] = origin;
    scene.ring(x,y+.17*scale,z,(.25+step*1.12)*scale,.024*scale,glow(color),'xz',25);
    for (let i=0;i<9;i++) {
      const angle = i*Math.PI*2/9, length = (.5+i%3*.20)*step*scale;
      const height = (.25 + Math.sin(step*Math.PI)*(.44+i%3*.13))*scale;
      const dimension = (.038+flash*.09)*scale;
      scene.ball(x+Math.cos(angle)*length,y+height,z+Math.sin(angle)*length,dimension,dimension,dimension,glow(i%3===0?cream:color),0);
    }
  }

  function quarry(scene, time, transform) {
    const d = scene.ink;
    d.box(0,-.43,0,27,.77,17,'#3c3651');
    d.box(0,-.04,.15,25,.09,9.15,'#5b4b62');
    d.box(0,3.7,-7.9,25,9,.8,'#3f354f');
    d.box(0,7.8,-1.9,28,.68,13,'#3e354e');
    const stones = ['#58475f','#654b6b','#4f4160'];
    for (let k=0;k<8;k++) {
      const x = -12.4+k*3.47, y=.45+k%3*.28;
      d.mesh([[x-1.62,y-.8,-7.25],[x+1.63,y-.7,-7.24],[x+.88,y+.38,-6.9],[x-.77,y+.54,-6.7],[x+.36,y+4.85,-7.28]],
        [[0,1,2,3],[0,3,4],[3,2,4],[2,1,4]],stones[k%3]);
      // Three timber frames recede into the cutting behind the tracks.
      if (k%2===0) {
        d.box(x,2.80,-4.81,.37,5.6,.41,oak,0,0,(k%4===0?.07:-.045));
        d.box(x+1.47,5.52,-4.81,3.58,.38,.45,oak);
        d.line([[x,3.92,-4.78],[x+1.26,5.5,-4.78]],.12,'#926651',4);
      }
      if (k%3!==1) {
        prop(scene,'crystal',x+.72,.08,-6.25,1.04+k%3*.35,{ry:k*.46,rz:k%2?.26:-.29});
        prop(scene,'boulder',x+.43,.04,-5.97,.40+k%3*.11,{ry:k*.70});
      }
    }
    for (const x of [-8.8,-3.9,2.1,7.9]) {
      d.line([[x,5.57,-4.31],[x,4.32,-4.31]],.027,'#b79282',5);
      d.tube([x,3.66,-4.31],[x,4.28,-4.31],.18,.15,glow('#f8b673',.68+Math.sin(time*6+x)*.1),7);
      d.tube([x,3.60,-4.31],[x,3.68,-4.31],.25,.25,brass,8);
      d.tube([x,4.24,-4.31],[x,4.36,-4.31],.23,.11,brass,8);
    }
    // A prop rack gives the player a preview of the objects tied to this room.
    d.box(.15,.91,-4.05,9.5,.17,.69,'#5d4763');
    d.box(.15,.77,-3.71,9.5,.14,.17,brass);
    for (const x of [-4.52,4.62]) d.box(x,.39,-4.02,.28,.77,.44,oak);
    const display = [['pickaxe',-.34],['cart',.08],['lantern',.04],['crystal',.36],['rope',-.15]];
    const anchors = shelf(scene,display.map(([id,rz],i)=>({
      id,x:-3.95+i*2.07,y:1,z:-4.03,size:i===1?.76:.96,ry:i*.31,rz
    })),transform);
    for (const [x,z] of [[-9.2,1.7],[8.9,-1.8],[-8.8,-4.1],[11.1,.3]]) {
      d.box(x,.40,z,1.38,.80,1.12,'#664a48',0,.14,0);
      for (const side of [-1,1]) d.box(x+.49*side,.42,z+.54,.10,.84,.09,brass,0,.14,0);
      d.box(x,.82,z,1.43,.12,1.15,'#9c6c52',0,.14,0);
    }
    return anchors;
  }

  function railroad(scene, index, active, destination, locked) {
    const z = rails[index], d = scene.ink;
    d.box(0,.05,z,24,.10,1.72,'#4a3b51');
    for (let x=-11.4;x<11.7;x+=.69) d.box(x,.134,z,.22,.10,1.56,Math.floor(x*2)%4===0?'#896450':'#725342');
    for (const sign of [-1,1]) {
      d.box(0,.201,z+sign*.53,24,.12,.12,iron);
      d.box(0,.277,z+sign*.53,24,.05,.156,active ? glow(mint,locked?.84:.43) : steel);
    }
    const tint = destination ? glow(gold,.81) : '#695573';
    d.box(-4.25,.39,z,1.85,.28,1.26,ink);
    d.box(-4.25,.54,z,1.67,.04,1.20,tint);
    scene.ring(-4.25,.59,z,.65,.030,tint,'xz',18);
    if (destination) d.line([[-4.25,.76,z],[-4.25,1.04,z]],.028,glow(gold));
  }

  function wagon(scene, x, z, time, charge, payload) {
    const d = scene.ink, base = .40+Math.sin(time*16)*.026;
    const bounds = [[-.70,0,-.43],[.70,0,-.43],[.70,0,.43],[-.70,0,.43],[-.94,.65,-.60],[.94,.65,-.60],[.94,.65,.60],[-.94,.65,.60]];
    d.group({x,y:base,z},()=>{
      d.mesh(bounds,[[0,4,5,1],[1,5,6,2],[2,6,7,3],[3,7,4,0],[0,1,2,3]],'#8c5e73');
      d.box(0,.643,-.63,1.98,.085,.10,brass);
      d.box(0,.643,.63,1.98,.085,.10,brass);
      d.box(-.91,.643,0,.10,.085,1.35,brass);
      d.box(.91,.643,0,.10,.085,1.35,brass);
      d.box(0,.15,.49,1.53,.10,.055,iron);
      d.box(0,.29,.51,.48,.20,.055,glow(mint,Math.max(.23,charge)));
      for (const x0 of [-.56,.56]) {
        for (const side of [-1,1]) {
          const far = side*.49, near = side*.61;
          d.tube([x0,-.09,far],[x0,-.09,near],.26,.26,'#292135',9);
          d.tube([x0,-.09,near],[x0,-.09,near+side*.032],.16,.16,steel,9);
          for (let i=0;i<3;i++) {
            const a = time*8 + i*Math.PI*2/3;
            d.line([[x0,-.09,near+side*.044],[x0+.14*Math.cos(a),-.09+.14*Math.sin(a),near+side*.044]],.017,brass,4);
          }
        }
      }
    });
    if (payload) prop(scene,payload,x,base+.52,z,.72,{ry:time*.6,rz:Math.sin(time*7)*.06});
  }

  function mine(scene,state,mode,forms,mission,prompt,transform,result) {
    const time = state.elapsed, locked = state.phase !== 'aim', flashing = state.flash>0;
    const travel = state.travel ?? .42;
    const ready = mode===1 ? state.lane===state.target&&state.charge>=1 : locked&&state.lockAge>=travel;
    const railZ = smoothed(state,rails[state.lane]);
    const progress = mode===1 ? state.charge : limit(state.lockAge/travel,0,1);
    const driftAge = limit(1-(state.drift||0)/.72,0,1);
    const loadAge = limit(1-state.flash/.38,0,1);
    const exitAge = limit((loadAge-.28)/.72,0,1);
    let wagonX = mix(3.82,-2.43,progress);
    if(state.drift) wagonX = driftAge<.62 ? mix(-2.43,-10.2,driftAge/.62) : mix(9.1,3.82,(driftAge-.62)/.38);
    if(flashing) wagonX = mix(-2.43,-10.2,exitAge*exitAge);
    const active = flashing ? state.served ?? state.target : state.target;
    const loadZ = rails[active];
    const loadId = ['crystal','chest','barrel'][mode];
    const anchors = quarry(scene,time,transform);
    for(let i=0;i<3;i++) railroad(scene,i,i===state.lane,i===active,locked||ready||flashing);

    if(flashing && loadAge<.29 && mode!==2){
      const jump = loadAge/.29;
      prop(scene,loadId,mix(-4.25,wagonX,jump),.58+.58*jump+Math.sin(jump*Math.PI)*.90,loadZ,.85,{ry:time*.78,rz:-jump*.32});
    } else if(!flashing && !(mode===2&&state.phase==='catch')) {
      const tow = mode===2 ? state.charge : 0;
      const cargoX = mix(-4.25,wagonX,tow), cargoY = .57+tow*.38;
      prop(scene,loadId,cargoX,cargoY,loadZ,.85,{ry:time*.78,rz:ready?-.10:0});
      if(tow>.01)scene.ink.line([[cargoX,cargoY+.34,loadZ],[wagonX-.54,.79,railZ]],.03,glow(gold,.72),5);
    }
    const inCart = (flashing&&loadAge>=.29)||(mode===2&&(flashing||state.phase==='catch'));
    wagon(scene,wagonX,railZ,time,state.meter||state.charge,inCart?loadId:null);
    if(!flashing&&(locked||state.charge>.02)){
      gauge(scene,wagonX,.66,railZ+.79,state.meter??progress,state.window,mode===1?mint:gold);
    }
    if(!flashing&&(state.drift||(mode===1&&state.charge>.07)||(locked&&!ready))){
      const strength = state.charge||progress;
      for(let i=0;i<5;i++){
        const life = (time*(state.drift?4.9:3.15)+i/5)%1;
        const x = wagonX+.72+life*(.46+strength*.5);
        const y = .34+Math.sin(life*Math.PI)*(.32+.16*(i%2));
        const z = railZ+.57+(i%3-1)*life*.23, size = .018+(1-life)*.034;
        scene.ball(x,y,z,size,size,size,glow(i%2?gold:rose),0);
      }
    }
    if(ready&&!flashing)scene.ring(wagonX,.333,railZ,.64,.024,glow(state.window?gold:mint),'xz',20);
    const actors = [
      {x:-6.25,y:.18,z:mix(railZ,loadZ,.65),size:1.86,time,
        action:Math.max(state.pulse?.[0]||0,state.charge*.73,flashing&&mode===0?state.flash*2.45:0),ry:.19,moving:locked&&!ready},
      {x:5.36,y:.19,z:railZ,size:1.91,time,action:Math.max(state.pulse?.[1]||0,locked?.35:0),ry:-.25,moving:!locked}
    ];
    if(!transform)for(const actor of actors)
      actor.mood=result||(flashing?'cheer':state.drift?'shock':state.miss?'lose':ready?'action':undefined);
    heroes(scene,forms,actors,transform);
    burst(scene,[-3.53,1.02,loadZ],state.flash,mode===1?mint:gold);
    const labels = rails.map((z,i)=>marker(scene,[7.25,.70,z],laneNames[i],active===i?gold:state.lane===i?mint:cream,active===i));
    if(flashing)labels.push(marker(scene,[wagonX,1.51,railZ],'적재 완료',mint,true));
    else {
      labels.push(marker(scene,[-4.25,1.98,loadZ],mission?.target||'수송 목표',gold,true));
      if(state.miss&&state.notice)labels.push(marker(scene,[.25,.36,3.28],state.notice,rose,true));
    }
    const turnPoint = prompt?.anchor==='target' ? [1.04,.85,loadZ] : [wagonX,1.68,railZ];
    const ore = [-4.25,.93,loadZ], cart = [wagonX,1.10,railZ];
    return {labels,actors,anchors,turnPoint,toolTarget:[mode===1?cart:ore,cart],witch:{x:0,y:1.3,z:-5.65,size:2.75}};
  }

  function workbench(scene, transform) {
    const d=scene.ink;
    const {bench,plinth}=window.HellDemoB.forgeLayout;
    for(const x of [-2.92,4.42]){
      d.box(x,.53,bench.z,bench.width-.07,1.06,bench.depth-.09,'#6f4d5a');
      d.box(x,1.11,bench.z,bench.width,.19,bench.depth,'#ac725d');
    }
    const fixtures=[
      {id:'hammer',x:-5.35,y:.69,z:-1.45,size:.84,ry:-.43,rz:-.25},
      {id:'anvil',x:plinth.x,y:.41,z:plinth.z,size:.82,ry:.29,rz:0},
      {id:'bellows',x:-2.92,y:1.22,z:bench.z,size:.86,ry:.41,rz:0},
      {id:'torch',x:4.42,y:1.22,z:bench.z,size:.86,ry:.09,rz:0},
      {id:'bucket',x:5.08,y:.57,z:-1.49,size:.86,ry:-.32,rz:.05}
    ];
    for(const {x,y,z} of fixtures){
      d.box(x,y*.50,z,.86,y,.78,'#6f4d5a');
      d.box(x,y-.035,z,plinth.width,.07,plinth.depth,'#a2705d');
    }
    const anchors=shelf(scene,fixtures,transform);
    for(const x of [-6.27,6.27]){
      d.box(x,.20,-1.52,1.63,.41,1.46,'#6f4d55');
      for(let i=0;i<3;i++)d.box(x-.55+i*.52,.49,-1.4,.44,.22,.83,i%2?'#ac8694':'#776775');
      prop(scene,'barrel',x-.14,.03,1.83,.84);
    }
    return anchors;
  }

  const reduced=()=>(window.HellDisplay?.lowMotion??window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)??false;
  const unit=value=>limit(Number(value)||0,0,1);
  const forgeTint=[gold,mint];

  function strikeAction({state,work,tools},i){
    const tool=tools?.[i], swing=state.swings[i];
    return {swing,tool,charging:!swing&&!!tool?.engaged,charge:unit(work.charge[i])};
  }

  function swingImpact(swing,tail){
    return swing?unit(1-(swing.age+tail-window.HellDemoB.forgeLayout.swingTime)/.35):0;
  }

  function forgePose(pose,swing,i,low=reduced(),tail=0,{charging=false}={}){
    const {swingTime}=window.HellDemoB.forgeLayout;
    if(swing?.player===i&&!pose.moving){
      const age=swing.age+tail;
      if(age<swingTime+.35){
        const actionPhase=.51+.49*unit((age-swingTime)/.35);
        return {...pose,motion:swing.motion,actionPhase,lowMotion:low,mood:'action'};
      }
    }
    if(charging&&!pose.moving)return {...pose,motion:pose.motion==='guard'?'guard':'charge',lowMotion:low,mood:'action'};
    return {...pose,lowMotion:low};
  }

  function forgePlayer(data,pose,i,low,tail=0){
    const {swing,charging}=strikeAction(data,i);
    if(data.state.turn[i]&&data.state.phase==='turn')
      return {...pose,crank:data.state.turn[i],moving:false,motion:'crank',lowMotion:low,mood:'action'};
    return forgePose(pose,swing,i,low,tail,{charging});
  }

  function forgeDetail(scene,data,active,{scale=1,floor=0,depth=0,guides=true,ending=false,tail=0,chamber=false}={}) {
    const {state,work}=data, {handleReach,centerRadius,plateRadius}=window.HellDemoB.forgeLayout;
    const {elapsed,angle}=state, {handles,marks,strikeMarks,plateMarks,shape}=work;
    const d=scene.ink, low=reduced();
    const point=(x,y,z)=>[x*scale,floor+y*scale,depth+z*scale];
    const block=(x,y,z,w,h,b,color,ry=0)=>d.box(...point(x,y,z),w*scale,h*scale,b*scale,color,0,ry);
    const disk=(x,y,z,a,b,h,color)=>d.tube(point(x,y,z),point(x,y+h,z),a*scale,b*scale,color,24);
    const ring=(x,y,z,r,w,color)=>d.ring(...point(x,y,z),r*scale,w*scale,color,'xz',24);
    const polar=(a,r,h)=>point(Math.cos(a)*r,h,Math.sin(a)*r);
    const finished=shape.drawn===1, playing=active&&guides&&!ending&&!state.flash, turning=state.phase==='turn';
    const targets=strikeMarks.map((a,i)=>polar(state.swings[i]?.mark??a,.59,1.17));
    const impacts=state.swings.map(swing=>swingImpact(swing,tail));
    const impact=Math.max(...impacts.map((v,i)=>state.swings[i]?.hit?v:0));

    if(chamber){
      block(0,.015,.10,11.36,.07,6.96,'#202633');
      for(let row=0;row<6;row++)for(let col=0;col<9;col++)
        block((col-4)*1.25,.045,(row-2.5)*1.16,1.22,.04,1.13,
          ['#384354','#41485b','#4a4552','#343e4a'][(row*3+col)%4]);
      for(const side of [-1,1]){
        const x=side*5.94;
        block(x,.07,.45,.53,.08,5.93,'#312329');
        block(x,.12,.45,.25,.024,5.76,glow('#ff773c',.53));
        for(let j=0;j<13;j++)block(x,.18,-2.25+j*.45,.55,.10,.09,'#4a3a43');
      }
      const x=-4.55,z=3.30;
      block(x,.32,z,1.57,.59,.98,'#48404b');
      block(x,.40,z+.49,1.17,.35,.075,glow('#ff7140',.90));
      for(const dx of [-.43,-.21,0,.21,.43])block(x+dx,.40,z+.54,.047,.39,.094,iron);
      block(x,.66,z,1.62,.12,.99,'#8e5a52');
    }
    disk(0,.05,0,centerRadius,centerRadius,.12,'#574253');
    disk(0,.17,0,.84,.59,.56,iron);
    disk(0,.73,0,.67,plateRadius,.25,'#657286');
    disk(0,.98,0,plateRadius,plateRadius,.10,'#374054');
    ring(0,1.08,0,plateRadius-.04,.036,brass);
    for(let i=0;i<12;i++){
      const a=angle+i*Math.PI/6, x=Math.cos(a), z=Math.sin(a);
      block(x*1.13,1.092,z*1.13,.13,.026,.031,i%3?'#7d7b89':brass,-a);
    }
    if(turning&&!ending)handles.forEach(([x,z],i)=>{
      const side=i?1:-1, tint=forgeTint[i], ax=x+side*.72;
      const on=turning&&playing&&data.near[i], moving=state.turn[i];
      block(ax,.46,z,.30,.89,.59,'#404654');
      block(ax,.08,z,.60,.14,.69,iron);
      d.tube(point(ax,.90,z-.11),point(ax,.90,z+.16),.15*scale,.13*scale,steel,12);
      d.ring(...point(ax,.90,z+.18),.38*scale,.057*scale,glow(on?tint:brass,moving?1:on?.83:.39),'xy',20);
      for(let j=0;j<3;j++){
        const a=angle+j*Math.PI/3, dx=Math.cos(a)*.34, dy=Math.sin(a)*.34;
        d.line([point(ax-dx,.90-dy,z+.18),point(ax+dx,.90+dy,z+.18)],.041*scale,glow(on?tint:brass,.67),4);
      }
      if(!turning||!playing)return;
      ring(x,.106,z,handleReach,.053,glow(tint,on?1:.78));
      if(work.brake){
        for(const s of [-1,1])block(ax+s*.10,1.49,z,.081,.26,.074,glow(cream));
      }else{
        const dir=work.direction;
        d.line([point(ax-.25*dir,1.49,z),point(ax+.24*dir,1.49,z)],.041*scale,glow(tint,1),4);
        d.line([point(ax+.08*dir,1.62,z),point(ax+.24*dir,1.49,z),point(ax+.08*dir,1.36,z)],.041*scale,glow(tint,1),4);
      }
    });

    const rows=[[-1.20,.35,-1.46,.14],[-.96,.47,-1.20,.15],[-.70,.47,-.74,.15],
      [-.55,.47,-.72,.55],[-.43,.47,-.57,.55],[-.32,.47,-.54,.25],
      [.59,.47,.67,.23],[1.15,.45,1.16,.16],[1.37,.08,1.47,.015]];
    const blade=rows.map(([rawX,rawW,edgeX,edgeW])=>{
      const u=mix(rawX,edgeX,shape.drawn), width=mix(rawW,edgeW,shape.drawn);
      const bend=ending&&!finished?.17*Math.sin(u*4):0;
      const c=Math.cos(angle), s=Math.sin(angle);
      const bevel=(v,h)=>point(u*c-(v+bend)*s,1.12+h-(low?0:impact*.024),u*s+(v+bend)*c);
      return [bevel(-width,0),bevel(0,.075),bevel(width,0)];
    });
    const metal=finished?cream:ending?'#b7787c':steel;
    for(let i=1;i<blade.length;i++){
      const [l,m,r]=blade[i-1], [l2,m2,r2]=blade[i];
      const guard=i===4&&shape.drawn>.68;
      d.mesh([l,l2,m2,m],[[0,1,2,3]],guard?brass:glow(metal,.41+impact*.47));
      d.mesh([m,m2,r2,r],[[0,1,2,3]],guard?brass:'#6e7e99');
      d.line([l,l2],.020*scale,metal);
    }

    if(playing){
      data.pads.forEach((pad,i)=>{
        if(data.near[i]||!data.prompts[i]?.key)return;
        const a=state.actors[i];
        const path=window.HellDemoB.forgePath([a.x,a.y],pad,a.anvilSide);
        pathMarks(d,path,forgeTint[i],low?0:elapsed,point,scale);
      });
    }
    if(playing&&turning){
      marks.forEach((mark,i)=>{
        const tint=forgeTint[i], {tolerance,brake}=work;
        d.line(Array.from({length:9},(_,n)=>polar(mark+tolerance*(n/4-1),plateRadius-.02,1.12)),
          .085*scale,glow(brake?cream:tint,.92),6);
        const p=polar(plateMarks[i],plateRadius-.25,1.15);
        d.line([polar(plateMarks[i],plateRadius-.52,1.23),p],.055*scale,glow(tint,1),5);
        scene.ball(...p,.105*scale,.085*scale,.105*scale,glow(tint,1),0);
      });
    }
    if(playing&&!turning){
      work.stations.forEach(([x,z],i)=>{
        const close=data.near[i], pulse=low?0:work.settle[i], done=work.progress[i]===1;
        const width=.066+(close?.028+.027*pulse:0);
        ring(x,.102,z,work.reach[i],width+.023,'#292035');
        ring(x,.131,z,work.reach[i],width,glow(forgeTint[i],close?1:done?.38:.82));
      });
    }
    const effects=window.HellToolEffects3D;
    if((active||data.cleared)&&!ending)impacts.forEach((impact,i)=>{
      if(!impact)return;
      const swing=state.swings[i],actor=state.actors[i];
      const origin=swing.hit?targets[i]:point(actor.x,.23,actor.y);
      effects.impactBurst(d,origin,impact,{scale,low,heavy:chamber&&swing.hit,tint:swing.hit?forgeTint[i]:rose,rings:false});
    });
    if(active||data.cleared){
      const combo=unit(data.combo.pulse-tail*2.8);
      effects.impactBurst(d,point(0,1.24,0),combo,{scale,low,tint:gold,accent:mint,heavy:true,rings:false});
    }
    if(!ending)forgeTwists(scene,state,point,scale,low);
    return targets;
  }

  // Failure-mutation gimmicks on the anvil floor: cinders, red-hot plate, steam, ram shockwave and rope snare.
  function forgeTwists(scene,state,point,scale,low){
    const fx=window.HellRunawayCart3D;
    if(!fx)return;
    const {elapsed}=state, {plateRadius}=window.HellDemoB.forgeLayout;
    for(const c of state.cinders??[]){
      const fade=limit((6-(elapsed-c.at))/1.2,0,1);
      fx.heatGlow(scene,point(c.x,.12,c.y),.38*scale*fade,elapsed+c.id,low);
      scene.ink.tube(point(c.x,.10,c.y),point(c.x,.30,c.y),.16*scale*fade,0,glow('#ff8a3a',1),6);
    }
    if(state.overheat>0)fx.heatGlow(scene,point(0,1.13,0),(plateRadius+.12)*scale,elapsed,low);
    if(state.steam)fx.steamBurst(scene,state.steam.point?point(state.steam.point[0],.3,state.steam.point[1]):point(0,1.25,0),
      (elapsed-state.steam.at)/.9,low,scale);
    if(state.shockwave){
      const [x,y]=state.shockwave.point;
      fx.shockRing(scene,point(x,.14,y),(elapsed-state.shockwave.at)/.7,low,scale);
    }
    if(state.snare?.until>elapsed){
      const a=state.actors[state.snare.player];
      fx.ropeSnare(scene,point(a.x,1.0,a.y),point(0,1.28,0),scale);
    }
  }

  function forgeHUD(ctx,{state,work,combo,near},{x=480,y=77}={}) {
    const turning=state.phase==='turn', {brake,conflict,recovering}=work;
    const beat=work.beatReady&&work.modes.some((mode,i)=>mode==='beat'&&near[i]&&work.progress[i]<1);
    const title=state.flash?'단조 성공':turning?(conflict?'방향 맞추기':brake?'함께 놓기':recovering?'되돌리기':'돌리기'):
      combo.pulse>0?'합동 강타!':beat?'지금!':'타격';
    const bars=turning?state.turn.map((p,i)=>[0,Math.abs(p),forgeTint[i]]):
      work.progress.map((p,i)=>[0,p,forgeTint[i]]);
    statusPill(ctx,title,x,y,conflict?rose:!turning&&beat?gold:cream,bars);
  }

  function forgeLabels(ctx,scene,labels,{top=25,bottom=500}={}){
    const {left,right}=window.Hell3D.playfieldBounds(ctx), placed=[];
    ctx.save();
    for(const {label,point,color,size} of labels){
      const {x,y,visible}=scene.project(...point);
      if(!visible)continue;
      ctx.font='800 '+size+'px "Noto Sans KR", "Malgun Gothic", sans-serif';
      const w=ctx.measureText(label).width+24,h=size+13;
      const edge=limit(x,left+w/2+5,right-w/2-5);
      const rows=[0,-36,36,-72,72].map(dy=>limit(y+dy,top,bottom));
      const height=rows.find(cy=>placed.every(p=>Math.abs(p.x-edge)>(p.w+w)/2+5||Math.abs(p.y-cy)>(p.h+h)/2+5));
      if(height===undefined)continue;
      placed.push({x:edge,y:height,w,h,label,color,size,strong:true});
    }
    ctx.restore();
    tags(ctx,placed);
  }

  function forgeEffects(scene,data,actors,targets,time,tail=0,{scale=1,lowMotion,chamber=false}={}){
    const fx=actors.map((_,i)=>{
      const {swing,tool,charging,charge}=strikeAction(data,i);
      const fired=swing?(swing.hit?swingImpact(swing,tail):0):
        tool?.input==='hold'&&charging?.34:0;
      return {...tool,engaged:charging,progress:charge,fired};
    });
    window.HellToolEffects3D.draw(scene,fx,actors,targets,time,{scale,lowMotion,mode:'forge',chamber:chamber&&fx.some(t=>t.input==='charge')});
  }

  function guidePrompts(data){
    return data.prompts.map((p,i)=>{
      if(!p?.key)return p;
      if(!p.ready){
        const a=data.state.actors[i],goal=data.pads?.[i];
        if(!goal)return p;
        const path=window.HellDemoB.forgePath([a.x,a.y],goal,a.anvilSide);
        return window.HellBranchGames3D.directKey(p,i,a,path[1],.16);
      }
      if(data.state.phase==='turn')return p;
      const input=data.tools?.[i]?.input;
      return {...p,hold:input==='hold',mash:input==='tap'};
    });
  }
  function forgeMood({state:s,work,combo},i){
    if(s.flash>0)return 'cheer';
    if(s.steam&&s.elapsed-s.steam.at<.45)return 'win';
    if(s.swings[i]?.hit===false)return 'lose';
    if(combo.pulse>0)return 'win';
    if(work.conflict)return 'shock';
    if(s.swings[1-i]?.hit===false)return 'shock';
    if(s.overheat>0||s.phase==='turn'&&work.recovering||s.dash[i])return 'action';
  }

  function forge(scene,data,forms,transform,upgrade,result) {
    const {state}=data;
    const time=state.elapsed, labels=[];
    const anchors=workbench(scene,transform);
    const add=(label,point,color,size)=>labels.push({label,point,color,size});
    const toolTarget=forgeDetail(scene,data,true,{chamber:true,guides:!transform&&!upgrade&&!result,
      ending:!!(result||upgrade||transform),tail:upgrade?.time??(transform||result?1:0)});
    if(result||transform)add(data.work.shape.drawn===1?'완성된 검':'뒤틀린 미완성 칼날',[0,1.27,-1.98],
      data.work.shape.drawn===1?gold:rose,18);
    const playing=!transform&&!upgrade&&!result, low=reduced();
    const actors=(data.actors??state.actors).map((actor,i)=>{
      const pose={...actor,x:actor.x,y:.086,z:actor.y,size:window.HellDemoModels3D.chamberSize(forms[i],2.24),time,
        action:Math.max(actor.action||0,data.tools?.[i]?.fired??0),ry:i===0?.15:-.18};
      const actorPose=playing?forgePlayer(data,pose,i,low):forgePose(pose,null,i,low);
      if(!transform&&!upgrade)actorPose.mood=result||forgeMood(data,i)||actorPose.mood;
      return actorPose;
    });
    heroes(scene,forms,actors,transform,upgrade);
    return {labels,actors,anchors,toolTarget,witch:{x:0,y:1.55,z:-4.90,size:2.70}};
  }

  function draw(ctx,stage,data) {
    const {state,mode,forms,needed,mission,prompt,prompts,transform,upgrade,result,showPrompts=true}=data;
    const {canvas,scene}=window.Hell3D.stage(), time=state.elapsed;
    const impact=reduced()?0:state.flash*Math.sin(time*55)*.12;
    const tall=stage===1?limit(-window.Hell3D.playfieldBounds(ctx).top/67.5,0,1):0;
    const camera=stage===0?
      {eye:[-.90,7.84+impact,14.15],target:[0,1.01,0],fov:37.3}:
      {eye:[0,13.35+impact,19.2],target:[0,.38+.19*tall,.25-.62*tall],fov:29.7};
    scene.begin(stage===0?'rail-side':'forge',camera,time);
    if(stage===0)scene.lightCampaign?.('mine',[-4.25,1.05,rails[state.target]]);
    else scene.lightCampaign?.('forge',[0,1.23,0],.65+.56*unit(data.combo.pulse));
    const layout = stage===0?mine(scene,state,mode,forms,mission,prompt,transform,result):forge(scene,data,forms,transform,upgrade,result);
    if(transform) window.HellDemoTransform3D?.draw(scene,transform,layout);
    else if(stage===1&&!result)forgeEffects(scene,data,layout.actors,layout.toolTarget,time,upgrade?.time,{chamber:true});
    const live=stage===1&&!transform&&!upgrade&&!result, fx=window.HellRunawayCart3D;
    if(live)fx?.freezeAura(scene,[0,.14,0],2.6,data.timeFreeze,time,reduced());
    scene.end();
    window.Hell3D.present(ctx,canvas);
    if(stage===1){
      const {chamberGlow,chamberHUD}=window.HellDemoScenes;
      const quiet=reduced(), intensity=quiet?1:.93+.07*Math.sin(time*6);
      chamberGlow(ctx,scene,[
        [[-6,1.56,-5.42],2.55,'#ff7e31',.77*intensity],[[6,1.56,-5.42],2.55,'#ff9a3f',.78*intensity],
        [[0,1.23,0],.81,'#ff8943',result ? .15 : .32],
        [[0,1.19,0],1.82,'#ffcb79',.71*state.flash+.26*unit(data.combo?.pulse)],
        ...(state.overheat>0?[[[0,1.19,0],1.6,'#ff3a1f',quiet?.5:.42+.12*Math.sin(time*9)]]:[])
      ]);
      if(live&&state.mutations?.[1]==='lantern'&&fx){
        const [a0,a1]=state.actors;
        const lights=[[0,1.2,0,120],[a1.x,1.0,a1.y,110],[a0.x,1.0,a0.y,75]]
          .map(([x,y,z,r])=>({...scene.project(x,y,z),r})).filter(p=>p.visible);
        fx.darkVeil(ctx,lights,.4);
      }
      if(live)fx?.timeFreezeOverlay(ctx,data.timeFreeze,time,reduced());
      if(transform||upgrade)return;
      const {top,bottom}=window.Hell3D.playfieldBounds(ctx);
      forgeLabels(ctx,scene,layout.labels,{top:Math.max(25,top+86),bottom:bottom-77});
      if(result)return;
      if(showPrompts)forgeHUD(ctx,data,{y:top+53});
      if(showPrompts){
        const keys=guidePrompts(data);
        window.HellBranchGames3D.guide(ctx,scene,layout.actors,keys,[
          {left:395,right:565,top:top+31,bottom:top+76},
          {left:425,right:535,top:203,bottom:294}
        ]);
      }
      chamberHUD(ctx,{complete:state.complete,needed,flash:state.flash},[],gold);
      return;
    }
    if (transform||upgrade) return;
    tags(ctx,layout.labels.concat([{x:480,y:497,label:state.complete+' / '+needed,
      color:state.flash?gold:cream,size:18,strong:state.complete===needed}]));
    if(result)return;
    turnTag(ctx,scene,layout.turnPoint,prompt);
  }

  window.HellDemoMineForge3D=Object.freeze({draw,statusPill,actionBadges,guidePrompts,forgeDetail,forgeHUD,forgeLabels,forgePose,forgePlayer,forgeEffects});
})();
