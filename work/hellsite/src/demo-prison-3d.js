(() => {
  'use strict';

  const TAU=2*Math.PI;
  const colors={
    black:'#201a32',slate:'#51435c',bevel:'#81718a',iron:'#554963',silver:'#92829d',
    brass:'#b79070',gold:'#ffd28e',mint:'#85f4d6',lilac:'#c698ec'
  };
  const roles=[colors.gold,colors.mint];
  const candidateAnchors={
    shield:{x:-6.62,y:.16,z:-2.86,size:1.10,ry:.26,rz:-.16},
    tongs:{x:3.94,y:.98,z:-3.92,size:.89,ry:-.19,rz:.12},
    chain:{x:-2.66,y:.81,z:-4.10,size:.89,ry:.12,rz:.05},
    key:{x:1.44,y:.99,z:-3.85,size:.77,ry:-.22,rz:-.32},
    barrel:{x:5.80,y:.12,z:-2.76,size:.98,ry:.35}
  };
  const dimFallback={chain:'padlock',barrel:'chest',tongs:'padlock'};
  const clamp=(n,min,max)=>Math.max(min,Math.min(max,n));
  const glow=(color,emissive=.74)=>({color,emissive});
  const map=([x,y])=>[(x-480)/52,0,(y-296)/23.5];
  const gateDepth=-3.36;
  const gateHole=(slot,count)=>[(slot-(count-1)/2)*.51,2.93,gateDepth+.41];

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
    d.box(0,.093,.11,.91,.032,8.05,'#332c47');
    for(let z=-3.8;z<=4;z+=.63){
      d.box(0,.11,z,.64,.019,.024,'#71617e');
    }
  }

  function prop(scene,id,position){
    if(window.HellDemoModels3D?.prop){
      window.HellDemoModels3D.prop(scene,id,position);
    }else{
      const {size,...opts}=position;
      scene.model(dimFallback[id]||id,{...opts,scale:size});
    }
  }

  function fittings(d){
    const {key,tongs,chain}=candidateAnchors;
    d.box(key.x,1.35,key.z-.18,.48,.60,.12,colors.iron);
    beam(d,[key.x,1.55,key.z-.16],[key.x,1.47,key.z+.02],.052,colors.brass);
    d.box(tongs.x,.83,tongs.z-.13,.67,.30,.40,colors.black);
    d.box(tongs.x,.99,tongs.z-.13,.74,.055,.45,colors.brass);
    d.box(chain.x,1.66,chain.z-.18,.28,.30,.20,colors.iron);
    d.ring(chain.x,1.66,chain.z-.02,.13,.032,colors.brass,'xy',12);
  }

  function candidates(scene,effect,transform){
    for(const [id,anchor] of Object.entries(candidateAnchors)){
      if(effect&&!effect.showProp(transform,id))continue;
      const look=effect?.propLook(transform,id);
      prop(scene,id,{...anchor,time:.35,...look});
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
    gateFrame(d,gateDepth);
    fittings(d);
  }

  function portcullis(scene,{elapsed,flash,complete,needed,powered}){
    const d=scene.ink,z=gateDepth,finished=complete>=needed&&flash<=.08;
    const lift=finished?2.65:0;
    const gateBright=powered.some(Boolean)||flash>0||finished;
    const light=gateBright?colors.mint:colors.lilac;
    for(const [i,x] of [-1,1].entries()){
      d.ball(x,1.28,z+.35,.087,.087,.050,glow(powered[i]?roles[i]:light,powered[i]?.90:.48),1);
    }
    for(let i=0;i<needed;i++){
      const [x,y]=gateHole(i,needed), opened=i<complete&&(i<complete-1||flash<=.08);
      d.tube([x,y,z+.31],[x,y,z+.39],.20,.15,colors.black,6);
      d.ring(x,y,z+.41,.125,.029,glow(opened?colors.gold:colors.lilac,opened?.88:.40),'xy',12);
      if(opened) d.ball(x,y,z+.423,.062,.071,.046,glow(colors.gold,.92),0);
      else d.box(x,y,z+.40,.078,.15,.039,colors.iron);
    }
    if(lift<2.58){
      d.group({z:z-.02},()=>{
        for(let k=-3;k<=3;k++){
          const x=k*.235;
          const length=2.60-lift;
          d.box(x,lift+.15+length/2,0,.084,length,.108,colors.iron);
          d.tube([x,lift+.15,0],[x,lift+.041,0],.059,.013,colors.silver,5);
        }
        for(const bar of [.41,1.45,2.30]){
          if(bar+lift<2.68)d.box(0,bar+lift,0,1.62,.12,.142,colors.iron);
        }
        const pin=1.02+lift;
        if(pin<2.67){
          d.box(0,pin,.078,.56,.28,.16,colors.brass);
          d.ring(0,pin,.17,.081,.022,glow(light,.69),'xy',16);
        }
      });
    }
    if(flash>0){
      const pop=1-flash/.66;
      d.ring(0,.12,z,1.0+pop*.68,.031*(1-pop),glow(colors.gold,.93),'xz',24);
      for(let i=0;i<8;i++){
        const a=i*TAU/8+elapsed*1.5;
        const y=.44+Math.sin(pop*Math.PI)*(.68+(i%3)*.38);
        const r=1.08+pop*(.62+(i%3)*.20);
        const s=.074*(1-pop);
        d.ball(Math.cos(a)*r,y,z+Math.sin(a)*r,s,s,s,glow(i%2?colors.gold:colors.mint),0);
      }
    }
  }

  function puzzle(scene,{state,mode,ghosts,pads,near,prompts,needed,tools,vault,soul},active,add,
    {point=map,scale=1,hole=gateHole}={}){
    const d=scene.ink,{flash,elapsed,phase}=state;
    const at=(x,y,h)=>{
      const p=point([x,y]);
      return [p[0],p[1]+h*scale,p[2]];
    };
    const box=(x,y,z,w,h,thick,tint,rz=0)=>d.box(x,y,z,w*scale,h*scale,thick*scale,tint,0,0,rz);
    const orb=(p,r,tint)=>d.ball(...p,r*scale,r*scale,r*scale,tint,0);
    const ring=(p,r,tint,axis='xz',weight=.034)=>d.ring(...p,r*scale,weight*scale,glow(tint,.86),axis,24);
    const targets=pads.map(([x,y])=>at(x,y,.70));
    if(mode===0){
      const tag=state.ghostTag, fade=tag?clamp(1-(elapsed-tag.at)/.31,0,1):0;
      const roll=state.ghostRoll;
      if(active&&roll){
        const mover=state.actors[0],from=at(...roll.from,.16),to=at(mover.x,mover.y,.16);
        beam(d,from,to,.042*scale,glow(colors.gold,.76));
        ring(to,.37,colors.gold,'xz',.052);
      }
      for(const g of ghosts){
        const hover=state.ghostStop?.id===g.id?state.ghostStop.at:elapsed;
        const [x,y,z]=at(g.x,g.y,.72+.08*Math.sin(hover*5+g.id)), k=scale;
        const body=g.key?'#fff0ab':phase==='reveal'?'#c8c6e9':'#b7bcfb';
        d.ball(x,y,z,.40*k,.49*k,.35*k,glow(body,g.key?.70:.15),1);
        d.tube([x,y-.39*k,z],[x+.23*k,y-.68*k,z-.13*k],.26*k,.026*k,glow(body,.18),9);
        for(const face of [-1,1])d.ball(x+face*.13*k,y+.09*k,z+.31*k,.054*k,.075*k,.035*k,colors.black,0);
        if(active&&tag?.id===g.id&&fade>0){
          const from=at(...tag.from,.78), form=tools[tag.player].id, age=1-fade;
          if(form==='pickaxe'){
            const hook=[[x-.29*k,y+.24*k,z+.30*k],[x-.38*k,y+.05*k,z+.32*k],[x-.19*k,y-.03*k,z+.34*k]];
            d.line([from,...hook],.040*k,glow(colors.gold,fade),7);
          }else if(form==='torch'){
            ring([x,y-.40*k,z],.43+age*.32,'#ffab72','xz',.045*fade);
            for(let i=0;i<5;i++){
              const dx=(i-2)*(.18+.12*age)*k;
              orb([x+dx,y+(.38+.10*(i%2)+.38*age)*k,z+.24*k],(.09+(i%2)*.026)*fade,
                glow(i%2?'#ffc285':'#ff8a54',fade));
            }
          }else if(form==='bucket'){
            ring([x,y,z+.07*k],.50+age*.15,'#82ddf4','xy',.045*fade);
            for(let i=0;i<6;i++){
              const a=i*Math.PI/3,r=(.31+.32*age)*k;
              orb([x+Math.cos(a)*r,y+Math.sin(a)*r,z+.29*k],.066*fade,glow('#9df6ff'));
            }
          }else if(form==='shield'){
            for(const face of [-1,1]){
              const px=x+face*.43*k;
              d.line([[px-face*.10*k,y+.33*k,z+.32*k],[px,y+.33*k,z+.32*k],[px,y-.29*k,z+.32*k],
                [px-face*.10*k,y-.29*k,z+.32*k]],.040*k,glow('#dfedff',.84),5);
            }
          }else if(form==='barrel'){
            ring([x,y-.42*k,z],.35+.54*age,colors.gold,'xz',.055*fade);
            ring([x,y-.16*k,z+.13*k],.30+.38*age,'#fff3cd','xy',.036*fade);
          }else ring([x,y-.37*k,z],.51,roles[tag.player],'xz');
        }
        if(g.key&&active&&!flash){
          ring([x,y-.55*k,z],.61,colors.gold);
          prop(scene,'key',{x,y:y+.64*k,z,size:.61*k,ry:elapsed*3});
        }
      }
      if(active&&!flash&&(phase==='roam'||phase==='choose'))pads.forEach(([x,y],i)=>{
        if(near[i])ring(at(x,y,.12),.50+i*.12,roles[i]);
      });
    }else if(mode===1){
      const {pathMarks}=window.HellDemoMineForge3D;
      pads.forEach(([x,y],i)=>{
        const p=at(x,y,.115);
        ring(p,.58,roles[i],'xz',near[i]?.048:.027);
        if(active&&!flash&&!near[i]&&prompts[i]?.key){
          const a=point([state.actors[i].x,state.actors[i].y]);
          pathMarks(d,[a[0],a[2]],[p[0],p[2]],roles[i],elapsed,p[1]);
        }
        if(active&&!flash)add((i+1)+'P',[p[0]+(i?.67:-.67)*scale,p[1],p[2]],roles[i],14);
      });
      const [x,y,z]=at(480,257,.57);
      const dialPoint=(a,r,h=.08)=>[x+Math.cos(a)*r*scale,y+h*scale,z+Math.sin(a)*r*scale];
      box(x,y-.30*scale,z,2.62,.60,2.15,colors.slate);
      d.tube([x,y,z],[x,y+.14*scale,z],.93*scale,.93*scale,colors.black,24);
      ring([x,y+.17*scale,z],.89,colors.lilac);
      const arc=Array.from({length:9},(_,i)=>dialPoint(state.notch-.30+i*.075,.87,.20));
      d.line(arc,.105*scale,glow(colors.gold,.91),6);
      const tip=dialPoint(state.dial,.86,.22), pivot=[x,y+.22*scale,z];
      beam(d,pivot,tip,.056*scale,colors.silver);
      orb(tip,.135,glow(vault?.ready?colors.mint:colors.gold));
      for(let i=0;i<2;i++){
        const p=[x+(i-.5)*.45*scale,y+.58*scale,z-.23*scale];
        ring(p,.13,i<state.pins?colors.mint:colors.lilac,'xy');
        if(i<state.pins)orb(p,.087,glow(colors.mint));
      }
      targets[0]=pivot;targets[1]=tip;
    }else{
      const {core,socket,sockets,grips,slot,efforts,moving,seating,bolt,stun}=soul;
      const low=window.matchMedia?.('(prefers-reduced-motion: reduce)').matches??false;
      const bob=low?0:.075*Math.sin(elapsed*5);
      const center=at(...core,.84+bob), [x,y,z]=center;
      const lit='#d6c0ff', energized=grips.every(Boolean);
      const danger='#ff9773';
      if(active&&!flash&&bolt){
        const border=glow(danger,bolt.warning>0?.76:.47);
        for(const side of [-1,1]){
          const lane=bolt.y+side*bolt.radius;
          d.line([at(153,lane,.075),at(807,lane,.075)],.037*scale,border);
        }
        const origin=bolt.direction<0?807:153;
        if(bolt.warning>0){
          const from=at(origin,bolt.y,.084), to=at(960-origin,bolt.y,.084);
          window.HellDemoMineForge3D.pathMarks(d,[from[0],from[2]],[to[0],to[2]],danger,low?0:elapsed,from[1]);
          const p=at(origin,bolt.y,.27);
          ring(p,.37,danger,'xz',.067);
          orb(p,.14,glow(danger,.94));
        }else{
          const tip=at(bolt.x,bolt.y,.40);
          const tail=at(clamp(bolt.x-bolt.direction*45,153,807),bolt.y,.31);
          beam(d,tail,tip,.10*scale,glow(danger,.94));
          orb(tip,.19,glow('#ffddad',1));
        }
      }
      sockets.forEach((socket,i)=>{
        const p=at(...socket,.09), color=i<slot?colors.mint:i===slot?lit:'#695d88';
        d.tube(p,[p[0],p[1]+.20*scale,p[2]],.62*scale,.54*scale,colors.slate,12);
        ring([p[0],p[1]+.208*scale,p[2]],.47,color,'xz',.071);
        if(i===slot)ring(at(...socket,.10),.76,color,'xz',.049);
        orb([p[0],p[1]+.25*scale,p[2]],.10,glow(color));
        if(active&&!flash&&i===slot)add('빛나는 홈 '+(i+1),at(...socket,.32),lit,14);
      });
      if(active&&!flash&&!seating){
        const a=at(...core,.08),b=at(...socket,.08);
        window.HellDemoMineForge3D.pathMarks(d,[a[0],a[2]],[b[0],b[2]],lit,low?0:elapsed,a[1]);
      }
      const vertices=[[x,y+.54*scale,z],[x+.30*scale,y,z],[x,y,z+.27*scale],[x-.30*scale,y,z],
        [x,y,z-.27*scale],[x,y-.45*scale,z]];
      const faces=offset=>[0,1,2,3].map(i=>[offset,i+1,(i+1)%4+1]);
      d.mesh(vertices,faces(0),glow(energized?'#e9ddff':'#b9a0e6',energized?.80:.45));
      d.mesh(vertices,faces(5),glow('#9b7ddd',energized?.76:.35));
      ring(at(...core,.05),.35,stun?danger:lit,'xz',.046);
      if(active){
        pads.forEach(([px,py],i)=>{
          const tint=roles[i], a=state.actors[i], grip=grips[i], pad=at(px,py,.07);
          ring(pad,.39,tint,'xz',near[i]||grip?.064:.029);
          const from=grip?at(a.x,a.y,.61):at(px,py,.25);
          beam(d,from,center,(grip?.063:.025)*scale,glow(tint,grip?.93:.29));
          if(!flash&&!grip)add((i+1)+'P 고리',at(px,py+15,.16),tint,14);
          if(grip&&!moving&&!seating&&(efforts[i][0]||efforts[i][1])){
            const tip=at(a.x+efforts[i][0]*23,a.y+efforts[i][1]*13,.10);
            beam(d,pad,tip,.048*scale,glow(tint));
          }
          targets[i]=center;
        });
      }
    }
    if(flash&&state.keyFrom){
      const [fromX,fromY,fromZ]=at(...state.keyFrom,.78);
      const keyEnd=hole(state.complete-1,needed);
      const t=1-flash/.66;
      prop(scene,'key',{x:fromX+(keyEnd[0]-fromX)*t,y:fromY+(keyEnd[1]-fromY)*t+.62*Math.sin(Math.PI*t)*scale,
        z:fromZ+(keyEnd[2]-fromZ)*t,size:.64*scale,ry:elapsed*3});
      if(active)add(state.complete===needed?'탈출!':'열쇠 획득!',[fromX,fromY+.78*scale,fromZ],roles[state.carrier],18);
    }
    return targets;
  }

  function heroPose(p,i,t){
    const [x,y,z]=map([p.x,p.y]);
    return {
      player:i,x,y:y+.11,z,time:t,size:1.53,
      moving:p.moving,action:p.action,mood:p.action>.15?'action':'idle',
      ry:i?-.20:.20
    };
  }

  function hero(scene,form,pose){
    const {player,x,z,action}=pose;
    if(window.HellDemoModels3D?.hero)window.HellDemoModels3D.hero(scene,form,pose);
    else scene.hero(player?'wand':'sword',{...pose,pose:player?'cast':'slash',face:pose.mood});
    scene.ring(x,.105,z,.39,action>.15?.032:.018,glow(roles[player],.69),'xz',20);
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

  function status(ctx,{state,vault,soul},y=99){
    if(state.flash)return false;
    if(state.notice){
      tag(ctx,480,y,state.message,'#ffc4a8');
      return true;
    }
    if(soul){
      const {grips,slot,efforts,moving,seating,bolt}=soul;
      const hint=bolt?'주황색 탄 길을 같이 피해요':!grips.every(Boolean)?'핵 양쪽 고리를 잡아요':seating?'홈에 봉인 중…':moving?'함께 당기는 중':
        efforts.some(p=>p.some(Boolean))?'빛나는 홈 쪽으로 방향을 맞춰요':'둘이 같은 방향으로 이동!';
      tag(ctx,480,y,'홈 '+slot+'/2 · '+hint,bolt?'#ffb092':'#d6c0ff');
      return true;
    }
    if(!vault)return false;
    const {progress,band,ready}=vault, x=397, width=166, top=y-7, height=14;
    ctx.save();
    ctx.beginPath();ctx.roundRect(x-10,top-7,width+20,height+14,8);
    ctx.fillStyle='#211832';ctx.fill();
    ctx.fillStyle='#554660';ctx.fillRect(x,top,width,height);
    const start=x+width*band[0], goalWidth=width*(band[1]-band[0]);
    ctx.fillStyle=ready?colors.mint:'#4a837a';ctx.fillRect(start,top,goalWidth,height);
    ctx.strokeStyle=colors.mint;ctx.lineWidth=1;ctx.strokeRect(start,top,goalWidth,height);
    ctx.fillStyle=ready?'#ffffff':colors.gold;
    ctx.fillRect(x+width*progress-1.5,top-3,3,height+6);
    ctx.restore();
    return true;
  }

  function draw(ctx,data){
    const {state,forms,needed,prompts,tools,transform,upgrade,mission}=data;
    const {elapsed,flash,actors,complete}=state;
    const {relayHUD}=window.HellDemoMineForge3D;
    const effect=transform&&window.HellDemoTransform3D;
    const {canvas,scene}=window.Hell3D.stage();
    const burst=flash>0?Math.sin(Math.PI*clamp(flash/.66,0,1)):0;
    const drift=.23*Math.sin(elapsed*.42);
    const camera={
      eye:[drift,11.25-.32*burst,12.65-.49*burst],target:[0,.47,-.12],fov:39.2
    };
    scene.begin('demo-prison',camera,elapsed);
    scene.lightCampaign?.('prison');
    for(const [i,x] of [-7.18,-4.09,4.09,7.18].entries())sconce(scene.ink,x,-4.32,elapsed,i);
    candidates(scene,effect,transform);
    portcullis(scene,{elapsed,flash,complete,needed,powered:[state.turning||data.soul?.grips[0],state.phase==='pin'||data.soul?.grips[1]]});
    const labels=[], add=(text,point,color,size)=>labels.push({text,point,color,size});
    const targets=puzzle(scene,data,!transform&&!upgrade,add);
    const poses=actors.map((actor,i)=>heroPose(actor,i,elapsed));
    for(let i=0;i<2;i++){
      if(upgrade)window.HellDemoUpgrade3D.drawHero(scene,upgrade,{...poses[i],player:i});
      else if(!effect||effect.showPlayer(transform,i))hero(scene,forms[i],poses[i]);
    }
    if(effect){
      effect.draw(scene,transform,{
        actors:poses,anchors:candidateAnchors,witch:{x:0,y:1.23,z:-2.62,size:2.55}
      });
    }
    if(!transform&&!upgrade&&!data.soul)window.HellToolEffects3D?.draw(scene,tools,poses,targets,elapsed);
    scene.end();
    ctx.save();
    window.Hell3D.present(ctx,canvas);
    if(!effect&&!upgrade){
      for(const {text,point,color,size} of labels){
        const p=scene.project(...point);
        tag(ctx,p.x,p.y,text,color,size);
      }
      tag(ctx,480,67,mission.rule,colors.gold,18);
      if(!status(ctx,data))tag(ctx,480,99,mission.tip,colors.silver,14);
      tag(ctx,868,67,complete+' / '+needed,colors.gold,17);
      relayHUD(ctx,prompts);
    }
    ctx.restore();
    return true;
  }

  window.HellDemoPrison3D=Object.freeze({draw,room,puzzle,status});
})();
