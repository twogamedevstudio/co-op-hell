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
  const gateHole=(slot,count)=>[(slot-(count-1)/2)*.51,2.93,gateDepth+.41];
  const reduced=()=>window.matchMedia?.('(prefers-reduced-motion: reduce)').matches??false;
  const pulse=value=>clamp(Number(value)||0,0,1);
  const tagPulse=state=>state.ghostTag?pulse(1-(state.elapsed-state.ghostTag.at)/.36):0;
  const altarReleases=new WeakMap();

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
      d.box(x,.025,-.02,6.37,.06,8.23,'#232b36');
      for(let row=0;row<6;row++)for(let tile=0;tile<4;tile++){
        const xx=x-2.35+tile*1.56, z=-3.35+row*1.34;
        const stone=side<0?['#46596b','#455164','#536174']:['#3d5059','#4d5b62','#4c515a'];
        d.box(xx,.064,z,1.51,.025,1.29,stone[(tile+row*7)%3]);
      }
      for(const z of [-4.12,4.10])d.box(x,.096,z,6.39,.019,.064,colors.brass);
      for(const edge of [-3.16,3.16])d.box(x+edge,.096,0,.067,.019,8.25,colors.brass);
      for(const z of [-3.78,3.74])for(let i=-2;i<=2;i++){
        d.box(x+i*1.17,.087,z,.91,.026,.39,'#303b48');
        for(let j=-1;j<=1;j++)d.box(x+i*1.17+j*.21,.105,z,.059,.023,.36,'#72808a');
      }
      d.box(side*7.31,.24,.10,.42,.34,8.37,'#443a53');
      d.box(side*7.31,.44,.10,.58,.10,8.49,colors.bevel);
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

  function portcullis(scene,{elapsed,flash,complete,needed,powered}){
    const d=scene.ink,z=gateDepth,finished=complete>=needed&&flash<=.08;
    const lift=finished?2.65:0;
    const gateBright=powered.some(Boolean)||flash>0||finished;
    const light=gateBright?colors.mint:colors.lilac;
    for(const [i,x] of [-1,1].entries()){
      d.ball(x,1.28,z+.35,.087,.087,.050,glow(powered[i]?roles[i]:light,powered[i]?.90:.48),1);
    }
    for(let i=0;i<needed;i++){
      const [x,y]=gateHole(i,needed), opened=i<complete&&(i<complete-1||flash<=.08);
      d.tube([x,y,z+.31],[x,y,z+.39],.20,.15,colors.black,6);
      d.ring(x,y,z+.41,.125,.029,glow(opened?colors.gold:colors.lilac,opened?.88:.40),'xy',12);
      if(opened) d.ball(x,y,z+.423,.062,.071,.046,glow(colors.gold,.92),0);
      else d.box(x,y,z+.40,.078,.15,.039,colors.iron);
    }
    if(lift<2.58){
      d.group({z:z-.02},()=>{
        for(let k=-3;k<=3;k++){
          const x=k*.235;
          const length=2.60-lift;
          d.box(x,lift+.15+length/2,0,.084,length,.108,colors.iron);
          d.tube([x,lift+.15,0],[x,lift+.041,0],.059,.013,colors.silver,5);
        }
        for(const bar of [.41,1.45,2.30]){
          if(bar+lift<2.68)d.box(0,bar+lift,0,1.62,.12,.142,colors.iron);
        }
        const pin=1.02+lift;
        if(pin<2.67){
          d.box(0,pin,.078,.56,.28,.16,colors.brass);
          d.ring(0,pin,.17,.081,.022,glow(light,.69),'xy',16);
        }
      });
    }
    if(flash>0){
      const pop=1-flash/.66;
      d.ring(0,.12,z,1.0+pop*.68,.031*(1-pop),glow(colors.gold,.93),'xz',24);
      for(let i=0;i<8;i++){
        const a=i*TAU/8+elapsed*1.5;
        const y=.44+Math.sin(pop*Math.PI)*(.68+(i%3)*.38);
        const r=1.08+pop*(.62+(i%3)*.20);
        const s=.074*(1-pop);
        d.ball(Math.cos(a)*r,y,z+Math.sin(a)*r,s,s,s,glow(i%2?colors.gold:colors.mint),0);
      }
    }
  }

  function ghostStatus(d,g,index,center,data,scale,time,at,low){
    const {revealGlint,state}=data,[x,y,z]=center,k=scale;
    const lit=revealGlint?.ghostIndex===index?pulse(revealGlint.pulse):0;
    if(lit){
      const a=low?0:time*2.5;
      d.ring(x,y+.37*k,z,(.49+.12*lit)*k,.027*k*lit,glow(colors.gold),'xz',24);
      for(let i=0;i<4;i++){
        const theta=a+i*TAU/4, px=x+Math.cos(theta)*.53*k,pz=z+Math.sin(theta)*.53*k, py=y+(.16+(i%2)*.34)*k;
        const h=(.09+.15*lit)*k;
        d.line([[px-h*.56,py,pz],[px,py+h,pz],[px+h*.56,py,pz],[px,py-h,pz],[px-h*.56,py,pz]],.015*k,glow('#fff3bc'),4);
      }
    }
    const wet=pulse(g.wet);
    if(g.wetTrail?.length){
      const count=g.wetTrail.length;
      g.wetTrail.forEach(([tx,ty],idx)=>{
        const fade=.28+.68*((idx+1)/count)*(wet||.6);
        const fp=at(tx,ty,.06);
        d.ring(...fp,(.14+.10*((idx+1)/count))*k,.018*k,glow('#72d9f8',fade),'xz',12);
        d.ball(fp[0],fp[1]+.02*k,fp[2],.055*k,.025*k,.055*k,glow('#b3f6ff',fade*.9),0);
      });
    }
    if(wet)for(let i=0;i<(low?3:6);i++){
      const fall=low?(i+1)/4:(time*1.9+i/6)%1,a=i*2.40,r=(.29+fall*.19)*k;
      const p=[x+Math.cos(a)*r,y+(.27-fall*.78)*k,z+Math.sin(a)*r];
      const w=(.019+.023*wet)*k*(1-fall*.64);
      d.line([p,[p[0]+Math.cos(a)*w,p[1]+(.07+.10*wet)*k,p[2]+Math.sin(a)*w]],w*.52,glow('#b3f6ff',.72),4);
      d.ball(...p,w,w*1.4,w,glow('#72d9f8',.85),0);
    }
    const frozen=pulse(g.stasis);
    if(frozen)window.HellToolEffects3D?.aegis(d,[x,y-.53*k,z],.56*k,1.16*k,colors.gold,frozen);
    const rattle=pulse(g.rattle);
    if(rattle){
      const radius=(low?.67:.47+.52*(1-rattle))*k, base=y-.48*k;
      d.ring(x,base,z,radius,.035*rattle*k,glow(colors.gold),'xz',22);
      for(let i=0;i<(low?4:8);i++){
        const a=i*TAU/8,dx=Math.cos(a)*radius,dz=Math.sin(a)*radius;
        const start=[x+dx*.64,base,z+dz*.64];
        const tip=[x+dx,base+(.18+.16*(i%2))*k,z+dz];
        beam(d,start,tip,(.014+.020*rattle)*k,glow(i%2?'#ffe5a9':colors.gold));
      }
    }
    if(g.reeledBy===0||g.reeledBy===1){
      const a=state.actors[g.reeledBy],from=at(a.x,a.y,.60);
      const dx=x-from[0],dz=z-from[2], n=Math.hypot(dx,dz)||1;
      const path=Array.from({length:10},(_,i)=>{
        const t=i/9, wave=Math.sin(t*TAU*1.4-(low?0:time*14))*Math.sin(t*Math.PI)*.13*k;
        return [from[0]+t*dx-dz/n*wave,from[1]+t*(y-from[1])+.32*wave,from[2]+t*dz+dx/n*wave];
      });
      d.line(path,.028*k,glow(roles[g.reeledBy]),5);
      d.ring(x,y-.10*k,z,.42*k,.023*k,glow(roles[g.reeledBy]),'xz',16);
    }
  }

  function puzzleEffects(d,{state,lanternCone,crystalArc,keySense},at,scale,time,low){
    const effects=window.HellToolEffects3D;
    if(!effects)return;
    const actor=state.actors[1];
    const strength=value=>pulse(value?.pulse??(typeof value==='number'?value:Number(!!value)));
    const position=point=>Array.isArray(point)?at(point[0],point[1],point[2]??.70):at(point.x,point.y,point.height??.70);
    if(lanternCone&&actor){
      const {x,y,facing}=actor;
      const {from=[x,y,.80],angle,range=150,width=.76,to}=lanternCone;
      const heading=angle??(typeof facing==='number'?facing:Math.atan2(facing?.[1]??-1,facing?.[0]??0));
      const target=to??[x+Math.cos(heading)*range,y+Math.sin(heading)*range,.34];
      effects.lanternCone(d,position(from),position(target),{time,low,scale,width,strength:strength(lanternCone)});
    }
    if(crystalArc){
      const isArr=Array.isArray(crystalArc);
      const points=isArr?crystalArc.filter(p=>Array.isArray(p)||(p&&typeof p==='object')):crystalArc.points;
      const arcStrength=isArr&&typeof crystalArc.at(-1)==='number'?pulse(crystalArc.at(-1)):strength(crystalArc);
      const path=points??(crystalArc.from&&crystalArc.to?[crystalArc.from,...(crystalArc.bounces??[]),crystalArc.to]:null);
      if(path?.length>1)effects.prismPath(d,path.map(position),{time,low,scale,strength:arcStrength});
      else if(crystalArc.segments?.length){
        const segments=crystalArc.segments.map(segment=>Array.isArray(segment)?segment:[segment.from,segment.to]);
        effects.prismPath(d,[segments[0][0],...segments.map(([,to])=>to)].map(position),
          {time,low,scale,strength:arcStrength});
      }
    }
    const sense=strength(keySense);
    if(sense&&actor){
      const ripple=low?0:(1+Math.sin(time*7))*.5;
      d.ring(...at(actor.x,actor.y,.15),(.53+.22*ripple)*scale,.034*scale,
        glow(colors.gold,.62+.35*sense),'xz',22);
      effects.keyhole(d,at(actor.x,actor.y,1.51+ripple*.12),{low:true,scale:scale*(.85+.18*sense),strength:sense});
    }
  }

  function puzzle(scene,data,active,add,
    {point=map,scale=1,hole=gateHole,chamber=false}={}){
    const {state,mode,ghosts,pads,near,prompts,needed,tools,vault,soul}=data;
    const d=scene.ink,{flash,elapsed,phase}=state;
    const at=(x,y,h)=>{
      const p=point([x,y]);
      return [p[0],p[1]+h*scale,p[2]];
    };
    const box=(x,y,z,w,h,thick,tint,rz=0)=>d.box(x,y,z,w*scale,h*scale,thick*scale,tint,0,0,rz);
    const orb=(p,r,tint)=>d.ball(...p,r*scale,r*scale,r*scale,tint,0);
    const ring=(p,r,tint,axis='xz',weight=.034)=>d.ring(...p,r*scale,weight*scale,glow(tint,.86),axis,24);
    const targets=pads.map(([x,y])=>at(x,y,.70));
    const low=reduced();
    if(mode===0){
      const tag=state.ghostTag, fade=tagPulse(state);
      const roll=state.ghostRoll;
      if(active&&roll){
        const owner=roll.player??0, mover=state.actors[owner], from=at(...roll.from,.16), to=at(mover.x,mover.y,.16);
        beam(d,from,to,.042*scale,glow(roles[owner],.76));
        ring(to,.37,roles[owner],'xz',.052);
      }
      for(let lane=0;lane<5;lane++){
        const lx=200+lane*140;
        d.line([at(lx,236,.04),at(lx,384,.04)],.016*scale,glow('#4b3f66',.32));
      }
      for(const [index,g] of ghosts.entries()){
        const hover=state.ghostStop?.id===g.id?state.ghostStop.at:elapsed;
        const center=at(g.x,g.y,.72+(low?0:.08*Math.sin(hover*5+g.id))), k=scale;
        const rattle=active&&!low?pulse(g.rattle):0;
        center[0]+=Math.sin(elapsed*76+index*2)*rattle*.14*k;
        center[2]+=Math.sin(elapsed*93+index)*rattle*.065*k;
        const [x,y,z]=center;
        if(active)ghostStatus(d,g,index,center,data,k,elapsed,at,low);
        const body=g.key?'#fff0ab':phase==='reveal'?'#c8c6e9':'#a7aef8';
        if(chamber&&active){
          const p=at(g.x,g.y,.096);
          d.tube([p[0],p[1]-.018,p[2]],p,.48,.48,'#24303f',18);
          if(g.scouted>0)ring(p,.54,colors.mint,'xz',.036);
          if(g.claimed)window.HellToolEffects3D.aegis(d,p,.60,1.08,colors.mint,.88,low?0:elapsed);
          if(state.ghostReject?.id===g.id){
            const amount=pulse(1-(elapsed-state.ghostReject.at)/.48);
            if(amount>0)window.HellToolEffects3D.impactBurst(d,p,amount,{scale,low,tint:'#ff7a70'});
          }
        }
        // Warden specter body + iron prison helm + shackle belt
        d.ball(x,y,z,.40*k,.48*k,.35*k,glow(body,g.key?.76:.20),1);
        d.tube([x,y-.38*k,z],[x+.22*k,y-.68*k,z-.12*k],.26*k,.026*k,glow(body,.22),9);
        d.tube([x,y+.34*k,z],[x,y+.49*k,z],.34*k,.24*k,colors.iron,10);
        d.ring(x,y+.34*k,z,.35*k,.028*k,g.key?glow(colors.gold,.92):colors.silver,'xz',14);
        d.ring(x,y-.26*k,z,.31*k,.024*k,colors.iron,'xz',12);
        for(const face of [-1,1])d.ball(x+face*.13*k,y+.08*k,z+.31*k,.054*k,.075*k,.035*k,g.key?glow('#ffcf6e',.95):colors.black,0);
        if(active&&tag?.id===g.id&&fade>0){
          const [sx,sy,sz]=at(...tag.from,.10), id=data.forms?.[tag.player]?.id??tools?.[tag.player]?.id;
          window.HellToolEffects3D?.draw(scene,[{id,fired:fade}],[{x:sx,y:sy,z:sz,size:1.4*k}],
            [x,y+.04*k,z+.19*k],elapsed,{scale:k,lowMotion:low});
        }
        if(g.key&&active&&!flash){
          ring([x,y-.55*k,z],.66,colors.gold,'xz',.046);
          if(phase==='reveal'){
            d.tube([x,y-.56*k,z],[x,y+1.15*k,z],.56*k,.38*k,glow(colors.gold,.26),12);
          }
          prop(scene,'key',{x,y:y+.78*k,z,size:.68*k,ry:elapsed*3});
        }
      }
      if(active&&!flash&&(phase==='roam'||phase==='choose'))pads.forEach(([x,y],i)=>{
        if(near[i]){
          const selected=at(x,y,.12);
          ring(selected,.50+i*.12,roles[i]);
          if(chamber)for(const sign of [-1,1]){
            const edge=[selected[0]+sign*(.50+i*.12),selected[1]+.02,selected[2]];
            d.line([edge,[edge[0],edge[1]+.16,edge[2]]],.024,glow(roles[i],.86),4);
          }
        }
      });
    }else if(mode===1){
      const {pathMarks}=window.HellDemoMineForge3D;
      pads.forEach(([x,y],i)=>{
        const p=at(x,y,.115);
        ring(p,.58,roles[i],'xz',near[i]?.048:.027);
        if(active&&!flash&&!near[i]&&prompts[i]?.key){
          const a=point([state.actors[i].x,state.actors[i].y]);
          pathMarks(d,[a[0],a[2]],[p[0],p[2]],roles[i],elapsed,p[1]);
        }
        if(active&&!flash&&!chamber)add((i+1)+'P',[p[0]+(i?.67:-.67)*scale,p[1],p[2]],roles[i],14);
      });
      const [x,y,z]=at(480,257,.57);
      const dialPoint=(a,r,h=.08)=>[x+Math.cos(a)*r*scale,y+h*scale,z+Math.sin(a)*r*scale];
      // Heavy iron prison shackle padlock body + overhead arched shackle
      const jam=chamber&&phase==='jam', kick=jam&&!low?.055*Math.sin(elapsed*86):0;
      box(x+kick,y-.30*scale,z,2.68,.62,2.18,jam?'#743e48':colors.iron);
      box(x,y-.01*scale,z,2.76,.09,2.24,colors.bevel);
      for(const sx of [-1.15,1.15])for(const sz of [-.86,.86]){
        orb([x+sx*scale,y+.06*scale,z+sz*scale],.07,colors.brass);
      }
      const shackle=Array.from({length:11},(_,i)=>{
        const a=i*Math.PI/10;
        return [x-Math.cos(a)*1.02*scale,y+.06*scale+Math.sin(a)*.92*scale,z-.98*scale];
      });
      d.line(shackle,.11*scale,colors.silver,8);
      d.tube([x,y,z],[x,y+.15*scale,z],.95*scale,.95*scale,colors.black,24);
      ring([x,y+.17*scale,z],.89,jam?'#ff715d':colors.lilac);
      const arc=Array.from({length:9},(_,i)=>dialPoint(state.notch-.30+i*.075,.87,.20));
      d.line(arc,.105*scale,glow(colors.gold,.91),6);
      if(vault?.lock){
        ring([x,y+.20*scale,z],.99,colors.gold,'xz',.040);
      }
      if(vault?.taut){
        const p1=at(state.actors[0].x,state.actors[0].y,.55);
        d.line([p1,[x,y+.22*scale,z]],.032*scale,glow(colors.gold,.88),5);
        ring([x,y+.24*scale,z],low?.72:.72+.06*Math.sin(elapsed*8),colors.gold,'xz',.028);
      }
      // 3D on-lock pin timing arc directly around the iron padlock
      if(vault&&active&&!flash){
        const sweepStart=-Math.PI*.82, sweepSpan=Math.PI*1.64;
        const arcPt=t=>dialPoint(sweepStart+t*sweepSpan,1.15,.22);
        const track=Array.from({length:21},(_,i)=>arcPt(i/20));
        d.line(track,.045*scale,'#3d3352',6);
        const [b0,b1]=vault.band;
        const mintPts=Array.from({length:11},(_,i)=>arcPt(b0+(b1-b0)*(i/10)));
        d.line(mintPts,.078*scale,glow(vault.ready?colors.mint:vault.paused?'#78858c':'#4aa194',vault.ready?.98:.72),6);
        const needle=arcPt(vault.progress);
        orb(needle,.115,glow(vault.ready?'#ffffff':colors.gold,.98));
        if(vault.illuminated&&state.actors[1]){
          const p2=at(state.actors[1].x,state.actors[1].y,.76);
          window.HellToolEffects3D?.lanternCone?.(d,p2,[x,y+.26*scale,z],{time:elapsed,low,scale,width:.62,strength:.92});
        }
      }
      const tip=dialPoint(state.dial,.86,.22), pivot=[x,y+.22*scale,z];
      beam(d,pivot,tip,.056*scale,colors.silver);
      orb(tip,.135,glow(vault?.ready?colors.mint:colors.gold));
      const pinPos=[0,1].map(i=>[x+(i-.5)*.45*scale,y+.58*scale,z-.23*scale]);
      if(vault?.doublePin&&vault.charged>.2){
        beam(d,pinPos[0],pinPos[1],.030*scale,glow('#c89cff',.85));
      }
      for(let i=0;i<2;i++){
        const p=pinPos[i];
        ring(p,.13,i<state.pins?colors.mint:colors.lilac,'xy');
        if(i<state.pins)orb(p,.087,glow(colors.mint));
        if(vault?.cushion&&i===state.pins)ring(p,.21,'#72d9f8','xy',.034);
      }
      if(chamber&&Number.isFinite(state.pinSeated)){
        const amount=pulse(1-(elapsed-state.pinSeated)/.40);
        const slot=pinPos[Math.max(0,state.pins-1)];
        if(amount>0)window.HellToolEffects3D.impactBurst(d,slot,amount,{low,tint:colors.mint,plane:'xy',heavy:true});
      }
      targets[0]=pivot;targets[1]=tip;
    }else{
      const {core,socket,sockets,grips,slot,efforts,moving,seating,seatProgress=0,bolt,stun}=soul;
      const {earlyWarn,boltSlow,evadePulse}=data.soulEffects??{};
      const {impactBurst}=window.HellToolEffects3D;
      if(active){
        const previous=altarReleases.get(state.soul);
        if(!previous||previous.slot!==slot)altarReleases.set(state.soul,
          {slot,at:previous&&slot>previous.slot?elapsed:-Infinity});
      }
      const release=active?pulse(1-(elapsed-altarReleases.get(state.soul).at)/.55):0;
      const bob=low?0:.06*Math.sin(elapsed*5);
      const center=at(...core,.72+bob), [x,y,z]=center;
      const lit='#ffd68a', energized=grips.every(Boolean);
      const danger='#ff7e66';
      if(active&&!flash&&bolt){
        const slowed=pulse(boltSlow), early=pulse(earlyWarn);
        const boltTint=bolt.deflected?colors.gold:slowed?'#9cd8ff':danger;
        const border=glow(boltTint,bolt.warning>0?.78+.20*early:.52);
        for(const side of [-1,1]){
          const lane=bolt.y+side*bolt.radius;
          d.line([at(153,lane,.075),at(807,lane,.075)],.038*scale,border);
        }
        if(chamber&&bolt.warning>0){
          const extent=bolt.radius;
          d.mesh([at(153,bolt.y-extent,.083),at(807,bolt.y-extent,.083),
            at(807,bolt.y+extent,.083),at(153,bolt.y+extent,.083)],[[0,1,2,3]],glow('#8c3d46',.49));
        }
        const origin=bolt.direction<0?807:153;
        // Warden Watch-Turret housing on wall edge
        const turret=at(origin,bolt.y,.28);
        box(turret[0],turret[1],turret[2],.44,.52,.44,colors.iron);
        orb([turret[0],turret[1]+.24*scale,turret[2]],.15,glow(boltTint,.92));
        if(bolt.warning>0){
          const from=at(origin,bolt.y,.084), to=at(960-origin,bolt.y,.084);
          window.HellDemoMineForge3D.pathMarks(d,[from[0],from[2]],[to[0],to[2]],boltTint,low?0:elapsed,from[1]);
          const p=at(origin,bolt.y,.27);
          ring(p,.40,danger,'xz',.067);
          if(early)ring(p,.54+.16*early,colors.gold,'xz',.028+.024*early);
        }else{
          const tip=at(bolt.x,bolt.y,.40);
          const tail=at(clamp(bolt.x-bolt.direction*(48-22*slowed),153,807),bolt.y,.31);
          beam(d,tail,tip,.105*scale,glow(boltTint,.96));
          orb(tip,.20,glow(bolt.deflected?'#fff2be':'#ffddad',1));
          if(slowed)ring(tip,.30,'#8ad4ff','yz',.034);
        }
      }
      // Stone Dungeon Key Pedestals
      sockets.forEach((sock,i)=>{
        const p=at(...sock,.09), color=i<slot?colors.mint:i===slot?lit:'#695d88';
        box(p[0],p[1]+.10*scale,p[2],1.18,.22,1.18,colors.slate);
        d.tube([p[0],p[1]+.16*scale,p[2]],[p[0],p[1]+.24*scale,p[2]],.56*scale,.50*scale,colors.iron,12);
        ring([p[0],p[1]+.25*scale,p[2]],.45,color,'xz',.068);
        if(i===slot){
          ring(at(...sock,.10),.78,color,'xz',.048);
          if(seating&&seatProgress>0){
            ring([p[0],p[1]+.28*scale,p[2]],.22+.48*seatProgress,colors.mint,'xz',.056);
            ring(at(...sock,.34+.45*seatProgress),.58-.29*seatProgress,lit,'xz',.038);
          }
        }
        if(i<slot)ring(at(...sock,.34),.58,colors.mint,'xz',.025);
        if(i===slot-1&&release)impactBurst(d,at(...sock,.34),release,{scale,low,tint:colors.mint,accent:lit,heavy:true});
        orb([p[0],p[1]+.29*scale,p[2]],.10,glow(color));
        if(active&&!flash&&i===slot&&!chamber)add('해방 제단 '+(i+1),at(...sock,.36),lit,14);
      });
      if(active&&!flash&&!seating){
        const a=at(...core,.08),b=at(...socket,.08);
        window.HellDemoMineForge3D.pathMarks(d,[a[0],a[2]],[b[0],b[2]],lit,low?0:elapsed,a[1]);
      }
      // Shackled Dungeon Key Coffer + Floating Master Key
      box(x,y-.06*scale,z,.76,.48,.58,colors.iron);
      box(x,y+.16*scale,z,.80,.10,.62,colors.brass);
      d.ring(x,y-.06*scale,z+.30*scale,.12*scale,.028*scale,glow(energized?colors.gold:colors.lilac,.85),'xy',12);
      prop(scene,'key',{x,y:y+.58*scale,z,size:.56*scale,ry:elapsed*(energized?3.4:1.4)});
      ring(at(...core,.05),.42,stun?danger:energized?colors.gold:lit,'xz',.046);
      if(pulse(evadePulse)>0){
        ring(at(...core,.18),.55+.45*(1-pulse(evadePulse)),colors.gold,'xz',.052*pulse(evadePulse));
      }
      if(active){
        pads.forEach(([px,py],i)=>{
          const tint=roles[i], a=state.actors[i], grip=grips[i], pad=at(px,py,.07);
          ring(pad,.40,tint,'xz',near[i]||grip?.064:.029);
          // 3D Iron Shackle Chain linking Coffer to Pad/Player
          const anchor=grip?at(a.x,a.y,.46):at(px,py,.24);
          beam(d,anchor,[x+(i?.34:-.34)*scale,y,z],(grip?.038:.025)*scale,grip?glow(tint,.78):colors.iron);
          if(chamber&&!flash&&!grip&&!near[i]){
            const from=point([a.x,a.y]);
            window.HellDemoMineForge3D.pathMarks(d,[from[0],from[2]],[pad[0],pad[2]],tint,low?0:elapsed,pad[1]+.03);
          }else if(!chamber&&!flash&&!grip)add((i+1)+'P 쇠사슬',at(px,py+15,.16),tint,14);
          if(grip&&!moving&&!seating&&(efforts[i][0]||efforts[i][1])){
            const tip=at(a.x+efforts[i][0]*26,a.y+efforts[i][1]*15,.12);
            beam(d,pad,tip,.052*scale,glow(tint));
          }
          targets[i]=center;
        });
      }
    }
    if(flash&&state.keyFrom){
      const [fromX,fromY,fromZ]=at(...state.keyFrom,.78);
      const keyEnd=hole(state.complete-1,needed);
      const t=1-flash/.66;
      prop(scene,'key',{x:fromX+(keyEnd[0]-fromX)*t,y:fromY+(keyEnd[1]-fromY)*t+.62*Math.sin(Math.PI*t)*scale,
        z:fromZ+(keyEnd[2]-fromZ)*t,size:.64*scale,ry:elapsed*3});
      const {impactBurst}=window.HellToolEffects3D;
      const unlocking=pulse((t-.53)/.16)*pulse((1-t)/.28);
      const lockFace=[keyEnd[0],keyEnd[1],keyEnd[2]+.08*scale];
      if(unlocking){
        impactBurst(d,lockFace,unlocking,{scale,low,tint:colors.gold,accent:colors.mint,heavy:true,plane:'xy'});
        d.ball(...lockFace,.11*scale,.11*scale,.054*scale,glow('#fff0c0',unlocking),0);
      }
      if(active&&!chamber)add(state.complete===needed?'탈출!':'열쇠 획득!',[fromX,fromY+.78*scale,fromZ],roles[state.carrier],18);
    }
    if(active)puzzleEffects(d,data,at,scale,elapsed,low);
    return targets;
  }

  function heroPose(p,i,t){
    const [x,y,z]=map([p.x,p.y]);
    return {
      player:i,x,y:y+.11,z,time:t,size:2.16,
      moving:p.moving,action:p.action,facing:p.facing,motion:p.motion,velocity:p.velocity,
      ry:i?-.20:.20
    };
  }

  function hero(scene,form,pose){
    const {player,x,z,action}=pose;
    if(window.HellDemoModels3D?.hero)window.HellDemoModels3D.hero(scene,form,pose);
    else scene.hero(player?'wand':'sword',{...pose,pose:player?'cast':'slash',face:action>.15?'action':'idle'});
    scene.ring(x,.112,z,.45,action>.15?.038:.025,glow(roles[player],.88),'xz',24);
  }

  function effects(scene,data,forms,actors,targets,time,{scale=1,lowMotion,chamber=false}={}){
    const system=window.HellToolEffects3D;
    if(!system||!targets)return;
    const {state,soul,tools,shieldGuard,soulEffects}=data,tagged=tagPulse(state)>0?state.ghostTag.player:-1;
    const items=actors.map((_,i)=>{
      const tool=tools?.[i],id=forms?.[i]?.id??tool?.id,grip=soul?.grips[i];
      return {...tool,id,engaged:(!chamber&&grip)||tool?.engaged,progress:!chamber&&grip?1:tool?.progress,fired:tagged===i?0:tool?.fired};
    });
    system.draw(scene,items,actors,targets,time,{mode:soul?'soul':undefined,scale,lowMotion,chamber});
    const player=shieldGuard?.player??items.findIndex(tool=>tool.id==='shield');
    const power=Math.max(pulse(shieldGuard?.pulse),pulse(soulEffects?.guardPulse));
    if(actors[player]&&(shieldGuard?.ready||power>0)){
      const a=actors[player];
      system.aegis(scene.ink,[a.x,a.y+.036*scale,a.z],a.size*.57,a.size*.83,colors.gold,Math.max(power,shieldGuard?.ready?.62:0),0,power);
    }
  }

  function status(ctx,{state,vault,soul,needed},y=77){
    const {statusPill}=window.HellDemoMineForge3D;
    if(state.flash){
      statusPill(ctx,state.complete>=needed?'감옥 개방':'봉인 해제',480,y,colors.gold);
      return;
    }
    if(soul){
      const {grips,slot,moving,seating,seatProgress,bolt,stun}=soul;
      const task=stun?'이동 정지':bolt?'광선 주의':seating?'봉인 해제 중':!grips.every(Boolean)?'쇠사슬 결속':moving?'수송 중':'함께 이동';
      statusPill(ctx,`제단 ${slot}/2 · ${task}`,480,y,bolt||stun?'#ffb092':colors.gold,
        seating?[[0,seatProgress,colors.mint]]:[]);
      return;
    }
    const mode=state.phase;
    const label=state.notice?state.message:vault?(vault.ready?'지금 핀 꽂기':'핀 조준'):
      mode==='dial'?'홈 정렬':mode==='reveal'?'열쇠 확인':mode==='shuffle'?'교대 순찰':'간수 추적';
    statusPill(ctx,label,480,y,state.notice?'#ffc4a8':vault?.ready?colors.mint:colors.gold);
  }

  function draw(ctx,data){
    const {state,forms,needed,prompts,transform,upgrade,result}=data;
    const {elapsed,flash,actors,complete}=state;
    const {chamberGlow,chamberHUD}=window.HellDemoScenes;
    const effect=transform&&window.HellDemoTransform3D;
    const {canvas,scene}=window.Hell3D.stage();
    const low=reduced(), burst=low?0:Math.sin(Math.PI*pulse(flash/.66));
    const tall=clamp(-window.Hell3D.playfieldBounds(ctx).top/67.5,0,1);
    const camera={
      eye:[0,12.55-.18*burst,21-.23*burst],
      target:[0,.39+.28*tall,.49-1.45*tall],fov:30.1
    };
    scene.begin('demo-prison',camera,elapsed);
    scene.lightCampaign?.('prison',gateHole(Math.max(0,complete-1),needed),.34+1.20*pulse(flash/.66));
    const torchX=[-7.18,-4.09,4.09,7.18];
    for(const [i,x] of torchX.entries())sconce(scene.ink,x,-4.32,low?0:elapsed,i);
    candidates(scene,effect,transform);
    portcullis(scene,{elapsed,flash,complete,needed,powered:[state.turning||data.soul?.grips[0],state.phase==='pin'||data.soul?.grips[1]]});
    const targets=puzzle(scene,data,!transform&&!upgrade,null,{chamber:true});
    const poses=(data.actors??actors).map((actor,i)=>heroPose(actor,i,elapsed));
    for(let i=0;i<2;i++){
      if(upgrade)window.HellDemoUpgrade3D.drawHero(scene,upgrade,{...poses[i],player:i});
      else if(!effect||effect.showPlayer(transform,i))hero(scene,forms[i],poses[i]);
    }
    if(effect){
      effect.draw(scene,transform,{
        actors:poses,anchors:candidateAnchors,witch:{x:0,y:1.23,z:-2.62,size:2.55}
      });
    }
    if(!transform&&!upgrade&&!result)effects(scene,data,forms,poses,targets,elapsed,{chamber:true});
    scene.end();
    ctx.save();
    window.Hell3D.present(ctx,canvas);
    const flicker=low?1:.93+.07*Math.sin(elapsed*8);
    const glowPoints=torchX.map((x,i)=>[[x,1.94,-3.97],1.78,i<2?'#54bffc':'#ff8d47',.72*flicker]);
    if(flash)glowPoints.push([gateHole(Math.max(0,complete-1),needed),1.43,'#ffbf68',burst*.75]);
    if(data.vault?.ready)glowPoints.push([targets[1],.62,'#87ffd2',.64]);
    if(data.soul?.bolt?.warning)glowPoints.push([map([data.soul.bolt.direction<0?807:153,data.soul.bolt.y]),1.13,'#ff694d',.66]);
    chamberGlow(ctx,scene,glowPoints);
    if(!effect&&!upgrade){
      if(!result){
        status(ctx,data,window.Hell3D.playfieldBounds(ctx).top+53);
        chamberHUD(ctx,{complete,needed,flash},prompts,colors.mint);
      }
    }
    ctx.restore();
    return true;
  }

  window.HellDemoPrison3D=Object.freeze({draw,room,puzzle,status,effects});
})();
