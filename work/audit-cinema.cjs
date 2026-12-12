'use strict';
// Measure the actual articulated sockets at the beat, before projection. This
// catches mirrored hands, missing legs, and invalid poses without a WebGL driver.
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const assert=require('node:assert/strict');
const {window:w}=require('./export-unity.cjs');
const source=path.join(__dirname,'hellsite','src','theatre3d.js');
vm.runInNewContext(fs.readFileSync(source,'utf8'),{window:w},{filename:source});
const cast=w.HellDemoModels3D,order=w.HellBodyParts.ORDER,points=[];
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
  cast.hero(scene,id,pose);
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
    points.length=0;expected=pieces;
    const restored=pieces[0].length===order.length;
    w.Hell3D.poster(canvas,restored?'five':'clink',3.08,{pieces,beat:0,low});
    assert.equal(points.length,2);
    assert.ok(scene.ink.data.every(Number.isFinite));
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
console.log('PASS 125 partial outfits, old saves and full restoration at the contact beat, with and without motion.');
