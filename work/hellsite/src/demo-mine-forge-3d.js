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

  function relayHUD(ctx,prompts,y=488) {
    ctx.save();
    ctx.textAlign='center';ctx.textBaseline='middle';
    for(const [i,prompt] of prompts.entries()){
      if(!prompt)continue;
      const x=i?650:310,tint=i?mint:gold;
      const key=(prompt.key??'—')+(prompt.hold?' 꾹':'');
      ctx.font='800 15px "Malgun Gothic", sans-serif';
      const keyWidth=ctx.measureText(key).width+22;
      const width=keyWidth+ctx.measureText(prompt.label).width+67;
      const left=x-width/2;
      ctx.beginPath();ctx.roundRect(left,y-17,width,34,9);
      ctx.fillStyle='#21182eee';ctx.fill();
      ctx.strokeStyle=prompt.key?tint:'#806d92';ctx.lineWidth=1.4;ctx.stroke();
      ctx.fillStyle=tint;ctx.fillText((i+1)+'P',left+19,y);
      ctx.beginPath();ctx.roundRect(left+36,y-11,keyWidth,22,5);
      ctx.fillStyle=prompt.key?tint:'#443850';ctx.fill();
      ctx.fillStyle=prompt.key?ink:cream;ctx.fillText(key,left+36+keyWidth/2,y);
      ctx.textAlign='left';ctx.fillStyle=cream;ctx.fillText(prompt.label,left+46+keyWidth,y);
      ctx.textAlign='center';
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
      {x:-6.25+.14*Math.sin(time*4),y:.18,z:mix(railZ,loadZ,.65),size:1.86,time,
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

  function anvil(scene, x,{scale=1,floor=0,depth=0}={}) {
    const d = scene.ink;
    const at=([px,y,z])=>[px*scale,floor+y*scale,depth+z*scale];
    const block=(y,w,h,thick,color)=>d.box(...at([x,y,.09]),w*scale,h*scale,thick*scale,color);
    block(.31,1.54,.62,1.24,'#6c4b55');
    block(.68,1.10,.22,.87,'#63566c');
    block(.86,.72,.22,.68,iron);
    block(1.04,1.63,.25,.92,steel);
    d.mesh([[x+.75,.94,-.33],[x+.75,1.17,-.33],[x+.75,1.17,.51],[x+.75,.94,.51],[x+1.28,1.07,.09]].map(at),
      [[0,1,4],[1,2,4],[2,3,4],[3,0,4]],'#858299');
  }

  function coolant(scene,x,marked,flash) {
    const d = scene.ink, z=.12;
    d.box(x,.37,z,1.6,.74,1.05,'#74505d');
    d.box(x,.77,z,1.69,.10,1.20,brass);
    for (let i=0;i<10;i++) {
      const a=i*Math.PI*2/10, b=a+Math.PI*2/10;
      d.mesh([[x+.42*Math.cos(a),.82,z+.39*Math.sin(a)],[x+.42*Math.cos(b),.82,z+.39*Math.sin(b)],
        [x+.59*Math.cos(b),1.37,z+.55*Math.sin(b)],[x+.59*Math.cos(a),1.37,z+.55*Math.sin(a)]],[[0,1,2,3]],i%2?'#895a62':'#765264');
    }
    d.ring(x,1.37,z,.57,.047,brass,'xz',18);
    d.tube([x,1.225,z],[x,1.244,z],.48,.48,glow(mint,marked?.56:.12),14);
    if (flash) {
      const age=1-flash/.38;
      for(let i=0;i<8;i++){
        const r=.15+age*.31,a=i*2.4, n=.071+age*.07;
        scene.ball(x+Math.cos(a)*r,1.45+age*(.76+i%3*.29),z+Math.sin(a)*r,n,n,n,glow('#d9f5ed',.31),0);
      }
    }
  }

  function workbench(scene, stage, transform) {
    const d=scene.ink;
    d.box(0,.53,-2.92,8.45,1.06,1.17,'#6f4d5a');
    d.box(0,1.11,-2.92,8.52,.19,1.26,'#ac725d');
    for (const x of [-4.05,4.05]) d.box(x,.58,-2.35,.16,1.15,.14,brass);
    // Tools stay at the stations that use them. Their supported poses also
    // supply the exact anchors for the transformation effect.
    const fixtures=[
      {id:'hammer',x:-4.39,y:.69,z:-.52,size:.84,ry:-.43,rz:-.25},
      {id:'anvil',x:-5.33,y:.41,z:-1.27,size:.82,ry:.29,rz:0},
      {id:'bellows',x:-2.64,y:.87,z:-1.73,size:.86,ry:.41,rz:0},
      {id:'tongs',x:-1.10,y:.88,z:-1.69,size:.86,ry:.09,rz:-.29},
      {id:'bucket',x:4.63,y:.57,z:-1.49,size:.86,ry:-.32,rz:.05}
    ];
    for(const {x,y,z} of fixtures){
      d.box(x,y*.50,z,.86,y,.78,'#6f4d5a');
      d.box(x,y-.035,z,.91,.07,.82,'#a2705d');
    }
    const anchors=shelf(scene,fixtures,transform);
    for(const x of [-6.27,6.27]){
      d.box(x,.20,-1.52,1.63,.41,1.46,'#6f4d55');
      for(let i=0;i<3;i++)d.box(x-.55+i*.52,.49,-1.4,.44,.22,.83,i%2?'#ac8694':'#776775');
      prop(scene,'barrel',x-.14,.03,1.83,.84,{ry:stage*.32});
    }
    return anchors;
  }

  function forgeDetail(scene,data,active,add,{scale=1,floor=0,depth=0,guides=true}={}) {
    const {state,mode,work,pads,near,prompts}=data;
    const {phase,flash,beats,firstSide,flip,heat,pressure,spark,elapsed}=state;
    const {x,mark,lead,padRadius}=work, d=scene.ink;
    const {hitOffset,hearth,bath}=window.HellDemoB.forgeLayout;
    const point=(px,py,pz)=>[px*scale,floor+py*scale,depth+pz*scale];
    if(data.ore)return oreDetail(scene,data,active&&guides,add,point,scale);
    const tint=phase==='overheat'?rose:lead?mint:gold, ready=phase==='strike'||phase==='quench'||phase==='dip'||mode===2;
    const wet=mode===0&&(phase==='quench'||flash);
    const bladeX=wet?x+bath.x:x, bladeZ=wet?bath.z:.20;
    const bladeY=wet?(flash?.62:.91):mode===1?1.64-.19*pressure:1.28;
    const aim=wet?point(bladeX,.68,bladeZ):point(x+mark,bladeY+.12,bladeZ);
    const impact=spark?point(spark.x,mode===0?(spark.player?.68:1.64):bladeY+.09,spark.z):null;
    const targets=point=>[0,1].map(i=>spark?.player===i?impact:point);
    if(mode===0){
      const [wx,wy,wz]=point(x+bath.x,.56,bath.z);
      d.tube(point(x+bath.x,0,bath.z),[wx,wy,wz],.28*scale,.38*scale,'#745569',13);
      d.tube(point(x+bath.x,.555,bath.z),point(x+bath.x,.58,bath.z),.32*scale,.32*scale,glow(mint,wet?.92:.36),14);
      d.ring(wx,wy,wz,.38*scale,.040*scale,brass,'xz',16);
      const hx=x+hearth.x, hz=hearth.z;
      d.box(...point(hx,.47,hz),.76*scale,.94*scale,.67*scale,'#704a57');
      d.box(...point(hx,.95,hz-.08),.66*scale,.24*scale,.57*scale,'#98666a');
      d.box(...point(hx,1.13,hz-.17),.34*scale,.23*scale,.43*scale,'#604153');
      d.box(...point(hx,.48,hz+.34),.62*scale,.49*scale,.049*scale,ink);
      d.box(...point(hx,.44,hz+.37),.45*scale,.29*scale,.033*scale,glow('#ff873e',.42+heat*.56));
      for(const dx of [-.16,0,.16])d.box(...point(hx+dx,.48,hz+.39),.036*scale,.38*scale,.036*scale,iron);
      d.box(...point(hx,.24,hz+.39),.63*scale,.065*scale,.10*scale,brass);
    }
    const bends=mode===0&&!flash?[0,beats===0||beats===1&&firstSide===1?.27:0,0,
      beats===0||beats===1&&firstSide===-1?.27:0,0]:[0,0,0,0,0];
    const offsets=[-1.19,-hitOffset,0,hitOffset,1.19];
    const roll=flip?Math.PI*(1-flip/.43):0, lift=Math.sin(roll)*.37;
    for(let i=0;i<offsets.length-1;i++){
      const a=offsets[i],b=offsets[i+1],bend=bends[i+1]-bends[i];
      const mid=(a+b)/2;
      const warm=mode===0&&!flash&&offsets[i]<=mark&&mark<=offsets[i+1]&&heat>.05;
      const color=warm?(ready?glow(gold,.93):glow(rose,.16+heat*.60)):steel;
      d.box(...point(bladeX+(wet?0:mid),bladeY+lift+Math.cos(roll)*(bends[i]+bends[i+1])/2,
        bladeZ+(wet?mid*.80:0)),
        (Math.hypot(b-a,bend)+.025)*scale*(wet?.80:1),.09*scale,(i===3?.20:.31)*scale,color,roll,wet?Math.PI/2:0,
        Math.atan2(Math.cos(roll)*bend,b-a));
    }
    if(!active)return targets(aim);
    if(flash){
      burst(scene,impact??aim,flash,mint,scale);
      add('완성!',point(x,2.36,.29),mint,17);
      return targets(aim);
    }
    if(!guides)return targets(aim);
    const bend=mode===0&&!wet?mark<0?bends[1]:bends[3]:0;
    const markPoint=wet?aim:point(x+mark,bladeY+.085+bend,bladeZ);
    if(phase!=='flip'){
      d.ring(...markPoint,.247*scale,(ready?.047:.022)*scale,glow(tint,ready?1:.45),'xz',lead?19:4);
      if(ready)d.tube(markPoint,[markPoint[0],markPoint[1]+.16*scale,markPoint[2]],.052*scale,0,glow(tint),5);
    }
    if(mode===0&&phase==='heat'&&heat>.04&&near[1]&&state.actors[1].action>.3){
      const caster=state.actors[1];
      scene.line(point(caster.x,1.19,caster.y),point(x+hearth.x,.55,hearth.z+.41),.030*scale,glow(mint,.65));
      scene.line(point(x+hearth.x,1.25,hearth.z),markPoint,.034*scale,glow(rose,.85));
    }
    if(mode===1&&pressure>0){
      const bracer=state.actors[0];
      scene.line(point(bracer.x,1.19,bracer.y),aim,.030*scale,glow(gold));
    }
    if(spark){
      const step=1-spark.life/.24, [sx,sy,sz]=impact;
      for(let i=0;i<6;i++){
        const angle=i*2.4, r=(.19+step*.37)*scale, size=(.052-step*.036)*scale;
        scene.ball(sx+Math.cos(angle)*r,sy+(.13+step*.52)*scale,sz+Math.sin(angle)*r,
          size,size,size,glow(spark.player?mint:gold,1),0);
      }
    }
    pads.forEach(([px,pz],i)=>{
      const mover=state.actors[i], color=i?mint:gold, on=near[i], show=!!prompts[i]?.key;
      const [bx,by,bz]=point(px,.075,pz);
      d.ring(bx,by,bz,padRadius*scale,.050*scale,glow(color,on?1:show?.74:.31),'xz',30);
      d.ring(bx,by+.004,bz,.39*scale,.016*scale,glow(color,on?.74:.28),'xz',i?20:4);
      d.box(bx,by+.003,bz+(padRadius-.08)*scale,.24*scale,.027*scale,.084*scale,glow(color));
      if(!on&&show)pathMarks(d,[mover.x*scale,depth+mover.y*scale],[bx,bz],color,elapsed,by+.012);
      add((i+1)+'P',point(px+(i?.64:-.64),.14,pz+.16),color,14);
    });
    return targets(markPoint);
  }

  function oreShape(d,[x,y,z],shape,color,size){
    const tint=glow(color,.65);
    if(shape==='round')d.ball(x,y,z,size*.45,size*.45,size*.45,tint,2);
    else if(shape==='square')d.box(x,y,z,size*.76,size*.76,size*.76,tint,.12,.34,.08);
    else if(shape==='diamond')d.box(x,y,z,size*.71,size*.71,size*.25,tint,0,0,Math.PI/4);
    else {
      const r=size*.46, low=y-size*.36;
      d.mesh([[x,y+size*.60,z],[x-r,low,z-r],[x+r,low,z-r],[x+r,low,z+r],[x-r,low,z+r]],
        [[0,1,2],[0,2,3],[0,3,4],[0,4,1],[4,3,2,1]],tint);
    }
  }

  function oreDetail(scene,{ore,work,state,pads,prompts,near},active,add,point,scale){
    const {bins,order,filled,carry,docks}=ore, d=scene.ink, colors=[gold,mint];
    const {padRadius}=window.HellDemoB.forgeLayout;
    function disk(p,r,h,color,n=14){
      d.tube(p,[p[0],p[1]+h*scale,p[2]],r*scale,r*scale,color,n);
    }
    bins.forEach(({owner,shape,pad:[x,z]},id)=>{
      const rack=x+(owner?.68:-.68), color=colors[owner];
      d.box(...point(rack,.24,z),.62*scale,.46*scale,.86*scale,'#64465b');
      d.box(...point(rack,.47,z),.70*scale,.12*scale,.92*scale,glow(color,.38));
      if(!carry.includes(id)&&!order.slice(0,filled).includes(id))oreShape(d,point(rack,shape==='diamond'?.87:.78,z),shape,color,.58*scale);
    });
    disk(point(work.x,.035,1.75),.355,.36,'#5a4359',8);
    disk(point(work.x,.397,1.75),.388,.062,brass,8);
    for(let i=0;i<filled;i++){
      const bin=bins[order[i]];
      oreShape(d,point(work.x+(i-1)*.165,.59,1.75),bin.shape,colors[bin.owner],.22*scale);
    }
    carry.forEach((id,i)=>{
      if(id===null)return;
      const {x,y}=state.actors[i];
      oreShape(d,point(x+(i?-.35:.35),1.40,y+.20),bins[id].shape,colors[i],.48*scale);
    });
    if(active){
      docks.forEach(([x,z],i)=>{
        d.ring(...point(x,.076,z),padRadius*scale,.034*scale,glow(colors[i],.48),'xz',22);
        add((i+1)+'P',point(x+(i?.47:-.47),.12,z+.38),colors[i],13);
      });
      pads.forEach(([x,z],i)=>{
        if(!prompts[i]?.key)return;
        const [px,py,pz]=point(x,.082,z), color=colors[i];
        d.ring(px,py,pz,padRadius*scale,.054*scale,glow(color,near[i]?1:.74),'xz',25);
        const a=state.actors[i], from=point(a.x,0,a.y);
        if(!near[i])pathMarks(d,[from[0],from[2]],[px,pz],color,state.elapsed,py);
      });
    }
    return pads.map(([x,z])=>point(x,.63,z));
  }

  function oreGlyph(ctx,x,y,shape,color){
    ctx.fillStyle=color;
    ctx.beginPath();
    if(shape==='round')ctx.arc(x,y,7.7,0,2*Math.PI);
    else if(shape==='square')ctx.roundRect(x-7,y-7,14,14,1.5);
    else if(shape==='diamond'){
      ctx.moveTo(x,y-9);ctx.lineTo(x+7,y);ctx.lineTo(x,y+9);ctx.lineTo(x-7,y);
    }else{
      ctx.moveTo(x,y-9);ctx.lineTo(x+8,y+7);ctx.lineTo(x-8,y+7);
    }
    ctx.closePath();ctx.fill();
  }

  function oreHUD(ctx,ore,state,center,y){
    const {order,bins,filled}=ore, colors=[gold,mint];
    ctx.save();
    ctx.textAlign='center';ctx.textBaseline='middle';ctx.font='800 13px "Malgun Gothic", sans-serif';
    ctx.beginPath();ctx.roundRect(center-116,y-18,232,state.miss?81:64,10);ctx.fillStyle='#21182e';ctx.fill();
    ctx.fillStyle=cream;ctx.fillText('광석 순서',center,y-7);
    order.forEach((id,i)=>{
      const {shape,owner}=bins[id], x=center+(i-1)*62, color=colors[owner];
      ctx.globalAlpha=i===filled?1:i<filled?.64:.56;
      ctx.beginPath();ctx.roundRect(x-25,y+5,50,31,6);
      ctx.fillStyle='#4b3c59';ctx.fill();ctx.strokeStyle=color;ctx.lineWidth=i===filled?2.3:1;ctx.stroke();
      oreGlyph(ctx,x-9,y+20,shape,color);
      ctx.fillStyle=color;ctx.fillText(i<filled?'✓':(owner+1)+'P',x+10,y+20);
    });
    ctx.globalAlpha=1;
    if(state.miss){ctx.fillStyle=rose;ctx.fillText(state.notice,center,y+49);}
    ctx.restore();
  }

  function forgeHUD(ctx,{mode,state,work,ore},{x:center=480,y=78}={}) {
    if(state.flash||!work)return;
    if(ore){oreHUD(ctx,ore,state,center,y);return;}
    const {pattern,lead,meter,band,stopHeat}=work;
    const {phase,beats,windowLeft,miss,notice}=state;
    const timed=windowLeft>0, color=lead?mint:gold;
    ctx.save();
    ctx.textAlign='center';ctx.textBaseline='middle';
    ctx.fillStyle='#21182e';
    ctx.beginPath();ctx.roundRect(center-81,y-14,162,miss?57:42,9);ctx.fill();
    pattern.forEach((player,i)=>{
      const x=center+(i-(pattern.length-1)/2)*23, tint=player?mint:gold;
      const lit=i===beats+(mode===1&&phase==='dip'?1:0);
      ctx.globalAlpha=i<beats||lit?1:.34;
      ctx.beginPath();ctx.arc(x,y,5.2,0,Math.PI*2);
      ctx.strokeStyle=tint;ctx.lineWidth=lit?2.6:1.4;ctx.stroke();
      if(i<beats||mode===1&&i===0&&phase==='dip'){ctx.fillStyle=tint;ctx.fill();}
    });
    ctx.globalAlpha=1;
    const left=center-66,width=132,barY=y+11;
    ctx.fillStyle='#594761';ctx.fillRect(left,barY,width,8);
    if(band){
      const x=left+width*band[0], w=width*(band[1]-band[0]);
      ctx.fillStyle=stopHeat?'#a17c3b':'#645434';ctx.fillRect(x,barY,w,8);
      ctx.strokeStyle=gold;ctx.lineWidth=1;ctx.strokeRect(x,barY-.5,w,9);
      ctx.fillStyle=phase==='overheat'?rose:stopHeat?cream:mint;ctx.fillRect(left+width*meter-1.5,barY-3,3,14);
    }else{
      ctx.fillStyle=timed&&meter<.25?rose:color;ctx.fillRect(left,barY,width*meter,8);
    }
    if(miss){
      ctx.font='800 15px "Malgun Gothic", sans-serif';
      ctx.fillStyle=rose;ctx.fillText(notice,center,y+31);
    }
    ctx.restore();
  }

  function forge(scene,data,forms,transform,upgrade) {
    const {state,mode,work}=data, {stations}=window.HellDemoB.forgeLayout;
    const time=state.elapsed, labels=[];
    const anchors=workbench(scene,mode,transform);
    stations.forEach(x=>{
      if(mode===1)coolant(scene,x,x===work.x,x===work.x?state.flash:0);
      else anvil(scene,x);
    });
    const add=(label,point,color,size)=>labels.push({...marker(scene,point,label,color,true),size});
    const toolTarget=forgeDetail(scene,data,true,add,{guides:!transform&&!upgrade});
    const actors=state.actors.map((actor,i)=>({x:actor.x,y:.16,z:actor.y,size:1.86,time,
      action:Math.max(actor.action||0,data.tools[i].fired),moving:actor.moving,
      ry:i===0?.15:-.18,pose:i===0?'hammer':'channel'
    }));
    heroes(scene,forms,actors,transform,upgrade);
    return {labels,actors,anchors,toolTarget,witch:{x:0,y:1.55,z:-4.90,size:2.70}};
  }

  function draw(ctx,stage,data) {
    const {state,mode,forms,needed,mission,prompt,prompts,tools,transform,work,upgrade}=data;
    const {canvas,scene}=window.Hell3D.stage(), time=state.elapsed;
    const impact=state.flash*Math.sin(time*55)*.12;
    const camera=stage===0?
      {eye:[-.90,7.84+impact,14.15],target:[0,1.01,0],fov:37.3}:
      {eye:[1.30,7.0+impact,13.60],target:[0,1.22,.61],fov:39.4};
    scene.begin(stage===0?'rail-side':'forge',camera,time);
    if(stage===0)scene.lightCampaign?.('mine',[-4.25,1.05,rails[state.target]]);
    else scene.lightCampaign?.('forge',[work.x+work.mark,1.24,.27],.20+state.heat*.80);
    const layout = stage===0?mine(scene,state,mode,forms,mission,prompt,transform):forge(scene,data,forms,transform,upgrade);
    if(transform) window.HellDemoTransform3D?.draw(scene,transform,layout);
    else if(!upgrade)window.HellToolEffects3D?.draw(scene,tools??state.tools,layout.actors,layout.toolTarget,time);
    scene.end();
    window.Hell3D.present(ctx,canvas);
    if (transform||upgrade) return;
    tags(ctx,layout.labels.concat([{x:480,y:497,label:state.complete+' / '+needed,
      color:state.flash?gold:cream,size:18,strong:state.complete===needed}]));
    if(prompts){
      forgeHUD(ctx,data);
      relayHUD(ctx,prompts);
    }
    else turnTag(ctx,scene,layout.turnPoint,prompt);
  }

  window.HellDemoMineForge3D=Object.freeze({draw,relayHUD,pathMarks,forgeDetail,forgeHUD,forgeAnvil:anvil});
})();
