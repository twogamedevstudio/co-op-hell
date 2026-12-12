/* Choreography, world-space cues and cameras for the shared WebGL stage. */
(() => {
  'use strict';
  const PI=Math.PI, TAU=2*PI;
  const orange='#ff9a55', cyan='#75f5d6', gold='#ffdb71', rose='#ff6b83', cream='#fff1d0';
  const iron='#393346', steel='#887e93', brass='#c39658', wood='#75483e';
  const reduceMotion=window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  const clamp=(x,a,b)=>Math.max(a,Math.min(b,x)), mix=(a,b,t)=>a+(b-a)*t;
  const at=(x,y,z)=>[x,y,z], above=(p,h)=>[p[0],p[1]+h,p[2]];
  const themes={shatter:'vault',rail:'rail',forge:'forge',mirrors:'hall',volley:'stage',bridge:'bridge',hunt:'crypt',brew:'banquet',bells:'tower',aegis:'rift'};
  const cameras={
    shatter:{eye:[.75,4,12.5],target:[0,1.5,-.2],fov:36},
    forge:{eye:[2.8,3.4,11.4],target:[0,1.2,0],fov:35},
    volley:{eye:[1.8,4.15,14.5],target:[0,2.12,-.55],fov:39},
    hunt:{eye:[1.5,5.1,12.4],target:[0,1.05,0],fov:38},
    brew:{eye:[-.95,4.4,14.55],target:[0,2.24,-.2],fov:38},
    bells:{eye:[0,3.7,13.9],target:[0,1.68,-.35],fov:37}
  };
  const poses={
    shatter:['charge','cast'],rail:['slash','cast'],forge:['hammer','channel'],mirrors:['guard','cast'],
    volley:['slash','cast'],bridge:['guard','cast'],hunt:['slash','cast'],brew:['guard','cast'],
    bells:['hammer','cast'],aegis:['charge','channel']
  };
  const resultProps={shatter:'key',rail:'ghost',forge:'gear',mirrors:'mirror',volley:'skullball',bridge:'bomb',hunt:'key',brew:'pumpkin',bells:'bell',aegis:'crystal'};

  function chip(c,x,y,text,color,size=17){
    c.font='bold '+size+'px "Noto Sans KR", "Malgun Gothic", sans-serif';
    const w=c.measureText(text).width+22,h=size+13;
    x=clamp(x,w/2+4,956-w/2);y=clamp(y,h/2+2,536-h/2);
    const l=Math.round(x-w/2),t=Math.round(y-h/2),r=l+Math.ceil(w),b=t+h;
    c.beginPath();c.moveTo(l+4,t);c.lineTo(r-4,t);c.lineTo(r-4,t+2);c.lineTo(r,t+2);
    c.lineTo(r,b-3);c.lineTo(r-3,b-3);c.lineTo(r-3,b);c.lineTo(l+3,b);
    c.lineTo(l+3,b-2);c.lineTo(l,b-2);c.lineTo(l,t+3);c.lineTo(l+4,t+3);c.closePath();
    c.fillStyle='#1a1722f5';c.fill();c.lineWidth=2;c.strokeStyle='#322532';c.stroke();
    c.fillStyle=color;c.fillRect(l+5,t,r-l-10,1);c.fillRect(l,t+4,2,h-8);
    c.fillStyle='#977554';c.fillRect(l+5,b-1,r-l-10,1);
    c.fillStyle=color;c.textAlign='center';c.textBaseline='middle';c.fillText(text,x,y+1);
  }
  function meter(c,x,y,w,value,color){
    const filled=Math.round(w*clamp(value,0,1));
    c.fillStyle='#211c2a';c.fillRect(x-4,y-3,w+8,13);c.fillStyle='#b89465';c.fillRect(x-2,y-2,w+4,1);
    c.fillRect(x-2,y+9,w+4,1);c.fillStyle='#504259';c.fillRect(x,y,w,7);
    c.fillStyle=color;c.fillRect(x,y,filled,7);if(filled>2){c.fillStyle=cream;c.fillRect(x+filled-2,y,2,7);}
  }
  class Frame {
    constructor(scene,id,s,geo,team,handoff){
      this.v=scene;this.id=id;this.s=s;this.geo=geo;this.notes=[];this.players=[];this.hud=[];this.lift=0;
      this.team=team;this.handoff=handoff;
    }
    model(kind,p,scale,rot={}){
      this.v.model(kind,{x:p[0],y:p[1],z:p[2],scale,rx:0,ry:0,rz:0,...rot});
    }
    box(p,w,h,d,col,rotY=0){this.v.box(p[0],p[1],p[2],w,h,d,col,0,rotY,0);}
    orb(p,r,col){this.v.ball(p[0],p[1],p[2],r,r,r,col);}
    ring(p,r,col,plane='xz',tube=.035){this.v.ring(p[0],p[1],p[2],r,tube,col,plane);}
    line(a,b,r,col){this.v.line(a,b,r,col);}
    dashes(a,b,count,col,r=.025){
      for(let k=0;k<count;k++){
        const f=k/count,g=(k+.5)/count;
        this.line(a.map((v,j)=>mix(v,b[j],f)),a.map((v,j)=>mix(v,b[j],g)),r,col);
      }
    }
    tag(p,text,col=cream,dy=0,size=14){this.notes.push({p,text,col,dy,size});}
    top(text,col=cream){this.hud.push(c=>chip(c,480,62,text,col,17));}
    hero(w,p,size=2.05,custom={}){
      const s=this.s,k=w?s.b:s.a,pose=poses[this.id][w],held=k.held;
      const charge=['guard','charge','channel'].includes(pose)?k.charge:0;
      const phase=1-k.pop,swing=k.pop>0?Math.sin(phase*PI):0;
      const forward=w?0:.15*swing,step=Math.hypot(k.dx,k.dy)*.055*Math.abs(Math.sin(s.clock*10));
      const x=p[0]+forward,y=p[1]+step+(w?.027*Math.sin(s.clock*3.6)+.13*swing:0),z=p[2];
      // The blade winds back, sweeps through its target, then settles. A cast lifts first and recoils.
      const cut=k.pop>0&&pose==='slash' ? .69*Math.exp(-phase*9)-.70*Math.sin(PI*phase)**2 : 0;
      const recoil=w&&pose==='cast'?-.19*Math.sin(phase*TAU)*k.pop:0;
      const lean=(custom.rz??(k.dx*-.08+(w?-.14:.22)*swing))+cut+recoil;
      this.v.hero(w?'wand':'sword',{
        x,y,z,size,rx:-k.dy*.10+(w?-.09*swing:0),ry:k.dx*.16,
        face:k.pop>.03||charge>.18?'action':'idle',
        action:Math.max(k.pop,charge*.63),time:s.clock,pose,held,...custom,rz:lean
      });
      if(k.pop>.10){
        if(w){
          const tip=[x-.2,y+size*.83,z+.32],radius=.24+.54*(1-k.pop);
          this.ring(tip,radius,cyan,'xy',.024);
          for(let j=0;j<3;j++){
            const a=TAU*j/3+s.clock*6;this.orb([tip[0]+Math.cos(a)*radius,tip[1]+Math.sin(a)*radius,tip[2]],.050,cream);
          }
        }else if(pose==='slash'||pose==='hammer'){
          const bladeArc=a=>[x+Math.sin(a)*size*.72,y+.78+Math.cos(a)*size*.66,z+.30+.17*Math.sin(a)];
          const end=-.68+1.94*(1-k.pop);
          for(let j=0;j<4;j++)this.line(bladeArc(end-(j+1)*.15),bladeArc(end-j*.15),.022+(4-j)*.004,j<2?cream:orange);
        }
      }
      this.players.push({x,y:y+.01,z,wand:w});
    }
    overlay(c){
      const markers=this.players.map(player=>({...player,point:this.v.project(player.x,player.y+this.lift,player.z)}))
        .filter(player=>player.point?.visible!==false&&Number.isFinite(player.point?.x)&&Number.isFinite(player.point?.y));
      const crowded=markers.length===2&&Math.abs(markers[0].point.x-markers[1].point.x)<40&&Math.abs(markers[0].point.y-markers[1].point.y)<19;
      const mid=crowded?(markers[0].point.x+markers[1].point.x)/2:0;
      if(this.handoff&&markers.length===2&&!crowded&&!(window.HellDisplay?.lowMotion??reduceMotion)){
        const {from,to,progress}=this.handoff;
        const a=markers.find(p=>Number(p.wand)===from)?.point,b=markers.find(p=>Number(p.wand)===to)?.point;
        if(a&&b){
          const angle=Math.atan2(b.y-a.y,b.x-a.x),directionX=Math.cos(angle),directionY=Math.sin(angle);
          c.save();c.strokeStyle=to?cyan:orange;c.lineWidth=2;c.globalAlpha*=Math.sin(Math.PI*progress)*.77;
          for(let i=0;i<3;i++){
            const t=clamp(progress*.78+.10-i*.065,.06,.94),x=mix(a.x,b.x,t),y=mix(a.y,b.y,t)+17;
            c.beginPath();c.moveTo(x-directionX*7-directionY*5,y-directionY*7+directionX*5);
            c.lineTo(x,y);c.lineTo(x-directionX*7+directionY*5,y-directionY*7-directionX*5);c.stroke();
          }
          c.restore();
        }
      }
      for(const {point,wand} of markers){
        const who=Number(wand),cue=this.team[who];
        const command=cue?.active&&!crowded?cue.keys.map(key=>key==='방향키'?'↑↓←→':key).join(' '):'';
        const text=(wand?'2P':'1P')+(command?'  '+command:'');
        c.font='bold 12px Noto Sans KR, sans-serif';c.textAlign='center';c.textBaseline='middle';
        const width=Math.max(26,c.measureText(text).width+12),leftEdge=width/2+5;
        const x=clamp(crowded?mid+(wand?16:-16):point.x,leftEdge,960-leftEdge),y=clamp(point.y+11,9,529);
        c.fillStyle=cue?.active?'#2e2334':'#201d25';c.beginPath();c.roundRect(x-width/2,y-9,width,18,3);c.fill();
        c.fillStyle=wand?cyan:orange;c.fillRect(x-width/2,y-7,2,14);
        if(cue?.active)c.fillRect(x-width/2+4,y+8,width-8,1);
        c.fillText(text,x+1,y+.5);
      }
      for(const item of this.notes){
        const p=this.v.project(item.p[0],item.p[1]+this.lift,item.p[2]);
        if(p?.visible!==false&&Number.isFinite(p?.x)&&Number.isFinite(p?.y))chip(c,p.x,p.y+item.dy,item.text,item.col,item.size);
      }
      for(const paint of this.hud)paint(c);
    }
  }
  function floorPos(p,height=.92){return [(p.x-480)/67,height,(p.y-283)/60];}
  function courtPos(p){
    return [(p.x-480)/66,(437-p.y)/68+.12,p.z??-.95];
  }
  function ghostPos(p,hover=1.35){return [(p.x-480)/64,hover,(p.y-266)/62];}
  function kitchenPos(p){
    return [(p.x-480)/66,(415-p.y)/62+.35,-2.4+clamp((p.y-70)/305,0,1)*3.25];
  }
  function eventPos(id,p,s,g){
    switch(id){
      case 'shatter':return [p.x<480?-1.85:1.85,2.05,.74];
      case 'forge':return [0,1.52,0];
      case 'volley':return courtPos(p);
      case 'bridge':return floorPos(p,p.lift??1.05);
      case 'hunt':return ghostPos(p);
      case 'brew':return kitchenPos(p);
      case 'bells':return [(p.x-480)/55,2.24,-.5];
      default:return floorPos(p,1.05);
    }
  }
  const render={};
  render.shatter=f=>{
    const s=f.s,d=f.v.ink,cy=1.81,r=1.09,tol=.52+(s.magic+s.power)*.045;
    const point=(a,rad,z)=>[Math.cos(a)*rad,cy-Math.sin(a)*rad,z];
    f.box([0,.19,-.29],4.89,.38,2.60,iron);f.box([0,1.72,-.46],3.74,2.95,1.42,'#3a3848');
    f.box([0,1.72,.235],3.56,2.80,.13,brass);f.box([0,1.72,.311],3.43,2.65,.11,'#48495c');
    d.tube([0,cy,.32],[0,cy,.54],1.32,1.26,brass,32);
    d.tube([0,cy,.53],[0,cy,.64],1.22,1.17,iron,32);f.ring([0,cy,.67],r,steel,'xy',.049);
    f.model('gear',[0,cy,.703],1.85,{rz:-s.spin});d.tube([0,cy,.68],[0,cy,.84],.67,.64,iron,24);
    for(let j=0;j<22;j++){const a=TAU*j/22;
      f.line(point(a,r-.083,.73),point(a,r-.016,.73),.017,steel);
    }
    for(let j=0;j<10;j++)f.line(point(s.gate-tol+2*tol*j/10,r,.797),point(s.gate-tol+2*tol*(j+1)/10,r,.797),.084,s.meshed?cyan:gold);
    f.line([0,cy,.89],point(s.spin,r,.89),.069,orange);f.orb(point(s.spin,r,.91),.105,cream);
    f.orb([0,cy,.93],.15,brass);
    // A physical drive shaft links the sword's crank to the central dial.
    d.tube([-2.53,cy-.21,.04],[-1.66,cy-.21,.04],.115,.115,steel,10);
    f.model('gear',[-2.22,cy-.23,.38],.99,{rz:-s.spin*1.68});
    const crank=[-2.22+.45*Math.cos(s.spin*1.68),cy-.23-.45*Math.sin(s.spin*1.68),.88];
    f.line([-2.22,cy-.23,.56],crank,.061,brass);f.orb(crank,.096,orange);
    for(let j=0;j<2;j++){
      const yy=1.13+j*.73,pin=s.pins[j],z=.56;
      d.tube([1.31,yy,z],[1.66,yy,z],.154,.154,iron,10);
      const pos=1.64+.37*pin;
      d.tube([pos-.35,yy,z],[pos+.19,yy,z],.081,.081,pin>.95?cyan:gold,8);
      f.ring([1.62,yy,z],.15,brass,'yz',.035);
    }
    if(s.flash>0||s.phase==='pin'){
      const q=point(s.spin,r,.95),k=s.phase==='pin'?clamp(s.elapsed/.18,0,1):clamp(1-s.flash/.24,0,1);
      const tip=[mix(3.16,q[0],k),mix(1.92,q[1],k),mix(.71,q[2],k)];
      f.line([3.16,1.92,.71],tip,.045,cyan);f.orb(tip,.11,cream);
      if(k>.95)f.ring(q,.13+.60*(s.elapsed% .39),gold,'xy',.038);
    }
    f.hero(0,[-3.47,.05,.82],2.18,{ry:.33,rz:-s.a.charge*.31});
    f.hero(1,[3.62,.05,.65],2.18,{ry:-.27});
    f.top(s.phase==='pin'?'철컥!':s.meshed?'2P · 지금 핀을 꽂아!':'1P · 금빛 홈까지 돌려!',s.meshed?cyan:orange);
    f.tag([0,.35,1.15],'잠금핀 '+s.n+' / 2',cream,7,14);
  };
  render.forge=f=>{
    const s=f.s,mid=f.geo.heatMid(s),tol=.105+s.magic*.018,ready=s.phase==='strike';
    const sx=(s.a.x-480)/105,bend=s.bend*.90,tip=s.n===0?'칼등':'칼끝';
    const quench=s.phase==='quench'||s.phase==='steam',lift=s.phase==='flip'?Math.sin(PI*clamp(s.wait/.43,0,1))*.43:0;
    f.box([0,.34,0],3.12,.68,1.6,wood);f.box([0,.76,.06],2.16,.28,1.04,iron);f.box([0,1.05,0],3.37,.33,1.33,steel);
    for(const x of [-1.19,1.19])f.box([x,.34,.81],.115,.68,.05,brass);
    const yy=1.27+lift, kink=quench||s.phase==='flip'?0:.30;
    const bar=ready?'#ffb158':quench?'#d1b1a5':s.heat>.32?'#d86648':'#a18c99';
    const path=[[-1.48,yy,.03],[-1,yy+(s.bend<0?kink:0),.05],[-.51,yy-.002,.06],[.51,yy-.002,.06],[1,yy+(s.bend>0?kink:0),.05],[1.45,yy,.03]];
    const bladeRoll=s.phase==='flip'?clamp(s.wait/.43,0,1)*PI:0;
    f.v.ink.group({y:yy,rx:bladeRoll},()=>{
      for(let k=0;k<path.length-1;k++){
        const a=path[k],b=path[k+1],dx=b[0]-a[0],dy=b[1]-a[1];
        f.v.ink.box((a[0]+b[0])/2,(a[1]+b[1])/2-yy,a[2],Math.hypot(dx,dy)+.035,.12,k===4?.21:.31,bar,0,0,Math.atan2(dy,dx));
      }
    });
    if(!quench&&s.phase!=='flip'){
      f.ring([bend,yy+kink+.05,.07],.265,ready?gold:orange,'xz',ready?.055:.032);
      if(ready)f.tag([bend,yy+kink+.38,.20],'여기!',gold,0,13);
    }
    if(s.phase==='heat'&&s.b.held){
      const p=[bend,yy+kink+.05,.1];f.line([2.27,1.8,.12],p,.046,orange);
      for(let k=0;k<3;k++){const t=(s.clock*1.65+k/3)%1;f.orb([mix(2.27,p[0],t),mix(1.8,p[1],t)+.15*Math.sin(PI*t),.13],.06,gold);}
    }
    if(quench){
      for(let k=0;k<6;k++){
        const t=(s.clock*1.45+k/6)%1,x=mix(2.3,.04,t),y=1.49+Math.sin(t*PI)*.67;
        if(s.phase==='steam'){
          f.orb([x,y,.04],.063,cyan);
          f.orb([Math.sin(k*8+.4)*.59,1.43+t*.99,.10+k*.017],.07+t*.09,'#c3ccc9');
        }else f.orb([2.37+Math.sin(t*TAU)*.30,1.82+Math.cos(t*TAU)*.16,.10],.054,cyan);
      }
    }
    f.hero(0,[sx-.62+.22*s.a.pop,.07,1.07],1.98,{ry:.27,rz:.18-.31*s.a.pop});
    f.hero(1,[2.61,.08,.35],2.12,{ry:-.36,rz:-.11});
    const prompt=s.phase==='steam'?'담금질 끝!':quench?'2P · ENTER 뗐다 눌러 담금질!':s.phase==='flip'?'칼날 뒤집기!':ready?
      '1P · '+(s.bend<0?'왼쪽 A':'오른쪽 D')+'로 맞추고 SPACE!':'2P · ENTER 꾹 · '+tip+' 달구기!';
    f.top(prompt,ready?orange:quench?cyan:gold);
    f.hud.push(c=>{
      if(!quench){const x=329,w=302,y=109;c.fillStyle='#171323';c.fillRect(x-3,y-3,w+6,17);c.fillStyle=iron;c.fillRect(x,y,w,11);
        c.fillStyle=gold;c.fillRect(x+w*(mid-tol),y,w*2*tol,11);c.fillStyle=cream;c.fillRect(x+w*s.heat-3,y-3,6,17);}
      chip(c,480,474,'칼날 '+Math.min(2,s.n)+' / 2',gold,14);
    });
  };
  render.volley=f=>{
    const s=f.s,ball=courtPos(s.ball),goal=courtPos({x:865,y:179,z:-3.45}),contact=f.geo.volleyContact(s);
    const strike=contact.open&&contact.reach;
    f.line([-6.29,.06,2.78],[6.03,.06,2.78],.037,brass);
    f.line([-6.29,.06,-3.34],[6.03,.06,-3.34],.037,brass);
    for(const z of [-2.95,2.57])f.line([-.1,0,z],[-.1,1.57,z],.046,steel);
    f.line([-.1,1.49,-2.95],[-.1,1.49,2.57],.032,brass);
    f.box([goal[0],goal[1]*.44,goal[2]-.08],.16,goal[1]*.88,.2,iron);
    f.model('target',goal,1.51,{ry:-.23});
    if(s.phase==='drop'){
      const x=(s.drop+s.drift*1.35-480)/66,spot=[x,.04,1.35];
      f.ring(spot,.79,orange);f.ring(spot,.50,brass);f.line([ball[0],.04,ball[2]],[ball[0],Math.max(.05,ball[1]-.25),ball[2]],.015,brass);
      f.tag([x,.03,2.57],strike?'SPACE!':'낙하지점',orange,11);
    }else if(s.phase==='rally'){
      const spot=courtPos(f.geo.flightAt(s,.84));
      f.ring(spot,.73,cyan,'xy',.049);
      for(let j=0;j<11;j++){const q=courtPos(f.geo.flightAt(s,j/11));f.orb(q,.057,cream);}
      f.tag(above(spot,.93),strike?'ENTER!':'토스 고리',cyan,-6);
    }else if(s.phase==='return'){
      const spot=courtPos({x:s.returnX,y:357,z:1.35});
      f.ring([spot[0],.04,spot[2]],.79,orange);f.ring(spot,.73,gold,'xy',.048);
      for(let j=1;j<10;j++){
        const k=j/10,ghost=courtPos({x:mix(s.setFrom.x,s.returnX,k),y:mix(s.setFrom.y,358,k)-366*k*(1-k),z:mix(s.setFrom.z,1.35,k)});
        f.orb(ghost,.050,cyan);
      }
      f.tag(above(spot,.94),strike?'SPACE!':'스매시 지점',orange,-6);
    }else if(s.phase==='shot'){
      f.ring(goal,.78+s.elapsed,gold,'xy',.052);
      f.line(courtPos(s.shot),ball,.047,cyan);
    }
    const swordX=(s.a.x-480)/66;
    f.hero(0,[swordX,.035,1.35],2.12,{rz:s.a.pop*.40});
    const w=courtPos({...s.b,z:-.95});
    f.hero(1,[w[0],Math.max(.06,w[1]-.95),w[2]],1.94,{rx:-.12*s.b.dy});
    f.ring([ball[0],.035,ball[2]],.21+.12/(1+Math.max(0,ball[1])),brass,'xz',.024);
    f.model('skullball',ball,.91,{rx:s.clock*3.2,ry:s.clock*2.28,rz:-s.clock});
    if(contact.open){
      const r=.53+.07*Math.sin(s.clock*16);
      f.ring(ball,r,strike?cream:brass,'xy',strike?.055:.028);
    }
    f.top(s.phase==='shot'?'스매시!':s.phase==='rally'?(strike?'2P · 지금 토스!':'2P · 민트 고리로!'):(strike?'1P · 지금 쳐!':'1P · 주황 원으로!'),s.phase==='rally'?cyan:s.phase==='shot'?gold:orange);
  };
  render.bridge=f=>{
    const s=f.s,p=floorPos(s.a,0),wand=floorPos(s.b,0),b=floorPos(s.bomb,s.bomb.lift);
    const muzzle=floorPos({x:s.side<0?48:911,y:s.height},1.05),shield=floorPos({x:s.a.x+s.a.face*54,y:s.a.y},1.11);
    const rear=floorPos(s.pad,.05),gong=floorPos({x:s.side<0?83:870,y:s.goalY},1.52),d=f.v.ink;
    f.dashes([muzzle[0],.075,muzzle[2]],[p[0],.075,muzzle[2]],8,rose);
    f.ring(rear,.79,cyan,'xz',s.aim?.069:.040);
    if(!s.aim)f.tag(above(rear,.20),'2P 자리',cyan,12,12);
    // Both stations refer to the same round. The brass target hangs clear of its firing cannon.
    for(const dx of [-.62,.62])f.line([gong[0]+dx,0,gong[2]-.12],[gong[0]+dx,2.28,gong[2]-.12],.067,wood);
    f.line([gong[0]-.69,2.26,gong[2]-.12],[gong[0]+.69,2.26,gong[2]-.12],.089,brass);
    const swing=s.phase==='gong'?Math.sin(s.elapsed*22)*Math.exp(-s.elapsed*6)*.42:0;
    d.group({x:gong[0],y:2.21,z:gong[2]-.10,rx:swing},()=>{
      for(const x of [-.21,.21])d.tube([x,0,0],[x,-.24,.05],.014,.014,steel,6);
      d.tube([0,-.69,-.04],[0,-.69,.09],.51,.55,brass,24);d.tube([0,-.69,.086],[0,-.69,.125],.47,.42,gold,24);
      d.ball(0,-.69,.14,.19,.19,.071,'#9e6d45',0);
    });
    f.hero(0,p,2.0,{rz:-s.a.face*(s.ward?.12:.03),ry:s.a.face*.30});
    f.hero(1,wand,1.98,{ry:-s.side*.16});
    f.model('shield',shield,s.ward?1.65:1.27,{ry:s.a.face*(s.ward?.88:.48),rz:-s.a.face*.12});
    if(s.phase!=='gong'){
      f.ring([b[0],.045,b[2]],.34,rose,'xz',.029);
      f.model('bomb',b,.94,{rz:s.clock*(s.phase==='caught'?.45:4),ry:s.clock*.8});
    }
    if(s.phase==='caught'){
      const ready=s.aim;
      f.ring(b,.56+.15*Math.sin(s.clock*15),ready?cyan:gold,'xy',.065);
      f.dashes(b,gong,7,ready?cyan:brass,.027);
      f.top(ready?'2P · 지금 ENTER!':'2P · 민트 원으로!',cyan);
    }else if(s.phase==='gong'||s.phase==='return')f.top('반격!  '+(s.n+1)+' / 2',gold);
    else f.top((s.side<0?'왼쪽':'오른쪽')+' 대포 · 방패!  '+Math.min(2,s.n+1)+' / 2',orange);
  };
  render.hunt=f=>{
    const s=f.s,wand=ghostPos(s.b,.06),tip=[wand[0]-.12,1.52,wand[2]+.02];
    for(let k=0;k<3;k++){
      const x=([250,480,710][k]-480)/64;
      f.box([x,.13,-.08],1.82,.26,1.60,iron);
      f.ring([x,.28,-.08],.68,s.phase==='choose'&&Math.abs(s.a.x-[250,480,710][k])<85?orange:brass);
    }
    if(s.phase!=='chase'){
      for(let k=0;k<3;k++){
        const p=f.geo.cupPos(s,k),lit=s.focus===k,empty=s.empty.includes(k),g=ghostPos(p,1.17+.09*Math.sin(s.clock*3.8+k));
        if(empty){g[1]-=.24;g[0]+=.36;}
        f.model('ghost',g,empty?1.10:lit?1.78:1.53,{ry:Math.sin(s.clock*3.1+k)*.24,rz:empty?.74:Math.sin(s.clock*3.8+k)*.07});
        if(lit){
          f.dashes(tip,g,8,cyan,.038);f.ring(g,.83,cyan,'xy',.045);
          if(s.order[k]!==s.key)f.tag(above(g,1.01),'열쇠 없음',steel,0,12);
        }
        if(s.order[k]===s.key&&((s.revealed&&s.phase==='peek')||(lit&&s.phase==='shuffle'))){
          f.model('key',above(g,1.13),.89,{ry:.42+Math.sin(s.clock*2)*.32,rz:-.44});
          f.ring(above(g,1.15),.47,gold,'xy',.03);
        }
      }
      if(s.lens&&s.focus<0)f.ring(tip,.37,cyan,'xy',.030);
      f.top(s.phase==='peek'?(s.revealed?'1P · 열쇠 든 유령을 기억해!':'2P · ENTER 꾹, 유령을 비춰!'):
        s.phase==='shuffle'?'1P · 열쇠 도둑을 따라가!':'1P · A·D로 골라 SPACE',s.phase==='peek'&&!s.revealed?cyan:orange);
    }else{
      const q=f.geo.wisp(s),g=ghostPos(q,1.49+.17*Math.sin(s.elapsed*5));
      f.model('ghost',g,1.32-.45*s.capture,{ry:Math.cos(s.elapsed*3)*.38,rz:Math.sin(s.elapsed*5)*(.17+s.capture*.12)});
      f.model('key',[g[0]+.37,g[1]-.19,g[2]+.16],.51,{rz:.6,ry:s.elapsed});
      f.ring([g[0],.11,g[2]],.72,cyan);
      if(s.lens){
        f.ring(tip,.31+.035*Math.sin(s.clock*17),cyan,'xy',.04);
        if(s.tethered){
          f.line(g,tip,.021,cyan);
          for(let i=0;i<7;i++){
            const q=(s.clock*1.9+i/7)%1,a=q*TAU*1.7+s.clock*4,r=(1-q)*.31+.035;
            f.orb([mix(g[0],tip[0],q)+r*Math.cos(a),mix(g[1],tip[1],q)+r*Math.sin(a),mix(g[2],tip[2],q)],.036+.026*(1-q),i%2?cream:cyan);
          }
        }
      }
      f.top(s.tethered?'2P · 계속 따라가!':'2P · 유령 곁에서 ENTER 꾹!',cyan);
      f.hud.push(c=>meter(c,390,88,180,s.capture,cyan));
    }
    const settle=s.phase==='chase'?clamp(s.elapsed/.43,0,1):0,aside=s.origin<400?1:-1;
    const swordX=(s.a.x-480)/64+aside*2.35*settle;
    f.hero(0,[swordX,.03,2.16+.63*settle],1.91-.38*settle,{ry:.1,rz:aside*.65*settle});
    f.hero(1,wand,1.89,{ry:-.11,pose:s.lens?'channel':'cast',face:s.lens?'action':'idle',action:s.lens?.43:s.b.pop});
  };
  render.brew=f=>{
    const s=f.s,pot=[(s.a.x-480)/66,.73,.86],p=kitchenPos(s.pump),bomb=kitchenPos(s.explosive),m=kitchenPos(s.b);
    const bay=(s.bay-480)/66,ready=Math.abs(s.a.x-s.bay)<61+s.power*10;
    f.box([0,.12,.87],12.05,.24,2.08,wood);
    f.line([-5.96,.26,.87],[5.96,.26,.87],.052,brass);
    f.box([bay,.267,.90],2.08,.07,1.63,brass);f.box([bay,.302,.90],1.81,.04,1.36,'#654748');
    for(const x of [bay-.98,bay+.98])f.line([x,.32,.15],[x,.32,1.63],.033,gold);
    f.model('cauldron',pot,1.88,{rz:.06*s.a.dx});
    const raised=s.a.charge,lid=[pot[0]-.94*raised,pot[1]+.53+.64*raised,pot[2]+.12*raised];
    f.v.ball(lid[0],lid[1],lid[2],.69,.075,.60,steel);
    f.orb(above(lid,.103),.104,brass);
    if(s.lid)f.ring(above(pot,.53),.65,orange,'xz',.051);
    if(s.phase!=='serve'){
      f.model('pumpkin',p,1.14,{rz:.18*Math.sin(s.clock*4),ry:s.clock*.87});
      f.ring(p,.6, s.phase==='drop'?orange:gold,'xy',.035);
      if(s.phase==='carry'){
        f.line([m[0],m[1]+.58,m[2]+.06],p,.052,cyan);
        f.dashes(p,[bay,1.26,.84],6,gold,.024);
      }
    }else{
      const u=clamp(s.elapsed/.35,0,1),soup=[pot[0]+1.18*u,1.22+Math.sin(u*PI)*.75,.94];
      f.v.ball(...soup,.32,.14,.29,cream);f.v.ball(soup[0],soup[1]+.075,soup[2],.27,.065,.24,orange);
    }
    if(s.explosive.y<424){f.model('bomb',bomb,.81,{rz:-s.clock*2.2,ry:.34});}
    if(!ready && s.phase!=='serve')f.tag([bay,.83,1.29],'받는 곳',gold,0,13);
    f.hero(0,[pot[0]-1.04,.27,1.39],1.91,{ry:.29,rz:s.lid?.13:0});
    f.hero(1,[m[0]-.47,Math.max(.07,m[1]-.82),m[2]-.24],1.74,{ry:-.15});
    const overBay=Math.abs(s.b.x-s.bay)<65+s.magic*8;
    f.top(s.phase==='fall'?'2P · 호박 곁에서 ENTER 꾹!':s.phase==='carry'?
      (overBay?'2P · ENTER를 떼서 건네!':'2P · 호박을 금빛 받침 위로!'):s.phase==='drop'?'1P · 받침에서 SPACE로 받아!':'수프 한 그릇!',s.phase==='drop'?orange:s.phase==='serve'?gold:cyan);
    f.hud.push(c=>chip(c,480,477,'수프 '+Math.min(s.n+(s.phase==='serve'?1:0),2)+' / 2',gold,14));
  };
  const bellXs=[[153,280,407],[553,680,807]],noteNames=['도','미','솔'],keyNames=[['A','W','D'],['←','↑','→']];
  function bellAnchor(w,k){
    const x=(bellXs[w][k]-480)/56;
    return [x,3.20+Math.abs(x)*.07,-1.15-.045*x*x];
  }
  render.bells=f=>{
    const s=f.s,caller=(s.first+Math.min(2,s.n))%2,answer=1-caller,pair=s.songs[Math.min(2,s.n)],turn=s.phase==='answer'?answer:caller;
    for(let w=0;w<2;w++){
      const col=w?cyan:orange;
      const first=bellAnchor(w,0),last=bellAnchor(w,2);
      f.line([first[0]-.68,.03,first[2]], [first[0]-.68,first[1]+.05,first[2]],.060,brass);
      f.line([last[0]+.68,.03,last[2]], [last[0]+.68,last[1]+.05,last[2]],.060,brass);
      for(let k=0;k<3;k++){
        const a=bellAnchor(w,k),angle=s.clappers[3*w+k].angle,l=.76;
        const q=[a[0]+Math.sin(angle)*l,a[1]-Math.cos(angle)*l,a[2]+.08*Math.sin(angle)];
        const lit=s.phase==='listen'&&caller===w&&pair[Math.min(1,Math.floor(s.elapsed/.26))]===k||
          s.phase==='call'&&caller===w&&pair.includes(k)||s.phase==='answer'&&s.echo===k;
        if(k>0)f.line(bellAnchor(w,k-1),a,.07,brass);
        if(k===0)f.line([a[0]-.68,a[1],a[2]],a,.07,brass);
        if(k===2)f.line(a,[a[0]+.68,a[1],a[2]],.07,brass);
        f.line(a,q,.037,brass);f.model('bell',q,1.40-.13*k,{rz:angle,ry:w?-.22:.22});
        if(lit)f.ring(q,.77, s.phase==='answer'&&w===caller?gold:col,'xy',.043);
        if(turn===w&&s.choice[w]===k)f.orb([q[0],q[1]+.67,q[2]],.106,cream);
        f.tag(above(q,-.85),keyNames[w][k]+' '+noteNames[k],col,1,14);
      }
      const actor=w?s.b:s.a;
      f.hero(w,[(actor.x-480)/56,.05,1.20],1.97,{rz:(w?-.08:.08)*Math.sin(s.clock*2.7)});
    }
    if(s.phase==='answer'){
      const a=bellAnchor(caller,s.echo),b=bellAnchor(answer,s.echo),point=u=>[mix(a[0],b[0],u),mix(a[1],b[1],u)-.36+Math.sin(u*PI)*.55,mix(a[2],b[2],u)];
      for(let j=0;j<8;j++)f.line(point(j/8),point((j+.55)/8),.025,cyan);
      f.orb(point(clamp(s.elapsed/.52,0,1)),.115,gold);
    }
    const prompt=s.phase==='listen'?'두 음을 들어 봐!':s.phase==='call'?
      (caller+1)+'P · '+noteNames[pair[0]]+' 또는 '+noteNames[pair[1]]+'를 쳐!':(answer+1)+'P · '+noteNames[s.echo]+' 음을 따라 쳐!';
    f.top(prompt,s.phase==='listen'?gold:turn?cyan:orange);
    f.hud.push(c=>{chip(c,480,476,'메아리 '+Math.min(3,s.n)+' / 3',gold,14);});
  };
  render.aegis=f=>{
    const s=f.s,p=floorPos(f.geo.coreAt(s),1.01),a=floorPos(s.a,0),b=floorPos(s.b,0);
    const socket=floorPos(s.socket,.065),col=s.onCore?gold:s.strain||s.stun?rose:s.linked?cyan:steel;
    const floorCore=[p[0],.12,p[2]];
    const grips=f.geo.aegisGrips(s);
    if(!s.onCore&&!grips.ready){
      for(const [j,target] of grips.targets.entries()){
        const actor=j?b:a,goal=floorPos(target,.085),tint=j?cyan:orange;
        f.ring(goal,.36,tint,'xz',.047);
        if(Math.hypot(actor[0]-goal[0],actor[2]-goal[2])>.64)f.dashes(above(actor,.12),goal,6,tint,.024);
      }
    }
    const other=floorPos(s.lastSocket||s.nextSocket,.046);
    f.ring(other,.69,s.stops?cyan:iron,'xz',.057);
    if(s.stops)f.orb(above(other,.15),.16,cyan);
    f.ring(socket,.79,brass,'xz',.11);f.ring(above(socket,.03),.59,gold,'xz',.035);
    for(let j=0;j<4;j++){
      const angle=j*PI/2,dx=Math.cos(angle),dz=Math.sin(angle);
      f.line([socket[0]+dx*.64,.12,socket[2]+dz*.64],[socket[0]+dx*.98,.12,socket[2]+dz*.98],.07,gold);
    }
    if(Math.hypot(socket[0]-p[0],socket[2]-p[2])>.85){
      f.dashes(floorCore,above(socket,.05),7,gold,.032);
      const t=(s.clock*.82)%1;f.orb([mix(p[0],socket[0],t),.17,mix(p[2],socket[2],t)],.085,cream);
    }
    const start=above(a,1.02),end=above(b,1.02);
    if(s.linked){
      if(s.onCore){f.line(start,p,.062,col);f.line(p,end,.062,col);}else f.line(start,end,.050,col);
      for(let k=0;k<3;k++){
        const v=(s.clock*1.15+k/3)%1;f.orb(start.map((n,j)=>mix(n,end[j],v)),.093,cream);
      }
    }else f.dashes(start,end,11,col,.026);
    f.model('gear',p,1.58,{rx:1.18,ry:s.clock*.53,rz:s.clock*.35});
    f.model('crystal',above(p,.36),1.38,{rx:.64,ry:s.clock*1.35});
    for(let i=0;i<3;i++){
      const az=s.clock*1.24+i*TAU/3;
      f.orb([p[0]+.71*Math.cos(az),p[1]+.20+.12*Math.sin(2*az),p[2]+.71*Math.sin(az)],.083,i===0?cyan:gold);
    }
    f.ring([p[0],.05,p[2]],.89,s.onCore?gold:brass);
    for(const o of s.bolts)if(!o.spent){
      const q=floorPos(o,.92);f.model('crystal',q,.36,{rz:.78,ry:Math.atan2(o.vx,o.vy)});
      f.line([q[0]-o.vx/700,q[1],q[2]-o.vy/650],q,.033,rose);
    }
    const pose=window.HellOverhead.heroPose('aegis');
    f.hero(0,a,2.28,{...pose,rz:s.linked?-.15:0});f.hero(1,b,2.24,{...pose,rz:s.linked?.14:0});
    f.top(s.onCore?(s.seated>0?'이동을 멈추고 줄은 유지!':s.stops?'마지막 홈으로!':'첫 번째 홈으로!'):s.stun?'충격! 잠시 뒤 줄 잡기':grips.ready?'핵을 사이에 두고 둘 다 꾹!':'각자 자기 색 매듭으로!',s.onCore?gold:cream);
    f.hud.push(c=>meter(c,367,478,226,s.energy,gold));
  };
  function effects(f){
    const s=f.s;
    for(const ray of s.traces){
      const a=eventPos(f.id,ray.a,s,f.geo);
      const b=eventPos(f.id,ray.b,s,f.geo);
      f.line(a,b,.025+.048*ray.life/.18,ray.col);
    }
    for(const e of s.impacts.slice(-3)){
      const p=eventPos(f.id,e.p,s,f.geo),t=e.age;
      const pieces=Math.min(7,Math.max(3,Math.floor(e.count*.55)));
      for(let j=0;j<pieces;j++){
        const a=e.phase+TAU*j/pieces,v=2.2+(j%3)*.55,up=2.9+(j%2)*1.45;
        const particle=[p[0]+Math.cos(a)*v*t,p[1]+t*up-7*t*t,p[2]+Math.sin(a)*v*t];
        f.orb(particle,.071*Math.max(.18,1-t/.57),j%3?e.col:cream);
      }
      if(e.text&&t>.05&&t<.53)f.tag(above(p,.73+t*.53),e.text,e.col,-5,15);
    }
  }
  function reaction(f){
    const {s,id}=f,win=s.result==='win',t=s.resultAge,pose=win?'win':'lose',beat=clamp(t/1.1,0,1);
    const camera={eye:[Math.sin(t*1.8)*.3,2.03+.22*Math.sin(t*1.6),7.65-.64*beat],target:[0,1.32,0],fov:36};
    f.v.begin(themes[id],camera,s.clock);
    const hop=(shift,h)=>{
      const u=clamp((t-shift)/.64,0,1);
      return 4*h*u*(1-u);
    };
    for(let w=0;w<2;w++){
      const side=w?1:-1,x=side*(1.22+.26*Math.exp(-t*5));
      const lift=win?hop(w?.2:.035,w?.24:.38):0;
      const roll=win?side*(.16+.13*Math.sin(t*6.6+w)):side*(.17+.22*(1-Math.exp(-t*4)));
      const wobble=win?.11*Math.sin(t*5+w):.1*Math.sin(t*12+w)*Math.exp(-t*2);
      f.v.hero(w?'wand':'sword',{x,y:.04+lift,z:w?-.09:.12,size:2.17,rx:win?-.09:.19,ry:wobble,rz:roll,
        face:pose,action:win?.33:.15,pose:w?'cast':'slash',time:s.clock,held:false});
      f.ring([x,.053,w?-.09:.12],.62,w?cyan:orange,'xz',.033);
    }
    const trophy=[0,win?1.05+.64*Math.sin(PI*clamp(t/.9,0,1)):.39,-.85];
    f.model(resultProps[id],trophy,win?.75:.54,{ry:t*(win?2.8:.4),rz:win?.1:-.52});
    if(win){
      for(let k=0;k<11;k++){
        const u=(t*.58+k*.113)%1,a=k*2.39;
        f.orb([Math.cos(a)*(.75+u*1.85),.44+u*2.18,Math.sin(a)*.73-.65],.035+.035*(1-u),k%2?gold:cyan);
      }
    }else{
      for(let k=0;k<5;k++){
        const u=(t*.59+k*.21)%1;f.orb([Math.sin(k*2.7)*1.34,.61+u*1.02,-.71],.027+.036*(1-u),steel);
      }
    }
  }
  function draw(ctx,id,s,geo,options){
    return window.Hell3D.withPlayfield(ctx,()=>drawFrame(ctx,id,s,geo,options),{wide:true});
  }
  function drawFrame(ctx,id,s,geo,{showHud=true,team=[],handoff=null}={}){
    if(!s.result&&id==='mirrors')return window.HellOpticsFPS.draw(ctx,s,geo,showHud);
    const {canvas,scene}=window.Hell3D.stage(),frame=new Frame(scene,id,s,geo,team,handoff);
    if(!s.result&&id==='rail')return window.HellRailSide.draw(ctx,s,geo,frame,showHud);
    if(s.result)reaction(frame);
    else{
      const overhead=id==='aegis'||id==='bridge';
      const base=overhead?window.HellOverhead.camera(id,s,geo):cameras[id],amplitude=s.jolt*(id==='forge'?.58:.32);
      let pan=0,rise=0,depth=0;
      if(id==='volley'){pan=(s.ball.x-480)*.001;rise=clamp((270-s.ball.y)*.00075,-.12,.21);}
      if(id==='hunt'&&s.phase==='chase')pan=(geo.wisp(s).x-480)*.00085;
      if(id==='brew')frame.lift=s.clock*1.57;
      const camera={...base,eye:[base.eye[0]+pan*.68+Math.sin(s.clock*73)*amplitude,base.eye[1]+rise+Math.cos(s.clock*61)*amplitude,base.eye[2]+depth],
        target:[base.target[0]+pan,base.target[1]+rise*.72,base.target[2]+depth*.55]};
      camera.eye[1]+=frame.lift;camera.target[1]+=frame.lift;
      scene.begin(id==='brew'?'kitchen-lift':themes[id],camera,s.clock);
      if(overhead)window.HellOverhead.scenery(scene,id,s,geo);
      if(id==='brew'){
        scene.ink.group({y:frame.lift},()=>{window.HellLift3D.carriage(scene,s);render.brew(frame);effects(frame);});
      }else{render[id](frame);effects(frame);}
    }
    scene.end();
    ctx.save();window.Hell3D.present(ctx,canvas);if(showHud)frame.overlay(ctx);ctx.restore();
  }
  function register(config,helpers){
    const id=config.id;
    themes[id]=config.theme;cameras[id]=config.camera;poses[id]=config.poses;resultProps[id]=config.trophy;
    render[id]=frame=>config.draw(frame,helpers);
  }
  window.HellMiniStage=Object.freeze({draw,register});
})();
