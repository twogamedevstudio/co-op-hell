(() => {
  'use strict';
  const tau=Math.PI*2;
  const P={ink:'#241824',dark:'#342432',iron:'#535369',silver:'#cbd5df',ice:'#f8f4de',bronze:'#77432b',gold:'#d39744',
    gilt:'#f1bd58',light:'#ffe39a',leather:'#533538',red:'#b72840',coral:'#f05e55',mint:'#40d5c2',deep:'#126573',
    aqua:'#8ff6dd',plum:'#553751',violet:'#8a6087',bone:'#e7d5ad'};
  const glow=(color,emissive=.65)=>({color,emissive});
  const clamp=(v,l,h)=>Math.max(l,Math.min(h,v));
  function poly(d,points,color,indices){
    d.mesh(points,indices||[points.map((_,i)=>i)],color,false);
  }
  // Ear-clipping keeps concave castings and inscribed shapes correct under
  // a triangle-fan renderer. Front and back are physical, separate surfaces.
  const triCache=new Map();
  function triangles(points){
    const key=points.map(p=>p[0]+','+p[1]).join('|');
    if(triCache.has(key))return triCache.get(key);
    const n=points.length, cross=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
    const ids=Array.from({length:n},(_,i)=>i);
    if(points.reduce((s,p,i)=>s+p[0]*points[(i+1)%n][1]-points[(i+1)%n][0]*p[1],0)<0)ids.reverse();
    const out=[];
    for(let guard=0;ids.length>3&&guard<n*n;guard++){
      let cut=false;
      for(let k=0;k<ids.length;k++){
        const i=ids[(k+ids.length-1)%ids.length],j=ids[k],l=ids[(k+1)%ids.length],a=points[i],b=points[j],c=points[l];
        if(cross(a,b,c)<1e-8)continue;
        if(ids.some(v=>v!==i&&v!==j&&v!==l&&cross(a,b,points[v])>1e-8&&cross(b,c,points[v])>1e-8&&cross(c,a,points[v])>1e-8))continue;
        out.push([i,j,l]);ids.splice(k,1);cut=true;break;
      }
      if(!cut)break;
    }
    for(let i=1;i+1<ids.length;i++)out.push([ids[0],ids[i],ids[i+1]]);
    if(triCache.size<768)triCache.set(key,out);return out;
  }
  function plate(d,xy,zBack,zFront,front,side=front,back=side){
    const n=xy.length,faces=triangles(xy),a=xy.map(p=>[p[0],p[1],zFront]),b=xy.map(p=>[p[0],p[1],zBack]);
    poly(d,a,front,faces);poly(d,b,back,faces);
    const walls=xy.map((_,i)=>[i,(i+1)%n,(i+1)%n+n,i+n]);poly(d,[...a,...b],side,walls);
  }
  function tubeY(d,x,y1,y2,z,r1,r2,color,n=10){d.tube([x,y1,z],[x,y2,z],r1,r2,color,n);}
  function ribbon(d,spine,widths,color,lit,dark){
    // The alternating ridge is shared by both satin folds.
    const verts=[];
    spine.forEach(([x,y,z],i)=>{
      const prev=spine[Math.max(0,i-1)],next=spine[Math.min(spine.length-1,i+1)];
      const dx=next[0]-prev[0],dy=next[1]-prev[1],len=Math.hypot(dx,dy)||1,w=widths[i];
      const px=-dy/len*w,py=dx/len*w;
      verts.push([x+px,y+py,z],[x,y,z+w*.57],[x-px,y-py,z-w*.18]);
    });
    const a=[],b=[];for(let i=0;i+1<spine.length;i++){const j=i*3;a.push([j,j+3,j+4,j+1]);b.push([j+1,j+4,j+5,j+2]);}
    poly(d,verts,lit,a);poly(d,verts,color,b);
    if(dark)poly(d,verts.map(p=>[p[0],p[1],p[2]-.012]),dark,[...a,...b]);
  }
  function bezel(d,x,y,z,r,stone,highlight,shadow,zScale=1){
    d.tube([x,y,z-.035],[x,y,z+.014],r,r*.96,P.bronze,12);
    d.tube([x,y,z+.011],[x,y,z+.032],r*.98,r*.81,P.light,12);
    const verts=Array.from({length:10},(_,i)=>[x+r*.79*Math.cos(tau*i/10),y+r*.79*Math.sin(tau*i/10),z+.034]);
    verts.push([x-r*.12,y+r*.16,z+.034+r*.41*zScale]);
    [stone,highlight,shadow].forEach((col,k)=>{
      const f=[];for(let i=0;i<10;i++)if((i>=1&&i<=3?1:i>=6&&i<=8?2:0)===k)f.push([i,(i+1)%10,10]);
      poly(d,verts,col,f);
    });
    d.ball(x-r*.35,y+r*.37,z+.04+r*.19*zScale,r*.11,r*.075,.007,glow('#fff9da',.84),0);
  }
  function ringBody(d,levels,palette,n=10){
    const points=[];levels.forEach(([y,rx,rz,x=0,z=0])=>{
      for(let i=0;i<n;i++)points.push([x+Math.sin(tau*i/n)*rx,y,z+Math.cos(tau*i/n)*rz]);
    });
    const groups=palette.map(()=>[]);
    for(let k=0;k<levels.length-1;k++)for(let i=0;i<n;i++){
      const j=(i+1)%n,q=k*n;
      const shade=i===n-1?0:i===0||i===1?Math.min(1,palette.length-1):i===2?Math.min(2,palette.length-1):Math.min(3,palette.length-1);
      groups[shade].push([q+i,q+j,q+n+j,q+n+i]);
    }
    groups.forEach((faces,i)=>{if(faces.length)poly(d,points,palette[i],faces);});
    poly(d,points,palette[0],[Array.from({length:n},(_,i)=>i),Array.from({length:n},(_,i)=>points.length-i-1)]);
  }
  function helix(d,start,end,r,turns,width,color){
    const verts=[],faces=[],segments=Math.ceil(turns*11);
    for(let i=0;i<=segments;i++){
      const u=i/segments,a=u*tau*turns,y=start+(end-start)*u,s=Math.sin(a),c=Math.cos(a);
      verts.push([s*r,y-width,c*r],[s*(r+width),y,c*(r+width)],[s*r,y+width,c*r]);
      if(i){const j=(i-1)*3;faces.push([j,j+3,j+4,j+1],[j+1,j+4,j+5,j+2]);}
    }
    poly(d,verts,color,faces);
  }
  const bladeSection=[[-1,0],[-.84,.59],[0,1],[.84,.59],[1,0],[.84,-.58],[0,-.88],[-.84,-.58]];
  const bladeRings=[[.797,.09,.044],[.891,.198,.068],[.93,.184,.070],[1.72,.143,.061],[1.763,.139,.058],[2,.001,.001]];
  const gemSection=[[-1,0],[-.66,.97],[.66,.97],[1,0],[.69,-.72],[0,-1],[-.69,-.72]];
  const gemRings=[[1.299,.009,.009],[1.497,.133,.092],[1.624,.220,.122],[1.713,.211,.123],[1.787,.167,.101],[1.995,.001,.001]];
  // Clip to the same triangle fan used by the solid. Each UV maps to the actual
  // front facet, including its ridge, beveled edges and longitudinal slope.
  function facePatch(rings,section,frontFacets,width,height,cy){
    const xmin=-width*.5,xmax=-xmin,ymin=cy-height*.5,ymax=cy+height*.5;
    function cut(points,axis,limit,sign){
      const result=[];
      if(!points.length)return result;
      let previous=points[points.length-1],before=(previous[axis]-limit)*sign;
      for(const next of points){
        const after=(next[axis]-limit)*sign;
        if((before<0)!==(after<0)){
          const f=before/(before-after);
          result.push(previous.map((v,i)=>v+(next[i]-v)*f));
        }
        if(after>=0)result.push(next);
        previous=next;before=after;
      }
      return result;
    }
    const point=(k,i)=>[rings[k][1]*section[i][0],rings[k][0],rings[k][2]*section[i][1]];
    const verts=[];
    for(let k=0;k+1<rings.length;k++){
      if(rings[k+1][0]<ymin||rings[k][0]>ymax)continue;
      for(let j=0;j<frontFacets;j++){
        const a=point(k,j),b=point(k,j+1),c=point(k+1,j+1),e=point(k+1,j);
        for(let tri of [[a,b,c],[a,c,e]]){
          for(const [axis,limit,sign] of [[0,xmin,1],[0,xmax,-1],[1,ymin,1],[1,ymax,-1]])tri=cut(tri,axis,limit,sign);
          for(let i=1;i+1<tri.length;i++)for(const p of [tri[0],tri[i],tri[i+1]])
            verts.push([p[0],p[1],p[2],(p[0]-xmin)/width,(ymax-p[1])/height]);
        }
      }
    }
    return verts;
  }
  const weaponAnchors={sword:[0,1.305,.086],wand:[0,1.662,.144]};
  const facePatches=[facePatch(bladeRings,bladeSection,4,.328,.325,weaponAnchors.sword[1]),
    facePatch(gemRings,gemSection,3,.37,.337,weaponAnchors.wand[1])];
  const expressionTiles={idle:0,action:1,win:2,lose:3,blink:8,shock:10,hurt:12,cheer:14};
  function faceTile(player,mood){
    const base=expressionTiles[mood]??0;
    return base+(player===1?(base<8?4:1):0);
  }
  const headPatches=new WeakMap();
  const directWindows=[[.325,.325],[.296,.296]];
  function facialSurface(d,wand,mood,opt){
    const i=wand?1:0;
    let patch=facePatches[i];
    if(window.Hell3D?.faceArt?.()==='faces'){
      const fit=opt.headUV??directWindows[i];
      if(!headPatches.has(fit))headPatches.set(fit,wand?
        facePatch(gemRings,gemSection,3,...fit,weaponAnchors.wand[1]):
        facePatch(bladeRings,bladeSection,4,...fit,weaponAnchors.sword[1]));
      patch=headPatches.get(fit);
    }
    d.decal(patch,faceTile(opt.player??i,mood),opt.lowMotion?0:opt.time);
  }
  function weaponUpgrade(d,id,level){
    for(let tier=1;tier<=Math.min(3,Number(level)||0);tier++){
      const mesh=window.HellDemoMeshes?.[id+'_upgrade_'+tier];
      if(mesh)d.asset(mesh);
    }
  }
  function steelBlade(d){
    const cross=bladeSection,levels=bladeRings;
    const verts=[];levels.forEach(([y,w,depth])=>cross.forEach(([x,z])=>verts.push([x*w,y,z*depth])));
    const tones=['#fff0cc','#c7c1c6','#a2a4b4','#f4e3c9','#888393','#777080','#9599a7','#e4cdb6'];
    tones.forEach((color,j)=>{const faces=[];for(let k=0;k<levels.length-1;k++){const n=k*8,q=(j+1)%8;faces.push([n+j,n+q,n+8+q,n+8+j]);}poly(d,verts,color,faces);});
    poly(d,[[-.142,1.493,.046],[-.064,1.637,.058],[-.005,1.678,.066],[-.130,1.485,.047]],'#ede3d6');
    poly(d,[[.095,1.537,.05],[.129,1.625,.045],[.129,1.596,.045]],'#fff1cd');
    poly(d,[[-.140,1.734,.016],[0,1.872,.034],[0,1.899,.033]],'#f1d9ab');
    for(const s of [-1,1]){
      const shoulder=[[.072,.816],[.142,.856],[.198,.903],[.180,.925],[.142,.899],[.117,.879],[.088,.874]];
      plate(d,shoulder.map(([x,y])=>[x*s,y]),-.029,.052,P.gold,P.bronze);
      const inset=[[.118,.871],[.153,.907],[.180,.921],[.164,.897]];
      poly(d,inset.map(([x,y])=>[x*s,y,.055]),P.light,triangles(inset));
    }
  }
  function weaponTransform(kind,opt){
    const t=opt.time||0,a=clamp(opt.action||0,0,1),m=opt.face||'idle',lose=m==='lose';
    // winMix lets a caller ease the victory sway in, so switching the face to 'win' does not snap the weapon.
    const w=lose?0:clamp(opt.winMix??Number(m==='win'||m==='cheer'),0,1),toWin=(base,won)=>base+(won-base)*w;
    if(kind==='wand'){
      const channel=opt.held||opt.pose==='channel';
      const lean=lose?-.08*Math.sin(t*23):toWin(channel?.08*a*Math.sin(t*14):.39*a,.12+.05*Math.sin(t*5));
      const bob=lose?.03+.055*Math.abs(Math.sin(t*9)):toWin(.01*Math.sin(t*3.2+.9),.05+.08*Math.abs(Math.sin(t*4.4+.65)));
      return {y:bob,rz:lean,ry:toWin(a*.12,-.085*Math.sin(t*4)),rx:channel?.03*Math.sin(t*13):-a*.075};
    }
    const guard=opt.pose==='guard',hammer=opt.pose==='hammer',charge=opt.pose==='charge';
    const lean=lose?.10*Math.sin(t*21):toWin(guard?-.17*a:hammer?.35*a:charge?-.20*a:-.51*a,-.10+.025*Math.sin(t*6));
    const bob=lose?.035+.040*Math.abs(Math.sin(t*10)):toWin(.010*Math.sin(t*3.2),.025+.060*Math.abs(Math.sin(t*4.4)));
    return {y:bob,rz:lean,rx:lose?-.06:hammer?-.11*a:.035*a,ry:toWin(-.13*a,.09*Math.sin(t*4))};
  }
  function sword(d,opt) {
    const t=opt.time||0,a=clamp(opt.action||0,0,1),m=opt.face||'idle';
    d.group(weaponTransform('sword',opt),()=>{
      steelBlade(d);
      tubeY(d,0,.077,.66,0,.052,.060,P.leather,10);
      helix(d,.103,.641,.056,4.9,.010,'#2f2630');helix(d,.11,.646,.057,4.9,.0035,'#997256');
      tubeY(d,0,.056,.103,0,.065,.068,P.gilt);tubeY(d,0,.232,.253,0,.061,.064,P.gold);
      tubeY(d,0,.602,.631,0,.068,.067,P.gilt);tubeY(d,0,.644,.704,0,.057,.086,P.bronze);
      d.ball(0,.057,0,.072,.057,.066,P.gilt,1);tubeY(d,0,.084,.105,0,.065,.061,P.light);
      for(const y of [.246,.615])for(const x of [-.037,0,.037])d.ball(x,y,.053,.0055,.0055,.0055,'#ffe08d',0);
      for(const sign of [-1,1]){
        const shape=[[.016,.745],[.093,.793],[.209,.764],[.305,.774],[.337,.809],[.349,.829],[.383,.793],[.397,.741],[.385,.690],[.361,.666],[.343,.698],[.271,.719],[.144,.720],[.070,.693]];
        plate(d,shape.map(([x,y])=>[sign*x,y]),-.052,.056,P.gold,P.bronze);
        const facet=[[.077,.753],[.185,.748],[.287,.753],[.347,.792],[.367,.804],[.340,.753],[.279,.738],[.137,.737]];
        poly(d,facet.map(([x,y])=>[sign*x,y,.059]),P.light,triangles(facet));
        const shade=[[.343,.749],[.370,.786],[.385,.745],[.38,.7],[.366,.728]];
        poly(d,shade.map(([x,y])=>[sign*x,y,.059]),'#ae7236',triangles(shade));
      }
      // Two distinct trailing tails, plus a thick fold where the silk is knotted.
      const wave=Math.sin(t*4.2)*.026+a*.053;
      ribbon(d,[[-.112,.797,-.010],[-.166,.720,.009],[-.25,.655,.017],[-.37,.62,.024],[-.52,.58,-.02],[-.67,.455+wave,-.026],[-.747,.353+wave,-.035]],
        [.015,.031,.049,.056,.050,.034,.001],P.red,'#e7474c','#77263b');
      ribbon(d,[[-.115,.797,-.006],[-.178,.735,.001],[-.248,.694,-.006],[-.37,.677,.024],[-.52,.711,-.009],[-.656,.65-wave,-.027]],
        [.012,.027,.042,.047,.031,.001],'#9b203e','#dd3f4a','#651f36');
      d.group({x:0,y:.824,rz:.12},()=>{d.ball(0,0,0,.178,.066,.073,'#b32c40',1);});
      d.group({x:-.024,y:.843,rz:.21},()=>{d.ball(0,0,.015,.139,.039,.073,'#d74849',1);});
      d.group({x:-.108,y:.802,z:.016,rz:-.45},()=>d.ball(0,0,0,.041,.037,.045,'#aa293c',1));
      bezel(d,0,.745,.035,.096,'#cc2841','#ff6959','#89223e');
      window.HellModelFinish?.weapon(d,'sword',opt);
      weaponUpgrade(d,'sword',opt.level);
      if(opt.inkFace!==false)facialSurface(d,false,m,opt);
    });
  }
  function wand(d,opt){
    const t=opt.time||0,a=clamp(opt.action||0,0,1),m=opt.face||'idle',channel=opt.held||opt.pose==='channel';
    d.group(weaponTransform('wand',opt),()=>{
      tubeY(d,0,.096,1.36,0,.039,.058,'#574036',11);
      tubeY(d,0,.11,.144,0,.051,.047,P.gilt);ringBody(d,[[.002,.004,.004],[.082,.053,.047],[.133,.032,.032]],['#42d6c1','#83efcf','#1ca997','#1c6e74'],7);
      tubeY(d,0,.105,.129,0,.060,.050,P.gold);
      // A raised gold vine traces both sides of the tapered wood shaft.
      const vine=[],flanks=[],hi=[];
      for(let i=0;i<=36;i++){
        const u=i/36,ang=u*tau*1.68-.50,r=.047+u*.021,y=.18+u*1.115;
        vine.push([Math.sin(ang-.19)*r,y-.011,Math.cos(ang-.19)*r],[Math.sin(ang)*(r+.008),y,Math.cos(ang)*(r+.008)],
          [Math.sin(ang+.19)*r,y+.009,Math.cos(ang+.19)*r]);
        if(i){const n=(i-1)*3;flanks.push([n,n+3,n+4,n+1]);hi.push([n+1,n+4,n+5,n+2]);}
      }
      poly(d,vine,P.gold,flanks);poly(d,vine,P.light,hi);
      tubeY(d,0,.272,.302,0,.051,.054,P.gilt);
      tubeY(d,0,1.23,1.30,0,.057,.081,P.bronze);
      tubeY(d,0,1.285,1.322,0,.089,.087,P.gilt);
      for(const s of [-1,1]){
        const inlay=[[0,1.265],[.061,1.196],[.034,1.167],[.015,1.125],[.054,1.074],[.035,1.041],[.016,1.074],[-.004,1.105],[-.001,1.157],[.035,1.198]];
        plate(d,inlay.map(([x,y])=>[x*s,y]),.032,.049,P.gilt,P.bronze);
      }
      bezel(d,0,1.19,.034,.047,'#1fa49d','#81ead2','#195e70');
      // Eight longitudinal surfaces give the translucent-looking table genuine depth.
      const v=[],rings=gemRings,section=gemSection;
      rings.forEach(([y,w,z])=>section.forEach(([xx,zz])=>v.push([w*xx,y,z*zz])));
      const palette=['#35bfbe','#74dfcb','#20a8ad','#126878','#227e88','#208c94','#197e88'];
      for(let j=0;j<7;j++){const faces=[];for(let k=0;k<rings.length-1;k++){const o=k*7,l=(j+1)%7;faces.push([o+j,o+l,o+7+l,o+7+j]);}poly(d,v,palette[j],faces);}
      poly(d,[[0,1.984,.009],[-.131,1.783,.100],[-.072,1.817,.089]],glow('#d2f8c4',.45));
      poly(d,[[-.215,1.629,.011],[-.145,1.709,.119],[-.130,1.775,.101]],'#a0f4d6');
      poly(d,[[0,1.312,.018],[-.092,1.49,.090],[.02,1.405,.058]],'#a3eed0');
      for(const side of [-1,1]){
        const claw=[[.043,1.291],[.062,1.354],[.156,1.432],[.241,1.471],[.246,1.598],[.283,1.662],[.255,1.710],[.197,1.785],[.184,1.797],[.216,1.674],[.202,1.609],[.197,1.519],[.136,1.489],[.117,1.558],[.125,1.591],[.095,1.56],[.078,1.50],[.080,1.46],[.026,1.337]];
        plate(d,claw.map(([x,y])=>[x*side,y]),-.042,.046,P.gold,P.bronze);
        const bevel=[[.044,1.321],[.144,1.446],[.223,1.499],[.227,1.628],[.261,1.668],[.209,1.754],[.247,1.665],[.213,1.615],[.212,1.509],[.135,1.465]];
        poly(d,bevel.map(([x,y])=>[x*side,y,.05]),P.light,triangles(bevel));
      }
      const w=Math.sin(t*4+.6)*.026-a*.03;
      ribbon(d,[[.065,1.263,-.004],[.106,1.242,.010],[.16,1.218,.014],[.247,1.226,.004],[.358,1.282,-.015],[.448,1.251+w,-.02],[.514,1.202+w,-.02]],
        [.012,.021,.032,.037,.030,.023,.001],'#187d83','#4dcaba','#15505e');
      ribbon(d,[[.065,1.263,-.004],[.102,1.216,.006],[.16,1.165,.002],[.272,1.102,-.002],[.392,1.072-w,-.024],[.455,.978-w,-.034]],
        [.012,.021,.035,.032,.024,.001],'#217d85','#65c8ae','#185660');
      d.ball(.054,1.265,0,.040,.040,.045,'#2c9f92',1);
      window.HellModelFinish?.weapon(d,'wand',opt);
      weaponUpgrade(d,'wand',opt.level);
      if(opt.inkFace!==false)facialSurface(d,true,m,opt);
      if(a>.15&&channel){
        const pts=Array.from({length:11},(_,i)=>{const ang=t*5.5+i*.40;return [Math.cos(ang)*.255,1.59+Math.sin(ang)*.12,Math.sin(ang)*.23];});
        d.line(pts,.006,glow('#a0f7da',1),4);
      }
    });
  }
  function chest(d,opt){
    d.box(0,-.118,0,.85,.36,.49,'#663e38');d.box(0,-.275,0,.90,.063,.53,P.bronze);
    for(const side of [-1,1]){
      d.box(side*.359,-.12,.01,.057,.35,.54,P.gold);
      for(const x of [-.29,.29])for(const y of [-.22,-.035])d.ball(x,y,side*.249,.019,.019,.015,P.gold,0);
    }
    d.group({y:.072,z:-.23,rx:-(opt.open||0)*1.20},()=>{
      const side=[[-.25,0],[-.25,.079],[-.18,.189],[-.08,.231],[.08,.231],[.18,.189],[.25,.079],[.25,0]];
      const points=[];[-.432,.432].forEach(x=>side.forEach(([z,y])=>points.push([x,y,z+.23])));
      const sides=side.map((_,i)=>[i,(i+1)%8,(i+1)%8+8,i+8]);poly(d,points,'#8b513d',sides);
      poly(d,points,P.bronze,[[0,1,2,3,4,5,6,7],[15,14,13,12,11,10,9,8]]);
      for(const x of [-.351,.351])d.line(side.map(([z,y])=>[x,y+.01,z+.23]),.025,P.gilt,6);
      if(opt.open>.03){
        d.box(0,-.006,.23,.767,.016,.39,'#633d34');
        for(const x of [-.278,.278]){
          d.box(x,-.018,.23,.043,.014,.39,P.bronze);
          for(const z of [.09,.35])d.ball(x,-.028,z,.012,.006,.012,P.gilt,0);
        }
        d.tube([0,-.02,.24],[0,-.037,.24],.073,.063,P.gold,4);
      }
      d.box(0,.008,.48,.865,.039,.032,P.gold);
    });
    d.box(0,-.005,.277,.146,.22,.062,P.gold);d.ball(0,.02,.315,.027,.031,.007,P.ink,0);
    plate(d,[[-.011,.002],[-.020,-.048],[.022,-.048],[.009,.002]],.305,.317,P.ink);
  }
  function gear(d,opt){
    d.group({rz:opt.spin||0},()=>{
      const n=12,inner=.147,verts=[],faces=[],rim=[];
      for(let i=0;i<n*4;i++){
        const theta=tau*i/(n*4),r=i%4===1||i%4===2?.49:.405;
        const x=Math.sin(theta),y=Math.cos(theta);
        verts.push([r*x,r*y,.075],[r*x,r*y,-.075],[inner*x,inner*y,.075],[inner*x,inner*y,-.075]);
      }
      for(let i=0;i<n*4;i++){const q=i*4,j=(i+1)%(n*4)*4;faces.push([q,j,j+2,q+2],[q+1,q+3,j+3,j+1]);rim.push([q,q+1,j+1,j],[q+2,j+2,j+3,q+3]);}
      poly(d,verts,P.gold,faces);poly(d,verts,P.bronze,rim);
      for(let i=0;i<6;i++){const a=tau*i/6;d.ball(Math.cos(a)*.266,Math.sin(a)*.266,.068,.049,.049,.018,'#694b3c',0);}
    });
  }
  function key(d){
    d.group({rz:-.52},()=>{
      const ring=[];for(let i=0;i<=12;i++){const a=tau*i/12;ring.push([Math.cos(a)*.18,.24+Math.sin(a)*.18,0]);}
      d.line(ring,.042,P.gold,7);tubeY(d,0,-.439,.085,0,.032,.043,P.gilt);
      tubeY(d,0,-.022,.034,0,.066,.066,P.light);
      plate(d,[[-.011,-.226],[.155,-.226],[.155,-.296],[.108,-.296],[.108,-.346],[.158,-.346],[.158,-.413],[-.011,-.413]],-.036,.036,P.gold,P.bronze);
    });
  }
  function crystal(d){
    ringBody(d,[[-.49,.002,.002],[-.17,.228,.205],[.047,.284,.227],[.26,.163,.150],[.49,.002,.002]],['#a6f2d3','#56d9c4','#208f99','#226075'],7);
    poly(d,[[-.177,.06,.145],[-.066,.315,.085],[.003,.435,.023]],glow('#d7ffcf',.45));
  }
  function shield(d){
    const outer=[[-.405,.297],[-.21,.345],[0,.465],[.21,.345],[.405,.297],[.355,-.097],[.211,-.319],[0,-.483],[-.211,-.319],[-.355,-.097]];
    plate(d,outer,-.088,.022,P.gilt,P.bronze);
    const inner=outer.map(([x,y])=>[x*.84,y*.84]);const verts=inner.map(([x,y])=>[x,y,.040]);verts.push([0,-.01,.177]);
    const a=[],b=[];for(let i=0;i<inner.length;i++)(i>5?a:b).push([i,(i+1)%inner.length,inner.length]);
    poly(d,verts,'#38646b',a);poly(d,verts,'#427d7c',b);
    plate(d,[[0,.209],[.057,.068],[.154,.004],[.059,-.034],[0,-.203],[-.053,-.033],[-.155,.003],[-.056,.065]],.144,.175,P.light,P.gold);
    for(const [x,y] of [[-.322,.244],[.322,.244],[0,-.384]])d.ball(x,y,.045,.029,.029,.020,P.bronze,0);
    d.tube([-.18,.09,-.13],[-.18,-.09,-.13],.038,.038,P.leather,7);
  }
  function flame(d,x,y,z,s,t){
    d.group({x,y,z,sx:s,sy:s*(1+Math.sin(t*7)*.05),sz:s,rz:.06*Math.sin(t*6)},()=>{
      ringBody(d,[[0,.08,.072],[.085,.145,.101],[.19,.129,.093,.013],[.288,.063,.046,-.029],[.415,.001,.001,.033]],
        ['#ff944a','#ffb051','#e85b44','#c23c40'],7);
      ringBody(d,[[.018,.025,.021,0,.075],[.075,.074,.047,.013,.075],[.18,.046,.029,.025,.074],[.246,.001,.001,.009,.06]],
        ['#ffe597','#ffe6a2','#ffc360','#ef913e'],6);
    });
  }
  function torch(d,opt){
    tubeY(d,0,-.48,.034,0,.050,.078,P.leather,9);helix(d,-.35,-.05,.061,2.25,.009,'#9b6953');
    tubeY(d,0,-.045,.115,0,.089,.151,P.iron,9);tubeY(d,0,.085,.122,0,.160,.156,P.gold,9);
    flame(d,0,.09,0,.97,opt.time||0);
  }
  function bell(d){
    const p=['#ffd482','#e9aa53','#bc7843','#875335'];
    ringBody(d,[[-.316,.376,.376],[-.25,.344,.344],[-.198,.269,.269],[-.055,.210,.210],[.137,.193,.193],[.231,.131,.131],[.272,.045,.045]],p,12);
    tubeY(d,0,-.336,-.302,0,.39,.381,P.gilt,14);d.ball(0,-.345,0,.083,.089,.084,P.bronze,1);
    const arc=[];for(let i=0;i<=10;i++){const a=tau*i/10;arc.push([Math.sin(a)*.09,.346+Math.cos(a)*.088,0]);}
    d.line(arc,.026,P.gold,6);
  }
  function pumpkin(d){
    for(let i=0;i<7;i++){const a=tau*i/7;d.ball(Math.sin(a)*.170,-.058,Math.cos(a)*.130,.238,.283,.233,i%2?'#d9783d':'#ea8c45',1);}
    d.tube([0,.153,0],[-.043,.343,-.012],.079,.046,'#587059',8);d.tube([-.043,.343,-.012],[.018,.381,-.03],.046,.017,'#70885a',7);
    plate(d,[[-.227,.047],[-.09,.011],[-.208,-.062]],.305,.343,P.ink);
    plate(d,[[.227,.047],[.09,.011],[.208,-.062]],.305,.343,P.ink);
    const smile=[[-.171,-.12],[-.088,-.143],[-.065,-.115],[-.013,-.155],[.075,-.133],[.118,-.148],[.175,-.111],[.117,-.202],[-.042,-.22],[-.13,-.19]];
    plate(d,smile,.317,.363,P.ink);
  }
  function cauldron(d){
    ringBody(d,[[-.312,.17,.17],[-.260,.304,.304],[-.139,.376,.376],[.052,.39,.39],[.191,.318,.318],[.216,.326,.326]],
      ['#626579','#585166','#3c3b53','#383143'],12);
    tubeY(d,0,.195,.25,0,.356,.357,'#928293',13);
    tubeY(d,0,.251,.259,0,.314,.314,glow('#6dd8ae',.42),13);
    for(const s of [-1,1]){
      d.line([[s*.28,.092,0],[s*.414,.098,0],[s*.442,.172,.006],[s*.421,.227,.002],[s*.318,.221,0]],.028,P.iron,7);
      d.tube([s*.20,-.244,.114],[s*.239,-.381,.124],.052,.044,P.iron,7);
    }
    d.ball(-.117,.271,.036,.055,.049,.055,'#98efbc',1);d.ball(.094,.278,-.063,.038,.050,.038,'#a5eabb',0);
  }
  function padlock(d){
    d.box(0,-.13,0,.59,.48,.25,P.gold);
    d.line([[-.204,.07,0],[-.204,.247,0],[-.139,.342,0],[-.058,.38,0],[.058,.38,0],[.139,.342,0],[.204,.247,0],[.204,.07,0]],.055,P.silver,8);
    d.box(0,-.127,.133,.467,.361,.025,P.gilt);
    d.ball(0,-.098,.156,.053,.061,.009,P.ink,1);
    plate(d,[[-.013,-.122],[-.047,-.218],[.047,-.218],[.013,-.122]],.15,.162,P.ink);
  }
  function boulder(d){
    ringBody(d,[[-.36,.23,.20,.024],[-.29,.365,.337,-.018],[-.017,.47,.361,.018],[.261,.356,.287,-.047],[.387,.182,.125,-.076]],
      ['#9b8792','#796e82','#5b586c','#534c63'],8);
    poly(d,[[-.113,.303,.253],[-.234,.193,.286],[-.217,.138,.315],[-.157,.195,.298]],'#b49ba0');
  }
  function bomb(d,opt){
    d.ball(0,-.10,0,.329,.329,.329,'#4b4457',1);
    d.group({x:.022,y:.203,rz:-.29},()=>tubeY(d,0,0,.089,0,.102,.079,P.gold,8));
    d.line([[.046,.253,0],[.098,.347,0],[.188,.372,.013],[.218,.422,.016]],.026,'#b19560',7);
    flame(d,.216,.392,.018,.22,opt.time||0);
    d.ball(-.12,.031,.267,.082,.039,.025,'#868293',1);
  }
  function ghost(d,opt){
    const t=opt.time||0;
    d.group({y:Math.sin(t*3)*.017},()=>{
      ringBody(d,[[-.22,.283,.194],[-.06,.294,.209],[.159,.271,.189],[.28,.19,.134],[.343,.065,.053]],
        ['#b9edd6','#9fd9d1','#7cb5c4','#7294aa'],10);
      for(let i=0;i<8;i++){const a=tau*i/8;
        d.tube([Math.sin(a)*.208,-.165,Math.cos(a)*.135],[Math.sin(a+.12)*.235,-.319+(i%2)*.048,Math.cos(a+.12)*.157],.084,.012,'#90c7c7',6);}
      for(const s of [-1,1]){d.ball(s*.104,.092,.184,.046,.083,.017,P.ink,1);d.ball(s*.104-.008,.120,.203,.010,.018,.006,'#e3f6dc',0);}
      d.ball(0,-.041,.211,.044,.047,.013,P.ink,1);
      d.tube([-.194,-.006,0],[-.362,.078,.011],.084,.032,'#8cc4c7',7);d.tube([.194,-.006,0],[.36,.055,.016],.081,.030,'#84bcc4',7);
    });
  }
  function skull(d){
    d.ball(0,.07,0,.295,.288,.239,P.bone,1);
    d.box(0,-.162,.032,.31,.163,.257,'#c2ad8d');
    for(const s of [-1,1]){
      d.ball(s*.105,.068,.209,.080,.074,.026,'#35313c',1);
      d.ball(s*.137,-.042,.168,.056,.041,.045,'#d6c399',0);
    }
    plate(d,[[0,.011],[-.039,-.06],[.032,-.058]],.219,.242,'#4b3c42');
    for(let i=0;i<4;i++)d.box(-.116+i*.075,-.178,.168,.057,.082,.045,P.bone);
  }
  function target(d){
    for(const [i,r,col] of [[0,.439,P.bronze],[1,.405,P.bone],[2,.304,'#b7524b'],[3,.212,P.bone],[4,.11,'#bb4343']]){
      d.tube([0,0,i*.016-.056],[0,0,i*.016+.024],r,r,col,14);
    }
  }
  function mirror(d){
    const contour=[[-.3,-.26],[-.366,-.11],[-.366,.226],[-.22,.405],[0,.477],[.22,.405],[.366,.226],[.366,-.11],[.3,-.26],[0,-.353]];
    plate(d,contour,-.07,.03,P.gold,P.bronze);
    plate(d,contour.map(([x,y])=>[x*.81,y*.8+.009]),.031,.057,'#86c0c9','#598c9d');
    const shine=[[-.225,.105],[-.102,.27],[.115,.34],[-.186,.026]];
    plate(d,shine,.058,.061,'#c1e7de');d.box(0,-.383,0,.10,.216,.096,P.gold);
  }
  function coin(d){
    d.tube([0,0,-.073],[0,0,.050],.439,.439,P.bronze,14);
    d.tube([0,0,.048],[0,0,.085],.439,.401,P.light,14);
    d.tube([0,0,.086],[0,0,.090],.329,.329,P.gold,14);
    plate(d,[[0,.226],[.126,0],[0,-.229],[-.125,0]],.091,.122,P.gilt,P.bronze);
  }
  function satchel(d){
    ringBody(d,[[-.34,.209,.137],[-.28,.328,.216],[-.01,.357,.215],[.16,.253,.159],[.238,.184,.101]],
      ['#a56d4a','#854e42','#603b3b','#593742'],9);
    d.tube([-.165,.226,0],[.165,.226,0],.033,.033,P.gilt,8);
    ribbon(d,[[.016,.232,.095],[.087,.119,.203],[.13,.053,.238]], [.044,.035,.018],P.bronze,P.gold);
    d.line([[-.1,.232,0],[-.104,.332,-.015],[.01,.362,-.016],[.10,.292,0]],.024,P.leather,6);
    bezel(d,0,.018,.194,.072,'#b33d43','#ed6457','#87333f');
  }
  function doors(d,opt){
    const opening=clamp(opt.open||0,0,1),stone='#443a5d',slate='#28213f',gilt='#bd8552',rim='#f1c981';
    d.box(0,-.474,0,.941,.048,.248,stone);
    // The wall and jamb are fixed. The book-matched inlay, lanterns and clasp turn with each leaf.
    for(const s of [-1,1]){
      const mint=s>0,light=mint?'#6ee8df':'#ffc663',core=mint?'#d4fff4':'#fff4b8';
      d.box(s*.425,-.118,-.032,.092,.672,.230,slate);
      for(let i=0;i<5;i++){
        const y=-.367+i*.137;
        d.box(s*.427,y,-.016,.119,.128,.245,i%2?'#514567':'#463759');
        d.box(s*.421,y,.107,.078,.112,.018,i%2?'#352a4c':'#3e3253');
      }
      for(const x of [.375,.399])d.box(s*x,-.116,.118,.007,.633,.037,slate);
      for(const y of [-.276,.135,.175]){
        d.box(s*.408,y,.118,.100,.026,.052,stone);
        d.box(s*.408,y-.012,.144,.099,.005,.011,gilt);
      }
      const arch=[[.369,.233],[.262,.382],[0,.490],[0,.404],[.201,.300],[.323,.168],[.361,.110],[.418,.157]];
      plate(d,arch.map(([x,y])=>[x*s,y]),-.159,.082,'#564369',slate);
      for(const [offset,col] of [[0,gilt],[.022,slate],[.049,'#8e6477']]){
        d.line([[0,.411+offset,.084],[.201*s,.308+offset,.084],[.323*s,.176+offset,.084],[.361*s,.116+offset,.084]],.004,col,5);
      }
      for(let j=0;j<6;j++){
        const x=.032+j*.055,y=.462-x*.68;
        d.ball(s*x,y,.087,.008,.013,.007,gilt,0);
      }
      d.group({x:s*.366,z:-.012,ry:s*opening*1.43},()=>{
        const X=x=>(x-.366)*s;
        const flat=(points,z,t,a,b=slate)=>plate(d,points.map(([x,y])=>[X(x),y]),z,z+t,a,b);
        const line=(points,z,r,c)=>d.line(points.map(([x,y])=>[X(x),y,z]),r,c,5);
        const gem=(x,y,rx,ry,z,c)=>flat([[x-rx,y],[x,y+ry],[x+rx,y],[x,y-ry]],z,.005,c);
        const leaf=[[.003,-.448],[.003,.393],[.165,.309],[.267,.216],[.351,.118],[.351,-.448]];
        flat(leaf,-.079,.119,'#251f38');
        for(let j=0;j<6;j++){
          const L=.009+j*.057,R=L+.054,H=.389-.029*j-.0037*j*j;
          flat([[L,-.424],[R,-.424],[R,H-.035-j*.007],[L,H]],.041,.011,j%2?'#3a2e57':'#41305b');
          d.box(X(L+.002),-.057,.053,.0015,.536,.002,'#675076');
        }
        line([[.015,-.426],[.015,.357],[.156,.277],[.246,.205],[.334,.104],[.334,-.427]],.056,.004,gilt);
        line([[.025,-.425],[.025,.33],[.159,.254],[.239,.182],[.323,.091],[.323,-.426]],.056,.002,'#936777');
        // Long inset lancets, satin ribbon and three-pointed constellation.
        for(const x of [.096,.219,.29]){
          const w=x===.29?.029:.054,h=x===.29?.089:x===.219?.18:.24;
          const panes=[[x-w,-.387],[x-w,h-.085],[x,h],[x+w,h-.085],[x+w,-.387]];
          flat(panes,.052,.006,'#30254c');
          line(panes,.059,.002,'#715279');
        }
        for(const h of [-.268,.091]){
          const edge=h>0?.334:.346;
          const band=[[.009,h-.019],[edge-.034,h-.019],[edge,h-.031],[edge,h+.031],[edge-.034,h+.019],[.009,h+.019]];
          flat(band,.059,.014,'#291f41');
          for(const a of [-1,1])line([[.014,h+.018*a],[edge-.031,h+.018*a],[edge,h+.029*a]],.075,.0028,gilt);
          for(const x of [.04,.156,.262,.31])gem(x,h,.006,.009,.075,rim);
        }
        const x=.3,y=-.051;
        flat([[x-.035,.097],[x-.035,-.158],[x,-.214],[x+.035,-.158],[x+.035,.097]],.075,.005,mint?'#16516b':'#783658');
        for(const a of [-1,1]){
          line([[x+.031*a,.074],[x+.031*a,-.154],[x,-.2]],.081,.0027,gilt);
          line([[x+.023*a,.088],[x+.023*a,.039],[x+.012*a,.015]],.087,.0028,'#855653');
        }
        gem(x,-.156,.007,.015,.082,glow(light,.44));
        d.group({x:X(x),y,z:.089,sx:.66,sy:1,sz:.69},()=>{
          d.ring(0,0,0,.058,.0043,gilt,'xy',12);
          d.ring(0,0,.002,.049,.0024,rim,'xy',12);
          for(let j=0;j<8;j++){
            const a=j*Math.PI/4;
            d.ball(.058*Math.cos(a),.058*Math.sin(a),.003,.006,.006,.006,j%2?rim:glow(light,.69),0);
          }
          d.ball(0,0,.017,.028,.063,.026,glow(light,.58),0);
          d.ball(-.004,.006,.029,.014,.039,.017,glow(core,.94),0);
          for(const q of [-1,1])d.tube([0,q*.05,.017],[0,q*.073,.018],.026,.008,gilt,7);
        });
        // Each arc is a separate half so the centre seal actually parts when both players are ready.
        const A=Array.from({length:17},(_,i)=>[.007+.116*Math.sin(i*Math.PI/16),-.026+.188*Math.cos(i*Math.PI/16)]);
        flat(A,.078,.012,'#211732');
        line(A,.093,.007,gilt);
        line(A.map(([a,b])=>[a*.93,b*.93]),.095,.002,rim);
        for(let i=1;i<8;i++){
          const [cx,cy]=A[i*2];gem(cx*.82,cy*.82,.005,.009,.095,i%2?gilt:glow(light,.45));
        }
        const crescent=[[.008,-.119],[.043,-.098],[.069,-.059],[.076,.004],[.057,.07],[.06,.006],[.042,-.038],[.008,-.066]];
        flat(crescent,.092,.013,rim,P.bronze);
        gem(.027,.045,.009,.032,.094,glow(light,.71));
        bezel(d,X(.163),-.067,.056,.021,mint?'#47c1bc':'#da7c51',core,'#492f4c',.48);
        d.group({x:X(.163),y:-.106,z:.095,sx:.74},()=>d.ring(0,0,0,.039,.006,gilt,'xy',12));
      });
    }
    plate(d,[[-.036,.409],[-.027,.475],[0,.496],[.027,.475],[.036,.409],[0,.377]],-.056,.105,gilt,'#745947');
  }
  function horn(d,pts,radii,base,tip){
    for(let i=0;i+1<pts.length;i++)d.tube(pts[i],pts[i+1],radii[i],radii[i+1],i>=pts.length-2?tip:base,7);
  }
  function hoodEye(d,x,y,z,rx,ry,iris){
    d.ball(x,y,z,rx,ry,.025,P.ink,1);
    d.ball(x,y+.004,z+.023,rx*.65,ry*.58,.014,iris,1);
    d.ball(x-rx*.13,y+ry*.16,z+.033,rx*.12,ry*.13,.006,'#f7e7b7',0);
  }
  function merchant(d,opt){
    const t=opt.time||0;
    ringBody(d,[[-.44,.215,.169],[-.362,.246,.183],[-.10,.168,.140],[.016,.153,.125]],
      ['#994849','#853f48','#693449','#5a3143'],10);
    d.box(0,-.18,.13,.263,.053,.058,P.leather);d.box(.027,-.18,.169,.059,.050,.018,P.gilt);
    d.ball(0,.174,0,.188,.166,.148,'#b46151',1);
    for(const s of [-1,1]){
      horn(d,[[s*.108,.267,-.026],[s*.175,.339,-.048],[s*.201,.431,-.024],[s*.175,.468,.008]],[.061,.043,.022,.001],P.bone,P.light);
      d.tube([s*.153,.161,-.02],[s*.238,.215,-.008],.063,.002,'#ab564b',6);
      hoodEye(d,s*.072,.169,.116,.044,.028,'#f5c56c');
      d.tube([s*.034,.188,.148],[s*.118,.215,.113],.016,.011,P.ink,6);
      d.ball(s*.138,-.062,.008,.097,.108,.100,'#844447',1);
    }
    d.ball(0,.118,.149,.051,.029,.041,'#c27b5c',1);
    const grin=[[-.092,.094],[-.039,.072],[.036,.075],[.097,.105],[.075,.057],[.025,.038],[-.047,.044]];
    plate(d,grin,.130,.151,P.ink);plate(d,[[-.067,.080],[-.033,.070],[-.048,.050]],.150,.156,P.bone);
    tubeY(d,0,.273,.348,0,.118,.098,'#703946',8);tubeY(d,0,.270,.283,0,.130,.123,P.gold,9);
    d.line([[.048,.348,0],[.095,.347,0],[.129,.297,0]],.011,P.gilt,5);
    d.tube([-.145,-.071,0],[-.211,-.161,.074],.059,.045,'#89424a',7);d.ball(-.209,-.172,.076,.053,.053,.052,'#b66655',1);
    const floating=Math.sin(t*3.5)*.013;
    d.tube([.15,-.069,0],[.249,-.103,.056],.059,.046,'#874448',7);d.ball(.245,-.101,.067,.068,.047,.050,'#b66655',1);
    d.group({x:.248,y:.016+floating,z:.084,sx:.22,sy:.22,sz:.22,ry:t*1.6},()=>coin(d));
    d.group({x:-.163,y:-.305,z:.136,sx:.42,sy:.42,sz:.42,rz:-.11},()=>satchel(d));
  }
  function oracle(d,opt){
    const t=opt.time||0;d.group({rz:.023*Math.sin(t*2)},()=>{
      ringBody(d,[[-.418,.236,.180],[-.332,.254,.189],[-.091,.219,.174],[.102,.175,.137]],
        ['#5f8490','#526b84','#46516a','#3a465e'],10);
      for(const s of [-1,1]){
        d.group({x:s*.172,y:-.065,z:.05,rz:s*.28},()=>d.ball(0,0,0,.102,.215,.087,'#45566e',1));
        for(let j=0;j<3;j++){
          const x=s*(.085+j*.042);plate(d,[[x-.023,-.09],[x+.027,-.092],[x+.008,-.177+(j%2)*.023]],.146-j*.012,.164-j*.012,'#a5b1aa');
        }
      }
      d.ball(0,.137,0,.219,.193,.166,'#a59184',1);
      for(const s of [-1,1]){
        d.tube([s*.139,.235,-.008],[s*.233,.377,-.033],.094,.005,'#6c5b63',7);
        d.ball(s*.094,.150,.129,.100,.100,.052,'#d9c5a5',1);
        d.ball(s*.096,.154,.166,.063,.069,.032,'#5f433b',1);d.ball(s*.097,.159,.195,.041,.048,.010,'#e5b669',1);
        d.ball(s*.094,.160,.205,.024,.039,.012,P.ink,1);d.ball(s*.094-.009,.181,.213,.010,.011,.006,P.ice,0);
        const hoop=[];for(let j=0;j<=12;j++){const a=tau*j/12;hoop.push([s*.095+Math.sin(a)*.085,.150+Math.cos(a)*.087,.198]);}
        d.line(hoop,.008,P.gilt,5);
      }
      d.line([[-.018,.157,.198],[.018,.157,.198]],.008,P.gilt,5);
      d.tube([0,.114,.170],[0,.048,.223],.039,.002,P.gold,6);
      tubeY(d,0,.299,.336,-.007,.163,.138,'#656283',9);d.tube([-.013,.325,-.012],[.063,.425,-.031],.126,.008,'#64597a',8);
      bezel(d,0,-.067,.148,.052,'#409a9c','#90dcc0','#256c77');
      d.tube([-.242,-.409,0],[-.213,.039,.006],.017,.017,P.gold,7);d.ball(-.213,.074,.006,.050,.057,.050,'#68b8ba',1);
    });
  }
  function die(d){
    d.box(0,0,0,.53,.53,.53,P.bone);
    for(const [x,y] of [[-.135,.135],[.135,-.135],[0,0]])d.ball(x,y,.274,.050,.050,.008,P.ink,0);
    for(const [x,z] of [[-.135,.135],[.135,-.135],[-.135,-.135],[.135,.135]])d.ball(x,.274,z,.046,.008,.046,P.ink,0);
    d.ball(.274,0,0,.008,.057,.057,P.ink,0);d.ball(-.274,0,0,.008,.057,.057,P.ink,0);
  }
  function gambler(d,opt){
    const t=opt.time||0;
    ringBody(d,[[-.433,.178,.129],[-.305,.197,.149],[-.091,.156,.127],[.068,.15,.1]],['#934856','#713c56','#53354d','#443049'],8);
    for(const s of [-1,1]){
      plate(d,[[s*.019,-.207],[s*.12,.036],[s*.154,.047],[s*.146,-.043],[s*.085,-.065]],.115,.140,'#aa784f');
      d.tube([s*.142,.008,0],[s*.238,-.09,.065],.056,.039,'#774155',7);
      d.tube([s*.238,-.09,.065],[s*.260,-.034,.151],.030,.021,P.bone,7);
      d.ball(s*.264,-.032,.152,.047,.034,.044,P.bone,1);
    }
    d.group({x:0,y:.149,z:.006,sx:.61,sy:.61,sz:.61,rz:.044},()=>skull(d));
    d.group({x:0,y:.290,z:-.008,rz:-.13},()=>{
      tubeY(d,0,-.020,.008,0,.218,.222,P.ink,14);tubeY(d,0,0,.115,0,.138,.115,'#534052',12);
      tubeY(d,0,.013,.039,0,.14,.133,P.gold,12);d.tube([.096,.049,0],[.166,.146,.004],.030,.002,'#bc6360',6);
    });
    bezel(d,0,-.051,.13,.038,'#ba5f59','#e58d69','#883d52');
    d.group({x:.269,y:.071+.016*Math.sin(3*t),z:.169,sx:.19,sy:.19,sz:.19,rx:t*.77,ry:t*.97},()=>die(d));
  }
  function boss(d,opt){
    const t=opt.time||0,action=opt.action||0;
    d.box(0,-.418,-.035,.715,.088,.636,'#64515a');d.box(0,-.328,-.085,.55,.12,.436,'#493847');
    d.box(0,-.113,-.131,.435,.33,.327,'#593e4a');d.box(0,.03,-.210,.491,.572,.158,'#654753');
    for(const s of [-1,1]){
      d.box(s*.26,-.215,.014,.092,.245,.365,'#77605b');
      d.tube([s*.235,.18,-.208],[s*.274,.420,-.241],.061,.011,P.gold,6);
    }
    d.tube([0,.22,-.239],[0,.472,-.250],.122,.002,'#9e7154',6);
    d.ball(0,-.046,-.008,.193,.231,.141,'#8e4a4d',1);
    for(const s of [-1,1]){
      d.ball(s*.108,.010,.075,.125,.111,.091,'#a05b57',1);
      d.ball(s*.198,.023,0,.104,.092,.097,'#75434d',1);
      horn(d,[[s*.229,.068,0],[s*.311,.139,-.019],[s*.352,.216,-.039]],[.046,.025,.001],P.bronze,P.gilt);
      d.tube([s*.195,.009,0],[s*.269,-.117,.067],.078,.054,'#82474e',8);
      d.tube([s*.269,-.117,.067],[s*(.232+action*.1),-.128+action*.13,.174+action*.03],.054,.049,'#8c4c50',8);
      d.ball(s*(.232+action*.1),-.138+action*.13,.185+action*.03,.060,.042,.056,'#9e5856',1);
      d.tube([s*.101,-.155,.025],[s*.158,-.28,.154],.091,.059,'#6f414c',8);
      d.tube([s*.158,-.28,.154],[s*.17,-.374,.116],.062,.052,'#63404b',8);
      d.ball(s*.17,-.379,.155,.068,.036,.088,'#4f3744',1);
    }
    d.group({y:.183+Math.sin(t*2)*.004,z:.036,ry:.040*Math.sin(t*.9)},()=>{
      d.ball(0,0,0,.144,.145,.115,'#934e51',1);
      d.tube([0,-.059,.054],[0,-.155,.077],.077,.009,'#733f49',7);
      for(const s of [-1,1]){
        horn(d,[[s*.09,.067,-.015],[s*.19,.122,-.04],[s*.244,.219,-.064],[s*.236,.29,-.084],[s*.209,.322,-.094]],
          [.063,.050,.029,.015,.001],'#8c6c58','#e4c68c');
        horn(d,[[s*.09,.077,-.086],[s*.113,.191,-.112],[s*.09,.244,-.136]],[.038,.020,.001],P.bronze,P.gilt);
        plate(d,[[s*.016,-.015],[s*.105,.032],[s*.083,-.014],[s*.034,-.034]],.096,.116,glow('#ffc77c',1),P.ink);
        d.tube([s*.013,.005,.12],[s*.104,.049,.082],.025,.014,'#713a49',7);
      }
      beigeFangs(d);
    });
    bezel(d,0,-.064,.105,.047,'#ce594b','#ff9b67','#9b3c4c');
  }
  function beigeFangs(d){
    plate(d,[[-.066,-.061],[-.023,-.069],[.008,-.063],[.059,-.052],[.042,-.08],[-.033,-.093]],.105,.114,P.ink);
    for(const s of [-1,1])d.tube([s*.046,-.062,.119],[s*.041,-.089,.120],.009,.001,P.bone,5);
  }
  const draws={sword,wand,chest,gear,key,crystal,shield,torch,bell,pumpkin,cauldron,padlock,boulder,bomb,ghost,skullball:skull,skull,
    target,mirror,coin,satchel,doors,door:doors,merchant,oracle,gambler,boss,throne:boss,die,dice:die,hourglass:gear};
  window.HellModels=Object.freeze({
    faceTile,
    draw(d,kind,opt={}){
      const fn=draws[kind];
      if(!fn)throw new Error('Unknown 3D model '+kind);
      if(window.HellModelFinish?.character && (kind==='merchant'||kind==='oracle'||kind==='gambler'||kind==='boss'||kind==='throne'))
        window.HellModelFinish.character(d,kind==='throne'?'boss':kind,opt);
      else fn(d,opt);
    },
    // Hard points on the sharpened edge and the lateral facet of the green jewel.
    meetingPoint(d,kind,opt={}){
      let p;
      d.group(weaponTransform(kind,opt),()=>{p=d.point(kind==='sword'?[.139,1.763,0]:[-.22,1.624,0]);});
      return p;
    },
    facePoint(d,kind,opt={}){
      let point;
      d.group(weaponTransform(kind,opt),()=>{point=d.point(weaponAnchors[kind]);});
      return point;
    },kinds:Object.freeze(Object.keys(draws))
  });
})();
