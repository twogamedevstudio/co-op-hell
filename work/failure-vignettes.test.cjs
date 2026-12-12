const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const window={HellWitchSkin:require('./witch-skin-fixture.cjs'),
  HellDemoMeshes:require('./hellsite/art/models/moon-cast.json')};
const context=vm.createContext({window});
for(const name of ['render3d','world3d','models3d','demo-models-3d','witch-dialogue','witch-failure','demo-transform-3d']){
  const filename=path.join(__dirname,'hellsite','src',name+'.js');
  vm.runInContext(fs.readFileSync(filename,'utf8'),context,{filename});
}
const {HellDemoTransform3D:fx,HellDemoModels3D:models,HellWitchFailure:failure}=window;
const view={eye:[0,2.35,8.1],target:[0,1.32,0],fov:34};
const {impact,duration}=failure.bounds();

function frame(vignette,player,storyTime,reducedMotion=false,elapsed=storyTime){
  const {spellTime:time,witchTalk}=failure.sample(storyTime);
  const forms=[{id:'sword'},{id:'wand'}];
  const id=(player?['lantern','bucket','bellows','drum','umbrella']:['barrel','rope','shield','magnet','pan'])[vignette];
  const result={id,name:id};
  const spell={vignette,elapsed,storyTime,time,reducedMotion,player,forms,result,mutationId:result.id,
    witchTalk:witchTalk&&{...witchTalk,vignette,player,mutationId:result.id}};
  const camera=fx.failureCamera(spell,view,reducedMotion);
  const actors=forms.map((form,i)=>({player:i,x:i?1.65:-1.65,y:.12,z:.2,
    size:models.chamberSize(form,2.15),time,lowMotion:reducedMotion}));
  const anchors={[result.id]:{x:(player?1:-1)*.48,y:.18,z:.04,size:1.57}};
  let faces,overhead;
  const moods=[];
  window.Hell3D.capture(scene=>{
    scene.begin('transparent',camera,time);
    forms.forEach((form,i)=>{if(fx.showPlayer(spell,i))models.hero(scene,form,actors[i]);});
    const owner=new Map();
    const observe=draw=>(...args)=>{
      const {player,mood}=args.at(-1);
      const before=scene.ink.decals.map(v=>v.length);
      draw(...args);
      scene.ink.decals.forEach((v,tile)=>{
        if(v.length>before[tile]){
          owner.set(tile,player);
          moods[player]=mood;
        }
      });
    };
    window.HellDemoModels3D={...models,hero:observe(models.hero),face:observe(models.face)};
    try{fx.draw(scene,spell,{actors,anchors});}
    finally{window.HellDemoModels3D=models;}
    assert.ok(scene.ink.data.every(Number.isFinite),`scene ${vignette}, ${storyTime}s: invalid mesh coordinates`);
    if(reducedMotion&&vignette===4){
      const mesh=scene.ink.data;
      let top=-Infinity;
      for(let i=0;i<mesh.length;i+=12){
        // Measure the foreground silhouette, not the taller witch behind the players.
        if(mesh[i+2]<0||mesh[i+1]<=top)continue;
        const point=scene.project(mesh[i],mesh[i+1],mesh[i+2]);
        if(point.visible&&point.y>=0&&point.y<540&&point.x>0&&point.x<960){
          top=mesh[i+1];
          overhead=point;
        }
      }
    }
    faces=forms.map((_,i)=>{
      const points=[];
      scene.ink.decals.forEach((vertices,tile)=>{
        if(owner.get(tile)!==i)return;
        for(let n=0;n<vertices.length;n+=5)points.push(scene.project(...vertices.slice(n,n+3)));
      });
      assert.ok(points.length&&points.every(p=>p.visible&&p.x>0&&p.x<960&&p.y>0&&p.y<540),
        `scene ${vignette}, ${storyTime}s: ${i+1}P face outside playfield or missing`);
      return ['x','y','depth'].map(axis=>{
        const values=points.map(p=>p[axis]);
        return (Math.min(...values)+Math.max(...values))/2;
      });
    });
  });
  return {camera,faces,moods,line:window.HellWitchDialogue.line(spell.witchTalk),overhead};
}

