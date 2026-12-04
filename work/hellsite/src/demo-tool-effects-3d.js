(() => {
  'use strict';

  const tau = Math.PI*2;
  const cream = '#fff2db';
  const toolsById = {
    sword:['slash','#ffd690'], wand:['magic','#a5eee1'], pickaxe:['fracture','#ecc3a4'],
    cart:['roll','#f7d393'], lantern:['light','#ffdd9a'], crystal:['magic','#d0a0fe'],
    rope:['latch','#e6b977'], hammer:['fracture','#ffb87b'], anvil:['guard','#f2b892'],
    bellows:['wind','#b0eadc'], tongs:['latch','#ffbb88'], bucket:['pour','#82ddf4'],
    key:['turn','#f2cc84'], shield:['guard','#9bc9fa'], torch:['light','#ffa37a'],
    chain:['latch','#c4d3ed'], barrel:['roll','#edb68a'],
  };
  const kindByGesture = {double:'fracture',release:'magic',steady:'guard',pull:'latch',roll:'roll',turn:'turn',tip:'pour'};
  const clamp = (n,low=0,high=1)=>Math.min(high,Math.max(low,n));
  const mix = (a,b,t)=>a+(b-a)*t;
  const interpolate = (a,b,t)=>a.map((value,i)=>mix(value,b[i],t));
  const glow = (color,emissive=.80)=>({color,emissive});
  const point = (base,x=0,y=0,z=0)=>[base[0]+x,base[1]+y,base[2]+z];
  const valid = position=>Array.isArray(position)&&position.length===3&&position.every(Number.isFinite);

  function wire(d,points,thickness,color) {
    d.line(points,thickness,color,5);
  }

  function streaks(e,count,radius,tint) {
    const {d,to,fired,time,low} = e;
    if(fired<.03)return;
    const age = 1-fired, yaw = e.low ? 0 : time*.23;
    for(let i=0;i<count;i++){
      const a = i*tau/count+yaw;
      const length = radius*(.24+age*.86), rise = .12+age*(.6+(i%3)*.21);
      const out = point(to,Math.cos(a)*length,rise,Math.sin(a)*length);
      const tail = point(to,Math.cos(a)*length*.67,rise*.62,Math.sin(a)*length*.67);
      wire(d,[tail,out],(.017+(i%2)*.009)*fired,glow(i%3===0?cream:tint));
      if(low)continue;
      const r = .015+(i%3)*.013;
      d.ball(...out,r,r,r,glow(tint),0);
    }
  }

  function collar(e,radius,color=e.tint) {
    const {d,to,progress,fired,time,engaged,low} = e;
    const energy = Math.max(progress*.78,fired);
    if(energy<.035&&!engaged)return;
    const pulse = low ? 0 : Math.sin(time*7)*.025;
    d.ring(...point(to,0,-.09),radius+energy*.13+pulse,.015+energy*.018,glow(color,.49+energy*.46),'xz',20);
  }

  function slash(e) {
    const {d,from,to,fired,strength,tint,side,low} = e;
    if(!fired)return;
    const age = 1-fired, tip = interpolate(from,to,.65+.35*age);
    const base = interpolate(from,to,.46);
    const path = [from,point(base,side[0]*.31,.34,side[2]*.31),point(tip,0,.16),point(to,0,-.05)];
    wire(d,path,.066*strength,glow(tint));
    wire(d,path.map(p=>point(p,side[0]*.055,.025,side[2]*.055)),.023*strength,glow(cream));
    if(!low)streaks(e,5,.62,tint);
  }

  function magic(e) {
    const {d,from,to,fired,strength,tint,time,low,id,side} = e;
    const phase = low?0:time*(id==='crystal'?9:6);
    const path = [from];
    for(let n=1;n<6;n++){
      const k = n/6, pulse = Math.sin(Math.PI*k);
      const wobble = (id==='crystal'?(n%2===0?1:-1):Math.sin(phase+n*.92))*.18*pulse;
      path.push(point(interpolate(from,to,k),side[0]*wobble,.16*pulse+Math.sin(phase+n*1.07)*.08*pulse,side[2]*wobble));
    }
    path.push(to);
    wire(d,path,.027+.027*strength,glow(tint));
    wire(d,path.map(p=>point(p,0,.02)),.016,glow(cream));
    if(!low)for(let n=0;n<3;n++){
      const k = (time*1.8+n/3)%1, p = interpolate(from,to,k);
      const r = .04+strength*.025;
      d.ball(...point(p,0,.15*Math.sin(k*Math.PI)),r,r,r,glow(tint),0);
    }
    if(fired>.18)streaks(e,low?4:7,.63,tint);
  }

  function latch(e) {
    const {d,from,to,progress,fired,tint,side,id} = e;
    const slack = .31*(1-progress), path = [];
    for(let i=0;i<=8;i++){
      const k = i/8, p = interpolate(from,to,k);
      path.push(point(p,0,-slack*Math.sin(Math.PI*k)));
    }
    wire(d,path,id==='chain'?.038:.028,glow(tint,.59+progress*.34));
    if(id==='chain'){
      for(let i=1;i<path.length-1;i++){
        d.ring(...path[i],.073,.020,glow(i%2===0?tint:'#8da0b8',.71),i%2===0?'xy':'xz',8);
      }
    }else if(id==='tongs'){
      for(const sign of [-1,1]){
        const joint = point(to,side[0]*sign*.26,.19,side[2]*sign*.26);
        const jaw = point(to,side[0]*sign*.13,-.07,side[2]*sign*.13);
        wire(d,[path[6],joint,jaw],.040,glow(cream,.93));
      }
    }else{
      for(let i=1;i<path.length-1;i++)d.ring(...path[i],.045,.010,glow('#b08253',.56),'xy',8);
    }
    if(fired>.15)streaks(e,5,.56,tint);
  }

  function fracture(e) {
    const {d,from,to,fired,tint,id,low,progress} = e;
    if(fired<.05){
      d.ring(...from,.13+progress*.17,.023,glow(tint),'xy',12);
      return;
    }
    const bending = interpolate(from,to,.51);
    wire(d,[from,point(bending,0,id==='pickaxe'?.34:.19),to],(id==='hammer'?.066:.044)*fired,glow(tint));
    const radius = (1-fired)*(id==='hammer'?1.34:.91)+.14;
    d.ring(...point(to,0,-.04),radius,.026*fired,glow(tint),'xz',18);
    for(let i=0;i<(low?3:6);i++){
      const a = i*tau/6, radial=[Math.cos(a),0,Math.sin(a)];
      const shard = to.map((value,k)=>value+radial[k]*radius*(.55+(i%3)*.14));
      const x=shard[0], y=shard[1]+.20+.28*Math.sin(fired*Math.PI), z=shard[2], r=.055+.04*fired;
      d.mesh([[x-r,y-r,z],[x+r,y-r,z],[x,y+r,z+r],[x,y-r*.37,z-r]],[[0,1,2],[0,3,1],[0,2,3],[1,3,2]],glow(i%2?tint:cream,.82));
    }
  }

  function roll(e) {
    const {d,from,to,tint,side,low,time,progress,fired,id} = e;
    const start = point(from,0,-e.size*.32), end = point(to,0,-.12);
    for(const sign of [-1,1]){
      const offset = sign*(id==='cart'?.26:.19);
      const rail = (p)=>point(p,side[0]*offset,0,side[2]*offset);
      for(let i=0;i<5;i++){
        const a = (i+(low?0:time*.85)%1)/5, b = clamp(a+.094);
        wire(d,[rail(interpolate(start,end,a)),rail(interpolate(start,end,b))],.025,glow(tint,.55+progress*.33));
      }
    }
    d.ring(...end,.22+progress*.30,.026,glow(tint),'xz',20);
    if(fired>.08)streaks(e,low?3:7,.85,tint);
  }

  function light(e) {
    const {d,from,to,side,tint,id,progress,fired,time,low} = e;
    const spread = .30+progress*.34;
    for(const sign of [-1,0,1]){
      const end = point(to,side[0]*spread*sign,.09+Math.abs(sign)*.16,side[2]*spread*sign);
      wire(d,[from,point(interpolate(from,end,.4),0,id==='torch'?.18:.04),end],sign===0?.045:.017,glow(sign===0?cream:tint));
    }
    if(!low)for(let n=0;n<4;n++){
      const p = interpolate(from,to,(time*(id==='torch'?2.36:1.05)+n/4)%1);
      const lift = .10+Math.sin(time*9+n)*.07;
      d.ball(...point(p,side[0]*Math.sin(n)*.12,lift,side[2]*Math.sin(n)*.12),.043,.064,.040,glow(tint),0);
    }
    if(fired>.12)streaks(e,5,.62,tint);
  }

  function wind(e) {
    const {d,from,to,tint,time,side,strength,low} = e;
    for(let j=0;j<(low?1:3);j++){
      const trail = [];
      for(let i=0;i<=7;i++){
        const k=i/7, a=j*tau/3+k*tau*1.4+(low?0:time*8), r=.21*Math.sin(k*Math.PI);
        trail.push(point(interpolate(from,to,k),side[0]*Math.cos(a)*r,Math.sin(a)*r,side[2]*Math.cos(a)*r));
      }
      wire(d,trail,.017+strength*.025,glow(j===0?cream:tint));
    }
    collar(e,.46,tint);
  }

  function pour(e) {
    const {d,from,to,tint,fired,strength,side,time,low} = e;
    const path=[];
    for(let i=0;i<=7;i++){
      const k=i/7;
      path.push(point(interpolate(from,to,k),0,.34*Math.sin(k*Math.PI)));
    }
    wire(d,path,.030+.026*strength,glow(tint));
    for(let i=0;i<(low?2:6);i++){
      const k = (low?i*.29+.25:time*2.8+i/6)%1;
      const drop = point(interpolate(from,to,k),side[0]*.089*Math.sin(i*9),.34*Math.sin(k*Math.PI),side[2]*.089*Math.sin(i*9));
      d.ball(...drop,.043,.062,.042,glow(i%2?tint:cream),0);
    }
    if(fired>.14)streaks(e,low?3:8,.72,tint);
  }

  function turn(e) {
    const {d,from,to,tint,progress,fired,time,low} = e;
    wire(d,[from,point(interpolate(from,to,.60),0,.2),to],.020,glow(tint,.68));
    const r=.24, twist=progress*Math.PI*1.6+(low?0:time*2*fired);
    d.ring(...to,r,.034,glow(tint),'xy',15);
    const rim = [point(to,-Math.sin(twist)*r,-Math.cos(twist)*r,.018),
      point(to,Math.sin(twist)*r,Math.cos(twist)*r,.018)];
    wire(d,rim,.031,glow(cream));
    if(fired>.10)streaks(e,low?3:6,.62,tint);
  }

  function guard(e) {
    const {d,from,to,tint,side,progress,fired,id} = e;
    const front = interpolate(from,to,id==='shield'?.34:.68);
    const barrier=[];
    for(let i=0;i<=8;i++){
      const k=i/8, a=-Math.PI*.72+k*Math.PI*1.44;
      barrier.push(point(front,side[0]*Math.sin(a)*.56,Math.cos(a)*(.19+.35*progress),side[2]*Math.sin(a)*.56));
    }
    wire(d,barrier,.032+progress*.038,glow(tint));
    wire(d,[front,to],.025,glow(cream,.62));
    collar(e,.37,tint);
    if(fired>.15)streaks(e,5,.74,tint);
  }

  const painters = {slash,magic,latch,fracture,roll,light,wind,pour,turn,guard};

  function draw(scene,tools,actors,target,time=0) {
    if(!scene?.ink||!tools?.length||!actors?.length)return;
    const low = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
    const nested = Array.isArray(target?.[0]);
    for(let i=0;i<tools.length;i++){
      const tool=tools[i], actor=actors[i];
      const to=nested?target[i]:target;
      if(!tool||!actor||!valid(to)||![actor.x,actor.y,actor.z].every(Number.isFinite))continue;
      const fired=clamp(Number(tool.fired)||0), progress=clamp(Number(tool.progress)||0);
      const engaged=!!tool.engaged;
      if(!engaged&&fired<.025)continue;
      const [kind,tint] = toolsById[tool.id]??[kindByGesture[tool.gesture]??'magic',i?'#a5eee1':'#ffd690'];
      const dx=to[0]-actor.x, dz=to[2]-actor.z, length=Math.hypot(dx,dz)||1;
      const size=Number(actor.size)||1.6;
      const side=[-dz/length,0,dx/length];
      const from=[actor.x+dx/length*size*.15,actor.y+size*.61,actor.z+dz/length*size*.15];
      const effect={d:scene.ink,from,to,side,size,time,low,fired,engaged,progress,tint,id:tool.id,
        strength:.45+.55*Math.max(fired,progress)};
      if(!['guard','wind'].includes(kind))collar(effect,.26+progress*.21);
      painters[kind](effect);
    }
  }

  window.HellToolEffects3D = Object.freeze({draw});
})();
