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
  const reduced=()=>window.matchMedia?.('(prefers-reduced-motion: reduce)').matches??false;
  const pulse=value=>clamp(Number(value)||0,0,1);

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

  function portcullis(scene,{complete,opening}){
    const d=scene.ink,z=gateDepth,lift=opening*2.59;
    d.box(0,2.93,z+.29,2.16,.49,.20,'#2d3548');
    for(let slot=0;slot<3;slot++){
      const [x,y]=gateHole(slot,3), lit=slot<complete;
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

  function puzzle(scene,data,active,add,{point=map,scale=1,hole=gateHole,compact=false}={}){
    const {state,plates,signs,rungs,mist,selected}=data;
    const {elapsed,ghosts,keys,actors,seal,trails,warden}=state,d=scene.ink,low=reduced();
    const at=(x,y,h=.11)=>{
      const p=point([x,y]);
      return [p[0],p[1]+h*scale,p[2]];
    };
    const ring=(p,r,tint,w=.036)=>d.ring(...p,r*scale,w*scale,glow(tint),'xz',19);
    const pad=(p,r,tint)=>d.tube(p,[p[0],p[1]+.11*scale,p[2]],r*scale,r*scale,tint,14);
    const note=(text,p,tint,size)=>{if(active)add?.(text,p,tint,size);};
    if(warden.phase!=='done')for(const g of ghosts){
      const tint=g.lit?colors.gold:'#b9bee7';
      const aim=selected.some(t=>t?.kind==='warden'&&t.id===g.id);
      const hover=low||warden.phase==='shuffle'?0:Math.sin(elapsed*5)*.065;
      const [x,y,z]=at(g.x,g.y,.77+hover);
      ring(at(g.x,g.y),.58,aim?'#fff2ca':tint,aim?.067:.03);
      d.tube([x+.18*scale,y-.63*scale,z-.16*scale],[x,y-.27*scale,z],.033*scale,.31*scale,glow(tint,.48),8);
      d.ball(x,y,z,.39*scale,.46*scale,.34*scale,glow(tint,.55),1);
      d.tube([x,y+.32*scale,z],[x,y+.46*scale,z],.34*scale,.26*scale,colors.iron,10);
      for(const side of [-1,1])d.ball(x+side*.13*scale,y+.04*scale,z+.30*scale,.049*scale,.066*scale,.038*scale,colors.black,0);
      if(g.lit){
        ring([x,y-.16*scale,z],.46,colors.mint,.063);
        ring([x,y+.16*scale,z],.42,colors.gold,.047);
        const key=at(g.x,g.y,1.42+hover);
        prop(scene,'key',{x:key[0],y:key[1],z:key[2],size:.45*scale,ry:.3});
      }
    }
    const rail=(a,b,w,tint,light)=>d.line([at(...a,.14),at(...b,.14)],w*scale,glow(tint,light),5);
    const sealed=seal.pairs.length===seal.goal, locked=elapsed<seal.retryAt;
    if(!sealed){
      const [left,right]=[plates[0][0][0],plates[1][0][0]];
      const [edge,y,depth]=at(mist.left,334,.098), far=at(mist.right,334,.098)[0];
      const mistDepth=at(480,382)[2]-at(480,286)[2];
      d.box((edge+far)/2,y,depth,far-edge,.019*scale,mistDepth,glow('#211c35',.32));
      for(const [,y] of plates[0]){
        rail([left,y],[mist.left,y],.048,'#d3b7ef',.88);
        rail([mist.left,y],[mist.left+15,y],.035,'#605473',.48);
        rail([mist.right-15,y],[mist.right,y],.035,'#605473',.48);
        rail([mist.right,y],[right,y],.048,'#d3b7ef',.88);
      }
      for(const {x,row} of rungs){
        const [y,ty]=[plates[0][row][1],plates[0][row+1][1]];
        rail([x,y],[x,ty],.052,'#d3b7ef',.88);
      }
      const hint=mist.count===1?`${mist.first?'아래':'위'} 교차 1번`:`${mist.first?'아래':'위'}부터 번갈아 ${mist.count}번`;
      note(hint,at(480,334,.35),colors.lilac,compact?12:15);
    }
    plates.forEach((bank,i)=>{
      bank.forEach(([x,y],id)=>{
        const marked=seal.pairs.some(pair=>pair[i]===id);
        const armed=seal.armed[i]===id;
        const aimed=selected[i]?.kind==='seal'&&selected[i].id===id;
        const p=at(x,y), tint=sealed&&!marked?'#857b91':locked&&!marked?'#ff9c8d':roles[i];
        pad(p,.47,armed?glow(roles[i],.52):marked?'#486958':'#252e43');
        ring([p[0],p[1]+.11*scale,p[2]],.44,aimed||armed?'#fff4cc':tint,aimed||armed?.074:.035);
        note(marked?'✓':signs[i][id],at(x,y,.32),armed?'#fff4cc':tint,17);
      });
      if(!compact){
        const [x,y]=bank[0];
        note(`${i+1}P 룬`,at(x,y-20,.33),roles[i],15);
      }
    });
    trails.forEach(({points,next,off},i)=>{
      const color=roles[i], start=at(...points[0],.155), end=at(...points.at(-1),.155);
      if(!next){
        pad(start,.33,colors.iron);ring(start,.38,color,.065);
        if(warden.phase==='reveal'||warden.phase==='done')
          note(`${i+1}P 출발`,at(points[0][0]+(i?17:-17),points[0][1],.34),color,14);
        return;
      }
      points.forEach((pos,id)=>{
        if(!id)return;
        const from=at(...points[id-1],.19), to=at(...pos,.19);
        d.line([from,to],.062*scale,glow(id===next&&!off?'#fff4cc':color,id<next?.44:.93),5);
        if(id===next||off&&id===next-1)
          ring(to,id<points.length-1?.40:.28,off&&id===next-1?'#ff9c8d':id===next?'#fff4cc':color,.051);
      });
      if(off&&next===1)ring(start,.32,'#ff9c8d',.058);
      pad(end,.30,next===points.length?glow(color):colors.iron);
      ring(end,.39,color,.043);
      note(next===points.length?'✓':'도착',at(...points.at(-1),.29),color,14);
    });
    for(const [slot,key] of keys.entries()){
      const age=elapsed-key.at, t=pulse(age/.61), end=hole(slot,3), from=at(...key.point,.78);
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
        note('열쇠 획득!',at(...key.point,1.50),colors.gold,19);
      }
    }
    for(const event of state.feedback){
      if(!event||elapsed-event.at>.78||keys.some(k=>k.at===event.at&&k.point===event.point))continue;
      if(!event.good)ring(at(...event.point),.64,'#ff998c',.064);
      note(event.label,at(...event.point,1.06),event.good?colors.gold:'#ffafa5',15);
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

  function status(ctx,{state,ghostCue},y=77,boss=false){
    const {keys,seal,trails}=state;
    const linked=seal.pairs.length, walked=trails.filter(t=>t.next===t.points.length).length;
    const labels=[`룬 사다리 ${linked}/${seal.goal}`,ghostCue,`쇠사슬 길 ${walked}/2`];
    if(keys.length===3)labels[1]='철문 개방!';
    const pill=window.HellDemoMineForge3D.statusPill;
    if(boss){
      pill(ctx,`${ghostCue}  |  룬 ${linked}/${seal.goal}  ·  길 ${walked}/2`,480,y,colors.gold);
      return;
    }
    labels.forEach((label,i)=>pill(ctx,label,480+(i-1)*215,y,i===1?colors.gold:colors.lilac));
  }

  function draw(ctx,data){
    const {state,forms,prompts,transform,upgrade,result}=data,{elapsed,keys}=state;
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
    portcullis(scene,{complete:keys.length,opening:low?Number(opening>0):opening});
    const playing=!transform&&!upgrade&&!result, labels=[];
    const targets=puzzle(scene,data,playing,(text,point,tint,size)=>labels.push({text,point,tint,size}));
    const poses=state.actors.map((p,i)=>{
      const [x,y,z]=map([p.x,p.y]);
      return {...p,player:i,x,y:y+.11,z,time:elapsed,size:1.94,ry:i?-.20:.20};
    });
    poses.forEach((pose,i)=>{
      if(upgrade)window.HellDemoUpgrade3D.drawHero(scene,upgrade,pose);
      else if(!effect||effect.showPlayer(transform,i))window.HellDemoModels3D.hero(scene,forms[i],pose);
      if(playing)scene.ring(pose.x,.112,pose.z,.42,.030,glow(roles[i]),'xz',18);
    });
    if(effect)effect.draw(scene,transform,{actors:poses,anchors:candidateAnchors,witch:{x:0,y:1.23,z:-2.62,size:2.55}});
    if(playing)effects(scene,data,forms,poses,targets,elapsed,{lowMotion:low});
    scene.end();
    window.Hell3D.present(ctx,canvas);
    chamberGlow(ctx,scene,torchX.map((x,i)=>[[x,1.94,-3.97],1.47,i<2?'#54bffc':'#ff8d47',.55]));
    if(!playing)return true;
    ctx.save();ctx.textBaseline='middle';ctx.textAlign='center';
    for(const {text,point,tint,size} of labels){
      const p=scene.project(point);
      if(!p.visible)continue;
      ctx.font=`900 ${size}px "Malgun Gothic", sans-serif`;
      const width=ctx.measureText(text).width+14;
      ctx.beginPath();ctx.roundRect(p.x-width/2,p.y-size*.62,width,size*1.24,6);
      ctx.fillStyle='#101525ee';ctx.fill();ctx.fillStyle=tint;ctx.fillText(text,p.x,p.y);
    }
    ctx.restore();
    status(ctx,data,bounds.top+53);
    chamberHUD(ctx,{complete:keys.length,needed:3,flash:keys.some(k=>elapsed-k.at<.55),keyholes:true},prompts,colors.mint);
    return true;
  }

  window.HellDemoPrison3D=Object.freeze({draw,room,puzzle,status,effects});
})();
