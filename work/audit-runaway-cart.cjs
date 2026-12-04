const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const source = path.join(__dirname, 'hellsite', 'src');
const window = {};
const context = vm.createContext({window});
for (const name of ['demo-form-tools', 'cart-crossfire', 'runaway-cart', 'cart-hud']) {
  const filename = path.join(source, name + '.js');
  vm.runInContext(fs.readFileSync(filename, 'utf8'), context, {filename});
}

const {create} = window.HellRunawayCart;
const forms = [
  {id:'sword', name:'검', ability:'cut', level:0},
  {id:'wand', name:'지팡이', ability:'cast', level:0},
];
const dt = 1/60;
const neutral = () => ({p1:{}, p2:{}});
const roleKey = ['p1','p2'];
const twoTools = [
  [{id:'shield',name:'방패',ability:'guard',level:0},{id:'torch',name:'횃불',ability:'light',level:0}],
  [{id:'cart',name:'광차',ability:'carry',level:0},forms[1]],
];
const driving = new Set(['rails','ambush','climax','braking']);
const live = hazard => hazard.status==='ahead'||hazard.status==='engaged';
const attackable = hazard => Number.isInteger(hazard.role) && hazard.role>=0 && hazard.role<=1;
const occupies = (hazard,lane) => hazard.lanes?.includes(lane) || hazard.lane===lane;
const identity = hazard => [hazard.id,hazard.role,hazard.lane].join(':');

function towardSeats(view) {
  const input=neutral();
  for(const [index,player] of roleKey.entries()){
    const actor=view.actors[index];
    if(actor.boarded)continue;
    const dx=(index ? .55 : -.55)-actor.x,dz=.13-actor.z;
    input[player].x=Math.abs(dx)>.12?Math.sign(dx):0;
    input[player].y=Math.abs(dz)>.12?Math.sign(dz):0;
  }
  return input;
}

function enterRails(game) {
  for(let i=0;i<180&&game.view().phase==='boarding';i++)game.tick(dt,towardSeats(game.view()),dt);
  assert.equal(game.view().phase,'rails');
}

const targetActive=target=>target.status!=='defeated'&&target.status!=='hit';

function steerAim(control,aim,target){
  const weak=target.weak??target;
  const dx=weak.x-aim.x,dy=weak.y-aim.y;
  const width=weak.radiusX??target.radiusX,height=weak.radiusY??target.radiusY;
  if(Math.abs(dx)>width*.16)control.x=Math.sign(dx);
  if(Math.abs(dy)>height*.16)control.y=Math.sign(dy);
  return Math.hypot(dx/width,dy/height)<.66;
}

function cockpitInput(view,input,frame,notice,down,lastAttack,reaction,skipDefense){
  const {aim,targets}=view.crossfire;
  const time=frame*dt;
  for(const target of targets){
    const cue=identity(target);
    if(targetActive(target)&&!notice.has(cue))notice.set(cue,time);
  }
  for(const [index,player] of roleKey.entries()){
    const candidates=targets.filter(target=>target.role===index&&targetActive(target)&&
      (!skipDefense||target.type!=='bolt')&&time-(notice.get(identity(target))??Infinity)>=reaction);
    const target=candidates.find(candidate=>candidate.type==='bolt'&&candidate.vulnerable)??
      candidates.find(candidate=>candidate.vulnerable)??candidates[0];
    if(!target)continue;
    const control=input[player];
    const aligned=steerAim(control,aim[index],target);
    if(aligned&&target.vulnerable){
      const tool=view.tools?.[index];
      if(!tool||tool.gesture==='native'||tool.gesture==='double'){
        if(frame-lastAttack[index]>=16){
          control.held=true;
          lastAttack[index]=frame;
        }
      }else if(tool.gesture==='release')control.held=tool.step!=='release';
      else{
        control.held=true;
        if(tool.direction==='down')control.y=1;
        else if(tool.direction)control.x=tool.direction==='left'?-1:1;
      }
      control.action=!!control.held&&!down[index];
    }
  }
}

