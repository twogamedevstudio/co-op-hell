(() => {
  'use strict';

  // Front UV windows: center, width, height and the back of the receiving surface.
  const faceWindows={
    pickaxe:[-.127,.906,.145,.125,.017],cart:[0,.665,.39,.30,.23],lantern:[0,.343,.124,.128,.149],
    crystal:[.012,.527,.283,.283,.12],rope:[0,.397,.34,.27,.14],hammer:[.028,.809,.286,.286,.012],
    anvil:[0,.697,.39,.29,.09],bellows:[-.162,.64,.41,.31,.24],tongs:[.01,.462,.168,.133,.008],
    bucket:[0,.382,.365,.29,.19],key:[-.003,.717,.108,.126,.026],shield:[0,.56,.40,.31,.016],
    torch:[0,.583,.157,.178,.022],chain:[.024,.816,.068,.068,.054],barrel:[0,.545,.37,.285,.23],
  };
  const motions={
    sword:[.15,.20,12],wand:[.10,.13,9],pickaxe:[.14,.26,12],
    cart:[.05,.16,14],lantern:[.13,.23,9],crystal:[.17,.12,8],
    rope:[.20,.21,13],hammer:[.12,.28,10],anvil:[.06,.12,8],
    bellows:[.17,.12,10],tongs:[.16,.17,12],bucket:[.13,.25,11],
    key:[.18,.18,12],shield:[.09,.21,9],torch:[.15,.17,11],
    chain:[.19,.27,12],barrel:[.08,.29,13],
  };
  const moodTiles={idle:0,action:1,win:2,lose:3};
  const outlineEdges=new WeakMap();
  const propBounds=new WeakMap();
  const facePatches=new WeakMap();
  const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
  const idOf=form=>typeof form==='string'?form:form?.id;
  const model=id=>window.HellDemoMeshes?.[id];
  const levelOf=form=>clamp(Math.floor(Number(form?.level)||0),0,3);
  const faceTile=(player,mood)=>(player===1?4:0)+(moodTiles[mood]??0);
  const faceSize=(form,size=1)=>{
    const window=faceWindows[idOf(form)];
    return size*(window?Math.sqrt(window[2]*window[3]):.34);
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

  function bounds(form){
    const asset=model(idOf(form));
    if(!propBounds.has(asset)){
      const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
      for(const point of asset.vertices)point.forEach((value,i)=>{
        min[i]=Math.min(min[i],value);
        max[i]=Math.max(max[i],value);
      });
      propBounds.set(asset,{midY:(min[1]+max[1])*.5,span:Math.max(...max.map((value,i)=>value-min[i]))});
    }
    return propBounds.get(asset);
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
    const weapon={size,billboard:false,face:mood,inkFace:face!==false,shadow:false,action:hit,held,pose,time,player};
    return {transform,starter,weapon,player,size,face,mood,lift};
  }

  function scalePose(transform,size){
    return {...transform,sx:transform.sx*size,sy:transform.sy*size,sz:transform.sz*size};
  }

  function hero(scene,form,o={}){
    const id=idOf(form),asset=model(id),level=levelOf(form);
    const {transform,starter,weapon,player,size,face,mood,lift}=heroPose(scene,id,o);
    if(!(size>0))return;
    if(o.shadow!==false&&!scene.canShadow)scene.shadow(transform.x,transform.z,size*.24,size*.15,(o.y??0)+lift);
    const d=scene.ink;
    if(asset){
      d.group(scalePose(transform,size),()=>{
        d.asset(asset);
        if(level>0)formTrim(d,asset,id,level,player);
        if(face!==false)d.decal(surfaceFace(id,asset).vertices,faceTile(player,mood));
      });
    }else{
      d.group(transform,()=>scene.hero(starter,{...weapon,level}));
    }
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

  function facePoint(scene,form,o={}){
    const id=idOf(form),asset=model(id),d=scene.ink;
    const {transform,starter,weapon,size}=heroPose(scene,id,o);
    let point;
    d.group(scalePose(transform,asset?size:size/2),()=>{
      point=asset?d.point(surfaceFace(id,asset).point):window.HellModels.facePoint(d,starter,weapon);
    });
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

  window.HellDemoModels3D=Object.freeze({hero,witch,prop,face:drawFace,facePoint,faceSize,bounds});
})();
