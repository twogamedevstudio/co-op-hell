(() => {
  'use strict';

  const baseForms = ['sword', 'wand'];
  const faceColors = ['#ff9a23', '#ae63fa'];
  const sprites = new Map();
  const portraits = new Map();
  // Taller weapons snap up and lean. Heavy forms stay close to the floor
  // while rope and light-casting forms visibly spring or hover.
  const motions = {
    sword:[.16,.16,11],wand:[.10,.11,8],
    pickaxe:[.16,.20,11],cart:[.07,.10,12],lantern:[.13,.22,8],crystal:[.15,.13,8],rope:[.23,.21,13],
    hammer:[.13,.26,10],anvil:[.07,.11,9],bellows:[.14,.09,10],tongs:[.19,.20,12],bucket:[.15,.24,10],
    key:[.18,.20,11],shield:[.08,.16,9],torch:[.15,.16,10],chain:[.20,.21,12],barrel:[.09,.29,12],
    witch:[.08,.06,6],
  };
  const canvas = (width,height) => Object.assign(document.createElement('canvas'), {width,height});
  const clamp = (v,lo,hi) => Math.max(lo,Math.min(hi,v));

  function face(ctx,player,x,y,size,mood='idle') {
    const cell=window.Hell3D?.faceCell?.(player,mood);
    const index = player === 1 ? 1 : 0, half = size/2;
    if (cell) {
      ctx.drawImage(cell,x-half,y-half,size,size);
      return;
    }
    ctx.save();
    ctx.translate(x,y);
    const scowl=index===0&&(mood==='idle'||mood==='blink');
    ctx.strokeStyle = '#291526';
    ctx.lineWidth = Math.max(1,size*.045);
    ctx.lineCap = 'round';
    for (const side of [-1,1]) {
      if(scowl){
        ctx.beginPath();
        ctx.moveTo(side*size*.31,-size*.34);
        ctx.lineTo(side*size*.07,-size*.20);
        ctx.stroke();
      }
      if(mood==='blink'){
        ctx.beginPath();
        ctx.moveTo(side*size*.29,-size*.09);
        ctx.lineTo(side*size*.08,-size*.06);
        ctx.stroke();
        continue;
      }
      ctx.fillStyle = '#fff7ec';
      ctx.beginPath();
      ctx.ellipse(side*size*.19, -size*.10, size*.13, size*.17, side*.18, 0, Math.PI*2);
      ctx.fill();
      ctx.fillStyle = faceColors[index];
      ctx.beginPath();
      ctx.ellipse(side*size*.18, -size*.09, size*.08, size*.12, side*.18, 0, Math.PI*2);
      ctx.fill();
      ctx.fillStyle = '#241724';
      ctx.beginPath();
      ctx.ellipse(side*size*.17, -size*.08, size*.04, size*.07, side*.18, 0, Math.PI*2);
      ctx.fill();
    }
    ctx.beginPath();
    if(scowl){
      ctx.moveTo(-size*.12,size*.21);
      ctx.quadraticCurveTo(0,size*.09,size*.12,size*.21);
    }else{
      ctx.moveTo(-size*.12,size*.13);
      ctx.quadraticCurveTo(0,size*.28,size*.14,size*.10);
    }
    ctx.stroke();
    ctx.restore();
  }

  function litColor(color,light) {
    const hex = Number.parseInt(color?.slice(1),16);
    const rgb = Number.isFinite(hex) ? [hex>>16&255,hex>>8&255,hex&255] : [165,133,207];
    const ambient = [26,19,40];
    return 'rgb('+rgb.map((channel,i) => Math.min(255,Math.round(channel*light+ambient[i]*(1-Math.min(1,light))))).join(',')+')';
  }

  function projectMesh(mesh,turn) {
    const yaw = turn*.17, pitch = .17;
    const ca = Math.cos(yaw), sa = Math.sin(yaw), cb = Math.cos(pitch), sb = Math.sin(pitch);
    return mesh.vertices.map(([x,y,z]) => {
      const u = ca*x-sa*z, toward = sa*x+ca*z;
      return [u,sb*toward-cb*y,cb*toward+sb*y];
    });
  }

  function meshSprite(mesh,turn) {
    const points = projectMesh(mesh,turn);
    let left=Infinity, right=-Infinity, top=Infinity, bottom=-Infinity;
    for (const [x,y] of points) {
      left=Math.min(x,left);
      right=Math.max(x,right);
      top=Math.min(y,top);
      bottom=Math.max(y,bottom);
    }
    const margin = 2, scale = 252/Math.max(right-left,bottom-top,.01);
    const output = canvas(Math.ceil((right-left)*scale)+margin*2,Math.ceil((bottom-top)*scale)+margin*2);
    const paint = output.getContext('2d');
    const pixels = points.map(([x,y]) => [(x-left)*scale+margin,(y-top)*scale+margin]);
    const triangles = [];
    for (const [i,indices] of mesh.faces.entries()) {
      const [a,b,c] = indices.map(index=>points[index]);
      const x1=b[0]-a[0], y1=b[1]-a[1], z1=b[2]-a[2];
      const x2=c[0]-a[0], y2=c[1]-a[1], z2=c[2]-a[2];
      const nx=y1*z2-z1*y2, ny=z1*x2-x1*z2, nz=x1*y2-y1*x2;
      const length=Math.hypot(nx,ny,nz);
      if (length<1e-8) continue;
      const key = (-nx*.40+ny*.67-nz*.61)/length;
      const light = .78+Math.max(-.37,key)*.46;
      triangles.push({indices,color:litColor(mesh.colors[i],light),depth:(a[2]+b[2]+c[2])/3});
    }
    triangles.sort((a,b)=>a.depth-b.depth);
    paint.lineWidth=.55;
    for (const {indices,color} of triangles) {
      paint.fillStyle=paint.strokeStyle=color;
      paint.beginPath();
      paint.moveTo(...pixels[indices[0]]);
      for (const index of indices.slice(1)) paint.lineTo(...pixels[index]);
      paint.closePath();
      paint.fill();
      paint.stroke();
    }
    return output;
  }

  function sprite(id,turn) {
    const mesh = window.HellDemoMeshes?.[id];
    if (!mesh?.vertices.length || !mesh.faces.length) return null;
    const key=id+'/'+turn;
    if (!sprites.has(key)) {
      sprites.set(key,meshSprite(mesh,turn));
    }
    return sprites.get(key);
  }

  function fallback(ctx,id,w,h) {
    ctx.fillStyle=id==='wand'?'#79cfc5':'#c295d8';
    ctx.strokeStyle='#f2d293';
    ctx.lineWidth=2.5;
    ctx.beginPath();
    ctx.moveTo(-w*.39,-h*.29);
    ctx.lineTo(-w*.27,-h*.78);
    ctx.lineTo(0,-h*.96);
    ctx.lineTo(w*.32,-h*.70);
    ctx.lineTo(w*.40,-h*.31);
    ctx.lineTo(w*.18,-h*.06);
    ctx.lineTo(-w*.19,-h*.09);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  function draw(ctx,id,x,y,size,opts={}) {
    if (!(size>0)) return;
    const {
      player,time=0,moving=false,action=false,face:showFace=true,
      mood=typeof showFace==='string'?showFace:action?'action':'idle',maxWidth=Infinity,
    }=opts;
    const witch = id==='witch', active = player===0||player===1;
    const [spring,rock,frequency]=motions[id]||[.13,.12,10];
    const strength = clamp(Math.abs(Number(moving))||0,0,1);
    const phase = (time||0)*(frequency+strength*2)+(player===1?1.1:0);
    const animated = active||witch;
    const step = Math.sin(phase), bounce = Math.abs(step);
    const turn = animated ? Math.round(Math.sin(phase*.35)*(witch?1.35:1+strength*.58)) : 1;
    const painted=active&&showFace;
    const model=painted||baseForms.includes(id)?portraitSprite(id,player??0,painted?mood:false,turn):null;
    const art=model||sprite(id,turn), ratio=art?art.width/art.height:.64;
    const h=Math.max(1,Math.min(size,maxWidth/ratio)), w=h*ratio;
    const lift = animated ? h*spring*(witch ? .58+.42*step : .15+bounce*(.20+.65*strength)+(action?.21:0)) : 0;
    const tilt = animated ? rock*(step*(.20+.80*strength)+(action?(player===0?-.84:.84):0)) : 0;
    ctx.save();
    ctx.fillStyle=witch?'#180a2a9a':'#120a18a0';
    ctx.beginPath();
    ctx.ellipse(x,y+2,Math.min(w*.46,h*.55),h*.07,0,0,Math.PI*2);
    ctx.fill();
    ctx.translate(x,y-lift);
    ctx.rotate(tilt);
    if (animated && strength) {
      const squash = .06*(1-bounce)*strength;
      ctx.scale(1+squash,1-squash);
    }
    if (art) ctx.drawImage(art,-w/2,-h,w,h);
    else fallback(ctx,id,w,h);
    if (painted&&!model) face(ctx,player,0,-h*.55,Math.min(w*.8,h*.36),mood);
    ctx.restore();
  }

  function portraitSprite(form,player,mood,turn){
    const id=typeof form==='string'?form:form.id;
    const models=window.HellDemoModels3D,renderer=window.Hell3D;
    const ready=renderer?.faceArt?.();
    const key=[ready,id,form.level||0,player,mood,turn].join('/');
    let crop=portraits.get(key);
    if(!crop&&renderer&&models){
      const resolution=256,output=canvas(resolution,resolution);
      const layer=output.getContext('2d',{willReadFrequently:true});
      const {canvas:source,scene}=renderer.buffer(resolution,resolution);
      const asset=window.HellDemoMeshes?.[id];
      const extent=asset?Math.max(...asset.vertices.map(p=>Math.abs(p[0])))*2:1;
      const distance=2.78*Math.max(1,extent);
      scene.begin('transparent',{eye:[distance*.13,.5+distance*.22,distance],target:[0,.51,0],fov:28},.32);
      const pose={player,size:1,time:.32,anchored:true,shadow:false,parts:[],face:mood,ry:-turn*.17};
      models.hero(scene,form,pose);
      scene.end();
      layer.drawImage(source,0,0);
      if(mood&&!ready){
        const anchor=scene.project(models.facePoint(scene,form,pose));
        face(layer,player,anchor.x,anchor.y,models.faceSize(form)*resolution/(distance*.5),mood);
      }
      const pixels=layer.getImageData(0,0,resolution,resolution).data;
      let minX=resolution,minY=resolution,maxX=-1,maxY=-1;
      for(let y=0;y<resolution;y++)for(let x=0;x<resolution;x++){
        if(pixels[(y*resolution+x)*4+3]<22)continue;
        minX=Math.min(x,minX);minY=Math.min(y,minY);maxX=Math.max(x,maxX);maxY=Math.max(y,maxY);
      }
      if(maxX>minX&&maxY>minY){
        const width=maxX-minX+1,height=maxY-minY+1;
        crop=canvas(width,height);
        crop.getContext('2d').drawImage(output,minX,minY,width,height,0,0,width,height);
        if(ready){
          if(portraits.size>=96)portraits.delete(portraits.keys().next().value);
          portraits.set(key,crop);
        }
      }
    }
    return crop;
  }

  function portrait(ctx,form,player,mood='idle'){
    const crop=portraitSprite(form,player,mood,0);
    const {width,height}=ctx.canvas;
    if(!crop){
      draw(ctx,typeof form==='string'?form:form.id,width/2,height*.88,height*.74,{player,mood,maxWidth:width*.86});
      return;
    }
    const scale=Math.min(width*.92/crop.width,height*.91/crop.height);
    const w=crop.width*scale,h=crop.height*scale;
    ctx.drawImage(crop,(width-w)/2,(height-h)/2,w,h);
  }

  function props(ctx,stage,time=0) {
    const models = window.HellDemoCampaign?.props?.[stage];
    if (!models?.length) return;
    ctx.save();
    ctx.fillStyle='#1a1026ae';
    ctx.fillRect(236,446,488,17);
    ctx.fillStyle='#be849352';
    ctx.fillRect(236,446,488,1);
    ctx.globalAlpha*=.57;
    for (const [index,model] of models.entries()) {
      const x=288+index*96;
      draw(ctx,model.id,x,448,31,{time,face:false,maxWidth:71});
    }
    ctx.restore();
  }

  window.HellDemoArt=Object.freeze({draw,face,portrait,props});
})();