function manual(seed, {reaction=.28, ignoreRole=false, party=forms, probeMelee=false, skipDefense=false} = {}) {
  const game=create(party,seed), noticed=new Map(), warningAge=new Map(), course=new Map(), events=new Set();
  const phases=[], gates=[], damage=[], down=[false,false],lastAimAttack=[-99,-99];
  let result, lastLanePress=-99, lastAttack=-99, peakSpeed=0, jump=false, skeletonHits=0;
  const shots=new Map();
  let minimumWarning=Infinity, sawWrongRole=false, sawFlight=false, delayedWandHit=false;
  let checkMiss=null, witnessedMiss=false, interceptedBolts=0, defensiveHits=0;

  for(let frame=0;frame<12000&&!result;frame++){
    const before=game.view();
    if(phases.at(-1)!==before.phase)phases.push(before.phase);
    peakSpeed=Math.max(peakSpeed,before.speed);
    jump||=before.jump>0;
    const input=before.phase==='boarding'?towardSeats(before):neutral();
    const time=frame*dt;
    let wrongHazard;
    const hazards=Array.from(before.hazards, hazard=>({...hazard}));
    for(const hazard of hazards){
      if(!course.has(hazard.id))course.set(hazard.id,[hazard.type,hazard.at,hazard.lanes?.join('')]);
      const key=identity(hazard);
      if(hazard.warning&&!warningAge.has(hazard.id))warningAge.set(hazard.id,time);
      if(hazard.warning&&!noticed.has(key))noticed.set(key,time);
    }

    if(before.crossfire?.active){
      cockpitInput(before,input,frame,noticed,down,lastAimAttack,reaction,skipDefense);
    }else if(driving.has(before.phase)){
      const ready=hazards.filter(hazard=>live(hazard)&&time-(noticed.get(identity(hazard))??Infinity)>=reaction)
        .sort((a,b)=>a.ahead-b.ahead);
      const skeleton=ready.find(hazard=>hazard.type==='skeleton');
      const braking=before.phase==='braking';
      const range=before.wandRange;
      const first=ready[0];
      const creature=skeleton || (first&&attackable(first)&&first.ahead<=range+5?first:null);
      const obstacle=first&&['rock','debris'].includes(first.type)?first:null;
      let lane=before.targetLane;

      if(braking)lane=before.brake.targetLane;
      else if(creature)lane=creature.lane;
      else if(obstacle&&obstacle.ahead<=range+8&&occupies(obstacle,lane)){
        lane=[lane-1,lane+1].find(candidate=>candidate>=0&&candidate<=2&&!occupies(obstacle,candidate))??lane;
      }

      const atBrake=braking && before.brake.distance<=16;
      const meleeApproach=creature?.role===0&&creature.ahead<=before.meleeRange+6;
      input.p1.x=atBrake||meleeApproach?-1:1;
      if(lane!==before.targetLane&&frame-lastLanePress>=8){
        const up=lane<before.targetLane;
        input.p2.y=up?-1:1;
        input.p2[up?'up':'down']=true;
        lastLanePress=frame;
      }
      const onAttackLane=creature&&Math.abs(before.lane-creature.lane)<.28;
      if(probeMelee&&!checkMiss&&onAttackLane&&creature.type==='monster'&&!creature.armed&&
         creature.ahead>before.meleeRange+3 && creature.ahead<range){
        input.p1.held=true;
        input.p1.action=true;
        lastAttack=frame;
        checkMiss=creature.id;
      }else if(onAttackLane&&creature.armed&&(!checkMiss||witnessedMiss)){
        const player=ignoreRole?1-creature.role:creature.role;
        const control=input[roleKey[player]], tool=before.tools?.[player];
        if(!tool||tool.gesture==='native'||tool.gesture==='double'){
          control.held=frame-lastAttack>=12;
          if(control.held)lastAttack=frame;
        }else if(tool.gesture==='release'){
          control.held=tool.step!=='release';
        }else{
          control.held=true;
        }
        control.action=!!control.held&&!down[player];
        if(ignoreRole&&control.action)wrongHazard=creature;
      }
    }

    roleKey.forEach((player,index)=>{down[index]=!!input[player].held;});
    result=game.tick(dt,input,dt);
    const after=game.view();
    const label='seed '+seed+', '+before.phase;
    assert.ok(after.hp>=0&&after.hp<=after.maxHp,label);
    assert.ok(after.distance>=before.distance-1e-6,label+' distance regressed');
    assert.ok(after.timeLeft<=before.timeLeft+1e-6&&after.timeLeft>=0,label+' clock regressed');
    assert.ok(after.lane>=0&&after.lane<=2,label+' lane escaped track');
    const projectile=after.combat?.[1];
    sawFlight||=projectile?.travel>0&&projectile.travel<1;
    if(checkMiss&&!witnessedMiss&&after.combat?.[0]?.phase==='miss'){
      const target=after.hazards.find(hazard=>hazard.id===checkMiss);
      assert.ok(target&&live(target),label+' out-of-range Space broke its target');
      witnessedMiss=true;
    }
    if(after.hp<before.hp){
      assert.equal(before.hp-after.hp,1,label+' collision cost more than one shared heart');
      damage.push(time);
    }
    for(const hazard of after.hazards||[]){
      const prev=hazards.find(item=>item.id===hazard.id);
      if(!prev)continue;
      if(live(prev)&&!live(hazard)){
        const noticedAt=warningAge.get(hazard.id);
        assert.notEqual(noticedAt,undefined,label+' '+hazard.type+' had no prior warning');
        minimumWarning=Math.min(minimumWarning,time-noticedAt);
      }
      if(wrongHazard?.id===hazard.id){
        assert.notEqual(hazard.status,'broken',label+' wrong attack broke a creature');
        assert.equal(hazard.role,wrongHazard.role,label+' wrong attack cracked the shield');
        sawWrongRole=true;
      }
    }
    for(const event of after.events){
      const eventKey=event.serial??[event.type,event.id,event.at,event.player].join(':');
      if(events.has(eventKey))continue;
      events.add(eventKey);
      if(event.type==='shot'&&event.id)shots.set(event.id,event.at);
      if(event.type==='break'){
        gates.push(event.hazard);
        if(event.player===0&&!before.crossfire?.active){
          const target=hazards.find(hazard=>hazard.id===event.id);
          assert.ok(target&&target.ahead<=before.meleeRange+before.speed*dt+.2,label+' physical hit beyond melee range');
        }
      }
      if(event.type==='aimBreak')gates.push(event.hazard);
      if(event.type==='intercept')interceptedBolts++;
      if(event.type==='hit'&&event.hazard==='bolt')defensiveHits++;
      if(event.player===1&&['shield','break'].includes(event.type)&&shots.has(event.id)){
        assert.ok(event.at>shots.get(event.id)+dt,label+' projectile hit instantly');
        delayedWandHit=true;
      }
      if(event.hazard==='skeleton'&&['shield','break','aimShield','aimBreak'].includes(event.type)){
        assert.equal(event.player,['shield','aimShield'].includes(event.type)?1:0,label+' skeleton action role');
        skeletonHits++;
      }
    }
  }
  return {result, end:game.view(), phases, gates, damage, minimumWarning, peakSpeed, jump, skeletonHits, sawWrongRole,
    sawFlight,delayedWandHit,witnessedMiss,interceptedBolts,defensiveHits,
    course:Array.from(course.values())};
}


