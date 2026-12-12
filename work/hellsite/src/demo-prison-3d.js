(() => {
  'use strict';

  const TAU=2*Math.PI;
  const colors={
    black:'#181e2b',slate:'#424c60',bevel:'#687785',iron:'#374357',silver:'#9caec2',
    brass:'#b79070',gold:'#ffd28e',mint:'#85f4d6',lilac:'#c698ec'
  };
  const roles=[colors.gold,colors.mint];
  const candidateAnchors={
    shield:{x:-6.62,y:.16,z:-2.86,size:1.10,ry:.26,rz:-.16},
    tongs:{x:3.94,y:.98,z:-3.92,size:.89,ry:-.19,rz:.12},
    chain:{x:-2.66,y:.81,z:-4.10,size:.89,ry:.12,rz:.05},
    key:{x:1.44,y:.99,z:-3.85,size:.77,ry:-.22,rz:-.32},
    barrel:{x:5.80,y:.12,z:-2.76,size:.98,ry:.35}
  };
  const dimFallback={chain:'padlock',barrel:'chest',tongs:'padlock'};
  const clamp=(n,min,max)=>Math.max(min,Math.min(max,n));
  const glow=(color,emissive=.74)=>({color,emissive});
  const map=([x,y])=>[(x-480)/52,0,(y-296)/23.5];
  const gateDepth=-3.36;
  const gateHole=(slot,count)=>[(slot-(count-1)/2)*.61,2.93,gateDepth+.41];
  const reduced=()=>(window.HellDisplay?.lowMotion??window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)??false;
  const pulse=value=>clamp(Number(value)||0,0,1);
  const smooth=t=>t*t*(3-2*t);
  const zones=[[150,216,478,412],[482,216,810,412]];
  const bridgeTop=.30, bridgeLift=.20;

  function chevrons(d,path,color,time,y,scale){
    const gap=.52*scale, s=1.35*scale;
    let step=.18*scale+(time*1.1*scale)%gap;
    for(let k=1;k<path.length;k++){
      const [x,,z]=path[k-1], dx=path[k][0]-x, dz=path[k][2]-z, length=Math.hypot(dx,dz);
      if(length<1e-6)continue;
      const ux=dx/length, uz=dz/length;
      while(step<length-(k===path.length-1?.15*scale:0)){
        const px=x+ux*step, pz=z+uz*step;
        d.line([[px-.12*s*ux-.11*s*uz,y,pz-.12*s*uz+.11*s*ux],[px+.12*s*ux,y,pz+.12*s*uz],
          [px-.12*s*ux+.11*s*uz,y,pz-.12*s*uz-.11*s*ux]],.03*scale,glow(color,.9),4);
        step+=gap;
      }
      step-=length;
    }
  }

  function offsetPath(path,side,r){
    const normal=(a,b)=>{
      const dx=b[0]-a[0], dz=b[2]-a[2], l=Math.hypot(dx,dz)||1;
      return [-dz/l,dx/l];
    };
    return path.map((p,k)=>{
      const prev=k>0?normal(path[k-1],p):null, next=k<path.length-1?normal(p,path[k+1]):null;
      const [nx,nz]=prev&&next?[prev[0]+next[0],prev[1]+next[1]]:(prev||next);
      const f=side*r/(prev&&next?1+prev[0]*next[0]+prev[1]*next[1]:1);
      return [p[0]+nx*f,p[1],p[2]+nz*f];
    });
  }

  function beam(d,a,b,r,color){
    d.tube(a,b,r,r,color,5);
  }

  function column(d,x,z,h){
    d.box(x,.14,z,.64,.28,.65,colors.black);
    d.box(x,.33,z,.57,.14,.61,colors.bevel);
    d.box(x,h*.52,z,.43,h-.34,.47,colors.slate);
    d.box(x,h-.12,z,.68,.20,.65,colors.bevel);
    for(const y of [.71,1.24,1.76])d.box(x,y,z,.46,.043,.49,'#382d45');
  }

  function cage(d,x,z,kind) {
    const stones=['#303e50','#495163','#4a4c58'];
    d.box(x,1.45,z-.23,2.90,2.65,.49,'#29313c');
    d.box(x,1.18,z+.026,2.16,2.28,.16,colors.black);
    d.box(x,.14,z+.38,2.56,.21,.66,stones[kind%stones.length]);
    const arch=[[-1.3,.12],[-1.3,1.80],[-1.08,2.17],[-.59,2.52],[0,2.64],[.59,2.52],[1.08,2.17],[1.3,1.8],[1.3,.12]];
    for(let i=1;i<arch.length;i++){
      const a=arch[i-1],b=arch[i];
      beam(d,[x+a[0],a[1],z+.29],[x+b[0],b[1],z+.29],.146,stones[i%stones.length]);
    }
    for(let i=-2;i<=2;i++){
      const height=2.18-Math.abs(i)*.15;
      d.box(x+i*.37,height/2,z+.26,.075,height,.092,colors.iron);
      d.box(x+i*.37,height*.57,z+.318,.032,height*.91,.018,colors.silver);
    }
    for(const y of [.43,1.62])d.box(x,y,z+.295,1.94,.089,.10,colors.iron);
    d.box(x+.32,1.18,z+.36,.27,.27,.08,'#796278');
    d.ball(x+.32,1.2,z+.409,.045,.047,.026,glow(kind%2?'#dfb0fa':'#9de6ec',.44),0);
    // A muted rune lights the stones inside each cell.
    d.ring(x,1.55,z+.12,.26,.012,glow('#a888d7',.47),'xy',12);
  }

  function sconce(d,x,z,t,i){
    d.box(x,1.49,z,.31,.40,.20,colors.iron);
    beam(d,[x,1.42,z+.15],[x,1.77,z+.35],.066,colors.brass);
    d.tube([x,1.74,z+.35],[x,1.83,z+.35],.11,.20,colors.iron,7);
    const lift=2.16+.10*Math.sin(t*8.5+i*2);
    const tint=i<2?'#72c8ff':'#ff9b54';
    d.tube([x,1.86,z+.35],[x+.05*Math.sin(t*6+i),lift,z+.34],.19,.018,glow(tint,.98),6);
    d.ball(x,1.92,z+.35,.097,.16,.086,glow(i<2?'#d0faff':'#fff0ca',.94),1);
    for(let j=0;j<5;j++){
      const age=(t*(.56+j*.055)+j*.21)%1;
      const h=.024*(1-age), dx=.27*Math.sin(j*2.4+age*2)*age;
      d.tube([x+dx,2.06+age*.85,z+.38],[x+dx*.97,2.12+age*.87,z+.39],h,0,glow(tint,.95-age*.50),4);
    }
  }

  function floor(d){
    for(const side of [-1,1]){
      const x=side*4.16;
      d.box(x,.025,.49,6.37,.06,9.39,'#232b36');
      for(let row=0;row<7;row++)for(let tile=0;tile<4;tile++){
        const xx=x-2.35+tile*1.56, z=-3.35+row*1.34;
        const stone=side<0?['#46596b','#455164','#536174']:['#3d5059','#4d5b62','#4c515a'];
        d.box(xx,.064,z,1.51,.025,1.29,stone[(tile+row*7)%3]);
      }
      for(const z of [-4.12,5.24])d.box(x,.096,z,6.39,.019,.064,colors.brass);
      for(const edge of [-3.16,3.16])d.box(x+edge,.096,.56,.067,.019,9.36,colors.brass);
      for(const z of [-3.78,3.74])for(let i=-2;i<=2;i++){
        d.box(x+i*1.17,.087,z,.91,.026,.39,'#303b48');
        for(let j=-1;j<=1;j++)d.box(x+i*1.17+j*.21,.105,z,.059,.023,.36,'#72808a');
      }
      d.box(side*7.31,.24,.55,.42,.34,9.37,'#443a53');
      d.box(side*7.31,.44,.55,.58,.10,9.49,colors.bevel);
    }
    for(const x of [-7.12,-3.94,3.94,7.12])column(d,x,-4.42,2.82);
    for(const [i,x] of [-5.52,-2.43,2.43,5.52].entries())cage(d,x,-4.72,i);
    for(const z of [-4.03,4.05]){
      d.box(0,.13,z,1.58,.20,.21,colors.black);
      d.box(0,.27,z,1.64,.06,.25,colors.brass);
    }
    for(const x of [-.50,.50]){
      d.box(x,.12,.02,.071,.028,8.10,'#867085');
    }
    d.box(0,.093,.11,.91,.032,8.05,'#332c47');
    for(let z=-3.8;z<=4;z+=.63){
      d.box(0,.11,z,.64,.019,.024,'#71617e');
    }
  }

  function prop(scene,id,position){
    if(window.HellDemoModels3D?.prop){
      window.HellDemoModels3D.prop(scene,id,position);
    }else{
      const {size,...opts}=position;
      scene.model(dimFallback[id]||id,{...opts,scale:size});
    }
  }

  function fittings(d){
    const {key,tongs,chain}=candidateAnchors;
    d.box(key.x,1.35,key.z-.18,.48,.60,.12,colors.iron);
    beam(d,[key.x,1.55,key.z-.16],[key.x,1.47,key.z+.02],.052,colors.brass);
    d.box(tongs.x,.83,tongs.z-.13,.67,.30,.40,colors.black);
    d.box(tongs.x,.99,tongs.z-.13,.74,.055,.45,colors.brass);
    d.box(chain.x,1.66,chain.z-.18,.28,.30,.20,colors.iron);
    d.ring(chain.x,1.66,chain.z-.02,.13,.032,colors.brass,'xy',12);
  }

  function candidates(scene,effect,transform){
    for(const [id,anchor] of Object.entries(candidateAnchors)){
      if(effect&&!effect.showProp(transform,id))continue;
      const look=effect?.propLook(transform,id);
      prop(scene,id,{...anchor,time:.35,...look});
    }
  }

  function gateFrame(d,z){
    for(const side of [-1,1]){
      const x=side*1.0;
      d.box(x,.18,z,.58,.36,.80,colors.black);
      d.box(x,1.55,z,.36,2.78,.55,colors.slate);
      d.box(x,2.91,z,.61,.22,.66,colors.bevel);
      d.box(x,1.28,z+.30,.23,.21,.075,colors.brass);
    }
    for(let k=0;k<7;k++){
      const a=k*Math.PI/7, b=(k+1)*Math.PI/7;
      const x0=1.04*Math.cos(a), x1=1.04*Math.cos(b);
      beam(d,[x0,2.86+.62*Math.sin(a),z],[x1,2.86+.62*Math.sin(b),z],.18,k%2?colors.bevel:colors.slate);
    }
    d.box(0,2.88,z+.09,2.02,.11,.35,colors.brass);
  }

  function room(d){
    floor(d);
    gateFrame(d,gateDepth);
    fittings(d);
  }

  function portcullis(scene,{complete,keyCount,opening}){
    const d=scene.ink,z=gateDepth,lift=opening*2.59;
    d.box(0,2.93,z+.29,2.16,.49,.20,'#2d3548');
    for(let slot=0;slot<keyCount;slot++){
      const [x,y]=gateHole(slot,keyCount), lit=slot<complete;
      const tint=lit?glow('#ffdb80',.96):'#101523';
      d.ring(x,y,z+.423,.20,.036,lit?glow(colors.gold):'#b4a6bc','xy',16);
      d.tube([x,y+.045,z+.40],[x,y+.045,z+.442],.075,.075,tint,12);
      d.box(x,y-.055,z+.432,.073,.14,.045,tint);
    }
    if(opening>0){
      d.ring(0,.11,z,1.03,.043,glow(colors.mint),'xz',23);
      d.tube([0,.15,z-.04],[0,.62,z-.04],.98,.63,glow(colors.mint,.29),18);
    }
    if(lift>=2.56)return;
    for(let k=-3;k<=3;k++){
      const x=k*.235, length=2.60-lift;
      d.box(x,lift+.15+length/2,z,.086,length,.109,colors.silver);
      d.tube([x,lift+.15,z],[x,lift+.041,z],.059,.013,colors.silver,5);
    }
    for(const y of [.41,1.45,2.30])if(y+lift<2.68)d.box(0,y+lift,z+.04,1.63,.12,.143,colors.iron);
  }

  function wardenFace(scene,point,scale,lit){
    const {x,y,visible,depth}=scene.project(point);
    if(!visible)return;
    const r=Math.max(5,.145*scale*scene.viewHeight*scene.lens/depth);
    scene.overlay(ctx=>{
      ctx.save();
      ctx.beginPath();ctx.ellipse(x,y,r,r*.73,0,0,TAU);
      ctx.fillStyle=lit?colors.gold:'#e1e5fb';
      ctx.strokeStyle=colors.black;ctx.lineWidth=Math.max(1.5,r*.16);
      ctx.fill();ctx.stroke();
      ctx.fillStyle=colors.black;
      for(const side of [-1,1]){
        ctx.beginPath();ctx.ellipse(x+side*r*.31,y,r*.115,r*.16,0,0,TAU);ctx.fill();
      }
      ctx.restore();
    });
  }

  function puzzle(scene,data,active,add,{point=map,scale=1,hole=gateHole}={}){
    const {state,mission,plates,signs,rungs,selected}=data;
    const {elapsed,ghosts,keys,actors,seal,trails,warden}=state,d=scene.ink,low=reduced();
    const at=(x,y,h=.11)=>{
      const p=point([x,y]);
      return [p[0],p[1]+h*scale,p[2]];
    };
    const ring=(p,r,tint,w=.036)=>d.ring(...p,r*scale,w*scale,glow(tint),'xz',19);
    const pad=(p,r,tint)=>d.tube(p,[p[0],p[1]+.11*scale,p[2]],r*scale,r*scale,tint,14);
    const note=(text,p,tint,size)=>{if(active)add?.(text,p,tint,size);};
    if(mission.active?.id==='warden')for(const g of ghosts){
      const tint=g.lit?colors.gold:'#b9bee7';
      const aim=selected.some(t=>t?.kind==='warden'&&t.id===g.id);
      const hover=low||warden.phase==='shuffle'?0:Math.sin(elapsed*5)*.065;
      const [x,y,z]=at(g.x,g.y,.77+hover);
      ring(at(g.x,g.y),.58,aim?'#fff2ca':tint,aim?.067:.03);
      d.tube([x+.18*scale,y-.63*scale,z-.16*scale],[x,y-.27*scale,z],.033*scale,.31*scale,glow(tint,.48),8);
      d.ball(x,y,z,.39*scale,.46*scale,.34*scale,glow(tint,.55),1);
      d.tube([x,y+.32*scale,z],[x,y+.46*scale,z],.34*scale,.26*scale,colors.iron,10);
      if(active)wardenFace(scene,d.point([x,y+.04*scale,z+.30*scale]),scale,g.lit);
      else for(const side of [-1,1])d.ball(x+side*.13*scale,y+.04*scale,z+.30*scale,.049*scale,.066*scale,.038*scale,colors.black,0);
      if(g.lit){
        ring([x,y-.16*scale,z],.46,colors.mint,.063);
        ring([x,y+.16*scale,z],.42,colors.gold,.047);
        const key=at(g.x,g.y,1.42+hover);
        prop(scene,'key',{x:key[0],y:key[1],z:key[2],size:.45*scale,ry:.3});
      }
    }
    if(mission.active?.id==='seal'){
      const rail=(a,b,w,tint)=>d.line([at(...a,.14),at(...b,.14)],w*scale,glow(tint,.92),5);
      const [left,right]=[plates[0][0][0],plates[1][0][0]];
      for(const [,y] of plates[0])rail([left,y],[right,y],.052,'#cbbaf5');
      for(const {x,row} of rungs){
        const [y,ty]=[plates[0][row][1],plates[0][row+1][1]];
        rail([x,y],[x,ty],.061,'#f5c6ed');
        for(const junction of [y,ty])
          d.ball(...at(x,junction,.16),.09*scale,.047*scale,.09*scale,glow('#fff2fd'),0);
      }
      const locked=elapsed<seal.retryAt;
      // Only an actual player selection lights the corresponding route across the ladder.
      const source=seal.armed.findIndex(id=>id!==null);
      if(source>=0&&!locked){
        let row=seal.armed[source];
        const path=[at(...plates[source][row],.245)];
        for(const rung of (source?[...rungs].reverse():rungs)){
          if(rung.row!==row&&rung.row+1!==row)continue;
          path.push(at(rung.x,plates[0][row][1],.245));
          row=2*rung.row+1-row;
          path.push(at(rung.x,plates[0][row][1],.245));
        }
        const tip=at(...plates[1-source][row],.245);
        path.push(tip);
        d.line(path,.086*scale,glow(roles[source],1.05),6);
        ring(tip,.68+(low?0:.09*Math.sin(elapsed*7)),roles[1-source],.064);
        if(!low)chevrons(d,path,roles[1-source],elapsed,tip[1]+.08*scale,scale);
      }
      plates.forEach((bank,i)=>bank.forEach(([x,y],id)=>{
          const marked=seal.pairs.some(pair=>pair[i]===id);
          const armed=seal.armed[i]===id;
          const aimed=selected[i]?.kind==='seal'&&selected[i].id===id;
          const p=at(x,y), tint=locked&&!marked?'#ff9c8d':roles[i];
          pad(p,.47,armed?glow(roles[i],.52):marked?'#486958':'#252e43');
          ring([p[0],p[1]+.11*scale,p[2]],.44,aimed||armed?'#fff4cc':tint,aimed||armed?.074:.035);
          // Keep the sigil readable even when a player is standing on this plate.
          const side=i?1:-1;
          const sign=at(x+side*(scale===1?54:59),y,.28);
          d.line([at(x+side*19,y,.22),sign],.029*scale,glow(tint,.72),4);
          note(marked?'✓':signs[i][id],sign,armed?'#fff4cc':tint,17);
        })
      );
    }
    const slab=(x0,y0,x1,y1,h,thick,tint)=>{
      const p=at(x0,y0,h), q=at(x1,y1,h);
      d.box((p[0]+q[0])/2,p[1]-thick*scale/2,(p[2]+q[2])/2,Math.abs(q[0]-p[0]),thick*scale,Math.abs(q[2]-p[2]),tint);
    };
    const outline=(x0,y0,x1,y1,h,w,tint)=>
      d.line([at(x0,y0,h),at(x1,y0,h),at(x1,y1,h),at(x0,y1,h),at(x0,y0,h)],w*scale,tint,4);
    function abyss(i,points,grow){
      const xs=points.map(p=>p[0]), ys=points.map(p=>p[1]);
      const core=[Math.min(...xs),Math.min(...ys),Math.max(...xs),Math.max(...ys)];
      const [x0,y0,x1,y1]=zones[i].map((v,k)=>core[k]+(v-core[k])*grow);
      const cx=(x0+x1)/2, cy=(y0+y1)/2, flicker=low?0:Math.sin(elapsed*5+i)*.12;
      slab(x0,y0,x1,y1,.15,.07,'#07030d');
      ['#3d1a63','#2a1147','#1b0b30'].forEach((tint,k)=>{
        const f=(k+1)*.2;
        outline(x0+(cx-x0)*f,y0+(cy-y0)*f,x1-(x1-cx)*f,y1-(y1-cy)*f,.155,.024,glow(tint,.5-k*.12));
      });
      outline(x0,y0,x1,y1,.165,.05,glow('#b27dff',.82+flicker));
      outline(x0-4,y0-2,x1+4,y1+2,.16,.026,glow('#5b2b8c',.6));
      if(low)return;
      for(let m=0;m<10;m++){
        const life=(elapsed*.5+m*.37)%1, u=(m*.618)%1, edge=u*4, side=Math.floor(edge), f=edge-side;
        const [ex,ey]=[[x0+(x1-x0)*f,y0],[x1,y0+(y1-y0)*f],[x1-(x1-x0)*f,y1],[x0,y1-(y1-y0)*f]][side];
        const p=at(ex+(cx-ex)*life*.7,ey+(cy-ey)*life*.7,.2-life*.04), r=.07*(1-life)*scale;
        d.ball(...p,r,r,r,glow(m%3?'#9a63e8':'#e0b8ff',.9-life*.6),0);
      }
    }
    function bridge(world,color){
      const w=.74*scale, base=.15*scale, top=bridgeTop*scale, floorY=world[0][1];
      for(let k=1;k<world.length;k++){
        const p=world[k-1], q=world[k], cx=(p[0]+q[0])/2, cz=(p[2]+q[2])/2;
        const lx=Math.abs(q[0]-p[0])+w, lz=Math.abs(q[2]-p[2])+w;
        d.box(cx,floorY+(base+top)/2,cz,lx,top-base,lz,'#3b4053');
        d.box(cx,floorY+top+.012*scale,cz,lx-.08*scale,.024*scale,lz-.08*scale,'#6d7389');
      }
      for(const side of [-1,1]){
        const edge=offsetPath(world,side,w/2-.03*scale);
        d.line(edge.map(p=>[p[0],floorY+top+.03*scale,p[2]]),.018*scale,glow(color,.7),4);
        d.line(edge.map(p=>[p[0],floorY+top+.20*scale,p[2]]),.022*scale,colors.iron,5);
        d.line(edge.map(p=>[p[0],floorY+top+.36*scale,p[2]]),.028*scale,glow(color,.62),5);
        for(const p of edge)d.box(p[0],floorY+top+.19*scale,p[2],.07*scale,.38*scale,.07*scale,colors.iron);
      }
    }
    if(mission.active?.id==='chain')trails.forEach((trail,i)=>{
      const {points,next,active,done}=trail, a=actors[i], color=roles[i];
      const world=points.map(p=>at(...p,0)), t=low?0:elapsed, beat=low?0:Math.sin(elapsed*6);
      const goalHeight=active?bridgeTop+.01:.155, end=at(...points.at(-1),goalHeight);
      if(active){
        abyss(i,points,low?1:smooth(pulse((elapsed-trail.startedAt)/.45)));
        bridge(world,color);
        chevrons(d,[world[Math.max(0,next-1)],...world.slice(next)],color,t,world[0][1]+(bridgeTop+.06)*scale,scale);
        ring(end,.46+.05*beat,'#fff4cc',.05);
      }else if(!done){
        const start=at(...points[0],.155), here=at(a.x,a.y,.13);
        d.line(world.map(p=>[p[0],p[1]+.12*scale,p[2]]),.022*scale,glow(color,.3),4);
        pad(start,.36,colors.iron);
        ring(start,.42+.07*beat,'#fff4cc',.06);
        ring(start,.52+.07*beat,color,.035);
        if(Math.hypot(here[0]-start[0],here[2]-start[2])>.5*scale)
          chevrons(d,[here,start],color,t,here[1],scale);
        const key=window.HellFormTools.key(i,data.tools[i].input);
        note(`${window.HellTouchControls?.cue(key)??key} 출발`,at(...points[0],.62),color,18);
      }
      pad(end,.30,done?glow(color):colors.iron);
      ring(end,.39,color,.043);
      if(done)note('✓',at(...points.at(-1),.29),color,14);
      const fall=trail.fallPoint&&elapsed-trail.fallenAt;
      if(fall!==null&&fall>=0&&fall<.45){
        const f=fall/.45, hole=at(...trail.fallPoint,.14), sink=at(...trail.fallPoint,.85-f*.8), r=.34*(1-f)*scale;
        d.tube(hole,[hole[0],hole[1]+.012*scale,hole[2]],.62*scale,.62*scale,'#07030c',16);
        ring(hole,.66-.2*f,'#b27dff',.05);
        ring(hole,.8-.3*f,'#ff9c8d',.04);
        if(r>0)d.ball(...sink,r,r,r,glow(color,.7),1);
      }
    });
    for(const [slot,key] of keys.entries()){
      const age=elapsed-key.at, t=pulse(age/.61), end=hole(slot,data.keyCount), from=at(...key.point,.78);
      if(key.id==='chain'&&age<.78)note('함께 도착!',at(...key.point,2.15),colors.gold,18);
      if(age<.61){
        const pos=low?end:from.map((v,i)=>v+(end[i]-v)*t+(i===1?.70*scale*Math.sin(t*Math.PI):0));
        prop(scene,'key',{x:pos[0],y:pos[1],z:pos[2],size:.68*scale,ry:low?0:elapsed*6});
      }
      if(age>.46&&age<.91){
        const burst=pulse((age-.46)/.13)*pulse((.91-age)/.24);
        window.HellToolEffects3D.impactBurst(d,end,burst,{scale,tint:colors.gold,accent:colors.mint,plane:'xy',low});
      }
      if(age<1.08){
        window.HellToolEffects3D.impactBurst(d,at(...key.point,.19),1-age/1.08,{scale,tint:colors.gold,accent:colors.mint,heavy:true,low});
      }
    }
    const fx=window.HellRunawayCart3D;
    if(fx&&active){
      const lantern=data.lantern;
      if(lantern){
        if(mission.active?.id==='seal')plates.forEach((bank,i)=>bank.forEach(([x,y],id)=>{
          if(lantern.plates[i][id])ring(at(x,y,.24),.56,'#ffd98a',.05);
        }));
        if(mission.active?.id==='warden')ghosts.forEach((g,i)=>{
          if(lantern.ghosts[i])ring(at(g.x,g.y,.16),.72,'#cfe8ff',.045);
        });
      }
      if(seal.hot&&mission.active?.id==='seal'){
        const [x,y]=plates[1][seal.hot.id];
        fx.heatGlow(scene,at(x,y,.13),.62*scale,elapsed,low);
      }
      if(state.steam)fx.steamBurst(scene,at(...state.steam.point,.3),(elapsed-state.steam.at)/.9,low,scale);
      if(state.shockwave)fx.shockRing(scene,at(...state.shockwave.point,.14),(elapsed-state.shockwave.at)/.7,low,scale);
      if(mission.active?.id==='warden'){
        const a=actors[0];
        for(const g of ghosts)if(g.snaredUntil>elapsed)fx.ropeSnare(scene,at(a.x,a.y,.9),at(g.x,g.y,.8),scale);
      }
    }
    for(const event of state.feedback){
      if(!event||elapsed-event.at>.78||keys.some(k=>k.at===event.at&&k.point===event.point))continue;
      if(!event.good)ring(at(...event.point),.64,'#ff998c',.064);
      const label=event.label==='룬 연결!'?'✓':event.label.includes('불일치')?'다른 짝!':
        event.label.startsWith('가짜!')?'가짜!':event.label.startsWith('낭떠러지')?'출발!':event.label;
      note(label,at(...event.point,1.06),event.good?colors.gold:'#ffafa5',15);
    }
    return actors.map((a,i)=>{
      const last=state.strikes[i], target=last&&elapsed-last.at<.37?last.point:selected[i]?.point;
      return target?at(...target,.45):at(a.x,a.y,.50);
    });
  }

  function effects(scene,data,forms,actors,targets,time,{scale=1,lowMotion}={}){
    if(!targets)return;
    const items=data.tools.map((tool,i)=>{
      const last=data.state.strikes[i];
      return {...tool,id:forms[i].id,fired:last?pulse(1-(data.state.elapsed-last.at)/.37):0};
    });
    window.HellToolEffects3D.draw(scene,items,actors,targets,time,{scale,lowMotion});
  }

  function runeTitle(state,detail){
    const seal=state.seal;
    if(!seal)return '짝 잇기 '+detail;
    if(state.elapsed<seal.retryAt)return '다시! '+detail;
    const source=seal.armed.findIndex(n=>n!==null);
    return (source<0?((seal.pairs.length%2)+1)+'P 먼저':(2-source)+'P 짝 잇기')+'  '+detail;
  }
  function status(ctx,{state,mission},y=77,boss=false){
    const {active,detail}=mission;
    const pill=window.HellDemoMineForge3D.statusPill;
    const title=!active?'열렸다!':active.id==='warden'?({watch:'금빛을 기억해',shuffle:'눈으로 따라가',guess:'2P · 찾아!',reveal:'2P · 비추기',catch:'1P · 잡기'})[state.warden?.phase]??(detail||'찾았다!'):
      active.id==='seal'?runeTitle(state,detail):'다리 건너기 '+detail;
    pill(ctx,boss?`열쇠 ${state.keys.length}/3 · ${title}`:title,480,y,colors.gold);
  }

  function prisonMood({state:s,mission,tools},i){
    const t=s.elapsed,task=mission.active?.id,key=s.keys.at(-1);
    if(s.lost)return 'lose';
    if(key&&t-key.at<.61)return 'cheer';
    if(s.opening!=null)return 'win';
    if(task==='seal'&&t<s.seal.retryAt)return 'lose';
    const trail=s.trails[i],event=s.feedback[i],peer=s.feedback[1-i];
    if(task==='chain'){
      if(trail.fallenAt>0&&t-trail.fallenAt<.45)return 'hurt';
      if(peer&&!peer.good&&t-peer.at<.45)return 'shock';
      if(trail.active)return t-trail.startedAt<.45?'shock':'action';
    }
    if(event&&t-event.at<.78)return event.good?'win':'lose';
    if(task==='warden'){
      if(s.warden.phase==='watch')return 'shock';
      if(s.warden.phase==='shuffle'||s.warden.phase==='catch')return 'action';
    }
    if(s.seal.armed[i]!=null||tools[i].engaged||tools[i].fired>0)return 'action';
  }

  function draw(ctx,data){
    const {state,forms,prompts,transform,upgrade,result,showPrompts=true}=data,{elapsed,keys}=state;
    const {chamberGlow,chamberHUD}=window.HellDemoScenes;
    const effect=transform&&window.HellDemoTransform3D, low=reduced();
    const {canvas,scene}=window.Hell3D.stage();
    const bounds=window.Hell3D.playfieldBounds(ctx), tall=pulse(-bounds.top/67.5);
    const opening=state.opening===null?0:pulse((elapsed-state.opening-.35)/.60);
    scene.begin('demo-prison',{eye:[0,13.65,20.2],target:[0,.44+.27*tall,.68-.98*tall],fov:32},elapsed);
    scene.lightCampaign('prison',gateHole(1,3),.35+opening*.75);
    const torchX=[-7.18,-4.09,4.09,7.18];
    torchX.forEach((x,i)=>sconce(scene.ink,x,-4.32,low?0:elapsed,i));
    candidates(scene,effect,transform);
    portcullis(scene,{complete:keys.length,keyCount:data.keyCount,opening:low?Number(opening>0):opening});
    const playing=!transform&&!upgrade&&!result, labels=[];
    const targets=puzzle(scene,data,playing,(text,point,tint,size)=>labels.push({text,point,tint,size}));
    const lift=state.trails.map(t=>data.mission.active?.id==='chain'&&t.active?bridgeLift:0);
    const poses=state.actors.map((p,i)=>{
      const [x,y,z]=map([p.x,p.y]);
      return {...p,player:i,x,y:y+.11+lift[i],z,time:elapsed,size:window.HellDemoModels3D.chamberSize(forms[i],1.94),ry:i?-.20:.20};
    });
    poses.forEach((pose,i)=>{
      if(!transform&&!upgrade)pose.mood=result||prisonMood(data,i);
      if(upgrade)window.HellDemoUpgrade3D.drawHero(scene,upgrade,pose);
      else if(!effect||effect.showPlayer(transform,i))window.HellDemoModels3D.hero(scene,forms[i],pose);
      if(playing)scene.ring(pose.x,.112+lift[i],pose.z,.42,.030,glow(roles[i]),'xz',18);
    });
    if(effect)effect.draw(scene,transform,{actors:poses,anchors:candidateAnchors,witch:{x:0,y:1.23,z:-2.62,size:2.55}});
    if(playing)effects(scene,data,forms,poses,targets,elapsed,{lowMotion:low});
    const fx=window.HellRunawayCart3D;
    if(playing)fx?.freezeAura(scene,[0,.13,.4],3.4,data.timeFreeze,elapsed,low);
    scene.end();
    window.Hell3D.present(ctx,canvas);
    chamberGlow(ctx,scene,torchX.map((x,i)=>[[x,1.94,-3.97],1.47,i<2?'#54bffc':'#ff8d47',.55]));
    if(playing&&data.lantern&&fx){
      const [from,to]=[poses[1],poses[0]], lights=[];
      for(let k=0;k<=4;k++){
        const t=k/4*1.1, p=scene.project(from.x+(to.x-from.x)*t,1.0,from.z+(to.z-from.z)*t);
        if(p.visible)lights.push({x:p.x,y:p.y,r:k?90:110});
      }
      fx.darkVeil(ctx,lights,.62);
    }
    if(playing)fx?.timeFreezeOverlay(ctx,data.timeFreeze,elapsed,low);
    if(!playing)return true;
    ctx.save();ctx.textBaseline='middle';ctx.textAlign='center';
    const avoid=[{left:370,right:590,top:bounds.top+34,bottom:bounds.top+73}];
    for(const {text,point,tint,size} of labels){
      const p=scene.project(point);
      if(!p.visible)continue;
      ctx.font=`900 ${size}px "Noto Sans KR", "Malgun Gothic", sans-serif`;
      const width=ctx.measureText(text).width+14;
      avoid.push({left:p.x-width/2,right:p.x+width/2,top:p.y-size*.62,bottom:p.y+size*.62});
      ctx.beginPath();ctx.roundRect(p.x-width/2,p.y-size*.62,width,size*1.24,6);
      ctx.fillStyle='#101525ee';ctx.fill();ctx.fillStyle=tint;ctx.fillText(text,p.x,p.y);
    }
    ctx.restore();
    if(showPrompts)status(ctx,data,bounds.top+53);
    if(showPrompts)window.HellBranchGames3D.guide(ctx,scene,poses,guidePrompts(data),avoid);
    chamberHUD(ctx,{complete:keys.length,needed:data.needed,flash:keys.some(k=>elapsed-k.at<.55),keyholes:true},[],colors.mint);
    return true;
  }

  function guidePrompts(data){
    const {mission,state,prompts}=data;
    const id=mission.active?.id;
    return prompts.map((p,i)=>{
      if(id==='chain'&&state.trails[i].done||id==='seal'&&(state.seal.armed[i]!==null||state.elapsed<state.seal.retryAt))return null;
      if(id==='warden'&&((state.warden.phase==='catch')===!!i)&&!data.selected[i])return null;
      const a=state.actors[i];
      const guide=(prompt,player,actor,goal,margin,axis)=>window.HellBranchGames3D.directKey(
        prompt,player,{x:actor.x,y:actor.y*1.75},goal&&[goal[0],goal[1]*1.75],margin,axis);
      if(id==='seal'){
        // Until one player commits, leave both free to choose any unpaired rune.
        const from=state.seal.armed[1-i];
        let row=from;
        if(from!==null){
          for(const rung of (i?data.rungs:[...data.rungs].reverse())){
            if(row===rung.row||row===rung.row+1)row=2*rung.row+1-row;
          }
          if(data.selected[i]?.id!==row)return guide({key:i?'방향키':'WASD'},i,a,data.plates[i][row],9,true);
        }else if(i!==(state.seal.pairs.length%2)&&!(i===1&&data.selected[i]?.id===state.seal.hot?.id&&state.seal.hot)){
          // Both rune banks remain usable. The first cue alternates to avoid two conflicting simultaneous picks.
          return {key:i?'ENTER':'SPACE',wait:true};
        }else if(!data.selected[i]){
          const left=data.plates[i].filter((_,j)=>!state.seal.pairs.some(pair=>pair[i]===j));
          const distance=([x,y])=>Math.hypot(x-a.x,y-a.y);
          if(left.length)return guide(p,i,a,left.sort((a,b)=>distance(a)-distance(b))[0],8);
        }
      }
      if(id==='chain'){
        const trail=state.trails[i],pos=trail.points[trail.next];
        if(!p?.ready&&pos)return guide(p,i,a,pos,7,trail.active);
      }
      if(id==='warden'&&!p?.ready&&state.warden.phase==='catch'&&!i){
        const target=state.ghosts.find(o=>o.lit);
        if(target)return guide(p,i,a,[target.x,target.y]);
      }
      return p?.ready?{...p,hold:data.tools?.[i]?.input==='hold'}:p;
    });
  }

  window.HellDemoPrison3D=Object.freeze({draw,room,puzzle,status,effects,guidePrompts});
})();
