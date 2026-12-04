/* Five cabinet challenges built from moving mechanisms. Scene coordinates use +Z toward the audience. */
(() => {
  'use strict';
  const PI=Math.PI, TAU=2*PI, amber='#ffab6b', mint='#8de3d0', gold='#e9bb71', cream='#fff0ca', rose='#e77880';
  const brass='#af8457', dark='#353344', steel='#83959c', timber='#755045', jade='#467b75', plum='#613c55';
  const gl=(color,emissive=.46)=>({color,emissive});
  const clip=(a,l=0,h=1)=>Math.max(l,Math.min(h,a)),mix=(a,b,k)=>a+(b-a)*k,curve=t=>{t=clip(t);return t*t*(3-2*t);};
  const randomIndex=(h,n)=>Math.floor(h.rand(0,n)), either=h=>h.rand(0,1)<.5?-1:1;
  const axis=(i,vertical=false)=>Math.sign(vertical?i.y||0:i.x||0);
  const choose=(i,prior)=>i.y<-.45?1:i.x<-.45?0:i.x>.45?2:prior;
  const arrows=['←','↑','→'];
  function players(s,h){
    s.a=h.actor(210,329);s.b=h.actor(745,319);s.b.face=-1;
    s.n=0;s.age=0;s.sting=0;s.message='';
  }
  function cue(s,text,h,n=1){s.message=text;s.sting=.43;h.note(n);}
  function clock(s,dt){s.age+=dt;s.sting=Math.max(0,s.sting-dt);}
  function caption(f,text,color){f.top(f.s.sting>0?f.s.message:text,f.s.sting>0?cream:color);}
  function lineStrip(f,points,r,c){for(let j=1;j<points.length;j++)f.line(points[j-1],points[j],r,c);}
  function glowRing(f,p,r,col){f.ring(p,r,col,'xz',.045);}
  function crossbar(f,p,w,h,d,c,angle=0){f.v.box(...p,w,h,d,c,0,0,angle);}
  function peg(f,p,r,far,c){f.v.ink.tube([p[0],p[1],p[2]-far],[p[0],p[1],p[2]+far],r,r,c,12);}
  function badge(f,x,y,z,r,col,shape){
    const count=shape===0?8:shape===1?4:5,pts=[];
    for(let k=0;k<=count;k++){
      const a=PI/2+TAU*k/count;pts.push([x+Math.cos(a)*r,y+Math.sin(a)*r,z]);
    }
    lineStrip(f,pts,r*.12,col);
    if(shape===0)f.orb([x,y,z],r*.27,col);
    if(shape===1)f.line([x-r*.66,y,z],[x+r*.66,y,z],r*.10,col);
    if(shape===2)lineStrip(f,[[x-r*.49,y-r*.38,z],[x,y+r*.47,z],[x+r*.49,y-r*.38,z]],r*.09,col);
  }

  function tramX(side,u){return side*2.48*curve((u-.17)/.41);}
  const tramCanBrake=s=>s.switch===s.want&&s.rail===s.want&&s.u>=.68-s.power*.017&&s.u<=1.04+s.power*.015;
  function tramStart(s){s.signalWait=0;s.u=0;s.phase='ride';s.lever=0;s.switch=0;s.rail=0;s.age=0;s.board=0;s.brake=0;s.canBrake=false;}
  const tram={
    id:'tram',name:'유령 정류장',layout:'track',view:'분기장 조감',verb:'유령을 태워!',
    sword:'광차가 금빛 정차선에 닿을 때 스페이스로 제동',wand:'유령 쪽 ←·→로 분기기를 틀고 ENTER로 고정',duration:9,
    theme:'rail',camera:{eye:[6.65,7.80,11.15],target:[.20,.95,-.05],fov:38},poses:['guard','cast'],trophy:'ghost',
    init(s,h){players(s,h);s.want=either(h);tramStart(s);},
    tick(s,i,dt,h){
      clock(s,dt);s.brake=Math.max(0,s.brake-dt);
      if(s.phase==='boarding'){
        s.board=clip(s.age/.52);
        if(s.board===1){s.n++;if(s.n===2)return 'win';s.want=-s.want;tramStart(s);}
        return;
      }
      if(axis(i.p2)&&s.u<.54){s.lever=axis(i.p2);if(s.switch!==s.lever)s.switch=0;}
      if(i.p2.action&&s.u<.54&&s.lever){s.switch=s.lever;cue(s,'분기 고정!',h,2);}
      if(s.u<.54&&s.switch)s.rail=s.switch;
      if(s.u>=.43&&s.u<.54&&s.switch!==s.want&&s.signalWait<.85)s.signalWait+=dt;
      else s.u+=dt*(s.brake?.28:.43);
      const lined=s.switch===s.want&&s.rail===s.want;
      if(i.p1.action){
        if(tramCanBrake(s)){
          s.phase='boarding';s.stop=s.u;s.age=0;s.board=0;cue(s,'승차!',h);return;
        }
        s.brake=.22;cue(s,!lined?'유령 쪽 선로로!':s.u<.68?'정차선까지!':'정차선을 지났어!',h,0);
      }
      s.canBrake=tramCanBrake(s);
      if(s.u>1.12||!lined&&s.u>.79){tramStart(s);cue(s,'다음 광차!',h,0);}
    },
    settled:s=>s.phase==='boarding'&&s.n===1,
    progress:s=>(s.n+(s.phase==='boarding'?.76:s.switch===s.want?.32:0))/2,
    draw(f){
      const s=f.s,d=f.v.ink,zAt=u=>mix(-5.05,2.9,u),trainU=s.phase==='boarding'?mix(s.stop,.87,curve(s.board)):s.u;
      // Three physical rail pairs meet at the blades of the switch.
      for(const side of [-1,1]){
        for(let j=2;j<16;j++){
          const a=(j-1)/14,b=j/14;
          for(const edge of [-.39,.39])f.line([tramX(side,a)+edge,.135,zAt(a)],[tramX(side,b)+edge,.135,zAt(b)],.071,steel);
          const x=tramX(side,b),z=zAt(b);
          if(side===1||j>4)f.box([x,.052,z],1.19,.10,.16,timber);
        }
        const px=side*3.7;
        f.box([px,.21,1.89],1.72,.40,2.83,timber);f.box([px,.44,1.89],1.83,.12,2.91,brass);
        const live=side===s.want;
        f.box([px,.30,1.89],1.76,.07,2.86,jade);
        for(let j=0;j<6;j++)f.box([px,.511,.62+j*.49],1.76,.021,.026,'#775e4d');
        const bx=px+side*.61;
        for(const zz of [1.73,2.62]){f.box([bx,.69,zz],.29,.36,.10,dark);f.line([bx+side*.10,.54,zz],[bx+side*.10,1.18,zz],.033,brass);}
        f.box([bx,.88,2.17],.34,.08,1.12,timber);f.box([bx+side*.13,1.08,2.17],.061,.16,1.12,timber);
        f.line([px+.59*side,.46,1.28],[px+.59*side,2.11,1.28],.066,dark);
        f.box([px+.59*side,2.10,1.28],.62,.48,.10,live?gold:jade);
        f.ring([px+.59*side,2.10,1.34],.13,live?dark:cream,'xy',.026);
        for(let j=0;j<4;j++)f.box([side*2.48,.17,zAt(.67+j*.09)],1.00,.042,.074,live?gl(gold):brass);
      }
      const flip=s.lever||0;
      for(const j of [-1,1])f.line([j*.4,.22,zAt(.24)],[j*.4+flip*.67,.22,zAt(.44)],.068,s.switch?mint:gold);
      const tx=tramX(s.rail,trainU),tz=zAt(trainU);
      f.box([tx,.36,tz],1.38,.30,1.85,dark);f.box([tx,.60,tz],1.45,.42,1.59,'#ab604a');
      for(const edge of [-1,1]){
        f.box([tx+edge*.68,.84,tz],.113,.20,1.66,brass);
        f.box([tx+edge*.68,.86,tz-.02],.12,.089,1.63,cream);
        for(const dz of [-.51,.18,.53])f.box([tx+edge*.728,.58,tz+dz],.04,.30,.057,timber);
        f.line([tx+edge*.58,.80,tz+.59],[tx+edge*.58,1.05,tz+.59],.048,brass);
        for(const dz of [-.58,.58]){const px=tx+edge*.62;
          d.tube([px-.08,.30,tz+dz],[px+.08,.30,tz+dz],.23,.23,steel,10);}
      }
      f.line([tx-.59,1.05,tz+.59],[tx+.59,1.05,tz+.59],.047,brass);
      peg(f,[tx,.61,tz+.81],.185,.075,dark);peg(f,[tx,.61,tz+.888],.123,.029,gl(cream));
      f.box([tx,.9,tz-.60],1.31,.14,.12,brass);f.hero(0,[tx,.80,tz-.18],1.82,{rz:-s.brake*.70});
      const jump=curve(s.board),gx=mix(s.want*3.7,tx+.33,jump),gz=mix(2.17,tz+.12,jump);
      f.model('ghost',[gx,1.31+.14*Math.sin(s.clock*4)+jump*.39+1.18*Math.sin(PI*jump),gz],1.31,{rz:s.want*.12});
      const box=[4.36,.51,-2.81];f.box(box,1.55,.98,1.71,jade);f.hero(1,[4.38,1.07,-2.90],1.83,{rz:-flip*.1});
      f.line([3.77,.95,-2.21],[3.77+flip*.34,1.66,-2.16],.088,brass);f.orb([3.77+flip*.34,1.66,-2.16],.13,mint);
      if(s.switch!==s.want)f.tag([s.want*3.70,2.36,2.12],s.want<0?'← 유령':'유령 →',gold,-5,15);
      const ready=tramCanBrake(s)&&s.phase==='ride';
      caption(f,s.phase==='boarding'?'승차 중':ready?'1P · 지금 제동!':s.u>1.04?'다음 광차를 기다려!':s.switch===s.want?'금빛 정차선까지!':s.u>=.54?'다음 광차에서 분기 변경':'2P · 유령 쪽 분기 고정!',ready?amber:mint);
    }
  };

  const threadNames=['해','달','별'],threadCols=[gold,mint,rose];
  const loom={
    id:'loom',name:'도깨비 베틀',view:'직조기 정면',layout:'weave',verb:'무늬를 짜!',
    sword:'W·S로 지시한 틈을 열고 북이 지나갈 때까지 스페이스 유지',wand:'←·↑·→로 해·달·별 실을 고르고 ENTER를 눌러 북 보내기',duration:9,
    theme:'tower',camera:{eye:[.75,3.35,11.6],target:[0,1.54,.1],fov:36},poses:['charge','cast'],trophy:'gear',
    init(s,h){players(s,h);const first=randomIndex(h,3);s.pattern=[first,(first+1+randomIndex(h,2))%3];s.pattern.push(3-s.pattern[0]-s.pattern[1]);
      s.first=either(h);s.open=0;s.spool=1;s.phase='shed';s.shuttle=0;s.woven=[];s.tension=0;},
    tick(s,i,dt,h){
      clock(s,dt);s.spool=choose(i.p2,s.spool);
      const target=s.first*(s.n%2?-1:1),grip=i.p1.held||i.p1.action;
      if(i.p1.y)s.position=axis(i.p1,true);
      s.open=mix(s.open,grip?(s.position||0):0,clip(dt*12));
      s.tension=grip&&target*s.open>.64;
      if(s.phase==='shed'&&i.p2.action){
        if(!s.tension){cue(s,'틈을 먼저 열어!',h,0);return;}
        if(s.spool!==s.pattern[s.n]){cue(s,threadNames[s.pattern[s.n]]+' 실!',h,0);return;}
        s.phase='pass';s.age=0;s.shuttle=0;h.note(2);
      }
      if(s.phase==='pass'){
        s.shuttle=clip(s.age/.59);
        if(s.shuttle<.60&&!s.tension){s.phase='shed';s.shuttle=0;cue(s,'틈을 유지해!',h,0);}
        else if(s.shuttle>=1){s.woven.push(s.pattern[s.n]);s.n++;cue(s,'한 줄!',h);s.phase='shed';s.shuttle=0;if(s.n===3)return 'win';}
      }
    },
    settled:s=>s.n===2&&s.phase==='pass'&&s.shuttle>=.60,
    progress:s=>(s.n+(s.phase==='pass'?s.shuttle*.85:0))/3,
    draw(f){
      const s=f.s,d=f.v.ink,w=2.62,desired=s.first*(s.n%2?-1:1);
      f.box([0,.28,.01],6.05,.55,1.84,timber);
      for(const side of [-1,1]){
        f.box([side*w,1.81,-.12],.28,3.01,.44,timber);
        crossbar(f,[side*2.27,2.83,-.12],.17,1.03,.23,brass,-side*.69);
        f.box([side*w,.65,.13],.35,.24,.14,brass);peg(f,[side*w,3.24,.153],.101,.035,cream);
        f.box([side*w,1.67,.13],.37,.48,.09,jade);peg(f,[side*w,1.68,.18],.079,.040,gold);
      }
      f.box([0,3.32,-.12],5.7,.23,.48,timber);
      d.tube([-w,.76,.40],[w,.76,.40],.21,.21,brass,12);
      for(let j=0;j<21;j++){
        const x=(j-10)*.215,raise=(j%2?1:-1)*s.open*.33;
        lineStrip(f,[[x,3.18,-.10],[x,2.15+raise,.13+raise*.58],[x,1.04,.51]],.021,j%2?'#e9c79e':'#c4a98c');
      }
      for(const side of [-1,1]){const y=2.16+side*s.open*.35;f.box([0,y,.14+side*.14],4.75,.077,.077,side<0?brass:steel);}
      for(let j=0;j<s.woven.length;j++){
        const y=.94+j*.17;f.box([0,y,.54],4.36,.164,.095,threadCols[s.woven[j]]);
        for(let k=-3;k<=3;k++)crossbar(f,[k*.55,y,.60],.10,.17,.035,cream,k%2?.55:-.55);
      }
      const from=s.n%2?-2.53:2.53,to=-from,k=s.phase==='pass'?s.shuttle:0,x=mix(from,to,curve(k));
      const y=2.14+(s.phase==='pass'?Math.sin(PI*k)*.11:0);
      if(k>.02)f.line([from,y,.52],[x,y,.52],.042,threadCols[s.pattern[s.n]]);
      d.ball(x,y,.43,.48,.112,.146,timber,1);d.ball(x,y+.068,.45,.18,.08,.11,threadCols[s.spool],0);
      for(let j=0;j<3;j++){
        const px=1.44+j*.80,col=threadCols[j];
        peg(f,[px,.35,1.09],.18,.13,col);peg(f,[px,.35,1.24],.208,.022,brass);
        peg(f,[px,.35,1.275],.161,.020,col);badge(f,px,.37,1.30,.105,cream,j);
        if(s.spool===j)f.ring([px,.35,1.26],.23,mint,'xy',.024);
      }
      f.hero(0,[-3.40,.04,.95],1.98,{rz:-s.open*.28});f.hero(1,[3.63,.06,.62],1.98,{rz:-.12});
      const pick=s.pattern[s.n];f.tag([.02,3.41,.12],(desired<0?'↑ 위':'↓ 아래')+'  ·  '+threadNames[pick]+' 실 '+arrows[pick],threadCols[pick],-8,15);
      caption(f,s.phase==='pass'?'1P · 북이 지날 때까지 유지!':s.tension?'2P · '+threadNames[pick]+' 실 보내!':'1P · '+(desired<0?'위':'아래')+' 틈을 열어!',s.tension?mint:amber);
    }
  };

  function seamStart(s,h){
    const last=s.slice??1;s.slice=(last+1+randomIndex(h,2))%3;
    s.node=randomIndex(h,3);s.phase='survey';s.age=0;s.cut=0;s.lit=false;s.onSeam=false;
  }
  const drill={
    id:'drill',name:'심층 채굴기',view:'갱도 투시',layout:'bore',verb:'광맥을 뚫어!',
    sword:'A·D로 드릴을 빛난 균열에 맞추고 스페이스 유지',wand:'←·↑·→로 표시된 단면을 돌려 맞추고 ENTER 유지',duration:9,
    theme:'crypt',camera:{eye:[5.19,4.22,10.43],target:[0,1.31,-1.68],fov:39},poses:['charge','channel'],trophy:'boulder',
    init(s,h){players(s,h);s.rig=0;s.dial=1;s.rot=1;s.depth=0;seamStart(s,h);},
    tick(s,i,dt,h){
      clock(s,dt);
      if(s.phase==='break'){
        if(s.age>=.50){s.n++;if(s.n===2)return 'win';seamStart(s,h);}
        return;
      }
      s.dial=choose(i.p2,s.dial);s.rot=mix(s.rot,s.dial,clip(dt*9.5));
      s.lit=!!((i.p2.held||i.p2.action)&&Math.abs(s.rot-s.slice)<.15+s.magic*.015);
      const x=(s.node-1)*1.57,saw=!!(i.p1.held||i.p1.action);
      const rate=s.lit&&Math.abs(x-s.rig)<.78?1.30:3.75;
      s.rig=clip(s.rig+axis(i.p1)*dt*rate*(s.speed/373),-1.97,1.97);
      s.onSeam=s.lit&&Math.abs(x-s.rig)<=.48+s.power*.055;
      s.contact=s.onSeam&&saw;
      s.depth=mix(s.depth,s.contact?.78:saw?.33:0,clip(dt*11));
      s.cut=clip(s.cut+dt*(s.contact?1.72:-.26));
      if(s.cut>=1){s.phase='break';s.age=0;cue(s,'관통!',h);s.contact=false;}
    },
    settled:s=>s.n===1&&s.phase==='break',
    progress:s=>(s.n+(s.phase==='break'?.96:s.cut*.88))/2,
    draw(f){
      const s=f.s,d=f.v.ink,collapse=s.phase==='break'?curve(s.age/.5):0;
      const z=-1.81-.61*s.n-.61*collapse,rot=(s.slice-s.rot)*.93;
      const arch=[[-3.61,0],[-3.68,2.01],[-2.87,3.15],[-1.62,3.72],[0,3.90],[1.67,3.64],[2.90,3.02],[3.69,1.94],[3.68,0]];
      for(let j=0;j<4;j++){
        const near=-1.02-2.12*j,far=near-2.14;
        for(let k=0;k<arch.length-1;k++){
          const [x,y]=arch[k],[xx,yy]=arch[k+1],r=.09*Math.cos((j+1)*(k+2));
          d.mesh([[x,y,near],[xx,yy,near],[xx,yy+r,far],[x,y+r,far]],[[0,1,2,3]],['#4c4a59','#403f50','#555062'][(j+k)%3],false);
        }
      }
      f.box([0,1.75,-9.56],7.30,3.7,.25,'#282b3c');
      for(let j=0;j<4;j++){
        const tz=-1.05-j*2.1;
        for(const side of [-1,1]){
          f.box([side*3.26,1.42,tz],.27,2.84,.29,timber);
          crossbar(f,[side*2.90,2.78,tz],.24,1.16,.25,timber,side*-.69);
        }
        f.box([0,3.17,tz],5.36,.25,.29,brass);
      }
      for(let j=0;j<3;j++){
        const x=(j-1)*1.57,crumbling=j===s.node&&collapse>0;
        const center=[x,.98-(crumbling?1.2*collapse:0),z-.39];
        f.model('boulder',center,[1.99,2.15,1.44],{ry:rot*.45+j*.92,rz:(j-1)*.09+collapse*.2});
        const glow=!!(s.lit&&j===s.node)||crumbling;
        const sx=x+.39*Math.sin(rot),sz=z+.32+.17*Math.cos(rot);
        if(glow){
          lineStrip(f,[[sx-.33,1.35,sz],[sx-.10,1.18,sz+.05],[sx+.03,1.34,sz+.02],[sx+.26,.94,sz+.06],[sx+.36,1.01,sz]],.057,mint);
          f.ring([sx,1.18,sz],.48+.09*s.cut,gl(mint),'xy',.038);
        }
      }
      f.box([0,.19,1.17],4.99,.38,1.17,dark);
      for(const zz of [.74,1.58])d.tube([-2.40,.36,zz],[2.40,.36,zz],.074,.074,steel,8);
      const tipZ=z+.33+(1-s.depth)*1.30,bodyZ=tipZ+1.18;
      for(const dx of [-.28,.28]){
        d.tube([s.rig+dx,.60,1.44],[s.rig+dx,.76,bodyZ-.15],.074,.057,brass,8);
        f.box([s.rig+dx,.77,bodyZ+.08],.10,.24,.65,dark);
      }
      f.box([s.rig,.57,1.15],.92,.37,1.21,timber);f.box([s.rig,.94,bodyZ+.11],.69,.69,.78,jade);
      f.box([s.rig,1.24,bodyZ+.14],.75,.09,.80,brass);
      for(const sx of [-1,1])d.tube([s.rig+sx*.345,.99,bodyZ+.15],[s.rig+sx*.411,.99,bodyZ+.15],.177,.164,steel,10);
      d.tube([s.rig,1.11,bodyZ+.28],[s.rig,1.11,tipZ+.30],.29,.25,steel,12);
      d.tube([s.rig,1.11,tipZ+.67],[s.rig,1.11,tipZ],.28,.017,brass,13);
      const helix=[];for(let k=0;k<=22;k++){const t=k/22,a=t*TAU*2.4+s.clock*(s.a.held?18:2),r=.025+t*.26;
        helix.push([s.rig+Math.cos(a)*r,1.11+Math.sin(a)*r,tipZ+t*.67]);}
      lineStrip(f,helix,.033,cream);
      const map=[3.70,1.50,.12];f.box([map[0],.66,map[2]-.30],1.14,1.30,.77,timber);
      d.group({x:map[0],y:map[1],z:map[2],ry:(1-s.rot)*.89},()=>{
        for(let j=0;j<3;j++){const a=(j-1)*.89,x=.68*Math.sin(a),zz=.68*Math.cos(a);
          d.group({x,y:0,z:zz,ry:a},()=>{d.box(0,0,0,.55,.76,.08,j===s.slice?jade:plum);
            d.line([[-.15,-.10,.05],[-.03,.15,.05],[.13,-.02,.05]],.041,j===s.slice?mint:brass,5);});}
      });
      f.hero(0,[s.rig-.57,.37,bodyZ+.65],1.82,{rz:-.16-s.depth*.12});f.hero(1,[4.55,.03,.34],1.79,{ry:-.22});
      if(s.phase!=='break'&&s.lit){
        const railX=(s.node-1)*1.57;
        f.dashes([railX,.48,bodyZ+.43],[railX,.48,z+.54],6,s.onSeam?gold:amber,.025);
        f.tag([railX,2.0,z+.49],s.onSeam?'SPACE 꾹':'균열',s.onSeam?gold:amber,-5,14);
      }
      f.tag([3.70,2.23,.12],'단면 '+['← 왼쪽','↑ 정면','→ 오른쪽'][s.slice],mint,-8,14);
      if(s.contact)for(let j=0;j<7;j++){
        const k=(s.clock*2.9+j*.17)%1,a=j*2.39;
        f.orb([s.rig+Math.cos(a)*k*.65,1.10+Math.sin(a)*k*.45+k*.31,tipZ+.06+k*.42],.046,gold);
      }
      caption(f,s.lit?'1P · 균열에 드릴을 대고 유지!':'2P · 단면을 돌려서 비춰!',s.lit?amber:mint);
    }
  };

  const puppetParts=[
    [
      [[-.31,-.28],[-.27,-.02],[-.09,.13],[.11,.12],[.29,-.03],[.26,-.29]],
      [[-.18,.05],[-.22,.27],[-.13,.36],[.08,.34],[.19,.18],[.11,.04]],
      [[-.16,.27],[-.28,.56],[-.25,.70],[-.15,.66],[-.06,.32]],
      [[-.035,.31],[.039,.64],[.14,.72],[.17,.65],[.078,.29]],
      [[.19,-.15],[.30,-.02],[.41,-.07],[.41,-.18],[.28,-.25]]
    ],
    [
      [[-.13,-.22],[-.16,.12],[-.08,.20],[.08,.20],[.16,.12],[.13,-.22],[0,-.35]],
      [[-.12,.11],[-.35,.31],[-.62,.36],[-.50,.01],[-.33,.08],[-.23,-.12],[-.08,-.09]],
      [[.12,.11],[.35,.31],[.62,.36],[.50,.01],[.33,.08],[.23,-.12],[.08,-.09]],
      [[-.13,.10],[-.16,.38],[-.04,.25],[.04,.25],[.16,.38],[.13,.10]]
    ]
  ];
  // Concave paper shapes are triangulated once, then used for both puppet and shadow.
  function triangles(poly){
    const turn=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
    const q=poly.map((_,i)=>i),out=[];
    if(poly.reduce((v,p,i)=>v+p[0]*poly[(i+1)%q.length][1]-p[1]*poly[(i+1)%q.length][0],0)<0)q.reverse();
    while(q.length>3){
      let cut=false;for(let i=0;i<q.length;i++){
        const a=q[(i+q.length-1)%q.length],b=q[i],c=q[(i+1)%q.length];
        if(turn(poly[a],poly[b],poly[c])<1e-8)continue;
        if(q.some(j=>j!==a&&j!==b&&j!==c&&turn(poly[a],poly[b],poly[j])>0&&turn(poly[b],poly[c],poly[j])>0&&turn(poly[c],poly[a],poly[j])>0))continue;
        out.push([a,b,c]);q.splice(i,1);cut=true;break;
      }
      if(!cut)break;
    }
    if(q.length===3)out.push(q);return out;
  }
  const paperParts=puppetParts.map(shape=>shape.map(poly=>({poly,faces:triangles(poly)})));
  const screenZ=-2.18,lampX=2.65,lampZ=3.38,propZ=-.025,propY=1.66,ratio=(screenZ-lampZ)/(propZ-lampZ);
  const projected=(v,light)=>light+(v-light)*ratio;
  function stageShadow(s){
    return {x:projected(s.puppet+lampX*(1-1/ratio),lampX),y:projected(propY,s.lamp)};
  }
  function outlineGoal(s){
    s.goal={x:(s.n?-s.sign:s.sign)*1.53,y:1.79+(s.n?-s.high:s.high)*.48};
    s.fit=false;s.onX=false;s.onY=false;s.seal=0;s.phase='pose';s.age=0;
  }
  const lanterns={
    id:'lanterns',name:'달빛 그림자극',view:'인형극 정면',layout:'screen',verb:'그림자를 겹쳐!',
    sword:'A·D로 인형을 옮겨 그림자의 좌우를 맞추고 스페이스 유지',wand:'↑·↓로 그림자의 높이를 맞추고 ENTER 유지',duration:9,
    theme:'stage',camera:{eye:[.86,2.89,10.38],target:[0,1.63,-.42],fov:41},poses:['guard','channel'],trophy:'torch',
    init(s,h){players(s,h);s.puppet=0;s.lamp=1.47;s.sign=either(h);s.high=either(h);s.form=randomIndex(h,2);outlineGoal(s);},
    tick(s,i,dt,h){
      clock(s,dt);
      if(s.phase==='bow'){
        if(s.age>.38){s.n++;if(s.n===2)return 'win';s.form=1-s.form;outlineGoal(s);}
        return;
      }
      const before=stageShadow(s);
      const trimX=Math.abs(before.x-s.goal.x)<.67?.48:1,trimY=Math.abs(before.y-s.goal.y)<.48?.62:1;
      const braceX=s.onX&&(i.p1.held||i.p1.action),braceY=s.onY&&(i.p2.held||i.p2.action);
      if(!braceX)s.puppet=clip(s.puppet+axis(i.p1)*dt*trimX*1.66*(s.speed/373),-1.72,1.72);
      if(!braceY)s.lamp=clip(s.lamp+axis(i.p2,true)*dt*trimY*2.31,.26,2.90);
      const shadow=stageShadow(s);s.onX=Math.abs(shadow.x-s.goal.x)<.32+s.power*.029;
      s.onY=Math.abs(shadow.y-s.goal.y)<.245+s.magic*.025;s.fit=s.onX&&s.onY;
      s.seal=clip(s.seal+dt*(s.fit&&(i.p1.held||i.p1.action)&&(i.p2.held||i.p2.action)?3.7:-5.9));
      if(s.seal===1){s.phase='bow';s.age=0;cue(s,'그림자 완성!',h,2);}
    },
    settled:s=>s.n===1&&s.phase==='bow',
    progress:s=>(s.n+(s.phase==='bow'?.95:s.seal*.75))/2,
    draw(f){
      const s=f.s,d=f.v.ink,shadow=stageShadow(s),parts=paperParts[s.form],px=s.puppet+lampX*(1-1/ratio);
      f.box([0,1.90,screenZ-.16],6.72,3.58,.25,'#d6bd89');
      for(const side of [-1,1]){
        f.box([side*3.40,1.86,screenZ-.04],.19,3.89,.37,timber);
        for(let j=0;j<4;j++){
          d.ball(side*(3.13-j*.22),3.53+j*.044,screenZ+.15,.28,.29-j*.033,.21,j%2?plum:'#8c485a',1);
        }
      }
      f.box([0,.11,screenZ+.01],6.92,.21,.47,brass);f.box([0,3.76,screenZ+.01],6.99,.21,.47,brass);
      f.box([.35,.23,propZ+.13],5.41,.40,.58,timber);f.line([-2.35,.45,propZ],[3.05,.45,propZ],.052,brass);
      f.line([px,.45,propZ],[px,propY-.11,propZ],.036,brass);f.box([px,.44,propZ],.29,.18,.31,jade);
      peg(f,[-2.32,.23,.49],.21,.073,brass);
      for(const {poly,faces} of parts){
        const object=poly.map(([x,y])=>[px+x,propY+y,propZ]);
        const actual=poly.map(([x,y])=>[shadow.x+x*ratio,shadow.y+y*ratio,screenZ+.025]);
        const outline=poly.map(([x,y])=>[s.goal.x+x*ratio,s.goal.y+y*ratio,screenZ+.061]);
        d.mesh(actual,faces,s.fit?'#395a54':'#64515d',false);
        lineStrip(f,[...outline,outline[0]],.026,s.fit?mint:'#367768');
        const front=object.map(([x,y,z])=>[x,y,z+.045]),n=object.length;
        d.mesh(front,faces,s.form===0?'#906043':'#4a4d70',false);
        d.mesh([...object,...front],object.map((_,j)=>[j,(j+1)%n,(j+1)%n+n,j+n]),brass,false);
      }
      const lamp=[lampX,s.lamp,lampZ];f.box([lampX,.13,lampZ],.83,.25,.71,dark);
      f.box([lampX,.27,lampZ],.65,.09,.52,brass);f.line([lampX,.24,lampZ],[lampX,2.99,lampZ],.049,brass);
      const toward=[px-lampX,propY-s.lamp,propZ-lampZ],len=Math.hypot(...toward),along=distance=>lamp.map((q,i)=>q+toward[i]/len*distance);
      d.tube(along(-.22),along(.13),.183,.207,jade,12);d.tube(along(.11),along(.32),.205,.263,brass,12);
      d.tube(along(.312),along(.333),.218,.20,gl(cream,.90),12);f.orb(along(-.23),.091,brass);
      for(const edge of [-1,1]){
        const a=[px+edge*.27,propY,propZ],b=[shadow.x+edge*.27*ratio,shadow.y,screenZ+.10];
        f.dashes(along(.34),a,6,'#d3bb8a',.016);f.dashes(a,b,5,'#ccaf81',.014);
      }
      f.hero(0,[-2.97,.03,.31],1.81,{ry:.27,rz:s.puppet*.09});f.hero(1,[3.85,.02,1.94],1.76,{ry:-.21,rz:(s.lamp-1.5)*.15});
      caption(f,s.fit?'함께 고정!  SPACE + ENTER':s.onX?'2P · 그림자 높이 맞춰!':s.onY?'1P · 그림자 좌우 맞춰!':'인형은 좌우 · 빛은 위아래',s.fit?gold:mint);
    }
  };

  const pathX=slot=>(slot-1)*1.92;
  const pathZ=row=>2.48-row*1.56;
  const beatAt=s=>(s.clock/.78)%1;
  const onBeat=(s,beat)=>beat<=.44+s.power*.025||beat>=.82-s.magic*.012;
  const resonant={
    id:'resonance',name:'발구름 건반',view:'징검다리 조감',layout:'rhythm',verb:'박자에 건너!',
    sword:'A·D로 깃발을 겨눈 뒤 금빛 박자에 스페이스 점프',wand:'←·↑·→로 다음 빛난 건반을 골라 ENTER를 눌러 깃발 꽂기',duration:10,
    theme:'rift',camera:{eye:[3.95,7.95,10.32],target:[0,.39,-.42],fov:36},poses:['hammer','cast'],trophy:'bell',
    init(s,h){
      players(s,h);const first=either(h)<0?0:2;s.path=[first,1,randomIndex(h,2)*2];
      s.from=1;s.cursor=1;s.aim=0;s.flag=-1;s.phase='mark';s.jump=0;s.landed=[];
    },
    tick(s,i,dt,h){
      clock(s,dt);
      if(s.phase==='exit'){s.jump=clip(s.age/.58);if(s.jump>=1)return 'win';return;}
      if(s.phase==='jump'){
        s.jump=clip(s.age/.63);
        if(s.jump>=1){
          s.from=s.path[s.n];s.landed.push(s.from);s.n++;s.jump=0;
          if(s.n===3){s.phase='exit';s.age=0;cue(s,'함께 탈출!',h,2);return;}
          s.flag=-1;s.phase='mark';s.age=0;
        }
        return;
      }
      const safe=s.path[s.n],beat=beatAt(s);
      s.cursor=choose(i.p2,s.cursor);
      const goal=pathX(safe),move=axis(i.p1);
      // The flag is a physical stop along the aim rail. Holding through it does
      // not carry the sword into the neighbouring lane.
      const before=s.aim,step=move*dt*4.55*(s.speed/373);
      s.aim=clip(before+step,-2.1,2.1);
      if(s.flag===safe&&(before-goal)*(s.aim-goal)<=0)s.aim=goal;
      if(i.p2.action&&s.flag!==safe){
        if(s.cursor===safe){s.flag=safe;s.phase='beat';cue(s,'깃발 고정!',h,2);}
        else cue(s,'빛난 건반을 골라!',h,0);
      }
      s.aimed=Math.abs(s.aim-goal)<=.60+s.power*.07;
      s.ready=onBeat(s,beat);
      s.jumpBuffer=Math.max(0,(s.jumpBuffer||0)-dt);
      if(i.p1.action&&s.flag===safe){
        if(s.aimed)s.jumpBuffer=.19;
        else cue(s,'깃발에 링을 맞춰!',h,0);
      }
      if(s.jumpBuffer>0&&s.flag===safe&&s.aimed){
        if(s.ready){
          s.jumpBuffer=0;
          s.phase='jump';s.age=0;s.jump=0;cue(s,'콩!',h,safe);
        }else if(i.p1.action)cue(s,'금빛 박자를 기다려!',h,0);
      }
    },
    settled:s=>s.phase==='exit'||s.phase==='jump'&&s.n===2,
    progress:s=>s.phase==='exit'?.93+.07*s.jump:(s.n+(s.phase==='jump'?.42+s.jump*.53:s.flag>=0?.33:0))*.31,
    draw(f){
      const s=f.s,d=f.v.ink,n=Math.min(2,s.n),exit=s.phase==='exit',safe=s.path[n],z0=pathZ(exit?3:n),z1=pathZ(exit?4:n+1),beat=beatAt(s);
      const rhythm=onBeat(s,beat),throb=.5+.5*Math.cos(TAU*beat);
      f.box([0,.18,-.55],6.61,.34,7.32,'#34304a');f.box([0,.37,-.55],6.53,.07,7.21,'#2b3449');
      for(let j=-2;j<=2;j++)f.box([j*1.28,.418,-.57],.023,.013,7.12,'#4b5365');
      const landing=(z,shade)=>{f.box([0,.51,z],6.09,.26,1.02,dark);f.box([0,.675,z],6.03,.074,1.02,shade);};
      landing(pathZ(0),jade);landing(pathZ(4),brass);
      for(const side of [-1,1]){
        const x=side*3.19;
        f.box([x,.57,-.57],.32,.29,6.74,brass);
        for(let j=0;j<5;j++){
          const z=-2.97+j*1.15,h=.78+.21*((j+2)%3);
          d.tube([x,.65,z],[x,h+.47,z],.154,.154,j%2?brass:steel,10);
          d.tube([x,h+.43,z],[x,h+.54,z],.19,.18,brass,10);
          d.tube([x,h+.536,z],[x,h+.552,z],.126,.118,dark,10);
        }
      }
      for(const x of [-1.35,1.35])f.line([x,.73,pathZ(4)-.22],[x,2.07,pathZ(4)-.22],.066,brass);
      lineStrip(f,[[-1.35,1.88,pathZ(4)-.22],[-.53,1.63,pathZ(4)-.20],[.52,1.63,pathZ(4)-.20],[1.35,1.88,pathZ(4)-.22]],.032,cream);
      for(let j=-2;j<=2;j++){const px=j*.49,y=1.64+Math.abs(j)*.08,z=pathZ(4)-.20;
        d.mesh([[px-.19,y,z],[px+.17,y,z],[px,y-.25,z+.025]],[[0,1,2]],j%2?mint:gold,false);}
      for(let j=0;j<3;j++)for(let c=0;c<3;c++){
        const x=pathX(c),z=pathZ(j+1),done=s.landed[j]===c,active=j===n&&c===safe;
        const stamped=s.phase==='jump'&&active,up=done?1:stamped?curve(s.jump*2.2):0,y=.46+up*.26;
        const material=done?jade:active?(s.flag===safe&&rhythm?gold:'#817765'):dark;
        f.box([x,y,z],1.54,.13+up*.12,.90,up?brass:'#51465d');
        f.box([x,y+.079+up*.056,z],1.44,.041,.82,material);
        const ry=y+.108+up*.055,ring=done?mint:active?gl(gold):'#6d6073';
        for(let k=0;k<c+1;k++){const dx=x+(k-c*.5)*.18;
          f.line([dx-.057,ry,z+.13],[dx+.057,ry,z-.13],.030,ring);}
        if(active){
          const radius=.46+throb*.11;f.ring([x,ry+.007,z],radius,gl(rhythm?gold:brass),'xz',.03);
          if(s.flag===safe){
            f.line([x+.49,ry,z+.28],[x+.49,ry+.79,z+.28],.046,brass);
            d.mesh([[x+.49,ry+.75,z+.29],[x+.92,ry+.59+Math.sin(s.clock*7)*.035,z+.32],[x+.49,ry+.45,z+.29]],[[0,1,2]],mint,false);
          }
        }
      }
      const a=[pathX(s.from),.75,z0],b=[exit?0:pathX(safe),.76,z1],u=s.phase==='jump'||exit?curve(s.jump):0;
      const motion=(k,offset)=>[mix(a[0],b[0],k)+offset,.75+Math.sin(PI*k)*1.14,mix(z0,z1,k)];
      if(s.phase!=='jump'&&!exit){
        f.dashes([a[0],1.04,z0],[s.aim,.67,z1],6,amber,.025);
        glowRing(f,[s.aim,.66,z1],.27,s.flag===safe&&s.aimed?gold:amber);
        if(s.flag<0)f.tag([b[0],.97,b[2]],'2P '+arrows[safe]+' 깃발',mint,-18,14);
      }
      f.hero(1,motion(curve((u-.14)/.86),+.32),1.58,{rz:.10+.18*Math.sin(PI*u)});
      f.hero(0,motion(u,-.32),1.66,{rz:-.12-.33*Math.sin(PI*u)});
      f.model('bell',[-3.20,1.10,-.31],1.10,{rz:.18*Math.sin(TAU*beat)});
      caption(f,exit?'연주 끝!':s.phase==='jump'?'둘이 건너는 중!':s.flag<0?'2P · 빛난 건반에 깃발!':!s.aimed?'1P · A/D로 깃발에 링 맞추기':s.ready?'1P · 지금 점프!':'1P · 금빛 박자까지!',s.flag<0?mint:amber);
    }
  };

  for(const game of [tram,loom,drill,lanterns,resonant])window.HellMinis.register(game);
})();
