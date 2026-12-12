const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const source = path.join(__dirname,'hellsite','src');
const window = {};
const context = vm.createContext({window});
function load(names){
  for(const name of names){
    const filename=path.join(source,name+'.js');
    vm.runInContext(fs.readFileSync(filename,'utf8'),context,{filename});
  }
}
load(['demo-form-tools','cart-crossfire','runaway-cart','cart-hud','runaway-cart-3d','demo-transform-3d','witch-dialogue']);

const {create,createTrial}=window.HellRunawayCart;
const forms=[{id:'sword',name:'검',level:0},{id:'wand',name:'지팡이',level:0}];
const dt=1/60, players=['p1','p2'];
const both=control=>({p1:{...control},p2:{...control}});
const neutral=()=>({});
const isLive=h=>!['broken','hit','passed'].includes(h.status);
const last=(view,type,id)=>view.events.findLast(event=>event.type===type&&(!id||event.id===id));
const tick=(game,input={})=>game.tick(dt,input);
const frames=(game,n,input={})=>{for(let i=0;i<n;i++)tick(game,input);};

function until(game,description,done,control=neutral,seconds=15){
  for(let frame=0;frame<=seconds/dt;frame++){
    const view=game.view();
    if(done(view))return view;
    if(tick(game,control(view)))break;
  }
  assert.fail(description);
}

function board(game){
  return until(game,'Both riders failed to board',v=>v.phase==='rails',()=>({p1:{x:1},p2:{x:-1}}),1);
}

function testBoardingAndTimeout(){
  const game=create(forms,271);
  tick(game,{p1:{action:true}});
  assert.equal(game.view().actors[0].boarded,false,'An action tap beside the cart does not board');
  const solo=until(game,'D did not board 1P',v=>v.actors[0].boarded,()=>({p1:{x:1}}),.5);
  assert.equal(solo.phase,'boarding');
  assert.equal(solo.actors[1].boarded,false);
  assert.equal(board(game).distance,0,'Travel waits until the two riders are seated');
  const initial=game.view();
  let result;
  for(let i=0;i<initial.timeLeft+4&&!result;i++)result=game.tick(0,{},1);
  assert.equal(result,'lose');
  assert.equal(game.view().reason,'timeout');
  assert.equal(game.view().distance,0,'The countdown advances independently of travel');
}

function testDirections(){
  const game=create(forms,701), neutralCart=create(forms,701);
  board(game);board(neutralCart);
  for(const input of [{p1:{x:-1,y:-1}},{p2:{x:-1,y:1}},{p1:{x:1,y:1},p2:{x:-1,y:-1}}]){
    frames(game,18,input);frames(neutralCart,18);
    assert.equal(game.view().targetLane,1);
    assert.equal(game.view().speed,neutralCart.view().speed);
  }
  tick(game,{p1:{x:-1}});
  assert.match(window.HellCartHUD.instructions(game.view()).label,/짝 기다리는 중/);
  tick(game,both({x:-1,y:-1}));
  assert.equal(game.view().targetLane,0);
  frames(game,8);
  assert.ok(game.view().laneHop>0,'Moving between lanes must lift the cart');
  const fast=until(game,'Matched throttle did not reach full speed',v=>v.speed>=v.maxSpeed,()=>both({y:-1}));
  const slow=until(game,'Matched brakes did not slow the cart',v=>v.speed<fast.speed*.72,()=>both({y:1}));
  assert.ok(slow.distance>fast.distance&&slow.braking>0);
  assert.ok(last(slow,'land')&&last(slow,'switch'));
}

