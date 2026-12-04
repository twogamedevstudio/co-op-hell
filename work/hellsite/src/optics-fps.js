(() => {
  'use strict';
  const W=480,H=540, mirrorZ=1.50, muzzleX=-5.38;
  const gold='#ffcc71', cyan='#81ebd4', orange='#ffab7c', ivory='#fff0cd', steel='#809b9f';
  const guideGold={color:'#e9bd76',emissive:.35}, guideBlue={color:'#679b9b',emissive:.28};
  const amberLight={color:'#ffbd65',emissive:.89}, mintLight={color:'#7af7df',emissive:.91};
  const creamLight={color:'#fff1bc',emissive:1},iron='#415362',bronze='#9e7351',brass='#d0a26a';
  const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
  const height=y=>2.60+(281-y)/64;
  const point=(x,y,z)=>[x,y,z];
  const glyph=['△','◇'],runeNames=['세모','마름모'];

  function geometry(s,geo) {
    const o=geo.optics(s),distance=(o.mark.x-o.mirror.x)/64;
    const m=point(0,height(o.mirror.y),mirrorZ),source=point(muzzleX,height(s.b.y),mirrorZ);
    const z=mirrorZ-distance,targets=o.receivers.map(p=>({p:point(0,height(p.y),z),rune:p.rune}));
    const target=point(0,(targets[0].p[1]+targets[1].p[1])*.5,z),impact=point(0,height(o.end.y),z);
    const reflected=[0,-Math.sin(s.angle),-Math.cos(s.angle)];
    // The mirror normal bisects the incident and outgoing directions. Its local
    // +Z surface looks into the incoming cannon ray (-X).
    const normal=[-Math.SQRT1_2,reflected[1]*Math.SQRT1_2,reflected[2]*Math.SQRT1_2];
    const aimReceiver=o.aligned>=0;
    const aimMirror=Math.abs(s.b.y-o.mirror.y)<=38+(s.magic||0)*6;
    return {m,source,target,impact,targets,aligned:o.aligned,requested:o.mark.rune,normal,aimReceiver,aimMirror,locked:!!s.braced,
      ready:o.aligned===o.wanted&&aimMirror&&s.braced,
      mirrorEdge:(38+(s.magic||0)*6)/64,targetEdge:(34+(s.power||0)*6)/64};
  }
  function cameras(g,s){
    const [mx,my,mz]=g.m,[,sy,sz]=g.source;
    const shake=(s.jolt||0)*.11;
    // The operator's eye watches both the mirror sight and the receiver. The
    // reticle is projected from the actual ray endpoint, independently of
    // this head turn, so both remain in frame at either mechanical stop.
    const gap=Math.abs(g.impact[1]-g.target[1]);
    return [
      {eye:[mx+1.72,my+.76+shake,mz+2.40],target:[mx,g.impact[1]*.55+g.target[1]*.45-.15,g.target[2]],fov:62+Math.min(10,gap*1.9)},
      {eye:[muzzleX-1.13,sy+.37+shake,sz+.24],target:[mx,sy*.84+my*.16-.10,mz],fov:60}
    ];
  }
  function markDash(v,a,b,count,r,col){
    const dx=(b[0]-a[0])/count,dy=(b[1]-a[1])/count,dz=(b[2]-a[2])/count;
    for(let i=0;i<count;i++){
      const x=a[0]+i*dx,y=a[1]+i*dy,z=a[2]+i*dz;
      v.line([x,y,z],[x+dx*.49,y+dy*.49,z+dz*.49],r,col);
    }
  }
  function emplacement(v,g){
    const z=mirrorZ;
    // Two sight gates frame the cannon lane and provide parallax when the
    // player's entire lift moves. Their opening contains every valid shot.
    for(const x of [-3.76,-1.98]){
      for(const side of [-1,1]){
        const edge=z+side*1.43;
        v.box(x,2.25,edge,.14,4.50,.13,iron);
        v.box(x,.17,edge,.36,.34,.34,bronze);
        v.box(x,4.39,edge,.22,.13,.20,brass);
        for(const y of [1.15,2.60,4.05])v.box(x-.087,y,edge,.046,.044,.31,brass);
      }
      v.box(x,4.53,z,.17,.15,3.05,iron);
    }
    v.box(3.73,2.35,z,.28,4.70,5.15,'#526a71');
    for(const zz of [z-2.44,z-.83,z+.83,z+2.44])v.box(3.54,2.34,zz,.20,4.71,.16,'#3b505d');
    for(const y of [.62,2.25,4.12])v.box(3.51,y,z,.18,.08,5.12,'#9a8664');
    for(const s of [-1,1]){
      v.model('torch',{x:3.33,y:2.93,z:z+s*2.30,scale:.92,rz:.14});
      v.line([3.58,2.37,z+s*2.30],[3.34,2.55,z+s*2.30],.055,bronze);
    }
    for(const off of [-1,1]){
      v.box(off*1.05,.045,-1.29,.10,.09,5.43,bronze);
      v.box(off*1.10,.23,-3.73,.25,.46,.36,iron);
    }
    const zt=g.target[2];
    v.box(0,2.24,zt-.26,.26,4.47,.20,'#706451');
    v.box(0,.18,zt-.25,1.09,.35,.69,iron);
    v.box(0,.18,z,.90,.36,.70,iron);
    v.box(0,g.m[1]*.51,z,.12,g.m[1],.15,brass);
  }
  function hardware(v,g,s){
    const [x,y,z]=g.source,[mx,my,mz]=g.m;
    v.box(x-.09,.14,z,.85,.27,.73,iron);v.box(x-.24,y*.5,z,.16,y,.20,'#6e6462');
    v.box(x-.34,y-.27,z,.92,.25,.41,iron);
    v.line([x-.71,y-.15,z],[x-.10,y-.15,z],.129,brass);
    v.model('crystal',{x,y:y-.018,z,scale:.30,rz:-Math.PI*.5,ry:s.clock*.45});
    const norm=g.normal;
    const yaw=Math.atan2(norm[0],norm[2]),pitch=-Math.asin(norm[1]);
    v.model('mirror',{x:mx-norm[0]*.061,y:my-norm[1]*.061,z:mz-norm[2]*.061,scale:1.76,ry:yaw,rx:pitch});
    // The sword station sees the reverse of the actual adjustable mirror.
    // Its rear hub and drive gear turn with the reflecting surface.
    v.ink.group({x:mx,y:my,z:mz,ry:yaw,rx:pitch},()=>{
      const d=v.ink;
      d.box(0,.035,-.218,.86,.11,.075,'#5f7278');
      d.box(0,.045,-.224,.10,1.05,.073,'#5f7278');
      d.group({x:0,y:.015,z:-.245,rx:Math.PI,rz:s.angle*1.8,sx:.47,sy:.47,sz:.48},()=>window.HellModels.draw(d,'gear',{time:s.clock}));
      d.tube([0,.015,-.23],[0,.015,-.33],.094,.071,brass,8);
      for(const side of [-1,1])d.ball(side*.32,.04,-.262,.030,.030,.019,brass,0);
    });
    // The input lens accepts light across its marked aperture, then feeds the
    // central pivot. The moving target is a second, independently aimed axis.
    const rim=g.locked?amberLight:brass;
    for(const sign of [-1,1]){
      v.line([mx-.36,my+sign*g.mirrorEdge,mz-.23],[mx-.36,my+sign*g.mirrorEdge,mz+.23],.030,rim);
    }
    for(let k=0;k<2;k++){
      const {p,rune}=g.targets[k],[x,y,z]=p,lit=g.aligned===k?creamLight:amberLight;
      v.box(x,y,z-.14,1.39,1.23,.18,iron);
      for(const edge of [-1,1])v.box(x+edge*.681,y,z-.02,.045,1.18,.07,brass);
      const points=(rune?[[0,.40],[.40,0],[0,-.40],[-.40,0],[0,.40]]:[[0,.40],[.44,-.33],[-.44,-.33],[0,.40]]);
      for(let j=1;j<points.length;j++)v.line([x+points[j-1][0],y+points[j-1][1],z+.01],[x+points[j][0],y+points[j][1],z+.01],.047,lit);
    }
  }
  function lightPath(v,g,s){
    const [mx,my,mz]=g.m,sy=g.source[1],caught=[mx,sy,mz],t=s.clock;
    const beamEnd=g.aimMirror?caught:[3.39,sy,mz];
    markDash(v,[muzzleX+.20,sy,mz],beamEnd,8,.019,g.aimMirror?mintLight:guideBlue);
    const a=[mx,my,mz-.18];
    markDash(v,a,g.impact,9,g.locked?.033:.019,g.locked?amberLight:guideGold);
    const trail=s.traces||[];
    if(trail.length){
      for(const r of trail){
        if(r.life<=0)continue;
        const incoming=r.a.x<400;
        const y=height(r.a.y);
        const start=incoming?[muzzleX,y,mirrorZ]:[mx,y,mirrorZ];
        const end=incoming?[r.b.x>700?3.39:0,y,mirrorZ]:[0,height(r.b.y),g.target[2]];
        const color=incoming?mintLight:amberLight,wide=.027+.058*clamp(r.life/.18,0,1);
        v.line(start,end,wide,color);v.line(start,end,wide*.44,creamLight);
      }
      if(g.aimMirror&&g.locked&&Math.abs(sy-my)>.035)v.line(caught,g.m,.037,mintLight);
    }
    const f=(t*1.25)%1;
    v.ball(muzzleX+(beamEnd[0]-muzzleX)*f,sy,mz,.048,.049,.047,mintLight,0);
    v.ball(mx,my+(g.impact[1]-my)*f,mz+(g.impact[2]-mz)*f,.043,.043,.048,g.locked?amberLight:guideGold,0);
  }
  function teammate(v,station,g,s){
    if(station===1){
      v.hero('sword',{x:1.42,y:g.m[1]-.83,z:mirrorZ+1.78,size:1.42,ry:-.20,rz:g.locked?-.17:.08,shadow:false,
        face:g.locked?'action':'idle',pose:'guard',held:g.locked,action:g.locked?.23:0,time:s.clock});
    }else{
      // Normally outside the mirror operator's right-angle sight line, this is
      // still the same teammate at precisely the other station.
      const location=v.project(muzzleX-.95,g.source[1]-.12,mirrorZ+.26);
      if(!location.visible||location.x< -70||location.x>W+70)return;
      v.hero('wand',{x:muzzleX-.95,y:g.source[1]-.92,z:mirrorZ+.26,size:1.49,ry:.06,shadow:false,
        face:s.b.pop>.05?'action':'idle',action:s.b.pop||0,time:s.clock});
    }
  }
  function heldWeapon(v,station,s,g){
    // Place a real weapon in the camera basis, not in a screen-space overlay.
    // Its long axis stays oblique, freeing both reticles and the target.
    const w=station===1,actor=w?s.b:s.a, pop=clamp(actor.pop||0,0,1);
    const side=w?-.39+.17*pop:.42,depth=w?1.10:1.16,down=w?-.66:-.72;
    const root=v.eye.map((c,i)=>c+v.f[i]*depth+v.r[i]*side+v.up[i]*down);
    const yaw=Math.atan2(v.eye[0]-root[0],v.eye[2]-root[2]);
    const sway=Math.sin(s.clock*3.25+(w?1:0))*.013;
    v.hero(w?'wand':'sword',{x:root[0],y:root[1]+sway,z:root[2],size:w?.72:.84,shadow:false,billboard:false,
      ry:yaw+(w?-.16:.18),rx:w?-.13:.09,rz:w?-.13:.25,pose:w?'cast':'guard',held:!w&&g.locked,
      action:w?pop:g.locked?.18:0,face:w?(pop>.08?'action':'idle'):(g.locked?'action':'idle'),time:s.clock});
  }
  function bracket(ctx,x,y,r,color){
    ctx.strokeStyle=color;ctx.lineWidth=1.6;ctx.beginPath();
    for(const i of [-1,1])for(const j of [-1,1]){
      const xx=x+i*r,yy=y+j*r;
      ctx.moveTo(xx-i*6,yy);ctx.lineTo(xx,yy);ctx.lineTo(xx,yy-j*6);
    }ctx.stroke();
  }
  function sights(ctx,x0,poi,aim,color,aligned){
    ctx.save();ctx.beginPath();ctx.rect(x0,0,W,H-69);ctx.clip();
    const x=x0+aim.x,y=aim.y;
    ctx.beginPath();
    for(const [dx,dy] of [[-1,0],[1,0],[0,-1],[0,1]]){
      ctx.moveTo(x+dx*7,y+dy*7);ctx.lineTo(x+dx*17,y+dy*17);
    }
    ctx.strokeStyle='#18232b';ctx.lineWidth=4;ctx.stroke();ctx.strokeStyle=aligned?'#fff5c9':color;ctx.lineWidth=2;ctx.stroke();
    ctx.fillStyle='#fff3d2';ctx.fillRect(x-1.5,y-1.5,3,3);
    if(poi.visible&&Number.isFinite(poi.x)&&Number.isFinite(poi.y)){
      bracket(ctx,x0+clamp(poi.x,22,W-22),clamp(poi.y,54,H-99),aligned?22:27,color);
    }
    ctx.restore();
  }
  function stationHUD(ctx,x,w,g,s){
    const col=w?cyan:orange,rank=Math.min((s.n||0)+1,2);
    const signal=w&&g.aimReceiver&&g.targets[g.aligned].rune!==g.requested;
    const status=w
      ?!g.aimMirror?(g.source[1]<g.m[1]?'포신 올리기':'포신 내리기'):g.ready?'지금 발사!':signal?'문양 알려주기':!g.locked?'1P 고정 대기':'1P 조준 대기'
      :!g.aimReceiver?'2P가 읽은 문양을 조준':glyph[g.targets[g.aligned].rune]+'  '+(g.locked?'반사각 고정':'SPACE로 고정');
    const key=w ? !g.aimMirror ? (g.source[1]<g.m[1]?'↑':'↓') : g.ready||signal ? 'ENTER' : '' :
      !g.aimReceiver ? 'W / S' : g.locked ? 'SPACE 유지' : 'SPACE';
    const top=H-72;
    ctx.fillStyle='#171b25f5';ctx.fillRect(x,top,W,72);ctx.fillStyle=col;ctx.fillRect(x,top,4,72);
    ctx.strokeStyle='#675952';ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(x,top+.5);ctx.lineTo(x+W,top+.5);ctx.stroke();
    // Parallel brass rails step down to seat the readout into either end of
    // the cabinet. The centre stays open for the controls and partner status.
    for(const side of [-1,1]){
      const edge=side===1?x+3:x+W-3;
      for(let j=0;j<2;j++){
        const y=top-4-j*3,n=side;
        ctx.beginPath();ctx.moveTo(edge,y-9);ctx.lineTo(edge+n*12,y-9);ctx.lineTo(edge+n*12,y-6);
        ctx.lineTo(edge+n*19,y-6);ctx.lineTo(edge+n*19,y-3);ctx.lineTo(edge+n*26,y-3);ctx.lineTo(edge+n*26,y);
        ctx.lineTo(edge+n*(w?60:69),y);ctx.strokeStyle=j?'#b5925d':'#664e3d';ctx.lineWidth=j?1:2;ctx.stroke();
      }
    }
    ctx.font='bold 16px Galmuri11,"Malgun Gothic",sans-serif';ctx.textAlign='left';ctx.textBaseline='middle';ctx.fillStyle=col;
    ctx.fillText(w?'2P  지팡이 · 발사석':'1P  검 · 거울 조준석',x+14,top+21);
    ctx.textAlign='right';ctx.fillStyle=g.ready?ivory:'#efc889';ctx.fillText(window.HellCue.read(status).label,x+W-15,top+21);
    ctx.font='bold 14px Galmuri11,"Malgun Gothic",sans-serif';
    if(key){
      const width=ctx.measureText(key).width+15;
      ctx.fillStyle='#30263c';ctx.beginPath();ctx.roundRect(x+14,top+36,width,25,5);ctx.fill();
      ctx.strokeStyle=col;ctx.lineWidth=1;ctx.stroke();
      ctx.textAlign='center';ctx.fillStyle=col;ctx.fillText(key,x+14+width/2,top+49);
    }
    ctx.fillStyle='#acaca1';ctx.textAlign='right';ctx.fillText('봉인 '+rank+' / 2',x+W-15,top+49);
    if(w||s.ping>0){
      const word=(w?'주문':'2P 신호')+'   '+glyph[g.requested]+' '+runeNames[g.requested];
      ctx.font='bold 19px Galmuri11,"Malgun Gothic",sans-serif';ctx.textAlign='center';
      const width=ctx.measureText(word).width+28;
      ctx.fillStyle='#19212aee';ctx.fillRect(x+W/2-width/2,15,width,38);
      ctx.strokeStyle=col;ctx.lineWidth=1.5;ctx.strokeRect(x+W/2-width/2,15,width,38);ctx.fillStyle=ivory;ctx.fillText(word,x+W/2,35);
    }
    if(s.wrongRune>0){
      ctx.font='bold 16px Galmuri11,"Malgun Gothic",sans-serif';ctx.textAlign='center';ctx.fillStyle='#332029e8';
      ctx.fillRect(x+W/2-91,top-39,182,30);ctx.fillStyle='#ffbb94';ctx.fillText('문양이 달라!',x+W/2,top-23);
    }
  }
  function draw(ctx,s,geo,showHud=true){
    const g=geometry(s,geo),views=cameras(g,s);
    const bounds=window.Hell3D.playfieldBounds(ctx);
    const view={width:(bounds.right-bounds.left)/2,height:bounds.bottom-bounds.top};
    const leftOf=i=>bounds.left+i*view.width;
    const origin=i=>leftOf(i)+(view.width-W)/2;
    const {canvas,scene}=window.Hell3D.stage(W,H,view),points=[],aim=[];
    ctx.save();
    for(let station=0;station<2;station++){
      scene.begin('hall',views[station],s.clock);
      emplacement(scene,g);hardware(scene,g,s);lightPath(scene,g,s);teammate(scene,station,g,s);heldWeapon(scene,station,s,g);
      points[station]=station?scene.project(...g.m):g.aligned>=0?scene.project(...g.targets[g.aligned].p):{visible:false};
      aim[station]=station?scene.project(g.m[0],g.source[1],g.m[2]):scene.project(...g.impact);
      scene.end();
      // The GPU canvas is shared by both eyes. Copy each finished render
      // immediately, before beginning the next perspective.
      ctx.drawImage(canvas,leftOf(station),bounds.top,view.width,view.height);
    }
    if(showHud){
      for(let i=0;i<2;i++){
        sights(ctx,origin(i),points[i],aim[i],i?cyan:gold,i?g.aimMirror:g.aimReceiver);
        stationHUD(ctx,origin(i),i,g,s);
      }
    }
    ctx.fillStyle='#211d25';ctx.fillRect(W-3,bounds.top,6,view.height);
    ctx.fillStyle='#a68e72';ctx.fillRect(W-1,bounds.top,1,view.height);
    ctx.restore();
  }
  window.HellOpticsFPS=Object.freeze({draw});
})();
