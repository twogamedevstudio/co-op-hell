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

  function forgePose(pose,swing,i,low=reduced(),tail=0){
    if(low||!swing||swing.player!==i)return pose;
    const t=(swing.age+tail)/window.HellDemoB.forgeLayout.swingTime;
    if(t>=1.75)return pose;
    const wind=t<.57?Math.sin(t/.57*Math.PI/2):Math.max(0,1-(t-.57)/.24), down=t>=.57&&t<1.75?
      Math.sin(limit((t-.57)/.43,0,1)*Math.PI/2)*limit((1.75-t)/.75,0,1):0;
    return {...pose,y:pose.y+pose.size*(.21*wind-.13*down),rz:(i?-1:1)*(.47*wind-.80*down),
      rx:.26*down,action:Math.max(pose.action??0,.36*wind+down)};
  }

  function forgeDetail(scene,data,active,add,{scale=1,floor=0,depth=0,guides=true,ending=false,tail=0}={}) {
    const {state,work,near}=data, {wheels,divider,edge,centerRadius,plateRadius,swingTime}=window.HellDemoB.forgeLayout;
    const {angle,phase,turn,swing,elapsed}=state, {striker,station,goal,hot,shape,plateAngle}=work;
    const d=scene.ink, low=reduced(), tint=striker?mint:gold;
    const point=(x,y,z)=>[x*scale,floor+y*scale,depth+z*scale];
    const block=(x,y,z,w,h,b,color,ry=0)=>d.box(...point(x,y,z),w*scale,h*scale,b*scale,color,0,ry);
    const disk=(x,y,z,a,b,h,color)=>d.tube(point(x,y,z),point(x,y+h,z),a*scale,b*scale,color,36);
    const ring=(x,y,z,r,w,color)=>d.ring(...point(x,y,z),r*scale,w*scale,color,'xz',32);
    const polar=(a,r,h)=>point(Math.cos(a)*r,h,Math.sin(a)*r);
    const turning=phase==='turn', finished=shape.drawn===1, clean=ending&&finished;
    const impact=swing?.impact?limit(1-(swing.age+tail-swingTime)/.35,0,1):0;
    const squash=swing?.hit&&!low?impact*.034:0, shake=low?0:squash*1.9*Math.sin(impact*23);
    const a=ending?-.20:plateAngle;
    const [c,s]=[Math.cos(a),Math.sin(a)];
    const aim=point(hot[0],1.20,hot[1]);
    const visibleHot=active&&guides&&!ending&&!state.flash;

    for(const sign of [-1,1]){
      const z=sign*(edge+centerRadius)*.5;
      block(0,.12,z,2*divider,.24,edge-centerRadius+.18,iron);
      for(const x of [-divider,divider])block(x,.25,z,.052,.046,edge-centerRadius+.18,brass);
    }
    disk(0,.01,0,centerRadius,centerRadius,.15,'#574253');
    disk(0,.16,0,1.48,1.14,.57,iron);
    disk(0,.73,0,1.22,plateRadius,.23,'#796b80');
    disk(0,.96,0,plateRadius,plateRadius,.13,'#4e5265');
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
      d.mesh([l,l2,m2,m],[[0,1,2,3]],guard?brass:glow(metal,.20+(swing?.hit?impact*.43:0)));
      d.mesh([m,m2,r2,r],[[0,1,2,3]],guard?brass:ending&&!finished?'#744f61':'#6e7e99');
      d.line([l,l2],.020*scale,metal);
    }

    wheels.forEach(([x,z],i)=>{
      const color=i?mint:gold, side=i?1:-1;
      ring(x,.045,z,.55,.045,glow(color,work.wheelsNear[i]?.83:.39));
      const ax=x+side*.69;
      block(ax,.44,z,.27,.86,.49,iron);
      ring(ax,.92,z,.30,.072,glow(color,turn[i]?.91:.41));
      const theta=angle+(turn[i]&&turn[0]!==turn[1]&&!low?turn[i]*.18:0);
      block(ax,.92,z,.59,.058,.064,brass,theta);
      if(active&&guides&&turning)add((i+1)+'P 손잡이',point(ax,.97,.49),color,14);
    });
    if(active&&guides&&!ending){
      const [x,z]=station;
      ring(x,.055,z,work.reach,.052,glow(tint,turning?.48:near[striker]?1:.80));
      d.line([point(x,.08,z),polar(goal,plateRadius+.05,.13)],.038*scale,glow(tint,turning?.48:.82));
      d.line(Array.from({length:11},(_,i)=>polar(goal+work.tolerance*(i/5-1),plateRadius-.075,1.14)),
        .078*scale,glow(tint,work.alignment?1:.72),6);
      const mark=polar(goal,plateRadius-.19,1.13);
      scene.ball(...mark,.091*scale,.070*scale,.091*scale,glow(tint,1),0);
      if(!state.flash)add((striker+1)+'P '+(turning?'표식':'타격'),point(x,.17,z+.64),tint,15);
    }
    if(visibleHot){
      const heat=turning?1:.34+.66*work.meter;
      const flame=low?1:.89+.11*Math.sin(elapsed*11);
      ring(hot[0],1.23,hot[1],.22,.063,glow('#ff8c53',heat));
      scene.ball(...aim,.19*scale,.13*scale*flame,.18*scale,glow('#ffb256',heat),1);
    }
    if((active||data.cleared)&&impact>0){
      const actor=state.actors[swing.player], [x,y,z]=swing.hit?aim:point(actor.x,.26,actor.y);
      const tint=swing.hit?'#ffd590':'#d0b0a2', age=1-impact;
      for(let i=0;i<(low?4:11);i++){
        const angle=i*2.4, r=(low?.27:.16+age*(.57+i%3*.15))*scale, size=(.028+.036*impact)*scale*Math.sqrt(impact);
        scene.ball(x+Math.cos(angle)*r,y+(low?.18:.12+Math.sin(age*Math.PI*.78)*(.27+i%4*.14))*scale,
          z+Math.sin(angle)*r,size,size,size,glow(tint,impact),0);
      }
      d.ring(x,y+.039*scale,z,(.22+(low?0:age*.48))*scale,.043*scale*impact,glow(tint,impact),'xz',24);
    }
    return [aim,aim];
  }

  function forgeHUD(ctx,{state,work},{x:center=480,y=77}={}) {
    const {striker,brake,meter}=work, {phase,turn,flash,miss,notice,spin,precision}=state;
    const turning=phase==='turn', conflict=turn[0]&&turn[1]&&turn[0]!==turn[1];
    const title=flash?'탕! · 검이 다듬어졌어요':!turning?(striker+1)+'P 타격 · 식기 전에!':
      conflict?'방향을 맞춰요!':brake?'지금 둘 다 방향키 놓기!':precision?'지나쳤어요 · 천천히 맞춰요':
        spin?'회전 중 · 색 표식에 멈춰요':(striker+1)+'P 표식 · 어느 쪽으로?';
    ctx.save();
    ctx.textAlign='center';ctx.textBaseline='middle';
    ctx.fillStyle='#21182e';
    ctx.beginPath();ctx.roundRect(center-111,y-13,222,miss?59:39,8);ctx.fill();
    ctx.font='800 15px "Malgun Gothic", sans-serif';ctx.fillStyle=conflict?rose:flash?cream:striker?mint:gold;
    ctx.fillText(title,center,y);
    if(turning)[gold,mint].forEach((color,i)=>{
      ctx.fillStyle=turn[i]?color:'#58445e';
      ctx.fillRect(center-49+i*52,y+10,46,6);
    });
    else if(!flash){
      ctx.fillStyle='#58445e';ctx.fillRect(center-89,y+10,178,6);
      ctx.fillStyle=meter<.25?rose:striker?mint:gold;ctx.fillRect(center-89,y+10,178*meter,6);
    }
    if(miss){
      ctx.fillStyle=rose;ctx.fillText(notice,center,y+34);
    }
    ctx.restore();
  }

  function forgeEffects(scene,data,forms,actors,targets,time,tail=0){
    const {state,work}=data, i=work.striker, form=forms[i], swing=state.swing;
    if(!form||!targets||state.phase!=='strike')return;
    const fx=[null,null], aim=targets.slice();
    const impact=swing?.hit&&swing.impact?limit(1-(swing.age+tail-window.HellDemoB.forgeLayout.swingTime)/.35,0,1):0;
    const filling=!swing&&work.filled&&form.id==='bucket';
    const charging=!swing&&work.armed||filling||!swing?.impact&&swing?.hit;
    if(filling){
      const a=actors[i];
      aim[i]=[a.x,a.y+a.size*.24,a.z+.25];
    }
    fx[i]={id:form.id,engaged:charging,progress:filling?1:limit(work.charge,0,1),fired:impact};
    window.HellToolEffects3D?.draw(scene,fx,actors,aim,time);
  }

  function forge(scene,data,forms,transform,upgrade,result) {
    const {state}=data;
    const time=state.elapsed, labels=[];
    const anchors=workbench(scene,transform);
    const add=(label,point,color,size)=>labels.push({...marker(scene,point,label,color,true),size});
    const toolTarget=forgeDetail(scene,data,true,add,{guides:!transform&&!upgrade&&!result,
      ending:!!(result||upgrade||transform),tail:upgrade?.time??(transform||result?1:0)});
    if(result||transform)add(data.work.shape.drawn===1?'완성된 검':'뒤틀린 미완성 칼날',[0,1.27,-1.98],
      data.work.shape.drawn===1?gold:rose,18);
    const actors=state.actors.map((actor,i)=>forgePose({x:actor.x,y:.055,z:actor.y,size:1.52,time,
      action:Math.max(actor.action||0,data.tools[i].fired),moving:actor.moving,
      ry:i===0?.15:-.18,pose:i===0?'hammer':'channel'
    },!transform&&!upgrade&&!result&&state.swing,i));
    heroes(scene,forms,actors,transform,upgrade);
    return {labels,actors,anchors,toolTarget,witch:{x:0,y:1.55,z:-4.90,size:2.70}};
  }

  function draw(ctx,stage,data) {
    const {state,mode,forms,needed,mission,prompt,prompts,transform,work,upgrade,result}=data;
    const {canvas,scene}=window.Hell3D.stage(), time=state.elapsed;
    const impact=reduced()?0:state.flash*Math.sin(time*55)*.12;
    const camera=stage===0?
      {eye:[-.90,7.84+impact,14.15],target:[0,1.01,0],fov:37.3}:
      {eye:[.32,9.3+impact,11.55],target:[0,.46,0],fov:38.2};
    scene.begin(stage===0?'rail-side':'forge',camera,time);
    if(stage===0)scene.lightCampaign?.('mine',[-4.25,1.05,rails[state.target]]);
    else scene.lightCampaign?.('forge',[work.hot[0],1.24,work.hot[1]],.44);
    const layout = stage===0?mine(scene,state,mode,forms,mission,prompt,transform):forge(scene,data,forms,transform,upgrade,result);
    if(transform) window.HellDemoTransform3D?.draw(scene,transform,layout);
    else if(stage===1&&!result)forgeEffects(scene,data,forms,layout.actors,layout.toolTarget,time,upgrade?.time);
    scene.end();
    window.Hell3D.present(ctx,canvas);
    if (transform||upgrade) return;
    tags(ctx,layout.labels.concat([{x:stage===1?868:480,y:stage===1?78:497,label:state.complete+' / '+needed,
      color:state.flash?gold:cream,size:18,strong:state.complete===needed}]));
    if(result)return;
    if(prompts){
      forgeHUD(ctx,data);
      relayHUD(ctx,prompts);
    }
    else turnTag(ctx,scene,layout.turnPoint,prompt);
  }

  window.HellDemoMineForge3D=Object.freeze({draw,relayHUD,pathMarks,forgeDetail,forgeHUD,forgePose,forgeEffects});
})();
