(() => {
  'use strict';

  const step=3.36, cameraFar=76;
  const bone='#dddaf4', cream='#ffe9c8', gold='#ffd18a', amber='#ff9b69', mint='#81f4df', lilac='#c993fa';
  const alloy='#bd927a', iron='#625c74', deep='#261b35';
  const damageTint='#ff9c99';
  const railAsset='runaway_rail', brokenAsset='runaway_broken_rail', wheelAsset='runaway_wheel';
  const roleColors=[gold,mint];
  const names={monster:'runaway_monster',ward:'runaway_ward',skeleton:'runaway_skeleton'};
  const templates=[{id:'sword'},{id:'wand'}];
  const clamp=(n,min=0,max=1)=>Math.max(min,Math.min(max,n));
  const lerp=(a,b,t)=>a+(b-a)*t;
  const blend=(a,b,t)=>a.map((value,i)=>lerp(value,b[i],t));
  const smooth=t=>t*t*(3-2*t);
  const wave=t=>Math.sin(t*Math.PI);
  const phase=(n,len)=>((n%len)+len)%len;
  const laneX=lane=>(1-lane)*2.98;
  const glow=(color,emissive=.89)=>({color,emissive});
  const rockColors=['#494361','#50466c','#433752','#5b4970','#6c5474'];
  const dimmed=new Map();

  function pigment(color,dim) {
    if(!dim)return color;
    if(!dimmed.has(color)){
      const source=color.replace('#','');
      dimmed.set(color,'#'+[0,2,4].map((start,i)=>{
        const value=parseInt(source.slice(start,start+2),16);
        return Math.round(value*.55+[11,6,24][i]).toString(16).padStart(2,'0');
      }).join(''));
    }
    return dimmed.get(color);
  }

  function drawAsset(scene,id,{x=0,y=0,z=0,scale=1,rx=0,ry=0,rz=0,reveal=1,paint}={}) {
    const mesh=window.HellRunawayCartMeshes?.[id];
    if(!mesh)return false;
    const [sx,sy,sz]=Array.isArray(scale)?scale:[scale,scale,scale];
    if(!paint&&reveal<1)paint={shade:.40+reveal*.60,tint:[.024,.013,.065],emissive:.06};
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

  function screenPoint(ctx,x,y) {
    const {left,right,top,bottom}=window.Hell3D.playfieldBounds(ctx);
    return {x:lerp(left,right,x),y:lerp(top,bottom,y)};
  }

  function unproject(ctx,scene,x,y,depth) {
    const point=screenPoint(ctx,x,y), focal=scene.viewHeight*.5*scene.lens;
    const u=(point.x-scene.viewWidth*.5)*depth/focal;
    const v=(scene.viewHeight*.5-point.y)*depth/focal;
    return scene.eye.map((coordinate,i)=>coordinate+scene.f[i]*depth+scene.r[i]*u+scene.up[i]*v);
  }

  const axis=(point,direction,length)=>point.map((coordinate,i)=>coordinate+direction[i]*length);
  const difference=(a,b)=>a.map((value,i)=>value-b[i]);
  const lengthOf=point=>Math.hypot(...point);
  const unit=(point,fallback)=>{
    const magnitude=lengthOf(point);
    return magnitude>.001?point.map(value=>value/magnitude):fallback;
  };
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const yawOf=direction=>Math.atan2(direction[0],direction[2]);
  const pitchOf=direction=>-Math.atan2(direction[1],Math.hypot(direction[0],direction[2]));
  const crossfireAssets={goblin:'runaway_monster',ghost:'runaway_ward',skeleton:'runaway_skeleton'};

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

  function cockpitAsset(scene,id,center,scale,direction) {
    const asset=window.HellCockpitSpellMeshes?.[id];
    if(!asset)return false;
    const [x,y,z]=center;
    scene.ink.group({x,y,z,ry:yawOf(direction),rx:pitchOf(direction),sx:scale,sy:scale,sz:scale},()=>scene.ink.asset(asset));
    return true;
  }

  function crossfireDepth(target) {
    return clamp(Number.isFinite(target.depth)?target.depth:(target.ahead??9)+.45,1.26,48);
  }

  function tunnelDepth(ctx,scene,x,y,depth,walker=false) {
    // This rail gallery gets longer before it gets wider. Keep an aimed point
    // on the same screen ray when the requested distance would enter a wall.
    // The target and its effects share the same limit at every aspect ratio.
    const ray=difference(unproject(ctx,scene,x,y,1),scene.eye);
    const floor=scene.eye[1]<2.65?scene.eye[1]-.40:(walker?1.02:.32);
    const edges=[[-3.92,3.92],[floor,4.41]];
    let clear=depth;
    for(let i=0;i<2;i++){
      if(Math.abs(ray[i])<.001)continue;
      const boundary=edges[i][ray[i]>0?1:0];
      clear=Math.min(clear,(boundary-scene.eye[i])/ray[i]);
    }
    return clamp(clear,.36,depth);
  }

  function spectralMuzzle(scene,center,radius,charge,time,lowMotion) {
    const light=.47+charge*.48, tint='#c090ff';
    screenRing(scene,center,radius,radius,.026*radius,glow(tint,light),-time*2,16);
    screenRing(scene,axis(center,scene.f,-.04),radius*.68,radius*.68,.027*radius,glow('#f8c6ff',light),time*2,12);
    for(let i=0;i<3;i++){
      const angle=i*Math.PI*2/3+(lowMotion?.65:-time*1.65);
      const [x,y,z]=cameraShape(scene,center,Math.cos(angle)*radius*.91,Math.sin(angle)*radius*.91);
      spark(scene,x,y,z,radius*(.34+charge*.17),tint);
    }
    const core=radius*(.13+charge*.19);
    scene.ball(...center,core,core,core,glow('#f0c1ff',light),0);
  }

  function projectile(scene,center,direction,radius,hostile,lowMotion,clock) {
    const main=hostile?'#b076ff':'#63f5e1', bright=hostile?'#f8c6ff':'#eaffef';
    const front=axis(center,direction,radius*.66);
    const tail=axis(center,direction,-radius*(lowMotion?3.2:5.2));
    const id=hostile?'spectral_bolt':'wand_bolt';
    tube(scene,tail,front,.008,radius*.66,glow(main,.72),7);
    tube(scene,axis(center,direction,-radius*1.45),front,radius*.14,radius*.37,glow(bright,1),6);
    if(!cockpitAsset(scene,id,center,radius*2.65,direction)){
      tube(scene,axis(center,direction,-radius*.81),center,radius*.31,radius,glow(main,1),6);
      tube(scene,center,front,radius,0,glow(bright,1),6);
    }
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

  function crossfireBurst(scene,center,radius,pace,type,lowMotion) {
    const left=1-clamp(pace);
    if(left<.015)return;
    const hostile=['damage','danger','miss','nearMiss','near-miss'].includes(type);
    const tint=hostile?'#c890ff':type==='flame'?'#ff8848':type==='strike'?gold:mint;
    const expansion=radius*(.54+pace*2.48);
    screenRing(scene,center,expansion,expansion,.031*radius*left,glow(tint,.92),pace*.80,16);
    screenRing(scene,axis(center,scene.f,-radius*.13),expansion*.63,expansion*.63,.018*radius*left,glow(cream,.86),.28,12);
    for(let i=0;i<(lowMotion?4:8);i++){
      const angle=i*Math.PI*.78+pace*.23;
      const q=cameraShape(scene,axis(center,scene.f,radius*.31*pace*(i%2)),Math.cos(angle)*expansion,Math.sin(angle)*expansion);
      spark(scene,...q,radius*(.27+i%3*.063)*left,i%2?tint:cream);
    }
  }

  function drawCrossfireTarget(ctx,scene,target,time,lowMotion,bursts) {
    const {x,y,type}=target;
    const {weak=target}=target;
    const grounded=type==='goblin'||type==='skeleton';
    const depth=tunnelDepth(ctx,scene,x,y,crossfireDepth(target),grounded);
    const center=unproject(ctx,scene,x,y,depth);
    const vertical=unproject(ctx,scene,x,y+(target.radiusY??.054),depth);
    const halfHeight=lengthOf(difference(center,vertical));
    if(target.cart&&target.crash>.03){
      const scale=clamp(halfHeight,.36,1.1);
      crashDebris(scene,center[0],center[2]-.30,target.crash,lowMotion,false,{cart:true,y:Math.max(.16,center[1]-1),scale});
      if(target.status==='hit')return;
    }
    if(target.status==='hit'||target.status==='miss'||target.status==='defeated'||target.status==='intercepted'){
      if(bursts.some(burst=>burst.targetId===target.id||Math.hypot(burst.x-weak.x,burst.y-weak.y)<.034))return;
      const pace=clamp(target.impactProgress??(target.fade===undefined?(target.impactAge??0)/.38:1-target.fade));
      const result=target.status==='intercepted'||target.role===1&&type!=='bolt'?'intercept':type==='bolt'?'damage':'strike';
      const point=unproject(ctx,scene,weak.x,weak.y,tunnelDepth(ctx,scene,weak.x,weak.y,depth));
      crossfireBurst(scene,point,Math.max(.15,halfHeight),pace,result,lowMotion);
      return;
    }
    if(target.status==='passed'||target.status==='gone')return;
    if(type==='bolt'){
      if(target.launched===false){
        spectralMuzzle(scene,center,clamp(halfHeight*.72,.15,.54),target.chargeProgress,time,lowMotion);
        return;
      }
      const prior=unproject(ctx,scene,lerp(target.baseX??x,x,.87),lerp(target.baseY??y,y,.87),depth+.52);
      const direction=unit(difference(center,prior),scene.f.map(n=>-n));
      projectile(scene,center,direction,clamp(halfHeight*.72,.10,.52),true,lowMotion,time);
      return;
    }
    const id=crossfireAssets[type];
    if(!id)return;
    const progress=clamp(target.progress??0);
    const ghost=type==='ghost', scale=clamp(halfHeight*lerp(.98,1.25,progress),.28,2.42);
    const turn=yawOf(difference(scene.eye,center));
    const beat=lowMotion?0:Math.sin(time*(ghost?4.6:9.2)+progress*2.4);
    const [cx,cy,cz]=center;
    const tint=roleColors[target.role],bodyCenter=ghost?1.05:1.02;
    if(target.cart&&!target.blocked){
      const cartScale=clamp(scale*.67,.28,1.25);
      enemyCart(scene,{x:cx,y:clamp(cy-scale*bodyCenter-cartScale*.95,.16,.50),z:cz,yaw:turn,
        scale:cartScale,rolled:target.rolled,tint});
    }
    scene.ink.group({x:cx,y:cy,z:cz,ry:turn+beat*(ghost?.10:.047),rx:ghost?.09:-progress*.15,rz:beat*(ghost?.077:.049),sx:scale,sy:scale,sz:scale},()=>{
      const paint={emissive:.29,tint:target.role===0?[.09,.043,.014]:[.025,.085,.079]};
      if(!drawAsset(scene,id,{y:-bodyCenter,paint}))scene.ink.group({y:-bodyCenter},()=>fallbackCreature(scene,id));
    });
    const weakDepth=tunnelDepth(ctx,scene,weak.x,weak.y,Math.max(.93,depth-scale*(target.shielded?.70:.51)));
    const point=unproject(ctx,scene,weak.x,weak.y,weakDepth);
    const arm=unit(difference(scene.eye,point),scene.f.map(n=>-n));
    const ring=clamp(scale*(target.shielded?.52:.218),.16,.80);
    const pulse=lowMotion?1:1+Math.sin(time*6.2)*.08;
    if(target.shielded){
      const [gx,gy,gz]=axis(point,scene.f,ring*.19);
      if(!drawAsset(scene,'runaway_monster_shield',{x:gx,y:gy,z:gz,scale:scale*.91,ry:yawOf(arm),rx:pitchOf(arm)*.55})){
        tube(scene,axis(point,scene.f,ring*.12),point,ring,ring*.82,'#835b99',8);
      }
      screenRing(scene,axis(point,scene.f,-ring*.14),ring*pulse,ring*pulse,.034*scale,glow(mint,.89),0,18);
      if(target.vulnerable!==false)screenRing(scene,axis(point,scene.f,-ring*.16),ring*.65,ring*.70,.017*scale,glow(lilac,.85),0,14);
    }else{
      const ready=target.vulnerable!==false;
      if(!ready||!cockpitAsset(scene,'weak_point',point,ring*1.75,arm)){
        const diamond=[cameraShape(scene,point,0,ring*.64),cameraShape(scene,point,ring*.49,0),
          cameraShape(scene,point,0,-ring*.64),cameraShape(scene,point,-ring*.49,0)];
        scene.ink.mesh(diamond,[[0,1,2,3]],glow(tint,ready?.85:.42));
      }
      screenRing(scene,axis(point,scene.f,-ring*.09),ring*pulse,ring*pulse,.021*scale,glow(tint,ready?.91:.43),0,14);
    }
  }

  function heldGrip(scene,anchor,prior,role) {
    const sleeve=role===0?'#792f57':'#18575c';
    const forearm=prior, elbow=axis(forearm,scene.up,-.13);
    tube(scene,elbow,anchor,.105,.079,sleeve,8);
    tube(scene,blend(forearm,anchor,.60),blend(forearm,anchor,.80),.090,.088,'#c18458',8);
    scene.ball(...anchor,.087,.075,.085,'#563b4b',1);
    for(let joint=0;joint<3;joint++){
      const p=cameraShape(scene,axis(anchor,scene.f,-.040),-.039+joint*.041,.027);
      scene.ball(...p,.024,.030,.032,'#cea27d',0);
    }
    const thumb=cameraShape(scene,axis(anchor,scene.f,-.027),role===0?.074:-.074,.022);
    scene.ball(...thumb,.038,.027,.037,'#a97a65',0);
  }

  const handSizes=new WeakMap();
  function modelInHand(scene,form,grip,direction,time,role,mood) {
    const id=typeof form==='string'?form:form?.id;
    const asset=window.HellDemoMeshes?.[id];
    const base=id==='sword'||id==='wand';
    let size=role===0?.70:.58;
    if(asset){
      if(!handSizes.has(asset)){
        const width=Math.max(...asset.vertices.map(v=>Math.abs(v[0])))*2;
        handSizes.set(asset,.49/Math.max(1,width*.88));
      }
      size=handSizes.get(asset);
    }
    const towardViewer=unit(difference(scene.eye,grip),scene.f.map(n=>-n));
    const side=unit(cross(direction,towardViewer),scene.r);
    const front=unit(cross(side,direction),towardViewer);
    const pivot=axis(grip,direction,size*(base?-.22:.08));
    const [x,y,z]=pivot;
    window.HellDemoModels3D.hero(scene,form,{
      x,y,z,size,player:role,time,mood,anchored:true,billboard:false,shadow:false,
      rx:pitchOf(front),ry:yawOf(front),rz:Math.atan2(side[1],direction[1]),
    });
    return axis(pivot,direction,size*(base?1+.035*(form.level??0):.94));
  }

  function cockpitWeapons(ctx,scene,state,forms,time,lowMotion) {
    const bounds=window.Hell3D.playfieldBounds(ctx);
    // A tall viewport sees farther below the dashboard. Move the arm rig
    // toward the same camera rays to keep its intended on-screen position
    // without letting the cart's physical trim swallow the grips.
    const nearScale=clamp(scene.viewHeight*1.04/(bounds.bottom-bounds.top),.27,1);
    const [cx,cy,cz]=scene.eye.map(value=>value*(1-nearScale));
    const viewModel={x:cx,y:cy,z:cz,sx:nearScale,sy:nearScale,sz:nearScale};
    return [0,1].map(role=>{
      const aim=state.aim?.[role]??{x:role===0?.38:.62,y:.49};
      const recent=role===0?state.strikes?.at(-1):state.shots?.at(-1);
      const elapsed=recent?.age??1;
      const side=role===0?-1:1;
      const winding=role===0&&recent?.phase==='windup';
      const thrust=winding?-.55:clamp(1-elapsed/(role===0?.43:.20));
      const swipe=role===0&&recent&&!winding?wave(clamp((elapsed-.073)/.32))*(lowMotion?.62:1):0;
      const recoil=lowMotion?0:Math.sin(time*3.0+role*1.4)*.004;
      const gripX=clamp((role===0?.166:.834)+(aim.x-.50)*.071-side*thrust*.056,.075,.925);
      const gripY=.885+(aim.y-.50)*.052+recoil+thrust*.026;
      const base=unproject(ctx,scene,gripX,gripY,.73+thrust*.13);
      const wrist=unproject(ctx,scene,clamp(gripX+side*.065),1.01,.64);
      const aimX=clamp(aim.x+(role===0?side*(.24*(1-thrust)-.16*swipe):side*.07),.035,.965);
      const aimY=clamp(aim.y-(role===0?.12:.043)*(1-thrust)+swipe*.11,.055,.79);
      const sight=unproject(ctx,scene,aimX,aimY,1.55);
      const direction=unit(difference(sight,base),scene.up);
      let tip;
      scene.ink.group(viewModel,()=>{
        heldGrip(scene,base,wrist,role);
        tip=modelInHand(scene,forms[role],base,direction,time,role,elapsed<.3?'action':'idle');
      });
      return {base:blend(scene.eye,base,nearScale),tip:blend(scene.eye,tip,nearScale)};
    });
  }

  function toolContact(scene,form,from,to,power){
    if(form==='rope'){
      tube(scene,from,to,.022*power,.034*power,glow('#e6b977'),6);
      scene.ring(...to,.17+.11*power,.025*power,glow(gold),'xy',13);
    }else if(form==='pickaxe'){
      tube(scene,blend(from,to,.75),to,.039*power,.012,glow(cream),5);
      spark(scene,...to,.28*power,gold);
    }else{
      const roll=form==='barrel';
      scene.ring(...to,(roll?.28:.48)+.14*power,.044*power,glow(roll?amber:'#dce9fb'),roll?'xz':'xy',18);
      if(roll)tube(scene,from,to,.042*power,.075*power,glow(amber,.68),6);
    }
  }

  function drawCrossfire(ctx,scene,state,forms,time,lowMotion,showWeapons) {
    const targets=state.targets??[],bursts=state.bursts??[];
    for(const target of targets)drawCrossfireTarget(ctx,scene,target,time,lowMotion,bursts);
    const gear=showWeapons?cockpitWeapons(ctx,scene,state,forms,time,lowMotion):null;
    for(const shot of state.shots??[]){
      const pace=clamp(shot.progress??shot.age/Math.max(.05,shot.duration));
      const struck=targets.find(target=>target.id===shot.targetId);
      const from=shot.from??shot,to=shot.to??shot;
      const x=shot.x??lerp(from.x,to.x,pace),y=shot.y??lerp(from.y,to.y,pace);
      const finish=to.depth??(struck?crossfireDepth(struck)-.38:18.2);
      const depth=tunnelDepth(ctx,scene,x,y,shot.depth??lerp(1.43,Math.max(2,finish),pace));
      const point=unproject(ctx,scene,x,y,depth);
      const start=gear?.[1].tip??unproject(ctx,scene,from.x,from.y,1.13);
      if(pace<.985){
        const direction=unit(difference(point,start),scene.f);
        const perspective=clamp(depth/1.42,.28,1);
        if(shot.form==='torch'){
          const end=unproject(ctx,scene,to.x,to.y,tunnelDepth(ctx,scene,to.x,to.y,finish));
          flameBurst(scene,point,unit(difference(end,start),scene.f),(.14+pace*.15)*perspective,pace,lowMotion);
        }else{
          if(shot.form==='bucket')scene.ball(...point,.17*perspective,.105*perspective,.14*perspective,glow('#82ddf4'),1);
          else projectile(scene,point,direction,(.09+pace*.06)*perspective,false,lowMotion,time);
          if(pace<.32)tube(scene,start,point,.010*perspective,.035*perspective,glow(mint,.72),5);
        }
      }else if(!bursts.some(burst=>burst.targetId===shot.targetId||Math.hypot(burst.x-x,burst.y-y)<.028)){
        const life=clamp(shot.impactProgress??((shot.impactAge??shot.age-shot.duration)/.24));
        crossfireBurst(scene,point,shot.hit?.31:.16,life,shot.hit?'intercept':'nearMiss',lowMotion);
      }
    }
    for(const strike of state.strikes??[]){
      const pace=clamp(strike.progress??strike.age/Math.max(.05,strike.duration));
      const struck=targets.find(target=>target.id===strike.targetId);
      const depth=strike.depth??(struck?crossfireDepth(struck)-.53:3.5);
      const aimDepth=tunnelDepth(ctx,scene,strike.x,strike.y,Math.max(1.45,depth));
      const point=unproject(ctx,scene,strike.x,strike.y,aimDepth);
      const foreground=clamp(aimDepth/1.25,.31,1);
      const width=(.22+pace*.31)*foreground;
      if(strike.hit){
        const t=1-pace;
        if(strike.form&&strike.form!=='sword'){
          const from=gear?.[0].tip??unproject(ctx,scene,.42,.89,1.43);
          toolContact(scene,strike.form,from,point,t);
        }else{
          const from=cameraShape(scene,point,-width,-width*.59);
          const through=cameraShape(scene,point,0,width*.10);
          const to=cameraShape(scene,point,width,width*.75);
          tube(scene,from,through,.018,.060*t,glow(gold),6);
          tube(scene,through,to,.060*t,.006,glow(cream),6);
        }
        if(!bursts.some(burst=>burst.targetId===strike.targetId||Math.hypot(burst.x-strike.x,burst.y-strike.y)<.034)){
          crossfireBurst(scene,point,.35*foreground,pace,'strike',lowMotion);
        }
      }else if(gear&&strike.phase!=='windup'&&pace<.61){
        const edge=gear[0].tip;
        tube(scene,cameraShape(scene,edge,-.18,.07),cameraShape(scene,edge,.18,-.037),.009,.019*(1-pace),glow(gold,.78),5);
      }
    }
    for(const burst of bursts){
      const {x,y,type}=burst;
      const depth=burst.depth??crossfireDepth(burst);
      const aimDepth=tunnelDepth(ctx,scene,x,y,Math.max(.93,depth));
      const point=unproject(ctx,scene,x,y,aimDepth);
      const style=burst.hit&&burst.role===0?'strike':type;
      const radius=(burst.radius??.37)*clamp(aimDepth/1.25,.31,1);
      crossfireBurst(scene,point,radius,burst.progress??(burst.age??0)/Math.max(.05,burst.duration??.32),style,lowMotion);
    }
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

  function cockpitImpact(ctx,scene,hit,lowMotion) {
    const t=lowMotion?0:1-hit;
    for(const side of [-1,1]){
      for(let i=0;i<(lowMotion?2:4);i++){
        const x=.50+side*(.23+i*.048+t*.035),y=.92-i*.024-t*.08;
        const root=unproject(ctx,scene,x,y,1.3);
        const tip=unproject(ctx,scene,x+side*.039,y-.043-i*.009,1.3);
        tube(scene,root,tip,.018*hit,0,glow(i%2?damageTint:cream,.94),4);
      }
    }
  }

  function drawCart(scene,{x=0,y=0,z=0,roll=0,yaw=0,pitch=0,scale=1,wheelAngle=0,braking=0,reveal=1,hit=0,lowMotion=false}={}) {
    scene.ink.group({x,y,z,rx:pitch,ry:yaw,rz:roll,sx:scale,sy:scale,sz:scale},()=>{
      if(!drawAsset(scene,'runaway_cart_body',{reveal})){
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
        if(!drawAsset(scene,wheelAsset,{x:a,y:.316,z:b,rx:side*wheelAngle,ry:side>0?0:Math.PI,reveal})){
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

  function enemyCart(scene,{x,y=.16,z,yaw,scale,rolled,tint,dim=false}) {
    drawCart(scene,{x,y,z,yaw,scale,wheelAngle:rolled/.235,reveal:dim?.43:.74});
    scene.ink.group({x,y,z,ry:yaw,sx:scale,sy:scale,sz:scale},()=>{
      const light=glow(pigment(tint,dim),dim?.34:.97);
      scene.box(0,.66,1.48,1.78,.15,.11,pigment('#473242',dim));
      for(const side of [-1,1]){
        scene.box(side*.68,.66,1.55,.39,.092,.064,light);
        scene.ball(side*.84,1.05,1.31,.18,.15,.10,light,0);
      }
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
    const bronze=pigment('#9b7263',dim);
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
    const metal=pigment(gate===2?'#655271':'#6e4b59',dim),feet=pigment('#443551',dim);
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

  function gallery(scene,distance,dim) {
    const rock=pigment('#322842',dim), shadow=pigment('#201b32',dim), post=pigment('#624652',dim);
    const steel=pigment('#3a304a',dim);
    scene.box(0,-2.62,32,42,.88,115,shadow);
    scene.box(0,7.05,32,42,2.4,115,rock);
    const interval=10.48, start=-phase(distance,interval)-12;
    for(let n=0;n<10;n++){
      const z=start+n*interval,r=Math.floor((distance+z+12)/interval);
      const before=distance+z<96,veil=distance+z>=96&&distance+z<223,crypt=distance+z>=223&&distance+z<309;
      const hue=pigment(crypt?'#626078':veil?'#55446d':rockColors[phase(r,rockColors.length)],dim);
      for(const side of [-1,1]){
        const x=side*(5.39+.12*phase(r*3+side,4)),t=crypt?(side===1?lilac:'#afa4fa'):veil?(side===1?mint:lilac):side===1?amber:mint;
        tube(scene,[x+side*1.67,-1,z],[x+side*.40,3.78,z+.20],1.50,1.75,hue,5);
        tube(scene,[x+side*.40,3.78,z+.20],[x-side*.58,5.48,z+.81],1.75,1.49,hue,5);
        scene.box(x+side*.71,2.25,z+4.0,2.67,5.89,8.91,rock,0,side*.13,side*.12);
        scene.box(x,-.18,z+3.5,1.74,.49,9.94,hue,0,side*.10);
        const scenery=side*(5.2+.07*phase(r*3,5));
        outcropping(scene,scenery,-.12,z+3.2,1.40,hue,side*.24);
        for(let i=0;i<3;i++){
          const height=.60+.18*phase(r+i*3+side,4);
          crystal(scene,side*(4.92+.42*i),.12,z+3.25-i*.32,height*(veil?1.29:1),side<0?'#568c9e':'#a17cce',dim,side*.61);
        }
        const anchor=side*4.95;
        tube(scene,[anchor,-.08,z],[anchor+side*.12,3.80,z],.16,.21,post,6);
        tube(scene,[anchor+side*.12,3.80,z],[side*3.52,5.36,z],.21,.18,post,6);
        scene.box(anchor,1.01,z+.095,.44,.23,.35,steel);
        scene.box(anchor,3.71,z+.098,.42,.19,.34,steel);
        if((r%2===0||!before||n<2)&&n<8)lamp(scene,side*4.16,4.32,z-.13,.85,t,dim);
        if(crypt||veil){
          const x=side*4.56;
          for(let i=0;i<3;i++)scene.ring(x,4.25-i*.22,z-2.5+i*.08,.112,.030,pigment('#8f759a',dim),i%2?'xy':'yz',8);
          if(crypt)for(let i=0;i<4;i++){
            const bx=side*(4.70+i*.14),bz=z+2.49+i*.44;
            tube(scene,[bx,.06,bz],[bx+side*.37,.27,bz+.39],.063,.055,pigment('#c4b4ca',dim),6);
          }
        }
      }
      scene.box(0,5.36,z,7.39,.30,.40,post,0,.078*Math.sin(r));
      for(const side of [-1,1])tube(scene,[side*3.51,5.42,z],[side*3.73,5.50,z+4.35],.096,.085,steel,5);
    }
    for(let i=0;i<4;i++){
      const z=59+i*5.25;
      scene.box(0,3.00,z,10.61,.11,.26,pigment('#4f3757',dim));
    }
    for(const [index,milestone] of [96,223,309].entries()){
      const z=milestone-distance;
      if(z>-8&&z<cameraFar)archway(scene,z,[mint,lilac,amber][index],dim,index+1);
    }
  }

  function pitAt(pits,lane,z,range=window.HellRunawayCart.gapRadius) {
    return pits.find(item=>item.lanes.includes(lane)&&Math.abs(z-item.ahead)<range);
  }

  function sleeper(scene,x,z,hot,dim) {
    scene.box(x,-.016,z,2.32,.13,.40,pigment(hot?'#77564b':'#614450',dim));
    for(const side of [-1,1]){
      scene.box(x+side*.88,.049,z,.16,.06,.17,pigment('#4d465c',dim));
    }
  }

  function trackRail(scene,x,z,length,color,dim) {
    for(const side of [-1,1]){
      scene.box(x+side*.885,.070,z,.095,.16,length,pigment('#50475e',dim));
      scene.box(x+side*.885,.157,z,.145,.056,length,pigment(color,dim));
    }
  }

  function track(scene,view,pits,dim) {
    const {gapRadius}=window.HellRunawayCart;
    const distance=view.distance??0, railZ=-phase(distance,step)-12*step;
    const deckLength=step/2, progress=view.targetLane??1;
    for(let lane=0;lane<3;lane++){
      const x=laneX(lane),selected=lane===progress;
      const material=selected?'#b9a4b3':'#857b99';
      for(let n=0;n<35;n++){
        const z=railZ+n*step;
        if(z<-12||z>cameraFar)continue;
        for(let i=0;i<2;i++){
          const center=z+(i-.5)*deckLength;
          if(!pitAt(pits,lane,center,gapRadius+.19))scene.box(x,-.23,center,2.976,.35,deckLength+.014,
            pigment((Math.floor((center+distance)/deckLength)+lane)%2?'#493b58':'#493855',dim));
        }
        const broken=pitAt(pits,lane,z,gapRadius+step*.45);
        const detailed=z>-7&&z<14;
        if(!broken&&detailed&&!dim&&drawAsset(scene,railAsset,{x,y:0,z})) {
          if(selected)for(const side of [-1,1])scene.box(x+side*.887,.177,z,.042,.012,step-.015,glow('#c2b1df',.28));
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
      scene.box(x,-1.42,z,2.92,.17,gapRadius*2.18,pigment('#17162b',dim));
      for(const side of [-1,1]){
        const end=z+side*gapRadius, yaw=side===-1?0:Math.PI;
        if(!drawAsset(scene,brokenAsset,{x,y:.009,z:end,ry:yaw,reveal:dim?.42:1})){
          for(const rail of [-1,1])tube(scene,[x+rail*.885,.15,end],[x+rail*.912,.06,end-side*.28],.083,.046,pigment('#8d6e8d',dim),5);
        }
        scene.box(x,-.166,end,.83,.12,.19,pigment('#4d354c',dim));
        for(const dx of [-.93,.93])spark(scene,x+dx,.34,end,.15,dim?'#705276':amber);
      }
    }
  }

  function railSwitch(scene,view,pits,dim) {
    if(dim||view.firstPerson>.70||view.speed<2)return;
    const turn=view.turn??0,target=view.targetLane??1;
    const z=1.9-phase(view.distance??0,17.3),other=clamp(target-(Math.sign(turn)||1),0,2);
    if(Math.abs(turn)<.055&&(other===target||z<-1.25))return;
    const start=Math.abs(turn)>.055?Math.round(view.lane??other):other;
    if(start===target||pitAt(pits,start,z+2.31,4.4)||pitAt(pits,target,z+2.31,4.4))return;
    const from=laneX(start),to=laneX(target),color=Math.abs(turn)>.055?glow('#deb3c7',.58):'#8e7d98';
    for(const side of [-1,1]){
      const path=[];
      for(let i=0;i<=7;i++){
        const t=i/7;
        path.push([lerp(from,to,smooth(t))+side*.885,.134,z+t*4.62]);
      }
      scene.ink.line(path,.055,color,5);
    }
    scene.box((from+to)*.50,.092,z+2.31,2.43,.052,.305,'#5c454f',0,Math.PI*.14*Math.sign(from-to));
  }

  function forwardIcon(scene,x,y,z,size,tint,type) {
    const points=type==='blade'?[[0,.80],[.14,.22],[.14,-.35],[.36,-.35],[.36,-.50],[-.36,-.50],[-.36,-.35],[-.14,-.35],[-.14,.22],[0,.80]]
      :type==='wand'?[[-.56,-.61],[.23,.22],[.05,.42],[.35,.70],[.63,.43],[.36,.12],[.23,.22]]
      :[[-.65,-.28],[0,.45],[.65,-.28]];
    scene.ink.line(points.map(([a,b])=>[x+a*size,y+b*size,z]),size*.054,glow(tint,.92),5);
  }

  function chevrons(scene,x,y,z,tint,num=1) {
    for(let i=0;i<num;i++){
      const zz=z+i*.66;
      scene.ink.line([[x-.39,y,zz-.22],[x,y,zz+.12],[x+.39,y,zz-.22]],.051,glow(tint,.72),4);
    }
  }

  function signals(scene,hazards,target,view,lowMotion,dim) {
    if(dim)return;
    const windows=hazards.filter(item=>!['broken','passing','passed','hit'].includes(item.status)&&item.ahead>-.55&&item.ahead<34);
    for(const item of windows){
      const warning=item.warning||item.ahead<29;
      if(!warning)continue;
      const z=Math.max(.70,item.ahead-2.82);
      const danger=item.type==='pit'?gold:item.role===1?mint:item.role===0?gold:amber;
      const opacity=.56+.32*(lowMotion?1:.5+.5*Math.sin((view.elapsed??0)*5+item.ahead*.17));
      const positions=item.lanes??[item.lane];
      for(const lane of positions){
        const x=laneX(lane);
        const targeted=lane===target, tint=item.type==='pit'&&positions.length===3&&targeted?gold:danger;
        const offLane=Number.isInteger(item.role)&&lane!==item.lane;
        const signalOpacity=offLane?opacity*.48:opacity;
        for(const side of [-1,1]){
          const t=x+side*1.15;
          tube(scene,[t,.08,z],[t,.50,z],.057,.069,pigment('#63495c',false),6);
          tube(scene,[t,.49,z],[t,.77,z],.11,.081,glow(tint,signalOpacity),6);
        }
        if(item.type==='pit'&&positions.length===3&&lane!==target)chevrons(scene,x,.187,z-.84,'#a698c4');
      }
    }
    if(view.speed>0){
      const x=laneX(target),spacing=3.55,start=1.4-phase(view.distance,spacing);
      for(let i=1;i<5;i++){
        const z=start+i*spacing;
        if(!pitAt(hazards.filter(item=>item.type==='pit'),target,z,.87))chevrons(scene,x,.189,z,'#d5bee7');
      }
    }
  }

  function gapBillboard(ctx,scene,anchor,ready) {
    const {x,y,depth,visible}=scene.project(anchor);
    if(!visible)return;
    const size=clamp(405/depth,13,26),width=size*4.7,height=size*1.65;
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(x-width/2,y-height/2,width,height,7);
    ctx.fillStyle=ready?'#462a22':'#241b35';
    ctx.fill();
    ctx.lineWidth=ready?2.5:1.5;
    ctx.strokeStyle=ready?gold:'#d1b2df';
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x-size*.28,y+height*.64);
    ctx.lineTo(x,y+height*.91);
    ctx.lineTo(x+size*.28,y+height*.64);
    ctx.stroke();
    ctx.fillStyle=ready?'#fff5d4':'#f4e4ff';
    ctx.font=`900 ${size}px system-ui,sans-serif`;
    ctx.textAlign='center';
    ctx.textBaseline='middle';
    ctx.fillText('SPACE',x,y);
    ctx.restore();
  }

  function drawJumpCues(scene,view) {
    if(!view.jumpCue)return;
    const {ready,lane,edge:z}=view.jumpCue,x=laneX(lane);
    if(ready)scene.line([[x-1.06,.20,z],[x+1.06,.20,z]],.045,glow(gold));
    scene.overlay(ctx=>gapBillboard(ctx,scene,[x,2.25,z],ready));
  }

  function jumpSwing(scene,cart,combat) {
    const t=clamp(combat.age/combat.duration);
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

  function guardPlate(scene,x,y,z,scale,tint,dim) {
    if(drawAsset(scene,'runaway_monster_shield',{x,y,z,scale,ry:Math.PI,reveal:dim?.37:1}))return;
    tube(scene,[x,y,z-.040],[x,y,z+.072],scale*.50,scale*.552,pigment('#69547f',dim),8);
    scene.ring(x,y,z-.051,scale*.41,.029,glow(tint,dim?.28:.58),'xy',12);
  }

  function fallbackCreature(scene,id) {
    if(id==='runaway_ward'){
      tube(scene,[.21,-.01,.08],[0,.55,0],.071,.46,'#82dacd',9);
      scene.ball(0,.83,0,.38,.43,.31,'#a1efe0',1);
      scene.box(0,.86,.281,.38,.12,.06,deep);
      return;
    }
    const skull=id==='runaway_skeleton',body=skull?'#afa4c6':'#8a6a65',head=skull?bone:'#bfb582';
    for(const side of [-1,1]){
      tube(scene,[side*.19,.13,0],[side*.15,.62,0],.12,.105,body,6);
      tube(scene,[side*.253,.79,0],[side*.43,.68,.12],.14,.09,body,6);
    }
    scene.ball(0,.80,0,.33,.32,.24,body,1);
    scene.ball(0,1.24,0,.34,.33,.29,head,1);
    scene.box(0,1.26,.26,.40,.118,.055,deep);
    if(!skull)for(const side of [-1,1])tube(scene,[side*.24,1.23,0],[side*.55,1.42,.05],.13,.01,head,4);
  }

  function hazardModel(scene,item,dim,lod=false) {
    const {kind,scale=1}=item;
    if(kind==='rock'||kind==='debris'){
      if(!lod&&drawAsset(scene,'runaway_boulder',{scale,reveal:dim?.52:1}))return;
      outcropping(scene,0,0,0,scale,pigment('#635172',dim),-.17);
      return;
    }
    const id=names[kind],asset=window.HellRunawayCartMeshes?.[id];
    // Fewer vertices for distant threats that occupy only a small part of the viewport.
    if(asset&&!lod)scene.ink.group({sx:scale,sy:scale,sz:scale},()=>scene.ink.asset(asset,dim?{shade:.56,tint:[.03,.02,.04]}:undefined));
    else scene.ink.group({sx:scale,sy:scale,sz:scale},()=>fallbackCreature(scene,id));
  }

  function crashDebris(scene,x,z,hit,lowMotion,dim,{cart=false,y=0,scale=1}={}) {
    const t=lowMotion?0:1-hit;
    scene.ink.group({x,y,z,sx:scale,sy:scale,sz:scale},()=>{
      for(let i=0;i<(lowMotion?4:8);i++){
        const side=i%2?1:-1,n=i>>1;
        const px=side*(.77+n*.16+t*(1.35+n*.32));
        const py=Math.max(.19,.34+n*.15+t*(2.6+n*.48-t*4.4));
        const pz=1.02-n*.39-t*(.35+n*.21), roll=side*(.72+n*.37+t*4.8);
        const size=(.24+n*.032)*(1-t*.62);
        if(cart&&n===0){
          tube(scene,[px-size*.34,py,pz],[px+size*.34,py+size*.28,pz],size,size,pigment('#bc9aa6',dim),7);
        }else if(cart){
          scene.box(px,py,pz,size*.94,size*1.75,size*.55,pigment(n%2?'#c58f72':'#ab8295',dim),t*4,n*.85,roll);
        }else outcropping(scene,px,py,pz,size,pigment(i%3===0?'#ddbaa9':'#aa8fa9',dim),roll);
      }
      for(let i=0;i<(lowMotion?2:6);i++){
        const side=i%2?1:-1,n=i>>1;
        const size=(.16+n*.035)*(1-t*.75);
        scene.ball(side*(.96+n*.31+t*1.04),.24+n*.055,.51-n*.35-t*.49,
          size*1.32,size*.63,size,pigment('#817085',dim),0);
      }
    });
  }

  function danger(scene,item,view,lowMotion,dim) {
    if(item.type==='pit'||item.status==='passed')return;
    const ahead=item.ahead,time=view.elapsed??0,kind=item.type,role=item.role;
    const {exteriorFar,exteriorPast}=window.HellRunawayCart;
    if(ahead<exteriorPast||ahead>exteriorFar)return;
    const shatter=item.status==='broken',impact=clamp(item.hit??0);
    if(shatter&&impact<.03)return;
    const ward=kind==='ward', skeleton=kind==='skeleton', creature=kind in names;
    const scaleFactor=kind==='rock'?1.16:kind==='debris'?.65:skeleton?1.24:ward?1.0:1.09;
    const spread=creature?[item.lane]:item.lanes??[item.lane];
    const tint=role===1?mint:role===0?gold:amber;
    for(const lane of spread){
      const x=laneX(lane),wobble=lowMotion?0:Math.sin(time*(ward?3.1:5.3)+ahead*.30);
      const riding=item.cart&&item.status!=='engaged';
      const base=(ward?.37+.16*wobble:creature?.052+Math.max(0,wobble)*.095:.08)+(riding?.68:0);
      if(item.crash>.03){
        crashDebris(scene,x,ahead,item.crash,lowMotion,dim,{cart:true});
        if(shatter)continue;
      }
      if(shatter){
        if(kind==='rock'){
          crashDebris(scene,x,ahead,impact,lowMotion,dim);
          continue;
        }
        for(let j=0;j<6;j++){
          const a=j*Math.PI/3, radius=.15+(1-impact)*1.18;
          const xx=x+Math.cos(a)*radius,zz=ahead+Math.sin(a)*radius;
          spark(scene,xx,base+.39+.72*Math.sin(Math.PI*impact)+j*.075,zz,.192*impact,tint);
        }
        continue;
      }
      if(riding)enemyCart(scene,{x,z:ahead,yaw:Math.PI,scale:.71,rolled:item.rolled,tint,dim});
      scene.ink.group({x,y:base,z:ahead,ry:Math.PI+(creature?wobble*.09:.72),rz:impact*.21},()=>{
        hazardModel(scene,{kind,scale:scaleFactor},dim,ahead>41);
      });
      if(skeleton&&item.shielded){
        guardPlate(scene,x+.57,base+1.08,ahead-.40,.99,mint,dim);
        if(!dim)scene.ring(x+.57,base+1.08,ahead-.483,.511,.029,glow(mint,.69),'xy',18);
      }
      if(!dim&&creature&&item.status!=='passing'){
        const maskY=base+scaleFactor*2.12+.28;
        const pulse=lowMotion?1:1+.08*Math.sin(time*4.3+ahead*.32);
        scene.ring(x,.176,ahead,.78*pulse,.025,glow(tint,item.armed?.92:.69),'xz',18);
        tube(scene,[x,maskY,ahead-.30],[x,maskY,ahead-.39],.40,.40,deep,16);
        scene.ring(x,maskY,ahead-.42,.38*pulse,.031,glow(tint,.90),'xy',16);
        forwardIcon(scene,x,maskY,ahead-.45,.41,tint,role===1?'wand':'blade');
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

  function drawRole(scene,form,pose,first) {
    window.HellDemoModels3D.hero(scene,form,pose);
    if(pose.player!==1||!pose.boarded||first<.13)return;
    // The spellguard mounted at the wand's right follows the actual cart.
    const gate=clamp((first-.13)/.68),solid=.30+gate*.70;
    const radius=pose.size*(.23+.021*gate),origin=[pose.x-.15*gate,pose.y+.37,pose.z-.09];
    const rim=glow(mint,.43+gate*.44);
    scene.ink.line([
      [origin[0]-radius,origin[1]+radius*.43,origin[2]],[origin[0],origin[1]+radius*.78,origin[2]],
      [origin[0]+radius,origin[1]+radius*.43,origin[2]],[origin[0]+radius*.76,origin[1]-radius*.30,origin[2]],
      [origin[0],origin[1]-radius*.73,origin[2]],[origin[0]-radius*.76,origin[1]-radius*.30,origin[2]],
      [origin[0]-radius,origin[1]+radius*.43,origin[2]]
    ],.022+solid*.013,rim,4);
  }

  function poseActors(view,cart,first,lowMotion) {
    const time=view.elapsed??0,actions=view.attack??[];
    const slots=view.actors??[{x:-.55,z:.13,boarded:true},{x:.55,z:.13,boarded:true}];
    return slots.map((slot,i)=>{
      const seat=slot.boarded, x=-(slot.x??(i===0?-.55:.55)),z=-(slot.z??.13);
      const climbing=smooth(clamp(slot.boarding??0));
      const combat=view.combat?.[i];
      const reach=combat?clamp(combat.age/Math.max(.10,combat.duration)):0;
      let gesture=0;
      if(combat&&i===0){
        if(combat.phase==='windup')gesture=-.39-.37*reach;
        else gesture=.77*(1-reach*.88);
      }
      return {
        x:seat?cart.x+x*(1+.92*first):x,y:seat?cart.y+lerp(.65,.55,first):.191+climbing*.49+(slot.hop??0)*.15,
        z:seat?cart.z+lerp(z,1.12,first):z,size:seat?lerp(1.43,.91,first):lerp(1.55,1.43,climbing),
        player:i,time,boarded:seat,action:slot.action||actions[i]||0,moving:slot.moving,
        ry:seat&&i===0?gesture*.32:0,
        rz:seat?cart.roll*(1-first)+(i===0?-.32:.28)*first+gesture*(lowMotion?.26:lerp(.75,.35,first)):0,
        mood:actions[i]>.09?'action':view.result??'idle'
      };
    });
  }

  function boardingGuides(scene,poses,cart,time,lowMotion) {
    for(const pose of poses){
      if(pose.boarded)continue;
      const side=pose.player===0?1:-1,x=cart.x+side*1.22,z=-.13;
      const tint=roleColors[pose.player],pulse=lowMotion?1:.8+.2*Math.sin(time*4+pose.player);
      scene.ring(x,.189,z,.31,.022,glow(tint,.53*pulse),'xz',16);
      scene.ring(x,.191,z,.229,.012,glow(tint,.51),'xz',12);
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

  function cameraFor(view,cart,first,transform,lowMotion) {
    const phaseTime=view.phaseTime??0,ended=view.phase==='won'||view.phase==='lost';
    const park=ended||transform||view.freeMovement?1:view.result?smooth(clamp(phaseTime/.96)):0;
    const bounce=lowMotion?0:.090*Math.sin((view.distance??0)*5.7)*(view.speed??0)*.09;
    const load=view.phase==='boarding'?smooth(clamp(phaseTime/1.10)):1;
    const turn=view.crossfire?.active?0:clamp(view.turn??0,-1,1);
    // The raised parked camera must stay inside the gallery arches on the outer lanes.
    const reach=lerp(4,2.5,park);
    const pose=[
      clamp(cart.x*.81-lerp(1.24,1.98,park),-reach,reach),
      lerp(4.13,5.12,park)+cart.y*.28+bounce,
      lerp(lerp(-6.41,-6.91,load),-8.05,park)
    ];
    const target=[cart.x*.72,1.16,lerp(3.83,2.32,park)];
    const interior=[cart.x,1.72+cart.y+bounce*.49,-.41];
    const ahead=[cart.x-turn*.49,1.48+cart.y*.21,17.5];
    return {eye:blend(pose,interior,first),target:blend(target,ahead,first),fov:lerp(lerp(47.4,49.6,park),68.6,first)};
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

  function swordEffect(scene,pose,combat,attack,hazards,view,first,lowMotion) {
    if(!combat){
      if(attack>.10)bladeSweep(scene,[pose.x+.38,pose.y+.45,pose.z+.18],.57,1-attack,attack);
      return;
    }
    const swing=clamp(combat.age/Math.max(.12,combat.duration)),power=1-swing*.91;
    if(combat.phase==='windup'){
      const tip=[pose.x+.32,pose.y+.63,pose.z+.29];
      spark(scene,...tip,.10+swing*.13,gold);
      if(!lowMotion)scene.ring(...tip,.10+swing*.13,.014,glow(amber,.61),'xy',12);
      return;
    }
    const width=lerp(.90,.62,first)*(lowMotion?.82:1);
    bladeSweep(scene,[pose.x+lerp(.25,.59,first),pose.y+.46,pose.z+.30],width,swing,power);
    const enemy=hazards.find(item=>item.id===combat.targetId);
    const distance=Number(enemy?.ahead??combat.ahead);
    if(!combat.connected||!Number.isFinite(distance)||distance<-.70||distance>(view.meleeRange??7.0)+.45)return;
    const shared=[laneX(enemy?.lane??combat.targetLane??view.lane),.91,distance];
    if(combat.form&&combat.form!=='sword')toolContact(scene,combat.form,[pose.x,pose.y+.55,pose.z+.30],shared,power);
    else bladeSweep(scene,shared,1.04,swing,power,true);
    for(let i=0;i<(lowMotion?3:7);i++){
      const a=i*Math.PI*.88, r=.29+swing*.81;
      spark(scene,shared[0]+Math.cos(a)*r,shared[1]+Math.sin(a)*r*.60,shared[2]-.05+(i%3)*.18,.18*power,gold);
    }
  }

  function wandEffect(scene,pose,combat,attack,lowMotion) {
    if(!combat){
      if(attack>.11)scene.ring(pose.x-.25,pose.y+.48,pose.z+.19,.20+attack*.17,.028*attack,glow(mint),'xy',14);
      return;
    }
    const flight=clamp(combat.travel??0), z=Number(combat.ahead),
      lane=laneX(combat.lane??combat.targetLane??combat.fromLane??1);
    if(!Number.isFinite(z)||z<-1||z>44)return;
    const linger=clamp((combat.impactAge??0)/.24);
    const height=lerp(pose.y+.49,1.02,smooth(flight))+.24*wave(flight);
    if(combat.phase==='flight'){
      const x=lerp(pose.x,lane,smooth(clamp(flight*3.2)));
      const origin=[x,height,z];
      if(combat.form==='torch'){
        flameBurst(scene,origin,unit(difference([laneX(combat.targetLane),1.02,combat.toAt-combat.at+z],[pose.x,pose.y+.49,pose.z]),[0,0,1]),
          .22+flight*.16,flight,lowMotion);
        return;
      }
      if(combat.form==='bucket'){
        scene.ball(x,height+.32*wave(flight),z,.22,.145,.19,glow('#82ddf4'),1);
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
    if(combat.form==='torch'){
      crossfireBurst(scene,[lane,height,z],.42,linger,'flame',lowMotion);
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

  function speedEffects(scene,cart,view,first,lowMotion) {
    const velocity=view.speed??0,speed=clamp(velocity/Math.max(1,view.maxSpeed??11));
    const earned=view.phase!=='braking'&&!view.result&&view.throttle>=0?(view.boost??0):0;
    const boost=clamp(Math.max(view.drive??0,view.throttle??0,(view.acceleration??0)/4,earned*.67));
    if(lowMotion||speed<.28||boost<.13)return;
    const distance=view.distance??0;
    const count=Math.ceil(5+boost*11);
    for(let i=0;i<count;i++){
      const side=i%2?1:-1, z=phase(i*3.71-distance*1.28,36)-5, x=side*(3.57+(i%5)*.38);
      const size=.44+boost*speed*(1.66+i%3*.29);
      const y=.34+(i%4)*.58;
      scene.line([x,y,z],[x,y+.032,z-size],.009+boost*.010,glow(earned>.1?gold:side===1?gold:lilac,.27+boost*.51));
    }
    if(first>.91)return;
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
          const spread=.06+t*(.15+brake*.65);
          const xx=x+side*spread,zz=z-t*(.56+speed*1.34+brake*.67);
          const y=.170+t*(.29+brake*.37);
          if(i%2&&(!lowMotion||brake>.3))scene.ball(xx,y,zz,.084+t*.22,.054+t*.14,.089+t*.22,brake>.16?'#736072':'#5a4e69',0);
          else spark(scene,xx,y,zz,(.040+speed*.074+landing*.094)*(1-t),i%3?gold:amber);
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

  function draw(ctx,view,transform,upgrade) {
    const lowMotion=Boolean(view.reducedMotion??transform?.reducedMotion??window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);
    const time=view.elapsed??0,distance=view.distance??0,dim=Boolean(transform),raw=view.firstPerson??0;
    const encounter=view.crossfire;
    const cockpit=encounter?.active&&!transform&&!view.result;
    const first=smooth(clamp(lowMotion&&!encounter?raw*.86:raw));
    const showWeapons=cockpit&&first>=.61;
    const result=view.result, ended=view.phase==='lost'||view.phase==='won';
    const crash=result==='lose'?clamp((view.phaseTime??0)/1.0):0;
    const speed=clamp((view.speed??0)/(view.maxSpeed??10.5)),switchLift=clamp(view.laneHop??0);
    const normal=!(result||ended)&&view.speed>.45;
    const chatter=normal&&!lowMotion&&!cockpit?Math.sin(distance*17.8)*(.016+speed*.052)+Math.sin(distance*7.43)*speed*.021:0;
    const settled=clamp(view.landing??0),stiffness=lowMotion?.54:1;
    const jump=(view.jump??0)*1.47+switchLift*.47*stiffness;
    const tilt=(view.turn??0)*(.091+.117*switchLift)*stiffness;
    const braking=clamp(Math.max((view.brake?.hold??0)/(view.brake?.required||.65),view.braking??0));
    const hit=ended||dim?0:clamp(view.hit??0),recoil=lowMotion||cockpit?0:hit**3;
    const rebound=recoil*Math.sin((1-hit)*Math.PI*2);
    const trackPose={x:laneX(view.lane??1),y:Math.max(-.025,jump+chatter-.077*settled*stiffness)};
    const cart={...trackPose,y:trackPose.y+.21*recoil,z:-.29*recoil,pitch:.20*recoil-.36*rebound,
      roll:clamp(tilt+crash*.125+.19*recoil-.25*rebound,-.32,.32),yaw:(view.turn??0)*.13,
      wheelAngle:distance/.313,braking,reveal:dim?.57:1,hit,lowMotion};
    const {canvas,scene}=window.Hell3D.stage();
    scene.begin('rail-side',cameraFor(view,trackPose,first,transform,lowMotion||cockpit),time);
    scene.lightCampaign?.('mine',[cart.x,2.5,first>0?4.1:-.55],dim?.42:1.40);
    const hazards=(view.hazards??[]).filter(item=>item.ahead>-10&&item.ahead<cameraFar&&(!cockpit||!(item.type in names)));
    const pits=hazards.filter(item=>item.type==='pit'&&item.lanes?.length);
    gallery(scene,distance,dim);
    track(scene,view,pits,dim);
    railSwitch(scene,view,pits,dim);
    brakes(scene,view,dim);
    if(!result&&!transform)signals(scene,hazards,view.targetLane??1,view,lowMotion,dim);
    for(const item of hazards)danger(scene,item,view,lowMotion,dim);
    drawCart(scene,cart);
    if(!cockpit&&!view.result&&!transform)drawJumpCues(scene,view);
    if(!transform){
      speedEffects(scene,cart,view,first,lowMotion);
      wheelWake(scene,cart,view,lowMotion);
    }
    let anchors;
    if(view.freeMovement||ended||result||transform||upgrade)anchors=landingObjects(scene,view,transform,dim);
    const forms=transform?.forms??view.forms??templates;
    const poses=poseActors(view,cart,first,lowMotion);
    const spell=window.HellDemoTransform3D;
    if(view.phase==='boarding')boardingGuides(scene,poses,cart,time,lowMotion);
    if(!showWeapons)for(const [i,pose] of poses.entries()){
      if(upgrade)window.HellDemoUpgrade3D.drawHero(scene,upgrade,pose);
      else if(spell.showPlayer(transform,i))drawRole(scene,forms[i],pose,first);
    }
    if(cockpit){
      drawCrossfire(ctx,scene,encounter,forms,time,lowMotion,showWeapons);
      if(showWeapons&&hit>.03)cockpitImpact(ctx,scene,hit,lowMotion);
    }else if(!transform&&!upgrade){
      const swing=view.combat?.[0];
      if(swing?.phase==='jump')jumpSwing(scene,cart,swing);
      else swordEffect(scene,poses[0],swing,view.attack?.[0]??0,hazards,view,first,lowMotion);
      wandEffect(scene,poses[1],view.combat?.[1],view.attack?.[1]??0,lowMotion);
    }
    if(!upgrade)outcomeFX(scene,cart,view,lowMotion);
    if(transform)spell.draw(scene,transform,{actors:poses,anchors,witch:{x:-.18,y:1.29,z:6.85,size:2.86}});
    scene.end();
    window.Hell3D.present(ctx,canvas);
  }

  window.HellRunawayCart3D=Object.freeze({draw,drawCart,drawAsset,gapBillboard,screenPoint,unproject});
})();