function testJumpWindows(){
  for(const trial of [false,true])for(const timing of ['solo','staggered','late','early-tap','early-hold']){
    const game=trial?createTrial(0,forms,()=>0,1):create(forms,931);
    if(!trial)board(game);
    const pit=game.view().hazards.find(h=>h.type==='pit');
    let start,ready,health,jump,airborne=false,reserved=false;
    for(let frame=0;frame<20/dt;frame++){
      const v=game.view(),cue=v.jumpCue;
      if(cue?.reserved){reserved=true;health??=v.hp;}
      if(cue?.ready)ready??=frame;
      if(timing==='early-hold'&&cue&&!cue.reserved||timing==='early-tap'&&cue?.reserved&&!cue.ready&&cue.edge/v.speed<1.33)start??=frame;
      else if(!timing.startsWith('early')&&ready!==undefined)start??=ready;
      const input={};
      const gap=timing==='late'?25:timing==='staggered'?19:0;
      players.forEach((player,i)=>{
        const onset=start===undefined?Infinity:start+i*gap;
        input[player]=i&&timing==='solo'?{}:{action:frame===onset,held:frame>=onset&&(timing==='early-hold'||frame<onset+4)};
      });
      tick(game,input);
      const after=game.view();
      jump??=last(after,'jump',pit.id);
      airborne||=after.jump>0;
      if(cue?.reserved)assert(!after.events.some(e=>e.serial>(v.events.at(-1)?.serial??0)&&['shot','swing'].includes(e.type)),
        'Reserved gap inputs must not fire attacks');
      if(!isLive(pit)&&after.distance>pit.at+3)break;
    }
    const shouldJump=['staggered','early-hold','early-tap'].includes(timing);
    assert.ok(reserved&&ready!==undefined,`${timing}: no jump cue at the gap`);
    assert.equal(!!jump,shouldJump,`${timing}: cooperative jump`);
    assert.equal(airborne,shouldJump,`${timing}: visible jump`);
    assert.equal(game.view().hp,health-Number(!shouldJump),`${timing}: gap damage`);
    if(shouldJump)assert.ok(last(game.view(),'land',pit.id));
  }
}

function testOffLaneGap(){
  const game=create(forms,931);
  board(game);
  const fracture=game.view().hazards.find(h=>h.type==='pit'&&h.lanes.length===1);
  const safe=fracture.lane===0?1:fracture.lane-1;
  const near=until(game,'Off-lane gap not reached',v=>fracture.warning&&v.targetLane===safe&&!v.jumpTarget&&v.distance>74,
    v=>both({x:Math.sign(safe-v.targetLane),held:!!v.jumpCue?.ready}),24);
  assert.equal(near.jumpCue,null,'A break in a different rail must not claim the attack keys');
  tick(game,both({x:Math.sign(fracture.lane-safe)}));
  assert.equal(game.view().jumpCue?.id,fracture.id,'The warning follows the occupied track');
}

function testWarningAndDodge(){
  for(const dodge of [false,true]){
    const game=createTrial(1,forms,()=>0,1);
    const h=game.view().hazards.find(h=>h.type==='ward');
    const startingLane=h.lane,startingPosition=h.at;
    const first=until(game,'Monster did not start a visible approach',v=>!!last(v,'approach',h.id));
    tick(game,{p2:{action:true,held:true}});
    assert.ok(!last(game.view(),'shot',h.id),'A ranged attack must not pick off a monster before its windup');
    const wind=until(game,'Monster did not wind up',v=>!!last(v,'windup',h.id));
    assert(h.lane>startingLane&&h.at<startingPosition,'The monster must close the lateral and longitudinal distance');
    assert(wind.distance>first.distance,'The cart must keep moving during the approach');
    const health=wind.hp;
    const struck=until(game,'The telegraphed strike never ran',v=>!!last(v,'enemyStrike',h.id),
      ()=>dodge?both({x:1}):{},2);
    const warning=last(struck,'enemyStrike',h.id).at-last(struck,'windup',h.id).at;
    assert(warning>=.9,'The enemy struck before a pair could react');
    assert.equal(struck.hp,health-Number(!dodge));
    assert(struck.distance>wind.distance,'An unresolved enemy cannot stop the cart');
  }
}

function fight(mode,roll,roster=forms){
  const game=window.HellFormTools.wrap(0,mode,roster,createTrial(mode,roster,()=>roll,1),undefined,true);
  const h=game.view().hazards.at(-1);
  const order=h.dual?h.sequence:[mode];
  if(h.dual)assert.ok(order.length>=2&&order.length<=3&&new Set(order).size===2);
  for(const [index,player] of order.entries()){
    const ready=until(game,'The requested player never came in attack range',v=>v.toolRequests[player],v=>both({held:!!v.jumpCue?.ready}));
    assert.equal(ready.toolRequests[1-player],null,'Only the owner of the displayed weapon should be prompted');
    if(roster===forms){
      tick(game,{[players[1-player]]:{action:true,held:true}});
      until(game,'Wrong-order swing or shot never finished',v=>!v.combat[1-player]);
      assert.ok(isLive(h),'The wrong weapon must not break a single or dual enemy');
      if(h.dual)assert.equal(h.seqIndex,index,'An out-of-order hit must preserve progress');
    }
    const serial=game.view().events.at(-1)?.serial??0;
    const input={[players[player]]:{action:true,held:true}};
    const form=roster[player].id;
    if(['pickaxe','crystal'].includes(form)){frames(game,16,input);tick(game);}
    else if(['shield','lantern','torch','bellows'].includes(form))frames(game,21,input);
    else tick(game,input);
    const event=mode===2?'teamHit':'break';
    until(game,`${h.type} step ${index+1}: ${form} missed`,v=>v.events.some(e=>e.serial>serial&&e.type===event&&e.id===h.id&&e.player===player),neutral,2);
    if(h.dual)assert.equal(h.seqIndex,index+1);
  }
  const end=game.view();
  assert.ok(last(end,'break',h.id),'The cooperative enemy must fall once both players hit it');
  assert.ok(end.boost>0,'A successful attack must earn a boost');
  return end;
}

