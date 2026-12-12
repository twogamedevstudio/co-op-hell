'use strict';
const {window:w,catalogue,meshes,demonstrations,witchDemonstrations}=require('./export-unity.cjs');
const assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs'),os=require('node:os');
const {execFileSync}=require('node:child_process');
const games=w.HellBranchGames,body=w.HellBodyParts;
const stateNumber=x=>x==null?-1:+x;
function frame(s){
  const head=[s.complete,s.elapsed,s.timeLeft,s.flash,s.done,...s.actors.flatMap(a=>[a.x,a.y])];
  const byBoard={
    magnetCrane:[s.chickX,s.chickY,s.goal,s.carry,s.inRange,s.nest,s.accept,s.drop,s.landed,s.tries],
    ghostDrum:[s.mallet,s.travel,s.swing,s.power,s.beatPhase==='fly',s.hit,s.echo,s.onBeat],
    duckParade:[s.goal,s.home,s.slip,s.open,s.dry,s.safeTime,s.soaked,s.checkpoint,s.wind,s.unfurl,s.whistle],
    cakeFlight:[s.goal,s.cakeX,s.cakeY,s.bake,s.air,s.fly,s.landed,s.flipped,s.glide,s.openTime,s.lift,s.reflipped]
  };
  if(s.cores)byBoard.lanternLabyrinth=[s.beam.on,...s.beam.dir,s.cool,...s.cores.flatMap(c=>[c.x,c.y,c.tx,c.ty,c.speed,c.lit,c.litAt,c.cutAt,c.missAt])];
  if(s.bolts)byBoard.steamSluice=[...s.cool,s.charge,...s.bolts.flatMap(b=>[b.x,b.coolUntil,b.hissed,b.cut,b.cooledAt,b.cutAt,b.hotAt])];
  if(s.turrets)byBoard.shieldVolley=[s.active,s.cool,...s.stun,s.shield.raise,s.shield.up,s.shield.covering,
    s.shield.hidden,s.shield.turn,s.shield.perfect,s.shield.raisedAt,s.shield.turnedAt,s.shelter.x,s.shelter.y,
    ...s.turrets.flatMap(t=>[t.x,t.hp,['shut','warn','fire','down'].indexOf(t.phase),t.phaseAt,t.shotAt,t.hitAt,t.downAt])];
  if(s.sled)byBoard.sledGale=[s.next,s.cool,s.sled.x,s.sled.y,s.sled.heading,s.sled.vx,s.sled.vy,s.sled.braking,
    s.sled.thrusting,s.sled.dazedUntil,s.sled.gustAt,s.sled.bumpAt,s.sled.brakeAt,s.hazard?.y,s.hazard?.dir,s.routeAt];
  if(s.barrel)byBoard.barrelBlast=[...s.order,s.target,s.cool,s.velocity.x,s.velocity.y,...s.gates.map(g=>g.broken),
    s.barrel.vx,s.barrel.vy,s.barrel.rolling,s.barrel.charge,s.barrel.lit,s.barrel.litAt,s.barrel.launchedAt,
    s.barrel.bonkAt,s.barrel.snuffAt,...s.barrel.aim,s.guard?.x,s.guard?.dir,s.guard?.hitAt];
  if(s.ghosts)byBoard.ghostTether=[s.need,s.cool,s.velocity.x,s.velocity.y,s.line.taut,s.line.grip,s.line.recoverUntil,
    s.line.tautAt,s.line.slackAt,s.line.snapAt,...s.ghosts.flatMap(o=>[o.x,o.y,o.tx,o.ty,o.cursed,o.snared,o.t,o.snaredAt,o.deadAt,o.respawnAt,o.angle,o.spin])];
  return head.concat(byBoard[s.branchId]).map(stateNumber);
}
function group(meta,pair,seed,hz,mode){
  const parts=body.createState(meta.cycle);
  parts.mutations=pair.map(id=>body.MUTATIONS[id]?id:null);
  const boss=mode==='boss',limited=mode==='fail';
  parts.parts=mode==='buffs'?[body.ORDER.slice(),['leftLeg','torso']]:limited?[['torso'],['torso']]:[[],[]];
  body.activeState.set(parts);
  const duration=limited?4:75,needed=boss?2:3;
  const g=games.create(meta.id,pair,seed,{boss,needed,duration});
  const input=[],events=[],frames=[];
  let outcome=null;
  for(let j=0;j<hz*50&&!outcome;j++){
    const v=g.view(),dt=1/hz;
    let data=g.autoInput(limited?'lose':'win');
    if(mode==='recover'&&v.state.elapsed<4){
      // Premature release, mistimed beat, rain and missed flip; recover using the public solver.
      data={p1:{x:j%(2*hz)<hz?1:-1,action:j%13===0,held:j%22<18},p2:{x:1,action:j%19===0}};
      if(meta.id==='cakeFlight'&&v.state.air>.53)data.p1.action=true;
    }
    if(mode==='buffs'&&j===15)data.p1.freeze=true;
    outcome=g.tick(dt,data);
    const now=g.view();
    input.push(['p1','p2'].flatMap(k=>{const p=data[k]||{};return [p.x||0,p.y||0,+!!p.held,+!!p.action,+!!p.freeze];}));
    events.push(now.sfxEvents.map(x=>x.sound).join(','));
    frames.push(frame(now.state));
  }
  assert.equal(outcome,limited?'lose':'win',meta.id+' '+mode);
  return {id:meta.id,pair,parts:parts.parts,seed,hz,boss,duration,needed,events,input,frames,outcome,mode};
}
function routes(){
  const all=[];
  for(let route=0;route<5;route++)for(let mask=0;mask<8;mask++){
    const seed=Math.floor((route+.263)*4294967296/5),cycle=body.cycleForSeed(seed),s=body.createState(cycle),expected=[];
    for(let i=0;i<3;i++){
      const branch=games.pick(i,s);
      const success=!(mask&(1<<i));
      if(success){body.grant(s,0,body.ORDER[i]);body.grant(s,1,body.ORDER[4-i]);}
      else{const {player,mutation}=body.pickFailureMutation(s,i);body.applyMutation(s,player,mutation.id);}
      expected.push({branch,success,mutations:s.mutations.slice(),stageSeed:body.stageSeed(seed,i)});
    }
    const seals=Array.from({length:3},()=>{
      const seconds=s.parts.filter(list=>list.length===body.ORDER.length).length*5;
      const choices=s.parts.map((_,i)=>body.missing(s,i)[0]??null);
      choices.forEach((id,i)=>{if(id)body.grant(s,i,id);});
      return {seconds,choices,count:body.count(s)};
    });
    all.push({seed,cycle,expected,seals,restored:body.isComplete(s),bossSeed:body.stageSeed(seed,3)});
  }
  return all;
}
function endless(assisted){
  let x=95103;
  const stream=[],random=()=>{x=(Math.imul(1664525,x)+1013904223)>>>0;stream.push(x/4294967296);return stream.at(-1);};
  const parts=body.createState(),a=w.HellEndless.create(games,body,random),rounds=[];
  for(let i=0;i<50;i++){
    const next=a.next();
    if(!next)break;
    const win=i<42&&![2,14,30].includes(i);
    const give=win?parts.parts.map((p,k)=>body.missing(parts,k)[0]||null):[null,null];
    const losses=a.finish(win,parts,assisted&&i===3);
    give.forEach((p,k)=>{if(p)body.grant(parts,k,p);});
    rounds.push({...next,win,give,losses,assisted:assisted&&i===3,...a.state});
  }
  return {stream,rounds};
}
function validateMeshes(){
  const {index,buffer}=meshes();
  for(const prop of ['pancake','mallet','eye','ghost','imp','hoop','sled','crystal'])assert.ok(index.some(m=>m.id==='prop_'+prop),prop);
  for(const role of ['held_sword','held_wand']){
    const prop=index.find(m=>m.id===role);
    assert.ok(prop?.triangles>0&&prop.faceTriangles===0,role);
  }
  const {storyboard,poses}=catalogue();
  assert.equal(poses.length,96);
  // Exercise the *unselected* arms and legs as well. In a given stance all
  // combinations should use the same attach points, including on the cart.
  const parts=w.HellBodyParts.ORDER;
  let checked=0;
  w.Hell3D.capture(scene=>{
    for(const pose of poses)for(let mask=0;mask<32;mask++){
      const {boarded}=pose;
      const selected=parts.filter((id,i)=>mask&(1<<i));
      if(selected.includes('torso')!==pose.torso||selected.some(id=>id.endsWith('Leg'))!==pose.boots)continue;
      const opts={player:pose.player,parts:selected,boarded,size:1,anchored:true,billboard:false,lowMotion:true};
      for(const id of ['head',...selected]){
        const saved=pose.sockets.find(s=>s.id===id);
        assert.ok(saved&&saved.m.length===12,pose.form+' '+id);
        const m=saved.m,axis=i=>[m[i],m[i+4],m[i+8]];
        for(let i=0;i<3;i++){
          assert.ok(Math.hypot(...axis(i))>.01);
          const b=axis((i+1)%3);
          assert.ok(Math.abs(axis(i).reduce((n,x,j)=>n+x*b[j],0))<.00001,'skewed socket '+id);
        }
        w.HellDemoModels3D.withPartSocket(scene,pose.form,opts,id,()=>{
          const [x,y,z]=scene.ink.point([.25,.14,-.11]);
          assert.ok(Math.abs(m[0]*.25+m[1]*.14+m[2]*.11+m[3]-x)<1e-6);
          assert.ok(Math.abs(m[4]*.25+m[5]*.14+m[6]*.11+m[7]-y)<1e-6);
          assert.ok(Math.abs(m[8]*.25+m[9]*.14+m[10]*.11+m[11]+z)<1e-6);
          checked++;
        });
      }
    }
  });
  assert.equal(checked,2688);
  console.log(poses.length+' body poses, '+checked+' web-to-Unity joint checks across 12 forms and 32 part combinations.');
  for(const cut of [...storyboard.introShots,...storyboard.outroShots,...storyboard.restoredShots,storyboard.encore]){
    if(cut.title)continue;
    assert.ok(cut.line.trim().length>0&&cut.role&&cut.who,cut.id);
    assert.equal(cut.beats.map(b=>b.word).join(' '),cut.line,cut.id);
    for(const b of cut.beats)assert.ok(b.at>=0&&b.hold>0&&b.at+b.hold<cut.dwell,cut.id);
    assert.ok(cut.dwell>=(cut.hit||0)&&cut.dwell>(cut.delay||0),cut.id);
  }
  let offset=4;
  const u32=()=>{offset+=4;return buffer.readUInt32LE(offset-4);};
  assert.equal(buffer.toString('ascii',0,4),'CHM2');assert.equal(u32(),index.length);
  for(const m of index){
    const length=u32(),name=buffer.toString('utf8',offset,offset+length);offset+=length;
    assert.equal(name,m.id);const n=u32();assert.equal(n,3*m.triangles);assert.ok(n>0);
    for(let i=0;i<n;i++){
      for(let j=0;j<6;j++)assert.ok(Number.isFinite(buffer.readFloatLE(offset+4*j)));
      offset+=28;
    }
    assert.equal(u32(),m.expression+1);const size=u32();assert.equal(size,m.faceTriangles*3);
    for(let i=0;i<size;i++){
      for(let j=0;j<5;j++){
        const v=buffer.readFloatLE(offset+4*j);
        assert.ok(Number.isFinite(v));
        if(j>2)assert.ok(v>-.001&&v<1.001,name+' UV '+v);
      }
      offset+=20;
    }
    if(name.startsWith('hero_'))assert.ok(size>0,name+' must keep face geometry');
  }
  assert.equal(buffer.length,offset);assert.equal(index.filter(m=>m.id.startsWith('hero_')).length,12);
  console.log(index.length+' valid meshes, '+index.reduce((n,m)=>n+m.triangles,0)+' flat triangles, 12 intact expression patches.');
}
function main(){
  validateMeshes();
  const sessions=[];
  for(const b of games.LIST)for(const a of b.seats[0])for(const z of b.seats[1]){
    for(const [n,hz,mode] of [[56,30,'plain'],[0xffffffff,60,'buffs'],[0,144,'boss'],[4100,30,'recover'],[615,30,'fail']]){
      sessions.push(group(b,[a,z],n,hz,mode));
    }
  }
  const replays=require('./port-replays.cjs');
  const rooms=replays.rooms(),carts=replays.carts(),bosses=replays.bosses(),journeys=replays.expeditions();
  const clips=new Set();
  const audio=require('./render-audio.cjs');
  audio.clips(w,(id,file)=>{
    assert.ok(!clips.has(id),'Duplicate clip '+id);
    assert.equal(file.toString('ascii',0,4),'RIFF');
    assert.equal(file.readUInt32LE(24),audio.hz);
    assert.equal(file.readUInt32LE(40),file.length-44);
    clips.add(id);
  });
  for(const s of sessions.concat(rooms,carts,bosses))for(const row of s.events)for(const id of row.split(',').filter(Boolean))
    assert.ok(clips.has(id),'Missing clip '+id);
  console.log(clips.size+' valid stereo clips covering every replay event.');
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'coophell-port-'));
  try{
  const fixture=path.join(dir,'replay.json'),output=path.join(dir,'artifacts');
  const project=path.resolve(__dirname,'../unity/Tests/CoopHell.Port.Tests.csproj');
  fs.writeFileSync(fixture,JSON.stringify({rules:catalogue(),network:require('./port-duet.cjs')(),duets:demonstrations().toString('base64'),witchDuets:witchDemonstrations().toString('base64'),sessions,rooms,carts,bosses,journeys,stories:routes(),endless:[endless(false),endless(true)]}));
  const opts={stdio:'inherit',windowsHide:true,env:{...process.env,DOTNET_NOLOGO:'1',DOTNET_CLI_TELEMETRY_OPTOUT:'1'}};
  execFileSync('dotnet',['build',project,'--artifacts-path',output,'-c','Release','--nologo','-v:q'],opts);
  execFileSync('dotnet',[path.join(output,'bin','CoopHell.Port.Tests','release','CoopHell.Port.Tests.dll'),fixture],opts);
  }finally{
  if(path.dirname(fs.realpathSync(dir))!==fs.realpathSync(os.tmpdir())||!path.basename(dir).startsWith('coophell-port-'))throw Error('Unexpected temporary directory');
  fs.rmSync(dir,{recursive:true,force:true});
  }
}
main();
