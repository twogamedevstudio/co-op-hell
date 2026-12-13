const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const witch=require('./witch-skin-fixture.cjs');
const ink={group(_,draw){draw();},textured(vertices,normals){
  assert.ok(vertices.every(Number.isFinite)&&normals.every(Number.isFinite));
}};
const distance=(a,b)=>Math.hypot(...a.map((v,i)=>v-b[i]));

test('hero pickup props stay clear of the boots and still on the deck until lifted',()=>{
  const window={HellWorld:{palette:()=>({}),build(){}},HellWitchSkin:witch};
  const context=vm.createContext({window});
  for(const module of ['render3d','models3d','body-parts','demo-models-3d','demo-transform-3d','demo-b','demo-witch-3d']){
    const filename=path.join(__dirname,'hellsite','src',module+'.js');
    vm.runInContext(fs.readFileSync(filename,'utf8'),context,{filename});
  }
  let boots,props;
  for(const [i,name] of ['swordsman','mage'].entries()){
    const skin=witch.load(name);
    window[i?'HellMageSkin':'HellSwordsmanSkin']={...skin,part(d,id,o){
      const start=d.data.length,result=skin.part(d,id,o);
      if(id.endsWith('Leg'))boots.push(d.data.slice(start));
      return result;
    }};
  }
  window.HellBodyParts.activeState.get().parts=[0,1].map(()=>window.HellBodyParts.ORDER.slice());
  const models=window.HellModels,timeline=window.HellDemoB.trueFinale;
  window.HellModels={...models,draw(d,id,o){
    const start=d.data.length;
    models.draw(d,id,o);
    if(id==='sword'||id==='wand')props[id]=d.data.slice(start);
  }};
  const errors=[];
  window.Hell3D.capture(scene=>{
    scene.end=()=>{};
    Object.assign(window.Hell3D,{stage:()=>({scene}),present(){},hudFloor:()=>0});
    const span=mesh=>{
      let left=Infinity,right=-Infinity;
      for(let k=0;k<mesh.length;k+=12){
        const {x}=scene.project(mesh[k],mesh[k+1],mesh[k+2]);
        left=Math.min(left,x);right=Math.max(right,x);
      }
      return {left,right};
    };
    function sample(endTime,reducedMotion){
      boots=[];props={};
      window.HellDemoWitch3D.draw({save(){},restore(){}},{
        phase:'finishing',stage:0,rotation:0,framing:{boardFocus:0},elapsed:50+endTime,endTime,reducedMotion,
        forms:[{id:'sword'},{id:'wand'}],sectors:[0,1,2].map(stage=>({stage,sealed:true,complete:2,cleared:true})),
        trueEnding:{timeline}
      });
      return props;
    }
    const drift=(a,b)=>{
      let delta=0;
      for(let k=0;k<a.length;k+=12)for(let j=k;j<k+3;j++)delta=Math.max(delta,Math.abs(a[j]-b[j]));
      return delta;
    };
    for(const quiet of [false,true]){
      let rest;
      for(const time of [timeline.swap,quiet?timeline.grab-.01:timeline.swap+.22]){
        const frame=sample(time,quiet),legs=boots.map(span);
        assert.equal(legs.length,4);
        for(const id of ['sword','wand']){
          const {left,right}=span(frame[id]);
          if(left<0||right>scene.viewWidth)errors.push(`${id} clipped at ${time}, reduced=${quiet}`);
          if(legs.some(leg=>leg.right>=left&&leg.left<=right))errors.push(`${id} overlaps boots, reduced=${quiet}`);
          if(!rest)continue;
          const motion=drift(rest[id],frame[id]);
          if(motion>1e-5)errors.push(`${id} moved ${motion.toFixed(3)} before lift, reduced=${quiet}`);
        }
        rest=frame;
      }
    }
    const landing=sample(timeline.grab-.0001,false),held=sample(timeline.grab,false);
    for(const id of ['sword','wand'])assert.ok(drift(landing[id],held[id])<.001,`${id} snaps at grab`);
  });
  assert.deepEqual(errors,[]);
});

