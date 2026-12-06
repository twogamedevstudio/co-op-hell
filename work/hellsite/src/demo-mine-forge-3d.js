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
      ctx.font = '800 '+size+'px "Malgun Gothic", "Noto Sans KR", sans-serif';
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
    const button = prompt.key + (prompt.hold?' 유지':'');
    const player = (prompt.player+1)+'P';
    ctx.save();
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';
    ctx.font = '800 14px "Malgun Gothic", "Noto Sans KR", sans-serif';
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
    ctx.font='800 14px "Malgun Gothic", sans-serif';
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
    const font=' "Malgun Gothic", sans-serif', placed=[];
    ctx.save();
    ctx.textAlign='center';ctx.textBaseline='middle';
    for(const [i,prompt] of prompts.entries()){
      if(!prompt?.key)continue;
      const {x,y,z,size}=actors[i], p=scene.project(x,y+size*.98,z);
      if(!p.visible||p.x<left||p.x>right||p.y<top||p.y>bottom)continue;
      const key=prompt.key+(prompt.hold?' 꾹':''), tint=i?mint:gold;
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

  function pathMarks(d,from,to,color,time,y) {
    const dx=to[0]-from[0],dz=to[1]-from[1],length=Math.hypot(dx,dz);
    if(length<.60)return;
    const ux=dx/length,uz=dz/length;
    for(let step=.32+(time*.80)%.34;step<length-.16;step+=.34){
      const x=from[0]+ux*step,z=from[1]+uz*step;
      d.line([[x-.12*ux-.11*uz,y,z-.12*uz+.11*ux],[x+.12*ux,y,z+.12*uz],
        [x-.12*ux+.11*uz,y,z-.12*uz-.11*ux]],.023,glow(color,.78),4);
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

  function mine(scene,state,mode,forms,mission,prompt,transform) {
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
    d.box(bench.x,.53,bench.z,bench.width-.07,1.06,bench.depth-.09,'#6f4d5a');
    d.box(bench.x,1.11,bench.z,bench.width,.19,bench.depth,'#ac725d');
    for (const x of [-4.05,4.05]) d.box(x,.58,-2.35,.16,1.15,.14,brass);
    const fixtures=[
      {id:'hammer',x:-5.35,y:.69,z:-1.45,size:.84,ry:-.43,rz:-.25},
      {id:'anvil',x:plinth.x,y:.41,z:plinth.z,size:.82,ry:.29,rz:0},
      {id:'bellows',x:-2.64,y:1.22,z:-2.92,size:.86,ry:.41,rz:0},
      {id:'torch',x:3.74,y:1.22,z:-2.92,size:.86,ry:.09,rz:0},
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

  const reduced=()=>window.matchMedia?.('(prefers-reduced-motion: reduce)').matches??false;
  const slot=(value,i)=>Array.isArray(value)?value[i]:value;
  const formId=form=>typeof form==='string'?form:form?.id;
  const unit=value=>limit(Number(value)||0,0,1);

  function strikeAction({state,work,tools,forms},i){
    const allowed=state.phase==='strike'&&(work.simultaneous||work.striker===i);
    const swings=work.swings??state.swings??state.swing;
    const swing=Array.isArray(swings)?swings[i]:swings?.player===i?swings:null;
    const tool=tools?.[i],id=formId(forms?.[i])??tool?.id;
    return {id,swing,tool,
      filling:allowed&&id==='bucket'&&!swing&&!!slot(work.filled,i),
      charging:allowed&&!swing&&(!!slot(work.armed,i)||work.simultaneous&&!!tool?.engaged),
      charge:unit(slot(work.charge,i)??tool?.progress)};
  }

  function swingImpact(swing,tail,swingTime){
    return swing?.impact?unit(1-(swing.age+tail-swingTime)/.35):0;
  }

  function forgePose(pose,swing,i,low=reduced(),tail=0,{crank=0,target,charging=false,filling=false}={}){
    const {swingTime}=window.HellDemoB.forgeLayout;
    const facing=pose.facing??(target&&[target[0]-pose.x,target[2]-pose.z]);
    if(swing?.player===i){
      const age=swing.age+tail;
      if(age<swingTime+.35){
        const actionPhase=age<swingTime?.55*age/swingTime:.55+.45*(age-swingTime)/.35;
        return {...pose,facing,motion:'strike',actionPhase,lowMotion:low,mood:'action'};
      }
    }
    if(crank||pose.motion==='crank')return {...pose,facing,crank,motion:'crank',moving:0,lowMotion:low,mood:'action'};
    if(charging||filling)return {...pose,facing,motion:filling?'fill':'charge',lowMotion:low,mood:'action'};
    return {...pose,facing:pose.facing??(pose.moving?undefined:facing),lowMotion:low};
  }

  function forgePlayer(data,pose,i,target,low,tail=0){
    const {state,work}=data,{swing,tool,charging,filling}=strikeAction(data,i);
    const crank=(data.crank??state.turn)[i];
    const firing=work.simultaneous&&state.phase==='strike'&&!swing&&!charging&&!filling&&
      (tool?.fired>0||pose.action>0||pose.motion==='strike');
    return forgePose(firing?{...pose,motion:'strike',action:Math.max(pose.action||0,tool?.fired??0),
      mood:'action',facing:target&&[target[0]-pose.x,target[2]-pose.z]}:pose,
      swing?{...swing,player:i}:null,i,low,tail,{crank,target,charging,filling});
  }

  const assistTools={reheat:'torch',quench:'bucket',brace:'anvil',stabilize:'tongs'};
  const assistColors={reheat:'#ff985c',quench:'#acf4ff',brace:'#ffd59c',stabilize:'#e0c8ff'};

  function forgeDetail(scene,data,active,add,{scale=1,floor=0,depth=0,guides=true,ending=false,tail=0,chamber=false}={}) {
    const {state,work,near}=data, {wheels,divider,edge,centerRadius,plateRadius,swingTime}=window.HellDemoB.forgeLayout;
    const {angle,phase,turn,elapsed}=state, {striker,station,goal,hot,shape,plateAngle,simultaneous}=work;
    const d=scene.ink, low=reduced();
    const point=(x,y,z)=>[x*scale,floor+y*scale,depth+z*scale];
    const block=(x,y,z,w,h,b,color,ry=0)=>d.box(...point(x,y,z),w*scale,h*scale,b*scale,color,0,ry);
    const disk=(x,y,z,a,b,h,color)=>d.tube(point(x,y,z),point(x,y+h,z),a*scale,b*scale,color,36);
    const ring=(x,y,z,r,w,color)=>d.ring(...point(x,y,z),r*scale,w*scale,color,'xz',32);
    const polar=(a,r,h)=>point(Math.cos(a)*r,h,Math.sin(a)*r);
    const turning=phase==='turn', finished=shape.drawn===1, clean=ending&&finished, crank=data.crank??turn;
    const swings=[0,1].map(i=>strikeAction(data,i).swing);
    const impacts=swings.map(swing=>swingImpact(swing,tail,swingTime));
    const impact=Math.max(...impacts.map((v,i)=>swings[i]?.hit?v:0));
    const squash=low?0:impact*.034, shake=low?0:squash*1.9*Math.sin(impact*23);
    const a=ending?-.20:plateAngle;
    const [c,s]=[Math.cos(a),Math.sin(a)];
    const aim=point(hot[0],1.20,hot[1]);
    const dual=simultaneous&&phase==='strike';
    const targets=dual?[point(hot[0]-.31,1.21,hot[1]),point(hot[0]+.31,1.21,hot[1])]:[aim,aim];
    const visibleHot=active&&guides&&!ending&&!state.flash;

    if(chamber){
      for(const side of [-1,1]){
        block(side*3.19,.015,.18,4.98,.07,6.82,'#202633');
        for(let row=0;row<5;row++)for(let col=0;col<3;col++){
          const z=-2.46+row*1.32,x=side*(1.54+col*1.59);
          const stone=['#384354','#41485b','#4a4552','#343e4a'][(row*3+col)%4];
          block(x,.045,z,1.55,.04,1.27,stone);
        }
        for(const x of [side*.69,side*5.64])block(x,.082,.18,.065,.045,6.82,'#b47949');
        for(const z of [-3.25,3.60]){
          block(side*3.16,.078,z,4.96,.057,.13,'#8d644b');
          for(let j=0;j<7;j++)block(side*(1.04+j*.70),.116,z,.12,.037,.035,'#dec396');
        }
        const x=side*5.94;
        block(x,.07,.45,.53,.08,5.93,'#312329');
        block(x,.12,.45,.25,.024,5.76,glow('#ff773c',.53));
        for(let j=0;j<13;j++)block(x,.18,-2.25+j*.45,.55,.10,.09,'#4a3a43');
        block(side*5.02,.092,2.51,.82,.056,.73,'#262a35');
        for(let j=0;j<6;j++)block(side*5.02,.130,2.22+j*.12,.73,.044,.049,'#8a7465');
      }
    }
    for(const sign of [-1,1]){
      const z=sign*(edge+centerRadius)*.5;
      block(0,.12,z,2*divider,.24,edge-centerRadius+.18,iron);
      for(const x of [-divider,divider])block(x,.25,z,.052,.046,edge-centerRadius+.18,brass);
    }
    disk(0,.01,0,centerRadius,centerRadius,.15,'#574253');
    disk(0,.16,0,1.48,1.14,.57,iron);
    disk(0,.73,0,1.22,plateRadius,.23,chamber?'#737f93':'#796b80');
    disk(0,.96,0,plateRadius,plateRadius,.13,chamber?'#252e3d':'#4e5265');
    ring(0,1.09,0,plateRadius-.03,.046,brass);
    for(let i=0;i<12;i++){
      const theta=a+i*Math.PI/6, r=1.49;
      block(Math.cos(theta)*r,1.097,Math.sin(theta)*r,.15,.024,.035,i%3?'#84788a':brass,-theta);
    }

    const warp=shape.warp*(clean?.23:1)+(ending&&!finished?.40:0);
    const rows=[[-1.20,.35,-1.46,.14],[-.96,.47,-1.20,.15],[-.70,.47,-.74,.15],
      [-.55,.47,-.72,.55],[-.43,.47,-.57,.55],[-.32,.47,-.54,.25],
      [.59,.47,.67,.23],[1.15,.45,1.16,.16],[1.37,.08,1.47,.015]];
    const blade=rows.map(([rawX,rawW,edgeX,edgeW],i)=>{
      const u=mix(rawX,edgeX,shape.drawn), width=mix(rawW,edgeW,shape.drawn);
      const bend=warp*(.44*Math.sin(u*2.7)+.13*Math.sin(i*2.7));
      const bevel=(v,h)=>point(u*c-v*s+shake,1.14+h-squash+warp*(.014+.047*Math.sin(u*4)),u*s+v*c);
      return [bevel(bend-width,0),bevel(bend,.075),bevel(bend+width,0)];
    });
    const metal=clean?cream:ending?'#b7787c':steel;
    for(let i=1;i<blade.length;i++){
      const [l,m,r]=blade[i-1], [l2,m2,r2]=blade[i];
      const guard=i===4&&shape.drawn>.68;
      const heated=chamber&&visibleHot&&Math.hypot((m[0]+m2[0])*.5-aim[0],(m[2]+m2[2])*.5-aim[2])<.69;
      const heat=heated?(turning?1:work.meter):0;
      d.mesh([l,l2,m2,m],[[0,1,2,3]],guard?brass:heat>.17?glow('#ffb05d',.36+.53*heat):glow(metal,.20+impact*.43));
      d.mesh([m,m2,r2,r],[[0,1,2,3]],guard?brass:heat>.17?glow('#df6235',.48*heat):ending&&!finished?'#744f61':'#6e7e99');
      d.line([l,l2],.020*scale,metal);
    }

    wheels.forEach(([x,z],i)=>{
      const color=i?mint:gold, side=i?1:-1;
      ring(x,chamber?.080:.045,z,.55,.045,glow(color,work.wheelsNear[i]?.83:.39));
      const ax=x+side*.69;
      block(ax,.44,z,.27,.86,.49,chamber?'#3b4859':iron);
      ring(ax,.92,z,chamber?.36:.30,.072,glow(color,crank[i]?.91:.41));
      const theta=angle+(crank[i]&&!low?crank[i]*elapsed*5:0);
      for(let j=0;j<3;j++){
        const a=theta+j*Math.PI/3;
        const from=point(ax-Math.cos(a)*.26,.92-Math.sin(a)*.26,z+.025);
        const to=point(ax+Math.cos(a)*.26,.92+Math.sin(a)*.26,z+.025);
        d.line([from,to],.026*scale,glow(crank[i]?color:brass,.67),5);
      }
      if(chamber&&active&&guides&&turning){
        const conflict=turn.every(Boolean)&&turn[0]!==turn[1];
        const dir=work.direction||1, hint=conflict?rose:work.brake?cream:color;
        const p=point(ax,1.45,z);
        if(work.brake){
          for(const s of [-1,1])block(ax+s*.105,1.46,z,.085,.27,.07,glow(hint,1));
        }else{
          d.line([[p[0]-.24*dir,p[1],p[2]],[p[0]+.24*dir,p[1],p[2]]],.027,glow(hint,1),5);
          d.line([[p[0]+.10*dir,p[1]+.11,p[2]], [p[0]+.24*dir,p[1],p[2]], [p[0]+.10*dir,p[1]-.11,p[2]]],.027,glow(hint,1),5);
        }
        if(!work.wheelsNear[i]){
          const a=state.actors[i];
          pathMarks(d,[a.x,a.y],[x,z],color,low?0:elapsed,.115);
        }
      }else if(active&&guides&&turning)add((i+1)+'P 손잡이',point(ax,.97,.49),color,14);
    });
    if(active&&guides&&!ending){
      const padY=chamber?.098:.055;
      if(simultaneous&&turning){
        d.line(Array.from({length:11},(_,j)=>polar(goal+work.tolerance*(j/5-1),plateRadius-.075,1.14)),
          .082*scale,glow(cream,work.alignment?1:.78),6);
        const mark=polar(goal,plateRadius-.19,1.13);
        scene.ball(...mark,.095*scale,.072*scale,.095*scale,glow(gold,1),0);
        if(!chamber&&!state.flash)add('동시 단조 표식',polar(goal,plateRadius+.55,.22),cream,15);
        for(const i of [0,1]){
          const tint=i?mint:gold;
          const [x,z]=work.stations?.[i]??[(i?1:-1)*Math.abs(station[0]),station[1]];
          ring(x,padY,z,slot(work.reach,i),.034,glow(tint,.32));
        }
      }else for(const i of dual?[0,1]:[striker]){
        const tint=i?mint:gold;
        const [x,z]=dual?(work.stations?.[i]??(Array.isArray(station[0])?station[i]:[(i?1:-1)*Math.abs(station[0]),station[1]])):station;
        const reach=slot(work.reach,i),markAngle=dual?Math.atan2(z,x):goal;
        ring(x,padY,z,reach,.052,glow(tint,turning?.48:near[i]?1:.80));
        if(chamber){
          const a=state.actors[i];
          if(!near[i])pathMarks(d,[a.x,a.y],[x,z],tint,low?0:elapsed,.12);
          for(let k=0;k<5;k++){
            const fill=unit(work.progress[i]*5-k);
            block(x+(k-2)*.19,.12,z+.68,.16,.045,.104,
              fill?glow(tint,.45+.55*fill):'#24242f');
          }
        }
        d.line([point(x,.08,z),polar(markAngle,plateRadius+.05,.13)],.038*scale,glow(tint,turning?.48:.82));
        d.line(Array.from({length:11},(_,j)=>polar(markAngle+work.tolerance*(j/5-1),plateRadius-.075,1.14)),
          .078*scale,glow(tint,work.alignment?1:.72),6);
        const mark=polar(markAngle,plateRadius-.19,1.13);
        scene.ball(...mark,.091*scale,.070*scale,.091*scale,glow(tint,1),0);
        if(!chamber&&!state.flash)add((i+1)+'P '+(turning?'표식':'타격'),point(x,.17,z+.64),tint,15);
      }
    }
    const beatForm=active&&guides&&!ending&&[0,1].some(i=>['hammer','key'].includes(strikeAction(data,i).id));
    if(beatForm&&Number.isFinite(work.beat)){
      const ready=!!work.beatReady,beat=unit(work.beat),r=plateRadius+.085;
      const p=low?0:Math.pow(1-beat,2);
      ring(0,1.125,0,r+.13*p,.026+.025*p+(ready?.017:0),glow(ready?'#ffebae':'#d5a352',ready?1:.54+.32*p));
      d.line(Array.from({length:13},(_,i)=>polar(-Math.PI*.5+beat*Math.PI*2-i*.054,r,1.145)),
        .055*scale,glow(ready?cream:gold),5);
    }
    if(visibleHot){
      const heat=turning?1:.34+.66*work.meter;
      const flame=low?1:.89+.11*Math.sin(elapsed*11);
      ring(hot[0],1.23,hot[1],.22,.063,glow('#ff8c53',heat));
      scene.ball(...aim,.19*scale,.13*scale*flame,.18*scale,glow('#ffb256',heat),1);
      if(chamber&&!turning)d.line(Array.from({length:19},(_,i)=>polar(-Math.PI*.5+i/18*Math.PI*2*work.meter,plateRadius-.13,1.12)),
        .029,glow(work.meter<.25?'#ff6260':'#ff9c54',.89),4);
    }
    const effects=window.HellToolEffects3D;
    if(active||data.cleared)impacts.forEach((impact,i)=>{
      if(!impact)return;
      const swing=swings[i],actor=state.actors[i], origin=swing.hit?targets[i]:point(actor.x,.26,actor.y);
      effects.impactBurst(d,origin,impact,{scale,low,heavy:chamber&&swing.hit,tint:swing.hit?(dual&&i?mint:gold):'#ff8e83'});
    });
    const combo=limit((Number(data.combo?.pulse)||0)-tail*2.8,0,1);
    if((active||ending||data.cleared)&&combo>0){
      const age=1-combo, radius=plateRadius+.07+(low?0:.54*age);
      const tint=assistColors[data.combo.kind]??cream;
      effects.impactBurst(d,point(0,1.18,0),combo,{scale,low,tint:gold,accent:mint,heavy:true});
      for(let i=0;i<2;i++){
        const a=angle+i*Math.PI,color=i?gold:mint;
        d.line(Array.from({length:15},(_,j)=>polar(a+j*Math.PI/14,radius,1.17+i*.023)),
          (.026+.044*combo)*scale,glow(color,.52+.44*combo),5);
      }
      d.ring(...aim,(.19+.39*age)*scale,.035*combo*scale,glow(tint),'xz',12);
      for(let i=0;i<4;i++){
        const a=i*Math.PI/2+angle,p=polar(a,radius,1.22);
        d.line([p,[p[0],p[1]+(.13+.30*combo)*scale,p[2]]],.035*combo*scale,glow(tint),4);
      }
    }
    return targets;
  }

  function forgeHUD(ctx,{state,work,combo},{x=480,y=77}={}) {
    const {striker,brake,meter,simultaneous,progress}=work, {phase,turn,flash,miss,spin,precision}=state;
    const turning=phase==='turn', conflict=turn[0]&&turn[1]&&turn[0]!==turn[1];
    const title=flash?(combo?.pulse>0?'합동 단조 성공':'단조 성공'):miss?'다시 맞추기':
      !turning?(simultaneous?'동시 단조':`${striker+1}P 타격`):conflict?'방향 불일치':
        brake?'지금 놓기':precision?'표식 이탈':spin?'회전 중':'정렬 준비';
    const tint=conflict||miss?rose:flash||simultaneous?cream:striker?mint:gold;
    const bars=flash?[]:turning?turn.map((active,i)=>[0,Number(!!active),i?mint:gold]):
      simultaneous?[...[gold,mint].map((color,i)=>[0,unit(progress[i]),color]),[0,unit(meter),meter<.25?rose:cream]]:
        [[0,unit(meter),meter<.25?rose:tint]];
    statusPill(ctx,title,x,y,tint,bars);
  }

  function forgeEffects(scene,data,forms,actors,targets,time,tail=0,{scale=1,lowMotion,chamber=false}={}){
    const {state,work}=data;
    const effects=window.HellToolEffects3D;
    if(!effects||!targets)return;
    const fx=[null,null], aim=targets.slice();
    if(state.phase==='strike')for(const i of work.simultaneous?[0,1]:[work.striker]){
      const {id,swing,tool,charging,charge,filling:filled}=strikeAction({...data,forms},i);
      const impact=swing?swing.hit?swingImpact(swing,tail,window.HellDemoB.forgeLayout.swingTime):0:
        work.simultaneous?unit((tool?.fired??actors[i].action??0)-tail/.35):0;
      const filling=actors[i].motion==='fill'||filled;
      if(filling){
        const a=actors[i];
        aim[i]=[a.x,a.y+a.size*.24,a.z+.25*scale];
      }
      fx[i]={...tool,id,engaged:charging||filling||!swing?.impact&&swing?.hit,progress:filling?1:charge,fired:impact};
    }
    const assist=data.assist, pulse=limit((Number(assist?.pulse)||0)-tail*2.8,0,1);
    if(!work.simultaneous&&pulse>0&&actors[assist.player]){
      const id=assistTools[assist.kind]??assist.formId;
      fx[assist.player]={id,fired:pulse,progress:pulse};
      aim[assist.player]=targets[assist.player];
    }
    effects.draw(scene,fx,actors,aim,time,{scale,lowMotion,chamber});
  }

  function forge(scene,data,forms,transform,upgrade,result) {
    const {state}=data;
    const time=state.elapsed, labels=[];
    const anchors=workbench(scene,transform);
    const add=(label,point,color,size)=>labels.push({...marker(scene,point,label,color,true),size});
    const toolTarget=forgeDetail(scene,data,true,add,{chamber:true,guides:!transform&&!upgrade&&!result,
      ending:!!(result||upgrade||transform),tail:upgrade?.time??(transform||result?1:0)});
    if(result||transform)add(data.work.shape.drawn===1?'완성된 검':'뒤틀린 미완성 칼날',[0,1.27,-1.98],
      data.work.shape.drawn===1?gold:rose,18);
    const playing=!transform&&!upgrade&&!result, low=reduced(),{wheels}=window.HellDemoB.forgeLayout;
    const crank=data.crank??state.turn;
    const actors=(data.actors??state.actors).map((actor,i)=>{
      const pose={...actor,x:actor.x,y:.086,z:actor.y,size:2.24,time,
        action:Math.max(actor.action||0,data.tools?.[i]?.fired??0),ry:i===0?.15:-.18};
      if(playing)scene.ring(actor.x,.104,actor.y,.37,.025,glow(i?mint:gold,.86),'xz',20);
      if(!playing)return forgePose(pose,null,i,low);
      const target=crank[i]?[wheels[i][0]+(i?.69:-.69),.92,wheels[i][1]]:toolTarget[i];
      return forgePlayer(data,pose,i,target,low);
    });
    heroes(scene,forms,actors,transform,upgrade);
    return {labels,actors,anchors,toolTarget,witch:{x:0,y:1.55,z:-4.90,size:2.70}};
  }

  function draw(ctx,stage,data) {
    const {state,mode,forms,needed,mission,prompt,prompts,transform,work,upgrade,result}=data;
    const {canvas,scene}=window.Hell3D.stage(), time=state.elapsed;
    const impact=reduced()?0:state.flash*Math.sin(time*55)*.12;
    const tall=stage===1?limit(-window.Hell3D.playfieldBounds(ctx).top/67.5,0,1):0;
    const camera=stage===0?
      {eye:[-.90,7.84+impact,14.15],target:[0,1.01,0],fov:37.3}:
      {eye:[0,12.25+impact,18.4],target:[0,.38+.24*tall,.42-1.40*tall],fov:28.7};
    scene.begin(stage===0?'rail-side':'forge',camera,time);
    if(stage===0)scene.lightCampaign?.('mine',[-4.25,1.05,rails[state.target]]);
    else scene.lightCampaign?.('forge',[work.hot[0],1.24,work.hot[1]],.70+.65*unit(data.combo?.pulse));
    const layout = stage===0?mine(scene,state,mode,forms,mission,prompt,transform):forge(scene,data,forms,transform,upgrade,result);
    if(transform) window.HellDemoTransform3D?.draw(scene,transform,layout);
    else if(stage===1&&!result)forgeEffects(scene,data,forms,layout.actors,layout.toolTarget,time,upgrade?.time,{chamber:true});
    scene.end();
    window.Hell3D.present(ctx,canvas);
    if(stage===1){
      const {chamberGlow,chamberHUD}=window.HellDemoScenes;
      const quiet=reduced(), intensity=quiet?1:.93+.07*Math.sin(time*6);
      chamberGlow(ctx,scene,[
        [[-6,1.56,-5.42],2.55,'#ff7e31',.77*intensity],[[6,1.56,-5.42],2.55,'#ff9a3f',.78*intensity],
        [[work.hot[0],1.23,work.hot[1]],.81,'#ff8943',result ? .15 : .35+.30*work.meter],
        [[0,1.19,0],1.82,'#ffcb79',.71*state.flash+.26*unit(data.combo?.pulse)]
      ]);
      if(transform||upgrade)return;
      if(result){tags(ctx,layout.labels);return;}
      forgeHUD(ctx,data,{y:window.Hell3D.playfieldBounds(ctx).top+53});
      chamberHUD(ctx,{complete:state.complete,needed,flash:state.flash},prompts,gold);
      return;
    }
    if (transform||upgrade) return;
    tags(ctx,layout.labels.concat([{x:480,y:497,label:state.complete+' / '+needed,
      color:state.flash?gold:cream,size:18,strong:state.complete===needed}]));
    if(result)return;
    turnTag(ctx,scene,layout.turnPoint,prompt);
  }

  window.HellDemoMineForge3D=Object.freeze({draw,statusPill,actionBadges,pathMarks,forgeDetail,forgeHUD,forgePose,forgePlayer,forgeEffects});
})();
