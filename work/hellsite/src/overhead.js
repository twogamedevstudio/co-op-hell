/* Two encounter-specific sets. Their axes match floorPos in the mini-game stage. */
(() => {
  'use strict';
  const TAU=Math.PI*2;
  const cams={
    // +Z is screen-down and +X is screen-right. A tiny positive Z offset
    // reveals the sides of the relief without rotating the control axes.
    aegis:{eye:[0,16.6,2.3],target:[0,.42,-.12],fov:36.4},
    bridge:{eye:[10.0,12.1,12.3],target:[0,-.24,.35],fov:39.5}
  };
  const mapPose=Object.freeze({billboard:false,rx:-1.13,ry:0});
  const idlePose=Object.freeze({});
  const lead='#413c50',slate='#514961',bevel='#756982',engraving='#665d77',
    brass='#ae865e',bronze='#80624e',oak='#835e46',iron='#4d4651';
  const light=color=>({color,emissive:.38});
  const point=(x,y,z)=>[x,y,z];

  function band(d,r,thickness,y,color,sides=32){
    const pts=[],faces=[];
    for(let i=0;i<sides;i++){
      const a=i*TAU/sides,cs=Math.cos(a),sn=Math.sin(a);
      pts.push([cs*r,y,sn*r],[cs*(r-thickness),y,sn*(r-thickness)]);
      const next=((i+1)%sides)*2;
      faces.push([i*2,i*2+1,next+1,next]);
    }
    d.mesh(pts,faces,color);
  }

  function dial(d){
    // Flush with the deck at the center so that the moving core's own ring
    // and all hit markers are always the highest floor cues.
    d.tube([0,.002,0],[0,.016,0],2.71,2.67,slate,24);
    band(d,2.68,.095,.019,bevel,24);
    band(d,2.54,.036,.021,bronze,24);
    band(d,1.96,.026,.019,engraving,24);
    const tickVerts=[],tickFaces=[];
    for(let i=0;i<32;i++){
      const a=i*TAU/32,s=Math.sin(a),c=Math.cos(a);
      const inner=i%4===0?2.17:2.33,outer=2.47,w=i%4===0?.041:.02;
      const j=tickVerts.length;
      tickVerts.push([c*inner-s*w,.023,s*inner+c*w],[c*outer-s*w,.023,s*outer+c*w],
        [c*outer+s*w,.023,s*outer-c*w],[c*inner+s*w,.023,s*inner-c*w]);
      tickFaces.push([j,j+1,j+2,j+3]);
    }
    d.mesh(tickVerts,tickFaces,engraving);
    for(let i=0;i<8;i++){
      const a=i*TAU/8,s=Math.sin(a),c=Math.cos(a),r=i%2?.93:1.76;
      const apex=[c*r,.025,s*r],l=[-s*.21,.024,c*.21],h=[s*.21,.024,-c*.21],mid=[0,.032,0];
      d.mesh([l,apex,mid],[[0,1,2]],i%2?'#5e566c':'#716776');
      d.mesh([mid,apex,h],[[0,1,2]],'#484254');
    }
  }

  function wardPylon(d,x,z,lamp){
    d.group({x,z,ry:Math.atan2(x,z)},()=>{
      d.tube([0,.02,0],[0,.17,0],.58,.51,lead,6);
      d.tube([0,.17,0],[0,.23,0],.48,.46,brass,6);
      d.tube([0,.23,0],[0,.78,0],.36,.23,bevel,6);
      for(const side of [-1,1]){
        const s=side;
        const v=[[s*.23,.19,-.15],[s*.57,.19,-.15],[s*.23,.69,-.15],[s*.23,.19,.15],[s*.57,.19,.15],[s*.23,.69,.15]];
        d.mesh(v,[[0,1,2],[3,5,4],[1,4,5,2],[0,2,5,3]],slate);
      }
      d.tube([0,.76,0],[0,.86,0],.27,.32,bronze,8);
      d.tube([0,.85,0],[0,1.01,0],.13,.244,lamp,5);
      d.tube([0,1.01,0],[0,1.39,0],.244,.016,lamp,5);
    });
  }

  function mapRoom(scene,s){
    const d=scene.ink,lamp=light(s.onCore?'#cfaa77':s.linked?'#7aaaab':'#9585ac');
    dial(d);
    // Pylons sit outside both players' movement limits, away from flying bolts.
    for(const x of [-7.62,7.62])for(const z of [-3.35,3.35])wardPylon(d,x,z,lamp);
    for(const side of [-1,1]){
      const v=[[side*6.90,.013,-.32],[side*7.12,.013,0],[side*6.90,.013,.32],[side*6.99,.013,0]];
      d.mesh(v,[[0,1,3],[1,2,3]],bronze);
    }
  }

  function bridgeWinch(d,x,side,t){
    d.group({x,z:-4.44,ry:side>0?Math.PI:0},()=>{
      d.box(0,.16,0,1.60,.29,1.12,iron);
      d.box(0,.33,0,1.43,.095,1.02,brass);
      for(const z of [-.37,.37]){
        d.line([[-.56,.33,z],[-.25,1.37,z],[.55,.33,z]],.095,oak,5);
      }
      d.tube([-.23,1.17,-.45],[-.23,1.17,.45],.29,.29,iron,10);
      for(const z of [-.39,-.19,.02,.23,.39])d.tube([-.23,1.17,z-.026],[-.23,1.17,z+.026],.315,.315,brass,10);
      const lift=.64+Math.sin(t*1.45+side)*.037;
      d.line([[-.21,1.45,-.13],[.46,1.58,-.15],[.55,lift+.22,-.15]],.029,'#6b615c',5);
      d.box(.55,lift,-.15,.36,.43,.42,'#706777');
      d.box(.55,lift-.04,-.15,.374,.069,.432,bronze);
    });
  }

  function cannon(d,side,z,active){
    // A local +X barrel fires toward the bridge center. Its lip is exactly at
    // the logical muzzle, so either active launcher joins the bomb trajectory.
    const muzzleX=((side<0?48:911)-480)/67;
    d.group({x:muzzleX+side*.66,z,ry:side<0?0:Math.PI},()=>{
      d.box(-.03,.25,0,1.37,.34,.79,oak);
      d.box(-.04,.44,0,1.26,.09,.84,bronze);
      for(const axle of [-.42,.37]){
        d.tube([axle,.27,-.50],[axle,.27,.50],.072,.072,iron,6);
        for(const sign of [-1,1]){
          d.tube([axle,.27,sign*.39],[axle,.27,sign*.49],.237,.237,iron,10);
          d.tube([axle,.27,sign*.491],[axle,.27,sign*.51],.100,.089,brass,7);
        }
      }
      for(const sign of [-1,1]){
        d.box(-.11,.67,sign*.31,.61,.45,.14,'#826251',0,0,-.10);
        d.tube([-.09,.80,sign*.35],[-.09,.80,sign*.406],.125,.11,brass,7);
      }
      d.tube([-.57,.86,0],[.63,1.05,0],.345,.243,'#5d5a66',12);
      d.tube([-.58,.858,0],[-.45,.878,0],.369,.355,bronze,12);
      d.tube([.35,1.005,0],[.43,1.018,0],.282,.277,brass,12);
      d.tube([.57,1.039,0],[.664,1.052,0],.298,.290,bronze,12);
      d.tube([.663,1.052,0],[.672,1.053,0],.194,.190,'#211e2a',12);
      if(active)d.tube([.671,1.054,0],[.677,1.055,0],.088,.087,light('#ef9e68'),7);
      d.ball(-.54,1.16,.02,.085,.085,.085,active?light('#ffab70'):'#736b79',0);
    });
  }

  function landing(d,side){
    // The raw cliff rises from the magma. Its ashlar shoulder extends under
    // the ends of the approach planks and carries their transverse beams.
    d.group({x:side*10.05,ry:side>0?0:Math.PI},()=>{
      const rim=[[-.50,-3.8],[.26,-5.17],[2.50,-6.0],[4.79,-4.91],[5.64,-2.2],
        [5.85,1.92],[4.31,4.80],[2.54,5.65],[.37,5.04],[-.55,3.53]];
      const high=rim.map(([x,z],i)=>[x,-.19-(i%3)*.08,z]);
      const shoulder=rim.map(([x,z],i)=>[x+(i%3-1)*.36,-1.29-(i%4)*.16,z+((i+1)%3-1)*.26]);
      const foot=rim.map(([x,z],i)=>[x-.48*Math.cos(i),-3.38,z+.43*Math.sin(i)]);
      const shades=['#5b515d','#6a5559','#785d57','#594751'];
      for(let i=0;i<rim.length;i++){
        const j=(i+1)%rim.length;
        d.mesh([[2,-.15,0],high[i],high[j]],[[0,1,2]],i%3?'#71616a':'#7c6b6c');
        d.mesh([high[i],high[j],shoulder[j],shoulder[i]],[[0,1,2,3]],shades[i%4]);
        d.mesh([shoulder[i],shoulder[j],foot[j],foot[i]],[[0,1,2],[0,2,3]],shades[(i+1)%4]);
      }
      d.box(.22,-.44,0,1.58,.68,9.80,'#594b53');
      for(let j=0;j<5;j++){
        d.box(.68,-.068,-3.86+j*1.93,1.19,.20,1.87,j%2?'#88766e':'#7c6c67');
      }
      for(const zz of [-4.68,4.68]){
        d.box(.75,.075,zz,1.24,.23,.40,'#6e5d61');
        d.box(.75,.218,zz,1.28,.075,.44,bronze);
      }
    });
  }

  function basaltAndMagma(d){
    const shards=[[-6.4,7.18,1.05,.53,-.34],[-2.8,8.47,.65,.37,.50],[3.9,8.06,1.43,.46,-.55],
      [6.45,-7.66,1.26,.45,.31],[-3.23,-7.27,.96,.56,-.69]];
    for(const [x,z,sx,sz,ry] of shards)d.group({x,y:-2.86,z,sx,sz,ry},()=>{
      d.tube([0,-.10,0],[0,.16,0],1.19,1.01,'#784a4a',7);
      d.tube([0,.16,0],[.16,.35,-.04],1.01,.69,'#5c4651',7);
    });
    const seams=[[-8,6.1,.18],[-3.1,7.7,-.11],[2.45,6.47,.22],[-4.85,-8.25,-.21],[3.1,-7.12,.12]];
    for(const [x,z,ry] of seams)d.group({x,y:-2.887,z,ry},()=>{
      const v=[[-2.18,0,0],[-1.15,0,-.16],[-.45,0,-.09],[.46,0,-.29],[1.92,0,-.20],
        [.49,0,-.18],[-.42,0,-.01],[-1.12,0,-.08]];
      d.mesh(v,[[0,1,7],[1,2,6,7],[2,3,5,6],[3,4,5]],'#cf7755');
    });
  }

  function spanGirders(d){
    for(const z of [-4.86,4.86]){
      d.box(0,-.20,z,20.27,.20,.22,'#635051');
      d.box(0,-.84,z,20.19,.18,.17,iron);
      for(let i=0;i<10;i++){
        const x=-9.99+i*2.0;
        d.line([[x,-.19,z],[x+1,-.82,z],[x+2,-.19,z]],.073,bronze,5);
      }
    }
    for(const x of [-8,-4,0,4,8])d.box(x,-.28,0,.22,.30,9.92,'#5b4849');
  }

  function bridgeRoom(scene,s){
    const d=scene.ink,z=(s.height-283)/60;
    basaltAndMagma(d);
    spanGirders(d);
    for(const side of [-1,1]){
      landing(d,side);
      bridgeWinch(d,side*8.85,side,s.clock);
      const x=side*7.07;
      for(const edge of [-.36,.36])d.box(x+edge,.026,0,.065,.051,5.79,iron);
      for(let k=-3;k<=3;k++)d.box(x,.013,k*.84,.94,.026,.09,bronze);
      cannon(d,side,z,s.side===side);
      for(let k=0;k<3;k++)for(const sign of [-1,1]){
        const cx=side*(5.46+k*.29);
        d.box(cx,.023,z+sign*.27,.14,.032,.055,k===0?'#a37b60':'#866654',0,sign*side*.36,0);
      }
    }
  }
  function camera(id){return cams[id];}
  function heroPose(id){return id==='aegis'?mapPose:idlePose;}
  function scenery(scene,id,s){
    if(id==='aegis')mapRoom(scene,s);
    if(id==='bridge')bridgeRoom(scene,s);
  }
  window.HellOverhead=Object.freeze({camera,heroPose,scenery});
})();
