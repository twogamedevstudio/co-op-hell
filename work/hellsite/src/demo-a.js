(() => {
  'use strict';

  const W=960,H=540;
  const colors={ink:'#2c2145',cream:'#fff0e2',muted:'#ded0ed',mint:'#69ecd3',coral:'#ffa983',gold:'#ffdd92',lilac:'#b9a1ff',rose:'#f694da'};
  const keys=['SPACE','ENTER'];
  const roomNames=['별광석 광산','달빛 대장간','봉인된 지하 감옥'];
  const names=[...roomNames,'마녀의 세 겹 봉인'];
  const goals=['빛을 맞춰 별광석을 회수하세요','가열한 광석을 모루에서 성형하세요','마력 발판과 빗장을 이어 함께 탈출하세요','세 관문의 봉인을 풀고 함께 반격하세요'];
  const durations=[32,38,44,55];
  const stationX=[230,480,730], railY=[176,259,342];
  const layouts=[
    {sky:'#2c2050',horizon:'#7e5ecc',floor:'#413060',trim:'#967fe3',accent:'#8c86fd',dark:'#301d4a'},
    {sky:'#3b2252',horizon:'#ba5e88',floor:'#672f5b',trim:'#d280a6',accent:'#ff9d85',dark:'#4b274e'},
    {sky:'#262249',horizon:'#6463a6',floor:'#3b325d',trim:'#7f7ac0',accent:'#8f94eb',dark:'#2d2a52'}
  ];
  const formsByRole=[
    {id:'sword',name:'검',ability:'cut',level:0},
    {id:'wand',name:'지팡이',ability:'cast',level:0}
  ];
  const abilities={
    cut:{name:'베기',gesture:'tap'},
    cast:{name:'주문',gesture:'tap'},
    break:{name:'충격',gesture:'hold',hold:.40},
    carry:{name:'밀어 넣기',gesture:'hold',hold:.28,window:.7},
    light:{name:'빛 비추기',gesture:'tap',reach:1,window:.9},
    charge:{name:'마력 방출',gesture:'release',hold:.32,reach:1},
    pull:{name:'당기기',gesture:'release',hold:.25,reach:1},
    guard:{name:'고정',gesture:'hold',hold:.32,window:1.15},
    wind:{name:'돌풍',gesture:'tap',reach:1,heatTime:.36},
    grab:{name:'집기',gesture:'tap',window:.65},
    unlock:{name:'해제',gesture:'double',reach:1,window:.75}
  };
  const clamp=(v,lo,hi)=>Math.max(lo,Math.min(hi,v));
  const lerp=(a,b,x)=>a+(b-a)*x;
  const toolFor=(form,actor)=>abilities[form.ability]||abilities[formsByRole[actor].ability];

  function seeded(seed){
    let word=2166136261;
    for(const c of String(seed))word=Math.imul(word^c.charCodeAt(0),16777619);
    return ()=>(word=(Math.imul(word,1664525)+1013904223)>>>0)/4294967296;
  }
  function mixedOrder(random){
    const order=[0,1,2];
    for(let n=2;n>0;n--){
      const at=Math.floor(random()*(n+1));
      [order[n],order[at]]=[order[at],order[n]];
    }
    return order;
  }
  function box(c,x,y,w,h,fill,stroke,r=12){
    c.beginPath();
    c.roundRect(x,y,w,h,r);
    c.fillStyle=fill;
    c.fill();
    if(stroke){c.strokeStyle=stroke;c.lineWidth=2;c.stroke();}
  }
  function oval(c,x,y,rx,ry,fill,stroke){
    c.beginPath();c.ellipse(x,y,rx,ry,0,0,Math.PI*2);
    c.fillStyle=fill;c.fill();
    if(stroke){c.strokeStyle=stroke;c.lineWidth=2;c.stroke();}
  }
  function trace(c,pts,color,width=2){
    c.beginPath();pts.forEach(([x,y],n)=>n?c.lineTo(x,y):c.moveTo(x,y));
    c.strokeStyle=color;c.lineWidth=width;c.stroke();
  }
  function shape(c,pts,fill){
    c.beginPath();pts.forEach(([x,y],n)=>n?c.lineTo(x,y):c.moveTo(x,y));
    c.closePath();c.fillStyle=fill;c.fill();
  }
  function text(c,value,x,y,opts={}){
    c.fillStyle=opts.color||colors.cream;
    c.font=(opts.bold?'800 ':'600 ')+(opts.size||16)+'px "Noto Sans KR", "Malgun Gothic", sans-serif';
    c.textBaseline='middle';
    c.textAlign=opts.align||'center';c.fillText(value,x,y);
  }
  function gem(c,x,y,r,color,glow=false){
    if(glow){c.shadowColor=color;c.shadowBlur=16;}
    shape(c,[[x,y-r],[x+r*.73,y],[x,y+r],[x-r*.73,y]],color);
    c.shadowBlur=0;
    shape(c,[[x,y-r],[x,y+r],[x-r*.73,y]],'#fff7f34d');
    trace(c,[[x-r*.46,y],[x,y-r*.67],[x+r*.20,y-r*.34]],'#fff9ecab',1.2);
  }
  function pillar(c,x,base,height,width,palette){
    const top=base-height;
    box(c,x-width/2,top,width,height,palette.dark,null,4);
    box(c,x-width/2+3,top+3,width*.28,height-5,palette.trim+'50',null,2);
    box(c,x-width/2-6,top,width+12,10,palette.trim,null,3);
    box(c,x-width/2-5,base-10,width+10,10,palette.dark,palette.trim+'68',3);
  }
  function scenery(c,kind,boss,t){
    const p=layouts[kind===3?2:kind],sky=c.createLinearGradient(0,0,0,H);
    sky.addColorStop(0,p.sky);sky.addColorStop(.56,p.horizon);sky.addColorStop(1,p.floor);
    c.fillStyle=sky;c.fillRect(0,0,W,H);
    const moon=c.createRadialGradient(480,85,12,480,85,286);
    moon.addColorStop(0,boss?'#edacffaf':'#f8bad965');moon.addColorStop(1,'#f8bad900');
    c.fillStyle=moon;c.fillRect(0,0,W,400);
    if(kind===0){
      const peaks=[[0,235],[0,117],[68,143],[132,44],[201,116],[255,70],[321,167],[418,93],[513,160],[593,87],[682,139],[765,65],[830,142],[910,42],[960,96],[960,235]];
      shape(c,peaks,p.dark+'ab');
      for(let i=0;i<7;i++){
        const x=36+i*149,y=190+(i%2)*42;
        shape(c,[[x-24,y+30],[x+8,y-29],[x+34,y+23],[x+73,y+47],[x-34,y+47]],p.sky);
        gem(c,x+5,y+9,19,p.accent);gem(c,x+29,y+26,12,'#cbafff');
      }
    }else{
      for(let i=0;i<5;i++){
        const x=100+i*190,y=335;
        c.beginPath();c.moveTo(x-66,y);c.lineTo(x-66,169);
        c.quadraticCurveTo(x-66,111,x,85);c.quadraticCurveTo(x+66,111,x+66,169);
        c.lineTo(x+66,y);c.closePath();c.fillStyle=p.dark+'cc';c.fill();
        c.strokeStyle=p.trim+'6b';c.lineWidth=5;c.stroke();
        if(kind!==1){
          for(let bar=-2;bar<=2;bar++)trace(c,[[x+bar*20,151],[x+bar*20,y]],p.trim+'57',3);
          trace(c,[[x-66,188],[x+66,188]],p.trim+'66',4);
        }else{
          oval(c,x,206,30,33,'#e67a9c75');gem(c,x,199,14,'#ffc185');
        }
      }
      for(const x of [12,193,385,573,765,947])pillar(c,x,352,252,22,p);
    }
    shape(c,[[0,347],[960,347],[960,540],[0,540]],p.floor);
    for(let i=0;i<16;i++)trace(c,[[480+(i-8)*46,349],[480+(i-8)*108,450]],p.trim+'2d',2);
    for(let i=0;i<3;i++)trace(c,[[0,356+i*36],[W,356+i*36]],p.trim+'39',2);
    box(c,24,118,912,313,'#211635b8',p.trim+'ab',22);
    for(let i=0;i<18;i++){
      const x=27+(i*127)%911,y=101+(i*59)%306+Math.sin(t*.95+i)*8;
      oval(c,x,y,i%4===0?2:1,i%4===0?2:1,'#ffdcfd66');
    }
  }
  function chip(c,title,x,y,fill='#241936dc',border='#cab2ef7a'){
    box(c,x-61,y-14,122,28,fill,border,8);
    text(c,title,x,y,{size:13,bold:true,color:colors.cream});
  }
  function progressBar(c,x,y,w,v,tint){
    box(c,x,y,w,8,'#140e24aa',null,4);
    if(v>0)box(c,x,y,Math.max(5,w*clamp(v,0,1)),8,tint,null,4);
  }
  function prompt(c,headline,detail,i){
    const x=i?489:34,tint=i?colors.mint:colors.coral;
    box(c,x,392,437,31,'#251c39e8',tint+'8a',8);
    text(c,headline,x+11,408,{color:tint,size:13,bold:true,align:'left'});
    text(c,detail,x+426,408,{size:13,bold:true,align:'right'});
  }

  function create(stage,forms=[],seed='variant-a'){
    const boss=stage===3, random=seeded(seed);
    const equipped=formsByRole.map((fallback,i)=>forms[i]||fallback);
    const tools=equipped.map(toolFor);
    const fingers=[{},{}];
    const arena={
      kind:boss?0:stage,order:mixedOrder(random),round:0,score:0,clock:0,phaseAge:0,
      selectors:[1,1],axis:[0,0],repeat:[0,0],visual:[1,1],poses:[{},{}],
      flash:0,gauge:0,spell:0,window:0,finished:false,lastChance:0,finalHits:[false,false]
    };
    const positions=[{x:190,y:284},{x:770,y:284}];
    const prisonGates=[
      {latch:[362,197],plate:[703,339]},
      {latch:[236,337],plate:[596,192]},
      {latch:[325,268],plate:[755,257]}
    ];
    const exitPads=[[416,196],[544,196]];
    const total=boss?4:3;
    const target=()=>arena.order[arena.round%3];
    const mode=()=>arena.kind;
    const escaping=()=>stage===2&&arena.round===2;
    const atExit=i=>Math.hypot(positions[i].x-exitPads[i][0],positions[i].y-exitPads[i][1])<25;
    const shapeName=i=>equipped[i].name+' · '+tools[i].name;
    const delay=.47;
    const heatTime=tools[1].heatTime||.68;
    const readyWindow=base=>base+(tools[1].window||0)+Math.max(0,equipped[1].level||0)*.30;
    const readyAt=i=>Math.abs(arena.selectors[i]-target())<=(tools[i].reach||0);
    const handAction=(i)=> {
      const tool=tools[i],f=fingers[i];
      if(tool.gesture==='hold')return f.fired?'손 떼기':keys[i]+' 꾹';
      if(tool.gesture==='release')return f.charge>=holdTime(i)?keys[i]+' 떼기':keys[i]+' 모으기';
      if(tool.gesture==='double')return f.pulse>0?keys[i]+' 한 번 더':keys[i]+' 두 번';
      return keys[i];
    };
    const holdTime=i=>Math.max(.16,(tools[i].hold||.30)-Math.max(0,equipped[i].level||0)*.06);

    function interact(i,input,dt,ready){
      const tool=tools[i], f=fingers[i];
      f.pulse=Math.max(0,(f.pulse||0)-dt);
      if(tool.gesture==='tap')return ready&&!!input.action;
      if(tool.gesture==='double'){
        if(!ready||!input.action)return false;
        if(f.pulse>0){f.pulse=0;return true;}
        f.pulse=1.15;
        return false;
      }
      if(input.held){
        f.charge=(ready||tool.gesture==='release')?(f.charge||0)+dt:0;
        if(tool.gesture==='hold'&&ready&&f.charge>=holdTime(i)&&!f.fired){
          f.fired=true;return true;
        }
        return false;
      }
      const charged=tool.gesture==='release'&&ready&&f.charge>=holdTime(i);
      f.charge=0;f.fired=false;
      return charged;
    }
    function step(i,input,dt,useY){
      const negative=useY?'up':'left',positive=useY?'down':'right';
      const direction=Number(!!input[positive])-Number(!!input[negative]);
      const held=Math.sign(useY?input.y||0:input.x||0);
      arena.repeat[i]-=dt;
      if(direction||(held&&(held!==arena.axis[i]||arena.repeat[i]<=0))){
        arena.selectors[i]=clamp(arena.selectors[i]+(direction||held),0,2);
        arena.repeat[i]=.33;
      }
      arena.axis[i]=held;
      arena.visual[i]=lerp(arena.visual[i],arena.selectors[i],Math.min(1,dt*13));
    }
    function move(i,input,dt){
      const p=positions[i], f=equipped[i], weight=f.ability==='guard'||f.ability==='carry';
      const speed=(weight?205:240)+(f.level||0)*18;
      p.x=clamp(p.x+(input.x||0)*speed*dt,i?527:104,i?849:434);
      p.y=clamp(p.y+(input.y||0)*speed*dt,164,349);
    }
    function nearGate(i){
      const p=positions[i], gate=prisonGates[target()];
      const [x,y]=i?gate.plate:gate.latch;
      return Math.hypot(p.x-x,p.y-y)<38+(tools[i].reach?51:0);
    }
    function resetPhase(){
      arena.spell=0;arena.window=0;arena.gauge=0;arena.phaseAge=0;
      fingers.forEach(f=>{f.charge=0;f.fired=false;f.pulse=0;});
    }
    function advance(){
      arena.score++;
      arena.flash=delay;
      arena.finished=arena.score===total;
      if(arena.finished)return 'win';
    }
    function nextRound(){
      resetPhase();
      arena.round++;
      if(boss){
        arena.kind++;
        arena.selectors=[1,1];arena.visual=[1,1];
      }
    }
    function tick(dt,input={}){
      if(arena.finished)return 'win';
      arena.clock+=dt;
      arena.phaseAge+=dt;
      if(arena.clock>=durations[stage])return 'lose';
      if(arena.flash>0){
        arena.flash-=dt;
        if(arena.flash<=0)nextRound();
        return;
      }
      const pair=[input.p1||{},input.p2||{}];
      arena.poses=pair;
      arena.window=Math.max(0,arena.window-dt);
      arena.spell=Math.max(0,arena.spell-dt);
      if(mode()===3){
        arena.lastChance=Math.max(0,arena.lastChance-dt);
        if(!arena.lastChance)arena.finalHits=[false,false];
        for(let i=0;i<2;i++){
          if(!arena.finalHits[i]&&interact(i,pair[i],dt,true)){
            arena.finalHits[i]=true;
            if(!arena.lastChance)arena.lastChance=readyWindow(3.2);
          }
        }
        if(arena.finalHits.every(Boolean))return advance();
        return;
      }
      if(mode()===2){
        move(0,pair[0],dt);move(1,pair[1],dt);
        if(escaping())return atExit(0)&&atExit(1)?advance():undefined;
      }else{
        const vertical=mode()===0;
        step(0,pair[0],dt,vertical);step(1,pair[1],dt,vertical);
      }
      const near=i=>mode()===2?nearGate(i):readyAt(i);
      if(interact(1,pair[1],dt,near(1)&&!arena.spell&&!arena.window)){
        if(mode()===1){
          arena.spell=heatTime;
          arena.window=0;
        }else arena.window=readyWindow(boss?2.9:3.7);
      }
      if(mode()===1&&arena.spell>0){
        arena.gauge=1-arena.spell/heatTime;
        if(arena.spell<=dt)arena.window=readyWindow(boss?2.6:3.1);
      }else arena.gauge=arena.window>0?1:0;
      if(interact(0,pair[0],dt,near(0)&&arena.window>0))return advance();
    }

    function cues(){
      if(arena.finished)return ['봉인 해제 완료','함께 성공!'];
      if(arena.flash>0)return ['이어서 다음 표적','이어서 다음 표적'];
      if(mode()===3)return [0,1].map(i=>arena.finalHits[i]?'반격 준비 완료':handAction(i)+' · 반격에 힘 모으기');
      if(escaping())return [0,1].map(i=>atExit(i)?'도착 · 동료 기다리기':(i?'방향키':'WASD')+' · 열린 문 앞 출구로');
      const near=i=>mode()===2?nearGate(i):readyAt(i);
      const movement=mode()===0?['W/S · 보석 선로로','↑/↓ · 보석 선로로']:
        mode()===1?['A/D · 빛난 모루로','←/→ · 빛난 모루로']:['WASD · 금빛 빗장으로','방향키 · 민트 발판으로'];
      const jobs=mode()===0?['광석 거두기','레일 밝히기']:mode()===1?['성형하기','가열 시작']:['빗장 해제','철문 봉인 약화'];
      return [
        !near(0)?movement[0]:arena.window>0?handAction(0)+' · '+jobs[0]:arena.spell>0?'광석 가열 중 · 준비':'2P의 신호를 기다리세요',
        !near(1)?movement[1]:arena.spell>0?'광석 가열 중':arena.window>0?'신호 유지 중 · 1P 행동 대기':handAction(1)+' · '+jobs[1]
      ];
    }
    function hero(c,i,x,y,size,moving){
      const action=!!arena.poses[i].held||(fingers[i].charge||0)>.04||arena.flash>0;
      const tint=i?colors.mint:colors.coral;
      oval(c,x,y-2,size*.42,7,'#140d31bc');
      if(window.HellDemoArt)window.HellDemoArt.draw(c,equipped[i].id,x,y,size,{player:i,time:arena.clock,moving:!!moving,action});
      else gem(c,x,y-size/2,size*.35,tint);
      box(c,x-14,y+2,28,16,tint,null,5);
      text(c,(i+1)+'P',x,y+10,{bold:true,size:10,color:colors.ink});
    }
    function mine(c){
      const lane=target();
      for(let i=0;i<3;i++){
        const y=railY[i],live=i===lane,lamp=live&&arena.window>0;
        const outline=lamp?colors.mint:live?colors.gold:'#a982d86a';
        box(c,63,y-30,760,62,lamp?'#392d59':live?'#3f315b':'#2c2445',outline,16);
        for(let n=0;n<21;n++){
          const x=85+n*35;
          trace(c,[[x,y-15],[x+8,y+15]],live?'#f9c58c76':'#b093d54d',4);
        }
        trace(c,[[76,y-10],[811,y-10]],outline,2);
        trace(c,[[76,y+13],[811,y+13]],outline,2);
        text(c,['위','가운데','아래'][i],109,y-20,{size:12,color:colors.muted});
        if(live){
          for(let z=-1;z<=1;z++)gem(c,734+z*23,y-(z===0?4:-4),z===0?23:14,lamp?colors.mint:colors.gold,true);
          if(lamp)progressBar(c,695,y+24,78,arena.window/readyWindow(boss?2.9:3.7),colors.mint);
        }
      }
      const rails=arena.visual.map(n=>lerp(railY[0],railY[2],n/2));
      for(let i=0;i<2;i++){
        const x=i?559:298,y=rails[i],col=i?colors.mint:colors.coral;
        if(i===0){
          box(c,x-45,y-9,90,30,'#894565','#d788a4',7);
          for(const dx of [-26,26])oval(c,x+dx,y+21,7,7,'#3d2659','#f2afd0');
        }
        if(i===1&&arena.window>0)trace(c,[[x+14,y-16],[653,y],[708,railY[lane]-5]],colors.mint,3);
        hero(c,i,x,y+13,56,Math.abs(arena.visual[i]-arena.selectors[i])>.04);
      }
    }
    function forge(c){
      const selected=target();
      stationX.forEach((x,i)=>{
        const active=i===selected,hot=active&&arena.window>0;
        const edge=hot?colors.coral:active?colors.gold:'#9d7ac67a';
        box(c,x-89,149,178,232,active?'#4a2c58':'#352647',edge,17);
        box(c,x-60,286,120,53,'#2d253cdc',edge,8);
        shape(c,[[x-68,256],[x+72,256],[x+50,276],[x+18,278],[x+22,300],[x-21,300],[x-16,276],[x-50,276]],active?'#ac799c':'#735878');
        trace(c,[[x-63,256],[x+67,256]],active?'#f1b3c7':'#b791ba',3);
        if(active){
          gem(c,x,244,18,hot?colors.coral:colors.gold,true);
          progressBar(c,x-55,310,110,arena.gauge||.07,colors.coral);
          text(c,hot?'지금 성형!':arena.spell>0?'달구는 중':'가열할 모루',x,328,{color:edge,size:13,bold:true});
        }
      });
      const xs=arena.visual.map(n=>lerp(stationX[0],stationX[2],n/2));
      if(arena.spell>0||arena.window>0)trace(c,[[xs[1],205],[stationX[selected],226],[stationX[selected],240]],colors.coral,3);
      hero(c,1,xs[1],209,55,Math.abs(arena.visual[1]-arena.selectors[1])>.04);
      hero(c,0,xs[0],370,59,Math.abs(arena.visual[0]-arena.selectors[0])>.04);
    }
    function prison(c){
      const gate=prisonGates[target()],hot=arena.window>0;
      const accent=hot?colors.mint:colors.gold;
      box(c,75,146,371,229,'#72446050','#c599c16e',15);
      box(c,514,146,371,229,'#4c638256','#a8b6ef82',15);
      if(escaping()){
        box(c,461,143,38,236,'#755bac7d',colors.lilac,5);
        exitPads.forEach(([x,y],i)=>{
          const tint=i?colors.mint:colors.coral;
          oval(c,x,y,29,23,atExit(i)?tint+'83':tint+'35',tint);
          text(c,'출구',x,y+29,{size:12,bold:true,color:tint});
        });
      }else{
        box(c,461,143,38,236,'#322246',accent,5);
        for(let y=153;y<373;y+=21)trace(c,[[465,y],[495,y]],hot?'#6eedc15c':'#be94d268',4);
        const [lx,ly]=gate.latch,[px,py]=gate.plate;
        trace(c,[[lx,ly],[479,ly],[479,py],[px,py]],hot?colors.mint:'#8b70b5aa',3);
        oval(c,px,py,29,22,hot?'#85eedb74':'#679cbd6c',colors.mint);
        oval(c,lx,ly,28,21,hot?'#e3ca8e82':'#99735493',colors.gold);
        gem(c,lx,ly-4,11,colors.gold,hot);gem(c,px,py-4,11,colors.mint,hot);
        text(c,'빗장',lx,ly+27,{size:12,bold:true});text(c,'발판',px,py+27,{size:12,bold:true});
      }
      for(let i=0;i<2;i++)hero(c,i,positions[i].x,positions[i].y,54,!!(arena.poses[i].x||arena.poses[i].y));
    }
    function finale(c){
      const center=[480,279], ready=arena.finalHits.some(Boolean);
      oval(c,...center,91,41,ready?'#ac579bb5':'#654a91af',colors.lilac);
      oval(c,...center,78,30,'#4f325d94',colors.rose);
      gem(c,480,233,37,ready?colors.rose:colors.lilac,true);
      if(ready)progressBar(c,384,329,192,arena.lastChance/readyWindow(3.2),colors.rose);
      text(c,ready?'동료의 힘을 이어 반격!':'둘이 힘을 모으면 반격할 수 있어요',480,352,{size:16,bold:true});
      [0,1].forEach(i=>{
        const x=i?658:302,tint=i?colors.mint:colors.coral;
        if(arena.finalHits[i])trace(c,[[x,265],[480,232]],tint,4);
        hero(c,i,x,307,103,arena.finalHits[i]);
      });
    }
    function draw(c){
      const kind=mode();
      c.save();
      scenery(c,kind,boss,arena.clock);
      if(boss&&window.HellDemoArt){
        const casting=arena.spell>0||arena.flash>0;
        window.HellDemoArt.draw(c,'witch',865,161,123,{time:arena.clock,action:casting});
      }
      const label=kind===3?'마지막 연계 반격':roomNames[kind];
      const totalLabel=boss?'봉인':'목표';
      text(c,boss?label:goals[stage],480,70,{size:22,bold:true});
      text(c,totalLabel+' '+arena.score+' / '+total,480,97,{size:13,color:colors.muted,bold:true});
      if(kind===0)mine(c);else if(kind===1)forge(c);else if(kind===2)prison(c);else finale(c);
      cues().forEach((cue,i)=>prompt(c,shapeName(i),cue,i));
      if(window.HellDemoArt&&kind<3)window.HellDemoArt.props?.(c,kind,arena.clock);
      if(arena.flash>0)chip(c,arena.finished?'합동 반격 성공':'협동 성공!',480,139,'#5f3673','#ffcdce');
      c.restore();
    }
    function explain(i){
      const move=stage===0?['W/S','↑/↓'][i]:stage===1?['A/D','←/→'][i]:['WASD','방향키'][i];
      const jobs=boss?['제시된 표적에서 마녀의 봉인 해제','제시된 표적에서 마녀의 봉인 약화']:
        stage===0?['빛난 별광석 회수','별광석의 레일 밝히기']:
          stage===1?['뜨거워진 광석 성형','금빛 모루에서 가열']:
            ['금빛 빗장 해제','민트색 발판 활성화'];
      const tool=tools[i];
      return move+' 이동 · '+handAction(i)+' '+jobs[i]+(tool.reach?' · 조금 떨어져도 닿아요':'');
    }
    return {name:names[stage],verb:goals[stage],duration:durations[stage],sword:explain(0),wand:explain(1),
      tick,draw,cues,progress:()=>arena.score/total};
  }

  window.HellDemoA={create};
})();