function testAttackInputAndForms(){
  for(const mode of [0,1,2])fight(mode,.5);
  fight(2,.25);
  const team=fight(2,.25,[{id:'rope'},{id:'bucket'}]);
  assert.ok(last(team,'quenchSteam'),'Water plus rope must keep its shared combo');
  for(const [close,range] of [['hammer','lantern'],['pickaxe','crystal'],['barrel','torch'],['shield','key'],['shield','bellows']]){
    fight(2,.25,[{id:close},{id:range}]);
  }
}

function testCrashesBoostAndShield(){
  const game=create(forms,931);
  board(game);
  const {hp,hazards:[first,second]}=game.view();
  Object.assign(second,{at:first.at+4,lane:1,lanes:[1]});
  const crashed=until(game,'The two rocks were not reached',v=>!!last(v,'hit',second.id),()=>both({y:-1}));
  assert.ok(last(crashed,'hit',second.id).at-last(crashed,'hit',first.id).at<1);
  assert.equal(crashed.hp,hp-2,'Separate collisions can each cost health');

  const shield=create([{id:'shield'},forms[1]],931);
  board(shield);
  const blocked=until(shield,'The shield did not intercept the opening rock',v=>!!last(v,'shieldBlock'));
  assert.equal(blocked.hp,blocked.maxHp);

  const trial=createTrial(0,forms,()=>0,1);
  const boosted=until(trial,'A clean rock dodge did not boost the cart',v=>v.boostCue?.kind==='dodge',()=>both({y:-1}));
  const damage=until(trial,'A missed jump did not cost a heart',v=>!!last(v,'hit')&&last(v,'hit').hazard==='pit',()=>both({y:-1}));
  assert.equal(damage.hp,boosted.hp-1);
  assert.equal(damage.boost,0);
  assert.ok(damage.speed<boosted.maxSpeed);
}

function control(view,held,noticed,frame,reaction,accelerate=false){
  const input={};
  let lane=view.targetLane,y=accelerate?-1:0;
  if(view.phase==='boarding')return {p1:{x:1},p2:{x:-1}};
  if(view.phase==='braking'){
    lane=view.brake.targetLane;
    y=1;
  }else if(view.next?.type==='rock'&&view.next.ahead<20&&view.next.lanes.includes(lane)){
    lane=[0,1,2].filter(track=>!view.next.lanes.includes(track)).sort((a,b)=>Math.abs(a-lane)-Math.abs(b-lane))[0];
  }
  players.forEach((key,i)=>{
    const req=view.toolRequests[i];
    const cue=view.jumpCue?.ready?view.jumpCue.id:!view.jumpTarget&&req?`${i}:${view.next?.id}:${view.team?.label??''}`:null;
    if(cue&&!noticed.has(cue))noticed.set(cue,frame);
    const reacted=cue&&frame-noticed.get(cue)>=reaction;
    const active=!!(reacted&&(view.jumpCue?.ready||req==='hold'||req==='tap'&&!held[i]));
    input[key]={x:Math.sign(lane-view.targetLane),y,held:active,action:active&&!held[i]};
    held[i]=active;
  });
  return input;
}

