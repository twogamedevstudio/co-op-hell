'use strict';
// Measure the actual articulated sockets at the beat, before projection. This
// catches mirrored hands, missing legs, and invalid poses without a WebGL driver.
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const assert=require('node:assert/strict');
const {isDeepStrictEqual}=require('node:util');
const {window:w}=require('./export-unity.cjs');
w.HellWitchSkin=require('./witch-skin-fixture.cjs');
w.HellSwordsmanSkin=w.HellWitchSkin.load('swordsman');
w.HellMageSkin=w.HellWitchSkin.load('mage');
const source=path.join(__dirname,'hellsite','src','theatre3d.js');
vm.runInNewContext(fs.readFileSync(source,'utf8'),{window:w},{filename:source});
const cast=w.HellDemoModels3D,order=w.HellBodyParts.ORDER,points=[],palms=[];
const heroes=['swordsman','mage'];
function nearestVertex(vertices,[x,y,z]){
  let nearest=Infinity;
  for(let i=0;i<vertices.length;i+=12)
    nearest=Math.min(nearest,(x-vertices[i])**2+(y-vertices[i+1])**2+(z-vertices[i+2])**2);
  return Math.sqrt(nearest);
}
function heroDraws(scene,hero,draw){
  const d=scene.ink,paint=d.textured,parts=[];
  d.textured=function(p,n,uv,indices,id){
    const first=d.data.length;
    paint.call(d,p,n,uv,indices,id);
    if(id===hero+'-web')parts.push({mapping:[uv,indices],vertices:d.data.subarray(first)});
  };
  try{draw();}finally{d.textured=paint;}
  return parts;
}
const detached=heroes.map(()=>new Map());
for(const [player,hero] of heroes.entries())w.Hell3D.capture(scene=>{
  for(const id of ['head',...order]){
    const pieces=heroDraws(scene,hero,()=>id==='head'?cast.humanHead(scene,player,{billboard:false}):cast.bodyPart(scene.ink,id,player));
    assert.equal(pieces.length,1,`Detached ${hero} ${id} needs its own textured mesh`);
    const [{mapping,vertices}]=pieces;
    assert.ok(vertices.length&&vertices.every(Number.isFinite),`Invalid detached ${hero} ${id}`);
    detached[player].set(id,mapping);
  }
  const ink=scene.ink.decals,rest=ink[w.HellModels.faceTile(player,'idle')].length;
  assert.ok(rest,`The restored ${hero} must wear the same resting expression as the objects`);
  const [blank]=heroDraws(scene,hero,()=>cast.humanHead(scene,player,{face:false,billboard:false}));
  assert.deepEqual(blank.mapping[1],detached[player].get('head')[1]);
  assert.equal(ink.flat().length,rest,`The returning ${hero} head must not show the restored expression yet`);
});
for(const [player,form] of [[0,'sword'],[0,'magnet'],[1,'drum']]){
  const {vertices}=w.Hell3D.capture(scene=>cast.hero(scene,form,{
    player,parts:['torso'],anchored:true,billboard:false,lowMotion:true,shadow:false
  }));
  const spans=[];
  for(let i=1;i<vertices.length;i+=36){
    const heights=[vertices[i],vertices[i+12],vertices[i+24]];
    spans.push([Math.min(...heights),Math.max(...heights)]);
  }
  spans.sort(([a],[b])=>a-b);
  let top=spans[0][1];
  for(const [start,end] of spans){
    assert.ok(start<=top+1e-5,`The ${form} floats above the ${heroes[player]} collar by ${start-top}`);
    top=Math.max(top,end);
  }
}
w.Hell3D.capture(scene=>{
  const pose={player:0,parts:['rightLeg','torso'],humanHead:true,highFive:1,jump:1,
    hideHead:true,anchored:true,billboard:false,shadow:false,partAnchors:{}};
  const [,cape]=heroDraws(scene,'swordsman',()=>cast.hero(scene,'sword',pose));
  cast.withPartSocket(scene,'sword',pose,'rightLeg',()=>{
    const [,ankle]=scene.ink.point(pose.partAnchors.rightLeg.ankle);
    let hem=Infinity;
    for(let i=1;i<cape.vertices.length;i+=12)hem=Math.min(hem,cape.vertices[i]);
    assert.ok(hem>ankle,'The high-five jump must lift the cape clear of the raised boot');
  });
});
for(const [player,heldWeapon] of ['sword','wand'].entries()){
  function reach(actionPhase){
    const pose={player,heldWeapon,actionPhase,parts:['rightArm'],humanHead:true,
      hideHead:true,anchored:true,billboard:false,shadow:false,partAnchors:{}};
    let tip,wrist;
    const models=w.HellModels;
    w.HellModels={...models,draw(d,kind,opt){
      if(kind===heldWeapon)tip=models.meetingPoint(d,kind,opt);
      models.draw(d,kind,opt);
    }};
    try{
      w.Hell3D.capture(scene=>{
        cast.hero(scene,heldWeapon,pose);
        cast.withPartSocket(scene,heldWeapon,pose,'rightArm',()=>{wrist=scene.ink.point(pose.partAnchors.rightArm.wrist);});
      });
    }finally{w.HellModels=models;}
    return Math.hypot(...tip.map((v,i)=>v-wrist[i]));
  }
  assert.ok(Math.abs(reach(0)-reach(.5))<1e-5,`The ${heldWeapon} must turn with the wrist during the action`);
}
const combine=w.HellDemoCombine3D;
for(const [player,hero] of heroes.entries())for(const arm of ['leftArm','rightArm'])w.Hell3D.capture(scene=>{
  const picks=heroes.map((_,seat)=>seat===player?arm:null);
  const dock=combine.create(['sword','wand'],picks,[[],[]],picks.map(id=>id?[id]:[]));
  combine.advance(dock,combine.timeline.pose+.4);
  scene.begin('transparent',combine.camera(dock,{eye:[0,1.75,7],target:[0,1,0],fov:32},false),dock.time);
  const d=scene.ink,ring=d.ring,centers=[];
  let palm;
  w.HellDemoModels3D={...cast,hero(scene,form,pose){
    if(pose.player!==player)return cast.hero(scene,form,pose);
    const [limb]=heroDraws(scene,hero,()=>cast.hero(scene,form,pose));
    cast.withPartSocket(scene,form,pose,arm,()=>{palm=d.point(pose.partAnchors[arm].grip);});
    assert.ok(nearestVertex(limb.vertices,palm)<.06*pose.size,`The ${hero} ${arm} grip missed its hand`);
  }};
  d.ring=function(x,y,z,...args){
    centers.push(d.point([x,y,z]));
    return ring.call(d,x,y,z,...args);
  };
  try{combine.draw(scene,dock);}finally{w.HellDemoModels3D=cast;d.ring=ring;}
  assert.ok(palm&&centers.some(p=>p.every((v,i)=>Math.abs(v-palm[i])<1e-5)),
    `The ${hero} ${arm} docking effect must follow the posed palm`);
});
const canvas={width:960,height:540,getContext:()=>({drawImage(){},clearRect(){}})};
const hands=pieces=>pieces[0].includes('leftArm')&&pieces[1].includes('rightArm');
let expected;
w.HellDemoModels3D={...cast,hero(scene,id,pose){
  const seat=pose.player;
  assert.deepEqual(Array.from(pose.parts),Array.from(expected[seat]));
  assert.equal(pose.highFive!=null,hands(expected));
  if(pose.highFive!=null){
    cast.withPartSocket(scene,id,pose,seat?'rightArm':'leftArm',()=>{
      points.push(scene.ink.point([seat?-.262:.262,.152,.135]));
    });
  }else points.push(cast.clinkPoint(scene,id,pose));
  const hero=heroes[seat],drawn=heroDraws(scene,hero,()=>cast.hero(scene,id,pose));
  const ids=pose.humanHead?['head',...pose.parts]:pose.parts;
  assert.equal(drawn.length,ids.length,`Wrong number of restored ${hero} pieces`);
  for(const part of ids){
    const at=drawn.findIndex(piece=>isDeepStrictEqual(piece.mapping,detached[seat].get(part)));
    assert.notEqual(at,-1,`Missing restored ${hero} ${part}`);
    const [piece]=drawn.splice(at,1);
    if(part===(seat?'rightArm':'leftArm')&&pose.highFive!=null)palms[seat]={vertices:piece.vertices,size:pose.size};
  }
}};
function selections(n){
  return Array.from({length:1<<order.length},(_,b)=>order.filter((x,i)=>b&(1<<i))).filter(s=>s.length===n);
}
const cases=[[[],[]]];
for(const count of [3,4])for(const a of selections(count))for(const b of selections(count))cases.push([a,b]);
w.Hell3D.capture(scene=>{
  scene.end=()=>{};
  w.Hell3D.buffer=()=>({scene});
  for(const pieces of [...cases,[order,order]])for(const low of [false,true]){
    points.length=palms.length=0;expected=pieces;
    const restored=pieces[0].length===order.length;
    w.Hell3D.poster(canvas,restored?'five':'clink',3.08,{pieces,beat:0,low});
    assert.equal(points.length,2);
    assert.ok(scene.ink.data.every(Number.isFinite));
    if(hands(pieces))for(const [seat,hero] of heroes.entries()){
      const {vertices,size}=palms[seat],gap=nearestVertex(vertices,points[1-seat]);
      assert.ok(gap<.06*size,`Rendered ${hero} hand misses the partner's palm by ${gap}`);
    }
    const [a,b]=points;
    const d=Math.hypot(...a.map((v,i)=>v-b[i]));
    assert.ok(d<.06,'contact gap '+d+' '+JSON.stringify({pieces,low}));
    for(const p of points){
      const v=scene.project(p);
      assert.ok(v.visible&&v.x>423&&v.x<537&&v.y>44&&v.y<398,
        'contact outside safe area '+JSON.stringify({pieces,low,x:v.x,y:v.y}));
    }
  }
});
console.log('PASS six detached and restored pieces per hero, rendered palm contact, partial outfits and old saves, with and without motion.');

