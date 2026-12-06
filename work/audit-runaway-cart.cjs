const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const source = path.join(__dirname, 'hellsite', 'src');
const window = {};
const context = vm.createContext({window});
for (const name of ['demo-form-tools', 'cart-crossfire', 'runaway-cart', 'cart-hud', 'cart-aim-hud', 'runaway-cart-3d', 'demo-transform-3d', 'witch-dialogue']) {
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
const together = (control) => ({p1:{...control}, p2:{...control}});
const roleKey = ['p1','p2'];
const blades=['pickaxe','rope','shield','barrel','hammer'], casters=['torch','bucket','lantern','crystal','key'];
const twoTools=blades.flatMap(id=>casters.map(wand=>[{id},{id:wand}]));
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

const targetActive=target=>!['defeated','hit','passing'].includes(target.status);

function steerAim(control,aim,target,index){
  const weak=target.weak??target;
  const dx=weak.x-aim.x,dy=weak.y-aim.y;
  const width=index?weak.radiusX:aim.radiusX,height=index?weak.radiusY:aim.radiusY;
  if(Math.abs(dx)>width*.16)control.x=Math.sign(dx);
  if(Math.abs(dy)>height*.16)control.y=Math.sign(dy);
  return Math.hypot(dx/width,dy/height)<.66;
}

function cockpitInput(view,input,frame,notice,down,lastAttack,reaction,skipDefense,attackDelay=[0,0]){
  const {aim,targets}=view.crossfire;
  const time=frame*dt;
  for(const target of targets){
    const cue=identity(target);
    if(targetActive(target)&&!notice.has(cue))notice.set(cue,time);
    if(target.armed&&!notice.has('armed:'+cue))notice.set('armed:'+cue,time);
  }
  for(const [index,player] of roleKey.entries()){
    const candidates=targets.filter(target=>target.role===index&&targetActive(target)&&
      (!skipDefense||target.type!=='bolt')&&time-(notice.get(identity(target))??Infinity)>=reaction);
    const target=candidates.find(candidate=>candidate.type==='bolt'&&candidate.vulnerable)??
      candidates.find(candidate=>candidate.vulnerable)??candidates[0];
    if(!target)continue;
    const control=input[player];
    const aligned=steerAim(control,aim[index],target,index);
    if(aligned&&target.armed&&time-notice.get('armed:'+identity(target))>=attackDelay[index]){
      if(frame-lastAttack[index]>=16){
        control.held=true;
        lastAttack[index]=frame;
      }
      control.action=!!control.held&&!down[index];
    }
  }
}

function manual(seed, {reaction=.28, ignoreRole=false, party=forms, probeMelee=false, skipDefense=false,attackDelay} = {}) {
  const game=create(party,seed), noticed=new Map(), warningAge=new Map(), course=new Map(), events=new Set();
  const guide=window.HellCartHUD.guide();
  const phases=[], gates=[], damage=[], down=[false,false],lastAimAttack=[-99,-99];
  let result, wallSeconds=0,lastLanePress=-99, lastAttack=-99, peakSpeed=0, jump=false, skeletonHits=0;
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
      cockpitInput(before,input,frame,noticed,down,lastAimAttack,reaction,skipDefense,attackDelay);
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
      input.p1.y=input.p2.y=atBrake||meleeApproach?1:0;
      if(lane!==before.targetLane&&frame-lastLanePress>=8){
        const left=lane<before.targetLane;
        input.p1.x=input.p2.x=left?-1:1;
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
        const control=input[roleKey[player]];
        control.held=frame-lastAttack>=12;
        if(control.held)lastAttack=frame;
        control.action=!!control.held&&!down[player];
        if(ignoreRole&&control.action)wrongHazard=creature;
      }
      if(before.jumpCue?.ready&&(!down[0]||!down[1]))input.p1.action=input.p1.held=input.p2.action=input.p2.held=true;
    }

    roleKey.forEach((player,index)=>{down[index]=!!input[player].held;});
    const scale=guide.advance(before,input,dt);
    result=game.tick(dt*scale,input,dt*scale);
    wallSeconds=time+dt;
    const after=game.view();
    const label='seed '+seed+', '+before.phase;
    assert.ok(after.hp>=0&&after.hp<=after.maxHp,label);
    assert.ok(after.distance>=before.distance-1e-6,label+' distance regressed');
    assert.ok(after.timeLeft<=before.timeLeft+1e-6&&after.timeLeft>=0,label+' clock regressed');
    assert.ok(after.lane>=0&&after.lane<=2,label+' lane escaped track');
    const projectile=after.combat?.[1];
    sawFlight||=(projectile?.phase==='flight'||projectile?.phase==='beam')&&projectile.travel>0&&projectile.travel<1;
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
      if(event.type==='intercept'&&before.crossfire?.active)interceptedBolts++;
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
  return {result, end:game.view(), wallSeconds, phases, gates, damage, minimumWarning, peakSpeed, jump, skeletonHits, sawWrongRole,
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
  const countdown=game.view().timeLeft;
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
  assert.equal(ready.timeLeft,countdown,'waiting for the second rider must not spend the ride timer');
  enterRails(game);
  assert.ok(game.view().actors.every(actor=>actor.boarded));

  const inward=create(forms,271);
  assert.deepEqual(Array.from(inward.view().boardingCues),['D → 탑승','← 탑승']);
  const boarding=advanceTo(inward,'D did not magnetize to the seat within half a second',v=>v.actors[0].boarded,()=>({p1:{x:1}}),30);
  assert.equal(boarding.phase,'boarding','the cart must wait for the other player');
  assert.deepEqual(Array.from(boarding.boardingCues),[null,'← 탑승']);
  const seated=advanceTo(inward,'ArrowLeft did not magnetize to the seat within half a second',v=>v.phase==='rails',()=>({p1:{x:1},p2:{x:-1}}),30);
  assert.ok(seated.actors.every(actor=>actor.boarded));
  assert.equal(seated.distance,0,'boarding must finish before travel starts');
}

function testSpeed() {
  const game=create(forms,169);
  enterRails(game);
  const stopped=game.view();
  const neutralCart=create(forms,169);
  enterRails(neutralCart);
  for(const directions of [{p1:{y:-1}},{p2:{y:1}},{p1:{y:-1},p2:{y:1}}]){
    for(let i=0;i<18;i++){game.tick(dt,directions);neutralCart.tick(dt,neutral());}
    assert.equal(game.view().speed,neutralCart.view().speed,'solo or mismatched speed input changed cruise speed');
  }
  const accelerated=advanceTo(game,'W + ↑ never reached full throttle',v=>v.speed>=v.maxSpeed,()=>together({y:-1}));
  const slowed=advanceTo(game,'S + ↓ did not slow the cart before the first hazard',v=>v.speed<accelerated.speed*.75,
    ()=>together({y:1}));
  assert.ok(accelerated.speed>stopped.speed);
  assert.equal(accelerated.speed/accelerated.maxSpeed,1,'normal full throttle must reach full wheel and motion feedback');
  assert.ok(slowed.speed<accelerated.speed);
  assert.ok(slowed.distance>accelerated.distance&&accelerated.distance>stopped.distance);
  assert.equal(slowed.hp,stopped.hp);
  assert.ok(accelerated.drive>0&&slowed.braking>0);
}

function testExteriorBoost() {
  for(const jump of [false,true]){
    const game=window.HellRunawayCart.createTrial(0,forms,()=>0,1);
    const {hp,hazards:[rock,pit]}=game.view();
    const throttle={y:-1};
    let unboosted,peak=0,pressed=false;
    for(let frame=0;frame<240;frame++){
      const before=game.view();
      if(live(rock))unboosted=before.speed;
      else if(live(pit))peak=Math.max(peak,before.speed);
      const action=jump&&!pressed&&!!before.jumpCue?.ready;
      pressed||=action;
      game.tick(dt,together({...throttle,action}));
      const after=game.view();
      if(!live(rock)&&live(pit))assert.ok(after.boost>0&&after.hp===hp,'dodging the rock must earn boost without damage');
      if(live(pit))continue;
      assert.ok(peak>unboosted+.5,'clean dodge must raise top speed even while holding W');
      if(jump){
        assert.equal(after.hp,hp);
        assert.equal(after.boostCue?.kind,'jump','clean landing must earn another boost');
        assert.ok(after.boost>before.boost);
      }else{
        assert.equal(after.hp,hp-1);
        assert.equal(after.boostCue?.kind,'loss');
        assert.equal(after.boost,0);
        assert.ok(after.speed<before.speed,'crashing must actually slow the boosted cart');
      }
      break;
    }
    assert.equal(pit.status,jump?'passed':'hit','the trial must reach the gap');
  }
}

function testCloseCrashes() {
  const game=create(forms,931);
  enterRails(game);
  const {hp,hazards:[first,second]}=game.view();
  Object.assign(second,{at:first.at+4,lane:first.lane,lanes:[first.lane]});
  for(let frame=0;frame<220&&live(second);frame++){
    const before=game.view();
    game.tick(dt,together({y:-1,x:Math.sign(first.lane-before.targetLane)}),dt);
  }
  const after=game.view(),hits=after.events.filter(event=>event.type==='hit');
  assert.deepEqual(Array.from(hits,event=>event.id),[first.id,second.id]);
  assert.ok(hits[1].at-hits[0].at<1,'fixture must produce two distinct crashes within one second');
  assert.equal(after.hp,hp-2,'the first crash must not protect against the next one');
}

function testOpening() {
  for(const seed of [151,701,931])for(const side of [-1,1]){
    const game=create(forms,seed),guide=window.HellCartHUD.guide();
    enterRails(game);
    let moved=false,dodged=false,jumped=false,pressured=false;
    const sounds=[];
    for(let frame=0;frame<25/dt;frame++){
      const view=game.view(),input=neutral();
      const last=view.events.at(-1)?.serial??0;
      if(!moved&&guide.current?.kind==='rock'){
        input.p1.x=input.p2.x=side;
        moved=true;
      }
      if(frame%36===18)input.p1.action=input.p1.held=input.p2.action=input.p2.held=true;
      const scale=guide.advance(view,input,dt);
      game.tick(dt*scale,input,dt*scale);
      const next=game.view();
      pressured||=moved&&next.phase==='rails'&&next.next?.warning&&next.next.lanes.length===1&&occupies(next.next,next.targetLane);
      dodged||=next.events.some(event=>event.type==='dodge'&&event.hazard==='rock');
      jumped||=next.events.some(event=>event.type==='land'&&event.hazard==='pit');
      window.HellCartHUD.sound(next,last,name=>sounds.push(name));
      if(frame===20/dt)assert.ok(next.hp>=2,'one lane change and casual attacks must leave at least half health after 20 seconds');
    }
    assert.ok(moved&&dodged&&jumped,'the opening must teach a safe lane and allow a casual pair to clear the full-width gap');
    assert.ok(pressured,'neither opening exit should avoid every later single-track obstacle');
    assert.ok(sounds.includes('cartParry')&&sounds.includes('cartJump'),'the opening must confirm evasions audibly');
    assert.ok(game.view().hp>0,'the opening must not end the run after 25 seconds');
  }
}

function testLaneHop() {
  const game=create(forms,701);
  enterRails(game);
  for(const input of [{p1:{x:-1}},{p2:{x:-1}},{p1:{x:1},p2:{x:-1}}]){
    game.tick(dt,input,dt);
    assert.equal(game.view().targetLane,1,'solo or opposite input must not change lanes');
  }
  game.tick(dt,{p1:{x:-1}},dt);
  game.tick(dt,together({x:-1}),dt);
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
  names.length=0;
  const attacks=['sword','wand','pickaxe','rope','torch','bucket','shield','barrel'].map((form,i)=>
    ({serial:i+14,type:i%2?'aimShot':'swing',form}));
  const cues=['rockBreak','shieldBlock','coopCombo','quenchSteam'].map((type,i)=>({serial:i+22,type}));
  window.HellCartHUD.sound({events:[...attacks,...cues]},13,report);
  assert.deepEqual(names,['formSword','formWand','formPickaxe','formRope','formTorch','formBucket','formShield',
    'formBarrel','rockBreak','shieldBlock','coopCombo','quenchSteam']);
  names.length=0;
  const newCues=['formHammer','formLantern','formCrystal','formKey','prismBounce','lanternBeam'];
  window.HellCartHUD.sound({events:newCues.map((type,i)=>({type,serial:i+1}))},0,report);
  assert.deepEqual(names,newCues);
}

function testShieldCrashGuard() {
  const game=window.HellRunawayCart.createTrial(0,[{id:'anvil'},forms[1]],()=>.45,1);
  const start=game.view();
  assert.ok(start.shieldGuard?.ready,'anvil must start with one Aegis charge');
  for(let frame=0;frame<240;frame++){
    game.tick(dt,neutral());
    const view=game.view();
    if(!view.events.some(e=>e.type==='shieldBlock'&&e.hazard==='rock'))continue;
    assert.equal(view.hp,start.hp,'Aegis must absorb a rock crash');
    assert.ok(!view.shieldGuard.ready&&view.shieldGuard.cooldown>0&&view.shieldGuard.pulse>0);
    break;
  }
  assert.ok(game.view().events.some(e=>e.type==='shieldBlock'&&e.hazard==='rock'),'the rock never triggered Aegis');
  for(let frame=0;frame<240;frame++){
    game.tick(dt,neutral());
    if(game.view().hp<start.hp)break;
  }
  assert.equal(game.view().hp,start.hp-1,'a second crash before recharge must cost HP');
  for(let frame=0;frame<600&&!game.view().shieldGuard.ready;frame++)game.tick(dt,neutral());
  assert.ok(game.view().shieldGuard.ready,'Aegis must regenerate');
}

function testRockCollision() {
  const game=create(forms,931);
  enterRails(game);
  const {hp,hazards:[rock,next]}=game.view();
  const driveTo=distance=>{
    while(game.view().distance<distance){
      const view=game.view();
      assert.equal(view.result,null,'the cart stopped before the rock collision could be checked');
      game.tick(dt,together({x:Math.sign(rock.lane-view.targetLane)}),dt);
    }
    return game.view();
  };
  assert.equal(driveTo(rock.at-3.2).hp,hp,'the rock must not hit while clear of the cart');
  const impact=driveTo(rock.at-2);
  assert.equal(impact.hazards.find(hazard=>hazard.id===rock.id).status,'broken','a struck rock must shatter at contact');
  assert.equal(impact.hp,hp-1,'the rock impact must cost one shared heart at contact');

  const aftermath=driveTo(next.at-2);
  assert.equal(aftermath.hp,hp-1,'the same rock must not cost another heart after contact');
  assert.equal(aftermath.events.filter(event=>event.type==='hit'&&event.id===rock.id).length,1);
}

function testEnemyCartCollision() {
  for(const y of [-1,1])for(const outcome of ['crash','defeat','dodge','reentry','clear-reentry']){
    const game=window.HellRunawayCart.createTrial(0,forms,()=>0,1);
    const {hp,hazards:[rock,,enemy]}=game.view();
    let result,approached=false,rolledPast=false,reentered=false;
    const budget=Math.ceil(game.view().timeLeft/dt);
    for(let frame=0;frame<budget&&!result;frame++){
      const before=game.view(), warned=enemy.warning, ahead=enemy.ahead, at=enemy.at;
      const jump=!!before.jumpCue?.ready;
      const attack=outcome==='defeat'&&enemy.armed&&!enemy.pending&&before.distance>before.hazards[1].at+3;
      if(!reentered&&enemy.status==='passing'&&(outcome==='reentry'||outcome==='clear-reentry'&&ahead<-3)){
        assert.equal(before.hp,hp,'the initial dodge must not cost HP');
        reentered=true;
      }
      const takeEnemyLane=outcome==='crash'||outcome==='defeat'||reentered;
      const x=takeEnemyLane&&!live(rock)?Math.sign(enemy.lane-before.targetLane):0;
      result=game.tick(dt,{p1:{x,y,action:jump||attack},p2:{x,y,action:jump}});
      if(!frame){
        assert.ok(ahead>31&&ahead<61&&!warned,'fixture needs a visible cart before its warning');
        assert.ok(enemy.at<at,'the visible enemy cart must already be rolling before its warning');
      }
      approached||=warned&&enemy.warning&&ahead-enemy.ahead>game.view().distance-before.distance+1e-6;
      rolledPast||=ahead>0&&enemy.ahead<0&&enemy.status!=='passed'&&enemy.at<at;
    }
    const end=game.view();
    assert.equal(result,'win','fixture must drive past the incoming cart');
    assert.ok(approached,'the enemy cart must roll toward us, not sit on the track');
    if(outcome==='dodge')assert.ok(rolledPast,'the dodged cart must roll past the player before disappearing');
    if(outcome==='reentry'||outcome==='clear-reentry')assert.ok(reentered,'fixture must steer back while the enemy cart is passing');
    const cost=Number(outcome==='crash'||outcome==='reentry');
    assert.equal(end.hp,hp-cost,outcome+' shared HP at throttle '+y);
    assert.equal(enemy.status,outcome==='dodge'||outcome==='clear-reentry'?'passed':'broken');
    assert.equal(end.events.filter(event=>event.type==='hit'&&event.id===enemy.id).length,cost);
    assert.equal(end.events.some(event=>event.type==='break'&&event.id===enemy.id),outcome==='defeat');
  }
}

function testRockCartSpacing(){
  const game=create(forms,48);
  enterRails(game);
  const {hazards,timeLeft}=game.view();
  const rock=hazards.filter(hazard=>hazard.type==='rock').at(-1);
  const enemy=hazards.slice(hazards.indexOf(rock)+1).find(hazard=>hazard.cart);
  let rockClearedAt;
  for(let frame=0;frame<Math.ceil(timeLeft/dt);frame++){
    const before=game.view(), next=before.next;
    const lane=next&&next.type!=='pit'&&next.ahead<=before.wandRange+5&&occupies(next,before.targetLane)
      ?[0,1,2].find(lane=>!occupies(next,lane)):before.targetLane;
    const jump=!!before.jumpCue?.ready;
    game.tick(dt,together({y:rockClearedAt===undefined?1:-1,action:jump,x:Math.sign(lane-before.targetLane)}),dt);
    const after=game.view();
    if(!live(rock))rockClearedAt??=after.elapsed;
    if(!live(enemy)){
      assert.ok(after.elapsed-rockClearedAt>=1-1e-6,'an enemy cart reached us within a second of the rock');
      return;
    }
    assert.equal(after.result,null,'fixture must reach the rock and the following cart');
  }
  assert.fail('fixture did not reach the rock and the following cart');
}

function testEnemyCartDodgeFeedback(){
  const game=create(forms,931);
  enterRails(game);
  const {hp,hazards}=game.view();
  const enemy=hazards.find(hazard=>hazard.cart);
  Object.assign(enemy,{at:14,lane:0,lanes:[0]});
  const nearMiss=advanceTo(game,'the incoming cart did not reach us',()=>enemy.status==='passing');
  const dodge=lastEvent(nearMiss,'dodge',enemy.id);
  assert.equal(nearMiss.hp,hp,'passing on the next track must not cost a heart');
  assert.ok(enemy.ahead>0&&dodge&&nearMiss.boostCue?.kind==='dodge','the near-miss must confirm the dodge before the carts pass');
  const sounds=[];
  window.HellCartHUD.sound(nearMiss,dodge.serial-1,name=>sounds.push(name));
  assert.ok(sounds.includes('cartParry'),'the near-miss must sound immediately');
  const cleared=advanceTo(game,'the dodged cart did not recede',()=>enemy.status==='passed');
  assert.equal(cleared.events.filter(event=>event.id===enemy.id&&event.type==='dodge').length,1,'the pass must not replay the dodge cue');
}

function testTrialCartHandoff(){
  const game=window.HellRunawayCart.createTrial(1,forms,()=>0,1);
  const {state,hp}=game.view();
  const enemy=state.hazards.find(hazard=>hazard.mandatory);
  Object.assign(state,{distance:state.length-2.25,speed:state.boostedMaxSpeed,boost:state.boostedMaxSpeed-state.maxSpeed,
    lane:enemy.lane,targetLane:enemy.lane,trialJump:true});
  for(const hazard of state.hazards){
    if(hazard!==enemy)hazard.status='passed';
  }
  enemy.ahead=2.25*.65;
  enemy.at=state.distance+enemy.ahead;
  const input=together({y:-1});
  for(let step=0;step<Math.ceil(1/dt)-1;step++){
    assert.equal(game.tick(dt,input),undefined,'rejoining near the finish must not skip the mandatory cart');
    assert.equal(game.view().hp,hp,'a reintroduced cart must give one second to react at top speed');
  }
  while(game.view().distance<enemy.at){
    const before=game.view().distance;
    assert.equal(game.tick(dt,input),undefined,'the new finish must still require the enemy');
    if(game.view().hp<hp)break;
    assert.ok(game.view().distance>before,'the route must keep advancing until the required cart hits');
  }
  assert.equal(game.view().hp,hp-1,'the reintroduced cart must still collide if ignored');
}

function testCoopJump() {
  for(const [timing,throttle] of [['none',-1],['early',-1],['1P only',0],['2P only',0],['staggered',0],
    ['ready',-1],['ready',0],['ready',1],['edge',1]]){
    const game=window.HellRunawayCart.createTrial(0,forms,()=>0,1);
    const pit=game.view().hazards.find(hazard=>hazard.type==='pit');
    const near=pit.at-2.07,far=pit.at+2.07;
    const shouldJump=['ready','edge','staggered'].includes(timing);
    let pressed=false, readyFirst=false, swung=false,landed=false;
    while(game.view().distance<far+1){
      const before=game.view();
      const press=!pressed&&(timing!=='none'&&timing!=='early'?before.jumpCue?.ready&&
        (timing!=='staggered'||readyFirst)&&(timing!=='edge'||near-before.distance<=before.speed*dt):timing==='early'&&pit.at-before.distance<14);
      pressed||=press;
      const first=timing==='staggered'&&!readyFirst&&before.jumpCue?.ready;
      readyFirst||=!!first;
      game.tick(dt,{p1:{y:throttle,action:timing!=='2P only'&&(timing==='staggered'?first:press),held:timing!=='2P only'&&(timing==='early'?press:pressed||readyFirst)},
        p2:{y:throttle,action:timing!=='1P only'&&press,held:timing!=='1P only'&&(timing==='early'?press:pressed)}});
      const view=game.view();
      if(press&&shouldJump){
        assert.equal(view.combat[0]?.phase,'jump','lit Space was not interpreted as a jump');
        assert.ok(view.jump>0,'Space must launch the cart');
        swung=true;
      }
      if(shouldJump&&view.distance>=near&&view.distance<=far){
        assert.ok(view.jump>0&&view.hp===3,'the cart must stay airborne over both edges');
      }
      if(!shouldJump&&before.distance<near&&view.distance>=near)assert.equal(view.hp,2,`${timing}: an unjumped gap hits at its lip`);
      landed||=view.events.some(event=>event.type==='land'&&event.hazard==='pit');
    }
    assert.equal(swung,shouldJump,'a jump needs a fresh Space press at the gap');
    assert.equal(landed,shouldJump,'a timed jump lands beyond the rails');
    assert.equal(game.view().hp,shouldJump?3:2,'only the timed strike clears the broken track');
  }
}

function testJumpGrace(){
  for(const trial of [false,true])for(const [name,offset,early] of [
    ['120 ms stagger',7,false],['220 ms stagger',13,false],['early hold',0,true],['separate taps',30,false],
  ]){
    const game=trial?window.HellRunawayCart.createTrial(0,forms,()=>0,1):create(forms,931);
    if(!trial)enterRails(game);
    const pit=game.view().hazards.find(hazard=>hazard.type==='pit');
    const budget=Math.ceil((pit.at+12)/3/dt);
    let cueFrame, earlyFrame, hp, jumped=false;
    for(let frame=0;frame<budget&&live(pit);frame++){
      const before=game.view();
      if(before.jumpCue?.ready)cueFrame??=frame;
      if(early&&before.jumpCue&&!before.jumpCue.ready&&before.jumpCue.edge<13)earlyFrame??=frame;
      if(before.jumpCue?.edge<1)hp??=before.hp;
      const input=neutral();
      roleKey.forEach((player,i)=>{
        const start=early?earlyFrame:cueFrame===undefined?undefined:cueFrame+i*offset;
        input[player].held=start!==undefined&&frame>=start&&(early||frame<start+6);
        input[player].action=frame===start;
      });
      game.tick(dt,input,dt);
      jumped||=game.view().events.some(event=>event.type==='jump'&&event.id===pit.id);
    }
    assert.ok(cueFrame!==undefined&&hp!==undefined,`${name}: fixture must reach the lip`);
    assert.equal(jumped,name!=='separate taps',`${trial?'trial':'campaign'} ${name}: joint jump`);
    assert.equal(game.view().hp,hp-Number(!jumped),`${name}: gap damage`);
  }
}

function testOffLaneGap(){
  const game=create(forms,931);
  enterRails(game);
  const fracture=game.view().hazards.filter(hazard=>hazard.type==='pit').at(-1);
  const safeLane=fracture.lane===0?1:fracture.lane-1;
  for(let i=0;i<1800;i++){
    const v=game.view();
    if(v.hazards.find(h=>h.id===fracture.id).warning&&v.targetLane===safeLane&&!v.jumpTarget){
      assert.equal(v.jumpCue,null,'a gap on another lane must not advertise Space');
      game.tick(dt,together({x:Math.sign(fracture.lane-safeLane)}),dt);
      if(game.view().targetLane===fracture.lane){
        assert.equal(game.view().jumpCue?.id,fracture.id,'the gap advertises Space once its lane is targeted');
        return;
      }
    }
    game.tick(dt,together({action:!!v.jumpCue?.ready,x:Math.sign(safeLane-v.targetLane)}),dt);
  }
  throw Error('the cart did not reach the off-lane gap fixture');
}

function testLateLaneSwitch(){
  const game=create(forms,931);
  enterRails(game);
  const fracture=game.view().hazards.filter(hazard=>hazard.type==='pit').at(-1);
  const away=fracture.lane===0?1:fracture.lane-1;
  let switched=false,jumped=false;
  for(let i=0;i<2400;i++){
    const v=game.view(),pit=v.hazards.find(h=>h.id===fracture.id);
    if(pit.status==='passed'||pit.status==='hit'){
      assert.ok(switched&&jumped,'the late-switch fixture never pressed Space at the lip');
      assert.equal(pit.status,'passed','a lit Space must clear a gap the cart still overlaps');
      return;
    }
    const edge=pit.ahead-2.07;
    if(!switched&&edge>0&&edge<=.6&&Math.abs(v.lane-fracture.lane)<.01){
      game.tick(dt,together({x:Math.sign(away-fracture.lane)}),dt);
      switched=true;
      continue;
    }
    if(switched&&!jumped){
      assert.equal(v.jumpCue?.id,fracture.id,'Space must stay lit while the cart still overlaps the gap');
      game.tick(dt,together({action:!!v.jumpCue.ready}),dt);
      jumped=game.view().combat[0]?.phase==='jump';
      continue;
    }
    game.tick(dt,together({x:Math.sign(fracture.lane-v.targetLane)}),dt);
  }
  throw Error('the cart did not reach the late-switch gap fixture');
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
      if(steerAim(motion,current.aim[index],target,index))return;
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
  tick({y:1});
  assert.ok(view().aim[0].y>initial[0].y);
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
  distance=target(goblin).at-16;
  tick();
  aimAt(0,goblin);
  assert.equal(target(goblin).armed,false);
  assert.equal(fight.requests()[0],null,'Space must not be prompted outside sword reach');
  aimAt(1,goblin);
  fire(1);
  wait();
  assert.ok(targetActive(target(goblin))&&!event('aimImpact',goblin,1),'Enter must not defeat the sword enemy');
  distance=target(goblin).at-8;
  tick();
  const edgeSign=Math.sign(.5-target(goblin).weak.x);
  const edgeMetric=()=>{
    const aim=view().aim[0],weak=target(goblin).weak;
    return (aim.x-weak.x)*edgeSign/aim.radiusX;
  };
  function aimEdge(edge){
    for(let i=0;i<320;i++){
      const {y,radiusX}=view().aim[0],weak=target(goblin).weak;
      const dx=weak.x+radiusX*edge*edgeSign-view().aim[0].x,dy=weak.y-y;
      if(Math.abs(dx)<.0016&&Math.abs(dy)<.002)return;
      fight.step(dt/5,distance,6.2,{x:Math.abs(dx)>=.0016?Math.sign(dx):0,y:Math.abs(dy)>=.002?Math.sign(dy):0},{});
    }
    assert.fail('could not aim at the horizontal edge');
  }
  aimEdge(1.04);
  assert.ok(edgeMetric()>1&&edgeMetric()<1.08,'aim must be just outside the real horizontal edge');
  assert.notEqual(view().aim[0].state,'ready','a cursor beside the target must not light up even on the same row');
  const beforeWrong=events.length;
  fire(0);
  wait(16);
  assert.ok(targetActive(target(goblin))&&events.slice(beforeWrong).some(v=>v.type==='aimMiss'&&v.player===0));
  assert.ok(events.slice(beforeWrong).some(v=>v.type==='aimSwing'&&v.id===undefined),'Space locked a target outside the cursor');
  aimEdge(.97);
  assert.equal(view().aim[0].state,'ready','the cursor must light just inside the edge');
  fire(0);
  for(let frame=0;frame<8;frame++){distance+=dt*6.2;tick();}
  assert.equal(target(goblin).status,'defeated');
  assert.ok(event('aimBreak',goblin,0).ahead<=view().aim[0].reach);

  const incoming=view().targets.find(item=>item.type==='goblin'&&item.id!==goblin&&targetActive(item));
  assert.ok(incoming,'the second cart must be visibly approaching');
  distance=incoming.at+1;
  tick();
  assert.equal(target(incoming.id).status,'hit','an undefeated cockpit cart must crash');
  wait(12);
  assert.equal(hits.filter(id=>id===incoming.id).length,1);

  distance=Math.max(distance,270);
  tick();
  const ghost=view().targets.find(item=>item.type==='ghost').id;
  aimAt(1,ghost);
  fire(1);
  assert.ok(view().shots.some(shot=>shot.targetId===ghost&&shot.phase==='flight'));
  assert.ok(targetActive(target(ghost)),'wand hit before its bolt arrived');
  wait(27);
  assert.ok(event('aimBreak',ghost,1));
  assert.ok(!hits.includes(goblin)&&!hits.includes(ghost),'defeated cockpit carts cannot cause damage');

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
  for(let frame=0;frame<120&&!target(secondBolt).launched;frame++)tick();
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
  fight.setForms(['chain','wand']);
  distance=target(skeleton).at-3;
  tick();
  aimAt(0,skeleton);
  fire(0);
  wait(12);
  assert.ok(event('aimBreak',skeleton,0)&&view().finalCleared);
  assert.ok(event('coopCombo',skeleton,0),'a rope strike must pull the 2P-tagged cockpit skeleton');
}

function testTorchBurst() {
  for(const wand of ['torch','wand']){
    const hits=[];
    const battle=window.HellCartCrossfire.create(()=>.43,{wand,emit(type,target){
      if(type==='aimBreak')hits.push(target.id);
    }});
    const ghost=()=>battle.view(true).targets.find(target=>target.type==='ghost');
    const step=(distance,offset,action=false)=>{
      const aim=battle.view(true).aim[1], {x,y}=ghost().weak;
      battle.step(dt,distance,10,{},{x:Math.abs(x+offset-aim.x)>.009?Math.sign(x+offset-aim.x):0,
        y:Math.abs(y-aim.y)>.009?Math.sign(y-aim.y):0,action});
    };
    battle.step(dt,270,10,{},{});
    for(let frame=0;frame<45;frame++)step(270,0);
    assert.equal(battle.requests()[1],wand==='torch'?null:'tap','the short flame must wait until the ghost is closer');
    const near=ghost().at-13;
    for(let frame=0;frame<24;frame++)step(near,.135);
    step(near,.135,true);
    for(let frame=0;frame<28;frame++)step(near,.135);
    assert.equal(hits.includes(ghost().id),wand==='torch','only the wider burst should hit with this much lateral offset');
  }
}

function testCockpitBoostAndWarning() {
  const game=create(forms,151,{start:'climax'});
  const initial=game.view(), notice=new Map(), ready=new Map(), windup=new Map();
  const first=initial.crossfire.targets.find(target=>target.type==='goblin')?.id;
  assert.ok(first,'the first cart should already be marked when the cockpit opens');
  let baseSpeed=0,peak=0,defeated=false;
  for(let frame=0;frame<480;frame++){
    const before=game.view(),p1={};
    const targets=before.crossfire.targets.filter(target=>target.type==='goblin'&&targetActive(target));
    for(const target of targets){
      if(!notice.has(target.id))notice.set(target.id,before.elapsed);
      if(target.armed&&!ready.has(target.id))ready.set(target.id,before.elapsed);
      if(target.windup>0&&!windup.has(target.id))windup.set(target.id,before.elapsed);
    }
    const target=targets.find(target=>target.id===first);
    if(target){
      baseSpeed=before.speed;
      p1.action=steerAim(p1,before.crossfire.aim[0],target,0)&&target.armed;
    }
    game.tick(dt,{p1,p2:{}},dt);
    const after=game.view();
    if(target&&after.events.some(event=>event.type==='aimBreak'&&event.id===first)){
      defeated=true;
      assert.equal(after.boostCue?.kind,'defeat');
    }
    if(defeated)peak=Math.max(peak,before.speed);
    if(after.hp===before.hp)continue;
    const hit=after.events.find(event=>event.type==='hit'&&event.at===after.elapsed);
    assert.ok(defeated&&peak>baseSpeed+.5,'a cockpit defeat must boost the automatic cruise');
    assert.ok(after.elapsed-notice.get(hit.id)>=1.8,'an approaching cart must be visible well before impact at boosted speed');
    assert.ok(after.elapsed-ready.get(hit.id)>=.55,'the attack window must be usable at boosted speed');
    assert.ok(after.elapsed-windup.get(hit.id)>=1,'a colliding cart must visibly wind up before impact');
    assert.equal(after.hp,initial.hp-1);
    assert.equal(after.boost,0);
    assert.equal(after.boostCue?.kind,'loss');
    return;
  }
  assert.fail('never reached the boosted cockpit collision');
}

function testSeededCursors(){
  const crossfire=window.HellCartCrossfire, speed=6.2, step=1/20;
  let clears=0;
  for(let i=1;i<=200;i++)for(const blade of ['sword',...blades]){
    const seed=Math.imul(i,0x9e3779b1)>>>0;
    let word=seed, distance=crossfire.start;
    const random=()=>{
      word^=word<<13;word^=word>>>17;word^=word<<5;
      return (word>>>0)/4294967296;
    };
    const seen=new Set(), broken=new Set();
    const battle=crossfire.create(random,{blade,emit(type,target,player){
      if(type==='aimBreak'&&player===0)broken.add(target.id);
    }});
    for(let frame=0;frame<800;frame++){
      const view=battle.view(true), [closeAim,rangedAim]=view.aim;
      for(const target of view.targets){
        if(target.type==='goblin'||target.type==='skeleton')seen.add(target.id);
      }
      if(view.finalCleared)break;
      const p1={},p2={};
      const close=view.targets.find(t=>t.type!=='rock'&&targetActive(t)&&t.role===0&&!t.pending);
      const shield=view.targets.find(t=>t.type==='skeleton'&&t.shielded&&!t.pending);
      if(close){
        steerAim(p1,closeAim,close,0);
        p1.action=close.armed&&closeAim.targetId===close.id;
      }
      if(shield){
        steerAim(p2,rangedAim,shield,1);
        p2.action=shield.armed&&rangedAim.targetId===shield.id;
      }
      distance=battle.limit(distance+speed*step);
      battle.step(step,distance,speed,p1,p2);
    }
    assert.equal(seen.size,7,`${blade}, seed ${seed}: did not encounter all six goblins and the skeleton`);
    assert.deepEqual([...broken].sort(),[...seen].sort(),`${blade}, seed ${seed}: a 1P target could not be struck`);
    clears++;
  }
  return clears;
}

function testCockpitDriving(){
  const game=create(forms,151,{start:'climax'});
  const start=game.view();
  assert.equal(start.phase,'climax');
  assert.ok(start.crossfire.active&&start.actors.every(actor=>actor.boarded));
  const [blade,wand]=start.crossfire.aim;
  game.tick(dt,{p1:{x:-1,y:-1},p2:{x:1,y:1}},dt);
  const driven=game.view();
  assert.equal(driven.targetLane,start.targetLane);
  assert.ok(driven.crossfire.aim[0].y<blade.y&&driven.crossfire.aim[0].x<blade.x);
  assert.ok(driven.crossfire.aim[1].x>wand.x&&driven.crossfire.aim[1].y>wand.y);
  game.tick(dt,{p1:{x:1,y:1},p2:{}},dt);
  const neutralCruise=create(forms,151,{start:'climax'});
  for(let i=0;i<30;i++){
    neutralCruise.tick(dt,neutral(),dt);
    const before=game.view();
    game.tick(dt,together({x:-1,y:-1}),dt);
    assert.equal(game.view().targetLane,before.targetLane,'matching aim inputs must not steer the cart');
  }
  const cruise=game.view();
  assert.ok(cruise.speed>0&&cruise.distance>start.distance);
  assert.ok(Math.abs(cruise.speed-neutralCruise.view().speed)<.1,'aiming must not change cruise');
}

function testCockpitHandoff(){
  const game=create(forms,151);
  enterRails(game);
  const {start}=window.HellCartCrossfire, {state,hp}=game.view();
  const rock=state.hazards.find(hazard=>hazard.type==='rock');
  for(const hazard of state.hazards)hazard.status='passed';
  Object.assign(rock,{at:start+6,status:'ahead'});
  Object.assign(state,{phase:'ambush',distance:start-.1,speed:state.startSpeed});
  const cockpit=advanceTo(game,'the cart did not pass the old exterior rock',v=>v.distance>rock.at);
  assert.ok(cockpit.crossfire.active);
  assert.equal(cockpit.hp,hp,'the old exterior rock must not hit after it stops being drawn');
}

function advanceTo(game,label,done,input=neutral,limit=360){
  for(let i=0;i<limit;i++){
    const view=game.view();
    if(done(view))return view;
    game.tick(dt,input(view,i),dt);
  }
  assert.fail(label);
}

// Rail spacing 2.98 and fov 68.6 come from cameraFor/laneX in runaway-cart-3d.js.
const cockpitRail=2.98/Math.tan(68.6*Math.PI/360)/(2*16/9);
function testCockpitRailTracking(){
  const crossfire=window.HellCartCrossfire, speed=6.2;
  for(const seed of [.43,.57]){
    const battles=[0,1,2].map(()=>crossfire.create(()=>seed));
    const seen=new Set(), near=new Set(), types=new Set();
    for(let distance=crossfire.start;distance<crossfire.end;distance+=speed*dt){
      const views=battles.map((battle,lane)=>{
        battle.step(dt,distance,speed,{},{},lane);
        return new Map(battle.view(true).targets.filter(targetActive).map(target=>[target.id,target]));
      });
      for(const [id,center] of views[1]){
        if(center.lane===null||!views.every(view=>view.has(id)))continue;
        seen.add(id);
        types.add(center.type);
        if(center.eta<.25)near.add(id);
        const [left,middle,right]=views.map(view=>view.get(id).x), onRail=[left,middle,right][center.lane];
        assert.ok(Math.abs(onRail-.5)<.08&&left>middle&&middle>right,
          `${id} at ${distance.toFixed(1)} m must move across the screen as the cart changes rails`);
        if(center.lane!==0)assert.ok(left>.5,`${id} must be on the right when its rail is to the right`);
        if(center.lane!==2)assert.ok(right<.5,`${id} must be on the left when its rail is to the left`);
        if(center.lane!==1)assert.ok(Math.abs(onRail-.5)<Math.abs(middle-.5)&&
          Math.abs(middle-.5)<Math.abs((center.lane===0?right:left)-.5),`${id} must distinguish one and two lanes of separation`);
        views.forEach((view,lane)=>{
          const target=view.get(id), gap=cockpitRail/target.depth, rail=.5+(target.lane-lane)*gap;
          assert.ok(Math.abs(target.x-rail)<gap/2,
            `${id} at ${distance.toFixed(1)} m seen from rail ${lane} must be drawn nearer its own rail than a neighbouring rail`);
        });
      }
    }
    assert.deepEqual(types,new Set(['goblin','ghost','bolt']));
    assert.deepEqual(near,seen,'the rail position must hold from warning through contact');
  }
}

function testCockpitBoltDefense(){
  const firstBolt=view=>view.crossfire.targets.find(target=>target.type==='bolt');
  const waitForBolt=game=>{
    const notice=new Map(), down=[false,false], lastAttack=[-Infinity,-Infinity];
    return advanceTo(game,'missing cockpit bolt warning',firstBolt,(view,frame)=>{
      const input=neutral();
      cockpitInput(view,input,frame,notice,down,lastAttack,.28,true);
      roleKey.forEach((key,i)=>{down[i]=!!input[key].held;});
      return input;
    },1500);
  };
  const stay=create(forms,151,{start:'climax'}), defend=create(forms,151,{start:'climax'});
  const warning=waitForBolt(stay), {id}=firstBolt(warning);
  const signaled=warning.crossfire.laneWarnings.find(threat=>threat?.id===id);
  assert.equal(signaled?.lane,warning.targetLane,'the HUD must warn which rail the bolt will hit');
  const outcome=view=>lastEvent(view,'hit',id)??lastEvent(view,'dodge',id);
  const hit=advanceTo(stay,'the warned bolt never reached the cart',outcome);
  assert.ok(lastEvent(hit,'hit',id),'staying in the threatened lane must take a hit');
  assert.ok(hit.elapsed-warning.elapsed>=1.8,'the lane warning must leave time to react');

  const before=waitForBolt(defend);
  const blocked=advanceTo(defend,'a properly aimed shot never intercepted the bolt',v=>lastEvent(v,'intercept',id),v=>{
    const p2={}, bolt=firstBolt(v);
    p2.action=steerAim(p2,v.crossfire.aim[1],bolt,1)&&bolt.armed&&v.crossfire.aim[1].targetId===id;
    return {p1:{},p2};
  });
  assert.equal(blocked.hp,before.hp,'an intercepted bolt must not hurt the cart');
  assert.equal(blocked.targetLane,before.targetLane);
}

const lastEvent=(view,type,id)=>view.events.findLast(e=>e.type===type&&(id===undefined||e.id===id));
const tap=(game,player)=>game.tick(dt,{[roleKey[player]]:{action:true}},dt);
const trial=(close,ranged='wand',mode=0)=>window.HellRunawayCart.createTrial(mode,[{id:close},{id:ranged}],()=>.45,1);

function testPickaxeShatter(){
  const game=trial('pickaxe');
  game.tick(dt,neutral());
  const start=game.view(), rock=start.hazards.find(h=>h.type==='rock');
  assert.ok(rock.inRange,'the first rock must be within pickaxe reach');
  tap(game,0);
  const shatter=advanceTo(game,'the pickaxe did not break the rock',v=>lastEvent(v,'rockBreak',rock.id));
  assert.ok(shatter.boost>start.boost&&shatter.hp===start.hp);
  assert.equal(shatter.hazards.find(h=>h.id===rock.id).status,'broken');
}

function testRopeGrapple(){
  const normal=trial('sword'), rope=trial('chain');
  for(const game of [normal,rope]){
    const {state}=game.view();
    state.distance=15;
    game.tick(dt,neutral());
  }
  assert.equal(normal.view().jumpCue?.ready,false,'fixture must press before a normal leap is possible');
  assert.ok(rope.view().jumpCue?.ready,'rope must offer an earlier grapple window');
  const hp=rope.view().hp;
  rope.tick(dt,together({action:true}));
  assert.ok(lastEvent(rope.view(),'grapple'));
  const suspended=advanceTo(rope,'grapple did not lift the cart through the gap',v=>v.hazards.find(h=>h.type==='pit').ahead<0);
  assert.ok(suspended.jump>0);
  const landed=advanceTo(rope,'the rope swing never landed',v=>lastEvent(v,'land')?.hazard==='pit');
  assert.equal(landed.hp,hp);
  assert.ok(landed.boost>0);
}

function pairInTrial(close,ranged,first,second) {
  const game=trial(close,ranged);
  const {state}=game.view(), monster=state.hazards.find(h=>h.type==='monster');
  Object.assign(monster,{at:first,lane:1,lanes:[1]});
  state.hazards=[monster,{...monster,id:'pair-monster',at:second}];
  game.tick(dt,neutral());
  return game;
}

function testExteriorWavesAndRam(){
  const fire=pairInTrial('sword','torch',11,13);
  tap(fire,1);
  const flames=advanceTo(fire,'one flame wave must burn both goblins',v=>v.hazards.every(h=>h.burning));
  assert.ok(flames.hazards.every(live),'2P must set up, not replace, the 1P strike');
  advanceTo(fire,'the burning goblin did not approach',v=>v.hazards[0].inRange);
  tap(fire,0);
  const ignition=advanceTo(fire,'a burning target did not detonate',v=>lastEvent(v,'coopCombo')?.combo==='ignition');
  assert.ok(ignition.boost>2,'Ignition must grant more speed than an ordinary defeat');

  const wet=pairInTrial('sword','bucket',14,17);
  tap(wet,1);
  const doused=advanceTo(wet,'the splash did not douse the goblin',v=>v.hazards[0].doused);
  const approach=doused.hazards[0].at;
  wet.tick(dt,neutral());
  assert.ok(approach-wet.view().hazards[0].at<.03,'doused enemies should approach at reduced speed');
  const ready=advanceTo(wet,'the doused goblin did not approach',v=>v.hazards[0].inRange);
  assert.ok(ready.hazards[0].ahead>ready.meleeRange,'dousing must extend the Space window');
  tap(wet,0);
  const steam=advanceTo(wet,'the follow-up did not make steam',v=>lastEvent(v,'quenchSteam'));
  assert.ok(steam.boost>2,'Steam Quench must grant extra boost');

  const ram=pairInTrial('cart','wand',7,12);
  const start=ram.view();
  tap(ram,0);
  const bowling=advanceTo(ram,'Barrel Ram did not bowl through two carts',v=>v.hazards.every(h=>h.status==='broken'));
  assert.ok(lastEvent(bowling,'barrelRam')&&bowling.speed>start.speed);
  assert.ok(bowling.hazards.every(h=>h.knockback>0),'both carts must recoil');
}

function exteriorFixture(blade,wand,items) {
  const game=trial(blade,wand,2), {state}=game.view();
  state.hazards=items.map(([type,at,lane=1,role=0],i)=>({type,at,lane,role,id:`fixture-${i}`,lanes:[lane],
    status:'ahead',secondLane:lane,cart:role!=null&&type!=='bolt',rolled:0,shielded:type==='skeleton',hit:0,crash:0}));
  game.tick(dt,neutral());
  return game;
}

function cockpitFixture(blade,wand,travel){
  const events=[];
  const battle=window.HellCartCrossfire.create(()=>.43,{blade,wand,meleeRange:7.85,
    emit(type,target,player,detail){events.push({type,id:target?.id,player,...detail});},damage(){}});
  const view=()=>battle.view(true);
  const tick=(p1={},p2={})=>battle.step(dt,travel,0,p1,p2);
  tick();
  return {events,view,tick,seek(distance){travel=distance;tick();},aimAt(type){
    for(let frame=0;frame<120;frame++){
      const current=view(),target=current.targets.find(t=>t.type===type&&targetActive(t));
      assert.ok(target,'no live '+type+' to aim at');
      const control={};
      if(steerAim(control,current.aim[1],target,1)&&current.aim[1].targetId===target.id&&battle.requests()[1])return target.id;
      tick({},control);
    }
    assert.fail('failed to aim at '+type);
  }};
}

function testHammerSmash(){
  const exterior=exteriorFixture('hammer','wand',[['rock',7,1,null],['monster',6,0],['monster',7,2],['monster',8,1]]);
  tap(exterior,0);
  const smash=advanceTo(exterior,'hammer did not land',v=>lastEvent(v,'formHammer'));
  assert.deepEqual(Array.from(smash.hazards,h=>h.status),['broken','broken','broken','ahead'],
    'one slam should break the rock and exactly two enemies across lanes');
  assert.ok(lastEvent(smash,'rockBreak')&&smash.boost>2&&smash.hp===smash.maxHp);

  const cockpit=cockpitFixture('hammer','wand',257);
  for(let frame=0;frame<40;frame++){
    const {aim:[aim],targets}=cockpit.view(), goblins=targets.filter(target=>target.type==='goblin').slice(0,2);
    const [dx,dy]=['x','y'].map(axis=>(goblins[0].weak[axis]+goblins[1].weak[axis])/2-aim[axis]);
    if(Math.abs(dx)<.01&&Math.abs(dy)<.01)break;
    cockpit.tick({x:Math.abs(dx)>=.01?Math.sign(dx):0,y:Math.abs(dy)>=.01?Math.sign(dy):0});
  }
  cockpit.tick({action:true});
  for(let step=0;step<18;step++)cockpit.tick();
  assert.equal(cockpit.events.filter(e=>e.type==='aimBreak').length,2);
  assert.ok(!cockpit.events.some(e=>e.type==='rockBreak'),'the impact must not reach the far side of the screen');
  cockpit.tick({action:true});
  assert.equal(cockpit.events.filter(e=>e.type==='aimSwing').length,1,'hammer must still be recovering');
  for(let frame=0;frame<90;frame++){
    const {aim:[aim],targets}=cockpit.view(), rock=targets.find(target=>target.type==='rock');
    const control={};
    steerAim(control,aim,rock,0);
    if(aim.targetId===rock.id&&aim.state==='ready'){
      cockpit.tick({action:true});
      break;
    }
    cockpit.tick(control);
  }
  for(let step=0;step<18;step++)cockpit.tick();
  assert.ok(cockpit.events.some(e=>e.type==='rockBreak'&&e.player===0),'a hammer aimed at the rock must still shatter it');
}

function testLanternCone(){
  const game=exteriorFixture('sword','lantern',[['monster',8],['ward',11,2,1],['skeleton',16,1,1],['ward',6,2,1]]);
  tap(game,1);
  game.tick(dt,neutral());
  const exposed=game.view();
  assert.ok(lastEvent(exposed,'formLantern')&&lastEvent(exposed,'lanternBeam'));
  assert.deepEqual(Array.from(exposed.hazards,h=>h.exposed),[true,true,true,false],'the cone must expose only targets inside its footprint');
  assert.ok(exposed.hazards[2].shielded&&live(exposed.hazards[1]),'a single light tick must not defeat spectral protection');
  const before=exposed.hazards.map(h=>h.at);
  game.tick(dt,neutral());
  const after=game.view().hazards;
  assert.ok(before[1]-after[1].at<(before[3]-after[3].at)*.6,'exposed ghosts must approach more slowly');
  tap(game,0);
  const weakened=advanceTo(game,'sustained light failed to weaken the ghost and shield',v=>v.hazards[1].status==='broken'&&!v.hazards[2].shielded);
  assert.equal(weakened.hazards[2].role,0,'skeleton must still require a melee follow-up');
  assert.equal(lastEvent(weakened,'coopCombo')?.combo,'critical','a marked enemy must grant the melee critical combo');
  assert.ok(weakened.boost>2);

  const cockpit=cockpitFixture('sword','lantern',270), ghost=cockpit.aimAt('ghost');
  assert.equal(cockpit.view().aim[0].reach,14.85,'the sword must get its full 14.85 m cockpit reach');
  cockpit.tick({},{action:true});
  cockpit.tick();
  assert.ok(cockpit.view().targets.find(t=>t.id===ghost)?.exposed&&!cockpit.events.some(e=>e.type==='aimBreak'&&e.id===ghost));
  for(let step=0;step<45;step++)cockpit.tick();
  assert.ok(cockpit.events.some(e=>e.type==='aimBreak'&&e.id===ghost)&&cockpit.events.some(e=>e.type==='lanternBeam'));
}

function testCrystalRefraction(){
  const game=exteriorFixture('sword','crystal',[['ward',12,1,1],['bolt',13,2,1],['monster',15,0],['ward',19,2,1]]);
  tap(game,1);
  const refracted=advanceTo(game,'crystal did not ricochet',v=>v.events.filter(e=>e.type==='prismBounce').length===2);
  assert.deepEqual(Array.from(refracted.hazards,h=>h.status),['broken','broken','broken','ahead']);
  assert.ok(lastEvent(refracted,'formCrystal')&&lastEvent(refracted,'intercept','fixture-1'));

  const cockpit=cockpitFixture('sword','crystal',291.2);
  for(let step=0;step<64;step++)cockpit.tick();
  cockpit.seek(301);
  const bolt=cockpit.aimAt('bolt');
  cockpit.tick({},{action:true});
  for(let step=0;step<24;step++)cockpit.tick();
  const hits=cockpit.events.filter(e=>e.type==='aimBreak'||e.type==='intercept');
  assert.equal(new Set(hits.map(e=>e.id)).size,3,'one aimed shot must hit three distinct targets');
  assert.ok(hits.some(e=>e.type==='intercept'&&e.id===bolt));
  assert.equal(cockpit.events.filter(e=>e.type==='prismBounce').length,2);
}

function testKeyUnlock(){
  for(const type of ['skeleton','bolt']){
    const game=exteriorFixture('sword','key',[[type,14,1,1]]);
    tap(game,1);
    const unlocked=advanceTo(game,'key was not a fast unlock',v=>lastEvent(v,'keyUnlock'),neutral,8);
    assert.ok(lastEvent(unlocked,'keyUnlock').at-lastEvent(unlocked,'shot').at<.10);
    assert.ok(lastEvent(unlocked,'formKey')&&unlocked.boost>1.4);
    const [target]=unlocked.hazards;
    if(type==='skeleton')assert.ok(!target.shielded&&live(target)&&target.role===0);
    else assert.ok(target.frozen&&target.status==='broken'&&unlocked.hp===unlocked.maxHp);
  }

  const cockpit=cockpitFixture('sword','key',400), id=cockpit.aimAt('skeleton');
  cockpit.tick({},{action:true});
  for(let step=0;step<4;step++)cockpit.tick();
  const skeleton=cockpit.view().targets.find(t=>t.id===id);
  assert.ok(!skeleton.shielded&&targetActive(skeleton)&&!cockpit.view().finalCleared);
  assert.ok(cockpit.events.some(e=>e.type==='formKey')&&cockpit.events.some(e=>e.type==='keyUnlock'));
}

function testSkeletonFollowUp(){
  for(const [object,kind] of [['pickaxe','shatter'],['tongs','tether']]){
    const game=trial(object,'key',2), {state}=game.view();
    const skeleton=state.hazards.find(h=>h.type==='skeleton');
    Object.assign(skeleton,{at:17,lane:1,secondLane:2});
    state.hazards=[skeleton];
    game.tick(dt,neutral());
    tap(game,1);
    const open=advanceTo(game,'2P could not weaken the skeleton',v=>lastEvent(v,'shield',skeleton.id));
    assert.equal(open.hazards[0].role,0);
    const input=()=>together({x:kind==='shatter'?1:0});
    advanceTo(game,'the weakened skeleton did not enter reach',v=>v.hazards[0].inRange&&
      (kind==='tether'||v.lane>1.9),input);
    tap(game,0);
    const linked=advanceTo(game,`${kind} did not finish the weakened skeleton`,v=>lastEvent(v,'coopCombo',skeleton.id));
    assert.equal(lastEvent(linked,'coopCombo',skeleton.id).combo,kind);
    assert.ok(linked.boost>2);
    if(kind==='tether')assert.equal(linked.targetLane,1,'tether must reach the adjacent lane without steering');
  }
}

function testBoltWaves(){
  for(const [blade,wand,player] of [['sword','bucket',1],['cart','wand',0]]){
    const events=[],damage=[];
    const battle=window.HellCartCrossfire.create(()=>.43,{blade,wand,
      emit(type,target,owner){events.push({type,id:target?.id,owner});},damage(target){damage.push(target.id);}});
    let distance=291.2,fired=false;
    const bolt=()=>battle.view(true).targets.find(t=>t.type==='bolt');
    for(let frame=0;frame<360;frame++){
      const view=battle.view(true), target=bolt(), input=[{},{}];
      if(target?.launched&&targetActive(target)){
        steerAim(input[player],view.aim[player],target,player);
        if(!fired&&view.aim[player].targetId===target.id&&battle.requests()[player]){
          input[player].action=true;
          fired=true;
        }
      }
      if(target?.launched)distance+=dt*3.15;
      battle.step(dt,distance,3.15,...input);
      if(events.some(e=>e.type==='intercept'&&e.owner===player))break;
    }
    assert.ok(events.some(e=>e.type==='intercept'&&e.id===bolt()?.id&&e.owner===player),`${player?'water splash':'barrel shockwave'} did not clear a bolt`);
    assert.ok(!damage.includes(bolt().id),'cleared bolt must not damage the cart');
  }
}

function testShieldBolt(){
  const game=create([{id:'shield'},forms[1]],151,{start:'climax'});
  const hp=game.view().hp, notice=new Map(), lastAttack=[-Infinity,-Infinity], down=[false,false];
  const guard=advanceTo(game,'Aegis did not absorb a hostile bolt',v=>lastEvent(v,'shieldBlock')?.hazard==='bolt',(v,i)=>{
    const input=neutral();
    cockpitInput(v,input,i,notice,down,lastAttack,.28,true);
    roleKey.forEach((key,index)=>{down[index]=!!input[key].held;});
    return input;
  },1500);
  assert.equal(guard.hp,hp);
  assert.ok(!guard.shieldGuard.ready&&guard.shieldGuard.pulse>0);
}

function testLiveForms(){
  const game=create(forms,151,{start:'climax'});
  const before=advanceTo(game,'a live cart was needed before swapping',v=>v.events.some(e=>e.type==='hit'),
    neutral,650);
  const lifecycle=t=>[t.id,targetActive(t),t.at,t.shielded,t.launched];
  const oldTargets=before.crossfire.targets.map(lifecycle);
  for(const [close,ranged,expected] of [
    ['hammer','lantern',['hammer','lantern']],['anvil','crystal',['shield','crystal']],
    ['cart','key',['barrel','key']],['tongs','bucket',['rope','bucket']],['chain','wand',['rope','wand']],
  ]){
    game.setForms([{id:close},{id:ranged}]);
    const next=game.view();
    assert.deepEqual(Array.from(next.formIds),expected);
    assert.equal(next.distance,before.distance);
    assert.equal(next.hp,before.hp);
    assert.deepEqual(next.crossfire.targets.map(lifecycle),oldTargets);
    assert.deepEqual(next.crossfire.aim.map(({x,y})=>[x,y]),before.crossfire.aim.map(({x,y})=>[x,y]));
  }
  const next=game.view();
  assert.ok(next.crossfire.aim[0].reach>before.crossfire.aim[0].reach&&next.meleeRange>before.meleeRange);
  const {shapes}=window.HellCartHUD;
  const glyphs=['sword','wand',...blades,...casters].map(id=>shapes[id]);
  assert.ok(glyphs.every(glyph=>glyph?.includes('<path'))&&new Set(glyphs).size===12,'all playable forms need distinct SVG glyphs');
}

testJumpGrace();
testCockpitRailTracking();
testCockpitCombat();
testTorchBurst();
testCockpitBoostAndWarning();
testCockpitBoltDefense();
testPickaxeShatter();
testRopeGrapple();
testExteriorWavesAndRam();
testHammerSmash();
testLanternCone();
testCrystalRefraction();
testKeyUnlock();
testSkeletonFollowUp();
testBoltWaves();
testShieldBolt();
testLiveForms();

const phases=['boarding','rails','ambush','climax','braking','resolving'];
const wins=96, courses=new Set(), modes=new Set();
let minWarning=Infinity,minTime=Infinity,maxTime=0,intercepts=0;
for(let i=1;i<=wins;i++){
  const seed=Math.imul(i,0x9e3779b1)>>>0;
  const reaction=[.24,.37,.52,.64][i%4];
  const party=[forms,...twoTools][i%(1+twoTools.length)];
  const run=manual(seed,{reaction,party});
  assert.equal(run.result,'win','manual seed '+seed+' unplayable at '+reaction+'s reaction');
  assert.equal(run.end.reason,'stopped');
  assert.equal(run.end.phase,'won');
  assert.equal(run.end.speed,0);
  assert.equal(run.end.distance,run.end.length);
  assert.equal(run.end.firstPerson,0);
  assert.deepEqual(run.phases,phases);
  assert.ok(run.jump);
  assert.ok(run.gates.includes('monster')&&run.gates.includes('ward'));
  assert.equal(run.skeletonHits,2);
  assert.ok(run.sawFlight&&run.delayedWandHit);
  assert.ok(run.interceptedBolts>=1,`manual cockpit never intercepted a ranged bolt (${seed}, ${party.map(f=>f.id)})`);
  assert.ok(run.minimumWarning>=reaction, 'resolved hazard was visible for less than reaction time');
  assert.ok(run.end.hp>0);
  assert.ok(run.wallSeconds>=65&&run.wallSeconds<=80,`seed ${seed} finished outside the pacing window (${run.wallSeconds.toFixed(2)}s)`);
  courses.add(JSON.stringify(run.course));
  modes.add(run.end.mode);
  minWarning=Math.min(minWarning,run.minimumWarning);
  minTime=Math.min(minTime,run.wallSeconds);
  maxTime=Math.max(maxTime,run.wallSeconds);
  intercepts+=run.interceptedBolts;
}
assert.equal(courses.size,wins,'seeded courses should vary');
assert.deepEqual([...modes],[0],'equipped bodies must not change the route rules');
const repeat=manual(931,{reaction:.37});
assert.deepEqual(manual(931,{reaction:.37}).course,repeat.course);
assert.equal(manual(931,{reaction:.37}).end.elapsed,repeat.end.elapsed);
for(const seed of [151,271,511,931]){
  const newcomer=manual(seed,{reaction:.38,attackDelay:[.30,.38]});
  assert.equal(newcomer.result,'win',`a first-time pair must clear course ${seed}`);
  assert.ok(newcomer.end.hp>=3,`course ${seed} must leave first-time players at least three hearts`);
}

const incorrect=manual(931,{ignoreRole:true});
assert.ok(incorrect.sawWrongRole);
assert.equal(incorrect.result,'lose');
assert.equal(incorrect.end.reason,'crash');
assert.equal(incorrect.end.hp,0);
assert.equal(incorrect.damage.length,incorrect.end.maxHp);
testTimeout();
testBoarding();
testSpeed();
testExteriorBoost();
testOpening();
testCloseCrashes();
testLaneHop();
testRockCollision();
testEnemyCartCollision();
testEnemyCartDodgeFeedback();
testRockCartSpacing();
testTrialCartHandoff();
testCoopJump();
testOffLaneGap();
testLateLaneSwitch();
testSoundCues();
testShieldCrashGuard();
testCockpitDriving();
testCockpitHandoff();
const meleeProbe=manual(931,{probeMelee:true});
assert.ok(meleeProbe.witnessedMiss);
assert.equal(meleeProbe.result,'win');
const exposed=manual(931,{skipDefense:true});
assert.ok(exposed.defensiveHits>0&&exposed.damage.length>0,'ignoring the shield never cost shared HP');
const {resultText}=window.HellDemoTransform3D;
assert.equal(resultText({player:0,result:{name:'방패'}}),"1P는 '방패'가 돼 버렸다!");
assert.equal(resultText({player:1,result:{name:'광석 결정'}}),"2P는 '광석 결정'이 돼 버렸다!");

function testFacesStayOnBody(){
  for(const name of ['render3d','models3d','demo-models-3d','demo-tool-effects-3d']){
    const filename=path.join(source,name+'.js');
    vm.runInContext(fs.readFileSync(filename,'utf8'),context,{filename});
  }
  const mesh=name=>JSON.parse(fs.readFileSync(path.join(source,'../art/models',name+'.json'),'utf8'));
  const objects=mesh('demo-meshes');
  window.HellDemoMeshes={...objects,...mesh('hero-upgrades-meshes')};
  window.HellWorld={palette:()=>({}),build:()=>{}};
  const scene=window.Hell3D.view({width:960,height:540,getContext:()=>null});
  const actors=[{x:-.55,y:.72,z:0,size:1.43,player:0},{x:.55,y:.72,z:0,size:1.43,player:1}];
  const outside={eye:[-1.24,4.13,-6.91],target:[0,1.16,3.83],fov:47.4};
  const cockpit={eye:[0,1.72,-.41],target:[0,1.48,17.5],fov:68.6};
  const begin=camera=>scene.begin('test',camera,1.22);
  const playerInk=player=>scene.ink.decals.slice(player*4,player*4+4).flat();

  function verify(label,player){
    const {ink}=scene;
    const decals=playerInk(player);
    assert.ok(decals.length>0,label+' has no expression');
    const triangles=[];
    for(let i=0;i<ink.data.length;i+=36){
      const [a,b,c]=[0,12,24].map(offset=>ink.data.slice(i+offset,i+offset+3));
      const axis=b.map((v,i)=>v-a[i]),edge=c.map((v,i)=>v-a[i]);
      const dot=(u,v)=>u.reduce((prod,n,i)=>prod+n*v[i],0);
      const d00=dot(axis,axis),d01=dot(axis,edge),d11=dot(edge,edge),den=d00*d11-d01*d01;
      if(den<1e-16)continue;
      triangles.push(vertices=>vertices.every(point=>{
        const w=point.map((v,i)=>v-a[i]),d20=dot(w,axis),d21=dot(w,edge);
        const s=(d11*d20-d01*d21)/den,t=(d00*d21-d01*d20)/den;
        if(s< -1e-6||t< -1e-6||s+t>1+1e-6)return false;
        return w.every((v,i)=>Math.abs(v-s*axis[i]-t*edge[i])<1e-6);
      }));
    }
    for(let i=0;i<decals.length;i+=15){
      const patch=[0,5,10].map(offset=>decals.slice(i+offset,i+offset+3));
      assert.ok(triangles.some(contains=>contains(patch)),label+' has ink unsupported by its mesh');
    }
  }

  // Opaque points of every expression cell in art/v3/expressions.webp: outer eyes, brows, cheeks, mouth.
  const inkedFace=[[.12,.3],[.25,.2],[.75,.2],[.85,.3],[.2,.5],[.5,.5],[.8,.5],[.5,.85]];
  function faceComplete(label,player){
    const decals=playerInk(player);
    for(const [u,v] of inkedFace){
      let inside=false;
      for(let i=0;i<decals.length&&!inside;i+=15){
        const [a,b,c]=[3,8,13].map(offset=>[decals[i+offset],decals[i+offset+1]]);
        const den=(b[1]-c[1])*(a[0]-c[0])+(c[0]-b[0])*(a[1]-c[1]);
        if(Math.abs(den)<1e-12)continue;
        const l1=((b[1]-c[1])*(u-c[0])+(c[0]-b[0])*(v-c[1]))/den;
        const l2=((c[1]-a[1])*(u-c[0])+(a[0]-c[0])*(v-c[1]))/den;
        inside=l1>=-1e-6&&l2>=-1e-6&&l1+l2<=1+1e-6;
      }
      assert.ok(inside,label+' crops its face at uv '+u+','+v);
    }
  }

  for(const [index,id] of Object.keys(objects).filter(id=>id!=='witch').entries()){
    for(const [camera,pose] of [[outside,{moving:1,action:.89,ry:.25,rz:-.49}],
      [cockpit,{x:.22,y:1.41,z:.35,anchored:true,billboard:false,ry:2.8,rx:-.32,rz:.67}]]){
      const actor=actors[index%2];
      begin(camera);
      window.HellDemoModels3D.hero(scene,{id,level:index%4},{...actor,...pose});
      verify(id,actor.player);
      faceComplete(id,actor.player);
    }
  }
  for(const [player,id] of ['sword','wand'].entries())for(let level=0;level<=3;level++){
    begin(outside);
    window.HellDemoModels3D.hero(scene,{id,level},{...actors[player],action:1,moving:1,rz:.39});
    verify(id+' +'+level,player);
    begin(cockpit);
    window.HellDemoModels3D.hero(scene,{id,level},{...actors[player],x:0,y:1.41,z:.35,
      anchored:true,billboard:false,ry:2.8,rx:-.32,rz:.67,mood:'action'});
    verify(id+' +'+level+' held',player);
  }

  const spells=window.HellDemoTransform3D;
  const anchor={x:-2.95,y:.22,z:2.6,ry:Math.PI,size:1.05};
  const result={id:'shield',name:'방패'};
  const effect={player:0,forms,result,eligibleIds:['shield'],focusId:'shield',reducedMotion:true};
  const faceCenter=(time,live)=>{
    begin(outside);
    const frame={...effect,time};
    if(live&&spells.showPlayer(frame,0,true))window.HellDemoModels3D.hero(scene,time>=spells.timeline.bind?result:forms[0],actors[0]);
    spells.draw(scene,frame,{actors,anchors:{shield:anchor},manifest:false,live});
    const ink=playerInk(effect.player);
    const xs=[];
    for(let i=0;i<ink.length;i+=5)xs.push(ink[i]);
    assert.ok(xs.length>0,'the player face must remain visible in the sequence');
    assert.ok(Math.max(...xs)-Math.min(...xs)<.65,'a second copy of the face appeared');
    return xs.reduce((sum,x)=>sum+x,0)/xs.length;
  };
  assert.ok(spells.showProp({...effect,time:3.8},result),'the face needs a body at the landing spot');
  assert.ok(!spells.showProp({...effect,time:4.1},result),'the shelf must not retain a duplicate at bind');
  const shelf=faceCenter(spells.timeline.bind,false);
  assert.ok(Math.abs(shelf-anchor.x)<.4,'the transformed body did not start at the chosen object');
  const center=faceCenter(4.64,false);
  assert.ok(center>shelf+1,'the transformed body did not move toward the camera');
  const joined=faceCenter(5.39,false);
  assert.ok(Math.abs(joined-actors[0].x)<.45,'the transformed body did not rejoin play');
  assert.ok(Math.abs(faceCenter(spells.timeline.bind,true)-actors[0].x)<.45,'a live transform must bind on the board');

  const upgradeAPI=window.HellDemoUpgrade3D;
  const upgrade=upgradeAPI.create(forms);
  assert.equal(upgradeAPI.advance(upgrade,.5).bound,false,'the stronger forms are not committed at the start');
  assert.equal(upgradeAPI.advance(upgrade,.5).bound,true,'the stronger forms are committed at the reveal');
  assert.deepEqual(Array.from(upgrade.next, f=>[f.id,f.name,f.level]),[['sword','검',1],['wand','지팡이',1]]);
  begin(outside);
  for(const actor of actors){
    upgradeAPI.drawHero(scene,upgrade,actor);
    verify('upgrade reveal',actor.player);
  }
  assert.equal(upgradeAPI.advance(upgrade,2).done,true,'the sequence ends so play can resume');
}
testFacesStayOnBody();

const cursorClears=testSeededCursors();
console.log(JSON.stringify({manualWins:wins,modes:[...modes].sort(),distinctCourses:courses.size,
  reactionSeconds:[.24,.64],minimumWarningSeconds:+minWarning.toFixed(2),winSeconds:[+minTime.toFixed(2),+maxTime.toFixed(2)],
  wrongRoleCrash:true,independentTimeout:true,physicalBoarding:true,physicalSpeed:true,
  laneHop:true,timedSpaceJump:true,meleeMiss:true,delayedWandImpact:true,separateSoundCues:true,cockpitCombat:true,
  cockpitDriving:true,exteriorBoost:true,cockpitBoostAndWarning:true,closeCrashes:true,torchBurst:true,objectRules:true,
  cursorClears,intercepts,missingDefenseHits:exposed.defensiveHits}));
