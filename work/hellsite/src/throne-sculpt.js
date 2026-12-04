/* The throne faces +Z. The seat, the cast armour and the crown are separate solids. */
(() => {
  'use strict';
  const tau=2*Math.PI, sides=[-1,1];
  const P={
    stone:'#413b49',basalt:'#514650',edge:'#70616a',shadow:'#292733',leather:'#4d2a39',
    velvet:'#702d43',wine:'#982b46',silk:'#c74254',ruby:'#f15c56',coal:'#292b38',
    iron:'#404552',steel:'#59606a',silver:'#89929a',gold:'#bd8950',light:'#e4b374',
    bronze:'#7c544b',skin:'#a58798',skinLight:'#c6a8ac',skinDeep:'#735c75',
    ivory:'#d7c3bb',hair:'#c3b4b6',ash:'#928b9b',bone:'#e6d3bb'
  };
  const glow=(color,emissive=.6)=>({color,emissive});
  const norm=v=>{const k=Math.hypot(...v)||1;return v.map(q=>q/k);};
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  // Elliptical cross-sections follow the path without gaps at changes of direction.
  function sweep(d,path,col,n=9,smooth=true){
    const v=[],normals=[],faces=[];
    path.forEach(([x,y,z,wx,wz=wx],j)=>{
      const a=path[Math.max(0,j-1)],b=path[Math.min(path.length-1,j+1)];
      const tangent=norm([b[0]-a[0],b[1]-a[1],b[2]-a[2]]);
      const u=Math.abs(tangent[2])>.989?[1,0,0]:norm([tangent[1],-tangent[0],0]);
      const q=norm(cross(tangent,u)),dist=Math.hypot(b[0]-a[0],b[1]-a[1],b[2]-a[2]);
      const taper=dist?(b[3]-a[3])/dist:0;
      for(let i=0;i<n;i++){
        const ca=Math.cos(tau*i/n),sa=Math.sin(tau*i/n);
        v.push([x+wx*u[0]*ca+wz*q[0]*sa,y+wx*u[1]*ca+wz*q[1]*sa,z+wx*u[2]*ca+wz*q[2]*sa]);
        normals.push(norm(u.map((value,k)=>value*ca+q[k]*sa*wx/(wz||1)-taper*tangent[k])));
        if(j){const k=(j-1)*n,h=(i+1)%n;faces.push([k+i,k+h,k+h+n,k+i+n]);}
      }
    });
    const last=(path.length-1)*n;
    faces.push(Array.from({length:n},(_,i)=>n-1-i),Array.from({length:n},(_,i)=>last+i));
    d.mesh(v,faces,col,false,smooth?normals:null);
  }
  function plate(d,outline,peak,main,rim,side,depth=.015){
    const xyArea=outline.reduce((s,p,i)=>{const q=outline[(i+1)%outline.length];return s+p[0]*q[1]-p[1]*q[0]},0);
    const edge=xyArea>0?outline:[...outline].reverse(),n=edge.length;
    const inner=edge.map(([x,y,z])=>[x*.88+peak[0]*.12,y*.88+peak[1]*.12,z+.002]);
    const back=edge.map(([x,y,z])=>[x,y,z-depth]);
    const v=[...edge,...inner,peak,...back],face=[],lip=[],wall=[],bi=n*2+1;
    for(let i=0;i<n;i++){
      const j=(i+1)%n;lip.push([i,j,n+j,n+i]);face.push([n+i,n+j,n*2]);wall.push([i,bi+i,bi+j,j]);
    }
    wall.push(Array.from({length:n},(_,i)=>bi+n-1-i));
    d.mesh(v,face,main,false);d.mesh(v,lip,rim,false);d.mesh(v,wall,side,false);
  }
  function reflect(points,s,offsetY=0){return points.map(([x,y,z,...q])=>[x*s,y+offsetY,z,...q]);}
  function axial(d,levels,c,n=12){
    const v=[],faces=[],normals=[];
    levels.forEach(([y,w,h,z=0],j)=>{
      const a=levels[Math.max(0,j-1)],b=levels[Math.min(levels.length-1,j+1)];
      for(let i=0;i<n;i++){
        const si=Math.sin(tau*i/n),co=Math.cos(tau*i/n),dy=(b[0]-a[0])||1;
        v.push([w*si,y,z+h*co]);
        normals.push(norm([si,-(b[1]-a[1])/dy*si*si-(b[2]-a[2])/dy*co*co,co*w/h]));
        if(j){const k=(j-1)*n,l=(i+1)%n;faces.push([k+i,k+l,k+l+n,k+i+n]);}
      }
    });
    const end=n*(levels.length-1);
    faces.push(Array.from({length:n},(_,i)=>n-1-i),Array.from({length:n},(_,i)=>end+i));
    d.mesh(v,faces,c,false,normals);
  }
  function eyeStone(d,x,y,z,r){
    d.tube([x,y,z-.008],[x,y,z+.002],r,r*.89,P.gold,9);
    d.ball(x,y,z+.003,r*.74,r*.67,r*.31,glow('#d43848',.28),0);
    d.ball(x-r*.17,y+r*.18,z+r*.24,r*.18,r*.14,r*.065,glow('#ffda9b',.82),0);
  }
  function furniture(d){
    d.box(0,-.460,-.016,.846,.050,.676,P.stone);
    d.box(0,-.428,-.034,.808,.034,.633,P.edge);
    d.box(0,-.408,-.036,.780,.016,.609,P.bronze);
    d.box(0,-.318,-.090,.660,.160,.432,P.basalt);
    d.box(0,-.233,-.070,.660,.030,.448,P.gold);
    d.box(0,-.207,-.072,.642,.040,.439,P.leather);
    d.box(0,-.178,-.066,.635,.034,.427,P.velvet);
    const back=[[-.327,-.158,-.196],[-.311,.143,-.225],[-.211,.305,-.249],[-.098,.354,-.252],[0,.458,-.258],[.098,.354,-.252],[.211,.305,-.249],[.311,.143,-.225],[.327,-.158,-.196]];
    plate(d,back,[0,.090,-.204],P.basalt,P.gold,P.stone,.055);
    const pad=back.map(([x,y,z])=>[x*.87,(y+.06)*.87-.06,z+.018]);
    plate(d,pad,[0,.085,-.170],P.velvet,P.bronze,P.leather,.018);
    for(let j=-4;j<=4;j++){
      const s=Math.sign(j)||1,i=Math.abs(j),x=j*.054,top=.501-i*.043;
      const spine=[[x-.017,-.182,-.278],[x-.014,.223-i*.027,-.283],[x-.012+s*.012,top-.079,-.295],
        [x+s*.024,top,-.296],[x+.015+s*.011,top-.080,-.295],[x+.017,-.182,-.278]];
      plate(d,spine,[x,.164,-.259],i%2?P.iron:P.bronze,i%2?P.bronze:P.gold,P.shadow,.022);
    }
    // The bronze struts are also bolted to the back, visible during a turn.
    for(const sign of sides){
      d.line(reflect([[.257,-.160,-.305],[.226,-.014,-.309],[.119,.17,-.316],[0,.29,-.320]],sign),.009,P.bronze,6);
      d.line(reflect([[.166,-.160,-.308],[.106,-.084,-.313],[0,-.035,-.319]],sign),.006,P.gold,6);
      d.tube([sign*.227,-.016,-.309],[sign*.227,-.016,-.318],.012,.010,P.gold,7);
    }
    for(const s of sides){
      d.box(s*.306,-.239,.006,.096,.241,.36,P.basalt);
      d.box(s*.306,-.112,.015,.104,.026,.371,P.gold);
      d.box(s*.306,-.100,.015,.111,.016,.381,P.leather);
      for(const z of [-.114,.133]){
        const x=s*.309;
        d.tube([x,-.355,z],[x,-.152,z],.038,.030,P.edge,7);
        d.tube([x,-.164,z],[x,-.134,z],.044,.036,P.bronze,7);
      }
      d.line(reflect([[.358,-.362,.167],[.358,-.201,.167],[.358,-.171,.128],[.358,-.132,.128]],s),.004,P.gold,5);
      d.line(reflect([[.014,.398,-.239],[.107,.304,-.229],[.203,.265,-.22],[.281,.140,-.197],[.29,-.096,-.179]],s),.006,P.gold,6);
    }
  }
  function drapery(d){
    const v=[],n=17,lv=6,groups=[[],[],[]];
    const path=[[-.126,.105,.118],[-.171,.138,.175],[-.209,.113,.222],[-.259,.102,.253],[-.341,.125,.258],[-.404,.161,.258]];
    for(let j=0;j<lv;j++){
      for(let i=0;i<n;i++){
        const u=i/(n-1)*2-1,[base,width,z]=path[j],edge=Math.abs(u),fold=Math.cos(u*3.7*Math.PI+j*.35);
        const y=base+.021*(1-edge)*Math.sin(j*.82)-.027*(1-edge)*(j<3);
        v.push([u*width,y+.010*fold*(j/5),z+.024*fold*(.35+j/6)+.021*(1-edge)]);
        if(i&&j){const k=(j-1)*n+i-1;groups[((i+Math.floor(j/3))%5===0)?2:i%3===0?0:1].push([k,k+1,k+n+1,k+n]);}
      }
    }
    groups.forEach((f,i)=>d.mesh(v,f,[P.velvet,P.wine,P.silk][i],false));
    for(const idx of [0,n-1])d.line(Array.from({length:lv},(_,j)=>v[j*n+idx]),.0035,P.bronze,5);
  }
  function leg(d,s){
    const pts=arr=>reflect(arr,s);
    sweep(d,pts([[.098,-.128,.013,.095,.085],[.139,-.157,.109,.083,.074],[.197,-.190,.174,.072,.074],[.210,-.204,.18,.060,.064]]),P.shadow,12);
    sweep(d,pts([[.212,-.202,.18,.066],[.213,-.245,.160,.061],[.212,-.337,.124,.048],[.209,-.372,.138,.04]]),P.iron,11);
    plate(d,pts([[.159,-.182,.217],[.189,-.153,.233],[.238,-.160,.224],[.261,-.197,.192],[.218,-.255,.218],[.182,-.225,.228]]),[s*.212,-.185,.253],P.steel,P.gold,P.coal);
    plate(d,pts([[.184,-.257,.213],[.210,-.239,.216],[.245,-.255,.194],[.232,-.340,.164],[.205,-.370,.183],[.182,-.331,.171]]),[s*.211,-.294,.215],P.iron,P.bronze,P.coal);
    sweep(d,pts([[.207,-.369,.120,.045,.037],[.217,-.376,.168,.057,.045],[.237,-.380,.218,.053,.038],[.252,-.386,.269,.025,.023],[.257,-.386,.289,.001,.001]]),P.iron,10);
    d.line(pts([[.185,-.385,.161],[.203,-.394,.219],[.252,-.392,.276]]),.0045,P.bronze,5);
  }
  function breastplate(d){
    axial(d,[[-.175,.095,.083,.01],[-.13,.116,.090,.008],[-.061,.123,.088,.005],[.026,.161,.109,0],[.079,.193,.119,-.005],[.113,.153,.100,-.01],[.139,.071,.066,-.004]],P.coal,16);
    for(const s of sides){
      d.group({x:s*.138,y:-.018,z:-.050,rz:s*.14},()=>sweep(d,[[0,-.204,-.030,.047,.05],[0,-.081,-.042,.069,.044],[0,.018,-.042,.078,.06],[0,.09,-.040,.050,.04]],P.velvet,10));
      const outline=reflect([[.009,.091,.103],[.064,.124,.089],[.133,.128,.051],[.185,.095,.043],[.161,.046,.101],[.098,.037,.115],[.045,.009,.111],[.013,-.010,.111]],s);
      plate(d,outline,[s*.089,.082,.145],P.iron,P.bronze,P.shadow,.025);
      const border=reflect([[.014,.077,.118],[.072,.103,.128],[.138,.104,.095],[.165,.087,.078]],s);
      d.line(border,.006,P.wine,6);
      for(let j=0;j<3;j++){
        const y=.036-j*.046, w=.139-j*.010;
        const arr=[[.009,y-.031,.108],[w*.52,y+.012,.114],[w,y+.018,.088],[w*.93,y-.023,.09],[w*.47,y-.028,.115],[.014,y-.057,.104]];
        plate(d,reflect(arr,s),[s*.071,y-.008,.128],j===2?P.iron:P.coal,j%2?P.bronze:P.steel,P.shadow,.017);
      }
      d.line(reflect([[.012,-.095,.107],[.066,-.074,.118],[.112,-.069,.095]],s),.0045,P.gold,6);
      plate(d,reflect([[.005,-.126,.113],[.093,-.095,.106],[.122,-.116,.088],[.102,-.134,.113],[.016,-.151,.118]],s),[s*.065,-.123,.13],P.bronze,P.gold,P.shadow);
    }
    const blaze=[[-.023,.088,.115],[0,.118,.106],[.023,.088,.115],[.012,.032,.118],[.006,.009,.122],[0,-.068,.111],[-.008,.013,.119],[-.010,.034,.119]];
    plate(d,blaze,[0,.061,.144],P.wine,P.ruby,P.leather);
    eyeStone(d,0,-.117,.132,.017);
    axial(d,[[.111,.062,.062,0],[.143,.072,.059,0],[.171,.061,.055,.012]],P.skinDeep,12);
    for(const s of sides)plate(d,reflect([[.021,.115,.072],[.101,.151,.017],[.114,.135,-.028],[.082,.087,.034],[.024,.093,.094]],s),
      [s*.070,.119,.085],P.coal,P.gold,P.shadow);
  }
  function pauldron(d,s){
    const pts=a=>reflect(a,s);
    sweep(d,pts([[.137,.071,-.006,.092,.081],[.184,.073,-.002,.095,.096],[.228,.052,-.005,.076,.084],[.262,.034,-.011,.050,.062]]),P.coal,11);
    plate(d,pts([[.121,.099,.060],[.170,.147,.018],[.234,.132,-.016],[.302,.100,-.057],[.340,.151,-.079],
      [.287,.058,.030],[.232,.030,.086],[.167,.049,.100]]),[s*.215,.096,.101],P.iron,P.gold,P.shadow,.055);
    plate(d,pts([[.155,.040,.084],[.216,.039,.104],[.290,.069,.036],[.335,.087,-.028],[.291,.023,.047],
      [.264,-.003,.077],[.209,-.006,.094],[.160,.018,.093]]),[s*.241,.027,.104],P.coal,P.bronze,P.shadow,.027);
    sweep(d,pts([[.209,.098,-.002,.034],[.237,.139,-.017,.022],[.280,.194,-.031,.001]]),P.iron,7,false);
    sweep(d,pts([[.202,.071,-.065,.029],[.224,.099,-.095,.020],[.268,.133,-.142,.001]]),P.steel,7,false);
    eyeStone(d,s*.147,.087,.098,.023);
  }
  function arm(d,s,a){
    const hand=[s*(.297+a*.084),-.073+a*.152,.182+a*.075];
    const elbow=[s*(.275+a*.030),-.093+a*.023,.024];
    const shoulder=[s*.206,.041,-.01];
    sweep(d,[[...shoulder,.060], [s*.245,-.012,.004,.061],[...elbow,.048]],P.iron,11);
    for(let i=0;i<4;i++){
      const f=.1+i*.18,p=elbow.map((v,j)=>v+(shoulder[j]-v)*f),q=elbow.map((v,j)=>v+(shoulder[j]-v)*(f+.072));
      d.tube(p,q,.051+.008*f,.052+.008*f,i%2?P.coal:P.bronze,10);
    }
    sweep(d,[[...elbow,.050],[s*(.282+a*.044),-.079+a*.064,.076+a*.027,.056],[s*(.296+a*.072),-.071+a*.127,.153+a*.062,.044],[...hand,.043]],P.iron,11);
    for(const [f,r] of [[.32,.056],[.55,.053],[.80,.049]]){
      const p=elbow.map((v,j)=>v+(hand[j]-v)*f),q=elbow.map((v,j)=>v+(hand[j]-v)*(f+.055));
      d.tube(p,q,r,r*.94,f>.75?P.gold:P.steel,10);
    }
    d.group({x:hand[0],y:hand[1],z:hand[2],rx:-a*.65,rz:s*a*.36},()=>{
      d.ball(0,-.002,.016,.051,.035,.051,P.iron,0);
      plate(d,reflect([[-.042,.004,.025],[-.026,.030,.001],[.014,.033,-.014],[.042,.019,.004],[.038,-.001,.034],[.012,-.014,.055],[-.026,-.010,.044]],s),[s*.001,.025,.044],P.steel,P.bronze,P.coal,.012);
      for(let j=0;j<4;j++){
        const x=s*(-.030+j*.018),y=(j===3?.004:0),front=.049-Math.abs(j-1.25)*.005;
        sweep(d,[[x,.004+y,front-.014,.011],[x+s*.002,-.006,front+.006,.012],[x+s*.005,-.021+y,front+.010,.007],[x+s*.007,-.037+y,front+.005,.001]],j%2?P.light:P.gold,7);
      }
      sweep(d,reflect([[-.035,.001,.004,.015],[-.049,-.008,.022,.014],[-.054,-.020,.034,.010],[-.052,-.032,.033,.001]],s),P.gold,7);
    });
  }
  function headHorn(d,s){
    const nodes=[[.058,.047,-.020,.034,.035],[.092,.057,-.030,.048,.045],[.130,.067,-.042,.058,.049],
      [.171,.084,-.051,.057,.049],[.213,.095,-.063,.051,.046],[.245,.095,-.073,.046,.041],
      [.276,.103,-.080,.043,.036],[.296,.124,-.083,.034,.029],[.307,.151,-.082,.026,.024],
      [.302,.173,-.075,.018,.018],[.287,.192,-.063,.010,.010],[.268,.210,-.052,.001,.001]];
    sweep(d,reflect(nodes,s),P.coal,13);
    for(let i=2;i<=9;i++){
      const a=nodes[i-1],b=nodes[i],c=nodes[i+1],r=b[3],w=b[4];
      const band=[[b[0]*.77+a[0]*.23,b[1]*.77+a[1]*.23,b[2]*.77+a[2]*.23,r*.97,w*.97],
        [b[0],b[1],b[2],r*1.055,w*1.055],[b[0]*.77+c[0]*.23,b[1]*.77+c[1]*.23,b[2]*.77+c[2]*.23,r*.982,w*.982]];
      sweep(d,reflect(band,s),i===2||i===9?P.gold:i%3===0?P.bronze:P.steel,11);
    }
  }
  function head(d,t,a){
    d.group({y:.204,z:.020,rx:a*.10+.025,ry:Math.sin(t*.71)*.027,rz:a*.025},()=>{
      axial(d,[[-.067,.017,.022,.046],[-.055,.044,.045,.037],[-.033,.064,.057,.024],[-.002,.077,.072,.009],
        [.030,.081,.076,.003],[.059,.076,.071,-.004],[.084,.060,.063,-.014],[.093,.042,.046,-.018]],P.skin,16);
      for(const s of sides){
        // Layered locks flow from the crown around the shoulder rather than hanging vertically.
        for(let i=0;i<5;i++){
          const z=-.062+i*.024,y=.074-i*.006,x=.044+i*.006;
          sweep(d,reflect([[x,y,z,.026,.019],[.078+i*.003,.048-i*.004,z-.014,.030,.019],[.087+i*.006,.004,z-.018,.030,.018],
            [.087+i*.007,-.046,z-.017,.023,.014],[.111+i*.007,-.075,z-.019,.014,.009],[.122+i*.008,-.095+i*.008,z-.009,.001,.001]],s),
            [P.ash,'#b3a3ad',P.ivory,P.hair,'#ddd0c1'][i],8);
        }
        headHorn(d,s);
        // Deep eyes are pitched upward at the outer corners beneath a cast brow.
        plate(d,reflect([[.010,.012,.082],[.025,.024,.081],[.062,.024,.064],[.055,.004,.070],[.031,-.001,.078]],s),
          [s*.033,.011,.085],P.skinDeep,P.skinDeep,P.shadow,.007);
        plate(d,reflect([[.014,.010,.087],[.049,.017,.079],[.055,.017,.073],[.042,.006,.082],[.022,.005,.087]],s),
          [s*.030,.011,.089],glow('#ffc167',1),P.skinDeep,P.shadow,.004);
        plate(d,reflect([[.008,.016,.087],[.012,.036,.074],[.041,.043,.072],[.069,.038,.046],[.055,.026,.072],[.028,.023,.085]],s),
          [s*.034,.032,.088],P.skinLight,P.skinDeep,P.skinDeep,.009);
        plate(d,reflect([[.029,-.006,.077],[.063,.006,.069],[.069,-.004,.054],[.055,-.025,.065],[.035,-.022,.071]],s),[s*.052,-.009,.077],P.skinLight,P.skin,P.skinDeep,.008);
        plate(d,reflect([[.005,.036,.080],[.044,.047,.075],[.083,.063,.023],[.067,.084,-.012],[.037,.074,.052],[.012,.067,.069]],s),
          [s*.034,.060,.085],P.coal,P.gold,P.bronze,.012);
        sweep(d,reflect([[.054,.061,-.005,.015],[.067,.101,-.023,.010],[.077,.119,-.030,.001]],s),P.bronze,7,false);
        sweep(d,reflect([[.070,.006,.012,.017],[.090,.014,.008,.015],[.116,.037,-.006,.001]],s),P.skinDeep,8);
      }
      plate(d,[[-.015,.025,.079],[0,.036,.083],[.014,.025,.079],[.010,-.009,.086],[.015,-.014,.086],[0,-.020,.095],[-.016,-.015,.085]],
        [0,-.007,.106],P.skinLight,P.skin,P.skinDeep);
      d.line([[-.029,-.035,.080],[-.010,-.031,.086],[.008,-.031,.086],[.028,-.034,.079]],.0028,P.skinDeep,5);
      plate(d,[[-.028,-.041,.079],[-.004,-.045,.084],[.022,-.040,.079],[.012,-.053,.078],[-.010,-.056,.078]],
        [0,-.048,.086],P.skinLight,P.skin,P.skinDeep,.006);
      plate(d,[[-.017,.062,.084],[0,.098,.060],[.016,.062,.084],[0,.032,.092]],[0,.065,.101],P.bronze,P.gold,P.coal,.016);
      eyeStone(d,0,.064,.098,.008);
    });
  }
  function draw(d,opt={}){
    const t=opt.time||0,a=Math.min(1,Math.max(0,opt.action||0)),breath=.0023*Math.sin(t*1.72);
    furniture(d);
    sides.forEach(s=>leg(d,s));drapery(d);
    d.group({y:breath,rx:-.052*a},()=>{
      breastplate(d);
      sides.forEach(s=>{arm(d,s,a);pauldron(d,s);});
      head(d,t,a);
    });
  }
  window.HellThroneSculpt=Object.freeze({draw});
})();