function performanceAt(pose){
  let sockets;
  const {vertices}=w.Hell3D.capture(scene=>{
    const options={size:1,billboard:false,lowMotion:false,...pose};
    cast.witch(scene,options);
    sockets=cast.witchAnchors(scene,options);
  });
  assert.ok(vertices.every(Number.isFinite),'invalid skinned pose');
  assert.ok(sockets.eyes[1]>sockets.head[1],'speech origin above the eyes');
  for(const anchor of [...sockets.hands,sockets.head])
    assert.ok(nearestVertex(vertices,anchor)<.04,'spell or dialogue no longer attached to the witch');
  return sockets;
}
const resting=performanceAt({time:0}),release=performanceAt({time:0,action:1});
const reach=pose=>pose.hands[0][1]-pose.head[1];
assert.ok(reach(release)>reach(resting),'spell must raise the casting arm relative to the face');
assert.notDeepEqual(performanceAt({time:1}).hands,resting.hands,'idle frozen in bind pose');
assert.deepEqual(performanceAt({time:0,lowMotion:true}),performanceAt({time:1,lowMotion:true}));
const wardHit=(hit,lowMotion)=>performanceAt({time:0,hit,recoil:0,expression:'hurt',lowMotion}).hands;
assert.notDeepEqual(wardHit(.82,false),wardHit(.42,false),'ward hit should recoil and recover');
assert.deepEqual(wardHit(.82,true),wardHit(.42,true),'reduced motion must not replay the recoil clip');
for(const pose of [{taunt:.5,speaking:true},{hit:.82},{recoil:1},{castProgress:.48,ry:1.2}])performanceAt(pose);
console.log('PASS witch hand and speech attachments, idle, cast, reaction and reduced motion.');

