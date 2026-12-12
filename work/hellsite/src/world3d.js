/* Each chamber is a small illuminated stage, built in the same world as its actors. */
(() => {
  'use strict';
  const TAU=Math.PI*2;
  const palettes={
    vault:['#282032','#956843','#52414b','#66505a','#d89b54'],forge:['#321d2d','#bb5e44','#493942','#61474a','#ed9850'],
    rail:['#192537','#537b7c','#49414a','#5a5052','#c99561'],hall:['#1e3646','#678f94','#385263','#506874','#d8b67b'],
    stage:['#321528','#ad5b50','#714536','#855442','#e4b15d'],bridge:['#4a2833','#d57c55','#725344','#886347','#d3a66c'],
    crypt:['#252134','#7c637f','#4a4053','#594c61','#ab966b'],banquet:['#332131','#b67751','#634537','#805944','#e0aa68'],
    tower:['#282a44','#9d8497','#595463','#70616c','#d7ae72'],rift:['#211c38','#75568a','#48415f','#595275','#9f9dd4'],
    throne:['#281a30','#ba6c50','#5b424d','#6d4f52','#e6ad60'],market:['#352432','#96684d','#715344','#845c49','#d9ae73'],
    roost:['#263b42','#787a70','#50585a','#62645f','#b59c74'],
    orchard:['#382835','#966c5c','#624b43','#73574b','#b1986b'],
    nursery:['#3d3a43','#cf9b70','#695755','#79685c','#be9a69'],
    archive:['#292a34','#72636a','#4d424a','#594b4e','#a88a64'],
    tailor:['#303440','#797179','#52474f','#65565a','#ac956e'],
    'moon-chapel':['#211932','#433756','#332845','#564169','#bc906a'],
    transparent:['#000000','#211b2b','#000000','#000000','#000000']
  };
  const families={'rail-side':'rail','kitchen-lift':'banquet','demo-prison':'crypt'};
  function palette(id){const [sky,mist,stone,light,trim]=palettes[families[id]||id]||palettes.throne;return {sky,mist,stone,light,trim,transparent:id==='transparent'}}
  function prism(d,x,y,z,r0,r1,h,c,n=8){d.tube([x,y,z],[x,y+h,z],r0,r1,c,n)}
  const glow=c=>({color:c,emissive:.85});
  // Lead ground, lower lights, side lights, crown, paired central facets, jewel.
  const glazing={
    vault:['#302b36','#566963','#805862','#92715b','#6c9a8b','#50756d','#d9ae72'],
    forge:['#372a35','#794b48','#985545','#aa7352','#bd794c','#955947','#e4b677'],
    banquet:['#362b37','#7f5361','#7a795d','#a17c57','#9a7164','#b78568','#dfba83'],
    hall:['#2d3944','#476e79','#5c9997','#789caa','#86b6a9','#61918d','#dad4ac'],
    crypt:['#2d2a3b','#5e5977','#6f7286','#86627c','#818ba0','#65738c','#c3a988'],
    tower:['#302c3c','#606981','#907163','#a18271','#b2986a','#8c795d','#e5bd76'],
    market:['#3c2b35','#6d8074','#9d6d5e','#ac8158','#7c9a80','#69876f','#edc47d'],
    throne:['#342833','#7d4e5b','#95534f','#8d6f63','#66978d','#4b7774','#e0b777']
  };
  function arch(d,x,z,width,height,p,glass){
    const w=width/2,knee=height*.57;
    const outline=[[x-w,.07,z],[x-w,knee,z],[x-w*.88,height*.72,z],[x-w*.55,height*.88,z],[x,height,z],[x+w*.55,height*.88,z],[x+w*.88,height*.72,z],[x+w,knee,z],[x+w,.07,z]];
    d.mesh(outline.map(v=>[v[0],v[1],v[2]-.11]),[Array.from({length:9},(_,i)=>i)],glass[0]);
    function pane(points,color,layer=0){
      const cx=points.reduce((sum,v)=>sum+v[0],0)/points.length;
      const cy=points.reduce((sum,v)=>sum+v[1],0)/points.length;
      const vertices=points.map(([u,v])=>[x+w*(cx+(u-cx)*.94),height*(cy+(v-cy)*.95),z-.085+layer*.018]);
      d.mesh(vertices,[vertices.map((_,i)=>i)],{color,emissive:.19});
    }
    for(const side of [-1,1]){
      pane([[0,.218],[side*.81,.218],[side*.81,.43],[0,.355]],glass[1]);
      pane([[0,.355],[side*.81,.43],[side*.42,.603]],glass[2]);
      pane([[side*.81,.43],[side*.825,.607],[side*.62,.75],[side*.42,.603]],glass[3]);
      pane([[side*.42,.603],[side*.62,.75],[side*.355,.84],[0,.858]],glass[2]);
      pane([[side*.355,.84],[0,.935],[0,.858]],glass[3]);
      pane([[0,.355],[side*.42,.603],[0,.858]],side<0?glass[4]:glass[5]);
    }
    pane([[0,.498],[-.17,.603],[0,.707],[.17,.603]],glass[6],1);
    pane([[0,.552],[-.079,.603],[0,.656],[.079,.603]],glass[0],2);
    d.line(outline,width*.073,p.light,6);
    d.line(outline.map(v=>[x+(v[0]-x)*.91,v[1]*.956,v[2]+.06]),width*.021,p.trim,6);
    // Cut limestone voussoirs follow the arch spring. Narrow gaps reveal mortar.
    for(let j=1;j<7;j++){
      const a=outline[j],b=outline[j+1];
      const point=(t,k,depth)=>[x+((a[0]+(b[0]-a[0])*t)-x)*k,knee*.66+((a[1]+(b[1]-a[1])*t)-knee*.66)*k,z+depth];
      const face=[point(.055,.994,.181),point(.945,.994,.181),point(.945,1.097,.202),point(.055,1.097,.202)];
      d.mesh(face,[[0,1,2,3]],j%2?p.light:p.stone);
    }
    d.mesh([[x-w*.12,height-.035,z+.213],[x,height+.125,z+.23],[x+w*.12,height-.035,z+.213],[x,height-.21,z+.23]],[[0,1,3],[1,2,3]],p.trim);
  }
  function pillar(d,x,z,h,p){
    prism(d,x,-.05,z,.64,.64,.31,p.stone);prism(d,x,.24,z,.6,.38,.3,p.light);
    prism(d,x,.53,z,.37,.31,h-.9,p.stone);prism(d,x,h-.41,z,.34,.64,.28,p.light);
    prism(d,x,.61,z,.39,.38,.065,p.trim);prism(d,x,h-.52,z,.36,.38,.085,p.trim);
    d.box(x,h-.04,z,1.02,.26,.98,p.stone);
  }
  function pennant(d,x,y,z,w,h,c,edging){
    const v=[[x-w/2,y,z],[x+w/2,y,z],[x+w/2,y-h*.77,z+.09],[x,y-h,z+.15],[x-w/2,y-h*.75,z+.09],[x-.07,y-h*.45,z+.22]];
    d.mesh(v,[[0,1,5],[1,2,5],[2,3,5],[3,4,5],[4,0,5]],c);
    d.line([v[4],v[3],v[2]],.025,edging,5);d.line([v[0],v[1]],.06,edging);
    d.mesh([[x,y-.3,z+.12],[x+w*.14,y-h*.39,z+.21],[x,y-h*.56,z+.21],[x-w*.14,y-h*.39,z+.21]],[[0,1,2,3]],edging);
  }
  function flame(d,x,y,z,size){
    d.group({x,y,z,sx:size,sy:size,sz:size},()=>{
      prism(d,0,0,0,.44,.65,.31,'#725242');prism(d,0,.24,0,.64,.61,.08,'#ebb45f');
      d.ball(0,.48,0,.38,.33,.34,glow('#ec6a34'));
      d.tube([-.03,.45,0],[.17,1.3,-.02],.35,0,glow('#ffae45'),7);
      d.tube([-.11,.40,.18],[-.22,.97,.14],.2,0,glow('#ffe69c'),6);
    });
  }
  function gear(d,x,y,z,r,c,angle=0){
    d.group({x,y,z,rz:angle},()=>{
      d.tube([0,0,-.1],[0,0,.1],r*.76,r*.76,c,16);
      for(let i=0;i<10;i++){const a=i*TAU/10;d.box(Math.cos(a)*r*.81,Math.sin(a)*r*.81,0,r*.36,r*.25,.22,c,0,0,a);}
      d.tube([0,0,.105],[0,0,.13],r*.54,r*.53,'#403746',14);d.tube([0,0,.14],[0,0,.19],r*.19,r*.17,'#e0b174',9);
    });
  }
  function slab(d,p,wood=false){
    d.box(0,-.49,0,20.4,.9,12.6,'#302837');d.box(0,-.53,0,20.52,.09,12.72,p.trim);
    d.box(0,-.18,0,20.55,.22,12.73,p.stone);d.box(0,-.085,0,20.6,.05,12.78,p.trim);
    const rows=wood?11:7,sz=12.48/rows;
    for(let j=0;j<rows;j++){
      const count=wood?4:8,sx=20/count;
      for(let i=0;i<count;i++)d.box(-10+(i+.5)*sx,-.048,-6.24+(j+.5)*sz,sx-.024,.092,sz-.025,(i*17+j*29)%7<3?p.light:p.stone);
    }
    for(const x of [-9.72,9.72])d.box(x,.004,0,.025,.008,12.2,p.trim);
    for(const z of [-5.92,5.92])d.box(0,.004,z,19.5,.008,.025,p.trim);
    for(const x of [-8,-4,0,4,8])for(const z of [-6.37,6.37])d.ball(x,-.38,z,.12,.12,.055,p.trim,0);
  }
  function gallery(d,p,id){
    d.box(0,2.4,-7.18,23,5.8,.62,p.stone);
    d.box(0,.51,-6.58,22,1,.8,p.light);d.box(0,.98,-6.44,22,.09,.66,p.trim);
    for(const x of [-8,-4,0,4,8]){
      arch(d,x,-6.57,2.65,4.88,p,glazing[id]||glazing.throne);
      d.box(x,1.02,-6.34,2.99,.24,.64,p.stone);
    }
    for(const x of [-10,-6,-2,2,6,10])pillar(d,x,-6.44,5.2,p);
    for(const x of [-6,6]){
      d.box(x,2.76,-6.025,.23,.58,.12,'#524044');
      d.line([[x,2.58,-5.97],[x,2.7,-5.70],[x,2.89,-5.66]],.049,p.trim,5);
      flame(d,x,2.87,-5.66,.41);
    }
    d.box(0,5.4,-6.7,22.5,.43,1,p.stone);d.box(0,5.23,-6.33,22.6,.095,.37,p.trim);
  }
  function farPeaks(d,p,magic=false){
    for(let i=0;i<21;i++){
      const x=(i-10)*2.6,z=-15-(i%4)*4,h=4+((i*13)%9),r=2.2+(i%3)*.72;
      d.tube([x,-3,z],[x+(i%3-1)*1.3,h,z+.65],r,0,i%3?p.stone:p.light,5);
      if(magic&&i%2===0)d.tube([x+1,.5,z+2],[x+1.6,h*.78,z+2.3],.54,0,glow('#b68bdb'),5);
    }
  }
  function furnace(d,x,z,p){
    d.box(x,1.15,z,4.1,2.3,2.1,'#45323c');d.box(x,2.45,z,4.5,.48,2.3,p.light);
    d.box(x,1.05,z+1.07,3.16,1.67,.09,glow('#f48235'));
    for(let i=-3;i<=3;i++)d.box(x+i*.49,1.02,z+1.14,.105,1.71,.11,'#442b30');
    d.box(x,1.23,z+1.15,3.4,.1,.1,'#6e4540');d.box(x,.46,z+1.16,3.4,.14,.12,'#a56e4e');
    for(const sign of [-1,1])for(let row=0;row<5;row++){
      d.box(x+sign*1.83,.27+row*.37,z+1.071,.36,.335,.14,row%2?'#73514d':'#855b4d');
    }
    for(let i=-3;i<=3;i++)d.box(x+i*.55,2.10,z+1.086,.51,.24,.16,i%2?'#865e4e':'#9d6d52');
    prism(d,x,2.6,z,.73,.53,2.2,'#69463e');prism(d,x,3.31,z,.73,.72,.13,p.trim);
  }
  // Workshop scenery stays behind the performers and is cached with the floor.
  function workshop(d,id,p){
    if(id==='roost'){
      farPeaks(d,p);d.ball(2.1,5.15,-14,.90,.90,.33,{color:'#bdc9ae',emissive:.63},2);
      for(const sign of [-1,1])for(let j=0;j<6;j++){
        const x=sign*(4.2+j*.92),z=-6.4-.58*(j%3),h=3.9+j*.43;
        d.tube([x,.05,z],[x+sign*.39,h,z-.28],.95,.53,j%2?'#53545b':'#464c53',6);
        d.tube([x-sign*.35,.07,z+.39],[x-sign*.67,.65+j*.09,z+.67],.35,.04,'#6f7a78',5);
      }
      for(let j=-6;j<=6;j++){const z=-8.2+(j%3)*.24;
        d.tube([j*1.07,6.2,z],[j*1.07-.08,5.08-.30*Math.cos(j*2),z+.10],.43,0,'#4c535a',5);}
      return;
    }
    if(id==='nursery'){
      farPeaks(d,p);d.ball(-2.8,4.3,-13,1.68,1.68,.37,{color:'#e1b885',emissive:.57},2);
      for(const z of [-6,-9]){d.line([[-7,.1,z],[-6.5,2.9,z],[-4.2,5.2,z],[0,6.35,z],[4.2,5.2,z],[6.5,2.9,z],[7,.1,z]],.10,p.trim,8);}
      for(const x of [-7,-5,5,7]){d.line([[x,.06,-5.55],[x,1.2,-5.55]],.076,p.light,7);}
      d.line([[-7,1.1,-5.55],[7,1.1,-5.55]],.065,p.trim,6);
      for(const sign of [-1,1]){const x=sign*5.37;
        d.tube([x,.04,-4.82],[x,.98,-4.82],.43,.24,p.light,8);
        d.tube([x,.94,-4.82],[x,1.13,-4.82],.48,.66,p.trim,12);
        for(let j=0;j<7;j++){const a=j*2.37;d.line([[x+Math.cos(a)*.6,1.23,-4.82+Math.sin(a)*.38],[x,1.12,-4.82],[x+Math.cos(a+2)*.57,1.29,-4.82+Math.sin(a+2)*.41]],.035,'#99735a',5);}
      }
      return;
    }
    const wood='#574447';
    d.box(0,2.7,-7.52,23,6.8,.40,wood);
    for(const x of [-8,-4,0,4,8]){d.box(x,2.8,-7.20,.13,5.7,.14,p.light);}
    if(id==='archive'){
      for(const sign of [-1,1]){
        const cx=sign*4.7;
        for(const y of [1.05,2.42,3.79]){
          d.box(cx,y,-5.92,3.45,.12,.86,'#786157');
          for(let j=0;j<3;j++){
            const x=cx+(j-1)*1.06;
            d.tube([x,y+.49,-5.97],[x,y+.49,-5.88],.48,.48,'#36333c',24);
            d.ring(x,y+.49,-5.87,.32,.012,'#635958','xy',20);
            d.tube([x,y+.49,-5.866],[x,y+.49,-5.85],.14,.14,j%2?'#8d7b65':'#798986',12);
          }
        }
      }
      for(let j=-3;j<=3;j++){const h=2.5+Math.abs(j)*.34;
        d.tube([j*.33,1.1,-6.60],[j*.33,h+1,-6.60],.105,.105,'#8f7d6b',8);}
      return;
    }
    if(id==='tailor'){
      for(const sign of [-1,1])for(let j=0;j<3;j++){
        const x=sign*(3.1+j*1.2);pennant(d,x,4.5+(j%2)*.24,-6.55,.86,1.52+j*.16,['#64526c','#577374','#926359'][j],p.trim);
        const c=['#6f8885','#93747e','#918462'][j];prism(d,x,.06,-5.76,.55,.55,.15,wood,12);
        prism(d,x,.21,-5.76,.39,.39,.82,c,14);prism(d,x,1.03,-5.76,.55,.54,.11,wood,12);
        for(let k=0;k<4;k++)d.ring(x,.3+k*.18,-5.76,.393,.012,'#b09885','xz',16);
      }
      return;
    }
    for(const sign of [-1,1]){
      const cx=sign*4.86;d.box(cx,2.22,-6.55,3.23,.14,1.05,wood);
      d.box(cx,2.9,-7.11,3.36,1.4,.11,'#685051');
      for(const y of [.22,2.37]){
        d.box(cx,y+.32,-5.96,3.31,.64,.64,'#775745');
        for(let j=-2;j<=2;j++){
          const x=cx+j*.54;d.ball(x,y+.68,-5.86,.27,.26,.24,j%2?'#96705b':'#987961',1);
          d.tube([x,y+.87,-5.87],[x+.03,y+1.01,-5.88],.026,.015,'#524536',5);
        }
        for(const h of [.19,.44])d.box(cx,y+h,-5.55,3.37,.13,.09,'#907253');
      }
    }
    d.box(0,4.12,-6.68,15,.19,.34,p.light);
  }
  // Shared transformation / restoration stage. Everything behind the actors is immutable and cached.
  function moonChapel(d){
    const p=palette('moon-chapel'),brass='#ad7c5b',ink='#211732';
    const glass=['#231b3b','#352e57','#473261','#613b79','#574b8b','#414574','#b99077'];
    d.box(0,2.9,-5.6,24,7.8,.34,ink);
    d.box(0,-.2,0,24,.32,16,ink);
    for(let i=-8;i<=8;i++)for(let k=-4;k<=3;k++){
      d.box(i*1.34,-.067,k*1.34,1.332,.1,1.332,(i+k)%2?'#332740':'#3b2c4a');
    }
    d.box(0,.25,-4.73,22,.77,.95,p.stone);
    d.box(0,.68,-4.73,22,.09,1,p.light);
    d.box(0,.55,-4.21,22,.033,.09,p.trim);
    for(const side of [-1,1]){
      for(const u of [2.65,5.85,9.05]){
        arch(d,side*(u+1.61),-5.12,2.45,5,p,glass);
        pillar(d,side*u,-4.82,5.77,p);
        pennant(d,side*u,4.67,-4.4,.79,2.57,side<0?'#613451':'#285462',p.trim);
      }
      for(const k of [0,1,2]){
        const x=side*(4.91-k*.42),z=-3.83+.03*k,h=[1.13,.88,.74][k];
        prism(d,x,0,z,.133,.11,h,p.light);
        prism(d,x,h-.057,z,.144,.14,.065,brass);
        prism(d,x,h,z,.08,.077,.13,'#ffddb8');
        flame(d,x,h+.095,z,.157);
      }
      d.box(side*1.82,2.63,-5.27,.08,5.21,.17,p.light);
    }
    const disk=(r,z,col)=>d.tube([0,2.99,z-.065],[0,2.99,z],r,r,col,48);
    disk(1.91,-5.16,p.light);disk(1.83,-5.02,'#46335d');
    for(const r of [1.74,1.52,.94])d.ring(0,2.99,-4.95,r,r===1.74?.035:.014,brass,'xy',48);
    for(let k=0;k<12;k++){
      const a=TAU*k/12;
      d.group({x:Math.cos(a)*1.27,y:2.99+Math.sin(a)*1.27,z:-4.96,rz:a},()=>{
        d.box(0,0,0,.34,.34,.08,k%3?'#654473':'#886395',0,0,.78);
        d.box(0,0,.05,.116,.116,.06,k%3?brass:'#dbb67d',0,0,.78);
      });
    }
    disk(.78,-4.86,{color:'#cdabff',emissive:.32});
    d.tube([.21,3.14,-4.8],[.21,3.14,-4.76],.67,.67,'#433061',40);
    prism(d,0,-.019,0,3.99,3.96,.068,'#433055',36);
    d.ring(0,.051,0,3.885,.035,brass,'xz',48);
    d.ring(0,.05,0,3.737,.012,'#987058','xz',48);
    for(let i=0;i<24;i++){
      const a=TAU*i/24;
      d.box(3.54*Math.cos(a),.052,3.54*Math.sin(a),.14,.012,.14,i%3?brass:'#ebc17d',0,.785-a);
    }
  }

  function build(d,id){
    if(id==='moon-chapel'){moonChapel(d);return;}
    if(id==='witch-rotor'){window.HellDemoWitch3D.buildEnvironment(d);return;}
    if(id==='transparent'||id==='rail-side')return;
    if(id==='kitchen-lift'){window.HellLift3D.shaft(d);return;}
    if(id==='demo-prison'){build(d,'crypt');window.HellDemoPrison3D.room(d);return;}
    const p=palette(id);
    if(id==='bridge'){
      farPeaks(d,p);d.box(0,-2.95,-3,51,.08,43,glow('#bb4d39'));
      // Distant aqueduct seen across the gorge, entirely beyond the play surface.
      d.box(0,3.17,-12.4,27,.37,.95,'#725452');
      for(let i=-3;i<=3;i++)d.box(i*4,0,-12.4,.68,6.4,.92,'#614750');
      for(let i=-3;i<3;i++){
        const x=i*4;
        d.line([[x,1.72,-12.02],[x+.48,2.29,-12.02],[x+1.16,2.77,-12.02],[x+2,3.01,-12.02],[x+2.84,2.77,-12.02],[x+3.52,2.29,-12.02],[x+4,1.72,-12.02]],.16,'#896556',5);
      }
      for(let i=0;i<27;i++)d.box(-9.7+i*.75,-.095,0,.71,.19,10.2,i%4===0?p.light:p.stone,0,0,.012*Math.sin(i));
      for(const x of [-9.75,-6.5,-3.25,0,3.25,6.5,9.75]){
        d.box(x,.55,-5.05,.16,1.3,.16,'#513d38');d.ball(x,1.2,-5.05,.13,.13,.13,p.trim,0);
        if(x<9.7)d.line([[x,1.08,-5.05],[x+1.62,.78,-5.05],[x+3.25,1.08,-5.05]],.055,'#bf9867');
      }return;
    }
    slab(d,p,['rail','stage','tower','banquet','market','orchard','tailor','archive'].includes(id));
    if(['roost','orchard','nursery','archive','tailor'].includes(id)){workshop(d,id,p);return;}
    if(id==='rift'){
      farPeaks(d,p,true);d.ring(0,3.7,-9,3.5,.19,p.trim,'xy',48);d.ring(0,3.7,-9.11,3.11,.065,glow('#a990ef'),'xy',48);
      for(let i=0;i<11;i++){const a=TAU*i/11;d.ball(Math.cos(a)*3.39,3.7+Math.sin(a)*3.39,-8.7,.22,.36,.15,glow(i%2?'#ba83e0':'#59cecf'),0);}
      // A copper seal set into the perimeter flags the edge of the ritual chamber from above.
      for(const side of [-1,1]){
        const z=side*4.85;
        d.box(0,.017,z,15.9,.028,.48,'#48405c');
        for(const off of [-.21,.21])d.box(0,.036,z+off,15.72,.018,.022,'#947389');
        for(let j=-6;j<=6;j++){
          const x=j*1.14;
          d.mesh([[x,.048,z-.11],[x+.22,.048,z],[x,.048,z+.11],[x-.22,.048,z]],[[0,1,2,3]],j%2?'#896e91':'#987f83');
        }
        const x=side*8.91;
        for(const cz of [-3.3,.25,3.45]){
          prism(d,x,.02,cz,.67,.54,.32,'#55465e',6);
          d.tube([x,.31,cz],[x+side*.23,1.37,cz+.18],.33,.025,glow('#927ba6'),5);
          d.tube([x-side*.30,.05,cz+.13],[x-side*.43,.85,cz+.22],.20,.018,'#598e90',5);
        }
      }
    }else if(id==='rail'){
      farPeaks(d,p);for(const z of [-7,-11,-15]){
        for(const x of [-7.8,7.8]){d.box(x,1.85,z,.64,4.4,.63,'#5d443b',0,0,-Math.sign(x)*.1);flame(d,x*.92,2.9,z,.44);
          d.line([[x*.995,2.56,z-.03],[x*.77,4.05,z-.03]],.16,'#966d4f',5);}
        d.box(0,4.12,z,16.6,.5,.7,'#8f674a');d.box(0,3.91,z,16.45,.09,.72,'#bd9366');
      }
      for(const x of [-9,9])for(let k=0;k<5;k++)d.ball(x+(k%2)*.55,-.4,-5+k*1.8,.7+(k%3)*.25,.72+(k%2)*.35,1.1,p.light,0);
    }else if(id==='forge'||id==='banquet'){
      gallery(d,p,id);for(const x of [-6,6])furnace(d,x,-6.4,p);
      if(id==='forge'){gear(d,-2.4,3.1,-6.22,1.03,'#af8153');gear(d,2.6,2.57,-6.18,.76,'#ae744c',.22);}
      else{for(const x of [-8,-3,3,8]){d.box(x,3.97,-5.87,1.7,.1,.65,p.trim);for(let i=-1;i<=1;i++)d.ball(x+i*.43,4.24,-5.88,.18,.26,.17,i%2?'#a98060':'#80aaa2',0);}}
    }else if(id==='stage'){
      d.box(0,2.85,-7.1,23,6.9,.4,'#542c3c');d.box(0,.29,-6.28,17,.47,1.35,'#714b42');
      for(let i=-13;i<=13;i++){const x=i*.8,side=Math.abs(i)/13,h=1.05+side**2*4.4;
        d.tube([x,6.2-h,-6.48+Math.cos(i)*.12],[x,6.4,-6.65],.51,.51,i%2?'#9c3f45':'#7c3240',7);
        d.ball(x,6.2-h,-6.43,.49,.12,.38,p.trim,0);}
      for(const x of [-9.6,9.6]){pillar(d,x,-5.54,5.6,p);flame(d,x,.68,-2,1)}
    }else if(id==='tower'){
      gallery(d,p,id);for(const [x,y,r] of [[-6,3.1,1.6],[-3.5,2.5,1],[4.1,3,1.4],[6.5,2,.94]])gear(d,x,y,-6.05,r,p.trim,x*.3);
      d.tube([0,3.0,-6.25],[0,3.0,-5.94],1.67,1.67,'#d5ae75',24);
      for(let k=0;k<12;k++){const a=k*TAU/12;d.box(Math.sin(a)*1.4,3+Math.cos(a)*1.4,-5.89,.085,.24,.08,'#534354',0,0,-a);}
      d.line([[0,4.1,-5.8],[0,3,-5.8],[.72,3.41,-5.8]],.065,'#453c45');
    }else if(id==='vault'){
      gallery(d,p,id);d.tube([0,2.1,-6.2],[0,2.1,-5.92],2.12,2.12,'#b48554',24);
      gear(d,0,2.1,-5.76,1.7,'#e3b26c',.16);for(const x of [-8,-6,6,8])for(let i=0;i<4;i++)prism(d,x+i*.26,.04,-5.3+Math.sin(i)*.22,.31,.31,.15*(1+(i+2)%4),i%2?p.trim:'#cf9a4e',12);
    }else if(id==='crypt'){
      gallery(d,p,id);for(const x of [-8,-4,0,4,8]){d.box(x,.45,-5.85,1.9,.82,.86,'#66556d');d.box(x,.9,-5.85,2.1,.17,1,p.light);
        for(let j=0;j<2;j++){prism(d,x+.49*j,1.02,-5.73,.09,.09,.34+j*.12,'#e2c8a1');d.ball(x+.49*j,1.46+j*.12,-5.73,.067,.13,.07,glow('#ffc979'),0);}}
    }else if(id==='hall'){
      gallery(d,p,id);
    }else{
      gallery(d,p,id);
      for(const x of [-8,-4,4,8]){pennant(d,x,4.8,-6.09,1.66,3.1,x<0?'#9c3642':'#3b7f7b',p.trim);flame(d,x,.24,-5.15,.78);}
      for(let i=0;i<3;i++)d.box(0,.1+i*.18,-5.5-i*.46,6.7-i*.55,.22,1.65,p.light);
    }
  }
  window.HellWorld={palette,build};
})();
