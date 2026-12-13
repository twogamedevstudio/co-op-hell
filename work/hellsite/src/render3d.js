/* World coordinates are right-handed. Up is +Y, and the face of each figurine is +Z. */
(() => {
  'use strict';
  const TAU=Math.PI*2;
  const identity=[1,0,0,0, 0,1,0,0, 0,0,1,0];
  const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
  const sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]];
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>{const n=Math.hypot(...a)||1;return a.map(v=>v/n)};
  const pigments=new Map();
  function rgb(value) {
    if(value&&!Array.isArray(value)&&typeof value==='object')value=value.color;
    if(Array.isArray(value))return value;
    if(!pigments.has(value)){
      let s=String(value||'#c49b77').replace('#','');if(s.length===3)s=s.split('').map(c=>c+c).join('');
      const n=parseInt(s,16);pigments.set(value,[(n>>16&255)/255,(n>>8&255)/255,(n&255)/255]);
    }
    return pigments.get(value);
  }
  function local(o) {
    const {x=0,y=0,z=0,rx=0,ry=0,rz=0,sx=1,sy=1,sz=1}=o;
    const a=Math.cos(rx),b=Math.sin(rx),c=Math.cos(ry),d=Math.sin(ry),e=Math.cos(rz),f=Math.sin(rz);
    return [(c*e+d*b*f)*sx,(-c*f+d*b*e)*sy,d*a*sz,x,a*f*sx,a*e*sy,-b*sz,y,(-d*e+c*b*f)*sx,(d*f+c*b*e)*sy,c*a*sz,z];
  }
  function mul(a,b) {
    const m=new Array(12);
    for(let r=0;r<3;r++)for(let c=0;c<4;c++)m[r*4+c]=a[r*4]*b[c]+a[r*4+1]*b[4+c]+a[r*4+2]*b[8+c]+(c===3?a[r*4+3]:0);
    return m;
  }
  const trans=(m,p)=>[m[0]*p[0]+m[1]*p[1]+m[2]*p[2]+m[3],m[4]*p[0]+m[5]*p[1]+m[6]*p[2]+m[7],m[8]*p[0]+m[9]*p[1]+m[10]*p[2]+m[11]];
  const cube=[[-.5,-.5,-.5],[.5,-.5,-.5],[.5,.5,-.5],[-.5,.5,-.5],[-.5,-.5,.5],[.5,-.5,.5],[.5,.5,.5],[-.5,.5,.5]];
  const cubeFaces=[[0,3,2,1],[4,5,6,7],[0,4,7,3],[1,2,6,5],[3,7,6,2],[0,1,5,4]];
  const sphereCache=new Map();
  const assetStreams=new WeakMap();
  const castings=new Map();
  function assetStream(asset) {
    const saved=assetStreams.get(asset);
    if(saved)return saved;
    const stream=[];
    for(const [i,face] of asset.faces.entries()){
      if(face.length<3)continue;
      const a=asset.vertices[face[0]],b=asset.vertices[face[1]],c=asset.vertices[face[2]];
      const normal=cross(sub(b,a),sub(c,a)),length=Math.hypot(...normal);
      if(length<1e-10)continue;
      const [nx,ny,nz]=normal.map(n=>n/length),[r,g,bColor]=rgb(asset.colors[i]);
      for(let j=1;j+1<face.length;j++)for(const index of [face[0],face[j],face[j+1]]){
        const [x,y,z]=asset.vertices[index];
        stream.push(x,y,z,nx,ny,nz,r,g,bColor,0,x+z*.37,y+z*.71);
      }
    }
    const result=new Float32Array(stream);assetStreams.set(asset,result);return result;
  }
  function sphere(level) {
    const tier=Math.max(0,Math.min(3,Math.round(level)));
    if(sphereCache.has(tier))return sphereCache.get(tier);
    const n=[8,12,18,24][tier],lat=[4,6,9,12][tier],v=[],faces=[];
    for(let j=0;j<=lat;j++){const a=j*Math.PI/lat;for(let i=0;i<n;i++){const b=i*TAU/n;v.push([Math.sin(a)*Math.cos(b),Math.cos(a),Math.sin(a)*Math.sin(b)])}}
    for(let j=0;j<lat;j++)for(let i=0;i<n;i++){const a=j*n+i,b=j*n+(i+1)%n,c=b+n,d=a+n;
      if(j===0)faces.push([a,c,d]);else if(j===lat-1)faces.push([a,b,d]);else faces.push([a,b,c,d]);}
    const shape=[v,faces];sphereCache.set(tier,shape);return shape;
  }
  class Sculpt {
    constructor(){
      this.mat=identity;this.decals=Array.from({length:16},()=>[]);this.detailBoost=0;
      this.stream=new Float32Array(4096);this.used=0;this.surfaces=[];
      this.projected=new Float64Array(256);this.rings=new Map();
    }
    // One growable, interleaved 12-float stream per sculpt. The view stays writable
    // for rim lighting and is uploaded directly, without boxing an array per draw.
    get data(){return this.stream.subarray(0,this.used)}
    reset(){this.mat=identity;this.used=0;this.surfaces.length=0;for(const batch of this.decals)batch.length=0;}
    reserve(extra){
      if(this.used+extra<=this.stream.length)return;
      const next=new Float32Array(Math.max(this.used+extra,this.stream.length*2));
      next.set(this.data);this.stream=next;
    }
    vertex(x,y,z,nx,ny,nz,r,g,b,glow,u,v){
      const i=this.used,s=this.stream;
      s[i]=x;s[i+1]=y;s[i+2]=z;s[i+3]=nx;s[i+4]=ny;s[i+5]=nz;
      s[i+6]=r;s[i+7]=g;s[i+8]=b;s[i+9]=glow;s[i+10]=u;s[i+11]=v;
      this.used=i+12;
    }
    // Cache only opaque, time-invariant geometry. Callers supply a finite asset id,
    // never frame numbers, positions, player selections or random values.
    stamp(id,draw){
      let raw=castings.get(id);
      if(!raw){
        const shape=new Sculpt();draw(shape);
        raw=shape.data.slice();castings.set(id,raw);
      }
      this.reserve(raw.length);
      const m=this.mat;
      if(m===identity){this.stream.set(raw,this.used);this.used+=raw.length;return;}
      const x=[m[0],m[4],m[8]],y=[m[1],m[5],m[9]],z=[m[2],m[6],m[10]];
      const u=cross(y,z),v=cross(z,x),w=cross(x,y),orientation=dot(x,u)<0?-1:1;
      for(let i=0;i<raw.length;i+=12){
        const a=raw[i],b=raw[i+1],c=raw[i+2],nx=raw[i+3],ny=raw[i+4],nz=raw[i+5];
        const px=u[0]*nx+v[0]*ny+w[0]*nz,py=u[1]*nx+v[1]*ny+w[1]*nz,pz=u[2]*nx+v[2]*ny+w[2]*nz;
        const k=orientation/(Math.sqrt(px*px+py*py+pz*pz)||1);
        this.vertex(m[0]*a+m[1]*b+m[2]*c+m[3],m[4]*a+m[5]*b+m[6]*c+m[7],m[8]*a+m[9]*b+m[10]*c+m[11],
          px*k,py*k,pz*k,raw[i+6],raw[i+7],raw[i+8],raw[i+9],raw[i+10],raw[i+11]);
      }
    }
    group(o,make){const prev=this.mat;this.mat=mul(prev,o.matrix??local(o));try{make()}finally{this.mat=prev}}
    point(p){return trans(this.mat,p)}
    textured(positions,normals,uvs,indices,id){
      const m=this.mat,count=this.flatten?indices.length:positions.length/3;
      this.reserve(count*12);
      if(!this.flatten)this.surfaces.push({start:this.used,end:this.used+count*12,indices,id});
      for(let j=0;j<count;j++){
        const i=this.flatten?indices[j]:j,k=i*3;
        const x=positions[k],y=positions[k+1],z=positions[k+2],a=normals[k],b=normals[k+1],c=normals[k+2];
        const nx=m[0]*a+m[1]*b+m[2]*c,ny=m[4]*a+m[5]*b+m[6]*c,nz=m[8]*a+m[9]*b+m[10]*c;
        const f=1/(Math.sqrt(nx*nx+ny*ny+nz*nz)||1);
        this.vertex(m[0]*x+m[1]*y+m[2]*z+m[3],m[4]*x+m[5]*y+m[6]*z+m[7],m[8]*x+m[9]*y+m[10]*z+m[11],
          nx*f,ny*f,nz*f,1,1,1,.3,uvs[i*2],uvs[i*2+1]);
      }
    }
    batches(draw){
      let start=0;
      for(const surface of this.surfaces){
        if(start<surface.start)draw(start,surface.start);
        draw(surface.start,surface.end,surface);
        start=surface.end;
      }
      if(start<this.used)draw(start,this.used);
    }
    worldMesh(vertices,faces,color){
      const previous=this.mat;this.mat=identity;
      try{this.mesh(vertices,faces,color);}finally{this.mat=previous;}
    }
    mesh(vertices,faces,color,outline,localNormals=null) {
      // Reuse the projection scratchpad even for the many 5-sided segments of
      // the guide rings. Keep positions and normals in double precision until upload.
      const count=vertices.length,m=this.mat,span=count*6;
      if(this.projected.length<span)this.projected=new Float64Array(Math.max(span,this.projected.length*2));
      const pts=this.projected,[r,g,b]=rgb(color),glow=typeof color==='object'?(color.emissive||0):0;
      for(let j=0,k=0;j<count;j++,k+=6){
        const p=vertices[j],x=p[0],y=p[1],z=p[2];
        pts[k]=m[0]*x+m[1]*y+m[2]*z+m[3];
        pts[k+1]=m[4]*x+m[5]*y+m[6]*z+m[7];
        pts[k+2]=m[8]*x+m[9]*y+m[10]*z+m[11];
      }
      if(localNormals){
        const x=[m[0],m[4],m[8]],y=[m[1],m[5],m[9]],z=[m[2],m[6],m[10]];
        const u=cross(y,z),v=cross(z,x),w=cross(x,y),sign=dot(x,u)<0?-1:1;
        for(let j=0,k=3;j<count;j++,k+=6){
          const n=localNormals[j],a=n[0],b=n[1],c=n[2];
          const nx=a*u[0]+b*v[0]+c*w[0],ny=a*u[1]+b*v[1]+c*w[1],nz=a*u[2]+b*v[2]+c*w[2];
          const f=sign/(Math.sqrt(nx*nx+ny*ny+nz*nz)||1);
          pts[k]=nx*f;pts[k+1]=ny*f;pts[k+2]=nz*f;
        }
      }
      for(const face of faces){
        if(face.length<3)continue;
        const p=face[0]*6,q=face[1]*6,t=face[2]*6;
        const ax=pts[q]-pts[p],ay=pts[q+1]-pts[p+1],az=pts[q+2]-pts[p+2];
        const bx=pts[t]-pts[p],by=pts[t+1]-pts[p+1],bz=pts[t+2]-pts[p+2];
        let nx=ay*bz-az*by,ny=az*bx-ax*bz,nz=ax*by-ay*bx;
        const size=Math.sqrt(nx*nx+ny*ny+nz*nz);
        if(size<1e-10)continue;
        nx/=size;ny/=size;nz/=size;
        this.reserve((face.length-2)*36);
        for(let j=1;j+1<face.length;j++)for(let k=0;k<3;k++){
          const index=face[k===0?0:k===1?j:j+1],a=index*6,uv=vertices[index];
          this.vertex(pts[a],pts[a+1],pts[a+2],localNormals?pts[a+3]:nx,localNormals?pts[a+4]:ny,
            localNormals?pts[a+5]:nz,r,g,b,glow,uv[0]+uv[2]*.37,uv[1]+uv[2]*.71);
        }
      }
    }
    asset(mesh,paint){
      const source=assetStream(mesh),m=this.mat;
      this.reserve(source.length);
      const x=[m[0],m[4],m[8]],y=[m[1],m[5],m[9]],z=[m[2],m[6],m[10]];
      const u=cross(y,z),v=cross(z,x),w=cross(x,y),sign=dot(x,u)<0?-1:1;
      const shade=paint?.shade??1,[red,green,blue]=paint?.tint??[0,0,0],emissive=paint?.emissive??0;
      for(let i=0;i<source.length;i+=36){
        const a=source[i+3],b=source[i+4],c=source[i+5];
        const nx=a*u[0]+b*v[0]+c*w[0],ny=a*u[1]+b*v[1]+c*w[1],nz=a*u[2]+b*v[2]+c*w[2];
        const normalScale=sign/(Math.sqrt(nx*nx+ny*ny+nz*nz)||1);
        const r=source[i+6]*shade+red,g=source[i+7]*shade+green,bColor=source[i+8]*shade+blue;
        for(let j=i;j<i+36;j+=12){
          const px=source[j],py=source[j+1],pz=source[j+2];
          this.vertex(
            m[0]*px+m[1]*py+m[2]*pz+m[3],m[4]*px+m[5]*py+m[6]*pz+m[7],m[8]*px+m[9]*py+m[10]*pz+m[11],
            nx*normalScale,ny*normalScale,nz*normalScale,
            r,g,bColor,emissive,source[j+10],source[j+11],
          );
        }
      }
    }
    box(x,y,z,w,h,d,c,rx=0,ry=0,rz=0){this.group({x,y,z,sx:w,sy:h,sz:d,rx,ry,rz},()=>this.mesh(cube,cubeFaces,c))}
    ball(x,y,z,rx,ry,rz,c,detail=1){const [v,f]=sphere(detail+this.detailBoost);this.group({x,y,z,sx:rx,sy:ry,sz:rz},()=>this.mesh(v,f,c,false,v))}
    decal(vertices,tile,time=0){
      if((tile===0||tile===4)&&!window.HellDisplay?.lowMotion){
        const phase=(time+(tile?1.2:0))%3.8;
        if(phase>2.92&&phase<3.05)tile=tile?9:8;
      }
      const out=this.decals[tile];
      for(const v of vertices){const p=trans(this.mat,v);out.push(p[0],p[1],p[2],v[3],v[4]);}
    }
    tube(a,b,r0,r1,c,sides=10) {
      const dx=b[0]-a[0],dy=b[1]-a[1],dz=b[2]-a[2];
      const n=Math.sqrt(dx*dx+dy*dy+dz*dz);
      const x=dx/(n||1),y=dy/(n||1),z=dz/(n||1);
      let ux,uy,uz;
      if(Math.abs(y)>.91){ux=0;uy=z;uz=-y;}
      else{ux=-z;uy=0;uz=x;}
      const length=Math.sqrt(ux*ux+uy*uy+uz*uz)||1;
      ux/=length;uy/=length;uz/=length;
      const vx=y*uz-z*uy,vy=z*ux-x*uz,vz=x*uy-y*ux;
      // Only topology and unit-circle samples are cached. Poses and colors
      // are still recomputed per instance and never become cache keys.
      const key=sides*16+(r0<1e-7?1:0)+(r1<1e-7?2:0)+(r0>0?4:0)+(r1>0?8:0);
      let mesh=this.rings.get(key);
      if(!mesh){
        const points=Array.from({length:2*sides},()=>[0,0,0]),faces=[],cap0=[],cap1=[],cs=[],sn=[];
        for(let i=0;i<sides;i++){
          const j=(i+1)%sides,t=i*TAU/sides;
          cs.push(Math.cos(t));sn.push(Math.sin(t));
          faces.push(r0<1e-7?[i,j+sides,i+sides]:r1<1e-7?[i,j,i+sides]:[i,j,j+sides,i+sides]);
          cap0.push(sides-1-i);cap1.push(sides+i);
        }
        if(r0>0)faces.push(cap0);if(r1>0)faces.push(cap1);
        mesh={points,faces,cs,sn};this.rings.set(key,mesh);
      }
      for(let k=0;k<2;k++)for(let i=0;i<sides;i++){
        const v=mesh.points[k*sides+i],r=k?r1:r0,p=k?b:a,cs=mesh.cs[i]*r,sn=mesh.sn[i]*r;
        v[0]=p[0]+ux*cs+vx*sn;v[1]=p[1]+uy*cs+vy*sn;v[2]=p[2]+uz*cs+vz*sn;
      }
      this.mesh(mesh.points,mesh.faces,c);
    }
    line(pts,r,c,sides=6){for(let i=1;i<pts.length;i++)this.tube(pts[i-1],pts[i],r,r,c,sides)}
    ring(x,y,z,r,w,color,plane='xz',count=32){
      const p=[];for(let i=0;i<=count;i++){const a=i*TAU/count,v=Math.cos(a)*r,u=Math.sin(a)*r;
        p.push(plane==='xy'?[x+v,y+u,z]:plane==='yz'?[x,y+v,z+u]:[x+v,y,z+u]);}this.line(p,w,color,5);
    }
  }
  const campaignLooks={
    mine:{
      tint:[.94,.88,1.17],lift:[.028,.015,.063],sky:'#20162f',mist:'#564476',
      lights:[[-3.9,3.96,-4.31,8.3,'#ffbb78',.84],[2.1,3.96,-4.31,7.9,'#f6af72',.82],
        [2.20,1.17,-6.25,8.6,'#9b7cff',1.23]],focus:[5.7,'#b18cff',.98],
    },
    forge:{
      tint:[.90,.91,1.09],lift:[.014,.019,.037],sky:'#171522',mist:'#504657',
      lights:[[-5.85,1.47,-4.92,9.6,'#ff8b41',2.70],[5.85,1.47,-4.92,9.6,'#ffae5c',2.40],
        [1.10,4.6,3.1,11.5,'#94cfff',1.9]],focus:[4.6,'#ff9c50',1.85],
    },
    prison:{
      tint:[.79,.99,1.13],lift:[.008,.023,.045],sky:'#111721',mist:'#364661',
      lights:[[-4.09,1.98,-3.74,8.0,'#73b8ff',2.10],[4.09,1.98,-3.74,7.5,'#ff9d57',2.25],
        [0,4.0,2.8,10.8,'#9eeced',1.48]],focus:[4.8,'#ffcf8b',1.65],
    },
    witch:{
      tint:[.93,.86,1.20],lift:[.036,.018,.075],sky:'#251632',mist:'#60477c',
      lights:[[0,2.23,-5.02,8.6,'#cda5ff',1.56],[-3.68,.90,-3.88,7.8,'#b784fa',1.19],
        [3.68,.90,-3.88,7.8,'#ffce8e',1.09]],focus:[8.7,'#af8ff8',1.18],
    },
  };
  function campaignLighting(room,focus,gain){
    if(!Object.hasOwn(campaignLooks,room))return null;
    const look=campaignLooks[room],origins=new Float32Array(16),colors=new Float32Array(16);
    const points=focus&&look.focus?[...look.lights,[...focus,...look.focus.slice(0,2),look.focus[2]*gain]]:look.lights;
    points.forEach(([x,y,z,radius,color,power],i)=>{
      origins.set([x,y,z,radius*radius],i*4);colors.set([...rgb(color),power],i*4);
    });
    return {...look,room,origins,colors};
  }
  const lightSpace=`vec3 lightSpace(vec3 p){return vec3(dot(p,vec3(.8192,0.,.5735))/14.5,dot(p,vec3(.4142,.6916,-.5917))/12.,-dot(p,vec3(-.3966,.7224,.5666))/23.);}`;
  const vs=`attribute vec3 aPos,aNormal;attribute vec4 aTint;attribute vec2 aUV;
    uniform vec3 uEye,uR,uU,uF;uniform vec2 uLens;varying vec3 vWorld,vN;varying vec4 vTint;varying float vDepth;varying vec2 vUV;
    void main(){vec3 rel=aPos-uEye;float d=dot(rel,uF);
      gl_Position=vec4(dot(rel,uR)*uLens.x,dot(rel,uU)*uLens.y,d*1.0024-.2403,d);
      vWorld=aPos;vN=aNormal;vTint=aTint;vDepth=d;vUV=aUV;}`;
  const fs=`precision highp float;varying vec3 vWorld,vN;varying vec4 vTint;varying float vDepth;varying vec2 vUV;uniform vec3 uEye,uMist;
    uniform sampler2D uMat,uShadow;uniform float uSurface,uTimber,uShadows;
    uniform float uCampaignEnabled,uLightClock,uSpotGain;
    uniform vec4 uSpot;
    uniform vec3 uGradeTint,uGradeLift;
    uniform vec4 uPointOrigin[4],uPointColor[4];`+lightSpace+`
    float sampleShadow(vec3 q,vec2 offset,float bias){vec2 v=texture2D(uShadow,q.xy+offset/1024.).rg;return step(q.z-bias,v.x+v.y/255.);}
    vec3 roomLights(vec3 normal,vec3 view,vec3 base,float metal){
      vec3 light=vec3(0.);
      for(int i=0;i<4;i++){
        vec4 source=uPointOrigin[i],hue=uPointColor[i];
        vec3 toLight=source.xyz-vWorld;
        float d2=dot(toLight,toLight);
        float edge=max(0.,1.-d2/max(source.w,.01));
        float strength=hue.a*(.96+.04*sin(uLightClock*(3.8+float(i)*.74)+float(i)*1.73));
        float falloff=edge*edge*strength/(1.+.085*d2);
        vec3 direction=toLight*inversesqrt(max(d2,.001));
        float diffuse=.16+.84*max(0.,dot(normal,direction));
        float shine=pow(max(0.,dot(normal,normalize(direction+view))),12.+metal*20.);
        float edgeLight=pow(1.-max(0.,dot(normal,view)),2.4)*diffuse;
        light+=hue.rgb*falloff*((base*.82+.035)*diffuse+.29*shine*(.24+metal*.76)+.10*edgeLight);
      }
      return light;
    }
    void main(){vec3 V=normalize(uEye-vWorld);vec3 N=normalize(vN);if(dot(N,V)<0.)N=-N;
      vec3 L=normalize(vec3(-.5,.92,.72));float diff=max(0.,dot(N,L));float back=max(0.,dot(N,normalize(vec3(.74,.27,-.67))));
      float rim=pow(1.-max(0.,dot(N,V)),3.);float gloss=pow(max(0.,dot(N,normalize(L+V))),34.);
      float grain=fract(sin(dot(floor(gl_FragCoord.xy*.92),vec2(12.713,78.21)))*4317.32);
      vec3 base=vTint.rgb;float metal=0.,material=1.;
      if(uSurface<0.){
        base=texture2D(uMat,vUV,-.5).rgb;
      }else{
        vec3 an=abs(N);float lum=dot(base,vec3(.28,.56,.16));
        float gild=smoothstep(.12,.32,base.r-base.b)*smoothstep(.22,.59,base.g);
        float gem=smoothstep(.16,.46,base.g-base.r);
        float silver=smoothstep(.44,.76,lum)*(1.-smoothstep(.10,.29,abs(base.r-base.b)));
        metal=max(gild,max(gem,silver))*(1.-smoothstep(.91,1.,lum));
        vec2 planes=an.y>.63?vWorld.xz:(an.x>an.z?vWorld.zy:vWorld.xy);
        vec2 coord=mix(vUV*1.3,planes*vec2(.37,.43),uSurface);
        vec2 tile=uSurface>.5?vec2(uTimber*step(.55,an.y),0.):vec2(0.,1.);
        if(gild>.57)tile=vec2(1.,1.);
        float tex=dot(texture2D(uMat,(tile+mix(vec2(.003),vec2(.997),fract(coord)))*.5).rgb,vec3(.3,.55,.15));
        material=mix(.78,1.16,tex)+.26*(tex-.5);
      }
      float occlusion=1.;
      if(uShadows>.5){vec3 q=lightSpace(vWorld)*.5+.5;float edge=min(min(q.x,q.y),min(1.-q.x,1.-q.y));
        if(edge>0.&&q.z>0.&&q.z<1.){float bias=.0014+.0018*(1.-diff);
          float sun=.25*(sampleShadow(q,vec2(-1.,-.5),bias)+sampleShadow(q,vec2(.5,-1.),bias)+sampleShadow(q,vec2(1.,.5),bias)+sampleShadow(q,vec2(-.5,1.),bias));occlusion=mix(.40,1.,sun);}}
      float ao=.89+.11*smoothstep(.05,1.8,vWorld.y);
      vec3 C=base*material*(vec3(.47,.47,.57)*ao+diff*occlusion*vec3(.68,.59,.48)+back*vec3(.16,.10,.16));
      vec3 refl=reflect(-V,N);float softbox=smoothstep(.32,.87,refl.y+.39*refl.x);float stripe=pow(max(0.,1.-abs(dot(refl,normalize(vec3(.37,.6,.71)))-.33)*3.7),3.);
      C+=metal*(softbox*.19+stripe*.17)*mix(vec3(.89,.92,1.),base,.42);
      C+=rim*mix(vec3(.079,.061,.12),vec3(.26,.175,.109),metal)+gloss*(.12+.58*metal)*sqrt(base)*occlusion;
      if(uCampaignEnabled>.5){
        float gray=clamp(dot(C,vec3(.25,.54,.21)),0.,1.);
        C=C*mix(uGradeTint,vec3(1.),.49*gray)+uGradeLift*(1.-gray);
        C+=roomLights(N,V,base,metal);
      }else{
        float fire=exp(-.20*distance(vWorld.xz,vec2(-6.,-5.8)))+exp(-.20*distance(vWorld.xz,vec2(6.,-5.8)));
        C+=base*vec3(.18,.063,.018)*fire*(1.-metal*.35);
      }
      float emission=clamp(vTint.a,0.,1.);
      C=mix(C,base*(1.12+.20*emission),emission);C+=(grain-.5)*.017;
      C=mix(C,uMist,smoothstep(22.,75.,vDepth)*.78);
      if(uSpotGain>0.){
        vec3 d=vWorld-uSpot.xyz;
        vec2 axis=d.xz-vec2(.12,-.16)*d.y;
        float dist=length(axis)/max(.1,uSpot.w-.09*clamp(d.y,-1.,3.));
        float pool=(1.-smoothstep(.45,1.32,dist))*(1.-smoothstep(2.3,4.9,abs(d.y)/uSpot.w));
        vec3 lit=C*(1.44+.24*diff)+vec3(.16,.12,.075)*(1.+rim);
        C=mix(C,mix(C*vec3(.22,.21,.32),lit,pool),uSpotGain);
      }
      gl_FragColor=vec4(C,1.);}`;
  const shadowVs='attribute vec3 aPos;'+lightSpace+'void main(){gl_Position=vec4(lightSpace(aPos),1.);}';
  const shadowFs='precision highp float;void main(){float v=gl_FragCoord.z*255.;gl_FragColor=vec4(floor(v)/255.,fract(v),0.,1.);}';
  const skyVs='attribute vec2 a;varying vec2 uv;void main(){uv=a*.5+.5;gl_Position=vec4(a,1.,1.);}';
  const decalVs=`attribute vec3 aPos;attribute vec2 aUV;varying vec2 uv;
    uniform vec3 uEye,uR,uU,uF;uniform vec2 uLens;
    void main(){vec3 rel=aPos-uEye;float d=dot(rel,uF);
      gl_Position=vec4(dot(rel,uR)*uLens.x,dot(rel,uU)*uLens.y,d*1.0024-.2403,d);uv=aUV;}`;
  const decalFs=`precision mediump float;uniform sampler2D uInk;varying vec2 uv;
    void main(){vec4 ink=texture2D(uInk,uv);if(ink.a<.001)discard;gl_FragColor=ink;}`;
  const skyFs=`precision mediump float;varying vec2 uv;uniform vec3 top,horizon;
    void main(){float t=clamp(uv.y*.89+.08,0.,1.);vec3 c=mix(horizon,top,t);
      c+=exp(-7.*distance(uv,vec2(.28,.8)))*horizon*.36;gl_FragColor=vec4(c,1.);}`;
  function program(gl,vsrc,fsrc){
    const p=gl.createProgram();
    for(const [ty,src] of [[gl.VERTEX_SHADER,vsrc],[gl.FRAGMENT_SHADER,fsrc]]){
      const sh=gl.createShader(ty);gl.shaderSource(sh,src);gl.compileShader(sh);
      if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(sh));gl.attachShader(p,sh);gl.deleteShader(sh);}
    gl.linkProgram(p);if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p));return p;
  }
  // Each cell has its own complete mip chain, including 1 × 1. An adjacent
  // expression therefore cannot contribute ink, even across a distant edge.
  const atlases=new WeakMap();
  function faceArt(){
    const art=window.HellArt;
    if(!art?.ids?.includes('reactions'))return '';
    const image=art.get('reactions');
    return image?.complete&&image.naturalWidth?'reactions':'';
  }
  function expressionTile(index){
    const id=faceArt();
    if(!id)return null;
    const image=window.HellArt.get(id);
    let cells=atlases.get(image);
    if(!cells){cells=[];atlases.set(image,cells);}
    if(!cells[index]){
      const canvas=document.createElement('canvas'),w=image.naturalWidth/8,h=image.naturalHeight/2;
      canvas.width=w;canvas.height=h;
      const ctx=canvas.getContext('2d');
      const row=index<8?index>>2:index%2,column=index<8?index%4:index>>1;
      ctx.drawImage(image,column*w,row*h,w,h,0,0,w,h);
      cells[index]={canvas};
    }
    return cells[index];
  }
  const faceCell=(player,mood)=>expressionTile(window.HellModels.faceTile(player,mood))?.canvas;
  const albedos=new WeakMap();
  function albedo(id){
    const image=window.HellArt?.get(id);
    if(!image?.complete||!image.naturalWidth)return null;
    if(!albedos.has(image))albedos.set(image,{image});
    return albedos.get(image);
  }
  function pixelMips(tile){
    if(tile.mips)return tile.mips;
    const source=tile.canvas||document.createElement('canvas');
    if(tile.image){
      source.width=tile.image.naturalWidth;source.height=tile.image.naturalHeight;
      source.getContext('2d').drawImage(tile.image,0,0);
    }
    const w=source.width,h=source.height;
    const rgba=source.getContext('2d').getImageData(0,0,w,h).data;
    if(!tile.image)for(let k=0;k<rgba.length;k+=4){const a=rgba[k+3]/255;rgba[k]*=a;rgba[k+1]*=a;rgba[k+2]*=a;}
    const levels=[{w,h,rgba}];
    let previous=levels[0];
    while(previous.w>1||previous.h>1){
      const w=Math.max(1,previous.w>>1),h=Math.max(1,previous.h>>1),rgba=new Uint8ClampedArray(w*h*4);
      for(let y=0;y<h;y++)for(let x=0;x<w;x++){
        const a=(y*2*previous.w+x*2)*4,b=a+(previous.w>1?4:0),dy=previous.h>1?previous.w*4:0;
        for(let k=0;k<4;k++)rgba[(y*w+x)*4+k]=(previous.rgba[a+k]+previous.rgba[b+k]+previous.rgba[a+dy+k]+previous.rgba[b+dy+k])*.25;
      }
      previous={w,h,rgba};levels.push(previous);
    }
    return tile.mips=levels;
  }
  function bilinear(level,u,v,out){
    const {w,h,rgba}=level,x=Math.max(0,Math.min(w-1,u*w-.5)),y=Math.max(0,Math.min(h-1,v*h-.5));
    const ix=Math.floor(x),iy=Math.floor(y),fx=x-ix,fy=y-iy;
    const p=(iy*w+ix)*4,q=p+(ix+1<w?4:0),dy=iy+1<h?w*4:0;
    for(let k=0;k<4;k++)out[k]=(rgba[p+k]+fx*(rgba[q+k]-rgba[p+k]))*(1-fy)+(rgba[p+dy+k]+fx*(rgba[q+dy+k]-rgba[p+dy+k]))*fy;
  }
  const src=[0,0,0,0],next=[0,0,0,0];
  function rasterInk(a,b,c,levels,frame,scene){
    // Screen Y points down. Our front patch has CCW winding in world XY.
    if(scene&&(b[0]-a[0])*(c[1]-a[1])>(b[1]-a[1])*(c[0]-a[0])){const t=b;b=c;c=t;}
    const ux=b[0]-a[0],uy=b[1]-a[1],vx=c[0]-a[0],vy=c[1]-a[1],area=ux*vy-uy*vx;
    if(area>=-.0001)return;
    const {w,h,depth,image}=frame,pixels=image.data;
    const left=Math.max(0,Math.ceil(Math.min(a[0],b[0],c[0])-.5)),right=Math.min(w-1,Math.floor(Math.max(a[0],b[0],c[0])-.5));
    const top=Math.max(0,Math.ceil(Math.min(a[1],b[1],c[1])-.5)),bottom=Math.min(h-1,Math.floor(Math.max(a[1],b[1],c[1])-.5));
    if(left>right||top>bottom)return;
    const bz=b[2]-a[2],cz=c[2]-a[2],bu=b[3]-a[3],cu=c[3]-a[3],bv=b[4]-a[4],cv=c[4]-a[4];
    const dxZ=(vy*bz-uy*cz)/area,dyZ=(ux*cz-vx*bz)/area;
    const dxU=(vy*bu-uy*cu)/area,dyU=(ux*cu-vx*bu)/area;
    const dxV=(vy*bv-uy*cv)/area,dyV=(ux*cv-vx*bv)/area;
    const midZ=(a[2]+b[2]+c[2])/3,midU=(a[3]+b[3]+c[3])/(3*midZ),midV=(a[4]+b[4]+c[4])/(3*midZ);
    const tx=levels[0].w/midZ,ty=levels[0].h/midZ;
    const rho=Math.max(Math.hypot((dxU-dxZ*midU)*tx,(dxV-dxZ*midV)*ty),Math.hypot((dyU-dyZ*midU)*tx,(dyV-dyZ*midV)*ty));
    const lod=Math.min(levels.length-1,Math.max(0,Math.log2(rho)-(scene ? .5 : 0))),low=Math.floor(lod),mix=lod-low;
    const L=levels[low],H=levels[Math.min(low+1,levels.length-1)];
    const edgeA=vy<uy||(vy===uy&&vx>ux),edgeB=vy>0||(vy===0&&vx<0),edgeC=uy<0||(uy===0&&ux>0);
    for(let y=top;y<=bottom;y++){
      const py=y+.5-a[1],px=left+.5-a[0];
      let iz=a[2]+dxZ*px+dyZ*py,uq=a[3]+dxU*px+dyU*py,vq=a[4]+dxV*px+dyV*py;
      let wb=px*vy-py*vx,wc=ux*py-uy*px;
      for(let x=left;x<=right;x++,wb+=vy,wc-=uy,iz+=dxZ,uq+=dxU,vq+=dxV){
        const wa=area-wb-wc;
        if(wa>0||wb>0||wc>0||(wa===0&&!edgeA)||(wb===0&&!edgeB)||(wc===0&&!edgeC))continue;
        const pixel=y*w+x;
        if(iz+(scene?0:Math.max(1e-9,iz*2e-6))<depth[pixel])continue;
        const u=uq/iz,v=vq/iz;
        bilinear(L,u,v,src);
        if(mix>.001){bilinear(H,u,v,next);for(let k=0;k<4;k++)src[k]+=(next[k]-src[k])*mix;}
        if(scene){
          depth[pixel]=iz;
          const light=(wa*a[5]+wb*b[5]+wc*c[5])/(area*iz),look=scene.roomLight;
          const gray=look?(src[0]*.25+src[1]*.54+src[2]*.21)/255:0;
          for(let k=0;k<3;k++){
            const value=look?src[k]*(look.tint[k]*(1-.49*gray)+.49*gray)+255*look.lift[k]*(1-gray):src[k];
            pixels[pixel*4+k]=value*light;
          }
          pixels[pixel*4+3]=255;continue;
        }
        if(src[3]<.25)continue;
        const o=pixel*4,background=1-src[3]/255;
        for(let k=0;k<3;k++)pixels[o+k]=src[k]+pixels[o+k]*background;
        pixels[o+3]=src[3]+pixels[o+3]*background;
      }
    }
  }
  class Scene {
    constructor(canvas) {
      this.canvas=canvas;this.staticCache=new Map();this.ink=new Sculpt();this.overlays=[];
      this.gl=canvas.getContext('webgl',{alpha:true,antialias:true,depth:true,premultipliedAlpha:false,preserveDrawingBuffer:false});
      if(!this.gl){this.paint=canvas.getContext('2d');this.backend='Canvas 3D';return}
      this.backend='WebGL';this.initGL();
      canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();this.lost=true});
      canvas.addEventListener('webglcontextrestored',()=>{this.lost=false;this.staticCache.clear();this.initGL()});
    }
    initGL(){
      const gl=this.gl;this.p=program(gl,vs,fs);this.sky=program(gl,skyVs,skyFs);
      this.inkProg=program(gl,decalVs,decalFs);this.inkLoc={};this.inkTextures=new WeakMap();this.inkBuffer=gl.createBuffer();
      for(const name of ['aPos','aUV'])this.inkLoc[name]=gl.getAttribLocation(this.inkProg,name);
      for(const name of ['uEye','uR','uU','uF','uLens','uInk'])this.inkLoc[name]=gl.getUniformLocation(this.inkProg,name);
      this.loc={};for(const n of ['aPos','aNormal','aTint','aUV'])this.loc[n]=gl.getAttribLocation(this.p,n);
      this.indexBuffers=new WeakMap();
      for(const n of ['uEye','uR','uU','uF','uLens','uMist','uMat','uShadow','uSurface','uTimber','uShadows',
        'uCampaignEnabled','uLightClock','uGradeTint','uGradeLift','uSpot','uSpotGain'])this.loc[n]=gl.getUniformLocation(this.p,n);
      this.loc.uPointOrigin=gl.getUniformLocation(this.p,'uPointOrigin[0]');
      this.loc.uPointColor=gl.getUniformLocation(this.p,'uPointColor[0]');
      this.skyLoc={a:gl.getAttribLocation(this.sky,'a'),top:gl.getUniformLocation(this.sky,'top'),horizon:gl.getUniformLocation(this.sky,'horizon')};
      this.stream=gl.createBuffer();this.bg=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,this.bg);
      gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);
      this.matTex=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,this.matTex);this.matLoaded=false;
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array([128,128,128,255]));gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
      this.depthProg=program(gl,shadowVs,shadowFs);this.depthPos=gl.getAttribLocation(this.depthProg,'aPos');
      this.shadowTex=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,this.shadowTex);
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1024,1024,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
      for(const v of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,v,gl.NEAREST);
      for(const v of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,v,gl.CLAMP_TO_EDGE);
      this.shadowFb=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,this.shadowFb);
      gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,this.shadowTex,0);
      const depth=gl.createRenderbuffer();gl.bindRenderbuffer(gl.RENDERBUFFER,depth);gl.renderbufferStorage(gl.RENDERBUFFER,gl.DEPTH_COMPONENT16,1024,1024);
      gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,depth);
      this.canShadow=gl.checkFramebufferStatus(gl.FRAMEBUFFER)===gl.FRAMEBUFFER_COMPLETE;gl.bindFramebuffer(gl.FRAMEBUFFER,null);
    }
    begin(theme,camera,time=0){
      this.theme=theme;this.time=time;this.eye=camera.eye;this.f=unit(sub(camera.target,this.eye));
      this.roomLight=null;
      this.spot=null;
      this.overlays.length=0;
      this.r=unit(cross(this.f,Math.abs(this.f[1])>.998?[0,0,-1]:[0,1,0]));this.up=cross(this.r,this.f);
      this.lens=1/Math.tan((camera.fov||42)*Math.PI/360);
      this.viewWidth=this.logicalWidth??this.canvas.width;this.viewHeight=this.logicalHeight??this.canvas.height;
      const frameHeight=this.fieldHeight??this.viewHeight;
      this.aspect=(this.fieldWidth??this.viewWidth)/frameHeight;
      this.viewportLens=this.lens*this.viewHeight/frameHeight;
      this.ink.reset();
      this.palette=window.HellWorld.palette(theme);
      if(!this.staticCache.has(theme)){
        const shape=new Sculpt();window.HellWorld.build(shape,theme);
        const data=new Float32Array(shape.data), entry={data,decals:shape.decals};
        if(this.gl&&!this.lost){entry.buf=this.gl.createBuffer();this.gl.bindBuffer(this.gl.ARRAY_BUFFER,entry.buf);this.gl.bufferData(this.gl.ARRAY_BUFFER,data,this.gl.STATIC_DRAW)}
        this.staticCache.set(theme,entry);
      }
    }
    lightCampaign(room,focus,gain=1){
      this.roomLight=campaignLighting(room,focus,gain);
    }
    spotlight(anchor,gain){
      if(anchor&&gain>0)this.spot={x:anchor.x,y:anchor.y+anchor.size*.42,z:anchor.z,r:Math.max(.68,anchor.size*.88),gain};
    }
    overlay(draw){this.overlays.push(draw);}
    project(x,y,z){
      const rel=sub(Array.isArray(x)?x:[x,y,z],this.eye),d=dot(rel,this.f);
      const focal=this.viewHeight*.5*this.lens/Math.max(.01,d);
      return {x:this.viewWidth*.5+dot(rel,this.r)*focal,y:this.viewHeight*.5-dot(rel,this.up)*focal,visible:d>.12,depth:d};
    }
    model(kind,o={}){
      const scale=o.scale??1,a=Array.isArray(scale)?scale:[scale,scale,scale];
      const projected=Math.abs(a[1])*this.lens*this.viewHeight*.5/Math.max(.12,this.project(o.x||0,o.y||0,o.z||0).depth);
      this.ink.detailBoost=projected>150?1:0;
      try{this.ink.group({...o,sx:a[0],sy:a[1],sz:a[2]},()=>window.HellModels.draw(this.ink,kind,{time:this.time,...o}));}
      finally{this.ink.detailBoost=0;}
    }
    get dynamicShadows(){return this.canShadow&&!window.HellDisplay?.economy;}
    hero(kind,o={}){
      const {x=0,y=0,z=0,size=2,ry=0}=o;
      if(o.shadow!==false&&!this.dynamicShadows)this.shadow(x,z,size*.26,size*.16,y);
      const yaw=o.billboard===false?0:Math.atan2(this.eye[0]-x,this.eye[2]-z);
      this.ink.detailBoost=size*this.lens*this.viewHeight*.5/Math.max(.12,this.project(x,y,z).depth)>220?1:0;
      try{this.ink.group({...o,x,y,z,ry:yaw+ry,sx:size/2,sy:size/2,sz:size/2},()=>window.HellModels.draw(this.ink,kind,{time:this.time,...o}));}
      finally{this.ink.detailBoost=0;}
    }
    shadow(x,z,wx,wz,lift=0){const s=Math.max(.52,1-lift*.055);
      this.ink.group({x,z,sx:wx*s,sz:wz*s},()=>this.ink.tube([0,.016,0],[0,.026,0],1,1,'#332931',12));
    }
    box(...args){this.ink.box(...args)} ball(...args){this.ink.ball(...args)} ring(...args){this.ink.ring(...args)}
    line(a,b,r,c){this.ink.line([a,b],r,c)}
    bindInk(tile){
      const gl=this.gl;
      let texture=this.inkTextures.get(tile);
      if(texture){gl.bindTexture(gl.TEXTURE_2D,texture);return;}
      texture=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,texture);
      const source=tile.image||tile.canvas,w=source.naturalWidth||source.width,h=source.naturalHeight||source.height;
      if(tile.canvas)gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,true);
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,source);
      if(tile.canvas)gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,false);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
      const mip=(w&(w-1))===0&&(h&(h-1))===0;
      if(mip)gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,mip?gl.LINEAR_MIPMAP_LINEAR:gl.LINEAR);
      this.inkTextures.set(tile,texture);
    }
    paintBuffer(buffer,start,end,shadow,surface){
      if(start===end)return;
      const gl=this.gl,L=this.loc;gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
      if(shadow)gl.vertexAttribPointer(this.depthPos,3,gl.FLOAT,false,48,start*4);
      else{
        gl.uniform1f(L.uSurface,surface?-1:buffer===this.stream?0:1);
        if(surface){
          const tile=albedo(surface.id);if(!tile)return;
          this.bindInk(tile);
        }else if(start)gl.bindTexture(gl.TEXTURE_2D,this.matTex);
        for(const [n,size,off] of [['aPos',3,0],['aNormal',3,12],['aTint',4,24],['aUV',2,40]]){const at=L[n];gl.enableVertexAttribArray(at);gl.vertexAttribPointer(at,size,gl.FLOAT,false,48,start*4+off)}
      }
      if(!surface){gl.drawArrays(gl.TRIANGLES,0,(end-start)/12);return;}
      const {indices}=surface;
      let buf=this.indexBuffers.get(indices);
      if(!buf){
        buf=gl.createBuffer();gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,buf);
        gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,indices,gl.STATIC_DRAW);
        this.indexBuffers.set(indices,buf);
      }else gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,buf);
      gl.drawElements(gl.TRIANGLES,indices.length,gl.UNSIGNED_SHORT,0);
    }
    paintInk(staticBatches,dynamicBatches){
      const gl=this.gl,L=this.inkLoc;
      let active=false;
      for(let i=0;i<dynamicBatches.length;i++){
        if(!staticBatches[i].length&&!dynamicBatches[i].length)continue;
        const tile=expressionTile(i);if(!tile)continue;
        if(!active){
          for(const name of ['aPos','aNormal','aTint','aUV'])gl.disableVertexAttribArray(this.loc[name]);
          gl.useProgram(this.inkProg);
          for(const [n,v] of [['uEye',this.eye],['uR',this.r],['uU',this.up],['uF',this.f]])gl.uniform3fv(L[n],v);
          gl.uniform2f(L.uLens,this.viewportLens/this.aspect,this.viewportLens);
          gl.activeTexture(gl.TEXTURE0);gl.uniform1i(L.uInk,0);
          gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);gl.depthMask(false);
          gl.enable(gl.CULL_FACE);gl.enable(gl.POLYGON_OFFSET_FILL);gl.polygonOffset(-.25,-1);
          gl.bindBuffer(gl.ARRAY_BUFFER,this.inkBuffer);
          gl.enableVertexAttribArray(L.aPos);gl.vertexAttribPointer(L.aPos,3,gl.FLOAT,false,20,0);
          gl.enableVertexAttribArray(L.aUV);gl.vertexAttribPointer(L.aUV,2,gl.FLOAT,false,20,12);active=true;
        }
        this.bindInk(tile);
        for(const batch of [staticBatches[i],dynamicBatches[i]])if(batch.length){
          gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(batch),gl.DYNAMIC_DRAW);
          gl.drawArrays(gl.TRIANGLES,0,batch.length/5);
        }
      }
      if(active){
        gl.disableVertexAttribArray(L.aPos);gl.disableVertexAttribArray(L.aUV);
        gl.disable(gl.POLYGON_OFFSET_FILL);gl.disable(gl.CULL_FACE);gl.disable(gl.BLEND);gl.depthMask(true);
      }
    }
    end(){
      if(this.lost)return;
      const entry=this.staticCache.get(this.theme), dyn=this.ink.data;
      if(!this.gl){this.software(entry.data,dyn);return}
      const gl=this.gl,L=this.loc, themed=this.palette, look=this.roomLight;
      if(dyn.length){gl.bindBuffer(gl.ARRAY_BUFFER,this.stream);gl.bufferData(gl.ARRAY_BUFFER,dyn,gl.DYNAMIC_DRAW)}
      const shadows=this.dynamicShadows&&!themed.transparent;
      if(shadows){
        gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,null);gl.bindFramebuffer(gl.FRAMEBUFFER,this.shadowFb);
        gl.viewport(0,0,1024,1024);gl.clearColor(1,1,1,1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);gl.enable(gl.DEPTH_TEST);
        gl.useProgram(this.depthProg);for(const name of ['aPos','aNormal','aTint','aUV'])gl.disableVertexAttribArray(L[name]);gl.enableVertexAttribArray(this.depthPos);
        this.paintBuffer(entry.buf,0,entry.data.length,true);
        this.ink.batches((start,end,surface)=>this.paintBuffer(this.stream,start,end,true,surface));
        gl.disableVertexAttribArray(this.depthPos);gl.bindFramebuffer(gl.FRAMEBUFFER,null);
      }
      gl.viewport(0,0,this.canvas.width,this.canvas.height);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
      if(!themed.transparent){
        gl.disable(gl.DEPTH_TEST);gl.useProgram(this.sky);gl.bindBuffer(gl.ARRAY_BUFFER,this.bg);
        for(const at of [L.aPos,L.aNormal,L.aTint,L.aUV])gl.disableVertexAttribArray(at);
        gl.enableVertexAttribArray(this.skyLoc.a);gl.vertexAttribPointer(this.skyLoc.a,2,gl.FLOAT,false,0,0);
        const dim=1-.70*(this.spot?.gain||0);
        gl.uniform3fv(this.skyLoc.top,rgb(look?.sky||themed.sky).map(c=>c*dim));gl.uniform3fv(this.skyLoc.horizon,rgb(look?.mist||themed.mist).map(c=>c*dim));gl.drawArrays(gl.TRIANGLES,0,3);gl.disableVertexAttribArray(this.skyLoc.a);
      }
      gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);gl.useProgram(this.p);
      for(const [n,v] of [['uEye',this.eye],['uR',this.r],['uU',this.up],['uF',this.f],['uMist',rgb(look?.mist||themed.mist)]])gl.uniform3fv(L[n],v);
      gl.uniform1f(L.uCampaignEnabled,look?1:0);
      gl.uniform1f(L.uSpotGain,this.spot?.gain||0);
      if(this.spot){const {x,y,z,r}=this.spot;gl.uniform4f(L.uSpot,x,y,z,r);}
      if(look){
        gl.uniform1f(L.uLightClock,this.time);
        gl.uniform3fv(L.uGradeTint,look.tint);gl.uniform3fv(L.uGradeLift,look.lift);
        gl.uniform4fv(L.uPointOrigin,look.origins);gl.uniform4fv(L.uPointColor,look.colors);
      }
      gl.uniform2f(L.uLens,this.viewportLens/this.aspect,this.viewportLens);
      gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,this.matTex);
      if(!this.matLoaded&&window.HellArt?.ids.includes('materials')){
        const tex=window.HellArt.get('materials');if(tex.complete&&tex.naturalWidth){
          gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,tex);
          gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
          if((tex.naturalWidth&(tex.naturalWidth-1))===0&&(tex.naturalHeight&(tex.naturalHeight-1))===0){
            gl.generateMipmap(gl.TEXTURE_2D);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);}
          this.matLoaded=true;
        }
      }
      gl.uniform1i(L.uMat,0);gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,this.shadowTex);gl.uniform1i(L.uShadow,1);gl.uniform1f(L.uShadows,shadows?1:0);
      gl.uniform1f(L.uTimber,['rail','banquet','bridge','stage','market','tower'].includes(this.theme)?1:0);
      gl.activeTexture(gl.TEXTURE0);
      this.paintBuffer(entry.buf,0,entry.data.length,false);
      this.ink.batches((start,end,surface)=>this.paintBuffer(this.stream,start,end,false,surface));
      this.paintInk(entry.decals,this.ink.decals);
    }
    software(staticData,dynamicData){
      const c=this.paint,w=this.canvas.width,h=this.canvas.height,t=this.palette,look=this.roomLight;
      if(!this.cpu || this.cpu.w!==w || this.cpu.h!==h){
        const image=c.createImageData(w,h),size=w*h;
        this.cpu={w,h,image,pixels:new Uint32Array(image.data.buffer),depth:new Float32Array(size),
          background:new Uint32Array(size),backgroundDepth:new Float32Array(size)};
      }
      const frame=this.cpu,{pixels,depth}=frame,near=.12,focal=this.viewportLens*h*.5;
      const pack=(r,g,b)=>(255<<24)|(Math.min(255,b+.5)<<16)|(Math.min(255,g+.5)<<8)|Math.min(255,r+.5);
      const cameraPoint=(data,k,out=[0,0,0])=>{
        const x=data[k]-this.eye[0],y=data[k+1]-this.eye[1],z=data[k+2]-this.eye[2];
        out[0]=x*this.r[0]+y*this.r[1]+z*this.r[2];out[1]=x*this.up[0]+y*this.up[1]+z*this.up[2];
        out[2]=x*this.f[0]+y*this.f[1]+z*this.f[2];return out;
      };
      const screen=(p,out=[0,0,0])=>{
        out[0]=w*.5+p[0]*focal/p[2];out[1]=h*.5-p[1]*focal/p[2];out[2]=1/p[2];return out;
      };
      function raster(a,b,d,color,tint){
        // Sort by screen Y for scan conversion. Reciprocal eye depth is linear across each projected triangle.
        if(a[1]>b[1])[a,b]=[b,a];if(b[1]>d[1])[b,d]=[d,b];if(a[1]>b[1])[a,b]=[b,a];
        const dx1=b[0]-a[0],dy1=b[1]-a[1],dx2=d[0]-a[0],dy2=d[1]-a[1],area=dx1*dy2-dx2*dy1;
        const first=Math.max(0,Math.ceil(a[1]-.5)),last=Math.min(h,Math.ceil(d[1]-.5));
        if(Math.abs(area)<.0001||first>=last)return;
        const zdx=((b[2]-a[2])*dy2-(d[2]-a[2])*dy1)/area;
        const zdy=(dx1*(d[2]-a[2])-dx2*(b[2]-a[2]))/area;
        const ldx=tint?((b[3]-a[3])*dy2-(d[3]-a[3])*dy1)/area:0,ldy=tint?(dx1*(d[3]-a[3])-dx2*(b[3]-a[3]))/area:0;
        const long=dx2/dy2,upper=dy1?dx1/dy1:0,lower=d[1]!==b[1]?(d[0]-b[0])/(d[1]-b[1]):0;
        for(let y=first;y<last;y++){
          const cy=y+.5,dy=cy-a[1],one=a[0]+long*dy,two=cy<b[1]?a[0]+upper*dy:b[0]+lower*(cy-b[1]);
          const left=Math.max(0,Math.ceil(Math.min(one,two)-.5)),right=Math.min(w,Math.ceil(Math.max(one,two)-.5));
          let iz=a[2]+zdy*dy+zdx*(left+.5-a[0]);
          let il=tint?a[3]+ldy*dy+ldx*(left+.5-a[0]):0;
          for(let i=y*w+left,end=y*w+right;i<end;i++,iz+=zdx,il+=ldx){
            if(iz>=depth[i]){depth[i]=iz;
              if(tint){const light=il/iz;pixels[i]=pack(tint[0]*light,tint[1]*light,tint[2]*light);}
              else pixels[i]=color;}
          }
        }
      }
      const drawMesh=(data,surface)=>{
        const lightAt=k=>{
          let nx=data[k+3],ny=data[k+4],nz=data[k+5];
          const vx=this.eye[0]-data[k],vy=this.eye[1]-data[k+1],vz=this.eye[2]-data[k+2];
          const facing=vx*nx+vy*ny+vz*nz;
          if(facing<0){nx=-nx;ny=-ny;nz=-nz;}
          const edge=1-Math.min(1,Math.abs(facing)/(Math.sqrt(vx*vx+vy*vy+vz*vz)||1));
          const lit=.63+.49*Math.max(0,-nx*.41+ny*.73+nz*.54)+edge*edge*.16;
          const emission=data[k+9],light=lit+(1.12+.20*emission-lit)*emission;
          if(!this.spot)return light;
          const {x,y,z,r,gain}=this.spot,dy=data[k+1]-y;
          const inside=Math.max(0,1-Math.hypot(data[k]-x-.12*dy,data[k+2]-z+.16*dy)/r);
          const height=Math.max(0,1-Math.abs(dy)/(r*4));
          return light*(1+gain*(-.74+1.8*inside*height));
        };
        if(surface){
          const tile=albedo(surface.id);if(!tile)return;
          const mips=pixelMips(tile),indices=surface.indices,points=frame.points??=[];
          const vertex=k=>[...cameraPoint(data,k),data[k+10],data[k+11],lightAt(k)];
          for(let i=0;i<data.length;i+=12){
            const v=points[i/12]??=[0,0,0,0,0,0];
            cameraPoint(data,i,v);
            if(v[2]<near){v[2]=0;continue;}
            screen(v,v);
            v[3]=data[i+10]*v[2];v[4]=data[i+11]*v[2];v[5]=lightAt(i)*v[2];
          }
          for(let i=0;i<indices.length;i+=3){
            const a=points[indices[i]],b=points[indices[i+1]],c=points[indices[i+2]];
            if(a[2]&&b[2]&&c[2])rasterInk(a,b,c,mips,frame,this);
            else if(a[2]||b[2]||c[2])clipInk([vertex(indices[i]*12),vertex(indices[i+1]*12),vertex(indices[i+2]*12)],mips,this);
          }
          return;
        }
        const a=[0,0,0,0],b=[0,0,0,0],d=[0,0,0,0],tint=[0,0,0];
        for(let i=0;i<data.length;i+=36){
          cameraPoint(data,i,a);cameraPoint(data,i+12,b);cameraPoint(data,i+24,d);
          if(a[2]<near&&b[2]<near&&d[2]<near)continue;
          const visible=a[2]>=near&&b[2]>=near&&d[2]>=near;
          if(visible){
            screen(a,a);screen(b,b);screen(d,d);
            if(Math.max(a[0],b[0],d[0])<0||Math.min(a[0],b[0],d[0])>w||
              Math.max(a[1],b[1],d[1])<0||Math.min(a[1],b[1],d[1])>h)continue;
          }
          const smooth=data[i+3]!==data[i+15]||data[i+4]!==data[i+16]||data[i+5]!==data[i+17]||
            data[i+3]!==data[i+27]||data[i+4]!==data[i+28]||data[i+5]!==data[i+29];
          let red=data[i+6],green=data[i+7],blue=data[i+8];
          if(look){
            const gray=red*.25+green*.54+blue*.21, mix=.49*gray;
            red=red*(look.tint[0]*(1-mix)+mix)+look.lift[0]*(1-gray);
            green=green*(look.tint[1]*(1-mix)+mix)+look.lift[1]*(1-gray);
            blue=blue*(look.tint[2]*(1-mix)+mix)+look.lift[2]*(1-gray);
          }
          const light=lightAt(i),color=smooth?0:pack(red*light*255,green*light*255,blue*light*255);
          if(smooth){
            tint[0]=255*red;tint[1]=255*green;tint[2]=255*blue;
            a[3]=light;b[3]=lightAt(i+12);d[3]=lightAt(i+24);
          }
          if(visible){
            if(smooth){a[3]*=a[2];b[3]*=b[2];d[3]*=d[2];}
            raster(a,b,d,color,smooth?tint:null);continue;
          }
          const projectLit=p=>{const v=screen(p);if(smooth)v.push(p[3]*v[2]);return v;};
          const clip=[];
          let prev=d;
          for(const next of [a,b,d]){
            if((prev[2]<near)!==(next[2]<near)){
              const u=(near-prev[2])/(next[2]-prev[2]);clip.push(projectLit(prev.map((v,k)=>v+u*(next[k]-v))));
            }
            if(next[2]>=near)clip.push(projectLit(next));prev=next;
          }
          for(let j=1;j+1<clip.length;j++)raster(clip[0],clip[j],clip[j+1],color,smooth?tint:null);
        }
      };
      const camera=[...this.eye,...this.f,this.viewportLens,look?.room,...(this.spot?Object.values(this.spot):[])].join(',');
      if(frame.world!==staticData||frame.camera!==camera){
        depth.fill(0);
        if(t.transparent)pixels.fill(0);
        else{
          const dim=1-.70*(this.spot?.gain||0);
          const top=rgb(look?.sky||t.sky).map(c=>c*dim),bottom=rgb(look?.mist||t.mist).map(c=>c*dim);
          for(let y=0;y<h;y++){
            const v=y/Math.max(1,h-1);
            pixels.fill(pack(255*(top[0]+v*(bottom[0]-top[0])),255*(top[1]+v*(bottom[1]-top[1])),255*(top[2]+v*(bottom[2]-top[2]))),y*w,(y+1)*w);
          }
        }
        drawMesh(staticData);frame.background.set(pixels);frame.backgroundDepth.set(depth);
        frame.camera=camera;frame.world=staticData;
      }else{pixels.set(frame.background);depth.set(frame.backgroundDepth);}
      function clipInk(triangle,mips,scene){
        const project=p=>{const v=screen(p);for(let i=3;i<p.length;i++)v[i]=p[i]/p[2];return v;};
        const clip=[];let prev=triangle[2];
        for(const vertex of triangle){
          if((prev[2]<near)!==(vertex[2]<near)){
            const f=(near-prev[2])/(vertex[2]-prev[2]);
            clip.push(project(prev.map((v,k)=>v+(vertex[k]-v)*f)));
          }
          if(vertex[2]>=near)clip.push(project(vertex));prev=vertex;
        }
        for(let k=1;k+1<clip.length;k++)rasterInk(clip[0],clip[k],clip[k+1],mips,frame,scene);
      }
      this.ink.batches((start,end,surface)=>drawMesh(dynamicData.subarray(start,end),surface));
      for(const batches of [this.staticCache.get(this.theme).decals,this.ink.decals]){
        for(let i=0;i<batches.length;i++){
          const data=batches[i];if(!data.length)continue;
          const tile=expressionTile(i);if(!tile)continue;
          const mips=pixelMips(tile);
          for(let j=0;j<data.length;j+=15){
            const triangle=[0,5,10].map(k=>[...cameraPoint(data,k+j),data[j+k+3],data[j+k+4]]);
            clipInk(triangle,mips);
          }
        }
      }
      c.putImageData(frame.image,0,0);
    }
  }
  const playfieldWidth=960,playfieldHeight=540;
  let shared,activePlayfield;
  function buffer(width,height,scale=1,fieldWidth=width,fieldHeight=height){
    const pixelWidth=Math.round(fieldWidth*scale),pixelHeight=Math.round(fieldHeight*scale);
    if(!shared){
      const canvas=document.createElement('canvas');
      canvas.width=pixelWidth;canvas.height=pixelHeight;
      shared={canvas,scene:new Scene(canvas)};
    }
    if(shared.canvas.width!==pixelWidth)shared.canvas.width=pixelWidth;
    if(shared.canvas.height!==pixelHeight)shared.canvas.height=pixelHeight;
    shared.scene.logicalWidth=width;shared.scene.logicalHeight=height;
    shared.scene.fieldWidth=fieldWidth;shared.scene.fieldHeight=fieldHeight;
    return shared;
  }
  function accelerated(){
    if(!shared)buffer(playfieldWidth,playfieldHeight);
    return !!shared.scene.gl&&!shared.scene.lost;
  }
  function stage(width=playfieldWidth,height=playfieldHeight,view){
    const fullField=width===playfieldWidth&&height===playfieldHeight;
    // Adapt the 3D surface only. The 2D canvas, projected keys, hit regions
    // and typography keep their full resolution and authored coordinates.
    const pixel=activePlayfield?.scale??1;
    const ratio=activePlayfield&&fullField?(window.HellDisplay?.scale(
      activePlayfield.fieldWidth*pixel,activePlayfield.fieldHeight*pixel)??1):1;
    return buffer(width,height,pixel*ratio,
      view?.width??(fullField?activePlayfield?.fieldWidth:width),
      view?.height??(fullField?activePlayfield?.fieldHeight:height));
  }
  function playfieldBounds(ctx){
    const active=activePlayfield?.ctx===ctx?activePlayfield:null;
    const x=active?.extraX??0,y=active?.extraY??0;
    return {left:-x,right:playfieldWidth+x,top:-y,bottom:playfieldHeight+y};
  }
  // DOM bars keep their pixel size while the canvas scales, so on small
  // screens they cover more of the logical playfield.
  function hudBars(ctx){
    const bounds=playfieldBounds(ctx),field=ctx.canvas.getBoundingClientRect();
    const bars=[];
    if(!field.width||!field.height)return bars;
    const sx=(bounds.right-bounds.left)/field.width,sy=(bounds.bottom-bounds.top)/field.height;
    for(const el of document.querySelectorAll('.demo-room-header > *, .header-tools > *, .demo-beat:not([hidden])')){
      const r=el.getBoundingClientRect();
      if(!r.width||!r.height||r.bottom<=field.top||r.top>=field.bottom)continue;
      const l=bounds.left+(r.left-field.left)*sx,rt=bounds.left+(r.right-field.left)*sx;
      bars.push({left:l,right:rt,bottom:bounds.top+(r.bottom-field.top)*sy});
    }
    return bars;
  }
  function hudFloor(ctx,left,right){
    const bars=activePlayfield?.ctx===ctx?(activePlayfield.bars??=hudBars(ctx)):hudBars(ctx);
    let floor=playfieldBounds(ctx).top;
    for(const bar of bars)if(bar.right>left&&bar.left<right)floor=Math.max(floor,bar.bottom);
    return floor;
  }
  function present(ctx,canvas){
    const {left,right,top,bottom}=playfieldBounds(ctx);
    ctx.drawImage(canvas,left,top,right-left,bottom-top);
    if(canvas===shared?.canvas)for(const draw of shared.scene.overlays)draw(ctx);
  }
  function withPlayfield(ctx,draw,{wide=false}={}){
    if(activePlayfield?.ctx===ctx)return draw();
    const canvas=ctx.canvas,cw=canvas.clientWidth,ch=canvas.clientHeight;
    const gpu=accelerated();
    const aspect=wide&&cw&&ch?cw/ch:playfieldWidth/playfieldHeight;
    const fieldWidth=Math.max(playfieldWidth,Math.round(playfieldHeight*aspect));
    const fieldHeight=Math.max(playfieldHeight,Math.round(playfieldWidth/aspect));
    const extraX=(fieldWidth-playfieldWidth)/2,extraY=(fieldHeight-playfieldHeight)/2;
    // The authored action area stays centered. Extra screen space reveals the
    // surrounding 3D scene through the same focal length in logical pixels.
    const requested=Math.max(1,Math.min(cw/fieldWidth,ch/fieldHeight)*(window.devicePixelRatio||1));
    const scale=gpu?(window.HellDisplay?.density(fieldWidth,fieldHeight,undefined,requested)??requested)
      :Math.sqrt(playfieldWidth*playfieldHeight/(fieldWidth*fieldHeight));
    const width=Math.round(fieldWidth*scale),height=Math.round(fieldHeight*scale);
    if(canvas.width!==width)canvas.width=width;
    if(canvas.height!==height)canvas.height=height;
    const previous=activePlayfield;
    activePlayfield={ctx,scale,fieldWidth,fieldHeight,extraX,extraY};
    ctx.save();
    ctx.setTransform(width/fieldWidth,0,0,height/fieldHeight,extraX*width/fieldWidth,extraY*height/fieldHeight);
    try{return draw();}
    finally{ctx.restore();activePlayfield=previous;}
  }
  // Offline exporters can sample the same flat triangles and UV patches without a GPU or a document.
  function capture(draw){
    const scene=Object.assign(Object.create(Scene.prototype),{
      canvas:{width:960,height:540},overlays:[],ink:new Sculpt(),staticCache:new Map(),canShadow:true,
    });
    scene.begin('transparent',{eye:[0,1,8],target:[0,1,0],fov:36},0);
    scene.ink.flatten=true;
    draw(scene);
    return {vertices:scene.ink.data,faces:scene.ink.decals};
  }
  window.Hell3D={capture,stage,buffer,accelerated,withPlayfield,playfieldBounds,hudFloor,present,faceArt,faceCell,view:canvas=>new Scene(canvas)};
})();
