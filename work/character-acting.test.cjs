const {test}=require('node:test');
const assert=require('node:assert/strict');
const witch=require('./witch-skin-fixture.cjs');
const ink={group(_,draw){draw();},textured(vertices,normals){
  assert.ok(vertices.every(Number.isFinite)&&normals.every(Number.isFinite));
}};
const distance=(a,b)=>Math.hypot(...a.map((v,i)=>v-b[i]));

for(const [name,raised,moves] of [
  ['swordsman','leftArm',['rally','salute','brace','cheer','bow']],
  ['mage','rightArm',['spell','wave','conjure','cheer','bow']]
]){
  const actor=witch.load(name);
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