function testCompleteRides(){
  const courses=new Set(), patterns=new Set(), sounds=new Set();
  let wins=0;
  for(const seed of [151,271,431,701,931,1031,1691,3001,3833,12221,31939,45093]){
    const game=create(forms,seed), guide=window.HellCartHUD.guide(), held=[false,false], noticed=new Map();
    const {length,hazards}=game.view();
    assert.equal(length,640);
    const late=hazards.filter(h=>h.at>=320&&h.at<length);
    assert.ok(late.filter(h=>['monster','ward','skeleton','bolt'].includes(h.type)).length>=10);
    assert.ok(late.filter(h=>['rock','pit'].includes(h.type)).length>=9);
    const duals=hazards.filter(h=>h.dual);
    assert.ok(duals.length>=4);
    for(const h of duals){
      assert.equal(h.sequence.length,h.at<300?3:4);
      assert.deepEqual([...new Set(h.sequence)].sort(),[0,1]);
      patterns.add(h.sequence.join(''));
    }
    courses.add(hazards.map(h=>`${h.type}/${h.lane}/${h.at}`).join());
    const hitsByEnemy=new Map(duals.map(h=>[h.id,[]])),wrongTried=new Set();
    let outcome, checkedStop=false, soundAt=0;
    let steerLesson=false,jumpLesson=false,teamLesson=false,lateSwitch=false,lateJump=false,lateCue=false;
    for(let frame=0;frame<(game.duration+3)/dt&&!outcome;frame++){
      const view=game.view();
      const input=control(view,held,noticed,frame,36);
      if(view.phase==='braking')checkedStop=true;
      const step=dt*guide.advance(view,dt);
      const lesson=guide.current;
      if(lesson?.kind==='rock')steerLesson||=lesson.keys.join('/')==='A/←';
      if(lesson?.kind==='pit')jumpLesson||=lesson.keys.join('/')==='SPACE/ENTER';
      if(lesson?.kind==='skeleton'){
        const h=duals.find(h=>h.id===lesson.hazardId),player=h.sequence[h.seqIndex];
        assert.deepEqual(Array.from(lesson.keys),player?[null,'ENTER']:['SPACE',null]);
        assert.equal(lesson.icon,player?'wand':'sword');
        if(view.toolRequests[player]&&!wrongTried.has(h.id)){
          assert.equal(h.seqIndex,0);
          wrongTried.add(h.id);
          input[players[1-player]].held=input[players[1-player]].action=true;
        }
        teamLesson=true;
      }
      if(view.progress>=.5){
        assert.ok(!lesson?.lesson&&step===dt,'Second-half key badges must never slow the ride');
        lateCue||=!!lesson;
      }
      const previousSerial=view.events.at(-1)?.serial??0;
      outcome=game.tick(step,input,step);
      const after=game.view();
      const newEvents=after.events.filter(e=>e.serial>previousSerial);
      for(const e of newEvents)if(e.type==='teamHit')hitsByEnemy.get(e.id).push(e.player);
      if(after.progress>=2/3){
        lateSwitch||=newEvents.some(e=>e.type==='switch');
        lateJump||=newEvents.some(e=>e.type==='jump');
      }
      soundAt=window.HellCartHUD.sound(after,soundAt,sound=>sounds.add(sound));
    }
    const end=game.view();
    assert.equal(outcome,'win',`Seed ${seed}: a pair peaking at 600 ms reactions should clear`);
    assert.ok(checkedStop&&end.hp>=2&&end.timeLeft>5,`Seed ${seed}: clear lacked margin`);
    assert.ok(steerLesson&&jumpLesson&&teamLesson,'The first half teaches steering, paired jumping, and two hits on the spectral skeleton');
    assert.ok(lateSwitch&&lateJump,'A careful pair must steer and jump through the late combinations');
    assert.ok(lateCue,`Seed ${seed}: approaching hazards in the second half must still show key badges`);
    assert.equal(end.reason,'stopped');
    for(const h of duals){
      assert.equal(h.status,'broken',`Seed ${seed}: ${h.id} did not allow enough time for its sequence`);
      assert.equal(h.seqIndex,h.sequence.length);
      assert.ok(wrongTried.has(h.id),'Test the rejected weapon before attacking in order');
      assert.deepEqual(hitsByEnemy.get(h.id),Array.from(h.sequence),'Only matching attacks should count, in badge order');
    }
    wins++;
  }
  assert.ok(courses.size>8,'Different seeds should still vary the route');
  assert.ok(patterns.size>4,'Riders should encounter varied weapon orders');
  for(const name of ['cartDepart','cartSwitch','cartJump','cartLand','cartAmbush','cartBreak','cartBrake'])assert.ok(sounds.has(name),`${name} not heard`);

  const idle=create(forms,151);
  board(idle);
  let outcome;
  for(let i=0;i<(idle.duration+3)/dt&&!outcome;i++)outcome=tick(idle);
  assert.equal(outcome,'lose','An idle pair cannot coast to a clear');
  assert.equal(idle.view().phase,'lost');
  for(const seed of [151,701,12221,31939,45093])for(const result of ['win','lose']){
    const game=create(forms,seed);
    game.setAutopilot(result);
    let actual;
    for(let i=0;i<game.duration/dt&&!actual;i++)actual=tick(game);
    const end=game.view();
    assert.equal(actual,result,`Seed ${seed}: ${result} autopilot must finish within ${game.duration}s`);
    assert.equal(end.reason,result==='win'?'stopped':'crash');
    if(result==='win')assert.equal(end.hp,end.maxHp,`Seed ${seed}: win autopilot took damage`);
  }
  return wins;
}

