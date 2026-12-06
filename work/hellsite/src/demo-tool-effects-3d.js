(() => {
  'use strict';

  const tau = Math.PI*2;
  const cream = '#fff2db';
  const toolsById = {
    sword:['slash','#ffd690'], wand:['magic','#a5eee1'], pickaxe:['fracture','#ecc3a4'],
    cart:['roll','#f7d393'], lantern:['lantern','#ffdd9a'], crystal:['prism','#d0a0fe'],
    rope:['latch','#e6b977'], hammer:['slam','#ffb87b'], anvil:['guard','#f2b892'],
    bellows:['wind','#b0eadc'], tongs:['latch','#ffbb88'], bucket:['pour','#82ddf4'],
    key:['key','#f2cc84'], shield:['guard','#9bc9fa'], torch:['light','#ffa37a'],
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

  const offset=(e,p,x=0,y=0,z=0)=>point(p,e.side[0]*x+e.forward[0]*z,y,e.side[2]*x+e.forward[2]*z);
  const samples=(n,fn)=>Array.from({length:n+1},(_,i)=>fn(i/n,i));
  const gemFaces=[[0,1,2],[0,2,3],[0,3,4],[0,4,1],[5,2,1],[5,3,2],[5,4,3],[5,1,4]];

  function impactBurst(d,origin,pulse,{scale=1,tint,accent=cream,low=false,heavy=false,plane='xz'}={}){
    if(pulse<=0)return;
    const age=1-pulse, flight=low?0:age, reach=heavy?1.75:1;
    const at=(x,y,z)=>point(origin,x*scale,y*scale,z*scale);
    const bright=glow(tint,.42+.58*pulse), hot=glow(accent,.46+.54*pulse);
    d.ring(...origin,(.26+reach*flight)*scale,.055*scale*pulse,bright,plane,24);
    if(heavy)d.ring(...origin,(.42+reach*flight*.75)*scale,.035*scale*pulse,hot,plane,24);
    const count=low?4:heavy?20:10;
    for(let i=0;i<count;i++){
      const a=i*2.39996, r=(.15+reach*flight*(.65+i%5*.16)), h=.10+Math.sin(flight*Math.PI*.9)*(.42+i%4*.18);
      const x=Math.cos(a), z=Math.sin(a), trail=(.11+(i%3)*.047)*pulse;
      const tip=plane==='xy'?at(r*x,r*z,h*.24):at(r*x,h,r*z);
      const back=plane==='xy'?at((r-trail)*x,(r-trail)*z,h*.12):at((r-trail)*x,h-.16*pulse,(r-trail)*z);
      d.tube(back,tip,0,(.025+i%3*.007)*scale*pulse,i%3?bright:hot,4);
    }
  }

  function forgeHeat(scene,jobs,{scale,low}){
    const d=scene.ink;
    jobs.forEach(({point:origin,pulse},i)=>{
      if(pulse<=0)return;
      const age=low?.24:1-pulse;
      const at=(x,y,z)=>point(origin,x*scale,y*scale,z*scale);
      const tint=i?'#9fe8ff':'#ff9b4e';
      d.ring(...at(0,i?-.31:0,i?.20:-.16),(.30+age*.88)*scale,.038*scale*pulse,glow(tint),'xz',20);
      for(let j=0;j<(low?4:10);j++){
        const a=j*2.4, span=.16+age*(.52+j%3*.15), x=Math.cos(a)*span, z=Math.sin(a)*span;
        const h=.20+age*(.72+j%3*.21);
        const r=(i?.07+age*.18:.066)*scale*pulse;
        if(i)d.ball(...at(x,h,z),r*1.32,r,r,glow(j%2?'#d7f6ff':'#99c6da',.35+.42*pulse),0);
        else d.tube(at(x*.70,h-.31,z*.70-.26),at(x,h,z-.26),r,0,glow(j%2?tint:'#fff0ac'),4);
      }
    });
  }

  function shard(d,p,r,h,angle,tint){
    const sides=samples(3,(_,i)=>point(p,r*Math.cos(angle+i*tau/4),0,r*Math.sin(angle+i*tau/4)));
    d.mesh([point(p,0,h),...sides,point(p,0,-h*.60)],gemFaces,tint);
  }

  function ribbon(d,path,edge,color,trim,width){
    const faces=path.slice(1).map((_,i)=>[2*i,2*i+2,2*i+3,2*i+1]);
    d.mesh(path.flatMap((p,i)=>[p,edge[i]]),faces,color);
    wire(d,path,width,trim);
  }

  function slash(e) {
    const {d,from,to,fired,strength,tint,low,mode}=e;
    const center=interpolate(from,to,fired?.76:mode==='flight'?.70:.14),age=1-fired;
    const reach=(fired?.60+.25*age:.36)*strength;
    const slice=(t,r)=>{const a=(t-.5)*Math.PI*(fired?.94:.56)+(fired?.65*age:-.68);
      return offset(e,center,Math.sin(a)*r,(t-.50)*.16,Math.cos(a)*r);};
    const path=samples(10,t=>slice(t,reach)),edge=samples(10,t=>slice(t,reach-Math.sin(t*Math.PI)*.19*strength));
    ribbon(d,path,edge,glow('#e6a369',.67),glow(tint),.021*strength);
    if(mode==='soul')wire(d,[from,path[4],to],.018,glow(tint,.72));
    if(fired>0)for(let i=0;i<(low?2:4);i++){
      const t=(i+1)/5,r=reach+.13+age*(.17+i*.069);
      d.mesh([slice(t-.035,r),point(slice(t+.05,r+.13),0,.035),slice(t+.025,r-.07)],[[0,1,2],[0,2,1]],glow(i%2?tint:cream,fired));
    }
  }

  function magic(e) {
    const {d,from,to,fired,strength,tint,time,low}=e;
    const phase=low?0:time*6;
    const coil=(t,side=1)=>{
      const a=phase+t*tau*1.7,r=.16*Math.sin(Math.PI*t)*side;
      return offset(e,interpolate(from,to,t),Math.cos(a)*r,Math.sin(a)*r);
    };
    wire(d,samples(12,t=>coil(t)),.018+.018*strength,glow(tint));
    wire(d,samples(8,t=>coil(t,-1)),.012,glow(cream,.71));
    shard(d,to,.08*strength,.14*strength,phase,glow(cream));
    for(let i=0;i<(low?3:6);i++){
      const t=low?(i+1)/4:(time*1.45+i/6)%1,a=phase+i*2.40,r=.17+(1-fired)*.45;
      const p=fired>0?offset(e,to,Math.cos(a)*r,.12+Math.sin(a)*r,Math.sin(a)*r*.47):coil(t,i%2?1:-1);
      shard(d,p,.038*strength,.077*strength,a,glow(i%2?tint:cream));
    }
  }

  function latch(e) {
    const {d,from,to,progress,fired,tint,id,low,time,strength}=e;
    const snap=(1-fired)*1.2, phase=low?0:(fired?snap*5:time*8);
    const path=samples(low?8:14,k=>{
      const span=Math.sin(Math.PI*k), wave=Math.sin(k*tau*1.3-phase)*span*(.14+.37*fired);
      return offset(e,interpolate(from,to,k),wave,.30*wave-.24*span*(1-progress));
    });
    wire(d,path,(id==='rope'?.030:.021)*strength,glow(tint,.65+progress*.32));
    if(id==='chain'){
      for(let i=1;i<path.length-1;i+=2){
        d.ring(...path[i],.072,.016,glow(i%4===1?tint:'#8da0b8',.71),i%4===1?'xy':'xz',8);
      }
    }else if(id==='tongs'){
      for(const sign of [-1,1]){
        const joint=offset(e,to,sign*.28,.20,-.11);
        const jaw=offset(e,to,sign*(.21-.15*fired),-.07,.12);
        wire(d,[path.at(-3),joint,jaw,offset(e,jaw,-sign*.06,.02)],.034,glow(cream));
      }
    }else{
      const loop=.29+.18*progress-.17*fired;
      wire(d,samples(14,t=>offset(e,to,Math.cos(t*tau)*loop,Math.sin(t*tau)*loop*.64,Math.sin(t*tau)*loop*.54)),.029,glow(tint));
    }
    if(fired>.06)wire(d,[offset(e,to,-.27,.16,.05),to,offset(e,to,.23,.20,.15)],.024*fired,glow(cream,fired));
  }

  function fracture(e) {
    const {d,from,to,fired,tint,low,progress,mode}=e;
    if(mode==='soul'||mode==='flight'){
      const path=[from,offset(e,interpolate(from,to,.38),-.13,.12),offset(e,interpolate(from,to,.71),.12,-.02),to];
      wire(d,path,.036,glow(tint));
      shard(d,to,.105,.16,0,glow(cream));
    }
    if(fired<.035){
      if(mode!=='soul'&&mode!=='flight')wire(d,[offset(e,from,-.29,.14),offset(e,from,0,.27+.18*progress),offset(e,from,.32,.15)],.027,glow(tint));
      return;
    }
    const age=1-fired,radius=(.23+age*.91)*.87;
    const base=point(to,0,-.20);
    wire(d,[from,point(interpolate(from,to,.65),0,.51),to],.044*fired,glow(tint));
    d.ring(...base,radius,.023*fired,glow(tint),'xz',18);
    for(let i=0;i<(low?3:5);i++){
      const a=i*2.40;
      const crack=(t,shift=0)=>point(base,Math.cos(a+shift)*radius*t,0,Math.sin(a+shift)*radius*t);
      wire(d,[base,crack(.35,.18),crack(.65,-.12),crack(.94,.06)],.019*fired,glow(i%2?'#774b51':cream,.58));
      wire(d,[crack(.65,-.12),crack(.86,-.43)],.013*fired,glow(tint,.64));
      const p=point(crack(.60+age*.50),0,.13+Math.sin(Math.PI*age)*(.44+.13*(i%2)));
      shard(d,p,.078*fired,.12*fired,a+age*6,glow(i%2?tint:'#b98981',.70));
    }
  }

  function slam(e) {
    const {d,from,to,fired,tint,progress,low,mode}=e;
    const raised=point(from,0,.29+.35*progress);
    if(!fired&&mode!=='flight'&&mode!=='soul'){
      wire(d,[offset(e,raised,-.23),point(raised,0,.09),offset(e,raised,.23)],.041,glow(tint));
      return;
    }
    wire(d,[from,point(interpolate(from,to,.68),0,.38),to],.028+.044*fired,glow(cream));
    if(!fired)return;
    const age=1-fired,radius=low?.48:.31+age*1.04,ground=point(to,0,-.065);
    d.ring(...ground,radius,.057*fired,glow(tint),'xz',24);
    d.ring(...point(ground,0,.035),radius*.74,.025*fired,glow(cream),'xz',20);
    for(let i=0;i<(low?4:8);i++){
      const a=i*tau/8,dx=Math.cos(a),dz=Math.sin(a);
      const p=point(ground,dx*radius*.62,.02,dz*radius*.62);
      const q=point(ground,dx*radius*(1.12+.10*(i%2)),.16+.31*fired,dz*radius*(1.12+.10*(i%2)));
      wire(d,[p,q],.029*fired,glow(i%2?tint:cream));
      shard(d,q,.041*fired,.094*fired,a,glow(tint));
    }
  }

  function roll(e) {
    const {d,from,to,tint,low,time,progress,fired,id}=e;
    const start=point(from,0,-e.size*.32),end=point(to,0,-.12),cart=id==='cart';
    const wake=(t,a)=>offset(e,interpolate(start,end,t),Math.cos(a)*(cart?.28:.21),.16*(1+Math.sin(a)));
    for(let i=0;i<(low?4:9);i++){
      const a=(low?i/4:(i/9+time*2)%1)*.87,b=a+.13,spin=i*2.40+(low?0:time*12);
      wire(d,[wake(a,spin-.82),wake((a+b)/2,spin-.40),wake(b,spin)],.023,glow(i%3?tint:cream,.55+progress*.33));
    }
    if(fired>.025)for(let i=0;i<(low?3:6);i++){
      const age=1-fired,p=offset(e,end,(i%2?1:-1)*(.14+age*(.22+i*.084)),.035+age*.17,-age*i*.10);
      const r=(.087+age*.11)*fired;
      d.ball(...p,r*1.46,r*.60,r,glow(cart?'#a89292':'#d1a388',.54),0);
    }
  }

  function light(e) {
    const {d,from,to,tint,progress,fired,time,low,strength}=e;
    const spread=.24+progress*.14;
    const source=point(from,0,.21);
    for(const i of [-1,0,1]){
      const tip=offset(e,to,i*spread,.16+Math.abs(i)*.17);
      const tongue=samples(7,t=>{
        const rise=Math.sin(Math.PI*t)*(.32+.08*Math.abs(i));
        const flicker=low?0:.105*Math.sin(t*8+time*17+i)*Math.sin(t*Math.PI);
        return offset(e,interpolate(source,tip,t),i*flicker,rise+flicker);
      });
      const edge=tongue.map((p,n)=>offset(e,p,(i||1)*.17*Math.sin(n/7*Math.PI)*strength,-.05));
      ribbon(d,tongue,edge,glow(i?'#e35e41':tint,.79),glow(i?tint:cream),.017*strength);
    }
    d.ring(...point(to,0,-.28),.27+.30*Math.max(fired,progress),.030*strength,glow('#f97e49',.64),'xz',18);
    for(let i=0;i<(low?3:7);i++){
      const life=low?(i+1)/4:(time*1.9+i/7)%1;
      const p=offset(e,interpolate(source,to,.32+life*.68),Math.sin(i*2.4)*spread*life,.17+.69*life);
      const r=.051*(1-life*.74)*strength;
      shard(d,p,r,r*1.5,i,glow(i%2?tint:cream));
    }
  }

  function lanternCone(d,from,to,{time=0,low=false,strength=1,width=.61,scale=1}={}){
    const delta=to.map((v,i)=>v-from[i]),length=Math.hypot(...delta);
    if(length<.001||strength<=0)return;
    const [x,y,z]=delta.map(v=>v/length),flat=Math.hypot(x,z);
    const u=flat?[z/flat,0,-x/flat]:[1,0,0],v=[y*u[2],z*u[0]-x*u[2],-y*u[0]];
    const rim=(t,a,r=1)=>interpolate(from,to,t).map((c,i)=>
      c+t*width*scale*r*(Math.cos(a)*u[i]+Math.sin(a)*v[i]));
    const edge=glow('#ffd68a',.46+.42*strength);
    for(let i=0;i<6;i++){
      const a=i*tau/6;
      const sides=[rim(.04,a),rim(.80,a-.067,.98),rim(.80,a+.067,.98)];
      d.mesh(sides,[[0,1,2],[0,2,1]],glow('#a87543',.37+.24*strength));
      wire(d,[rim(.07,a),rim(1,a)],.012*scale*(.5+strength),edge);
    }
    wire(d,samples(16,t=>rim(1,t*tau)),.016*scale,edge);
    wire(d,[rim(.05,0,0),rim(.88,0,0)],.029*scale*strength,glow('#fff0b0',.69));
    for(let i=0;i<(low?3:6);i++){
      const t=.22+.72*(low?(i+1)/4:(time*1.07+i/6)%1),a=i*2.4+(low?0:time*1.5);
      const p=rim(t,a,.54),w=(.042+.020*strength)*scale;
      const flap=low?.65:.55+.44*Math.sin(time*20+i*3);
      const wing=(s)=>p.map((c,j)=>c+s*u[j]*w+v[j]*w*flap);
      d.mesh([p,wing(-1),point(p,0,w*.42),wing(1)],[[0,1,2],[0,2,3],[0,2,1],[0,3,2]],glow(i%2?'#ffe39a':cream));
    }
  }

  function lantern(e){
    lanternCone(e.d,e.from,e.to,{time:e.time,low:e.low,strength:e.strength,width:.36+.39*Math.max(e.progress,e.fired)});
  }

  function prismPath(d,points,{time=0,low=false,strength=1,scale=1}={}){
    if(strength<=0)return;
    const colors=['#f0aeff','#afffe9','#a2c9ff'];
    for(let i=1;i<points.length;i++){
      const a=points[i-1],b=points[i],c=colors[(i-1)%3],offset=.035*scale;
      wire(d,[a,b],(.021+.024*strength)*scale,glow(c,.6+.4*strength));
      wire(d,[point(a,0,offset),point(b,0,offset)],.013*scale,glow(cream));
      wire(d,[point(a,0,-offset),point(b,0,-offset)],.013*scale,glow(colors[i%3],.66));
      if(i===points.length-1)continue;
      shard(d,b,.087*scale,.145*scale,low?0:time*5+i,glow(c));
      for(let j=0;j<(low?2:4);j++){
        const phase=low?.60:(time*1.3+j*.23)%1,angle=j*2.4+i;
        const p=point(b,Math.cos(angle)*phase*.24*scale,(.07+.27*phase)*scale,Math.sin(angle)*phase*.24*scale);
        shard(d,p,.034*scale,.084*scale,angle,glow(colors[j%3]));
      }
    }
  }

  function prism(e){
    const {d,from,to,tint,time,low,strength,fired}=e;
    const split=offset(e,interpolate(from,to,.59),.13,.12);
    prismPath(d,[from,split,to],{time,low,strength});
    for(const sign of [-1,1]){
      const tip=offset(e,to,sign*(.17+.22*fired),.14+sign*.09);
      wire(d,[split,tip],.015,glow(sign>0?'#afffe9':'#a2c9ff'));
      shard(d,tip,.046*strength,.105*strength,low?0:time*8,glow(tint));
    }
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
    d.ring(...to,.28+.18*strength,.016,glow(tint,.65),'yz',12);
  }

  function pour(e) {
    const {d,from,to,tint,fired,strength,time,low}=e;
    const flow=(t,side=0)=>offset(e,interpolate(from,to,t),side*t,.51*4*t*(1-t));
    wire(d,samples(10,t=>flow(t)),.047*strength,glow(tint));
    wire(d,samples(10,t=>point(flow(t,.06),0,.029)),.014*strength,glow('#e3fdff'));
    for(let i=0;i<(low?3:7);i++){
      const k=low?(i+1)/4:(time*2.8+i/7)%1;
      const p=flow(k,.17*Math.sin(i*9));
      d.ball(...p,.035,.067,.033,glow(i%2?tint:'#c9faff'),0);
    }
    if(!fired)return;
    const age=1-fired;
    for(let i=0;i<2;i++)d.ring(...point(to,0,-.11+i*.015),.20+.57*age+i*.16,.024*fired,glow(tint),'xz',18);
    for(let i=0;i<(low?3:6);i++){
      const a=i*2.40,r=.13+age*(.34+.10*(i%3)),h=4*age*(1-age)*(.35+.15*(i%3));
      const p=point(to,Math.cos(a)*r,h,Math.sin(a)*r);
      d.ball(...p,.044*fired,.073*fired,.038*fired,glow(tint),0);
    }
    for(let i=0;i<(low?1:3);i++){
      const p=offset(e,to,(i-1)*.19,.19+age*.49+i*.09,-.13);
      const r=(.061+age*.16)*fired;
      d.ball(...p,r*1.40,r,r,glow('#c2e1e9',.46),0);
    }
  }

  function turn(e) {
    const {d,from,to,tint,progress,fired,low,strength}=e;
    const twist=low?0:(progress+(1-fired)*.38)*Math.PI*.70;
    const at=(x,y,z=0)=>point(to,x*Math.cos(twist)-y*Math.sin(twist),x*Math.sin(twist)+y*Math.cos(twist),z);
    const head=samples(13,t=>{const a=-Math.PI*.68+t*Math.PI*1.36;return at(Math.sin(a)*.16,.09+Math.cos(a)*.16);});
    wire(d,[...head,at(-.10,-.19),at(.10,-.19),head[0]],.029*strength,glow(tint));
    wire(d,[from,at(0,.11,.06),at(0,-.14,.06)],.017,glow(cream));
    if(fired>0){
      const r=.25+.42*(1-fired);
      wire(d,[at(-r,0),at(0,r),at(r,0),at(0,-r),at(-r,0)],.026*fired,glow(tint,fired));
      shard(d,at(0,.06,.045),.075*fired,.13*fired,twist,glow(cream));
    }
  }

  function keyhole(d,center,{time=0,low=false,strength=1,scale=1,burst=0,yaw=0}={}){
    if(strength<=0)return;
    const age=1-burst,turn=yaw+(low?0:burst?age*tau:time*2.8);
    const at=(x,y,z=0)=>point(center,(x*Math.cos(turn)+z*Math.sin(turn))*scale,y*scale,(-x*Math.sin(turn)+z*Math.cos(turn))*scale);
    const tint=glow('#ffd27d',.65+.35*strength);
    const head=samples(14,t=>{const a=-Math.PI*.79+t*Math.PI*1.58;return at(Math.sin(a)*.123,.113+Math.cos(a)*.123);});
    wire(d,[...head,at(.103,-.158),at(-.103,-.158),head[0]],(.014+.018*strength)*scale,tint);
    if(burst){
      const r=(low?.33:.24+.49*age)*scale;
      d.ring(...center,r,.024*strength*scale,tint,'xz',21);
      for(let i=0;i<(low?3:6);i++){
        const a=i*tau/6+turn,p=point(center,Math.cos(a)*r,.12*scale,Math.sin(a)*r);
        shard(d,p,.030*strength*scale,.084*strength*scale,a,glow(i%2?'#ffe39c':cream));
      }
    }
  }

  function key(e){
    const {d,from,to,time,low,strength,fired}=e;
    wire(d,[from,point(interpolate(from,to,.67),0,.08),to],.021*strength,glow('#ffdb8a'));
    keyhole(d,to,{time,low,strength,burst:fired});
  }

  function aegis(d,base,radius,height,tint,power,time=0,rebound=0){
    const edge=(i,level)=>{
      const a=i*tau/6+time, r=radius*(level===0?1:level===1?.79:.38);
      return point(base,Math.cos(a)*r,height*(level===0?0:level===1?.56:.93),Math.sin(a)*r);
    };
    const rim=glow(tint,.46+.49*power),top=point(base,0,height);
    for(let j=0;j<3;j++)wire(d,samples(6,(_,i)=>edge(i,j)),radius*(.017+.020*power),rim);
    for(let i=0;i<6;i++)wire(d,[edge(i,0),edge(i,1),edge(i,2),top],radius*.020,rim);
    if(rebound>0)d.ring(...base,radius*(1.10+.80*(1-rebound)),radius*.048*rebound,rim,'xz',24);
  }

  function guard(e) {
    const {d,from,to,tint,progress,fired,id,mode}=e;
    const front=interpolate(from,to,id==='shield'?.43:.71),base=point(front,0,-.36);
    aegis(d,base,.40+.15*progress,id==='anvil'?.34:.64,tint,Math.max(progress,fired),id==='anvil'?tau/12:0,fired);
    if(mode==='soul'||mode==='flight'||fired>0)wire(d,[from,point(front,0,.04),to],.025,glow(cream,.72));
  }

  const painters = {slash,magic,latch,fracture,slam,roll,light,lantern,prism,wind,pour,turn,key,guard};

  function draw(scene,tools,actors,target,time=0,opts={}) {
    if(!scene?.ink||!tools?.length||!actors?.length)return;
    const low=opts.lowMotion??window.matchMedia?.('(prefers-reduced-motion: reduce)').matches??false;
    const nested = Array.isArray(target?.[0]);
    const scale=opts.scale??1,d=scene.ink;
    for(let i=0;i<tools.length;i++){
      const tool=tools[i], actor=actors[i];
      const to=nested?target[i]:target;
      if(!tool||!actor||!valid(to)||![actor.x,actor.y,actor.z].every(Number.isFinite))continue;
      const fired=clamp(Number(tool.fired)||0), progress=clamp(Number(tool.progress)||0);
      const engaged=!!tool.engaged;
      if(!engaged&&fired<.025)continue;
      const [kind,tint] = toolsById[tool.id]??[kindByGesture[tool.gesture]??'magic',i?'#a5eee1':'#ffd690'];
      const dx=to[0]-actor.x, dz=to[2]-actor.z;
      const size=Number(actor.size)||1.6,heading=dx||dz?Math.atan2(dx,dz):Math.PI*.5;
      const forward=[Math.sin(heading),0,Math.cos(heading)],side=[-forward[2],0,forward[0]];
      const origin=opts.from??[actor.x+forward[0]*size*.15,actor.y+size*.61,actor.z+forward[2]*size*.15];
      const effect={d,from:origin,to,side,forward,size,time,low,fired,progress,tint,id:tool.id,mode:opts.mode,
        strength:.35+.65*Math.max(fired,progress)};
      if(opts.chamber){
        if(tool.input==='charge'&&engaged&&!fired){
          const r=.34+.29*progress,h=.27;
          d.ring(...point(origin,0,h),r,.023,glow(progress===1?cream:tint,.62+.38*progress),'xy',22);
          for(let j=0;j<4;j++){
            const a=j*tau/4+(low?0:time*2), p=point(origin,Math.cos(a)*r,h+Math.sin(a)*r);
            shard(d,p,.036+.03*progress,.067+.04*progress,a,glow(tint));
          }
        }
        if(fired>0)impactBurst(d,to,fired,{tint,scale:.63,low,heavy:['fracture','slam','roll'].includes(kind)});
      }
      if(scale===1)painters[kind](effect);
      else d.group({x:to[0],y:to[1],z:to[2],sx:scale,sy:scale,sz:scale},()=>{
        painters[kind]({...effect,size:size/scale,from:origin.map((value,j)=>(value-to[j])/scale),to:[0,0,0]});
      });
    }
  }

  function createUpgrade(forms){
    return {
      time:0,bind:.92,duration:2.1,
      forms:forms.map(form=>({...form})),
      next:forms.map(form=>({...form,level:Math.min(3,(form.level??0)+1)})),
    };
  }

  function advanceUpgrade(upgrade,elapsed){
    const before=upgrade.time;
    upgrade.time=Math.min(upgrade.duration,before+elapsed);
    return {bound:before<upgrade.bind&&upgrade.time>=upgrade.bind,done:upgrade.time>=upgrade.duration};
  }

  const ease = value=>{const t=clamp(value);return t*t*(3-2*t);};

  function upgradeFlourish(scene,id,player,center,size,charge,burst,age,low){
    const d=scene.ink,[kind,tint]=toolsById[id]??toolsById.sword;
    const radius=.46+.31*burst,angle=low?0:age*3.6,hand=player?1:-1;
    const orbit=(a,y=0)=>[Math.cos(a)*radius,y,Math.sin(a)*radius];
    const paths={
      slash:()=>[orbit(angle-.91,.13),orbit(angle+.84,-.08)],
      magic:()=>[orbit(angle,.36),orbit(angle+Math.PI,-.27)],
      fracture:()=>[[hand*.18,.65,-.04],[hand*.17,-.45+burst*.22,.24]],
      slam:()=>[[hand*.27,.73,-.12],[hand*.27,-.50,.25]],
      latch:()=>[orbit(angle,.30),orbit(-angle,-.10)],
      light:()=>[orbit(angle,-.39),orbit(angle+Math.PI,.29)],
      lantern:()=>[orbit(angle,.20),orbit(angle+Math.PI,-.36)],
      prism:()=>[orbit(angle,.49),orbit(angle+Math.PI,.24)],
      pour:()=>[[hand*.40,.45,0],[-hand*.26,-.48,.21]],
      guard:()=>[[0,-.50,0],[0,-.21,.47]],
      roll:()=>[orbit(angle,-.31),orbit(angle+Math.PI,-.27)],
      turn:()=>[[hand*.34,.31,.05],[hand*.44,-.15,.28]],
      key:()=>[[hand*.20,-.27,.11],[hand*.43,.22,.31]],
      wind:()=>[orbit(angle,-.34),orbit(angle+Math.PI,.33)],
    };
    const [from,to]=paths[kind](),dx=to[0]-from[0],dz=to[2]-from[2],span=Math.hypot(dx,dz)||1;
    const yaw=Math.atan2(scene.eye[0]-center[0],scene.eye[2]-center[2]),scale=size*(.38+.30*charge);
    d.group({x:center[0],y:center[1],z:center[2],ry:yaw,sx:scale,sy:scale,sz:scale},()=>{
      painters[kind]({d,from,to,side:[-dz/span,0,dx/span],forward:[dx/span,0,dz/span],size:1,
        time:age,low,id,tint,progress:charge,fired:burst,strength:.45+.55*charge});
    });
  }

  function upgradeHero(scene,upgrade,actor){
    const {player}=actor,{time,bind,duration}=upgrade;
    const form=(time<bind?upgrade.forms:upgrade.next)[player];
    const into=ease(time/(bind*.67)),out=ease((time-bind-(duration-bind)*.41)/((duration-bind)*.59));
    const focus=into*(1-out),burst=time<bind?0:1-ease((time-bind)/.48);
    const low=window.matchMedia?.('(prefers-reduced-motion: reduce)').matches??false;
    const origin=[actor.x,actor.y,actor.z],models=window.HellDemoModels3D;
    const depth=2.95,focal=scene.viewHeight*.5*scene.lens;
    const side=(player?1:-1)*scene.viewWidth*.205*depth/focal;
    const mid=form.id==='sword'||form.id==='wand'?.50:models.bounds(form).midY;
    const scale=.78*depth/scene.lens;
    const ahead=scene.eye.map((c,i)=>c+scene.f[i]*depth+scene.r[i]*side+scene.up[i]*.10);
    const target=ahead.map((c,i)=>c-scene.up[i]*scale*mid);
    const [x,y,z]=interpolate(origin,target,focus), size=mix(actor.size,scale,focus);
    const yaw=Math.atan2(scene.eye[0]-x,scene.eye[2]-z);
    const yawBase=Math.atan2(scene.eye[0]-actor.x,scene.eye[2]-actor.z)+(actor.ry??0);
    const delta=Math.atan2(Math.sin(yaw-yawBase),Math.cos(yaw-yawBase));
    const pitch=-Math.asin(clamp(-scene.f[1],-1,1));
    models.hero(scene,form,{...actor,x,y,z,size,anchored:true,billboard:false,shadow:false,facing:undefined,moving:0,velocity:undefined,
      action:0,held:false,mood:time>=bind?'win':'idle',time:low?0:time,
      rx:mix(actor.rx??0,pitch,focus),ry:yawBase+delta*focus,
      rz:mix(actor.rz??0,(player?1:-1)*burst*.13,focus)});
    if(focus>.02){
      const center=[x,y,z].map((c,i)=>c+scene.up[i]*size*mid);
      upgradeFlourish(scene,form.id,player,center,size,focus,burst,time,low);
    }
  }

  window.HellToolEffects3D = Object.freeze({draw,aegis,lanternCone,prismPath,keyhole,impactBurst,forgeHeat});
  window.HellDemoUpgrade3D = Object.freeze({create:createUpgrade,advance:advanceUpgrade,drawHero:upgradeHero});
})();
