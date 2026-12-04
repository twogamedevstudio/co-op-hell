/* Five two-player chambers. Coordinates inside each drawing are local to its stage. */
(() => {
  'use strict';
  const TAU=2*Math.PI,PI=Math.PI;
  const gold='#ffd37e',brass='#ab7449',cream='#fff1d5',surge='#72eedb',orange='#ff9c63',rose='#ed8584',
    plum='#51384e',wood='#805448',iron='#4e4958',ice='#8ccbd8',deep='#395c79';
  const mix=(a,b,t)=>a+(b-a)*t, stop=(v,a,b)=>Math.max(a,Math.min(b,v));
  const down=i=>!!(i.held||i.action);
  const choose=(i,prior)=>i.x<-.25?0:i.x>.25?2:Math.abs(i.y||0)>.25?1:prior;
  function actorPair(s,h){s.a=h.actor(285,335);s.b=h.actor(675,335);}
  function count(f,text){
    f.hud.push(c=>{
      c.save();c.font='bold 15px Galmuri11,"Malgun Gothic",sans-serif';const width=c.measureText(text).width+28;
      const x=(960-width)/2;c.fillStyle='#201d2a';c.fillRect(x,466,width,28);c.fillStyle=brass;c.fillRect(x+2,467,width-4,2);
      c.fillStyle=cream;c.textAlign='center';c.textBaseline='middle';c.fillText(text,480,482);c.restore();
    });
  }
  function gauge(f,value,lo,hi){
    f.hud.push(c=>{
      c.fillStyle='#282132';c.fillRect(365,100,230,15);c.fillStyle=iron;c.fillRect(369,104,222,7);
      c.fillStyle=gold;c.fillRect(369+lo*222,104,(hi-lo)*222,7);c.fillStyle=cream;c.fillRect(368+stop(value,0,1)*222,101,3,13);
    });
  }
  function rim(f,x,y,z,r,thickness,col,n=10){
    f.v.ink.tube([x,y-thickness/2,z],[x,y+thickness/2,z],r,r,col,n);
  }
  function skirt(f,x,y,z,profile,palette,segments=12){
    const p=[],faces=[[],[],[]];for(const [height,r] of profile)for(let k=0;k<segments;k++){
      const a=k*TAU/segments;p.push([x+Math.cos(a)*r,y+height,z+Math.sin(a)*r]);
    }
    for(let j=0;j<profile.length-1;j++)for(let k=0;k<segments;k++){
      const a=j*segments+k,b=j*segments+(k+1)%segments;
      faces[(k+Math.floor(j/2))%3].push([a,b,b+segments,a+segments]);
    }
    faces.forEach((v,i)=>f.v.ink.mesh(p,v,palette[i]));
  }
  function aimingFrame(f,x,y,z,w,h,col){
    for(const sx of [-1,1])for(const sy of [-1,1]){
      const p=[x+w*sx,y+h*sy,z];
      f.line(p,[p[0]-.24*sx,p[1],z],.028,col);f.line(p,[p[0],p[1]-.24*sy,z],.028,col);
    }
  }
  function triangle(f,pts,col){f.v.ink.mesh(pts,[[0,1,2]],col);}

  const siegeY=s=>(s.n===0?s.high:!s.high)?2.63+.18*Math.sin(s.clock*2.2):1.32+.14*Math.sin(s.clock*2.6);
  function siegeAligned(s){return s.travel>=.88&&Math.abs(shotPoint(s)[1]-siegeY(s))<=.49+s.magic*.035;}
  function shotPoint(s){
    const u=stop(s.travel,0,1);
    return [mix(-2.82,3.45,u),mix(1.57,1.74,u)+Math.sin(PI*u)*.68+s.pitch,.06];
  }
  const siege={
    id:'siege',name:'통통 성벽 격파단',view:'성벽 횡단면',layout:'side',verb:'성벽에 한 방!',
    sword:'스페이스를 꾹 눌러 금빛까지 당기고 떼서 발사',wand:'↑·↓로 탄을 문장 높이에 맞춘 뒤 ENTER를 눌러 폭발',duration:9,
    theme:'rail',camera:{eye:[.4,3.5,12.1],target:[0,1.68,-.05],fov:35},poses:['charge','cast'],trophy:'boulder',
    init(s,h){actorPair(s,h);s.phase='load';s.coil=0;s.pulling=false;s.travel=0;s.pitch=0;s.n=0;s.age=0;s.high=h.rand(0,1)>.5;},
    tick(s,i,dt,h){
      s.age+=dt;
      if(s.phase==='load'){
        if(down(i.p1)){s.pulling=true;s.coil=Math.min(1,s.coil+dt*(1.24+.10*s.power));}
        else if(s.pulling){
          s.pulling=false;
          if(s.coil>=.48){s.phase='flight';s.travel=0;s.pitch=0;s.age=0;s.aligned=false;h.note(0);}
          else{h.hit(s,s.a,orange,'끝까지!',5);s.coil=0;}
        }
      }else if(s.phase==='flight'){
        s.travel=Math.min(1,s.travel+dt*.90);
        const nearTarget=Math.abs(shotPoint(s)[1]-siegeY(s))<.68;
        const rate=s.travel>.70&&nearTarget?.90:2.8;
        s.pitch=stop(s.pitch-(i.p2.y||0)*dt*(rate+s.magic*.10),-1.35,1.55);
        const p=shotPoint(s);
        s.aligned=siegeAligned(s);
        if(i.p2.action&&s.travel>=.88){
          if(s.aligned){
            h.hit(s,h.at(735,244),gold,'와르르!');h.note(2);
            s.n++;s.phase='tumble';s.age=0;s.impactY=p[1];
          }else h.hit(s,s.b,surge,'높이를 맞춰!',4);
        }
      }else if(s.age>.38){
        if(s.n===2)return 'win';s.phase='load';s.coil=0;s.age=0;
      }
    },
    settled:s=>s.n===2,
    progress:s=>(s.n+(s.phase==='load'?s.coil*.16:s.phase==='flight'?.26+.29*s.travel:0))/2,
    draw(f){
      const s=f.s,x=-3.13;f.box([x,.16,-.08],2.52,.27,1.19,wood);
      for(const z of [-.53,.50]){
        for(const ax of [-.86,.86]){f.v.ink.tube([x+ax,.29,z-.09],[x+ax,.29,z+.09],.31,.31,iron,9);f.orb([x+ax,.29,z+.1],.105,brass);}
        f.line([x-.83,.34,z],[x+.06,1.37,z],.106,wood);f.line([x+.06,1.37,z],[x+.89,.34,z],.106,wood);
      }
      const tilt=s.phase==='load'?.92-s.coil*1.04:1.22,arm=[x+1.14*Math.cos(tilt),1.34+1.14*Math.sin(tilt),.02],
        tail=[x-.83*Math.cos(tilt),1.34-.83*Math.sin(tilt),.02];
      f.line(tail,arm,.112,brass);f.line([tail[0],tail[1],.02],[x-.93,.45,.02],.026,cream);
      f.v.ball(...arm,.25,.10,.23,wood);if(s.phase==='load')f.model('boulder',[arm[0],arm[1]+.19,.04],.59,{ry:s.clock*.24});
      skirt(f,4.58,.02,-1.03,[[0,.72],[.19,.76],[.37,.61],[2.51,.55],[2.68,.70],[2.87,.72]],
        ['#756779','#8e7887','#a89090'],9);
      for(let k=0;k<7;k++){
        const a=k*TAU/7;f.v.ink.box(4.58+Math.cos(a)*.61,2.99,-1.03+Math.sin(a)*.61,.30,.28,.22,'#9d8998',0,-a,0);
      }
      f.line([4.58,2.74,-1.05],[4.58,3.72,-1.05],.034,brass);
      triangle(f,[[4.58,3.63,-1.05],[5.14,3.52,-1.02],[4.58,3.32,-1.05]],'#bd5261');
      for(let row=0;row<5;row++)for(let j=0;j<3;j++){
        if(j===0&&row>1&&((s.n===2)||(s.n===1&&row===(s.high?3:2))))continue;
        f.box([3.53+j*.52+(row%2)*.13,.28+row*.48,-.52],.50,.45,.88,(row+j)%2?'#968190':'#766c82');
      }
      for(let k=0;k<3;k++)f.box([3.57+k*.57,2.61,-.55],.33,.4,.8,iron);
      if(s.phase!=='tumble'){
        const y=siegeY(s);f.v.ball(3.53,y,.04,.58,.47,.17,brass);
        f.model('target',[3.53,y,.19],.94,{ry:-.06});f.ring([3.53,y,.17],.53,gold,'xy',.03);
      }else for(let k=0;k<7;k++){
        const t=s.age,z=.14+Math.cos(k*5)*t*1.48;
        f.v.ink.box(3.48+Math.sin(k*9)*t*2.55,s.impactY+t*(2.5+k%3)-9*t*t,z,.24,.18,.27,'#b18b84',t*6,k*.7,t*(k-3));
      }
      if(s.phase==='flight'){
        const p=shotPoint(s);f.model('boulder',p,.88,{rz:-s.travel*7});f.ring(p,.41,s.aligned?gold:surge,'xy',s.aligned?.048:.028);
        f.dashes([p[0]-.62,p[1]-.06,.01],p,3,gold,.037);
      }
      f.hero(0,[-4.46,.06,.86],1.74,{rz:.20+s.coil*.22});f.hero(1,[.64,.08,.74],1.74);
      f.top(s.phase==='load'?(s.coil>=.48?'1P · 손을 떼서 발사!':'1P · 스페이스를 꾹 당겨!'):s.phase==='flight'?
        (s.aligned?'2P · 금빛! ENTER를 눌러 폭발':'2P · ↑↓로 과녁 높이에 맞춰!'):'성벽 명중!',s.phase==='flight'?surge:gold);
      if(s.phase==='load')gauge(f,s.coil,.48,1);count(f,'성벽 '+s.n+' / 2');
    }
  };

  const poses=['왼쪽 기울기','꼿꼿이','오른쪽 기울기'],pkeys=['A','W','D'];
  function ghostX(s){return s.subjectX??((s.n===0?s.side:-s.side)*1.48+.43*Math.sin(s.clock*1.55+s.offset));}
  const portrait={
    id:'portrait',name:'유령 기념사진관',view:'카메라 뷰파인더',layout:'first',verb:'포즈 맞춰, 찰칵!',
    sword:'A·W·D로 포즈를 고르고 스페이스로 자세 고정',wand:'←·→로 사진틀을 유령 얼굴에 맞추고 ENTER 촬영',duration:8.5,
    theme:'stage',camera:{eye:[0,2.46,9.63],target:[0,1.65,-.20],fov:37},poses:['guard','cast'],trophy:'mirror',
    init(s,h){actorPair(s,h);s.n=0;s.side=h.rand(0,1)<.5?-1:1;s.offset=h.rand(0,TAU);s.wanted=Math.floor(h.rand(0,3));
      s.nextPose=(s.wanted+1+Math.floor(h.rand(0,2)))%3;s.pose=1;s.focus=0;s.steady=0;s.snap=0;},
    tick(s,i,dt,h){
      if(s.snap>0){s.snap=Math.max(0,s.snap-dt);if(s.snap===0&&s.n===2)return 'win';return;}
      s.pose=choose(i.p1,s.pose);
      s.steady=s.pose===s.wanted&&down(i.p1)?Math.min(.65,s.steady+dt):0;
      if(s.steady>.1)s.subjectX=ghostX(s);else s.subjectX=null;
      const nearFace=Math.abs(s.focus-ghostX(s))<.91;
      s.focus=stop(s.focus+(i.p2.x||0)*dt*(nearFace?1.08:3.45+.2*s.magic),-2.52,2.52);
      s.framed=Math.abs(s.focus-ghostX(s))<=.60+s.magic*.04;
      if(i.p2.action){
        if(s.steady>.1&&s.framed){
          h.note(2);s.lastSubject=ghostX(s);s.n++;s.snap=.38;s.steady=0;s.subjectX=null;s.framed=false;
          s.wanted=s.nextPose;
        }else h.hit(s,s.b,surge,s.steady<=.1?'포즈부터!':'얼굴을 가운데!',4);
      }
    },
    settled:s=>s.n===2,
    progress:s=>(s.n+(s.steady>.1?.22:0))/2,
    draw(f){
      const s=f.s,g=s.snap>0?s.lastSubject:ghostX(s),angle=(s.pose-1)*.40;
      f.box([0,.15,-.38],7.43,.29,2.09,'#653847');
      for(const x of [-3.35,3.35]){
        f.line([x,.05,-1.08],[x,3.61,-1.08],.056,brass);
        for(let k=0;k<5;k++)f.v.ball(x+(.10*k-.2),2.00,-1.01+.045*(k%2),.18,1.49,.19,k%2?'#9e5364':'#633d56');
      }
      f.line([-3.35,3.55,-1.08],[3.35,3.55,-1.08],.06,brass);
      for(let j=0;j<7;j++){
        const x=-2.65+j*.88;triangle(f,[[x-.27,3.46,-1.05],[x+.27,3.46,-1.05],[x,3.03+(j%2)*.10,-1.02]],j%2?'#d7a979':'#b66b76');
      }
      f.model('ghost',[g,1.63,-.30],1.78,{ry:-.15,rz:s.steady?(s.pose-1)*.31:.08*Math.sin(s.clock*3)});
      f.model('coin',[g+.50,2.19,-.10],.28,{ry:s.clock*1.45});
      aimingFrame(f,s.focus,1.84,.06,.74,.78,s.framed&&s.steady>.1?gold:surge);
      // The brass field camera has a leather bellows and splayed studio tripod.
      const cam=2.13;
      for(const [x,z] of [[-.31,.34],[.32,.26],[.13,-.31]])f.line([cam,.98,.78],[cam+x,.16,.78+z],.03,brass);
      f.box([cam,1.27,.77],.41,.42,.37,wood);
      for(let j=0;j<3;j++)f.box([cam-.19-j*.07,1.28,.77],.09,.29-j*.025,.31-j*.025,j%2?iron:'#302b39');
      f.v.ink.tube([cam-.34,1.28,.77],[cam-.50,1.28,.77],.112,.146,brass,9);
      f.hero(0,[-2.72,.15,.78],1.77,{rz:angle});f.hero(1,[2.69,.17,.77],1.65,{rz:-.06});
      f.top(s.snap>0?'찰칵!':s.steady>.1?(s.framed?'2P · 금빛 틀! ENTER로 촬영':'2P · ←→로 얼굴에 틀 맞추기'):'1P · '+pkeys[s.wanted]+'로 '+poses[s.wanted]+' + 스페이스!',s.steady>.1?surge:gold);
      count(f,'기념사진 '+s.n+' / 2');
      f.hud.push(c=>{
        c.save();c.strokeStyle='#b1b7aa';c.lineWidth=2;
        for(const sx of [-1,1])for(const sy of [-1,1]){const x=480+sx*420,y=279+sy*180;c.beginPath();c.moveTo(x-sx*26,y);c.lineTo(x,y);c.lineTo(x,y-sy*21);c.stroke();}
        if(s.snap>.26){c.globalAlpha=(s.snap-.26)*3.75;c.fillStyle=cream;c.fillRect(0,0,960,540);}c.restore();
      });
    }
  };

  function glassTarget(s){return s.n===0?.74:.43;}
  function glassSkin(f,breadth,neck,rotation){
    const p=[],faces=[[],[],[]],points=[[-1.45,.13],[-1.17,.22],[-.92,.82*breadth],[-.60,breadth],
      [-.15,.91*breadth],[.17,.66*breadth],[.39,neck],[.71,neck*.92],[.83,neck*1.11]],segments=12;
    for(const [x,r] of points)for(let k=0;k<segments;k++){
      const a=k*TAU/segments+rotation;p.push([x,1.72+Math.sin(a)*r,Math.cos(a)*r]);
    }
    for(let j=0;j<points.length-1;j++)for(let k=0;k<segments;k++){
      const a=j*segments+k,b=j*segments+(k+1)%segments;
      faces[(k+(j<2?1:0))%3].push([a,b,b+segments,a+segments]);
    }
    faces.forEach((inds,i)=>f.v.ink.mesh(p,inds,[{color:'#d1ebc2',emissive:.27},{color:'#58bcaf',emissive:.15},'#399a9e'][i]));
    f.ring([.83,1.72,0],neck*1.11,gold,'yz',.030);
    for(const x of [-.85,-.68])f.ring([x,1.72,0],breadth*(x<-.8?.86:.98),'#efbf80','yz',.019);
  }
  const glass={
    id:'glass',name:'별빛 유리공방',view:'작업대 옆면',layout:'bench',verb:'불어서 빚어!',
    sword:'화살표에 맞춰 A나 D로 파이프 돌리기. 불기가 끝나면 스페이스로 틀 닫기',wand:'검이 돌리는 동안 ENTER를 꾹 눌러 불고 금빛 크기에서 떼기',duration:9.5,
    theme:'forge',camera:{eye:[1.7,3.37,10.5],target:[-.10,1.48,0],fov:36},poses:['hammer','channel'],trophy:'crystal',
    init(s,h){actorPair(s,h);s.n=0;s.phase='blow';s.size=.12;s.turn=0;s.spin=h.rand(0,1)<.5?-1:1;s.rolling=false;s.heldAir=false;s.age=0;},
    tick(s,i,dt,h){
      const air=down(i.p2);s.age+=dt;
      if(s.phase==='blow'){
        s.rolling=(i.p1.x||0)*s.spin>.24;s.turn+=(i.p1.x||0)*dt*4.0;
        if(s.rolling && air)s.size=Math.min(1.06,s.size+dt*(Math.abs(s.size-glassTarget(s))<.15?.27:.62+.035*s.magic));
        if(s.heldAir&&!air){
          if(Math.abs(s.size-glassTarget(s))<.135+s.magic*.014){
            s.phase='press';s.age=0;h.note(1);
          }else if(s.size>glassTarget(s)){s.size=.15;h.hit(s,s.b,rose,'다시 한숨!',4);}
        }
        s.heldAir=air;
      }else if(s.phase==='press'&&i.p1.action){
        s.n++;s.phase='mold';s.age=0;h.note(0);
      }else if(s.phase==='mold'&&s.age>.35){
        if(s.n===2)return 'win';s.spin=-s.spin;s.phase='blow';s.size=.11;s.heldAir=false;
      }
    },
    settled:s=>s.n===2,
    progress:s=>(s.n+(s.phase==='press'?.78:s.phase==='blow'?.55*stop(s.size/glassTarget(s),0,1):0))/2,
    draw(f){
      const s=f.s,target=glassTarget(s),breadth=s.n===0?.30+s.size*.90:.96,neck=s.n===0?.16:.11+s.size*.54;
      f.box([-.07,.40,-.13],5.34,.78,1.33,wood);
      f.box([-.07,.84,-.13],5.54,.15,1.55,iron);
      for(const x of [-2.20,1.63]){f.box([x,1.09,0],.17,.45,.62,brass);f.box([x,1.33,0],.48,.09,.48,brass);}
      f.line([-2.90,1.72,0],[-1.34,1.72,0],.094,iron);
      for(let i=0;i<4;i++)f.ring([-2.65+i*.24,1.72,0],.108,brass,'yz',.027);
      const y=1.72;glassSkin(f,breadth,neck,s.turn);
      const a=s.turn*.24+.66,glint=(x,r)=>[x,y+Math.sin(a)*r,Math.cos(a)*r];
      f.line(glint(-.88,breadth*.86),glint(-.62,breadth*1.006),.019,'#e7f7de');
      f.line(glint(-.62,breadth*1.006),glint(-.34,breadth*.97),.014,'#d5f8e6');
      if(s.phase==='blow'){
        const x=s.n===0?-.60:.63,r=s.n===0?.30+target*.90:.11+target*.54;
        for(let j=0;j<14;j++){
          const a=j*TAU/14,b=(j+.61)*TAU/14;f.line([x,y+Math.sin(a)*r,Math.cos(a)*r],[x,y+Math.sin(b)*r,Math.cos(b)*r],.026,gold);
        }
        if(s.rolling&&s.heldAir)for(let j=0;j<5;j++){
          const u=(s.clock*1.28+j/5)%1;f.orb([mix(2.18,.86,u),y+.14*Math.sin(PI*u),.06],.037+.032*u,surge);
        }
      }
      const jaw=s.phase==='mold'?Math.min(1,s.age*6):0;
      for(const side of [-1,1])f.v.ink.box(.18,.95+jaw*.17,side*(.73-jaw*.25),1.55,.28,.17,brass,-side*(.30+.57*jaw),0,0);
      f.hero(0,[-3.12,.01,.91],1.90,{rz:s.rolling?.16*Math.sin(s.turn):.13});
      f.hero(1,[2.82,.04,.64],1.79,{rz:s.heldAir?.24:0});
      const tolerance=.135+s.magic*.014,ready=Math.abs(s.size-target)<tolerance;
      f.top(s.phase==='mold'?'틀에 쏙!':s.phase==='press'?'1P · 스페이스로 틀 닫기!':ready?'2P · 금빛 크기! ENTER를 떼!':
        s.size>target?'2P · 너무 커! ENTER를 떼고 다시 불어!':'1P '+(s.spin<0?'A ←':'D →')+' 돌리기  +  2P ENTER 꾹 불기!',s.phase==='press'?orange:surge);
      if(s.phase==='blow')gauge(f,s.size,target-tolerance,target+tolerance);count(f,s.n===0?'몸통 빚기  1 / 2':'목 빚기  2 / 2');
    }
  };

  const badges=['달','별','왕관'],inks=['#f4c175','#7ddbcf','#df84a0'],p2keys=['←','↑','→'];
  function badge(f,id,x,y,z,r){
    const to=p=>[x+p[0]*r,y+p[1]*r,z];
    if(id===0){
      const outer=[],inner=[];
      for(let k=0;k<=9;k++){const a=.29*PI+k*1.46*PI/9;outer.push(to([Math.cos(a),Math.sin(a)]));}
      for(let k=0;k<=9;k++){const u=k/9;inner.push(to([mix(Math.cos(.29*PI),Math.cos(1.75*PI),u)-.86*Math.sin(PI*u),mix(Math.sin(.29*PI),Math.sin(1.75*PI),u)]));}
      const pts=[...outer,...inner],faces=[];for(let k=0;k<9;k++)faces.push([k,k+1,k+11,k+10]);
      f.v.ink.mesh(pts,faces,inks[id]);return;
    }
    const outline=id===1?Array.from({length:10},(_,j)=>{const a=PI/2+j*TAU/10,b=j%2?.47:1;return [Math.cos(a)*b,Math.sin(a)*b];}):
      [[-.92,.58],[-.43,-.01],[0,.82],[.43,-.01],[.92,.58],[.71,-.65],[-.71,-.65]];
    const center=to([0,id===1?0:-.25]);center[2]+=.037;
    for(let i=0;i<outline.length;i++)triangle(f,[center,to(outline[i]),to(outline[(i+1)%outline.length])],i%3===0&&id===2?'#ffd6b1':inks[id]);
  }
  function envelope(f,p,scale,id,stamped){
    const [x,y,z]=p,w=scale;f.box(p,w*1.54,w*.92,.085,'#edded0');
    f.line([x-.72*w,y+.39*w,z+.052],[x,y-.12*w,z+.052],.018,brass);
    f.line([x,y-.12*w,z+.052],[x+.72*w,y+.39*w,z+.052],.018,brass);
    f.v.ball(x,y+.034*w,z+.085,.238*w,.238*w,.049,stamped?plum:'#9b7966');badge(f,id,x,y+.037*w,z+.145,.166*w);
  }
  function stampOrder(h){
    const a=Math.floor(h.rand(0,3)),dir=h.rand(0,1)>.5?1:2;return [a,(a+dir)%3,(a+2*dir)%3];
  }
  const post={
    id:'post',name:'한밤의 우체국',view:'분류대 정면',layout:'table',verb:'찍어서 부쳐!',
    sword:'A·W·D에서 봉투의 달·별·왕관과 같은 도장을 골라 스페이스',wand:'←·↑·→로 같은 문장의 우편함을 고른 다음 ENTER 발송',duration:9,
    theme:'vault',camera:{eye:[0,3.65,11.29],target:[0,1.61,-.08],fov:36},poses:['hammer','cast'],trophy:'satchel',
    init(s,h){actorPair(s,h);s.addr=stampOrder(h);s.slots=stampOrder(h);if(s.slots.every((v,k)=>v===k))s.slots.push(s.slots.shift());
      s.n=0;s.phase='stamp';s.die=1;s.slot=1;s.age=0;},
    tick(s,i,dt,h){
      s.die=choose(i.p1,s.die);s.slot=choose(i.p2,s.slot);s.age+=dt;
      const id=s.addr[s.n];
      if(s.phase==='stamp'&&i.p1.action){
        if(s.die===id){s.phase='route';s.age=0;h.note(id);}
        else h.hit(s,s.a,orange,badges[id]+' 도장!',4);
      }
      if(s.phase==='route'&&i.p2.action){
        if(s.slots[s.slot]===id){s.phase='send';s.destination=s.slot;s.age=0;h.note(id);}
        else h.hit(s,s.b,surge,badges[id]+' 우편함!',4);
      }else if(s.phase==='send'&&s.age>.43){
        s.n++;if(s.n===3)return 'win';s.phase='stamp';s.age=0;
      }
    },
    settled:s=>s.phase==='send'&&s.n===2,
    progress:s=>(s.n+(s.phase==='route'?.44:s.phase==='send'?.84:0))/3,
    draw(f){
      const s=f.s,id=s.addr[Math.min(2,s.n)],positions=[1.06,2.45,3.84];
      f.box([0,.42,-.04],9.22,.82,2.29,wood);f.box([0,.86,-.04],9.35,.12,2.43,brass);
      for(let k=0;k<3;k++){
        const left=-3.73+k*1.19,right=positions[k],sel=s.die===k;
        f.box([left,1.24,-.18],.82,.54,.65,'#553d45');rim(f,left,1.57,-.18,.32,.12,brass);
        f.v.ball(left,1.85,-.18,.27,.29,.25,inks[k]);badge(f,k,left,1.30,.157,.19);
        f.tag([left,2.35,-.18],pkeys[k]+' '+badges[k],sel?orange:cream,0,12);
        f.box([right,1.65,-.44],1.13,1.52,.71,k%2?'#58776d':'#766475');
        f.box([right,2.43,-.44],1.23,.14,.79,brass);f.box([right,1.41,-.075],.77,.14,.04,'#272839');
        badge(f,s.slots[k],right,1.97,-.040,.25);
        f.tag([right,2.86,-.44],p2keys[k]+' '+badges[s.slots[k]],s.slot===k?surge:cream,0,12);
        if(s.phase==='route'&&s.slot===k)aimingFrame(f,right,1.82,-.009,.52,.54,surge);
      }
      let letter=[-.08,1.73,.71];
      if(s.phase==='send'){const t=stop(s.age/.43,0,1);letter=[mix(-.08,positions[s.destination],t),mix(1.73,1.41,t)+.40*Math.sin(PI*t),mix(.71,.06,t)];}
      envelope(f,letter,s.phase==='send'?.66:1.03,id,s.phase!=='stamp');
      f.hero(0,[-3.09,.02,1.52],1.55,{rz:s.phase==='stamp'?.08:0});f.hero(1,[3.07,.02,1.50],1.52,{rz:-.13});
      f.top(s.phase==='stamp'?'1P · '+badges[id]+' 도장을 찍어!':s.phase==='route'?'2P · '+badges[id]+' 우편함으로 발송!':'우편함에 쏙!',s.phase==='stamp'?orange:surge);
      count(f,'배달 '+s.n+' / 3');
    }
  };

  const floePos=(p,y=0)=>[(p.x-480)/66,y,(p.y-283)/60];
  function castaway(s){return {x:s.stranded.x+12*Math.sin(s.clock*1.24+s.offset),y:s.stranded.y+9*Math.cos(s.clock*1.18)};}
  function iceSlab(f,x,y,z,rx,rz,depth,phase=0){
    const pts=[],count=9;
    for(let j=0;j<count;j++){
      const a=TAU*j/count+phase,w=.88+.12*Math.sin(j*4.6+phase);
      const dx=Math.cos(a)*rx*w,dz=Math.sin(a)*rz*w;
      pts.push([x+dx*.88,y-depth,z+dz*.88],[x+dx,y-.07,z+dz],[x+dx*.91,y,z+dz*.91]);
    }
    const side=[],edge=[];for(let j=0;j<count;j++){const a=3*j,b=3*((j+1)%count);side.push([a,b,b+1,a+1]);edge.push([a+1,b+1,b+2,a+2]);}
    f.v.ink.mesh(pts,side,'#448da6');f.v.ink.mesh(pts,edge,'#c8ecde');f.v.ink.mesh(pts,[Array.from({length:count},(_,i)=>i*3+2)],'#a6d7d6');
    f.line([x-rx*.63,y+.017,z-rz*.13],[x-rx*.20,y+.017,z+rz*.23],.017,'#68acb9');
    f.line([x-rx*.20,y+.017,z+rz*.23],[x-rx*.33,y+.017,z+rz*.52],.014,'#68acb9');
  }
  const floe={
    id:'floe',name:'빙하 구명 정거장',view:'빙하 상공 사선',layout:'quarter',verb:'유빙을 끌어와!',
    sword:'WASD로 유빙을 몰아 유령 곁에서 스페이스로 구조',wand:'↑·↓로 해안의 금빛 계류장에 맞추고 ENTER를 꾹 눌러 견인',duration:9,
    theme:'hall',camera:{eye:[1.7,7.85,11.0],target:[0,.43,-.16],fov:35},poses:['guard','channel'],trophy:'shield',
    init(s,h){
      s.dock=h.rand(0,1)<.5?211:350;s.stranded=h.at(h.rand(616,671),s.dock<280?340:211);s.offset=h.rand(0,TAU);
      s.a=h.actor(446,288);s.b=h.actor(193,280);s.phase='sail';s.met=0;s.reel=false;
    },
    tick(s,i,dt,h){
      const landing=h.at(266,s.dock),mark=castaway(s);
      const nearDock=Math.abs(s.b.y-s.dock)<72;
      h.move(s.b,{y:i.p2.y},dt,s.speed*(nearDock?.31:.84),[193,193,173,385]);
      if(s.phase==='sail'){
        h.move(s.a,i.p1,dt,s.speed*(h.dist(s.a,mark)<118?.43:.88),[259,772,163,394]);
        s.a.y=h.clamp(s.a.y+Math.sin(s.clock*1.64+s.offset)*dt*10,163,394);
        if(h.dist(s.a,mark)<72+s.power*9&&i.p1.action){
          s.phase='tow';s.startDist=h.dist(s.a,landing);h.hit(s,mark,orange,'구조!');h.note(0);
        }
      }else{
        s.reel=Math.abs(s.b.y-s.dock)<46+s.magic*4&&down(i.p2);
        if(s.reel){
          const dx=landing.x-s.a.x,dy=s.b.y*.20+s.dock*.80-s.a.y,len=Math.hypot(dx,dy)||1;
          const v=dt*(228+s.magic*18);
          s.a.x+=dx/len*Math.min(v,len);s.a.y+=dy/len*Math.min(v,len);
          s.a.y=h.clamp(s.a.y+(i.p1.y||0)*dt*38,163,394);
          if(h.dist(s.a,landing)<35){s.phase='safe';h.hit(s,s.a,gold,'무사 귀환!');h.note(2);return 'win';}
        }
        s.met=h.clamp(1-h.dist(s.a,landing)/s.startDist,0,1);
      }
    },
    progress:s=>s.phase==='sail'?0:.39+.60*s.met,
    draw(f){
      const s=f.s,raft=floePos(s.a,.37+.036*Math.sin(s.clock*2.1)),stranded=floePos(castaway(s),.42),dock=floePos({x:193,y:s.dock},.48),b=floePos(s.b,.59);
      f.box([0,.08,.1],23.6,.24,14.7,'#3d7588');
      // The water runs beneath a cutaway rock shelf, with broken ice piled
      // against its bank. The center stays open for sailing and the rescue line.
      f.box([-6,.21,.15],3.27,.39,6.9,'#52647a');
      for(const [x,z,r,h] of [[-5.6,-2.6,1.23,.64],[-5.4,2.58,1.06,.55],[4.82,-2.30,.91,.65],[5.31,-1.85,.76,.41],[4.56,2.60,.52,.29],[.42,-3.20,.67,.32]]){
        skirt(f,x,.18,z,[[0,r],[h*.72,r*.78],[h,r*.49]],['#66899a','#7895aa','#536f84'],6);
        iceSlab(f,x,.20+h,z,r*.61,r*.64,.11,.31);
      }
      for(let k=0;k<16;k++){
        const x=((k*1.31+s.clock*.17)%10)-4.7,z=(k*1.87%5)-2.36;
        f.line([x,.215,z],[x+.20+(k%4)*.12,.215,z-.025],.016,k%3?ice:'#72a8b4');
      }
      for(let k=0;k<8;k++){
        const x=-4.66+k*1.44,z=(k%2?-1:1)*(2.43+(k%3)*.08);
        iceSlab(f,x,.31,z,.48+(k%3)*.16,.34,.16,k*.15);
      }
      f.box([-4.34,.32,.04],1.55,.59,5.1,wood);f.box([-3.55,.63,.04],.12,.1,5.12,brass);
      f.line([-4.37,.68,-2.35],[-4.37,.68,2.39],.046,iron);
      f.box([dock[0]+.10,.648,dock[2]],1.06,.065,1.20,'#907148');
      f.ring([dock[0]+.35,.69,dock[2]],.47,gold,'xz',.045);
      iceSlab(f,raft[0],raft[1],raft[2],1.15,.81,.22,s.offset*.1);
      if(s.phase==='sail'){
        iceSlab(f,stranded[0],stranded[1],stranded[2],.65,.64,.24,.38);
        f.model('ghost',[stranded[0],stranded[1]+.67,stranded[2]],1.22,{ry:-.19,rz:.10*Math.sin(s.clock*3)});
        f.ring([stranded[0],stranded[1]+.43,stranded[2]],.37,orange,'xz',.073);
        f.tag([stranded[0],stranded[1]+1.37,stranded[2]],'구조!',gold,0,13);
      }else{
        f.model('ghost',[raft[0]+.40,raft[1]+.51,raft[2]+.10],.91,{rz:.11});
        const reel=[b[0]+.35,.89,b[2]],tie=[raft[0]-.52,raft[1]+.20,raft[2]];
        const rope=u=>[mix(reel[0],tie[0],u),mix(reel[1],tie[1],u)-Math.sin(PI*u)*(s.reel?.08:.31),mix(reel[2],tie[2],u)];
        for(let j=0;j<7;j++)f.line(rope(j/7),rope((j+1)/7),.035,j%2?cream:brass);
      }
      rim(f,b[0]+.32,.76,b[2],.255,.23,iron);f.ring([b[0]+.32,.86,b[2]],.235,brass,'xz',.038);
      f.hero(0,[raft[0]-.19,raft[1]+.02,raft[2]],1.68,{rz:.11*Math.sin(s.clock*2.1)});
      f.hero(1,[b[0],b[1]+.04,b[2]],1.62,{rz:s.reel?-.19:0});
      const near=Math.hypot(s.a.x-castaway(s).x,s.a.y-castaway(s).y)<72+s.power*9,moored=Math.abs(s.b.y-s.dock)<46+s.magic*4;
      f.top(s.phase==='sail'?(near?'1P · 스페이스로 유령을 태워!':'1P · 유빙을 몰아 유령 곁으로!'):
        (moored?'2P · ENTER를 꾹 눌러 줄을 감아!':'2P · ↑↓로 금빛 계류장에 맞춰!'),s.phase==='sail'?orange:surge);
      if(s.phase!=='sail')count(f,'견인 '+Math.round(s.met*100)+'%');
    }
  };
  for(const chamber of [siege,portrait,glass,post,floe])window.HellMinis.register(chamber);
})();
