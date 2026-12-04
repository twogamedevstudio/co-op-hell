/* All three recovered tools act on the same witch's bolt. The next tool receives
   its mass, lift and angular momentum, and the return shot uses those values. */
(() => {
  'use strict';
  const PI=Math.PI,TAU=2*PI,clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
  const mix=(a,b,f)=>a+(b-a)*f,lerp=(a,b,f)=>a.map((n,i)=>mix(n,b[i],f));
  const norm=(n,target,tolerance)=>Math.abs(n-target)<=tolerance;
  const mint='#8cebd3',gold='#ffd482',orange='#ffad81',red='#f57980',violet='#c477f7',ivory='#fff1cd',brass='#ba8b58',iron='#46505c';
  const sound=(s,n)=>{if(!s.showcase)window.HellApp?.sound?.(n);};
  const seals=[{color:'#ffb05b',sides:3},{color:'#68e6db',sides:4},{color:'#c6a6ff',sides:6}];
  const slots=[[-2.7,.79,1.05],[0,.91,-.10],[2.7,.79,1.05]],castPoint=[0,2.52,-2.77],heart=[0,2.87,-3.09];
  const tags={
    shatter:['금고','padlock','#edbd70',.23,-.10,.38],rail:['선로','boulder','#b2b8c7',.60,-.18,.13],
    forge:['모루','gear','#f19763',.47,-.12,.08],mirrors:['반사경','mirror','#8ad9d4',-.13,.35,-.23],
    volley:['토스','skullball','#edcc9e',-.18,.64,.26],bridge:['도개교','shield','#d0a788',.35,.06,-.42],
    hunt:['도깨비','ghost','#a0deca',-.23,.33,.41],brew:['솥','cauldron','#db9759',.42,.05,-.18],
    bells:['종탑','bell','#e4c573',.21,.12,.54],aegis:['올가미','crystal','#9edbad',-.08,.28,-.54],
    siege:['투석기','boulder','#d5ac80',.55,.37,.16],portrait:['사진기','target','#e7c68c',-.10,.22,-.12],
    glass:['유리관','crystal','#81d9d7',-.23,.45,.48],post:['인장','key','#d99082',.18,-.05,-.22],
    floe:['빙판','crystal','#a1d8e9',.22,.18,-.44],tram:['분기기','gear','#dba16c',.38,-.13,.27],
    loom:['베틀','satchel','#be96ba',-.19,.18,-.51],drill:['착암기','gear','#c3b5a1',.56,-.25,.72],
    lanterns:['등불','torch','#f0c774',-.11,.33,.21],resonance:['공명판','bell','#a4d3d4',.13,.32,-.35]
  };
  const fair=window.HellFairDevices||{};
  for(const [id,device] of Object.entries(fair))tags[id]=device.tag;
  const names=Object.keys(tags),sides=['왼쪽','가운데','오른쪽'],tones=['낮은음','가운뎃음','높은음'];
  function goldBand(s,k){
    switch(k.id){
      case 'shatter':return [.38-s.power*.025,.72+s.power*.025];
      case 'forge':return [.45-s.magic*.02,.85+s.magic*.02];
      case 'glass':return [.46-s.magic*.02,.84+s.magic*.02];
      case 'siege':return [.55,1];
      case 'volley':return [0,.71];
      case 'tram':return [0,.65];
    }
  }
  function inBand(s,k){
    const [lo,hi]=goldBand(s,k);
    return k.value>=lo&&k.value<=hi;
  }
  function coil(s){return .5+.5*Math.sin(s.work.t*(3.2+s.ball.spin*.27)+s.work.offset);}
  function input(i={}){
    return {x:i.x||0,y:i.y||0,hit:!!i.action,on:!!(i.action||i.held)};
  }
  function mechanism(s){
    const ball=s.ball,side=(s.wave+s.index+s.birth)%2?1:-1,id=s.route[s.index];
    return {id,t:0,phase:0,value:0,tool:0,armed:false,timers:[0,0],charge:0,
      x:[0,0],y:[0,0],selector:[1,1],facing:[0,0],on:[false,false],offset:side*.7,
      goal:side*(id==='safe'?.5:clamp(.56+.12*ball.spin-.045*(ball.mass-1),.40,.76)),side,
      note:(s.birth+s.wave+s.index)%3,aim:.30+s.magic*.04,width:.28+s.power*.035,flags:[false,false]};
  }
  const operations={
    shatter(s,k,a,b,dt){
      if(a.on){k.armed=true;k.value=(k.value+dt*(inBand(s,k)?.40:.74)*(1+.06*s.ball.spin))%1;}
      k.flags=[k.armed&&inBand(s,k),false];
      return k.flags[0]&&!a.on&&b.hit;
    },
    rail(s,k,a,b){
      k.flags=[norm(k.y[0],k.goal,k.width),norm(k.y[1],k.goal,k.aim)];
      if(!k.phase&&b.hit&&k.flags[1])k.phase=1;
      return k.phase&&a.hit&&k.flags[0];
    },
    forge(s,k,a,b,dt){
      k.value=clamp(k.value+dt*(b.on?.82:-.36)/(.93+.07*s.ball.mass),0,.78);
      k.flags=[k.phase>0,inBand(s,k)];
      if(!k.phase&&a.hit&&k.flags[1])k.phase=1;
      return k.phase&&b.hit&&!a.hit;
    },
    mirrors(s,k,a,b){
      k.flags=[a.on&&norm(k.y[0],k.goal,k.width),norm(k.y[1],-k.goal*.67,k.aim)];
      return k.flags[0]&&k.flags[1]&&b.hit;
    },
    volley(s,k,a,b){
      const bounce=coil(s);k.value=bounce;
      if(!k.phase&&a.hit&&inBand(s,k)){k.phase=1;k.tool=k.t;}
      if(k.phase===1&&b.hit&&norm(k.x[1],k.goal,k.aim)&&k.t-k.tool>.12){k.phase=2;k.tool=k.t;}
      return k.phase===2&&a.hit&&k.t-k.tool>.09;
    },
    bridge(s,k,a,b,dt){
      if(a.x)k.facing[0]=Math.sign(a.x);
      k.flags=[a.on&&k.facing[0]===k.side,norm(k.x[1],-k.goal,k.aim)];
      k.value=clamp(k.value+dt*(k.flags[0]?3.0:-2),0,1);
      return k.value>.62&&k.flags[0]&&k.flags[1]&&b.hit;
    },
    hunt(s,k,a,b,dt){
      if(k.phase===0&&b.on){k.value+=dt;if(k.value>=.18)k.phase=1;}
      if(k.phase===1&&a.hit&&k.selector[0]===k.note){k.phase=2;k.value=0;}
      if(k.phase===2){k.flags[1]=norm(k.x[1],k.goal+.12*Math.sin(k.t*2.6),k.aim+.06);
        k.value=clamp(k.value+dt*(b.on&&k.flags[1]?2.6:-1.1),0,1);return k.value>=1;}
    },
    brew(s,k,a,b){
      k.flags=[norm(k.x[0],k.goal,k.width),norm(k.x[1],k.goal,k.aim)];
      if(!k.phase&&b.on&&k.flags[1])k.armed=true;
      if(k.armed&&!b.on){k.armed=false;if(k.flags[1]){k.phase=1;k.tool=k.t;}}
      if(k.phase){
        const drop=k.t-k.tool;
        if(drop>=.14&&drop<=.49&&k.flags[0]&&a.on)return true;
        if(drop>.49)k.phase=0;
      }
    },
    bells(s,k,a,b){
      if(!k.phase&&a.hit&&k.selector[0]===k.note){k.phase=1;sound(s,'note'+k.note);}
      if(k.phase&&b.hit&&k.selector[1]===k.note){sound(s,'note'+k.note);return true;}
    },
    aegis(s,k,a,b,dt){
      if(!k.phase&&a.on&&b.on&&a.x<-.1&&b.x>.1)k.phase=1;
      if(k.phase&&a.on&&b.on&&a.x*k.side>.15&&b.x*k.side>.15)k.value+=dt*2.7;
      return k.value>=1;
    },
    siege(s,k,a,b,dt){
      if(!k.phase&&a.on){k.armed=true;k.value=clamp(k.value+dt*.91,0,1);}
      k.flags=[inBand(s,k),norm(k.y[1],k.goal,k.aim)];
      if(k.armed&&!a.on){k.armed=false;if(k.flags[0])k.phase=1;else k.value=0;}
      return k.phase&&k.flags[1]&&b.hit;
    },
    portrait(s,k,a,b,dt){
      if(a.on&&k.selector[0]===k.note){k.value=clamp(k.value+dt*2.6,0,1);}else k.value=0;
      k.flags=[k.value>=.93,norm(k.x[1],k.goal,k.aim)];
      return k.flags[0]&&k.flags[1]&&b.hit;
    },
    glass(s,k,a,b,dt){
      const sealed=!b.on&&inBand(s,k);
      k.value=clamp(k.value+dt*(b.on?.65:sealed?0:-.29),0,1);
      if(a.x*k.side>.1&&k.value>.14)k.tool+=Math.abs(a.x)*dt*2.7;
      k.flags=[k.tool>.61,inBand(s,k)];
      return k.flags[0]&&k.flags[1]&&!b.on&&a.hit;
    },
    post(s,k,a,b){
      if(a.hit&&k.selector[0]===k.note)k.phase=1;
      k.flags=[!!k.phase,k.selector[1]===k.note];return k.phase&&k.flags[1]&&b.hit;
    },
    floe(s,k,a,b,dt){
      if(!k.phase&&a.hit&&norm(k.x[0],k.goal,k.width)&&norm(k.y[0],-k.goal*.52,k.width))k.phase=1;
      if(k.phase&&b.on&&norm(k.y[1],k.goal,k.aim))k.value+=dt*2.1;
      return k.value>=1;
    },
    tram(s,k,a,b,dt){
      if(b.hit&&k.facing[1]===k.side)k.phase=1;
      k.value=coil(s);return k.phase&&a.hit&&inBand(s,k);
    },
    loom(s,k,a,b){
      const row=k.phase===0?k.side:-k.side,dye=k.phase===0?k.note:2-k.note;
      if(a.on&&norm(k.y[0],row*.55,k.width)&&b.hit&&k.selector[1]===dye){k.phase++;sound(s,'note'+dye);}
      return k.phase>=2;
    },
    drill(s,k,a,b,dt){
      k.flags[1]=b.on&&k.selector[1]===k.note;if(k.flags[1])k.phase=1;
      if(k.flags[1]&&a.on&&norm(k.x[0],k.goal,k.width))k.value+=dt*2.25/(.84+.16*s.ball.mass);
      return k.value>=1;
    },
    lanterns(s,k,a,b,dt){
      k.flags=[norm(k.x[0],k.goal,k.width)&&a.on,norm(k.y[1],-k.goal,k.aim)&&b.on];
      k.value=clamp(k.value+dt*(k.flags[0]&&k.flags[1]?2.75:-.9),0,1);
      return k.value>=.88;
    },
    resonance(s,k,a,b){
      if(k.phase===0&&b.hit&&k.selector[1]===k.note){k.phase=1;k.tool=k.t;}
      return k.phase&&k.t-k.tool>.12&&a.hit&&norm(k.x[0],k.goal,k.width);
    }
  };
  function controls(k,a,b,dt,speed){
    for(const [j,p] of [[0,a],[1,b]]){
      if(k.id==='safe'&&j===0){
        const dir=Math.sign(p.x);
        if(dir&&(dir!==k.dialDir||k.t>=k.nextNotch)){
          k.x[j]=clamp(k.x[j]+dir*.5,-1,1);k.nextNotch=k.t+(dir===k.dialDir?.29:.48);
        }
        k.dialDir=dir;
      }else{k.x[j]=clamp(k.x[j]+p.x*dt*1.25*speed,-1,1);}
      if(k.id==='mirrors'&&j===0){if(p.y)k.y[j]=Math.sign(p.y)*Math.abs(k.goal);}
      else{k.y[j]=clamp(k.y[j]+p.y*dt*1.25*speed,-1,1);}
      if(p.x){k.facing[j]=Math.sign(p.x);k.selector[j]=p.x<0?0:2;}else if(p.y<-.2)k.selector[j]=1;
    }
  }
  for(const [id,device] of Object.entries(fair))operations[id]=device.tick;
  function newBolt(s){
    return {p:castPoint.slice(),v:[0,0,0],mass:1,spin:0,lift:0,layers:[],rotation:0};
  }
  function destination(s){const p=slots[s.index];return [p[0],p[1]+.91,p[2]+.02];}
  function fly(s,phase,to,duration,arc){
    const b=s.ball,gravity=arc*(1+.18*b.mass-.21*b.lift);
    s.phase=phase;s.elapsed=0;s.flight=duration;s.gravity=gravity;
    s.departure=phase==='transfer'?.24:phase==='return'?.16:0;
    s.landing=to.slice();
    b.v=to.map((v,i)=>(v-b.p[i])/duration+(i===1?gravity*duration*.5:0));
  }
  function travel(s,dt){
    if(s.departure>0){const hold=Math.min(s.departure,dt);s.departure-=hold;dt-=hold;}
    const step=Math.min(dt,s.flight-s.elapsed),b=s.ball;
    for(let j=0;j<3;j++)b.p[j]+=b.v[j]*step-(j===1?.5*s.gravity*step*step:0);
    b.v[1]-=s.gravity*step;s.elapsed+=step;
    return s.elapsed>=s.flight-.0001;
  }
  function dock(s){
    s.ball.p=destination(s);s.work=mechanism(s);s.phase='work';s.elapsed=0;
    s.pressure=6.8+s.shield*1.1; s.counter=[0,0];
  }
  function counter(s){s.phase='counter';s.elapsed=0;s.counter=[0,0];s.joinUntil=-1;s.ball.p=destination(s);}
  function goldBeat(s){
    const beat=s.elapsed%(2.05-.045*s.wave);
    return beat>=.34&&beat<=1.39+.08*s.shield;
  }
  function opening(s){return goldBeat(s)||s.elapsed<=s.joinUntil;}
  function finalShot(s){return s.wave===2&&(s.phase==='return'||s.phase==='impact');}
  function commit(s){
    const id=s.work.id,t=tags[id],b=s.ball;
    s.stamp={station:s.index,time:s.clock};
    b.layers.push(id);b.mass+=t[3];b.lift+=t[4];b.spin+=t[5]*s.work.side;
    s.flare=.4;sound(s,'confirm');
    if(s.index<s.wave){
      s.index++;fly(s,'transfer',destination(s),.65+.10*b.mass,5.7);
    }else counter(s);
  }
  function wave(s){
    s.index=0;s.phase='cast';s.elapsed=0;s.ball=newBolt(s);s.stamp=null;s.flare=.31;sound(s,'boss');
  }
  function backlash(s){
    s.flare=.44;sound(s,'door');s.counter=[0,0];s.returnTo=s.phase;s.elapsed=0;
    if(s.ward){
      s.ward=false;s.wardSpent=true;s.onWardUsed?.();s.wardFlash=1.75;s.recover='부엉이 부적 · 마녀탄 회수';
      const home=destination(s);fly(s,'ward',home,.60,8.0);
    }else{
      s.recover='탄이 튕겼다 · 다시 받자!';const p=destination(s);
      fly(s,'miss',[p[0]+(s.index===2?-.91:.91),.21,p[2]+.69],.51,8.1);
    }
  }
  function resume(s){
    if(s.returnTo==='counter')counter(s);
    else if(s.phase==='ward'){s.ball.p=destination(s);s.phase='work';s.elapsed=0;s.pressure=6.8+s.shield*1.1;}
    else dock(s);
  }
  function step(s,dt,i){
    if(s.result)return s.result;
    const a=input(i?.p1),b=input(i?.p2);
    s.clock+=dt;s.wardFlash=Math.max(0,s.wardFlash-dt);s.flare=Math.max(0,s.flare-dt);
    s.ball.rotation+=dt*(2.1+s.ball.spin*2.2);s.action[0]=a.hit?1:Math.max(0,s.action[0]-dt*3.1);
    s.action[1]=b.hit?1:Math.max(0,s.action[1]-dt*3.0);s.holding=[a.on,b.on];
    switch(s.phase){
      case 'cast':
        s.elapsed+=dt;
        if(s.elapsed>.83)fly(s,'incoming',destination(s),.85,5.6);break;
      case 'incoming':case 'transfer':case 'retry':
        if(travel(s,dt)){if(s.phase==='retry')resume(s);else dock(s);}break;
      case 'work':{
        const k=s.work;k.t+=dt;s.elapsed+=dt;s.pressure-=dt;
        controls(k,a,b,dt,s.speed);const done=operations[k.id](s,k,a,b,dt);
        k.on=[a.on,b.on];
        if(done)commit(s);else if(s.pressure<=0)backlash(s);
        break;
      }
      case 'counter':
        s.elapsed+=dt;
        if((a.hit||b.hit)&&goldBeat(s))s.joinUntil=Math.max(s.joinUntil,s.elapsed+.36);
        if(a.hit)s.counter[0]=1.12+s.power*.1;if(b.hit)s.counter[1]=1.12+s.magic*.1;
        s.counter=s.counter.map(v=>Math.max(0,v-dt));
        if(s.counter[0]&&s.counter[1]){
          if(opening(s)){s.flare=.55;sound(s,'spell');fly(s,'return',heart,.69+.095*s.ball.mass-.09*s.ball.lift,7.2);}
          else backlash(s);
          break;
        }
        if(s.elapsed>3.55+s.shield*.55)backlash(s);break;
      case 'miss':
        if(travel(s,dt))fly(s,'retry',destination(s),.58,7.2);break;
      case 'ward':if(travel(s,dt))resume(s);break;
      case 'return':
        if(travel(s,dt)){s.phase='impact';s.elapsed=0;s.flare=.85;sound(s,'hit');}break;
      case 'impact':
        s.elapsed+=dt;
        if(s.elapsed>.68){
          s.wave++;if(s.wave>=3){s.result='win';s.resultAge=0;return 'win';}
          wave(s);
        }break;
    }
  }
  function help(s){
    const k=s.work,g=k.goal;
    if(fair[k.id])return fair[k.id].cue(k);
    const aim=(j,axis,target,ready)=>{
      const delta=target-k[axis][j];if(Math.abs(delta)<(j?k.aim:k.width)*.91)return ready;
      return (j?(axis==='x'?(delta>0?'→':'←'):(delta>0?'↓':'↑')):(axis==='x'?(delta>0?'D':'A'):(delta>0?'S':'W')))+'  '+(axis==='x'?'가로 조준':'높이 조준');
    };
    const key=(j,l)=>(j?['←','↑','→']:['A','W','D'])[l];
    const side=k.side<0?'왼쪽':'오른쪽',dir=k.side<0?'A':'D',ws=k.goal<0?'위':'아래';
    switch(k.id){
      case 'shatter':return [k.flags[0]?'손잡이에서 손 떼기':'SPACE 유지 · 금빛 홈까지 회전',k.flags[0]&&!k.on[0]?'ENTER · 핀 꽂기':'검이 홈에 멈추면 ENTER'];
      case 'rail':return [aim(0,'y',g,k.phase?'SPACE · 광석 베기':'광석 봉인 해제 대기'),aim(1,'y',g,k.phase?'봉인 해제됨':'ENTER · 광석 봉인 파괴')];
      case 'forge':return [k.phase?'담금질 대기':k.flags[1]?'SPACE · 지금 두드리기':'금빛 열기에서 SPACE',k.phase?(k.on[1]?'ENTER 뗐다 다시 · 담금질':'ENTER · 담금질'):'ENTER 꾹 · 열기 유지'];
      case 'mirrors':return [k.flags[0]?'SPACE 꾹 · 거울 고정':'W 위 / S 아래 · 문양 선택 후 SPACE 꾹',aim(1,'y',-g*.67,k.flags[0]?'ENTER · 반사광 발사':'검이 문양에 고정하면 ENTER')+'  '+(ws==='위'?'위 △':'아래 ◇')];
      case 'volley':return [!k.phase?(k.value<.71?'SPACE · 올려치기':'공이 내려올 때 SPACE'):k.phase===2?'SPACE · 마무리 스매시':'토스 기다리기',k.phase===1?aim(1,'x',g,'ENTER · 검에게 토스'):'민트 고리에서 토스 준비'];
      case 'bridge':return [dir+' · '+side+' 보고 SPACE 유지',aim(1,'x',-g,k.value>.62?'ENTER · 방패 반격':'방패 뒤에서 기다리기')];
      case 'hunt':return [k.phase===0?'드러난 혼을 기억해':k.phase===1?key(0,k.note)+' · '+sides[k.note]+' 혼 SPACE':'도둑을 놓치지 마!',k.phase<2?'ENTER 유지 · 열쇠 혼 비추기':aim(1,'x',g+.12*Math.sin(k.t*2.6),'ENTER 유지 · 혼 흡입')];
      case 'brew':return [aim(0,'x',g,'SPACE 유지 · 솥 받치기'),k.phase?'호박이 솥으로 떨어지는 중':aim(1,'x',g,k.armed&&k.flags[0]&&k.on[0]?'ENTER 떼기 · 솥에 투입':'ENTER 유지 · 호박 들어 올리기')];
      case 'bells':return [k.phase?'검 선창 완료':key(0,k.note)+' · '+tones[k.note]+' SPACE',k.phase?key(1,k.note)+' · 같은 음 ENTER':'검의 선창 듣기'];
      case 'aegis':return !k.phase?['A + SPACE 유지 · 왼쪽 매듭','→ + ENTER 유지 · 오른쪽 매듭']:
        [dir+' + SPACE · 함께 끌기',(k.side<0?'←':'→')+' + ENTER · 함께 끌기'];
      case 'siege':return [k.phase?'탄 유도 기다리기':k.value>=.55?'SPACE 떼기 · 투석':'SPACE 유지 · 투석기 당기기',aim(1,'y',g,k.phase?'ENTER · 점화':'탄 유도 준비')];
      case 'portrait':return [key(0,k.note)+' + SPACE 유지 · '+['왼쪽 베기','치켜들기','오른쪽 베기'][k.note],aim(1,'x',g,k.flags[0]?'ENTER · 촬영':'포즈 고정 기다리기')];
      case 'glass':return [k.flags[0]&&k.flags[1]&&!k.on[1]?'SPACE · 유리틀 닫기':dir+' 유지 · 파이프 돌리기',k.flags[1]?'ENTER 떼고 크기 유지':'ENTER 유지 · 유리 불기'];
      case 'post':return [k.phase?'주소 날인 완료':key(0,k.note)+' · '+['달','별','왕관'][k.note]+' 도장 SPACE',key(1,k.note)+' · '+sides[k.note]+' 우편함 ENTER'];
      case 'floe':return [norm(k.x[0],g,k.width)?aim(0,'y',-g*.52,k.phase?'구조 완료':'SPACE · 표류 혼 구조'):aim(0,'x',g,''),aim(1,'y',g,'ENTER 유지 · 밧줄 감기')];
      case 'tram':return [k.phase?k.value<.65?'SPACE · 지금 제동':'금빛 제동선 기다리기':'분기 고정 대기',(k.side<0?'←':'→')+' + ENTER · 선로 고정'];
      case 'loom':{const row=k.phase===0?k.side:-k.side,dye=k.phase===0?k.note:2-k.note;
        return [aim(0,'y',row*.55,'SPACE 유지 · 날실 열기'),key(1,dye)+' · '+['해','달','별'][dye]+' 실로 ENTER'];}
      case 'drill':return [aim(0,'x',g,'SPACE 유지 · 약점 천공'),key(1,k.note)+' + ENTER 유지 · 약점 투시'];
      case 'lanterns':return [aim(0,'x',g,'SPACE 유지 · 인형 고정'),aim(1,'y',-g,'ENTER 유지 · 등불 고정')];
      case 'resonance':return [aim(0,'x',g,k.phase?'SPACE · 발판 도약':'깃발 기다리기'),key(1,k.note)+' · '+sides[k.note]+' 깃발 ENTER'];
    }
  }
  const add=(p,x,y,z)=>[p[0]+x,p[1]+y,p[2]+z];
  const glow=color=>({color,emissive:.92});
  function toolModel(v,s,i){
    const p=slots[i],id=s.route[i],color=tags[id][2],d=v.ink;
    const active=i===s.index&&s.phase==='work',k=active?s.work:null,spin=k?k.t:0;
    d.group({x:p[0],y:p[1],z:p[2]},()=>{
      d.tube([0,-p[1]+.07,0],[0,-.24,0],.71,.60,iron,12);
      d.tube([0,-.25,0],[0,-.115,0],.66,.72,active?brass:'#685752',12);
      const seal=seals[i],awake=i<=s.wave;
      d.ring(0,-.095,0,.69,.036,awake?glow(seal.color):brass,'xz',16);
      // Each plinth and the ring it contributes share a colour and silhouette.
      d.ring(0,-.31,.625,.115,.021,awake?glow(seal.color):iron,'xy',seal.sides);
      const item=(name,x,y,z,size,rot={})=>d.group({x,y,z,sx:size,sy:size,sz:size,...rot},()=>window.HellModels.draw(d,name,{time:s.clock}));
      const bar=(x,y,z,w,h,depth,c,rx=0,ry=0,rz=0)=>d.box(x,y,z,w,h,depth,c,rx,ry,rz);
      const line=(a,b,r,c)=>d.tube(a,b,r,r,c,8);
      const lamp=(x,y,z,r,c)=>d.ball(x,y,z,r,r,r,glow(c),0);
      const cloth=(p,c)=>d.mesh(p,[[0,1,2,3]],c);
      if(fair[id])fair[id].draw(d,k);
      else switch(id){
        case 'shatter':
          item('padlock',0,.22,0,.77);d.ring(0,.29,.25,.28,.045,brass,'xy',16);
          {const a=((k?.value||0)*TAU-PI*.5);line([0,.29,.30],[Math.cos(a)*.24,.29+Math.sin(a)*.24,.30],.033,ivory);}break;
        case 'rail':
          for(const x of [-.31,.31])bar(x,.01,0,.067,.10,1.13,brass);
          for(const z of [-.46,-.18,.10,.38])bar(0,-.022,z,.89,.09,.14,'#694c3e');
          item('boulder',0,.29,0,.59);break;
        case 'forge':
          bar(0,.04,0,.72,.15,.48,iron);bar(0,.17,0,.31,.20,.32,'#505463');
          bar(0,.31,0,.78,.14,.43,iron);d.tube([.34,.31,0],[.61,.34,0],.15,.015,iron,7);
          for(let j=0;j<3;j++)lamp(-.29+j*.25,.405,.075,.057,k?.flags[1]?gold:'#ec7859');break;
        case 'mirrors':
          item('mirror',0,.36,0,.96,{rx:(k?.y[0]||0)*.45,ry:-.22});break;
        case 'volley':
          d.ring(0,.10,0,.45,.045,brass,'xz',18);item('skullball',0,.39+(k?.value||0)*.14,0,.54);break;
        case 'bridge':
          for(const x of [-.43,.43])bar(x,.02,0,.10,.14,1.15,'#795746');
          for(const z of [-.44,-.23,0,.23,.44])bar(0,.08,z,.80,.07,.16,brass);
          item('shield',0,.35,0,.70,{ry:(k?.facing[0]||0)*.50});break;
        case 'hunt':
          for(let j=-1;j<=1;j++)item('ghost',j*.31,.21+(k?.phase&&j+1===k.note?.13:0),0,.38);
          if(k?.phase)item('key',(k.note-1)*.31,.62,0,.32,{rz:-.45});break;
        case 'brew':
          item('cauldron',0,.23,0,.87);item('pumpkin',0,.54+(k?.armed?.29:0),0,.40);break;
        case 'bells':case 'resonance':
          for(let j=-1;j<=1;j++){
            if(id==='bells')item('bell',j*.34,.27+j*.045,0,.38+j*.052,{rz:k?.phase?.11*Math.sin(s.clock*15):0});
            else{bar(j*.37,.02+j*.075,0,.29,.15,.47,j+1===k?.note?brass:iron);
              if(k&&j+1===k.note){line([j*.37,.1,0],[j*.37,.52,0],.019,brass);cloth([[j*.37,.50,0],[j*.37+.16,.46,0],[j*.37+.14,.37,0],[j*.37,.39,0]],mint);}}
          }break;
        case 'aegis':item('crystal',0,.32,0,.66);for(const side of [-1,1]){d.ring(side*.38,.22,0,.17,.034,mint,'xy',14);line([side*.25,.20,0],[0,.31,0],.020,brass);}break;
        case 'siege':{
          const arm=-.21-(k?.value||0)*.47;bar(0,.06,0,.73,.14,.50,'#825d43');
          for(const z of [-.16,.16]){line([-.28,.08,z],[-.05,.43,z],.044,brass);line([.15,.08,z],[-.05,.43,z],.044,brass);}
          bar(.07,.36,0,.78,.063,.12,'#a97d54',0,0,arm);item('boulder',.36,.39+Math.sin(arm)*.34,0,.27);break;}
        case 'portrait':
          bar(0,.32,0,.64,.38,.33,'#845047');d.tube([0,.32,.12],[0,.32,.30],.14,.12,brass,12);
          lamp(0,.32,.31,.057,mint);bar(.21,.55,0,.21,.11,.10,ivory);line([0,.13,0],[-.25,-.08,.15],.035,brass);line([0,.13,0],[.24,-.08,-.13],.035,brass);break;
        case 'glass':
          line([-.47,.19,0],[.28,.49,0],.037,brass);d.ball(.20,.47,0,.15+.09*(k?.value||0),.20,.15,glow('#83dcd9'),1);
          for(const x of [-.36,.39])bar(x,.10,-.07,.15,.34,.27,iron,0,0,x*.4);break;
        case 'post':
          for(let j=-1;j<=1;j++){bar(j*.34,.16,0,.28,.28,.29,['#aa776c','#947f62','#6c8984'][j+1]);bar(j*.34,.18,.154,.16,.037,.02,'#3b3240');}
          item('key',0,.48,0,.46,{rz:-.46});break;
        case 'floe':
          for(let j=0;j<3;j++)d.tube([-.31+j*.33,.04,-.12+j*.09],[-.31+j*.33,.15,-.12+j*.09],.31,.26,'#a8dae3',6);
          d.ring(.22,.30,.12,.15,.028,brass,'xy',14);line([-.36,.26,.12],[.22,.30,.12],.024,'#d9b084');break;
        case 'tram':
          for(const x of [-.42,.42]){line([0,.02,.50],[x,.02,-.47],.045,brass);line([x*.25,.03,.5],[x+.13,.03,-.47],.026,iron);}
          bar(0,.23,0,.47,.24,.43,'#983e48');bar(0,.39,-.03,.50,.064,.45,brass);
          for(const x of [-.14,.14])lamp(x,.23,.225,.028,ivory);break;
        case 'loom':
          for(const x of [-.43,.43])bar(x,.26,0,.08,.71,.15,'#966c4c');
          for(const y of [.03,.54])bar(0,y,0,.87,.075,.14,brass);
          for(let j=-3;j<=3;j++)line([j*.099,.03,0],[j*.099,.54,.02],.010,j%2?ivory:mint);
          bar(.28*Math.sin(spin*4),.27,.04,.38,.08,.09,'#bf7a88');break;
        case 'drill':
          bar(-.26,.17,0,.30,.33,.34,iron);d.tube([-.16,.31,.06],[.43,.31,.06],.17,.012,brass,8);
          for(let j=0;j<3;j++)d.ring(-.10+j*.13,.31,.06,.14-j*.027,.020,iron,'yz',10);break;
        case 'lanterns':
          item('torch',-.30,.36,-.05,.68);bar(.23,.34,-.19,.61,.43,.05,'#decda8');
          bar(.20+(k?.x[0]||0)*.10,.31,-.12,.095,.22,.036,'#43363d',0,0,.15);break;
      }
      if(active)d.ring(0,.63,0,.33+.025*Math.sin(spin*6),.018,glow(color),'xz',18);
    });
  }
  function bolt(v,s){
    if(s.result==='win'||s.phase==='impact')return;
    const b=s.ball,p=b.p.slice(),d=v.ink,k=s.work;
    let shape=[1,1,1];
    if(s.phase==='work'){
      p[1]+=.065*Math.sin(s.clock*4)+(['volley','siege','floe'].includes(k.id)?.23*(k.value||0):0);
      p[0]+=.075*Math.sin(b.rotation*.8);
      if(k.id==='glass'){const size=.79+.44*k.value;shape=[size,1.23-.32*k.value,size];}
      if(k.id==='forge'){const strike=s.action[0];p[1]-=strike*.21;shape=[1+.17*strike,1-.24*strike,1+.12*strike];}
      if(k.id==='loom'||k.id==='rail')p[2]+=k.y[0]*.22;
      if(k.id==='hunt'&&k.phase===2){p[1]+=.18*Math.sin(s.clock*7);p[0]+=.23*Math.cos(s.clock*6);}
      if(k.id==='brew'&&k.armed)p[1]+=.26;
      if(k.id==='brew'&&k.phase)p[1]+=.26-.55*clamp((k.t-k.tool)/.49,0,1)**2;
      if(k.id==='post'&&s.action[0]>.01)shape=[1+.10*s.action[0],1-.18*s.action[0],1+.10*s.action[0]];
      if(k.id==='drill'&&k.flags[1])p[0]+=.035*Math.sin(s.clock*37);
      if(k.id==='aegis')p[0]+=k.side*k.value*.39;
      if(k.id==='parachute'){p[0]+=k.x[1]*.46;p[1]-=.16*Math.min(k.t,1);}
      if(k.id==='magnet')p[0]+=k.value*.38;
      if(k.id==='buoy')p[1]-=k.y[0]*.25;
      if(k.id==='marionette'){p[0]+=k.phase?.18:-.10;p[1]+=.14*Math.abs(Math.sin(k.t*5));}
      if(k.id==='sneeze'&&k.armed){p[0]+=.08*k.value*Math.sin(k.t*28);p[1]+=.14*k.value;}
      if(k.id==='suture')p[0]+=k.side*(Math.min(k.value,1)-.5)*.55;
      if(k.id==='hatch'){p[0]+=k.charge*k.side*.18;shape=[1-.1*k.charge,1+.16*k.charge,1];}
      if(k.id==='peel'){const cut=.1*Math.min(1,k.value);shape=[1-cut,1+.5*cut,1-cut];}
      if(k.id==='skewer'&&k.phase)p[1]+=.13*Math.sin(Math.min(1,(k.t-k.tool)*3)*PI);
    }
    const radius=.30+.052*(b.mass-1),heat=s.phase==='work'&&k.id==='forge'?k.value:0;
    const color=heat>.39?'#ec855a':b.layers.length?tags[b.layers.at(-1)][2]:'#ac6bed';
    d.group({x:p[0],y:p[1],z:p[2],ry:b.rotation,rz:.16*Math.sin(b.rotation*.7),sx:shape[0],sy:shape[1],sz:shape[2]},()=>{
      d.ball(0,0,0,radius,radius*1.13,radius,glow(color),0);
      for(let j=0;j<6;j++){const a=j*TAU/6,r=radius*.94;
        d.tube([Math.sin(a)*r,.045,Math.cos(a)*r],[Math.sin(a)*r*1.13,.20,Math.cos(a)*r*1.13],.042,.008,brass,7);}
      for(let i=0;i<b.layers.length;i++){
        const row=tags[b.layers[i]],r=radius*(1.18+i*.17);
        d.group({ry:s.clock*(i+1)*.75,rx:.45+i*.65,rz:i*.70},()=>{
          d.ring(0,0,0,r,.044,glow(seals[i].color),'xz',seals[i].sides);
          d.ball(r,0,0,.074,.060,.066,brass,0);d.ball(-r,0,0,.062,.050,.058,brass,0);
          const id=b.layers[i];
          if(['shatter','post','tram','rail','safe','magnet'].includes(id)){
            const n=id==='tram'?2:id==='shatter'?5:3;
            for(let m=0;m<n;m++){const a=m*TAU/n;d.box(Math.cos(a)*r,.043,Math.sin(a)*r,.09,.14,.074,ivory,0,-a,0);}
          }else if(['forge','drill','siege','bridge','skewer','sneeze'].includes(id)){
            for(let m=0;m<3;m++){const a=m*TAU/3;d.tube([Math.cos(a)*r,0,Math.sin(a)*r],[Math.cos(a)*(r+.16),.055,Math.sin(a)*(r+.16)],.06,.008,brass,7);}
          }else if(['aegis','loom','floe','glass','parachute','suture','peel'].includes(id)){
            for(const side of [-1,1])d.line([[side*r,0,0],[0,.14+i*.025,r],[side*-r,0,0]],.016,glow(row[2]),5);
          }else if(['bells','resonance','volley','brew','marionette','buoy','hatch'].includes(id)){
            for(let m=0;m<3;m++){const a=m*TAU/3;d.ball(Math.cos(a)*r,.06,Math.sin(a)*r,.066,.079,.066,glow(row[2]),0);}
          }else{
            for(const side of [-1,1])d.mesh([[side*r,0,-.09],[side*(r+.18),.12,-.02],[side*r,.04,.11]],[[0,1,2]],glow(row[2]));
          }
        });
      }
    });
    if(['incoming','transfer','return','retry','miss'].includes(s.phase)){
      // Reconstruct the path already flown, keeping the colours of earlier tools in the wake.
      const palette=b.layers.length?b.layers.map((_,i)=>seals[i].color):[red];
      const tail=Math.min(s.elapsed,s.phase==='return'?.48:.39);
      let last=p;
      for(let i=1;i<=12&&tail>.008;i++){
        const ago=tail*i/12,point=[p[0]-b.v[0]*ago,p[1]-b.v[1]*ago-.5*s.gravity*ago*ago,p[2]-b.v[2]*ago];
        const band=Math.min(palette.length-1,Math.floor((12-i)*palette.length/12));
        d.tube(last,point,.102*(1-(i-1)/13),.102*(1-i/13),glow(palette[band]),8);last=point;
      }
    }
    if(s.wardFlash>0){
      for(const side of [-1,1])for(let k=0;k<3;k++){
        const a=.40+.18*k+.09*Math.sin(s.clock*7),x=side*(.18+.12*k);
        d.mesh([add(p,x,.03,0),add(p,x+side*.21,a,0),add(p,x+side*.10,.14,.045)],[[0,1,2]],glow(k%2?ivory:mint));
      }
    }
  }
  function landingLight(v,s){
    const flying=['incoming','transfer','return'].includes(s.phase);
    if(!flying&&!(s.phase==='work'&&s.elapsed<.42))return;
    const dest=flying?s.landing:destination(s),returning=s.phase==='return';
    const travel=flying?clamp(s.elapsed/s.flight,0,1):1;
    const color=returning?gold:seals[s.index].color,size=flying?.72-.33*travel:.42+s.elapsed*.85;
    v.ring(...dest,size,.026,glow(color),returning?'xy':'xz',28);
    if(flying){
      // Three small lights converge on the catch point ahead of the projectile.
      for(let j=1;j<=3;j++){
        const ahead=(s.flight-s.elapsed)*j/4;
        const pos=s.ball.p.map((x,i)=>x+s.ball.v[i]*ahead-(i===1?.5*s.gravity*ahead*ahead:0));
        v.ball(...pos,.029,.029,.029,glow(color),0);
      }
    }
  }
  function frame(s,ctx,options){
    return window.Hell3D.withPlayfield(ctx,()=>drawFrame(s,ctx,options),{wide:true});
  }
  function drawFrame(s,ctx,{showHud=true}={}){
    const {scene:v,canvas}=window.Hell3D.stage(),t=s.clock,impact=s.phase==='impact'&&!s.result;
    const nod=impact?Math.sin(clamp(s.elapsed/.60,0,1)*PI):0,pan=s.phase==='cast'?0:s.ball.p[0]*.13;
    v.begin('throne',{eye:[.58+pan*.56,3.27+nod*.045,10.90],target:[pan,1.60,-.70],fov:40},t);
    const win=s.result==='win',lose=s.result==='lose';
    const collapse=win?clamp(s.resultAge*.73,0,1):0;
    window.HellDemoModels3D.witch(v,{x:-.37+nod*.11,y:.64-collapse*.42,z:-3.43-nod*.15,
      size:3.50-.44*collapse,time:t,rx:nod*-.14-collapse*.16,
      action:s.phase==='cast'?Math.sin(s.elapsed/.83*PI)*.94:impact?.85:lose?.50:0});
    const shields=Math.max(0,3-s.wave-(impact?1:0));
    for(let j=0;j<shields;j++){
      const a=PI*(.30+.20*j),x=1.27*Math.cos(a),y=2.86+1.19*Math.sin(a);
      v.ring(x,y,-3.19,.19,.047,glow(tags[s.route[j]][2]),'xy',12);
      v.line([x,y-.20,-3.19],[x,y-.39,-3.19],.024,brass);
    }
    if(s.phase==='counter'){
      const open=opening(s),col=glow(open?gold:red),r=open?.68:.32;
      v.ring(...heart,r,.039,col,'xy',24);
      for(let j=0;j<4;j++){const a=j*PI*.5+t*.75;v.ball(heart[0]+Math.cos(a)*r,heart[1]+Math.sin(a)*r,heart[2],.069,.069,.046,col,0);}
    }
    for(let i=0;i<3;i++)toolModel(v,s,i);
    for(let i=0;i<Math.min(2,s.wave);i++){
      const a=slots[i],b=slots[i+1],lit=s.ball.layers.length>i;
      for(const side of [-1,1])v.line([a[0]+.25,.21,a[2]+side*.20],[b[0]-.25,.21,b[2]+side*.20],.050,lit?glow(seals[i].color):brass);
    }
    if(s.phase==='cast'){
      const u=clamp(s.elapsed/.83,0,1);v.ring(...castPoint,.15+u*.53,.043,glow(violet),'xy',20);
      const dest=destination(s);
      for(let i=0;i<11;i++){
        const f=(i+u)/11,p=lerp(castPoint,dest,f);p[1]+=.60*Math.sin(PI*f);
        v.ball(...p,.030,.030,.030,glow(violet),0);
      }
    }
    const station=slots[s.index],k=s.work,work=s.phase==='work';
    for(let j=0;j<2;j++){
      const side=j?1:-1,loc=win||lose?[side*1.45,0,1.45]:[
        station[0]+side*(j?1.45:1.04)+(work?k.x[j]*.42:0),.04,
        station[2]+(j?.22:.67)+(work?k.y[j]*.32:0)];
      if(!s.actorPos[j])s.actorPos[j]=loc.slice();
      const p=s.actorPos[j];
      const blend=1-Math.exp(-Math.min(.12,Math.max(0,s.clock-s.paintTime))*10);
      for(let axis=0;axis<3;axis++)p[axis]=mix(p[axis],loc[axis],blend);
      s.heroTip[j]=add(p,j?-.15:.13,1.45,.02);
      const pose=j?'channel':work&&k.id==='forge'?'hammer':'guard',charge=work&&s.holding[j];
      v.hero(j?'wand':'sword',{x:p[0],y:p[1],z:p[2],size:j?1.90:1.81,pose,
        action:Math.max(s.action[j],charge?.34:0),held:charge,face:win?'win':lose?'lose':s.action[j]>.04||charge?'action':'idle',
        ry:-side*.20,rz:side*(s.phase==='counter'?.20:.08),time:t+.15*j});
      if(!s.result&&(s.action[j]>.4||charge||s.counter[j]>.05)){
        const target=s.phase==='return'?s.ball.p:destination(s),f=s.action[j];
        if(j){const mid=lerp(s.heroTip[j],target,.54);mid[1]+=.19*Math.sin(t*14);
          v.line(s.heroTip[j],mid,.021+.017*f,glow(mint));v.line(mid,target,.025,glow(mint));}
        else v.ring(...target,.29+.17*(1-f),.027,glow(orange),'xy',12);
      }
      v.ring(p[0],.038,p[2],.32,.018,glow(j?mint:orange),'xz',14);
    }
    s.paintTime=s.clock;
    if(work&&s.pressure<2.65){
      const u=1-s.pressure/2.65,pos=destination(s);
      v.ring(pos[0],.045,pos[2],1.78-u*1.24,.035,glow(red),'xz',26);
      for(let i=0;i<4;i++){
        const a=i*PI*.5+t*2;v.ball(pos[0]+Math.cos(a)*(1.40-u*.82),pos[1]+1.45-u,pos[2]+Math.sin(a)*(1.40-u*.82),.070,.13,.070,glow(red),0);
      }
    }
    if(s.stamp){
      const u=(s.clock-s.stamp.time)/.37;
      if(u>=0&&u<1){
        const from=slots[s.stamp.station],seal=seals[s.stamp.station];
        const y=from[1]+.04+u*.92,r=.69-.32*u;
        v.ring(from[0],y,from[2],r,.042,glow(seal.color),'xz',seal.sides);
      }
    }
    landingLight(v,s);bolt(v,s);
    if(impact||win){
      const u=impact?s.elapsed/.68:clamp(s.resultAge,0,1);
      v.ring(...heart,.26+u*1.35,.048,glow(ivory),'xy',26);
      for(let i=0;i<14;i++){
        const a=i*2.4,r=.12+u*(.62+i%4*.18);
        v.ball(heart[0]+r*Math.cos(a),heart[1]+r*Math.sin(a)-u*u*.38,heart[2]+(i%3)*.16,.048,.066,.043,glow(i%2?gold:mint),0);
      }
    }
    v.end();ctx.save();window.Hell3D.present(ctx,canvas);if(showHud)hud(s,ctx);ctx.restore();
  }
  function aimTracks(k){
    const g=k.goal;
    switch(k.id){
      case 'rail':return [k.phase?[0,'y',g]:[1,'y',g]];
      case 'mirrors':return [[0,'y',g],[1,'y',-g*.67]];
      case 'volley':return k.phase===1?[[1,'x',g]]:[];
      case 'bridge':return [[1,'x',-g]];
      case 'hunt':return k.phase===2?[[1,'x',g+.12*Math.sin(k.t*2.6),k.aim+.06]]:[];
      case 'brew':return [[0,'x',g],[1,'x',g]];
      case 'siege':return k.phase?[[1,'y',g]]:[];
      case 'portrait':return [[1,'x',g]];
      case 'floe':return k.phase?[[1,'y',g]]:[Math.abs(k.x[0]-g)>k.width?[0,'x',g]:[0,'y',-g*.52]];
      case 'loom':return [[0,'y',(k.phase?-k.side:k.side)*.55]];
      case 'drill':case 'resonance':case 'magnet':return [[0,'x',g]];
      case 'parachute':return [[1,'x',g]];
      case 'safe':return k.charge>0?[[0,'x',g]]:[];
      case 'lanterns':return [[0,'x',g],[1,'y',-g]];
      case 'buoy':case 'peel':return [[0,'y',g]];
      default:return [];
    }
  }
  function aimGuides(c,k){
    const tracks=aimTracks(k);
    tracks.forEach(([player,axis,goal,radius],index)=>{
      const x=480+(index-(tracks.length-1)/2)*162,y=445,w=76;
      // A vertical axis is drawn vertically, with the same up/down sign as the controls.
      const vertical=axis==='y',span=vertical?22:w*.5,tolerance=radius??(player?k.aim:k.width);
      const value=k[axis][player],atTarget=norm(value,goal,tolerance);
      const position=n=>vertical?[x+14,y+n*span]:[x+13+n*span,y+6];
      const line=(a,b,stroke,width)=>{c.beginPath();c.moveTo(...position(a));c.lineTo(...position(b));c.strokeStyle=stroke;c.lineWidth=width;c.stroke();};
      line(-1,1,'#201f28',8);line(-1,1,'#83766c',2);
      line(Math.max(-1,goal-tolerance),Math.min(1,goal+tolerance),gold,7);
      const [px,py]=position(value),tint=player?mint:orange;
      c.beginPath();c.arc(px,py,atTarget?5.5:4.5,0,TAU);c.fillStyle=tint;c.fill();c.strokeStyle='#382c32';c.lineWidth=1.5;c.stroke();
      c.fillStyle=tint;c.font='bold 14px Galmuri11,monospace';c.textAlign='right';c.textBaseline='middle';c.lineWidth=3;c.strokeStyle='#231e28';
      const label=player?'2P':'1P',lx=x-(vertical?0:32);c.strokeText(label,lx,y+5);c.fillText(label,lx,y+5);
    });
  }
  function hud(s,c){
    const font=(size,bold=true)=>(bold?'bold ':'')+size+'px Galmuri11,"Malgun Gothic",sans-serif';
    function text(label,x,y,size,col,align='center'){
      c.fillStyle=col;c.font=font(size);c.textAlign=align;c.textBaseline='middle';c.fillText(label,x,y);
    }
    function plate(x,y,w,h,edge){
      c.beginPath();c.moveTo(x+8,y);c.lineTo(x+w-8,y);c.lineTo(x+w,y+8);c.lineTo(x+w,y+h-6);
      c.lineTo(x+w-6,y+h);c.lineTo(x+6,y+h);c.lineTo(x,y+h-6);c.lineTo(x,y+8);c.closePath();
      c.fillStyle='#191822ef';c.fill();c.strokeStyle=edge;c.lineWidth=1.6;c.stroke();
    }
    if(s.result)return;
    const work=s.phase==='work',k=s.work,lanes=s.wave+1;
    if(work)aimGuides(c,k);
    const width=136+80*lanes,left=(960-width)/2;
    plate(left,486,width,37,brass);
    text('마녀탄 '+lanes+' / 3',left+58,505,15,ivory);
    for(let j=0;j<lanes;j++){
      const x=left+120+j*80,active=j===s.index,stamped=j<s.ball.layers.length;
      const seal=seals[j],color=active||stamped?seal.color:'#9c8e87';
      c.beginPath();
      for(let v=0;v<seal.sides;v++){
        const a=-Math.PI*.5+v*TAU/seal.sides,px=x+Math.cos(a)*6.5,py=505+Math.sin(a)*6.5;
        if(v)c.lineTo(px,py);else c.moveTo(px,py);
      }
      c.closePath();c.lineWidth=1.8;c.strokeStyle=color;c.stroke();
      if(stamped){c.fillStyle=color;c.fill();}
      text(tags[s.route[j]][0],x+13,505,15,color,'left');
    }
    if(s.phase==='counter'||s.phase==='ward'||s.phase==='miss'){
      const counter=s.phase==='counter';
      const caption=counter?(opening(s)?'지금, 함께 반격!':'금빛 틈을 기다려!'):s.recover;
      c.font=font(19);const span=c.measureText(caption).width+32;
      plate(480-span/2,438,span,36,counter?gold:brass);
      text(caption,480,456,19,counter?gold:ivory);
    }
    const timingStep=work&&(k.id==='tram'?k.phase>0:k.id==='glass'||!k.phase);
    const band=timingStep&&goldBand(s,k);
    if(band){
      const x=371,y=465,w=218;c.fillStyle='#221d26';c.fillRect(x-2,y-2,w+4,10);
      c.fillStyle='#a67f42';c.fillRect(x+w*band[0],y,w*(band[1]-band[0]),6);
      c.fillStyle=ivory;c.fillRect(x+clamp(k.value,0,1)*w-2,y-3,4,12);
    }
  }
  function setup(route,mods={},showcase=false){
    const chosen=[];
    for(const room of route||[]){const id=typeof room==='string'?room:room?.id;if(tags[id]&&!chosen.includes(id))chosen.push(id);if(chosen.length===3)break;}
    for(const id of names){if(chosen.length>=3)break;if(!chosen.includes(id))chosen.push(id);}
    const duration=42+(mods.time||0)*2;
    const s={showcase,route:chosen,wave:showcase?2:0,index:0,birth:showcase?1:mods.seed!=null?mods.seed%3:Math.floor(Math.random()*3),clock:0,remaining:duration,paintTime:0,
      work:null,action:[0,0],holding:[false,false],actorPos:[null,null],heroTip:[null,null],counter:[0,0],
      speed:1+.10*(mods.speed||0),power:mods.power||0,magic:mods.magic||0,shield:mods.shield||0,
      ward:!!mods.ward,wardSpent:false,onWardUsed:mods.onWardUsed,wardFlash:0,flare:0,result:null,resultAge:0};
    return s;
  }
  function create(route,mods={}){
    const s=setup(route,mods),duration=s.remaining;
    wave(s);
    function react(result){if(result==='win'||result==='lose'){if(!s.result)s.resultAge=0;s.result=result;}}
    return {id:'fusion',name:'마녀의 역류',verb:'세 관문의 힘을 되돌려!',view:'CO-OP HELL · 마녀의 전장',duration,
      get wardSpent(){return s.wardSpent;},
      settled:()=>finalShot(s),
      hint(){if(s.phase==='work'){const [a,b]=help(s);return tags[s.work.id][0]+'　검은 '+a+' / 지팡이는 '+b;}
        return s.phase==='counter'?'금빛 틈에서 한 사람씩 눌러도 된다. 검은 SPACE, 지팡이는 ENTER.':(s.wave+1)+'번째 마녀탄 · '+s.route.slice(0,s.wave+1).map(id=>tags[id][0]).join(' → ');},
      cues(){
        if(s.phase==='work')return help(s);
        if(s.phase==='counter'){
          const ready=opening(s);
          return [s.counter[0]?'검 준비 완료':ready?'지금 SPACE':'금빛 틈에 SPACE',
            s.counter[1]?'지팡이 준비 완료':ready?'지금 ENTER':'금빛 틈에 ENTER'];
        }
        if(s.phase==='return'||s.phase==='impact')return ['반격탄 발사','마녀에게!'];
        const next=tags[s.route[s.index]][0];
        return [next+'에서 받기',next+'에 마법 준비'];
      },
      sword:'검으로 마녀탄을 가공하고 스페이스로 반격',wand:'마법으로 장치를 조작하고 ENTER로 함께 발사',
      tick(dt,i){
        if(s.result)return s.result;
        const committed=finalShot(s);
        const d=Math.min(clamp(Number(dt)||0,0,.10),committed?Infinity:s.remaining);
        if(!committed)s.remaining=Math.max(0,s.remaining-d);
        const outcome=step(s,d,i);if(!outcome&&s.remaining<=0&&!finalShot(s))react('lose');return s.result||undefined;
      },draw:(ctx,options)=>frame(s,ctx,options),react,
      celebrate(dt,ctx){const d=clamp(Number(dt)||0,0,.10);s.clock+=d;s.resultAge+=d;if(ctx)frame(s,ctx);},
      progress(){if(s.result==='win')return 1;const n=s.wave;
        return clamp((n*(n+1)*.5+n+s.ball.layers.length+(s.phase==='return'||s.phase==='impact'?.70:0))/9,0,.99);}
    };
  }
  function preview(route){
    const s=setup(route,{},true);wave(s);
    let carry=0,frameNumber=0;
    const held=[0,0],lastKeys=['',''];
    return {
      get done(){return !!s.result;},
      tick(dt){
        if(s.result)return;
        carry+=dt;
        while(carry>=.04&&!s.result){
          carry-=.04;frameNumber++;
          const paired=window.HellBossLessonInput(s,frameNumber);
          step(s,.04,paired);
          [paired.p1,paired.p2].forEach((p,i)=>{
            const names=[];if(p.x)names.push(i?(p.x<0?'←':'→'):(p.x<0?'A':'D'));
            if(p.y)names.push(i?(p.y<0?'↑':'↓'):(p.y<0?'W':'S'));
            if(p.held||p.action)names.push(i?'ENTER':'SPACE');
            if(names.length){lastKeys[i]=names.join(' + ');held[i]=.22;}else if((held[i]-=.04)<=0)lastKeys[i]='';
          });
        }
      },
      draw:(ctx,options)=>frame(s,ctx,options),keys:()=>lastKeys,
      cues(){return s.result?['세 힘이 담긴 탄','마녀에게 명중!']:s.phase==='work'?help(s):
        s.phase==='counter'?['금빛 틈에 함께 반격','왕좌를 향해 발사']:
        s.phase==='transfer'?[tags[s.route[s.index-1]][0]+'의 힘을 실었다',tags[s.route[s.index]][0]+'에서 받는다']:
        s.phase==='return'||s.phase==='impact'?['세 겹의 궤적을 따라','마녀에게 되돌아간다']:['첫 장치에서 탄 받기','탄이 도착할 곳을 봐요'];}
    };
  }
  window.HellFusionBoss=Object.freeze({preview,create});
})();
