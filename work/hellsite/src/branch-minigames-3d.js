(() => {
  'use strict';

  const TAU=2*Math.PI;
  const c={ink:'#181e2b',slate:'#424c60',bevel:'#687785',iron:'#374357',silver:'#9caec2',brass:'#b79070',
    gold:'#ffd28e',amber:'#ffb04a',mint:'#85f4d6',rose:'#ff9c8d',ice:'#bff4ff',lilac:'#c698ec',lava:'#ff6a2a',
    obsidian:'#2a2338',cream:'#fff2db',oak:'#745141'};
  const roles=[c.gold,c.mint];
  const clamp=(n,lo=0,hi=1)=>Math.max(lo,Math.min(hi,n));
  const unit=n=>clamp(Number(n)||0);
  const glow=(color,emissive=.8)=>({color,emissive});
  const smooth=t=>{const k=unit(t);return k*k*(3-2*k);};
  const breathe=phase=>{
    const k=phase-Math.floor(phase);
    return 2*(smooth(k/.39)-smooth((k-.43)/.57))-1;
  };
  function contact(d,x,z,r,h=.036){
    d.group({x,y:h,z,sx:r,sz:r*.78},()=>{
      d.tube([0,-.008,0],[0,0,0],1,1,'#29253a',16);
      d.tube([0,0,0],[0,.006,0],.71,.61,'#1d1a2c',16);
    });
  }
  // Logical 960×540 playfield pixels onto the floor plane, one world unit per 50 px.
  const W=([x,y],h=0)=>[(x-480)/50,h,(y-315)/50];
  const lerp=(a,b,t)=>a+(b-a)*t;
  const reduced=()=>(window.HellDisplay?.lowMotion??window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)??false;
  const settings={
    magnetCrane:{theme:'vault',room:'forge',accent:c.gold},
    ghostDrum:{theme:'crypt',room:'witch',accent:c.lilac},
    duckParade:{theme:'hall',room:'prison',accent:c.mint},
    cakeFlight:{theme:'forge',room:'forge',accent:c.amber},
    barrelBlast:{theme:'vault',room:'forge',accent:c.gold},
    lanternLabyrinth:{theme:'crypt',room:'prison',accent:c.gold},
    shieldVolley:{theme:'rift',room:'prison',accent:c.mint},
    ghostTether:{theme:'crypt',room:'witch',accent:c.lilac},
    steamSluice:{theme:'forge',room:'forge',accent:c.ice},
    sledGale:{theme:'hall',room:'mine',accent:c.ice},
  };
  const formOf=form=>typeof form==='string'?{id:form}:form;

  function chevrons(d,path,color,time,h=.12,scale=1){
    const gap=.52*scale, s=1.35*scale;
    let step=.18*scale+(time*1.1*scale)%gap;
    for(let k=1;k<path.length;k++){
      const [x,,z]=path[k-1], dx=path[k][0]-x, dz=path[k][2]-z, length=Math.hypot(dx,dz);
      if(length<1e-6)continue;
      const ux=dx/length, uz=dz/length;
      while(step<length-(k===path.length-1?.15*scale:0)){
        const px=x+ux*step, pz=z+uz*step;
        d.line([[px-.12*s*ux-.11*s*uz,h,pz-.12*s*uz+.11*s*ux],[px+.12*s*ux,h,pz+.12*s*uz],
          [px-.12*s*ux+.11*s*uz,h,pz-.12*s*uz-.11*s*ux]],.03*scale,glow(color,.92),4);
        step+=gap;
      }
      step-=length;
    }
  }
  const guide=(d,pathPx,color,time,h=.12)=>chevrons(d,pathPx.map(p=>W(p)),color,time,h);
  const floorRing=(d,p,r,w,color,h=.1)=>{const [x,,z]=W(p);d.ring(x,h,z,r,w,glow(color),'xz',24);};
  function disc(d,p,r,color,h=.06){
    const [x,,z]=W(p);
    d.tube([x,0,z],[x,h,z],r,r,color,18);
  }
  function arc(d,center,r,from,to,w,color,plane='xz'){
    const [x,y,z]=center, n=Math.max(2,Math.ceil(Math.abs(to-from)/(TAU/28)));
    const points=Array.from({length:n+1},(_,i)=>{
      const a=from+(to-from)*i/n;
      return plane==='xy'?[x+Math.cos(a)*r,y+Math.sin(a)*r,z]:[x+Math.cos(a)*r,y,z+Math.sin(a)*r];
    });
    d.line(points,w,color,4);
  }
  function spark(d,p,r,color){d.ball(p[0],p[1],p[2],r,r,r,glow(color,1),0);}
  const octa=[[0,1,2],[0,2,3],[0,3,4],[0,4,1],[5,2,1],[5,3,2],[5,4,3],[5,1,4]];
  function gem(d,[x,y,z],r,tint){
    d.mesh([[x,y+r*1.7,z],[x+r,y,z],[x,y,z+r],[x-r,y,z],[x,y,z-r],[x,y-r*1.7,z]],octa,tint);
  }
  function shards(d,p,f,color,n=6,reach=.9,r=.06){
    for(let k=0;k<n;k++){
      const a=k*TAU/n+.4, s=.15+f*reach;
      spark(d,[p[0]+Math.cos(a)*s,p[1]+Math.sin(a)*s*.7+.2*f,p[2]+.2],r*(1-f)+.01,color);
    }
  }
  // Static floor labels give way once their player is standing on the spot, so they never cover the hero.
  const burst=(d,p,pulse,opts)=>window.HellToolEffects3D?.impactBurst?.(d,p,pulse,opts);

  // The backdrop stays behind the playable plane. Each alcove lights up with a saved soul.
  const booths={
    magnetCrane:['#3c304e','#d75c58','#ffd699','#ff9063'],
    ghostDrum:['#322348','#7b4989','#c99def','#ffbc86'],
    duckParade:['#1b435d','#2c8c9d','#a7efd8','#86e6ff'],
    cakeFlight:['#64354a','#d95363','#ffdda7','#ffc46d'],
    barrelBlast:['#4c3441','#794439','#da9959','#ffab57'],
    lanternLabyrinth:['#201b35','#53467c','#9b79c4','#ffca73'],
    ghostTether:['#332041','#64345e','#aa7eb4','#d39ffd'],
    steamSluice:['#44303b','#864638','#b78966','#ffae6a'],
    shieldVolley:['#243e4c','#366088','#75a6c6','#91ffeb'],
    sledGale:['#2e4665','#54769f','#91e3f7','#ccf6ff']
  };
  const stamp=(ink,key,build)=>ink.stamp?ink.stamp('stage/'+key,build):build(ink);
  // Front-row familiars always stay outside the playfield. Each wears a souvenir
  // from this room, follows the action, then turns to applaud in a little wave.
  function fanModel(d,id,seat){
    const [base,trim,light]=booths[id],bird=id==='sledGale'||id==='duckParade'||id==='magnetCrane';
    const pale=seat?'#a7dcd8':'#e2b278',deep=seat?'#33728a':'#96535c';
    const outfit=id==='sledGale'?'#40516b':id==='duckParade'?'#d59a48':id==='magnetCrane'?'#86a8bb':trim;
    const face=bird?'#e9e3cf':id==='ghostTether'||id==='ghostDrum'?'#c1a6d8':pale;
    d.tube([0,-.04,0],[0,.28,0],.23,.28,deep,8);
    d.ball(0,.46,0,.364,.342,.34,outfit,0);
    d.ball(0,.438,.187,.313,.279,.21,face,0);
    d.tube([0,.15,0],[0,.217,0],.31,.316,pale,9);
    for(const side of [-1,1]){
      const k=side*.119;
      d.ball(k,.47,.383,.037,.059,.029,c.ink,0);
      d.ball(k-.012,.501,.403,.016,.017,.013,c.cream,0);
      d.ball(k*1.59,.40,.351,.055,.021,.017,'#df8077',0);
      if(!bird&&id!=='cakeFlight'){
        d.tube([side*.245,.643,0],[side*.316,.861,.047],.091,.009,light,6);
      }
    }
    if(bird)d.ball(0,.374,.391,.099,.055,.092,'#df7b36',0);
    else d.line([[-.053,.404,.39],[0,.367,.398],[.053,.404,.39]],.013,c.ink,4);
    switch(id){
      case 'magnetCrane':
        d.ring(0,.826,0,.105,.033,c.brass,'xy',9);
        d.box(0,.734,0,.204,.08,.192,'#4d5569');break;
      case 'barrelBlast':
        d.tube([0,.72,0],[0,.85,0],.192,.124,c.iron,8);
        d.line([[0,.79,0],[.02,.94,0],[.153,.983,0]],.035,c.oak,5);
        d.ball(.153,.983,0,.049,.048,.048,glow('#ff8e46'),0);break;
      case 'ghostDrum':
        d.tube([0,.649,0],[0,.715,0],.314,.297,deep,10);
        d.box(0,.697,.304,.121,.115,.065,c.brass,0,0,.785);
        for(const k of [-1,1])d.ball(k*.327,.48,-.077,.088,.149,.147,base,0);
        break;
      case 'ghostTether':
        d.ring(0,.954,0,.219,.03,glow('#d3b4eb',.36),'xz',12);
        for(const k of [-1,1])d.ball(k*.268,.277,-.18,.165,.17,.124,'#9996d5',0);
        break;
      case 'lanternLabyrinth':
        for(const k of [-1,1]){
          d.tube([k*.047,.666,0],[k*.13,.92,0],.026,.019,c.ink,5);
          d.ball(k*.13,.92,0,.058,.058,.058,glow(c.gold,.59),0);
          d.ball(k*.255,.47,-.214,.22,.253,.1,'#8d6ba0',0);
        }
        break;
      case 'steamSluice':
        d.tube([0,.654,0],[0,.747,0],.356,.326,c.brass,9);
        d.tube([0,.70,0],[0,.82,0],.289,.215,c.iron,9);
        d.tube([0,.79,0],[0,.933,0],.103,.112,c.oak,8);break;
      case 'shieldVolley':
        d.tube([0,.585,0],[0,.838,0],.37,.201,c.iron,8);
        d.tube([0,.58,0],[0,.633,0],.372,.372,c.brass,8);
        d.line([[0,.806,.026],[0,.97,-.06],[.05,.918,-.22]],.087,deep,6);break;
      case 'sledGale':
        d.tube([0,.67,0],[0,.91,0],.306,.091,deep,10);
        d.tube([0,.633,0],[0,.73,0],.318,.314,pale,10);
        d.ball(0,.94,0,.096,.1,.095,'#f1e7d8',0);
        d.box(.145,.15,.239,.126,.27,.067,pale,0,0,.22);break;
      case 'duckParade':
        d.tube([0,.651,0],[0,.736,0],.443,.3,'#ae7456',10);
        d.tube([0,.71,0],[0,.88,0],.296,.206,'#d8a362',10);break;
      case 'cakeFlight':
        d.tube([0,.674,0],[0,.84,0],.268,.267,'#d2b7ac',9);
        for(let k=-1;k<=1;k++)d.ball(k*.148,.875-.055*Math.abs(k),0,.155,.159,.2,'#efe0d0',0);
        break;
    }
  }

  function frontRow(d,id,state,t,low){
    const [base,trim,light]=booths[id];
    stamp(d,id+'/rail',p=>{
      p.box(0,.04,4.99,14.21,.31,.95,base);
      p.box(0,.059,4.25,14.4,.105,.143,trim);
      p.box(0,.204,5.36,14.32,.38,.164,base);
      p.box(0,.413,5.36,14.4,.082,.24,trim);
      p.box(0,.47,5.36,14.36,.025,.18,light);
      for(let j=-7;j<=7;j++){
        const x=j*.957;
        p.box(x,.415,5.36,.14,.18,.26,c.brass);
        p.box(x,.512,5.36,.073,.065,.083,light,0,.78);
        p.box(x,.194,5.445,.114,.114,.07,trim,0,0,.785);
      }
      for(const side of [-1,1]){
        // A miniature pennant rack and two little footstools beneath the players.
        for(let k=0;k<2;k++){
          const x=side*(2.27+k*.915);
          p.tube([x,.09,4.843],[x,.282,4.843],.343,.334,trim,9);
          p.tube([x,.244,4.843],[x,.289,4.843],.348,.343,c.brass,9);
        }
        for(const x of [1.42,4.095,4.745,5.395]){
          const tx=x*side;
          p.box(tx,.14,5.455,.38,.356,.05,trim,0,0,.785);
          p.box(tx,.19,5.49,.094,.094,.04,light,0,0,.785);
        }
      }
    });
    const clock=low?0:t,focus=(state.actors?.[0]?.x??480)+(state.actors?.[1]?.x??480)-960;
    for(const side of [-1,1])for(let k=0;k<2;k++){
      const x=side*(2.27+k*.915),seat=Number(side>0);
      const delay=.074*(k+seat*2),age=state.scoredAt==null?9:t-state.scoredAt-delay;
      const u=low?0:unit(age/(.69+.065*k)),applause=smooth(u/.26)-smooth((u-.43)/.57);
      const beat=clock*(.46+.05*k+.034*seat)+x*.31,bob=low?0:breathe(beat);
      const hop=.24*(smooth((u-.08)/.28)-smooth((u-.36)/.34))+.048*(smooth((u-.7)/.13)-smooth((u-.83)/.17));
      const yaw=-side*(.59+.39*k-.38*applause)+unit(focus/440+.5)*.15-.075;
      const size=.85-.093*k;
      contact(d,x,4.843,.29-hop*.25,.295);
      d.group({x,y:.312+hop+.009*bob,z:4.841,sx:size,sy:size*(1+.026*bob),sz:size,
        rx:-.33-.07*applause,ry:yaw,rz:.059*bob+side*applause*.13},()=>{
        stamp(d,id+'/fan/'+seat,p=>fanModel(p,id,seat));
        for(const arm of [-1,1]){
          const radius=applause*.12;
          const wave=applause*(.27+.07*breathe(u*2+arm*.09));
          d.ball(arm*(.291+radius),.27+.026*bob+wave,.12,.086,.099,.096,seat?'#7fb9bd':'#d29e71',0);
        }
      });
      if(applause>.04){
        const tint=roles[seat];
        for(const a of [-1,1])d.box(x+a*(.23+.20*u),1.15+.46*u,4.83,.052,.187*applause,.047,glow(tint,.77),0,0,-a*.57);
      }
    }
  }

  function roomSign(d,id){
    const [base,trim,light,bulb]=booths[id],ink=glow(light,.5),lit=glow(bulb,.58);
    d.box(0,1.036,-3.326,3.29,.952,.224,trim);
    d.box(0,1.036,-3.19,3.166,.838,.094,base);
    d.group({y:1.036,z:-3.115},()=>{
      const mark=(pts,r=.042,col=ink)=>d.line(pts.map(([x,y])=>[x,y,0]),r,col,5);
      for(const side of [-1,1]){
        d.box(side*1.346,0,0,.128,.128,.085,lit,0,0,.785);
        for(const y of [-1,1])mark([[side*.708,.121*y],[side*.942,.121*y],[side*1.151,0]],.022,trim);
      }
      switch(id){
        default:settings[id].sign?.(d,ink,lit);break;
        case 'magnetCrane':
          mark([[-.258,-.254],[-.258,.124],[-.115,.221],[.115,.221],[.258,.124],[.258,-.254]],.094,glow('#df625a',.37));
          for(const s of [-1,1])d.box(s*.258,-.167,0,.204,.18,.195,ink);break;
        case 'ghostDrum':
          mark([[-.213,-.16],[-.213,.191],[.261,.285],[.261,-.096]],.042);
          for(const s of [-1,1])d.ball(s*.221-.057,-.154+s*.052,0,.139,.089,.051,lit,0);
          break;
        case 'lanternLabyrinth':
          for(const n of [-1,0,1]){
            const h=n?.16:.31,w=n?.136:.241,x=n*.46;
            mark([[x-w,0],[x,h],[x+w,0],[x,-h],[x-w,0]],.037,n?ink:lit);
          }
          d.box(0,0,0,.128,.128,.04,lit,0,0,.785);break;
        case 'ghostTether':
          for(const s of [-1,1])mark([[s*.133,.098],[s*.25,.206],[s*.463,.209],[s*.571,0],[s*.458,-.202],[s*.241,-.197],[s*.137,-.093]],.05);
          mark([[-.31,0],[.31,0]],.049,lit);break;
        case 'sledGale':
          for(let i=0;i<6;i++){
            const x=Math.sin(i*TAU/6),y=Math.cos(i*TAU/6);
            mark([[0,0],[x*.33,y*.33]],.029);
            mark([[x*.229-.099*y,y*.229+.099*x],[x*.168,y*.168],[x*.229+.099*y,y*.229-.099*x]],.023);
          }break;
        case 'shieldVolley':
          mark([[0,.302],[-.312,.197],[-.225,-.129],[0,-.312],[.225,-.129],[.312,.197],[0,.302]],.039);
          d.box(0,.041,.02,.196,.196,.065,lit,0,0,.785);break;
        case 'steamSluice':
          for(const s of [-1,0,1])mark([[s*.295-.034,-.265],[s*.295+.064,-.137],[s*.295-.06,.061],[s*.295+.026,.273]],.044,s?ink:lit);
          break;
        case 'cakeFlight':
          for(let n=-1;n<=1;n++)d.box(0,n*.142-.04,0,.754,.091,.13,n?lit:ink);
          d.box(0,.228,0,.185,.117,.18,c.cream,0,0,-.18);break;
        case 'barrelBlast':
          d.ball(-.045,-.063,0,.244,.247,.113,ink,0);
          mark([[-.021,.127],[.113,.239],[.221,.213]],.029);
          d.box(.304,.224,0,.112,.112,.117,lit,0,0,.785);break;
        case 'duckParade':
          for(const n of [-1,0,1]){
            const x=n*.381,y=n?.102:-.047;
            d.ball(x,y-.1,.01,.107,.095,.081,lit,0);
            d.tube([x,y-.073,.01],[x+.014,y+.147,.01],.109,.008,ink,6);
          }break;
      }
    });
  }

  // Carry a scored star from its contact point into the HUD. It is only
  // decorative. The rule already owns the point, including on the last tick.
  function flyStar(ctx,scene,state,k,bounds,age){
    if(!state.scorePoint||age<0||age>.59||!state.complete)return;
    const p=scene.project(W(state.scorePoint,1));
    if(!p.visible)return;
    const x=480+25*k*(state.complete-1-(state.needed-1)*.5),y=bounds.bottom-35*k;
    const u=smooth((age-.056)/.447),arc=Math.sin(u*Math.PI),scale=1-smooth((age-.49)/.1);
    const px=lerp(p.x,x,u)+arc*(p.x<480?62:-62),py=lerp(p.y,y,u)-arc*84;
    ctx.save();ctx.translate(px,py);ctx.rotate(TAU*u);ctx.lineJoin='round';
    ctx.shadowColor='#f9a347';ctx.shadowBlur=10;
    ctx.beginPath();
    for(let i=0;i<10;i++){
      const r=(i%2?.47:1)*(11+7*arc)*k*scale,a=i*Math.PI/5;
      if(i)ctx.lineTo(r*Math.sin(a),-r*Math.cos(a));else ctx.moveTo(0,-r);
    }
    ctx.closePath();ctx.fillStyle='#ffd35d';ctx.strokeStyle='#fff6cd';
    ctx.lineWidth=2*k;ctx.fill();ctx.stroke();ctx.restore();
  }

  function walls(d,id,state,t,low){
    const [base,trim,light,bulb]=booths[id], star=glow(bulb,.65),time=low?0:t;
    const festival=id==='magnetCrane'||id==='cakeFlight';
    stamp(d,id+'/facade',d=>{
      d.box(0,1.15,-3.69,14.76,2.3,.46,base);
      d.box(0,2.28,-3.62,15,.16,.6,trim);
      d.box(0,2.39,-3.6,15.15,.06,.66,light);
      d.box(0,.15,-3.36,14.8,.26,.18,trim);
      d.box(0,.29,-3.29,14.8,.042,.11,light);
      for(let j=0;j<9;j++){
        const x=(j-4)*1.57;
        d.box(x,.99,-3.43,1.46,1.27,.12,base);
        d.box(x,1.9,-3.385,1.46,.06,.11,trim);
        d.box(x,1.87,-3.29,.19,.19,.12,j%2===1?trim:star,0,0,.785);
      }
      if(festival){
        for(let i=-9;i<=9;i++){
          const x=i*.773,cloth=i%2?trim:light;
          d.box(x,2.16,-3.25,.78,.1,.73,cloth,-.39);
          d.tube([x,2.066,-2.97],[x,2.066,-2.91],.377,.367,cloth,10);
          d.box(x,2.21,-2.947,.75,.49,.08,cloth);
        }
      }
    });
    if(id==='duckParade'||id==='sledGale'){
      for(const x of [-5.8,-1.85,2.25,5.87]){
        const slide=breathe(time*.077+x*.13)*.24;
        for(const side of [-1,0,1]){
          d.ball(x+side*.53+slide,1.8+(side===0?.22:0),-3.2,.6,side?.32:.47,.26,side===0?'#b9def5':'#86badd',0);
        }
        for(const y of [-.55,.55])d.box(x+y+slide,1.18+.12*breathe(time*.47+x*.17+y*.19),-3.17,.075,.24,.06,light,0,0,-.31);
      }
    }else if(!festival){
      for(let j=-2;j<=2;j++){
        const x=2.92*j,h=1.69+.05*breathe(time*.28+j*.19);
        d.line([[x-1.45,2.26,-3.22],[x-.9,2,-3.22],[x,h,-3.22],[x+.9,2,-3.22],[x+1.45,2.26,-3.22]],.03,light,4);
        d.box(x,h-.22,-3.2,.25,.25,.25,star,0,time*.25,.785);
        d.box(x,h-.47,-3.2,.05,.18,.05,trim);
      }
    }
    for(const sign of [-1,1]){
      const x=sign*6.68;
      d.box(x,1.08,-3.28,.26,2.13,.21,trim);
      d.box(x,1.1,-3.14,.077,2,.1,light);
      d.ball(x,2.53,-3.27,.18,.23,.19,star,0);
      if(id==='magnetCrane'||id==='barrelBlast'||id==='steamSluice'){
        for(const side of [-1,1]){
          const cx=sign*(side<0?5.46:4.58),cy=side<0?1.05:.72,r=side<0?.54:.31;
          d.group({x:cx,y:cy,z:-3.22,rz:side*time*.41},()=>{
            d.ring(0,0,0,r*.74,.13,side<0?trim:c.brass,'xy',12);
            for(let k=0;k<8;k++){
              const a=k*TAU/8;
              d.box(Math.cos(a)*r*.93,Math.sin(a)*r*.93,0,r*.41,r*.28,.1,side<0?trim:c.brass,0,0,a);
            }
            d.box(0,0,0,r*.32,r*.32,.14,star,0,0,.78);
          });
        }
      }else if(id==='cakeFlight'){
        d.box(x*.77,.62,-3.21,2.55,.18,.66,c.oak);
        ['#ff7074','#ffac4b','#87557e'].forEach((col,i)=>{
          const x=sign*(4.36+i*.78),h=i%2===0?1.15:1.37;
          d.tube([x,.71,-3.2],[x,h,-3.2],.264,.272,col,8);
          d.tube([x,h,-3.2],[x,h+.13,-3.2],.3,.3,c.cream,8);
          d.box(x,.93,-2.934,.27,.145,.055,c.cream);
        });
      }else if(id==='ghostDrum'||id==='ghostTether'){
        for(let k=0;k<3;k++)d.ball(sign*(6.44-.31*k),1.23+k*.26,-3.22,.31,.99,.25,k%2?'#8e3e69':'#733163',1);
        d.box(sign*6.09,.99,-2.97,1.02,.1,.2,light);
      }
      d.box(sign*7.35,.24,0,.42,.34,6.9,base);
      d.box(sign*7.35,.44,0,.54,.08,7,trim);
      d.box(sign*7.26,.49,0,.055,.02,6.93,light);
      for(let m=-3;m<=3;m++)d.box(sign*7.48,.49,m,.12,.065,.21,glow(bulb,.35+.24*Math.cos(m+time*2)));
    }
    d.box(0,.08,3.39,15.1,.27,.29,base);
    d.box(0,.2,3.43,15.1,.056,.23,trim);
    for(let j=-3;j<=3;j++)d.box(j*2.27,.18,3.47,.13,.1,.17,light,0,.785);
    frontRow(d,id,state,t,low);
    stamp(d,id+'/sign',p=>roomSign(p,id));
  }

  function teamLine(id,s){
    if(s.flash>0)return s.onBeat?'딱 맞았어!':s.landed&&s.tries===0?'한 번에 쏙!':s.complete<s.needed?'좋아!':'성공!';
    switch(id){
      case 'magnetCrane':return s.drop!==null?'둥지 유지':s.carry?(s.accept?'지금 놓기!':'별로 운반'):'병아리 구출';
      case 'ghostDrum':return s.beatPhase==='fly'?'초록 원에 쿵!':s.power>=.68?'지금 놓기!':'금빛까지 당기기';
      case 'duckParade':return !s.dry?'우산 안으로':Math.abs(s.goal-s.actors[0].x)<=58?'오리 부르기':'나란히 걷기';
      case 'cakeFlight':return s.fly?s.openTime<.16?'우산 펴기':'별 접시에 착지':'금빛에 뒤집기';
      case 'barrelBlast':return s.barrel.lit?'빛나는 문 조준':'나무통 점화';
      case 'lanternLabyrinth':return s.cores.some(c=>c.lit&&c.cutAt==null)?'금빛에 베기!':'보석 비추기';
      case 'shieldVolley':return s.shield.turn?'방패 돌리기':s.shield.perfect?'반사 찬스!':s.shield.hidden?(s.turrets[s.active]?.phase==='fire'?'지금 쏴!':'눈 뜨면 발사'):'방패 뒤로';
      case 'ghostTether':return '꿰고 번개!';
      case 'steamSluice':return s.bolts.some(b=>!b.cut&&b.coolUntil>s.elapsed)?'파란 빗장 베기':'같은 줄로';
      case 'sledGale':return '고리 통과';
      default:return settings[id]?.line?.(s)??'';
    }
  }

  // Once a form rolls or leaps, a nominal standing height no longer protects its face.
  // Sample the actual transformed vertices before the stream is cleared.
  function inkBounds(scene,first){
    const v=scene.ink.data;
    if(!v||first>=v.length)return null;
    let l=Infinity,r=-Infinity,t=Infinity,b=-Infinity;
    const [ex,ey,ez]=scene.eye,f=scene.f,x=scene.r,y=scene.up,m=scene.viewHeight*.5*scene.lens;
    for(let j=first;j<v.length;j+=12){
      const a=v[j]-ex,h=v[j+1]-ey,z=v[j+2]-ez;
      const k=m/Math.max(.1,a*f[0]+h*f[1]+z*f[2]);
      const u=(a*x[0]+h*x[1]+z*x[2])*k,w=-(a*y[0]+h*y[1]+z*y[2])*k;
      l=Math.min(l,u);r=Math.max(r,u);t=Math.min(t,w);b=Math.max(b,w);
    }
    const cx=scene.viewWidth*.5,cy=scene.viewHeight*.5;
    return {left:l+cx-2,right:r+cx+2,top:t+cy-2,bottom:b+cy+2};
  }
  function heroes(scene,data,poses,measure=false){
    const {upgrade,transform}=data, effect=transform&&window.HellDemoTransform3D;
    poses.forEach((pose,i)=>{
      const first=measure?scene.ink.data?.length:0;
      if(upgrade)window.HellDemoUpgrade3D?.drawHero(scene,upgrade,pose);
      else if(!effect||effect.showPlayer(transform,i))window.HellDemoModels3D.hero(scene,data.forms[i],pose);
      if(measure&&first!=null)pose.bounds=inkBounds(scene,first);
    });
    if(effect)effect.draw(scene,transform,{actors:poses,anchors:{},witch:{x:0,y:1.23,z:-2.62,size:2.55}});
  }

  function poseFor(data,i,extra={}){
    const a=data.state.actors[i], [x,,z]=W([a.x,a.y]);
    const size=window.HellDemoModels3D.chamberSize?.(data.forms[i],1.9)??1.9;
    return {...a,player:i,x,y:.06,z,size,time:data.state.elapsed,ry:i?-.18:.18,...extra};
  }

  const noticeLife=1.15;
  function branchMood({state:s,branchId,tools},i){
    const t=s.elapsed, recent=(at,life)=>at!=null&&t-at<life;
    const own=s.feedback[i],peer=s.feedback[1-i];
    const event=peer&&(!own||peer.at>own.at)?peer:own;
    switch(branchId){
      case 'barrelBlast':
        if(!s.barrel.lit&&(recent(s.guard?.hitAt,.4)||recent(s.barrel.bonkAt,.4)||recent(s.barrel.snuffAt,.4)))
          return i?'shock':'hurt';
        if(s.barrel.lit&&recent(s.ignitedAt,.45))return i?'win':'shock';
        break;
      case 'lanternLabyrinth':{
        const slash=s.slashes.at(-1);
        if(slash)return slash.hit?'win':i?'shock':'lose';
        break;
      }
      case 'shieldVolley':
        if(t<s.stun[i])return recent(s.hits[i],.6)?'hurt':'lose';
        if(s.bolt?.hit&&recent(s.bolt.at,.3))return s.bolt.perfect?'cheer':'win';
        break;
      case 'ghostTether':
        if(s.ghosts.some(o=>o.cursed&&o.snared)||recent(s.line.snapAt,.45))return 'shock';
        break;
      case 'steamSluice':
        if(s.bolts.some(b=>recent(b.cutAt,.4)))return 'win';
        if(s.bolts.some(b=>recent(b.hotAt,.4)))return i?'shock':'hurt';
        break;
      case 'sledGale':
        if(t<s.sled.dazedUntil)return 'hurt';
        break;
      case 'magnetCrane':
        if(s.drop!=null)return s.accept?'action':'shock';
        if(s.carry)return 'action';
        break;
      case 'ghostDrum':
        if(s.wrong>0)return i?'lose':'shock';
        break;
      case 'duckParade':
        if(s.slip>0)return i?'shock':'hurt';
        if(s.soaked>0)return 'shock';
        break;
      case 'cakeFlight':
        if(s.lift>0)return i?'shock':'action';
        if(s.fly)return s.glide?'action':'shock';
        break;
    }
    if(event&&recent(event.at,.55)){
      if(event.good)return 'win';
      return event===own?'lose':'shock';
    }
    if(tools?.[i]?.engaged||tools?.[i]?.fired>0||s.beatPhase==='fly'||s.line?.taut)return 'action';
    if(s.shield&&!s.shield.hidden&&s.turrets[s.active]?.phase==='warn')return 'shock';
  }

  function notices(state,add,low){
    for(const event of state.feedback){
      const age=event?state.elapsed-event.at:noticeLife;
      if(age>=noticeLife)continue;
      const pop=low?1:1+.3*(1-smooth(age/.16));
      add(event.label,W(event.point,1.3+(low?.4:1.2)*smooth(age/noticeLife)),event.good?c.gold:'#ffafa5',16*pop,
        {pop:true,alpha:1-smooth((age-.55)/(noticeLife-.55))});
    }
  }

  // ───────────── 화약통 볼링 ─────────────
  function barrelScene(scene,data,live,add){
    const d=scene.ink, {state}=data, t=state.elapsed, low=reduced(), {barrel,guard}=state;
    const target=state.gates[state.target];
    for(const gate of state.gates){
      const [x,,z]=W([gate.x,gate.y]), active=gate===target&&!gate.broken;
      d.box(x-1.02,1.05,z-.32,.34,2.1,.52,c.slate);d.box(x+1.02,1.05,z-.32,.34,2.1,.52,c.slate);
      d.box(x,2.16,z-.32,2.4,.3,.56,c.bevel);
      if(!gate.broken){
        d.box(x,1.0,z-.24,1.66,1.9,.18,active?glow('#d9a650',.42):'#6b5a45');
        for(const y of [.45,1.0,1.55])d.box(x,y,z-.13,1.7,.09,.08,c.brass);
        d.ring(x,1.05,z-.12,.32,.05,active?glow(c.gold,.95):c.brass,'xy',18);
        d.box(x,1.05,z-.1,.12,.24,.05,c.ink);
        if(active&&live){
          const pulse=low?1:.75+.25*breathe(t*.79);
          d.ring(x,1.05,z-.06,.62*pulse,.035,glow(c.gold),'xy',24);
          floorRing(d,[gate.x,gate.y+22],1.1,.04,c.gold,.08);
        }
      }else{
        const age=t-gate.brokenAt;
        for(let k=0;k<6;k++){
          const a=k*1.7, r=.4+(k%3)*.25;
          d.box(x+Math.cos(a)*r,.12,z+.25+Math.sin(a)*.3,.32,.18,.22,'#5b4a3a',0,a,0);
        }
        d.ring(x,1.0,z-.2,.86,.04,glow(c.amber,.6),'xy',20);
        if(age<1.4){
          burst(d,[x,1.0,z],1-age/1.4,{tint:c.gold,accent:c.amber,heavy:true,low,scale:1.8,plane:'xy'});
          window.HellRunawayCart3D?.shockRing(scene,[x,.14,z+.4],age/1.1,low,1.5,c.amber);
          shards(d,[x,1.0,z],age/1.4,c.gold,10,2.2,.11);
        }
      }
    }
    if(guard){
      const [gx,,gz]=W([guard.x,guard.y]), w=guard.half*2/50, hit=guard.hitAt!=null?t-guard.hitAt:9;
      const [x0]=W([guard.x0,0]), [x1]=W([guard.x1,0]);
      d.line([[x0,.05,gz],[x1,.05,gz]],.03,glow(c.rose,.45),4);
      d.box(gx,.6,gz,w,1.2,.3,hit<.25?glow(c.cream,.8):c.silver);
      d.box(gx,1.24,gz,w+.1,.1,.38,glow(c.rose,.8));
      for(const k of [-.32,0,.32])d.box(gx+k*w,.6,gz+.17,.07,1.0,.04,glow(c.rose,.8));
      if(live)add('철벽',[gx,1.75,gz],c.rose,12);
    }
    const a=state.actors[0], [bx,,bz]=W([a.x,a.y]);
    if(barrel.lit){
      // A lit barrel carries a flame on top until it hits something.
      const tip=[bx,2.15,bz], flick=low?1:.86+.14*breathe(t*2.44);
      spark(d,tip,.13*flick,c.cream);
      for(let k=0;k<(low?3:7);k++){
        const age=low?.4:(t*2.4+k/7)%1, ang=k*2.4+t*3;
        spark(d,[tip[0]+Math.cos(ang)*.25*age,tip[1]+age*.5,tip[2]+Math.sin(ang)*.25*age],.06*(1-age)+.02,k%2?'#8fd8ff':c.amber);
      }
      d.ring(bx,.12,bz,.5,.05,glow(c.amber,.95),'xz',20);
    }else if(live&&!barrel.rolling)add('불 필요',[bx,2.3,bz],c.rose,12);
    const snuffed=barrel.snuffAt!=null?t-barrel.snuffAt:9;
    if(snuffed<.7)window.HellRunawayCart3D?.steamBurst(scene,[bx,1.3,bz],snuffed/.7,low,.6);
    if(!barrel.rolling&&live&&barrel.lit){
      // Aim line from the barrel to the north wall: gold when it lands on the glowing door.
      const [ux,uy]=barrel.aim, reach=Math.max(0,(a.y-(state.gates[0].y+20))/Math.max(.2,-uy));
      const end=uy<-.2?[a.x+ux*reach,a.y+uy*reach]:[a.x+ux*220,a.y+uy*220];
      const onDoor=uy<-.2&&Math.abs(end[0]-target.x)<=62;
      guide(d,[[a.x,a.y],end],onDoor?c.gold:c.rose,low?0:t,.1);
      if(barrel.charge>0){
        const len=.9+1.4*barrel.charge;
        d.line([[bx+ux*.5,.2,bz+uy*.5],[bx+ux*(.5+len),.2,bz+uy*(.5+len)]],.08,glow(c.amber,.9),5);
        d.ring(bx,.1,bz,.6+.5*barrel.charge,.05,glow(barrel.charge>=1?c.cream:c.gold,.85),'xz',24);
        arc(d,[bx,1.85,bz],.34,-Math.PI/2,-Math.PI/2+TAU*barrel.charge,.05,glow(c.amber),'xy');
      }
    }
    if(barrel.rolling&&!low)for(let k=1;k<5;k++){
      const s=Math.hypot(barrel.vx,barrel.vy)||1, back=[a.x-barrel.vx/s*k*18,a.y-barrel.vy/s*k*18];
      floorRing(d,back,.2-.03*k,.03,barrel.lit?c.amber:c.cream,.1);
    }
    const ignite=state.ignitedAt!=null?t-state.ignitedAt:9;
    if(ignite<.45){
      const w=state.actors[1], [wx,,wz]=W([w.x,w.y]);
      d.line([[wx,1.3,wz],[(wx+bx)/2,1.7,(wz+bz)/2],[bx,1.2,bz]],.04,glow('#8fd8ff'),5);
      burst(d,[bx,1.2,bz],1-ignite/.45,{tint:c.amber,accent:'#8fd8ff',low,scale:.8});
    }
    if(barrel.bonkAt!=null&&t-barrel.bonkAt<.7)
      window.HellRunawayCart3D?.shockRing(scene,W([target.x,target.y+30],.15),(t-barrel.bonkAt)/.7,low,.7,c.rose);
    if(live&&!barrel.rolling&&!barrel.lit){
      const w=state.actors[1], reach=state.igniteReach;
      d.ring(bx,.08,bz,reach/50,.03,glow('#8fd8ff',.45),'xz',28);
      if(Math.hypot(w.x-a.x,w.y-a.y)>reach)guide(d,[[w.x,w.y],[a.x+(w.x<a.x?-50:50),a.y]],c.mint,low?0:t);
    }
    const pose=poseFor(data,0,{motion:barrel.rolling?'roll':a.motion,action:barrel.rolling?1:a.action});
    if(!low&&barrel.lit&&!barrel.rolling&&barrel.charge>0){
      pose.x+=(Math.sin(t*53)*.026+Math.sin(t*71)*.014)*barrel.charge;pose.z+=Math.cos(t*61)*.018*barrel.charge;
    }
    return [pose,poseFor(data,1)];
  }

  // ───────────── 반짝 보석 베기 ─────────────
  function lanternScene(scene,data,live,add){
    const d=scene.ink, {state}=data, t=state.elapsed, low=reduced(), beam=state.beam;
    for(let i=-6;i<=6;i++)for(let j=-3;j<=2;j++){
      const tone=(i*7+j*3+70)%3;
      d.box(i*1.08,.02,j*1.08+.3,1.02,.03,1.02,['#2c2a3c','#343046','#28253a'][tone]);
    }
    const [mx0,mx1,mz0,mz1]=[-6.5*1.08,6.5*1.08,-3.5*1.08+.3,2.5*1.08+.3];
    for(let i=-6;i<=7;i++)d.box((i-.5)*1.08,.037,(mz0+mz1)/2,.04,.012,mz1-mz0,'#4c4662');
    for(let j=-3;j<=3;j++)d.box(0,.037,(j-.5)*1.08+.3,mx1-mx0,.012,.04,'#4c4662');
    if(beam.on){
      const [fx,,fz]=W(beam.from), len=beam.length/50, half=beam.half;
      const tip=[fx+beam.dir[0]*len,.15,fz+beam.dir[1]*len];
      window.HellToolEffects3D?.lanternCone?.(d,[fx,1.15,fz],tip,{time:t,low,strength:1,width:Math.tan(half)*len*.82});
      const base=Math.atan2(beam.dir[1],beam.dir[0]);
      for(const side of [-1,1]){
        const a=base+side*half;
        d.line([[fx,.05,fz],[fx+Math.cos(a)*len,.05,fz+Math.sin(a)*len]],.03,glow(c.gold,.7),4);
      }
      arc(d,[fx,.05,fz],len,base-half,base+half,.03,glow(c.gold,.7));
    }
    const [lx,,lz]=W(beam.from);
    if(beam.on)d.ring(lx,.05,lz,beam.aura/50,.025,glow('#ffd98a',.5),'xz',20);
    const s=state.actors[0];
    for(const core of state.cores){
      const [x,,z]=W([core.x,core.y]), gone=core.cutAt!=null?t-core.cutAt:-1, hover=low?0:breathe(t*.41+core.id*.29)*.07, y=1+hover;
      if(gone>=0){
        if(gone<.7){
          const f=gone/.7;
          burst(d,[x,1,z],1-f,{tint:c.gold,accent:c.cream,heavy:true,low,scale:1.4});
          shards(d,[x,1,z],f,c.gold,8,1.3,.08);
        }
        continue;
      }
      // Dark cores are a faint violet shimmer; a lit core freezes gold with a ring the sword can aim for.
      contact(d,x,z,.42-hover);
      gem(d,[x,y,z],.32,core.lit?glow(c.gold,.95):glow('#d891ff',.82));
      d.ring(x,.06,z,.55,.03,glow(core.lit?c.gold:'#4d3a6e',core.lit?.8:.3),'xz',18);
      if(!core.lit&&live){
        d.ring(x,y,z,.53+hover*.6,.026,glow('#c693ff'),'xy',16);
        // Movement chevrons are owned by the actual seat prompt. A lamp
        // already in range should hold, not chase the second unlit crystal.
      }
      if(core.lit){
        d.ring(x,y,z,.62+(low?0:.055*breathe(t*.89)),.035,glow(c.cream),'xz',20);
        if(live&&Math.hypot(s.x-core.x,s.y-core.y)<=72){
          const f=low?1:.5+.5*breathe(t*.89+.12);
          for(const sign of [-1,1]){
            const xx=x+sign*(.64+.085*f);
            d.line([[xx+sign*.155,y+.14,z],[xx,y,z],[xx+sign*.155,y-.14,z]],.038,glow(c.cream),4);
          }
        }
      }
      const miss=core.missAt!=null?t-core.missAt:9;
      if(miss<.4)burst(d,[x,y,z],1-miss/.4,{tint:'#b9bee7',accent:c.lilac,low,scale:.6});
    }
    for(const slash of state.slashes){
      const f=(t-slash.at)/.4;
      if(f<1&&!slash.hit)burst(d,W(slash.point,.8),1-f,{tint:'#b9bee7',accent:c.lilac,low,scale:.5});
    }
    return [poseFor(data,0),poseFor(data,1,{held:beam.on})];
  }

  function lanternLights(scene,data,poses,place=p=>p){
    const {state}=data, beam=state.beam, lights=[];
    const circle=(p,r)=>{
      const a=scene.project(place(p)), b=scene.project(place([p[0]+r,p[1],p[2]]));
      if(a.visible)lights.push({x:a.x,y:a.y,r:Math.max(14,Math.abs(b.x-a.x))});
    };
    const [fx,,fz]=W(beam.from);
    circle([fx,.6,fz],beam.on?beam.aura/50*1.05:.6);
    if(beam.on){
      const len=beam.length/50;
      for(let k=1;k<=6;k++){
        const s=k/6*len;
        circle([fx+beam.dir[0]*s,.4,fz+beam.dir[1]*s],Math.max(.5,Math.tan(beam.half)*s*.95));
      }
    }
    circle([poses[0].x,.9,poses[0].z],.75);
    for(const core of state.cores)if(core.cutAt==null){const [x,,z]=W([core.x,core.y]);circle([x,1,z],core.lit?1.42:.87);}
    return lights;
  }

  const dir2=([x,y])=>{const l=Math.hypot(x,y)||1;return [x/l,y/l];};
  const mix3=(a,b,k)=>[lerp(a[0],b[0],k),lerp(a[1],b[1],k),lerp(a[2],b[2],k)];
  // Flat floor fan from `apex` (world) along screen direction `dir`; returns its outline points.
  function fan(d,apex,dir,half,length,h,tint,steps=10){
    const [x,,z]=apex, base=Math.atan2(dir[1],dir[0]), points=[[x,h,z]], faces=[];
    for(let k=0;k<=steps;k++){const a=base-half+2*half*k/steps;points.push([x+Math.cos(a)*length,h,z+Math.sin(a)*length]);}
    for(let k=1;k<=steps;k++)faces.push([0,k,k+1],[0,k+1,k]);
    d.mesh(points,faces,tint);
    return points;
  }
  function dizzy(d,[x,,z],t,low){
    for(let k=0;k<3;k++){
      const a=k*TAU/3+(low?0:t*6);
      spark(d,[x+Math.cos(a)*.32,2.05,z+Math.sin(a)*.32],.07,k%2?c.gold:c.cream);
    }
  }
  function ghostBody(d,[x,y,z],s,tint,tail,eyes,cursed){
    d.ball(x,y,z,.34*s,.42*s,.3*s,tint,1);
    d.tube([x,y-.28*s,z],[x+.12,y-.72*s,z-.08],.28*s,.02,tail,8);
    for(const side of [-1,1]){
      d.ball(x+side*.11*s,y+.06*s,z+.27*s,.05,.07,.03,eyes,0);
      if(cursed)d.tube([x+side*.17*s,y+.3*s,z],[x+side*.3*s,y+.6*s,z],.07*s,.01,glow('#ff4d5e',.9),6);
    }
  }

  // ───────────── 방패 뒤에서 쏘기 ─────────────
  const turretEye=tur=>{const f=dir2([480-tur.x,330-tur.y]), [x,,z]=W([tur.x,tur.y]);return [x+f[0]*.58,1.3,z+f[1]*.58];};
  function volleyScene(scene,data,live,add){
    const d=scene.ink, {state}=data, t=state.elapsed, low=reduced(), sh=state.shield, [s,w]=state.actors;
    const active=state.turrets[state.active], f=dir2(s.facing), fx=window.HellRunawayCart3D;
    for(const tur of state.turrets){
      const [x,,z]=W([tur.x,tur.y]), face=dir2([480-tur.x,330-tur.y]), yaw=Math.atan2(face[0],face[1]);
      if(tur.downAt!=null){
        const age=t-tur.downAt;
        for(let k=0;k<7;k++){const a=k*1.9, r=.3+(k%3)*.25;d.box(x+Math.cos(a)*r,.14,z+Math.sin(a)*r,.34,.22,.28,'#5a5368',0,a,0);}
        if(age<1.3){
          burst(d,[x,1.2,z],1-age/1.3,{tint:c.gold,accent:c.rose,heavy:true,low,scale:1.8});
          fx?.shockRing(scene,[x,.14,z],age/1.1,low,1.4,c.amber);
        }
        continue;
      }
      const on=tur===active, phase=on?tur.phase:'shut', age=t-tur.phaseAt, eye=turretEye(tur);
      tower(d,x,z,eye);
      const open=phase==='fire'?1:phase==='warn'?.35+(low?0:.15*breathe(t*1.36)):0;
      if(open>0)d.ball(eye[0]+face[0]*.07,eye[1],eye[2]+face[1]*.07,.24,.24*open,.24,glow(phase==='fire'?'#ffdf7a':'#ff5a4a',.95),0);
      else d.box(eye[0]+face[0]*.08,eye[1],eye[2]+face[1]*.08,.52,.06,.12,c.bevel,0,yaw,0);
      for(let k=0;k<tur.maxHp;k++){
        const lit=k<tur.hp, side=(k-(tur.maxHp-1)/2)*.34;
        gem(d,[x-face[1]*side,2.55,z+face[0]*side],lit?.11:.06,lit?glow(c.rose,.95):glow('#4a4053',.3));
      }
      const hit=tur.hitAt!=null?t-tur.hitAt:9;
      if(hit<.35)burst(d,eye,1-hit/.35,{tint:c.gold,accent:c.cream,low,scale:.9});
      if(!on||!live)continue;
      if(phase==='warn'){
        const pulse=low?.25:.18+.12*breathe(t*1.36+.09);
        for(let j=-2;j<=2;j++){
          const end=[x+face[0]*Math.min(10,6.5+Math.abs(x)),.043,z+j*1.32];
          if(sh.covering){
            // The protected pocket follows the current guard. Clip warning
            // rays at the blocker before they run across an occupied pocket.
            const [sx,,sz]=W([s.x,s.y]),h=state.shelter;
            const [hx,,hz]=h?W([h.x,h.y]):[sx,0,sz];
            const rayAt=px=>z+(end[2]-z)*(px-x)/(end[0]-x);
            const through=sh.hidden||Math.abs(rayAt(sx)-sz)<.86||
              h?.ok&&Math.abs(rayAt(hx)-hz)<h.r/50+.16;
            if(through){
              const bx=sx-Math.sign(sx-x)*.49;
              end[2]=rayAt(bx);end[0]=bx;
              spark(d,[bx,.11,end[2]],.052,c.gold);
            }
          }
          d.line([[x,.043,z],end],.027,glow('#ff6865',pulse+.35),4);
        }
        add('곧 발사!',[x,3.1,z],c.rose,15);
      }else if(phase==='fire')add('눈 열림!',[x,3.1,z],c.gold,15);
      else if(age>state.timing.shut-.8)add('준비',[x,3.1,z],c.cream,13);
    }
    for(const v of state.volleys){
      const age=t-v.at;
      if(age>.34)continue;
      const k=age/.34, [tx,,tz]=W(v.from), start=[tx,1.2,tz], base=Math.atan2(330-v.from[1],480-v.from[0]);
      const toShield=Math.atan2(v.shield[1]-v.from[1],v.shield[0]-v.from[0]), [qx,,qz]=W(v.shield);
      for(let j=-4;j<=4;j++){
        const a=base+j*.27, stop=v.blocked&&Math.abs(Math.atan2(Math.sin(a-toShield),Math.cos(a-toShield)))<.3;
        const range=Math.min(13,(3.14-Math.sign(Math.sin(a))*tz)/Math.max(.001,Math.abs(Math.sin(a))));
        const end=stop?[qx-Math.cos(a)*.4,1.0,qz-Math.sin(a)*.4]:[tx+Math.cos(a)*range,.9,tz+Math.sin(a)*range];
        const head=mix3(start,end,clamp(k*1.7)), tail=mix3(start,end,clamp(k*1.7-.4));
        d.line([tail,head],.07*(1-k)+.02,glow(stop?c.gold:'#ff6a5a',.95),4);
        if(stop&&k>.55)spark(d,end,.14*(1-k)+.04,c.cream);
      }
    }
    const h=state.shelter;
    if(live&&h){
      const spot=[h.x,h.y], good=sh.covering&&h.ok, tint=good?c.mint:'#8d8299';
      disc(d,spot,h.r/50,glow(good?'#2daf9f':tint,good?.24:.08),.03);
      if(good&&sh.hidden){
        const r=h.r/50,shine=low?0:.035*breathe(t*.91);
        floorRing(d,spot,r-.16+shine,.026,c.cream,.079);
        const [hx,,hz]=W(spot),[sx,,sz]=W([s.x,s.y]);
        for(const k of [-1,1]){
          d.line([[sx,.068,sz+k*.41],[hx,.068,hz+k*(r-.03)]],.022,glow('#77efcd',.54),4);
        }
      }
      floorRing(d,spot,h.r/50,.05,good?c.mint:'#a99bb8',.08);
      if(!sh.hidden)add('2P',W(spot,.55),good?c.mint:'#a99bb8',14);
      if(good&&!sh.hidden){
        const top=s.y>318?s.y-125:s.y+125;
        const detour=(w.x-s.x)*(h.x-s.x)<0&&Math.abs(w.y-h.y)<113;
        guide(d,[[w.x,w.y],...(detour?[[w.x,top],[h.x,top]]:[]),spot],c.mint,low?0:t);
      }
    }
    if(sh.raise>0){
      const apex=W([s.x,s.y]), good=sh.covering, tint=good?c.mint:c.rose;
      const front=[apex[0]+f[0]*.55,.1,apex[2]+f[1]*.55];
      window.HellToolEffects3D?.aegis?.(d,front,.55,1.2*sh.raise,tint,sh.raise,low?0:t);
      if(live&&sh.turn){
        const dir=state.turrets[state.active].x>s.x?1:-1;
        guide(d,[[s.x,s.y],[s.x+dir*99,s.y]],c.gold,low?0:t);
      }
      if(sh.perfect)arc(d,[front[0],1,front[2]],.87,0,Math.PI*2,.035,glow(c.gold),'xy');
      const raised=sh.raisedAt!=null?t-sh.raisedAt:9;
      if(raised<.3)burst(d,[front[0],.8,front[2]],1-raised/.3,{tint,accent:c.cream,low,scale:.7});
    }
    const bolt=state.bolt, boltAge=bolt?t-bolt.at:9;
    if(boltAge<.3){
      const k=boltAge/.3, from=W(bolt.from,1.3), tur=state.turrets.find(x=>x.x===bolt.to[0]&&x.y===bolt.to[1]);
      const to=tur?turretEye(tur):W(bolt.to,1.3), head=mix3(from,to,clamp(k*2.2));
      d.line([from,head],.06*(1-k)+.02,glow(bolt.hit?c.mint:c.rose),5);
      if(bolt.perfect){
        const start=W([s.x,s.y],1.3),echo=mix3(start,to,clamp(k*2.25));
        d.line([start,echo],.063*(1-k)+.038,glow(c.gold),6);
        spark(d,echo,.13*(1-k)+.05,c.cream);
      }
      if(!bolt.hit&&k>.4)spark(d,head,.1*(1-k)+.03,c.rose);
    }
    [0,1].forEach(i=>{
      const a=state.actors[i], p=W([a.x,a.y]), hit=state.hits[i];
      if(t<state.stun[i])dizzy(d,p,t,low);
      if(hit!=null&&t-hit<.6)fx?.shockRing(scene,[p[0],.12,p[2]],(t-hit)/.6,low,.9,c.rose);
    });
    return [poseFor(data,0,{motion:sh.up?'guard':s.motion,held:sh.up}),poseFor(data,1)];
  }

  // ───────────── 한 줄에 유령 꿰기 ─────────────
  function ghostScene(scene,data,live,add){
    const d=scene.ink, {state}=data, t=state.elapsed, low=reduced(), line=state.line, [r,w]=state.actors;
    const fuse=data.forms[0].id==='barrel';
    for(const x of [-5.6,-3.1,3.1,5.6]){
      d.box(x,.45,-3.05,.7,.9,.22,'#5a5068');d.ball(x,.9,-3.05,.35,.2,.11,'#5a5068',1);
      d.box(x,.04,-2.72,.9,.06,.5,'#3c3448');
    }
    const a=W([r.x,r.y]), b=W([w.x,w.y]), A=[a[0],.75,a[2]], B=[b[0],.95,b[2]];
    const hooked=state.ghosts.filter(o=>o.deadAt==null&&o.snared);
    const red=hooked.some(o=>o.cursed), n=hooked.length-(red?1:0), tint=red?'#ff4d5e':fuse?c.amber:c.gold;
    const snap=line.snapAt!=null?t-line.snapAt:9;
    if(line.taut){
      const shake=low?0:Math.sin(t*40)*.03*(1-line.grip);
      d.line([A,[(A[0]+B[0])/2,(A[1]+B[1])/2+shake,(A[2]+B[2])/2],B],.065,glow(tint,.95),5);
      d.line([[A[0],.06,A[2]],[B[0],.06,B[2]]],.06,glow(tint,.55),4);
    }else{
      const sag=Array.from({length:13},(_,k)=>{
        const u=k/12, whip=snap<.45&&!low?Math.sin(u*Math.PI*6+t*30)*.16*(1-snap/.45):0;
        return [lerp(A[0],B[0],u),lerp(A[1],B[1],u)-Math.sin(u*Math.PI)*.6+whip,lerp(A[2],B[2],u)];
      });
      d.line(sag,.05,snap<.45?glow(c.rose,.7):fuse?glow('#c98a4a',.25):glow('#e6c48c',.3),5);
      d.line([[A[0],.05,A[2]],[B[0],.05,B[2]]],.03,glow(c.cream,.28),4);
    }
    for(const o of state.ghosts){
      if(o.deadAt!=null){
        const age=t-o.deadAt;
        if(age<.7){burst(d,W([o.x,o.y],1),1-age/.7,{tint:c.gold,accent:fuse?c.amber:'#8fd8ff',heavy:true,low,scale:1.3});shards(d,W([o.x,o.y],1),age/.7,c.gold,8,1.4,.08);}
        continue;
      }
      const [gx,,gz]=W([o.x,o.y]), born=low?1:smooth((t-o.bornAt)/.5), s=.45+.55*born;
      const y=o.snared?lerp(A[1],B[1],o.t):1.05+(low?0:.11*breathe(t*.46+o.id*.37));
      const body=o.cursed?glow(o.snared?'#ff8a8a':'#ff4d5e',.85):o.snared?glow(c.gold,.9):glow('#cdb8ff',.55);
      const tail=glow(o.cursed?'#b0303d':o.snared?c.amber:'#9f86e0',.45);
      ghostBody(d,[gx,y,gz],s,body,tail,o.cursed?glow(c.cream,.9):c.ink,o.cursed);
      contact(d,gx,gz,.44*s);
      if(o.cursed){
        d.ring(gx,.06,gz,.55+(low?0:.043*breathe(t*1.09+o.id*.28)),.05,glow('#ff4d5e',.85),'xz',20);
        if(live)add('저주',[gx,y+.85,gz],c.rose,12);
      }
      if(o.snared){
        d.ring(gx,y,gz,.46,.045,glow(o.cursed?'#ff4d5e':c.gold,.95),'xy',18);
        const pop=t-o.snaredAt;
        if(pop<.3)d.ring(gx,y,gz,.5+pop*2,.05*(1-pop/.3),glow(c.cream),'xy',18);
      }else if(o.near&&live&&!line.taut)d.ring(gx,.06,gz,.44,.035,glow(o.cursed?'#ff4d5e':c.cream,.7),'xz',18);
    }
    if(live){
      const resting=t<line.recoverUntil, top=[a[0],2.2,a[2]];
      arc(d,top,.28,-Math.PI/2,-Math.PI/2+TAU,.02,'#3b3346','xy');
      if(line.grip>0)arc(d,top,.28,-Math.PI/2,-Math.PI/2+TAU*line.grip,.05,glow(resting?c.rose:line.taut?tint:c.mint),'xy');
      const mid=[(A[0]+B[0])/2,(line.taut?(A[1]+B[1])/2:.35)+1.05,(A[2]+B[2])/2];
      add(red?'저주 유령!':`유령 ${n}/${state.need}`,mid,red?c.rose:n>=state.need?c.gold:c.cream,15);
    }
    const sp=state.spark, sa=sp?t-sp.at:9;
    if(sa<.5){
      const from=W(sp.from), to=W(sp.to), F=[from[0],.95,from[2]], T=[to[0],.75,to[2]];
      if(sp.fizzle)spark(d,F,.13*(1-sa/.5)+.03,c.rose);
      else{
        const head=mix3(F,T,clamp(sa/.28)), hue=sp.cursed?'#ff4d5e':fuse?c.amber:'#8fd8ff';
        d.line([F,head],.08*(1-sa/.5)+.02,glow(hue),5);
        if(!low)d.line([F,[(F[0]+head[0])/2,(F[1]+head[1])/2+.12*Math.sin(t*50),(F[2]+head[2])/2],head],.025,glow(c.cream),4);
        spark(d,head,.17*(1-sa/.5)+.05,c.cream);
      }
    }
    const sc=state.scatter, age=sc?t-sc.at:9;
    if(age<.8){
      const k=age/.8;
      burst(d,W(sc.point,1),1-k,{tint:'#ff4d5e',accent:c.lilac,heavy:true,low,scale:1.6});
      for(const [p,q] of sc.moves)d.line([W(p,1),mix3(W(p,1),W(q,1),smooth(k*1.5))],.04*(1-k)+.01,glow(c.lilac,.7),4);
    }
    const pull=line.taut?(fuse?'charge':'whip'):r.motion;
    return [poseFor(data,0,{motion:pull,held:line.taut}),poseFor(data,1)];
  }

  // ───────────── 방패 썰매 ─────────────
  function sled(d,[x,,z],heading,scale=1){
    const hd=[Math.cos(heading),Math.sin(heading)], side=[-hd[1],hd[0]], yaw=Math.atan2(hd[0],hd[1]);
    d.box(x,.11*scale,z,.82*scale,.08*scale,1.5*scale,'#6d4f3d',0,yaw,0);
    for(const k of [-1,1]){
      const px=x+side[0]*.4*k*scale, pz=z+side[1]*.4*k*scale;
      d.box(px,.035*scale,pz,.07*scale,.05*scale,1.62*scale,c.silver,0,yaw,0);
      d.ball(px+hd[0]*.8*scale,.12*scale,pz+hd[1]*.8*scale,.07*scale,.1*scale,.07*scale,c.silver,1);
    }
    return {hd,side};
  }
  function sledScene(scene,data,live,add){
    const d=scene.ink, {state}=data, t=state.elapsed, low=reduced(), s=state.sled, fx=window.HellRunawayCart3D;
    d.box(0,.015,.05,12.6,.03,5.5,'#7fa6bd');
    for(let k=0;k<9;k++){const x=-5.8+k*1.45, z=-2.2+((k*.37)%1)*4.2;d.line([[x,.04,z],[x+.8,.04,z+.3]],.02,glow('#e6fbff',.35),4);}
    for(const p of state.pillars){
      const [x,,z]=W([p.x,p.y]), rr=p.r/50;
      d.tube([x,0,z],[x,1.6,z],rr,rr*.9,c.slate,14);
      d.ring(x,1.6,z,rr,.06,c.bevel,'xz',16);d.ring(x,.05,z,rr+.1,.04,glow(c.ice,.4),'xz',18);
    }
    const h=state.hazard;
    if(h){
      const [hx,,hz]=W([h.x,h.y]), z0=W([h.x,h.y0])[2], z1=W([h.x,h.y1])[2], hr=h.r/50, roll=low?0:h.y*.06;
      for(const k of [-1,1])d.line([[hx+k*.75,.05,z0-.3],[hx+k*.75,.05,z1+.3]],.03,glow(c.rose,.55),4);
      chevrons(d,[[hx,.05,hz],[hx,.05,h.dir>0?z1:z0]],c.rose,low?0:t,.06,.8);
      contact(d,hx,hz,hr);
      d.ball(hx,hr,hz,hr,hr,hr,'#6b5a52',1);
      for(let k=0;k<6;k++){
        const a=k*TAU/6+roll;
        d.tube([hx,hr+Math.sin(a)*hr*.8,hz+Math.cos(a)*hr*.8],[hx,hr+Math.sin(a)*hr*1.45,hz+Math.cos(a)*hr*1.45],.08,.01,c.bevel,5);
      }
      if(h.hitAt!=null&&t-h.hitAt<.6)fx?.shockRing(scene,[hx,.12,hz],(t-h.hitAt)/.6,low,1,c.rose);
    }
    state.rings.forEach((ring,k)=>{
      const [x,,z]=W([ring.x,ring.y]), R=state.ringRadius/50, next=k===state.next;
      if(ring.passedAt!=null){
        const age=t-ring.passedAt;
        if(age<.7)burst(d,[x,.9,z],1-age/.7,{tint:c.gold,accent:c.mint,heavy:true,low,scale:1.3});
        return;
      }
      const pulse=low||!next?1:.93+.07*breathe(t*.87), hue=next?glow(c.gold,.95):'#5c6f86';
      d.ring(x,.07,z,R*pulse,.07,next?glow(c.gold,.9):glow('#5c6f86',.35),'xz',28);
      for(const side of [-1,1])d.tube([x+side*R,0,z],[x+side*R,1.4,z],.07,.07,next?glow(c.gold,.6):c.iron,8);
      d.ring(x,1.0,z,R*1.02,.06,hue,'xy',28);
      if(live)add(String(k+1),[x,2.0,z],next?c.gold:'#8fa0b5',next?16:12);
    });
    const live2=live&&state.next<state.rings.length;
    if(live2&&state.route)guide(d,[[s.x,s.y],...state.route.slice(1)],c.mint,low?0:t,.08);
    const at=W([s.x,s.y]), {hd,side}=sled(d,at,s.heading,1.45);
    if(live){
      const tip=[at[0]+hd[0]*2,.09,at[2]+hd[1]*2], base=[at[0]+hd[0]*.85,.09,at[2]+hd[1]*.85];
      d.line([base,tip],.07,glow(c.gold,.95),4);
      d.line([[tip[0]-hd[0]*.38+side[0]*.27,.09,tip[2]-hd[1]*.38+side[1]*.27],tip,
        [tip[0]-hd[0]*.38-side[0]*.27,.09,tip[2]-hd[1]*.38-side[1]*.27]],.07,glow(c.gold,.95),4);
    }
    if(s.thrusting)for(let k=0;k<(low?3:8);k++){
      const u=low?(k+1)/4:(t*3.2+k/8)%1, spread=(k%3-1)*.18*u;
      spark(d,[at[0]-hd[0]*(.9+u*1.7)+side[0]*spread,.55+.15*u,at[2]-hd[1]*(.9+u*1.7)+side[1]*spread],.09*(1-u)+.02,k%2?c.ice:c.cream);
    }
    const gust=s.gustAt!=null?t-s.gustAt:9;
    if(gust<.35){
      const k=gust/.35;
      d.ring(at[0]-hd[0]*(.9+k*.6),.6,at[2]-hd[1]*(.9+k*.6),.2+k*.7,.05*(1-k)+.01,glow(c.mint),'xz',18);
      burst(d,[at[0]-hd[0]*.9,.7,at[2]-hd[1]*.9],1-k,{tint:c.mint,accent:c.cream,low,scale:.6});
    }
    if(s.braking&&Math.hypot(s.vx,s.vy)>15)for(let k=0;k<(low?2:5);k++){
      const u=low?.5:(t*4+k/5)%1, sd=(k%2?1:-1)*(.25+.2*u);
      spark(d,[at[0]+hd[0]*.8+side[0]*sd,.12+.35*u*(1-u),at[2]+hd[1]*.8+side[1]*sd],.06*(1-u)+.02,c.ice);
    }
    if(s.bumpAt!=null&&t-s.bumpAt<.6)fx?.shockRing(scene,W(s.bumpPoint,.12),(t-s.bumpAt)/.6,low,.8,c.ice);
    if(t<s.dazedUntil)dizzy(d,at,t,low);
    // Offset the rear seat laterally when driving toward the camera.
    const offset=hd[0]*.63+(hd[0]<0?-1:1)*.48*Math.pow(hd[1],4);
    return [poseFor(data,0,{x:at[0]+offset,z:at[2]+hd[1]*.44,y:.24,size:1.33,motion:s.braking?'guard':'idle',held:s.braking}),
      poseFor(data,1,{x:at[0]-offset,z:at[2]-hd[1]*.44,y:.26,size:1.26,motion:s.thrusting?'charge':state.actors[1].motion,held:s.thrusting})];
  }

  // ───────────── 용암 빗장 풀기 ─────────────
  function sluiceScene(scene,data,live,add){
    const d=scene.ink, {state}=data, t=state.elapsed, low=reduced(), {band}=state;
    const z0=W([0,band[0]])[2], z1=W([0,band[1]])[2], depth=z1-z0, mid=(z0+z1)/2;
    d.box(0,.004,mid,14.6,.02,depth,glow('#ff5a1f',.9));
    for(let k=0;k<11;k++){
      const x=-6.6+((k*1.31+(low?0:t*.35))%13.2), z=z0+.2+((k*.37)%1)*(depth-.4);
      d.box(x,.0,z,.9,.04,.12,glow('#ffb347',.95),0,.3*k,0);
    }
    if(!low)for(let k=0;k<8;k++){
      const life=(t*.7+k*.37)%1, x=-6.2+k*1.75+Math.sin(k*3)*.4, z=z0+.3+((k*.53)%1)*(depth-.6);
      spark(d,[x,.05+life*.4,z],.12*(1-life),k%2?'#ffd06a':c.lava);
    }
    for(const z of [z0,z1])d.box(0,.06,z,14.6,.12,.14,'#3b2a2c');
    const back=W([0,170])[2];
    d.box(0,.03,(back+z0)/2,14.6,.05,z0-back,'#3c3540');
    const [mine,hot]=state.focus, w=state.actors[1], s=state.actors[0];
    state.bolts.forEach(b=>{
      const [x,,z]=W([b.x,b.y]), cool=b.coolUntil>t, wanted=b.id===hot;
      d.box(x-.95,1.0,z-.5,.32,2.0,.4,c.slate);d.box(x+.95,1.0,z-.5,.32,2.0,.4,c.slate);
      d.box(x,2.05,z-.5,2.3,.25,.45,c.bevel);
      if(!b.cut){
        d.box(x,1.0,z-.55,1.6,1.7,.14,'#3a3036');
        d.box(x,.95,z-.38,1.9,.26,.26,cool?glow('#9be8ff',.8):glow('#ff4a2a',.95));
        for(const side of [-1,1])d.box(x+side*.7,.95,z-.33,.22,.42,.3,c.iron);
        if(!cool)window.HellRunawayCart3D?.heatGlow(scene,[x,.98,z-.3],.55,t,low);
        if(cool){
          // The frost ring shrinks with the remaining cool time and flickers near the end.
          const left=unit((b.coolUntil-t)/Math.max(.01,b.coolUntil-b.cooledAt)), blink=left<.25&&!low?.5+.5*Math.sin(t*24):1;
          d.ring(x,.95,z-.2,.28+.62*left,.04,glow(c.ice,.95*blink),'xy',24);
          d.ring(x,.08,z+.1,.4+.7*left,.03,glow(c.ice,.6*blink),'xz',24);
        }
        // The lava column under each bolt is where 2P must stand; the wanted one glows mint.
        const lane=state.column/50;
        if(live&&(wanted||cool)){
          for(const k of [-1,1])d.box(x+k*lane,.14,mid,.05,.055,depth+1.48,glow(cool?c.ice:c.mint));
          chevrons(d,[[x,0,z1+.25],[x,0,z0-.14]],cool?c.ice:c.mint,low?0:t,.18,.82);
        }
        d.box(x,.03,mid,lane*2,.01,depth,glow(cool?c.ice:wanted?c.mint:'#ff9a5a',cool?.18:wanted?.28:.08));
        if(live&&!cool&&wanted&&Math.abs(w.x-b.x)>state.column){
          const choose=low?0:(t*1.2)%1;
          gem(d,[x,.24+.1*choose,z1+.56],.105,glow(c.mint));
        }
        if(live&&cool&&b.id===mine)add('베기!',[x,2.5,z],c.ice,14);
        if(b.hotAt!=null&&t-b.hotAt<.4)burst(d,[x,.95,z-.2],1-(t-b.hotAt)/.4,{tint:c.lava,accent:c.amber,low,scale:.7});
      }else{
        const age=t-b.cutAt, drop=Math.min(.7,age*2);
        d.box(x-.55,.95-drop,z-.38,.8,.24,.24,'#5d7a88',0,0,.4*unit(age*2));
        d.box(x+.55,.95-drop,z-.38,.8,.24,.24,'#5d7a88',0,0,-.4*unit(age*2));
        d.box(x,.4,z-.5,1.5,.6,.1,glow('#7fd8ff',.6));
        if(age<1.2)burst(d,[x,.95,z-.2],1-age/1.2,{tint:c.ice,accent:c.cream,heavy:true,low,scale:1.3});
      }
    });
    const splash=state.splash, poured=splash?t-splash.at:9;
    if(splash&&!splash.frost&&splash.from&&poured<.45){
      // Water arcs out of the bucket onto the target before the steam bursts.
      const [fx,,fz]=W(splash.from), [px,,pz]=W(splash.point), head=poured/.45;
      for(let k=0;k<8;k++){
        const s=head-k*.06;
        if(s<=0||s>1)continue;
        spark(d,[lerp(fx,px,s),lerp(2.0,.25,s)+1.3*s*(1-s),lerp(fz,pz,s)],.11-.008*k,k%2?'#bfeeff':'#6fd6ff');
      }
    }
    if(splash&&poured<.9)
      window.HellRunawayCart3D?.steamBurst(scene,W(splash.point,.3),poured/.9,low,splash.waste?.6:1.2);
    const target=state.bolts.find(b=>!b.cut&&Math.abs(b.x-w.x)<=state.column);
    if(data.forms[1].id==='lantern'&&state.charge>0&&target){
      const [px,,pz]=W([w.x,w.y]), [tx,,tz]=W([target.x,target.y]);
      d.line([[px,1.1,pz],[tx,.95,tz-.2]],.05+.05*state.charge,glow(c.ice),5);
      d.ring(tx,.95,tz-.2,.3+.5*state.charge,.05,glow(c.ice),'xy',20);
    }
    if(live){
      const ready=state.bolts.find(b=>b.id===mine&&!b.cut&&b.coolUntil>t);
      if(ready&&Math.hypot(s.x-ready.x,s.y-ready.y)>72)guide(d,[[s.x,s.y],[ready.x,215]],c.gold,low?0:t,.1);
      const want=state.bolts.find(b=>b.id===hot&&!b.cut);
      if(want&&Math.abs(w.x-want.x)>state.column*.5)guide(d,[[w.x,w.y],[want.x,w.y]],c.mint,low?0:t,.1);
    }
    return [poseFor(data,0),poseFor(data,1)];
  }

  // A single set of props is staged on the full floor, in the witch's sectors and in the 3 s rule loop.
  function luckyStar(d,x,y,z,r,col,angle=0){
    const verts=[[x,y+.06,z]];
    for(let i=0;i<10;i++){
      const a=i*Math.PI/5+angle,k=i%2?.48*r:r;
      verts.push([x+Math.sin(a)*k,y,z-Math.cos(a)*k]);
    }
    d.mesh(verts,Array.from({length:10},(_,i)=>[0,1+(i+1)%10,i+1]),glow(col,.79));
  }
  function mascot(d,x,y,z,t,metal=false,happy=false,size=1){
    const tone=metal?'#9ac9ee':'#ffd150',light=metal?'#e4f8ff':'#fff38d';
    const bob=reduced()?0:breathe(t*(happy?.91:.56)+(metal?.27:0));
    d.group({x,y:y+size*(.41+.04*bob),z,rx:-.22,rz:bob*.083,sx:size,sy:size,sz:size},()=>{
      d.ball(0,-.05,0,.42,.38,.37,tone,1);
      d.ball(0,.14,.06,.4,.345,.38,light,1);
      for(const side of [-1,1]){
        d.ball(side*.39,-.04+.07*bob,-.01,.14,.18,.22,tone,0);
        d.ball(side*.146,.186,.42,.042,happy?.016:.071,.03,c.ink,1);
        d.ball(side*.21,.094,.376,.071,.034,.036,'#ff8c74',0);
        d.ball(side*.16,-.34,.15,.118,.063,.16,'#ff893b',0);
      }
      d.ball(0,.09,.461,.119,.066,.095,'#ff8232',0);
      if(metal){
        d.ring(0,.568,.033,.115,.037,c.brass,'xy',12);
        d.box(0,.46,.02,.23,.08,.18,'#5a6c83');
      }else d.line([[0,.378,.03],[.115,.59,.03],[.04,.57,.03]],.036,'#ffbe37',5);
    });
  }
  function tray(d,x,z,h,tint,t,active){
    d.tube([x,.01,z],[x,h,z],1.07,1.29,'#432e49',24);
    d.ring(x,h,z,1.25,.073,glow(tint,active?.91:.4),'xz',24);
    d.ring(x,h+.023,z,.98,.025,glow(tint),'xz',24);
    luckyStar(d,x,h+.024,z,.8,tint,t*.4);
  }
  function carnivalScene(scene,data,live,add){
    const {state:s,branchId:id}=data,d=scene.ink,low=reduced(),t=low?0:s.elapsed;
    const earned=s.complete,phase=s.scoredAt==null?0:unit((s.elapsed-s.scoredAt)/.78);
    const joy=low||!s.flash?0:smooth(phase/.36)-smooth((phase-.36)/.64);
    const [a,b]=s.actors,[ax,,az]=W([a.x,a.y]),[bx,,bz]=W([b.x,b.y]),gx=(s.goal-480)/50;
    const poses=[a,b].map((actor,i)=>poseFor(data,i,{size:window.HellDemoModels3D.chamberSize?.(data.forms[i],2.21)??2.07,
      ry:0,rx:-.18,facing:[(actor.facing?.[0]??0)*.54,.85]}));
    if(data.forms[1].id==='wand'&&id==='magnetCrane'){
      const side=gx>0?1:-1, shoulder=smooth(1-Math.abs(bx-gx)/2.2);
      poses[1].x+=side*1.34*shoulder;
      poses[1].rz=side*.13*shoulder;
      if(b.action||s.nest){poses[1].motion='charge';poses[1].action=s.nest?.30:.16;poses[1].y=.12;}
    }
    const floor=(color,edge)=>{
      d.box(0,-.065,0,14.1,.14,6.4,color);
      for(let k=-3;k<=3;k++){
        d.box(k*2,.011,0,.022,.009,6.4,edge);
        for(const z of [-2.95,2.95])d.box(k*2,.035,z,.13,.05,.13,c.brass,0,.78);
      }
      for(const z of [-2.91,2.91])d.box(0,.021,z,14,.026,.055,edge);
    };
    if(id==='magnetCrane'){
      floor('#313450','#675477');
      const [x,,z]=W([s.chickX,s.chickY]);
      for(const h of [.14,.36])d.box(0,h,-2.82,13.8,.085,.18,c.brass);
      d.box(ax,.22,-2.63,1.4,.34,.31,'#e89c56');
      for(const u of [-1,1])d.tube([ax+u*.42,.26,-2.49],[ax+u*.42,.26,-2.31],.14,.14,c.ink,10);
      const color=s.nest?c.mint:c.gold;
      tray(d,gx,1.14,.16,color,t,s.nest);
      if(s.nest){
        for(let k=0;k<3;k++)d.ring(gx,.23+k*.19,1.14,1+k*.09,.04,glow(c.mint),'xz',24);
        for(let k=0;k<8;k++){
          const angle=t*1.3+k*TAU/8;
          spark(d,[gx+Math.cos(angle)*1.14,.73+.16*breathe(t*.65+k*.19),1.14+Math.sin(angle)*1.14],.05,c.mint);
        }
      }
      if(s.carry||s.drop!==null&&!s.landed){
        const v=s.carry?c.mint:c.gold;
        if(s.carry)for(const sign of [-1,1]){
          d.line([[ax+sign*.44,.43,az],[x+sign*.19,.64,z]],.026,glow(v),5);
          if(!low)for(let i=0;i<3;i++){
            const u=(t*2.38+i/3)%1;
            spark(d,[ax+sign*(.18+.3*u),.74-.29*u,lerp(z,az,u)],.052,sign<0?c.cream:c.mint);
          }
        }
        d.line([[x,.1,z],[x,.1,1.16]],.018,glow(s.accept?c.mint:c.amber),4);
      }
      if(s.carry&&Math.abs(gx-x)>1.16)chevrons(d,[[x,0,.08],[gx,0,.08]],c.gold,t);
      if(!s.carry&&s.drop===null)floorRing(d,[s.chickX,s.chickY],.66,.047,c.gold);
      const fall=unit((s.elapsed-s.drop)/.53),hang=s.carry?.37:s.drop!==null?.37-.18*fall*fall:.06;
      const bounce=!low&&s.wander&&earned&&!s.nest?.08*(1+breathe(t*1.38)):0;
      contact(d,x,z,.51-.12*hang);
      mascot(d,x,hang+joy*.49+bounce,z,t,true,s.landed,1.17);
      if(s.nest)for(const u of [-1,1])d.line([[poses[1].x+u*.08,.87,bz],[gx+u*.92,.38,1.42]],.025,glow(c.mint),4);
      if(live&&s.accept&&s.carry)add('놓기!',[gx,1.43,1.14],c.mint,16);
    }else if(id==='ghostDrum'){
      floor('#392643','#684160');
      const wake=s.echo, ready=s.beatPhase==='fly'&&Math.abs(s.swing-s.travel)<=.28;
      for(let j=0;j<(s.needed??3);j++){
        const x=(j-(s.needed-1)*.5)*2.95,awake=j<earned;
        const beat=t*(.43+j*.032)+j*.34;
        const h=.79+.1*breathe(beat)+(awake?.31+.42*joy:0);
        contact(d,x,-1.97,.54-.09*h);
        d.ball(x,h,-1.97,.47,.56,.43,awake?glow('#aeffe6',.45):'#c1addb',1);
        for(const u of [-1,1]){
          d.ball(x+u*.16,h+.075,-1.56,.055,awake?.1:.024,.038,c.ink,0);
          d.ball(x+u*.26,h-.025,-1.58,.08,.038,.055,'#ff8aa2',0);
          d.ball(x+u*.47,h+(awake?.09+.14*breathe(beat*2+u*.09):-.07),-1.9,.137,.135,.127,awake?c.mint:'#ceacec',0);
        }
        d.ball(x,h-.07,-1.54,.052,awake?.085:.04,.04,c.ink,0);
        if(awake){
          const u=h+.56+.11*breathe(beat+.24);
          d.ball(x+.51,u,-1.8,.11,.074,.06,glow(c.gold),0);
          d.line([[x+.58,u,-1.8],[x+.58,u+.33,-1.8],[x+.77,u+.27,-1.8]],.034,glow(c.gold),4);
        }
        if(!awake)d.line([[x+.32,h+.46,-1.8],[x+.57,h+.46,-1.8],[x+.32,h+.73,-1.8],[x+.57,h+.73,-1.8]],.024,glow(c.lilac),4);
      }
      d.box(0,.063,.1,6.92,.13,1.48,'#291e35');
      const swing=s.beatPhase==='fly';
      d.box(0,.143,.1,6.6,.05,.08,glow('#ffbb6a'));
      const p=(s.mallet-480)/50;
      malletBody(d,p);
      const tone=ready||wake?c.mint:'#81a9af';
      d.ring(2.73,.72,.23,.61,.083,glow(tone),'xy',24);
      if(swing&&s.swing<s.travel&&!low)d.ring(2.73,.72,.23,.61+Math.min(.84,s.travel-s.swing),.028,glow(ready?c.mint:c.gold),'xy',24);
      if(!swing&&s.power>0)d.line([[-4,.73,.27],[p-.99,.67,.12]],.032,glow(s.power>.68?c.gold:c.rose),4);
      if(data.forms[1].id!=='drum')d.tube([3.01,.69,.12],[3.56,.69,.12],.49,.54,'#e56b52',12);
      if(!swing){
        d.box(-1.7,.16,1.58,3.25,.14,.3,c.ink);
        if(s.power>0)d.box(-.15-1.54*s.power,.24,1.58,3.08*s.power,.12,.23,glow(s.power>=.68?c.gold:'#ed6d68'));
        d.box(-2.24,.24,1.58,.08,.28,.48,c.cream);
      }else if(2.67>p+.1)chevrons(d,[[p,0,.1],[2.67,0,.1]],ready?c.mint:c.gold,t,.36,.75);
      if(wake||s.hit>0)d.ring(2.76,.77,.15,1.65-1.01*s.hit,.05,glow(wake?c.mint:c.rose),'xy',22);
      if(live&&ready)add('쿵!',[2.73,1.67,.1],c.mint,18);
    }else if(id==='duckParade'){
      floor('#204456','#397082');
      for(let k=0;k<12;k++)d.box(-5.98+k*1.09,.063,1.62,1.02,.13,1.72,k%2?'#8b615a':'#966454');
      const glowColor=s.dry?c.mint:c.gold;
      tray(d,gx,.22,.15,c.gold,t,false);
      mascot(d,gx,.18+.61*joy,.18,t,false,s.flash>0,1.18);
      for(let i=0;i<Math.max(0,earned-(s.flash>0?1:0));i++){
        const x=clamp(ax-s.dir*(.9+.65*i),-6.05,6.05);
        contact(d,x,1.89,.29,.14);
        mascot(d,x,.16+(low?0:.067*(1+breathe(t*1.29+i*.38))),1.89,t+i,false,true,.65);
      }
      if(s.unfurl>.01){
        const u=low?1:smooth(s.unfurl);
        const r=1+u*1.14,h=1.88+.1*u;
        const path=Array.from({length:17},(_,j)=>{
          const a=Math.PI*j/16;
          return [bx-r*Math.cos(a),h-.9+.88*Math.sin(a),bz-.31];
        });
        d.line(path,.042,glow(c.mint),4);
        for(const dir of [-1,1]){
          const x=bx+dir*r;
          d.ball(x,h-.9,bz-.31,.09,.11,.1,glow(c.cream),0);
          if(!low)for(let j=0;j<3;j++){
            const f=(t*2.14+j/3)%1;
            d.ball(x+dir*.31*f,h-.89-.84*f*f,bz-.31,.043,.09,.041,glow(c.ice),0);
          }
        }
        poses[1].rz=(s.wind??0)*-.0026;poses[1].size*=.8+.2*u;
      }
      if(s.open){
        d.box(bx,.14,1.61,4.28,.036,1.57,glow('#4fbab1',.33));
        for(const k of [-1,1])d.box(bx+k*2.14,.17,1.61,.055,.038,1.65,glow(c.mint));
        for(const h of [-1,1])d.line([[bx+h*2.14,.17,1],[bx+h*.65,1.3,bz]],.025,glow(c.mint),5);
        d.ring(bx,.08,bz,.82,.044,glow(c.mint),'xz',22);
      }
      for(let i=0;i<60;i++){
        const x=(i*3.97)%13.8-6.9,z=(i*2.7)%5.7-2.61;
        const h=3.85-((i*.91+t*4.2)%3.74);
        if(s.open&&Math.abs(x-bx)<2.14&&h<2.62)continue;
        d.line([[x,h,z],[x+.066,h+.27,z]],.016,glow('#93caf9',.57),3);
      }
      if(Math.abs(gx-ax)>1.42)chevrons(d,[[ax,0,.37],[gx,0,.37]],glowColor,t,.16);
      if(s.whistle>0)d.ring(ax,1,az,1.55-s.whistle,.033,glow(c.gold),'xz',20);
      if(!s.dry&&s.soaked>0)arc(d,[ax,.18,az],.65,0,Math.PI*2*unit(s.soaked/.52),.056,glow(c.rose));
      if(live&&s.slip>0)add('앗!',[ax,1.78,az],c.rose,16);
    }else{
      floor('#603c45','#b87d61');
      for(let k=-3;k<=3;k++)for(const z of [-2.37,2.46])d.box(k*2,.03,z,1.9,.06,.85,k%2?'#965459':'#dbc09a');
      const aligned=Math.abs(s.cakeX-s.goal)<=72, [x,,z]=W([s.cakeX,s.cakeY]);
      tray(d,gx,.98,.17,aligned?c.mint:c.cream,t,aligned);
      d.ring(gx,.17,.98,1.44,.05,glow(aligned?c.mint:c.gold),'xz',28);
      const stacked=Math.max(0,earned-(s.landed?1:0));
      for(let i=0;i<stacked;i++){
        const h=.19+.144*i;
        d.tube([gx,h,.98],[gx,h+.134,.98],.69,.65,'#ee964f',16);
        d.ring(gx,h+.1,.98,.65,.022,c.cream,'xz',16);
      }
      const lift=low?0:Math.sin(Math.PI*unit(s.lift/.48));
      const h=s.fly?.28+Math.sin(s.air*Math.PI)*1.92+.44*lift+stacked*.144*s.air:.25;
      if(s.lift>0){
        d.ring(x,h-.21,z,.62+lift*.57,.037,glow(c.gold),'xz',18);
        d.line([[ax,.8,az],[(ax+x)*.5,h*.45+.12,z],[x,h-.12,z]],.034,glow(c.gold),4);
      }
      const cake=s.bake<.68?'#fff1c9':s.bake>2.12?'#aa603b':'#ffb44d';
      contact(d,x,z,.66-.09*h);
      d.group({x,y:h,z,rz:!low&&s.fly&&s.air<.55?s.air*TAU/.55:0},()=>{
        pancake(d,cake,s.landed);
      });
      if(!s.fly){
        const frac=Math.min(1,s.bake/2.75);
        arc(d,[x,.17,z],.96,0,TAU,.054,c.ink);
        arc(d,[x,.19,z],.96,0,TAU*frac,.054,glow(s.bake>=.68?c.gold:c.cream));
        if(s.bake>=.68&&live)add('톡!',[x,1.2,z],c.gold,16);
      }else if(!s.landed){
        floorRing(d,[s.cakeX,s.cakeY],.72,.044,aligned?c.mint:c.gold);
        if(!aligned)chevrons(d,[[x,0,z],[gx,0,.98]],c.mint,t,.24);
        if(s.glide)for(const u of [-1,1])d.line([[bx+u*.43,1.1,bz],[x+u*.4,h+.06,z]],.024,glow(c.mint),4);
      }
    }
    return poses;
  }
  function beginVista(scene,theme,camera,time,demo=false){
    scene.begin(theme,camera,time);
    // Fit the arena through standing height, reserving the live HUD and guide margins.
    const cx=scene.viewWidth/2,cy=scene.viewHeight/2;
    const width=demo?cx*.95:cx-36,height=demo?cy*.94:cy-72;
    let extent=0;
    for(const x of [-7,7])for(const z of [-3.2,3.2])for(const y of [0,2.2]){
      const p=scene.project(x,y,z);
      extent=Math.max(extent,Math.abs(p.x-cx)/width,Math.abs(p.y-cy)/height);
    }
    if(demo||extent>1)scene.begin(theme,{...camera,fov:Math.atan(extent/scene.lens)*360/Math.PI},time);
  }

  // Show exactly one real solution, so the preview never teaches a different timing or pose.
  const tapes=new Map();
  function drawDemo(scene,id,forms,t,low){
    const known=window.HellBranchGames.get(id);
    const pair=known.forms.map((defaultId,i)=>formOf(forms?.[i]??defaultId));
    const key=[id,...pair.map(f=>f.id)].join('/');
    if(!tapes.has(key)){
      const g=window.HellBranchGames.create(id,pair,13,{needed:1,boss:true}),frames=[];
      for(let j=0;j<450;j++){
        const v=g.view();
        const frame={state:v.state,forms:pair,branchId:id,prompts:v.prompts,tools:v.tools};
        frames.push(JSON.parse(JSON.stringify(frame)));
        if(g.tick(1/30,g.autoInput('win'))||v.state.done!=null&&v.state.elapsed-v.state.done>.58)break;
      }
      // Keep at most 90 poses per demonstration, independently of how long the solve takes.
      const n=Math.min(90,frames.length);
      tapes.set(key,Array.from({length:n},(_,j)=>frames[Math.floor(j*frames.length/n)]));
    }
    const tape=tapes.get(key),frame=tape[Math.min(tape.length-1,Math.floor((t%3)/3*tape.length))];
    const d=scene.ink;
    const camera=settings[id].camera?.(frame,low,0);
    if(camera)beginVista(scene,'transparent',camera,t,true);
    else scene.begin('transparent',{eye:[0,10.1,13.62],target:[0,.66,-.05],fov:24.7},t);
    scene.lightCampaign(settings[id].room);
    d.box(0,-.21,0,14.38,.32,6.39,'#332c49');
    d.box(0,-.082,0,14.18,.12,6.19,'#514468');
    const poses=scenes[id](scene,frame,true,()=>{});
    poses.forEach((pose,i)=>{
      d.ring(pose.x,.115,pose.z,.49,.044,glow(roles[i]),'xz',16);
      window.HellDemoModels3D.hero(scene,pair[i],{...pose,lowMotion:low,parts:[]});
    });
    const {state:s}=frame;
    if(s.scoredAt!==null&&s.scorePoint)burst(d,W(s.scorePoint,.87),unit(1-(s.elapsed-s.scoredAt)/.62),{tint:c.gold,accent:c.mint,scale:1.05,low});
    scene.end();
  }

  const scenes={magnetCrane:carnivalScene,ghostDrum:carnivalScene,duckParade:carnivalScene,cakeFlight:carnivalScene,barrelBlast:barrelScene,lanternLabyrinth:lanternScene,shieldVolley:volleyScene,ghostTether:ghostScene,
    steamSluice:sluiceScene,sledGale:sledScene};

  function draw(ctx,data){
    const {state,prompts=[],transform,upgrade,result,showPrompts=true,branchId}=data;
    const look=settings[branchId];
    if(!look||!window.Hell3D)return false;
    const t=state.elapsed, low=reduced();
    const {canvas,scene}=window.Hell3D.stage();
    const bounds=window.Hell3D.playfieldBounds(ctx), tall=unit(-bounds.top/67.5);
    const age=state.scoredAt!=null?t-state.scoredAt:9, kick=low?0:smooth(age/.055)-smooth((age-.055)/.31);
    const sx=kick*.065, sy=-kick*.1, punch=kick*1.14;
    const camera=look.camera?.(data,low,tall);
    if(camera)beginVista(scene,look.theme,camera,t);
    else scene.begin(look.theme,{eye:[sx,14.15+sy,16.4],target:[sx*.5,.48+.25*tall+sy*.5,-.05-.8*tall],fov:28.6-punch*.74},t);
    const focus=branchId==='steamSluice'||branchId==='sledGale'?[0,.4,-.2]:branchId==='ghostTether'?[0,1,-.4]:[0,1,-2.6];
    scene.lightCampaign(look.room,focus,.6+.6*unit(state.flash));
    const d=scene.ink;
    if(!camera)walls(d,branchId,state,t,low);
    const playing=!transform&&!upgrade&&!result&&state.done==null;
    const labels=[], add=(text,point,tint,size=14,opts)=>labels.push({text,point,tint,size,...opts});
    const poses=scenes[branchId](scene,data,playing,add);
    if(playing)poses.forEach((pose,i)=>{
      if(scene.canShadow&&!scene.dynamicShadows)contact(d,pose.x,pose.z,.41);
      d.ring(pose.x,.1,pose.z,.42,.03,glow(roles[i]),'xz',18);
    });
    if(playing&&showPrompts)spots(d,branchId,state,prompts,add,t,low);
    if(!transform&&!upgrade){
      poses.forEach((pose,i)=>{
        pose.mood=result||(state.lost?'lose':state.flash>0&&age<.57?'cheer':
          state.flash>0||state.done!=null?'win':branchMood(data,i));
        if(!state.flash)return;
        const u=unit((age-i*.073)/.57),jump=low?0:smooth(u/.4)-smooth((u-.4)/.6);
        pose.y+=.51*jump;pose.rz=(i?1:-1)*.14*jump;pose.squash=-jump*.063;
        pose.motion='idle';pose.action=0;pose.held=false;
      });
    }
    heroes(scene,data,poses,playing&&showPrompts);
    if(playing&&data.tools){
      const targets=poses.map((pose,i)=>{
        const f=state.actors[i].facing||[0,-1], l=Math.hypot(f[0],f[1])||1;
        return [pose.x+f[0]/l*1.1,.8,pose.z+f[1]/l*1.1];
      });
      const tools=data.tools.map(tool=>({...tool,engaged:tool.engaged&&tool.input==='hold'}));
      window.HellToolEffects3D?.draw(scene,tools,poses,targets,t,{lowMotion:low,chamber:true});
    }
    if(!look.line&&state.scorePoint&&age<(state.done!=null?1.25:.8)){
      const win=state.done!=null,f=age/(win?1.25:.8),p=W(state.scorePoint,.8);
      burst(d,p,1-f,{tint:c.gold,accent:c.mint,heavy:win,low,scale:win?1.85:1.25});
      if(!low)for(let i=0;i<12;i++){
        const a=i*2.4+f*.77,v=(i%3+2)*(.26+f*.45);
        const y=p[1]+(i%4+2)*.5*Math.sin(f*Math.PI)+.28;
        d.box(p[0]+Math.cos(a)*v,y,p[2]+Math.sin(a)*v,.064,.17*(1-.8*f),.052,glow([c.mint,c.gold,c.rose][i%3]),i+f*4,a,f*16);
      }
    }
    const fx=window.HellRunawayCart3D;
    if(playing)fx?.freezeAura(scene,[0,.13,0],3.4,data.timeFreeze,t,low);
    scene.end();
    window.Hell3D.present(ctx,canvas);
    const glowLights=[];
    if(look.line){
      const point=focusPoint[branchId](state);
      glowLights.push([point,2,state.ready?c.gold:look.accent,.25+.32*(state.charge??0)]);
      if(branchId==='bladePrism'&&!state.flash)glowLights.push([point,1.1+.6*state.charge,c.amber,.68*state.charge]);
    }
    if(branchId==='steamSluice')for(const x of [-5,0,5])glowLights.push([[x,.2,-.24],2.6,'#ff6a2a',.5]);
    if(branchId==='ghostTether'&&state.line.taut){
      const [a,b]=state.actors;
      glowLights.push([W([(a.x+b.x)/2,(a.y+b.y)/2],1),2,data.forms[0].id==='barrel'?'#ffb04a':'#ffd28e',.5]);
    }
    if(branchId==='shieldVolley'){
      const tur=state.turrets[state.active];
      if(tur&&tur.downAt==null&&tur.phase!=='shut')glowLights.push([turretEye(tur),1.6,tur.phase==='fire'?'#ffdf7a':'#ff5a4a',low?.5:.45+.2*breathe(t*1.36)]);
      if(state.shield.covering)glowLights.push([W([state.actors[0].x,state.actors[0].y],.6),1.4,'#85f4d6',.35]);
    }
    if(branchId==='sledGale'){
      const ring=state.rings[state.next];
      if(ring)glowLights.push([W([ring.x,ring.y],1),1.5,'#ffd28e',.45]);
    }
    if(branchId==='barrelBlast'&&state.barrel.lit){
      const a=state.actors[0];
      glowLights.push([W([a.x,a.y],1.1),1.1,'#ffb04a',.55]);
    }
    if(state.flash>0&&state.scorePoint)glowLights.push([W(state.scorePoint,1),2.6,'#ffd28e',unit(state.flash)]);
    window.HellDemoScenes?.chamberGlow(ctx,scene,glowLights);
    if(branchId==='lanternLabyrinth'&&fx)fx.darkVeil(ctx,lanternLights(scene,data,poses),playing?.49:.42);
    if(playing)fx?.timeFreezeOverlay(ctx,data.timeFreeze,t,low);
    if(!playing&&!(state.done!=null&&!result&&!transform&&!upgrade))return true;
    if(playing)notices(state,add,low);
    ctx.save();ctx.textBaseline='middle';ctx.textAlign='center';ctx.lineJoin='round';
    const k=textScale(ctx,bounds), markers=[];
    for(const {text,point,tint,size:base,pop,alpha=1} of labels){
      const p=scene.project(point), size=base*k;
      if(!p.visible||alpha<=0)continue;
      ctx.globalAlpha=alpha;
      if(pop){
        ctx.font=`400 ${size*1.12}px "Coop Hell Reactions", "Noto Sans KR", sans-serif`;
        ctx.lineWidth=Math.max(3,size*.26);ctx.strokeStyle='#120c1ce6';ctx.strokeText(text,p.x,p.y);
        const half=ctx.measureText(text).width/2+ctx.lineWidth, height=size/2+ctx.lineWidth;
        markers.push({left:p.x-half,right:p.x+half,top:p.y-height,bottom:p.y+height});
        ctx.fillStyle=tint;ctx.fillText(text,p.x,p.y);
        continue;
      }
      ctx.font=/[!！]$/.test(text)&&text.length<=7?`400 ${size*1.10}px "Coop Hell Reactions", "Noto Sans KR", sans-serif`:
        `800 ${size}px "Noto Sans KR", sans-serif`;
      const width=ctx.measureText(text).width+14;
      markers.push({left:p.x-width/2,right:p.x+width/2,top:p.y-size*.62,bottom:p.y+size*.62});
      ctx.beginPath();ctx.roundRect(p.x-width/2,p.y-size*.62,width,size*1.24,6);
      ctx.fillStyle='#101525ee';ctx.fill();ctx.fillStyle=tint;ctx.fillText(text,p.x,p.y);
    }
    ctx.restore();
    const hud=window.HellDemoMineForge3D, scenesHUD=window.HellDemoScenes;
    if(showPrompts&&playing){
      const heading=teamLine(branchId,state),lineY=bounds.top+53;
      scaled(ctx,k,480,lineY,()=>hud?.statusPill(ctx,heading,480,lineY,state.flash>0?c.gold:look.accent));
      markers.push({left:480-106*k,right:480+106*k,top:lineY-14*k,bottom:lineY+14*k});
      // Keep actionable world geometry visible even when both players reach the same lane.
      const protect=(xyz,w,h)=>{
        const p=scene.project(xyz);
        if(p.visible)markers.push({left:p.x-w,right:p.x+w,top:p.y-h,bottom:p.y+h});
      };
      if(look.line)protect(focusPoint[branchId](state),52,46);
      if(branchId==='lanternLabyrinth')for(const o of state.cores)if(o.cutAt===null)protect(W([o.x,o.y],1),30,27);
      if(branchId==='steamSluice')for(const b of state.bolts)if(!b.cut)protect(W([b.x,b.y-18],.95),53,17);
      if(branchId==='shieldVolley'&&state.shelter)protect(W([state.shelter.x,state.shelter.y],.15),41,29);
      if(branchId==='ghostTether')for(const o of state.ghosts)if(o.deadAt===null)protect(W([o.x,o.y],.8),24,27);
      if(branchId==='sledGale'&&state.rings[state.next]){
        const r=state.rings[state.next];protect(W([r.x,r.y],.55),38,41);
      }
      if(branchId==='magnetCrane'||branchId==='cakeFlight'||branchId==='duckParade'||branchId==='ghostDrum'){
        const target=branchId==='magnetCrane'?[state.chickX,state.chickY]:
          branchId==='cakeFlight'?[state.cakeX,state.cakeY]:branchId==='duckParade'?[state.goal,324]:[state.mallet,320];
        const p=scene.project(W(target,branchId==='cakeFlight'&&state.fly?.28+Math.sin(state.air*Math.PI)*1.92:.53));
        markers.push({left:p.x-32,right:p.x+32,top:p.y-31,bottom:p.y+25});
      }
      seatGuides(ctx,scene,poses,boardKeys(data),markers);
    }
    scaled(ctx,k,(bounds.left+bounds.right)/2,bounds.bottom,()=>scenesHUD?.chamberHUD(ctx,{complete:state.complete,needed:state.needed??3,flash:state.flash>0},
      [],look.accent));
    if(!low)flyStar(ctx,scene,state,k,bounds,age);
    return true;
  }

  // The playfield is drawn in 960×540 logical pixels and scaled to the window; on a small screen text grows
  // until it is at least ~12.5 CSS px tall.
  function textScale(ctx,bounds){
    const field=ctx.canvas?.getBoundingClientRect?.(), css=field?.height?field.height/(bounds.bottom-bounds.top):1;
    return clamp(12.5/(13*css),1,1.4);
  }
  function scaled(ctx,k,x,y,draw){
    ctx.save();ctx.translate(x,y);ctx.scale(k,k);ctx.translate(-x,-y);
    draw();
    ctx.restore();
  }

  // Where a seat should stand for its next action: a pulsing ring in its own colour.
  // The shield's 2P destination is the shade disc its own scene draws.
  function spots(d,branchId,state,prompts,add,t,low){
    prompts.forEach((prompt,i)=>{
      if(!prompt?.spot||branchId==='shieldVolley'&&i===1)return;
      if(!prompt.wait&&['WASD','방향키'].includes(prompt.key)&&(settings[branchId]?.line||['ghostTether','lanternLabyrinth'].includes(branchId))){
        const a=state.actors[i],pos=[a.x,a.y],delta=Math.hypot(a.x-prompt.spot[0],a.y-prompt.spot[1]);
        if(delta>65)chevrons(d,[W(pos),W(prompt.spot)],roles[i],low?0:t,.11,.84);
      }
      const [x,,z]=W(prompt.spot), pulse=low?0:.044*breathe(t*.78+i*.27);
      d.tube([x,0,z],[x,.025,z],.36,.36,glow(roles[i],prompt.wait?.14:.24),18);
      d.ring(x,.08,z,.48+pulse,.04,glow(roles[i],prompt.wait?.6:.95),'xz',22);
      add((i+1)+'P',[x,.45,z],roles[i],12);
    });
  }

  // One billboard per player. Placement uses the real silhouette, signs and goal markers.
  // A dim clock means wait. A bright key is actionable right now.
  function directKey(prompt,i,actor,goal,margin=9,axis=false){
    if(!prompt||prompt.wait||!actor||!goal||!['WASD','방향키'].includes(prompt.key))return prompt;
    const dx=goal[0]-actor.x,dy=goal[1]-actor.y;
    const long=Math.max(Math.abs(dx),Math.abs(dy));
    if(long<.001)return prompt;
    // Bias toward the major axis near the destination so the billboard doesn't flicker.
    const threshold=axis?long:Math.min(long,Math.max(margin,long*.43));
    const x=Math.abs(dx)>=threshold?(dx<0?(i?'←':'A'):(i?'→':'D')):'';
    const y=(!x||!axis)&&Math.abs(dy)>=threshold?(dy<0?(i?'↑':'W'):(i?'↓':'S')):'';
    return {...prompt,key:[y,x].filter(Boolean).join('+')||prompt.key};
  }
  function boardKeys(data){
    return data.prompts.map((p,i)=>{
      const cue=directKey(p,i,data.state.actors[i],p?.spot);
      return cue?.carryKey?{...cue,key:cue.key+'+'+cue.carryKey}:cue;
    });
  }
  function guideKey(prompt,i){
    let key=prompt?.key||'';
    if(!key)return null;
    const release=!!prompt.release||/놓기$/.test(key)||/^(놓아서|지금 놓기)/.test(prompt.label??'');
    let verb=release?'떼기':prompt.mash?'연타':prompt.hold?'꾹':'';
    if(prompt.label==='철벽이 비키면 놓기')verb='유지';
    if(prompt.label==='이동 키 놓기 · 자동 조준')verb='멈춤';
    if(prompt.label==='꾹 브레이크!')verb='제동';
    if(prompt.label==='한 번 더 띄우기!')verb='한 번 더';
    if(prompt.label==='랠리!')verb='톡';
    key=key.replace(/ (놓기|꾹|연타|누르기)$/,'').replaceAll(' + ','+');
    if(!verb)verb=/꾹/.test(prompt.key)?'꾹':/연타/.test(prompt.key)?'연타':'';
    const cue=window.HellTouchControls?.cue;
    const text=(cue?.(key)??key).replace('방향키','↑←↓→').replaceAll('✥←/→','↔').replace(/✥(?=[←↑↓→])/g,'');
    return {text,verb,release,wait:!!prompt.wait,player:i};
  }
  // A direction and an action are separate keys. On a stick a diagonal
  // is a single direction. Never infer the device from the printed A glyph.
  function guideCaps(prompt,i){
    const v=guideKey(prompt,i);
    if(!v)return null;
    const tokens=v.text.split('+'),raw=prompt.key.replace(/ (놓기|꾹|연타|누르기)$/,'').split(/\s*\+\s*/);
    const held=k=>!v.wait&&(window.HellApp?.cueDown?.(k)||(['SPACE','ENTER'].includes(k)&&!!prompt.held));
    const diagonal={'↑←':'↖','←↑':'↖','↑→':'↗','→↑':'↗','↓←':'↙','←↓':'↙','↓→':'↘','→↓':'↘'}[tokens.slice(0,2).join('')];
    const caps=tokens.map((text,j)=>({text,down:held(raw[j])}));
    if(diagonal&&tokens.length>=2&&window.HellTouchControls?.usesStick?.(i))caps.splice(0,2,{text:diagonal,down:caps[0].down&&caps[1].down});
    return {...v,caps};
  }

  function badges(ctx,scene,actors,prompts,k,markers=[]){
    if(!prompts?.some(prompt=>prompt?.key))return;
    const {left,right,top,bottom}=window.Hell3D.playfieldBounds(ctx);
    const font=' "Noto Sans KR", "Malgun Gothic", sans-serif',gap=9*k,tall=30*k,keyGap=10*k;
    const figures=actors.map(({x,y,z,size:height,bounds})=>{
      if(bounds)return bounds;
      const head=scene.project(x,y+height,z),foot=scene.project(x,y,z),half=Math.max(18,(foot.y-head.y)*.39);
      return {left:foot.x-half,right:foot.x+half,top:head.y-3,bottom:foot.y+5};
    });
    const obstacles=markers.concat(figures),badges=[],placed=[];
    ctx.save();
    ctx.textAlign='center';ctx.textBaseline='middle';ctx.lineJoin='round';ctx.lineCap='round';
    const stamp=(x,y,w,h,r,fill,stroke,lw=1.25)=>{
      ctx.beginPath();ctx.roundRect(x,y,w,h,r);ctx.fillStyle=fill;ctx.fill();
      if(stroke){ctx.lineWidth=lw*k;ctx.strokeStyle=stroke;ctx.stroke();}
    };
    for(const [i,prompt] of prompts.entries()){
      const v=guideCaps(prompt,i);
      if(!v||!actors[i])continue;
      const {x,y,z,size:height}=actors[i],head=scene.project(x,y+height*.92,z),body=figures[i];
      if(!head.visible||head.x<left||head.x>right||head.y<top-45||head.y>bottom)continue;
      const waiting=v.wait,hot=v.release&&!waiting;
      const label=waiting?'':v.verb, caps=v.caps;
      ctx.font='900 '+(14.4*k)+'px'+font;
      const capMax=(136*k-keyGap*(caps.length-1))/caps.length;
      let keyWidth=keyGap*(caps.length-1);
      for(const cap of caps){
        cap.width=Math.min(capMax,Math.max(24*k,ctx.measureText(cap.text).width+12*k));
        keyWidth+=cap.width;
      }
      ctx.font='900 '+(13*k)+'px'+font;
      const extra=waiting?19*k:label?ctx.measureText(label).width+9*k:0;
      const width=keyWidth+extra+32*k,half=width/2;
      const cx=clamp((body.left+body.right)*.5,left+half+gap,right-half-gap);
      badges.push({i,waiting,hot,label,caps,keyWidth,extra,width,half,cx,body,preferred:body.top-tall-gap,x:cx});
    }
    if(badges.length===2){
      const [a,b]=badges[0].cx<=badges[1].cx?badges:[badges[1],badges[0]];
      const overlap=a.cx+a.half+gap-b.cx+b.half;
      if(overlap>0&&Math.abs(a.preferred-b.preferred)<tall+gap){
        const seam=clamp(a.cx+a.half+gap*.5-overlap*.5,left+a.width+1.5*gap,right-b.width-1.5*gap);
        a.x=seam-a.half-gap*.5;
        b.x=seam+b.half+gap*.5;
      }
    }
    for(const {i,waiting,hot,label,caps,keyWidth,extra,width,half,cx,body,preferred,x:aim} of badges){
      const tint=roles[i],side=aim===cx?(i===0?-1:1):Math.sign(aim-cx);
      const mid=(body.top+body.bottom)*.5,targetY=body.bottom+gap;
      const last=bottom-tall-13*k;
      let winner=null,score=Infinity;
      function tryColumn(x,avoid=obstacles){
        if(x<left+half+gap||x>right-half-gap)return;
        const l=x-half,r=x+half, floor=Math.max(top+8,window.Hell3D.hudFloor(ctx,l,r)+gap);
        const nearby=avoid.filter(b=>r+gap>b.left+.001&&l-gap<b.right-.001);
        const rows=[preferred,targetY,mid-tall*.5,floor,last,...nearby.flatMap(b=>[b.top-gap-tall,b.bottom+gap])];
        for(const y of rows){
          if(y<floor||y>last)continue;
          if(nearby.some(b=>y+tall>b.top-gap+.001&&y<b.bottom+gap-.001))continue;
          const dx=x-aim,dy=y-preferred;
          const cost=Math.hypot(dx*.93,dy*.84)+(y>preferred+1?8:0)+(dx*side<0?11:0);
          if(cost<score){winner={x,y};score=cost;}
        }
      }
      tryColumn(aim);
      if(score>1){
        if(aim!==cx)tryColumn(cx);
        for(const b of obstacles){tryColumn(b.left-gap-half);tryColumn(b.right+gap+half);}
        for(const dx of [width*.36,width*.70,width]){tryColumn(cx+dx);tryColumn(cx-dx);}
        tryColumn(left+half+gap);tryColumn(right-half-gap);
      }
      if(!winner)for(const x of [aim,left+half+gap,right-half-gap])tryColumn(x,placed);
      if(!winner)continue;
      const center=winner.x,row=winner.y,l=center-half,m=row+tall*.5;
      const box={left:l,right:l+width,top:row,bottom:row+tall};
      obstacles.push(box);placed.push(box);
      ctx.globalAlpha=waiting?.84:1;
      const edge=hot?'#fffcce':tint;
      if(Math.abs(center-cx)<half-5*k&&Math.abs(row-preferred)<3*k){
        ctx.beginPath();ctx.moveTo(cx-6*k,row+tall-2*k);ctx.lineTo(cx,row+tall+5*k);ctx.lineTo(cx+6*k,row+tall-2*k);
        ctx.fillStyle=edge;ctx.fill();
      }
      stamp(l,row+2*k,width,tall,8*k,'#0d071b78');
      stamp(l,row,width,tall,8*k,hot?'#74354e':'#21172cf5',edge,hot?2:1.25);
      ctx.fillStyle=tint;ctx.font='900 '+(12.6*k)+'px'+font;ctx.fillText((i+1)+'P',l+14*k,m+.5*k);
      const x0=l+26*k;
      let xk=x0;
      for(const [j,cap] of caps.entries()){
        const w=cap.width,down=cap.down,fill=waiting?'#342943':hot?'#fff0ba':down?'#fffbec':tint;
        if(j){
          ctx.fillStyle=tint;ctx.font='900 '+(11*k)+'px'+font;
          ctx.fillText('+',xk-keyGap/2,m);
        }
        if(!waiting&&!down)stamp(xk,row+5*k,w,22*k,5*k,i?'#428577':'#a3653a');
        stamp(xk,row+(down?6:3)*k,w,waiting?23*k:20*k,5*k,fill,waiting?tint:down?tint:null,down?1.35:1);
        if(down&&!hot){
          ctx.fillStyle=i?'#20887b':'#a35e22';
          ctx.fillRect(xk+5*k,row+23*k,w-10*k,1.55*k);
        }
        ctx.fillStyle=waiting?tint:'#1a1926';ctx.font='900 '+(14.4*k)+'px'+font;
        ctx.fillText(cap.text,xk+w/2,m+(waiting?0:down?.89:-1.63)*k,w-4*k);
        xk+=w+keyGap;
      }
      if(waiting){
        const h=x0+keyWidth+11*k;
        ctx.lineWidth=1.5*k;ctx.strokeStyle=tint;ctx.beginPath();ctx.arc(h,m,5.9*k,0,TAU);ctx.stroke();
        ctx.beginPath();ctx.moveTo(h,m-3.6*k);ctx.lineTo(h,m);ctx.lineTo(h+2.5*k,m+1.3*k);ctx.stroke();
      }else if(label){
        ctx.fillStyle=hot?'#fffee7':c.cream;ctx.font='900 '+(13*k)+'px'+font;
        ctx.fillText(label,x0+keyWidth+extra*.5+1.5*k,m+.4*k);
      }
    }
    ctx.restore();
  }

  function seatGuides(ctx,scene,poses,prompts,markers=[]){
    const bounds=window.Hell3D.playfieldBounds(ctx),k=textScale(ctx,bounds);
    const cx=(bounds.left+bounds.right)*.5;
    badges(ctx,scene,poses,prompts,k,markers.concat([{left:cx-61*k,right:cx+61*k,top:bounds.bottom-58*k,bottom:bounds.bottom}]));
  }

  // ───────────── 마녀 결계 쐐기판 ─────────────
  // The witch maps a branch arena's walkable span (165..795 × 180..455 px) onto its wedge floor (x ±3.76, z 4.29..6.39);
  // this frame scales a whole room scene onto that same floor so props line up with the heroes.
  const wedgeFloor=.40;
  const wedgeFrame=Object.freeze({x:0,y:wedgeFloor+.01,z:4.29+(315-180)*2.10/275,sx:50*654/87/630,sy:.5,sz:50*2.10/275});
  const toWedge=([x,y,z])=>[x*wedgeFrame.sx,wedgeFrame.y+y*wedgeFrame.sy,wedgeFrame.z+z*wedgeFrame.sz];
  const focusPoint={
    magnetCrane:s=>W([s.chickX,s.chickY],.62),ghostDrum:s=>W([s.mallet,315],.7),
    duckParade:s=>W([s.goal,326],.7),cakeFlight:s=>W([s.cakeX,s.cakeY],.7),
    barrelBlast:s=>{const g=s.gates[s.target];return W([g.x,g.y],1);},
    lanternLabyrinth:s=>{const core=s.cores.find(k=>k.cutAt==null)??s.cores[0];return W([core.x,core.y],1);},
    shieldVolley:s=>{const t=s.turrets[s.active]??s.turrets[0];return W([t.x,t.y],1.3);},
    ghostTether:s=>{const [a,b]=s.actors;return W([(a.x+b.x)/2,(a.y+b.y)/2],1);},
    steamSluice:s=>{const b=s.bolts.find(k=>!k.cut)??s.bolts[0];return W([b.x,b.y],.95);},
    sledGale:s=>{const r=s.rings[s.next]??s.rings.at(-1);return W([r.x,r.y],.8);},
  };
  function drawSector(scene,branchId,data,active,time,add=()=>{}){
    const room=scenes[branchId], live=!!active&&!data.cleared&&data.state.done==null;
    scene.ink.group(wedgeFrame,()=>{
      room(scene,{...data,branchId},live,add,true);
      if(live){
        spots(scene.ink,branchId,data.state,data.prompts??[],add,time,reduced());
        notices(data.state,add,reduced());
      }
    });
    return toWedge(focusPoint[branchId](data.state));
  }
  // Screen-space light pools for the labyrinth veil, for a sector turned by `angle` on the witch's rotor.
  function sectorLights(scene,data,angle){
    let lights=[];
    scene.ink.group({ry:angle},()=>scene.ink.group(wedgeFrame,()=>{
      const a=data.state.actors[0], [x,,z]=W([a.x,a.y]);
      lights=lanternLights(scene,data,[{x,z}],p=>scene.ink.point(p));
    }));
    return lights;
  }

  // Reuse these exact shapes in the native preview, including the markers and mascots.
  function tower(d,x,z,eye){
    d.tube([x,0,z],[x,.5,z],.78,.7,c.slate,12);
    d.tube([x,.5,z],[x,1.95,z],.62,.54,'#5a5368',12);
    d.ring(x,1.95,z,.58,.07,c.bevel,'xz',16);
    for(let k=0;k<6;k++){const a=k*TAU/6;d.box(x+Math.cos(a)*.5,2.1,z+Math.sin(a)*.5,.22,.26,.22,c.bevel,0,a,0);}
    d.ball(...eye,.31,.31,.31,c.ink,1);
  }
  function malletBody(d,p){
    d.tube([p-.96,.66,.1],[p,.66,.1],.072,.096,c.oak,9);
    d.ball(p,.66,.1,.32,.31,.31,'#f8a849',1);
    d.ring(p-.12,.66,.1,.28,.04,glow(c.cream),'yz',12);
  }
  function pancake(d,cake,landed){
    d.tube([0,-.12,0],[0,.08,0],.62,.6,cake,18);
    d.ring(0,-.02,0,.605,.029,c.cream,'xz',18);
    d.tube([0,.08,0],[0,.098,0],.37,.36,'#c67637',12);
    d.box(0,.15,0,.32,.09,.3,'#ffef91',0,.26);
    for(const u of [-1,1]){
      d.ball(u*.34,.137,-.09,.094,.101,.092,'#58429b',0);
      if(landed)d.ball(u*.26,.142,.18,.112,.117,.104,'#ea4167',1);
    }
  }
  function collectProps(save){
    save('prop_mallet',scene=>scene.ink.group({y:-.66,z:-.1},()=>malletBody(scene.ink,0)));
    save('prop_pancake',scene=>pancake(scene.ink,'#ffb44d',true));
    save('prop_ghost',scene=>ghostBody(scene.ink,[0,0,0],1,c.mint,c.lilac,c.ink,false));
    save('prop_imp',scene=>ghostBody(scene.ink,[0,0,0],1,c.rose,c.amber,c.ink,true));
    save('prop_sled',scene=>sled(scene.ink,[0,0,0],Math.PI/2,1.65));
    save('prop_eye',scene=>tower(scene.ink,0,0,[0,1.3,.58]));
    save('prop_crystal',scene=>gem(scene.ink,[0,0,0],.37,glow('#ffffff',.8)));
    save('prop_hoop',scene=>scene.ink.ring(0,0,0,.74,.07,glow('#ffffff',.85),'xz',24));
    save('chick',scene=>mascot(scene.ink,0,0,0,0,true));
    save('duck',scene=>mascot(scene.ink,0,0,0,0,false));
    save('plate',scene=>tray(scene.ink,0,0,.15,c.gold,0,false));
    for(const id of Object.keys(booths))save('backdrop_'+id,scene=>walls(scene.ink,id,{needed:3,complete:0},0,true));
  }
  function registerSuccess(install){
    const entries=install({W,c,roles,glow,unit,smooth,breathe,contact,reduced,poseFor,stamp,arc,disc,floorRing,gem,spark,shards,luckyStar,guide});
    for(const [id,{scene,focus,colors,...look}] of Object.entries(entries)){
      scenes[id]=scene;focusPoint[id]=focus;booths[id]=colors;settings[id]=look;
    }
  }
  window.HellBranchGames3D=Object.freeze({registerSuccess,draw,drawDemo,drawSector,sectorLights,collectProps,guide:seatGuides,guideKey,guideCaps,teamLine,directKey,boardKeys});
})();
