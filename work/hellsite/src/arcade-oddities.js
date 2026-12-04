(() => {
  'use strict';
  const PI=Math.PI, TAU=2*PI;
  const brass='#b28554', iron='#434351', ivory='#fff1cc', gold='#ffd57b', mint='#85e8ce';
  const lit=(color,strength=.45)=>({color,emissive:strength});
  const clamp=(v,l=0,h=1)=>Math.max(l,Math.min(h,v));
  const mix=(a,b,t)=>a+(b-a)*t;
  const on=p=>!!(p.held||p.action);
  const side=h=>h.rand(0,1)<.5?-1:1;
  const smooth=(v,target,dt,rate)=>mix(v,target,1-Math.exp(-dt*rate));
  const actors=(s,h)=>{s.a=h.actor(250,335);s.b=h.actor(700,335);};
  const level=(n,a,b)=>Math.abs(a-b)<n;
  function floatTo(y,goal,tol=.045){return level(tol,y,goal)?0:Math.sign(y-goal);}
  function fin(d,vertices,color){d.mesh(vertices,[[0,1,2],[2,1,0]],color);}
  function tooth(d,x,y,z,length,pointUp=false){
    const sign=pointUp?1:-1;
    d.tube([x,y,z],[x,y+sign*length*.63,z+.02],length*.29,length*.13,ivory,8);
    d.tube([x,y+sign*length*.63,z+.02],[x-.018,y+sign*length,z+.055],length*.13,.003,'#f1d9ad',8);
  }
  function feather(d,x,y,z,tilt){
    d.group({x,y,z,rz:tilt},()=>{
      const shaft=[[0,0,0],[.04,.24,.015],[.20,.54,0],[.39,.78,-.035],[.43,.91,-.06]];
      d.line(shaft,.021,ivory);
      for(let j=0;j<7;j++){
        const k=j/7,stem=[.02+.39*k,.15+.67*k,0],width=.15*Math.sin((k+.13)*PI);
        fin(d,[stem,[stem[0]-.07-width,stem[1]+.12,.025],[stem[0]+.036,stem[1]+.09,-.015]],j%2?'#77cabf':'#a2ebdb');
        fin(d,[stem,[stem[0]+.08+width,stem[1]+.09,-.03],[stem[0]+.045,stem[1]+.10,-.015]],j%2?'#88ddd6':'#c0f8e5');
      }
    });
  }
  function dragonHead(f,s){
    const d=f.v.ink, open=s.mouth, cough=s.phase==='sneeze'?Math.sin(PI*clamp(s.age/.53)):0;
    d.group({y:-.15*cough,z:.29*cough,rz:.025*Math.sin(s.clock*3)},()=>{
      // Neck plates, cheek fins, curved horns and an animated jaw compose the silhouette.
      d.ball(0,1.33,-1.62,1.25,1.29,1.20,'#416d66',1);
      d.ball(0,2.02,-.59,1.55,1.01,1.05,'#618d7e',1);
      d.ball(0,2.68,-.91,1.20,.48,.68,'#638b77',1);
      for(const sign of [-1,1]){
        const h0=[sign*.99,2.60,-.8],h1=[sign*1.44,3.08,-.97],h2=[sign*1.72,3.47,-1.28],h3=[sign*1.70,3.74,-1.48];
        d.tube(h0,h1,.28,.205,'#bd956f',9);d.tube(h1,h2,.21,.11,'#ddbf96',9);d.tube(h2,h3,.115,.002,ivory,9);
        for(let k=0;k<3;k++){
          const yy=2.27-k*.34,root=[sign*1.11,yy-.26,-.43],tip=[sign*(2.10-k*.11),yy+.18,-.78-k*.04];
          fin(d,[root,tip,[sign*1.30,yy+.23,-.61]],k%2?'#c0806d':'#aa655d');
          d.tube(root,tip,.087,.012,'#527365',7);
        }
        d.ball(sign*.83,2.24,.03,.45,.29,.29,'#3f6961',1);
        const wide=.046+.095*s.tickle+.16*cough;
        d.ball(sign*.84,2.24,.274,.27,wide,.073,ivory,1);
        d.ball(sign*.84,2.24,.345,.052,wide*.94,.035,'#403747',0);
        d.tube([sign*.55,2.36,.29],[sign*1.13,2.41,.24],.113,.074,'#466a60',8);
      }
      d.group({y:-open*.43-cough*.13},()=>{
        d.ball(0,1.33,.65,1.12,.32,.80,'#b1ac7e',1);
        d.ball(0,1.51,.64,1.00,.15,.70,'#713e4c',1);
        d.ball(.15,1.56,1.05,.41,.09,.28,'#d38377',1);
        for(const sign of [-1,1])for(let j=0;j<2;j++)tooth(d,sign*(.54+j*.30),1.56,1.10-j*.13,.19+.06*j,true);
      });
      d.ball(0,1.87,.65,1.19,.42,.85,'#80a28a',1);
      for(const sign of [-1,1]){
        tooth(d,sign*.79,1.66,1.26,.28);
        const x=sign*.47,noseY=1.99,z=1.445;
        d.ball(x,noseY,z,.222,.165,.072,'#3e6159',1);
        d.ball(x,noseY,z+.057,.146,.106,.045,'#292c39',1);
        if(sign===s.nostril&&s.phase==='breathe'){
          d.ring(x,noseY,z+.111,.181+.029*Math.sin(s.clock*8),.025,lit(gold),'xy',15);
          for(let j=0;j<3;j++){
            const u=(s.clock*.8+j/3)%1;
            d.ball(x+sign*.04,noseY+.035+.43*u,z+.08+.08*u,.038*(1-u)+.012,.044*(1-u)+.012,.027,lit(gold),0);
          }
        }
      }
      for(let k=0;k<3;k++)d.tube([0,2.85+k*.015,-.39-k*.27],[0,3.19+k*.012,-.56-k*.27],.13,.007,'#ae956b',7);
    });
  }
  const sneeze={
    id:'sneeze',name:'콧속의 보물',view:'용의 코앞',layout:'dragon',verb:'재채기를 시켜!',
    sword:'스페이스를 눌러 벌어진 입 받치기',wand:'←→로 빛난 콧구멍을 고르고 ENTER 꾹',duration:8,
    intro:['에… 에… 에취!','검이 입을 받치면 지팡이가 반짝이는 콧구멍을 깃털로 간질인다.'],
    theme:'roost',camera:{eye:[.18,2.81,9.85],target:[0,1.78,.15],fov:33},poses:['guard','cast'],trophy:'key',
    fusion:{family:'bridge',label:'용의 콧김'},variant:s=>s.startSide,
    init(s,h){actors(s,h);s.startSide=s.nostril=side(h);s.quill=0;s.featherX=0;s.tickle=0;s.n=0;s.breath=h.rand(0,.48);s.age=0;s.mouth=0;s.braced=false;s.phase='breathe';},
    tick(s,i,dt,h){
      s.age+=dt;s.breath+=dt;
      if(i.p2.x)s.quill=Math.sign(i.p2.x);
      s.featherX=smooth(s.featherX,s.quill,dt,12);
      if(s.phase==='sneeze'){
        if(s.age>=.55){
          if(s.n===2)return 'win';
          s.nostril*=-1;s.tickle=0;s.age=0;s.breath=0;s.phase='breathe';
        }
        return;
      }
      const opening=.49+.47*Math.sin(s.breath*3.6-.85);
      s.braced=on(i.p1)&&(s.braced||opening>=.50);
      s.mouth=smooth(s.mouth,s.braced?.99:opening,dt,14);
      if(s.braced&&on(i.p2)&&level(.21,s.featherX,s.nostril)){
        s.tickle=clamp(s.tickle+dt*(1.36+s.magic*.08));
        if(s.tickle>=1){s.n++;s.phase='sneeze';s.age=0;s.braced=false;h.note(s.n===2?2:1);}
      }
    },
    progress:s=>(s.n+(s.phase==='breathe'?s.tickle:0))/2,
    settled:s=>s.phase==='sneeze'&&s.n===2,
    hint:s=>(s.nostril<0?'왼쪽':'오른쪽')+' 콧구멍이 반짝인다. 검이 스페이스를 계속 누르면 지팡이가 간질일 시간을 벌 수 있다.',
    cues:s=>s.phase==='sneeze'?['턱에서 손 떼기','재채기!']:['SPACE 꾹 · 입 받치기',(s.nostril<0?'←':'→')+' · 금빛 코에서 ENTER 꾹'],
    tutorial(s){
      const brace=s.phase==='breathe'&&s.age>.28, tickle=brace&&s.braced;
      return {p1:{held:brace,action:brace&&!s.a.held},p2:{x:s.age>.19?s.nostril:0,held:tickle,action:tickle&&!s.b.held}};
    },
    draw(f){
      const s=f.s,d=f.v.ink, blast=s.phase==='sneeze'?clamp(s.age/.55):0;
      d.ball(0,.18,-.45,2.38,.38,1.23,'#504f59',1);
      for(let j=0;j<7;j++){
        const angle=j*TAU/7;d.ball(Math.cos(angle)*2.03,.20,Math.sin(angle)*.94-.7,.39,.21,.30,j%2?'#64616a':'#6d6772',0);
      }
      dragonHead(f,s);
      const qx=s.featherX*.48,wiggle=s.braced&&s.b.held?.12*Math.sin(s.clock*29):0;
      const tip=[qx-.27,1.38+wiggle,1.60];
      feather(d,...tip,-.28+wiggle);
      f.dashes([2.01,1.44,1.22],[tip[0]+.10,tip[1]+.08,tip[2]],7,'#76bcae',.017);
      if(s.braced){
        const ay=1.26-s.mouth*.12;d.tube([-.97,ay-.10,1.19],[-.97,ay+.36,1.19],.074,.074,lit(gold),8);
      }
      if(blast){
        for(let j=0;j<3;j++){
          const u=clamp(blast*1.45-j*.19);
          if(u>0&&u<1)f.ring([s.nostril*.46+.08*j,1.92+.16*u,1.54+u*2.73],.12+.48*u,lit(j%2?mint:ivory),'xy',.036);
        }
        f.model('key',[s.nostril*(.47+blast*.65),2.18+Math.sin(PI*blast)*.69,1.50+2.10*blast],.53,{rz:blast*5});
      }
      f.hero(0,[s.braced?-1.42:-2.20,.13,1.32],1.68,{rz:s.braced?-.43:.18});
      f.hero(1,[2.22,.14+blast*.14,1.00],1.65,{rz:.14+wiggle+blast*.18});
    }
  };

  const jellyY=s=>(s.depthMark>0?2.81:1.07)+.10*Math.sin(s.clock*2.9+s.drift);
  const jellyX=s=>s.phase==='swim'?mix(3.65,-.47,clamp(s.swim)):s.phase==='escape'?mix(-.47,3.65,clamp(s.age/.46)):s.phase==='aboard'?-.44:3.58+.13*Math.sin(s.clock*2+s.drift);
  const inNet=s=>s.phase==='swim'&&jellyX(s)<=.37+.32&&level(.44+s.power*.02,s.hullY,jellyY(s));
  function jelly(d,x,y,z,t,k,stretch=1){
    d.group({x,y,z,sy:stretch,rz:.08*Math.sin(t*3)},()=>{
      d.ball(0,.06,0,.32,.29,.22,k?'#a7b2eb':'#e1afa9',1);
      d.ball(0,-.035,.012,.35,.16,.23,k?'#bbbfee':'#f0b6ae',1);
      for(const sign of [-1,1]){
        d.ball(sign*.119,-.015,.209,.035,.047,.019,'#453b52',0);
        d.ball(sign*.124,-.0005,.229,.011,.012,.006,ivory,0);
      }
      for(let j=0;j<5;j++){
        const p=[(j-2)*.095,-.105,.02],mid=[p[0]+.068*Math.cos(t*5+j),-.28,.01],
          end=[p[0]+.103*Math.sin(t*5+j),-.40-.06*Math.cos(t*4+j),.032];
        d.tube(p,mid,.034,.024,k?'#a8c7ea':'#e3ada6',6);
        d.tube(mid,end,.026,.008,k?'#c0dcfa':'#ffe1c7',6);
      }
    });
  }
  function aquarium(d,s){
    d.box(0,2.17,-1.98,10.55,4.42,.16,'#284854');
    for(let k=0;k<5;k++){
      const x=-3.96+k*1.83;
      d.box(x,2.48,-1.83,.27,3.96,.045,'#31535c',0,0,-.30);
    }
    d.box(0,.05,-.40,10.4,.15,3.2,'#496662');
    for(let k=0;k<13;k++){
      const x=-4.8+k*.80;
      d.ball(x,.085,-.65-.49*Math.cos(k*5),.34+.17*Math.sin(k),.20+.12*Math.sin(k*2),.26,'#557073',0);
      if(k%2){
        const hh=.42+.23*Math.cos(k*6);
        d.line([[x,.12,-1.0],[x-.07,.32,-1.02],[x+.09,hh+.22,-1.03]],.044,'#7e8570');
        d.line([[x-.04,.33,-1.02],[x-.17,.39,-1.02],[x-.23,.54,-1.01]],.034,'#96a17e');
      }
    }
    for(let j=0;j<8;j++){
      const v=(j*.177+s.clock*.12)%1;
      d.ball(-4.3+j*1.16+.07*Math.sin(v*7+j),.2+3.57*v,-1.27,.036+.02*(j%3),.043+.02*(j%3),.029,'#78a4a2',0);
    }
    for(const sign of [-1,1])d.box(sign*5.01,2.01,-1.66,.13,4.19,.20,brass);
  }
  function bathyscaphe(f,s){
    const d=f.v.ink,y=s.hullY;
    d.group({x:-2.39,y,z:.10},()=>{
      d.ball(0,0,-.01,1.53,.62,.60,'#a17042',1);
      d.ball(0,-.13,.09,1.39,.47,.54,'#c69759',1);
      d.box(-.13,-.43,.38,1.80,.105,.34,'#4c5b5a');
      d.tube([-.28,.41,.02],[-.28,.83,.02],.26,.19,'#b48250',11);
      d.box(-.12,.81,.04,.43,.126,.16,brass);
      d.tube([-1.30,0,.04],[-1.67,0,.04],.083,.079,iron,9);
      for(let j=0;j<3;j++){
        const turn=j*TAU/3+s.clock*7;
        const start=[-1.67,.08*Math.cos(turn),.04+.08*Math.sin(turn)],end=[-1.71,.42*Math.cos(turn+.28),.04+.42*Math.sin(turn+.28)];
        d.tube(start,end,.086,.045,'#b79873',6);
      }
      for(const x of [-.61,.52]){
        d.tube([x,.075,.47],[x,.075,.60],.355,.34,brass,14);
        d.tube([x,.075,.594],[x,.075,.628],.283,.268,'#315a63',14);
        d.ring(x,.075,.63,.288,.023,'#dbc999','xy',18);
      }
      for(let j=0;j<9;j++)d.ball(-1.08+j*.255,-.25,.51,.033,.033,.027,'#e3c38e',0);
    });
    f.hero(0,[-2.99,y-.30,.82],.94,{rz:.11});
    f.hero(1,[-1.89,y-.30,.83],.94,{rz:-.10});
    const open=s.phase==='aboard'?clamp(1-s.age*5,.24,1):s.misfire>0?.40:1;
    f.line([-1.14,y-.26,.14],[-.31,y-.24,.22],.063,brass);
    const tip=[.37,y,.45],rear=[-.66,y,.38];
    for(let j=0;j<12;j++){
      const a=j*TAU/12,b=(j+1)*TAU/12,at=(angle,k,x)=>[x,y+Math.sin(angle)*.47*k*open,.44+Math.cos(angle)*.42*k];
      const c=inNet(s)?lit(gold):'#9dbbb0';
      d.line([at(a,1,tip[0]),at(b,1,tip[0])],.033,c);
      d.line([at(a,1,tip[0]),at(a+.48,.64,-.12),rear],.014,'#97afa1',5);
      if(j%2===0)d.line([at(a,1,tip[0]),at(a-.48,.64,-.12)],.013,'#9db4a8',5);
    }
  }
  const buoy={
    id:'buoy',name:'심해 해파리 구조대',view:'수조 횡단면',layout:'submarine',verb:'해파리를 건져!',
    sword:'W/S로 잠수정을 해파리 높이에 맞추기',wand:'ENTER로 부르고 뜰채에 닿으면 다시 ENTER',duration:9,
    intro:['해파리야, 이쪽이야!','지팡이가 음파로 해파리를 부르면 검이 잠수정 높이를 맞추고 지팡이가 뜰채를 닫는다.'],
    theme:'hall',camera:{eye:[.21,2.43,10.89],target:[0,1.97,0],fov:33},poses:['charge','cast'],trophy:'ghost',
    fusion:{family:'floe',label:'구조 뜰채'},variant:s=>s.startDepth,
    init(s,h){actors(s,h);s.startDepth=s.depthMark=side(h);s.hullY=1.97;s.ballast=0;s.drift=h.rand(0,TAU);s.n=0;s.swim=0;s.age=0;s.misfire=0;s.phase='listen';},
    tick(s,i,dt,h){
      s.age+=dt;s.misfire=Math.max(0,s.misfire-dt);
      s.ballast=smooth(s.ballast,-(i.p1.y||0)*(2.45+.12*s.power),dt,12);
      s.hullY=clamp(s.hullY+s.ballast*dt,.79,3.12);
      if(s.phase==='listen'){
        if(i.p2.action){s.phase='swim';s.swim=0;s.age=0;h.note(0);}
      }else if(s.phase==='swim'){
        s.swim+=dt*(.575+.02*s.magic);
        if(i.p2.action&&inNet(s)){
          s.phase='aboard';s.age=0;s.n++;h.note(s.n===2?2:1);
        }else{
          if(i.p2.action)s.misfire=.22;
          if(s.swim>1.32){s.age=0;s.phase='escape';s.recall=false;}
        }
      }else if(s.phase==='escape'){
        if(i.p2.action)s.recall=true;
        if(s.age>=.46){s.phase=s.recall?'swim':'listen';s.age=0;s.swim=0;if(s.recall)h.note(0);}
      }else if(s.age>=.45){
        if(s.n===2)return 'win';
        s.depthMark*=-1;s.phase='listen';s.age=0;s.swim=0;
      }
    },
    progress:s=>(s.n+(s.phase==='swim'?clamp(s.swim)*.59:0))/2,
    settled:s=>s.phase==='aboard'&&s.n===2,
    hint(s){
      if(s.phase==='listen'||s.phase==='escape')return '지팡이가 ENTER를 누르면 해파리가 뜰채로 온다. 검은 해파리와 수평이 되게 수심을 맞춘다.';
      const steer=level(.32,s.hullY,jellyY(s))?'검은 지금 높이를 유지한다.':s.hullY<jellyY(s)?'검은 W로 잠수정을 올린다.':'검은 S로 잠수정을 내린다.';
      return steer+' 뜰채가 금빛일 때 지팡이가 다시 ENTER를 누른다.';
    },
    cues:s=>[level(.34,s.hullY,jellyY(s))?'W/S 떼고 수심 유지':s.hullY<jellyY(s)?'W · 해파리 높이로 상승':'S · 해파리 높이로 하강',
      s.phase==='escape'?(s.recall?'음파 대기':'ENTER · 다시 부르기'):s.phase==='listen'?'ENTER · 음파 보내기':s.phase==='aboard'?'구조!':inNet(s)?'ENTER · 뜰채 닫기':'뜰채가 금빛이면 ENTER'],
    tutorial(s){
      const go=s.phase==='listen'&&s.age>.25||inNet(s)&&s.swim>.78;
      return {p1:{y:floatTo(s.hullY,jellyY(s),.12)},p2:{action:go}};
    },
    draw(f){
      const s=f.s,d=f.v.ink; aquarium(d,s);bathyscaphe(f,s);
      const y=jellyY(s),x=jellyX(s);
      for(const sign of [-1,1]){
        const z=-.09;
        f.dashes([.56,y+sign*.13,z],[3.17,y+sign*.13,z],7,lit('#71a69c',.23),.014);
      }
      if(s.phase==='swim'){
        for(let k=0;k<3;k++){
          const u=clamp((s.age-k*.13)*.9);
          if(u>0&&u<1)f.ring([-.83+u*4.05,s.hullY,.23],.11+u*.33,lit(mint),'yz',.024);
        }
      }
      if(s.phase==='aboard'){
        const u=clamp(s.age/.45);jelly(d,mix(-.12,-1.37,u),s.hullY+Math.sin(u*PI)*.39,.59,s.clock,s.n%2,.90);
      }else{
        jelly(d,x,y,.49,s.clock,s.n%2,1+.045*Math.sin(s.clock*7));
        if(s.phase==='listen')f.ring([x,y,.34],.52+.044*Math.sin(s.clock*4),lit(gold),'xy',.019);
      }
    }
  };

  const fruitX=.12, fruitY=1.86;
  const peelHeight=s=>fruitY+(s.fromTop?1:-1)*(.76-1.50*s.peeled);
  const onStrip=s=>level(.25+s.power*.018,s.knifeY,peelHeight(s));
  function rindPoint(phi,angle,lift=0){
    const h=Math.cos(phi),spread=Math.sin(phi),lobes=1+.027*Math.cos(5*angle);
    const r=(1.22+.11*h)*spread*lobes+lift;
    return [fruitX+r*Math.cos(angle),fruitY+h*(1.13-.12*Math.pow(Math.abs(h),3)),r*.82*Math.sin(angle)];
  }
  function appleSkin(d,s){
    const rows=12,cols=23,v=[],faces=Array.from({length:8},()=>[]);
    for(let j=0;j<=rows;j++)for(let k=0;k<cols;k++){
      const theta=k*TAU/cols+s.turn;
      v.push(rindPoint(j*PI/rows,theta));
    }
    for(let j=0;j<rows;j++)for(let k=0;k<cols;k++){
      const a=j*cols+k,b=j*cols+(k+1)%cols,n=(j+.5)/rows;
      // The rind comes away in a shallow helix, revealing the warm core.
      const wound=s.fromTop?n:1-n,seam=(k/cols-.5)*.12,peeled=wound<s.peeled*.90+.05+seam;
      const pigment=peeled?4+(k%8===0?2:(j%3===1?1:0)):(k%7===0?2:(k%11===0?3:(j+k)%5===0?1:0));
      faces[pigment].push([a,b,b+cols,a+cols]);
    }
    const palette=['#be4b57','#cd5560','#dc7869','#a64359','#f2cf85','#edbd79','#f8dda0','#ffebb3'];
    faces.forEach((g,k)=>{if(g.length)d.mesh(v,g,palette[k]);});
    const stemTip=[.29,3.24,-.04];d.line([[fruitX,2.83,.04],[.17,3.04,-.02],stemTip],.071,'#735a45',8);
    const leaf=[[.19,3.07,-.015],[-.19,3.14,.02],[-.63,3.40,-.074],[-.21,3.39,-.16],[.015,3.25,-.09]];
    d.mesh(leaf,[[0,1,2],[0,2,3],[0,3,4]],'#6d9c75');
    d.line([leaf[0],[-.24,3.26,-.05],leaf[2]],.014,'#a9bc7e');
    // A continuous highlight and a distinct bright notch mark the blade's current height.
    const target=peelHeight(s),p=clamp((target-fruitY)/1.1,-.91,.91),lat=Math.acos(p);
    const points=[];
    for(let k=0;k<24;k++)points.push(rindPoint(lat-.037*Math.sin(k*TAU/23+s.turn),k*TAU/23,.030));
    if(s.peeled<1)d.line(points,.034,s.phase==='knot'?lit(ivory):lit(gold,.62),6);
    if(s.phase==='knot'){
      const px=-.94,py=target+.03;
      for(let k=0;k<5;k++){
        const a=k*TAU/5+s.clock*.48,x=Math.cos(a),y=Math.sin(a);
        fin(d,[[px,py,.40],[px+x*.24-y*.048,py+y*.24+x*.048,.44],[px-y*.10,py+x*.10,.46]],lit(gold));
      }
      d.ball(px,py,.47,.11,.11,.065,ivory,0);
    }
    if(s.peeled>.028){
      const ribbon=[],sheets=[],steps=28,tip=clamp(s.peeled*2.1);
      for(let j=0;j<=steps;j++){
        const t=j/steps,turn=t*(2.1+2.8*s.peeled)*PI+s.turn*.23;
        const x=mix(-.93,-.50,t)+.25*t*Math.cos(turn),y=mix(target,.53,t*tip)-.10*t*Math.sin(turn),z=.57+.43*t+.18*t*Math.sin(turn);
        const w=.09*(1-.47*t);ribbon.push([x-w*Math.cos(turn),y+.045*Math.sin(turn),z-w*Math.sin(turn)],[x+w*Math.cos(turn),y-.045*Math.sin(turn),z+w*Math.sin(turn)]);
        if(j){const a=(j-1)*2;sheets.push([a,a+1,a+3,a+2],[a+2,a+3,a+1,a]);}
      }
      d.mesh(ribbon,sheets,'#d86664');
    }
    for(const sign of [-1,1]){
      const eyeY=1.96;
      d.ball(fruitX+sign*.34,eyeY,.978,.080,s.phase==='finish'?.025:.112,.045,'#523d47',1);
      if(s.phase!=='finish')d.ball(fruitX+sign*.34-.015,eyeY+.033,1.019,.022,.022,.009,ivory,0);
    }
    d.line([[fruitX-.14,1.77,1.01],[fruitX-.036,1.72,1.03],[fruitX+.081,1.75,1.025],[fruitX+.14,1.80,1.009]],.018,'#6a4950',6);
  }
  const peel={
    id:'peel',name:'빙글 사과 공방',view:'선반 정면',layout:'spindle',verb:'껍질을 한 줄로!',
    sword:'W/S로 금빛 줄을 따라가며 스페이스 꾹',wand:'ENTER를 눌러 돌리고 매듭에서는 손 떼기',duration:10,
    intro:['껍질째 빙글빙글!','지팡이가 돌리는 사과를 검이 깎고, 매듭이 나오면 멈춰서 자른다.'],
    theme:'orchard',camera:{eye:[.40,3.00,10.79],target:[0,1.71,.18],fov:32},poses:['slash','channel'],trophy:'pumpkin',
    fusion:{family:'glass',label:'사과 선반'},variant:s=>s.fromTop,
    init(s,h){actors(s,h);s.fromTop=side(h)>0;s.knifeY=fruitY;s.peeled=0;s.turn=h.rand(0,TAU);s.phase='strip';s.knotCut=false;s.spin=0;s.age=0;s.clearedBlade=false;s.knotPress=0;},
    tick(s,i,dt,h){
      s.age+=dt;
      if(s.phase==='strip'){
        const gap=Math.abs(s.knifeY-peelHeight(s)),feed=1.0+1.03*clamp((gap-.25)/.53);
        s.knifeY=clamp(s.knifeY-(i.p1.y||0)*dt*(feed+s.power*.11),.91,2.84);
      }
      s.spin=smooth(s.spin,on(i.p2)?1:0,dt,12);s.turn+=dt*s.spin*3.5;
      if(s.phase==='finish'){if(s.age>=.39)return 'win';return;}
      if(s.phase==='knot'){
        if(!on(i.p1))s.clearedBlade=true;
        s.knotPress=s.clearedBlade&&i.p1.action?.36:Math.max(0,s.knotPress-dt);
        if(s.knotPress>0&&!on(i.p2)&&s.spin<.36){
          s.knotCut=true;s.phase='strip';s.age=0;h.note(1);
        }
        return;
      }
      if(on(i.p1)&&on(i.p2)&&onStrip(s)){
        s.peeled=clamp(s.peeled+dt*(.36+s.magic*.02));
        if(!s.knotCut&&s.peeled>=.49){s.peeled=.49;s.phase='knot';s.knifeY=peelHeight(s);s.clearedBlade=false;s.knotPress=0;s.age=0;h.note(0);}
        else if(s.peeled===1){s.phase='finish';s.age=0;h.note(2);}
      }
    },
    progress:s=>s.peeled,
    settled:s=>s.phase==='finish',
    hint(s){
      if(s.phase==='knot')return '지팡이는 ENTER에서 손을 뗀다. 검은 스페이스를 뗐다 한 번 더 눌러 매듭을 자른다.';
      if(onStrip(s))return '칼끝이 금빛 줄에 닿았다. 둘이 행동 키를 누르면 껍질이 풀린다.';
      return '금빛 줄이 칼끝보다 '+(peelHeight(s)>s.knifeY?'위':'아래')+'에 있다. 검이 높이를 맞추고 둘이 행동 키를 눌러 깎는다.';
    },
    cues:s=>s.phase==='knot'?[!s.clearedBlade?'먼저 SPACE 떼기':s.knotPress>0?'칼 고정 · 회전 멈추기 대기':'SPACE · 매듭 자르기','ENTER 떼기 · 회전 멈추기']:[
      onStrip(s)?'SPACE 꾹 · 금빛 줄 깎기':peelHeight(s)>s.knifeY?'W · 칼을 금빛 줄까지 올리기':'S · 칼을 금빛 줄까지 내리기','ENTER 꾹 · 사과 돌리기'],
    tutorial(s){
      const align=floatTo(s.knifeY,peelHeight(s),.082);
      if(s.phase==='knot')return {p1:{y:align,action:s.age>.30&&s.clearedBlade&&onStrip(s)},p2:{}};
      const cut=s.phase==='strip'&&s.age>.22&&onStrip(s),wind=s.phase==='strip'&&s.age>.15;
      return {p1:{y:align,held:cut,action:cut&&!s.a.held},p2:{held:wind,action:wind&&!s.b.held}};
    },
    draw(f){
      const s=f.s,d=f.v.ink,x=fruitX;
      d.box(0,.23,-.06,6.75,.43,1.82,'#805649');d.box(0,.49,-.055,6.91,.14,1.89,'#a67956');
      for(const xx of [-2.86,2.86])d.box(xx,.32,.84,.18,.40,.09,brass);
      for(const yy of [.64,.72])d.tube([x,yy-.051,-.01],[x,yy+.05,-.01],.65,.61,yy>.7?brass:iron,18);
      d.tube([x,.71,0],[x,1.05,0],.15,.09,iron,10);
      appleSkin(d,s);
      d.tube([1.45,.72,-.11],[2.43,.72,-.11],.13,.13,brass,12);
      d.box(1.50,.63,-.12,.40,.25,.35,iron);
      d.tube([2.15,.70,-.20],[2.15,.70,.15],.48,.49,iron,16);
      d.ring(2.15,.70,.18,.43,.050,brass,'xy',16);
      for(let j=0;j<4;j++){
        const a=j*PI*.5+s.turn,dx=Math.cos(a)*.42,dy=Math.sin(a)*.42;
        d.line([[2.15,.70,.20],[2.15+dx,.70+dy,.20]],.039,brass);
      }
      const crank=[2.15+Math.cos(s.turn)*.44,.70+Math.sin(s.turn)*.44,.21];
      d.tube(crank,[crank[0],crank[1],.45],.073,.071,'#925948',8);
      f.hero(0,[-2.57,s.knifeY-.30,.27],1.68,{rz:onStrip(s)&&s.a.held?-1.29:-1.06});
      f.hero(1,[2.72,.58,.18],1.68,{rz:s.spin*.22-.12});
      if(s.phase!=='finish'){
        const edge=[-.99,peelHeight(s),.31];
        d.line([[edge[0]-.22,edge[1]+.11,edge[2]],edge,[edge[0]-.22,edge[1]-.11,edge[2]]],.031,lit(gold));
      }
    }
  };
  [sneeze,buoy,peel].forEach(chamber=>window.HellMinis.register(chamber));
})();
