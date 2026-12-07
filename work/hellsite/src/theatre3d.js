(() => {
  'use strict';
  const engine=window.Hell3D,TAU=Math.PI*2;
  const limit=(v,min,max)=>Math.max(min,Math.min(max,v));
  function render(canvas,mode,t=0,o={}) {
    const width=canvas.width,height=canvas.height,aspect=width/height;
    const s=engine.buffer(width,height).scene;
    const obj=(kind,x,y,z,scale,extra={})=>s.model(kind,{x,y,z,scale,time:t,...extra});
    const hero=(kind,x,y,z,size,extra={})=>s.hero(kind,{x,y,z,size,time:t,...extra});
    if(mode==='title'||mode==='reveal'||mode==='portraits'||mode==='outro'){
      const title=mode==='title',reference=mode==='portraits',outro=mode==='outro',portrait=title&&aspect<=4/3;
      const eye=[outro?0:Math.sin(t*.28)*.11,2.25,12],target=[0,2.12,0],fov=31;
      s.begin('transparent',{eye,target,fov},t);
      const depth=2*12*Math.tan(fov*Math.PI/360);
      const h=depth*(outro?.43:title?(portrait?.40:.73):.83);
      const sep=depth*aspect*(outro?.355:title?(portrait?.22:.33):reference?.25:.181);
      const baseY=outro?target[1]-depth*.44:title?target[1]-depth*(portrait?.294:.303):target[1]-h*.51;
      for(const [i,id] of ['sword','wand'].entries()){
        const side=i?1:-1,dt=t-(i?.12:0);
        const drop=mode==='reveal'?(dt<.47?3.7*(1-Math.min(1,Math.max(0,dt)/.47)**2):.48*Math.abs(Math.sin((dt-.47)*9.7))*Math.exp(-(dt-.47)*3.8)):0;
        const face=o.face||(mode==='reveal'&&dt<.85?'lose':'idle');
        hero(id,sep*side,baseY+drop,0,h,{
          face,action:o.action||0,shadow:false,ry:-side*((outro?.78:.14)+.06*Math.sin(t*.72+i)),
          rz:side*(outro?.16:title?.14:.09),rx:outro?-.16:0,
          time:reference?t:t+i*.15
        });
      }
    }else if(mode==='portal'){
      const a=limit(o.open||0,0,1);
      s.begin('transparent',{eye:[0,.01,7.2],target:[0,0,0],fov:31},t);
      const h=4.15;obj('doors',0,0,0,[Math.max(6.6,h*aspect)*1.1,h*1.22,4.65],{open:a});
    }else if(mode==='merchant'||mode==='oracle'||mode==='gambler'){
      const r=mode==='merchant'?'market':mode==='oracle'?'rift':'vault';
      s.begin(r,{eye:[.76+Math.sin(t*.23)*.18,2.17,6.2],target:[0,1.74,-.28],fov:36},t);
      obj(mode,0,1.95,-.15,3.18,{ry:.05*Math.sin(t*.62)+.11*(o.look||0),look:o.look||0,time:t});
      s.box(0,.68,.92,5.9,.82,1.47,'#684637');s.box(0,1.115,.92,6.01,.1,1.53,'#b58853');
      s.box(0,1.17,.94,5.91,.035,1.44,mode==='oracle'?'#32686c':'#71353e');
      if(mode==='merchant'){
        obj('satchel',-.91,1.43,1.18,.71,{ry:-.45});obj('cauldron',.88,1.44,1.08,.72);obj('coin',.27,1.24,1.42,.27,{rx:1.46});
      }else if(mode==='oracle'){obj('crystal',0,1.61,1.05,.67,{ry:t*.31});s.ring(0,1.2,1.05,.75,.016,'#e2bb79');}
      else{
        for(let i=0;i<3;i++)obj('die',-.43+i*.40,1.34,1.09+Math.sin(i)*.16,.34,{ry:.26+i*.45});
      }
    }else if(mode==='prize'){
      s.begin('vault',{eye:[1.48,2.76,5.4],target:[0,1.24,.22],fov:35},t);
      s.box(0,.53,.15,3.64,.35,2.72,'#64463c');
      s.box(0,.724,.15,3.70,.05,2.76,'#9d7755');
      s.box(0,.765,.20,3.43,.03,2.49,'#37544c');
      const lid=limit(t/.43,0,1);
      obj('chest',0,1.37,-.46,2.04,{open:1-(1-lid)**3});
      const count=Math.max(0,Math.floor(o.gold??0)),columns=4;
      for(let i=0;i<count;i++){
        const elapsed=t-.22-i*.66/Math.max(count,1);
        if(elapsed<0)break;
        const flight=limit(elapsed/.43,0,1),column=i%columns,level=Math.floor(i/columns);
        const x=(column-1.5)*.44+.025*Math.sin(i*2.3),z=.85+.105*Math.cos(column*1.5);
        const landed=.808+level*.058,hang=4*flight*(1-flight);
        const bounce=flight===1?.074*Math.abs(Math.sin((elapsed-.43)*24))*Math.exp(-11*(elapsed-.43)):0;
        obj('coin',x*flight,1.55*(1-flight)+landed*flight+.87*hang+bounce,-.28+(z+.28)*flight,.46,
          {rx:-Math.PI*.5*flight+hang*(i%2?2.2:-2.2),rz:.25*Math.sin(i)});
      }
    }else if(mode==='throne'||mode==='victory'||mode==='defeat'){
      const ending=mode==='victory',failed=mode==='defeat';
      const strike=o.impact!=null,p=strike?o.impact:0,swipe=strike?Math.sin(Math.PI*limit(p/.8,0,1)):0;
      const hit=strike&&p>.27?Math.sin(Math.PI*limit((p-.27)/.70,0,1)):0;
      s.begin('throne',{eye:[Math.sin(t*.32)*.68+hit*.045*Math.sin(p*80),3.12,10.9-swipe*.73],target:[0,2.39,-1.45],fov:40},t);
      if(failed){obj('doors',0,2.3,-3,6.5,{open:0});}
      else{window.HellDemoModels3D.witch(s,{x:-.42,y:.53-hit*.12,z:-3.36-hit*.23,size:4.02-hit*.22,rx:-hit*.12,action:hit*.87,time:t});}
      const mood=i=>ending?'win':failed?'lose':strike||o.ready?.[i]?'action':'idle';
      const cutStrength=strike ? .82 : (o.ready?.[0] ? .52 : 0);
      const castStrength=strike ? .86 : (o.ready?.[1] ? .60 : 0);
      hero('sword',-2.05+swipe*1.54,.12+swipe*.82,1.4-swipe*3.6,2.85,{face:mood(0),action:cutStrength,rz:-.12-swipe*.62});
      hero('wand',2.06,.12+swipe*.3,1.3,2.85,{face:mood(1),action:castStrength,rz:.12+swipe*.13});
      if(hit>.05){
        const core=[0,3.16,-2.7],spellStart=[1.20,2.88,1.27];
        s.line(spellStart,core,.07+hit*.095,{color:'#68e8d2',emissive:1});
        s.line([spellStart[0],spellStart[1]+.035,spellStart[2]+.07],[0,3.195,-2.64],.035+hit*.034,{color:'#fff6c5',emissive:1});
        s.ring(...core,.15+hit*.74,.037,{color:'#ffdb78',emissive:1},'xy',24);
        const slash=[-.9+swipe*.2,2.15,-2.28];s.line(slash,[.89,3.98,-2.7],.05+hit*.035,{color:'#ffc061',emissive:1});
        for(let i=0;i<8;i++){const a=i*TAU/8,o=hit*(.40+i%3*.19);s.ball(Math.cos(a)*o,3.16+Math.sin(a)*o,-2.40+o*.2,.047,.070,.047,{color:i%2?'#fff0ac':'#76ebd7',emissive:1},0);}
      }
    }else if(['lens','frost','feather','wick'].includes(mode)){
      s.begin('transparent',{eye:[.12,.23,2.9],target:[0,0,0],fov:34},t);
      const d=s.ink, brass='#d5a553',bronze='#725035',rim='#ffe5a0',mint='#8ee1cf';
      if(mode==='lens'){
        d.tube([-.47,-.59,.02],[-.16,-.15,.02],.104,.076,bronze,12);
        d.tube([-.5,-.62,.02],[-.44,-.54,.02],.113,.11,brass,12);
        d.ball(.12,.20,.005,.37,.37,.066,'#509f9e',2);
        d.ring(.12,.20,.052,.384,.049,brass,'xy',36);
        d.ring(.12,.20,.093,.352,.014,rim,'xy',36);
        d.line([[-.12,.26,.094],[-.055,.38,.095],[.061,.44,.095]],.022,'#e2fff0',8);
      }else if(mode==='frost'){
        for(const sign of [-1,1]){
          const y=sign*.49;d.tube([0,y-.054,0],[0,y+.054,0],.37,.37,brass,16);
          d.ring(0,y+.04,0,.35,.025,rim);
          d.tube([0,.033*sign,0],[0,.42*sign,0],.044,.283,'#6ba8ad',12);
          d.tube([0,.05*sign,.04],[0,.32*sign,.042],.023,.195,sign>0?'#e8cf86':'#aaedde',12);
        }
        for(let j=0;j<3;j++){const a=j*TAU/3;d.tube([Math.cos(a)*.32,-.48,Math.sin(a)*.32],[Math.cos(a)*.32,.48,Math.sin(a)*.32],.024,.024,bronze,8);}
      }else if(mode==='wick'){
        const stem='#40615d',wax='#d9e2c6';
        d.tube([0,-.57,0],[0,-.49,0],.29,.35,bronze,14);
        d.tube([0,-.49,0],[0,-.30,0],.33,.21,brass,14);
        d.tube([0,-.30,0],[0,.015,0],.19,.166,wax,12);
        d.ring(0,-.29,0,.196,.021,rim);
        for(const [x,y] of [[-.115,-.17],[.02,-.09],[.117,-.13]])
          d.tube([x,.008,.13],[x,y,.155],.035,.016,'#eff2d6',8);
        d.tube([0,0,0],[.041,.15,0],.038,.024,stem,8);
        // Offset ridges give the cold flame a leaning, chipped silhouette.
        const tip=[.16,.66,-.01],root=[.01,.078,0],low=[[-.17,.26,.02],[-.017,.21,.13],[.16,.27,0],[.003,.24,-.12]];
        for(let i=0;i<4;i++){
          const next=(i+1)%4;
          d.mesh([root,low[next],low[i]],[[0,1,2]],['#459391','#74cfb9','#508891','#396a79'][i]);
          d.mesh([low[i],low[next],tip],[[0,1,2]],['#87f2dc','#d3ffef','#65c7c9','#6e9baf'][i]);
        }
      }else{
        const stem=[[-.36,-.62,0],[-.14,-.24,0],[.11,.15,0],[.28,.46,0],[.34,.64,0]];
        for(let j=0;j<10;j++){
          const v=j/10,x=-.18+.46*v,y=-.28+.83*v,w=.24*Math.sin((.12+v*.84)*Math.PI);
          for(const side of [-1,1]){
            const color=side<0?(j%2?'#86cab7':'#528e88'):(j%2?'#d5e8d0':'#a4cbb8');
            d.mesh([[x,y,.018],[x+side*w,y+.15,.013],[x+side*w*.86+.029,y+.245,0],[x+.046,y+.085,.018]],[[0,1,2],[0,2,3]],color,true);
          }
        }
        d.line(stem,.024,brass,8);
      }
    }else if(mode.startsWith('token-')){
      const [,kind,state]=mode.split('-');
      const show=()=>hero(kind,0,0,0,2,{face:state==='ready'?'win':'idle',rz:kind==='sword'?-.17:.09,billboard:false,shadow:false});
      s.begin('transparent',{eye:[0,1,3.5],target:[0,1,0],fov:40},t);show();
      const points=s.ink.decals.find(v=>v.length),lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity];
      for(let k=0;k<(points?.length||0);k+=5)for(let j=0;j<3;j++){lo[j]=Math.min(lo[j],points[k+j]);hi[j]=Math.max(hi[j],points[k+j]);}
      const focus=points?lo.map((n,j)=>(n+hi[j])*.5):[0,1.25,0];
      s.begin('transparent',{eye:[focus[0],focus[1]+.04,focus[2]+1.6],target:focus,fov:kind==='sword'?32:33},t);show();
    }else if(mode==='gate'){
      s.begin('throne',{eye:[1.38,2.21,6.87],target:[0,1.68,-1.1],fov:39},t);
      obj('doors',0,1.98,-1.8,5.55,{open:0});
    }else{
      s.begin('transparent',{eye:[.51,.28,2.24],target:[0,0,0],fov:35},t);
      if(mode==='sword'||mode==='wand')hero(mode,0,-.6,0,1.20,{shadow:false,time:.25});
      else obj(mode,0,0,0,1.43,{ry:.12,rz:0});
    }
    s.end();const c=canvas.getContext('2d');c.clearRect(0,0,width,height);c.drawImage(s.canvas,0,0,width,height);
  }
  const icons=new Map();
  function icon(id){
    if(icons.has(id))return icons.get(id);
    const weapon=id==='sword'||id==='wand';
    const out=document.createElement('canvas');out.width=out.height=weapon?256:128;render(out,id,.42);
    const url=out.toDataURL('image/png'),skin=window.HellArt.get('expressions');
    if((!weapon&&!id.startsWith('token-'))||(skin.complete&&skin.naturalWidth))icons.set(id,url);
    return url;
  }
  function fitted(el,max=950){
    const w=el.clientWidth,h=el.clientHeight;if(!w||!h)return false;
    const k=Math.min(window.devicePixelRatio||1,1.4,max/Math.max(w,h));
    const a=Math.max(64,Math.round(w*k)),b=Math.max(48,Math.round(h*k));
    if(el.width!==a)el.width=a;if(el.height!==b)el.height=b;return true;
  }
  engine.poster=render;engine.icon=icon;engine.fit=fitted;
})();
