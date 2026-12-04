// The cardsharp is sculpted in positive-Z portrait space. The playing hand,
// jaw arch, brim and plumage remain separate solids from every camera angle.
(() => {
  'use strict';
  const TAU=2*Math.PI;
  const C={bone:'#dbc198',pale:'#f2dab0',ivory:'#f9e2b4',old:'#ae875d',deep:'#7d5a45',socket:'#31252c',void:'#201b22',
    claret:'#651f42',wine:'#8d2e45',velvet:'#4b2942',shadow:'#322436',red:'#ac3748',cherry:'#c74a48',oxblood:'#76243b',
    gold:'#c09055',gilt:'#ebbd71',bronze:'#8f5e3c',silk:'#dbc49e',paper:'#f1ddbc',rose:'#df775b'};
  function shell(d,rows,color,n=16){
    // Rows are [y, width, depth, centre X, centre Z]. Use axial slope as
    // well as radial curvature to avoid light seams on the sloping contours.
    const p=[],normals=[],quads=[];
    rows.forEach(([y,w,h,x=0,z=0],j)=>{
      const a=rows[Math.max(0,j-1)],b=rows[Math.min(rows.length-1,j+1)];
      for(let i=0;i<n;i++){
        const ang=i*TAU/n,s=Math.sin(ang),c=Math.cos(ang),dy=b[0]-a[0];
        p.push([x+w*s,y,z+h*c]);
        const dx=(b[3]||0)-(a[3]||0)+(b[1]-a[1])*s,dz=(b[4]||0)-(a[4]||0)+(b[2]-a[2])*c;
        normals.push([h*s*dy,-h*s*dx-w*c*dz,w*c*dy]);
        if(j+1<rows.length){const k=j*n+i,l=j*n+(i+1)%n;quads.push([k,l,l+n,k+n]);}
      }
    });
    d.mesh(p,quads,color,false,normals);
    const top=(rows.length-1)*n;
    d.mesh(p,[Array.from({length:n},(_,i)=>i),Array.from({length:n},(_,i)=>top+i)],color);
  }
  function relief(d,points,color,back=.014){
    const sides=[],n=points.length,backward=points.map(([x,y,z])=>[x,y,z-back]);
    for(let i=0;i<n;i++)sides.push([i,(i+1)%n,(i+1)%n+n,i+n]);
    d.mesh([...points,...backward],[points.map((_,i)=>i),...sides],color);
  }
  function seam(d,pts,r,c){d.line(pts,r,c,6);}
  function fabric(d,left,right,color,light){
    const verts=[],a=[],b=[];
    for(let i=0;i<left.length;i++){
      const l=left[i],r=right[i];
      verts.push(l,l.map((v,k)=>(v+r[k])*.5+(k===2?.009:0)),r);
      if(i){const h=(i-1)*3;a.push([h,h+1,h+4,h+3]);b.push([h+1,h+2,h+5,h+4]);}
    }
    d.mesh(verts,a,color);d.mesh(verts,b,light);
  }
  function bone(d,a,b,r){
    const mix=t=>a.map((v,i)=>v+(b[i]-v)*t),p=mix(.18),q=mix(.74);
    d.tube(a,p,r*.91,r*1.12,C.bone,8);d.tube(p,q,r*1.12,r*.65,C.pale,8);d.tube(q,b,r*.65,r*.91,C.bone,8);
  }
  function silkLock(d,knots,width,color,light){
    const v=[],faces=[],rim=[];
    for(let i=0;i<knots.length-1;i++){
      const a=knots[Math.max(0,i-1)],b=knots[i],c=knots[i+1],e=knots[Math.min(knots.length-1,i+2)];
      for(let j=0;j<=(i===knots.length-2?5:4);j++){
        const f=j/5,tt=f*f,t3=tt*f,u=(i+f)/(knots.length-1);
        const p=b.map((n,k)=>(2*n+(-a[k]+c[k])*f+(2*a[k]-5*n+4*c[k]-e[k])*tt+(-a[k]+3*n-3*c[k]+e[k])*t3)*.5);
        const dx=c[0]-b[0],dy=c[1]-b[1],len=Math.hypot(dx,dy)||1,w=width*Math.pow(Math.max(0,Math.sin(u*Math.PI)),.55);
        const nx=-dy/len,ny=dx/len,n=v.length;
        v.push([p[0]+nx*w,p[1]+ny*w,p[2]],[p[0]-nx*w*.22,p[1]-ny*w*.22,p[2]+w*.46],[p[0]-nx*w,p[1]-ny*w,p[2]],[p[0],p[1],p[2]-w*.37]);
        if(n){faces.push([n-4,n-3,n+1,n],[n-2,n-1,n+3,n+2],[n-1,n-4,n,n+3]);rim.push([n-3,n-2,n+2,n+1]);}
      }
    }
    d.mesh(v,faces,color);d.mesh(v,rim,light);
  }
  function silverLocks(d,t){
    const sway=.005*Math.sin(t*1.9);
    for(const s of [-1,1]){
      const x=v=>-.046+s*v;
      silkLock(d,[[x(.083),.302,-.025],[x(.129),.23,-.055],[x(.124),.148,-.050],
        [x(.151),.081,-.043],[x(.187),.070+sway,-.016]],.025,'#978075','#c9ac92');
      silkLock(d,[[x(.080),.292,-.02],[x(.122),.224,-.04],[x(.119),.15,-.012],
        [x(.162),.122,.008],[x(.176),.144+sway,.017]],.015,'#b79a7c','#e2c6a2');
      silkLock(d,[[x(.092),.284,.007],[x(.124),.233,.017],[x(.118),.197,.038],
        [x(.133),.166,.052],[x(.157),.174+sway,.058]],.012,'#b49883','#e6ccb1');
      silkLock(d,[[x(.075),.235,-.080],[x(.115),.155,-.071],[x(.087),.089,-.092],
        [x(.100),.033,-.072],[x(.124),.016+sway,-.048]],.022,'#8c756c','#baa088');
      silkLock(d,[[x(.094),.18,-.050],[x(.113),.115,-.045],[x(.09),.064,-.004],
        [x(.098),.026,.032],[x(.122),.036+sway,.043]],.012,'#ac917b','#d9be9f');
    }
  }
  function skull(d){
    // The front of the braincase recedes behind the orbital openings. The
    // eye sockets have a bone lip, a bevelled inner wall and a dark back.
    shell(d,[[-.38,.55,.41,0,-.11],[-.18,.76,.50,0,-.16],[.12,.86,.57,0,-.14],[.41,.91,.69,0,-.06],
      [.59,.87,.74,0,0],[.77,.67,.64,0,-.04],[.90,.35,.36,0,-.07],[.93,.05,.08,0,-.08]],C.bone,24);
    for(const s of [-1,1]){
      const eye=[[.13,.17,.73],[.20,.39,.72],[.42,.53,.72],[.68,.51,.63],[.80,.38,.53],[.76,.16,.49],
        [.63,.025,.58],[.40,.011,.69],[.23,.066,.76]];
      const inner=[[.200,.170,.794],[.259,.306,.802],[.434,.414,.784],[.621,.420,.697],
        [.714,.342,.612],[.680,.200,.597],[.572,.093,.668],[.400,.080,.752],[.253,.115,.792]];
      const pts=[],walls=[],rims=[],floor=[];
      for(let i=0;i<eye.length;i++){
        const a=eye[i],b=inner[i];
        pts.push([s*a[0],a[1],a[2]],[s*b[0],b[1],b[2]],[s*(.46+(b[0]-.46)*.72),.24+(b[1]-.24)*.72,b[2]-.175]);
        const k=i*3,n=(i+1)%eye.length*3;rims.push([k,n,n+1,k+1]);walls.push([k+1,n+1,n+2,k+2]);floor.push(k+2);
      }
      d.mesh(pts,rims,C.pale);d.mesh(pts,walls,C.deep);d.mesh(pts,[floor],C.void);
      // The malar arch wraps from a high cheekbone around to the temporal joint.
      const cheek=[[.26,.037,.76],[.45,-.026,.78],[.69,.03,.63],[.82,.118,.48],[.899,.05,.24],
        [.76,-.076,.48],[.63,-.145,.61],[.40,-.122,.72]];
      relief(d,cheek.map(([x,y,z])=>[s*x,y,z]),C.bone,.065);
      d.tube([s*.862,.013,.26],[s*.704,-.19,.02],.078,.064,C.old,8);
      d.tube([s*.70,-.17,.04],[s*.664,-.05,.54],.067,.039,C.bone,8);
    }
    // Nasal bridge and paired wings over a real, dark nasal aperture.
    const nose=[[-.11,.373,.70],[0,.468,.722],[.12,.366,.70],[.165,.10,.83],[.19,-.118,.815],[0,-.19,.85],[-.19,-.118,.815],[-.16,.08,.84]];
    relief(d,nose,C.pale,.15);
    relief(d,[[-.119,-.112,.866],[-.085,.019,.890],[0,.172,.903],[.085,.013,.896],[.117,-.108,.868],[.042,-.134,.882],[0,-.078,.891],[-.042,-.134,.882]],C.void,.023);
    d.tube([0,.315,.778],[0,.147,.914],.074,.030,C.ivory,9);
    // A receding dental arcade leaves negative space behind the teeth.
    shell(d,[[-.31,.55,.24,0,.535],[-.24,.63,.29,0,.53],[-.163,.60,.27,0,.55],[-.10,.46,.17,0,.55]],C.bone,18);
    shell(d,[[-.60,.51,.23,0,.46],[-.55,.61,.31,0,.47],[-.47,.64,.32,0,.445],[-.40,.57,.25,0,.43]],C.void,18);
    // The mandibular curve widens at the ramus and comes forward at the chin.
    shell(d,[[-.749,.27,.14,0,.43],[-.713,.47,.22,0,.46],[-.643,.60,.29,0,.48],[-.566,.61,.285,0,.48],[-.53,.50,.23,0,.46]],C.bone,20);
    for(const s of [-1,1]){
      const jaw=[[.29,-.63,.666],[.48,-.60,.63],[.62,-.48,.444],[.683,-.22,.293],[.75,-.14,.24],
        [.735,-.41,.215],[.68,-.64,.292],[.46,-.716,.487],[.26,-.724,.602]];
      relief(d,jaw.map(([x,y,z])=>[s*x,y,z]),C.pale,.085);
    }
    for(let i=-4;i<=4;i++){
      const a=i*.235,x=Math.sin(a)*.675,z=.837-.28*(1-Math.cos(a)),y=.013+.125*(1-Math.cos(a));
      const w=.071-.009*(Math.abs(i)/4),canine=Math.abs(i)===3;
      d.group({x,y: -.31+y,z,ry:a*.72,rz:i*.018},()=>shell(d,[[-(canine?.139:.114),w*.52,.041],[-.086,w*.91,.065],[-.023,w,.071],[.016,w*.85,.049]],C.ivory,8));
      d.group({x:x*.95,y:-.553+y*.95,z:z-.033,ry:a*.72},()=>shell(d,[[-.015,w*.68,.037],[.009,w*.90,.051],[.082,w*.86,.060],[.102,w*.59,.043]],C.bone,8));
    }
    for(const side of [-1,1])for(let j=0;j<2;j++){
      const z=.772-.035*j;seam(d,[[side*(.333+j*.085),-.168,z],[side*(.36+j*.086),-.205,z+.013]],.008,C.old);
    }
  }
  function neck(d){
    for(let i=0;i<5;i++)d.group({x:-.033+i*.002,y:.013+i*.019,z:-.008+i*.003,rz:.06},()=>{
      shell(d,[[-.011,.035,.030],[-.006,.043,.035],[.008,.046,.032],[.011,.034,.026]],i%2?C.old:C.bone,10);
    });
  }
  function feather(d,start,end,w,pale,dark,spine){
    const p=[],front=[],back=[],rib=[];
    for(let i=0;i<=18;i++){
      const t=i/18,x=start[0]+(end[0]-start[0])*t,y=start[1]+(end[1]-start[1])*t+.034*Math.sin(t*Math.PI),z=start[2]+(end[2]-start[2])*t;
      const dx=end[0]-start[0],dy=end[1]-start[1]+.034*Math.PI*Math.cos(t*Math.PI),len=Math.hypot(dx,dy),nx=-dy/len,ny=dx/len;
      const wide=w*Math.pow(Math.sin(t*Math.PI),.72),notch=i%4===2?.72:1;
      p.push([x+nx*wide*notch,y+ny*wide*notch,z-.002],[x,y,z+.005],[x-nx*wide*(i%5===2?.66:1),y-ny*wide*(i%5===2?.66:1),z-.002]);
      rib.push([x,y,z+.006]);
      if(i){const k=(i-1)*3;front.push([k,k+1,k+4,k+3]);back.push([k+1,k+2,k+5,k+4]);}
    }
    d.mesh(p,front,pale);d.mesh(p,back,dark);seam(d,rib,.0016,spine);
    for(let i=3;i<17;i+=3){
      const j=i*3,k=(i-2)*3+1;d.line([p[k],p[j]],.0012,spine,4);
    }
  }
  function hat(d,t){
    d.group({x:-.046,y:.280,z:-.012,rz:.105,ry:-.055,rx:.055},()=>{
      const p=[],top=[],bottom=[],edge=[],rim=[],n=40,steps=5;
      for(let j=0;j<steps;j++)for(let i=0;i<n;i++){
        const t=j/(steps-1),a=i*TAU/n,s=Math.sin(a),c=Math.cos(a);
        const x=s*(.110+t*.167),z=c*(.10+t*.113),y=.026+.012*t+.031*t*t*s+.020*t*t*Math.cos(2*a+.57)-.031*t*t*Math.max(0,c);
        p.push([x,y,z],[x,y-.007,z]);
        if(j===steps-1)rim.push([x,y-.001,z]);
        const k=(j*n+i)*2,l=(j*n+(i+1)%n)*2;
        if(j+1<steps){top.push([k,l,l+2*n,k+2*n]);bottom.push([k+1,l+1,l+2*n+1,k+2*n+1]);}
        else edge.push([k,k+1,l+1,l]);
      }
      d.mesh(p,top,C.wine);d.mesh(p,bottom,C.shadow);d.mesh(p,edge,C.oxblood);
      seam(d,[...rim,rim[0]],.0027,C.red);
      shell(d,[[.018,.131,.116],[.038,.139,.122],[.074,.132,.119,-.006],[.114,.120,.108,-.011],[.129,.106,.092,-.010],[.132,.069,.055,-.010]],C.claret,24);
      shell(d,[[.037,.142,.124],[.044,.144,.126],[.071,.136,.122,-.005],[.077,.133,.120,-.006]],C.red,26);
      d.group({x:-.101,y:.065,z:.09,rz:.17+.025*Math.sin(t*2.6)},()=>{
        feather(d,[0,.01,0],[-.203,.115,-.01],.030,'#eed2a0','#c18b66',C.pale);
        feather(d,[-.004,.005,-.004],[-.177,.049,-.019],.019,'#d75b54','#9e3146','#e88761');
        d.ball(0,0,.008,.021,.022,.008,C.gilt,0);d.ball(0,0,.015,.012,.014,.006,'#9f3447',0);
      });
      for(let i=0;i<8;i++){
        const a=(i-3.5)*.20,x=.14*Math.sin(a),z=.124*Math.cos(a);
        seam(d,[[x-.008,.053,z],[x-.006,.061,z+.003],[x,.067,z+.003],[x+.007,.062,z+.002],[x+.006,.058,z+.004],[x+.002,.058,z+.004]],.0021,C.gilt);
      }
    });
  }
  function coat(d){
    shell(d,[[-.473,.144,.103],[-.440,.184,.130],[-.34,.181,.131],[-.235,.145,.117],[-.165,.163,.12],
      [-.116,.190,.126],[-.088,.186,.12],[-.055,.129,.094],[-.038,.088,.062]],C.velvet,22);
    for(const s of [-1,1]){
      const collar=[[s*.023,-.045,.071],[s*.119,-.021,.045],[s*.186,-.051,.002],[s*.139,-.092,.067],[s*.066,-.14,.110]];
      relief(d,collar,C.wine,.011);
      const outer=[[s*.102,-.049,.080],[s*.165,-.076,.074],[s*.145,-.129,.104],[s*.121,-.137,.118],
        [s*.131,-.154,.115],[s*.098,-.178,.117],[s*.048,-.272,.123],[s*.026,-.348,.129]];
      const inner=[[s*.078,-.054,.091],[s*.102,-.077,.103],[s*.091,-.124,.122],[s*.080,-.138,.127],
        [s*.073,-.150,.129],[s*.063,-.178,.130],[s*.028,-.272,.133],[s*.024,-.348,.132]];
      fabric(d,outer,inner,C.oxblood,C.claret);
      seam(d,outer,.0038,C.gold);
      seam(d,inner,.0020,C.gilt);
      for(let j=0;j<4;j++){
        const t=j/4;
        const x=s*(.127-.062*t),y=-.086-.14*t,z=.097+.033*t;
        seam(d,[[x,y,z],[x-s*.006,y-.010,z+.005],[x+s*.004,y-.018,z+.006],[x+s*.009,y-.012,z+.003]],.0018,C.gold);
      }
      // Pleats emanate from the waist into the long, fitted coat.
      fabric(d,[[s*.054,-.279,.116],[s*.082,-.364,.125],[s*.101,-.459,.110]],
        [[s*.065,-.277,.114],[s*.099,-.368,.116],[s*.115,-.460,.100]],C.shadow,C.claret);
    }
    for(let i=0;i<3;i++)d.ball(.007,-.291-i*.058,.132,.010,.010,.004,C.gold,0);
    // Linen jabot, tucked under several cravat folds.
    for(let r=0;r<3;r++){
      const y=-.077-r*.028,w=.052-r*.009,z=.116+r*.005;
      fabric(d,[[-w,y,z],[-w*.8,y-.027,z+.011],[-w*.56,y-.059,z+.009]],
        [[.80*w,y-.001,z],[.61*w,y-.015,z+.013],[.29*w,y-.041,z+.016]],r%2?C.silk:C.paper,r%2?C.paper:C.silk);
    }
    shell(d,[[-.072,.063,.066,0,.009],[-.057,.091,.073,-.008,.004],[-.037,.097,.077,-.008],
      [-.015,.080,.068,-.014],[-.003,.061,.057,-.019]],C.red,16);
    const scarf1=[[-.107,-.016,.045],[-.061,-.048,.078],[.003,-.059,.085],[.068,-.027,.055],[.079,.002,.015]],
      scarf2=[[-.111,.002,.036],[-.072,-.019,.081],[.003,-.044,.097],[.066,-.016,.071],[.092,.015,.008]];
    fabric(d,scarf1,scarf2,C.cherry,C.oxblood);
    const l=[[.061,-.033,.067],[.099,-.071,.10],[.117,-.119,.127],[.135,-.161,.125],[.172,-.180,.095]],
      r=[[.083,-.017,.056],[.127,-.052,.078],[.147,-.095,.101],[.148,-.134,.110],[.174,-.178,.095]];
    fabric(d,l,r,C.red,C.oxblood);
    d.group({x:.046,y:-.061,z:.093,rz:-.27},()=>d.ball(0,0,0,.028,.019,.017,C.cherry,1));
    silkLock(d,[[-.093,-.015,.054],[-.061,-.041,.094],[-.004,-.049,.108],[.046,-.033,.093],[.086,-.002,.067]],.012,C.red,C.cherry);
    silkLock(d,[[-.085,-.009,.051],[-.043,-.028,.092],[.012,-.030,.096],[.057,-.010,.077],[.087,.005,.044]],.010,C.oxblood,C.red);
  }
  function sleeve(d,side,raised){
    const s=side,elbow=[s*(raised?.192:.218),raised?-.220:-.236,.042],shoulder=[s*.147,-.081,-.006];
    d.tube(shoulder,elbow,.078,.052,C.velvet,12);
    d.group({x:shoulder[0],y:shoulder[1]-.007,z:-.003,rz:s*.18},()=>d.ball(0,0,0,.078,.071,.078,C.claret,1));
    const wrist=[s*(raised?.231:.178),raised?-.041:-.293,raised?.128:.149];
    d.tube(elbow,wrist,.058,.048,C.claret,12);
    const vx=wrist[0]-elbow[0],vy=wrist[1]-elbow[1],vz=wrist[2]-elbow[2];
    const c0=[wrist[0]-vx*.085,wrist[1]-vy*.085,wrist[2]-vz*.085],c1=[wrist[0]+vx*.095,wrist[1]+vy*.095,wrist[2]+vz*.095];
    d.tube(c0,wrist,.048,.052,C.gold,12);d.tube(wrist,c1,.045,.055,C.silk,12);
    for(let i=-1;i<=1;i++){
      const k=i*.019;
      seam(d,[[shoulder[0]+k,shoulder[1]+.01,.064],[s*.19+k,-.145,.074],[elbow[0]+k*.5,elbow[1]+.012,.096]],.0024,i===0?C.wine:C.shadow);
    }
    return c1;
  }
  function gemRing(d,x,y,z,color){
    d.tube([x-.009,y-.002,z],[x+.009,y+.003,z],.011,.011,C.gilt,9);
    d.tube([x,y,z+.007],[x,y,z+.013],.009,.0074,C.gold,8);
    d.ball(x,y,z+.013,.0064,.0078,.0041,color,0);
  }
  function hands(d,t){
    const wrist=sleeve(d,1,true),other=sleeve(d,-1,false);
    d.group({x:wrist[0],y:wrist[1],z:wrist[2],rz:-.045+.023*Math.sin(t*2),ry:.02+.040*Math.sin(t*1.7)},()=>{
      // Paired forearm bones and four distinct metacarpals form a real open palm.
      bone(d,[-.018,-.022,-.008],[-.011,.023,.010],.011);
      bone(d,[.012,-.018,-.002],[.018,.024,.016],.009);
      const fingers=[
        [[.040,.072,.020],[.059,.116,.032],[.041,.149,.033],[.013,.156,.032]],
        [[.020,.074,.036],[.045,.103,.052],[.009,.119,.062],[-.013,.105,.066]],
        [[.002,.070,.047],[.015,.091,.071],[-.016,.095,.085],[-.034,.078,.082]],
        [[-.016,.061,.051],[-.008,.074,.080],[-.034,.072,.090],[-.046,.059,.090]]
      ];
      fingers.forEach((f,i)=>{
        bone(d,[.005-i*.006,.014,.009+i*.006],f[0],.0074-i*.00035);
        for(let j=1;j<f.length;j++){
          bone(d,f[j-1],f[j],(.0077-.00065*i)*(1-j*.115));
          if(j<3)d.ball(...f[j],.0065-i*.00055,.0056,.0060,C.bone,0);
        }
        if(i<3)gemRing(d,f[0][0]+.003,f[0][1]+.008,f[0][2]+.004,['#b72f4e','#2aab9c','#a74654'][i]);
      });
      const thumb=[[-.015,.024,.028],[-.038,.036,.058],[-.051,.058,.069],[-.042,.074,.074]];
      for(let j=1;j<thumb.length;j++)bone(d,thumb[j-1],thumb[j],.011-j*.0013);
    });
    d.group({x:other[0],y:other[1],z:other[2],rz:-.34},()=>{
      for(let j=0;j<4;j++){
        const x=(j-1.5)*.013;bone(d,[x*.47,0,0],[x,-.021,.031],.0075);
        bone(d,[x,-.021,.031],[x-.009,-.033,.062-j*.004],.0065);
        bone(d,[x-.009,-.033,.062-j*.004],[x-.019,-.041,.071-j*.004],.0045);
      }
    });
    d.group({x:.249+.006*Math.sin(t*1.4),y:.200+.017*Math.sin(t*2.8),z:.150,rx:.51+t*.55,ry:t*.82,rz:.34},()=>{
      const r=.034,b=.006;
      // Truncated corners catch the light as the ivory die turns.
      for(let k=0;k<3;k++)for(const side of [-1,1]){
        const p=[];
        for(const [a,v] of [[-r+b,-r],[r-b,-r],[r,-r+b],[r,r-b],[r-b,r],[-r+b,r],[-r,r-b],[-r,-r+b]]){
          const point=[0,0,0];point[k]=side*r;point[(k+1)%3]=a;point[(k+2)%3]=v;p.push(point);
        }
        d.mesh(p,[p.map((_,i)=>i)],C.ivory);
      }
      for(const x of [-1,1])for(const y of [-1,1])for(const z of [-1,1])
        d.mesh([[x*(r-b),y*r,z*r],[x*r,y*(r-b),z*r],[x*r,y*r,z*(r-b)]],[[0,1,2]],C.pale);
      const layouts=[[[0,0]],[[-1,-1],[1,1]],[[-1,-1],[0,0],[1,1]],[[-1,-1],[1,-1],[-1,1],[1,1]],
        [[-1,-1],[1,-1],[0,0],[-1,1],[1,1]],[[-1,-1],[1,-1],[-1,0],[1,0],[-1,1],[1,1]]];
      for(let i=0;i<6;i++){
        const axis=i%3,sign=i<3?1:-1;
        for(const [a,b] of layouts[i]){
          const p=[0,0,0];p[axis]=sign*(r+.00065);p[(axis+1)%3]=a*.016;p[(axis+2)%3]=b*.016;
          const end=p.slice();end[axis]+=sign*.0003;d.tube(p,end,.0041,.0041,C.socket,8);
        }
      }
    });
  }
  function draw(d,opt={}){
    const t=opt.time||0,breath=.003*Math.sin(t*1.9);
    d.group({y:breath,rz:.012*Math.sin(t*1.2)},()=>{
      coat(d);neck(d);silverLocks(d,t);hands(d,t);
      d.group({x:-.042,y:.181,z:.006,ry:.19+.035*Math.sin(t*1.7),rx:-.075+.017*Math.sin(t*2.2),rz:-.033,sx:.142,sy:.146,sz:.128},()=>skull(d));
      hat(d,t);
    });
  }
  window.HellGamblerSculpt=Object.freeze({draw});
})();
