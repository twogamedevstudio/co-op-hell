'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {window:w}=require('./export-unity.cjs');
const skins=require('./witch-skin-fixture.cjs');
w.HellSwordsmanSkin=skins.load('swordsman');
w.HellMageSkin=skins.load('mage');
const combine=w.HellDemoCombine3D,T=combine.timeline;
const view={eye:[0,2.35,8.1],target:[0,1.32,0],fov:34};
const forms=['sword','wand'];
const actors=forms.map((form,i)=>({x:i?1.65:-1.65,y:.12,z:.2,size:w.HellDemoModels3D.chamberSize(form,2.15)}));

function expressions(c,time,lowMotion=false){
  const moods=[],models=w.HellDemoModels3D;
  combine.advance(c,time);
  w.Hell3D.capture(scene=>{
    scene.begin('transparent',combine.camera(c,view,lowMotion),time);
    w.HellDemoModels3D={...models,hero(scene,form,pose){
      const before=scene.ink.decals.map(v=>v.length);
      models.hero(scene,form,pose);
      if(scene.ink.decals.some((v,i)=>v.length>before[i]))moods[pose.player]=pose.mood;
    }};
    try{combine.draw(scene,c,{actors,lowMotion});}
    finally{w.HellDemoModels3D=models;}
  });
  return moods;
}

test('a solo merge surprises the recipient before the pair celebrates',()=>{
  const merge=()=>combine.create(forms,['leftArm',null],[[],[]],[['leftArm'],[]]);
  assert.deepEqual(expressions(merge(),T.touch),['shock','action']);
  assert.deepEqual(expressions(merge(),T.dock),['shock','cheer']);
  assert.deepEqual(expressions(merge(),T.pose+.25),['cheer','cheer']);
  assert.deepEqual(expressions(merge(),T.duration),['win','win']);
  assert.deepEqual(expressions(merge(),T.touch,true),['cheer','cheer']);
});

test('only the hero losing a part shows pain during the tear',()=>{
  const loss=()=>combine.createLoss(forms,[null,'rightLeg'],[[],['rightLeg']],[[],[]]);
  const L=combine.loss;
  assert.deepEqual(expressions(loss(),L.grip),['action','shock']);
  assert.deepEqual(expressions(loss(),L.tear),['shock','hurt']);
  assert.deepEqual(expressions(loss(),L.fly),['action','lose']);
  assert.deepEqual(expressions(loss(),L.tear,true),['action','lose']);
});

function frame(picks,time,before=[[],[]]){
  const c=combine.create(forms,picks,before,before.map((parts,i)=>picks[i]?[...parts,picks[i]]:parts));
  combine.advance(c,time);
  const meshes=new Map();
  w.Hell3D.capture(scene=>{
    scene.begin('transparent',combine.camera(c,view,false),time);
    const d=scene.ink,paint=d.textured;
    d.textured=function(p,n,uv,indices,id){
      const start=d.data.length;
      paint.call(d,p,n,uv,indices,id);
      const data=d.data,pixels=[];
      for(let j=start;j<data.length;j+=12){
        const {x,y}=scene.project(data[j],data[j+1],data[j+2]);
        pixels.push(x,y);
      }
      meshes.set(indices,{id,pixels});
    };
    combine.draw(scene,c,{actors});
  });
  return meshes;
}

test('both incoming pieces stay on screen in their own lanes before the pull',()=>{
  for(const pick of w.HellBodyParts.ORDER){
    const picks=[pick,pick.replace(/left|right/,s=>s==='left'?'right':'left')];
    const meshes=frame(picks,T.approach);
    assert.equal(meshes.size,2);
    for(const {id,pixels} of meshes.values()){
      const left=id==='swordsman-web'?0:480;
      for(let i=0;i<pixels.length;i+=2){
        const x=pixels[i],y=pixels[i+1];
        assert.ok(x>left&&x<left+480&&y>0&&y<540,`${id} ${picks} outside lane at ${x},${y}`);
      }
    }
  }
});

test('no mesh jumps when the flying part becomes part of the posed hero',()=>{
  const all=Array.from(w.HellBodyParts.ORDER);
  for(const pick of all){
    const picks=[pick,pick],before=[[],all.filter(id=>id!==pick)];
    const flying=frame(picks,T.dock-1e-6,before),seated=frame(picks,T.dock,before);
    assert.equal(flying.size,1+all.length);
    for(const [key,{id,pixels}] of flying){
      const joined=seated.get(key).pixels;
      assert.ok(pixels.every((v,i)=>Math.abs(v-joined[i])<1),`${id} jumps on ${pick} lock`);
    }
  }
});