function testTimeout() {
  const game=create(forms,102);
  enterRails(game);
  const initial=game.view();
  assert.equal(initial.phase,'rails');
  let result;
  // Give the real countdown wall time while leaving position and inputs frozen.
  const budget=Math.ceil((initial.timeLeft+3)/dt);
  for(let step=0;step<budget&&!result;step++)result=game.tick(0,neutral(),dt);
  const terminal=game.view();
  assert.equal(result,'lose');
  assert.equal(terminal.reason,'timeout');
  assert.equal(terminal.phase,'lost');
  assert.equal(terminal.timeLeft,0);
  assert.equal(terminal.distance,initial.distance);
  assert.equal(terminal.hp,initial.hp);
}

function testBoarding() {
  const game=create(forms,271);
  game.tick(dt,{p1:{action:true},p2:{}},dt);
  assert.equal(game.view().actors[0].boarded,false,'a distant action bypassed the walk to the seat');
  for(let i=0;i<90&&!game.view().actors[0].boarded;i++){
    game.tick(dt,{p1:towardSeats(game.view()).p1,p2:{}},dt);
  }
  const ready=game.view();
  assert.equal(ready.actors[0].boarded,true);
  assert.equal(ready.actors[1].boarded,false);
  assert.equal(ready.phase,'boarding');
  assert.equal(ready.distance,0);
  enterRails(game);
  assert.ok(game.view().actors.every(actor=>actor.boarded));
}

