(() => {
  'use strict';

  const TAU=2*Math.PI;
  const colors={
    black:'#201a32',slate:'#51435c',bevel:'#81718a',iron:'#554963',silver:'#92829d',
    brass:'#b79070',gold:'#ffd28e',mint:'#85f4d6',lilac:'#c698ec'
  };
  const targets=[
    ['발판','자물쇠'],['쇠사슬','등불'],['금빛 문장','민트 문장']
  ];
  const actions=[
    ['SPACE 유지','ENTER 해제'],['SPACE 절단','ENTER 유지'],['SPACE 먼저','ENTER 각인']
  ];
  const roles=['#ffc1a1','#85f4d6'];
  const prisonProps=['shield','torch','chain','key','barrel'];
  const dimFallback={chain:'padlock',barrel:'chest'};
  const clamp=(n,min,max)=>Math.max(min,Math.min(max,n));
  const glow=(color,emissive=.74)=>({color,emissive});
  const map=(x,y,boss)=>[(x-480)/52,0,(y-(boss?317:296))/23.5];

  function beam(d,a,b,r,color){
    d.tube(a,b,r,r,color,5);
  }

  function column(d,x,z,h){
    d.box(x,.14,z,.64,.28,.65,colors.black);
    d.box(x,.33,z,.57,.14,.61,colors.bevel);
    d.box(x,h*.52,z,.43,h-.34,.47,colors.slate);
    d.box(x,h-.12,z,.68,.20,.65,colors.bevel);
    for(const y of [.71,1.24,1.76])d.box(x,y,z,.46,.043,.49,'#382d45');
  }

  function cage(d,x,z,kind) {
    const stones=['#42364f','#544360','#5d4b68'];
    d.box(x,1.45,z-.23,2.90,2.65,.49,'#3e324b');
    d.box(x,1.18,z+.026,2.16,2.28,.16,colors.black);
    d.box(x,.14,z+.38,2.56,.21,.66,stones[kind%stones.length]);
    const arch=[[-1.3,.12],[-1.3,1.80],[-1.08,2.17],[-.59,2.52],[0,2.64],[.59,2.52],[1.08,2.17],[1.3,1.8],[1.3,.12]];
    for(let i=1;i<arch.length;i++){
      const a=arch[i-1],b=arch[i];
      beam(d,[x+a[0],a[1],z+.29],[x+b[0],b[1],z+.29],.146,stones[i%stones.length]);
    }
    for(let i=-2;i<=2;i++){
      const height=2.18-Math.abs(i)*.15;
      d.box(x+i*.37,height/2,z+.26,.075,height,.092,colors.iron);
      d.box(x+i*.37,height*.57,z+.318,.032,height*.91,.018,colors.silver);
    }
    for(const y of [.43,1.62])d.box(x,y,z+.295,1.94,.089,.10,colors.iron);
    d.box(x+.32,1.18,z+.36,.27,.27,.08,'#796278');
    d.ball(x+.32,1.2,z+.409,.045,.047,.026,glow(kind%2?'#dfb0fa':'#9de6ec',.44),0);
    // A muted rune lights the stones inside each cell.
    d.ring(x,1.55,z+.12,.26,.012,glow('#a888d7',.47),'xy',12);
  }

  function sconce(d,x,z,t,i){
    d.box(x,1.49,z,.31,.40,.20,colors.iron);
    beam(d,[x,1.42,z+.15],[x,1.77,z+.35],.066,colors.brass);
    d.tube([x,1.74,z+.35],[x,1.83,z+.35],.11,.20,colors.iron,7);
    const lift=2.16+.10*Math.sin(t*8.5+i*2);
    d.tube([x,1.86,z+.35],[x+.05*Math.sin(t*6+i),lift,z+.34],.16,.018,glow(i%2?'#b784ff':'#ffb97e',.9),6);
    d.ball(x,1.92,z+.35,.090,.144,.08,glow('#fff0ca',.84),1);
  }

  function floor(d){
    for(const side of [-1,1]){
      const x=side*4.16;
      d.box(x,.025,-.02,6.37,.06,8.23,side<0?'#5d4a64':'#51495f');
      for(let row=0;row<6;row++)for(let tile=0;tile<4;tile++){
        const xx=x-2.35+tile*1.56, z=-3.35+row*1.34;
        const stone=side<0?['#635467','#796376','#61516b']:['#5d5268','#6d6179','#5d546c'];
        d.box(xx,.064,z,1.51,.025,1.29,stone[(tile+row*7)%3]);
      }
      for(const z of [-4.12,4.10])d.box(x,.096,z,6.39,.019,.064,colors.brass);
      for(const edge of [-3.16,3.16])d.box(x+edge,.096,0,.067,.019,8.25,colors.brass);
      d.box(side*7.31,.24,.10,.42,.34,8.37,'#443a53');
      d.box(side*7.31,.44,.10,.58,.10,8.49,colors.bevel);
    }
    for(const x of [-7.12,-3.94,3.94,7.12])column(d,x,-4.42,2.82);
    for(const [i,x] of [-5.52,-2.43,2.43,5.52].entries())cage(d,x,-4.72,i);
    for(const z of [-4.03,4.05]){
      d.box(0,.13,z,1.58,.20,.21,colors.black);
      d.box(0,.27,z,1.64,.06,.25,colors.brass);
    }
    for(const x of [-.50,.50]){
      d.box(x,.12,.02,.071,.028,8.10,'#867085');
    }
    // Brass inlays make the two paths read as separate traversable floors.
    d.box(0,.093,.11,.91,.032,8.05,'#332c47');
    for(let z=-3.8;z<=4;z+=.63){
      d.box(0,.11,z,.64,.019,.024,'#71617e');
    }
  }

  function prop(scene,id,x,y,z,size,opts={}){
    if(window.HellDemoModels3D?.prop){
      window.HellDemoModels3D.prop(scene,id,{x,y,z,size,...opts});
    }else{
      scene.model(dimFallback[id]||id,{x,y,z,scale:size,...opts});
    }
  }

  function candidates(d){
    for(const [i,id] of prisonProps.entries()){
      const x=(i-2)*2.1;
      const z=i%2?-4.03:-4.27;
      d.box(x,.17,z,1.49,.22,.94,colors.black);
      d.box(x,.31,z,1.58,.07,.96,colors.slate);
      d.box(x,.34,z+.46,1.49,.05,.032,'#796377');
      const size=i===1?1.02:.78, mesh=window.HellDemoMeshes?.[id];
      d.group({x,y:.36,z,ry:i%2?.24:-.21,sx:size,sy:size,sz:size},()=>{
        if(mesh&&d.asset)d.asset(mesh);
        else window.HellModels.draw(d,dimFallback[id]||id,{time:.35});
      });
    }
  }

  function gateFrame(d,z){
    for(const side of [-1,1]){
      const x=side*1.0;
      d.box(x,.18,z,.58,.36,.80,colors.black);
      d.box(x,1.55,z,.36,2.78,.55,colors.slate);
      d.box(x,2.91,z,.61,.22,.66,colors.bevel);
      d.box(x,1.28,z+.30,.23,.21,.075,colors.brass);
    }
    for(let k=0;k<7;k++){
      const a=k*Math.PI/7, b=(k+1)*Math.PI/7;
      const x0=1.04*Math.cos(a), x1=1.04*Math.cos(b);
      beam(d,[x0,2.86+.62*Math.sin(a),z],[x1,2.86+.62*Math.sin(b),z],.18,k%2?colors.bevel:colors.slate);
    }
    d.box(0,2.88,z+.09,2.02,.11,.35,colors.brass);
  }

  function room(d){
    floor(d);
    gateFrame(d,.40);
    candidates(d);
  }

  function portcullis(scene,{elapsed,flash,complete,needed,energized}){
    const d=scene.ink,z=.40,finished=complete>=needed;
    const lift=finished?1.90:flash>0?1.8*Math.sin(Math.PI*clamp(flash/.4,0,1)):0;
    const light=energized||finished?colors.mint:colors.lilac;
    for(const x of [-1,1])d.ball(x,1.28,z+.35,.069,.069,.041,glow(light,energized?.85:.48),0);
    if(lift<1.85){
      d.group({y:lift,z:z-.02},()=>{
        for(let k=-3;k<=3;k++){
          const x=k*.235;
          d.box(x,1.39,0,.075,2.51,.090,colors.iron);
          d.tube([x,.18,0],[x,.061,0],.059,.013,colors.silver,5);
        }
        for(const y of [.52,1.92,2.31])d.box(0,y,0,1.62,.11,.131,colors.iron);
        d.box(0,1.18,.07,.46,.43,.105,colors.brass);
        d.ring(0,1.18,.135,.13,.018,glow(light,.6),'xy',16);
      });
    }
    if(energized||flash>0){
      const rise=flash>0?1.1:.48;
      d.ring(0,.13+lift*.18,z,.78+rise*.20,.027,glow(light,.85),'xz',24);
      for(let i=0;i<6;i++){
        const a=i*TAU/6+elapsed*2.2;
        const y=.48+(elapsed*1.5+i*.37)%1.3;
        d.ball(Math.cos(a)*.78,y,z+Math.sin(a)*.53,.045,.045,.045,glow(light),0);
      }
    }
  }

  function inlay(d,x,z,i,lit,symbol) {
    const tint=roles[i];
    const y=lit?.12:.21;
    d.group({x,z,sx:.65,sz:1.39},()=>{
      d.tube([0,.085,0],[0,.131,0],1.04,1.0,colors.black,8);
      d.tube([0,.13,0],[0,y+.03,0],.94,.90,lit?colors.silver:colors.slate,8);
      d.ring(0,y+.061,0,.81,.027,glow(tint,lit?.9:.64),'xz',24);
      if(symbol){
        d.mesh([[0,y+.062,-.54],[.41,y+.062,0],[0,y+.062,.54],[-.41,y+.062,0]],[[0,1,2,3]],glow(tint,lit?.84:.40));
      }
      for(let n=0;n<4;n++){
        const a=n*TAU/4;
        d.ball(Math.cos(a)*.93,y+.062,Math.sin(a)*.93,.059,.033,.059,glow(tint,.51),0);
      }
    });
  }

  function tether(d,x,z,active,i,t){
    const tint=roles[i];
    if(!active){
      const center=.32;
      for(let n=0;n<10;n++){
        const u=n/10,v=u+.045;
        beam(d,[x*(1-u),.106,z+(center-z)*u],[x*(1-v),.106,z+(center-z)*v],.019,'#9c82a4');
      }
      return;
    }
    const points=Array.from({length:9},(_,k)=>{
      const u=k/8, y=.15+Math.sin(Math.PI*u)*(.66+.13*Math.sin(t*6));
      return [x*(1-u),y,z+(.39-z)*u];
    });
    d.line(points,.035,glow(tint,.92),5);
    for(let n=0;n<5;n++){
      const u=(t*(.72+i*.1)+n*.2)%1;
      d.ball(x*(1-u),.15+Math.sin(Math.PI*u)*.68,z+(.39-z)*u,.046,.046,.046,glow('#fff2ff',.85),0);
    }
  }

  function interactive(scene,where,i,mode,close,powered,elapsed){
    const [x,,z]=where;
    const d=scene.ink,tint=roles[i],active=powered[i];
    const pressed=mode===0&&i===0&&active;
    inlay(d,x,z,i,pressed,mode===2);
    if(mode===0&&i===1){
      scene.model('padlock',{x,y:.36,z:z-.26,scale:.68,ry:.19});
    }else if(mode===1){
      const object=i===0?'chain':'torch';
      const lift=i===0&&powered[1]?.35:0;
      prop(scene,object,x,.22+lift,z-.28,i===0?.60:.78,{ry:i===0?-.42:.25});
    }
    if(!close){
      const y=.62+.18*Math.sin(elapsed*4+i);
      d.mesh([[x,y,z+.18],[x-.12,y+.17,z+.18],[x,y+.32,z+.18],[x+.12,y+.17,z+.18]],[[0,1,2,3]],glow(tint,.76));
    }
    tether(d,x,z,active,i,elapsed);
  }

  function hero(scene,form,p,i,boss,t){
    const [x,y,z]=map(p.x,p.y,boss);
    const props={
      player:i,x,y:y+.11,z,time:t,size:1.53,
      moving:p.moving,action:p.action,mood:p.action>.15?'action':'idle',
      ry:i?-.20:.20
    };
    if(window.HellDemoModels3D?.hero)window.HellDemoModels3D.hero(scene,form,props);
    else scene.hero(i?'wand':'sword',{...props,pose:i?'cast':'slash',face:props.mood});
    const tint=roles[i], width=p.action>.15?.032:.018;
    scene.ring(x,.105,z,.39,width,glow(tint,.69),'xz',20);
  }

  function tag(ctx,x,y,message,color,size=14){
    ctx.font='700 '+size+'px "Malgun Gothic","Noto Sans KR",sans-serif';
    ctx.textAlign='center';ctx.textBaseline='middle';
    const width=ctx.measureText(message).width+22;
    x=clamp(x,width/2+4,956-width/2);
    y=clamp(y,62,513);
    ctx.beginPath();
    ctx.roundRect(x-width/2,y-(size+12)/2,width,size+12,8);
    ctx.fillStyle='#211832ed';
    ctx.fill();
    ctx.strokeStyle=color+'a8';ctx.lineWidth=1.5;ctx.stroke();
    ctx.fillStyle=color;ctx.fillText(message,x,y);
  }

  function renderLabels(ctx,scene,state,pads,powered){
    const {mode,actors,boss,flash,complete,needed,labels=targets[mode]}=state;
    for(let i=0;i<2;i++){
      const [x,,z]=pads[i];
      if(complete<needed){
        const control=controlsLabel(i,mode,state.close[i],powered);
        const p=scene.project(x,.105,z+1.10);
        tag(ctx,p.x,p.y,labels[i]+' · '+control,roles[i],13);
      }
      const pos=map(actors[i].x,actors[i].y,boss);
      const marker=scene.project(pos[0],.12,pos[2]+.43);
      if(!state.close[i]||complete>=needed)tag(ctx,marker.x,marker.y+2,(i+1)+'P',roles[i],11);
    }
    const progressY=boss?466:498;
    for(let n=0;n<needed;n++){
      const x=480+(n-(needed-1)/2)*27;
      ctx.save();
      ctx.translate(x,progressY);
      ctx.rotate(Math.PI/4);
      ctx.fillStyle=n<complete?colors.gold:'#746181';
      ctx.fillRect(-4,-4,8,8);
      ctx.restore();
    }
    if(flash>0){
      const plaque=scene.project(0,.30,1.04);
      tag(ctx,plaque.x,plaque.y,complete>=needed?'지하 감옥 돌파!':'철문 봉인 해제',colors.gold,18);
    }
  }

  function controlsLabel(index,mode,near,powered){
    if(powered[index])return mode===2?'문장 점화':'유지 중';
    if(!near)return '이동';
    const partnerNeeded=(mode===0&&index===1)||(mode===1&&index===0)||(mode===2&&index===1);
    if(partnerNeeded&&!powered[1-index])return (2-index)+'P 대기';
    return actions[mode][index];
  }

  function draw(ctx,state){
    const {mode,forms,elapsed,flash,actors,spots,close,latch,complete,needed,boss}=state;
    const {canvas,scene}=window.Hell3D.stage();
    const ward=(i)=>close[i]&&((mode===2&&latch[i]>0)||(mode===0&&i===0&&actors[i].action>.62)||(mode===1&&i===1&&actors[i].action>.62));
    const powered=[ward(0),ward(1)];
    const burst=flash>0?Math.sin(Math.PI*clamp(flash/.4,0,1)):0;
    const drift=.23*Math.sin(elapsed*.42);
    const camera=boss?{
      eye:[drift,11.35-.38*burst,12.2-.54*burst],target:[0,.42,-.20],fov:41
    }:{
      eye:[drift,11.25-.32*burst,12.65-.49*burst],target:[0,.47,-.12],fov:39.2
    };
    scene.begin('demo-prison',camera,elapsed);
    scene.lightCampaign?.('prison');
    for(const [i,x] of [-7.18,-4.09,4.09,7.18].entries())sconce(scene.ink,x,-4.32,elapsed,i);
    portcullis(scene,{elapsed,flash,complete,needed,energized:powered.some(Boolean)});
    const pads=spots.map(([x,y])=>map(x,y,boss));
    for(let i=0;i<2;i++){
      if(complete<needed)interactive(scene,pads[i],i,mode,close[i],powered,elapsed);
      hero(scene,forms[i],actors[i],i,boss,elapsed);
    }
    if(boss){
      window.HellDemoModels3D?.witch?.(scene,{
        x:0,y:.41,z:-3.25,size:2.42,time:elapsed,action:flash>.01||powered.some(Boolean),ry:.18
      });
    }
    scene.end();
    ctx.save();
    window.Hell3D.present(ctx,canvas);
    renderLabels(ctx,scene,state,pads,powered);
    ctx.restore();
    return true;
  }

  window.HellDemoPrison3D=Object.freeze({draw,room});
})();
