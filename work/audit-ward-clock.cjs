'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const test=require('node:test');

test('all eight parking crystals stay on the rotating mine deck in either motion mode',()=>{
  const window={HellWorld:{palette:()=>({}),build(){}},HellWitchSkin:require('./witch-skin-fixture.cjs')};
  const context=vm.createContext({window});
  for(const name of ['render3d','models3d','demo-models-3d','demo-transform-3d','witch-dialogue','demo-witch-3d']){
    const filename=path.join(__dirname,'hellsite','src',name+'.js');
    vm.runInContext(fs.readFileSync(filename,'utf8'),context,{filename});
  }
  const battle={
    stage:0,rotation:.5,phase:'turn',elapsed:10,framing:{overview:true,boardFocus:0},
    turn:{forced:true,from:0,to:1,direction:1,progress:.5},
    forms:[{id:'sword'},{id:'wand'}],
    sectors:[0,1,2].map(stage=>({stage,complete:0,state:{lane:1},sealed:stage!==0}))
  };
  const ctx=new Proxy({canvas:{closest:()=>null}},{get:(o,k)=>o[k]??(()=>{})});
  window.Hell3D.capture(scene=>{
    Object.assign(window.Hell3D,{stage:()=>({scene}),present(){},hudFloor:()=>0});
    scene.end=()=>{};
    const ink=scene.ink,tube=ink.tube;
    let bases;
    ink.tube=function(a,b,r0,r1,...rest){
      if(r0>0&&r1>r0&&a[1]<b[1]&&a[0]===b[0]&&a[2]===b[2])bases.push(this.point(a));
      tube.call(this,a,b,r0,r1,...rest);
    };
    function render(reducedMotion,parked){
      bases=[];
      window.HellDemoWitch3D.draw(ctx,{...battle,reducedMotion,interference:{parked}});
      return bases;
    }
    const misplaced=[];
    for(const reducedMotion of [false,true]){
      const ordinary=new Set(render(reducedMotion,null).map(String));
      const markers=render(reducedMotion,0).filter(p=>!ordinary.has(String(p)));
      assert.equal(markers.length,8);
      for(const [x,y,z] of markers){
        // Half a clockwise turn puts the mine in the sector from -120° to 0°.
        const angle=Math.atan2(x,z),radius=Math.hypot(x,z);
        if(angle< -2*Math.PI/3||angle>0||radius<2.06||radius>7.43||y<.40||y>.47)
          misplaced.push({reducedMotion,height:+y.toFixed(2),angle:+angle.toFixed(2)});
      }
    }
    assert.deepEqual(misplaced,[],'parking crystals must touch the mine deck, not float over the rotor');
  });
});