const stagePath=path.join(__dirname,'hellsite','src','moon-stage.js');
vm.runInNewContext(fs.readFileSync(stagePath,'utf8'),{window:w},{filename:stagePath});
const {introShots,spellTiming:cue}=w.HellMoonStory;
const curse=introShots.find(shot=>shot.id==='cast');
const stage=w.HellMoonStage;
assert.ok(cue.spawn-cue.vanish>=600&&cue.awaken>cue.flight&&curse.dwell>cue.settled,
  'The isolated expressions need a readable beat before the empty forms arrive');
w.HellDemoModels3D=cast;
w.Hell3D.capture(scene=>{
  w.Hell3D.buffer=()=>({scene});
  scene.end=()=>{};
  const ctx={createRadialGradient:gradient,createLinearGradient:gradient,
    fillRect(){},drawImage(){},save(){},restore(){},translate(){},transform(){},fill(){},lineTo(){},moveTo(){},beginPath(){},stroke(){}};
  function gradient(){return {addColorStop(){}};}
  const screen={...canvas,getContext:()=>ctx},d=scene.ink,paint=d.textured;
  let meshes;
  d.textured=function(p,n,uv,indices,id){
    paint.call(d,p,n,uv,indices,id);
    meshes.push(id);
  };
  function exposure(ms,low){
    meshes=[];
    stage.draw(screen,curse,low?stage.still(curse,ms):ms,ms,low);
    assert.ok(meshes.includes('witch-web'),'Witch left the court before the curse completed');
    const actors=heroes.map(hero=>meshes.filter(id=>id===hero+'-web').length);
    const eyes=heroes.map((hero,i)=>{
      const patch=d.decals[4*i+3];
      if(!patch.length)return null;
      const x=[],y=[];
      for(let k=0;k<patch.length;k+=5){
        const p=scene.project(...patch.slice(k,k+3));
        assert.ok(p.visible&&p.y>0&&p.y<screen.height*.79,hero+' expression obscured');
        x.push(p.x);y.push(p.y);
      }
      return [(Math.min(...x)+Math.max(...x))/2,(Math.min(...y)+Math.max(...y))/2];
    });
    return {actors,eyes};
  }
  for(const low of [false,true]){
    for(const ms of [cue.impact,cue.split+320])assert.deepEqual(exposure(ms,low).actors,[6,6],'Both rigs must survive until separation');
    for(const ms of [cue.vanish,cue.flight,cue.settled]){
      const {actors,eyes}=exposure(ms,low);
      assert.deepEqual(actors,[0,0],'A body part survived the curse');
      assert.ok(eyes[0]&&eyes[1]&&eyes[0][0]<screen.width/2&&eyes[1][0]>screen.width/2,'Lost or exchanged the two expressions');
    }
  }
  const before=exposure(cue.awaken-1,false),after=exposure(cue.awaken,false);
  for(const i of [0,1]){
    const gap=Math.hypot(...after.eyes[i].map((v,k)=>v-before.eyes[i][k]));
    assert.ok(gap<6,`${heroes[i]} expression jumps ${gap}px on landing`);
  }
});
console.log('PASS Reverse: two visible rigs, separated pieces, isolated expressions and seamless landing.');