function testSpeed() {
  const game=create(forms,169);
  enterRails(game);
  const stopped=game.view();
  for(let i=0;i<60;i++)game.tick(dt,{p1:{x:1},p2:{}},dt);
  const accelerated=game.view();
  for(let i=0;i<45;i++)game.tick(dt,{p1:{x:-1},p2:{}},dt);
  const slowed=game.view();
  assert.ok(accelerated.speed>stopped.speed);
  assert.ok(slowed.speed<accelerated.speed);
  assert.ok(slowed.distance>accelerated.distance&&accelerated.distance>stopped.distance);
  assert.equal(slowed.hp,stopped.hp);
  assert.ok(accelerated.drive>0&&slowed.braking>0);
}

function testLaneHop() {
  const game=create(forms,701);
  enterRails(game);
  game.tick(dt,{p1:{},p2:{up:true,y:-1}},dt);
  assert.equal(game.view().targetLane,0);
  let tookOff=false,landed=false;
  for(let i=0;i<44;i++){
    game.tick(dt,neutral(),dt);
    const view=game.view();
    tookOff||=view.laneHop>0&&view.hopProgress>0;
    landed||=view.landing>0&&view.events.some(event=>event.type==='land');
  }
  const view=game.view();
  assert.ok(tookOff&&landed);
  assert.equal(view.lane,0);
  assert.equal(view.laneHop,0);
}

function testSoundCues() {
  const events=[{serial:11,type:'swing',player:0},{serial:12,type:'shot',player:1},{serial:13,type:'land'}];
  const names=[];
  const report=name=>names.push(name);
  const latest=window.HellCartHUD.sound({events},10,report);
  assert.equal(latest,13);
  window.HellCartHUD.sound({events},latest,report);
  assert.deepEqual(names,['cartSwing','cartBolt','cartLand']);
}

