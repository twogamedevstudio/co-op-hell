/* Three close-up craft tables. The moving props themselves carry the instructions. */
(() => {
  'use strict';
  const PI=Math.PI,TAU=2*PI;
  const ink='#302a37',iron='#555268',brass='#a87547',gold='#ffcd77',ivory='#ffecd0',
    copper='#cc8256',orange='#ff9960',mint='#78e4d5',jade='#388a87',rose='#c64c58';
  const clamp=(v,lo,hi)=>Math.max(lo,Math.min(hi,v)),mix=(a,b,u)=>a+(b-a)*u;
  const smooth=t=>{t=clamp(t,0,1);return t*t*(3-2*t);};
  const glow=(color,emissive=.55)=>({color,emissive});
  const hold=k=>!!(k.held||k.action);
  function actors(s,h){
    s.a=h.actor(237,328);s.b=h.actor(736,328);s.b.face=-1;
    s.n=0;s.age=0;s.feedback=0;
  }
  function time(s,dt){s.age+=dt;s.feedback=Math.max(0,s.feedback-dt);}
  function stage(s,phase){s.phase=phase;s.age=0;}
  function stroke(f,points,r,col){for(let j=1;j<points.length;j++)f.line(points[j-1],points[j],r,col);}
  function ell(f,p,scale,col,rx=0,ry=0,rz=0){
    const d=f.v.ink;
    d.group({x:p[0],y:p[1],z:p[2],rx,ry,rz},()=>d.ball(0,0,0,...scale,col,1));
  }
  function spinShade(d,opt,profiles,colors,segments){
    const points=[],faces=colors.map(()=>[]);
    for(const [y,r] of profiles)for(let k=0;k<segments;k++){
      const a=k*TAU/segments;points.push([r*Math.cos(a),y,r*Math.sin(a)]);
    }
    for(let j=0;j<profiles.length-1;j++)for(let k=0;k<segments;k++){
      const a=j*segments+k,b=j*segments+(k+1)%segments;
      faces[k%colors.length].push([a,a+segments,b+segments,b]);
    }
    d.group(opt,()=>faces.forEach((face,k)=>d.mesh(points,face,colors[k])));
  }
  function worktops(f,w,z,col){
    f.box([0,.19,z],w,.32,1.90,'#63463e');f.box([0,.385,z],w+.06,.09,1.95,brass);
    f.box([0,.44,z],w-.11,.04,1.83,col);
    for(const x of [-w*.43,w*.43])f.box([x,.15,z+.94],.12,.24,.08,copper);
  }
  function drawPair(f,l,r,swordRotation,wandRotation){
    f.hero(0,l,1.68,{rz:swordRotation,ry:.19});
    f.hero(1,r,1.70,{rz:wandRotation,ry:-.16});
  }

  const arc=k=>PI*(.84-.17*(k+2));
  const dialPoint=(k,r,depth)=>[-.57+r*Math.cos(arc(k)),1.56+r*Math.sin(arc(k)),depth];
  const tuned=s=>Math.abs(s.dial-s.pitch[s.n])<.42+.03*s.power;
  const safe={
    id:'safe',name:'귀 밝은 축음기',view:'축음기 클로즈업',layout:'bench',verb:'숨은 음을 찾아!',
    sword:'A·D로 바늘 이동 · 빛난 눈금에서 스페이스',wand:'ENTER로 음을 보내 눈금 밝히기',duration:8,
    theme:'archive',camera:{eye:[.30,3.02,10.5],target:[0,1.67,.08],fov:34},poses:['charge','cast'],trophy:'key',
    intro:['쉿, 금고가 노래해!','지팡이가 나팔을 울리면 검이 빛난 눈금에 바늘을 맞춰 잠금을 푼다.'],
    fusion:{family:'mirrors',label:'청음 나팔'},
    init(s,h){
      actors(s,h);const k=Math.floor(h.rand(0,4)),first=[-2,-1,1,2][k];
      s.pitch=[first,-Math.sign(first)*(1+Math.floor(h.rand(0,2)))];
      s.dial=0;s.notch=0;s.direction=0;s.repeatIn=0;s.pulse=0;s.ringTime=4;s.readyBefore=false;s.phase='tune';
    },
    variant:s=>s.pitch[0],
    hint:s=>s.pulse>0?'빛난 삼각 눈금까지 바늘을 돌린 뒤 스페이스를 누른다.':'지팡이가 나팔에 ENTER를 누르면 숨은 눈금이 잠시 빛난다.',
    cues:s=>s.phase!=='tune'?['눈금 고정','다음 음 듣기']:[
      s.pulse&&tuned(s)?'SPACE · 눈금 고정':'A/D · 한 칸씩 돌리기',s.pulse?'빛난 눈금 알려주기':'ENTER · 숨은 눈금 울리기'],
    tutorial(s){
      const p1={},p2={};
      if(s.phase==='tune'&&s.age>.20){
        if(!s.pulse)p2.action=true;
        else if(s.ringTime>.21){
          const delta=s.pitch[s.n]-s.dial;p1.x=Math.abs(delta)>.35?Math.sign(delta):0;
          p1.action=!p1.x&&s.ringTime>.48;
        }
      }
      return{p1,p2};
    },
    tick(s,i,dt,h){
      time(s,dt);s.ringTime+=dt;s.pulse=Math.max(0,s.pulse-dt);
      if(s.phase==='release'){
        if(s.age>(s.n===2?.63:.34)){
          if(s.n===2)return 'win';
          s.pulse=0;s.readyBefore=false;s.direction=0;s.repeatIn=0;stage(s,'tune');
        }return;
      }
      const direction=Math.sign(i.p1.x||0);
      s.repeatIn=Math.max(0,s.repeatIn-dt);
      if(direction&&(direction!==s.direction||!s.repeatIn)){
        s.notch=clamp(s.notch+direction,-2,2);
        s.repeatIn=direction!==s.direction?.48:.37;
      }
      s.direction=direction;
      s.dial=mix(s.dial,s.notch,1-Math.exp(-dt*(19+s.power)));
      if(i.p2.action){s.ringTime=0;s.pulse=2.45+s.magic*.16;h.note(0);}
      const ready=!!s.pulse&&tuned(s);
      if(ready&&!s.readyBefore)h.note(1);s.readyBefore=ready;
      if(i.p1.action){
        if(!ready){s.feedback=.24;return;}
        s.notch=s.dial=s.pitch[s.n];s.n++;h.note(2);stage(s,'release');
      }
    },
    progress:s=>(s.n+(s.phase==='tune'&&s.pulse>0?.20:0))/2,
    settled:s=>s.phase==='release'&&s.n===2,
    draw(f){
      const s=f.s,d=f.v.ink,playing=s.phase==='tune',target=s.pitch[Math.min(s.n,1)],
        open=s.n===2?smooth(s.age/.55):0,markCol=glow(gold,.72);
      worktops(f,5.8,-.06,'#654648');
      // A rounded radio case, fluted speaker grilles and a physical payout drawer.
      for(const [w,h,z,col] of [[3.16,2.06,-.23,'#674845'],[3.04,1.96,.10,brass],[2.88,1.82,.18,'#37484b']]){
        f.box([-.55,1.45,z],w,h,.28,col);
      }
      for(const x of [-1.90,.81])for(let j=0;j<4;j++){
        const y=1.1+j*.25;f.line([x-.043,y-.08,.35],[x+.043,y+.08,.35],.029,brass);
      }
      d.tube([-.57,1.56,.28],[-.57,1.56,.42],.79,.76,brass,28);
      d.tube([-.57,1.56,.42],[-.57,1.56,.47],.71,.71,ink,28);
      const start=arc(-2),end=arc(2);
      for(let j=0;j<20;j++){
        const a=mix(start,end,j/20),b=mix(start,end,(j+1)/20);
        f.line([-.57+.61*Math.cos(a),1.56+.61*Math.sin(a),.49],[-.57+.61*Math.cos(b),1.56+.61*Math.sin(b),.49],.021,copper);
      }
      for(let k=-2;k<=2;k++){
        const glowing=playing&&s.pulse>0&&target===k,edge=dialPoint(k,.945,.54);
        f.line(dialPoint(k,.60,.515),dialPoint(k,.73,.515),.028,glowing?markCol:ivory);
        f.orb(dialPoint(k,.82,.525),glowing?.087:.052,glowing?markCol:brass);
        if(glowing){
          const tip=dialPoint(k,.86,.55);
          d.mesh([[edge[0]-.09,edge[1]+.12,edge[2]],[edge[0]+.09,edge[1]+.12,edge[2]],tip],[[0,1,2]],markCol);
        }
      }
      f.line([-.57,1.56,.58],dialPoint(s.dial,.62,.59),.040,s.feedback>0?rose:orange);
      f.orb([-.57,1.56,.60],.112,brass);
      // The horn faces forward so the spreading acoustic rings can be read from either seat.
      f.box([1.72,.61,-.18],1.07,.28,.82,'#744b42');
      stroke(f,[[1.53,.76,-.19],[1.39,1.26,-.22],[1.55,1.51,-.22],[1.80,1.57,-.20]],.09,brass);
      const horn={x:1.67,y:1.43,z:-.10,rx:.84,rz:-.39},profile=[[0,.12],[.26,.14],[.48,.23],[.72,.46],[.89,.69],[.92,.73],[.98,.75]];
      spinShade(d,horn,profile,['#946242','#c79055','#daa96c','#b58050'],16);
      d.group(horn,()=>{
        d.tube([0,.90,0],[0,.92,0],.64,.68,'#6d4333',16);
        d.tube([0,.92,0],[0,.945,0],.43,.43,'#7c533c',16);
        d.tube([0,.945,0],[0,.951,0],.17,.17,'#4d3b39',14);
        f.ring([0,.974,0],.73,gold,'xz',.046);
        if(s.ringTime<.68)for(let k=0;k<2;k++){
          const u=(s.ringTime/.68+k*.48)%1;f.ring([0,1.02+.61*u,0],.28+u*.40,glow(mint),'xz',.022);
        }
      });
      f.box([-.55,.63,.33+open*.48],1.42,.23,.56,iron);
      f.line([-.75,.63,.64+open*.48],[-.35,.63,.64+open*.48],.038,gold);
      if(open>.1)f.model('key',[-.55,.76+open*.52,.64+open*.21],.63,{ry:.35+s.age*.7,rz:-.43});
      for(let k=0;k<2;k++)ell(f,[-.96+k*.77,1.01,.43],[.12,.058,.052],s.n>k?glow(mint):ink);
      drawPair(f,[-3.03,.09,.76],[3.17,.09,.80],.04-s.a.dx*.19,-.08-s.b.pop*.16);
    }
  };

  const rowY=(row,pass)=>row>0?1.21+.11*pass:2.30-.11*pass;
  const row=s=>s.pattern[Math.min(2,s.n)];
  const direction=s=>s.start*(s.n%2===0?1:-1);
  const suture={
    id:'suture',name:'도망가는 깃발',view:'수선대 정면',layout:'craft',verb:'깃발을 꿰매!',
    sword:'A·D로 실북을 화살표 끝까지 밀기',wand:'↑·↓로 핀을 옮겨 ENTER를 꾹 눌러 붙잡기',duration:9.5,
    theme:'tailor',camera:{eye:[.05,2.73,10.4],target:[0,1.68,0],fov:34},poses:['charge','channel'],trophy:'satchel',
    intro:['달아나기 전에 한 땀!','지팡이가 벌어진 솔기를 집으면 검이 실북을 반대편으로 밀어 꿰맨다.'],
    fusion:{family:'loom',label:'자수 북'},
    init(s,h){
      actors(s,h);const first=h.rand(0,1)<.5?-1:1;s.start=h.rand(0,1)<.5?-1:1;
      s.pattern=[first,-first,h.rand(0,1)<.5?-1:1];s.pin=0;s.press=0;s.cross=0;s.phase='stitch';s.pinHeight=1.77;
    },
    variant:s=>(s.pattern[0]>0?2:0)+(s.start>0?1:0),
    hint:s=>'지팡이가 '+(row(s)<0?'위':'아래')+'쪽 고리를 ENTER를 누른 채로 잡고, 검은 '+(direction(s)<0?'A':'D')+'를 끝까지 누른다.',
    cues:s=>s.phase==='unfurl'?['수선 완료','수선 완료']:[
      (direction(s)<0?'A · 왼쪽':'D · 오른쪽')+'으로 실북 밀기',(row(s)<0?'↑':'↓')+' + ENTER 꾹 · 솔기 집기'],
    tutorial(s){
      const p1={},p2={};
      if(s.phase==='stitch'&&s.age>.16){
        p2.y=row(s);p2.held=true;
        if(s.press>.56)p1.x=direction(s);
      }return{p1,p2};
    },
    tick(s,i,dt,h){
      time(s,dt);
      if(s.phase==='unfurl'){if(s.age>.53)return 'win';return;}
      if(s.phase==='knot'){
        if(s.age>.17){stage(s,'stitch');s.cross=0;s.press=0;}
        return;
      }
      if(Math.abs(i.p2.y||0)>.4)s.pin=Math.sign(i.p2.y);
      s.pinHeight=mix(s.pinHeight,s.pin?rowY(s.pin,s.n):1.77,Math.min(1,dt*13));
      const pin=hold(i.p2)&&s.pin===row(s)&&Math.abs(s.pinHeight-rowY(s.pin,s.n))<.18;
      s.press=clamp(s.press+dt*(pin?5:-6),0,1);
      const dx=(i.p1.x||0)*direction(s);
      if(pin&&s.press>.45)s.cross=clamp(s.cross+dt*dx*(1.92+.13*s.power),0,1);
      if(s.cross>=1){s.n++;h.note(s.n===3?2:1);stage(s,s.n===3?'unfurl':'knot');}
    },
    progress:s=>(s.n+(s.phase==='stitch'?s.cross:0))/3,
    settled:s=>s.phase==='unfurl',
    draw(f){
      const s=f.s,d=f.v.ink,complete=s.phase==='unfurl',n=Math.min(s.n,2),yGoal=rowY(row(s),n),
        flourish=complete?smooth(s.age/.35):0,tension=complete?1:s.press,wave=Math.sin(s.clock*2.7+s.n*.84),
        gap=complete?.012:.075+.35*(1-tension),sway=complete?.02:.09*(1-tension);
      // Two panel meshes share the ragged centreline. The moving hem and the
      // brass grommets are attached to the same vertex function as the cloth.
      f.line([-2.50,3.07,-.53],[2.50,3.07,-.53],.058,brass);
      for(const sign of [-1,1]){
        f.orb([sign*2.54,3.07,-.53],.108,gold);
        f.line([sign*2.34,.15,-.61],[sign*2.34,3.07,-.61],.045,iron);
      }
      const hemY=(j,t)=>2.96-j*.315-(j===8?.19*Math.sin(PI*t):0);
      function clothPoint(side,j,t){
        const y=hemY(j,t),tear=.068*Math.sin(j*2.21+.5),x=mix(gap,2.13,t),drift=(1-t)*Math.sin(j*.67+s.clock*3.3)*sway;
        return [side*x+tear*(1-t)+drift,y,-.27+.11*Math.sin(t*11+j*.42+s.clock*1.9)+.015*j+
          flourish*.14*Math.sin(t*5+j*.57-s.age*8)];
      }
      for(const side of [-1,1]){
        const verts=[],faces=[[],[],[]];
        for(let j=0;j<=8;j++)for(let k=0;k<=5;k++)verts.push(clothPoint(side,j,k/5));
        for(let j=0;j<8;j++)for(let k=0;k<5;k++){
          const a=j*6+k;faces[(k+Math.floor(j/4))%3].push([a,a+1,a+7,a+6]);
        }
        const palette=complete?['#a4535b','#ad5963','#ba6267']:['#8c4057','#9f4d60','#ab5863'];
        faces.forEach((fs,i)=>d.mesh(verts,fs,palette[i]));
        stroke(f,Array.from({length:9},(_,j)=>clothPoint(side,j,.91)),.028,gold);
        stroke(f,Array.from({length:6},(_,k)=>clothPoint(side,7,k/5)),.023,brass);
        for(const x of [.52,1.64]){
          f.ring([side*x,2.98,-.48],.105,brass,'yz',.022);
        }
        // Each heraldic half reunites into a gold wing on the repaired flag.
        for(let k=0;k<3;k++){
          const y=2.27-k*.18;stroke(f,[[side*(gap+.24),y-.25,-.027],[side*(.72+k*.13),y+.05,-.024],[side*(1.39-k*.12),y+.20,-.018]],.045,gold);
        }
      }
      for(let j=0;j<3;j++){
        const y=rowY(s.pattern[j],j),done=j<s.n,active=j===s.n;
        for(const side of [-1,1]){
          const x=side*(gap+.22);
          if(done||active)f.ring([x,y,.05],.078,active?glow(gold):brass,'xy',.024);
        }
        if(done){
          const run=s.start*(j%2?-1:1);
          stroke(f,[[-run*(gap+.22),y,.082],[.015,y+.045,.19],[run*(gap+.22),y+.10,.085]],.027,ivory);
          stroke(f,[[run*(gap+.22),y+.10,.085],[run*(gap+.16),y+.145,.045],[run*(gap+.08),y+.105,.06]],.020,gold);
        }
      }
      if(complete){
        d.group({x:0,y:1.72,z:.115,sx:flourish,sy:flourish,sz:1},()=>{
          stroke(f,[[-.24,.105,0],[0,.33,0],[.24,.105,0],[0,-.18,0],[-.24,.105,0]],.033,gold);
          d.mesh([[-.12,.10,0],[0,.21,.03],[.12,.10,0],[0,-.04,.03]],[[0,1,3],[1,2,3]],glow(mint,.26));
        });
      }
      if(!complete){
        const shDir=direction(s),u=s.phase==='knot'?0:s.cross,x=mix(-1.30*shDir,1.30*shDir,u);
        const py=s.pinHeight,clampX=gap+.22;
        for(const si of [-1,1]){
          const at=[si*clampX,py,.126];f.dashes([2.39,py+.06,.17],at,7,s.press>.4?mint:jade,.013);
          f.ring(at,.112,s.press>.45?glow(mint):jade,'xy',.027);
        }
        // A thin needle with a visible eye follows the real horizontal sweep.
        d.tube([x-.29*shDir,yGoal,.19],[x+.20*shDir,yGoal,.19],.063,.085,copper,8);
        d.tube([x+.18*shDir,yGoal,.19],[x+.51*shDir,yGoal,.19],.076,.004,ivory,8);
        f.ring([x-.31*shDir,yGoal,.19],.075,gold,'xy',.025);
        stroke(f,[[-shDir*1.76,yGoal-.11,.04],[-shDir*1.04,yGoal-.24+.07*wave,.13],[x-.31*shDir,yGoal,.19]],.021,ivory);
        const end=shDir*1.46;
        stroke(f,[[end-shDir*.18,yGoal+.12,.16],[end,yGoal,.16],[end-shDir*.18,yGoal-.12,.16]],.038,glow(gold));
      }
      drawPair(f,[-2.98,.05,.82],[3.03,.05,.71],-.10-s.a.dx*.23,.11-s.b.charge*.22);
    }
  };

  function shellPart(f,upper,s,opening){
    const d=f.v.ink,layers=upper?[[0,.85],[.47,.72],[.78,.53],[.97,.30],[1.07,.06]]:[
      [-.81,.13],[-.73,.46],[-.51,.69],[-.21,.82],[0,.85]];
    const sides=20,verts=[],faces=[[],[],[]],tone=['#ebc9a2','#f4d9b1','#dcae87'];
    for(let j=0;j<layers.length;j++)for(let k=0;k<sides;k++){
      const a=TAU*k/sides,edge=upper?j===0:j===layers.length-1;
      const [y,r]=layers[j],jag=edge?(k%2?.105:-.105):0;
      verts.push([r*Math.cos(a),y+jag,r*.80*Math.sin(a)]);
    }
    for(let j=0;j<layers.length-1;j++)for(let k=0;k<sides;k++){
      const a=j*sides+k,b=j*sides+(k+1)%sides;
      faces[Math.floor(k/3)%3].push([a,a+sides,b+sides,b]);
    }
    const t=upper?opening:0;
    d.group({x:-1.20*t,y:t*.38+Math.sin(t*PI)*.77,z:-.35*t,rz:1.63*t},()=>{
      faces.forEach((fs,j)=>d.mesh(verts,fs,tone[j]));
      const rim=upper?0:(layers.length-1)*sides;
      if(s.n){
        const points=Array.from({length:sides+1},(_,i)=>verts[rim+i%sides]);
        stroke(f,points,.014,'#b98865');
      }
      if(upper){
        for(let k=0;k<5;k++){
          const a=.28+k*.61,x=.67*Math.cos(a),z=.54*Math.sin(a);
          ell(f,[x,.55,z],[.048,.082,.045],'#b19286',0,0,.37);
        }
      }
    });
  }
  function chick(f,s,opening){
    const d=f.v.ink,flap=.18+.45*Math.sin(s.age*12);
    d.group({x:0,y:.19+opening*.43,z:.14,sy:.79+.21*opening},()=>{
      ell(f,[0,0,0],[.42,.48,.35],'#d57440');
      ell(f,[0,.30,.12],[.42,.39,.37],'#f3aa51');
      ell(f,[0,-.04,.24],[.25,.32,.14],'#f7cf79');
      for(const side of [-1,1]){
        d.group({x:.32*side,y:.13,rz:side*(.47+flap)},()=>{
          for(let j=0;j<3;j++)ell(f,[side*(.17+j*.13),-.13+j*.063,0],[.22,.10,.13],
            ['#d46b3a','#e58440','#ecac54'][j],0,0,side*(.16+.13*j));
        });
        ell(f,[side*.16,.34,.443],[.052,.066,.028],ink);
        f.orb([side*.16-.012,.361,.47],.016,ivory);
        ell(f,[side*.22,.23,.405],[.072,.033,.026], '#dd8754');
        ell(f,[side*.15,-.39,.14],[.114,.055,.133],gold);
      }
      d.tube([0,.257,.44],[.012,.218,.63],.087,.007,brass,6);
      for(let j=0;j<3;j++){
        const x=(j-1)*.12;
        d.tube([x,.57,.026],[x*1.57+.04,.82+(j===1?.14:0),.015],.075,.009,j===1?gold:orange,6);
      }
    });
  }
  const crackSide=s=>s.n===0?s.first:-s.first;
  const eggReady=s=>s.tilt*crackSide(s)>.57;
  const hatch={
    id:'hatch',name:'톡톡 불사조 부화실',view:'화로 근접',layout:'nest',verb:'알에서 나와!',
    sword:'A·D로 부리가 두드리는 쪽에 알 기울이기',wand:'금빛으로 벌어진 틈에 ENTER · 온기 보내기',duration:8,
    theme:'nursery',camera:{eye:[.55,3.37,10.6],target:[0,1.58,0],fov:34},poses:['guard','cast'],trophy:'torch',
    intro:['누가 안에서 톡톡?','검이 부리가 나온 쪽으로 알을 기울이면 지팡이가 금빛 틈에 온기를 보낸다.'],
    fusion:{family:'forge',label:'부화로'},
    init(s,h){
      actors(s,h);s.first=h.rand(0,1)<.5?-1:1;s.tilt=0;s.flash=0;s.phase='peck';
    },
    variant:s=>s.first,
    hint:s=>'부리가 나온 '+(crackSide(s)<0?'왼쪽으로 A':'오른쪽으로 D')+'를 누른 채, 틈이 금빛일 때 지팡이가 ENTER를 누른다.',
    cues:s=>s.phase==='hatching'?['껍질이 열렸다','부화 성공!']:s.phase==='crack'?['다음 부리 기다리기','껍질이 갈라진다']:[
      (crackSide(s)<0?'A · 왼쪽':'D · 오른쪽')+'으로 기울이기',eggReady(s)?'ENTER · 온기 보내기':'부리가 나온 쪽을 봐!'],
    tutorial(s){
      const p1={},p2={};
      if(s.phase==='peck'&&s.age>.27){p1.x=crackSide(s);p2.action=eggReady(s)&&s.age>.85;}
      return{p1,p2};
    },
    tick(s,i,dt,h){
      time(s,dt);s.flash=Math.max(0,s.flash-dt);
      const aim=s.phase==='peck'?(i.p1.x||0):0;
      s.tilt=mix(s.tilt,aim,Math.min(1,dt*(4.8+s.power*.22)));
      if(s.phase==='hatching'){if(s.age>1.00)return 'win';return;}
      if(s.phase==='crack'){if(s.age>.43)stage(s,'peck');return;}
      if(i.p2.action){
        s.flash=.29;
        if(eggReady(s)){s.n++;h.note(s.n===2?2:1);stage(s,s.n===2?'hatching':'crack');}
        else s.feedback=.22;
      }
    },
    progress:s=>(s.n+(s.phase==='peck'&&eggReady(s)?.24:0))/2,
    settled:s=>s.phase==='hatching',
    draw(f){
      const s=f.s,d=f.v.ink,opening=s.phase==='hatching'?smooth(s.age/.73):0;
      const side=s.phase==='crack'||s.phase==='hatching'?-crackSide(s):crackSide(s),
        tilt=-s.tilt*.30+.031*Math.sin(s.clock*8)*Math.cos(s.clock*1.4),cy=1.55,root={x:0,y:cy,z:0,rz:tilt};
      // A copper warming bowl with three cast feet and overlapping nest reeds.
      for(let k=0;k<3;k++){
        const a=(k+.25)*TAU/3,si=Math.sin(a),co=Math.cos(a);
        f.line([.87*co,.41,.72*si],[1.13*co,.07,.97*si],.086,copper);
        ell(f,[1.13*co,.075,.97*si],[.19,.07,.18],brass);
      }
      spinShade(d,{x:0,y:.16,z:0},[[0,.42],[.10,.67],[.29,.97],[.43,1.16],[.48,1.17]],
        ['#854a43','#a05f49','#a8684c','#925445'],20);
      f.ring([0,.65,0],1.15,brass,'xz',.065);
      for(let k=0;k<17;k++){
        const a=k*TAU/17,b=a+.72,r=.89+(k%4)*.082;
        stroke(f,[[Math.cos(a+.04)*r,.65+.05*Math.sin(a),Math.sin(a+.04)*r],
          [Math.cos(a+.33)*r*1.07,.76+.035*Math.cos(a*3),Math.sin(a+.33)*r*1.07],[Math.cos(b)*r,.65+.035*(k%4),Math.sin(b)*r]],.034,k%3===0?'#cf9f61':'#957047');
      }
      d.group(root,()=>{
        shellPart(f,false,s,opening);
        if(opening>0)chick(f,s,opening);
        shellPart(f,true,s,opening);
        if(s.phase!=='hatching'){
          const wob=.5+.5*Math.sin(s.clock*7),x=.53*side;
          const hot=s.phase==='crack'||eggReady(s),col=hot?glow(gold,.78):'#795947';
          const crack=[[x-.18*side,.42,.50],[x+.04*side,.32,.52],[x-.05*side,.18,.55],[x+.17*side,.10,.47]];
          stroke(f,crack,hot?.047:.035,col);
          d.tube([x,.24,.48],[x+side*(.18+.13*wob),.21,.86+.07*wob],.115,.009,hot?glow(gold):orange,6);
          for(let k=0;k<2;k++){
            const u=(s.clock*1.37+k*.46)%1;
            if(u<.72)stroke(f,[[x+side*(.26+.35*u),.40+.23*u,.60],[x+side*(.37+.39*u),.48+.25*u,.61]],.025,hot?gold:ivory);
          }
        }
      });
      if(s.flash>0){
        const end=[.51*side,1.82,.64],u=clamp(1-s.flash/.29,0,1),src=[2.73,1.52,.64];
        const pos=src.map((v,j)=>mix(v,end[j],Math.min(1,u*2)));
        f.dashes(src,pos,9,s.feedback?orange:gold,.033);f.orb(pos,.10,glow(ivory));
      }
      drawPair(f,[-2.87,.06,.67],[2.91,.06,.75],.05-s.tilt*.27,-.09-.20*s.b.pop);
    }
  };
  for(const game of [safe,suture,hatch])window.HellMinis.register(game);
})();
