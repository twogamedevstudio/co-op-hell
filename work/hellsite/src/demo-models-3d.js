(() => {
  'use strict';

  // Coordinates are Blender's exported Y-up, +Z forward space. Dimensions
  // describe the part of each object's front that will carry the original face.
  const faces={
    pickaxe:[.02,.75,.31],cart:[0,.49,.42],lantern:[0,.51,.32],
    crystal:[-.02,.54,.38],rope:[0,.54,.38],hammer:[.05,.79,.29],
    anvil:[0,.53,.37],bellows:[.08,.49,.43],tongs:[0,.49,.29],
    bucket:[0,.47,.37],key:[0,.70,.30],shield:[0,.52,.42],
    torch:[0,.54,.25],chain:[0,.50,.28],barrel:[0,.49,.40],
  };
  const planarFaces=new Set(['pickaxe','tongs','key','torch','chain']);
  const motions={
    sword:[.15,.20,12],wand:[.10,.13,9],pickaxe:[.14,.26,12],
    cart:[.05,.16,14],lantern:[.13,.23,9],crystal:[.17,.12,8],
    rope:[.20,.21,13],hammer:[.12,.28,10],anvil:[.06,.12,8],
    bellows:[.17,.12,10],tongs:[.16,.17,12],bucket:[.13,.25,11],
    key:[.18,.18,12],shield:[.09,.21,9],torch:[.15,.17,11],
    chain:[.19,.27,12],barrel:[.08,.29,13],
  };
  const moodTiles={idle:0,action:1,win:2,lose:3};
  const patches=new WeakMap();
  const outlineEdges=new WeakMap();
  const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
  const idOf=form=>typeof form==='string'?form:form?.id;
  const model=id=>window.HellDemoMeshes?.[id];
  const faceTile=(player,mood)=>(player===1?4:0)+(moodTiles[mood]??0);

  function clip(points,axis,threshold,direction){
    const clipped=[];
    let previous=points.at(-1),before=(previous[axis]-threshold)*direction;
    for(const point of points){
      const after=(point[axis]-threshold)*direction;
      if((before<0)!==(after<0)){
        const t=before/(before-after);
        clipped.push(previous.map((x,i)=>x+(point[i]-x)*t));
      }
      if(after>=0)clipped.push(point);
      previous=point;before=after;
    }
    return clipped;
  }

  function facePatch(id,asset){
    if(patches.has(asset))return patches.get(asset);
    const [x,y,size]=faces[id]||[0,.50,.36],left=x-size/2, right=x+size/2, low=y-size/2, high=y+size/2;
    const edges=[[0,left,1],[0,right,-1],[1,low,1],[1,high,-1]];
    const corners=[],fragments=[];
    let front=-Infinity;
    for(const polygon of asset.faces){
      const [a,b,c]=polygon.map(index=>asset.vertices[index]);
      // Faces angled away from the player cannot carry the front decal.
      const area=(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
      if(area<1e-6)continue;
      let points=polygon.map(index=>asset.vertices[index]);
      for(const [axis,threshold,direction] of edges){
        if(!points.length)break;
        points=clip(points,axis,threshold,direction);
      }
      if(points.length<3)continue;
      for(const p of points)front=Math.max(front,p[2]);
      fragments.push(points);
    }
    const decalVertex=([px,py,pz])=>[px,py,pz+.0015,(px-left)/size,(high-py)/size];
    if(planarFaces.has(id)||!fragments.length){
      const z=front===-Infinity?0:front;
      const [a,b,c,d]=[[left,low,z],[right,low,z],[right,high,z],[left,high,z]].map(decalVertex);
      corners.push(a,b,c,a,c,d);
    }else{
      for(const polygon of fragments){
        const points=polygon.map(decalVertex);
        for(let j=1;j+1<points.length;j++)corners.push(points[0],points[j],points[j+1]);
      }
    }
    let anchorZ=-Infinity;
    for(let i=0;i<corners.length;i+=3){
      const [a,b,c]=corners.slice(i,i+3),bx=b[0]-a[0],by=b[1]-a[1],cx=c[0]-a[0],cy=c[1]-a[1];
      const area=bx*cy-by*cx;
      if(Math.abs(area)<1e-8)continue;
      const dx=x-a[0],dy=y-a[1],u=(dx*cy-dy*cx)/area,v=(bx*dy-by*dx)/area;
      if(Math.min(u,v,1-u-v)>=-1e-6)anchorZ=Math.max(anchorZ,a[2]+u*(b[2]-a[2])+v*(c[2]-a[2]));
    }
    const patch={vertices:corners,anchor:[x,y,Number.isFinite(anchorZ)?anchorZ:Number.isFinite(front)?front:0]};
    patches.set(asset,patch);return patch;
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

  function heroPose(scene,id,o){
    const {player=0,x=0,y=0,z=0,size=1,time=scene.time,moving=0,action=0,held=false,
      rx=0,ry=0,rz=0,billboard=true,face=true,pose,anchored=false}=o;
    const strength=clamp(Math.abs(Number(moving))||0,0,1),hit=clamp(Number(action)||0,0,1);
    const mood=o.mood||(typeof face==='string'?face:hit||held?'action':'idle');
    const [spring,rock,tempo]=motions[id]||motions[player?'wand':'sword'];
    const phase=time*(tempo+3*strength)+player*1.65,step=Math.sin(phase),bounce=Math.abs(step);
    const lift=anchored?0:size*spring*(.16+bounce*(.17+.7*strength)+.36*hit);
    const squash=anchored?0:(1-bounce)*(.11*strength+.055*hit);
    const lean=rz+(anchored?0:rock*(step*(.15+.85*strength)+(player?1:-1)*.72*hit));
    const yaw=ry+(billboard?Math.atan2(scene.eye[0]-x,scene.eye[2]-z):0);
    const starter=id==='wand'||id==='sword'?id:player?'wand':'sword';
    const transform={x,y:y+lift,z,rx:rx+(anchored?0:.08*step*strength),ry:yaw,rz:lean,
      sx:1+squash,sy:1-squash,sz:1+squash};
    const weapon={size,billboard:false,face:mood,shadow:false,action:hit,held,pose,time,player};
    return {transform,starter,weapon,player,size,face,mood,lift};
  }

  function scalePose(transform,size){
    return {...transform,sx:transform.sx*size,sy:transform.sy*size,sz:transform.sz*size};
  }

  function hero(scene,form,o={}){
    const id=idOf(form),asset=model(id);
    const {transform,starter,weapon,player,size,face,mood,lift}=heroPose(scene,id,o);
    if(!(size>0))return;
    if(o.shadow!==false&&!scene.canShadow)scene.shadow(transform.x,transform.z,size*.24,size*.15,(o.y??0)+lift);
    const d=scene.ink;
    if(!asset){
      d.group(transform,()=>{
        const positions=face===false?d.decals.map(batch=>batch.length):null;
        scene.hero(starter,weapon);
        if(positions)d.decals.forEach((batch,i)=>{batch.length=positions[i];});
      });
      return;
    }
    d.group(scalePose(transform,size),()=>{
      d.asset(asset);
      if(face!==false)d.decal(facePatch(id,asset).vertices,faceTile(player,mood));
    });
  }

  function facePoint(scene,form,o={}){
    const id=idOf(form),asset=model(id),d=scene.ink;
    const {transform,starter,weapon,size}=heroPose(scene,id,o);
    let point;
    d.group(scalePose(transform,asset?size:size/2),()=>{
      point=asset?d.point(facePatch(id,asset).anchor):window.HellModels.facePoint(d,starter,weapon);
    });
    return point;
  }

  function face(scene,o={}){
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

  function witch(scene,o={}){
    const {x=0,y=0,z=0,size=3,time=scene.time,action=0,rx=0,ry=0,rz=0,
      billboard=true,shadow=false}=o;
    const cast=clamp(Number(action)||0,0,1),pulse=Math.sin(time*3.8);
    if(shadow&&!scene.canShadow)scene.shadow(x,z,size*.22,size*.14,y);
    const yaw=ry+(billboard?Math.atan2(scene.eye[0]-x,scene.eye[2]-z):0);
    return prop(scene,'witch',{
      x,y:y+size*(.023+.018*pulse+.034*cast),z,size,
      rx:rx-.06*cast,ry:yaw+.09*Math.sin(time*2.6)+.10*cast,rz:rz+.035*pulse-.10*cast,
    });
  }

  window.HellDemoModels3D=Object.freeze({hero,witch,prop,face,facePoint});
})();
