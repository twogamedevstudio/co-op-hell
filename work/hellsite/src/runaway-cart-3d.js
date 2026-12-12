(() => {
  'use strict';

  const step=3.36, cameraFar=76;
  const bone='#dddaf4', cream='#ffe9c8', gold='#ffd18a', amber='#ff9b69', mint='#81f4df', lilac='#c993fa';
  const water='#54dfff', ember='#ff7345', aegis='#ffe087';
  const alloy='#bd927a', iron='#625c74', deep='#261b35';
  const damageTint='#ff9c99';
  const railAsset='runaway_rail', brokenAsset='runaway_broken_rail', wheelAsset='runaway_wheel';
  const roleColors=[gold,mint];
  const names={monster:'runaway_monster',ward:'runaway_ward'};
  const templates=[{id:'sword'},{id:'wand'}];
  const clamp=(n,min=0,max=1)=>Math.max(min,Math.min(max,n));
  const lerp=(a,b,t)=>a+(b-a)*t;
  const blend=(a,b,t)=>a.map((value,i)=>lerp(value,b[i],t));
  const smooth=t=>t*t*(3-2*t);
  const wave=t=>Math.sin(t*Math.PI);
  const phase=(n,len)=>((n%len)+len)%len;
  const laneX=lane=>(1-lane)*2.98;
  const glow=(color,emissive=.89)=>({color,emissive});
  const rockColors=['#333052','#424062','#262841','#373557','#3f3960'];
  const dimmed=new Map();
  const steelSkin={'#372c41':'#172831','#857a93':'#768c91','#a8755c':'#bb8050','#52465b':'#2a4249'};
  const skins={
    runaway_cart_body:{...steelSkin,'#a8755c':'#bc7240','#8a655a':'#8c4d2e','#8f585d':'#823f28','#936659':'#ab6136',
      '#755548':'#78442c','#473746':'#25383d','#6c4d4d':'#5f3925','#79565b':'#935435'},
    runaway_wheel:steelSkin,
    runaway_rail:{...steelSkin,'#a8755c':'#89623f','#5c526a':'#435861','#a59ab4':'#b2c2c3','#74545b':'#6c4c33','#624652':'#593e2c'},
    runaway_broken_rail:{...steelSkin,'#a8755c':'#c47a49','#74545b':'#745038','#73607e':'#6a7374','#b29bb2':'#f2c294'},
    runaway_boulder:{'#9367b4':'#b8784e','#c089d6':'#ddb17d','#a378b8':'#ca8c59','#3b324c':'#603d31',
      '#887089':'#8e583c','#514260':'#80583d','#665373':'#a06d4e'},
    runaway_monster:{...steelSkin,'#c2b878':'#c6d879','#a6a46c':'#90b354','#776c56':'#545e32','#4e3c4d':'#5e362c',
      '#6c4d4d':'#874734','#9e655a':'#b34e30','#282533':'#192b23'},
    runaway_ward:{'#313e5b':'#254d6b','#5493ad':'#438ec1','#58c6c3':'#56d9f4','#7bcbd0':'#70def4'},
    runaway_monster_shield:{...steelSkin,'#6c4d4d':'#4c626a','#604d77':'#435760','#a879b2':'#7dbfc7'},
  };
  const reskinned=new WeakMap();
  const cartLight={room:'cart',sky:'#211838',mist:'#393154',tint:[1.03,.97,1.03],lift:[.022,.021,.037],
    origins:new Float32Array(16),colors:new Float32Array(16)};
  const lampInterval=10.48;

  function pigment(color,dim) {
    if(!dim)return color;
    if(!dimmed.has(color)){
      const source=color.replace('#','');
      dimmed.set(color,'#'+[0,2,4].map((start,i)=>{
        const value=parseInt(source.slice(start,start+2),16);
        return Math.round(value*.55+[10,14,17][i]).toString(16).padStart(2,'0');
      }).join(''));
    }
    return dimmed.get(color);
  }

  function drawAsset(scene,id,{x=0,y=0,z=0,scale=1,rx=0,ry=0,rz=0,reveal=1,paint,skin=false}={}) {
    let mesh=window.HellRunawayCartMeshes?.[id];
    if(!mesh)return false;
    if(skin&&skins[id]){
      if(!reskinned.has(mesh))reskinned.set(mesh,{...mesh,colors:mesh.colors.map(color=>skins[id][color]??color)});
      mesh=reskinned.get(mesh);
    }
    const [sx,sy,sz]=Array.isArray(scale)?scale:[scale,scale,scale];
    if(!paint&&reveal<1)paint={shade:.40+reveal*.60,tint:skin?[.018,.031,.037]:[.024,.013,.065],emissive:.06};
    scene.ink.group({x,y,z,sx,sy,sz,rx,ry,rz},()=>scene.ink.asset(mesh,paint));
    return true;
  }

  function tube(scene,from,to,start,end,color,sides=8) {
    scene.ink.tube(from,to,start,end,color,sides);
  }

  function spark(scene,x,y,z,size,color) {
    tube(scene,[x,y-size*.60,z],[x,y,z],0,size*.34,glow(color),4);
    tube(scene,[x,y,z],[x+size*.045,y+size*.77,z],size*.34,0,glow(color),4);
  }

  const axis=(point,direction,length)=>point.map((coordinate,i)=>coordinate+direction[i]*length);
  const difference=(a,b)=>a.map((value,i)=>value-b[i]);
  const lengthOf=point=>Math.hypot(...point);
  const unit=(point,fallback)=>{
    const magnitude=lengthOf(point);
    return magnitude>.001?point.map(value=>value/magnitude):fallback;
  };
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];

  function cameraShape(scene,point,u,v) {
    return axis(axis(point,scene.r,u),scene.up,v);
  }

  function screenRing(scene,center,wide,tall,wire,color,angle=0,count=20) {
    const points=Array.from({length:count+1},(_,i)=>{
      const theta=i*Math.PI*2/count+angle;
      return cameraShape(scene,center,wide*Math.cos(theta),tall*Math.sin(theta));
    });
    scene.ink.line(points,wire,color,4);
  }

  function projectile(scene,center,direction,radius,hostile,lowMotion,clock) {
    const main=hostile?'#b076ff':'#63f5e1', bright=hostile?'#f8c6ff':'#eaffef';
    const front=axis(center,direction,radius*.66);
    const tail=axis(center,direction,-radius*(lowMotion?3.2:5.2));
    tube(scene,tail,front,.008,radius*.66,glow(main,.72),7);
    tube(scene,axis(center,direction,-radius*1.45),front,radius*.14,radius*.37,glow(bright,1),6);
    tube(scene,axis(center,direction,-radius*.81),center,radius*.31,radius,glow(main,1),6);
    tube(scene,center,front,radius,0,glow(bright,1),6);
    if(lowMotion)return;
    for(let i=1;i<=3;i++){
      const angle=clock*14+i*2.4;
      const point=cameraShape(scene,axis(center,direction,-radius*i*1.19),Math.cos(angle)*radius*.62,Math.sin(angle)*radius*.57);
      spark(scene,...point,radius*(.48-i*.079),i%2?main:bright);
    }
  }

  function flameBurst(scene,center,direction,radius,pace,lowMotion) {
    const side=unit(cross(direction,scene.up),scene.r);
    const root=axis(center,direction,-radius*2.7);
    const width=radius*(1.3+pace*1.25);
    for(let i=-2;i<=2;i++){
      if(lowMotion&&i%2)continue;
      const belly=axis(axis(center,side,i*width*.45),scene.up,radius*(.25+Math.abs(i)*.13));
      const tip=axis(axis(belly,direction,radius*(1.20-Math.abs(i)*.27)),scene.up,radius*.65);
      tube(scene,root,belly,radius*.24,radius*.62,glow(i%2?'#ff7047':amber,.92),6);
      tube(scene,belly,tip,radius*.62,0,glow(i%2?gold:'#ff8546',.98),6);
      if(i%2===0)spark(scene,...tip,radius*(.55-.30*pace),gold);
    }
    tube(scene,root,axis(center,direction,radius*.71),radius*.14,radius*.45,glow(cream),6);
  }

  function waterArc(scene,center,direction,radius,pace,lowMotion) {
    const right=unit(cross(direction,scene.up),scene.r);
    const curve=Array.from({length:9},(_,i)=>{
      const t=i/4-1;
      return axis(axis(axis(center,right,t*radius*2.6),scene.up,(1-t*t)*radius),direction,radius*(1-t*t*.85));
    });
    scene.ink.line(curve,radius*.29,glow(water,.81),6);
    scene.ink.line(curve.map(point=>axis(point,scene.up,radius*.12)),radius*.10,glow('#c5f7ff'),5);
    for(let i=0;i<curve.length;i+=lowMotion?3:1){
      const drop=axis(axis(curve[i],scene.up,-radius*(.4+pace)*(.38+i%3*.35)),direction,-radius*(i%2+.4));
      scene.ball(...drop,radius*.15,radius*.29,radius*.15,glow(water),0);
    }
  }

  function crossfireBurst(scene,center,radius,pace,type,lowMotion) {
    const left=1-clamp(pace);
    if(left<.015)return;
    if(type==='key'){keyhole(scene,center,radius,pace,left,lowMotion);return;}
    const hostile=['damage','danger','miss','nearMiss','near-miss'].includes(type);
    const combo=['sequence','ignition','quenchSteam','tether','shatter','critical'].includes(type);
    const tint=hostile?'#c890ff':({flame:ember,ignition:'#ffbe54',water,quenchSteam:'#cbf2ff',shield:aegis,
      barrel:'#d19a68',rope:'#ebc28c',tether:'#ffca8e',pickaxe:'#bcb3de',shatter:'#cec2ff',sword:gold,strike:gold,
      hammer:amber,lantern:gold,critical:'#fff09a',crystal:lilac}[type]??mint);
    const expansion=radius*(.54+pace*(combo?3.20:2.48));
    screenRing(scene,center,expansion,expansion,.031*radius*left,glow(tint,.92),pace*.80,16);
    screenRing(scene,axis(center,scene.f,-radius*.13),expansion*.63,expansion*.63,.018*radius*left,glow(cream,.86),.28,12);
    if(type==='water'||type==='quenchSteam'||type==='hammer')scene.ring(...center,expansion*.84,.032*left,glow(tint),'xz',18);
    for(let i=0;i<(lowMotion?4:combo?12:8);i++){
      const angle=i*Math.PI*.78+pace*.23;
      const q=cameraShape(scene,axis(center,scene.f,radius*.31*pace*(i%2)),Math.cos(angle)*expansion,Math.sin(angle)*expansion);
      const size=radius*(.27+i%3*.063)*left;
      if(type==='water'||type==='quenchSteam')scene.ball(...axis(q,scene.up,pace*radius),size*.6,size,size*.6,glow(tint),0);
      else if(!lowMotion&&!hostile)
        tube(scene,cameraShape(scene,q,-Math.cos(angle)*size*1.6,-Math.sin(angle)*size*1.6),q,
          .010*left,size*.28,glow(i%2?tint:cream),4);
      else spark(scene,...q,size,i%2?tint:cream);
    }
  }

  const gestures={
    sword:[.19,.06,.12,.64],wand:[.035,-.045,.17,.08],
    pickaxe:[.045,-.29,.13,.24],rope:[.39,-.08,.11,.82],
    hammer:[.085,-.44,.29,.34],
    shield:[.055,-.12,.33,.12],barrel:[.11,.20,.28,.72],bellows:[.04,-.08,.31,.06],
    torch:[.26,-.09,.20,.52],bucket:[.14,-.21,.21,.50],
    lantern:[.16,-.29,.26,.24],crystal:[.22,-.12,.25,.78],key:[.045,-.15,.34,1.06],
  };
  function searchlight(scene,from,to,pace,radius,lowMotion) {
    const forward=unit(difference(to,from),scene.f),right=unit(cross(forward,scene.up),scene.r),up=cross(right,forward);
    const reach=.18+.82*smooth(clamp(pace*4.5)),end=blend(from,to,reach);
    const intensity=1-.82*smooth(clamp((pace-.72)/.28)),rim=radius*reach;
    const sides=lowMotion?10:18;
    const arc=Array.from({length:sides+1},(_,i)=>{
      const a=i*2*Math.PI/sides;
      return axis(axis(end,right,Math.cos(a)*rim),up,Math.sin(a)*rim*.63);
    });
    scene.ink.line(arc,.033*intensity,glow(gold,.82),5);
    for(let i=0;i<sides;i+=2)tube(scene,from,arc[i],.011,.036*intensity,glow(i%4?gold:amber,.56),4);
    scene.ink.line(arc.map(point=>blend(from,point,.58)),.019*intensity,glow(cream,.72),4);
    scene.ball(...from,.13,.13,.13,glow(cream),0);
  }

  function prismTrace(scene,points,strength) {
    const colors=[lilac,mint,'#ff8cf2'];
    for(let i=1;i<points.length;i++){
      const from=points[i-1],to=points[i],tint=colors[i-1];
      tube(scene,from,to,.060*strength,.041*strength,glow(tint,.90),6);
      tube(scene,axis(from,scene.up,.043),axis(to,scene.up,.025),.018*strength,.012*strength,glow(cream),4);
      for(const flip of [-1,1]){
        const q=axis(to,scene.r,flip*.19*strength);
        scene.ink.line([axis(q,scene.up,-.11),to,axis(q,scene.up,.11)],.024*strength,glow(tint),4);
      }
    }
  }

  function keyhole(scene,center,radius,pace,power,lowMotion) {
    const spin=lowMotion?0:pace*2*Math.PI;
    const ring=radius*(.85+pace*.92),pivot=axis(center,scene.f,-.10);
    const point=(x,y)=>axis(cameraShape(scene,pivot,x*radius*Math.cos(spin),y*radius),scene.f,x*radius*Math.sin(spin));
    const head=Array.from({length:15},(_,i)=>{
      const a=(-.32+i/14*1.64)*Math.PI;
      return point(Math.cos(a)*.36,.28+Math.sin(a)*.36);
    });
    const outline=[...head,point(-.30,-.57),point(.30,-.57),head[0]];
    scene.ink.line(outline,.046*power,glow(cream),5);
    screenRing(scene,center,ring,ring,.034*power,glow(gold),0,18);
    for(let i=0;i<4;i++){
      const a=i*Math.PI/2+pace;
      spark(scene,...cameraShape(scene,center,Math.cos(a)*ring,Math.sin(a)*ring),.16*power,gold);
    }
  }

  function objectStrike(scene,form,from,to,pace,power,lowMotion){
    const r=.32+pace*.66, forward=unit(difference(to,from),scene.f);
    if(form==='rope'){
      const lash=Array.from({length:13},(_,i)=>{
        const t=i/12;
        return axis(axis(blend(from,to,t),scene.up,wave(t)*r),scene.r,wave(t)*Math.sin(t*7-pace*9)*r);
      });
      scene.ink.line(lash,.033*power,glow('#e6b977'),6);
      screenRing(scene,to,r*.65,r*.45,.025*power,glow(gold),pace*1.4,15);
    }else if(form==='hammer'){
      const overhead=axis(blend(from,to,.35),scene.up,.80);
      scene.ink.line([axis(from,scene.up,.49),overhead,to],.071*power,glow(cream),6);
      const ground=[to[0],Math.max(.18,to[1]-.78),to[2]];
      const expansion=.70+pace*3.5;
      scene.ring(...ground,expansion,.079*power,glow(amber),'xz',24);
      scene.ring(...axis(ground,scene.up,.08),expansion*.73,.043*power,glow(gold),'xz',20);
      for(let i=0;i<(lowMotion?4:9);i++){
        const a=i*Math.PI*.77;
        spark(scene,ground[0]+Math.cos(a)*expansion,ground[1]+.13+pace*.35,ground[2]+Math.sin(a)*expansion,.23*power,gold);
      }
    }else if(form==='pickaxe'){
      const path=[axis(from,scene.up,.55),axis(blend(from,to,.63),scene.up,.68),to];
      scene.ink.line(path,.041*power,glow(cream),6);
      for(let i=0;i<(lowMotion?3:7);i++){
        const a=i*2.4,chip=axis(axis(to,scene.r,Math.cos(a)*r),scene.up,r*(.15+i%3*.29));
        scene.ball(...axis(chip,scene.f,Math.sin(a)*r),.08*power,.12*power,.065*power,rockColors[i%rockColors.length],0);
      }
    }else if(form==='shield'){
      screenRing(scene,to,r*1.6,r,.049*power,glow(aegis),0,18);
      screenRing(scene,axis(to,forward,-r*.3),r*1.22,r*.77,.027*power,glow(cream),0,14);
    }else if(form==='barrel'){
      const center=blend(from,to,.33+pace*.67);
      const asset=window.HellDemoMeshes?.barrel;
      if(asset&&pace<.8){
        const [x,y,z]=center, size=.27+pace*.19;
        scene.ink.group({x,y,z,sx:size,sy:size,sz:size,rx:pace*10,rz:Math.PI*.46},()=>{
          scene.ink.asset(asset,{shade:.82});
        });
      }
      for(let i=0;i<3;i++)screenRing(scene,axis(center,scene.r,(i-1)*.19),r*.43,r*.60,.031*power,glow(amber),pace*8,12);
      scene.ring(...to,r,.030*power,glow(gold),'xz',16);
      for(let i=0;i<(lowMotion?3:6);i++){
        const dust=axis(axis(center,forward,-i*.16),scene.r,(i%2?1:-1)*r*(.17+i*.12));
        scene.ball(...dust,r*.31*power,r*.18*power,r*.23*power,'#b38f79',0);
      }
    }else if(form==='bellows'){
      for(const t of [.35,.68,1])screenRing(scene,blend(from,to,t),r*t,r*t*.7,.035*power,glow(mint),0,16);
    }else if(form==='torch')flameBurst(scene,to,forward,r*.30,pace,lowMotion);
    else if(form==='bucket')waterArc(scene,to,forward,r*.35,pace,lowMotion);
    else if(form==='lantern')searchlight(scene,from,to,pace,r,lowMotion);
    else if(form==='crystal')prismTrace(scene,[axis(to,forward,-Math.min(1.6,lengthOf(difference(to,from)))),to],power);
    else if(form==='key'){
      tube(scene,axis(to,forward,-Math.min(2.2,lengthOf(difference(to,from)))),to,.018*power,.067*power,glow(gold),6);
      keyhole(scene,to,.16+pace*.15,pace,power,lowMotion);
    }
    else if(form==='wand')screenRing(scene,to,r,r,.024*power,glow(mint),pace,14);
    else bladeSweep(scene,to,r,pace,power);
  }

  function guardDome(scene,center,pulse,lowMotion){
    if(pulse<=.02)return;
    const radius=.95+(1-pulse)*1.95;
    for(let n=0;n<(lowMotion?3:5);n++){
      const a=n*Math.PI*.25;
      const arc=Array.from({length:17},(_,i)=>{
        const t=i*Math.PI/16;
        return [center[0]+Math.cos(t)*Math.cos(a)*radius,center[1]+Math.sin(t)*radius*.66,center[2]+Math.cos(t)*Math.sin(a)*radius];
      });
      scene.ink.line(arc,.026*pulse,glow(aegis,.55+pulse*.4),5);
    }
    scene.ring(...center,radius,.046*pulse,glow(aegis),'xz',24);
  }

  const ice='#bff4ff', ropeTint='#f0c27a', heat='#ff4a2a';

  // Gold and ice rings that mark a stopped stage clock around the scene's focal point.
  function freezeAura(scene,center,radius,freeze,time,lowMotion){
    if(!freeze?.active)return;
    const [x,y,z]=center, fade=clamp(Math.min(freeze.total-freeze.remaining,freeze.remaining)/.35);
    const spin=lowMotion?0:time*.8;
    scene.ring(x,y,z,radius,.05*fade,glow(gold,1),'xz',36);
    scene.ring(x,y+.04,z,radius*1.12,.025*fade,glow(ice,.95),'xz',36);
    for(let i=0;i<12;i++){
      const a=spin+i*Math.PI/6, r0=radius*1.02, r1=radius*(i%3?1.1:1.2);
      scene.ink.line([[x+Math.cos(a)*r0,y+.02,z+Math.sin(a)*r0],[x+Math.cos(a)*r1,y+.02,z+Math.sin(a)*r1]],
        (i%3?.03:.05)*fade,glow(i%3?ice:gold,1),4);
    }
  }

  function steamBurst(scene,center,t,lowMotion,scale=1){
    if(t<0||t>=1)return;
    const [x,y,z]=center, power=1-t, n=lowMotion?4:9, rise=(lowMotion?.4:1.2)*t*scale;
    scene.ring(x,y,z,(.3+t*1.4)*scale,.06*power*scale,glow(water,.9),'xz',22);
    for(let i=0;i<n;i++){
      const a=i*Math.PI*2/n, r=(.25+t*(lowMotion?.6:1.1))*scale;
      spark(scene,x+Math.cos(a)*r,y+rise+(i%3)*.12*scale,z+Math.sin(a)*r,.22*power*scale,i%2?'#e8fbff':water);
    }
  }

  function shockRing(scene,center,t,lowMotion,scale=1,tint=amber){
    if(t<0||t>=1)return;
    const [x,y,z]=center, power=1-t, r=(lowMotion?1.6:.6+t*3.2)*scale;
    scene.ring(x,y,z,r,.09*power*scale,glow(tint,1),'xz',28);
    scene.ring(x,y+.02,z,r*.7,.05*power*scale,glow(ember,1),'xz',24);
    for(let i=0;i<(lowMotion?4:10);i++){
      const a=i*Math.PI*2/(lowMotion?4:10);
      spark(scene,x+Math.cos(a)*r,y+.1*scale,z+Math.sin(a)*r,.2*power*scale,i%2?ember:gold);
    }
  }

  function ropeSnare(scene,from,center,scale=1){
    const [x,y,z]=center;
    for(let k=0;k<3;k++)scene.ring(x,y+(k*.30-.3)*scale,z,(.6-k*.06)*scale,.05*scale,glow(ropeTint,.9),'xz',18);
    if(from)scene.ink.line([from,center],.045*scale,glow(ropeTint,.95),5);
  }

  function heatGlow(scene,center,radius,time,lowMotion){
    const [x,y,z]=center, pulse=lowMotion?1:.75+.25*Math.sin(time*9);
    scene.ring(x,y,z,radius,.07*pulse,glow(heat,1),'xz',22);
    scene.ring(x,y+.06,z,radius*.78,.04*pulse,glow(ember,1),'xz',22);
  }

  // Seconds-left dial and gold/ice frame drawn over the playfield while time is frozen.
  function timeFreezeOverlay(ctx,freeze,time=0,lowMotion=false){
    if(!freeze?.active)return;
    const {left,right,top,bottom}=window.Hell3D.playfieldBounds(ctx);
    const w=right-left,h=bottom-top,cx=(left+right)/2,cy=(top+bottom)/2;
    const fade=clamp(Math.min(freeze.total-freeze.remaining,freeze.remaining)/.35);
    const shimmer=lowMotion?.5:.5+.5*Math.sin(time*5);
    ctx.save();
    ctx.globalAlpha=fade;
    const veil=ctx.createRadialGradient(cx,cy,Math.min(w,h)*.32,cx,cy,Math.max(w,h)*.72);
    veil.addColorStop(0,'rgb(170 230 255 / 0)');
    veil.addColorStop(1,`rgb(150 215 255 / ${.28+.08*shimmer})`);
    ctx.fillStyle=veil;ctx.fillRect(left,top,w,h);
    ctx.lineWidth=5;ctx.strokeStyle=`rgb(255 214 135 / ${.55+.3*shimmer})`;
    ctx.strokeRect(left+4,top+4,w-8,h-8);
    ctx.lineWidth=1.5;ctx.strokeStyle='rgb(200 245 255 / .85)';
    ctx.strokeRect(left+10,top+10,w-20,h-20);
    const x=right-46,y=top+46,r=24,share=clamp(freeze.remaining/freeze.total);
    ctx.beginPath();ctx.arc(x,y,r+5,0,Math.PI*2);ctx.fillStyle='#101a2aee';ctx.fill();
    ctx.lineWidth=3;ctx.strokeStyle=gold;ctx.stroke();
    ctx.beginPath();ctx.arc(x,y,r,-Math.PI/2,-Math.PI/2+share*Math.PI*2);
    ctx.lineWidth=5;ctx.strokeStyle=ice;ctx.stroke();
    ctx.lineCap='round';ctx.lineWidth=2.5;ctx.strokeStyle=cream;
    ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x,y-r*.62);ctx.moveTo(x,y);ctx.lineTo(x+r*.42,y+r*.18);ctx.stroke();
    ctx.font='900 15px "Noto Sans KR", "Malgun Gothic", sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';
    ctx.lineWidth=3;ctx.strokeStyle='#101a2a';ctx.strokeText(String(Math.ceil(freeze.remaining)),x,y+r+14);
    ctx.fillStyle=ice;ctx.fillText(String(Math.ceil(freeze.remaining)),x,y+r+14);
    ctx.restore();
  }

  let veilCanvas,veilContext;
  function darkVeil(ctx,lights,alpha=.55){
    const {left,right,top,bottom}=window.Hell3D.playfieldBounds(ctx);
    const width=Math.ceil(right-left),height=Math.ceil(bottom-top);
    if(!veilCanvas&&typeof document!=='undefined'){
      veilCanvas=document.createElement('canvas');
      veilContext=veilCanvas.getContext?.('2d');
    }
    if(veilContext){
      if(veilCanvas.width!==width)veilCanvas.width=width;
      if(veilCanvas.height!==height)veilCanvas.height=height;
      veilContext.clearRect(0,0,width,height);
      veilContext.fillStyle=`rgb(6 8 20 / ${alpha})`;
      veilContext.fillRect(0,0,width,height);
      veilContext.globalCompositeOperation='destination-out';
      for(const {x,y,r} of lights){
        const cx=x-left,cy=y-top,edge=r*1.6;
        const pool=veilContext.createRadialGradient(cx,cy,r*.8,cx,cy,edge);
        pool.addColorStop(0,'#000');pool.addColorStop(1,'#0000');
        veilContext.fillStyle=pool;veilContext.fillRect(cx-edge,cy-edge,edge*2,edge*2);
      }
      veilContext.globalCompositeOperation='source-over';
      ctx.drawImage(veilCanvas,left,top);
    }
    ctx.save();
    ctx.globalCompositeOperation='lighter';
    for(const {x,y,r} of lights){
      const warm=ctx.createRadialGradient(x,y,0,x,y,r);
      warm.addColorStop(0,'rgb(255 205 120 / .16)');warm.addColorStop(1,'rgb(255 205 120 / 0)');
      ctx.fillStyle=warm;ctx.fillRect(x-r,y-r,r*2,r*2);
    }
    ctx.restore();
  }

  function mutationFX(scene,cart,view,hazards,lowMotion){
    const time=view.elapsed??0;
    for(const item of hazards){
      const x=laneX(item.lane), z=item.ahead;
      if(item.snaredUntil>time)ropeSnare(scene,[cart.x,cart.y+1.25,.7],[x,1.0,z]);
      if(item.overheated&&item.status!=='hidden'&&!['broken','passed','hit'].includes(item.status))heatGlow(scene,[x,.2,z],.95,time,lowMotion);
      if(item.quenchedAt!=null)steamBurst(scene,[x,1.1,z],(time-item.quenchedAt)/.9,lowMotion);
    }
    if(view.shockwave>0)shockRing(scene,[cart.x,.15,2.6],1-view.shockwave,lowMotion);
  }


  function cartImpact(scene,hit,lowMotion) {
    const burst=lowMotion?0:1-hit, rim=glow(damageTint,.64+.32*hit);
    for(const end of [-1,1]){
      scene.ink.line([[-1.05,1.19,end*1.46],[-.79,1.25,end*1.49],[.79,1.25,end*1.49],[1.05,1.19,end*1.46]],
        .018+.022*hit,rim,4);
    }
    for(const side of [-1,1])for(let i=0;i<(lowMotion?2:4);i++){
      const x=side*(1.03+i*.08+burst*.58),y=.30+i*.13+burst*.34,z=.98-i*.18-burst*1.16;
      tube(scene,[x,y,z],[x+side*(.18+i*.045),y+.09+i*.026,z-.22],.029*hit,0,glow(i%2?damageTint:cream),4);
    }
  }

  function drawCart(scene,{x=0,y=0,z=0,roll=0,yaw=0,pitch=0,scale=1,wheelAngle=0,braking=0,reveal=1,hit=0,lowMotion=false,skin=false}={}) {
    scene.ink.group({x,y,z,rx:pitch,ry:yaw,rz:roll,sx:scale,sy:scale,sz:scale},()=>{
      if(!drawAsset(scene,'runaway_cart_body',{reveal,skin})){
        scene.box(0,.60,0,2.04,.30,2.75,'#46364c');
        scene.box(0,.77,0,1.94,.07,2.72,'#81604c');
        for(const side of [-1,1]){
          scene.box(side*.98,.97,0,.15,.42,2.84,'#634556',0,0,-side*.16);
          scene.box(side*1.015,1.17,0,.142,.095,2.86,alloy);
          scene.box(0,.99,side*1.38,1.96,.47,.136,'#694455');
          scene.box(0,1.23,side*1.45,2.14,.083,.13,alloy);
        }
      }
      for(const side of [-1,1])for(const axle of [-1,1]){
        const a=side*.888,b=axle*.943;
        if(!drawAsset(scene,wheelAsset,{x:a,y:.316,z:b,rx:side*wheelAngle,ry:side>0?0:Math.PI,reveal,skin})){
          tube(scene,[a-.117,.316,b],[a+.117,.316,b],.315,.315,'#4b4052',12);
          tube(scene,[a+side*.103,.316,b],[a+side*.143,.316,b],.13,.14,alloy,8);
        }
      }
      if(braking>.02){
        for(const side of [-1,1]){
          scene.ring(side*.982,.347,-.974,.306,.027,glow(lerp(.1,.9,braking)>.5?gold:amber),'yz',12);
        }
      }
      if(hit>.03)cartImpact(scene,hit,lowMotion);
    });
  }

  function crystal(scene,x,y,z,scale,tint,dim,lean=0) {
    const a=pigment(tint,dim),tip=[x+.19*scale*lean,y+scale,z-.12*scale];
    tube(scene,[x,y,z],[x+.04*scale*lean,y+scale*.31,z],scale*.07,scale*.21,a,5);
    tube(scene,[x+.04*scale*lean,y+scale*.31,z],tip,scale*.21,0,glow(a,dim?.20:.37),5);
  }

  function outcropping(scene,x,y,z,scale,color,lean=0) {
    scene.ink.group({x,y,z,rx:.14,rz:lean,sx:scale,sy:scale,sz:scale},()=>{
      tube(scene,[-.11,.03,.04],[.04,.54,0],.67,.63,color,6);
      tube(scene,[.04,.54,0],[.23,.94,.11],.63,.30,color,6);
      tube(scene,[.23,.94,.11],[.32,1.09,.10],.30,.056,color,6);
    });
  }

  function lamp(scene,x,y,z,size,tint,dim) {
    const bronze=pigment('#91613c',dim);
    const shade=pigment(tint,dim);
    scene.ink.group({x,y,z,sx:size,sy:size,sz:size},()=>{
      tube(scene,[0,.14,0],[0,.01,0],.05,.025,bronze,6);
      tube(scene,[0,0,0],[0,-.12,0],.18,.26,bronze,8);
      tube(scene,[0,-.13,0],[0,-.50,0],.20,.20,glow(shade,dim?.55:.98),8);
      tube(scene,[0,-.50,0],[0,-.57,0],.27,.21,bronze,8);
      for(let k=0;k<4;k++){
        const a=Math.PI*k/2;
        const rx=Math.cos(a)*.201,rz=Math.sin(a)*.201;
        tube(scene,[rx,-.49,rz],[rx,-.13,rz],.027,.033,bronze,4);
      }
    });
  }

  function archway(scene,z,tint,dim,gate) {
    const metal=pigment(gate===2?'#557477':'#6f5036',dim),feet=pigment('#273b42',dim);
    for(const side of [-1,1]){
      const x=side*4.96;
      scene.box(x,.21,z,.77,.52,.77,feet);
      scene.box(x,1.92,z,.32,3.63,.53,metal);
      scene.box(x,3.65,z,.55,.31,.67,feet);
      tube(scene,[x,3.81,z],[side*3.64,5.12,z],.19,.26,metal,7);
      lamp(scene,side*4.55,3.46,z-.32,.80,tint,dim);
    }
    scene.box(0,5.14,z,7.48,.47,.62,metal);
    scene.box(0,5.09,z-.345,6.77,.079,.061,glow(pigment(tint,dim),dim?.21:.61));
    for(let i=0;i<5;i++){
      const x=(i-2)*1.10;
      tube(scene,[x,4.92,z],[x,4.35+(i%2)*.22,z-.04],.014,.017,metal,5);
      spark(scene,x,4.27+(i%2)*.22,z-.08,.32,pigment(tint,dim));
    }
  }

  function lightGallery(scene,cart,distance,dim) {
    const z=Math.round((distance+12)/lampInterval)*lampInterval-distance-12;
    const gain=dim?.42:1;
    cartLight.origins.set([-4.16,3.98,z,94, 4.16,3.98,z+lampInterval,108,
      cart.x+.2,2.65,-2.3,84, cart.x,1.67,7.2,172]);
    const azure=smooth(clamp((distance-84)/20))-smooth(clamp((distance-210)/19));
    const red=smooth(clamp((distance-294)/26));
    cartLight.colors.set([1-.43*azure,.63+.32*azure,.37+azure*.57,2.25*gain,
      .97-.43*azure,.58+.12*azure,.39+.58*azure,2.1*gain,
      .96,.90,1,1.75*gain, .54+.46*red,.63+azure*.25,.99-.5*red,2.4*gain]);
    scene.roomLight=cartLight;
  }

  // Loose ore, safety cables and lanterns occupy only the strip beyond the outer rails.
  function vein(scene,side,r,z,s,section,time,dim) {
    const colors=[['#8375dd','#51b5e9','#c0a3fa'],['#3eb4b6','#5bddc6','#afecff'],
      ['#7364b4','#ba76eb','#deaeff'],['#d65a4c','#ec9154','#ffc77b']][section];
    const at=phase(r+side,3),tint=pigment(colors[1],dim);
    const seam=(height,offset)=>[side*(4.64+.12*Math.cos(offset)),height,z+offset];
    const crystalBase=seam(.055,2.56+at*.58);
    outcropping(scene,crystalBase[0]+side*.42,-.27,crystalBase[2],1.15*s,pigment('#423854',dim),side*.16);
    for(let i=0;i<3;i++){
      const k=i-1,h=(i===1?1.48+.15*at:.69+.17*phase(r*5+i*3+side,4))*s;
      crystal(scene,crystalBase[0]+side*k*.09,.025,crystalBase[2]+k*.44,h,colors[i],dim,side*(.36+i*.3));
    }
    const flicker=.74+.26*Math.cos((time+r)*2.3+side);
    if(!dim&&s>.35){
      spark(scene,side*4.48,1.22+.16*at,z+2.18+at*.58,.128*flicker*s,colors[2]);
      spark(scene,side*4.39,.74,z+3.12+at*.58,.071*s,colors[2]);
    }
    if(at===1)for(let k=0;k<4;k++){
      const p=seam(2.58+.24*Math.sin(k*1.93),4.30+k*.45);
      spark(scene,...p,(.27+k%2*.24)*s,tint);
    }
    const a=side*4.76;
    for(let i=0;i<3;i++){
      const p=k=>[a,3.37-.28*Math.sin(k*Math.PI/3),z+k*lampInterval/3];
      tube(scene,p(i),p(i+1),.024*s,.024*s,pigment('#a56e57',dim),4);
    }
    for(const height of [.33,.46])scene.box(side*4.54,height,z+5,.09*s,.068*s,10.49,pigment('#8c6557',dim));
    // Two narrow brass ties on the posts make the passing arches read as a single tunnel.
    for(const y of [.68,3.08]){
      scene.box(side*4.91,y,z,.55*s,.126*s,.56*s,pigment('#c08751',dim));
      if(!dim)spark(scene,side*4.63,y,z,.104*s,tint);
    }
  }

  function gallery(scene,distance,dim,time=0) {
    const rock=pigment('#292641',dim),shadow=pigment('#151426',dim),post=pigment('#784744',dim);
    const steel=pigment('#45545a',dim);
    scene.box(0,-2.62,46,42,.88,142,shadow);
    scene.box(0,7.05,46,42,2.4,142,rock);
    const interval=lampInterval, segment=Math.floor(distance/interval);
    for(let n=0;n<11;n++){
      const r=segment+n,worldZ=r*interval-12,z=worldZ-distance;
      const before=worldZ<96,veil=worldZ>=96&&worldZ<223,crypt=worldZ>=223&&worldZ<309;
      const hue=pigment(crypt?'#394e54':veil?'#2d4947':rockColors[phase(r,rockColors.length)],dim);
      const detail=1-smooth(clamp((z-32)/24)),rib=1-smooth(clamp((z-54)/32));
      for(const side of [-1,1]){
        const x=side*(5.94+.12*phase(r*3+side,4)),t=crypt?(side===1?cream:'#8ad3db'):veil?(side===1?gold:'#7ed1c4'):gold;
        scene.box(x+side*.71,2.25,z+4.0,2.67,5.89,8.91,rock,0,side*.13,side*.12);
        scene.box(x,-.18,z+3.5,1.74,.49,9.94,rock,0,side*.10);
        if(!rib)continue;
        tube(scene,[x+side*1.67,-1,z],[x+side*.65,3.78,z+.20],1.50*rib,1.75*rib,hue,5);
        tube(scene,[x+side*.65,3.78,z+.20],[x-side*.16,5.48,z+.81],1.75*rib,1.49*rib,hue,5);
        const anchor=side*4.95;
        tube(scene,[anchor,-.08,z],[anchor+side*.12,3.80,z],.16*rib,.21*rib,post,6);
        tube(scene,[anchor+side*.12,3.80,z],[side*3.52,5.36,z],.21*rib,.18*rib,post,6);
        if(!detail)continue;
        vein(scene,side,r,z,detail,before?0:veil?1:crypt?2:3,time,dim);
        scene.box(anchor,1.01,z+.095,.44*detail,.23*detail,.35*detail,steel);
        scene.box(anchor,3.71,z+.098,.42*detail,.19*detail,.34*detail,steel);
        tube(scene,[anchor,.39,z-.21],[anchor,3.51,z-.21],.032*detail,.044*detail,pigment('#ad835b',dim),5);
        scene.box(anchor,1.41,z-.23,.29*detail,.47*detail,.10*detail,pigment('#a27647',dim));
        if(r%2===0||!before){
          tube(scene,[side*4.13,4.48,z],[side*4.16,3.96,z],.054*detail,.046*detail,steel,5);
          lamp(scene,side*4.16,3.96,z-.13,1.11*detail,t,dim);
        }
        if(crypt||veil){
          const x=side*4.56;
          for(let i=0;i<3;i++)scene.ring(x,4.25-i*.22,z-2.5+i*.08,.112*detail,.030*detail,pigment('#769797',dim),i%2?'xy':'yz',8);
          if(crypt)for(let i=0;i<4;i++){
            const bx=side*(4.70+i*.14),bz=z+2.49+i*.44;
            tube(scene,[bx,.06,bz],[bx+side*.37,.27,bz+.39],.063*detail,.055*detail,pigment('#9aa299',dim),6);
          }
        }
      }
      if(rib){
        scene.box(0,5.36,z,7.39,.30*rib,.40*rib,post,0,.078*Math.sin(r));
        for(const side of [-1,1])tube(scene,[side*3.51,5.42,z],[side*3.73,5.50,z+4.35],.096*rib,.085*rib,steel,5);
      }
    }
    for(let i=0;i<4;i++){
      const z=59+i*5.25;
      scene.box(0,3.00,z,10.61,.11,.26,pigment('#243a43',dim));
    }
    for(const [index,milestone] of [96,223,309].entries()){
      const z=milestone-distance;
      if(z>-8&&z<cameraFar)archway(scene,z,[gold,'#89e3dc',amber][index],dim,index+1);
    }
  }

  function pitAt(pits,lane,z,range=window.HellRunawayCart.gapRadius) {
    return pits.find(item=>item.lanes.includes(lane)&&Math.abs(z-item.ahead)<range);
  }

  function sleeper(scene,x,z,hot,dim) {
    scene.box(x,-.016,z,2.32,.13,.40,pigment(hot?'#875e3f':'#614a37',dim));
    for(const side of [-1,1]){
      scene.box(x+side*.88,.049,z,.16,.06,.17,pigment('#49565b',dim));
    }
  }

  function trackRail(scene,x,z,length,color,dim) {
    for(const side of [-1,1]){
      scene.box(x+side*.885,.070,z,.095,.16,length,pigment('#465760',dim));
      scene.box(x+side*.885,.157,z,.145,.056,length,pigment(color,dim));
    }
  }

  function track(scene,view,pits,dim) {
    const {gapRadius}=window.HellRunawayCart;
    const distance=view.distance??0, railZ=-phase(distance,step)-12*step;
    const deckLength=step/2, progress=view.targetLane??1;
    for(let lane=0;lane<3;lane++){
      const x=laneX(lane),selected=lane===progress;
      const material=selected?'#c1c9be':'#81989f';
      for(let n=0;n<35;n++){
        const z=railZ+n*step;
        if(z<-12||z>cameraFar)continue;
        for(let i=0;i<2;i++){
          const center=z+(i-.5)*deckLength;
          if(!pitAt(pits,lane,center,gapRadius+.19))scene.box(x,-.23,center,2.976,.35,deckLength+.014,
            pigment((Math.floor((center+distance)/deckLength)+lane)%2?'#35454b':'#303f45',dim));
        }
        const broken=pitAt(pits,lane,z,gapRadius+step*.45);
        const detailed=z>-7&&z<14;
        if(!broken&&detailed&&!dim&&drawAsset(scene,railAsset,{x,y:0,z,skin:true})) {
          if(selected)for(const side of [-1,1])scene.box(x+side*.887,.177,z,.042,.012,step-.015,glow('#cee0d8',.38));
          continue;
        }
        if(!broken){
          trackRail(scene,x,z,step,material,dim);
          for(let i=0;i<3;i++)sleeper(scene,x,z+(i-1)*step/3,selected,dim);
          continue;
        }
        const cuts=[z-step/2,z+step/2],low=broken.ahead-gapRadius,high=broken.ahead+gapRadius;
        const sections=[[cuts[0],Math.min(cuts[1],low)],[Math.max(cuts[0],high),cuts[1]]];
        for(const [a,b] of sections)if(b>a+.04)trackRail(scene,x,(a+b)*.5,b-a,material,dim);
        for(let i=0;i<3;i++){
          const zz=z+(i-1)*step/3;
          if(!pitAt(pits,lane,zz))sleeper(scene,x,zz,selected,dim);
        }
      }
    }
    for(const pit of pits)for(const lane of pit.lanes){
      const x=laneX(lane),z=pit.ahead;
      if(z<-8||z>cameraFar)continue;
      scene.box(x,-1.42,z,2.92,.17,gapRadius*2.18,pigment('#09141a',dim));
      for(const side of [-1,1]){
        const end=z+side*gapRadius, yaw=side===-1?0:Math.PI;
        if(!drawAsset(scene,brokenAsset,{x,y:.009,z:end,ry:yaw,reveal:dim?.42:1,skin:true})){
          for(const rail of [-1,1])tube(scene,[x+rail*.885,.15,end],[x+rail*.912,.06,end-side*.28],.083,.046,pigment('#ad8062',dim),5);
        }
        scene.box(x,-.166,end,.83,.12,.19,pigment('#493321',dim));
        if(!dim)for(let mark=-2;mark<=2;mark++){
          scene.box(x+mark*.25,.174,end+side*.19,.13,.023,.30,glow('#ffb55d',.71),0,.52);
        }
      }
    }
  }

  function railSwitch(scene,view,pits,dim) {
    if(dim||view.speed<2)return;
    const turn=view.turn??0,target=view.targetLane??1;
    const z=1.9-phase(view.distance??0,17.3),other=clamp(target-(Math.sign(turn)||1),0,2);
    if(Math.abs(turn)<.055&&(other===target||z<-1.25))return;
    const start=Math.abs(turn)>.055?Math.round(view.lane??other):other;
    if(start===target||pitAt(pits,start,z+2.31,4.4)||pitAt(pits,target,z+2.31,4.4))return;
    const from=laneX(start),to=laneX(target),color=Math.abs(turn)>.055?glow('#a3f1de',.66):'#849a9d';
    for(const side of [-1,1]){
      const path=[];
      for(let i=0;i<=7;i++){
        const t=i/7;
        path.push([lerp(from,to,smooth(t))+side*.885,.134,z+t*4.62]);
      }
      scene.ink.line(path,.055,color,5);
    }
    scene.box((from+to)*.50,.092,z+2.31,2.43,.052,.305,'#6e5038',0,Math.PI*.14*Math.sign(from-to));
  }

  function chevrons(scene,x,y,z,tint,num=1) {
    for(let i=0;i<num;i++){
      const zz=z+i*.66;
      scene.ink.line([[x-.39,y,zz-.22],[x,y,zz+.12],[x+.39,y,zz-.22]],.051,glow(tint,.72),4);
    }
  }

  function signals(scene,hazards,target,view,lowMotion,dim) {
    if(dim)return;
    for(const item of hazards){
      if(!item.warning||item.dual||item.type in names||['broken','passed','hit'].includes(item.status))continue;
      const z=Math.max(.70,item.ahead-2.82);
      const danger=item.type==='pit'?gold:item.type==='bolt'?mint:amber;
      const opacity=.56+.32*(lowMotion?1:.5+.5*Math.sin((view.elapsed??0)*5+item.ahead*.17));
      const positions=item.lanes??[item.lane];
      for(const lane of positions){
        const x=laneX(lane);
        const targeted=lane===target, tint=item.type==='pit'&&positions.length===3&&targeted?gold:danger;
        for(const side of [-1,1]){
          const t=x+side*1.15;
          tube(scene,[t,.08,z],[t,.50,z],.057,.069,'#5c4b3d',6);
          tube(scene,[t,.49,z],[t,.77,z],.11,.081,glow(tint,opacity),6);
        }
        if(item.type==='rock')for(let mark=-2;mark<=2;mark++){
          scene.box(x+mark*.36,.184,z-.14,.19,.026,.46,glow('#ff8a4e',.69),0,.48);
        }
      }
    }
    if(view.speed>0){
      const stopping=view.phase==='braking',guide=stopping?view.brake?.targetLane??target:target;
      const x=laneX(guide),spacing=3.55,start=1.4-phase(view.distance,spacing);
      const gaps=hazards.filter(item=>item.type==='pit'&&item.lanes.includes(guide));
      for(let i=1;i<(stopping?9:4);i++){
        const z=start+i*spacing;
        if(!pitAt(gaps,guide,z))chevrons(scene,x,.189,z,stopping?mint:'#72a9a3',stopping?2:1);
      }
    }
  }

  function gapBillboard(ctx,scene,anchor,ready,label='SPACE',tint=gold) {
    const {x,y,depth,visible}=scene.project(anchor);
    if(!visible)return;
    label=window.HellTouchControls?.cue(label)??label;
    const size=clamp(405/depth,13,26),height=size*1.65;
    ctx.save();
    ctx.font=`900 ${size}px Noto Sans KR, sans-serif`;
    const width=Math.max(size*1.65,ctx.measureText(label).width+size);
    ctx.beginPath();
    ctx.roundRect(x-width/2,y-height/2,width,height,7);
    ctx.fillStyle=ready?'#17272d':'#18252b';
    ctx.fill();
    ctx.lineWidth=ready?2.5:1.5;
    ctx.strokeStyle=ready?tint:'#a7a399';
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x-size*.28,y+height*.64);
    ctx.lineTo(x,y+height*.91);
    ctx.lineTo(x+size*.28,y+height*.64);
    ctx.stroke();
    ctx.fillStyle=ready?tint:'#f1e7da';
    ctx.textAlign='center';
    ctx.textBaseline='middle';
    ctx.fillText(label,x,y);
    ctx.restore();
  }

  function drawJumpCues(scene,view) {
    if(!view.jumpCue?.ready)return;
    const {lane,edge}=view.jumpCue,x=laneX(lane);
    const radius=window.HellRunawayCart.gapRadius;
    for(const z of [edge-.12,edge+radius*2+.12]){
      scene.box(x,.212,z,2.42,.09,.22,glow(gold,1));
      for(const side of [-1,1]){
        const lamp=x+side*1.19;
        tube(scene,[lamp,.18,z],[lamp,.92,z],.09,.13,glow(amber,.91),6);
        scene.ball(lamp,.97,z,.18,.16,.18,glow(cream,1),1);
      }
    }
    scene.overlay(ctx=>{
      const point=scene.project(x,1.93,edge+radius);
      if(!point.visible)return;
      ctx.save();
      ctx.translate(point.x,point.y);
      ctx.beginPath();
      ctx.arc(0,0,26,0,Math.PI*2);
      ctx.fillStyle='#172028';
      ctx.fill();
      ctx.lineWidth=3;
      ctx.strokeStyle=gold;
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-15,12);ctx.lineTo(-9,12);
      ctx.moveTo(9,12);ctx.lineTo(15,12);
      ctx.moveTo(-11,5);ctx.quadraticCurveTo(0,-14,11,5);
      ctx.moveTo(-7,-9);ctx.lineTo(0,-16);ctx.lineTo(7,-9);
      ctx.lineCap='round';
      ctx.lineJoin='round';
      ctx.strokeStyle=cream;
      ctx.stroke();
      ctx.restore();
    });
  }

  function rockSignal(scene,x,y,z) {
    scene.overlay(ctx=>{
      const point=scene.project(x,y,z);
      if(!point.visible)return;
      const size=clamp(158/point.depth,10,21);
      ctx.save();
      ctx.translate(point.x,point.y);
      ctx.globalAlpha*=smooth(clamp((13-z)/2));
      ctx.fillStyle='#192830';
      ctx.strokeStyle=z<3?'#fff0c9':amber;
      ctx.lineWidth=2.3;
      ctx.lineJoin='round';
      ctx.beginPath();
      ctx.moveTo(0,-size);
      ctx.lineTo(size,size*.73);
      ctx.lineTo(-size,size*.73);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle=ctx.strokeStyle;
      ctx.fillRect(-1.2,-size*.44,2.4,size*.62);
      ctx.fillRect(-1.2,size*.34,2.4,2.4);
      ctx.restore();
    });
  }

  function jumpSwing(scene,cart,combat,view,lowMotion) {
    const t=clamp(combat.age/combat.duration);
    if(combat.form!=='sword'){
      const pit=view.hazards.find(h=>h.id===combat.targetId);
      const start=[cart.x,cart.y+1.11,cart.z+.31];
      if(combat.form==='rope'&&pit){
        const travel=clamp((view.distance-combat.fromAt)/(pit.at-combat.fromAt+2.62));
        const anchor=[laneX(combat.targetLane)+.37,2.56,Math.max(.12,pit.ahead+3.2)];
        objectStrike(scene,'rope',start,anchor,travel,1-travel*.72,lowMotion);
      }else scene.ring(cart.x,cart.y+.27,cart.z+.7,.35+t*.75,.025*(1-t),glow(gold),'xz',18);
      return;
    }
    const start=-1.65+t*3.3;
    const center=[cart.x,cart.y+.17,.78];
    const tip=[cart.x+Math.sin(start)*1.47,cart.y+.10,.78+Math.cos(start)*.76];
    scene.line(center,tip,.075*(1-t*.62),glow(cream,1));
    const tail=Array.from({length:10},(_,i)=>{
      const angle=start-(9-i)*.19;
      return [cart.x+Math.sin(angle)*1.47,cart.y+.10,(.78+Math.cos(angle)*.76)];
    });
    scene.ink.line(tail,.060*(1-t*.80),glow(gold),6);
    spark(scene,...tip,.28*(1-t),gold);
  }

  function fallbackCreature(scene,id) {
    if(id==='runaway_ward'){
      tube(scene,[.21,-.01,.08],[0,.55,0],.071,.46,'#82dacd',9);
      scene.ball(0,.83,0,.38,.43,.31,'#a1efe0',1);
      scene.box(0,.86,.281,.38,.12,.06,deep);
      return;
    }
    const body='#82563c',head='#bfd17b';
    for(const side of [-1,1]){
      tube(scene,[side*.19,.13,0],[side*.15,.62,0],.12,.105,body,6);
      tube(scene,[side*.253,.79,0],[side*.43,.68,.12],.14,.09,body,6);
    }
    scene.ball(0,.80,0,.33,.32,.24,body,1);
    scene.ball(0,1.24,0,.34,.33,.29,head,1);
    scene.box(0,1.26,.26,.40,.118,.055,deep);
    for(const side of [-1,1])tube(scene,[side*.24,1.23,0],[side*.55,1.42,.05],.13,.01,head,4);
  }

  function drawSpectralSkeleton(scene,{x=0,y=0,z=0,scale=1,rx=0,ry=0,rz=0,dim=false}={}) {
    const mist=glow('#8860d4',dim?.20:.62), wisp=glow('#bf8ef6',dim?.27:.84);
    const ivory=glow('#fff0d5',dim?.15:.50), socket='#30184c';
    scene.ink.group({x,y,z,sx:scale,sy:scale,sz:scale,rx,ry,rz},()=>{
      tube(scene,[.27,.08,-.46],[-.13,.34,-.25],0,.23,wisp);
      tube(scene,[-.13,.34,-.25],[0,.86,-.065],.23,.37,mist,10);
      scene.ball(0,.97,-.07,.37,.29,.26,mist,1);
      for(const side of [-1,1]){
        tube(scene,[side*.49,.38,-.31],[side*.36,.79,-.14],0,.14,wisp,6);
        tube(scene,[side*.36,.79,-.14],[side*.23,1.20,-.07],.14,.21,mist,7);
        tube(scene,[side*.24,1.08,.09],[side*.52,.96,.12],.075,.065,ivory,6);
        tube(scene,[side*.52,.96,.12],[side*.54,1.13,.34],.065,.051,ivory,6);
        for(let i=0;i<3;i++){
          const height=1.05-i*.105, width=.27-i*.034;
          scene.ink.line([[0,height-.08,.24],[side*width*.80,height-.035,.21],[side*width,height,.06]],.046,ivory,6);
        }
      }
      scene.ball(0,1.37,-.075,.40,.39,.32,mist,1);
      scene.ball(0,1.40,.13,.30,.28,.26,ivory,2);
      scene.box(0,1.22,.26,.30,.14,.15,ivory);
      for(const side of [-1,1]){
        scene.ball(side*.129,1.414,.358,.095,.087,.045,socket,1);
        scene.ball(side*.129,1.411,.390,.035,.040,.02,wisp,1);
      }
      scene.ball(0,1.323,.370,.043,.054,.032,socket,0);
      scene.box(0,1.221,.338,.228,.030,.018,socket);
      for(let i=-1;i<=1;i++)scene.box(i*.056,1.201,.340,.014,.069,.021,socket);
    });
  }

  function hazardModel(scene,item,dim,lod=false) {
    const {kind,scale=1}=item;
    if(kind==='rock'||kind==='debris'){
      if(!lod&&drawAsset(scene,'runaway_boulder',{scale,reveal:dim?.52:1,skin:true}))return;
      outcropping(scene,0,0,0,scale,pigment('#a8734d',dim),-.17);
      return;
    }
    if(kind==='skeleton'){
      drawSpectralSkeleton(scene,{scale,dim});
      return;
    }
    const id=names[kind];
    // Fewer vertices for distant threats that occupy only a small part of the viewport.
    const paint={shade:dim?.64:1,emissive:kind==='ward'?(dim?.18:.40):dim?.04:.17};
    if(lod||!drawAsset(scene,id,{scale,paint,skin:true}))scene.ink.group({sx:scale,sy:scale,sz:scale},()=>fallbackCreature(scene,id));
  }

  function crashDebris(scene,x,z,hit,lowMotion,dim) {
    const t=lowMotion?0:1-hit;
    scene.ink.group({x,z},()=>{
      for(let i=0;i<(lowMotion?4:8);i++){
        const side=i%2?1:-1,n=i>>1;
        const px=side*(.77+n*.16+t*(1.35+n*.32));
        const py=Math.max(.19,.34+n*.15+t*(2.6+n*.48-t*4.4));
        const pz=1.02-n*.39-t*(.35+n*.21), roll=side*(.72+n*.37+t*4.8);
        const size=(.24+n*.032)*(1-t*.62);
        outcropping(scene,px,py,pz,size,pigment(i%3===0?'#e4b787':'#b3764d',dim),roll);
      }
      for(let i=0;i<(lowMotion?2:6);i++){
        const side=i%2?1:-1,n=i>>1;
        const size=(.16+n*.035)*(1-t*.75);
        scene.ball(side*(.96+n*.31+t*1.04),.24+n*.055,.51-n*.35-t*.49,
          size*1.32,size*.63,size,pigment('#817085',dim),0);
      }
    });
  }

  function threatPose(item,time,low) {
    const windup=item.status==='windup'?item.windup:0, strike=item.attackMotion??0;
    const stride=low||windup||strike?0:Math.sin(time*12);
    return {lift:Math.abs(stride)*.11+windup*.14+strike*.21,lean:windup*.55-strike*.92,roll:stride*.11,
      lunge:strike*1.05};
  }

  function threatMarks(scene,item,x,y,z,scale,time,low,formIds) {
    const center=scene.project(scene.ink.point([x,y,z]));
    if(!center.visible)return;
    const row=item.sequence??[Number(item.type==='ward')], current=item.seqIndex??0;
    const radius=clamp(200/center.depth,14,18)*scale,spacing=radius*2.55;
    scene.overlay(ctx=>{
      ctx.save();
      ctx.translate(center.x,center.y);
      row.forEach((player,i)=>{
        const done=i<current,active=i===current;
        const tint=done?'#929caa':player?'#72f3ff':'#ffd561';
        const size=radius*(active?1.15+(low?0:.06*Math.sin(time*7)):1);
        ctx.save();
        ctx.translate((i-(row.length-1)/2)*spacing,0);
        ctx.scale(size,size);
        ctx.beginPath();ctx.arc(0,0,1,0,Math.PI*2);
        ctx.fillStyle=done?'#273037':player?'#342458':'#702718';
        ctx.shadowColor=active?tint:'transparent';ctx.shadowBlur=active?4.5:0;
        ctx.fill();ctx.shadowBlur=0;
        ctx.strokeStyle='#101820';ctx.lineWidth=.31;ctx.stroke();
        ctx.strokeStyle=tint;ctx.lineWidth=active?.16:.10;ctx.stroke();
        ctx.fillStyle=done?'#b7c1c5':'#fff9e8';
        if(formIds[player]!== (player?'wand':'sword')){
          ctx.textAlign='center';ctx.textBaseline='middle';
          ctx.font='bold 1.12px sans-serif';ctx.fillText(`${player+1}P`,0,0);
        }else{
          ctx.rotate(.55);
          ctx.fillRect(-.11,-.06,.22,.81);
          ctx.beginPath();
          if(player){
            ctx.moveTo(0,-.85);ctx.lineTo(.49,-.43);ctx.lineTo(0,.04);ctx.lineTo(-.49,-.43);
          }else{
            ctx.fillRect(-.47,.19,.94,.18);
            ctx.moveTo(0,-.88);ctx.lineTo(.19,-.57);ctx.lineTo(.16,.21);
            ctx.lineTo(-.16,.21);ctx.lineTo(-.19,-.57);
          }
          ctx.closePath();ctx.fill();
          ctx.rotate(-.55);
        }
        if(done){
          ctx.beginPath();ctx.arc(.65,.60,.41,0,Math.PI*2);ctx.fillStyle='#18372c';ctx.fill();
          ctx.beginPath();ctx.moveTo(.39,.60);ctx.lineTo(.57,.77);ctx.lineTo(.90,.43);
          ctx.lineWidth=.13;ctx.strokeStyle='#c2f8cc';ctx.stroke();
        }
        ctx.restore();
      });
      if(item.status==='windup'){
        const width=radius*2.1;
        ctx.fillStyle='#361b25';ctx.fillRect(-width/2,radius*1.40,width,2);
        ctx.fillStyle=damageTint;ctx.fillRect(-width/2,radius*1.40,width*item.windup,2);
      }
      ctx.restore();
    });
  }

  function danger(scene,item,view,lowMotion,dim) {
    if(item.type==='pit'||item.status==='hidden'||item.status==='passed'&&!item.attackMotion)return;
    const ahead=item.ahead,time=view.elapsed??0,kind=item.type;
    const {exteriorFar,exteriorPast}=window.HellRunawayCart;
    if(ahead<exteriorPast||ahead>exteriorFar)return;
    const shatter=item.status==='broken',impact=clamp(item.hit??0);
    if(shatter&&impact<.03)return;
    if(kind==='bolt'){
      const center=[laneX(item.lane),1.18,ahead];
      if(shatter)crossfireBurst(scene,center,.33,1-impact,item.frozen?'key':'intercept',lowMotion);
      else if(item.launched)projectile(scene,center,[0,0,-1],.24,true,lowMotion,time);
      return;
    }
    const ward=kind==='ward', skeleton=item.dual, creature=skeleton||kind in names;
    const scaleFactor=kind==='rock'?1.28:kind==='debris'?.65:skeleton?1.24:ward?1.0:1.09;
    const spread=creature?[item.lane]:item.lanes??[item.lane];
    const tint=skeleton?lilac:ward?mint:gold;
    for(const lane of spread){
      const x=laneX(lane),wobble=lowMotion?0:Math.sin(time*(ward?3.1:5.3)+ahead*.30)*(item.doused||item.exposed?.4:1);
      const pose=threatPose(item,time,lowMotion);
      const base=ward||skeleton?.37+.16*wobble:creature?.052+pose.lift:.08;
      if(shatter){
        if(kind==='rock'){
          crashDebris(scene,x,ahead,impact,lowMotion,dim);
          continue;
        }
        if(item.knockback>.12&&creature){
          const flight=1-item.knockback, z=ahead+flight*2.8, y=base+.66*wave(flight);
          scene.ink.group({x,y,z,ry:Math.PI,rx:flight*2.5},()=>{
            hazardModel(scene,{kind,scale:scaleFactor},dim);
          });
        }
        for(let j=0;j<6;j++){
          const a=j*Math.PI/3, radius=.15+(1-impact)*1.18;
          const xx=x+Math.cos(a)*radius,zz=ahead+Math.sin(a)*radius;
          spark(scene,xx,base+.39+.72*Math.sin(Math.PI*impact)+j*.075,zz,.192*impact,tint);
        }
        continue;
      }
      if(creature&&item.status==='hit'&&!item.attackMotion)continue;
      scene.ink.group({x,y:base,z:ahead-(creature?pose.lunge:0),ry:Math.PI+(creature?wobble*.09:.72),
        rx:creature?-pose.lean:0,rz:creature?pose.roll+impact*.21:0},()=>{
        hazardModel(scene,{kind,scale:scaleFactor},dim,ahead>41);
      });
      if(kind==='rock'&&!dim&&!view.result&&ahead<13&&Math.abs(lane-view.lane)<.53){
        rockSignal(scene,x,base+scaleFactor*1.13+.34,ahead);
      }
      if(!dim&&item.exposed)screenRing(scene,[x,base+1.18,ahead-.45],.59,.66,.029,glow(gold),0,16);
      if(!dim&&creature&&!item.attackMotion){
        const winding=item.status==='windup';
        scene.ring(x,.176,ahead,.78,.044,glow(winding?damageTint:tint,item.armed?.92:.69),'xz',18);
        if(winding)chevrons(scene,laneX(item.strikeLane),.192,Math.max(.5,ahead-1.5),damageTint,2);
        threatMarks(scene,item,x,base+scaleFactor*.88,ahead,.98,time,lowMotion,view.formIds);
        if(impact>.05)screenRing(scene,[x,base+scaleFactor*.88,ahead-.52],1-impact*.5,1-impact*.5,.045*impact,glow(cream));
        if(item.burning||item.doused){
          const color=item.doused?water:ember;
          scene.ring(x,base+.25,ahead,.86,.032,glow(color),'xz',18);
          for(let j=-1;j<=1;j++)spark(scene,x+j*.42,base+1.4+wobble*.2,ahead-.37,.17,color);
        }
      }
    }
  }

  function brakes(scene,view,dim) {
    const left=view.brake?.distance;
    if(!Number.isFinite(left)||left>46||view.phase==='boarding')return;
    const platform=left+1.42, lane=view.brake?.targetLane??1,x=laneX(lane),hold=clamp((view.brake?.hold??0)/(view.brake?.required||.65));
    scene.box(0,-.31,platform,9.39,.62,5.61,pigment('#534052',dim));
    scene.box(0,.224,platform+1.76,9.13,.47,.45,pigment('#544353',dim));
    for(let i=0;i<3;i++){
      const l=laneX(i),color=i===lane?mint:amber;
      for(const side of [-1,1]){
        tube(scene,[l+side*1.09,.025,platform-.88],[l+side*1.09,1.41,platform-.88],.112,.071,pigment('#8a6a69',dim),7);
        lamp(scene,l+side*1.09,1.64,platform-.88,.47,color,dim);
      }
      scene.box(l,.355,platform+1.54,1.90,.45,.19,pigment(deep,dim));
      scene.box(l,.469,platform+1.43,1.73,.067,.043,glow(pigment(color,dim),i===lane?.89:.56));
      if(i===lane&&!dim)chevrons(scene,l,.219,platform-2.42,color,3);
    }
    if(!dim){
      for(let i=0;i<5;i++)scene.box(x+(i-2)*.219,.83,platform+1.36,.154,.097,.046,i<hold*5?glow(mint):iron);
    }
  }

  function landingObjects(scene,view,transform,dim) {
    const x0=laneX(view.lane??1),shift=clamp(x0,-1.74,1.74);
    // Every candidate is part of a fixture: a rock seam, an old siding,
    // a hanging hook, the crystal seam, and the cable winding station.
    const definitions={
      pickaxe:{x:3.09,y:.72,z:3.07,size:1.19,ry:Math.PI-.13,rz:-.42},
      cart:{x:2.25,y:.17,z:5.02,size:1.13,ry:Math.PI+.10},
      lantern:{x:.25,y:1.81,z:6.35,size:.91,ry:Math.PI},
      crystal:{x:-2.10,y:.67,z:4.73,size:1.13,ry:Math.PI+.17},
      rope:{x:-3.39,y:.80,z:2.74,size:.87,ry:Math.PI-.13,rz:.10},
    };
    const dimTone=color=>pigment(color,dim);
    scene.box(shift,-.144,4.31,8.9,.29,5.44,dimTone('#554357'));
    for(const side of [-1,1])for(let j=0;j<4;j++)scene.box(shift+side*(3.9-j*.97),.018,6.77,.91,.07,.24,dimTone('#8b6568'));
    outcropping(scene,3.31,.02,3.39,1.29,dimTone('#584866'),.21);
    outcropping(scene,-2.27,.17,5.04,1.14,dimTone('#504066'),-.14);
    for(const dx of [-.68,.68])scene.box(2.23+dx,.083,5.07,.103,.13,2.32,dimTone(iron));
    for(let j=0;j<3;j++)scene.box(2.23,.065,4.36+j*.74,1.78,.07,.21,dimTone('#80594e'));
    scene.box(.25,2.97,6.78,1.36,.20,.28,dimTone('#77505a'),0,.17);
    scene.box(.25,2.77,6.36,.085,.54,.085,dimTone('#715761'));
    tube(scene,[.25,2.58,6.39],[.25,2.51,6.34],.079,.071,dimTone(iron),7);
    for(const side of [-1,1])tube(scene,[-3.39+side*.46,.04,2.99],[-3.39+side*.46,1.51,2.99],.118,.091,dimTone('#875d5c'),6);
    tube(scene,[-3.90,1.08,2.89],[-2.88,1.08,2.89],.161,.164,dimTone('#544154'),8);
    if(!dim)lamp(scene,-3.38,2.17,2.92,.51,amber,false);
    for(const [id,pose] of Object.entries(definitions)){
      const sceneLook=transform?window.HellDemoTransform3D.propLook(transform,id):{reveal:1};
      if(window.HellDemoTransform3D.showProp(transform,id))window.HellDemoModels3D.prop(scene,id,{...pose,...sceneLook});
    }
    return definitions;
  }

  function cartMood(view,i,slot,form,event){
    if(view.result)return view.result;
    if(view.hit>0)return 'hurt';
    if(view.flash>0)return 'cheer';
    if(view.reset>0)return 'lose';
    if(view.shieldGuard?.pulse>0)return form==='shield'?'action':'win';
    if(event){
      if(event.combo||event.type==='land')return 'cheer';
      if(event.type==='dodge'||event.player===i)return 'win';
    }
    if(view.combat?.[i]||slot.action||view.attack?.[i]||slot.boarding&&!slot.boarded||
        view.jumpTarget||view.laneHop>0||view.brake?.hold>0)return 'action';
    if(view.enemyWindup||view.jumpCue?.ready)return 'shock';
    return 'idle';
  }

  function poseActors(view,cart,lowMotion) {
    const time=view.elapsed??0,actions=view.attack??[];
    const slots=view.actors??[{x:-.55,z:.13,boarded:true},{x:.55,z:.13,boarded:true}];
    const event=view.events?.findLast(e=>time-e.at<.46&&(e.combo||e.type==='dodge'||e.type==='intercept'||
      e.type==='break'||e.type==='rockBreak'||e.type==='land'&&e.kind==='pit'));
    return slots.map((slot,i)=>{
      const seat=slot.boarded, x=-(slot.x??(i===0?-.55:.55)),z=-(slot.z??.13);
      const climbing=smooth(clamp(slot.boarding??0));
      const combat=view.combat?.[i];
      const reach=combat?clamp(combat.age/Math.max(.10,combat.duration)):0;
      const form=combat?.form??view.formIds?.[i]??templates[i].id;
      const [sweep,lift,drive,twist]=gestures[form];
      const stroke=(combat?.phase==='windup'?-.60:combat?wave(reach):actions[i]??0)*(lowMotion?.52:1);
      const counter=form==='shield'?(view.shieldGuard?.pulse??0):0;
      return {
        x:seat?cart.x+x*1.52+sweep*stroke:x,y:seat?cart.y+.72-lift*stroke:.191+climbing*.54+(slot.hop??0)*.15,
        z:seat?cart.z+z+drive*stroke:z,size:seat?1.68:lerp(1.73,1.68,climbing),
        player:i,time,boarded:seat,action:slot.action||actions[i]||0,moving:slot.moving,
        rx:seat?stroke*(form==='barrel'?1.85:form==='hammer'?1.35:form==='bucket'?.75:.12+drive)+counter*.17:0,
        ry:seat?stroke*twist:0,
        rz:seat?cart.roll+stroke*sweep:0,
        mood:cartMood(view,i,slot,form,event)
      };
    });
  }

  function boardingGuides(scene,poses,cart,time,lowMotion,labels) {
    for(const pose of poses){
      if(pose.boarded)continue;
      const side=pose.player===0?1:-1,x=cart.x+side*1.22,z=-.13;
      const tint=roleColors[pose.player],pulse=lowMotion?1:.8+.2*Math.sin(time*4+pose.player);
      scene.ring(x,.189,z,.31,.022,glow(tint,.53*pulse),'xz',16);
      scene.ring(x,.191,z,.229,.012,glow(tint,.51),'xz',12);
      scene.overlay(ctx=>gapBillboard(ctx,scene,[pose.x,pose.y+pose.size+.27,pose.z],true,labels[pose.player],tint));
      const dx=x-pose.x,dz=z-pose.z,dist=Math.hypot(dx,dz);
      if(dist<.40)continue;
      const yaw=Math.atan2(dx,dz);
      for(let i=1;i<=3;i++){
        const share=.24+i*.17;
        scene.ink.group({x:pose.x+dx*share,y:.189,z:pose.z+dz*share,ry:yaw},()=>{
          scene.ink.line([[-.119,0,-.101],[0,0,.092],[.119,0,-.101]],.021,glow(tint,.39+pulse*.31),4);
        });
      }
    }
  }

  function cameraFor(view,cart,transform,lowMotion) {
    const phaseTime=view.phaseTime??0,ended=view.phase==='won'||view.phase==='lost';
    const park=ended||transform||view.freeMovement?1:view.result?smooth(clamp(phaseTime/.96)):0;
    const bounce=lowMotion?0:.090*Math.sin((view.distance??0)*5.7)*(view.speed??0)*.09;
    const load=view.phase==='boarding'?smooth(clamp(phaseTime/.42)):1;
    const boarding=view.phase==='boarding'?1:!lowMotion&&view.phase==='rails'?1-smooth(clamp(phaseTime/.62)):0;
    const rush=lowMotion?0:clamp((view.speed??0)/(view.maxSpeed??10.5))*(1-park);
    // The raised parked camera must stay inside the gallery arches on the outer lanes.
    const pose=[
      lerp(cart.x,clamp(cart.x*.90-1.98,-2.5,2.5),park),
      lerp(3.76,5.12,park)+cart.y*.28+bounce,
      lerp(lerp(-5.42,-5.15,load)-.35*boarding,-8.05,park)
    ];
    const target=[lerp(cart.x,cart.x*.79,park),1.18-.24*boarding,lerp(4.43,2.32,park)];
    return {eye:pose,target,fov:lerp(47.4+rush*2.4,49.6,park)};
  }

  function bladeSweep(scene,center,radius,pace,power,target=false) {
    const [x,y,z]=center,points=[],faces=[],edge=[];
    const start=-2.3+pace*2.06,end=start+1.88;
    for(let i=0;i<9;i++){
      const t=i/8,a=lerp(start,end,t);
      const outer=radius*(.70+t*.32),inner=outer-radius*(.039+.29*t)*power;
      const x0=target?-.32:0;
      points.push([x+x0+Math.cos(a)*outer,y+Math.sin(a)*outer*.58,z+t*.49]);
      points.push([x+x0+Math.cos(a)*inner,y+Math.sin(a)*inner*.58,z+t*.49]);
      if(i>=3)edge.push(points.at(-2));
      if(i)faces.push([i*2-2,i*2-1,i*2+1,i*2]);
    }
    scene.ink.mesh(points,faces,glow(target?gold:amber,.40+.55*power));
    scene.ink.line(edge,.027*power,glow(cream,.91),5);
  }

  function meleeEffect(scene,pose,combat,attack,hazards,view,lowMotion) {
    const form=combat?.form??view.formIds?.[0]??'sword';
    const origin=[pose.x,pose.y+.52,pose.z+.28], edge=[pose.x+.52,pose.y+.46,pose.z+.67];
    if(!combat){
      if(attack>.10)objectStrike(scene,form,origin,edge,1-attack,attack,lowMotion);
      return;
    }
    const swing=clamp(combat.age/Math.max(.12,combat.duration)),power=1-swing*.91;
    if(combat.phase==='windup'){
      const tip=[pose.x+.32,pose.y+.63,pose.z+.29];
      if(form==='pickaxe')objectStrike(scene,form,axis(origin,scene.up,.38),tip,swing,.45,lowMotion);
      else spark(scene,...tip,.10+swing*.13,form==='bucket'?water:gold);
      return;
    }
    const width=lowMotion?.74:.90;
    if(form==='sword')bladeSweep(scene,edge,width,swing,power);
    else objectStrike(scene,form,origin,edge,swing,power,lowMotion);
    const enemy=hazards.find(item=>item.id===combat.targetId);
    const distance=Number(enemy?.ahead??combat.ahead);
    if(!combat.connected||!Number.isFinite(distance)||distance<-.70||distance>(view.meleeRange??7.0)+3.0)return;
    const shared=[laneX(enemy?.lane??combat.targetLane??view.lane),.91,distance];
    if(form!=='sword')objectStrike(scene,form,origin,shared,swing,power,lowMotion);
    else bladeSweep(scene,shared,1.04,swing,power,true);
    for(let i=0;i<(lowMotion?3:7);i++){
      const a=i*Math.PI*.88, r=.29+swing*.81;
      spark(scene,shared[0]+Math.cos(a)*r,shared[1]+Math.sin(a)*r*.60,shared[2]-.05+(i%3)*.18,.18*power,gold);
    }
  }

  function rangedEffect(scene,pose,combat,attack,form,lowMotion,distance) {
    const source=[pose.x-.12,pose.y+.47,pose.z+.40];
    if(!combat){
      if(attack>.11)objectStrike(scene,form,source,axis(source,scene.f,.47),1-attack,attack,lowMotion);
      return;
    }
    const flight=clamp(combat.travel??0), z=Number(combat.ahead),
      lane=laneX(combat.lane??combat.targetLane??combat.fromLane??1);
    if(combat.phase==='beam'){
      const reach=combat.toAt-combat.fromAt, end=[laneX(combat.fromLane),1.28,reach];
      searchlight(scene,source,end,flight,reach*.29,lowMotion);
      return;
    }
    if(!Number.isFinite(z)||z<-1||z>44)return;
    const linger=clamp((combat.impactAge??0)/.24);
    if(combat.chain){
      prismTrace(scene,[source,...combat.chain.map(point=>[laneX(point.lane),1.02,point.at-distance])],1-linger);
    }
    const height=lerp(pose.y+.49,1.02,smooth(flight))+.24*wave(flight);
    if(combat.phase==='flight'){
      const x=lerp(pose.x,lane,smooth(clamp(flight*3.2)));
      const origin=[x,height,z];
      if(combat.form==='torch'){
        flameBurst(scene,origin,unit(difference([laneX(combat.targetLane),1.02,combat.toAt-combat.at+z],[pose.x,pose.y+.49,pose.z]),[0,0,1]),
          .22+flight*.16,flight,lowMotion);
        return;
      }
      if(combat.form!=='wand'){
        objectStrike(scene,combat.form,source,origin,flight,1-flight*.55,lowMotion);
        return;
      }
      const length=.28+flight*1.65, tail=[x-.04,height-.08,z-length];
      tube(scene,tail,origin,.016,.146,glow(mint,.75),7);
      tube(scene,[x,height,z-.44],origin,.055,.087,glow(cream),6);
      scene.ball(x,height,z,.151,.157,.207,glow(mint,.94),1);
      scene.ball(x,height,z+.058,.081,.084,.13,glow(cream),0);
      scene.ring(x,height,z-.057,.21,.017,glow(lilac,.75),'xy',12);
      for(let n=1;n<=(lowMotion?2:6);n++){
        const t=n*.149, side=n%2?-1:1;
        spark(scene,x+side*t*.20,height+Math.sin(n+flight*9)*t*.16,z-length*t,.110*(1-t),n%2?lilac:mint);
      }
      if(flight<.27)scene.ring(pose.x-.12,pose.y+.47,pose.z+.40,.157+flight*.32,.017,glow(mint),'xy',12);
      return;
    }
    if(combat.phase!=='impact'||linger>=.999)return;
    if(combat.form!=='wand'){
      crossfireBurst(scene,[lane,height,z],.42,linger,combat.form==='torch'?'flame':combat.form==='bucket'?'water':combat.form,lowMotion);
      return;
    }
    const radius=.27+linger*.87;
    scene.ring(lane,height,z,radius,.041*(1-linger),glow(mint),'xy',16);
    scene.ring(lane,height-.18,z,radius*.64,.023*(1-linger),glow(cream),'xz',13);
    for(let n=0;n<(lowMotion?4:10);n++){
      const angle=n*2.4,r=.13+linger*1.09;
      spark(scene,lane+Math.cos(angle)*r,height+Math.sin(angle)*r,z+(n%3)*.20,.216*(1-linger),n%2?lilac:mint);
    }
  }

  function speedEffects(scene,cart,view,lowMotion) {
    const velocity=view.speed??0,speed=clamp(velocity/Math.max(1,view.maxSpeed??11));
    const earned=view.phase!=='braking'&&!view.result&&view.throttle>=0?(view.boost??0):0;
    const boost=clamp(Math.max(view.drive??0,view.throttle??0,(view.acceleration??0)/4,earned*.67));
    if(lowMotion||speed<.35||view.result)return;
    const distance=view.distance??0;
    const streak=clamp(speed*.58+boost*.42),count=Math.ceil(4+streak*12);
    for(let i=0;i<count;i++){
      const side=i%2?1:-1, z=phase(i*3.71-distance*1.8,32)-5;
      const x=side*(3.29+(i%5)*.37);
      const size=.22+streak*speed*(2.04+i%3*.44), y=.25+(i%4)*.64;
      const exit=clamp((z+5)/3)*clamp((27-z)/5);
      if(exit>0)scene.line([x,y,z],[x+side*.045,y+.034,z-size],.007+streak*.012,
        glow(earned>.1?gold:side===1?cream:lilac,(.16+streak*.55)*exit));
    }
    if(boost<.13)return;
    for(const side of [-1,1]){
      const x=cart.x+side*.77,y=cart.y+.40;
      tube(scene,[x,y,-1.28],[x+side*.22,y-.11,-1.78-boost*1.33],.085*boost,.003,glow(amber,.63),7);
      tube(scene,[x,y,-1.37],[x+side*.125,y-.045,-1.78-boost*.72],.047*boost,.001,glow(cream,.80),6);
    }
  }

  function wheelWake(scene,cart,view,lowMotion) {
    const velocity=view.speed??0;
    if(velocity<.55||view.phase==='boarding')return;
    const time=view.elapsed??0,distance=view.distance??0, landing=clamp(view.landing??0);
    const speed=clamp(velocity/(view.maxSpeed??10.5));
    const brake=clamp(Math.max(view.braking??0,-(view.throttle??0),-(view.acceleration??0)/4.5));
    const grind=clamp(Math.max(Math.abs(view.turn??0)*.85,brake,landing));
    const contact=cart.y<.28||landing>.11;
    for(const side of [-1,1]){
      const x=cart.x+side*.89;
      if(contact&&brake>.09){
        const length=.31+brake*1.75;
        for(const rail of [-1,1])scene.line([ [x+rail*.052,.188,-1.08], [x+rail*.052+side*brake*.061,.191,-1.08-length] ],
          .019+brake*.016,glow('#f9a37d',.38+brake*.41));
      }
      for(const axle of [-1,1]){
        const z=axle*.943;
        if(!contact)continue;
        const stride=lowMotion?2:Math.ceil(2+speed*3+brake*2);
        for(let i=0;i<stride;i++){
          const t=phase(distance*.56+axle*.11+side*.15+i/stride,1);
          const spread=.06+t*(.15+grind*.65);
          const xx=x+side*spread,zz=z-t*(.56+speed*1.34+grind*.67);
          const y=.170+t*(.29+grind*.37);
          const hot=glow(i%3?gold:amber,.42+(1-t)*.56);
          if(lowMotion)spark(scene,xx,y,zz,(.04+speed*.074)*(1-t),gold);
          else tube(scene,[xx+side*.14,y+.09,zz-(.18+speed*.28+grind*.47)*(1-t)],[xx,y,zz],
            0,(.018+speed*.014+grind*.021)*(1-t),hot,4);
        }
        if(landing>.04){
          const radius=.24+(1-landing)*.62;
          scene.ring(x,.202,z,radius,.026*landing,glow(gold,.78),'xz',13);
          for(let i=0;i<(lowMotion?2:5);i++){
            const angle=i*2.2+time*3.1;
            const xx=x+Math.cos(angle)*radius,zz=z+Math.sin(angle)*radius;
            spark(scene,xx,.21+.34*(1-landing),zz,.144*landing,i%2?gold:cream);
          }
        }
      }
    }
  }

  function outcomeFX(scene,cart,view,lowMotion) {
    const time=view.phaseTime??0;
    if(view.phase!=='resolving')return;
    if(view.result==='lose'){
      const remain=1-clamp(time/1.42);
      if(remain<=0)return;
      for(let i=0;i<(lowMotion?4:12);i++){
        const a=i*Math.PI*.56, r=(1-remain)*2.25+.36;
        spark(scene,cart.x+Math.cos(a)*r,cart.y+.52+r*.39+Math.sin(i*.33)*.39,Math.sin(a)*r,.145*remain,amber);
      }
    }else if(time<1.02)scene.ring(cart.x,cart.y+.225,0,.52+time*1.91,.027,glow(mint,.67*(1-clamp(time))),'xz',24);
  }

  function edgeFeedback(ctx,hit,dodge) {
    if(hit<=.025&&dodge<=.025)return;
    const {left,right,top,bottom}=window.Hell3D.playfieldBounds(ctx);
    const x=(left+right)*.5,y=(top+bottom)*.5,w=right-left,h=bottom-top;
    const impact=hit>.025,r=impact?'231 47 31':'83 216 188';
    ctx.save();
    ctx.translate(x,y);
    ctx.scale(w*.5,h*.5);
    const vignette=ctx.createRadialGradient(0,0,.60,0,0,1.25);
    vignette.addColorStop(0,`rgb(${r} / 0)`);
    vignette.addColorStop(1,`rgb(${r} / ${impact?.69*hit:.36*dodge})`);
    ctx.fillStyle=vignette;
    ctx.fillRect(-1,-1,2,2);
    ctx.restore();
  }

  function guidePositions(scene,poses,{left,right,top,bottom}){
    return poses.map((pose,i)=>{
      const flank=axis([pose.x,pose.y+pose.size*.46,pose.z],scene.r,(i?1:-1)*pose.size*.44);
      const {x,y}=scene.project(flank);
      return [(x-left)/(right-left),(y-top)/(bottom-top)];
    });
  }

  function draw(ctx,view,transform,upgrade,cartLesson) {
    const lowMotion=Boolean(view.reducedMotion??transform?.reducedMotion??(window.HellDisplay?.lowMotion??window.matchMedia?.('(prefers-reduced-motion: reduce)').matches));
    const time=view.elapsed??0,distance=view.distance??0,dim=Boolean(transform);
    const result=view.result, ended=view.phase==='lost'||view.phase==='won';
    const crash=result==='lose'?clamp((view.phaseTime??0)/1.0):0;
    const speed=clamp((view.speed??0)/(view.maxSpeed??10.5)),switchLift=clamp(view.laneHop??0);
    const normal=!(result||ended)&&view.speed>.45;
    const chatter=normal&&!lowMotion?Math.sin(distance*17.8)*(.016+speed*.052)+Math.sin(distance*7.43)*speed*.021:0;
    const settled=clamp(view.landing??0),stiffness=lowMotion?.54:1;
    const jump=(view.jump??0)*1.47+switchLift*.47*stiffness;
    const tilt=(view.turn??0)*(.091+.117*switchLift)*stiffness;
    const braking=clamp(Math.max((view.brake?.hold??0)/(view.brake?.required||.65),view.braking??0));
    const hit=ended||dim?0:clamp(view.hit??0),recoil=lowMotion?0:hit**3;
    const evasion=normal&&!transform&&view.events?.findLast(event=>event.type==='dodge');
    const dodge=evasion?clamp(1-(time-evasion.at)/.46):0;
    const rebound=recoil*Math.sin((1-hit)*Math.PI*2);
    const trackPose={x:laneX(view.lane??1),y:Math.max(-.025,jump+chatter-.077*settled*stiffness)};
    const cart={...trackPose,y:trackPose.y+.21*recoil,z:-.29*recoil,pitch:.20*recoil-.36*rebound,
      roll:clamp(tilt+crash*.125+.19*recoil-.25*rebound,-.32,.32),yaw:(view.turn??0)*.13,
      wheelAngle:distance/.313,braking,reveal:dim?.57:1,hit,lowMotion,skin:true};
    const {canvas,scene}=window.Hell3D.stage();
    const camera=cameraFor(view,trackPose,transform,lowMotion);
    camera.eye[1]+=.15*recoil;camera.eye[2]-=.19*recoil;camera.target[1]-=.20*recoil;
    scene.begin('rail-side',camera,time);
    lightGallery(scene,cart,distance,dim);
    const hazards=(view.hazards??[]).filter(item=>item.ahead>-10&&item.ahead<cameraFar);
    const pits=hazards.filter(item=>item.type==='pit'&&item.lanes?.length);
    gallery(scene,distance,dim,lowMotion?0:time);
    track(scene,view,pits,dim);
    railSwitch(scene,view,pits,dim);
    brakes(scene,view,dim);
    if(!result&&!transform)signals(scene,hazards,view.targetLane??1,view,lowMotion,dim);
    for(const item of hazards)danger(scene,item,view,lowMotion,dim);
    drawCart(scene,cart);
    if(!transform&&!view.result){
      const raised=view.parts?.[0]?.mutation==='shield'&&view.shieldGuard?.ready;
      guardDome(scene,[cart.x,cart.y+1.08,cart.z+.56],Math.max(raised?.48:0,view.shieldGuard?.pulse??0),lowMotion);
      mutationFX(scene,cart,view,hazards,lowMotion);
      freezeAura(scene,[cart.x,.12,cart.z+.4],2.1,view.timeFreeze,time,lowMotion);
    }
    if(!view.result&&!transform)drawJumpCues(scene,view);
    if(!transform){
      speedEffects(scene,cart,view,lowMotion);
      wheelWake(scene,cart,view,lowMotion);
    }
    let anchors;
    if(view.freeMovement||ended||result||transform||upgrade)anchors=landingObjects(scene,view,transform,dim);
    const forms=transform?.forms??view.forms??templates;
    const poses=poseActors(view,cart,lowMotion);
    const spell=window.HellDemoTransform3D;
    if(view.phase==='boarding')boardingGuides(scene,poses,cart,time,lowMotion,view.boardingCues);
    for(const [i,pose] of poses.entries()){
      if(upgrade)window.HellDemoUpgrade3D.drawHero(scene,upgrade,pose);
      else if(spell.showPlayer(transform,i))window.HellDemoModels3D.hero(scene,forms[i],pose);
    }
    if(!transform&&!upgrade){
      const swing=view.combat?.[0];
      if(swing?.phase==='jump')jumpSwing(scene,cart,swing,view,lowMotion);
      else meleeEffect(scene,poses[0],swing,view.attack?.[0]??0,hazards,view,lowMotion);
      rangedEffect(scene,poses[1],view.combat?.[1],view.attack?.[1]??0,view.formIds?.[1]??'wand',lowMotion,distance);
      const cue=view.comboCue;
      if(cue){
        const event=view.events.findLast(e=>e.combo===cue.kind);
        const target=event&&hazards.find(h=>h.id===event.id);
        const pace=1-clamp((cue.until-time)/1.35);
        if(target&&pace<.52)crossfireBurst(scene,[laneX(target.lane),1.24,target.ahead],.72,pace/.52,cue.kind,lowMotion);
      }
    }
    if(!upgrade)outcomeFX(scene,cart,view,lowMotion);
    if(transform)spell.draw(scene,transform,{actors:poses,anchors,witch:{x:-.18,y:1.29,z:6.85,size:2.86}});
    scene.end();
    window.Hell3D.present(ctx,canvas);
    if(!transform&&!upgrade&&view.parts?.[1]?.mutation==='lantern'){
      const lane=laneX(view.lane??1), beam=[[cart.x,cart.y+.8,cart.z,150],[lane,.9,9,90],[lane,.9,17,70]];
      darkVeil(ctx,beam.map(([x,y,z,r])=>({...scene.project(x,y,z),r})).filter(p=>p.visible),.5);
    }
    edgeFeedback(ctx,hit,dodge);
    if(!transform&&!upgrade&&!view.result)timeFreezeOverlay(ctx,view.timeFreeze,time,lowMotion);
    if((cartLesson||view.phase==='braking')&&!view.result&&!transform&&!upgrade)return guidePositions(scene,poses,window.Hell3D.playfieldBounds(ctx));
  }

  window.HellRunawayCart3D=Object.freeze({draw,drawCart,drawAsset,drawSpectralSkeleton,gapBillboard,threatPose,threatMarks,guidePositions,
    freezeAura,steamBurst,shockRing,ropeSnare,heatGlow,timeFreezeOverlay,darkVeil});
})();
