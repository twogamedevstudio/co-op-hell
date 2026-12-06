const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const keys=['p1','p2'], dt=1/60;

function steer(input,actor,[x,y],distance=0){
  const dx=x-actor.x,dy=y-actor.y,d=Math.hypot(dx,dy);
  if(d<=distance)return true;
  input.x=dx/d;input.y=dy/d;
  return false;
}

function prisonIntents(view,memory) {
  const {mode,state,ghosts,pads,near}=view, inputs={p1:{},p2:{}};
  const use=i=>{
    const request=view.tools[i].request;
    inputs[keys[i]].held=request==='hold';
    inputs[keys[i]].tap=request==='tap';
  };
  if(state.flash||state.lost)return inputs;
  if(mode===0){
    if(state.phase==='reveal'){
      memory.keeper=ghosts.find(g=>g.key)?.id;
      return inputs;
    }
    if(state.phase==='shuffle')return inputs;
    const claimed=ghosts.find(g=>g.claimed);
    const ghost=claimed??(state.phase==='choose'?ghosts.find(g=>memory.missFirst?g.id!==memory.keeper:g.id===memory.keeper):
      ghosts.find(g=>g.key));
    keys.forEach((key,i)=>{
      if(i&&memory.solo&&!claimed||!i&&claimed)return;
      const target=ghost?[ghost.x,ghost.y]:pads[i];
      if(steer(inputs[key],state.actors[i],target,18)){
        use(i);
        if(view.tools[i].family==='shield')inputs[key].held=true;
      }else if(state.ghostStop?.player===i)inputs[key].held=true;
    });
    return inputs;
  }
  if(mode===2){
    const {grips,core,socket,bolt}=view.soul, both=grips.every(Boolean);
    const crossing=bolt&&!bolt.deflected&&(bolt.warning||state.actors.some(a=>bolt.direction*(bolt.x-a.x)<=bolt.radius));
    const destination=crossing&&!memory.ignoreBolt?[socket[0],306]:socket;
    keys.forEach((key,i)=>{
      const input=inputs[key];
      if(grips[i]){
        use(i);
        if(both){
          const [dx,dy]=destination.map((v,axis)=>v-core[axis]);
          input.x=Math.abs(dx)>7?Math.sign(dx):0;
          input.y=Math.abs(dy)>7?Math.sign(dy):0;
        }
      }else if(!near[i])steer(input,state.actors[i],pads[i]);
      else use(i);
    });
    return inputs;
  }
  keys.forEach((key,i)=>{if(!near[i])steer(inputs[key],state.actors[i],pads[i]);});
  keys.forEach((_,i)=>{if(near[i])use(i);});
  return inputs;
}

function prisonInputs(view,memory) {
  const desired=prisonIntents(view,memory);
  memory.held??=[false,false];
  keys.forEach((key,i)=>{
    const input=desired[key], before=memory.held[i];
    input.held=!!(input.held||input.tap&&!before);
    input.action=input.held&&!before;
    memory.held[i]=input.held;
  });
  return desired;
}

module.exports={prisonIntents,prisonInputs};

