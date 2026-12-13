(() => {
  'use strict';

  // Front UV windows: center, width, height and the back of the receiving surface.
  const faceWindows={
    magnet:[0,.685,.42,.294,.167],drum:[0,.438,.43,.32,.465],pan:[0,.60,.376,.28,.129],umbrella:[0,.69,.427,.258,.448],
    pickaxe:[-.127,.906,.145,.125,.017],cart:[0,.665,.39,.30,.23],lantern:[0,.376,.365,.302,.139],
    crystal:[.012,.527,.213,.185,.12],rope:[0,.296,.343,.259,.30],hammer:[.028,.809,.286,.264,.012],
    anvil:[0,.697,.39,.29,.09],bellows:[-.143,.388,.402,.298,.301],tongs:[.01,.462,.168,.133,.008],
    bucket:[0,.322,.354,.273,.300],key:[-.003,.717,.081,.090,.026],shield:[0,.534,.401,.303,.158],
    torch:[0,.583,.157,.178,.022],chain:[.024,.816,.060,.059,.054],barrel:[0,.466,.353,.27,.334],
  };
  const motions={
    magnet:[.085,.22,10],drum:[.175,.18,14],pan:[.11,.24,12],umbrella:[.165,.14,8],
    sword:[.15,.20,12],wand:[.10,.13,9],pickaxe:[.14,.26,12],
    cart:[.05,.16,14],lantern:[.13,.23,9],crystal:[.17,.12,8],
    rope:[.20,.21,13],hammer:[.12,.28,10],anvil:[.06,.12,8],
    bellows:[.17,.12,10],tongs:[.16,.17,12],bucket:[.13,.25,11],
    key:[.18,.18,12],shield:[.09,.21,9],torch:[.15,.17,11],
    chain:[.19,.27,12],barrel:[.08,.29,13],
  };
  const actions={
    magnet:'attract',drum:'boom',pan:'flip',umbrella:'open',
    sword:'slash',wand:'thrust',pickaxe:'chop',hammer:'slam',rope:'whip',tongs:'whip',chain:'whip',
    torch:'flare',lantern:'search',bucket:'pour',shield:'ram',anvil:'ram',barrel:'roll',cart:'roll',
    crystal:'refract',key:'unlock',bellows:'thrust',
  };
  const outlineEdges=new WeakMap();
  const propBounds=new WeakMap();
  const facePatches=new WeakMap();
  const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
  const idOf=form=>typeof form==='string'?form:form?.id;
  const model=id=>window.HellDemoMeshes?.[id];
  const playerSkin=player=>player?window.HellMageSkin:window.HellSwordsmanSkin;
  const faceFrames=[[0,.738,.225,.246],[.005,.781,.223,.219]];
  function drawHead(d,player,o){
    const tile=window.HellModels.faceTile(player,o.expression||o.mood);
    playerSkin(player).head(d,{...o,paint:{frame:faceFrames[player],tile,blink:window.HellModels.faceTile(player,'blink')}});
  }
  const playable=new Set('sword wand barrel rope lantern bucket hammer pickaxe shield crystal torch key'.split(' '));
  const squat=new Set(['bellows','magnet','drum','pan','umbrella']);
  const levelOf=form=>clamp(Math.floor(Number(form?.level)||0),0,3);
  const faceSize=(form,size=1)=>{
    const id=idOf(form),w=faceWindows[id],{sx,sy}=bounds(form);
    return size*Math.sqrt((w?w[2]*w[3]:id==='wand'?.37*.337/4:.328*.325/4)*sx*sy);
  };

  function cut(points,axis,limit,sign){
    if(!points.length)return points;
    const result=[];
    let previous=points.at(-1),before=(previous[axis]-limit)*sign;
    for(const point of points){
      const after=(point[axis]-limit)*sign;
      if((before<0)!==(after<0)){
        const f=before/(before-after);
        result.push(previous.map((value,i)=>value+(point[i]-value)*f));
      }
      if(after>=0)result.push(point);
      previous=point;before=after;
    }
    return result;
  }

  function surfaceFace(id,asset){
    if(facePatches.has(asset))return facePatches.get(asset);
    const [x,y,w,h,back]=faceWindows[id];
    const left=x-w*.5,top=y+h*.5;
    const planes=[[0,left,1],[0,left+w,-1],[1,top-h,1],[1,top,-1],[2,back,1]];
    const vertices=[],body=asset.vertices.map(point=>point.map(Math.fround));
    let centerZ=back;
    const shell=hardware[id]?shellPieces(asset,hardware[id])[0]:asset;
    for(const face of shell.faces)for(let i=1;i+1<face.length;i++){
      const a=body[face[0]],b=body[face[i]],c=body[face[i+1]];
      const ax=b[0]-a[0],ay=b[1]-a[1],bx=c[0]-a[0],by=c[1]-a[1];
      const area=ax*by-ay*bx;
      if(area<=0)continue;
      const u=((x-a[0])*by-(y-a[1])*bx)/area,v=(ax*(y-a[1])-ay*(x-a[0]))/area;
      if(u>=0&&v>=0&&u+v<=1)centerZ=Math.max(centerZ,a[2]+u*(b[2]-a[2])+v*(c[2]-a[2]));
      let polygon=[a,b,c];
      for(const [axis,limit,sign] of planes)polygon=cut(polygon,axis,limit,sign);
      for(let j=1;j+1<polygon.length;j++)for(const p of [polygon[0],polygon[j],polygon[j+1]]){
        vertices.push([...p,(p[0]-left)/w,(top-p[1])/h]);
      }
    }
    const patch={vertices,point:[x,y,centerZ]};
    facePatches.set(asset,patch);
    return patch;
  }

  function meshEdges(asset){
    if(outlineEdges.has(asset))return outlineEdges.get(asset);
    const entries=new Map();
    asset.faces.forEach((polygon,face)=>{
      for(let i=0;i<polygon.length;i++){
        const a=polygon[i],b=polygon[(i+1)%polygon.length],key=a<b?`${a},${b}`:`${b},${a}`;
        const edge=entries.get(key);
        if(edge)edge.back=face;
        else entries.set(key,{a,b,front:face,back:-1});
      }
    });
    const edges=Array.from(entries.values());outlineEdges.set(asset,edges);return edges;
  }

  // Independent pieces in moon-cast.json (inclusive vertex ranges, local hinge).
  // The face plate, supporting shell and socket frame never inherit these poses.
  const hardware={
    magnet:[[354,578,0,.85,0]],drum:[[878,949,-.265,.76,-.011],[980,1051,.265,.76,-.011]],
    umbrella:[[418,425,0,.94,0]],pan:[[364,483,.107,.809,.136]],
    barrel:[[1426,1473,-.116,.93,.031]],rope:[[1644,1691,.362,.154,.156]],
    lantern:[[180,254,0,.8,0]],bucket:[[924,1028,-.24,.64,.17],[1029,1098,.22,.66,-.04]],
    shield:[[304,311,0,.787,.137],[320,327,0,.236,.137]],bellows:[[546,553,.410,.387,.292]],
  };
  const splitMeshes=new WeakMap();
  function shellPieces(asset,hinges){
    let pieces=splitMeshes.get(asset);
    if(!pieces){
      pieces=Array.from({length:hinges.length+1},()=>({vertices:asset.vertices,faces:[],colors:[]}));
      asset.faces.forEach((face,i)=>{
        const piece=pieces[1+hinges.findIndex(([a,b])=>face[0]>=a&&face[0]<=b)];
        piece.faces.push(face);piece.colors.push(asset.colors[i]);
      });
      splitMeshes.set(asset,pieces);
    }
    return pieces;
  }
  function movingShell(d,asset,id,limbs,anchored){
    const hinges=hardware[id],{time,phase,strength,action,held,actionPhase,lowMotion}=limbs;
    if(!hinges||anchored||lowMotion){d.asset(asset);return;}
    const pieces=shellPieces(asset,hinges);
    d.asset(pieces[0]);
    const beat=Number.isFinite(actionPhase)?effort(actionPhase):action;
    const power=Math.max(held?.65:0,beat),step=Math.sin(phase-.7)*strength;
    hinges.forEach(([,,x,y,z],i)=>{
      const side=i?1:-1;
      let pose,emissive=0;
      switch(id){
        case 'magnet': pose={rz:.08*step+.17*power*Math.sin(time*17)};emissive=.32*power;break;
        case 'drum': pose={rz:side*(.08*Math.sin(time*5+i*2)+.12*step-power*(.37+.29*Math.sin(time*16+i*Math.PI)))};break;
        case 'umbrella': pose={ry:.5*Math.sin(time*2)+power*2,rz:.23*step};break;
        case 'pan': {
          const jiggle=.045*Math.sin(time*6)+.08*step+.12*power;
          pose={sx:1+jiggle,sy:1-jiggle,y:.01*step};break;
        }
        case 'barrel': pose={rz:.09*Math.sin(time*4)-.24*step+.27*power};break;
        case 'rope': pose={rz:.21*Math.sin(time*4.5)-.47*step+.7*power};break;
        case 'lantern': pose={rx:.23*Math.sin(time*3.5)+.53*power,rz:-.31*step};break;
        case 'bucket': pose={y:(.018+.023*strength+.041*power)*(1+Math.sin(time*6+side)),x:side*.025*power};break;
        case 'shield': pose={rz:side*(.09*Math.sin(time*3)+power*.55)};emissive=.16+.11*Math.sin(time*3+i)+.38*power;break;
        case 'bellows': pose={rz:time*1.4+power*2.6};break;
      }
      d.group({...pose,x:x+(pose.x??0),y:y+(pose.y??0),z},()=>
        d.group({x:-x,y:-y,z:-z},()=>d.asset(pieces[i+1],{emissive})));
    });
  }

  function silhouette(scene,asset,power){
    const d=scene.ink,world=asset.vertices.map(point=>d.point(point));
    const projected=world.map(point=>scene.project(point));
    const facing=asset.faces.map(([a,b,c])=>{
      const p=projected[a],q=projected[b],r=projected[c];
      return (q.x-p.x)*(r.y-p.y)-(q.y-p.y)*(r.x-p.x)<0;
    });
    const {r,up,f}=scene,vertices=[],faces=[];
    // The camera-facing edge strips follow the actual mesh. They sit just
    // behind the contour so the object and nearby walls still occlude them.
    const pixel=2/(scene.viewHeight*scene.lens),width=.73+power*1.36;
    const shift=(i,x,y)=>world[i].map((value,j)=>value+projected[i].depth*pixel*(r[j]*x-up[j]*y+f[j]*.10));
    for(const edge of meshEdges(asset)){
      const front=facing[edge.front],back=facing[edge.back]||false;
      if(front===back)continue;
      const a=front?edge.a:edge.b,b=front?edge.b:edge.a;
      const p=projected[a],q=projected[b],dx=q.x-p.x,dy=q.y-p.y,len=Math.hypot(dx,dy);
      if(!p.visible||!q.visible||len<.13)continue;
      const nx=-dy/len*width,ny=dx/len*width,tx=dx/len*.48,ty=dy/len*.48,k=vertices.length;
      vertices.push(shift(a,-tx,-ty),shift(b,tx,ty),shift(b,nx+tx,ny+ty),shift(a,nx-tx,ny-ty));
      faces.push([k,k+1,k+2,k+3]);
    }
    d.worldMesh(vertices,faces,{color:[.29+.57*power,.17+.48*power,.47+.45*power],emissive:1});
  }

  function prop(scene,form,o={}){
    const id=idOf(form),asset=model(id);
    const {x=0,y=0,z=0,size=1,rx=0,ry=0,rz=0,reveal=1,outline=0}=o;
    if(!(size>0))return false;
    if(asset){
      const dim=1-clamp(reveal,0,1),rim=clamp(outline,0,1),d=scene.ink;
      const paint=dim?{shade:1-dim*.76,tint:[.065*dim,.043*dim,.101*dim],emissive:.57*dim}:undefined;
      d.group({x,y,z,rx,ry,rz,sx:size,sy:size,sz:size},()=>{
        if(rim>0)silhouette(scene,asset,rim);
        d.asset(asset,paint);
      });
      return true;
    }
    if(window.HellModels?.kinds?.includes(id)){
      scene.model(id,{x,y,z,rx,ry,rz,scale:size,time:o.time??scene.time});
      return true;
    }
    return false;
  }

  function measure(id,min,max){
    const [w,h,d]=max.map((n,i)=>n-min[i]),foot=Math.max(w,d);
    // Squat forms are more than twice as wide as tall; stretching them to hero height would distort them, so they
    // scale uniformly into a wider, lower hero.
    const flat=squat.has(id)?Math.min(.94/h,.95/foot):0;
    const sx=flat||(playable.has(id)?clamp(foot,.52,.60)/foot:1),sy=flat||(playable.has(id)?.94/h:1);
    const width=w*sx,height=h*sy,depth=d*sx;
    return {sx,sy,sz:sx,width,height,depth,bottom:min[1]*sy,midY:(min[1]+max[1])*.5*sy,
      footprint:Math.max(width,depth),span:Math.max(width,height,depth)};
  }
  const starters={
    sword:measure('sword',[-.374,0,-.053],[.199,1,.055]),
    wand:measure('wand',[-.142,0,-.072],[.257,1,.072]),
  };
  function bounds(form){
    const id=idOf(form),asset=model(id);
    if(!asset)return starters[id]??starters.sword;
    if(!propBounds.has(asset)){
      const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
      for(const point of asset.vertices)point.forEach((value,i)=>{
        min[i]=Math.min(min[i],value);
        max[i]=Math.max(max[i],value);
      });
      propBounds.set(asset,measure(id,min,max));
    }
    return propBounds.get(asset);
  }

  const chamberSize=(form,size)=>model(idOf(form))?size*Math.min(1,.82/bounds(form).footprint):size;

  const ease=n=>{const t=clamp(n,0,1);return t*t*(3-2*t);};
  const effort=t=>ease(t/.42)*(1-ease((t-.56)/.44));

  function facingYaw(direction){
    if(Number.isFinite(direction))return direction;
    if(!direction||typeof direction!=='object')return;
    const x=direction.x??direction[0],z=direction.z??direction.y??direction[2]??direction[1];
    if(Number.isFinite(x)&&Number.isFinite(z)&&(x||z))return Math.atan2(x,z);
  }

  function actionPose(id,o,hit,hand){
    const kind=actions[id]??'slash',motion=o.motion,low=o.lowMotion??(window.HellDisplay?.lowMotion??window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);
    const power=hit||.75;
    let wind=0,snap=0,tail=0,spin=0;
    if(Number.isFinite(o.actionPhase)){
      const t=clamp(o.actionPhase,0,1);
      wind=ease(t/.30)*(1-ease((t-.34)/.14));
      snap=ease((t-.34)/.19)*(1-ease((t-.59)/.37));
      tail=.72*Math.sin(Math.PI*ease((t-.56)/.44));
      spin=ease((t-.34)/.58);
    }else if(motion==='charge'||motion==='fill'||motion==='guard'||o.held&&(!motion||motion==='idle'||motion==='move')){
      wind=power;
    }else if(motion==='recoil'){
      tail=power;
    }else if(hit>0||['strike','roll','pour','whip'].includes(motion)){
      const t=hit>0?1-hit:.44;
      wind=.38*(1-ease(t/.15));
      snap=ease(t/.22)*(1-ease((t-.29)/.71));
      tail=Math.sin(Math.PI*ease((t-.30)/.70));
      spin=ease(t/.88);
    }
    if(motion==='crank'){
      const dir=Math.sign(o.crank||1),beat=low?0:Math.sin((o.time??0)*13)*dir;
      return [.24+.11*beat,.16*dir,.22*dir+.19*beat,-.073,.065,.07];
    }
    const w=wind,s=snap,r=tail,k=low?.48:1,phase=(o.time??0)*8;
    let pose;
    switch(kind){
      case 'attract': {
        const hum=low?0:Math.sin(phase*2.5)*w;
        pose=[-.16*w+.21*s,.09*w*hand,.082*hum+hand*.14*r,.105*w+.03*hum,.06*w+.017*hum,.046*s];break;
      }
      case 'boom':pose=[-.11*w+.19*s-.07*r,.11*s,hand*(.1*w-.22*s),.092*w+.135*r,.25*s-.09*r,.043*s];break;
      case 'flip':pose=[.39*w-.81*s+.17*r,hand*.14*s,hand*(.11*w-.36*s+.18*r),.37*s+.08*r,.12*w-.08*s,.046*s];break;
      case 'open':pose=[-.07*w+.16*s,.13*w,.12*w*Math.sin(phase*.47),.16*w+.15*s+.04*w*Math.sin(phase*.5),.065*w+.12*r,.06*s];break;
      case 'slash':pose=[-.17*w+.29*s,hand*(-.48*w+.80*s-.14*r),hand*(.47*w-.78*s+.33*r),.05*w-.06*r,.10*s-.05*w,.22*s];break;
      case 'thrust':pose=[-.37*w+.56*s-.14*r,.30*Math.sin(phase)*w,hand*(.24*w+.14*s),.16*w+.13*s-.10*r,-.09*s+.08*r,.25*s];break;
      case 'chop':pose=[-1.02*w+1.18*s-.29*r,hand*(-.25*w+.22*s),hand*(.39*w-.38*s),.18*w-.10*s-.09*r,.16*s+.09*r,.197*s];break;
      case 'slam':pose=[-1.18*w+1.42*s-.21*r,hand*.10*w,hand*(.26*w-.16*s),.24*w-.15*s+.03*r,.20*s+.14*r,.26*s];break;
      case 'whip': {
        const lash=id==='chain'?.82:id==='tongs'?.68:1;
        pose=[-.34*w+.49*s-.17*r,hand*(-.70*w+.84*s)*lash,hand*(.91*w-1.18*s+.40*r)*lash,.08*w-.06*s,.10*s,.24*s*lash];
        break;
      }
      case 'flare':pose=[-.32*w+.52*s,hand*(-.40*w+.56*s),hand*(.36*w-.72*s+.19*r),.13*w+.13*s-.05*r,-.08*w+.12*r,.17*s];break;
      case 'search': {
        const sweep=low?0:Math.sin(phase*.64);
        pose=[-.16*w+.29*s,hand*(.18*w+.43*s)+.35*sweep*w,-.20*sweep*w+hand*.12*r,.17*w+.19*s,.045*s,.10*s];
        break;
      }
      case 'pour':pose=[.72*w+1.34*s-.31*r,hand*.20*s,hand*(.25*w-.20*s),-.19*w+.13*s-.07*r,.12*w+.13*r,.19*s];break;
      case 'ram':pose=[.30*w+.37*s-.26*r,hand*.12*s,hand*(-.15*w+.20*s),-.15*w-.10*s-.08*r,.17*w+.10*r,.36*s];break;
      case 'roll':pose=[low?.72*s:spin*Math.PI*2-.38*w,0,hand*.21*s,.24*s+.16*Math.sin(Math.PI*spin),.20*w+.14*r,.41*s];break;
      case 'refract':pose=[-.24*w+.17*s,hand*(-.49*w+.68*s-.24*r),hand*(.57*w-.63*s+.50*r),.17*w+.22*s+.09*r,-.08*s,.12*s];break;
      case 'unlock':pose=[.09*w+.31*s,hand*(-.64*w+1.13*s-.56*r),hand*(.16*w-.43*s),.09*w+.07*s,.06*s+.05*r,.19*s];break;
    }
    // A display plinth has less travel than the playfield. Keep the roll, cut the forward lunge.
    if(!low){
      pose[4]=.65*pose[4]+.048*w-.032*s+.021*r;
      pose[3]-=.025*w;
    }
    return pose.map((n,i)=>n*(i<3?k:low?.60:1)*(o.showcase?[kind==='roll'?1:.64,.8,.73,.21,.6,.12][i]:1));
  }

  function heroPose(scene,id,o){
    const {player=0,x=0,y=0,z=0,size=1,moving=0,action=0,held=false,
      rx=0,ry=0,rz=0,billboard=true,face=true,pose,anchored=false}=o;
    const low=o.lowMotion??(window.HellDisplay?.lowMotion??window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)??false;
    const time=low?0:o.time??scene.time??0;
    const movement=o.velocity??o.direction??(typeof moving==='object'?moving:null);
    const heading=facingYaw(o.facing)??facingYaw(movement);
    const motion=o.motion==='walk'?'move':o.motion;
    const strength=low?0:clamp(Math.abs(Number(moving))||(motion==='move'||facingYaw(movement)!==undefined?1:0),0,1);
    const hit=clamp(Number(action)||0,0,1),acting=hit||held||motion&&motion!=='idle'&&motion!=='move';
    const mood=o.mood||(typeof face==='string'?face:motion==='hurt'?'hurt':acting?'action':'idle');
    const [spring,rock,tempo]=motions[id]||motions[player?'wand':'sword'];
    const starter=id==='wand'||id==='sword'?id:player?'wand':'sword';
    const parts=partsOf(o,player),target=stanceOf(id,starter,o.stanceParts??parts,parts,o,size,player);
    const from=Array.isArray(o.stanceFrom)?stanceOf(id,starter,o.stanceFrom,o.stanceFrom,o,size,player):null;
    const settle=from?clamp(Number(o.stanceMix??1)||0,0,1):1;
    const stance=settle<1?{assembled:settle<.5?from.assembled:target.assembled,frame:blend(from.frame,target.frame,settle),
      stand:blend(from.stand,target.stand,settle),head:blend(from.head,target.head,settle)}:target;
    const {assembled,frame,stand}=stance;
    // 0 keeps limbs in the starter weapon's face rig, 1 in the torso frame; blended so docking a torso never snaps them.
    const joint=settle<1?blend(Number(from.assembled),Number(target.assembled),settle):Number(assembled);
    const phase=o.stridePhase??time*tempo+player*1.65,step=low?0:Math.sin(phase);
    const arc=step*step,land=(1-arc)**3;
    const [pitch,turn,lean,rise,press,lunge]=anchored||o.humanHead?[0,0,0,0,0,0]:actionPose(id,{...o,time},hit,player?1:-1);
    // Limbs and a torso make the body taller, so its hop needs a higher floor to read as the same bounce.
    const lively=parts.length>0&&!anchored;
    const springy=lively?Math.max(spring,.15)*(assembled?1.3:1.15):spring,sway=lively?Math.max(rock,.17):rock;
    const hop=low?0:clamp(Number(o.hop)||0,0,1),jolt=low?0:clamp(Number(o.squash)||0,-.5,.5);
    const breathe=low?0:Math.sin(time*2.6+player*1.65)*(1-strength);
    const lift=anchored?size*.34*hop:size*(springy*((lively?.08:.16)+.07*breathe+.87*arc*strength)+rise);
    const squash=o.heldWeapon?0:jolt+(anchored?0:strength*(.085*land-.045*arc)+press-.009*breathe);
    const cameraYaw=billboard?Math.atan2(scene.eye[0]-x,scene.eye[2]-z):0;
    const delta=(heading??cameraYaw)-cameraYaw;
    const aim=billboard?Math.atan2(.70*Math.sin(delta),1+.70*Math.cos(delta)):delta;
    const yaw=ry+cameraYaw+(billboard?clamp(aim+turn,-1.19,1.19):aim+turn);
    const toward=heading??yaw;
    const roll=actions[id]==='roll'&&!anchored&&model(id)?(assembled?frame.torso.y:bounds(id).midY)*size:0;
    const transform={x:x+lunge*size*Math.sin(toward),y:y+lift+roll+stand,z:z+lunge*size*Math.cos(toward),
      rx:rx+pitch+(anchored?0:(.055*step+.072*Math.cos(toward-yaw))*strength),ry:yaw,
      rz:rz+lean+(anchored?0:sway*(.15*breathe+step*strength)-.094*Math.sin(toward-yaw)*strength),sx:1+squash,sy:1-squash,sz:1+squash};
    const weapon={size,billboard:false,face:mood,inkFace:face!==false,shadow:false,action:hit,held,pose,time,player,winMix:o.winMix};
    const limbs={player,frame,time,phase,strength:anchored&&o.stridePhase==null?0:strength,action:hit,held,motion,heldWeapon:o.heldWeapon,pickup:o.pickup,highFive:o.highFive,restored:o.humanHead,
      actionPhase:o.actionPhase,lowMotion:low,jump:o.jump??o.hop??o.airborne,boarded:o.boarded,dockFlex:flexOf(o,low),joint,carryLow:o.carryLow};
    const bob=assembled&&!low&&!anchored?strength:0,nod=joint*jolt,rest=stance.head;
    const head=bob||nod?{...rest,y:(rest.y??0)+(.014*arc-.03*land)*bob-.04*nod,
      rx:(rest.rx??0)+.10*Math.cos(phase)*bob+.12*nod,rz:(rest.rz??0)-.11*step*bob}:rest;
    return {transform,starter,weapon,player,size,face,mood,lift,roll,parts,limbs,assembled,joint,head};
  }

  const restPose={x:0,y:0,z:0,rx:0,ry:0,rz:0,sx:1,sy:1,sz:1};
  function blend(a,b,t){
    if(typeof a==='number'&&typeof b==='number')return a+(b-a)*t;
    if(!a||!b||typeof a!=='object'||typeof b!=='object')return t<.5?a:b;
    const out={};
    for(const k of new Set([...Object.keys(a),...Object.keys(b)]))out[k]=blend(a[k]??restPose[k],b[k]??restPose[k],t);
    return out;
  }

  function stanceOf(id,starter,list,parts,o,size,player){
    const assembled=list.includes('torso')||parts.includes('torso')||o.humanHead===true;
    const frame=assembled?bodyFrame:partFrame(model(id)?id:starter);
    const stand=list.some(p=>p==='leftLeg'||p==='rightLeg')?frame.stand*size*(o.boarded?.55:1):0;
    const head=o.humanHead?{y:collarY+(player?.132:.136)}:assembled?(id==='wand'?wandOnCollar:objectOnCollar):{};
    return {assembled,frame,stand,head};
  }

  function flexOf(o,low){
    const flex=o.dockFlex??(o.recentPart?{id:o.recentPart,power:o.dockPulse??1}:null);
    const power=low||!flex?.id?0:clamp(Number(flex.power)||0,0,1);
    return power>0?{id:flex.id,power}:null;
  }

  function scalePose(transform,size){
    return {...transform,sx:transform.sx*size,sy:transform.sy*size,sz:transform.sz*size};
  }

  function inRig(d,{transform,size,roll},draw){
    d.group(scalePose(transform,size),()=>d.group({y:-roll/size},draw));
  }

  function inJoints(d,asset,{starter,weapon,joint},draw){
    if(joint>=1||asset||!window.HellModels?.facePoint){draw();return;}
    const b=bounds(starter),k=1-joint,scale={sx:1+(b.sx-1)*k,sy:1+(b.sy-1)*k,sz:1+(b.sz-1)*k};
    // Procedural weapons pose inside scene.hero. Use the face rig's own group
    // so their sockets inherit that secondary rotation without duplicating it.
    window.HellModels.facePoint({group(p,locate){
      d.group(scale,()=>d.group(blend({...p,y:(p.y??0)*.5},restPose,joint),()=>
        d.group({sx:1/scale.sx,sy:1/scale.sy,sz:1/scale.sz},locate)));
    },point:draw},starter,weapon);
  }

  const playerRims=[[1,.81,.44],[.46,.95,.85]];
  function rimLight(scene,start,player){
    const data=scene.ink.data,[r,g,b]=playerRims[player];
    // Sculpt vertices carry world normals; grazing facets catch the rim without outlining internal seams.
    const [fx,fy,fz]=scene.f;
    for(let i=start;i<data.length;i+=12){
      const edge=Math.max(0,1-Math.abs(data[i+3]*fx+data[i+4]*fy+data[i+5]*fz));
      const gain=.40*edge*edge*edge;
      data[i+6]+=(r-data[i+6])*gain;data[i+7]+=(g-data[i+7])*gain;data[i+8]+=(b-data[i+8])*gain;
      data[i+9]=Math.max(data[i+9],gain);
    }
  }

  function hero(scene,form,o={}){
    const id=idOf(form),asset=model(id),level=levelOf(form);
    const rig=heroPose(scene,id,o),{transform,starter,weapon,player,size,face,mood,lift,parts,limbs}=rig;
    if(!(size>0))return;
    const onlyHead=o.onlyHead||o.hideBody;
    if(!onlyHead&&o.shadow!==false&&!scene.canShadow)scene.shadow(transform.x,transform.z,size*.24,size*.15,(o.y??0)+lift);
    const d=scene.ink,start=d.data?.length;
    inRig(d,rig,()=>{
      if(!o.hideHead)d.group(rig.head,()=>{
        if(o.humanHead)drawHead(d,player,{...o,...limbs,mood,face:face!==false});
        else d.group(bounds(asset?id:starter),()=>{
          if(asset){
            movingShell(d,asset,id,limbs,o.anchored);
            if(level>0)formTrim(d,asset,id,level,player);
            if(face!==false)d.decal(surfaceFace(id,asset).vertices,window.HellModels.faceTile(player,mood),limbs.time);
          }else scene.hero(starter,{...weapon,size:1,level});
        });
      });
      if(!onlyHead&&parts.length){
        if(!o.humanHead&&!o.hideHead&&parts.includes('torso')){
          const top=rig.head.y+rig.head.sy*bounds(id).bottom;
          if(top>.32){
            // The starter sword bobs independently above its socket.
            d.tube([0,.32,0],[0,top+(asset?.012:.03),0],.054,.043,player?'#532c63':'#a53847',12);
            d.ring(0,top-.008,0,.044,.006,'#ffc86b','xz',14);
            if(id==='magnet'){
              const pole=.266*rig.head.sx*bounds(id).sx;
              d.tube([-pole,top,0],[pole,top,0],.018,.018,'#ffc86b',10);
            }
          }
        }
        inJoints(d,asset,rig,()=>bodyParts(d,parts,limbs,o.partAnchors));
      }
    });
    if(start!==undefined)rimLight(scene,start,player);
  }

  const aura={color:'#ffd36b',emissive:.92};
  const fullSet=parts=>(window.HellBodyParts?.ORDER??['leftArm','rightArm','leftLeg','rightLeg','torso']).every(id=>parts.includes(id));
  function partsOf(o,player){
    const list=o.hideParts?[]:(o.parts??window.HellBodyParts?.activeState.get()?.parts?.[player]??[]);
    return Array.isArray(list)?list:[];
  }

  // Intersect the mesh sides rather than attaching to a distant handle, flame or rim.
  function section(asset,b,y,fallback){
    if(!asset)return [-fallback,fallback,-.04,.04];
    let left=Infinity,right=-Infinity,back=Infinity,front=-Infinity;
    for(const face of asset.faces){
      let a=asset.vertices[face.at(-1)];
      for(const index of face){
        const p=asset.vertices[index],ay=a[1]*b.sy,py=p[1]*b.sy;
        if((ay<y)!==(py<y)){
          const t=(y-ay)/(py-ay),x=(a[0]+(p[0]-a[0])*t)*b.sx,z=(a[2]+(p[2]-a[2])*t)*b.sz;
          left=Math.min(left,x);right=Math.max(right,x);back=Math.min(back,z);front=Math.max(front,z);
        }
        a=p;
      }
    }
    return left<=right?[left,right,back,front]:[-fallback,fallback,-.04,.04];
  }
  const partFrames=new WeakMap();
  const torsoScale=.9,bootScale=.80,hipY=.048;
  const bodyFrame={
    torso:{x:0,y:.20,z:0,sx:torsoScale,sy:torsoScale,sz:torsoScale},
    rx:.19,rz:.132,stand:.38*bootScale-hipY,
  };
  for(const [name,side] of [['left',1],['right',-1]]){
    bodyFrame[name+'Arm']={x:side*.145,y:.296,z:0,sx:.94,sy:.94,sz:.94};
    bodyFrame[name+'Leg']={x:side*.079,y:hipY,z:0,sx:bootScale,sy:bootScale,sz:bootScale};
  }
  const collarY=.416;
  const objectOnCollar={y:collarY+.008,sx:.72,sy:.66,sz:.72};
  // The wand shaft sinks into the capelet so the ribbon tails (model height .98,
  // drawn at half size by scene.hero) rest on the collar under the crystal head.
  const wandOnCollar={...objectOnCollar,y:objectOnCollar.y-.98*.5*starters.wand.sy*objectOnCollar.sy};
  function humanHead(scene,player,o={}){
    const {x=0,y=0,z=0,size=1,rx=0,ry=0,rz=0,face=true,mood=typeof face==='string'?face:'idle',billboard=true}=o;
    const yaw=billboard?Math.atan2(scene.eye[0]-x,scene.eye[2]-z):0;
    scene.ink.group({x,y,z,rx,ry:ry+yaw,rz,sx:size,sy:size,sz:size},()=>drawHead(scene.ink,player,{...o,mood,face:face!==false}));
  }
  function partFrame(id){
    const asset=model(id),b=bounds(id),saved=partFrames.get(b);
    if(saved)return saved;
    const shoulder=b.bottom+b.height*(asset?.46:.33),hip=b.bottom+.04;
    const [l,r,z0,z1]=section(asset,b,shoulder,.058);
    const [hl,hr,hb,hf]=section(asset,b,hip,.065);
    const leg=.66,arm=.72,frame={stand:.38*leg-hip,torso:bodyFrame.torso};
    for(const [name,s] of [['left',1],['right',-1]]){
      frame[name+'Arm']={x:s>0?r:l,y:shoulder,z:(z0+z1)*.5,sx:arm,sy:arm,sz:arm};
      frame[name+'Leg']={x:(hl+hr)*.5+s*Math.max(.045,(hr-hl)*.24),y:hip,z:(hb+hf)*.5,sx:leg,sy:leg,sz:leg};
    }
    partFrames.set(b,frame);
    return frame;
  }

  function bodyPart(d,id,player,opt={}){
    return playerSkin(player).part(d,id,opt);
  }

  const partThumbs=new Map();
  function partThumb(player,id,size=160){
    const key=player+'/'+id+'/'+size;
    if(partThumbs.has(key))return partThumbs.get(key);
    const engine=window.Hell3D;
    if(!engine?.buffer||typeof document==='undefined')return '';
    const scale=Math.min(2,window.devicePixelRatio||1);
    const {scene,canvas}=engine.buffer(size,size,scale),d=scene.ink;
    const side=id.startsWith('left')?1:id.startsWith('right')?-1:0;
    const turn={rx:.16,ry:side?-.5*side:.38*(player?-1:1),rz:side*.1};
    const draw=fit=>{
      scene.begin('transparent',{eye:[0,.42,3.7],target:[0,0,0],fov:32},0);
      d.group(fit,()=>d.group(turn,()=>bodyPart(d,id,player)));
    };
    draw({});
    const lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity];
    const stream=d.data;
    for(let k=0;k<stream.length;k+=12)for(let j=0;j<3;j++){
      lo[j]=Math.min(lo[j],stream[k+j]);hi[j]=Math.max(hi[j],stream[k+j]);
    }
    const reach=Math.max(hi[0]-lo[0],hi[1]-lo[1],(hi[2]-lo[2])*.6)*.5;
    if(!(reach>0))return '';
    const k=.84/reach;
    draw({x:-k*(lo[0]+hi[0])*.5,y:-k*(lo[1]+hi[1])*.5,z:-k*(lo[2]+hi[2])*.5,sx:k,sy:k,sz:k});
    scene.end();
    const out=document.createElement('canvas');
    out.width=canvas.width;out.height=canvas.height;
    out.getContext('2d').drawImage(canvas,0,0);
    const url=out.toDataURL('image/png');
    partThumbs.set(key,url);
    return url;
  }

  function socketPose(id,opt){
    const f=opt.frame[id];
    if(!f)return f;
    const t=opt.time??0,low=opt.lowMotion;
    const own=opt.dockFlex?.id===id?opt.dockFlex.power:0,pump=low?0:Math.sin(t*15);
    if(id==='torso'){
      if(!own)return f;
      const puff=1+own*(.10+.05*pump);
      return {...f,sx:f.sx*puff,sy:f.sy*(1+.05*own),sz:f.sz*puff};
    }
    const side=id.startsWith('left')?1:-1,swing=Math.sin(opt.phase??t*9);
    const stride=low?0:side*swing*(opt.strength??0);
    const idle=low?0:.075*Math.sin(t*2.4+side);
    const motion=opt.motion,tuck=opt.boarded?1:clamp(Number(opt.jump)||0,0,1);
    const move=low||opt.boarded?0:opt.strength??0;
    const arc=swing*swing*move,land=(1-swing*swing)**3*move;
    if(id.endsWith('Leg')){
      if(opt.highFive!=null){
        const back=(opt.player===1)===(side>0);
        return {...f,rx:(back?.86:-.28)*tuck,rz:side*(.085+(back?.53:.115)*tuck)};
      }
      if(opt.restored&&opt.heldWeapon){
        const back=side*(opt.player?1:-1)>0;
        return {...f,rx:.32*stride+(back?.68:-.33)*tuck,rz:side*(.065+.08*tuck)};
      }
      const kick=own*(.35+.75*Math.max(0,pump));
      return {...f,rx:.95*stride-1.05*tuck-.30*arc-kick,rz:side*(.04+.13*arc+.05*land+.16*own)};
    }
    const busy=Number.isFinite(opt.actionPhase)?effort(opt.actionPhase)
      :Math.max(clamp(Number(opt.action)||0,0,1),opt.held||['charge','fill','guard','crank','strike','pour','whip','roll'].includes(motion)?.7:0);
    if(opt.restored||opt.highFive!=null){
      const main=side<0, mage=!!opt.player, beat=low?0:Math.sin(t*3.1+.81*side);
      if(opt.highFive!=null){
        const amount=clamp(opt.highFive,0,1),inside=mage===main;
        // Counter-rotate the inside wrist so both palm planes face each other.
        return inside?{...f,rx:-.38*(1-amount),ry:-side*(.17+.25*amount),
          rz:side*(-.91*(1-amount))}:
          {...f,rx:.24+idle+.23*amount,ry:-side*.29,rz:side*(.02+(mage?.36:.53)*amount+.048*beat)};
      }
      if(opt.heldWeapon){
        if(main)return {...f,rx:idle*.45+.06-.12*stride+1.23*(opt.carryLow??0),ry:.08,rz:-.05+.023*beat};
        return {...f,rx:idle-.31*stride-.13*busy,ry:.08*busy,rz:.04+.08*busy+.03*beat};
      }
      const raise=main?(mage?.28:.21)+busy*(mage?.48:.63):.01+.16*busy;
      return {...f,rx:.75*idle-.67*stride-raise-.12*arc,
        ry:side*(main?.16+.10*busy:.14*busy),
        rz:side*(main?.025+.18*busy+.033*beat:-.055+.09*busy+.04*beat)};
    }
    const free=1-.8*busy,flap=(.30*arc-.12*land)*free;
    return {...f,rx:idle-.78*stride-(side<0?1.3:.7)*busy-.14*arc*free-own*(.35+.30*pump),ry:side*.26*busy,
      rz:side*(.06+.64*busy+flap+own*(.85+.35*pump))};
  }

  // Buff colours shared with the docking ceremony: arms = action speed, legs = move speed, torso = time freeze.
  const buffTints=Object.freeze({arm:'#ff9d52',leg:'#a8ff70',torso:'#dccfff'});
  const partKind=id=>id==='torso'?'torso':id.endsWith('Leg')?'leg':'arm';

  // A docking collar hides the seam where a limb meets a bare object; it retracts once a torso carries the limbs.
  function seamCollar(d,id,player,open){
    if(id==='torso'||!(open>0))return;
    const side=id.startsWith('left')?1:-1,leg=id.endsWith('Leg'),inward=leg?[0,1,0]:[-side,0,0];
    const a=inward.map(v=>v*.018),b=inward.map(v=>-v*.024),r=.067*open;
    d.tube(a,b,r,r*.92,{color:'#45313d',emissive:.04},10);
    d.ring(...b,r*.93,.0075,{color:player?'#d8b45c':'#c99252',emissive:.42},leg?'xz':'yz',14);
  }

  function partTell(d,id,opt,anchors){
    const low=opt.lowMotion,t=low?0:opt.time??0,kind=partKind(id),color=buffTints[kind];
    const fresh=opt.dockFlex?.id===id?opt.dockFlex.power:0;
    if(kind==='leg'){
      const run=low?0:clamp(Number(opt.strength)||0,0,1);
      const [x,y,z]=anchors.ankle;
      d.ring(x,y,z,.056+.012*fresh,.007+.004*run+.006*fresh,{color,emissive:.5+.35*run+.4*fresh},'xz',14);
      if(run>.3)for(const k of [-1,1])d.line([[x+k*.032,y-.043,z-.07],[x+k*.032,y-.033,z-.07-.15*run]],.006*run,{color,emissive:.85},4);
    }else if(kind==='arm'){
      const side=id.startsWith('left')?1:-1,busy=Math.max(fresh,clamp(Number(opt.action)||0,0,1));
      const [x,y,z]=anchors.wrist;
      d.group({x,y,z,rz:side*.49},()=>
        d.ring(0,0,0,.05+.012*busy,.0065+.006*busy,{color,emissive:.45+.55*busy},'xz',14));
    }else{
      const pulse=.5+.5*Math.sin(t*2.2);
      const [x,y,z]=anchors.gem;
      d.ball(x,y,z,.024+.01*fresh,.024+.01*fresh,.011,{color,emissive:.6+.3*pulse},0);
      d.ring(x,y,z-.002,.04+.02*fresh,.0045+.004*fresh,{color,emissive:.5+.5*fresh},'xy',16);
    }
  }

  function pickupFlight(d,{origin,yaw,progress:p},draw){
    // Undo the grip's rotation, keeping its uniform scale. The deck pose is fixed in world space.
    const m=d.mat,s=Math.hypot(m[0],m[1],m[2]);
    const inverse=[m[0],m[4],m[8],0,m[1],m[5],m[9],0,m[2],m[6],m[10],0].map(v=>v/s);
    const [x,y,z]=origin.map((v,k)=>(v-m[k*4+3])*(1-p)/s);
    const pitch=Math.atan2(-m[6],Math.hypot(m[4],m[5])),arc=.23*Math.sin(Math.PI*p)/s;
    d.group({matrix:inverse},()=>d.group({
      x:x-arc,y:y+arc,z,
      rx:-Math.PI/2*(1-p)+pitch*p,ry:yaw*(1-p)+Math.atan2(m[2],m[10])*p,rz:Math.atan2(m[4],m[5])*p
    },draw));
  }

  function heldProp(d,anchors,{heldWeapon:id,pickup}){
    const mage=id==='wand',scale=mage?.50:.46;
    function draw(){
      if(pickup)anchors.approach=d.point([0,0,0]);
      d.group({y:mage?-.56:-.36},()=>{
        const model={time:0,inkFace:false};
        window.HellModels.draw(d,id,model);
        anchors.tip=window.HellModels.meetingPoint(d,id,model);
      });
    }
    anchors.hold(()=>d.group({rx:.12,rz:mage?.19:.47,sx:scale,sy:scale,sz:scale},()=>{
      anchors.hand=d.point([0,0,0]);
      if(pickup)pickupFlight(d,pickup,draw);
      else draw();
    }));
  }

  function bodyParts(d,parts,opt={},partAnchors){
    if(!parts?.length)return;
    const frame=opt.frame??(parts.includes('torso')?bodyFrame:partFrame(idOf(opt.form)??(opt.player?'wand':'sword')));
    const open=1-(opt.joint??Number(frame===bodyFrame));
    for(const id of parts){
      const joint=socketPose(id,{...opt,frame});
      if(joint)d.group(joint,()=>{
        const anchors=bodyPart(d,id,opt.player,opt);
        if(partAnchors)partAnchors[id]=anchors;
        seamCollar(d,id,opt.player,open);
        if(!opt.restored)partTell(d,id,opt,anchors);
        if(id==='rightArm'&&(opt.heldWeapon==='sword'||opt.heldWeapon==='wand'))heldProp(d,anchors,opt);
      });
    }
    if(fullSet(parts)&&!opt.restored){
      const {x,y,z}=frame.torso,t=opt.lowMotion?0:opt.time??0;
      d.group({x,y:y+.018*Math.sin(t*3),z,sx:frame.rx,sz:frame.rz},()=>{
        d.ring(0,0,0,1.25,.012,aura,'xz',24);
      });
    }
    const flex=opt.dockFlex;
    if(flex?.id==='torso'&&parts.includes('torso')){
      const {x,y,z}=frame.torso,p=flex.power,wave=(opt.time??0)*2.6%1;
      d.group({x,y,z},()=>{
        d.ring(0,0,0,.20+.16*wave,.012*p*(1-wave),{color:'#fff1b8',emissive:p},'xz',24);
        d.ring(0,0,0,.24+.04*p,.008*p,aura,'xy',24);
      });
    }
  }

  function withPartSocket(scene,form,o,id,draw){
    const rig=heroPose(scene,idOf(form),o);
    if(id==='head'){inRig(scene.ink,rig,()=>scene.ink.group(rig.head,draw));return;}
    const socket=socketPose(id,rig.limbs);
    if(socket)inRig(scene.ink,rig,()=>inJoints(scene.ink,model(idOf(form)),rig,()=>scene.ink.group(socket,draw)));
  }

  const trimAnchors=new WeakMap();
  function formTrim(d,asset,id,level,player){
    let anchors=trimAnchors.get(asset);
    if(!anchors){
      const [x,y]=faceWindows[id];
      const span=Math.max(...asset.vertices.map(p=>Math.abs(p[0])));
      anchors=[-1,1].map(side=>[0,1,2].map(i=>{
        const cy=Math.max(.12,y-.235-i*.071),cx=x+side*span*.68;
        return asset.vertices.reduce((best,p)=>{
          const merit=v=>Math.abs(v[0]-cx)*1.2+Math.abs(v[1]-cy)*3.8-v[2]*.30;
          return merit(p)<merit(best)?p:best;
        });
      }));
      trimAnchors.set(asset,anchors);
    }
    const crown=player?'#78ead6':'#ffd588';
    for(let i=0;i<level;i++){
      const [x,y,z]=anchors[player?1:0][i];
      d.ball(x,y,z+.012,.031,.032,.021,{color:'#8d573a',emissive:.09},0);
      d.ball(x,y,z+.030,.021,.021,.013,{color:crown,emissive:.48},0);
    }
  }

  function clinkPoint(scene,form,o={}){
    const rig=heroPose(scene,form,o),d=scene.ink;
    let point;
    inRig(d,rig,()=>d.group(rig.head,()=>d.group(bounds(rig.starter),()=>
      d.group({sx:.5,sy:.5,sz:.5},()=>{point=window.HellModels.meetingPoint(d,rig.starter,rig.weapon);}))));
    return point;
  }

  function facePoint(scene,form,o={}){
    const id=idOf(form),asset=model(id),d=scene.ink;
    const rig=heroPose(scene,id,o),{starter,weapon,size}=rig;
    let point;
    inRig(d,rig,()=>d.group(rig.head,()=>{
      if(o.humanHead){
        point=d.point(playerSkin(rig.player).facePoint({...o,...rig.limbs,mood:rig.mood,face:rig.face!==false}));
      }
      else d.group(bounds(asset?id:starter),()=>{
        if(asset)point=d.point(surfaceFace(id,asset).point);
        else d.group({sx:.5,sy:.5,sz:.5},()=>{point=window.HellModels.facePoint(d,starter,weapon);});
      });
    }));
    const ray=point.map((value,i)=>value-scene.eye[i]);
    const length=Math.hypot(...ray)||1;
    const inset=Math.min(length*.1,.025*size)/length;
    return point.map((value,i)=>value-ray[i]*inset);
  }

  function drawFace(scene,o={}){
    const {player=0,x=0,y=0,z=0,size=.42,mood='idle',rise=0,billboard=true,rx=0,ry=0,rz=0}=o;
    if(!(size>0))return;
    const d=scene.ink,half=size/2,origin=[x,y+rise,z];
    const quad=[[-half,-half,0,1],[half,-half,1,1],[half,half,1,0],[-half,half,0,0]];
    const vertices=quad.map(([u,v,s,t])=>[u,v,0,s,t]);
    const stamp=p=>d.decal([p[0],p[1],p[2],p[0],p[2],p[3]],window.HellModels.faceTile(player,mood),o.lowMotion?0:o.time);
    if(!billboard){
      d.group({x,y:y+rise,z,rx,ry,rz},()=>stamp(vertices));
      return;
    }
    const a=Math.cos(rz),b=Math.sin(rz),{r,up}=scene;
    stamp(quad.map(([u,v,s,t])=>[...origin.map((value,i)=>value+r[i]*(u*a-v*b)+up[i]*(u*b+v*a)),s,t]));
  }

  const tau=Math.PI*2;
  const parchment='#ffebbb',violet='#efaafc',aqua='#a0f9de';
  const light=(color,emissive=.58)=>({color,emissive});
  const arc=(n,draw)=>Array.from({length:n},(_,i)=>draw(i,i*tau/n));

  function witchRig(scene,o){
    const {x=0,y=0,z=0,size=3,time=scene.time??0,action=0,rx=0,ry=0,rz=0,billboard=true}=o;
    const low=!!(o.lowMotion??window.HellDisplay?.lowMotion??window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);
    const t=low?0:time,cast=clamp(Number(action)||0,0,1);
    const yaw=ry+(billboard?Math.atan2(scene.eye[0]-x,scene.eye[2]-z):0);
    const root={x,y,z,rx,ry:yaw,rz,sx:size,sy:size,sz:size};
    return {root,t,cast,skin:window.HellWitchSkin.pose(o,t,cast,low)};
  }

  function witchAnchors(scene,pose={}){
    const d=scene.ink,{root,skin}=witchRig(scene,pose);
    const world=point=>d.point(point);
    let anchors;
    d.group(root,()=>{
      anchors={hands:skin.hands.map(world),eyes:world(skin.eyes),head:world(skin.head),face:skin.face.map(world)};
    });
    return anchors;
  }

  function witchStar(d,x,y,z,r,color){
    const points=arc(8,(i,a)=>{
      const k=r*(i%2?.26:1),u=k*.76*Math.sin(a),v=k*Math.cos(a);
      return [x+u,y+v,z];
    });
    points.unshift([x,y,z]);
    d.mesh(points,arc(8,i=>[0,1+i,1+(i+1)%8]),light(color,.77),false);
  }

  function witchOrbit(d,t,cast){
    const n=6;
    for(let i=0;i<n;i++){
      const a=i*tau/n+t*.57+.68*cast,r=.316+cast*.078,phase=a*2+t*.32;
      d.group({x:Math.sin(a)*r,y:.46+.10*Math.sin(phase)-.06*Math.cos(a)+.035*cast,
        z:Math.cos(a)*r*.64,ry:t*.65+i*.71},()=>{
        const glow=i%2?light(violet,.72):light(aqua,.69);
        if(i%2){
          const rune=[[0,.026,0],[.021,0,0],[0,-.026,0],[-.021,0,0],[0,.026,0]];
          d.line(rune,.0027,glow,4);
          d.tube([-.016,0,.001],[.016,0,.001],.0023,.0023,glow,4);
        }else{
          d.ball(0,0,0,.013,.013,.013,glow,1);
          witchStar(d,0,0,.014,.023,parchment);
        }
        witchStar(d,.025,-.028,.010,.007,violet);
      });
    }
  }

  function witchHalo(scene,pose,tint,power,time=0,openings=0){
    const {x,y,z,size}=pose,radius=size*.424;
    const center=[x,y+size*.56,z].map((v,i)=>v+scene.f[i]*size*.39);
    const arc=(r,a)=>center.map((v,i)=>v+r*(scene.r[i]*Math.sin(a)+scene.up[i]*Math.cos(a)));
    const d=scene.ink;
    const backing=Array.from({length:33},(_,i)=>arc(radius*.96,i*tau/32));
    d.mesh([center,...backing],backing.slice(1).map((_,i)=>[0,i+1,i+2]),light('#202b38',.22),false);
    for(let i=0;i<6;i++){
      const a=(i+.12)*tau/6+time*.14,b=a+tau/6*.76;
      const broken=i<openings;
      const edge=broken?'#6b4a53':tint;
      d.line(Array.from({length:9},(_,j)=>arc(radius,a+(b-a)*j/8)),size*(broken?.003:.0055),light(edge,.55+power*.25),4);
      const m=(a+b)/2;
      if(broken)continue;
      d.line([arc(radius*1.01,m-.065),arc(radius*1.13,m),arc(radius*1.01,m+.065),arc(radius*.935,m),
        arc(radius*1.01,m-.065)],size*.004,light(parchment,.70),4);
    }
    d.line(Array.from({length:33},(_,i)=>arc(radius*.87,i*tau/32)),size*.0028,light(tint,.33+power*.26),4);
  }

  function witch(scene,o={}){
    if(o.size!==undefined&&!(o.size>0))return false;
    const {root,skin,t,cast}=witchRig(scene,o),d=scene.ink;
    if(o.shadow&&!scene.canShadow)scene.shadow(root.x,root.z,root.sx*.25,root.sx*.17,o.y??0);
    d.group(root,()=>{
      skin.draw(d);
      witchOrbit(d,t,cast);
    });
    return true;
  }

  window.HellDemoModels3D=Object.freeze({hero,humanHead,witch,witchHalo,witchAnchors,prop,face:drawFace,facePoint,clinkPoint,faceSize,bounds,chamberSize,bodyParts,bodyPart,partThumb,withPartSocket,buffTints});
})();
