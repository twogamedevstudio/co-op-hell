function bindWitchSkin(skin) {
  'use strict';
  const {byName:b,clips,play,turn,beat,update,point,draw}=skin;
  const clamp=x=>Math.max(0,Math.min(1,x));
  function gesture(motion,p){
    const lift=beat(p,0,.34,.64,1);
    if(motion==='laugh'){
      const laugh=lift*Math.sin(4*Math.PI*p)**2;
      turn(b.Chest,-.17*lift+.09*laugh,0,.12*lift);
      turn(b.Head,-.21*lift+.15*laugh,0,-.13*lift);
      turn(b.LeftUpperArm,0,-.66*lift,.68*lift);
      turn(b.LeftLowerArm,0,-.52*lift,.77*lift);
      turn(b.RightUpperArm,0,0,-.52*lift);
      turn(b.HatTip,.19*laugh,0,-.32*lift);
      b.Jaw.scale[1]+=.54*laugh;
      b.Lids.scale[1]*=1-.85*lift;
    }else if(motion==='summon'){
      const rise=beat(p,.15,.56,.67,.95);
      turn(b.Chest,.16*lift-.27*rise);
      turn(b.Head,.17*lift-.31*rise);
      turn(b.LeftUpperArm,0,.21*lift,1.32*rise);
      turn(b.RightUpperArm,0,-.21*lift,-1.46*rise);
      turn(b.LeftHand,-.77*lift,0,.45*rise);
      turn(b.RightHand,.77*lift,0,-.45*rise);
      turn(b.Cape,.36*rise);
      turn(b.Hem,0,.3*rise);
      turn(b.Locks,.26*beat(p,.3,.6,.76,1));
      b.Lids.scale[1]*=1-.79*beat(p,.05,.24,.35,.52);
    }else if(motion==='stagger'){
      play(clips.Recoil,p*clips.Recoil.duration,beat(p,0,.12,.56,1));
      turn(b.RightUpperArm,0,0,-.52*lift);
      turn(b.HatTip,.28*lift,0,.43*lift);
    }
  }

  // The GLB paints the upturned mouth and irises into the face. Ink the reaction in the head's bind frame.
  function panicFace(d,panic,pain){
    const ink={color:'#301733',emissive:.7},white={color:'#fff6ec',emissive:.56};
    d.group({matrix:b.Head.matrix},()=>{
      const open=1-pain;
      for(const side of [-1,1]){
        d.group({x:side*.047,y:.656,z:.118,ry:side*.32},()=>{
          if(open>.18){
            d.ball(0,0,0,.032,.026*open,.006,ink,2);
            d.ball(0,-.001,.003,.029,.023*open,.006,white,2);
            d.ball(-side*.003,-.002,.009,.011,.013*open,.002,ink,2);
            d.ball(-side*.003,-.007,.011,.007,.006*open,.001,{color:'#b347cc',emissive:.68});
            d.ball(-side*.003-.003,.003,.012,.0036,.0036,.001,white);
          }else{
            d.line([[side*.022,.011,.009],[-side*.02,.001,.01],[side*.023,-.01,.009]],.0036,ink,6);
          }
        });
      }
      d.ball(0,.608,.142,.017*panic,.015+.005*pain,.004,ink,2);
      d.ball(0,.601,.146,.011*panic,.005,.001,{color:'#e76b96',emissive:.63},2);
    });
  }

  function pose(o,t,cast,low){
    const {Hover,Cast,Taunt,Recoil}=clips;
    play(Hover,t%Hover.duration,1);
    const phase=Number.isFinite(o.actionPhase)?clamp(o.actionPhase):null;
    const taunt=o.motion==='taunt'?phase:low?null:o.taunt;
    if(taunt!=null){
      const p=clamp(taunt),lift=beat(p,0,.39,.61,1);
      play(Taunt,p*Taunt.duration,lift);
      turn(b.LeftUpperArm,0,-.37*lift,.55*lift);
      turn(b.LeftHand,0,0,.42*lift);
      turn(b.LeftFingers,0,0,-.48*lift);
      turn(b.Head,.11*lift,0,-.14*lift);
      turn(b.HatTip,0,0,.34*beat(p,.18,.5,.71,1));
    }
    if(o.castProgress!=null&&!low){
      const p=clamp(o.castProgress);
      play(Cast,p*Cast.duration,clamp(Math.min(p,1-p)*5));
      const snap=beat(p,.23,.57,.64,.96);
      turn(b.LeftHand,0,-.18*snap,.23*snap);
      turn(b.RightLowerArm,0,.24*snap,-.25*snap);
      turn(b.HatTip,-.27*snap);
      turn(b.Locks,.28*beat(p,.38,.68,.78,1));
    }else if(cast>0){
      // The gameplay clock drives the wind-up and release, not the clip's end event.
      play(Cast,cast,clamp(cast*2));
      turn(b.Cape,.22*cast);
      turn(b.HatTip,-.17*cast);
    }
    if(phase!=null)gesture(o.motion,phase);
    if(o.hit>0&&!low)play(Recoil,(1-o.hit)*Recoil.duration,clamp(4*o.hit));
    const reaction=o.recoil??(o.expression==='hurt'?1:0);
    if(reaction>0)play(Recoil,.17,reaction);
    else if(o.expression==='shock'&&!o.panic)play(Recoil,.08,.57);
    const gaze=o.gaze??(o.expression==='scan'?Math.sin(t*3.6):0);
    turn(b.Head,0,.22*gaze);
    if(o.expression==='smirk'){
      turn(b.Head,-.08,0,.14);
      b.Lids.scale[1]*=.69;
      b.Jaw.scale[0]*=1.17;
    }else if(o.expression==='rage'){
      turn(b.Head,.17);
      turn(b.LeftFingers,0,0,-.73);
      turn(b.RightFingers,0,0,.73);
      b.Lids.scale[1]*=.72;
    }else if(o.expression==='scan'){
      turn(b.Chest,0,.13*gaze);
      turn(b.HatTip,0,0,-.18*gaze);
    }
    if(o.speaking&&!low){
      const voice=o.voice??Math.sin(t*12)**2;
      b.Jaw.scale[1]=.50+.67*voice;
      turn(b.Head,-.05*voice);
    }
    if(o.strain)b.Lids.scale[1]*=1-.24*o.strain;
    const {panic=0,pain=0}=o;
    if(panic){
      const fling=panic*(1-pain);
      turn(b.Head,.12*fling,0,-.08*fling);
      turn(b.HatTip,-.26*fling,0,.38*fling);
      turn(b.LeftShoulder,0,0,.42*fling);
      turn(b.RightShoulder,0,0,-.42*fling);
      turn(b.LeftUpperArm,0,-.15*fling,1.04*fling);
      turn(b.RightUpperArm,0,.15*fling,-1.16*fling);
      turn(b.LeftLowerArm,0,-.26*fling,.4*fling);
      turn(b.RightLowerArm,0,.26*fling,-.44*fling);
      turn(b.LeftHand,-.67*fling,0,.38*fling);
      turn(b.RightHand,.67*fling,0,-.38*fling);
      b.Lids.scale[1]+=(1.21-1.04*pain-b.Lids.scale[1])*panic;
      b.Jaw.scale[0]=1-.78*panic;
      b.Jaw.scale[1]=.72;
    }
    update();
    const head=b.Head;
    const paint=panic>.42?d=>{draw(d);panicFace(d,panic,pain);}:draw;
    return {draw:paint,hands:[point(b.LeftHand,.333,.505,.055),point(b.RightHand,-.333,.505,.055)],
      eyes:point(head,0,.655,.135),head:point(b.Jaw,0,.607,.14),
      face:[point(head,-.105,.57,.10),point(head,.105,.57,.10),point(head,-.12,.74,.10),point(head,.12,.74,.10)]};
  }
  return Object.freeze({pose,castDuration:clips.Cast.duration,tauntDuration:clips.Taunt.duration,recoilDuration:clips.Recoil.duration});
}
