(() => {
  'use strict';

  const ink = '#362744';
  const deep = '#4d375e';
  const brass = '#ac796d';
  const cream = '#fff0dc';
  const gold = '#ffc783';
  const mint = '#90f4dc';
  const violet = '#c191fd';
  const rose = '#ff9abd';
  const pale = '#e5c8f6';
  const laneColors = [violet, rose, mint];
  const roomNames = ['광산', '대장간', '지하 감옥'];
  const playerTint = [gold, mint];
  const actionKeys = ['SPACE', 'ENTER'];
  const clamp = (value, low = 0, high = 1) => Math.max(low, Math.min(high, value));
  const glow = (color, emissive = .88) => ({color, emissive});
  const disc = (scene, x, y, z, r, h, tint, sides = 12) =>
    scene.ink.tube([x,y,z],[x,y+h,z],r,r,tint,sides);
  const mixPoint = (from,to,how) => from.map((axis,i)=>axis+(to[i]-axis)*how);

  function spark(scene, x, y, z, size, tint) {
    scene.ink.tube([x,y-size*.63,z],[x,y,z],0,size*.44,glow(tint),4);
    scene.ink.tube([x,y,z],[x,y+size*.80,z],size*.44,0,glow(tint),4);
  }

  function pulseAlong(scene, from, to, time, tint, count = 7) {
    for (let i = 0; i < count; i++) {
      const u = (time*1.27+i/count)%1;
      const [x,y,z] = mixPoint(from,to,u);
      spark(scene,x,y+.26*Math.sin(Math.PI*u),z,.062+.034*(1-u),tint);
    }
  }

  function marker(scene,x,z,color,r,active,time,baseY=.055) {
    const brightness = active ? glow(color) : brass;
    disc(scene,x,baseY,z,r,.060,deep,12);
    scene.ring(x,baseY+.073,z,r*.89,.025,brightness,'xz',14);
    if (!active) return;
    scene.ring(x,baseY+.079,z,r*.72,.014,glow(color,.52),'xz',12);
    for (let i=0;i<4;i++) {
      const a = i*Math.PI*.5+time*.75;
      spark(scene,x+Math.cos(a)*r*.72,baseY+.18+Math.sin(time*5+i)*.047,z+Math.sin(a)*r*.72,.11,color);
    }
  }

  function beam(scene, from, to, color, time) {
    const mid = mixPoint(from,to,.56);
    mid[1] += .28+Math.sin(time*17)*.09;
    scene.line(from,mid,.025,glow(color));
    scene.line(mid,to,.032,glow(color));
    pulseAlong(scene,from,to,time,color,5);
  }

  function label(ctx, value, x, y, {tint=cream,size=17,align='center'} = {}) {
    ctx.textAlign = align;
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    ctx.font = '750 '+size+'px "Malgun Gothic", "Noto Sans KR", sans-serif';
    ctx.strokeStyle = '#21182f';
    ctx.lineWidth = 4;
    ctx.strokeText(value,x,y);
    ctx.fillStyle = tint;
    ctx.fillText(value,x,y);
  }

  function tag(scene,ctx,{value,at,tint=cream,size=16,nudge=0}) {
    const point=scene.project(at);
    if (point.visible) label(ctx,value,point.x,point.y+nudge,{tint,size});
  }

  function frameCard(ctx,x,y,width,height,tint) {
    ctx.beginPath();
    ctx.roundRect(x,y,width,height,12);
    ctx.fillStyle = '#1e1529e8';
    ctx.fill();
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = tint;
    ctx.stroke();
  }

  function spellCircle(scene, trial, elapsed, stall, finished, result) {
    const y = 2.60;
    const z = -5.22;
    const color = finished ? gold : laneColors[trial];
    const cast = clamp(stall / .78);
    const r = 1.96+cast*.30;
    disc(scene,0,.31,-4.34,1.69,.35,deep,16);
    disc(scene,0,.65,-4.34,1.56,.13,brass,16);
    scene.ring(0,.797,-4.34,1.37,.046,glow(violet,.52),'xz',18);
    scene.ring(0,y,z,r,.054,glow(color,.88),'xy',24);
    scene.ring(0,y,z+.053,r*.83,.019,glow(pale,.55),'xy',24);
    for(let i=0;i<9;i++){
      const a=i*Math.PI*2/9+elapsed*.42;
      spark(scene,Math.cos(a)*r,y+Math.sin(a)*r,z+.09,.09+(i%3)*.025,color);
    }
    // The ring behind the witch stays separate from the active stage so its
    // silhouette reads even when the forge and rails are switching places.
    for (const side of [-1,1]) {
      const x = side*3.68;
      disc(scene,x,.14,-3.88,.33,.26,deep,7);
      scene.ink.tube([x,.40,-3.88],[x,.65,-3.88],.29,.33,brass,7);
      spark(scene,x,.90,-3.88,.46+Math.sin(elapsed*3+side)*.05,color);
    }
    window.HellDemoModels3D.witch(scene,{
      x:0,y:.79+(result==='win'?.12:0),z:-4.30,
      size:3.31,time:elapsed,action:finished?.94:cast,rz:result==='win'?-.13:0
    });
  }

  function player(scene,forms,index,position,time,options={}) {
    const {moving=false,action=0,mood='idle',lean=0} = options;
    marker(scene,position[0],position[2],playerTint[index],.55,false,time,Math.max(.04,position[1]-.073));
    scene.ring(position[0],position[1]+.008,position[2],.41,.019,glow(playerTint[index],.65),'xz',12);
    window.HellDemoModels3D.hero(scene,forms[index],{
      player:index,x:position[0],y:position[1],z:position[2],size:1.39,time,
      moving,action,mood:action&&mood==='idle'?'action':mood,ry:lean
    });
  }

  function crystalColumn(scene,pos,material,accent,elapsed) {
    const [x,y,z]=pos;
    scene.ink.tube([x,y-.12,z],[x,y,z],.13,.23,material,6);
    scene.ink.tube([x,y,z],[x+.095*Math.sin(elapsed),y+.38,z],.23,0,accent,6);
  }

  function forge(scene,meta,labels) {
    const {mode,state,elapsed,forms} = meta;
    const stations = [-1.81,0,1.81];
    const symbols = ['달','별','왕관'];
    const target = state.flash > 0 ? state.served ?? state.target : state.target;
    const x = stations[target];
    scene.box(0,.075,.27,6.12,.15,3.2,ink);
    scene.box(0,.20,.27,6.28,.08,3.30,brass);
    scene.box(0,.264,.27,6.08,.09,3.15,deep);
    scene.box(0,.82,-1.24,5.57,1.08,.45,'#594049');
    for (let i=0;i<3;i++) {
      const px=stations[i],active=i===target,chosen=i===state.lane;
      const tint=active?gold:chosen?mint:violet;
      marker(scene,px,.32,tint,.64,active||chosen,elapsed,.312);
      disc(scene,px,.31,.32,.47,.23,ink,8);
      scene.ring(px,.566,.32,.445,.025,chosen?glow(mint):brass,'xz',12);
      const tool=mode===1?'bucket':mode===2?'crystal':'anvil';
      window.HellDemoModels3D.prop(scene,tool,{
        x:px,y:.545,z:.32,size:mode===1?.60:.54,ry:mode===1?-.2:0
      });
      const furnaceTint = active && state.heat>.2 ? glow(gold) : glow('#d5786b',.35);
      scene.box(px,.88,-.999,1.10,.59,.06,ink);
      scene.box(px,.85,-.956,.85,.40,.08,furnaceTint);
      for (const rail of [-.25,0,.25]) scene.box(px+rail,.85,-.898,.045,.43,.06,'#633d3f');
      labels.push({value:symbols[i],at:[px,.29,1.13],tint:active?gold:chosen?mint:pale,size:15,nudge:5});
      if(chosen) spark(scene,px,1.25,.32,.12,mint);
      if(active&&state.flash>0) {
        scene.ring(px,.77+(.38-state.flash),.32,.38+(.38-state.flash)*1.2,.029,glow(gold),'xz',16);
      }
    }
    const heroLeft=[-4.28,.13,.95],heroRight=[4.28,.13,.95];
    const suppliesReady=state.heat>=1||state.phase==='resonate';
    player(scene,forms,0,heroLeft,elapsed,{action:state.flash>0?.96:mode===1?state.heat:state.phase==='resonate'?.58:0,lean:.11});
    player(scene,forms,1,heroRight,elapsed,{action:mode===0?state.heat:state.flash*2,lean:-.13});
    if(state.heat>.02||state.phase==='resonate') {
      const from = mode===1 ? heroLeft : heroRight;
      beam(scene,[from[0],1.0,from[2]],[x,.98,.32],mode===1?gold:mint,elapsed);
      for(let i=0;i<5;i++) {
        const k = i < (state.phase==='resonate'?5:Math.ceil(state.heat*5));
        const center=[-.72+i*.36,.32,1.86];
        scene.box(...center,.29,.055,.16,k?glow(suppliesReady?gold:rose):ink);
      }
    }
    if(suppliesReady) labels.push({value:mode===0?'금빛 온도':mode===1?'담금질 가능':'공명 입력!',at:[x,1.30,.32],tint:gold,size:17,nudge:-9});
  }

  function mine(scene,meta,labels) {
    const {mode,state,elapsed,forms}=meta;
    const tracks=[-1.0,.21,1.42];
    const target = state.flash > 0 ? state.served ?? state.target : state.target;
    scene.box(0,.105,.23,7.08,.20,3.97,deep);
    scene.box(0,.202,.23,7.11,.04,3.99,brass);
    scene.box(0,.235,.23,6.94,.057,3.82,ink);
    for(let i=0;i<tracks.length;i++){
      const position=tracks[i],active=i===target,selected=i===state.lane;
      for(let j=0;j<9;j++) {
        scene.box(-2.8+j*.66,.306,position,.19,.055,.83,'#806276');
      }
      for(const side of [-.24,.24]){
        scene.box(0,.36,position+side,6.17,.057,.044,selected?glow(mint):'#89829e');
      }
      const color=active?gold:selected?mint:pale;
      labels.push({value:['상','중','하'][i],at:[-3.05,.39,position+.07],tint:color,size:15,nudge:9});
      if(active){
        marker(scene,2.15,position,gold,.55,true,elapsed,.302);
        const payload=mode===0?'crystal':mode===1?'key':'barrel';
        window.HellDemoModels3D.prop(scene,payload,{
          x:2.15,y:.43,z:position,size:mode===1?.67:.61,ry:elapsed*.75
        });
        labels.push({value:mode===0?'수정':mode===1?'봉인':'광석',at:[2.15,1.26,position],tint:gold,size:15});
      }
    }
    const progress = state.flash > 0 ? 1 : clamp(mode===1?state.charge:state.lockAge/.42);
    const cartX=-2.12+2.92*progress;
    window.HellDemoModels3D.prop(scene,'cart',{
      x:cartX,y:.392,z:tracks[state.lane],size:.79,ry:Math.PI*.50
    });
    if(state.flash>0) {
      for(let n=0;n<6;n++){
        const radius=.19+(.38-state.flash)*1.67;
        const a=n*Math.PI/3+elapsed;
        spark(scene,cartX+Math.cos(a)*radius,.95+radius*.73,tracks[state.lane]+Math.sin(a)*radius,.13, gold);
      }
    }
    for (const [dx,dz] of [[-4.81,-1.94],[4.99,-.86],[4.78,-1.87]]) {
      crystalColumn(scene,[dx,.22,dz],deep,glow(violet,.4),elapsed);
    }
    const ready = mode===1?state.charge>=1:state.phase==='load'&&state.lockAge>=.42;
    player(scene,forms,0,[-4.45,.13,1.69],elapsed,{action:state.charge||state.flash*2,lean:.12});
    player(scene,forms,1,[4.48,.13,1.25],elapsed,{action:state.phase==='load'? .54 :0,lean:-.12});
    if(state.miss > 0) labels.push({value:'정차선을 지났다!',at:[0,.91,tracks[state.lane]],tint:rose,size:17});
    else if(ready) labels.push({value:mode===1?'광차 제동 완료':mode===2?'견인할 시간':'수정 채굴!',at:[cartX,1.40,tracks[state.lane]],tint:gold,size:17});
    if(state.charge>.03&&mode===2){
      const hero=[-4.45,.89,1.69],dest=[cartX,.93,tracks[state.lane]];
      beam(scene,hero,dest,gold,elapsed);
    }
  }

  // Use the exact same affine mapping for actors and interaction pads. The
  // physics radius is in screen-space game units; the visuals follow it.
  const prisonPoint = (x,y) => [(x-480)/70,(y-316)/53];
  function prison(scene,meta,labels) {
    const {elapsed,forms,mode,state,pads,near} = meta;
    const separation = (state.flash/.4)*1.22;
    scene.box(0,.10,.23,9.72,.19,4.32,deep);
    for(const side of [-1,1]){
      scene.box(side*4.91,.22,.23,.056,.072,4.47,brass);
      scene.box(side*2.47,.18,2.34,4.83,.068,.052,brass);
      disc(scene,side*4.4,.227,-1.72,.25,.69,ink,6);
      window.HellDemoModels3D.prop(scene,'torch',{x:side*4.4,y:.89,z:-1.72,size:.52});
    }
    for (const direction of [-1,1]) {
      const px=direction*.54;
      scene.box(px,1.01,-.16,.19,1.82,.34,brass);
      scene.box(px,1.03,-.16,.115,1.83,.35,'#6d4b68');
      for (let j=0;j<3;j++) {
        const x=direction*(.10+j*.18+separation);
        scene.box(x,.91,-.13,.074,1.49,.09,j%2===0?brass:'#9d7895');
      }
    }
    scene.box(0,1.82,-.16,1.18,.16,.38,deep);
    if(!state.flash) window.HellDemoModels3D.prop(scene,'key',{x:0,y:.86,z:.08,size:.38,rz:-.67});
    const padProps=mode===2?['crystal','crystal']:mode===1?['chain','lantern']:[null,'key'];
    const padNames=mode===2?['금빛 문장','민트 문장']:mode===1?['쇠사슬','등불']:['발판','자물쇠'];
    const goal = pads.map(([x,y])=>prisonPoint(x,y));
    for(let i=0;i<2;i++) {
      const [x,z]=goal[i], tint=playerTint[i],active=near[i]||!!state.latch[i];
      marker(scene,x,z,tint,.48,true,elapsed,.210);
      scene.ring(x,.284,z,.54,.017,glow(tint,active?.97:.38),'xz',16);
      if (padProps[i] && !near[i]) {
        window.HellDemoModels3D.prop(scene,padProps[i],{x,y:.226,z,size:.42,ry:elapsed*.58});
      }
      labels.push({value:padNames[i],at:[x,.23,z+.60],tint,size:15,nudge:13});
      if(active){
        beam(scene,[x,.32,z],[0,1.32,.05],tint,elapsed);
      }
    }
    for(let i=0;i<2;i++){
      const actor=state.actors[i],[x,z]=prisonPoint(actor.x,actor.y);
      player(scene,forms,i,[x,.21,z],elapsed,{moving:actor.moving,action:actor.action,lean:.09*(i?-1:1)});
    }
  }

  function finale(scene,meta,labels) {
    const {forms,elapsed,counter,result} = meta;
    const power = counter.filter(Boolean).length;
    const strikes = [[-2.18,.21,1.45],[2.18,.21,1.45]];
    const strikePoint=[0,.78,.35];
    for(let i=0;i<2;i++){
      const [x,,z]=strikes[i],tint=playerTint[i];
      const locked=Boolean(counter[i]);
      marker(scene,x,z,tint,.89,locked,elapsed);
      player(scene,forms,i,strikes[i],elapsed,{action:locked?.89:0,mood:result??'idle',lean:.16*(i?-1:1)});
      labels.push({value:locked?'문장 준비 완료':actionKeys[i],at:[x,.265,z+.82],tint,size:18,nudge:11});
      if(locked){
        beam(scene,[x,1.20,z],strikePoint,tint,elapsed);
        scene.ring(x,.28,z,.82*clamp(counter[i]/2.6),.023,glow(tint),'xz',16);
      }
    }
    const radius=.19+power*.092;
    crystalColumn(scene,strikePoint,glow(violet),glow(power===2?cream:violet),elapsed);
    scene.ring(...strikePoint,.51+power*.19,.027,glow(power===2?gold:violet),'xz',20);
    scene.ring(strikePoint[0],strikePoint[1]-.13,strikePoint[2],radius+.18,.021,glow(mint,.48),'xz',20);
    if(power===2||result==='win'){
      const impact = [0,.86,-4.14];
      beam(scene,strikePoint,impact,cream,elapsed);
      scene.ring(0,.91,-4.27,1.65,.052,glow(cream),'xz',24);
      scene.ring(0,1.12,-4.27,1.51,.026,glow(gold,.56),'xz',20);
      for(let j=0;j<10;j++){
        const flank = j%2?1:-1, stagger=(j%5)/5;
        const x=flank*(1.24+.97*stagger);
        spark(scene,x,1.06+stagger*1.59,-4.03+Math.sin(elapsed*7+j)*.23,.11+stagger*.055,j%2?gold:mint);
      }
    }
    labels.push({value:power===2?'저주를 마녀에게 되돌렸다!':'두 문장을 열어 주문을 되돌려!',at:[0,.31,3.06],tint:gold,size:21,nudge:15});
  }

  function header(ctx,meta,finished) {
    const {turn,stage,rule,state,needed,stall}=meta;
    const {left,right}=window.Hell3D.playfieldBounds(ctx);
    frameCard(ctx,left+24,20,347,53,finished?gold:laneColors[stage]);
    label(ctx,finished?'마지막 주문 · 동시 반격':roomNames[stage]+' · '+rule,left+44,47,{size:18,align:'left'});
    for(let i=0;i<3;i++){
      const x=right-162+i*44;
      frameCard(ctx,x,22,34,33,i<=turn?laneColors[i]:'#725d83');
      label(ctx,i<turn?'✓':String(i+1),x+17,39,{tint:i<=turn?pale:'#aa96b7',size:15});
    }
    if(!finished) {
      frameCard(ctx,right-231,465,207,42,laneColors[stage]);
      label(ctx,'장치 돌파 '+state.complete+' / '+needed,right-127,486,{size:17});
    }
    if(stall>0) {
      frameCard(ctx,310,438,340,47,violet);
      label(ctx,finished?'마녀의 저주를 되돌릴 시간!':'마녀가 전장을 바꾼다!',480,461,{size:19});
    }
  }

  const challenges = [mine,forge,prison];

  function draw(ctx,meta) {
    const {elapsed,turn,stage,stall,result} = meta;
    const finished = turn >= 3;
    const moving = clamp(stall/.78);
    const pan = Math.sin(elapsed*.30)*.17;
    const eye = [pan,5.40+moving*.29,11.85+moving*.17];
    const {canvas,scene} = window.Hell3D.stage();
    scene.begin('throne',{eye,target:[0,1.38,-.31],fov:37.5},elapsed);
    scene.lightCampaign?.('witch');
    spellCircle(scene,finished?2:stage,elapsed,stall,finished,result);
    const labels=[];
    if (finished) finale(scene,meta,labels); else challenges[stage](scene,meta,labels);
    if (moving > 0) {
      const tide = 1-moving, radius = 1.1+tide*4.7, tint = finished ? gold : laneColors[stage];
      scene.ring(0,.37+tide*.49,.18,radius,.017,glow(tint,.55),'xz',32);
      for (let i=0;i<8;i++) {
        const angle = i*Math.PI/4+elapsed*.44;
        spark(scene,Math.cos(angle)*radius,.53+tide*.78,.18+Math.sin(angle)*radius*.65,.10,tint);
      }
    }
    scene.end();
    ctx.save();
    window.Hell3D.present(ctx,canvas);
    for (const overlay of labels) tag(scene,ctx,overlay);
    header(ctx,meta,finished);
    ctx.restore();
  }

  window.HellDemoWitch3D = Object.freeze({draw});
})();
