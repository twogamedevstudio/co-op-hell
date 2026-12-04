(() => {
  'use strict';

  const TAU=2*Math.PI;
  const colors={
    black:'#201a32',slate:'#51435c',bevel:'#81718a',iron:'#554963',silver:'#92829d',
    brass:'#b79070',gold:'#ffd28e',mint:'#85f4d6',lilac:'#c698ec'
  };
  const targets=[
    ['쇠가로대','부양 빗장'],['권양기','사슬핀'],['이송 손잡이','받침 걸쇠']
  ];
  const captions=[
    ['가로대 자르기','빗장 띄우기'],['사슬 감기','사슬핀 뽑기'],['걸쇠 밀기','걸쇠 받기']
  ];
  const keycaps=['SPACE','ENTER'];
  const roles=['#ffc1a1','#85f4d6'];
  const candidateAnchors={
    shield:{x:-6.62,y:.16,z:-2.86,size:1.10,ry:.26,rz:-.16},
    torch:{x:3.94,y:1.34,z:-4.03,size:1.02,ry:-.19,rz:.08},
    chain:{x:-2.66,y:.81,z:-4.10,size:.89,ry:.12,rz:.05},
    key:{x:1.44,y:.99,z:-3.85,size:.77,ry:-.22,rz:-.32},
    barrel:{x:5.80,y:.12,z:-2.76,size:.98,ry:.35}
  };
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

  function prop(scene,id,position){
    if(window.HellDemoModels3D?.prop){
      window.HellDemoModels3D.prop(scene,id,position);
    }else{
      const {size,...opts}=position;
      scene.model(dimFallback[id]||id,{...opts,scale:size});
    }
  }

  function fittings(d){
    const key=candidateAnchors.key,torch=candidateAnchors.torch,chain=candidateAnchors.chain;
    d.box(key.x,1.35,key.z-.18,.48,.60,.12,colors.iron);
    beam(d,[key.x,1.55,key.z-.16],[key.x,1.47,key.z+.02],.052,colors.brass);
    d.box(torch.x,1.57,torch.z-.18,.27,.42,.26,colors.black);
    d.ring(torch.x,1.65,torch.z,.16,.037,colors.brass,'xz',12);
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
    gateFrame(d,.40);
    fittings(d);
  }

  function portcullis(scene,{elapsed,flash,complete,needed,powered}){
    const d=scene.ink,z=.40,finished=complete>=needed;
    const open=flash>0?clamp((.66-flash)/.42,0,1):1;
    const eased=1-(1-open)**3;
    const unlocks=complete-(complete>0?1-eased:0);
    const lift=finished?2.65:unlocks/needed*2.14;
    const gateBright=powered.some(Boolean)||flash>0||finished;
    const light=gateBright?colors.mint:colors.lilac;
    for(const [i,x] of [-1,1].entries()){
      d.ball(x,1.28,z+.35,.087,.087,.050,glow(powered[i]?roles[i]:light,powered[i]?.90:.48),1);
    }
    for(let i=0;i<needed;i++){
      const x=(i-(needed-1)/2)*.51, opened=i<complete;
      const t=opened&&i===complete-1?eased:1;
      const y=2.93+(opened?.21*t:0);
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

  function inlay(d,x,z,i,pressure,bright,symbol) {
    const tint=roles[i];
    const y=.21-.087*pressure;
    d.group({x,z,sx:.65,sz:1.39},()=>{
      d.tube([0,.085,0],[0,.131,0],1.04,1.0,colors.black,8);
      d.tube([0,.13,0],[0,y+.03,0],.94,.90,bright?colors.silver:colors.slate,8);
      d.ring(0,y+.061,0,.81,bright?.042:.027,glow(tint,bright?.9:.63),'xz',24);
      if(symbol){
        const a=.15+pressure*.43;
        const b=.11+pressure*.30;
        const yy=y+.064;
        const mark=glow(tint,bright?.93:.51);
        d.line([[0,yy,-.69],[.50,yy,0],[0,yy,.69],[-.50,yy,0],[0,yy,-.69]],.028,mark,4);
        d.mesh([[0,yy,-a],[b,yy,0],[0,yy,a],[-b,yy,0]],[[0,1,2,3]],mark);
      }
      for(let n=0;n<4;n++){
        const a=n*TAU/4;
        d.ball(Math.cos(a)*.93,y+.062,Math.sin(a)*.93,.068,.042,.065,glow(tint,bright?.85:.49),0);
      }
    });
  }

  function tether(d,x,z,charge,i,t){
    const side=i?1:-1;
    const point=u=>[
      x+((side*.91)-x)*u,
      .121+u*1.16+Math.sin(Math.PI*u)*charge*.25,
      z+(.73-z)*u
    ];
    for(let n=0;n<9;n++){
      const u=n/9, v=u+(charge>.12?.105:.049);
      const light=charge>.12 ? glow(roles[i],.52+charge*.4) : '#8e7690';
      beam(d,point(u),point(v),.017+charge*.015,light);
    }
    if(charge>.12){
      for(let n=0;n<3;n++){
        const u=(t*(.72+i*.1)+n/3)%1;
        d.ball(...point(u),.047,.047,.047,glow('#fff2ff',.88),0);
      }
    }
  }

  function route(d,actor,pad,index,time){
    const [x,,z]=pad, dx=x-actor.x,dz=z-actor.z;
    const distance=Math.hypot(dx,dz);
    if(distance<1.0)return;
    const ux=dx/distance,uz=dz/distance;
    const color=glow(roles[index],.58);
    for(let offset=.55+(time*1.6)% .63;offset<distance-.55;offset+=.63){
      const xx=actor.x+ux*offset,zz=actor.z+uz*offset;
      const p=[xx+ux*.14,.118,zz+uz*.14];
      beam(d,[xx-ux*.08-uz*.12,.118,zz-uz*.08+ux*.12],p,.021,color);
      beam(d,[xx-ux*.08+uz*.12,.118,zz-uz*.08-ux*.12],p,.021,color);
    }
  }

  function releaseWave(d,spots,boss,flash,mode){
    if(!spots||flash<=0)return;
    const moment=1-flash/.66;
    for(const [i,[sx,sy]] of spots.entries()){
      const [x,,z]=map(sx,sy,boss);
      d.ring(x,.17+moment*.19,z,.41+moment*.85,.032*(1-moment),glow(roles[i],.96),'xz',18);
      if(mode===0&&i===0){
        const size=1-moment;
        for(const side of [-1,1]){
          d.group({x:x+side*(.29+moment*.94),y:.52+Math.sin(moment*Math.PI)*.85,z:z-.24,rz:side*moment*2},()=>{
            d.box(0,0,0,size*.47,size*.13,size*.13,colors.silver);
            d.box(-side*size*.20,0,0,size*.072,size*.15,size*.15,glow(colors.gold,.91));
          });
        }
      }
    }
  }

  function interactive(scene,where,i,state){
    const {mode,close,hold,latch,ready,elapsed}=state;
    const [x,,z]=where;
    const d=scene.ink,tint=roles[i];
    const charge=mode===2 ? latch[0]/2.5 : hold;
    const bright=ready[i]||close[i];
    inlay(d,x,z,i,mode===2&&i===0?charge:0,bright,mode===2);
    const back=z-.30;
    if(mode===0){
      if(i===0){
        for(const side of [-1,1]){
          d.box(x+side*.55,.34,back,.20,.51,.32,colors.iron);
          d.box(x+side*(.35+charge*.15),.58+charge*.18,back,.39,.26,.26,colors.slate);
        }
        d.box(x,.53,back,1.16,.11,.14,colors.silver);
        d.box(x,.53,back+.09,.085,.13,.04,charge>.97?glow(colors.gold,.94):colors.iron);
      }else{
        d.box(x,.29,back,.86,.28,.48,colors.iron);
        d.ring(x,.47,back,.30,.035,glow(colors.mint,.42+charge*.48),'xz',14);
        d.group({x,y:.48+charge*.65,z:back,ry:charge*1.13,rz:charge*.31},()=>{
          d.box(0,0,0,.78,.15,.19,colors.brass);
          d.box(-.29,0,0,.16,.22,.24,colors.silver);
          d.tube([.28,0,.08],[.28,0,.19],.10,.073,glow(colors.mint,.45+charge*.41),6);
        });
      }
    }else if(mode===1){
      if(i===0){
        d.box(x,.34,back,.76,.39,.34,colors.iron);
        d.tube([x,.53,back],[x,.53,back+.25],.147,.147,colors.brass,8);
        d.group({x,y:.53,z:back+.27,rz:charge*3.6},()=>{
          d.ring(0,0,0,.29,.043,colors.silver,'xy',14);
          d.box(0,0,0,.55,.059,.065,colors.brass);
          d.box(0,0,0,.059,.55,.065,colors.brass);
          d.ball(.27,0,.03,.074,.075,.066,glow(tint,.64),0);
        });
      }else{
        d.box(x,.29,back,.71,.32,.34,colors.iron);
        d.tube([x,.37,back],[x,.47+charge*.48,back],.091,.091,colors.brass,7);
        d.ring(x,.57+charge*.48,back+.04,.11,.032,glow(tint,.46+charge*.42),'xy',14);
        for(const dir of [-1,1])d.ring(x+dir*.16,.44+charge*.30,back,.108,.029,colors.silver,'xy',10);
      }
    }else{
      const arrived=latch[0]>.01;
      const lever=arrived?clamp((2.5-latch[0])/.20,0,1):0;
      d.box(x,.26,back,.61,.24,.36,colors.iron);
      d.box(x,.37,back,.48,.12,.29,colors.brass);
      if(!i){
        const tip=[x-.21+lever*.47,.81-lever*.12,back];
        beam(d,[x,.36,back],tip,.065,colors.silver);
        d.ball(...tip,.122,.10,.112,glow(tint,arrived?.91:.55),1);
      }else{
        const travel=arrived?clamp((2.5-latch[0])/.25,0,1):0;
        for(const side of [-1,1]){
          const offset=.27-travel*.10;
          beam(d,[x+side*.20,.32,back],[x+side*offset,.65,back],.069,colors.silver);
        }
        if(arrived)d.box(x,.60,back,.22,.13,.15,glow(tint,.92));
      }
    }
    if(!close[i]){
      const y=1.08+.14*Math.sin(elapsed*5+i);
      d.mesh([[x,y,z+.12],[x-.17,y+.25,z+.12],[x+.17,y+.25,z+.12]],[[0,1,2]],glow(tint,.85));
    }
    tether(d,x,z,mode===2&&!ready[i]?0:charge,i,elapsed);
  }

  function heroPose(p,i,boss,t){
    const [x,y,z]=map(p.x,p.y,boss);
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

  function keyTag(ctx,x,y,key,text,tint,fraction){
    ctx.textAlign='center';ctx.textBaseline='middle';
    ctx.font='700 12px "Malgun Gothic","Noto Sans KR",sans-serif';
    const keyWidth=ctx.measureText(key).width+14;
    ctx.font='720 13px "Malgun Gothic","Noto Sans KR",sans-serif';
    const w=keyWidth+ctx.measureText(text).width+23;
    const left=clamp(x-w/2,6,954-w),top=clamp(y-14,65,495);
    ctx.beginPath();ctx.roundRect(left,top,w,28,8);
    ctx.fillStyle='#241a37f5';ctx.fill();
    ctx.strokeStyle=tint+'bf';ctx.lineWidth=1.25;ctx.stroke();
    ctx.beginPath();ctx.roundRect(left+4,top+4,keyWidth,20,4);
    ctx.fillStyle=tint;ctx.fill();
    ctx.fillStyle='#301e3c';
    ctx.font='800 11px system-ui,sans-serif';
    ctx.fillText(key,left+4+keyWidth/2,top+14.4);
    ctx.font='720 13px "Malgun Gothic","Noto Sans KR",sans-serif';
    ctx.fillStyle=tint;
    ctx.fillText(text,left+keyWidth+(w-keyWidth)/2+3,top+14);
    if(fraction>0){
      ctx.fillStyle=tint;
      ctx.fillRect(left+8,top+26,(w-16)*fraction,2);
    }
  }

  function renderLabels(ctx,scene,state,pads){
    const {mode,actors,boss,flash,complete,needed,labels=targets[mode],actions=captions[mode],
      holder=mode===0?1:0,close,hold,ready,latch,error,errorPlayer,pending,prompt}=state;
    for(let i=0;i<2;i++){
      const [x,,z]=pads[i];
      const tint=roles[i];
      if(complete<needed){
        const p=scene.project(x,.105,z+1.25);
        const next=prompt?.player===i&&prompt.ready?prompt:null;
        if(!close[i])tag(ctx,p.x,p.y,labels[i],tint,13);
        else if(mode===2){
          if(!i&&latch[0]>0)tag(ctx,p.x,p.y,'손잡이 곁에 머무르기',tint,13);
          else if(!i||ready[i])keyTag(ctx,p.x,p.y,next?.key||keycaps[i],next?.label||actions[i],tint,i?latch[0]/2.5:0);
          else tag(ctx,p.x,p.y,'1P가 걸쇠를 밀 때까지',error>0&&errorPlayer===i?'#ffc1ba':tint,13);
        }else{
          if(i===holder)keyTag(ctx,p.x,p.y,next?.key||keycaps[i],hold>=1?'계속 유지':next?.label||actions[i],tint,hold);
          else if(ready[i])keyTag(ctx,p.x,p.y,next?.key||keycaps[i],next?.label||actions[i],tint,0);
          else if(pending>0)tag(ctx,p.x,p.y,'입력 대기 중',tint,13);
          else tag(ctx,p.x,p.y,(holder+1)+'P 준비 대기',error>0&&errorPlayer===i?'#ffc1ba':tint,13);
        }
      }
      const pos=map(actors[i].x,actors[i].y,boss);
      const marker=scene.project(pos[0],.12,pos[2]+.43);
      if(!close[i]||complete>=needed)tag(ctx,marker.x,marker.y+2,(i+1)+'P',tint,11);
    }
    if(flash>0){
      const plaque=scene.project(0,.30,1.04);
      tag(ctx,plaque.x,plaque.y,complete>=needed?'철문 개방':'잠금 해제  '+complete+'/'+needed,colors.gold,15);
    }
  }

  function draw(ctx,state){
    const {forms,elapsed,flash,actors,spots,close,complete,needed,boss,transform,released}=state;
    const {latch=[0,0],ready=[false,false],hold=0}=state;
    const mechanisms={...state,latch,ready,hold};
    const effect=transform&&window.HellDemoTransform3D;
    const {canvas,scene}=window.Hell3D.stage();
    const burst=flash>0?Math.sin(Math.PI*clamp(flash/.66,0,1)):0;
    const drift=.23*Math.sin(elapsed*.42);
    const camera=boss?{
      eye:[drift,11.35-.38*burst,12.2-.54*burst],target:[0,.42,-.20],fov:41
    }:{
      eye:[drift,11.25-.32*burst,12.65-.49*burst],target:[0,.47,-.12],fov:39.2
    };
    scene.begin('demo-prison',camera,elapsed);
    scene.lightCampaign?.('prison');
    for(const [i,x] of [-7.18,-4.09,4.09,7.18].entries())sconce(scene.ink,x,-4.32,elapsed,i);
    candidates(scene,effect,transform);
    portcullis(scene,{elapsed,flash,complete,needed,powered:ready});
    releaseWave(scene.ink,released,boss,flash,state.mode);
    const pads=spots.map(([x,y])=>map(x,y,boss));
    const poses=actors.map((actor,i)=>heroPose(actor,i,boss,elapsed));
    for(let i=0;i<2;i++){
      if(complete<needed){
        interactive(scene,pads[i],i,mechanisms);
        if(!close[i])route(scene.ink,poses[i],pads[i],i,elapsed);
      }
      if(!effect||effect.showPlayer(transform,i))hero(scene,forms[i],poses[i]);
    }
    if(effect){
      effect.draw(scene,transform,{
        actors:poses,anchors:candidateAnchors,witch:{x:0,y:1.23,z:-2.62,size:2.55}
      });
    }
    if(!transform&&state.tools){
      const toolTargets=pads.map((pad,i)=>{
        const lingering=flash>0&&released&&!close[i]&&state.tools[i]?.fired>0;
        const [x,,z]=lingering?map(...released[i],boss):pad;
        return [x,.61,z-.20];
      });
      window.HellToolEffects3D?.draw(scene,state.tools,poses,toolTargets,elapsed);
    }
    if(boss&&!effect){
      window.HellDemoModels3D?.witch?.(scene,{
        x:0,y:.41,z:-3.25,size:2.42,time:elapsed,action:flash>.01||ready.some(Boolean),ry:.18
      });
    }
    scene.end();
    ctx.save();
    window.Hell3D.present(ctx,canvas);
    if(!effect)renderLabels(ctx,scene,mechanisms,pads);
    ctx.restore();
    return true;
  }

  window.HellDemoPrison3D=Object.freeze({draw,room});
})();