test('the captured player flinches while the partner watches each mishap',()=>{
  for(const [id,t] of [[0,3.8],[1,3.7],[2,4.45],[3,4.3],[4,3.65]]){
    const player=id%2,moods=frame(id,player,t).moods;
    assert.equal(moods[player],'hurt',`scene ${id} capture`);
    assert.equal(moods[1-player],'shock',`scene ${id} witness`);
  }
  assert.deepEqual(frame(1,0,2.7).moods,['cheer','win']);
  assert.deepEqual(frame(2,1,1.6).moods,['shock','action']);
});

test('the detached face reacts to the hit, hovering and the new body even with motion reduced',()=>{
  const bind=impact+fx.timeline.bind-fx.timeline.impact;
  for(const low of [false,true]){
    const moods=t=>frame(0,1,t,low).moods;
    assert.deepEqual(moods(impact),['shock','hurt']);
    assert.deepEqual(moods(impact+1),['action','shock']);
    assert.deepEqual(moods(bind+.1),['shock','hurt']);
    assert.deepEqual(moods(duration),['cheer','lose']);
  }
});

test('reduced motion holds both players in place during pursuit, capture and reaction',()=>{
  for(let id=0;id<5;id++){
    const player=id%2,partner=1-player,start=frame(id,player,.8,true);
    const still=(shot,i)=>{
      const [x,y]=start.faces[i],[u,v]=shot.faces[i];
      assert.ok(Math.hypot(u-x,v-y)<6,`scene ${id}: ${i+1}P moved across the stage`);
    };
    for(const t of [2.3,3.65,4.6,impact-.01]){
      const shot=frame(id,player,t,true);
      still(shot,player);still(shot,partner);
    }
    still(frame(id,player,impact+1.5,true),partner);
  }
});

test('reduced-motion claw stays over the selected hero instead of dropping or crossing the room',()=>{
  for(const player of [0,1]){
    const {overhead,faces}=frame(4,player,1.5,true);
    assert.ok(Math.abs(overhead.x-faces[player][0])<50&&overhead.y<faces[player][1],
      `capture at ${overhead.x},${overhead.y} not above ${faces[player]}`);
    for(const t of [2.5,3.9,5.4])assert.deepEqual(frame(4,player,t,true).overhead,overhead);
  }
});

test('reduced-motion face holds until lock and binds without a moving close-up',()=>{
  const lock=impact+fx.timeline.lock-fx.timeline.impact;
  const bind=impact+fx.timeline.bind-fx.timeline.impact;
  const face=t=>frame(2,0,t,true).faces[0];
  const original=face(impact),landing=face(lock+.01);
  assert.deepEqual(face(lock-.01),original);
  assert.ok(Math.abs(landing[0]-480)<Math.abs(original[0]-480));
  assert.deepEqual(face(bind-.01),landing);
  assert.deepEqual(face(bind+.01),face(duration));
});

test('story failures stage five different shots and taunts on the sampled clock',()=>{
  const shots=new Set(),lines=new Set(),blocking=new Set();
  for(let id=0;id<5;id++){
    const shot=frame(id,0,3.6);
    assert.deepEqual(frame(id,0,3.6,false,1.8),shot);
    shots.add(JSON.stringify(shot.camera));
    lines.add(shot.line);
    blocking.add(JSON.stringify(shot.faces));
    assert.deepEqual(frame(id,1,4.6,true).camera,view);
  }
  assert.equal(shots.size,5);
  assert.equal(blocking.size,5);
  assert.equal(lines.size,5);
});

test('either target detaches in place while the partner stays through impact and skip',()=>{
  for(let id=0;id<5;id++)for(const player of [0,1]){
    const before=frame(id,player,impact-.001),after=frame(id,player,impact);
    for(const i of [0,1]){
      const [x,y]=before.faces[i], [u,v]=after.faces[i];
      assert.ok(Math.hypot(u-x,v-y)<10,`scene ${id}: ${i+1}P jumped at impact`);
    }
    const bind=impact+fx.timeline.bind-fx.timeline.impact;
    const [x,y]=frame(id,player,bind-.001).faces[player];
    const [u,v]=frame(id,player,bind+.001).faces[player];
    assert.ok(Math.hypot(u-x,v-y)<10,`scene ${id}: ${player+1}P missed the receiving object`);
    assert.ok(Math.abs(u-480)<Math.abs(after.faces[player][0]-480),`scene ${id}: wrong player transformed`);
    frame(id,player,failure.skipElapsed());
    assert.deepEqual(frame(id,player,duration).camera,view);
  }
});
