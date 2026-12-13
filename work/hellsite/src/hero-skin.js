function bindHeroSkin(skin,profile) {
  'use strict';
  const {byName,clips,play,turn,beat,update,point,draw}=skin;
  const {Idle,Stride,HighFive}=clips,actionClip=clips[profile.action];
  const clamp=x=>Math.max(0,Math.min(1,x));
  // Props were aligned in the resting pose, not the T-pose.
  play(Idle,0,1);
  update();
  const [xx,xy,xz,,yx,yy,yz,,zx,zy,zz]=byName.RightHand.world;
  const inverseRest={matrix:[xx,yx,zx,0,xy,yy,zy,0,xz,yz,zz,0]};
  function pose(o){
    const t=o.lowMotion?0:o.time??0;
    play(Idle,t%Idle.duration,1);
    if(o.highFive!=null){
      // The socket supplies the approach. The raised palm must stay fixed in its frame.
      play(HighFive,HighFive.duration*.5,1);
      return;
    }
    const stride=o.lowMotion||o.boarded?0:clamp(o.strength??0),step=o.phase??t*9;
    if(stride){
      const cycle=step/(2*Math.PI);
      play(Stride,(cycle-Math.floor(cycle))*Stride.duration,stride);
    }
    const phase=Number.isFinite(o.actionPhase)?clamp(o.actionPhase):null;
    const gesture=phase!=null&&Object.hasOwn(gestures,o.motion)?gestures[o.motion]:null;
    const action=phase==null?clamp(Number(o.action)||0):beat(phase,0,.42,.56,1);
    if(!o.lowMotion){
      const breath=Math.sin(t*2*Math.PI/Idle.duration)*(1-action)*(1-stride);
      const swing=stride*Math.sin(step);
      turn(byName.Chest,-.024*breath,.082*swing,.025*swing);
      turn(byName.Head,.013*breath,-.065*swing,-.018*swing);
    }
    if(gesture){
      gesture(phase,beat(phase,0,.36,.64,1));
    }else if(action>0){
      play(actionClip,(phase??.52)*actionClip.duration,action);
      profile.accent(action,phase==null?0:beat(phase,0,.22,.30,.49),phase==null?0:beat(phase,.34,.56,.63,1),
        phase==null?0:beat(phase,.58,.74,.76,1));
    }
    if(action||stride){
      const trail=phase==null?action:beat(phase,.16,.55,.76,1);
      profile.follow(trail,stride*Math.sin(step),phase==null?0:trail*Math.sin(phase*Math.PI*4));
    }
    if(o.heldWeapon){
      const swing=stride*Math.sin(step);
      const lift=phase==null?0:beat(phase,.12,.47,.64,.96);
      const release=phase==null?0:beat(phase,.32,.49,.63,.88);
      if(gesture){
        const reach=o.motion==='cheer'?lift:0;
        turn(byName.RightHand,0,0,.52*reach);
      }else{
        profile.carry(lift,release);
      }
      turn(byName.LeftLowerArm,0,.29*swing,.44*stride);
      turn(byName.RightLowerArm,0,.28*stride,-.14*stride);
      turn(byName.RightHand,-.21*swing,0,.12*stride);
    }
  }
  const gestures={
    ...profile.gestures,
    bow(p,lift){
      const nod=beat(p,0,.30,.55,.92);
      turn(byName.Spine,.24*lift);
      turn(byName.Head,.32*nod);
      turn(byName.LeftUpperArm,-.67*lift,-.47*lift,-.18*lift);
      turn(byName.LeftLowerArm,0,-.68*lift,.18*lift);
      turn(byName.RightUpperArm,.41*lift,0,-.20*lift);
      byName.Lids.scale[1]*=1-.91*nod;
    },
    cheer(p,lift){
      const punch=beat(p,.06,.34,.45,.65)+beat(p,.54,.72,.79,1);
      const dip=beat(p,0,.095,.12,.26)+beat(p,.4,.52,.54,.68);
      turn(byName.Chest,.066*dip-.09*punch,0,-.09*lift);
      turn(byName.Head,-.14*lift,0,.21*punch);
      turn(byName.LeftUpperArm,0,-.1*lift,1.25*lift+.49*punch);
      turn(byName.LeftLowerArm,0,0,.65*lift);
      turn(byName.LeftFingers,0,0,-.91*lift);
      turn(byName.RightUpperArm,0,0,-.37*lift);
      turn(byName.RightLowerLeg,.55*punch);
      byName.Jaw.scale[1]+=.36*punch;
    }
  };
  function place(d,id,pivot,k,hidden=false,expression){
    const [x,y,z]=pivot;
    d.group({x:-x*k,y:-y*k,z:-z*k,sx:k,sy:k,sz:k},()=>draw(d,id,hidden,expression));
    return (joint,...position)=>point(joint,...position).map((v,i)=>(v-pivot[i])*k);
  }
  function part(d,id,o={}){
    pose(o);
    if(id==='rightArm'&&o.heldWeapon&&o.highFive==null){
      const q=byName.RightFingers.rotation;
      const close=o.pickup?.close??1;
      q[0]*=1-close;q[1]*=1-close;
      q[2]+=(Math.sin(.62)-q[2])*close;
      q[3]+=(Math.cos(.62)-q[3])*close;
    }
    update();
    if(id==='torso'){
      const local=place(d,id,point(byName.Spine,...profile.torso),profile.torsoScale);
      return {gem:local(byName.Chest,...profile.gem)};
    }
    const s=id.startsWith('left')?1:-1,side=s>0?'Left':'Right';
    const joint=name=>byName[side+name];
    const mirror=([x,y,z])=>[s*x,y,z];
    if(id.endsWith('Leg')){
      const local=place(d,id,point(joint('UpperLeg'),...mirror(profile.hip)),profile.legScale);
      return {ankle:local(joint('Foot'),...mirror(profile.ankle))};
    }
    const raised=o.highFive!=null&&id===profile.raised;
    const local=place(d,id,point(joint('UpperArm'),...mirror(profile.shoulder)),raised?profile.clapScale:profile.armScale);
    const hand=joint('Hand');
    const anchors={grip:local(hand,...mirror(profile.grip)),wrist:local(hand,...mirror(profile.wrist))};
    if(id==='rightArm'&&o.heldWeapon){
      const matrix=hand.world.slice();
      [matrix[3],matrix[7],matrix[11]]=anchors.grip;
      anchors.hold=draw=>d.group({matrix},()=>d.group(inverseRest,draw));
    }
    return anchors;
  }
  function headPose(o){
    pose(o);
    const {Head,Lids,Jaw}=byName;
    const gaze=Math.max(-1,Math.min(1,o.gaze??0));
    const mood=o.expression||o.mood;
    const flinch=mood==='hurt'?(Number.isFinite(o.actionPhase)?beat(o.actionPhase,0,.13,.29,1):1):0;
    const talk=o.speaking&&!o.lowMotion?(o.voice??Math.sin((o.time??0)*11)**2):0;
    turn(Head,mood==='hurt'?.19*flinch:o.expression==='shock'?-.12:-.048*talk,.21*gaze,
      profile.tilt*(flinch+(1-flinch)*(gaze*.36+talk*.24)));
    const open=o.lowMotion?1:o.open??Lids.scale[1];
    Lids.scale[1]=open;
    Jaw.scale[0]=1;
    // The ink already carries the pose; only accent it, so closed lashes and teeth stay legible.
    if(mood==='shock'){
      Lids.scale[1]=1.05;
      Jaw.scale[0]=.96;Jaw.scale[1]=1.08;
    }else if(mood==='hurt'){
      Lids.scale[1]=.85;
      Jaw.scale[0]=.93;Jaw.scale[1]=.86;
    }else if(mood==='lose'){
      Lids.scale[1]=.88*open;
      Jaw.scale[0]=.91;Jaw.scale[1]=.9;
    }else if(mood==='action'){
      const strike=o.motion==='strike'||o.motion==='rally'||o.motion==='spell';
      const shout=strike?beat(o.actionPhase??0,.34,.53,.65,.92):0;
      Lids.scale[1]=open*(.9+.13*shout);
      Jaw.scale[0]=.98;Jaw.scale[1]=.9+.28*shout;
    }else if(mood==='win'||mood==='cheer'){
      const delight=mood==='cheer'?1:o.highFive!=null?clamp((o.highFive-.62)/.38):
        o.motion==='cheer'?beat(o.actionPhase??0,.16,.34,.62,.86):0;
      Lids.scale[1]=mood==='cheer'?.96:open*(1-.27*delight);
      Jaw.scale[0]=1.03+.05*delight;Jaw.scale[1]=1.02+.09*delight;
    }else if(o.paint&&mood==='idle'){
      if(open<.52)o.paint.tile=o.paint.blink;
      Lids.scale[1]=open<.52?.94:.94+.06*clamp((open-.52)/.48);
    }else if(mood==='blink'||mood==='idle'&&open<.5){
      if(o.paint)o.paint.tile=o.paint.blink;
      Lids.scale[1]=.91;
    }
    if(o.speaking&&!o.lowMotion&&mood!=='hurt'&&mood!=='shock')Jaw.scale[1]=.68+.49*talk;
    update();
    const [a,b,h]=point(Head,...profile.neck);
    return [a,b+profile.headLift,h-profile.neck[2]];
  }
  function head(d,o={}){
    place(d,'head',headPose(o),profile.headScale,o.face===false,o.paint);
  }
  function facePoint(o){
    const origin=headPose(o);
    return point(byName.Head,...profile.face).map((value,i)=>(value-origin[i])*profile.headScale);
  }
  return Object.freeze({part,head,facePoint,spellDuration:actionClip.duration});
}