function testCockpitCombat(){
  const events=[],hits=[];
  const fight=window.HellCartCrossfire.create(()=>.43,{
    meleeRange:6.35,
    emit(type,target,player,position){events.push({type,id:target?.id,player,ahead:position.ahead});},
    damage(target){hits.push(target.id);},
  });
  let distance=window.HellCartCrossfire.start+11;
  const view=()=>fight.view(true);
  const tick=(p1={},p2={})=>fight.step(dt,distance,6.2,p1,p2);
  const wait=(frames=40)=>{for(let i=0;i<frames;i++)tick();};
  const aimAt=(index,id)=>{
    for(let i=0;i<120;i++){
      const current=view(),target=current.targets.find(candidate=>candidate.id===id);
      assert.ok(target&&targetActive(target),'aim needs a visible live target');
      const motion={};
      if(steerAim(motion,current.aim[index],target))return;
      if(index===0)tick(motion);else tick({},motion);
    }
    throw Error('digital aim failed to acquire '+id);
  };
  const fire=index=>index===0?tick({action:true}):tick({},{action:true});
  const target=id=>view().targets.find(item=>item.id===id);
  const event=(type,id,player)=>events.find(v=>v.type===type&&v.id===id&&v.player===player);

  tick();
  const initial=view().aim.map(({x,y})=>({x,y}));
  tick({x:1});
  assert.ok(view().aim[0].x>initial[0].x);
  assert.equal(view().aim[1].x,initial[1].x);
  const steady=view().aim[0].y;
  tick({},{y:-1});
  assert.equal(view().aim[0].y,steady);
  assert.ok(view().aim[1].y<initial[1].y);

  const goblin=view().targets.find(item=>item.type==='goblin').id;
  aimAt(0,goblin);
  assert.equal(target(goblin).armed,false);
  fire(0);
  wait();
  assert.ok(targetActive(target(goblin))&&event('aimMiss',undefined,0),'early Space should miss');
  distance=target(goblin).at-6;
  tick();
  const away=target(goblin).weak.x>.5?-1:1;
  for(let i=0;i<40;i++)tick({x:away});
  const beforeWrong=events.length;
  fire(0);
  wait();
  assert.ok(targetActive(target(goblin))&&events.slice(beforeWrong).some(v=>v.type==='aimMiss'&&v.player===0));
  aimAt(1,goblin);
  fire(1);
  wait();
  assert.ok(targetActive(target(goblin))&&!event('aimImpact',goblin,1),'Enter must not defeat the sword enemy');
  aimAt(0,goblin);
  fire(0);
  wait(12);
  assert.equal(target(goblin).status,'defeated');
  assert.ok(event('aimBreak',goblin,0).ahead<=6.35);

  distance=265;
  tick();
  const ghost=view().targets.find(item=>item.type==='ghost').id;
  aimAt(1,ghost);
  fire(1);
  assert.ok(view().shots.some(shot=>shot.targetId===ghost&&shot.phase==='flight'));
  assert.ok(targetActive(target(ghost)),'wand hit before its bolt arrived');
  wait(27);
  assert.ok(event('aimBreak',ghost,1));

  distance=291.2;
  tick();
  const bolt=view().targets.find(item=>item.type==='bolt').id;
  for(let i=0;i<300&&!hits.includes(bolt);i++){
    distance+=dt*6.2;
    tick();
  }
  assert.ok(hits.includes(bolt),'unattended hostile bolt did not damage the shared cart');

  distance=365;
  tick();
  const secondBolt=view().targets.find(item=>item.type==='bolt'&&item.id!==bolt).id;
  wait(58);
  aimAt(1,secondBolt);
  fire(1);
  wait(25);
  assert.ok(event('intercept',secondBolt,1));
  assert.ok(!hits.includes(secondBolt),'intercepted bolt still damaged the cart');

  distance=390;
  tick();
  const skeleton=view().targets.find(item=>item.type==='skeleton').id;
  aimAt(1,skeleton);
  fire(1);
  wait(32);
  assert.ok(event('aimShield',skeleton,1));
  assert.equal(target(skeleton).role,0);
  assert.equal(view().finalCleared,false);
  distance=402;
  tick();
  aimAt(0,skeleton);
  fire(0);
  wait(12);
  assert.ok(event('aimBreak',skeleton,0)&&view().finalCleared);
}

function testCockpitDriving(){
  const game=create(forms,151,{start:'climax'});
  const start=game.view();
  assert.equal(start.phase,'climax');
  assert.ok(start.crossfire.active&&start.actors.every(actor=>actor.boarded));
  const aim=start.crossfire.aim.map(({x,y})=>[x,y]);
  const down=start.targetLane===0;
  for(let i=0;i<12;i++)game.tick(dt,{p1:{throttle:1},p2:i===0?{rail:down?1:-1,railDown:down,railUp:!down}:{}},dt);
  const driven=game.view();
  assert.deepEqual(driven.crossfire.aim.map(({x,y})=>[x,y]),aim);
  assert.notEqual(driven.targetLane,start.targetLane);
  assert.ok(driven.speed>start.speed);
}

