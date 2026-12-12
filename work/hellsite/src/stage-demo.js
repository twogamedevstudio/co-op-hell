(() => {
  'use strict';

  const rooms=['mine','forge','prison','witch'];
  const tint=['#ffcc79','#7cf2dd'];
  const clamp=t=>Math.max(0,Math.min(1,t));
  const smooth=n=>{const t=clamp(n);return t*t*(3-2*t);};
  const glow=(color,emissive=.88)=>({color,emissive});
  const duration=3;

  // Small physical scenes, one idea apiece. They are shown before either player needs to commit.
  function draw(scene,stage,forms,t,low){
    const d=scene.ink,models=window.HellDemoModels3D;
    const eye=stage===0?[.48,2.52,7]:stage===3?[0,3.6,7.62]:[0,5,5.8];
    scene.begin('transparent',{eye,target:[0,stage===0?1.42:stage===3?.98:.48,0],fov:28.7},t);
    scene.lightCampaign(rooms[stage],[0,1.05,-1.5],.61);
    const actor=(i,x,y,z,opts={})=>{
      const form=forms[i];
      models.hero(scene,form,{player:i,x,y,z,size:models.chamberSize(form,1.39),time:t,lowMotion:low,
        parts:window.HellBodyParts?.activeState.get().parts[i],rx:-.12,ry:i?-.18:.18,...opts});
    };
    const pad=(i,x,z,r=.48,h=.07)=>d.ring(x,h,z,r,.05,glow(tint[i]),'xz',22);
    if(stage===0){
      const x=-3.8+t*2.53, jump=clamp((t-.85)/1.3),arc=4*jump*(1-jump);
      const y=.1+arc*1.19;
      for(const sign of [-1,1]){
        d.box(sign*3,-.2,0,4.17,.25,2.34,'#473853');
        for(let j=0;j<8;j++)d.box(sign*(1.03+.5*j),-.025,0,.236,.108,1.96,'#92533c');
        for(const k of [-1,1]){
          d.box(sign*3,.046,k*.65,4.21,.112,.108,'#b6b1c7');
          d.box(sign*.958,.13,k*.74,.17,.26,.15,glow('#ffc144'));
        }
      }
      for(let j=1;j<14;j++){
        const f=j/14,r=.049+.02*(.5+.5*Math.sin(11*t-j));
        d.ball((f-.5)*3.4,.11+4*f*(1-f)*1.29,.86,r,r,r,glow('#ffde82'),0);
      }
      window.HellRunawayCart3D.drawCart(scene,{x,y,z:0,yaw:Math.PI/2,scale:.68,wheelAngle:-t*6,roll:.07*Math.sin(jump*6.28),skin:true,lowMotion:low});
      for(const i of [0,1])actor(i,x+(i?.46:-.46),y+.69,0,{boarded:true,action:.12+arc*.23,rz:-.12*arc,
        size:models.chamberSize(forms[i],1.19),mood:arc>.34?'win':'idle'});
    }else if(stage===1){
      const turn=smooth((t-.31)/1.08),swipe=Math.sin(Math.PI*clamp((t-1.57)/.66));
      d.tube([0,-.28,0],[0,0,0],2.93,2.93,'#513344',24);
      d.tube([0,0,0],[0,.66,0],.77,1.05,'#434254',14);
      d.ring(0,.66,0,1,.054,glow('#ff9e54'),'xz',28);
      const angle=(1-turn)*1.34;
      d.box(0,.75,0,1.81,.14,.32,glow(turn===1?'#fff2c1':'#f58552'),0,angle);
      for(const i of [0,1]){
        const sign=i?1:-1;
        const approach=smooth((t-1.33)/.36);
        const x=sign*(2.22-.92*approach), z=.29;
        pad(i,x,z,.43);
        d.ball(.91*sign*Math.cos(angle),.86,-.91*sign*Math.sin(angle),.116,.126,.116,glow(tint[i]),0);
        d.ring(1.1*sign,.86,0,.18,.044,glow(tint[i]),'xz',14);
        d.ring(sign*1.82,.58,.15,.32,.059,glow(tint[i]),'xy',18);
        d.box(sign*1.82,.58,.15,.59,.071,.05,'#a87968',0,0,angle*2);
        actor(i,x,.11,z,{action:swipe,rz:-sign*(turn*.15+.42*swipe),motion:approach<.6?'crank':'idle',crank:1});
      }
      const pulse=clamp((t-1.88)/.51);
      if(pulse>0&&pulse<1)window.HellToolEffects3D.impactBurst(d,[0,.94,.2],1-pulse,{heavy:true,tint:tint[0],accent:tint[1],low});
    }else if(stage===2){
      d.box(0,-.16,0,6.32,.29,3.52,'#3d425f');
      const path=[[-2.22,0,-.79],[-.82,0,-.79],[-.82,0,.79],[2.22,0,.79]];
      for(const z of [-.79,.79])d.box(0,.026,z,4.32,.07,.07,'#a191c1');
      d.box(-.82,.039,0,.087,.075,1.65,'#b79ac4');
      for(const x of [-2.18,2.18])for(const z of [-.79,.79])pad(Number(x>0),x,z,.28);
      const k=clamp((t-.5)*2.5/3)*3;
      if(k>0){
        const n=Math.min(2,Math.floor(k)),p=path[n].map((v,j)=>v+(path[n+1][j]-v)*(k-n));
        d.line([...path.slice(0,n+1),p].map(([x,,z])=>[x,.11,z]),.07,glow(tint[0]),6);
        d.ball(p[0],.18,p[2],.13,.14,.13,glow('#fff4c7'),1);
      }
      const pop=Math.sin(Math.PI*clamp((t-1.86)/.86));
      if(t>1.84)models.prop(scene,'key',{x:0,y:.34+.54*pop,z:.13,size:.96,ry:t*4});
      for(const i of [0,1]){
        const f=smooth((t-(i?.86:.02))/.76);
        actor(i,i?2.18:-2.18,.12,(i?1:-1)*(.79*f-.79*(1-f)),{action:Math.sin(f*Math.PI)*.55,mood:pop>.1?'win':'idle'});
      }
    }else{
      d.tube([0,-.31,0],[0,0,0],2.76,2.67,'#483455',22);
      d.ring(0,.06,0,2.62,.04,glow('#ecc383'),'xz',28);
      models.witch(scene,{size:2.42,y:.12,z:-.31,time:t,action:.22+.14*Math.sin(t*4),lowMotion:low});
      for(let j=0;j<3;j++){
        const a=j*Math.PI*2/3+smooth((t-.62)/1.64)*2.094;
        const x=Math.sin(a)*1.93,z=Math.cos(a)*1.96;
        d.ring(x,.077,z,.48,.058,glow(['#b7d8ff',tint[0],tint[1]][j]),'xz',18);
        d.box(x,.19,z,.28,.29,.28,'#eab8fa',0,t,.78);
      }
      for(const i of [0,1])actor(i,(i?1:-1)*1.65,.15,.96,{moving:.45,ry:i?-.36:.36});
    }
    scene.end();
  }

  function mount(stage,forms,branchId){
    const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d');
    const scale=Math.min(2,Math.max(1.5,window.devicePixelRatio||1));
    canvas.width=Math.round(440*scale);canvas.height=Math.round(176*scale);
    canvas.className='stage-demo';
    canvas.setAttribute('role','img');
    canvas.setAttribute('aria-label',forms.map((form,i)=>(i+1)+'P '+form.name).join(' · ')+' 협동 시연');
    const low=(window.HellDisplay?.lowMotion??window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);
    let time=low?(stage===0?1.5:1.83):0,accumulator=0;
    function show(){
      const buffer=window.Hell3D.buffer(440,176,scale);
      if(branchId)window.HellBranchGames3D.drawDemo(buffer.scene,branchId,forms,time,low);
      else draw(buffer.scene,stage,forms,time,low);
      ctx.clearRect(0,0,canvas.width,canvas.height);
      ctx.globalAlpha=low?1:.7+.3*smooth(Math.min(time,duration-time)*6);
      ctx.drawImage(buffer.canvas,0,0);
    }
    show();
    return {element:canvas,tick(dt,render=true){
      if(low)return;
      time=(time+dt)%duration;
      accumulator+=dt;
      if(render&&accumulator>=1/30){accumulator%=1/30;show();}
    }};
  }
  window.HellStageDemo=Object.freeze({mount});
})();
