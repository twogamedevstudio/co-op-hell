/* The inspection camera rides beside the train. All scenery is fixed at world stations;
   a tile-aligned floating origin keeps lens and light-space coordinates small. */
(() => {
  'use strict';
  const TAU=Math.PI*2, amber='#ffac5b', mint='#73f3d7', cream='#fff1d1';
  const iron='#352f42', steel='#a5a2ac', brass='#bc8e53', oak='#865741';
  const speed=5.65, tileSize=6.4;
  const stone=['#364051','#41465a','#494758','#383c50'];
  const cap={color:'#ffc78d',emissive:.92}, ore={color:'#43beac',emissive:.74};
  const lanes=[-2.22,0,2.22];
  const xOf=p=>(p.x-469)/67;
  const zOf=p=>(p.y-276)/103*2.22;
  const point=(p,travel,origin,h)=>[travel-origin+xOf(p),h,zOf(p)];
  const above=(p,h)=>[p[0],p[1]+h,p[2]];
  const pick=(n,m)=>((n%m)+m)%m;

  function spike(d,x,y,z,w,height,col){
    d.mesh([[x-w,y,z-.4*w],[x+w,y,z-.4*w],[x+.42*w,y,z+.76*w],[x-.6*w,y,z+.61*w],
      [x+.26*w,y+height,z-.05*w]],[[0,1,4],[1,2,4],[2,3,4],[3,0,4],[0,3,2,1]],col);
  }
  function lantern(d,x,y,z){
    d.line([[x,y+.94,z],[x,y+.32,z]],.027,'#6b6471',5);
    d.tube([x,y-.22,z],[x,y+.28,z],.18,.14,cap,6);
    d.tube([x,y-.27,z],[x,y-.21,z],.21,.21,iron,6);
    d.tube([x,y+.28,z],[x,y+.36,z],.23,.10,brass,6);
    for(const a of [0,Math.PI*.66,Math.PI*1.33]){
      d.line([[x+.18*Math.cos(a),y-.22,z+.18*Math.sin(a)],[x+.14*Math.cos(a),y+.28,z+.14*Math.sin(a)]],.016,iron,4);
    }
  }
  function scenery(f,travel,origin){
    const d=f.v.ink,station=Math.floor(travel/tileSize);
    for(let k=station-3;k<=station+3;k++){
      const x=k*tileSize-origin,n=pick(k,7),left=x-tileSize*.5;
      // Far rock, low aquamarine mineral seams and black galleries behind the closer timber bays.
      d.box(x,1.0,-12.5,tileSize+.01,7.15,1.4,stone[pick(k+1,4)]);
      spike(d,left+1.7,1.02,-11.47,1.37,1.32+(n%3)*.45,'#40596a');
      spike(d,x+.03,-1.9,-11.23,.77,2.83+(n%2)*.80,'#547779');
      spike(d,x+1.41,-1.8,-11,.52,2.33,ore);
      d.line([[left-.12,3.87,-10.7],[x,3.17+(n%2)*.2,-10.5],[left+tileSize,3.87,-10.7]],.042,'#53656c',5);
      // The open bays have physical jambs, diagonal knees, lintels and hanging lamps.
      for(const z of [-5.40,-7.42])d.box(left,1.76,z,.41,5.35,.43,z< -6?'#4d4249':oak);
      d.box(left,4.28,-6.40,.46,.37,2.54,'#8e6048');
      d.box(x,4.25,-5.39,tileSize+.08,.42,.49,oak);
      d.line([[left,2.63,-5.39],[left+1.55,4.22,-5.39]],.13,oak,4);
      d.line([[left+tileSize-1.37,4.22,-5.39],[left+tileSize,2.85,-5.39]],.13,oak,4);
      d.box(left,1.00,-5.39,.50,.23,.50,'#625e66');
      if(n%2===0)lantern(d,x+.63,3.15,-5.39);
      if(n===1||n===4){
        d.box(x,.30,-5.92,1.75,1.0,1.14,'#775341');
        d.box(x,.30,-5.32,1.84,.11,.10,brass);
        d.box(x-.60,.30,-5.32,.12,1.05,.10,'#474351');
        d.box(x+.60,.30,-5.32,.12,1.05,.10,'#474351');
      }
      if(n===0||n===3)spike(d,x+.1,5.9,-6.14,.53,-1.64,'#414657');
    }
    // Ballasted track beds over a steep trestle. The open channels show each selectable lane.
    const cx=travel-origin;
    d.box(cx,-1.42,.20,29,.35,7.97,'#302c40');
    for(const z of lanes){
      d.box(cx,-.16,z,29,.37,1.75,'#59515a');
      for(const side of [-1,1]){
        d.box(cx,.078,z+side*.55,29,.092,.13,'#595560');
        d.box(cx,.131,z+side*.55,29,.061,.15,steel);
      }
    }
    const sleeper=.85,start=Math.floor((travel-12.8)/sleeper),stop=Math.ceil((travel+13.2)/sleeper);
    for(let k=start;k<=stop;k++){
      const x=k*sleeper-origin,col=k%4===0?'#9a6c4e':'#775845';
      for(const z of lanes)d.box(x,.042,z,.20,.099,1.61,col);
    }
    // Near-side structure moves past fastest through perspective. Its top is below the wheels.
    for(let k=station-2;k<=station+2;k++){
      const x=k*tileSize-origin;
      d.box(x,-.48,3.27,tileSize+.04,.31,.24,'#61473e');
      d.line([[x-3.18,-.62,3.30],[x,-2.26,3.30],[x+3.18,-.62,3.30]],.10,'#785743',4);
      d.box(x,-1.38,3.28,.26,2.02,.22,'#6b4a42');
      d.box(x,-.65,3.48,.20,.26,.13,brass);
      if(k%2===0){
        d.box(x+1.82,-.35,4.17,.22,.93,.24,iron);
        d.tube([x+1.82,.11,4.17],[x+1.82,.29,4.17],.14,.09,cap,6);
      }
    }
  }
  function wheel(d,x,y,z,r,angle,front){
    const face=z+(front?.072:-.072);
    d.tube([x,y,z-.065],[x,y,z+.065],r,r,'#282634',10);
    if(!front)return;
    d.tube([x,y,face],[x,y,face+.018],r*.75,r*.75,'#76636a',10);
    for(let k=0;k<3;k++){
      const a=angle+k*TAU/3;
      d.line([[x,y,face+.028],[x+Math.cos(a)*r*.64,y+Math.sin(a)*r*.64,face+.028]],.024,brass,4);
    }
    d.tube([x,y,face+.03],[x,y,face+.10],r*.22,r*.21,steel,7);
  }
  function wagon(f,p,drive,w,bounce){
    const d=f.v.ink,[x,,z]=p,b=.46+bounce,lower=.64,upper=.87,lo=.40,hi=.56,h=.60;
    const pts=[[x-lower,b,z-lo],[x+lower,b,z-lo],[x+lower,b,z+lo],[x-lower,b,z+lo],
      [x-upper,b+h,z-hi],[x+upper,b+h,z-hi],[x+upper,b+h,z+hi],[x-upper,b+h,z+hi]];
    const body=w?'#44616b':'#945f48',dim=w?'#334952':'#703e39',col=w?mint:amber;
    d.mesh(pts,[[0,1,5,4],[3,7,6,2]],body);d.mesh(pts,[[0,4,7,3],[1,2,6,5],[0,3,2,1]],dim);
    d.box(x,b+h-.035,z,upper*2,.083,hi*2,'#4b4350');
    d.box(x,b+h,z+hi,1.85,.09,.10,col);
    d.box(x,b+h,z-hi,1.85,.09,.10,col);
    d.box(x,b+.07,z+lo+.022,1.36,.085,.11,'#3c3441');
    d.mesh([[x-.21,b+.40,z+.525],[x,b+.20,z+.503],[x+.23,b+.40,z+.525]],[[0,1,2]],col);
    for(const side of [-1,1]){
      const wx=x+side*.57;wheel(d,wx,.421,z-.48,.26,-drive/.26,false);wheel(d,wx,.421,z+.51,.26,-drive/.26,true);
    }
    d.box(x,b-.05,z,1.57,.15,.85,iron);
    return b+h;
  }
  function weaponEffects(f,s,travel,origin){
    for(const ray of s.traces){
      const a=point(ray.a,travel,origin,1.68),b=point(ray.b,travel,origin,1.19);
      f.line(a,b,.034+ray.life*.23,ray.col);
    }
    for(const burst of s.impacts.slice(-3)){
      const t=burst.age,p=point(burst.p,travel,origin,1.04),kmax=Math.min(7,burst.count);
      for(let k=0;k<kmax;k++){
        const a=burst.phase+TAU*k/kmax,v=2.5+(k%3)*.46;
        f.orb([p[0]+Math.cos(a)*t*v,p[1]+(2.6+k%3)*t-6.6*t*t,p[2]+Math.sin(a)*t*v],.062*Math.max(.15,1-t/.57),k%3?burst.col:cream);
      }
      if(burst.text&&t<.50)f.tag(above(p,1.0+t*.4),burst.text,burst.col,-5,15);
    }
  }
  function draw(ctx,s,geo,f,showHud=true){
    const travel=s.clock*speed,origin=Math.floor(travel/(tileSize*2))*tileSize*2,cx=travel-origin;
    const shake=(s.jolt||0)*.43;
    const camera={eye:[cx+.02,5.86+shake*Math.sin(s.clock*63),13.46],target:[cx-.13,1.34,0],fov:36.5};
    const {canvas,scene}=window.Hell3D.stage();scene.begin('rail-side',camera,s.clock);
    scenery(f,travel,origin);
    const wantWand=s.phase==='sealed'||s.phase==='air',heroStep=!s.n&&s.phase==='open'||s.phase==='skull';
    for(const [w,p] of [[1,s.b],[0,s.a]]){
      const base=point(p,travel,origin,.18),bounce=.033*Math.sin(travel*9.8+(w?1.7:0)),bodyTop=wagon(f,base,travel,w,bounce);
      const dash=!w&&heroStep&&p.pop>0?.60*Math.sin((1-p.pop)*Math.PI):0;
      f.hero(w,[base[0]+dash,bodyTop+.015,base[2]],w?1.90:2.01,{shadow:false,ry:.21,rz:-.055+Math.sin(s.clock*10+w)*.019-dash*.24});
      if(!!w===wantWand){
        const range=w?(s.phase==='air'?127:554+s.magic*25):160+s.power*12,mark=point({x:p.x+range,y:p.y},travel,origin,.18);
        const indicatorStart=[base[0]+.98,.175,base[2]];
        for(let k=0,n=w?6:3;k<n;k++){
          const a=k/n,b=(k+.52)/n,x1=indicatorStart[0]+(mark[0]-indicatorStart[0])*a,x2=indicatorStart[0]+(mark[0]-indicatorStart[0])*b;
          f.line([x1,.19,base[2]],[x2,.19,base[2]],.023,w?mint:amber);
        }
        f.ring(mark,.17,w?mint:amber,'xz',.029);
      }
    }
    const e=s.e,p=point(e,travel,origin,(s.n?.87:.78)+(s.lift||0)),col=wantWand?mint:amber;
    f.ring([p[0],.18,p[2]],.53,col,'xz',.030);
    f.model(s.n?'skullball':'boulder',p,s.n?1.14:1.66,{ry:.22+s.clock*(s.n?3.7:.42),rz:s.n?s.clock*1.65:-.22*s.clock});
    if(s.phase==='sealed'){
      f.ring(p,.86,mint,'xy',.047);f.ring(p,.82,brass,'yz',.042);
      for(let j=0;j<4;j++){
        const a=s.clock*1.9+j*TAU/4;f.orb([p[0]+.87*Math.cos(a),p[1]+.87*Math.sin(a),p[2]+.14],.086,mint);
      }
    }
    if(s.n){
      const end=point({x:221,y:s.catchY},travel,origin,.22);
      const start=s.from&&s.phase==='air'?s.from:{x:373,y:e.y};
      for(let j=0;j<=9;j++){
        const k=j/9,x=start.x+(221-start.x)*k,y=start.y+(s.catchY-start.y)*k;
        f.orb(point({x,y},travel,origin,1.01+1.62*4*k*(1-k)+.68*k),.041,j>5?mint:cream);
      }
      f.ring(end,.49,mint,'xz',.044);
    }
    const reach=geo.railContact(s),labels={sealed:'ENTER · 봉인 해제',open:'SPACE · 광석 베기',skull:'SPACE · 해골 토스',air:'ENTER · 공중 사격'};
    const cue=!reach.aligned?(reach.wand?'↑↓':'W/S')+' · 선로 맞추기':!reach.inRange?'선로 유지':labels[s.phase];
    f.tag([p[0]+.30,p[1]+1.02,p[2]],cue,reach.ready?cream:col,-4,15);
    weaponEffects(f,s,travel,origin);
    f.top(s.n?'2 / 2　해골을 띄워 쏴!':'1 / 2　봉인을 풀고 광석을 깨!',cream);
    scene.end();ctx.save();window.Hell3D.present(ctx,canvas);if(showHud)f.overlay(ctx);ctx.restore();
  }
  window.HellRailSide=Object.freeze({draw});
})();
