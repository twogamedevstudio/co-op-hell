/* Each of these ten devices transforms the same travelling throne bolt. */
(() => {
  'use strict';
  const mint='#8cebd3',gold='#ffd17b',brass='#b48c60',iron='#495565',cream='#f4dec0',
    coral='#cf6663',teal='#488477',violet='#aa8fc0',navy='#384858';
  const glow=color=>({color,emissive:.78});
  const side=n=>n<0?'왼쪽':'오른쪽';
  const arrow=n=>n<0?'←':'→';
  const key=n=>n<0?'A':'D';
  const near=(value,target,width=.24)=>Math.abs(value-target)<width;
  const steer=(actual,goal)=>near(actual,goal,.11)?0:Math.sign(goal-actual);
  const beat=(time,phase=0)=>.5+.5*Math.sin(time*4.0+phase);
  function disk(d,x,y,z,r,c){d.tube([x,y,z-.035],[x,y,z+.035],r,r,c,16);}
  function rod(d,a,b,r,c){d.tube(a,b,r,r,c,8);}
  function dot(d,x,y,z,r,c){d.ball(x,y,z,r,r,r,c,0);}
  function targetDial(d,k){
    disk(d,0,.27,0,.35,navy);d.ring(0,.27,.055,.32,.032,brass,'xy',20);
    for(let i=-2;i<=2;i++){
      const a=i*.62,x=.265*Math.sin(a),y=.27+.265*Math.cos(a);
      dot(d,x,y,.069,.033,Math.sign(i)===(k?.side||1)&&Math.abs(i)===1&&k?.charge>0?glow(mint):cream);
    }
    const a=(k?.x[0]||0)*1.24;
    rod(d,[0,.27,.095],[Math.sin(a)*.25,.27+Math.cos(a)*.25,.095],.023,gold);
  }
  const devices = {
    parachute:{
      tag:['낙하산','satchel','#98dfcc',-.30,.62,-.21],
      tick(s,k,a,b){k.flags[1]=near(k.x[1],k.goal,k.aim);return k.flags[1]&&a.hit;},
      cue:k=>[k.flags[1]?'SPACE · 닻 내리기':'닻이 고리 위에 오면 SPACE',k.flags[1]?'방향키 떼기 · 고리 위에 정지':arrow(k.goal-k.x[1])+' 바람 · 금빛 고리로'],
      pilot(k,a,b,frame){b.x=steer(k.x[1],k.goal);a.action=k.flags[1]&&frame%4===0;},
      draw(d,k){
        const x=(k?.x[1]||0)*.31;d.ball(x,.48,0,.36,.19,.26,'#db806f',1);
        for(const j of [-1,1])rod(d,[x+j*.32,.44,.02],[x,.18,.04],.015,cream);
        rod(d,[x,.21,.035],[x,.06,.035],.025,brass);d.ring(x,.08,.04,.072,.018,brass,'xy',10);
        d.ring((k?.goal||.55)*.31,-.024,.04,.094,.021,glow(gold),'xz',12);
      }
    },
    skewer:{
      tag:['꼬치','torch','#f3a260',.28,.06,.47],
      tick(s,k,a,b){
        k.value=beat(k.t,k.offset);k.flags[0]=k.value>.43;
        if(!k.phase&&a.hit&&k.flags[0]){k.phase=1;k.tool=k.t;}
        k.flags[1]=k.phase&&k.t-k.tool>.28;return k.flags[1]&&b.hit;
      },
      cue:k=>[k.phase?'재료가 꽂혔다':k.flags[0]?'SPACE · 지금 꿰기':'재료가 불판 위에 오면 SPACE',k.flags[1]?'ENTER · 뒤집기':'꼬치가 금빛이면 ENTER'],
      pilot(k,a,b,f){a.action=!k.phase&&k.flags[0]&&f%4===0;b.action=k.flags[1]&&f%4===1;},
      draw(d,k){
        d.box(0,.055,.02,.91,.13,.48,iron);
        for(const x of [-.32,-.13,.08,.29]){dot(d,x,.17,.04,.098,glow(coral));rod(d,[x,.22,-.20],[x,.22,.22],.014,iron);}
        rod(d,[-.55,.36,.02],[.53,.36,.02],.026,cream);
        d.box(-.18+(k?.phase?0:.14*Math.sin((k?.t||0)*4)),.36,.02,.21,.17,.18,'#bc7158',0,0,.22);
        d.ball(.13,.36,.02,.105,.113,.11,k?.flags[1]?glow(gold):teal,0);
      }
    },
    marionette:{
      tag:['꼭두각시','gear','#daab7a',.14,.25,-.46],
      tick(s,k,a,b){
        if(!k.phase&&a.on&&b.hit){k.phase=1;k.tool=k.t;}
        return k.phase&&k.t-k.tool>.17&&b.on&&a.hit;
      },
      cue:k=>k.phase?['SPACE · 검의 발 내딛기','ENTER 꾹 · 발 받치기']:['SPACE 꾹 · 발 받치기','ENTER · 지팡이 발 내딛기'],
      pilot(k,a,b,f){if(!k.phase){a.held=true;b.action=f%5===1;}else{b.held=true;a.action=k.t-k.tool>.17&&f%5===3;}},
      draw(d,k){
        rod(d,[-.37,.67,0],[.37,.67,0],.028,brass);d.ball(0,.39,0,.12,.14,.10,'#aa7561',0);
        dot(d,0,.55,0,.081,cream);
        for(const i of [-1,1]){const up=k?.on[i<0?0:1]?.085:0,x=i*.22,y=.12+up;
          rod(d,[i*.10,.37,0],[x,y,.11],.045,'#a87961');d.ball(x,y,.11,.13,.061,.09,i<0?coral:teal,0);
          rod(d,[i*.29,.67,.05],[x,y+.05,.11],.009,cream);}
      }
    },
    magnet:{
      tag:['극성 집게','gear','#91cbd7',.54,-.23,.50],
      tick(s,k,a,b,dt){
        if(b.hit&&(!k.armed||k.t-k.tool>.48)){k.armed=true;k.phase=1-k.phase;k.tool=k.t;}
        const destination=k.phase?k.goal:-k.goal,delta=destination-k.value;
        if(k.armed)k.value+=Math.sign(delta)*Math.min(Math.abs(delta),dt*1.65);
        k.flags=[near(k.x[0],k.goal,k.width),near(k.value,k.goal,.15)&&near(k.x[0],k.value,.30)];
        return k.flags[0]&&k.flags[1]&&a.hit;
      },
      cue:k=>[k.flags[0]?(k.flags[1]?'SPACE · 철구 잡기':'집게 고정 · 철구 기다리기'):key(k.goal-k.x[0])+' · 금빛 홈으로',k.phase?'극성 유지':'ENTER · 극성 뒤집기'],
      pilot(k,a,b,f){b.action=!k.phase&&f%5===1;a.x=steer(k.x[0],k.goal);a.action=k.flags[1]&&k.flags[0]&&f%5===3;},
      draw(d,k){
        for(const j of [-1,1]){d.box(j*.28,.22,0,.16,.39,.18,j<0?coral:teal);d.box(j*.28,.45,0,.16,.09,.18,cream);}
        d.box(0,.065,0,.67,.12,.18,iron);dot(d,(k?.value||0)*.37,.34,.13,.105,'#99abb3');
        if(k)d.ring(k.goal*.37,.18,.12,.105,.014,glow(gold),'xz',12);
        const x=(k?.x[0]||0)*.37;
        for(const j of [-1,1])rod(d,[x+j*.055,.55,.19],[x+j*.12,.39,.19],.022,brass);
      }
    },
    sneeze:{
      tag:['용의 코','feather','#8dcc99',-.25,.52,.34],
      tick(s,k,a,b,dt){
        if(!a.on){k.armed=false;k.value=0;}else if(beat(k.t,k.offset)>.32)k.armed=true;
        k.flags=[k.armed,k.facing[1]===k.side&&b.on];
        if(k.flags[0]&&k.flags[1])k.value+=dt*1.9;return k.value>=1;
      },
      cue:k=>[k.armed?'SPACE 꾹 · 턱 받치기':'입이 열리면 SPACE 꾹',arrow(k.side)+' + ENTER 꾹 · '+side(k.side)+' 콧구멍'],
      pilot(k,a,b){a.held=true;b.x=k.side;b.held=k.armed;},
      draw(d,k){
        d.ball(0,.29,-.02,.39,.23,.29,teal,1);d.ball(0,k?.armed?.08:.15,.13,.30,.07,.20,'#94a677',0);
        for(const j of [-1,1]){dot(d,j*.16,.35,.23,.050,k&&j===k.side?glow(gold):navy);
          d.tube([j*.23,.40,-.10],[j*.33,.67,-.13],.071,.008,cream,7);}
      }
    },
    buoy:{
      tag:['잠수종','bell','#86cacf',.37,-.34,.15],
      tick(s,k,a,b){if(!k.phase&&b.hit){k.phase=1;k.tool=k.t;}
        k.flags[0]=near(k.y[0],k.goal,k.width);return k.phase&&k.flags[0]&&k.t-k.tool>.35&&b.hit;},
      cue:k=>[k.flags[0]?'수심 유지':(k.goal<k.y[0]?'W':'S')+' · 해파리 깊이로',!k.phase?'ENTER · 음파 보내기':k.t-k.tool<=.35?'음파가 돌아오는 중':k.flags[0]?'ENTER · 그물 닫기':'그물 높이 맞추기'],
      pilot(k,a,b,f){a.y=steer(k.y[0],k.goal);b.action=(!k.phase||k.flags[0])&&f%6===1;},
      draw(d,k){
        const y=.25-(k?.y[0]||0)*.15;d.ball(-.12,y,0,.30,.19,.17,'#c69c51',1);
        disk(d,-.12,y,.151,.087,teal);rod(d,[-.02,y+.11,0],[-.02,y+.29,0],.033,brass);
        d.ring(.24,y,.015,.23,.026,cream,'yz',12);
        for(let j=0;j<6;j++){const a=j*Math.PI/3;rod(d,[.22,y+.23*Math.sin(a),.23*Math.cos(a)],[.42,y,0],.012,mint);}
      }
    },
    peel:{
      tag:['과일 깎개','pumpkin','#e6b475',-.13,.12,.62],
      tick(s,k,a,b,dt){
        k.flags[0]=near(k.y[0],k.goal,k.width);
        if(!k.phase&&k.flags[0]&&a.on&&b.on){k.value+=dt*2.1;if(k.value>=1)k.phase=1;}
        return k.phase&&k.flags[0]&&!b.on&&a.hit;
      },
      cue:k=>[k.phase?'손 뗐다 SPACE · 매듭 자르기':(k.flags[0]?'SPACE 꾹 · 칼 대기':(k.goal<k.y[0]?'W':'S')+' · 띠 높이로'),k.phase?'ENTER 떼기 · 회전 멈춤':'ENTER 꾹 · 과일 돌리기'],
      pilot(k,a,b,f){a.y=steer(k.y[0],k.goal);b.held=!k.phase;a.held=!k.phase;a.action=k.phase&&f%5===0;},
      draw(d,k){
        d.ball(0,.31,0,.28,.30,.25,'#e0a356',1);
        const t=k?.value||0;for(let j=0;j<12;j++){const a=j*.50+t*2,b=a+.5;
          rod(d,[.28*Math.cos(a),.18+j*.021,.26*Math.sin(a)],[.28*Math.cos(b),.20+j*.021,.26*Math.sin(b)],.020,cream);}
        rod(d,[.4,.25-(k?.y[0]||0)*.14,.12],[.20,.27-(k?.y[0]||0)*.14,.12],.034,iron);
        rod(d,[0,.56,0],[.045,.67,0],.023,teal);
      }
    },
    safe:{
      tag:['청음 나팔','padlock','#a2d8ca',.37,-.06,.44],
      tick(s,k,a,b,dt){if(b.hit)k.charge=2.25;else k.charge=Math.max(0,k.charge-dt);
        k.flags[0]=k.charge>0&&near(k.x[0],k.goal,k.width);return k.flags[0]&&a.hit;},
      cue:k=>[k.charge<=0?'밝아질 눈금 보기':k.flags[0]?'SPACE · 눈금 잠그기':key(k.goal-k.x[0])+' · 빛난 눈금으로','ENTER · 나팔로 눈금 찾기'],
      pilot(k,a,b,f){b.action=k.charge<.35&&f%5===0;a.x=steer(k.x[0],k.goal);a.action=k.flags[0]&&f%5===2;},
      draw(d,k){targetDial(d,k);d.tube([-.32,.12,-.02],[-.50,.40,.04],.04,.15,brass,10);}
    },
    suture:{
      tag:['자수 북','satchel','#dc96a6',-.11,.20,-.48],
      tick(s,k,a,b,dt){
        k.flags[1]=b.on&&b.y*k.side>.1;
        if(k.flags[1]&&a.x*k.side>.1)k.value+=dt*2;
        return k.value>=1;},
      cue:k=>[key(k.side)+' 꾹 · 북 밀기',(k.side<0?'↑':'↓')+' + ENTER 꾹 · 천 고정'],
      pilot(k,a,b){b.y=k.side;b.held=true;a.x=k.side;},
      draw(d,k){
        const gap=k?.flags[1]?.022:.085;
        for(const j of [-1,1]){d.box(j*(.19+gap),.30,0,.37,.45,.055,j<0?'#934d68':'#61658d');}
        const n=Math.floor(Math.min(1,k?.value||0)*4);for(let j=0;j<n;j++)
          rod(d,[-.075,.14+j*.081,.055],[.075,.20+j*.081,.055],.016,gold);
        d.ball((k?.side||1)*((k?.value||0)-.5)*.52,.34,.09,.18,.042,.043,cream,0);
      }
    },
    hatch:{
      tag:['부화로','torch','#f4a173',-.15,.46,.22],
      tick(s,k,a,b,dt){k.charge=Math.max(0,Math.min(1,k.charge+dt*(a.x*k.side>.1?2.7:-.9)));
        k.flags[0]=k.charge>.70;return k.flags[0]&&b.hit;},
      cue:k=>[key(k.side)+' 꾹 · 금 간 쪽으로',k.flags[0]?'지금 ENTER · 온기 보내기':'균열이 빛나면 ENTER'],
      pilot(k,a,b,f){a.x=k.side;b.action=k.flags[0]&&f%5===3;},
      draw(d,k){
        d.ring(0,.074,0,.33,.045,brass,'xz',14);
        d.group({rz:-(k?.side||1)*(k?.charge||0)*.27},()=>{
          d.ball(0,.32,0,.24,.32,.22,'#f5d9ae',1);
          const j=k?.side||1,c=k?.flags[0]?glow(gold):'#835e67';
          rod(d,[j*.035,.43,.192],[j*.135,.34,.19],.020,c);
          rod(d,[j*.135,.34,.19],[j*.085,.26,.20],.020,c);
        });
      }
    }
  };
  window.HellFairDevices=Object.freeze(devices);
})();