for(const [name,raised,moves] of [
  ['swordsman','leftArm',['rally','salute','brace','cheer','bow']],
  ['mage','rightArm',['spell','wave','conjure','cheer','bow']]
]){
  const actor=witch.load(name);
  test(`${name} painted eyelids stay near full height across both blink edges`,()=>{
    function sample(open,lowMotion=false){
      let tile,points;
      actor.head({...ink,decal(patch,value){
        tile=value;
        points=patch.map(v=>v.slice(0,3));
      }},{mood:'idle',open,lowMotion,paint:{frame:[0,.75,.22,.22],tile:'idle',blink:'blink'}});
      return {tile,points};
    }
    const rest=sample(1);
    for(const open of [.8,.52,.519,0]){
      const {tile,points}=sample(open);
      assert.equal(tile,open<.52?'blink':'idle');
      assert.ok(points.every((p,i)=>distance(p,rest.points[i])<.004),`decal squashed at ${open}`);
    }
    assert.deepEqual(sample(0,true),sample(1,true));
  });
  test(`${name} eases into and out of attacks without a wrist velocity jump`,()=>{
    const grip=actionPhase=>actor.part(ink,'leftArm',{motion:moves[0],time:.4,actionPhase}).grip;
    for(const edge of [0,1]){
      const at=grip(edge),dir=edge?-1:1;
      const near=distance(at,grip(edge+dir*.002)),far=distance(at,grip(edge+dir*.004));
      assert.ok(near<=.32*far+1e-7,`phase ${edge}: ${near} vs ${far}`);
    }
  });
  test(`${name} keeps the raised prop beside the face and registered to the moving wrist`,()=>{
    const player=Number(name==='mage'),id=player?'wand':'sword';
    const window={HellWorld:{palette:()=>({}),build(){}},HellSwordsmanSkin:actor,HellMageSkin:actor};
    const context=vm.createContext({window});
    for(const module of ['render3d','models3d','demo-models-3d']){
      const filename=path.join(__dirname,'hellsite','src',module+'.js');
      vm.runInContext(fs.readFileSync(filename,'utf8'),context,{filename});
    }
    const cast=window.HellDemoModels3D,models=window.HellModels;
    let tip,reach;
    window.HellModels={...models,draw(d,kind,opt){
      if(kind===id)tip=models.meetingPoint(d,kind,opt);
      models.draw(d,kind,opt);
    }};
    window.Hell3D.capture(scene=>{
      for(const actionPhase of [0,.28,.5,.62,.8,1]){
        const o={player,heldWeapon:id,actionPhase,motion:moves[0],humanHead:true,parts:['rightArm','torso','leftLeg','rightLeg'],
          anchored:true,billboard:false,partAnchors:{},time:.5};
        cast.hero(scene,id,o);
        const face=cast.facePoint(scene,id,o);
        cast.withPartSocket(scene,id,o,'rightArm',()=>{
          const wrist=scene.ink.point(o.partAnchors.rightArm.wrist);
          reach??=distance(wrist,tip);
          assert.ok(Math.abs(distance(wrist,tip)-reach)<1e-5,'prop slid through the hand');
        });
        assert.ok(tip[0]<face[0]-.15,`${moves[0]} ${actionPhase}: prop crosses the face`);
      }
    });
  });
  function head(options){
    let mesh;
    actor.head({...ink,textured(vertices,normals){
      ink.textured(vertices,normals);
      mesh=vertices.slice();
    }},options);
    return mesh;
  }
  test(`${name} native face distinguishes focus, joy, surprise and pain without drifting`,()=>{
    const poses=new Map();
    for(const mood of ['idle','action','win','lose','shock','hurt','cheer','blink']){
      const mesh=head({mood});
      for(const [prior,other] of poses)
        assert.ok(mesh.some((v,i)=>v!==other[i]),`${mood} looks identical to ${prior}`);
      poses.set(mood,mesh);
    }
    assert.ok(head({mood:'idle'}).every((v,i)=>v===poses.get('idle')[i]),'reaction leaked into idle');
  });
  test(`${name} high-five contact changes the smile without moving the face socket`,()=>{
    const ready={highFive:.3,mood:'win'},hit={highFive:1,mood:'win'};
    const before=head(ready),after=head(hit);
    assert.ok(after.some((v,i)=>v!==before[i]),'contact has no facial reaction');
    assert.deepEqual(actor.facePoint(hit),actor.facePoint(ready));
  });
  test(`${name} gestures move the hand independently and return to idle`,()=>{
    const grip=o=>actor.part(ink,'leftArm',{time:.4,...o}).grip;
    const idle=grip({});
    const poses=[idle];
    for(const motion of moves){
      const hand=grip({motion,actionPhase:.5});
      for(const other of poses)assert.ok(distance(hand,other)>.01,motion);
      poses.push(hand);
      assert.deepEqual(grip({motion,actionPhase:1}),idle,motion);
    }
  });
  test(`${name} acting cannot displace a high-five contact`,()=>{
    const contact=o=>actor.part(ink,raised,{highFive:1,...o}).grip;
    const palm=contact({});
    for(const motion of moves)assert.deepEqual(contact({motion,time:2,actionPhase:.5,strength:1}),palm);
  });
  test(`${name} reduced-motion poses stay still across game ticks`,()=>{
    const pose=time=>actor.facePoint({motion:'cheer',actionPhase:.45,speaking:true,strength:1,lowMotion:true,time});
    assert.deepEqual(pose(.2),pose(1.3));
    const speech={mood:'win',speaking:true,lowMotion:true};
    const before=head({...speech,time:.2,voice:.15}),after=head({...speech,time:1.3,voice:.95});
    assert.ok(after.every((v,i)=>v===before[i]),'speech animates a reduced-motion face');
  });
}

