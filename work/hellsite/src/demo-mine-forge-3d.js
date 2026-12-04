(() => {
  'use strict';

  const ink = '#242033', iron = '#554960', steel = '#adb3bf', brass = '#bd8a59';
  const oak = '#745141', cream = '#fff2db', mint = '#81efcf', gold = '#ffd08a';
  const lilac = '#d7a1fa', rose = '#ffaf99';
  const rails = [-2.35, 0, 2.35];
  const stations = [-3.28, 0, 3.28];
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

  function beatMarks(d,x,y,z,pattern,done,armed,scale=1) {
    pattern.forEach((player,i)=>{
      const px=x+(i-(pattern.length-1)/2)*.32*scale, tint=player?mint:gold;
      d.ring(px,y,z,.108*scale,.025*scale,glow(tint,armed&&i===done?.99:.43),'xy',player?14:4);
      if(i<done)d.ball(px,y,z,.072*scale,.072*scale,.056*scale,glow(tint,.89),0);
    });
  }

  function burst(scene, origin, flash, color) {
    if (!flash) return;
    const step = limit(1-flash/.38,0,1), [x,y,z] = origin;
    scene.ring(x,y+.17,z,.25+step*1.12,.024,glow(color),'xz',25);
    for (let i=0;i<9;i++) {
      const angle = i*Math.PI*2/9, length = (.5+i%3*.20)*step;
      const height = .25 + Math.sin(step*Math.PI)*(.44+i%3*.13);
      const dimension = .038+flash*.09;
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

  function anvil(scene, x, heat, marked) {
    const d = scene.ink;
    d.box(x,.31,.09,1.54,.62,1.24,'#6c4b55');
    d.box(x,.68,.09,1.10,.22,.87,'#63566c');
    d.box(x,.86,.09,.72,.22,.68,iron);
    d.box(x,1.04,.09,1.63,.25,.92,steel);
    d.mesh([[x+.75,.94,-.33],[x+.75,1.17,-.33],[x+.75,1.17,.51],[x+.75,.94,.51],[x+1.28,1.07,.09]],
      [[0,1,4],[1,2,4],[2,3,4],[3,0,4]],'#858299');
    const material = heat>=1 ? glow(gold,.92) : heat>.28 ? glow('#e56e6f',heat*.64) : '#adb0ba';
    d.box(x+.04,1.21,.13,.96,.08,.29,material,0,.15,0);
    if (marked) scene.ring(x,.055,.16,1.13,.032,glow(gold),'xz',25);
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

  function emblemStand(scene,x,mark,selected,resonant,time) {
    const d=scene.ink;
    d.box(x,.42,0,1.66,.84,1.12,'#765867');
    d.box(x,.88,0,1.84,.18,1.22,iron);
    d.tube([x,1.08,.10],[x,1.17,.10],.54,.54,mark?glow(gold,.32):'#84678a',11);
    scene.ring(x,1.25,.10,.50,.026,selected?glow(mint,.52):brass,'xz',18);
    if(resonant){
      const height=1.57+Math.sin(time*6)*.085;
      scene.model('crystal',{x,y:height,z:.11,scale:.68,ry:time*2.3});
      scene.ring(x,height,.10,.56,.024,glow(lilac),'xy',22);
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
      {id:'bucket',x:4.69,y:.57,z:-.41,size:.86,ry:-.32,rz:.05}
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

  function forge(scene,state,mode,forms,prompt,transform,pads,near,upgrade) {
    const time = state.elapsed, flashing = state.flash>0;
    const charged = state.window, resonant = state.beats>0;
    const active = flashing ? state.served ?? state.target : state.target;
    const targetX = stations[active], hotX = targetX;
    const marked = pads??[[targetX-.82,1.73],[targetX+.82,1.73]];
    const positions = state.actors??marked.map(([x,y])=>({x,y,moving:false,action:0}));
    const colors=[gold,mint];
    const anchors = workbench(scene,mode,transform);
    stations.forEach((position,i)=>{
      const target = active===i, selected = target&&!flashing&&near?.some(Boolean);
      const tint = target ? glow(gold,.78) : '#9e778f';
      scene.ring(position,.08,.19,1.23,.043,tint,'xz',25);
      if(selected)scene.ring(position,.076,.18,1.39,.041,glow(mint,.65),'xz',27);
      if(mode===1)coolant(scene,position,target,target?state.flash:0);
      else if(mode===2)emblemStand(scene,position,target,selected,resonant&&target,time);
      else anvil(scene,position,target?state.heat:0,target);
    });
    if(!flashing){
      if(mode!==2)gauge(scene,targetX,.98,.94,state.meter,state.window,mode===1?mint:gold);
      if(mode!==1)beatMarks(scene.ink,targetX,1.64,.50,mode===0?[0,0]:[0,1,0],state.beats,mode===2||charged);
      if(state.window)scene.ring(targetX,.10,.19,1.06+.052*Math.sin(time*15),.024,glow(resonant?lilac:gold),'xz',24);
    }
    if(mode===0&&state.heat>.1){
      const caster=positions[1];
      if(near?.[1])scene.line([caster.x,1.29,caster.y],[hotX,1.24,.27],.024+state.heat*.015,glow(charged?gold:rose,.63));
      const spread = state.heat*.42;
      for(let k=0;k<6;k++){
        const u = (time*2.5+k/6)%1;
        const sx = hotX+Math.sin(k*7.6)*u*spread, y = 1.26+u*.84, radius = .025+.039*(1-u);
        scene.ball(sx,y,.27+Math.cos(k*6.4)*u*.38,radius,radius,radius,glow(k%2?gold:rose),0);
      }
    }
    if(mode===1&&state.clamped&&!flashing){
      const y = 1.66-.27*state.meter;
      prop(scene,'tongs',targetX-.34,y,.39,.66,{ry:-.22,rz:-.65});
      scene.ink.box(targetX+.15,y,.38,.48,.092,.25,glow(state.meter>.6?mint:rose,.72),0,.16);
      const caster=positions[0];
      scene.line([caster.x,1.29,caster.y],[targetX-.34,y+.23,.41],.024,glow(gold,.66));
      if(state.meter>.02){
        const caster=positions[1];
        scene.line([caster.x,1.27,caster.y],[targetX+.18,y,.39],.033,glow(mint,.80));
        for(let i=0;i<5;i++){
          const lift=(time*2+i/5)%1,r=.032+.03*lift;
          scene.ball(targetX+(lift-.4)*Math.sin(i*2),y+.10+lift*.65,.36+i*.046,r,r,r,glow(cream,.59),0);
        }
      }
    }
    const actors=positions.map((actor,i)=>({x:actor.x,y:.16,z:actor.y,size:1.86,time,
      action:Math.max(actor.action||0,i===0?state.flash*2.62:0),moving:actor.moving,
      ry:i===0?.15:-.18,pose:i===0?'hammer':'channel'
    }));
    if(!flashing)marked.forEach(([x,z],i)=>{
      const hot=near?.[i], color=colors[i];
      scene.ring(x,.074,z,.69,.035,glow(color,hot?.86:.46),'xz',i?23:4);
      scene.ring(x,.078,z,.57,.017,glow(color,hot?.69:.28),'xz',i?19:4);
      const d=scene.ink;
      d.box(x,.09,z+.61,.24,.027,.09,glow(color,.86));
      if(!hot&&!transform)pathMarks(d,[positions[i].x,positions[i].y],[x,z],color,time,.09);
    });
    heroes(scene,forms,actors,transform,upgrade);
    burst(scene,[targetX,1.19,.16],state.flash,mode===1?mint:mode===2?lilac:gold);
    const labels = flashing?[marker(scene,[targetX,2.38,.34],'완성!',mint,true)]:
      marked.map(([x,z],i)=>({...marker(scene,[x,.13,z+.75],(i+1)+'P',colors[i],prompt?.player===i),size:13}));
    const toolTarget = [targetX,mode===1?1.34:1.20,.30];
    const focus=marked[prompt?.player]??[targetX,.37];
    const turnPoint=[focus[0],prompt?.ready?2.10:1.46,focus[1]];
    return {labels,actors,anchors,toolTarget,turnPoint,witch:{x:0,y:1.55,z:-4.90,size:2.70}};
  }

  function draw(ctx,stage,{state,mode,forms,needed,mission,prompt,prompts,tools,transform,pads,near,upgrade}) {
    const {canvas,scene}=window.Hell3D.stage(), time=state.elapsed;
    const impact=state.flash*Math.sin(time*55)*.12;
    const camera=stage===0?
      {eye:[-.90,7.84+impact,14.15],target:[0,1.01,0],fov:37.3}:
      {eye:[1.30,6.35+impact,12.62],target:[0,1.30,.05],fov:39.4};
    scene.begin(stage===0?'rail-side':'forge',camera,time);
    if(stage===0)scene.lightCampaign?.('mine',[-4.25,1.05,rails[state.target]]);
    else scene.lightCampaign?.('forge',[stations[state.target],1.24,.27],.20+state.heat*.80);
    const layout = stage===0?mine(scene,state,mode,forms,mission,prompt,transform):forge(scene,state,mode,forms,prompt,transform,pads,near,upgrade);
    if(transform) window.HellDemoTransform3D?.draw(scene,transform,layout);
    else if(!upgrade)window.HellToolEffects3D?.draw(scene,tools??state.tools,layout.actors,layout.toolTarget,time);
    scene.end();
    window.Hell3D.present(ctx,canvas);
    if (transform||upgrade) return;
    tags(ctx,layout.labels.concat([{x:480,y:497,label:state.complete+' / '+needed,
      color:state.flash?gold:cream,size:18,strong:state.complete===needed}]));
    if(prompts)relayHUD(ctx,prompts);
    else turnTag(ctx,scene,layout.turnPoint,prompt);
  }

  window.HellDemoMineForge3D=Object.freeze({draw,relayHUD,pathMarks,beatMarks});
})();
