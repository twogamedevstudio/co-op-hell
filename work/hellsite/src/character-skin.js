function bindCharacterSkin(model,buffer,imageId) {
  'use strict';
  // The web GLBs use translation-only bind poses, parent-first joints and one clock per clip.
  function read(index) {
    const a=model.accessors[index],view=model.bufferViews[a.bufferView];
    const Type=({5121:Uint8Array,5123:Uint16Array,5126:Float32Array})[a.componentType];
    return new Type(buffer,view.byteOffset,view.byteLength/Type.BYTES_PER_ELEMENT);
  }
  const meshes=new Map(),defaultMesh=model.meshes[0].name;
  for(const {name,primitives:[primitive]} of model.meshes){
    const attr=primitive.attributes,pos=read(attr.POSITION),normal=read(attr.NORMAL);
    meshes.set(name,{pos,normal,uv:read(attr.TEXCOORD_0),blank:attr.TEXCOORD_1!=null?read(attr.TEXCOORD_1):null,indices:read(primitive.indices),
      joints:read(attr.JOINTS_0),weights:read(attr.WEIGHTS_0),
      vertices:new Float32Array(pos.length),normals:new Float32Array(normal.length)});
  }
  const skin=model.skins[0],bind=read(skin.inverseBindMatrices);
  const bones=skin.joints.map(id=>({
    translation:model.nodes[id].translation.slice(),rotation:[0,0,0,1],scale:[1,1,1],
    world:new Float32Array(12),matrix:new Float32Array(12)
  }));
  const byName={};
  for(const id of skin.joints){
    byName[model.nodes[id].name]=bones[id];
    for(const child of model.nodes[id].children||[])bones[child].parent=bones[id].world;
  }
  const clips={};
  for(const {name,samplers,channels} of model.animations){
    const clock=read(samplers[0].input);
    clips[name]={clock,duration:clock[clock.length-1],tracks:channels.map(({target,sampler})=>({
      dest:bones[target.node][target.path],values:read(samplers[sampler].output)
    }))};
  }
  function play(clip,time,weight){
    const {clock,tracks}=clip;
    let hi=1;
    while(hi<clock.length-1&&clock[hi]<time)hi++;
    const f=(time-clock[hi-1])/(clock[hi]-clock[hi-1]);
    for(const {dest,values} of tracks){
      const n=dest.length,start=(hi-1)*n;
      for(let k=0;k<n;k++){
        const value=values[start+k]*(1-f)+values[start+n+k]*f;
        dest[k]=weight===1?value:dest[k]+weight*(value-dest[k]);
      }
    }
  }
  // Pre-multiply in the parent frame so a bent elbow keeps its clip rotation.
  function turn({rotation:q},rx,ry=0,rz=0){
    const [x,y,z,w]=q;
    const sx=Math.sin(rx/2),cx=Math.cos(rx/2),sy=Math.sin(ry/2),cy=Math.cos(ry/2),sz=Math.sin(rz/2),cz=Math.cos(rz/2);
    const a=sx*cy*cz-cx*sy*sz,b=cx*sy*cz+sx*cy*sz,c=cx*cy*sz-sx*sy*cz,d=cx*cy*cz+sx*sy*sz;
    q[0]=d*x+a*w+b*z-c*y;q[1]=d*y+b*w+c*x-a*z;
    q[2]=d*z+c*w+a*y-b*x;q[3]=d*w-a*x-b*y-c*z;
  }
  function beat(p,start,peak,hold,end){
    const v=Math.max(0,Math.min(1,(p-start)/(peak-start),(end-p)/(end-hold)));
    return v*v*(3-2*v);
  }
  const identity=[1,0,0,0,0,1,0,0,0,0,1,0];
  function update(){
    for(let i=0;i<bones.length;i++){
      const {rotation,translation,scale,parent=identity,world,matrix}=bones[i];
      const [x,y,z,w]=rotation,[tx,ty,tz]=translation;
      const k=2/(x*x+y*y+z*z+w*w);
      const xx=x*x*k,xy=x*y*k,xz=x*z*k,yy=y*y*k,yz=y*z*k,zz=z*z*k,wx=w*x*k,wy=w*y*k,wz=w*z*k;
      const b=i*16+12;
      for(let j=0;j<12;j+=4){
        const u=parent[j],v=parent[j+1],s=parent[j+2];
        matrix[j]=world[j]=(u*(1-yy-zz)+v*(xy+wz)+s*(xz-wy))*scale[0];
        matrix[j+1]=world[j+1]=(u*(xy-wz)+v*(1-xx-zz)+s*(yz+wx))*scale[1];
        matrix[j+2]=world[j+2]=(u*(xz+wy)+v*(yz-wx)+s*(1-xx-yy))*scale[2];
        world[j+3]=u*tx+v*ty+s*tz+parent[j+3];
        matrix[j+3]=world[j+3]+world[j]*bind[b]+world[j+1]*bind[b+1]+world[j+2]*bind[b+2];
      }
    }
  }
  function facePatch({pos,uv,blank,indices},[cx,cy,width,height]){
    // TEXCOORD_1 separates the painted face from the hair. UVs stay in bind space as the jaw and lids move.
    const patch=[],points=new Map();
    for(let i=0;i<indices.length;i+=3){
      const a=indices[i];
      if(uv[2*a+1]===blank[2*a+1])continue;
      for(let j=i;j<i+3;j++){
        const k=indices[j]*3;
        if(!points.has(k))points.set(k,[0,0,0,.5+(pos[k]-cx)/width,.5-(pos[k+1]-cy)/height]);
        patch.push(points.get(k));
      }
    }
    return {patch,points};
  }
  function draw(ink,meshName=defaultMesh,hideFace=false,expression){
    const mesh=meshes.get(meshName);
    const {pos,normal,uv,blank,indices,joints,weights,vertices,normals}=mesh;
    for(let i=0,j=0;i<pos.length;i+=3,j+=4){
      const x=pos[i],y=pos[i+1],z=pos[i+2],nx=normal[i],ny=normal[i+1],nz=normal[i+2];
      let a=0,b=0,c=0,u=0,v=0,w=0;
      for(let k=j;k<j+4&&weights[k];k++){
        const m=bones[joints[k]].matrix,f=weights[k]/255;
        a+=f*(m[0]*x+m[1]*y+m[2]*z+m[3]);
        b+=f*(m[4]*x+m[5]*y+m[6]*z+m[7]);
        c+=f*(m[8]*x+m[9]*y+m[10]*z+m[11]);
        u+=f*(m[0]*nx+m[1]*ny+m[2]*nz);
        v+=f*(m[4]*nx+m[5]*ny+m[6]*nz);
        w+=f*(m[8]*nx+m[9]*ny+m[10]*nz);
      }
      vertices[i]=a;vertices[i+1]=b;vertices[i+2]=c;
      normals[i]=u;normals[i+1]=v;normals[i+2]=w;
    }
    ink.textured(vertices,normals,hideFace||expression?blank:uv,indices,imageId);
    if(expression&&!hideFace){
      const {patch,points}=mesh.face??=facePatch(mesh,expression.frame);
      for(const [k,v] of points){
        v[0]=vertices[k];v[1]=vertices[k+1];v[2]=vertices[k+2];
      }
      ink.decal(patch,expression.tile);
    }
  }
  function point({matrix:m},x,y,z){
    return [m[0]*x+m[1]*y+m[2]*z+m[3],m[4]*x+m[5]*y+m[6]*z+m[7],m[8]*x+m[9]*y+m[10]*z+m[11]];
  }
  return {bones,byName,clips,play,turn,beat,update,point,draw};
}