test('witch gestures have distinct casting sockets and settle back into hover',()=>{
  const hands=(motion,actionPhase)=>witch.pose({motion,actionPhase},.65,0,false).hands.flat();
  const idle=hands('idle'),poses=[idle];
  for(const motion of ['taunt','summon','laugh','stagger']){
    const pose=hands(motion,.5);
    for(const other of poses)assert.ok(distance(pose,other)>.01,motion);
    poses.push(pose);
    assert.deepEqual(hands(motion,1),idle,motion);
  }
});

test('witch gathers low, drives both casting palms forward and settles',()=>{
  const pose=castProgress=>witch.pose({castProgress},.65,0,false);
  const idle=pose(),ready=pose(.3),strike=pose(.6),settled=pose(1);
  assert.ok(ready.eyes[1]<idle.eyes[1]&&strike.eyes[1]>idle.eyes[1]);
  for(const [i,hand] of strike.hands.entries()){
    assert.ok(hand[2]>ready.hands[i][2]&&hand[2]>idle.hands[i][2]);
    assert.deepEqual(settled.hands[i],idle.hands[i]);
  }
});

function witchFace(input,low=false){
  const {eyes,face,draw}=witch.pose(input,.65,0,low);
  const samples=new Map(),radius=distance(face[0],face[1])/2;
  draw({textured(vertices){
    for(let i=0;i<vertices.length;i+=3){
      const r=distance(eyes,vertices.subarray(i,i+3));
      if(r<radius)samples.set(i,r);
    }
  }});
  return samples;
}

test('witch changes her own face through the incantation, surprise and pain',()=>{
  const idle=witchFace({}),poses=[idle];
  for(const input of [{expression:'smirk'},{castProgress:.3},{castProgress:.6},
    {expression:'shock'},{expression:'hurt'}]){
    const next=witchFace(input);
    for(const previous of poses){
      assert.ok([...next].some(([i,r])=>Math.abs(r-previous.get(i))>.001),
        `face only moved rigidly for ${JSON.stringify(input)}`);
    }
    poses.push(next);
  }
  assert.deepEqual(witchFace({}),idle);
});

test('witch ward recovery does not snap the face open when the hurt label clears',()=>{
  function change(a,b){
    let peak=0;
    for(const [i,r] of a)if(b.has(i))peak=Math.max(peak,Math.abs(r-b.get(i)));
    return peak;
  }
  for(const low of [false,true]){
    const sample=(hit,expression)=>witchFace({hit,expression,recoil:0},low);
    const before=sample(.32,'hurt'),last=sample(.31,'hurt'),next=sample(.30),after=sample(.29);
    const step=change(last,next),nearby=Math.max(change(before,last),change(next,after));
    assert.ok(step>0&&step<2*nearby,`low=${low}: face jumped ${step} vs adjacent ${nearby}`);
  }
});

test('witch reduced motion suppresses drift, banking and speech between ticks',()=>{
  const still=(t,bank)=>{
    const {eyes,head,hands}=witch.pose({speaking:true,bank,flight:t},t,0,true);
    return {eyes,head,hands};
  };
  assert.deepEqual(still(.25,-1),still(1,1));
});
