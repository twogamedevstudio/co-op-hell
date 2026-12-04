/* Sculpted cast for the market, observatory and throne. Distances are in model units. */
(() => {
  'use strict';
  const TAU=Math.PI*2;
  const brass='#c79246',gold='#f2c778', bronze='#805238', ink='#33232a';
  const unit=a=>{const n=Math.hypot(...a)||1;return a.map(v=>v/n);};
  const sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const dot=(a,b)=>a.reduce((v,x,i)=>v+x*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const mix=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t);
  const glow=color=>({color,emissive:.5});
  const forms=new Map();
  function baked(d,key,fn){
    // Build each stationary costume or head once. Animated joints transform that casting as a unit.
    let raw=forms.get(key);
    if(!raw){const shape=new d.constructor();fn(shape);raw=new Float32Array(shape.data);forms.set(key,raw);}
    const m=d.mat,x=[m[0],m[4],m[8]],y=[m[1],m[5],m[9]],z=[m[2],m[6],m[10]];
    const u=cross(y,z),v=cross(z,x),w=cross(x,y),orientation=dot(x,u)<0?-1:1;
    const dst=d.data;
    for(let i=0;i<raw.length;i+=12){
      const a=raw[i],b=raw[i+1],c=raw[i+2],nx=raw[i+3],ny=raw[i+4],nz=raw[i+5];
      const px=u[0]*nx+v[0]*ny+w[0]*nz,py=u[1]*nx+v[1]*ny+w[1]*nz,pz=u[2]*nx+v[2]*ny+w[2]*nz;
      const k=orientation/(Math.sqrt(px*px+py*py+pz*pz)||1);
      dst.push(m[0]*a+m[1]*b+m[2]*c+m[3],m[4]*a+m[5]*b+m[6]*c+m[7],m[8]*a+m[9]*b+m[10]*c+m[11],px*k,py*k,pz*k,raw[i+6],raw[i+7],raw[i+8],raw[i+9],raw[i+10],raw[i+11]);
    }
  }
  function surface(d,rows,sides,at,col){
    const v=[],n=[],f=[];
    const pos=(i,j)=>i*sides+(j+sides)%sides;
    for(let i=0;i<rows;i++)for(let j=0;j<sides;j++)v.push(at(i,TAU*j/sides));
    for(let i=0;i<rows;i++)for(let j=0;j<sides;j++){
      const ix=pos(i,j);
      n[ix]=unit(cross(sub(v[pos(i,j+1)],v[pos(i,j-1)]),sub(v[pos(Math.min(rows-1,i+1),j)],v[pos(Math.max(0,i-1),j)])));
      if(i+1<rows)f.push([ix,pos(i,j+1),pos(i+1,j+1),pos(i+1,j)]);
    }
    d.mesh(v,f,col,false,n);
  }
  function garment(d,rings,col,folds=0,ripple=0){
    // y, x radius, z radius, z center, x center; the ridges continue across all rings.
    surface(d,rings.length,32,(i,a)=>{
      const [y,rx,rz,cz=0,cx=0]=rings[i],t=i/(rings.length-1);
      const fold=1+ripple*(.38+.62*(1-t))*Math.sin(folds*a+.8*t+.24*Math.sin(3*a))+.017*Math.sin(2*a);
      return [cx+Math.sin(a)*rx*fold,y,cz+Math.cos(a)*rz*fold];
    },col);
  }
  function sample(points,t){
    const p=Math.max(0,Math.min(1,t))*(points.length-1),i=Math.min(points.length-2,Math.floor(p)),u=p-i;
    const a=points[Math.max(0,i-1)],b=points[i],c=points[i+1],e=points[Math.min(points.length-1,i+2)];
    return b.map((x,j)=>.5*((2*x)+(-a[j]+c[j])*u+(2*a[j]-5*x+4*c[j]-e[j])*u*u+(-a[j]+3*x-3*c[j]+e[j])*u*u*u));
  }
  function sweep(d,points,col,sides=9,steps=(points.length-1)*4){
    // Each knot carries its radius. A transported frame avoids twists in hooked horns and feathers.
    const path=[];let last;
    for(let i=0;i<=steps;i++){
      const t=i/steps,p=sample(points,t),dir=unit(sub(sample(points,Math.min(1,t+.001)).slice(0,3),sample(points,Math.max(0,t-.001)).slice(0,3)));
      let side=last?last.map((v,j)=>v-dir[j]*dot(last,dir)):cross(dir,Math.abs(dir[2])>.9?[0,1,0]:[0,0,1]);
      side=unit(side);last=side;path.push({p,side,up:cross(dir,side)});
    }
    surface(d,path.length,sides,(i,a)=>{
      const {p,side,up}=path[i],r=Math.max(.0003,p[3]),rz=Math.max(.0003,p[4]??r);
      return side.map((v,j)=>p[j]+v*r*Math.cos(a)+up[j]*rz*Math.sin(a));
    },col);
  }
  function cord(d,pts,r,col,sides=7){sweep(d,pts.map(p=>[...p,r]),col,sides,Math.max(6,(pts.length-1)*2));}
  function ellipse(d,c,rx,ry,r,color,tilt=0){
    const pts=[];for(let i=0;i<=32;i++){const a=TAU*i/32;pts.push([c[0]+rx*Math.cos(a),c[1]+ry*Math.sin(a),c[2]-tilt*Math.cos(a)]);}
    d.line(pts,r,color,7);
  }
  function relief(d,loop,center,col){
    const vertices=[...loop,center],k=loop.length;
    d.mesh(vertices,loop.map((_,i)=>[i,(i+1)%k,k]),col);
  }
  function feather(d,base,tip,width,main,edge){
    const direction=sub(tip,base),l=Math.hypot(direction[0],direction[1])||1;
    const across=[-direction[1]/l,direction[0]/l,0],verts=[],faces=[],count=6;
    for(let i=0;i<count;i++){
      const t=i/(count-1),p=mix(base,tip,t),s=width*Math.sin(Math.PI*(.06+.94*t))**.75;
      verts.push(p.map((v,j)=>v-across[j]*s),[p[0],p[1],p[2]+s*.43],p.map((v,j)=>v+across[j]*s));
      if(i){const n=(i-1)*3;faces.push([n,n+3,n+4,n+1],[n+1,n+4,n+5,n+2]);}
    }
    d.mesh(verts,faces,main);
    const p=mix(base,tip,.84);cord(d,[[base[0],base[1],base[2]+.002],[(p[0]+base[0])*.5,(p[1]+base[1])*.5,(p[2]+base[2])*.5+width*.41],p],Math.max(.0007,width*.060),edge,5);
  }
  function jewel(d,x,y,z,r,color){
    d.ball(x,y,z,r*1.18,r*1.19,r*.44,bronze,1);d.ball(x,y,z+r*.13,r*1.05,r*1.08,r*.42,gold,1);
    d.ball(x,y,z+r*.34,r*.86,r*.91,r*.46,color,1);d.ball(x-r*.24,y+r*.28,z+r*.71,r*.14,r*.11,r*.04,'#fff0bc',0);
  }
  function almond(d,x,y,z,r,iris,tilt){
    d.group({x,y,z,rz:tilt},()=>{
      d.ball(0,0,0,r*1.13,r*.58,r*.36,ink,2);
      d.ball(0,.001,r*.125,r,r*.48,r*.35,'#eacf9f',2);
      d.ball(.002,.001,r*.447,r*.39,r*.43,r*.09,iris,2);
      d.ball(.002,.001,r*.515,r*.18,r*.33,r*.07,'#261c29',1);
      d.ball(-r*.085,r*.16,r*.584,r*.084,r*.094,r*.038,'#fff6ce',1);
      sweep(d,[[-r*.99,0,r*.20,.001],[-r*.52,r*.33,r*.35,r*.077],[r*.09,r*.445,r*.38,r*.08],[r*.70,r*.29,r*.30,r*.054],[r,0,r*.14,.001]],ink,6);
    });
  }
  const decorate=()=>{
    const api={
      weapon(d,kind,opt){window.HellWeaponCraft?.draw(d,kind,opt);},
      character(d,kind,opt){
        if(kind==='merchant')return merchant(d,opt);
        if(kind==='oracle')return oracle(d,opt);
        if(kind==='gambler')return window.HellGamblerSculpt.draw(d,opt);
        return window.HellThroneSculpt.draw(d,opt);
      },
      baked
    };
    window.HellModelFinish=Object.freeze(api);
  };
  const rose='#bd7566',skin='#c88972',shadowSkin='#97574e',ivory='#e8c997',wine='#812e41';
  function traderDress(d){
    garment(d,[[-.463,.178,.124],[-.452,.203,.141],[-.41,.214,.149],[-.33,.199,.142],[-.22,.176,.138],[-.13,.181,.142],[-.02,.194,.124],[.044,.203,.102],[.069,.119,.081]],'#743445',12,.075);
    garment(d,[[-.22,.117,.147,.004],[-.18,.125,.151,.002],[-.09,.148,.146],[-.01,.168,.139],[.047,.143,.125],[.075,.077,.081]],'#d4b794',13,.058);
    for(const s of [-1,1]){
      const pts=[[s*.080,.078,.103],[s*.145,.045,.095],[s*.178,.015,.111],[s*.141,-.046,.149],[s*.118,-.124,.158],[s*.063,-.222,.146],[s*.018,-.256,.142],[s*.043,-.107,.164]];
      relief(d,pts,[s*.105,-.065,.167],wine);
      cord(d,[pts[0],pts[7],pts[6],pts[5]],.0065,gold);
      for(let i=0;i<5;i++){
        const y=.01-i*.040,x=s*(.113-i*.012);
        cord(d,[[x-s*.010,y+.011,.166],[x+s*.008,y,.171],[x+s*.012,y-.013,.168]],.0019,brass,5);
      }
      sweep(d,[[s*.156,.022,.014,.070],[s*.200,.012,.010,.073],[s*.241,-.046,.030,.062],[s*.254,-.106,.059,.051]],'#ceb38e',16);
      for(let i=0;i<3;i++)cord(d,[[s*(.181+i*.012),.030-i*.012,.076],[s*(.21+i*.011),-.018-i*.013,.083],[s*(.237+i*.007),-.077,.091]],.0023,'#ad8d73',5);
    }
    garment(d,[[-.238,.183,.151],[-.231,.187,.157],[-.204,.184,.156],[-.198,.18,.149]],'#5b3840',0);
    d.box(0,-.215,.152,.082,.048,.017,brass);
    d.box(0,-.215,.164,.059,.030,.009,'#664235');d.box(0,-.214,.171,.009,.034,.007,gold);
    for(let i=0;i<3;i++)d.ball(.005,-.065-i*.044,.16,.008,.008,.005,brass,1);
    for(const s of [-1,1]){
      const z=.085;
      d.group({x:s*.123,y:-.34,z,rz:s*.16},()=>{
        garment(d,[[-.072,.057,.027],[-.058,.068,.033],[.022,.068,.030],[.043,.050,.025]],s>0?'#86523b':'#9e6c47',4,.08);
        relief(d,[[-.063,.032,.027],[.061,.032,.027],[.049,-.013,.031],[0,-.027,.036],[-.048,-.013,.031]],[0,.007,.04],'#ad7b50');
        d.ball(0,-.018,.043,.009,.009,.004,gold,1);
      });
    }
  }
  function horn(d,side){
    const s=side,knots=[
      [s*.104,.298,-.024,.048],[s*.150,.359,-.039,.046],[s*.221,.391,-.057,.039],
      [s*.276,.372,-.062,.031],[s*.297,.323,-.051,.024],[s*.279,.285,-.025,.014],[s*.246,.293,.000,.002]
    ];
    sweep(d,knots,'#533a3c',15,38);
    for(let i=1;i<15;i++){
      const t=i/16,p=sample(knots,t),q=sample(knots,t+.014),r=p[3];
      d.tube(p.slice(0,3),q.slice(0,3),r*1.042,q[3]*1.01,i%4===0?'#a97851':'#775343',14);
    }
    sweep(d,knots.slice(-2),'#c99669',9,5);
  }
  function merchantHead(d){
    garment(d,[[.067,.033,.045,.035],[.085,.061,.081,.044],[.108,.084,.106,.041],[.143,.108,.130,.026],[.186,.139,.139,.014],[.229,.147,.132,.005],[.276,.142,.125,-.003],[.312,.119,.104,-.009],[.338,.073,.068,-.013],[.343,.024,.029,-.013]],skin,0);
    for(const s of [-1,1]){
      horn(d,s);
      const ear=[[s*.108,.251,.021],[s*.176,.255,.020],[s*.245,.284,-.003],[s*.203,.224,.008],[s*.158,.182,.044],[s*.116,.182,.070]];
      relief(d,ear,[s*.164,.219,.058],rose);
      sweep(d,[[s*.125,.228,.066,.010],[s*.158,.238,.059,.011],[s*.207,.255,.033,.007],[s*.228,.266,.016,.002]],skin,8);
      relief(d,[[s*.145,.232,.061],[s*.204,.252,.038],[s*.161,.203,.056]],[s*.16,.223,.065],shadowSkin);
      d.ball(s*.100,.171,.117,.042,.033,.033,'#c6816d',2);
      almond(d,s*.063,.218,.126,.044,'#df9a3f',s*.10);
      sweep(d,[[s*.013,.242,.141,.007],[s*.038,.251,.149,.015],[s*.082,.259,.131,.015],[s*.117,.252,.110,.003]],'#4b3736',9);
      for(let j=0;j<3;j++)sweep(d,[[s*(.081+j*.012),.257-j*.003,.124-j*.008,.004],[s*(.111+j*.010),.261+j*.001,.114-j*.008,.001]],'#ad9981',5,4);
      ellipse(d,[s*.071,.209,.170],.052,.045,.0049,brass,s*.012);
      cord(d,[[s*.114,.224,.165],[s*.140,.231,.102],[s*.173,.232,.045]],.0038,bronze);
      const sideburn=['#6f6058','#968574','#b8a591'];
      for(let j=0;j<4;j++)feather(d,[s*(.117+j*.005),.256-j*.012,.08-j*.019],[s*(.166+j*.006),.155+j*.012,.049-j*.015],.022,sideburn[j%3],'#b5a593');
      sweep(d,[[s*.026,.176,.169,.012],[s*.046,.172,.155,.014],[s*.066,.174,.146,.005]],'#ad675a',8);
      cord(d,[[s*.060,.157,.160],[s*.099,.161,.137],[s*.112,.178,.131]],.0025,shadowSkin,5);
      ellipse(d,[s*.170,.156,.061],.015,.025,.0042,gold);
      if(s<0)jewel(d,s*.170,.127,.062,.014,'#268d87');
    }
    sweep(d,[[0,.248,.128,.017],[0,.215,.154,.017],[.005,.188,.178,.022],[.012,.17,.191,.025],[.017,.163,.191,.012]],skin,12);
    cord(d,[[-.023,.218,.175],[0,.229,.179],[.021,.218,.175]],.0046,brass);
    const mouth=[[-.083,.151,.142],[-.047,.143,.168],[-.003,.141,.179],[.042,.15,.171],[.085,.171,.150],[.070,.139,.158],[.029,.122,.173],[-.014,.119,.174],[-.055,.132,.156]];
    relief(d,mouth,[.006,.136,.178],ink);
    const toothRow=t=>[t*.071,.14+.013*t*t+t*.009,.183-.026*t*t];
    const enamel=[],polys=[];
    for(let j=0;j<=16;j++){
      const u=j/8-1,[x,y,z]=toothRow(u),half=.0056*(1-.40*u*u);
      enamel.push([x,y+half,z-.001],[x,y-half,z+.0004]);
      if(j){let k=2*j-2;polys.push([k,k+1,k+3,k+2]);}
    }
    d.mesh(enamel,polys,'#e8d3ad',false,enamel.map(p=>unit([p[0]*7,.14,1])));
    for(const t of [-.79,-.57,-.32,-.07,.20,.46,.71]){
      const [x,y,z]=toothRow(t);cord(d,[[x,y+.001,z+.0008],[x+.0006,y-.005,z+.0009]],.00085,'#a98b72',5);
    }
    for(const s of [-1,1]){
      const [x,y,z]=toothRow(s*.79);sweep(d,[[x,y+.002,z,.0048],[x-s*.001,y-.004,z+.001,.004],[x-s*.002,y-.012,z+.001,.001]],s>0?'#ebbd63':'#ecd8b3',7,5);
    }
    sweep(d,[[-.073,.137,.150,.002],[-.036,.124,.167,.005],[.007,.118,.174,.005],[.05,.13,.167,.003],[.078,.151,.154,.001]],'#a76158',8);
    for(let i=0;i<7;i++){
      const x=(i-3)*.014,edge=Math.abs(i-3);
      feather(d,[x,.101+edge*.004,.144-edge*.005],[x*.53,.043+edge*.010,.136-edge*.003],.014,i%2?'#9d8b78':'#c2b29a','#6e605e');
    }
    d.group({x:-.002,y:.309,z:-.018,rz:.08},()=>{
      garment(d,[[0,.102,.094],[.009,.113,.102],[.023,.11,.100],[.095,.081,.079],[.103,.076,.073]],wine,6,.018);
      garment(d,[[.012,.111,.101],[.016,.113,.103],[.019,.111,.102]],gold);
      cord(d,[[.005,.103,0],[.054,.107,-.007],[.108,.061,-.01],[.12,.043,.002]],.0043,brass);
      for(let i=0;i<4;i++)sweep(d,[[.121+i*.002,.045,-.007,.003],[.127+i*.003,.015,-.004,.002]],'#d6a755',5,4);
    });
  }
  function merchant(d,opt){
    const t=opt.time||0;
    baked(d,'merchant-body',traderDress);
    d.group({y:.002*Math.sin(t*2),ry:.055*Math.sin(t*.65)+.16*(opt.look||0),rz:-.037},()=>baked(d,'merchant-head',merchantHead));
    for(const s of [-1,1])d.group({x:s*.24,y:-.095,z:.061,rx:-.05*Math.sin(t*2+s),rz:s*(s>0?.17:-.09)},()=>{
      baked(d,'merchant-arm'+s,a=>{
        sweep(a,[[0,0,0,.047],[s*.017,-.038,.029,.047],[s*.016,-.026,.075,.042],[s*.013,-.001,.102,.033]],'#d6b998',15);
        a.tube([s*.014,-.017,.087],[s*.012,-.003,.105],.041,.043,brass,15);
        a.ball(s*.009,.013,.112,.036,.031,.042,skin,2);
        for(let j=0;j<4;j++){
          const x=s*(.029-j*.016);
          sweep(a,[[x,.018,.121,.009],[x+s*.003,.027,.148,.009],[x-s*.006,.047-.004*j,.162,.007],[x-s*.012,.052-.004*j,.154,.003]],rose,7);
          if(j===1||j===3)a.tube([x,.031,.148],[x,.035,.152],.010,.010,gold,9);
        }
        sweep(a,[[s*.035,.004,.111,.013],[s*.05,.014,.126,.012],[s*.044,.027,.143,.006]],skin,7);
      });
    });
    d.group({x:.259,y:.016+.012*Math.sin(t*3.1),z:.204,ry:t*1.50,rz:-.11,sx:.14,sy:.14,sz:.14},()=>window.HellModels.draw(d,'coin',{}));
  }
  const violet='#5b355a',lilac='#906779',plum='#432542';
  function crescent(d,x,y,z,r,col){
    const v=[],faces=[];
    for(let i=0;i<=28;i++){
      const u=i/28,a=(-.09+1.18*u)*Math.PI,dx=-Math.cos(a),dy=-Math.sin(a);
      v.push([x+r*dx,y+r*dy,z],[x+r*dx*.82,y+r*dy*.65+.14*r,z+r*.12]);
      if(i){const j=(i-1)*2;faces.push([j,j+2,j+3,j+1]);}
    }
    d.mesh(v,faces,col);
  }
  function star(d,x,y,z,r,col){
    const p=[];for(let i=0;i<8;i++){const a=TAU*i/8,radius=i%2?r*.23:r;p.push([x+radius*Math.sin(a)*.70,y+radius*Math.cos(a),z]);}
    relief(d,p,[x,y,z+.002],col);
  }
  function owlDress(d){
    garment(d,[[-.453,.146,.123],[-.443,.194,.156],[-.395,.217,.172],[-.310,.232,.176],[-.15,.218,.153],[-.022,.186,.145],[.064,.158,.128],[.087,.103,.10]],violet,11,.10);
    garment(d,[[-.414,.154,.147,.024],[-.340,.174,.156,.031],[-.220,.175,.159,.029],[-.13,.145,.153,.024],[-.063,.129,.146,.025],[.032,.143,.134,.020],[.081,.117,.100,.01]],'#ded0b9',9,.05);
    for(let row=0;row<5;row++){
      const n=row===4?5:7,dy=.012-row*.050;
      for(let j=0;j<n;j++){
        const x=(j-(n-1)*.5)*.031+(row%2?.010:0),z=.183-.031*(x/.11)**2+.004*Math.cos(row*.7);
        const edge=Math.abs(x)/.14;
        feather(d,[x*.9,dy+edge*.022,z-.002],[x*1.11,dy-.082+edge*.036+.006*Math.sin(j*2+row),z+.004],.021,
          ['#e2d4bd','#d8c7af','#e7d9c1'][(j+row)%3],'#c8b79f');
      }
    }
    for(const s of [-1,1]){
      d.group({x:s*.169,y:-.060,z:.02,rz:s*.21},()=>{
        d.ball(0,-.054,0,.089,.205,.084,'#8c7a79',2);
        for(let row=0;row<3;row++)for(let j=0;j<4;j++){
          const x=s*(j*.020-.037+row*.009),y=.049-row*.057,z=.070-(j-1.7)**2*.004;
          feather(d,[x,y,z],[x+s*.015,y-.106-row*.009,z+.001],.019,['#dac6a2','#b39a85','#e1d5bb'][(row+j)%3],'#846b65');
        }
      });
    }
    // Two folded panels hang away from the wings, held by a crescent brooch.
    for(const s of [-1,1]){
      const pts=[[s*.055,.071,.146],[s*.159,.061,.112],[s*.217,.011,.081],[s*.247,-.134,.048],[s*.221,-.356,.101],[s*.161,-.409,.127],[s*.153,-.191,.144],[s*.101,-.060,.164]];
      relief(d,pts,[s*.177,-.105,.159],s>0?plum:violet);
      cord(d,[pts[0],pts[7],pts[6],pts[5],pts[4]],.0059,brass);
      for(let k=0;k<4;k++){
        const x=s*(.154+k*.008),y=-.081-k*.063;star(d,x,y,.163-k*.005,.010+k%2*.003,gold);
      }
      cord(d,[[s*.118,.045,.148],[s*.081,-.035,.180],[s*.03,-.055,.192],[0,-.058,.194]],.0035,brass);
    }
    crescent(d,0,-.081,.186,.042,gold);jewel(d,0,-.045,.190,.014,'#3ab8ae');
    for(const s of [-1,1]){
      d.ball(s*.080,-.445,.063,.059,.023,.059,'#a47a55',1);
      for(let j=-1;j<=1;j++)sweep(d,[[s*.081+j*.014,-.441,.067,.009],[s*.081+j*.024,-.444,.101,.008],[s*.081+j*.029,-.453,.116,.002]],'#b18c60',6);
    }
  }
  function hoodOpening(a){
    return [.187*Math.sin(a),.190+.173*Math.cos(a)+.005*Math.cos(3*a),.104+.021*Math.cos(a)-.010*Math.cos(2*a)];
  }
  function owlHead(d){
    // An open, folded hood has thickness and an actual recessed face opening.
    const levels=[[.187,.173,.190,.104],[.205,.194,.197,.073],[.224,.212,.196,.030],[.218,.207,.187,-.05],[.184,.179,.190,-.118],[.109,.122,.213,-.175],[.025,.045,.248,-.206]];
    surface(d,levels.length,42,(i,a)=>{
      if(i===0)return hoodOpening(a);
      const [rx,ry,cy,z]=levels[i],r=1+.024*Math.sin(7*a+i*.25);
      return [rx*Math.sin(a)*r,cy+ry*Math.cos(a)*r,z+.025*Math.cos(a)];
    },violet);
    const border=[];for(let j=0;j<=48;j++)border.push(hoodOpening(TAU*j/48));
    d.line(border,.008,brass,8);
    const night=[];for(let j=0;j<=40;j++){const a=TAU*j/40;night.push([.200*Math.sin(a),.194+.184*Math.cos(a),.080+.024*Math.cos(a)]);}
    d.line(night,.004,lilac,7);
    for(let j=0;j<13;j++){
      const a=TAU*j/13,p=hoodOpening(a);
      star(d,p[0]*1.065,.19+(p[1]-.19)*1.078,p[2]-.011,.009+(j%3)*.002,gold);
    }
    garment(d,[[.047,.032,.038,.062],[.065,.066,.069,.047],[.099,.121,.097,.037],[.160,.157,.116,.032],[.24,.162,.117,.026],[.289,.136,.093,.022],[.323,.092,.076,.019],[.333,.036,.036,.018]],'#c7ad91');
    // The ruff is a shallow heart-shaped shell; the scalloped feather rim sits ahead of the hood.
    const rim=a=>{
      const c=Math.cos(a),s=Math.sin(a),tip=Math.pow(Math.max(0,c),12);
      return [s*.168*(.87+.13*c),.191+.138*c-.028*tip,.105+.012*c];
    };
    const pts=[],faces=[],steps=44;
    for(let ring=0;ring<7;ring++){
      const r=.015+ring*.985/6;
      for(let j=0;j<steps;j++){
        const q=rim(TAU*j/steps);pts.push([q[0]*r,.192+(q[1]-.192)*r,.167+(q[2]-.167)*r*r]);
        if(ring){const last=(ring-1)*steps;faces.push([last+j,last+(j+1)%steps,last+steps+(j+1)%steps,last+steps+j]);}
      }
    }
    d.mesh(pts,faces,'#f0dfc6',false,pts.map(([x,y])=>unit([5*x,5*(y-.191),1])));
    for(let j=0;j<32;j++){
      const a=TAU*j/32,b=rim(a),s=Math.sin(a),c=Math.cos(a);
      feather(d,[b[0]*.84,.191+(b[1]-.191)*.85,b[2]+.026],[b[0]+s*.010,b[1]-.009+c*.007,b[2]+.007],.009,j%4?'#e5d3b9':'#d9c5a9','#c1ac92');
    }
    for(const s of [-1,1]){
      d.group({x:s*.067,y:.206,z:.149,ry:s*.22,rz:s*.24},()=>{
        d.ball(0,0,0,.053,.039,.015,'#af957d',2);d.ball(0,.002,.008,.045,.032,.011,'#4c3a3c',2);
        d.ball(0,.002,.012,.039,.028,.010,'#d6d3ad',2);
        d.ball(0,.002,.021,.028,.026,.005,'#417a79',2);d.ball(0,-.002,.024,.022,.020,.004,'#8fb8a2',2);
        d.ball(.002,.003,.028,.013,.021,.002,'#292631',2);
        d.ball(-.005,.011,.031,.004,.004,.001,'#fff5d3',1);
        sweep(d,[[-.046,.003,.012,.002],[-.027,.023,.021,.006],[0,.030,.022,.006],[.027,.024,.021,.005],[.049,.009,.011,.002]],'#57494a',7);
      });
      for(let j=0;j<4;j++)feather(d,[s*(.115+j*.006),.259+j*.001,.139-j*.007],[s*(.032-j*.004),.217-j*.004,.170-j*.001],.010,j%2?'#fff0d4':'#e5d3b6','#c4ab91');
    }
    sweep(d,[[0,.194,.158,.021],[0,.180,.182,.022],[0,.150,.191,.012],[0,.138,.185,.001]],'#9a724f',12);
    sweep(d,[[-.003,.191,.175,.008],[-.005,.176,.195,.006],[0,.15,.197,.001]],'#d2a16e',6);
    for(const s of [-1,1])for(let j=0;j<6;j++){
      const x=s*(.059+j*.011),y=.128+j*.006,z=.152-j*.005;
      feather(d,[x,y,z],[x+s*.009,y-.016,z+.002],.0045,'#aa937f','#ac9681');
    }
  }
  function oracle(d,opt){
    const t=opt.time||0;baked(d,'owl-body',owlDress);
    d.group({ry:.09*Math.sin(t*.57)+.19*(opt.look||0),rz:.035*Math.sin(t*.9),y:.002*Math.sin(t*1.7)},()=>baked(d,'owl-head',owlHead));
    baked(d,'owl-staff',a=>{
      sweep(a,[[-.244,-.452,.020,.012],[-.238,-.21,.04,.010],[-.232,-.01,.058,.014],[-.230,.111,.064,.013]],'#735448',10);
      for(const y of [-.32,-.12,.058])a.tube([-.232,y,.054],[-.232,y+.009,.054],.018,.018,gold,10);
      ellipse(a,[-.230,.147,.065],.044,.052,.0048,brass);
      a.ball(-.230,.147,.065,.020,.023,.020,'#4aa3a3',2);
    });
    d.group({x:-.23,y:.147,z:.065,ry:t*.52,rz:.44},()=>ellipse(d,[0,0,0],.039,.042,.0028,gold));
  }
  decorate();
})();
