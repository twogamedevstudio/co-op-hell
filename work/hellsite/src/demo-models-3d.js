(() => {
  'use strict';

  // Front UV windows: center, width, height and the back of the receiving surface.
  const faceWindows={
    magnet:[0,.685,.42,.294,.167],drum:[0,.438,.43,.32,.465],pan:[0,.60,.376,.28,.129],umbrella:[0,.69,.427,.258,.448],
    pickaxe:[-.127,.906,.145,.125,.017],cart:[0,.665,.39,.30,.23],lantern:[0,.376,.365,.302,.139],
    crystal:[.012,.527,.283,.283,.12],rope:[0,.296,.343,.259,.30],hammer:[.028,.809,.286,.286,.012],
    anvil:[0,.697,.39,.29,.09],bellows:[-.143,.388,.402,.298,.301],tongs:[.01,.462,.168,.133,.008],
    bucket:[0,.322,.354,.273,.300],key:[-.003,.717,.108,.126,.026],shield:[0,.534,.401,.303,.158],
    torch:[0,.583,.157,.178,.022],chain:[.024,.816,.068,.068,.054],barrel:[0,.466,.353,.27,.334],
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
  const moodTiles={idle:0,action:1,win:2,lose:3};
  const outlineEdges=new WeakMap();
  const propBounds=new WeakMap();
  const facePatches=new WeakMap();
  const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
  const idOf=form=>typeof form==='string'?form:form?.id;
  const model=id=>window.HellDemoMeshes?.[id];
  const playable=new Set('sword wand barrel rope lantern bucket hammer pickaxe shield crystal torch key'.split(' '));
  const squat=new Set(['bellows','magnet','drum','pan','umbrella']);
  const levelOf=form=>clamp(Math.floor(Number(form?.level)||0),0,3);
  const faceTile=(player,mood)=>(player===1?4:0)+(moodTiles[mood]??0);
  const faceSize=(form,size=1)=>{
    const id=idOf(form),w=faceWindows[id],{sx,sy}=bounds(form);
    return size*Math.sqrt((w?w[2]*w[3]:id==='wand'?.39*.32/4:.35*.305/4)*sx*sy);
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
    const [x,y,w,h,back]=faceWindows[id],left=x-w*.5,top=y+h*.5;
    const planes=[[0,left,1],[0,left+w,-1],[1,top-h,1],[1,top,-1],[2,back,1]];
    const vertices=[],body=asset.vertices.map(point=>point.map(Math.fround));
    let centerZ=back;
    for(const face of asset.faces)for(let i=1;i+1<face.length;i++){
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
      snap=ease((t-.34)/.24)*(1-ease((t-.62)/.38));
      tail=Math.sin(Math.PI*ease((t-.62)/.38));
      spin=ease((t-.34)/.58);
    }else if(motion==='charge'||motion==='fill'||motion==='guard'||o.held&&!motion){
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
    const strength=clamp(Math.abs(Number(moving))||(motion==='move'||facingYaw(movement)!==undefined?1:0),0,1);
    const hit=clamp(Number(action)||0,0,1),acting=hit||held||motion&&motion!=='idle'&&motion!=='move';
    const mood=o.mood||(typeof face==='string'?face:acting?'action':'idle');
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
    const phase=time*(tempo+3*strength)+player*1.65,step=low?0:Math.sin(phase),bounce=Math.abs(step);
    const arc=Math.pow(bounce,.72),land=Math.pow(1-bounce,3);
    const [pitch,turn,lean,rise,press,lunge]=anchored?[0,0,0,0,0,0]:actionPose(id,{...o,time},hit,player?1:-1);
    // Limbs and a torso make the body taller, so its hop needs a higher floor to read as the same bounce.
    const lively=parts.length>0&&!anchored;
    const springy=lively?Math.max(spring,.15)*(assembled?1.3:1.15):spring,sway=lively?Math.max(rock,.17):rock;
    const hop=low?0:clamp(Number(o.hop)||0,0,1),jolt=low?0:clamp(Number(o.squash)||0,-.5,.5);
    const lift=anchored?size*.34*hop:size*(springy*((lively?.08:.16)+arc*(.17+.7*strength))+rise);
    const squash=jolt+(anchored?0:strength*(.13*land-.05*arc*arc)+press);
    const cameraYaw=billboard?Math.atan2(scene.eye[0]-x,scene.eye[2]-z):0;
    const delta=(heading??cameraYaw)-cameraYaw;
    const aim=billboard?Math.atan2(.70*Math.sin(delta),1+.70*Math.cos(delta)):delta;
    const yaw=ry+cameraYaw+(billboard?clamp(aim+turn,-1.19,1.19):aim+turn);
    const toward=heading??yaw;
    const roll=actions[id]==='roll'&&!anchored&&model(id)?(assembled?frame.torso.y:bounds(id).midY)*size:0;
    const transform={x:x+lunge*size*Math.sin(toward),y:y+lift+roll+stand,z:z+lunge*size*Math.cos(toward),
      rx:rx+pitch+(anchored?0:.08*step*strength),ry:yaw,
      rz:rz+lean+(anchored?0:sway*step*(.15+.85*strength)),sx:1+squash,sy:1-squash,sz:1+squash};
    const weapon={size,billboard:false,face:mood,inkFace:face!==false,shadow:false,action:hit,held,pose,time,player,winMix:o.winMix};
    const limbs={player,frame,time,phase,strength:anchored?0:strength,action:hit,held,motion,heldWeapon:o.heldWeapon,highFive:o.highFive,restored:o.humanHead,
      actionPhase:o.actionPhase,lowMotion:low,jump:o.jump??o.hop??o.airborne,boarded:o.boarded,dockFlex:flexOf(o,low),joint};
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
        if(o.humanHead)drawHumanHead(scene,player,mood,face!==false,{...o,time:limbs.time,lowMotion:limbs.lowMotion});
        else d.group(bounds(asset?id:starter),()=>{
          if(asset){
            d.asset(asset);
            if(level>0)formTrim(d,asset,id,level,player);
            if(face!==false)d.decal(surfaceFace(id,asset).vertices,faceTile(player,mood));
          }else scene.hero(starter,{...weapon,size:1,level});
        });
      });
      if(!onlyHead&&parts.length)inJoints(d,asset,rig,()=>bodyParts(d,parts,{...limbs,restored:o.humanHead}));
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
  const headId=player=>player?'mage_head':'swordsman_head';
  const headInk=[
    {y:-.07714,z:.103883+.003,size:.14364},
    {y:-.0922905,z:.093109+.003,size:.128743},
  ];
  // Layered face plates share their origins with Blender and the Unity prefab builder.
  // Gaze, mouth, hat follow-through and individual locks remain independent of root motion.
  function castHead(scene,index,o){
    const d=scene.ink, key=['swordsman','mage','witch'][index], eye=[-.053,-.055,.012][index];
    const t=o.time??0, low=!!o.lowMotion, hit=o.action??0, drift=low?0:Math.sin(t*3.15+index);
    const get=part=>model(key+'_'+part);
    const surprise=o.expression==='shock'||o.mood==='lose', win=o.mood==='win';
    const open=low?1:o.open??1-.93*Math.max(0,1-Math.abs((t+.64*index)%3.57-2.7)/.09);
    const squint=o.expression==='hurt'?.21:surprise?1.11:index===2&&!o.speaking?.84:1;
    const laugh=o.speaking||surprise||win||o.mood==='action';
    const bodyPaint={emissive:.17};
    if(index)for(const s of [-1,1]){
      d.group({rz:s*(.035*drift+.048*hit),rx:(low?0:.055*Math.sin(t*2.43+s))+.055*hit},
        ()=>d.asset(get(s<0?'hairL':'hairR'),bodyPaint));
    }
    d.asset(get('head'),bodyPaint);
    if(index)d.group({rz:.034*drift-hit*.033,rx:-.036-.038*drift+.035*hit},()=>d.asset(get('hat'),bodyPaint));
    if(o.face===false)return;
    const flat={emissive:.52};
    d.group({x:clamp(o.gaze??0,-1,1)*.005,y:eye,sy:Math.max(.07,open*squint)},()=>d.asset(get('eyes'),flat));
    const wave=low?0:(o.voice??0)*.35;
    d.group({y:eye-.05,sx:surprise?.64:1,sy:surprise?1.48:1+wave},()=>d.asset(get(laugh?'laugh':'smile'),flat));
  }
  function drawHumanHead(scene,player,mood,face,pose={}){
    if(model('swordsman_eyes'))return castHead(scene,player,{...pose,mood,face});
    const d=scene.ink,mesh=model(headId(player)),stamp=headInk[player];
    if(mesh)d.asset(mesh);
    else{
      d.box(0,-.05,0,.24,.28,2*(stamp.z-.003),player?'#ffe0c1':'#f4c29a');
      d.ball(0,.082,-.014,.143,.115,.112,player?'#efc050':'#30222c',1);
    }
    if(face)drawFace(scene,{...stamp,player,mood,billboard:false});
  }
  function humanHead(scene,player,o={}){
    const {x=0,y=0,z=0,size=1,rx=0,ry=0,rz=0,face=true,mood=typeof face==='string'?face:'idle',billboard=true}=o;
    const yaw=billboard?Math.atan2(scene.eye[0]-x,scene.eye[2]-z):0;
    scene.ink.group({x,y,z,rx,ry:ry+yaw,rz,sx:size,sy:size,sz:size},()=>drawHumanHead(scene,player,mood,face!==false,o));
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

  function bodyPart(d,id,player){
    const mesh=model((player?'mage_':'swordsman_')+id);
    if(id==='torso')d.tube([0,.19,0],[0,.251,0],.061,.049,player?'#f3b096':'#d58769',10);
    if(mesh){d.asset(mesh);return;}
    const cloth=player?'#327c87':'#a53847',metal=player?'#bbdae6':'#e4b76a';
    if(id==='torso'){
      d.ball(0,0,0,.20,.22,.14,cloth,1);
      d.ball(0,.06,.115,.046,.059,.026,metal,0);
    }else{
      const leg=id.endsWith('Leg'),side=id.startsWith('left')?1:-1;
      const joint=[leg?0:side*.12,-.17,.008],tip=[leg?0:side*.20,leg?-.33:-.28,.027];
      d.ball(0,0,0,.068,.06,.063,metal,0);
      d.tube([0,0,0],joint,.060,.044,cloth,7);
      d.tube(joint,tip,.052,.044,metal,7);
      d.ball(tip[0],tip[1],tip[2]+(leg?.036:0),.058,.05,leg?.095:.055,cloth,0);
    }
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
    if(model((player?'mage_':'swordsman_')+id))partThumbs.set(key,url);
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
    const move=low||opt.boarded?0:opt.strength??0,bounce=Math.abs(swing);
    const arc=Math.pow(bounce,.72)*move,land=Math.pow(1-bounce,3)*move;
    if(id.endsWith('Leg')){
      if(opt.highFive!=null){
        const back=(opt.player===1)===(side>0);
        return {...f,rx:(back?.86:-.28)*tuck,rz:side*(.085+(back?.53:.115)*tuck)};
      }
      const kick=own*(.35+.75*Math.max(0,pump));
      return {...f,rx:.95*stride-1.05*tuck-.30*arc-kick,rz:side*(.04+.13*arc+.05*land+.16*own)};
    }
    const busy=Number.isFinite(opt.actionPhase)?Math.sin(Math.PI*clamp(opt.actionPhase,0,1))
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
      // Present the recovered prop first. Let the free arm counterbalance the torso.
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

  function partTell(d,id,opt){
    const low=opt.lowMotion,t=low?0:opt.time??0,kind=partKind(id),color=buffTints[kind];
    const fresh=opt.dockFlex?.id===id?opt.dockFlex.power:0;
    if(kind==='leg'){
      const run=low?0:clamp(Number(opt.strength)||0,0,1);
      d.ring(0,-.292,.02,.056+.012*fresh,.007+.004*run+.006*fresh,{color,emissive:.5+.35*run+.4*fresh},'xz',14);
      if(run>.3)for(const k of [-1,1])d.line([[k*.032,-.335,-.05],[k*.032,-.325,-.05-.15*run]],.006*run,{color,emissive:.85},4);
    }else if(kind==='arm'){
      const side=id.startsWith('left')?1:-1,busy=Math.max(fresh,clamp(Number(opt.action)||0,0,1));
      d.group({x:side*.112,y:-.212,z:.062,rz:side*.49},()=>
        d.ring(0,0,0,.05+.012*busy,.0065+.006*busy,{color,emissive:.45+.55*busy},'xz',14));
    }else{
      const pulse=.5+.5*Math.sin(t*2.2);
      d.ball(0,-.03,.142,.024+.01*fresh,.024+.01*fresh,.011,{color,emissive:.6+.3*pulse},0);
      d.ring(0,-.03,.14,.04+.02*fresh,.0045+.004*fresh,{color,emissive:.5+.5*fresh},'xy',16);
    }
  }

  function bodyParts(d,parts,opt={}){
    if(!parts?.length)return;
    const frame=opt.frame??(parts.includes('torso')?bodyFrame:partFrame(idOf(opt.form)??(opt.player?'wand':'sword')));
    const open=1-(opt.joint??Number(frame===bodyFrame));
    for(const id of parts){
      const joint=socketPose(id,{...opt,frame});
      if(joint)d.group(joint,()=>{
        const salute=opt.highFive!=null&&id===(opt.player?'rightArm':'leftArm')&&
          model(opt.player?'mage_salute':'swordsman_salute');
        if(salute)d.asset(salute);else bodyPart(d,id,opt.player);
        seamCollar(d,id,opt.player,open);
        if(id==='torso'&&!opt.player&&model('swordsman_scarf')){
          const time=opt.lowMotion?0:opt.time;
          d.group({rz:.07*Math.sin(time*5)+.14*opt.strength,ry:.08*Math.cos(time*3.4)},()=>d.asset(model('swordsman_scarf')));
        }
        if(!opt.restored)partTell(d,id,opt);
        if(id==='rightArm'&&(opt.heldWeapon==='sword'||opt.heldWeapon==='wand')){
          const x=opt.player?-.151:-.143,z=opt.player?.043:.079;
          d.group({x,y:-.257,z,rx:.28,rz:.37,sx:.46,sy:.46,sz:.46},()=>
            d.group({y:-.32},()=>window.HellModels.draw(d,opt.heldWeapon,{time:0,inkFace:false})));
        }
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
      if(o.humanHead){const {y,z}=headInk[rig.player];point=d.point([0,y,z]);}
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
    const stamp=p=>d.decal([p[0],p[1],p[2],p[0],p[2],p[3]],faceTile(player,mood));
    if(!billboard){
      d.group({x,y:y+rise,z,rx,ry,rz},()=>stamp(vertices));
      return;
    }
    const a=Math.cos(rz),b=Math.sin(rz),{r,up}=scene;
    stamp(quad.map(([u,v,s,t])=>[...origin.map((value,i)=>value+r[i]*(u*a-v*b)+up[i]*(u*b+v*a)),s,t]));
  }

  const tau=Math.PI*2;
  const velvet=['#241331','#612670','#441959','#251334','#6a2a81','#9556ad'];
  const satin=['#702884','#e3a7ef','#8b3b9c','#39234e'];
  const gold='#f5c584',antique='#ac7760',parchment='#ffebbb',violet='#efaafc',aqua='#a0f9de';
  const skin='#f9cabe',shadowSkin='#b67b87',shadowHair='#a47083',silverHair='#ecd4bb',lightHair='#fff0d5';
  const ink='#351d34';
  const light=(color,emissive=.58)=>({color,emissive});
  const arc=(n,draw)=>Array.from({length:n},(_,i)=>draw(i,i*tau/n));
  const add=(a,b,k=1)=>a.map((v,i)=>v+b[i]*k);
  const shift=([x,y,z])=>({x,y,z});
  const speechPoint=[.006,-.038,.122],eyePoint=[0,.012,.132];
  const faceFrame=[[-.126,-.106,.075],[.126,-.106,.075],[-.148,.099,.090],[.148,.099,.090]];

  function witchRig(scene,o){
    const {x=0,y=0,z=0,size=3,time=scene.time??0,action=0,rx=0,ry=0,rz=0,billboard=true}=o;
    const low=o.lowMotion??(window.HellDisplay?.lowMotion??window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)??false;
    const t=low?0:time,cast=clamp(Number(action)||0,0,1),wave=Math.sin(t*3.8);
    const expression=o.expression??(cast>=.48?'cast':'smirk');
    const scan=expression==='scan',shock=expression==='shock',hurt=expression==='hurt';
    const strain=clamp(o.strain??0,0,1);
    const gaze=clamp(o.gaze??(scan?Math.sin(t*3.6):.29*Math.sin(t*1.65)-ry),-1,1);
    const speaking=o.speaking===true,voice=speaking&&!low?Math.sin(t*22)**2:0;
    const open=low?1:1-.94*Math.max(0,1-Math.abs((t+.71)%3.73-1.86)/.11);
    const yaw=ry+(billboard?Math.atan2(scene.eye[0]-x,scene.eye[2]-z):0);
    const root={x,y:y+size*(.023+.018*wave+.034*cast),z,
      rx:rx-.06*cast,ry:yaw+.09*Math.sin(t*2.6)+.10*cast,rz:rz+.035*wave-.10*cast,
      sx:size,sy:size,sz:size};
    const head={y:.665,z:.048,rx:-.09-.10*Number(shock)-.11*Number(hurt)+.08*cast,ry:gaze*.22,
      rz:scan?-.07*gaze:.055+.025*wave};
    const reach=cast+.24*Number(shock);
    const arms=[
      {shoulder:[.135,.541,0],elbow:[.235,.445+.041*reach,.032+.034*reach],
        wrist:[.276+.030*reach,.505+.101*reach,.111+.098*reach+.010*wave],
        pitch:-.23-.87*reach,roll:-.76+.71*reach},
      {shoulder:[-.135,.541,0],elbow:[-.227,.437-.020*cast,.019],
        wrist:[-.276-.043*cast,.449+.030*cast+.009*wave,.115+.021*cast],
        pitch:.10+.32*cast,roll:.19-.22*cast},
    ];
    return {root,head,arms,expression,gaze,cast,t,open,voice,speaking,strain};
  }

  const palmPoint=[0,.034,.011];
  const gripPoint=[0,.023,.017];
  function witchAnchors(scene,pose={}){
    const d=scene.ink,{root,head,arms}=witchRig(scene,pose);
    let hands,eyes,mouth,face;
    d.group(root,()=>{
      hands=arms.map(({wrist,pitch,roll},i)=>{
        let hand;
        d.group({...shift(wrist),rx:pitch,rz:roll},()=>{hand=d.point(i===0?palmPoint:gripPoint);});
        return hand;
      });
      d.group(head,()=>{
        eyes=d.point(eyePoint);mouth=d.point(speechPoint);
        face=faceFrame.map(point=>d.point(point));
      });
    });
    return {hands,eyes,head:mouth,face};
  }

  function witchLoft(d,levels,colors,n=16){
    const points=levels.flatMap(([y,w,h,x=0,z=0])=>arc(n,(_,a)=>[x+w*Math.sin(a),y,z+h*Math.cos(a)]));
    const faces=colors.map(()=>[]);
    for(let j=0;j<levels.length-1;j++)for(let i=0;i<n;i++){
      const p=j*n+i,q=j*n+(i+1)%n;
      faces[(i+(i>>1))%colors.length].push([p,q,q+n,p+n]);
    }
    faces[0].push(arc(n,i=>n-1-i),arc(n,i=>points.length-n+i));
    faces.forEach((f,i)=>d.mesh(points,f,colors[i],false));
  }

  function witchRibbon(d,path,widths,base,edge,trim){
    const rows=path.map(([x,y,z],i)=>{
      const a=path[Math.max(0,i-1)],b=path[Math.min(path.length-1,i+1)];
      const dx=b[0]-a[0],dy=b[1]-a[1],w=widths[i]/Math.hypot(dx,dy);
      return [[x+dy*w,y-dx*w,z],[x,y,z+widths[i]*.45],[x-dy*w,y+dx*w,z-.002]];
    });
    const points=rows.flat(),left=[],right=[];
    for(let i=0;i<rows.length-1;i++){
      const j=i*3;
      left.push([j,j+3,j+4,j+1]);right.push([j+1,j+4,j+5,j+2]);
    }
    d.mesh(points,left,base,false);d.mesh(points,right,edge,false);
    if(trim)d.line(rows.map(row=>row[1]),.0025,trim,4);
  }

  function witchJewel(d,[x,y,z],w,h,depth,color){
    const vertices=[[x,y+h,z],[x+w,y,z],[x,y-h,z],[x-w,y,z],
      [x-w*.16,y+h*.11,z+depth],[x,y,z-depth*.66]];
    d.mesh(vertices,[[0,4,1],[1,4,2],[2,4,3],[3,4,0],[0,1,5],[1,2,5],[2,3,5],[3,0,5]],color,false);
    d.mesh([vertices[0],vertices[4],vertices[3]],[[0,1,2]],light('#f4e3ff',.83),false);
  }

  function witchStar(d,x,y,z,r,color,horizontal=false){
    const points=arc(8,(i,a)=>{
      const k=r*(i%2?.26:1),u=k*.76*Math.sin(a),v=k*Math.cos(a);
      return horizontal?[x+u,y,z+v]:[x+u,y+v,z];
    });
    points.unshift([x,y,z]);
    d.mesh(points,arc(8,i=>[0,1+i,1+(i+1)%8]),light(color,.77),false);
  }

  function witchHat(d,t,cast){
    const brim=(a,r,layer=0)=>{
      const c=Math.cos(a),curl=.015*Math.sin(a*2-.5)+.027*c+.051*Math.sin(a-.55)**2;
      return [.271*r*Math.sin(a),.122+r*r*curl+layer,.011+.193*r*c];
    };
    const n=32,bands=[.40,.60,.83,1];
    for(const [layer,colors] of [[-.010,['#673850','#9b536e','#ab657b']], [0,['#345464','#1c374b','#294a5a']]]){
      const rows=bands.flatMap(r=>arc(n,(_,a)=>brim(a,r,layer)));
      colors.forEach((c,j)=>d.mesh(rows,arc(n,i=>{
        const p=j*n+i,q=j*n+(i+1)%n;
        return layer?[p,q,q+n,p+n]:[p,p+n,q+n,q];
      }),c,false));
    }
    const seam=arc(n+1,i=>brim(i*tau/n,1,-.004));
    d.line(seam,.005,light(gold,.45),4);
    for(let i=0;i<18;i++){
      const a=i*tau/18,r=i%2?.69:.87;
      witchStar(d,...brim(a,r,-.011),i%3?.009:.016,i%2?parchment:violet,true);
      witchStar(d,...brim(a,1-r*.38,.002),i%3?.007:.012,gold,true);
    }
    const wobble=.026*Math.sin(t*4.4-.5)+.035*cast;
    witchLoft(d,[[.113,.119,.103,0,-.008],[.166,.104,.086,-.007,-.013],
      [.230,.078,.068,-.024,-.020],[.285,.058,.052,-.060,-.024],
      [.322,.038,.038,-.104-wobble*.27,-.024],[.333+wobble*.26,.024,.025,-.150-wobble*.60,-.019],
      [.303+wobble,.0009,.0009,-.224-wobble,-.009]],velvet,14);
    witchLoft(d,[[.132,.122,.106,-.002,-.007],[.161,.112,.094,-.006,-.011],
      [.169,.110,.092,-.008,-.013]],[gold,'#994b65','#b46579'],16);
    d.group({x:.008,y:.149,z:.105,rz:-.13},()=>{
      d.line([[-.035,-.017,0],[.033,-.017,0],[.039,.013,0],[.030,.023,0],[-.031,.023,0],
        [-.039,.013,0],[-.035,-.017,0]],.0045,gold,5);
      witchJewel(d,[.003,.003,.005],.016,.023,.011,light(aqua,.74));
    });
    d.tube([-.224-wobble,.304+wobble,-.009],[-.226-wobble,.278+wobble,-.006],.002,.002,gold,4);
    witchJewel(d,[-.226-wobble,.268+wobble,-.003],.009,.012,.006,light(violet));
  }

  function cheekWidth(y){
    return 1-.33*clamp((.014-y)/.112,0,1);
  }

  function faceDepth(x,y){
    return .103*Math.sqrt(Math.max(0,1-(x/(.110*cheekWidth(y)))**2-((y-.018)/.113)**2));
  }

  function faceInk(d,shape,color,lift=.003){
    const middle=shape.reduce((p,q)=>add(p,q,1/shape.length),[0,0]);
    const point=([x,y])=>[x,y,faceDepth(x,y)+lift];
    const rim=shape.flatMap((a,i)=>[a,add(a,add(shape[(i+1)%shape.length],a,-1),.5)]).map(point);
    d.mesh([point(middle),...rim],rim.map((_,i)=>[0,i+1,1+(i+1)%rim.length]),light(color,.62),false);
  }

  function witchHead(d,rig){
    const {expression,gaze,t,open,voice,speaking,strain}=rig;
    const shock=expression==='shock',hurt=expression==='hurt',cast=expression==='cast'||expression==='rage',scan=expression==='scan';
    d.ball(0,.046,-.042,.120,.119,.102,shadowHair,2);
    const n=24,rows=14;
    const mask=Array.from({length:rows+1},(_,j)=>arc(n,(_,a)=>{
      const b=Math.PI*(.001+.998*j/rows),y=.018+Math.cos(b)*.113,r=Math.sin(b);
      return [Math.sin(a)*.110*r*cheekWidth(y),y,Math.cos(a)*.103*r];
    })).flat();
    const quads=mask.slice(n).map((_,i)=>{
      const after=(i+1)%n===0?i+1-n:i+1;
      return [i,after,after+n,i+n];
    });
    d.mesh(mask,quads,light(skin,.36),false);
    d.tube([0,-.124,-.012],[0,-.060,-.002],.039,.044,shadowSkin,10);
    for(const s of [-1,1]){
      d.ball(s*.096,-.004,-.010,.018,.026,.021,shadowSkin,1);
      for(let i=0;i<4;i++){
        const drift=(.013+.004*i)*Math.sin(t*3.7+i*.92+s),x=s*(.107+i*.013),z=.034-i*.028;
        witchRibbon(d,[[s*(.066+i*.013),.124-i*.005,z-.004],[x,.052,z-.014],
          [x*1.04,-.054,z-.010],[x*1.28+drift,-.148-i*.019,z-.014],
          [x*(1.13+i*.16)+drift*2,-.239-i*.016,z-.065-i*.01]],
        [.018,.020,.025,.020,.001],i%2?silverHair:shadowHair,i%2?lightHair:silverHair);
      }
      d.ring(s*.106,-.050,.058,.017,.0028,gold,'xy',10);
      witchJewel(d,[s*.109,-.078,.061],.009,.015,.008,light(aqua));
      const blink=open*(hurt?.22:1),lid=(shock?.017:cast?.011:.014)*blink;
      const eye=points=>points.map(([x,y])=>[s*(.046+x),.024+y+x*(cast?.40:.23)]);
      faceInk(d,eye([[-.031,-.002],[-.017,lid*.67+.004],[.004,lid+.005],[.026,lid*.54+.004],
        [.040,.010],[.030,-.004],[.012,-lid*.67-.005],[-.012,-lid*.55-.004]]),ink);
      if(blink>.25){
        faceInk(d,eye([[-.026,-.001],[-.011,lid*.77],[.010,lid*.85],[.025,lid*.34],[.021,-lid*.45],
          [.001,-lid*.66],[-.016,-lid*.49]]),'#fff3e6',.0048);
        const iris=.001+s*gaze*.009;
        faceInk(d,eye(arc(12,(_,a)=>[iris+.010*Math.cos(a),.001+lid*.76*Math.sin(a)])),strain>.5?'#c43b64':'#367f74',.0065);
        faceInk(d,eye(arc(8,(_,a)=>[iris+.0045*Math.cos(a),.001+lid*.61*Math.sin(a)])),ink,.0073);
        faceInk(d,eye(arc(6,(_,a)=>[iris-s*.004+.0030*Math.cos(a),lid*.34+.0030*Math.sin(a)])),'#fff5e8',.008);
      }
      const brow=shock?.028:scan&&s*gaze>.1?.024:.016;
      faceInk(d,eye([[-.030,brow+(cast?0:.004)],[-.007,brow+.017],[.013,brow+.018],
        [.031,brow+.010],[.009,brow+.011],[-.014,brow+.007]]),'#855266');
      faceInk(d,[[s*.043,-.018],[s*.064,-.013],[s*.082,-.014],[s*.069,-.023],[s*.053,-.025]],'#db9291',.0022);
    }
    witchRibbon(d,[[-.031,.131,.025],[-.016,.120,.082],[-.052,.107,.087],[-.090,.083,.057],[-.111,.055,.026]],
      [.027,.029,.023,.012,.001],silverHair,lightHair);
    witchRibbon(d,[[-.027,.128,.027],[.021,.127,.074],[.056,.108,.081],[.091,.078,.052],[.113,.050,.019]],
      [.025,.028,.023,.014,.001],shadowHair,silverHair);
    faceInk(d,[[-.001,.017],[-.013,-.010],[.003,-.017],[.014,-.007],[.005,-.007]],'#d58f8f',.004);
    const wide=shock?.015:cast||scan?.022:.032,lip=(shock?.017:hurt?.004:cast?.009:.005)+(speaking?.008*voice:0);
    const smile=shock||hurt||cast||scan?0:.009;
    const mouth=(u,v)=>[.006+wide*u,-.043+v+u*smile];
    faceInk(d,[mouth(-1,0),mouth(-.41,.55*lip),mouth(.12,.65*lip),mouth(.62,.43*lip),mouth(1,.006),
      mouth(.64,-.63*lip),mouth(.12,-lip),mouth(-.44,-.75*lip)],'#893850',.0048);
    if(!shock&&!hurt)faceInk(d,[mouth(-.63,0),mouth(.58,.001),mouth(.32,-lip*.36),mouth(-.34,-lip*.31)],'#ffe1cf',.006);
    faceInk(d,arc(7,(_,a)=>[.065+.003*Math.cos(a),-.033+.003*Math.sin(a)]),ink,.003);
    witchHat(d,t,rig.cast);
  }

  function witchGown(d,t,cast){
    witchLoft(d,[[.026,.239,.144,0,-.028],[.077,.235,.148,0,-.028],[.212,.178,.127,0,-.023],
      [.346,.126,.099,0,-.011],[.445,.090,.078]],velvet,18);
    witchLoft(d,[[.035,.242,.148,0,-.028],[.049,.242,.149,0,-.028]],[antique,'#593951'],18);
    witchLoft(d,[[.375,.110,.085],[.433,.094,.079],[.499,.116,.096],[.552,.140,.089],
      [.579,.102,.065]],['#893f56','#62334b','#a65666','#412b3e'],16);
    d.tube([0,.555,0],[0,.588,0],.060,.052,ink,12);
    d.tube([0,.583,0],[0,.592,0],.053,.048,gold,12);
    const rows=[.402,.433,.465,.496,.527,.551],profile=[.084,.083,.095,.100,.099,.090];
    const laces=[[],[]];
    rows.forEach((y,i)=>{
      for(const s of [-1,1]){
        const x=s*(.032+.007*Math.sin(i*.65)),z=profile[i];
        d.ball(x,y,z,.0055,.0055,.0045,gold,0);
        laces[s===1?0:1].push([x*(i%2?1:-1),y,z+.005]);
      }
    });
    laces.forEach(line=>d.line(line,.0022,parchment,4));
    witchJewel(d,[0,.563,.093],.019,.024,.012,light('#a46bf1',.51));
    for(const s of [-1,1]){
      const drift=Math.sin(t*3.2+s*.8)*.028;
      const panel=[[s*.058,.444,.068],[s*.084,.351,.104],[s*.100,.232,.123],
        [s*.136+drift,.114,.130],[s*.164+drift,.040,.106]];
      witchRibbon(d,panel,[.016,.023,.038,.043,.032],light('#dca77e',.27),light('#eed6a6',.31),gold);
      witchRibbon(d,[[s*.108,.548,-.025],[s*.163,.416,-.118],[s*.239,.280,-.172],
        [s*.279+drift,.135,-.190-cast*.042],[s*.314+drift*2,.063,-.207-cast*.073]],
      [.020,.024,.032,.025,.001],satin[1],velvet[3],gold);
    }
    const capeRows=[[.562,.133,.074,-.012],[.454,.183,.095,-.039],
      [.299,.236,.123,-.073],[.141,.277,.157,-.106],[.045,.294,.161,-.132]];
    const n=20,cape=capeRows.flatMap(([y,w,h,z],j)=>Array.from({length:n},(_,i)=>{
      const a=.98+i*4.32/(n-1),weight=j/(capeRows.length-1),pleat=Math.cos(a*11)*.014*weight;
      return [(w+pleat)*Math.sin(a)+.045*weight*Math.sin(t*2.7+a),y+weight*weight*(.025*Math.sin(a*3+t*3.1)+.064*cast),
        z+(h+pleat)*Math.cos(a)-cast*.080*weight];
    }));
    const faces=satin.map(()=>[]);
    for(let j=0;j<capeRows.length-1;j++)for(let i=0;i<n-1;i++){
      const q=j*n+i;
      faces[i%satin.length].push([q,q+n,q+n+1,q+1]);
    }
    faces.forEach((f,i)=>d.mesh(cape,f,satin[i],false));
    d.line(cape.slice(-n),.0034,antique,4);
  }

  function witchStaff(d,t,cast){
    const ends=[[-.036,-.372,-.025],gripPoint,[-.029,.280,.007]];
    d.tube(ends[0],ends[1],.009,.013,'#473149',9);
    d.tube(ends[1],ends[2],.013,.017,'#69466a',9);
    for(const u of [-.31,-.15,0,.050,.205,.248]){
      const x=u<0?u*.092:-u*.105,z=.014-Math.abs(u)*.083;
      d.tube([x,u-.005,z],[x,u+.006,z],.016,.016,gold,8);
    }
    d.group({x:-.035,y:.337,z:.009},()=>{
      const n=20;
      for(let i=0;i<n;i++){
        const p=j=>{
          const u=j/n,a=-1.12+u*4.87;
          return [[.076*Math.sin(a),-.080*Math.cos(a),0],.002+.015*Math.sin(u*Math.PI)**.63];
        };
        const [a,r]=p(i),[b,s]=p(i+1);
        d.tube(a,b,r,s,i%4===0?parchment:gold,7);
      }
      d.group({y:.006+.007*Math.sin(t*5),ry:t*1.45},()=>{
        witchJewel(d,[.010,0,0],.029+.010*cast,.046+.010*cast,.027,light('#b880ff',.67+.28*cast));
        witchStar(d,.003,.006,.034,.017,aqua);
      });
    });
  }

  function witchArm(d,arm,staff,t,cast){
    const {shoulder,elbow,wrist,pitch,roll}=arm;
    const cuff=add(elbow,add(wrist,elbow,-1),.81);
    d.ball(...shoulder,.065,.060,.055,velvet[1],1);
    d.tube(shoulder,elbow,.049,.033,velvet[2],10);
    d.ball(...elbow,.035,.033,.033,velvet[2],1);
    d.tube(elbow,cuff,.034,.056,satin[2],10);
    d.tube(cuff,add(cuff,add(wrist,cuff,-1),.19),.057,.056,gold,10);
    d.tube(cuff,wrist,.025,.021,shadowSkin,8);
    d.group({...shift(wrist),rx:pitch,rz:roll},()=>{
      if(staff)witchStaff(d,t,cast);
      d.ball(0,.021,.009,.023,.028,.019,velvet[0],1);
      for(let i=0;i<4;i++){
        const x=(i-1.5)*.011,y=.045+.004*(i===1||i===2);
        const root=[x,.026,.013],joint=staff?[x,y-.013,.036]:[x*1.34,y,.018],
          tip=staff?[x,y-.024,.035]:[x*1.63,y+.017+.009*cast,.013+.017*cast];
        d.tube(root,joint,.0052,.0044,velvet[0],5);
        d.tube(joint,tip,.0045,.0028,velvet[0],5);
        if(!staff)d.ball(...tip,.0034,.005,.0034,violet,0);
      }
      d.tube([-.015,.015,.015],[-.032,.027,staff?.036:.024],.008,.005,velvet[0],5);
      if(!staff)witchJewel(d,palmPoint,.006,.009,.009,light(violet));
    });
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
    const rig=witchRig(scene,o),{root,head,arms,t,cast}=rig,d=scene.ink;
    if(!(root.sx>0))return false;
    if(o.shadow&&!scene.canShadow)scene.shadow(root.x,root.z,root.sx*.25,root.sx*.17,o.y??0);
    d.group(root,()=>{
      if(model('witch_dress')){
        d.group({ry:.032*Math.sin(t*2.67),rz:-.019*Math.sin(t*3.8)},()=>d.asset(model('witch_dress'),{emissive:.115}));
        d.group(head,()=>castHead(scene,2,{...rig,time:t,action:cast,lowMotion:o.lowMotion}));
      }else{
        witchGown(d,t,cast);d.group(head,()=>witchHead(d,rig));
      }
      arms.forEach((arm,i)=>witchArm(d,arm,i===1,t,cast));
      witchOrbit(d,t,cast);
    });
    return true;
  }

  window.HellDemoModels3D=Object.freeze({hero,humanHead,witch,witchHalo,witchAnchors,prop,face:drawFace,facePoint,clinkPoint,faceSize,bounds,chamberSize,bodyParts,bodyPart,partThumb,withPartSocket,buffTints});
})();