function testRockLessonOffersBreak(){
  for(const [id,gesture] of [['pickaxe',/SPACE.*모아 놓기/],['hammer',/^SPACE$/]]){
    const game=create([{id},forms[1]],151), guide=window.HellCartHUD.guide();
    board(game);
    until(game,'Did not reach the opening boulder',view=>{
      guide.advance(view,dt);
      return guide.current?.kind==='rock';
    });
    assert.deepEqual(Array.from(guide.current.keys),['A','←'],'The break option must preserve shared steering');
    assert.match(guide.current.breakKey,gesture,'The opening boulder must show the equipped tool’s break gesture');
  }
}

function testBoardRounds(){
  for(let mode=0;mode<3;mode++)for(const accelerate of [false,true]){
    const game=createTrial(mode,forms,()=>.72,2), held=[false,false], noticed=new Map();
    let result;
    until(game,'An idle board did not restart the route',v=>!!v.reset,neutral,14);
    assert.equal(game.progress(),0);
    const elapsed=game.view().elapsed;
    for(let i=0;i<32/dt&&!result;i++){
      const view=game.view();
      if(view.complete===0)assert.ok(view.elapsed-elapsed<10.8,'A cruising pair needs room to finish before the board turns');
      result=tick(game,control(view,held,noticed,i,12,accelerate));
    }
    assert.equal(result,'win','Boss route must remain solvable after a missed stop');
    assert.equal(game.progress(),1);
  }
}

function testStationBraking(){
  for(const miss of [false,true]){
    const game=create(forms,151), held=[false,false], noticed=new Map();
    let frame=0;
    const input=v=>control(v,held,noticed,frame++,20);
    const station=until(game,'The cart did not reach the station',v=>v.phase==='braking',input,game.duration);
    if(miss){
      let result;
      for(let i=0;i<8/dt&&!result;i++){
        const command=input(game.view());
        for(const player of players)if(command[player])command[player].y=0;
        result=tick(game,command);
      }
      const end=game.view();
      assert.equal(result,'win','Arriving at the finish without holding the brake must still win');
      assert.equal(end.reason,'stopped');
      assert.equal(end.hp,station.hp,'Arriving without the brake must not cost a heart');
      continue;
    }else{
      const confirmed=until(game,'The station did not confirm both players braking',v=>v.brake.hold>=v.brake.required,input,8);
      game.tick(0,{},confirmed.timeLeft);
    }
    let result;
    for(let i=0;i<8/dt&&!result;i++)result=tick(game,miss?input(game.view()):{});
    assert.equal(result,'win',miss?'Players must be able to recover from a missed stop':'Releasing both keys after confirmation must not undo the stop');
  }
}

