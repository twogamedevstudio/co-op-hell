(() => {
  'use strict';

  const rooms=['mine','forge','prison','witch'];
  const floors=['#574650','#654a3c','#464e65','#524160'];
  const accents=['#f6c785','#ffac73','#a3eed4','#dac0ff'];
  const clamp=t=>Math.max(0,Math.min(1,t));
  const glow=color=>({color,emissive:.72});
  const duration=3;

  function draw(scene,stage,forms,t,low){
    const d=scene.ink, color=accents[stage], cart=stage===0;
    const camera=cart?{eye:[-3.4,2.6,4.6],target:[0,.8,0],fov:34}:
      {eye:[0,2.4,5.5],target:[0,.85,0],fov:33};
    scene.begin('transparent',camera,t);
    scene.lightCampaign(rooms[stage],[0,1.8,-1.2],.32);
    d.box(0,-.1,0,12,.2,9,floors[stage]);
    const hit=clamp((t-1.8)/.55), target=[0,stage===1?1.05:.8,cart?-.95:0];
    if(cart){
      for(const side of [-1,1])d.box(side*.48,.04,0,.07,.07,10,'#aba4a6');
      for(let i=0;i<9;i++)d.box(0,.012,-5+(i+t)%9,1.45,.06,.16,'#90674d');
      window.HellDemoModels3D.prop(scene,'cart',{z:.85,y:.08,size:1.1,ry:Math.PI/2});
      for(const side of [-1,1])d.box(side*(.21+hit*.6),.52+Math.sin(hit*Math.PI)*.48,-.95-hit,.4,.9,.34,'#927c78',0,0,side*hit);
    }else if(stage===1){
      window.HellDemoModels3D.prop(scene,'anvil',{size:.92});
      d.box(0,.99,0,1.05,.15,.32,glow(hit?'#ffecae':'#fb9e65'),0,clamp(t-.2)*1.35,0);
    }else if(stage===2){
      for(const side of [-1,1])d.box(side*(.36+.52*hit),.88,-.3,.68,1.75,.2,'#6e7890');
      window.HellDemoModels3D.prop(scene,'key',{x:0,y:.62,z:.08,size:.65,ry:hit*1.5});
    }else{
      for(let i=0;i<3;i++){
        const angle=i*2*Math.PI/3+clamp(t-.15)*.9;
        d.ring(Math.sin(angle)*1.35,.05,Math.cos(angle)*.75,.36,.06,glow(color),'xz',20);
      }
      d.ring(0,.86,-.12,.63+hit*.35,.055*(1-hit)+.008,glow(color),'xy',24);
    }
    const tools=forms.map((form,i)=>{
      const start=i?.5:1.44, input=window.HellFormTools.inputFor(form);
      return {id:form.id,input,engaged:input==='hold'&&t>=start&&t<1.95,
        progress:clamp((t-start)/.32),fired:t>=start?clamp(1-(t-start)/.66):0};
    });
    const poses=forms.map((form,i)=>{
      const side=i?1:-1, start=i?.5:1.44, phase=clamp((t-start+.08)/.66);
      const dash=form.id==='barrel'?Math.sin(phase*Math.PI)*.85:0;
      const x=side*(cart?.34:1.5)*(1-dash), z=cart?.84-dash:.35;
      const pose={player:i,x,z,y:cart?.5:0,size:cart?1.08:1.32,time:t,boarded:cart,lowMotion:low,
        facing:[-x,target[2]-z],held:tools[i].engaged,parts:window.HellBodyParts?.activeState.get().parts[i]};
      if(phase>0&&phase<1)Object.assign(pose,{motion:'strike',actionPhase:phase});
      window.HellDemoModels3D.hero(scene,form,pose);
      return pose;
    });
    window.HellToolEffects3D.draw(scene,tools,poses,target,t,{chamber:true,lowMotion:low});
    scene.end();
  }

  const mutationRooms={barrel:'mine',rope:'prison',lantern:'prison',bucket:'forge'};
  const mutationFloors={barrel:floors[0],rope:floors[2],lantern:'#211d2c',bucket:floors[1]};
  const hex=color=>[1,3,5].map(i=>parseInt(color.slice(i,i+2),16));
  const blend=(a,b,t)=>'#'+hex(a).map((v,i)=>Math.round(v+(hex(b)[i]-v)*clamp(t)).toString(16).padStart(2,'0')).join('');
  const ease=t=>{const k=clamp(t);return k*k*(3-2*k);};

  // One mutated hero shows its signature move on a target; the partner finishes it from behind.
  function drawMutation(scene,id,player,forms,t,low){
    const d=scene.ink, models=window.HellDemoModels3D, fx=window.HellToolEffects3D;
    const form={...(forms[player]??{}),id,level:forms[player]?.level??0};
    const partner=forms[1-player]??{id:player?'sword':'wand'};
    scene.begin('transparent',{eye:[0,2.3,5.4],target:[0,.75,0],fov:34},t);
    scene.lightCampaign(mutationRooms[id],[0,1.8,-1.2],.32);
    d.box(0,-.1,0,12,.2,9,mutationFloors[id]);
    const startX=-1.75, mark=[1.25,.62,0];
    let x=startX, motion, actionPhase, main={id,input:window.HellFormTools.inputFor(form),engaged:false,progress:0,fired:0};
    let goal=mark.slice(), finish=clamp((t-2.05)/.5);
    if(id==='barrel'){
      const run=ease((t-.4)/.9), hit=t>=1.3?clamp(1-(t-1.3)/.8):0;
      x=startX+run*(mark[0]-.75-startX)-hit*.25*Math.sin(Math.min(1,(t-1.3)/.35)*Math.PI);
      if(t>=.4&&t<1.3){motion='roll';actionPhase=(t-.4)/.9;Object.assign(main,{engaged:true,progress:run});}
      main.fired=hit;
      const shake=hit*.06*Math.sin(t*60), burst=finish>0?1-finish:1;
      const rock=.82*(.5+.5*burst);
      if(finish<1)models.prop(scene,'boulder',{x:mark[0]+shake,y:rock*.42,z:0,size:rock,ry:.4});
      if(hit>0)fx.impactBurst(d,[mark[0]-.35,.55,0],hit,{scale:.8,tint:'#ffb15c',heavy:true,low});
    }else if(id==='rope'){
      const cast=ease((t-.45)/.7), pull=ease((t-1.2)/.7);
      goal=[mark[0]-.65*pull,.62,0];
      if(t>=.45){Object.assign(main,{engaged:t<2.05,progress:cast,fired:t>=1.2?clamp(1-(t-1.2)/1.2):0});}
      if(t>=.3&&t<1.2){motion='strike';actionPhase=(t-.3)/.9;}
      models.prop(scene,'crystal',{x:goal[0],y:.08,z:0,size:.72,ry:t*.8,rz:pull*.25*Math.sin(t*14)});
    }else if(id==='lantern'){
      const sweep=ease((t-.3)/1.0), reveal=ease((t-1.05)/.6);
      goal=[mark[0]*(.2+.8*sweep),.25+.37*sweep,-.6*(1-sweep)];
      if(t>=.3)Object.assign(main,{engaged:true,progress:sweep});
      motion='charge';
      for(let i=0;i<4;i++){
        const lit=ease((reveal*4-i));
        d.box(-.8+i*.62,.012,.2,.42,.04,.42,{color:blend('#1d1a26','#ffd98a',lit),emissive:.25+.6*lit});
      }
      if(reveal>0){
        models.prop(scene,'crystal',{x:mark[0],y:.08,z:0,size:.48+.24*reveal,ry:t});
        d.ring(mark[0],.03,0,.32+.25*reveal,.03,glow(blend('#2a2233','#ffe39a',reveal)),'xz',24);
      }
    }else{
      const pour=ease((t-.5)/.8), cool=ease((t-1.3)/.7);
      if(t>=.5)Object.assign(main,{engaged:t<1.3,progress:pour,fired:t>=1.3?clamp(1-(t-1.3)/.9):0});
      if(t>=.4&&t<1.4){motion='strike';actionPhase=(t-.4);}
      models.prop(scene,'anvil',{x:mark[0],y:0,z:0,size:.8});
      d.box(mark[0],.66,0,.78,.12,.26,{color:blend('#ff7a3a','#7c8698',cool),emissive:.85*(1-cool)+.1});
      if(!low&&t>=1.3)for(let i=0;i<5;i++){
        const age=(t-1.3+i*.17)%1.2, rise=age/1.2;
        d.ball(mark[0]+(i-2)*.14,.8+rise*1.1,.05*Math.sin(i),.09+.1*rise,.09+.1*rise,.09+.1*rise,{color:'#dfe8ee',emissive:.35*(1-rise)},0);
      }
    }
    const partnerAt=[mark[0]-.25,0,-1.05];
    const tools=[main,{id:partner.id,input:window.HellFormTools.inputFor(partner),engaged:finish>0&&finish<.4,
      progress:clamp(finish/.4),fired:finish>=.4?clamp(1-(finish-.4)/.6):0}];
    const poses=[
      {player,x,z:.3,y:0,size:1.3,time:t,lowMotion:low,facing:[goal[0]-x,goal[2]-.3],held:main.engaged&&!motion,
        parts:window.HellBodyParts?.activeState.get().parts[player],motion,actionPhase},
      {player:1-player,x:partnerAt[0],z:partnerAt[2],y:0,size:1.15,time:t,lowMotion:low,facing:[mark[0]-partnerAt[0],-partnerAt[2]],
        parts:window.HellBodyParts?.activeState.get().parts[1-player],...(finish>0&&finish<1&&{motion:'strike',actionPhase:finish})},
    ];
    models.hero(scene,form,poses[0]);
    models.hero(scene,partner,poses[1]);
    fx.draw(scene,tools,poses,[goal,mark],t,{chamber:true,lowMotion:low});
    scene.end();
  }

  function canvasDemo(label,paint,still){
    const canvas=document.createElement('canvas'), ctx=canvas.getContext('2d');
    const scale=Math.min(2,window.devicePixelRatio||1);
    canvas.width=Math.round(440*scale);canvas.height=Math.round(176*scale);
    canvas.className='stage-demo';
    canvas.setAttribute('role','img');
    canvas.setAttribute('aria-label',label);
    const low=window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let time=low?still:0;
    function show(){
      const buffer=window.Hell3D.buffer(440,176,scale);
      paint(buffer.scene,time,low);
      ctx.clearRect(0,0,canvas.width,canvas.height);
      ctx.drawImage(buffer.canvas,0,0);
    }
    show();
    return {element:canvas,tick(dt){if(!low){time=(time+dt)%duration;show();}}};
  }

  function mount(stage,forms,branchId){
    const label=forms.map((form,i)=>(i+1)+'P '+form.name).join(' · ')+' 협동 시연';
    const branch=branchId&&window.HellBranchGames3D?.drawDemo;
    return canvasDemo(label,(scene,t,low)=>branch?window.HellBranchGames3D.drawDemo(scene,branchId,forms,t,low):
      draw(scene,stage,forms,t,low),1.83);
  }

  function mountMutation(mutationId,player,forms){
    const name=window.HellBodyParts?.MUTATIONS[mutationId]?.name??mutationId;
    return canvasDemo((player+1)+'P '+name+' 변이 시연',(scene,t,low)=>drawMutation(scene,mutationId,player,forms,t,low),1.5);
  }

  window.HellStageDemo=Object.freeze({mount,mountMutation});
})();