if(require.main===module){
  const window={matchMedia:()=>({matches:false})},context=vm.createContext({window});
  for(const name of ['cues','demo-campaign','demo-form-tools','demo-b','demo-scenes','demo-mine-forge-3d','demo-prison-3d','demo-tool-effects-3d']){
    const file=path.join(__dirname,'hellsite','src',name+'.js');
    vm.runInContext(fs.readFileSync(file,'utf8'),context,{filename:file});
  }
  const create=(seed,party=[])=>window.HellDemoB.create(2,party,seed);
  const seeds=[1,91,9313,539159,20261204,118700525];
  const opening=(mode,party)=>seeds.map(seed=>create(seed,party)).find(game=>game.view().mode===mode);
  const orders=new Set(), successful=[0,0,0];
  let longest=0, revealed=0, missCaught=false;
  for(const [index,seed] of seeds.entries()){
    const game=create(seed),memory={solo:true,missFirst:index===0}, rounds=[];
    let missed=false, reshuffled=false, claimed=false;
    let result,frames=0,beforeReveal;
    for(;!result&&frames<Math.ceil(game.duration/dt)+1;frames++){
      const view=game.view(),done=game.progress(),{phase}=view.state;
      const positions=Array.from(view.state.actors,({x,y})=>({x,y}));
      if(view.mode===0&&phase==='reveal'){
        assert.equal(view.ghosts.length,5,'the search must show five ghosts');
        assert.equal(view.ghosts.filter(g=>g.key).length,1,'only one ghost can show a key');
        const spots=Array.from(view.ghosts,g=>[g.x,g.y]);
        if(beforeReveal)assert.deepEqual(spots,beforeReveal,'ghosts moved during the peek');
        else {beforeReveal=spots;revealed++;}
      }else beforeReveal=null;
      if(view.mode===0&&phase==='choose'&&!view.state.flash){
        const captured=view.ghosts.find(g=>g.claimed);
        if(captured){
          assert.equal(done,rounds.length/3,'a lone capture must still wait for the other player');
          claimed=true;
        }else assert(!view.ghosts.some(g=>g.key),'the key was exposed before either player committed');
      }
      if(missed&&view.mode===0&&phase==='shuffle')reshuffled=true;
      result=game.tick(dt,prisonInputs(view,memory));
      game.view().state.actors.forEach(({x,y},i)=>{
        const before=positions[i];
        assert(Math.hypot(x-before.x,y-before.y)<=224*dt+1e-6,'a round switch moved a player more than one walking step');
      });
      if(memory.missFirst&&view.mode===0&&phase==='choose'&&game.view().state.phase==='reveal'){
        assert.equal(game.progress(),done,'hitting the wrong ghost must not award a key');
        memory.missFirst=false;
        missed=true;
      }
      if(game.progress()>done){
        if(view.mode===0&&index===0){
          assert(missed&&reshuffled,'the first ghost win must come after a wrong guess and a new shuffle');
          missCaught=true;
        }
        rounds.push(view.mission.rule);
        successful[view.mode]++;
        assert.equal(game.progress(),rounds.length/3,'a win must fill exactly one keyhole');
      }
    }
    assert.equal(result,'win',`Prison seed ${seed} did not finish`);
    assert(claimed,'the tracking fixture must require both a capture and a scout release');
    assert.equal(new Set(rounds).size,3,'the gate must play each game exactly once');
    orders.add(rounds.join('/'));
    longest=Math.max(longest,frames*dt);
  }
  assert(orders.size>1,'the gate must shuffle the three rounds');
  assert(missCaught,'the tracked ghost must still be catchable after a miss');
  function until(game,test,input,maxFrames=360){
    for(let frames=0;frames<maxFrames;frames++){
      const view=game.view();
      if(test(view))return view;
      game.tick(dt,input(view));
    }
    assert.fail('Prison rig did not reach its expected cue');
  }
  const gap=view=>Math.hypot(view.pads[0][0]-view.state.actors[0].x,view.pads[0][1]-view.state.actors[0].y);
  function approach(view, away=false){
    const input={};
    steer(input,view.state.actors[0],view.pads[0]);
    if(away){input.x*=-1;input.y*=-1;}
    return {p1:input};
  }
  const shield=opening(0,[{id:'shield'}]);
  until(shield,view=>gap(view)<45,approach);
  shield.tick(dt,{p1:{action:true,held:true}});
  const pinned=shield.view().ghosts;
  for(let frame=0;frame<6;frame++)shield.tick(dt,{p1:{held:true}});
  assert.equal(shield.view().state.phase,'roam','the shield should stop one ghost before the shared reveal');
  const still=shield.view().ghosts.filter(g=>pinned.some(before=>g.id===before.id&&g.x===before.x&&g.y===before.y));
  assert.equal(still.length,1,'the other ghosts should keep moving during the shield stop');
  until(shield,view=>view.state.phase==='reveal',()=>({p1:{held:true}}));

  const brace=opening(0,[{id:'anvil'},{id:'wand'}]);
  until(brace,v=>v.near.every(Boolean),v=>Object.fromEntries(keys.map((k,i)=>{
    const input={};steer(input,v.state.actors[i],v.pads[i],35);return [k,input];
  })));
  brace.tick(dt,{p1:{action:true,held:true}});
  assert.equal(brace.view().ghosts.filter(g=>g.stasis>0).length,1);
  assert.equal(brace.view().tools[1].request,'tap','shield must not consume the other player’s turn');
  brace.tick(dt,{p1:{held:true},p2:{action:true,held:true}});
  assert.equal(brace.view().state.phase,'roam');
  assert(brace.view().ghosts.some(g=>g.rattle&&!g.shrouded),'the scout can mark an unknown warden while the shield pins its target');

  const light=opening(0,['sword','torch']);
  light.tick(dt,{p2:{action:true,held:true}});
  const glint=light.view().revealGlint;
  assert(glint.pulse>0&&light.view().ghosts[glint.ghostIndex].key,'both players must see the torch flash');
  light.tick(dt);light.tick(dt,{p2:{action:true,held:true}});
  assert(light.view().revealGlint.pulse<glint.pulse,'a second flash must wait for the torch cooldown');
  const reel=opening(0,[{id:'tongs'}]);
  until(reel,v=>gap(v)>55&&gap(v)<106,v=>approach(v,gap(v)<=55));
  reel.tick(dt,{p1:{action:true,held:true}});reel.tick(dt);
  const snag=reel.view().ghosts.find(g=>g.reeledBy===0);
  const reelDistance=g=>Math.hypot(g.x-reel.view().state.actors[0].x,g.y-reel.view().state.actors[0].y);
  assert(snag,'released tongs must snag a distant ghost');
  reel.tick(dt);
  assert(reelDistance(reel.view().ghosts[snag.id])<reelDistance(snag),'snagged ghost must move toward its player');

  const wave=opening(0,[{id:'pickaxe'}]);
  until(wave,v=>v.tools[0].request==='letGo'&&v.ghosts.filter(g=>Math.hypot(g.x-v.state.actors[0].x,g.y-v.state.actors[0].y)<153).length>=2,v=>{
    const a=v.state.actors[0],pair=v.ghosts.flatMap((g,i)=>v.ghosts.slice(i+1).map(h=>[g,h]))
      .sort(([g,h],[j,k])=>Math.hypot(g.x-h.x,g.y-h.y)-Math.hypot(j.x-k.x,j.y-k.y))[0];
    const p1={held:true};steer(p1,a,[(pair[0].x+pair[1].x)/2,(pair[0].y+pair[1].y)/2]);return {p1};
  });
  wave.tick(dt);
  const stopped=wave.view().ghosts.filter(g=>g.stasis>0);
  assert(stopped.length>=2&&stopped.length<5,'shockwave must be radial, not a global stop');
  wave.tick(dt);
  for(const g of stopped)assert.deepEqual([wave.view().ghosts[g.id].x,wave.view().ghosts[g.id].y],[g.x,g.y]);

  function hunt(party){
    const game=opening(0,party),mem={solo:true};
    const shown=until(game,v=>v.state.phase==='reveal',v=>prisonInputs(v,mem));
    const keeper=shown.ghosts.find(g=>g.key).id;
    until(game,v=>v.state.phase==='choose',()=>({}));
    const gap=(v,i)=>Math.hypot(v.ghosts[keeper].x-v.state.actors[i].x,v.ghosts[keeper].y-v.state.actors[i].y);
    const approach=(v,i,away=false,held=false)=>{
      const k=v.ghosts[keeper],p={held};
      steer(p,v.state.actors[i],away?[k.x<480?807:153,306]:[k.x,k.y]);
      return {[keys[i]]:p};
    };
    return {game,keeper,gap,approach};
  }
  const lantern=hunt(['sword','lantern']);
  until(lantern.game,v=>lantern.gap(v,1)>175,v=>lantern.approach(v,1,true));
  lantern.game.tick(dt,{p2:{held:true}});
  assert(lantern.game.view().lanternCone.active&&!lantern.game.view().ghosts[lantern.keeper].key);
  // Regression test: pressing Enter to shine the lantern near a non-key guard must NOT accidentally catch it
  const wrongGuard=lantern.game.view().ghosts.find(g=>g.id!==lantern.keeper);
  until(lantern.game,v=>Math.hypot(v.ghosts[wrongGuard.id].x-v.state.actors[1].x,v.ghosts[wrongGuard.id].y-v.state.actors[1].y)<55,v=>{
    const p2={};steer(p2,v.state.actors[1],[v.ghosts[wrongGuard.id].x,v.ghosts[wrongGuard.id].y]);return {p2};
  });
  lantern.game.tick(dt,{p2:{action:true,held:true}});
  assert.equal(lantern.game.view().state.phase,'choose','shining lantern near a non-key guard must not trigger a wrong catch');
  const lit=until(lantern.game,v=>lantern.gap(v,1)<155,v=>lantern.approach(v,1,false,true));
  assert(lit.ghosts[lantern.keeper].key,'walking with Enter held must illuminate the keeper inside the beam');
  assert.deepEqual([lit.lanternCone.x,lit.lanternCone.y,lit.lanternCone.radius],[lit.state.actors[1].x,lit.state.actors[1].y,165]);
  lantern.game.tick(dt);
  assert(!lantern.game.view().lanternCone.active&&!lantern.game.view().ghosts[lantern.keeper].key,'letting go must extinguish the beam immediately');

  const heavy=hunt(['hammer','wand']);
  // Regression test: hammering near a non-key guard in choose must rattle the keeper without wrongly catching the decoy
  const decoy=heavy.game.view().ghosts.find(g=>g.id!==heavy.keeper);
  until(heavy.game,v=>Math.hypot(v.ghosts[decoy.id].x-v.state.actors[0].x,v.ghosts[decoy.id].y-v.state.actors[0].y)<45,v=>{
    const p1={};steer(p1,v.state.actors[0],[v.ghosts[decoy.id].x,v.ghosts[decoy.id].y]);return {p1};
  });
  heavy.game.tick(dt,{p1:{action:true,held:true}});
  assert.equal(heavy.game.view().state.phase,'choose','hammer shockwave near a decoy must not accidentally catch it');
  until(heavy.game,v=>heavy.gap(v,0)<=202,v=>heavy.approach(v,0));
  heavy.game.tick(dt,{p1:{action:true,held:true}});
  assert.deepEqual(Array.from(heavy.game.view().ghosts.filter(g=>g.rattle>0),g=>g.id),[heavy.keeper]);
  assert(heavy.game.view().sfxEvents.some(e=>e.sound==='formHammer'));

  const sense=hunt(['sword','key']);
  until(sense.game,v=>sense.gap(v,1)>175,v=>sense.approach(v,1,true));
  assert(!sense.game.view().keySense.active);
  const sensed=until(sense.game,v=>sense.gap(v,1)<150,v=>sense.approach(v,1));
  const closer=until(sense.game,v=>sense.gap(v,1)<65,v=>sense.approach(v,1));
  assert(sensed.keySense.active&&closer.keySense.strength>sensed.keySense.strength&&!closer.ghosts[sense.keeper].key,
    'the key must give a stronger passive clue, not expose the answer');

  const prism=hunt(['sword','crystal']);
  const ranked=v=>v.ghosts.map(g=>({g,d:Math.hypot(g.x-v.state.actors[1].x,g.y-v.state.actors[1].y)})).sort((a,b)=>a.d-b.d);
  until(prism.game,v=>{
    const [a,b,c]=ranked(v);return v.tools[1].request==='letGo'&&b.g.id===prism.keeper&&b.d-a.d>7&&c.d-b.d>7;
  },v=>{
    const k=v.ghosts[prism.keeper],dist=g=>Math.hypot(k.x-g.x,k.y-g.y);
    const g=v.ghosts.filter(g=>g.id!==k.id).sort((a,b)=>dist(a)-dist(b))[0],p2={held:true};
    steer(p2,v.state.actors[1],[k.x*.30+g.x*.70,k.y*.30+g.y*.70]);return {p2};
  });
  prism.game.tick(dt);
  const bounced=prism.game.view(),[from,g1,g2,pulse]=bounced.crystalArc;
  assert.deepEqual(Array.from(from),[bounced.state.actors[1].x,bounced.state.actors[1].y]);
  assert.deepEqual([Array.from(g1),Array.from(g2)],Array.from(ranked(bounced).slice(0,2),({g})=>[g.x,g.y]));
  assert(pulse>0&&bounced.ghosts.filter(g=>g.resonance>0).length===2&&bounced.ghosts[prism.keeper].key&&prism.game.progress()===0,
    'the second ghost in a discharge must reveal its key for the tagger, not score for the scout');
  assert(bounced.sfxEvents.some(e=>e.sound==='prismBounce'));
  function drawCrystalBounce(game){
    const noop=()=>{},paths=[];
    const ink={box:noop,ring:noop,ball:noop,tube:noop,mesh:noop,group:(_,draw)=>draw(),line:points=>paths.push(points)};
    const scene={ink,begin:noop,end:noop,model:noop,hero:noop,ring:noop,project:()=>({x:0,y:0})};
    window.Hell3D={stage:()=>({scene}),present:noop,playfieldBounds:()=>({left:0,top:0,right:960,bottom:540})};
    try{
      game.draw({save:noop,restore:noop,beginPath:noop,roundRect:noop,moveTo:noop,lineTo:noop,closePath:noop,
        fill:noop,stroke:noop,fillRect:noop,fillText:noop,measureText:()=>({width:0})});
    }finally{delete window.Hell3D;}
    assert(paths.length&&paths.every(vertices=>vertices.every(point=>point.every(Number.isFinite))),
      'a crystal bounce must draw finite segments, never interpret its pulse as a fourth location');
  }
  drawCrystalBounce(prism.game);

  for(const party of [['sword','wand'],['pickaxe','crystal'],['rope','torch'],['shield','lantern'],['barrel','bucket'],['hammer','key']]){
    const game=opening(0,party),memory={};
    const drive=v=>{
      const marker=v.ghosts[prism.keeper],inputs={p1:{},p2:{}};
      keys.forEach((key,i)=>{
        const p=inputs[key];
        const close=steer(p,v.state.actors[i],[marker.x,marker.y],12);
        const request=v.tools[i].request;
        if(i||marker.key){
          p.held=v.tools[i].input==='charge'?(!close||request==='hold'):close&&request==='hold';
          p.tap=close&&request==='tap';
        }
        if(v.state.ghostStop?.player===i)p.held=true;
        p.held=!!(p.held||p.tap&&!memory[key]);
        p.action=p.held&&!memory[key];memory[key]=p.held;
      });
      assert.equal(v.state.phase,'roam',party+' should not need the fallback shuffle');
      return inputs;
    };
    const caught=until(game,v=>v.state.complete===1,drive,600);
    assert.equal(caught.state.carrier,0);
    assert(caught.sfxEvents.some(e=>e.sound==='coopCombo'),party+' did not earn a joint discovery');
  }

  let sawWetTrail=false;
  function shuffleTime(seed,form){
    const game=create(seed,[{id:'sword'},{id:form}]);
    const v=until(game,v=>v.near.every(Boolean),v=>{
      return Object.fromEntries(keys.map((key,i)=>{const p={};if(!v.near[i])steer(p,v.state.actors[i],v.pads[i]);return [key,p];}));
    });
    const start=v.state.elapsed;
    game.tick(dt,{p1:{action:true,held:true},p2:{action:true,held:true}});
    const spots=game.view().ghosts.map(g=>[g.x,g.y]);
    if(form==='bucket')assert(game.view().ghosts.some(g=>g.wet>0));
    return until(game,v=>v.state.phase==='choose',v=>{
      for(const g of v.ghosts)if(g.wetTrail.length>1){
        assert.deepEqual([...g.wetTrail[0]],spots[g.id],'wet tracks must start at the actual splash');
        assert(g.wetTrail.some(([x,y])=>x!==spots[g.id][0]||y!==spots[g.id][1]),'tracks must follow the moving ghost');
        sawWetTrail||=v.state.notice>0&&v.state.message.includes('물자국');
      }
      return {};
    }).state.elapsed-start;
  }
  const samples=Array.from({length:28},(_,i)=>Math.imul(i+1,0x9e3779b1)>>>0);
  const ghostSeeds=samples.filter(seed=>create(seed).view().mode===0);
  assert(ghostSeeds.some(seed=>shuffleTime(seed,'bucket')>shuffleTime(seed,'wand')+.08),
    'splashing a swapping ghost must slow the actual shuffle, not just tint its trail');
  assert(sawWetTrail,'the pair must be shown which way the wet ghost crossed the board');

  const barrel=opening(0,[{id:'barrel'}]);
  until(barrel,view=>gap(view)>=38&&gap(view)<=65,view=>approach(view,gap(view)<38));
  barrel.tick(dt,{p1:{action:true,held:true}});
  assert.equal(barrel.view().state.phase,'roam','a distant roll cannot tag a ghost before contact');
  const rolling=barrel.view().state.actors[0], start=[rolling.x,rolling.y];
  barrel.tick(dt);
  assert(Math.hypot(rolling.x-start[0],rolling.y-start[1])>0,'the tap should keep rolling without a direction key');
  until(barrel,view=>view.state.phase==='reveal',()=>({}));

  const customVault=opening(1,[{id:'pickaxe'},{id:'torch'}]);
  assert.match(customVault.view().mission.tip,/톱니/);
  assert.match(customVault.view().mission.tip,/불꽃/);
  assert.match(customVault.wand,/ENTER 꾹/,'the torch intro must teach sustained light');

  const rendezvous=opening(1), dialMemory={};
  const onlyDial=view=>{
    const inputs=prisonInputs(view,dialMemory);
    return {p1:inputs.p1};
  };
  until(rendezvous,v=>v.vault,onlyDial);
  for(let frame=0;frame<90;frame++)rendezvous.tick(dt);
  assert(rendezvous.view().vault,'the aligned lock must wait for the pin player instead of jamming');
  const readyTogether=until(rendezvous,v=>v.vault?.ready,v=>{
    const p2={};steer(p2,v.state.actors[1],v.pads[1],19);return {p2};
  });
  assert.equal(readyTogether.state.pins,0,'arrival only starts the timing cue');
  rendezvous.tick(dt,{p2:{action:true,held:true}});
  assert.equal(rendezvous.view().state.pins,1,'the pin player must get a full shot after arriving');

  const vault=opening(1), vaultMemory={};
  until(vault,view=>view.vault&&view.near[1],view=>prisonInputs(view,vaultMemory));
  vault.tick(dt,{p2:{action:true}});
  assert(vault.view().state.notice>0&&!vault.view().prompts[1]?.ready,'an early pin must jam the vault and show miss feedback');
  assert.equal(vault.view().state.pins,0,'an early pin must not count');
  until(vault,view=>view.prompts[1]?.ready,view=>prisonInputs(view,vaultMemory));
  vault.tick(dt,{p2:{action:true}});
  assert.equal(vault.view().state.pins,1,'a pin on the mint timing cue must count');

  const atPin=(game,mem={})=>until(game,v=>v.vault&&v.near[1],v=>prisonInputs(v,mem));
  const width=v=>v.vault.band[1]-v.vault.band[0];
  const baseBand=width(atPin(opening(1)));
  const basicPin=opening(1),base=atPin(basicPin);
  const pinStarted=base.state.elapsed;
  assert(until(basicPin,v=>v.vault.ready,()=>({})).state.elapsed-pinStarted<.5,'the mint pin cue should open within half a second of alignment');
  assert(Math.abs(width(atPin(opening(1,[{id:'anvil'}])))-1.20*baseBand)<1e-8,'wedge must widen the usable pin band by 20%');
  const angles=(a,b)=>Math.atan2(Math.sin(b-a),Math.cos(b-a));
  const vaultSeeds=samples.filter(seed=>create(seed).view().mode===1);
  const tooth=Math.PI/6;
  for(const clean of [true,false]){
    const seed=vaultSeeds.find(s=>{
      const goal=create(s).view().state.notch;
      const gap=Math.abs(goal-Math.round(goal/tooth)*tooth);
      return clean?gap<=.14:gap>.17;
    });
    assert.notEqual(seed,undefined,'the fixture needs both a near-tooth and a between-teeth notch');
    const game=create(seed,[{id:'pickaxe'}]),mem={};
    until(game,v=>v.near[0],v=>{const p1={};steer(p1,v.state.actors[0],v.pads[0]);return {p1};});
    const initial=game.view().state.dial;
    game.tick(.25,{p1:{action:true,held:true}});
    assert.equal(game.view().state.dial,initial,'the ratchet must wait for release');
    game.tick(dt);
    assert(Math.abs(angles(initial,game.view().state.dial)-tooth)<1e-8,'one charged ratchet step must advance 30°');
    if(clean)assert(width(atPin(game,mem))>baseBand,'a clean ratchet lock must help the pin player');
    else{
      const at=until(game,v=>v.state.phase==='bounce',v=>prisonInputs(v,mem)).state.dial;
      const settled=until(game,v=>v.vault,v=>prisonInputs(v,mem));
      assert(Math.abs(angles(at,settled.state.dial)+tooth)<1e-8,'overshoot must actually recoil one notch');
      assert.equal(width(settled),baseBand);
    }
  }
  for(const [id,angle] of [['chain',Math.PI/8],['cart',Math.PI/6]]){
    const game=opening(1,[{id}]);
    until(game,v=>v.near[0],v=>{const p1={};steer(p1,v.state.actors[0],v.pads[0]);return {p1};});
    game.tick(dt,{p1:{action:true,held:true}});
    const afterTap=game.view().state.dial;
    if(id==='chain')assert(Math.abs(afterTap-angle)<1e-8,'one pull must reel 22.5°');
    else{
      game.tick(dt);
      assert(afterTap>0&&afterTap<angle&&game.view().state.dial>afterTap,'cart impulse must coast after release');
    }
    const v=atPin(game);
    if(id==='chain'){
      const start=v.vault.progress;
      game.tick(.10);
      assert(game.view().vault.taut&&(game.view().vault.progress-start)*v.vault.pinSweep<.10,
        'a locked reel must slow the pin needle without switching from a tap to a hold');
    }
  }
  const hydro=opening(1,[{id:'sword'},{id:'bucket'}]);
  assert(atPin(hydro).vault.cushion);
  hydro.tick(dt,{p2:{action:true,held:true}});
  assert(hydro.view().vault&&!hydro.view().vault.cushion&&hydro.view().state.pins===0,'one splash cushion must prevent the early jam, not award a pin');
  hydro.tick(dt);hydro.tick(dt,{p2:{action:true,held:true}});
  assert.equal(hydro.view().state.phase,'jam','the same cushion must not protect a second miss');
  const direct=opening(1,['sword','bucket']);
  atPin(direct);
  until(direct,v=>v.vault.ready,()=>({}));
  direct.tick(dt,{p2:{action:true,held:true}});
  assert.equal(direct.view().state.pins,1,'the very first splash on mint must seat the pin');
  const hotPin=opening(1,['sword','torch']),hot=atPin(hotPin);
  assert(width(hot)>baseBand);
  const grace=(hot.vault.band[0]+base.vault.band[0])*.5*hot.vault.pinSweep;
  hotPin.tick(grace-hot.state.age,{p2:{held:true}});
  assert.equal(hotPin.view().state.pins,1,'sustained flame must lock just outside the normal band without releasing');

  const hammerDial=opening(1,['hammer','wand']);
  until(hammerDial,v=>v.near[0],approach);
  const dialStart=hammerDial.view().state.dial;
  hammerDial.tick(dt,{p1:{action:true,held:true}});
  assert(Math.abs(angles(dialStart,hammerDial.view().state.dial)-Math.PI/3)<1e-8);
  assert(Math.abs(width(atPin(hammerDial))/baseBand-1.30)<1e-8,'a clean heavy step must widen the mint band by 30%');
  const beamPin=opening(1,['sword','lantern']),bright=atPin(beamPin);
  assert(bright.vault.illuminated&&Math.abs(width(bright)/baseBand-1.20)<1e-8);
  const edgeTime=(bright.vault.band[0]+base.vault.band[0])*.5*bright.vault.pinSweep;
  beamPin.tick(edgeTime-bright.state.age,{p2:{held:true}});
  assert.equal(beamPin.view().state.pins,1,'continuous light must lock at the illuminated edge before the narrow band opens');

  const sweep=game=>{
    const start=atPin(game).vault.progress;game.tick(.1);return game.view().vault.progress-start;
  };
  assert(Math.abs(sweep(opening(1,['sword','key']))/sweep(opening(1))-.65)<1e-8,'a key must slow needle travel by 35%');
  const resonant=opening(1,['sword','crystal']),rm={};
  until(resonant,v=>v.vault?.ready&&v.near[1],v=>{
    const inputs=prisonInputs(v,rm);inputs.p2.held=inputs.p2.action=false;return inputs;
  });
  resonant.tick(.17,{p2:{held:true}});resonant.tick(dt);
  assert.equal(resonant.view().state.pins,0,'a short crystal charge in band cannot lock even one pin');
  until(resonant,v=>v.state.pins>0,v=>prisonInputs(v,rm));
  assert.equal(resonant.view().state.pins,2);assert.equal(resonant.progress(),1/3,'one charged release must seat both pins');

  const approachSoul=(game,extra={})=>until(game,view=>view.near.every(Boolean),view=>{
    const input={p1:{},p2:{}};
    keys.forEach((key,i)=>{
      if(!view.near[i])steer(input[key],view.state.actors[i],view.pads[i]);
      else if(extra[key]?.held)input[key].x=i?-1:1;
      Object.assign(input[key],extra[key]);
    });
    return input;
  });
  const hold={held:true}, press={...hold,action:true}, linked={p1:{},p2:{}};
  for(const [i,key] of keys.entries()){
      const game=opening(2);
      approachSoul(game,{[key]:hold});
      const walking={...hold,x:i?-1:1};
      for(let frame=0;frame<6;frame++)game.tick(dt,{[key]:walking});
      assert(!game.view().soul.grips[i],'walking with a held action must not grab the coffer');
      assert(game.view().near[i],'the stale-input check must end within grip range');
      game.tick(dt,{[key]:press});
      assert(game.view().soul.grips[i],'a fresh tap at the ring must latch without needing continuous hold');
      const cue=game.view().prompts[i];
      assert.match(cue.label,/결속 완료 · 짝 기다리기/);
      game.tick(dt);
      assert(game.view().soul.grips[i],'releasing the button must keep the ergonomic shackle grip');
  }
  const heldShield=opening(2,['shield','wand']);
  until(heldShield,v=>v.soul.grips[0],v=>{
    const inputs=approach(v);inputs.p1.held=true;return inputs;
  });
  heldShield.tick(dt);
  assert(heldShield.view().soul.grips[0],'a continuous guard must catch the ring on arrival without a new edge');
  const aegis=opening(2);
  const soulStart=approachSoul(aegis).soul;
  const core=[...soulStart.core], direction=Math.sign(soulStart.socket[0]-core[0]);
  const pull={x:direction}, against={x:-direction};
  aegis.tick(dt,{p1:{...pull,action:true,held:true}});
  assert(aegis.view().soul.grips[0],'a fresh press at the ring may grab even with direction held');
  for(let frame=0;frame<30;frame++)aegis.tick(dt,{p1:pull});
  assert.deepEqual([...aegis.view().soul.core],core,'a single grip cannot pull the coffer');
  aegis.tick(dt,{p1:pull,p2:{...against,action:true,held:true}});
  for(const key of keys){
    for(let frame=0;frame<30;frame++){
      aegis.tick(dt,{[key]:pull});
      const {soul}=aegis.view();
      assert(!soul.stun,'the solo steering fixture must not be stalled by the beam');
      assert(soul.grips.every(Boolean),'an idle partner must keep their grip without holding the latch button');
      assert.deepEqual([...soul.core],core,`${key} steering alone must stall the coffer even with both grips latched`);
    }
    assert.equal(aegis.progress(),0,`${key} steering alone must not earn a key`);
  }
  for(let frame=0;frame<30;frame++)aegis.tick(dt,{p1:pull,p2:against});
  assert(aegis.view().soul.grips.every(Boolean));
  assert.deepEqual([...aegis.view().soul.core],core,'opposite pulls cannot move the coffer');
  aegis.tick(dt,{p1:{...pull,y:1},p2:pull});
  const partialStep=Math.abs(aegis.view().soul.core[0]-core[0]);
  const partialX=aegis.view().soul.core[0];
  aegis.tick(dt,{p1:pull,p2:pull});
  const moved=[...aegis.view().soul.core];
  assert(Math.sign(moved[0]-core[0])===direction,'matching pulls must move the coffer toward the pedestal');
  assert(partialStep>0&&Math.abs(Math.abs(moved[0]-partialX)/partialStep-1.4)<1e-8,
    'identical steering must move the coffer 1.4 times as fast as one shared axis');
  const gripMemory={};
  const first=until(aegis,view=>view.soul.slot===1,view=>prisonInputs(view,gripMemory));
  assert.equal(aegis.progress(),0,'unlocking the first pedestal must not fill a keyhole');
  assert(Math.hypot(first.soul.core[0]-soulStart.socket[0],first.soul.core[1]-soulStart.socket[1])<20,
    'the coffer must actually reach the pedestal to unlock it');
  until(aegis,view=>view.soul.slot===2,view=>prisonInputs(view,gripMemory));
  assert.equal(aegis.progress(),1/3,'unlocking both pedestals must award exactly one key');

  const danger=opening(2);
  approachSoul(danger);
  danger.tick(dt,{p1:press,p2:press});
  const warning=danger.view().soul.bolt;
  assert(warning?.warning>0&&!danger.view().soul.stun,'the searchlight beam must warn before it can stun');
  const towardLane={y:Math.sign(warning.y-danger.view().soul.core[1])};
  until(danger,view=>Math.abs(view.soul.core[1]-warning.y)<4,()=>({p1:towardLane,p2:towardLane}));
  const hit=until(danger,view=>view.soul.stun>0,()=>linked);
  const frozen=[...hit.soul.core];
  assert(hit.soul.grips.every(Boolean)&&danger.progress()===0,'the beam must preserve both grips without giving a key');
  danger.tick(dt,{p1:pull,p2:pull});
  assert.deepEqual([...danger.view().soul.core],frozen,'a hit must interrupt shared movement');
  until(danger,view=>!view.soul.stun,()=>linked);
  danger.tick(dt,{p1:pull,p2:pull});
  assert.notDeepEqual([...danger.view().soul.core],frozen,'pulling must resume without having to re-grab');

  function lariat(party){
    const game=opening(2,party.map(id=>({id}))),mem={};
    until(game,v=>v.soul.grips.every(Boolean),v=>prisonInputs(v,mem));
    return game;
  }
  function boltStep(game){
    until(game,v=>v.soul.bolt?.warning===0,()=>linked);
    const start=game.view().soul.bolt.x;
    game.tick(dt,linked);
    return Math.abs(game.view().soul.bolt.x-start);
  }
  const native=lariat(['sword','wand']);
  const advanceCore=(game,x,y)=>{
    const start=[...game.view().soul.core],input={x,y};
    game.tick(dt,{p1:input,p2:input});
    return Math.hypot(...game.view().soul.core.map((n,i)=>n-start[i]));
  };
  const swordEvade=lariat(['sword','wand']);
  const evadeStartY=swordEvade.view().soul.core[1];
  swordEvade.tick(dt,{p1:press});
  for(let f=0;f<9;f++)swordEvade.tick(dt);
  assert(Math.abs(swordEvade.view().soul.core[1]-evadeStartY)>20,'sword evade tap must smoothly slide the coffer out of danger');
  const wandSlow=lariat(['sword','wand']);
  until(wandSlow,v=>v.soul.bolt?.warning===0,()=>linked);
  const normalStep=boltStep(lariat(['sword','wand']));
  wandSlow.tick(dt,{p2:press});
  const slowedStart=wandSlow.view().soul.bolt.x;
  wandSlow.tick(dt,linked);
  assert(Math.abs(wandSlow.view().soul.bolt.x-slowedStart)<normalStep*.70,'wand slow pulse must slow the approaching searchlight beam');

  const torchSoul=lariat(['sword','torch']);
  assert(torchSoul.view().soulEffects.earlyWarn);
  assert(Math.abs(torchSoul.view().soul.bolt.warning-native.view().soul.bolt.warning-.38)<1e-8,
    'torch must extend the shared warning by 0.38 seconds');
  const lanternSoul=lariat(['sword','lantern']);
  assert(Math.abs(lanternSoul.view().soul.bolt.warning-native.view().soul.bolt.warning-.55)<1e-8,
    'the lantern must warn both players an extra 0.55 seconds before beam travel');
  const water=lariat(['sword','bucket']);
  assert(water.view().soulEffects.boltSlow);
  assert(Math.abs(boltStep(water)/normalStep-.75)<1e-8,'latched water weight must slow actual beam travel by 25%');
  const chain=opening(2,[{id:'chain'}]),short=opening(2);
  until(chain,v=>v.near[0],v=>{
    const input=approach(v);short.tick(dt,input);return input;
  });
  assert(!short.view().near[0],'chain should reach a ring that a sword cannot reach');
  chain.tick(dt,{p1:press});
  assert(chain.view().soul.grips[0],'one chain tap must latch from that extended reach');
  const coreStep=advanceCore(native,1,0),ropeStep=advanceCore(lariat(['rope','wand']),1,0);
  assert(Math.abs(ropeStep/coreStep-1.14)<1e-8,'a linked rope must speed the synchronized haul by 14%');
  const cartSoul=lariat(['cart','wand']);
  for(let n=0;n<9;n++)advanceCore(cartSoul,1,0);
  assert(advanceCore(cartSoul,1,0)>coreStep,'rolling in a straight line should build momentum');
  assert(Math.abs(advanceCore(cartSoul,0,1)-coreStep)<1e-8,'turning a mounted cart must shed straight-line speed');
  for(const id of ['pickaxe','hammer','anvil']){
    const game=lariat([id,'wand']);
    const y=Math.sign(game.view().soul.bolt.y-game.view().soul.core[1]);
    until(game,v=>Math.abs(v.soul.core[1]-v.soul.bolt.y)<4,()=>({p1:{y},p2:{y}}));
    const collision=until(game,v=>v.soul.stun||v.shieldGuard.pulse,()=>linked);
    if(id==='pickaxe')assert.equal(collision.soul.stun,1.2,'anchor must reduce actual beam stun to 1.2s');
    else if(id==='hammer'){
      const start=collision.state.elapsed;
      assert(until(game,v=>!v.soul.stun,()=>linked).state.elapsed-start<hit.soul.stun,'a latched hammer must recover sooner than a plain hit');
    }
    else{
      assert.equal(collision.soul.stun,0);
      assert.deepEqual([collision.shieldGuard.player,collision.shieldGuard.ready],[0,false]);
      assert(collision.soulEffects.guardPulse>0&&collision.sfxEvents.some(e=>e.sound==='shieldBlock'));
      assert(advanceCore(game,1,0)>0,'blocking must protect both players and let them keep pulling');
      until(game,v=>v.shieldGuard.ready,()=>linked);
    }
  }

  const rebound=lariat(['hammer','wand']);
  const incoming=until(rebound,v=>v.soul.bolt?.warning===0&&Math.abs(v.soul.bolt.x-480)<210,()=>linked).soul.bolt;
  rebound.tick(dt,{p1:press});
  const reversed=rebound.view().soul.bolt;
  assert(reversed&&reversed.direction===-incoming.direction&&(reversed.x-incoming.x)*incoming.direction<0,
    'the hammer tap must actually send the approaching beam back');
  until(rebound,v=>!v.soul.bolt,()=>linked);assert.equal(rebound.view().soul.stun,0);

  const dash=lariat(['sword','crystal']);
  const socketDistance=()=>{const {socket,core}=dash.view().soul;return Math.hypot(socket[0]-core[0],socket[1]-core[1]);};
  const dashStart=socketDistance();
  dash.tick(.25,{p2:press});
  assert.equal(socketDistance(),dashStart,'crystal cannot dash before release');
  dash.tick(dt);
  assert(Math.abs(socketDistance()-dashStart+32)<1e-8);
  dash.tick(.25,{p2:press});dash.tick(dt);
  assert(Math.abs(socketDistance()-dashStart+32)<1e-8,'a second burst before 2.4 seconds must not move the coffer');
  dash.tick(2.2,{p2:press});dash.tick(dt);
  assert(Math.abs(socketDistance()-dashStart+64)<1e-8);

  for(const [id,time] of [['wand',.24],['key',.04]]){
    const game=lariat(['rope',id]),mem={};
    until(game,v=>!v.soul.seating&&Math.hypot(v.soul.core[0]-v.soul.socket[0],v.soul.core[1]-v.soul.socket[1])<=16,v=>prisonInputs(v,mem));
    game.tick(time-.001,linked);assert.equal(game.view().soul.slot,0);
    game.tick(.0011,linked);assert.equal(game.view().soul.slot,1,id+' must finish its own seating interval');
  }

  function soulRoute(seed,ignoreBolt){
    const game=create(seed), memory={ignoreBolt};
    const input=view=>{
      const controls=prisonInputs(view,memory);
      if(view.soul?.grips.every(Boolean))for(const player of Object.values(controls))player.action=player.held=false;
      return controls;
    };
    const frames=Math.ceil(game.duration/dt);
    const start=until(game,view=>view.soul,input,frames).state.elapsed;
    let hit=false, pulledDuringBolt=false;
    const end=until(game,view=>view.soul.slot===2,view=>{
      hit||=view.soul.stun>0;
      pulledDuringBolt||=view.soul.bolt?.warning===0&&view.soul.moving;
      return input(view);
    },frames);
    return {seconds:end.state.elapsed-start,hit,pulledDuringBolt};
  }

  const routes=seeds.map(seed=>{
    const dodge=soulRoute(seed,false), ignore=soulRoute(seed,true);
    assert(!dodge.hit&&dodge.pulledDuringBolt,'the pair must be able to pull along the safe lane while a bolt flies');
    assert(ignore.hit,`the direct route in seed ${seed} must actually take a hit`);
    assert(dodge.seconds<ignore.seconds,
      `seed ${seed}: detouring (${dodge.seconds.toFixed(2)}s) must beat ignoring the bolt (${ignore.seconds.toFixed(2)}s)`);
    return {dodge:+dodge.seconds.toFixed(2),ignore:+ignore.seconds.toFixed(2)};
  });

  const idle=create(91);
  for(let elapsed=0;elapsed<59;elapsed++)assert.equal(idle.tick(1,{}),undefined);
  assert.equal(idle.tick(1,{}),'lose','a team without three keys must lose at 60 seconds');
  assert.equal(idle.tick(dt,{}),'lose','input cannot reopen a timed-out gate');
  assert.equal(idle.progress(),0);
  console.log(JSON.stringify({successful,orders:orders.size,revealed,missCaught,shieldStop:true,barrelRoll:true,formTips:true,
    pinTiming:true,pairedSoulPull:true,syncBoost:true,cooperativeScouts:6,boltDodge:true,boltRecovery:true,routes,
    timeout:true,longestSeconds:+longest.toFixed(2)}));
}