const phases=['boarding','rails','ambush','climax','braking','resolving'];
const wins=96, courses=new Set(), modes=new Set();
let minWarning=Infinity,maxTime=0,intercepts=0;
for(let i=1;i<=wins;i++){
  const seed=Math.imul(i,0x9e3779b1)>>>0;
  const reaction=[.24,.37,.52,.64][i%4];
  const party=[forms,...twoTools][i%3];
  const run=manual(seed,{reaction,party});
  assert.equal(run.result,'win','manual seed '+seed+' unplayable at '+reaction+'s reaction');
  assert.equal(run.end.reason,'stopped');
  assert.equal(run.end.phase,'won');
  assert.equal(run.end.speed,0);
  assert.equal(run.end.distance,run.end.length);
  assert.equal(run.end.firstPerson,0);
  assert.deepEqual(run.phases,phases);
  assert.ok(run.jump&&run.peakSpeed>=run.end.jumpSpeed);
  assert.ok(run.gates.includes('monster')&&run.gates.includes('ward'));
  assert.equal(run.skeletonHits,2);
  assert.ok(run.sawFlight&&run.delayedWandHit);
  assert.ok(run.interceptedBolts>=1,'manual cockpit never intercepted a ranged bolt');
  assert.ok(run.minimumWarning>=reaction, 'resolved hazard was visible for less than reaction time');
  assert.ok(run.end.hp>0);
  courses.add(JSON.stringify(run.course));
  modes.add(run.end.mode);
  minWarning=Math.min(minWarning,run.minimumWarning);
  maxTime=Math.max(maxTime,run.end.elapsed);
  intercepts+=run.interceptedBolts;
}
assert.equal(courses.size,wins,'seeded courses should vary');
assert.deepEqual([...modes].sort(),[0,1,2]);
const repeat=manual(931,{reaction:.37});
assert.deepEqual(manual(931,{reaction:.37}).course,repeat.course);
assert.equal(manual(931,{reaction:.37}).end.elapsed,repeat.end.elapsed);

const incorrect=manual(931,{ignoreRole:true});
assert.ok(incorrect.sawWrongRole);
assert.equal(incorrect.result,'lose');
assert.equal(incorrect.end.reason,'crash');
assert.equal(incorrect.end.hp,0);
assert.equal(incorrect.damage.length,incorrect.end.maxHp);
assert.ok(incorrect.damage.slice(1).every((time,index)=>time-incorrect.damage[index]>1.2));
testTimeout();
testBoarding();
testSpeed();
testLaneHop();
testSoundCues();
testCockpitCombat();
testCockpitDriving();
const meleeProbe=manual(931,{probeMelee:true});
assert.ok(meleeProbe.witnessedMiss);
assert.equal(meleeProbe.result,'win');
const exposed=manual(931,{skipDefense:true});
assert.ok(exposed.defensiveHits>0&&exposed.damage.length>0,'ignoring the shield never cost shared HP');

console.log(JSON.stringify({manualWins:wins,modes:[...modes].sort(),distinctCourses:courses.size,
  reactionSeconds:[.24,.64],minimumWarningSeconds:+minWarning.toFixed(2),longestWinSeconds:+maxTime.toFixed(2),
  wrongRoleCrash:true,independentTimeout:true,physicalBoarding:true,physicalSpeed:true,
  laneHop:true,meleeMiss:true,delayedWandImpact:true,separateSoundCues:true,cockpitCombat:true,
  cockpitDriving:true,intercepts,missingDefenseHits:exposed.defensiveHits}));