function testTransformFaces(){
  window.HellWitchSkin=require('./witch-skin-fixture.cjs');
  load(['render3d','models3d','demo-models-3d','demo-tool-effects-3d']);
  const mesh=name=>JSON.parse(fs.readFileSync(path.join(source,'../art/models',name+'.json'),'utf8'));
  const objects=mesh('demo-meshes');
  // The production build replaces six older shells and adds four more face-bearing forms.
  // Use its exact load order when testing UV coverage and surface support.
  window.HellDemoMeshes={...objects,...mesh('hero-upgrades-meshes'),...mesh('body-parts-meshes'),...mesh('moon-cast')};
  window.HellWorld={palette:()=>({}),build:()=>{}};
  const scene=window.Hell3D.view({width:960,height:540,getContext:()=>null});
  const actors=[{x:-.55,y:.72,z:0,size:1.43,player:0},{x:.55,y:.72,z:0,size:1.43,player:1}];
  const begin=()=>scene.begin('test',{eye:[-1.24,4.13,-6.91],target:[0,1.16,3.83],fov:47.4},1.22);
  const playerInk=player=>['idle','action','win','lose','blink','shock','hurt','cheer']
    .flatMap(mood=>scene.ink.decals[window.HellModels.faceTile(player,mood)]);
  function verify(label,player){
    const {ink}=scene, decals=playerInk(player), triangles=[];
    assert.ok(decals.length>0,label+' has no expression');
    // Read the actual Float32 upload, but do the geometric proof in double precision.
    // Signed barycentric error alone scales inversely with the width of a sliver:
    // at a shared edge measure the world-space distance to its closest point.
    const data=Array.from(ink.data);
    for(let i=0;i<data.length;i+=36){
      const [a,b,c]=[0,12,24].map(offset=>data.slice(i+offset,i+offset+3));
      const axis=b.map((v,i)=>v-a[i]),edge=c.map((v,i)=>v-a[i]);
      const dot=(u,v)=>u.reduce((prod,n,i)=>prod+n*v[i],0);
      const d00=dot(axis,axis),d01=dot(axis,edge),d11=dot(edge,edge),den=d00*d11-d01*d01;
      if(den<1e-16)continue;
      const lo=a.map((n,i)=>Math.min(n,b[i],c[i])-1e-6),hi=a.map((n,i)=>Math.max(n,b[i],c[i])+1e-6);
      triangles.push(vertices=>vertices.every(point=>{
        for(let i=0;i<3;i++)if(point[i]<lo[i]||point[i]>hi[i])return false;
        const w=point.map((v,i)=>v-a[i]),d20=dot(w,axis),d21=dot(w,edge);
        const s=(d11*d20-d01*d21)/den,t=(d00*d21-d01*d20)/den;
        const nearSegment=(x,y)=>{
          const u=y.map((v,i)=>v-x[i]),delta=point.map((v,i)=>v-x[i]);
          const f=Math.max(0,Math.min(1,dot(delta,u)/(dot(u,u)||1)));
          return delta.every((v,i)=>Math.abs(v-f*u[i])<1e-6);
        };
        if(s<0||t<0||s+t>1)return nearSegment(a,b)||nearSegment(b,c)||nearSegment(c,a);
        return w.every((v,i)=>Math.abs(v-s*axis[i]-t*edge[i])<1e-6);
      }));
    }
    for(let i=0;i<decals.length;i+=15){
      const patch=[0,5,10].map(offset=>decals.slice(i+offset,i+offset+3).map(Math.fround));
      assert.ok(triangles.some(contains=>contains(patch)),label+' has ink unsupported by its mesh');
    }
    for(const [u,v] of [[.12,.3],[.25,.2],[.75,.2],[.85,.3],[.2,.5],[.5,.5],[.8,.5],[.5,.85]]){
      let inside=false;
      for(let i=0;i<decals.length&&!inside;i+=15){
        const [a,b,c]=[3,8,13].map(offset=>[decals[i+offset],decals[i+offset+1]]);
        const den=(b[1]-c[1])*(a[0]-c[0])+(c[0]-b[0])*(a[1]-c[1]);
        if(Math.abs(den)<1e-12)continue;
        const l1=((b[1]-c[1])*(u-c[0])+(c[0]-b[0])*(v-c[1]))/den;
        const l2=((c[1]-a[1])*(u-c[0])+(a[0]-c[0])*(v-c[1]))/den;
        inside=l1>=-1e-6&&l2>=-1e-6&&l1+l2<=1+1e-6;
      }
      assert.ok(inside,label+' crops its face at UV '+u+','+v);
    }
  }
  const faces=[...Object.keys(objects).filter(id=>id!=='witch'),'magnet','drum','umbrella','pan'];
  for(const [index,id] of faces.entries()){
    assert.ok(window.HellDemoMeshes[id]?.vertices?.length,id+' must have a mesh');
    const actor=actors[index%2];
    begin();
    window.HellDemoModels3D.hero(scene,{id,level:index%4},{...actor,moving:1,action:.89,ry:.25,rz:-.49});
    verify(id,actor.player);
  }
  for(const [player,id] of ['sword','wand'].entries())for(let level=0;level<=3;level++){
    begin();
    window.HellDemoModels3D.hero(scene,{id,level},{...actors[player],action:1,moving:1,rz:.39});
    verify(id+' +'+level,player);
  }
  const spells=window.HellDemoTransform3D,anchor={x:-2.95,y:.22,z:2.6,ry:Math.PI,size:1.05};
  const result={id:'shield',name:'방패'};
  const effect={player:0,forms,result,eligibleIds:['shield'],focusId:'shield',reducedMotion:true};
  assert.equal(spells.resultText({player:0,result}),"1P는 '방패'가 돼 버렸다!");
  assert.equal(spells.resultText({player:1,result:{name:'광석 결정'}}),"2P는 '광석 결정'이 돼 버렸다!");
  const faceCenter=(time,live)=>{
    begin();
    const frame={...effect,time};
    if(live&&spells.showPlayer(frame,0,true))window.HellDemoModels3D.hero(scene,time>=spells.timeline.bind?result:forms[0],actors[0]);
    spells.draw(scene,frame,{actors,anchors:{shield:anchor},manifest:false,live});
    const ink=playerInk(0),xs=[];
    for(let i=0;i<ink.length;i+=5)xs.push(ink[i]);
    assert.ok(xs.length>0&&Math.max(...xs)-Math.min(...xs)<.65,'The sequence must show exactly one face');
    return xs.reduce((sum,x)=>sum+x,0)/xs.length;
  };
  assert.ok(spells.showProp({...effect,time:3.8},result));
  assert.ok(!spells.showProp({...effect,time:4.1},result));
  const shelf=faceCenter(spells.timeline.bind,false);
  assert.ok(Math.abs(shelf-anchor.x)<.4);
  assert.ok(faceCenter(4.64,false)>shelf+1);
  assert.ok(Math.abs(faceCenter(5.39,false)-actors[0].x)<.45);
  assert.ok(Math.abs(faceCenter(spells.timeline.bind,true)-actors[0].x)<.45);
  const upgradeAPI=window.HellDemoUpgrade3D,upgrade=upgradeAPI.create(forms);
  assert.equal(upgradeAPI.advance(upgrade,.5).bound,false);
  assert.equal(upgradeAPI.advance(upgrade,.5).bound,true);
  assert.deepEqual(Array.from(upgrade.next,f=>[f.id,f.name,f.level]),[['sword','검',1],['wand','지팡이',1]]);
  begin();
  for(const actor of actors){
    upgradeAPI.drawHero(scene,upgrade,actor);
    verify('upgrade reveal',actor.player);
  }
  assert.equal(upgradeAPI.advance(upgrade,2).done,true);
}

function testGuideFlanks(){
  const riders=[.84,-.84].map(x=>({x,y:.72,z:-.13,size:1.68}));
  for(const [width,height] of [[1280,720],[844,390]]){
    const scene=window.Hell3D.view({width,height,getContext:()=>null});
    scene.begin('cart',{eye:[0,3.76,-5.15],target:[0,1.18,4.43],fov:48},0);
    const positions=window.HellRunawayCart3D.guidePositions(scene,riders,{left:0,right:width,top:0,bottom:height});
    for(const lesson of [true,false])positions.forEach((pos,i)=>{
      const style=window.HellCartHUD.guideStyle(pos,i,width,lesson);
      const edge=i?parseFloat(style.left)*width/100:(1-parseFloat(style.right)/100)*width;
      const chest=scene.project(riders[i].x,1.5,-.13);
      assert.ok((i?1:-1)*(edge-chest.x)>height*.1,'The entire keycap must sit outside its rider');
      assert.ok(Math.abs(parseFloat(style.top)*height/100-chest.y)<height*.05);
      assert.ok(parseFloat(style.fontSize)>=(lesson?20:17),'Key labels must remain readable on a short viewport');
    });
  }
}

testBoardingAndTimeout();
testDirections();
testJumpWindows();
testOffLaneGap();
testWarningAndDodge();
testAttackInputAndForms();
testCrashesBoostAndShield();
testStationBraking();
testRockLessonOffersBreak();
const manualWins=testCompleteRides();
testBoardRounds();
testTransformFaces();
testGuideFlanks();
console.log(JSON.stringify({manualWins,bossModes:3,cooperativeJump:true,telegraphedAttacks:true,cooperativeEnemy:true,stopLane:true,transform:true}));
